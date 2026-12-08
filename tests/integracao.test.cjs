'use strict';
// Integração do motor do BRASFC original com a carreira do BRASFC V2.
const assert = require('node:assert/strict');
const test = require('node:test');
require('../src/engine.js');

const base = V2.defaultCatalog();
const career = (coaches, seed = 'integra') => V2.createCareer(base, ['BRA', 'ARG'], coaches, seed);
const round = (state) => { let latest = null; for (let i = 0; i < state.coaches.length; i++) latest = V2.submitTurn(state) || latest; return latest; };

test('jogos com treinador humano usam o motor completo; os demais, o modelo rápido do BRASFC', () => {
  const state = career([{ name: 'A', clubId: 'bra-1-1' }]);
  round(state);
  const week = state.results.filter((r) => r.week === 1);
  const mine = week.find((r) => r.home === 'bra-1-1' || r.away === 'bra-1-1');
  assert.equal(mine.engine, 'completo');
  assert.ok(mine.stats.home.passes > 100 && mine.stats.home.possession + mine.stats.away.possession === 100);
  assert.equal(mine.events.length, mine.hg + mine.ag);
  assert.ok(week.filter((r) => r !== mine).every((r) => r.engine === 'rapido'));
  assert.equal(state.engine, V2.engineVersion);
});

test('a mesma carreira com a mesma semente produz os mesmos resultados', () => {
  const a = career([{ name: 'A', clubId: 'bra-1-1' }], 'det'), b = career([{ name: 'A', clubId: 'bra-1-1' }], 'det');
  for (let i = 0; i < 3; i++) { round(a); round(b); }
  assert.deepEqual(a.results.map((r) => [r.hg, r.ag, r.events.length]), b.results.map((r) => [r.hg, r.ag, r.events.length]));
});

test('escalação sai em ordem de slot da formação, com 11 disponíveis e goleiro no gol', () => {
  const state = career([{ name: 'A', clubId: 'bra-1-1' }]);
  const club = state.clubs['bra-1-1'];
  for (const formation of Object.keys(V2.formations)) {
    club.tactic.formation = formation;
    const lineup = V2.lineUp(club);
    assert.equal(lineup.length, 11, formation);
    assert.equal(new Set(lineup.map((p) => p.id)).size, 11);
    assert.equal(lineup[0].pos, 'GOL', formation);
  }
});

test('lesionados e suspensos ficam fora; a suspensão é cumprida e a lesão se recupera', () => {
  const state = career([{ name: 'A', clubId: 'bra-1-1' }]);
  const club = state.clubs['bra-1-1'];
  const [first, second] = V2.lineUp(club);
  first.ban = 1; second.injury = 2;
  club.tactic.starters = club.players.slice(0, 11).map((p) => p.id);
  const lineup = V2.lineUp(club);
  assert.ok(!lineup.includes(first) && !lineup.includes(second));
  assert.equal(lineup.length, 11);
  round(state);
  assert.equal(first.ban, 0, 'cumpriu um jogo');
  assert.equal(second.injury, 1, 'uma rodada a menos');
  const fresh = state.clubs['bra-1-1'].players.find((p) => p.injury > 0 && p !== second);
  if (fresh) assert.ok(fresh.injury >= 1, 'lesão nova não é descontada na mesma rodada');
});

test('cartões, lesões e notas do motor chegam aos atletas', () => {
  const state = career([{ name: 'A', clubId: 'bra-1-1' }, { name: 'B', clubId: 'arg-1-1' }], 'disciplina');
  for (let i = 0; i < 8; i++) round(state);
  const players = ['bra-1-1', 'arg-1-1'].flatMap((id) => state.clubs[id].players);
  assert.ok(players.some((p) => p.apps > 0 && p.ratingSum / p.apps >= 3 && p.ratingSum / p.apps <= 10));
  assert.ok(players.some((p) => p.assists > 0));
  const full = state.results.filter((r) => r.engine === 'completo');
  const goals = full.reduce((s, r) => s + r.hg + r.ag, 0);
  const tracked = players.reduce((s, p) => s + p.goals, 0);
  assert.ok(tracked <= state.results.reduce((s, r) => s + r.hg + r.ag, 0) && goals > 0);
  assert.ok(full.some((r) => r.moments.some((m) => m.type === 'yellow')));
});

test('saves antigos (tática de estilo único, sem posição detalhada) são convertidos', () => {
  const state = career([{ name: 'A', clubId: 'bra-1-1' }]);
  const old = JSON.parse(JSON.stringify(state));
  for (const club of Object.values(old.clubs)) {
    club.tactic = { formation: '4-4-2', mentality: 'Ofensiva', intensity: 'Alta', starters: [] };
    for (const p of club.players) { delete p.pos; delete p.injury; delete p.ban; delete p.assists; }
  }
  delete old.engine;
  V2.prepareState(old);
  const club = old.clubs['bra-1-1'];
  assert.equal(club.tactic.mentality, 'ofensiva');
  assert.equal(club.tactic.style, 'vertical');
  assert.ok(club.players.every((p) => V2.coarseOf[p.pos] === p.position));
  assert.ok(round(old));
});

