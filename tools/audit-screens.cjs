'use strict';
/* Fase 06 · auditoria visual de todas as telas, totalmente offline.
   Uso: node tools/audit-screens.cjs [--sizes 1024x600,1366x768,1920x1080,3840x2160] [--shots pasta] [--theme claro|escuro]
   Percorre menu, criação de carreira, seletor de clubes, saves, patches, todas as abas da carreira, modais,
   configurações gráficas e uma rodada ao vivo (campo, substituições e intervalo). Para cada tela confere
   estouro horizontal, texto cortado em botões, alvos de clique pequenos e erros de página.
   Em tamanhos de celular (menor lado < 600 px) a página abre com toque e também lista, como aviso, alvos de toque
   menores que 44 px e letras menores que 11 px. */
const { resolve, join } = require('node:path');
const { pathToFileURL } = require('node:url');
const { mkdirSync, writeFileSync } = require('node:fs');
const { chromium } = require('playwright');

const arg = (name, fallback) => { const i = process.argv.indexOf('--' + name); return i < 0 ? fallback : process.argv[i + 1]; };
const SIZES = arg('sizes', '1024x600,1366x768,1920x1080,3840x2160').split(',').map(size => size.split('x').map(Number));
const SHOTS = arg('shots', ''), THEME = arg('theme', '');
const URL = pathToFileURL(resolve(arg('html', resolve(__dirname, '../dist/BRASFC-V2.html')))).href;
const VERSION = require('../package.json').version;

