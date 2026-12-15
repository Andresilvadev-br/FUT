// BRASFC V2 · site. Tudo funciona sem este script; ele só acrescenta menu no celular, botão certo para cada
// aparelho, versão e downloads ao vivo, novidades e as entradas suaves das seções.
document.documentElement.classList.add('js');
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');

// Barra fixa ganha fundo ao rolar; no celular, o menu abre e fecha.
function setupNav() {
  const nav = document.querySelector('[data-nav]');
  const toggle = nav.querySelector('[data-nav-toggle]');
  const menu = document.getElementById('menu');
  const onScroll = () => nav.classList.toggle('scrolled', scrollY > 8);
  addEventListener('scroll', onScroll, { passive: true });
  onScroll();
  const close = () => {
    menu.classList.remove('open');
    toggle.setAttribute('aria-expanded', 'false');
    toggle.setAttribute('aria-label', 'Abrir menu');
    toggle.querySelector('use').setAttribute('href', '#i-menu');
  };
  toggle.addEventListener('click', () => {
    const open = !menu.classList.contains('open');
    if (!open) return close();
    menu.classList.add('open');
    toggle.setAttribute('aria-expanded', 'true');
    toggle.setAttribute('aria-label', 'Fechar menu');
    toggle.querySelector('use').setAttribute('href', '#i-close');
  });
  menu.addEventListener('click', event => { if (event.target.closest('a')) close(); });
  addEventListener('keydown', event => { if (event.key === 'Escape') close(); });
}

// No celular o botão principal leva ao que funciona ali: APK no Android, navegador no iPhone.
function setupPlatform() {
  const ua = navigator.userAgent;
  const ios = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const android = /Android/i.test(ua);
  if (!ios && !android) return;
  document.documentElement.dataset.platform = ios ? 'ios' : 'android';
  document.querySelectorAll('[data-platform-cta]').forEach(link => {
    const short = link.hasAttribute('data-short');
    link.href = ios ? 'jogar/' : '/download/BRASFC-V2.apk';
    link.querySelector('span').textContent = short ? (ios ? 'Jogar grátis' : 'Baixar APK') : (ios ? 'Jogar no iPhone' : 'Baixar para Android');
    link.querySelector('use')?.setAttribute('href', ios ? '#i-phone' : '#i-android');
  });
}

function setupReveal() {
  const items = [...document.querySelectorAll('.reveal')];
  if (!('IntersectionObserver' in window) || reduceMotion.matches) {
    items.forEach(item => item.classList.add('in'));
    return;
  }
  const observer = new IntersectionObserver(entries => {
    entries.filter(entry => entry.isIntersecting).forEach((entry, index) => {
      observer.unobserve(entry.target);
      entry.target.style.transitionDelay = Math.min(index * 70, 210) + 'ms';
      entry.target.classList.add('in');
    });
  }, { threshold: .12, rootMargin: '0px 0px -40px 0px' });
  items.forEach(item => observer.observe(item));
}

// Vídeo do topo: toca só visível, respeita "reduzir movimento" e tem botão de pausa.
function setupVideo() {
  const videos = [...document.querySelectorAll('[data-ambient]')];
  const toggles = [...document.querySelectorAll('[data-media-toggle]')];
  const inView = new Set();
  let manual = null;
  function update() {
    const allowed = manual ?? !reduceMotion.matches;
    toggles.forEach(button => {
      const label = allowed ? 'Pausar vídeo' : 'Reproduzir vídeo';
      button.setAttribute('aria-label', label);
      button.title = label;
      button.querySelector('use').setAttribute('href', allowed ? '#i-pause' : '#i-play');
    });
    videos.forEach(video => {
      if (allowed && !document.hidden && inView.has(video)) video.play().catch(() => {});
      else if (!video.paused) video.pause();
    });
  }
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => entry.isIntersecting ? inView.add(entry.target) : inView.delete(entry.target));
      update();
    }, { threshold: .25 });
    videos.forEach(video => observer.observe(video));
  } else videos.forEach(video => inView.add(video));
  toggles.forEach(button => {
    button.hidden = false;
    button.addEventListener('click', () => { manual = !(manual ?? !reduceMotion.matches); update(); });
  });
  reduceMotion.addEventListener('change', () => { manual = null; update(); });
  document.addEventListener('visibilitychange', update);
  update();
}

