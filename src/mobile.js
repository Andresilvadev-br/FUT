/* BRASFC V2 · celular (navegador, PWA e app Android).
 * Decide o layout pelo tamanho real da tela:
 *   data-mob="port"  celular (sempre em pé) e tablet em pé (largura até 900 px): barra embaixo e uma coluna só;
 *   sem data-mob     computador e tablet deitado: o layout de sempre.
 * Celular joga só em pé: a rotação fica travada no app Android e, no navegador, quando o sistema deixa
 * (tela cheia ou app instalado). Onde não dá para travar, o celular deitado mostra um aviso para voltar a ficar em pé.
 * No tablet continua valendo a preferência "Tela do tablet" (gira junto, deitada ou em pé).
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
        // Sem a marca de "recém-atualizado": ao reabrir, a comemoração completa (baixando → instalada) toca.
        if (native) native.post('reiniciar'); else location.reload();
      }
      if (what) bar.remove();
    });
    document.body.append(bar);
  }
  function pref() { if (phone()) return 'em-pe'; try { return ['deitada', 'em-pe'].includes(localStorage.getItem(KEY)) ? localStorage.getItem(KEY) : 'auto'; } catch { return 'auto'; } }
  const touch = () => !!window.matchMedia?.('(pointer: coarse)').matches || 'ontouchstart' in window;
  // Celular: o menor lado da tela abaixo de 600 px com tela de toque (o mesmo corte do app Android, 600 dp).
  const phone = () => touch() && Math.min(screen.width || innerWidth, screen.height || innerHeight) < 600;
  // Deitado de verdade (o teclado aberto deixa a área visível mais larga que alta sem o aparelho girar).
  function lying() {
    const type = screen.orientation?.type;
    if (type) return type.startsWith('landscape');
    if (typeof window.orientation === 'number') return Math.abs(window.orientation) === 90;
    return innerWidth > innerHeight;
  }
  const visualViewport = window.visualViewport;
  let current = null;
  function layout() {
    if (phone()) return 'port';
    const w = window.innerWidth, h = window.innerHeight;
    // O teclado pode deixar a área visível mais larga que alta sem o aparelho ter girado.
    if (current && document.activeElement?.matches('input, textarea, select') &&
        screen.width !== screen.height && (w > h) !== (screen.width > screen.height)) return current;
    if (w > h) return h <= 540 ? 'land' : '';
    return w <= 900 ? 'port' : '';
  }
  function syncHeight() {
    const visible = visualViewport && Math.abs(visualViewport.scale - 1) < .01 ? visualViewport.height : window.innerHeight;
    const height = Math.floor(Math.min(window.innerHeight, visible)) + 'px';
    if (root.style.getPropertyValue('--vh') !== height) root.style.setProperty('--vh', height);
  }
  // Aviso de girar: só aparece onde a trava não pegou (navegador fora da tela cheia, iPhone).
  function rotateHint() {
    const on = phone() && lying();
    root.classList.toggle('mob-rotate', on);
    let hint = document.querySelector('.mob-rotate-hint');
    if (on && !hint && document.body) {
      hint = document.createElement('div');
      hint.className = 'mob-rotate-hint';
      hint.setAttribute('role', 'alertdialog');
      hint.setAttribute('aria-label', 'Gire o celular');
      hint.innerHTML = '<div><svg viewBox="0 0 64 64" width="72" height="72" aria-hidden="true"><rect x="20" y="8" width="24" height="44" rx="5" fill="none" stroke="currentColor" stroke-width="3.5"/><circle cx="32" cy="45" r="2.4" fill="currentColor"/><path d="M50 22a20 20 0 0 1 2 18" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/><path d="M48 39l4 2 2-4" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>' +
        '<b>Gire o celular</b><span>O BRASFC no celular é jogado em pé. Volte o aparelho para a posição vertical para continuar — a partida e a carreira seguem de onde estavam.</span></div>';
      document.body.append(hint);
    }
    if (!on) hint?.remove();
  }
  function apply() {
    syncHeight();
    rotateHint();
    const mode = layout();
    if (mode === current) return;
    current = mode;
    if (mode) root.dataset.mob = mode; else delete root.dataset.mob;
    root.classList.remove('drawer-open');
    more(false);
    window.dispatchEvent(new CustomEvent('brasfc-layout', { detail: mode }));
  }
  // Rotação: no app Android a ponte trava; no navegador só funciona em tela cheia ou no app instalado.
  async function lock(value = pref()) {
    if (phone()) value = 'em-pe';
    if (native?.setOrientation) { try { native.setOrientation(value); } catch { /* app antigo */ } return; }
    const orientation = screen.orientation;
    if (!orientation?.lock) return;
    try {
      if (value === 'auto') orientation.unlock?.();
      else await orientation.lock(value === 'deitada' ? 'landscape' : 'portrait');
    } catch { /* o navegador não deixa travar fora da tela cheia */ }
  }
  function setPref(value) {
    if (phone()) { lock('em-pe'); return 'em-pe'; }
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
    if (window.BrasfcMobileHome?.back()) return true;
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
  if (!document.body) document.addEventListener('DOMContentLoaded', rotateHint, { once: true });
  window.addEventListener('resize', apply, { passive: true });
  screen.orientation?.addEventListener?.('change', () => { apply(); lock(); });
  visualViewport?.addEventListener('resize', syncHeight, { passive: true });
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
    const toggle = document.querySelector('[data-mobile="more"]');
    if (!on) {
      sheet?.remove();
      root.classList.remove('more-open');
      toggle?.setAttribute('aria-expanded', 'false');
      if (sheet?.contains(document.activeElement) || sheet && document.activeElement === document.body) toggle?.focus();
      return;
    }
    if (sheet) return;
    const items = [...document.querySelectorAll('.tools .tool-extra')];
    if (!items.length) return;
    const box = document.createElement('div');
    box.className = 'mob-more';
    box.innerHTML = '<div class="mob-more-panel" role="dialog" aria-modal="true" aria-label="Mais telas"><header><b>Mais telas</b><button type="button" class="mob-more-x" aria-label="Fechar">✕</button></header><nav></nav><footer></footer></div>';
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
      if (!pick && event.target !== box && !event.target.closest('.mob-more-x')) return;
      more(false);
      if (!pick) return;
      const { action, value } = pick.dataset;
      const original = document.querySelector('.tools [data-action="' + action + '"]' + (value ? '[data-value="' + value + '"]' : ''));
      original?.click();
    });
    document.body.append(box);
    root.classList.add('more-open');
    toggle?.setAttribute('aria-expanded', 'true');
    box.querySelector('.mob-more-x').focus();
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
  lock();

  return {
    receive, back, pref, setPref, lock, drawer, more, saveFile, fullscreen, canFullscreen, standalone,
    get layout() { return current || ''; },
    get android() { return !!native; },
    get web() { return !!window.BRASFC_WEB; },
    get touch() { return touch(); },
    get phone() { return phone(); },
    nativeVersion: () => { try { return native?.version?.() || ''; } catch { return ''; } }
  };
})();
