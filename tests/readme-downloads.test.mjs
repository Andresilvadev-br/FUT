import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { countDownloads, renderDownloadsSvg } from '../tools/update-readme-downloads.mjs';

const asset = (id, name, download_count) => ({ id, name, download_count });

test('o contador do README soma arquivos oficiais de todas as páginas', () => {
  const installer = asset(1, 'BRASFC-V2-Setup.exe', 1000);
  const releases = [
    [{ assets: [installer, asset(2, 'BRASFC-V2.exe', 100), asset(3, 'BRASFC-V2-Windows-x64.zip', 30)] }],
    [
      { assets: [installer, asset(4, 'BRASFC-V2.html', 90), asset(5, 'BRASFC-V2.apk', 14)] },
      { assets: ['build.json', 'SHA256SUMS.txt', 'versao.txt', 'BRASFC-V2-teste.exe', 'BRASFC-V2-Homologacao.zip']
        .map((name, index) => asset(6 + index, name, 99)) },
      { draft: true, assets: [asset(11, 'BRASFC-V2-Setup.exe', 999)] },
    ],
  ];
  assert.equal(countDownloads(releases), 1234);
  assert.equal(countDownloads([[]]), 0);
});

test('o SVG formata o total real em português e mantém o mesmo tamanho', () => {
  for (const [count, expected] of [[0, '0'], [1234, '1.234'], [123456789, '123.456.789']]) {
    const svg = renderDownloadsSvg(count);
    assert.ok(svg.includes(`<title id="downloads-title">BRASFC V2 · ${expected} downloads</title>`));
    assert.ok(svg.includes(`>${expected}</text>`));
    assert.match(svg, /viewBox="0 0 248 94"/);
    assert.doesNotMatch(svg, /<script|<foreignObject|href=/);
  }
});

test('uma resposta inválida não substitui o último SVG gerado', t => {
  const directory = mkdtempSync(join(tmpdir(), 'brasfc-readme-downloads-'));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  mkdirSync(join(directory, 'tools'));
  const script = join(directory, 'tools', 'update-readme-downloads.mjs');
  copyFileSync(new URL('../tools/update-readme-downloads.mjs', import.meta.url), script);
  const run = data => spawnSync(process.execPath, [script], { input: JSON.stringify(data), encoding: 'utf8' });
  const valid = run([[{ assets: [asset(1, 'BRASFC-V2.html', 420)] }]]);
  assert.equal(valid.status, 0, valid.stderr);
  const svg = join(directory, '.github', 'assets', 'downloads.svg');

  for (const invalid of [
    [],
    [[{ assets: [asset(1, 'BRASFC-V2.html', 421)] }], { message: 'API limit' }],
    [[{ assets: [asset(1, 'BRASFC-V2.html', -1)] }]],
  ]) {
    assert.equal(run(invalid).status, 1);
    assert.equal(readFileSync(svg, 'utf8'), renderDownloadsSvg(420));
  }
});