// Inspeção feita dentro da página: só o que o jogador vê.
function inspect() {
  const doc = document.documentElement;
  const visible = el => { const r = el.getBoundingClientRect(); const s = getComputedStyle(el); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none'; };
  const issues = [], small = [], touch = matchMedia('(pointer: coarse)').matches;
  if (doc.scrollWidth > innerWidth + 1) issues.push('rolagem horizontal da página: ' + doc.scrollWidth + 'px');
  for (const el of document.querySelectorAll('button, .button, .tool, .chip')) {
    if (!visible(el)) continue;
    if (el.scrollWidth > el.clientWidth + 2 && getComputedStyle(el).overflow !== 'visible') issues.push('texto cortado: "' + el.textContent.trim().slice(0, 40) + '"');
    const r = el.getBoundingClientRect();
    if (touch && (r.height < 44 || r.width < 44) && r.top < innerHeight && r.bottom > 0 && !el.closest('.pitch, .bf-pitch, .upx, .mm-pitch')) small.push((el.getAttribute('aria-label') || el.textContent.trim()).slice(0, 30) + ' ' + Math.round(r.width) + 'x' + Math.round(r.height));
    if (r.height < 22 && r.width < 22 && !el.closest('.pitch, .bf-pitch')) issues.push('alvo pequeno: "' + (el.getAttribute('aria-label') || el.textContent.trim()).slice(0, 30) + '" ' + Math.round(r.width) + 'x' + Math.round(r.height));
    if (r.right > innerWidth + 1) issues.push('fora da tela: "' + el.textContent.trim().slice(0, 30) + '"');
  }
  // Conteúdo que sai do próprio contêiner na horizontal (barra de rolagem lateral ou corte).
  for (const el of document.querySelectorAll('.tools, .board, .board > *, .modal, .gs, .live, .dialog-page, .lineup-side, .bf-lineup > *')) {
    if (visible(el) && el.scrollWidth > el.clientWidth + 2) issues.push('estouro lateral em .' + [...el.classList].join('.') + ': ' + (el.scrollWidth - el.clientWidth) + 'px');
  }
  for (const el of document.querySelectorAll('.modal, .gs, .live')) if (visible(el) && el.getBoundingClientRect().bottom > innerHeight + 1) issues.push('janela passa da altura: .' + el.classList[0]);
  for (const el of document.querySelectorAll('img')) if (visible(el) && el.complete && !el.naturalWidth) issues.push('imagem quebrada: ' + (el.alt || el.src.slice(0, 40)));
  const sizes = [...document.querySelectorAll('td, th, p, li, small, span, b')].filter(visible).map(el => parseFloat(getComputedStyle(el).fontSize));
  const tiny = touch ? [...document.querySelectorAll('#app *, #live *, .modal-back *, .mob-more *')].filter(el => visible(el) && [...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()) && (fs => fs > 0 && fs < 11)(parseFloat(getComputedStyle(el).fontSize)) && !el.closest('.pitch, .bf-pitch, .upx, .mm-pitch, .crest, [aria-hidden="true"]')).map(el => (el.className?.toString().split(' ')[0] || el.tagName.toLowerCase()) + ' "' + el.textContent.trim().slice(0, 20) + '" ' + parseFloat(getComputedStyle(el).fontSize).toFixed(1)) : [];
  return { issues: [...new Set(issues)].slice(0, 12), small: [...new Set(small)], tiny: [...new Set(tiny)], minFont: sizes.length ? Math.min(...sizes) : 0, title: document.querySelector('h1, h2')?.textContent.trim().slice(0, 40) || '' };
}

async function auditSize(browser, W, H, report) {
  // Celular (menor lado abaixo de 600 px): toque de verdade, como no aparelho (o jogo trava em pé e usa o layout próprio).
  const phone = Math.min(W, H) < 600;
  const context = await browser.newContext({ viewport: { width: W, height: H }, reducedMotion: 'reduce', deviceScaleFactor: 1, isMobile: phone, hasTouch: phone });
  const remote = [], errors = [];
  await context.route('**/*', route => { const url = route.request().url(); if (/^(file|data|blob):/.test(url)) return route.continue(); remote.push(url); return route.abort(); });
  await context.setOffline(true);
  await context.addInitScript(([version, theme]) => {
    localStorage.setItem('brasfc-v2:novidades-vistas', version);
    for (const [k, v] of [['brasfc-v2:ng-tour-visto', '1'], ['brasfc-v2:nextgen-etapas-vistas', '15'], ['brasfc-v2:versao-aberta', version], ['brasfc-v2:tela-escolhida', 'auto']]) localStorage.setItem(k, v);
    localStorage.setItem('brasfc-v2:ct-animacao', 'off');
    localStorage.setItem('brasfc-v2:graficos', JSON.stringify({ profile: 'economico', particles: 0, effects: 0, intensity: .6, sound: false, opening: false, fps: 60, volume: 0 }));
    if (theme) localStorage.setItem('brasfc-v2:tema', theme);
  }, [VERSION, THEME]);
  const page = await context.newPage();
  page.on('pageerror', error => errors.push(error.message));
  page.on('dialog', dialog => dialog.accept());
  const dir = SHOTS ? join(SHOTS, W + 'x' + H) : '';
  if (dir) mkdirSync(dir, { recursive: true });
  const act = (action, value) => '[data-action="' + action + '"]' + (value === undefined ? '' : '[data-value="' + value + '"]');
  // Celular: as abas menos usadas ficam no painel "Mais" (cópias dos botões da barra, dentro de .mob-more).
  const more = async selector => {
    if (await page.locator(selector + ':visible').count()) return selector;
    const el = page.locator(selector).first(), button = page.locator('[data-mobile="more"]');
    if (!(await el.count()) || await el.isVisible() || !(await button.count()) || !(await button.isVisible())) return selector;
    await button.click(); await page.waitForTimeout(80);
    return await page.locator('.mob-more ' + selector).count() ? '.mob-more ' + selector : selector;
  };
  const click = async (selector, timeout = 15000) => { const sel = await more(selector), shown = page.locator(sel + ':visible'); await (await shown.count() ? shown : page.locator(sel)).first().click({ timeout }); await page.waitForTimeout(60); };
  const tryClick = async selector => { const el = page.locator(await more(selector)).first(); if (await el.count() && await el.isVisible()) { await el.click().catch(() => {}); await page.waitForTimeout(60); return true; } await page.locator('.mob-more-x').click().catch(() => {}); return false; };
  let n = 0;
  const screen = async name => {
    await page.waitForTimeout(80);
    const data = await page.evaluate(inspect);
    const id = String(++n).padStart(2, '0') + '-' + name;
    if (dir) await page.screenshot({ path: join(dir, id + '.png') });
    report.screens.push({ size: W + 'x' + H, screen: id, ...data });
  };
  const closeModals = async () => {
    for (let i = 0; i < 12; i++) {
      if (await tryClick('.cine-settings .gs-x')) { await page.waitForTimeout(400); continue; }
      if (await tryClick('.modal-back button:text-matches("^(Depois|Começar|OK|Entendi|Fechar|Continuar)$")')) continue;
      if (await tryClick('.modal-back [data-action="close-modal"]')) continue;
      break;
    }
  };

  await page.goto(URL);
  await page.waitForSelector(act('new'));
  await screen('menu-principal');
  await click(act('route', 'saves')); await screen('saves-vazio');
  await click(act('route', 'home'));
  await click(act('route', 'packs')); await screen('patches');
  await click(act('route', 'home'));
  await click(act('new')); await screen('criacao-carreira');
  await page.locator('[data-input="coach-name"]').first().fill('Ana Treinadora');
  await click(act('pick-open', 0)); await screen('selecao-pais-clube');
  await click(act('pick-club', 1)); await screen('selecao-clube-marcado');
  await click(act('pick-confirm'));
  // No celular a carreira local tem um treinador só (sem o botão de adicionar).
  if (await tryClick(act('add-coach'))) { await screen('criacao-dois-treinadores'); await click(act('remove-coach', 1)); }
  await click(act('start'));
  await page.waitForSelector(act('advance'), { timeout: 120000 });
  await page.waitForTimeout(300);
  await screen('primeiro-modal');
  await closeModals();
  await click(act('view', 'squad')); await screen('elenco');
  await tryClick('[data-action="pick"]'); await screen('elenco-jogador-marcado');
  if (await page.locator('.modal-back').count()) await closeModals();
  if (await tryClick(act('player-modal'))) { await screen('ficha-jogador'); await closeModals(); }
  await click(act('view', 'lineup')); await screen('escalacao-campo');
  if (await tryClick(act('advanced-tactics'))) { await screen('tatica-avancada'); await closeModals(); }
  await click(act('view', 'agenda')); await screen('agenda-calendario');
  await click(act('view', 'tables')); await screen('competicoes-classificacao');
  if (await tryClick(act('leaders'))) await screen('estatisticas-artilheiros');
  await click(act('view', 'teams')); await screen('times');
  await click(act('view', 'market')); await screen('mercado');
  await tryClick('.market [data-action="pick"], [data-action="pick"]'); await screen('mercado-jogador');
  if (await page.locator('.modal-back').count()) await closeModals();
  await click(act('view', 'training')); await screen('treinamento');
  for (const tab of ['calendario', 'comissao', 'mercado', 'medico']) { await click(act('ct-tab', tab)); await screen('ct-' + tab); }
  await click(act('view', 'base')); await screen('base-juniores');
  for (const tab of ['peneira', 'emprestimos']) { await tryClick(act('base-tab', tab)); await screen('base-' + tab); }
  await click(act('view', 'finances')); await screen('financas-resumo');
  for (const tab of ['estadio', 'patrocinio', 'emprestimos', 'contratos']) { await tryClick(act('finance-tab', tab)); await screen('financas-' + tab); }
  await click(act('view', 'history')); await screen('historico');
  await click(act('options')); await screen('opcoes');
  await click(act('graphics')); await screen('configuracoes-graficos');
  await closeModals();
  await page.waitForSelector('.cine-settings', { state: 'detached', timeout: 5000 }).catch(() => {});
  await click(act('view', 'squad'));

  // Rodada ao vivo: campo, substituições, intervalo e fim.
  await click(act('advance'));
  const live = await page.waitForSelector('#live .live, .modal-back', { timeout: 60000 }).catch(() => null);
  if (live && await page.locator('#live .live').count()) {
    await page.waitForTimeout(600); await screen('partida-ao-vivo');
    if (await tryClick(act('live-subs'))) { await screen('substituicoes'); await tryClick(act('live-back')); }
    await tryClick(act('live-speed', 8));
    for (let guard = 0, half = false; guard < 600; guard++) {
      if (await page.locator(act('live-close')).count()) { await screen('partida-encerrada'); await click(act('live-close')); break; }
      if (await page.locator(act('live-next')).count()) { if (!half) { half = true; await screen('intervalo'); } await click(act('live-next')); continue; }
      if (await page.locator('.bf-subs, .modal-back').count() && !(await page.locator('#live .live').count())) await closeModals();
      if (await page.locator(act('live-back')).count() && await page.locator('.bf-subs, .live.subs-mode').count()) { if (!half) { half = true; await screen('intervalo'); } await click(act('live-back')); continue; }
      await page.waitForTimeout(150);
    }
    await page.waitForTimeout(300); await screen('pos-rodada');
    await closeModals();
  } else await screen('rodada-sem-jogo');
  await click(act('view', 'tables')); await screen('classificacao-pos-rodada');
  await click(act('menu')).catch(() => {});
  await page.waitForTimeout(200);
  if (await page.locator(act('route', 'saves')).count()) { await click(act('route', 'saves')); await screen('saves-com-carreira'); }
  report.remote += remote.length; report.errors.push(...errors.map(e => W + 'x' + H + ': ' + e));
  await context.close();
}

(async () => {
  const browser = await chromium.launch();
  const report = { screens: [], remote: 0, errors: [] };
  for (const [W, H] of SIZES) { console.error('· ' + W + 'x' + H); await auditSize(browser, W, H, report); }
  await browser.close();
  const issues = report.screens.filter(s => s.issues.length);
  for (const s of issues) console.log(s.size, s.screen, '\n   ' + s.issues.join('\n   '));
  const touchy = report.screens.filter(s => s.small?.length || s.tiny?.length);
  for (const s of touchy) console.log('aviso', s.size, s.screen, (s.small.length ? '\n   toque <44px: ' + s.small.slice(0, 8).join(' · ') : '') + (s.tiny.length ? '\n   letra <11px: ' + s.tiny.slice(0, 8).join(' · ') : ''));
  console.log(JSON.stringify({ screens: report.screens.length, withIssues: issues.length, minFont: Math.min(...report.screens.map(s => s.minFont || 99)), remote: report.remote, errors: report.errors }));
  if (SHOTS) writeFileSync(join(SHOTS, 'report-' + SIZES.map(s => s.join('x')).join('_') + '.json'), JSON.stringify(report, null, 1));
  process.exit(report.errors.length || report.remote ? 1 : 0);
})().catch(error => { console.error(error); process.exit(1); });
