// BRASFC V2 · Movimento do modo online.
// Só age dentro da carreira online (html.online-career). O modo offline e o menu não passam por aqui.
// Níveis: Desativado, Reduzido, Equilibrado, Ultra Motion X e Automático (padrão). O Automático mede os quadros
// uma vez por sessão e não troca de nível depois; com "reduzir movimento" no sistema ele fica em Reduzido.
(function () {
  'use strict';
  const KEY = 'brasfc-v2:movimento-online';
  const HAPTIC = 'brasfc-v2:tatil';
  const AUTO = 'brasfc-v2:movimento-online-auto';
  const LEVELS = [['auto', 'Automático'], ['off', 'Desativado'], ['reduced', 'Reduzido'], ['balanced', 'Equilibrado'], ['ultra', 'Ultra Motion X']];
  const root = document.documentElement;
  const store = {
    get(key) { try { return localStorage.getItem(key); } catch { return null; } },
    set(key, value) { try { localStorage.setItem(key, value); } catch { /* sem armazenamento */ } }
  };
  const systemReduced = () => !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const pref = () => { const value = store.get(KEY); return LEVELS.some(([id]) => id === value) ? value : 'auto'; };
  let measured = null, measuring = false;
  try { measured = sessionStorage.getItem(AUTO); } catch { /* sem sessão */ }

  // Automático: 90 quadros, percentil 90 do intervalo. Medido uma vez por sessão e guardado (não oscila).
  function measure() {
    if (measured || measuring || typeof requestAnimationFrame !== 'function') return;
    measuring = true;
    const gaps = []; let last = 0;
    const step = now => {
      if (last) gaps.push(now - last);
      last = now;
      if (gaps.length < 90 && !document.hidden) { requestAnimationFrame(step); return; }
      measuring = false;
      if (gaps.length < 30) return; // aba escondida no meio: mede de novo na próxima vez
      gaps.sort((a, b) => a - b);
      const p90 = gaps[Math.floor(gaps.length * .9)];
      const cores = navigator.hardwareConcurrency || 4, memory = navigator.deviceMemory || 4;
      measured = p90 <= 18.5 && cores >= 4 && memory >= 3 ? 'ultra' : p90 <= 28 ? 'balanced' : 'reduced';
      try { sessionStorage.setItem(AUTO, measured); } catch { /* sem sessão */ }
      apply();
    };
    requestAnimationFrame(step);
  }
  function level() {
    const chosen = pref();
    if (chosen !== 'auto') return chosen;
    if (systemReduced() || root.dataset.calm === '1') return 'reduced';
    return measured || 'balanced';
  }
  function apply() { root.dataset.om = level(); }
  // Tipos de movimento por nível: o que cada um permite.
  const ALLOW = {
    off: {},
    reduced: { fade: 1 },
    balanced: { fade: 1, move: 1, flip: 1, count: 1, nav: 1 },
    ultra: { fade: 1, move: 1, flip: 1, count: 1, nav: 1, fx: 1 }
  };
  const allow = kind => !!ALLOW[level()]?.[kind];
  const isOnline = () => root.classList.contains('online-career');

  const hapticOn = () => store.get(HAPTIC) !== '0';
  function buzz(ms = 8) { if (!hapticOn() || level() === 'off') return; try { navigator.vibrate?.(ms); } catch { /* sem vibração */ } }

  /* ---------- toque: resposta imediata, sem comando duplicado ---------- */
  // Botões que mandam comando ao servidor não aceitam um segundo toque em 450 ms (duplo toque sem querer).
  const COMMANDS = new Set(['advance', 'oc-play-now', 'next-season', 'bid', 'offer', 'buy', 'sell', 'accept-offer', 'reject-offer', 'loan', 'train', 'build', 'sponsor', 'auto-lineup']);
  const lastTap = new WeakMap();
  let lastPoint = null;
  function onPointerDown(event) {
    if (!isOnline()) return;
    lastPoint = { x: event.clientX, y: event.clientY, t: performance.now() };
    const target = event.target.closest?.('button, [data-action], .og-chip, select');
    if (!target || target.disabled) return;
    if (event.pointerType !== 'mouse') buzz(target.classList.contains('primary') ? 12 : 6);
  }
  function onClick(event) {
    if (!isOnline()) return;
    const target = event.target.closest?.('[data-action]');
    if (!target) return;
    const action = target.dataset.action;
    if (!COMMANDS.has(action)) return;
    const now = performance.now(), before = lastTap.get(target) || 0;
    if (now - before < 450) { event.stopImmediatePropagation(); event.preventDefault(); return; }
    lastTap.set(target, now);
    target.classList.add('om-sending');
    setTimeout(() => target.classList.remove('om-sending'), 4000); // sem resposta: o botão volta a aceitar toque
  }

  /* ---------- antes e depois do redesenho ---------- */
  let snap = null, lastKey = '', lastNav = -1;
  const navIndex = app => { const items = [...app.querySelectorAll('.world-game-nav nav button')]; return items.findIndex(b => b.getAttribute('aria-current') === 'page'); };
  const rowKey = row => (row.querySelector('td:nth-child(2) .club-label, td:nth-child(2) b, td:nth-child(2)')?.textContent || '').trim();
  // Valores de dinheiro e números que sobem e descem com contagem curta (o servidor manda o valor final).
  const COUNTERS = '.world-game-club small, .og-money, .fin-big, .og-kpi b, [data-om-count]';
  const parseNumber = text => {
    const match = /(-?\d{1,3}(?:\.\d{3})*(?:,\d+)?|-?\d+(?:,\d+)?)/.exec(text);
    if (!match) return null;
    return { value: Number(match[1].replace(/\./g, '').replace(',', '.')), match: match[1], index: match.index, decimals: (match[1].split(',')[1] || '').length };
  };
  // Memória do que o jogador já viu (posição na tabela, valores): a rodada costuma acontecer em outra tela
  // (partida ao vivo), então a comparação é com a última vez que a tabela/valor apareceu, não com o quadro anterior.
  const seenRows = new Map(), seenCounters = new Map();
  function before(app) {
    snap = isOnline() && app ? { nav: navIndex(app) } : null;
  }
  function after(app, ctx) {
    apply();
    if (!isOnline() || !app) { lastKey = ''; return; }
    measure();
    const key = ctx.route + '|' + ctx.view + '|' + (ctx.tab || '');
    const changedScreen = key !== lastKey;
    const nav = navIndex(app);
    lastKey = key;
    placeIndicator(app, snap && snap.nav >= 0 && nav !== snap.nav);
    if (changedScreen) { enterScreen(app, nav, lastNav); lastNav = nav; }
    flipRows(app, changedScreen);
    countUp(app, key);
    clearSending(app);
    snap = null;
  }
  // Indicador da aba atual que desliza entre as abas do menu online.
  function placeIndicator(app, slide) {
    const bar = app.querySelector('.world-game-nav nav');
    const current = bar?.querySelector('[aria-current="page"]');
    if (!bar) return;
    let mark = bar.querySelector('.om-nav-mark');
    if (!mark) { mark = document.createElement('i'); mark.className = 'om-nav-mark'; mark.setAttribute('aria-hidden', 'true'); bar.prepend(mark); }
    if (!current) { mark.style.opacity = '0'; return; }
    const horizontal = bar.scrollWidth > bar.clientWidth + 1 || getComputedStyle(bar).flexDirection === 'row';
    const set = () => {
      mark.style.opacity = '1';
      mark.style.width = current.offsetWidth + 'px';
      mark.style.height = current.offsetHeight + 'px';
      mark.style.transform = 'translate(' + current.offsetLeft + 'px,' + current.offsetTop + 'px)';
    };
    if (slide && allow('nav') && lastMark) {
      mark.style.transition = 'none';
      mark.style.width = lastMark.w + 'px'; mark.style.height = lastMark.h + 'px';
      mark.style.transform = 'translate(' + lastMark.x + 'px,' + lastMark.y + 'px)';
      mark.getBoundingClientRect();
      mark.style.transition = '';
      requestAnimationFrame(set);
    } else { mark.style.transition = 'none'; set(); mark.getBoundingClientRect(); mark.style.transition = ''; }
    lastMark = { x: current.offsetLeft, y: current.offsetTop, w: current.offsetWidth, h: current.offsetHeight, horizontal };
  }
  let lastMark = null;
  // Troca de tela: entra pelo lado da aba escolhida (direita se a aba fica depois, esquerda se fica antes).
  function enterScreen(app, nav, previous) {
    const board = app.querySelector('.board');
    if (!board || !allow('fade')) return;
    const dir = previous < 0 || nav < 0 || nav === previous ? 0 : nav > previous ? 1 : -1;
    board.classList.remove('om-enter', 'om-enter-l', 'om-enter-r');
    board.getBoundingClientRect();
    board.classList.add(allow('move') && dir ? (dir > 0 ? 'om-enter-r' : 'om-enter-l') : 'om-enter');
    setTimeout(() => board.classList.remove('om-enter', 'om-enter-l', 'om-enter-r'), 360);
  }
  // Tabela: as linhas deslizam da posição que o jogador viu por último até a nova e mostram se subiram ou caíram.
  function flipRows(app, entering) {
    for (const body of app.querySelectorAll('.standings tbody')) {
      const rows = [...body.children], names = rows.map(rowKey);
      if (!names.length || names.some(n => !n)) continue;
      const table = names.slice().sort().join('|');
      const old = seenRows.get(table);
      seenRows.set(table, new Map(names.map((n, i) => [n, i])));
      if (!old || !allow('fade')) continue;
      const height = rows[0].getBoundingClientRect().height || 40;
      rows.forEach((row, pos) => {
        const was = old.get(names[pos]);
        if (was == null || was === pos) return;
        row.classList.add(pos < was ? 'om-up' : 'om-down');
        setTimeout(() => row.classList.remove('om-up', 'om-down'), 1600);
        if (!allow('flip') || typeof row.animate !== 'function') return;
        const dy = (was - pos) * height;
        row.animate([{ transform: 'translateY(' + dy + 'px)' }, { transform: 'none' }], { duration: Math.min(400, 250 + Math.abs(dy) / 4), delay: entering ? 180 : 0, fill: 'backwards', easing: 'cubic-bezier(.2,.8,.2,1)' });
      });
    }
  }
  // Números: contam do valor visto por último até o oficial em até 600 ms.
  function countUp(app, screen) {
    app.querySelectorAll(COUNTERS).forEach((node, i) => {
      const id = (node.closest('.world-game-header') ? 'header' : screen) + '|' + node.className + '#' + i;
      const text = node.textContent, was = seenCounters.get(id);
      seenCounters.set(id, text);
      if (was == null || was === text || !allow('count')) return;
      const from = parseNumber(was), to = parseNumber(text);
      if (!from || !to || from.value === to.value) return;
      const head = text.slice(0, to.index), tail = text.slice(to.index + to.match.length);
      const format = v => v.toLocaleString('pt-BR', { minimumFractionDigits: to.decimals, maximumFractionDigits: to.decimals });
      const start = performance.now(), span = 600;
      node.classList.add(to.value > from.value ? 'om-gain' : 'om-loss');
      const tick = now => {
        if (!node.isConnected) return;
        const k = Math.min(1, (now - start) / span), e = 1 - Math.pow(1 - k, 3);
        node.textContent = k >= 1 ? text : head + format(from.value + (to.value - from.value) * e) + tail;
        if (k < 1) requestAnimationFrame(tick); else setTimeout(() => node.classList.remove('om-gain', 'om-loss'), 500);
      };
      requestAnimationFrame(tick);
    });
  }
  function clearSending(app) { app.querySelectorAll('.om-sending').forEach(node => node.classList.remove('om-sending')); }

  /* ---------- janelas ---------- */
  // A janela cresce a partir do ponto tocado (até 600 ms depois do toque); no celular em pé sobe de baixo.
  function modalOrigin(modal) {
    if (!modal || !isOnline()) return;
    if (lastPoint && performance.now() - lastPoint.t < 600) {
      const r = modal.getBoundingClientRect();
      modal.style.transformOrigin = Math.round(lastPoint.x - r.left) + 'px ' + Math.round(lastPoint.y - r.top) + 'px';
    }
  }

  /* ---------- efeitos de futebol com dados reais ---------- */
  // Chamados pelo jogo quando o servidor confirma o fato (contratação, venda, título, obra).
  function celebrate(kind, anchor, umx) {
    if (!isOnline() || !allow('fade')) return;
    const node = typeof anchor === 'string' ? document.querySelector(anchor) : anchor;
    if (node) { node.classList.remove('om-pop'); node.getBoundingClientRect(); node.classList.add('om-pop'); setTimeout(() => node.classList.remove('om-pop'), 700); }
    if (!allow('fx') || !umx?.effects?.burst || !node) return;
    const r = node.getBoundingClientRect();
    const colors = { title: '#ffd34d', signing: '#c5fb79', sale: '#7cc8ff', work: '#c5fb79' };
    try { umx.effects.burst({ x: r.left + r.width / 2, y: r.top + r.height / 2, count: kind === 'title' ? 60 : 26, speed: kind === 'title' ? 340 : 240, life: kind === 'title' ? 1.2 : .8, color: colors[kind] || '#c5fb79' }); } catch { /* sem efeito */ }
    buzz(kind === 'title' ? 30 : 14);
  }

  /* ---------- opções ---------- */
  function optionsHtml() {
    const chosen = pref(), now = level();
    const auto = chosen === 'auto' ? ' · agora: ' + (LEVELS.find(([id]) => id === now)?.[1] || '') : '';
    return '<section class="om-options" aria-label="Movimento do modo online"><h3>Movimento no online</h3>' +
      '<div class="om-levels" role="radiogroup">' + LEVELS.map(([id, label]) => '<button type="button" role="radio" aria-checked="' + (id === chosen) + '" data-om-set="' + id + '">' + label + '</button>').join('') + '</div>' +
      '<p class="hint">' + (systemReduced() ? 'O sistema pede menos movimento: o Automático fica em Reduzido.' : 'O Automático mede o aparelho uma vez ao abrir e não fica trocando.') + auto + '</p>' +
      '<label class="om-haptic"><input type="checkbox" data-om-haptic' + (hapticOn() ? ' checked' : '') + '> Vibração ao tocar (celular)</label></section>';
  }
  function onOptionClick(event) {
    const set = event.target.closest?.('[data-om-set]');
    if (set) {
      store.set(KEY, set.dataset.omSet); apply();
      const box = set.closest('.om-options');
      if (box) box.outerHTML = optionsHtml();
      return;
    }
    const haptic = event.target.closest?.('[data-om-haptic]');
    if (haptic) { store.set(HAPTIC, haptic.checked ? '1' : '0'); if (haptic.checked) buzz(14); }
  }

  document.addEventListener('pointerdown', onPointerDown, { capture: true, passive: true });
  document.addEventListener('click', onClick, true);
  document.addEventListener('click', onOptionClick);
  window.matchMedia?.('(prefers-reduced-motion: reduce)').addEventListener?.('change', apply);
  apply();

  globalThis.BrasfcOnlineMotion = { level, pref, allow, apply, before, after, modalOrigin, celebrate, optionsHtml, buzz, isOnline, LEVELS };
})();