test('clubes da IA têm perfis de treinador diferentes', () => {
  const state = career([{ name: 'A', clubId: 'bra-1-1' }]);
  const ai = Object.values(state.clubs).filter((c) => c.id !== 'bra-1-1');
  assert.ok(new Set(ai.map((c) => c.tactic.coach)).size >= 5);
  assert.ok(new Set(ai.map((c) => c.tactic.formation)).size >= 4);
  assert.equal(state.clubs['bra-1-1'].tactic.coach, undefined);
});

test('atributos do motor acompanham a força do atleta', () => {
  const p = { id: 'x:1', name: 'Teste', position: 'ATA', pos: 'ATA', skill: 60 };
  const low = V2.engineProfile(p).overall;
  const high = V2.engineProfile({ ...p, skill: 80 }).overall;
  assert.equal(low, 60);
  assert.equal(high, 80);
  assert.equal(Object.keys(V2.attributes(p).all).length, 27);
});

test('temporada completa com quatro treinadores e virada de ano', () => {
  const state = career([{ name: 'A', clubId: 'bra-1-1' }, { name: 'B', clubId: 'bra-2-1' }, { name: 'C', clubId: 'arg-1-1' }, { name: 'D', clubId: 'arg-2-2' }], 'quatro');
  while (!state.complete) round(state);
  V2.nextSeason(state);
  assert.equal(state.year, V2.YEAR + 1);
  assert.ok(Object.values(state.clubs).every((c) => c.players.every((p) => p.goals === 0 && p.apps === 0)));
  round(state);
  assert.equal(state.week, 2);
});

test('rodada ao vivo: montar não altera a carreira; decisões do treinador valem no resultado', () => {
  const state = career([{ name: 'A', clubId: 'bra-1-1' }, { name: 'B', clubId: 'bra-1-2' }], 'aovivo');
  assert.equal(V2.submitTurn(state, { live: true }), null);
  const before = JSON.stringify(state);
  const { round } = V2.submitTurn(state, { live: true });
  assert.equal(JSON.stringify(state), before, 'beginRound não muda o save (fechar o jogo no meio da rodada é seguro)');
  const entry = round.entries.find((e) => e.match && (e.fixture.home === 'bra-1-1' || e.fixture.away === 'bra-1-1'));
  const side = entry.fixture.home === 'bra-1-1' ? 'home' : 'away';
  while (entry.match.tick < 1500) entry.match.step();
  V2.liveDecide(entry.match, side, { assistant: false });
  const squad = V2.liveSquad(entry.match, side);
  const out = squad.onPitch.find((p) => p.slotPos !== 'GOL').id, incoming = squad.bench[0].id;
  V2.liveDecide(entry.match, side, { sub: { out, in: incoming } });
  V2.liveDecide(entry.match, side, { mentality: 'ofensiva' });
  V2.liveDecide(entry.match, side, { corridor: 3 });
  while (!entry.match.finished) entry.match.step();
  const view = V2.liveView(entry.match);
  assert.ok(view.highlights.some((h) => h.type === 'sub' && h.side === side));
  const latest = V2.finishRound(state, round);
  const stored = latest.matches.find((m) => m.id === entry.fixture.id);
  assert.deepEqual([stored.hg, stored.ag], [entry.match.score.home, entry.match.score.away], 'o placar gravado é o da partida jogada ao vivo');
  assert.ok(stored.moments.some((m) => m.type === 'sub' && m.name === state.clubs['bra-1-1'].players.find((p) => p.id === incoming).name));
  assert.ok(stored.crowd > 0 && stored.stadium);
  assert.throws(() => V2.finishRound(state, round), /encerrada/);
  assert.deepEqual(state.ready, []);
});

test('calendário: copas em semanas próprias e nenhum clube joga duas vezes na mesma semana', () => {
  const state = career([{ name: 'A', clubId: 'bra-2-8' }], 'calendario');
  const leagueWeeks = new Set(state.fixtures.map((f) => f.week));
  for (const cup of Object.values(state.cups)) for (const week of cup.weeks) assert.ok(!leagueWeeks.has(week), cup.id + ' na semana ' + week);
  assert.ok(!state.cups.BRA.weeks.some((w) => state.cups.INT.weeks.includes(w)));
  let withoutHuman = 0;
  while (!state.complete) {
    const round = V2.beginRound(state);
    const clubs = round.entries.flatMap((e) => [e.fixture.home, e.fixture.away]);
    assert.equal(new Set(clubs).size, clubs.length, 'semana ' + state.week);
    if (!round.entries.some((e) => e.match)) withoutHuman++;
    V2.finishRound(state, round);
  }
  assert.ok(withoutHuman > 0, 'há semanas sem jogo do treinador (jogos importantes)');
  assert.ok(Object.values(state.cups).every((c) => c.champion));
});

