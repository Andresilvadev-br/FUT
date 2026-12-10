const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
const finePointer = matchMedia('(hover: hover) and (pointer: fine)');

// This is the same browser bundle vendored in src/vendor. Pages serves only site/.
let motion;
try {
  motion = window.UltraMotionX?.createUltraMotionX({
    accent: '#d3fa70',
    bridge: false,
    intent: false,
    monitor: true,
    profileKey: 'brasfc-site:motion',
  });
} catch {
  // The page and all controls also work without the animation engine.
}

const canAnimate = () => motion && !reduceMotion.matches;
const visible = { y: 0, opacity: 1 };

function enter(element, { offset = 18, delay = 0, scale = 1 } = {}) {
  if (!canAnimate()) return;
  motion.animate(element, { ...visible, scale: 1 }, {
    spring: 'page',
    from: { y: offset, opacity: 0, scale },
    delay,
  });
}

function setupEntrance() {
  if (!motion) return;

  const hero = document.querySelector('.hero');
  const entries = [...hero.querySelectorAll('.hero-entry')];
  const photo = hero.querySelector('.hero-photo');
  if (canAnimate() && scrollY < 24) {
    motion.animate(photo, { scale: 1, opacity: .79 }, {
      from: { scale: 1.07, opacity: .47 },
      spring: { stiffness: 85, damping: 25, mass: 1.2 },
      decorative: true,
    });
    entries.forEach((entry, index) => {
      const frame = entry.classList.contains('hero-visual');
      enter(entry, { offset: frame ? 30 : 20, delay: frame ? 145 : index * 40, scale: frame ? .979 : 1 });
    });

    if (finePointer.matches) {
      const title = hero.querySelector('h1').getBoundingClientRect();
      if (title.top >= 0 && title.bottom <= innerHeight) {
        motion.effects?.converge({
          x: title.right - 24,
          y: title.bottom - 22,
          count: 11,
          color: '#d3fa70',
          radius: 110,
          duration: .7,
        });
      }
    }
  }

  if (!('IntersectionObserver' in window)) return;
  const sections = [...document.querySelectorAll('[data-reveal]')];
  const observer = new IntersectionObserver(entries => {
    entries.filter(entry => entry.isIntersecting).forEach(({ target }, index) => {
      observer.unobserve(target);
      if (canAnimate()) enter(target, { delay: Math.min(index * 45, 135) });
    });
  }, { threshold: .08 });
  sections.forEach(element => observer.observe(element));

  reduceMotion.addEventListener('change', () => {
    if (!reduceMotion.matches) return;
    motion.effects?.clear();
    motion.set(photo, { scale: 1, opacity: .79 });
    [...entries, ...sections].forEach(element => motion.set(element, { ...visible, scale: 1 }));
  });
}

function setupFeatureTabs(syncVideos) {
  const nav = document.querySelector('[data-feature-nav]');
  const indicator = nav.querySelector('.tab-indicator');
  const tabs = [...nav.querySelectorAll('a')];
  const panels = tabs.map(tab => document.querySelector(tab.hash));
  const liquid = motion?.indicator(indicator, { axis: 'x', spring: 'snappy', maxStretch: 12 });
  let active = -1;

  function placeIndicator(instant = false) {
    const tab = tabs[active];
    if (!tab) return;

    const changedRow = indicator.offsetTop !== tab.offsetTop;
    indicator.style.top = `${tab.offsetTop}px`;
    indicator.style.height = `${tab.offsetHeight}px`;
    if (liquid) {
      liquid.moveTo(tab.offsetLeft, tab.offsetWidth, { instant: instant || changedRow || !canAnimate() });
    } else {
      indicator.style.transform = `translateX(${tab.offsetLeft}px)`;
      indicator.style.width = `${tab.offsetWidth}px`;
    }
  }

  function select(index, animate = true) {
    if (active === index) return;

    active = index;
    tabs.forEach((tab, position) => {
      const selected = index === position;
      tab.setAttribute('aria-selected', String(selected));
      tab.tabIndex = selected ? 0 : -1;
      panels[position].hidden = !selected;
    });
    placeIndicator(!animate);
    if (animate) enter(panels[index], { offset: 9, scale: .994 });
    syncVideos();
  }

  nav.setAttribute('role', 'tablist');
  tabs.forEach((tab, index) => {
    const panel = panels[index];
    tab.setAttribute('role', 'tab');
    tab.setAttribute('aria-controls', panel.id);
    panel.setAttribute('role', 'tabpanel');
    panel.setAttribute('aria-labelledby', tab.id);
    panel.tabIndex = 0;
    tab.addEventListener('click', event => {
      event.preventDefault();
      select(index);
    });
    tab.addEventListener('keydown', event => {
      const targets = {
        ArrowLeft: (index + tabs.length - 1) % tabs.length,
        ArrowRight: (index + 1) % tabs.length,
        Home: 0,
        End: tabs.length - 1,
      };
      if (!Object.hasOwn(targets, event.key)) return;
      event.preventDefault();
      select(targets[event.key]);
      tabs[targets[event.key]].focus();
    });
  });

  function selectFromHash() {
    const index = tabs.findIndex(tab => tab.hash === location.hash);
    if (index !== -1) select(index, false);
    else if (active === -1) select(0, false);
  }

  selectFromHash();
  nav.dataset.tabsReady = '';
  window.addEventListener('hashchange', selectFromHash);
  if ('ResizeObserver' in window) {
    const observer = new ResizeObserver(() => placeIndicator(true));
    observer.observe(nav);
    tabs.forEach(tab => observer.observe(tab));
  } else {
    window.addEventListener('resize', () => placeIndicator(true));
  }

  reduceMotion.addEventListener('change', () => {
    placeIndicator(true);
    if (reduceMotion.matches) panels.forEach(panel => motion?.set(panel, { ...visible, scale: 1 }));
  });
}

