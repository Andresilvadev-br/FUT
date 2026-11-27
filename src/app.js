'use strict';

(() => {
  const app = document.querySelector('#app');
  const toast = document.querySelector('#toast');
  const starterCatalog = V2.defaultCatalog();
  const locale = new Intl.NumberFormat('pt-BR');
  const currency = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });
  const key = 'brasfc-v2:';
  const sections = { dashboard: 'Central do clube', roster: 'Elenco', tactic: 'Tática e treino', schedule: 'Calendário',
    table: 'Classificação', market: 'Mercado', finances: 'Finanças', history: 'Histórico' };
  let route = 'home', view = 'dashboard', draft = null, career = null, saveId = null, imported = null, saves = [];
  let db, toastTimer, importing = false, packProgress = '', pending = false, currentCompetition = '';
  let matchFilter = 'upcoming', marketCountry = '', marketClub = '', marketPosition = '';
  const esc = value => String(value ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#39;');
  const fmt = value => locale.format(value);
  const money = value => currency.format(value);
  const count = (n, one, plural) => fmt(n) + ' ' + (n === 1 ? one : plural);
  const activeCatalog = () => imported?.catalog || starterCatalog;
  const selectedClub = () => career.clubs[career.coaches[career.activeCoach].clubId];
  const singular = value => value === 1 ? 'divisão' : 'divisões';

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
  function btn(title, action, data = '', style = '', blocked = false) {
    return '<button type="button" class="button ' + style + '" data-action="' + action + '" data-value="' + esc(data) + '"' +
      (blocked ? ' disabled' : '') + '>' + esc(title) + '</button>';
  }
  function option(value, label, expected) {
    return '<option value="' + esc(value) + '"' + (String(value) === String(expected) ? ' selected' : '') + '>' + esc(label) + '</option>';
  }
  function header(title, description = '', label = '', action = '') {
    return '<div class="page-heading"><div>' + (label ? '<span class="eyebrow">' + esc(label) + '</span>' : '') +
      '<h1>' + esc(title) + '</h1>' + (description ? '<p class="muted">' + esc(description) + '</p>' : '') + '</div>' + action + '</div>';
  }
  function topbar() {
    const links = { home: 'Início', saves: 'Carreiras', packs: 'Patches' };
    return '<header class="topbar"><div class="topline"><button type="button" class="brand" data-action="route" data-value="home">' +
      '<span class="mark" aria-hidden="true">B</span><span>BRASFC <b>V2</b></span></button><nav class="toplinks" aria-label="Menu principal">' +
      Object.entries(links).map(([id, name]) => '<button type="button" data-action="route" data-value="' + id + '"' +
        (route === id ? ' aria-current="page"' : '') + '>' + name + '</button>').join('') + '</nav></div></header>';
  }
  function stats(catalog) {
    const leagues = Object.values(catalog.leagues), clubs = Object.values(catalog.clubs);
    return [leagues.length, leagues.reduce((sum, league) => sum + league.divisions.length, 0), clubs.length,
      clubs.reduce((sum, club) => sum + club.players.length, 0)];
  }
  function home() {
    const recent = saves[0];
    const catalog = activeCatalog();
    const labels = ['Países jogáveis', 'Divisões', 'Clubes', 'Jogadores'];
    return '<main class="shell"><div class="main-grid"><section class="hero"><div class="pitch" aria-hidden="true"><span class="midfield"></span><span class="circle"></span></div>' +
      '<div class="hero-copy"><div class="eyebrow">Carreira de treinador</div><h1>Assuma o comando.</h1><p>Escolha onde começar, monte o seu time e dispute a temporada no seu ritmo.</p>' +
      '<div class="hero-actions">' + btn('Novo jogo', 'new', '', 'primary') +
      (recent ? btn('Continuar carreira', 'load', recent.id) : btn('Abrir carreiras', 'route', 'saves')) + '</div></div></section>' +
      '<aside class="card side-card"><div><div class="eyebrow">Carreiras locais</div><h2>' + esc(recent?.label || 'Sua primeira temporada') + '</h2><p class="muted">' +
      (recent ? 'Temporada ' + recent.year + ' · Rodada ' + recent.week + ' · ' + count(recent.coaches, 'treinador', 'treinadores') :
        'Jogue sozinho ou divida o comando com até quatro treinadores no mesmo computador.') + '</p></div>' +
      '<div class="database-block"><div class="eyebrow">Base ativa</div><h2>' + esc(catalog.name) + '</h2><p class="muted">' +
      esc(catalog.source) + ' · ' + esc(catalog.version) + '</p>' + btn('Gerenciar patches', 'route', 'packs') + '</div></aside></div>' +
      '<section class="stats" aria-label="Banco de dados">' + stats(catalog).map((n, i) =>
        '<div class="card stat"><strong class="counter">' + fmt(n) + '</strong><span>' + labels[i] + '</span></div>').join('') +
      '</section><div class="page-foot">BRASFC V2 · Jogo local para Windows</div></main>';
  }
  function startDraft() {
    const catalog = activeCatalog();
    const code = catalog.leagues.BRA ? 'BRA' : Object.keys(catalog.leagues)[0];
    draft = { step: 1, countries: [code], coaches: [{ name: '', country: code, clubId: '' }] };
    navigate('setup');
  }
  function creation() {
    const catalog = activeCatalog();
    const chosen = draft.countries.map(code => catalog.leagues[code]).filter(Boolean);
    const clubs = Object.values(catalog.clubs).filter(club => draft.countries.includes(club.country));
    const title = ['Países ativos', 'Treinadores', 'Revisar carreira'][draft.step - 1];
    const steps = '<ol class="steps" aria-label="Etapas">' + ['Países', 'Treinadores e clubes', 'Revisão'].map((text, i) =>
      '<li' + (draft.step === i + 1 ? ' aria-current="step"' : '') + '>' + esc(text) + '</li>').join('') + '</ol>';
    let main;
    if (draft.step === 1) {
      main = '<h2>Onde você quer jogar?</h2><p class="muted">Todas as divisões dos países escolhidos entram no mesmo calendário.</p><div class="country-grid">' +
        Object.values(catalog.leagues).sort((a, b) => a.name.localeCompare(b.name, 'pt-BR')).map(league =>
          '<label class="country"><input type="checkbox" data-input="country" value="' + esc(league.country) + '"' +
          (draft.countries.includes(league.country) ? ' checked' : '') + '><span>' + esc(league.name) + '<small>' +
          count(league.divisions.length, 'divisão', 'divisões') + ' · ' + fmt(league.divisions.reduce((sum, division) => sum + division.size, 0)) + ' clubes</small></span></label>').join('') + '</div>';
    } else if (draft.step === 2) {
      main = '<div class="section-stack">' + draft.coaches.map((coach, i) =>
        '<div class="subcard"><div class="row-item"><h3>Treinador ' + (i + 1) + '</h3>' +
        (i ? btn('Remover', 'remove-coach', i, 'small') : '') + '</div><div class="form-grid trio">' +
        '<label class="field">Nome<input data-input="coach-name" data-index="' + i + '" maxlength="50" value="' + esc(coach.name) + '" placeholder="Nome do treinador"></label>' +
        '<label class="field">País do clube<select data-input="coach-country" data-index="' + i + '">' +
        chosen.map(league => option(league.country, league.name, coach.country)).join('') + '</select></label>' +
        '<label class="field">Clube<select data-input="coach-club" data-index="' + i + '">' + option('', 'Selecione um clube', coach.clubId) +
        (catalog.leagues[coach.country]?.divisions || []).map(division =>
          '<optgroup label="' + esc(division.name) + '">' + clubs.filter(club => club.country === coach.country && club.division === division.number &&
            !draft.coaches.some((other, j) => j !== i && other.clubId === club.id)).sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))
            .map(club => option(club.id, club.name, coach.clubId)).join('') + '</optgroup>').join('') +
        '</select></label></div></div>').join('') +
        (draft.coaches.length < 4 && draft.coaches.length < clubs.length ? '<div>' + btn('Adicionar treinador', 'add-coach') + '</div>' : '') + '</div>';
    } else {
      main = '<h2>O futebol começa agora</h2><ul class="summary-list">' + draft.coaches.map(coach => {
        const club = catalog.clubs[coach.clubId];
        return '<li><div><strong>' + esc(coach.name) + '</strong><small>' + esc(catalog.leagues[club.country].name) +
          ' · ' + esc(catalog.leagues[club.country].divisions.find(item => item.number === club.division).name) +
          '</small></div><div class="club-label">' + crest(club) + esc(club.name) + '</div></li>';
      }).join('') + '</ul>';
    }
    const totalDivisions = chosen.reduce((sum, league) => sum + league.divisions.length, 0);
    const totalPlayers = clubs.reduce((sum, club) => sum + club.players.length, 0);
    return '<main class="shell">' + header('Nova carreira', title, 'Temporada ' + V2.YEAR) + steps + '<div class="setup-layout"><section class="card">' + main +
      '<div class="actions page-actions">' + btn('Voltar', 'setup-back') +
      btn(draft.step === 3 ? 'Iniciar carreira' : 'Continuar', draft.step === 3 ? 'start' : 'setup-next', '', 'primary') +
      '</div></section><aside class="card"><h2>Calendário da carreira</h2><ul class="summary-list"><li><span>Países</span><b>' + fmt(chosen.length) +
      '</b></li><li><span>Divisões</span><b>' + fmt(totalDivisions) + '</b></li><li><span>Clubes</span><b>' + fmt(clubs.length) +
      '</b></li><li><span>Jogadores</span><b>' + fmt(totalPlayers) + '</b></li></ul><small>Banco · ' + esc(catalog.name) + '</small></aside></div></main>';
  }
  function crest(club, large = false) {
    const code = club.name.split(/\s+/).slice(0, 3).map(word => word[0]).join('').toUpperCase();
    const color = /^#[0-9a-f]{6}$/i.test(club.color) ? club.color : '#1c7f6c';
    const image = /^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(club.crest || '') ? '<img src="' + club.crest + '" alt="">' : esc(code);
    return '<span class="crest' + (large ? ' large' : '') + '" style="--club:' + color + '" aria-hidden="true">' + image + '</span>';
  }
  function saveList() {
    return '<main class="shell">' + header('Carreiras', 'Seus jogos ficam neste navegador e dispositivo.', '', btn('Nova carreira', 'new', '', 'primary')) +
      '<div class="card"><div class="row-item"><h2>Jogos salvos</h2>' + btn('Importar backup', 'choose-backup') +
      '<input type="file" id="backup" data-input="backup" accept=".json,application/json" hidden></div>' +
      (saves.length ? saves.map(save =>
        '<div class="row-item"><div><h3>' + esc(save.label) + '</h3><small>' + save.year + ' · Rodada ' + save.week + ' · ' +
        count(save.coaches, 'treinador', 'treinadores') + ' · ' + esc(new Date(save.updated).toLocaleString('pt-BR')) +
        '</small></div><div class="actions">' + btn('Jogar', 'load', save.id, 'primary small') + btn('Exportar', 'backup', save.id, 'small') +
        btn('Excluir', 'delete', save.id, 'small danger') + '</div></div>').join('') :
        '<p class="empty">Nenhuma carreira salva neste navegador.</p>') + '</div></main>';
  }
  function patches() {
    const catalog = activeCatalog();
    return '<main class="shell">' + header('Patches', 'O banco ativo entra nas novas carreiras.') +
      '<div class="main-grid"><section class="card"><h2>' + esc(catalog.name) + '</h2><p class="muted">' +
      esc(catalog.source) + ' · Versão ' + esc(catalog.version) + '</p><ul class="summary-list"><li><span>Países</span><b>' +
      fmt(stats(catalog)[0]) + '</b></li><li><span>Clubes</span><b>' + fmt(stats(catalog)[2]) + '</b></li></ul>' +
      (imported?.simplified ? '<p class="muted">' + count(imported.simplified, 'divisão teve', 'divisões tiveram') +
        ' regras especiais convertidas para pontos corridos.</p>' : '') +
      (imported?.reservePlayers ? '<p class="muted">' + count(imported.reservePlayers, 'reserva fictício completou', 'reservas fictícios completaram') +
        ' os elencos com posições faltando.</p>' : '') +
      (imported ? btn('Voltar ao banco BRASFC V2', 'reset-pack', '', '', importing) : '') + '</section>' +
      '<section class="card"><h2>Adicionar dados</h2><p class="muted">Importe um ZIP no formato Brasfoot Next ou baixe o banco da fonte oficial. Um ZIP do Brasfoot 22–23 precisa de conversão.</p>' +
      '<div class="actions page-actions">' + btn('Importar ZIP', 'choose-pack', '', 'primary', importing) +
      btn('Baixar banco do Next', 'official', '', '', importing) + '</div><input type="file" id="pack-input" data-input="pack" accept=".zip,application/zip" multiple hidden>' +
      (packProgress ? '<p class="muted" style="margin-top:12px" role="status">' + esc(packProgress) + '</p>' : '') +
      '<p class="muted" style="margin-top:14px"><small>Fonte do banco opcional <a href="https://github.com/Brasfoot-Next/database" target="_blank" rel="noopener">Brasfoot Next</a> · CC BY-SA 4.0</small></p></section></div></main>';
  }
  function clubLabel(club, away = false) {
    return '<span class="club-label' + (away ? ' away' : '') + '">' + (away ? esc(club.name) + crest(club) : crest(club) + esc(club.name)) + '</span>';
  }
  function matchMarkup(match, played) {
    const homeClub = career.clubs[match.home], awayClub = career.clubs[match.away];
    const comp = match.cup ? career.cups[match.comp]?.name : career.leagues[match.comp]?.name;
    const centre = '<span class="score">' + (played ? match.hg + ' – ' + match.ag : '×') + '</span>';
    const matchup = clubLabel(homeClub) + centre + clubLabel(awayClub, true);
    if (!played) return '<div class="row-item"><small>' + esc(comp) + ' · R' + match.week + '</small></div><div class="scoreline">' + matchup + '</div>';
    return '<details><summary class="scoreline">' + matchup + '</summary><div class="events"><small>' + esc(comp) + ' · Rodada ' +
      match.week + '</small>' + (match.penaltyWinner ? '<small>Nos pênaltis · ' + esc(career.clubs[match.penaltyWinner].name) + '</small>' : '') +
      (match.events.length ? match.events.map(event => '<small>' + event.minute + '′ · ' + esc(event.name) +
        ' · ' + esc(career.clubs[event.team].name) + '</small>').join('') : '<small>Sem gols.</small>') + '</div></details>';
  }
  function dashboard(club) {
    const myLeague = career.leagues[club.country + '-' + club.division];
    const rank = V2.sortTable(myLeague.table, career.clubs).findIndex(row => row.id === club.id) + 1;
    const coach = career.coaches[career.activeCoach];
    const nextMatch = career.fixtures.find(fixture => fixture.week >= career.week && (fixture.home === club.id || fixture.away === club.id));
    const latest = career.latest;
    const ownResults = latest?.matches.filter(match => match.home === club.id || match.away === club.id) || [];
    const ready = career.ready.length;
    const action = btn(career.complete ? 'Começar próxima temporada' : ready + 1 < career.coaches.length ? 'Confirmar e passar o turno' : 'Simular rodada',
      career.complete ? 'next-season' : 'advance', '', 'primary');
    const labels = [rank + 'º', money(club.budget), fmt(club.players.length), fmt(career.week) + '/' + fmt(career.lastWeek)];
    return header(club.name, myLeague.name + ' · ' + career.definitions[club.country].name, 'Temporada ' + career.year + ' · ' + coach.name, action) +
      '<div class="stats">' + ['Classificação', 'Saldo', 'Jogadores', 'Rodada'].map((label, i) => '<div class="card stat"><strong>' + esc(labels[i]) +
        '</strong><span>' + label + '</span></div>').join('') + '</div><div class="cols"><div class="section-stack">' +
      '<section class="card"><h2>' + (career.complete ? 'Temporada encerrada' : 'Próximo jogo de liga') + '</h2>' +
      (!career.complete && nextMatch ? matchMarkup(nextMatch, false) : '<p class="muted">Confira as competições e resultados no calendário.</p>') + '</section>' +
      '<section class="card"><h2>Última rodada' + (latest ? ' · ' + latest.week : '') + '</h2>' +
      (ownResults.length ? ownResults.map(match => matchMarkup(match, true)).join('') :
        '<p class="muted">' + (latest ? 'O clube não jogou na última rodada.' : 'O clube ainda não disputou partidas.') + '</p>') + '</section>' +
      '</div><section class="card coach-card"><h2>Treinadores locais</h2><div class="coach-rows">' + career.coaches.map((entry, index) =>
        '<div class="row-item' + (index === career.activeCoach && !career.complete ? ' is-active' : '') +
        '"><div><strong>' + esc(entry.name) + '</strong><br><small>' + esc(career.clubs[entry.clubId].name) + '</small></div><span>' +
        (career.complete ? 'Encerrado' : career.ready.includes(entry.clubId) ? 'Pronto' : index === career.activeCoach ? 'Turno atual' : 'Aguarda') +
        '</span></div>').join('') + '</div></section></div>';
  }
  function tableMarkup(head, rows) {
    return '<div class="table-wrap"><table><thead><tr>' + head.map(cell => '<th scope="col">' + esc(cell) + '</th>').join('') +
      '</tr></thead><tbody>' + rows.join('') + '</tbody></table></div>';
  }
  function row(cells, active = false) { return '<tr' + (active ? ' class="is-active"' : '') + '>' + cells.map(cell => '<td>' + cell + '</td>').join('') + '</tr>'; }
  function roster(club) {
    const lineup = new Set(V2.lineUp(club).map(player => player.id));
    const ordered = [...club.players].sort((a, b) => V2.positions.indexOf(a.position) - V2.positions.indexOf(b.position) || b.skill - a.skill);
    return header('Elenco', club.name) + '<section class="card"><h2>' + count(club.players.length, 'jogador', 'jogadores') + '</h2>' +
      tableMarkup(['Jogador', 'Pos.', 'Idade', 'Força', 'Condição', 'Gols', 'Escalação', 'Mercado'], ordered.map(player => row([
        esc(player.name), player.position, player.age, player.skill, player.fitness + '%', player.goals, lineup.has(player.id) ? 'Titular' : 'Reserva',
        btn('Vender', 'sell', player.id, 'small', career.complete)
      ]))) + '</section>';
  }
  function tactic(club) {
    const preferred = club.tactic.starters;
    const lineup = V2.lineUp(club);
    return header('Tática e treino', club.name) + '<div class="cols"><section class="card"><h2>Plano de jogo</h2><div class="form-grid trio">' +
      [['formation','Formação',Object.keys(V2.formations)], ['mentality','Mentalidade',['Defensiva','Equilibrada','Ofensiva']],
        ['intensity','Pressão',['Baixa','Normal','Alta']]].map(([id, label, values]) => '<label class="field">' + label +
        '<select data-input="tactic" data-name="' + id + '">' + values.map(value => option(value, value, club.tactic[id])).join('') + '</select></label>').join('') +
      '</div><p class="muted" style="margin-top:13px">Marque até ' + V2.formations[club.tactic.formation].join(' / ') + ' por posição. As vagas restantes são preenchidas automaticamente.</p>' +
      tableMarkup(['Jogador', 'Pos.', 'Força', 'Priorizar'], [...club.players].sort((a, b) =>
        V2.positions.indexOf(a.position) - V2.positions.indexOf(b.position) || b.skill - a.skill).map(player => row([esc(player.name), player.position, player.skill,
          '<input type="checkbox" aria-label="Priorizar ' + esc(player.name) + '" data-input="starter" value="' + esc(player.id) + '"' +
            (preferred.includes(player.id) ? ' checked' : '') + '>'], lineup.includes(player)))) + '</section>' +
      '<section class="card"><h2>Treino semanal</h2><p class="muted">Escolha um foco por rodada. Recuperação melhora a condição. Finalização e organização desenvolvem atacantes e defensores.</p>' +
      '<div class="actions page-actions">' + ['Recuperação','Finalização','Organização'].map(focus =>
        btn(focus, 'train', focus, '', club.lastTrainingWeek === career.week || career.complete)).join('') + '</div></section></div>';
  }
  function schedule(club) {
    const matches = matchFilter === 'upcoming' ? career.fixtures.filter(match => match.week >= career.week && !career.complete) : [...career.results].reverse();
    const mine = matches.filter(match => match.home === club.id || match.away === club.id);
    return header('Calendário', club.name + ' · ' + career.year) + '<section class="card"><div class="row-item"><h2>Partidas do clube</h2>' +
      '<label class="field"><span>Exibir</span><select data-input="schedule">' + option('upcoming','Próximas de liga',matchFilter) +
      option('past','Resultados de liga e copa',matchFilter) + '</select></label></div>' +
      (mine.length ? mine.map(match => matchMarkup(match, matchFilter === 'past')).join('') : '<p class="empty">Nenhuma partida nesta lista.</p>') + '</section>';
  }
  function rankings(club) {
    const leagueId = club.country + '-' + club.division;
    const league = career.leagues[currentCompetition] || career.leagues[leagueId];
    const all = Object.values(career.leagues).sort((a, b) =>
      career.definitions[a.country].name.localeCompare(career.definitions[b.country].name, 'pt-BR') || a.division - b.division);
    const tableRows = V2.sortTable(league.table, career.clubs);
    return header('Classificação', 'Temporada ' + career.year) + '<div class="cols"><section class="card"><div class="row-item"><h2>' +
      esc(league.name) + '</h2><label class="field">Liga<select data-input="competition">' + all.map(item =>
        option(item.id, career.definitions[item.country].name + ' · ' + item.name, league.id)).join('') + '</select></label></div>' +
      tableMarkup(['#','Clube','Pts','J','V','E','D','GP','GC','SG'], tableRows.map((entry, i) => row([
        i + 1, clubLabel(career.clubs[entry.id]), '<b>' + entry.points + '</b>', entry.games, entry.wins, entry.draws, entry.losses, entry.gf, entry.ga,
        entry.gf - entry.ga
      ], entry.id === club.id))) + '</section><section class="card"><h2>Copas</h2>' + Object.values(career.cups).map(cup =>
        '<div class="row-item"><p>' + esc(cup.name) + '</p><small>' + (cup.champion ? esc(career.clubs[cup.champion].name) + ' · Campeão' :
          count(cup.teams.length, 'clube', 'clubes')) + '</small></div>').join('') + '</section></div>';
  }
  function market(club) {
    const cpu = Object.values(career.clubs).filter(entry => !career.coaches.some(coach => coach.clubId === entry.id));
    const selected = cpu.filter(entry => (!marketCountry || entry.country === marketCountry));
    const other = selected.find(entry => entry.id === marketClub) || selected[0];
    const players = (other?.players || []).filter(player => !marketPosition || player.position === marketPosition)
      .sort((a, b) => b.skill - a.skill);
    return header('Mercado', club.name + ' · Saldo ' + money(club.budget)) + '<section class="card"><h2>Contratar jogadores</h2><div class="form-grid trio">' +
      '<label class="field">País<select data-input="market-country">' + option('', 'Todos os países ativos', marketCountry) +
      career.countries.map(code => option(code, career.definitions[code].name, marketCountry)).join('') + '</select></label>' +
      '<label class="field">Clube<select data-input="market-club">' + selected.map(entry => option(entry.id, entry.name, other?.id)).join('') +
      '</select></label><label class="field">Posição<select data-input="market-position">' + option('', 'Todas', marketPosition) +
      V2.positions.map(pos => option(pos, pos, marketPosition)).join('') + '</select></label></div>' +
      (players.length ? tableMarkup(['Jogador','Pos.','Idade','Força','Preço',''], players.map(player => row([
        esc(player.name), player.position, player.age, player.skill, money(V2.playerPrice(player)),
        btn('Contratar', 'buy', other.id + '|' + player.id, 'small', career.complete || club.budget < V2.playerPrice(player))
      ]))) : '<p class="empty">Nenhum jogador para o filtro atual.</p>') + '</section>';
  }
  function finances(club) {
    return header('Finanças', club.name) + '<div class="cols"><section class="card"><h2>Movimentações</h2>' +
      (club.finances.length ? tableMarkup(['Rodada','Descrição','Valor'], club.finances.map(entry =>
        row([entry.week, esc(entry.label), '<span class="' + (entry.amount < 0 ? 'negative' : 'positive') + '">' + money(entry.amount) + '</span>']))) :
        '<p class="muted">Nenhuma movimentação registrada.</p>') +
      '</section><section class="card"><h2>Saldo disponível</h2><p class="counter" style="font-size:1.8rem">' + money(club.budget) +
      '</p><p class="muted">Folha por rodada · ' + money(club.players.reduce((sum, player) => sum + player.salary, 0)) + '</p></section></div>';
  }
  function history(club) {
    return header('Histórico', club.name) + '<div class="cols"><div class="section-stack">' +
      (career.history.length ? career.history.map(entry => '<section class="card"><h2>Campeões · ' + entry.year + '</h2>' +
        tableMarkup(['Competição','Clube'], entry.champions.map(champion => row([esc(champion.competition), esc(champion.club)]))) + '</section>').join('') :
        '<section class="card"><h2>Títulos por temporada</h2><p class="muted">Os campeões ficam registrados após fechar a temporada.</p></section>') +
      '</div><section class="card"><h2>Últimas transferências</h2>' +
      (career.marketLedger.length ? career.marketLedger.filter(entry => entry.from === club.id || entry.to === club.id).slice(0, 20).map(entry =>
        '<div class="row-item"><p>' + esc(entry.name) + '<br><small>' + (entry.to === club.id ? 'Contratação' : 'Venda') +
        ' · R' + entry.week + '</small></p><small>' + money(entry.price) + '</small></div>').join('') || '<p class="muted">O clube não fez transferências.</p>' :
        '<p class="muted">O clube não fez transferências.</p>') + '</section></div>';
  }
  function careerPage() {
    const club = selectedClub();
    const views = { dashboard, roster, tactic, schedule, table: rankings, market, finances, history };
    return '<div class="career-frame"><aside class="career-nav"><div class="career-club">' + crest(club, true) + '<h2>' + esc(club.name) +
      '</h2><small>' + esc(career.coaches[career.activeCoach].name) + '</small></div><nav aria-label="Clube">' +
      Object.entries(sections).map(([id, title]) => '<button type="button" data-action="view" data-value="' + id + '"' +
        (view === id ? ' aria-current="page"' : '') + '>' + title + '</button>').join('') +
      '</nav></aside><main class="career-content">' + views[view](club) + '</main></div>';
  }
  function render() {
    const pages = { home, setup: creation, saves: saveList, packs: patches, career: careerPage };
    app.innerHTML = topbar() + pages[route]();
  }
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
  async function loadCareer(target) {
    const value = target === saveId && career ? career : await storage('get', 'save:' + target);
    if (!validSave(value)) throw Error('A carreira salva está ausente ou usa um formato incompatível.');
    career = value;
    saveId = target;
    view = 'dashboard';
    currentCompetition = '';
    navigate('career');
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
    career = value;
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
      if (route === 'packs') render();
    };
    try {
      const result = typeof source === 'string' ? await V2Packs.fetchOfficial(progress) :
        await V2Packs.fromFiles(source, imported, progress);
      await storage('set', 'pack', result);
      imported = result;
      announce('Banco ativado · ' + result.catalog.name);
    } finally {
      importing = false;
      packProgress = '';
      render();
    }
  }
  function checkDraftCoaches() {
    if (draft.coaches.some(coach => !coach.name.trim() || !coach.clubId)) throw Error('Preencha o nome e escolha o clube de cada treinador.');
  }
  async function dispatch(action, value) {
    switch (action) {
      case 'route': navigate(value); break;
      case 'view': view = value; navigate('career'); break;
      case 'new': startDraft(); break;
      case 'setup-back':
        if (draft.step === 1) navigate('home'); else { draft.step--; navigate('setup'); }
        break;
      case 'setup-next':
        if (!draft.countries.length) throw Error('Selecione pelo menos um país.');
        if (draft.step === 2) checkDraftCoaches();
        draft.step++;
        navigate('setup');
        break;
      case 'add-coach': draft.coaches.push({ name: '', country: draft.countries[0], clubId: '' }); render(); break;
      case 'remove-coach': draft.coaches.splice(Number(value), 1); render(); break;
      case 'start':
        checkDraftCoaches();
        career = V2.createCareer(activeCatalog(), draft.countries, draft.coaches);
        saveId = id();
        view = 'dashboard';
        currentCompetition = '';
        await remember();
        navigate('career');
        break;
      case 'advance': {
        const latest = V2.submitTurn(career);
        view = 'dashboard';
        currentCompetition = '';
        await remember();
        render();
        announce(latest ? 'Rodada ' + latest.week + ' concluída.' : 'Turno de ' + career.coaches[career.activeCoach].name + '.');
        break;
      }
      case 'next-season':
        V2.nextSeason(career); currentCompetition = ''; await remember(); render(); announce('Temporada ' + career.year + ' iniciada.'); break;
      case 'train': {
        const message = V2.train(career, selectedClub().id, value);
        await remember(); render(); announce(message);
        break;
      }
      case 'buy': {
        const [from, player] = value.split('|');
        const deal = V2.transfer(career, from, selectedClub().id, player);
        await remember(); render(); announce(deal.player.name + ' contratado por ' + money(deal.price) + '.');
        break;
      }
      case 'sell': {
        const club = selectedClub(), player = club.players.find(entry => entry.id === value);
        if (!player) throw Error('O jogador já saiu do elenco.');
        const price = Math.round(V2.playerPrice(player) * .8);
        const buyers = Object.values(career.clubs).filter(entry => entry.id !== club.id && entry.budget >= price &&
          entry.players.length < 35 && !career.coaches.some(coach => coach.clubId === entry.id));
        const buyer = buyers.find(entry => entry.country === club.country) || buyers[0];
        if (!buyer) throw Error('Nenhum clube fez uma oferta viável.');
        if (!confirm('Vender ' + player.name + ' para ' + buyer.name + ' por ' + money(price) + '?')) return;
        const deal = V2.transfer(career, club.id, buyer.id, player.id, true);
        await remember(); render(); announce(deal.player.name + ' vendido para ' + buyer.name + '.');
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
  app.addEventListener('click', async event => {
    const button = event.target.closest('button[data-action]');
    if (!button || pending) return;
    const action = button.dataset.action;
    if (action === 'route' && importing) { navigate(button.dataset.value); return; }
    pending = !['route', 'view', 'setup-back', 'setup-next', 'add-coach', 'remove-coach', 'choose-backup', 'choose-pack'].includes(action);
    if (pending) button.disabled = true;
    try { await dispatch(action, button.dataset.value); }
    catch (error) { fail(error); }
    finally {
      pending = false;
      if (action === 'start' && route === 'setup') render();
      if (button.isConnected) button.disabled = false;
    }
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
            if (!draft.countries.includes(coach.country)) { coach.country = draft.countries[0]; coach.clubId = ''; }
          }
          render(); break;
        case 'coach-country': draft.coaches[index].country = value; draft.coaches[index].clubId = ''; render(); break;
        case 'coach-club': draft.coaches[index].clubId = value; render(); break;
        case 'coach-name': break;
        case 'pack': await importPack([...field.files]); break;
        case 'backup': await importBackup(field.files[0]); break;
        case 'schedule': matchFilter = value; render(); break;
        case 'competition': currentCompetition = value; render(); break;
        case 'market-country': marketCountry = value; marketClub = ''; render(); break;
        case 'market-club': marketClub = value; render(); break;
        case 'market-position': marketPosition = value; render(); break;
        case 'tactic': {
          const club = selectedClub();
          club.tactic[field.dataset.name] = value;
          club.tactic.starters = V2.lineUp(club).map(player => player.id).filter(player => club.tactic.starters.includes(player));
          await remember(); render(); break;
        }
        case 'starter': {
          const club = selectedClub();
          const starters = club.tactic.starters;
          if (field.checked) {
            const position = club.players.find(player => player.id === value).position;
            const capacity = V2.formations[club.tactic.formation][V2.positions.indexOf(position)];
            const already = club.players.filter(player => player.position === position && starters.includes(player.id)).length;
            if (already >= capacity) { field.checked = false; throw Error('A formação já atingiu o limite nesta posição.'); }
            starters.push(value);
          } else club.tactic.starters = starters.filter(player => player !== value);
          await remember(); render(); break;
        }
      }
    } catch (error) { fail(error); }
  });

  async function init() {
    db = await connectStorage();
    try {
      saves = await storage('get', 'saves') || [];
      imported = await storage('get', 'pack') || null;
    } catch (error) { fail(error); }
    render();
  }
  init();
})();
