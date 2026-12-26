// Carreira online (Fases 03–05). Um Durable Object por carreira: guarda o estado do jogo, aplica só os comandos que
// cada treinador pode dar ao próprio clube e roda a rodada com o motor oficial quando todos confirmam (clássico) ou no
// horário marcado (agendado). O cliente nunca envia resultado: envia decisões; quem simula e grava é o servidor.
import { DurableObject } from 'cloudflare:workers';
import { V2, ENGINE_HASH } from './engine.generated.js';
import { loadCatalog } from './catalog.js';
import { stripMedia, hasMedia } from './media.js';
import { coachCards } from './cards.js';
import { forgiveCoachLoans } from './loans.js';
import { LiveRound } from './live.js';
import { nextRoundTime, advanceSession, halfSeconds } from './schedule.js';

import { gz, packState } from './pack.js';
const ungz = async body => JSON.parse(await new Response(body.pipeThrough(new DecompressionStream('gzip'))).text());
const reply = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json; charset=utf-8' } });
const refuse = (status, error, message) => reply({ error, message }, status);
class Refused extends Error { constructor(status, code, message) { super(message); this.status = status; this.code = code; } }
const no = (status, code, message) => { throw new Refused(status, code, message); };

// Comandos que um treinador pode dar. club: o argumento N é o id do clube e tem de ser o clube dele. coach: o argumento
// N é o índice do treinador e tem de ser o dele. Funções de transferência entre clubes entram na Fase 07 (validação
// atômica entre dois humanos).
export const COMMANDS = {
  moveInGrid: { club: 1 }, applyShape: { club: 1 }, autoGrid: { club: 1 }, saveLineupPreset: { club: 1 }, loadLineupPreset: { club: 1 },
  deleteLineupPreset: { club: 1 }, setTraining: { club: 1 }, autoTraining: { club: 1 }, copyTraining: { club: 1 }, train: { club: 1 },
  setTicket: { club: 1 }, setAcademy: { club: 1 }, expandStadium: { club: 1 }, renameStadium: { club: 1 }, upgradeArena: { club: 1 },
  restyleArena: { club: 1 }, rebuildArchitecture: { club: 1 }, takeLoan: { club: 1 }, repayLoan: { club: 1 }, toggleWatch: { club: 1 },
  listMarketPlayer: { club: 1 }, unlistMarketPlayer: { club: 1 }, quickSell: { club: 1 }, releasePlayer: { club: 1 }, releaseYouth: { club: 1 },
  promoteYouth: { club: 1 }, signProspect: { club: 1 }, negotiateSponsor: { club: 1 }, chooseSponsor: { club: 1 },
  chooseSlotSponsor: { club: 1 }, chooseTv: { club: 1 }, renewContract: { club: 1 }, convinceToStay: { club: 1 },
  acceptRetirement: { club: 1 }, hireStaff: { club: 1 }, fireStaff: { club: 1 }, hireFreeAgent: { club: 1 },
  exerciseLoanOption: { club: 1 }, actMarketOffer: { club: 1 }, askBoardBudget: { club: 1 }, shiftBudget: { club: 1 },
  setAutoRenew: { coach: 1 }, setAssistantSubs: { coach: 1 }, leaveNation: { coach: 1 }, answerPress: { coach: 1 }, answerBoard: { coach: 1 },
  // Mercado com clubes da IA: o comprador é o clube do treinador e o motor avalia a resposta do outro lado.
  swapOffer: { club: 2 }, signPrecontract: { club: 2, cpu: 1 }, activateReleaseClause: { club: 2, cpu: 1 }, requestLoan: { club: 1 },
  // Compra direta: o preço vem do cliente, então o servidor exige que cubra o que o clube vendedor pede.
  transfer: { club: 2, cpu: 1, check: (game, args) => {
    const [from, , playerId, selling, agreed] = args;
    const player = game.clubs[from]?.players.find(entry => entry.id === playerId);
    if (selling || !player || typeof agreed !== 'number' || agreed < V2.askingPrice(game, player, from)) no(403, 'price_refused', 'O clube vendedor não aceita esse valor.');
  } },
  acceptJob: { offer: 1 }, declineJob: { offer: 1 },
  toggleCallup: { nation: 1 }, autoCallup: { nation: 1 },
  // Capitão, batedores e uniforme reserva do próprio clube.
  setSetPiece: { club: 1 }, setAwayKit: { club: 1 },
};
const TACTIC_KEYS = ['formation', 'mentality', 'style', 'intensity', 'corridor'];
// Ausência (Fase 07): sem sinal por 48 h o treinador fica "ausente" (o auxiliar escala e ele não trava a rodada); com
// 72 h a diretoria demite. LIVE_ABSENT_MS encurta o prazo nos testes.
const HOUR = 3600_000;
const OFFERS_MAX = 40, OFFERS_PER_BUYER = 6;