function setupVideoPlayback() {
  const videos = [...document.querySelectorAll('[data-ambient]')];
  const toggles = [...document.querySelectorAll('[data-media-toggle]')];
  const inView = new Set();
  let manualPlayback = null;

  function update() {
    const allowed = manualPlayback ?? !reduceMotion.matches;
    const label = allowed ? 'Pausar vídeos da página' : 'Reproduzir vídeos da página';
    toggles.forEach(button => {
      button.setAttribute('aria-label', label);
      button.title = label;
      button.querySelector('use').setAttribute('href', allowed ? '#icon-pause' : '#icon-play');
    });

    videos.forEach(video => {
      if (allowed && !document.hidden && inView.has(video) && !video.closest('[hidden]')) {
        if (video.paused) video.play().catch(() => {});
      } else if (!video.paused) {
        video.pause();
      }
    });
  }

  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting && entry.intersectionRatio >= .2) inView.add(entry.target);
        else inView.delete(entry.target);
      });
      update();
    }, { threshold: .2 });
    videos.forEach(video => observer.observe(video));
  } else {
    videos.forEach(video => inView.add(video));
  }

  toggles.forEach(button => {
    button.hidden = false;
    button.addEventListener('click', () => {
      manualPlayback = !(manualPlayback ?? !reduceMotion.matches);
      update();
    });
  });
  reduceMotion.addEventListener('change', () => {
    manualPlayback = null;
    update();
  });
  document.addEventListener('visibilitychange', update);
  update();
  return update;
}

function setupMotionDetails() {
  if (!motion) return;
  const stage = document.querySelector('.hero-visual');
  const broadcast = stage.querySelector('[data-broadcast]');
  const photo = document.querySelector('.hero-photo');
  const tiltUnits = { '--tilt-x': 'deg', '--tilt-y': 'deg' };
  let scrollQueued = false;
  let unbindMagnet;

  function moveStage(x, y) {
    motion.animate(broadcast, { '--tilt-x': x, '--tilt-y': y }, {
      spring: 'gentle',
      units: tiltUnits,
      decorative: true,
    });
  }

  stage.addEventListener('pointermove', event => {
    if (!canAnimate() || !finePointer.matches || event.pointerType !== 'mouse') return;
    const rect = stage.getBoundingClientRect();
    moveStage((.5 - (event.clientY - rect.top) / rect.height) * 5, ((event.clientX - rect.left) / rect.width - .5) * 6);
  }, { passive: true });
  stage.addEventListener('pointerleave', () => {
    if (canAnimate() && finePointer.matches) moveStage(0, 0);
  });

  function updateParallax() {
    if (scrollQueued || !canAnimate() || !finePointer.matches || !motion.budget.allowDecor()) return;
    scrollQueued = true;
    motion.scheduler.write(() => {
      scrollQueued = false;
      motion.set(photo, { y: Math.min(32, Math.max(0, scrollY * .085)) });
    });
  }

  function updateMotionPreference() {
    unbindMagnet?.();
    unbindMagnet = undefined;
    if (canAnimate() && finePointer.matches) {
      unbindMagnet = motion.magnetic({ selector: '[data-lift]', strength: .1, max: 5 }).bind(document);
      updateParallax();
    } else {
      motion.set(broadcast, { '--tilt-x': 0, '--tilt-y': 0 });
      motion.set(photo, { y: 0 });
    }
  }

  window.addEventListener('scroll', updateParallax, { passive: true });
  finePointer.addEventListener('change', updateMotionPreference);
  reduceMotion.addEventListener('change', updateMotionPreference);
  updateMotionPreference();

  document.querySelectorAll('[data-lift]').forEach(button => {
    button.addEventListener('pointerdown', () => {
      if (canAnimate()) motion.animate(button, { scale: .97 }, { spring: 'snappy' });
    });
    function release() {
      if (canAnimate()) motion.animate(button, { scale: 1 }, { spring: 'responsive' });
    }
    for (const event of ['pointerup', 'pointercancel', 'pointerleave', 'blur']) {
      button.addEventListener(event, release);
    }
    reduceMotion.addEventListener('change', () => {
      if (reduceMotion.matches) motion.set(button, { x: 0, y: 0, scale: 1 });
    });
  });

  document.querySelectorAll('.faq details').forEach(details => {
    const answer = details.querySelector('.faq-answer p');
    details.addEventListener('toggle', () => {
      if (details.open) enter(answer, { offset: 7 });
    });
    reduceMotion.addEventListener('change', () => {
      if (reduceMotion.matches) motion.set(answer, visible);
    });
  });
}

