'use strict';

globalThis.V2Saves = (() => {
  // O HTML offline contém este script completo. O worker usa exatamente o mesmo
  // validador, transações e formato de save; não duplica regras nem cria outro banco.
  const source = globalThis.document?.currentScript?.textContent || '';
  const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
  const integer = (value, min) => Number.isSafeInteger(value) && value >= min;
  const has = (map, id) => typeof id === 'string' && Object.hasOwn(map, id);
  const list = (value, check) => Array.isArray(value) && value.every(check);
  const distinct = values => new Set(values).size === values.length;
  // Afinidade tática do treinador: { f: { formação: 0-100 }, s: { estilo: 0-100 } }.
  const bag = value => object(value) && Object.values(value).every(v => typeof v === 'number' && v >= 0 && v <= 100);
  const knowOk = know => know === undefined || (object(know) && (know.f === undefined || bag(know.f)) && (know.s === undefined || bag(know.s)));
  const positions = new Set(['GOL', 'DEF', 'MEI', 'ATA']);
  const detailed = new Set(['GOL', 'LD', 'ZAG', 'LE', 'VOL', 'MC', 'MEI', 'PD', 'PE', 'ATA']);
  const legalPositions = player => (player.preferredSide === undefined || ['E', 'D', 'A'].includes(player.preferredSide)) &&
    (player.secondary === undefined || (detailed.has(player.pos) && list(player.secondary, position =>
      detailed.has(position) && position !== player.pos && (position === 'GOL') === (player.pos === 'GOL')) && distinct(player.secondary)));
  // Centro de Treinamento: até a 1.7.4 a comissão era um nível de 1 a 3; agora é um profissional ou vaga aberta.
  const staffMember = member => object(member) && typeof member.id === 'string' && typeof member.name === 'string' &&
    ['medico', 'fisico', 'auxiliar'].includes(member.role) && integer(member.age, 18) && [1, 2, 3, 4, 5].includes(member.stars) && integer(member.salary, 0) &&
    (member.look === undefined || [1, 2, 3, 4, 5, 6].includes(member.look));
  const staffOk = staff => staff === undefined || (object(staff) && Object.entries(staff).every(([role, member]) =>
    member === null || [1, 2, 3].includes(member) || (staffMember(member) && member.role === role)));
  const trainings = ['recuperacao', 'finalizacao', 'defesa', 'criacao', 'goleiros', 'fisico', 'entrosamento', 'descanso'];
  const centreOk = ct => ct === undefined || (object(ct) && Number.isFinite(ct.cond) && object(ct.plan) &&
    Object.values(ct.plan).every(days => list(days, focus => focus === null || trainings.includes(focus)) && days.length <= 6) &&
    (ct.last === undefined || (object(ct.last) && list(ct.last.days, day => object(day) && trainings.includes(day.focus) && Array.isArray(day.up)) &&
      ['energy', 'cohesion', 'cond'].every(key => list(ct.last[key], Number.isFinite) && ct.last[key].length === 2))));
  const badKeys = new Set(['__proto__', 'constructor', 'prototype']);
  const indexKey = 'saves';
  const keyFor = id => 'save:' + id;
  const backupKey = id => 'save-backup:' + id;
  const journalKey = id => 'save-live:' + id;
  const format = 2;

  function checkData(value, depth = 0, seen = new Set()) {
    if (typeof value === 'number') return Number.isFinite(value);
    if (!value || typeof value !== 'object') return typeof value !== 'function' && typeof value !== 'bigint';
    if (depth > 30 || seen.has(value)) return false;
    seen.add(value);
    const valid = Object.keys(value).every(key => !badKeys.has(key) && checkData(value[key], depth + 1, seen));
    seen.delete(value);
    return valid;
  }

  function validate(value) {
    if (value?.schema !== 1) throw Error('Esta carreira usa um formato de save incompatível.');
    const invalid = section => { throw Error('A carreira tem dados inválidos em ' + section + '.'); };
    const { clubs, countries, definitions, leagues, cups, coaches, nations = {} } = value;
    if (!object(clubs) || !object(definitions) || !object(leagues) || !object(cups) || !object(nations) ||
        !integer(value.year, 1) || !integer(value.week, 1) || !integer(value.lastWeek, value.week) ||
        !['string', 'number'].includes(typeof value.seed) || !checkData(value)) invalid('estrutura');
    if (!list(countries, code => has(definitions, code) && list(definitions[code]?.divisions, division => object(division) && integer(division.number, 1))) ||
        !countries.length || !distinct(countries)) invalid('países');

    const players = new Set();
    const player = entry => {
      if (!object(entry) || typeof entry.id !== 'string' || !entry.id || players.has(entry.id) ||
          typeof entry.name !== 'string' || !positions.has(entry.position) || !legalPositions(entry) || !integer(entry.age, 1) ||
          !Number.isFinite(entry.skill) || !Number.isFinite(entry.fitness) || !Number.isFinite(entry.salary) ||
          !['tp', 'tg'].every(key => entry[key] === undefined || (Number.isFinite(entry[key]) && entry[key] >= 0)) ||
          (entry.inj !== undefined && (!object(entry.inj) || typeof entry.inj.kind !== 'string' || !(entry.inj.days > 0) || !(entry.inj.left >= 0)))) return false;
      players.add(entry.id);
      return (!entry.loan || (has(clubs, entry.loan.from) &&
        (entry.loan.option === undefined || integer(entry.loan.option, 1)))) &&
        (!entry.precontract || (has(clubs, entry.precontract.buyerId) && integer(entry.precontract.year, 1) &&
          object(entry.precontract.terms) && integer(entry.precontract.terms.salary, 100) &&
          [1, 2, 3, 4].includes(entry.precontract.terms.years) &&
          integer(entry.precontract.terms.bonus ?? 0, 0) && integer(entry.precontract.terms.clause ?? 0, 0) && integer(entry.precontract.terms.appearance ?? 0, 0) &&
          [0, 45, 65].includes(entry.precontract.terms.minutes ?? 0)));
    };
    for (const [id, club] of Object.entries(clubs)) {
      if (!object(club) || club.id !== id || !has(definitions, club.country) || !integer(club.division, 1) ||
          typeof club.name !== 'string' || !Number.isFinite(club.budget) || !list(club.players, player) ||
          !staffOk(club.staff) || !centreOk(club.ct) ||
          !Array.isArray(club.finances) || !object(club.tactic) || !list(club.tactic.starters, id => typeof id === 'string') ||
          (club.youth !== undefined && !list(club.youth, entry => {
            if (!object(entry) || typeof entry.id !== 'string' || players.has(entry.id) || !positions.has(entry.position) || !legalPositions(entry)) return false;
            players.add(entry.id);
            return true;
          }))) invalid('clubes ou jogadores');
    }

    if (value.staffMarket !== undefined && (!object(value.staffMarket) || !integer(value.staffMarket.next, 1) ||
        !list(value.staffMarket.list, staffMember) || !distinct(value.staffMarket.list.map(member => member.id)))) invalid('mercado de profissionais');
    if (value.freeAgents !== undefined && !list(value.freeAgents, entry =>
      object(entry) && has(clubs, entry.from) && integer(entry.year, 1) && entry.year <= value.year &&
      player(entry.player) && !entry.player.loan && !entry.player.precontract && entry.player.contract === 0)) invalid('jogadores livres');

    if (!list(coaches, coach => object(coach) && typeof coach.name === 'string' &&
        (coach.clubId === null ? coach.fired : has(clubs, coach.clubId) && !clubs[coach.clubId].guest) &&
        (!coach.nation || has(nations, coach.nation)) && knowOk(coach.know)) || !coaches.length || coaches.length > 10 ||
        !distinct(coaches.map(coach => coach.clubId).filter(Boolean)) ||
        !distinct(coaches.map(coach => coach.nation).filter(Boolean)) ||
        !integer(value.activeCoach, 0) || value.activeCoach >= coaches.length ||
        !list(value.ready, id => coaches.some((coach, index) => (coach.clubId || 'livre:' + index) === id)) ||
        !distinct(value.ready)) invalid('treinadores ou turnos');

    const team = id => has(clubs, id) || (typeof id === 'string' && id.startsWith('sel:') && has(nations, id.slice(4)));
    for (const [id, league] of Object.entries(leagues)) {
      if (!object(league) || league.id !== id || !has(definitions, league.country) || !object(league.table) ||
          !Object.entries(league.table).every(([id, row]) => has(clubs, id) && object(row) && row.id === id &&
            ['games', 'wins', 'draws', 'losses', 'gf', 'ga', 'points'].every(key => Number.isFinite(row[key])) &&
            (league.rulesEdition !== 'CBF-2026/serie-b' || (integer(row.draw, 0) && integer(row.reds ?? 0, 0) &&
              integer(row.yellows ?? 0, 0) && object(row.headToHead) && Object.entries(row.headToHead).every(([rival, goals]) =>
                rival !== id && has(league.table, rival) && Number.isSafeInteger(goals)))))) invalid('ligas ou classificação');
    }
    for (const [id, cup] of Object.entries(cups)) {
      if (!object(cup) || (cup.id !== id && cup.id !== undefined) || (cup.champion && !team(cup.champion)) ||
          (cup.teams !== undefined && !list(cup.teams, team)) ||
          (cup.phases !== undefined && !list(cup.phases, phase => object(phase) && list(phase.dates, week => integer(week, 1)) &&
            (phase.ties == null || list(phase.ties, tie => object(tie) && team(tie.a) && (!tie.b || team(tie.b)))) &&
            (phase.groups == null || list(phase.groups, group => object(group) && list(group.ids, team)))))) invalid('copas');
    }
    const fixture = match => object(match) && typeof match.id === 'string' && match.home !== match.away &&
      team(match.home) && team(match.away) && integer(match.week, 1) && match.week <= value.lastWeek &&
      has(match.cup ? cups : leagues, match.comp) &&
      (match.cup || (has(leagues[match.comp].table, match.home) && has(leagues[match.comp].table, match.away)));
    const playerLines = lines => {
      if (!Array.isArray(lines) || lines.length % 6 || lines.length > 400) return false;
      for (let i = 0; i < lines.length; i += 6) {
        if (typeof lines[i] !== 'string' || badKeys.has(lines[i]) ||
            !Number.isFinite(lines[i + 1]) || !Number.isFinite(lines[i + 2]) ||
            !integer(lines[i + 3], 0) || !integer(lines[i + 4], 0) || !Number.isFinite(lines[i + 5])) return false;
      }
      return true;
    };
    if (!list(value.fixtures, fixture) || !distinct(value.fixtures.map(match => match.id)) ||
        !list(value.results, match => fixture(match) && integer(match.hg, 0) && integer(match.ag, 0) && Array.isArray(match.events) && (match.playerLines === undefined || playerLines(match.playerLines))) ||
        !distinct(value.results.map(match => match.id)) || !Array.isArray(value.history) || !Array.isArray(value.marketLedger)) invalid('calendário ou resultados');
    // Campos novos são opcionais para que as propostas e negociações de saves antigos possam ser migradas.
    if (value.offers !== undefined && (!list(value.offers, offer => object(offer) && typeof offer.id === 'string' &&
        typeof offer.clubId === 'string' && typeof offer.buyer === 'string' && typeof offer.playerId === 'string' &&
        integer(offer.price, 1) && [undefined, 'incoming', 'cpu', 'humano'].includes(offer.kind) &&
        (offer.year === undefined || integer(offer.year, 1)) && (offer.created === undefined || integer(offer.created, 1)) &&
        (offer.deadline === undefined || integer(offer.deadline, 1)) &&
        (offer.ceiling === undefined || integer(offer.ceiling, offer.price)) &&
        (offer.terms == null || (object(offer.terms) && integer(offer.terms.salary, 100) && [1, 2, 3, 4].includes(offer.terms.years) &&
          integer(offer.terms.bonus ?? 0, 0) && integer(offer.terms.clause ?? 0, 0) &&
          integer(offer.terms.appearance ?? 0, 0) && [0, 45, 65].includes(offer.terms.minutes ?? 0)))) ||
        !distinct(value.offers.map(offer => offer.id)))) invalid('propostas de transferência');
    if (value.transferList !== undefined && !list(value.transferList, entry => object(entry) &&
        has(clubs, entry.clubId) && typeof entry.playerId === 'string')) invalid('lista de transferências');
    if (value.marketDeclined !== undefined && (!object(value.marketDeclined) ||
        !Object.values(value.marketDeclined).every(deadline => integer(deadline, 1)))) invalid('prazo de renegociação');
    for (const season of value.history) {
      if (!season?.archive) continue; // Saves anteriores só têm a lista de campeões.
      if (!object(season) || !integer(season.year, 1) || season.year >= value.year ||
        !list(season.archive, league => object(league) && typeof league.id === 'string' && has(clubs, league.champion) &&
          list(league.rows, row => Array.isArray(row) && row.length === 7 && has(clubs, row[0]) &&
            row.slice(1).every(n => integer(n, 0))) && distinct(league.rows.map(row => row[0]))) ||
        !list(season.movements, move => Array.isArray(move) && move.length === 3 && has(clubs, move[0]) &&
          integer(move[1], 1) && integer(move[2], 1) && Math.abs(move[1] - move[2]) === 1) ||
        !distinct(season.movements.map(move => move[0])) ||
        !object(season.qualification) || !Object.values(season.qualification).every(ids => list(ids, id => has(clubs, id)) && distinct(ids))) {
        invalid('histórico de temporadas');
      }
    }
    validateLiveLog(value.liveLog, value.year, value.week);
    return value;
  }

  function validateLiveLog(log, year, week) {
    const interventionReasons = ['half', 'extra', 'extra-half', 'red', 'injury'];
    if (log && (!object(log) || log.year !== year || log.week !== week || !integer(log.tick, 0) || log.tick > 120000 ||
        !list(log.decisions, entry => object(entry) && integer(entry.entry, 0) && integer(entry.tick, 0) &&
          entry.tick <= log.tick && ['home', 'away'].includes(entry.side) && object(entry.change)) ||
        (log.engine !== undefined && !['0.5.3', 'v2-football-1', 'v2-football-2', 'v2-football-3', 'v2-football-4', 'v2-football-5', 'v2-football-6', 'v2-football-7', 'v2-football-8', 'v2-football-9', 'v2-football-10', 'v2-football-11', 'v2-football-12', 'v2-football-13'].includes(log.engine)) ||
        (log.stage !== undefined && !integer(log.stage, 0)) ||
        (log.panelTicks !== undefined && !list(log.panelTicks, tick => integer(tick, 0) && tick <= 10000 && tick <= log.tick)) ||
        (log.entryTicks !== undefined && (!object(log.entryTicks) || !Object.values(log.entryTicks).every(tick => integer(tick, 0) && tick <= 10000))) ||
        (log.progress !== undefined && !list(log.progress, entry => object(entry) && integer(entry.tick, 0) && entry.tick <= 10000 && entry.tick <= log.tick &&
          (entry.checkedEvents === undefined || integer(entry.checkedEvents, 0)) &&
          (entry.breakPeriod === undefined || (integer(entry.breakPeriod, 0) && entry.breakPeriod <= 3)))) ||
        // Fase 05: janela do treinador da vez e fila de intervenções pendentes (intervalos, expulsões e lesões).
        (log.subs !== undefined && log.subs !== null && !integer(log.subs, 0)) ||
        (log.actor !== undefined && log.actor !== null && !['home', 'away'].includes(log.actor)) ||
        (log.forced !== undefined && typeof log.forced !== 'boolean') ||
        (log.reason != null && !interventionReasons.includes(log.reason)) ||
        (log.resumePaused !== undefined && typeof log.resumePaused !== 'boolean') ||
        (log.queue !== undefined && (!list(log.queue, item => object(item) && integer(item.entry, 0) && ['home', 'away'].includes(item.side) &&
          interventionReasons.includes(item.reason)) || log.queue.length > 40)))) throw Error('Carreira inválida: rodada ao vivo.');
  }

  function revision(record) {
    if (!record) return null;
    return record.format === format && integer(record.revision, 1) ? record.revision : 0;
  }
  function unpack(record) {
    if (!record) throw Error('A carreira salva está ausente.');
    if (record.format === format && !integer(record.revision, 1)) throw Error('A revisão da carreira é inválida.');
    return validate(record.format === format ? record.state : record);
  }
  function recover(current, backup) {
    try { return { state: unpack(current), revision: revision(current), recovered: false }; }
    catch (error) {
      if (current?.format > format || (current?.state || current)?.schema > 1) throw error;
      try { return { state: unpack(backup), revision: revision(current), recovered: true }; }
      catch { throw error; }
    }
  }
  function requireRevision(current, expected) {
    if (current?.format > format || (current?.state || current)?.schema > 1) throw Error('Esta carreira requer uma versão mais recente do jogo.');
    const actual = revision(current);
    if (actual !== expected) throw Error('Esta carreira mudou em outra janela. Abra-a novamente.');
    return actual;
  }
  function updatedRecords(id, state, summary, expected, current, index) {
    validate(state);
    const actual = requireRevision(current, expected);
    const next = integer(actual, 0) ? actual + 1 : 1;
    const records = [[keyFor(id), { format, revision: next, state }],
      [indexKey, [{ ...summary, revision: next }, ...(Array.isArray(index) ? index : []).filter(entry => entry.id !== id)]]];
    if (current) {
      try { unpack(current); records.push([backupKey(id), current]); }
      catch { /* conserva o backup anterior, que pode ser a única cópia válida */ }
    }
    return { records, revision: next, saves: records[1][1] };
  }

  // Checkpoint separado: nenhuma leitura, validação ou serialização do universo
  // inteiro enquanto a partida roda. A revisão lógica continua monotônica.
  function applyJournal(current, journal) {
    if (!current || !journal || current.format !== format || revision(current) !== journal.baseRevision) return current;
    const state = current.state, log = journal.log;
    if (!state?.liveLog || !log || state.liveLog.engine !== log.engine ||
        !integer(journal.revision, journal.baseRevision + 1)) throw Error('Registro de progresso incompatível.');
    validateLiveLog(log, state.year, state.week);
    return { ...current, revision: journal.revision, state: { ...state, liveLog: log } };
  }
  function indexed(db) {
    function run(mode, keys, apply) {
      return new Promise((resolve, reject) => {
        const tx = db.transaction('storage', mode, mode === 'readwrite' ? { durability: 'strict' } : undefined);
        const store = tx.objectStore('storage');
        const requests = keys.map(key => store.get(key));
        let result, failure;
        requests.at(-1).onsuccess = () => {
          try { result = apply(store, ...requests.map(request => request.result)); }
          catch (error) { failure = error; tx.abort(); }
        };
        tx.oncomplete = () => resolve(result);
        tx.onabort = () => reject(failure || tx.error || Error('O armazenamento local não concluiu a operação.'));
      });
    }
    return {
      list: () => run('readonly', [indexKey], (_, index) => Array.isArray(index) ? index : []),
      load: async id => {
        try { return await run('readonly', [keyFor(id), journalKey(id)], (_, current, journal) => recover(applyJournal(current, journal))); }
        catch { return run('readonly', [keyFor(id), journalKey(id), backupKey(id)], (_, current, journal, backup) => {
          try { return recover(applyJournal(current, journal), backup); }
          catch (error) {
            if (!journal || revision(current) !== journal.baseRevision) throw error;
            const recovered = recover(current, backup);
            return { ...recovered, revision: journal.revision, recovered: true };
          }
        }); }
      },
      checkpoint: (id, log, summary, expected) => run('readwrite', [indexKey, journalKey(id)], (store, index, previous) => {
        const entries = Array.isArray(index) ? index : [];
        const record = entries.find(item => item.id === id);
        if (!record || record.revision !== expected || !integer(expected, 1)) throw Error('Esta carreira mudou em outra janela. Abra-a novamente.');
        if (!log || record.year !== log.year || record.week !== log.week) throw Error('Registro de progresso incompatível.');
        validateLiveLog(log, record.year, record.week);
        const next = expected + 1;
        const baseRevision = previous?.revision === expected ? previous.baseRevision : expected;
        const saves = [{ ...summary, revision: next }, ...entries.filter(item => item.id !== id)];
        store.put({ baseRevision, revision: next, log }, journalKey(id));
        store.put(saves, indexKey);
        return { revision: next, saves };
      }),
      save: (id, state, summary, expected) => run('readwrite', [keyFor(id), journalKey(id), indexKey], (store, current, journal, index) => {
        let effective;
        try { effective = applyJournal(current, journal); }
        catch (error) {
          if (!journal || revision(current) !== journal.baseRevision || expected !== journal.revision) throw error;
          effective = { ...current, revision: expected }; // recovery from last full snapshot
        }
        const result = updatedRecords(id, state, summary, expected, effective, index);
        for (const [key, value] of result.records) store.put(value, key);
        store.delete(journalKey(id));
        return result;
      }),
      remove: (id, expected) => run('readwrite', [keyFor(id), journalKey(id), indexKey], (store, current, journal, index) => {
        let effective;
        try { effective = applyJournal(current, journal); }
        catch (error) {
          if (!journal || revision(current) !== journal.baseRevision || expected !== journal.revision) throw error;
          effective = { ...current, revision: expected };
        }
        requireRevision(effective, expected);
        const saves = (Array.isArray(index) ? index : []).filter(entry => entry.id !== id);
        store.put(saves, indexKey);
        store.delete(keyFor(id));
        store.delete(backupKey(id));
        store.delete(journalKey(id));
        return saves;
      })
    };
  }

  // Executado no worker: lê a última carreira no IndexedDB, troca somente o
  // registro da rodada e grava com a revisão esperada e backup habituais.
  function workerMain() {
    if (!Array.prototype.at) Object.defineProperty(Array.prototype, 'at', { value: function (i) { return this[i < 0 ? this.length + i : i]; }, configurable: true });
    if (!Object.hasOwn) Object.hasOwn = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
    let store;
    try {
      const open = indexedDB.open('BRASFC V2', 1);
      open.onupgradeneeded = () => open.transaction.abort(); // nunca criar uma base paralela
      open.onerror = open.onblocked = () => postMessage({ type: 'unavailable' });
      open.onsuccess = () => {
        const db = open.result;
        if (!db.objectStoreNames.contains('storage')) { db.close(); postMessage({ type: 'unavailable' }); return; }
        store = globalThis.V2Saves.indexed(db);
        db.onversionchange = () => { db.close(); store = null; postMessage({ type: 'unavailable' }); };
        postMessage({ type: 'ready' });
      };
    } catch (error) { postMessage({ type: 'unavailable' }); }
    globalThis.onmessage = async event => {
      const { id, target, log, summary, expected } = event.data;
      try {
        if (!store) throw Error('Armazenamento em segundo plano indisponível.');
        const record = await store.load(target);
        const state = record.state;
        if (record.recovered || record.revision !== expected || !state.liveLog ||
            state.year !== log.year || state.week !== log.week || state.liveLog.engine !== log.engine) {
          throw Error('O registro da rodada mudou. Use a gravação normal.');
        }
        state.liveLog = log;
        const result = await store.save(target, state, summary, expected);
        postMessage({ type: 'saved', id, revision: result.revision, saves: result.saves });
      } catch (error) { postMessage({ type: 'error', id, message: String(error.message || error) }); }
    };
  }
  function background() {
    if (!source || typeof Worker !== 'function' || !globalThis.indexedDB) return null;
    let worker, url, ready = false, closed = false, serial = 0;
    const requests = new Map();
    try {
      url = URL.createObjectURL(new Blob([source, '\n;(', workerMain.toString(), ')();'], { type: 'text/javascript' }));
      worker = new Worker(url);
    } catch (error) { if (url) URL.revokeObjectURL(url); return null; }
    const revoke = () => { if (url) { URL.revokeObjectURL(url); url = null; } };
    const close = () => {
      if (closed) return;
      ready = false; closed = true; revoke(); worker.terminate();
      for (const item of requests.values()) item.reject(Error('Worker de salvamento indisponível.'));
      requests.clear();
    };
    worker.onerror = event => { event.preventDefault(); close(); };
    worker.onmessageerror = close;
    worker.onmessage = event => {
      const data = event.data;
      if (data.type === 'ready') { ready = true; revoke(); return; }
      if (data.type === 'unavailable') { close(); return; }
      const item = requests.get(data.id);
      if (!item) return;
      requests.delete(data.id);
      if (data.type === 'saved') item.resolve(data);
      else item.reject(Error(data.message || 'Falha no salvamento em segundo plano.'));
    };
    return {
      get ready() { return ready && !closed; },
      checkpoint(target, log, summary, expected) {
        if (!ready || closed) return Promise.reject(Error('Worker de salvamento indisponível.'));
        return new Promise((resolve, reject) => {
          const id = ++serial;
          requests.set(id, { resolve, reject });
          try { worker.postMessage({ id, target, log, summary, expected }); }
          catch (error) { requests.delete(id); reject(error); }
        });
      },
      close
    };
  }

  function local(storage, prefix, locks) {
    const read = key => JSON.parse(storage.getItem(prefix + key) || 'null');
    const root = 'careers-v2';
    const corrupt = {};
    function run(apply, writeAccess = false) {
      if (writeAccess && !locks?.request) {
        return Promise.reject(Error('O navegador permite ler e exportar carreiras, mas bloqueou a gravação segura. Abra o jogo com IndexedDB ou Web Locks habilitado.'));
      }
      const access = () => {
        const records = read(root) || {};
        const get = key => {
          if (Object.hasOwn(records, key)) return records[key];
          try { return read(key); }
          catch (error) { if (error instanceof SyntaxError && key.startsWith('save:')) return corrupt; throw error; }
        };
        const write = changes => {
          for (const [key, value] of changes) records[key] = value;
          storage.setItem(prefix + root, JSON.stringify(records));
        };
        return apply(get, write);
      };
      return locks ? locks.request(prefix + root, access) : Promise.resolve().then(access);
    }
    return {
      list: () => run(get => Array.isArray(get(indexKey)) ? get(indexKey) : []),
      load: id => run(get => recover(get(keyFor(id)), get(backupKey(id)))),
      save: (id, state, summary, expected) => run((get, write) => {
        const result = updatedRecords(id, state, summary, expected, get(keyFor(id)), get(indexKey));
        write(result.records);
        return result;
      }, true),
      remove: (id, expected) => run((get, write) => {
        requireRevision(get(keyFor(id)), expected);
        const index = get(indexKey);
        const saves = (Array.isArray(index) ? index : []).filter(entry => entry.id !== id);
        write([[indexKey, saves], [keyFor(id), null], [backupKey(id), null]]);
        return saves;
      }, true)
    };
  }

  return { validate, indexed, local, background };
})();
