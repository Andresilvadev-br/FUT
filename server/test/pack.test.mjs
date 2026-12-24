// Gravação do estado em pedaços (limite de memória da sala) e enxugamento dos resultados antigos.
import test from 'node:test';
import assert from 'node:assert/strict';
import { gunzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import { jsonChunks, packState } from '../src/pack.js';
import { V2 } from '../src/engine.generated.js';

test('jsonChunks gera exatamente o texto de JSON.stringify', () => {
  const value = { a: 1, u: undefined, f() {}, d: new Date(0), list: [undefined, () => 1, { x: undefined, y: [1, 'é"\n', null] }], nested: { deep: { deeper: [1, 2] } }, s: Symbol('x') };
  Object.defineProperty(value, 'hidden', { value: 2, enumerable: false });
  assert.equal([...jsonChunks(value)].join(''), JSON.stringify(value));
  assert.equal([...jsonChunks([1, undefined, 'a'])].join(''), JSON.stringify([1, undefined, 'a']));
});

test('packState: o gzip abre no mesmo texto e o sha é o do texto inteiro (com e sem DigestStream)', async () => {
  const value = { results: Array.from({ length: 3000 }, (_, i) => ({ id: 'm' + i, name: 'Jogador ' + i + ' ç', n: [i, i * 2] })), clubs: { a: { x: 1 } } };
  const text = JSON.stringify(value), sha = createHash('sha256').update(text).digest('hex');
  const plain = await packState(value);
  assert.equal(gunzipSync(plain.packed).toString(), text);
  assert.equal(plain.sha, sha);
  // DigestStream do Workers, imitado aqui: mesma interface (WritableStream + promessa digest).
  class DigestStream extends WritableStream {
    constructor() { const hash = createHash('sha256'); let done; const digest = new Promise(r => { done = r; }); super({ write: chunk => { hash.update(chunk); }, close: () => done(hash.digest().buffer) }); this.digest = digest; }
  }
  globalThis.crypto.DigestStream = DigestStream;
  try {
    const streamed = await packState(value);
    assert.equal(gunzipSync(streamed.packed).toString(), text);
    assert.equal(streamed.sha, sha);
  } finally { delete globalThis.crypto.DigestStream; }
});

test('compactResults: tira os detalhes só dos jogos antigos sem clube de treinador, e é idempotente', () => {
  const result = (i, home, away) => ({ id: 'r' + i, home, away, hg: 1, ag: 0, events: [], stats: { home: {}, away: {} }, moments: [{}], playerLines: [1], tactical: {}, simulation: 2 });
  const state = { coaches: [{ clubId: 'meu' }], results: [result(0, 'a', 'b'), result(1, 'meu', 'b'), result(2, 'c', 'd'), result(3, 'e', 'f')] };
  assert.equal(V2.compactResults(state, 1), 2);
  assert.deepEqual(Object.keys(state.results[0]).sort(), ['ag', 'away', 'events', 'hg', 'home', 'id', 'stats']);
  assert.ok(state.results[1].moments && state.results[1].tactical, 'jogo do treinador fica inteiro');
  assert.ok(state.results[3].playerLines, 'os mais recentes ficam inteiros');
  assert.equal(V2.compactResults(state, 1), 0);
});
