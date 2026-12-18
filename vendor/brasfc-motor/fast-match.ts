import { Match, annotate, type MatchOptions } from '#lib/engine/match.ts';
import { FORMATIONS } from '#lib/domain/tactics.ts';
import { createRng, deriveSeed } from '#lib/domain/rng.ts';
import type { EnginePlayer, PlayerState, Side, TeamSetup } from '#lib/engine/types.ts';
import { createFastSimulation, matchEngineRules, type FastEvent, type FixtureContext } from './v2-football.ts';

const SIDES = ['home', 'away'] as const;
const OTHER = { home: 'away', away: 'home' } as const;
const MINUTE = 60;
const scoringRole: Record<string, number> = { GOL: .05, ZAG: .6, LD: .75, LE: .75, VOL: .85, MC: 1.3, MEI: 2.4, PE: 2.8, PD: 2.8, ATA: 4 };

type Options = Omit<MatchOptions, 'rules' | 'replay'> & {
  context: FixtureContext;
  prepare?: (side: Side, setup: TeamSetup) => TeamSetup;
};

/** Usa do confronto original apenas o estado dos atletas, relógio, decisões e registro. */
export class FastMatch extends Match {
  private readonly simulation;
  private readonly actors;
  private profilesDirty = true;
  private athleticChange = false;
  private shooter: PlayerState | undefined;

  constructor(private readonly options: Options) {
    super({ ...options, rules: matchEngineRules(options.context) }, true);
    this.actors = createRng(deriveSeed(this.seed, 'fast-action-actors'));
    this.simulation = createFastSimulation(this.seed, options.context, event => this.record(event));
  }

  private setupFor(side: Side): TeamSetup {
    const team = this.teams[side];
    const available = new Set(this.onPitch(side).filter(player => !player.injured).map(player => player.id));
    const lineup = team.tactic.lineup.map(id => available.has(id) ? id : '');
    const setup = { ...team.setup, tactic: { ...team.tactic, lineup, instructions: team.instructions, roles: [...team.roles] } };
    return this.options.prepare?.(side, setup) ?? setup;
  }

  private pick(side: Side, weight: (player: EnginePlayer, state: PlayerState) => number, exclude?: string) {
    const candidates = this.onPitch(side).filter(player => player.id !== exclude && !player.injured);
    const weights = candidates.map(state => weight(this.player(state.id)!, state));
    const total = weights.reduce((sum, value) => sum + value, 0);
    if (total <= 0) return undefined;
    let roll = this.actors.next() * total;
    return candidates.find((_, i) => (roll -= weights[i]) < 0);
  }

  private record(event: FastEvent) {
    const { type, side } = event;
    if (type === 'shot') {
      const slots = FORMATIONS[this.teams[side].tactic.formation];
      // Pênalti: cobra quem bate melhor (goleiro só se for um batedor de verdade). Jogada: o goleiro não finaliza.
      // O sorteio consome o mesmo número do gerador, então placar e lances do motor não mudam.
      const keeper = (player: EnginePlayer, state: PlayerState) => slots[state.slot].position === 'GOL' || player.position === 'GOL';
      this.shooter = this.pick(side, (player, state) => {
        const skill = player.attributes.finalizacao + player.attributes.compostura;
        if (event.penalty) return keeper(player, state) && player.attributes.finalizacao < 75 ? 0 : Math.pow(skill / 100, 4);
        return keeper(player, state) ? 0 : scoringRole[slots[state.slot].position] * skill;
      }) ?? this.onPitch(side)[0];
      this.emit(type, { side, player: this.shooter?.id, data: { xg: event.xg ?? 0, penalty: !!event.penalty } });
      // Onde e como a chance nasceu, só para a animação (fora dos dados do evento).
      if (event.look) annotate(this.events.at(-1) ?? null, { look: event.look });
    } else if (type === 'goal') {
      this.score[side]++;
      const assist = event.penalty || event.ownGoal ? undefined : this.pick(side, player => player.position === 'GOL' ? 0 : player.attributes.passe, this.shooter?.id)?.id;
      const scorer = event.ownGoal ? this.pick(OTHER[side], p => p.attributes.desarme)?.id : this.shooter?.id;
      this.stoppageSeconds += 30;
      this.emit(type, { side, player: scorer, other: assist, data: { ...(assist ? { assist } : {}), penalty: !!event.penalty, ownGoal: !!event.ownGoal } });
    } else if (type === 'shot_saved') {
      this.emit(type, { side: OTHER[side], player: this.teams[OTHER[side]].gkId, other: this.shooter?.id });
    } else if (type === 'shot_blocked' || type === 'shot_off' || type === 'penalty_miss') {
      this.emit(type, { side, player: this.shooter?.id });
    } else if (type === 'yellow' || type === 'red') {
      const active = this.onPitch(side).length;
      const eligible = type === 'red' && active <= 7 ? undefined : this.pick(side, (player, state) =>
        type === 'yellow' && state.yellow > 0 && active <= 7 ? 0 : (player.attributes.desarme + player.attributes.forca) *
        (this.options.context.calmCards && type === 'yellow' && state.yellow > 0 ? .18 : 1));
      if (eligible) {
        this.card(eligible, type);
        if (eligible.sentOff) this.athleticChange = true;
      }
    } else if (type === 'goal_disallowed') {
      this.emit(type, { side, player: this.events.at(-1)?.player, data: { reason: 'offside' } });
    } else if (type === 'injury') {
      const state = this.pick(side, (_player, athlete) => 130 - athlete.condition);
      if (!state) return;
      state.injured = true;
      this.athleticChange = true;
      this.stoppageSeconds += MINUTE;
      this.emit(type, { side, player: state.id });
    } else {
      if (type === 'corner') this.stoppageSeconds += 6;
      if (type === 'foul') this.stoppageSeconds += 12;
      this.emit(type, { side, player: this.pick(side, player => player.attributes.passe)?.id });
    }
  }

