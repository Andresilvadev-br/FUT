'use strict';
// Invasões de campo: raras, decididas pelo motor (mesma regra para a tela ao vivo e para o fim da rodada), com consequência.
const test = require('node:test');
const assert = require('node:assert/strict');
require('../src/engine.js');

const base = V2.defaultCatalog();
const career = seed => V2.createCareer(base, ['BRA'], [{ name: 'A', clubId: 'bra-1-3' }], seed);
const play = state => { const office = state.coaches[0].office; if (office) office.pending = null; V2.submitTurn(state); };
const leagueFixtures = state => state.fixtures.filter(f => f.week === state.week && state.leagues[f.comp]);

test('protesto: só com a torcida revoltada e goleada/clássico em casa; determinístico', () => {
  const state = career('torcida-1');
  for (let i = 0; i < 3; i++) play(state);
  const office = state.coaches[0].office;
  let angry = 0, calm = 0, tries = 0;
  for (let week = 0; week < 20 && !state.complete; week++) {
    for (const fixture of leagueFixtures(state).filter(f => f.home === 'bra-1-3')) {
      tries++;
      office.fans = 10;
      const a = V2.pitchInvasion(state, fixture, 0, 4), b = V2.pitchInvasion(state, fixture, 0, 4);
      assert.deepEqual(a, b, 'mesma partida, mesma decisão');
      if (a) { assert.equal(a.kind, 'protesto'); assert.equal(a.club, 'bra-1-3'); angry++; }
      assert.equal(V2.pitchInvasion(state, fixture, 2, 1), null, 'vitória não gera protesto');
      office.fans = 80;
      if (V2.pitchInvasion(state, fixture, 0, 4)) calm++;
    }
    play(state);
  }
  assert.ok(tries >= 3);
  assert.equal(calm, 0, 'torcida satisfeita não invade');
  assert.ok(angry < tries, 'mesmo revoltada, a invasão é rara');
});

test('festa: título, acesso ou permanência garantidos com o resultado; rara numa temporada inteira', () => {
  let festas = 0, matches = 0;
  for (const seed of ['f1', 'f2']) {
    const state = career(seed);
    while (!state.complete) {
      for (const fixture of leagueFixtures(state)) {
        matches++;
        const invasion = V2.pitchInvasion(state, fixture, 3, 0);
        if (!invasion) continue;
        festas++;
        assert.equal(invasion.kind, 'festa');
        assert.ok(['titulo', 'acesso', 'permanencia'].includes(invasion.reason));
        assert.equal(invasion.club, fixture.home);
      }
      play(state);
    }
  }
  assert.ok(festas >= 1, 'alguma festa em duas temporadas');
  assert.ok(festas / matches < .05, 'rara: ' + festas + '/' + matches);
});

test('consequências: multa, notícia, relação com a torcida e setor interditado no próximo jogo em casa', () => {
  const state = career('torcida-3');
  play(state);
  const club = state.clubs['bra-1-3'], office = state.coaches[0].office;
  const budget = club.budget, board = office.board;
  V2.applyInvasion(state, { invasion: { kind: 'protesto', reason: 'goleada', club: club.id } });
  assert.ok(club.budget < budget, 'multa');
  assert.ok(office.board < board, 'diretoria cobra');
  assert.match(state.news[0].text, /invadiram o gramado/);
  assert.equal(club.sanction?.games, 1);
  // Próximo jogo em casa com metade do estádio: público limitado, e a punição acaba depois dele.
  const capacity = V2.capacityOf(club);
  let crowd = null;
  for (let i = 0; i < 12 && club.sanction; i++) {
    const home = leagueFixtures(state).find(f => f.home === club.id);
    play(state);
    if (home) crowd = state.results.find(r => r.id === home.id)?.crowd ?? crowd;
  }
  assert.equal(club.sanction, undefined, 'punição cumprida');
  assert.ok(crowd != null, 'jogou em casa');
  assert.ok(crowd <= capacity * .5 + 1, 'metade do estádio: ' + crowd + '/' + capacity);
  const fans = office.fans;
  V2.applyInvasion(state, { invasion: { kind: 'festa', reason: 'titulo', club: club.id } });
  assert.ok(office.fans > fans, 'festa aproxima a torcida');
  assert.equal(club.sanction, undefined, 'festa não interdita');
});
