'use strict';
// Integração do motor do BRASFC original com a carreira do BRASFC V2.
const assert = require('node:assert/strict');
const test = require('node:test');
require('../src/engine.js');
require('../src/saves.js');

const base = V2.defaultCatalog();
const career = (coaches, seed = 'integra') => V2.createCareer(base, ['BRA', 'ARG'], coaches, seed);
// Treinador demitido aceita a primeira oferta (como faria a janela obrigatória da interface).
const rehire = (state) => state.coaches.forEach((coach, i) => { const offer = !coach.clubId && V2.jobsOf(state, i)[0]; if (offer) V2.acceptJob(state, offer.id); });
const round = (state, hire = true) => { let latest = null; if (hire) rehire(state); for (let i = 0; i < state.coaches.length; i++) latest = V2.submitTurn(state) || latest; return latest; };

test('motor rápido é o núcleo único: jogos com e sem treinador humano saem da mesma simulação', () => {
  const state = career([{ name: 'A', clubId: 'bra-1-1' }]);
  round(state);
  const week = state.results.filter((r) => r.week === 1);
  const mine = week.find((r) => r.home === 'bra-1-1' || r.away === 'bra-1-1');
  assert.equal(mine.engine, 'rapido');
  assert.ok(mine.simulation && week.every((r) => r.simulation === mine.simulation));
  assert.ok(mine.stats.home.passes > 80 && mine.stats.home.possession + mine.stats.away.possession === 100);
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
  const full = state.results.filter((r) => r.engine === 'rapido' && r.moments);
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
  // Ao entregar a última vez os treinos da semana são aplicados; montar a rodada depois disso não muda nada.
  const { round } = V2.submitTurn(state, { live: true });
  const before = JSON.stringify(state);
  V2.beginRound(state);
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
  const weeksOf = (cup) => cup.phases.flatMap((phase) => phase.dates);
  // Copas só de convidados (outros continentes) podem dividir semana com a liga; as demais não.
  const guestsOnly = (cup) => (cup.entrants || []).length > 0 && cup.entrants.every((id) => state.clubs[id]?.guest);
  for (const cup of Object.values(state.cups)) if (!guestsOnly(cup)) for (const week of weeksOf(cup)) assert.ok(!leagueWeeks.has(week), cup.id + ' na semana ' + week);
  assert.ok(!weeksOf(state.cups.BRA).some((w) => weeksOf(state.cups.LIB).includes(w)));
  // Mata-mata em ordem: cada fase depois da anterior.
  for (const cup of Object.values(state.cups)) assert.deepEqual(weeksOf(cup), [...weeksOf(cup)].sort((a, b) => a - b), cup.id);
  let withoutHuman = 0;
  while (!state.complete) {
    const round = V2.beginRound(state);
    const clubs = round.entries.flatMap((e) => [e.fixture.home, e.fixture.away]);
    assert.equal(new Set(clubs).size, clubs.length, 'semana ' + state.week);
    if (!round.entries.some((e) => e.match)) withoutHuman++;
    V2.finishRound(state, round);
  }
  assert.ok(withoutHuman > 0, 'há semanas sem jogo do treinador (jogos importantes)');
  assert.ok(Object.values(state.cups).every((c) => c.over));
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
  for (const club of Object.values(state.clubs).filter(c => !c.guest)) {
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
  assert.equal(club.budget, budget - 2000 * 850 * V2.MONEY);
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
  assert.equal(loan.interest, 80000);
  assert.equal(V2.loanLimit(state, club), Math.max(0, Math.floor((club.players.reduce((s, p) => s + V2.playerPrice(p), 0) * .6 + V2.typicalPayroll(club) * 40 - 1080000) / 50000) * 50000));
  round(state); round(state);
  assert.equal(club.loans[0].left, 18);
  assert.equal(club.loans[0].principal + club.loans[0].interest, 1080000 - 2 * loan.installment);
  club.budget += 5e6;
  const due = V2.loanPayoff(club.loans[0]);
  assert.ok(due < club.loans[0].principal + club.loans[0].interest);
  V2.repayLoan(state, club.id, club.loans[0].id);
  assert.equal(club.loans.length, 0);
});

test('semanas sem jogo humano são simuladas de uma vez; até dez treinadores', () => {
  const state = career([{ name: 'A', clubId: 'bra-1-1' }], 'pular');
  let guard = 0;
  while (!state.complete && V2.humanPlays(state) && guard++ < 200) V2.submitTurn(state);
  if (!state.complete) {
    const week = state.week, weeks = V2.skipQuietWeeks(state);
    assert.ok(weeks.length >= 1 && weeks[0] === week);
    assert.ok(state.complete || V2.humanPlays(state), 'para no próximo jogo humano');
    assert.equal(state.week, state.complete ? state.week : weeks.at(-1) + 1);
  }
  const clubs = Object.keys(V2.defaultCatalog().clubs).filter(id => id.startsWith('bra-')).slice(0, 11);
  const ten = V2.createCareer(base, ['BRA', 'ARG'], clubs.slice(0, 10).map((clubId, i) => ({ name: 'T' + i, clubId })), 'dez', { maxCoaches: 10 }); // save antigo
  assert.equal(ten.coaches.length, 10);
  assert.throws(() => V2.createCareer(base, ['BRA', 'ARG'], clubs.map((clubId, i) => ({ name: 'T' + i, clubId })), 'onze', { maxCoaches: 10 }), /um a 10/);
  assert.throws(() => career(clubs.slice(0, 6).map((clubId, i) => ({ name: 'T' + i, clubId })), 'seis'), /um a cinco/);
});

test('economia: preço exponencial, contrato de TV e empréstimo grande', () => {
  const state = career([{ name: 'A', clubId: 'bra-1-1' }], 'tv');
  const club = state.clubs['bra-1-1'];
  const p = (skill, age = 26) => V2.playerPrice({ skill, age });
  assert.ok(p(90) > p(80) * 2 && p(80) > p(70) * 2, "valor sobe rápido com a força");
  assert.ok(p(99, 21) <= 120e6 && p(95, 23) > 80e6 && p(85) < 50e6, "teto de 120 mi só para os melhores do mundo");
  assert.ok(V2.salaryDemand({ skill: 90, age: 27 }) > V2.salaryDemand({ skill: 62, age: 27 }) * 10);
  const offers = V2.tvOffers(state, club);
  assert.deepEqual(offers.map(o => o.id), ['liga', 'ppv', 'longo']);
  assert.equal(V2.tvIncome(state, club), state.leagues[club.country + '-' + club.division].tv);
  V2.chooseTv(state, club.id, 'longo');
  assert.equal(club.tvDeal.until, state.year + 2);
  assert.equal(V2.tvIncome(state, club), offers[2].perRound);
  assert.throws(() => V2.chooseTv(state, club.id, 'ppv'), /já está assinado/);
  const budget = club.budget, limit = V2.loanLimit(state, club);
  assert.ok(limit > V2.typicalPayroll(club) * 40 * .9, 'limite cobre um empréstimo grande');
  V2.takeLoan(state, club.id, limit, 76);
  assert.equal(club.budget, budget + Math.round(limit / 10000) * 10000);
  assert.equal(club.loans[0].interest, Math.round(Math.round(limit / 10000) * 10000 * .28));
});

test('contratos: renovação, salário negociado na compra e saída ao fim do contrato', () => {
  const state = career([{ name: 'A', clubId: 'bra-1-1' }], 'contratos');
  const club = state.clubs['bra-1-1'];
  club.players.forEach(p => { p.contract = 3; });
  const renew = club.players[5], leave = club.players.find(p => p.position === 'MEI');
  assert.throws(() => V2.renewContract(state, club.id, renew.id, 2), /longo/);
  renew.contract = 1; leave.contract = 1;
  assert.equal(V2.autoRenewOn(state.coaches[0]), true, 'renovação automática ligada por padrão');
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
  // Com a renovação automática ligada, ninguém sai ao fim do contrato.
  const snapshot = JSON.stringify(state);
  V2.nextSeason(state);
  assert.ok(club.players.includes(renew) && club.players.includes(leave), 'renovação automática mantém o elenco');
  // O salário é renegociado antes da evolução do ano; a força pode mudar um pouco depois disso.
  assert.ok(leave.contract >= 1 && Math.abs(leave.salary - V2.salaryDemand(leave)) <= V2.salaryDemand(leave) * .2);
  // Desligada nas Opções: quem não renovou sai.
  const manual = V2.prepareState(JSON.parse(snapshot));
  V2.setAutoRenew(manual, 0, false);
  const manualClub = manual.clubs['bra-1-1'];
  V2.nextSeason(manual);
  assert.ok(manualClub.players.some(p => p.id === renew.id));
  assert.ok(!manualClub.players.some(p => p.id === leave.id), 'quem não renovou sai');
  assert.ok(manual.marketLedger.some(e => e.free && e.name === leave.name));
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
      const sum = Object.values(club.book || {}).reduce((a, b) => a + b, 0);
      assert.ok(Number.isFinite(sum));
    }
    rehire(state);
    V2.nextSeason(state);
  }
  const budgets = Object.values(state.clubs).map(c => c.budget).sort((a, b) => a - b);
  assert.ok(budgets[Math.floor(budgets.length / 2)] > 0, 'mediana dos saldos positiva');
});