const dateFormat = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
const esc = text => String(text).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

// Novidades das últimas versões (site/novidades.json, gerado de src/changelog.js).
async function showNews() {
  try {
    const response = await fetch('novidades.json', { cache: 'no-cache' });
    if (!response.ok) return;
    const list = await response.json();
    if (!Array.isArray(list) || !list.length) return;
    const latest = list[0];
    const pill = document.querySelector('[data-latest-title]');
    if (pill) pill.textContent = 'Versão ' + latest.version + ': ' + latest.title;
    document.querySelector('[data-news]').innerHTML = list.slice(0, 3).map(entry =>
      '<article class="news-card reveal in"><div class="news-top"><span class="news-version">v' + esc(entry.version) + '</span><time datetime="' + esc(entry.date) + '">' +
      esc(dateFormat.format(new Date(entry.date + 'T12:00:00Z'))) + '</time></div><h3>' + esc(entry.title) + '</h3><p>' + esc(entry.summary) + '</p></article>').join('');
  } catch {
    // Sem a lista, a seção mantém o link para todas as versões.
  }
}

async function showLatestVersion() {
  try {
    const response = await fetch('https://api.github.com/repos/Andresilvadev-br/FUT/releases/latest', { headers: { Accept: 'application/vnd.github+json' } });
    if (!response.ok) return;
    const release = await response.json();
    if (!release.tag_name) return;
    const setup = release.assets?.find(asset => asset.name === 'BRASFC-V2-Setup.exe');
    const parts = ['Versão ' + release.tag_name.replace(/^v/, ''), 'Windows · Android · Navegador'];
    if (setup) parts.push(new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 }).format(setup.size / 1048576) + ' MB');
    document.querySelectorAll('[data-release]').forEach(element => { element.textContent = parts.join(' · '); });
  } catch {
    // Os links de download funcionam pelo endereço do próprio site.
  }
}

// Total de downloads no GitHub (via /api/downloads do site), com contagem animada.
function setupDownloadCount() {
  const number = document.querySelector('[data-download-count]');
  const label = document.querySelector('[data-download-label]');
  const format = new Intl.NumberFormat('pt-BR');
  const key = 'brasfc-site:downloads-v1';
  let shown = null;
  function show(snapshot, animate) {
    if (!Number.isSafeInteger(snapshot?.total) || snapshot.total <= 0 || snapshot.total === shown) return false;
    const from = shown ?? 0;
    shown = snapshot.total;
    label.textContent = 'downloads no GitHub';
    if (!animate || reduceMotion.matches) { number.textContent = format.format(shown); return true; }
    const start = performance.now(), duration = 1200;
    const step = now => {
      const t = Math.min(1, (now - start) / duration), eased = 1 - Math.pow(1 - t, 3);
      number.textContent = format.format(Math.round(from + (shown - from) * eased));
      if (t < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
    return true;
  }
  try { show(JSON.parse(localStorage.getItem(key)), false); } catch { /* sem armazenamento */ }
  fetch('/api/downloads').then(response => response.ok ? response.json() : null).then(snapshot => {
    if (snapshot && show(snapshot, true)) try { localStorage.setItem(key, JSON.stringify(snapshot)); } catch { /* ok */ }
  }).catch(() => {});
}

setupNav();
setupPlatform();
setupReveal();
setupVideo();
showNews();
showLatestVersion();
setupDownloadCount();
document.querySelectorAll('[data-year]').forEach(element => { element.textContent = new Date().getFullYear(); });
