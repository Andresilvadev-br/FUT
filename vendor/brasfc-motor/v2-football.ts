import { chanceAt, projectPossession } from './territory.ts';
import { advantage, matchProfile, matchup, opportunity, type MatchProfile, PENALTY_XG, shotProbabilities } from './equilibrium.ts';
// Política de simulação da carreira V2. O perfil original do Match continua disponível para reproduções.
import { createRng, deriveSeed, type Rng } from '#lib/domain/rng.ts';
import { FORMATIONS } from '#lib/domain/tactics.ts';
import { type TacticalInstructions, presetInstructions } from '#lib/engine/instructions.ts';
import type { TeamSetup, EnginePlayer, Side } from '#lib/engine/types.ts';
import type { MatchView } from '#lib/engine/ai-coach.ts';

export interface FixtureContext {
  relaxedFitness?: boolean;
  homeAdvantage?: boolean;
  equilibrium?: boolean;
  positionAware?: boolean;
  /** Revisão 9: expulsões na frequência do futebol real (menos vermelho direto; o amarelado se cuida). */
  calmCards?: boolean;
  shortStoppage?: boolean;
  realisticShots?: boolean;
  /** Revisão 13: capitão e batedores escolhidos pelo treinador contam no lance. */
  setPieces?: boolean;
  projection?: 'initial' | 'measured' | 'territorial';
  country?: string;
  tier?: number;
  aggregate?: [number, number];
  decider?: boolean;
  extraTime?: boolean;
  decisive?: boolean;
  mustWin?: Partial<Record<Side, boolean>>;
}

const clamp = (x: number, low: number, high: number) => Math.max(low, Math.min(high, x));
export const level5 = (x: number) => clamp(x, 1, 5) as 1 | 2 | 3 | 4 | 5;

export function environment(context: FixtureContext) {
  // Amostras de clima competitivo. Demais países usam a referência neutra de ritmo.
  const base = context.country === 'ENG' ? { pace: 1.05, conversion: 1.04, discipline: .98 }
    : context.country === 'GER' ? { pace: 1.04, conversion: 1.03, discipline: 1 }
      : context.country === 'BRA' ? { pace: .95, conversion: .94, discipline: 1.12 }
        : { pace: 1, conversion: 1, discipline: 1 };
  return { ...base, pace: base.pace * (context.tier && context.tier > 1 ? .97 : 1) };
}

export function matchEngineRules(context: FixtureContext) {
  const territorial = context.equilibrium !== false && (context.projection === undefined || context.projection === 'territorial');
  return {
    homeAdvantage: context.homeAdvantage !== false,
    football: { ...environment(context), ...(territorial ? { territorial } : {}), ...(context.positionAware ? { positionAware: true } : {}), ...(context.shortStoppage ? { shortStoppage: true } : {}), equilibrium: context.equilibrium !== false, decisive: !!context.decisive, decider: !!context.decider, mustWin: context.mustWin,
      aggregate: context.aggregate || [0, 0] as [number, number], extraTime: !!context.extraTime }
  };
}

export function decisionView(view: MatchView, context: { decider: boolean; aggregate: [number, number]; mustWin?: Partial<Record<Side, boolean>> }, side: Side, elapsed: number): MatchView {
  const [home, away] = context.aggregate;
  const diff = view.goalDiff + (context.decider ? side === 'home' ? home - away : away - home : 0);
  return { ...view, minute: elapsed, goalDiff: diff === 0 && context.mustWin?.[side] ? -1 : diff };
}

export function loadAdjustedPlan(base: TacticalInstructions, condition: number, urgency: number, away: boolean): TacticalInstructions {
  const tired = condition < 81;
  return {
    ...base,
    pressao: level5(base.pressao - (tired ? 1 : 0)),
    ritmo: level5(base.ritmo - (tired ? 1 : 0)),
    linha: level5(base.linha - (tired && away ? 1 : 0)),
    presencaArea: level5(base.presencaArea + urgency)
  };
}

interface TeamModel {
  ability: number;
  build: number;
  finish: number;
  keeper: number;
  condition: number;
  width: number;
  speed: number;
  marking: number;
  instructions: TacticalInstructions;
}