test('troca de formação durante o jogo chega ao motor e reposiciona quem está em campo', () => {
  const state = career([{ name: 'A', clubId: 'bra-1-1' }], 'formacao');
  const round0 = V2.beginRound(state);
  const entry = round0.entries.find(e => e.match && (e.fixture.home === 'bra-1-1' || e.fixture.away === 'bra-1-1'));
  const side = entry.fixture.home === 'bra-1-1' ? 'home' : 'away';
  entry.match.teams[side].ai = false;
  while (entry.match.tick < 1200) entry.match.step();
  const before = entry.match.teams[side].tactic.formation;
  const target = before === '4-3-3' ? '3-5-2' : '4-3-3';
  V2.liveDecide(entry.match, side, { formation: target });
  while (entry.match.tick < 3000 && entry.match.teams[side].tactic.formation !== target) entry.match.step();
  assert.equal(entry.match.teams[side].tactic.formation, target);
  const applied = entry.match.applied.filter(a => a.side === side && a.decision.type === 'formation');
  assert.ok(applied.length && !applied[0].rejected, JSON.stringify(applied[0]));
  V2.finishRound(state, round0);
});

test('suspensão separada por competição e cartões/lesões no modelo rápido', () => {
  const state = career([{ name: 'A', clubId: 'bra-1-1' }], 'suspensao');
  const club = state.clubs['bra-1-1'];
  const p = V2.lineUp(club)[3];
  p.ban = 1;
  const cup = { comp: 'BRA', cup: true };
  assert.equal(V2.available(p), false);
  assert.equal(V2.available(p, cup), true, 'suspenso na liga joga a copa');
  p.ban = 0; p.cupBans = { BRA: 1 };
  assert.equal(V2.available(p), true);
  assert.equal(V2.available(p, cup), false);
  assert.ok(!V2.lineUp(club, cup).includes(p));
  let cards = 0, reds = 0, injuries = 0, games = 0;
  for (let w = 0; w < 8; w++) {
    const r = V2.beginRound(state);
    for (const e of r.entries) if (e.quick) { games++; cards += e.quick.booked.length; reds += e.quick.sentOff.length; injuries += e.quick.injured.length; }
    V2.finishRound(state, r);
  }
  assert.ok(cards / games > 3 && cards / games < 7, 'amarelos por jogo ' + cards / games);
  assert.ok(reds > 0 && injuries > 0);
  const banned = Object.values(state.clubs).flatMap(c => c.players).filter(x => x.ban > 0 || Object.values(x.cupBans || {}).some(n => n > 0));
  assert.ok(banned.length > 0, 'suspensões também vêm dos jogos rápidos');
});