  shootoutTeam(side: Side) {
    const setup = this.setupFor(side), players = new Map(setup.players.map(player => [player.id, player]));
    const takers = this.onPitch(side).filter(player => !player.injured)
      .map(({ id, condition }) => ({ ...players.get(id)!, condition }));
    const keeper = takers.find(player => player.id === this.teams[side].gkId) ??
      takers.find(player => player.position === 'GOL') ?? takers[0];
    return { takers, keeper };
  }

  override step(): boolean {
    return this.advanceTo(this.tick + 1);
  }

  /** A apresentação pode avançar alguns segundos, ou ir direto ao próximo minuto sem desenhar. */
  advanceTo(limit: number): boolean {
    while (!this.finished && this.tick < limit) {
      const offset = this.tick % MINUTE;
      if (!offset || this.phase === 'half_time') {
        const decisions = this.applied.length;
        this.applyDecisions();
        if (this.phase === 'half_time') this.startPeriod();
        this.profilesDirty ||= this.applied.length !== decisions;
      }
      const boundary = this.tick + MINUTE - this.tick % MINUTE;
      this.tick = Math.min(limit, boundary);
      if (this.tick < boundary) break;
      if (this.profilesDirty) {
        this.simulation.setTeams(this.setupFor('home'), this.setupFor('away'));
        this.profilesDirty = false;
      }
      const condition = { home: 0, away: 0 };
      const dismissals = { home: 0, away: 0 };
      for (const side of SIDES) {
        const active = this.onPitch(side);
        for (const state of active) {
          const stamina = this.player(state.id)!.attributes.resistencia;
          state.condition = Math.max(1, state.condition - (.16 + this.teams[side].instructions.pressao * .019 + (100 - stamina) * .00056) * (this.options.context.relaxedFitness ? .40 : 1));
          condition[side] += state.condition;
        }
        condition[side] /= Math.max(1, active.length);
      }
      for (const state of this.states.values()) if (state.sentOff) dismissals[state.side]++;
      const share = this.simulation.block(this.elapsedMinute - 1, 1, condition, dismissals.away - dismissals.home);
      this.possession.home += share;
      this.possession.away += 100 - share;
      this.profilesDirty ||= this.athleticChange;
      this.athleticChange = false;
      const end = this.events.length;
      // A estatística do lance fica no minuto que acabou, mesmo quando o instante coincide com o intervalo.
      for (let i = end - 1; i >= 0 && this.events[i].tick === this.tick; i--) this.events[i].tick--;
      this.checkClock();
    }
    return !this.finished;
  }

  override runToEnd() {
    this.advanceTo(20_000);
    if (!this.finished) throw Error('A partida rápida ultrapassou o limite do relógio.');
    return this.result();
  }
}
