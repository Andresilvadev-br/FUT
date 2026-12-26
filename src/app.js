'use strict';

(() => {
  const app = document.querySelector('#app');
  const toast = document.querySelector('#toast');
  const starterCatalog = V2.defaultCatalog();
  const locale = new Intl.NumberFormat('pt-BR');
  const decimal = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 });
  const currency = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', minimumFractionDigits: 0, maximumFractionDigits: 0 });
  const key = 'brasfc-v2:';
  const posLetter = { GOL: 'G', DEF: 'D', MEI: 'M', ATA: 'A' };
  // Posição detalhada do motor do BRASFC (ZAG, LD, VOL, PE…); a cor continua pelo setor.
  const posCode = player => player.pos || player.position;
  // Posição de origem (G, L, Z, M, A): elenco e mercado. A escalação segue com as funções táticas.
  const BASE_POS = { GOL: 'G', LD: 'L', LE: 'L', ZAG: 'Z', VOL: 'M', MC: 'M', MEI: 'M', PD: 'A', PE: 'A', ATA: 'A', DEF: 'Z' };
  const BASE_LABEL = { G: 'Goleiro', L: 'Lateral', Z: 'Zagueiro', M: 'Meia', A: 'Atacante' };
  const baseOf = code => BASE_POS[code] || (BASE_LABEL[code] ? code : '');
  const baseCode = player => baseOf(posCode(player)) || baseOf(player.position) || posCode(player);
  const secondaryBases = player => [...new Set((player.secondary || []).map(baseOf).filter(code => code && code !== baseCode(player)))];
  const baseWithSecondary = player => baseCode(player) + (secondaryBases(player).length ? ' / ' + secondaryBases(player).join(' / ') : '');
  const baseRank = player => 'GLZMA'.indexOf(baseCode(player));
  const posOrder = ['GOL', 'LD', 'ZAG', 'LE', 'VOL', 'MC', 'MEI', 'PD', 'PE', 'ATA'];
  const statusOf = player => player.injury > 0 ? { cls: 'out', text: 'Lesionado · ' + player.injury + (player.injury > 1 ? ' rodadas' : ' rodada') } :
    player.ban > 0 ? { cls: 'out', text: 'Suspenso · ' + player.ban + (player.ban > 1 ? ' jogos' : ' jogo') } :
    player.cupBans?.['BRA-2'] > 0 ? { cls: 'out', text: 'Suspenso na Série B' } :
    Object.entries(player.cupBans || {}).some(([, n]) => n > 0) ? { cls: 'out', text: 'Suspenso na copa', cup: true } : null;
  const domesticYellows = player => player.cupYellows?.['BRA-2'] || player.yellows;
  const avgRating = player => player.apps && player.ratingSum ? (player.ratingSum / player.apps).toFixed(1) : '—';
  const posName = { GOL: 'Goleiro', DEF: 'Defensor', MEI: 'Meio-campo', ATA: 'Atacante' };
  const intensityLabel = { Baixa: 'Leve', Normal: 'Normal', Alta: 'Forte' };
  const sideLabel = { D: 'Direito', E: 'Esquerdo', A: 'Ambos' };
  let route = 'home', view = 'squad', draft = null, career = null, saveId = null, imported = null, saves = [];
  let db, toastTimer, importing = false, packProgress = '', pending = false, currentCompetition = '';
  let market = { q: '', pos: '', league: '', club: '', ovr: '', age: '', price: '', trait: '', nat: '', ovrMin: '', ovrMax: '', ageMin: '', ageMax: '', side: '', priceMax: '', salMax: '', trait2: '', star: '', young: '', ending: '', precon: '', fit: '', afford: '', sort: '' };
  let sortKey = 'pos', sortDir = 1, selected = null, browseClub = '', swapPick = '', gridPick = '', presetName = '', modal = null, live = null, ledgerFilter = 'mine', leaderKind = 'goals', financeTab = 'resumo';
  let theme = 'dark';
  try { theme = localStorage.getItem(key + 'theme') === 'light' ? 'light' : 'dark'; } catch { /* preferências indisponíveis */ }

  const esc = value => String(value ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#39;');
  const fmt = value => locale.format(value);
  const money = value => currency.format(value);
  // Salário de jogador e folha aparecem por mês; o jogo paga por rodada (4 rodadas = 1 mês, como a comissão técnica).
  const MONTH = 4;
  const monthly = value => Math.round((Number(value) || 0) * MONTH);
  // Valor por extenso: "1,2 milhão", "850 mil", "12 milhões".
  const words = value => {
    const abs = Math.abs(value), sign = value < 0 ? 'menos ' : '';
    if (abs >= 1e9) return sign + decimal.format(abs / 1e9) + (abs >= 2e9 ? ' bilhões' : ' bilhão');
    if (abs >= 1e6) return sign + decimal.format(abs / 1e6) + (abs >= 2e6 ? ' milhões' : ' milhão');
    if (abs >= 1e3) return sign + decimal.format(abs / 1e3) + ' mil';
    return sign + decimal.format(abs) + ' reais';
  };
  const digits = text => Number(String(text || '').replace(/\D/g, '')) || 0;
  // Valor falado, sem arredondar: "180 mil", "1 milhão e 800 mil", "2 milhões, 350 mil e 500".
  const spoken = value => {
    let rest = Math.max(0, Math.round(Number(value) || 0));
    if (!rest) return 'R$ 0';
    const parts = [];
    for (const [size, one, many] of [[1e9, 'bilhão', 'bilhões'], [1e6, 'milhão', 'milhões'], [1e3, 'mil', 'mil']]) {
      const n = Math.floor(rest / size);
      if (n) { parts.push(grouped.format(n) + ' ' + (n > 1 ? many : one)); rest -= n * size; }
    }
    if (rest) parts.push(grouped.format(rest));
    return 'R$ ' + (parts.length > 1 ? parts.slice(0, -1).join(', ') + ' e ' + parts.at(-1) : parts[0]);
  };
  // Campo de dinheiro: digita só números, aparece "180.000" e embaixo "R$ 180 mil".
  const moneyField = (name, value, attrs = '') => '<input type="text" inputmode="numeric" autocomplete="off" class="money-in" data-input="' + name + '" value="' +
    grouped.format(Math.max(0, Math.round(Number(value) || 0))) + '"' + (attrs ? ' ' + attrs : '') + '><small class="money-say" aria-live="polite">' + (Number(value) > 0 ? spoken(value) : '') + '</small>';
  const moneyOf = name => digits(document.querySelector('[data-input="' + name + '"]')?.value);
  const grouped = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 });
  const short = value => {
    const abs = Math.abs(value), sign = value < 0 ? '-' : '';
    if (abs >= 1e9) return sign + decimal.format(abs / 1e9) + ' bi';
    if (abs >= 1e6) return sign + decimal.format(abs / 1e6) + ' mi';
    if (abs >= 1e3) return sign + fmt(Math.round(abs / 1e3)) + ' mil';
    return sign + fmt(abs);
  };
  const count = (n, one, plural) => fmt(n) + ' ' + (n === 1 ? one : plural);
  const activeCatalog = () => imported?.catalog || starterCatalog;
  // Treinador na tela: o da vez, ou quem precisa responder a uma negociação entre treinadores.
  function actingIndex() {
    if (career.negotiation?.step === 'done') {
      const back = career.coaches.findIndex(coach => coach.clubId === career.negotiation.back);
      return back >= 0 ? back : career.activeCoach;
    }
    const deal = career.negotiation && (career.offers || []).find(entry => entry.id === career.negotiation.offerId);
    if (!deal) return career.activeCoach;
    const clubId = career.negotiation.step === 'seller' ? deal.clubId : deal.buyer;
    const index = career.coaches.findIndex(coach => coach.clubId === clubId);
    return index >= 0 ? index : career.activeCoach;
  }
  const selectedClub = () => career.clubs[career.coaches[actingIndex()].clubId];
  // Seleção comandada pelo treinador da vez (acumula com o clube); a escalação usa a mesma tela do clube.
  const myNation = () => { const code = career?.coaches[actingIndex()]?.nation; return code ? V2.team(career, 'sel:' + code) : null; };
  const lineupTeam = () => view === 'nation' && myNation() ? myNation() : selectedClub();
  const clubName = coach => career.clubs[coach.clubId]?.name || 'Sem clube';
  const coachOf = clubId => career.coaches.find(coach => coach.clubId === clubId);
  const isHuman = clubId => career.coaches.some(coach => coach.clubId === clubId || (coach.nation && 'sel:' + coach.nation === clubId));
  const teamOf = id => V2.team(career, id) || { id, name: '—', players: [] };
  const leagueOf = club => career.leagues[club.country + '-' + club.division];

  /* ---------- Ultra Motion X ---------- */
  // Motor de movimento (molas no compositor). Com "reduzir movimento" no sistema ou se o motor falhar,
  // o jogo segue sem animação nenhuma.
  const reducedMotion = !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  let umx = null, motionKey = '';
  try {
    if (window.UltraMotionX?.createUltraMotionX) {
      // Efeitos (partículas) e monitor de quadros ligados: o orçamento reduz só a decoração se os quadros engasgarem.
      umx = window.UltraMotionX.createUltraMotionX({ bridge: false, intent: false, effects: true, monitor: true, accent: '#c5fb79', profileKey: 'brasfc-v2:umx' });
      if (!reducedMotion) umx.bind(document);
    }
  } catch { umx = null; }
  // Pacotes gráficos (estádios, cores, faixas, sons): carregados do aparelho ao abrir o jogo, sem internet.
  window.UltraPitch?.packs.load().catch(() => {});
  // No online, o nível de movimento escolhido (online-motion.js) manda: Desativado e Reduzido não usam molas.
  const onlineStill = () => !!window.BrasfcOnlineMotion?.isOnline() && !BrasfcOnlineMotion.allow('move');
  function motionEnter(el, spring = 'page', from = { y: 10, opacity: 0 }) {
    if (!umx || !el || reducedMotion || document.documentElement.dataset.calm === '1' || onlineStill()) return;
    try { umx.animate(el, { y: 0, scale: 1, opacity: 1 }, { spring, from }); } catch { /* sem animação */ }
  }
  // Obra iniciada no menu Estádio: o quadro da obra entra com mola e solta um estouro de partículas.
  function workStarted() {
    const el = document.querySelector('.std-jobs');
    if (!umx || !el || reducedMotion || document.documentElement.dataset.calm === '1') return;
    try {
      umx.animate(el, { y: 0, scale: 1, opacity: 1 }, { spring: 'wobble', from: { y: -12, scale: .96, opacity: 0 } });
      const r = el.getBoundingClientRect();
      umx.effects?.burst?.({ x: r.left + r.width / 2, y: r.top + r.height / 2, count: 30, speed: 260, life: .8, color: '#c5fb79' });
    } catch { /* sem animação */ }
  }
  // Depois de redesenhar: anima só o que mudou de verdade (tela nova ou janela aberta), não cada clique.
  function motionAfterRender() {
    const key = route + '|' + (route === 'career' ? view : '') + '|' + (modal?.type || '');
    if (key === motionKey) return;
    const [lastRoute, lastView, lastModal] = motionKey.split('|');
    motionKey = key;
    if (modal && modal.type !== lastModal) motionEnter(document.querySelector('.modal'), 'snappy', { y: 14, scale: .97, opacity: 0 });
    else if (!modal && (route !== lastRoute || view !== lastView)) {
      const page = document.querySelector(route === 'career' ? '.board' : '#app > *');
      // Online: a entrada da tela é a transição direcional de online-motion.css (não as duas ao mesmo tempo).
      if (!window.BrasfcOnlineMotion?.isOnline()) motionEnter(page, 'page');
      // Fase 06: linhas de tabela e listas entram em cascata curta só na troca de tela (CSS .f6-enter em premium.css).
      if (page && !reducedMotion && document.documentElement.dataset.calm !== '1' && !onlineStill()) { page.classList.add('f6-enter'); setTimeout(() => page.classList.remove('f6-enter'), 420); }
    }
  }

  /* ---------- ícones ---------- */
  const paths = {
    bell: '<path d="M6 17V11a6 6 0 0 1 12 0v6l1.5 2h-15z"/><path d="M10 21h4"/>',
    squad: '<path d="M8 4l4 2 4-2 4 3-2 4-2-1v10H8V10l-2 1-2-4z"/>',
    chevron: '<path d="m6 9 6 6 6-6"/>',
    lineup: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M12 4v16M3 12h18"/><circle cx="12" cy="12" r="3"/>',
    agenda: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
    tables: '<path d="M4 5h16M4 10h16M4 15h16M4 20h16M9 5v15"/>',
    teams: '<path d="M12 3l7 3v6c0 4-3 7-7 9-4-2-7-5-7-9V6z"/>',
    training: '<path d="M4 10v4M20 10v4M7 7v10M17 7v10M7 12h10"/>',
    finances: '<circle cx="12" cy="12" r="8"/><path d="M14.5 9.5c-.5-1-1.5-1.5-2.5-1.5-1.5 0-2.5.8-2.5 2s1 1.7 2.5 2 2.5.8 2.5 2-1 2-2.5 2c-1.1 0-2.1-.5-2.6-1.5M12 6.5v11"/>',
    history: '<path d="M7 4h10v4a5 5 0 01-10 0zM12 13v4M8 20h8M7 6H4v1a3 3 0 003 3M17 6h3v1a3 3 0 01-3 3"/>',
    options: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1"/>',
    more: '<circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/>',
    home: '<path d="M3 11l9-7 9 7"/><path d="M5 10v10h5v-6h4v6h5V10"/>',
    stadium: '<path d="M2.5 10c3-2.2 6.2-3.3 9.5-3.3s6.5 1.1 9.5 3.3v7.5c-3 1.8-6.2 2.6-9.5 2.6s-6.5-.8-9.5-2.6z"/><path d="M2.5 10c3 1.8 6.2 2.7 9.5 2.7s6.5-.9 9.5-2.7M6 5.5v3M18 5.5v3M12 12.7v7.4"/>',
    play: '<path d="M7 4l13 8-13 8z"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M5 19l1.5-1.5M17.5 6.5L19 5"/>',
    moon: '<path d="M20 14.5A8 8 0 019.5 4 8 8 0 1020 14.5z"/>',
    close: '<path d="M6 6l12 12M18 6L6 18"/>',
    swap: '<path d="M4 8h13l-3-3M20 16H7l3 3"/>',
    star: '<path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z"/>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>',
    market: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21"/>',
    filter: '<path d="M4 6h16M7 12h10M10 18h4"/>',
    ranking: '<path d="M3 20h18M5 20v-5h4v5M10 20V10h4v10M15 20v-7h4v7M12 3.2l.9 1.9 2 .3-1.5 1.4.4 2-1.8-1-1.8 1 .4-2-1.5-1.4 2-.3z"/>',
    base: '<path d="M12 21v-9M12 12c0-4 3-6.5 7.5-6.5 0 4-3 6.5-7.5 6.5zM12 14.5c0-3.2-2.4-5.5-6.5-5.5 0 3.2 2.4 5.5 6.5 5.5z"/>'
  };
  const icon = (name, size = 20) => '<svg class="icon" width="' + size + '" height="' + size + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + paths[name] + '</svg>';

  /* ---------- armazenamento ---------- */
  function connectStorage() {
    return new Promise(resolve => {
      if (!window.indexedDB) return resolve(null);
      const request = indexedDB.open('BRASFC V2', 1);
      request.onupgradeneeded = () => request.result.createObjectStore('storage');
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
      request.onblocked = () => resolve(null);
    });
  }
  async function storage(mode, name, value) {
    if (!db) {
      if (mode === 'get') return JSON.parse(localStorage.getItem(key + name) || 'null');
      if (mode === 'delete') return localStorage.removeItem(key + name);
      if (name === 'pack') throw Error('O navegador bloqueou o armazenamento de pacotes. Abra o jogo em um navegador com armazenamento habilitado.');
      localStorage.setItem(key + name, JSON.stringify(value));
      return;
    }
    return new Promise((resolve, reject) => {
      const tx = db.transaction('storage', mode === 'get' ? 'readonly' : 'readwrite');
      const store = tx.objectStore('storage');
      const request = mode === 'get' ? store.get(name) : mode === 'delete' ? store.delete(name) : store.put(value, name);
      tx.oncomplete = () => resolve(request.result);
      tx.onerror = tx.onabort = () => reject(tx.error || Error('O navegador não conseguiu acessar o armazenamento local.'));
    });
  }
  function announce(message, error = false) {
    if (globalThis.BRASFC_ONLINE_DEBUG) console.info('[online] aviso', message);
    toast.textContent = message;
    toast.classList.toggle('error', error);
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { toast.textContent = ''; }, error ? 8500 : 4200);
  }
  function fail(error) { announce(error.message || 'Não foi possível concluir a operação.', true); }
  function navigate(next) {
    route = next;
    render();
    window.scrollTo(0, 0);
  }

  /* ---------- componentes ---------- */
  function btn(title, action, data = '', style = '', blocked = false, extra = '') {
    return '<button type="button" class="button ' + style + '" data-umx-press data-action="' + action + '" data-value="' + esc(data) + '"' +
      (blocked ? ' disabled' : '') + extra + '>' + title + '</button>';
  }
  function option(value, label, expected) {
    return '<option value="' + esc(value) + '"' + (String(value) === String(expected) ? ' selected' : '') + '>' + esc(label) + '</option>';
  }
  // Online: escudos e uniformes ficam fora do estado oficial e chegam à parte (onlineMedia), já em cache no aparelho.
  let onlineMedia = null, onlineCrests = null;
  const pic = (club, key) => club?.[key] || (onlineMedia && club ? onlineMedia[club.id]?.[key] : '') || (key === 'crest' && onlineCrests && club ? onlineCrests[club.id] : '') || '';
  function crest(club, size = '') {
    const code = club.name.split(/\s+/).filter(word => word.length > 2 || /^[A-Z]{2,}$/.test(word)).slice(0, 3).map(word => word[0]).join('').toUpperCase() || club.name.slice(0, 2).toUpperCase();
    const color = /^#[0-9a-f]{6}$/i.test(club.color) ? club.color : '#1c7f6c';
    const hasImage = /^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(pic(club, 'crest') || '');
    const image = hasImage ? '<img decoding="async" src="' + pic(club, 'crest') + '" alt="">' : esc(code);
    // Escudo com imagem em clube de cor escura (preto, grafite, azul-marinho): fundo claro, senão o escudo some.
    const rgb = [1, 3, 5].map(i => parseInt(color.slice(i, i + 2), 16) / 255), lum = .2126 * rgb[0] + .7152 * rgb[1] + .0722 * rgb[2];
    // Sem imagem, iniciais escuras em clube de cor clara (branco, amarelo): branco sobre branco não se lê.
    return '<span class="crest ' + size + (hasImage && lum < .16 ? ' lite' : '') + (!hasImage && lum > .72 ? ' ink' : '') + '" style="--club:' + color + '" aria-hidden="true">' + image + '</span>';
  }
  // Personagem do treinador: rosto, cabelo (ou boné do clube), terno e gravata na cor do clube. A aparência sai do nome,
  // então cada treinador tem sempre a mesma cara.
  function coachFace(name, club, size = '') {
    const color = /^#[0-9a-f]{6}$/i.test(club?.color) ? club.color : '#1c7f6c';
    const n = V2.hash(String(name || 'Treinador'));
    const skin = ['#f2c9a0', '#d9a273', '#b07a4f', '#7d5536'][n % 4];
    const hair = ['#2a1d14', '#5a3a22', '#9a9a9a', '#1b1b1b', '#b5782f'][(n >> 3) % 5];
    const style = (n >> 6) % 4;
    const top = style === 0 ? '<path d="M20.5 25c-1-10 6-15.5 11.5-15.5S44.5 15 43.5 25c-2-5-6-7.5-11.5-7.5S22.5 20 20.5 25z" fill="' + hair + '"/>'
      : style === 1 ? '<path d="M20 22c0-8 5.5-12.5 12-12.5S44 14 44 22H20z" fill="' + color + '" stroke="#0005" stroke-width="1"/><path d="M18 22.5h28c0 2.2-1 3.2-3 3.2H21c-2 0-3-1-3-3.2z" fill="' + color + '" stroke="#0005" stroke-width="1"/><circle cx="32" cy="10.4" r="1.4" fill="#fff9"/>'
      : style === 2 ? '<path d="M20.6 26c-.8-4 0-7 1.6-8.6M43.4 26c.8-4 0-7-1.6-8.6" stroke="' + hair + '" stroke-width="3.2" stroke-linecap="round" fill="none"/>'
      : '<path d="M20.5 27c-2-12 5-17.5 11.5-17.5S45.5 15 43.5 27c-1-4-2-6-3-7-3 1.5-13 1.5-16 0-1 1-2 3-4 7z" fill="' + hair + '"/>';
    return '<span class="coach-face ' + size + '" style="--club:' + color + '" aria-hidden="true"><svg viewBox="0 0 64 64">' +
      '<path d="M9 64c0-13.5 10-21 23-21s23 7.5 23 21z" fill="#263443" stroke="#0007" stroke-width="1.2"/>' +
      '<path d="M25.5 43.5L32 55l6.5-11.5z" fill="#f4f4f4"/><path d="M32 46.5l-2.6 3.2 2.6 10.3 2.6-10.3z" fill="' + color + '" stroke="#0006" stroke-width=".8"/>' +
      '<rect x="28" y="35" width="8" height="9" rx="3" fill="' + skin + '"/>' +
      '<circle cx="20.3" cy="28" r="2.6" fill="' + skin + '"/><circle cx="43.7" cy="28" r="2.6" fill="' + skin + '"/>' +
      '<ellipse cx="32" cy="27" rx="11.5" ry="12.8" fill="' + skin + '"/>' + top +
      '<circle cx="27.6" cy="28" r="1.5" fill="#1d1d1d"/><circle cx="36.4" cy="28" r="1.5" fill="#1d1d1d"/>' +
      '<path d="M28.2 33.4q3.8 2.8 7.6 0" stroke="#5b2e1f" stroke-width="1.6" stroke-linecap="round" fill="none"/></svg></span>';
  }
  function shirt(club, label = '') {
    const color = /^#[0-9a-f]{6}$/i.test(club.color) ? club.color : '#1c7f6c';
    if (/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(pic(club, 'kit') || '')) return '<img class="shirt" decoding="async" src="' + pic(club, 'kit') + '" alt="">';
    return '<svg class="shirt" viewBox="0 0 40 40" aria-hidden="true"><path d="M13 4l-9 5 3 8 4-2v21h18V15l4 2 3-8-9-5c-1 3-4 5-7 5s-6-2-7-5z" fill="' + color +
      '" stroke="#0007" stroke-width="1.2"/><path d="M13 4c1 3 4 5 7 5s6-2 7-5" fill="none" stroke="#fff8" stroke-width="1.5"/>' +
      (label ? '<text x="20" y="27" text-anchor="middle" font-size="9" font-weight="800" fill="#fff">' + esc(label) + '</text>' : '') + '</svg>';
  }
  // Camisa de duas cores (uniforme reserva): corpo na cor da camisa, gola e mangas na do detalhe.
  function kitShirt(a, b) {
    const body = /^#[0-9a-f]{6}$/i.test(a) ? a : '#f4f4f2', trim = /^#[0-9a-f]{6}$/i.test(b) ? b : '#ffffff88';
    return '<svg class="shirt" viewBox="0 0 40 40" aria-hidden="true"><path d="M13 4l-9 5 3 8 4-2v21h18V15l4 2 3-8-9-5c-1 3-4 5-7 5s-6-2-7-5z" fill="' + body + '" stroke="#0007" stroke-width="1.2"/>' +
      '<path d="M4 9l3 8 4-2-2-7zM36 9l-3 8-4-2 2-7z" fill="' + trim + '"/><path d="M13 4c1 3 4 5 7 5s6-2 7-5" fill="none" stroke="' + trim + '" stroke-width="2.4"/></svg>';
  }
  const KIT_COLORS = [['#f4f4f2', 'Branco'], ['#151a22', 'Preto'], ['#d7263d', 'Vermelho'], ['#7a1528', 'Grená'], ['#2856c6', 'Azul'], ['#0f2a5c', 'Azul-marinho'],
    ['#5fb3f0', 'Celeste'], ['#1c8a4a', 'Verde'], ['#f4d03f', 'Amarelo'], ['#f08a24', 'Laranja'], ['#6a3fb5', 'Roxo'], ['#9aa3ad', 'Cinza'], ['#d82979', 'Rosa']];
  function bar(value, max = 100, kind = '') {
    const pct = Math.max(0, Math.min(100, Math.round(value / max * 100)));
    const tone = kind || (pct >= 75 ? 'good' : pct >= 50 ? 'mid' : 'low');
    return '<span class="bar ' + tone + '"><i style="width:' + pct + '%"></i></span>';
  }
  function tableMarkup(head, rows, cls = '') {
    return '<div class="table-wrap"><table class="' + cls + '"><thead><tr>' + head.map(cell => '<th scope="col">' + esc(cell) + '</th>').join('') +
      '</tr></thead><tbody>' + rows.join('') + '</tbody></table></div>';
  }
  function row(cells, active = false) { return '<tr' + (active ? ' class="is-active"' : '') + '>' + cells.map(cell => '<td>' + cell + '</td>').join('') + '</tr>'; }
  function themeToggle() {
    return '<button type="button" class="theme-toggle" data-action="theme" aria-label="Alternar tema" data-tip="Alternar tema claro/escuro">' + icon(theme === 'dark' ? 'sun' : 'moon', 18) +
      '<span>' + (theme === 'dark' ? 'Claro' : 'Escuro') + '</span></button>';
  }

  /* ---------- telas fora da carreira ---------- */
  function stats(catalog) {
    const leagues = Object.values(catalog.leagues), clubs = Object.values(catalog.clubs);
    return [leagues.length, leagues.reduce((sum, league) => sum + league.divisions.length, 0), clubs.length,
      clubs.reduce((sum, club) => sum + club.players.length, 0)];
  }
  function logo(big = false) {
    return '<span class="logo' + (big ? ' big' : '') + '"><span class="mark" aria-hidden="true">B</span><span>BRASFC <b>V2</b></span></span>';
  }
  function databaseBox(compact = false) {
    const catalog = activeCatalog();
    const [countries, , clubs] = stats(catalog);
    const busy = importing ? '<p class="hint" role="status">' + esc(packProgress || 'Importando…') + '</p>' : '';
    return '<section class="db-box' + (imported ? ' ready' : '') + '"><div><b>' + (imported ? 'Banco completo ativo' : compact ? 'Banco de dados' : 'Times e ligas de verdade') + '</b><small>' +
      (imported ? esc(catalog.name) + ' · ' + fmt(countries) + ' países · ' + fmt(clubs) + ' clubes' : compact ? 'Banco fictício ativo. Baixe o oficial ou importe um ZIP.' :
        'Agora você está com o banco fictício. Baixe o banco completo (ligas, clubes, elencos e escudos) ou importe um arquivo ZIP de patch.') + '</small></div>' +
      '<div class="actions">' + btn(imported ? 'Atualizar banco' : 'Baixar banco completo', 'official', '', imported ? 'small' : 'small primary', importing) +
      btn('Importar arquivo', 'choose-pack', '', 'small', importing) + '</div>' + busy +
      '<input type="file" id="pack-input" data-input="pack" accept=".zip,application/zip" multiple hidden></section>';
  }
  /* ---------- atualização ---------- */
  // Versão e repositório são gravados pelo tools/build.mjs. O BRASFC-V2.exe baixa a versão nova ao abrir;
  // aqui o jogo só confere se há uma versão mais nova e avisa.
  const APP_VERSION = '__BRASFC_VERSION__', UPDATE_REPO = '__BRASFC_REPO__';
  window.BRASFC_VERSION = APP_VERSION;
  /* ---------- Premium Motion (abertura, novidades, "O início", momentos, salvamento) ---------- */
  const noCinema = { opening: async ({ ready } = {}) => { await ready; }, whatsNew: async () => {}, pendingNews: () => false, beginning: null, moment: async () => {}, saving: promise => promise,
    closeGhost() {}, openSettings: async () => {}, gameActive() {}, sfx() {} };
  let cinema = noCinema;
  try { if (window.BrasfcCinema) cinema = window.BrasfcCinema.create({ umx, version: APP_VERSION, changelog: window.BRASFC_CHANGELOG || [], crest, shirt }); } catch { cinema = noCinema; }
  // Centro de Treinamento: telas e animação da semana (src/ct.js); as regras estão no engine.js.
  const centre = window.BrasfcCT.create({ V2, esc, btn, money, short, count, F: value => F(value), icon, crest, compName: match => compName(match), umx });
  const releasesPage = 'https://github.com/' + UPDATE_REPO + '/releases/latest';
  let update = null;
  const versionParts = text => String(text || '').replace(/^v/, '').split('.').map(part => parseInt(part, 10) || 0);
  function newerVersion(a, b) {
    const x = versionParts(a), y = versionParts(b);
    for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0);
    return false;
  }
  async function checkUpdate(manual = false) {
    update = { checking: true };
    if (manual) render();
    try {
      const response = await fetch('https://api.github.com/repos/' + UPDATE_REPO + '/releases/latest', {
        headers: { Accept: 'application/vnd.github+json' }, cache: 'no-store', signal: AbortSignal.timeout(8000)
      });
      if (!response.ok) throw Error('HTTP ' + response.status);
      const release = await response.json();
      const latest = String(release.tag_name || '').replace(/^v/, '');
      update = { latest, newer: newerVersion(latest, APP_VERSION) };
      if (manual && update.newer && window.BrasfcUpdate && !window.BRASFC_WEB) {
        // Pop-up cinematográfico: baixa pelo lançador e reinicia; no navegador leva à página de downloads.
        const asset = (release.assets || []).find(item => item.name === 'BRASFC-V2.html');
        window.BrasfcUpdate.open({ current: APP_VERSION, latest, name: release.name || '', body: release.body || '', date: release.published_at,
          bytes: asset?.size || 0, page: releasesPage, launcher: fromLauncher() && !!window.chrome?.webview, beforeRestart: flushForExit });
      } else if (manual) announce(update.newer ? updateText() : 'Você já está na versão mais recente (' + APP_VERSION + ').');
    } catch (error) {
      update = { error: true };
      if (manual) announce('Não foi possível verificar atualizações. Confira a conexão com a internet.', true);
    }
    if (route === 'home') render();
  }
  function fromLauncher() {
    try { return sessionStorage.getItem('brasfc-launcher') === '1'; } catch { return false; }
  }
  function updateText() {
    // Site e app instalado pelo navegador: a versão nova entra sozinha ao abrir o jogo de novo.
    if (window.BRASFC_WEB) return 'Versão ' + update.latest + ' disponível. Feche e abra o jogo (ou recarregue a página) para atualizar.';
    return 'Versão ' + update.latest + ' disponível. ' + (fromLauncher() ? 'Feche e abra o jogo para atualizar.' : 'Abra pelo BRASFC-V2.exe para atualizar.');
  }
  function updateBox() {
    const label = update?.checking ? 'Verificando…' : 'Verificar atualização';
    const notice = update?.newer ? '<p class="update-note">' + esc(updateText()) + (fromLauncher() || window.BRASFC_WEB ? '' : ' <a href="' + releasesPage + '" target="_blank" rel="noopener">Página de downloads</a>') + '</p>' : '';
    return '<div class="update-box"><span>Versão ' + APP_VERSION + '</span>' + btn(label, 'check-update', '', 'small', update?.checking) + '</div>' + notice;
  }
  // Menu principal no estilo de jogo de console: lista à esquerda, destaque do item ao lado e o estádio ao fundo.
  function menuItems() {
    const recent = saves[0];
    const catalog = activeCatalog();
    const [countries, , clubs, players] = stats(catalog);
    const news = (window.BRASFC_CHANGELOG || [])[0];
    return [
      ...(recent ? [{ id: 'continue', label: 'Continuar', action: 'load', value: recent.id, kicker: 'De volta ao vestiário', title: recent.label,
        text: 'Temporada ' + recent.year + ', rodada ' + recent.week + '. O elenco está esperando a próxima preleção.' }] : []),
      { id: 'new', label: 'Novo jogo', action: 'new', value: '', kicker: 'Pronto para o apito inicial?', title: 'Nova carreira',
        text: 'Escolha o clube, monte o elenco e leve o time do túnel até a taça. Até 5 treinadores no mesmo computador, cada um na sua vez.' },
      { id: 'load', label: 'Carregar jogo', action: 'route', value: 'saves', kicker: 'Suas carreiras', title: count(saves.length, 'jogo salvo', 'jogos salvos'),
        text: 'Retome qualquer carreira do ponto em que parou, ou importe um backup.' },
      ...(window.BrasfcOnline ? [{ id: 'online', label: 'Online', action: 'online', value: '', kicker: 'BRASFC World', title: BrasfcOnline.signedIn() ? 'Sua conta online' : 'Entre ou crie sua conta',
        text: 'Guarde suas carreiras na nuvem e continue de onde parou no computador, no celular ou no navegador. A conta online também é a porta de entrada do multiplayer online.' }] : []),
      { id: 'packs', label: 'Banco de dados', action: 'route', value: 'packs', kicker: imported ? 'Banco completo ativo' : 'Times e ligas de verdade', title: catalog.name,
        text: fmt(countries) + ' países, ' + fmt(clubs) + ' clubes e ' + fmt(players) + ' jogadores. Atualize o banco ou importe patches.' },
      { id: 'news', label: 'Novidades', action: 'news', value: '', kicker: 'Versão ' + APP_VERSION, title: news?.title || 'Novidades', text: news?.summary || '' },
      ...(window.BrasfcNextGen ? [BrasfcNextGen.done() === BrasfcNextGen.total && window.BrasfcNextGenTour
        ? { id: 'nextgen', label: 'Next Generation', action: 'nextgen-tour', value: '', kicker: 'Atualização concluída · ' + BrasfcNextGen.total + ' de ' + BrasfcNextGen.total + ' etapas',
          title: 'Next Generation em movimento', text: 'Reveja tudo o que chegou, etapa por etapa, com o estádio ao vivo: 20 arquiteturas, 15 entornos, 33 famílias de jogada, 15 comemorações, torcida, transmissão e clima.' }
        : { id: 'nextgen', label: 'Next Generation', action: 'nextgen', value: '', kicker: 'Grande atualização · ' + BrasfcNextGen.done() + ' de ' + BrasfcNextGen.total + ' etapas',
        title: 'Ultra Pitch 2D: Next Generation', text: 'A maior atualização da partida 2.5D, em ' + BrasfcNextGen.total + ' etapas: estádios, entorno vivo, jogadas, torcida, beira do campo, transmissão e desempenho. Veja o que já chegou e o que vem a seguir.' }] : []),
      { id: 'graphics', label: 'Gráficos', action: 'graphics', value: '', kicker: 'Gráficos e animações', title: 'Do Econômico ao Ultra Cinematic',
        text: 'Ajuste partículas, efeitos e a cena do estádio para o seu computador.' },
      { id: 'screen', label: 'Tela de jogo', action: 'screen-ui', value: '', kicker: 'Stadium Experience', title: window.UltraPitch?.active() ? 'UltraPitch 2D' : 'Modo Clássico',
        text: 'Escolha entre o modo Clássico e a UltraPitch 2D, com estádios vivos, torcida reativa e vários jogos lado a lado. Personalize interface, campo, estádio, torcida e áudio.' }
    ];
  }
  let menuFocus = '';
  function menuFeature(item) {
    return '<span class="fc-kicker">' + esc(item.kicker) + '</span><h2>' + esc(item.title) + '</h2><p>' + esc(item.text) + '</p>' +
      '<span class="fc-press">' + btn((item.id === 'continue' ? 'Continuar carreira' : 'Abrir') + ' ›', item.action, item.value, 'primary') + '</span>';
  }
  // Celular: tela inicial própria (mobile-home.js), com os mesmos destinos do menu do computador.
  function mobileHome() {
    const catalog = activeCatalog();
    const [countries, , clubs, players] = stats(catalog);
    const ng = window.BrasfcNextGen;
    const nextgen = ng ? { action: ng.done() === ng.total && window.BrasfcNextGenTour ? 'nextgen-tour' : 'nextgen', sub: ng.done() === ng.total ? 'Reveja as ' + ng.total + ' etapas' : ng.done() + ' de ' + ng.total + ' etapas' } : null;
    let me = null;
    try { me = window.BrasfcOnline?.signedIn() ? BrasfcOnline.me() || JSON.parse(localStorage.getItem('brasfc-online:perfil') || 'null') : null; } catch { me = null; }
    return BrasfcMobileHome.html({ version: APP_VERSION, year: 'Temporada ' + V2.YEAR, recent: saves[0] || null, recentColors: menuColors(), saves: saves.length,
      signedIn: !!window.BrasfcOnline?.signedIn(), me, online: navigator.onLine !== false, news: window.BRASFC_CHANGELOG || [], nextgen,
      catalog: catalog.name, stats: { countries, clubs, players }, imported, theme, update: update || {}, screenName: window.UltraPitch?.active() ? 'UltraPitch 2D' : 'Modo Clássico' });
  }
  function home() {
    if (document.documentElement.dataset.mob && window.BrasfcMobileHome) return mobileHome();
    const catalog = activeCatalog();
    const items = menuItems();
    const focus = items.find(item => item.id === menuFocus) || items[0];
    const labels = ['países', 'divisões', 'clubes', 'jogadores'];
    const intro = window.MenuStadium && !MenuStadium.played;
    return '<main class="fc-menu' + (intro ? ' fc-intro' : '') + '"><header class="fc-top"><div class="fc-brand">' + logo(true) + '<small>Manager de futebol · Temporada ' + V2.YEAR + '</small></div>' +
      '<div class="menu-corner">' + themeToggle() + '</div></header>' +
      '<div class="fc-body"><nav class="fc-nav" aria-label="Menu principal">' + items.map((item, i) =>
        '<button type="button" class="fc-item' + (item === focus ? ' on' : '') + '" style="--i:' + i + '" data-menu="' + item.id + '" data-action="' + item.action + '" data-value="' + esc(item.value) + '">' +
        '<span>' + esc(item.label) + '</span>' + (item.id === 'continue' ? '<small>' + esc(item.title) + '</small>' : '') + '</button>').join('') + '</nav>' +
      '<section class="fc-feature" aria-live="polite">' + menuFeature(focus) + '</section></div>' +
      '<footer class="fc-foot">' + databaseBox() + '<div class="fc-meta"><div class="menu-stats">' + stats(catalog).map((n, i) => '<span><b>' + fmt(n) + '</b> ' + labels[i] + '</span>').join('') + '</div>' +
      updateBox() + '<small class="menu-foot">' + esc(catalog.name) + ' · ' + esc(catalog.source) + '</small></div></footer>' +
      (intro ? '<button type="button" class="fc-skip" data-action="menu-skip">Pular entrada ›</button>' : '') + '</main>';
  }
  // Passar o mouse (ou o foco) num item troca o destaque sem redesenhar a tela.
  function menuHover(event) {
    const item = event.target.closest?.('.fc-item');
    if (!item || route !== 'home' || item.dataset.menu === menuFocus && item.classList.contains('on')) return;
    menuFocus = item.dataset.menu;
    const data = menuItems().find(entry => entry.id === menuFocus);
    const panel = app.querySelector('.fc-feature');
    if (!data || !panel) return;
    app.querySelectorAll('.fc-item.on').forEach(node => node.classList.remove('on'));
    item.classList.add('on');
    panel.innerHTML = menuFeature(data);
    panel.classList.remove('swap'); void panel.offsetWidth; panel.classList.add('swap');
  }
  // Cores do clube da última carreira para a torcida do estádio.
  function menuColors() {
    const recent = saves[0];
    if (!recent) return [];
    const club = Object.values(activeCatalog().clubs).find(entry => recent.label.startsWith(entry.name));
    if (!club) return [];
    // Cores lidas da camisa (Flamengo vermelho e preto, mesmo que o banco traga outra cor principal).
    const look = kitColors(club);
    return look ? [look.a, look.b].filter(Boolean) : [club.color];
  }
  function frame(title, body, back = 'home') {
    return '<main class="menu-screen"><section class="dialog-page"><header class="dialog-head">' + logo() + '<h1>' + esc(title) + '</h1>' + themeToggle() +
      '</header>' + body + (back ? '<footer class="dialog-foot">' + btn('« Voltar ao início', 'route', back) + '</footer>' : '') + '</section></main>';
  }
  function startDraft() {
    const catalog = activeCatalog();
    const code = catalog.leagues.BRA ? 'BRA' : Object.keys(catalog.leagues)[0];
    draft = { countries: [code], coaches: [{ name: '', country: code, clubId: '' }], options: V2.defaultOptions() };
    navigate('setup');
  }
  /* ---------- seletor de time ---------- */
  // Clubes de um país para o seletor: divisão por divisão, em ordem alfabética, sem os já escolhidos por outro treinador.
  function pickList(code, index) {
    const catalog = activeCatalog();
    const taken = new Set(draft.coaches.filter((coach, j) => j !== index).map(coach => coach.clubId));
    return (catalog.leagues[code]?.divisions || []).flatMap(division => Object.values(catalog.clubs)
      .filter(club => club.country === code && club.division === division.number && !taken.has(club.id))
      .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR')));
  }
  const previews = new Map();
  let ratingScale = null;
  function preview(club) {
    if (!previews.has(club.id)) previews.set(club.id, V2.previewClub(club));
    return previews.get(club.id);
  }
  // Estrelas pela posição do clube entre todos os clubes do banco (de 1 a 5, de meia em meia).
  function clubStars(club) {
    const catalog = activeCatalog();
    if (ratingScale?.catalog !== catalog) {
      ratingScale = { catalog, values: Object.values(catalog.clubs).map(V2.clubRating).sort((a, b) => a - b) };
      previews.clear();
    }
    const value = V2.clubRating(club), list = ratingScale.values;
    const below = list.filter(item => item < value).length;
    return Math.max(1, Math.min(5, Math.round((1 + 4 * below / Math.max(1, list.length - 1)) * 2) / 2));
  }
  function starRow(count) {
    return '<span class="pick-stars" aria-label="' + String(count).replace('.', ',') + ' estrelas">' + [1, 2, 3, 4, 5].map(n =>
      '<i class="' + (count >= n ? 'on' : count >= n - .5 ? 'half' : '') + '">★</i>').join('') + '</span>';
  }
  function pickChip(coach, index) {
    const club = coach.clubId && activeCatalog().clubs[coach.clubId];
    const division = club && activeCatalog().leagues[club.country]?.divisions.find(item => item.number === club.division);
    return '<button type="button" class="pick-chip' + (club ? '' : ' empty') + '" data-action="pick-open" data-value="' + index + '">' +
      (club ? crest(club, 'large') + '<span><b>' + esc(club.name) + '</b><small>' + esc(V2.countryName(club.country)) + ' · ' + esc(division?.name || '') + '</small></span><em>Trocar</em>' :
        '<span><b>Escolher time</b><small>Abre o seletor de clubes</small></span><em>›</em>') + '</button>';
  }
  function pickCurrent() {
    const p = draft.picker, list = pickList(p.country, p.index);
    return { list, club: list.find(club => club.id === p.clubId) || list[0] || null };
  }
  function picker() {
    const catalog = activeCatalog(), p = draft.picker, coach = draft.coaches[p.index];
    const { list, club } = pickCurrent();
    const league = catalog.leagues[p.country];
    const division = club && league.divisions.find(item => item.number === club.division);
    const arrow = (action, step, label, disabled = false) => btn(step < 0 ? '‹' : '›', action, step, 'pick-arrow', disabled, ' aria-label="' + label + '"');
    const many = draft.countries.length > 1;
    let left, right;
    if (!club) {
      left = '<div class="pick-card team"><p class="muted">Nenhum clube livre neste país.</p></div>';
      right = '';
    } else {
      const view = preview(club);
      const oneDivision = list.every(entry => entry.division === club.division);
      left = '<div class="pick-card team active"><h3>' + esc(club.name) + '</h3><div class="pick-crest-row">' + arrow('pick-club', -1, 'Clube anterior', list.length < 2) +
        crest(club, 'huge') + arrow('pick-club', 1, 'Próximo clube', list.length < 2) + '</div>' + starRow(clubStars(club)) +
        '<div class="pick-ratings">' + ['ATA', 'MEI', 'DEF'].map(key => '<span><small>' + key + '</small><b>' + F(view.ratings[key]) + '</b></span>').join('') + '</div>' +
        '<small class="pick-count">' + (list.indexOf(club) + 1) + ' de ' + list.length + (club.stadium ? '<span> · ' + esc(club.stadium) + '</span>' : '') + '</small></div>' +
        '<div class="pick-card league">' + arrow('pick-division', -1, 'Divisão anterior', oneDivision) + '<div><small>' + esc(league.name) + '</small><b>' + esc(division?.name || '') + '</b></div>' +
        arrow('pick-division', 1, 'Próxima divisão', oneDivision) + '</div>';
      const spots = view.eleven.map(({ player, slot }) => '<div class="pick-spot' + (slot.position === 'GOL' ? ' keeper' : '') + '" title="' + esc(player.name) +
        '" style="top:' + (6 + slot.y * .84) + '%;--pick-x:' + slot.x + '">' +
        shirt(slot.position === 'GOL' ? { ...club, kit: '', color: '#2b6cb0' } : club) + '<b>' + F(player.skill) + '</b><span>' + esc(player.name.split(/[ ,]+/).filter(Boolean).pop()) + '</span></div>').join('');
      right = '<section class="pick-panel"><h2>Padrão <span>' + esc(club.name) + '</span></h2><p class="pick-formation">' + esc(view.formation) + '</p>' +
        '<div class="pick-pitch"><span class="box top"></span><span class="box bottom"></span><span class="half"></span><span class="circle"></span>' + spots + '</div></section>';
    }
    return '<main class="menu-screen picker-screen"><section class="picker"><header class="picker-head">' + logo() + '<p>Treinador ' + (p.index + 1) +
      (coach.name.trim() ? ' · <b>' + esc(coach.name.trim()) + '</b>' : '') + '</p>' + themeToggle() + '</header>' +
      '<div class="picker-body"><div class="picker-left"><div class="pick-card country' + (many ? '' : ' single') + '">' + (many ? arrow('pick-country', -1, 'País anterior') : '') +
      '<b>' + esc(league?.name || '') + '</b>' + (many ? arrow('pick-country', 1, 'Próximo país') : '') + '</div>' + left + '</div>' + right + '</div>' +
      '<footer class="picker-foot"><small class="muted">← → troca o clube · ↑ ↓ troca a divisão · Enter seleciona · Esc volta</small><div class="actions">' +
      btn('Voltar', 'pick-cancel', '') + btn('Selecionar', 'pick-confirm', '', 'primary', !club) + '</div></footer></section></main>';
  }
  function mobileSetupFrame(title, content, footer) {
    return '<main class="ms-setup"><section class="ms-panel"><header class="ms-head">' + logo() +
      '<small>Temporada ' + V2.YEAR + '</small><h1>' + title + '</h1></header>' +
      content + '<footer class="ms-footer">' + footer + '</footer></section></main>';
  }
  const setupTabs = { leagues: 'Ligas', coaches: 'Treinadores', options: 'Opções' };
  const setupPanel = () => draft.panel || 'coaches';
  function mobileLeagueCards(leagues) {
    const query = plain(draft.leagueQuery || '').trim();
    const matches = leagues.filter(league => plain(league.name + ' ' + league.country).includes(query));
    const pageSize = BRASFCMobile.layout === 'land' ? 4 : 6;
    const last = Math.max(0, Math.ceil(matches.length / pageSize) - 1);
    const page = Math.min(draft.leaguePage || 0, last);
    draft.leaguePage = page;
    const cards = matches.slice(page * pageSize, (page + 1) * pageSize).map(league => {
      const selected = draft.countries.includes(league.country);
      return '<label class="ms-league' + (selected ? ' on' : '') + '"><input type="checkbox" data-input="country" value="' + esc(league.country) + '"' +
        (selected ? ' checked' : '') + '><span><b>' + esc(league.name) + '</b><small>' + count(league.divisions.length, 'divisão', 'divisões') + '</small></span></label>';
    }).join('');
    return '<div class="ms-leagues">' + (cards || '<p class="muted">Nenhum país encontrado.</p>') + '</div>' +
      '<div class="ms-page">' + btn('‹', 'setup-league-page', -1, 'small', !page, ' aria-label="Página anterior"') +
      '<span aria-live="polite">' + (page + 1) + ' / ' + (last + 1) + '</span>' +
      btn('›', 'setup-league-page', 1, 'small', page === last, ' aria-label="Próxima página"') + '</div>';
  }
  function mobileCreation(leagues, chosen, clubs, competitions) {
    const mode = setupPanel(), i = draft.coachIndex || 0;
    const coach = draft.coaches[i], total = draft.coaches.length;
    const tabs = Object.entries(setupTabs).map(([id, label]) =>
      btn(label, 'setup-panel', id, 'ms-tab', false, id === mode ? ' aria-current="true"' : '')).join('');
    let panel;
    if (mode === 'leagues') {
      panel = '<div class="ms-league-top"><input type="search" data-input="setup-league-search" aria-label="Buscar país" placeholder="Buscar país" value="' +
        esc(draft.leagueQuery || '') + '">' + btn('Todas', 'all-countries', '1', 'small') + btn('Limpar', 'all-countries', '0', 'small') + '</div>' +
        '<div id="ms-league-results">' + mobileLeagueCards(leagues) + '</div>';
    } else if (mode === 'options') {
      panel = '<div class="ms-options">' + databaseBox(true) + competitions + '</div>';
    } else {
      panel = '<div class="ms-coach"><div class="ms-page">' + btn('‹', 'setup-coach-page', -1, 'small', !i, ' aria-label="Treinador anterior"') +
        '<b>Treinador ' + (i + 1) + ' / ' + total + '</b>' +
        btn('›', 'setup-coach-page', 1, 'small', i === total - 1, ' aria-label="Próximo treinador"') + '</div>' +
        '<label class="field">Nome<input data-input="coach-name" data-index="' + i + '" maxlength="50" value="' + esc(coach.name) +
        '" placeholder="Seu nome"></label>' + pickChip(coach, i) + '<div class="ms-coach-actions">' +
        (total < coachLimit() && total < clubs.length ? btn('+ Treinador', 'add-coach', '', 'small') : '') +
        (total > 1 ? btn('Remover', 'remove-coach', i, 'small') : '') + '</div></div>';
    }
    return mobileSetupFrame('Nova carreira', '<nav class="ms-tabs" aria-label="Configuração da carreira">' + tabs + '</nav><div class="ms-content">' + panel +
      '</div><p class="ms-summary"><b>' + count(chosen.length, 'país', 'países') + '</b> · ' +
      count(chosen.reduce((sum, league) => sum + league.divisions.length, 0), 'divisão', 'divisões') + ' · ' +
      count(clubs.length, 'clube', 'clubes') + '</p>',
      btn('Voltar', 'route', 'home') + btn('Iniciar carreira', 'start', '', 'primary'));
  }
  function creation() {
    if (draft.picker) return picker();
    const mobile = Boolean(window.BRASFCMobile?.layout);
    const catalog = activeCatalog();
    const leagues = Object.values(catalog.leagues).sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
    const chosen = draft.countries.map(code => catalog.leagues[code]).filter(Boolean);
    const clubs = Object.values(catalog.clubs).filter(club => draft.countries.includes(club.country));
    // Competições: as continentais e o Mundial sempre; estaduais, regionais e seleções só com patch que traga os dados.
    const options = draft.options ||= V2.defaultOptions();
    const withNations = Object.values(catalog.clubs).some(club => club.players.some(player => player.nat));
    const check = (input, value, on, label, blocked) => '<label class="check' + (blocked ? ' off' : '') + '"><input type="checkbox" data-input="' + input + '" value="' + esc(value) + '"' +
      (on && !blocked ? ' checked' : '') + (blocked ? ' disabled' : '') + '> ' + esc(label) + '</label>';
    const competitions = '<section class="group"><h2>Competições</h2>' +
      '<p class="hint">Copas nacionais, Libertadores (com a Pré), Sul-Americana, Liga dos Campeões, Liga Europa e o Mundial de Clubes. Os clubes dos países que não estão na carreira entram só nas copas continentais, sem treinador humano.</p>' +
      '<div class="option-checks">' + check('opt-selecoes', '1', options.selecoes, 'Seleções e Copa do Mundo', !withNations) + '</div>' +
      (!withNations ? '<p class="hint">Seleções precisam da nacionalidade dos jogadores (o banco oficial do Brasfoot Next traz).</p>' : '') + '</section>';
    if (mobile) return mobileCreation(leagues, chosen, clubs, competitions);
    const clubCount = code => Object.values(catalog.clubs).filter(club => club.country === code).length;
    const countries = '<section class="group"><div class="group-head"><h2>Ligas nacionais</h2><div class="actions">' +
      btn('Marcar todas', 'all-countries', '1', 'small') + btn('Limpar', 'all-countries', '0', 'small') + '</div></div>' +
      '<div class="table-wrap tall"><table class="grid-table"><thead><tr><th>Jogar</th><th>País</th><th class="num">Divisões</th><th class="num">Times</th></tr></thead><tbody>' +
      leagues.map(league => '<tr><td><input type="checkbox" data-input="country" aria-label="Jogar ' + esc(league.name) + '" value="' + esc(league.country) + '"' +
        (draft.countries.includes(league.country) ? ' checked' : '') + '></td><td>' + esc(league.name) + '</td><td class="num">' + league.divisions.length +
        '</td><td class="num">' + clubCount(league.country) + '</td></tr>').join('') + '</tbody></table></div></section>';
    const coaches = '<section class="group"><div class="group-head"><h2>Treinadores</h2>' +
      (draft.coaches.length < coachLimit() && draft.coaches.length < clubs.length ? btn('+ Adicionar', 'add-coach', '', 'small') : '') + '</div>' +
      draft.coaches.map((coach, i) => '<div class="coach-row"><span class="coach-n">' + (i + 1) + '</span>' +
        '<label class="field">Nome<input data-input="coach-name" data-index="' + i + '" maxlength="50" value="' + esc(coach.name) + '" placeholder="Seu nome"></label>' +
        pickChip(coach, i) + (i ? btn(icon('close', 16), 'remove-coach', i, 'icon-only', false, ' aria-label="Remover treinador"') : '<span></span>') + '</div>').join('') +
      '<p class="hint">Até dez treinadores no mesmo computador. A rodada é jogada depois que todos confirmam o time.</p></section>';
    const summary = '<section class="group"><h2>Resumo</h2><ul class="facts">' +
      [['Países', chosen.length], ['Divisões', chosen.reduce((sum, league) => sum + league.divisions.length, 0)], ['Clubes', clubs.length],
        ['Jogadores', clubs.reduce((sum, club) => sum + club.players.length, 0)]]
        .map(([label, value]) => '<li><span>' + label + '</span><b>' + fmt(value) + '</b></li>').join('') + '<li><span>Temporada de início</span><b>' + V2.YEAR + '</b></li>' +
      '</ul><p class="hint">Banco: ' + esc(catalog.name) + '.</p></section>';
    return '<main class="menu-screen"><section class="dialog-page wide"><header class="dialog-head">' + logo() + '<h1>Configurações iniciais</h1>' + themeToggle() + '</header>' +
      '<div class="setup-grid">' + '<div class="stack">' + databaseBox() + countries + '</div><div class="stack">' + coaches + competitions + summary + '</div></div>' +
      '<footer class="dialog-foot">' + btn('« Voltar ao início', 'route', 'home') + btn('Iniciar jogo »', 'start', '', 'primary') + '</footer></section></main>';
  }
  function saveList() {
    return frame('Carregar jogo', '<div class="group"><div class="group-head"><h2>Jogos salvos neste aparelho</h2><div class="actions">' +
      btn('Importar backup', 'choose-backup', '', 'small') + (window.BrasfcOnline ? btn('Nuvem', 'online', '', 'small') : '') + btn('Novo jogo', 'new', '', 'small primary') + '</div></div>' +
      '<input type="file" id="backup" data-input="backup" accept=".json,application/json" hidden>' +
      (saves.length ? '<div class="save-list">' + saves.map(save =>
        '<div class="save-row"><div><b>' + esc(save.label) + '</b><small>Temporada ' + save.year + ' · Semana ' + save.week + ' · ' +
        count(save.coaches, 'treinador', 'treinadores') + ' · ' + esc(new Date(save.updated).toLocaleString('pt-BR')) +
        '</small></div><div class="actions">' + btn('Jogar', 'load', save.id, 'primary small') + btn('Exportar', 'backup', save.id, 'small') +
        btn('Excluir', 'delete', save.id, 'small danger') + '</div></div>').join('') + '</div>' :
        '<p class="empty">Nenhuma carreira salva neste computador.</p>') + '</div>');
  }
  function patches() {
    const catalog = activeCatalog();
    const [countries, divisions, clubs, players] = stats(catalog);
    return frame('Banco de dados e patches', '<div class="two-col"><section class="group"><h2>' + esc(catalog.name) + '</h2><p class="hint">' +
      esc(catalog.source) + ' · Versão ' + esc(catalog.version) + '</p><ul class="facts"><li><span>Países</span><b>' + fmt(countries) +
      '</b></li><li><span>Divisões</span><b>' + fmt(divisions) + '</b></li><li><span>Clubes</span><b>' + fmt(clubs) + '</b></li><li><span>Jogadores</span><b>' + fmt(players) + '</b></li></ul>' +
      (imported?.simplified ? '<p class="hint">' + count(imported.simplified, 'divisão teve', 'divisões tiveram') + ' regras especiais convertidas para pontos corridos.</p>' : '') +
      (imported?.reservePlayers ? '<p class="hint">' + count(imported.reservePlayers, 'reserva fictício completou', 'reservas fictícios completaram') + ' os elencos com posições faltando.</p>' : '') +
      (imported?.catalog?.sponsors?.length ? '<p class="hint">' + count(imported.catalog.sponsors.length, 'patrocinador licenciado', 'patrocinadores licenciados') + ' no pacote.</p>' : '') +
      (imported?.skippedSponsors ? '<p class="hint">' + count(imported.skippedSponsors, 'patrocinador ficou', 'patrocinadores ficaram') + ' de fora por não declarar licença de uso.</p>' : '') +
      (imported ? btn('Voltar ao banco BRASFC V2', 'reset-pack', '', 'small', importing) : '') + '</section>' +
      '<section class="group"><h2>Adicionar dados</h2><p class="hint">Importe um ZIP no formato Brasfoot Next ou baixe o banco da fonte oficial. O banco ativo entra nas novas carreiras.</p>' +
      '<div class="actions spaced">' + btn('Importar ZIP', 'choose-pack', '', 'primary', importing) + btn('Baixar banco do Next', 'official', '', '', importing) +
      '</div><input type="file" id="pack-input" data-input="pack" accept=".zip,application/zip" multiple hidden>' +
      (packProgress ? '<p class="hint" role="status">' + esc(packProgress) + '</p>' : '') +
      '<p class="hint"><small>Fonte do banco opcional <a href="https://github.com/Brasfoot-Next/database" target="_blank" rel="noopener">Brasfoot Next</a> · CC BY-SA 4.0</small></p></section></div>');
  }

  /* ---------- dados derivados da carreira ---------- */
  // Escala de força exibida: o jogo por dentro (motor, preços, salários, base) segue calibrado como antes;
  // na tela, força e atributos aparecem 12 pontos abaixo, mais perto da escala do Brasfoot.
  const FORCE_SHIFT = 12;
  const F = value => value === '' || value == null ? '' : Math.max(1, Math.round(Number(value)) - FORCE_SHIFT);
  const attrCache = new WeakMap();
  function attrs(player) {
    const key = player.id + '|' + player.skill + '|' + player.pos + '|' + player.preferredSide;
    const cached = attrCache.get(player);
    if (cached?.key === key) return cached.value;
    const value = V2.attributes(player);
    attrCache.set(player, { key, value });
    return value;
  }
  function clubResults(club) {
    return career.results.filter(result => result.home === club.id || result.away === club.id);
  }
  function outcome(result, clubId) {
    if (result.winner === clubId) return 'V';
    if (result.winner && result.winner !== clubId) return 'D';
    return 'E';
  }
  function upcoming(club, limit = 3) {
    if (career.complete) return [];
    return [...V2.cupFixtures(career, true), ...career.fixtures].filter(fixture => fixture.week >= career.week && (fixture.home === club.id || fixture.away === club.id))
      .sort((a, b) => a.week - b.week).slice(0, limit);
  }
  // Rodada da competição (não a semana do calendário): na liga, conta as datas da liga até o jogo; na copa, a fase.
  const leagueWeeks = new WeakMap();
  function fixtureRound(match) {
    if (match.cup) return match.stage || '';
    let calendar = leagueWeeks.get(career);
    if (calendar?.year !== career.year) {
      calendar = { year: career.year, competitions: new Map() };
      leagueWeeks.set(career, calendar);
    }
    let weeks = calendar.competitions.get(match.comp);
    if (!weeks) {
      weeks = [...new Set(career.fixtures.filter(entry => entry.comp === match.comp).map(entry => entry.week))].sort((a, b) => a - b);
      calendar.competitions.set(match.comp, weeks);
    }
    const index = weeks.indexOf(match.week);
    return index >= 0 ? (index + 1) + 'ª rodada' : '';
  }
  function compName(match) {
    return match.cup ? career.cups[match.comp]?.name || 'Copa' : career.leagues[match.comp]?.name || '';
  }
  function standing(club) {
    const league = leagueOf(club);
    const rows = V2.sortTable(league.table, career.clubs, league.rulesEdition);
    const rank = rows.findIndex(entry => entry.id === club.id) + 1;
    const expected = Object.keys(league.table).map(id => career.clubs[id]).sort((a, b) => b.strength - a.strength).findIndex(entry => entry.id === club.id) + 1;
    return { league, rows, rank, expected, size: rows.length };
  }
  const OFFICE_LABEL = { board: 'Diretoria', fans: 'Torcida', press: 'Imprensa', squad: 'Elenco' };
  function officeMeters(office) {
    const bar = value => '<i class="om-bar"><i style="width:' + Math.max(2, Math.min(100, value)) + '%;background:' + (value >= 60 ? 'var(--ok, #6ad08a)' : value >= 40 ? '#e6c35a' : '#e8665f') + '"></i></i>';
    return '<div class="office-meters">' + ['board', 'fans', 'press', 'squad'].map(key => '<div><span>' + OFFICE_LABEL[key] + '</span>' + bar(office[key]) + '<b>' + office[key] + '</b></div>').join('') + '</div>';
  }
  function confidence(club) {
    const index = career.coaches.findIndex(coach => coach.clubId === club.id), office = index >= 0 && V2.officeView(career, index);
    if (office) return { board: office.board, fans: office.fans, office };
    return { board: V2.boardConfidence(career, club.id), fans: fanEstimate(club) };
  }
  // Humor da torcida sem gabinete aberto: forma recente, posição contra a expectativa e preço do ingresso.
  function fanEstimate(club) {
    const { rank, expected, size } = standing(club);
    const games = leagueOf(club).table[club.id].games;
    const form = clubResults(club).slice(-5).map(result => outcome(result, club.id));
    const formScore = form.reduce((sum, item) => sum + (item === 'V' ? 6 : item === 'E' ? 1 : -6), 0);
    const weight = Math.min(1, games / Math.max(4, size - 1));
    const ticket = Math.max(-15, Math.min(8, (V2.ticketBase(club) / V2.ticketPrice(club) - 1) * 20));
    const debt = (club.loans || []).reduce((sum, loan) => sum + loan.principal + loan.interest, 0);
    return Math.round(Math.max(5, Math.min(100, 78 + formScore + (expected - rank) * 4 * weight + ticket)));
  }
  // Clima do clube no online: só lê o estado (não abre gabinete nem reunião aqui, para não sair do estado do servidor).
  function ogClimate(club) {
    const coach = career.coaches[online?.index ?? career.activeCoach];
    const o = coach?.office?.clubId === club.id ? coach.office : null;
    const a = V2.tacticAffinity ? V2.tacticAffinity(career, club, V2.lineUp(club)) : null;
    const rows = [
      ['board', 'Diretoria', Math.round(o ? o.board : V2.boardConfidence(career, club.id)), 'Confiança no seu trabalho'],
      ['fans', 'Torcida', Math.round(o ? o.fans : fanEstimate(club)), 'Humor das arquibancadas'],
      o && ['press', 'Imprensa', Math.round(o.press), 'Como a mídia fala de você'],
      o && ['squad', 'Vestiário', Math.round(o.squad), 'Clima com os jogadores'],
      a && ['sync', 'Entrosamento', a.sync, 'Time acostumado com a ' + liveFormationName(club.tactic.formation)],
      a && ['know', 'Afinidade tática', a.total, 'Seu conhecimento + entrosamento' + (a.points ? ' · +' + String(a.points).replace('.', ',') + ' nos atributos' : '')],
    ].filter(Boolean);
    const tone = v => v >= 65 ? 'ok' : v >= 40 ? 'mid' : 'bad';
    const word = v => v >= 80 ? 'Ótima' : v >= 65 ? 'Boa' : v >= 40 ? 'Regular' : v >= 25 ? 'Baixa' : 'Crítica';
    return '<section class="og-panel og-climate"><header><h2>Clima do clube</h2>' + (coach?.warned ? '<span class="og-pill warn">Ultimato da diretoria</span>' : '') + '</header><ul>' +
      rows.map(([key, label, value, hint]) => '<li class="t-' + tone(value) + '"><div><b>' + label + '</b><small>' + esc(hint) + '</small></div><span class="og-cl-val"><b>' + value + '%</b><small>' + word(value) + '</small></span><i class="og-cl-bar"><i style="width:' + Math.max(3, Math.min(100, value)) + '%"></i></i></li>').join('') +
      '</ul></section>';
  }
  /* ---------- Imersão online: situação no cargo, notícias, atividades e negócios concluídos ----------
     Tudo lido do estado oficial (career.feed, marketLedger, boardStatus); nenhum texto é inventado na interface. */
  let feedFilter = 'all', feedMore = false, dealFilter = 'all';
  const FEED_KINDS = { mercado: 'Mercado', reforco: 'Reforço', torcida: 'Torcida', jogo: 'Resultado', goleada: 'Goleada', classico: 'Clássico', zebra: 'Zebra', duelo: 'Duelo', copa: 'Copa',
    fase: 'Boa fase', crise: 'Crise', titulo: 'Título', tecnico: 'Treinador', diretoria: 'Diretoria' };
  const FEED_GROUPS = { all: null, jogos: ['jogo', 'goleada', 'classico', 'zebra', 'duelo', 'copa', 'fase', 'crise', 'titulo'], mercado: ['mercado', 'reforco', 'torcida'], tecnicos: ['tecnico'], diretoria: ['diretoria'] };
  const feedWhen = entry => entry.y === career.year ? dateOf(entry.w) : String(entry.y);
  function onlineHosts() { return new Map((online?.summary?.coaches || []).map(host => [host.index, host])); }
  // Treinador do clube na tabela: humano (com indicador online) ou da IA.
  function coachTag(clubId) {
    if (!online) return '';
    const index = career.coaches.findIndex(coach => coach.clubId === clubId);
    if (index >= 0) { const host = onlineHosts().get(index); return '<span class="og-ctag is-h' + (host?.online ? ' on' : '') + '" title="Treinador humano' + (host?.online ? ' · online agora' : '') + '"><i aria-hidden="true"></i>' + esc(career.coaches[index].name) + '</span>'; }
    const manager = career.clubs[clubId]?.manager;
    return manager ? '<span class="og-ctag">' + esc(manager.name) + '</span>' : '';
  }
  function ogBoard(club) {
    const status = V2.boardStatus?.(career, online.index);
    if (!status) return '';
    const coach = career.coaches[online.index], office = coach?.office?.clubId === club.id ? coach.office : null;
    const tone = status.risk >= 75 ? 'bad' : status.risk >= 50 ? 'warn' : status.risk >= 25 ? 'mid' : 'ok';
    const u = status.ultimatum;
    const ultimatum = u ? '<div class="og-ult"><header><b>' + icon('bell', 16) + 'Ultimato da diretoria</b><small>' + esc(u.text) + '</small></header>' +
      '<div class="og-ult-bar" role="progressbar" aria-valuemin="0" aria-valuemax="' + u.need + '" aria-valuenow="' + Math.min(u.need, u.got || 0) + '"><i style="width:' + Math.min(100, Math.round((u.got || 0) / u.need * 100)) + '%"></i></div>' +
      '<div class="og-ult-facts"><span><b>' + (u.got || 0) + '/' + u.need + '</b> pontos</span><span><b>' + (u.played || 0) + '/' + u.games + '</b> jogos</span><span><b>' + u.left + '</b> ' + (u.left === 1 ? 'jogo restante' : 'jogos restantes') + '</span></div>' +
      '<p class="og-dim">' + esc(u.why || '') + ' Cumprir a meta devolve a confiança; falhar significa demissão.</p></div>' : '';
    const review = status.review ? '<div class="og-review"><header><b>' + (status.review.deep ? 'Avaliação de meio de temporada' : 'Última avaliação') + '</b><span class="og-pill ' + (status.review.grade === 'excelente' || status.review.grade === 'dentro' ? 'ok' : 'warn') + '">' + esc(status.review.label) + '</span></header><ul>' +
      status.review.items.map(item => '<li>' + esc(item) + '</li>').join('') + '</ul></div>' : '';
    const log = (office?.log || []).slice(0, 3);
    return '<section class="og-panel og-board t-' + tone + '"><header><h2>Situação no cargo</h2><span class="og-pill ' + (tone === 'ok' ? 'ok' : tone === 'mid' ? '' : 'warn') + '">Risco ' + esc(status.riskLabel.toLowerCase()) + '</span></header>' +
      '<div class="og-board-top"><div class="og-risk" style="--v:' + status.risk + '"><b>' + status.risk + '%</b><small>risco de demissão</small></div><div class="og-board-facts">' +
      '<div><small>Confiança da diretoria</small><b>' + esc(status.level) + ' · ' + status.board + '%</b></div>' +
      '<div><small>Meta da temporada</small><b>' + esc(status.goal?.text || 'Campanha digna') + '</b></div>' +
      '<div><small>Zona de perigo</small><b>abaixo de ' + status.line + '%</b></div></div></div>' + ultimatum + review +
      (log.length ? '<ul class="og-board-log">' + log.map(entry => '<li><small>' + esc(entry.year === career.year ? dateOf(entry.week) : String(entry.year)) + '</small><span>' + esc(entry.text) + '</span></li>').join('') + '</ul>' : '') + '</section>';
  }
  function ogNews(club) {
    const list = (career.feed || []).filter(entry => entry.h).slice(0, 40);
    const picked = [...list.filter(entry => entry.hu), ...list.filter(entry => !entry.hu)].slice(0, 5).sort((a, b) => b.id - a.id);
    const card = (entry, top) => { const team = career.clubs[entry.c?.[0]];
      return '<article class="og-news-card t-' + esc(entry.tone || 'neutro') + (entry.c?.includes(club.id) ? ' mine' : '') + (top ? ' top' : '') + '"><header>' + (team ? crest(team, top ? 'small' : 'tiny') : '') + '<span class="og-tag">' + esc(FEED_KINDS[entry.k] || 'Notícia') + '</span><small>' + esc(feedWhen(entry)) + '</small></header>' +
        '<h3>' + esc(entry.h) + '</h3>' + (entry.b ? '<p>' + esc(entry.b) + '</p>' : '') + '</article>'; };
    return '<section class="og-sec og-news"><header><h2>Central de notícias</h2><small>' + list.length + '</small></header>' + (picked.length ? '<div class="og-news-grid">' + picked.map((entry, i) => card(entry, i === 0)).join('') + '</div>' :
      '<p class="og-empty-note">As notícias aparecem conforme a carreira acontece: resultados, transferências, demissões e decisões da diretoria.</p>') + '</section>';
  }
  function ogFeed(club) {
    const kinds = FEED_GROUPS[feedFilter];
    const all = (career.feed || []).filter(entry => !kinds || kinds.includes(entry.k));
    const shown = all.slice(0, feedMore ? 40 : 12);
    const chips = [['all', 'Tudo'], ['jogos', 'Jogos'], ['mercado', 'Mercado'], ['tecnicos', 'Treinadores'], ['diretoria', 'Diretoria']].map(([id, label]) =>
      '<button type="button" class="og-chip' + (feedFilter === id ? ' on' : '') + '" aria-pressed="' + (feedFilter === id) + '" data-action="og-feed" data-value="' + id + '">' + label + '</button>').join('');
    return '<section class="og-panel og-feed"><header><h2>Central de atividades</h2></header><div class="og-chips">' + chips + '</div>' +
      (shown.length ? '<ol class="og-feed-list">' + shown.map(entry => { const team = career.clubs[entry.c?.[0]];
        return '<li class="t-' + esc(entry.tone || 'neutro') + (entry.hu ? ' hu' : '') + (entry.c?.includes(club.id) ? ' mine' : '') + '"><i aria-hidden="true"></i>' + (team ? crest(team, 'tiny') : '<span class="crest-free"></span>') +
          '<span><b>' + esc(entry.t) + '</b><small>' + esc(FEED_KINDS[entry.k] || '') + ' · ' + esc(feedWhen(entry)) + '</small></span></li>'; }).join('') + '</ol>' +
        (all.length > shown.length || feedMore ? btn(feedMore ? 'Mostrar menos' : 'Ver mais (' + Math.min(40, all.length) + ')', 'og-feed-more', '', 'small ghost og-feed-toggle') : '')
        : '<p class="og-empty-note">Nada registrado ainda' + (kinds ? ' nesta categoria' : '') + '. O feed é preenchido a cada rodada jogada.</p>') + '</section>';
  }
  // Mercado · Concluídas: negócios fechados com origem, destino, valor, data e treinador responsável. Negociações em
  // andamento não aparecem aqui (continuam privadas em Propostas).
  function ogDeals(club) {
    const rows = career.marketLedger.filter(entry => dealFilter === 'mine' ? entry.from === club.id || entry.to === club.id : dealFilter === 'hu' ? entry.hb || entry.hs : true);
    const chips = [['all', 'Todas'], ['hu', 'Entre treinadores da liga'], ['mine', 'Meu clube']].map(([id, label]) =>
      '<button type="button" class="og-chip' + (dealFilter === id ? ' on' : '') + '" aria-pressed="' + (dealFilter === id) + '" data-action="og-deal" data-value="' + id + '">' + label + '</button>').join('');
    const who = (name, human) => name ? '<span class="og-ctag' + (human ? ' is-h' : '') + '">' + (human ? '<i aria-hidden="true"></i>' : '') + esc(name) + '</span>' : '';
    const side = id => { const team = career.clubs[id] || (id && V2.worldClub?.(career, id)); return team ? crest(team, 'tiny') + '<span>' + esc(team.name) + '</span>' : '<span class="og-dim">Sem clube</span>'; };
    return '<div class="og-chips og-deal-chips">' + chips + '</div>' + (rows.length ? '<ul class="og-deals">' + rows.slice(0, 60).map(entry =>
      '<li class="' + (entry.to === club.id ? 'in' : entry.from === club.id ? 'out' : '') + '"><div class="og-deal-main"><b>' + esc(entry.name) + '</b><small>' + (entry.year && entry.year !== career.year ? entry.year + ' · ' : '') + esc(dateOf(entry.week)) + (entry.loan ? ' · empréstimo' : entry.swap ? ' · parte de troca' : entry.free ? ' · sem custo' : '') + '</small></div>' +
        '<div class="og-deal-path"><span class="og-deal-club">' + side(entry.from) + '</span><span class="og-deal-arrow" aria-hidden="true">→</span><span class="og-deal-club">' + side(entry.to) + '</span></div>' +
        '<div class="og-deal-side"><b>' + (entry.price ? 'R$ ' + esc(short(entry.price)) : entry.free ? 'Livre' : '—') + '</b>' + (entry.by ? '<small>por ' + who(entry.by, entry.hb) + '</small>' : '') + '</div></li>').join('') + '</ul>'
      : '<p class="og-empty-note">Nenhum negócio concluído' + (dealFilter === 'all' ? '' : ' neste filtro') + '.</p>');
  }
  function objectives(club) {
    const { expected, size, rank, league } = standing(club);
    const target = Math.min(size, Math.max(1, expected + 1));
    const list = [];
    const index = career.coaches.findIndex(coach => coach.clubId === club.id), office = index >= 0 && V2.officeView(career, index);
    if (office?.goal) list.push({ text: office.goal.text + (office.goal.promised ? ' (prometido)' : ''), done: rank <= office.goal.rank });
    else if (club.division > 1) list.push({ text: 'Brigar pelo acesso', done: rank <= 2 });
    else if (expected <= 2) list.push({ text: 'Ser campeão da ' + league.name, done: rank === 1 });
    else list.push({ text: 'Terminar entre os ' + target + ' primeiros', done: rank <= target });
    for (const promise of office?.promises || []) if (promise.kind === 'pontos') list.push({ text: 'Promessa: ' + promise.text + (promise.done == null ? '' : promise.done ? ' ✓' : ' ✗'), done: promise.done === true });
    if (league.relegated && office?.goal?.kind !== 'permanencia') list.push({ text: 'Evitar o rebaixamento', done: rank <= size - league.relegated });
    const cup = career.cups[club.country];
    if (cup?.phases) list.push({ text: 'Avançar na ' + cup.name.split(' · ')[0], done: cupPhaseOf(cup, club.id) >= 1 || cup.champion === club.id });
    else if (cup) list.push({ text: 'Avançar na ' + cup.name.split(' · ')[0], done: cup.teams.includes(club.id) && cup.stage > 0 });
    // Copa continental: passar da fase de grupos (ou da primeira fase do mata-mata).
    const continental = Object.values(career.cups).find(entry => ['continental', 'segunda'].includes(entry.kind) && (entry.entrants || []).includes(club.id));
    if (continental) list.push({ text: 'Passar da primeira fase da ' + continental.name, done: cupPhaseOf(continental, club.id) >= 1 || continental.champion === club.id });
    return list;
  }
  function stars(club) {
    const sorted = club.players.map(player => player.skill).sort((a, b) => b - a);
    return sorted[Math.max(0, Math.floor(sorted.length * .2) - 1)] ?? 999;
  }
  function squadValue(club) { return club.players.reduce((sum, player) => sum + V2.playerPrice(player), 0); }
  function findPlayer(clubId, playerId) {
    return (career.clubs[clubId] || V2.worldClub(career, clubId))?.players.find(player => player.id === playerId) || null;
  }

  /* ---------- carreira: moldura ---------- */
  const views = {
    squad: ['Elenco', 'squad'], lineup: ['Escalação', 'lineup'], agenda: ['Agenda', 'agenda'], tables: ['Competições', 'tables'],
    teams: ['Times', 'teams'], market: ['Mercado', 'market'], training: ['CT', 'training'], base: ['Base', 'base'], finances: ['Finanças', 'finances'], ranking: ['Ranking', 'ranking'], history: ['História', 'history']
  };
  const MAIN_TABS = ['squad', 'lineup', 'tables', 'market', 'jobs'];
  // Rótulo curto na barra do celular (o nome inteiro não cabe embaixo do ícone).
  const SHORT_TABS = { tables: 'Tabelas' };
  // Treinador sem clube: propostas, tabelas e história.
  const freeViews = { jobs: ['Propostas', 'mail'], tables: ['Competições', 'tables'], ranking: ['Ranking', 'ranking'], history: ['História', 'history'] };
  function careerTools(club) {
    return '<nav class="tools" aria-label="Carreira">' + Object.entries(club ? { ...views, ...(myNation() ? { nation: ['Seleção', 'teams'] } : {}) } : freeViews).map(([id, [title, ico]]) =>
        '<button type="button" class="tool' + (MAIN_TABS.includes(id) ? '' : ' tool-extra') + '" data-umx-press data-action="view" data-value="' + id + '"' + (view === id ? ' aria-current="page"' : '') + '>' +
        icon(ico, 22) + '<span' + (SHORT_TABS[id] ? ' data-short="' + SHORT_TABS[id] + '"' : '') + '>' + title + '</span></button>').join('') +
      (club ? '<span class="tool-sep" aria-hidden="true"></span><button type="button" class="tool tool-extra tool-stadium" data-umx-press data-action="view" data-value="stadium"' + (view === 'stadium' ? ' aria-current="page"' : '') + '>' + icon('stadium', 22) + '<span>Estádio</span></button>' : '') +
      '<button type="button" class="tool tool-extra" data-action="options">' + icon('options', 22) + '<span>Opções</span></button>' +
      '<button type="button" class="tool tool-extra" data-action="screen-ui">' + icon('play', 22) + '<span>Tela de jogo</span></button>' +
      // Celular: o menu principal fica no painel "Mais" (a marca some da barra).
      '<button type="button" class="tool tool-extra tool-mob" data-action="menu">' + icon('home', 22) + '<span>Menu principal</span></button>' +
      // No celular, as abas menos usadas ficam no "Mais" (src/mobile.js abre a grade com todas).
      '<button type="button" class="tool tool-more" data-mobile="more" aria-expanded="false" aria-haspopup="dialog"' + (MAIN_TABS.includes(view) ? '' : ' data-on="1"') + ' aria-label="Mais telas">' + icon('more', 22) + '<span>Mais</span></button></nav>';
  }
  // Calendário: a temporada do mundo tem uma data a cada poucos dias (ligas, copas e a Copa do Mundo de todos os
  // países). Para o treinador mostramos a data e a rodada do campeonato dele, não "semana 40 de 99".
  const roundMemo = new Map();
  function leagueRound(leagueId, week) {
    if (!leagueId || !career.leagues?.[leagueId]) return null;
    const key = career.year + '|' + leagueId + '|' + career.fixtures.length;
    let weeks = roundMemo.get(key);
    if (!weeks) {
      weeks = [...new Set(career.fixtures.filter(fixture => fixture.comp === leagueId).map(fixture => fixture.week))].sort((a, b) => a - b);
      roundMemo.clear(); roundMemo.set(key, weeks);
    }
    if (!weeks.length) return null;
    const done = weeks.filter(item => item <= week).length;
    return { n: Math.max(1, done), total: weeks.length, over: week > weeks.at(-1) };
  }
  function dateOf(week) {
    try {
      return new Date(V2.dayDate(career, week, 0) + 'T12:00:00Z').toLocaleDateString('pt-BR', { day: 'numeric', month: 'short', timeZone: 'UTC' }).replace('.', '');
    } catch { return 'data ' + week; }
  }
  function calendarLine(week, { club = null, comp = null } = {}) {
    const date = dateOf(week);
    const leagueId = comp && career.leagues?.[comp] ? comp : club ? Object.values(career.leagues || {}).find(league => league.table?.[club.id])?.id : null;
    const round = leagueRound(leagueId, week);
    return date + (round ? round.over ? ' · campeonato encerrado' : ' · Rodada ' + round.n + ' de ' + round.total : '');
  }
  function toolbar(club, navigation) {
    const ready = career.ready.length;
    const label = career.complete ? 'Nova temporada' : online ? (online.summary?.mode === 'agendado' ? 'Confirmar time' : 'Estou pronto') : ready + 1 < career.coaches.length ? 'Passar a vez' : club ? 'Jogar rodada' : 'Simular rodada';
    return '<header class="toolbar"><button type="button" class="tool-brand" data-action="menu" aria-label="Menu principal" data-tip="Menu principal"><span class="mark">B</span></button>' +
      // Celular: o painel do clube vira uma gaveta aberta por este botão.
      (club ? '<button type="button" class="tool-club" data-action="drawer" aria-label="Painel do clube" style="--club:' + (/^#[0-9a-f]{6}$/i.test(club.color) ? club.color : '#1c7f6c') + '">' + crest(club, 'small') + '<span><b>' + esc(club.name) + '</b><small>' + short(club.budget) + '</small></span></button>' :
        '<button type="button" class="tool-club" data-action="drawer" aria-label="Painel do treinador">' + icon('lineup', 24) +
        '<span><b>' + esc(career.coaches[career.activeCoach].name) + '</b><small>Sem clube</small></span></button>') +
      navigation +
      '<div class="tool-status"><span class="date"><b>' + career.year + '</b> · ' + (career.complete ? 'Temporada encerrada' : calendarLine(career.week, { club })) + '</span>' +
      '<span class="market-chip' + (career.complete ? ' closed' : '') + '">' + (career.complete ? 'Mercado fechado' : 'Mercado aberto') + '</span></div>' +
      themeToggle() + btn(icon('play', 16) + ' ' + label, career.complete ? 'next-season' : 'advance', '', 'primary play') + '</header>';
  }
  function onlineCountdown() {
    if (online?.summary?.live?.active) return 'RODADA AO VIVO';
    const target = online?.summary?.nextRoundAt;
    if (!target) {
      const phone = document.documentElement.dataset.mob === 'port';
      if (online?.summary?.mode !== 'classico') return phone ? 'Sem horário' : 'Aguardando calendário';
      const hosts = online.summary.coaches || [];
      return phone ? 'Prontos ' + hosts.filter(h => h.ready).length + '/' + hosts.length : 'Quando todos estiverem prontos';
    }
    const left = Math.max(0, Math.ceil((target - Date.now()) / 1000));
    const pad = n => String(n).padStart(2, '0');
    return pad(Math.floor(left / 3600)) + ':' + pad(Math.floor(left / 60) % 60) + ':' + pad(left % 60);
  }
  // Encerramento em partes: confere a sala até a temporada nova começar.
  function onlineEndWatch(id, tries = 0) {
    setTimeout(async () => {
      if (online?.id !== id || tries > 120) return;
      try {
        const sum = await OC().summary?.(id);
        if (sum && online?.id === id) { online.summary = { ...online.summary, ...sum }; if (!sum.seasonEnding) { await onlineCatchUp(); render(); announce('Temporada ' + sum.year + ' começou.'); return; } }
      } catch {}
      onlineEndWatch(id, tries + 1);
    }, 2000);
  }
  function onlineVoteButton() {
    if (online?.summary?.live?.active) return btn('Assistir ao vivo', 'oc-watch', '', 'primary');
    // Adiantar a rodada e encerrar a temporada: só o dono da liga.
    if (live || !online?.summary?.owner || online.summary.status === 'finished') return '';
    if (online.summary.seasonEnding) return btn('Encerrando a temporada…', 'oc-end-season', '', '', true);
    const vote = online.summary.playNowVote, season = vote?.nextSeason || career?.complete;
    const play = vote ? btn(season ? 'Começar próxima temporada' : 'Jogar agora', 'oc-play-now', 'accept', 'primary', false,
      ' title="Você é o dono da liga: ' + (season ? 'a próxima temporada começa' : 'a rodada começa') + ' agora."') : '';
    const end = career && !career.complete ? btn('Encerrar temporada', 'oc-end-season', '', 'danger', false, ' title="Simula o que falta da temporada e começa a próxima"') : '';
    return play + end;
  }
  // Navegação online em 5 áreas. Celular em pé: barra embaixo; celular deitado: trilho à esquerda;
  // computador e tablet: menu lateral agrupado e retrátil. A carreira local não usa nada disto.
  const OG_AREAS = [
    ['overview', 'Central', 'home', ['overview']],
    ['team', 'Equipe', 'squad', ['squad', 'lineup', 'training', 'base']],
    ['agenda', 'Jogar', 'play', ['agenda']],
    ['market', 'Mercado', 'market', ['market']],
    ['more', 'Mais', 'more', ['tables', 'teams', 'finances', 'stadium', 'ranking', 'history', 'nation']],
  ];
  const OG_GROUPS = [
    ['Clube', ['overview', 'agenda']],
    ['Equipe', ['squad', 'lineup', 'training', 'base']],
    ['Competições', ['tables', 'teams', 'ranking', 'nation']],
    ['Gestão', ['market', 'finances', 'stadium', 'history']],
  ];
  let ogTeamView = 'squad';
  let ogNavSlim = false;
  try { ogNavSlim = localStorage.getItem(key + 'og-nav') === 'slim'; } catch { /* preferências indisponíveis */ }
  function ogViewLabels() {
    return { overview: ['Central do clube', 'home'], ...views, agenda: ['Partidas', 'agenda'], ...(myNation() ? { nation: ['Seleção', 'teams'] } : {}), stadium: ['Estádio', 'stadium'] };
  }
  // O que a aba Jogar avisa: rodada ao vivo, temporada nova ou o "pronto" que falta (modo clássico).
  function ogPlayAlert() {
    const sum = online?.summary;
    if (!sum || !career) return '';
    if (sum.live?.active) return 'live';
    if (career.complete) return 'todo';
    if (sum.mode === 'classico' && !(sum.coaches || []).find(h => h.index === online.index)?.ready) return 'todo';
    return '';
  }
  // Ação principal do momento (a mesma no topo, na Central e na tela Jogar).
  function onlinePrimary(extra = '') {
    const sum = online?.summary;
    if (sum?.live?.active) return btn(icon('play', 18) + ' Assistir ao vivo', 'oc-watch', '', 'primary ' + extra);
    if (career.complete) return btn('Nova temporada', 'next-season', '', 'primary ' + extra);
    if (sum?.mode === 'agendado') return btn(icon('lineup', 18) + ' Escalar', 'view', 'lineup', 'primary ' + extra);
    return btn(icon('play', 18) + ' Estou pronto', 'advance', '', 'primary ' + extra);
  }
  // Botões do card do próximo jogo: a ação do momento primeiro; escalar vem junto quando não é ela.
  function ogHeroActions() {
    const sum = online?.summary, lineupFirst = sum?.mode === 'agendado' && !sum?.live?.active && !career.complete;
    return lineupFirst ? btn(icon('lineup', 18) + ' Preparar escalação', 'view', 'lineup', 'primary og-cta')
      : onlinePrimary('og-cta') + (career.complete ? '' : btn(icon('lineup', 18) + ' Escalação', 'view', 'lineup', 'og-cta'));
  }
  function onlineNavigation(club) {
    const mob = document.documentElement.dataset.mob;
    if (views[view] && OG_AREAS[1][3].includes(view)) ogTeamView = view;
    if (mob) {
      // Celular: as 5 áreas. "Mais" abre a folha com o resto; Equipe volta à última tela da equipe.
      const areas = club ? OG_AREAS : [...Object.entries(freeViews).map(([id, [label, ico]]) => [id, id === 'jobs' ? 'Propostas' : SHORT_TABS[id] || label, ico, [id]]), ['more', 'Mais', 'more', []]];
      const alert = club ? ogPlayAlert() : '';
      return '<aside class="og-nav og-nav-bar"><nav aria-label="Navegação online">' + areas.map(([id, label, ico, members]) => {
        const here = members.includes(view) || (id === 'more' && modal?.type === 'og-more');
        const target = id === 'team' ? ogTeamView : id;
        const play = id === 'agenda' && club;
        return '<button type="button" class="og-nav-item' + (play ? ' og-nav-play' + (alert ? ' alert-' + alert : '') : '') + '" data-umx-press data-action="' + (id === 'more' ? 'og-more' : 'view') + '" data-value="' + target + '"' + (here ? ' aria-current="page"' : '') + '>' +
          '<span class="og-nav-ico">' + icon(ico, 22) + (play && alert ? '<i class="og-nav-dot" aria-hidden="true"></i>' : '') + '</span><span class="og-nav-label">' + label + '</span>' + (play && alert ? '<span class="sr-only">' + (alert === 'live' ? ' (ao vivo)' : ' (ação pendente)') + '</span>' : '') + '</button>';
      }).join('') + '</nav></aside>';
    }
    const labels = ogViewLabels();
    const groups = club ? OG_GROUPS.map(([title, ids]) => [title, ids.filter(id => labels[id])]) : [['Carreira', Object.keys(freeViews)]];
    const item = id => { const [label, ico] = club ? labels[id] : freeViews[id]; return '<button type="button" data-umx-press data-action="view" data-value="' + id + '"' + (view === id ? ' aria-current="page"' : '') + ' title="' + esc(label) + '">' + icon(ico, 20) + '<span>' + label + '</span></button>'; };
    return '<aside class="og-nav og-nav-side' + (ogNavSlim ? ' slim' : '') + '"><nav aria-label="Gestão online">' +
      groups.map(([title, ids]) => '<div class="og-nav-group" role="presentation">' + title + '</div>' + ids.map(item).join('')).join('') +
      '<div class="og-nav-group" role="presentation">Ajustes</div>' +
      '<button type="button" data-action="options" title="Opções">' + icon('options', 20) + '<span>Opções</span></button><button type="button" data-action="screen-ui" title="Tela de jogo">' + icon('play', 20) + '<span>Tela de jogo</span></button></nav>' +
      '<button type="button" class="og-nav-slim" data-action="og-nav-slim" aria-pressed="' + ogNavSlim + '" title="' + (ogNavSlim ? 'Abrir menu' : 'Recolher menu') + '">' + icon('swap', 18) + '<span>' + (ogNavSlim ? 'Abrir menu' : 'Recolher menu') + '</span></button></aside>';
  }
  // Celular: dentro de Equipe, abas para Elenco, Escalação, CT e Base (a barra de baixo só tem as 5 áreas).
  function ogSubnav() {
    if (!online || !document.documentElement.dataset.mob || !OG_AREAS[1][3].includes(view)) return '';
    return '<nav class="og-subnav" aria-label="Equipe">' + OG_AREAS[1][3].map(id => '<button type="button" data-umx-press data-action="view" data-value="' + id + '"' + (view === id ? ' aria-current="page"' : '') + '>' + views[id][0] + '</button>').join('') + '</nav>';
  }
  // Folha "Mais" (celular): todas as outras telas, ajustes e a volta às ligas.
  function ogMoreSheet() {
    const club = selectedClub(), labels = ogViewLabels();
    const ids = club ? OG_AREAS[4][3].filter(id => labels[id]) : [];
    const tile = (action, value, ico, label, hint) => '<button type="button" class="og-more-tile" data-umx-press data-action="' + action + '" data-value="' + value + '"' + (view === value && action === 'view' ? ' aria-current="page"' : '') + '>' + icon(ico, 22) + '<b>' + label + '</b>' + (hint ? '<small>' + esc(hint) + '</small>' : '') + '</button>';
    const hints = { tables: 'Tabelas e chaves', teams: 'Elencos dos rivais', finances: club ? money(club.budget) : '', stadium: 'Obras e capacidade', ranking: 'Jogadores e treinadores', history: 'Títulos e temporadas', nation: 'Seleção nacional' };
    return '<div class="og-more">' + (ids.length ? '<div class="og-more-grid">' + ids.map(id => tile('view', id, labels[id][1], labels[id][0], hints[id])).join('') + '</div>' : '') +
      '<div class="og-more-list">' + tile('options', '', 'options', 'Opções', 'Backup, gráficos e animações') + tile('screen-ui', '', 'play', 'Tela de jogo', 'Clássica ou Ultra Pitch') + tile('online', '', 'home', 'Voltar às ligas', 'Central online') + '</div></div>';
  }
  function careerFrame(club, content) {
    if (online) {
      const scheduled = online.summary?.mode === 'agendado';
      const cta = document.documentElement.dataset.mob === 'port' ? '' : onlinePrimary();
      const header = '<header class="world-game-header"><button class="world-game-brand" type="button" data-action="online" aria-label="Voltar às ligas">‹ <b>BRASFC</b><span>ONLINE · BETA</span></button>' +
        (club ? '<button type="button" class="world-game-club" data-action="drawer" aria-label="Painel do clube">' + crest(club,'small') + '<span><b>' + esc(club.name) + '</b><small>' + money(club.budget) + '</small></span></button>' : '') +
        '<div class="world-game-clock"><small>Próxima rodada ' + onlineSyncBadge() + '</small><b data-world-countdown>' + esc(onlineCountdown()) + '</b></div><div class="world-game-network" data-world-network><i></i>' + (online.connected === false ? 'Reconectando' : online.connected ? 'Conectado' : 'Conectando') + (online.latency == null ? '' : ' · ' + online.latency + ' ms') + '</div>' +
        cta + '</header>';
      return '<div class="game world-game">' + header + '<div class="world-game-layout">' + content + onlineNavigation(club) + '</div></div>';
    }
    const navigation = careerTools(club);
    const portrait = window.BRASFCMobile?.layout === 'port';
    return '<div class="game">' + toolbar(club, portrait ? '' : navigation) + content + (portrait ? navigation : '') + '</div>';
  }
  function onlineOverview(club) {
    // Central do clube (Next Generation): tudo vem do estado oficial da carreira; nada simulado.
    const next = upcoming(club, 1)[0];
    const rivalId = next && (next.home === club.id ? next.away : next.home);
    const rival = rivalId && (career.clubs[rivalId] || V2.team?.(career, rivalId));
    const humanOf = id => { const i = career.coaches.findIndex(c => c?.clubId === id); return i >= 0 ? career.coaches[i] : null; };
    const avg = Math.round(club.players.reduce((sum, p) => sum + p.fitness, 0) / Math.max(1, club.players.length));
    const line = V2.lineUp(club, next);
    const force = Math.round(line.reduce((sum, p) => sum + p.skill, 0) / Math.max(1, line.length));
    const table = standing(club);
    const coach = career.coaches[online.index];
    const sum = online.summary, own = sum?.owner ?? online.index === 0;
    const hosts = sum?.coaches || [];
    const results = clubResults(club);
    const form = results.slice(-5).map(r => outcome(r, club.id));
    const duration = sum?.halfSeconds || 30;
    const out = club.players.filter(p => !V2.available(p, next));
    const expiring = club.players.filter(p => p.contract <= 1 && !p.precontract && !p.retiring).length;
    const myOffers = (sum?.offers || []).filter(o => o.seller === online.index || o.buyer === online.index);
    const rivalCoach = rival && humanOf(rival.id);
    const ready = hosts.find(h => h.index === online.index)?.ready;
    const readyCount = hosts.filter(h => h.ready).length;
    const versus = rival
      ? '<div class="og-versus"><div class="og-side">' + crest(club, 'xl') + '<b>' + esc(club.name) + '</b><small class="human">' + esc(coach?.name || 'Você') + '</small></div>' +
        '<div class="og-vs"><small>' + esc(compName(next)) + (fixtureRound(next) ? ' · ' + esc(fixtureRound(next)) : '') + '</small><b>×</b><small>' + (next.home === club.id ? 'Em casa' : 'Fora de casa') + '</small></div>' +
        '<div class="og-side">' + crest(rival, 'xl') + '<b>' + esc(rival.name) + '</b><small' + (rivalCoach ? ' class="human"' : '') + '>' + esc(rivalCoach?.name || 'Computador') + '</small></div></div>'
      : '<div class="og-versus solo"><div class="og-side">' + crest(club, 'xl') + '<b>' + esc(club.name) + '</b><small>' + (career.complete ? 'Temporada encerrada' : 'Sem partida marcada') + '</small></div></div>';
    // Modo clássico sem horário: o selo "Falta o seu pronto · x/y" já diz tudo (sem relógio repetido).
    const clock = sum?.live?.active ? '<span class="og-clock on">AO VIVO</span>' : sum?.mode === 'classico' && !sum?.nextRoundAt ? '' : '<span class="og-clock"><b data-world-countdown>' + esc(onlineCountdown()) + '</b></span>';
    const status = sum?.mode === 'classico' && !career.complete ? '<span class="og-pill' + (ready ? ' ok' : ' warn') + '">' + (ready ? 'Você está pronto' : 'Falta o seu "pronto"') + ' · ' + readyCount + '/' + hosts.length + '</span>' : '';
    const hero = '<article class="og-feature og-club-hero" style="--club:' + esc(/^#[0-9a-f]{6}$/i.test(club.color || '') ? club.color : '#1c7f6c') + '"><div class="og-feature-glow" aria-hidden="true"></div>' +
      '<div class="og-feature-top"><span class="og-tag">Próxima partida</span><span class="og-tag ghost">Temporada ' + career.year + ' · ' + esc(calendarLine(career.week, { club })) + '</span>' + clock + '</div>' + versus +
      '<footer>' + ogHeroActions() + onlineVoteButton() + btn('Partidas', 'view', 'agenda') + status + '</footer></article>';
    // Pendências do clube: só o que existe de fato no estado.
    const todo = [
      out.length && ['warn', out.length + (out.length > 1 ? ' jogadores fora' : ' jogador fora') + ' (lesão ou suspensão)', 'Ver elenco', 'squad'],
      myOffers.length && ['info', myOffers.length + (myOffers.length > 1 ? ' propostas abertas' : ' proposta aberta') + ' com outro treinador', 'Mercado', 'market'],
      expiring && ['muted', expiring + (expiring > 1 ? ' contratos terminam' : ' contrato termina') + ' nesta temporada', 'Contratos', 'finances'],
      avg < 70 && ['warn', 'Energia média do elenco em ' + avg + '%: poupe titulares ou ajuste o treino', 'Treino', 'training'],
    ].filter(Boolean);
    const pending = todo.length ? '<section class="og-sec og-pending"><header><h2>Para resolver</h2><small>' + todo.length + '</small></header><ul>' +
      todo.map(([kind, text, label, target]) => '<li class="k-' + kind + '"><button type="button" class="og-todo" data-umx-press data-action="view" data-value="' + target + '"><i aria-hidden="true"></i><span class="og-todo-text">' + esc(text) + '</span><span class="og-todo-go">' + label + ' ›</span></button></li>').join('') + '</ul></section>' : '';
    const dots = form.length ? '<span class="og-form">' + form.map(r => '<i class="r-' + r + '">' + r + '</i>').join('') + '</span>' : '<span class="og-form"><small>sem jogos</small></span>';
    const kpis = '<div class="og-stats"><div><small>Posição</small><b>' + (table.rank || '–') + 'º</b><span>de ' + table.size + ' · ' + esc(table.league.name) + '</span></div>' +
      '<div><small>Forma</small>' + dots + '</div>' +
      '<div><small>Energia</small><b>' + avg + '%</b>' + bar(avg) + '</div>' +
      '<div><small>Titulares</small><b>' + force + '</b><span>' + esc(liveFormationName(club.tactic.formation)) + '</span></div>' +
      '<div><small>Caixa</small><b>' + esc(money(club.budget)) + '</b><span>' + btn('Finanças', 'view', 'finances', 'small ghost') + '</span></div></div>';
    // Minitabela: a faixa da classificação em volta do meu clube.
    const at = Math.max(0, table.rank - 1), from = Math.max(0, Math.min(at - 2, table.rows.length - 5));
    const mini = '<section class="og-panel"><header><h2>' + esc(table.league.name) + '</h2>' + btn('Tabela completa', 'view', 'tables', 'small ghost') + '</header><ol class="og-mini" start="' + (from + 1) + '">' +
      table.rows.slice(from, from + 5).map((row, k) => { const team = career.clubs[row.id]; return '<li' + (row.id === club.id ? ' class="me"' : '') + '><span class="pos">' + (from + k + 1) + '</span>' + crest(team, 'tiny') + '<span class="nm">' + esc(team?.name || row.id) + coachTag(row.id) + '</span><span class="gp">' + row.games + 'J</span><b>' + row.points + '</b></li>'; }).join('') + '</ol></section>';
    const recent = '<section class="og-panel"><header><h2>Últimos jogos</h2>' + (results.length ? btn('Ver o último', 'oc-last-result', '', 'small ghost') : '') + '</header>' +
      (results.length ? '<ul class="og-results">' + results.slice(-3).reverse().map(r => { const o = outcome(r, club.id); return '<li><i class="r-' + o + '">' + o + '</i><span>' + esc(career.clubs[r.home]?.name || r.home) + '</span><b>' + r.hg + ' × ' + r.ag + '</b><span>' + esc(career.clubs[r.away]?.name || r.away) + '</span></li>'; }).join('') + '</ul>' : '<p class="og-dim">A primeira rodada ainda não foi jogada.</p>') + '</section>';
    const people = '<section class="og-panel"><header><h2>Treinadores da liga</h2><small class="og-dim">' + hosts.filter(h => h.online).length + ' online</small></header><ul class="og-people">' +
      (hosts.length ? hosts.map(p => { const team = career.clubs[career.coaches[p.index]?.clubId]; return '<li>' + (team ? crest(team, 'tiny') : '') + '<span><b>' + esc(p.name) + (p.index === online.index ? ' (você)' : '') + '</b><small>' + esc(team?.name || '') + '</small></span><em class="' + (p.online ? 'on' : '') + '">' + (p.online ? 'Online' : p.absent ? 'Ausente' : 'Offline') + (p.ready ? ' · pronto' : '') + (sum?.playNowVote?.accepted?.includes(p.index) ? ' · quer jogar já' : '') + '</em></li>'; }).join('') : '<li class="og-dim">Carregando…</li>') + '</ul></section>';
    const settings = '<section class="og-panel"><header><h2>Duração da partida</h2><small class="og-dim">Você é o dono da liga</small></header><div class="world-duration">' + (own ? '<select id="oc-duration" aria-label="Segundos por tempo">' + [10, 20, 30, 45].map(n => option(n, n + ' s por tempo', duration)).join('') + '</select>' + btn('Salvar', 'oc-save-duration', '', 'small primary') : '<b>' + duration + ' s por tempo</b>') + '<small class="og-dim">Intervalo de 15 s · vale a partir da próxima rodada</small></div></section>';
    // Troca rápida: as outras carreiras em andamento, direto daqui (as decisões pendentes vão antes de trocar).
    const others = (window.BrasfcOnlineCareer?.hub?.().lobby.careers || []).filter(c => c.status === 'running' && c.id !== online.id);
    const switcher = others.length ? '<section class="og-sec"><header><h2>Outras carreiras</h2></header><div class="og-switch">' + others.map(c => { const card = c.live?.card; return '<button type="button" data-umx-press data-action="oc-switch" data-value="' + esc(c.id) + '">' + (card ? crest({ id: card.clubId, name: card.club, color: card.color }, 'small') : '') + '<span><b>' + esc(card?.club || c.name) + '</b><small>' + esc(c.name) + (card?.rank ? ' · ' + card.rank + 'º' : '') + '</small></span></button>'; }).join('') + '</div></section>' : '';
    // Ordem por prioridade: jogo e pendências, números, campeonato e notícias; ao lado (no PC), cargo, clima e liga.
    return '<section class="og-club og-club-v3">' + hero + pending + kpis + '<div class="og-club-grid"><div class="og-club-main"><div class="og-cols">' + mini + recent + '</div>' + ogNews(club) + ogFeed(club) + '</div>' +
      '<aside class="og-club-side">' + ogBoard(club) + ogClimate(club) + people + (own ? settings : '') + switcher + '</aside></div></section>';
  }

  let clubPanelOpen = false;
  function clubPanel(club) {
    const coach = career.coaches[career.activeCoach];
    const { board, fans, office } = confidence(club);
    const { rank, league } = standing(club);
    const next = upcoming(club, 1)[0];
    const goals = objectives(club);
    const offers = V2.marketOffers(career, club.id).length + ocOffers().length;
    let nextCard = '<div class="next-match muted">' + (career.complete ? 'Temporada encerrada.' : 'Sem jogo de liga marcado.') + '</div>';
    if (next) {
      const home = next.home === club.id, rival = career.clubs[home ? next.away : next.home];
      nextCard = '<div class="next-match"><div class="next-head">Próximo jogo · ' + (home ? 'Casa' : 'Fora') + '</div><div class="next-body">' + crest(rival, 'large') +
        '<div><b>' + esc(rival.name) + '</b><small>' + esc(compName(next)) + (fixtureRound(next) ? ' · ' + esc(fixtureRound(next)) : '') + '</small></div></div></div>';
    }
    const body = '<div class="club-money"><span><i class="cm-full">' + money(club.budget) + '</i><i class="cm-short">R$ ' + short(club.budget) + '</i></span><button type="button" class="mail" data-action="show-offer" aria-label="Propostas">' + icon('mail', 18) + '<b>' + offers + '</b></button></div>' +
      '<div class="club-league"><span class="cl-name">' + esc(league.name) + '<i class="cl-country"> · ' + esc(career.definitions[club.country].name) + '</i></span><i class="cl-dot"> · </i><b>' + rank + 'º</b></div>' +
      (coach.warned ? '<div class="ultimatum" role="status">Ultimato da diretoria: reaja ou será demitido</div>' : '') +
      (V2.jobsOf(career, career.activeCoach).length ? btn(icon('mail', 16) + ' Propostas de emprego <b>' + V2.jobsOf(career, career.activeCoach).length + '</b>', 'jobs-open', career.activeCoach, 'job-cta') : '') +
      '<div class="meters"><div><span><i class="mt-word">Confiança </i>diretoria</span>' + bar(board) + '<b>' + board + '%</b></div><div><span><i class="mt-word">Confiança </i>torcida</span>' + bar(fans) + '<b>' + fans + '%</b></div>' +
        (office ? '<div><span>Imprensa</span>' + bar(office.press) + '<b>' + office.press + '%</b></div><div><span>Elenco</span>' + bar(office.squad) + '<b>' + office.squad + '%</b></div>' : '') + '</div>' +
      (office?.pending ? btn((office.pending.type === 'press' ? '🎙️ Entrevista coletiva' : '🏛️ ' + esc(office.pending.title)) + ' <b>1</b>', 'office-open', '', 'job-cta') : '') +
      '<details class="goals"><summary><span>Objetivos<i class="gl-word"> da temporada</i></span> <b>' + goals.length + '</b></summary><ul>' +
      goals.map(goal => '<li class="' + (goal.done ? 'ok' : '') + '">' + esc(goal.text) + '</li>').join('') + '</ul></details>' + nextCard +
      btn(icon('lineup', 18) + ' Escalar time', 'view', 'lineup', 'lineup-cta');
    // No celular em pé o painel vira um cartão no topo do Elenco: fechado mostra escudo, nome e caixa; o botão abre o resto.
    return '<aside class="club-panel' + (clubPanelOpen ? ' open' : '') + '" style="--club:' + (/^#[0-9a-f]{6}$/i.test(club.color) ? club.color : '#1c7f6c') + '">' +
      '<div class="club-id">' + crest(club, 'xl') + '<div><h2>' + esc(club.name) + '</h2><small>' + esc(coach.name) + '</small></div></div>' +
      '<button type="button" class="cp-toggle" data-action="club-panel" aria-expanded="' + clubPanelOpen + '" aria-label="' + (clubPanelOpen ? 'Recolher o painel do clube' : 'Abrir o painel do clube: confiança, objetivos e próximo jogo') + '">' + icon('chevron', 18) + '</button>' +
      body + playerCard(club) + '</aside>';
  }
  function playerCard(club) {
    const pick = selected && findPlayer(selected.club, selected.id);
    if (!pick) return '<div class="player-card empty-card"><small>Clique em um jogador para ver a ficha.</small></div>';
    const owner = career.clubs[selected.club], a = attrs(pick);
    const own = owner.id === club.id, human = isHuman(owner.id);
    const shown = pick.position === 'GOL' ? ['gol', 'vel', 'tec', 'pas'] : V2.attributeKeys.filter(k => k !== 'gol');
    return '<div class="player-card"><div class="pc-head"><span class="pos-tag pos-' + pick.position + '" title="' + esc(V2.detailed[posCode(pick)] || '') + '">' + baseCode(pick) + '</span><b>' + esc(pick.name) + '</b></div>' +
      '<small>' + esc(V2.detailed[a.pos] || posName[pick.position]) + ' · ' + sideLabel[a.side] + ' · ' + pick.age + ' anos' + (own ? '' : ' · ' + esc(owner.name)) + '</small>' +
      '<div class="pc-grid"><span>Força</span><b>' + F(pick.skill) + '</b><span>Valor</span><b>' + short(V2.playerPrice(pick)) + '</b><span>Salário/mês</span><b>' + short(monthly(pick.salary)) + '</b><span>Gols</span><b>' + pick.goals + '</b></div>' +
      '<div class="pc-attrs">' + shown.map(k => '<div><span>' + V2.attributeNames[k] + '</span>' + bar(F(a[k]), 99) + '<b>' + F(a[k]) + '</b></div>').join('') + '</div>' +
      '<small class="traits">' + esc(a.traits.join(' / ')) + '</small><div class="actions">' + playerActions(club, pick, owner) +
      btn('Ficha', 'player-modal', owner.id + '|' + pick.id, 'small') + '</div>' + (online && !own ? compareBox(club, pick) : '') + '</div>';
  }
  // Mercado online: o jogador ao lado do melhor do meu elenco na mesma posição (dados reais do estado da carreira).
  function compareBox(club, target) {
    const same = club.players.filter(p => baseCode(p) === baseCode(target));
    const pool = same.length ? same : club.players.filter(p => p.position === target.position);
    const mine = [...pool].sort((a, b) => b.skill - a.skill)[0];
    if (!mine) return '';
    const a = attrs(target), b = attrs(mine);
    const keys = target.position === 'GOL' ? ['gol', 'vel', 'tec', 'pas'] : V2.attributeKeys.filter(k => k !== 'gol');
    const row = (label, x, y, show = F, low = false) => {
      const better = low ? x < y : x > y, worse = low ? x > y : x < y;
      return '<tr><td class="' + (better ? 'up' : worse ? 'down' : '') + '">' + show(x) + '</td><th>' + label + '</th><td class="' + (worse ? 'up' : better ? 'down' : '') + '">' + show(y) + '</td></tr>';
    };
    return '<section class="og-compare" aria-label="Comparação com o seu elenco"><h4>Comparar com o seu melhor ' + esc(BASE_LABEL[baseCode(target)] || posName[target.position]).toLowerCase() + '</h4>' +
      '<table><thead><tr><th>' + esc(target.name) + '</th><th></th><th>' + esc(mine.name) + '</th></tr></thead><tbody>' +
      row('Força', target.skill, mine.skill) + row('Idade', target.age, mine.age, String, true) +
      keys.map(k => row(V2.attributeNames[k], a[k], b[k])).join('') +
      '<tr><td>' + short(V2.playerPrice(target)) + '</td><th>Valor</th><td>' + short(V2.playerPrice(mine)) + '</td></tr>' + row('Salário/mês', monthly(target.salary), monthly(mine.salary), short, true) +
      '</tbody></table></section>';
  }
  // Vender, emprestar, fazer oferta: na ficha lateral (computador) e na ficha em tela cheia (celular).
  function playerActions(club, pick, owner) {
    const own = owner.id === club.id, human = isHuman(owner.id);
    return (pick.loan ? '<small class="loan-note">Emprestado ' + (own ? 'pelo ' + esc(career.clubs[pick.loan.from]?.name || '') : 'ao ' + esc(owner.name)) + ' até o fim da temporada</small>' :
        own ? btn(online ? 'Vender agora · ' + short(V2.quickSalePrice(pick)) : 'Vender', 'sell', pick.id, 'small', career.complete) + btn('Emprestar', 'lend-open', pick.id, 'small', career.complete) :
        btn(human ? 'Propor ao treinador' : 'Fazer oferta', 'offer', owner.id + '|' + pick.id, 'small primary', career.complete) + (human ? '' : btn('Pedir emprestado', 'borrow-open', owner.id + '|' + pick.id, 'small', career.complete)) +
        (window.BRASFCMobile?.layout ? btn(club.watch?.includes(pick.id) ? 'Deixar de observar' : 'Observar', 'watch-player', pick.id, 'small') +
          (pick.contract <= 1 && career.week >= Math.ceil(career.lastWeek / 2) && !career.complete && !pick.precontract && !pick.retiring ? btn('Pré-contrato', 'precontract-open', owner.id + '|' + pick.id, 'small') : '') : ''));
  }
  function infoPanel(club) {
    const results = clubResults(club);
    const form = results.slice(-5).map(result => outcome(result, club.id));
    const last = results.slice(-3).reverse();
    const next = upcoming(club, 3);
    const scorer = [...club.players].sort((a, b) => b.goals - a.goals)[0];
    const valuable = [...club.players].sort((a, b) => V2.playerPrice(b) - V2.playerPrice(a))[0];
    const best = [...club.players].sort((a, b) => b.skill - a.skill)[0];
    const fixtureLine = (match, played) => {
      const home = match.home === club.id, rival = career.clubs[home ? match.away : match.home];
      const score = played ? (home ? match.hg + '–' + match.ag : match.ag + '–' + match.hg) : (match.cup ? 'Copa' : fixtureRound(match).replace(' rodada', '') || 'S' + match.week);
      return '<li>' + (played ? '<span class="res res-' + outcome(match, club.id) + '">' + outcome(match, club.id) + '</span>' : '<span class="venue">' + (home ? 'C' : 'F') + '</span>') +
        crest(rival, 'tiny') + '<span class="rival">' + esc(rival.name) + '</span><b>' + score + '</b></li>';
    };
    return '<aside class="info-panel"><section><h3>Forma recente</h3><div class="form-row">' +
      (form.length ? form.map(item => '<span class="res res-' + item + '">' + item + '</span>').join('') : '<small class="muted">Sem jogos ainda.</small>') + '</div></section>' +
      '<section><h3>Últimos jogos</h3><ul class="fixture-list">' + (last.length ? last.map(match => fixtureLine(match, true)).join('') : '<li class="muted">—</li>') + '</ul></section>' +
      '<section><h3>Próximos jogos</h3><ul class="fixture-list">' + (next.length ? next.map(match => fixtureLine(match, false)).join('') : '<li class="muted">—</li>') + '</ul></section>' +
      '<section><h3>Destaques do time</h3><dl class="highlights"><dt>Artilheiro</dt><dd>' + (scorer?.goals ? esc(scorer.name) + ' (' + scorer.goals + ')' : '—') +
      '</dd><dt>Mais valioso</dt><dd>' + esc(valuable?.name || '—') + '</dd><dt>Melhor força</dt><dd>' + esc(best?.name || '—') + (best ? ' (' + F(best.skill) + ')' : '') + '</dd></dl></section>' +
      (career.coaches.length > 1 ? '<section><h3>Treinadores</h3><ul class="coach-list">' + career.coaches.map((entry, index) =>
        '<li class="' + (index === career.activeCoach && !career.complete ? 'now' : '') + '"><b>' + esc(entry.name) + '</b><small>' + esc(clubName(entry)) + ' · ' +
        (online ? onlineCoachState(index) : career.complete ? 'encerrado' : V2.turnDone(career, index) ? 'pronto' : index === career.activeCoach ? 'na vez' : 'aguarda') + '</small></li>').join('') + '</ul></section>' : '') +
      (career.news?.length ? '<section><h3>Notícias</h3><ul class="news">' + career.news.slice(0, 4).map(item => '<li><small>R' + item.week + '</small> ' + esc(item.text) + '</li>').join('') + '</ul></section>' : '') +
      '</aside>';
  }

  /* ---------- carreira: tabela de jogadores ---------- */
  // Elenco enxuto como no Brasfoot: posição, lado, overall, energia, valor, características, idade e gols.
  // Os atributos detalhados ficam na ficha do jogador.
  const columns = [
    ['pos', 'Pos'], ['name', 'Nome'], ['side', 'Lado'], ['skill', 'Overall'], ['fitness', 'Energia'], ['value', 'Valor'], ['traits', 'Caract.'], ['age', 'Idade'], ['goals', 'Gols']
  ];
  function sortValue(player, keyName) {
    if (keyName === 'pos') return baseRank(player) * 1000 - player.skill;
    if (keyName === 'name') return player.name;
    if (keyName === 'value') return V2.playerPrice(player);
    if (keyName === 'side' || keyName === 'traits') return String(attrs(player)[keyName]);
    if (V2.attributeKeys.includes(keyName)) return attrs(player)[keyName];
    return player[keyName];
  }
  function playerTable(club, options = {}) {
    const lineup = options.own ? new Set(V2.lineUp(club).map(player => player.id)) : null;
    const top = stars(club);
    const players = (options.filter ? club.players.filter(options.filter) : [...club.players]).sort((a, b) => {
      const x = sortValue(a, sortKey), y = sortValue(b, sortKey);
      const numericDesc = !['pos', 'name', 'side', 'traits'].includes(sortKey);
      const base = typeof x === 'string' ? x.localeCompare(y, 'pt-BR') : x - y;
      return (numericDesc ? -base : base) * sortDir;
    });
    const head = columns.map(([id, label]) => '<th scope="col" class="col-' + id + (['name', 'traits'].includes(id) ? '' : ' num') + '"><button type="button" class="sort' +
      (sortKey === id ? ' on' : '') + '" data-action="sort" data-value="' + id + '">' + label + (sortKey === id ? (sortDir === 1 ? ' ▾' : ' ▴') : '') + '</button></th>').join('') +
      (options.own ? '<th scope="col">Situação</th>' : '');
    const body = players.map(player => {
      const a = attrs(player);
      const pick = selected?.club === club.id && selected?.id === player.id;
      return '<tr class="pos-' + player.position + (pick ? ' picked' : '') + '" data-action="pick" data-value="' + esc(club.id + '|' + player.id) + '" tabindex="0">' +
        '<td class="num"><span class="pos-tag pos-' + player.position + '" title="' + esc(V2.detailed[posCode(player)] || '') + '">' + baseCode(player) + '</span></td>' +
        '<td class="name">' + (player.skill >= top ? '<span class="star" title="Destaque do elenco">★</span>' : '<span class="star off"></span>') + esc(player.name) + '</td>' +
        '<td class="num col-side">' + a.side + '</td>' +
        '<td class="num"><b class="ovr" data-tier="' + (player.skill >= 75 ? 'ouro' : player.skill >= 65 ? 'prata' : 'bronze') + '">' + F(player.skill) + '</b>' + (options.own && V2.formBoost(club,player) ? ' <small class="positive" title="Bônus temporário de boa fase">+' + V2.formBoost(club,player) + '</small>' : '') + (options.own && player.devYear===career.year && player.devGain ? ' <small class="muted" title="Evolução permanente nesta temporada">↑' + player.devGain + '</small>' : '') + '</td>' +
        '<td class="num energy" aria-label="' + player.fitness + '%"><span class="energy-meter">' + bar(player.fitness) +
        '<small>' + player.fitness + '%</small></span></td>' +
        '<td class="num">' + short(V2.playerPrice(player)) + '</td><td class="traits-cell col-traits" title="' + esc(a.traits.join(' / ')) + '">' + a.traitsShort.map(t => '<span class="trait">' + esc(t) + '</span>').join('') + '</td>' +
        '<td class="num">' + player.age + '</td><td class="num">' + player.goals + '</td>' +
        (options.own ? '<td>' + (player.loan ? '<span class="chip loan" title="Emprestado pelo ' + esc(career.clubs[player.loan.from]?.name || '') + '">Emprestado</span> ' : '') +
          (player.retiring ? '<span class="chip warn" title="Vai se aposentar no fim da temporada">Aposenta</span> ' : '') + (statusOf(player) ? '<span class="chip out">' + statusOf(player).text + '</span>' : lineup.has(player.id) ? '<span class="chip on">Titular</span>' : '<span class="chip">Reserva</span>') +
          (domesticYellows(player) ? ' <span class="card-mark" title="Cartões amarelos acumulados">' + domesticYellows(player) + '</span>' : '') + '</td>' : '') + '</tr>';
    }).join('');
    // A altura das linhas se ajusta ao tamanho do elenco para caber na tela sem rolar.
    return '<div class="table-wrap squad-wrap" style="--n:' + players.length + '"><table class="squad-table"><thead><tr>' + head + '</tr></thead><tbody>' + body + '</tbody></table></div>';
  }


  // Preço que o dono pede e salário que o jogador pede para vir (null: não aceita o seu clube).
  function dealTerms(player, from) {
    const club = selectedClub(), appeal = V2.moveAppeal(career, player, club.id);
    return { asking: isHuman(from) ? V2.playerPrice(player) : V2.askingPrice(career, player, from), appeal, demand: appeal ? Math.round(V2.salaryDemand(player) * appeal / 100) * 100 : 0 };
  }
  function loanReadout() {
    const node = document.getElementById('loan-words'), field = document.querySelector('[data-input="loan-amount"]');
    if (!node || !field) return;
    const value = digits(field.value), rounds = Number(document.querySelector('[data-input="loan-term"]')?.value || 38), rate = V2.LOAN_TERMS[rounds] || 0;
    node.innerHTML = value ? '= <b>' + words(value) + '</b> · parcela de ' + words(Math.ceil(value * (1 + rate) / rounds)) + ' por rodada' : 'Digite o valor';
  }
  // Atualiza os valores e a resposta do clube enquanto o treinador digita.
  // Jogadores oferecidos na proposta (troca): quanto o clube vendedor considera que valem.
  function swapTotal() {
    if (modal?.type !== 'buy' || !modal.swap?.length) return 0;
    const club = selectedClub();
    return modal.swap.map(id => club.players.find(player => player.id === id)).filter(Boolean).reduce((sum, player) => sum + V2.swapValue(career, modal.from, player, club.id), 0);
  }
  function swapPicker(club, owner) {
    const chosen = new Set(modal.swap || []), wanted = new Set(V2.swapWanted(career, owner.id, club.id));
    const rank = { quer: 0, ok: 1, nao: 2 };
    const options = club.players.filter(player => !player.loan && !player.precontract && !player.retiring)
      .map(player => [player, V2.swapValue(career, owner.id, player, club.id), V2.swapInterest(career, owner.id, player, club.id)])
      .sort((a, b) => Number(chosen.has(b[0].id)) - Number(chosen.has(a[0].id)) || rank[a[2].level] - rank[b[2].level] || b[1] - a[1] || b[0].skill - a[0].skill).slice(0, 16);
    if (!options.length) return '';
    const target = findPlayer(modal.from, modal.id), asking = target ? dealTerms(target, modal.from).asking : 0;
    const cash = Number.isFinite(modal.bid) ? modal.bid : 0, covered = swapTotal(), total = cash + covered;
    const pct = asking ? Math.min(100, total / asking * 100) : 0, cashPct = asking ? Math.min(100, cash / asking * 100) : 0;
    const names = [...wanted].map(id => club.players.find(player => player.id === id)).filter(Boolean).map(player => shortName(player.name));
    return '<details class="swap-box"' + (chosen.size || modal.counter ? ' open' : '') + '><summary><span class="swap-title">' + icon('swap', 16) + 'Incluir jogadores na proposta</span>' +
      '<span class="swap-count' + (chosen.size ? ' on' : '') + '">' + chosen.size + '/' + V2.SWAP_LIMIT + '</span></summary>' +
      '<p class="swap-hint">' + (names.length ? '<b class="swap-want-tag">' + icon('star', 12) + 'Eles querem</b> ' + esc(names.join(' e ')) + ': valem mais que o preço de mercado. ' : '') +
      'Jogador abaixo do nível do ' + esc(owner.name) + ', veterano demais ou de posição em que sobra gente aparece como <i>sem interesse</i>.</p>' +
      (chosen.size ? '<div class="swap-meter"><div class="swap-track"><i class="cash" style="width:' + cashPct.toFixed(1) + '%"></i><i class="players" style="left:' + cashPct.toFixed(1) + '%;width:' + Math.max(0, pct - cashPct).toFixed(1) + '%"></i></div>' +
        '<div class="swap-sum"><span><i class="dot cash"></i>Dinheiro <b>' + short(cash) + '</b></span><span><i class="dot players"></i>Jogadores <b>' + short(covered) + '</b></span>' +
        '<span class="' + (total >= asking ? 'positive' : 'negative') + '">' + (total >= asking ? 'Cobre o pedido' : 'Faltam ' + short(asking - total)) + '</span></div></div>' : '') +
      '<div class="swap-list">' + options.map(([player, value, interest]) => '<button type="button" class="swap-chip' + (chosen.has(player.id) ? ' on' : '') + (interest.level !== 'ok' ? ' ' + interest.level : '') + '" data-action="bid-swap" data-value="' + esc(player.id) + '"' +
        (!chosen.has(player.id) && chosen.size >= V2.SWAP_LIMIT ? ' disabled' : '') + ' aria-pressed="' + chosen.has(player.id) + '"' + (interest.why ? ' title="' + esc(interest.why[0].toUpperCase() + interest.why.slice(1)) + '"' : '') + '><span class="pos-tag pos-' + player.position + '">' + posCode(player) + '</span>' +
        '<span class="swap-who"><b>' + (interest.level === 'quer' ? icon('star', 11) : '') + esc(shortName(player.name)) + '</b><small>' + F(player.skill) + ' · ' + player.age + ' anos</small></span>' +
        '<em>' + (interest.level === 'nao' ? 'Sem interesse' : short(value)) + '</em></button>').join('') + '</div>' +
      (modal.counter ? '<div class="swap-counter"><p>' + esc(modal.counter.text) + '</p>' + btn('Aceitar contraproposta', 'bid-counter', '', 'primary') + '</div>' : '') + '</details>';
  }
  function offerReadout() {
    const player = modal?.type === 'buy' && findPlayer(modal.from, modal.id);
    if (!player) return;
    const bid = digits(document.querySelector('[data-input="bid"]')?.value), monthly = digits(document.querySelector('[data-input="bid-salary"]')?.value);
    const years = Number(document.querySelector('[data-input="bid-years"]')?.value || 3);
    const { asking, demand } = dealTerms(player, modal.from), club = selectedClub();
    const set = (id, html) => { const node = document.getElementById(id); if (node) node.innerHTML = html; };
    set('bid-words', bid ? '= <b>' + words(bid) + '</b>' + (bid > club.budget ? ' · <span class="negative">acima do seu saldo</span>' : '') : 'Digite o valor');
    const need = Math.round(demand * (years >= 3 ? 1.05 : 1) * .95 * 4 / 100) * 100;
    set('salary-words', monthly ? '= <b>' + words(monthly) + ' por mês</b> · ' + words(monthly * 12) + ' por ano' + (monthly < need ? ' · <span class="negative">ele quer pelo menos ' + words(need) + '</span>' : '') : 'Digite o salário');
    const [cls, text] = !demand ? ['none', 'O jogador não quer vir.'] : isHuman(modal.from) ? ['mid', 'Quem decide é o outro treinador.'] :
      bid + swapTotal() >= asking ? ['high', swapTotal() ? 'O clube aceita: ' + (bid ? words(bid) + ' + jogadores' : 'só os jogadores') + ' (' + words(swapTotal()) + ').' : 'O clube aceita esse valor.'] :
      ['mid', 'O clube pede ' + words(asking) + (swapTotal() ? '. Dinheiro + jogadores somam ' + words(bid + swapTotal()) : '') + '.'];
    set('bid-chance', '<span class="chance-' + cls + '">' + text + '</span>');
  }

  /* ---------- mercado de transferências ---------- */
  const marketPositions = Object.entries(BASE_LABEL);
  const marketTraits = [['REF', 'Reflexo'], ['COL', 'Colocação'], ['PEN', 'Defesa de pênalti'], ['MAR', 'Marcação'], ['DES', 'Desarme'], ['CAB', 'Cabeceio'],
    ['VEL', 'Velocidade'], ['RES', 'Resistência'], ['PAS', 'Passe'], ['ARM', 'Armação'], ['DRI', 'Drible'], ['FIN', 'Finalização']];
  const marketPrices = [2000000, 5000000, 10000000, 20000000, 50000000, 100000000, 200000000, 500000000];
  const plain = text => String(text || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const MARKET_LIMIT = 600, MARKET_ROW = 34;
  let marketPage = 0, marketPer = 0, marketTab = 'busca', marketFiltersOpen = null, marketStage = 'filters';
  // Linhas do mercado pelo espaço que sobrou de verdade na tela (zoom do Windows, filtros em duas linhas…):
  // mede depois de desenhar e, se couber mais ou menos, redesenha só a lista.
  function fitMarket() {
    const box = document.getElementById('market-results'), board = box?.closest('.board');
    const wrap = box?.querySelector('.market-wrap');
    if (!box || !board || !wrap) return;
    const head = wrap.querySelector('thead')?.getBoundingClientRect().height || 30;
    const pager = box.querySelector('.pager')?.getBoundingClientRect().height || 40;
    const bottom = board.getBoundingClientRect().bottom - (parseFloat(getComputedStyle(board).paddingBottom) || 0);
    const room = bottom - wrap.getBoundingClientRect().top - head - pager - 14;
    const fit = Math.max(6, Math.floor(room / MARKET_ROW));
    if (fit === marketPer) return;
    const first = marketPage * (marketPer || fit);
    marketPer = fit; marketPage = Math.floor(first / fit);
    const club = selectedClub();
    if (club) box.innerHTML = marketContent(club);
  }
  // Quantas linhas de tabela cabem na área central sem rolar (altura da janela menos cabeçalhos e filtros).
  const rowsThatFit = (reserved, row = 29) => Math.max(6, Math.floor((window.innerHeight - reserved) / row));
  // Faixas de overall do Mercado: de/até no número que o jogo mostra (o limite de cima fica na faixa seguinte).
  const OVR_BANDS = [['0-45', 'Overall até 45'], ['45-60', 'Overall 45 – 60'], ['60-75', 'Overall 60 – 75'], ['75-0', 'Overall 75+']];
  // Países dos jogadores do banco (o banco fictício não tem nacionalidade: o filtro some).
  let natCache = null;
  function marketNations() {
    const pool = [...Object.values(career.clubs), ...V2.worldClubs(career)];
    if (natCache?.pool === pool.length) return natCache.list;
    const seen = new Set();
    for (const other of pool) for (const player of other.players) if (player.nat) seen.add(player.nat);
    const list = [...seen].sort((a, b) => V2.countryName(a).localeCompare(V2.countryName(b), 'pt-BR'));
    natCache = { pool: pool.length, list };
    return list;
  }
  function marketSearch(club) {
    const q = plain(market.q.trim()), [ovrMin, ovrMax] = market.ovr ? market.ovr.split('-').map(Number) : [0, 0], age = Number(market.age) || 99, price = Number(market.price) || Infinity;
    const found = [], watched = marketTab === 'observados' ? new Set(club.watch || []) : null;
    // Filtros extras do Mercado online (tela de filtros): faixas de overall e idade, valor/salário máximos e marcadores.
    const oMin = Number(market.ovrMin) || 0, oMax = Number(market.ovrMax) || 0, aMin = Number(market.ageMin) || 0, aMax = Number(market.ageMax) || 0;
    const pMax = market.afford ? club.budget : Number(market.priceMax) || 0, sMax = Number(market.salMax) || 0;
    const halfway = career.week >= Math.ceil(career.lastWeek / 2) && !career.complete;
    for (const other of [...Object.values(career.clubs), ...V2.worldClubs(career)]) {
      if (other.id === club.id || isHuman(other.id)) continue;
      if (market.league && other.country + '-' + other.division !== market.league) continue;
      if (market.club && other.id !== market.club) continue;
      for (const player of other.players) {
        if (player.loan || player.age > age || (watched && !watched.has(player.id))) continue;
        if (market.ovr) { const shown = F(player.skill); if (shown < ovrMin || (ovrMax && shown >= ovrMax)) continue; }
        if (market.pos && baseCode(player) !== baseOf(market.pos)) continue;
        // Nacionalidade (regra de estrangeiros): do país do clube, estrangeiros ou um país.
        if (market.nat && (market.nat === 'nac' ? (player.nat || other.country) !== club.country : market.nat === 'estr' ? (player.nat || other.country) === club.country : player.nat !== market.nat)) continue;
        if (q && !plain(player.name).includes(q)) continue;
        if (price < Infinity && V2.playerPrice(player) > price) continue;
        if (oMin || oMax || market.star) { const shown = F(player.skill); if ((oMin && shown < oMin) || (oMax && shown > oMax) || (market.star && shown < 75)) continue; }
        if ((aMin && player.age < aMin) || (aMax && player.age > aMax) || (market.young && player.age > 19)) continue;
        // Pré-contrato: acordo direto com o atleta, sem pagar ao clube; o preço de mercado não conta para ele.
        const free = player.contract <= 1 && halfway && !player.precontract && !player.retiring;
        if (pMax && !free && V2.playerPrice(player) > pMax) continue;
        if (sMax && monthly(player.salary) > sMax) continue;
        if (market.ending && player.contract > 1) continue;
        if (market.precon && !(player.contract <= 1 && halfway && !player.precontract && !player.retiring)) continue;
        if (market.fit && (player.injury || player.ban)) continue;
        found.push([player, other]);
      }
    }
    const order = { idade: (a, b) => a[0].age - b[0].age || b[0].skill - a[0].skill, valor: (a, b) => V2.playerPrice(a[0]) - V2.playerPrice(b[0]) || b[0].skill - a[0].skill,
      caro: (a, b) => V2.playerPrice(b[0]) - V2.playerPrice(a[0]), salario: (a, b) => a[0].salary - b[0].salary || b[0].skill - a[0].skill }[market.sort];
    found.sort(order || ((a, b) => b[0].skill - a[0].skill || a[0].age - b[0].age));
    const traits = [market.trait, market.trait2].filter(Boolean);
    if (!traits.length && !market.side) return { list: found.slice(0, MARKET_LIMIT), total: found.length };
    const list = [];
    let total = 0;
    for (const entry of found) {
      const a = attrs(entry[0]);
      if (market.side && a.side !== market.side) continue;
      if (traits.every(t => a.traitsShort.includes(t))) { total++; if (list.length < MARKET_LIMIT) list.push(entry); }
    }
    return { list, total };
  }
  function marketRows(club) {
    const { list, total } = marketSearch(club);
    if (!list.length) return '<p class="muted market-empty">Nenhum jogador com esses filtros. Tente afrouxar a busca.</p>';
    const per = marketPer || rowsThatFit(318, MARKET_ROW), pages = Math.ceil(list.length / per);
    marketPage = Math.min(marketPage, pages - 1);
    const shown = list.slice(marketPage * per, marketPage * per + per);
    const pager = '<div class="pager"><span>' + (total > list.length ? 'Os ' + list.length + ' melhores de ' + grouped.format(total) : grouped.format(total) + (total > 1 ? ' jogadores' : ' jogador')) + '</span>' +
      (pages > 1 ? btn('‹', 'market-page', marketPage - 1, 'small', marketPage === 0) + '<b>' + (marketPage + 1) + ' / ' + pages + '</b>' + btn('›', 'market-page', marketPage + 1, 'small', marketPage >= pages - 1) : '') + '</div>';
    return '<div class="table-wrap market-wrap"><table class="squad-table market-table"><thead><tr><th class="num">Pos</th><th class="num col-side" title="Lado">Lado</th><th>Nome</th><th>Clube</th><th class="num">Overall</th><th class="num">Idade</th>' +
      '<th class="num">Valor</th><th class="col-traits">Caract.</th><th></th></tr></thead><tbody>' + shown.map(([player, owner]) => {
        const a = attrs(player), pick = selected?.club === owner.id && selected?.id === player.id, human = isHuman(owner.id);
        return '<tr class="pos-' + player.position + (pick ? ' picked' : '') + '" data-action="pick" data-value="' + esc(owner.id + '|' + player.id) + '" tabindex="0">' +
          '<td class="num"><span class="pos-tag pos-' + player.position + '" title="' + esc(V2.detailed[posCode(player)] || '') + '">' + baseCode(player) + '</span>' + (secondaryBases(player).length ? '<small class="pos-sec">' + secondaryBases(player).join('/') + '</small>' : '') + '</td><td class="num col-side" title="' + esc(sideLabel[a.side] || '') + '">' + a.side + '</td><td class="name">' + esc(player.name) + (player.nat ? ' <small class="mk-nat" title="' + esc(V2.countryName(player.nat)) + '">' + esc(player.nat) + '</small>' : '') + '</td>' +
          '<td><span class="club-label">' + crest(owner, 'tiny') + esc(owner.name) + '</span></td><td class="num"><b class="ovr">' + F(player.skill) + '</b></td>' +
          '<td class="num">' + player.age + '</td><td class="num">' + short(V2.playerPrice(player)) + '</td>' +
          '<td class="traits-cell col-traits" title="' + esc(a.traits.join(' / ')) + '">' + a.traitsShort.map(t => '<span class="trait">' + t + '</span>').join('') + '</td>' +
          // Ações em colunas fixas: Observar | Oferta | Pré-contrato (vaga vazia quando não cabe), tudo alinhado linha a linha.
          '<td class="mk-acts-cell"><div class="mk-acts">' + btn(club.watch?.includes(player.id) ? 'Remover' : 'Observar', 'watch-player', player.id, 'small') +
          btn(human ? 'Propor' : 'Oferta', 'offer', owner.id + '|' + player.id, 'small primary', !V2.marketWindow(career, club) || !!player.precontract || !!player.retiring) +
          (player.contract <= 1 && career.week >= Math.ceil(career.lastWeek / 2) && !career.complete && !player.precontract && !player.retiring ?
            btn('Pré-contrato', 'precontract-open', owner.id + '|' + player.id, 'small') : '<span class="mk-gap" aria-hidden="true"></span>') + '</div></td></tr>';
      }).join('') + '</tbody></table></div>' + pager;
  }
  function marketContent(club) {
    if (marketTab === 'concluidas') return online ? ogDeals(club) : '';
    if (marketTab === 'propostas') return marketInbox(club);
    // Celular em pé: a carreira offline usa a mesma lista em cartões do online (a tabela do PC não cabe na largura).
    if (marketTab !== 'livres') return online || mobPort() ? ogMarketRows(club) : marketRows(club);
    const q = plain(market.q.trim());
    const candidates = (career.freeAgents || []).filter(({ player }) => !q || plain(player.name).includes(q))
      .sort((a, b) => b.player.skill - a.player.skill).slice(0, MARKET_LIMIT);
    const per = marketPer || rowsThatFit(318, MARKET_ROW), pages = Math.ceil(candidates.length / per);
    marketPage = Math.max(0, Math.min(marketPage, pages - 1));
    if (!candidates.length) return '<p class="muted">Nenhum jogador livre disponível.</p>';
    return tableMarkup(['Jogador', 'Posição', 'Idade', 'Força', 'Salário por mês', ''], candidates.slice(marketPage * per, (marketPage + 1) * per)
      .map(({ player }) => row([esc(player.name), baseWithSecondary(player) + ' · ' + attrs(player).side, player.age, F(player.skill), money(monthly(V2.salaryDemand(player))),
        btn('Negociar', 'free-open', player.id, 'small primary', !V2.marketWindow(career, club))])), 'grid-table compact') +
      (pages > 1 ? '<div class="pager">' + btn('‹', 'market-page', marketPage - 1, 'small', marketPage === 0) +
        '<b>' + (marketPage + 1) + ' / ' + pages + '</b>' + btn('›', 'market-page', marketPage + 1, 'small', marketPage >= pages - 1) + '</div>' : '');
  }
  function extraContractFields(terms = {}) {
    return '<div class="two-col"><label class="field">Luvas (R$)' + moneyField('contract-bonus', terms.bonus || 0) + '</label>' +
      '<label class="field">Multa rescisória (R$)' + moneyField('contract-clause', terms.clause || 0) + '</label></div>' +
      '<label class="field">Bônus por partida (R$)' + moneyField('contract-appearance', terms.appearance || 0) + '</label>' +
      '<label class="field">Promessa de minutos por jogo<select data-input="contract-minutes">' +
      [option(0, 'Sem promessa', terms.minutes || 0), option(45, '45 minutos', terms.minutes), option(65, '65 minutos', terms.minutes)].join('') + '</select></label>';
  }
  function readExtraContract() {
    return Object.fromEntries(['bonus', 'clause', 'appearance', 'minutes'].map(key => [key, key === 'minutes' ? Number(document.querySelector('[data-input="contract-minutes"]')?.value || 0) : moneyOf('contract-' + key)]));
  }
  // ---------- Mercado online: primeiro os filtros, depois a lista (Procurar) ----------
  const OG_MK_PER = 20;
  const mobPort = () => document.documentElement.dataset.mob === 'port';
  const OG_MK_SALARY = [50000, 100000, 200000, 400000, 800000, 1500000, 3000000, 6000000];
  const OG_MK_FLAGS = [['star', 'star', 'Estrela', 'overall 75+'], ['young', 'base', 'Só jovens', 'até 19 anos'], ['ending', 'agenda', 'Contrato a terminar', 'último ano de contrato'],
    ['precon', 'mail', 'Contrato a terminar em 6 meses', 'pré-contrato: sem pagar ao clube'], ['afford', 'finances', 'Cabe no meu caixa', ''], ['fit', 'training', 'Sem lesão ou suspensão', '']];
  const ogMkActive = () => ['pos', 'side', 'league', 'club', 'nat', 'trait', 'trait2', 'ovrMin', 'ovrMax', 'ageMin', 'ageMax', 'priceMax', 'salMax', 'star', 'young', 'ending', 'precon', 'afford', 'fit'].filter(k => market[k]).length + (market.q.trim() ? 1 : 0);
  function ogMkStep(name, label, value, min, max, step) {
    const now = Number(market[name]) || value;
    return '<div class="og-step"><small>' + label + '</small>' + btn('−', 'mk-step', name + '|' + (-step), 'og-step-btn', now <= min, ' aria-label="Diminuir ' + label + '"') +
      '<b>' + now + '</b>' + btn('+', 'mk-step', name + '|' + step, 'og-step-btn', now >= max, ' aria-label="Aumentar ' + label + '"') + '</div>';
  }
  function ogMarketFilters(club, leagues, clubs) {
    const sel = (name, label, first, items, disabled = false) => '<label class="og-mkf-field' + (market[name] ? ' on' : '') + '"><span>' + label + '</span><select data-input="mk-' + name + '"' + (disabled ? ' disabled' : '') + '><option value="">' + first + '</option>' +
      items.map(([value, text]) => '<option value="' + esc(String(value)) + '"' + (String(market[name]) === String(value) ? ' selected' : '') + '>' + esc(text) + '</option>').join('') + '</select></label>';
    const nats = marketNations(), home = V2.countryName(club.country);
    const { total } = marketSearch(club);
    const window = V2.marketWindow(career, club);
    return '<section class="og-mkf" aria-label="Filtros do mercado">' +
      (window ? '' : '<p class="og-mkf-closed">' + icon('agenda', 16) + 'Janela fechada: dá para procurar, observar e preparar pré-contratos. As ofertas abrem com a janela.</p>') +
      '<div class="og-mkf-grid">' +
        '<label class="og-mkf-field wide"><span>Nome</span><span class="og-mkf-search">' + icon('market', 18) + '<input type="search" data-input="mk-q" placeholder="Em branco para qualquer" value="' + esc(market.q) + '" autocomplete="off"></span></label>' +
        sel('pos', 'Posição', 'Qualquer', marketPositions.map(([code, name]) => [code, name])) +
        sel('side', 'Pé / lado', 'Qualquer', Object.entries(sideLabel)) +
        '<div class="og-mkf-field wide"><span>Overall</span><div class="og-mkf-range">' + ogMkStep('ovrMin', 'Mín.', 1, 1, 99, 5) + '<em>a</em>' + ogMkStep('ovrMax', 'Máx.', 99, 1, 99, 5) + '</div></div>' +
        '<div class="og-mkf-field wide"><span>Valor até</span><div class="og-mkf-money">' +
          '<select data-input="mk-priceMax"' + (market.afford ? ' disabled' : '') + '><option value="">Qualquer</option>' + marketPrices.map(n => '<option value="' + n + '"' + (String(market.priceMax) === String(n) ? ' selected' : '') + '>Até ' + esc(words(n)) + '</option>').join('') + '</select>' +
          '<button type="button" class="og-mkf-cash' + (market.afford ? ' on' : '') + '" data-action="mk-flag" data-value="afford" aria-pressed="' + !!market.afford + '">' + icon('finances', 18) + '<span><b>Até o meu caixa</b><small>' + esc(short(club.budget)) + '</small></span></button></div></div>' +
        sel('salMax', 'Salário mensal até', 'Qualquer', OG_MK_SALARY.map(n => [n, 'Até ' + short(n)])) +
        sel('nat', 'Nacionalidade', 'Qualquer', [['nac', 'Só de ' + home], ['estr', 'Estrangeiros'], ...nats.map(code => [code, V2.countryName(code)])]) +
        sel('trait', 'Característica', 'Qualquer', marketTraits) +
        sel('trait2', 'Outra característica', 'Qualquer', marketTraits.filter(([code]) => code !== market.trait)) +
        sel('league', 'Joga na liga', 'Qualquer', leagues.map(([id, league]) => [id, career.definitions[id.split('-')[0]].name + ' · ' + league.name])) +
        sel('club', 'Clube', market.league ? 'Qualquer' : 'Escolha a liga', clubs.map(entry => [entry.id, entry.name]), !market.league) +
        '<div class="og-mkf-field wide"><span>Idade</span><div class="og-mkf-range">' + ogMkStep('ageMin', 'Mín.', 16, 15, 45, 1) + '<em>a</em>' + ogMkStep('ageMax', 'Máx.', 45, 15, 45, 1) + '</div></div>' +
      '</div>' +
      '<div class="og-mkf-flags">' + OG_MK_FLAGS.filter(([key]) => key !== 'afford').map(([key, ic, label, hint]) =>
        '<button type="button" class="og-mkf-flag' + (market[key] ? ' on' : '') + '" data-action="mk-flag" data-value="' + key + '" aria-pressed="' + !!market[key] + '"><i aria-hidden="true"></i>' + icon(ic, 18) + '<span><b>' + label + '</b>' + (hint ? '<small>' + hint + '</small>' : '') + '</span></button>').join('') + '</div>' +
      '<div class="og-mkf-go">' + btn(icon('swap', 18) + 'Limpar filtros', 'market-clear', '', '') + btn(icon('market', 18) + 'Procurar <small data-mk-count>' + grouped.format(total) + (total === 1 ? ' jogador' : ' jogadores') + '</small>', 'mk-stage', 'list', 'primary', !total) + '</div></section>';
  }
  function ogMarketRows(club) {
    const { list, total } = marketSearch(club);
    if (!list.length) return '<div class="og-empty"><b>Nenhum jogador com esses filtros.</b><p>Volte aos filtros e afrouxe a busca.</p>' + btn('Ajustar filtros', 'mk-stage', 'filters', 'primary') + '</div>';
    const pages = Math.ceil(list.length / OG_MK_PER);
    marketPage = Math.max(0, Math.min(marketPage, pages - 1));
    const shown = list.slice(marketPage * OG_MK_PER, (marketPage + 1) * OG_MK_PER);
    const halfway = career.week >= Math.ceil(career.lastWeek / 2) && !career.complete, watch = new Set(club.watch || []);
    // Lista no estilo de tabela compacta: toque na linha abre a ficha com oferta, observar e pré-contrato.
    const rows = shown.map(([player, owner]) => {
      const a = attrs(player), shown = F(player.skill), price = V2.playerPrice(player);
      const canPre = player.contract <= 1 && halfway && !player.precontract && !player.retiring;
      const flag = player.nat ? '<i class="og-mkr-nat" title="' + esc(V2.countryName(player.nat)) + '">' + esc(player.nat) + '</i>' : '';
      const note = player.injury ? '<em class="og-tag bad">Lesionado</em>' : canPre ? '<em class="og-tag ok">Pré-contrato</em>' : player.contract <= 1 ? '<em class="og-tag warn">Último ano</em>' : '';
      return '<li><button type="button" class="og-mkr pos-' + player.position + (watch.has(player.id) ? ' watched' : '') + '" data-action="pick" data-value="' + esc(owner.id + '|' + player.id) + '">' +
        '<span class="og-mkr-pos"><span class="pos-tag pos-' + player.position + '">' + baseCode(player) + '</span></span>' +
        '<span class="og-mkr-who"><b>' + flag + '<span>' + esc(player.name) + '</span>' + (shown >= 75 ? icon('star', 13) : '') + (watch.has(player.id) ? '<i class="og-mkr-eye" title="Observando">●</i>' : '') + '</b>' +
          '<small>' + crest(owner, 'tiny') + '<span>' + esc(owner.name) + '</span></small></span>' +
        '<span class="og-mkr-age' + (player.age >= 30 ? ' old' : player.age <= 21 ? ' young' : '') + '"><b>' + player.age + 'a</b><small>' + esc(a.traitsShort.slice(0, 2).join('/') || a.side) + '</small></span>' +
        '<span class="og-mkr-ga" title="Gols e assistências na temporada"><b><i>G</i>' + (player.goals || 0) + '</b><b><i>A</i>' + (player.assists || 0) + '</b></span>' +
        '<span class="og-mkr-ovr"><small>Força</small><b>' + shown + '</b></span>' +
        '<span class="og-mkr-val">' + (canPre ? '<b class="free">Sem custo</b><small>só salário · ' + esc(short(monthly(V2.salaryDemand(player)))) + '/mês</small>' : '<b>' + esc(short(price)) + '</b><small>' + esc(short(monthly(player.salary))) + '/mês</small>') + '</span>' +
        (note ? '<span class="og-mkr-note">' + note + '</span>' : '') + '</button></li>';
    }).join('');
    return '<div class="og-mkl-table"><div class="og-mkl-cols" aria-hidden="true"><span>Jogador</span><span>Idade</span><span class="og-mkr-ga"><b>G</b><b>A</b></span><span class="on">Força</span><span>Valor R$</span></div><ul class="og-mkl">' + rows + '</ul></div>' +
      '<div class="pager og-mk-pager"><span>' + (total > list.length ? 'Os ' + list.length + ' melhores de ' + grouped.format(total) : grouped.format(total) + (total > 1 ? ' jogadores' : ' jogador')) + '</span>' +
      (pages > 1 ? btn('‹', 'market-page', marketPage - 1, 'small', marketPage === 0, ' aria-label="Página anterior"') + '<b>' + (marketPage + 1) + ' / ' + pages + '</b>' + btn('›', 'market-page', marketPage + 1, 'small', marketPage >= pages - 1, ' aria-label="Próxima página"') : '') + '</div>';
  }
  function marketView(club) {
    const leagues = Object.entries(career.leagues).filter(([id]) => career.definitions[id.split('-')[0]])
      .sort(([a, x], [b, y]) => career.definitions[a.split('-')[0]].name.localeCompare(career.definitions[b.split('-')[0]].name, 'pt-BR') || x.number - y.number || a.localeCompare(b));
    // Ligas não escolhidas também entram no filtro: os clubes delas vendem jogadores, mas não são jogáveis.
    if (V2.worldOn(career)) {
      const playing = new Set(leagues.map(([id]) => id));
      const extra = Object.values(career.definitions).filter(def => !career.countries.includes(def.country || '')).flatMap(def =>
        (def.divisions || []).map(division => [(def.country || '') + '-' + division.number, { name: division.name + ' (mundo)', number: division.number }]))
        .filter(([id]) => !playing.has(id) && career.definitions[id.split('-')[0]])
        .sort(([a, x], [b, y]) => career.definitions[a.split('-')[0]].name.localeCompare(career.definitions[b.split('-')[0]].name, 'pt-BR') || x.number - y.number);
      leagues.push(...extra);
    }
    const clubs = market.league ? [...Object.values(career.clubs), ...V2.worldClubs(career)].filter(entry => entry.country + '-' + entry.division === market.league && entry.id !== club.id)
      .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR')) : [];
    // Filtros do mercado: busca, posições em botões, grupos com rótulo (Origem e Perfil), filtros ativos removíveis.
    const field = (name, label, first, items, disabled = false) => '<label class="mkf-field' + (market[name] ? ' on' : '') + '"><span>' + label + '</span><select data-input="mk-' + name + '"' + (disabled ? ' disabled' : '') + '><option value="">' + first + '</option>' +
      items.map(([value, text]) => '<option value="' + esc(String(value)) + '"' + (String(market[name]) === String(value) ? ' selected' : '') + '>' + esc(text) + '</option>').join('') + '</select></label>';
    const nats = marketNations(), home = V2.countryName(club.country);
    const leagueName = id => { const league = leagues.find(([key]) => key === id); return league ? career.definitions[id.split('-')[0]].name + ' · ' + league[1].name : id; };
    const natName = value => value === 'nac' ? 'Só de ' + home : value === 'estr' ? 'Estrangeiros' : V2.countryName(value);
    const active = [
      market.pos && ['pos', BASE_LABEL[baseOf(market.pos)] || market.pos],
      market.league && ['league', leagueName(market.league)],
      market.club && ['club', clubs.find(entry => entry.id === market.club)?.name || 'Clube'],
      market.nat && ['nat', natName(market.nat)],
      market.trait && ['trait', marketTraits.find(([code]) => code === market.trait)?.[1] || market.trait],
      market.ovr && ['ovr', OVR_BANDS.find(([band]) => band === market.ovr)?.[1] || market.ovr],
      market.age && ['age', 'Até ' + market.age + ' anos'],
      market.price && ['price', 'Até ' + words(Number(market.price))],
      market.side && ['side', 'Lado ' + (sideLabel[market.side] || market.side).toLowerCase()],
      market.trait2 && ['trait2', marketTraits.find(([code]) => code === market.trait2)?.[1] || market.trait2],
      (market.ovrMin || market.ovrMax) && ['ovrMin', 'Overall ' + (market.ovrMin || 1) + '–' + (market.ovrMax || 99)],
      (market.ageMin || market.ageMax) && ['ageMin', 'Idade ' + (market.ageMin || 16) + '–' + (market.ageMax || 45)],
      market.priceMax && !market.afford && ['priceMax', 'Até ' + words(Number(market.priceMax))],
      market.salMax && ['salMax', 'Salário até ' + short(Number(market.salMax))],
      ...OG_MK_FLAGS.filter(([key]) => market[key]).map(([key, , label]) => [key, label])
    ].filter(Boolean);
    const open = marketFiltersOpen ?? !document.documentElement.dataset.mob;
    const chip = (value, text, on, cls = '') => '<button type="button" class="mkf-chip' + (on ? ' on' : '') + cls + '" data-action="mk-set" data-value="' + esc(value) + '" aria-pressed="' + on + '">' + text + '</button>';
    const filters = '<section class="mkf' + (open ? ' open' : '') + '" aria-label="Filtros do mercado">' +
      '<div class="mkf-top"><label class="mkf-search">' + icon('market', 18) + '<input type="search" data-input="mk-q" placeholder="Buscar jogador" aria-label="Nome do jogador" value="' + esc(market.q) + '" autocomplete="off"></label>' +
      '<button type="button" class="mkf-toggle" data-action="mk-filters" aria-expanded="' + open + '">' + icon('filter', 18) + '<span>Filtros</span>' + (active.length ? '<b>' + active.length + '</b>' : '') + '</button></div>' +
      '<div class="mkf-body">' +
        '<div class="mkf-row"><span class="mkf-label">Posição</span><div class="mkf-chips">' + chip('pos|', 'Todas', !market.pos) +
          marketPositions.map(([code, name]) => chip('pos|' + code, code, baseOf(market.pos) === code, ' pos-' + code).replace('<button', '<button title="' + name + '"')).join('') + '</div></div>' +
        (nats.length ? '<div class="mkf-row"><span class="mkf-label">Nacionalidade</span><div class="mkf-chips">' + chip('nat|', 'Todas', !market.nat) + chip('nat|nac', 'Só de ' + esc(home), market.nat === 'nac') + chip('nat|estr', 'Estrangeiros', market.nat === 'estr') +
          '<label class="mkf-inline' + (market.nat && market.nat !== 'nac' && market.nat !== 'estr' ? ' on' : '') + '"><select data-input="mk-nat" aria-label="País"><option value="">País específico</option>' +
          nats.map(code => '<option value="' + esc(code) + '"' + (market.nat === code ? ' selected' : '') + '>' + esc(V2.countryName(code)) + '</option>').join('') + '</select></label></div></div>' : '') +
        '<div class="mkf-groups"><fieldset class="mkf-group"><legend>Origem</legend>' +
          field('league', 'Liga', 'Todas as ligas', leagues.map(([id, league]) => [id, career.definitions[id.split('-')[0]].name + ' · ' + league.name])) +
          field('club', 'Clube', market.league ? 'Todos os clubes' : 'Escolha a liga', clubs.map(entry => [entry.id, entry.name]), !market.league) + '</fieldset>' +
        '<fieldset class="mkf-group"><legend>Perfil</legend>' +
          field('ovr', 'Overall', 'Qualquer', OVR_BANDS.map(([band, text]) => [band, text.replace('Overall ', '')])) +
          field('age', 'Idade máxima', 'Qualquer', [19, 21, 23, 25, 28, 30, 33].map(n => [n, 'Até ' + n + ' anos'])) +
          field('price', 'Valor máximo', 'Qualquer', marketPrices.map(n => [n, 'Até ' + words(n)])) +
          field('trait', 'Característica', 'Qualquer', marketTraits) + '</fieldset></div>' +
        '<button type="button" class="mkf-done" data-action="mk-filters">Ver resultados</button>' +
      '</div>' +
      (active.length ? '<div class="mkf-active"><span class="mkf-label">Ativos</span>' + active.map(([name, text]) =>
        '<button type="button" class="mkf-tag" data-action="mk-set" data-value="' + name + '|" aria-label="Remover filtro ' + esc(text) + '">' + esc(text) + icon('close', 14) + '</button>').join('') +
        '<button type="button" class="mkf-reset" data-action="market-clear">Limpar tudo</button></div>' : '') +
      '</section>';
    const window = V2.marketWindow(career, club);
    const tabs = [['busca', 'Buscar'], ['observados', 'Observados'], ['livres', 'Livres'], ['propostas', 'Propostas (' + (V2.marketOffers(career, club.id).length + ocOffers().length) + ')']].map(([id, label]) =>
      btn(label, 'market-tab', id, 'subtab' + (id === marketTab ? ' on' : ''))).join('');
    const searching = marketTab === 'livres' ? '<input type="search" data-input="mk-q" aria-label="Buscar jogador livre" value="' + esc(market.q) + '">' : marketTab === 'propostas' ? '' : filters;
    if (online) {
      const offers = V2.marketOffers(career, club.id).length + ocOffers().length, watching = (club.watch || []).length;
      const ogTabs = [['busca', 'Buscar', ''], ['observados', 'Observados', watching], ['livres', 'Livres', (career.freeAgents || []).length], ['propostas', 'Propostas', offers], ['concluidas', 'Concluídas', '']].map(([id, label, k]) =>
        '<button type="button" role="tab" class="og-chip' + (id === marketTab ? ' on' : '') + (id === 'propostas' && offers ? ' hot' : '') + '" aria-selected="' + (id === marketTab) + '" data-action="market-tab" data-value="' + id + '">' + label + (k !== '' ? ' <small>' + k + '</small>' : '') + '</button>').join('');
      const strip = '<div class="og-mk-strip"><span><small>Caixa</small><b>R$ ' + esc(short(club.budget)) + '</b></span><span><small>Janela</small><b class="' + (window ? 'og-ok' : 'og-off') + '">' + (window ? esc(window[0].toUpperCase() + window.slice(1)) : 'Fechada') + '</b></span>' +
        '<span><small>Propostas</small><b>' + offers + '</b></span></div>';
      const filtering = marketTab === 'busca' && marketStage === 'filters';
      const count = ogMkActive();
      const found = marketTab === 'busca' || marketTab === 'observados' ? marketSearch(club).total : 0;
      const seg = marketTab === 'busca' ? '<div class="og-mk-seg" role="tablist" aria-label="Filtros ou lista">' +
        '<button type="button" role="tab" aria-selected="' + filtering + '" class="' + (filtering ? 'on' : '') + '" data-action="mk-stage" data-value="filters">' + icon('filter', 18) + 'Filtros' + (count ? ' <b>' + count + '</b>' : '') + '</button>' +
        '<button type="button" role="tab" aria-selected="' + !filtering + '" class="' + (filtering ? '' : 'on') + '" data-action="mk-stage" data-value="list"' + (found ? '' : ' disabled') + '>' + icon('agenda', 18) + 'Lista <b>' + (found > 999 ? '999+' : found) + '</b></button></div>' : '';
      const listHead = marketTab === 'busca' || marketTab === 'observados' ? '<div class="og-mkl-head"><span>' + grouped.format(found) + (found === 1 ? ' jogador encontrado.' : ' jogadores encontrados.') + '</span>' +
        '<label class="og-mkl-sort">' + icon('swap', 16) + '<select data-input="mk-sort" aria-label="Ordenar">' + [['', 'Força'], ['idade', 'Mais novos'], ['valor', 'Mais baratos'], ['caro', 'Mais caros'], ['salario', 'Menor salário']].map(([v, t]) => '<option value="' + v + '"' + (market.sort === v ? ' selected' : '') + '>' + t + '</option>').join('') + '</select></label></div>' +
        (marketTab === 'busca' && active.length ? '<div class="mkf-active og-mkl-active">' + active.map(([name, text]) => '<button type="button" class="mkf-tag" data-action="mk-set" data-value="' + name + '|" aria-label="Remover filtro ' + esc(text) + '">' + esc(text) + icon('close', 14) + '</button>').join('') + '</div>' : '') : '';
      const body = filtering ? ogMarketFilters(club, leagues, clubs) : marketTab === 'concluidas' ? ogDeals(club) : marketTab === 'livres' ? '<label class="og-mkf-search solo">' + icon('market', 18) + '<input type="search" data-input="mk-q" placeholder="Buscar jogador livre" value="' + esc(market.q) + '" autocomplete="off"></label><div id="market-results">' + marketContent(club) + '</div>' :
        listHead + '<div id="market-results">' + marketContent(club) + '</div>';
      return '<div class="market fill og-page og-market' + (filtering ? ' og-mk-filtering' : ' og-mk-listing') + '"><div class="board-head"><h1>' + (filtering ? 'Procurar jogadores' : 'Mercado') + '</h1></div>' + strip +
        '<div class="og-chips" role="tablist" aria-label="Mercado">' + ogTabs + '</div>' + seg + body + '</div>';
    }
    return '<div class="market fill' + (mobPort() ? ' og-off' : '') + '"><header class="board-head"><h1>Mercado</h1><nav class="subtabs">' + tabs + '</nav><small>' +
      (window ? 'Janela ' + window : 'Janela fechada') + ' · Saldo <b>' + money(club.budget) + '</b></small></header>' +
      searching + '<div id="market-results">' + marketContent(club) + '</div></div>';
  }

  /* ---------- carreira: telas ---------- */
  // Elenco online: números do elenco, alertas que pedem ação e filtro por setor em cima da mesma tabela do jogo.
  let ogSquadPos = '';
  const OG_SECTORS = [['', 'Todos'], ['G', 'Goleiros'], ['L', 'Laterais'], ['Z', 'Zagueiros'], ['M', 'Meias'], ['A', 'Atacantes']];
  function ogSquad(club) {
    const lineup = V2.lineUp(club), n = club.players.length;
    const avg = Math.round(club.players.reduce((sum, player) => sum + player.fitness, 0) / Math.max(1, n));
    const age = (club.players.reduce((sum, player) => sum + player.age, 0) / Math.max(1, n)).toFixed(1).replace('.', ',');
    const force = F(lineup.reduce((sum, player) => sum + player.skill, 0) / Math.max(1, lineup.length));
    const out = club.players.filter(player => statusOf(player)).length;
    const tired = club.players.filter(player => player.fitness < 80).length;
    const ending = club.players.filter(player => player.contract <= 1 && !player.precontract && !player.retiring).length;
    const loans = club.players.filter(player => player.loan).length;
    const alerts = [
      out && ['warn', out + (out === 1 ? ' fora (lesão ou suspensão)' : ' fora (lesão ou suspensão)'), 'view', 'lineup', 'Escalação'],
      tired && ['', tired + (tired === 1 ? ' jogador cansado' : ' jogadores cansados'), 'view', 'training', 'CT'],
      ending && ['', ending + (ending === 1 ? ' contrato termina' : ' contratos terminam') + ' nesta temporada', 'og-fin-contracts', '', 'Contratos'],
      loans && ['', loans + (loans === 1 ? ' emprestado' : ' emprestados') + ' para o seu clube'],
    ].filter(Boolean);
    if (ogSquadPos && !club.players.some(player => baseCode(player) === ogSquadPos)) ogSquadPos = '';
    const chips = '<div class="og-chips" role="tablist" aria-label="Setor">' + OG_SECTORS.map(([id, label]) => {
      const k = id ? club.players.filter(player => baseCode(player) === id).length : n;
      return '<button type="button" role="tab" class="og-chip' + (ogSquadPos === id ? ' on' : '') + '" aria-selected="' + (ogSquadPos === id) + '" data-action="og-squad-pos" data-value="' + id + '">' + label + ' <small>' + k + '</small></button>';
    }).join('') + '</div>';
    return '<div class="og-page og-squad"><div class="board-head"><h1>Elenco</h1></div>' +
      '<div class="og-kpis og-kpis-5"><div><small>Jogadores</small><b>' + n + '<em class="og-wide"> · ' + lineup.length + ' titulares</em></b></div><div><small>Força<span class="og-wide"> dos titulares</span></small><b>' + force + '</b></div>' +
      '<div><small>Energia<span class="og-wide"> média</span></small><b>' + avg + '%</b><i class="og-meter' + (avg < 80 ? ' mid' : '') + '"><i style="width:' + avg + '%"></i></i></div><div><small>Idade média</small><b>' + age + '<em> anos</em></b></div>' +
      '<div><small>Valor do elenco</small><b>' + short(squadValue(club)) + '</b></div></div>' +
      (alerts.length ? '<ul class="og-alerts">' + alerts.map(([tone, text, action, value, label]) => '<li class="' + tone + '"><i aria-hidden="true"></i><span>' + esc(text) + '</span>' + (action ? btn(label, action, value, 'small') : '') + '</li>').join('') + '</ul>' : '') +
      chips + playerTable(club, { own: true, filter: ogSquadPos ? player => baseCode(player) === ogSquadPos : null }) + '</div>';
  }
  function squad(club) {
    if (online) return ogSquad(club);
    const lineup = V2.lineUp(club);
    const avg = Math.round(club.players.reduce((sum, player) => sum + player.fitness, 0) / club.players.length);
    return '<div class="board-head"><h1>Elenco</h1><div class="head-facts"><span>' + count(club.players.length, 'jogador', 'jogadores') + '</span><span>Força média dos titulares <b>' +
      F(lineup.reduce((sum, player) => sum + player.skill, 0) / Math.max(1, lineup.length)) + '</b></span><span>Energia média <b>' + avg + '%</b></span><span>Valor do elenco <b>' +
      short(squadValue(club)) + '</b></span></div></div>' + playerTable(club, { own: true });
  }
  // Escalação no estilo Brasfoot: vagas fixas no campo, arrastar e soltar com encaixe, banco e não relacionados.
  const fitClass = fit => fit >= .92 ? 'fit-ok' : fit >= .6 ? 'fit-mid' : 'fit-bad';
  const fitText = fit => fit === 1 ? 'Posição natural' : fit >= .92 ? 'Posição secundária' : fit >= .6 ? 'Adaptado (' + Math.round(fit * 100) + '%)' : 'Improvisado (' + Math.round(fit * 100) + '%)';
  // Camisa com nome e "POS - F:66 E:100", como no Brasfoot. No campo e nos blocos de reservas.
  // Nome curto para o campo (como no Brasfoot): o último sobrenome, ou os dois últimos nomes quando o último é Júnior, Filho, Neto...
  function shortName(name) {
    const parts = String(name).trim().split(/\s+/);
    if (parts.length < 2) return parts[0] || '';
    const last = parts.at(-1);
    return /^(jr\.?|júnior|junior|filho|neto|sobrinho|ii|iii)$/i.test(last) ? parts.slice(-2).join(' ') : last;
  }
  function playerChip(club, player, coming, where, slot) {
    const status = !V2.available(player, coming) ? (player.injury ? statusOf(player) : { text: coming?.discipline === 'BRA-2' ? 'Suspenso na Série B' : coming?.cup ? 'Suspenso na copa' : statusOf(player)?.text || 'Suspenso' }) : null;
    const fit = slot ? V2.slotFit(player, slot.position) : 1;
    const picked = gridPick === player.id ? ' picked' : '';
    const title = player.name + ' · ' + posCode(player) + (slot ? ' jogando de ' + slot.label + ' · ' + fitText(fit) : '') + (status ? ' · ' + status.text : '');
    return '<div class="gp ' + (slot ? fitClass(fit) : '') + (status ? ' out' : '') + (player.fitness < 85 ? ' tired' : '') + picked + '" data-drag="' + esc(player.id) + '"' + (slot ? '' : ' data-drop="p:' + esc(player.id) + '"') +
      (status && player.injury > 0 ? ' data-injured="1"' : '') + ' tabindex="0" role="button" title="' + esc(title) + '" aria-label="' + esc(title) + '">' +
      shirt(player.position === 'GOL' ? { color: '#2e3238' } : club) + (slot ? '' : '<i class="gp-pos">' + posCode(player) + '</i>') + '<span class="gp-name">' + esc(shortName(player.name)) + '</span>' +
      '<span class="gp-meta">' + (slot ? '<i class="fit-dot"></i>' : '') + '<span class="gp-p">' + posCode(player) + ' - </span><span class="gp-f">F</span>' + F(player.skill) + '<span class="gp-e' + (player.fitness < 60 ? ' lo' : player.fitness < 80 ? ' mid' : '') + '"> E' + player.fitness + '</span></span>' + (status ? '<span class="gp-status">' + esc(status.text) + '</span>' : '') + '</div>';
  }
  // Afinidade tática: conhecimento do treinador (vai com ele) + entrosamento do elenco (fica no clube).
  function affinityChip(club, coming) {
    if (!V2.tacticAffinity) return '';
    const a = V2.tacticAffinity(career, club, V2.lineUp(club, coming));
    const tip = 'Conhecimento do treinador no ' + a.shape + ': ' + a.know + '% (vai com você) · Entrosamento do elenco: ' + a.sync + '% (fica no clube) · bônus +' + a.points.toFixed(1) + ' nos atributos';
    return '<span class="affinity" data-tip="' + esc(tip) + '" aria-label="' + esc(tip) + '">Afinidade <b>' + a.total + '%</b><i class="aff-bar"><i style="width:' + a.total + '%"></i></i></span>';
  }
  // Celular (deitado ou em pé): todo campo é o mesmo campo horizontal da partida (goleiro à esquerda, ataque à direita).
  // A grade vertical da Escalação (goleiro embaixo) é girada. `left`/`top` são as coordenadas do campo em pé, em %.
  const landPitch = () => document.documentElement.dataset.mob === 'land';
  const spotStyle = (left, top) => landPitch() ? 'left:' + (5 + (100 - top) * .9).toFixed(1) + '%;top:' + (7 + left * .86).toFixed(1) + '%' : 'left:' + left + '%;top:' + Number(top).toFixed(1) + '%';
  /* Altura de cada linha no desenho do campo. As vagas do motor ficam onde estão (a tática não muda); na tela as linhas
     do meio e do ataque (MC, MEI, SA, pontas, ATA) ganham mais espaço entre si para não ficarem grudadas. */
  const PITCH_ROWS = [[0, 4], [14, 10], [21, 18], [27, 26], [32, 34], [37.5, 42], [47, 50], [57.5, 59], [70, 68], [74.5, 74], [83.5, 83], [92, 92], [100, 100]];
  function pitchY(y) {
    for (let i = 1; i < PITCH_ROWS.length; i++) {
      const [a, da] = PITCH_ROWS[i - 1], [b, db] = PITCH_ROWS[i];
      if (y <= b) return da + (db - da) * (y - a) / (b - a);
    }
    return y;
  }
  function lineupView(club) {
    const coming = upcoming(club, 1)[0] || (club.nation ? { cup: true, comp: 'WC' } : null);
    const grid = V2.gridOf(club, coming);
    const active = Object.keys(grid);
    const effective = Object.fromEntries(V2.gridSlots(active).map(slot => [slot.key, slot]));
    const holes = active.some(key => !grid[key] && key !== 'gol');
    const benchIds = V2.benchList(club, coming).filter(id => !Object.values(grid).includes(id));
    const used = new Set([...Object.values(grid), ...benchIds]);
    const byId = id => club.players.find(player => player.id === id);
    const marks = id => dutyMarks(id);
    const slots = () => V2.GRID.map(base => {
      const on = base.key in grid, slot = effective[base.key] || base;
      const player = on && grid[base.key] && byId(grid[base.key]);
      const style = ' style="' + spotStyle(slot.x, 9 + (pitchY(slot.y) - 10) * 1.0) + '"';
      if (player) return '<div class="slot on' + (base.key === 'gol' ? ' gk' : '') + '" data-drop="' + base.key + '" data-key="' + base.key + '"' + style + '>' + playerChip(club, player, coming, 'slot', slot) + (marks(player.id) ? '<span class="duty-marks">' + marks(player.id) + '</span>' : '') + '</div>';
      return '<div class="slot ' + (on ? 'on empty' : 'off') + '" data-drop="' + base.key + '" data-key="' + base.key + '"' + style + ' tabindex="-1">' + (on ? shirt({ color: '#f4f4f4' }) : '') + '<span>' + slot.label + '</span></div>';
    }).join('');
    const bench = benchIds.map(byId).filter(Boolean);
    const rest = club.players.filter(player => !used.has(player.id)).sort((a, b) => posOrder.indexOf(posCode(a)) - posOrder.indexOf(posCode(b)) || b.skill - a.skill);
    const name = V2.formationName(active);
    const shapes = Object.keys(V2.SHAPES);
    const next = coming, rival = next && teamOf(next.home === club.id ? next.away : next.home);
    const presets = club.tactic.presets || [];
    const pick = gridPick && byId(gridPick);
    // Capitão e batedores (escolha do treinador ou automática). No gramado, só a braçadeira do capitão.
    const starters = V2.lineUp(club, coming), duty = V2.setPieceRoles(club, starters);
    const dutyMarks = id => duty.captain?.player.id === id ? '<i class="duty-mark d-c" title="Capitão">C</i>' : '';
    const leader = duty.captain ? V2.captainBonus(duty.captain.player) : 0;
    // Online: o servidor recusa mudanças com a rodada em jogo ou com o "pronto" confirmado (modo clássico); avisar antes.
    const lock = online && onlineLineupLock();
    return '<div class="board-head"><h1>Escalação</h1>' + (lock ? '<div class="og-lock" role="status">' + icon(lock.icon, 18) + '<span>' + lock.text + '</span>' + (lock.action || '') + '</div>' : '') + '<small class="lineup-help">' + (pick ? 'Agora clique no destino de <b>' + esc(pick.name) + '</b> (vaga, jogador ou banco). Esc cancela.' :
        'Arraste ou clique no jogador e depois no destino.') + '</small><div class="head-facts"><span class="formation-name">Formação <b>' + esc(name) + '</b></span>' +
      '<span>Força dos titulares <b>' + F(V2.lineUp(club, coming).reduce((sum, player) => sum + player.skill, 0) / 11) + '</b></span>' + affinityChip(club, coming) + '</div></div>' +
      
      '<div class="lineup-grid fill bf-lineup' + (holes ? ' has-holes' : '') + (pick ? ' picking' : '') + '"><div class="pitch-wrap"><div class="pitch' + (landPitch() ? ' horiz' : '') + '" data-pitch><span class="box top"></span><span class="box bottom"></span><span class="half"></span><span class="circle"></span>' + slots() + '</div>' +
      '<div class="fit-legend"><span><i class="fit-dot fit-ok"></i>Na posição</span><span><i class="fit-dot fit-mid"></i>Adaptado</span><span><i class="fit-dot fit-bad"></i>Improvisado</span></div></div>' +
      '<div class="lineup-side"><section class="bench lists"><div class="list-head"><h3>Banco de reservas <small>' + bench.length + '/' + V2.BENCH_SIZE + '</small></h3></div><div class="drop-list" data-drop="banco">' +
      bench.map(player => playerChip(club, player, coming, 'banco')).join('') + Array.from({ length: Math.max(0, V2.BENCH_SIZE - bench.length) }, () => '<div class="gp blank" aria-hidden="true">' + shirt({ color: '#f4f4f4' }) + '</div>').join('') + '</div>' +
      '<div class="list-head"><h3>Jogadores disponíveis <small>' + rest.length + '</small></h3></div><div class="drop-list rest" data-drop="fora">' + rest.map(player => playerChip(club, player, coming, 'fora')).join('') + '</div></section>' +
      '<section class="tactic-box"><div class="tactic-fields">' +
      '<label class="field">Seleção automática<select data-input="tactic" data-name="formation">' + (shapes.includes(name) ? '' : '<option value="" selected>Personalizada (' + esc(name) + ')</option>') +
        shapes.map(value => option(value, value, name)).join('') + '</select></label>' +
      '<label class="field">Mentalidade<select data-input="tactic" data-name="mentality">' + Object.entries(V2.mentalities).map(([value, label]) => option(value, label, club.tactic.mentality)).join('') + '</select></label>' +
      '<label class="field">Estilo de jogo<select data-input="tactic" data-name="style">' + Object.entries(V2.humanStyles).map(([value, label]) => option(value, label, club.tactic.style)).join('') + '</select></label>' +
      '<label class="field">Marcação<select data-input="tactic" data-name="intensity">' + Object.entries(intensityLabel).map(([value, label]) => option(value, label, club.tactic.intensity)).join('') + '</select></label>' +
      '<label class="field">Concentrar ataques<select data-input="tactic" data-name="corridor">' + [[0, 'Segue o estilo'], [1, 'Pelo meio'], [2, 'Misto'], [3, 'Pelas laterais']].map(([value, label]) => option(String(value), label, String(club.tactic.corridor || 0))).join('') + '</select></label>' +
      dutyBox(club, duty, leader) +
      awayKitField(club) +
      '<div class="field presets"><span>Escalações salvas</span><div class="preset-row">' +
        (presets.length ? presets.map((preset, index) => '<span class="preset">' + btn(esc(preset.name), 'preset-load', index, 'small') + '<button type="button" class="icon-only small" data-action="preset-delete" data-value="' + index + '" aria-label="Apagar ' + esc(preset.name) + '">' + icon('close', 12) + '</button></span>').join('') : '<small class="muted">Nenhuma ainda.</small>') +
        '</div><div class="preset-save"><input type="text" maxlength="24" data-input="preset-name" placeholder="Nome da escalação">' + btn('Salvar', 'preset-save', '', 'small', presets.length >= V2.PRESET_LIMIT) + '</div></div></div>' +
      '<div class="opponent">' + (rival ? crest(rival, '') + '<div><small>Adversário · ' + (next.home === club.id ? 'em casa' : 'fora') + ' · ' + esc(compName(next)) + '</small><b>' + esc(rival.name) + '</b></div>' :
        '<small class="muted">Sem adversário definido.</small>') +
      btn('Seleção automática', 'auto-lineup', '', 'small') + '</div></section></div></div>';
  }
  // Capitão e bola parada: um cartão por função; tocar abre a lista dos titulares com a nota de cada um nela.
  const DUTY_ROLES = [
    ['captain', 'Capitão', 'Braçadeira', 'Liderança: idade, força e jogos. Passa a braçadeira ao próximo se sair de campo.'],
    ['penalty', 'Pênaltis', 'Cobrador', 'Finalização e frieza de quem bate mudam a chance de gol.'],
    ['freeKick', 'Faltas', 'Cobrador', 'Técnica, finalização e frieza de quem cobra mudam a chance de gol na falta direta.'],
    ['cornerRight', 'Escanteio direito', 'Cobrador', 'Cruzamento, técnica e passe melhoram a bola na área pelo lado direito.'],
    ['cornerLeft', 'Escanteio esquerdo', 'Cobrador', 'Cruzamento, técnica e passe melhoram a bola na área pelo lado esquerdo.']];
  const dutyIcon = role => ({
    captain: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="7" width="16" height="10" rx="3" fill="currentColor" opacity=".25"/><path d="M10.5 9.6a3 3 0 1 0 0 4.8" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
    penalty: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 5h18v9" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M3 5v9" stroke="currentColor" stroke-width="1.8"/><circle cx="12" cy="19" r="2.4" fill="currentColor"/></svg>',
    freeKick: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 4v9M17 4v9M20 4v9" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><circle cx="5.5" cy="18" r="2.4" fill="currentColor"/><path d="M7.5 16c3-4 8-6 12-5" fill="none" stroke="currentColor" stroke-width="1.4" stroke-dasharray="2 2"/></svg>',
    cornerRight: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 21V5" stroke="currentColor" stroke-width="1.8"/><path d="M20 5l-6 2.5 6 2.5z" fill="currentColor"/><path d="M4 21h16" stroke="currentColor" stroke-width="1.8"/><circle cx="17" cy="18" r="2" fill="currentColor"/></svg>',
    cornerLeft: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 21V5" stroke="currentColor" stroke-width="1.8"/><path d="M4 5l6 2.5-6 2.5z" fill="currentColor"/><path d="M4 21h16" stroke="currentColor" stroke-width="1.8"/><circle cx="7" cy="18" r="2" fill="currentColor"/></svg>'
  })[role];
  const dutyNote = (role, player) => role === 'captain' ? '+' + String(V2.captainBonus(player)).replace('.', ',') : String(Math.round(V2.takerNote(role, player)));
  function dutyBox(club, duty, leader) {
    if (club.nation && !club.tactic) return '';
    return '<section class="duty-box" aria-label="Capitão e bola parada"><header><h3>Capitão e bola parada</h3>' +
      (leader ? '<small>Liderança do capitão: <b>+' + String(leader).replace('.', ',') + '</b> de frieza e concentração no time</small>' : '<small>Toque para escolher quem assume cada função.</small>') + '</header>' +
      '<div class="duty-cards">' + DUTY_ROLES.map(([role, label, kind]) => {
        const info = duty[role], player = info?.player;
        return '<button type="button" class="duty-card r-' + role + (info?.auto ? ' auto' : ' own') + '" data-action="duty-open" data-value="' + role + '">' +
          '<span class="dc-ico">' + dutyIcon(role) + '</span><span class="dc-txt"><small>' + label + '</small><b>' + (player ? esc(shortName(player.name)) : '—') + '</b>' +
          '<em>' + (info?.missing ? 'Fora do time · automático' : info?.auto ? 'Automático' : 'Escolhido') + '</em></span>' +
          (player ? '<span class="dc-note" title="' + (role === 'captain' ? 'Liderança para o time' : 'Nota nesta cobrança') + '">' + dutyNote(role, player) + '</span>' : '') + '</button>';
      }).join('') + '</div></section>';
  }
  function dutyPicker(club, role) {
    const [, label, , hint] = DUTY_ROLES.find(entry => entry[0] === role) || [];
    const coming = upcoming(club, 1)[0] || null, starters = V2.lineUp(club, coming), duty = V2.setPieceRoles(club, starters);
    const current = club.tactic[V2.SET_PIECE_KEYS[role]] || '';
    const auto = V2.setPieceRoles({ ...club, tactic: { ...club.tactic, [V2.SET_PIECE_KEYS[role]]: '' } }, starters)[role]?.player;
    const score = player => role === 'captain' ? V2.captainBonus(player) * 50 : V2.takerNote(role, player);
    const list = starters.slice().sort((a, b) => score(b) - score(a) || b.skill - a.skill);
    const top = Math.max(1, ...list.map(score));
    const row = (player, chosen) => '<li><button type="button" class="dp-row' + (chosen ? ' on' : '') + '" data-action="duty-set" data-value="' + esc(role + '|' + player.id) + '">' +
      shirt(club) + '<span class="dp-who"><b>' + esc(player.name) + '</b><small><span class="pos-tag pos-' + player.position + '">' + posCode(player) + '</span>' +
      (role === 'captain' ? player.age + ' anos · força ' + F(player.skill) : 'Força ' + F(player.skill)) + '</small></span>' +
      '<span class="dp-score"><b>' + dutyNote(role, player) + '</b><i><s style="width:' + Math.round(score(player) / top * 100) + '%"></s></i></span>' +
      (chosen ? '<span class="dp-check" aria-label="Escolhido">✓</span>' : '') + '</button></li>';
    return '<div class="duty-picker r-' + role + '"><p class="dp-hint"><span class="dc-ico">' + dutyIcon(role) + '</span>' + esc(hint) + '</p>' +
      '<ul class="dp-list"><li><button type="button" class="dp-row dp-auto' + (!current || duty[role]?.missing ? ' on' : '') + '" data-action="duty-set" data-value="' + esc(role + '|') + '">' +
        '<span class="dp-autoico">A</span><span class="dp-who"><b>Automático</b><small>O melhor em campo assume' + (auto ? ': hoje, ' + esc(auto.name) : '') + '</small></span>' +
        (!current || duty[role]?.missing ? '<span class="dp-check" aria-label="Escolhido">✓</span>' : '') + '</button></li>' +
      list.map(player => row(player, current === player.id && !duty[role]?.missing)).join('') + '</ul>' +
      '<p class="dp-foot">Só os titulares aparecem. Se o escolhido sair de campo, o melhor que estiver em campo assume.</p></div>';
  }
  // Uniforme reserva: o treinador escolhe a cor da camisa e do detalhe. A partida usa o reserva fora de casa quando a
  // camisa titular se confunde com a do mandante (sem escolha, um reserva automático que contraste).
  function awayKitField(club) {
    if (club.nation) return '';
    const kit = club.kit2 || {}, main = /^#[0-9a-f]{6}$/i.test(club.color) ? club.color : '#1c7f6c';
    const options = (current, auto) => '<option value=""' + (current ? '' : ' selected') + '>' + auto + '</option>' +
      KIT_COLORS.map(([hex, label]) => '<option value="' + hex + '"' + (current === hex ? ' selected' : '') + '>' + label + '</option>').join('');
    return '<div class="field kit-box"><span>Uniformes</span><div class="kit-row">' +
      '<figure class="kit-pv">' + shirt(club) + '<figcaption>Titular</figcaption></figure>' +
      '<figure class="kit-pv">' + (kit.a ? kitShirt(kit.a, kit.b) : kitShirt(UltraPitch.luma?.(main) > .55 ? '#151a22' : '#f4f4f2', main)) + '<figcaption>Reserva' + (kit.a ? '' : ' (automático)') + '</figcaption></figure>' +
      '<label class="field">Camisa reserva<select data-input="away-kit" data-name="a">' + options(kit.a || '', 'Automático') + '</select></label>' +
      '<label class="field">Detalhe<select data-input="away-kit" data-name="b"' + (kit.a ? '' : ' disabled') + '>' + options(kit.b || '', 'Sem detalhe') + '</select></label>' +
      '</div><small class="kit-note">Fora de casa, o time entra com o reserva quando a camisa titular se confunde com a do mandante.</small></div>';
  }
  // Seleção: convocação (até 23 jogadores da nacionalidade) e escalação para a Copa do Mundo.
  let nationTab = 'callup';
  function nationView(club) {
    const nation = myNation();
    const code = nation.code, wc = career.cups.WC;
    const inCup = wc && (wc.entrants || []).includes(nation.id);
    const status = inCup ? cupStatus(wc, nation.id) : '';
    const nextCup = career.year + ((2 - career.year % 4 + 4) % 4 || (wc ? 0 : 4));
    const tabs = '<div class="tabs">' + btn('Convocação <small>' + nation.callup.length + '/' + V2.CALLUP + '</small>', 'nation-tab', 'callup', nationTab === 'callup' ? 'small primary' : 'small') +
      btn('Escalação', 'nation-tab', 'lineup', nationTab === 'lineup' ? 'small primary' : 'small') + '</div>';
    const head = '<div class="board-head"><h1>' + crest(nation, 'large') + ' Seleção ' + esc(nation.name) + '</h1><div class="head-facts"><span>Força <b>' + F(nation.strength) + '</b></span>' +
      '<span>' + (inCup ? esc(wc.name) + (status ? ' · <b>' + esc(status) + '</b>' : '') : wc ? 'Fora da ' + esc(wc.name) : 'Próxima Copa do Mundo em ' + nextCup) + '</span></div>' + tabs + '</div>';
    if (nationTab === 'lineup') return head + lineupView(nation).replace(/^<div class="board-head">[\s\S]*?<\/div><\/div>/, '');
    const callup = new Set(nation.callup);
    const list = V2.nationCandidates(career, code);
    const rows = list.map(({ player, club: owner }) => '<tr' + (callup.has(player.id) ? ' class="is-active"' : '') + '><td><input type="checkbox" data-action="callup-toggle" data-value="' + esc(player.id) + '"' +
      (callup.has(player.id) ? ' checked' : '') + ' aria-label="Convocar ' + esc(player.name) + '"></td><td><span class="pos-tag pos-' + player.position + '">' + baseCode(player) + '</span></td><td>' + esc(player.name) +
      '</td><td><span class="club-label">' + (owner ? crest(owner, 'tiny') + esc(owner.name) : '') + '</span></td><td class="num">' + player.age + '</td><td class="num"><b>' + F(player.skill) + '</b></td><td>' +
      (player.injury ? '<span class="chip warn">Lesionado · ' + player.injury + ' rod.</span>' : '') + '</td></tr>');
    const counts = ['GOL', 'DEF', 'MEI', 'ATA'].map(pos => pos + ' ' + nation.players.filter(player => player.position === pos).length).join(' · ');
    return head + '<section class="panel fill"><div class="group-head"><h3>Convocados <small>' + nation.callup.length + '/' + V2.CALLUP + ' · ' + counts + '</small></h3><div class="actions">' +
      btn('Convocação automática', 'callup-auto', '', 'small') + btn('Deixar a seleção', 'nation-leave', '', 'small') + '</div></div>' +
      '<p class="hint">Marque até ' + V2.CALLUP + ' jogadores com nacionalidade ' + esc(V2.countryName(code)) + '. Eles continuam no clube e voltam a ele depois da Copa (lesões e cansaço também voltam).</p>' +
      tableMarkup(['', 'P', 'Jogador', 'Clube', 'Idade', 'Força', ''], rows, 'grid-table compact') + '</section>';
  }
  // Agenda: a temporada inteira numa tela só, em duas colunas que se ajustam à altura (sem rolagem e sem nada cortado).
  function compTag(match) {
    if (!match.cup) return ['liga', 'Liga'];
    const kind = career.cups[match.comp]?.kind;
    return kind === 'nacional' ? ['copa', 'Copa'] : kind === 'estadual' || kind === 'regional' ? ['copa', 'Est.'] : kind === 'selecoes' ? ['intl', 'Sel.'] : ['intl', 'Intl'];
  }
  // Agenda online (Next Generation): próximo jogo em destaque, filtro por competição, próximos e resultados.
  let ogAgendaComp = '', ogAgendaRes = '';
  function ogAgenda(club) {
    const cupsNow = V2.cupFixtures(career, true).filter(match => match.home === club.id || match.away === club.id);
    const played = clubResults(club);
    const future = career.complete ? [] : [...cupsNow, ...career.fixtures.filter(fixture => fixture.week >= career.week && (fixture.home === club.id || fixture.away === club.id))].sort((x, y) => x.week - y.week);
    const all = [...played, ...future];
    if (!all.length) return '<div class="og-page og-agenda"><div class="board-head"><h1>Partidas</h1></div><section class="og-feature og-agenda-hero"><small class="og-kicker">Sem jogo marcado</small><p class="og-agenda-idle">Nenhuma partida marcada nesta temporada.</p><footer>' + ogHeroActions() + '</footer></section></div>';
    const comps = [...new Map(all.map(match => [match.comp, { id: match.comp, tag: compTag(match), name: compName(match) }])).values()];
    if (ogAgendaComp && !comps.some(c => c.id === ogAgendaComp)) ogAgendaComp = '';
    const pick = list => ogAgendaComp ? list.filter(match => match.comp === ogAgendaComp) : list;
    const results = pick(played), next = pick(future);
    const shown = ogAgendaRes ? results.filter(m => outcome(m, club.id) === ogAgendaRes) : results;
    const wins = results.filter(m => outcome(m, club.id) === 'V').length, draws = results.filter(m => outcome(m, club.id) === 'E').length, losses = results.length - wins - draws;
    const goals = results.reduce((acc, m) => { const home = m.home === club.id; acc[0] += home ? m.hg : m.ag; acc[1] += home ? m.ag : m.hg; return acc; }, [0, 0]);
    const rate = results.length ? Math.round((wins * 3 + draws) / (results.length * 3) * 100) : 0;
    const coachOf = id => career.coaches.find(c => c?.clubId === id)?.name || '';
    const card = (match, done) => {
      const home = match.home === club.id, rival = career.clubs[home ? match.away : match.home] || { name: '?' };
      const [cls, tag] = compTag(match), res = done ? outcome(match, club.id) : '';
      const human = coachOf(rival.id);
      const mine = home ? match.hg : match.ag, theirs = home ? match.ag : match.hg;
      const open = done ? '<button type="button" class="og-match-hit" data-action="og-match-open" data-value="' + esc(match.id + '|' + match.week) + '" aria-label="Ver súmula: ' + esc(club.name + ' ' + mine + ' × ' + theirs + ' ' + rival.name) + '"></button>' : '';
      return '<li class="og-match' + (done ? ' done res-' + res : '') + (!done && match.week === career.week ? ' now' : '') + '">' + open +
        '<span class="og-match-when"><b>' + esc(dateOf(match.week)) + '</b><small>' + esc(fixtureRound(match) || 'Semana ' + match.week) + '</small></span>' +
        '<span class="og-match-comp ' + cls + '" title="' + esc(compName(match)) + '">' + tag + '</span>' +
        '<span class="og-match-rival">' + crest(rival, 'tiny') + '<span><b>' + esc(rival.name) + '</b><small>' + (home ? 'Em casa' : 'Fora') + (human ? ' · ' + esc(human) : '') + '</small></span></span>' +
        (done ? '<span class="og-match-score"><b>' + mine + '–' + theirs + '</b>' + (match.forfeit ? '<small>WO</small>' : match.penaltyWinner ? '<small>pên.</small>' : '') + '</span><span class="og-res r-' + res + '">' + res + '</span>'
          : '<span class="og-match-score up">' + (match.week === career.week ? 'Próximo' : '—') + '</span><span></span>') + '</li>';
    };
    const lead = next[0];
    let hero = '';
    if (lead) {
      const home = lead.home === club.id, rival = career.clubs[home ? lead.away : lead.home] || { name: '?' };
      const side = team => { const who = coachOf(team.id); return '<small' + (who ? ' class="human"' : '') + '>' + esc(who || 'Computador') + '</small>'; };
      hero = '<section class="og-feature og-agenda-hero"><div class="og-feature-glow" aria-hidden="true"></div><small class="og-kicker">' + (lead.week === career.week ? 'Próximo jogo' : 'Próximo compromisso') + ' · ' + esc(compName(lead)) + (fixtureRound(lead) ? ' · ' + esc(fixtureRound(lead)) : '') + '</small>' +
        '<div class="og-versus"><span class="og-side">' + crest(home ? club : rival, 'xl') + '<b>' + esc((home ? club : rival).name) + '</b>' + side(home ? club : rival) + '</span><span class="og-vs"><b>×</b><small>' + esc(dateOf(lead.week)) + '</small>' + (lead.week === career.week ? '<em data-world-countdown>' + esc(onlineCountdown()) + '</em>' : '') + '</span>' +
        '<span class="og-side">' + crest(home ? rival : club, 'xl') + '<b>' + esc((home ? rival : club).name) + '</b>' + side(home ? rival : club) + '</span></div>' +
        '<footer>' + (lead.week === career.week ? ogHeroActions() + onlineVoteButton() : btn(icon('lineup', 18) + ' Preparar escalação', 'view', 'lineup', 'og-cta')) + btn('Ver ' + esc(compName(lead)), 'og-comp-open', lead.comp) + '</footer></section>';
    } else hero = '<section class="og-feature og-agenda-hero"><div class="og-feature-glow" aria-hidden="true"></div><small class="og-kicker">' + (career.complete ? 'Temporada encerrada' : 'Sem jogo marcado') + '</small>' +
      '<p class="og-agenda-idle">' + (career.complete ? 'A temporada ' + career.year + ' terminou. Quando todos estiverem prontos, a próxima começa.' : 'O clube não tem partidas nesta fase da temporada.') + '</p><footer>' + ogHeroActions() + '</footer></section>';
    const chips = '<div class="og-chips" role="tablist" aria-label="Competição">' + [{ id: '', tag: ['', 'Todas'], name: 'Todas' }, ...comps].map(c => '<button type="button" role="tab" class="og-chip' + (ogAgendaComp === c.id ? ' on' : '') + '" aria-selected="' + (ogAgendaComp === c.id) + '" data-action="og-agenda-comp" data-value="' + esc(c.id) + '">' + esc(c.id ? c.name : 'Todas') + '</button>').join('') + '</div>';
    const form = results.slice(-5).map(m => { const r = outcome(m, club.id), h = m.home === club.id; return '<button type="button" class="og-form-dot r-' + r + '" data-action="og-match-open" data-value="' + esc(m.id + '|' + m.week) + '" title="' + esc((h ? m.hg + '–' + m.ag : m.ag + '–' + m.hg) + ' × ' + (teamOf(h ? m.away : m.home)?.name || '')) + '">' + r + '</button>'; }).join('');
    const kpis = '<div class="og-kpis"><div><small>Jogos</small><b>' + results.length + '<em>/' + (results.length + next.length) + '</em></b></div><div><small>Campanha</small><b>' + wins + 'V ' + draws + 'E ' + losses + 'D</b>' + (form ? '<span class="og-form" aria-label="Últimos jogos">' + form + '</span>' : '') + '</div>' +
      '<div><small>Aproveitamento</small><b>' + rate + '%</b><i class="og-meter"><i style="width:' + rate + '%"></i></i></div><div><small>Gols</small><b>' + goals[0] + '<em> pró</em> · ' + goals[1] + '<em> contra</em></b></div></div>';
    return '<div class="og-page og-agenda"><div class="board-head"><h1>Partidas</h1></div>' + hero + kpis + chips +
      '<div class="og-cols"><section class="og-panel"><h3>Próximos jogos <small>' + next.length + '</small></h3>' + (next.length ? '<ol class="og-matches">' + next.map(m => card(m, false)).join('') + '</ol>' : '<p class="og-empty-note">Sem jogos marcados.</p>') + '</section>' +
      '<section class="og-panel og-history"><h3>Resultados <small>' + results.length + '</small></h3>' +
        (results.length ? '<div class="og-res-filter" role="tablist" aria-label="Filtrar resultados">' + [['', 'Todos', results.length], ['V', 'Vitórias', wins], ['E', 'Empates', draws], ['D', 'Derrotas', losses]].map(([k, label, n]) => '<button type="button" role="tab" class="' + (ogAgendaRes === k ? 'on' : '') + (k ? ' r-' + k : '') + '" aria-selected="' + (ogAgendaRes === k) + '" data-action="og-agenda-res" data-value="' + k + '"' + (n ? '' : ' disabled') + '>' + label + ' <b>' + n + '</b></button>').join('') + '</div>' +
          '<p class="og-history-tip">Toque num jogo para ver a súmula: gols, cartões, substituições e estatísticas.</p>' : '') +
        (shown.length ? '<ol class="og-matches">' + shown.slice().reverse().map(m => card(m, true)).join('') + '</ol>' : '<p class="og-empty-note">' + (results.length ? 'Nenhum jogo com esse resultado.' : 'A temporada ainda não começou.') + '</p>') + '</section></div></div>';
  }
  function agenda(club) {
    if (online) return ogAgenda(club);
    const cupsNow = V2.cupFixtures(career, true).filter(match => match.home === club.id || match.away === club.id);
    const played = clubResults(club).map(match => ({ match, played: true }));
    const future = career.complete ? [] : [...cupsNow, ...career.fixtures.filter(fixture => fixture.week >= career.week && (fixture.home === club.id || fixture.away === club.id))]
      .sort((x, y) => x.week - y.week).map(match => ({ match, played: false }));
    const games = [...played, ...future];
    if (!games.length) return '<div class="board-head"><h1>Agenda</h1></div><p class="empty">Nenhuma partida.</p>';
    const comps = [...new Map(games.map(({ match }) => [match.comp, [compTag(match)[1], compName(match)]])).values()];
    const rows = games.map(({ match, played: done }) => {
      const home = match.home === club.id, rival = career.clubs[home ? match.away : match.home];
      const [cls, tag] = compTag(match);
      const result = done ? outcome(match, club.id) : '';
      const next = !done && match.week === career.week;
      return '<div class="ag-row' + (done ? ' done' : '') + (next ? ' next' : '') + '" title="' + esc(compName(match) + (fixtureRound(match) ? ' · ' + fixtureRound(match) : '') + ' · ' + dateOf(match.week)) + '">' +
        '<span class="ag-week">' + match.week + '</span><span class="ag-comp ' + cls + '">' + tag + '</span><span class="ag-where">' + (home ? 'C' : 'F') + '</span>' +
        '<span class="ag-club">' + crest(rival, 'tiny') + esc(rival.name) + '</span>' +
        (done ? '<b class="ag-score">' + match.hg + '–' + match.ag + (match.forfeit ? '<small>WO</small>' : match.penaltyWinner ? '<small>p</small>' : '') + '</b><span class="res res-' + result + '">' + result + '</span>' :
          '<span class="ag-score muted">' + (next ? 'próximo' : '–') + '</span><span></span>') + '</div>';
    });
    const per = Math.max(10, Math.ceil(rows.length / 2));
    const wins = played.filter(({ match }) => outcome(match, club.id) === 'V').length, draws = played.filter(({ match }) => outcome(match, club.id) === 'E').length;
    return '<div class="board-head"><h1>Agenda</h1><div class="head-facts"><span>' + games.length + ' jogos</span><span>Feitos <b>' + played.length + '</b> · ' + wins + 'V ' + draws + 'E ' + (played.length - wins - draws) + 'D</span>' +
      comps.map(([tag, name]) => '<span><b>' + tag + '</b> ' + esc(name) + '</span>').join('') + '<span><b>C</b> casa · <b>F</b> fora</span></div></div>' +
      '<div class="agenda-list fill" style="--rows:' + per + '">' + rows.join('') + '</div>';
  }
  // Competições: ligas (com grupos, quando o regulamento pede) e copas (fases de grupos e chaves do mata-mata).
  const CUP_KINDS = [['continental', 'Internacionais'], ['segunda', 'Internacionais'], ['pre', 'Internacionais'], ['mundial', 'Internacionais'], ['selecoes', 'Seleções'],
    ['nacional', 'Copas nacionais'], ['estadual', 'Estaduais'], ['regional', 'Regionais'], ['playoff', 'Playoffs das ligas']];
  function cupPhaseOf(cup, id) {
    let found = -1;
    (cup.phases || []).forEach((phase, p) => {
      if (!phase.started) return;
      const inside = phase.kind === 'groups' ? phase.groups?.some(group => group.ids.includes(id)) : phase.ties?.some(tie => tie.a === id || tie.b === id);
      if (inside) found = p;
    });
    return found;
  }
  function cupStatus(cup, id) {
    if (!cup.phases) return cup.teams?.includes(id) ? 'Segue vivo' : '';
    if (cup.champion === id) return '🏆 Campeão';
    const p = cupPhaseOf(cup, id);
    if (p < 0) return (cup.entrants || []).includes(id) && !cup.phases[0].started ? 'Estreia na rodada ' + cup.phases[0].dates[0] : '';
    const phase = cup.phases[p];
    if (!phase.done) return phase.name;
    if ((phase.qualified || []).includes(id) && p < cup.phases.length - 1) return 'Classificado · ' + (cup.phases[p + 1].name || 'próxima fase');
    return (cup.over && p === cup.phases.length - 1 ? 'Vice' : 'Eliminado') + ' · ' + phase.name;
  }
  function clubCups(id) {
    return Object.values(career.cups).filter(cup => cup.phases ? (cup.entrants || cup.teams || []).includes(id) || cupPhaseOf(cup, id) >= 0 : cup.teams?.includes(id));
  }
  function teamLabel(id, mine) {
    const team = teamOf(id);
    const name = team.nation ? esc(team.name) : '<button type="button" class="link" data-action="browse" data-value="' + esc(id) + '">' + esc(team.name) + '</button>';
    return '<span class="club-label' + (mine ? ' mine' : '') + '">' + crest(team, 'tiny') + name + '</span>';
  }
  function standingsTable(rows, club, zone = () => '') {
    return '<div class="table-wrap"><table class="grid-table standings"><thead><tr><th class="num">#</th><th>Clube</th><th class="num">Pts</th><th class="num">J</th><th class="num">V</th><th class="num">E</th><th class="num">D</th><th class="num">GP</th><th class="num">GC</th><th class="num">SG</th><th>Últimos</th></tr></thead><tbody>' +
      rows.map((entry, i) => {
        const team = teamOf(entry.id);
        const form = team.nation ? '' : clubResults(team).filter(result => !result.cup).slice(-5).map(result => '<i class="dot res-' + outcome(result, entry.id) + '"></i>').join('');
        return '<tr class="' + zone(i) + (entry.id === club?.id ? ' is-active' : '') + '"><td class="num">' + (i + 1) + '</td><td>' + teamLabel(entry.id) + coachTag(entry.id) + '</td><td class="num"><b>' + entry.points + '</b></td><td class="num">' + entry.games +
          '</td><td class="num">' + entry.wins + '</td><td class="num">' + entry.draws + '</td><td class="num">' + entry.losses + '</td><td class="num">' + entry.gf + '</td><td class="num">' + entry.ga +
          '</td><td class="num">' + (entry.gf - entry.ga) + '</td><td><span class="dots">' + form + '</span></td></tr>';
      }).join('') + '</tbody></table></div>';
  }
  function competitionSelect(selectedId) {
    const leagues = Object.values(career.leagues).sort((a, b) =>
      career.definitions[a.country].name.localeCompare(career.definitions[b.country].name, 'pt-BR') || a.division - b.division);
    const groups = [['Ligas', leagues.map(item => [item.id, career.definitions[item.country].name + ' · ' + item.name])]];
    for (const [kind, label] of CUP_KINDS) {
      const list = Object.values(career.cups).filter(cup => (cup.kind || 'nacional') === kind && (cup.phases ? cup.phases.length : true)).map(cup => [cup.id, cup.name]);
      const group = groups.find(entry => entry[0] === label);
      if (group) group[1].push(...list); else if (list.length) groups.push([label, list]);
    }
    return '<select data-input="competition">' + groups.filter(([, list]) => list.length).map(([label, list]) => '<optgroup label="' + esc(label) + '">' +
      list.map(([id, name]) => option(id, name, selectedId)).join('') + '</optgroup>').join('') + '</select>';
  }
  function tieMarkup(tie, phase, club) {
    if (!tie.b) return '<div class="tie bye">' + teamLabel(tie.a, tie.a === club?.id) + '<small>classificado direto</small></div>';
    const played = tie.legs > 0;
    const winner = tie.winner;
    const side = id => '<span class="tie-team' + (winner === id ? ' won' : winner ? ' lost' : '') + '">' + teamLabel(id, id === club?.id) + '</span>';
    const score = played ? '<b>' + tie.ga + ' – ' + tie.gb + '</b>' : '<b class="muted">×</b>';
    const note = tie.pens ? 'pênaltis ' + tie.pens[0] + '–' + tie.pens[1] : phase.legs === 2 ? (tie.legs === 1 ? 'só a ida' : tie.legs === 2 ? 'agregado' : 'ida e volta') : '';
    return '<div class="tie">' + side(tie.a) + score + side(tie.b) + (note ? '<small>' + note + '</small>' : '') + '</div>';
  }
  function cupView(club, cup) {
    if (!cup.phases) {
      return '<section class="panel"><h3>' + esc(cup.name) + '</h3><p class="muted">' + (cup.champion ? '🏆 ' + esc(teamOf(cup.champion).name) : count(cup.teams.length, 'clube vivo', 'clubes vivos')) + '</p></section>';
    }
    const phases = cup.phases.map((phase, p) => {
      const range = phase.dates.length ? (phase.dates.length > 1 ? dateOf(phase.dates[0]) + ' a ' + dateOf(phase.dates.at(-1)) : dateOf(phase.dates[0])) : '';
      const title = phase.name || (phase.kind === 'groups' ? (phase.G > 1 ? 'Fase de grupos' : 'Fase de classificação') : 'Mata-mata');
      let body;
      if (!phase.started) body = '<p class="muted">' + (p === 0 && cup.entrants?.length ? count(cup.entrants.length, 'participante', 'participantes') + ' · ' : '') + 'Sorteio na rodada ' + (phase.dates[0] || '—') + '.</p>';
      else if (phase.kind === 'groups') {
        const teams = V2.teamMap(career);
        body = '<div class="group-grid' + (phase.groups.length === 1 ? ' single' : '') + '">' + phase.groups.map(group => {
          const rows = V2.sortTable(group.table, teams, phase.rankEdition);
          const zone = i => i < phase.advance ? 'zone-up' : i === 2 && phase.thirdsTo ? 'zone-int' : '';
          return '<div class="group-box">' + (phase.groups.length > 1 ? '<h4>Grupo ' + group.name + '</h4>' : '') + standingsTable(rows, club, zone) + '</div>';
        }).join('') + '</div>';
      } else body = '<div class="ties">' + phase.ties.map(tie => tieMarkup(tie, phase, club)).join('') + '</div>';
      return '<section class="panel cup-phase' + (phase.started && !phase.done ? ' current' : '') + '"><div class="group-head"><h3>' + esc(title) + '</h3><small class="muted">' + range + (phase.done ? ' · encerrada' : '') + '</small></div>' + body + '</section>';
    }).join('');
    const champion = cup.champion ? '<span class="chip on">🏆 ' + esc(teamOf(cup.champion).name) + '</span>' : '';
    const mine = club && cupStatus(cup, club.id);
    return '<div class="cup-head">' + champion + (mine ? '<span class="chip">' + esc(club.name) + ': ' + esc(mine) + '</span>' : '') + '</div><div class="cup-phases fill">' + phases + '</div>';
  }
  /* ---------- pós-jogo ---------- */
  // Depois da partida: placar, gols, cartões, substituições e a tabela da competição. "Continuar" leva à Escalação.
  let postGame = null, postMore = false, postFresh = false;
  function postGameResult(club) {
    if (!postGame || postGame.club !== club.id) return null;
    return career.results.find(result => result.id === postGame.id && result.week === postGame.week) || null;
  }
  function postGameTable(club, result) {
    const league = career.leagues[result.comp];
    if (league) {
      const rows = V2.sortTable(league.groups?.length > 1 ? Object.fromEntries((league.groups.find(group => group.includes(club.id)) || Object.keys(league.table)).map(id => [id, league.table[id]])) : league.table,
        career.clubs, league.rulesEdition);
      const lower = career.leagues[league.country + '-' + (league.division + 1)];
      const down = lower ? Math.min(league.relegated, Math.floor(rows.length / 2)) : 0;
      return { title: league.name, body: standingsTable(rows, club, i => i >= rows.length - down ? 'zone-down' : i < 4 && league.division === 1 ? 'zone-int' : '') };
    }
    const cup = career.cups[result.comp];
    const phase = cup?.phases?.findLast(entry => entry.started && entry.kind === 'groups' && entry.groups.some(group => club.id in group.table));
    if (phase) {
      const group = phase.groups.find(entry => club.id in entry.table);
      return { title: cup.name + (phase.groups.length > 1 ? ' · Grupo ' + group.name : ''),
        body: standingsTable(V2.sortTable(group.table, V2.teamMap(career), phase.rankEdition), club, i => i < phase.advance ? 'zone-up' : '') };
    }
    const own = leagueOf(club);
    return own ? { title: own.name, body: standingsTable(V2.sortTable(own.table, career.clubs, own.rulesEdition), club) } : null;
  }
  function postGameView(club) {
    const result = postGameResult(club);
    if (!result) { view = 'lineup'; return lineupView(club); }
    const home = teamOf(result.home), away = teamOf(result.away);
    const mine = result.home === club.id ? 'home' : 'away';
    const verdict = outcome(result, club.id);
    const word = { V: 'Vitória', E: 'Empate', D: 'Derrota' }[verdict];
    const when = item => item.label || String(item.minute);
    const icons = { goal: '⚽', yellow: '<i class="pg-card y"></i>', red: '<i class="pg-card r"></i>', sub: '⇄', injury: '✚', penalty_miss: '✖', goal_disallowed: '🚩' };
    const lines = [...result.events.map(event => ({ ...event, type: 'goal' })), ...(result.moments || []).filter(item => icons[item.type])]
      .sort((a, b) => a.minute - b.minute || String(when(a)).localeCompare(String(when(b))));
    const text = item => item.type === 'goal' ? '<b>' + esc(item.name) + '</b>' + (item.assist ? '<small>assistência de ' + esc(item.assist) + '</small>' : '') :
      item.type === 'sub' ? '<b>Entra ' + esc(item.name) + '</b><small>sai ' + esc(item.other || '') + '</small>' :
      item.type === 'yellow' ? '<b>' + esc(item.name) + '</b><small>cartão amarelo</small>' : item.type === 'red' ? '<b>' + esc(item.name) + '</b><small>expulso</small>' :
      item.type === 'injury' ? '<b>' + esc(item.name) + '</b><small>se machucou</small>' : item.type === 'penalty_miss' ? '<b>' + esc(item.name) + '</b><small>perdeu pênalti</small>' :
      '<b>' + esc(item.name) + '</b><small>gol anulado</small>';
    const timeline = lines.length ? '<ol class="pg-timeline">' + lines.map((item, i) => '<li class="pg-' + item.type + (item.team === result.home ? ' left' : ' right') + '" style="--i:' + i + '">' +
      '<em>' + esc(when(item)) + '\'</em><span class="pg-ico">' + icons[item.type] + '</span><span class="pg-text">' + text(item) + '</span></li>').join('') + '</ol>' :
      '<p class="muted pg-empty">Jogo sem gols, cartões ou substituições.</p>';
    const st = result.stats;
    const statRow = (label, key, suffix = '') => st ? '<li><b>' + st.home[key] + suffix + '</b><span>' + label + '</span><b>' + st.away[key] + suffix + '</b></li>' : '';
    const table = postGameTable(club, result);
    const fresh = postFresh; postFresh = false;
    // Placar enxuto: só os gols, embaixo de cada time. O resto (cartões, trocas, números) fica em "Mais detalhes".
    const scorers = side => result.events.filter(event => event.team === result[side]).map(event => '<li><span>' + esc(event.name) + '</span><em>' + esc(when(event)) + '\'</em></li>').join('');
    const goals = result.events.length ? '<div class="pg-goals"><ul class="home">' + scorers('home') + '</ul><span class="pg-ball">⚽</span><ul class="away">' + scorers('away') + '</ul></div>' : '';
    const round = fixtureRound({ ...result, cup: !career.leagues[result.comp] });
    const extra = result.penalties ? '<small class="pg-pens">Pênaltis ' + result.penalties[0] + '–' + result.penalties[1] + '</small>' : result.extraTime ? '<small class="pg-pens">Prorrogação</small>' : '';
    return '<div class="board-head"><h1>Fim de jogo</h1><div class="head-facts"><span>' + esc(compName({ ...result, cup: !career.leagues[result.comp] })) + (round ? ' · ' + esc(round) : '') + '</span>' +
        (result.stadium ? '<span>' + esc(result.stadium) + (result.crowd ? ' · ' + Number(result.crowd).toLocaleString('pt-BR') + ' torcedores' : '') + '</span>' : '') + '</div></div>' +
      '<div class="postgame fill' + (fresh ? ' pg-anim' : '') + '"><section class="panel pg-score pg-' + verdict + '"><div class="pg-team">' + crest(home, 'xl') + '<b>' + esc(home.name) + '</b></div>' +
        '<div class="pg-mid"><span class="pg-word">' + word + '</span><strong><span data-pg-count="' + result.hg + '">' + result.hg + '</span><i>×</i><span data-pg-count="' + result.ag + '">' + result.ag + '</span></strong>' + extra + '</div>' +
        '<div class="pg-team">' + crest(away, 'xl') + '<b>' + esc(away.name) + '</b></div>' + goals +
        '<button type="button" class="pg-more" data-action="postgame-more" aria-expanded="' + postMore + '">' + (postMore ? 'Menos detalhes' : 'Mais detalhes') + ' <i>' + (postMore ? '▴' : '▾') + '</i></button></section>' +
      (postMore ? '<div class="pg-cols"><section class="panel pg-events"><h3>Lances da partida</h3>' + timeline + '</section>' +
        (st ? '<section class="panel pg-stats"><h3>Estatísticas</h3><ul>' + statRow('Posse de bola', 'possession', '%') + statRow('Finalizações', 'shots') + statRow('No gol', 'onTarget') +
          statRow('Escanteios', 'corners') + statRow('Faltas', 'fouls') + statRow('Amarelos', 'yellows') + statRow('Vermelhos', 'reds') + '</ul></section>' : '') + '</div>' : '') +
      (table ? '<section class="panel pg-table"><h3>' + esc(table.title) + '</h3>' + table.body + '</section>' : '') +
      '<div class="pg-actions">' + (postGame.back === 'agenda' ? btn('Voltar à agenda', 'postgame-done', '', 'primary') : btn('Continuar ' + icon('play', 15), 'postgame-done', '', 'primary')) + '</div></div>';
  }
  // Competições online: abas com as competições do clube, painel da campanha e as outras no seletor.
  function ogTablesHead(club, selectedId) {
    const own = club.country + '-' + club.division;
    const mine = [career.leagues[own], ...clubCups(club.id)].filter(Boolean);
    const tabs = '<div class="og-chips" role="tablist" aria-label="Suas competições">' + mine.map(c => '<button type="button" role="tab" class="og-chip' + (c.id === selectedId ? ' on' : '') + '" aria-selected="' + (c.id === selectedId) + '" data-action="og-comp-open" data-value="' + esc(c.id) + '">' + esc(c.name) + '</button>').join('') + '</div>';
    let campaign = '';
    const league = career.leagues[selectedId];
    if (league?.table?.[club.id]) {
      const rows = V2.sortTable(league.table, career.clubs, league.rulesEdition);
      const at = rows.findIndex(r => r.id === club.id), me = rows[at], top = rows[0];
      const games = me.games || 0;
      const lower = career.leagues[league.country + '-' + (league.division + 1)];
      const down = lower ? Math.min(league.relegated, Math.floor(rows.length / 2)) : 0;
      const gap = at ? (top.points - me.points) + ' pts do líder' : rows[1] ? 'Líder · ' + (me.points - rows[1].points) + ' pts à frente' : 'Líder';
      const zone = down && at >= rows.length - down ? '<span class="og-pill warn">Zona de rebaixamento</span>' : down && at >= rows.length - down - 2 ? '<span class="og-pill warn">Perto da zona</span>' : at === 0 ? '<span class="og-pill ok">Na liderança</span>' : '';
      const form = clubResults(club).filter(m => m.comp === league.id).slice(-5).map(m => outcome(m, club.id));
      campaign = '<section class="og-campaign"><div class="og-campaign-rank"><small>Posição</small><b>' + (at + 1) + 'º</b><em>de ' + rows.length + '</em></div>' +
        '<div class="og-campaign-facts"><div><small>Pontos</small><b>' + me.points + '</b></div><div><small>Jogos</small><b>' + (games || 0) + '</b></div><div><small>Saldo</small><b>' + ((me.gf ?? 0) - (me.ga ?? 0) > 0 ? '+' : '') + ((me.gf ?? 0) - (me.ga ?? 0)) + '</b></div>' +
        '<div><small>Forma</small><b class="og-form">' + (form.length ? form.map(r => '<i class="r-' + r + '">' + r + '</i>').join('') : '—') + '</b></div></div>' +
        '<div class="og-campaign-note"><span>' + esc(gap) + '</span>' + zone + '</div></section>';
    } else if (career.cups[selectedId]) {
      const status = cupStatus(career.cups[selectedId], club.id);
      if (status) campaign = '<section class="og-campaign cup"><div class="og-campaign-note"><span>' + esc(career.cups[selectedId].name) + '</span><b>' + esc(status) + '</b></div></section>';
    }
    return '<div class="board-head og-tables-head"><h1>Competições</h1><label class="field inline">Outras' + competitionSelect(selectedId) + '</label></div>' + tabs + campaign;
  }
  function tables(club) {
    const own = club ? club.country + '-' + club.division : Object.keys(career.leagues)[0];
    const cup = career.cups[currentCompetition];
    const head = online && club ? ogTablesHead(club, cup ? cup.id : (career.leagues[currentCompetition] ? currentCompetition : own)) :
      '<div class="board-head"><h1>Competições</h1><label class="field inline">Competição' + competitionSelect(cup ? cup.id : (career.leagues[currentCompetition] ? currentCompetition : own)) + '</label></div>';
    if (cup) return head + cupView(club, cup);
    const league = career.leagues[currentCompetition] || career.leagues[own];
    const rows = V2.sortTable(league.table, career.clubs, league.rulesEdition);
    const lower = career.leagues[league.country + '-' + (league.division + 1)];
    const upper = career.leagues[league.country + '-' + (league.division - 1)];
    const down = lower ? Math.min(league.relegated, Math.floor(rows.length / 2)) : 0;
    const up = upper ? Math.min(upper.relegated, Math.floor(rows.length / 2)) : 0;
    const promotion = career.cups[league.promotionPlayoff]?.source;
    const playoff = promotion?.slots > 1 ? promotion : null;
    const direct = playoff?.from ?? up;
    // Vagas continentais da 1ª divisão (principal e segunda copa da confederação).
    const seats = league.division === 1 ? V2.seatsOf(career, league.country) : { main: 0, second: 0 };
    const conf = V2.CONTINENTAL[V2.confOf(league.country)];
    const zone = i => i < direct ? 'zone-up' : playoff && i < direct + playoff.count ? 'zone-sec' : i < seats.main ? 'zone-int' : i < seats.main + seats.second ? 'zone-sec' : i >= rows.length - down ? 'zone-down' : '';
    const ids = new Set(Object.keys(league.table));
    const kinds = { goals: ['Artilharia', p => p.goals || 0], assists: ['Assistências', p => p.assists || 0],
      rating: ['Melhores notas', p => (p.apps || 0) >= 3 ? Math.round((p.ratingSum || 0) / p.apps * 10) / 10 : 0] };
    const [, metric] = kinds[leaderKind] || kinds.goals;
    const scorers = Object.values(career.clubs).filter(entry => ids.has(entry.id)).flatMap(entry => entry.players.filter(player => metric(player) > 0).map(player => ({ player, club: entry })))
      .sort((a, b) => metric(b.player) - metric(a.player) || a.player.name.localeCompare(b.player.name, 'pt-BR')).slice(0, 15);
    const tablesMarkup = league.groups?.length > 1 ? '<div class="group-grid">' + league.groups.map((group, g) => '<div class="group-box"><h4>Grupo ' + String.fromCharCode(65 + g) + '</h4>' +
      standingsTable(V2.sortTable(Object.fromEntries(group.map(id => [id, league.table[id]])), career.clubs, league.rulesEdition), club) + '</div>').join('') + '</div>' : standingsTable(rows, club, zone);
    const extra = [league.playoff && 'Mata-mata do título depois dos pontos corridos', league.relegationPlayoff && 'Playoff de rebaixamento', league.promotionPlayoff && !playoff && 'Playoff de acesso'].filter(Boolean);
    const mineCups = club ? clubCups(club.id) : [];
    return head + '<div class="tables-grid fill"><section class="panel">' + tablesMarkup + '<div class="legend">' + (up ? '<span class="zone-up">' + (playoff ? 'Acesso direto' : 'Acesso') + '</span>' : '') +
      (playoff ? '<span class="zone-sec">Playoff de acesso</span>' : '') + (seats.main ? '<span class="zone-int">' + esc(conf.mainName) + '</span>' : '') + (seats.second ? '<span class="zone-sec">' + esc(conf.secondName) + '</span>' : '') +
      (down ? '<span class="zone-down">Rebaixamento</span>' : '') + extra.map(text => '<span>' + esc(text) + '</span>').join('') + '</div></section>' +
      '<div class="stack"><section class="panel"><div class="group-head"><select data-input="leaders" aria-label="Ranking">' +
        Object.entries(kinds).map(([kind, [label]]) => option(kind, label + ' · top 15', leaderKind)).join('') + '</select></div>' +
      (scorers.length ? '<ol class="scorers">' + scorers.map(({ player, club: owner }, i) =>
        '<li><em>' + (i + 1) + '</em>' + crest(owner, 'tiny') + '<span class="who">' + esc(player.name) + '<small>' + esc(owner.name) + '</small></span><b>' + metric(player) + '</b></li>').join('') + '</ol>' :
        '<p class="muted">Ninguém pontuou ainda.</p>') + '</section>' +
      '<section class="panel"><h3>' + (club ? 'Copas do ' + esc(club.name) : 'Copas') + '</h3>' + (mineCups.length ? mineCups : Object.values(career.cups).filter(entry => ['continental', 'mundial', 'selecoes'].includes(entry.kind))).map(entry =>
        '<button type="button" class="cup-row" data-action="competition-open" data-value="' + esc(entry.id) + '"><span>' + esc(entry.name) + '</span><small>' +
        esc(entry.champion ? '🏆 ' + teamOf(entry.champion).name : club ? cupStatus(entry, club.id) || '—' : '') + '</small></button>').join('') + '</section></div></div>';
  }
  // Clubes dos países fora da carreira que disputam as copas continentais.
  function guestTree(target) {
    const byCountry = {};
    for (const entry of Object.values(career.clubs)) if (entry.guest) (byCountry[entry.country] ||= []).push(entry);
    const codes = Object.keys(byCountry).sort((a, b) => V2.countryName(a).localeCompare(V2.countryName(b), 'pt-BR'));
    if (!codes.length) return '';
    return '<details' + (target.guest ? ' open' : '') + '><summary>Convidados das copas</summary>' + codes.map(code => '<details' + (target.country === code ? ' open' : '') + '><summary>' +
      esc(V2.countryName(code)) + '</summary><ul>' + byCountry[code].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR')).map(entry =>
        '<li><button type="button" class="tree-club' + (entry.id === target.id ? ' on' : '') + '" data-action="browse" data-value="' + esc(entry.id) + '">' + crest(entry, 'tiny') + esc(entry.name) + '</button></li>').join('') +
      '</ul></details>').join('') + '</details>';
  }
  // Times: país e divisão em listas de seleção, os clubes da divisão numa coluna e, à direita, elenco ou escalação do clube escolhido.
  // Tudo cabe na tela: nada de árvore com rolagem.
  let teamsTab = 'squad';
  function teamsLineup(target) {
    const grid = V2.gridOf(target);
    const slots = V2.gridSlots(Object.keys(grid));
    const byId = id => target.players.find(player => player.id === id);
    const men = slots.map(slot => {
      const player = byId(grid[slot.key]);
      if (!player) return '';
      return '<span class="bf-man" style="' + spotStyle(slot.x, 4 + (pitchY(slot.y) - 10) * 1.0) + '">' + shirt(player.position === 'GOL' ? { color: '#2e3238' } : target) +
        '<b>' + esc(player.shortName || player.name.split(' ').at(-1)) + '</b><small>' + slot.label + ' · F' + F(player.skill) + '</small></span>';
    }).join('');
    const bench = V2.benchList(target).map(byId).filter(Boolean);
    const formation = V2.formationName(Object.keys(grid));
    const mine = target.id === selectedClub()?.id;
    return '<div class="tv-lineup"><div class="bf-pitch tv-pitch' + (landPitch() ? ' horiz' : '') + '"><span class="box top"></span><span class="box bottom"></span><span class="half"></span><span class="circle"></span>' + men + '</div>' +
      '<div class="tv-side"><div class="tv-facts"><span><small>Formação</small>' + esc(formation) + '</span><span><small>Mentalidade</small>' + esc(V2.mentalities[target.tactic.mentality] || '—') + '</span>' +
      '<span><small>Estilo</small>' + esc(V2.playStyles[target.tactic.style] || '—') + '</span></div><h3>Banco</h3><div class="tv-bench">' +
      bench.map(player => '<div class="tv-row"><span class="pos-tag pos-' + player.position + '">' + posCode(player) + '</span><span>' + esc(player.name) + '</span><b>' + F(player.skill) + '</b></div>').join('') + '</div>' +
      (mine ? btn(icon('lineup', 15) + ' Editar escalação', 'view', 'lineup', 'primary') : '') + '</div></div>';
  }
  // Ficha do treinador do clube: nacionalidade, perfil tático e carreira.
  function coachHistory(history) {
    if (!history?.length) return '<p class="muted">Sem passagens registradas nesta carreira.</p>';
    return '<ul class="coach-career">' + [...history].reverse().map(entry => '<li>' + crest(career.clubs[entry.clubId], 'tiny') + '<span><b>' + esc(entry.club || career.clubs[entry.clubId]?.name || '') + '</b>' +
      (entry.reason ? '<small>' + esc(entry.reason) + '</small>' : '') + '</span><em>' + entry.from + (entry.until ? (entry.until === entry.from ? '' : '–' + entry.until) : ' – atual') + '</em></li>').join('') + '</ul>';
  }
  function teamsCoach(target, human) {
    if (human) {
      return '<section class="panel coach-card"><div class="coach-head"><span class="coach-avatar">' + icon('lineup', 28) + '</span><div><h2>' + esc(human.name) + '</h2><small>Treinador humano · reputação ' + (human.reputation ?? 55) + '%</small></div></div>' +
        '<h3>Carreira</h3>' + coachHistory((human.history || []).map(entry => ({ ...entry, club: career.clubs[entry.clubId]?.name }))) + '</section>';
    }
    const manager = target.manager;
    if (!manager) return '<section class="panel coach-card"><p class="muted">Este clube está sem treinador no momento.</p></section>';
    const profile = V2.coachProfile(manager.profile);
    return '<section class="panel coach-card"><div class="coach-head"><span class="coach-avatar">' + icon('lineup', 28) + '</span><div><h2>' + esc(manager.name) + '</h2><small>' +
      esc(manager.nat ? V2.countryName(manager.nat) : 'Nacionalidade não informada') + (manager.real ? '' : ' · fictício') + '</small></div></div>' +
      (profile ? '<ul class="facts"><li><span>Perfil</span><b>' + esc(profile.label) + '</b></li><li><span>Mentalidade</span><b>' + esc(profile.mentality.charAt(0).toUpperCase() + profile.mentality.slice(1)) + '</b></li>' +
        '<li><span>Estilo</span><b>' + esc(V2.playStyles[profile.style] || profile.style) + '</b></li><li><span>Formações preferidas</span><b>' + esc(profile.formations.join(', ')) + '</b></li>' +
        '<li><span>Esquema atual</span><b>' + esc(String(target.tactic.formation)) + '</b></li><li><span>Reputação</span><b>' + manager.rep + '</b></li></ul>' : '') +
      '<h3>Carreira</h3>' + coachHistory(manager.history) + '</section>';
  }
  // Mercado de treinadores: quem está sem clube (pode ser contratado pela IA) e quem trabalha no país.
  function coachMarket(target) {
    const { employed, free } = V2.managerList(career);
    const row = (manager, place) => '<tr><td><b>' + esc(manager.name) + '</b></td><td>' + esc(manager.nat ? V2.countryName(manager.nat) : '—') + '</td><td>' + place + '</td><td class="num">' + manager.rep + '</td></tr>';
    const local = employed.filter(manager => career.clubs[manager.clubId].country === target.country && !career.clubs[manager.clubId].guest)
      .sort((a, b) => career.clubs[a.clubId].division - career.clubs[b.clubId].division || b.rep - a.rep);
    const table = (title, rows, empty) => '<section class="panel coach-market"><h3>' + title + '</h3>' + (rows.length ? '<div class="table-wrap"><table class="grid-table compact"><thead><tr><th>Treinador</th><th>País</th><th>Clube</th><th class="num">Rep.</th></tr></thead><tbody>' +
      rows.join('') + '</tbody></table></div>' : '<p class="muted">' + empty + '</p>') + '</section>';
    return '<div class="coach-markets">' +
      table('Sem clube · ' + free.length, free.map(manager => row(manager, manager.firedFrom ? 'Demitido do ' + esc(manager.last || '') : manager.last ? 'Saiu do ' + esc(manager.last) : '—')), 'Nenhum treinador livre.') +
      table('Trabalhando em ' + esc(V2.countryName(target.country)) + ' · ' + local.length, local.map(manager => row(manager, crest(career.clubs[manager.clubId], 'tiny') + ' ' + esc(career.clubs[manager.clubId].name))), 'Nenhum.') +
      '</div><p class="hint">Quando um clube da CPU demite o treinador, ele contrata alguém deste mercado, de reputação parecida com o tamanho do clube.</p>';
  }
  function teamsSquad(target) {
    const top = stars(target);
    const players = [...target.players].sort((a, b) => posOrder.indexOf(posCode(a)) - posOrder.indexOf(posCode(b)) || b.skill - a.skill);
    const rows = Math.ceil(players.length / 2);
    return '<div class="tv-squad" style="--rows:' + rows + '">' + players.map(player => {
      const pick = selected?.club === target.id && selected?.id === player.id;
      return '<div class="tv-player' + (pick ? ' picked' : '') + '" data-action="pick" data-value="' + esc(target.id + '|' + player.id) + '" tabindex="0" role="button">' +
        '<span class="pos-tag pos-' + player.position + '">' + posCode(player) + '</span><span class="tv-name">' + (player.skill >= top ? '<i class="star">★</i>' : '') + esc(player.name) + '</span>' +
        '<b>' + F(player.skill) + '</b><span class="tv-age">' + player.age + '</span><span class="tv-value">' + short(V2.playerPrice(player)) + '</span></div>';
    }).join('') + '</div>';
  }
  function teams(club) {
    const target = career.clubs[browseClub] || club || career.clubs[Object.keys(career.clubs)[0]];
    const guestCodes = [...new Set(Object.values(career.clubs).filter(entry => entry.guest).map(entry => entry.country))];
    const countryList = [...career.countries.map(code => [code, career.definitions[code].name]), ...guestCodes.filter(code => !career.countries.includes(code)).map(code => [code, V2.countryName(code) + ' (convidados)'])]
      .sort((a, b) => a[1].localeCompare(b[1], 'pt-BR'));
    const divisions = target.guest ? [] : career.definitions[target.country].divisions.filter(division => Object.values(career.clubs).some(entry => entry.country === target.country && entry.division === division.number && !entry.guest));
    const members = Object.values(career.clubs).filter(entry => entry.country === target.country && (target.guest ? entry.guest : !entry.guest && entry.division === target.division))
      .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
    const list = '<nav class="tv-clubs" style="--rows:' + members.length + '" aria-label="Clubes">' + members.map(entry =>
      '<button type="button" class="tv-club' + (entry.id === target.id ? ' on' : '') + (entry.id === club?.id ? ' mine' : '') + '" data-action="browse" data-value="' + esc(entry.id) + '">' + crest(entry, 'tiny') + '<span>' + esc(entry.name) + '</span></button>').join('') + '</nav>';
    const coach = career.coaches.find(entry => entry.clubId === target.id);
    const rank = target.guest ? 0 : standing(target).rank;
    const where = target.guest ? 'Convidado · só copas continentais' : leagueOf(target).name + ' · ' + rank + 'º';
    const tab = (id, label) => btn(label, 'teams-tab', id, teamsTab === id ? 'small primary' : 'small');
    if (online) {
      const otab = (id, label) => '<button type="button" role="tab" class="og-chip' + (teamsTab === id ? ' on' : '') + '" aria-selected="' + (teamsTab === id) + '" data-action="teams-tab" data-value="' + id + '">' + label + '</button>';
      const top = [...target.players].sort((a, b) => b.skill - a.skill).slice(0, 11);
      const force = F(top.reduce((sum, player) => sum + player.skill, 0) / Math.max(1, top.length));
      const who = coach ? (coach.clubId === club?.id ? 'Você' : coach.name) : (target.manager?.name || 'Computador');
      const left = '<aside class="tv-left"><label class="field">País<select data-input="teams-country">' + countryList.map(([code, name]) => option(code, name, target.country)).join('') + '</select></label>' +
        (divisions.length > 1 ? '<label class="field">Divisão<select data-input="teams-division">' + divisions.map(division => option(String(division.number), division.name, String(target.division))).join('') + '</select></label>' : '') +
        // Celular: a lista de clubes vira um seletor (a faixa rolável cortava o último clube na borda).
        (document.documentElement.dataset.mob ? '<label class="field og-tv-club">Clube<select data-input="teams-club">' + members.map(entry => option(entry.id, entry.name + (entry.id === club?.id ? ' (seu clube)' : ''), target.id)).join('') + '</select></label>' : list) + '</aside>';
      return '<div class="tv fill og-teams">' + left + '<section class="tv-main"><header class="og-feature og-team-hero" style="--club:' + (/^#[0-9a-f]{6}$/i.test(target.color) ? target.color : '#1c7f6c') + '"><div class="og-feature-glow" aria-hidden="true"></div>' +
        '<div class="og-team-id">' + crest(target, 'xl') + '<div><small class="og-kicker">' + esc(where) + '</small><h2>' + esc(target.name) + '</h2>' +
        '<span class="og-team-coach' + (coach ? ' human' : '') + '">' + (target.id === club?.id ? '<span class="og-pill ok">Seu clube</span>' : coach ? '<span class="og-pill on">Treinador humano</span>' : '') + esc(who) + '</span></div></div>' +
        '<div class="og-team-facts"><div><small>Posição</small><b>' + (rank ? rank + 'º' : '—') + '</b></div><div><small>Força<span class="og-wide"> (top 11)</span></small><b>' + force + '</b></div><div><small>Elenco</small><b>' + short(squadValue(target)) + '</b></div><div><small>Saldo</small><b>' + short(target.budget) + '</b></div></div></header>' +
        '<div class="og-chips" role="tablist" aria-label="Time">' + otab('squad', 'Elenco') + otab('lineup', 'Escalação') + otab('coach', 'Treinador') + otab('market', 'Mercado de treinadores') + '</div>' +
        (teamsTab === 'lineup' ? teamsLineup(target) : teamsTab === 'coach' ? teamsCoach(target, coach) : teamsTab === 'market' ? coachMarket(target) : teamsSquad(target)) + '</section></div>';
    }
    return '<div class="tv fill"><aside class="tv-left"><label class="field">País<select data-input="teams-country">' + countryList.map(([code, name]) => option(code, name, target.country)).join('') + '</select></label>' +
      (divisions.length > 1 ? '<label class="field">Divisão<select data-input="teams-division">' + divisions.map(division => option(String(division.number), division.name, String(target.division))).join('') + '</select></label>' : '') + list + '</aside>' +
      '<section class="tv-main"><header class="team-head" style="--club:' + target.color + '">' + crest(target, 'large') +
      '<div><h1>' + esc(target.name) + (target.id === club?.id ? ' <span class="chip on">Seu clube</span>' : coach ? ' <span class="chip">Outro treinador</span>' : '') + '</h1><small>Treinador ' + esc(coach ? coach.name : target.manager?.name || 'da CPU') + ' · ' + esc(where) +
      ' · Elenco ' + short(squadValue(target)) + ' · Saldo ' + short(target.budget) + '</small></div><div class="tabs">' + tab('squad', 'Elenco') + tab('lineup', 'Escalação') + tab('coach', 'Treinador') + tab('market', 'Mercado de treinadores') + '</div></header>' +
      (teamsTab === 'lineup' ? teamsLineup(target) : teamsTab === 'coach' ? teamsCoach(target, coach) : teamsTab === 'market' ? coachMarket(target) : teamsSquad(target)) + '</section></div>';
  }
  function training(club) { return centre.view(career, club); }
  const bookKinds = {
    bilheteria: 'Bilheteria', tv: 'Cota de TV', patrocinio: 'Patrocínio', cotas: 'Cotas da temporada', premios: 'Prêmios', vendas: 'Venda de jogadores',
    emprestimos: 'Empréstimos', salarios: 'Folha salarial', estadio: 'Estádio', compras: 'Compra de jogadores', base: 'Categorias de base', staff: 'Comissão técnica', outros: 'Outros'
  };
  const financeTabs = { resumo: 'Resumo', patrocinio: 'Patrocínio e TV', emprestimos: 'Empréstimos', contratos: 'Contratos' };
  function kindOf(entry) {
    return entry.kind || (/^Bilheteria/.test(entry.label) ? 'bilheteria' : /^Venda/.test(entry.label) ? 'vendas' : /^Contrata/.test(entry.label) ? 'compras' :
      /^Prêmio/.test(entry.label) ? 'premios' : /^Cota/.test(entry.label) ? 'cotas' : 'outros');
  }
  // Cada categoria do livro-caixa tem cor e ícone próprios (rosca, movimentações e legendas).
  const FIN_KINDS = {
    bilheteria: ['#4fd1a5', '<path d="M4 8a2 2 0 002-2h12a2 2 0 002 2v2a2 2 0 000 4v2a2 2 0 00-2 2H6a2 2 0 00-2-2v-2a2 2 0 000-4z"/><path d="M14 6v12" stroke-dasharray="2 2"/>'],
    tv: ['#6cb6ff', '<rect x="3" y="5" width="18" height="12" rx="2"/><path d="M8 21h8M12 17v4"/>'],
    patrocinio: ['#c5fb79', '<path d="M12 3l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.4 6.8 19.1l1-5.8L3.5 9.2l5.9-.9z"/>'],
    cotas: ['#a98bff', '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>'],
    premios: ['#f2c14e', '<path d="M7 4h10v4a5 5 0 01-10 0zM12 13v4M8 20h8"/>'],
    vendas: ['#3ddc97', '<path d="M5 12h14M13 6l6 6-6 6"/>'],
    emprestimos: ['#7dd3fc', '<path d="M3 10l9-6 9 6M5 10v8M19 10v8M9 10v8M15 10v8M3 20h18"/>'],
    salarios: ['#f0716a', '<circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.5 2.7-6 6-6s6 2.5 6 6M16 4.5a3 3 0 010 6M18 14c2 .6 3 2.6 3 6"/>'],
    estadio: ['#ff9f5a', '<path d="M3 9c3-2 6-3 9-3s6 1 9 3v9c-3 1.5-6 2-9 2s-6-.5-9-2z"/><path d="M3 9c3 1.6 6 2.4 9 2.4S18 10.6 21 9"/>'],
    compras: ['#ff6b9a', '<path d="M19 12H5M11 18l-6-6 6-6"/>'],
    base: ['#9be15d', '<path d="M12 21v-9M12 12c0-4 3-6.5 7.5-6.5 0 4-3 6.5-7.5 6.5z"/>'],
    staff: ['#c9a2ff', '<rect x="4" y="7" width="16" height="12" rx="2"/><path d="M9 7V5h6v2"/>'],
    outros: ['#93a3b3', '<circle cx="6" cy="12" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="18" cy="12" r="1.4"/>']
  };
  const finIcon = (kind, size = 18) => '<svg width="' + size + '" height="' + size + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (FIN_KINDS[kind] || FIN_KINDS.outros)[1] + '</svg>';
  const finColor = kind => (FIN_KINDS[kind] || FIN_KINDS.outros)[0];
  let finKind = 'all', finFresh = true;
  // Valor que sobe do zero quando a tela abre (o texto final já vem pronto para quem não anima).
  const countMoney = (value, cls = '', fn = 'money') => '<b class="fin-count ' + cls + '" data-money="' + Math.round(value) + '" data-fmt="' + fn + '">' + (fn === 'short' ? short(value) : money(value)) + '</b>';
  function finHealth(club, projection) {
    const debt = (club.loans || []).reduce((sum, loan) => sum + loan.principal + loan.interest, 0);
    const value = Math.max(1, squadValue(club)), net = projection.income - projection.recurring;
    let score = 100;
    if (club.budget < 0) score -= 30;
    if (projection.projected < 0) score -= 25;
    if (net < 0) score -= 15;
    if (net < 0 && club.budget > 0 && club.budget / -net < 10) score -= 10;
    score -= Math.min(25, Math.round(debt / value * 60));
    score = Math.max(0, Math.min(100, score));
    const label = score >= 75 ? 'Saudável' : score >= 50 ? 'Estável' : score >= 30 ? 'Atenção' : 'Crítica';
    const tone = score >= 75 ? 'good' : score >= 50 ? 'mid' : 'low';
    const tip = club.budget < 0 ? 'Saldo negativo: venda jogadores ou corte a folha.' : projection.projected < 0 ? 'No ritmo atual o clube fecha a temporada no vermelho.' :
      net < 0 ? 'Gasta mais do que arrecada por rodada, mas o caixa aguenta.' : debt ? 'Receitas cobrem os gastos; a dívida está sob controle.' : 'Receitas cobrem os gastos e não há dívida.';
    return { score, label, tone, tip, net, debt };
  }
  function finSpark(club, w = 220, h = 54) {
    const points = (club.cashflow || []).filter(point => point.year === career.year);
    if (points.length < 2) return '<svg class="fin-spark" viewBox="0 0 ' + w + ' ' + h + '"><path d="M0 ' + (h / 2) + 'H' + w + '" class="line"/></svg>';
    const values = points.map(point => point.budget), lo = Math.min(...values), hi = Math.max(...values), span = Math.max(1, hi - lo);
    const xy = points.map((point, i) => [i / (points.length - 1) * w, 4 + (hi - point.budget) / span * (h - 8)]);
    const line = 'M' + xy.map(([x, y]) => x.toFixed(1) + ' ' + y.toFixed(1)).join('L');
    return '<svg class="fin-spark" viewBox="0 0 ' + w + ' ' + h + '" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="fsg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="currentColor" stop-opacity=".45"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></linearGradient></defs>' +
      '<path class="area" d="' + line + 'L' + w + ' ' + h + 'L0 ' + h + 'Z" fill="url(#fsg)"/><path class="line" pathLength="1" d="' + line + '"/></svg>';
  }
  // Saldo da temporada: área com gradiente, linha que se desenha e leitura ao passar o mouse (finChartHover).
  function cashChart(club) {
    const points = (club.cashflow || []).filter(point => point.year === career.year);
    if (points.length < 2) return '<div class="fin-chart-empty">' + finIcon('cotas', 34) + '<p class="muted">O gráfico aparece depois de duas rodadas da temporada.</p></div>';
    const w = 640, h = 200, pad = { l: 10, r: 10, t: 16, b: 24 };
    const values = points.map(point => point.budget);
    const min = Math.min(...values), max = Math.max(...values), margin = Math.max((max - min) * .14, Math.abs(max) * .02, 1000);
    const lo = min - margin, hi = max + margin, span = hi - lo;
    const maxWeek = Math.max(...points.map(point => point.week)), minWeek = Math.min(...points.map(point => point.week));
    const x = week => pad.l + (week - minWeek) / Math.max(1, maxWeek - minWeek) * (w - pad.l - pad.r);
    const y = value => pad.t + (hi - value) / span * (h - pad.t - pad.b);
    const line = 'M' + points.map(point => x(point.week).toFixed(1) + ' ' + y(point.budget).toFixed(1)).join('L');
    const grid = [0, .25, .5, .75, 1].map(f => '<line class="grid" x1="' + pad.l + '" x2="' + (w - pad.r) + '" y1="' + (pad.t + f * (h - pad.t - pad.b)).toFixed(1) + '" y2="' + (pad.t + f * (h - pad.t - pad.b)).toFixed(1) + '"/>').join('');
    const up = values[values.length - 1] >= values[0];
    return '<div class="fin-chart' + (up ? ' up' : ' down') + '" data-points="' + esc(JSON.stringify(points.map(point => [x(point.week) / w, y(point.budget) / h, point.week, point.budget]))) + '">' +
      '<svg viewBox="0 0 ' + w + ' ' + h + '" preserveAspectRatio="none" role="img" aria-label="Saldo por rodada"><defs><linearGradient id="fcg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="currentColor" stop-opacity=".38"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></linearGradient></defs>' + grid +
      (lo < 0 && hi > 0 ? '<line class="zero" x1="' + pad.l + '" x2="' + (w - pad.r) + '" y1="' + y(0) + '" y2="' + y(0) + '"/>' : '') +
      '<path class="area" d="' + line + 'L' + x(maxWeek) + ' ' + (h - pad.b) + 'L' + x(minWeek) + ' ' + (h - pad.b) + 'Z" fill="url(#fcg)"/><path class="line" pathLength="1" d="' + line + '"/></svg>' +
      '<span class="fin-axis top">' + short(max) + '</span><span class="fin-axis bottom">' + short(min) + '</span><span class="fin-axis left">R' + minWeek + '</span><span class="fin-axis right">R' + maxWeek + '</span>' +
      '<span class="fin-cross"></span><span class="fin-dot"></span><span class="fin-tip"></span></div>' +
      '<table class="sr-only"><tr><th>Rodada</th><th>Saldo</th></tr>' + points.map(point => '<tr><td>' + point.week + '</td><td>' + money(point.budget) + '</td></tr>').join('') + '</table>';
  }
  // Rosca interativa: passar o mouse numa fatia ou na legenda mostra o valor no centro; clicar filtra as movimentações.
  function finDonut(title, lines, sign) {
    const total = lines.reduce((sum, line) => sum + Math.abs(line.amount), 0);
    if (!total) return '<section class="panel fin-card fin-donut-card"><h3>' + title + '</h3><p class="muted">Nada nesta temporada.</p></section>';
    const r = 42, c = 2 * Math.PI * r;
    let offset = 0;
    const sorted = [...lines].sort((a, b) => Math.abs(b.amount) - Math.abs(a.amount));
    const segs = sorted.map((line, i) => {
      const part = Math.abs(line.amount) / total, len = Math.max(0, part * c - (sorted.length > 1 ? 2 : 0));
      const seg = '<circle class="seg" data-k="' + line.kind + '" data-label="' + esc(line.label) + '" data-amount="' + esc(money(line.amount)) + '" data-pct="' + Math.round(part * 100) + '" cx="60" cy="60" r="' + r + '" stroke="' + finColor(line.kind) + '" stroke-dasharray="' + len.toFixed(2) + ' ' + c.toFixed(2) + '" stroke-dashoffset="' + (-offset).toFixed(2) + '" style="--d:' + i + '"/>';
      offset += part * c;
      return seg;
    }).join('');
    return '<section class="panel fin-card fin-donut-card"><h3>' + title + '</h3><div class="fin-donut" data-total="' + esc(short(sign * total)) + '" data-title="' + esc(title) + '">' +
      '<div class="fin-ring"><svg viewBox="0 0 120 120"><circle class="track" cx="60" cy="60" r="' + r + '"/><g transform="rotate(-90 60 60)">' + segs + '</g></svg><div class="fin-center"><small>Total</small><b class="' + (sign < 0 ? 'negative' : 'positive') + '">' + short(sign * total) + '</b><em></em></div></div>' +
      '<ul class="fin-legend">' + sorted.map(line => '<li><button type="button" class="fin-leg' + (finKind === line.kind ? ' on' : '') + '" data-k="' + line.kind + '" data-action="fin-kind" data-value="' + line.kind + '" style="--k:' + finColor(line.kind) + '">' +
        '<i>' + finIcon(line.kind, 14) + '</i><span>' + esc(line.label) + '</span><b>' + short(line.amount) + '</b><small>' + Math.round(Math.abs(line.amount) / total * 100) + '%</small></button></li>').join('') + '</ul></div></section>';
  }
  function finFeed(club) {
    const filters = { all: 'Tudo', in: 'Entradas', out: 'Saídas' };
    const list = club.finances.filter(entry => finKind === 'all' || (finKind === 'in' ? entry.amount > 0 : finKind === 'out' ? entry.amount < 0 : kindOf(entry) === finKind)).slice(0, 14);
    return '<section class="panel fin-card fin-feed"><div class="group-head"><h3>Movimentações</h3><div class="fin-chips">' + Object.entries(filters).map(([id, label]) =>
      '<button type="button" class="fin-chip' + (finKind === id ? ' on' : '') + '" data-action="fin-kind" data-value="' + id + '">' + label + '</button>').join('') +
      (FIN_KINDS[finKind] ? '<button type="button" class="fin-chip on" data-action="fin-kind" data-value="all" style="--k:' + finColor(finKind) + '">' + esc(bookKinds[finKind]) + ' ✕</button>' : '') + '</div></div>' +
      (list.length ? '<ul class="fin-moves">' + list.map((entry, i) => {
        const kind = kindOf(entry);
        return '<li style="--k:' + finColor(kind) + ';--i:' + i + '"><i>' + finIcon(kind, 16) + '</i><span><b>' + esc(entry.label) + '</b><small>' + esc(bookKinds[kind] || 'Outros') + ' · rodada ' + entry.week + '</small></span><strong class="' + (entry.amount < 0 ? 'negative' : 'positive') + '">' + (entry.amount > 0 ? '+' : '') + short(entry.amount) + '</strong></li>';
      }).join('') + '</ul>' : '<p class="muted">Nenhuma movimentação ' + (finKind === 'all' ? 'registrada.' : 'nesse filtro.') + '</p>') + '</section>';
  }
  function financeSummary(club) {
    const book = club.book || {};
    const lines = Object.entries(bookKinds).filter(([kind]) => book[kind]).map(([kind, label]) => ({ kind, label, amount: book[kind] }));
    const income = lines.filter(line => line.amount > 0), costs = lines.filter(line => line.amount < 0);
    const sponsor = club.sponsor && club.sponsor.until >= career.year ? club.sponsor : null;
    const deal = club.tvDeal && club.tvDeal.until >= career.year ? V2.tvOffers(career, club).find(offer => offer.id === club.tvDeal.id) : null;
    return '<div class="fin-summary">' +
      '<section class="panel fin-card fin-cash"><div class="group-head"><h3>Saldo na temporada</h3><small class="muted">Passe o mouse no gráfico</small></div>' + cashChart(club) + '</section>' +
      '<div class="fin-deals">' +
      '<button type="button" class="panel fin-card fin-deal" data-action="finance-tab" data-value="patrocinio">' + (sponsor ? brandLogo(sponsor.name, 44, sponsor.sponsorId, sponsor.kind) +
        '<span><small>Patrocinadores' + scopeTag(sponsor.scope) + '</small><b>' + esc(sponsor.name) + '</b><em>+ ' + count(V2.sponsorsOf(career, club).length - 1, 'marca', 'marcas') + ' na camisa</em></span><strong>' + short(V2.sponsorsOf(career, club).reduce((sum, deal) => sum + deal.perRound, 0)) + '<i>/rodada</i></strong>' :
        '<span class="fin-deal-ico">' + finIcon('patrocinio', 26) + '</span><span><small>Patrocinador master</small><b>Sem patrocinador</b><em>Escolha uma proposta</em></span><strong class="pulse">→</strong>') + '</button>' +
      '<button type="button" class="panel fin-card fin-deal" data-action="finance-tab" data-value="patrocinio"><img class="fin-deal-art" src="' + SponsorArt.tv(club.tvDeal && club.tvDeal.until >= career.year ? club.tvDeal.id : 'liga') + '" alt=""><span><small>Contrato de TV</small><b>' + esc(deal ? deal.name : 'Cota da liga') + '</b><em>' +
        (deal ? 'até ' + club.tvDeal.until : 'Sem contrato assinado') + '</em></span><strong>' + short(V2.tvIncome ? V2.tvIncome(career, club) : (deal?.perRound || 0)) + '<i>/rodada</i></strong></button></div>' +
      finDonut('Receitas', income, 1) + finDonut('Despesas', costs, -1) + finFeed(club) + '</div>';
  }
  function stadiumArc(occupancy) {
    const pct = Math.max(0, Math.min(1, occupancy));
    return '<div class="fin-arena"><svg viewBox="0 0 200 110"><path class="track" d="M14 100a86 86 0 01172 0" pathLength="100"/><path class="fill" d="M14 100a86 86 0 01172 0" pathLength="100" stroke-dasharray="' + (pct * 100).toFixed(1) + ' 100"/>' +
      Array.from({ length: 13 }, (_, i) => { const a = Math.PI * (1 - i / 12); return '<line class="tick" x1="' + (100 + 74 * Math.cos(a)).toFixed(1) + '" y1="' + (100 - 74 * Math.sin(a)).toFixed(1) + '" x2="' + (100 + 68 * Math.cos(a)).toFixed(1) + '" y2="' + (100 - 68 * Math.sin(a)).toFixed(1) + '"/>'; }).join('') +
      '</svg><b id="arena-pct">' + Math.round(pct * 100) + '%</b><small>de ocupação</small></div>';
  }
  const ticketPct = price => ((price - V2.TICKET_MIN) / (V2.TICKET_MAX - V2.TICKET_MIN) * 100).toFixed(1) + '%';
  // Ingresso no controle deslizante: público, renda e humor da torcida mudam na hora, sem redesenhar a tela.
  function ticketReadout() {
    const field = document.querySelector('[data-input="ticket"]'), club = selectedClub();
    if (!field || !club) return;
    const price = Number(field.value), crowd = V2.expectedCrowd(club, price), cap = V2.capacityOf(club), base = V2.ticketBase(club);
    const set = (id, html) => { const node = document.getElementById(id); if (node) node.innerHTML = html; };
    set('tk-price', money(price)); set('tk-crowd', crowd.toLocaleString('pt-BR')); set('tk-income', money(crowd * price)); set('arena-pct', Math.round(crowd / cap * 100) + '%');
    const ratio = price / base;
    set('tk-mood', ratio <= .8 ? '😄 Torcida adora' : ratio <= 1.1 ? '🙂 Preço justo' : ratio <= 1.4 ? '😐 Torcida reclama' : '😠 Torcida revoltada');
    document.querySelector('.fin-arena .fill')?.setAttribute('stroke-dasharray', (Math.min(1, crowd / cap) * 100).toFixed(1) + ' 100');
    field.style.setProperty('--p', ticketPct(price));
    const save = document.querySelector('[data-action="set-ticket"]');
    if (save) save.disabled = price === V2.ticketPrice(club);
  }
  function financeStadium(club) {
    const homeGames = career.results.filter(result => result.home === club.id && result.crowd);
    const capacity = V2.capacityOf(club);
    const avg = homeGames.length ? Math.round(homeGames.reduce((sum, result) => sum + result.crowd, 0) / homeGames.length) : 0;
    const price = V2.ticketPrice(club), base = V2.ticketBase(club), crowd = V2.expectedCrowd(club, price);
    const works = club.works;
    queueMicrotask(ticketReadout);
    return '<div class="fin-stadium"><section class="panel fin-card fin-ticket"><h3>Ingresso</h3>' + stadiumArc(crowd / capacity) +
      '<div class="tk-slider"><div class="tk-head"><span>Preço do ingresso</span><b id="tk-price">' + money(price) + '</b></div>' +
      '<input type="range" min="' + V2.TICKET_MIN + '" max="' + V2.TICKET_MAX + '" step="1" data-input="ticket" value="' + price + '" aria-label="Preço do ingresso" style="--p:' + ticketPct(price) + ';--base:' + ticketPct(base) + '">' +
      '<div class="tk-scale"><span>' + money(V2.TICKET_MIN) + '</span><span class="ref">referência ' + money(base) + '</span><span>' + money(V2.TICKET_MAX) + '</span></div></div>' +
      '<div class="tk-stats"><div><small>Público estimado</small><b id="tk-crowd">' + crowd.toLocaleString('pt-BR') + '</b></div><div><small>Renda por jogo</small><b id="tk-income" class="positive">' + money(crowd * price) + '</b></div><div><small>Torcida</small><b id="tk-mood">—</b></div></div>' +
      '<div class="actions">' + btn('Definir preço', 'set-ticket', '', 'primary', true) + '</div>' +
      '<p class="hint">Estimativa para um jogo comum: clássicos e decisões lotam mais. Ingresso barato enche o estádio e agrada a torcida.</p></section>' +
      '<section class="panel fin-card fin-arena-card"><h3>Estádio</h3><div class="fin-arena-head">' + finIcon('estadio', 30) + '<div><b>' + esc(club.stadium || 'Estádio') + '</b><small>' + capacity.toLocaleString('pt-BR') + ' lugares</small></div></div>' +
      '<div class="fin-mini-grid"><div><small>Público médio</small><b>' + (avg ? avg.toLocaleString('pt-BR') : '—') + '</b>' + (avg ? bar(avg, capacity) : '') + '</div><div><small>Manutenção</small><b class="negative">' + short(-V2.maintenanceOf(club)) + '<i>/rodada</i></b></div>' +
      '<div><small>Jogos em casa</small><b>' + homeGames.length + '</b></div><div><small>Melhor público</small><b>' + (homeGames.length ? Math.max(...homeGames.map(result => result.crowd)).toLocaleString('pt-BR') : '—') + '</b></div></div>' +
      (works ? '<div class="works"><b>Obra em andamento: +' + works.seats.toLocaleString('pt-BR') + ' lugares</b>' + bar(works.total - works.left, works.total, 'good') + '<small>Faltam ' + count(works.left, 'rodada', 'rodadas') + '.</small></div>' :
        '<h3>Ampliação</h3><div class="fin-works">' + V2.worksOptions(club).map(option => '<div class="fin-work"><b>+' + option.seats.toLocaleString('pt-BR') + '</b><small>lugares</small><span>' + short(option.cost) + ' · ' + count(option.rounds, 'rodada', 'rodadas') + '</span>' +
          btn('Construir', 'expand-stadium', String(option.seats), 'small', club.budget < option.cost || career.complete) + '</div>').join('') + '</div>' +
        '<p class="hint">A obra é paga na hora; a capacidade nova vale quando termina.</p>') + '</section></div>';
  }
  /* ---------- Estádio: menu próprio (obras, melhorias, reforma de estilo, nome e ingresso) ----------
     O visual do estádio na partida vem daqui: tamanho pela capacidade, o resto pelas obras feitas (V2.arenaOf). */
  let arenaPreview = null, stadiumHero = null, arenaGroup = 'estrutura';
  const pips = (level, max) => '<span class="std-pips">' + Array.from({ length: max }, (_, i) => '<i' + (i < level ? ' class="on"' : '') + '></i>').join('') + '</span>';
  const stdStars = value => '<span class="std-stars" aria-label="' + value + ' de 5 estrelas">' + Array.from({ length: 5 }, (_, i) => '<i class="' + (value >= i + 1 ? 'on' : value >= i + .5 ? 'half' : '') + '">★</i>').join('') + '</span>';
  function stadiumArena(club) {
    const arena = V2.arenaOf(club);
    if (!arenaPreview) return arena;
    return arenaPreview.style ? { ...arena, style: arenaPreview.style, architecture: undefined } : arenaPreview.architecture ? { ...arena, architecture: arenaPreview.architecture } : { ...arena, [arenaPreview.key]: arenaPreview.level };
  }
  // Arquitetura visual do estádio dentro do estilo (Ultra Stadium: 4 por estilo, sempre a mesma para o clube).
  function stadiumArchLabel(club, arena) {
    const US = window.UltraStadium; if (!US) return '';
    const fam = arenaPreview?.style || arena.style, pick = arenaPreview?.architecture || arena.architecture, own = pick && US.ARCHITECTURES.includes(pick) && US.spec(pick).family === fam ? pick : null;
    return US.spec(own || US.pick(fam, club.id || club.name || 'x')).label;
  }
  function stadiumView(club) {
    if (!club) return '';
    const arena = V2.arenaOf(club), options = V2.arenaOptions(club), capacity = V2.capacityOf(club), styleDef = V2.ARENA_STYLES[arena.style];
    const homeGames = career.results.filter(result => result.home === club.id && result.crowd);
    const avg = homeGames.length ? Math.round(homeGames.reduce((sum, result) => sum + result.crowd, 0) / homeGames.length) : 0;
    const works = club.works, upgrade = club.upgrade, locked = career.complete;
    const previewLabel = arenaPreview ? (arenaPreview.style ? V2.ARENA_STYLES[arenaPreview.style].name : arenaPreview.architecture ? window.UltraStadium?.spec(arenaPreview.architecture).label || '' : V2.ARENA_UPGRADES[arenaPreview.key].name + ': ' + V2.ARENA_UPGRADES[arenaPreview.key].levels[arenaPreview.level]) : '';
    queueMicrotask(mountStadiumHero);
    queueMicrotask(ticketReadout);
    const job = (title, done, total, left) => '<div class="std-job"><b>' + title + '</b>' + bar(done, total, 'good') + '<small>Faltam ' + count(left, 'rodada', 'rodadas') + '.</small></div>';
    const upgradeCard = item => {
      const next = item.next, previewing = arenaPreview?.key === item.key;
      return '<article class="std-card' + (item.next ? '' : ' max') + '"><header>' + '<b>' + esc(item.name) + '</b>' + pips(item.level, item.max) + '</header>' +
        '<p class="std-now">' + esc(item.levels[item.level]) + '</p><p class="std-text">' + esc(item.text) + '</p>' +
        (next ? '<div class="std-next"><span>Próximo: <b>' + esc(item.levels[next.level]) + '</b></span><span>' + short(next.cost) + ' · ' + count(next.rounds, 'rodada', 'rodadas') + '</span></div>' +
          '<div class="std-btns">' + btn(previewing ? 'Ver atual' : 'Prévia', 'arena-preview', previewing ? '' : item.key + ':' + next.level, 'small' + (previewing ? ' primary' : '')) +
          btn('Melhorar', 'arena-upgrade', item.key, 'small primary', Boolean(upgrade) || club.budget < next.cost || locked) + '</div>' : '<p class="std-max">Nível máximo</p>') + '</article>';
    };
    const styleCard = item => {
      const previewing = arenaPreview?.style === item.id;
      return '<article class="std-style' + (item.current ? ' current' : '') + (item.allowed ? '' : ' off') + '"><b>' + esc(item.name) + '</b><small>' + esc(item.text) + '</small>' +
        '<span class="std-range">' + (item.min ? item.min.toLocaleString('pt-BR') + ' a ' : 'até ') + item.max.toLocaleString('pt-BR') + ' lugares</span>' +
        (item.current ? '<em>Seu estádio</em>' : '<div class="std-btns">' + btn(previewing ? 'Ver atual' : 'Prévia', 'arena-preview', previewing ? '' : 'style:' + item.id, 'small' + (previewing ? ' primary' : '')) +
          btn('Reformar · ' + short(item.cost), 'arena-style', item.id, 'small', !item.allowed || Boolean(works) || club.budget < item.cost || locked) + '</div>') + '</article>';
    };
    const expandOptions = V2.worksOptions(club);
    // Arquitetura dentro do estilo atual (Ultra Stadium): 4 opções, reforma só de aparência
    const US = window.UltraStadium, currentArch = US ? (arena.architecture && US.ARCHITECTURES.includes(arena.architecture) && US.spec(arena.architecture).family === arena.style ? arena.architecture : US.pick(arena.style, club.id || club.name || 'x')) : '';
    const archCost = V2.architectureCost(club);
    const archCard = id => {
      const sp = US.spec(id), cur = id === currentArch, previewing = arenaPreview?.architecture === id;
      return '<article class="std-style' + (cur ? ' current' : '') + '"><b>' + esc(sp.label) + '</b>' +
        (cur ? '<em>Seu estádio</em>' : '<div class="std-btns">' + btn(previewing ? 'Ver atual' : 'Prévia', 'arena-preview', previewing ? '' : 'arch:' + id, 'small' + (previewing ? ' primary' : '')) +
          btn('Reformar · ' + short(archCost), 'arena-arch', id, 'small', Boolean(works) || club.budget < archCost || locked) + '</div>') + '</article>';
    };
    const archList = US ? US.ARCHITECTURES.filter(id => US.spec(id).family === arena.style) : [];
    const groups = V2.ARENA_GROUPS, groupIds = Object.keys(groups), tabGroup = groupIds.includes(arenaGroup) ? arenaGroup : groupIds[0];
    const inGroup = options.upgrades.filter(item => item.group === tabGroup);
    const income = V2.arenaIncome(club), saving = V2.arenaSaving(club);
    return '<section class="std">' +
      '<div class="std-hero"><canvas data-stadium-canvas aria-label="Seu estádio" role="img"></canvas>' +
        '<div class="std-hero-info"><small>' + esc([...new Set([styleDef.name, stadiumArchLabel(club, arena)].filter(Boolean).map(x => String(x).trim()))].filter((x, i, all) => all.findIndex(y => y.toLowerCase() === x.toLowerCase()) === i).join(' · ')) + '</small><h2>' + esc(club.stadium || 'Estádio') + '</h2>' + stdStars(V2.arenaRating(club)) +
        '<div class="std-facts"><span><b>' + capacity.toLocaleString('pt-BR') + '</b> lugares</span><span><b>' + (avg ? avg.toLocaleString('pt-BR') : '—') + '</b> de público médio</span>' +
        '<span><b class="negative">' + short(-V2.maintenanceOf(club)) + '</b> por rodada</span></div></div>' +
        (previewLabel ? '<div class="std-preview-tag">Prévia: ' + esc(previewLabel) + ' ' + btn('Ver atual', 'arena-preview', '', 'small') + '</div>' : '') + '</div>' +
      (works || upgrade ? '<div class="std-jobs">' + (works ? job(works.kind === 'style' ? 'Reforma: virando ' + esc(V2.ARENA_STYLES[works.style].name.toLowerCase()) : works.kind === 'arch' ? 'Reforma: nova arquitetura (' + esc(window.UltraStadium?.spec(works.architecture).label || '') + ')' : 'Ampliação: +' + works.seats.toLocaleString('pt-BR') + ' lugares', works.total - works.left, works.total, works.left) : '') +
        (upgrade ? job('Melhoria: ' + esc(V2.ARENA_UPGRADES[upgrade.key].name.toLowerCase()) + ' · ' + esc(V2.ARENA_UPGRADES[upgrade.key].levels[upgrade.level].toLowerCase()), upgrade.total - upgrade.left, upgrade.total, upgrade.left) : '') +
        (works ? '<p class="hint">Durante a obra estrutural um setor fica fechado (10% a menos de lugares).</p>' : '') + '</div>' : '') +
      '<div class="std-cols"><section class="panel std-panel"><h3>Melhorias <small class="std-count">' + options.upgrades.length + ' categorias</small></h3><p class="hint">Uma melhoria por vez. Pagas na hora, valem quando a obra termina e aparecem no estádio durante a partida (com guindaste e tapume enquanto a obra anda). Aumentam o público e a renda, e também a manutenção; a sustentabilidade corta a manutenção.</p>' +
        ((income || saving) ? '<p class="std-bonus">' + (income ? 'Renda extra por torcedor em casa: <b>R$ ' + income.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + '</b>' : '') + (income && saving ? ' · ' : '') + (saving ? 'Manutenção <b>' + Math.round(saving * 100) + '% menor</b>' : '') + '</p>' : '') +
        '<nav class="fin-tabs std-tabs" style="--n:' + groupIds.length + ';--at:' + groupIds.indexOf(tabGroup) + '"><span class="fin-tab-glider"></span>' + groupIds.map(id =>
          '<button type="button" class="fin-tab' + (id === tabGroup ? ' on' : '') + '" data-action="arena-group" data-value="' + id + '"><span>' + esc(groups[id]) + ' · ' + options.upgrades.filter(item => item.group === id).length + '</span></button>').join('') + '</nav>' +
        '<div class="std-grid">' + inGroup.map(upgradeCard).join('') + '</div></section>' +
      '<div class="std-side"><section class="panel std-panel"><h3>Capacidade</h3>' +
        (works ? '<p class="hint">Espere a obra estrutural terminar para ampliar de novo.</p>' : expandOptions.length ? '<div class="fin-works">' + expandOptions.map(option => '<div class="fin-work"><b>+' + option.seats.toLocaleString('pt-BR') + '</b><small>lugares</small><span>' + short(option.cost) + ' · ' + count(option.rounds, 'rodada', 'rodadas') + '</span>' +
          btn('Construir', 'expand-stadium', String(option.seats), 'small', club.budget < option.cost || locked) + '</div>').join('') + '</div>' :
          '<p class="hint">' + esc(styleDef.name) + ' comporta até ' + styleDef.max.toLocaleString('pt-BR') + ' lugares. Para crescer, reforme o estádio para outro estilo.</p>') + '</section>' +
      '<section class="panel std-panel"><h3>Nome do estádio</h3><div class="std-rename"><input type="text" maxlength="48" data-input="stadium-name" value="' + esc(club.stadium || '') + '" aria-label="Nome do estádio">' + btn('Renomear', 'stadium-rename', '', 'small') + '</div></section></div></div>' +
      (archList.length ? '<section class="panel std-panel"><h3>Arquitetura</h3><p class="hint">Dentro do mesmo estilo, o estádio pode ter outra arquitetura. Só a aparência muda; a obra leva ' + count(10, 'rodada', 'rodadas') + '.</p><div class="std-styles">' + archList.map(archCard).join('') + '</div></section>' : '') +
      '<section class="panel std-panel"><h3>Estilo do estádio</h3><p class="hint">A reforma muda a arquitetura (leva ' + count(18, 'rodada', 'rodadas') + ' e fecha um setor). Cada estilo pede uma faixa de capacidade.</p><div class="std-styles">' + options.styles.map(styleCard).join('') + '</div></section>' +
      financeStadium(club).replace(/<section class="panel fin-card fin-arena-card">[\s\S]*<\/section><\/div>$/, '</div>') +
      '</section>';
  }
  // Prévia viva do estádio no topo (UltraPitch, sem jogadores).
  function mountStadiumHero() {
    const canvas = document.querySelector('[data-stadium-canvas]'), club = selectedClub();
    if (!canvas || !club || !window.UltraPitch) return;
    stadiumHero?.view.destroy?.();
    const view = UltraPitch.createView(canvas, { mine: ['home'] });
    const capacity = V2.capacityOf(club), rival = Object.values(career.clubs).find(other => other.id !== club.id && other.country === club.country && other.division === club.division) || club;
    view.setup(UltraPitch.stadiumFor(club, rival, { capacity, crowd: Math.round(capacity * .82), week: career.week, homeLook: kitColors(club), awayLook: kitColors(rival), arena: { ...stadiumArena(club), works: arenaPreview ? null : club.upgrade || club.works || null, custom: Boolean(club.arena || arenaPreview) }, time: 'tarde', weather: 'limpo' }));
    const hero = stadiumHero = { view, canvas };
    const loop = now => { if (stadiumHero !== hero || !canvas.isConnected) { view.destroy?.(); return; } if (!live && !document.hidden) view.draw({ running: false }, now); requestAnimationFrame(loop); }; // pausa com a partida aberta por cima
    requestAnimationFrame(loop);
  }
  // Marca de cada patrocinador: ícone do ramo e cor própria (empresas fictícias do jogo).
  function brandLogo(name, size = 46, sponsorId = '', kind = '') {
    // Logo oficial só de pacote com licença declarada, guardado no banco local (funciona offline).
    const def = sponsorId && V2.sponsorDef(career, sponsorId);
    if (def?.logo) return '<span class="brand-logo licensed" style="width:' + size + 'px;height:' + size + 'px" title="' + esc('Licença: ' + def.license) + '"><img src="' + def.logo + '" alt="' + esc(def.name) + '"></span>';
    // Logo da marca: imagem própria do jogo (placa com emblema e nome).
    return '<span class="brand-plate" style="height:' + size + 'px"><img src="' + SponsorArt.logo(name, kind) + '" alt="' + esc(name) + '"></span>';
  }
  let sponsorPick = 2, tvPick = '';
  // Emissoras fictícias e o resumo de cada contrato (vantagens e desvantagens).
  const TV_INFO = {
    liga: { channel: 'Rede Nacional · TV aberta', pros: ['Valor garantido, sem risco', 'Livre para trocar no ano que vem'], cons: ['O mesmo valor para todos da divisão'] },
    ppv: { channel: 'Arena Play · pay-per-view', pros: ['Cresce com a torcida e a força do clube', 'Só uma temporada'], cons: ['Clube pequeno recebe menos que a cota'] },
    longo: { channel: 'Canal Gol+ · exclusivo', pros: ['10% acima da cota da liga', 'Valor garantido por três anos'], cons: ['Preso por três temporadas'] }
  };
  const scopeTag = scope => scope && V2.SPONSOR_SCOPES[scope] ? ' <i class="scope-tag ' + scope + '">' + V2.SPONSOR_SCOPES[scope] + '</i>' : '';
  // Camisa com os patrocinadores nos espaços: peito (master), material esportivo, manga e costas.
  const logoSrc = deal => { const def = deal?.sponsorId && V2.sponsorDef(career, deal.sponsorId); return def?.logo || (deal ? SponsorArt.logo(deal.name, deal.kind) : ''); };
  // Cores e listras da camisa lidas da imagem do banco (pequena demais para ampliar): a camisa é redesenhada nítida.
  // Cache por identidade do objeto, não por ID: patches/saves diferentes podem ter a mesma equipe.
  const kitLook = new WeakMap();
  function decodeKit(src) {
    if (!/^data:image\/png;base64,/.test(src || '')) return Promise.resolve(null);
    return new Promise(resolve => {
      const image = new Image();
      image.onerror = () => resolve(null);
      image.onload = () => {
        try {
          const w = image.naturalWidth, h = image.naturalHeight;
          if (!w || !h) return resolve(null);
          const canvas = document.createElement('canvas');
          canvas.width = w; canvas.height = h;
          const ctx = canvas.getContext('2d'); ctx.drawImage(image,0,0);
          resolve(UltraPitch.sampleKit(ctx.getImageData(0,0,w,h).data,w,h));
        } catch { resolve(null); }
      };
      image.src = src;
    });
  }
  function loadKitColors(club) {
    if (!club) return Promise.resolve(null);
    const sources = [pic(club, 'kit'),pic(club, 'kit2'),pic(club, 'kit3')];
    const old = kitLook.get(club);
    if (old && sources.every((src,i)=>src===old.sources[i])) return old.promise;
    const record = { sources, look: null, ready: false };
    kitLook.set(club,record);
    record.promise = Promise.all(sources.map(decodeKit)).then(([first,second,third]) => {
      record.look = first ? { ...first, alternates:[second&&{...second,number:2},third&&{...third,number:3}].filter(Boolean) } :
        { a: club.color, b: club.colors?.[1] || '', stripes:'', alternates:[second&&{...second,number:2},third&&{...third,number:3}].filter(Boolean) };
      record.ready = true;
      return record.look;
    });
    return record.promise;
  }
  function kitColors(club) {
    if (!club) return null;
    const record = kitLook.get(club);
    if (record && [pic(club, 'kit'),pic(club, 'kit2'),pic(club, 'kit3')].every((src,i)=>src===record.sources[i])) return record.look;
    if (!pic(club, 'kit') && !pic(club, 'kit2') && !pic(club, 'kit3')) return null;
    loadKitColors(club).then(() => {
      if (!live && (route === 'home' || route === 'career' && view === 'finances' && financeTab === 'patrocinio')) render();
      else if (!live && document.querySelector('[data-stadium-canvas]')) mountStadiumHero();
    });
    return null;
  }
  async function preloadRoundKits(round) {
    // Decodificação fora do loop de renderização, incluindo todos os painéis do MultiView.
    const ids = new Set(round.entries.filter(entry=>entry.match).flatMap(entry=>[entry.fixture.home,entry.fixture.away]));
    await Promise.all([...ids].map(id=>loadKitColors(teamOf(id))));
  }
  function kitShowcase(club) {
    const color = /^#[0-9a-f]{6}$/i.test(club.color) ? club.color : '#1c7f6c';
    const look = kitColors(club) || { a: color, b: '', stripes: '' };
    const deals = Object.fromEntries(V2.sponsorsOf(career, club).map(deal => [deal.slot, deal]));
    const img = (deal, x, y, w, h, extra = '') => deal ? '<image class="kit-logo" href="' + logoSrc(deal) + '" x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" preserveAspectRatio="xMidYMid meet"' + extra + '/>' :
      '<rect class="kit-empty" x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="4"/>';
    const trim = look.b || '#ffffff';
    const pattern = look.stripes === 'h' ? '<pattern id="kitStripe" width="200" height="22" patternUnits="userSpaceOnUse"><rect width="200" height="22" fill="' + look.a + '"/><rect y="11" width="200" height="11" fill="' + look.b + '"/></pattern>' :
      look.stripes === 'v' ? '<pattern id="kitStripe" width="22" height="200" patternUnits="userSpaceOnUse"><rect width="22" height="200" fill="' + look.a + '"/><rect x="11" width="11" height="200" fill="' + look.b + '"/></pattern>' : '';
    const fill = pattern ? 'url(#kitStripe)' : look.a;
    const shape = 'M62 14l-44 22 14 40 18-8v112h100V68l18 8 14-40-44-22c-6 14-20 22-38 22s-32-8-38-22z';
    const body = '<path d="' + shape + '" fill="' + fill + '" stroke="#0007" stroke-width="2"/>' +
      '<path d="M18 36l14 40 18-8-12-40z" fill="' + look.a + '" opacity=".0"/>' +
      '<path d="M62 14c6 14 20 22 38 22s32-8 38-22" fill="none" stroke="' + trim + '" stroke-width="4"/>' +
      '<path d="M32 76l18-8M168 76l-18-8" stroke="' + trim + '" stroke-width="5" stroke-linecap="round"/>' +
      '<path d="M50 68v112h100V68" fill="url(#kitShade)"/>';
    const defs = '<defs><linearGradient id="kitShade" x1="0" x2="1"><stop offset="0" stop-color="#000" stop-opacity=".22"/><stop offset=".5" stop-color="#fff" stop-opacity=".08"/><stop offset="1" stop-color="#000" stop-opacity=".26"/></linearGradient>' + pattern + '</defs>';
    const plate = (deal, x, y, w, h, extra = '') => deal ? '<rect x="' + (x - 2) + '" y="' + (y - 2) + '" width="' + (w + 4) + '" height="' + (h + 4) + '" rx="4" fill="#0000"' + extra + '/>' + img(deal, x, y, w, h, extra) : img(null, x, y, w, h, extra);
    return '<div class="kit-show"><svg viewBox="0 0 200 196" class="kit-front" aria-label="Camisa, frente">' + defs + body +
        crestMark(club) + plate(deals.master, 60, 86, 80, 32) + img(deals.material, 70, 50, 24, 10) + img(deals.manga, 19, 44, 24, 10, ' transform="rotate(-24 31 49)"') + '</svg>' +
      '<svg viewBox="0 0 200 196" class="kit-back" aria-label="Camisa, costas">' + defs.replaceAll('kitShade', 'kitShadeB').replaceAll('kitStripe', 'kitStripeB') + body.replaceAll('kitShade', 'kitShadeB').replaceAll('kitStripe', 'kitStripeB') +
        '<text x="100" y="140" text-anchor="middle" font-size="46" font-weight="900" fill="#fff" stroke="#000a" stroke-width="2" paint-order="stroke">10</text>' + img(deals.costas, 64, 56, 72, 24) + '</svg>' +
      '<div class="kit-tags"><span>Frente</span><span>Costas</span></div></div>';
  }
  // Escudo pequeno no peito (lado esquerdo de quem veste).
  function crestMark(club) {
    return /^data:image\/png;base64,/.test(pic(club, 'crest') || '') ? '<image href="' + pic(club, 'crest') + '" x="112" y="46" width="20" height="20"/>' : '';
  }
  function slotCards(club) {
    return '<div class="slot-grid">' + Object.entries(V2.SPONSOR_SLOTS).map(([slot, info]) => {
      const deal = V2.sponsorsOf(career, club).find(entry => entry.slot === slot);
      if (deal) return '<div class="slot-card signed"><header><small>' + esc(info.label) + '</small><i class="slot-ok">Assinado</i></header>' + brandLogo(deal.name, 40, deal.sponsorId, deal.kind) +
        '<b>' + esc(deal.name) + scopeTag(deal.scope) + '</b><span class="slot-value">' + short(deal.perRound) + '<i>/rodada</i></span><small>' + (deal.winBonus ? 'Bônus ' + short(deal.winBonus) + ' por vitória · ' : '') + 'até ' + deal.until + '</small></div>';
      return '<div class="slot-card open"><header><small>' + esc(info.label) + '</small><i class="slot-free">Livre</i></header>' + V2.slotOffers(career, club, slot).map(offer =>
        '<button type="button" class="slot-offer" data-umx-press data-action="slot-sponsor" data-value="' + slot + '|' + offer.id + '"' + (career.complete ? ' disabled' : '') + '>' + brandLogo(offer.name, 30, offer.sponsorId, offer.kind) +
        '<span><b>' + esc(offer.name) + '</b><small>' + esc(offer.note) + '</small></span><strong>' + short(offer.perRound) + (offer.winBonus ? '<i>+' + short(offer.winBonus) + '/vit.</i>' : '<i>/rodada</i>') + '</strong></button>').join('') +
        '<small class="muted">Sem escolha, o clube assina a primeira na próxima rodada.</small></div>';
    }).join('') + '</div>';
  }
  function financeSponsor(club) {
    const league = leagueOf(club);
    const active = club.sponsor && club.sponsor.until >= career.year;
    const offers = active ? [] : V2.sponsorOffers(career, club);
    const season = value => words(Math.round(value * career.lastWeek / 10000) * 10000);
    const deal = club.tvDeal && club.tvDeal.until >= career.year ? club.tvDeal : null;
    const tvs = V2.tvOffers(career, club);
    const kinds = ['Valor fixo', 'Fixo + bônus', 'Equilibrado'];
    if (!offers[sponsorPick] || offers[sponsorPick].withdrawn) sponsorPick = offers.findIndex(offer => !offer.withdrawn);
    const pick = offers[sponsorPick];
    const sponsorBody = active ?
      '<div class="brand-contract">' + brandLogo(club.sponsor.name, 64, club.sponsor.sponsorId, club.sponsor.kind) + '<div><small>Patrocinador master' + scopeTag(club.sponsor.scope) + '</small><b>' + esc(club.sponsor.name) + '</b><span>Contrato até ' + club.sponsor.until + '</span></div></div>' +
        '<div class="deal-stats"><div><small>Por rodada</small><b class="positive">' + short(club.sponsor.perRound) + '</b></div><div><small>Na temporada</small><b>' + season(club.sponsor.perRound) + '</b></div>' +
        '<div><small>Bônus por vitória</small><b>' + (club.sponsor.winBonus ? short(club.sponsor.winBonus) : '—') + '</b></div></div>' +
        '<p class="hint">Novas propostas chegam quando o contrato terminar.</p>' :
      '<div class="brand-picker" role="radiogroup" aria-label="Propostas de patrocínio">' + offers.map((offer, index) =>
        '<button type="button" class="brand-card' + (index === sponsorPick ? ' on' : '') + (offer.withdrawn ? ' gone' : '') + '" role="radio" aria-checked="' + (index === sponsorPick) + '" data-umx-press data-action="sponsor-pick" data-value="' + index + '"' + (offer.withdrawn ? ' disabled' : '') + '>' +
          brandLogo(offer.name, 56, offer.sponsorId, offer.kind) + '<b>' + esc(offer.name) + '</b><small>' + kinds[offer.id] + scopeTag(offer.scope) + '</small><span>' + short(offer.perRound) + '<i>/rodada</i></span>' +
          (offer.withdrawn ? '<em class="tag-out">Retirou</em>' : offer.talk ? '<em class="tag-up">+' + offer.talk.slice(2) + '%</em>' : '') + '</button>').join('') + '</div>' +
        (pick ? '<div class="brand-detail">' + brandLogo(pick.name, 58, pick.sponsorId, pick.kind) + '<div class="bd-text"><b>' + esc(pick.name) + '</b><small>' + esc(pick.note) + '</small></div>' +
          '<div class="deal-stats"><div><small>Por rodada</small><b class="positive">' + short(pick.perRound) + '</b></div><div><small>Na temporada</small><b>' + season(pick.perRound) + '</b></div>' +
          '<div><small>Bônus por vitória</small><b>' + (pick.winBonus ? short(pick.winBonus) : '—') + '</b></div><div><small>Duração</small><b>' + count(pick.seasons, 'temporada', 'temporadas') + '</b></div></div>' +
          '<div class="actions">' + btn('Assinar com ' + esc(pick.name), 'choose-sponsor', String(pick.id), 'primary', career.complete) +
            (pick.talk ? '' : btn('Pedir +10%', 'negotiate-sponsor', pick.id + '|10', 'small', career.complete) + btn('Pedir +20%', 'negotiate-sponsor', pick.id + '|20', 'small', career.complete)) + '</div></div>' : '') +
        '<p class="hint">Sem escolha até a próxima rodada, o clube assina a proposta equilibrada. Cada empresa aceita um pedido de aumento por temporada: +10% costuma passar, +20% é arriscado e, se recusar, ela retira a proposta.</p>';
    const top = Math.max(...tvs.map(offer => offer.perRound), 1);
    const tvChosen = tvs.find(offer => offer.id === (deal ? deal.id : tvPick)) || null;
    const best = tvs.reduce((x, y) => y.perRound * y.seasons > x.perRound * x.seasons ? y : x);
    const richest = tvs.reduce((x, y) => y.perRound > x.perRound ? y : x);
    const tvBody = '<div class="tvx-grid" role="radiogroup" aria-label="Contratos de TV">' + tvs.map((offer, i) => {
      const info = TV_INFO[offer.id] || { channel: offer.name, pros: [], cons: [] };
      const on = deal ? deal.id === offer.id : tvPick === offer.id;
      const badge = offer.id === richest.id ? '<em class="tvx-badge gold">Rende mais por rodada</em>' : offer.id === best.id ? '<em class="tvx-badge">Mais dinheiro garantido</em>' : '';
      return '<button type="button" class="tvx-card' + (on ? ' on' : '') + (deal && !on ? ' off' : '') + '" role="radio" aria-checked="' + on + '" style="--i:' + i + '" data-umx-press data-action="tv-pick" data-value="' + offer.id + '"' + (deal ? ' disabled' : '') + '>' +
        '<span class="tvx-art"><img src="' + SponsorArt.tv(offer.id) + '" alt="" decoding="async">' + badge + (on ? '<i class="tvx-check">✓</i>' : '') + '</span>' +
        '<span class="tvx-body"><small>' + esc(info.channel) + '</small><b>' + esc(offer.name) + '</b>' +
        '<span class="tvx-money"><strong>' + short(offer.perRound) + '</strong><i>/rodada</i></span>' +
        '<span class="tvx-bar"><i style="width:' + Math.round(offer.perRound / top * 100) + '%"></i></span>' +
        '<span class="tvx-facts"><span>' + season(offer.perRound) + '<small>por temporada</small></span><span>' + count(offer.seasons, 'temporada', 'temporadas') + '<small>de duração</small></span></span>' +
        '<ul class="tvx-pros">' + info.pros.map(text => '<li class="pro">' + esc(text) + '</li>').join('') + info.cons.map(text => '<li class="con">' + esc(text) + '</li>').join('') + '</ul></span></button>';
    }).join('') + '</div>' +
      (deal ? '<p class="notice ok">Contrato assinado: <b>' + esc(tvChosen?.name || '') + '</b> até ' + deal.until + '. As outras opções voltam quando ele terminar.</p>' :
        '<div class="tvx-confirm">' + (tvChosen ? '<span>Escolhido: <b>' + esc(tvChosen.name) + '</b> · ' + season(tvChosen.perRound) + ' por temporada</span>' : '<span class="muted">Clique num contrato para escolher.</span>') +
        btn(tvChosen ? 'Assinar ' + esc(tvChosen.name) : 'Escolha um contrato', 'choose-tv', tvChosen?.id || '', 'primary', !tvChosen || career.complete) + '</div>' +
        '<p class="hint">Sem escolha, o clube fica com a cota da liga.</p>');
    const deals = V2.sponsorsOf(career, club);
    const total = deals.reduce((sum, deal) => sum + deal.perRound, 0);
    const kit = '<section class="panel fin-card kit-panel"><div class="group-head"><h3>Patrocinadores da camisa · ' + deals.length + ' de ' + (Object.keys(V2.SPONSOR_SLOTS).length + 1) + '</h3><span class="kit-total">' + short(total) + '<i>/rodada no total</i></span></div>' +
      '<div class="kit-layout">' + kitShowcase(club) + slotCards(club) + '</div></section>';
    return '<div class="fin-sponsor-stack">' + kit + '<section class="panel fin-card"><h3>Patrocínio master</h3>' + sponsorBody + '</section>' +
      '<section class="panel fin-card tvx-panel"><div class="group-head"><h3>Contrato de TV</h3><small class="muted">Escolha uma emissora por temporada (o contrato longo vale três)</small></div>' + tvBody +
      '<div class="prize-row"><div><small>Campeão da liga</small><b>' + short(Math.round((league.tv || 0) * career.lastWeek * .5 / 1000) * 1000) + '</b></div><div><small>Último colocado</small><b>' +
        short(Math.round((league.tv || 0) * career.lastWeek * .1 / 1000) * 1000) + '</b></div><div><small>Copas</small><b>dobra por fase</b></div></div></section></div>';
  }
  function financeLoans(club) {
    queueMicrotask(loanReadout);
    const limit = V2.loanLimit(career, club);
    const loans = club.loans || [];
    return '<div class="finance-grid fill"><section class="panel"><h3>Novo empréstimo</h3><ul class="facts"><li><span>Limite do banco</span><b>' + money(limit) + '</b></li></ul>' +
      '<div class="inline-form"><label class="field money-field"><span>Valor</span><div class="money-input"><i>R$</i><input type="text" inputmode="numeric" data-input="loan-amount" value="' + grouped.format(Math.max(V2.LOAN_MIN, Math.round(limit / 2 / 50000) * 50000)) + '"></div><small class="readout" id="loan-words"></small></label>' +
      '<label class="field">Prazo<select data-input="loan-term">' + Object.entries(V2.LOAN_TERMS).map(([rounds, rate]) =>
        option(rounds, rounds + ' rodadas · juros de ' + Math.round(rate * 100) + '%', '38')).join('') + '</select></label>' +
      btn('Pegar empréstimo', 'take-loan', '', 'primary', limit < V2.LOAN_MIN || loans.length >= 3 || career.complete) + '</div>' +
      '<div class="quick">' + [[.25, '¼ do limite'], [.5, 'Metade'], [1, 'Limite todo']].map(([k, label]) => btn(label, 'loan-quick', String(Math.floor(limit * k / 50000) * 50000), 'small')).join('') + '</div>' +
      '<p class="hint">O banco libera até 60% do valor do elenco mais o equivalente a 40 rodadas da folha de um clube do seu porte, menos o que já está devendo. O saldo pode ficar negativo; o clube se recupera com receitas e vendas. As parcelas são descontadas a cada rodada. Dívida alta derruba a confiança da diretoria.</p></section>' +
      '<section class="panel"><h3>Empréstimos ativos</h3>' + (loans.length ? tableMarkup(['Parcela', 'Restam', 'Saldo devedor', 'Quitar agora', ''], loans.map(loan =>
        row([money(loan.installment), count(loan.left, 'rodada', 'rodadas'), money(loan.principal + loan.interest), money(V2.loanPayoff(loan)),
          btn('Quitar', 'repay-loan', loan.id, 'small', club.budget < V2.loanPayoff(loan))])), 'grid-table compact') :
        '<p class="muted">Nenhum empréstimo.</p>') + '<p class="hint">Quitar antes do prazo dá desconto de metade dos juros restantes.</p></section></div>';
  }
  function financeContracts(club) {
    const players = [...club.players].sort((a, b) => (a.contract || 1) - (b.contract || 1) || b.skill - a.skill);
    const expiring = players.filter(player => (player.contract || 1) <= 1).length;
    return '<p class="muted">' + (expiring ? '<b class="negative">' + count(expiring, 'contrato termina', 'contratos terminam') + ' nesta temporada.</b> ' + (V2.autoRenewOn(career.coaches[career.activeCoach]) ? 'Renovação automática ligada (Opções). ' : 'Quem não renovar sai na virada da temporada. ') : '') +
      'Renova quem tem até duas temporadas de contrato, pelo salário pedido.</p>' +
      '<div class="table-wrap fill fit-rows" style="--n:' + club.players.length + '"><table class="grid-table compact finance-contracts"><thead><tr><th>Pos</th><th>Jogador</th><th class="num">Idade</th><th class="num">Força</th><th>Salário/mês</th><th>Pede/mês</th><th>Contrato até</th><th>Renovar</th></tr></thead><tbody>' +
      players.map(player => {
        const end = V2.contractEnd(career, player), demand = V2.salaryDemand(player);
        const can = (player.contract || 1) <= 2 && !career.complete && !player.loan && !player.precontract;
        return '<tr' + (end === career.year ? ' class="is-warn"' : '') + '><td><span class="pos-tag pos-' + player.position + '">' + baseCode(player) + '</span></td><td>' + esc(player.name) + '</td><td class="num">' + player.age +
          '</td><td class="num">' + F(player.skill) + '</td><td>' + money(monthly(player.salary)) + '</td><td class="' + (demand > player.salary ? 'negative' : '') + '">' + money(monthly(demand)) + '</td><td>' + end + '</td><td>' +
          (can ? '<span class="renew">' + [1, 2, 3].map(years => btn('+' + years, 'renew', player.id + '|' + years, 'small', false, ' title="Renovar por mais ' + years + ' temporada(s)"')).join('') + btn('Negociar', 'renew-talk', player.id, 'small') + '</span>' : '<span class="muted">—</span>') +
          (!career.complete && !player.loan && !player.precontract ? ' ' + btn('Rescindir', 'release-player', player.id, 'small') : '') + '</td></tr>';
      }).join('') + '</tbody></table></div>';
  }
  const FIN_TAB_ICONS = { resumo: 'cotas', estadio: 'estadio', patrocinio: 'patrocinio', emprestimos: 'emprestimos', contratos: 'salarios' };
  function finances(club) {
    const book = club.book || {};
    const views = { resumo: financeSummary, patrocinio: financeSponsor, emprestimos: financeLoans, contratos: financeContracts };
    const tab = views[financeTab] ? financeTab : 'resumo';
    const projection = V2.financeProjection(career, club);
    const health = finHealth(club, projection);
    const income = Object.values(book).filter(value => value > 0).reduce((sum, value) => sum + value, 0);
    const costs = Object.values(book).filter(value => value < 0).reduce((sum, value) => sum + value, 0);
    const points = (club.cashflow || []).filter(point => point.year === career.year);
    const delta = points.length > 1 ? club.budget - points[points.length - 2].budget : 0;
    const homeGames = career.results.filter(result => result.home === club.id && result.crowd);
    const avg = homeGames.length ? Math.round(homeGames.reduce((sum, result) => sum + result.crowd, 0) / homeGames.length) : 0;
    const expiring = club.players.filter(player => (player.contract || 1) <= 1).length;
    const sponsorDeals = V2.sponsorsOf(career, club), sponsorTotal = sponsorDeals.reduce((sum, deal) => sum + deal.perRound, 0);
    const alerts = { patrocinio: sponsorDeals.length < Object.keys(V2.SPONSOR_SLOTS).length + 1, contratos: expiring > 0 };
    const fresh = finFresh; finFresh = false;
    const kpi = (target, kind, label, value, sub, cls = '', extra = '') => '<button type="button" class="fin-kpi' + (target === tab ? ' on' : '') + '" data-umx-press data-action="finance-tab" data-value="' + target + '" style="--k:' + finColor(kind) + '">' +
      '<span class="fin-kpi-ico">' + finIcon(kind, 18) + '</span><small>' + label + '</small>' + value + '<em class="' + cls + '">' + sub + '</em>' + extra + '</button>';
    const pctOf = (a, b) => b ? Math.round(a / b * 100) : 0;
    return (online ? '<div class="board-head og-fin-head"><h1>Finanças</h1></div>' : '') + '<div class="fin' + (fresh ? ' fin-fresh' : '') + '">' +
      '<section class="fin-hero tone-' + health.tone + '" style="--club:' + (/^#[0-9a-f]{6}$/i.test(club.color) ? club.color : '#1c7f6c') + '">' +
        '<div class="fin-balance"><small>Saldo em caixa</small>' + countMoney(club.budget, club.budget < 0 ? 'negative' : '') +
          '<span class="fin-delta ' + (delta >= 0 ? 'up' : 'down') + '">' + (delta ? (delta > 0 ? '▲ +' : '▼ ') + short(delta) + ' na última rodada' : 'Sem variação') + '</span>' + finSpark(club) + '</div>' +
        '<div class="fin-health"><span class="fin-gauge" style="--v:' + health.score + '"><svg viewBox="0 0 120 120"><circle class="track" cx="60" cy="60" r="50"/><circle class="fill" cx="60" cy="60" r="50" pathLength="100" stroke-dasharray="' + health.score + ' 100" transform="rotate(-90 60 60)"/></svg>' +
          '<b>' + health.score + '</b><small>de 100</small></span><div><small>Saúde financeira</small><strong>' + health.label + '</strong><p>' + esc(health.tip) + '</p></div></div>' +
        '<div class="fin-forecast"><small>Projeção no fim da temporada</small>' + countMoney(projection.projected, projection.projected < 0 ? 'negative' : 'positive') +
          '<div class="fin-flow"><span><i class="in"></i>Entra ' + short(projection.income) + '/rodada</span><span><i class="out"></i>Sai ' + short(projection.recurring) + '/rodada</span></div>' +
          '<div class="fin-balance-bar"><i class="in" style="flex:' + Math.max(1, projection.income) + '"></i><i class="out" style="flex:' + Math.max(1, projection.recurring) + '"></i></div>' +
          '<em>' + count(projection.rounds, 'rodada restante', 'rodadas restantes') + (health.debt ? ' · dívida ' + short(health.debt) : '') + '</em></div>' +
      '</section>' + budgetBand(club) +
      '<div class="fin-kpis">' +
        kpi('resumo', 'vendas', 'Receitas na temporada', countMoney(income, 'positive', 'short'), pctOf(income, income - costs) + '% do movimento', 'positive') +
        kpi('resumo', 'compras', 'Despesas na temporada', countMoney(costs, 'negative', 'short'), 'resultado ' + (income + costs >= 0 ? '+' : '') + short(income + costs), income + costs >= 0 ? 'positive' : 'negative') +
        kpi('contratos', 'salarios', 'Folha mensal', countMoney(monthly(V2.wagesOf(club)), '', 'short'), expiring ? count(expiring, 'contrato vencendo', 'contratos vencendo') : 'Contratos em dia', expiring ? 'negative' : '', alerts.contratos ? '<i class="alert-dot"></i>' : '') +
        kpi('estadio', 'bilheteria', 'Público médio', '<b class="fin-count">' + (avg ? avg.toLocaleString('pt-BR') : '—') + '</b>', 'ingresso ' + money(V2.ticketPrice(club)), '', avg ? bar(avg, V2.capacityOf(club)) : '') +
        kpi('patrocinio', 'patrocinio', 'Patrocínios', '<b class="fin-count">' + short(sponsorTotal) + '</b>', 'por rodada · ' + count(sponsorDeals.length, 'marca', 'marcas') + ' na camisa', alerts.patrocinio ? 'negative' : '', alerts.patrocinio ? '<i class="alert-dot"></i>' : '') +
        kpi('emprestimos', 'emprestimos', 'Dívida bancária', countMoney(health.debt, health.debt ? 'negative' : '', 'short'), 'limite ' + short(V2.loanLimit(career, club)), '') +
      '</div>' +
      '<nav class="fin-tabs" style="--n:' + Object.keys(financeTabs).length + ';--at:' + Object.keys(financeTabs).indexOf(tab) + '"><span class="fin-tab-glider"></span>' + Object.entries(financeTabs).map(([id, label]) =>
        '<button type="button" class="fin-tab' + (id === tab ? ' on' : '') + '" data-action="finance-tab" data-value="' + id + '">' + finIcon(FIN_TAB_ICONS[id], 16) + '<span>' + label + '</span>' + (alerts[id] ? '<i class="alert-dot"></i>' : '') + '</button>').join('') + '</nav>' +
      '<div class="fin-page" data-tab="' + tab + '">' + views[tab](club) + '</div></div>';
  }
  /* Verbas da temporada: duas caixas bem separadas (transferências × folha salarial) e a reunião com a diretoria. O caixa
     total continua acima; a verba é o quanto a diretoria autoriza gastar em cada coisa. */
  function budgetBand(club) {
    const view = V2.budgetView?.(career, club.id);
    if (!view) return '';
    const room = view.room;
    const wagePct = view.wage ? Math.min(100, Math.round(view.payroll / view.wage * 100)) : 0;
    return '<section class="fin-budgets" aria-label="Verbas da temporada">' +
      '<div class="fin-budget transfer" style="--k:' + finColor('compras') + '"><header><span class="fin-kpi-ico">' + finIcon('compras', 18) + '</span><div><small>' + (view.capped ? 'Verba de transferências' : 'Disponível para transferências') + '</small><b>' + money(view.capped ? view.transfer : Math.max(0, view.cash)) + '</b></div></header>' +
        (view.capped ? '<p>Teto da temporada definido pela diretoria pelo porte e pelo caixa do clube' + (view.transferStart ? ' (começou em ' + short(view.transferStart) + ')' : '') + '. Metade do valor das vendas volta para a verba.</p>'
          : '<p>Sem teto: taxas de compra, luvas, empréstimos e opções de compra podem usar todo o saldo em caixa. Vendas entram no caixa.</p>') +
        '<ul><li><span>Gasto na temporada</span><b>' + short(view.spent) + '</b></li><li><span>Recebido com vendas</span><b>' + short(view.sold) + '</b></li><li><span>Saldo das negociações</span><b class="' + (view.sold - view.spent >= 0 ? 'positive' : 'negative') + '">' + short(view.sold - view.spent) + '</b></li></ul></div>' +
      '<div class="fin-budget wage' + (room < 0 ? ' over' : '') + '" style="--k:' + finColor('salarios') + '"><header><span class="fin-kpi-ico">' + finIcon('salarios', 18) + '</span><div><small>Teto da folha salarial</small><b>' + money(monthly(view.wage)) + '<em>/mês</em></b></div></header>' +
        '<p>Soma dos salários que o elenco pode ter. Contratações e renovações que passem do teto são barradas.</p>' +
        bar(view.payroll, view.wage || 1, wagePct >= 98 ? 'low' : wagePct >= 85 ? 'mid' : 'good') + '<ul><li><span>Folha atual</span><b>' + short(monthly(view.payroll)) + '/mês</b></li><li><span>' + (room >= 0 ? 'Folga' : 'Acima do teto') + '</span><b class="' + (room >= 0 ? 'positive' : 'negative') + '">' + short(monthly(Math.abs(room))) + '/mês</b></li><li><span>Ocupado</span><b>' + wagePct + '%</b></li></ul></div>' +
      '<div class="fin-budget-board"><div><small>Diretoria</small><b>' + view.board + '<em>/100</em></b><span>' + (view.meetingsLeft ? count(view.meetingsLeft, 'reunião disponível', 'reuniões disponíveis') + ' nesta temporada' : 'Sem reuniões nesta temporada') + '</span></div>' +
        btn('Reunião com a diretoria', 'budget-board', '', 'primary') + '</div>' +
    '</section>';
  }
  // Folga da folha nas janelas de negociação (o saldo em caixa já aparece ao lado).
  function budgetFacts(club) {
    const view = V2.budgetView?.(career, club.id);
    return view ? '<li><span>Folga na folha salarial</span><b class="' + (view.room > 0 ? '' : 'negative') + '">' +
      (view.room > 0 ? words(monthly(view.room)) + ' por mês' : 'teto atingido') + '</b></li>' +
      (view.capped ? '<li><span>Verba de transferências</span><b class="' + (view.transfer > 0 ? '' : 'negative') + '">' + (view.transfer > 0 ? words(view.transfer) : 'esgotada') + '</b></li>' : '') : '';
  }
  function budgetBoardModal(club) {
    const view = V2.budgetView?.(career, club.id);
    if (!view) return '';
    const meet = !view.canMeet;
    const why = view.meetingsLeft ? 'A diretoria já recebeu você nesta rodada. Volte depois do próximo jogo.' : 'As reuniões desta temporada acabaram. O teto é redefinido na próxima.';
    return '<div class="career-event office-event budget-event"><p>Confiança da diretoria: <b>' + view.board + '/100</b>. Com confiança alta e caixa folgado, o pedido costuma sair; com o caixa apertado, a resposta é não. Cada pedido gasta um pouco da paciência da diretoria.</p>' +
      '<ul class="facts"><li><span>Teto da folha</span><b>' + money(monthly(view.wage)) + '/mês</b></li><li><span>Folha atual</span><b>' + money(monthly(view.payroll)) + '/mês</b></li>' +
        (view.capped ? '<li><span>Verba de transferências</span><b>' + money(view.transfer) + '</b></li><li><span>Caixa</span><b>' + money(view.cash) + '</b></li>' : '<li><span>Caixa (livre para transferências)</span><b>' + money(view.cash) + '</b></li>') + '</ul>' +
      '<h3>Pedir à diretoria</h3>' + (meet ? '<p class="muted">' + why + '</p>' : '<p class="muted">' + count(view.meetingsLeft, 'reunião restante', 'reuniões restantes') + ' nesta temporada (uma por rodada).</p>') +
      '<div class="office-opts">' + '<button type="button" class="office-opt"' + (meet ? ' disabled' : '') + ' data-action="budget-ask" data-value="folha"><b>Pedir um teto maior para a folha</b><small>Libera espaço para salários maiores e mais contratações.</small></button>' +
        (view.capped ? '<button type="button" class="office-opt"' + (meet ? ' disabled' : '') + ' data-action="budget-ask" data-value="transferencias"><b>Pedir mais verba para contratações</b><small>A diretoria só libera se o caixa permitir.</small></button>' : '') + '</div>' +
      '<div class="actions spaced">' + btn('Fechar', 'close-modal') + '</div></div>';
  }
  // Números do topo sobem do zero quando a tela abre ou troca de aba.
  function finAfterRender() {
    const root = document.querySelector('.fin.fin-fresh');
    if (!root || reduceMotion()) return;
    const nodes = [...root.querySelectorAll('[data-money]')];
    const start = performance.now(), span = 900;
    const tick = now => {
      if (!root.isConnected) return;
      const t = Math.min(1, (now - start) / span), e = 1 - Math.pow(1 - t, 3);
      for (const node of nodes) { const v = Math.round(Number(node.dataset.money) * e); node.textContent = node.dataset.fmt === 'short' ? short(v) : money(v); }
      if (t < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }
  // Leitura do gráfico e da rosca ao passar o mouse.
  function finHover(event) {
    const chart = event.target.closest?.('.fin-chart');
    if (chart) {
      const points = JSON.parse(chart.dataset.points || '[]');
      if (!points.length) return;
      const box = chart.getBoundingClientRect(), fx = (event.clientX - box.left) / box.width;
      const near = points.reduce((best, point) => Math.abs(point[0] - fx) < Math.abs(best[0] - fx) ? point : best, points[0]);
      const prev = points[points.indexOf(near) - 1];
      chart.style.setProperty('--x', (near[0] * 100).toFixed(2) + '%'); chart.style.setProperty('--y', (near[1] * 100).toFixed(2) + '%');
      chart.classList.add('hover');
      chart.querySelector('.fin-tip').innerHTML = '<small>Rodada ' + near[2] + '</small><b>' + money(near[3]) + '</b>' + (prev ? '<em class="' + (near[3] >= prev[3] ? 'positive' : 'negative') + '">' + (near[3] >= prev[3] ? '+' : '') + short(near[3] - prev[3]) + '</em>' : '');
      return;
    }
    const piece = event.target.closest?.('.fin-donut [data-k]');
    const donut = event.target.closest?.('.fin-donut');
    if (!donut) return;
    donut.querySelectorAll('.hl').forEach(node => node.classList.remove('hl'));
    const center = donut.querySelector('.fin-center');
    if (!piece) { donut.classList.remove('hovering'); center.innerHTML = '<small>Total</small><b>' + short(0) + '</b>'; return; }
    const kind = piece.dataset.k, seg = donut.querySelector('.seg[data-k="' + kind + '"]');
    donut.classList.add('hovering');
    donut.querySelectorAll('[data-k="' + kind + '"]').forEach(node => node.classList.add('hl'));
    if (seg) center.innerHTML = '<small>' + esc(seg.dataset.label) + '</small><b style="color:' + finColor(kind) + '">' + seg.dataset.pct + '%</b><em>' + esc(seg.dataset.amount) + '</em>';
  }
  function finLeave(event) {
    const chart = event.target.closest?.('.fin-chart');
    if (chart && !chart.contains(event.relatedTarget)) chart.classList.remove('hover');
    const donut = event.target.closest?.('.fin-donut');
    if (donut && !donut.contains(event.relatedTarget)) {
      donut.classList.remove('hovering'); donut.querySelectorAll('.hl').forEach(node => node.classList.remove('hl'));
      const total = donut.dataset.total;
      donut.querySelector('.fin-center').innerHTML = '<small>Total</small><b class="' + (total.includes('-') ? 'negative' : 'positive') + '">' + esc(total) + '</b><em></em>';
    }
  }
  function archivedLeague(entry, club) {
    const league = entry.archive?.find(item => item.rows.some(([id]) => id === club.id));
    if (!league) return '';
    const movements = (entry.movements || []).filter(([id]) => league.rows.some(([team]) => team === id));
    return '<details><summary>' + esc(league.name) + ' · classificação e movimentos</summary>' +
      tableMarkup(['Pos.', 'Clube', 'Pts', 'V', 'E', 'D', 'GP', 'GC'], league.rows.map(([id, ...stats], index) =>
        row([index + 1, esc(career.clubs[id]?.name || id), ...stats], id === club.id)), 'grid-table') +
      (movements.length ? '<ul>' + movements.map(([id, from, to]) => '<li>' + esc(career.clubs[id]?.name || id) +
        (from > to ? ' subiu para a ' : ' caiu para a ') + to + 'ª divisão</li>').join('') + '</ul>' : '') + '</details>';
  }
  // História online: a trajetória do treinador, os treinadores humanos da liga, títulos por temporada e transferências.
  function ogHistory(club) {
    const ledger = career.marketLedger.filter(entry => ledgerFilter === 'all' || entry.from === club.id || entry.to === club.id);
    const rows = V2.coachRanking(career).filter(row => row.human);
    const meIndex = Math.max(0, career.coaches.findIndex(coach => coach.clubId === club.id));
    const me = rows.find(row => row.key === 'h:' + meIndex) || rows[0];
    const st = me?.stats || { g: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0 };
    const titles = career.history.reduce((sum, entry) => sum + entry.champions.length, 0);
    const myTitles = (me?.titles || []).length;
    const hero = '<section class="og-feature og-history-hero" style="--club:' + (/^#[0-9a-f]{6}$/i.test(club.color) ? club.color : '#1c7f6c') + '"><div class="og-feature-glow" aria-hidden="true"></div>' +
      '<div class="og-history-me">' + ring(me?.pct || 0, 84) + '<div><small class="og-kicker">Sua trajetória · temporada ' + career.year + '</small><h2>' + esc(me?.name || 'Treinador') + '</h2><span class="og-dim">' + crest(club, 'tiny') + ' ' + esc(club.name) + '</span></div></div>' +
      '<div class="og-team-facts"><div><small>Jogos</small><b>' + (st.g || 0) + '</b></div><div><small>Campanha</small><b>' + (st.w || 0) + 'V ' + (st.d || 0) + 'E ' + (st.l || 0) + 'D</b></div><div><small>Gols</small><b>' + (st.gf || 0) + ':' + (st.ga || 0) + '</b></div><div><small>Títulos</small><b>' + myTitles + '</b></div></div></section>';
    const coaches = '<section class="og-panel"><h3>Treinadores da liga <small>' + rows.length + '</small></h3><ul class="og-coaches">' + rows.sort((x, y) => y.pct - x.pct || y.stats.g - x.stats.g).map(row => {
      const where = row.clubId ? career.clubs[row.clubId] : null, coach = career.coaches[Number(row.key.slice(2))];
      const since = (coach?.history || []).at(-1)?.from;
      return '<li class="' + (row === me ? 'me' : '') + '">' + (where ? crest(where, 'tiny') : '<span class="crest-free"></span>') + '<span><b>' + esc(row.name) + '</b><small>' + esc(where ? where.name : 'Sem clube') + (since ? ' · desde ' + since : '') + '</small></span>' +
        '<span class="og-coach-num"><b>' + pctText(row.pct) + '</b><small>' + (row.stats.g || 0) + ' jogos · ' + row.titles.length + ' títulos</small></span></li>';
    }).join('') + '</ul></section>';
    const awardsNow = career.complete && career.awards ? '<section class="og-panel"><h3>' + trophyIcon(18) + ' Votação ' + career.awards.year + '</h3><div class="aw-history">' + Object.entries(career.awards.leagues).map(([id, data]) =>
      '<button type="button" class="aw-row" data-action="awards-open" data-value="' + esc(id) + '"><b>' + esc(data.name) + '</b><span>Ver os melhores do campeonato</span></button>').join('') + '</div></section>' : '';
    const seasons = '<section class="og-panel"><h3>' + trophyIcon(18) + ' Títulos por temporada <small>' + titles + '</small></h3>' + (career.history.length ? career.history.slice().reverse().map(entry =>
      '<div class="og-season"><header><b>' + entry.year + '</b></header><ul>' + entry.champions.map(champion => { const hit = Object.values(career.clubs).find(x => x.name === champion.club);
        return '<li' + (hit?.id === club.id ? ' class="me"' : '') + '><small>' + esc(champion.competition) + '</small><span>' + (hit ? crest(hit, 'tiny') : '') + '<b>' + esc(champion.club) + '</b></span></li>'; }).join('') + '</ul>' +
        (entry.awards ? '<div class="aw-history">' + Object.entries(entry.awards).map(([id, data]) => '<button type="button" class="aw-row" data-action="awards-open" data-value="' + esc(entry.year + '@' + id) + '"><b>' + esc(data.name) + '</b><span>Craque: ' + esc(data.awards.craque?.nominees[0]?.name || '—') + ' · Artilheiro: ' + esc(data.awards.artilheiro?.nominees[0]?.name || '—') + '</span></button>').join('') + '</div>' : '') + '</div>').join('')
      : '<p class="og-empty-note">Os campeões ficam registrados quando a temporada fecha.</p>') + '</section>';
    const moves = '<section class="og-panel"><h3>Transferências <small>' + ledger.length + '</small><select data-input="ledger" aria-label="Filtro">' + option('mine', 'Meu clube', ledgerFilter) + option('all', 'Todas', ledgerFilter) + '</select></h3>' +
      (ledger.length ? '<ul class="og-moves">' + ledger.slice(0, 40).map(entry => { const from = career.clubs[entry.from], to = career.clubs[entry.to], mine = entry.to === club.id ? 'in' : entry.from === club.id ? 'out' : '';
        return '<li class="' + mine + '"><span class="og-move-week">S' + entry.week + '</span><span class="og-move-who"><b>' + esc(entry.name) + '</b><small>' + (from ? crest(from, 'tiny') + esc(from.name) : '—') + ' → ' + (to ? crest(to, 'tiny') + esc(to.name) : '—') + (entry.loan ? ' · empréstimo' : '') + '</small></span><b class="og-move-price">' + short(entry.price) + '</b></li>'; }).join('') + '</ul>'
        : '<p class="og-empty-note">Nenhuma transferência registrada.</p>') + '</section>';
    return '<div class="og-page og-history"><div class="board-head"><h1>História</h1></div>' + hero + '<div class="og-cols">' + '<div class="og-stack">' + awardsNow + seasons + coaches + '</div>' + moves + '</div></div>';
  }
  function history(club) {
    if (online) return ogHistory(club);
    const ledger = career.marketLedger.filter(entry => ledgerFilter === 'all' || entry.from === club.id || entry.to === club.id);
    const current = career.complete && career.awards ? '<section class="panel"><h3>' + trophyIcon(18) + ' Votação ' + career.awards.year + '</h3><div class="aw-history">' + Object.entries(career.awards.leagues).map(([id, data]) =>
      '<button type="button" class="aw-row" data-action="awards-open" data-value="' + esc(id) + '"><b>' + esc(data.name) + '</b><span>Ver os melhores do campeonato</span></button>').join('') + '</div></section>' : '';
    return '<div class="board-head"><h1>História</h1></div><div class="tables-grid"><div class="stack">' + current +
      (career.history.length ? career.history.map(entry => '<section class="panel"><h3>Campeões · ' + entry.year + '</h3>' +
        tableMarkup(['Competição', 'Clube'], entry.champions.map(champion => row([esc(champion.competition), '<b>' + esc(champion.club) + '</b>'])), 'grid-table') + archivedLeague(entry, club) +
        (entry.awards ? '<div class="aw-history"><h4>' + trophyIcon(16) + ' Melhores do campeonato</h4>' + Object.entries(entry.awards).map(([id, data]) => '<button type="button" class="aw-row" data-action="awards-open" data-value="' + esc(entry.year + '@' + id) + '">' +
          '<b>' + esc(data.name) + '</b><span>Craque: ' + esc(data.awards.craque?.nominees[0]?.name || '—') + ' · Artilheiro: ' + esc(data.awards.artilheiro?.nominees[0]?.name || '—') + ' · Técnico: ' + esc(data.awards.tecnico?.nominees[0]?.name || '—') + '</span></button>').join('') + '</div>' : '') + '</section>').join('') :
        '<section class="panel"><h3>Títulos por temporada</h3><p class="muted">Os campeões ficam registrados quando a temporada fecha.</p></section>') +
      '<section class="panel"><h3>Carreira dos treinadores</h3>' + tableMarkup(['Treinador', 'Clube', 'Período'], career.coaches.flatMap(coach => (coach.history || []).map(entry =>
        row([esc(coach.name), crest(career.clubs[entry.clubId], 'tiny') + ' ' + esc(career.clubs[entry.clubId]?.name || ''), entry.from + (entry.until ? '–' + entry.until : '–atual')]))), 'grid-table') + '</section>' +
      '</div><section class="panel"><div class="group-head"><h3>Últimas transferências</h3><select data-input="ledger" aria-label="Filtro">' + option('mine', 'Meu clube', ledgerFilter) + option('all', 'Todas', ledgerFilter) + '</select></div>' +
      (ledger.length ? tableMarkup(['Sem.', 'Jogador', 'Origem', 'Destino', 'Valor'], ledger.slice(0, 40).map(entry => row([entry.week, esc(entry.name) + (entry.loan ? ' <small>(empréstimo)</small>' : ''),
        esc(career.clubs[entry.from]?.name || ''), esc(career.clubs[entry.to]?.name || ''), short(entry.price)], entry.from === club.id || entry.to === club.id)), 'grid-table') :
        '<p class="muted">Nenhuma transferência registrada.</p>') + '</section></div>';
  }

  /* ---------- ranking: treinadores e clubes, com a história de cada clube ---------- */
  // Tudo sai do que a carreira registrou (V2.coachRanking / V2.clubRanking): jogos, resultados, gols e títulos.
  let rankTab = 'coaches', rankSort = 'pct', rankScope = 'all', rankMin = 'auto', rankLimit = 50, rankCoach = '', story = null, storyPlayed = '', rankFresh = true;
  const pctText = value => (Number(value) || 0).toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + '%';
  const RANK_SORTS = { pct: 'Aproveitamento', w: 'Vitórias', titles: 'Títulos', g: 'Jogos', sg: 'Saldo de gols' };
  const rankValue = (row, key) => key === 'titles' ? row.titles.length : key === 'sg' ? row.stats.gf - row.stats.ga : key === 'pct' ? row.pct : row.stats[key] || 0;
  function rankOrder(rows, key) {
    return rows.sort((a, b) => rankValue(b, key) - rankValue(a, key) || b.pct - a.pct || b.titles.length - a.titles.length || b.stats.g - a.stats.g || a.name.localeCompare(b.name, 'pt-BR'));
  }
  // Jogos mínimos para o aproveitamento não premiar quem jogou duas partidas.
  function rankFloor(rows) {
    if (rankMin !== 'auto') return Number(rankMin);
    const most = Math.max(0, ...rows.map(row => row.stats.g));
    return Math.min(10, Math.ceil(most * .3));
  }
  function trophyIcon(size = 18) {
    return '<svg class="trophy" width="' + size + '" height="' + size + '" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3h10v5a5 5 0 01-10 0z" fill="currentColor"/>' +
      '<path d="M7 5H4v1.5A3.5 3.5 0 007.3 10M17 5h3v1.5A3.5 3.5 0 0116.7 10" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M11 13h2v4h-2zM8 18h8v3H8z" fill="currentColor"/></svg>';
  }
  function ring(value, size = 64) {
    const r = 26, c = 2 * Math.PI * r, pct = Math.max(0, Math.min(100, value));
    return '<span class="rk-ring" style="width:' + size + 'px;height:' + size + 'px"><svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="' + r + '" class="track"/>' +
      '<circle cx="32" cy="32" r="' + r + '" class="fill" stroke-dasharray="' + (c * pct / 100).toFixed(1) + ' ' + c.toFixed(1) + '" transform="rotate(-90 32 32)"/></svg><b>' + Math.round(pct) + '<small>%</small></b></span>';
  }
  function wdl(stats) {
    const g = stats.g || 1;
    return '<span class="rk-wdl" title="' + stats.w + ' vitórias, ' + stats.d + ' empates, ' + stats.l + ' derrotas"><i class="w" style="flex:' + (stats.w / g) + '"></i><i class="d" style="flex:' + (stats.d / g) +
      '"></i><i class="l" style="flex:' + (stats.l / g) + '"></i></span>';
  }
  // Títulos agrupados: "3× Copa X (2026, 2027, 2029)".
  function titleGroups(titles) {
    const groups = new Map();
    for (const title of titles) { if (!groups.has(title.name)) groups.set(title.name, []); groups.get(title.name).push(title); }
    return [...groups].sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0], 'pt-BR'));
  }
  function titleList(titles, empty, withClub = false) {
    if (!titles.length) return '<p class="muted">' + empty + '</p>';
    return '<ul class="rk-titles">' + titleGroups(titles).map(([name, list]) => '<li>' + trophyIcon(20) + '<span><b>' + (list.length > 1 ? list.length + '× ' : '') + esc(name) + '</b><small>' +
      list.map(title => title.year + (withClub && title.club ? ' · ' + esc(title.club) : '')).join(', ') + '</small></span></li>').join('') + '</ul>';
  }
  // Filtro do ranking: país inteiro ("BRA"), uma liga ("BRA-1" = Série A) ou os convidados das copas.
  function rankInScope(club) {
    if (!club) return false;
    if (rankScope === 'guest') return Boolean(club.guest);
    if (club.guest) return false;
    return rankScope.includes('-') ? club.country + '-' + club.division === rankScope : club.country === rankScope;
  }
  function coachRows() {
    const rows = V2.coachRanking(career);
    return rankScope === 'all' ? rows : rankScope === 'human' ? rows.filter(row => row.human) : rankScope === 'free' ? rows.filter(row => !row.human && !row.clubId)
      : rows.filter(row => row.clubId && rankInScope(career.clubs[row.clubId]));
  }
  function clubRows() {
    const rows = V2.clubRanking(career).map(row => ({ ...row, name: career.clubs[row.id].name }));
    return rankScope === 'all' || rankScope === 'human' || rankScope === 'free' ? rows : rows.filter(row => rankInScope(career.clubs[row.id]));
  }
  function podium(rows, kind) {
    if (!rows.length) return '';
    const order = [rows[1], rows[0], rows[2]].filter(Boolean);
    return '<div class="rk-podium">' + order.map(row => {
      const place = rows.indexOf(row) + 1;
      const club = career.clubs[kind === 'coach' ? row.clubId : row.id];
      const face = kind === 'coach' ? coachFace(row.name, club, 'big') : crest(club, 'xl');
      const action = kind === 'coach' ? 'rank-coach' : 'club-story', value = kind === 'coach' ? row.key : row.id;
      const sub = kind === 'coach' ? (club ? esc(club.name) : row.human && row.nation ? 'Seleção ' + esc(V2.countryName(row.nation)) : 'Sem clube') : esc(V2.countryName(club.country));
      return '<button type="button" class="rk-step p' + place + '" data-umx-press data-action="' + action + '" data-value="' + esc(value) + '" style="--club:' + (club?.color || '#1c7f6c') + '">' +
        '<span class="rk-medal">' + place + 'º</span>' + face + '<b>' + esc(row.name) + '</b><small>' + sub + '</small>' +
        '<span class="rk-step-stats"><em>' + pctText(row.pct) + '</em><span>' + row.stats.w + 'V ' + row.stats.d + 'E ' + row.stats.l + 'D</span><span>' + trophyIcon(14) + ' ' + row.titles.length + '</span></span>' +
        '<span class="rk-base"></span></button>';
    }).join('') + '</div>';
  }
  function coachDetail(row) {
    if (!row) return '<aside class="panel rk-detail empty"><p class="muted">Clique em um treinador para ver números, títulos e passagens.</p></aside>';
    const club = career.clubs[row.clubId];
    const stints = V2.coachStints(career, row.key);
    const profile = row.profile && V2.coachProfile(row.profile);
    const where = club ? crest(club, 'tiny') + ' ' + esc(club.name) : row.human && row.nation ? 'Seleção ' + esc(V2.countryName(row.nation)) : row.last ? 'Sem clube · último: ' + esc(row.last) : 'Sem clube';
    return '<aside class="panel rk-detail" style="--club:' + (club?.color || '#1c7f6c') + '"><header>' + coachFace(row.name, club, 'big') + '<div><h2>' + esc(row.name) + '</h2><small>' +
      (row.human ? 'Treinador humano' : esc(row.nat ? V2.countryName(row.nat) : 'Nacionalidade não informada')) + (profile ? ' · ' + esc(profile.label) : '') + '</small><span class="rk-where">' + where + '</span></div>' + ring(row.pct, 72) + '</header>' +
      '<div class="rk-numbers"><span><b>' + row.stats.g + '</b>Jogos</span><span class="w"><b>' + row.stats.w + '</b>Vitórias</span><span class="d"><b>' + row.stats.d + '</b>Empates</span><span class="l"><b>' + row.stats.l + '</b>Derrotas</span>' +
      '<span><b>' + row.stats.gf + ':' + row.stats.ga + '</b>Gols</span><span class="t"><b>' + row.titles.length + '</b>Títulos</span></div>' + (row.stats.g ? wdl(row.stats) : '') +
      '<h3>Conquistas</h3>' + titleList(row.titles, 'Nenhum título ainda.', true) +
      '<h3>Passagens</h3>' + (stints.length ? '<ul class="rk-stints">' + stints.map(stint => {
        const at = career.clubs[stint.clubId];
        return '<li><button type="button" class="rk-stint" data-action="club-story" data-value="' + esc(stint.clubId) + '">' + crest(at, 'tiny') + '<span><b>' + esc(at.name) + '</b><small>' + stint.from +
          (stint.until ? (stint.until === stint.from ? '' : '–' + stint.until) : ' – atual') + '</small></span><em>' + stint.g + 'J · ' + stint.w + 'V ' + stint.d + 'E ' + stint.l + 'D</em><strong>' + pctText(stint.pct) + '</strong>' +
          (stint.titles ? '<i>' + trophyIcon(13) + stint.titles + '</i>' : '') + '</button></li>';
      }).join('') + '</ul>' : '<p class="muted">Ainda sem jogos registrados nesta carreira.</p>') + '</aside>';
  }
  function rankFilters(rows) {
    const countries = [...new Set(Object.values(career.clubs).filter(entry => !entry.guest).map(entry => entry.country))].map(code => [code, career.definitions[code]?.name || V2.countryName(code)])
      .sort((a, b) => a[1].localeCompare(b[1], 'pt-BR'));
    // Cada país com as ligas dele logo abaixo (rankings separados por divisão).
    const scopes = countries.flatMap(([code, name]) => [[code, name + ' · todas as ligas'], ...Object.values(career.leagues).filter(league => league.country === code)
      .sort((a, b) => a.division - b.division).map(league => [code + '-' + league.division, '\u2003' + name + ' · ' + league.name])]);
    if (Object.values(career.clubs).some(entry => entry.guest && entry.record?.g)) scopes.push(['guest', 'Convidados das copas']);
    const floor = rankFloor(rows);
    return '<div class="rk-filters"><label class="field">Ordenar por<select data-input="rank-sort">' + Object.entries(RANK_SORTS).map(([key, label]) => option(key, label, rankSort)).join('') + '</select></label>' +
      '<label class="field">Mostrar<select data-input="rank-scope">' + option('all', 'Todos', rankScope) + (rankTab === 'coaches' ? option('human', 'Treinadores humanos', rankScope) + option('free', 'Sem clube', rankScope) : '') +
      scopes.map(([code, name]) => option(code, name, rankScope)).join('') + '</select></label>' +
      (rankSort === 'pct' ? '<label class="field">Jogos mínimos<select data-input="rank-min">' + option('auto', 'Automático (' + floor + ')', rankMin) + [1, 5, 10, 20, 38, 76].map(n => option(String(n), n + '+', rankMin)).join('') + '</select></label>' : '') + '</div>';
  }
  function rankingView(club) {
    const tab = (id, label) => btn(label, 'rank-tab', id, rankTab === id ? 'small primary' : 'small');
    const played = Object.values(career.clubs).some(entry => entry.record?.g);
    const head = '<div class="board-head rk-head"><h1>' + trophyIcon(26) + ' Ranking</h1><div class="tabs">' + tab('coaches', 'Treinadores') + tab('clubs', 'Clubes') + '</div></div>';
    if (!played) return head + '<section class="panel rk-empty">' + trophyIcon(48) + '<h3>O ranking começa na primeira rodada</h3><p class="muted">Cada jogo conta para o clube e para o treinador do momento: vitórias, empates, derrotas, gols e títulos. Jogue uma rodada e volte aqui.</p></section>';
    const all = rankTab === 'coaches' ? coachRows() : clubRows();
    const floor = rankSort === 'pct' ? rankFloor(all) : 1;
    const rows = rankOrder(all.filter(row => row.stats.g >= Math.max(1, floor) || (rankSort === 'titles' && row.titles.length)), rankSort);
    const shown = rows.slice(0, rankLimit);
    const mineIds = new Set(career.coaches.map(coach => coach.clubId).filter(Boolean));
    let table;
    if (rankTab === 'coaches') {
      table = '<div class="table-wrap rk-table rk-coaches"><table class="grid-table"><thead><tr><th class="num">#</th><th>Treinador</th><th>Clube</th><th class="num">J</th><th class="num">V</th><th class="num">E</th><th class="num">D</th><th class="num">Gols</th><th>Aproveitamento</th><th class="num">' + trophyIcon(15) + '</th></tr></thead><tbody>' +
        shown.map((row, i) => {
          const at = career.clubs[row.clubId];
          return '<tr style="--i:' + i + '" class="rk-row' + (row.key === rankCoach ? ' on' : '') + (row.human ? ' human' : '') + '" data-action="rank-coach" data-value="' + esc(row.key) + '" tabindex="0"><td class="num rk-pos">' + (i + 1) + '</td><td><span class="rk-name">' + coachFace(row.name, at, 'tiny') +
            '<span><b>' + esc(row.name) + '</b><small>' + (row.human ? 'Humano' : esc(row.nat || '—')) + '</small></span></span></td><td><span class="rk-club">' + (at ? crest(at, 'tiny') + '<span>' + esc(at.name) + '</span>' : '<span class="muted">' + (row.human && row.nation ? 'Seleção' : 'Sem clube') + '</span>') + '</span></td>' +
            '<td class="num">' + row.stats.g + '</td><td class="num w">' + row.stats.w + '</td><td class="num">' + row.stats.d + '</td><td class="num l">' + row.stats.l + '</td><td class="num">' + row.stats.gf + ':' + row.stats.ga + '</td>' +
            '<td><span class="rk-pct">' + bar(row.pct) + '<b>' + pctText(row.pct) + '</b></span></td><td class="num rk-cups">' + (row.titles.length || '') + '</td></tr>';
        }).join('') + '</tbody></table></div>';
      const focus = all.find(row => row.key === rankCoach) || rows[0];
      if (focus && !rankCoach) rankCoach = focus.key;
      table = '<div class="rk-split"><div class="rk-list">' + table + more(rows) + '</div>' + coachDetail(focus) + '</div>';
    } else {
      table = '<div class="table-wrap rk-table rk-clubs"><table class="grid-table"><thead><tr><th class="num">#</th><th>Clube</th><th>Liga</th><th class="num">J</th><th class="num">V</th><th class="num">E</th><th class="num">D</th><th class="num">Gols</th><th>Aproveitamento</th><th class="num">' + trophyIcon(15) + '</th><th class="num">Técnicos</th></tr></thead><tbody>' +
        shown.map((row, i) => {
          const at = career.clubs[row.id];
          const where = at.guest ? V2.countryName(at.country) + ' (convidado)' : (career.definitions[at.country]?.name || '') + ' · ' + (leagueOf(at)?.name || '');
          return '<tr style="--i:' + i + '" class="rk-row' + (mineIds.has(row.id) ? ' human' : '') + '" data-action="club-story" data-value="' + esc(row.id) + '" tabindex="0"><td class="num rk-pos">' + (i + 1) + '</td><td><span class="rk-club">' + crest(at, 'tiny') + '<b>' + esc(at.name) + '</b></span></td>' +
            '<td><small class="muted">' + esc(where) + '</small></td><td class="num">' + row.stats.g + '</td><td class="num w">' + row.stats.w + '</td><td class="num">' + row.stats.d + '</td><td class="num l">' + row.stats.l + '</td><td class="num">' + row.stats.gf + ':' + row.stats.ga + '</td>' +
            '<td><span class="rk-pct">' + bar(row.pct) + '<b>' + pctText(row.pct) + '</b></span></td><td class="num rk-cups">' + (row.titles.length || '') + '</td><td class="num">' + row.coaches + '</td></tr>';
        }).join('') + '</tbody></table></div>' + more(rows) + '<p class="hint">Clique em um clube para ver a história: títulos, números e todos os treinadores que passaram por lá.</p>';
    }
    const games = Object.values(career.clubs).reduce((sum, entry) => sum + (entry.record?.g || 0), 0) / 2;
    const titles = Object.values(career.clubs).reduce((sum, entry) => sum + (entry.titles?.length || 0), 0);
    const fresh = rankFresh; rankFresh = false;
    return head + '<div class="rk-body' + (fresh ? ' rk-fresh' : '') + '"><div class="head-facts"><span>' + count(all.length, rankTab === 'coaches' ? 'treinador' : 'clube', rankTab === 'coaches' ? 'treinadores' : 'clubes') + '</span><span>' + count(Math.round(games), 'jogo', 'jogos') + ' disputados</span><span>' +
      count(titles, 'título', 'títulos') + ' decididos</span>' + (rankSort === 'pct' && floor > 1 ? '<span>Mínimo de ' + floor + ' jogos</span>' : '') + '</div>' +
      rankFilters(all) + podium(rows.slice(0, 3), rankTab === 'coaches' ? 'coach' : 'club') + table + '</div>';
  }
  function more(rows) {
    return rows.length > rankLimit ? '<div class="actions rk-more">' + btn('Mostrar mais (' + (rows.length - rankLimit) + ')', 'rank-more', '', 'small') + '</div>' : !rows.length ? '<p class="muted">Ninguém atende a esse filtro.</p>' : '';
  }

  // História do clube: abertura com o escudo, números que sobem, prateleira de troféus e a linha dos treinadores.
  // A abertura muda de clube para clube (4 cenários sorteados pelo nome) e respeita o modo de animação reduzida.
  const STORY_SCENES = ['refletores', 'faixas', 'aneis', 'confete'];
  // Melhores do campeonato: a votação de fim de temporada, com as barras de votos subindo e o vencedor em destaque.
  const AWARD_TITLES = { craque: ['Craque do campeonato', 'Nota média, gols, assistências e campanha do time'], artilheiro: ['Artilheiro', 'Quem mais marcou gols'],
    revelacao: ['Revelação', 'O melhor jogador de até 21 anos'], goleiro: ['Melhor goleiro', 'Nota média e campanha do time'], tecnico: ['Melhor técnico', 'Campanha acima do esperado pelo elenco'] };
  function awardsData(id) {
    if (career.awards?.leagues?.[id]) return { year: career.awards.year, data: career.awards.leagues[id] };
    const [year, league] = id.split('@');
    const entry = career.history.find(item => String(item.year) === year);
    return entry?.awards?.[league] ? { year: entry.year, data: entry.awards[league] } : null;
  }
  function awardsMarkup(id) {
    const found = awardsData(id);
    if (!found) return '';
    const { year, data } = found, played = storyPlayed === story;
    const mine = new Set(career.coaches.map(coach => coach.clubId).filter(Boolean));
    const detail = (key, n) => key === 'artilheiro' ? n.value + (n.value === 1 ? ' gol' : ' gols') + ' · ' + n.apps + ' jogos' : key === 'tecnico' ? n.place + 'º lugar' + (n.human ? ' · treinador humano' : '') :
      'nota ' + String(n.rating).replace('.', ',') + ' · ' + n.goals + 'G ' + n.assists + 'A · ' + n.apps + ' jogos';
    const card = (key, award, i) => {
      if (!award?.nominees?.length) return '';
      const [title, hint] = AWARD_TITLES[key];
      const top = award.nominees[0].votes === null ? Math.max(...award.nominees.map(n => n.value)) : 100;
      return '<article class="aw-card" style="--d:' + i + '"><header><span class="aw-trophy">' + trophyIcon(26) + '</span><div><h2>' + title + '</h2><small>' + hint + '</small></div></header><ol>' +
        award.nominees.map((n, j) => {
          const club = career.clubs[n.clubId];
          const share = n.votes === null ? n.value / Math.max(1, top) * 100 : n.votes;
          const label = n.votes === null ? n.value : String(n.votes).replace('.', ',');
          return '<li class="' + (j === 0 ? 'win' : '') + (mine.has(n.clubId) ? ' mine' : '') + '">' + (key === 'tecnico' ? coachFace(n.name, club, 'tiny') : crest(club || { name: n.club }, 'tiny')) +
            '<span class="aw-who"><b>' + esc(n.name) + '</b><small>' + esc(n.club) + ' · ' + esc(detail(key, n)) + '</small></span>' +
            '<span class="aw-bar"><i data-bar="' + share.toFixed(1) + '" style="width:' + (played ? share.toFixed(1) : 0) + '%"></i></span>' +
            '<em><span data-count="' + (n.votes === null ? n.value : Math.round(n.votes)) + '" data-suffix="' + (n.votes === null ? '' : '%') + '">' + (played ? label + (n.votes === null ? '' : '%') : '0') + '</span></em></li>';
        }).join('') + '</ol></article>';
    };
    const team = data.awards.selecao || [];
    const lines = ['ATA', 'MEI', 'DEF', 'GOL'].map(sector => '<div class="aw-line">' + team.filter(p => p.sector === sector).map(p =>
      '<span class="aw-player' + (mine.has(p.clubId) ? ' mine' : '') + '">' + shirt(sector === 'GOL' ? { color: '#2e3238' } : career.clubs[p.clubId] || {}) + '<b>' + esc(p.name) + '</b><small>' + esc(p.club) + '</small></span>').join('') + '</div>').join('');
    const others = Object.keys(career.awards?.leagues || {}).filter(key => key !== id);
    return '<div class="story awards-story scene-refletores' + (played ? ' played' : '') + '" role="dialog" aria-modal="true" aria-label="Melhores do campeonato" style="--club:#1c7f6c">' +
      '<div class="st-bg"><span class="st-light a"></span><span class="st-light b"></span><span class="st-rings"><i></i><i></i><i></i></span></div>' +
      '<header class="st-top"><span class="st-tag">Votação · ' + year + '</span><div class="actions">' + (played ? '' : btn('Pular', 'story-skip', '', 'small')) +
      '<button type="button" class="st-close" data-action="story-close" aria-label="Fechar">' + icon('close', 22) + '</button></div></header>' +
      '<div class="st-scroll"><section class="st-hero aw-hero">' + trophyIcon(64) + '<h1>Melhores do campeonato</h1><p>' + esc(data.name) + ' · ' + year + (data.champion ? ' · campeão: ' + esc(data.champion) : '') + '</p>' +
      (others.length ? '<div class="aw-switch">' + others.map(key => btn(career.awards.leagues[key].name, 'awards-open', key, 'small')).join('') + '</div>' : '') + '</section>' +
      '<section class="aw-grid">' + ['craque', 'artilheiro', 'revelacao', 'goleiro', 'tecnico'].map((key, i) => card(key, data.awards[key], i)).join('') + '</section>' +
      (team.length ? '<section class="st-block"><h2>' + icon('lineup', 20) + ' Seleção do campeonato</h2><div class="aw-pitch">' + lines + '</div></section>' : '') + '</div></div>';
  }
  // História do treinador: mesma abertura da do clube, com o aproveitamento e os números subindo do zero,
  // a sala de troféus e a linha das passagens por clube.
  function coachStoryMarkup(key) {
    const rows = V2.coachRanking(career), row = rows.find(entry => entry.key === key);
    if (!row) return '';
    const club = career.clubs[row.clubId];
    const record = row.stats, titles = row.titles || [];
    const stints = V2.coachStints(career, key);
    const profile = row.profile && V2.coachProfile(row.profile);
    const scene = STORY_SCENES[V2.hash(key + '|cena') % STORY_SCENES.length];
    const color = /^#[0-9a-f]{6}$/i.test(club?.color || '') ? club.color : '#1c7f6c';
    const played = storyPlayed === story;
    const pct = Math.round(Number(row.pct) || 0);
    const ranked = rows.filter(entry => entry.stats.g >= Math.min(10, Math.ceil(Math.max(0, ...rows.map(r => r.stats.g)) * .3)) || entry.key === key)
      .sort((a, b) => b.pct - a.pct || b.titles.length - a.titles.length || b.stats.g - a.stats.g);
    const rank = ranked.findIndex(entry => entry.key === key) + 1;
    const where = club ? club.name + (club.guest ? '' : ' · ' + (career.definitions[club.country]?.name || '') + ' · ' + (leagueOf(club)?.name || '')) :
      row.human && row.nation ? 'Seleção ' + V2.countryName(row.nation) : row.last ? 'Sem clube · último: ' + row.last : 'Sem clube';
    const num = (value, label, cls = '', suffix = '') => '<span class="st-num ' + cls + '"><b data-count="' + value + '" data-suffix="' + suffix + '">' + (played ? value + suffix : '0' + suffix) + '</b><small>' + label + '</small></span>';
    const particles = scene === 'confete' ? '<span class="st-confetti">' + Array.from({ length: 28 }, (_, i) => '<i style="--i:' + i + ';--x:' + (V2.hash(key + i) % 100) + '%"></i>').join('') + '</span>' : '';
    const r = 54, c = 2 * Math.PI * r;
    const gauge = '<span class="st-gauge" style="--pct:' + pct + '"><svg viewBox="0 0 128 128" aria-hidden="true"><circle cx="64" cy="64" r="' + r + '" class="track"/><circle cx="64" cy="64" r="' + r + '" class="fill" stroke-dasharray="' +
      (played ? (c * pct / 100).toFixed(1) : '0') + ' ' + c.toFixed(1) + '" data-arc="' + (c * pct / 100).toFixed(1) + '" transform="rotate(-90 64 64)"/></svg><b data-count="' + pct + '" data-suffix="%">' + (played ? pct + '%' : '0%') + '</b><small>aproveitamento</small></span>';
    return '<div class="story coach-story scene-' + scene + (played ? ' played' : '') + '" role="dialog" aria-modal="true" aria-label="Carreira de ' + esc(row.name) + '" style="--club:' + color + '">' +
      '<div class="st-bg"><span class="st-light a"></span><span class="st-light b"></span><span class="st-stripes"></span><span class="st-rings"><i></i><i></i><i></i></span>' + particles + '</div>' +
      '<header class="st-top"><span class="st-tag">Carreira do treinador</span><div class="actions">' + (played ? '' : btn('Pular', 'story-skip', '', 'small')) + '<button type="button" class="st-close" data-action="story-close" aria-label="Fechar">' + icon('close', 22) + '</button></div></header>' +
      '<div class="st-scroll"><section class="st-hero st-coach">' + coachFace(row.name, club, 'big st-crest') + gauge + '<h1>' + esc(row.name) + '</h1><p>' +
      esc((row.human ? 'Treinador humano' : row.nat ? V2.countryName(row.nat) : 'Treinador') + (profile ? ' · ' + profile.label : '') + ' · ' + where) + (rank ? ' · ' + rank + 'º no ranking de treinadores' : '') + '</p></section>' +
      '<section class="st-stats">' + num(record.g, 'Jogos') + num(record.w, 'Vitórias', 'w') + num(record.d, 'Empates', 'd') + num(record.l, 'Derrotas', 'l') + num(record.gf, 'Gols marcados') + num(record.ga, 'Gols sofridos') +
      num(stints.length, stints.length === 1 ? 'Clube' : 'Clubes') + num(titles.length, titles.length === 1 ? 'Título' : 'Títulos', 't') + '</section>' +
      (record.g ? '<section class="st-block st-wdl"><h2>Vitórias, empates e derrotas</h2>' + wdl(record) + '</section>' : '') +
      '<section class="st-block"><h2>' + trophyIcon(22) + ' Sala de troféus</h2>' + (titles.length ? '<div class="st-shelf">' + [...titles].reverse().map((title, i) =>
        '<div class="st-cup" style="--d:' + i + '">' + trophyIcon(40) + '<b>' + esc(title.name) + '</b><small>' + title.year + (title.club ? ' · ' + esc(title.club) : '') + '</small></div>').join('') + '</div>' :
        '<p class="st-none">Nenhum título nesta carreira ainda.</p>') + '</section>' +
      '<section class="st-block"><h2>' + icon('lineup', 20) + ' Passagens</h2>' + (stints.length ? '<ol class="st-line">' + stints.map((stint, i) => {
        const at = career.clubs[stint.clubId];
        return '<li style="--d:' + i + '">' + crest(at, 'big') + '<div><b>' + esc(at.name) + '</b><small>' + stint.from + (stint.until ? (stint.until === stint.from ? '' : '–' + stint.until) : ' – atual') + '</small>' +
          '<span class="st-row"><em>' + stint.g + ' jogos</em><em class="w">' + stint.w + 'V</em><em class="d">' + stint.d + 'E</em><em class="l">' + stint.l + 'D</em><em>' + stint.gf + ':' + stint.ga + '</em></span>' +
          (stint.g ? wdl(stint) : '') + '</div><strong>' + pctText(stint.pct) + (stint.titles ? '<span>' + trophyIcon(14) + ' ' + stint.titles + '</span>' : '') + '</strong></li>';
      }).join('') + '</ol>' : '<p class="st-none">Ainda sem jogos registrados nesta carreira.</p>') + '</section></div></div>';
  }
  function storyMarkup() {
    if (typeof story === 'string' && story.startsWith('coach:')) return coachStoryMarkup(story.slice(6));
    if (typeof story === 'string' && story.startsWith('awards:')) return awardsMarkup(story.slice(7));
    if (!story || !career?.clubs[story]) return '';
    const club = career.clubs[story];
    const record = club.record || { g: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0 };
    const titles = club.titles || [];
    const log = [...(club.coachLog || [])].reverse();
    const scene = STORY_SCENES[V2.hash(club.id + '|cena') % STORY_SCENES.length];
    const color = /^#[0-9a-f]{6}$/i.test(club.color) ? club.color : '#1c7f6c';
    const played = storyPlayed === story;
    const pct = Math.round(Number(V2.efficiency(record)) || 0);
    const rank = V2.clubRanking(career).sort((a, b) => b.titles.length - a.titles.length || b.pct - a.pct).findIndex(row => row.id === club.id) + 1;
    const where = club.guest ? V2.countryName(club.country) + ' · convidado das copas' : (career.definitions[club.country]?.name || '') + ' · ' + (leagueOf(club)?.name || '');
    const num = (value, label, cls = '', suffix = '') => '<span class="st-num ' + cls + '"><b data-count="' + value + '" data-suffix="' + suffix + '">' + (played ? value + suffix : '0' + suffix) + '</b><small>' + label + '</small></span>';
    const particles = scene === 'confete' ? '<span class="st-confetti">' + Array.from({ length: 28 }, (_, i) => '<i style="--i:' + i + ';--x:' + (V2.hash(club.id + i) % 100) + '%"></i>').join('') + '</span>' : '';
    return '<div class="story scene-' + scene + (played ? ' played' : '') + '" role="dialog" aria-modal="true" aria-label="História do ' + esc(club.name) + '" style="--club:' + color + '">' +
      '<div class="st-bg"><span class="st-light a"></span><span class="st-light b"></span><span class="st-stripes"></span><span class="st-rings"><i></i><i></i><i></i></span>' + particles + '</div>' +
      '<header class="st-top"><span class="st-tag">História do clube</span><div class="actions">' + (played ? '' : btn('Pular', 'story-skip', '', 'small')) + '<button type="button" class="st-close" data-action="story-close" aria-label="Fechar">' + icon('close', 22) + '</button></div></header>' +
      '<div class="st-scroll"><section class="st-hero">' + crest(club, 'xl st-crest') + '<div class="st-shirt">' + shirt(club) + '</div><h1>' + esc(club.name) + '</h1><p>' + esc(where) + (rank ? ' · ' + rank + 'º no ranking de clubes' : '') + '</p></section>' +
      '<section class="st-stats">' + num(record.g, 'Jogos') + num(record.w, 'Vitórias', 'w') + num(record.d, 'Empates', 'd') + num(record.l, 'Derrotas', 'l') + num(record.gf, 'Gols marcados') + num(record.ga, 'Gols sofridos') +
      num(pct, 'Aproveitamento', 'p', '%') + num(titles.length, titles.length === 1 ? 'Título' : 'Títulos', 't') + '</section>' +
      '<section class="st-block"><h2>' + trophyIcon(22) + ' Sala de troféus</h2>' + (titles.length ? '<div class="st-shelf">' + [...titles].reverse().map((title, i) =>
        '<div class="st-cup" style="--d:' + i + '">' + trophyIcon(40) + '<b>' + esc(title.name) + '</b><small>' + title.year + (title.coach ? ' · ' + esc(title.coach) : '') + '</small></div>').join('') + '</div>' :
        '<p class="st-none">Nenhum título nesta carreira ainda. A primeira taça fica aqui.</p>') + '</section>' +
      '<section class="st-block"><h2>' + icon('lineup', 20) + ' Treinadores que passaram</h2>' + (log.length ? '<ol class="st-line">' + log.map((stint, i) =>
        '<li style="--d:' + i + '">' + coachFace(stint.name, club, 'big') + '<div><b>' + esc(stint.name) + (stint.human ? ' <span class="chip on">Humano</span>' : '') + '</b><small>' + stint.from + (stint.until ? (stint.until === stint.from ? '' : '–' + stint.until) : ' – atual') +
        (stint.nat ? ' · ' + esc(V2.countryName(stint.nat)) : '') + '</small><span class="st-row"><em>' + stint.g + ' jogos</em><em class="w">' + stint.w + 'V</em><em class="d">' + stint.d + 'E</em><em class="l">' + stint.l + 'D</em><em>' + stint.gf + ':' + stint.ga + '</em></span>' +
        (stint.g ? wdl(stint) : '') + '</div><strong>' + pctText(V2.efficiency(stint)) + (stint.titles ? '<span>' + trophyIcon(14) + ' ' + stint.titles + '</span>' : '') + '</strong></li>').join('') + '</ol>' :
        '<p class="st-none">Sem jogos registrados ainda.</p>') + '</section></div></div>';
  }
  // Números sobem do zero na primeira vez que a história abre.
  function storyAfterRender() {
    const node = document.querySelector('.story');
    if (!node || node.classList.contains('played')) return;
    const done = () => { storyPlayed = story; node.classList.add('played'); node.querySelector('[data-action="story-skip"]')?.remove(); };
    if (reduceMotion()) {
      node.querySelectorAll('[data-count]').forEach(el => { el.textContent = el.dataset.count + el.dataset.suffix; });
      node.querySelectorAll('[data-arc]').forEach(el => el.setAttribute('stroke-dasharray', el.dataset.arc + ' 999'));
      node.querySelectorAll('[data-bar]').forEach(el => { el.style.width = el.dataset.bar + '%'; });
      done(); return;
    }
    const start = performance.now() + 900, span = 1400;
    const counters = [...node.querySelectorAll('[data-count]')];
    const arcs = [...node.querySelectorAll('[data-arc]')], bars = [...node.querySelectorAll('[data-bar]')];
    const tick = now => {
      if (!node.isConnected) return;
      const t = Math.max(0, Math.min(1, (now - start) / span)), e = 1 - Math.pow(1 - t, 3);
      for (const el of counters) el.textContent = Math.round(Number(el.dataset.count) * e) + el.dataset.suffix;
      for (const el of arcs) el.setAttribute('stroke-dasharray', (Number(el.dataset.arc) * e).toFixed(1) + ' 999');
      for (const el of bars) el.style.width = (Number(el.dataset.bar) * e).toFixed(1) + '%';
      if (t < 1) requestAnimationFrame(tick); else done();
    };
    requestAnimationFrame(tick);
  }

  /* ---------- base, empréstimos e carreira do treinador ---------- */
  let baseTab = 'juniores';
  const pct = value => Math.round(value * 100) + '%';
  function baseView(club) {
    const peneira = career.peneira?.[club.id];
    const left = peneira ? Math.max(0, V2.PENEIRA_PICKS - peneira.picks) : 0;
    const out = V2.loanedOut(career, club.id), inn = club.players.filter(player => player.loan);
    const tabs = { juniores: 'Juniores', peneira: 'Peneira', emprestimos: 'Empréstimos' };
    const tab = tabs[baseTab] ? baseTab : 'juniores';
    const dot = { peneira: left > 0 && peneira?.prospects.length };
    let body;
    if (tab === 'juniores') {
      const levels = Object.keys(V2.ACADEMY_COST).map(level => [level, V2.academyCost(club, Number(level))]).map(([level, cost]) => '<button type="button" class="level' + (Number(level) === club.academy ? ' on' : '') +
        '" data-action="set-academy" data-value="' + level + '"><b>' + '●'.repeat(Number(level)) + '<i>' + '●'.repeat(5 - Number(level)) + '</i></b><small>' + short(cost) + (online ? '<span class="og-wide">/rodada</span>' : '<span class="lv-per">/rodada</span>') + '</small></button>').join('');
      const rows = [...club.youth].sort((a, b) => b.skill - a.skill).map(player => '<tr><td><span class="pos-tag pos-' + player.position + '">' + player.position + '</span></td><td class="name">' + esc(player.name) +
        (player.age >= 18 ? ' <span class="chip warn">Última temporada</span>' : '') + '</td><td class="num">' + player.age + '</td><td class="num"><b>' + F(player.skill) + '</b></td><td class="num evo">' +
        (player.skill > (player.start ?? player.skill) ? '+' + (player.skill - player.start) : '—') + '</td><td>' + starRow(V2.potentialStars(player.scouted ?? player.ceiling)) + '</td><td class="row-actions">' +
        btn('Promover', 'promote-youth', player.id, 'small primary', player.age < 16) + btn('Dispensar', 'release-youth', player.id, 'small') + '</td></tr>').join('');
      body = '<section class="panel academy"><div class="group-head"><h3>Investimento na base</h3><div class="levels">' + levels + '</div></div>' +
        '<p class="hint">Mais investimento traz garotos melhores na peneira, um olheiro mais preciso e evolução mais rápida. Juniores sobem a partir dos 16 anos e, aos 19, precisam ser promovidos ou saem.</p></section>' +
        '<section class="panel fill"><div class="group-head"><h3>Juniores · ' + club.youth.length + ' de ' + V2.YOUTH_LIMIT + '</h3></div>' + (rows ? '<div class="table-wrap"><table class="grid-table compact youth-table"><thead><tr><th>Pos</th><th>Nome</th>' +
        '<th class="num">Idade</th><th class="num">Força</th><th class="num">Evolução</th><th>Potencial</th><th></th></tr></thead><tbody>' + rows + '</tbody></table></div>' :
        '<p class="empty">Nenhum júnior na base agora. Contrate garotos na peneira.</p>') + '</section>';
    } else if (tab === 'peneira') {
      const cards = (peneira?.prospects || []).map(player => '<article class="prospect"><div class="prospect-shirt">' + shirt(club, player.position) + '</div><b>' + esc(player.name) + '</b><small>' +
        posName[player.position] + ' · ' + player.age + ' anos</small><div class="prospect-stats"><span><small>Força</small><b>' + F(player.skill) + '</b></span><span><small>Potencial</small>' +
        starRow(V2.potentialStars(player.scouted)) + '</span></div>' + btn('Contratar · ' + short(V2.PROSPECT_COST * club.academy), 'sign-prospect', player.id, 'small primary', left <= 0 || club.youth.length >= V2.YOUTH_LIMIT) + '</article>').join('');
      body = '<section class="panel fill"><div class="group-head"><h3>Peneira ' + career.year + '</h3><span class="chip' + (left ? ' on' : '') + '">' + left + ' de ' + V2.PENEIRA_PICKS + ' escolhas restantes</span></div>' +
        (cards ? '<p class="hint">O olheiro estima o potencial de cada garoto. A estimativa melhora com o investimento na base.</p><div class="prospects">' + cards + '</div>' :
          '<p class="empty">Nenhum garoto disponível. A próxima peneira abre na nova temporada.</p>') + '</section>';
    } else {
      const outRows = out.map(({ player, club: holder }) => row([esc(player.name), F(player.skill), crest(holder, 'tiny') + ' ' + esc(holder.name), pct(player.loan.share), money(monthly(player.salary * (1 - player.loan.share)))]));
      const inRows = inn.map(player => row([esc(player.name), F(player.skill), crest(career.clubs[player.loan.from], 'tiny') + ' ' + esc(career.clubs[player.loan.from].name), money(monthly(player.salary * player.loan.share)), player.loan.option ?
        btn('Comprar · ' + short(player.loan.option), 'exercise-option', player.id, 'small', !V2.marketWindow(career, club)) : '—']));
      body = '<div class="tables-grid"><section class="panel"><h3>Cedidos</h3>' + (outRows.length ? tableMarkup(['Jogador', 'Força', 'Clube', 'Eles pagam', 'Você paga/mês'], outRows, 'grid-table compact') : '<p class="muted">Nenhum jogador cedido.</p>') + '</section>' +
        '<section class="panel"><h3>Recebidos</h3>' + (inRows.length ? tableMarkup(['Jogador', 'Força', 'Dono', 'Você paga/mês', 'Opção'], inRows, 'grid-table compact') : '<p class="muted">Nenhum jogador recebido.</p>') + '</section></div>' +
        '<p class="hint">Para emprestar, abra a ficha de um jogador seu e clique em <b>Emprestar</b>. Para pedir um jogador, abra a ficha dele em <b>Times</b> e clique em <b>Pedir emprestado</b>. Os empréstimos valem até o fim da temporada; clubes da IA não cedem titulares.</p>';
    }
    if (online) {
      const ready = club.youth.filter(player => player.age >= 16).length, best = club.youth.reduce((m, player) => Math.max(m, player.skill), 0);
      const chips = Object.entries(tabs).map(([id, label]) => '<button type="button" role="tab" class="og-chip' + (id === tab ? ' on' : '') + '" aria-selected="' + (id === tab) + '" data-action="base-tab" data-value="' + id + '">' + label +
        (id === 'juniores' ? ' <small>' + club.youth.length + '</small>' : id === 'peneira' && dot.peneira ? ' <small class="hot">' + left + '</small>' : id === 'emprestimos' ? ' <small>' + (out.length + inn.length) + '</small>' : '') + '</button>').join('');
      return '<div class="og-page og-base"><div class="board-head"><h1>Base</h1></div>' +
        '<div class="og-kpis"><div><small>Juniores</small><b>' + club.youth.length + '<em>/' + V2.YOUTH_LIMIT + '</em></b><i class="og-meter"><i style="width:' + Math.round(club.youth.length / V2.YOUTH_LIMIT * 100) + '%"></i></i></div>' +
        '<div><small>Prontos para subir</small><b>' + ready + '</b></div><div><small>Melhor força</small><b>' + (best ? F(best) : '—') + '</b></div>' +
        '<div><small>Investimento</small><b>' + '●'.repeat(club.academy) + '<em>' + '●'.repeat(5 - club.academy) + '</em></b></div></div>' +
        '<div class="og-chips" role="tablist" aria-label="Base">' + chips + '</div>' + body + '</div>';
    }
    return '<div class="board-head"><h1>Base</h1><nav class="subtabs">' + Object.entries(tabs).map(([id, label]) => '<button type="button" class="subtab' + (id === tab ? ' on' : '') +
      '" data-action="base-tab" data-value="' + id + '">' + label + (dot[id] ? '<i class="alert-dot"></i>' : '') + '</button>').join('') + '</nav></div>' + body;
  }
  // Janelas da carreira, na vez do treinador: demissão, ultimato, propostas de emprego, aposentadoria e peneira.
  // Com a temporada encerrada, as propostas de fim de temporada aparecem para todos os treinadores.
  const lockedModals = new Set(['retire', 'online-wait']);
  function careerEvent() {
    if (modal || live || route !== 'career' || career.negotiation || onlineRoundLive()) return;
    // Fim de temporada: a votação dos melhores do campeonato abre uma vez, na liga do primeiro treinador.
    if (career.complete && career.awards && career.awardsSeen !== career.awards.year && !story) {
      career.awardsSeen = career.awards.year;
      const leagues = Object.keys(career.awards.leagues);
      const own = career.coaches.map(coach => career.clubs[coach.clubId]).filter(Boolean).map(club => club.country + '-' + club.division).find(id => leagues.includes(id));
      if (own || leagues[0]) { story = 'awards:' + (own || leagues[0]); storyPlayed = ''; remember(true).catch(() => {}); return; }
    }
    const order = career.complete ? career.coaches.map((coach, index) => index) : [career.activeCoach];
    for (const index of order) {
      const fired = (career.alerts || []).find(entry => entry.coach === index && entry.type === 'demissao');
      if (fired) { career.alerts = career.alerts.filter(entry => entry.coach !== index); modal = { type: 'fired', coach: index, text: fired.text }; return; }
      const fresh = V2.jobsOf(career, index).filter(offer => !offer.seen);
      if (fresh.length) {
        fresh.forEach(offer => { offer.seen = true; onlineSeen('job', index + ':' + offerKey(offer)); });
        const free = !career.coaches[index].clubId && !career.complete;
        modal = fresh.length > 1 && !free ? { type: 'jobs', coach: index, focus: offerKey(fresh[0]), title: fresh[0].nation ? 'Convites de seleções' : fresh[0].kind === 'fim' ? 'Propostas de fim de temporada' : 'Novas propostas' } :
          { type: 'job', id: fresh[0].id };
        return;
      }
    }
    const index = career.activeCoach, coach = career.coaches[index];
    const alert = (career.alerts || []).find(entry => entry.coach === index && entry.type === 'ultimato');
    if (alert) { career.alerts = career.alerts.filter(entry => entry !== alert); modal = { type: 'alert', title: 'Ultimato da diretoria', text: alert.text }; return; }
    if (!coach.clubId) return;
    // Entrevista coletiva ou reunião com a diretoria (uma por vez; abre uma vez, depois fica no painel do clube).
    const office = V2.officeView(career, index);
    if (office?.pending && !office.pending.seen && !career.complete) { office.pending.seen = true; onlineSeen('office', office.pending.id); modal = { type: 'office', coach: index, id: office.pending.id }; return; }
    const talk = (career.retireTalks || []).find(entry => entry.clubId === coach.clubId && !entry.done);
    if (talk) { modal = { type: 'retire', id: talk.id }; return; }
    const peneira = career.peneira?.[coach.clubId];
    if (peneira && !peneira.seen && peneira.prospects.length && !career.complete) {
      peneira.seen = true; onlineSeen('peneira', coach.clubId + ':' + career.year);
      modal = { type: 'alert', title: 'Peneira da base', text: peneira.prospects.length + ' garotos fizeram teste no ' + career.clubs[coach.clubId].name + '. Escolha até ' + V2.PENEIRA_PICKS + ' em Base › Peneira.', go: 'base' };
    }
  }
  /* ---------- mercado de treinadores ---------- */
  const tierLabel = { maior: 'Clube maior', parecido: 'Do seu nível', menor: 'Clube menor' };
  // Proposta de clube ou convite de seleção (o id 'sel:XXX' é a seleção).
  const offerKey = offer => offer.nation ? 'sel:' + offer.nation : offer.clubId;
  function jobDeadline(offer) {
    const left = V2.jobDaysLeft(career, offer);
    if (left === null) return 'Vale até a 2ª rodada de ' + (career.year + 1);
    if (offer.nation) return left <= 1 ? 'Responda até a estreia na Copa' : left + ' rodadas até a Copa do Mundo';
    return left <= 1 ? 'Última rodada para responder' : left + ' rodadas para responder';
  }
  function jobCard(offer, focus) {
    if (offer.nation) {
      const nation = teamOf(offerKey(offer));
      const rank = V2.nationRatings(career).findIndex(item => item.code === offer.nation) + 1;
      return '<article class="job-offer nation' + (focus ? ' focus' : '') + '"><button type="button" class="job-main" data-action="job-focus" data-value="' + offer.coach + '|' + offerKey(offer) + '">' + crest(nation, 'xl') +
        '<span class="job-text"><b>Seleção ' + esc(nation.name) + '</b><small>' + esc(career.cups.WC?.name || 'Copa do Mundo') + (rank ? ' · ' + rank + 'ª força do mundo' : '') + '</small>' +
        '<span class="job-chips"><span class="chip on">Seleção</span><span class="chip">Acumula com o clube</span></span><small class="job-reason">' + esc(offer.reason) + '</small></span>' +
        '<span class="job-facts"><span><small>Força</small><b>' + F(nation.strength) + '</b></span><span><small>Convocados</small><b>' + nation.callup.length + '</b></span></span></button>' +
        '<div class="job-foot"><small class="job-deadline">' + icon('agenda', 13) + ' ' + jobDeadline(offer) + '</small><span class="actions">' + btn('Recusar', 'job-decline', offer.id, 'small') +
        btn('Aceitar', 'job-accept', offer.id, 'small primary') + '</span></div></article>';
    }
    const team = career.clubs[offer.clubId], league = leagueOf(team), place = standing(team);
    const chips = '<span class="chip tier-' + offer.tier + '">' + tierLabel[offer.tier] + '</span>' +
      (offer.move ? '<span class="chip ' + (offer.move === 'sobe' ? 'on' : 'warn') + '">' + (offer.move === 'sobe' ? 'Subiu' : 'Rebaixado') + '</span>' : '');
    return '<article class="job-offer' + (focus ? ' focus' : '') + '"><button type="button" class="job-main" data-action="job-focus" data-value="' + offer.coach + '|' + offer.clubId + '">' + crest(team, 'xl') +
      '<span class="job-text"><b>' + esc(team.name) + '</b><small>' + esc(career.definitions[team.country].name) + ' · ' + esc(league?.name || '') + (place.rank ? ' · ' + place.rank + 'º' : '') + '</small>' +
      '<span class="job-chips">' + chips + '</span><small class="job-reason">' + esc(offer.reason) + '</small></span>' +
      '<span class="job-facts"><span><small>Força</small><b>' + Math.round(V2.clubRating(team)) + '</b></span><span><small>Para gastar</small><b>' + short(Math.max(0, team.budget)) + '</b></span></span></button>' +
      '<div class="job-foot"><small class="job-deadline">' + icon('agenda', 13) + ' ' + jobDeadline(offer) + '</small><span class="actions">' + btn('Recusar', 'job-decline', offer.id, 'small') +
      btn('Aceitar', 'job-accept', offer.id, 'small primary') + '</span></div></article>';
  }
  // Elenco do clube que fez a proposta: força, dinheiro e os jogadores.
  function jobSquad(team) {
    if (!team) return '<section class="panel job-squad"><p class="muted">Escolha uma proposta para ver o elenco.</p></section>';
    if (team.nation) {
      const players = [...team.players].sort((a, b) => baseRank(a) - baseRank(b) || b.skill - a.skill);
      return '<section class="panel job-squad"><div class="job-squad-head">' + crest(team, 'xl') + '<div><h3>Seleção ' + esc(team.name) + '</h3><small>Convocação atual · ' + players.length + ' jogadores</small></div></div>' +
        '<div class="table-wrap job-table"><table class="grid-table compact"><thead><tr><th>P</th><th>Jogador</th><th>Clube</th><th class="num">Idade</th><th class="num">Força</th></tr></thead><tbody>' +
        players.map(player => '<tr><td><span class="pos-tag pos-' + player.position + '">' + baseCode(player) + '</span></td><td>' + esc(player.name) + '</td><td>' + esc(V2.playerClub(career, player.id)?.name || '') +
          '</td><td class="num">' + player.age + '</td><td class="num"><b>' + F(player.skill) + '</b></td></tr>').join('') + '</tbody></table></div></section>';
    }
    const players = [...team.players].sort((a, b) => baseRank(a) - baseRank(b) || b.skill - a.skill);
    const eleven = V2.lineUp(team).map(player => player.id);
    const place = standing(team);
    return '<section class="panel job-squad"><div class="job-squad-head">' + crest(team, 'xl') + '<div><h3>' + esc(team.name) + '</h3><small>' + esc(leagueOf(team)?.name || '') + ' · ' +
      esc(career.definitions[team.country].name) + (place.rank ? ' · ' + place.rank + 'º de ' + place.size : '') + '</small>' + starRow(clubStars(team)) + '</div></div>' +
      '<ul class="facts job-money"><li><span>Força do time</span><b>' + Math.round(V2.clubRating(team)) + '</b></li><li><span>Saldo para gastar</span><b>' + money(team.budget) + '</b></li>' +
      '<li><span>Folha mensal</span><b>' + money(monthly(V2.wagesOf(team))) + '</b></li><li><span>Estádio</span><b>' + V2.capacityOf(team).toLocaleString('pt-BR') + ' lugares</b></li></ul>' +
      '<div class="table-wrap job-table"><table class="grid-table compact"><thead><tr><th>P</th><th>Jogador</th><th class="num">Idade</th><th class="num">Força</th><th>Contrato</th></tr></thead><tbody>' +
      players.map(player => '<tr' + (eleven.includes(player.id) ? ' class="starter"' : '') + '><td><span class="pos-tag pos-' + player.position + '">' + baseCode(player) + '</span></td><td>' + esc(player.name) +
        '</td><td class="num">' + player.age + '</td><td class="num"><b>' + F(player.skill) + '</b></td><td>' + V2.contractEnd(career, player) + '</td></tr>').join('') + '</tbody></table></div></section>';
  }
  function jobBoard(index, focusId) {
    const offers = V2.jobsOf(career, index);
    const focus = offers.find(offer => offerKey(offer) === focusId) || offers[0];
    if (!offers.length) return '<section class="panel job-empty"><h3>Nenhuma proposta no momento</h3><p class="muted">Siga simulando as rodadas: os clubes procuram treinador de tempos em tempos, e no fim da temporada todos recebem propostas.</p></section>';
    return '<div class="job-board"><div class="job-offers">' + offers.map(offer => jobCard(offer, offer === focus)).join('') + '</div>' + jobSquad(focus && teamOf(offerKey(focus))) + '</div>';
  }
  // Tela de quem está sem clube.
  let jobFocus = '';
  function freePage() {
    const index = career.activeCoach, coach = career.coaches[index];
    if (!freeViews[view]) view = 'jobs';
    const last = career.clubs[coach.fired?.clubId || coach.history?.[coach.history.length - 1]?.clubId];
    const context = last || Object.values(career.clubs).find(entry => !entry.guest);
    const offers = V2.jobsOf(career, index);
    const main = view === 'jobs' ? '<div class="board-head"><h1>Propostas</h1><div class="head-facts"><span>' + count(offers.length, 'proposta', 'propostas') + '</span></div></div>' + jobBoard(index, jobFocus) :
      view === 'tables' ? tables(context) : view === 'ranking' ? rankingView(context) : history(context);
    const side = '<aside class="club-panel free-panel"><div class="club-id"><span class="crest-free">' + icon('lineup', 26) + '</span><div><h2>' + esc(coach.name) + '</h2><small>Sem clube</small></div></div>' +
      (coach.fired ? '<p class="free-note">Demitido do <b>' + esc(career.clubs[coach.fired.clubId]?.name || '') + '</b> em ' + coach.fired.year + '.</p>' : '') +
      '<div class="meters"><div><span>Reputação</span>' + bar(coach.reputation ?? 55) + '<b>' + (coach.reputation ?? 55) + '%</b></div></div>' +
      '<p class="free-note">Enquanto você está sem clube, a temporada segue. Os outros treinadores jogam normalmente e as propostas chegam com prazo de algumas rodadas.</p>' +
      '<div class="free-history"><h3>Carreira</h3><ul>' + (coach.history || []).map(entry => '<li>' + crest(career.clubs[entry.clubId], 'tiny') + '<span>' + esc(career.clubs[entry.clubId]?.name || '') + '</span><small>' +
        entry.from + (entry.until ? '–' + entry.until : '') + '</small></li>').join('') + '</ul></div></aside>';
    const info = '<aside class="info-panel">' + (career.coaches.length > 1 ? '<section><h3>Treinadores</h3><ul class="coach-list">' + career.coaches.map((entry, i) =>
      '<li class="' + (i === index && !career.complete ? 'now' : '') + '"><b>' + esc(entry.name) + '</b><small>' + esc(clubName(entry)) + '</small></li>').join('') + '</ul></section>' : '') +
      (career.news?.length ? '<section><h3>Notícias</h3><ul class="news">' + career.news.slice(0, 6).map(item => '<li><small>R' + item.week + '</small> ' + esc(item.text) + '</li>').join('') + '</ul></section>' : '') + '</aside>';
    return careerFrame(null, '<div class="game-body">' + side + '<main class="board">' + main + '</main>' + info + '</div>') +
      modalMarkup(null) + storyMarkup() + '<div id="live">' + liveMarkup() + '</div>';
  }
  // Celular e tablet: como a tela fica (deitada, em pé ou girando junto) e tela cheia no navegador.
  function screenOptions() {
    const mobile = window.BRASFCMobile;
    if (!mobile || (!mobile.touch && !mobile.layout)) return '';
    const pref = mobile.pref();
    // Celular joga sempre em pé (sem escolha); a preferência de rotação fica só para o tablet.
    const rows = (mobile.phone ? '' : '<label class="option-row"><span><b>Tela do tablet</b><small>Deitada usa o layout do computador; em pé usa o layout de uma coluna com a barra embaixo.' +
      (mobile.android ? '' : ' No navegador a trava só vale em tela cheia ou com o jogo instalado na tela inicial.') + '</small></span><select data-input="screen-pref">' +
      option('auto', 'Gira com o tablet', pref) + option('deitada', 'Sempre deitada', pref) + option('em-pe', 'Sempre em pé', pref) + '</select></label>') +
      (mobile.canFullscreen() ? '<div class="option-row"><span><b>Tela cheia</b><small>Esconde a barra do navegador.</small></span>' + btn(document.fullscreenElement ? 'Sair' : 'Ativar', 'fullscreen', '', 'small') + '</div>' : '');
    return rows ? '<div class="option-list">' + rows + '</div>' : '';
  }
  function optionToggles() {
    const coach = career?.coaches[career.activeCoach];
    if (!coach) return '';
    return '<div class="option-list"><label class="option-row"><span><b>Renovação automática de contratos</b><small>Na virada da temporada, quem está em fim de contrato renova sozinho pelo salário que pede. ' +
      'Desligada, sai do clube quem você não renovar em Finanças.</small></span><input type="checkbox" class="switch" data-input="auto-renew"' + (V2.autoRenewOn(coach) ? ' checked' : '') + '></label>' +
      '<label class="option-row"><span><b>Assistente faz as trocas</b><small>Ligado, o assistente substitui cansados e lesionados quando você não mexe. ' +
      'Desligado, toda partida começa com as trocas na sua mão (dá para religar no intervalo, só naquele jogo).</small></span><input type="checkbox" class="switch" data-input="assistant-subs"' + (V2.assistantSubsOn(coach) ? ' checked' : '') + '></label>' +
      '<label class="option-row"><span><b>Rodada com vários treinadores</b><small>Tela dividida: as ligas de todos os treinadores jogam ao mesmo tempo, cada uma no seu painel. ' +
      'Uma liga por vez: como no Brasfoot, uma liga termina e a próxima começa.</small></span><select data-input="live-layout">' + option('dividida', 'Tela dividida', liveLayout()) + option('sequencial', 'Uma liga por vez', liveLayout()) + '</select></label></div>';
  }
  /* ---------- janelas ---------- */
  function advancedFields(values, freedom, side = '') {
    const motor = V2.motor, sideAttr = side ? ' data-side="' + side + '"' : '';
    const fields = motor.INSTRUCTION_KEYS.map(key => {
      const set = motor.INSTRUCTION_LABELS[key];
      return '<label class="field">' + esc(set.label) + '<select data-input="advanced-value" data-name="' + key + '"' + sideAttr + '>' +
        set.options.map((label, n) => option(String(n), label, String(motor.optionIndex(key, values[key])))).join('') + '</select></label>';
    });
    fields.push('<label class="field">Liberdade criativa<select data-input="advanced-value" data-name="freedom"' + sideAttr + '>' +
      [[1, 'Disciplinada'], [2, 'Equilibrada'], [3, 'Livre']].map(([key, label]) => option(String(key), label, String(freedom))).join('') +
      '</select></label>');
    return '<div class="tactic-advanced-fields">' + fields.join('') + '</div>';
  }
  function individualFields(rows, selected, side = '') {
    const motor = V2.motor, sideAttr = side ? ' data-side="' + side + '"' : '';
    const choice = rows.find(row => row.id === selected) || rows[0];
    if (!choice) return '';
    const player = esc(choice.id), attributes = sideAttr + ' data-player="' + player + '" data-slot="' + choice.slot + '"';
    const roles = Object.values(motor.ROLES).filter(role => role.positions.includes(choice.slotPos));
    const orders = Object.entries(motor.PLAYER_ORDERS).filter(([key]) => motor.fitsOrder(key, choice.slotPos) && motor.fitsOrder(key, choice.player.position));
    return '<div class="tactic-advanced-fields"><label class="field">Jogador<select data-input="advanced-player"' + sideAttr + '>' +
      rows.map(row => option(row.id, row.player.name, choice.id)).join('') +
      '</select></label><label class="field">Função<select data-input="advanced-role"' + attributes + '>' +
      option('', 'Padrão da posição', choice.role || '') + roles.map(role => option(role.id, role.label, choice.role)).join('') +
      '</select></label><label class="field">Instrução individual<select data-input="advanced-order"' + attributes + '>' +
      option('', 'Sem instrução', choice.order || '') + orders.map(([key, value]) => option(key, value.label, choice.order)).join('') + '</select></label></div>';
  }

  function modalMarkup(club) {
    if (!modal) return '';
    let title = '', body = '';
    if (modal.type === 'advanced-tactics') {
      const team = lineupTeam();
      const next = upcoming(team, 1)[0];
      const lineup = V2.lineUp(team, next);
      const engine = V2.motor;
      const preset = engine.presetInstructions(team.tactic.mentality, team.tactic.style);
      if (team.tactic.corridor) preset.corredor = team.tactic.corridor;
      const active = engine.sanitizeInstructions(team.tactic.instructions, preset);
      const rows = lineup.map((player, i) => ({ id: player.id, player: { name: player.name, position: V2.engineProfile(player).pos },
        slot: i, slotPos: V2.slots(team.tactic.formation)[i].position,
        order: team.tactic.orders?.[player.id], role: team.tactic.roles?.[team.tactic.formation]?.[i] }));
      title = 'Tática avançada';
      body = advancedFields(active, team.tactic.freedom || 2) + individualFields(rows, modal.playerId) +
        '<div class="actions">' + btn('Restaurar instruções do estilo', 'tactics-reset', '', 'small') + '</div>';
    } else if (modal.type === 'og-more') {
      title = 'Mais';
      body = ogMoreSheet();
    } else if (modal.type === 'options') {
      title = 'Opções';
      body = '<div class="menu-list">' + btn('Exportar backup desta carreira', 'backup', saveId, 'big') + btn('Carregar outro jogo', 'route', 'saves', 'big') +
        btn('Voltar ao menu principal', 'route', 'home', 'big') + '<div class="menu-pair">' + btn('Gráficos e animações', 'graphics', '', 'big') + btn('Tela de jogo', 'screen-ui', '', 'big') + '</div><div class="menu-pair">' + btn('Histórico de atualizações', 'news', '', 'big') + '</div></div>' + screenOptions() + optionToggles() + (online && window.BrasfcOnlineMotion ? BrasfcOnlineMotion.optionsHtml() : '') + '<p class="hint">O jogo salva automaticamente depois de cada ação.</p>' + updateBox();
    } else if (modal.type === 'fired') {
      const coach = career.coaches[modal.coach];
      const offers = V2.jobsOf(career, modal.coach);
      title = 'Você foi demitido';
      body = '<div class="career-event"><p><b>' + esc(coach.name) + '</b>, ' + esc(modal.text || coach.fired?.reason || '') + '</p><p class="muted">' +
        (offers.length ? count(offers.length, 'clube já procurou', 'clubes já procuraram') + ' você. Veja o elenco e o dinheiro de cada um antes de decidir, ou recuse tudo e espere outras propostas: a temporada continua.' :
          'A temporada continua. Novas propostas chegam com o tempo, e no fim da temporada todos os treinadores recebem propostas.') + '</p>' +
        '<div class="actions spaced">' + btn('Ver propostas', 'fired-ok', '', 'primary') + '</div></div>';
    } else if (modal.type === 'job') {
      const offer = (career.jobOffers || []).find(entry => entry.id === modal.id);
      if (!offer) { modal = null; return ''; }
      const coach = career.coaches[offer.coach], from = career.clubs[coach.clubId];
      title = offer.nation ? 'Convite de seleção' : 'Tem clube interessado em você';
      body = '<div class="career-event"><p>' + (career.coaches.length > 1 ? '<b>' + esc(coach.name) + '</b>, ' + (offer.nation ? 'a ' : 'o ') : offer.nation ? 'A ' : 'O ') + '<b>' + esc(offer.nation ? 'seleção ' + teamOf(offerKey(offer)).name : career.clubs[offer.clubId].name) + '</b> tem interesse em você.</p>' +
        '<div class="job-list">' + jobCard(offer, false) + '</div><p class="muted">' + (offer.nation ? 'A seleção não tira você do clube: você comanda os dois.' : from ? 'Se aceitar, você deixa o ' + esc(from.name) + ' na hora.' : 'Você pode aceitar agora ou comparar com as outras propostas.') + '</p>' +
        '<div class="actions spaced">' + btn(offer.nation ? 'Ver convocados e decidir' : 'Ver elenco e decidir', 'jobs-open', offer.coach + '|' + offerKey(offer), 'primary') + btn('Depois', 'close-modal') + '</div></div>';
    } else if (modal.type === 'jobs') {
      const coach = career.coaches[modal.coach];
      title = modal.title || 'Propostas de emprego';
      body = '<div class="career-event">' + (career.coaches.length > 1 ? '<p class="muted">Propostas para <b>' + esc(coach.name) + '</b>' + (coach.clubId ? ' (' + esc(clubName(coach)) + ')' : '') + '.</p>' : '') +
        jobBoard(modal.coach, modal.focus) + '</div>';
    } else if (modal.type === 'retire') {
      const talk = (career.retireTalks || []).find(entry => entry.id === modal.id);
      const player = talk && club.players.find(entry => entry.id === talk.id);
      if (!player) { modal = null; return ''; }
      title = 'Aposentadoria anunciada';
      body = '<div class="career-event"><div class="offer-player"><span class="pos-tag pos-' + player.position + '">' + baseCode(player) + '</span><b>' + esc(player.name) + '</b><small>' + player.age + ' anos · Força ' + F(player.skill) + ' · ' +
        player.goals + ' gols na temporada</small></div><p>' + esc(player.name) + ' avisou que vai pendurar as chuteiras no fim da temporada. Você pode tentar convencê-lo a jogar mais um ano com um aumento.</p>' +
        '<ul class="facts"><li><span>Salário atual (mês)</span><b>' + money(monthly(player.salary)) + '</b></li><li><span>Com +15%</span><b>' + money(monthly(Math.round(player.salary * 1.15 / 100) * 100)) + '</b></li><li><span>Com +30%</span><b>' +
        money(monthly(Math.round(player.salary * 1.3 / 100) * 100)) + '</b></li></ul><p class="muted">Só dá para tentar uma vez.</p><div class="actions spaced">' +
        btn('Convencer com +15%', 'retire-convince', '0.15') + btn('Convencer com +30%', 'retire-convince', '0.3', 'primary') + btn('Aceitar a aposentadoria', 'retire-accept') + '</div></div>';
    } else if (modal.type === 'office') {
      const office = V2.officeView(career, modal.coach), pend = office?.pending;
      if (!pend || pend.id !== modal.id) { modal = null; return ''; }
      const press = pend.type === 'press';
      const arrow = fx => Object.entries(fx || {}).filter(([, v]) => Math.abs(v) >= 1).map(([key, v]) => '<i class="' + (v > 0 ? 'up' : 'down') + '">' + OFFICE_LABEL[key] + (v > 0 ? ' ▲' : ' ▼') + '</i>').join('');
      title = press ? 'Entrevista coletiva' : pend.title;
      body = '<div class="career-event office-event">' + (press ? '<p class="press-q"><span aria-hidden="true">🎙️</span> ' + esc(pend.question) + '</p>' : '<p>' + esc(pend.text) + '</p>') +
        '<div class="office-opts">' + pend.options.map(option => '<button type="button" class="office-opt" data-action="office-answer" data-value="' + option.id + '"><b>' + esc(option.label) + '</b><small>' + esc(option.text) + '</small>' +
          (press ? '<span class="office-fx">' + arrow(V2.stanceEffect(pend.topic, option.id)) + '</span>' : '') + '</button>').join('') + '</div>' +
        officeMeters(office) + '<div class="actions spaced">' + btn(press ? 'Não falar agora' : 'Decidir depois', 'close-modal') + '</div></div>';
    } else if (modal.type === 'budget-board') {
      title = 'Reunião com a diretoria';
      body = budgetBoardModal(club);
      if (!body) { modal = null; return ''; }
    } else if (modal.type === 'alert') {
      title = modal.title;
      body = '<div class="career-event"><p>' + esc(modal.text) + '</p><div class="actions spaced">' + (modal.go ? btn('Ver agora', 'alert-ok', modal.go, 'primary') + btn('Depois', 'alert-ok') : btn('Entendi', 'alert-ok', '', 'primary')) + '</div></div>';
    } else if (modal.type === 'lend') {
      const player = club.players.find(entry => entry.id === modal.id);
      if (!player) { modal = null; return ''; }
      title = 'Emprestar ' + player.name;
      body = '<div class="offer"><p class="muted">Clubes interessados até o fim da temporada. Eles pagam a parte combinada do salário; você paga o resto.</p><div class="loan-list">' +
        modal.suitors.map((suitor, index) => '<div class="loan-row">' + crest(career.clubs[suitor.clubId], 'large') + '<div><b>' + esc(career.clubs[suitor.clubId].name) + '</b><small>' +
          esc(leagueOf(career.clubs[suitor.clubId])?.name || '') + '</small></div><span><small>Pagam do salário</small><b>' + pct(suitor.share) + '</b></span><span><small>Taxa</small><b>' + (suitor.fee ? money(suitor.fee) : '—') +
          '</b></span>' + btn('Emprestar', 'lend', index, 'small primary') + '</div>').join('') + '</div><div class="actions spaced">' + btn('Cancelar', 'close-modal') + '</div></div>';
    } else if (modal.type === 'borrow') {
      const player = findPlayer(modal.from, modal.id);
      if (!player) { modal = null; return ''; }
      const owner = career.clubs[modal.from];
      title = 'Pedir emprestado';
      body = '<div class="offer"><div class="offer-player"><span class="pos-tag pos-' + player.position + '">' + baseCode(player) + '</span><b>' + esc(player.name) + '</b><small>' + esc(owner.name) + ' · Força ' + F(player.skill) + ' · ' + player.age +
        ' anos</small></div><ul class="facts"><li><span>Salário/mês</span><b>' + money(monthly(player.salary)) + '</b></li><li><span>Valor de mercado</span><b>' + money(V2.playerPrice(player)) + '</b></li><li><span>Seu saldo</span><b>' + money(club.budget) + '</b></li>' + budgetFacts(club) + '</ul>' +
        '<div class="two-col"><label class="field">Você paga do salário<select data-input="borrow-share">' + V2.LOAN_SHARES.map(share => option(share, pct(share) + ' · ' + money(monthly(player.salary * share)) + '/mês', modal.share)).join('') + '</select></label>' +
        '<label class="field">Taxa de empréstimo (R$)' + moneyField('borrow-fee', modal.fee || 0) + '</label></div>' +
        '<label class="field">Opção de compra (R$)' + moneyField('borrow-option', modal.option || 0) + '</label>' +
        '<p class="muted">Até o fim da temporada. O ' + esc(owner.name) + ' não cede titulares e responde uma vez por rodada.</p>' + (modal.message ? '<p class="notice">' + esc(modal.message) + '</p>' : '') +
        '<div class="actions spaced">' + btn('Enviar pedido', 'borrow-send', '', 'primary') + btn('Cancelar', 'close-modal') + '</div></div>';
    } else if (modal.type === 'skipped') {
      const weeks = modal.weeks;
      title = weeks.length > 1 ? 'Rodadas simuladas' : 'Rodada simulada';
      const lines = career.coaches.map(coach => {
        const team = career.clubs[coach.clubId];
        if (!team) return '<li><b>' + esc(coach.name) + '</b><small>Sem clube</small></li>';
        const { rank, league } = standing(team);
        const next = upcoming(team, 1)[0];
        const rival = next && career.clubs[next.home === team.id ? next.away : next.home];
        return '<li>' + crest(team, 'tiny') + '<b>' + esc(team.name) + '</b><small>' + rank + 'º na ' + esc(league.name) + (next && rival ? ' · próximo jogo: R' + next.week + ' contra ' + esc(rival.name) : '') + '</small></li>';
      }).join('');
      body = '<div class="handoff"><p class="who">' + (weeks.length > 1 ? 'De ' + dateOf(weeks[0]) + ' a ' + dateOf(weeks.at(-1)) : 'Dia ' + dateOf(weeks[0])) + '<small>Nenhum treinador jogou: os jogos foram simulados direto.</small></p>' +
        '<ul class="skip-list">' + lines + '</ul><p class="muted">' + (career.complete ? 'A temporada terminou.' : 'Os resultados estão em Competições e na Agenda.') + '</p>' +
        '<div class="actions spaced">' + btn('Ver competições', 'skip-tables', '', '') + btn('Continuar', 'skip-close', '', 'primary') + '</div></div>';
    } else if (modal.type === 'online-wait') {
      ({ title, body } = onlineWaitModal());
    } else if (modal.type === 'online-join') {
      ({ title, body } = onlineJoinModal());
    } else if (modal.type === 'turn') {
      const coach = career.coaches[career.activeCoach], team = career.clubs[coach.clubId];
      title = 'Próximo treinador';
      // Quem já confirmou, quem está com a vez e quem espera (na ordem de criação dos treinadores).
      const order = '<ol class="turn-order">' + career.coaches.map((entry, index) => {
        const state = V2.turnDone(career, index) ? 'done' : index === career.activeCoach ? 'now' : 'wait';
        return '<li class="' + state + '"><i>' + (state === 'done' ? '✓' : index + 1) + '</i>' + esc(entry.name) + '<small>' + (state === 'done' ? 'pronto' : state === 'now' ? 'na vez' : 'aguarda') + '</small></li>';
      }).join('') + '</ol>';
      body = '<div class="handoff turn-handoff" style="--club:' + (team && /^#[0-9a-f]{6}$/i.test(team.color) ? team.color : '#1c7f6c') + '"><div class="turn-who">' + coachFace(coach.name, team || { color: '#1c7f6c' }, 'large') + (team ? crest(team, 'large') : '') + '</div><p class="who">Vez de <b>' + esc(coach.name) + '</b><small>' + esc(clubName(coach)) + '</small></p>' + (career.coaches.length > 1 ? order : '') +
        '<p class="muted">' + (team ? '' : 'Sem clube: veja as propostas ou siga simulando até aparecer a certa. ') + 'Escale o time, negocie e treine. Ao clicar em Jogar, a vez passa para o próximo treinador; depois do último, a rodada começa.</p>' +
        '<div class="actions spaced">' + btn('Começar', 'close-modal', '', 'primary') + '</div></div>';
    } else if (modal.type === 'handoff') {
      const n = career.negotiation;
      const deal = n && (career.offers || []).find(entry => entry.id === n.offerId);
      const player = deal && findPlayer(deal.clubId, deal.playerId);
      const target = n.step === 'done' ? coachOf(n.back) : coachOf(n.step === 'seller' ? deal.clubId : deal.buyer);
      const team = career.clubs[target.clubId];
      title = 'Passe para ' + target.name;
      const text = n.step === 'done' ? 'A negociação terminou. Volte para <b>' + esc(target.name) + '</b> ver a resposta.' :
        n.step === 'seller' ? '<b>' + esc(coachOf(deal.buyer).name) + '</b> (' + esc(career.clubs[deal.buyer].name) + ') fez uma proposta de <b>' + money(deal.price) + '</b> por <b>' + esc(player?.name || '') + '</b>.' :
        '<b>' + esc(coachOf(deal.clubId).name) + '</b> respondeu com uma contraproposta de <b>' + money(deal.counter) + '</b> por <b>' + esc(player?.name || '') + '</b>.';
      body = '<div class="handoff">' + crest(team, 'large') + '<p>' + text + '</p><p class="muted">Agora é a vez de <b>' + esc(target.name) + '</b> (' + esc(team.name) + ').</p>' +
        '<div class="actions spaced">' + btn('Sou ' + esc(target.name) + ' · ' + (n.step === 'done' ? 'ver resposta' : 'ver proposta'), 'negotiation-open', '', 'primary') + '</div></div>';
    } else if (modal.type === 'negotiation') {
      const n = career.negotiation;
      const deal = (career.offers || []).find(entry => entry.id === n.offerId);
      const player = deal && findPlayer(deal.clubId, deal.playerId);
      if (!deal || !player) { delete career.negotiation; modal = null; return ''; }
      const seller = n.step === 'seller';
      title = seller ? 'Proposta de ' + coachOf(deal.buyer).name : 'Contraproposta de ' + coachOf(deal.clubId).name;
      body = '<div class="offer incoming"><p class="offer-line">' + crest(career.clubs[seller ? deal.buyer : deal.clubId], 'tiny') + '<b>' + esc(career.clubs[seller ? deal.buyer : deal.clubId].name) + '</b> ' +
        (seller ? 'oferece' : 'pede') + ' <b class="positive">' + money(seller ? deal.price : deal.counter) + '</b></p>' +
        '<div class="offer-player"><span class="pos-tag pos-' + player.position + '">' + baseCode(player) + '</span><b>' + esc(player.name) + '</b><small>Força ' + F(player.skill) + ' · ' + player.age + ' anos · ' + esc(career.clubs[deal.clubId].name) + '</small></div>' +
        '<ul class="facts"><li><span>Valor de mercado</span><b>' + money(V2.playerPrice(player)) + '</b></li><li><span>Saldo de ' + esc(selectedClub().name) + '</span><b>' + money(selectedClub().budget) + '</b></li>' +
        (seller ? '' : '<li><span>Sua oferta original</span><b>' + money(deal.price) + '</b></li>') + '</ul>' +
        (seller ? '<label class="field">Contraproposta (R$)' + moneyField('counter', Math.round(deal.price * 1.2 / 10000) * 10000) + '</label>' : '') +
        '<div class="actions spaced">' + btn(seller ? 'Aceitar e vender' : 'Aceitar e comprar', 'negotiation-accept', '', 'primary') + btn('Recusar', 'negotiation-refuse') +
        (seller ? btn('Enviar contraproposta', 'negotiation-counter') : '') + '</div></div>';
    } else if (modal.type === 'player') {
      const player = findPlayer(modal.club, modal.id);
      if (!player) { modal = null; return ''; }
      const a = attrs(player), owner = career.clubs[modal.club];
      const alternative = player.secondary?.length ? player.secondary.map(pos => V2.detailed[pos]).join(', ') : '';
      title = player.name;
      const groups = [['Técnicos', V2.motor.TECHNICAL], ['Físicos', V2.motor.PHYSICAL], ['Mentais', V2.motor.MENTAL], ['Goleiro', V2.motor.GOALKEEPING]];
      const full = '<div class="sheet-full">' + groups.map(([label, keys]) => '<section><h4>' + label + '</h4>' + keys.map(key =>
        '<div><span>' + esc(V2.motor.ATTRIBUTE_LABELS[key]) + '</span><b class="' + (a.all[key] >= 70 ? 'hi' : a.all[key] < 30 ? 'lo' : '') + '">' + Math.round(a.all[key]) + '</b></div>').join('') + '</section>').join('') + '</div>';
      body = '<div class="sheet"><div class="sheet-id">' + shirt(owner, String(F(player.skill))) + '<div><b>' + esc(BASE_LABEL[baseCode(player)] || posName[player.position]) + ' (' + baseCode(player) + ')' + (V2.detailed[a.pos] ? ' · ' + esc(V2.detailed[a.pos]) : '') + '</b><small>' + esc(owner.name) + '</small><small>' + player.age +
        ' anos · Lado ' + sideLabel[a.side].toLowerCase() + '</small>' + (alternative ? '<small>Secundárias · ' + esc(alternative) + '</small>' : '') + '<small>' + esc(a.traits.join(' / ')) + '</small></div></div><div class="sheet-attrs">' +
        V2.attributeKeys.map(k => '<div><span>' + V2.attributeNames[k] + '</span>' + bar(F(a[k]), 99) + '<b>' + F(a[k]) + '</b></div>').join('') +
        '</div><ul class="facts"><li><span>Força</span><b>' + F(player.skill) + '</b></li><li><span>Potencial</span><b>' + '★'.repeat(Math.max(1, Math.round((player.potential || 3) / 2))) + '</b></li><li><span>Energia</span><b>' + player.fitness +
        '%</b></li><li><span>Jogos · nota média</span><b>' + (player.apps || 0) + ' · ' + avgRating(player) + '</b></li><li><span>Gols · assistências</span><b>' + player.goals + ' · ' + (player.assists || 0) +
        '</b></li><li><span>Situação</span><b>' + (statusOf(player)?.text || (domesticYellows(player) ? domesticYellows(player) + ' amarelo(s)' : 'Disponível')) + '</b></li><li><span>Salário/mês</span><b>' + money(monthly(player.salary)) + '</b></li><li><span>Contrato até</span><b>' + V2.contractEnd(career, player) + '</b></li><li><span>Valor de mercado</span><b>' + money(V2.playerPrice(player)) + '</b></li></ul>' + full + '<p class="muted">' + esc(V2.contractMood(player)) + (player.releaseClause ? ' · Multa ' + money(player.releaseClause) : '') +
        (player.record ? ' · Recorde sazonal ' + player.record.bestGoals + ' gols · ' + player.record.goals + ' gols em temporadas arquivadas' : '') +
        (player.injuryCount ? ' · ' + count(player.injuryCount, 'lesão registrada', 'lesões registradas') : '') + '</p>' +
        (online && club && owner && owner.id !== club.id ? compareBox(club, player) : '') +
        ((window.BRASFCMobile?.layout || online) && club ? '<div class="actions sheet-actions">' + playerActions(club, player, owner) + '</div>' : '') + '</div>';
    } else if (['free', 'precontract', 'renew-talk'].includes(modal.type)) {
      const player = modal.type === 'free' ? career.freeAgents?.find(entry => entry.player.id === modal.id)?.player :
        findPlayer(modal.from || club.id, modal.id);
      if (!player) { modal = null; return ''; }
      title = modal.type === 'free' ? 'Contratar jogador livre' : modal.type === 'precontract' ? 'Assinar pré-contrato' : 'Negociar renovação';
      const demand = modal.type === 'renew-talk' ? Math.max(V2.salaryDemand(player), Math.round(player.salary * .9 / 100) * 100) :
        Math.ceil(V2.salaryDemand(player) * (V2.moveAppeal(career, player, club.id) || 1) / 100) * 100;
      body = '<div class="offer"><p><b>' + esc(player.name) + '</b> · ' + esc(V2.contractMood(player)) + '</p>' +
        (modal.type === 'precontract' ? '<p class="muted">O atleta chega na próxima temporada se houver vaga e saldo para as luvas.</p>' : '') +
        '<div class="two-col"><label class="field">Salário por mês (R$)' + moneyField('contract-salary', monthly(demand)) + '</label>' +
        '<label class="field">Temporadas<select data-input="contract-years">' + [1, 2, 3, 4].map(year => option(year, year, 2)).join('') + '</select></label></div>' +
        extraContractFields() + '<div class="actions spaced">' + btn('Assinar', 'contract-sign', '', 'primary') + btn('Cancelar', 'close-modal') + '</div></div>';
    } else if (modal.type === 'buy') {
      const player = findPlayer(modal.from, modal.id);
      if (!player) { modal = null; return ''; }
      const owner = career.clubs[modal.from];
      title = 'Fazer oferta';
      const a = attrs(player), { asking, appeal, demand } = dealTerms(player, modal.from), market = V2.playerPrice(player);
      const bid = modal.bid ?? asking, salary = modal.salary || Math.max(player.salary, demand);
      const quick = [[.85, '−15%'], [.95, '−5%'], [1, 'Preço pedido'], [1.1, '+10%'], [1.25, '+25%']];
      body = '<div class="offer"><div class="offer-player big">' + crest(owner, 'large') + '<div><div class="op-name"><span class="pos-tag pos-' + player.position + '">' + baseCode(player) + '</span><b>' + esc(player.name) + '</b></div>' +
        '<small>' + esc(owner.name) + ' · ' + player.age + ' anos · ' + esc(a.traits.join(' / ')) + '</small></div><b class="op-ovr">' + F(player.skill) + '</b></div>' +
        '<ul class="facts"><li><span>Valor de mercado</span><b>' + words(market) + '</b></li><li><span>O ' + esc(owner.name) + ' pede</span><b>' + words(asking) + '</b></li><li><span>Seu saldo</span><b>' + words(club.budget) + '</b></li>' + budgetFacts(club) +
        '<li><span>Salário que ele pede para vir</span><b>' + (appeal ? words(demand * 4) + ' por mês' : '—') + '</b></li></ul>' +
        (player.releaseClause ? '<p class="hint">Multa prevista no contrato · ' + money(player.releaseClause) + '</p>' : '') +
        (!appeal ? '<p class="notice">' + esc(player.name) + ' não aceita jogar no ' + esc(club.name) + ': o time é fraco demais para ele.</p>' :
          appeal > 1.05 ? '<p class="hint">Seu time é mais fraco do que ele está acostumado: ele pede ' + Math.round((appeal - 1) * 100) + '% a mais de salário para vir.</p>' : '') +
        '<label class="field money-field"><span>Quanto você paga ao ' + esc(owner.name) + '</span><div class="money-input"><i>R$</i><input type="text" inputmode="numeric" data-input="bid" value="' + grouped.format(bid) + '"></div>' +
        '<small class="readout" id="bid-words"></small></label>' +
        '<div class="quick">' + quick.map(([k, label]) => btn(label, 'bid-quick', k, 'small')).join('') + '</div>' +
        (isHuman(modal.from) ? '' : swapPicker(club, owner)) +
        '<div class="two-col"><label class="field money-field"><span>Salário mensal do jogador</span><div class="money-input"><i>R$</i><input type="text" inputmode="numeric" data-input="bid-salary" value="' + grouped.format(Math.round(salary * 4)) + '"></div>' +
        '<small class="readout" id="salary-words"></small></label>' +
        '<label class="field"><span>Duração do contrato</span><select data-input="bid-years">' + [1, 2, 3, 4].map(years => option(years, count(years, 'temporada', 'temporadas') + ' além desta', modal.years || 3)).join('') + '</select>' +
        '<small class="readout">Contrato de 3 ou mais temporadas: ele pede 5% a mais.</small></label></div>' +
        '<div class="quick">' + btn('Dar o que ele pede', 'salary-quick', 1, 'small') + btn('+10% de salário', 'salary-quick', 1.1, 'small') + '</div>' +
        extraContractFields(modal.terms) + '<p class="chance" id="bid-chance"></p>' +
        (modal.message ? '<p class="notice">' + esc(modal.message) + '</p>' : '') + '<div class="actions spaced">' + btn('Enviar oferta', 'bid', '', 'primary', !appeal) +
          (player.releaseClause ? btn('Pagar multa', 'bid', 'clause', 'small', !appeal || player.releaseClause > club.budget) : '') + btn('Cancelar', 'close-modal') + '</div></div>';
      queueMicrotask(offerReadout);
    } else if (modal.type === 'oc-counter') {
      const offer = ocOffers().find(o => o.id === modal.id);
      const player = offer && findPlayer(offer.from, offer.playerId);
      if (!offer || !player) { modal = null; return ''; }
      title = 'Contraproposta';
      body = '<div class="offer incoming"><p class="offer-line">' + crest(career.clubs[offer.to], 'tiny') + '<b>' + esc(career.clubs[offer.to].name) + '</b> oferece <b class="positive">' + money(offer.price) + '</b></p>' +
        '<div class="offer-player"><span class="pos-tag pos-' + player.position + '">' + baseCode(player) + '</span><b>' + esc(player.name) + '</b><small>Força ' + F(player.skill) + ' · ' + player.age + ' anos · valor ' + money(V2.playerPrice(player)) + '</small></div>' +
        '<label class="field">Quanto você pede (R$)' + moneyField('oc-counter', Math.round(offer.price * 1.2 / 10000) * 10000) + '</label>' +
        '<p class="muted">Uma contraproposta só. Depois, a decisão é de ' + esc(career.coaches[offer.buyer]?.name || 'quem comprou') + '.</p>' +
        '<div class="actions spaced">' + btn('Enviar contraproposta', 'oc-offer', 'counter:' + offer.id, 'primary') + btn('Voltar', 'show-offer') + '</div></div>';
    } else if (modal.type === 'quick-sell') {
      const player = club.players.find(entry => entry.id === modal.playerId);
      if (!player) { modal = null; return ''; }
      const price = V2.quickSalePrice(player), check = V2.quickSaleCheck(career, club.id, player.id), buyer = check.buyer || null;
      title = 'Vender ' + player.name;
      body = '<div class="offer incoming quick-sell"><div class="offer-player"><span class="pos-tag pos-' + player.position + '">' + baseCode(player) + '</span><b>' + esc(player.name) + '</b><small>Força ' + F(player.skill) + ' · ' + player.age + ' anos · valor ' + money(V2.playerPrice(player)) + '</small></div>' +
        '<ul class="facts"><li><span>Você recebe na hora (80% do valor)</span><b class="positive">' + money(price) + '</b></li>' + (buyer ? '<li><span>Comprador</span><b>' + crest(buyer, 'tiny') + ' ' + esc(buyer.name) + '</b></li>' : '') + '</ul>' +
        (buyer ? '<p class="muted">A venda é imediata e não tem volta: o jogador sai do elenco agora e o dinheiro entra no caixa.</p>' : '<p class="negative">' + esc(check.error) + '</p>') +
        '<div class="actions spaced">' + btn('Vender agora por ' + short(price), 'quick-sell', player.id, 'primary', !buyer) + btn('Cancelar', 'close-modal') + '</div></div>';
    } else if (modal.type === 'duty') {
      const role = DUTY_ROLES.find(entry => entry[0] === modal.role);
      const target = lineupTeam();
      if (!role || !target) { modal = null; return ''; }
      title = role[1];
      body = dutyPicker(target, role[0]);
    } else if (modal.type === 'market-inbox') {
      title = 'Propostas de transferência';
      body = marketInbox(club, modal.playerId);
    } else if (modal.type === 'incoming') {
      const offer = (career.offers || []).find(entry => entry.id === modal.id);
      const player = offer && findPlayer(offer.clubId, offer.playerId);
      if (!player || !career.clubs[offer.buyer]) { modal = null; return ''; }
      const a = attrs(player);
      title = 'Oferta de compra';
      const suggested = Math.max(offer.price + 1, Math.round(offer.price * 1.1 / 10000) * 10000);
      body = '<div class="offer incoming"><p class="offer-line">' + crest(career.clubs[offer.buyer], 'tiny') + '<b>' + esc(career.clubs[offer.buyer].name) + '</b> oferece <b class="positive">' + money(offer.price) + '</b></p>' +
        '<div class="offer-player"><span class="pos-tag pos-' + player.position + '">' + baseCode(player) + '</span><b>' + esc(player.name) + '</b><small>' +
        V2.attributeKeys.filter(k => k !== 'gol' || player.position === 'GOL').map(k => k[0].toUpperCase() + k.slice(1) + ': ' + a[k]).join(' · ') + '</small></div>' +
        '<ul class="facts"><li><span>Idade</span><b>' + player.age + '</b></li><li><span>Gols</span><b>' + player.goals + '</b></li><li><span>Valor de mercado</span><b>' + money(V2.playerPrice(player)) +
        '</b></li><li><span>Prazo</span><b>Até a rodada ' + offer.deadline + '</b></li></ul>' +
        (offer.countered ? '<p class="notice">Esta é a proposta final do clube.</p>' :
          '<label class="field">Contraproposta (R$)' + moneyField('market-counter', suggested) + '</label>') +
        '<div class="actions spaced">' + btn('Aceitar e vender', 'accept-offer', offer.id, 'primary') + btn('Recusar proposta', 'reject-offer', offer.id) +
        (offer.countered ? '' : btn('Enviar contraproposta', 'counter-offer', offer.id)) + btn('Ver propostas', 'show-offer', player.id) + '</div></div>';
    }
    const locked = lockedModals.has(modal.type);
    return '<div class="modal-back"' + (locked ? '' : ' data-action="close-modal"') + '><div class="modal' + (locked ? ' locked' : '') + (['jobs', 'market-inbox'].includes(modal.type) ? ' wide' : '') + (modal.type === 'og-more' ? ' og-sheet' : '') + '" role="dialog" aria-modal="true" aria-label="' + esc(title) + '"><header><h2>' + esc(title) + '</h2>' +
      (locked ? '' : '<button type="button" class="icon-only" data-action="close-modal" aria-label="Fechar">' + icon('close', 18) + '</button>') + '</header>' + body + '</div></div>';
  }
  /* ---------- rodada ao vivo (estilo Brasfoot, motor do BRASFC) ---------- */
  const TICKS_PER_FRAME = 9; // 1x: 90 ticks (segundos de jogo) por segundo real ≈ 1 min por partida
  const halfLabel = half => half > 2 ? (half - 2) + 'º extra' : half === 2 ? '2º' : '1º';
  const inkFor = color => {
    const hex = /^#[0-9a-f]{6}$/i.test(color) ? color : '#1c7f6c';
    const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
    return r * .299 + g * .587 + b * .114 > 150 ? '#111' : '#fff';
  };
  // Com index, o time é de um treinador humano: clicar nele abre a tela de substituições daquele jogo.
  function teamBar(club, side, extra = '', index = null) {
    const color = /^#[0-9a-f]{6}$/i.test(club.color) ? club.color : '#1c7f6c';
    const action = index === null || live?.replay ? '' : ' data-action="live-subs" data-value="' + index + '|' + side + '" role="button" tabindex="0" title="' + (isHuman(club.id) ? 'Substituições e tática' : 'Ver escalação') + '"';
    return '<span class="bf-team ' + side + extra + (action ? ' mine' : '') + '"' + action + ' style="--club:' + color + ';--club-ink:' + inkFor(color) + '">' + crest(club, 'tiny') + '<span>' + esc(club.name) + '</span></span>';
  }
  function compTitle(fixture) {
    if (fixture.cup) return (career.cups[fixture.comp]?.name || 'Copa') + ' · ' + (fixture.stage || '');
    const league = career.leagues[fixture.comp];
    const country = league ? career.definitions[league.country]?.name : '';
    const games = league ? Object.values(league.table)[0]?.games ?? 0 : 0;
    return (country ? country + ' · ' : '') + (league?.name || '') + ' · ' + (games + 1) + 'ª rodada';
  }
  // Minuto "global" da rodada para os jogos do modelo rápido (que só têm o minuto dos gols).
  const matchMinute = match => match.finished ? (match.period > 2 ? 120 : 90) : Math.min(match.period > 2 ? 120 : 90, match.elapsedMinute);
  function roundMinute() {
    const featured = live.entries[live.focus]?.match || live.activeEntries[0]?.[1].match;
    return featured ? matchMinute(featured) : Math.min(90, Math.floor(live.tick / 60));
  }
  /* Painéis: cada competição com jogo de treinador humano vira um painel, com relógio próprio.
     Tela dividida: todos correm juntos. Uma liga por vez (estilo Brasfoot): um painel termina e o próximo começa. */
  // Na UltraPitch todas as partidas ficam visíveis ao mesmo tempo (MultiView): nada de uma liga por vez.
  const liveLayout = () => career?.liveLayout === 'sequencial' && !upLive() ? 'sequencial' : 'dividida';
  const isSequential = () => live.panels.length > 1 && liveLayout() === 'sequencial';
  const splitView = () => live.panels.length > 1 && liveLayout() === 'dividida';
  const panelOver = panel => panel.matches.every(index => live.entries[index].match.finished);
  const nextStage = () => live.panels.findIndex(panel => !panelOver(panel));
  const coachesOf = teamId => career.coaches.filter(coach => coach.clubId === teamId || (coach.nation && 'sel:' + coach.nation === teamId));
  function livePanels(entries) {
    const panels = [], byComp = new Map();
    for (const coach of career.coaches) for (const id of [coach.clubId, coach.nation && 'sel:' + coach.nation].filter(Boolean)) {
      for (const [index, entry] of entries.entries()) {
        if (!entry.match || (entry.fixture.home !== id && entry.fixture.away !== id)) continue;
        const comp = entry.fixture.comp;
        if (!byComp.has(comp)) { byComp.set(comp, { comp, matches: [], tick: 0 }); panels.push(byComp.get(comp)); }
        if (!byComp.get(comp).matches.includes(index)) byComp.get(comp).matches.push(index);
      }
    }
    panels.forEach((panel, n) => entries.forEach(entry => { if (entry.fixture.comp === panel.comp) entry.panel = n; }));
    return panels;
  }
  function panelMinute(panel) {
    const match = live.entries[panel.matches[0]]?.match;
    return match ? matchMinute(match) : Math.min(90, Math.floor(panel.tick / 60));
  }
  // Jogos do modelo rápido seguem o relógio do painel deles (ou o da rodada, fora dos painéis).
  function minuteOf(entry) {
    if (entry.panel != null && live.panels[entry.panel]) return panelMinute(live.panels[entry.panel]);
    return live.panels.length === 1 ? panelMinute(live.panels[0]) : Math.min(90, Math.floor(live.tick / 60));
  }
  function entryState(entry, minute) {
    if (entry.match) {
      const view = V2.liveView(entry.match);
      const last = view.highlights.filter(item => ['goal', 'yellow', 'red'].includes(item.type)).at(-1);
      return { hg: view.home.goals, ag: view.away.goals, last, view, finished: entry.match.finished };
    }
    if (entry.forfeit) return { hg: entry.quick.hg, ag: entry.quick.ag, finished: true };
    const shown = entry.quick.events.filter(event => event.minute <= minute).sort((a, b) => a.minute - b.minute);
    const goals = shown.filter(event => !event.type || event.type === 'goal');
    const last = shown.filter(event => ['goal', 'yellow', 'red'].includes(event.type || 'goal')).at(-1);
    return { hg: goals.filter(event => event.team === entry.fixture.home).length, ag: goals.filter(event => event.team === entry.fixture.away).length,
      last: last && { type: last.type || 'goal', name: last.name, label: String(last.minute), half: last.minute > 45 ? 2 : 1 }, finished: minute >= 90 };
  }
  const eventIcon = { goal: '⚽', yellow: '🟨', red: '🟥', injury: '✚', sub: '⇄', penalty_miss: '✗', goal_disallowed: '🚩' };
  function lastEvent(item) {
    if (!item) return '';
    return '<span class="bf-last">' + eventIcon[item.type] + ' ' + esc(item.name) + ' ' + item.label + '′ - ' + halfLabel(item.half) + '</span>';
  }
  function liveGroups() {
    const countries = new Set(career.coaches.filter(coach => coach.clubId).map(coach => career.clubs[coach.clubId].country));
    const humanIds = V2.humanTeams(career);
    const byComp = new Map();
    for (const entry of live.entries) (byComp.get(entry.fixture.comp) || byComp.set(entry.fixture.comp, []).get(entry.fixture.comp)).push(entry);
    const groups = [...byComp.entries()].map(([comp, entries]) => {
      const first = entries[0].fixture;
      const human = entries.some(entry => humanIds.has(entry.fixture.home) || humanIds.has(entry.fixture.away));
      const mine = entries.some(entry => countries.has(teamOf(entry.fixture.home).country) || countries.has(teamOf(entry.fixture.away).country));
      // A competição do jogo em destaque vem primeiro; depois as outras com treinador humano, as internacionais e as nacionais.
      const kind = first.cup ? career.cups[comp]?.kind : 'liga';
      const order = { mundial: .3, selecoes: .4, continental: 1, segunda: 1.2, pre: 1.4, nacional: 2, estadual: 2.4, regional: 2.6, playoff: 2.8 };
      const weight = entries.includes(live.entries[live.focus]) ? -1 : human ? 0 : first.cup ? order[kind] ?? 2 : 3 + (career.leagues[comp]?.division || 9);
      return { comp, title: compTitle(first), entries, human, mine, weight };
    }).sort((x, y) => x.weight - y.weight || x.title.localeCompare(y.title, 'pt-BR'));
    return groups;
  }
  function liveRows(groups) {
    return groups.map(group => '<div class="bf-group"><h4>' + esc(group.title) + '</h4>' + group.entries.map(entry => {
      const home = teamOf(entry.fixture.home), away = teamOf(entry.fixture.away), state = entryState(entry, minuteOf(entry));
      const index = live.entries.indexOf(entry);
      const focusable = Boolean(entry.match);
      const mine = () => entry.match ? index : null;
      return '<div class="bf-row' + (entry.match ? ' human' : '') + (live.focus === index ? ' focus' : '') + '"' + (focusable ? ' data-action="live-focus" data-value="' + index + '" role="button" tabindex="0"' : '') + '>' +
        '<span class="bf-venue">' + esc(home.stadium || 'Estádio') + ' | ' + entry.crowd.toLocaleString('pt-BR') + '</span>' + teamBar(home, 'home', '', mine('home')) +
        '<b class="bf-goal">' + state.hg + '</b><b class="bf-goal">' + state.ag + '</b>' + teamBar(away, 'away', '', mine('away')) + (entry.forfeit ? '<span class="bf-last">W.O. · elenco insuficiente</span>' : lastEvent(state.last)) + '</div>';
    }).join('') + '</div>').join('');
  }
  function statsTable(view) {
    const rows = [['posse de bola', view.home.possession + '%', view.away.possession + '%'], ['finalizações', view.home.shots, view.away.shots],
      ['no gol/fora', view.home.onTarget + '/' + view.home.offTarget, view.away.onTarget + '/' + view.away.offTarget], ['desarmes', view.home.tackles, view.away.tackles], ['passes errados', view.home.passErrors, view.away.passErrors]];
    return '<table class="bf-stats"><tbody>' + rows.map(([label, home, away]) => '<tr><td>' + home + '</td><th>' + label + '</th><td>' + away + '</td></tr>').join('') + '</tbody></table>';
  }
  function highlightLine(item) {
    const text = item.type === 'sub' ? esc(item.name) + ' ⇄ ' + esc(item.other) : item.type === 'goal' && item.other ? esc(item.name) + ' <small>(' + esc(item.other) + ')</small>' : esc(item.name);
    return '<li>' + eventIcon[item.type] + ' ' + text + ' ' + item.label + '′ - ' + halfLabel(item.half) + '</li>';
  }
  function featuredMarkup() {
    const entry = live.entries[live.focus];
    if (!entry?.match) return '';
    const home = teamOf(entry.fixture.home), away = teamOf(entry.fixture.away);
    const view = V2.liveView(entry.match);
    const humanSides = ['home', 'away'].filter(side => isHuman(entry.fixture[side]));
    const mine = () => live.focus;
    // Só o último lance do jogo, no lado do time que o fez: a lista inteira fazia o quadro crescer a cada evento.
    const last = view.highlights.at(-1);
    const list = side => '<ul class="bf-events">' + (last && last.side === side ? highlightLine(last) : '') + '</ul>';
    const stage = isSequential() ? live.panels[live.stage].matches : null;
    const mine2 = item => item.match && (!stage || stage.includes(live.entries.indexOf(item)));
    const tabs = live.entries.filter(mine2).length > 1 ? '<div class="bf-tabs">' + live.entries.map((item, index) => mine2(item) ?
      btn(esc(teamOf(item.fixture.home).name) + ' × ' + esc(teamOf(item.fixture.away).name), 'live-focus', index, live.focus === index ? 'small primary' : 'small') : '').join('') + '</div>' : '';
    return tabs + '<section class="bf-feature"><div class="bf-feature-head"><b>' + esc(compTitle(entry.fixture)) + '</b></div>' +
      '<div class="bf-score-line"><span class="bf-venue big">' + esc(home.stadium || 'Estádio') + '<small>' + entry.crowd.toLocaleString('pt-BR') + ' torcedores</small></span>' +
      crest(home, 'large') + teamBar(home, 'home', ' big', mine('home')) + '<b class="bf-score">' + view.home.goals + ' x ' + view.away.goals + '</b>' + teamBar(away, 'away', ' big', mine('away')) + crest(away, 'large') + statsTable(view) + '</div>' +
      '<div class="bf-feature-events">' + list('home') + list('away') + '</div>' +
      '<div class="bf-feature-actions">' + btn(icon('swap', 15) + (humanSides.length && !entry.match.finished ? ' Substituições e tática' : ' Ver escalações'), 'live-subs', live.focus, 'small primary') +
        '<small class="muted">Clique em qualquer time para ver a escalação' + (humanSides.length && !entry.match.finished ? ' · ' + humanSides.map(side => esc(teamOf(entry.fixture[side]).name) + ': ' + (V2.liveSquad(entry.match, side).ai ? 'assistente automático ligado' : 'você comanda')).join(' · ') : '') + '</small></div>' + '</section>';
  }
  // Substituições: titulares no campo, reservas em lista ao lado. Arrastar um sobre o outro (ou clicar em um e depois no outro) faz a troca.
  // Times da CPU aparecem só para consulta (escalação, banco e tática).
  function liveFormationName(value) {
    return String(value).startsWith('grade:') ? V2.formationName(String(value).slice(6).split(',').map(key => key.replace(/!$/, ''))) : String(value);
  }
  function subsSide(entry, side) {
    const clubId = entry.fixture[side], club = teamOf(clubId), human = isHuman(clubId) && !entry.match.finished && live.actor === side;
    const waiting = isHuman(clubId) && !entry.match.finished && !human ? coachOfSide(entry, side) : null;
    const squad = V2.liveSquad(entry.match, side), score = V2.liveView(entry.match)[side].goals;
    const skill = id => F(club.players.find(player => player.id === id)?.skill ?? '');
    const staged = onlineStaged(entry, side);
    const subs = [...squad.pending.filter(item => item.type === 'sub'), ...onlineQueuedSubs(entry, side), ...staged.map(x => ({ type: 'sub', inId: x.in, outId: x.out }))];
    const pendingIn = new Set(subs.map(item => item.inId)), pendingOut = new Set(subs.map(item => item.outId));
    const left = squad.subsLeft - subs.length;
    const stops = live.online && human ? onlineStops(entry, side) : null;
    const picked = id => live.pick === id && live.pickSide === side;
    const color = /^#[0-9a-f]{6}$/i.test(club.color) ? club.color : '#1c7f6c';
    // O melhor em campo do time ganha uma estrela (só depois de algum lance, para não marcar todo mundo com 6,0).
    const top = squad.onPitch.reduce((lead, item) => !lead || item.rating > lead.rating ? item : lead, null);
    const best = top && top.rating > 6 ? top.id : null;
    const pitch = squad.onPitch.map(item => {
      const open = human && !pendingOut.has(item.id);
      return '<button type="button" data-slot="' + esc(item.key) + '" class="bf-man' + (picked(item.id) ? ' active' : '') + (pendingOut.has(item.id) ? ' leaving' : '') + (item.injured ? ' hurt' : '') + (item.condition < 60 ? ' tired' : '') + '" style="' + spotStyle(item.x, 6 + pitchY(item.y) * .86) + '"' +
        (open ? ' data-action="live-pick" data-value="' + esc(side + '|' + item.id + '|pitch') + '" data-ldrag="' + esc(side + '|' + item.id + '|pitch') + '"' :
          // Quem vai sair ainda está em campo: pode trocar de posição (só arrastando), mas não recebe outra substituição.
          human && pendingOut.has(item.id) ? ' data-ldrag="' + esc(side + '|' + item.id + '|pitch') + '" data-leaving="1" tabindex="-1"' : ' tabindex="-1"') + '>' + shirt(item.slotPos === 'GOL' ? { color: '#2e3238' } : club) +
        '<i class="bf-nota ' + (item.rating >= 7 ? 'hi' : item.rating >= 6 ? 'mid' : 'lo') + (item.id === best ? ' best' : '') + '" title="Nota na partida">' + (item.id === best ? '★ ' : '') + item.rating.toFixed(1) + '</i>' +
        '<b>' + esc(shortName(item.player.name)) + (item.yellow ? ' <i class="card-y"></i>' : '') + (item.injured ? ' <i class="hurt-x">✚</i>' : '') + '</b><small>' +
        'F' + skill(item.id) + ' <span class="' + (item.condition < 60 ? 'lo' : item.condition < 80 ? 'mid' : '') + '">E' + item.condition + '</span></small></button>';
    }).join('');
    // Vagas livres da grade (as mesmas da Escalação), com o nome apagado na grama: soltar um titular nelas muda a posição dele.
    const slotsFree = human ? squad.free.map(spot => '<span class="bf-slot' + (spot.vacant ? ' vacant' : '') + (live.pick && live.pickSide === side && live.pickWhere === 'pitch' ? ' can' : '') + '" style="' + spotStyle(spot.x, 6 + pitchY(spot.y) * .86) + '"' +
      ' data-ldrag="' + esc(side + '|' + spot.key + '|slot') + '" data-action="live-pick" data-value="' + esc(side + '|' + spot.key + '|slot') + '" role="button" tabindex="-1" title="' + (spot.vacant ? 'Vaga vazia: leve um titular para ' : 'Levar um titular para ') + spot.label + '">' + spot.label + '</span>').join('') : '';
    const bench = squad.bench.map(item => {
      const open = human && !pendingIn.has(item.id) && left > 0;
      return '<button type="button" class="bf-sub' + (pendingIn.has(item.id) ? ' coming' : '') + (picked(item.id) ? ' active' : '') + (live.pick && live.pickSide === side && live.pickWhere === 'pitch' && open ? ' can' : '') + '"' +
        (open ? ' data-action="live-pick" data-value="' + esc(side + '|' + item.id + '|bench') + '" data-ldrag="' + esc(side + '|' + item.id + '|bench') + '"' : ' tabindex="-1"') + '>' +
        shirt(item.player.position === 'GOL' ? { color: '#2e3238' } : club) + '<b>' + esc(shortName(item.player.name)) + '</b><small>' + esc(item.player.position) + ' · F' + skill(item.id) +
        ' <span class="' + (item.condition < 60 ? 'lo' : item.condition < 80 ? 'mid' : '') + '">E' + item.condition + '</span></small></button>';
    }).join('');
    const current = (squad.pending.find(d => d.type === 'formation') || {}).value || squad.formation;
    const shapes = Object.keys(V2.formations);
    const select = (label, name, options, value) => '<label>' + label + '<select data-input="live-tactic" data-name="' + name + '" data-side="' + side + '">' + options.map(([key, text]) => option(String(key), text, String(value))).join('') + '</select></label>';
    const controls = human ? '<div class="bf-controls">' +
      select('Formação', 'formation', [...(shapes.includes(current) ? [] : [[current, liveFormationName(current) + ' (atual)']]), ...shapes.map(value => [value, value])], current) +
      select('Mentalidade', 'mentality', Object.entries(V2.mentalities), squad.mentality) +
      select('Estilo', 'style', Object.entries(V2.humanStyles), squad.style) +
      select('Marcação', 'intensity', [['Baixa', 'Leve'], ['Normal', 'Normal'], ['Alta', 'Forte']], squad.instructions.agressividade >= 4 ? 'Alta' : squad.instructions.agressividade <= 2 ? 'Baixa' : 'Normal') +
      select('Ataques', 'corridor', [[1, 'Pelo meio'], [2, 'Misto'], [3, 'Pelas laterais']], squad.instructions.corredor) +
      '<label class="check"><input type="checkbox" data-input="live-assistant" data-side="' + side + '"' + (squad.ai ? ' checked' : '') + '> Assistente faz as trocas</label></div>' :
      '<div class="bf-controls readonly"><span><small>Treinador</small>' + (waiting ? esc(waiting.name) + ' · aguarda a vez' : isHuman(clubId) ? 'Humano' : esc(career.clubs[clubId]?.manager?.name || 'CPU')) + '</span><span><small>Mentalidade</small>' + esc(V2.mentalities[squad.mentality] || '—') + '</span><span><small>Estilo</small>' + esc(V2.playStyles[squad.style] || '—') + '</span></div>';
    return '<section class="bf-side ' + side + (human ? ' human' : ' cpu') + '" style="--club:' + color + ';--club-ink:' + inkFor(color) + '">' +
      '<header class="bf-side-head">' + crest(club, 'large') + '<div><b>' + esc(club.name) + '</b><small>' + esc(liveFormationName(current)) + (human ? '' : waiting ? ' · vez de outro treinador' : ' · só consulta') + '</small></div><b class="bf-side-score">' + score + '</b></header>' +
      '<div class="bf-side-body"><div class="bf-bench" data-ldrop="' + side + '|bench"><div class="bf-bench-head"><span>Reservas</span><b>' + left + ' ' + (left === 1 ? 'troca' : 'trocas') + (stops ? ' · ' + stops.left + ' ' + (stops.left === 1 ? 'parada' : 'paradas') : '') + '</b></div>' + (bench || '<p class="muted">Sem reservas.</p>') + '</div>' +
      '<div class="bf-pitch' + (landPitch() ? ' horiz' : '') + '" data-ldrop="' + side + '|pitch"><span class="box top"></span><span class="box bottom"></span><span class="half"></span><span class="circle"></span>' + slotsFree + pitch + '</div></div>' + controls + '</section>';
  }
  // Online: barra das trocas preparadas (entram juntas numa parada só), ao lado do botão de voltar ao jogo.
  function stagedBar(entry) {
    return ['home', 'away'].map(side => {
      const staged = onlineStaged(entry, side);
      if (!staged.length) return '';
      const name = id => esc(shortName(entry.match.player(id)?.name || ''));
      return '<div class="bf-staged"><small><b>' + count(staged.length, 'troca preparada', 'trocas preparadas') + '</b> · entram juntas, numa parada só: ' + staged.map(x => name(x.out) + ' → ' + name(x.in)).join(', ') + '</small>' +
        btn('Confirmar ' + (staged.length > 1 ? staged.length + ' trocas' : 'troca'), 'live-subs-send', side, 'small primary') + btn('Desfazer', 'live-subs-undo', side, 'small') + '</div>';
    }).join('');
  }
  function subsMarkup() {
    const entry = live.entries[live.subs];
    const view = V2.liveView(entry.match), home = teamOf(entry.fixture.home);
    const humanHere = Boolean(live.actor) && !entry.match.finished;
    const pickName = live.pick ? entry.match.player(live.pick)?.name || '' : '';
    const hint = !humanHere || !live.pick ? '' : (live.pickWhere === 'pitch' ? 'Agora clique no reserva que entra no lugar de <b>' + esc(pickName) + '</b>, em outro titular para trocar de posição ou numa vaga livre do campo.' : 'Agora clique no titular que sai para <b>' + esc(pickName) + '</b> entrar.');
    if (landPitch()) {
      // Celular deitado: um time por vez (o seu primeiro), campo horizontal grande; o adversário fica a um toque.
      const own = live.actor || humanSidesOf(entry)[0] || 'home';
      const shown = live.mobSide || own, rival = shown === 'home' ? 'away' : 'home';
      return '<div class="bf-subs mland' + (live.actor ? ' turn-' + live.actor : '') + '">' + subsSide(entry, shown) + '<section class="bf-center">' + turnMarkup(entry) +
        '<div class="bf-mini"><b>' + esc(view.clock.label) + '</b><span>' + view.home.goals + ' × ' + view.away.goals + '</span><small>' + esc(view.clock.period) + '</small></div>' +
        (hint ? '<p class="hint">' + hint + '</p>' : '') + stagedBar(entry) +
        '<div class="bf-mland-btns">' + btn(shown === own ? 'Ver ' + esc(teamOf(entry.fixture[rival]).name) : 'Voltar ao meu time', 'live-view-side', shown === own ? rival : own, 'small') + btn(backLabel(), 'live-back', '', 'primary') + '</div></section></div>';
    }
    return '<div class="bf-subs' + (live.actor ? ' turn-' + live.actor : '') + '">' + subsSide(entry, 'home') + '<section class="bf-center">' + turnMarkup(entry) + '<div class="bf-clock"><b>' + view.clock.label + '</b><small>' + view.clock.period + '</small></div>' +
      '<div class="bf-scoreboard"><span>' + view.home.goals + '</span><i>×</i><span>' + view.away.goals + '</span></div>' +
      '<p class="bf-venue">' + esc(home.stadium || 'Estádio') + '<small>' + entry.crowd.toLocaleString('pt-BR') + ' torcedores</small></p>' + statsTable(view) +
      '<ul class="bf-events center">' + view.highlights.slice(-8).map(item => '<li class="' + item.side + '">' + highlightLine(item).slice(4, -5) + '</li>').join('') + '</ul>' +
      (hint ? '<p class="hint">' + hint + '</p>' : '') + stagedBar(entry) + btn(backLabel(), 'live-back', '', 'primary') + '</section>' + subsSide(entry, 'away') + '</div>';
  }
  // Quem está com a vez: personagem do treinador, clube, motivo da parada e a fila (confirmados, agora, aguardando).
  function turnMarkup(entry) {
    const coach = live.actor ? coachOfSide(entry, live.actor) : null;
    if (!coach) return '';
    const club = teamOf(entry.fixture[live.actor]);
    const sides = coachSides(entry);
    // Confronto direto aberto pelo treinador: troca de lado sem misturar as decisões.
    const switcher = !live.forced && sides.length > 1 ? '<div class="bf-turn-switch">' + sides.map(side => btn(esc(coachOfSide(entry, side).name), 'live-subs', live.subs + '|' + side, side === live.actor ? 'small primary' : 'small')).join('') + '</div>' : '';
    const strip = live.forced && live.batch.length > 1 ? '<ol class="bf-queue" aria-label="Fila de treinadores">' + [...live.batch].sort((a, b) => a.coach - b.coach || a.entry - b.entry).map(item => {
      const now = !item.done && item.entry === live.subs && item.side === live.actor;
      const who = career.coaches[item.coach];
      return '<li class="' + (item.done ? 'done' : now ? 'now' : 'wait') + '" title="' + esc(who.name + ' · ' + REASONS[item.reason]) + '"><i>' + (item.done ? '✓' : now ? '●' : '') + '</i>' + esc(who.name) + '</li>';
    }).join('') + '</ol>' : '';
    return '<div class="bf-turn" data-turn="' + (live.turnKey || 0) + '" style="--club:' + (/^#[0-9a-f]{6}$/i.test(club.color) ? club.color : '#1c7f6c') + '">' + coachFace(coach.name, club, 'large') +
      '<div><small>' + (live.forced ? esc(REASONS[live.reason] || 'Parada') + ' · vez de' : 'Treinador') + '</small><b>' + esc(coach.name) + '</b><small>' + esc(club.name) + '</small></div></div>' + switcher + strip;
  }
  function backLabel() {
    // Intervalo online: Voltar é o "Pronto" do treinador (o segundo tempo começa quando todos tocarem).
    if (!live.forced && live.online && online.live?.brk && live.subs !== null && live.entries[live.subs]?.match && onlineHeld(live.entries[live.subs].match, live.subs)) return '✓ Pronto para o 2º tempo';
    if (!live.forced) return '⚽ Voltar ao jogo';
    const next = [...live.queue].sort((a, b) => a.coach - b.coach || a.entry - b.entry)[0];
    return next ? '✓ Confirmar · vez de ' + esc(career.coaches[next.coach].name) : '✓ Confirmar e voltar ao jogo';
  }
  async function liveSwap(side, outId, inId) {
    const entry = live.entries[live.subs];
    live.pick = null; live.pickSide = null; live.pickWhere = null;
    // Online com a bola rolando: as trocas ficam preparadas e entram juntas (uma parada só, como no futebol).
    if (live.online && !onlineHeld(entry.match, live.subs)) {
      const staged = onlineStaged(entry, side), squad = V2.liveSquad(entry.match, side);
      const busy = [...squad.pending.filter(d => d.type === 'sub'), ...onlineQueuedSubs(entry, side)].length;
      if (staged.some(x => x.out === outId || x.in === inId)) { announce('Esse jogador já está numa troca preparada.', true); paintLive(); return; }
      if (squad.subsLeft - busy - staged.length <= 0) { announce('Sem substituições restantes.', true); paintLive(); return; }
      staged.push({ out: outId, in: inId });
      // Parada médica: a troca do lesionado vai na hora (com as outras preparadas), e o jogo volta.
      const med = online.live?.pause?.medical;
      if (med && med.entry === live.subs && med.side === side && outId === med.player) { await onlineSendStaged(side, entry); return; }
      announce('Troca preparada. Prepare as outras e toque em Confirmar: entram todas na mesma parada.');
      paintLive(); return;
    }
    try { await decide(entry, side, { sub: { out: outId, in: inId } }); }
    catch (error) { fail(error); }
    paintLive();
  }
  // Online: trocas preparadas (ainda não enviadas), as já marcadas no servidor e as paradas que sobram.
  function onlineStaged(entry, side) {
    if (!live?.online) return [];
    const key = live.entries.indexOf(entry) + '|' + side;
    return (live.staged ||= {})[key] ||= [];
  }
  function onlineQueuedSubs(entry, side) {
    if (!live?.online) return [];
    const index = live.entries.indexOf(entry);
    return (live.queues?.[index] || []).filter(d => d.side === side && d.change.sub && d.tick > entry.match.tick).map(d => ({ type: 'sub', inId: d.change.sub.in, outId: d.change.sub.out }));
  }
  function onlineStops(entry, side) {
    const match = entry.match, team = match.teams[side], max = match.rules.maxWindows || 3, index = live.entries.indexOf(entry);
    const at = tick => Math.ceil(tick / 60) * 60;
    const used = new Set([...(team.windows || []), ...(live.queues?.[index] || []).filter(d => d.side === side && d.change.sub && d.tick > match.tick).map(d => at(d.tick)),
      ...(match.pending(side).some(d => d.type === 'sub') ? [at(match.tick)] : [])]);
    return { left: Math.max(0, max - used.size), max };
  }
  async function onlineSendStaged(side, entry = live.entries[live.subs]) {
    const staged = onlineStaged(entry, side);
    if (!staged.length) return true;
    const subs = staged.splice(0);
    try { await decide(entry, side, subs.length === 1 ? { sub: subs[0] } : { subs }); return true; }
    catch (error) { fail(error); return false; }
    finally { paintLive(); }
  }
  async function livePlace(side, a, b) {
    const entry = live.entries[live.subs];
    const before = new Map([...document.querySelectorAll('#live .bf-man[data-ldrag]')].map(el => [el.dataset.ldrag, el.getBoundingClientRect()]));
    live.pick = null; live.pickSide = null; live.pickWhere = null;
    try { await decide(entry, side, { swap: [a, b] }); paintLive(); settleLive(before); }
    catch (error) { fail(error); paintLive(); }
  }
  // Titular levado para uma vaga livre: a formação muda só naquela vaga, e o jogador desliza até lá.
  async function liveMove(side, id, key) {
    const entry = live.entries[live.subs];
    const before = new Map([...document.querySelectorAll('#live .bf-man[data-ldrag]')].map(el => [el.dataset.ldrag, el.getBoundingClientRect()]));
    live.pick = null; live.pickSide = null; live.pickWhere = null;
    try {
      await decide(entry, side, { place: { id, key, immediate: true } });
      paintLive(); settleLive(before);
    } catch (error) { fail(error); }
    paintLive();
  }
  // Os dois jogadores deslizam para as vagas novas.
  function settleLive(before) {
    if (reduceMotion()) return;
    for (const el of document.querySelectorAll('#live .bf-man[data-ldrag]')) {
      const old = before.get(el.dataset.ldrag);
      if (!old) continue;
      const now = el.getBoundingClientRect(), dx = old.left - now.left, dy = old.top - now.top;
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1) continue;
      el.animate([{ translate: dx + 'px ' + dy + 'px' }, { translate: '0 0' }], { duration: 300, easing: 'cubic-bezier(.2,1.25,.4,1)' });
    }
  }
  function liveMain() {
    if (live.subs !== null) return subsMarkup();
    if (upLive() && mobileFocus() >= 0) return mobileMatchMarkup();
    if (splitView()) return splitMarkup();
    const minute = roundMinute();
    const groups = liveGroups();
    const sequential = isSequential();
    const filterable = groups.length > 1 && !sequential;
    const shown = sequential ? groups.filter(group => group.comp === live.panels[live.stage].comp) :
      live.filter === 'pais' ? groups.filter(group => group.mine || group.human) : live.filter === 'todos' ? groups : groups.filter(group => group.comp === live.filter);
    const featured = live.entries[live.focus]?.match;
    const clock = featured ? V2.liveClock(featured) : { label: live.done ? 'Fim de jogo' : minute + "'", period: live.done ? '' : (minute < 45 ? '1º' : '2º') + ' tempo', progress: minute / 90 };
    const options = [['pais', 'Meu país'], ['todos', 'Todas as competições'], ...groups.map(group => [group.comp, group.title])];
    const lead = live.entries[live.focus] || shown[0]?.entries[0];
    const heading = live.entries.some(entry => entry.match) ? (lead ? compTitle(lead.fixture) : 'Rodada') : 'Jogos importantes';
    return '<header class="bf-top"><div><small>' + calendarLine(live.week, { comp: lead?.fixture?.comp }) + ' · ' + career.year + '</small><h2>' + esc(heading) + '</h2></div>' + modeSwitch() +
      (filterable ? '<label class="bf-filter">Ver<select data-input="live-filter">' + options.map(([value, label]) => option(value, label, live.filter)).join('') + '</select></label>' : '') +
      '<div class="bf-clockbar"><span class="bar"><i style="width:' + Math.round((live.done ? 1 : clock.progress) * 100) + '%"></i></span><b>' + (live.done ? 'Fim de jogo' : clock.label + (clock.period ? ' - ' + clock.period : '')) + '</b></div></header>' +
      (sequential ? stagesMarkup() : '') + featuredMarkup() + '<div class="bf-list">' + (shown.length ? liveRows(shown) : '<p class="muted">Nenhum jogo desta competição na rodada.</p>') + '</div>';
  }
  /* ---------- tela dividida e etapas (uma liga por vez) ---------- */
  // Nome da etapa: o país vem primeiro (várias ligas se chamam "Primeira Divisão").
  function stageName(panel) {
    const fixture = live.entries[panel.matches[0]].fixture;
    if (fixture.cup) return career.cups[fixture.comp]?.name || 'Copa';
    const league = career.leagues[fixture.comp];
    const country = league ? career.definitions[league.country]?.name : '';
    return (country ? country + ' · ' : '') + (league?.name || 'Liga');
  }
  const humanSidesOf = entry => ['home', 'away'].filter(side => isHuman(entry.fixture[side]));
  // Treinador de um lado da partida (ordem de criação) e os lados humanos na ordem dos treinadores.
  const coachIndexOf = teamId => career.coaches.findIndex(coach => coach.clubId === teamId || (coach.nation && 'sel:' + coach.nation === teamId));
  // Online: cada aparelho comanda só o próprio time (os outros treinadores comandam os deles, cada um no seu aparelho).
  const coachSides = entry => humanSidesOf(entry).filter(side => !online || coachIndexOf(entry.fixture[side]) === online.index)
    .sort((a, b) => coachIndexOf(entry.fixture[a]) - coachIndexOf(entry.fixture[b]));
  const coachOfSide = (entry, side) => career.coaches[coachIndexOf(entry.fixture[side])] || null;
  /* Fila de intervenções: intervalos, expulsões e lesões que pedem o treinador. Cada treinador decide na sua vez
     (ordem de criação), numa janela só dele; a partida segue parada até a última confirmação. */
  const REASONS = { half: 'Intervalo', extra: 'Prorrogação', 'extra-half': 'Intervalo da prorrogação', red: 'Cartão vermelho', injury: 'Jogador lesionado' };
  function queueIntervention(index, side, reason) {
    if (live.replay || live.online) return; // online: o servidor dita intervalo e paradas; nada para o jogo de um aparelho só
    const coach = coachIndexOf(live.entries[index].fixture[side]);
    if (coach < 0) return;
    const same = live.queue.find(item => item.entry === index && item.side === side);
    if (same) {
      if (same.reason === 'half' || same.reason.startsWith('extra')) return;
      same.reason = reason;
      const shown = live.batch.find(item => !item.done && item.entry === index && item.side === side);
      if (shown) shown.reason = reason;
      return;
    }
    if (live.subs === index && live.actor === side && live.forced) return;
    live.queue.push({ entry: index, side, reason, coach });
    if (!live.batch.length) live.batchId = (live.batchId || 0) + 1; // nova parada (as janelas dela formam uma fila)
    live.batch.push({ entry: index, side, reason, coach, done: false });
  }
  // Intervalo, expulsão ou lesão só abrem quando a partida na tela chegou nelas: sem isso o intervalo abria com a
  // animação ainda no 42' e, ao voltar, o primeiro tempo continuava. Tela fora de vista ou travada não segura o jogo.
  function interventionReady() {
    const next = [...live.queue].sort((a, b) => a.coach - b.coach || a.entry - b.entry)[0];
    const mm = live.mms?.find(item => item.index === next.entry && item.root.isConnected);
    if (!mm || document.hidden || (mm.dir.caughtUp && mm.dir.seen >= live.entries[next.entry].match.events.length)) { live.showWait = null; return true; }
    live.showWait ||= performance.now();
    if (performance.now() - live.showWait > 20000) { live.showWait = null; return true; }
    return false;
  }
  function openIntervention() {
    live.queue.sort((a, b) => a.coach - b.coach || a.entry - b.entry);
    const next = live.queue.shift();
    if (!next) return false;
    Object.assign(live, { mobSide: null, subs: next.entry, actor: next.side, reason: next.reason, forced: true, resumePaused: false, paused: true, pick: null, pickSide: null, pickWhere: null, advancedSide: null, turnKey: (live.turnKey || 0) + 1 });
    const entry = live.entries[next.entry], coach = coachOfSide(entry, next.side);
    const message = { half: 'Intervalo! Faça as substituições e ajustes para o segundo tempo.', extra: 'Empate no confronto. Prepare o time para a prorrogação.', 'extra-half': 'Intervalo da prorrogação. Confira o time.',
      red: 'Cartão vermelho. Confira a escalação.', injury: 'Jogador lesionado. Confira as substituições.' }[next.reason];
    announce((coach ? 'Vez de ' + coach.name + ' (' + teamOf(entry.fixture[next.side]).name + '). ' : '') + message);
    return true;
  }
  function closeSubs() {
    const done = live.batch.find(item => !item.done && item.entry === live.subs && item.side === live.actor);
    if (live.forced && done) done.done = true;
    live.pick = null; live.pickSide = null; live.pickWhere = null; live.advancedSide = null;
    if (openIntervention()) { saveLiveProgress(true); return; }
    const resume = live.forced || live.online ? false : Boolean(live.resumePaused);
    const breakEntry = live.online ? live.entries[live.subs] : null;
    Object.assign(live, { subs: null, actor: null, reason: null, forced: false, batch: [], paused: resume });
    if (breakEntry && online.live?.brk && onlineHeld(breakEntry.match, live.entries.indexOf(breakEntry))) onlineAsk({ t: 'break-ready' }, 'Pronto para o segundo tempo. Esperando os outros treinadores.');
    saveLiveProgress(true);
  }
  const stageCoaches = panel => [...new Set(panel.matches.flatMap(index => humanSidesOf(live.entries[index]).flatMap(side => coachesOf(live.entries[index].fixture[side]).map(coach => coach.name))))].join(', ');
  function modeSwitch() {
    if (live.panels.length < 2) return '';
    const mode = liveLayout();
    const item = (value, glyph, label) => '<button type="button" role="radio" aria-checked="' + (mode === value) + '" class="' + (mode === value ? 'on' : '') + '" data-action="live-layout" data-value="' + value + '">' + glyph + '<span>' + label + '</span></button>';
    return '<div class="sp-mode" role="radiogroup" aria-label="Como mostrar a rodada">' +
      item('dividida', '<svg viewBox="0 0 16 16" aria-hidden="true"><rect x="1" y="2" width="6" height="5" rx="1"/><rect x="9" y="2" width="6" height="5" rx="1"/><rect x="1" y="9" width="6" height="5" rx="1"/><rect x="9" y="9" width="6" height="5" rx="1"/></svg>', 'Tela dividida') +
      item('sequencial', '<svg viewBox="0 0 16 16" aria-hidden="true"><rect x="1" y="2" width="14" height="3" rx="1"/><rect x="1" y="7" width="14" height="3" rx="1" opacity=".55"/><rect x="1" y="12" width="14" height="2" rx="1" opacity=".3"/></svg>', 'Uma liga por vez') + '</div>';
  }
  // Etapas do modo Brasfoot: as ligas encerradas (com o placar dos treinadores), a da vez e as que esperam.
  function stagesMarkup() {
    return '<nav class="sq-steps" aria-label="Ligas da rodada">' + live.panels.map((panel, n) => {
      const over = panelOver(panel), now = n === live.stage && !over;
      const scores = over ? panel.matches.map(index => { const view = V2.liveView(live.entries[index].match); return view.home.goals + '×' + view.away.goals; }).join(' · ') : '';
      return '<span class="sq-step' + (now ? ' now' : over ? ' over' : '') + '"><i>' + (over ? '✓' : n + 1) + '</i><b>' + esc(stageName(panel)) + '</b><small>' + esc(stageCoaches(panel)) +
        (over ? ' · ' + scores : now ? ' · ao vivo' : ' · aguardando') + '</small></span>';
    }).join('') + '</nav>';
  }
  // Grade da tela dividida: até 3 lado a lado; de 4 em diante, duas fileiras (a de cima com um a mais quando é ímpar).
  function splitGrid(count) {
    if (count <= 3) return { cols: count, spans: Array(count).fill(1) };
    const top = Math.ceil(count / 2), bottom = count - top;
    if (top === bottom) return { cols: top, spans: Array(count).fill(1) };
    return { cols: top * bottom, spans: Array.from({ length: count }, (_, n) => n < top ? bottom : top) };
  }
  // Cartão do jogo de um treinador: técnico, placar grande, relógio, posse, finalizações e o último lance.
  function coachCard(index) {
    const entry = live.entries[index], match = entry.match;
    const view = V2.liveView(match), clock = V2.liveClock(match);
    const home = teamOf(entry.fixture.home), away = teamOf(entry.fixture.away);
    const sides = humanSidesOf(entry), lead = teamOf(entry.fixture[sides[0] || 'home']);
    const names = sides.flatMap(side => coachesOf(entry.fixture[side]).map(coach => coach.name)).join(' × ');
    const colorOf = club => /^#[0-9a-f]{6}$/i.test(club.color) ? club.color : '#1c7f6c';
    const last = view.highlights.at(-1);
    const state = match.finished ? 'over' : match.phase === 'half_time' ? 'break' : 'on';
    const waits = live.queue.some(item => item.entry === index);
    const scored = entry.goalTick != null && live.tick - entry.goalTick < 25 * TICKS_PER_FRAME * live.speed && !match.finished;
    const canAct = sides.length && !match.finished;
    // No fim, o resultado do treinador aparece junto do relógio (vitória, empate ou derrota).
    const own = sides.length === 1 ? view[sides[0]].goals - view[sides[0] === 'home' ? 'away' : 'home'].goals : null;
    const result = match.finished && own !== null ? '<em class="sp-result ' + (own > 0 ? 'win' : own < 0 ? 'loss' : 'draw') + '">' + (own > 0 ? 'Vitória' : own < 0 ? 'Derrota' : 'Empate') + '</em>' : '';
    const side = (club, key, goals) => '<span class="sp-side ' + key + (sides.includes(key) ? ' mine' : '') + '"' + ' data-action="live-subs" data-value="' + index + '|' + key + '" role="button" tabindex="0" title="' + (sides.includes(key) ? 'Substituições e tática' : 'Ver escalação') + '">' +
      crest(club, 'large') + '<span class="sp-name">' + esc(club.name) + '</span></span>';
    return '<article class="sp-card ' + state + (waits ? ' needs' : '') + (scored ? ' scored' : '') + '" style="--club:' + colorOf(lead) + ';--home:' + colorOf(home) + ';--away:' + colorOf(away) + '">' +
      '<header class="sp-coach">' + coachFace(names.split(' × ')[0], lead, 'large') + '<div><b>' + esc(names || lead.name) + '</b><small>' + esc(lead.name) + '</small></div>' +
        '<span class="sp-clock"><b>' + esc(clock.label) + '</b>' + (clock.period ? '<small>' + esc(clock.period) + '</small>' : '') + result + '</span></header>' +
      '<div class="sp-score">' + side(home, 'home') + '<span class="sp-nums"><b>' + view.home.goals + '</b><i>×</i><b>' + view.away.goals + '</b></span>' + side(away, 'away') + '</div>' +
      '<div class="sp-progress"><i style="width:' + Math.round(clock.progress * 100) + '%"></i></div>' +
      '<div class="sp-stats" title="Posse de bola e finalizações"><span>' + view.home.possession + '%</span><span class="sp-poss"><i style="width:' + view.home.possession + '%"></i></span><span>' + view.away.possession + '%</span>' +
        '<span class="sp-shots">finalizações <b>' + view.home.shots + ' × ' + view.away.shots + '</b></span></div>' +
      '<footer class="sp-foot"><span class="sp-last">' + (scored ? '<b class="sp-goal">GOL</b> ' : '') + (last ? eventIcon[last.type] + ' ' + esc(last.name) + ' <small>' + last.label + '′ · ' + halfLabel(last.half) + '</small>' : '<small>Sem lances importantes ainda.</small>') + '</span>' +
        btn(icon('swap', 14) + (canAct ? ' Substituições' : ' Escalações'), 'live-subs', index, 'small' + (canAct ? ' primary' : '')) + '</footer></article>';
  }
  function panelRows(panel) {
    const human = new Set(panel.matches);
    return live.entries.map((entry, index) => [entry, index]).filter(([entry]) => entry.panel === live.panels.indexOf(panel)).map(([entry, index]) => {
      const home = teamOf(entry.fixture.home), away = teamOf(entry.fixture.away), state = entryState(entry, minuteOf(entry));
      const mine = human.has(index) ? index : null;
      return '<div class="sp-row' + (human.has(index) ? ' human' : '') + '">' + teamBar(home, 'home', '', mine) + '<b class="bf-goal">' + state.hg + '</b><b class="bf-goal">' + state.ag + '</b>' + teamBar(away, 'away', '', mine) + '</div>';
    }).join('');
  }
  function splitClock() {
    const open = live.panels.find(panel => !panelOver(panel));
    const clock = open ? V2.liveClock(live.entries[open.matches[0]].match) : { label: 'Fim de jogo', period: '', progress: 1 };
    return '<span class="bar"><i style="width:' + Math.round(clock.progress * 100) + '%"></i></span><b>' + esc(clock.label) + (clock.period ? ' - ' + clock.period : '') + '</b>';
  }
  // Partes da tela dividida que mudam a cada quadro (relógio, cartões e listas): trocadas uma a uma.
  function splitParts() {
    const parts = { clock: splitClock() };
    live.panels.forEach((panel, n) => {
      if (live.expanded != null && live.expanded !== n) return;
      parts['cards-' + n] = panel.matches.map(coachCard).join('');
      parts['rows-' + n] = panelRows(panel);
    });
    return parts;
  }
  function splitMarkup() {
    const parts = splitParts();
    live.parts = parts;
    const shown = live.panels.map((panel, n) => n).filter(n => live.expanded == null || live.expanded === n);
    const grid = live.expanded != null ? { cols: 1, spans: [1] } : splitGrid(shown.length);
    const count = live.panels.length;
    // Os painéis entram em cascata só na primeira vez (pausar ou mudar a velocidade redesenha a tela).
    const enter = !live.splitShown && !reduceMotion();
    live.splitShown = true;
    return '<header class="bf-top sp-top"><div><small>' + calendarLine(live.week) + ' · ' + career.year + '</small><h2>Rodada ao vivo <span>· ' + count + ' ligas com treinador</span></h2></div>' + modeSwitch() +
      '<div class="bf-clockbar" data-part="clock">' + parts.clock + '</div></header>' +
      '<div class="sp-grid' + (count >= 7 && live.expanded == null ? ' dense' : '') + (shown.length > 3 ? ' two' : '') + '" style="--cols:' + grid.cols + ';--rows:' + (grid.cols === 1 || shown.length <= 3 ? 1 : 2) + '">' + shown.map((n, k) => {
        const panel = live.panels[n], first = live.entries[panel.matches[0]];
        return '<section class="sp-panel' + (panelOver(panel) ? ' over' : '') + (enter ? ' enter' : '') + '" style="grid-column:span ' + grid.spans[k] + ';--i:' + k + '">' +
          '<div class="sp-cards" data-part="cards-' + n + '">' + parts['cards-' + n] + '</div>' +
          '<div class="sp-comp"><b>' + esc(compTitle(first.fixture)) + '</b>' +
            (count > 1 ? '<button type="button" class="sp-expand" data-action="live-expand" data-value="' + (live.expanded === n ? '' : n) + '" title="' + (live.expanded === n ? 'Voltar a todos' : 'Ver em tela cheia') + '">' + (live.expanded === n ? '◂ Todos' : UI_ICON.expand) + '</button>' : '') + '</div>' +
          '<div class="sp-rows" data-part="rows-' + n + '">' + parts['rows-' + n] + '</div></section>';
      }).join('') + '</div>';
  }
  // Cada painel abre com o jogo do treinador no meio da lista.
  function centerPanels() {
    if (!live || live.subs !== null || !splitView()) return;
    live.centeredPanels ||= new Set();
    for (const box of document.querySelectorAll('#live .sp-rows')) {
      if (live.centeredPanels.has(box.dataset.part)) continue;
      const row = box.querySelector('.sp-row.human');
      if (!row) continue;
      live.centeredPanels.add(box.dataset.part);
      if (box.scrollHeight <= box.clientHeight) continue;
      const area = box.getBoundingClientRect(), place = row.getBoundingClientRect();
      box.scrollTop += place.top - area.top - (area.height - place.height) / 2;
    }
  }
  /* ---------- UltraPitch 2D + MultiView: as partidas dos treinadores desenhadas no estádio ----------
     Celular: sempre. PC: quando a Tela de jogo está em "UltraPitch 2D" (o Clássico continua o padrão).
     Cada partida distinta com treinador humano vira um painel (dois treinadores no mesmo jogo = um painel só), todos
     visíveis e animados ao mesmo tempo numa grade (1 cheio, 2 lado a lado, 3 adaptável, 4 em 2×2, 5 em 3+2).
     O motor decide; o diretor do campinho (src/pitch2d.js) coreografa; o UltraPitch (src/ultrapitch.js) desenha.
     Placar, narração e estatísticas só mostram um lance quando a animação chega nele (reveal). */
  const mobileLive = () => Boolean(document.documentElement.dataset.mob);
  const upLive = () => Boolean(window.UltraPitch?.active());
  const humanTeams = () => new Set(career.coaches.flatMap(coach => [coach.clubId, coach.nation && 'sel:' + coach.nation].filter(Boolean)));
  // Partidas distintas da rodada com treinador humano (as que já acabaram continuam na grade até o fim da rodada).
  // Celular: um treinador só (carreira nova) e uma tela só (saves antigos com mais treinadores mostram o jogo em destaque).
  function coachLimit() { return document.documentElement.dataset.mob ? 1 : V2.MAX_COACHES; }
  function upMatches() {
    const list = live.upDistinct ||= UltraPitch.distinctMatches(live.entries.map(entry => entry.match ? entry : null), humanTeams());
    if (document.documentElement.dataset.mob && list.length > 1) return [list.includes(live.focus) ? live.focus : list[0]];
    const order = live.upOrder?.filter(index => list.includes(index)) || [];
    return [...order, ...list.filter(index => !order.includes(index))];
  }
  const mobileMatches = () => upMatches();
  function mobileFocus() {
    const list = upMatches();
    return list.includes(live.focus) ? live.focus : list[0] ?? -1;
  }
  const clubColor = club => /^#[0-9a-f]{6}$/i.test(club.color) ? club.color : '#1c7f6c';
  const teamAbbr = club => (club.short || club.abbr || UltraPitch.shortName(club.name)).slice(0, 3).toUpperCase();
  // Modelo do estádio (arquitetura, público, cores, clima, horário) de uma partida: guardado por rodada.
  function upModel(index) {
    live.upModels ||= {};
    if (live.upModels[index]) return live.upModels[index];
    const entry = live.entries[index], home = teamOf(entry.fixture.home), away = teamOf(entry.fixture.away);
    const derby = home.country === away.country && ((home.city && home.city === away.city) || (home.state && home.state === away.state && home.division === 1 && away.division === 1));
    const final = entry.fixture.cup && /final/i.test(entry.fixture.stage || '') && !/oitavas|quartas|semi/i.test(entry.fixture.stage || '');
    const capacity = home.capacity || (V2.capacityOf ? V2.capacityOf(home) : 20000);
    const model = UltraPitch.stadiumFor(home, away, { capacity, crowd: entry.crowd ?? capacity * .6, big: Boolean(final || derby), week: live.week, homeLook: kitColors(home), awayLook: kitColors(away), arena: home.guest || String(home.id).startsWith('sel:') ? null : { ...V2.arenaOf(home), works: home.upgrade || home.works || null, custom: Boolean(home.arena) }, stadiumName: home.stadium });
    model.label = final ? 'Final' : derby ? 'Clássico' : '';
    // Técnicos na área técnica: o treinador atual de cada time (o do jogador na carreira, ou o da CPU).
    const coachName = team => {
      const id = String(team.id || ''), human = career.coaches.find(coach => id.startsWith('sel:') ? coach.nation === id.slice(4) : coach.clubId === team.id);
      return human?.name || team.manager?.name || 'Técnico do ' + UltraPitch.shortName(team.name);
    };
    model.coaches = { home: coachName(home), away: coachName(away) };
    // Clima da arquibancada: relação da torcida com o clube do treinador humano (carreira).
    const office = career.coaches.find(coach => coach.clubId === home.id)?.office;
    model.fans = office?.clubId === home.id ? office.fans : null;
    return (live.upModels[index] = model);
  }
  /* Painéis flutuantes de cada partida (titulares ao vivo, estatísticas, lances): abrem e fecham pela barra, arrastam pelo título.
     Padrão: estatísticas e lances abertos; titulares abertos só com até 2 jogos no PC (no celular e em grades cheias, por toque). */
  function upFloats(index) {
    live.upFloat ||= {};
    const crowded = upMatches().length > 2 || Boolean(document.documentElement.dataset.mob), cfg = UltraPitch.get();
    const saved = live.upFloat[index] || {};
    const one = (name, on) => ({ on: saved[name]?.on ?? on, forced: saved[name]?.on === true, x: saved[name]?.x ?? null, y: saved[name]?.y ?? null });
    const duel = humanSidesOf(live.entries[index]).length > 1;
    return { xi: one('xi', !crowded || duel), ...(duel ? { xiB: one('xiB', true) } : {}), stats: one('stats', cfg.showStats), feed: one('feed', cfg.showFeed) };
  }
  function upXiSide(index) {
    const chosen = live.upXi?.[index];
    if (chosen) return chosen;
    return humanSidesOf(live.entries[index])[0] || 'home';
  }
  function upFloatSet(index, name, patch) {
    live.upFloat ||= {};
    const now = upFloats(index)[name];
    live.upFloat[index] = { ...live.upFloat[index], [name]: { on: now.on, x: now.x, y: now.y, ...live.upFloat[index]?.[name], ...patch } };
  }
  // Mostrar/esconder sem refazer o painel (a partida e o desenho continuam rodando).
  function upFloatApply(index) {
    const panel = document.querySelector('#live .upx[data-mm="' + index + '"]'), floats = upFloats(index);
    if (!panel) return;
    for (const [name, f] of Object.entries(floats)) {
      const node = panel.querySelector('[data-float="' + name + '"]'), toolBtn = panel.querySelector('[data-action="up-float"][data-value="' + index + '|' + name + '"]');
      if (node) { node.hidden = !f.on; if (f.forced) node.dataset.on = '1'; else delete node.dataset.on; }
      toolBtn?.classList.toggle('on', f.on); toolBtn?.setAttribute('aria-pressed', String(f.on));
      if (f.on && node && umx && !reduceMotion()) { try { umx.animate(node, { opacity: 1, scale: 1 }, { spring: 'snappy', from: { opacity: 0, scale: .94 } }); } catch { /* sem animação */ } }
    }
    const mm = live.mms?.find(item => item.index === index);
    if (mm) { mm.xiKey = ''; mm.stats = ''; mm.feedLen = -1; mm.avoidAt = 0; mobilePaintOne(mm); }
  }
  // Arrastar um painel flutuante pelo título (posição guardada em % do quadro, vale para a rodada inteira).
  function upFloatDrag(event) {
    const head = event.target.closest?.('[data-float-drag]');
    if (!head || event.target.closest('button') || event.button > 0) return;
    const node = head.parentElement, stage = node.closest('.upx-stage'), panel = node.closest('.upx');
    if (!stage || !panel) return;
    event.preventDefault();
    const box = stage.getBoundingClientRect(), start = node.getBoundingClientRect(), dx = event.clientX - start.left, dy = event.clientY - start.top;
    node.classList.add('dragging');
    head.setPointerCapture?.(event.pointerId);
    const place = (x, y) => {
      const left = Math.max(0, Math.min(box.width - start.width, x - box.left - dx)), top = Math.max(0, Math.min(box.height - start.height, y - box.top - dy));
      Object.assign(node.style, { left: left + 'px', top: top + 'px', right: 'auto', bottom: 'auto' });
      return [left / box.width * 100, top / box.height * 100];
    };
    let last = null;
    const move = ev => { last = place(ev.clientX, ev.clientY); };
    const up = () => {
      head.removeEventListener('pointermove', move); head.removeEventListener('pointerup', up); head.removeEventListener('pointercancel', up);
      node.classList.remove('dragging');
      if (last) upFloatSet(Number(panel.dataset.mm), node.dataset.float, { x: +last[0].toFixed(2), y: +last[1].toFixed(2) });
    };
    head.addEventListener('pointermove', move); head.addEventListener('pointerup', up); head.addEventListener('pointercancel', up);
  }
  // Titulares ao vivo: posição, número, nome, energia e nota (a mesma conta da nota final do motor).
  function upXiPaint(mm) {
    if (mm.el.xiB) { upXiList(mm, 'xi', 'home'); upXiList(mm, 'xiB', 'away'); }
    else upXiList(mm, 'xi', upXiSide(mm.index));
  }
  function upXiList(mm, name, side) {
    const list = mm.el[name], node = list?.closest('.upx-float');
    if (!list || !node || node.hidden) return;
    const match = live.entries[mm.index].match;
    const key = side + '|' + match.tick + '|' + match.events.length, now = performance.now();
    mm.xiKeys ||= {}; mm.xiAts ||= {};
    if (mm.xiKey === '') { mm.xiKeys = {}; mm.xiKey = null; }
    const last = mm.xiKeys[name] || '';
    if (key === last || (mm.xiAts[name] && now - mm.xiAts[name] < 900 && last.startsWith(side + '|'))) return;
    mm.xiKeys[name] = key; mm.xiAts[name] = now;
    const squad = V2.liveSquad(match, side);
    const rows = squad.onPitch.slice().sort((a, b) => a.slot - b.slot);
    const tone = value => value >= 7.5 ? 'top' : value >= 6.8 ? 'good' : value >= 6 ? 'mid' : 'low';
    list.innerHTML = rows.map(item => '<li' + (item.injured ? ' class="hurt"' : '') + '><i class="upx-pos">' + esc(item.slotPos || '') + '</i><b>' + (item.player?.number || item.slot + 1) + '</b>' +
      '<span>' + esc(shortName(item.player?.name || '')) + (item.yellow ? ' <i class="upx-card y"></i>' : '') + (item.injured ? ' ✚' : '') + '</span>' +
      '<em class="upx-energy" style="--v:' + item.condition + '%" data-low="' + (item.condition < 55 ? 1 : 0) + '"><i></i><small>' + item.condition + '</small></em>' +
      '<strong class="upx-rate ' + tone(item.rating) + '">' + item.rating.toFixed(1) + '</strong></li>').join('') +
      '<li class="upx-xi-foot"><small>' + count(squad.subsLeft, 'troca restante', 'trocas restantes') + (live.online && coachIndexOf(live.entries[mm.index].fixture[side]) === online?.index ? ' · ' + count(onlineStops(live.entries[mm.index], side).left, 'parada', 'paradas') : '') + '</small></li>';
  }
  function upPanelMarkup(index, area) {
    const entry = live.entries[index], model = upModel(index);
    const home = teamOf(entry.fixture.home), away = teamOf(entry.fixture.away), sides = humanSidesOf(entry), cfg = UltraPitch.get();
    const homeColor = model.kits.home, visitor = model.kits.away;
    const coach = side => career.coaches.find(item => item.clubId === entry.fixture[side] || (item.nation && 'sel:' + item.nation === entry.fixture[side]));
    const team = (club, key) => '<span class="upx-team ' + key + (sides.includes(key) ? ' mine' : '') + '"><i class="upx-chip" style="background:' + (key === 'home' ? homeColor : visitor) + '"></i>' +
      crest(club, 'tiny') + '<b title="' + esc(club.name) + '">' + esc(teamAbbr(club)) + '</b></span>';
    // Confronto direto: dois controles, um para cada treinador (cada um só mexe no próprio time).
    const controls = sides.length ? sides.map(side => btn(icon('swap', 14) + ' ' + (sides.length > 1 ? esc(coach(side)?.name || (side === 'home' ? 'Mandante' : 'Visitante')) + ' · ' : '') + 'Substituições e tática' + (sides.length > 1 ? ' ' + esc(teamAbbr(teamOf(entry.fixture[side]))) : ''),
      'live-subs', index + '|' + side, 'small primary')).join('') : btn(icon('swap', 14) + ' Escalações', 'live-subs', index, 'small');
    const floats = upFloats(index), muted = UltraPitch.get().audio.master <= 0;
    const tool = (name, glyph, title) => '<button type="button" class="upx-icon' + (floats[name].on ? ' on' : '') + '" data-action="up-float" data-value="' + index + '|' + name + '" aria-pressed="' + floats[name].on + '" title="' + title + '">' + glyph + '</button>';
    const box = (name, title, head, body) => { const f = floats[name]; return '<div class="upx-float upx-' + name + '" data-float="' + name + '"' + (f.on ? '' : ' hidden') + (f.forced ? ' data-on="1"' : '') +
      (f.x != null ? ' style="left:' + f.x + '%;top:' + f.y + '%;right:auto;bottom:auto"' : '') + '><header class="upx-fhead" data-float-drag="' + name + '" title="Arraste para mover"><b><i aria-hidden="true">⠿</i> ' + title + '</b>' + head +
      '<button type="button" class="upx-fx" data-action="up-float" data-value="' + index + '|' + name + '|0" aria-label="Fechar ' + title + '">✕</button></header>' + body + '</div>'; };
    const xiSide = upXiSide(index);
    const xiHead = '<span class="upx-ftabs">' + ['home', 'away'].map(key => '<button type="button" class="' + (xiSide === key ? 'on' : '') + '" data-action="up-xi" data-value="' + index + '|side|' + key + '">' + esc(teamAbbr(key === 'home' ? home : away)) + '</button>').join('') + '</span>';
    const venue = esc(home.stadium || 'Estádio') + ' · ' + Number(entry.crowd || 0).toLocaleString('pt-BR') + ' torcedores';
    const style = '--home:' + homeColor + ';--home-ink:' + inkFor(homeColor) + ';--away:' + visitor + ';--away-ink:' + inkFor(visitor) + ';--up-accent:' + cfg.accent + ';--up-panel:' + cfg.panelOpacity + ';--up-font:' + cfg.fontScale +
      (area ? ';grid-area:' + area[1] + ' / ' + area[0] + ' / span ' + area[3] + ' / span ' + area[2] : '');
    return '<section class="upx score-' + cfg.scorePos + (sides.length > 1 ? ' duel' : '') + '" data-mm="' + index + '" data-up-panel="' + index + '" style="' + style + '">' +
      '<div class="upx-stage" data-mm="field"><canvas class="upx-canvas" data-mm="canvas" aria-label="Partida ' + esc(home.name) + ' x ' + esc(away.name) + '" role="img"></canvas>' +
        '<div class="upx-score" draggable="true" data-up-drag="' + index + '" title="Arraste para reorganizar"><span class="upx-clock" data-mm="clock"></span>' + team(home, 'home') + '<b class="upx-goals" data-mm="score"></b>' + team(away, 'away') +
          '<i class="upx-prog"><i data-mm="progress"></i></i></div>' +
        (sides.length > 1
          // Confronto direto: um painel para cada treinador, preso ao próprio time (mandante à esquerda, visitante à direita).
          ? ['home', 'away'].map(key => box(key === 'home' ? 'xi' : 'xiB', esc(coach(key)?.name || (key === 'home' ? 'Mandante' : 'Visitante')) + ' · ' + esc(teamAbbr(key === 'home' ? home : away)),
              '<i class="upx-chip" style="background:' + (key === 'home' ? homeColor : visitor) + '"></i>', '<div class="upx-xi-cols"><span>Jogador</span><span>Energia</span><span>Nota</span></div><ol class="upx-xi-list" data-mm="' + (key === 'home' ? 'xi' : 'xiB') + '"></ol>')).join('')
          : box('xi', 'Titulares ao vivo', xiHead, '<div class="upx-xi-cols"><span>Jogador</span><span>Energia</span><span>Nota</span></div><ol class="upx-xi-list" data-mm="xi"></ol>')) +
        box('stats', 'Estatísticas', '', '<div class="upx-stats-body" data-mm="stats"></div>') +
        box('feed', 'Lances', '', '<ol class="upx-feed-list" data-mm="feed" aria-label="Lances"></ol>') +
        '<div class="mm-bubble" data-mm="bubble"></div><div class="mm-banner" data-mm="banner"></div><div class="mm-lower" data-mm="lower" aria-live="polite"></div>' +
        '<div class="upx-bar"><small class="upx-comp">' + (model.label ? '<em>' + model.label + '</em> ' : '') + esc(compTitle(entry.fixture)) + ' · ' + venue + '</small>' +
          '<span class="upx-ctl"><span class="upx-tools">' + tool('xi', UI_ICON.xi, 'Titulares ao vivo: energia e nota') + tool('stats', UI_ICON.stats, 'Estatísticas da partida') + tool('feed', UI_ICON.feed, 'Lances') +
            '<button type="button" class="upx-icon" data-action="up-mute" title="' + (muted ? 'Ligar o som' : 'Desligar o som') + '">' + (muted ? UI_ICON.mute : UI_ICON.sound) + '</button></span>' + (upMatches().length > 1 ? '<button type="button" class="upx-icon" data-action="up-feature" data-value="' + index + '" title="Destacar este jogo (os outros continuam visíveis)">' + (live.upFeature === index ? UI_ICON.shrink : UI_ICON.expand) + '</button>' : '') + controls + '</span></div>' +
      '</div></section>';
  }
  function mobileMatchMarkup() {
    const list = upMatches(), portrait = document.documentElement.dataset.mob === 'port' || (!mobileLive() && innerHeight > innerWidth * 1.1);
    let layout = UltraPitch.gridLayout(list.length, portrait);
    // Destaque: um jogo maior e os outros numa coluna ao lado (todos continuam visíveis e animados).
    const featured = list.length > 1 && list.includes(live.upFeature) ? live.upFeature : null;
    let ordered = list;
    if (featured != null) {
      ordered = [featured, ...list.filter(index => index !== featured)];
      const others = list.length - 1;
      layout = portrait ? { cols: 6, rows: others + 2, areas: [[1, 1, 6, 2], ...ordered.slice(1).map((_, i) => [1, 3 + i, 6, 1])] }
        : { cols: 6, rows: others, areas: [[1, 1, 4, others], ...ordered.slice(1).map((_, i) => [5, 1 + i, 2, 1])] };
    }
    return '<div class="upx-grid n' + list.length + (portrait ? ' port' : '') + '" style="--cols:' + layout.cols + ';--rows:' + layout.rows + '">' +
      ordered.map((index, i) => upPanelMarkup(index, layout.areas[i])).join('') + '</div>';
  }
  function mobileMount() {
    const roots = [...document.querySelectorAll('#live .upx')];
    if (!live) return;
    for (const old of live.mms || []) {
      old.view.destroy?.();
      for (const timer of ['bubbleTimer', 'lowerTimer', 'goalTimer', 'scoreTimer']) clearTimeout(old[timer]);
    }
    live.upViews = {};
    if (!roots.length) { live.mm = null; live.mms = []; live.introWait = false; UltraPitch?.Audio.setEnabled(false); return; }
    live.mmDir ||= {}; live.mmFeed ||= {}; live.upViews ||= {};
    live.mms = roots.map(root => {
      const index = Number(root.dataset.mm), entry = live.entries[index];
      let dir = live.mmDir[index], fresh = false;
      if (!dir) { dir = live.mmDir[index] = window.BrasfcPitch.create(); dir.seen = entry.match.events.length; fresh = true; }
      const el = Object.fromEntries([...root.querySelectorAll('[data-mm]')].map(node => [node.dataset.mm, node]));
      // O desenho (camadas do estádio em cache) é refeito no canvas novo; a emoção da torcida recomeça calma.
      const view = UltraPitch.createView(el.canvas, { mine: humanSidesOf(entry), multi: roots.length > 1 });
      const model = upModel(index);
      view.setup(model);
      live.upViews[index] = view;
      // Elenco mostrado fica no diretor: a tela remontada (pausa de lesão, troca de aba) não adianta troca ainda não mostrada.
      const mm = { index, root, dir, view, el, model, key: dir.rosterKey || '', list: dir.rosterList, labels: (dir.rosterLabels ||= new Map()), feedLen: -1, stats: '', share: .5, flash: null, t: 0 };
      if (live.slow && performance.now() < live.slow.until) { root.classList.add('slowmo'); root.querySelector('.upx-stage')?.setAttribute('data-slow', '1x · ' + live.slow.label); }
      if (!live.mmFeed[index]) live.mmFeed[index] = V2.liveView(entry.match).highlights.slice(-24).reverse().map(item => ({ min: item.label, type: item.type, side: item.side, text: highlightText(item) }));
      mobilePaintOne(mm);
      // Abertura da transmissão (vista aérea e chegada das delegações) só na tela de um jogo; um toque pula.
      if (fresh && entry.match.tick < 60) { const entrance = UltraPitch.get().entrance && !UltraPitch.reduced(); dir.start('home', { entrance, opening: entrance && UltraPitch.get().broadcast && roots.length === 1 ? 8 : 0 }); }
      dir.snap();
      return mm;
    });
    live.mm = live.mms[0];
    live.introWait = false;
    UltraPitch.Audio.setEnabled(UltraPitch.get().audio.master > 0 && !live.done);
    mobileFrame(0, true);
    upDragSetup();
  }
  // Reorganizar: arrastar o placar de um painel sobre outro troca os dois de lugar (com animação FLIP do Ultra Motion X).
  function upDragSetup() {
    const grid = document.querySelector('#live .upx-grid');
    if (!grid || grid.dataset.drag) return;
    grid.dataset.drag = '1';
    grid.addEventListener('pointerdown', upFloatDrag);
    grid.addEventListener('dragstart', event => { const from = event.target.closest?.('[data-up-drag]'); if (!from) return; event.dataTransfer.setData('text/plain', from.dataset.upDrag); event.dataTransfer.effectAllowed = 'move'; });
    grid.addEventListener('dragover', event => { if (event.target.closest?.('.upx')) event.preventDefault(); });
    grid.addEventListener('drop', event => {
      const to = event.target.closest?.('.upx'), from = Number(event.dataTransfer.getData('text/plain'));
      if (!to || !Number.isFinite(from)) return;
      event.preventDefault();
      upSwap(from, Number(to.dataset.mm));
    });
  }
  function upSwap(a, b) {
    if (!live || a === b) return;
    const list = upMatches(), i = list.indexOf(a), j = list.indexOf(b);
    if (i < 0 || j < 0) return;
    [list[i], list[j]] = [list[j], list[i]];
    live.upOrder = list;
    upRelayout();
  }
  // Troca a disposição da grade animando cada painel da posição antiga para a nova (FLIP).
  /* Tela de jogo (src/screen-ui.js): só muda o desenho. Durante a rodada ao vivo, os painéis são refeitos sem mexer na simulação. */
  function screenTeams() {
    if (!career) return null;
    let home, away;
    const focus = live ? mobileFocus() : -1;
    if (focus >= 0) { const fixture = live.entries[focus].fixture; home = teamOf(fixture.home); away = teamOf(fixture.away); }
    else {
      const id = career.coaches[actingIndex()]?.clubId; home = id && teamOf(id);
      if (!home) return null;
      away = Object.values(career.clubs || {}).find(other => other.id !== home.id && other.division === home.division && other.country === home.country);
    }
    if (!home || !away) return null;
    const capacity = home.capacity || V2.capacityOf(home);
    return { home, away, capacity, crowd: Math.round(capacity * .85), homeLook: kitColors(home), awayLook: kitColors(away), arena: V2.arenaOf(home) };
  }
  function openScreenUI() {
    if (!window.UltraPitchUI) return;
    const wasActive = window.UltraPitch.active();
    UltraPitchUI.open({
      umx: reduceMotion() ? null : umx,
      teams: () => { try { return screenTeams(); } catch { return null; } },
      onChange(cfg, full) {
        if (!live) return;
        if (full) upRelayout(); else for (const view of Object.values(live.upViews || {})) view.refresh();
      },
      onClose() {
        if (live) upRelayout();
        else if (wasActive !== window.UltraPitch.active() || route === 'home') render();
      },
    });
  }
  function upRelayout() {
    const before = new Map([...document.querySelectorAll('#live .upx')].map(node => [node.dataset.mm, node.getBoundingClientRect()]));
    const node = document.querySelector('#live');
    if (node) node.dataset.controls = ''; // força o redesenho completo
    paintLive();
    if (!umx || reduceMotion()) return;
    for (const panel of document.querySelectorAll('#live .upx')) {
      const old = before.get(panel.dataset.mm), now = panel.getBoundingClientRect();
      if (!old || !now.width) continue;
      try { umx.animate(panel, { x: 0, y: 0, scaleX: 1, scaleY: 1 }, { spring: 'smooth', from: { x: old.left - now.left, y: old.top - now.top, scaleX: old.width / now.width, scaleY: old.height / now.height } }); } catch { /* sem animação */ }
    }
  }
  function highlightText(item) {
    if (item.type === 'goal') return 'GOL! ' + item.name + (item.other ? ' (' + item.other + ')' : '');
    if (item.type === 'sub') return 'Entra ' + item.name + ', sai ' + item.other;
    if (item.type === 'yellow') return 'Amarelo para ' + item.name;
    if (item.type === 'red') return 'Vermelho para ' + item.name;
    if (item.type === 'injury') return item.name + ' se machucou';
    if (item.type === 'penalty_miss') return item.name + ' perde o pênalti';
    if (item.type === 'goal_disallowed') return 'Gol anulado';
    return item.name;
  }
  function mobileMeasure() { for (const mm of live?.mms || []) mm.view.resize(); }
  function mobileStats(view) {
    const row = (label, a, b) => '<span>' + a + '</span><small>' + label + '</small><span>' + b + '</span>';
    return '<div class="mm-poss"><b>' + view.home.possession + '%</b><span><i style="width:' + view.home.possession + '%"></i></span><b>' + view.away.possession + '%</b></div>' +
      '<div class="mm-rows">' + row('Gols esperados<span class="xg-tag"> (xG)</span>', (view.home.xg || 0).toFixed(1), (view.away.xg || 0).toFixed(1)) + row('Finalizações', view.home.shots, view.away.shots) + row('No gol', view.home.onTarget, view.away.onTarget) + row('Escanteios', view.home.corners ?? 0, view.away.corners ?? 0) +
      row('Faltas', view.home.fouls ?? 0, view.away.fouls ?? 0) + row('Cartões', (view.home.yellows || 0) + (view.home.reds ? ' · ' + view.home.reds + 'V' : ''), (view.away.yellows || 0) + (view.away.reds ? ' · ' + view.away.reds + 'V' : '')) + '</div>';
  }
  // Estatísticas só com os lances que a animação já mostrou (finalizações, xG, escanteios, faltas e cartões).
  function shownStats(mm, match, view, tick) {
    const events = match.events;
    let n = events.length;
    while (n > 0 && events[n - 1].tick > tick) n--;
    if (n === events.length) return view;
    if (mm.shownKey?.n !== n || mm.shownKey.source !== events) {
      const slice = events.slice(0, n), stats = V2.motor.teamStatsFromEvents(slice), xg = { home: 0, away: 0 };
      for (const e of slice) if (e.type === 'shot' && xg[e.side] !== undefined) xg[e.side] += Number(e.data?.xg ?? 0);
      mm.shownKey = { n, source: events, stats, xg };
    }
    const { stats, xg } = mm.shownKey;
    const side = key => ({ ...view[key], shots: stats[key].shots, onTarget: stats[key].shotsOnTarget, offTarget: Math.max(0, stats[key].shots - stats[key].shotsOnTarget),
      xg: Math.round(xg[key] * 100) / 100, corners: stats[key].corners, fouls: stats[key].fouls, yellows: stats[key].yellows, reds: stats[key].reds });
    return { ...view, home: side('home'), away: side('away') };
  }
  function mobilePaint() { for (const mm of live?.mms || []) mobilePaintOne(mm); }
  // "Fim" só quando o apito final aparece no campo; até lá, o minuto do lance que está sendo mostrado.
  function upClock(mm, match, clock) {
    // O relógio mostra o minuto do lance que está na tela (o mesmo do placar, da narração e do resumo do intervalo);
    // sem lance em andamento, o relógio do motor.
    const lagTick = mm.dir.ended ? null : mm.dir.lagTick;
    const visualClock = lagTick != null ? V2.eventClock(match, lagTick) : null;
    mm.minute = visualClock ? visualClock.minute : live.done || match.finished ? 90 : Math.floor((clock || V2.liveClock(match)).progress * (match.period > 2 ? 120 : 90));
    const label = visualClock ? visualClock.label + "'" :
      live.done || match.finished ? 'Fim' : match.phase === 'half_time' ? 'Int.' : (clock || V2.liveClock(match)).label;
    if (mm.el.clock.textContent !== label) mm.el.clock.textContent = label;
  }
  function mobilePaintOne(mm) {
    if (!mm || !mm.root.isConnected) return;
    // Áreas da tela cobertas por placar, botões e painéis abertos: os técnicos ficam fora delas (celular deitado).
    const now = performance.now();
    if (mm.view.setAvoid && !(now < mm.avoidAt)) {
      mm.avoidAt = now + 700;
      const box = mm.el.canvas.getBoundingClientRect();
      mm.view.setAvoid([...mm.root.querySelectorAll('.upx-ctl, .upx-score, .upx-float:not([hidden])')].map(el => el.getBoundingClientRect())
        .filter(r => r.width && r.height).map(r => ({ x: r.left - box.left, y: r.top - box.top, w: r.width, h: r.height })));
    }
    const entry = live.entries[mm.index], match = entry.match, view = V2.liveView(match), clock = view.clock;
    // O placar só muda quando a bola entra (o motor costuma estar um lance à frente da animação).
    const shown = key => Math.max(0, view[key].goals - (mm.dir.hidden[key] || 0));
    const score = '<span>' + shown('home') + '</span><i>-</i><span>' + shown('away') + '</span>';
    mm.share = (view.home.possession || 50) / 100;
    if (mm.el.score.innerHTML !== score) {
      const changed = mm.el.score.innerHTML !== '';
      mm.el.score.innerHTML = score;
      if (changed && umx && !reduceMotion()) { try { umx.animate(mm.el.score, { scale: 1 }, { spring: 'wobble', from: { scale: 1.45 } }); } catch { /* sem animação */ } }
    }
    upClock(mm, match, clock);
    // Barra e estatísticas no minuto que está na tela (o motor costuma estar à frente, principalmente no online):
    // nada de finalização ou cartão aparecer antes do lance.
    const lagTick = mm.dir.ended ? null : mm.dir.lagTick;
    const seen = lagTick != null && !match.finished ? V2.eventClock(match, lagTick) : null;
    const progress = Math.round((match.finished ? 1 : seen ? Math.min(1, seen.minute / (match.period > 2 ? 120 : 90)) : clock.progress) * 100) + '%';
    if (mm.el.progress.style.width !== progress) mm.el.progress.style.width = progress;
    if (!mm.el.stats.closest('.upx-float')?.hidden) {
      const stats = mobileStats(lagTick != null ? shownStats(mm, match, view, lagTick) : view);
      if (stats !== mm.stats) { mm.el.stats.innerHTML = stats; mm.stats = stats; }
    }
    upXiPaint(mm);
    const feed = live.mmFeed[mm.index];
    if (!mm.el.feed.closest('.upx-float')?.hidden && !mm.el.feed.hidden && (feed.length !== mm.feedLen || feed.version !== mm.feedVersion)) {
      mm.feedLen = feed.length; mm.feedVersion = feed.version;
      mm.el.feed.innerHTML = feed.length ? feed.slice(0, 4).map(item => '<li class="t-' + item.type + (item.side ? ' ' + item.side : '') + '"><em>' + esc(item.min) + (/^\d/.test(item.min) ? '′' : '') + '</em><span>' + (eventIcon[item.type] || mobileIcon[item.type] || '•') + ' ' + esc(item.text) + '</span></li>').join('') :
        '<li class="t-none"><span>A bola vai rolar.</span></li>';
    }
    mobileRoster(mm);
  }
  const mobileIcon = { save: '🧤', shot_off: '↗', shot_blocked: '⛔', corner: '⚑', foul: '✋', offside: '🚩', whistle: '⏱', invasion: '🏃' };
  // Atleta na animação: atributos do motor (velocidade, força, passe, domínio...), pé bom e características do catálogo.
  // Só visual: a animação lê, o motor decide.
  const pitchAthCache = new Map();
  function pitchAthlete(item, teamId) {
    const player = item.player || {}, cached = pitchAthCache.get(player.id);
    if (cached) return cached;
    let foot = 'D', traits = [];
    try {
      const card = teamOf(teamId).players?.find(entry => entry.id === player.id);
      if (card) { const info = attrs(card); foot = info.side === 'E' ? 'E' : info.side === 'A' ? 'A' : 'D'; traits = info.traitsShort || []; }
    } catch { /* atleta sem ficha no catálogo: pé direito, sem características */ }
    const ath = window.BrasfcPitch.athFrom(player.attributes, { foot, traits, age: player.age });
    if (pitchAthCache.size > 4000) pitchAthCache.clear();
    pitchAthCache.set(player.id, ath);
    return ath;
  }
  // Energia ao vivo dos 22 (a cada ~1 s) e o contexto da partida (minuto mostrado, placar, clima, horário, clássico).
  function pitchLive(mm, match) {
    const now = performance.now();
    if (now - (mm.energyAt || 0) < 1000) return;
    mm.energyAt = now;
    const map = new Map();
    for (const side of ['home', 'away']) for (const state of match.onPitch(side)) if (!state.sentOff) map.set(state.id, state.condition ?? state.energy ?? 90);
    mm.dir.energy?.(map);
    const atmo = mm.view?.atmosphere;
    mm.dir.context?.({ minute: mm.minute ?? 0, wet: atmo?.wet || 0, rain: atmo?.rain || 0, weather: mm.model?.weather || '', time: mm.model?.time || '', big: Boolean(mm.model?.label), label: mm.model?.label || '', seed: mm.model?.seed || 0, period: match.period || 1, added: match.added || 0 });
  }
  // Jogadores em campo: a posição da grade de cada um vira a "casa" dele no campo (mandante ataca para a direita).
  function mobileRoster(mm) {
    const match = live.entries[mm.index].match;
    const planOf = side => match.pending?.(side)?.findLast(item => item.type === 'instructions')?.value || match.teams[side].instructions;
    const plans = { home: planOf('home'), away: planOf('away') };
    const key = ['home', 'away'].map(side => match.onPitch(side).filter(state => !state.sentOff).map(state => state.id + ':' + state.slot).join(',') + match.teams[side].tactic.formation + JSON.stringify(plans[side] || '')).join('|');
    if (key === mm.dir.rosterKey) return;
    // Substituição ou expulsão que a animação ainda não mostrou: o campo continua com quem estava (os lances anteriores
    // são desses jogadores). Troca quando a animação chega na substituição.
    if (mm.dir.rosterKey && (mm.dir.rosterHold || match.events.slice(Math.max(0, mm.dir.seen)).some(event => event.type === 'sub' || event.type === 'red'))) return;
    mm.key = mm.dir.rosterKey = key;
    mm.dir.tactics?.(plans); // o campinho joga do jeito que a tática manda (posse, laterais, pressão, bloco...)
    const list = [];
    mm.labels.clear();
    for (const side of ['home', 'away']) {
      for (const item of V2.liveSquad(match, side).onPitch) {
        const keeper = item.slotPos === 'GOL', f = keeper ? 0 : Math.max(.08, Math.min(1, (100 - item.y) / 90));
        list.push({ id: item.id, side, keeper, f, bu: keeper ? 3 : 8 + f * 38, bv: 10 + Math.max(0, Math.min(100, item.x)) * .8, seed: (String(item.id).split('').reduce((h, c) => h * 31 + c.charCodeAt(0) | 0, 7) >>> 0) % 628 / 100,
          ath: pitchAthlete(item, live.entries[mm.index].fixture[side]), cond: item.condition });
        mm.labels.set(item.id, { number: item.player.number || item.slot + 1, name: shortName(item.player.name) });
      }
    }
    mm.list = mm.dir.rosterList = list;
    mm.dir.sync(list);
  }
  // A animação chegou numa substituição/expulsão mas ainda há outra na fila: troca só esse jogador (o reserva que entrou
  // precisa estar em campo para os lances seguintes dele), sem adiantar as trocas que a tela ainda não mostrou.
  function mobileRosterEvent(mm, event) {
    if (!mm) return;
    const before = mm.dir.rosterKey;
    mobileRoster(mm);
    if (mm.dir.rosterKey !== before || !mm.dir.rosterList) return;
    const i = mm.dir.rosterList.findIndex(item => item.id === (event.type === 'sub' ? event.other : event.player));
    if (i < 0) return;
    const list = mm.dir.rosterList.slice();
    if (event.type === 'red') list.splice(i, 1);
    else {
      const match = live.entries[mm.index].match, side = list[i].side;
      const item = V2.liveSquad(match, side).onPitch.find(entry => entry.id === event.player);
      list[i] = { ...list[i], id: event.player, seed: (String(event.player).split('').reduce((h, c) => h * 31 + c.charCodeAt(0) | 0, 7) >>> 0) % 628 / 100 };
      mm.labels.set(event.player, { number: item?.player.number || mm.labels.get(event.other)?.number || '', name: shortName(item?.player.name || '') });
    }
    mm.list = mm.dir.rosterList = list;
    mm.dir.sync(list);
  }
  // A mola do UMX deixa opacidade/escala gravadas no elemento: ao esconder, solta tudo para o CSS voltar a mandar
  // (sem isso o "GOL!" ficava na tela até o próximo gol).
  function release(el) {
    try { el.getAnimations?.().forEach(animation => animation.cancel()); } catch { /* navegador antigo */ }
    for (const prop of ['opacity', 'transform', 'scale', 'translate']) el.style.removeProperty(prop);
  }
  function mobileBubble(mm, text, kind = '') {
    if (!mm?.root.isConnected) return;
    const el = mm.el.bubble;
    el.textContent = text; el.className = 'mm-bubble show ' + kind;
    clearTimeout(mm.bubbleTimer);
    mm.bubbleTimer = setTimeout(() => { release(el); el.classList.remove('show'); }, 1700 / Math.sqrt(live?.speed || 1));
    if (umx && !reduceMotion()) { try { umx.animate(el, { y: 0, scale: 1, opacity: 1 }, { spring: 'snappy', from: { y: -8, scale: .9, opacity: 0 } }); } catch { /* sem animação */ } }
  }
  // Grafismo de transmissão (tarja embaixo, na cor do clube): substituição, cartão, atendimento, público e estatísticas.
  // Só mostra o que o motor decidiu, no instante em que a animação chega no lance.
  function mobileLower(mm, side, label, body, ms = 3200) {
    mm = live?.mms?.find(item => item.index === mm.index) || mm;
    if (!mm?.root.isConnected || !mm.el.lower) return;
    const entry = live.entries[mm.index], team = side ? teamOf(entry.fixture[side]) : null, kit = team ? kitColors(team) : null;
    const el = mm.el.lower, color = mm.model?.kits?.[side] || kit?.a || (side === 'away' ? '#e7e9ee' : '#c5fb79');
    el.style.setProperty('--lc', color);
    el.innerHTML = '<b>' + esc(label) + '</b>' + (team ? '<span class="mm-lt-team">' + esc(shortName(team.name)) + '</span>' : '') + '<div class="mm-lt-body">' + body + '</div>';
    el.className = 'mm-lower show';
    clearTimeout(mm.lowerTimer);
    mm.lowerTimer = setTimeout(() => el.classList.remove('show'), ms / Math.sqrt(live?.speed || 1));
  }
  // Plantão da rodada (vários jogos na tela): gol num jogo aparece como tarja nos outros, com o placar mostrado no
  // campinho de onde saiu, o minuto e o autor, na cor de quem marcou.
  function mobilePlantao(from, entry, side, event) {
    const others = (live?.mms || []).filter(item => item.index !== from.index && item.root.isConnected && item.el.lower);
    if (!others.length) return;
    const home = teamOf(entry.fixture.home), away = teamOf(entry.fixture.away), sc = from.dir.score || { home: 0, away: 0 };
    const scorer = teamOf(entry.fixture[side]), kit = kitColors(scorer), who = event.data?.ownGoal ? 'contra' : shortName(entry.match.player(event.player)?.name || '');
    const minute = event.tick != null ? V2.eventClock(entry.match, event.tick).label + "'" : '';
    const tag = (team, key) => '<span class="' + (key === side ? 'lt-scorer' : '') + '">' + esc(teamAbbr(team)) + '</span>';
    const body = '<p class="lt-plantao">' + tag(home, 'home') + '<strong>' + sc.home + ' × ' + sc.away + '</strong>' + tag(away, 'away') + '</p><p>' + [minute, who].filter(Boolean).map(esc).join(' · ') + '</p>';
    for (const mm of others) {
      const el = mm.el.lower;
      el.style.setProperty('--lc', from.model?.kits?.[side] || kit?.a || '#c5fb79');
      el.innerHTML = '<b>Plantão · Gol</b><span class="mm-lt-team">' + esc(shortName(scorer.name)) + '</span><div class="mm-lt-body">' + body + '</div>';
      el.className = 'mm-lower show plantao';
      clearTimeout(mm.lowerTimer);
      mm.lowerTimer = setTimeout(() => el.classList.remove('show'), 4200 / Math.sqrt(live?.speed || 1));
    }
  }
  const ltPlayer = (match, id) => { const p = id && match.player(id); return p ? '<i>' + esc(p.number ?? '') + '</i>' + esc(p.name) : ''; };
  function ltStats(match) {
    const v = V2.liveView(match), row = (label, a, b) => '<p><em>' + a + '</em><span>' + label + '</span><em>' + b + '</em></p>';
    return '<div class="mm-lt-stats">' + row('Posse', v.home.possession + '%', v.away.possession + '%') + row('Finalizações', v.home.shots, v.away.shots) + row('No gol', v.home.onTarget, v.away.onTarget) + row('Escanteios', v.home.corners, v.away.corners) + '</div>';
  }
  function mobileGoal(mm, side, scorer, assist) {
    if (!mm?.root.isConnected) return false;
    const entry = live.entries[mm.index], match = entry.match, el = mm.el.banner, team = teamOf(entry.fixture[side]);
    const who = id => { const player = id && match.player(id); return player ? '<i>' + (player.number || '') + '</i>' + esc(player.name) : ''; };
    // Perspectiva do treinador: gol do meu time (festa), gol sofrido (contido), confronto direto (diz quem marcou).
    const rival = side === 'home' ? 'away' : 'home', humans = humanSidesOf(entry);
    const view = humans.includes(side) ? (humans.includes(rival) ? 'duel' : 'ours') : humans.includes(rival) ? 'against' : 'neutral';
    const coachName = view === 'duel' ? coachOfSide(entry, side)?.name : '';
    const head = view === 'against' ? 'Gol do ' + esc(teamAbbr(team)) : 'GOL!';
    el.innerHTML = '<span class="mm-crest">' + crest(team) + '</span><b>' + head + '</b><span class="mm-who">' + (who(scorer) || esc(team.name)) + '</span>' +
      (assist ? '<span class="mm-who assist"><em>Assistência</em>' + who(assist) + '</span>' : '') +
      '<small>' + (coachName ? esc(coachName) + ' · ' : '') + esc(team.name) + '</small>';
    // Quem marcou e quem deu o passe brilham no campo.
    mm.flash = { until: performance.now() + 2800, ids: new Map([[scorer, 'scorer'], [assist, 'assist']].filter(([id]) => id)) };
    el.className = 'mm-banner show ' + side + ' ' + view;
    // Placar: o lado que marcou acende por alguns segundos.
    const cell = mm.root.querySelector('.upx-team.' + side);
    if (cell) {
      cell.classList.add('scored');
      clearTimeout(mm.scoreTimer);
      mm.scoreTimer = setTimeout(() => cell.classList.remove('scored'), 3200);
    }
    mm.root.classList.add('goal-' + side);
    clearTimeout(mm.goalTimer);
    mm.goalTimer = setTimeout(() => { release(el); el.classList.remove('show'); mm.root.classList.remove('goal-home', 'goal-away'); }, 2600 / Math.sqrt(Math.max(1, live?.speed || 1) / 2 + .5));
    if (umx && !reduceMotion()) {
      try { umx.animate(el, { scale: 1, opacity: 1 }, { spring: 'snappy', from: { scale: .35, opacity: 0 } }); } catch { /* sem animação */ }
      // Escudo entra girando e quica (gol do meu time com mais força).
      const badge = el.querySelector('.mm-crest');
      if (badge) try { umx.animate(badge, { scale: 1, rotate: 0 }, { spring: view === 'against' ? 'gentle' : 'wobble', from: { scale: view === 'against' ? .7 : .2, rotate: view === 'against' ? 0 : -200 } }); } catch { /* sem animação */ }
      if (cell?.querySelector('.crest')) try { umx.animate(cell.querySelector('.crest'), { scale: 1 }, { spring: 'wobble', from: { scale: 1.9 } }); } catch { /* sem animação */ }
      if (view !== 'against') try {
        const r = el.getBoundingClientRect();
        umx.effects?.burst?.({ x: r.left + r.width / 2, y: r.top + r.height / 2, count: mm.view.lowDetail ? 16 : 34, speed: 320, life: .9, color: side === 'home' ? getComputedStyle(mm.root).getPropertyValue('--home') : getComputedStyle(mm.root).getPropertyValue('--away') });
      } catch { /* sem partículas */ }
    }
    return view === 'ours' || view === 'duel';
  }
  // Cada lance novo do motor vai para o diretor do painel (src/pitch2d.js), que monta a jogada; o texto, o placar, a
  // torcida e os destaques só reagem quando a animação chega no lance (reveal).
  // Como o motor construiu a finalização: os passes da posse, cruzamento, drible, contra-ataque ou tabelinha.
  // O diretor 2D repete essa construção (mesmos jogadores) em vez de inventar uma jogada qualquer.
  const RESTARTS = new Set(['kickoff', 'goal_kick', 'free_kick', 'throw_in', 'corner', 'goal', 'half_time', 'second_half', 'foul', 'offside']);
  function buildupOf(match, shot) {
    const list = match.events, at = list.lastIndexOf(shot);
    if (at < 0) return null;
    const side = shot.side, passes = [], dribbles = [];
    // Motor rápido: a própria chance diz de onde saiu o chute e como nasceu (contra-ataque, pelo lado, quantos passes).
    const look = shot.visual?.look;
    if (look) {
      // Cobrança direta registrada pelo motor: o chute sai da própria falta, sem construção.
      if (look.freeKick) return { kind: 'setpiece' };
      const ids = [];
      for (let i = at - 1; i >= 0 && list[i].tick === shot.tick && ids.length < 4; i--) if (list[i].type === 'pass' && list[i].side === side && list[i].player) ids.unshift(list[i].player);
      const u = look.x / 105 * 100, v = look.y / 68 * 100;
      // Tabelinha: quem finaliza tocou antes na mesma jogada (deu e recebeu de volta). Bola enfiada: chance clara
      // com poucos passes. Só o desenho da jogada muda; finalizador, garçom e ponto do chute são os do motor.
      const xg = shot.data?.xg || 0, gave = ids.slice(0, -1).includes(shot.player);
      const kind = look.counter ? 'counter' : look.wide && Math.abs(look.y - 34) > 7 ? 'cross' : gave ? 'onetwo' : xg >= .25 && look.passes <= 2 ? 'through' : look.passes >= 3 ? 'tiki' : xg >= .25 ? 'through' : look.pressure >= .178 ? 'solo' : 'build';
      return { kind, passes: ids, low: true, at: side === 'home' ? [u, v] : [100 - u, 100 - v], span: 0 };
    }
    let cross = null, won = null, aerial = false, start = shot.tick;
    for (let i = at - 1; i >= 0 && shot.tick - list[i].tick <= 30; i--) {
      const e = list[i];
      if (e.side && e.side !== side && ['pass', 'interception', 'tackle', 'clearance', 'aerial', 'dribble'].includes(e.type)) break;
      if (RESTARTS.has(e.type)) { if ((e.type === 'corner' || e.type === 'free_kick') && e.side === side) return { kind: 'setpiece' }; break; }
      start = e.tick;
      if (e.type === 'pass' && e.side === side) passes.unshift(e.player, e.other);
      else if (e.type === 'cross' && e.side === side && !cross) cross = e;
      else if (e.type === 'dribble' && e.side === side) dribbles.unshift({ player: e.player, other: e.other });
      else if (e.type === 'aerial' && e.side === side && e.player === shot.player) aerial = true;
      else if ((e.type === 'interception' || e.type === 'tackle') && e.side === side) { won = e; break; }
    }
    const chain = passes.filter((id, i) => id && id !== passes[i - 1]);
    const count = passes.length / 2;
    const own = won && won.x != null ? (side === 'home' ? won.x < 52.5 : won.x > 52.5) : false;
    const solo = dribbles.find(item => item.player === shot.player);
    // tabelinha: A toca em B e recebe de volta logo antes de finalizar
    const n = chain.length;
    const onetwo = n >= 3 && chain[n - 1] === shot.player && chain[n - 3] === shot.player;
    // infiltração: o último passe deixa o atacante na cara do gol (chance clara logo após receber)
    const gx = shot.x == null ? null : side === 'home' ? 105 - shot.x : shot.x, gy = shot.y == null ? 0 : shot.y - 34;
    const near = gx != null && Math.hypot(gx, gy) <= 14;
    const through = n >= 2 && chain[n - 1] === shot.player && shot.data?.keyPassFrom && near && !shot.data?.header;
    const kind = won && own && shot.tick - won.tick <= 14 ? 'counter' : cross ? 'cross' : solo ? 'solo' : onetwo ? 'onetwo' : count >= 6 ? 'tiki' : through ? 'through' : 'build';
    return { kind, passes: chain, crosser: cross?.player, low: cross ? !(aerial || shot.data?.header) : undefined, dribbled: solo?.other, span: shot.tick - start,
      at: shot.x == null ? null : [shot.x / 105 * 100, shot.y / 68 * 100] };
  }
  /* Lance em 1x: só gol, bola na trave e defesa do goleiro (o resto segue na velocidade que o usuário escolheu);
     o lance passa em 1x — relógio do motor e animação de todos os painéis juntos (multiplayer segue sincronizado) — e
     depois volta à velocidade escolhida. Pode ser desligada. */
  // Ícones da partida (traço, herdam a cor do botão): nada de emoji nos controles.
  const UI_ICON = (() => {
    const svg = body => '<svg class="ui-ico" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + body + '</svg>';
    return {
      xi: svg('<path d="M8 4l-4 2.5 1.6 3.2L7 9v11h10V9l1.4.7L20 6.5 16 4c-.6 1.4-2.1 2.3-4 2.3S8.6 5.4 8 4z"/>'),
      stats: svg('<path d="M4 20h16"/><rect x="5.5" y="11" width="3" height="6" rx=".6"/><rect x="10.5" y="6" width="3" height="11" rx=".6"/><rect x="15.5" y="13" width="3" height="4" rx=".6"/>'),
      feed: svg('<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1"/><circle cx="4.5" cy="12" r="1"/><circle cx="4.5" cy="18" r="1"/>'),
      sound: svg('<path d="M4 10v4h4l5 4V6L8 10H4z"/><path d="M16.5 9a4 4 0 0 1 0 6M19 6.5a7.5 7.5 0 0 1 0 11"/>'),
      mute: svg('<path d="M4 10v4h4l5 4V6L8 10H4z"/><path d="M17 9.5l4.5 5M21.5 9.5l-4.5 5"/>'),
      expand: svg('<path d="M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7"/>'),
      shrink: svg('<path d="M10 4v6H4M14 20v-6h6M4 4l6 6M20 20l-6-6"/>'),
      slow: svg('<circle cx="12" cy="13" r="7.5"/><path d="M12 9v4l2.5 2.5M9.5 2.5h5"/>'),
    };
  })();
  const SLOWMO_KEY = 'brasfc-v2:camera-lenta';
  const slowmoOn = () => { try { return localStorage.getItem(SLOWMO_KEY) !== '0'; } catch { return true; } };
  // Só gol, bola na trave e defesa do goleiro (o desfecho já está no motor quando o chute chega na tela).
  function outcomeOf(entry, event) {
    const list = entry.match.events, i = list.lastIndexOf(event);
    for (let k = i + 1; k < list.length && k < i + 6; k++) {
      const next = list[k];
      if (['goal', 'shot_saved', 'shot_off', 'shot_blocked', 'goal_disallowed', 'penalty_miss'].includes(next.type)) return { event: next, index: k };
      if (next.type === 'shot') return null;
    }
    return null;
  }
  // Trave decidida de forma determinística no chute para fora (a animação e a câmera lenta usam a mesma decisão).
  function postOf(event, index, info) {
    if (info.penalty || info.header) return false;
    const roll = (Math.abs(Math.sin(event.tick * 7.123 + index * 3.917)) * 24634.6345) % 1;
    return roll < (Number(info.xg) > .15 ? .16 : .07);
  }
  function dangerOf(info, entry, event) {
    const out = outcomeOf(entry, event);
    if (!out) return null;
    const type = out.event.type;
    if (type === 'goal') return info.penalty ? 'Pênalti' : 'Gol';
    if (type === 'shot_saved') return 'Defesa do goleiro';
    if (type === 'shot_off' && postOf(out.event, out.index, info)) return 'Na trave';
    return null;
  }
  function slowmoStart(label) {
    if (!live || !slowmoOn() || (live.speed || 1) <= 1) return;
    live.slow = { label, until: performance.now() + 9000, open: true };
    for (const mm of live.mms || []) { mm.root?.classList.add('slowmo'); mm.root?.querySelector('.upx-stage')?.setAttribute('data-slow', '1x · ' + label); }
    live.dirty = true;
  }
  function slowmoEnd(extra = 1400) {
    if (!live?.slow?.open) return;
    live.slow.open = false; live.slow.until = Math.min(live.slow.until, performance.now() + extra);
  }
  const slowActive = () => {
    if (!live?.slow) return false;
    if (performance.now() < live.slow.until) return true;
    live.slow = null; for (const mm of live.mms || []) mm.root?.classList.remove('slowmo');
    return false;
  };
  const liveSpeed = () => slowActive() ? 1 : live.speed || 1;
  function mobileEvent(event, entry, mm) {
    const dir = mm.dir, side = event.side, rival = side === 'home' ? 'away' : 'home';
    // O painel pode ter sido redesenhado (pausa, velocidade) até a animação chegar no lance: reage no atual.
    const view = { react: (...args) => (live?.mms?.find(item => item.index === mm.index) || mm).view.react(...args) };
    const name = id => id ? shortName(entry.match.player(id)?.name || '') : '';
    const team = key => key ? teamOf(entry.fixture[key]).name : '';
    const feed = live.mmFeed[mm.index];
    // Minuto do próprio lance (o motor anota cada lance no minuto em que aconteceu), igual ao resumo do intervalo.
    const clock = event.tick != null && !['full_time', 'half_time'].includes(event.type) ? { label: V2.eventClock(entry.match, event.tick).label } : V2.liveClock(entry.match);
    const raw = String(clock.label).replace(/'$/, '');
    // "Fim de jogo"/"Intervalo" não cabem na coluna do minuto.
    const min = /^\d/.test(raw) ? raw : event.type === 'full_time' || entry.match.finished ? 'Fim' : /interv/i.test(raw) ? 'Int' : raw.slice(0, 4);
    const say = (type, text, keySide = side) => { feed.unshift({ min, type, side: keySide, text }); if (feed.length > 40) feed.length = 40; };
    // O diretor chama reveal() no próprio lance: `this` traz o que a animação mostrou (trave, tipo de defesa...).
    // `visual`: detalhes que o motor anota só para a animação (cabeceio, tipo de defesa, rebote); não fazem parte do evento.
    const info = { ...(event.data || {}), ...(event.visual || {}) };
    // Motor rápido não diz como foi a defesa: chute forte (xG alto) às vezes é espalmado para a frente, nunca para escanteio
    // (só há escanteio na tela quando o motor manda um).
    if (event.type === 'shot_saved' && !info.save) {
      const list = entry.match.events, i = list.lastIndexOf(event), shot = i > 0 && list[i - 1].type === 'shot' ? list[i - 1] : null;
      const xg = Number(shot?.data?.xg) || 0, roll = (Math.abs(Math.sin(event.tick * 12.9898 + i * 78.233)) * 43758.5453) % 1;
      info.save = xg >= .15 && roll < .45 ? 'rebound' : 'hold';
    }
    if (event.type === 'shot' && !info.penalty) { try { info.buildup = buildupOf(entry.match, event); } catch { /* sem construção: o diretor monta uma */ } }
    if (event.type === 'shot_off') {
      const list = entry.match.events, i = list.lastIndexOf(event), shot = i > 0 && list[i - 1].type === 'shot' ? list[i - 1] : null;
      info.post = postOf(event, i, { ...(shot?.data || {}), ...(shot?.visual || {}), ...info });
    }
    const OUTCOME = ['goal', 'shot_saved', 'shot_off', 'shot_blocked', 'goal_disallowed', 'penalty_miss'].includes(event.type);
    const push = show => dir.push({ type: event.type, side, player: event.player, other: event.other, data: info, tick: event.tick ?? entry.match.tick, reveal() {
      show?.(this); if (OUTCOME) slowmoEnd(event.type === 'goal' ? 2600 : 1400); feed.version = (feed.version || 0) + 1; if (live) live.dirty = true;
    } });
    const bubble = (text, kind) => mobileBubble(live.mms?.find(item => item.index === mm.index) || mm, text, kind);
    switch (event.type) {
      case 'shot': {
        const danger = dangerOf(info, entry, event);
        push(() => { view.react(event.data?.penalty ? 'penalty' : 'chance', side); if (danger) slowmoStart(danger); });
        break;
      }
      case 'shot_saved': push(() => {
        const how = info.save === 'corner' ? ' espalma para escanteio' : info.save === 'rebound' ? ' espalma, rebote na área' : ' defende';
        say('save', name(event.other) + (info.header ? ' cabeceia, ' : ' finaliza, ') + name(event.player) + how);
        bubble((info.save === 'corner' || info.save === 'rebound' ? 'Espalmou! ' : 'Defesa de ') + name(event.player)); view.react('save', rival);
      }); break;
      case 'shot_off': push(ev => {
        const post = ev?.post;
        say('shot_off', name(event.player) + (post ? ' acerta a trave!' : info.header ? ' cabeceia para fora' : ' chuta para fora'));
        if (post) bubble('Na trave!'); view.react('miss', side);
      }); break;
      case 'shot_blocked': push(() => { say('shot_blocked', 'Chute de ' + name(event.player) + ' bloqueado'); view.react('miss', side); }); break;
      case 'goal':
        dir.hidden[side] = (dir.hidden[side] || 0) + 1;
        push(() => {
          dir.hidden[side] = Math.max(0, dir.hidden[side] - 1);
          say('goal', 'GOL! ' + name(event.player) + (event.data?.assist ? ' (' + name(event.data.assist) + ')' : '') + (event.data?.ownGoal ? ' (contra)' : '') + (info.penalty ? ' (pênalti)' : info.header ? ' (de cabeça)' : '') + ' · ' + team(side));
          const current = live.mms?.find(item => item.index === mm.index) || mm;
          const mine = mobileGoal(current, side, event.data?.ownGoal ? null : event.player, event.data?.assist || event.other);
          current.view.react(mine ? 'goal-mine' : 'goal', side);
          mobilePlantao(current, entry, side, event);
        });
        break;
      case 'penalty_miss': push(() => { say('penalty_miss', name(event.player) + ' perde o pênalti'); bubble('Pênalti perdido!'); view.react('miss', side); }); break;
      case 'corner': push(() => { say('corner', 'Escanteio para ' + team(side) + (event.data?.flank && event.player ? ' · ' + name(event.player) + ' cobra pela ' + (event.data.flank === 'right' ? 'direita' : 'esquerda') : '')); view.react('chance', side); }); break;
      case 'foul': push(() => { say('foul', (info.handball ? 'Mão na bola · ' : 'Falta de ') + team(side)); bubble(info.handball ? 'Mão na bola' : 'Falta'); view.react('foul', side); }); break;
      // Bola parada registrada pelo motor (realismo I): lateral e tiro de meta só no campo; falta direta e cera no relato.
      case 'throw_in': case 'goal_kick': push(); break;
      case 'free_kick': push(() => { if (info.direct) { say('foul', 'Falta perigosa · ' + name(event.player) + ' vai cobrar direto'); bubble('Falta perigosa'); view.react('chance', side); } }); break;
      case 'time_wasting': push(() => say('whistle', 'Cera de ' + team(side) + ' · o árbitro aponta o relógio')); break;
      case 'offside': push(() => { say('offside', 'Impedimento · ' + team(side)); bubble('Impedimento'); view.react('offside', side); }); break;
      case 'goal_disallowed': push(() => {
        const why = { impedimento: 'impedimento', falta: 'falta no ataque', mao: 'toque de mão' }[event.data?.reason] || event.data?.reason || 'impedimento';
        say('goal_disallowed', 'Gol anulado (' + why + ') · ' + team(side)); bubble('Gol anulado: ' + why); view.react('boo', side);
      }); break;
      case 'yellow': push(() => { say('yellow', 'Amarelo para ' + name(event.player)); bubble(name(event.player), 'card y'); view.react('card', side); mobileLower(mm, side, 'Cartão amarelo', '<em class="lt-card y"></em>' + ltPlayer(entry.match, event.player)); }); break;
      case 'red': push(() => { say('red', 'Vermelho para ' + name(event.player)); bubble(name(event.player), 'card r'); view.react('card', side); mobileLower(mm, side, 'Expulso', '<em class="lt-card r"></em>' + ltPlayer(entry.match, event.player)); mobileRosterEvent(live.mms?.find(item => item.index === mm.index) || mm, event); }); break;
      case 'injury': push(() => { say('injury', name(event.player) + ' se machucou'); bubble(name(event.player), 'medic'); mobileLower(mm, side, 'Atendimento médico', '<em class="lt-medic"></em>' + ltPlayer(entry.match, event.player)); }); break;
      case 'sub': push(() => { say('sub', 'Entra ' + name(event.player) + ', sai ' + name(event.other)); mobileLower(mm, side, 'Substituição', '<p class="lt-out"><em></em>' + ltPlayer(entry.match, event.other) + '</p><p class="lt-in"><em></em>' + ltPlayer(entry.match, event.player) + '</p>', 3600); mobileRosterEvent(live.mms?.find(item => item.index === mm.index) || mm, event); }); break;
      case 'kickoff': case 'second_half': push(() => {
        view.react('kickoff', side);
        if (event.type === 'kickoff' && !(entry.match.period > 2)) {
          const current = live.mms?.find(item => item.index === mm.index) || mm, model = current.model || {};
          const crowd = entry.crowd ?? model.crowd;
          if (crowd || model.stadiumName) mobileLower(mm, '', 'Ao vivo', (model.stadiumName ? '<p>' + esc(model.stadiumName) + '</p>' : '') + (crowd ? '<p>Público: ' + Math.round(crowd).toLocaleString('pt-BR') + '</p>' : ''), 3400);
        }
      }); break;
      case 'half_time': push(() => { say('whistle', 'Fim do primeiro tempo', ''); view.react('half'); mobileLower(mm, '', 'Fim do 1º tempo', ltStats(entry.match), 4200); }); break;
      case 'full_time': push(() => {
        say('whistle', 'Fim de jogo', ''); mobileLower(mm, '', 'Fim de jogo', ltStats(entry.match), 5200);
        const v = V2.liveView(entry.match);
        view.react('end', v.home.goals > v.away.goals ? 'home' : v.away.goals > v.home.goals ? 'away' : null);
        // Final decidida no tempo de jogo (jogo único ou volta, somando a ida): o campeão ergue a taça e dá a volta olímpica.
        const champ = finalChampion(entry.fixture, v.home.goals, v.away.goals);
        if (champ) (live.mms?.find(item => item.index === mm.index) || mm).dir.finale?.({ champion: champ });
        // Empate no mata-mata: a disputa de pênaltis é mostrada ao vivo, cobrança por cobrança, com o resultado que vai
        // para a súmula (mesma semente). Na final, o vencedor dos pênaltis ergue a taça depois.
        const shootout = V2.shootoutPreview?.(entry);
        if (shootout) {
          const current = live.mms?.find(item => item.index === mm.index) || mm;
          current.dir.shootout?.(shootout);
          say('whistle', 'Vai para os pênaltis!', '');
          if (!champ && entry.fixture?.cup && /^Final( · volta)?$/.test(String(entry.fixture.stage || ''))) current.dir.finale?.({ champion: shootout.winner });
        }
        // Derrota em casa: vaia no apito. Invasão: só quando o motor da carreira decidiu que ela acontece (mesma regra, mesma semente).
        if (v.away.goals > v.home.goals) setTimeout(() => view.react('boo', 'home'), 900);
        const invasion = V2.pitchInvasion?.(career, entry.fixture, v.home.goals, v.away.goals);
        if (invasion) setTimeout(() => {
          const current = live?.mms?.find(item => item.index === mm.index);
          if (!current) return;
          current.view.invade(invasion.kind); current.dir.invasion?.(invasion.kind);
          say('invasion', invasion.kind === 'festa' ? 'A torcida invade o gramado para comemorar!' : 'Protesto: torcedores invadem o gramado', 'home');
        }, 1600);
      }); break;
      default: break;
    }
  }
  function finalChampion(fixture, hg, ag) {
    if (!fixture?.cup || !/^Final( · volta)?$/.test(String(fixture.stage || ''))) return null;
    const agg = fixture.leg === 1 && Array.isArray(fixture.agg) ? fixture.agg : [0, 0];
    const home = agg[0] + hg, away = agg[1] + ag;
    return home > away ? 'home' : away > home ? 'away' : null;
  }
  function mobileFrame(elapsed, snap = false) {
    if (!live?.mms?.length) return;
    for (const mm of live.mms) upFrameOne(mm, elapsed, snap);
  }
  function upFrameOne(mm, elapsed, snap) {
    if (!mm.root.isConnected) return;
    const entry = live.entries[mm.index], match = entry.match, dir = mm.dir;
    const auditStart = perfAudit ? performance.now() : 0;
    if (match.events.length > dir.seen) {
      const end = match.events.length;
      for (let i = Math.max(0, dir.seen); i < end; i++) mobileEvent(match.events[i], entry, mm);
      dir.seen = end;
    }
    if (perfAudit) perfSample('eventIntake', performance.now() - auditStart);
    const visualStart = perfAudit ? performance.now() : 0;
    const frozen = pending || live.paused || (live.subs !== null && !live.online) || document.hidden;
    const running = !(live.waiting || live.done || match.finished || match.phase === 'half_time');
    // Ritmo: acompanha a velocidade escolhida e acelera um pouco quando os lances se acumulam.
    // Se o campinho ficar mais de ~1 minuto de jogo atrás do motor, acelera até alcançar.
    const behindTick = dir.paceTick ?? dir.lagTick;
    const lag = behindTick == null ? 0 : Math.max(0, match.tick - behindTick);
    const slow = slowActive();
    let scale = Math.pow(slow ? 1 : live.speed || 1, .9) * Math.min(slow ? 1.25 : 4, 1 + Math.max(0, dir.backlog - 1) * .35 + Math.max(0, lag - 50) / 80);
    // Online: o relógio do servidor não espera. Atrasado, o campo mostra só o que importa (chutes, gols, cartões,
    // pênaltis, substituições) e o resto vira texto; o ritmo sobe aos poucos e o replay encurta.
    if (live.online) { dir.compact?.(lag > 300 ? 1 : lag > 180 ? 2 : lag > 90 ? 4 : 7); scale = Math.max(scale, 1 + Math.max(0, lag - 20) / 50); }
    if ((match.finished || live.done) && !dir.ended && !dir.ceremony) { if (!mm.hurried) { mm.hurried = true; dir.hurry?.(); } scale *= 2.5; }
    else if (dir.ended) scale = Math.min(scale, 1.6);
    // Replay do gol: completo em 1x/2x, curto em 4x, com vários jogos na tela ou em 8x com "Lance em 1x" ligado; nenhum
    // em 8x sem ele. Jogo acabado: pula.
    const sp = live.speed || 1;
    let replayMode = sp <= 2 ? 'full' : sp <= 4 || slowmoOn() ? 'short' : 'off';
    if (replayMode === 'full' && live.mms.length > 1) replayMode = 'short';
    if (live.online && lag > 150) replayMode = lag > 360 ? 'off' : 'short';
    dir.replayMode = replayMode;
    dir.highlights = true; // fim de jogo na tela: melhores momentos até fechar (no MultiView, enquanto os outros jogos rolam)
    // Melhores momentos (fim de jogo na tela) não são pulados aqui: pular a cada quadro trocava de gol 60 vezes por
    // segundo e os jogadores ficavam tremendo. Só o toque na tela passa para o próximo gol.
    if (dir.replayActive && !dir.replayHighlight) { if (match.finished || live.done || (live.online && lag > 240)) dir.skipReplay(); else scale = Math.min(scale, 1.8); }
    // Fluidez: o ritmo muda suave (aceleração e câmera lenta entram e saem em ~0,4 s), nunca aos trancos.
    const real = Math.min(.05, Math.max(0, elapsed / 1000));
    scale = Math.min(live.online ? 7 : 6, scale);
    mm.scale = mm.scale == null || snap ? scale : mm.scale + (scale - mm.scale) * (1 - Math.exp(-real * 4));
    const dt = frozen || snap ? 0 : BrasfcPitch.visualDelta(elapsed, mm.scale);
    const ctx = mm.updateContext ||= {}; ctx.running = running; ctx.share = mm.share;
    pitchLive(mm, match);
    // Passos visuais menores evitam a bola e os jogadores saltarem em 4x/8x.
    if (dt > .06) { dir.update(dt / 2, ctx); dir.update(dt / 2, ctx); }
    else dir.update(dt, ctx);
    mm.t += dt;
    if (perfAudit) perfSample('director', performance.now() - visualStart);
    // Chegou ao apito final na tela: o rodapé confere se já pode liberar o Continuar.
    if (dir.ended && !mm.endSeen) { mm.endSeen = true; live.dirty = true; }
    if (live.done && live.doneAt && !live.screenTimeout && performance.now() - live.doneAt > 45000) { live.screenTimeout = true; live.dirty = true; }
    const flash = mm.flash && mm.flash.until > performance.now() ? mm.flash.ids : null;
    const renderState = mm.renderState ||= { dir, labels: mm.labels, clockOf: tick => V2.eventClock(match, tick).label };
    renderState.flash = flash; renderState.running = running && !frozen; renderState.minute = mm.minute;
    const drawStart = perfAudit ? performance.now() : 0;
    const drawn = mm.view.draw(renderState, live.last ?? performance.now());
    if (perfAudit && drawn) perfSample('canvas', performance.now() - drawStart);
  }
  // Jogos que o motor já encerrou mas a tela ainda está mostrando (a animação alcança o apito final logo depois).
  // O Continuar só libera quando todos chegam ao fim na tela; por segurança, nunca prende a rodada mais de 45 s.
  function screensRunning() {
    if (!live?.done || !upLive() || document.hidden) return 0;
    live.doneAt ||= performance.now();
    if (performance.now() - live.doneAt > 45000) return 0;
    return (live.mms || []).filter(mm => mm.root.isConnected && !mm.dir.ended).length;
  }
  function liveControls() {
    if (!live) return '';
    if (live.online) return onlineControls();
    const upcoming = live.waiting ? live.panels[nextStage()] : null;
    const onScreen = screensRunning();
    const controls = live.subs !== null ? '' : live.done ? (onScreen ? '<button type="button" class="primary" disabled aria-disabled="true" title="O Continuar libera quando todos os jogos terminarem na tela">Aguardando ' + onScreen + (onScreen > 1 ? ' jogos terminarem' : ' jogo terminar') + ' na tela</button>' : btn('Continuar', 'live-close', '', 'primary')) :
      upcoming ? '<span class="sq-wait">' + esc(stageName(live.panels[live.stage])) + ' encerrada.</span>' + btn('Próxima: ' + esc(stageName(upcoming)) + ' <small>' + esc(stageCoaches(upcoming)) + '</small> ' + icon('play', 15), 'live-next', '', 'primary') :
      live.online ? onlineControls() :
      btn(live.paused ? icon('play', 15) + '<span class="lc-txt"> Continuar</span>' : '❚❚<span class="lc-txt"> Pausar</span>', 'live-pause', '', 'small lc-pause', false, ' aria-label="' + (live.paused ? 'Continuar' : 'Pausar') + '"') + [1, 2, 4, 8].map(speed => btn(speed + 'x', 'live-speed', speed, live.speed === speed ? 'small primary' : 'small')).join('') +
        '<button type="button" class="small' + (slowmoOn() ? ' on' : '') + '" data-action="live-slowmo" aria-pressed="' + slowmoOn() + '" title="Gol, trave e defesa do goleiro em 1x (depois volta sozinha à velocidade escolhida)">' + UI_ICON.slow + '<span class="sl-txt">Lance em 1x</span></button>' + btn(icon('options', 16) + '<span class="lc-txt">Tela de jogo</span>', 'screen-ui', '', 'small lc-screen', false, ' aria-label="Tela de jogo" title="Tela de jogo"');
    return controls;
  }
  function liveMarkup() {
    if (!live) return '';
    const mode = live.subs !== null ? ' subs-mode' : upLive() && mobileFocus() >= 0 ? ' mm-mode up-mode' : splitView() ? ' split-mode' : '';
    return '<div class="live-back"><section class="live bf' + mode + '" aria-live="polite"><div class="live-main">' + liveMain() + '</div><footer class="actions spaced">' + liveControls() + '</footer></section></div>';
  }
  /* Simulação e desenho separados: o relógio do jogo avança em passos fixos de 100 ms (o mesmo ritmo em qualquer monitor)
     e a tela só é redesenhada no quadro do monitor (60 a 500 Hz) em que algo mudou. */
  const SIM_STEP = 100;
  // No celular a partida é assistida no campinho animado: 1x fica bem mais calmo (≈ 2,5 min por jogo) para dar
  // tempo de ver as jogadas; 2x/4x/8x aceleram a partir daí.
  const liveStats = { steps: 0, simMs: 0, paints: 0, paintMs: 0, frames: 0, maxStepMs: 0 };
  // Diagnóstico opcional: histogramas limitados, sem gravar logs a cada quadro.
  let perfAudit = null;
  function perfSample(key, ms) {
    if (!perfAudit) return;
    const series = perfAudit[key] ||= { count: 0, sum: 0, max: 0, over8: 0, over16: 0, samples: [] };
    series.sum += ms; series.max = Math.max(series.max, ms);
    if (ms > 8) series.over8++; if (ms > 16.67) series.over16++;
    series.samples[series.count++ % 2048] = ms;
  }
  window.__brasfcPerf = command => {
    if (command === 'start') { perfAudit = {}; return true; }
    if (command === 'stop') { perfAudit = null; return true; }
    if (!perfAudit) return null;
    return Object.fromEntries(Object.entries(perfAudit).map(([key, s]) => {
      const values = s.samples.slice().sort((a,b)=>a-b);
      return [key, { count: s.count, avg: s.sum / s.count, max: s.max, over8: s.over8, over16: s.over16,
        p95: values[Math.floor((values.length - 1) * .95)], p99: values[Math.floor((values.length - 1) * .99)] }];
    }));
  };
  window.__brasfcPitch = () => live?.mm?.dir || null; // usado pelos testes visuais
  window.__brasfcTest = { live: () => live && { slow: Boolean(live.slow && performance.now() < live.slow.until), speed: live.speed, syncWait: live.syncWait || 0, tick: live.tick, introWait: live.introWait, intro: live.mms?.map(mm => mm.dir.intro), paused: live.paused, mms: live.mms?.length }, draft: () => draft, invade: kind => { live?.mms?.[0]?.view.invade(kind); live?.mms?.[0]?.dir.invasion(kind); }, catalog: () => activeCatalog(),
    mms: () => (live?.mms || []).map(mm => ({ dir: mm.dir, match: live.entries[mm.index].match, clock: mm.el.clock.textContent, scale: mm.scale, connected: mm.root.isConnected })), mm: () => { const mm = live?.mms?.[0]; return mm && { dir: mm.dir, match: live.entries[mm.index].match, clock: mm.el.clock.textContent, feed: live.mmFeed[mm.index], view: mm.view, model: upModel(mm.index) }; },
    sub: side => { const mm = live?.mms?.[0]; if (!mm) return null; const match = live.entries[mm.index].match, squad = V2.liveSquad(match, side), out = squad.onPitch.find(item => item.slotPos !== 'GOL'), inn = squad.bench[0]; if (!out || !inn) return null; V2.liveDecide(match, side, { sub: { out: out.id, in: inn.id } }); return { out: out.id, in: inn.id }; }, results: () => career?.results.map(r => [r.home, r.away, r.hg, r.ag].join(':')) || [] }; // testes visuais: montar carreiras específicas (ex.: confronto direto)
  window.__brasfcLive = () => ({ ...liveStats, saveWorkerReady: !!saveStore?.checkpoint, workerSaves, workerFallbacks, tickCredit: live?.tickCredit || 0, pacePressure: live?.pacePressure ?? 1, timers: live ? 1 : 0, queue: live?.queue.length ?? 0, subs: live?.subs ?? null, actor: live?.actor ?? null, stop: live?.batchId ?? 0 });
  function liveFrame(now) {
    if (!live) return;
    const current = live;
    current.frame = requestAnimationFrame(liveFrame);
    liveStats.frames++;
    const elapsed = current.last == null ? 0 : Math.max(0, Math.min(1000, now - current.last));
    current.last = now;
    const running = !(pending || document.hidden || current.paused || current.waiting || current.done || (current.subs !== null && !current.online));
    if (current.mm) {
      // A imagem tem prioridade. O motor roda em pequenos lotes, não em rajadas de 36/72 ticks.
      const start = performance.now();
      mobileFrame(elapsed);
      const urgentBefore = [current.subs, current.done, current.waiting, current.paused, current.screenTimeout].join('|');
      current.acc = 0;
      if (running && live === current) {
        let pressure = 1;
        for (const mm of current.mms) {
          const match = current.entries[mm.index]?.match, dir = mm.dir;
          if (!match || match.finished) continue;
          const at = dir.paceTick ?? dir.lagTick;
          pressure = Math.min(pressure, BrasfcPitch.visualPressure(at == null ? 0 : Math.max(0, match.tick - at), dir.backlog));
        }
        current.pacePressure = (current.pacePressure ?? 1) + (pressure - (current.pacePressure ?? 1)) * (1 - Math.exp(-Math.min(50, elapsed) / 300));
        const speed = liveSpeed();
        if (current.creditSpeed !== speed) { current.tickCredit = 0; current.creditSpeed = speed; }
        // Online o relógio é do servidor: o motor acompanha o horizonte (90 ticks/s em 1x) e acelera suave se ficou
        // para trás. Quem se adapta é o campinho (lances menores resumidos), nunca o relógio.
        if (current.online) current.tickCredit = Math.min(240, (current.tickCredit || 0) + Math.min(50, elapsed) * ONLINE_TPS * (current.speed || 1) * (1 + Math.min(3, Math.max(0, online.live.horizon - current.tick - 45) / 90)) / 1000);
        else current.tickCredit = BrasfcPitch.tickCredit(current.tickCredit, elapsed, speed, current.pacePressure);
        // Orçamento de CPU proporcional ao monitor, sem bloquear a imagem para recuperar atraso.
        const frameMs = Math.max(4, Math.min(16.67, elapsed || 16.67));
        const simStart = performance.now(), deadline = simStart + Math.max(.65, Math.min(2.5, frameMs * .16));
        const limit = Math.min(deadline, start + frameMs * .82);
        let count = 0;
        while (live === current && current.tickCredit >= 1 && count < (current.online ? 40 : 12) && (performance.now() < limit || (count === 0 && now - (current.lastSimAt ?? -Infinity) >= 34))) {
          const ticks = Math.min(current.online ? 6 : 2, Math.floor(current.tickCredit), (current.online ? 40 : 12) - count);
          const at = performance.now();
          if (!liveTick(false, ticks)) { current.tickCredit = 0; break; }
          current.tickCredit -= ticks; count += ticks; current.lastSimAt = now;
          const spent = performance.now() - at;
          liveStats.steps++; liveStats.simMs += spent; liveStats.maxStepMs = Math.max(liveStats.maxStepMs, spent);
          if (perfAudit) perfSample('simulation', spent);
          if (current.paused || current.waiting || current.done || (current.subs !== null && !current.online)) break;
        }
      } else { current.tickCredit = 0; current.pacePressure = 1; }
      // HUD em cadência própria; não recalcular estatísticas e HTML a cada micro-passo.
      const urgent = urgentBefore !== [current.subs, current.done, current.waiting, current.paused, current.screenTimeout].join('|') || current.lastPaintAt == null;
      if (live === current && current.dirty && (urgent || now - current.lastPaintAt >= 100)) {
        current.dirty = false; current.lastPaintAt = now;
        const at = performance.now(); paintLive();
        liveStats.paints++; liveStats.paintMs += performance.now() - at;
        if (perfAudit) perfSample('hud', performance.now() - at);
      }
      return;
    }
    current.tickCredit = 0; current.pacePressure = 1;
    current.acc = running ? current.acc + elapsed : 0;
    let steps = 0;
    while (live === current && current.acc >= SIM_STEP && steps < 8) {
      current.acc -= SIM_STEP; steps++;
      const start = performance.now();
      liveTick(false);
      const spent = performance.now() - start;
      liveStats.steps++; liveStats.simMs += spent; liveStats.maxStepMs = Math.max(liveStats.maxStepMs, spent);
    }
    if (steps >= 8) current.acc = 0;
    if (live === current && current.dirty) {
      current.dirty = false;
      const start = performance.now();
      paintLive();
      liveStats.paints++; liveStats.paintMs += performance.now() - start;
    }
  }
  const ONLINE_TPS = 90, ONLINE_JUMP = 1200; // online: ritmo do servidor em 1x; pula só muito atrás (app em segundo plano)
  const SYNC_TICKS = 120; // ≈ 2 minutos de jogo (1 tick = 1 segundo de jogo)
  function animBehind() {
    if (!live?.mms?.length || document.hidden) { if (live) live.syncSince = null; return false; }
    const behind = live.mms.some(mm => {
      if (!mm.root.isConnected) return false;
      const match = live.entries[mm.index]?.match, at = mm.dir.lagTick;
      return match && !match.finished && at != null && match.tick - at > SYNC_TICKS;
    });
    if (!behind) { live.syncSince = null; return false; }
    // Segurança: animação travada nunca prende o jogo (depois de 6 s de espera seguida, o motor dá um passo).
    live.syncSince ||= performance.now();
    if (performance.now() - live.syncSince > 6000) { live.syncSince = null; return false; }
    live.syncWait = (live.syncWait || 0) + 1;
    return true;
  }
  function liveTick(paint = true, pacedTicks = null) {
    if (!live || pending || document.hidden || live.paused || live.waiting || live.done || (live.subs !== null && !live.online)) return;
    // Entrada dos times pelo túnel: o relógio só começa depois (o resultado não muda, só o momento).
    if (!live.online && (live.introWait || live.mms?.some(mm => mm.root.isConnected && mm.dir.intro))) return;
    // Sincronia (4x/8x): com a animação mais de ~2 minutos de jogo atrás, o motor espera a tela alcançar. O relógio,
    // os lances e o campinho andam juntos; o resultado não muda, só o ritmo.
    // Online: o relógio é do servidor. O aparelho anda no máximo até o horizonte anunciado + a folga; se ficou para trás
    // (aba escondida, aparelho lento), acelera e, muito atrás, pula direto para o ponto atual.
    const behind = live.online ? online.live.horizon - live.tick : 0;
    if (live.online && behind > ONLINE_JUMP && online.live.horizon < 1e8) onlineJump();
    if (!live.online && pacedTicks == null && behind < 600 && animBehind()) return;
    let step = pacedTicks ?? TICKS_PER_FRAME * liveSpeed() * (behind > 600 ? 3 : 1);
    const sequential = isSequential();
    if (live.online) {
      const cap = onlineCap();
      // Relógio parado no limite do servidor (intervalo): a janela do intervalo ainda pode estar esperando a animação.
      if (live.tick >= cap) { onlineBreakCheck(); if (paint) paintLive(); return; }
      step = Math.min(step, cap - live.tick);
    }
    live.tick += step;
    live.panels.forEach((panel, n) => { if ((!sequential || n === live.stage) && !panelOver(panel)) panel.tick += step; });
    for (const [index, entry] of live.activeEntries) {
      if (sequential && entry.panel !== live.stage) continue;
      const until = live.online ? Math.min(live.panels[entry.panel]?.tick ?? live.tick, onlineCap()) : live.panels[entry.panel]?.tick ?? live.tick;
      // No intervalo de um jogo com treinador humano, o jogo para e abre a tela de substituições (online: até o servidor liberar).
      const stopAtBreak = () => live.online ? onlineHeld(entry.match, index) :
        entry.match.phase === 'half_time' && (entry.breakPeriod || 0) < entry.match.period && ['home', 'away'].some(side => isHuman(entry.fixture[side]));
      const needsCoach = event => !entry.match.finished && isHuman(entry.fixture[event.side]) &&
        (event.type === 'red' || (event.type === 'injury' && !entry.match.teams[event.side].ai));
      // Parada do treinador esperando a animação chegar nela: o motor deste jogo espera junto (decisão no mesmo minuto).
      const held = live.queue.some(item => item.entry === index);
      // Depois de uma parada (intervalo, treinador), o motor alcança o relógio aos poucos (no máximo 2 passos por
      // quadro): de uma vez só despejava minutos de lances e a animação ficava muito para trás em 4x/8x.
      let budget = step * 2;
      onlineDue(index, entry);
      while (!held && !entry.match.finished && entry.match.tick < until && !stopAtBreak() && budget-- > 0) {
        const count = entry.match.events.length;
        entry.match.step();
        onlineDue(index, entry);
        let intervene = false;
        for (let i = count; i < entry.match.events.length; i++) if (needsCoach(entry.match.events[i])) { intervene = true; break; }
        if (intervene) break;
      }
      // Online: mudança do meu time que o motor recusou na hora de valer (ex.: as paradas acabaram, o jogador saiu antes).
      if (live.online && entry.match.applied) {
        const applied = entry.match.applied;
        for (let i = entry.appliedSeen ?? 0; i < applied.length; i++) {
          const a = applied[i];
          if (a.rejected && coachIndexOf(entry.fixture[a.side]) === online.index) announce('Mudança não feita: ' + a.rejected + '.', true);
        }
        entry.appliedSeen = applied.length;
      }
      // Processa apenas o sufixo de eventos novo, sem percorrer todos os gols a cada lote.
      const events = entry.match.events;
      let goals = entry.goalsSeen || 0;
      const goalCursor = entry.goalCursor ?? 0;
      if (goalCursor > events.length) goals = 0;
      for (let i = goalCursor > events.length ? 0 : goalCursor; i < events.length; i++) if (events[i].type === 'goal') goals++;
      if (goals > (entry.goalsSeen || 0)) entry.goalTick = live.tick;
      entry.goalsSeen = goals; entry.goalCursor = events.length;
      // Expulsões e lesões do quadro (as de antes do intervalo entram na fila antes dele).
      for (let i = entry.checkedEvents || 0; i < events.length; i++) {
        const event = events[i];
        if (needsCoach(event)) queueIntervention(index, event.side, event.type);
      }
      entry.checkedEvents = events.length;
      // Intervalo: o jogo para e cada treinador dele ganha a própria janela, na ordem de criação. Online, a janela do
      // meu time abre sozinha (sem travar ninguém) e o segundo tempo começa quando o servidor liberar.
      if (live.online) {
        // A janela abre quando a animação chega ao intervalo (até 6 s de espera): antes, os últimos lances do tempo
        // passavam correndo por trás dela.
        onlineBreakCheck(index);
      } else if (stopAtBreak()) {
        entry.breakPeriod = entry.match.period;
        for (const side of coachSides(entry)) queueIntervention(index, side, entry.match.period === 2 ? 'extra' : entry.match.period === 3 ? 'extra-half' : 'half');
      }
    }
    if (live.subs === null && live.queue.length && interventionReady()) openIntervention();
    // Uma liga por vez: a da vez terminou, espera o clique para começar a próxima.
    if (sequential && live.subs === null && panelOver(live.panels[live.stage]) && nextStage() >= 0) live.waiting = true;
    const running = live.activeEntries.some(([, entry]) => !entry.match.finished);
    if (!running && roundMinute() >= 90 && live.tick >= 90 * 60) live.done = true;
    const forceSave = live.paused || live.waiting || live.done;
    if (forceSave || !live.mm) saveLiveProgress(forceSave);
    else scheduleLiveProgress();
    if (paint) paintLive(); else live.dirty = true;
    return true;
  }
  // Registro da rodada ao vivo no save: decisões do treinador e minuto atual, para retomar se o jogo fechar.
  function recordLiveProgress() {
    const log = career.liveLog;
    log.tick = live.tick;
    log.panelTicks = live.panels.map(panel => panel.tick);
    log.stage = live.stage;
    log.speed = live.speed;
    log.progress = live.entries.map(entry => ({
      tick: entry.match?.tick || 0, breakPeriod: entry.breakPeriod || 0, checkedEvents: entry.checkedEvents || 0
    }));
    log.subs = live.subs;
    log.actor = live.subs === null ? null : live.actor;
    log.forced = live.subs !== null && live.forced;
    log.reason = log.forced ? live.reason : null;
    log.resumePaused = live.subs !== null && !live.forced && Boolean(live.resumePaused);
    log.queue = live.queue.map(({ entry, side, reason }) => ({ entry, side, reason }));
  }
  let progressWrite;
  function scheduleLiveProgress() {
    if (!live || live.saveScheduled || progressWrite || !career.liveLog || Date.now() - (live.savedAt || 0) < 4000) return;
    const current = live; current.saveScheduled = true;
    const run = () => { current.saveScheduled = false; if (live === current) saveLiveProgress(); };
    // O registro de progresso é pequeno; o snapshot completo só ocorre em paradas.
    if (typeof requestIdleCallback === 'function') requestIdleCallback(run, { timeout: 1000 });
    else setTimeout(run, 0);
  }
  // Salva apenas a evolução da rodada em um registro pequeno e atômico.
  // Nunca relê/clona/valida a carreira inteira durante a animação, nem em worker.
  async function writeLiveCheckpoint() {
    const target = saveId, base = savedState, log = structuredClone(career.liveLog);
    if (!saveStore.checkpoint || !base?.liveLog || base.year !== log.year ||
        base.week !== log.week || base.liveLog.engine !== log.engine) {
      workerFallbacks++;
      return; // navegador sem IndexedDB: gravação completa nas paradas/saída
    }
    const summary = saveSummary(target, career);
    const writing = writeTail.then(async () => {
      const started = performance.now();
      const result = await saveStore.checkpoint(target, log, summary, saveRevision);
      if (target !== saveId) throw Error('A carreira ativa mudou durante o salvamento.');
      saves = result.saves;
      savedState = { ...savedState, liveLog: log };
      saveRevision = result.revision;
      workerSaves++;
      if (perfAudit) perfSample('liveCheckpoint', performance.now() - started);
    });
    writeTail = writing.catch(() => {});
    try { await writing; }
    catch (error) {
      workerFallbacks++;
      // Não executar fallback síncrono durante jogo corrido.
      // O próximo salvamento completo mantém a proteção contra revisão conflitante.
      if (live && target === saveId && !live.checkpointWarning) {
        live.checkpointWarning = true;
        announce('Não foi possível salvar o progresso automático. Pause para salvar.', true);
      }
    }
  }
  function saveLiveProgress(force = false) {
    if (!live || !career.liveLog || pending || (!force && Date.now() - (live.savedAt || 0) < 4000)) return;
    if (progressWrite) {
      if (force) { const current = live; progressWrite.then(() => { if (live === current) saveLiveProgress(true); }); }
      return;
    }
    live.savedAt = Date.now();
    recordLiveProgress();
    progressWrite = (force ? remember(true) : writeLiveCheckpoint()).catch(fail).finally(() => { progressWrite = null; });
  }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') saveLiveProgress(true); });
  window.addEventListener('pagehide', () => saveLiveProgress(true));
  // Antes de fechar ou reiniciar: termina as gravações pendentes e guarda a partida ao vivo.
  async function flushForExit() {
    await progressWrite;
    await writeTail;
    if (live && career.liveLog && !pending) {
      recordLiveProgress();
      await remember(true);
    }
  }
  window.chrome?.webview?.addEventListener('message', async event => {
    if (event.data !== 'fechar') return;
    try { await flushForExit(); } catch (error) { fail(error); }
    finally { window.chrome.webview.postMessage('fechar'); }
  });
  async function decide(entry, side, change) {
    if (live?.replay) throw Error('Esta rodada já foi jogada no servidor: aqui você assiste.');
    if (live?.online) return onlineDecide(entry, side, change);
    await progressWrite;
    if (!live || !career.liveLog || live.entries[live.subs] !== entry) throw Error('Abra as substituições para ajustar o time.');
    if (!['home', 'away'].includes(side) || !isHuman(entry.fixture[side])) throw Error('Este lado é controlado pelo computador.');
    if (side !== live.actor) throw Error('Só o treinador da vez mexe neste time.');
    V2.liveDecide(entry.match, side, change);
    career.liveLog.decisions.push({ entry: live.entries.indexOf(entry), side, change, tick: entry.match.tick });
    recordLiveProgress();
    await remember(true);
  }
  function startLive(round, resumeAt = null) {
    stopLive();
    const entries = round.entries;
    const panels = livePanels(entries);
    // Em destaque: o jogo do primeiro treinador que joga nesta rodada (os outros ficam nas abas ou nos outros painéis).
    const focus = panels[0]?.matches[0] ?? -1;
    const anyHuman = entries.some(entry => entry.match);
    live = { round, week: round.week, entries, panels, stage: 0, waiting: false, expanded: null, focus: focus >= 0 ? focus : entries.findIndex(entry => entry.match), tick: 0, speed: anyHuman ? 1 : 8, paused: false, done: false, subs: null, actor: null, forced: false, queue: [], batch: [], pick: null, pickSide: null, filter: 'pais', acc: 0, dirty: true };
    live.activeEntries = [...entries.entries()].filter(([, entry]) => !!entry.match);
    if (!anyHuman) {
      // Nenhum treinador humano joga: mostra os jogos mais importantes da semana, com seletor de competição.
      live.filter = liveGroups()[0]?.comp || 'todos';
    }
    if (!entries.length) live.done = true;
    // Entrada dos times (UltraPitch): o relógio espera o campo montar e os times saírem do túnel.
    live.introWait = resumeAt === null && upLive() && window.UltraPitch.get().entrance && !window.UltraPitch.reduced();
    // Gols já marcados (rodada retomada) não acendem o cartão de novo.
    for (const entry of entries) if (entry.match) { entry.goalsSeen = entry.match.events.filter(event => event.type === 'goal').length; entry.goalCursor = entry.match.events.length; }
    if (resumeAt !== null) {
      live.tick = resumeAt;
      live.paused = true;
      const log = career.liveLog;
      live.subs = log.subs ?? null;
      // Janela aberta e fila pendentes voltam como estavam (saves antigos: a janela abre para o primeiro treinador do jogo).
      if (live.subs !== null) {
        const sides = coachSides(entries[live.subs]);
        live.actor = sides.includes(log.actor) ? log.actor : log.actor === null && log.forced === false ? null : sides[0] ?? null;
        live.forced = log.forced ?? true;
        live.resumePaused = log.resumePaused ?? false;
        live.reason = live.forced ? log.reason ?? 'half' : null;
        if (live.forced && live.actor) live.batch.push({ entry: live.subs, side: live.actor, reason: live.reason, coach: coachIndexOf(entries[live.subs].fixture[live.actor]), done: false });
      }
      for (const item of log.queue || []) {
        if (!entries[item.entry]?.match || !['home', 'away'].includes(item.side)) continue;
        const coach = coachIndexOf(entries[item.entry].fixture[item.side]);
        if (coach < 0) continue;
        live.queue.push({ ...item, coach });
        live.batch.push({ ...item, coach, done: false });
      }
      live.speed = [1, 2, 4, 8].includes(log.speed) ? log.speed : live.speed;
      panels.forEach((panel, n) => { panel.tick = log.panelTicks?.[n] ?? Math.max(...panel.matches.map(index => entries[index].match.tick)); });
      live.stage = Math.min(Math.max(0, log.stage || 0), Math.max(0, panels.length - 1));
      if (isSequential()) {
        live.waiting = panelOver(panels[live.stage]) && nextStage() >= 0;
        live.focus = panels[live.stage].matches[0];
      }
      for (const [index, entry] of entries.entries()) {
        if (!entry.match) continue;
        const progress = log.progress?.[index];
        entry.breakPeriod = progress?.breakPeriod ?? ((progress?.halftime || entry.match.half > 1) ? 1 : 0);
        entry.checkedEvents = progress?.checkedEvents ?? entry.match.events.length;
      }
      if (!entries.some(entry => entry.match && !entry.match.finished) && resumeAt >= 90 * 60) live.done = true;
    }
    live.frame = requestAnimationFrame(liveFrame);
    cinema.gameActive(true);
    // Entrada em campo do jogo em destaque (só numa rodada nova com treinador humano).
    const featured = entries[live.focus];
    if (resumeAt === null && anyHuman && featured?.match) {
      live.paused = true;
      const home = teamOf(featured.fixture.home), away = teamOf(featured.fixture.away);
      cinema.moment('matchday', { home, away, comp: compName(featured.fixture) + (fixtureRound(featured.fixture) ? ' · ' + fixtureRound(featured.fixture) : ''), venue: home.stadium || '' })
        .then(() => { if (live && live.round === round && live.subs === null) { live.paused = false; paintLive(); } });
    }
  }
  function paintLive() {
    if (!live || ldrag) return;
    const node = document.querySelector('#live');
    if (!node) return;
    // Os botões do rodapé só são redesenhados quando mudam: recriá-los a cada quadro engolia cliques.
    const controls = live ? [live.done, screensRunning(), live.speed, live.paused, live.subs, live.waiting, live.stage, live.expanded, liveLayout(), live.panels.length, live.online ? onlineKey() : '', upLive() ? 'u' + upMatches().join(',') + '|' + live.upFeature + '|' + (document.documentElement.dataset.mob || '') : ''].join('|') : '';
    const current = node.querySelector('.live');
    // Pausa, velocidade e fim da partida só alteram o rodapé. Não recriar canvases, estádio e diretor.
    const layoutKey = live.subs === null && upLive() && mobileFocus() >= 0
      ? [upMatches().join(','), live.upFeature, live.expanded, document.documentElement.dataset.mob || ''].join('|') : '';
    if (current && node.dataset.controls && layoutKey && node.dataset.upLayout === layoutKey && live.mm && node.dataset.controls !== controls) {
      const footer = current.querySelector('footer.actions');
      if (footer) { const html = liveControls(); if (footer.innerHTML !== html) footer.innerHTML = html; }
      node.dataset.controls = controls;
    }
    if (!current || node.dataset.controls !== controls) {
      // Redesenho completo (pausa, velocidade, substituições): mantém a rolagem da lista de jogos e de cada painel.
      if (current && !current.classList.contains('subs-mode')) {
        live.listScroll = current.querySelector('.live-main')?.scrollTop || 0;
        live.panelScroll = Object.fromEntries([...current.querySelectorAll('.sp-rows')].map(el => [el.dataset.part, el.scrollTop]));
      }
      node.innerHTML = liveMarkup();
      node.dataset.controls = controls;
      node.dataset.upLayout = layoutKey;
      if (live) { live.parts = null; live.mainHtml = live.subs !== null ? liveMain() : null; }
      mobileMount();
      const main = node.querySelector('.live-main');
      if (main && live?.subs === null) {
        main.scrollTop = live.listScroll || 0;
        for (const el of main.querySelectorAll('.sp-rows')) if (live.panelScroll?.[el.dataset.part] != null) el.scrollTop = live.panelScroll[el.dataset.part];
      }
    } else if (live.subs === null && live.mm) {
      mobilePaint();
    } else if (live.subs === null && splitView()) {
      // Tela dividida: só as partes que mudaram são trocadas (a rolagem de cada painel fica onde está).
      const parts = splitParts();
      for (const [key, html] of Object.entries(parts)) {
        if (live.parts?.[key] === html) continue;
        const el = current.querySelector('[data-part="' + key + '"]');
        if (el) el.innerHTML = html;
      }
      live.parts = parts;
    } else {
      const main = current.querySelector('.live-main');
      const fresh = liveMain();
      if (live.mainHtml !== fresh) {
        const top = main.scrollTop;
        const bench = main.querySelector('.bf-side.human .bf-bench');
        const benchTop = bench?.scrollTop || 0;
        main.innerHTML = fresh;
        main.scrollTop = top;
        const nextBench = main.querySelector('.bf-side.human .bf-bench');
        if (nextBench) nextBench.scrollTop = benchTop;
        live.mainHtml = fresh;
      }
    }
    centerLive();
    centerPanels();
  }
  // Ao abrir a rodada (e ao trocar o jogo em destaque), rola até o jogo do treinador, no meio da tela.
  function centerLive() {
    if (!live || live.subs !== null || live.centered === live.focus) return;
    // Celular em pé: o jogo do treinador já está no destaque do topo; rolar a lista o esconderia sob o relógio.
    if (window.BRASFCMobile?.layout === 'port') { live.centered = live.focus; return; }
    const main = document.querySelector('#live .live-main'), row = main?.querySelector('.bf-row.focus');
    if (!row) return;
    live.centered = live.focus;
    const box = main.getBoundingClientRect(), place = row.getBoundingClientRect();
    main.scrollTop += place.top - box.top - (box.height - place.height) / 2;
  }

  /* ---------- propostas ---------- */
  function marketInbox(club, playerId) {
    const offers = V2.marketOffers(career, club.id, playerId);
    const listing = V2.marketListings(career, club.id).filter(entry => !playerId || entry.playerId === playerId);
    const rows = offers.flatMap(offer => {
      const player = findPlayer(club.id, offer.playerId), buyer = career.clubs[offer.buyer];
      if (!player || !buyer) return [];
      return [row([esc(player.name), crest(buyer, 'tiny') + ' ' + esc(buyer.name) + ' · ' + esc(V2.countryName(buyer.country)),
        money(offer.price), 'Rodada ' + offer.deadline, btn('Abrir', 'open-market-offer', offer.id, 'small')])];
    });
    const listed = listing.flatMap(entry => {
      const player = findPlayer(club.id, entry.playerId);
      return player ? ['<li><span>' + esc(player.name) + '</span>' + btn('Retirar da lista', 'market-delist', player.id, 'small') + '</li>'] : [];
    });
    const humans = ocOffersPanel(playerId);
    return humans + (rows.length ? tableMarkup(['Jogador', 'Comprador', 'Valor', 'Prazo', ''], rows, 'grid-table compact') :
      humans ? '' : '<p class="muted">Nenhuma proposta pendente' + (playerId ? ' para este jogador' : '') + '.</p>') +
      (listed.length ? '<h3>À venda</h3><ul class="facts">' + listed.join('') + '</ul>' : '');
  }
  function maybeShowOffer() {
    if (modal || live || route !== 'career') return;
    const club = selectedClub();
    if (!club) return;
    const offers = V2.marketOffers(career, club.id);
    // Online: proposta de outro treinador esperando a minha resposta abre a caixa uma vez.
    const fresh = ocOffers().filter(o => ocMyTurn(o) && !online.seenOffers.has(o.id + o.status));
    if (fresh.length) { fresh.forEach(o => online.seenOffers.add(o.id + o.status)); modal = { type: 'market-inbox' }; return; }
    if (!offers.some(offer => !offer.seen)) return;
    offers.forEach(offer => { offer.seen = true; });
    modal = { type: 'market-inbox' };
  }

  /* ---------- montagem ---------- */
  function careerPage() {
    const club = selectedClub();
    if (!club) return freePage();
    const pages = { overview: onlineOverview, squad, lineup: lineupView, postgame: postGameView, agenda, tables, teams, market: marketView, training, base: baseView, finances, ranking: rankingView, history, nation: nationView, stadium: stadiumView };
    if (view === 'nation' && !myNation()) view = 'squad';
    return careerFrame(club, '<div class="game-body' + (view === 'squad' && !online ? ' with-info squad-side' : '') + '">' + clubPanel(club) +
      '<main class="board">' + ogSubnav() + pages[view](club) + '</main>' + infoPanel(club) + '</div>') +
      modalMarkup(club) + storyMarkup() + '<div id="live">' + liveMarkup() + '</div>';
  }
  // Janela própria (WebView2): a barra de título do Windows acompanha o tema do jogo.
  let captionSent = '';
  function captionTheme() {
    const want = theme === 'light' ? 'tema:claro' : 'tema:escuro';
    if (want === captionSent || !window.chrome?.webview) return;
    captionSent = want;
    try { window.chrome.webview.postMessage(want); } catch { /* fora da janela própria */ }
  }
  const SCROLLERS = '.world-shell, .ct-weeks, .board, .table-wrap, .finance-grid, .st-scroll, .rk-stints, .tv-squad, .tv-clubs, .info-panel, .club-panel, .modal .career-event, .modal, .og-nav nav';
  let lastScrollKey = '';
  // Identidade de uma área rolável: a classe e a posição entre as iguais (sobrevive ao redesenho da mesma tela).
  function scrollId(node) {
    const cls = node.className && typeof node.className === 'string' ? node.className.split(' ')[0] : node.tagName;
    return cls + '#' + [...app.querySelectorAll('.' + cls)].indexOf(node);
  }
  // Liga o banco de dados à carreira: os clubes das ligas não escolhidas aparecem no Mercado (só para contratar).
  const worldTried = new WeakSet();
  function linkWorld() {
    if (!career || online || worldTried.has(career)) return;
    worldTried.add(career);
    V2.attachWorld(career, activeCatalog());
  }
  // Clube da carreira ou, se for do resto do mundo, trazido para a carreira na hora (ficha, proposta, empréstimo).
  function clubFor(id) {
    if (career.clubs[id]) return career.clubs[id];
    return V2.worldClub(career, id) ? V2.adoptClub(career, id) : null;
  }
  // Fatos confirmados pelo estado oficial (não por clique): jogador novo no elenco, venda com dinheiro entrando, título.
  let factsSeen = null;
  function onlineFacts() {
    const coach = career?.coaches?.[online.index], club = coach && career.clubs[coach.clubId];
    if (!club) { factsSeen = null; return; }
    const ids = new Set(club.players.map(p => p.id)), titles = (coach.titles || []).length;
    const seen = factsSeen;
    factsSeen = { room: online.id, club: club.id, ids, titles, budget: club.budget };
    if (!seen || seen.room !== online.id || seen.club !== club.id || !window.BrasfcOnlineMotion) return;
    const fx = reducedMotion ? null : umx;
    if (titles > seen.titles) BrasfcOnlineMotion.celebrate('title', '.world-game-club', fx);
    else if ([...ids].some(id => !seen.ids.has(id))) BrasfcOnlineMotion.celebrate('signing', '.world-game-club', fx);
    else if ([...seen.ids].some(id => !ids.has(id)) && club.budget > seen.budget) BrasfcOnlineMotion.celebrate('sale', '.world-game-club', fx);
  }
  let lastPaintKey = '', lastModalKey = '';
  function render() {
    linkWorld();
    document.documentElement.dataset.theme = theme; captionTheme();
    if (route === 'career' && career?.negotiation && career.negotiation.step !== 'done' && !(career.offers || []).some(entry => entry.id === career.negotiation.offerId)) delete career.negotiation;
    if (route === 'career' && career?.negotiation && (!modal || !['handoff', 'negotiation'].includes(modal.type)) && !live) modal = { type: 'handoff' };
    if (route === 'career' && career) careerEvent();
    if (route === 'career' && career) maybeShowOffer();
    const pages = { home, setup: creation, saves: saveList, packs: patches, career: careerPage, online: () => window.BrasfcOnline ? BrasfcOnline.page() : '<p class="empty">Indisponível.</p>' };
    const focus = document.activeElement?.dataset?.input === 'bid' ? 'bid' : '';
    const closing = !modal && app.querySelector('.modal-back');
    if (closing) cinema.closeGhost(closing);
    // Redesenhar não pode jogar a tela para o topo: guarda e devolve a rolagem de cada área rolável da mesma tela.
    const scrollKey = route + '|' + (route === 'career' ? view : '');
    // Online: a mesma tela é redesenhada quando chegam escudos, uniformes, presença dos amigos ou comandos de outro
    // aparelho. Só a primeira vez anima a entrada; os redesenhos seguintes aparecem parados (sem piscar).
    { const again = !!online && route === 'career' && scrollKey + '|' + financeTab + '|' + marketTab + '|' + marketStage === lastPaintKey;
      lastPaintKey = scrollKey + '|' + financeTab + '|' + marketTab + '|' + marketStage;
      document.documentElement.toggleAttribute('data-repaint', again);
      // A janela aberta (pedido de entrada, propostas...) também só anima quando abre, não a cada redesenho da tela de trás.
      const modalKey = modal ? modal.type + '|' + (modal.request?.accountId || modal.id || '') : '';
      document.documentElement.toggleAttribute('data-repaint-modal', !!online && !!modalKey && modalKey === lastModalKey);
      lastModalKey = modalKey; }
    const scrolls = scrollKey === lastScrollKey ? [...app.querySelectorAll(SCROLLERS)].map(node => [scrollId(node), node.scrollTop, node.scrollLeft]).filter(([, top, left]) => top || left) : [];
    lastScrollKey = scrollKey;
    // Imagens já desenhadas voltam para o mesmo lugar: recriar um <img> (logos em SVG) deixa a imagem em branco
    // por um instante no Safari e a tela "pisca" a cada toque.
    const drawn = new Map();
    for (const img of app.querySelectorAll('img')) {
      if (!img.complete || !img.naturalWidth) continue;
      const key = img.getAttribute('src');
      if (!drawn.has(key)) drawn.set(key, []);
      drawn.get(key).push(img);
    }
    app.classList.toggle('world-online-page', route === 'online');
    window.BrasfcOnlineMotion?.before(app);
    app.innerHTML = pages[route]();
    if (drawn.size) for (const img of app.querySelectorAll('img')) {
      const old = drawn.get(img.getAttribute('src'))?.shift();
      if (!old) continue;
      for (const { name } of [...old.attributes]) if (!img.hasAttribute(name)) old.removeAttribute(name);
      for (const { name, value } of [...img.attributes]) if (old.getAttribute(name) !== value) old.setAttribute(name, value);
      img.replaceWith(old);
    }
    if (scrolls.length) {
      const fresh = new Map([...app.querySelectorAll(SCROLLERS)].map(node => [scrollId(node), node]));
      for (const [key, top, left] of scrolls) { const node = fresh.get(key); if (node) { node.scrollTop = top; node.scrollLeft = left; } }
    }
    if (document.getElementById('market-results')) fitMarket();
    // Menu online em faixa (celular): a aba atual nunca fica escondida fora da tela.
    const tab = route === 'career' && online && !scrolls.length && app.querySelector('.og-nav-side nav [aria-current]');
    if (tab) { const bar = tab.parentElement; if (bar.scrollWidth > bar.clientWidth + 1) { const left = tab.offsetLeft - bar.offsetLeft, right = left + tab.offsetWidth; if (left < bar.scrollLeft || right > bar.scrollLeft + bar.clientWidth - 24) bar.scrollLeft = Math.max(0, left - 24); } }
    motionAfterRender();
    window.BrasfcOnlineMotion?.after(app, { route, view: route === 'career' ? view : '', tab: financeTab + '|' + marketTab + '|' + marketStage });
    if (modal && online) window.BrasfcOnlineMotion?.modalOrigin(document.querySelector('.modal'));
    if (online && route === 'career') onlineFacts();
    if (online && route === 'career' && view === 'lineup' && gridPick) markFit(gridPick, [...app.querySelectorAll('.pitch .slot.on')]);
    if (window.MenuStadium) { if (route === 'home') MenuStadium.show(menuColors()); else MenuStadium.hide(); }
    if (window.BrasfcMobileHome) { const mh = route === 'home' && app.querySelector('.mh'); if (mh) BrasfcMobileHome.mount(mh, { umx: reducedMotion ? null : umx }); else BrasfcMobileHome.unmount(); }
    app.classList.toggle('over-stadium', route === 'home');
    storyAfterRender();
    finAfterRender();
    centre.afterRender();
    if (focus) document.querySelector('[data-input="bid"]')?.focus();
  }

  /* ---------- saves ---------- */
  function saveSummary(id, state) {
    return { id, updated: Date.now(), year: state.year, week: state.week, coaches: state.coaches.length,
      label: state.coaches.map(coach => state.clubs[coach.clubId]?.name || coach.name + ' (sem clube)').join(' / ') };
  }
  let saveStore, savedState, saveRevision = 0, writeTail = Promise.resolve();
  let workerSaves = 0, workerFallbacks = 0;
  function remember(quiet = false) {
    const writing = write();
    return quiet ? writing : cinema.saving(writing);
  }
  function commit(target, state, expected) {
    const cloneAt = perfAudit ? performance.now() : 0;
    const copy = structuredClone(state);
    if (perfAudit) perfSample('saveClone', performance.now() - cloneAt);
    const writing = writeTail.then(() => {
      const at = perfAudit ? performance.now() : 0;
      const saving = saveStore.save(target, copy, saveSummary(target, copy), expected());
      if (perfAudit) perfSample('saveSubmit', performance.now() - at);
      return saving;
    });
    writeTail = writing.catch(() => {});
    return writing.then(result => {
      saves = result.saves;
      return { state: copy, revision: result.revision };
    });
  }
  function setCareer(target, state, record) {
    leaveOnline();
    if (target !== saveId) centre.reset();
    saveId = target;
    career = state;
    savedState = record.state;
    saveRevision = record.revision;
  }
  async function write() {
    // Online: a tela já mostra o efeito (o motor é o mesmo); o envio segue em segundo plano, em lote, na ordem.
    // Se o servidor recusar, onlineSync volta ao estado oficial e o aviso aparece.
    // Quem pediu a ação e espera por ela (a compra, por exemplo) mostra o erro do jeito certo: aqui só avisa o que sobrou.
    if (online) { onlineSync().catch(error => setTimeout(() => { if (!error?.claimed) fail(error); }, 60)); return; }
    const target = saveId;
    try {
      const record = await commit(target, career, () => saveRevision);
      savedState = record.state;
      saveRevision = record.revision;
    } catch (error) {
      if (savedState && target === saveId) {
        const wasLive = live;
        stopLive();
        career = V2.prepareState(structuredClone(savedState));
        const round = career.liveLog && V2.resumeRound(career, career.liveLog);
        if (round) { await preloadRoundKits(round); startLive(round, career.liveLog.tick); }
        if (wasLive && live) live.focus = wasLive.focus;
        modal = null;
        if (route === 'career') render();
      }
      throw error;
    }
  }
  async function createSave(state) {
    const target = id();
    const record = await commit(target, state, () => null);
    setCareer(target, state, record);
    return target;
  }
  function id() { return crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + '-' + Math.random().toString(36).slice(2); }
  function enterCareer() {
    marketTab = 'busca'; marketPage = 0;
    view = 'squad'; currentCompetition = ''; selected = null; browseClub = ''; swapPick = ''; modal = null; story = null; storyPlayed = ''; rankCoach = ''; rankScope = 'all'; stopLive();
    navigate('career');
  }
  async function loadCareer(target) {
    await writeTail;
    let record = await saveStore.load(target);
    const value = structuredClone(record.state);
    const fixedPositions = V2Packs.repairCareerPositions(value, imported);
    if (!value.sponsorDefs && imported?.catalog?.sponsors?.length && value.catalogName === imported.catalog.name) value.sponsorDefs = structuredClone(imported.catalog.sponsors);
    const repaired = fixedPositions + V2Packs.seatCareerCoaches(value, imported) + V2Packs.repairCareerKits(value, imported);
    V2.prepareState(value);
    V2Saves.validate(value);
    const recovered = record.recovered;
    if (repaired) record = await commit(target, value, () => record.revision);
    const round = value.liveLog && V2.resumeRound(value, value.liveLog);
    setCareer(target, value, record);
    enterCareer();
    const coach = career.coaches[0], club = coach && career.clubs[coach.clubId];
    if (!career.liveLog) cinema.moment('load', { club, label: saves.find(save => save.id === target)?.label || club?.name || '', when: 'Temporada ' + career.year + ' · ' + dateOf(career.week) });
    if (round) {
      await preloadRoundKits(round);
      startLive(round, career.liveLog.tick);
      render();
      announce('Rodada retomada no minuto ' + Math.min(90, Math.floor(career.liveLog.tick / 60) + 1) + '.');
    }
    if (recovered) announce('O save atual está inválido. A última cópia válida foi recuperada.');
    else if (fixedPositions) announce('Posições conferidas com o banco de origem.');
  }
  async function backup(target) {
    await writeTail;
    const { state: value } = await saveStore.load(target);
    const name = 'BRASFC-V2-carreira-' + value.year + '-R' + value.week + '.json';
    if (window.BRASFCMobile?.saveFile(name, JSON.stringify(value))) return;
    const url = URL.createObjectURL(new Blob([JSON.stringify(value)], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }
  async function importBackup(file) {
    if (!file || file.size > 100 * 1024 * 1024) throw Error('Escolha um backup de carreira de até 100 MB.');
    let value;
    try { value = JSON.parse(await file.text()); } catch { throw Error('O arquivo selecionado não é um backup JSON válido.'); }
    V2Saves.validate(value);
    V2Packs.repairCareerPositions(value, imported);
    V2Packs.seatCareerCoaches(value, imported);
    V2Packs.repairCareerKits(value, imported);
    await createSave(V2.prepareState(value));
    navigate('saves');
    announce('Carreira importada.');
  }
  async function importPack(source) {
    if (importing) return;
    importing = true;
    const progress = message => {
      packProgress = message;
      if (['packs', 'home', 'setup'].includes(route)) render();
    };
    try {
      const result = typeof source === 'string' ? await V2Packs.fetchOfficial(progress) :
        await V2Packs.fromFiles(source, imported, progress);
      await storage('set', 'pack', result);
      imported = result;
      if (draft) {
        const valid = Object.keys(result.catalog.leagues);
        draft.countries = draft.countries.filter(code => valid.includes(code));
        if (!draft.countries.length) draft.countries = [result.catalog.leagues.BRA ? 'BRA' : valid[0]];
        draft.coaches.forEach(coach => { coach.country = draft.countries[0]; coach.clubId = ''; });
      }
      announce('Banco ativado · ' + result.catalog.name + '. Os times entram nas novas carreiras.');
    } finally {
      importing = false;
      packProgress = '';
      render();
    }
  }
  function checkDraftCoaches() {
    if (!draft.countries.length) throw Error('Marque pelo menos uma liga nacional.');
    if (draft.coaches.some(coach => !coach.name.trim() || !coach.clubId)) throw Error('Preencha o nome e escolha o clube de cada treinador.');
  }
  function stopLive() {
    document.documentElement.classList.remove('live-replay');
    if (live) {
      cancelAnimationFrame(live.frame);
      for (const mm of live.mms || []) {
        mm.view.destroy?.();
        for (const timer of ['bubbleTimer', 'lowerTimer', 'goalTimer', 'scoreTimer']) clearTimeout(mm[timer]);
      }
    }
    live = null;
    cinema.gameActive(false);
  }

  /* ---------- momentos: detectados comparando o estado real da carreira antes e depois ---------- */
  const humanClubs = () => career.coaches.map(coach => coach.clubId).filter(Boolean);
  const divisionLabel = (country, number) => (career.definitions[country]?.divisions.find(item => item.number === number)?.name) || number + 'ª divisão';
  // Confrontos de mata-mata (jogo único ou ida) dos clubes humanos: um novo par é um sorteio.
  function knockoutTies() {
    const humans = new Set(humanClubs());
    return new Map(V2.cupFixtures(career).filter(fixture => (humans.has(fixture.home) || humans.has(fixture.away)) && fixture.stage && !/rodada|volta/.test(fixture.stage))
      .map(fixture => [fixture.comp + '|' + fixture.home + '|' + fixture.away + '|' + fixture.stage, fixture]));
  }
  function snapshot() {
    return { ties: knockoutTies(), champions: Object.fromEntries(Object.entries(career.cups || {}).map(([key, cup]) => [key, cup.champion || null])), complete: career.complete,
      divisions: Object.fromEntries(humanClubs().map(clubId => [clubId, career.clubs[clubId]?.division])), year: career.year };
  }
  function moments(before) {
    if (!before || !career) return;
    const list = [];
    // Títulos de copa (inclusive continentais e Mundial) conquistados agora por um treinador humano.
    for (const [key, cup] of Object.entries(career.cups || {})) {
      if (cup.champion && cup.champion !== before.champions[key] && isHuman(cup.champion)) list.push(['title', { club: teamOf(cup.champion), competition: cup.name }]);
    }
    // Fim da temporada: campeões das ligas humanas e prêmios individuais de cada liga.
    if (career.complete && !before.complete) {
      const leagues = [...new Set(humanClubs().map(clubId => leagueOf(career.clubs[clubId])).filter(Boolean))];
      for (const league of leagues) {
        const rows = V2.sortTable(league.table, career.clubs, league.rulesEdition);
        const champion = league.champion || rows[0]?.id;
        if (isHuman(champion)) list.push(['title', { club: career.clubs[champion], competition: (career.definitions[league.country]?.name ? career.definitions[league.country].name + ' · ' : '') + league.name }]);
      }
      for (const league of leagues.slice(0, 2)) {
        const players = Object.keys(league.table).flatMap(clubId => (career.clubs[clubId]?.players || []).map(player => ({ player, club: career.clubs[clubId] })));
        const scorer = players.reduce((best, entry) => !best || entry.player.goals > best.player.goals ? entry : best, null);
        if (scorer?.player.goals) list.push(['award', { league: league.name, title: 'Artilheiro', player: scorer.player.name, club: scorer.club, value: count(scorer.player.goals, 'gol', 'gols') }]);
        const most = Math.max(0, ...players.map(entry => entry.player.apps || 0));
        const best = players.filter(entry => (entry.player.apps || 0) >= most * .5 && entry.player.apps)
          .reduce((top, entry) => !top || entry.player.ratingSum / entry.player.apps > top.player.ratingSum / top.player.apps ? entry : top, null);
        if (best) list.push(['award', { league: league.name, title: 'Craque da temporada', player: best.player.name, club: best.club, value: 'Nota média ' + (best.player.ratingSum / best.player.apps).toFixed(2).replace('.', ',') }]);
      }
    }
    // Acesso e rebaixamento: a divisão do clube humano mudou na virada da temporada.
    for (const [clubId, division] of Object.entries(before.divisions)) {
      const club = career.clubs[clubId];
      if (!club || !division || club.division === division || career.year === before.year) continue;
      list.push([club.division < division ? 'promotion' : 'relegation', { club, from: divisionLabel(club.country, division), to: divisionLabel(club.country, club.division) }]);
    }
    if (career.year !== before.year) list.push(['season', { year: career.year }]);
    // Sorteios: confrontos de mata-mata que acabaram de ser definidos.
    let draws = 0;
    for (const [key, fixture] of knockoutTies()) {
      if (before.ties.has(key) || draws++ >= 3) continue;
      list.push(['draw', { cup: compName(fixture), stage: fixture.stage.replace(/ · ida$/, ''), home: teamOf(fixture.home), away: teamOf(fixture.away), week: fixture.week }]);
    }
    for (const [kind, data] of list) cinema.moment(kind, data);
  }

  /* ---------- ações ---------- */
  // Conta online e save na nuvem (World Online): a tela é do online.js, os saves continuam os deste aparelho.
  /* ---------- Carreira online (BRASFC World) ----------
     O estado oficial fica no servidor. O jogo baixa a carreira, mostra tudo com as mesmas telas e manda ao servidor
     cada decisão do treinador (as mesmas funções do motor, conferidas lá). A rodada roda no servidor; aqui ela é
     refeita com o mesmo motor, a partir do mesmo estado, só para mostrar os jogos, e o hash confere com o oficial. */
  const ONLINE_FNS = ['moveInGrid', 'applyShape', 'autoGrid', 'saveLineupPreset', 'loadLineupPreset', 'deleteLineupPreset', 'setTraining', 'autoTraining', 'copyTraining',
    'train', 'setTicket', 'setAcademy', 'expandStadium', 'renameStadium', 'upgradeArena', 'restyleArena', 'rebuildArchitecture', 'takeLoan', 'repayLoan', 'toggleWatch',
    'listMarketPlayer', 'unlistMarketPlayer', 'quickSell', 'releasePlayer', 'releaseYouth', 'promoteYouth', 'signProspect', 'negotiateSponsor', 'chooseSponsor', 'chooseSlotSponsor',
    'chooseTv', 'renewContract', 'convinceToStay', 'acceptRetirement', 'hireStaff', 'fireStaff', 'hireFreeAgent', 'exerciseLoanOption', 'actMarketOffer', 'askBoardBudget', 'shiftBudget', 'setAutoRenew',
    'setAssistantSubs', 'leaveNation', 'answerPress', 'answerBoard', 'swapOffer', 'signPrecontract', 'activateReleaseClause', 'requestLoan', 'transfer', 'acceptJob',
    'declineJob', 'toggleCallup', 'autoCallup', 'setSetPiece', 'setAwayKit'];
  const ONLINE_TACTIC = ['formation', 'mentality', 'style', 'intensity', 'corridor', 'grid', 'bench', 'starters', 'instructions', 'freedom', 'roles', 'orders'];
  let online = null;
  // Trocado na montagem (tools/build.mjs) pela impressão digital do motor; o servidor manda a dele.
  const ENGINE_HASH = '__BRASFC_ENGINE__';
  const OC = () => window.BrasfcOnlineCareer;
  const onlineClub = () => career?.clubs[career.coaches[online.index]?.clubId];
  const tacticSnap = () => { const club = onlineClub(); return club ? JSON.stringify(ONLINE_TACTIC.map(key => club.tactic[key] ?? null)) : ''; };
  function tacticPatch() {
    const t = onlineClub().tactic;
    const grid = t.grid && Object.keys(t.grid).length === 11 ? t.grid : null;
    return { formation: t.formation, mentality: t.mentality, style: t.style, intensity: t.intensity, corridor: Number(t.corridor) || 0, grid, bench: Array.isArray(t.bench) ? t.bench : null,
      ...(grid ? {} : { starters: t.starters || [] }), instructions: t.instructions || null, ...([1, 2, 3].includes(t.freedom) ? { freedom: t.freedom } : {}), roles: t.roles || null, orders: t.orders || null };
  }
  // Cada função do motor que muda a carreira, chamada pela interface, também vai para o servidor (na mesma ordem).
  const ONLINE_ORIGINAL = {};
  (function wrapOnline() {
    for (const fn of ONLINE_FNS) {
      const original = ONLINE_ORIGINAL[fn] = V2[fn];
      if (typeof original !== 'function') continue;
      V2[fn] = function (state, ...args) {
        // Com a rodada rolando no servidor, ele recusa qualquer mudança: barramos aqui, antes de mexer na cópia local.
        if (online && state === career && !online.replaying && onlineRoundLive()) throw new Error('A rodada está sendo jogada. Faça isso depois do apito final.');
        const out = original.call(this, state, ...args);
        if (online && state === career && !online.replaying) {
          const copy = JSON.parse(JSON.stringify(args));
          online.queue.push({ fn, args: copy, seq: online.seq = (online.seq || 0) + 1 });
          online.syncError = false;
          queueMicrotask(onlineSyncPaint);
          // A cópia oficial recebe só o que vai ao servidor (marcas de tela, como "já vi", ficam na cópia da interface).
          try { original.call(this, online.base, ...JSON.parse(JSON.stringify(copy))); } catch { online.dirty = true; }
        }
        return out;
      };
    }
  })();
  const onlineRoundLive = () => Boolean(online?.summary?.live?.active);
  // Marcas de tela ("já vi") de janelas de evento: sobrevivem a cada novo estado oficial, para nada reabrir sozinho.
  function onlineSeen(kind, id) { if (online) (online.seen ||= new Set()).add(kind + ':' + id); }
  function onlineReseen() {
    const seen = online?.seen;
    if (!seen?.size || !career) return;
    for (let index = 0; index < career.coaches.length; index++) {
      const office = V2.officeView(career, index);
      if (office?.pending && seen.has('office:' + office.pending.id)) office.pending.seen = true;
      for (const offer of V2.jobsOf(career, index)) if (seen.has('job:' + index + ':' + offerKey(offer))) offer.seen = true;
    }
    for (const [clubId, peneira] of Object.entries(career.peneira || {})) if (seen.has('peneira:' + clubId + ':' + career.year)) peneira.seen = true;
  }
  // Situação do salvamento das ações (fila local → servidor), mostrada no topo sem redesenhar a tela.
  function onlineLineupLock() {
    const sum = online?.summary;
    if (!sum) return null;
    if (sum.live?.active) return { icon: 'play', text: 'A rodada está sendo jogada. Mudanças aqui só depois do apito final; substituições, no ao vivo.', action: btn('Assistir ao vivo', 'oc-watch', '', 'primary') };
    const me = (sum.coaches || []).find(h => h.index === online.index);
    if (me?.ready && sum.mode !== 'agendado') return { icon: 'lineup', text: 'Você está pronto. Para mudar o time, cancele o pronto.', action: btn('Cancelar pronto', 'oc-unready', '', '') };
    return null;
  }
  function onlineSyncState() {
    if (!online) return 'saved';
    if (online.syncError) return 'error';
    if (online.inflight) return 'saving';
    return online.queue.length ? 'pending' : 'saved';
  }
  const SYNC_TEXT = { saved: 'Salvo', saving: 'Salvando…', pending: 'Alterado', error: 'Desfeito' };
  function onlineSyncBadge() {
    const state = onlineSyncState();
    return '<span class="og-sync" data-online-sync data-state="' + state + '" role="status" aria-live="polite"><i></i>' + SYNC_TEXT[state] + '</span>';
  }
  function onlineSyncPaint() {
    const node = document.querySelector('[data-online-sync]');
    if (!node) return;
    const state = onlineSyncState();
    if (node.dataset.state === state) return;
    node.dataset.state = state;
    node.innerHTML = '<i></i>' + SYNC_TEXT[state];
  }
  async function onlineSync() {
    if (!online || online.replaying) return;
    const task = async () => {
      const list = online.queue.splice(0), snap = tacticSnap();
      if (onlineClub() && snap !== online.snap && !career.complete) {
        const patch = tacticPatch();
        list.push({ fn: 'tactic', patch });
        try { applyTacticPatch(online.base.clubs[onlineClub().id], JSON.parse(JSON.stringify(patch))); } catch { online.dirty = true; }
      }
      if (!list.length) { onlineSyncPaint(); return; }
      online.inflight = true; online.syncError = false;
      onlineSyncPaint();
      try {
        const started = performance.now();
        const res = await OC().commands(online.id, list.map(({ seq, ...command }) => command), online.version);
        online.latency = Math.round(performance.now() - started);
        online.snap = snap;
        online.version = res.version;
        // Outro treinador mexeu na carreira desde a nossa versão: o servidor aplicou as nossas ações por cima; a cópia
        // daqui fica um pouco atrás (clubes dos outros) até a próxima rodada, que parte do estado oficial.
        if (res.stale) { online.dirty = true; onlineFreshSoon(); }
        online.inflight = false;
        onlineSyncPaint();
      } catch (error) {
        if (globalThis.BRASFC_ONLINE_DEBUG) console.info('[online] comando recusado', error.message, JSON.stringify(list).slice(0, 300));
        online.inflight = false;
        online.syncError = true;
        // Guarda a recusa para cada ação do lote: quem a pediu recebe o erro mesmo que outro envio a tenha levado.
        for (const command of list) if (command.seq) online.failed.set(command.seq, error);
        onlineSyncPaint();
        setTimeout(() => { if (online?.syncError) { online.syncError = false; onlineSyncPaint(); } }, 4000);
        await onlineReload();
        throw error;
      }
    };
    const want = online.seq || 0, run = online.syncing = (online.syncing || Promise.resolve()).catch(() => {}).then(task);
    // Responde pelas ações feitas até aqui: se um envio anterior levou uma delas e o servidor recusou, o erro vem para cá.
    const claim = () => {
      let first = null;
      for (const [seq, error] of online?.failed || []) if (seq <= want) { first ||= error; online.failed.delete(seq); }
      return first;
    };
    try { await run; }
    catch (error) { claim(); throw error; }
    const missed = claim();
    // A recusa chegou por outro envio (que só avisaria em segundo plano): a partir daqui o erro é de quem pediu.
    if (missed) { missed.claimed = true; throw missed; }
  }
  function onlineAdopt(got) {
    online.base = V2.prepareState(structuredClone(got.state));
    const value = V2.prepareState(got.state);
    online.version = got.version;
    value.activeCoach = online.index; value.ready = [];
    career = value;
    online.snap = tacticSnap();
    online.dirty = false;
    online.queue = [];
    onlineReseen();
  }
  async function onlineReload(message) {
    if (!online) return;
    const id = online.id, got = await OC().download(id);
    if (!online || online.id !== id) return;
    onlineAdopt(got);
    if (route === 'career') render();
    if (message) announce(message);
  }
  let onlineCache = null;
  function leaveOnline() {
    if (!online) return;
    if (!online.dirty && !online.replaying && !online.queue.length && online.base) onlineCache = {id:online.id,state:online.base,version:online.version,index:online.index,engine:online.engine};

    clearInterval(online.poll); clearInterval(online.clockTimer);
    online.socket?.close();
    online = null;
    onlineMedia = null; onlineCrests = null;
    document.documentElement.classList.remove('online-career');
  }
  async function playOnline(id) {
    // Obtém resumo e save em paralelo. Reutiliza um save desta sessão só depois de confirmar a versão oficial.
    const started = performance.now();
    const sumPromise = OC().summary(id).catch(()=>null);
    const cached = onlineCache?.id === id ? onlineCache : null;
    const gotPromise = cached ? sumPromise.then(sum=>sum && sum.version===cached.version && sum.engine===cached.engine ? {...cached,index:sum.me,state:structuredClone(cached.state)} : OC().download(id)) : OC().download(id);
    await writeTail;
    let [got,sum] = await Promise.all([gotPromise,sumPromise]);
    if (sum && got.version < sum.version) got = await OC().download(id);
    stopLive(); leaveOnline(); centre.reset();
    saveId = null; savedState = null; saveRevision = 0;
    online = { id, index: got.index, engine: got.engine, queue: [], failed: new Map(), summary: sum, socket: null, replaying: false, roundAt: sum?.lastRound?.at ?? null, seenOffers: new Set() };
    onlineAdopt(got);
    if (got.engine && got.engine !== ENGINE_HASH) announce('Atualize o jogo: o servidor está com uma versão mais nova do motor.', true);
    document.documentElement.classList.add('online-career');
    marketTab = 'busca'; marketPage = 0; view = 'overview'; currentCompetition = ''; selected = null; browseClub = ''; swapPick = ''; modal = null; story = null; storyPlayed = ''; rankCoach = ''; rankScope = 'all';
    route = 'career';
    const room = online;
    online.socket = OC().connect(id, event => { if (online === room) onlineEvent(event); });
    onlineJoinPrompt();
    // Escudos e uniformes em segundo plano: a liga abre na hora (iniciais coloridas) e as imagens entram quando chegam.
    // Escudos primeiro (pacote pequeno, quase sempre já no aparelho); uniformes chegam com o pacote completo.
    if (onlineCrests?.__id !== id) { onlineCrests = null; OC().crestsFor?.(id).then(map => { if (online === room && Object.keys(map).length) { onlineCrests = Object.assign(Object.create(null), map, { __id: id }); if (!onlineMedia) render(); } }).catch(() => {}); }
    if (onlineMedia?.__id !== id) { onlineMedia = null; OC().media?.(id).then(map => { if (online === room) { onlineMedia = Object.assign(Object.create(null), map, { __id: id }); render(); } }).catch(() => {}); }
    online.clockTimer = setInterval(() => {
      if (!online || route !== 'career') return;
      document.querySelectorAll('[data-world-countdown]').forEach(el => { el.textContent = onlineCountdown(); });
      if (!online.connected && Date.now() - (online.lastPoll || 0) > 5000) { online.lastPoll = Date.now(); onlineCatchUp(); }
    }, 1000);
    render();
    console.info('[online] Entrada na liga: ' + Math.round(performance.now()-started) + ' ms');
  }
  // Dono da liga: treinador pedindo para entrar com a temporada em andamento. Abre a janela assim que o dono entra na
  // carreira (ou quando o pedido chega), um pedido de cada vez; "Depois" guarda até a próxima entrada.
  function onlineJoinPrompt() {
    if (!online?.summary?.owner || live || route !== 'career' || (modal && modal.type !== 'online-join')) return;
    online.joinLater ||= new Set();
    const next = (online.summary.joinRequests || []).find(r => !online.joinLater.has(r.accountId));
    if (!next || modal?.request?.accountId === next.accountId) return;
    if (!modal) { modal = { type: 'online-join', request: next }; render(); }
  }
  function onlineJoinModal() {
    const request = modal.request, team = career.clubs[request.clubId];
    const others = (online.summary?.joinRequests || []).length - 1;
    const coach = team && career.coaches.find(c => c.clubId === team.id);
    return { title: 'Pedido para entrar na liga', body: '<div class="handoff turn-handoff og-joinreq" style="--club:' + (team && /^#[0-9a-f]{6}$/i.test(team.color) ? team.color : '#1c7f6c') + '"><div class="turn-who">' + coachFace(request.name, team || { color: '#1c7f6c' }, 'large') + (team ? crest(team, 'large') : '') + '</div>' +
      '<p class="who"><b>' + esc(request.name) + '</b> quer entrar na liga e assumir o <b>' + esc(team?.name || 'clube') + '</b><small>' + (request.username ? '@' + esc(request.username) + ' · ' : '') + 'pedido de ' + new Date(request.at).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) + '</small></p>' +
      '<p class="muted">' + (coach ? 'Esse clube já tem treinador: recuse o pedido.' : 'Aceito, ele assume o clube do jeito que está (tabela, elenco e caixa) e joga a partir da próxima rodada. Recusado, ele sai da liga.') + (others > 0 ? ' Há mais ' + others + (others > 1 ? ' pedidos' : ' pedido') + ' esperando.' : '') + '</p>' +
      '<div class="actions spaced">' + btn('Depois', 'oc-join-later', '', '') + btn('Recusar', 'oc-join-refuse', '', 'danger') + btn('Aceitar', 'oc-join-accept', '', 'primary', !!coach || onlineRoundLive()) + '</div>' +
      (onlineRoundLive() ? '<p class="muted">A rodada está sendo jogada: aceite depois do apito final.</p>' : '') + '</div>' };
  }
  async function onlineEvent(event) {
    if (!online) return;
    if (globalThis.BRASFC_ONLINE_DEBUG) console.info('[online] evento', event.type, event.version ?? '', event.by ?? '', event.online ?? '');
    if (event.type === 'latency' || event.type === 'socket') {
      if (event.type === 'latency') online.latency = event.ms;
      else { online.connected = event.online; if (event.online) onlineCatchUp(); }
      const node = document.querySelector('[data-world-network]');
      if (node) node.textContent = (online.connected ? 'Conectado' : 'Reconectando') + (online.latency == null ? '' : ' · ' + online.latency + ' ms');
      return;
    }
    if (event.type === 'join-request') {
      if (!online.summary?.owner) return;
      const list = (online.summary.joinRequests || []).filter(r => r.accountId !== (event.request?.accountId || event.removed));
      online.summary.joinRequests = event.request ? [...list, event.request] : list;
      if (event.removed && modal?.type === 'online-join' && modal.request.accountId === event.removed) { modal = null; render(); }
      onlineJoinPrompt();
      return;
    }
    if (event.type === 'hello') {
      online.summary = event;
      onlineJoinPrompt();
      if (modal?.type === 'online-wait') render();
      if (live?.online && event.live?.active) onlineResync(event.live); else onlineCatchUp();
      return;
    }
    if (event.type === 'deleted') {
      const gone = online.id;
      modal = null; stopLive(); online.queue = []; online.dirty = false; leaveOnline();
      if (onlineCache?.id === gone) onlineCache = null;
      await window.BrasfcOnline?.open(onlineHooks); navigate('online');
      announce('Esta liga foi excluída pelo dono.', true);
      return;
    }
    if (event.type === 'play-now-vote') {
      if (online.summary) online.summary.playNowVote = event.vote;
      if (!live && (view === 'overview' || modal?.type === 'online-wait')) render();
      return;
    }
    if (event.type === 'round-start') {
      if (online.summary) { online.summary.playNowVote = null; online.summary.nextRoundAt = null; }
      if (!live && view === 'overview') render();
      return;
    }
    if (event.type === 'league-settings') { if (online.summary) { online.summary.halfSeconds = event.halfSeconds; if (event.schedule) online.summary.schedule = event.schedule; if ('nextRoundAt' in event) online.summary.nextRoundAt = event.nextRoundAt; } if (!live) render(); return; }
    if (event.type === 'live-start') {
      if (online.summary) { online.summary.live = event.live; online.summary.nextRoundAt = null; online.summary.playNowVote = null; }
      if (!live) { modal = null; render(); announce('Rodada iniciada! Toque em Assistir para comandar o time; até lá, o auxiliar comanda por você.'); }
      return;
    }
    if (event.type === 'live-clock') { onlineClock(event); if (online.summary?.live && !live) { online.summary.live.horizon = event.h; } return; }
    if (event.type === 'live-decision') { onlineDecision(event.d); return; }
    if (event.type === 'ready' || event.type === 'presence') {
      if (online.summary) online.summary.coaches = event.coaches;
      if (modal?.type === 'online-wait' || view === 'overview' && !live) render();
      return;
    }
    if (event.type === 'changed') {
      if (event.by !== online.index) onlineApplyRemote(event);
      if (event.by === -1 && event.commands?.some(cmd => cmd.fn === 'fireCoach' && cmd.args[0] === online.index)) { announce('A diretoria te demitiu por ausência (três dias sem aparecer). Veja as propostas de emprego.', true); }
      if (route === 'career' && !live) render();
      return;
    }
    if (event.type === 'offers') { ocOffersEvent(event); return; }
    if (event.type === 'round') {
      if (online.summary) { online.summary.nextRoundAt = event.nextRoundAt || null; online.summary.live = null; }
      await onlineRound({ ...online.summary, ...event, live:null });
    }
  }
  // Ações de outro treinador: aplicadas aqui com o mesmo motor, na mesma ordem do servidor. Se algo não encaixar
  // (ação nossa a caminho, versão pulada, erro), a cópia fica marcada e a rodada parte do estado oficial.
  function onlineApplyRemote(event) {
    if (online.replaying || online.inflight || online.queue.length || !event.commands || event.base !== online.version || live) {
      console.info('[online] ações de outro treinador ficam para o estado oficial', { inflight: online.inflight, fila: online.queue.length, base: event.base, versao: online.version });
      online.dirty = true; onlineFreshSoon(); return;
    }
    try {
      for (const state of [online.base, career]) {
        const coach = state.coaches[event.by], club = coach && state.clubs[coach.clubId];
        for (const cmd of JSON.parse(JSON.stringify(event.commands))) {
          if (cmd.fn === 'tactic') applyTacticPatch(club, cmd.patch);
          else if (cmd.fn === 'nextSeason') V2.nextSeason(state);
          else if (cmd.fn === 'fireCoach') V2.fireCoach(state, ...cmd.args);
          else if (cmd.fn === 'addCoach') V2.addCoach(state, ...cmd.args);
          else if (ONLINE_ORIGINAL[cmd.fn]) ONLINE_ORIGINAL[cmd.fn](state, ...cmd.args);
          else throw Error('ação desconhecida');
        }
      }
      online.version = event.version;
    } catch (error) { console.info('[online] ação de outro treinador não encaixou:', error.message); online.dirty = true; onlineFreshSoon(); }
  }
  // Cópia atrasada (ações de outro treinador que não encaixaram): baixa o estado oficial assim que a tela estiver livre,
  // para preços, caixas e elencos baterem com o servidor sem esperar a próxima rodada.
  function onlineFreshSoon(delay = 1200) {
    if (!online || online.freshTimer) return;
    const room = online;
    room.freshTimer = setTimeout(async () => {
      room.freshTimer = null;
      if (online !== room || !room.dirty) return;
      if (room.replaying || room.inflight || room.queue.length || live || modal || pending) { onlineFreshSoon(2500); return; }
      try { await onlineReload(); } catch { /* tenta de novo na próxima ação */ }
    }, delay);
  }
  /* ---------- transferências entre treinadores (Fase 07) ----------
     A proposta fica na sala do servidor. Quem vende aceita, recusa ou pede mais (uma vez); quem compra aceita ou recusa
     a contraproposta. A transferência é feita no servidor, que manda a mesma chamada do motor para todos os aparelhos. */
  function ocOffers() { return online ? (online.summary?.offers || []).filter(o => o.buyer === online.index || o.seller === online.index) : []; }
  const ocMyTurn = o => (o.seller === online.index && o.status === 'pending') || (o.buyer === online.index && o.status === 'countered');
  async function ocOffer(body) {
    await onlineSync(); // o que mexemos antes vai primeiro, na ordem
    const out = await OC().offers(online.id, body);
    if (online.summary) online.summary.offers = out.offers;
    return out;
  }
  function ocOffersEvent(event) {
    if (online.summary) online.summary.offers = event.offers;
    const e = event.event, o = e?.offer;
    if (o && (o.buyer === online.index || o.seller === online.index) && e.by !== online.index) {
      const other = career.coaches[e.by]?.name || 'O outro treinador';
      const text = { created: other + ' fez uma proposta de ' + money(o.price) + ' por ' + o.name + '.', countered: other + ' pede ' + money(o.counter) + ' por ' + o.name + '.',
        accepted: 'Negócio fechado: ' + o.name + ' por ' + money(o.price) + '.', refused: other + ' recusou a negociação por ' + o.name + '.', cancelled: other + ' retirou a proposta por ' + o.name + '.',
        failed: 'Negociação por ' + o.name + ' cancelada: ' + (e.reason || 'o motor recusou') + '.' }[e.kind];
      if (text) announce(text, e.kind === 'failed');
    }
    if (route === 'career' && !live) render();
  }
  function ocOffersPanel(playerId) {
    if (!online) return '';
    const list = ocOffers().filter(o => !playerId || o.playerId === playerId);
    if (!list.length) return '';
    const rows = list.map(o => {
      const selling = o.seller === online.index, other = career.clubs[selling ? o.to : o.from];
      const value = o.status === 'countered' ? money(o.price) + ' → <b>' + money(o.counter) + '</b>' : '<b>' + money(o.price) + '</b>';
      const actions = selling ? (o.status === 'pending' ? btn('Aceitar e vender', 'oc-offer', 'accept:' + o.id, 'small primary') + btn('Pedir mais', 'oc-offer', 'counter-open:' + o.id, 'small') + btn('Recusar', 'oc-offer', 'refuse:' + o.id, 'small')
        : '<small class="muted">Esperando ' + esc(career.coaches[o.buyer]?.name || '') + '</small>' + btn('Desistir', 'oc-offer', 'refuse:' + o.id, 'small'))
        : (o.status === 'countered' ? btn('Pagar ' + money(o.counter), 'oc-offer', 'accept:' + o.id, 'small primary') + btn('Recusar', 'oc-offer', 'refuse:' + o.id, 'small')
          : '<small class="muted">Esperando ' + esc(career.coaches[o.seller]?.name || '') + '</small>' + btn('Retirar', 'oc-offer', 'refuse:' + o.id, 'small'));
      return '<li class="oc-offer' + (ocMyTurn(o) ? ' my-turn' : '') + '"><span class="oc-dir">' + (selling ? 'Venda' : 'Compra') + '</span>' + (other ? crest(other, 'tiny') : '') +
        '<span class="oc-what"><b>' + esc(o.name) + '</b><small>' + (selling ? 'para ' : 'do ') + esc(other?.name || '') + ' · ' + esc(career.coaches[selling ? o.buyer : o.seller]?.name || '') + '</small></span>' +
        '<span class="oc-price">' + value + '</span><span class="oc-act">' + actions + '</span></li>';
    });
    return '<section class="oc-offers"><h3>Entre treinadores</h3><ul>' + rows.join('') + '</ul></section>';
  }
  // Mesmo efeito do comando "tactic" do servidor (server/src/career.js), aplicado ao clube do outro treinador.
  function applyTacticPatch(club, patch) {
    const t = club.tactic;
    for (const key of ['formation', 'mentality', 'style', 'intensity', 'corridor']) if (patch[key] !== undefined) t[key] = patch[key];
    if (patch.grid !== undefined) { if (patch.grid === null) delete t.grid; else V2.saveGrid(club, patch.grid); }
    if (patch.bench !== undefined) { if (patch.bench === null) delete t.bench; else t.bench = patch.bench; }
    if (patch.instructions !== undefined) { if (patch.instructions === null) delete t.instructions; else t.instructions = V2.motor.sanitizeInstructions(patch.instructions, V2.motor.presetInstructions(t.mentality, t.style)); }
    if (patch.freedom !== undefined) t.freedom = patch.freedom;
    if (patch.roles !== undefined) { if (patch.roles === null) delete t.roles; else t.roles = patch.roles; }
    if (patch.orders !== undefined) { if (patch.orders === null) delete t.orders; else t.orders = patch.orders; }
    if (patch.starters !== undefined && !patch.grid) t.starters = patch.starters;
  }
  // O servidor fecha partidas sem depender da tela. Rodada encerrada nunca abre replay automático.
  let catching = null;
  function onlineCatchUp() {
    if (!online) return;
    const room = online;
    catching ||= (async () => {
      try {
        const sum = await OC().summary(room.id);
        if (online !== room) return;
        room.summary = sum;
        if (!sum.live?.active && (live?.online || sum.version > room.version || (sum.lastRound?.at ?? null) !== room.roundAt)) await onlineRound(sum);
        else if (sum.live?.active && live?.online) onlineResync(sum.live);
        else if (!live) render();
      } catch (error) { if (online === room) { if (error?.code === 'career_not_found') onlineEvent({ type: 'deleted' }); else fail(error); } }
    })().finally(() => { catching = null; });
    return catching;
  }
  async function onlineRound(sum) {
    if (!online || online.loadingResult) return;
    const room = online;
    const wasWatching = !!live?.online;
    room.loadingResult = true;
    // Assistindo: o campinho termina os últimos lances (até 10 s) antes do resultado; o placar oficial é o mesmo.
    const since = performance.now(), current = live;
    const showing = () => live === current && live?.online && !document.hidden && live.mms?.some(mm => mm.root.isConnected && !mm.dir.ended);
    // Disputa de pênaltis na tela: espera ela terminar (até 90 s), em vez de cortar no meio das cobranças.
    const decider = new Map();
    const shooting = () => live === current && live?.mms?.some(mm => {
      if (!mm.root.isConnected || mm.dir.ended) return false;
      if (!decider.has(mm.index)) decider.set(mm.index, Boolean(V2.shootoutPreview?.(live.entries[mm.index])));
      return decider.get(mm.index) || mm.dir.shoot || mm.dir.ceremony;
    });
    while (online === room && showing() && performance.now() - since < (shooting() ? 90000 : 10000)) await new Promise(done => setTimeout(done, 250));
    if (online !== room) { room.loadingResult = false; return; }
    room.socket?.setWatching(false);
    stopLive(); room.live = null; room.replaying = false; room.pendingSum = null;
    document.documentElement.classList.remove('live-online');
    if (modal?.type === 'online-wait') modal = null;
    try {
      // Rodada nova de fato x simples sincronização (reconexão, ação de outro treinador): só a rodada nova avisa e
      // volta para a Central; a sincronização é silenciosa e mantém a tela em que o treinador está.
      const newRound = (sum.lastRound?.at ?? null) !== room.roundAt;
      const got = await OC().download(room.id);
      if (online !== room) return;
      onlineAdopt(got); room.roundAt = sum.lastRound?.at ?? null;
      room.summary = { ...room.summary, ...sum, live: null };
      const club = selectedClub();
      const last = club && career.results.findLast(r => r.home === club.id || r.away === club.id);
      if (wasWatching && last) { postGame = {id:last.id,week:last.week,club:club.id}; postMore = false; postFresh = true; view='postgame'; }
      else if (newRound) view='overview';
      render();
      if (newRound || wasWatching) announce('Rodada encerrada: resultados oficiais atualizados.');
    } catch(error) { if(online===room) fail(error); }
    finally { room.loadingResult = false; }
  }
  async function onlineWatch() {
    if (!online || online.liveStarting || live) return;
    if (online.engine && online.engine !== ENGINE_HASH) { announce('Atualize o jogo para assistir ao vivo.', true); return; }
    const room=online, sum=await OC().summary(room.id);
    if(online!==room) return;
    room.summary=sum;
    if (!sum.live?.active) { await onlineRound(sum); return; }
    await onlineLiveStart({...sum.live,version:sum.version});
  }
  async function onlineStopWatching() {
    if (!online) return;
    const playing = online.live?.participants?.includes(online.index);
    online.socket?.setWatching(false);
    if (playing) announce('Você saiu da partida: o auxiliar comanda o seu time até você voltar a assistir.'); stopLive(); online.live=null; online.replaying=false;
    document.documentElement.classList.remove('live-online');
    await onlineReload(); view='overview'; render();
  }
  // Fecha a rodada refeita: confere o hash com o servidor; se não bater, baixa o oficial.
  async function onlineFinish(before, played) {
    // Rodada ao vivo que terminou aqui antes do aviso do servidor chegar: busca o resultado oficial.
    for (let i = 0; !online.pendingSum && i < 30; i++) {
      const sum = await OC().summary(online.id).catch(() => null);
      if (sum && !sum.live && (sum.lastRound?.at ?? null) !== (online.live?.roundAt ?? null)) { online.pendingSum = sum; online.roundAt = sum.lastRound?.at ?? null; }
      else await new Promise(resolve => setTimeout(resolve, 1000));
    }
    const sum = online.pendingSum;
    online.pendingSum = null;
    online.live = null;
    document.documentElement.classList.remove('live-online');
    if (!sum) { online.replaying = false; await onlineReload('Rodada encerrada no servidor: carreira atualizada.'); return; }
    const sha = await OC().sha256(JSON.stringify(career));
    online.replaying = false;
    if (sha !== sum.sha) {
      console.warn('[online] rodada refeita diferente da oficial; usando o estado do servidor');
      if (globalThis.BRASFC_ONLINE_DEBUG) {
        const mine = JSON.parse(JSON.stringify(career)), official = (await OC().download(online.id)).state;
        const diff = (x, y, path = '') => { if (JSON.stringify(x) === JSON.stringify(y)) return null; if (!x || !y || typeof x !== 'object' || typeof y !== 'object') return path + ': ' + JSON.stringify(x)?.slice(0, 120) + ' ≠ ' + JSON.stringify(y)?.slice(0, 120); for (const k of new Set([...Object.keys(x), ...Object.keys(y)])) { const d = diff(x[k], y[k], path + '.' + k); if (d) return d; } return path; };
        console.info('[online] diferença', diff(mine, official));
      }
      await onlineReload();
    }
    else {
      online.version = sum.version;
      online.base = structuredClone(career);
      career.activeCoach = online.index; career.ready = [];
      online.snap = tacticSnap(); online.dirty = false;
    }
    const club = selectedClub();
    const last = played !== null && club && career.results.slice(played).findLast(result => result.home === club.id || result.away === club.id);
    postGame = last ? { id: last.id, week: last.week, club: club.id } : null; postMore = false; postFresh = true;
    view = last ? 'postgame' : 'squad'; selected = null; swapPick = '';
    render();
    if (career.complete) announce('Temporada encerrada! Veja as tabelas e comece a próxima.');
    moments(before);
  }
  async function onlineReady(on) {
    // A tela muda na hora (pronto / cancelado); o servidor confirma em seguida e, se recusar, volta como estava.
    const room = online, before = online.summary;
    const coaches = (before?.coaches || []).map(h => h.index === online.index ? { ...h, ready: on } : h);
    online.summary = { ...before, coaches };
    modal = on ? { type: 'online-wait' } : null;
    render();
    try {
      await onlineSync();
      const got = await OC().ready(online.id, on);
      if (online !== room) return;
      online.summary = { ...online.summary, ...got };
    } catch (error) {
      if (online === room) { online.summary = before; if (modal?.type === 'online-wait') modal = null; render(); }
      throw error;
    }
    if (online !== room) return;
    if (modal?.type === 'online-wait' || view === 'overview') render();
    // Confere já (quem confirmou por último dispara a rodada) e, enquanto espera, de tempos em tempos: se o WebSocket
    // cair (rede instável, proxy), a rodada aparece mesmo assim.
    if (on) onlineCatchUp();
    clearInterval(online.poll);
    if (on) online.poll = setInterval(() => { if (!online || modal?.type !== 'online-wait') return clearInterval(online?.poll); if (!online.connected) onlineCatchUp(); }, 6000);
  }
  // Painel "Treinadores" no online: você, quem confirmou o time e quem está conectado agora.
  function onlineCoachState(index) {
    const coach = online.summary?.coaches?.[index];
    if (!coach) return index === online.index ? 'você' : '—';
    return (index === online.index ? 'você · ' : '') + (coach.ready ? 'pronto' : 'escalando') + (coach.online ? ' · online' : '');
  }
  // Anel de prontos da sala de espera (quantos confirmaram de quantos precisam; ausente conta como resolvido).
  function ocwRing(coaches) {
    const done = coaches.filter(coach => coach.ready).length, total = Math.max(1, coaches.length);
    return '<div class="ocw-ring" style="--p:' + Math.round(done / total * 100) + '"><b>' + done + '/' + total + '</b><small>prontos</small></div>';
  }
  function onlineWaitModal() {
    const sum = online.summary || { coaches: [] }, agendado = sum.mode === 'agendado';
    const list = '<ol class="turn-order">' + sum.coaches.map(coach => {
      const state = coach.ready ? 'done' : coach.absent ? 'away' : 'wait';
      return '<li class="' + state + '"><i>' + (coach.ready ? '✓' : coach.index + 1) + '</i>' + esc(coach.name) + '<small>' + (coach.ready ? 'pronto' : coach.absent ? 'ausente · o auxiliar escala' : coach.clubId ? 'escalando' : 'sem clube') + (coach.online ? ' · online' : '') + '</small></li>';
    }).join('') + '</ol>';
    const next = sum.nextRoundAt ? new Date(sum.nextRoundAt).toLocaleString('pt-BR', { weekday: 'short', hour: '2-digit', minute: '2-digit' }) : '';
    return { title: agendado ? 'Time confirmado' : 'Aguardando os treinadores',
      body: '<div class="handoff turn-handoff ocw-wait">' + ocwRing(sum.coaches) + '<p class="who">' + (agendado ? 'A rodada será jogada <b>' + esc(next) + '</b>, com ou sem todos online.' : 'A rodada começa quando todos confirmarem. Quem some por 48 h não trava a rodada; com 72 h, a diretoria demite.') + '</p>' + list +
        '<p class="muted">' + (online.connected === false ? 'Reconectando ao servidor… ' : '') + 'Para mudar o time, cancele o pronto.</p><div class="actions spaced">' + btn('Cancelar pronto', 'oc-unready', '', '') +
        (agendado ? onlineVoteButton() : '') + '</div></div>' };
  }
  /* ---------- Ultra Pitch Online (Fase 06) ----------
     A rodada dos treinadores é jogada ao vivo no servidor. O aparelho roda o mesmo motor até o horizonte que o servidor
     anuncia (+ uma folga) e aplica cada decisão no tick que o servidor marcou: todos veem o mesmo jogo. Ver
     server/src/live.js. */
  const onlineCap = () => online.live.horizon;
  const onlineHeld = (match, index) => match.phase === 'half_time' && (online.live?.released?.[index] || 0) < match.period;
  const byTick = (a, b) => a.tick - b.tick || a.seq - b.seq;
  function onlineQueues(decisions) {
    const queues = {};
    for (const d of decisions || []) (queues[d.entry] ||= []).push(d);
    for (const queue of Object.values(queues)) queue.sort(byTick);
    return queues;
  }
  // Decisões vencidas da partida: valem no tick marcado, antes do próximo passo (o mesmo contrato do V2.resumeRound).
  function onlineDue(index, entry) {
    const queue = live?.queues?.[index];
    while (queue?.length && queue[0].tick <= entry.match.tick) {
      const d = queue.shift();
      if (d.tick < entry.match.tick) { online.dirty = true; continue; } // chegou tarde demais: o fim da rodada confere e corrige
      if (!entry.match.finished) try { V2.liveDecide(entry.match, d.side, structuredClone(d.change)); } catch { /* o servidor também recusou */ }
    }
  }
  // Leva as partidas até o tick do servidor (entrada no meio da rodada ou aparelho muito atrás), sem animar.
  function onlineAdvance(round, queues, target, held) {
    round.entries.forEach((entry, index) => {
      if (!entry.match) return;
      const due = () => { const queue = queues[index]; while (queue?.length && queue[0].tick <= entry.match.tick) { const d = queue.shift(); if (d.tick === entry.match.tick && !entry.match.finished) try { V2.liveDecide(entry.match, d.side, structuredClone(d.change)); } catch { /* recusada */ } } };
      due();
      while (!entry.match.finished && entry.match.tick < target && !held(entry.match, index)) { entry.match.step(); due(); }
    });
  }
  function onlineJump() {
    const target = online.live.horizon;
    live.jumps = (live.jumps || 0) + 1;
    onlineAdvance(live.round, live.queues, target, onlineHeld);
    for (const entry of live.entries) if (entry.match) { entry.goalsSeen = entry.match.events.filter(event => event.type === 'goal').length; entry.goalCursor = entry.checkedEvents = entry.match.events.length; }
    live.tick = target;
    live.panels.forEach(panel => { panel.tick = target; });
    live.dirty = true;
  }
  // Começo da rodada ao vivo (ou entrada no meio dela): monta a mesma rodada do servidor a partir do estado oficial.
  async function onlineLiveStart(snap) {
    if (!online || live || online.liveStarting || !snap?.active) return;
    online.liveStarting = true;
    const id = online.id;
    try {
      let base = V2.prepareState(structuredClone(online.base));
      let refreshSnap = false;
      if (online.dirty || online.queue.length || (snap.version != null && snap.version !== online.version)) {
        const got = await OC().download(id);
        if (got.version !== snap.version) { await onlineCatchUp(); return; }
        base = V2.prepareState(got.state); online.version = got.version; refreshSnap = true;
      }
      if (!online || online.id !== id || live) return;
      if (modal?.type === 'online-wait') modal = null;
      clearInterval(online.poll);
      if (refreshSnap) {
        const recent = await OC().summary(id);
        if (!online || online.id !== id || !recent.live?.active || recent.version !== snap.version) { if(online?.id===id) await onlineRound(recent); return; }
        snap = {...recent.live,version:recent.version};
      }
      career = base;
      online.replaying = true;
      let out = null;
      for (let i = 0; i <= career.coaches.length && !out?.round; i++) out = V2.submitTurn(career, { live: true });
      if (!out?.round) throw Error('A rodada não abriu aqui.');
      const queues = onlineQueues(snap.decisions);
      online.live = { horizon: snap.horizon, lead: snap.lead, released: snap.released || {}, pause: snap.pause, brk: snap.brk, votes: snap.votes || {},
        used: snap.pausesUsed || {}, perCoach: snap.pausesPerCoach || 2, perRound: snap.pausesPerRound || 3, participants: snap.participants || [], seen: new Set((snap.decisions || []).map(d => d.seq)),
        roundAt: online.roundAt, halfSeconds:snap.halfSeconds || online.summary?.halfSeconds || 30, pl: 0, bl: snap.brk ? Math.max(0,snap.brk.until-Date.now()) : 0 };
      onlineAdvance(out.round, queues, snap.horizon, onlineHeld);
      preloadRoundKits(out.round).catch(()=>{});
      startLive(out.round);
      live.online = true; live.introWait = false; online.socket?.setWatching(true);
      live.queues = queues;
      // Em destaque: o meu jogo (cada aparelho começa no próprio time).
      const mine = live.entries.findIndex(entry => entry.match && coachSides(entry).length);
      if (mine >= 0) { live.focus = mine; const panel = live.panels.findIndex(item => item.matches.includes(mine)); if (panel >= 0) live.stage = panel; }
      live.speed = snap.speed || 1;
      if (snap.horizon >= 0) { live.tick = snap.horizon; live.panels.forEach(panel => { panel.tick = snap.horizon; }); live.introWait = false; }
      document.documentElement.classList.add('live-online');
      render();
      const playing = online.live.participants.includes(online.index);
      announce(playing ? 'Rodada ao vivo! Substituições e tática valem na hora, para todos.' : 'Rodada ao vivo. Você está assistindo.');
    } catch (error) {
      online.replaying = false;
      fail(error);
    } finally { if (online) online.liveStarting = false; }
  }
  function onlineResync(snap) {
    if (!live?.online || !online?.live || !snap) return;
    for (const d of snap.decisions || []) onlineDecision(d);
    Object.assign(online.live,{horizon:snap.horizon,released:snap.released||{},pause:snap.pause,brk:snap.brk,halfSeconds:snap.halfSeconds||online.live.halfSeconds});
    if (snap.horizon > live.tick) onlineJump();
  }
  function onlineClock(event) {
    const state = online?.live;
    if (!state) return;
    const pausedBefore = state.pause, brkBefore = state.brk;
    Object.assign(state, { horizon: event.h, pause: event.p, brk: event.b, released: event.r || {}, votes: event.v || {}, used: event.u || {}, pl: event.pl || 0, bl: event.bl || 0, at: performance.now() });
    if (live?.online) {
      live.speed = event.s || live.speed;
      if (!pausedBefore && event.p?.medical) onlineMedical(event.p);
      else if (!pausedBefore && event.p) announce(event.p.by === online.index ? 'Jogo pausado por você (até 1 minuto).' : 'Jogo pausado por ' + (career.coaches[event.p.by]?.name || 'um treinador') + '.');
      if (brkBefore && !event.b) {
        // O intervalo acabou no servidor (tempo esgotado ou todos prontos): a janela fecha e o jogo segue, sem esperar o "Voltar".
        const entry = live.subs !== null ? live.entries[live.subs] : null;
        if (entry?.match?.phase === 'half_time') closeSubs();
        announce('Segundo tempo!');
      }
      live.dirty = true;
    }
  }
  // Parada médica: lesão no meu time (sem o auxiliar). O jogo para para todos até eu trocar ou tocar em Continuar;
  // em 20 s sem decisão, o servidor põe o reserva da mesma posição.
  function onlineMedical(pause) {
    const m = pause.medical, entry = live.entries[m.entry], name = entry?.match.player(m.player)?.name || 'Jogador';
    if (pause.by !== online.index) { announce('Parada médica: ' + name + ' se machucou (' + teamOf(entry.fixture[m.side]).name + '). O jogo volta em instantes.'); return; }
    announce('Parada médica: ' + name + ' se machucou. Escolha quem entra ou toque em Continuar. Em 20 s, o auxiliar põe o reserva da posição.', true);
    if (live.subs === null) {
      Object.assign(live, { subs: m.entry, actor: m.side, forced: false, pick: m.player, pickSide: m.side, pickWhere: 'pitch', advancedSide: null, mobSide: null, turnKey: (live.turnKey || 0) + 1 });
      paintLive();
    }
  }
  function onlineDecision(d) {
    const state = online?.live;
    if (!state || !d || state.seen.has(d.seq)) return;
    state.seen.add(d.seq);
    if (!live?.online) return;
    const queue = live.queues[d.entry] ||= [];
    queue.push(d); queue.sort(byTick);
    const entry = live.entries[d.entry];
    if (entry?.match) onlineDue(d.entry, entry);
    live.dirty = true;
  }
  async function onlineDecide(entry, side, change) {
    if (coachIndexOf(entry.fixture[side]) !== online.index) throw Error('Você só mexe no seu time.');
    const index = live.entries.indexOf(entry);
    const res = await online.socket.ask({ t: 'decide', entry: index, side, change });
    if (!res.ok) throw Error(res.error || 'O servidor recusou a mudança.');
    for (const d of res.ds || [res.d]) onlineDecision(d);
    if (res.d.tick > entry.match.tick) announce(change.subs ? count(change.subs.length, 'troca enviada', 'trocas enviadas') + ': entram juntas na próxima parada, para todos.' : 'Mudança enviada: vale em instantes, no mesmo lance para todos.');
  }
  async function onlineAsk(message, done) {
    const res = await online?.socket?.ask(message);
    if (!res?.ok) { announce(res?.error || 'Sem resposta do servidor.', true); return false; }
    if (done) announce(done);
    return true;
  }
  // A animação do jogo já mostrou tudo o que o motor jogou (ou não está na tela)?
  function onlineAnimAt(index) {
    const entry = live.entries[index], mm = live.mms?.find(item => item.index === index && item.root.isConnected);
    if (!mm || document.hidden || mm.dir.ended || (mm.dir.caughtUp && mm.dir.seen >= entry.match.events.length)) return true;
    entry.breakWait ||= performance.now();
    return performance.now() - entry.breakWait > 6000;
  }
  function onlineBreakCheck(only = null) {
    for (const [index, entry] of live.activeEntries) {
      if ((only !== null && index !== only) || !onlineHeld(entry.match, index) || (entry.onlineBreak || 0) >= entry.match.period || !onlineAnimAt(index)) continue;
      entry.onlineBreak = entry.match.period; entry.breakWait = null; onlineBreakOpen(index);
    }
  }
  // Intervalo do meu jogo: abre a janela de substituições sem travar ninguém.
  function onlineBreakOpen(index) {
    const entry = live.entries[index], sides = coachSides(entry);
    if (!sides.length || live.subs !== null) return;
    Object.assign(live, { subs: index, actor: sides[0], forced: false, pick: null, pickSide: null, pickWhere: null, advancedSide: null, mobSide: null, turnKey: (live.turnKey || 0) + 1 });
    announce('Intervalo! Ajuste o time e toque em Pronto. O segundo tempo começa quando todos estiverem prontos, ou em 15 segundos.');
  }
  const seconds = ms => Math.max(0, Math.ceil(ms / 1000)) + 's';
  // Muda quando o rodapé online precisa ser redesenhado (pausa, intervalo, votos, contagem regressiva).
  function onlineKey() {
    const state = online?.live;
    if (!state) return '';
    const since = state.at ? performance.now() - state.at : 0;
    return JSON.stringify([state.pause, state.brk?.ready, !!state.brk, state.used, state.votes, state.myVote, state.pause ? Math.ceil((state.pl - since) / 1000) : 0, state.brk ? Math.ceil((state.bl - since) / 1000) : 0]);
  }
  function onlineControls() {
    const state = online.live, me = online.index, playing = state.participants.includes(me);
    const since = state.at ? performance.now() - state.at : 0;
    let html = '<span class="ol-live-note">' + state.halfSeconds + 's por tempo · ao vivo</span>';
    if (state.brk) html += '<span class="ol-live-note">Intervalo · ' + seconds(state.bl - since) + '</span>';
    else if (state.pause?.medical) html += '<span class="ol-live-note">Parada médica · ' + seconds(state.pl - since) + '</span>' + (state.pause.by===me ? btn('Continuar sem trocar','live-pause','','small') : '');
    else if (state.pause) html += '<span class="ol-live-note">Pausa · ' + seconds(state.pl - since) + '</span>' + (state.pause.by===me ? btn('Continuar','live-pause','','small primary') : '');
    else if (playing && state.perCoach > (state.used[me]||0) && Object.values(state.used || {}).reduce((a, b) => a + b, 0) < (state.perRound || 3)) html += btn('Pausar','live-pause','','small');
    return html + btn('Voltar à central','oc-stop-watch','','small') + btn('Tela de jogo','screen-ui','','small');
  }
  // Diagnóstico (só com BRASFC_ONLINE_DEBUG): estado da rodada ao vivo neste aparelho.
  globalThis.BRASFC_ONLINE_DEBUG && (globalThis.__onlineTamper = fn => fn(career, online));
  globalThis.BRASFC_ONLINE_DEBUG && (globalThis.__onlineWrite = () => write());
  globalThis.BRASFC_ONLINE_DEBUG && (globalThis.__onlineBase = async () => online && { version: online.version, dirty: !!online.dirty, sha: await OC().sha256(JSON.stringify(online.base)) });
  globalThis.BRASFC_ONLINE_DEBUG && (globalThis.__onlineLive = () => ({ tick: live?.tick, jumps: live?.jumps || 0, lag: (live?.mms || []).map(mm => { const m = live.entries[mm.index]?.match, at = mm.dir.lagTick; return m && at != null ? m.tick - at : 0; }), scale: live?.mms?.[0]?.scale, online: live?.online, subs: live?.subs, focus: live?.focus, speed: live?.speed, horizon: online?.live?.horizon,
    brk: online?.live?.brk, released: online?.live?.released, matches: live?.entries.map((entry, i) => entry.match && [i, entry.match.tick, entry.match.phase, entry.match.period, entry.onlineBreak || 0]).filter(Boolean) }));
  window.BrasfcOnlineCareer?.setApp({
    play: id => playOnline(id).catch(fail),
    crest: (id, info, size = 'small') => {
      // Banco deste aparelho primeiro; sem escudo nele (banco público), vale o escudo do banco online.
      const local = activeCatalog().clubs?.[id];
      const club = local ? (pic(local, 'crest') || !info?.crest ? local : { ...local, crest: info.crest }) : (info?.name ? info : null);
      return club ? crest(club, size) : '';
    },
    leagueName: (code, number) => activeCatalog().leagues?.[code]?.divisions?.find(d => d.number === number)?.name,
    money: value => money(value),
    announce: (message, error) => announce(message, error),
    forget: id => { if (onlineCache?.id === id) onlineCache = null; },
  });
  const onlineHooks = {
    localSaves: () => saves,
    readLocal: target => saveStore.load(target),
    importState: async value => {
      V2Saves.validate(value);
      V2Packs.repairCareerPositions(value, imported);
      V2Packs.seatCareerCoaches(value, imported);
      V2Packs.repairCareerKits(value, imported);
      return createSave(V2.prepareState(value));
    },
    play: target => loadCareer(target),
    rerender: () => { if (route === 'online') render(); },
    announce: (message, error) => announce(message, error),
  };
  async function dispatch(action, value) {
    if (action.startsWith('online-') && window.BrasfcOnline) { await BrasfcOnline.act(action, value); return; }
    if (live?.replay && ['live-subs', 'live-advanced', 'live-assistant', 'live-tactic'].includes(action)) { announce('Rodada oficial do servidor: aqui você assiste. Mudanças durante o jogo online chegam com o Ultra Pitch Online.'); return; }
    switch (action) {
      case 'route': modal = null; stopLive(); if (online) { await onlineSync(); leaveOnline(); } navigate(value); break;
      case 'menu': modal = null; if (online) { await onlineSync(); stopLive(); leaveOnline(); await window.BrasfcOnline?.open(onlineHooks); navigate('online'); } else navigate('home'); break;
      case 'view': if (modal?.type === 'og-more') modal = null; if (value === 'ranking') rankFresh = true; if (value === 'finances') finFresh = true; view = value; swapPick = ''; render(); document.querySelector('.board')?.scrollTo(0, 0); break;
      case 'theme':
        theme = theme === 'dark' ? 'light' : 'dark';
        localStorage.setItem(key + 'theme', theme);
        render(); break;
      case 'new': startDraft(); break;
      case 'setup-panel': if (Object.prototype.hasOwnProperty.call(setupTabs, value)) draft.panel = value; render(); break;
      case 'setup-league-page': draft.leaguePage = Math.max(0, (draft.leaguePage || 0) + Number(value)); render(); break;
      case 'setup-coach-page': draft.coachIndex = V2.clamp((draft.coachIndex || 0) + Number(value), 0, draft.coaches.length - 1); render(); break;
      case 'all-countries':
        draft.countries = value === '1' ? Object.keys(activeCatalog().leagues) : [];
        for (const coach of draft.coaches) {
          if (!draft.countries.includes(coach.country)) { coach.country = draft.countries[0] || ''; coach.clubId = ''; }
        }
        render(); break;
      case 'pick-open': {
        const coach = draft.coaches[Number(value)];
        const country = draft.countries.includes(coach.country) ? coach.country : draft.countries[0];
        if (!country) {
          if (window.BRASFCMobile?.layout) { draft.panel = 'leagues'; render(); }
          announce('Marque pelo menos um país antes de escolher o time.', true);
          break;
        }
        draft.picker = { index: Number(value), country, clubId: coach.clubId };
        render(); break;
      }
      case 'pick-club': case 'pick-division': {
        const { list, club } = pickCurrent();
        if (!club) break;
        let at = list.indexOf(club);
        if (action === 'pick-club') at = (at + Number(value) + list.length) % list.length;
        else {
          // Primeiro clube da divisão vizinha (dá a volta entre a primeira e a última).
          const divisions = [...new Set(list.map(item => item.division))];
          const next = divisions[(divisions.indexOf(club.division) + Number(value) + divisions.length) % divisions.length];
          at = list.findIndex(item => item.division === next);
        }
        draft.picker.clubId = list[at].id;
        render(); break;
      }
      case 'pick-country': {
        const codes = draft.countries;
        draft.picker.country = codes[(codes.indexOf(draft.picker.country) + Number(value) + codes.length) % codes.length];
        draft.picker.clubId = '';
        render(); break;
      }
      case 'pick-confirm': {
        const { club } = pickCurrent();
        if (club) Object.assign(draft.coaches[draft.picker.index], { country: club.country, clubId: club.id });
        draft.picker = null;
        render(); break;
      }
      case 'pick-cancel': draft.picker = null; render(); break;
      case 'add-coach': if (draft.coaches.length >= coachLimit()) break; draft.coaches.push({ name: '', country: draft.countries[0], clubId: '' }); draft.coachIndex = draft.coaches.length - 1; render(); break;
      case 'remove-coach': draft.coaches.splice(Number(value), 1); draft.coachIndex = Math.min(draft.coachIndex || 0, draft.coaches.length - 1); render(); break;
      case 'start': {
        if (window.BRASFCMobile?.layout) {
          const incomplete = draft.coaches.findIndex(coach => !coach.name.trim() || !coach.clubId);
          if (!draft.countries.length) { draft.panel = 'leagues'; render(); }
          else if (incomplete >= 0) { draft.panel = 'coaches'; draft.coachIndex = incomplete; render(); }
        }
        checkDraftCoaches();
        const catalog = activeCatalog();
        // "O início": cada etapa da criação só aparece concluída quando terminou de verdade.
        const show = cinema.beginning?.({
          year: V2.YEAR, countries: draft.countries.map(code => catalog.leagues[code]?.name || code),
          coaches: draft.coaches.map(coach => {
            const club = catalog.clubs[coach.clubId];
            const league = catalog.leagues[club.country];
            return { name: coach.name.trim(), club, color: club.color, country: league?.name || club.country, division: league?.divisions.find(item => item.number === club.division)?.name || club.division + 'ª divisão',
              formation: preview(club).formation };
          })
        });
        const steps = V2.careerSteps(catalog, draft.countries, draft.coaches, Date.now(), draft.options || V2.defaultOptions());
        const details = {
          universo: step => fmt(step.clubs) + ' clubes · ' + count(step.countries, 'país', 'países'),
          elencos: step => fmt(step.players) + ' jogadores',
          calendario: step => step.leagues + ' ligas · ' + step.cups + ' copas · ' + fmt(step.fixtures) + ' jogos',
          motor: step => 'onze titulares de ' + count(step.lineups, 'clube', 'clubes')
        };
        let state = null;
        try {
          for (;;) {
            // Uma pausa curta entre as etapas deixa a tela respirar (as animações do compositor seguem durante o cálculo).
            await new Promise(resolve => requestAnimationFrame(() => setTimeout(resolve, 0)));
            const next = steps.next();
            if (next.done) { state = next.value; break; }
            await show?.step(next.value.step, details[next.value.step](next.value));
          }
          await createSave(state);
          await saveStore.load(saveId);
          await show?.step('save', 'gravado e conferido');
        } catch (error) {
          show?.fail(error);
          await show?.close();
          throw error;
        }
        if (show) await show.finish(() => enterCareer());
        else enterCareer();
        announce('Bem-vindo! Confira o elenco e escale o time.');
        break;
      }
      case 'sort':
        if (sortKey === value) sortDir = -sortDir; else { sortKey = value; sortDir = 1; }
        render(); break;
      case 'pick': {
        const [club, player] = value.split('|');
        if (!career.clubs[club]) { clubFor(club); await remember(true); }
        selected = { club, id: player };
        // Celular: sem painel lateral, o toque no jogador abre a ficha com as ações.
        // Online no computador, o Mercado ocupa a largura toda: a ficha (com a comparação) abre por cima.
        if ((window.BRASFCMobile?.layout || (online && view === 'market')) && findPlayer(club, player)) modal = { type: 'player', club, id: player };
        render(); break;
      }
      case 'choose-tv': {
        const offer = V2.chooseTv(career, selectedClub().id, value);
        await remember(true); render(); announce('Contrato de TV assinado: ' + offer.name + '.'); break;
      }
      case 'loan-quick': {
        const field = document.querySelector('[data-input="loan-amount"]');
        if (field) { field.value = grouped.format(Number(value)); loanReadout(); }
        break;
      }
      case 'skip-close': modal = career.coaches.length > 1 && !career.complete ? { type: 'turn' } : null; render(); break;
      case 'skip-tables': modal = career.coaches.length > 1 && !career.complete ? { type: 'turn' } : null; view = 'tables'; render(); break;
      case 'market-clear': market = { q: '', pos: '', league: '', club: '', ovr: '', age: '', price: '', trait: '', nat: '', ovrMin: '', ovrMax: '', ageMin: '', ageMax: '', side: '', priceMax: '', salMax: '', trait2: '', star: '', young: '', ending: '', precon: '', fit: '', afford: '', sort: '' }; marketPage = 0; render(); break;
      case 'mk-filters': marketFiltersOpen = !(marketFiltersOpen ?? !document.documentElement.dataset.mob); render(); break;
      case 'mk-set': {
        const [name, ...rest] = value.split('|');
        if (!(name in market) || name === 'q') break;
        market[name] = rest.join('|'); marketPage = 0;
        if (name === 'league') market.club = '';
        if (name === 'ovrMin') market.ovrMax = '';
        if (name === 'ageMin') market.ageMax = '';
        render(); break;
      }
      case 'og-feed': feedFilter = value; feedMore = false; render(); break;
      case 'og-feed-more': feedMore = !feedMore; render(); break;
      case 'og-deal': dealFilter = value; render(); break;
      case 'market-tab': marketTab = value; marketPage = 0; market.q = ''; marketStage = 'filters'; render(); break;
      case 'mk-stage': marketStage = value === 'list' ? 'list' : 'filters'; marketPage = 0; render(); document.querySelector('.og-market')?.scrollIntoView({ block: 'start' }); break;
      case 'mk-flag': if (value in market) { market[value] = market[value] ? '' : '1'; marketPage = 0; render(); } break;
      case 'mk-step': {
        const [name, delta] = value.split('|'), defaults = { ovrMin: 1, ovrMax: 99, ageMin: 16, ageMax: 45 }, bounds = { ovrMin: [1, 99], ovrMax: [1, 99], ageMin: [15, 45], ageMax: [15, 45] };
        if (!(name in defaults)) break;
        let next = (Number(market[name]) || defaults[name]) + Number(delta);
        if (Number(delta) > 0 && name === 'ovrMin' && next === 6) next = 5; // 1 → 5 → 10…
        next = Math.max(bounds[name][0], Math.min(bounds[name][1], next));
        if (name.endsWith('Min')) { const max = Number(market[name.replace('Min', 'Max')]) || defaults[name.replace('Min', 'Max')]; next = Math.min(next, max); }
        else { const min = Number(market[name.replace('Max', 'Min')]) || defaults[name.replace('Max', 'Min')]; next = Math.max(next, min); }
        market[name] = next === defaults[name] ? '' : String(next); marketPage = 0; render(); break;
      }
      case 'watch-player': {
        const watching = V2.toggleWatch(career, selectedClub().id, value);
        await remember(true); render(); announce(watching ? 'Jogador adicionado à observação.' : 'Jogador removido da observação.'); break;
      }
      case 'market-page': marketPage = Math.max(0, Number(value) || 0); { const box = document.getElementById('market-results'); if (box) box.innerHTML = marketContent(selectedClub()); } break;
      case 'bid-quick': {
        const player = modal && findPlayer(modal.from, modal.id);
        const field = document.querySelector('[data-input="bid"]');
        if (!player || !field) break;
        field.value = grouped.format(Math.round(dealTerms(player, modal.from).asking * Number(value) / 10000) * 10000);
        offerReadout(); break;
      }
      case 'salary-quick': {
        const player = modal && findPlayer(modal.from, modal.id);
        const field = document.querySelector('[data-input="bid-salary"]');
        if (!player || !field) break;
        field.value = grouped.format(Math.ceil(dealTerms(player, modal.from).demand * 4 * Number(value) / 1000) * 1000);
        offerReadout(); break;
      }
      case 'menu-skip': MenuStadium?.skip(); document.querySelector('.fc-skip')?.remove(); break;
      case 'rank-tab': rankFresh = true; rankTab = value === 'clubs' ? 'clubs' : 'coaches'; rankLimit = 50; if (rankTab === 'clubs' && ['human', 'free'].includes(rankScope)) rankScope = 'all'; render(); break;
      case 'rank-coach': rankCoach = value; story = 'coach:' + value; render(); break;
      case 'rank-more': rankLimit += 50; render(); break;
      case 'club-story': if (!career.clubs[value]) break; story = value; render(); break;
      case 'story-skip': storyPlayed = story; render(); break;
      case 'story-close': story = null; render(); break;
      case 'awards-open': story = 'awards:' + value; storyPlayed = ''; render(); break;
      case 'teams-tab': teamsTab = ['lineup', 'coach', 'market'].includes(value) ? value : 'squad'; render(); break;
      case 'browse': if (!career.clubs[value]) break; browseClub = value; view = selectedClub() ? 'teams' : view; render(); break;
      case 'nation-tab': nationTab = value; render(); break;
      case 'callup-toggle': {
        const nation = myNation();
        try { V2.toggleCallup(career, nation.code, value); } catch (error) { render(); throw error; }
        await remember(true); render(); break;
      }
      case 'callup-auto': { const nation = myNation(); V2.autoCallup(career, nation.code); nation.tactic.grid = null; delete nation.tactic.grid; delete nation.tactic.bench; await remember(true); render(); announce('Convocação automática feita: os ' + nation.callup.length + ' melhores.'); break; }
      case 'nation-leave': { const nation = myNation(); V2.leaveNation(career, actingIndex()); view = 'squad'; await remember(true); render(); announce('Você deixou a seleção ' + nation.name + '.'); break; }
      case 'competition-open': currentCompetition = value; view = 'tables'; render(); break;
      case 'options': modal = { type: 'options' }; render(); break;
      case 'og-more': modal = modal?.type === 'og-more' ? null : { type: 'og-more' }; render(); break;
      case 'og-nav-slim': ogNavSlim = !ogNavSlim; try { localStorage.setItem(key + 'og-nav', ogNavSlim ? 'slim' : 'open'); } catch { /* sem armazenamento */ } render(); break;
      case 'drawer': window.BRASFCMobile?.drawer(); break;
      case 'fullscreen': await window.BRASFCMobile?.fullscreen(); render(); break;
      case 'news': await cinema.whatsNew({ history: true }); break;
      case 'nextgen': await window.BrasfcNextGen?.show({ fresh: 0 }); break;
      case 'nextgen-tour': await window.BrasfcNextGenTour?.show(); break;
      case 'online': modal = null; if (online) { await onlineSync(); leaveOnline(); } stopLive(); await window.BrasfcOnline?.open(onlineHooks); navigate('online'); break;
      case 'graphics': await cinema.openSettings(); break;
      case 'screen-ui': openScreenUI(); break;
      case 'check-update': await checkUpdate(true); break;
      case 'oc-unready': if (online) await onlineReady(false); break;
      case 'oc-watch': await onlineWatch(); return;
      case 'oc-stop-watch': await onlineStopWatching(); return;
      case 'og-squad-pos': ogSquadPos = value || ''; render(); break;
      case 'og-fin-contracts': financeTab = 'contratos'; finFresh = true; view = 'finances'; render(); break;
      case 'og-agenda-comp': ogAgendaComp = value || ''; render(); break;
      case 'og-agenda-res': ogAgendaRes = value || ''; render(); break;
      case 'og-match-open': {
        const club = selectedClub(), [id, week] = String(value).split('|');
        if (club && career.results.some(r => r.id === id && String(r.week) === week)) { postGame = { id, week: Number(week), club: club.id, back: 'agenda' }; postMore = true; postFresh = true; view = 'postgame'; render(); }
        break;
      }
      case 'og-comp-open': currentCompetition = value || ''; view = 'tables'; render(); break;
      case 'oc-switch': { if (!online || value === online.id) break; if (online.queue.length) await onlineSync(); await playOnline(value); break; }
      case 'oc-last-result': { const club=selectedClub(); const last=club && career.results.findLast(r=>r.home===club.id||r.away===club.id); if(last){postGame={id:last.id,week:last.week,club:club.id};postMore=false;postFresh=true;view='postgame';render();} return; }
      case 'oc-join-later': if (online && modal?.type === 'online-join') { (online.joinLater ||= new Set()).add(modal.request.accountId); modal = null; render(); onlineJoinPrompt(); } return;
      case 'oc-join-accept': case 'oc-join-refuse': if (online && modal?.type === 'online-join') {
        const request = modal.request, accept = action === 'oc-join-accept', room = online;
        const result = await OC().decideJoin(online.id, request.accountId, accept);
        if (online !== room) return;
        online.summary.joinRequests = (online.summary.joinRequests || []).filter(r => r.accountId !== request.accountId);
        modal = null; render();
        announce(accept ? request.name + ' entrou na liga e assumiu o ' + (career.clubs[result.clubId]?.name || 'clube') + '.' : 'Pedido de ' + request.name + ' recusado.');
        onlineJoinPrompt();
      } return;
      case 'oc-save-duration': if (online) { const n=Number(document.querySelector('#oc-duration')?.value); const result=await OC().settings(online.id,n); if(online.summary) online.summary.halfSeconds=result.halfSeconds; render(); announce('Duração salva. Vale a partir da próxima rodada.'); } return;
      case 'oc-end-season': if (online?.summary?.owner && career) {
        if (!confirm('Encerrar a temporada ' + career.year + ' agora?\n\nO que falta do calendário é simulado na hora (seus jogos com a escalação salva), os campeões saem e a temporada ' + (career.year + 1) + ' começa. Não tem volta.')) return;
        const id = online.id;
        announce('Encerrando a temporada…');
        const result = await OC().endSeason(id);
        if (online?.id === id) {
          online.summary = { ...online.summary, ...result }; await onlineCatchUp(); render();
          announce(result.seasonEnding ? 'Simulando o resto da temporada. A próxima começa em instantes.' : 'Temporada ' + result.year + ' começou.');
          if (result.seasonEnding) onlineEndWatch(id);
        }
      } return;
      case 'oc-play-now': if (online?.summary?.playNowVote) {
        const target = online.summary.playNowVote.targetAt;
        const accept = value ? value === 'accept' : !online.summary.playNowVote.accepted.includes(online.index);
        const result = await OC().playNow(online.id, accept, target);
        if (online) {
          online.summary = { ...online.summary, ...result };
          if (!result.live?.active) render();
          if (result.live?.active && !live) { modal=null; render(); }
          else if (!result.playNowVote || result.version !== online.version) await onlineCatchUp();
        }
      } break;
      case 'duty-open': modal = { type: 'duty', role: value }; render(); break;
      case 'duty-set': {
        const [role, id] = value.split('|'), club = lineupTeam();
        if (!club || !V2.setSetPiece(career, club.id, role, id)) break;
        modal = null;
        await remember(true); render();
        const label = DUTY_ROLES.find(entry => entry[0] === role)?.[1] || '';
        announce(label + ': ' + (id ? club.players.find(player => player.id === id)?.name : 'escolha automática') + '.');
        break;
      }
      case 'close-modal': if (career?.negotiation || lockedModals.has(modal?.type)) break; modal = null; render(); break;
      case 'player-modal': {
        const [club, player] = value.split('|');
        modal = { type: 'player', club, id: player }; render(); break;
      }
      case 'show-offer':
        modal = { type: 'market-inbox', playerId: value }; render(); break;
      case 'open-market-offer': {
        const offer = V2.marketOffers(career, selectedClub().id).find(entry => entry.id === value);
        if (!offer) throw Error('Esta proposta já foi encerrada.');
        offer.seen = true;
        modal = { type: 'incoming', id: value }; render(); break;
      }
      case 'market-delist': {
        const club = selectedClub();
        V2.unlistMarketPlayer(career, club.id, value);
        await remember(true); render(); break;
      }
      case 'swap': {
        const club = selectedClub();
        const coming = upcoming(club, 1)[0] || null;
        const lineup = V2.lineUp(club, coming);
        const starter = lineup.some(player => player.id === value);
        if (starter) { swapPick = swapPick === value ? '' : value; render(); break; }
        if (!swapPick) throw Error('Primeiro clique no titular que vai sair.');
        const out = club.players.find(player => player.id === swapPick), incoming = club.players.find(player => player.id === value);
        if (!out || !incoming) throw Error('Jogador não encontrado.');
        if (!V2.available(incoming, coming)) throw Error(incoming.name + ' está ' + (incoming.injury ? 'lesionado' : 'suspenso') + '.');
        club.tactic.starters = lineup.map(player => player.id === out.id ? incoming.id : player.id);
        swapPick = '';
        await remember(true); render(); announce(incoming.name + ' entra no lugar de ' + out.name + '.');
        break;
      }
      case 'auto-lineup': {
        const club = lineupTeam();
        const before = chipRects();
        V2.autoGrid(career, club.id);
        delete club.tactic.bench;
        swapPick = ''; gridPick = '';
        await remember(true); render(); settle(before);
        announce('Time escalado com os melhores disponíveis na formação ' + V2.formationName(Object.keys(club.tactic.grid)) + '.');
        break;
      }
      case 'preset-save': {
        const club = lineupTeam();
        const preset = V2.saveLineupPreset(career, club.id, document.querySelector('[data-input="preset-name"]')?.value);
        await remember(true); render(); announce('Escalação "' + preset.name + '" salva.'); break;
      }
      case 'preset-load': {
        const club = lineupTeam();
        const before = chipRects();
        const preset = V2.loadLineupPreset(career, club.id, Number(value));
        await remember(true); render(); settle(before); announce('Escalação "' + preset.name + '" carregada.'); break;
      }
      case 'preset-delete': {
        const club = lineupTeam();
        const preset = club.tactic.presets?.[Number(value)];
        if (!preset || !confirm('Apagar a escalação salva "' + preset.name + '"?')) break;
        V2.deleteLineupPreset(career, club.id, Number(value));
        await remember(true); render(); announce('Escalação apagada.'); break;
      }
      case 'advance': {
        swapPick = '';
        if (online) { await onlineReady(true); break; }
        // O treino da semana é aplicado e salvo junto com a vez; a animação só mostra o relatório pronto.
        const trainee = selectedClub(), seenReport = trainee?.ct?.last;
        const outcome = V2.submitTurn(career, { live: true });
        const report = trainee?.ct?.last !== seenReport ? trainee.ct.last : null;
        const showWeek = label => centre.play(career, trainee, report, label);
        if (outcome?.round && !outcome.round.entries.some(entry => entry.match)) {
          // Nenhum treinador joga: simula direto esta e as próximas semanas sem jogo humano e mostra o resumo.
          const first = outcome.round.week;
          const before = snapshot();
          V2.finishRound(career, outcome.round);
          // Treinador sem clube segue rodada a rodada (esperando propostas de emprego).
          const weeks = [first, ...(career.coaches.every(coach => coach.clubId || coach.nation) ? V2.skipQuietWeeks(career) : [])];
          await remember();
          await showWeek('Continuar');
          view = 'squad'; selected = null;
          modal = { type: 'skipped', weeks };
          render(); moments(before); break;
        }
        if (outcome?.round) {
          career.liveLog = { year: career.year, week: career.week, engine: outcome.round.engine, tick: 0, decisions: V2.assistantOff(career, outcome.round) };
          await remember();
          await showWeek('Ir para o jogo');
          modal = null;
          await preloadRoundKits(outcome.round);
          startLive(outcome.round);
          render();
          break;
        }
        await remember();
        await showWeek('Passar a vez');
        view = 'squad';
        selected = null;
        modal = { type: 'turn' };
        render();
        break;
      }
      case 'live-speed': if (live?.online) return; if (live) { live.speed = Number(value); live.paused = false; paintLive(); } return;
      case 'live-slowmo': {
        const on = !slowmoOn();
        try { localStorage.setItem(SLOWMO_KEY, on ? '1' : '0'); } catch { /* sem armazenamento */ }
        if (!on && live?.slow) live.slow.until = 0;
        announce(on ? 'Câmera lenta ligada: lances de perigo passam em 1x.' : 'Câmera lenta desligada.');
        if (live) { live.dirty = true; paintLive(); }
        return;
      }
      case 'live-pause': if (live?.online) { onlineAsk({t:online.live.pause?.by===online.index?'resume':'pause'}); return; } if (live) { live.paused = !live.paused; if (live.paused) saveLiveProgress(true); paintLive(); } return;
      case 'oc-break-ready': if (live?.online) onlineAsk({ t: 'break-ready' }, 'Pronto para o segundo tempo. Esperando os outros treinadores.'); return;
      case 'advanced-tactics': modal = { type: 'advanced-tactics', playerId: null }; render(); return;
      case 'tactics-reset': {
        const team = lineupTeam();
        delete team.tactic.instructions;
        delete team.tactic.freedom;
        await remember(true); render(); return;
      }
      case 'live-advanced': {
        if (!live || live.subs === null || !isHuman(live.entries[live.subs].fixture[value])) return;
        live.advancedSide = live.advancedSide === value ? null : value;
        live.advancedPlayer = null;
        paintLive(); return;
      }
      case 'live-focus': if (live && live.entries[Number(value)]?.match) { live.focus = Number(value); paintLive(); } return;
      // MultiView: destaca um jogo (maior) sem esconder os outros; clicar de novo volta à grade igual.
      case 'up-float': if (live) {
        const [index, name, state] = value.split('|'), i = Number(index), floats = upFloats(i), now = floats[name];
        const on = state === '0' ? false : !now.on;
        upFloatSet(i, name, { on });
        // No confronto direto o botão de titulares abre/fecha os dois painéis (o ✕ de cada um fecha só o dele).
        if (name === 'xi' && floats.xiB && state !== '0') upFloatSet(i, 'xiB', { on });
        upFloatApply(i);
      } return;
      case 'up-xi': if (live) {
        const [index, , side] = value.split('|');
        live.upXi = { ...live.upXi, [index]: side };
        const panel = document.querySelector('#live .upx[data-mm="' + index + '"]');
        panel?.querySelectorAll('.upx-xi .upx-ftabs button').forEach(button => button.classList.toggle('on', button.dataset.value.endsWith('|' + side)));
        const mm = live.mms?.find(item => item.index === Number(index)); if (mm) { mm.xiKey = ''; upXiPaint(mm); }
      } return;
      case 'up-mute': {
        const audio = UltraPitch.get().audio;
        if (audio.master > 0) { live && (live.upVolume = audio.master); UltraPitch.set({ audio: { master: 0 } }); UltraPitch.Audio.setEnabled(false); }
        else { UltraPitch.set({ audio: { master: live?.upVolume || .6 } }); UltraPitch.Audio.setEnabled(Boolean(live && !live.done)); }
        const muted = UltraPitch.get().audio.master <= 0;
        document.querySelectorAll('#live [data-action="up-mute"]').forEach(button => { button.innerHTML = muted ? UI_ICON.mute : UI_ICON.sound; button.title = muted ? 'Ligar o som' : 'Desligar o som'; });
        return;
      }
      case 'up-feature': if (live) { const index = Number(value); live.upFeature = live.upFeature === index ? null : index; upRelayout(); } return;
      case 'live-subs': {
        // Aberta pelo treinador (fora da fila): mexe só no próprio time; no confronto direto, escolhe o lado.
        if (!live || live.forced) return;
        const [index, wanted] = String(value).split('|');
        const entry = live.entries[Number(index)];
        if (!entry?.match) return;
        const sides = coachSides(entry);
        const wasOpen = live.subs !== null;
        live.mobSide = ['home', 'away'].includes(wanted) && !sides.includes(wanted) ? wanted : null;
        Object.assign(live, { subs: Number(index), actor: entry.match.finished ? null : sides.includes(wanted) ? wanted : sides[0] ?? null, forced: false, pick: null, pickSide: null, pickWhere: null, advancedSide: null });
        if (!wasOpen) live.resumePaused = live.paused;
        live.turnKey = (live.turnKey || 0) + 1;
        saveLiveProgress(true);
        paintLive(); return;
      }
      case 'live-layout': {
        if (!live || (value !== 'dividida' && value !== 'sequencial') || liveLayout() === value) return;
        career.liveLayout = value;
        if (value === 'sequencial') {
          const stage = panelOver(live.panels[live.stage] || live.panels[0]) ? nextStage() : live.stage;
          live.stage = stage >= 0 ? stage : 0; live.waiting = false; live.expanded = null;
          live.focus = live.panels[live.stage].matches[0];
        } else live.waiting = false;
        recordLiveProgress();
        await remember(true);
        announce(value === 'sequencial' ? 'Uma liga por vez: as outras esperam a vez.' : 'Tela dividida: todas as ligas ao mesmo tempo.');
        paintLive(); return;
      }
      case 'live-next': {
        if (!live?.waiting) return;
        const next = nextStage();
        if (next < 0) return;
        live.waiting = false; live.stage = next; live.focus = live.panels[next].matches[0]; live.centered = null;
        const featured = live.entries[live.focus], round = live.round;
        live.paused = true; paintLive();
        const home = teamOf(featured.fixture.home), away = teamOf(featured.fixture.away);
        cinema.moment('matchday', { home, away, comp: compName(featured.fixture) + (fixtureRound(featured.fixture) ? ' · ' + fixtureRound(featured.fixture) : ''), venue: home.stadium || '' })
          .then(() => { if (live && live.round === round && live.subs === null) { live.paused = false; paintLive(); } });
        return;
      }
      case 'live-expand': if (live) { live.expanded = value === '' ? null : Number(value); paintLive(); } return;
      case 'live-back': if (live && live.subs !== null) {
        // Online: trocas preparadas e não confirmadas vão antes de fechar (nada se perde ao voltar ao jogo).
        if (live.online) for (const side of ['home', 'away']) if (onlineStaged(live.entries[live.subs], side).length) await onlineSendStaged(side);
        if (!live || live.subs === null) return;
        live.mobSide = null; closeSubs(); paintLive();
      } return;
      case 'live-subs-send': if (live?.online && live.subs !== null) await onlineSendStaged(value); return;
      case 'live-subs-undo': if (live?.online && live.subs !== null) { onlineStaged(live.entries[live.subs], value).length = 0; paintLive(); } return;
      case 'live-view-side': if (live && live.subs !== null && ['home', 'away'].includes(value)) { live.mobSide = value; live.pick = null; live.pickSide = null; live.pickWhere = null; paintLive(); } return;
      case 'live-pick': {
        const [side, id, where] = value.split('|');
        if (!live) return;
        if (where === 'slot') { if (live.pick && live.pickSide === side && live.pickWhere === 'pitch') await liveMove(side, live.pick, id); return; }
        if (live.pick && live.pick !== id && live.pickSide === side && live.pickWhere === 'pitch' && where === 'pitch') { await livePlace(side, live.pick, id); return; }
        if (live.pick && live.pickSide === side && live.pickWhere !== where) { await liveSwap(side, live.pickWhere === 'pitch' ? live.pick : id, live.pickWhere === 'pitch' ? id : live.pick); return; }
        if (live.pick === id) { live.pick = null; live.pickSide = null; live.pickWhere = null; }
        else { live.pick = id; live.pickSide = side; live.pickWhere = where; }
        paintLive();
        return;
      }
      case 'live-close': {
        await progressWrite;
        if (!live?.done || screensRunning()) return;
        const before = snapshot();
        const played = career.results.length, mineClub = selectedClub();
        if (online && (live.replay || live.online)) {
          V2.finishRound(career, live.round);
          V2.compactResults(career); // o mesmo enxugamento do servidor: o hash do estado continua batendo
          stopLive();
          await onlineFinish(before, played);
          break;
        }
        V2.finishRound(career, live.round);
        delete career.liveLog;
        V2Packs.repairCareerPositions(career, imported);
        stopLive();
        await remember();
        // Terminou o jogo: resumo da partida com a tabela; dali o "Continuar" leva à Escalação.
        const club = selectedClub() || mineClub;
        const last = club && career.results.slice(played).findLast(result => result.home === club.id || result.away === club.id);
        postGame = last ? { id: last.id, week: last.week, club: club.id } : null; postMore = false; postFresh = true;
        view = last ? 'postgame' : 'lineup'; selected = null; swapPick = '';
        render();
        if (career.complete) announce('Temporada encerrada! Veja as tabelas e comece a próxima.');
        moments(before);
        break;
      }
      case 'postgame-done': { const back = postGame?.back; postGame = null; postMore = false; view = back || 'lineup'; render(); break; }
      case 'postgame-more': postMore = !postMore; render(); break;
      case 'next-season': {
        if (online) {
          // A virada de temporada é do servidor: o primeiro treinador que pedir vira para todos.
          await onlineSync();
          try { await OC().commands(online.id, [{ fn: 'nextSeason' }], online.version); } catch (error) { if (!/não terminou/.test(error.message)) throw error; }
          await onlineReload('Temporada ' + career.year + ' iniciada.'); currentCompetition = ''; break;
        }
        const before = snapshot();
        V2.nextSeason(career); currentCompetition = ''; await remember(true); render(); announce('Temporada ' + career.year + ' iniciada.');
        moments(before);
        break;
      }
      case 'ct-tab': case 'ct-role': case 'ct-page': case 'ct-day': case 'ct-guide': centre.local(action, value); render(); return;
      case 'ct-hire': {
        if (!centre.confirm('hire', value)) { render(); return; }
        const { member, replaced } = V2.hireStaff(career, selectedClub().id, value);
        await remember(true); render(); announce(member.name + ' é ' + (member.sex === 'f' ? 'a nova contratada' : 'o novo contratado') + ' do CT' + (replaced ? ' no lugar de ' + replaced.name : '') + '.'); break;
      }
      case 'ct-fire': {
        if (!centre.confirm('fire', value)) { render(); return; }
        const member = V2.fireStaff(career, selectedClub().id, value);
        await remember(true); render(); announce(member.name + ' deixou o clube. Rescisão de ' + money(member.salary) + '.'); break;
      }
      case 'ct-train': {
        const [week, day, focus] = value.split('|');
        V2.setTraining(career, selectedClub().id, Number(week), Number(day), focus || null);
        await remember(true); render(); break;
      }
      case 'ct-auto': V2.autoTraining(career, selectedClub().id); await remember(true); render(); announce('O planejamento voltou ao automático.'); break;
      case 'ct-copy': {
        const weeks = V2.copyTraining(career, selectedClub().id, Number(value));
        await remember(true); render(); announce('Semana repetida em mais ' + count(weeks, 'semana', 'semanas') + '.'); break;
      }
      case 'train': {
        const club = selectedClub(), week = V2.train(career, club.id);
        await remember(true);
        await centre.play(career, club, week, 'Concluir');
        render(); announce('Treinos feitos. Confira a escalação antes de jogar.');
        break;
      }
      case 'free-open': modal = { type: 'free', id: value }; render(); break;
      case 'precontract-open': {
        const [from, id] = value.split('|');
        if (!career.clubs[from]) { clubFor(from); await remember(true); }
        modal = { type: 'precontract', from, id }; render(); break;
      }
      case 'renew-talk': modal = { type: 'renew-talk', id: value }; render(); break;
      case 'contract-sign': {
        const club = selectedClub();
        const terms = { ...readExtraContract(), salary: Math.ceil(moneyOf('contract-salary') / MONTH),
          years: Number(document.querySelector('[data-input="contract-years"]').value) };
        if (modal.type === 'free') V2.hireFreeAgent(career, club.id, modal.id, terms);
        else if (modal.type === 'precontract') V2.signPrecontract(career, modal.from, club.id, modal.id, terms);
        else V2.renewContract(career, club.id, modal.id, terms.years, terms);
        modal = null; await remember(true); render(); announce('Contrato acertado.'); break;
      }
      case 'release-player': {
        const player = findPlayer(selectedClub().id, value);
        if (!player || !confirm('Rescindir o contrato de ' + player.name + ' e pagar a compensação?')) break;
        const fee = V2.releasePlayer(career, selectedClub().id, value);
        await remember(true); render(); announce('Rescisão concluída por ' + money(fee) + '.'); break;
      }
      case 'offer': {
        const [from, player] = value.split('|');
        if (!career.clubs[from]) { clubFor(from); await remember(true); }
        modal = { type: 'buy', from, id: player }; render(); break;
      }
      case 'bid-counter': {
        if (modal?.type !== 'buy' || !modal.counter) break;
        modal.swap = [...modal.counter.ids]; modal.bid = modal.counter.money; modal.counter = null; modal.message = '';
        const salary = digits(document.querySelector('[data-input="bid-salary"]')?.value);
        if (salary) modal.salary = Math.round(salary / 4);
        modal.years = Number(document.querySelector('[data-input="bid-years"]')?.value || modal.years || 3);
        render(); break;
      }
      case 'bid-swap': {
        if (modal?.type !== 'buy') break;
        const list = new Set(modal.swap || []);
        if (list.has(value)) list.delete(value); else if (list.size < V2.SWAP_LIMIT) list.add(value);
        modal.swap = [...list]; modal.message = ''; modal.counter = null;
        // O dinheiro sugerido passa a ser o que falta depois dos jogadores; salário e contrato digitados continuam.
        const target = findPlayer(modal.from, modal.id);
        if (target) modal.bid = Math.max(0, dealTerms(target, modal.from).asking - swapTotal());
        const salary = digits(document.querySelector('[data-input="bid-salary"]')?.value);
        if (salary) modal.salary = Math.round(salary / 4);
        modal.years = Number(document.querySelector('[data-input="bid-years"]')?.value || modal.years || 3);
        render(); break;
      }
      case 'bid': {
        const club = selectedClub();
        const player = findPlayer(modal.from, modal.id);
        const amount = value === 'clause' ? player?.releaseClause : digits(document.querySelector('[data-input="bid"]')?.value);
        if (!player) throw Error('O jogador já saiu desse clube.');
        modal.bid = amount;
        // A tela mostra salário mensal; o jogo paga por rodada (quatro rodadas por mês).
        modal.salary = Math.round(digits(document.querySelector('[data-input="bid-salary"]')?.value) / 4);
        modal.years = Number(document.querySelector('[data-input="bid-years"]')?.value || 3);
        modal.terms = { ...readExtraContract(), salary: modal.salary, years: modal.years };
        // Online: com a cópia atrasada, o preço daqui pode não bater com o do servidor. Atualiza antes de decidir.
        let refreshed = false;
        if (online && !isHuman(modal.from) && (online.dirty || online.queue.length)) {
          refreshed = true;
          await onlineSync();
          if (online.dirty) await onlineReload();
          if (!findPlayer(modal.from, modal.id)) { modal = null; render(); throw Error('O jogador já saiu desse clube.'); }
        }
        const terms = dealTerms(findPlayer(modal.from, modal.id), modal.from);
        if (!terms.appeal) { modal.message = player.name + ' não aceita jogar no ' + club.name + '.'; render(); break; }
        const demand = terms.demand * (modal.years >= 3 ? 1.05 : 1);
        if (modal.salary < Math.round(demand * .95)) {
          modal.message = player.name + ' não aceita esse salário. Ele pede pelo menos ' + words(Math.round(demand * .95 * 4 / 100) * 100) + ' por mês' + (modal.years >= 3 ? ' num contrato longo' : '') + '.';
          render(); break;
        }
        const asking = terms.asking;
        const swapping = !isHuman(modal.from) && value !== 'clause' && modal.swap?.length;
        if (!Number.isSafeInteger(amount) || amount < 0 || (amount === 0 && !swapping)) throw Error('Informe um valor válido.');
        if (amount + modal.terms.bonus > club.budget) { modal.message = 'Saldo insuficiente para essa oferta.'; render(); break; }
        if (value === 'clause' && online && isHuman(modal.from)) throw Error('Entre treinadores não há multa: faça uma proposta e ele responde.');
        if (value === 'clause') {
          const signed = V2.activateReleaseClause(career, modal.from, club.id, player.id, modal.terms);
          modal = null; selected = null; await remember(true); render(); announce(signed.player.name + ' contratado pela multa.'); break;
        }
        if (isHuman(modal.from) && online) {
          // Online: a proposta vai para a sala; o outro treinador responde no aparelho dele e o servidor transfere.
          const sent = await ocOffer({ action: 'create', from: modal.from, playerId: player.id, price: amount, terms: modal.terms });
          modal = null; render();
          announce('Proposta de ' + money(sent.event.offer.price) + ' por ' + player.name + ' enviada a ' + (coachOf(sent.event.offer.from)?.name || 'outro treinador') + '.');
          break;
        }
        if (isHuman(modal.from)) {
          // Proposta a outro treinador: a tela passa para ele responder e depois volta.
          career.offers ||= [];
          const offer = { id: club.id + '|humano|' + player.id + '|' + career.week, kind: 'humano', clubId: modal.from, buyer: club.id, playerId: player.id, price: amount, terms: modal.terms, counter: null, seen: true };
          career.offers = [...(career.offers || []).filter(entry => entry.id !== offer.id), offer];
          career.negotiation = { offerId: offer.id, step: 'seller' };
          modal = { type: 'handoff' };
          await remember(true); render(); break;
        }
        if (swapping) {
          const seller = career.clubs[modal.from];
          const result = V2.swapOffer(career, modal.from, club.id, player.id, amount, modal.swap, modal.terms);
          if (!result.accepted) {
            const list = items => items.length > 1 ? items.slice(0, -1).join(', ') + ' e ' + items.at(-1) : items[0];
            const nope = result.refused.length ? 'Não queremos ' + list(result.refused.map(entry => 'o ' + shortName(entry.name))) + ' (' + result.refused[0].why + ')' : seller.name + ' pede ' + words(result.asking) + '. Dinheiro + jogadores somam ' + words(result.total);
            const counter = result.counter && (list(result.counter.names.map(name => 'o ' + shortName(name))) + (result.counter.money ? ' + ' + words(result.counter.money) : ''));
            modal.counter = counter ? { ids: result.counter.ids, money: result.counter.money, text: '“' + nope + ', mas aceitamos ' + counter + '.”' } : null;
            modal.message = counter ? '' : nope + '.';
            render(); break;
          }
          const names = modal.swap.map(id => seller.players.find(entry => entry.id === id)?.name).filter(Boolean);
          modal = null;
          selected = { club: club.id, id: player.id };
          await remember(true); render(); announce(player.name + ' contratado por ' + money(amount) + ' + ' + names.join(' e ') + '.');
          cinema.moment('transfer', { kind: 'compra', player: player.name, from: seller, to: club, price: money(amount) + ' + ' + names.length + (names.length > 1 ? ' jogadores' : ' jogador') });
          break;
        }
        if (amount < asking) {
          if (refreshed) { modal.bid = asking; modal.message = 'O preço mudou: o ' + career.clubs[modal.from].name + ' agora pede ' + words(asking) + '. O valor já foi atualizado, é só confirmar.'; render(); break; }
          modal.message = career.clubs[modal.from].name + ' pede ' + words(asking) + '.';
          render(); break;
        }
        const seller = career.clubs[modal.from];
        const deal = V2.transfer(career, modal.from, club.id, player.id, false, amount, modal.terms);
        if (online) {
          // Só comemora depois que o servidor confirma. Se o vendedor pedir outro valor lá, mostra o preço oficial.
          const offer = modal;
          try { await onlineSync(); }
          catch (error) {
            if (error?.code !== 'price_refused' && !/não aceita esse valor/.test(error?.message || '')) throw error;
            const fresh = findPlayer(offer.from, offer.id);
            if (!fresh) { modal = null; render(); throw Error('O jogador já saiu desse clube.'); }
            const ask = V2.askingPrice(career, fresh, offer.from);
            modal = offer; modal.bid = ask;
            modal.message = 'O preço mudou: o ' + career.clubs[offer.from].name + ' agora pede ' + words(ask) + '. O valor já foi atualizado, é só confirmar.';
            render(); break;
          }
        }
        modal = null;
        selected = { club: club.id, id: player.id };
        await remember(true); render(); announce(deal.player.name + ' contratado por ' + money(deal.price) + '.');
        cinema.moment('transfer', { kind: 'compra', player: deal.player.name, from: seller, to: club, price: money(deal.price) });
        break;
      }
      case 'club-panel': clubPanelOpen = !clubPanelOpen; render(); break;
      case 'finance-tab': if (financeTab !== value) finFresh = true; financeTab = value; render(); break;
      case 'fin-kind': finKind = finKind === value && !['all', 'in', 'out'].includes(value) ? 'all' : value; render(); break;
      case 'base-tab': baseTab = value; render(); break;
      case 'set-academy': {
        const level = V2.setAcademy(career, selectedClub().id, value);
        await remember(true); render(); announce('Investimento na base: nível ' + level + ' (' + money(V2.academyCost(selectedClub(), level)) + ' por rodada).'); break;
      }
      case 'sign-prospect': {
        const player = V2.signProspect(career, selectedClub().id, value);
        await remember(true); render(); announce(player.name + ' chegou à base do ' + selectedClub().name + '.'); break;
      }
      case 'promote-youth': {
        const player = V2.promoteYouth(career, selectedClub().id, value);
        await remember(true); render(); announce(player.name + ' subiu ao time profissional com contrato de três temporadas.'); break;
      }
      case 'release-youth': {
        const player = selectedClub().youth.find(entry => entry.id === value);
        if (!player || !confirm('Dispensar ' + player.name + ' da base?')) break;
        V2.releaseYouth(career, selectedClub().id, value);
        await remember(true); render(); announce(player.name + ' foi dispensado da base.'); break;
      }
      case 'lend-open': {
        const suitors = V2.loanSuitors(career, selectedClub().id, value);
        if (!suitors.length) { announce('Nenhum clube se interessou por esse jogador agora.', true); break; }
        modal = { type: 'lend', id: value, suitors }; render(); break;
      }
      case 'lend': {
        const suitor = modal.suitors[Number(value)], club = selectedClub();
        const player = V2.lendPlayer(career, club.id, suitor.clubId, modal.id, suitor.share, suitor.fee);
        modal = null; selected = null;
        await remember(true); render(); announce(player.name + ' foi emprestado ao ' + career.clubs[suitor.clubId].name + ' até o fim da temporada.'); break;
      }
      case 'exercise-option': {
        const player = V2.exerciseLoanOption(career, selectedClub().id, value);
        await remember(true); render(); announce(player.name + ' foi contratado em definitivo.'); break;
      }
      case 'borrow-open': {
        const [from, id] = value.split('|');
        modal = { type: 'borrow', from, id, share: 0.75, fee: 0 }; render(); break;
      }
      case 'borrow-send': {
        const share = Number(document.querySelector('[data-input="borrow-share"]').value), fee = moneyOf('borrow-fee');
        const option = moneyOf('borrow-option');
        Object.assign(modal, { share, fee, option });
        const player = findPlayer(modal.from, modal.id), owner = career.clubs[modal.from];
        const answer = V2.requestLoan(career, selectedClub().id, modal.from, modal.id, share, fee, option);
        await remember();
        if (answer.accepted) { modal = null; selected = null; render(); announce('O ' + owner.name + ' aceitou: ' + player.name + ' joga no seu time até o fim da temporada.'); cinema.moment('transfer', { kind: 'emprestimo', player: player.name, from: owner, to: selectedClub(), price: 'até o fim da temporada' }); }
        else { modal.message = answer.reason; render(); }
        break;
      }
      case 'retire-convince': case 'retire-accept': {
        const talk = career.retireTalks.find(entry => entry.id === modal.id), club = selectedClub();
        const player = club.players.find(entry => entry.id === talk.id);
        modal = null;
        if (action === 'retire-accept') { V2.acceptRetirement(career, club.id, talk.id); await remember(true); render(); announce(player.name + ' se despede no fim da temporada.'); break; }
        const answer = V2.convinceToStay(career, club.id, talk.id, Number(value));
        await remember(true); render();
        announce(answer.stays ? player.name + ' aceitou jogar mais uma temporada!' : player.name + ' agradeceu, mas manteve a decisão de se aposentar.', !answer.stays); break;
      }
      case 'budget-board': modal = { type: 'budget-board' }; render(); break;
      case 'budget-ask': {
        const answer = await V2.askBoardBudget(career, selectedClub().id, value);
        await remember(true); render();
        announce(answer.text, !answer.approved); break;
      }
      case 'office-answer': {
        const index = modal?.coach ?? career.activeCoach, office = V2.officeView(career, index), pend = office?.pending;
        if (!pend) { modal = null; render(); break; }
        const label = pend.options.find(option => option.id === value)?.label || '';
        const answer = pend.type === 'press' ? V2.answerPress(career, index, value) : V2.answerBoard(career, index, value);
        modal = null; await remember(true); render();
        const moved = Object.entries(answer.effect || {}).filter(([, v]) => Math.abs(v) >= 1).map(([key, v]) => OFFICE_LABEL[key] + ' ' + (v > 0 ? '+' : '') + Math.round(v)).join(' · ');
        announce(label + (moved ? ' — ' + moved : ''));
        break;
      }
      case 'office-open': { const office = V2.officeView(career, career.activeCoach); if (office?.pending) { modal = { type: 'office', coach: career.activeCoach, id: office.pending.id }; render(); } break; }
      case 'alert-ok': modal = null; if (value) view = value; if (value === 'base') baseTab = 'peneira'; render(); break;
      case 'job-accept': {
        const offer = (career.jobOffers || []).find(entry => entry.id === value);
        if (!offer) throw Error('A proposta não está mais disponível.');
        const old = career.coaches[offer.coach].clubId;
        const team = V2.acceptJob(career, value);
        if (offer.nation) {
          modal = null; jobFocus = '';
          if (offer.coach === career.activeCoach && career.coaches[offer.coach].clubId) view = 'nation';
          await remember(true); render(); announce('Você assumiu a seleção ' + team.name + '. Faça a convocação para a Copa.'); break;
        }
        if (old) career.offers = (career.offers || []).filter(entry => entry.clubId !== old && entry.buyer !== old);
        career.alerts = (career.alerts || []).filter(entry => entry.coach !== offer.coach);
        modal = null; selected = null; jobFocus = '';
        if (offer.coach === career.activeCoach) view = 'squad';
        await remember(true); render(); announce((career.coaches.length > 1 ? career.coaches[offer.coach].name + ': b' : 'B') + 'em-vindo ao ' + team.name + '! Monte o time e confira a base.'); break;
      }
      case 'job-decline': {
        const offer = (career.jobOffers || []).find(entry => entry.id === value);
        V2.declineJob(career, value);
        if (modal?.type === 'job') modal = null;
        await remember(true); render(); announce(offer?.nation ? 'Você recusou o convite da seleção ' + teamOf(offerKey(offer)).name + '.' : 'Você recusou a proposta do ' + (offer ? career.clubs[offer.clubId].name : 'clube') + '.'); break;
      }
      case 'job-focus': {
        const [coach, clubId] = value.split('|');
        if (modal?.type === 'jobs') modal.focus = clubId; else jobFocus = clubId;
        render(); break;
      }
      case 'jobs-open': {
        const [coach, clubId] = String(value).split('|');
        if (!career.coaches[Number(coach)].clubId && Number(coach) === career.activeCoach && !career.complete) { modal = null; view = 'jobs'; jobFocus = clubId || ''; }
        else modal = { type: 'jobs', coach: Number(coach), focus: clubId || '' };
        render(); break;
      }
      case 'fired-ok': {
        const coach = modal?.coach ?? career.activeCoach;
        modal = null;
        V2.jobsOf(career, coach).forEach(offer => { offer.seen = true; });
        if (coach === career.activeCoach && !career.complete) view = 'jobs';
        else if (V2.jobsOf(career, coach).length) modal = { type: 'jobs', coach };
        render(); break;
      }
      case 'arena-preview': {
        if (!value) arenaPreview = null;
        else { const [key, level] = value.split(':'); arenaPreview = key === 'style' ? { style: level } : key === 'arch' ? { architecture: level } : { key, level: Number(level) }; }
        render(); motionEnter(document.querySelector('.std-hero canvas'), 'smooth', { scale: 1.03, opacity: .4 }); break;
      }
      case 'arena-upgrade': {
        const club = selectedClub(), job = V2.upgradeArena(career, club.id, value);
        arenaPreview = null; await remember(true); render(); workStarted();
        announce('Obra iniciada: ' + V2.ARENA_UPGRADES[value].name.toLowerCase() + ' (' + V2.ARENA_UPGRADES[value].levels[job.level].toLowerCase() + ') em ' + count(job.left, 'rodada', 'rodadas') + '.'); break;
      }
      case 'arena-group': { arenaGroup = value; render(); break; }
      case 'arena-arch': {
        const club = selectedClub(), job = V2.rebuildArchitecture(career, club.id, value, window.UltraStadium?.spec(value).family);
        arenaPreview = null; await remember(true); render(); workStarted();
        announce('Reforma iniciada: ' + (window.UltraStadium?.spec(value).label || 'nova arquitetura').toLowerCase() + ' em ' + count(job.left, 'rodada', 'rodadas') + '.'); break;
      }
      case 'arena-style': {
        const club = selectedClub(), job = V2.restyleArena(career, club.id, value);
        arenaPreview = null; await remember(true); render(); workStarted();
        announce('Reforma iniciada: ' + V2.ARENA_STYLES[value].name.toLowerCase() + ' em ' + count(job.left, 'rodada', 'rodadas') + '.'); break;
      }
      case 'stadium-rename': {
        const club = selectedClub(), name = V2.renameStadium(career, club.id, document.querySelector('[data-input="stadium-name"]')?.value);
        await remember(true); render(); announce('Estádio renomeado: ' + name + '.'); break;
      }
      case 'set-ticket': {
        const club = selectedClub();
        const price = V2.setTicket(career, club.id, document.querySelector('[data-input="ticket"]')?.value);
        await remember(true); render(); announce('Ingresso a ' + money(price) + ' a partir do próximo jogo em casa.'); break;
      }
      case 'expand-stadium': {
        const club = selectedClub();
        const works = V2.expandStadium(career, club.id, value);
        await remember(true); render(); workStarted(); announce('Obra iniciada: +' + works.seats.toLocaleString('pt-BR') + ' lugares em ' + count(works.left, 'rodada', 'rodadas') + '.'); break;
      }
      case 'sponsor-pick': sponsorPick = Number(value); render(); break;
      case 'tv-pick': tvPick = value; render(); break;
      case 'slot-sponsor': {
        const [slot, index] = value.split('|');
        const sponsor = V2.chooseSlotSponsor(career, selectedClub().id, slot, index);
        await remember(true); render(); announce(sponsor.name + ' agora patrocina a ' + V2.SPONSOR_SLOTS[slot].label.toLowerCase() + '.'); break;
      }
      case 'choose-sponsor': {
        const sponsor = V2.chooseSponsor(career, selectedClub().id, value);
        await remember(true); render(); announce('Contrato assinado com ' + sponsor.name + '.'); break;
      }
      case 'negotiate-sponsor': {
        const [index, pct] = value.split('|');
        const { accepted, offer } = V2.negotiateSponsor(career, selectedClub().id, index, pct);
        await remember(true); render();
        announce(accepted ? offer.name + ' aceitou: ' + money(offer.perRound) + ' por rodada.' : offer.name + ' não aceitou e retirou a proposta.', !accepted); break;
      }
      case 'take-loan': {
        const loan = V2.takeLoan(career, selectedClub().id, digits(document.querySelector('[data-input="loan-amount"]')?.value), Number(document.querySelector('[data-input="loan-term"]')?.value));
        await remember(true); render(); announce('Empréstimo de ' + money(loan.principal) + ' liberado. Parcela de ' + money(loan.installment) + ' por rodada.'); break;
      }
      case 'repay-loan': {
        const paid = V2.repayLoan(career, selectedClub().id, value);
        await remember(true); render(); announce('Empréstimo quitado por ' + money(paid) + '.'); break;
      }
      case 'renew': {
        const [playerId, years] = value.split('|');
        const player = V2.renewContract(career, selectedClub().id, playerId, Number(years));
        await remember(true); render(); announce(player.name + ' renovou até ' + V2.contractEnd(career, player) + ' por ' + money(monthly(player.salary)) + ' por mês.'); break;
      }
      case 'sell': {
        const club = selectedClub();
        // Online: só existe venda imediata (80% do valor, na hora).
        if (online) { modal = { type: 'quick-sell', playerId: value }; render(); break; }
        const offers = V2.listMarketPlayer(career, club.id, value);
        offers.forEach(offer => { offer.seen = true; });
        modal = { type: 'market-inbox', playerId: value };
        await remember(true); render(); break;
      }
      case 'quick-sell': {
        const club = selectedClub();
        const out = await V2.quickSell(career, club.id, value);
        modal = null; selected = null;
        await remember(true); render();
        announce(out.player + ' vendido ao ' + out.buyer + ' por ' + money(out.price) + '.');
        break;
      }
      case 'oc-offer': {
        const [verb, id] = value.split(':');
        if (verb === 'counter-open') { modal = { type: 'oc-counter', id }; render(); break; }
        const body = { action: verb, id };
        if (verb === 'counter') body.counter = moneyOf('oc-counter');
        const out = await ocOffer(body);
        modal = verb === 'counter' ? { type: 'market-inbox' } : modal?.type === 'oc-counter' ? null : modal;
        render();
        if (verb === 'counter') announce('Contraproposta de ' + money(out.event.offer.counter) + ' enviada.');
        break;
      }
      case 'negotiation-open': {
        if (career.negotiation.step === 'done') {
          const note = career.negotiation.note;
          delete career.negotiation; modal = null;
          await remember(true); render(); announce(note); break;
        }
        modal = { type: 'negotiation' }; render(); break;
      }
      case 'negotiation-accept': {
        const deal = career.offers.find(entry => entry.id === career.negotiation.offerId);
        const price = career.negotiation.step === 'buyer' ? deal.counter : deal.price;
        const player = findPlayer(deal.clubId, deal.playerId);
        let note;
        try {
          const done = V2.transfer(career, deal.clubId, deal.buyer, deal.playerId, true, price, deal.terms);
          note = done.player.name + ' foi vendido por ' + career.clubs[deal.clubId].name + ' a ' + career.clubs[deal.buyer].name + ' por ' + money(done.price) + '.';
        } catch (error) { note = 'Negociação de ' + (player?.name || 'jogador') + ' cancelada: ' + error.message; }
        career.offers = career.offers.filter(entry => entry.id !== deal.id);
        if (career.negotiation.step === 'buyer') { delete career.negotiation; modal = null; await remember(true); render(); announce(note); break; }
        career.negotiation = { offerId: null, step: 'done', note, back: deal.buyer };
        modal = { type: 'handoff' }; selected = null;
        await remember(true); render(); break;
      }
      case 'negotiation-refuse': {
        const deal = career.offers.find(entry => entry.id === career.negotiation.offerId);
        const player = findPlayer(deal.clubId, deal.playerId);
        const note = career.negotiation.step === 'seller' ? coachOf(deal.clubId).name + ' recusou a proposta por ' + (player?.name || 'o jogador') + '.' : coachOf(deal.buyer).name + ' não aceitou a contraproposta por ' + (player?.name || 'o jogador') + '.';
        career.offers = career.offers.filter(entry => entry.id !== deal.id);
        if (career.negotiation.step === 'buyer') { delete career.negotiation; modal = null; await remember(true); render(); announce(note); break; }
        career.negotiation = { offerId: null, step: 'done', note, back: deal.buyer };
        modal = { type: 'handoff' };
        await remember(true); render(); break;
      }
      case 'negotiation-counter': {
        const deal = career.offers.find(entry => entry.id === career.negotiation.offerId);
        const amount = moneyOf('counter');
        if (!Number.isSafeInteger(amount) || amount <= deal.price) throw Error('A contraproposta precisa ser maior que a oferta recebida.');
        deal.counter = amount;
        career.negotiation = { offerId: deal.id, step: 'buyer' };
        modal = { type: 'handoff' };
        await remember(true); render(); break;
      }
      case 'accept-offer':
      case 'reject-offer':
      case 'counter-offer': {
        const club = selectedClub(), offer = V2.marketOffers(career, club.id).find(entry => entry.id === value);
        if (!offer) throw Error('Esta proposta já foi encerrada.');
        const decision = action === 'accept-offer' ? 'accept' : action === 'reject-offer' ? 'reject' : 'counter';
        const amount = moneyOf('market-counter');
        const deal = V2.actMarketOffer(career, club.id, offer.id, decision, amount);
        if (decision !== 'counter' || deal.withdrawn) modal = { type: 'market-inbox', playerId: offer.playerId };
        if (deal?.player) selected = null;
        await remember(true); render();
        if (deal?.withdrawn) announce(deal.reason || career.clubs[offer.buyer].name + ' desistiu da negociação.');
        else if (deal?.offer) announce(career.clubs[offer.buyer].name + ' aceitou a contraproposta de ' + money(deal.offer.price) + '.');
        else if (!deal) announce('Proposta recusada.');
        else {
          announce(deal.player.name + ' vendido para ' + deal.destination.name + ' por ' + money(deal.price) + '.');
          cinema.moment('transfer', { kind: 'venda', player: deal.player.name, from: club, to: deal.destination, price: money(deal.price) });
        }
        break;
      }
      case 'load': await loadCareer(value); break;
      case 'backup': await backup(value); break;
      case 'choose-backup': document.querySelector('#backup').click(); break;
      case 'choose-pack': document.querySelector('#pack-input').click(); break;
      case 'official': await importPack('official'); break;
      case 'reset-pack':
        await storage('delete', 'pack'); imported = null; render(); announce('Banco BRASFC V2 ativado.'); break;
      case 'delete': {
        const entry = saves.find(save => save.id === value);
        if (!entry) return;
        await writeTail;
        const expected = entry.revision ?? (await saveStore.load(value)).revision;
        if (!confirm('Excluir a carreira de ' + entry.label + '?')) return;
        saves = await saveStore.remove(value, expected);
        if (saveId === value) { saveId = null; career = null; savedState = null; saveRevision = 0; }
        render(); announce('Carreira excluída.');
        break;
      }
    }
  }
  const instant = ['og-more', 'og-nav-slim', 'og-agenda-res', 'og-match-open', 'online-oc-adm-kind', 'online-oc-adm-dur', 'online-oc-country-step', 'online-oc-division-step', 'online-oc-club-step', 'online-oc-direct', 'postgame-more', 'ct-tab', 'ct-role', 'ct-page', 'ct-day', 'base-tab', 'alert-ok', 'lend-open', 'borrow-open', 'pick-open', 'pick-club', 'pick-division', 'pick-country', 'pick-confirm', 'pick-cancel', 'route', 'view', 'finance-tab', 'club-panel', 'add-coach', 'remove-coach', 'choose-backup', 'choose-pack', 'sort', 'pick', 'browse', 'options', 'close-modal',
    'player-modal', 'teams-tab', 'market-page', 'theme', 'news', 'nextgen', 'graphics', 'screen-ui', 'arena-preview', 'live-speed', 'live-slowmo', 'office-open', 'menu', 'all-countries', 'setup-panel', 'setup-league-page', 'setup-coach-page',
    'offer', 'show-offer', 'drawer', 'fullscreen'];
  async function handle(target) {
    if (!target || pending) return;
    const action = target.dataset.action;
    if (action === 'route' && importing) { navigate(target.dataset.value); return; }
    const locked = !instant.includes(action) && (!action.startsWith('live-') || ['live-close', 'live-pick', 'live-layout'].includes(action));
    if (locked) pending = true;
    if (locked && target.tagName === 'BUTTON') target.disabled = true;
    try {
      if (locked) await progressWrite;
      if (target.isConnected) await dispatch(action, target.dataset.value);
    }
    catch (error) { fail(error); }
    finally {
      if (locked) pending = false;
      if (locked && target.isConnected && target.tagName === 'BUTTON') target.disabled = false;
    }
  }
  // Na rodada ao vivo o quadro é redesenhado várias vezes por segundo, e um clique (apertar e soltar) podia cair num elemento
  // que já tinha sido trocado. Os comandos da partida respondem ao apertar o botão do mouse.
  let ignoreClickUntil = 0;
  app.addEventListener('pointerdown', event => {
    if (!live || live.subs !== null || event.button !== 0) return;
    const target = event.target.closest('[data-action]');
    if (!target || !target.closest('.live') || target.matches('select, input, label, option')) return;
    ignoreClickUntil = performance.now() + 700;
    event.preventDefault();
    handle(target);
  });
  app.addEventListener('click', event => {
    if (performance.now() < ignoreClickUntil) { ignoreClickUntil = 0; return; }
    const target = event.target.closest('[data-action]');
    if (target?.classList.contains('modal-back') && event.target !== target) return;
    handle(target);
  });
  let pickerSwipe;
  app.addEventListener('pointerdown', event => {
    const card = event.target.closest('.pick-card.team.active');
    if (card && event.isPrimary && event.pointerType === 'touch' && !event.target.closest('button')) {
      pickerSwipe = { card, id: event.pointerId, x: event.clientX, y: event.clientY };
    }
  });
  app.addEventListener('pointercancel', event => {
    if (event.pointerId === pickerSwipe?.id) pickerSwipe = null;
  });
  app.addEventListener('pointerup', event => {
    if (event.pointerId !== pickerSwipe?.id) return;
    const { card, x, y } = pickerSwipe;
    pickerSwipe = null;
    const dx = event.clientX - x;
    if (card.isConnected && Math.abs(dx) >= 30 && Math.abs(dx) > Math.abs(event.clientY - y) * 1.5) {
      const arrow = card.querySelector('[data-value="' + (dx < 0 ? 1 : -1) + '"]');
      if (!arrow.disabled) handle(arrow);
    }
  });
  document.addEventListener('keydown', event => {
    // Menu principal: setas sobem e descem entre os itens; qualquer tecla pula a entrada do túnel.
    if (route === 'home' && !event.target.matches('input, select, textarea') && !document.querySelector('.cine-full, .cine-settings')) {
      if (window.MenuStadium?.intro) { MenuStadium.skip(); document.querySelector('.fc-skip')?.remove(); }
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        const items = [...app.querySelectorAll('.fc-item')];
        const at = items.indexOf(document.activeElement.closest?.('.fc-item') || app.querySelector('.fc-item.on'));
        const next = items[(at + (event.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length];
        if (next) { event.preventDefault(); next.focus(); }
        return;
      }
    }
    if (route === 'setup' && draft?.picker && !event.target.matches('input, select, textarea')) {
      const keys = { ArrowLeft: ['pick-club', -1], ArrowRight: ['pick-club', 1], ArrowUp: ['pick-division', -1], ArrowDown: ['pick-division', 1], Enter: ['pick-confirm', ''], Escape: ['pick-cancel', ''] };
      const key = keys[event.key];
      if (!pending && key && !(event.key === 'Enter' && event.target.matches('button'))) { event.preventDefault(); dispatch(key[0], String(key[1])).catch(fail); return; }
    }
    if (route === 'online' && app.querySelector('.world-selector') && !event.target.matches('input, select, textarea')) {
      const keys = {ArrowLeft:['online-oc-club-step','-1'],ArrowRight:['online-oc-club-step','1'],ArrowUp:['online-oc-division-step','-1'],ArrowDown:['online-oc-division-step','1']};
      const key = keys[event.key];
      if (!pending && key) { event.preventDefault(); dispatch(...key).catch(fail); return; }
    }
    if (event.key === 'Escape' && live?.subs !== null && live?.subs !== undefined && !modal) { handle(document.querySelector('[data-action="live-back"]')); return; }
    if (event.key === 'Escape' && story && !modal) { story = null; render(); return; }
    if (event.key === 'Escape' && modal && !career?.negotiation && !lockedModals.has(modal.type)) { modal = null; render(); return; }
    if ((event.key === 'Enter' || event.key === ' ') && event.target.matches('tr[data-action]')) { event.preventDefault(); handle(event.target); }
  });
  app.addEventListener('pointermove', finHover, { passive: true });
  app.addEventListener('pointerover', menuHover, { passive: true });
  app.addEventListener('focusin', menuHover);
  app.addEventListener('pointerout', finLeave, { passive: true });
  app.addEventListener('input', event => {
    const field = event.target;
    if (field.classList?.contains('money-in')) {
      // Mantém o cursor depois do mesmo número de dígitos ao recolocar os pontos.
      const before = field.value.slice(0, field.selectionStart ?? field.value.length).replace(/\D/g, '').length;
      const value = digits(field.value);
      field.value = String(field.value).replace(/\D/g, '') ? grouped.format(value) : '';
      let at = 0, seen = 0;
      while (at < field.value.length && seen < before) { if (/\d/.test(field.value[at])) seen++; at++; }
      try { field.setSelectionRange(at, at); } catch {}
      const say = field.nextElementSibling;
      if (say?.classList.contains('money-say')) say.textContent = value > 0 ? spoken(value) : '';
    }
    if (pending) return;
    const name = event.target.dataset.input;
    if (name === 'coach-name') draft.coaches[Number(event.target.dataset.index)].name = event.target.value;
    else if (name === 'setup-league-search') {
      draft.leagueQuery = event.target.value;
      draft.leaguePage = 0;
      const leagues = Object.values(activeCatalog().leagues).sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
      document.querySelector('#ms-league-results').innerHTML = mobileLeagueCards(leagues);
    } else if (name === 'mk-q') {
      market.q = event.target.value; marketPage = 0;
      clearTimeout(marketTimer);
      marketTimer = setTimeout(() => {
        const box = document.getElementById('market-results'), club = selectedClub(), count = document.querySelector('[data-mk-count]');
        if (box && club) box.innerHTML = marketContent(club);
        else if (count && club) { const { total } = marketSearch(club); count.textContent = grouped.format(total) + (total === 1 ? ' jogador' : ' jogadores'); count.closest('button').disabled = !total; }
      }, 160);
    } else if (name === 'ticket') ticketReadout();
    else if (name === 'loan-amount') {
      const field = event.target, value = digits(field.value);
      field.value = value ? grouped.format(value) : '';
      loanReadout();
    } else if (name === 'bid' || name === 'bid-salary') {
      // Mantém os pontos de milhar enquanto digita (1.200.000) e atualiza o valor por extenso.
      const field = event.target, value = digits(field.value);
      field.value = value ? grouped.format(value) : '';
      offerReadout();
    }
  });
  let marketTimer = 0;
  app.addEventListener('change', async event => {
    const field = event.target, value = field.value, index = Number(field.dataset.index);
    if (pending) return;
    pending = true;
    try {
      await progressWrite;
      if (!field.isConnected) return;
      switch (field.dataset.input) {
        case 'oc-perday': await OC().act('online-oc-perday', value); return;
        case 'oc-adm-perday': await OC().act('online-oc-adm-perday', value); return;
        case 'live-filter': if (live) { live.filter = value; paintLive(); } return;
        case 'live-layout': career.liveLayout = value === 'sequencial' ? 'sequencial' : 'dividida'; await remember(true); render(); return;
        case 'ct-animation': centre.setAnimated(field.checked); return;
        case 'screen-pref': window.BRASFCMobile?.setPref(value); announce(value === 'deitada' ? 'Tela deitada.' : value === 'em-pe' ? 'Tela em pé.' : 'A tela gira com o tablet.'); return;
        case 'bid-years': offerReadout(); return;
        case 'loan-term': loanReadout(); return;
        case 'mk-pos': case 'mk-league': case 'mk-club': case 'mk-trait': case 'mk-ovr': case 'mk-age': case 'mk-price': case 'mk-nat': case 'mk-side': case 'mk-trait2': case 'mk-priceMax': case 'mk-salMax': case 'mk-sort':
          market[field.dataset.input.slice(3)] = value; marketPage = 0;
          if (field.dataset.input === 'mk-league') market.club = '';
          render(); return;
        case 'assistant-subs': {
          V2.setAssistantSubs(career, career.activeCoach, field.checked);
          await remember(true); render();
          announce(field.checked ? 'O assistente volta a fazer as trocas nas partidas.' : 'Assistente desligado: as trocas ficam com você em todas as partidas.'); return;
        }
        case 'auto-renew': {
          V2.setAutoRenew(career, career.activeCoach, field.checked);
          await remember(true); render();
          announce(field.checked ? 'Renovação automática ligada.' : 'Renovação automática desligada: renove os contratos em Finanças.'); return;
        }
        case 'live-assistant': {
          const entry = live.entries[live.subs];
          await decide(entry, field.dataset.side, { assistant: field.checked });
          announce(field.checked ? 'O assistente volta a fazer as trocas.' : 'Você assumiu as trocas deste time.');
          paintLive(); return;
        }
        case 'advanced-value': {
          const { side, name } = field.dataset;
          const update = name === 'freedom' ? { freedom: Number(value) } : { instructions: { [name]: V2.motor.valueAt(name, Number(value)) } };
          if (side) {
            await decide(live.entries[live.subs], side, update);
            paintLive(); return;
          }
          const team = lineupTeam();
          if (update.instructions) team.tactic.instructions = { ...team.tactic.instructions, ...update.instructions };
          else team.tactic.freedom = update.freedom;
          await remember(true); render(); return;
        }
        case 'advanced-player':
          if (field.dataset.side) { live.advancedPlayer = value; paintLive(); }
          else { modal.playerId = value; render(); }
          return;
        case 'advanced-role':
        case 'advanced-order': {
          const { side, player, slot, input } = field.dataset;
          if (side) {
            const update = input === 'advanced-role' ? { role: { playerId: player, role: value || null } } : { individual: { playerId: player, order: value || null } };
            await decide(live.entries[live.subs], side, update);
            paintLive(); return;
          }
          const team = lineupTeam();
          if (input === 'advanced-role') {
            team.tactic.roles ||= {};
            team.tactic.roles[team.tactic.formation] ||= Array(11).fill(null);
            team.tactic.roles[team.tactic.formation][Number(slot)] = value || null;
          } else {
            team.tactic.orders ||= {};
            if (value) team.tactic.orders[player] = value;
            else delete team.tactic.orders[player];
          }
          await remember(true); render(); return;
        }
        case 'live-tactic': {
          const entry = live.entries[live.subs];
          const name = field.dataset.name;
          await decide(entry, field.dataset.side, { [name]: name === 'corridor' ? Number(value) : value });
          announce('Ajuste enviado ao time.');
          paintLive(); return;
        }
        case 'country':
          draft.countries = field.checked ? [...draft.countries, value] : draft.countries.filter(code => code !== value);
          for (const coach of draft.coaches) {
            if (!draft.countries.includes(coach.country)) { coach.country = draft.countries[0] || ''; coach.clubId = ''; }
          }
          render(); break;
        case 'opt-estaduais': draft.options.estaduais = field.checked; render(); break;
        case 'opt-selecoes': draft.options.selecoes = field.checked; render(); break;
        case 'opt-regional': draft.options.regionais = field.checked ? [...new Set([...draft.options.regionais, value])] : draft.options.regionais.filter(key => key !== value); render(); break;
        case 'coach-country': draft.coaches[index].country = value; draft.coaches[index].clubId = ''; render(); break;
        case 'coach-club': draft.coaches[index].clubId = value; render(); break;
        case 'pack': await importPack([...field.files]); break;
        case 'backup': await importBackup(field.files[0]); break;
        case 'competition': currentCompetition = value; render(); break;
        case 'teams-country': {
          const pool = Object.values(career.clubs).filter(entry => entry.country === value);
          const home = pool.filter(entry => !entry.guest).sort((a, b) => a.division - b.division || a.name.localeCompare(b.name, 'pt-BR'));
          const first = home[0] || pool.sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))[0];
          if (first) { browseClub = first.id; render(); }
          break;
        }
        case 'teams-club': if (career.clubs[value]) { browseClub = value; render(); } break;
        case 'teams-division': {
          const target = career.clubs[browseClub] || selectedClub();
          const first = Object.values(career.clubs).filter(entry => entry.country === target.country && !entry.guest && entry.division === Number(value)).sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))[0];
          if (first) { browseClub = first.id; render(); }
          break;
        }
        case 'ledger': ledgerFilter = value; render(); break;
        case 'rank-sort': rankFresh = true; rankSort = RANK_SORTS[value] ? value : 'pct'; rankLimit = 50; render(); break;
        case 'rank-scope': rankFresh = true; rankScope = value; rankLimit = 50; render(); break;
        case 'rank-min': rankFresh = true; rankMin = value; render(); break;
        case 'leaders': leaderKind = value; render(); break;
        case 'away-kit': {
          const club = lineupTeam(), kit = club.kit2 || {};
          const next = field.dataset.name === 'a' ? { a: value, b: value ? kit.b || '' : '' } : { a: kit.a, b: value };
          if (!V2.setAwayKit(career, club.id, next.a, next.b)) return;
          await remember(true); render();
          announce(next.a ? 'Uniforme reserva atualizado.' : 'Uniforme reserva automático.');
          break;
        }
        case 'tactic': {
          const club = lineupTeam();
          const name = field.dataset.name;
          if (name === 'formation') {
            if (!value) return;
            const before = chipRects();
            V2.applyShape(career, club.id, value);
            gridPick = '';
            await remember(true); render(); settle(before); announce('Formação ' + value + ': os titulares foram para as vagas em que mais rendem.'); break;
          }
          club.tactic[name] = name === 'corridor' ? Number(value) : value;
          await remember(true); render(); break;
        }
      }
    } catch (error) { fail(error); }
    finally { pending = false; }
  });

  /* ---------- escalação: arrastar e soltar ---------- */
  let drag = null;
  const reduceMotion = () => document.documentElement.dataset.calm === '1' || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  // Online: ao arrastar ou escolher um jogador, cada vaga do campo mostra se ele encaixa (verde), adapta (amarelo)
  // ou improvisa (vermelho), pela mesma conta de encaixe que o motor usa (V2.slotFit).
  function markFit(id, targets) {
    if (!online) return;
    const club = lineupTeam(), player = club?.players.find(p => p.id === id);
    if (!player) return;
    const grid = V2.gridOf(club, upcoming(club, 1)[0] || null);
    const pos = Object.fromEntries(V2.gridSlots(Object.keys(grid)).map(slot => [slot.key, slot.position]));
    for (const el of targets) { const key = el.dataset.key; if (key && pos[key]) el.classList.add('om-' + fitClass(V2.slotFit(player, pos[key]))); }
  }
  const unmarkFit = targets => targets?.forEach(el => el.classList.remove('om-fit-ok', 'om-fit-mid', 'om-fit-bad'));
  function dropTargets(id) {
    const club = lineupTeam();
    const grid = V2.gridOf(club, upcoming(club, 1)[0] || null);
    const from = Object.keys(grid).find(key => grid[key] === id);
    const chip = document.querySelector('[data-drag="' + CSS.escape(id) + '"]');
    const injured = chip?.dataset.injured === '1';
    const benchCount = document.querySelectorAll('[data-drop="banco"] [data-drag]').length;
    const onBench = Boolean(chip?.closest('[data-drop="banco"]'));
    const holes = Object.keys(grid).some(key => !grid[key] && key !== 'gol');
    return [...document.querySelectorAll('#app [data-drop]')].filter(el => {
      const target = el.dataset.drop;
      if (target === 'fora') return Boolean(from) || onBench;
      if (injured) return false;
      if (target === 'p:' + id) return false;
      if (el.matches('.slot')) {
        if (target === from) return false;
        if (el.classList.contains('off')) return from ? from !== 'gol' : holes;
        return true;
      }
      if (target === 'banco') return !onBench && benchCount < V2.BENCH_SIZE;
      return !el.closest('[data-drop="fora"]') || Boolean(from) || onBench;
    });
  }
  // Posições antes de redesenhar, para animar a reorganização (FLIP): cada jogador desliza da vaga antiga para a nova.
  function chipRects() {
    return new Map([...document.querySelectorAll('#app [data-drag]')].map(el => [el.dataset.drag, el.getBoundingClientRect()]));
  }
  function settle(before, moved, from) {
    if (reduceMotion()) return;
    for (const el of document.querySelectorAll('#app [data-drag]')) {
      const id = el.dataset.drag, old = id === moved && from ? from : before.get(id);
      if (!old) continue;
      const now = el.getBoundingClientRect();
      const dx = old.left + old.width / 2 - (now.left + now.width / 2), dy = old.top + old.height / 2 - (now.top + now.height / 2);
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1) continue;
      if (umx) { try { umx.flip(el, old, { spring: id === moved ? 'snappy' : 'gentle' }); continue; } catch { /* cai no WAAPI */ } }
      el.animate([{ transform: 'translate(' + dx + 'px,' + dy + 'px)' + (id === moved ? ' scale(1.08)' : '') }, { transform: 'none' }],
        { duration: id === moved ? 260 : 320, easing: 'cubic-bezier(.2,1.25,.4,1)' });
    }
  }
  async function gridMove(id, target, from = null) {
    if (pending || route !== 'career' || live) return false;
    const club = lineupTeam();
    const player = club.players.find(entry => entry.id === id);
    const before = chipRects();
    const shape = V2.formationName(Object.keys(V2.gridOf(club)));
    pending = true;
    try {
      V2.moveInGrid(career, club.id, id, target, upcoming(club, 1)[0] || null);
      await remember(true);
    } catch (error) {
      gridPick = '';
      render();
      fail(error);
      return false;
    } finally { pending = false; }
    gridPick = '';
    render(); settle(before, id, from);
    const now = V2.formationName(Object.keys(club.tactic.grid));
    const slot = V2.gridSlots(Object.keys(club.tactic.grid)).find(entry => club.tactic.grid[entry.key] === id);
    announce(player.name + (slot ? ' na vaga de ' + slot.label : target === 'banco' ? ' no banco' : ' fora da relação') + (now !== shape ? '. Formação: ' + now + '.' : '.'));
    return true;
  }
  async function gridClick(id, chip, drop) {
    if (gridPick) {
      if (id === gridPick) { gridPick = ''; render(); return; }
      const target = chip ? (chip.closest('.slot')?.dataset.drop || 'p:' + id) : drop?.dataset.drop;
      if (target) await gridMove(gridPick, target);
    } else if (id) { gridPick = id; render(); }
  }
  // Fase 06: escala da interface em monitores grandes (--ui-zoom em premium.css). O fantasma do arrasto fica fora
  // de #app, então recebe a mesma escala e as coordenadas da tela são convertidas para ela.
  function uiZoom() { return parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--ui-zoom')) || 1; }
  function startDrag(event) {
    const rect = drag.chip.getBoundingClientRect();
    const ghost = drag.chip.cloneNode(true);
    ghost.classList.add('drag-ghost');
    ghost.removeAttribute('data-drag'); ghost.removeAttribute('data-drop');
    const z = uiZoom();
    Object.assign(ghost.style, { zoom: z, width: rect.width / z + 'px', height: rect.height / z + 'px', left: rect.left / z + 'px', top: rect.top / z + 'px' });
    document.body.append(ghost);
    drag.ghost = ghost; drag.offX = event.clientX - rect.left; drag.offY = event.clientY - rect.top; drag.origin = rect;
    drag.targets = dropTargets(drag.id);
    drag.targets.forEach(el => el.classList.add('drop-ok'));
    markFit(drag.id, drag.targets);
    drag.chip.classList.add('drag-src');
    document.body.classList.add('is-dragging');
    drag.started = true;
  }
  /* Ímã do campo: soltar em qualquer ponto do gramado leva à vaga mais próxima (no raio de um quarto do campo), não só
     em cima do círculo pequeno da vaga. Listas (banco, disponíveis) continuam exigindo o ponteiro em cima. */
  function nearestOnPitch(targets, event) {
    let best = null, bestDist = Infinity;
    for (const el of targets) {
      const field = el.parentElement?.closest('[data-pitch], .bf-pitch, .pitch');
      if (!field) continue;
      const box = field.getBoundingClientRect();
      if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) continue;
      const rect = el.getBoundingClientRect();
      const dist = Math.hypot(event.clientX - (rect.left + rect.width / 2), event.clientY - (rect.top + rect.height / 2));
      if (dist < bestDist && dist <= Math.max(box.width, box.height) * 0.25) { best = el; bestDist = dist; }
    }
    return best;
  }
  function dragOver(event) {
    const z = uiZoom();
    drag.ghost.style.transform = 'translate(' + (event.clientX - drag.offX - drag.origin.left) / z + 'px,' + (event.clientY - drag.offY - drag.origin.top) / z + 'px) scale(1.06)';
    const under = document.elementFromPoint(event.clientX, event.clientY);
    let hover = under?.closest('[data-drop]');
    if (hover && !drag.targets.includes(hover)) hover = hover.parentElement?.closest('[data-drop]');
    if (hover && !drag.targets.includes(hover)) hover = null;
    if (!hover) hover = nearestOnPitch(drag.targets, event);
    if (hover !== drag.hover) { drag.hover?.classList.remove('drop-hover'); hover?.classList.add('drop-hover'); drag.hover = hover; }
  }
  function cleanDrag(d) {
    d.targets?.forEach(el => el.classList.remove('drop-ok', 'drop-hover'));
    unmarkFit(d.targets);
    d.chip?.classList.remove('drag-src');
    document.body.classList.remove('is-dragging');
  }
  /* Toque (celular): um toque escolhe o jogador e outro toque o coloca. Para arrastar, segura-se o dedo no jogador por
     um instante (ele "levanta"); deslizar sem segurar continua rolando a tela. Com o mouse, arrasta direto. */
  const TOUCH_SLOP = 12, HOLD_MS = 260;
  function armTouch(state, event) {
    if (event.pointerType !== 'touch') { state.armed = true; return; }
    state.touch = true;
    state.timer = setTimeout(() => {
      state.armed = true;
      const el = state.chip || state.el;
      el?.classList.add('drag-armed');
      try { navigator.vibrate?.(12); } catch { /* sem vibração */ }
    }, HOLD_MS);
  }
  const moved = (state, event) => Math.hypot(event.clientX - state.x, event.clientY - state.y);
  function disarm(state) { if (!state) return; clearTimeout(state.timer); (state.chip || state.el)?.classList.remove('drag-armed'); }
  // Com o jogador "levantado", o dedo arrasta o jogador e não a página.
  document.addEventListener('touchmove', event => { if ((drag?.touch && drag.armed && drag.chip)) event.preventDefault(); }, { passive: false });
  app.addEventListener('pointerdown', event => {
    if (pending || view !== 'lineup' || route !== 'career' || live || modal || event.button !== 0 || !event.target.closest('.bf-lineup')) return;
    const chip = event.target.closest('[data-drag]'), drop = event.target.closest('[data-drop]');
    if (!chip && !drop) return;
    drag = { id: chip?.dataset.drag || '', chip, drop, x: event.clientX, y: event.clientY, started: false };
    if (chip) { armTouch(drag, event); if (event.pointerType !== 'touch') event.preventDefault(); }
    else if (event.pointerType === 'touch') drag.touch = true;
  });
  // Movimento do arrasto processado no máximo uma vez por quadro (elementFromPoint força cálculo de layout).
  let dragFrame = 0, dragEvent = null;
  window.addEventListener('pointermove', event => {
    if (!drag) return;
    if (!drag.started) {
      const far = moved(drag, event);
      // Dedo deslizou antes de segurar: é rolagem, não toque nem arrasto.
      if (drag.touch && !drag.armed) { if (far > TOUCH_SLOP) { disarm(drag); drag = null; } return; }
      if (!drag.chip || far < (drag.touch ? 4 : 6)) return;
      startDrag(event);
    }
    dragEvent = event;
    if (!dragFrame) dragFrame = requestAnimationFrame(() => { dragFrame = 0; if (drag?.started && dragEvent) dragOver(dragEvent); });
  }, { passive: true });
  window.addEventListener('pointerup', async event => {
    if (!drag) return;
    if (drag.started && dragFrame) { cancelAnimationFrame(dragFrame); dragFrame = 0; dragOver(event); }
    const d = drag; drag = null;
    disarm(d);
    if (!d.started) { if (moved(d, event) <= TOUCH_SLOP) await gridClick(d.id, d.chip, d.drop); return; }
    cleanDrag(d);
    const target = d.hover?.dataset.drop;
    const from = d.ghost.getBoundingClientRect();
    if (target) { d.ghost.remove(); await gridMove(d.id, target, from); return; }
    // Solto fora de uma vaga: volta para o lugar de origem.
    if (reduceMotion()) { d.ghost.remove(); return; }
    d.ghost.animate([{ transform: d.ghost.style.transform }, { transform: 'none' }], { duration: 220, easing: 'cubic-bezier(.3,1.3,.5,1)' }).finished.then(() => d.ghost.remove(), () => d.ghost.remove());
  });
  window.addEventListener('pointercancel', () => { disarm(drag); if (drag?.started) { cleanDrag(drag); drag.ghost.remove(); } drag = null; });
  app.addEventListener('keydown', async event => {
    if (pending || view !== 'lineup' || !event.target.closest?.('.bf-lineup')) return;
    if (event.key === 'Escape' && gridPick) { event.stopPropagation(); gridPick = ''; render(); return; }
    if (event.key !== 'Enter' && event.key !== ' ') return;
    const chip = event.target.closest('[data-drag]'), drop = event.target.closest('[data-drop]');
    if (!chip && !drop) return;
    event.preventDefault();
    const id = chip?.dataset.drag || '';
    await gridClick(id, chip, drop);
    document.querySelector('[data-drag="' + CSS.escape(gridPick || id) + '"]')?.focus();
  }, true);

  /* ---------- substituições ao vivo: arrastar e soltar ---------- */
  let ldrag = null, ldragFrame = 0, ldragEvent = null;
  app.addEventListener('pointerdown', event => {
    if (!live || live.subs === null || pending || ldrag || event.button !== 0) return;
    const el = event.target.closest('[data-ldrag]');
    if (!el || el.dataset.ldrag.endsWith('|slot')) return;
    ldrag = { el, key: el.dataset.ldrag, pointer: event.pointerId, x: event.clientX, y: event.clientY, started: false };
    el.setPointerCapture?.(event.pointerId);
    if (event.pointerType !== 'touch') event.preventDefault();
  });
  function ldragStart(event) {
    const [side, , where] = ldrag.key.split('|');
    const rect = ldrag.el.getBoundingClientRect();
    const ghost = ldrag.el.cloneNode(true);
    ghost.classList.add('drag-ghost', 'bf-ghost');
    ghost.removeAttribute('data-ldrag'); ghost.removeAttribute('data-action');
    const z = uiZoom();
    Object.assign(ghost.style, { zoom: z, width: rect.width / z + 'px', height: rect.height / z + 'px', left: rect.left / z + 'px', top: rect.top / z + 'px', transform: 'none' });
    document.body.append(ghost);
    Object.assign(ldrag, { ghost, side, where, offX: event.clientX - rect.left, offY: event.clientY - rect.top, origin: rect, started: true });
    const leaving = Boolean(ldrag.el.dataset.leaving);
    ldrag.targets = [...document.querySelectorAll('#live [data-ldrag]')].filter(el => {
      const [s2, , w2] = el.dataset.ldrag.split('|');
      if (el === ldrag.el || s2 !== side) return false;
      if (where === 'bench') return w2 === 'pitch' && !el.dataset.leaving;
      return w2 === 'pitch' || w2 === 'slot' || (!leaving && w2 === 'bench');
    });
    ldrag.targets.forEach(el => el.classList.add('drop-ok'));
    ldrag.el.classList.add('drag-src');
    document.body.classList.add('is-dragging');
  }
  function ldragOver(event) {
    const z = uiZoom();
    ldrag.ghost.style.transform = 'translate(' + (event.clientX - ldrag.offX - ldrag.origin.left) / z + 'px,' + (event.clientY - ldrag.offY - ldrag.origin.top) / z + 'px) scale(1.06)';
    const hover = document.elementsFromPoint(event.clientX, event.clientY)
      .map(el => el.closest('[data-ldrag]')).find(el => ldrag.targets.includes(el)) || nearestOnPitch(ldrag.targets, event);
    if (hover !== ldrag.hover) { ldrag.hover?.classList.remove('drop-hover'); hover?.classList.add('drop-hover'); ldrag.hover = hover; }
  }
  window.addEventListener('pointermove', event => {
    if (!ldrag || ldrag.pointer !== event.pointerId) return;
    if (!ldrag.started) {
      if (moved(ldrag, event) < 6) return;
      ldragStart(event);
    }
    ldragEvent = event;
    if (!ldragFrame) ldragFrame = requestAnimationFrame(() => { ldragFrame = 0; if (ldrag?.started && ldragEvent) ldragOver(ldragEvent); });
  }, { passive: true });
  window.addEventListener('pointerup', event => {
    if (!ldrag || ldrag.pointer !== event.pointerId) return;
    const d = ldrag; ldrag = null;
    if (!d.started) return; // clique simples: segue para o evento de clique
    if (ldragFrame) { cancelAnimationFrame(ldragFrame); ldragFrame = 0; }
    ldrag = d; ldragOver(event); ldrag = null;
    d.targets.forEach(el => el.classList.remove('drop-ok', 'drop-hover'));
    d.el.classList.remove('drag-src');
    document.body.classList.remove('is-dragging');
    ignoreClickUntil = performance.now() + 400;
    if (d.hover) {
      d.ghost.remove();
      const [, other, place] = d.hover.dataset.ldrag.split('|'), mine = d.key.split('|')[1];
      if (pending || !live || live.subs === null) return;
      pending = true;
      const change = d.where === 'pitch' && place === 'slot' ? liveMove(d.side, mine, other) :
        d.where === 'pitch' && place === 'pitch' ? livePlace(d.side, mine, other) :
        liveSwap(d.side, d.where === 'pitch' ? mine : other, d.where === 'pitch' ? other : mine);
      change.catch(fail).finally(() => { pending = false; });
      return;
    }
    d.ghost.animate([{ transform: d.ghost.style.transform }, { transform: 'none' }], { duration: 200, easing: 'cubic-bezier(.3,1.3,.5,1)' }).finished.then(() => d.ghost.remove(), () => d.ghost.remove());
  });
  window.addEventListener('pointercancel', event => {
    if (!ldrag || ldrag.pointer !== event.pointerId) return;
    if (ldragFrame) { cancelAnimationFrame(ldragFrame); ldragFrame = 0; }
    if (ldrag?.started) { ldrag.targets.forEach(el => el.classList.remove('drop-ok', 'drop-hover')); ldrag.el.classList.remove('drag-src'); document.body.classList.remove('is-dragging'); ldrag.ghost.remove(); }
    ldrag = null;
  });

  // Jogo, não página: sem o menu do botão direito do navegador (a não ser em campos de texto).
  document.addEventListener('contextmenu', event => { if (!event.target.closest?.('input, textarea')) event.preventDefault(); });
  // As telas calculam quantas linhas cabem na janela: ao redimensionar, desenha de novo.
  let resizeTimer = 0;
  // Celular girou (ou saiu do modo celular): a rodada ao vivo troca de desenho (só o meu jogo ↔ lista completa).
  window.addEventListener('brasfc-layout', () => {
    const node = document.querySelector('#live');
    if (live && node) { node.dataset.controls = ''; live.dirty = true; }
    if (route === 'setup' || route === 'home' || (route === 'career' && !live && !drag)) render();
  });
  window.addEventListener('resize', () => { if (live?.mms?.length) { mobileMeasure(); live.dirty = true; } });
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      if (route === 'career' && !live && !drag && !document.activeElement?.matches('input, select, textarea')) render();
    }, 160);
  });
  // Abertura cinematográfica em paralelo ao carregamento real: segura no logotipo até o jogo estar pronto.
  let loadingStep = 'Abrindo o armazenamento local';
  async function init() {
    document.documentElement.dataset.theme = theme; captionTheme();
    const ready = load();
    await cinema.opening({ ready, status: () => loadingStep });
    await ready;
    await celebrateUpdate();
    if (cinema.pendingNews()) await cinema.whatsNew();
    // Grande atualização em etapas: avisa quando uma etapa nova ficou pronta (Etapa X de 15).
    if (window.BrasfcNextGen?.pending()) await window.BrasfcNextGen.show();
    // Next Generation concluída: a tela de novidades em movimento abre sozinha uma vez (depois, pelo aviso ou pelo menu).
    else if (window.BrasfcNextGenTour?.pending() && BrasfcNextGen.done() === BrasfcNextGen.total) await window.BrasfcNextGenTour.show();
  }
  async function load() {
    db = await connectStorage();
    saveStore = db ? V2Saves.indexed(db) : V2Saves.local({
      getItem: name => localStorage.getItem(name),
      setItem: (name, value) => localStorage.setItem(name, value)
    }, key, navigator.locks);
    try {
      loadingStep = 'Lendo as carreiras salvas';
      saves = await saveStore.list();
      loadingStep = 'Carregando o banco de dados';
      imported = V2Packs.upgradeCoaches(V2Packs.upgradePositions(await storage('get', 'pack'))) || null;
    } catch (error) { fail(error); }
    loadingStep = 'Preparando o menu';
    // O BRASFC-V2.exe abre o jogo com #app, ou #atualizado=<versão> quando acabou de baixar uma versão nova.
    const hash = location.hash.slice(1);
    if (hash === 'app' || hash.startsWith('atualizado=')) {
      try {
        sessionStorage.setItem('brasfc-launcher', '1');
        window.history.replaceState(null, '', location.pathname + location.search);
      } catch { /* sessão do navegador indisponível */ }
    }
    render();
    // Convite por link (?convite=CÓDIGO, do WhatsApp): vai direto para a tela online, que entra na sala.
    if (window.BrasfcOnlineCareer?.hasInvite?.()) setTimeout(() => dispatch('online').catch(fail), 0);
    const updated = /^atualizado=\d+\.\d+\.\d+$/.test(hash) ? hash.slice(11) : '';
    // Quem acabou de ver o pop-up completo (baixar → reiniciar) ganha só a vinheta curta; nos outros casos
    // (o app se atualizou sozinho ao abrir) a comemoração inteira toca em init(), depois da abertura.
    let full = '';
    try { full = localStorage.getItem('brasfc-v2:recem-atualizado') || ''; } catch { /* sem armazenamento */ }
    if (full && full === APP_VERSION) { window.BrasfcUpdate?.welcome(updated, APP_VERSION); rememberVersion(); }
    else try { localStorage.removeItem('brasfc-v2:recem-atualizado'); } catch { /* sem armazenamento */ }
  }
  /* ---------- versão nova: comemoração na primeira abertura ---------- */
  const OPENED = 'brasfc-v2:versao-aberta';
  function rememberVersion() { try { localStorage.setItem(OPENED, APP_VERSION); } catch { /* sem armazenamento */ } }
  async function celebrateUpdate() {
    let last = '';
    try { last = localStorage.getItem(OPENED) || localStorage.getItem('brasfc-v2:novidades-vistas') || ''; } catch { return; }
    rememberVersion();
    // Instalação nova (nunca abriu) não comemora; só quem veio de uma versão anterior.
    if (!last || !newerVersion(APP_VERSION, last) || !window.BrasfcUpdate?.celebrate) return;
    const entry = (window.BRASFC_CHANGELOG || []).find(item => item.version === APP_VERSION);
    const items = entry ? [...(entry.novidades || []), ...(entry.correcoes || []), ...(entry.melhorias || [])].map(text => text.split(/(?<=\.)\s|:\s/)[0].replace(/[.:]$/, '')) : [];
    await window.BrasfcUpdate.celebrate({ from: last, to: APP_VERSION, name: entry?.title || '', items });
  }
  init();
})();
