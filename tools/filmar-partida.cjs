'use strict';
// Filmagem de uma partida real no jogo completo (rodada de verdade, motor real, UltraPitch): grava quadros da tela ao
// vivo e monta um vídeo (MP4) e uma prancha com alguns quadros. Serve para comparar o antes e o depois do realismo.
// Uso: node tools/filmar-partida.cjs <pasta-de-saída> [segundos=40] [--velocidade=1] [--tamanho=1280x720] [--fps=12]
//        [--html=dist/audit-game.html] [--semente=20261222] [--entrada] [--clima=chuva] [--hora=noite]
// Precisa do build de auditoria (node tools/build-audit-game.cjs) e do ffmpeg para o vídeo.
const { chromium } = require('playwright');
const { mkdirSync, writeFileSync, existsSync, rmSync } = require('node:fs');
const { resolve, join } = require('node:path');
const { pathToFileURL } = require('node:url');
const { spawnSync } = require('node:child_process');
const arg = (name, def) => (process.argv.find(a => a.startsWith('--' + name + '=')) || '').split('=')[1] || def;
const out = resolve(process.argv[2] || 'filmagem');
const seconds = Number(process.argv[3] && !process.argv[3].startsWith('--') ? process.argv[3] : 40);
const speed = Number(arg('velocidade', 1)), fps = Number(arg('fps', 12)), seed = Number(arg('semente', 20261222));
const [W, H] = arg('tamanho', '1280x720').split('x').map(Number);
const html = resolve(arg('html', 'dist/audit-game.html'));
if (!existsSync(html)) throw Error('Falta o build de auditoria: node tools/build-audit-game.cjs');
mkdirSync(out, { recursive: true });
const framesDir = join(out, 'quadros');
rmSync(framesDir, { recursive: true, force: true }); mkdirSync(framesDir);
// fps: quadros por segundo do vídeo final (o navegador grava a ~25).

(async () => {
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, recordVideo: { dir: framesDir, size: { width: W, height: H } } });
  const version = require('../package.json').version;
  await context.addInitScript(([version, seed, entrance]) => {
    localStorage.setItem('brasfc-v2:novidades-vistas', version);
    localStorage.setItem('brasfc-v2:versao-aberta', version);
    localStorage.setItem('brasfc-v2:nextgen-etapas-vistas', '99');
    localStorage.setItem('brasfc-v2:ct-animacao', 'off');
    localStorage.setItem('brasfc-v2:ng-tour-visto', '1');
    let s = seed; Math.random = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
    localStorage.setItem('brasfc-v2:tela-de-jogo', JSON.stringify({ mode: 'ultrapitch', quality: 'alta', entrance, audio: { master: 0 } }));
    localStorage.setItem('brasfc-v2:graficos', JSON.stringify({ profile: 'equilibrado', fps: 60, sound: false, opening: false }));
  }, [version, seed, process.argv.includes('--entrada')]);
  const page = await context.newPage(), errors = [], pageStart = Date.now();
  page.on('pageerror', e => errors.push(e.message));
  page.on('dialog', d => d.accept());
  await page.goto(pathToFileURL(html).href);
  await page.waitForFunction(() => typeof window.__brasfcTest?.auditStart === 'function' && !!document.querySelector('[data-action="new"]'), null, { timeout: 60000 });
  await page.waitForTimeout(800);
  // --clima=chuva|neblina|limpo|nublado e --hora=noite|dia|tarde|manha: força o tempo do estádio (só a filmagem).
  const clima = arg('clima', ''), hora = arg('hora', '');
  if (clima || hora) await page.evaluate(([clima, hora]) => { const f = UltraPitch.stadiumFor; UltraPitch.stadiumFor = (...a) => { const m = f(...a); if (clima) m.weather = clima; if (hora) m.time = hora; return m; }; }, [clima, hora]);
  // --entrada: a partida começa com a entrada dos times (e as cerimônias).
  await page.evaluate(([speed, entrance]) => window.__brasfcTest.auditStart(speed, 1, entrance), [speed, process.argv.includes('--entrada')]);
  await page.waitForSelector('#live .upx canvas', { timeout: 60000 });
  // Gravação nativa do navegador (o vídeo começa na abertura da página; o trecho da partida é cortado depois).
  const begin = Date.now() - pageStart;
  await page.waitForTimeout(seconds * 1000);
  const info = await page.evaluate(() => { const t = window.__brasfcTest.live(); const mm = window.__brasfcTest.mms?.()[0]; return { tick: t?.tick, plays: mm?.dir?.plays || null, celebs: mm?.dir?.celebs || null }; });
  writeFileSync(join(out, 'info.json'), JSON.stringify({ seconds, speed, errors, ...info }, null, 1));
  const video = page.video();
  await context.close(); await browser.close();
  const raw = await video.path();
  const v = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', (begin / 1000).toFixed(2), '-i', raw, '-t', String(seconds), '-r', String(fps), '-c:v', 'libx264', '-pix_fmt', 'yuv420p', join(out, 'partida.mp4')], { encoding: 'utf8' });
  if (v.status !== 0) console.error(v.stderr);
  spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', join(out, 'partida.mp4'), '-q:v', '3', join(framesDir, '%05d.jpg')]);
  const total = Math.round(seconds * fps);
  // Prancha: 9 quadros espalhados pela filmagem.
  const picks = Array.from({ length: 9 }, (_, i) => Math.round((i + .5) * total / 9));
  const inputs = picks.flatMap(i => ['-i', join(framesDir, String(Math.min(total - 1, i)).padStart(5, '0') + '.jpg')]);
  spawnSync('ffmpeg', ['-y', '-loglevel', 'error', ...inputs, '-filter_complex', picks.map((_, i) => '[' + i + ':v]scale=640:-1[v' + i + ']').join(';') + ';' + picks.map((_, i) => '[v' + i + ']').join('') + 'xstack=inputs=9:layout=0_0|w0_0|w0+w1_0|0_h0|w0_h0|w0+w1_h0|0_h0+h3|w0_h0+h3|w0+w1_h0+h3', join(out, 'prancha.jpg')]);
  console.log(JSON.stringify({ out, frames: total, errors: errors.length }));
  if (errors.length) { console.error(errors.slice(0, 5).join('\n')); process.exitCode = 1; }
})().catch(e => { console.error(e); process.exitCode = 1; });
