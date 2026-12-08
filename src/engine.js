'use strict';

globalThis.V2 = (() => {
  // Motor de partidas do BRASFC original (vendor/brasfc-motor → src/motor-brasfc.js).
  const M = globalThis.BRASFC_MOTOR || (typeof require === 'function' ? require('./motor-brasfc.js') : null);
  if (!M) throw Error('Motor do BRASFC não carregado.');
  const YEAR = 2026;
  const positions = ['GOL', 'DEF', 'MEI', 'ATA'];
  // Formações, mentalidades e estilos são os do motor original (com as posições de cada slot).
  const formations = Object.fromEntries(M.FORMATION_IDS.map(id => {
    const sector = { GOL: 0, LD: 1, ZAG: 1, LE: 1, VOL: 2, MC: 2, MEI: 2, PD: 3, PE: 3, ATA: 3 };
    const counts = [0, 0, 0, 0];
    M.FORMATIONS[id].forEach(slot => counts[sector[slot.position]]++);
    return [id, counts];
  }));
  const slots = id => (ensureFormation(id) ? M.FORMATIONS[id] : M.FORMATIONS['4-4-2']).map(slot => ({ ...slot }));
  const mentalities = Object.fromEntries(M.MENTALITIES.map(id => [id, M.MENTALITY_LABELS[id]]));
  const playStyles = Object.fromEntries(M.STYLES.map(id => [id, M.STYLE_LABELS[id]]));
  const detailed = { GOL: 'Goleiro', LD: 'Lateral direito', ZAG: 'Zagueiro', LE: 'Lateral esquerdo', VOL: 'Volante', MC: 'Meio-campista', MEI: 'Meia ofensivo', PD: 'Ponta direita', PE: 'Ponta esquerda', ATA: 'Atacante' };
  const coarseOf = { GOL: 'GOL', LD: 'DEF', ZAG: 'DEF', LE: 'DEF', VOL: 'MEI', MC: 'MEI', MEI: 'MEI', PD: 'ATA', PE: 'ATA', ATA: 'ATA' };
  const detailCycle = { GOL: ['GOL'], DEF: ['ZAG', 'LD', 'ZAG', 'LE'], MEI: ['VOL', 'MC', 'MEI', 'MC'], ATA: ['ATA', 'PD', 'ATA', 'PE'] };
  const countries = {
    BRA: 'Brasil', ARG: 'Argentina', ENG: 'Inglaterra', ESP: 'Espanha', FRA: 'França',
    ITA: 'Itália', GER: 'Alemanha', POR: 'Portugal', NED: 'Países Baixos', MEX: 'México',
    USA: 'Estados Unidos', URU: 'Uruguai', COL: 'Colômbia', CHI: 'Chile', JPN: 'Japão',
    KOR: 'Coreia do Sul', SCO: 'Escócia', BEL: 'Bélgica', TUR: 'Turquia', SUI: 'Suíça',
    AUT: 'Áustria', RSA: 'África do Sul', EGY: 'Egito', MAR: 'Marrocos', AUS: 'Austrália',
    POL: 'Polônia', IRL: 'Irlanda', NIR: 'Irlanda do Norte', WAL: 'País de Gales', NOR: 'Noruega',
    SWE: 'Suécia', FIN: 'Finlândia', DEN: 'Dinamarca', ISL: 'Islândia', GRE: 'Grécia', CZH: 'Tchéquia',
    CZE: 'Tchéquia', SVK: 'Eslováquia', SVN: 'Eslovênia', CRO: 'Croácia', SRB: 'Sérvia', BIH: 'Bósnia e Herzegovina',
    MNE: 'Montenegro', ROU: 'Romênia', HUN: 'Hungria', RUS: 'Rússia', UKR: 'Ucrânia', GEO: 'Geórgia',
    CHN: 'China', KSA: 'Arábia Saudita', VIE: 'Vietnã', UAE: 'Emirados Árabes Unidos', IRN: 'Irã',
    IRQ: 'Iraque', THA: 'Tailândia', IDN: 'Indonésia', NZL: 'Nova Zelândia', TUN: 'Tunísia',
    ALG: 'Argélia', ANG: 'Angola', CMR: 'Camarões', GHA: 'Gana', NGA: 'Nigéria', CIV: 'Costa do Marfim',
    SEN: 'Senegal', CGO: 'República do Congo', COD: 'RD Congo', CAN: 'Canadá', CRC: 'Costa Rica',
    JAM: 'Jamaica', PAN: 'Panamá', PAR: 'Paraguai', BOL: 'Bolívia', ECU: 'Equador', PER: 'Peru', VEN: 'Venezuela'
  };
  const cities = {
    BRA: ['Capibaribe', 'Ponta Verde', 'Serra Clara', 'Vale do Ipojuca', 'Rio das Pedras', 'Santa Aurora', 'Porto Canavial', 'Vila do Sol'],
    ARG: ['Santa Brisa', 'Puente del Sur', 'Valle del Plata', 'Puerto Lucero', 'Sierra Serena', 'Campo Alto', 'Río Claro', 'Monte Dorado'],
    ENG: ['Brookhaven', 'Kingsmere', 'Northford', 'Whitestone', 'Elmswich', 'Bellwick', 'Oakmarsh', 'Westglen'],
    ESP: ['Puerto Oliva', 'Ribera Clara', 'Sierra Alta', 'Monte Azul', 'Loma del Mar', 'Valle Verde', 'Villa Candela', 'Costa Serena'],
    FRA: ['Mont-Laurier', 'Rochebrune', 'Val d’Orme', 'Port Lumier', 'Bois-Rosier', 'Clairval', 'Saint-Rivage', 'Bellecour'],
    ITA: ['Vallechiara', 'Porto Olivo', 'Montecorvo', 'Ponteverde', 'Riva Dorata', 'Colle Azzurro', 'Roccaluna', 'Borgo Lume'],
    GER: ['Eichenburg', 'Neufeld', 'Grünbach', 'Hohenmarkt', 'Lindenfurt', 'Steintal', 'Silberau', 'Wolkenheim'],
    POR: ['Monte do Tejo', 'Vila do Cedro', 'Porto de Areia', 'Ribeira Alta', 'Serra de Luz', 'Costa de Prata', 'Vale do Mosteiro', 'Campo das Flores'],
    NED: ['Linderdam', 'Westermeer', 'Houtwijk', 'Nieuwveen', 'Oosthaven', 'Steenbrug', 'Veldpoort', 'Zilverhoek'],
    MEX: ['Puerto Nopal', 'Sierra del Sol', 'Valle Ámbar', 'Monte Cobalto', 'Agua Serena', 'Piedra Clara', 'Loma del Águila', 'Santa Dalia']
  };
  const given = ['Caio','Davi','Matías','Nicolás','Theo','Liam','Enzo','Luca','Hugo','Iker','Louis','Téo','Finn','Elias','Diogo','Rui','Milo','Sven','Ángel','Diego','Noah','Gael','Samuel','Danilo'];
  const family = ['Almeida','Ribeiro','Paredes','Suárez','Mason','Blake','Conti','Ricci','Vega','Soler','Moreau','Bernard','Bauer','Klein','Sousa','Moura','Bakker','de Vries','Ibarra','Ortega','Ramos','Mota','Cruz','Hernández'];
  const palette = ['#1c7f6c', '#4556ac', '#a23d56', '#996826', '#2866a0', '#753fa3', '#b14e29', '#437c42'];
  const clubStyles = {
    BRA: ['AC','União','EC','Esporte Clube','Atlético','Sport','FC','Grêmio'],
    ARG: ['CA','Deportivo','Atlético','Unión','FC','Sportivo','Club','Academia'],
    ENG: ['AFC','Rovers','FC','Athletic','Town','United','City','Wanderers'],
    ESP: ['CF','Unión','Deportivo','Atlético','Sporting','CD','Racing','FC'],
    FRA: ['FC','Union','AS','Olympique','Stade','Racing','Sporting','Étoile'],
    ITA: ['AC','Calcio','FC','Sportiva','US','Unione','Atletico','Polisportiva'],
    GER: ['FC','SV','TSV','VfB','SC','Eintracht','VfL','Fortuna'],
    POR: ['AC','União','FC','Desportivo','Atlético','Sporting','SC','Vitória'],
    NED: ['FC','SV','VV','Racing','Sportclub','United','ASV','Sporting'],
    MEX: ['CF','Unión','CD','Atlético','Deportivo','Club','FC','Real']
  };

  // Táticas antigas do V2 (estilo único) convertidas para mentalidade + estilo do motor original.
  const legacyStyles = {
    Equilibrada: ['equilibrada', 'posse'], Ofensiva: ['ofensiva', 'vertical'], Defensiva: ['defensiva', 'contra-ataque'],
    'Contra-ataque': ['cautelosa', 'contra-ataque'], 'Posse de bola': ['equilibrada', 'posse'], 'Pressão alta': ['ofensiva', 'pressao'], 'Jogo direto': ['equilibrada', 'bola-longa']
  };
  const attributeKeys = ['gol', 'def', 'arm', 'fin', 'vel', 'tec', 'pas'];
  const attributeNames = { gol: 'Goleiro', def: 'Desarme', arm: 'Armação', fin: 'Finalização', vel: 'Velocidade', tec: 'Técnica', pas: 'Passe' };
  // Resumo de 7 colunas (tela de elenco) calculado dos 27 atributos do motor original.
  const summary = {
    gol: ['reflexos', 'posicionamentoGol', 'defesa', 'saidas', 'jogoAereo'], def: ['desarme', 'posicionamento', 'antecipacao', 'concentracao'],
    arm: ['visao', 'passe', 'decisoes', 'trabalhoEquipe'], fin: ['finalizacao', 'compostura', 'cabeceio'], vel: ['velocidade', 'aceleracao', 'agilidade'],
    tec: ['tecnica', 'drible', 'dominio'], pas: ['passe', 'cruzamento', 'visao']
  };
  const engineCache = new Map();
  // Atributos completos do motor (27, escala 1–99), gerados pelo próprio gerador do BRASFC a partir de
  // id, posição e força: determinísticos e fora do save, então evoluem junto com a força do atleta.
  function engineProfile(player) {
    const pos = player.pos || detailCycle[player.position]?.[0] || 'MC';
    const key = player.id + '|' + pos + '|' + player.skill;
    let profile = engineCache.get(key);
    if (!profile) {
      const rng = M.createRng(M.deriveSeed(hash(player.id), 'atributos'));
      const { attributes, archetype } = M.generateAttributes(pos, clamp(player.skill, 1, 99), rng);
      profile = { pos, attributes, archetype, overall: M.computeOverall(attributes, pos) };
      if (engineCache.size > 20000) engineCache.clear();
      engineCache.set(key, profile);
    }
    return profile;
  }
  function attributes(player) {
    const { attributes: all, pos } = engineProfile(player);
    const values = Object.fromEntries(attributeKeys.map(key => [key, Math.round(summary[key].reduce((total, name) => total + all[name], 0) / summary[key].length)]));
    const side = pos === 'LE' || pos === 'PE' ? 'E' : pos === 'LD' || pos === 'PD' ? 'D' : (hash(player.id + '|pe') % 4 === 3 ? 'A' : 'D');
    const best = M.ALL_ATTRIBUTES.filter(name => pos === 'GOL' ? M.GOALKEEPING.includes(name) : !M.GOALKEEPING.includes(name))
      .sort((a, b) => all[b] - all[a]).slice(0, 2).map(name => M.ATTRIBUTE_LABELS[name]);
    return { ...values, side, traits: best, all, pos };
  }
  function clamp(n, min, max) { return Math.max(min, Math.min(max, n)); }
  function hash(value) {
    let result = 2166136261;
    for (const ch of String(value)) result = Math.imul(result ^ ch.charCodeAt(0), 16777619);
    return result >>> 0;
  }
  function random(seed) {
    let state = hash(seed);
    return () => {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
      return state / 4294967296;
    };
  }
  function countryName(code) {
    return countries[code] || code;
  }
  function fictionalPlayer(clubId, index, strength, position) {
    const rng = random(clubId + '|elenco|' + index);
    const skill = clamp(Math.round(strength + rng() * 19 - 9), 35, 91);
    return {
      id: clubId + ':j' + index, name: given[Math.floor(rng() * given.length)] + ' ' + family[Math.floor(rng() * family.length)],
      position, age: 18 + Math.floor(rng() * 15), skill, potential: 3 + Math.floor(rng() * 6),
      fitness: 100, goals: 0, salary: Math.round(skill * skill * 2.8 / 100) * 100
    };
  }
  function defaultCatalog() {
    const clubs = {};
    const leagues = {};
    Object.entries(cities).forEach(([country, places], countryIndex) => {
      leagues[country] = { country, name: countryName(country), divisions: [
        { number: 1, name: 'Primeira Divisão', size: 8, relegated: 2, twoRounds: true },
        { number: 2, name: 'Segunda Divisão', size: 8, relegated: 0, twoRounds: true }
      ] };
      for (let division = 1; division <= 2; division++) {
        places.forEach((city, index) => {
          const id = country.toLowerCase() + '-' + division + '-' + (index + 1);
          const short = clubStyles[country][(index + (division - 1) * 3) % 8];
          const strength = 69 - (division - 1) * 11 + (index % 5) + (countryIndex % 3);
          const name = country === 'ENG' ? city + ' ' + short : short + ' ' + city;
          const roster = [2, 7, 8, 5].flatMap((count, pos) => Array(count).fill(positions[pos]));
          clubs[id] = {
            id, country, division, name, city, stadium: 'Estádio ' + city, strength, color: palette[index],
            players: roster.map((pos, playerIndex) => fictionalPlayer(id, playerIndex, strength, pos))
          };
        });
      }
    });
    return { name: 'Banco BRASFC V2', version: '2026.1', source: 'Clubes e jogadores fictícios', clubs, leagues };
  }
  // Tabela de Berger (de Werra): mando alternado, no máximo dois jogos seguidos em casa ou fora.
  // O returno começa pela 2ª rodada do turno, sem repetir de imediato o último confronto.
  function roundRobin(ids, twoRounds = true) {
    if (ids.length < 2) return [];
    const list = [...ids];
    if (list.length % 2) list.push(null);
    const n = list.length, m = n - 1, rounds = [];
    for (let r = 0; r < m; r++) {
      const pairs = [];
      const fixed = [list[n - 1], list[r]];
      pairs.push(r % 2 === 0 ? fixed : [fixed[1], fixed[0]]);
      for (let k = 1; k < n / 2; k++) {
        const a = list[(r + k) % m], b = list[(r - k + m) % m];
        pairs.push(k % 2 === 1 ? [a, b] : [b, a]);
      }
      rounds.push(pairs.filter(([a, b]) => a && b));
    }
    if (!twoRounds) return rounds;
    const back = rounds.length > 2 ? [...rounds.slice(1), rounds[0]] : rounds;
    return [...rounds, ...back.map(pairs => pairs.map(([a, b]) => [b, a]))];
  }
  function resetTable(ids) {
    return Object.fromEntries(ids.map(id => [id, { id, games: 0, wins: 0, draws: 0, losses: 0, gf: 0, ga: 0, points: 0 }]));
  }
  function sortTable(rows, clubs) {
    return Object.values(rows).sort((a, b) => b.points - a.points || b.wins - a.wins ||
      (b.gf - b.ga) - (a.gf - a.ga) || b.gf - a.gf || clubs[a.id].name.localeCompare(clubs[b.id].name, 'pt-BR'));
  }
  function arrangeSeason(state) {
    const groups = {};
    for (const club of Object.values(state.clubs)) {
      const id = club.country + '-' + club.division;
      (groups[id] ||= []).push(club.id);
    }
    state.leagues = {};
    state.cups = {};
    state.fixtures = [];
    state.results = [];
    state.week = 1;
    state.activeCoach = 0;
    state.ready = [];
    state.complete = false;
    let lastWeek = 1;
    for (const [id, ids] of Object.entries(groups)) {
      const club = state.clubs[ids[0]];
      const definition = state.definitions[club.country];
      const division = definition.divisions.find(item => item.number === club.division);
      state.leagues[id] = { id, country: club.country, division: club.division, name: division.name, table: resetTable(ids), relegated: division.relegated };
      state.leagues[id].tv = leagueTv(state, state.leagues[id]);
      const rounds = roundRobin(ids, division.twoRounds);
      rounds.forEach((pairs, index) => {
        pairs.forEach(([home, away]) => state.fixtures.push({ id: id + '-' + index + '-' + home, home, away, week: index + 1, comp: id }));
      });
      lastWeek = Math.max(lastWeek, rounds.length);
    }
    const cupConfig = state.countries.map(code => [code, 'Copa · ' + state.definitions[code].name,
      Object.values(state.clubs).filter(club => club.country === code).map(club => club.id)]);
    if (state.countries.length > 1) {
      const qualifiers = state.qualifiers?.filter(id => state.clubs[id]) ||
        state.countries.flatMap(code => Object.values(state.clubs).filter(club => club.country === code && club.division === 1)
          .sort((a, b) => b.strength - a.strength).slice(0, 2).map(club => club.id));
      cupConfig.push(['INT', 'Taça das Nações · Clubes', qualifiers]);
    }
    const leagueRounds = lastWeek;
    const cupRounds = {};
    for (const [code, name, ids] of cupConfig) {
      if (ids.length < 2) continue;
      const rng = random(state.seed + '|' + state.year + '|' + code);
      const teams = ids.map(id => [id, rng()]).sort((a, b) => a[1] - b[1]).map(item => item[0]);
      cupRounds[code] = Math.ceil(Math.log2(teams.length));
      state.cups[code] = { id: code, name, teams, stage: 0, weeks: [], champion: null };
    }
    // Calendário: as copas têm datas próprias entre as rodadas da liga (como no Brasfoot). As copas
    // nacionais dividem as mesmas datas, com as finais alinhadas; a copa internacional tem as suas e
    // decide o título depois da última rodada da liga.
    const national = Math.max(0, ...Object.entries(cupRounds).filter(([code]) => code !== 'INT').map(([, n]) => n));
    const international = cupRounds.INT || 0;
    const slots = [];
    for (let s = 0; s < national; s++) slots.push({ pos: Math.floor((s + 1) * leagueRounds / (national + 1)), order: 0, kind: 'nat', stage: s });
    for (let s = 0; s < international; s++) slots.push({ pos: s === international - 1 ? leagueRounds : Math.max(1, Math.round((s + 1) * leagueRounds / international)), order: 1, kind: 'int', stage: s });
    for (let r = 0; r < leagueRounds; r++) slots.push({ pos: r, order: 2, kind: 'league', stage: r });
    slots.sort((x, y) => x.pos - y.pos || x.order - y.order);
    const leagueWeek = [], natWeek = [], intWeek = [];
    slots.forEach((slot, index) => { ({ league: leagueWeek, nat: natWeek, int: intWeek })[slot.kind][slot.stage] = index + 1; });
    for (const fixture of state.fixtures) fixture.week = leagueWeek[fixture.week - 1];
    for (const [code, rounds] of Object.entries(cupRounds)) {
      state.cups[code].weeks = code === 'INT' ? intWeek.slice() : natWeek.slice(national - rounds);
    }
    lastWeek = slots.length;
    // Mundial de Clubes: campeões da temporada em campo neutro, nas últimas semanas (oito clubes com
    // mais de um país, quatro com um só). Os participantes só são conhecidos ao fim das outras disputas.
    const worldRounds = state.countries.length > 1 ? 3 : 2;
    state.mundial = { weeks: Array.from({ length: worldRounds }, (_, i) => lastWeek + 1 + i), size: 2 ** worldRounds };
    lastWeek += worldRounds;
    state.lastWeek = lastWeek;
    state.news = [];
    return state;
  }
  function createCareer(catalog, selected, coaches, seed = Date.now()) {
    const active = [...new Set(selected)].filter(code => catalog.leagues[code]);
    const clubs = Object.fromEntries(Object.entries(catalog.clubs).filter(([, club]) => active.includes(club.country)));
    if (!active.length || !Object.keys(clubs).length || !coaches.length || coaches.length > 4) throw Error('Selecione os países e cadastre de um a quatro treinadores.');
    if (new Set(coaches.map(coach => coach.clubId)).size !== coaches.length ||
        coaches.some(coach => !clubs[coach.clubId] || !coach.name.trim())) throw Error('Dê um nome e escolha um clube diferente para cada treinador.');
    const state = {
      schema: 1, seed, year: YEAR, countries: active, definitions: structuredClone(catalog.leagues),
      catalogName: catalog.name, clubs: structuredClone(clubs), history: [], qualifiers: null,
      coaches: coaches.map(coach => ({ name: coach.name.trim(), clubId: coach.clubId })),
      latest: null, marketLedger: [], news: []
    };
    for (const club of Object.values(state.clubs)) {
      const budget = Math.round(club.strength ** 2 * (club.division === 1 ? 2050 : 1300));
      // O treinador começa na formação padrão do clube, a mesma mostrada no seletor de time.
      Object.assign(club, { budget, lastTrainingWeek: 0, tactic: { formation: defaultFormation(club), mentality: 'equilibrada', style: 'posse', intensity: 'Normal', starters: [] }, finances: [] });
    }
    return arrangeSeason(prepareState(state));
  }
  /* ---------- elenco, tática e escalação (motor original) ---------- */
  const aiProfiles = Object.keys(M.COACH_PROFILES);
  // Distribui as posições detalhadas do motor (ZAG/LD/LE, VOL/MC/MEI, ATA/PD/PE) dentro de cada setor.
  function assignPositions(club) {
    const used = { GOL: 0, DEF: 0, MEI: 0, ATA: 0 };
    for (const player of club.players) {
      if (player.pos && coarseOf[player.pos] === player.position) { used[player.position]++; continue; }
      const cycle = detailCycle[player.position] || detailCycle.MEI;
      player.pos = cycle[used[player.position]++ % cycle.length];
    }
  }
  // Perfil de treinador e formação "padrão" de cada clube (os mesmos que a IA usa no comando dele).
  function clubProfile(club) { return M.COACH_PROFILES[aiProfiles[hash(club.id + '|perfil') % aiProfiles.length]]; }
  function defaultFormation(club) {
    const profile = clubProfile(club);
    return profile.formations[hash(club.id + '|formacao') % profile.formations.length];
  }
  // Prévia de um clube para o seletor de time: formação padrão, onze titulares e força por setor.
  function previewClub(club) {
    const copy = { ...club, players: club.players.map(player => ({ ...player })) };
    assignPositions(copy);
    const formation = defaultFormation(club);
    copy.tactic = { formation, starters: [] };
    const shape = slots(formation);
    const eleven = lineUp(copy).map((player, i) => ({ player, slot: shape[i] }));
    const sector = { LD: 'DEF', ZAG: 'DEF', LE: 'DEF', VOL: 'MEI', MC: 'MEI', MEI: 'MEI', PD: 'ATA', PE: 'ATA', ATA: 'ATA' };
    const ratings = {};
    for (const key of ['ATA', 'MEI', 'DEF']) {
      const group = eleven.filter(item => sector[item.slot.position] === key);
      ratings[key] = group.length ? Math.round(group.reduce((sum, item) => sum + item.player.skill, 0) / group.length) : 0;
    }
    return { formation, eleven, ratings };
  }
  // Força rápida de um clube (os melhores por setor: 1 goleiro, 4 defensores, 4 meias e 2 atacantes), para comparar clubes.
  function clubRating(club) {
    const need = { GOL: 1, DEF: 4, MEI: 4, ATA: 2 };
    const best = Object.entries(need).flatMap(([position, count]) =>
      club.players.filter(player => player.position === position).map(player => player.skill).sort((a, b) => b - a).slice(0, count));
    return best.length ? best.reduce((sum, value) => sum + value, 0) / best.length : 0;
  }
  function normalizeTactic(tactic, club, human) {
    const t = tactic || {};
    if (!M.MENTALITIES.includes(t.mentality)) {
      const [mentality, style] = legacyStyles[t.mentality] || legacyStyles.Equilibrada;
      t.mentality = mentality;
      t.style = M.STYLES.includes(t.style) ? t.style : style;
    }
    if (!M.STYLES.includes(t.style)) t.style = 'posse';
    if (!ensureFormation(t.formation)) t.formation = '4-4-2';
    if (!human) { delete t.grid; delete t.bench; }
    if (![0, 1, 2, 3].includes(t.corridor)) t.corridor = 0;
    if (!['Baixa', 'Normal', 'Alta'].includes(t.intensity)) t.intensity = 'Normal';
    if (!Array.isArray(t.starters)) t.starters = [];
    if (!human && !t.coach) {
      // Treinador da IA com perfil próprio (os sete perfis do BRASFC): diversidade tática entre os clubes.
      const profile = clubProfile(club);
      Object.assign(t, { coach: profile.id, formation: defaultFormation(club), mentality: profile.mentality, style: profile.style });
    }
    return t;
  }
  // Prepara um save (novo ou antigo) para o motor: posições detalhadas, tática completa, campos de jogo.
  function prepareState(state) {
    const humans = new Set((state.coaches || []).map(coach => coach.clubId));
    for (const club of Object.values(state.clubs)) {
      assignPositions(club);
      club.tactic = normalizeTactic(club.tactic, club, humans.has(club.id));
      if (humans.has(club.id)) delete club.tactic.coach;
      for (const player of club.players) {
        player.injury ||= 0;
        player.ban ||= 0;
        player.yellows ||= 0;
        player.assists ||= 0;
        player.apps ||= 0;
        player.ratingSum ||= 0;
        if (!(player.contract >= 1)) player.contract = 1 + hash(player.id + '|contrato') % 4;
      }
    }
    for (const league of Object.values(state.leagues || {})) if (!league.tv) league.tv = leagueTv(state, league);
    // Base, aposentadoria, emprego e empréstimos (saves antigos recebem os campos e a primeira peneira).
    const fresh = !state.peneira;
    ensureCareerFields(state);
    if (fresh) for (const club of Object.values(state.clubs)) openPeneira(state, club, humans.has(club.id));
    state.engine = M.ENGINE_VERSION;
    return state;
  }
  // Suspensão por competição: a liga usa ban/yellows; cada copa tem a sua contagem (cupBans/cupYellows).
  function cupKey(fixture) { return fixture && fixture.cup ? fixture.comp : null; }
  function banFor(player, fixture) { const key = cupKey(fixture); return key ? (player.cupBans?.[key] || 0) : player.ban; }
  function available(player, fixture = null) { return !player.injury && !banFor(player, fixture); }
  function squadPlayer(player, index) {
    const profile = engineProfile(player);
    const parts = player.name.split(' ');
    return { id: player.id, name: player.name, shortName: parts[parts.length - 1] || player.name, number: index + 1, position: profile.pos, age: player.age,
      overall: player.skill, potential: player.potential, condition: player.fitness, attributes: profile.attributes };
  }
  // Onze em ordem de slot da formação. Titulares escolhidos pelo treinador vão para o melhor slot
  // (algoritmo húngaro do BRASFC); vagas abertas por lesão, suspensão ou venda são preenchidas pelo
  // melhor disponível. Sem escolha, é o "melhor 11" do motor original.
  function lineUp(club, fixture = null) {
    const pool = club.players.filter(player => available(player, fixture));
    const squad = pool.map(squadPlayer);
    const byId = new Map(pool.map(player => [player.id, player]));
    // Escalação em grade: cada titular joga na vaga em que o treinador o colocou; vaga vazia ou de quem está
    // fora (lesão, suspensão, venda) recebe o reserva que mais rende nela, pela conta do motor.
    if (club.tactic.grid && String(club.tactic.formation).startsWith('grade:') && ensureFormation(club.tactic.formation)) {
      const shape = M.FORMATIONS[club.tactic.formation];
      const ids = gridOrder(Object.keys(club.tactic.grid)).map(key => byId.has(club.tactic.grid[key]) ? club.tactic.grid[key] : '');
      ids.forEach((id, slot) => {
        if (id) return;
        const pick = squad.filter(player => !ids.includes(player.id)).sort((a, b) => M.slotValue(b, shape[slot].position) - M.slotValue(a, shape[slot].position))[0];
        if (pick) ids[slot] = pick.id;
      });
      return ids.map(id => byId.get(id)).filter(Boolean);
    }
    const formation = M.FORMATIONS[club.tactic.formation] ? club.tactic.formation : '4-4-2';
    const chosen = squad.filter(player => club.tactic.starters.includes(player.id));
    let ids;
    if (chosen.length >= 11) ids = M.bestEleven(formation, chosen.slice(0, 11));
    else if (chosen.length) {
      ids = M.bestEleven(formation, chosen);
      const shape = M.FORMATIONS[formation];
      const rest = squad.filter(player => !ids.includes(player.id));
      ids.forEach((id, slot) => {
        if (id) return;
        const pick = rest.filter(player => !ids.includes(player.id)).sort((a, b) => M.slotValue(b, shape[slot].position) - M.slotValue(a, shape[slot].position))[0];
        if (pick) ids[slot] = pick.id;
      });
    } else ids = M.bestEleven(formation, squad);
    return ids.map(id => byId.get(id)).filter(Boolean);
  }
  /* ---------- escalação em grade (estilo Brasfoot) ---------- */
  // Vagas fixas do campo. Cada vaga tem a posição que o motor usa e a altura (y, 0 = gol adversário). Na mesma linha,
  // o x se ajusta à quantidade de vagas ocupadas, como nas formações do motor (dois zagueiros em 38/62, três em 30/50/70).
  // Grade igual à do Brasfoot: ATA×3; PE e PD; SA×3; MC×3; ME e MD; VOL×3; LE, ZAG×3 e LD; ZAG×3 recuados; GOL.
  const GRID = [
    ['gol', 'GOL', 'GOL', 'gol', 50, 92],
    ['zb-e', 'ZAG', 'ZAG', 'zb', 30, 83], ['zb-c', 'ZAG', 'ZAG', 'zb', 50, 84], ['zb-d', 'ZAG', 'ZAG', 'zb', 70, 83],
    ['le', 'LE', 'LE', 'lat', 12, 70], ['zag-e', 'ZAG', 'ZAG', 'zag', 30, 74], ['zag-c', 'ZAG', 'ZAG', 'zag', 50, 75], ['zag-d', 'ZAG', 'ZAG', 'zag', 70, 74], ['ld', 'LD', 'LD', 'lat', 88, 70],
    ['vol-e', 'VOL', 'VOL', 'vol', 28, 57], ['vol-c', 'VOL', 'VOL', 'vol', 50, 58], ['vol-d', 'VOL', 'VOL', 'vol', 72, 57],
    ['me', 'ME', 'PE', 'ala', 12, 47], ['md', 'MD', 'PD', 'ala', 88, 47],
    ['mc-e', 'MC', 'MC', 'mc', 28, 38], ['mc-c', 'MC', 'MC', 'mc', 50, 37], ['mc-d', 'MC', 'MC', 'mc', 72, 38],
    ['sa-e', 'SA', 'ATA', 'sa', 30, 27], ['sa-c', 'SA', 'ATA', 'sa', 50, 27], ['sa-d', 'SA', 'ATA', 'sa', 70, 27],
    ['pe', 'PE', 'PE', 'ponta', 13, 21], ['pd', 'PD', 'PD', 'ponta', 87, 21],
    ['ata-e', 'ATA', 'ATA', 'ata', 30, 15], ['ata-c', 'ATA', 'ATA', 'ata', 50, 14], ['ata-d', 'ATA', 'ATA', 'ata', 70, 15]
  ].map(([key, label, position, row, x, y]) => ({ key, label, position, row, x, y }));
  const GRID_KEY = Object.fromEntries(GRID.map(slot => [slot.key, slot]));
  const SPREAD = { zag: { 2: [38, 62] }, zb: { 2: [38, 62] }, vol: { 2: [38, 62] }, mc: { 2: [36, 64] }, sa: { 2: [40, 60] }, ata: { 2: [42, 58] } };
  // Formações prontas (seleção automática). As sete primeiras seguem, vaga a vaga, a ordem das formações do motor.
  const SHAPES = {
    '4-4-2': ['gol', 'ld', 'zag-d', 'zag-e', 'le', 'md', 'mc-d', 'mc-e', 'me', 'ata-d', 'ata-e'],
    '4-3-3': ['gol', 'ld', 'zag-d', 'zag-e', 'le', 'vol-c', 'mc-d', 'mc-e', 'pd', 'ata-c', 'pe'],
    '4-2-3-1': ['gol', 'ld', 'zag-d', 'zag-e', 'le', 'vol-d', 'vol-e', 'mc-d', 'mc-c', 'mc-e', 'ata-c'],
    '3-5-2': ['gol', 'zag-d', 'zag-c', 'zag-e', 'md', 'vol-c', 'mc-d', 'mc-e', 'me', 'ata-d', 'ata-e'],
    '5-3-2': ['gol', 'ld', 'zag-d', 'zag-c', 'zag-e', 'le', 'mc-d', 'vol-c', 'mc-e', 'ata-d', 'ata-e'],
    '4-2-2-2': ['gol', 'ld', 'zag-d', 'zag-e', 'le', 'vol-d', 'vol-e', 'mc-d', 'mc-e', 'ata-d', 'ata-e'],
    '3-4-3': ['gol', 'zag-d', 'zag-c', 'zag-e', 'md', 'mc-d', 'mc-e', 'me', 'pd', 'ata-c', 'pe'],
    '4-1-4-1': ['gol', 'ld', 'zag-d', 'zag-e', 'le', 'vol-c', 'md', 'mc-d', 'mc-e', 'me', 'ata-c'],
    '4-4-1-1': ['gol', 'ld', 'zag-d', 'zag-e', 'le', 'md', 'mc-d', 'mc-e', 'me', 'sa-c', 'ata-c'],
    '3-4-1-2': ['gol', 'zag-d', 'zag-c', 'zag-e', 'md', 'vol-d', 'vol-e', 'me', 'mc-c', 'ata-d', 'ata-e'],
    '5-4-1': ['gol', 'ld', 'zag-d', 'zag-c', 'zag-e', 'le', 'md', 'vol-d', 'vol-e', 'me', 'ata-c']
  };
  const gridOrder = keys => GRID.filter(slot => keys.includes(slot.key)).map(slot => slot.key);
  // Vagas efetivas de um conjunto de chaves: ME/MD viram alas (LE/LD) quando não há lateral daquele lado.
  function gridSlots(keys) {
    const ordered = gridOrder(keys);
    const rows = {};
    ordered.forEach(key => { const row = GRID_KEY[key].row; (rows[row] ||= []).push(key); });
    return ordered.map(key => {
      const base = GRID_KEY[key], row = rows[base.row];
      let { x, position, label } = base;
      const spread = SPREAD[base.row]?.[row.length];
      if (spread) x = spread[row.indexOf(key)];
      if (key === 'me' && !ordered.includes('le')) { position = 'LE'; label = 'ALE'; }
      if (key === 'md' && !ordered.includes('ld')) { position = 'LD'; label = 'ALD'; }
      return { key, label, position, x, y: base.y };
    });
  }
  // Registra a formação da grade no motor (as formações são dados do motor: vagas com posição e coordenadas).
  function gridFormation(keys) {
    const ordered = gridOrder(keys);
    const id = 'grade:' + ordered.join(',');
    if (!M.FORMATIONS[id]) M.FORMATIONS[id] = gridSlots(ordered).map(({ position, x, y }) => ({ position, x, y }));
    return id;
  }
  function ensureFormation(id) {
    if (typeof id === 'string' && id.startsWith('grade:') && !M.FORMATIONS[id]) {
      const keys = id.slice(6).split(',');
      if (keys.length === 11 && keys.every(key => GRID_KEY[key]) && keys.includes('gol')) gridFormation(keys);
    }
    return Boolean(M.FORMATIONS[id]);
  }
  // Nome da formação pelas linhas: defesa, meio (volantes e meias de lado/centro), meias ofensivos e ataque.
  // Nome da formação como o Brasfoot: defesa, meio e ataque; com um atacante só, o meio se divide em duas linhas (4-2-3-1).
  function formationName(keys) {
    const sorted = gridOrder(keys).join();
    const known = Object.keys(SHAPES).find(id => gridOrder(SHAPES[id]).join() === sorted);
    if (known) return known;
    const count = rows => keys.filter(key => rows.includes(GRID_KEY[key]?.row)).length;
    const def = count(['zag', 'zb', 'lat']), low = count(['vol', 'ala']), high = count(['mc']), att = count(['ponta', 'sa', 'ata']);
    return (att >= 2 || !low || !high ? [def, low + high, att] : [def, low, high, att]).filter(Boolean).join('-');
  }
  // Grade atual do clube: a salva pelo treinador ou, sem ela, a formação e o onze atuais convertidos para a grade.
  function gridOf(club, fixture = null) {
    if (club.tactic.grid && Object.keys(club.tactic.grid).length === 11) return club.tactic.grid;
    const shape = SHAPES[club.tactic.formation] || SHAPES['4-4-2'];
    const eleven = lineUp(club, fixture);
    const grid = {};
    shape.forEach((key, index) => { grid[key] = eleven[index]?.id || ''; });
    return grid;
  }
  function saveGrid(club, grid) {
    const keys = Object.keys(grid);
    if (keys.length !== 11 || !keys.includes('gol') || !keys.every(key => GRID_KEY[key])) throw Error('A escalação precisa de 11 posições, com goleiro.');
    const ids = Object.values(grid).filter(Boolean);
    if (new Set(ids).size !== ids.length) throw Error('Um jogador não pode ocupar duas posições.');
    if (!ids.every(id => club.players.some(player => player.id === id))) throw Error('Jogador fora do elenco.');
    club.tactic.grid = Object.fromEntries(gridOrder(keys).map(key => [key, grid[key]]));
    club.tactic.formation = gridFormation(keys);
    club.tactic.starters = ids;
    return club.tactic.grid;
  }
  // Banco de reservas escolhido pelo treinador (até 9, o banco do motor). Sem escolha, o motor monta o melhor banco.
  function benchList(club, fixture = null) {
    const lineup = lineUp(club, fixture);
    const starters = new Set(lineup.map(player => player.id));
    const squad = club.players.filter(player => available(player, fixture)).map(squadPlayer);
    const auto = M.bestBench(squad, lineup.map(player => player.id));
    if (!Array.isArray(club.tactic.bench)) return auto;
    const usable = new Set(squad.map(player => player.id));
    const mine = club.tactic.bench.filter(id => usable.has(id) && !starters.has(id));
    return [...mine, ...auto.filter(id => !mine.includes(id))].slice(0, M.MATCH_BENCH_SIZE);
  }
  // Arrastar e soltar. Destinos: uma vaga da grade, 'banco', 'fora' (não relacionados) ou 'p:<id>' (sobre outro jogador).
  // Sempre encaixa: titular sobre titular troca os dois; titular numa vaga livre muda a formação; reserva sobre titular
  // entra no lugar dele e o titular vai para onde o reserva estava.
  function moveInGrid(state, clubId, playerId, target) {
    const club = state.clubs[clubId];
    const player = club?.players.find(entry => entry.id === playerId);
    if (!player) throw Error('Jogador não encontrado.');
    const grid = { ...gridOf(club) };
    const bench = [...(Array.isArray(club.tactic.bench) ? club.tactic.bench : benchList(club))].filter(id => !Object.values(grid).includes(id));
    const where = id => { const key = Object.keys(grid).find(k => grid[k] === id); return key ? { slot: key } : bench.includes(id) ? { bench: bench.indexOf(id) } : { out: true }; };
    const place = (id, at) => {
      if (at.slot) grid[at.slot] = id;
      else if (at.bench !== undefined) bench.splice(at.bench, 0, id);
    };
    const lift = id => { const at = where(id); if (at.slot) grid[at.slot] = ''; else if (at.bench !== undefined) bench.splice(at.bench, 1); return at; };
    const usable = id => { const entry = club.players.find(p => p.id === id); if (entry?.injury > 0) throw Error(entry.name + ' está lesionado.'); };
    const finish = () => {
      saveGrid(club, grid);
      club.tactic.bench = bench.filter(id => club.players.some(p => p.id === id)).slice(0, M.MATCH_BENCH_SIZE);
      return { grid: club.tactic.grid, bench: club.tactic.bench };
    };
    const from = where(playerId);
    if (typeof target === 'string' && target.startsWith('p:')) {
      const other = target.slice(2);
      if (other === playerId) return finish();
      const there = where(other);
      if (there.slot || there.bench !== undefined) usable(playerId);
      if (from.slot || from.bench !== undefined) usable(other);
      // Troca de lugares, mantendo a ordem do banco.
      if (from.slot) grid[from.slot] = other; else if (from.bench !== undefined) bench[from.bench] = other;
      if (there.slot) grid[there.slot] = playerId; else if (there.bench !== undefined) bench[there.bench] = playerId;
      if (from.out && there.out) return finish();
      if (from.bench !== undefined && there.out) bench[from.bench] = other;
      return finish();
    }
    if (target === 'banco') {
      if (from.bench !== undefined) return finish();
      usable(playerId);
      if (bench.length >= M.MATCH_BENCH_SIZE) throw Error('O banco já tem ' + M.MATCH_BENCH_SIZE + ' reservas: solte sobre um deles para trocar.');
      lift(playerId); bench.push(playerId);
      return finish();
    }
    if (target === 'fora') { lift(playerId); return finish(); }
    if (!GRID_KEY[target]) throw Error('Posição inválida.');
    if (from.slot === target) return finish();
    usable(playerId);
    if (target in grid) {
      const occupant = grid[target];
      if (occupant) return moveInGrid(state, clubId, playerId, 'p:' + occupant);
      lift(playerId); grid[target] = playerId;
      return finish();
    }
    if (from.slot) {
      if (from.slot === 'gol') throw Error('O gol não pode ficar vazio: troque o goleiro com outro jogador.');
      delete grid[from.slot];
      grid[target] = playerId;
      return finish();
    }
    // Reserva numa vaga desativada: usa uma vaga vazia da formação.
    const hole = Object.keys(grid).find(key => !grid[key] && key !== 'gol');
    if (!hole) throw Error('Solte o reserva sobre um titular para trocar, ou tire alguém do time antes.');
    lift(playerId);
    delete grid[hole];
    grid[target] = playerId;
    return finish();
  }
  // Seleção automática numa formação: os melhores disponíveis nas vagas dela, pelo algoritmo húngaro do motor.
  function applyShape(state, clubId, shapeId) {
    const club = state.clubs[clubId];
    const keys = SHAPES[shapeId];
    if (!keys) throw Error('Formação desconhecida.');
    const id = gridFormation(keys);
    const pool = club.players.filter(player => available(player));
    const order = gridOrder(keys);
    const ids = M.bestEleven(id, pool.map(squadPlayer));
    return saveGrid(club, Object.fromEntries(order.map((key, index) => [key, ids[index] || ''])));
  }
  // Seleção automática: mantém a formação da grade e escala os melhores disponíveis.
  function autoGrid(state, clubId) {
    const club = state.clubs[clubId];
    const keys = gridOrder(Object.keys(gridOf(club)));
    const id = gridFormation(keys);
    const ids = M.bestEleven(id, club.players.filter(player => available(player)).map(squadPlayer));
    return saveGrid(club, Object.fromEntries(keys.map((key, index) => [key, ids[index] || ''])));
  }
  // Rendimento na vaga, como o motor calcula (posição de origem, secundárias e atributos): 1 = posição natural.
  function slotFit(player, slotPosition) {
    const profile = squadPlayer(player);
    const best = M.slotValue({ ...profile, position: slotPosition, secondary: [] }, slotPosition);
    return best > 0 ? Math.min(1, M.slotValue(profile, slotPosition) / best) : 0;
  }
  // Escalações salvas: até 5 por clube, com a grade e a tática.
  const PRESET_LIMIT = 5;
  function saveLineupPreset(state, clubId, name) {
    const club = state.clubs[clubId];
    const grid = { ...gridOf(club) };
    const t = club.tactic;
    const label = String(name || '').trim().slice(0, 24) || formationName(Object.keys(grid));
    t.presets ||= [];
    const preset = { name: label, grid, mentality: t.mentality, style: t.style, intensity: t.intensity, corridor: t.corridor || 0 };
    const same = t.presets.findIndex(entry => entry.name === label);
    if (same >= 0) t.presets[same] = preset;
    else { if (t.presets.length >= PRESET_LIMIT) throw Error('Limite de ' + PRESET_LIMIT + ' escalações salvas: apague uma antes.'); t.presets.push(preset); }
    return preset;
  }
  function loadLineupPreset(state, clubId, index) {
    const club = state.clubs[clubId];
    const preset = club.tactic.presets?.[index];
    if (!preset) throw Error('Escalação salva não encontrada.');
    const grid = Object.fromEntries(Object.entries(preset.grid).map(([key, id]) => [key, club.players.some(player => player.id === id) ? id : '']));
    saveGrid(club, grid);
    Object.assign(club.tactic, { mentality: preset.mentality, style: preset.style, intensity: preset.intensity, corridor: preset.corridor || 0 });
    return preset;
  }
  function deleteLineupPreset(state, clubId, index) {
    const club = state.clubs[clubId];
    if (!club.tactic.presets?.[index]) throw Error('Escalação salva não encontrada.');
    club.tactic.presets.splice(index, 1);
  }
  function benchOf(club, lineup, fixture = null) {
    const squad = club.players.filter(player => available(player, fixture)).map(squadPlayer);
    return M.bestBench(squad, lineup.map(player => player.id));
  }
  function strength(club, fixture = null) {
    const lineup = lineUp(club, fixture);
    return lineup.reduce((total, player) => total + player.skill * (0.8 + player.fitness / 500), 0) / Math.max(1, lineup.length);
  }
  // Instruções além do pacote de mentalidade e estilo: intensidade da marcação e corredor de ataque
  // (1 pelo meio, 2 misto, 3 pelas laterais; 0 segue o estilo).
  function instructionsFor(tactic) {
    const corridor = tactic.corridor || 0;
    if (tactic.intensity === 'Normal' && !corridor) return undefined;
    const base = M.presetInstructions(tactic.mentality, tactic.style);
    const step = tactic.intensity === 'Alta' ? 1 : tactic.intensity === 'Baixa' ? -1 : 0;
    const out = { ...base, pressao: clamp(base.pressao + step, 1, 5), agressividade: clamp(base.agressividade + step, 1, 5) };
    if (corridor) out.corredor = corridor;
    return out;
  }
  function teamSetup(club, fixture = null) {
    const lineup = lineUp(club, fixture);
    const squad = club.players.filter(player => available(player, fixture)).map(squadPlayer);
    const instructions = instructionsFor(club.tactic);
    return {
      id: club.id, name: club.name, short: (club.short || club.name).slice(0, 3).toUpperCase(),
      colors: { primary: club.color || '#1c7f6c', secondary: '#f4f4f4' },
      players: squad.map(player => ({ id: player.id, name: player.name, shortName: player.shortName, number: player.number, position: player.position, attributes: player.attributes, condition: player.condition, age: player.age })),
      tactic: { formation: club.tactic.formation, lineup: lineup.map(player => player.id), bench: Array.isArray(club.tactic.bench) ? benchList(club, fixture) : benchOf(club, lineup, fixture), mentality: club.tactic.mentality, style: club.tactic.style, ...(instructions ? { instructions } : {}) },
      ...(club.tactic.coach ? { coach: M.COACH_PROFILES[club.tactic.coach] } : {})
    };
  }
  // Movimentação financeira: entra no extrato e no resumo da temporada, por categoria.
  function cash(club, week, label, amount, kind = 'outros') {
    club.budget += amount;
    club.finances.unshift({ week, label, amount, kind });
    club.finances = club.finances.slice(0, 60);
    club.book ||= {};
    club.book[kind] = (club.book[kind] || 0) + amount;
  }
  function matchSeed(state, fixture) { return hash(state.seed + '|' + state.year + '|' + fixture.id); }
  // Minuto oficial a partir do tick (1 tick = 1 s), como Match.minuteLabel do motor original.
  function clockOf(tick, halfEnd) {
    if (!halfEnd || tick < halfEnd) { const m = Math.floor(tick / 60) + 1; return { minute: Math.min(45, m), label: m > 45 ? '45+' + (m - 45) : String(m) }; }
    const m = Math.floor((tick - halfEnd) / 60) + 46;
    return { minute: Math.min(90, m), label: m > 90 ? '90+' + (m - 90) : String(m) };
  }
  // Partida com treinador humano: motor completo do BRASFC, segundo a segundo. O lado humano começa
  // com o assistente (treinador automático) ligado; a interface pode desligá-lo e decidir ao vivo.
  function liveMatch(state, fixture, home, away) {
    return new M.Match({ home: teamSetup(home, fixture), away: teamSetup(away, fixture), seed: matchSeed(state, fixture), ai: { home: true, away: true },
      ...(fixture.neutral ? { rules: { homeAdvantage: false } } : {}) });
  }
  function convertFull(state, fixture, home, away, result) {
    const seed = result.seed;
    const halfEnd = result.events.find(event => event.type === 'second_half')?.tick || 0;
    const clubOf = side => side === 'home' ? home : away;
    const find = (club, id) => club.players.find(player => player.id === id);
    const events = [], moments = [];
    for (const event of result.events) {
      if (!['goal', 'yellow', 'red', 'injury', 'sub', 'penalty_miss', 'goal_disallowed'].includes(event.type)) continue;
      const club = clubOf(event.side), player = find(club, event.player), when = clockOf(event.tick, halfEnd);
      if (event.type === 'goal') {
        const assist = event.other && find(club, event.other);
        events.push({ minute: when.minute, label: when.label, team: club.id, pid: player?.id || null, name: player?.name || 'Gol contra', assist: assist?.name || null });
      } else {
        const other = event.other && find(club, event.other);
        moments.push({ minute: when.minute, label: when.label, team: club.id, type: event.type, name: player?.name || '', other: other?.name || null });
      }
    }
    const players = {};
    for (const [id, stats] of Object.entries(result.players)) {
      if (stats.minutes > 0) players[id] = { min: stats.minutes, rating: Math.round(stats.rating * 10) / 10, g: stats.goals, a: stats.assists, cond: Math.round(stats.condition) };
    }
    const stats = {};
    for (const side of ['home', 'away']) {
      const t = result.stats[side];
      stats[side] = { shots: t.shots, onTarget: t.shotsOnTarget, xg: Math.round(t.xg * 100) / 100, passes: t.passes, passPct: t.passes ? Math.round(t.passesCompleted / t.passes * 100) : 0,
        possession: 0, corners: t.corners, fouls: t.fouls, offsides: t.offsides, yellows: t.yellows, reds: t.reds };
    }
    const possession = M.possessionPct(result.stats);
    stats.home.possession = possession.home; stats.away.possession = possession.away;
    return { hg: result.homeGoals, ag: result.awayGoals, events, moments, players, stats, engine: 'completo', seed, injured: result.events.filter(event => event.type === 'injury').map(event => event.player),
      sentOff: result.events.filter(event => event.type === 'red').map(event => event.player), booked: result.events.filter(event => event.type === 'yellow').map(event => event.player) };
  }
  // Demais partidas: modelo rápido do BRASFC (quick.ts), calibrado pelo motor completo.
  function quickMatchOf(state, fixture, home, away, refs) {
    const seed = matchSeed(state, fixture);
    const r = M.quickMatch(fixture.cup ? strength(home, fixture) : refs.get(home.id), fixture.cup ? strength(away, fixture) : refs.get(away.id), seed, Boolean(fixture.neutral));
    const rng = random(seed + '|autores');
    const events = [], booked = [], sentOff = [], injured = [];
    for (const [club, goals] of [[home, r.homeGoals], [away, r.awayGoals]]) {
      const lineup = lineUp(club, fixture);
      // Cartões e lesões nas taxas medidas no motor completo (240 jogos: 4,9 amarelos, 0,41 vermelho
      // e 0,37 lesão por jogo), sorteados entre os titulares, com peso para quem marca mais.
      const card = player => { const a = engineProfile(player).attributes; return Math.max(5, a.desarme + a.forca - 90) * ({ ZAG: 1.5, VOL: 1.6, LD: 1.2, LE: 1.2, MC: 1, MEI: .8, PD: .7, PE: .7, ATA: .7, GOL: .25 }[engineProfile(player).pos] || 1); };
      const pickBy = (list, weight) => { const total = list.reduce((sum, p) => sum + weight(p), 0); let roll = rng() * total; for (const p of list) { roll -= weight(p); if (roll <= 0) return p; } return list[list.length - 1]; };
      const poisson = mean => { let k = 0, p = Math.exp(-mean), sum = p, u = rng(); while (u > sum && k < 8) { k++; p *= mean / k; sum += p; } return k; };
      const cautioned = new Set();
      for (let i = poisson(2.45); i > 0 && lineup.length; i--) {
        const player = pickBy(lineup, card);
        if (cautioned.has(player.id)) { if (!sentOff.includes(player.id)) sentOff.push(player.id); continue; }
        cautioned.add(player.id); booked.push(player.id);
        events.push({ minute: 1 + Math.floor(rng() * 90), team: club.id, type: 'yellow', pid: player.id, name: player.name });
      }
      for (let i = poisson(.17); i > 0 && lineup.length; i--) {
        const player = pickBy(lineup, card);
        if (!sentOff.includes(player.id)) { sentOff.push(player.id); events.push({ minute: 1 + Math.floor(rng() * 90), team: club.id, type: 'red', pid: player.id, name: player.name }); }
      }
      for (let i = poisson(.185); i > 0 && lineup.length; i--) {
        const player = lineup[Math.floor(rng() * lineup.length)];
        if (!injured.includes(player.id)) { injured.push(player.id); events.push({ minute: 1 + Math.floor(rng() * 90), team: club.id, type: 'injury', pid: player.id, name: player.name }); }
      }
      // Autor do gol ponderado pela finalização (atributos do motor) e pela posição.
      const weight = player => { const all = engineProfile(player).attributes; return Math.max(1, all.finalizacao + all.compostura - 70) * ({ ATA: 4, PD: 2.6, PE: 2.6, MEI: 2.2, MC: 1.2, VOL: .7, LD: .5, LE: .5, ZAG: .5, GOL: 0 }[engineProfile(player).pos] || 1); };
      const total = lineup.reduce((sum, player) => sum + weight(player), 0);
      for (let i = 0; i < goals; i++) {
        let roll = rng() * total, scorer = null;
        for (const player of lineup) { roll -= weight(player); if (roll <= 0) { scorer = player; break; } }
        events.push({ minute: 1 + Math.floor(rng() * 90), team: club.id, type: 'goal', pid: scorer?.id || null, name: scorer?.name || 'Gol contra' });
      }
    }
    return { hg: r.homeGoals, ag: r.awayGoals, events, booked, sentOff, injured, engine: 'rapido', seed };
  }
  // Público e renda: ocupação do estádio pela força e pela fase do mandante (determinística).
  function attendance(state, fixture, home, away) {
    const capacity = capacityOf(home);
    const rng = random(matchSeed(state, fixture) + '|publico');
    const row = state.leagues[home.country + '-' + home.division]?.table[home.id];
    const form = row && row.games ? (row.points / (row.games * 3) - .45) * .5 : 0;
    const interest = .42 + form + (away.strength - 55) / 160 + (fixture.cup ? .12 : 0) + rng() * .28;
    const occupancy = clamp(clamp(interest, .18, 1.15) * priceEffect(home, ticketPrice(home)), .05, 1);
    return { capacity, crowd: Math.round(capacity * occupancy) };
  }

  /* ---------- economia: ingresso, estádio, TV, patrocínio, empréstimos, contratos ---------- */
  const TICKET_BASE = { 1: 15, 2: 15 };
  function ticketBase(club) { return TICKET_BASE[club.division] || 10; }
  function ticketPrice(club) { return club.ticket || ticketBase(club); }
  // Ingresso acima do preço de referência afasta o público mais do que a renda sobe; abaixo, enche o estádio.
  function priceEffect(club, price) {
    const ratio = ticketBase(club) / Math.max(1, price);
    return ratio >= 1 ? Math.min(1.35, ratio ** .6) : ratio ** 1.45;
  }
  function baseCapacity(club) {
    return Math.round(((club.division === 1 ? 14000 : club.division === 2 ? 6000 : 3000) + Math.max(0, club.strength - 40) ** 2 * 24) / 100) * 100;
  }
  function capacityOf(club) { return club.capacity || baseCapacity(club); }
  // Público esperado num jogo comum em casa (adversário médio, campanha neutra), para a tela de ingresso.
  function expectedCrowd(club, price = ticketPrice(club)) {
    return Math.round(capacityOf(club) * clamp(clamp(.56, .18, 1.15) * priceEffect(club, price), .05, 1));
  }
  function setTicket(state, clubId, price) {
    const club = state.clubs[clubId];
    const value = Math.round(Number(price));
    if (!club || !(value >= 5 && value <= 300)) throw Error('O ingresso deve custar entre R$ 5 e R$ 300.');
    club.ticket = value;
    return value;
  }
  const WORKS = { 2000: 6, 5000: 10, 10000: 16 };
  const SEAT_COST = 850;
  const MAX_CAPACITY = 100000;
  function worksOptions(club) {
    return Object.entries(WORKS).map(([seats, rounds]) => ({ seats: Number(seats), rounds, cost: Number(seats) * SEAT_COST }))
      .filter(option => capacityOf(club) + option.seats <= MAX_CAPACITY);
  }
  function expandStadium(state, clubId, seats) {
    const club = state.clubs[clubId];
    const option = worksOptions(club).find(entry => entry.seats === Number(seats));
    if (!option) throw Error('Ampliação indisponível para este estádio.');
    if (club.works) throw Error('Já existe uma obra em andamento.');
    if (club.budget < option.cost) throw Error('Saldo insuficiente para a obra.');
    cash(club, state.week, 'Obra · ampliação de ' + option.seats.toLocaleString('pt-BR') + ' lugares', -option.cost, 'estadio');
    club.works = { seats: option.seats, left: option.rounds, total: option.rounds };
    return club.works;
  }
  function maintenanceOf(club) { return Math.round(capacityOf(club) * 1.2 / 100) * 100; }
  // Folha do clube: emprestados recebidos entram só com a parte combinada do salário.
  function wagesOf(club) { return club.players.reduce((sum, player) => sum + Math.round(player.salary * (player.loan ? player.loan.share : 1)), 0); }
  function median(values) {
    const list = [...values].sort((a, b) => a - b);
    return list.length ? list[Math.floor(list.length / 2)] : 0;
  }
  // Cota de TV por rodada, igual para a divisão inteira: proporcional à folha típica da liga.
  function leagueTv(state, league) {
    const ids = Object.keys(league.table);
    return Math.round(median(ids.map(id => wagesOf(state.clubs[id]))) * .45 / 1000) * 1000;
  }
  const SPONSORS = ['Banco Horizonte', 'Rede Mercantil', 'Viação Estrela', 'Seguros Atlântico', 'Construtora Pilar', 'Telecom Aurora', 'Cervejaria Serra', 'Farmácias Vida',
    'Energia Delta', 'Supermercados Real', 'Aço Brasil Sul', 'Linhas Aéreas Rota', 'Café Planalto', 'Moto Veloz', 'Imobiliária Norte', 'Têxtil Garra'];
  function sponsorOffers(state, club) {
    const league = state.leagues[club.country + '-' + club.division];
    const tv = league?.tv || leagueTv(state, league || { table: { [club.id]: {} } });
    const reputation = clamp(.6 + (club.strength - 55) / 40 + (club.division === 1 ? .15 : 0), .45, 1.6);
    const base = Math.round(tv * .7 * reputation / 1000) * 1000;
    const rng = random(state.seed + '|patrocinio|' + state.year + '|' + club.id);
    const names = [...SPONSORS].sort(() => rng() - .5);
    const talks = club.sponsorTalks?.year === state.year ? club.sponsorTalks : {};
    return [
      { id: 0, name: names[0], perRound: base * 1.12, winBonus: 0, seasons: 1, note: 'Valor fixo maior, só nesta temporada.' },
      { id: 1, name: names[1], perRound: base * .8, winBonus: base * 1.1, seasons: 2, note: 'Fixo menor e bônus por vitória, por duas temporadas.' },
      { id: 2, name: names[2], perRound: base, winBonus: base * .35, seasons: 3, note: 'Equilibrado, por três temporadas.' }
    ].map(offer => {
      const talk = talks[offer.id];
      const raise = talk === 'up20' ? 1.2 : talk === 'up10' ? 1.1 : 1;
      return { ...offer, perRound: Math.round(offer.perRound * raise / 1000) * 1000, winBonus: Math.round(offer.winBonus * raise / 1000) * 1000,
        talk: talk || null, withdrawn: talk === 'out' };
    });
  }
  // Pedir mais ao patrocinador: uma tentativa por proposta e temporada. +10% costuma passar; +20% é arriscado.
  // Se a empresa não aceitar, retira a proposta.
  function negotiateSponsor(state, clubId, index, percent) {
    const club = state.clubs[clubId];
    if (club.sponsor && club.sponsor.until >= state.year) throw Error('O clube já tem patrocinador nesta temporada.');
    const pct = Number(percent);
    if (![10, 20].includes(pct)) throw Error('Peça 10% ou 20% a mais.');
    const offer = sponsorOffers(state, club)[Number(index)];
    if (!offer) throw Error('Proposta inválida.');
    if (offer.talk) throw Error('Essa proposta já foi negociada.');
    const reputation = clamp((club.strength - 50) / 100, 0, .2);
    const accepted = random(state.seed + '|negocia|' + state.year + '|' + club.id + '|' + offer.id + '|' + pct)() < (pct === 10 ? .7 : .35) + reputation;
    if (club.sponsorTalks?.year !== state.year) club.sponsorTalks = { year: state.year };
    club.sponsorTalks[offer.id] = accepted ? 'up' + pct : 'out';
    return { accepted, offer: sponsorOffers(state, club)[offer.id] };
  }
  function chooseSponsor(state, clubId, index) {
    const club = state.clubs[clubId];
    if (club.sponsor && club.sponsor.until >= state.year) throw Error('O clube já tem patrocinador nesta temporada.');
    let offer = sponsorOffers(state, club)[Number(index)];
    if (offer?.withdrawn) {
      // Na assinatura automática, se a proposta equilibrada foi retirada, fica a primeira ainda de pé.
      offer = sponsorOffers(state, club).find(entry => !entry.withdrawn);
      if (!offer || Number(index) !== 2) throw Error('Essa empresa retirou a proposta.');
    }
    if (!offer) throw Error('Proposta de patrocínio inválida.');
    club.sponsor = { name: offer.name, perRound: offer.perRound, winBonus: offer.winBonus, until: state.year + offer.seasons - 1 };
    return club.sponsor;
  }
  const LOAN_TERMS = { 10: .05, 20: .1, 38: .18 };
  function loanLimit(state, club) {
    const value = club.players.reduce((sum, player) => sum + playerPrice(player), 0);
    const owed = (club.loans || []).reduce((sum, loan) => sum + loan.principal + loan.interest, 0);
    return Math.max(0, Math.floor((value * .3 - owed) / 50000) * 50000);
  }
  function takeLoan(state, clubId, amount, rounds) {
    const club = state.clubs[clubId];
    const value = Math.round(Number(amount) / 10000) * 10000;
    const rate = LOAN_TERMS[rounds];
    if (rate === undefined) throw Error('Prazo de empréstimo inválido.');
    if (!(value >= 100000)) throw Error('O empréstimo mínimo é de R$ 100.000.');
    if (value > loanLimit(state, club)) throw Error('O banco não libera esse valor para o clube.');
    if ((club.loans || []).length >= 3) throw Error('O clube já tem três empréstimos ativos.');
    const interest = Math.round(value * rate);
    const loan = { id: state.year + '-' + state.week + '-' + ((club.loans || []).length + 1), principal: value, interest, rounds: Number(rounds), left: Number(rounds),
      installment: Math.ceil((value + interest) / Number(rounds)) };
    club.loans = [...(club.loans || []), loan];
    cash(club, state.week, 'Empréstimo bancário', value, 'emprestimos');
    return loan;
  }
  // Quitação antecipada: paga o saldo devedor com desconto de metade dos juros restantes.
  function loanPayoff(loan) { return loan.principal + Math.round(loan.interest / 2); }
  function repayLoan(state, clubId, loanId) {
    const club = state.clubs[clubId];
    const loan = (club.loans || []).find(entry => entry.id === loanId);
    if (!loan) throw Error('Empréstimo não encontrado.');
    const due = loanPayoff(loan);
    if (club.budget < due) throw Error('Saldo insuficiente para quitar.');
    cash(club, state.week, 'Quitação de empréstimo', -due, 'emprestimos');
    club.loans = club.loans.filter(entry => entry !== loan);
    return due;
  }
  // Salário pedido pelo jogador: força e idade (auge entre 24 e 30 anos).
  function salaryDemand(player) {
    const age = player.age || 25;
    const factor = age <= 21 ? .85 : age <= 23 ? .95 : age <= 30 ? 1.08 : age <= 33 ? 1 : .85;
    return Math.max(1000, Math.round(player.skill * player.skill * 2.8 / 100 * factor) * 100);
  }
  function renewContract(state, clubId, playerId, years) {
    const club = state.clubs[clubId];
    const player = club?.players.find(entry => entry.id === playerId);
    const span = Number(years);
    if (!player) throw Error('Jogador não encontrado.');
    if (![1, 2, 3, 4].includes(span)) throw Error('Escolha de 1 a 4 temporadas.');
    if (player.contract > 2) throw Error('O contrato ainda é longo; renove quando faltarem duas temporadas ou menos.');
    player.salary = Math.max(Math.round(player.salary * .9 / 100) * 100, Math.round(salaryDemand(player) * (span >= 3 ? 1.05 : 1) / 100) * 100);
    player.contract = span + 1;
    return player;
  }
  function contractEnd(state, player) { return state.year + Math.max(1, player.contract || 1) - 1; }
  // Receitas e despesas de cada rodada (chamado ao fechar a rodada).
  function roundEconomy(state, results) {
    const wins = {};
    for (const result of results) {
      if (result.hg === result.ag && !result.winner) continue;
      const winner = result.winner || (result.hg > result.ag ? result.home : result.away);
      wins[winner] = (wins[winner] || 0) + 1;
    }
    const humans = new Set(state.coaches.map(coach => coach.clubId));
    const owed = loanWagesOwed(state);
    for (const club of Object.values(state.clubs)) {
      const league = state.leagues[club.country + '-' + club.division];
      if (!club.sponsor || club.sponsor.until < state.year) {
        const pick = chooseSponsor(state, club.id, 2);
        if (humans.has(club.id)) state.news.unshift({ week: state.week, text: club.name + ' assinou com ' + pick.name + ' (patrocínio automático).' });
      }
      if (league?.tv) cash(club, state.week, 'Cota de TV', league.tv, 'tv');
      cash(club, state.week, 'Patrocínio · ' + club.sponsor.name, club.sponsor.perRound, 'patrocinio');
      if (wins[club.id] && club.sponsor.winBonus) cash(club, state.week, 'Bônus de vitória · ' + club.sponsor.name, club.sponsor.winBonus * wins[club.id], 'patrocinio');
      cash(club, state.week, 'Folha salarial', -wagesOf(club), 'salarios');
      if (owed[club.id]) cash(club, state.week, 'Salários de jogadores emprestados', -owed[club.id], 'salarios');
      cash(club, state.week, 'Categorias de base', -ACADEMY_COST[club.academy || 1], 'base');
      cash(club, state.week, 'Manutenção do estádio', -maintenanceOf(club), 'estadio');
      for (const loan of club.loans || []) {
        const pay = Math.min(loan.installment, loan.principal + loan.interest);
        const interestPart = Math.min(loan.interest, Math.round(pay * loan.interest / (loan.principal + loan.interest)));
        loan.interest -= interestPart;
        loan.principal -= pay - interestPart;
        loan.left--;
        cash(club, state.week, 'Parcela de empréstimo', -pay, 'emprestimos');
      }
      if (club.loans) club.loans = club.loans.filter(loan => loan.left > 0 && loan.principal + loan.interest > 0);
      if (club.works && --club.works.left <= 0) {
        club.capacity = capacityOf(club) + club.works.seats;
        if (humans.has(club.id)) state.news.unshift({ week: state.week, text: 'Obra concluída: o estádio do ' + club.name + ' agora tem ' + club.capacity.toLocaleString('pt-BR') + ' lugares.' });
        delete club.works;
      }
      if (humans.has(club.id)) {
        club.cashflow = [...(club.cashflow || []).filter(point => point.year === state.year), { year: state.year, week: state.week, budget: club.budget }];
      }
    }
  }
  // Diretoria da IA: ajusta o ingresso pela ocupação, amplia estádio cheio quando sobra dinheiro,
  // pega empréstimo quando o caixa aperta e quita quando folga.
  function aiEconomy(state) {
    const humans = new Set(state.coaches.map(coach => coach.clubId));
    for (const club of Object.values(state.clubs)) {
      if (humans.has(club.id)) continue;
      const log = club.occupancy || [];
      const base = ticketBase(club), price = ticketPrice(club);
      if (log.length >= 3) {
        const avg = log.reduce((sum, value) => sum + value, 0) / log.length;
        if (avg > .93 && price < base * 2) club.ticket = Math.min(Math.round(base * 2), Math.max(price + 1, Math.round(price * 1.1)));
        else if (avg < .45 && price > base * .7) club.ticket = Math.max(Math.round(base * .7), Math.min(price - 1, Math.round(price * .9)));
        if (club.ticket !== price) club.occupancy = [];
        const option = !club.works && avg > .9 && worksOptions(club).find(entry => entry.seats === 5000);
        if (option && club.budget > option.cost * 4) {
          cash(club, state.week, 'Obra · ampliação de ' + option.seats.toLocaleString('pt-BR') + ' lugares', -option.cost, 'estadio');
          club.works = { seats: option.seats, left: option.rounds, total: option.rounds };
        }
      }
      const wages = wagesOf(club);
      if (club.budget < -wages * 2 && !(club.loans || []).length) {
        const amount = Math.min(loanLimit(state, club), Math.ceil(wages * 8 / 10000) * 10000);
        if (amount >= 100000) takeLoan(state, club.id, amount, 20);
      } else for (const loan of [...(club.loans || [])]) {
        if (club.budget > loanPayoff(loan) * 3 + wages * 4) repayLoan(state, club.id, loan.id);
      }
    }
  }
  // Premiação da liga pela colocação final: do campeão (meia cota de TV por semana da temporada) ao último (um décimo).
  function payLeaguePrizes(state) {
    for (const league of Object.values(state.leagues)) {
      const rows = sortTable(league.table, state.clubs);
      rows.forEach((row, index) => {
        const share = state.lastWeek * (rows.length > 1 ? .5 - .4 * index / (rows.length - 1) : .5);
        cash(state.clubs[row.id], state.week, 'Premiação · ' + (index + 1) + 'º lugar', Math.round(league.tv * share / 1000) * 1000, 'premios');
      });
    }
  }
  // Renovação automática de contratos do treinador: ligada por padrão, desligável nas Opções.
  function autoRenewOn(coach) { return coach?.autoRenew !== false; }
  function setAutoRenew(state, coachIndex, on) {
    const coach = state.coaches[coachIndex];
    if (!coach) throw Error('Treinador não encontrado.');
    coach.autoRenew = Boolean(on);
    return coach.autoRenew;
  }
  // Fim de contrato na virada da temporada: a IA renova; o clube de treinador renova sozinho com a renovação
  // automática ligada e, com ela desligada, perde quem não renovou.
  function expireContracts(state) {
    const humans = new Set(state.coaches.map(coach => coach.clubId));
    const automatic = new Set(state.coaches.filter(autoRenewOn).map(coach => coach.clubId));
    for (const club of Object.values(state.clubs)) {
      for (const player of [...club.players]) {
        player.contract = (player.contract || 1) - 1;
        if (player.contract > 0) continue;
        const coverage = club.players.length > 18 && club.players.filter(entry => entry.position === player.position).length > (player.position === 'GOL' ? 2 : 4);
        if (!humans.has(club.id) || automatic.has(club.id) || !coverage) {
          player.salary = salaryDemand(player);
          player.contract = 1 + hash(player.id + '|' + state.year) % 3;
          if (automatic.has(club.id)) state.news.unshift({ week: 1, text: player.name + ' renovou automaticamente até ' + (state.year + player.contract) + '.' });
          else if (humans.has(club.id)) state.news.unshift({ week: 1, text: player.name + ' renovou por falta de reposição no elenco.' });
          continue;
        }
        const destinations = Object.values(state.clubs).filter(entry => !humans.has(entry.id) && entry.country === club.country && entry.players.length < 32);
        const destination = destinations[hash(player.id + '|livre|' + state.year) % Math.max(1, destinations.length)];
        club.players.splice(club.players.indexOf(player), 1);
        club.tactic.starters = club.tactic.starters.filter(id => id !== player.id);
        if (destination) {
          player.salary = salaryDemand(player);
          player.contract = 2;
          destination.players.push(player);
        }
        state.marketLedger.unshift({ week: state.lastWeek, name: player.name, from: club.id, to: destination?.id || '', price: 0, free: true });
        state.news.unshift({ week: 1, text: player.name + ' saiu do ' + club.name + ' ao fim do contrato.' });
      }
    }
    state.news = state.news.slice(0, 12);
  }
  function settleFixture(state, entry, refs) {
    const { fixture } = entry;
    const home = state.clubs[fixture.home], away = state.clubs[fixture.away];
    const full = Boolean(entry.match);
    const played = full ? convertFull(state, fixture, home, away, entry.match.finished ? entry.match.result() : entry.match.runToEnd()) : entry.quick;
    played.events.sort((a, b) => a.minute - b.minute);
    applyAftermath(state, played, home, away, full, fixture);
    let penaltyWinner = null, penalties = null;
    if (fixture.cup && played.hg === played.ag) {
      const shootout = M.penaltyShootout(refs.get(home.id), refs.get(away.id), played.seed);
      penaltyWinner = shootout.winner === 'home' ? home.id : away.id;
      penalties = [shootout.home, shootout.away];
    }
    const { injured, sentOff, booked, ...stored } = played;
    return { ...fixture, ...stored, crowd: entry.crowd, stadium: home.stadium, winner: penaltyWinner || (played.hg > played.ag ? home.id : played.hg < played.ag ? away.id : null), penaltyWinner, penalties };
  }
  // Consequências da partida no elenco: gols, assistências, notas, energia, cartões, suspensões e lesões.
  function applyAftermath(state, played, home, away, full, fixture = null) {
    const key = cupKey(fixture);
    for (const club of [home, away]) {
      const lineup = lineUp(club, fixture);
      const ids = new Set(club.players.map(player => player.id));
      // Cumpre suspensão quem estava suspenso nesta competição e não entrou.
      for (const player of club.players) {
        if (lineup.includes(player)) continue;
        if (key) { if (player.cupBans?.[key] > 0) player.cupBans[key]--; }
        else if (player.ban > 0) player.ban--;
      }
      for (const event of played.events) {
        if (event.team !== club.id || (event.type && event.type !== 'goal')) continue;
        const scorer = event.pid && club.players.find(player => player.id === event.pid);
        if (scorer) scorer.goals++;
      }
      const rng = random(played.seed + '|departamento-medico|' + club.id);
      if (!full) {
        for (const player of lineup) { player.fitness = Math.max(48, player.fitness - (club.tactic.intensity === 'Alta' ? 12 : club.tactic.intensity === 'Baixa' ? 5 : 8)); player.apps++; }
      } else for (const player of club.players) {
        const line = played.players[player.id];
        if (!line) continue;
        player.apps++;
        player.assists += line.a;
        player.ratingSum += line.rating;
        player.fitness = clamp(line.cond, 30, 100);
      }
      // Regulamento padrão do BRASFC: 3 amarelos = 1 jogo; vermelho = 1 jogo. Contagem separada por competição.
      const suspend = player => {
        if (key) { player.cupBans = { ...(player.cupBans || {}), [key]: Math.max(1, player.cupBans?.[key] || 0) }; } else player.ban = Math.max(1, player.ban);
      };
      for (const id of played.booked || []) if (ids.has(id)) {
        const player = club.players.find(entry => entry.id === id);
        if (key) {
          player.cupYellows = { ...(player.cupYellows || {}), [key]: (player.cupYellows?.[key] || 0) + 1 };
          if (player.cupYellows[key] >= 3) { player.cupYellows[key] = 0; suspend(player); }
        } else if (++player.yellows >= 3) { player.yellows = 0; suspend(player); }
      }
      for (const id of played.sentOff || []) if (ids.has(id)) suspend(club.players.find(entry => entry.id === id));
      for (const id of played.injured || []) if (ids.has(id)) {
        const player = club.players.find(entry => entry.id === id);
        // Mesma faixa do BRASFC (7–18 dias, até 30 se esgotado), em rodadas semanais.
        const days = 7 + Math.floor(rng() * ((player.fitness < 60 ? 30 : 18) - 7 + 1));
        player.injury = Math.max(player.injury, Math.ceil(days / 7));
      }
    }
  }
  function updateTable(state, result) {
    const table = state.leagues[result.comp].table;
    const home = table[result.home], away = table[result.away];
    for (const [row, goals, conceded] of [[home, result.hg, result.ag], [away, result.ag, result.hg]]) {
      row.games++;
      row.gf += goals;
      row.ga += conceded;
      if (goals > conceded) { row.wins++; row.points += 3; }
      else if (goals === conceded) { row.draws++; row.points++; }
      else row.losses++;
    }
  }
  function cupStageName(teams) {
    const size = 2 ** Math.ceil(Math.log2(Math.max(2, teams)));
    return { 2: 'Final', 4: 'Semifinal', 8: 'Quartas de final', 16: 'Oitavas de final' }[size] || 'Fase de ' + size;
  }
  // Monta a rodada sem alterar a carreira: partidas com treinador humano ficam como Match do motor
  // (a interface pode jogá-las ao vivo); as demais já têm o placar do modelo rápido.
  // Classificados ao Mundial: campeão da copa internacional, campeões das primeiras divisões e das
  // copas nacionais; as vagas restantes vão para os melhores colocados das primeiras divisões.
  function createMundial(state) {
    const tops = Object.values(state.leagues).filter(league => league.division === 1).map(league => sortTable(league.table, state.clubs));
    const picks = [];
    const add = id => { if (id && state.clubs[id] && !picks.includes(id)) picks.push(id); };
    add(state.cups.INT?.champion);
    tops.forEach(rows => add(rows[0]?.id));
    Object.values(state.cups).filter(cup => cup.id !== 'INT' && cup.id !== 'MUN').forEach(cup => add(cup.champion));
    for (let place = 1; picks.length < state.mundial.size && tops.some(rows => rows[place]); place++) tops.forEach(rows => add(rows[place]?.id));
    const teams = picks.slice(0, state.mundial.size);
    if (teams.length < 2) return null;
    // Chave por cabeça de chave: 1×8, 4×5, 2×7, 3×6 (ou 1×4, 2×3).
    const order = teams.length >= 8 ? [0, 7, 3, 4, 1, 6, 2, 5] : [0, 3, 1, 2];
    const seeded = order.map(i => teams[i]).filter(Boolean);
    state.cups.MUN = { id: 'MUN', name: 'Mundial de Clubes', teams: seeded, stage: 0, weeks: state.mundial.weeks.slice(-Math.ceil(Math.log2(seeded.length))), champion: null, neutral: true };
    state.news.unshift({ week: state.week, text: 'Mundial de Clubes definido: ' + seeded.map(id => state.clubs[id].name).join(', ') + '.' });
    return state.cups.MUN;
  }
  // Confrontos de copa da semana atual (sorteados pela chave; definidos só quando a fase chega).
  function cupFixtures(state) {
    const list = [];
    for (const cup of Object.values(state.cups)) {
      if (cup.champion || (cup.weeks || [])[cup.stage] !== state.week) continue;
      const bracketSize = 2 ** Math.ceil(Math.log2(cup.teams.length));
      const byes = bracketSize - cup.teams.length;
      for (let i = byes; i < cup.teams.length; i += 2) {
        list.push({ id: cup.id + '-cup-' + cup.stage + '-' + cup.teams[i], home: cup.teams[i], away: cup.teams[i + 1], week: state.week, comp: cup.id, cup: true, stage: cupStageName(cup.teams.length), ...(cup.neutral ? { neutral: true } : {}) });
      }
    }
    return list;
  }
  function beginRound(state) {
    prepareState(state);
    const humans = new Set(state.coaches.map(coach => coach.clubId));
    const refs = new Map(Object.values(state.clubs).map(club => [club.id, strength(club)]));
    const fixtures = [...state.fixtures.filter(fixture => fixture.week === state.week).map(fixture => ({ ...fixture })), ...cupFixtures(state)];
    const entries = fixtures.map(fixture => {
      const home = state.clubs[fixture.home], away = state.clubs[fixture.away];
      const entry = { fixture, ...attendance(state, fixture, home, away) };
      if (humans.has(home.id) || humans.has(away.id)) entry.match = liveMatch(state, fixture, home, away);
      else entry.quick = quickMatchOf(state, fixture, home, away, refs);
      return entry;
    });
    return { week: state.week, year: state.year, entries, refs };
  }
  // Retoma uma rodada interrompida: o motor é determinístico (semente por partida), então refazer a
  // rodada e reaplicar as decisões do treinador no mesmo tick devolve exatamente o mesmo jogo.
  function resumeRound(state, log) {
    if (!log || log.year !== state.year || log.week !== state.week || state.complete) return null;
    const round = beginRound(state);
    round.entries.forEach((entry, index) => {
      if (!entry.match) return;
      for (const decision of (log.decisions || []).filter(item => item.entry === index)) {
        while (!entry.match.finished && entry.match.tick < decision.tick) entry.match.step();
        try { liveDecide(entry.match, decision.side, decision.change); } catch { /* decisão já inválida: ignorada, como na partida original */ }
      }
      while (!entry.match.finished && entry.match.tick < (log.tick || 0)) entry.match.step();
    });
    return round;
  }
  // Fecha a rodada: termina as partidas ao vivo que faltarem e aplica resultados, tabelas, copas,
  // finanças, lesões e recuperação.
  function finishRound(state, round) {
    if (round.week !== state.week || round.year !== state.year) throw Error('Esta rodada já foi encerrada.');
    const healing = new Set(Object.values(state.clubs).flatMap(club => club.players.filter(player => player.injury > 0).map(player => player.id)));
    const results = round.entries.map(entry => settleFixture(state, entry, round.refs));
    for (const result of results) if (!result.cup) updateTable(state, result);
    for (const cup of Object.values(state.cups)) {
      if (cup.champion || (cup.weeks || [])[cup.stage] !== state.week) continue;
      const bracketSize = 2 ** Math.ceil(Math.log2(cup.teams.length));
      const next = cup.teams.slice(0, bracketSize - cup.teams.length);
      for (const result of results) if (result.comp === cup.id) {
        next.push(result.winner);
        const prize = Math.round((state.leagues[state.clubs[result.winner].country + '-1']?.tv || 300000) * (cup.id === 'MUN' ? 2 : .5) * 2 ** Math.min(cup.stage, 5) / 1000) * 1000;
        cash(state.clubs[result.winner], state.week, 'Copa · classificação (' + cup.name + ')', prize, 'premios');
      }
      cup.stage++;
      cup.teams = next;
      if (next.length === 1) {
        cup.champion = next[0];
        cash(state.clubs[cup.champion], state.week, 'Título · ' + cup.name, Math.round((state.leagues[state.clubs[cup.champion].country + '-1']?.tv || 300000) * (cup.id === 'MUN' ? 15 : 6) / 1000) * 1000, 'premios');
      }
    }
    for (const result of results) {
      const club = state.clubs[result.home];
      cash(club, state.week, 'Bilheteria · ' + result.crowd.toLocaleString('pt-BR') + ' torcedores', Math.round(result.crowd * ticketPrice(club)), 'bilheteria');
      club.occupancy = [...(club.occupancy || []), result.crowd / capacityOf(club)].slice(-5);
    }
    roundEconomy(state, results);
    aiEconomy(state);
    for (const club of Object.values(state.clubs)) {
      for (const player of club.players) {
        if (healing.has(player.id) && player.injury > 0) player.injury--;
        // Recuperação semanal do BRASFC (drills.ts · recoverFitness): ~30 pontos numa semana sem
        // carga de treino, um pouco mais para quem tem resistência alta; mínimo 30.
        const recovery = 30 * (0.85 + engineProfile(player).attributes.resistencia / 330);
        player.fitness = clamp(Math.round(player.fitness + recovery), 30, 100);
      }
    }
    youthGrowth(state);
    if (state.week === retireWeek(state)) announceRetirements(state);
    reviewCoaches(state, state.week === state.lastWeek);
    state.results.push(...results);
    const human = new Set(state.coaches.map(coach => coach.clubId));
    state.latest = { week: state.week, matches: results.filter(result => human.has(result.home) || human.has(result.away)), total: results.length };
    state.news.unshift({ week: state.week, text: results.length + ' partidas disputadas.' });
    state.news = state.news.slice(0, 12);
    state.ready = [];
    state.activeCoach = 0;
    if (state.week === state.lastWeek) {
      payLeaguePrizes(state);
      for (const club of Object.values(state.clubs)) if (club.cashflow?.length) club.cashflow[club.cashflow.length - 1].budget = club.budget;
      state.complete = true;
    } else {
      state.week++;
      if (state.mundial && !state.cups.MUN && state.week === state.mundial.weeks[0]) createMundial(state);
    }
    return state.latest;
  }
  function simulateWeek(state) { return finishRound(state, beginRound(state)); }
  /* ---------- partida ao vivo (motor completo) ---------- */
  const highlightTypes = new Set(['goal', 'yellow', 'red', 'injury', 'sub', 'penalty_miss', 'goal_disallowed']);
  // Minuto oficial e tempo de jogo ("24'", "45+2'", "1º tempo"), como Match.minuteLabel do original.
  function liveClock(match) {
    const label = match.finished ? 'Fim de jogo' : match.phase === 'half_time' ? 'Intervalo' : match.minuteLabel(match.tick).replace("'", '') + "'";
    return { label, half: match.half, period: match.finished ? '' : match.phase === 'half_time' ? '' : match.half + 'º tempo',
      progress: Math.min(1, match.half === 1 ? match.tick / 5400 : .5 + (match.tick - (match.halfEnd || 2700)) / 5400) };
  }
  function liveView(match) {
    const stats = M.teamStatsFromEvents(match.events);
    const total = match.possession.home + match.possession.away;
    const halfEnd = match.events.find(event => event.type === 'second_half')?.tick || 0;
    const side = key => ({ goals: match.score[key], possession: total ? Math.round(match.possession[key] / total * 100) : 50, shots: stats[key].shots, onTarget: stats[key].shotsOnTarget,
      offTarget: Math.max(0, stats[key].shots - stats[key].shotsOnTarget), tackles: stats[key].tackles, passErrors: stats[key].passes - stats[key].passesCompleted,
      xg: stats[key].xg, corners: stats[key].corners, fouls: stats[key].fouls, yellows: stats[key].yellows, reds: stats[key].reds });
    const highlights = match.events.filter(event => highlightTypes.has(event.type) && event.side).map(event => {
      const when = clockOf(event.tick, halfEnd);
      return { type: event.type, side: event.side, minute: when.minute, label: when.label, half: !halfEnd || event.tick < halfEnd ? 1 : 2, name: match.player(event.player)?.name || '', other: event.other ? match.player(event.other)?.name || '' : '' };
    });
    return { clock: liveClock(match), home: side('home'), away: side('away'), possession: total ? Math.round(match.possession.home / total * 100) : 50, highlights };
  }
  // Atletas em campo e no banco de um lado, com a energia do momento (tela de substituição).
  function liveSquad(match, side) {
    const team = match.teams[side];
    const shape = M.FORMATIONS[team.tactic.formation];
    const onPitch = match.onPitch(side).filter(state => !state.sentOff).map(state => ({ id: state.id, slot: state.slot, x: shape[state.slot]?.x ?? 50, y: shape[state.slot]?.y ?? 50, slotPos: shape[state.slot]?.position,
      condition: Math.round(state.condition), injured: state.injured, yellow: state.yellow, player: team.byId.get(state.id) }));
    const bench = match.bench(side).map(player => ({ id: player.id, player, condition: Math.round(player.condition) }));
    return { onPitch, bench, subsLeft: match.subsLeft(side), ai: team.ai, formation: team.tactic.formation, mentality: team.tactic.mentality, style: team.tactic.style,
      instructions: team.instructions, pending: match.pending(side) };
  }
  // Decisões do treinador humano durante o jogo (aplicadas pelo motor na parada seguinte, se preciso).
  function liveDecide(match, side, change) {
    const team = match.teams[side];
    if (match.finished) throw Error('A partida já terminou.');
    if ('assistant' in change) { team.ai = Boolean(change.assistant); return; }
    if (change.sub) {
      if (match.subsLeft(side) - match.pending(side).filter(d => d.type === 'sub').length <= 0) throw Error('Sem substituições restantes.');
      match.submit(side, { type: 'sub', outId: change.sub.out, inId: change.sub.in });
      return;
    }
    if (change.formation) {
      if (!M.FORMATIONS[change.formation]) throw Error('Formação inválida.');
      // Mesmo encaixe do "melhor 11" do BRASFC, só com quem está em campo (vagas de expulsos ficam vazias).
      const squad = match.onPitch(side).filter(state => !state.sentOff).map(state => {
        const player = team.byId.get(state.id);
        return { ...player, overall: M.computeOverall(player.attributes, player.position), potential: 0, age: player.age || 25, condition: state.condition };
      });
      match.submit(side, { type: 'formation', value: change.formation, lineup: M.bestEleven(change.formation, squad) });
      return;
    }
    if (change.mentality) { match.submit(side, { type: 'mentality', value: change.mentality }); return; }
    if (change.style) { match.submit(side, { type: 'style', value: change.style }); return; }
    const instructions = { ...team.instructions };
    if (change.intensity) {
      const base = M.presetInstructions(team.tactic.mentality, team.tactic.style);
      const step = change.intensity === 'Alta' ? 1 : change.intensity === 'Baixa' ? -1 : 0;
      instructions.pressao = clamp(base.pressao + step, 1, 5);
      instructions.agressividade = clamp(base.agressividade + step, 1, 5);
    }
    if (change.corridor) instructions.corredor = change.corridor;
    match.submit(side, { type: 'instructions', value: instructions });
  }
  // Turnos em ordem: cada treinador confirma; o último dispara a rodada. Com { live: true } a rodada
  // volta montada para ser jogada ao vivo (a carreira só muda em finishRound).
  function submitTurn(state, options = {}) {
    if (state.complete) throw Error('A temporada já terminou.');
    const coach = state.coaches[state.activeCoach];
    if (!coach || turnDone(state, state.activeCoach)) throw Error('Este treinador já apresentou o time.');
    const key = turnKey(state, state.activeCoach);
    if (state.ready.length + 1 === state.coaches.length) {
      if (options.live) return { round: beginRound(state) };
      state.ready.push(key);
      return simulateWeek(state);
    }
    state.ready.push(key);
    state.activeCoach++;
    return null;
  }
  function nextSeason(state) {
    if (!state.complete) throw Error('Conclua a temporada para avançar.');
    const { rankings, moves } = seasonMoves(state);
    const champions = rankings.map(({ league, rows }) => ({ competition: state.definitions[league.country].name + ' · ' + league.name,
      club: state.clubs[rows[0].id].name }));
    for (const cup of Object.values(state.cups)) {
      if (cup.champion) champions.push({ competition: cup.name, club: state.clubs[cup.champion].name });
    }
    state.history.unshift({ year: state.year, champions });
    state.qualifiers = rankings.filter(({ league }) => league.division === 1).flatMap(({ rows }) => rows.slice(0, 2).map(row => row.id));
    moves.forEach((move, id) => { state.clubs[id].division = move.division; });
    returnLoans(state);
    retirePlayers(state);
    expireContracts(state);
    for (const club of Object.values(state.clubs)) {
      club.lastTrainingWeek = 0;
      for (const player of club.players) {
        player.age++;
        // Jovens evoluem mais com minutos em campo; vindos da base, até o teto deles. Veteranos perdem força.
        const growth = player.age < 25 ? 1 + (player.age < 23 && player.apps >= 12 ? 1 : 0) : player.age >= 34 ? -2 : player.age > 32 ? -1 : 0;
        player.skill = clamp(Math.min(player.skill + growth, growth > 0 && player.ceiling ? Math.max(player.skill, player.ceiling) : 96), 32, 96);
        player.fitness = 100;
        Object.assign(player, { goals: 0, assists: 0, apps: 0, ratingSum: 0, yellows: 0, ban: 0, cupBans: {}, cupYellows: {} });
      }
      club.book = {};
      club.cashflow = [];
      cash(club, state.lastWeek, 'Cota da nova temporada', club.division === 1 ? 1200000 : 700000, 'cotas');
    }
    state.year++;
    youthSeason(state);
    refillSquads(state);
    state.latest = null;
    return arrangeSeason(state);
  }
  function train(state, clubId, focus) {
    const club = state.clubs[clubId];
    if (state.complete || club.lastTrainingWeek === state.week) throw Error('O treino desta rodada já foi usado ou a temporada terminou.');
    if (!['Recuperação', 'Finalização', 'Organização'].includes(focus)) throw Error('Treino inválido.');
    club.lastTrainingWeek = state.week;
    if (focus === 'Recuperação') club.players.forEach(player => { player.fitness = Math.min(100, player.fitness + 11); });
    else {
      const eligible = club.players.filter(player => player.position === (focus === 'Finalização' ? 'ATA' : 'DEF'));
      const rng = random(state.seed + '|' + state.year + '|' + state.week + '|' + clubId);
      const selected = eligible[Math.floor(rng() * eligible.length)];
      if (selected) selected.skill = Math.min(96, selected.skill + 1);
      eligible.forEach(player => { player.fitness = Math.max(48, player.fitness - 4); });
    }
    return focus + ' concluído.';
  }
  function playerPrice(player) { return Math.max(100000, Math.round((player.skill ** 2 * (player.age < 26 ? 315 : 225)) / 10000) * 10000); }
  function transfer(state, from, to, playerId, selling = false, agreed = null, terms = null) {
    if (state.complete) throw Error('A janela reabre na próxima temporada.');
    const origin = state.clubs[from], destination = state.clubs[to];
    if (!origin || !destination || from === to) throw Error('Clubes da transferência inválidos.');
    const index = origin.players.findIndex(player => player.id === playerId);
    if (index < 0) throw Error('O jogador já saiu desse clube.');
    const player = origin.players[index];
    if (player.loan) throw Error('Jogador emprestado não pode ser negociado.');
    if (origin.players.length <= 15 || origin.players.filter(entry => entry.position === player.position).length <= (player.position === 'GOL' ? 1 : 3)) {
      throw Error('O clube de origem precisa manter cobertura no elenco.');
    }
    if (destination.players.length >= 35) throw Error('O clube de destino atingiu o limite do elenco.');
    const price = Number.isFinite(agreed) && agreed > 0 ? Math.round(agreed) : selling ? Math.round(playerPrice(player) * 0.8) : playerPrice(player);
    if (destination.budget < price) throw Error('O clube de destino tem saldo insuficiente.');
    origin.players.splice(index, 1);
    origin.tactic.starters = origin.tactic.starters.filter(id => id !== player.id);
    destination.players.push(player);
    player.salary = terms?.salary ? Math.round(terms.salary / 100) * 100 : Math.max(player.salary, salaryDemand(player));
    player.contract = terms?.years ? Number(terms.years) + 1 : 3;
    cash(origin, state.week, 'Venda · ' + player.name, price, 'vendas');
    cash(destination, state.week, 'Contratação · ' + player.name, -price, 'compras');
    state.marketLedger.unshift({ week: state.week, name: player.name, from, to, price });
    state.marketLedger = state.marketLedger.slice(0, 60);
    return { player, price, origin, destination };
  }

  /* ---------- categorias de base ---------- */
  // Investimento por rodada em cada nível da base: melhora a qualidade da peneira, a precisão do olheiro e a evolução dos juniores.
  const ACADEMY_COST = { 1: 8000, 2: 18000, 3: 32000, 4: 50000, 5: 75000 };
  const YOUTH_LIMIT = 10, PENEIRA_PICKS = 2;
  const YOUTH_POSITIONS = ['GOL', 'DEF', 'DEF', 'MEI', 'MEI', 'ATA', 'ATA', 'DEF', 'MEI'];
  function ensureCareerFields(state) {
    state.peneira ||= {};
    state.retireTalks ||= [];
    state.jobOffers ||= [];
    state.alerts ||= [];
    for (const club of Object.values(state.clubs)) {
      club.youth ||= [];
      if (!(club.academy >= 1)) club.academy = club.division === 1 ? 2 : 1;
    }
    state.coaches.forEach((coach, index) => {
      coach.history ||= coach.clubId ? [{ clubId: coach.clubId, from: state.year }] : [];
      coach.lowStreak ||= 0;
      // Saves da 0.7: o demitido ainda apontava para o clube antigo.
      if (coach.fired && coach.clubId) {
        const ready = state.ready.indexOf(coach.clubId);
        if (ready >= 0) state.ready[ready] = 'livre:' + index;
        releaseClub(state, state.clubs[coach.clubId]);
        coach.clubId = null;
      }
    });
    for (const offer of state.jobOffers) {
      if (offer.deadline) continue;
      offer.deadline = stamp(state.year, offer.expires || state.week + JOB_DAYS);
      offer.kind = offer.kind === 'demissao' ? 'livre' : offer.kind;
      offer.tier ||= 'parecido';
    }
  }
  function playerName(rng) { return given[Math.floor(rng() * given.length)] + ' ' + family[Math.floor(rng() * family.length)]; }
  // Um garoto da peneira. O teto (força máxima que ele pode alcançar) é escondido; o olheiro mostra uma estimativa,
  // mais precisa quanto maior o investimento na base.
  function youthProspect(state, club, tag) {
    const rng = random(state.seed + '|base|' + club.id + '|' + state.year + '|' + tag);
    const level = club.academy || 1;
    const ceiling = clamp(Math.round(54 + level * 3.5 + rng() * 26 + ((club.strength || 60) - 60) * .25), 50, 94);
    const skill = clamp(Math.round(ceiling * .55 + rng() * 9), 30, 70);
    const error = Math.round((rng() * 2 - 1) * (14 - level * 2.4));
    return {
      id: club.id + ':b' + state.year + '-' + tag, name: playerName(rng), position: YOUTH_POSITIONS[Math.floor(rng() * YOUTH_POSITIONS.length)],
      age: 15 + Math.floor(rng() * 3), skill, start: skill, ceiling, scouted: clamp(ceiling + error, 45, 96), potential: clamp(Math.round((ceiling - 40) / 7), 3, 8),
      fitness: 100, goals: 0, salary: 0, youth: true
    };
  }
  // Estrelas de potencial (1 a 5, de meia em meia) a partir da força máxima estimada.
  function potentialStars(value) { return clamp(Math.round((value - 50) / 9 * 2) / 2 + .5, .5, 5); }
  function openPeneira(state, club, human) {
    const prospects = Array.from({ length: human ? 5 : 3 }, (_, index) => youthProspect(state, club, index));
    if (human) { state.peneira[club.id] = { year: state.year, picks: 0, prospects }; return; }
    prospects.sort((a, b) => b.ceiling - a.ceiling).slice(0, PENEIRA_PICKS).forEach(prospect => {
      if (club.youth.length < YOUTH_LIMIT) club.youth.push(prospect);
    });
  }
  function signProspect(state, clubId, prospectId) {
    const club = state.clubs[clubId], peneira = state.peneira[clubId];
    const prospect = peneira?.prospects.find(entry => entry.id === prospectId);
    if (!prospect) throw Error('Esse garoto não está mais na peneira.');
    if (peneira.picks >= PENEIRA_PICKS) throw Error('Você já escolheu ' + PENEIRA_PICKS + ' garotos nesta peneira.');
    if (club.youth.length >= YOUTH_LIMIT) throw Error('A base já tem ' + YOUTH_LIMIT + ' juniores. Promova ou dispense alguém antes.');
    const cost = 10000 * club.academy;
    cash(club, state.week, 'Base · contratação de ' + prospect.name, -cost, 'base');
    peneira.picks++;
    peneira.prospects = peneira.prospects.filter(entry => entry !== prospect);
    club.youth.push(prospect);
    return prospect;
  }
  function setAcademy(state, clubId, level) {
    const value = Number(level);
    if (!ACADEMY_COST[value]) throw Error('Nível de investimento inválido.');
    state.clubs[clubId].academy = value;
    return value;
  }
  function releaseYouth(state, clubId, playerId) {
    const club = state.clubs[clubId];
    const player = club.youth.find(entry => entry.id === playerId);
    if (!player) throw Error('Junior não encontrado.');
    club.youth = club.youth.filter(entry => entry !== player);
    return player;
  }
  function promoteYouth(state, clubId, playerId) {
    const club = state.clubs[clubId];
    const player = club.youth.find(entry => entry.id === playerId);
    if (!player) throw Error('Junior não encontrado.');
    if (player.age < 16) throw Error('Só juniores com 16 anos ou mais podem subir ao profissional.');
    if (club.players.length >= 35) throw Error('O elenco profissional já tem 35 jogadores.');
    club.youth = club.youth.filter(entry => entry !== player);
    delete player.youth;
    delete player.scouted;
    Object.assign(player, { salary: Math.max(2000, Math.round(salaryDemand(player) * .6 / 100) * 100), contract: 3, fitness: 100,
      injury: 0, ban: 0, yellows: 0, assists: 0, apps: 0, ratingSum: 0, goals: 0, cupBans: {}, cupYellows: {} });
    club.players.push(player);
    assignPositions(club);
    return player;
  }
  // Evolução semanal dos juniores: mais rápida com investimento alto e longe do teto.
  function youthGrowth(state) {
    for (const club of Object.values(state.clubs)) {
      for (const player of club.youth || []) {
        if (player.skill >= player.ceiling) continue;
        const rng = random(state.seed + '|evolucao|' + state.year + '|' + state.week + '|' + player.id);
        if (rng() < .1 + club.academy * .035 + (player.ceiling - player.skill) / 260) player.skill++;
      }
    }
  }
  // Virada de temporada da base: juniores fazem aniversário; aos 19 sobem ou saem. A IA promove quem já tem nível.
  function youthSeason(state) {
    const humans = new Set(state.coaches.map(coach => coach.clubId));
    for (const club of Object.values(state.clubs)) {
      const human = humans.has(club.id);
      for (const player of [...club.youth]) {
        player.age++;
        const weakest = Math.min(...club.players.filter(entry => entry.position === player.position).map(entry => entry.skill), 99);
        if (!human && player.age >= 17 && (player.skill >= weakest || player.age >= 19) && player.skill >= weakest - 6 && club.players.length < 30) {
          promoteYouth(state, club.id, player.id);
          continue;
        }
        if (player.age >= 19) {
          club.youth = club.youth.filter(entry => entry !== player);
          if (human) state.news.unshift({ week: 1, text: player.name + ' completou 19 anos e deixou a base do ' + club.name + ' sem ser promovido.' });
        }
      }
      delete state.peneira[club.id];
      openPeneira(state, club, human);
    }
  }

  /* ---------- aposentadoria ---------- */
  function retireWeek(state) { return Math.max(2, Math.floor(state.lastWeek * .7)); }
  function retireChance(player) {
    if (player.age >= 38) return 1;
    if (player.age < 33) return 0;
    return Math.min(.95, (player.age - 32) * .17 + (player.skill < 62 ? .12 : 0));
  }
  // Na reta final da temporada, os veteranos anunciam a aposentadoria. No clube de treinador, ele pode tentar convencê-los.
  function announceRetirements(state) {
    const humans = new Set(state.coaches.map(coach => coach.clubId));
    for (const club of Object.values(state.clubs)) {
      for (const player of club.players) {
        if (player.retiring || player.loan || !retireChance(player)) continue;
        if (random(state.seed + '|aposentadoria|' + state.year + '|' + player.id)() >= retireChance(player)) continue;
        player.retiring = state.year;
        if (humans.has(club.id)) {
          state.retireTalks.push({ id: player.id, clubId: club.id, year: state.year, done: false });
          state.news.unshift({ week: state.week, text: player.name + ' (' + player.age + ' anos) anunciou que vai se aposentar no fim da temporada.' });
        }
      }
    }
  }
  // Conversa para adiar a aposentadoria: uma tentativa por jogador, com aumento de 15% ou 30% e mais uma temporada de contrato.
  function convinceToStay(state, clubId, playerId, raise) {
    const talk = state.retireTalks.find(entry => entry.id === playerId && entry.clubId === clubId && !entry.done);
    const player = state.clubs[clubId]?.players.find(entry => entry.id === playerId);
    if (!talk || !player) throw Error('Não há conversa pendente com esse jogador.');
    if (![.15, .3].includes(Number(raise))) throw Error('Aumento inválido.');
    talk.done = true;
    const chance = clamp(.2 + Number(raise) * 1.4 + (player.age <= 35 ? .18 : 0) - (player.age >= 37 ? .25 : 0) + (player.skill >= 70 ? .08 : 0), .05, .9);
    const stays = random(state.seed + '|convencer|' + state.year + '|' + playerId)() < chance;
    talk.result = stays ? 'ficou' : 'saiu';
    if (stays) {
      delete player.retiring;
      player.salary = Math.round(player.salary * (1 + Number(raise)) / 100) * 100;
      player.contract = Math.max(player.contract || 1, 2);
    }
    return { stays, chance };
  }
  function acceptRetirement(state, clubId, playerId) {
    const talk = state.retireTalks.find(entry => entry.id === playerId && entry.clubId === clubId && !entry.done);
    if (!talk) throw Error('Não há conversa pendente com esse jogador.');
    talk.done = true;
    talk.result = 'saiu';
  }
  function retirePlayers(state) {
    const humans = new Set(state.coaches.map(coach => coach.clubId));
    state.retired = [];
    for (const club of Object.values(state.clubs)) {
      for (const player of club.players.filter(entry => entry.retiring)) {
        club.players.splice(club.players.indexOf(player), 1);
        club.tactic.starters = club.tactic.starters.filter(id => id !== player.id);
        state.retired.push({ name: player.name, age: player.age, clubId: club.id, skill: player.skill });
        if (humans.has(club.id)) state.news.unshift({ week: 1, text: player.name + ' se aposentou no ' + club.name + '.' });
      }
    }
    state.retireTalks = [];
  }
  // Mínimo por posição. A IA completa o elenco até 22 com juniores e jogadores sem clube; o clube de treinador só recebe
  // reposição sem custo quando fica abaixo do mínimo.
  const SQUAD_MIN = { GOL: 2, DEF: 6, MEI: 6, ATA: 4 };
  function freeAgent(state, club, position, index) {
    const rng = random(state.seed + '|livre|' + state.year + '|' + club.id + '|' + index);
    const skill = clamp(Math.round((club.strength || 60) - 6 + rng() * 10), 38, 88);
    return { id: club.id + ':l' + state.year + '-' + index, name: playerName(rng), position, age: 21 + Math.floor(rng() * 9), skill,
      potential: 3 + Math.floor(rng() * 5), fitness: 100, goals: 0, salary: Math.round(skill * skill * 2.8 / 100) * 100, contract: 2,
      injury: 0, ban: 0, yellows: 0, assists: 0, apps: 0, ratingSum: 0, cupBans: {}, cupYellows: {} };
  }
  function refillSquads(state) {
    const humans = new Set(state.coaches.map(coach => coach.clubId));
    for (const club of Object.values(state.clubs)) {
      const human = humans.has(club.id);
      let added = 0;
      const need = () => Object.entries(SQUAD_MIN).find(([position, count]) => club.players.filter(player => player.position === position).length < count)?.[0];
      for (let guard = 0; guard < 30; guard++) {
        let position = need();
        if (!position && (human || club.players.length >= 22)) break;
        if (!position) position = ['DEF', 'MEI', 'ATA', 'MEI', 'DEF'][club.players.length % 5];
        const junior = !human && club.youth.filter(player => player.position === position && player.age >= 16).sort((a, b) => b.skill - a.skill)[0];
        if (junior) { promoteYouth(state, club.id, junior.id); continue; }
        const player = freeAgent(state, club, position, added++);
        club.players.push(player);
        if (human) state.news.unshift({ week: 1, text: player.name + ' (' + position + ') chegou sem custo para completar o elenco do ' + club.name + '.' });
      }
      assignPositions(club);
    }
  }

  /* ---------- diretoria, demissão e propostas de emprego ---------- */
  function standingOf(state, club) {
    const league = state.leagues[club.country + '-' + club.division];
    if (!league) return null;
    const rows = sortTable(league.table, state.clubs);
    const rank = rows.findIndex(entry => entry.id === club.id) + 1;
    const expected = Object.keys(league.table).map(id => state.clubs[id]).sort((a, b) => b.strength - a.strength).findIndex(entry => entry.id === club.id) + 1;
    return { league, rows, rank, expected, size: rows.length, games: league.table[club.id]?.games || 0 };
  }
  // Confiança da diretoria (0–100): campanha contra o esperado pela força do elenco, saldo negativo e dívida bancária.
  function boardConfidence(state, clubId) {
    const club = state.clubs[clubId], standing = standingOf(state, club);
    if (!standing) return 70;
    const weight = Math.min(1, standing.games / Math.max(4, standing.size - 1));
    const debt = (club.loans || []).reduce((sum, loan) => sum + loan.principal + loan.interest, 0);
    return Math.round(clamp(82 + (standing.expected - standing.rank) * 7 * weight + (club.budget < 0 ? -15 : 0) + (debt > Math.max(0, club.budget) * 2 ? -8 : 0), 5, 100));
  }
  // Mercado de treinadores. Toda proposta tem prazo em rodadas; quem está sem clube recebe propostas com mais frequência.
  // Os clubes vêm só dos países ativos e sem treinador humano. A faixa (maior, parecido, menor) depende da reputação.
  const stamp = (year, week) => year * 100 + week;
  const JOB_DAYS = 3;
  function seasonMoves(state) {
    const rankings = Object.values(state.leagues).map(league => ({ league, rows: sortTable(league.table, state.clubs) }));
    const moves = new Map();
    for (const { league, rows } of rankings) {
      const below = rankings.find(entry => entry.league.country === league.country && entry.league.division === league.division + 1);
      if (!below) continue;
      const count = Math.min(Math.max(0, league.relegated), Math.floor(rows.length / 2), Math.floor(below.rows.length / 2));
      if (!count) continue;
      rows.slice(-count).forEach(row => moves.set(row.id, { division: below.league.division, kind: 'cai' }));
      below.rows.slice(0, count).forEach(row => moves.set(row.id, { division: league.division, kind: 'sobe' }));
    }
    return { rankings, moves };
  }
  function turnKey(state, index) { return state.coaches[index].clubId || 'livre:' + index; }
  function turnDone(state, index) { return state.ready.includes(turnKey(state, index)); }
  // Referência do treinador: o clube atual ou o último, e a reputação (0–100) construída pelas campanhas.
  function coachStanding(state, index) {
    const coach = state.coaches[index];
    const club = state.clubs[coach.clubId || coach.fired?.clubId || coach.history?.[coach.history.length - 1]?.clubId];
    const reputation = coach.reputation ?? (coach.clubId ? boardConfidence(state, coach.clubId) : 50);
    // A reputação desloca a faixa: demitido de um clube grande passa a ser procurado por clubes um pouco menores.
    return { club, reputation, rating: (club ? clubRating(club) : 60) + (reputation - 55) / 8 };
  }
  function jobCandidates(state, index, count, kind) {
    const coach = state.coaches[index];
    const { club: base, reputation, rating } = coachStanding(state, index);
    const humans = new Set(state.coaches.map(entry => entry.clubId));
    const taken = new Set(state.jobOffers.filter(offer => offer.coach === index).map(offer => offer.clubId));
    const pool = Object.values(state.clubs).filter(club => !humans.has(club.id) && !taken.has(club.id) && club.id !== coach.fired?.clubId &&
      state.countries.includes(club.country) && state.leagues[club.country + '-' + club.division]);
    const rng = random(state.seed + '|emprego|' + state.year + '|' + state.week + '|' + index + '|' + kind + '|' + state.jobOffers.length);
    const pickFrom = list => list.length ? list[Math.floor(rng() * list.length)] : null;
    const moves = kind === 'fim' ? seasonMoves(state).moves : new Map();
    const chosen = [];
    for (let n = 0; n < count; n++) {
      // Quanto melhor a reputação, mais chance de um clube maior; sempre existe chance para os três lados.
      const roll = rng(), better = .22 + reputation / 100 * .33, similar = better + .4;
      const tier = roll < better ? 'maior' : roll < similar ? 'parecido' : 'menor';
      const abroad = rng() < .25;
      const local = pool.filter(club => !chosen.some(pick => pick.club === club) && (abroad || !base || club.country === base.country));
      const options = local.length ? local : pool.filter(club => !chosen.some(pick => pick.club === club));
      const gap = club => clubRating(club) - rating;
      let list = options.filter(club => tier === 'maior' ? gap(club) >= 1.5 && gap(club) <= 12 : tier === 'menor' ? gap(club) <= -1.5 && gap(club) >= -12 : Math.abs(gap(club)) < 2.5);
      // Fim de temporada: metade das vezes vem um clube com história (subiu, caiu ou meio de tabela).
      if (kind === 'fim' && rng() < .5) {
        const story = list.filter(club => moves.has(club.id));
        if (story.length) list = story;
      }
      if (!list.length) list = [...options].sort((a, b) => Math.abs(gap(a)) - Math.abs(gap(b))).slice(0, 8);
      const club = pickFrom(list);
      if (club) chosen.push({ club, tier: gap(club) >= 1.5 ? 'maior' : gap(club) <= -1.5 ? 'menor' : 'parecido', move: moves.get(club.id)?.kind || null });
    }
    return chosen;
  }
  function jobReason(state, club, tier, move, kind) {
    const league = state.leagues[club.country + '-' + club.division];
    const standing = standingOf(state, club);
    if (move === 'sobe') return 'Acabou de subir e quer um treinador para a nova divisão.';
    if (move === 'cai') return 'Foi rebaixado e quer voltar logo com você.';
    if (kind === 'fim' && standing?.games) {
      if (standing.rank === 1) return 'Campeão da ' + league.name + ', quer seguir vencendo com você.';
      if (standing.rank <= 3) return 'Terminou em ' + standing.rank + 'º na ' + league.name + ' e quer brigar pelo título.';
      if (standing.rank > standing.size * .7) return 'Sofreu na ' + league.name + ' e quer uma temporada mais tranquila.';
      return 'Terminou no meio da tabela e quer subir de patamar.';
    }
    if (standing && standing.games && standing.rank > standing.size * .7) return 'Está em ' + standing.rank + 'º na ' + league.name + ' e precisa de uma reação.';
    if (standing && standing.games && standing.rank <= 3) return 'Briga lá em cima na ' + league.name + ' e quer um treinador à altura.';
    return tier === 'maior' ? 'Gostou do seu trabalho e quer dar um passo maior com você.' : tier === 'menor' ? 'Oferece um projeto para você comandar com tranquilidade.' :
      'Quer um treinador do seu perfil para a próxima fase.';
  }
  function offerJobs(state, index, count, kind) {
    const deadline = kind === 'fim' ? stamp(state.year + 1, 2) : stamp(state.year, state.week + JOB_DAYS);
    const made = [];
    for (const { club, tier, move } of jobCandidates(state, index, count, kind)) {
      const offer = { id: state.year + '-' + state.week + '-' + index + '-' + club.id, coach: index, clubId: club.id, kind, tier, move, year: state.year,
        week: state.week, deadline, reason: jobReason(state, club, tier, move, kind), seen: false };
      state.jobOffers.push(offer);
      made.push(offer);
    }
    if (made.length) state.news.unshift({ week: state.week, text: state.coaches[index].name + ' recebeu ' + (made.length === 1 ? 'uma proposta' : made.length + ' propostas') + ' de emprego.' });
    return made;
  }
  // Rodadas que ainda restam para responder (a proposta vale até a rodada do prazo, inclusive).
  function jobDaysLeft(state, offer) {
    const now = stamp(state.year, state.complete ? state.lastWeek + 1 : state.week);
    if (Math.floor(offer.deadline / 100) > state.year) return null;
    return Math.max(0, offer.deadline - now + 1);
  }
  function fireCoach(state, index, reason) {
    const coach = state.coaches[index], club = state.clubs[coach.clubId];
    const board = boardConfidence(state, club.id);
    coach.reputation = Math.round(clamp((coach.reputation ?? 55) * .6 + board * .4, 10, 95));
    coach.fired = { year: state.year, week: state.week, clubId: club.id, reason };
    const last = coach.history[coach.history.length - 1];
    if (last && last.clubId === club.id && !last.until) last.until = state.year;
    releaseClub(state, club);
    coach.clubId = null;
    Object.assign(coach, { warned: null, lowStreak: 0 });
    state.jobOffers = state.jobOffers.filter(offer => offer.coach !== index);
    state.news.unshift({ week: state.week, text: 'A diretoria do ' + club.name + ' demitiu o treinador ' + coach.name + '.' });
    state.alerts.push({ coach: index, type: 'demissao', text: reason });
    if (!state.complete && state.week < state.lastWeek) offerJobs(state, index, 2 + (random(state.seed + '|demitido|' + state.year + '|' + index)() < .5 ? 1 : 0), 'livre');
  }
  // O clube sem treinador humano volta para a IA.
  function releaseClub(state, club) {
    delete club.tactic.coach;
    club.tactic = normalizeTactic(club.tactic, club, false);
    club.tactic.starters = [];
    state.retireTalks = state.retireTalks.filter(talk => talk.clubId !== club.id);
    delete state.peneira[club.id];
  }
  // Revisão depois de cada rodada: prazos das propostas, ultimato e demissão, sondagens de outros clubes e, para quem
  // está sem clube, propostas novas de vez em quando. No fim da temporada todos recebem propostas.
  function reviewCoaches(state, seasonEnd = false) {
    const now = stamp(state.year, state.week);
    state.jobOffers = state.jobOffers.filter(offer => seasonEnd ? false : offer.deadline > now);
    state.coaches.forEach((coach, index) => {
      const rng = random(state.seed + '|mercado|' + state.year + '|' + state.week + '|' + index);
      if (!coach.clubId) {
        if (seasonEnd) { offerJobs(state, index, 3 + (rng() < .5 ? 1 : 0), 'fim'); return; }
        const open = state.jobOffers.filter(offer => offer.coach === index).length;
        if (open < 4 && rng() < (open ? .22 : .5)) offerJobs(state, index, 1, 'livre');
        return;
      }
      const club = state.clubs[coach.clubId];
      const board = boardConfidence(state, club.id);
      const settled = state.week >= Math.max(5, Math.floor(state.lastWeek * .3));
      if (seasonEnd) {
        coach.reputation = Math.round(clamp((coach.reputation ?? 55) * .5 + board * .5, 10, 95));
        if (board < 35) { fireCoach(state, index, 'A diretoria não renovou a confiança depois da temporada.'); offerJobs(state, index, 3 + (rng() < .5 ? 1 : 0), 'fim'); return; }
        offerJobs(state, index, 2 + (rng() < .5 ? 1 : 0), 'fim');
        return;
      }
      coach.lowStreak = board < 30 && settled ? coach.lowStreak + 1 : 0;
      if (board >= 45) coach.warned = null;
      if (coach.lowStreak >= 3 && !coach.warned) {
        coach.warned = { year: state.year, week: state.week };
        state.alerts.push({ coach: index, type: 'ultimato', text: 'A diretoria do ' + club.name + ' está insatisfeita. Sem reação nas próximas rodadas, você será demitido.' });
        state.news.unshift({ week: state.week, text: 'Ultimato: a diretoria do ' + club.name + ' cobra resultados de ' + coach.name + '.' });
      } else if (coach.warned && coach.lowStreak >= 6) {
        fireCoach(state, index, 'A campanha ficou abaixo do esperado mesmo depois do ultimato.');
      } else if (settled && state.week < state.lastWeek - 1 && !state.jobOffers.some(offer => offer.coach === index) &&
        rng() < .05 + (board >= 80 ? .05 : 0)) {
        // Sondagem no meio da temporada: rara, de qualquer faixa.
        coach.reputation = Math.round(clamp((coach.reputation ?? 55) * .7 + board * .3, 10, 95));
        offerJobs(state, index, 1, 'proposta');
      }
    });
  }
  function switchClub(state, index, clubId) {
    const coach = state.coaches[index];
    const humans = new Set(state.coaches.map(entry => entry.clubId));
    const target = state.clubs[clubId], old = state.clubs[coach.clubId];
    if (!target || humans.has(clubId)) throw Error('Esse clube já tem treinador.');
    const last = coach.history[coach.history.length - 1];
    if (old && last && last.clubId === old.id && !last.until) last.until = state.year;
    coach.history.push({ clubId, from: state.year });
    coach.clubId = clubId;
    Object.assign(coach, { fired: null, warned: null, lowStreak: 0 });
    delete target.tactic.coach;
    target.tactic.starters = [];
    if (old) releaseClub(state, old);
    state.jobOffers = state.jobOffers.filter(offer => offer.coach !== index && offer.clubId !== clubId);
    if (!state.peneira[clubId]) openPeneira(state, target, true);
  }
  function acceptJob(state, offerId) {
    const offer = state.jobOffers.find(entry => entry.id === offerId);
    if (!offer) throw Error('A proposta não está mais disponível.');
    const coach = state.coaches[offer.coach], from = state.clubs[coach.clubId];
    switchClub(state, offer.coach, offer.clubId);
    state.news.unshift({ week: state.week, text: coach.name + (from ? ' deixou o ' + from.name + ' e' : '') + ' assumiu o ' + state.clubs[offer.clubId].name + '.' });
    return state.clubs[offer.clubId];
  }
  function declineJob(state, offerId) {
    const offer = state.jobOffers.find(entry => entry.id === offerId);
    if (!offer) throw Error('A proposta não está mais disponível.');
    state.jobOffers = state.jobOffers.filter(entry => entry !== offer);
  }
  function jobsOf(state, index) { return state.jobOffers.filter(offer => offer.coach === index); }
  // Compatibilidade: propostas de quem está sem clube.
  function pendingJob(state, index) { return state.coaches[index]?.clubId ? [] : jobsOf(state, index); }

  /* ---------- empréstimo de jogadores ---------- */
  const LOAN_SHARES = [.5, .75, 1];
  // Clubes da IA interessados num jogador emprestado: seriam titulares com ele e têm espaço no elenco.
  function loanSuitors(state, fromId, playerId) {
    const origin = state.clubs[fromId];
    const player = origin?.players.find(entry => entry.id === playerId);
    if (!player) throw Error('Jogador não encontrado.');
    loanCheck(state, origin, player);
    const humans = new Set(state.coaches.map(coach => coach.clubId));
    const rng = random(state.seed + '|interessados|' + state.year + '|' + state.week + '|' + playerId);
    return Object.values(state.clubs).filter(club => !humans.has(club.id) && club.country === origin.country && club.players.length < 33)
      .map(club => {
        const peers = club.players.filter(entry => entry.position === player.position).map(entry => entry.skill).sort((a, b) => b - a);
        const bar = peers[player.position === 'GOL' ? 0 : Math.min(peers.length - 1, 3)] ?? 0;
        return { club, fit: player.skill - bar + rng() * 4 };
      })
      .filter(item => item.fit > -1).sort((a, b) => b.fit - a.fit).slice(0, 3)
      .map(({ club, fit }) => {
        const share = fit > 6 ? 1 : fit > 2 ? .75 : .5;
        const fee = fit > 5 ? Math.round(playerPrice(player) * .05 / 10000) * 10000 : 0;
        return { clubId: club.id, share, fee };
      });
  }
  function loanCheck(state, origin, player) {
    if (state.complete) throw Error('Os empréstimos reabrem na próxima temporada.');
    if (player.loan) throw Error('Esse jogador já está emprestado.');
    if (player.retiring) throw Error('O jogador vai se aposentar no fim da temporada.');
    if (origin.players.length <= 16 || origin.players.filter(entry => entry.position === player.position).length <= (player.position === 'GOL' ? 2 : 4)) {
      throw Error('O clube precisa manter cobertura nessa posição.');
    }
  }
  // Move o jogador até o fim da temporada. Quem recebe paga a parte combinada do salário e a taxa; o dono paga o resto.
  function lendPlayer(state, fromId, toId, playerId, share, fee = 0) {
    const origin = state.clubs[fromId], destination = state.clubs[toId];
    const player = origin?.players.find(entry => entry.id === playerId);
    if (!player || !destination || fromId === toId) throw Error('Empréstimo inválido.');
    if (!LOAN_SHARES.includes(Number(share))) throw Error('Parte do salário inválida.');
    loanCheck(state, origin, player);
    if (destination.players.length >= 35) throw Error('O clube de destino atingiu o limite do elenco.');
    origin.players.splice(origin.players.indexOf(player), 1);
    origin.tactic.starters = origin.tactic.starters.filter(id => id !== player.id);
    destination.players.push(player);
    player.loan = { from: fromId, share: Number(share), year: state.year, fee: Number(fee) || 0 };
    if (fee > 0) {
      cash(destination, state.week, 'Taxa de empréstimo · ' + player.name, -fee, 'compras');
      cash(origin, state.week, 'Taxa de empréstimo · ' + player.name, fee, 'vendas');
    }
    state.marketLedger.unshift({ week: state.week, name: player.name, from: fromId, to: toId, price: fee, loan: true });
    state.marketLedger = state.marketLedger.slice(0, 60);
    return player;
  }
  // Pedido a um clube da IA. Ele não cede titulares; a chance cresce com a parte do salário assumida e com a taxa.
  function requestLoan(state, toId, ownerId, playerId, share, fee = 0) {
    const owner = state.clubs[ownerId];
    const player = owner?.players.find(entry => entry.id === playerId);
    if (!player) throw Error('Jogador não encontrado.');
    if (state.coaches.some(coach => coach.clubId === ownerId)) throw Error('Empréstimos entre treinadores não estão disponíveis.');
    loanCheck(state, owner, player);
    state.loanTalks ||= {};
    const key = state.year + '-' + state.week;
    if (state.loanTalks[player.id] === key) throw Error('O ' + owner.name + ' já respondeu sobre esse jogador nesta rodada.');
    state.loanTalks[player.id] = key;
    if (lineUp(owner).some(entry => entry.id === player.id)) return { accepted: false, reason: 'O ' + owner.name + ' não empresta titulares.' };
    const price = playerPrice(player);
    const chance = clamp(.15 + Number(share) * .45 + (fee > 0 ? .12 + Math.min(.25, fee / price * 2) : 0) + (player.age <= 23 ? .1 : 0), .05, .95);
    if (random(state.seed + '|pedido|' + key + '|' + player.id + '|' + share + '|' + fee)() >= chance) {
      return { accepted: false, reason: 'O ' + owner.name + ' recusou. Ofereça uma parte maior do salário ou uma taxa.' };
    }
    if (fee > 0 && state.clubs[toId].budget < fee) throw Error('Saldo insuficiente para a taxa.');
    lendPlayer(state, ownerId, toId, playerId, share, fee);
    return { accepted: true };
  }
  // Fim da temporada: emprestados voltam ao clube de origem.
  function returnLoans(state) {
    const humans = new Set(state.coaches.map(coach => coach.clubId));
    for (const club of Object.values(state.clubs)) {
      for (const player of club.players.filter(entry => entry.loan)) {
        const home = state.clubs[player.loan.from];
        club.players.splice(club.players.indexOf(player), 1);
        club.tactic.starters = club.tactic.starters.filter(id => id !== player.id);
        delete player.loan;
        if (!home) continue;
        home.players.push(player);
        if (humans.has(home.id) || humans.has(club.id)) state.news.unshift({ week: 1, text: player.name + ' voltou do empréstimo ao ' + home.name + '.' });
      }
    }
  }
  // Parte do salário dos emprestados que fica com o clube dono (cobrada na folha dele a cada rodada).
  function loanWagesOwed(state) {
    const owed = {};
    for (const club of Object.values(state.clubs)) for (const player of club.players) {
      if (player.loan && player.loan.share < 1) owed[player.loan.from] = (owed[player.loan.from] || 0) + Math.round(player.salary * (1 - player.loan.share));
    }
    return owed;
  }
  function loanedOut(state, clubId) {
    return Object.values(state.clubs).flatMap(club => club.players.filter(player => player.loan?.from === clubId).map(player => ({ player, club })));
  }

  return { ACADEMY_COST, YOUTH_LIMIT, PENEIRA_PICKS, LOAN_SHARES, potentialStars, signProspect, setAcademy, releaseYouth, promoteYouth, retireWeek, convinceToStay,
    acceptRetirement, boardConfidence, acceptJob, declineJob, pendingJob, jobsOf, jobDaysLeft, turnKey, turnDone, seasonMoves, loanSuitors, lendPlayer, requestLoan, loanedOut, loanWagesOwed,
    motor: M, engineVersion: M.ENGINE_VERSION, GRID, SHAPES, gridSlots, gridFormation, ensureFormation, formationName, gridOf, saveGrid, moveInGrid, benchList, applyShape, autoGrid, slotFit, saveLineupPreset, loadLineupPreset, deleteLineupPreset, PRESET_LIMIT, YEAR, defaultFormation, previewClub, clubRating, positions, formations, slots, mentalities, playStyles, detailed, coarseOf, attributeKeys, attributeNames, attributes, countries, countryName, hash, random, clamp, fictionalPlayer, defaultCatalog,
    roundRobin, sortTable, createCareer, prepareState, beginRound, finishRound, cupStageName, liveView, liveSquad, liveDecide, liveClock, ticketPrice, ticketBase, priceEffect, expectedCrowd, capacityOf, setTicket, worksOptions, expandStadium, maintenanceOf, wagesOf, sponsorOffers, chooseSponsor, negotiateSponsor,
    LOAN_TERMS, loanLimit, takeLoan, repayLoan, loanPayoff, salaryDemand, renewContract, contractEnd, autoRenewOn, setAutoRenew, lineUp, benchOf, available, banFor, cupFixtures, resumeRound, teamSetup, strength, engineProfile, submitTurn, nextSeason, train, playerPrice, transfer };
})();