test('renda de bilheteria vem do público da partida', () => {
  const state = career([{ name: 'A', clubId: 'bra-1-1' }], 'bilheteria');
  round(state);
  const home = state.results.find((r) => r.week === 1 && r.home === 'bra-1-1') || state.results.find((r) => r.week === 1);
  const club = state.clubs[home.home];
  const line = club.finances.find((f) => f.label.startsWith('Bilheteria'));
  assert.equal(line.amount, Math.round(home.crowd * V2.ticketPrice(club)));
});

test('calendário da liga alterna mando: no máximo dois jogos seguidos em casa ou fora', () => {
  for (const n of [4, 6, 10, 16, 19, 20]) {
    const ids = Array.from({ length: n }, (_, i) => 't' + i);
    const rounds = V2.roundRobin(ids, true);
    const seq = {}, seen = new Set();
    for (const pairs of rounds) {
      const busy = new Set();
      for (const [h, a] of pairs) {
        assert.ok(!busy.has(h) && !busy.has(a), 'time duas vezes na mesma rodada');
        busy.add(h); busy.add(a);
        assert.ok(!seen.has(h + '>' + a), 'confronto repetido com o mesmo mando');
        seen.add(h + '>' + a);
        (seq[h] ||= []).push('C'); (seq[a] ||= []).push('F');
      }
    }
    assert.equal(seen.size, n * (n - 1));
    for (const s of Object.values(seq)) assert.ok(!/(CCC|FFF)/.test(s.join('')), n + ' times: ' + s.join(''));
    const last = rounds[n % 2 ? n - 1 : n - 2], next = rounds[n % 2 ? n : n - 1];
    const key = ([a, b]) => [a, b].sort().join('-');
    assert.ok(!last.map(key).some(k => next.map(key).includes(k)), 'revanche imediata na virada do turno');
  }
});

test('resumo financeiro por categoria fecha com a variação do saldo', () => {
  const state = career([{ name: 'A', clubId: 'bra-1-1' }], 'financas');
  const before = Object.fromEntries(Object.values(state.clubs).map(c => [c.id, c.budget]));
  for (let w = 0; w < 4; w++) round(state);
  for (const club of Object.values(state.clubs)) {
    const sum = Object.values(club.book || {}).reduce((a, b) => a + b, 0);
    assert.equal(sum, club.budget - before[club.id]);
    assert.ok(club.book.salarios < 0 && club.book.patrocinio > 0);
  }
  assert.ok(Object.values(state.clubs).some(c => c.book.bilheteria > 0));
});

test('ingresso: preço de referência rende mais que muito barato ou muito caro; preço muda o público', () => {
  const state = career([{ name: 'A', clubId: 'bra-1-1' }], 'ingresso');
  const club = state.clubs['bra-1-1'];
  const base = V2.ticketBase(club);
  const income = price => V2.expectedCrowd(club, price) * price;
  assert.ok(income(base) > income(base * .5) && income(base) > income(base * 2.5));
  assert.ok(V2.expectedCrowd(club, base * .5) > V2.expectedCrowd(club, base * 2));
  assert.throws(() => V2.setTicket(state, club.id, 2));
  assert.equal(V2.setTicket(state, club.id, base * 2), base * 2);
  assert.equal(V2.ticketPrice(club), base * 2);
});

test('estádio: obra paga na hora e capacidade nova só ao terminar', () => {
  const state = career([{ name: 'A', clubId: 'bra-1-1' }], 'estadio');
  const club = state.clubs['bra-1-1'];
  club.budget = 50e6;
  const before = V2.capacityOf(club), budget = club.budget;
  const works = V2.expandStadium(state, club.id, 2000);
  assert.equal(club.budget, budget - 2000 * 850);
  assert.throws(() => V2.expandStadium(state, club.id, 5000), /andamento/);
  for (let i = 0; i < works.total - 1; i++) round(state);
  assert.equal(V2.capacityOf(club), before);
  round(state);
  assert.equal(V2.capacityOf(club), before + 2000);
  assert.equal(club.works, undefined);
});