const modelCache = new WeakMap<TeamSetup, TeamModel>();
function model(team: TeamSetup): TeamModel {
  const cached = modelCache.get(team);
  if (cached) return cached;
  const players = new Map(team.players.map(p => [p.id, p]));
  const starters = team.tactic.lineup.flatMap(id => players.has(id) ? [players.get(id)!] : []);
  const outfield = starters.filter(p => p.position !== 'GOL');
  const forwards = team.tactic.lineup.flatMap((id, n) => players.has(id) && ['ATA', 'PD', 'PE', 'MEI'].includes(FORMATIONS[team.tactic.formation][n].position) ? [players.get(id)!] : []);
  const backs = team.tactic.lineup.flatMap((id, n) => players.has(id) && ['ZAG', 'LD', 'LE', 'VOL'].includes(FORMATIONS[team.tactic.formation][n].position) ? [players.get(id)!] : []);
  const keeper = players.get(team.tactic.lineup[0])?.attributes;
  const average = (list: EnginePlayer[], read: (p: EnginePlayer) => number) => list.reduce((sum, p) => sum + read(p), 0) / Math.max(list.length, 1);
  const a = (p: EnginePlayer) => p.attributes;
  const build = average(outfield, p => .45 * a(p).passe + .30 * a(p).decisoes + .25 * a(p).tecnica);
  const finish = average(forwards.length ? forwards : outfield, p => .55 * a(p).finalizacao + .25 * a(p).compostura + .2 * a(p).cabeceio);
  const marking = average(backs.length ? backs : outfield, p => .38 * a(p).antecipacao + .33 * a(p).posicionamento + .29 * a(p).desarme);
  const speed = average(forwards.length ? forwards : outfield, p => a(p).velocidade);
  const condition = average(outfield, p => p.condition);
  const keeperRating = keeper ? .42 * keeper.reflexos + .34 * keeper.posicionamentoGol + .24 * keeper.defesa : 25;
  const width = FORMATIONS[team.tactic.formation].filter(slot => ['LE', 'LD', 'PE', 'PD'].includes(slot.position)).length;
  const ability = .28 * build + .24 * finish + .26 * marking + .14 * keeperRating + .08 * speed;
  const output = { ability, build, finish, keeper: keeperRating, condition, width, speed, marking,
    instructions: team.tactic.instructions ?? presetInstructions(team.tactic.mentality, team.tactic.style) };
  modelCache.set(team, output);
  return output;
}

export function tacticalEdge(own: TeamModel, opp: TeamModel): number {
  const a = own.instructions, d = opp.instructions;
  const range = (x: number) => Math.max(0, x);
  const space = range(d.linha - 3) * range(a.profundidade - 2) * (.005 + range(own.speed - opp.speed + 8) * .00032);
  const wide = range(a.amplitude - 2) * range(d.compactacao - 2) * (.003 + own.width * .0015);
  const press = range(d.pressao - 2) * (.011 - (a.construcao - 2) * .008 - (own.build - opp.marking) * .00032);
  const combinations = range(a.presencaArea - 2) * .013 + (a.ritmo - 3) * .008 - (d.compactacao - 3) * .013;
  const exposure = range(d.laterais - 2) * (a.aoRecuperar === 'contra-ataque' ? .025 : .006);
  const costs = range(a.ritmo - 3) * (100 - own.condition) * .00055 + range(a.pressao - 3) * (100 - own.condition) * .00065;
  return clamp(space + wide - press + combinations + exposure - costs, -.10, .10);
}

function poisson(rng: Rng, mean: number) {
  let product = 1, n = 0;
  const end = Math.exp(-mean);
  while (n < 32) {
    product *= rng.next();
    if (product <= end) break;
    n++;
  }
  return n;
}

export type FastEvent = { type: 'goal' | 'yellow' | 'red' | 'injury' | 'penalty_miss' | 'foul' | 'corner' |
  'shot' | 'shot_saved' | 'shot_blocked' | 'shot_off' | 'pass' | 'pass_fail' | 'offside'; minute: number; side: Side;
  penalty?: boolean; ownGoal?: boolean; xg?: number;
  look?: { x: number; y: number; wide: boolean; counter: boolean; passes: number; pressure: number } };
