#!/usr/bin/env node
// Auditoria visual permanente do BRASFC Online (só o modo online; a carreira local não entra aqui).
//
//   npm run audit:online            matriz completa (19 tamanhos) + dados extremos
//   npm run audit:online -- --quick 5 tamanhos representativos + dados extremos
//
// Sobe o servidor de verdade localmente (Miniflare, server/test/helpers.mjs), cria contas e uma liga real,
// joga uma rodada e abre cada tela online do dist/BRASFC-V2.html em cada tamanho. Em cada tela verifica:
//   • rolagem lateral da página • texto ou botão fora da tela • texto cortado (reticências, overflow escondido,
//     line-clamp) • letra menor que 10px • erros de JavaScript.  Também conta (aviso) alvos de toque < 44px
//     no celular e letras entre 10 e 11px.
// Depois testa interações (navegação, folha "Mais", abas da Equipe, menu recolhível, mercado, venda imediata).
// Sai com código 1 se houver qualquer falha. Capturas e relatório em out/auditoria-online/.
// Pré-requisitos: `node tools/build.mjs` (o npm script já roda) e `cd server && npm ci` (Miniflare).
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { startServer } from './server.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const PROD = 'https://brasfc-world.andre-marciliodev-939.workers.dev';
const args = new Set(process.argv.slice(2));
const quick = args.has('--quick') || process.env.AUDIT_QUICK === '1';

const phone = (w, h) => ({ viewport: { width: w, height: h }, isMobile: true, hasTouch: true });
const MATRIX = {
  'cel-320x568': phone(320, 568), 'cel-360x640': phone(360, 640), 'cel-375x667': phone(375, 667), 'cel-390x844': phone(390, 844), 'cel-412x915': phone(412, 915), 'cel-430x932': phone(430, 932),
  'deitado-568x320': phone(568, 320), 'deitado-667x375': phone(667, 375), 'deitado-844x390': phone(844, 390), 'deitado-932x430': phone(932, 430),
  'tablet-768x1024': phone(768, 1024), 'tablet-820x1180': phone(820, 1180), 'tablet-1024x768': phone(1024, 768), 'tablet-1180x820': phone(1180, 820),
  'pc-1280x720': { viewport: { width: 1280, height: 720 } }, 'pc-1366x768': { viewport: { width: 1366, height: 768 } }, 'pc-1440x900': { viewport: { width: 1440, height: 900 } },
  'pc-1920x1080': { viewport: { width: 1920, height: 1080 } }, 'pc-2560x1440': { viewport: { width: 2560, height: 1440 } },
};
const QUICK = ['cel-320x568', 'cel-390x844', 'deitado-844x390', 'tablet-768x1024', 'pc-1440x900'];
const only = process.env.AUDIT_DEVICES?.split(',').filter(Boolean);
const devices = only || (quick ? QUICK : Object.keys(MATRIX));
const extremeDevices = only || QUICK;
const VIEWS = ['overview', 'squad', 'lineup', 'agenda', 'tables', 'teams', 'market', 'training', 'base', 'finances', 'ranking', 'history', 'stadium'];

const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
const outDir = path.join(root, 'out/auditoria-online', stamp);
fs.mkdirSync(outDir, { recursive: true });

// Dados extremos: nomes enormes, valores gigantes e negativos, injetados no estado que o navegador recebe
// (o servidor guarda o estado real; só a tela vê a versão extrema).
const LONG_CLUB = ['Grêmio Esportivo Recreativo União dos Trabalhadores do Capibaribe', 'Associação Desportiva Recreativa e Cultural Vale do Jequitinhonha', 'Sociedade Esportiva Imperatriz dos Campos Gerais do Sul'];
const LONG_PLAYER = ['Maximiliano Alexandre de Albuquerque Figueiredo Júnior', 'Bartholomeu Constantino Wenceslau Vasconcellos', 'Jean-Christophe Oluwaseun Abernathy-Kowalczyk'];
function extreme(state, coachIndex) {
  const mine = state.coaches?.[coachIndex]?.clubId, club = state.clubs?.[mine];
  if (!club) return state;
  const rivals = Object.values(state.clubs).filter(c => c.id !== mine && c.country === club.country && c.division === club.division && !c.guest).slice(0, 2);
  club.name = LONG_CLUB[0]; club.budget = 9876543210;
  rivals.forEach((c, i) => { c.name = LONG_CLUB[i + 1]; c.budget = i ? -123456789 : c.budget; });
  club.players.slice(0, 3).forEach((p, i) => { p.name = LONG_PLAYER[i]; p.salary = 98765432; });
  // Estados que a rodada sorteada nem sempre produz: suspenso, lesionado e pendurado (com nome longo).
  const [banned, injured, booked] = club.players.slice(3, 6);
  if (banned) { banned.ban = 2; banned.name = 'Valdemar Aparecido dos Santos Nogueira'; }
  if (injured) { injured.injury = 12; injured.name = 'Cristiano Henrique Bittencourt Lacerda'; }
  if (booked) booked.yellows = 2;
  if (state.coaches[coachIndex]) state.coaches[coachIndex].name = 'Treinador Com Um Nome Extremamente Comprido da Silva';
  return state;
}

