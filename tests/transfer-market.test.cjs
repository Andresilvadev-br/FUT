'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
require('../src/engine.js');
require('../src/saves.js');

const catalog = V2.defaultCatalog();
const ownerId = 'bra-1-1';
const K = V2.MONEY; // escala da economia (valores de teste escritos na escala antiga)
const domesticId = 'bra-1-2';
const foreignId = 'arg-2-2';
const secondCoachId = 'arg-1-1';
const advance = state => { for (let i = 0; i < state.coaches.length; i++) V2.submitTurn(state); };
const reload = state => V2.prepareState(V2Saves.validate(JSON.parse(JSON.stringify(state))));

function scenario(coaches = [ownerId, secondCoachId]) {
  const state = V2.createCareer(catalog, ['BRA', 'ARG'], coaches.map(clubId => ({ clubId, name: clubId })), 'transfer-qa');
  const owner = state.clubs[ownerId];
  const player = owner.players.find(entry => entry.position === 'ATA');
  Object.assign(player, { skill: 64, age: 20, potential: 9, ceiling: 85, contract: 1, salary: 8000 * K });
  for (const club of Object.values(state.clubs)) {
    club.budget = 0;
    if (club === owner) continue;
    for (const athlete of club.players) {
      athlete.skill = 44;
      athlete.salary = 3000 * K;
    }
  }
  for (const id of [domesticId, foreignId, secondCoachId, 'eng-1-2']) {
    const buyer = state.clubs[id];
    buyer.strength = id === foreignId ? 71 : 69;
    buyer.budget = (id === foreignId ? 6500000 : 12000000) * K;
  }
  for (const athlete of owner.players) {
    if (athlete === player) continue;
    // The test controls the only marketable asset in this squad.
    athlete.retiring = true;
  }
  return { state, player };
}

test('lista de venda encontra compradores nacionais e estrangeiros, mesmo com a ordem dos clubes invertida', () => {
  const { state, player } = scenario();
  const reversed = structuredClone(state);
  reversed.clubs = Object.fromEntries(Object.entries(reversed.clubs).reverse());
  const offers = V2.listMarketPlayer(state, ownerId, player.id);
  const reversedOffers = V2.listMarketPlayer(reversed, ownerId, player.id);
  assert.deepEqual(offers.map(({ buyer, price }) => [buyer, price]), reversedOffers.map(({ buyer, price }) => [buyer, price]));
  assert.deepEqual(new Set(offers.map(offer => offer.buyer)), new Set([domesticId, foreignId]));
  assert.notEqual(offers[0].price, offers[1].price);
  assert.deepEqual(V2.listMarketPlayer(state, ownerId, player.id).map(offer => offer.id), offers.map(offer => offer.id));
  assert.ok(V2.marketListings(state, ownerId).some(entry => entry.playerId === player.id));
});

test('propostas sobrevivem à rodada, às trocas de treinador e à gravação até o prazo', () => {
  let { state, player } = scenario();
  const offers = V2.listMarketPlayer(state, ownerId, player.id);
  const ids = offers.map(offer => offer.id);
  assert.equal(V2.submitTurn(state), null);
  assert.equal(state.activeCoach, 1);
  state = reload(state);
  assert.equal(state.activeCoach, 1);
  assert.deepEqual(V2.marketOffers(state, ownerId, player.id).map(offer => offer.id), ids);
  assert.equal(V2.marketOffers(state, secondCoachId).length, 0);
  V2.submitTurn(state);
  assert.deepEqual(V2.marketOffers(state, ownerId, player.id).map(offer => offer.id), ids);
  while (state.week <= Math.max(...offers.map(offer => offer.deadline))) advance(state);
  // Fresh bids may arrive after earlier offers expire, particularly with higher sponsor income.
  const remaining = V2.marketOffers(state, ownerId, player.id);
  assert.ok(remaining.every(offer => !ids.includes(offer.id)));
  assert.ok(remaining.every(offer => offer.deadline >= state.week && offer.created > Math.min(...offers.map(original => original.created)) && offer.created <= state.week));
});