type FastStats = { shots: number; onTarget: number; xg: number; fouls: number; corners: number; yellows: number; reds: number; penalties: number; injuries: number; possession: number };
const empty = (): FastStats => ({ shots: 0, onTarget: 0, xg: 0, fouls: 0, corners: 0, yellows: 0, reds: 0, penalties: 0, injuries: 0, possession: 0 });

type TakerKind = 'penalty' | 'freeKick' | 'cornerRight' | 'cornerLeft';
type Athlete = TeamSetup['players'][number];
/**
 * Nota de cada cobrança (0–100). Pênalti: finalização e frieza. Falta direta: técnica, finalização e frieza.
 * Escanteio: cruzamento, técnica e passe.
 */
export const TAKER_SCORE: Record<TakerKind, (player: Athlete) => number> = {
  penalty: ({ attributes: a }) => (a.finalizacao + a.compostura) / 2,
  freeKick: ({ attributes: a }) => (a.tecnica * 2 + a.finalizacao + a.compostura) / 4,
  cornerRight: ({ attributes: a }) => (a.cruzamento * 2 + a.tecnica + a.passe) / 4,
  cornerLeft: ({ attributes: a }) => (a.cruzamento * 2 + a.tecnica + a.passe) / 4,
};
/** O escolhido pelo treinador, se estiver na lista; senão o de melhor nota (goleiro só se for o escolhido). */
export function takerOf<T extends Athlete>(players: T[], chosen: string | undefined, kind: TakerKind): T | undefined {
  const own = chosen ? players.find(player => player.id === chosen) : undefined;
  if (own) return own;
  const score = TAKER_SCORE[kind];
  return players.filter(player => player.position !== 'GOL').reduce<T | undefined>((top, player) => !top || score(player) > score(top) ? player : top, undefined);
}
/** Qualidade de quem cobra, entre os titulares em campo. Escanteio: a média dos dois lados. */
export function takerSkill(setup: TeamSetup, kind: 'penalty' | 'freeKick' | 'corner') {
  const lineup = new Set(setup.tactic.lineup.filter(Boolean));
  const field = setup.players.filter(player => lineup.has(player.id));
  const kinds: TakerKind[] = kind === 'corner' ? ['cornerRight', 'cornerLeft'] : [kind];
  const notes = kinds.map(k => { const player = takerOf(field, setup.tactic.takers?.[k], k); return player ? TAKER_SCORE[k](player) : null; }).filter((n): n is number => n !== null);
  return notes.length ? notes.reduce((a, b) => a + b, 0) / notes.length : null;
}