test('diretoria da IA: ingresso pela ocupação, empréstimo no aperto e quitação na folga', () => {
  const state = career([{ name: 'A', clubId: 'bra-1-1' }], 'ia-economia');
  const full = state.clubs['bra-1-3'], empty = state.clubs['bra-1-4'], broke = state.clubs['bra-1-5'];
  full.occupancy = [1, 1, 1, 1]; empty.occupancy = [.2, .2, .3]; full.budget = 1e5 * V2.MONEY; broke.budget = -1e7 * V2.MONEY;
  round(state);
  assert.ok(V2.ticketPrice(full) > V2.ticketBase(full), 'estádio cheio: ingresso sobe');
  assert.ok(V2.ticketPrice(empty) < V2.ticketBase(empty), 'estádio vazio: ingresso desce');
  assert.equal(broke.loans.length, 1, 'caixa negativo: empréstimo');
  broke.budget = 1e9 * V2.MONEY;
  round(state);
  assert.equal(broke.loans.length, 0, 'caixa folgado: quita');
  assert.equal(state.clubs['bra-1-1'].loans, undefined, 'clube humano não é mexido');
});

test('negociação de patrocínio: aumento aceito vale na assinatura; recusa retira a proposta', () => {
  let accepted = 0, refused = 0;
  for (let i = 0; i < 12; i++) {
    const state = career([{ name: 'A', clubId: 'bra-1-1' }], 'negocia' + i);
    const before = V2.sponsorOffers(state, state.clubs['bra-1-1'])[1];
    const r = V2.negotiateSponsor(state, 'bra-1-1', 1, 20);
    assert.throws(() => V2.negotiateSponsor(state, 'bra-1-1', 1, 10), /já foi/);
    if (r.accepted) {
      accepted++;
      assert.equal(r.offer.perRound, Math.round(before.perRound * 1.2 / 1000) * 1000);
      assert.equal(V2.chooseSponsor(state, 'bra-1-1', 1).perRound, r.offer.perRound);
    } else {
      refused++;
      assert.throws(() => V2.chooseSponsor(state, 'bra-1-1', 1), /retirou/);
    }
  }
  assert.ok(accepted > 0 && refused > 0, accepted + '/' + refused);
});

test('rodada interrompida é retomada idêntica: mesmas decisões no mesmo tick, mesmo resultado', () => {
  const play = (stopAt) => {
    const state = career([{ name: 'A', clubId: 'bra-1-1' }], 'retoma');
    const round = V2.beginRound(state);
    const index = round.entries.findIndex(e => e.match);
    const entry = round.entries[index];
    const side = entry.fixture.home === 'bra-1-1' ? 'home' : 'away';
    const log = { year: round.year, week: round.week, tick: 0, decisions: [] };
    const decide = (change) => { V2.liveDecide(entry.match, side, change); log.decisions.push({ entry: index, side, change, tick: entry.match.tick }); };
    const stepTo = t => { for (const e of round.entries) if (e.match) while (!e.match.finished && e.match.tick < t) e.match.step(); };
    stepTo(900); decide({ assistant: false }); decide({ mentality: 'ofensiva' });
    stepTo(2500); const bench = V2.liveSquad(entry.match, side).bench[0]; const out = V2.liveSquad(entry.match, side).onPitch.find(p => p.slotPos !== 'GOL');
    decide({ sub: { out: out.id, in: bench.id } });
    stepTo(3600); decide({ formation: '3-5-2' });
    if (stopAt) {
      stepTo(stopAt); log.tick = stopAt;
      const resumed = V2.resumeRound(state, JSON.parse(JSON.stringify(log)));
      return V2.finishRound(state, resumed).matches.map(m => [m.hg, m.ag, m.events.length]);
    }
    return V2.finishRound(state, round).matches.map(m => [m.hg, m.ag, m.events.length]);
  };
  const straight = play(0);
  assert.deepEqual(play(4200), straight);
  assert.deepEqual(play(5000), straight);
});

test('Mundial de Clubes: campeões continentais e nacionais, campo neutro, campeão na história', () => {
  const state = career([{ name: 'A', clubId: 'bra-1-1' }], 'mundial');
  const weeks = state.cups.MUN.phases.map(p => p.dates[0]);
  assert.equal(weeks.length, 3);
  assert.equal(weeks.at(-1), state.lastWeek);
  while (state.week < weeks[0]) round(state);
  const mun = state.cups.MUN;
  assert.ok(mun.teams.length === 8);
  for (const id of ['LIB', 'UCL', 'CCC']) assert.ok(mun.teams.includes(state.cups[id].champion), id);
  for (const league of Object.values(state.leagues).filter(l => l.division === 1)) assert.ok(mun.teams.includes(V2.sortTable(league.table, state.clubs)[0].id));
  const fixtures = V2.cupFixtures(state).filter(f => f.comp === 'MUN');
  assert.equal(fixtures.length, 4);
  assert.ok(fixtures.every(f => f.neutral));
  while (!state.complete) round(state);
  assert.ok(state.cups.MUN.champion);
  V2.nextSeason(state);
  assert.ok(state.history[0].champions.some(c => c.competition === 'Mundial de Clubes'));
  assert.ok(!state.cups.MUN.champion && !state.cups.MUN.phases[0].started);
});

test('base: peneira com escolha limitada, evolução dos juniores, promoção e nova peneira na temporada seguinte', () => {
  const state = career([{ name: 'A', clubId: 'bra-1-1' }], 'base');
  const club = state.clubs['bra-1-1'];
  const peneira = state.peneira['bra-1-1'];
  assert.equal(peneira.prospects.length, V2.PENEIRA_TRIALS);
  assert.ok(Object.values(state.clubs).filter(c => c.id !== club.id && !c.guest).every(c => !state.peneira[c.id] && c.youth.length > 0), 'IA já começa com juniores');
  // A base do treinador também já começa com juniores próprios; a peneira acrescenta.
  const founded = club.youth.length;
  assert.ok(founded >= 4);
  // Até 7 garotos por peneira (dos 10 que fazem teste); o 8º é recusado.
  const picks = peneira.prospects.slice(0, V2.PENEIRA_PICKS), extra = peneira.prospects[V2.PENEIRA_PICKS];
  const budget = club.budget;
  for (const prospect of picks) V2.signProspect(state, club.id, prospect.id);
  assert.throws(() => V2.signProspect(state, club.id, extra.id), /já escolheu/);
  assert.equal(V2.PENEIRA_PICKS, 7);
  assert.equal(club.youth.length, founded + 7);
  assert.equal(club.budget, budget - 7 * V2.PROSPECT_COST * club.academy);
  V2.setAcademy(state, club.id, 5);
  const start = club.youth.map(p => p.skill);
  while (!state.complete) round(state);
  assert.ok(club.youth.some((p, i) => p.skill > start[i]), 'juniores evoluem durante a temporada');
  assert.ok(club.youth.every(p => p.skill <= p.ceiling));
  assert.ok(club.book.base < 0, 'investimento na base é cobrado');
  const junior = club.youth.find(p => p.age >= 16) || Object.assign(club.youth[0], { age: 16 });
  // Subir da base não tem limite: nem com o elenco profissional cheio (35+).
  while (club.players.length < 36) club.players.push({ ...club.players[0], id: club.players[0].id + ':x' + club.players.length });
  const players = club.players.length;
  V2.promoteYouth(state, club.id, junior.id);
  assert.equal(club.players.length, players + 1);
  club.players = club.players.filter(p => !String(p.id).includes(':x'));
  assert.ok(junior.salary > 0 && junior.contract === 3 && !junior.youth && junior.pos);
  V2.nextSeason(state);
  assert.equal(state.peneira['bra-1-1'].year, state.year);
  assert.equal(state.peneira['bra-1-1'].picks, 0);
  assert.ok(club.youth.every(p => p.age <= 18));
});

