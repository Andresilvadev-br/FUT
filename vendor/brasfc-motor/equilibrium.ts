import { PLAYER_ORDERS, fitsOrder } from '#lib/domain/player-orders.ts';
import { ROLES, roleCompatibility } from '#lib/engine/roles.ts';
import { positionExecution } from '#lib/domain/lineup-optimizer.ts';
import { FORMATIONS } from '#lib/domain/tactics.ts';
import { paramsFromInstructions, presetInstructions } from '#lib/engine/instructions.ts';
import type { TacticalInstructions } from '#lib/engine/instructions.ts';
import type { Attributes } from '#lib/engine/attributes.ts';
import type { TeamSetup, Side } from '#lib/engine/types.ts';

const limit = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
export const HOME_FACTOR = 1.035;
export const PENALTY_XG = .78;
export const MAX_XG = .95;

export function finishing(attributes: Attributes, header = false) {
  return .60 * (header ? attributes.cabeceio : attributes.finalizacao) + .27 * attributes.compostura + .13 * attributes.tecnica;
}

export function goalkeeping(attributes: Attributes) {
  return .45 * attributes.reflexos + .30 * attributes.posicionamentoGol + .15 * attributes.defesa + .10 * attributes.agilidade;
}

export function physicalFactor(condition: number) {
  return .76 + limit(condition, 30, 100) * .0024;
}

export function opportunity(base: number, conversion: number, edge: number) {
  return limit(base * conversion * Math.exp(edge), .005, MAX_XG);
}

/** Alvo e conversão são probabilidades condicionais. O bloqueio continua sendo uma ação do lance. */
export function shotProbabilities(xg: number, finisher: number, keeper: number, condition: number, keeperCondition: number, blocked: number, penalty = false) {
  const onTarget = penalty ? .89 : limit(.44 + (xg - .105) * .85 + (finisher - 60) * .0024, .22, .86) * physicalFactor(condition);
  const execution = penalty ? 1 : limit(.965 + (finisher - keeper) * .0042 + (condition - keeperCondition) * .0014, .73, 1.22);
  const goal = limit(xg * execution / (onTarget * (1 - blocked)), .012, .96);
  return { onTarget, goal };
}

export interface MatchProfile {
  buildup: number;
  attack: number;
  backline: number;
  keeper: number;
  condition: number;
  speed: number;
  coverSpeed: number;
  outlets: number;
  support: number;
  control: number;
  instructions: TacticalInstructions;
}