// Medidas dentro da página (mesmas regras para todas as telas).
function inspect() {
  const W = innerWidth, H = innerHeight, mob = !!document.documentElement.dataset.mob || matchMedia('(pointer: coarse)').matches;
  const vis = e => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none' && r.bottom > 0 && r.top < H; };
  const hidden = e => e.closest('.sr-only, [aria-hidden="true"], .crest') || (() => { const s = getComputedStyle(e); return s.position === 'absolute' && parseFloat(s.width) <= 1; })();
  const scroller = e => { for (let n = e.parentElement; n && n !== document.body; n = n.parentElement) { const s = getComputedStyle(n); if (s.overflowX === 'auto' || s.overflowX === 'scroll') return true; } return false; };
  const ownText = e => [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim());
  const name = e => ((e.parentElement?.closest('[class]')?.className?.toString().split(' ')[0]) || '') + '>' + e.tagName.toLowerCase() + (e.className?.toString() ? '.' + e.className.toString().split(' ')[0] : '') + ' "' + (e.textContent || e.value || '').trim().slice(0, 28) + '"';
  const all = [...document.querySelectorAll('#app *, .modal-back *')];
  const offscreen = all.filter(e => vis(e) && !hidden(e) && (ownText(e) || e.matches('button, a, input, select, textarea')) && getComputedStyle(e).position !== 'fixed' && !scroller(e) && (() => { const r = e.getBoundingClientRect(); return r.right > W + 1 || r.left < -1; })()).map(name);
  const truncated = all.filter(e => {
    if (!vis(e) || hidden(e) || !ownText(e)) return false;
    const s = getComputedStyle(e);
    if (s.overflowX === 'auto' || s.overflowX === 'scroll') return false;
    const cutX = (s.textOverflow === 'ellipsis' || s.overflowX === 'hidden' || s.overflowX === 'clip') && e.scrollWidth > e.clientWidth + 1;
    const cutY = s.webkitLineClamp && s.webkitLineClamp !== 'none' && e.scrollHeight > e.clientHeight + 1;
    return cutX || cutY;
  }).map(name);
  const small = mob ? all.filter(e => e.matches('button, a[href], [data-action], select, input:not([type=hidden])') && vis(e) && !hidden(e)).filter(e => { const r = e.getBoundingClientRect(); return r.height < 44 || r.width < 44; }).map(e => name(e) + ' ' + Math.round(e.getBoundingClientRect().width) + 'x' + Math.round(e.getBoundingClientRect().height)) : [];
  // Letra miúda: abaixo de 11px é aviso; abaixo de 10px é falha. Tamanho 0 (rótulo trocado por ícone ou divisória) não é texto exibido.
  const tiny = all.filter(e => vis(e) && !hidden(e) && ownText(e) && (fs => fs > 0 && fs < 11)(parseFloat(getComputedStyle(e).fontSize))).map(e => name(e) + ' ' + parseFloat(getComputedStyle(e).fontSize).toFixed(1) + 'px');
  return { docOver: document.documentElement.scrollWidth - W, offscreen: [...new Set(offscreen)], truncated: [...new Set(truncated)], small: [...new Set(small)], tiny: [...new Set(tiny)] };
}

const results = { started: new Date().toISOString(), devices: {}, interactions: {}, failures: 0, warnings: 0 };

