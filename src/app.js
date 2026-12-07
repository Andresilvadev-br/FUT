'use strict';

(() => {
  const app = document.querySelector('#app');
  const toast = document.querySelector('#toast');
  const starterCatalog = V2.defaultCatalog();
  const locale = new Intl.NumberFormat('pt-BR');
  const decimal = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 });
  const currency = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });
  const key = 'brasfc-v2:';
  const posLetter = { GOL: 'G', DEF: 'D', MEI: 'M', ATA: 'A' };
  // Posição detalhada do motor do BRASFC (ZAG, LD, VOL, PE…); a cor continua pelo setor.
  const posCode = player => player.pos || posCode(player);
  const posOrder = ['GOL', 'LD', 'ZAG', 'LE', 'VOL', 'MC', 'MEI', 'PD', 'PE', 'ATA'];
  const statusOf = player => player.injury > 0 ? { cls: 'out', text: 'Lesionado · ' + player.injury + (player.injury > 1 ? ' rodadas' : ' rodada') } :
    player.ban > 0 ? { cls: 'out', text: 'Suspenso · ' + player.ban + (player.ban > 1 ? ' jogos' : ' jogo') } : null;
  const avgRating = player => player.apps && player.ratingSum ? (player.ratingSum / player.apps).toFixed(1) : '—';
  const posName = { GOL: 'Goleiro', DEF: 'Defensor', MEI: 'Meio-campo', ATA: 'Atacante' };
  const intensityLabel = { Baixa: 'Leve', Normal: 'Normal', Alta: 'Forte' };
  const sideLabel = { D: 'Direito', E: 'Esquerdo', A: 'Ambos' };
  const trainingInfo = {
    'Recuperação': 'Todo o elenco recupera 11% de energia.',
    'Finalização': 'Atacantes treinam chute. Um deles ganha +1 de força; os atacantes perdem um pouco de energia.',
    'Organização': 'Defensores treinam posicionamento. Um deles ganha +1 de força; os defensores perdem um pouco de energia.'
  };

  let route = 'home', view = 'squad', draft = null, career = null, saveId = null, imported = null, saves = [];
  let db, toastTimer, importing = false, packProgress = '', pending = false, currentCompetition = '';
  let sortKey = 'pos', sortDir = 1, selected = null, browseClub = '', swapPick = '', modal = null, live = null, ledgerFilter = 'mine';
  let theme = localStorage.getItem(key + 'theme') || 'dark';

  const esc = value => String(value ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#39;');
  const fmt = value => locale.format(value);
  const money = value => currency.format(value);
  const short = value => {
    const abs = Math.abs(value), sign = value < 0 ? '-' : '';
    if (abs >= 1e9) return sign + decimal.format(abs / 1e9) + ' bi';
    if (abs >= 1e6) return sign + decimal.format(abs / 1e6) + ' mi';
    if (abs >= 1e3) return sign + fmt(Math.round(abs / 1e3)) + ' mil';
    return sign + fmt(abs);
  };
  const count = (n, one, plural) => fmt(n) + ' ' + (n === 1 ? one : plural);
  const activeCatalog = () => imported?.catalog || starterCatalog;
  const selectedClub = () => career.clubs[career.coaches[career.activeCoach].clubId];
  const isHuman = clubId => career.coaches.some(coach => coach.clubId === clubId);
  const leagueOf = club => career.leagues[club.country + '-' + club.division];

  /* ---------- ícones ---------- */
  const paths = {
    squad: '<path d="M8 4l4 2 4-2 4 3-2 4-2-1v10H8V10l-2 1-2-4z"/>',
    lineup: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M12 4v16M3 12h18"/><circle cx="12" cy="12" r="3"/>',
    agenda: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
    tables: '<path d="M4 5h16M4 10h16M4 15h16M4 20h16M9 5v15"/>',
    teams: '<path d="M12 3l7 3v6c0 4-3 7-7 9-4-2-7-5-7-9V6z"/>',
    training: '<path d="M4 10v4M20 10v4M7 7v10M17 7v10M7 12h10"/>',
    finances: '<circle cx="12" cy="12" r="8"/><path d="M14.5 9.5c-.5-1-1.5-1.5-2.5-1.5-1.5 0-2.5.8-2.5 2s1 1.7 2.5 2 2.5.8 2.5 2-1 2-2.5 2c-1.1 0-2.1-.5-2.6-1.5M12 6.5v11"/>',
    history: '<path d="M7 4h10v4a5 5 0 01-10 0zM12 13v4M8 20h8M7 6H4v1a3 3 0 003 3M17 6h3v1a3 3 0 01-3 3"/>',
    options: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1"/>',
    play: '<path d="M7 4l13 8-13 8z"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M5 19l1.5-1.5M17.5 6.5L19 5"/>',
    moon: '<path d="M20 14.5A8 8 0 019.5 4 8 8 0 1020 14.5z"/>',
    close: '<path d="M6 6l12 12M18 6L6 18"/>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>'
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
    return '<button type="button" class="button ' + style + '" data-action="' + action + '" data-value="' + esc(data) + '"' +
      (blocked ? ' disabled' : '') + extra + '>' + title + '</button>';
  }
  function option(value, label, expected) {
    return '<option value="' + esc(value) + '"' + (String(value) === String(expected) ? ' selected' : '') + '>' + esc(label) + '</option>';
  }
  function crest(club, size = '') {
    const code = club.name.split(/\s+/).filter(word => word.length > 2 || /^[A-Z]{2,}$/.test(word)).slice(0, 3).map(word => word[0]).join('').toUpperCase() || club.name.slice(0, 2).toUpperCase();
    const color = /^#[0-9a-f]{6}$/i.test(club.color) ? club.color : '#1c7f6c';
    const image = /^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(club.crest || '') ? '<img src="' + club.crest + '" alt="">' : esc(code);
    return '<span class="crest ' + size + '" style="--club:' + color + '" aria-hidden="true">' + image + '</span>';
  }
  function shirt(club, label = '') {
    const color = /^#[0-9a-f]{6}$/i.test(club.color) ? club.color : '#1c7f6c';
    if (/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(club.kit || '')) return '<img class="shirt" src="' + club.kit + '" alt="">';
    return '<svg class="shirt" viewBox="0 0 40 40" aria-hidden="true"><path d="M13 4l-9 5 3 8 4-2v21h18V15l4 2 3-8-9-5c-1 3-4 5-7 5s-6-2-7-5z" fill="' + color +
      '" stroke="#0007" stroke-width="1.2"/><path d="M13 4c1 3 4 5 7 5s6-2 7-5" fill="none" stroke="#fff8" stroke-width="1.5"/>' +
      (label ? '<text x="20" y="27" text-anchor="middle" font-size="9" font-weight="800" fill="#fff">' + esc(label) + '</text>' : '') + '</svg>';
  }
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
    return '<button type="button" class="theme-toggle" data-action="theme" aria-label="Alternar tema">' + icon(theme === 'dark' ? 'sun' : 'moon', 18) +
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
  function databaseBox() {
    const catalog = activeCatalog();
    const [countries, , clubs] = stats(catalog);
    const busy = importing ? '<p class="hint" role="status">' + esc(packProgress || 'Importando…') + '</p>' : '';
    return '<section class="db-box' + (imported ? ' ready' : '') + '"><div><b>' + (imported ? 'Banco completo ativo' : 'Times e ligas de verdade') + '</b><small>' +
      (imported ? esc(catalog.name) + ' · ' + fmt(countries) + ' países · ' + fmt(clubs) + ' clubes' :
        'Agora você está com o banco fictício. Baixe o banco completo (ligas, clubes, elencos e escudos) ou importe um arquivo ZIP de patch.') + '</small></div>' +
      '<div class="actions">' + btn(imported ? 'Atualizar banco' : 'Baixar banco completo', 'official', '', imported ? 'small' : 'small primary', importing) +
      btn('Importar arquivo', 'choose-pack', '', 'small', importing) + '</div>' + busy +
      '<input type="file" id="pack-input" data-input="pack" accept=".zip,application/zip" multiple hidden></section>';
  }
  function home() {
    const recent = saves[0];
    const catalog = activeCatalog();
    const labels = ['países', 'divisões', 'clubes', 'jogadores'];
    return '<main class="menu-screen"><div class="menu-corner">' + themeToggle() + '</div><section class="menu-card">' + logo(true) +
      '<p class="menu-sub">Manager de futebol · Temporada ' + V2.YEAR + '</p><nav class="menu-list" aria-label="Menu principal">' +
      btn('Novo jogo', 'new', '', 'primary big') +
      (recent ? btn('Continuar <small>' + esc(recent.label) + ' · ' + recent.year + ' · R' + recent.week + '</small>', 'load', recent.id, 'big') : '') +
      btn('Carregar jogo', 'route', 'saves', 'big') + btn('Banco de dados e patches', 'route', 'packs', 'big') +
      '</nav>' + databaseBox() + '<div class="menu-stats">' + stats(catalog).map((n, i) => '<span><b>' + fmt(n) + '</b> ' + labels[i] + '</span>').join('') +
      '</div><small class="menu-foot">' + esc(catalog.name) + ' · ' + esc(catalog.source) + '</small></section></main>';
  }
  function frame(title, body, back = 'home') {
    return '<main class="menu-screen"><section class="dialog-page"><header class="dialog-head">' + logo() + '<h1>' + esc(title) + '</h1>' + themeToggle() +
      '</header>' + body + (back ? '<footer class="dialog-foot">' + btn('« Voltar ao início', 'route', back) + '</footer>' : '') + '</section></main>';
  }
  function startDraft() {
    const catalog = activeCatalog();
    const code = catalog.leagues.BRA ? 'BRA' : Object.keys(catalog.leagues)[0];
    draft = { countries: [code], coaches: [{ name: '', country: code, clubId: '' }] };
    navigate('setup');
  }
  function creation() {
    const catalog = activeCatalog();
    const leagues = Object.values(catalog.leagues).sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
    const chosen = draft.countries.map(code => catalog.leagues[code]).filter(Boolean);
    const clubs = Object.values(catalog.clubs).filter(club => draft.countries.includes(club.country));
    const clubCount = code => Object.values(catalog.clubs).filter(club => club.country === code).length;
    const countries = '<section class="group"><div class="group-head"><h2>Ligas nacionais</h2><div class="actions">' +
      btn('Marcar todas', 'all-countries', '1', 'small') + btn('Limpar', 'all-countries', '0', 'small') + '</div></div>' +
      '<div class="table-wrap tall"><table class="grid-table"><thead><tr><th>Jogar</th><th>País</th><th class="num">Divisões</th><th class="num">Times</th></tr></thead><tbody>' +
      leagues.map(league => '<tr><td><input type="checkbox" data-input="country" aria-label="Jogar ' + esc(league.name) + '" value="' + esc(league.country) + '"' +
        (draft.countries.includes(league.country) ? ' checked' : '') + '></td><td>' + esc(league.name) + '</td><td class="num">' + league.divisions.length +
        '</td><td class="num">' + clubCount(league.country) + '</td></tr>').join('') + '</tbody></table></div></section>';
    const coaches = '<section class="group"><div class="group-head"><h2>Treinadores</h2>' +
      (draft.coaches.length < 4 && draft.coaches.length < clubs.length ? btn('+ Adicionar', 'add-coach', '', 'small') : '') + '</div>' +
      draft.coaches.map((coach, i) => '<div class="coach-row"><span class="coach-n">' + (i + 1) + '</span>' +
        '<label class="field">Nome<input data-input="coach-name" data-index="' + i + '" maxlength="50" value="' + esc(coach.name) + '" placeholder="Seu nome"></label>' +
        '<label class="field">País<select data-input="coach-country" data-index="' + i + '">' +
        chosen.map(league => option(league.country, league.name, coach.country)).join('') + '</select></label>' +
        '<label class="field">Clube<select data-input="coach-club" data-index="' + i + '">' + option('', 'Escolha o clube', coach.clubId) +
        (catalog.leagues[coach.country]?.divisions || []).map(division =>
          '<optgroup label="' + esc(division.name) + '">' + clubs.filter(club => club.country === coach.country && club.division === division.number &&
            !draft.coaches.some((other, j) => j !== i && other.clubId === club.id)).sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))
            .map(club => option(club.id, club.name, coach.clubId)).join('') + '</optgroup>').join('') +
        '</select></label>' + (i ? btn(icon('close', 16), 'remove-coach', i, 'icon-only', false, ' aria-label="Remover treinador"') : '<span></span>') + '</div>').join('') +
      '<p class="hint">Até quatro treinadores no mesmo computador. A rodada é jogada depois que todos confirmam o time.</p></section>';
    const summary = '<section class="group"><h2>Resumo</h2><ul class="facts">' +
      [['Países', chosen.length], ['Divisões', chosen.reduce((sum, league) => sum + league.divisions.length, 0)], ['Clubes', clubs.length],
        ['Jogadores', clubs.reduce((sum, club) => sum + club.players.length, 0)]]
        .map(([label, value]) => '<li><span>' + label + '</span><b>' + fmt(value) + '</b></li>').join('') + '<li><span>Temporada de início</span><b>' + V2.YEAR + '</b></li>' +
      '</ul><p class="hint">Copas nacionais de cada país ativo e, com dois ou mais países, uma copa internacional de clubes. Banco: ' + esc(catalog.name) + '.</p></section>';
    return '<main class="menu-screen"><section class="dialog-page wide"><header class="dialog-head">' + logo() + '<h1>Configurações iniciais</h1>' + themeToggle() + '</header>' +
      '<div class="setup-grid">' + '<div class="stack">' + databaseBox() + countries + '</div><div class="stack">' + coaches + summary + '</div></div>' +
      '<footer class="dialog-foot">' + btn('« Voltar ao início', 'route', 'home') + btn('Iniciar jogo »', 'start', '', 'primary') + '</footer></section></main>';
  }
  function saveList() {
    return frame('Carregar jogo', '<div class="group"><div class="group-head"><h2>Jogos salvos neste navegador</h2><div class="actions">' +
      btn('Importar backup', 'choose-backup', '', 'small') + btn('Novo jogo', 'new', '', 'small primary') + '</div></div>' +
      '<input type="file" id="backup" data-input="backup" accept=".json,application/json" hidden>' +
      (saves.length ? '<div class="save-list">' + saves.map(save =>
        '<div class="save-row"><div><b>' + esc(save.label) + '</b><small>Temporada ' + save.year + ' · Rodada ' + save.week + ' · ' +
        count(save.coaches, 'treinador', 'treinadores') + ' · ' + esc(new Date(save.updated).toLocaleString('pt-BR')) +
        '</small></div><div class="actions">' + btn('Jogar', 'load', save.id, 'primary small') + btn('Exportar', 'backup', save.id, 'small') +
        btn('Excluir', 'delete', save.id, 'small danger') + '</div></div>').join('') + '</div>' :
        '<p class="empty">Nenhuma carreira salva neste navegador.</p>') + '</div>');
  }
  function patches() {
    const catalog = activeCatalog();
    const [countries, divisions, clubs, players] = stats(catalog);
    return frame('Banco de dados e patches', '<div class="two-col"><section class="group"><h2>' + esc(catalog.name) + '</h2><p class="hint">' +
      esc(catalog.source) + ' · Versão ' + esc(catalog.version) + '</p><ul class="facts"><li><span>Países</span><b>' + fmt(countries) +
      '</b></li><li><span>Divisões</span><b>' + fmt(divisions) + '</b></li><li><span>Clubes</span><b>' + fmt(clubs) + '</b></li><li><span>Jogadores</span><b>' + fmt(players) + '</b></li></ul>' +
      (imported?.simplified ? '<p class="hint">' + count(imported.simplified, 'divisão teve', 'divisões tiveram') + ' regras especiais convertidas para pontos corridos.</p>' : '') +
      (imported?.reservePlayers ? '<p class="hint">' + count(imported.reservePlayers, 'reserva fictício completou', 'reservas fictícios completaram') + ' os elencos com posições faltando.</p>' : '') +
      (imported ? btn('Voltar ao banco BRASFC V2', 'reset-pack', '', 'small', importing) : '') + '</section>' +
      '<section class="group"><h2>Adicionar dados</h2><p class="hint">Importe um ZIP no formato Brasfoot Next ou baixe o banco da fonte oficial. O banco ativo entra nas novas carreiras.</p>' +
      '<div class="actions spaced">' + btn('Importar ZIP', 'choose-pack', '', 'primary', importing) + btn('Baixar banco do Next', 'official', '', '', importing) +
      '</div><input type="file" id="pack-input" data-input="pack" accept=".zip,application/zip" multiple hidden>' +
      (packProgress ? '<p class="hint" role="status">' + esc(packProgress) + '</p>' : '') +
      '<p class="hint"><small>Fonte do banco opcional <a href="https://github.com/Brasfoot-Next/database" target="_blank" rel="noopener">Brasfoot Next</a> · CC BY-SA 4.0</small></p></section></div>');
  }

  /* ---------- dados derivados da carreira ---------- */
  const attrCache = new Map();
  function attrs(player) {
    const cacheKey = player.id + '|' + player.skill + '|' + player.position;
    if (!attrCache.has(cacheKey)) attrCache.set(cacheKey, V2.attributes(player));
    return attrCache.get(cacheKey);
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
    return career.fixtures.filter(fixture => fixture.week >= career.week && (fixture.home === club.id || fixture.away === club.id))
      .sort((a, b) => a.week - b.week).slice(0, limit);
  }
  function compName(match) {
    return match.cup ? career.cups[match.comp]?.name || 'Copa' : career.leagues[match.comp]?.name || '';
  }
  function standing(club) {
    const league = leagueOf(club);
    const rows = V2.sortTable(league.table, career.clubs);
    const rank = rows.findIndex(entry => entry.id === club.id) + 1;
    const expected = Object.keys(league.table).map(id => career.clubs[id]).sort((a, b) => b.strength - a.strength).findIndex(entry => entry.id === club.id) + 1;
    return { league, rows, rank, expected, size: rows.length };
  }
  function confidence(club) {
    const { rank, expected, size } = standing(club);
    const games = leagueOf(club).table[club.id].games;
    const form = clubResults(club).slice(-5).map(result => outcome(result, club.id));
    const formScore = form.reduce((sum, item) => sum + (item === 'V' ? 6 : item === 'E' ? 1 : -6), 0);
    const weight = Math.min(1, games / Math.max(4, size - 1));
    const board = Math.round(Math.max(5, Math.min(100, 82 + (expected - rank) * 7 * weight + (club.budget < 0 ? -15 : 0))));
    const fans = Math.round(Math.max(5, Math.min(100, 78 + formScore + (expected - rank) * 4 * weight)));
    return { board, fans };
  }
  function objectives(club) {
    const { expected, size, rank, league } = standing(club);
    const target = Math.min(size, Math.max(1, expected + 1));
    const list = [];
    if (club.division > 1) list.push({ text: 'Brigar pelo acesso', done: rank <= 2 });
    else if (expected <= 2) list.push({ text: 'Ser campeão da ' + league.name, done: rank === 1 });
    else list.push({ text: 'Terminar entre os ' + target + ' primeiros', done: rank <= target });
    if (league.relegated) list.push({ text: 'Evitar o rebaixamento', done: rank <= size - league.relegated });
    const cup = career.cups[club.country];
    if (cup) list.push({ text: 'Avançar na ' + cup.name.split(' · ')[0], done: cup.teams.includes(club.id) && cup.stage > 0 });
    return list;
  }
  function stars(club) {
    const sorted = club.players.map(player => player.skill).sort((a, b) => b - a);
    return sorted[Math.max(0, Math.floor(sorted.length * .2) - 1)] ?? 999;
  }
  function squadValue(club) { return club.players.reduce((sum, player) => sum + V2.playerPrice(player), 0); }
  function findPlayer(clubId, playerId) {
    return career.clubs[clubId]?.players.find(player => player.id === playerId) || null;
  }

  /* ---------- carreira: moldura ---------- */
  const views = {
    squad: ['Elenco', 'squad'], lineup: ['Escalação', 'lineup'], agenda: ['Agenda', 'agenda'], tables: ['Tabelas', 'tables'],
    teams: ['Times', 'teams'], training: ['Treino', 'training'], finances: ['Finanças', 'finances'], history: ['História', 'history']
  };
  function toolbar(club) {
    const ready = career.ready.length;
    const label = career.complete ? 'Nova temporada' : ready + 1 < career.coaches.length ? 'Passar a vez' : 'Jogar rodada';
    return '<header class="toolbar"><button type="button" class="tool-brand" data-action="menu" aria-label="Menu principal"><span class="mark">B</span></button>' +
      '<nav class="tools" aria-label="Carreira">' + Object.entries(views).map(([id, [title, ico]]) =>
        '<button type="button" class="tool" data-action="view" data-value="' + id + '"' + (view === id ? ' aria-current="page"' : '') + '>' +
        icon(ico, 22) + '<span>' + title + '</span></button>').join('') +
      '<button type="button" class="tool" data-action="options">' + icon('options', 22) + '<span>Opções</span></button></nav>' +
      '<div class="tool-status"><span class="date"><b>' + career.year + '</b> · ' + (career.complete ? 'Temporada encerrada' : 'Rodada ' + career.week + ' de ' + career.lastWeek) + '</span>' +
      '<span class="market-chip' + (career.complete ? ' closed' : '') + '">' + (career.complete ? 'Mercado fechado' : 'Mercado aberto') + '</span></div>' +
      themeToggle() + btn(icon('play', 16) + ' ' + label, career.complete ? 'next-season' : 'advance', '', 'primary play') + '</header>';
  }
  function clubPanel(club) {
    const coach = career.coaches[career.activeCoach];
    const { board, fans } = confidence(club);
    const { rank, league } = standing(club);
    const next = upcoming(club, 1)[0];
    const goals = objectives(club);
    const offers = (career.offers || []).filter(offer => offer.clubId === club.id).length;
    let nextCard = '<div class="next-match muted">' + (career.complete ? 'Temporada encerrada.' : 'Sem jogo de liga marcado.') + '</div>';
    if (next) {
      const home = next.home === club.id, rival = career.clubs[home ? next.away : next.home];
      nextCard = '<div class="next-match"><div class="next-head">Próximo jogo · ' + (home ? 'Casa' : 'Fora') + '</div><div class="next-body">' + crest(rival, 'large') +
        '<div><b>' + esc(rival.name) + '</b><small>' + esc(compName(next)) + ' · ' + next.week + 'ª rodada</small></div></div></div>';
    }
    return '<aside class="club-panel" style="--club:' + (/^#[0-9a-f]{6}$/i.test(club.color) ? club.color : '#1c7f6c') + '">' +
      '<div class="club-id">' + crest(club, 'xl') + '<div><h2>' + esc(club.name) + '</h2><small>' + esc(coach.name) + '</small></div></div>' +
      '<div class="club-money"><span>' + money(club.budget) + '</span><button type="button" class="mail" data-action="show-offer" aria-label="Propostas">' + icon('mail', 18) + '<b>' + offers + '</b></button></div>' +
      '<div class="club-league">' + esc(league.name) + ' · ' + esc(career.definitions[club.country].name) + ' · <b>' + rank + 'º</b></div>' +
      '<div class="meters"><div><span>Confiança diretoria</span>' + bar(board) + '<b>' + board + '%</b></div><div><span>Confiança torcida</span>' + bar(fans) + '<b>' + fans + '%</b></div></div>' +
      '<details class="goals"><summary>Objetivos da temporada <b>' + goals.length + '</b></summary><ul>' +
      goals.map(goal => '<li class="' + (goal.done ? 'ok' : '') + '">' + esc(goal.text) + '</li>').join('') + '</ul></details>' + nextCard +
      btn(icon('lineup', 18) + ' Escalar time', 'view', 'lineup', 'lineup-cta') + playerCard(club) + '</aside>';
  }
  function playerCard(club) {
    const pick = selected && findPlayer(selected.club, selected.id);
    if (!pick) return '<div class="player-card empty-card"><small>Clique em um jogador para ver a ficha.</small></div>';
    const owner = career.clubs[selected.club], a = attrs(pick);
    const own = owner.id === club.id, human = isHuman(owner.id);
    const shown = pick.position === 'GOL' ? ['gol', 'vel', 'tec', 'pas'] : V2.attributeKeys.filter(k => k !== 'gol');
    return '<div class="player-card"><div class="pc-head"><span class="pos-tag pos-' + pick.position + '">' + posCode(pick) + '</span><b>' + esc(pick.name) + '</b></div>' +
      '<small>' + esc(V2.detailed[a.pos] || posName[pick.position]) + ' · ' + sideLabel[a.side] + ' · ' + pick.age + ' anos' + (own ? '' : ' · ' + esc(owner.name)) + '</small>' +
      '<div class="pc-grid"><span>Força</span><b>' + pick.skill + '</b><span>Valor</span><b>' + short(V2.playerPrice(pick)) + '</b><span>Salário</span><b>' + short(pick.salary) + '</b><span>Gols</span><b>' + pick.goals + '</b></div>' +
      '<div class="pc-attrs">' + shown.map(k => '<div><span>' + V2.attributeNames[k] + '</span>' + bar(a[k], 99) + '<b>' + a[k] + '</b></div>').join('') + '</div>' +
      '<small class="traits">' + esc(a.traits.join(' / ')) + '</small><div class="actions">' +
      (own ? btn('Vender', 'sell', pick.id, 'small', career.complete) : human ? '' : btn('Fazer oferta', 'offer', owner.id + '|' + pick.id, 'small primary', career.complete)) +
      btn('Ficha', 'player-modal', owner.id + '|' + pick.id, 'small') + '</div></div>';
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
      const score = played ? (home ? match.hg + '–' + match.ag : match.ag + '–' + match.hg) : 'R' + match.week;
      return '<li>' + (played ? '<span class="res res-' + outcome(match, club.id) + '">' + outcome(match, club.id) + '</span>' : '<span class="venue">' + (home ? 'C' : 'F') + '</span>') +
        crest(rival, 'tiny') + '<span class="rival">' + esc(rival.name) + '</span><b>' + score + '</b></li>';
    };
    return '<aside class="info-panel"><section><h3>Forma recente</h3><div class="form-row">' +
      (form.length ? form.map(item => '<span class="res res-' + item + '">' + item + '</span>').join('') : '<small class="muted">Sem jogos ainda.</small>') + '</div></section>' +
      '<section><h3>Últimos jogos</h3><ul class="fixture-list">' + (last.length ? last.map(match => fixtureLine(match, true)).join('') : '<li class="muted">—</li>') + '</ul></section>' +
      '<section><h3>Próximos jogos</h3><ul class="fixture-list">' + (next.length ? next.map(match => fixtureLine(match, false)).join('') : '<li class="muted">—</li>') + '</ul></section>' +
      '<section><h3>Destaques do time</h3><dl class="highlights"><dt>Artilheiro</dt><dd>' + (scorer?.goals ? esc(scorer.name) + ' (' + scorer.goals + ')' : '—') +
      '</dd><dt>Mais valioso</dt><dd>' + esc(valuable?.name || '—') + '</dd><dt>Melhor força</dt><dd>' + esc(best?.name || '—') + (best ? ' (' + best.skill + ')' : '') + '</dd></dl></section>' +
      (career.coaches.length > 1 ? '<section><h3>Treinadores</h3><ul class="coach-list">' + career.coaches.map((entry, index) =>
        '<li class="' + (index === career.activeCoach && !career.complete ? 'now' : '') + '"><b>' + esc(entry.name) + '</b><small>' + esc(career.clubs[entry.clubId].name) + ' · ' +
        (career.complete ? 'encerrado' : career.ready.includes(entry.clubId) ? 'pronto' : index === career.activeCoach ? 'na vez' : 'aguarda') + '</small></li>').join('') + '</ul></section>' : '') +
      (career.news?.length ? '<section><h3>Notícias</h3><ul class="news">' + career.news.slice(0, 4).map(item => '<li><small>R' + item.week + '</small> ' + esc(item.text) + '</li>').join('') + '</ul></section>' : '') +
      '</aside>';
  }

  /* ---------- carreira: tabela de jogadores ---------- */
  const columns = [
    ['pos', 'P'], ['name', 'Nome'], ['side', 'L'], ['gol', 'Gol'], ['def', 'Des'], ['arm', 'Arm'], ['fin', 'Fin'], ['vel', 'Vel'], ['tec', 'Tec'], ['pas', 'Pas'],
    ['skill', 'F'], ['fitness', 'Energia'], ['salary', 'Salário'], ['value', 'Valor'], ['traits', 'Car.'], ['age', 'Idade'], ['goals', 'G']
  ];
  function sortValue(player, keyName) {
    if (keyName === 'pos') return posOrder.indexOf(posCode(player)) * 1000 - player.skill;
    if (keyName === 'name') return player.name;
    if (keyName === 'value') return V2.playerPrice(player);
    if (keyName === 'side' || keyName === 'traits') return String(attrs(player)[keyName]);
    if (V2.attributeKeys.includes(keyName)) return attrs(player)[keyName];
    return player[keyName];
  }
  function playerTable(club, options = {}) {
    const lineup = options.own ? new Set(V2.lineUp(club).map(player => player.id)) : null;
    const top = stars(club);
    const players = [...club.players].sort((a, b) => {
      const x = sortValue(a, sortKey), y = sortValue(b, sortKey);
      const numericDesc = !['pos', 'name', 'side', 'traits'].includes(sortKey);
      const base = typeof x === 'string' ? x.localeCompare(y, 'pt-BR') : x - y;
      return (numericDesc ? -base : base) * sortDir;
    });
    const head = columns.map(([id, label]) => '<th scope="col" class="' + (['name', 'traits'].includes(id) ? '' : 'num') + '"><button type="button" class="sort' +
      (sortKey === id ? ' on' : '') + '" data-action="sort" data-value="' + id + '">' + label + (sortKey === id ? (sortDir === 1 ? ' ▾' : ' ▴') : '') + '</button></th>').join('') +
      (options.own ? '<th scope="col">Situação</th>' : '');
    const body = players.map(player => {
      const a = attrs(player);
      const pick = selected?.club === club.id && selected?.id === player.id;
      return '<tr class="pos-' + player.position + (pick ? ' picked' : '') + '" data-action="pick" data-value="' + esc(club.id + '|' + player.id) + '" tabindex="0">' +
        '<td class="num"><span class="pos-tag pos-' + player.position + '">' + posCode(player) + '</span></td>' +
        '<td class="name">' + (player.skill >= top ? '<span class="star" title="Destaque do elenco">★</span>' : '<span class="star off"></span>') + esc(player.name) + '</td>' +
        '<td class="num">' + a.side + '</td>' + V2.attributeKeys.map(k => '<td class="num attr' + (a[k] >= 70 ? ' hi' : a[k] < 25 ? ' lo' : '') + '">' + a[k] + '</td>').join('') +
        '<td class="num"><b>' + player.skill + '</b></td><td class="num energy">' + bar(player.fitness) + '<small>' + player.fitness + '%</small></td>' +
        '<td class="num">' + short(player.salary) + '</td><td class="num">' + short(V2.playerPrice(player)) + '</td><td class="traits-cell">' + esc(a.traits.map(t => t.slice(0, 3)).join('/')) + '</td>' +
        '<td class="num">' + player.age + '</td><td class="num">' + player.goals + '</td>' +
        (options.own ? '<td>' + (statusOf(player) ? '<span class="chip out">' + statusOf(player).text + '</span>' : lineup.has(player.id) ? '<span class="chip on">Titular</span>' : '<span class="chip">Reserva</span>') +
          (player.yellows ? ' <span class="card-mark" title="Cartões amarelos acumulados">' + player.yellows + '</span>' : '') + '</td>' : '') + '</tr>';
    }).join('');
    return '<div class="table-wrap squad-wrap"><table class="squad-table"><thead><tr>' + head + '</tr></thead><tbody>' + body + '</tbody></table></div>';
  }

  /* ---------- carreira: telas ---------- */
  function squad(club) {
    const lineup = V2.lineUp(club);
    const avg = Math.round(club.players.reduce((sum, player) => sum + player.fitness, 0) / club.players.length);
    return '<div class="board-head"><h1>Elenco</h1><div class="head-facts"><span>' + count(club.players.length, 'jogador', 'jogadores') + '</span><span>Força média dos titulares <b>' +
      Math.round(lineup.reduce((sum, player) => sum + player.skill, 0) / Math.max(1, lineup.length)) + '</b></span><span>Energia média <b>' + avg + '%</b></span><span>Valor do elenco <b>' +
      short(squadValue(club)) + '</b></span></div></div>' + playerTable(club, { own: true });
  }
  function lineupView(club) {
    const lineup = V2.lineUp(club);
    const ids = new Set(lineup.map(player => player.id));
    const shape = V2.slots(club.tactic.formation);
    const pickPlayer = swapPick && club.players.find(player => player.id === swapPick);
    const spots = lineup.map((player, i) => {
      const slot = shape[i];
      const off = posCode(player) !== slot.position;
      return '<button type="button" class="spot' + (swapPick === player.id ? ' active' : '') + (off ? ' off-pos' : '') + '" style="top:' + (4 + slot.y * .88) + '%;left:' + slot.x + '%" data-action="swap" data-value="' + esc(player.id) + '"' +
        (off ? ' title="Fora da posição de origem (' + esc(posCode(player)) + ')"' : '') + '>' +
        shirt(club, String(player.skill)) + '<span class="spot-name">' + esc(player.name) + '</span><small>' + slot.position + (off ? ' ⚠' : '') + ' · E:' + player.fitness + '</small></button>';
    }).join('');
    const bench = club.players.filter(player => !ids.has(player.id)).sort((a, b) => posOrder.indexOf(posCode(a)) - posOrder.indexOf(posCode(b)) || b.skill - a.skill);
    const next = upcoming(club, 1)[0];
    const rival = next && career.clubs[next.home === club.id ? next.away : next.home];
    return '<div class="board-head"><h1>Escalação</h1><p class="muted">' + (pickPlayer ? 'Agora escolha um reserva para entrar no lugar de <b>' + esc(pickPlayer.name) + '</b>. Fora da posição de origem (⚠) ele rende menos.' :
      'Clique em um titular no campo e depois em um reserva para trocar. Lesionados e suspensos não podem ser escalados.') + '</p></div>' +
      '<div class="lineup-grid"><div class="pitch-wrap"><div class="pitch"><span class="box top"></span><span class="box bottom"></span><span class="half"></span><span class="circle"></span>' + spots + '</div></div>' +
      '<div class="lineup-side"><section class="bench"><h3>Reservas</h3><div class="bench-grid">' + bench.map(player => {
        const status = statusOf(player);
        return '<button type="button" class="bench-player' + (pickPlayer && !status ? ' eligible' : '') + (status ? ' unavailable' : '') + '" data-action="swap" data-value="' + esc(player.id) + '"' +
          (status ? ' disabled title="' + esc(status.text) + '"' : '') + '>' + shirt(club, String(player.skill)) + '<span>' + esc(player.name) + '</span><small>' +
          posCode(player) + ' · ' + (status ? status.text : 'E:' + player.fitness) + '</small></button>';
      }).join('') + '</div></section>' +
      '<section class="tactic-box"><div class="tactic-fields">' +
      '<label class="field">Formação<select data-input="tactic" data-name="formation">' + Object.keys(V2.formations).map(value => option(value, value, club.tactic.formation)).join('') + '</select></label>' +
      '<label class="field">Mentalidade<select data-input="tactic" data-name="mentality">' + Object.entries(V2.mentalities).map(([value, label]) => option(value, label, club.tactic.mentality)).join('') + '</select></label>' +
      '<label class="field">Estilo de jogo<select data-input="tactic" data-name="style">' + Object.entries(V2.playStyles).map(([value, label]) => option(value, label, club.tactic.style)).join('') + '</select></label>' +
      '<label class="field">Marcação<select data-input="tactic" data-name="intensity">' + Object.entries(intensityLabel).map(([value, label]) => option(value, label, club.tactic.intensity)).join('') + '</select></label></div>' +
      '<div class="opponent">' + (rival ? crest(rival, 'large') + '<div><small>Adversário · ' + (next.home === club.id ? 'em casa' : 'fora') + '</small><b>' + esc(rival.name) + '</b><small>' + esc(compName(next)) + '</small></div>' :
        '<small class="muted">Sem adversário definido.</small>') + '</div>' +
      '<div class="actions spaced">' + btn('Seleção automática', 'auto-lineup', '', '') + btn(icon('play', 16) + ' Jogar »', career.complete ? 'next-season' : 'advance', '', 'primary') + '</div></section></div></div>';
  }
  function agenda(club) {
    const played = clubResults(club).map(match => ({ match, played: true }));
    const future = career.complete ? [] : career.fixtures.filter(fixture => fixture.week >= career.week && (fixture.home === club.id || fixture.away === club.id)).map(match => ({ match, played: false }));
    const rows = [...played, ...future].map(({ match, played: done }) => {
      const home = match.home === club.id, rival = career.clubs[home ? match.away : match.home];
      const result = done ? outcome(match, club.id) : '';
      return row([match.week, esc(compName(match)), home ? 'Casa' : 'Fora', '<span class="club-label">' + crest(rival, 'tiny') + esc(rival.name) + '</span>',
        done ? '<b>' + match.hg + ' – ' + match.ag + '</b>' + (match.penaltyWinner ? ' <small>(pên.)</small>' : '') : '<span class="muted">a jogar</span>',
        done ? '<span class="res res-' + result + '">' + result + '</span>' : ''], !done && match.week === career.week);
    });
    return '<div class="board-head"><h1>Agenda</h1><p class="muted">Temporada ' + career.year + ' · jogos de liga e copa do ' + esc(club.name) + '</p></div>' +
      (rows.length ? tableMarkup(['Rodada', 'Competição', 'Local', 'Adversário', 'Placar', ''], rows, 'grid-table') : '<p class="empty">Nenhuma partida.</p>');
  }
  function tables(club) {
    const own = club.country + '-' + club.division;
    const league = career.leagues[currentCompetition] || career.leagues[own];
    const all = Object.values(career.leagues).sort((a, b) =>
      career.definitions[a.country].name.localeCompare(career.definitions[b.country].name, 'pt-BR') || a.division - b.division);
    const rows = V2.sortTable(league.table, career.clubs);
    const lower = career.leagues[league.country + '-' + (league.division + 1)];
    const upper = career.leagues[league.country + '-' + (league.division - 1)];
    const down = lower ? Math.min(league.relegated, Math.floor(rows.length / 2)) : 0;
    const up = upper ? Math.min(upper.relegated, Math.floor(rows.length / 2)) : 0;
    const zone = i => i < up ? 'zone-up' : league.division === 1 && i < 2 && career.countries.length > 1 ? 'zone-int' : i >= rows.length - down ? 'zone-down' : '';
    const ids = new Set(Object.keys(league.table));
    const scorers = Object.values(career.clubs).filter(entry => ids.has(entry.id)).flatMap(entry => entry.players.filter(player => player.goals > 0).map(player => ({ player, club: entry })))
      .sort((a, b) => b.player.goals - a.player.goals).slice(0, 10);
    return '<div class="board-head"><h1>Tabelas</h1><label class="field inline">Competição<select data-input="competition">' + all.map(item =>
      option(item.id, career.definitions[item.country].name + ' · ' + item.name, league.id)).join('') + '</select></label></div>' +
      '<div class="tables-grid"><section class="panel"><div class="table-wrap"><table class="grid-table standings"><thead><tr><th class="num">#</th><th>Clube</th><th class="num">Pts</th><th class="num">J</th><th class="num">V</th><th class="num">E</th><th class="num">D</th><th class="num">GP</th><th class="num">GC</th><th class="num">SG</th><th>Últimos</th></tr></thead><tbody>' +
      rows.map((entry, i) => {
        const entryClub = career.clubs[entry.id];
        const form = clubResults(entryClub).filter(result => !result.cup).slice(-5).map(result => '<i class="dot res-' + outcome(result, entry.id) + '"></i>').join('');
        return '<tr class="' + zone(i) + (entry.id === club.id ? ' is-active' : '') + '"><td class="num">' + (i + 1) + '</td><td><span class="club-label">' + crest(entryClub, 'tiny') +
          '<button type="button" class="link" data-action="browse" data-value="' + esc(entry.id) + '">' + esc(entryClub.name) + '</button></span></td><td class="num"><b>' + entry.points + '</b></td><td class="num">' + entry.games +
          '</td><td class="num">' + entry.wins + '</td><td class="num">' + entry.draws + '</td><td class="num">' + entry.losses + '</td><td class="num">' + entry.gf + '</td><td class="num">' + entry.ga +
          '</td><td class="num">' + (entry.gf - entry.ga) + '</td><td><span class="dots">' + form + '</span></td></tr>';
      }).join('') + '</tbody></table></div><div class="legend">' + (up ? '<span class="zone-up">Acesso</span>' : '') +
      (league.division === 1 && career.countries.length > 1 ? '<span class="zone-int">Copa internacional</span>' : '') + (down ? '<span class="zone-down">Rebaixamento</span>' : '') + '</div></section>' +
      '<div class="stack"><section class="panel"><h3>Artilharia</h3>' + (scorers.length ? '<ol class="scorers">' + scorers.map(({ player, club: owner }) =>
        '<li>' + crest(owner, 'tiny') + '<span>' + esc(player.name) + '</span><b>' + player.goals + '</b></li>').join('') + '</ol>' : '<p class="muted">Nenhum gol ainda.</p>') + '</section>' +
      '<section class="panel"><h3>Copas</h3>' + Object.values(career.cups).map(cup => '<div class="cup-row"><span>' + esc(cup.name) + '</span><small>' +
        (cup.champion ? '🏆 ' + esc(career.clubs[cup.champion].name) : (cup.teams.includes(club.id) ? 'Seu time segue vivo · ' : '') + count(cup.teams.length, 'clube', 'clubes')) +
        '</small></div>').join('') + '</section></div></div>';
  }
  function teams(club) {
    const target = career.clubs[browseClub] || career.clubs[Object.keys(career.clubs).find(id => id !== club.id)] || club;
    const tree = [...career.countries].sort((a, b) => career.definitions[a].name.localeCompare(career.definitions[b].name, 'pt-BR')).map(code =>
      '<details' + (target.country === code ? ' open' : '') + '><summary>' + esc(career.definitions[code].name) + '</summary>' +
      career.definitions[code].divisions.map(division => {
        const members = Object.values(career.clubs).filter(entry => entry.country === code && entry.division === division.number).sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
        if (!members.length) return '';
        return '<details' + (target.country === code && target.division === division.number ? ' open' : '') + '><summary>' + esc(division.name) + '</summary><ul>' + members.map(entry =>
          '<li><button type="button" class="tree-club' + (entry.id === target.id ? ' on' : '') + '" data-action="browse" data-value="' + esc(entry.id) + '">' + crest(entry, 'tiny') + esc(entry.name) + '</button></li>').join('') + '</ul></details>';
      }).join('') + '</details>').join('');
    const coach = career.coaches.find(entry => entry.clubId === target.id);
    const { rank } = standing(target);
    const recent = career.marketLedger.filter(entry => entry.from === target.id || entry.to === target.id).slice(0, 6);
    return '<div class="teams-grid"><nav class="tree" aria-label="Países e clubes">' + tree + '</nav><div class="team-main"><header class="team-head" style="--club:' + target.color + '">' + crest(target, 'xl') +
      '<div><h1>' + esc(target.name) + '</h1><small>' + esc(coach ? coach.name : 'Treinador da CPU') + ' · ' + esc(career.definitions[target.country].name) + ' · ' + esc(leagueOf(target).name) + ' · ' + rank + 'º</small>' +
      '<small>Valor do elenco <b>' + short(squadValue(target)) + '</b> · Saldo ' + short(target.budget) + (target.stadium ? ' · ' + esc(target.stadium) : '') + '</small></div>' +
      (target.id === club.id ? '<span class="chip on">Seu clube</span>' : coach ? '<span class="chip">Outro treinador</span>' : '') + '</header>' +
      playerTable(target, { own: target.id === club.id }) +
      (recent.length ? '<section class="panel"><h3>Últimas transferências</h3>' + recent.map(entry => '<div class="ledger-line"><span>' + esc(entry.name) + '</span><small>' +
        esc(career.clubs[entry.from]?.name || '') + ' → ' + esc(career.clubs[entry.to]?.name || '') + '</small><b>' + short(entry.price) + '</b></div>').join('') + '</section>' : '') +
      '<p class="hint">Selecione um jogador para ver a ficha no painel da esquerda e fazer uma oferta.</p></div></div>';
  }
  function training(club) {
    const used = club.lastTrainingWeek === career.week;
    const avg = Math.round(club.players.reduce((sum, player) => sum + player.fitness, 0) / club.players.length);
    const tired = club.players.filter(player => player.fitness < 75).length;
    return '<div class="board-head"><h1>Treino</h1><p class="muted">Um treino por rodada. ' + (used ? 'O treino desta rodada já foi feito.' : 'Escolha o foco desta semana.') + '</p></div>' +
      '<div class="head-facts"><span>Energia média <b>' + avg + '%</b></span><span>Jogadores cansados <b>' + tired + '</b></span></div>' +
      '<div class="train-grid">' + Object.entries(trainingInfo).map(([focus, text]) => '<section class="panel train-card"><h3>' + focus + '</h3><p class="muted">' + text + '</p>' +
        btn('Treinar ' + focus.toLowerCase(), 'train', focus, 'primary', used || career.complete) + '</section>').join('') + '</div>';
  }
  function finances(club) {
    const wages = club.players.reduce((sum, player) => sum + player.salary, 0);
    return '<div class="board-head"><h1>Finanças</h1></div><div class="tiles"><div class="tile"><span>Saldo</span><b class="' + (club.budget < 0 ? 'negative' : '') + '">' + money(club.budget) +
      '</b></div><div class="tile"><span>Folha por rodada</span><b>' + money(wages) + '</b></div><div class="tile"><span>Valor do elenco</span><b>' + money(squadValue(club)) + '</b></div></div>' +
      '<section class="panel"><h3>Movimentações</h3>' + (club.finances.length ? tableMarkup(['Rodada', 'Descrição', 'Valor'], club.finances.map(entry =>
        row([entry.week, esc(entry.label), '<span class="' + (entry.amount < 0 ? 'negative' : 'positive') + '">' + money(entry.amount) + '</span>']))) :
        '<p class="muted">Nenhuma movimentação registrada.</p>') + '</section>';
  }
  function history(club) {
    const ledger = career.marketLedger.filter(entry => ledgerFilter === 'all' || entry.from === club.id || entry.to === club.id);
    return '<div class="board-head"><h1>História</h1></div><div class="tables-grid"><div class="stack">' +
      (career.history.length ? career.history.map(entry => '<section class="panel"><h3>Campeões · ' + entry.year + '</h3>' +
        tableMarkup(['Competição', 'Clube'], entry.champions.map(champion => row([esc(champion.competition), '<b>' + esc(champion.club) + '</b>'])), 'grid-table') + '</section>').join('') :
        '<section class="panel"><h3>Títulos por temporada</h3><p class="muted">Os campeões ficam registrados quando a temporada fecha.</p></section>') +
      '</div><section class="panel"><div class="group-head"><h3>Últimas transferências</h3><select data-input="ledger" aria-label="Filtro">' + option('mine', 'Meu clube', ledgerFilter) + option('all', 'Todas', ledgerFilter) + '</select></div>' +
      (ledger.length ? tableMarkup(['Rod.', 'Jogador', 'Origem', 'Destino', 'Valor'], ledger.slice(0, 40).map(entry => row([entry.week, esc(entry.name),
        esc(career.clubs[entry.from]?.name || ''), esc(career.clubs[entry.to]?.name || ''), short(entry.price)], entry.from === club.id || entry.to === club.id)), 'grid-table') :
        '<p class="muted">Nenhuma transferência registrada.</p>') + '</section></div>';
  }

  /* ---------- janelas ---------- */
  function modalMarkup(club) {
    if (!modal) return '';
    let title = '', body = '';
    if (modal.type === 'options') {
      title = 'Opções';
      body = '<div class="menu-list">' + btn('Exportar backup desta carreira', 'backup', saveId, 'big') + btn('Carregar outro jogo', 'route', 'saves', 'big') +
        btn('Voltar ao menu principal', 'route', 'home', 'big') + '</div><p class="hint">O jogo salva automaticamente depois de cada ação.</p>';
    } else if (modal.type === 'player') {
      const player = findPlayer(modal.club, modal.id);
      if (!player) { modal = null; return ''; }
      const a = attrs(player), owner = career.clubs[modal.club];
      title = player.name;
      const groups = [['Técnicos', V2.motor.TECHNICAL], ['Físicos', V2.motor.PHYSICAL], ['Mentais', V2.motor.MENTAL], ['Goleiro', V2.motor.GOALKEEPING]];
      const full = '<div class="sheet-full">' + groups.map(([label, keys]) => '<section><h4>' + label + '</h4>' + keys.map(key =>
        '<div><span>' + esc(V2.motor.ATTRIBUTE_LABELS[key]) + '</span><b class="' + (a.all[key] >= 70 ? 'hi' : a.all[key] < 30 ? 'lo' : '') + '">' + Math.round(a.all[key]) + '</b></div>').join('') + '</section>').join('') + '</div>';
      body = '<div class="sheet"><div class="sheet-id">' + shirt(owner, String(player.skill)) + '<div><b>' + esc(V2.detailed[a.pos] || posName[player.position]) + '</b><small>' + esc(owner.name) + '</small><small>' + player.age +
        ' anos · Lado ' + sideLabel[a.side].toLowerCase() + '</small><small>' + esc(a.traits.join(' / ')) + '</small></div></div><div class="sheet-attrs">' +
        V2.attributeKeys.map(k => '<div><span>' + V2.attributeNames[k] + '</span>' + bar(a[k], 99) + '<b>' + a[k] + '</b></div>').join('') +
        '</div><ul class="facts"><li><span>Força</span><b>' + player.skill + '</b></li><li><span>Potencial</span><b>' + '★'.repeat(Math.max(1, Math.round((player.potential || 3) / 2))) + '</b></li><li><span>Energia</span><b>' + player.fitness +
        '%</b></li><li><span>Jogos · nota média</span><b>' + (player.apps || 0) + ' · ' + avgRating(player) + '</b></li><li><span>Gols · assistências</span><b>' + player.goals + ' · ' + (player.assists || 0) +
        '</b></li><li><span>Situação</span><b>' + (statusOf(player)?.text || (player.yellows ? player.yellows + ' amarelo(s)' : 'Disponível')) + '</b></li><li><span>Salário</span><b>' + money(player.salary) + '</b></li><li><span>Valor de mercado</span><b>' + money(V2.playerPrice(player)) + '</b></li></ul>' + full + '</div>';
    } else if (modal.type === 'buy') {
      const player = findPlayer(modal.from, modal.id);
      if (!player) { modal = null; return ''; }
      const owner = career.clubs[modal.from];
      title = 'Fazer oferta';
      body = '<div class="offer"><div class="offer-player"><span class="pos-tag pos-' + player.position + '">' + posCode(player) + '</span><b>' + esc(player.name) + '</b><small>' + esc(owner.name) +
        ' · Força ' + player.skill + ' · ' + player.age + ' anos</small></div><ul class="facts"><li><span>Valor de mercado</span><b>' + money(V2.playerPrice(player)) + '</b></li><li><span>Seu saldo</span><b>' + money(club.budget) +
        '</b></li></ul><label class="field">Sua oferta (R$)<input type="number" min="0" step="10000" data-input="bid" value="' + (modal.bid || V2.playerPrice(player)) + '"></label>' +
        (modal.message ? '<p class="notice">' + esc(modal.message) + '</p>' : '') + '<div class="actions spaced">' + btn('Enviar oferta', 'bid', '', 'primary') + btn('Cancelar', 'close-modal') + '</div></div>';
    } else if (modal.type === 'incoming') {
      const offer = (career.offers || []).find(entry => entry.id === modal.id);
      const player = offer && findPlayer(offer.clubId, offer.playerId);
      if (!player || !career.clubs[offer.buyer]) { modal = null; return ''; }
      const a = attrs(player);
      title = 'Oferta de compra';
      body = '<div class="offer incoming"><p class="offer-line">' + crest(career.clubs[offer.buyer], 'tiny') + '<b>' + esc(career.clubs[offer.buyer].name) + '</b> oferece <b class="positive">' + money(offer.price) + '</b></p>' +
        '<div class="offer-player"><span class="pos-tag pos-' + player.position + '">' + posCode(player) + '</span><b>' + esc(player.name) + '</b><small>' +
        V2.attributeKeys.filter(k => k !== 'gol' || player.position === 'GOL').map(k => k[0].toUpperCase() + k.slice(1) + ': ' + a[k]).join(' · ') + '</small></div>' +
        '<ul class="facts"><li><span>Idade</span><b>' + player.age + '</b></li><li><span>Gols</span><b>' + player.goals + '</b></li><li><span>Valor de mercado</span><b>' + money(V2.playerPrice(player)) +
        '</b></li><li><span>Salário</span><b>' + money(player.salary) + '</b></li></ul>' + (offer.countered ? '<p class="notice">Esta já é a proposta final do clube.</p>' : '') +
        '<div class="actions spaced">' + btn('Vender', 'accept-offer', offer.id, 'primary') + btn('Recusar proposta', 'reject-offer', offer.id) +
        (offer.countered ? '' : btn('Contraproposta (+20%)', 'counter-offer', offer.id)) + '</div></div>';
    }
    return '<div class="modal-back" data-action="close-modal"><div class="modal" role="dialog" aria-modal="true" aria-label="' + esc(title) + '"><header><h2>' + esc(title) + '</h2>' +
      '<button type="button" class="icon-only" data-action="close-modal" aria-label="Fechar">' + icon('close', 18) + '</button></header>' + body + '</div></div>';
  }
  function liveMarkup() {
    if (!live) return '';
    const minute = Math.min(90, Math.floor(live.minute));
    const finished = live.minute >= 90;
    const shown = match => match.events.filter(event => event.minute <= minute);
    const lines = live.matches.map(match => {
      const goals = shown(match);
      const hg = goals.filter(event => event.team === match.home).length, ag = goals.filter(event => event.team === match.away).length;
      const mine = live.own.includes(match.home) || live.own.includes(match.away);
      const flash = goals.some(event => event.minute > minute - 3);
      return '<div class="live-row' + (mine ? ' mine' : '') + (flash && !finished ? ' flash' : '') + '"><span class="club-label">' + crest(career.clubs[match.home], 'tiny') + esc(career.clubs[match.home].name) +
        '</span><b class="live-score">' + hg + ' – ' + ag + '</b><span class="club-label away">' + esc(career.clubs[match.away].name) + crest(career.clubs[match.away], 'tiny') + '</span>' +
        (finished && match.penaltyWinner ? '<small class="pens">Pênaltis: ' + esc(career.clubs[match.penaltyWinner].name) + '</small>' : '') + '</div>';
    });
    const ownMatches = live.matches.filter(match => live.own.includes(match.home) || live.own.includes(match.away));
    const momentIcon = { yellow: '🟨', red: '🟥', injury: '✚', sub: '⇄', penalty_miss: '✗', goal_disallowed: '🚩' };
    const momentText = moment => moment.type === 'sub' ? moment.name + ' entra' + (moment.other ? ' no lugar de ' + moment.other : '') :
      moment.type === 'injury' ? moment.name + ' se lesiona' : moment.type === 'penalty_miss' ? moment.name + ' perde o pênalti' :
      moment.type === 'goal_disallowed' ? 'Gol anulado de ' + moment.name : moment.name;
    const feed = ownMatches.flatMap(match => [
      ...shown(match).map(event => ({ minute: event.minute, html: '<b>' + (event.label || event.minute) + '′</b> ⚽ ' + esc(event.name) + (event.assist ? ' <small>(assist. ' + esc(event.assist) + ')</small>' : '') + ' <small>' + esc(career.clubs[event.team].name) + '</small>' })),
      ...(match.moments || []).filter(moment => moment.minute <= minute).map(moment => ({ minute: moment.minute, html: '<b>' + moment.label + '′</b> ' + momentIcon[moment.type] + ' ' + esc(momentText(moment)) + ' <small>' + esc(career.clubs[moment.team].name) + '</small>' }))
    ]).sort((a, b) => b.minute - a.minute);
    const statRows = [['Posse de bola', 'possession', '%'], ['Finalizações', 'shots', ''], ['No alvo', 'onTarget', ''], ['xG', 'xg', ''], ['Passes certos', 'passPct', '%'], ['Escanteios', 'corners', ''], ['Faltas', 'fouls', ''], ['Cartões', 'cards', '']];
    const statsBox = finished ? ownMatches.filter(match => match.stats).map(match => '<div class="live-stats"><h3>' + esc(career.clubs[match.home].name) + ' × ' + esc(career.clubs[match.away].name) + '</h3>' +
      statRows.map(([label, key, unit]) => {
        const value = side => key === 'cards' ? match.stats[side].yellows + '/' + match.stats[side].reds : match.stats[side][key] + unit;
        return '<div><b>' + value('home') + '</b><span>' + label + '</span><b>' + value('away') + '</b></div>';
      }).join('') + '</div>').join('') : '';
    return '<div class="live-back"><section class="live" aria-live="polite"><header><div><small>' + esc(live.title) + '</small><h2>Rodada ' + live.week + '</h2></div><span class="clock">' +
      (finished ? 'Fim de jogo' : minute + '′') + '</span></header><div class="live-progress"><i style="width:' + Math.round(minute / 90 * 100) + '%"></i></div>' +
      '<div class="live-body"><div class="live-list">' + lines.join('') + '</div><aside class="live-feed"><h3>Lances do seu jogo</h3>' + statsBox +
      (feed.length ? feed.map(item => '<p>' + item.html + '</p>').join('') : '<p class="muted">Nada de importante até agora.</p>') +
      '</aside></div><footer class="actions spaced">' + (finished ? btn('Continuar', 'live-close', '', 'primary') :
        [1, 2, 4].map(speed => btn(speed + 'x', 'live-speed', speed, live.speed === speed ? 'small primary' : 'small')).join('') + btn('Pular', 'live-skip', '', 'small')) + '</footer></section></div>';
  }
  function startLive(latest, humans) {
    const all = career.results.filter(result => result.week === latest.week);
    const leagues = new Set(humans.map(id => { const club = career.clubs[id]; return club.country + '-' + club.division; }));
    const matches = all.filter(result => leagues.has(result.comp) || humans.includes(result.home) || humans.includes(result.away))
      .sort((a, b) => Number(humans.includes(b.home) || humans.includes(b.away)) - Number(humans.includes(a.home) || humans.includes(a.away)));
    if (!matches.length) return;
    const first = career.clubs[humans[0]];
    live = { week: latest.week, title: leagueOf(first).name + ' · ' + career.definitions[first.country].name, matches, own: humans, minute: 0, speed: 1 };
    clearInterval(live.timer);
    live.timer = setInterval(() => {
      if (!live) return;
      live.minute = Math.min(90, live.minute + 0.5 * live.speed);
      paintLive();
      if (live.minute >= 90) clearInterval(live.timer);
    }, 60);
  }
  function paintLive() {
    const node = document.querySelector('#live');
    if (!node) return;
    // Só o placar, o relógio e os lances mudam a cada quadro. Os botões são redesenhados apenas quando
    // mudam (velocidade, fim de jogo): recriá-los a cada 60 ms engolia cliques em "Pular" e "2x".
    const controls = live ? (live.minute >= 90) + '|' + live.speed : '';
    const current = node.querySelector('.live');
    if (!current || node.dataset.controls !== controls) {
      node.innerHTML = liveMarkup();
      node.dataset.controls = controls;
      return;
    }
    const next = document.createElement('div');
    next.innerHTML = liveMarkup();
    for (const part of ['header', '.live-progress', '.live-body']) {
      const fresh = next.querySelector('.live > ' + part), old = current.querySelector(':scope > ' + part);
      if (fresh && old && fresh.innerHTML !== old.innerHTML) old.innerHTML = fresh.innerHTML;
    }
  }

  /* ---------- propostas ---------- */
  function generateOffers(week) {
    career.offers = [];
    if (career.complete) return;
    for (const coach of career.coaches) {
      const club = career.clubs[coach.clubId];
      const rng = V2.random(career.seed + '|oferta|' + career.year + '|' + week + '|' + club.id);
      if (rng() > .38) continue;
      const candidates = club.players.filter(player => player.position !== 'GOL' && club.players.filter(entry => entry.position === player.position).length > 3);
      if (!candidates.length || club.players.length <= 15) continue;
      const player = candidates.sort((a, b) => b.skill - a.skill)[Math.floor(rng() * Math.min(8, candidates.length))];
      const price = Math.round(V2.playerPrice(player) * (0.8 + rng() * 0.45) / 10000) * 10000;
      const buyers = Object.values(career.clubs).filter(entry => !isHuman(entry.id) && entry.budget >= price && entry.players.length < 35);
      if (!buyers.length) continue;
      const buyer = buyers[Math.floor(rng() * buyers.length)];
      career.offers.push({ id: club.id + '|' + week + '|' + player.id, clubId: club.id, buyer: buyer.id, playerId: player.id, price, countered: false });
    }
  }
  function maybeShowOffer() {
    if (modal || live || route !== 'career') return;
    const club = selectedClub();
    const offer = (career.offers || []).find(entry => entry.clubId === club.id && !entry.seen);
    if (offer) { offer.seen = true; modal = { type: 'incoming', id: offer.id }; }
  }

  /* ---------- montagem ---------- */
  function careerPage() {
    const club = selectedClub();
    const pages = { squad, lineup: lineupView, agenda, tables, teams, training, finances, history };
    return '<div class="game">' + toolbar(club) + '<div class="game-body">' + clubPanel(club) + '<main class="board">' + pages[view](club) + '</main>' + infoPanel(club) + '</div></div>' +
      modalMarkup(club) + '<div id="live">' + liveMarkup() + '</div>';
  }
  function render() {
    document.documentElement.dataset.theme = theme;
    if (route === 'career' && career) maybeShowOffer();
    const pages = { home, setup: creation, saves: saveList, packs: patches, career: careerPage };
    const focus = document.activeElement?.dataset?.input === 'bid' ? 'bid' : '';
    app.innerHTML = pages[route]();
    if (focus) document.querySelector('[data-input="bid"]')?.focus();
  }

  /* ---------- saves ---------- */
  function saveSummary(id, state) {
    return { id, updated: Date.now(), year: state.year, week: state.week, coaches: state.coaches.length,
      label: state.coaches.map(coach => state.clubs[coach.clubId].name).join(' / ') };
  }
  async function remember() {
    const summary = saveSummary(saveId, career);
    const updated = [summary, ...saves.filter(save => save.id !== saveId)];
    if (db) {
      await new Promise((resolve, reject) => {
        const tx = db.transaction('storage', 'readwrite');
        const store = tx.objectStore('storage');
        store.put(career, 'save:' + saveId);
        store.put(updated, 'saves');
        tx.oncomplete = resolve;
        tx.onerror = tx.onabort = () => reject(tx.error || Error('Falha ao salvar a carreira.'));
      });
    } else {
      await storage('set', 'save:' + saveId, career);
      await storage('set', 'saves', updated);
    }
    saves = updated;
  }
  function id() { return crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + '-' + Math.random().toString(36).slice(2); }
  function validSave(value) {
    return value?.schema === 1 && Number.isInteger(value.year) && Number.isInteger(value.week) &&
      Number.isInteger(value.lastWeek) && Array.isArray(value.coaches) && value.coaches.length >= 1 && value.coaches.length <= 4 &&
      Number.isInteger(value.activeCoach) && value.activeCoach >= 0 && value.activeCoach < value.coaches.length &&
      value.coaches.every(coach => typeof coach.name === 'string' && Object.hasOwn(value.clubs || {}, coach.clubId)) &&
      Object.values(value.clubs || {}).every(club => typeof club.name === 'string' && typeof club.budget === 'number' &&
        typeof club.id === 'string' && Array.isArray(club.players) && Array.isArray(club.finances) && Array.isArray(club.tactic?.starters)) &&
      Array.isArray(value.countries) && Array.isArray(value.fixtures) && Array.isArray(value.results) &&
      Array.isArray(value.ready) && Array.isArray(value.history) && Array.isArray(value.marketLedger) &&
      value.definitions && value.leagues && value.cups;
  }
  function enterCareer() {
    view = 'squad'; currentCompetition = ''; selected = null; browseClub = ''; swapPick = ''; modal = null; stopLive();
    navigate('career');
  }
  async function loadCareer(target) {
    const value = target === saveId && career ? career : await storage('get', 'save:' + target);
    if (!validSave(value)) throw Error('A carreira salva está ausente ou usa um formato incompatível.');
    career = V2.prepareState(value);
    saveId = target;
    enterCareer();
  }
  async function backup(target) {
    const value = target === saveId && career ? career : await storage('get', 'save:' + target);
    if (!validSave(value)) throw Error('A carreira não pôde ser exportada.');
    const url = URL.createObjectURL(new Blob([JSON.stringify(value)], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'BRASFC-V2-carreira-' + value.year + '-R' + value.week + '.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }
  async function importBackup(file) {
    if (!file || file.size > 100 * 1024 * 1024) throw Error('Escolha um backup de carreira de até 100 MB.');
    let value;
    try { value = JSON.parse(await file.text()); } catch { throw Error('O arquivo selecionado não é um backup JSON válido.'); }
    if (!validSave(value)) throw Error('O arquivo não é uma carreira do BRASFC V2.');
    career = V2.prepareState(value);
    saveId = id();
    await remember();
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
    if (live) clearInterval(live.timer);
    live = null;
  }

  /* ---------- ações ---------- */
  async function dispatch(action, value) {
    switch (action) {
      case 'route': modal = null; stopLive(); navigate(value); break;
      case 'menu': modal = null; navigate('home'); break;
      case 'view': view = value; swapPick = ''; render(); document.querySelector('.board')?.scrollTo(0, 0); break;
      case 'theme':
        theme = theme === 'dark' ? 'light' : 'dark';
        localStorage.setItem(key + 'theme', theme);
        render(); break;
      case 'new': startDraft(); break;
      case 'all-countries':
        draft.countries = value === '1' ? Object.keys(activeCatalog().leagues) : [];
        for (const coach of draft.coaches) {
          if (!draft.countries.includes(coach.country)) { coach.country = draft.countries[0] || ''; coach.clubId = ''; }
        }
        render(); break;
      case 'add-coach': draft.coaches.push({ name: '', country: draft.countries[0], clubId: '' }); render(); break;
      case 'remove-coach': draft.coaches.splice(Number(value), 1); render(); break;
      case 'start':
        checkDraftCoaches();
        career = V2.createCareer(activeCatalog(), draft.countries, draft.coaches);
        career.offers = [];
        saveId = id();
        await remember();
        enterCareer();
        announce('Bem-vindo! Confira o elenco e escale o time.');
        break;
      case 'sort':
        if (sortKey === value) sortDir = -sortDir; else { sortKey = value; sortDir = 1; }
        render(); break;
      case 'pick': {
        const [club, player] = value.split('|');
        selected = { club, id: player };
        render(); break;
      }
      case 'browse': browseClub = value; view = 'teams'; render(); break;
      case 'options': modal = { type: 'options' }; render(); break;
      case 'close-modal': modal = null; render(); break;
      case 'player-modal': {
        const [club, player] = value.split('|');
        modal = { type: 'player', club, id: player }; render(); break;
      }
      case 'show-offer': {
        const offer = (career.offers || []).find(entry => entry.clubId === selectedClub().id);
        if (!offer) { announce('Nenhuma proposta pendente.'); break; }
        modal = { type: 'incoming', id: offer.id }; render(); break;
      }
      case 'swap': {
        const club = selectedClub();
        const lineup = V2.lineUp(club);
        const starter = lineup.some(player => player.id === value);
        if (starter) { swapPick = swapPick === value ? '' : value; render(); break; }
        if (!swapPick) throw Error('Primeiro clique no titular que vai sair.');
        const out = club.players.find(player => player.id === swapPick), incoming = club.players.find(player => player.id === value);
        if (!out || !incoming) throw Error('Jogador não encontrado.');
        if (!V2.available(incoming)) throw Error(incoming.name + ' está ' + (incoming.injury ? 'lesionado' : 'suspenso') + '.');
        club.tactic.starters = lineup.map(player => player.id === out.id ? incoming.id : player.id);
        swapPick = '';
        await remember(); render(); announce(incoming.name + ' entra no lugar de ' + out.name + '.');
        break;
      }
      case 'auto-lineup': {
        const club = selectedClub();
        club.tactic.starters = [];
        swapPick = '';
        await remember(); render(); announce('Time escalado com os melhores disponíveis.');
        break;
      }
      case 'advance': {
        const before = career.coaches.map(coach => coach.clubId);
        const latest = V2.submitTurn(career);
        swapPick = '';
        if (latest) {
          generateOffers(latest.week);
          await remember();
          startLive(latest, before);
          render();
        } else {
          await remember();
          view = 'squad';
          selected = null;
          render();
          announce('Vez de ' + career.coaches[career.activeCoach].name + '.');
        }
        break;
      }
      case 'live-speed': if (live) { live.speed = Number(value); paintLive(); } return;
      case 'live-skip': if (live) { live.minute = 90; clearInterval(live.timer); paintLive(); } return;
      case 'live-close': stopLive(); render(); if (career.complete) announce('Temporada encerrada! Veja as tabelas e comece a próxima.'); break;
      case 'next-season':
        V2.nextSeason(career); career.offers = []; currentCompetition = ''; await remember(); render(); announce('Temporada ' + career.year + ' iniciada.'); break;
      case 'train': {
        const message = V2.train(career, selectedClub().id, value);
        await remember(); render(); announce(message);
        break;
      }
      case 'offer': {
        const [from, player] = value.split('|');
        modal = { type: 'buy', from, id: player }; render(); break;
      }
      case 'bid': {
        const club = selectedClub();
        const player = findPlayer(modal.from, modal.id);
        const amount = Math.round(Number(document.querySelector('[data-input="bid"]')?.value || 0));
        if (!player) throw Error('O jogador já saiu desse clube.');
        modal.bid = amount;
        const asking = V2.playerPrice(player);
        if (!(amount > 0)) throw Error('Informe um valor.');
        if (amount > club.budget) { modal.message = 'Saldo insuficiente para essa oferta.'; render(); break; }
        const rng = V2.random(career.seed + '|lance|' + career.week + '|' + player.id + '|' + amount);
        const chance = amount >= asking ? 1 : amount < asking * .8 ? 0 : (amount / asking - .8) / .2;
        if (rng() >= chance) {
          modal.message = career.clubs[modal.from].name + ' recusou. ' + (amount < asking * .8 ? 'Pedem pelo menos ' + money(Math.round(asking * .9 / 10000) * 10000) + '.' : 'Tente subir um pouco a oferta.');
          render(); break;
        }
        const deal = V2.transfer(career, modal.from, club.id, player.id, false, amount);
        modal = null;
        selected = { club: club.id, id: player.id };
        await remember(); render(); announce(deal.player.name + ' contratado por ' + money(deal.price) + '.');
        break;
      }
      case 'sell': {
        const club = selectedClub(), player = club.players.find(entry => entry.id === value);
        if (!player) throw Error('O jogador já saiu do elenco.');
        const price = Math.round(V2.playerPrice(player) * .8 / 10000) * 10000;
        const buyers = Object.values(career.clubs).filter(entry => entry.id !== club.id && entry.budget >= price &&
          entry.players.length < 35 && !isHuman(entry.id));
        const buyer = buyers.find(entry => entry.country === club.country) || buyers[0];
        if (!buyer) throw Error('Nenhum clube fez uma oferta viável.');
        const offer = { id: club.id + '|venda|' + player.id, clubId: club.id, buyer: buyer.id, playerId: player.id, price, countered: false, seen: true };
        career.offers = [...(career.offers || []).filter(entry => entry.id !== offer.id), offer];
        modal = { type: 'incoming', id: offer.id }; render(); break;
      }
      case 'accept-offer': {
        const offer = career.offers.find(entry => entry.id === value);
        const deal = V2.transfer(career, offer.clubId, offer.buyer, offer.playerId, true, offer.price);
        career.offers = career.offers.filter(entry => entry.playerId !== offer.playerId);
        modal = null; selected = null;
        await remember(); render(); announce(deal.player.name + ' vendido para ' + deal.destination.name + ' por ' + money(deal.price) + '.');
        break;
      }
      case 'reject-offer':
        career.offers = career.offers.filter(entry => entry.id !== value);
        modal = null; await remember(); render(); announce('Proposta recusada.'); break;
      case 'counter-offer': {
        const offer = career.offers.find(entry => entry.id === value);
        const rng = V2.random(career.seed + '|contra|' + offer.id);
        const raised = Math.round(offer.price * 1.2 / 10000) * 10000;
        if (rng() < .55 && career.clubs[offer.buyer].budget >= raised) {
          offer.price = raised; offer.countered = true;
          announce(career.clubs[offer.buyer].name + ' aceitou pagar ' + money(raised) + '. Confirme a venda.');
        } else {
          career.offers = career.offers.filter(entry => entry.id !== offer.id);
          modal = null;
          announce(career.clubs[offer.buyer].name + ' desistiu da negociação.');
        }
        await remember(); render(); break;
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
        if (!entry || !confirm('Excluir a carreira de ' + entry.label + '?')) return;
        const updated = saves.filter(save => save.id !== value);
        if (db) {
          await new Promise((resolve, reject) => {
            const tx = db.transaction('storage', 'readwrite');
            const store = tx.objectStore('storage');
            store.delete('save:' + value); store.put(updated, 'saves');
            tx.oncomplete = resolve;
            tx.onerror = tx.onabort = () => reject(tx.error || Error('Falha ao excluir a carreira.'));
          });
        } else {
          await storage('set', 'saves', updated); await storage('delete', 'save:' + value);
        }
        saves = updated;
        if (saveId === value) { saveId = null; career = null; }
        render(); announce('Carreira excluída.');
        break;
      }
    }
  }
  const instant = ['route', 'view', 'add-coach', 'remove-coach', 'choose-backup', 'choose-pack', 'sort', 'pick', 'browse', 'options', 'close-modal',
    'player-modal', 'theme', 'live-speed', 'live-skip', 'menu', 'all-countries', 'offer', 'show-offer'];
  async function handle(target) {
    if (!target || pending) return;
    const action = target.dataset.action;
    if (action === 'route' && importing) { navigate(target.dataset.value); return; }
    pending = !instant.includes(action);
    if (pending && target.tagName === 'BUTTON') target.disabled = true;
    try { await dispatch(action, target.dataset.value); }
    catch (error) { fail(error); }
    finally {
      pending = false;
      if (target.isConnected && target.tagName === 'BUTTON') target.disabled = false;
    }
  }
  app.addEventListener('click', event => {
    const target = event.target.closest('[data-action]');
    if (target?.classList.contains('modal-back') && event.target !== target) return;
    handle(target);
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && (modal || live?.minute >= 90)) { if (modal) { modal = null; render(); } else { stopLive(); render(); } return; }
    if ((event.key === 'Enter' || event.key === ' ') && event.target.matches('tr[data-action]')) { event.preventDefault(); handle(event.target); }
  });
  app.addEventListener('input', event => {
    if (event.target.dataset.input === 'coach-name') draft.coaches[Number(event.target.dataset.index)].name = event.target.value;
  });
  app.addEventListener('change', async event => {
    const field = event.target, value = field.value, index = Number(field.dataset.index);
    if (pending) return;
    try {
      switch (field.dataset.input) {
        case 'country':
          draft.countries = field.checked ? [...draft.countries, value] : draft.countries.filter(code => code !== value);
          for (const coach of draft.coaches) {
            if (!draft.countries.includes(coach.country)) { coach.country = draft.countries[0] || ''; coach.clubId = ''; }
          }
          render(); break;
        case 'coach-country': draft.coaches[index].country = value; draft.coaches[index].clubId = ''; render(); break;
        case 'coach-club': draft.coaches[index].clubId = value; render(); break;
        case 'pack': await importPack([...field.files]); break;
        case 'backup': await importBackup(field.files[0]); break;
        case 'competition': currentCompetition = value; render(); break;
        case 'ledger': ledgerFilter = value; render(); break;
        case 'tactic': {
          const club = selectedClub();
          club.tactic[field.dataset.name] = value;
          club.tactic.starters = V2.lineUp(club).map(player => player.id).filter(player => club.tactic.starters.includes(player));
          swapPick = '';
          await remember(); render(); break;
        }
      }
    } catch (error) { fail(error); }
  });

  async function init() {
    document.documentElement.dataset.theme = theme;
    db = await connectStorage();
    try {
      saves = await storage('get', 'saves') || [];
      imported = await storage('get', 'pack') || null;
    } catch (error) { fail(error); }
    render();
  }
  init();
})();
