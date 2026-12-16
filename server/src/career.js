// Carreira online (Fases 03–05). Um Durable Object por carreira: guarda o estado do jogo, aplica só os comandos que
// cada treinador pode dar ao próprio clube e roda a rodada com o motor oficial quando todos confirmam (clássico) ou no
// horário marcado (agendado). O cliente nunca envia resultado: envia decisões; quem simula e grava é o servidor.
import { DurableObject } from 'cloudflare:workers';
import { V2, ENGINE_HASH } from './engine.generated.js';
import { loadCatalog } from './catalog.js';

const gz = async text => new Uint8Array(await new Response(new Blob([text]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());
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
  listMarketPlayer: { club: 1 }, unlistMarketPlayer: { club: 1 }, releasePlayer: { club: 1 }, releaseYouth: { club: 1 },
  promoteYouth: { club: 1 }, signProspect: { club: 1 }, negotiateSponsor: { club: 1 }, chooseSponsor: { club: 1 },
  chooseSlotSponsor: { club: 1 }, chooseTv: { club: 1 }, renewContract: { club: 1 }, convinceToStay: { club: 1 },
  acceptRetirement: { club: 1 }, hireStaff: { club: 1 }, fireStaff: { club: 1 }, hireFreeAgent: { club: 1 },
  exerciseLoanOption: { club: 1 }, actMarketOffer: { club: 1 },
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
};
const TACTIC_KEYS = ['formation', 'mentality', 'style', 'intensity', 'corridor'];

export class CareerRoom extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.game = null;           // estado do motor em memória
    this.packed = null;         // último estado gravado (gzip), para servir sem recomprimir
    this.queue = Promise.resolve();
  }
  // Uma alteração por vez: o estado nunca vê dois comandos misturados.
  serial(task) { const run = this.queue.then(task, task); this.queue = run.catch(() => {}); return run; }
  key(part) { return `carreiras/${this.meta.id}/${part}.json.gz`; }
  async loadMeta() { this.meta ||= await this.ctx.storage.get('meta'); return this.meta; }
  async saveMeta() { await this.ctx.storage.put('meta', this.meta); }
  async loadGame() {
    if (this.game) return this.game;
    const obj = await this.env.SAVES.get(this.key('estado'));
    if (!obj) no(404, 'career_missing', 'Carreira não encontrada.');
    const bytes = new Uint8Array(await obj.arrayBuffer());
    this.packed = bytes;
    this.game = V2.prepareState(await ungz(new Blob([bytes]).stream()));
    return this.game;
  }
  async persist(previous = false) {
    const text = JSON.stringify(this.game);
    if (previous && this.packed) await this.env.SAVES.put(this.key('anterior'), this.packed);
    this.packed = await gz(text);
    this.meta.sha = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)))].map(b => b.toString(16).padStart(2, '0')).join('');
    await this.env.SAVES.put(this.key('estado'), this.packed);
    this.meta.version++;
    this.meta.week = this.game.week; this.meta.year = this.game.year; this.meta.complete = !!this.game.complete;
    this.meta.bytes = this.packed.byteLength;
    await this.saveMeta();
  }
  coachOf(accountId) {
    const i = this.meta.coaches.findIndex(c => c.accountId === accountId);
    if (i < 0) no(403, 'not_member', 'Você não está nesta carreira.');
    return i;
  }
  summary(accountId) {
    const m = this.meta;
    return { id: m.id, engine: ENGINE_HASH, status: m.status, mode: m.mode, version: m.version, year: m.year, week: m.week, complete: m.complete, bytes: m.bytes,
      sha: m.sha, me: accountId ? m.coaches.findIndex(c => c.accountId === accountId) : -1, schedule: m.schedule || null, nextRoundAt: m.nextRoundAt || null,
      coaches: m.coaches.map((c, i) => ({ index: i, name: c.name, username: c.username, clubId: this.game?.coaches?.[i]?.clubId ?? c.clubId, ready: !!m.ready[c.accountId], online: this.onlineSet().has(c.accountId) })),
      lastRound: m.lastRound || null };
  }
  onlineSet() { return new Set(this.ctx.getWebSockets().flatMap(ws => this.ctx.getTags(ws))); }
  broadcast(event) {
    const text = JSON.stringify(event);
    for (const ws of this.ctx.getWebSockets()) { try { ws.send(text); } catch { /* conexão caiu */ } }
  }

  // ---------- criação ----------
  async start(body) {
    if (await this.loadMeta()) no(409, 'already_started', 'Esta carreira já começou.');
    const { id, countries, coaches, seed, catalogVersion, mode, schedule } = body;
    const catalog = await loadCatalog(this.env.SAVES, catalogVersion, countries);
    const maxCoaches = Math.max(coaches.length, 5);
    this.game = V2.createCareer(catalog, countries, coaches.map(c => ({ name: c.name, clubId: c.clubId })), seed, { maxCoaches: Math.min(10, maxCoaches) });
    this.meta = { id, version: 0, status: 'running', mode, schedule: schedule || null, catalogVersion, coaches: coaches.map(c => ({ accountId: c.accountId, name: c.name, username: c.username, clubId: c.clubId })), ready: {}, rounds: 0 };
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
      if (this.meta.ready[accountId]) no(409, 'already_ready', 'Você já confirmou. Cancele o "pronto" para mudar o time.');
      // O cliente aplica a mesma ação localmente (o motor é determinístico). Se outro treinador mexeu na carreira
      // desde a versão dele, avisamos para baixar o estado oficial.
      const stale = body.baseVersion !== this.meta.version;
      const list = Array.isArray(body.commands) ? body.commands : [body];
      if (list.length > 50) no(413, 'too_many', 'Ações demais de uma vez.');
      const results = [];
      for (const cmd of list) {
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
      // Os outros aparelhos aplicam as mesmas ações com o mesmo motor e ficam em dia sem baixar a carreira de novo.
      const shared = JSON.stringify(list).length <= 60_000 ? list.map(cmd => cmd.fn === 'tactic' ? { fn: 'tactic', patch: cmd.patch } : { fn: cmd.fn, args: Array.isArray(cmd.args) ? cmd.args : [] }) : null;
      this.broadcast({ type: 'changed', version: this.meta.version, base: this.meta.version - 1, by: index, commands: shared });
      return { version: this.meta.version, stale, results: results.map(r => (r && typeof r === 'object' ? (r.accepted !== undefined ? { accepted: r.accepted } : null) : r)) };
    });
  }

  // ---------- rodada ----------
  async setReady(accountId, ready) {
    return this.serial(async () => {
      await this.loadMeta(); await this.loadGame();
      if (this.meta.status !== 'running') no(409, 'not_running', 'A carreira não está em andamento.');
      this.coachOf(accountId);
      if (this.game.complete) no(409, 'season_over', 'A temporada terminou. Comece a próxima.');
      if (ready) this.meta.ready[accountId] = Date.now(); else delete this.meta.ready[accountId];
      await this.saveMeta();
      this.broadcast({ type: 'ready', coaches: this.summary().coaches });
      const all = this.meta.coaches.every(c => this.meta.ready[c.accountId]);
      if (all && this.meta.mode === 'classico') await this.playRound('todos prontos');
      return this.summary(accountId);
    });
  }
  // Joga a rodada com o motor: cada treinador entrega o time na ordem, o último dispara a rodada. Quem não confirmou
  // (modo agendado) joga com o time como está: o auxiliar escala (o motor completa a escalação de quem não mexeu).
  async playRound(reason) {
    this.meta.roundRunning = true;
    this.broadcast({ type: 'round-start', reason });
    const before = { week: this.game.week, year: this.game.year };
    // A rodada parte do estado exatamente como foi gravado (o mesmo que os clientes baixam como "anterior"), para o
    // replay local dar o mesmo resultado lance a lance.
    this.game = V2.prepareState(JSON.parse(JSON.stringify(this.game)));
    try {
      if (this.game.liveLog) delete this.game.liveLog;
      // Igual ao jogo local: cada treinador entrega o time; o último abre a rodada. Rodada sem jogo de humano passa
      // direto também as semanas seguintes sem jogo (pausas do calendário); com jogo de humano, para na rodada.
      let out = null;
      for (let guard = 0; guard <= this.game.coaches.length && !out?.round; guard++) out = V2.submitTurn(this.game, { live: true });
      if (!out?.round) throw Error('A rodada não abriu.');
      const human = out.round.entries.some(entry => entry.match);
      V2.finishRound(this.game, out.round);
      if (!human && this.game.coaches.every(c => c.clubId || c.nation)) V2.skipQuietWeeks(this.game);
    } finally { this.meta.roundRunning = false; }
    this.meta.ready = {};
    this.meta.rounds++;
    this.meta.lastRound = { year: before.year, week: before.week, at: Date.now(), reason };
    await this.persist(true);
    await this.armAlarm();
    this.broadcast({ type: 'round', version: this.meta.version, sha: this.meta.sha, week: this.game.week, year: this.game.year, lastRound: this.meta.lastRound });
  }

  // ---------- multiplayer agendado (Fase 05) ----------
  // schedule: { times: ['20:00', ...] (horário de Brasília), tz: 'America/Sao_Paulo' }. A rodada roda no horário mesmo
  // sem ninguém online; o auxiliar comanda o time de quem faltou.
  nextAlarm(now = Date.now()) {
    const times = this.meta.schedule?.times || [];
    if (this.meta.mode !== 'agendado' || !times.length) return null;
    const offset = -3 * 3600_000; // Brasília (sem horário de verão desde 2019)
    const local = new Date(now + offset);
    const day = Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate());
    const candidates = [];
    for (const d of [0, 1]) for (const t of times) {
      const [h, m] = t.split(':').map(Number);
      candidates.push(day + d * 86400_000 + (h * 60 + m) * 60_000 - offset);
    }
    return candidates.filter(t => t > now + 30_000).sort((a, b) => a - b)[0] || null;
  }
  async armAlarm() {
    const at = this.nextAlarm();
    this.meta.nextRoundAt = at;
    await this.saveMeta();
    if (at) await this.ctx.storage.setAlarm(at); else await this.ctx.storage.deleteAlarm();
  }
  async alarm() {
    await this.serial(async () => {
      await this.loadMeta(); await this.loadGame();
      if (this.meta.status !== 'running' || this.meta.mode !== 'agendado') return;
      if (this.game.complete) { V2.nextSeason(this.game); await this.persist(); }
      await this.playRound('horário marcado');
    });
  }

  // ---------- HTTP interno (o Worker já autenticou e conferiu a participação) ----------
  async fetch(req) {
    const url = new URL(req.url), accountId = req.headers.get('X-Account') || '';
    try {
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
        this.coachOf(accountId);
        const pair = new WebSocketPair();
        this.ctx.acceptWebSocket(pair[1], [accountId]);
        pair[1].send(JSON.stringify({ type: 'hello', ...this.summary(accountId) }));
        this.broadcast({ type: 'presence', coaches: this.summary().coaches });
        return new Response(null, { status: 101, webSocket: pair[0] });
      }
      if (url.pathname === '/start' && req.method === 'POST') return reply(await this.start(await req.json()));
      await this.loadMeta();
      if (!this.meta) no(404, 'career_missing', 'Carreira não encontrada.');
      if (url.pathname === '/summary') return reply(this.summary(accountId));
      if (url.pathname === '/state') {
        this.coachOf(accountId);
        await this.loadGame();
        const which = url.searchParams.get('which') === 'anterior' ? 'anterior' : 'estado';
        const body = which === 'estado' ? this.packed : new Uint8Array(await (await this.env.SAVES.get(this.key('anterior')) || no(404, 'no_previous', 'Ainda não houve rodada.')).arrayBuffer());
        return new Response(body, { headers: { 'Content-Type': 'application/gzip', 'X-Career-Version': String(this.meta.version), 'X-Engine': ENGINE_HASH, 'X-Coach-Index': String(this.coachOf(accountId)) } });
      }
      if (url.pathname === '/commands' && req.method === 'POST') return reply(await this.command(accountId, await req.json()));
      if (url.pathname === '/ready' && req.method === 'POST') { const b = await req.json(); return reply(await this.setReady(accountId, !!b.ready)); }
      if (url.pathname === '/play-now' && req.method === 'POST') {
        // Dono da carreira no modo agendado: adiantar a rodada (todos avisados pelo WebSocket).
        return reply(await this.serial(async () => { await this.loadGame(); await this.playRound('adiantada pelo dono'); return this.summary(accountId); }));
      }
      no(404, 'not_found', 'Não encontrado.');
    } catch (error) {
      if (error instanceof Refused) return refuse(error.status, error.code, error.message);
      console.error(error?.stack || error);
      return refuse(500, 'internal', 'Erro no servidor da carreira.');
    }
  }
  async webSocketMessage(ws, message) {
    // O cliente só manda "ping"; tudo que altera a carreira passa pela API autenticada.
    if (message === 'ping') ws.send('pong');
  }
  async webSocketClose() { this.broadcast({ type: 'presence', coaches: (await this.loadMeta()) ? this.summary().coaches : [] }); }
}