test('a contraproposta respeita o teto e uma venda invalida concorrentes e conserva as finanças', () => {
  let { state, player } = scenario();
  const [best, alternative] = V2.listMarketPlayer(state, ownerId, player.id);
  assert.ok(best.ceiling > best.price);
  const amount = best.price + 10000;
  assert.equal(V2.actMarketOffer(state, ownerId, best.id, 'counter', amount).offer.price, amount);
  assert.throws(() => V2.actMarketOffer(state, ownerId, best.id, 'counter', amount + 10000), /maior/);
  state = reload(state);
  assert.equal(V2.actMarketOffer(state, ownerId, alternative.id, 'counter', Number.MAX_SAFE_INTEGER).withdrawn, true);
  assert.ok(!V2.listMarketPlayer(state, ownerId, player.id).some(offer => offer.buyer === alternative.buyer));
  const seller = state.clubs[ownerId], buyer = state.clubs[best.buyer];
  const cash = seller.budget + buyer.budget;
  const deal = V2.actMarketOffer(state, ownerId, best.id, 'accept');
  assert.equal(deal.price, amount);
  assert.equal(seller.budget + buyer.budget, cash);
  assert.equal(seller.book.vendas, amount);
  assert.equal(buyer.book.compras, -amount);
  assert.equal(buyer.players.find(entry => entry.id === player.id), deal.player);
  assert.equal(V2.marketOffers(state, ownerId, player.id).length, 0);
  assert.equal(V2.marketListings(state, ownerId).length, 0);
});

test('comprador sem saldo desiste sem alterar caixa nem elenco', () => {
  const { state, player } = scenario();
  const [offer] = V2.listMarketPlayer(state, ownerId, player.id);
  const seller = state.clubs[ownerId], buyer = state.clubs[offer.buyer];
  buyer.budget = 0;
  const balance = seller.budget;
  assert.equal(V2.actMarketOffer(state, ownerId, offer.id, 'accept').withdrawn, true);
  assert.equal(seller.budget, balance);
  assert.ok(seller.players.includes(player));
  assert.ok(!buyer.players.includes(player));
});

test('oferta espontânea é gerada antes de listar e um mesmo jogador recebe concorrência', () => {
  const { state, player } = scenario();
  advance(state);
  assert.equal(V2.marketListings(state, ownerId).length, 0);
  const offers = V2.marketOffers(state, ownerId, player.id);
  assert.deepEqual(new Set(offers.map(offer => offer.buyer)), new Set([domesticId, foreignId]));
  assert.ok(offers.every(offer => offer.created === 1 && offer.deadline >= state.week));
});

test('uma proposta de um save antigo recebe prazo sem perder seu valor', () => {
  const { state, player } = scenario();
  state.offers = [{ id: 'legada', clubId: ownerId, buyer: domesticId, playerId: player.id, price: 1980000, seen: true }];
  const recovered = reload(state);
  const [offer] = V2.marketOffers(recovered, ownerId);
  assert.equal(offer.id, 'legada');
  assert.equal(offer.price, 1980000);
  assert.equal(offer.seen, true);
  assert.ok(offer.deadline > recovered.week);
});

test('a CPU compara as ofertas, compra de outro país e transfere o valor uma única vez', () => {
  const { state, player } = scenario([secondCoachId]);
  state.clubs[foreignId].budget = 12000000 * K;
  const observe = current => current.offers.filter(offer => offer.kind === 'cpu' && offer.playerId === player.id);
  advance(state);
  const offers = observe(state);
  assert.equal(offers.length, 2);
  const best = offers.sort((a, b) => b.price - a.price)[0];
  const resumed = reload(state);
  advance(resumed);
  const sales = resumed.marketLedger.filter(entry => entry.playerId === player.id);
  assert.equal(sales.length, 1);
  assert.equal(sales[0].to, foreignId);
  assert.equal(sales[0].to, best.buyer);
  assert.equal(sales[0].price, best.price);
  assert.equal(resumed.clubs[ownerId].book.vendas, best.price);
  assert.equal(resumed.clubs[best.buyer].book.compras, -best.price);
  assert.equal(observe(resumed).length, 0);
});

test('clubes com uma alternativa viável seguem negociando quando o alvo principal já tem quatro propostas', () => {
  const { state, player } = scenario();
  Object.assign(player, { apps: 10, ratingSum: 84, releaseClause: 2000000 * K });
  const alternative = state.clubs[ownerId].players.find(entry => entry.position === player.position && entry !== player);
  Object.assign(alternative, { skill: 63, age: 20, potential: 8, ceiling: 83, contract: 1, salary: 8000 * K, retiring: false });
  for (const id of ['bra-1-2', 'bra-1-3', 'bra-1-4', 'bra-1-5', 'arg-2-2', 'arg-2-3']) {
    Object.assign(state.clubs[id], { strength: 72, budget: 13000000 * K });
  }
  advance(state);
  const primary = V2.marketOffers(state, ownerId, player.id);
  const secondary = V2.marketOffers(state, ownerId, alternative.id);
  assert.equal(primary.length, 4);
  assert.ok(secondary.length >= 1);
  assert.ok(secondary.every(offer => !primary.some(entry => entry.buyer === offer.buyer)));
});