test('aposentadoria: veteranos anunciam, treinador tenta convencer, quem sai é reposto', () => {
  const state = career([{ name: 'A', clubId: 'bra-1-1' }], 'aposenta');
  const club = state.clubs['bra-1-1'];
  // Veteranos garantidos no clube do treinador: um com 38 anos (sempre para) e dois com 36.
  const [a, b, c] = club.players.filter(p => p.position !== 'GOL').slice(0, 3);
  Object.assign(a, { age: 38 }); Object.assign(b, { age: 36 }); Object.assign(c, { age: 36 });
  // O banco fictício começa sem ninguém acima de 32 anos: um veterano da IA para conferir o lado dela.
  Object.assign(state.clubs['bra-1-4'].players[3], { age: 38 });
  while (state.week <= V2.retireWeek(state)) round(state);
  const talks = state.retireTalks.filter(t => t.clubId === club.id);
  assert.ok(talks.some(t => t.id === a.id), 'o de 38 anos anuncia');
  assert.ok(Object.values(state.clubs).some(cl => cl.id !== club.id && cl.players.some(p => p.retiring)), 'a IA também tem aposentadorias');
  const talk = talks.find(t => t.id === a.id);
  const salary = a.salary;
  const answer = V2.convinceToStay(state, club.id, a.id, .3);
  assert.equal(typeof answer.stays, 'boolean');
  assert.throws(() => V2.convinceToStay(state, club.id, a.id, .3), /pendente/);
  assert.ok(talk.done);
  if (answer.stays) assert.ok(!a.retiring && a.salary > salary && a.contract >= 2);
  for (const t of talks.filter(t => !t.done)) V2.acceptRetirement(state, club.id, t.id);
  const leaving = Object.values(state.clubs).flatMap(cl => cl.players.filter(p => p.retiring).map(p => p.id));
  while (!state.complete) round(state);
  V2.nextSeason(state);
  const everyone = new Set(Object.values(state.clubs).flatMap(cl => cl.players.map(p => p.id)));
  assert.ok(leaving.length && leaving.every(id => !everyone.has(id)), 'aposentados saem dos elencos');
  assert.ok(state.retired.length >= leaving.length);
  for (const cl of Object.values(state.clubs)) {
    for (const [pos, min] of Object.entries({ GOL: 2, DEF: 6, MEI: 6, ATA: 4 })) assert.ok(cl.players.filter(p => p.position === pos).length >= min, cl.name + ' ' + pos);
  }
});

test('diretoria: confiança baixa gera ultimato, depois demissão; o treinador escolhe outro clube', () => {
  // O clube mais forte da liga: terminar em último fica muito abaixo do esperado.
  const id = Object.values(base.clubs).filter(c => c.country === 'BRA' && c.division === 1).sort((x, y) => y.strength - x.strength)[0].id;
  const state = career([{ name: 'A', clubId: id }, { name: 'B', clubId: 'arg-1-1' }], 'demite');
  const league = state.leagues['BRA-1'];
  // Campanha desastrosa: todos os rivais somam pontos a cada rodada e o caixa fica negativo.
  let guard = 0;
  while (!state.coaches[0].fired && guard++ < 30 && !state.complete) {
    for (const row of Object.values(league.table)) if (row.id !== id) row.points += 3;
    state.clubs[id].budget = -50e6;
    // Sob ultimato, o time não pontua: a meta fica impossível e a demissão vem antes do prazo.
    const ultimatum = state.coaches[0].ultimatum;
    if (ultimatum) league.table[id].points = ultimatum.points;
    for (let i = 0; i < state.coaches.length; i++) V2.submitTurn(state);
    if (state.coaches[0].warned && !state.coaches[0].fired) {
      assert.ok(state.alerts.some(a => a.coach === 0 && a.type === 'ultimato'));
      const status = V2.boardStatus(state, 0);
      assert.ok(status.ultimatum && status.ultimatum.need >= 4 && status.ultimatum.need <= 7 && status.riskLabel === 'Crítico', 'meta de emergência possível, risco crítico');
    }
  }
  const coach = state.coaches[0];
  assert.ok(coach.fired, 'demitido');
  assert.ok(state.alerts.some(a => a.coach === 0 && a.type === 'ultimato'), 'ultimato antes da demissão');
  assert.match(coach.fired.reason, /meta do ultimato/);
  assert.ok(state.feed.some(f => f.k === 'diretoria' && /Ultimato|ultimato/.test(f.t)) && state.feed.some(f => f.k === 'tecnico' && f.hu), 'ultimato e demissão no feed');
  assert.equal(coach.clubId, null, 'sem clube');
  assert.ok(state.clubs[id].tactic.coach, 'o clube antigo volta para a IA');
  const offers = V2.jobsOf(state, 0);
  assert.ok(offers.length >= 2 && offers.length <= 3);
  assert.ok(offers.every(o => o.clubId !== id && !state.coaches.some(c => c.clubId === o.clubId) && state.countries.includes(state.clubs[o.clubId].country)));
  assert.ok(offers.every(o => V2.jobDaysLeft(state, o) === 3 && o.reason));
  // Recusar todas e seguir sem clube: a temporada continua e o outro treinador joga.
  offers.forEach(o => V2.declineJob(state, o.id));
  const played = state.week;
  for (let i = 0; i < state.coaches.length; i++) V2.submitTurn(state);
  assert.equal(state.week, played + 1);
  for (let n = 0; n < 6 && !state.results.some(r => r.week >= played && (r.home === 'arg-1-1' || r.away === 'arg-1-1')); n++) round(state, false);
  assert.ok(state.results.some(r => r.week >= played && (r.home === 'arg-1-1' || r.away === 'arg-1-1') && r.engine === 'rapido'));
  // Sem clube, chegam propostas novas de vez em quando, com prazo.
  let tries = 0;
  while (!V2.jobsOf(state, 0).length && tries++ < 12 && !state.complete) round(state, false);
  const fresh = V2.jobsOf(state, 0);
  assert.ok(fresh.length >= 1, 'proposta nova para quem está sem clube');
  V2.acceptJob(state, fresh[0].id);
  assert.equal(coach.clubId, fresh[0].clubId);
  assert.ok(!coach.fired && coach.history.length === 2 && coach.history[0].until === state.year);
  assert.ok(!state.clubs[coach.clubId].tactic.coach, 'o novo clube fica com o treinador');
  assert.equal(state.peneira[coach.clubId].prospects.length, V2.PENEIRA_TRIALS);
  const from = state.week;
  for (let n = 0; n < 6 && !state.complete && !state.results.some(r => r.week >= from && (r.home === coach.clubId || r.away === coach.clubId)); n++) round(state);
  if (state.results.some(r => r.week >= from && (r.home === coach.clubId || r.away === coach.clubId))) {
    assert.ok(state.results.some(r => r.week >= from && (r.home === coach.clubId || r.away === coach.clubId) && r.engine === 'rapido'));
  }
});

