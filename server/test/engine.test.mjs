// O servidor simula com o motor oficial do jogo, sem alterações: o mesmo resultado no Node (jogo) e no workerd (servidor).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { Miniflare } from 'miniflare';

const here = new URL('..', import.meta.url).pathname;

test('motor oficial roda no runtime dos Workers e dá o mesmo resultado que no jogo', async () => {
  execFileSync(process.execPath, [here + 'scripts/bundle-engine.mjs']);
  const mf = new Miniflare({ modules: true, modulesRules: [{ type: 'ESModule', include: ['**/*.js'] }], modulesRoot: here, scriptPath: here + 'test/fixtures/engine-worker.js', compatibilityDate: '2025-09-01' });
  try {
    const res = await mf.dispatchFetch('http://x/', { method: 'POST', body: JSON.stringify({ seed: 'servidor-1', rounds: 3 }) });
    const server = await res.json();
    const require = createRequire(import.meta.url);
    require('../../src/engine.js');
    const V2 = globalThis.V2;
    const st = V2.createCareer(V2.defaultCatalog(), ['BRA'], [{ name: 'A', clubId: 'bra-1-1' }, { name: 'B', clubId: 'bra-1-2' }], 'servidor-1');
    for (let r = 0; r < 3; r++) for (let i = 0; i < st.coaches.length; i++) V2.submitTurn(st);
    assert.equal(server.week, st.week);
    assert.ok(Object.keys(st.results).length > 0);
    assert.deepEqual(server.results, JSON.parse(JSON.stringify(st.results)));
  } finally { await mf.dispose(); }
});