const profiles = new WeakMap<TeamSetup, MatchProfile>();
const positionalProfiles = new WeakMap<TeamSetup, MatchProfile>();
const liveProfiles = new WeakMap<TeamSetup, MatchProfile>();
export function matchProfile(team: TeamSetup, positionAware = false, live = false): MatchProfile {
  const cache = live ? liveProfiles : positionAware ? positionalProfiles : profiles;
  const saved = cache.get(team);
  if (saved) return saved;
  const players = new Map(team.players.map(player => [player.id, player]));
  const shape = FORMATIONS[team.tactic.formation];
  const instructions = team.tactic.instructions ?? presetInstructions(team.tactic.mentality, team.tactic.style);
  const params = paramsFromInstructions(team.tactic.mentality, team.tactic.style, instructions);
  let buildup = 0, attack = 0, backline = 0, speed = 0, coverSpeed = 0, condition = 0;
  let attackWeight = 0, backWeight = 0, total = 0, outlets = 0, support = 0;
  let keeper = 25;
  for (const [i, id] of team.tactic.lineup.entries()) {
    const player = players.get(id);
    const spot = shape[i];
    if (!player || !spot) continue;
    const a = player.attributes;
    const execution = positionAware ? positionExecution(player, spot.position) : 1;
    if (spot.position === 'GOL') { keeper = goalkeeping(a) * execution; continue; }
    const roleId = live ? team.tactic.roles?.[i] : undefined;
    const role = roleId && Object.hasOwn(ROLES, roleId) && ROLES[roleId].positions.includes(spot.position) ? ROLES[roleId] : null;
    const roleFactor = role ? 1 + (roleCompatibility(a, role.id, spot.position) - 60) / 260 : 1;
    const orderId = live ? team.tactic.playerOrders?.[id] : undefined;
    const order = orderId && fitsOrder(orderId, spot.position) ? PLAYER_ORDERS[orderId] : undefined;
    const creation = .30 * a.passe + .20 * a.visao + .20 * a.decisoes + .15 * a.tecnica + .15 * a.dominio;
    const defending = .32 * a.desarme + .28 * a.antecipacao + .26 * a.posicionamento + .14 * a.concentracao;
    const gain = (order?.attack || 0) + (role?.space.attack || 0);
    const cover = (order?.defend || 0) + (role?.space.defend || 0);
    const ahead = limit((64 - spot.y + gain) / 44, .12, 1);
    const behind = limit((spot.y - 28 - cover) / 45, .10, 1);
    const mastery = live ? 1 + ((team.familiarity?.roles?.[id] ?? 60) - 60) / 350 : 1;
    buildup += creation * execution * roleFactor * mastery;
    attack += finishing(a) * ahead * execution * roleFactor * mastery;
    backline += defending * behind * execution * roleFactor * mastery;
    speed += (.65 * a.velocidade + .35 * a.aceleracao) * ahead;
    coverSpeed += (.65 * a.velocidade + .35 * a.aceleracao) * behind;
    condition += player.condition;
    attackWeight += ahead;
    backWeight += behind;
    total++;
    if (spot.x > 75 || spot.x < 25) outlets += ahead * (1 + (order?.width || 0));
    if (spot.y >= 30 && spot.y <= 59) support += 1;
  }
  const result = { buildup: buildup / Math.max(1, total), attack: attack / Math.max(.1, attackWeight),
    backline: backline / Math.max(.1, backWeight), keeper, condition: condition / Math.max(1, total),
    speed: speed / Math.max(.1, attackWeight), coverSpeed: coverSpeed / Math.max(.1, backWeight), outlets, support, control: params.passAccuracy + (live ? ((team.familiarity?.execution ?? 60) - 60) * .003 - ((team.tactic.freedom ?? 2) - 2) * .025 : 0), instructions };
  cache.set(team, result);
  return result;
}

export function advantage(own: MatchProfile, opp: MatchProfile, side: Side, homeAdvantage: boolean) {
  return (homeAdvantage ? (side === 'home' ? 1 : -1) * (HOME_FACTOR - 1) * 2 : 0) +
    (own.buildup - opp.buildup) * .013 + (own.attack - opp.attack) * .015 +
    (own.backline - opp.backline) * .016 + (own.keeper - opp.keeper) * .006 +
    (own.condition - opp.condition) * .003;
}

/** As características de campo influenciam a saída e a qualidade das chegadas. */
export function matchup(own: MatchProfile, opp: MatchProfile, a = own.instructions, d = opp.instructions) {
  const pos = (v: number) => Math.max(0, v);
  // A circulação com pontas só progride quando há saída aberta e cobertura por dentro.
  const outletSpace = pos(own.outlets - 1.45) * (a.construcao === 1 ? .17 : .077) *
    (1 - pos(d.pressao - 3) * .12 + pos(d.laterais - 2) * .16);
  const circulation = (own.control - opp.control) * .22 + (own.support - 3) * .014 + outletSpace;
  const depth = pos(d.linha - 3) * pos(a.profundidade - 2) * (.010 + pos(own.speed - opp.speed + 4) * .00042);
  const width = pos(a.amplitude - 2) * pos(d.compactacao - 2) * (.003 + own.outlets * .004);
  const pressing = pos(d.pressao - 2) * (.016 - (a.construcao - 2) * .011 - (own.buildup - opp.backline) * .0003);
  const risk = (a.presencaArea - 3) * .021 - (d.compactacao - 3) * .011;
  const transition = pos(d.laterais - 2) * (a.aoRecuperar === 'contra-ataque' ? .030 : .005);
  const fatigue = (pos(a.ritmo - 3) + pos(a.pressao - 3)) * (100 - own.condition) * .00065;
  return limit(circulation + depth + width - pressing + risk + transition - fatigue, -.19, .19);
}
