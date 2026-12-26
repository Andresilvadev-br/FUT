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
  // O teste é das verbas: a diretoria fica satisfeita para o treinador não ser demitido no meio da simulação.
  const keep = coach => { if (coach.office) coach.office.board = 80; coach.ultimatum = null; coach.warned = false; };
  while (!state.complete) { keep(state.coaches[0]); round(state); }
  assert.equal(state.coaches[0].clubId, me.id);
  V2.nextSeason(state);
  assert.equal(me.budgets.year, state.year);
  assert.equal(me.budgets.meetings, 0);
  assert.equal(me.budgets.spent, 0);
});

test('verbas online: temporada atual sem teto de contratações e folha +50%; na seguinte, tetos calculados', () => {
  const state = career('verbas-regras');
  const me = state.clubs['bra-1-1'];
  const before = V2.budgetView(state, me.id);
  me.budgets = { year: state.year, wage: before.wage, spent: 0, sold: 0, meetings: 1, meetWeek: -9 };
  assert.deepEqual(V2.applyBudgetRules(state), [me.name]);
  assert.deepEqual(V2.applyBudgetRules(state), [], 'só uma vez');
  const now = V2.budgetView(state, me.id);
  assert.equal(now.wage, Math.round(before.wage * 1.5 / 1000) * 1000, 'teto da folha 50% maior');
  assert.equal(now.meetings, 1, 'mantém as reuniões já feitas');
  assert.equal(now.capped, false, 'sem teto de contratações nesta temporada');
  assert.equal(now.transfer, me.budget);
  assert.match(state.news[0].text, /50%/);
  // Próxima temporada: tetos dos dois lados, proporcionais ao porte e ao caixa.
  state.year++; delete me.budgets;
  const next = V2.budgetView(state, me.id);
  assert.equal(next.capped, true);
  assert.ok(next.transfer > 0 && next.transfer <= me.budget, 'verba de transferências entre zero e o caixa');
  assert.ok(next.wage >= next.payroll, 'teto da folha cobre a folha atual');
  const club = me; club.budgets = { ...next, year: state.year }; delete club.budgets.capped; delete club.budgets.payroll; delete club.budgets.room; delete club.budgets.cash;
  const spend = club.budgets.transfer;
  const player = me.players.find(p => !p.loan); player.contract = 1;
  club.budgets.wage = 1e12; club.budgets.transfer = 1000;
  assert.throws(() => V2.renewContract(state, me.id, player.id, 2, { salary: player.salary, years: 2, bonus: 5000 }), /verba de transferências/);
  club.budgets.transfer = spend;
  // Pedido de verba de contratações agora existe (antes era recusado).
  me.budget = 4e8;
  const answer = V2.askBoardBudget(state, me.id, 'transferencias');
  assert.equal(answer.kind, 'transferencias');
});

test('verbas offline: sem regras novas, nada muda', () => {
  const state = career('verbas-offline');
  state.year++;
  const view = V2.budgetView(state, 'bra-1-1');
  assert.equal(view.capped, false);
  assert.equal(view.transfer, state.clubs['bra-1-1'].budget);
});

test('venda imediata: vende na hora a um clube do computador e o vendedor recebe 80% do valor', () => {
  const state = career('venda-imediata');
  const me = state.clubs['bra-1-1'];
  openWindow(state, me);
  const player = me.players.filter(p => !p.loan && p.position === 'MEI').sort((a, b) => a.skill - b.skill)[0];
  const value = V2.playerPrice(player), cash = me.budget;
  const out = V2.quickSell(state, me.id, player.id);
  assert.equal(out.price, V2.quickSalePrice(player));
  assert.ok(Math.abs(out.price - value * 0.8) <= 1000, '80% do valor');
  assert.equal(me.budget, cash + out.price, 'dinheiro entra na hora');
  assert.ok(!me.players.includes(player), 'jogador saiu');
  assert.ok(state.clubs[out.buyerId].players.includes(player), 'foi para o comprador');
  assert.ok(!state.coaches.some(c => c.clubId === out.buyerId), 'comprador é do computador');
  // Determinístico (aparelho e servidor chegam ao mesmo comprador).
  const again = career('venda-imediata'); openWindow(again, again.clubs['bra-1-1']);
  assert.equal(V2.quickSell(again, 'bra-1-1', player.id).buyerId, out.buyerId);
  // Janela fechada: não vende.
  const closed = career('venda-fechada');
  while (V2.marketWindow(closed, closed.clubs['bra-1-1'])) round(closed);
  assert.throws(() => V2.quickSell(closed, 'bra-1-1', closed.clubs['bra-1-1'].players[5].id), /janela/i);
});
