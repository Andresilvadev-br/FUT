/* BRASFC V2 · celular (navegador, PWA e app Android).
 * Decide o layout pelo tamanho real da tela:
 *   data-mob="land"  celular deitado (altura até 540 px): barra de navegação na lateral e interface um pouco reduzida;
 *   data-mob="port"  tela em pé (largura até 900 px): barra de navegação embaixo e uma coluna só;
 *   sem data-mob     computador e tablet deitado: o layout de sempre.
 * A preferência "Tela do celular" (automática, deitada ou em pé) trava a rotação no app Android e,
 * no navegador, quando o sistema deixa (tela cheia ou app instalado).
 * No app Android a ponte nativa (BRASFCAndroid) faz o papel do lançador do Windows: o jogo conversa com ela
 * pelo mesmo canal chrome.webview (mensagens "atualizar", "reiniciar"; respostas "atualizacao:..."). */
globalThis.BRASFCMobile = (() => {
  const root = document.documentElement;
  const KEY = 'brasfc-v2:tela';
  const native = window.BRASFCAndroid || null;
  const listeners = new Set();

  // Canal igual ao do WebView2: o código de atualização do jogo funciona sem saber que está no Android.
  if (native && !window.chrome?.webview) {
    window.chrome = window.chrome || {};
    window.chrome.webview = {
      postMessage: message => { try { native.post(String(message)); } catch { /* app antigo */ } },
      addEventListener: (type, fn) => { if (type === 'message') listeners.add(fn); },
      removeEventListener: (type, fn) => listeners.delete(fn)
    };
  }
  // O app Android chama BRASFCMobile.receive('atualizacao:progresso:500') e afins.
  function receive(data) {
    const ready = /^atualizacao:baixada:(\d+\.\d+\.\d+)$/.exec(String(data));
    if (ready) notice(ready[1]);
    for (const fn of listeners) { try { fn({ data: String(data) }); } catch { /* ouvinte com erro */ } }
    window.dispatchEvent(new CustomEvent('brasfc-native', { detail: String(data) }));
  }

  // O app baixou sozinho uma versão nova: um aviso discreto com "Reiniciar agora".
  function notice(version) {
    if (document.querySelector('.mob-update')) return;
    const bar = document.createElement('div');
    bar.className = 'mob-update';
    bar.setAttribute('role', 'status');
    bar.innerHTML = '<span>' + (version ? 'Versão <b>' + version + '</b> pronta.' : 'Versão nova pronta.') + '</span><button type="button" data-mob-update="go">Reiniciar agora</button><button type="button" data-mob-update="later" aria-label="Depois">✕</button>';
    bar.addEventListener('click', event => {
      const what = event.target.closest('[data-mob-update]')?.dataset.mobUpdate;
      if (what === 'go') {
        try { localStorage.setItem('brasfc-v2:recem-atualizado', version); } catch { /* sem armazenamento */ }
        if (native) native.post('reiniciar'); else location.reload();
      }
      if (what) bar.remove();
    });
    document.body.append(bar);
  }
  function pref() { try { return ['deitada', 'em-pe'].includes(localStorage.getItem(KEY)) ? localStorage.getItem(KEY) : 'auto'; } catch { return 'auto'; } }
  const touch = () => !!window.matchMedia?.('(pointer: coarse)').matches || 'ontouchstart' in window;
  function layout() {
    const w = window.innerWidth, h = window.innerHeight;
    if (w > h) return h <= 540 ? 'land' : '';
    return w <= 900 ? 'port' : '';
  }
  let current = null;
  function apply() {
    const mode = layout();
    if (mode !== current) {
      current = mode;
      if (mode) root.dataset.mob = mode; else delete root.dataset.mob;
      if (!mode) { root.classList.remove('drawer-open'); more(false); }
      window.dispatchEvent(new CustomEvent('brasfc-layout', { detail: mode }));
    }
    fit(mode);
    root.style.setProperty('--vh', window.innerHeight + 'px');
  }
  // Escala da tela no celular: o navegador desenha a página um pouco menor (como um zoom de 86%), então cabe
  // mais coisa sem ficar ilegível. É a escala do próprio navegador (meta viewport), não o "zoom" do CSS:
  // toques, arrastar e soltar e posições continuam exatos no Safari e no WebView.
  const viewport = document.querySelector('meta[name="viewport"]');
  const BASE_VIEWPORT = viewport?.getAttribute('content') || 'width=device-width, initial-scale=1, viewport-fit=cover';
  function fit(mode) {
    if (!viewport) return;
    let content = BASE_VIEWPORT;
    if (mode && touch()) {
      const a = screen.width || window.innerWidth, b = screen.height || window.innerHeight;
      const short = Math.min(a, b), long = Math.max(a, b);
      // Em pé: 86% em celular (tablet fica como está). Deitado: pela altura, entre 80% e 100%.
      const scale = mode === 'port' ? (short >= 600 ? 1 : .86) : Math.max(.8, Math.min(1, short / 440));
      if (scale < 1) {
        const s = Math.round(scale * 1000) / 1000;
        content = 'width=' + Math.round((mode === 'port' ? short : long) / s) + ', initial-scale=' + s + ', minimum-scale=' + s + ', maximum-scale=' + s + ', viewport-fit=cover';
      }
    }
    if (viewport.getAttribute('content') !== content) viewport.setAttribute('content', content);
  }
  // Rotação: no app Android a ponte trava; no navegador só funciona em tela cheia ou no app instalado.
  async function lock(value = pref()) {
    if (native?.setOrientation) { try { native.setOrientation(value); } catch { /* app antigo */ } return; }
    const orientation = screen.orientation;
    if (!orientation?.lock) return;
    try {
      if (value === 'auto') orientation.unlock?.();
      else await orientation.lock(value === 'deitada' ? 'landscape' : 'portrait');
    } catch { /* o navegador não deixa travar fora da tela cheia */ }
  }
  function setPref(value) {
    const next = ['deitada', 'em-pe'].includes(value) ? value : 'auto';
    try { localStorage.setItem(KEY, next); } catch { /* sem armazenamento */ }
    lock(next);
    return next;
  }
  const standalone = () => !!window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true;
  const canFullscreen = () => !native && !standalone() && !!document.documentElement.requestFullscreen && touch();
  async function fullscreen() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else { await document.documentElement.requestFullscreen({ navigationUI: 'hide' }); await lock(); }
    } catch { /* o navegador recusou */ }
  }
  function drawer(open) {
    const on = open === undefined ? !root.classList.contains('drawer-open') : !!open;
    root.classList.toggle('drawer-open', on && !!current);
  }
  // Arquivo para o jogador guardar (backup): no Android vai pela ponte, que abre o "Salvar como" do sistema.
  function saveFile(name, text) {
    if (!native?.saveFile) return false;
    try { native.saveFile(name, text); return true; } catch { return false; }
  }

  // Botão Voltar do Android: fecha o que estiver aberto (grade, gaveta, janela). Devolve false se não havia nada.
  function back() {
    if (document.querySelector('.mob-more')) { more(false); return true; }
    if (root.classList.contains('drawer-open')) { drawer(false); return true; }
    const open = document.querySelector('.upd-root, .cine-settings, .modal-back, .gs-back, .bf-subs');
    if (!open) return false;
    const close = open.querySelector('[data-upd="close"], .gs-x, [data-action="close-modal"], [data-action="live-back"]');
    if (close) { close.click(); return true; }
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    return true;
  }

  // Site (brasfc.pages.dev/jogar): o service worker guarda o jogo para abrir sem internet e avisa quando chega versão nova.
  if (window.BRASFC_WEB && 'serviceWorker' in navigator && window.isSecureContext) {
    navigator.serviceWorker.register('sw.js').catch(() => { /* sem modo offline */ });
    const clean = value => String(value || '').replace(/[^0-9.]/g, '');
    let shown = '';
    const offer = version => { if (version && version !== window.BRASFC_VERSION && version !== shown) { shown = version; notice(version); } };
    navigator.serviceWorker.addEventListener('message', event => {
      if (event.data?.type === 'nova-versao' || event.data?.type === 'versao') offer(clean(event.data.version));
    });
    navigator.serviceWorker.ready.then(registration => (navigator.serviceWorker.controller || registration.active)?.postMessage({ type: 'versao' })).catch(() => {});
  }

  apply();
  window.addEventListener('resize', apply, { passive: true });
  window.addEventListener('orientationchange', () => setTimeout(apply, 120));
  if (native) {
    root.classList.add('android-app');
    // Sinal para o teste do APK no emulador (aparece no logcat com a tag BRASFC).
    window.addEventListener('load', () => setTimeout(() => console.info('BRASFC pronto · tela ' + (root.dataset.mob || 'pc') + ' · ' + (document.querySelector('[data-action="new"]') ? 'menu' : 'sem menu') + ' · ' + (typeof native.version === 'function' ? native.version() : '')), 1500));
  }
  if (touch()) root.classList.add('touch');
  // Painel "Mais": as telas menos usadas, em grade grande. Fica fora do #app (que é redesenhado a cada ação)
  // e repassa o toque para o botão original da barra.
  function more(open) {
    const sheet = document.querySelector('.mob-more');
    const on = open === undefined ? !sheet : !!open;
    if (!on) { sheet?.remove(); root.classList.remove('more-open'); return; }
    if (sheet) return;
    const items = [...document.querySelectorAll('.tools .tool-extra')];
    if (!items.length) return;
    const box = document.createElement('div');
    box.className = 'mob-more';
    box.innerHTML = '<div class="mob-more-panel" role="dialog" aria-label="Mais telas"><header><b>Mais telas</b><button type="button" class="mob-more-x" aria-label="Fechar">✕</button></header><nav></nav><footer></footer></div>';
    const grid = box.querySelector('nav'), foot = box.querySelector('footer');
    for (const item of items) {
      const copy = item.cloneNode(true);
      copy.className = 'mob-more-item';
      copy.removeAttribute('data-umx-press');
      const label = copy.querySelector('span[data-short]');
      if (label) label.removeAttribute('data-short');
      // Telas na grade; Opções e Menu principal numa linha à parte, embaixo.
      (copy.dataset.action === 'view' ? grid : foot).append(copy);
    }
    box.addEventListener('click', event => {
      const pick = event.target.closest('.mob-more-item');
      more(false);
      if (!pick) return;
      const { action, value } = pick.dataset;
      const original = document.querySelector('.tools [data-action="' + action + '"]' + (value ? '[data-value="' + value + '"]' : ''));
      original?.click();
    });
    document.body.append(box);
    root.classList.add('more-open');
  }
  document.addEventListener('click', event => {
    if (event.target.closest('[data-mobile="more"]')) { event.stopPropagation(); more(); }
  }, true);
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && document.querySelector('.mob-more')) { event.stopPropagation(); more(false); }
  }, true);
  // Fechar a gaveta do clube ao escolher outra tela ou tocar fora dela.
  document.addEventListener('click', event => {
    if (!root.classList.contains('drawer-open')) return;
    if (event.target.closest('[data-action="drawer"]')) return;
    if (!event.target.closest('.club-panel') || event.target.closest('[data-action="view"], [data-action="route"], [data-action="menu"]')) drawer(false);
  }, true);
  // Tocar duas vezes não dá zoom na página (o jogo já se ajusta à tela).
  let lastTouch = 0;
  document.addEventListener('touchend', event => {
    const now = Date.now();
    if (now - lastTouch < 320 && !event.target.closest('input, textarea, select')) event.preventDefault();
    lastTouch = now;
  }, { passive: false });
  lock();

  return {
    receive, back, pref, setPref, lock, drawer, more, saveFile, fullscreen, canFullscreen, standalone,
    get layout() { return current || ''; },
    get android() { return !!native; },
    get web() { return !!window.BRASFC_WEB; },
    get touch() { return touch(); },
    nativeVersion: () => { try { return native?.version?.() || ''; } catch { return ''; } }
  };
})();