test('mercado de treinadores: propostas no fim da temporada, de várias faixas, e o prazo expira', () => {
  const state = career([{ name: 'A', clubId: 'bra-1-1' }, { name: 'B', clubId: 'bra-2-1' }], 'mercado');
  while (!state.complete) round(state, false);
  const all = [0, 1].flatMap(i => state.coaches[i].clubId ? V2.jobsOf(state, i) : V2.jobsOf(state, i));
  assert.ok(V2.jobsOf(state, 0).length >= 1 && V2.jobsOf(state, 1).length >= 1, 'todos recebem propostas no fim da temporada');
  assert.ok(all.every(o => o.kind === 'fim' && V2.jobDaysLeft(state, o) === null && !state.coaches.some(c => c.clubId === o.clubId)));
  // Somando várias carreiras, aparecem clubes maiores, parecidos e menores, e clubes que subiram ou caíram.
  const tiers = new Set(all.map(o => o.tier)), moves = new Set(all.map(o => o.move).filter(Boolean));
  for (let i = 0; i < 3; i++) {
    const other = career([{ name: 'A', clubId: ['bra-1-4', 'bra-1-8', 'bra-2-5'][i] }], 'mercado' + i);
    while (!other.complete) round(other, false);
    for (const o of V2.jobsOf(other, 0)) { tiers.add(o.tier); if (o.move) moves.add(o.move); }
  }
  assert.ok(tiers.size >= 2, [...tiers].join());
  assert.ok(moves.size >= 1, 'proposta de clube que subiu ou caiu');
  // As propostas do fim valem até a 2ª rodada da temporada seguinte.
  V2.nextSeason(state);
  const keep = V2.jobsOf(state, 0)[0];
  assert.equal(V2.jobDaysLeft(state, keep), 2);
  round(state, false); round(state, false);
  assert.ok(!state.jobOffers.some(o => o.id === keep.id), 'proposta expirou');
});

// Verbas da diretoria folgadas: o teste é sobre outra regra.
const roomy = (state, id) => { state.clubs[id].budgets = { year: state.year, transfer: 1e13, wage: 1e13, spent: 0, sold: 0, meetings: 0, meetWeek: -9 }; };

test('empréstimo de jogadores: interessados, salário dividido, sem venda e volta no fim da temporada', () => {
  const state = career([{ name: 'A', clubId: 'bra-1-1' }], 'emprestimo');
  const club = state.clubs['bra-1-1'];
  const reserve = [...club.players].filter(p => p.position === 'MEI').sort((a, b) => a.skill - b.skill)[0];
  reserve.contract = 3; // contrato longo: na virada ele volta e continua no clube
  const suitors = V2.loanSuitors(state, club.id, reserve.id);
  assert.ok(suitors.length >= 1 && suitors.every(s => V2.LOAN_SHARES.includes(s.share)));
  const deal = suitors[0], borrower = state.clubs[deal.clubId];
  V2.lendPlayer(state, club.id, deal.clubId, reserve.id, .5, 0);
  assert.ok(borrower.players.includes(reserve) && !club.players.includes(reserve));
  assert.deepEqual(V2.loanedOut(state, club.id).map(x => x.player.id), [reserve.id]);
  assert.equal(V2.loanWagesOwed(state)[club.id], Math.round(reserve.salary * .5));
  assert.throws(() => V2.transfer(state, borrower.id, 'bra-1-2', reserve.id), /emprestado/);
  assert.throws(() => V2.lendPlayer(state, borrower.id, 'bra-1-2', reserve.id, 1), /emprestado/);
  round(state);
  assert.ok(club.finances.some(f => f.label === 'Salários de jogadores emprestados' && f.amount === -Math.round(reserve.salary * .5)));
  // Pedido a um clube da IA: titular é recusado; reserva pode ser cedido.
  const owner = state.clubs['bra-1-3'];
  roomy(state, club.id);
  const starter = V2.lineUp(owner)[5];
  assert.equal(V2.requestLoan(state, club.id, owner.id, starter.id, 1, 0).accepted, false);
  const bench = owner.players.filter(p => !V2.lineUp(owner).includes(p) && p.position !== 'GOL').sort((a, b) => a.skill - b.skill)[0];
  const first = V2.requestLoan(state, club.id, owner.id, bench.id, 1, 200000);
  // Uma resposta por jogador e rodada (se aceitou, o jogador já mudou de clube).
  assert.throws(() => V2.requestLoan(state, club.id, owner.id, bench.id, 1, 200000), first.accepted ? /não encontrado/ : /já respondeu/);
  if (first.accepted) assert.equal(bench.loan.from, owner.id);
  while (!state.complete) round(state);
  V2.nextSeason(state);
  assert.ok(club.players.includes(reserve) && !reserve.loan, 'o emprestado volta');
  if (first.accepted) assert.ok(owner.players.includes(bench) && !bench.loan);
});

