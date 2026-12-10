'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
require('../src/engine.js');
require('../src/saves.js');

function career() {
  return V2.createCareer(V2.defaultCatalog(), ['BRA', 'ENG'],
    [{ name: 'A', clubId: 'bra-1-1' }, { name: 'B', clubId: 'eng-1-1' }], 'management-fixture');
}

const reserve = club => club.players.filter(player => player.position === 'MEI').sort((a, b) => a.skill - b.skill)[0];
const terms = { salary: 90000, years: 2, bonus: 20000, clause: 5000000, minutes: 45 };

test('observação é persistente por clube e rescisão libera o atleta com pagamento único', () => {
  const state = career();
  const owner = state.clubs['bra-1-1'], buyer = state.clubs['eng-1-1'];
  const player = reserve(owner);
  assert.ok(V2.toggleWatch(state, buyer.id, player.id));
  assert.deepEqual(buyer.watch, [player.id]);
  assert.equal(owner.watch, undefined);
  assert.equal(V2.playerClub(state, player.id), owner);
  const openingBalance = owner.budget;
  const fee = V2.releasePlayer(state, owner.id, player.id);
  assert.equal(owner.budget, openingBalance - fee);
  assert.ok(owner.budget < openingBalance);
  assert.equal(V2.playerClub(state, player.id), null);
  assert.throws(() => V2.releasePlayer(state, owner.id, player.id), /indisponível/);
  const restored = V2Saves.validate(structuredClone(state));
  assert.equal(restored.freeAgents[0].player.id, player.id);
  const hiringBalance = restored.clubs[buyer.id].budget;
  const signed = V2.hireFreeAgent(restored, buyer.id, player.id, terms);
  assert.equal(V2.playerClub(restored, player.id).id, buyer.id);
  assert.equal(restored.clubs[buyer.id].budget, hiringBalance - terms.bonus);
  assert.equal(signed.releaseClause, terms.clause);
  assert.equal(restored.freeAgents.length, 0);
  assert.throws(() => V2.hireFreeAgent(restored, buyer.id, player.id, terms), /indisponível/);
});

test('pré-contrato pertence a um comprador e só move o atleta na virada', () => {
  const state = career();
  const owner = state.clubs['bra-1-1'], buyer = state.clubs['eng-1-1'];
  const player = reserve(owner);
  player.contract = 1;
  assert.throws(() => V2.signPrecontract(state, owner.id, buyer.id, player.id, terms), /indisponível/);
  state.week = state.lastWeek - 2;
  V2.signPrecontract(state, owner.id, buyer.id, player.id, terms);
  assert.ok(owner.players.includes(player));
  assert.throws(() => V2.signPrecontract(state, owner.id, 'eng-1-2', player.id, terms), /indisponível/);
  assert.throws(() => V2.renewContract(state, owner.id, player.id, 2), /comprometido/);
  V2Saves.validate(structuredClone(state));
  state.complete = true;
  V2.nextSeason(state);
  assert.ok(buyer.players.includes(player));
  assert.equal(player.contract, 2);
  assert.equal(player.precontract, undefined);
  V2Saves.validate(state);
});

test('a opção de compra usa o valor pactuado e não transfere dinheiro ao falhar', () => {
  const state = career();
  const owner = state.clubs['bra-1-1'], buyer = state.clubs['bra-1-2'];
  const player = reserve(owner), price = V2.playerPrice(player);
  const receipts = owner.budget;
  V2.lendPlayer(state, owner.id, buyer.id, player.id, .5, 0, price);
  buyer.budget = price - 1;
  assert.throws(() => V2.exerciseLoanOption(state, buyer.id, player.id), /Saldo insuficiente/);
  assert.equal(owner.budget, receipts);
  assert.ok(player.loan);
  buyer.budget = price + 100000;
  V2.exerciseLoanOption(state, buyer.id, player.id);
  assert.equal(buyer.budget, 100000);
  assert.equal(owner.budget, receipts + price);
  assert.equal(player.loan, undefined);
  assert.equal(V2.loanWagesOwed(state)[owner.id], undefined);
  V2Saves.validate(state);
});

