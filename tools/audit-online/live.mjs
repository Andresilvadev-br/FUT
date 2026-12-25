#!/usr/bin/env node
// Teste de navegador da partida online ao vivo (só o modo online). Sobe o servidor de verdade localmente
// (Miniflare, o mesmo dos testes do servidor), cria uma liga real com dois treinadores e abre o jogo
// (dist/BRASFC-V2.html) como o treinador A, conectado. O treinador B fica fora (o auxiliar comanda por ele).
// Roteiro: Assistir ao vivo → abrir as trocas do meu time → preparar duas trocas → Confirmar (uma parada só)
// → no intervalo, Pronto (o segundo tempo começa na hora, sem esperar 15 s) → fim da rodada.
// Confere no servidor que as duas trocas entraram no mesmo minuto e registra erros de JavaScript e avisos.
//   node tools/audit-online/live.mjs            (PC 1440×900)
//   AUDIT_DEVICE=cel node tools/audit-online/live.mjs   (celular 390×844)
// Capturas em out/auditoria-online/ao-vivo-<data>/. Sai com código 1 se algo falhar.
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';
import path from 'node:path';
import { startServer } from './server.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const PROD = 'https://brasfc-world.andre-marciliodev-939.workers.dev';
const device = process.env.AUDIT_DEVICE === 'cel' ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } : { viewport: { width: 1440, height: 900 } };
const outDir = path.join(root, 'out/auditoria-online', 'ao-vivo-' + new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19));
fs.mkdirSync(outDir, { recursive: true });
const fails = [], notes = [];
const check = (ok, text) => { (ok ? notes : fails).push((ok ? 'ok: ' : 'FALHOU: ') + text); console.log((ok ? '  ✓ ' : '  ✗ ') + text); };
const sleep = ms => new Promise(r => setTimeout(r, ms));