test('patrocínio: escolha do treinador vale; sem escolha, assina o equilibrado; bônus por vitória pago', () => {
  const state = career([{ name: 'A', clubId: 'bra-1-1' }, { name: 'B', clubId: 'bra-1-2' }], 'patrocinio');
  const offers = V2.sponsorOffers(state, state.clubs['bra-1-1']);
  assert.equal(offers.length, 3);
  V2.chooseSponsor(state, 'bra-1-1', 1);
  assert.throws(() => V2.chooseSponsor(state, 'bra-1-1', 0), /já tem/);
  for (let i = 0; i < 6; i++) round(state);
  assert.equal(state.clubs['bra-1-1'].sponsor.name, offers[1].name);
  assert.equal(state.clubs['bra-1-1'].sponsor.until, state.year + 1);
  assert.ok(state.clubs['bra-1-2'].sponsor, 'patrocínio automático');
  const wins = state.results.filter(r => r.winner === 'bra-1-1').length;
  const bonus = state.clubs['bra-1-1'].finances.filter(e => /^Bônus de vitória/.test(e.label)).reduce((a, e) => a + e.amount, 0);
  assert.equal(bonus, wins * offers[1].winBonus);
});

test('empréstimo: limite, parcelas por rodada, quitação com desconto', () => {
  const state = career([{ name: 'A', clubId: 'bra-1-1' }], 'emprestimo');
  const club = state.clubs['bra-1-1'];
  const limit = V2.loanLimit(state, club);
  assert.ok(limit >= 100000);
  assert.throws(() => V2.takeLoan(state, club.id, limit + 100000, 20), /não libera/);
  const loan = V2.takeLoan(state, club.id, 1000000, 20);
  assert.equal(loan.interest, 100000);
  assert.equal(V2.loanLimit(state, club), Math.max(0, Math.floor((club.players.reduce((s, p) => s + V2.playerPrice(p), 0) * .3 - 1100000) / 50000) * 50000));
  round(state); round(state);
  assert.equal(club.loans[0].left, 18);
  assert.equal(club.loans[0].principal + club.loans[0].interest, 1100000 - 2 * loan.installment);
  club.budget += 5e6;
  const due = V2.loanPayoff(club.loans[0]);
  assert.ok(due < club.loans[0].principal + club.loans[0].interest);
  V2.repayLoan(state, club.id, club.loans[0].id);
  assert.equal(club.loans.length, 0);
});

test('contratos: renovação, salário negociado na compra e saída ao fim do contrato', () => {
  const state = career([{ name: 'A', clubId: 'bra-1-1' }], 'contratos');
  const club = state.clubs['bra-1-1'];
  club.players.forEach(p => { p.contract = 3; });
  const renew = club.players[5], leave = club.players.find(p => p.position === 'MEI');
  assert.throws(() => V2.renewContract(state, club.id, renew.id, 2), /longo/);
  renew.contract = 1; leave.contract = 1;
  V2.renewContract(state, club.id, renew.id, 2);
  assert.equal(V2.contractEnd(state, renew), state.year + 2);
  assert.ok(renew.salary >= Math.round(V2.salaryDemand(renew) * .9 / 100) * 100);
  const other = state.clubs['bra-1-5'];
  const target = other.players.find(p => p.position === 'ATA');
  V2.transfer(state, other.id, club.id, target.id, false, 1, { salary: 12345, years: 2 });
  assert.equal(target.salary, 12300);
  assert.equal(V2.contractEnd(state, target), state.year + 2);
  while (!state.complete) round(state);
  const prizes = club.finances.filter(e => /^Premiação/.test(e.label));
  assert.equal(prizes.length, 1);
  V2.nextSeason(state);
  assert.ok(club.players.includes(renew));
  assert.ok(!club.players.includes(leave), 'quem não renovou sai');
  assert.ok(state.marketLedger.some(e => e.free && e.name === leave.name));
});

test('economia estável em várias temporadas: saldos finitos, elencos e contratos válidos', () => {
  const seasons = Number(process.env.TEMPORADAS || 6);
  const state = career([{ name: 'A', clubId: 'bra-1-1' }, { name: 'B', clubId: 'arg-2-3' }], 'longo');
  for (let season = 0; season < seasons; season++) {
    while (!state.complete) round(state);
    for (const club of Object.values(state.clubs)) {
      assert.ok(Number.isFinite(club.budget), club.name + ' saldo inválido');
      assert.ok(club.players.length >= 15 && club.players.length <= 35, club.name + ' elenco ' + club.players.length);
      for (const p of club.players) assert.ok(p.contract >= 1 && Number.isFinite(p.salary) && p.salary > 0);
      const sum = Object.values(club.book).reduce((a, b) => a + b, 0);
      assert.ok(Number.isFinite(sum));
    }
    V2.nextSeason(state);
  }
  const budgets = Object.values(state.clubs).map(c => c.budget).sort((a, b) => a - b);
  assert.ok(budgets[Math.floor(budgets.length / 2)] > 0, 'mediana dos saldos positiva');
});