/** Partida rápida em blocos de jogo. Cada gol sai de uma finalização amostrada, com qualidade e alvo. */
export function createFastSimulation(seed: number, context: FixtureContext = {}, record?: (event: FastEvent) => void) {
  const sides = ['home', 'away'] as const;
  const rng = createRng(deriveSeed(seed, 'fast-football-v2'));
  const tuning = environment(context);
  const unified = context.equilibrium !== false;
  const territorial = unified && (context.projection === undefined || context.projection === 'territorial');
  const measuredPace = unified && context.projection !== 'initial';
  // O bloco agrega também posses que morrem na construção. A taxa depende do
  // ambiente competitivo e é medida antes da resolução de gols.
  const opportunities = context.country === 'BRA' ? 2.04 : context.country === 'ENG' ? 1.76 : context.country === 'GER' ? 1.82 : 1.96;
  const score = { home: 0, away: 0 };
  const stats = { home: empty(), away: empty() };
  const events: FastEvent[] = [];
  // O registro pode devolver um fator para a conversão do chute (falta direta cobrada pelo batedor, revisão 13).
  const emit = (event: FastEvent): number | void => { if (record) return record(event); events.push(event); };
  const homeAdvantage = context.homeAdvantage !== false ? .095 : 0;
  const ceiling = territorial ? .63 : measuredPace ? .72 : unified ? .66 : .78;
  let setups: Record<Side, TeamSetup>;
  let teams: Record<Side, TeamModel>;
  let measured: Record<Side, MatchProfile> | null;
  let edge: Record<Side, number>;
  let baseBalance: number;
  function setTeams(home: TeamSetup, away: TeamSetup) {
    setups = { home, away };
    teams = { home: model(home), away: model(away) };
    measured = unified ? { home: matchProfile(home, context.positionAware, !!record), away: matchProfile(away, context.positionAware, !!record) } : null;
    edge = territorial ? { home: 0, away: 0 } : measured ? { home: matchup(measured.home, measured.away), away: matchup(measured.away, measured.home) }
      : { home: tacticalEdge(teams.home, teams.away), away: tacticalEdge(teams.away, teams.home) };
    baseBalance = clamp((measured ? advantage(measured.home, measured.away, 'home', context.homeAdvantage !== false)
      : (teams.home.ability - teams.away.ability) * .047 + homeAdvantage) + edge.home - edge.away, -ceiling, ceiling);
  }
  const daily = createRng((seed ^ 0x9e3779b9) >>> 0);
  const form = unified ? (daily.next() - daily.next()) * .14 : 0;
  const [aggH, aggA] = context.aggregate || [0, 0];
  let possession = 0, periods = 0;
  const block = (start: number, minutes = 15, condition?: Record<Side, number>, redDifference?: number) => {
    const fraction = minutes / 15;
    const numerical = (redDifference ?? (stats.away.reds - stats.home.reds)) * .15;
    const tired = unified ? 0 : (teams.home.condition - teams.away.condition) * .003;
    const balance = clamp(baseBalance + tired + numerical + form, -.95, .95);
    const share = 50 + balance * (unified ? 5 : 8) + (teams.home.build - teams.away.build) * .08 +
      (measured ? (measured.home.control - measured.away.control) * 3 : 0);
    possession += share;
    periods++;
    const startScore = { ...score };
    for (const side of sides) {
      const isHome = side === 'home';
      const opp = isHome ? 'away' : 'home';
      const attack = teams[side], defense = teams[opp], s = stats[side];
      const sign = isHome ? 1 : -1;
      const instructions = attack.instructions;
      const goalDiff = startScore[side] - startScore[opp] + (context.decider ? sign * (aggH - aggA) : 0);
      const chasing = start >= 60 && (goalDiff < 0 || (goalDiff === 0 && context.mustWin?.[side])) ? 1.08 : 1;
      const exposure = start >= 60 && goalDiff > 0 ? (unified ? .95 : 1.05) : 1;
      const pace = tuning.pace * (1 + (instructions.ritmo - 3) * .035 + (instructions.presencaArea - 3) * .023);
      const foulCount = poisson(rng, (unified ? 1.86 : 1.75) * tuning.discipline * (1 + (instructions.agressividade - 3) * .12) * fraction);
      s.fouls += foulCount;
      for (let f = 0; f < foulCount; f++) {
        const minute = start + rng.int(1, minutes);
        if (record) emit({ type: 'foul', minute, side });
        if (rng.next() < (context.calmCards ? .0036 : .0085) && s.reds < 3) { s.reds++; emit({ type: 'red', minute, side }); }
        else if (rng.next() < .189) { s.yellows++; emit({ type: 'yellow', minute, side }); }
      }
      const corners = poisson(rng, (unified ? 1.00 : .78) * (1 + (instructions.amplitude - 3) * .10) * Math.exp(sign * balance * .40) * fraction);
      s.corners += corners;
      if (record) for (let i = 0; i < corners; i++) emit({ type: 'corner', minute: start + minutes, side });
      const injuryChance = .027 * (1 + Math.max(0, 85 - (condition?.[side] ?? attack.condition)) * .043 + (start >= 90 ? .24 : 0)) * fraction;
      if (rng.next() < injuryChance) { s.injuries++; emit({ type: 'injury', minute: start + rng.int(1, minutes), side }); }
      const finish = measured?.[side];
      const marking = measured?.[opp];
      const chances: { xg: number; offside?: boolean; look?: FastEvent['look'] }[] = [];
      if (territorial && finish && marking) {
        // A vantagem afeta quem progride e recebe espaço, antes de surgir o chute.
        const possessions = poisson(rng, opportunities * 3.35 * pace * Math.exp(sign * balance * .37) * fraction);
        for (let i = 0; i < possessions; i++) {
          const counter = rng.next() < clamp(.20 + (instructions.aoRecuperar === 'contra-ataque' ? .09 : 0) +
            (marking.instructions.laterais - 2) * .035 + sign * balance * .11, .07, .42);
          const attack = projectPossession(rng, finish, marking, counter, start >= 60 ? goalDiff : 0,
            record ? outcome => emit({ type: outcome, minute: start + minutes, side }) : undefined, !!context.realisticShots);
          if (attack) {
            // Bola parada: treino do time e a qualidade de quem cobra (escolhido pelo treinador ou o melhor em campo).
            const delivery = context.setPieces && record && corners > 0 && chances.length === 0 ? takerSkill(setups[side], 'corner') : null;
            const setPieces = record && corners > 0 && chances.length === 0 ? (1 + ((setups[side].familiarity?.setPieces ?? 60) - 60) * .008) *
              (delivery === null ? 1 : clamp(1 + (delivery - 66) * .004, .92, 1.08)) : 1;
            chances.push({ xg: chanceAt(attack.x, attack.y, attack.pressure, tuning.conversion * setPieces, false, !!context.realisticShots), offside: attack.offside,
                // Só para a animação: de onde saiu o chute e como a jogada nasceu (não muda nenhum sorteio).
                look: { x: attack.x, y: attack.y, wide: attack.wide, counter: attack.transition, passes: attack.passes, pressure: attack.pressure } });
          }
        }
      }
      const shoots = territorial ? chances.length : poisson(rng, (measuredPace ? opportunities : unified ? 2.29 : 2.36) * pace * (1 + (unified ? .39 : .32) * Math.abs(balance)) * Math.exp(sign * balance * .62 + edge[side]) / Math.cosh(balance * .62) * chasing * exposure * fraction);
      const penalty = rng.next() < (unified ? .018 : .0145) * Math.exp(sign * balance * .4) * fraction;
      if (penalty) s.penalties++;
      for (let i = 0; i < shoots + Number(penalty); i++) {
        const kick = i === shoots;
        const minute = start + rng.int(1, minutes);
        const roll = territorial ? 0 : rng.next();
        // Pênalti: a conversão depende de quem bate (o mesmo sorteio; só a chance muda).
        const taker = context.setPieces && kick && setups ? takerSkill(setups[side], 'penalty') : null;
        const raw = kick ? PENALTY_XG * (taker === null ? 1 : clamp(1 + (taker - 74) * .005, .86, 1.09)) : roll < .65 ? .045 : roll < .93 ? .145 : .31;
        const xg = kick ? raw : territorial ? chances[i].xg : unified ? opportunity(raw, tuning.conversion, sign * balance * .47 + edge[side] * .44)
          : clamp(raw * Math.exp(sign * balance * .49 + edge[side]) * tuning.conversion / (1 + .18 * Math.abs(balance)), .025, .62);
        const blocked = marking && !kick ? clamp(.14 + (marking.backline - 60) * .003 + (marking.instructions.compactacao - 3) * .018, .07, .28) : 0;
        const sampled = finish && marking
          ? shotProbabilities(xg, finish.attack, marking.keeper, condition?.[side] ?? finish.condition - start * .14, condition?.[opp] ?? marking.condition - start * .14, blocked, kick)
          : null;
        const hit = sampled?.onTarget ?? (kick ? .89 : clamp(.35 + (xg - .111) * .56 + (attack.finish - 64) * .0015, .25, .70));
        const conversion = sampled?.goal ?? clamp(xg * (1 + (attack.finish - defense.keeper) * .004) / hit, .02, .95);
        if (chances[i]?.offside) {
          emit({ type: 'offside', minute, side });
          if (rng.next() < xg) emit({ type: 'goal_disallowed', minute, side });
          continue;
        }
        s.shots++;
        s.xg += xg;
        const boost = record ? emit({ type: 'shot', minute, side, xg, ...(kick ? { penalty: true } : {}), ...(!kick && chances[i]?.look ? { look: chances[i].look } : {}) }) : undefined;
        const converts = typeof boost === 'number' ? clamp(conversion * boost, .01, .97) : conversion;
        const blockedShot = !!blocked && rng.next() < blocked;
        if (!blockedShot && rng.next() < hit) {
          s.onTarget++;
          if (rng.next() < converts) { score[side]++; emit({ type: 'goal', minute, side, ...(kick ? { penalty: true } : {}) }); continue; }
          if (record) emit({ type: 'shot_saved', minute, side });
        } else if (record) {
          if (blockedShot && rng.next() < .02) {
            score[side]++;
            emit({ type: 'goal', minute, side, ownGoal: true });
          } else emit({ type: blockedShot ? 'shot_blocked' : 'shot_off', minute, side });
        }
        if (kick) emit({ type: 'penalty_miss', minute, side, penalty: true });
      }
    }
    return share;
  };
  return { setTeams, block, score, stats, events, possession: () => periods ? possession / periods : 50 };
}

