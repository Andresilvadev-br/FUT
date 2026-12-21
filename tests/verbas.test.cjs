'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
require('../src/engine.js');
const V2 = globalThis.V2;
const base = V2.defaultCatalog();
const career = (seed = 'verbas') => V2.createCareer(base, ['BRA'], [{ name: 'A', clubId: 'bra-1-1' }], seed);
const round = state => V2.submitTurn(state);
const openWindow = (state, club) => { while (!V2.marketWindow(state, club)) round(state); };

test('verbas: transferências sem teto (todo o caixa), teto da folha separado, só para o clube do treinador', () => {
  const state = career();
  const me = state.clubs['bra-1-1'];
  const view = V2.budgetView(state, me.id);
  assert.equal(view.transfer, me.budget, 'disponível para transferências é o caixa inteiro');
  assert.ok(view.wage > view.payroll, 'teto da folha com folga sobre a folha atual');
  assert.equal(V2.budgetView(state, 'bra-1-2'), null, 'clube da IA não tem verba');
  assert.equal(me.budgets, undefined, 'ler a verba não grava nada');
});

test('verbas: compra usa todo o caixa; só o teto da folha barra; o movimento fica registrado', () => {
  const state = career('verbas-compra');
  const me = state.clubs['bra-1-1'];
  openWindow(state, me);
  const seller = state.clubs['bra-1-3'];
  const player = [...seller.players].sort((a, b) => b.skill - a.skill)[0];
  const terms = { salary: Math.round(V2.salaryDemand(player) * 1.2 / 100) * 100, years: 2 };
  const price = V2.askingPrice(state, player, seller.id);
  me.budget = price;
  me.budgets = { year: state.year, wage: V2.budgetView(state, me.id).payroll + 100, spent: 0, sold: 0, meetings: 0, meetWeek: -9 };
  assert.throws(() => V2.transfer(state, seller.id, me.id, player.id, false, price, terms), /teto da folha/);
  me.budgets.wage = 1e12;
  V2.transfer(state, seller.id, me.id, player.id, false, price, terms);
  assert.equal(me.budget, 0, 'gastou o caixa inteiro numa compra só');
  assert.equal(me.budgets.spent, price);
  const sold = me.players.find(p => p.id !== player.id && p.position === 'ATA');
  V2.transfer(state, me.id, 'bra-1-4', sold.id, true, 3000000);
  assert.equal(me.budgets.sold, 3000000);
  assert.equal(V2.budgetView(state, me.id).transfer, 3000000);
});

test('verbas: renovação respeita o teto e só barra quando a folha sobe', () => {
  const state = career('verbas-renova');
  const me = state.clubs['bra-1-1'];
  const player = me.players.find(p => !p.loan);
  player.contract = 1;
  const payroll = V2.budgetView(state, me.id).payroll;
  me.budgets = { year: state.year, wage: payroll, spent: 0, sold: 0, meetings: 0, meetWeek: -9 };
  const demand = Math.round(V2.salaryDemand(player) * 1.3 / 100) * 100 + player.salary;
  assert.throws(() => V2.renewContract(state, me.id, player.id, 2, { salary: demand, years: 2 }), /teto da folha/);
  me.budgets.wage = payroll + demand;
  V2.renewContract(state, me.id, player.id, 2, { salary: demand, years: 2 });
  assert.equal(player.salary, demand);
});

test('verbas: reunião (teto da folha) é determinística, limitada e mexe na relação', () => {
  const run = seed => {
    const state = career(seed);
    const me = state.clubs['bra-1-1'];
    me.budget = 4e8;
    const out = [];
    assert.throws(() => V2.askBoardBudget(state, me.id, 'transferencias'), /todo o saldo/);
    out.push(V2.askBoardBudget(state, me.id, 'folha'));
    assert.throws(() => V2.askBoardBudget(state, me.id, 'folha'), /nesta rodada/);
    round(state);
    out.push(V2.askBoardBudget(state, me.id, 'folha'));
    round(state);
    out.push(V2.askBoardBudget(state, me.id, 'folha'));
    round(state);
    assert.throws(() => V2.askBoardBudget(state, me.id, 'folha'), /3 vezes/);
    return { out, budgets: me.budgets, log: state.coaches[0].office.log.slice(0, 3).map(l => l.text) };
  };
  const a = run('verbas-reuniao'), b = run('verbas-reuniao');
  assert.deepEqual(a, b, 'mesma carreira, mesma resposta (cliente e servidor concordam)');
  assert.ok(a.out.some(r => r.approved), 'com caixa folgado e diretoria confiante, algum pedido sai');
  for (const r of a.out) assert.ok(r.approved ? r.granted > 0 : r.reason);
  assert.ok(a.log.some(text => /Diretoria/.test(text)), 'a reunião fica no histórico do escritório');
  const poor = career('verbas-pobre');
  poor.clubs['bra-1-1'].budget = 0;
  const no = V2.askBoardBudget(poor, 'bra-1-1', 'folha');
  assert.equal(no.approved, false);
  assert.match(no.reason, /caixa/);
});

test('verbas: remanejar foi desligado (versões antigas recebem recusa)', () => {
  const state = career('verbas-remaneja');
  assert.throws(() => V2.shiftBudget(state, 'bra-1-1', 100000), /todo o saldo/);
});

test('verbas: nova temporada redefine o teto e zera o movimento', () => {
  const state = career('verbas-temporada');
  const me = state.clubs['bra-1-1'];
  V2.askBoardBudget(state, me.id, 'folha');
  while (!state.complete) round(state);
  V2.nextSeason(state);
  assert.equal(me.budgets.year, state.year);
  assert.equal(me.budgets.meetings, 0);
  assert.equal(me.budgets.spent, 0);
});