export class CareerRoom extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.game = null;           // estado do motor em memória
    this.packed = null;         // último estado gravado (gzip), para servir sem recomprimir
    this.queue = Promise.resolve();
    this.live = null;           // rodada ao vivo em andamento (Fase 06)
    this.loop = null;
  }
  // Uma alteração por vez: o estado nunca vê dois comandos misturados.
  serial(task) { const run = this.queue.then(task, task); this.queue = run.catch(() => {}); return run; }
  key(part) { return `carreiras/${this.meta.id}/${part}.json.gz`; }
  async loadMeta() {
    if (!this.meta) {
      this.loadingMeta ||= this.ctx.storage.get('meta');
      try { this.meta = await this.loadingMeta; } finally { this.loadingMeta = null; }
    }
    if (this.meta) for (const c of this.meta.coaches) c.seen ||= Date.now(); // carreiras de antes da Fase 07
    return this.meta;
  }
  async saveMeta() { await this.ctx.storage.put('meta', this.meta); }
  async loadGame() {
    if (this.game) return this.game;
    if (this.loadingGame) return this.loadingGame;
    this.loadingGame = this.readGame();
    try { return await this.loadingGame; } finally { this.loadingGame = null; }
  }
  async readGame() {
    let bytes = this.packed;
    if (!bytes) {
      const obj = await this.env.SAVES.get(this.key('estado'));
      if (!obj) no(404, 'career_missing', 'Carreira não encontrada.');
      bytes = new Uint8Array(await obj.arrayBuffer());
      this.packed = bytes;
    }
    this.game = V2.prepareState(await ungz(new Blob([bytes]).stream()));
    // Saves gravados antes do enxugamento dos resultados antigos: a memória cai já na leitura (a simulação não lê
    // esses detalhes; o estado final é o mesmo, e o aparelho enxuga igual no fim da rodada).
    V2.compactResults(this.game);
    return this.game;
  }
  async persist(previous = false) {
    const archive = previous && this.packed ? this.env.SAVES.put(this.key('anterior'), this.packed) : Promise.resolve();
    const [{ packed, sha }] = await Promise.all([packState(this.game), archive]);
    this.meta.sha = sha;
    await this.env.SAVES.put(this.key('estado'), packed);
    this.packed = packed;
    this.meta.version++;
    this.meta.week = this.game.week; this.meta.year = this.game.year; this.meta.complete = !!this.game.complete;
    this.meta.bytes = this.packed.byteLength;
    try { this.meta.cards = coachCards(V2, this.game); } catch { this.meta.cards = null; }
    await this.saveMeta();
  }
  // Imagens fora do estado (ver media.js). Carreira nova: antes de gravar. Carreira antiga: na primeira visita depois
  // da atualização; a versão sobe e os aparelhos conectados baixam o estado novo (bem menor).
  async saveMedia(media) {
    if (hasMedia(media)) await this.env.SAVES.put(this.key('midia'), await gz(JSON.stringify(media)));
    this.meta.media = 1;
  }
  async ensureLean() {
    if (!this.meta || this.meta.media || this.meta.status !== 'running') return;
    await this.serial(async () => {
      await this.loadMeta();
      if (this.meta.media) return;
      await this.loadGame();
      const media = stripMedia(this.game);
      const old = await this.env.SAVES.get(this.key('anterior'));
      if (old) {
        const previous = await ungz(old.body);
        const extra = stripMedia(previous);
        for (const [id, item] of Object.entries(extra)) media[id] = { ...item, ...(media[id] || {}) };
        await this.env.SAVES.put(this.key('anterior'), (await packState(previous)).packed);
      }
      await this.saveMedia(media);
      await this.persist();
      this.broadcast({ type: 'changed', version: this.meta.version, base: this.meta.version - 1, by: -1, commands: null });
    });
  }
  // Uma vez por liga (pedido do administrador do jogo): quita os empréstimos bancários ativos dos clubes de treinador
  // sem descontar do caixa. Empréstimos tomados depois seguem as regras normais. A versão sobe e os aparelhos baixam o
  // estado novo.
  async forgiveLoans() {
    if (!this.meta || this.meta.loanAmnesty || this.meta.status !== 'running' || this.meta.roundRunning) return;
    await this.serial(async () => {
      await this.loadMeta();
      if (this.meta.loanAmnesty || this.meta.roundRunning) return;
      await this.loadGame();
      const cleared = forgiveCoachLoans(this.game);
      this.meta.loanAmnesty = 1;
      if (!cleared.length) { await this.saveMeta(); return; }
      await this.persist();
      this.broadcast({ type: 'changed', version: this.meta.version, base: this.meta.version - 1, by: -1, commands: null });
    });
  }
  // Uma vez por liga: liga as regras de verba (ver applyBudgetRules no motor). Temporada atual sem teto de contratações
  // e com o teto da folha 50% maior; da próxima em diante, tetos de transferências e de salários calculados por clube.
  async budgetRulesOnce() {
    if (!this.meta || this.meta.budgetRules || this.meta.status !== 'running' || this.meta.roundRunning) return;
    await this.serial(async () => {
      await this.loadMeta();
      if (this.meta.budgetRules || this.meta.roundRunning) return;
      await this.loadGame();
      V2.applyBudgetRules(this.game);
      this.meta.budgetRules = 1;
      await this.persist();
      this.broadcast({ type: 'changed', version: this.meta.version, base: this.meta.version - 1, by: -1, commands: null });
    });
  }
  coachOf(accountId) {
    const i = this.meta.coaches.findIndex(c => c.accountId === accountId);
    if (i < 0) no(403, 'not_member', 'Você não está nesta carreira.');
    return i;
  }
  ownerIndex() { const m = this.meta, id = m.ownerId || m.coaches[0]?.accountId; return m.coaches.findIndex(c => c.accountId === id); }
  // Antecipar a rodada (ou começar a próxima temporada) é decisão só do dono da liga. Os campos de votação seguem no
  // formato antigo para aparelhos ainda não atualizados.
  playNowStatus() {
    const m = this.meta;
    if (m.mode !== 'agendado' || !m.nextRoundAt || m.roundRunning || m.seasonEnding) return null;
    const owner = this.ownerIndex();
    return { targetAt: m.nextRoundAt, owner, ownerOnly: true, accepted: [], voters: [owner], count: 0, total: 1, nextSeason: !!m.complete };
  }
  // Temporada encerrada: começa a próxima (mesmo comando que o aparelho aplica ao receber o aviso).
  async startNextSeason() {
    V2.nextSeason(this.game); this.meta.offers = [];
    await this.persist();
    this.broadcast({ type: 'changed', version: this.meta.version, base: this.meta.version - 1, by: -1, commands: [{ fn: 'nextSeason', args: [] }] });
  }
  async setPlayNowVote(accountId, body) {
    return this.serial(async () => {
      await this.loadMeta(); await this.loadGame();
      const me = this.coachOf(accountId);
      this.touch(me);
      if (me !== this.ownerIndex()) no(403, 'owner_only', 'Só o dono da liga pode adiantar a rodada.');
      const current = this.playNowStatus();
      if (!current) no(409, 'vote_unavailable', 'Não há uma rodada futura disponível para antecipar.');
      if (body?.targetAt != null && Number(body.targetAt) !== current.targetAt) no(409, 'schedule_changed', 'A rodada mudou. Confira o novo horário.');
      if (body?.accept === false) return this.summary(accountId);
      await this.playUntilMatch('adiantada pelo dono da liga', true);
      return this.summary(accountId);
    });
  }
  // Dono da liga: encerra a temporada na hora (o que falta é simulado com o mesmo motor, os jogos dos treinadores
  // com as escalações salvas) e começa a próxima. Temporada longa vai em partes de ~8 s de processamento, gravando
  // entre elas e seguindo pelo alarme: um pedido sozinho não passa do limite do servidor.
  async endSeason(accountId) {
    return this.serial(async () => {
      await this.loadMeta(); await this.loadGame();
      const me = this.coachOf(accountId);
      this.touch(me);
      if (me !== this.ownerIndex()) no(403, 'owner_only', 'Só o dono da liga pode encerrar a temporada.');
      if (this.meta.status !== 'running') no(409, 'not_running', 'A liga não está em andamento.');
      if (this.meta.roundRunning || this.live) no(409, 'round_running', 'Espere a rodada ao vivo terminar.');
      if (!this.meta.seasonEnding) this.meta.seasonEnding = { year: this.game.year, week: this.game.week, at: Date.now() };
      await this.continueEndSeason();
      return this.summary(accountId);
    });
  }
  async continueEndSeason(budget = Number(this.env.END_SEASON_BUDGET) || 8000) {
    const job = this.meta.seasonEnding, t0 = Date.now();
    if (!job) return;
    if (!this.game.complete) {
      this.meta.roundRunning = true;
      try {
        for (let guard = 0; !this.game.complete && guard < 400 && Date.now() - t0 < budget; guard++) {
          let out = null;
          for (let i = 0; i <= this.game.coaches.length && !out?.round; i++) out = V2.submitTurn(this.game, { live: true });
          if (!out?.round) throw Error('A rodada não abriu.');
          for (const entry of out.round.entries) while (entry.match && !entry.match.finished) entry.match.step();
          V2.finishRound(this.game, out.round);
          V2.skipQuietWeeks(this.game);
        }
        V2.compactResults(this.game);
      } catch (error) {
        this.game = null; this.packed = null; this.meta.seasonEnding = null; await this.saveMeta(); throw error;
      } finally { this.meta.roundRunning = false; }
      this.meta.ready = {};
      this.meta.rounds++;
      this.expireOffers();
      this.meta.nextRoundAt = null;
      if (!this.game.complete) {
        // Falta mais: grava o que já foi e continua daqui a pouco.
        await this.persist(true);
        await this.ctx.storage.setAlarm(Date.now() + 200);
        this.broadcast({ type: 'round', version: this.meta.version, sha: this.meta.sha, week: this.game.week, year: this.game.year, lastRound: this.meta.lastRound, nextRoundAt: null });
        return;
      }
      if (this.meta.shiftedSchedule) this.meta.shiftedSchedule.pending = [];
      this.meta.lastRound = { year: job.year, week: job.week, at: Date.now(), reason: 'temporada encerrada pelo dono da liga', decisions: [] };
      await this.persist(true);
      this.broadcast({ type: 'round', version: this.meta.version, sha: this.meta.sha, week: this.game.week, year: this.game.year, lastRound: this.meta.lastRound, nextRoundAt: null });
    }
    this.meta.seasonEnding = null;
    await this.startNextSeason();
    this.meta.nextRoundAt = null;
    await this.armAlarm();
    this.broadcast({ type: 'schedule', nextRoundAt: this.meta.nextRoundAt });
  }
  summary(accountId) {
    const m = this.meta;
    return { id: m.id, engine: ENGINE_HASH, status: m.status, mode: m.mode, version: m.version, year: m.year, week: m.week, complete: m.complete, bytes: m.bytes,
      sha: m.sha, seasonEnding: !!m.seasonEnding, owner: !!accountId && accountId === (m.ownerId || m.coaches[0]?.accountId), halfSeconds: m.schedule?.halfSeconds || 30, me: accountId ? m.coaches.findIndex(c => c.accountId === accountId) : -1, schedule: m.schedule || null, nextRoundAt: m.nextRoundAt || null, playNowVote: this.playNowStatus(),
      coaches: m.coaches.map((c, i) => ({ index: i, name: c.name, username: c.username, clubId: this.game ? this.game.coaches[i]?.clubId ?? null : c.clubId, ready: !!m.ready[c.accountId], online: this.onlineSet().has(c.accountId),
        seenAt: c.seen || null, absent: this.absent(c) })),
      joinRequests: accountId && accountId === (m.ownerId || m.coaches[0]?.accountId) ? (m.joinRequests || []).map(r => ({ accountId: r.accountId, name: r.name, username: r.username, clubId: r.clubId, at: r.at })) : undefined,
      offers: this.openOffers(), lastRound: m.lastRound || null, live: this.live && !this.live.done ? this.live.snapshot(this.connected()) : null };
  }
  // Índices dos treinadores conectados agora.
  connected() { const here = this.onlineSet(true); return new Set(this.meta.coaches.map((c, i) => here.has(c.accountId) ? i : -1).filter(i => i >= 0)); }
  onlineSet(watching = false) { return new Set(this.ctx.getWebSockets().filter(ws => ws !== this.closing && (!watching || ws.deserializeAttachment()?.watching === true)).flatMap(ws => this.ctx.getTags(ws))); }
  broadcast(event) {
    const text = JSON.stringify(event);
    for (const ws of this.ctx.getWebSockets()) { try { ws.send(text); } catch { /* conexão caiu */ } }
  }

  // ---------- criação ----------
  async start(body) {
    if (await this.loadMeta()) no(409, 'already_started', 'Esta carreira já começou.');
    const { id, ownerId, countries, coaches, seed, catalogVersion, mode, schedule } = body;
    const catalog = await loadCatalog(this.env.SAVES, catalogVersion, countries);
    const maxCoaches = Math.max(coaches.length, 5);
    this.game = V2.createCareer(catalog, countries, coaches.map(c => ({ name: c.name, clubId: c.clubId })), seed, { maxCoaches: Math.min(20, maxCoaches), ...(schedule?.relaxedFitness ? { onlineRelaxedFitness: true } : {}) });
    this.game.budgetRules = { from: this.game.year };
    const media = stripMedia(this.game);
    this.meta = { id, ownerId: ownerId || coaches[0]?.accountId, roundRunning: false, version: 0, status: 'running', mode, schedule: schedule || null, catalogVersion, coaches: coaches.map(c => ({ accountId: c.accountId, name: c.name, username: c.username, clubId: c.clubId, seen: Date.now() })), ready: {}, rounds: 0, offers: [], loanAmnesty: 1, budgetRules: 1 };
    await this.saveMedia(media);
    await this.persist();
    await this.armAlarm();
    return this.summary();
  }

  // ---------- comandos ----------
  authorize(index, fn, args) {
    const rule = COMMANDS[fn] || no(403, 'command_not_allowed', 'Esta ação ainda não está disponível no modo online.');
    if (typeof V2[fn] !== 'function') no(400, 'bad_command', 'Ação desconhecida.');
    const coach = this.game.coaches[index];
    if (rule.club !== undefined) {
      const clubId = args[rule.club - 1];
      if (!coach.clubId || clubId !== coach.clubId) no(403, 'not_your_club', 'Você só pode mexer no seu clube.');
    }
    if (rule.coach !== undefined && args[rule.coach - 1] !== index) no(403, 'not_you', 'Você só pode decidir por você.');
    if (rule.cpu !== undefined && this.game.coaches.some(entry => entry.clubId && entry.clubId === args[rule.cpu - 1])) no(403, 'human_club', 'Negociações entre treinadores chegam na próxima fase.');
    if (rule.offer !== undefined && this.game.jobOffers?.find(entry => entry.id === args[rule.offer - 1])?.coach !== index) no(403, 'not_your_offer', 'Esta proposta não é sua.');
    if (rule.nation !== undefined && (!coach.nation || args[rule.nation - 1] !== coach.nation)) no(403, 'not_your_nation', 'Você só convoca a sua seleção.');
    rule.check?.(this.game, args, index);
  }
  tactic(index, patch) {
    const coach = this.game.coaches[index];
    const club = coach.clubId && this.game.clubs[coach.clubId];
    if (!club) no(409, 'no_club', 'Você está sem clube.');
    if (!patch || typeof patch !== 'object') no(400, 'bad_tactic', 'Tática inválida.');
    const t = club.tactic;
    const ids = new Set(club.players.map(p => p.id));
    if (patch.formation !== undefined && !V2.ensureFormation(patch.formation)) no(400, 'bad_tactic', 'Formação inválida.');
    if (patch.mentality !== undefined && !Object.hasOwn(V2.mentalities, patch.mentality)) no(400, 'bad_tactic', 'Mentalidade inválida.');
    if (patch.style !== undefined && !Object.hasOwn(V2.humanStyles, patch.style)) no(400, 'bad_tactic', 'Estilo inválido.');
    if (patch.intensity !== undefined && !['Baixa', 'Normal', 'Alta'].includes(patch.intensity)) no(400, 'bad_tactic', 'Intensidade inválida.');
    if (patch.corridor !== undefined && ![0, 1, 2, 3].includes(patch.corridor)) no(400, 'bad_tactic', 'Corredor inválido.');
    for (const key of TACTIC_KEYS) if (patch[key] !== undefined) t[key] = patch[key];
    if (patch.grid !== undefined) {
      if (patch.grid === null) delete t.grid;
      else if (!patch.grid || typeof patch.grid !== 'object') no(400, 'bad_tactic', 'Escalação inválida.');
      else try { V2.saveGrid(club, patch.grid); } catch (error) { no(400, 'bad_tactic', error.message); }
    }
    if (patch.bench !== undefined) {
      if (patch.bench === null) delete t.bench;
      else {
        if (!Array.isArray(patch.bench) || patch.bench.length > V2.BENCH_SIZE || !patch.bench.every(id => ids.has(id)) || new Set(patch.bench).size !== patch.bench.length) no(400, 'bad_tactic', 'Banco inválido.');
        t.bench = patch.bench;
      }
    }
    // Instruções avançadas, papéis e ordens individuais: só formatos pequenos e conhecidos; o motor sanitiza os valores.
    const small = (value, max) => value && typeof value === 'object' && !Array.isArray(value) && JSON.stringify(value).length <= max;
    if (patch.instructions !== undefined) {
      if (patch.instructions !== null && (!small(patch.instructions, 2000) || !Object.values(patch.instructions).every(v => typeof v === 'number' && Number.isFinite(v)))) no(400, 'bad_tactic', 'Instruções inválidas.');
      if (patch.instructions === null) delete t.instructions; else t.instructions = V2.motor.sanitizeInstructions(patch.instructions, V2.motor.presetInstructions(t.mentality, t.style));
    }
    if (patch.freedom !== undefined) { if (![1, 2, 3].includes(patch.freedom)) no(400, 'bad_tactic', 'Liberdade inválida.'); t.freedom = patch.freedom; }
    if (patch.roles !== undefined) { if (patch.roles !== null && !small(patch.roles, 4000)) no(400, 'bad_tactic', 'Funções inválidas.'); if (patch.roles === null) delete t.roles; else t.roles = patch.roles; }
    if (patch.orders !== undefined) {
      if (patch.orders !== null && (!small(patch.orders, 4000) || !Object.keys(patch.orders).every(id => ids.has(id)))) no(400, 'bad_tactic', 'Ordens inválidas.');
      if (patch.orders === null) delete t.orders; else t.orders = patch.orders;
    }
    if (patch.starters !== undefined && !patch.grid) {
      if (!Array.isArray(patch.starters) || patch.starters.length > 11 || !patch.starters.every(id => ids.has(id))) no(400, 'bad_tactic', 'Titulares inválidos.');
      t.starters = patch.starters;
    }
  }
  async command(accountId, body) {
    return this.serial(async () => {
      await this.loadMeta(); await this.loadGame();
      if (this.meta.status !== 'running') no(409, 'not_running', 'A carreira não está em andamento.');
      if (this.meta.roundRunning) no(409, 'round_running', 'A rodada está sendo jogada.');
      const index = this.coachOf(accountId);
      this.touch(index);
      if (this.meta.ready[accountId] && !this.meta.schedule?.kind) no(409, 'already_ready', 'Você já confirmou. Cancele o "pronto" para mudar o time.');
      // O cliente aplica a mesma ação localmente (o motor é determinístico). Se outro treinador mexeu na carreira
      // desde a versão dele, avisamos para baixar o estado oficial.
      const stale = body.baseVersion !== this.meta.version;
      const list = Array.isArray(body.commands) ? body.commands : [body];
      if (list.length > 50) no(413, 'too_many', 'Ações demais de uma vez.');
      const results = [];
      const started = performance.now();
      try { for (const cmd of list) {
        const args = Array.isArray(cmd.args) ? cmd.args : [];
        if (JSON.stringify(args).length > 20000) no(413, 'too_large', 'Ação grande demais.');
        if (cmd.fn === 'tactic') { this.tactic(index, cmd.patch); results.push(null); continue; }
        if (cmd.fn === 'nextSeason') {
          if (!this.game.complete) no(409, 'season_running', 'A temporada ainda não terminou.');
          V2.nextSeason(this.game); results.push(null); continue;
        }
        this.authorize(index, cmd.fn, args);
        try { results.push(V2[cmd.fn](this.game, ...args) ?? null); }
        catch (error) { no(422, 'command_failed', String(error?.message || 'Ação recusada pelo motor.').slice(0, 200)); }
      }
      await this.persist();
      } catch (error) {
        // Nenhum efeito parcial do lote pode vazar para a próxima operação.
        this.game = null; this.packed = null; this.meta = null;
        await this.loadMeta();
        throw error;
      }
      // Os outros aparelhos aplicam as mesmas ações com o mesmo motor e ficam em dia sem baixar a carreira de novo.
      const shared = JSON.stringify(list).length <= 60_000 ? list.map(cmd => cmd.fn === 'tactic' ? { fn: 'tactic', patch: cmd.patch } : { fn: cmd.fn, args: Array.isArray(cmd.args) ? cmd.args : [] }) : null;
      this.broadcast({ type: 'changed', version: this.meta.version, base: this.meta.version - 1, by: index, commands: shared });
      return { version: this.meta.version, stale, serverMs: Math.round(performance.now() - started), results: results.map(r => (r && typeof r === 'object' ? (r.accepted !== undefined ? { accepted: r.accepted } : null) : r)) };
    });
  }

  // Treinador novo numa carreira em andamento (o Worker já conferiu convite, vaga e clube do catálogo): vira um pedido
  // que o dono aceita ou recusa (janela ao abrir a liga). Aceito, o motor tira o técnico da IA e o clube passa ao
  // treinador do jeito que está; os aparelhos aplicam a mesma chamada do motor.
  async requestJoin(body) {
    return this.serial(async () => {
      await this.loadMeta(); await this.loadGame();
      if (this.meta.status !== 'running') no(409, 'not_running', 'A carreira não está em andamento.');
      if (this.meta.coaches.some(c => c.accountId === body.accountId)) no(409, 'already_member', 'Você já treina um clube nesta carreira.');
      const clubId = String(body.clubId || '');
      const club = this.game.clubs[clubId];
      if (!club || club.guest || !this.game.countries.includes(club.country)) no(400, 'bad_club', 'Clube fora dos países da carreira.');
      if (this.game.coaches.some(c => c.clubId === clubId)) no(409, 'club_taken', 'Esse clube já tem treinador.');
      const list = (this.meta.joinRequests || []).filter(r => r.accountId !== body.accountId);
      if (list.some(r => r.clubId === clubId)) no(409, 'club_taken', 'Outro treinador já pediu esse clube.');
      const request = { accountId: body.accountId, name: String(body.name || 'Treinador').slice(0, 32), username: String(body.username || '').slice(0, 32), clubId, at: Date.now() };
      this.meta.joinRequests = [...list, request].slice(-10);
      await this.saveMeta();
      this.broadcast({ type: 'join-request', request: { ...request } });
      return { pending: true, clubId };
    });
  }
  joinStatus(accountId) {
    const r = (this.meta.joinRequests || []).find(x => x.accountId === accountId);
    return r ? { pending: true, clubId: r.clubId, at: r.at } : { pending: false };
  }
  async cancelJoin(accountId) {
    return this.serial(async () => {
      await this.loadMeta();
      if (!this.meta) return { cancelled: false };
      const before = (this.meta.joinRequests || []).length;
      this.meta.joinRequests = (this.meta.joinRequests || []).filter(r => r.accountId !== accountId);
      if (this.meta.joinRequests.length === before) return { cancelled: false };
      await this.saveMeta();
      this.broadcast({ type: 'join-request', removed: accountId });
      return { cancelled: true };
    });
  }
  async decideJoin(accountId, body) {
    return this.serial(async () => {
      await this.loadMeta(); await this.loadGame();
      if (accountId !== (this.meta.ownerId || this.meta.coaches[0]?.accountId)) no(403, 'not_owner', 'Só o dono da liga aceita treinadores.');
      const request = (this.meta.joinRequests || []).find(r => r.accountId === body.accountId);
      if (!request) no(404, 'no_request', 'Esse pedido não está mais aberto.');
      if (!body.accept) {
        this.meta.joinRequests = this.meta.joinRequests.filter(r => r !== request);
        await this.saveMeta();
        this.broadcast({ type: 'join-request', removed: request.accountId });
        return { accepted: false, accountId: request.accountId };
      }
      if (this.meta.roundRunning) no(409, 'round_running', 'A rodada está sendo jogada. Aceite depois do apito final.');
      if (this.meta.coaches.length >= 20) no(409, 'career_full', 'A carreira está cheia.');
      let index;
      try { index = V2.addCoach(this.game, request.name, request.clubId); }
      catch (error) {
        this.game = null; this.packed = null;
        this.meta.joinRequests = this.meta.joinRequests.filter(r => r !== request);
        await this.saveMeta();
        no(409, 'club_taken', String(error?.message || 'Clube indisponível.').slice(0, 200));
      }
      this.meta.joinRequests = this.meta.joinRequests.filter(r => r !== request);
      this.meta.coaches.push({ accountId: request.accountId, name: this.game.coaches[index].name, username: request.username, clubId: request.clubId, seen: Date.now() });
      await this.persist();
      this.broadcast({ type: 'changed', version: this.meta.version, base: this.meta.version - 1, by: -1, commands: [{ fn: 'addCoach', args: [request.name, request.clubId] }] });
      this.broadcast({ type: 'join-request', removed: request.accountId });
      this.broadcast({ type: 'presence', coaches: this.summary().coaches });
      await this.armAlarm();
      return { accepted: true, accountId: request.accountId, clubId: request.clubId, name: this.game.coaches[index].name, index, version: this.meta.version };
    });
  }

  // ---------- rodada ----------
  async setReady(accountId, ready) {
    return this.serial(async () => {
      await this.loadMeta(); await this.loadGame();
      if (this.meta.status !== 'running') no(409, 'not_running', 'A carreira não está em andamento.');
      this.touch(this.coachOf(accountId));
      if (this.meta.roundRunning) no(409, 'round_running', 'A rodada está sendo jogada.');
      if (this.game.complete) no(409, 'season_over', 'A temporada terminou. Comece a próxima.');
      if (ready) this.meta.ready[accountId] = Date.now(); else delete this.meta.ready[accountId];
      await this.saveMeta();
      this.broadcast({ type: 'ready', coaches: this.summary().coaches });
      if (this.meta.mode === 'classico' && this.everyoneReady()) await this.playRound('todos prontos');
      else await this.armAlarm();
      return this.summary(accountId);
    });
  }
  // Joga a rodada com o motor: cada treinador entrega o time na ordem, o último dispara a rodada. Quem não confirmou
  // (modo agendado) joga com o time como está: o auxiliar escala (o motor completa a escalação de quem não mexeu).
  // Com treinador conectado e jogo de humano na rodada, ela é jogada ao vivo (Ultra Pitch Online); senão, de uma vez.
  // Horário (ou voto) do agendado: joga até chegar a um jogo de verdade. Semanas sem jogo de nenhum treinador e a
  // virada de temporada passam na hora, no mesmo horário (antes cada uma gastava um horário e parecia que não iniciava).
  async playUntilMatch(reason, early = false) {
    for (let step = 0; step < 4; step++) {
      if (this.game.complete) await this.startNextSeason();
      await this.playRound(reason, early, step > 0);
      if (this.meta.roundRunning || this.meta.status !== 'running') return;
      if (!this.game.complete && V2.humanPlays?.(this.game) === false) return; // parou por proposta de emprego
    }
  }
  async playRound(reason, early = false, sameSlot = false) {
    if (this.meta.roundRunning) no(409, 'round_running', 'A rodada já está sendo jogada.');
    if (!sameSlot) {
      const scheduledAt = this.meta.nextRoundAt;
      const startedAt = !early && scheduledAt ? Math.min(Date.now(), Math.max(scheduledAt, this.meta.lastRound?.at || 0)) : Date.now();
      this.meta.shiftedSchedule = advanceSession(this.meta.schedule, scheduledAt, startedAt, this.meta.shiftedSchedule, early);
      this.meta.lastStartAt = startedAt;
    }
    this.meta.playNowVote = null;
    this.meta.roundRunning = true;
    this.meta.nextRoundAt = null;
    this.broadcast({ type: 'round-start', reason });
    const before = { week: this.game.week, year: this.game.year };
    let round;
    try { round = await this.openRound(); }
    catch (error) { this.meta.roundRunning = false; throw error; }
    const human = round.entries.some(entry => entry.match);
    if (human) return this.startLive(round, reason, before);
    const decisions = [];
    if (human) for (const d of V2.assistantOff(this.game, round)) {
      const change = { assistant: true };
      V2.liveDecide(round.entries[d.entry].match, d.side, change);
      decisions.push({ ...d, change, seq: decisions.length + 1, by: -1 });
    }
    await this.closeRound(round, reason, before, decisions);
  }
  // A rodada parte do estado exatamente como foi gravado (o mesmo que os clientes baixam), para o aparelho refazer
  // a rodada lance a lance com o mesmo motor.
  // Relê o save gravado (em vez de clonar o estado pela memória: com a temporada longa, isso era o triplo do estado).
  async openRound(reload = true) {
    if (!this.game || (reload && this.packed)) { this.game = null; await this.loadGame(); }
    else this.game = V2.prepareState(JSON.parse(JSON.stringify(this.game)));
    if (this.game.liveLog) delete this.game.liveLog;
    let out = null;
    for (let guard = 0; guard <= this.game.coaches.length && !out?.round; guard++) out = V2.submitTurn(this.game, { live: true });
    if (!out?.round) throw Error('A rodada não abriu.');
    return out.round;
  }
  async closeRound(round, reason, before, decisions) {
    if (!this.meta) await this.loadMeta();
    if (!this.meta) return;
    // O estado na memória já passou desta rodada (um fechamento anterior caiu depois do finishRound): só grava.
    const closed = this.game.complete || this.game.week !== before.week || this.game.year !== before.year;
    try {
      const human = round.entries.some(entry => entry.match);
      if (closed) { /* rodada já aplicada ao estado */ }
      else V2.finishRound(this.game, round);
      // Rodada sem jogo de humano passa direto também as semanas seguintes sem jogo (pausas do calendário).
      if (!closed && !human) this.skipQuiet();
      V2.compactResults(this.game);
    } finally { this.meta.roundRunning = false; }
    this.meta.ready = {};
    if (this.game.complete && this.meta.shiftedSchedule) this.meta.shiftedSchedule.pending = [];
    this.meta.rounds++;
    this.expireOffers();
    // As decisões ao vivo vão junto: quem chega depois refaz a rodada igualzinha.
    this.meta.nextRoundAt = null;
    this.meta.lastRound = { year: before.year, week: before.week, at: Date.now(), reason, decisions };
    await this.persist(true);
    await this.ctx.storage.delete('live');
    await this.armAlarm();
    this.broadcast({ type: 'round', version: this.meta.version, sha: this.meta.sha, week: this.game.week, year: this.game.year, lastRound: this.meta.lastRound, nextRoundAt: this.meta.nextRoundAt });
  }

  // Semanas sem jogo de nenhum treinador passam de uma vez (pausas do calendário, fim de temporada só com jogos da IA).
  // Treinador sem clube presente: para quando ele recebe uma proposta de emprego nova (o prazo dela corre por semana).
  skipQuiet() {
    const g = this.game, now = Date.now();
    const waiting = new Set(g.coaches.flatMap((c, i) => !c.clubId && !c.nation && this.meta.coaches[i] && !this.absent(this.meta.coaches[i], now) ? [i] : []));
    if (!waiting.size) return V2.skipQuietWeeks(g);
    const seen = new Set((g.jobOffers || []).map(o => o.id));
    const weeks = [];
    while (!g.complete && weeks.length < 300) {
      const step = V2.skipQuietWeeks(g, 1);
      if (!step.length) break;
      weeks.push(...step);
      if ((g.jobOffers || []).some(o => waiting.has(o.coach) && !seen.has(o.id))) break;
    }
    return weeks;
  }
  // Fim do fechamento de uma rodada que já está no save (ver restoreLive): a sala volta a bater com o estado gravado.
  async settleClosed(saved) {
    this.meta.roundRunning = false;
    this.meta.ready = {};
    if (this.game.complete && this.meta.shiftedSchedule) this.meta.shiftedSchedule.pending = [];
    this.meta.rounds++;
    this.expireOffers();
    this.meta.nextRoundAt = null;
    this.meta.lastRound = { year: saved.before.year, week: saved.before.week, at: Date.now(), reason: saved.reason, decisions: saved.decisions || [] };
    V2.compactResults(this.game);
    await this.persist(false);
    await this.ctx.storage.delete('live');
    await this.armAlarm();
    this.broadcast({ type: 'round', version: this.meta.version, sha: this.meta.sha, week: this.game.week, year: this.game.year, lastRound: this.meta.lastRound, nextRoundAt: this.meta.nextRoundAt });
  }

  // ---------- Ultra Pitch Online (Fase 06) ----------
  clock() { return Math.min(1000, Math.max(1, Number(this.env.LIVE_CLOCK) || 1)); }
  async startLive(round, reason, before) {
    const live = new LiveRound({ game: this.game, round, startedAt: this.meta.lastStartAt || Date.now(), participants: [], clock: this.clock(), halfSeconds: this.meta.schedule?.halfSeconds || 30 });
    live.participants = this.meta.coaches.map((c, i) => i).filter(i => live.matchesOf(i).length);
    // Quem está conectado comanda; quem faltou fica com o auxiliar (a CPU substitui e ajusta por ele).
    const here = this.connected(), records = [];
    for (const decision of V2.assistantOff(this.game, round)) {
      const coach = live.participants.find(i => live.sideOf(i, decision.entry).includes(decision.side));
      if (coach === undefined || here.has(coach)) records.push(decision);
      else { live.forcedAssistants[decision.entry + ':' + decision.side] = true; V2.liveDecide(round.entries[decision.entry].match, decision.side, { assistant: true }); records.push({ ...decision, change: { assistant: true } }); }
    }
    live.initial(records);
    live.watching = new Set(here);
    this.live = live;
    this.liveInfo = { reason, before, stateVersion: this.meta.version };
    await this.ctx.storage.put({ meta: this.meta, live: { ...live.record(), ...this.liveInfo } });
    await this.ctx.storage.setAlarm(Date.now() + 1000); // vigia: se o servidor reiniciar, a rodada continua
    this.broadcast({ type: 'live-start', live: live.snapshot(here), version: this.meta.version, reason });
    this.runLoop();
  }
  runLoop() {
    clearInterval(this.loop);
    let saved = Date.now();
    this.loop = setInterval(() => {
      const live = this.live;
      if (!live) return clearInterval(this.loop);
      const here = this.connected();
      try {
        for (const d of live.updatePresence(here)) this.broadcast({ type: 'live-decision', d });
        live.tick(Date.now(), here);
        for (const d of live.takeOutbox()) this.broadcast({ type: 'live-decision', d });
      }
      catch (error) { console.error('live tick', error?.stack || error); }
      this.broadcast(live.clock(here));
      if (live.done) {
        clearInterval(this.loop);
        this.serial(() => this.endLive()).catch(error => console.error('live end', error?.stack || error));
      } else if (Date.now() - saved > 5000) {
        saved = Date.now();
        this.ctx.storage.put('live', { ...live.record(), ...this.liveInfo }).catch(() => {});
      }
    }, 250);
  }
  async endLive() {
    const live = this.live;
    if (!live || this.ending) return;
    this.ending = true;
    try {
      await this.closeRound(live.round, this.liveInfo.reason, this.liveInfo.before, live.decisions);
      this.live = null;
    } finally { this.ending = false; }
  }
  // O servidor reiniciou no meio da rodada: refaz a rodada a partir do estado gravado e do registro das decisões.
  async recoverLive() {
    if (this.live) return this.live;
    if (this.recovering) return this.recovering;
    this.recovering = this.restoreLive();
    try { return await this.recovering; } finally { this.recovering = null; }
  }
  async restoreLive() {
    if (this.live) return this.live;
    const saved = await this.ctx.storage.get('live');
    if (!saved) return null;
    await this.loadMeta();
    if (saved.stateVersion != null && this.meta.version > saved.stateVersion && this.meta.lastRound?.week === saved.before?.week && this.meta.lastRound?.year === saved.before?.year) {
      this.meta.roundRunning = false; await this.ctx.storage.delete('live'); await this.armAlarm(); return null;
    }
    this.game = null;
    await this.loadGame();
    // O save já está depois desta rodada: o servidor caiu entre gravar o estado e gravar a sala. Refazer a rodada
    // em cima dele jogaria outra semana com as decisões desta; só termina o fechamento.
    if (saved.before && (this.game.complete || this.game.week !== saved.before.week || this.game.year !== saved.before.year)) {
      console.warn('rodada já gravada no save; terminando o fechamento', saved.before, { week: this.game.week, year: this.game.year });
      await this.serial(() => this.settleClosed(saved));
      return null;
    }
    const round = await this.openRound(false);
    this.meta.roundRunning = true;
    this.live = new LiveRound({ game: this.game, round, ...saved, halfSeconds: saved.halfSeconds || this.meta.schedule?.halfSeconds || 30, clock: this.clock() });
    this.liveInfo = { reason: saved.reason, before: saved.before, stateVersion: saved.stateVersion ?? this.meta.version };
    // Reconstitui o tempo que passou mesmo se o Durable Object dormiu.
    const here = this.connected();
    for (const d of this.live.updatePresence(here)) this.broadcast({ type: 'live-decision', d });
    this.live.tick(Date.now(), here);
    for (const d of this.live.takeOutbox()) this.broadcast({ type: 'live-decision', d });
    if (this.live.done) { await this.serial(() => this.endLive()); return null; }
    this.runLoop();
    return this.live;
  }
  async liveAction(ws, message) {
    const accountId = this.ctx.getTags(ws)[0];
    let data;
    try { data = JSON.parse(message); } catch { return; }
    if (!data || typeof data !== 'object') return;
    const answer = (ok, extra = {}) => { try { ws.send(JSON.stringify({ type: 'ack', id: data.id ?? null, ok, ...extra })); } catch { /* caiu */ } };
    // Limite simples: no máximo 20 ações por segundo por conexão.
    const now = Date.now(), rate = this.rates ||= new Map(), slot = rate.get(ws) || { at: now, n: 0 };
    if (now - slot.at > 1000) { slot.at = now; slot.n = 0; }
    if (++slot.n > 20) return answer(false, { error: 'Calma: ações demais por segundo.' });
    rate.set(ws, slot);
    try {
      await this.loadMeta();
      const index = this.meta.coaches.findIndex(c => c.accountId === accountId);
      if (index < 0) throw Error('Você não está nesta carreira.');
      if (data.t === 'watch') {
        ws.serializeAttachment({ watching: data.active === true });
        return answer(true);
      }
      const live = this.live || await this.recoverLive();
      if (!live || live.done) throw Error('Nenhuma rodada ao vivo agora.');
      if (ws.deserializeAttachment()?.watching !== true) throw Error('Entre na partida ao vivo para comandar.');
      const here = this.connected();
      if (data.t === 'decide') {
        const records = [].concat(live.decide(index, data));
        for (const record of records) this.broadcast({ type: 'live-decision', d: record });
        this.ctx.storage.put('live', { ...live.record(), ...this.liveInfo }).catch(() => {});
        this.broadcast(live.clock(here)); // trocou o lesionado: a parada médica acabou
        return answer(true, { d: records[0], ds: records });
      }
      if (data.t === 'speed') live.vote(index, Number(data.v));
      else if (data.t === 'pause') live.pauseBy(index, now);
      else if (data.t === 'resume') live.resumeBy(index);
      else if (data.t === 'break-ready') live.breakReady(index);
      else throw Error('Ação desconhecida.');
      this.broadcast(live.clock(here));
      answer(true);
    } catch (error) { answer(false, { error: String(error?.message || error).slice(0, 200) }); }
  }

  // ---------- multiplayer agendado (Fase 05) ----------
  // schedule: { times: ['20:00', ...] (horário de Brasília), tz: 'America/Sao_Paulo' }. A rodada roda no horário mesmo
  // sem ninguém online; o auxiliar comanda o time de quem faltou.
  nextAlarm(now = Date.now()) {
    if (this.meta.mode !== 'agendado') return null;
    // Rearmar por presença não pode cancelar uma rodada já marcada.
    if (this.meta.nextRoundAt && this.meta.nextRoundAt > (this.meta.lastRound?.at || 0)) return this.meta.nextRoundAt;
    return nextRoundTime(this.meta.schedule, now, { lastRoundAt: this.meta.lastRound?.at, lastStartAt: this.meta.lastStartAt, complete: this.meta.complete, shifted: this.meta.shiftedSchedule });
  }
  async armAlarm() {
    const round = this.nextAlarm();
    this.meta.nextRoundAt = round;
    await this.saveMeta();
    if (this.live && !this.ending) return; // o vigia da rodada ao vivo cuida do alarme; closeRound rearma
    const at = [round, this.nextSweep()].filter(Boolean).sort((a, b) => a - b)[0];
    if (at) await this.ctx.storage.setAlarm(at); else await this.ctx.storage.deleteAlarm();
  }
  async alarm() {
    // Durante a rodada ao vivo o alarme é o vigia: reergue a rodada se o servidor reiniciou.
    if (this.live || await this.ctx.storage.get('live')) {
      await this.recoverLive();
      if (this.live) {
        const here = this.connected();
        for (const d of this.live.updatePresence(here)) this.broadcast({ type: 'live-decision', d });
        this.live.tick(Date.now(), here);
        for (const d of this.live.takeOutbox()) this.broadcast({ type: 'live-decision', d });
        if (this.live.done) await this.serial(() => this.endLive());
        else { await this.ctx.storage.put('live', { ...this.live.record(), ...this.liveInfo }); await this.ctx.storage.setAlarm(Date.now() + 1000); }
      }
      return;
    }
    await this.serial(async () => {
      await this.loadMeta(); await this.loadGame();
      if (this.meta.status !== 'running') return;
      if (this.meta.seasonEnding) return this.continueEndSeason();
      // Ausências: 48 h sem sinal não travam a rodada clássica; 72 h, a diretoria demite.
      if (await this.sweep()) return;
      const due = this.meta.mode === 'agendado' && this.meta.nextRoundAt && Date.now() >= this.meta.nextRoundAt - 2000;
      if (due && !this.meta.roundRunning) {
        await this.playUntilMatch('horário marcado');
      } else if (!this.live) await this.armAlarm();
    });
  }

  // ---------- presença e ausência (Fase 07) ----------
  absentMs() { return Math.max(1000, Number(this.env.ABSENT_MS) || 48 * HOUR); }
  fireMs() { return Math.round(this.absentMs() * 1.5); } // 72 h
  touch(index) { const c = this.meta.coaches[index]; if (c) c.seen = Date.now(); }
  absent(c, now = Date.now()) { return !this.onlineSet().has(c.accountId) && now - (c.seen || now) >= this.absentMs(); }
  // Rodada clássica: todos confirmaram, ou quem falta está ausente (pelo menos um presente confirmou).
  everyoneReady() {
    const m = this.meta;
    return m.coaches.some(c => m.ready[c.accountId]) && m.coaches.every(c => m.ready[c.accountId] || this.absent(c));
  }
  // Próximo instante em que a ausência de alguém muda alguma coisa (vira ausente ou é demitido).
  nextSweep(now = Date.now()) {
    const here = this.onlineSet();
    const times = [];
    this.meta.coaches.forEach((c, i) => {
      if (here.has(c.accountId)) return;
      const seen = c.seen || now;
      if (this.meta.mode === 'classico') times.push(seen + this.absentMs());
      if (this.game?.coaches[i]?.clubId) times.push(seen + this.fireMs());
    });
    return times.filter(t => t > now).sort((a, b) => a - b)[0] || null;
  }
  // Demite quem passou de 72 h sem sinal e roda a rodada clássica que só esperava ausentes. true = a rodada começou.
  async sweep() {
    if (this.meta.roundRunning) return false;
    const now = Date.now(), here = this.onlineSet();
    const fired = this.meta.coaches.map((c, i) => !here.has(c.accountId) && this.game.coaches[i]?.clubId && now - (c.seen || now) >= this.fireMs() ? i : -1).filter(i => i >= 0);
    if (fired.length) {
      const commands = fired.map(i => ({ fn: 'fireCoach', args: [i, 'Três dias sem aparecer: a diretoria entregou o cargo a outro treinador.'] }));
      for (const cmd of commands) V2.fireCoach(this.game, ...cmd.args);
      this.expireOffers();
      await this.persist();
      this.broadcast({ type: 'changed', version: this.meta.version, base: this.meta.version - 1, by: -1, commands });
      this.broadcast({ type: 'offers', offers: this.openOffers() });
    }
    if (this.meta.mode === 'classico' && !this.game.complete && this.everyoneReady()) { await this.playRound('ausentes não travam a rodada'); return true; }
    return false;
  }

  // ---------- transferências entre treinadores (Fase 07) ----------
  // A proposta fica na sala (fora do estado do jogo). Ao aceitar, o servidor refaz todas as conferências do motor e
  // aplica a transferência de uma vez (serial: nada se mistura). Todos os aparelhos recebem a mesma chamada do motor.
  openOffers() { return (this.meta?.offers || []).map(o => ({ ...o })); }
  expireOffers() {
    const game = this.game;
    this.meta.offers = (this.meta.offers || []).filter(o => game && o.year === game.year && game.week - o.week <= 3 &&
      game.coaches[o.seller]?.clubId === o.from && game.coaches[o.buyer]?.clubId === o.to &&
      game.clubs[o.from]?.players.some(p => p.id === o.playerId));
  }
  async offers(accountId, body) {
    return this.serial(async () => {
      await this.loadMeta(); await this.loadGame();
      if (this.meta.status !== 'running') no(409, 'not_running', 'A carreira não está em andamento.');
      if (this.meta.roundRunning) no(409, 'round_running', 'A rodada está sendo jogada. Negocie depois do apito.');
      const index = this.coachOf(accountId), game = this.game;
      this.touch(index);
      this.expireOffers();
      const list = this.meta.offers;
      const action = body?.action;
      let transfer = null, event;
      if (action === 'create') {
        const mine = game.coaches[index].clubId;
        if (!mine) no(409, 'no_club', 'Você está sem clube.');
        if (game.complete) no(409, 'season_over', 'A janela reabre na próxima temporada.');
        const from = String(body.from || ''), playerId = String(body.playerId || '');
        const seller = game.coaches.findIndex(c => c.clubId && c.clubId === from);
        if (seller < 0 || seller === index) no(400, 'not_human', 'Esse clube não é de outro treinador.');
        const player = game.clubs[from].players.find(p => p.id === playerId) || no(409, 'player_gone', 'O jogador já saiu desse clube.');
        if (player.loan || player.precontract || player.retiring) no(409, 'not_for_sale', 'Este jogador não pode ser negociado.');
        const price = body.price;
        if (!Number.isSafeInteger(price) || price <= 0 || price > 1e12) no(400, 'bad_price', 'Valor inválido.');
        const t = body.terms || {};
        const terms = { salary: t.salary, years: t.years, bonus: t.bonus || 0, clause: t.clause || 0, appearance: t.appearance || 0, minutes: t.minutes || 0 };
        try { V2.assertTerms(terms); } catch (error) { no(400, 'bad_terms', error.message); }
        if (game.clubs[mine].budget < price + terms.bonus) no(409, 'no_money', 'Saldo insuficiente para essa oferta.');
        const rest = list.filter(o => !(o.buyer === index && o.playerId === playerId));
        if (rest.length >= OFFERS_MAX || rest.filter(o => o.buyer === index).length >= OFFERS_PER_BUYER) no(429, 'too_many_offers', 'Propostas demais em aberto. Espere as respostas.');
        const offer = { id: 'of_' + crypto.randomUUID().replaceAll('-', '').slice(0, 14), buyer: index, seller, to: mine, from, playerId, name: player.name,
          price, terms, counter: null, status: 'pending', at: Date.now(), year: game.year, week: game.week };
        this.meta.offers = [...rest, offer];
        event = { kind: 'created', offer };
      } else {
        const offer = list.find(o => o.id === body?.id) || no(404, 'offer_missing', 'Proposta não encontrada: já foi respondida ou venceu.');
        const isSeller = offer.seller === index, isBuyer = offer.buyer === index;
        if (!isSeller && !isBuyer) no(403, 'not_your_offer', 'Esta proposta não é sua.');
        const drop = () => { this.meta.offers = this.meta.offers.filter(o => o !== offer); };
        if (action === 'accept') {
          if (!(isSeller && offer.status === 'pending') && !(isBuyer && offer.status === 'countered')) no(409, 'not_your_turn', 'Agora a resposta é do outro treinador.');
          const price = offer.status === 'countered' ? offer.counter : offer.price;
          const args = [offer.from, offer.to, offer.playerId, true, price, offer.terms];
          try { V2.transfer(game, ...args); } // o motor confere janela, elenco mínimo, limite de 35, saldo e situação do jogador
          catch (error) {
            drop(); await this.saveMeta();
            this.broadcast({ type: 'offers', offers: this.openOffers(), event: { kind: 'failed', offer, by: index, reason: String(error.message).slice(0, 160) } });
            no(409, 'transfer_failed', 'Negociação cancelada: ' + error.message);
          }
          transfer = { fn: 'transfer', args };
          drop();
          this.expireOffers(); // propostas pelo mesmo jogador caem
          event = { kind: 'accepted', offer: { ...offer, price } };
        } else if (action === 'refuse') {
          drop();
          event = { kind: isSeller && offer.status === 'pending' ? 'refused' : isBuyer && offer.status === 'pending' ? 'cancelled' : 'refused', offer, by: index };
        } else if (action === 'counter') {
          if (!isSeller || offer.status !== 'pending') no(409, 'not_your_turn', 'Só o vendedor faz contraproposta, uma vez.');
          const counter = body.counter;
          if (!Number.isSafeInteger(counter) || counter <= offer.price || counter > 1e12) no(400, 'bad_price', 'A contraproposta precisa ser maior que a oferta recebida.');
          Object.assign(offer, { counter, status: 'countered', at: Date.now() });
          event = { kind: 'countered', offer };
        } else no(400, 'bad_action', 'Ação inválida.');
      }
      if (transfer) {
        await this.persist();
        this.broadcast({ type: 'changed', version: this.meta.version, base: this.meta.version - 1, by: -1, commands: [transfer] });
      } else await this.saveMeta();
      this.broadcast({ type: 'offers', offers: this.openOffers(), event: { ...event, by: index } });
      return { offers: this.openOffers(), version: this.meta.version, event };
    });
  }

  // ---------- HTTP interno (o Worker já autenticou e conferiu a participação) ----------
  async fetch(req) {
    const url = new URL(req.url), accountId = req.headers.get('X-Account') || '';
    try {
      // Exclusão da liga (só chega aqui depois da checagem de dono no Worker): avisa quem estiver conectado,
      // para a rodada e apaga o save, a mídia e todo o estado da sala.
      if (url.pathname === '/purge' && req.method === 'POST') {
        await this.loadMeta();
        const id = this.meta?.id || url.searchParams.get('id') || '';
        this.broadcast({ type: 'deleted' });
        for (const ws of this.ctx.getWebSockets()) { try { ws.close(4001, 'Liga excluída'); } catch { /* já fechou */ } }
        clearInterval(this.loop); this.loop = null; this.live = null; this.game = null; this.packed = null;
        if (id) await Promise.all(['estado', 'anterior', 'midia'].map(part => this.env.SAVES.delete(`carreiras/${id}/${part}.json.gz`)));
        await this.ctx.storage.deleteAlarm();
        await this.ctx.storage.deleteAll();
        this.meta = null; this.tickets = null;
        return reply({ purged: true });
      }
      if (url.pathname === '/ticket' && req.method === 'POST') {
        await this.loadMeta();
        if (!this.meta) no(404, 'career_missing', 'Carreira não encontrada.');
        this.coachOf(accountId);
        const ticket = crypto.randomUUID();
        this.tickets ||= new Map();
        for (const [k, v] of this.tickets) if (v.expires < Date.now()) this.tickets.delete(k);
        this.tickets.set(ticket, { accountId, expires: Date.now() + 30_000 });
        return reply({ ticket });
      }
      if (url.pathname === '/ws') {
        await this.loadMeta();
        if (!this.meta) no(404, 'career_missing', 'Carreira não encontrada.');
        const entry = this.tickets?.get(url.searchParams.get('ticket') || '');
        this.tickets?.delete(url.searchParams.get('ticket') || '');
        if (!entry || entry.expires < Date.now()) no(401, 'bad_ticket', 'Bilhete do WebSocket inválido ou vencido.');
        const accountId = entry.accountId;
        this.touch(this.coachOf(accountId));
        await this.saveMeta();
        if (!this.live && this.meta.roundRunning !== false) await this.recoverLive();
        const pair = new WebSocketPair();
        this.ctx.acceptWebSocket(pair[1], [accountId]);
        pair[1].serializeAttachment({ watching: false });
        pair[1].send(JSON.stringify({ type: 'hello', ...this.summary(accountId) }));
        this.broadcast({ type: 'presence', coaches: this.summary().coaches });
        return new Response(null, { status: 101, webSocket: pair[0] });
      }
      if (url.pathname === '/start' && req.method === 'POST') return reply(await this.start(await req.json()));
      if (url.pathname === '/join-request' && req.method === 'POST') return reply(await this.requestJoin(await req.json()));
      if (url.pathname === '/join-status') { await this.loadMeta(); if (!this.meta) no(404, 'career_missing', 'Carreira não encontrada.'); return reply(this.joinStatus(accountId)); }
      if (url.pathname === '/join-cancel' && req.method === 'POST') return reply(await this.cancelJoin(accountId));
      if (url.pathname === '/join-decide' && req.method === 'POST') return reply(await this.decideJoin(accountId, await req.json()));
      await this.loadMeta();
      if (!this.meta) no(404, 'career_missing', 'Carreira não encontrada.');
      if (!this.live && this.meta.roundRunning !== false) await this.recoverLive(); // servidor reiniciou no meio de uma rodada ao vivo
      if (!this.live) await this.ensureLean();
      if (!this.live) await this.forgiveLoans();
      if (!this.live) await this.budgetRulesOnce();
      if (url.pathname === '/media') {
        this.coachOf(accountId);
        const object = this.meta.media ? await this.env.SAVES.get(this.key('midia')) : null;
        // Imutável: o aparelho guarda e não pede de novo. Sem imagens (banco sem escudos): objeto vazio.
        return new Response(object ? object.body : await gz('{}'), { headers: { 'Content-Type': 'application/gzip', 'Cache-Control': 'private, max-age=31536000, immutable' } });
      }
      if (url.pathname === '/settings' && req.method === 'PUT') {
        const b = await req.json();
        return reply(await this.serial(async () => {
          if (accountId !== (this.meta.ownerId || this.meta.coaches[0]?.accountId)) no(403, 'not_owner', 'Somente o administrador.');
          let duration;
          try { duration = halfSeconds(b.halfSeconds); } catch (error) { no(400, 'bad_duration', error.message); }
          if (b.schedule && this.meta.mode === 'agendado') {
            // Calendário novo (já validado no índice): descarta a sessão em andamento e remarca a próxima rodada. Uma
            // rodada ao vivo termina normalmente; o novo horário vale depois dela.
            const { kind, roundsPerDay, times, intervalMinutes, relaxedFitness } = b.schedule;
            this.meta.schedule = { ...(this.meta.schedule || {}), kind, roundsPerDay, times, intervalMinutes, relaxedFitness, halfSeconds: duration };
            this.meta.shiftedSchedule = null;
            this.meta.playNowVote = null;
            if (!this.meta.roundRunning) { this.meta.nextRoundAt = null; await this.armAlarm(); }
            else await this.saveMeta();
          } else {
            this.meta.schedule = { ...(this.meta.schedule || {}), halfSeconds: duration };
            await this.saveMeta();
          }
          this.broadcast({ type: 'league-settings', halfSeconds: duration, schedule: this.meta.schedule, nextRoundAt: this.meta.nextRoundAt || null });
          return this.summary(accountId);
        }));
      }
      if (url.pathname === '/summary') return reply(this.summary(accountId));
      if (url.pathname === '/card') {
        const me = this.coachOf(accountId);
        // Carreira gravada antes dos cartões: calcula uma vez e guarda.
        if (!this.meta.cards) { await this.loadGame(); try { this.meta.cards = coachCards(V2, this.game); await this.saveMeta(); } catch { /* sem cartão */ } }
        const m = this.meta, here = this.onlineSet();
        return reply({ status: m.status, mode: m.mode, year: m.year, week: m.week, complete: !!m.complete, nextRoundAt: m.nextRoundAt || null, schedule: m.schedule || null, version: m.version,
          me, ready: !!m.ready[accountId], readyCount: m.coaches.filter(c => m.ready[c.accountId]).length, coachCount: m.coaches.length, onlineCount: m.coaches.filter(c => here.has(c.accountId)).length,
          offers: (m.offers || []).filter(o => o.seller === me || o.buyer === me).length, live: !!(this.live && !this.live.done), lastRound: m.lastRound ? { at: m.lastRound.at } : null,
          card: m.cards?.[me] || null, owner: accountId === (m.ownerId || m.coaches[0]?.accountId),
          // Painel da liga: só o dono vê os pedidos de entrada (aceita ou recusa pela Central Online).
          joinRequests: accountId === (m.ownerId || m.coaches[0]?.accountId) ? (m.joinRequests || []).map(r => ({ ...r })) : [],
          coaches: m.coaches.map((c, i) => ({ index: i, name: c.name, online: here.has(c.accountId), club: m.cards?.[i]?.club || null, clubId: m.cards?.[i]?.clubId || null })), rivals: (m.cards || []).map((c, i) => c && i !== me ? { index: i, name: m.coaches[i]?.name, club: c.club, clubId: c.clubId, color: c.color, rank: c.rank, league: c.league } : null).filter(Boolean) });
      }
      if (url.pathname === '/state') {
        this.coachOf(accountId);
        await this.queue.catch(() => {});
        const which = url.searchParams.get('which') === 'anterior' ? 'anterior' : 'estado';
        // Save frio: entrega o gzip do R2 direto, sem descomprimir, preparar milhares de jogadores
        // ou aguardar uma simulação que não foi pedida. O navegador abre o arquivo.
        const data = which === 'estado' && this.packed ? this.packed : null;
        const object = data ? null : await this.env.SAVES.get(this.key(which));
        if (!data && !object) no(404, which === 'anterior' ? 'no_previous' : 'career_missing', 'Estado da carreira não encontrado.');
        const body = data || object.body;
        return new Response(body, { headers: { 'Content-Type': 'application/gzip', 'X-Career-Version': String(this.meta.version), 'X-Engine': ENGINE_HASH, 'X-Coach-Index': String(this.coachOf(accountId)) } });
      }
      if (url.pathname === '/commands' && req.method === 'POST') return reply(await this.command(accountId, await req.json()));
      if (url.pathname === '/offers' && req.method === 'POST') return reply(await this.offers(accountId, await req.json()));
      if (url.pathname === '/ready' && req.method === 'POST') { const b = await req.json(); return reply(await this.setReady(accountId, !!b.ready)); }
      if (url.pathname === '/end-season' && req.method === 'POST') return reply(await this.endSeason(accountId));
      if (url.pathname === '/play-now' && req.method === 'POST') {
        const body = await req.json().catch(() => ({}));
        return reply(await this.setPlayNowVote(accountId, body));
      }
      no(404, 'not_found', 'Não encontrado.');
    } catch (error) {
      if (error instanceof Refused) return refuse(error.status, error.code, error.message);
      console.error(error?.stack || error);
      return refuse(500, 'internal', 'Erro no servidor da carreira.');
    }
  }
  async webSocketMessage(ws, message) {
    // "ping" mantém a conexão; o resto são ações da rodada ao vivo (o WebSocket já foi autenticado pelo bilhete).
    if (message === 'ping') return ws.send('pong');
    if (typeof message === 'string' && message.length <= 4000) await this.liveAction(ws, message);
  }
  async webSocketClose(ws) {
    if (!(await this.loadMeta())) return;
    // Quem sai conta a ausência a partir daqui.
    const accountId = this.ctx.getTags(ws)[0];
    const i = this.meta.coaches.findIndex(c => c.accountId === accountId);
    this.closing = ws;
    try {
      if (i >= 0) { this.touch(i); await this.serial(async () => { await this.loadGame().catch(() => {}); if (this.meta.status === 'running') await this.armAlarm(); }); }
      this.broadcast({ type: 'presence', coaches: this.summary().coaches });
    } finally { this.closing = null; }
  }
}