test('escalação em grade: arrastar muda formação e vagas, o motor joga com as vagas escolhidas', () => {
  const state = career([{ name: 'A', clubId: 'bra-1-1' }], 'grade');
  const club = state.clubs['bra-1-1'];
  const grid = V2.gridOf(club);
  assert.equal(Object.keys(grid).length, 11);
  assert.ok(Object.keys(V2.SHAPES).includes(V2.formationName(Object.keys(grid))));
  // Titular para vaga livre: muda a formação; titular sobre titular: troca; gol nunca fica vazio.
  V2.applyShape(state, club.id, '4-4-2');
  const striker = club.tactic.grid['ata-e'];
  V2.moveInGrid(state, club.id, striker, 'mc-c');
  assert.equal(V2.formationName(Object.keys(club.tactic.grid)), '4-2-3-1');
  assert.ok(club.tactic.formation.startsWith('grade:') && club.tactic.grid['mc-c'] === striker && !('ata-e' in club.tactic.grid));
  const [a, b] = [club.tactic.grid.le, club.tactic.grid.ld];
  V2.moveInGrid(state, club.id, a, 'ld');
  assert.ok(club.tactic.grid.ld === a && club.tactic.grid.le === b);
  assert.throws(() => V2.moveInGrid(state, club.id, club.tactic.grid.gol, 'sa-c'), /gol/);
  // Reserva sobre titular: o titular vai para o banco no lugar dele.
  const bench = V2.benchList(club);
  const out = club.tactic.grid['mc-e'];
  V2.moveInGrid(state, club.id, bench[0], 'mc-e');
  assert.ok(club.tactic.grid['mc-e'] === bench[0] && club.tactic.bench.includes(out));
  // Titular para fora da relação: a vaga fica vazia e o motor completa com o reserva que mais rende nela.
  V2.moveInGrid(state, club.id, club.tactic.grid['md'], 'fora');
  assert.equal(club.tactic.grid['md'], '');
  const eleven = V2.lineUp(club);
  assert.equal(eleven.length, 11);
  // As vagas e a ordem do onze são as da grade; o motor recebe a formação registrada.
  const setup = V2.teamSetup(club);
  assert.equal(setup.tactic.formation, club.tactic.formation);
  assert.equal(V2.motor.FORMATIONS[setup.tactic.formation].length, 11);
  assert.equal(setup.tactic.lineup[0], club.tactic.grid.gol);
  assert.ok(setup.tactic.bench.length <= 12 && setup.tactic.bench.every(id => !setup.tactic.lineup.includes(id)));
  // Vaga sem lateral esquerdo: o ME vira ala (LE) para o motor.
  assert.equal(V2.gridSlots(V2.SHAPES['3-5-2']).find(s => s.key === 'me').position, 'LE');
  // Improvisação: goleiro no ataque rende muito menos que na posição.
  const keeper = club.players.find(p => p.id === club.tactic.grid.gol);
  assert.ok(V2.slotFit(keeper, 'ATA') < .5 && V2.slotFit(keeper, 'GOL') > .95);
  // Escalações salvas e corredor de ataque.
  club.tactic.corridor = 3;
  V2.saveLineupPreset(state, club.id, 'Teste');
  V2.applyShape(state, club.id, '5-3-2');
  assert.equal(V2.formationName(Object.keys(club.tactic.grid)), '5-3-2');
  V2.loadLineupPreset(state, club.id, 0);
  assert.equal(club.tactic.grid.le, b);
  assert.equal(V2.teamSetup(club).tactic.instructions.corredor, 3);
  // Save recarregado: a formação da grade é registrada de novo e a rodada roda no motor rápido.
  const reloaded = V2.prepareState(JSON.parse(JSON.stringify(state)));
  round(reloaded);
  const mine = reloaded.results.find(r => r.home === 'bra-1-1' || r.away === 'bra-1-1');
  assert.equal(mine.engine, 'rapido');
  assert.ok(Object.keys(mine.players).filter(id => id.startsWith('bra-1-1')).includes(club.tactic.grid.le));
});

test('fim do empréstimo: quem volta com contrato vencendo é reintegrado, não dispensado', () => {
  const state = career([{ name: 'A', clubId: 'bra-1-1' }], 'emprestimo-volta');
  const owner = state.clubs['bra-1-4'], me = state.clubs['bra-1-1'];
  const starters = new Set(V2.lineUp(owner).map(p => p.id));
  const guys = owner.players.filter(p => !starters.has(p.id) && p.position !== 'GOL').slice(0, 2);
  roomy(state, me.id);
  for (const p of guys) { V2.lendPlayer(state, owner.id, me.id, p.id, 1, 0); Object.assign(p, { contract: 1, age: 29, potential: 3, skill: 40, salary: 900000 }); }
  // Elenco cheio no dono: antes, ele dispensava quem voltava com o contrato no fim.
  while (owner.players.length < 30) owner.players.push({ ...structuredClone(guys[0]), id: owner.id + ':x' + owner.players.length, contract: 3, skill: 80, salary: 1000 });
  state.complete = true;
  V2.nextSeason(state);
  for (const p of guys) assert.ok(owner.players.includes(p) && !p.loan && p.contract >= 1, p.name + ' voltou ao clube');
});