process.env.LIVE_CLOCK ||= '1';
const server = await startServer(Number(process.env.AUDIT_PORT || 8798));
const API = server.url;
let ip = 0;
const call = async (method, url, body, token) => {
  const res = await fetch(API + url, { method, headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': '10.88.' + (ip++ % 250) + '.9', ...(token ? { Authorization: 'Bearer ' + token } : {}) }, body: body ? JSON.stringify(body) : undefined });
  return { status: res.status, data: await res.json().catch(() => ({})) };
};
const version = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')).version;
const t = Date.now().toString(36);
const A = (await call('POST', '/v1/auth/register', { username: 'vivoa' + t, displayName: 'André', password: 'Escudos#2026x', device: { platform: 'web', name: 'PC' } })).data;
const B = (await call('POST', '/v1/auth/register', { username: 'vivob' + t, displayName: 'Bruno', password: 'Escudos#2026x', device: { platform: 'web', name: 'PC' } })).data;
const made = (await call('POST', '/v1/careers', { name: 'Liga ao vivo', countries: ['BRA'], mode: 'classico', maxCoaches: 4, coachName: 'André', halfSeconds: 45 }, A.accessToken)).data;
await call('POST', '/v1/careers/join', { code: made.inviteCode, coachName: 'Bruno' }, B.accessToken);
const clubs = (await call('GET', `/v1/careers/${made.id}/clubs?country=BRA`, null, A.accessToken)).data.clubs;
await call('PUT', `/v1/careers/${made.id}/club`, { clubId: clubs[0].id }, A.accessToken);
await call('PUT', `/v1/careers/${made.id}/club`, { clubId: clubs[1].id }, B.accessToken);
await call('POST', `/v1/careers/${made.id}/start`, null, A.accessToken);
const summary = async () => (await call('GET', `/v1/careers/${made.id}/summary`, null, A.accessToken)).data;

const browser = await chromium.launch({ args: ['--disable-web-security', '--no-proxy-server'] });
const ctx = await browser.newContext({ ...device, deviceScaleFactor: 1, bypassCSP: true });
await ctx.route(PROD + '/**', async route => {
  const req = route.request();
  try {
    const headers = { ...req.headers() }; delete headers.host;
    const res = await fetch(req.url().replace(PROD, API), { method: req.method(), headers, body: ['GET', 'HEAD'].includes(req.method()) ? undefined : req.postDataBuffer() });
    const out = Object.fromEntries(res.headers); delete out['content-encoding']; delete out['content-length'];
    await route.fulfill({ status: res.status, headers: out, body: Buffer.from(await res.arrayBuffer()) });
  } catch { await route.abort(); }
});
const page = await ctx.newPage();
const errors = [], toasts = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => {
  const text = m.text();
  if (m.type() === 'error' && !/net::|Failed to load resource/.test(text)) errors.push('console: ' + text);
  if (text.startsWith('[online] aviso')) toasts.push(text.slice(15));
});
const session = { accessToken: A.accessToken, refreshToken: A.refreshToken, accountId: A.accountId, expiresAt: Date.now() + 3e6 };
await page.addInitScript(([session, version, prod, api]) => {
  globalThis.BRASFC_ONLINE_DEBUG = true;
  const Native = window.WebSocket;
  window.WebSocket = function (url, protocols) { return new Native(String(url).replace(prod.replace('https', 'wss'), api.replace('http', 'ws')), protocols); };
  window.WebSocket.prototype = Native.prototype; Object.assign(window.WebSocket, { CONNECTING: 0, OPEN: 1, CLOSING: 2, CLOSED: 3 });
  localStorage.setItem('brasfc-online:sessao', JSON.stringify(session));
  for (const [k, v] of [['brasfc-v2:ng-tour-visto', '1'], ['brasfc-v2:nextgen-etapas-vistas', '15'], ['brasfc-v2:versao-aberta', version], ['brasfc-v2:novidades-vistas', version], ['brasfc-v2:tela-escolhida', 'auto']]) localStorage.setItem(k, v);
}, [session, version, PROD, API]);
const shot = name => page.screenshot({ path: path.join(outDir, name + '.png') }).catch(() => {});
const closeModals = async () => { for (let i = 0; i < 4 && await page.locator('.modal-back').count(); i++) { const ok = page.locator('.modal button:has-text("Aceitar a meta"), .modal [data-action="close-modal"], .modal button:has-text("OK"), .modal button:has-text("Fechar"), .modal button:has-text("Depois")').first(); if (await ok.count()) await ok.click().catch(() => {}); else await page.keyboard.press('Escape'); await page.waitForTimeout(300); } };

try {
  console.log('Abrindo o jogo como o treinador A…');
  await page.goto('file://' + path.join(root, 'dist/BRASFC-V2.html'));
  await page.waitForSelector('[data-action="online"]', { timeout: 20000 });
  await page.locator('[data-action="online"]').first().click();
  await page.waitForSelector(`[data-action="online-oc-play"][data-value="${made.id}"]`, { timeout: 30000 });
  await page.locator(`[data-action="online-oc-play"][data-value="${made.id}"]`).first().click();
  await page.waitForSelector('.world-game', { timeout: 30000 }); await page.waitForTimeout(2500);
  await closeModals();
  // B pronto pela API; A toca em "Estou pronto" na tela.
  await call('POST', `/v1/careers/${made.id}/ready`, { ready: true }, B.accessToken);
  await page.evaluate(() => document.querySelector('[data-action="advance"]')?.click());
  let live = null;
  for (const t0 = Date.now(); Date.now() - t0 < 30000 && !live; await sleep(500)) live = (await summary()).live;
  check(!!live?.active, 'a rodada começou ao vivo com A conectado');
  if (!live?.active) throw Error('rodada ao vivo não começou');
  // Assistir.
  await page.waitForSelector('[data-action="oc-watch"]', { timeout: 15000 }).catch(() => {});
  await closeModals();
  await page.evaluate(() => document.querySelector('[data-action="oc-watch"]')?.click());
  await page.waitForSelector('[data-action="live-subs"]', { timeout: 20000 });
  await page.waitForTimeout(1500);
  await shot('1-assistindo');
  check(toasts.some(x => /auxiliar comanda/.test(x)), 'aviso de que o auxiliar comanda até entrar: "' + (toasts.find(x => /auxiliar/.test(x)) || '-') + '"');
  // Abre as trocas do meu time.
  const opened = await page.evaluate(() => {
    const els = [...document.querySelectorAll('[data-action="live-subs"]')];
    const mine = els.find(e => e.classList.contains('mine')) || els.find(e => e.closest('.mine')) || els[0];
    mine?.click(); return mine?.dataset.value || null;
  });
  await page.waitForTimeout(800);
  const values = await page.locator('[data-action="live-pick"]').evaluateAll(els => els.map(e => e.dataset.value));
  const sides = [...new Set(values.map(v => v.split('|')[0]))];
  console.log('  painel aberto por', opened, '· lados com trocas:', sides.join(', '));
  const side = sides[0];
  const pitch = values.filter(v => v.startsWith(side + '|') && v.endsWith('|pitch'));
  const bench = values.filter(v => v.startsWith(side + '|') && v.endsWith('|bench'));
  check(pitch.length >= 10 && bench.length >= 2, `painel de trocas aberto (${pitch.length} em campo, ${bench.length} no banco)`);
  const pick = v => page.evaluate(v => document.querySelector(`[data-action="live-pick"][data-value="${v}"]`)?.click(), v);
  for (const k of [0, 1]) { await pick(pitch[pitch.length - 1 - k]); await page.waitForTimeout(250); await pick(bench[k]); await page.waitForTimeout(400); }
  const staged = await page.locator('.bf-staged').first().innerText().catch(() => '');
  check(/2 trocas preparadas/.test(staged), 'duas trocas preparadas na barra: "' + staged.split('\n')[0] + '"');
  await shot('2-trocas-preparadas');
  const head = (await page.locator('.bf-bench-head').allInnerTexts()).find(x => /parada/.test(x)) || '';
  check(/paradas?/.test(head), 'banco mostra trocas e paradas restantes: "' + head.replace(/\s+/g, ' ') + '"');
  await page.evaluate(() => document.querySelector('[data-action="live-subs-send"]')?.click());
  await page.waitForTimeout(1500);
  check(!(await page.locator('.bf-staged').count()), 'barra some depois de confirmar');
  check(toasts.some(x => /trocas confirmadas|entram juntas|2 trocas/i.test(x)), 'aviso da confirmação: "' + (toasts.at(-1) || '-') + '"');
  await shot('3-confirmadas');
  await page.evaluate(() => document.querySelector('[data-action="live-back"]')?.click());
  // Intervalo: a janela abre; Pronto encerra na hora (B está fora, então só A conta).
  let brkAt = null, readyAt = null, secondAt = null;
  for (const t0 = Date.now(); Date.now() - t0 < 90000; await sleep(300)) {
    const s = (await summary()).live;
    if (!s) break;
    if (s.brk && !brkAt) { brkAt = Date.now(); await page.waitForTimeout(1500); await shot('4a-intervalo-chegou'); console.log('  botões de voltar no intervalo:', JSON.stringify(await page.locator('[data-action="live-back"]').allInnerTexts())); }
    // No intervalo a janela de trocas abre sozinha; o botão de voltar é o Pronto.
    if (brkAt && !readyAt && /Pronto/.test(await page.locator('[data-action="live-back"]').first().innerText().catch(() => ''))) {
      await shot('4-intervalo');
      await page.evaluate(() => document.querySelector('[data-action="live-back"]')?.click()); readyAt = Date.now();
    }
    if (readyAt && !s.brk) { secondAt = Date.now(); break; }
  }
  check(!!brkAt, 'intervalo chegou');
  check(!!readyAt, 'botão Pronto do intervalo apareceu e foi tocado');
  check(secondAt && secondAt - readyAt < 4000, 'segundo tempo começou logo depois do Pronto (' + (secondAt ? ((secondAt - readyAt) / 1000).toFixed(1) + ' s' : 'não começou') + ')');
  // Fim da rodada.
  let last = null;
  for (const t0 = Date.now(); Date.now() - t0 < 120000; await sleep(1000)) { const s = await summary(); if (!s.live && s.lastRound?.decisions) { last = s.lastRound; break; } }
  check(!!last, 'rodada terminou e o servidor registrou as decisões');
  const subs = (last?.decisions || []).filter(d => d.change?.sub && d.by === 0);
  const ticks = [...new Set(subs.map(d => d.tick))];
  check(subs.length === 2 && ticks.length === 1, `as 2 trocas do treinador entraram juntas (${subs.length} trocas, minutos ${ticks.map(t => Math.ceil(t / 60)).join(', ')})`);
  await page.waitForTimeout(4000);
  await closeModals();
  await shot('5-depois-da-rodada');
  const sync = toasts.filter(x => /diferente|Atualize o jogo/.test(x));
  check(!sync.length, 'aparelho e servidor terminaram a rodada iguais (sem recarregar o estado)');
} catch (error) {
  fails.push('roteiro: ' + error.message.split('\n')[0]); console.log('  ✗ roteiro: ' + error.message.split('\n')[0]); await shot('falha-roteiro');
}
check(!errors.length, 'sem erros de JavaScript' + (errors.length ? ': ' + errors.slice(0, 3).join(' · ') : ''));
fs.writeFileSync(path.join(outDir, 'relatorio.json'), JSON.stringify({ fails, notes, toasts, errors }, null, 2));
console.log('\nAvisos da tela:\n  ' + toasts.join('\n  '));
console.log(`\n${fails.length ? 'FALHAS: ' + fails.length : 'Tudo certo'} · capturas em ${path.relative(root, outDir)}`);
await browser.close(); await server.close?.();
process.exit(fails.length ? 1 : 0);
