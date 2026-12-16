'use strict';
// Validação completa do Next Generation: roda, em sequência, os testes automáticos e as conferências visuais e de
// desempenho (20 arquiteturas, climas e horários, torcida e beira do campo, jogadas com o motor real em várias
// velocidades, MultiView) e escreve um relatório (relatorio.md + relatorio.json) com os números de cada uma.
// Sai com erro se alguma etapa falhar.
// Uso: node tools/validate-nextgen.cjs [pasta-de-saída] [--rapido]
const { spawnSync } = require('node:child_process');
const { mkdirSync, writeFileSync, readFileSync, existsSync } = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..'), out = path.resolve(process.argv.slice(2).find(a => !a.startsWith('--')) || 'validacao-nextgen');
const quick = process.argv.includes('--rapido');
mkdirSync(out, { recursive: true });
const run = (args, timeout = 900000, env = {}) => {
  const t0 = Date.now(), r = spawnSync(process.execPath, args, { cwd: root, encoding: 'utf8', timeout, maxBuffer: 64 << 20, env: { ...process.env, ...env } });
  return { ok: r.status === 0, code: r.status, out: (r.stdout || '') + (r.stderr || ''), s: Math.round((Date.now() - t0) / 100) / 10 };
};
const steps = [];
const step = (name, fn) => { process.stdout.write(name + '… '); let res; try { res = fn(); } catch (e) { res = { ok: false, detail: String(e) }; } steps.push({ name, ...res }); console.log(res.ok ? 'ok' : 'FALHOU', res.summary || ''); };

step('Testes automáticos', () => {
  const r = run(['--test', ...require('node:fs').readdirSync(path.join(root, 'tests')).filter(f => /\.test\.(c|m)?js$/.test(f)).map(f => 'tests/' + f)], 1800000);
  const n = k => Number((r.out.match(new RegExp('^# ' + k + ' (\\d+)', 'm')) || [])[1] || 0);
  return { ok: r.ok && n('fail') === 0, summary: n('pass') + '/' + n('tests') + ' passaram', data: { tests: n('tests'), pass: n('pass'), fail: n('fail') }, s: r.s };
});
step('20 arquiteturas (noite, capacidade máxima)', () => {
  const dir = path.join(out, 'arquiteturas'), r = run(['tools/gallery-ultrapitch.cjs', dir, JSON.stringify({ capacity: ['cap'], time: ['noite'] })], 1800000);
  const idx = existsSync(dir + '/index.json') ? JSON.parse(readFileSync(dir + '/index.json', 'utf8')) : { shots: [], errors: ['sem index.json'] };
  const ms = idx.shots.map(s => s.ms.avg), worst = idx.shots.reduce((a, s) => (s.ms.avg > (a?.ms.avg ?? -1) ? s : a), null);
  return { ok: r.ok && idx.shots.length >= 20 && !idx.errors.length, summary: idx.shots.length + ' estádios, média ' + (ms.reduce((a, b) => a + b, 0) / Math.max(1, ms.length)).toFixed(2) + ' ms, pior ' + (worst ? worst.name + ' ' + worst.ms.avg.toFixed(2) + ' ms' : '-'), data: { count: idx.shots.length, errors: idx.errors, shots: idx.shots.map(s => ({ name: s.name, avg: s.ms.avg, p95: s.ms.p95, fps: s.ms.fps })) }, s: r.s };
});
step('Climas e horários (Ultra Atmosphere)', () => {
  const r = run(['tools/check-atmosphere.cjs', path.join(out, 'clima')]);
  return { ok: r.ok, summary: r.ok ? '7 cenários: manhã, fim de tarde (cedo e tarde), noite, chuva, chuva começando, neblina' : r.out.slice(-400), s: r.s };
});
step('Torcida e beira do campo', () => {
  const r = run(['tools/check-crowd.cjs', path.join(out, 'torcida')]);
  const line = (r.out.match(/mosaico pronto:.*$/m) || [''])[0];
  return { ok: r.ok, summary: r.ok ? 'mosaico, bandeirão, ola, avalanche, bandeirinhas, fotógrafos, seguranças, cinegrafista e médicos' : line + r.out.slice(-300), s: r.s };
});
step('Jogadas com o motor real (1x, 4x e 8x)', () => {
  const games = quick ? 4 : 12, r = run(['tools/audit-ultrapitch.cjs', String(games), '1,4,8', '--json'], 1800000);
  let j = null; try { j = JSON.parse(r.out.slice(r.out.indexOf('{'))); } catch { }
  if (!j) return { ok: false, summary: 'sem relatório: ' + r.out.slice(-300) };
  const s = j.summary, fams = Object.keys(j.families).length, hidden = String(s.desfechosNaoMostrados).split('/')[0];
  const ok = r.ok && s.foraDoCampo === 0 && s.bolaTeleporte === 0 && s.invalidos === 0 && Number(hidden) === 0 && s.saltos <= 3 && fams >= (quick ? 16 : 22);
  return { ok, summary: s.partidas + ' partidas, ' + s.quadros + ' quadros, famílias ' + s.familiasDeJogada + ', desfechos não mostrados ' + s.desfechosNaoMostrados + ', fora do campo ' + s.foraDoCampo + ', saltos ' + s.saltos + ' (amostra; as 33 famílias são cobertas uma a uma em tests/pitch2d.test.cjs)', data: { summary: s, families: j.families }, s: r.s };
});
step('MultiView (1, 4 e 8 painéis)', () => {
  const res = [1, 4, 8].map(n => { const r = run(['tools/benchmark-multiview.cjs', String(n)]); let d = null; try { d = JSON.parse((r.out.match(/painéis (\{.*\})/) || [])[1]); } catch { } return { n, ok: r.ok && d, d }; });
  return { ok: res.every(x => x.ok), summary: res.map(x => x.n + ' → ' + (x.d ? x.d.med.toFixed(1) + ' ms, ' + x.d.MB + ' MB, lentos ' + x.d.slow : 'falhou')).join(' · '), data: res };
});

const ok = steps.every(s => s.ok);
const pkg = require(path.join(root, 'package.json'));
const md = ['# Validação Next Generation · BRASFC V2 ' + pkg.version, '', '| Etapa | Resultado | Detalhe | Tempo |', '|---|---|---|---|',
  ...steps.map(s => '| ' + s.name + ' | ' + (s.ok ? 'ok' : '**falhou**') + ' | ' + String(s.summary || '').replace(/\|/g, '/').replace(/\n/g, ' ') + ' | ' + (s.s ?? '-') + ' s |'), '',
  ok ? 'Tudo certo.' : 'Há etapas com falha.'].join('\n');
writeFileSync(path.join(out, 'relatorio.md'), md + '\n');
writeFileSync(path.join(out, 'relatorio.json'), JSON.stringify({ version: pkg.version, ok, steps }, null, 1));
console.log('\n' + md + '\n\nrelatório em ' + out);
if (!ok) process.exit(1);