test('evolução: cada jogador tem teto próprio, jovens sobem com variedade e sem saltos fora da curva', () => {
  const state = career([{ name: 'A', clubId: 'bra-1-1' }], 'evolucao');
  const before = new Map(Object.values(state.clubs).flatMap(c => c.players).map(p => [p.id, p.skill]));
  while (!state.complete) round(state);
  V2.nextSeason(state);
  const young = [];
  for (const p of Object.values(state.clubs).flatMap(c => c.players)) {
    if (!before.has(p.id)) continue;
    assert.ok(p.skill <= Math.max(p.peak, before.get(p.id)), p.name + ' passou do teto');
    const delta = p.skill - before.get(p.id);
    assert.ok(delta <= 9, p.name + ' subiu ' + delta + ' num ano');
    if (p.age <= 21) young.push(delta);
  }
  assert.ok(new Set(young).size >= 3, 'jovens evoluem em ritmos diferentes');
  // Base: um júnior não ganha mais que uns 7 pontos numa temporada.
  const club = state.clubs['bra-1-1'];
  const kid = { id: 'kid', name: 'Kid', position: 'MEI', age: 16, skill: 45, start: 45, ceiling: 90, fitness: 100, youth: true };
  club.youth = [kid];
  while (!state.complete) round(state);
  assert.ok(kid.skill - 45 <= 7, 'júnior subiu ' + (kid.skill - 45));
});

test('mundo completo: ligas não escolhidas vendem jogadores e os convidados das copas mudam a cada temporada', () => {
  const catalog = V2.defaultCatalog();
  const state = V2.createCareer(catalog, ['BRA'], [{ name: 'A', clubId: 'bra-1-1' }], 'mundo');
  assert.ok(V2.attachWorld(state, catalog));
  const world = V2.worldClubs(state);
  assert.ok(world.length > 50 && world.every(club => !state.clubs[club.id]));
  const size = JSON.stringify(state).length;
  // Comprar de um clube do mundo: ele entra na carreira como convidado e o jogador muda de clube sem duplicar.
  const target = world.find(club => club.country === 'ENG');
  const player = [...target.players].sort((a, b) => b.skill - a.skill)[3];
  const club = V2.adoptClub(state, target.id);
  assert.ok(club.guest && club.touched && JSON.stringify(state).length > size);
  const me = state.clubs['bra-1-1'];
  me.budget = 5e9;
  while (!V2.marketWindow(state, me)) round(state);
  roomy(state, me.id);
  V2.transfer(state, club.id, me.id, player.id, false, V2.playerPrice(player) * 2);
  assert.ok(me.players.some(p => p.id === player.id) && !club.players.some(p => p.id === player.id));
  // A IA não compra de convidados.
  assert.throws(() => V2.transfer(state, club.id, 'bra-1-2', club.players[0].id), /inválidos/);
  const guests = () => new Set(Object.values(state.clubs).filter(c => c.guest && !c.touched).map(c => c.id));
  const before = guests();
  while (!state.complete) round(state);
  V2.nextSeason(state);
  const after = guests();
  assert.ok([...after].some(id => !before.has(id)), 'novos convidados nas copas');
  assert.ok(state.clubs[target.id], 'clube com quem negociou continua na carreira');
  const ids = new Set();
  for (const c of [...Object.values(state.clubs), ...V2.worldClubs(state)]) for (const p of c.players) { assert.ok(!ids.has(p.id), 'jogador duplicado ' + p.id); ids.add(p.id); }
  V2Saves.validate(JSON.parse(JSON.stringify(state)));
});

test('melhores do campeonato: votação no fim da temporada e guardada na história', () => {
  const state = career([{ name: 'Ana', clubId: 'bra-1-1' }], 'premios');
  while (!state.complete) round(state);
  const awards = state.awards.leagues['BRA-1'].awards;
  for (const key of ['craque', 'revelacao', 'goleiro', 'tecnico']) {
    const votes = awards[key].nominees.map(n => n.votes);
    assert.ok(Math.abs(votes.reduce((a, b) => a + b, 0) - 100) < 0.5 && votes[0] >= votes.at(-1), key);
  }
  assert.ok(awards.revelacao.nominees.every(n => n.age <= 21));
  assert.equal(awards.selecao.length, 11);
  assert.ok(awards.artilheiro.nominees[0].goals >= awards.artilheiro.nominees.at(-1).goals);
  V2.nextSeason(state);
  assert.ok(state.history[0].awards['BRA-1'].awards.craque.nominees[0].name && !state.awards);
  V2Saves.validate(JSON.parse(JSON.stringify(state)));
});

test('proposta com jogadores + dinheiro: o vendedor avalia os jogadores e a troca fecha quando cobre o preço', () => {
  const state = career([{ name: 'A', clubId: 'bra-1-1' }], 'troca');
  const me = state.clubs['bra-1-1'], seller = state.clubs['bra-1-3'];
  while (!V2.marketWindow(state, me)) round(state);
  const target = [...seller.players].sort((a, b) => b.skill - a.skill)[4];
  const asking = V2.askingPrice(state, target, seller.id);
  const offered = [...me.players].filter(p => p.position !== 'GOL').sort((a, b) => V2.swapValue(state, seller.id, b) - V2.swapValue(state, seller.id, a)).slice(0, 2);
  const values = offered.map(p => V2.swapValue(state, seller.id, p));
  assert.ok(values.every(v => v > 0 && v <= V2.playerPrice(offered[0]) * 1.01));
  // Pouco dinheiro: recusa sem mexer em nada.
  const low = V2.swapOffer(state, seller.id, me.id, target.id, 0, [offered[0].id]);
  if (values[0] < asking) assert.ok(!low.accepted && seller.players.includes(target));
  // O que falta em dinheiro fecha o negócio: o alvo vem, os oferecidos vão.
  me.budget = Math.max(me.budget, asking * 2);
  const cash = Math.max(0, asking - values[0] - values[1]);
  const budget = me.budget;
  const done = V2.swapOffer(state, seller.id, me.id, target.id, cash, offered.map(p => p.id));
  assert.ok(done.accepted);
  assert.ok(me.players.includes(target) && offered.every(p => seller.players.includes(p) && !me.players.includes(p)));
  assert.equal(me.budget, budget - cash);
  assert.throws(() => V2.swapOffer(state, seller.id, me.id, seller.players[0].id, 0, ['x', 'y', 'z']), /no máximo/);
});

