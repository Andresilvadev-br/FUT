import { Match, annotate, type MatchOptions } from '#lib/engine/match.ts';
import { FORMATIONS } from '#lib/domain/tactics.ts';
import { createRng, deriveSeed } from '#lib/domain/rng.ts';
import type { EnginePlayer, PlayerState, Side, TeamSetup } from '#lib/engine/types.ts';
import { createFastSimulation, matchEngineRules, takerOf, TAKER_SCORE, type FastEvent, type FixtureContext } from './v2-football.ts';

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
  private penaltyShot = false;
  /**
   * Sorteios só dos registros da bola parada (lateral, tiro de meta, falta direta, mão na bola, cera). Gerador próprio,
   * com semente derivada: não consome nada do sorteio da partida nem do sorteio dos jogadores, então placar,
   * estatísticas, notas e cansaço continuam exatamente os mesmos.
   */
  private readonly extras;

  constructor(private readonly options: Options) {
    super({ ...options, rules: matchEngineRules(options.context) }, true);
    this.actors = createRng(deriveSeed(this.seed, 'fast-action-actors'));
    this.extras = createRng(deriveSeed(this.seed, 'fast-restarts'));
    this.simulation = createFastSimulation(this.seed, options.context, event => this.record(event));
  }

  private setupFor(side: Side): TeamSetup {
    const team = this.teams[side];
    const available = new Set(this.onPitch(side).filter(player => !player.injured).map(player => player.id));
    const lineup = team.tactic.lineup.map(id => available.has(id) ? id : '');
    const setup = { ...team.setup, tactic: { ...team.tactic, lineup, instructions: team.instructions, roles: [...team.roles] } };
    return this.options.prepare?.(side, setup) ?? setup;
  }

  /** Revisão 13: quem cobra é o escolhido pelo treinador (se em campo) ou o melhor em campo nessa cobrança. */
  private taker(side: Side, kind: 'penalty' | 'freeKick' | 'cornerRight' | 'cornerLeft') {
    if (!this.options.context.setPieces) return undefined;
    const field = this.onPitch(side).filter(player => !player.injured && !player.sentOff);
    const byId = new Map(field.map(state => [state.id, state]));
    const athletes = this.teams[side].setup.players.filter(player => byId.has(player.id));
    const chosen = takerOf(athletes, this.teams[side].tactic.takers?.[kind], kind);
    return chosen ? byId.get(chosen.id) : undefined;
  }

  private pick(side: Side, weight: (player: EnginePlayer, state: PlayerState) => number, exclude?: string) {
    const candidates = this.onPitch(side).filter(player => player.id !== exclude && !player.injured);
    const weights = candidates.map(state => weight(this.player(state.id)!, state));
    const total = weights.reduce((sum, value) => sum + value, 0);
    if (total <= 0) return undefined;
    let roll = this.actors.next() * total;
    return candidates.find((_, i) => (roll -= weights[i]) < 0);
  }

  private record(event: FastEvent): number | void {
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
      // Batedor escolhido pelo treinador, se estiver em campo. O sorteio acima continua consumindo o mesmo número.
      if (event.penalty) this.shooter = this.taker(side, 'penalty') ?? this.shooter;
      this.penaltyShot = !!event.penalty;
      // Falta direta: chance de 17 a 34 m, sem ser no contra-ataque, logo depois de uma falta do rival (neste minuto ou no anterior).
      // A falta e o chute são os do motor; o registro só diz que o chute foi a cobrança.
      const foul = !event.penalty && event.look && !event.look.counter ? this.recentFoul(OTHER[side]) : undefined;
      const distance = event.look ? 105 - event.look.x : 0;
      const direct = !!foul && distance >= 17 && distance <= 34 && Math.abs(event.look!.y - 34) < 20 && this.extras.next() < .85;
      if (direct) {
        this.shooter = this.taker(side, 'freeKick') ?? this.shooter;
        annotate(foul!, { freeKick: true });
        this.emit('free_kick', { side, player: this.shooter?.id, data: { direct: true } });
      }
      const handball = !!event.penalty && this.extras.next() < .2;
      this.emit(type, { side, player: this.shooter?.id, data: { xg: event.xg ?? 0, penalty: !!event.penalty, ...(handball ? { handball: true } : {}) } });
      // Onde e como a chance nasceu, só para a animação (fora dos dados do evento).
      if (event.look) annotate(this.events.at(-1) ?? null, { look: direct ? { ...event.look, freeKick: true } : event.look });
      // Falta direta (revisão 13): a técnica de quem cobra muda a chance de gol desse chute.
      if (direct && this.options.context.setPieces && this.shooter) {
        const athlete = this.teams[side].setup.players.find(player => player.id === this.shooter!.id);
        if (athlete) return Math.max(.85, Math.min(1.18, 1 + (TAKER_SCORE.freeKick(athlete) - 66) * .008));
      }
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
      // Chute para fora (não de pênalti): tiro de meta do goleiro rival.
      if (type === 'shot_off' && !this.penaltyShot) this.emit('goal_kick', { side: OTHER[side], player: this.teams[OTHER[side]].gkId });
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
      let player = this.pick(side, player => player.attributes.passe)?.id;
      const roll = type === 'foul' || type === 'pass_fail' ? this.extras.next() : 1;
      // Escanteio (revisão 13): sorteia o lado (gerador da bola parada) e cobra o batedor daquele lado.
      const flank = type === 'corner' && this.options.context.setPieces ? (this.extras.next() < .5 ? 'right' : 'left') : null;
      if (flank) player = this.taker(side, flank === 'right' ? 'cornerRight' : 'cornerLeft')?.id ?? player;
      this.emit(type, { side, player, ...(type === 'foul' && roll < .05 ? { data: { handball: true } } : flank ? { data: { flank } } : {}) });
      // Passe errado: parte das bolas sai pela lateral ou pela linha de fundo.
      if (type === 'pass_fail' && roll < .38) this.emit('throw_in', { side: OTHER[side] });
      else if (type === 'pass_fail' && roll < .46) this.emit('goal_kick', { side: OTHER[side], player: this.teams[OTHER[side]].gkId });
    }
  }

  private recentFoul(side: Side) {
    for (let i = this.events.length - 1; i >= 0 && this.events[i].tick >= this.tick - MINUTE - 1; i--) {
      const e = this.events[i];
      if (e.type === 'foul' && e.side === side && !(e as { visual?: { freeKick?: boolean } }).visual?.freeKick) return e;
    }
    return undefined;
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
      // Cera: quem vence no fim demora para repor. Só registro (o acréscimo do motor não muda).
      const lead = this.score.home - this.score.away;
      if (this.elapsedMinute >= 75 && lead && this.extras.next() < .07) {
        const slow = lead > 0 ? 'home' : 'away';
        this.emit('time_wasting', { side: slow, player: this.teams[slow].gkId });
      }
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