test('janela fechada bloqueia compra antes de mexer no dinheiro e no elenco', () => {
  const state = career();
  const owner = state.clubs['bra-1-1'], buyer = state.clubs['eng-1-1'];
  const player = reserve(owner);
  state.week = state.lastWeek - 1;
  assert.equal(V2.marketWindow(state, buyer), null);
  const before = buyer.budget;
  assert.throws(() => V2.transfer(state, owner.id, buyer.id, player.id, false, 10000, terms), /janela/);
  assert.equal(buyer.budget, before);
  assert.ok(owner.players.includes(player));
  delete state.management;
  assert.equal(V2.marketWindow(state, buyer), 'temporada');
});

test('renovação negociada preserva cobertura e projeção desconta parcelas sem gerar receita', () => {
  const state = career();
  const club = state.clubs['bra-1-1'], player = reserve(club);
  player.contract = 1;
  const before = V2.financeProjection(state, club);
  V2.renewContract(state, club.id, player.id, 2, terms);
  assert.ok(V2.financeProjection(state, club).projected < before.projected);
  player.playingPromise.matches = 6;
  assert.match(V2.contractMood(player), /Insatisfeito/);
  const base = V2.financeProjection(state, club).projected;
  const loan = V2.takeLoan(state, club.id, 500000, 20);
  assert.equal(V2.financeProjection(state, club).projected, base - loan.interest);
});

test('comissão médica reduz afastamento entre rodadas e tem custo contabilizado', () => {
  const state = career();
  const club = state.clubs['bra-1-1'], player = reserve(club);
  player.injury = 4;
  club.staff.medico = { id: 'medica', role: 'medico', name: 'Médica', sex: 'f', age: 45, nat: 'BRA', stars: 5, salary: 40000 };
  const cost = V2.staffCost(club);
  assert.ok(cost > 0);
  const round = V2.beginRound(state);
  V2.finishRound(state, round);
  assert.ok(player.injury < 3, 'sem médico restariam 3 rodadas');
  assert.equal(club.book.staff, -cost);
  V2Saves.validate(state);
});

test('execução da multa paga o valor estipulado em vez de substituir os termos do contrato', () => {
  const state = career();
  const owner = state.clubs['bra-1-1'], buyer = state.clubs['eng-1-1'];
  const player = reserve(owner);
  player.releaseClause = 200000;
  const sellerBalance = owner.budget, buyerBalance = buyer.budget;
  const result = V2.activateReleaseClause(state, owner.id, buyer.id, player.id, terms);
  assert.equal(result.price, 200000);
  assert.equal(owner.budget, sellerBalance + 200000);
  assert.equal(buyer.budget, buyerBalance - 200000 - terms.bonus);
  assert.equal(player.releaseClause, terms.clause);
});

test('histórico do motor rápido mantém as estatísticas em formato compacto ao reabrir', () => {
  const state = career(), legacy = structuredClone(state);
  delete legacy.management;
  V2.finishRound(state, V2.beginRound(state));
  V2.finishRound(legacy, V2.beginRound(legacy));
  const compact = state.results.find(match => match.playerLines);
  const original = legacy.results.find(match => match.id === compact.id);
  assert.deepEqual(compact.players, original.players);
  assert.ok(JSON.stringify(compact).length < JSON.stringify(original).length);
  const pure = JSON.parse(JSON.stringify(state));
  const decoded = V2.prepareState(V2Saves.validate(pure)).results.find(match => match.id === compact.id);
  assert.deepEqual(decoded.players, original.players);
  decoded.playerLines.pop();
  assert.throws(() => V2Saves.validate(pure), /calendário ou resultados/);
});
