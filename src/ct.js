/* BRASFC V2 · Centro de Treinamento (CT): telas e simulação da semana.
 * As regras ficam em engine.js; aqui só se lê o estado da carreira e se pedem ações pelos mesmos data-action do jogo.
 * Retratos e cenários são ilustrações SVG geradas por ct-arte.js (window.BrasfcCTArt): nenhum rosto se repete. */
window.BrasfcCT = (() => {
  'use strict';

  const TABS = { geral: 'Visão geral', calendario: 'Calendário', comissao: 'Comissão técnica', mercado: 'Mercado de profissionais', medico: 'Departamento médico' };
  const WEEKDAYS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
  const PREF = 'brasfc-v2:ct-animacao', GUIDE = 'brasfc-v2:ct-guia';
  const WEEKS_PER_PAGE = 4;

  function create({ V2, esc, btn, money, short, count, F, icon, crest, compName, umx = null }) {
    let tab = 'geral', page = 0, picked = '', role = 'medico', confirming = '', shownKey = '';
    const decimals = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 });
    const signed = value => (value > 0 ? '+' : value < 0 ? '−' : '') + decimals.format(Math.abs(value));
    const percent = value => Math.round(value * 100) + '%';
    const Art = window.BrasfcCTArt;
    const frame = (inner, label, cls, bg = '') => '<div class="ct-art ' + cls + '"' + (bg ? ' style="background:' + bg + '"' : '') + (label ? ' role="img" aria-label="' + esc(label) + '"' : ' aria-hidden="true"') + '>' + inner + '</div>';
    const art = (name, label, cls = '') => frame(Art ? Art.scene(name) : '', label, 'ct-art-' + name + ' ' + cls);
    const portrait = (member, cls = '') => frame(Art ? Art.portrait(member) : '', V2.staffRoles[member.role] + ' ' + member.name, 'ct-face ' + cls, Art?.portraitBg(member));
    const stars = value => '<span class="ct-stars" role="img" aria-label="' + count(value, 'estrela', 'estrelas') + '">' + '★'.repeat(value) + '<i>' + '★'.repeat(5 - value) + '</i></span>';
    const meter = (value, kind = '') => '<span class="ct-meter ' + kind + '"><i style="width:' + Math.max(0, Math.min(100, Math.round(value))) + '%"></i></span>';
    const dateOf = (career, week, day) => new Date(V2.dayDate(career, week, day) + 'T00:00:00Z');
    const dayLabel = date => WEEKDAYS[date.getUTCDay()] + ' ' + String(date.getUTCDate()).padStart(2, '0') + '/' + String(date.getUTCMonth() + 1).padStart(2, '0');
    const average = club => Math.round(club.players.reduce((sum, player) => sum + player.fitness, 0) / Math.max(1, club.players.length));

    // Benefícios em texto, calculados pela mesma função que a simulação usa.
    function benefits(member) {
      const own = V2.staffBenefits({ staff: { [member.role]: member } }), none = V2.staffBenefits({});
      if (member.role === 'medico') return ['Recuperação de lesões ' + percent(own.healing - 1) + ' mais rápida', own.rehab < none.rehab ? 'Readaptação em 1 rodada, em vez de 2' : 'Readaptação normal, em 2 rodadas'];
      if (member.role === 'fisico') return ['+' + decimals.format(own.energy) + ' de energia por rodada', '−' + percent(1 - own.wear) + ' de desgaste nos jogos e treinos', '−' + percent(1 - own.risk) + ' de risco de lesão'];
      return ['+' + percent(own.training - 1) + ' de evolução nos treinos', '+' + percent(own.chemistry - 1) + ' de ganho de entrosamento'];
    }
    const benefitList = member => '<ul class="ct-benefits">' + benefits(member).map(text => '<li>' + esc(text) + '</li>').join('') + '</ul>';
    const about = member => esc(V2.countryName(member.nat)) + ' · ' + member.age + ' anos';

    /* ---------- calendário ---------- */
    function matchesOf(career, club) {
      const map = new Map();
      const add = match => { if (match.home === club.id || match.away === club.id) map.set(match.week, [...(map.get(match.week) || []), match]); };
      career.fixtures.forEach(match => { if (match.week >= career.week) add(match); });
      if (!career.complete) V2.cupFixtures(career, true).forEach(add);
      return map;
    }
    function matchCell(career, club, matches, date) {
      const list = matches || [];
      return '<div class="ct-day ct-match' + (list.length ? '' : ' off') + '"><small>' + dayLabel(date) + '</small>' + (list.length ? list.map(match => {
        const home = match.home === club.id, rival = V2.team(career, home ? match.away : match.home);
        return '<span class="ct-rival" title="' + esc(compName(match)) + '">' + (rival ? crest(rival, 'tiny') : '') + '<b>' + esc(rival?.name || 'A definir') + '</b></span><em>' + esc(compName(match)) + ' · ' + (home ? 'casa' : 'fora') + '</em>';
      }).join('') : '<b>Sem jogo</b><em>Folga na tabela</em>') + '</div>';
    }
    function weekRow(career, club, week, matches) {
      const size = V2.roundDays(career), trained = V2.weekTrained(career, club, week);
      const log = trained && club.ct.last?.week === week && club.ct.last.year === career.year ? club.ct.last.days.map((day, i) => ({ day: i, focus: day.focus })) : null;
      const plan = log || V2.weekPlan(career, club, week);
      return '<section class="ct-week' + (week === career.week ? ' now' : '') + '"><header><b>Semana ' + week + '</b><small>' +
        (trained ? 'Treinos feitos' : week === career.week ? 'Próxima partida' : plan.some(day => day.manual) ? 'Planejamento manual' : 'Planejamento automático') + '</small></header>' +
        '<div class="ct-days" style="--days:' + size + '">' + plan.map(({ day, focus, manual }) => {
          const info = V2.trainings[focus], key = week + '|' + day;
          return '<button type="button" class="ct-day ct-tile' + (picked === key ? ' on' : '') + (manual ? ' manual' : '') + (trained ? ' done' : '') + '" data-action="ct-day" data-value="' + key + '"' + (trained || career.complete ? ' disabled' : '') +
            ' aria-label="' + esc(dayLabel(dateOf(career, week, day)) + ': ' + info.name + (manual ? ', escolhido por você' : '')) + '">' + art(focus, '') + '<small>' + dayLabel(dateOf(career, week, day)) + '</small><b>' + esc(info.short) + '</b>' + (manual ? '<i class="ct-pin" aria-hidden="true"></i>' : '') + '</button>';
        }).join('') + matchCell(career, club, matches.get(week), dateOf(career, week, size - 1)) + '</div></section>';
    }
    function effects(focus, club) {
      const info = V2.trainings[focus], staff = V2.staffBenefits(club), list = [];
      list.push((info.energy > 0 ? 'Recupera' : 'Gasta') + ' energia');
      if (info.skill) list.push('Evolui ' + Object.entries(info.skill).filter(([, weight]) => weight >= .5).map(([pos]) => pos).join(', '));
      if (info.conditioning) list.push('+' + decimals.format(info.conditioning * staff.recovery) + ' de condicionamento');
      if (info.cohesion) list.push('+' + decimals.format(info.cohesion * staff.chemistry) + ' de entrosamento');
      if (info.load < 0) list.push('Alivia a carga');
      return list;
    }
    function picker(career, club) {
      const [week, day] = picked.split('|').map(Number);
      if (!picked || week < career.week || week > career.lastWeek || V2.weekTrained(career, club, week)) return '<aside class="panel ct-picker ct-picker-empty"><h3>Planejamento</h3><p>Clique em um dia para trocar o treino.</p><p class="muted">Os dias sem a marca verde seguem o plano automático, que olha a energia do elenco, o condicionamento e o setor mais fraco.</p></aside>';
      const current = V2.weekPlan(career, club, week)[day];
      return '<aside class="panel ct-picker"><h3>' + esc(dayLabel(dateOf(career, week, day))) + ' · semana ' + week + '</h3><div class="ct-options">' + Object.entries(V2.trainings).map(([focus, info]) =>
        '<button type="button" class="ct-option' + (current.focus === focus ? ' on' : '') + '" data-action="ct-train" data-value="' + picked + '|' + focus + '" aria-pressed="' + (current.focus === focus) + '" title="' + esc(info.text) + '">' + art(focus, '') +
        '<span><b>' + esc(info.name) + '</b><small>' + esc(effects(focus, club).join(' · ')) + '</small></span></button>').join('') + '</div><div class="actions">' +
        btn('Dia automático', 'ct-train', picked + '|', 'small', !current.manual) + btn('Repetir nas próximas 4 semanas', 'ct-copy', String(week), 'small', week >= career.lastWeek) + '</div></aside>';
    }
    function calendar(career, club) {
      const weeks = Array.from({ length: career.lastWeek - career.week + 1 }, (_, i) => career.week + i), pages = Math.max(1, Math.ceil(weeks.length / WEEKS_PER_PAGE));
      page = Math.max(0, Math.min(page, pages - 1));
      // Sem espaço ao lado, as opções abrem logo abaixo da semana tocada.
      const narrow = innerWidth <= 1250, matches = matchesOf(career, club), shown = weeks.slice(page * WEEKS_PER_PAGE, (page + 1) * WEEKS_PER_PAGE);
      return '<div class="ct-bar"><div class="actions">' + btn('◀', 'ct-page', '-1', 'small', page === 0, ' aria-label="Semanas anteriores"') + '<b>Semanas ' + shown[0] + ' a ' + shown.at(-1) + '</b>' +
        btn('▶', 'ct-page', '1', 'small', page >= pages - 1, ' aria-label="Próximas semanas"') + '</div><div class="actions">' +
        '<label class="ct-check"><input type="checkbox" data-input="ct-animation"' + (animated() ? ' checked' : '') + '> Mostrar a semana antes do jogo</label>' +
        btn('Tudo automático', 'ct-auto', '', 'small', career.complete || !Object.keys(club.ct.plan).length) + '</div></div>' +
        '<ul class="ct-legend" aria-label="Legenda"><li><i class="ct-pin"></i>Escolhido por você</li><li><i class="auto"></i>Plano automático</li><li><i class="done"></i>Treino já feito</li><li><i class="match"></i>Dia de jogo</li></ul>' +
        '<div class="ct-calendar"><div class="ct-weeks">' + shown.map(week => weekRow(career, club, week, matches) + (narrow && Number(picked.split('|')[0]) === week ? picker(career, club) : '')).join('') + '</div>' +
        (narrow && picked ? '' : picker(career, club)) + '</div>';
    }

    /* ---------- comissão e mercado ---------- */
    const ROLE_HELP = { medico: 'Acelera a volta dos lesionados e encurta a readaptação.', fisico: 'Mais energia, menos desgaste e menos lesões.', auxiliar: 'Os treinos rendem mais e o time se entrosa mais rápido.' };
    function staffCard(club, key, closed) {
      const member = club.staff[key], title = V2.staffRoles[key] + '<small class="ct-role-help">' + ROLE_HELP[key] + '</small>';
      if (!member) return '<article class="panel ct-staff vacant">' + art({ medico: 'clinica', fisico: 'academia', auxiliar: 'comissao' }[key], '', 'ct-face') + '<div><h3>' + title + '</h3><b class="ct-name">Cargo vago</b><p class="muted">Sem profissional, o clube não recebe os benefícios desta função.</p>' +
        '<div class="actions">' + btn('Procurar no mercado', 'ct-role', key, 'primary') + '</div></div></article>';
      const asking = confirming === 'fire|' + key;
      return '<article class="panel ct-staff">' + portrait(member) + '<div><h3>' + title + '</h3><b class="ct-name">' + esc(member.name) + '</b>' + stars(member.stars) + '<small>' + about(member) + '</small>' + benefitList(member) +
        '<p class="ct-pay"><b>' + money(member.salary) + '</b> por mês <small>(' + money(V2.staffPerRound(member)) + ' por rodada)</small></p><div class="actions">' +
        btn('Procurar substituto', 'ct-role', key, 'small', closed) + btn(asking ? 'Confirmar: rescisão de ' + money(member.salary) : 'Demitir', 'ct-fire', key, 'small danger', closed) + '</div></div></article>';
    }
    function staffView(career, club) {
      return '<div class="ct-bar"><p class="muted">Um profissional por função. O salário é mensal e entra nas finanças em parcelas, a cada rodada.</p><span>Custo da comissão <b>' + money(V2.staffCost(club)) + '</b> por rodada</span></div>' +
        '<div class="ct-staff-grid">' + Object.keys(V2.staffRoles).map(key => staffCard(club, key, career.complete)).join('') + '</div>';
    }
    function marketView(career, club) {
      const list = career.staffMarket.list.filter(member => member.role === role).sort((a, b) => b.stars - a.stars || a.salary - b.salary), current = club.staff[role];
      return '<div class="ct-bar"><div class="tabs">' + Object.entries(V2.staffRoles).map(([key, name]) => btn(name, 'ct-role', key, 'small' + (role === key ? ' on' : ''))).join('') + '</div><span>' +
        (current ? 'Hoje: <b>' + esc(current.name) + '</b> ' + stars(current.stars) + ' ' + money(current.salary) + '/mês' : 'Hoje: <b>cargo vago</b>') + '</span></div>' +
        '<p class="ct-help ct-role-line">' + esc(V2.staffRoles[role]) + ': ' + ROLE_HELP[role] + ' Mais estrelas, efeito maior e salário maior.</p><div class="ct-market">' + list.map(member => {
          const need = (current?.salary || 0) + member.salary * 2, blocked = career.complete || club.budget < need, asking = confirming === 'hire|' + member.id;
          return '<article class="panel ct-pro">' + portrait(member) + '<div><b class="ct-name">' + esc(member.name) + '</b>' + stars(member.stars) + '<small>' + about(member) + '</small>' + benefitList(member) +
            '<p class="ct-pay"><b>' + money(member.salary) + '</b> por mês</p>' + btn(asking ? 'Confirmar' + (current ? ': rescisão de ' + money(current.salary) : '') : current ? 'Contratar no lugar' : 'Contratar', 'ct-hire', member.id, asking ? 'primary small' : 'small', blocked,
              blocked && !career.complete ? ' title="É preciso ter ' + money(need) + ' em caixa"' : '') + '</div></article>';
        }).join('') + '</div><p class="muted">O mercado é o mesmo para todos os clubes e muda a cada 4 rodadas. Quem sai do cargo recebe um mês de salário.</p>';
    }

    /* ---------- departamento médico ---------- */
    function medical(career, club) {
      const list = V2.medicalReport(career, club), doctor = club.staff.medico, saved = list.reduce((sum, entry) => sum + entry.saved, 0);
      const returning = club.players.filter(player => !player.injury && player.rehab > 0);
      const tired = club.players.filter(player => !player.injury && player.fitness < 70).sort((a, b) => a.fitness - b.fitness).slice(0, 6);
      const size = V2.roundDays(career);
      return '<div class="ct-medical"><section class="panel ct-clinic">' + art('clinica', 'Departamento médico do CT', 'ct-banner') + '<div class="ct-doctor">' +
        (doctor ? portrait(doctor, 'small') + '<div><b class="ct-name">' + esc(doctor.name) + '</b>' + stars(doctor.stars) + benefitList(doctor) + '</div>' :
          '<div><b class="ct-name">Sem médico</b><p class="muted">As lesões levam o tempo normal de recuperação.</p>' + btn('Contratar um médico', 'ct-role', 'medico', 'primary small') + '</div>') + '</div></section><div class="ct-cases">' +
        '<section class="panel"><h3>Lesionados · ' + list.length + '</h3>' + (list.length ? '<ul class="ct-injured">' + list.map(entry => '<li><div><b>' + esc(entry.player.name) + '</b><small>' + esc(entry.player.pos || entry.player.position) + ' · ' + esc(entry.kind) + '</small></div>' +
          '<div class="ct-progress">' + meter(entry.progress, 'good') + '<small>' + entry.progress + '% recuperado</small></div><div><b>' + count(entry.rounds, 'rodada', 'rodadas') + '</b><small>' +
          (entry.week <= career.lastWeek ? 'Volta na semana ' + entry.week + ' · ' + dayLabel(dateOf(career, entry.week, size - 1)) : 'Volta na próxima temporada') + '</small></div><div><b>' + (entry.saved > 0 ? '−' + count(entry.saved, 'dia', 'dias') : '—') + '</b><small>' + (entry.saved > 0 ? 'graças ao médico' : 'sem ganho do médico') + '</small></div></li>').join('') + '</ul>' +
          (saved > 0 ? '<p class="muted">O médico corta ' + count(saved, 'dia', 'dias') + ' de tratamento dos lesionados atuais.</p>' : '') : '<p class="empty">Nenhum jogador lesionado.</p>') + '</section>' +
        '<section class="panel"><h3>Atenção</h3>' + (returning.length || tired.length ? '<ul class="ct-list">' + returning.map(player => '<li><b>' + esc(player.name) + '</b><span>Voltando de lesão: treina com metade da carga</span></li>').join('') +
          tired.map(player => '<li><b>' + esc(player.name) + '</b><span>Energia em ' + player.fitness + '%: mais risco e menos rendimento</span></li>').join('') + '</ul>' : '<p class="empty">Ninguém em readaptação ou esgotado.</p>') + '</section></div></div>';
    }

    /* ---------- visão geral ---------- */
    function summary(report) {
      const up = report.days.flatMap(day => day.up);
      const fact = (name, [before, after]) => '<span>' + name + ' <b>' + decimals.format(before) + ' → ' + decimals.format(after) + '</b></span>';
      return '<div class="head-facts">' + fact('Energia', report.energy) + fact('Condicionamento', report.cond) + fact('Entrosamento', report.cohesion) + '</div>' +
        (up.length ? '<ul class="ct-list">' + up.map(([, name, skill]) => '<li><b>' + esc(name) + '</b><span class="positive">Evoluiu para ' + F(skill) + '</span></li>').join('') + '</ul>' : '<p class="muted">Ninguém subiu de força, mas o progresso dos treinos ficou guardado.</p>');
    }
    function overview(career, club) {
      const trained = V2.weekTrained(career, club), matches = matchesOf(career, club), next = [...matches.keys()].sort((a, b) => a - b)[0], match = next && matches.get(next)[0];
      const rival = match && V2.team(career, match.home === club.id ? match.away : match.home), last = club.ct.last;
      const rising = club.players.filter(player => player.tp > 0 && player.tp < 100).sort((a, b) => b.tp - a.tp).slice(0, 6);
      const fact = (label, value, max, kind, help) => '<div class="panel ct-fact" title="' + esc(help) + '"><small>' + label + '</small><b><span data-ct-count="' + Math.round(value) + '">' + Math.round(value) + '</span>' + (max === 100 ? '%' : '<i>/' + max + '</i>') + '</b>' + meter(value / max * 100, kind) + '<p class="ct-help">' + esc(help) + '</p></div>';
      const injured = club.players.filter(player => player.injury > 0).length;
      const place = (key, name, text, target) => '<button type="button" class="ct-place" data-action="ct-tab" data-value="' + target + '">' + art(key, '') + '<span><b>' + name + '</b><small>' + text + '</small></span></button>';
      return guide() + '<section class="ct-hero">' + art('hero', 'Centro de treinamento com campos iluminados', 'ct-hero-art') + '<div><small>' + (match ? 'Próxima partida · ' + dayLabel(dateOf(career, next, V2.roundDays(career) - 1)) : 'Temporada ' + career.year) + '</small><h2>' +
        (rival ? esc(rival.name) + ' <span>' + (match.home === club.id ? 'em casa' : 'fora') + '</span>' : 'Sem partidas marcadas') + '</h2><p>' + (trained ? 'Os treinos até a partida já foram feitos.' : 'Os treinos acontecem quando você joga a rodada. Para rever a escalação depois deles, treine antes.') + '</p>' +
        btn(trained ? 'Treinos feitos' : 'Treinar agora', 'train', '', 'primary', trained || career.complete) + '</div></section>' +
        '<div class="ct-facts">' + fact('Energia média', average(club), 100, 'good', 'Abaixo de 70% o jogador rende menos e se machuca mais. Descanso e recuperação devolvem energia.') +
        fact('Condicionamento', club.ct.cond, 100, '', 'Sobe com o treino físico e faz o elenco se cansar menos nos jogos.') +
        fact('Entrosamento', club.cohesion || 0, 48, 'info', 'Cresce com treinos coletivos e jogando junto. Time entrosado executa melhor.') +
        '<div class="panel ct-fact"><small>Lesionados</small><b><span data-ct-count="' + injured + '">' + injured + '</span></b>' + btn('Ver departamento médico', 'ct-tab', 'medico', 'small') + '<p class="ct-help">Um bom médico encurta a recuperação.</p></div></div>' +
        weekRow(career, club, career.week, matches) +
        '<div class="ct-cols"><section class="panel"><h3>Última semana de treinos</h3>' + (last ? summary(last) : '<p class="muted">O primeiro resultado aparece depois da próxima rodada.</p>') + '</section>' +
        '<section class="panel"><h3>Mais perto de evoluir</h3>' + (rising.length ? '<ul class="ct-rising">' + rising.map(player => '<li><b>' + esc(player.name) + '</b><small>' + esc(player.pos || player.position) + ' · ' + F(player.skill) + '</small>' + meter(player.tp, 'good') + '</li>').join('') + '</ul>' : '<p class="muted">Os treinos de posição enchem a barra de cada jogador. Cheia, ela vale +1 de força.</p>') + '</section></div>' +
        '<div class="ct-places">' + place('campo', 'Campos de treinamento', 'Planeje cada dia', 'calendario') + place('academia', 'Academia', 'Condicionamento em ' + Math.round(club.ct.cond) + '%', 'calendario') +
        place('comissao', 'Comissão técnica', money(V2.staffCost(club)) + ' por rodada', 'comissao') + place('clinica', 'Departamento médico', count(injured, 'lesionado', 'lesionados'), 'medico') + '</div>';
    }
    // Guia de primeiros passos na visão geral: pode ser escondido e reaberto pelo botão "Como funciona?".
    function guideOn() { try { return localStorage.getItem(GUIDE) !== 'off'; } catch { return true; } }
    function guide() {
      if (!guideOn()) return '';
      const step = (n, title, text, target) => '<li><span class="ct-step">' + n + '</span><div><b>' + title + '</b><small>' + text + '</small>' + (target ? btn(target[0], 'ct-tab', target[1], 'small') : '') + '</div></li>';
      return '<section class="panel ct-guide"><header><h3>Como o CT funciona</h3>' + btn('Entendi, esconder', 'ct-guide', 'off', 'small') + '</header><ol>' +
        step(1, 'Planeje os treinos', 'Cada dia até a partida tem um treino. O plano automático já cuida disso; toque num dia para escolher outro.', ['Abrir calendário', 'calendario']) +
        step(2, 'Monte a comissão', 'Médico, preparador físico e auxiliar técnico multiplicam o efeito dos treinos e cuidam do elenco.', ['Ver comissão', 'comissao']) +
        step(3, 'Jogue a rodada', 'Os treinos acontecem antes do jogo. Para rever a escalação depois deles, use "Treinar agora".', null) +
        step(4, 'Acompanhe a evolução', 'Treino de posição enche a barra de cada jogador. Barra cheia vale +1 de força.', null) + '</ol></section>';
    }
    function view(career, club) {
      // Nas telas estreitas a faixa de abas rola: a aba aberta fica sempre à vista.
      queueMicrotask(() => {
        const open = document.querySelector('.ct-page .tabs .on'), strip = open?.parentElement;
        if (strip && strip.scrollWidth > strip.clientWidth) strip.scrollLeft = open.offsetLeft - strip.offsetLeft - (strip.clientWidth - open.offsetWidth) / 2;
      });
      const pages = { geral: overview, calendario: calendar, comissao: staffView, mercado: marketView, medico: medical };
      return '<div class="ct-page"><div class="board-head"><h1>CT <small>Centro de Treinamento</small>' + (guideOn() ? '' : btn('Como funciona?', 'ct-guide', 'on', 'small ct-howto')) + '</h1><div class="tabs">' + Object.entries(TABS).map(([id, name]) => btn(name, 'ct-tab', id, 'small' + (tab === id ? ' on' : ''), false, tab === id ? ' aria-current="page"' : '')).join('') + '</div></div>' +
        '<div class="ct-body" data-ct="' + tab + '">' + pages[tab](career, club) + '</div></div>';
    }

    /* ---------- animação da semana ---------- */
    function animated() { try { return localStorage.getItem(PREF) !== 'off'; } catch { return true; } }
    function setAnimated(on) { try { if (on) localStorage.removeItem(PREF); else localStorage.setItem(PREF, 'off'); } catch { /* preferência só desta sessão */ } }
    const calm = () => document.documentElement.dataset.calm === '1' || Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
    // Nada parte do invisível: num aparelho lento o conteúdo já nasce legível.
    function move(el, props, from, spring = 'snappy') {
      if (!umx || !el || calm()) return;
      try { umx.animate(el, props, { spring, from }); } catch { /* sem animação */ }
    }
    // Apresenta um relatório que já foi aplicado e salvo: pular ou fechar não muda nenhum efeito.
    function play(career, club, report, next = 'Continuar') {
      if (!report || !animated()) return Promise.resolve();
      return new Promise(resolve => {
        const size = report.days.length + 1, host = document.createElement('div');
        host.className = 'ct-play';
        host.setAttribute('role', 'dialog');
        host.setAttribute('aria-modal', 'true');
        host.setAttribute('aria-label', 'Semana de treinos');
        host.innerHTML = '<div class="ct-play-card"><header>' + crest(club, 'small') + '<div><b>' + esc(club.name) + '</b><small>Semana ' + report.week + ' · treinos até a partida</small></div><button type="button" class="button small" data-ct-skip>Pular</button></header>' +
          '<ol class="ct-strip" style="--days:' + size + '">' + report.days.map((day, i) => '<li><small>' + dayLabel(dateOf(career, report.week, i)) + '</small><b>' + esc(V2.trainings[day.focus].short) + '</b></li>').join('') + '<li class="ct-strip-match"><small>' + dayLabel(dateOf(career, report.week, size - 1)) + '</small><b>Partida</b></li></ol>' +
          '<div class="ct-stage" aria-live="polite"></div></div>';
        document.body.appendChild(host);
        const stage = host.querySelector('.ct-stage'), cells = [...host.querySelectorAll('.ct-strip li')], skip = host.querySelector('[data-ct-skip]'), back = document.activeElement;
        let timer = 0, done = false, ended = false;
        const finish = () => {
          if (ended) return;
          ended = true;
          clearTimeout(timer);
          removeEventListener('keydown', keys, true);
          host.remove();
          if (back?.isConnected) back.focus?.({ preventScroll: true });
          resolve();
        };
        const result = () => {
          if (done) return;
          done = true;
          clearTimeout(timer);
          cells.forEach((cell, i) => { cell.className = i < size - 1 ? 'done' : 'ct-strip-match on'; });
          skip.hidden = true;
          stage.innerHTML = '<div class="ct-result"><h2>Resultado da semana</h2>' + summary(report) + '<button type="button" class="button primary ct-next" data-ct-next>' + esc(next) + '<i></i></button></div>';
          move(stage.firstElementChild, { y: 0, opacity: 1 }, { y: 12, opacity: .5 });
          const button = stage.querySelector('[data-ct-next]');
          button.focus({ preventScroll: true });
          // Segue sozinho; encostar no cartão segura o resultado na tela.
          const hold = () => { clearTimeout(timer); button.classList.add('held'); };
          host.querySelector('.ct-play-card').addEventListener('pointermove', hold, { once: true });
          timer = setTimeout(finish, 3200);
        };
        const show = index => {
          if (done) return;
          if (index >= report.days.length) { result(); return; }
          const day = report.days[index], info = V2.trainings[day.focus];
          const facts = [['Energia', signed(day.energy), day.energy >= 0]];
          if (day.trained) facts.push(['Evolução', count(day.trained, 'jogador treinou', 'jogadores treinaram'), true]);
          if (day.cond) facts.push(['Condicionamento', signed(day.cond), true]);
          if (day.cohesion) facts.push(['Entrosamento', signed(day.cohesion), true]);
          day.up.forEach(([, name, skill]) => facts.push([name, 'subiu para ' + F(skill), true]));
          cells.forEach((cell, i) => { cell.className = (i < index ? 'done' : i === index ? 'on' : '') + (i === size - 1 ? ' ct-strip-match' : ''); });
          stage.innerHTML = '<div class="ct-scene">' + art(day.focus, info.name) + '<div><h2>' + esc(info.name) + '</h2><ul>' + facts.map(([name, value, good]) => '<li><span>' + esc(name) + '</span><b class="' + (good ? 'positive' : 'negative') + '">' + esc(value) + '</b></li>').join('') + '</ul></div></div>';
          move(stage.querySelector('.ct-art'), { scale: 1, opacity: 1 }, { scale: 1.04, opacity: .6 }, 'gentle');
          move(stage.querySelector('.ct-scene > div:last-child'), { x: 0, opacity: 1 }, { x: -10, opacity: .5 });
          move(cells[index], { scale: 1 }, { scale: 1.12 });
          timer = setTimeout(show, day.up.length ? 900 : 560, index + 1);
        };
        function keys(event) {
          if (!['Escape', 'Enter', ' ', 'Tab'].includes(event.key)) return;
          event.preventDefault();
          event.stopPropagation();
          if (event.key === 'Tab') { (done ? stage.querySelector('[data-ct-next]') : skip).focus(); return; }
          if (event.repeat) return;
          if (done) finish(); else result();
        }
        addEventListener('keydown', keys, true);
        skip.addEventListener('click', result);
        stage.addEventListener('click', event => { if (event.target.closest('[data-ct-next]')) finish(); });
        skip.focus({ preventScroll: true });
        move(host.querySelector('.ct-play-card'), { y: 0, scale: 1 }, { y: 16, scale: .98 });
        if (calm()) result(); else show(0);
      });
    }

    /* ---------- ações só de tela (as que mudam a carreira estão em app.js) ---------- */
    function local(action, value) {
      if (action !== 'ct-fire' && action !== 'ct-hire') confirming = '';
      if (action === 'ct-tab' && TABS[value]) { tab = value; picked = ''; }
      else if (action === 'ct-role' && V2.staffRoles[value]) { role = value; tab = 'mercado'; }
      else if (action === 'ct-page') { page += Number(value); picked = ''; }
      else if (action === 'ct-guide') { try { if (value === 'off') localStorage.setItem(GUIDE, 'off'); else localStorage.removeItem(GUIDE); } catch { /* só nesta sessão */ } tab = 'geral'; shownKey = ''; }
      else if (action === 'ct-day') { picked = picked === value ? '' : value; if (tab === 'geral') { tab = 'calendario'; page = 0; } }
    }
    // Contratar e demitir pedem um segundo clique no mesmo botão.
    function confirm(kind, value) {
      const key = kind + '|' + value;
      if (confirming === key) { confirming = ''; return true; }
      confirming = key;
      return false;
    }
    function reset() { picked = ''; page = 0; confirming = ''; }
    // Depois de desenhar: na troca de aba os cartões entram em cascata, os números contam e as barras enchem.
    // Redesenhos na mesma aba (escolher um dia, contratar) não repetem a animação.
    function afterRender() {
      const body = document.querySelector('.ct-body');
      if (!body) { shownKey = ''; return; }
      const key = tab + '|' + (tab === 'mercado' ? role : '') + '|' + page;
      if (key === shownKey) return;
      shownKey = key;
      if (!umx || calm()) return;
      const cards = [...body.querySelectorAll('.ct-guide, .ct-guide li, .ct-hero, .ct-fact, .ct-week, .ct-cols > *, .ct-place, .ct-staff, .ct-pro, .ct-clinic, .ct-cases > *, .ct-picker, .ct-legend')].slice(0, 36);
      cards.forEach((el, i) => { try { umx.animate(el, { y: 0, opacity: 1 }, { spring: 'gentle', from: { y: 12, opacity: .35 }, delay: Math.min(i, 14) * 40 }); } catch { /* sem animação */ } });
      body.querySelectorAll('.ct-meter i').forEach((el, i) => el.animate?.([{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], { duration: 900, delay: 120 + i * 30, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards' }));
      const counters = [...body.querySelectorAll('[data-ct-count]')], start = performance.now() + 150;
      if (!counters.length) return;
      const tick = now => {
        const t = Math.max(0, Math.min(1, (now - start) / 900)), e = 1 - Math.pow(1 - t, 3);
        for (const el of counters) if (el.isConnected) el.textContent = Math.round(Number(el.dataset.ctCount) * e);
        if (t < 1 && counters[0].isConnected) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    }
    return { view, play, local, confirm, reset, setAnimated, afterRender, open(id) { if (TABS[id]) tab = id; } };
  }
  return { create };
})();