async function showLatestVersion() {
  try {
    const response = await fetch('https://api.github.com/repos/Andresilvadev-br/FUT/releases/latest', {
      headers: { Accept: 'application/vnd.github+json' },
    });
    if (!response.ok) return;

    const release = await response.json();
    if (!release.tag_name) return;
    const version = release.tag_name.replace(/^v/, '');
    const setup = release.assets?.find(asset => asset.name === 'BRASFC-V2-Setup.exe');
    const megabytes = setup ? new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 }).format(setup.size / 1048576) : null;
    const metadata = [`Versão ${version}`, 'Windows · Android · Navegador'];
    if (megabytes) metadata.push(`${megabytes} MB`);
    document.querySelectorAll('[data-release]').forEach(element => {
      element.textContent = metadata.join(' · ');
    });
  } catch {
    // Download links already point to the latest release, including if GitHub's API is unavailable.
  }
}

function setupDownloadCount() {
  const counter = document.querySelector('[data-download-count]');
  const number = counter.querySelector('strong');
  const announcement = counter.querySelector('[role="status"]');
  const format = new Intl.NumberFormat('pt-BR');
  const storageKey = 'brasfc-site:downloads-v1';
  const refreshAfter = 300_000;
  const progress = motion?.value(0, { spring: { response: .82, damping: 1 }, rest: .5 });
  const write = value => { number.textContent = format.format(Math.round(value)); };
  progress?.on('change', write);
  let latest;
  let lastFetch = 0;

  function show(snapshot) {
    if (!Number.isSafeInteger(snapshot?.total) || snapshot.total < 0 ||
        !Number.isSafeInteger(snapshot.updatedAt) || snapshot.updatedAt <= 0 ||
        (latest && snapshot.updatedAt < latest.updatedAt)) return false;
    const changed = latest?.total !== snapshot.total;
    latest = snapshot;
    if (!changed) return true;

    counter.hidden = false;
    announcement.textContent = `${format.format(snapshot.total)} downloads no GitHub`;
    if (progress && canAnimate()) {
      write(progress.get());
      progress.set(snapshot.total);
    } else if (progress) progress.jump(snapshot.total);
    else write(snapshot.total);
    return true;
  }

  try { show(JSON.parse(localStorage.getItem(storageKey))); } catch { /* armazenamento indisponível */ }
  reduceMotion.addEventListener('change', () => {
    if (reduceMotion.matches && latest) progress?.jump(latest.total);
  });

  async function refresh() {
    if (document.hidden || Date.now() - lastFetch < refreshAfter) return;
    lastFetch = Date.now();
    try {
      const response = await fetch('/api/downloads');
      if (!response.ok) return;
      const snapshot = await response.json();
      if (show(snapshot)) localStorage.setItem(storageKey, JSON.stringify(snapshot));
    } catch {
      // Preserve the last confirmed total even when this request fails.
    }
  }

  refresh();
  setInterval(refresh, refreshAfter);
  document.addEventListener('visibilitychange', refresh);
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
    link.href = ios ? 'jogar/' : 'https://github.com/Andresilvadev-br/FUT/releases/latest/download/BRASFC-V2.apk';
    link.querySelector('span').textContent = short ? (ios ? 'Jogar grátis' : 'Baixar APK') : (ios ? 'Jogar no iPhone' : 'Baixar para Android');
    link.querySelector('use')?.setAttribute('href', ios ? '#icon-phone' : '#icon-android');
  });
}

setupPlatform();
const syncVideos = setupVideoPlayback();
setupFeatureTabs(syncVideos);
setupEntrance();
setupMotionDetails();
showLatestVersion();
setupDownloadCount();