export function simulateFastModel(home: TeamSetup, away: TeamSetup, seed: number, context: FixtureContext = {}) {
  const simulation = createFastSimulation(seed, context);
  const { score, stats, events, block } = simulation;
  simulation.setTeams(home, away);
  for (let minute = 0; minute < 90; minute += 15) block(minute);
  const [aggH, aggA] = context.aggregate || [0, 0];
  const extraTime = !!(context.extraTime && score.home + aggH === score.away + aggA);
  if (extraTime) { block(90); block(105); }
  stats.home.possession = Math.round(clamp(simulation.possession(), 25, 75));
  stats.away.possession = 100 - stats.home.possession;
  const totals = { shots: 0, onTarget: 0, xg: 0, fouls: 0, corners: 0, yellows: 0, reds: 0, penalties: 0, injuries: 0, homePossession: stats.home.possession };
  for (const key of ['shots', 'onTarget', 'xg', 'fouls', 'corners', 'yellows', 'reds', 'penalties', 'injuries'] as const) totals[key] = stats.home[key] + stats.away[key];
  return { homeGoals: score.home, awayGoals: score.away, extraTime, events: events.sort((a, b) => a.minute - b.minute), stats, totals };
}

type KickTeam = { takers: EnginePlayer[]; keeper: EnginePlayer };
export function shootoutFromPlayers(home: KickTeam, away: KickTeam, seed: number) {
  const rng = createRng(deriveSeed(seed, 'shootout-football-v2'));
  const size = Math.min(home.takers.length, away.takers.length);
  if (!size) return null;
  const quality = (p: EnginePlayer) => p.attributes.finalizacao * .48 + p.attributes.tecnica * .12 + p.attributes.compostura * .3 + p.condition * .1;
  const order = (team: KickTeam) => team.takers.slice().sort((a, b) => quality(b) - quality(a) || a.id.localeCompare(b.id)).slice(0, size);
  const takers = { home: order(home), away: order(away) };
  const score = { home: 0, away: 0 };
  const kicks: { side: Side; player: string; scored: boolean }[] = [];
  const first = rng.next() < .5 ? 'home' : 'away';
  const second = first === 'home' ? 'away' : 'home';
  const take = (side: Side, i: number) => {
    const keeper = (side === 'home' ? away : home).keeper;
    const taker = takers[side][i % size];
    const saving = .6 * keeper.attributes.reflexos + .4 * keeper.attributes.posicionamentoGol;
    const scored = rng.next() < clamp(.75 + (quality(taker) - saving) * .004, .58, .88);
    if (scored) score[side]++;
    kicks.push({ side, player: taker.id, scored });
  };
  for (let i = 0; i < 5 || score.home === score.away; i++) {
    take(first, i);
    if (i < 5 && (score[first] > score[second] + 5 - i || score[second] > score[first] + 4 - i)) break;
    take(second, i);
    if (i < 5 && Math.abs(score.home - score.away) > 4 - i) break;
  }
  return { ...score, winner: score.home > score.away ? 'home' as const : 'away' as const, kicks };
}