async function main() {
  const html = path.join(root, 'dist/BRASFC-V2.html');
  if (!fs.existsSync(html)) throw Error('dist/BRASFC-V2.html não existe: rode node tools/build.mjs');
  const version = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')).version;
  const server = await startServer(Number(process.env.AUDIT_PORT || 8799));
  const API = server.url;
  let ip = 0;
  const call = async (method, url, body, token) => {
    const res = await fetch(API + url, { method, headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': '10.77.' + (ip++ % 250) + '.9', ...(token ? { Authorization: 'Bearer ' + token } : {}) }, body: body ? JSON.stringify(body) : undefined });
    return { status: res.status, data: await res.json().catch(() => ({})) };
  };
  // Liga real: dois treinadores, clubes escolhidos, uma rodada jogada (resultados, súmula e histórico existem).
  const t = Date.now().toString(36);
  const A = (await call('POST', '/v1/auth/register', { username: 'audita' + t, displayName: 'André Silva', password: 'Escudos#2026x', device: { platform: 'web', name: 'PC' } })).data;
  const B = (await call('POST', '/v1/auth/register', { username: 'auditb' + t, displayName: 'Bruno', password: 'Escudos#2026x', device: { platform: 'web', name: 'PC' } })).data;
  const made = (await call('POST', '/v1/careers', { name: 'Liga da Auditoria', countries: ['BRA'], mode: 'classico', maxCoaches: 4, coachName: 'André' }, A.accessToken)).data;
  await call('POST', '/v1/careers/join', { code: made.inviteCode, coachName: 'Bruno' }, B.accessToken);
  const clubs = (await call('GET', `/v1/careers/${made.id}/clubs?country=BRA`, null, A.accessToken)).data.clubs;
  await call('PUT', `/v1/careers/${made.id}/club`, { clubId: clubs[0].id }, A.accessToken);
  await call('PUT', `/v1/careers/${made.id}/club`, { clubId: clubs[1].id }, B.accessToken);
  await call('POST', `/v1/careers/${made.id}/start`, null, A.accessToken);
  for (const who of [A, B]) await call('POST', `/v1/careers/${made.id}/ready`, { ready: true }, who.accessToken);
  for (const t0 = Date.now(); Date.now() - t0 < 120000;) {
    const s = (await call('GET', `/v1/careers/${made.id}/summary`, null, A.accessToken)).data;
    if (s.version > 2 && !s.live?.active && s.coaches?.every(c => !c.ready)) break;
    await new Promise(r => setTimeout(r, 1000));
  }
  console.log('liga pronta com uma rodada jogada');

  const browser = await chromium.launch({ args: ['--disable-web-security', '--no-proxy-server'] });
  const session = { accessToken: A.accessToken, refreshToken: A.refreshToken, accountId: A.accountId, expiresAt: Date.now() + 3e6 };
  const runs = [...devices.map(d => [d, false]), ...extremeDevices.map(d => [d, true])];
  for (const [device, isExtreme] of runs) {
    const label = (isExtreme ? 'extremo-' : '') + device;
    const dir = path.join(outDir, label); fs.mkdirSync(dir, { recursive: true });
    const report = results.devices[label] = { screens: {}, errors: [] };
    const ctx = await browser.newContext({ ...MATRIX[device], deviceScaleFactor: 1, bypassCSP: true });
    await ctx.route(PROD + '/**', async route => {
      const req = route.request();
      try {
        const headers = { ...req.headers() }; delete headers.host;
        const res = await fetch(req.url().replace(PROD, API), { method: req.method(), headers, body: ['GET', 'HEAD'].includes(req.method()) ? undefined : req.postDataBuffer() });
        const out = Object.fromEntries(res.headers); delete out['content-encoding']; delete out['content-length'];
        let body = Buffer.from(await res.arrayBuffer());
        if (isExtreme && /\/state(\?|$)/.test(req.url()) && res.ok) body = zlib.gzipSync(JSON.stringify(extreme(JSON.parse(zlib.gunzipSync(body)), Number(res.headers.get('x-coach-index') || 0))));
        await route.fulfill({ status: res.status, headers: out, body });
      } catch { await route.abort(); }
    });
    const page = await ctx.newPage();
    page.on('pageerror', e => report.errors.push(e.message));
    await page.addInitScript(([session, version, prod, api]) => {
      const Native = window.WebSocket;
      window.WebSocket = function (url, protocols) { return new Native(String(url).replace(prod.replace('https', 'wss'), api.replace('http', 'ws')), protocols); };
      window.WebSocket.prototype = Native.prototype; Object.assign(window.WebSocket, { CONNECTING: 0, OPEN: 1, CLOSING: 2, CLOSED: 3 });
      localStorage.setItem('brasfc-online:sessao', JSON.stringify(session));
      for (const [k, v] of [['brasfc-v2:ng-tour-visto', '1'], ['brasfc-v2:nextgen-etapas-vistas', '15'], ['brasfc-v2:versao-aberta', version], ['brasfc-v2:novidades-vistas', version], ['brasfc-v2:tela-escolhida', 'auto']]) localStorage.setItem(k, v);
    }, [session, version, PROD, API]);
    const measure = async (screen, required = true) => {
      await page.waitForTimeout(500);
      const m = await page.evaluate(inspect);
      const fails = [];
      if (m.docOver > 0) fails.push('rolagem lateral de ' + m.docOver + 'px');
      if (m.offscreen.length) fails.push('fora da tela: ' + m.offscreen.slice(0, 4).join(' · '));
      if (m.truncated.length) fails.push('texto cortado: ' + m.truncated.slice(0, 4).join(' · '));
      const unreadable = m.tiny.filter(t => parseFloat(t.split(' ').at(-1)) < 10);
      if (unreadable.length) fails.push('letra menor que 10px: ' + unreadable.slice(0, 4).join(' · '));
      report.screens[screen] = { ok: !fails.length, fails, smallTargets: m.small.length, smallSample: m.small.slice(0, 80), tinyText: m.tiny.length, tinySample: m.tiny.slice(0, 80), required };
      results.failures += fails.length; results.warnings += (m.small.length ? 1 : 0) + (m.tiny.length ? 1 : 0);
      await page.screenshot({ path: path.join(dir, screen + '.png') });
    };
    const goView = async view => { await page.evaluate(v => { const b = document.createElement('button'); b.dataset.action = 'view'; b.dataset.value = v; b.hidden = true; document.querySelector('.world-game')?.appendChild(b); b.click(); b.remove(); }, view); await page.waitForTimeout(350); };
    const closeModals = async () => { for (let i = 0; i < 4 && await page.locator('.modal-back').count(); i++) { const ok = page.locator('.modal button:has-text("Aceitar a meta"), .modal [data-action="close-modal"], .modal button:has-text("OK"), .modal button:has-text("Fechar")'); if (await ok.count()) await ok.first().click(); else await page.keyboard.press('Escape'); await page.waitForTimeout(400); } };
    try {
      await page.goto('file://' + html);
      await page.waitForSelector('[data-action="online"]', { timeout: 20000 }); await page.waitForTimeout(600);
      await page.locator('[data-action="online"]').first().click();
      await page.waitForSelector('.og-shell', { timeout: 30000 }); await page.waitForTimeout(1000);
      await measure('central-online');
      await page.locator(`[data-action="online-oc-play"][data-value="${made.id}"]`).first().click();
      await page.waitForSelector('.world-game', { timeout: 30000 }); await page.waitForTimeout(1500);
      await closeModals();
      for (const view of VIEWS) {
        await goView(view); await measure(view);
        if (view === 'market') {
          await page.evaluate(() => document.querySelector('[data-action="mk-stage"][data-value="list"]')?.click()); await page.waitForTimeout(600); await measure('mercado-lista');
          await page.evaluate(() => document.querySelector('.og-mkr')?.click()); await page.waitForTimeout(600); await measure('mercado-ficha'); await closeModals();
        }
        if (view === 'squad') {
          // Linha com etiqueta de situação (suspenso, lesionado) visível na tela.
          if (await page.evaluate(() => { const chip = document.querySelector('.squad-table .chip.out'); chip?.scrollIntoView({ block: 'center' }); return !!chip; })) await measure('elenco-situacao', false);
          await page.locator('.squad-table tbody tr[data-action="pick"], .squad-table tbody [data-action="pick"]').nth(8).click().catch(() => {}); await page.waitForTimeout(500);
          if (await page.locator('.modal').count()) await measure('elenco-ficha', false);
          const sell = page.locator('[data-action="sell"]:visible');
          if (await sell.count()) { await sell.first().click(); await page.waitForTimeout(500); await measure('venda-imediata', false); }
          await closeModals();
        }
        if (view === 'agenda' && await page.locator('.og-match-hit').count()) { await page.locator('.og-match-hit').first().click(); await page.waitForTimeout(700); await measure('sumula', false); await goView('agenda'); }
      }
      if (await page.locator('[data-action="og-more"]').count()) { await page.locator('[data-action="og-more"]').first().click(); await page.waitForTimeout(500); await measure('folha-mais'); await closeModals(); }
      if (!isExtreme) {
        results.interactions[label] = await interactions(page, goView, closeModals);
        // Tela de entrada (sem sessão): a sessão volta no próximo tamanho, que abre um contexto novo.
        await page.evaluate(() => { localStorage.removeItem('brasfc-online:sessao'); });
        await ctx.clearCookies(); await page.addInitScript(() => localStorage.removeItem('brasfc-online:sessao'));
        await page.reload(); await page.waitForSelector('[data-action="online"]'); await page.locator('[data-action="online"]').first().click();
        await page.waitForSelector('[data-action="online-login"]', { timeout: 20000 }); await measure('entrar');
      }
    } catch (error) { report.errors.push('roteiro: ' + error.message.split('\n').filter(Boolean).slice(0, 3).join(' / ')); await page.screenshot({ path: path.join(dir, 'falha-roteiro.png') }).catch(() => {}); }
    report.jsErrors = report.errors.length; results.failures += report.errors.length;
    const bad = Object.entries(report.screens).filter(([, s]) => !s.ok).length;
    console.log(label.padEnd(26), 'telas', Object.keys(report.screens).length, 'falhas', bad, 'erros JS', report.errors.length);
    await ctx.close();
  }
  await browser.close();
  await server.close().catch(() => {});
  results.finished = new Date().toISOString();
  for (const r of Object.values(results.interactions)) results.failures += r.filter(x => !x.ok).length;
  fs.writeFileSync(path.join(outDir, 'resultado.json'), JSON.stringify(results, null, 1));
  fs.writeFileSync(path.join(outDir, 'RELATORIO.md'), reportMarkdown());
  console.log('\nRelatório:', path.relative(root, path.join(outDir, 'RELATORIO.md')), '· falhas', results.failures, '· avisos', results.warnings);
  process.exit(results.failures ? 1 : 0);
}

// Interações: cada destino do menu abre a tela certa; folha "Mais", abas da Equipe e menu recolhível funcionam.
async function interactions(page, goView, closeModals) {
  const checks = [];
  const check = (name, ok, detail = '') => checks.push({ name, ok: !!ok, detail });
  const mob = await page.evaluate(() => document.documentElement.dataset.mob || '');
  await goView('overview');
  if (mob) {
    const targets = await page.$$eval('.og-nav-bar [data-action="view"]', els => els.map(e => e.dataset.value));
    for (const value of targets) {
      await page.locator(`.og-nav-bar [data-action="view"][data-value="${value}"]`).click(); await page.waitForTimeout(400);
      check('barra: ' + value, await page.locator(`.og-nav-bar [data-value="${value}"][aria-current="page"]`).count());
    }
    await page.locator('.og-nav-bar [data-action="og-more"]').click(); await page.waitForTimeout(400);
    check('folha Mais abre', await page.locator('.modal.og-sheet').count());
    await page.locator('.og-more-tile[data-value="finances"]').click(); await page.waitForTimeout(500);
    check('folha Mais leva a Finanças e fecha', !(await page.locator('.modal.og-sheet').count()) && await page.locator('.og-nav-bar [data-action="og-more"][aria-current="page"]').count() === 1 && await page.locator('.world-game [class*="fin-"]').count() > 0);
    await goView('squad');
    await page.locator('.og-subnav [data-value="lineup"]').click(); await page.waitForTimeout(500);
    check('abas da Equipe: Escalação', await page.locator('.og-subnav [data-value="lineup"][aria-current="page"]').count() && await page.locator('.pitch').count());
  } else {
    const targets = await page.$$eval('.og-nav-side nav [data-action="view"]', els => els.map(e => e.dataset.value));
    for (const value of targets) {
      await page.locator(`.og-nav-side nav [data-action="view"][data-value="${value}"]`).click(); await page.waitForTimeout(350);
      check('menu: ' + value, await page.locator(`.og-nav-side nav [data-value="${value}"][aria-current="page"]`).count());
    }
    await goView('overview');
    const slimButton = page.locator('.og-nav-side [data-action="og-nav-slim"]');
    if (!(await slimButton.count())) { check('botão de recolher o menu existe', false, await page.evaluate(() => document.querySelector('.world-game')?.className + ' / ' + (document.querySelector('.og-nav')?.className || 'sem .og-nav') + ' / mob=' + (document.documentElement.dataset.mob || ''))); return checks; }
    await slimButton.click(); await page.waitForTimeout(400);
    const slimWidth = await page.locator('.og-nav-side').evaluate(e => e.getBoundingClientRect().width);
    check('menu recolhe', slimWidth <= 80, Math.round(slimWidth) + 'px');
    await page.reload(); await page.waitForSelector('[data-action="online"]'); await page.locator('[data-action="online"]').first().click();
    await page.waitForSelector('.og-shell'); await page.locator('[data-action="online-oc-play"]').first().click(); await page.waitForSelector('.world-game'); await page.waitForTimeout(1200); await closeModals();
    check('menu recolhido continua após recarregar', await page.locator('.og-nav-side.slim').count());
    await page.locator('.og-nav-side [data-action="og-nav-slim"]').click(); await page.waitForTimeout(300);
  }
  await goView('market');
  await page.evaluate(() => document.querySelector('[data-action="mk-stage"][data-value="list"]')?.click()); await page.waitForTimeout(600);
  const cards = await page.locator('.og-mkr').count();
  check('mercado lista jogadores', cards > 0, cards + ' linhas');
  return checks;
}

function reportMarkdown() {
  const labels = Object.keys(results.devices);
  const screens = [...new Set(labels.flatMap(l => Object.keys(results.devices[l].screens)))];
  const cell = (l, s) => { const x = results.devices[l].screens[s]; return !x ? '—' : !x.ok ? '✖' : (x.smallTargets || x.tinyText) ? '✔*' : '✔'; };
  const lines = ['# Auditoria visual do BRASFC Online', '', 'Gerado por `npm run audit:online` em ' + results.finished + '.', '',
    '**Falhas: ' + results.failures + '** · avisos: ' + results.warnings + ' · tamanhos: ' + labels.length + ' · telas por tamanho: até ' + screens.length + '.', '',
    'Falha = rolagem lateral, texto/botão fora da tela, texto cortado, letra menor que 10px, erro de JavaScript ou interação que não funcionou. ',
    '`✔*` = passou, com aviso (alvo de toque < 44px ou letra < 11px no celular; detalhes em resultado.json). `—` = tela não existe nesse tamanho.', '',
    '## Matriz de cobertura', '', '| Tela | ' + labels.join(' | ') + ' |', '|---|' + labels.map(() => ':-:').join('|') + '|',
    ...screens.map(s => '| ' + s + ' | ' + labels.map(l => cell(l, s)).join(' | ') + ' |'), '', '## Falhas', ''];
  let any = false;
  for (const l of labels) {
    const d = results.devices[l];
    for (const [s, x] of Object.entries(d.screens)) for (const f of x.fails) { any = true; lines.push('- **' + l + ' / ' + s + '**: ' + f); }
    for (const e of d.errors) { any = true; lines.push('- **' + l + '**: erro de JavaScript: ' + e); }
  }
  for (const [l, checks] of Object.entries(results.interactions)) for (const c of checks) if (!c.ok) { any = true; lines.push('- **' + l + '**: interação falhou: ' + c.name + (c.detail ? ' (' + c.detail + ')' : '')); }
  if (!any) lines.push('Nenhuma.');
  lines.push('', '## Interações', '');
  for (const [l, checks] of Object.entries(results.interactions)) lines.push('- ' + l + ': ' + checks.filter(c => c.ok).length + '/' + checks.length + ' ok');
  return lines.join('\n') + '\n';
}

main().catch(error => { console.error(error); process.exit(1); });