test('troca: o vendedor recusa quem não serve, aponta quem quer e faz contraproposta', () => {
  const state = career([{ name: 'A', clubId: 'bra-1-1' }], 'troca-interesse');
  const me = state.clubs['bra-1-1'], seller = state.clubs['bra-1-3'];
  while (!V2.marketWindow(state, me)) round(state);
  const target = [...seller.players].sort((a, b) => b.skill - a.skill)[3];
  const asking = V2.askingPrice(state, target, seller.id);
  // Um reserva fraco e veterano: sem interesse, vale zero e trava a troca.
  const weak = me.players.find(p => p.position === 'ATA' && !p.loan);
  weak.skill = 40; weak.age = 34;
  assert.equal(V2.swapInterest(state, seller.id, weak, me.id).level, 'nao');
  assert.equal(V2.swapValue(state, seller.id, weak, me.id), 0);
  // Os que eles querem: até dois, valem mais que o preço de mercado.
  const wanted = V2.swapWanted(state, seller.id, me.id);
  assert.ok(wanted.length >= 1 && wanted.length <= V2.SWAP_LIMIT);
  const star = me.players.find(p => p.id === wanted[0]);
  assert.equal(V2.swapInterest(state, seller.id, star, me.id).level, 'quer');
  assert.ok(V2.swapValue(state, seller.id, star, me.id) > V2.swapValue(state, seller.id, star));
  me.budget = asking * 3;
  const refused = V2.swapOffer(state, seller.id, me.id, target.id, asking * 2, [weak.id]);
  assert.ok(!refused.accepted && refused.refused[0].id === weak.id && seller.players.includes(target));
  assert.ok(refused.counter.ids.length >= 1 && refused.counter.ids.every(id => wanted.includes(id)));
  assert.ok(refused.counter.money >= 0 && refused.counter.money < asking);
  // Aceitar a contraproposta fecha o negócio.
  const done = V2.swapOffer(state, seller.id, me.id, target.id, refused.counter.money, refused.counter.ids);
  assert.ok(done.accepted && me.players.includes(target) && refused.counter.ids.every(id => seller.players.some(p => p.id === id)));
});

test('banco de reservas: o mostrado é o gravado e não relacionado entra trocando com reserva', () => {
  const state = career([{ name: 'A', clubId: 'bra-1-1' }], 'banco');
  const club = state.clubs['bra-1-1'];
  // Elenco fictício tem 22: reforça com três para sobrar um não relacionado além dos 12 do banco.
  for (const i of [40, 41, 42]) club.players.push(V2.fictionalPlayer(club.id, i, 60, 'MEI'));
  const shown = V2.benchList(club);
  assert.equal(shown.length, 12);
  const onPitch = new Set(Object.values(V2.gridOf(club)));
  const outsider = club.players.find(p => !onPitch.has(p.id) && !shown.includes(p.id) && p.position !== 'GOL');
  // Banco automático (nunca editado): soltar o não relacionado sobre um reserva troca os dois.
  V2.moveInGrid(state, club.id, outsider.id, 'p:' + shown[3]);
  assert.ok(club.tactic.bench.includes(outsider.id) && !club.tactic.bench.includes(shown[3]));
  assert.equal(club.tactic.bench.length, 12);
  // Tirar do banco não traz outro de volta sozinho, e a escolha não muda com a rodada.
  V2.moveInGrid(state, club.id, outsider.id, 'fora');
  assert.equal(V2.benchList(club).length, 11);
  assert.ok(!V2.benchList(club).includes(outsider.id));
  V2.moveInGrid(state, club.id, outsider.id, 'banco');
  assert.deepEqual(V2.benchList(club), club.tactic.bench);
  // Lesionado no banco ganha substituto automático só para a vaga dele.
  const hurt = club.players.find(p => p.id === club.tactic.bench[0]);
  hurt.injury = 3;
  const now = V2.benchList(club);
  assert.ok(!now.includes(hurt.id) && now.length === 12 && club.tactic.bench.slice(1).every(id => now.includes(id)));
});

test('competições do patch: sem estaduais e regionais, grupos + mata-mata, Copa do Mundo e seleção', () => {
  const c = V2.defaultCatalog();
  const ufs = ['SP', 'SP', 'SP', 'RJ', 'RJ', 'RJ', 'PE', 'CE'];
  let k = 0;
  for (const club of Object.values(c.clubs)) {
    if (club.country === 'BRA') club.state = ufs[k++ % ufs.length];
    club.players.forEach((p, i) => { p.nat = i % 7 === 0 ? ['BRA', 'ARG', 'ESP', 'FRA'][i % 4] : club.country; });
  }
  c.states = { SP: { format: '14-teams-8-qualify', finals: [false, false, true] } };
  Object.assign(c.leagues.ARG.divisions[0], { groups: 2, knockout: 4, knockoutLegs: [true, false] });
  const state = V2.createCareer(c, ['BRA', 'ARG'], [{ name: 'A', clubId: 'bra-1-1' }], 'patch', { regionais: ['rio-sao-paulo'] });
  if (state.year % 4 !== 2) return; // Copa do Mundo só em ano par de Copa
  assert.ok(!Object.values(state.cups).some((cup) => cup.kind === 'estadual' || cup.kind === 'regional'), 'estaduais e regionais desligados');
  assert.ok(state.cups['ARG-1-PO'], 'liga argentina tem mata-mata');
  assert.ok(state.cups.WC, 'há Copa do Mundo');
  assert.ok(!state.jobOffers.some((o) => o.nation), 'sem convite de seleção no início da carreira');
  while (state.week < V2.nationOfferWeek(state)) V2.submitTurn(state);
  const offer = state.jobOffers.find((o) => o.nation);
  assert.ok(offer, 'treinador recebe convite de seleção');
  V2.acceptJob(state, offer.id);
  assert.equal(state.coaches[0].nation, offer.nation);
  assert.equal(V2.team(state, 'sel:' + offer.nation).players.length, V2.CALLUP);
  while (!state.complete) V2.submitTurn(state);
  for (const cup of Object.values(state.cups)) {
    assert.ok(cup.over, cup.id + ' encerrada');
    if (cup.kind !== 'pre') assert.ok(cup.champion, cup.id + ' tem campeão');
  }
});
