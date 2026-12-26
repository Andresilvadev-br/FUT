'use strict';

globalThis.V2 = (() => {
  // Motor de partidas do BRASFC original (vendor/brasfc-motor → src/motor-brasfc.js).
  const M = globalThis.BRASFC_MOTOR || (typeof require === 'function' ? require('./motor-brasfc.js') : null);
  if (!M) throw Error('Motor do BRASFC não carregado.');
  const YEAR = 2026;
  const PREVIOUS_FOOTBALL = 'v2-football-1';
  const EARLY_EQUILIBRIUM = 'v2-football-2';
  const MEASURED_EQUILIBRIUM = 'v2-football-3';
  const TERRITORIAL = 'v2-football-4';
  const TERRITORIAL_WITH_EDGE = 'v2-football-5';
  const TERRITORIAL_FAIR = 'v2-football-6';
  const POSITIONAL_FOOTBALL = 'v2-football-7';
  const UNIFIED_FAST = 'v2-football-8';
  // Revisão 9: mesmo motor rápido da 8, com expulsões na frequência do futebol real.
  const CALM_CARDS = 'v2-football-9';
  // Revisão 10: igual à 9, com acréscimos na medida do futebol real (não mais 5 a 8 minutos em todo jogo).
  const SHORT_STOPPAGE = 'v2-football-10';
  const SHOT_REALISM = 'v2-football-11';
  const FORM_BOOST = 'v2-football-12';
  // Revisão 13: igual à 12, com capitão e batedores (pênalti, falta e escanteio) escolhidos pelo treinador.
  const FOOTBALL_VERSION = 'v2-football-13';
  const fastCore = revision => revision === FOOTBALL_VERSION || revision === FORM_BOOST || revision === SHOT_REALISM || revision === SHORT_STOPPAGE || revision === CALM_CARDS || revision === UNIFIED_FAST;
  const territorial = revision => fastCore(revision) || revision === POSITIONAL_FOOTBALL || revision === TERRITORIAL_FAIR || revision === TERRITORIAL_WITH_EDGE || revision === TERRITORIAL;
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
  // Estilos que o treinador humano escolhe (sem "Jogo pelas laterais", coberto pelo corredor de ataque).
  const humanStyles = Object.fromEntries(Object.entries(playStyles).filter(([id]) => id !== 'laterais'));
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
  // Características no estilo Brasfoot: só estas, e só nas duplas de cada posição.
  const traitInfo = {
    REF: ['Reflexo', ['reflexos']], COL: ['Colocação', ['posicionamentoGol']], PEN: ['Defesa de pênalti', ['defesa']],
    MAR: ['Marcação', ['posicionamento', 'antecipacao']], DES: ['Desarme', ['desarme']], CAB: ['Cabeceio', ['cabeceio']],
    VEL: ['Velocidade', ['velocidade', 'aceleracao']], RES: ['Resistência', ['resistencia']], PAS: ['Passe', ['passe']],
    ARM: ['Armação', ['visao', 'decisoes']], DRI: ['Drible', ['drible']], FIN: ['Finalização', ['finalizacao']]
  };
  const traitPairs = {
    GOL: [['REF', 'COL'], ['PEN', 'REF']],
    ZAG: [['MAR', 'DES'], ['MAR', 'CAB'], ['DES', 'CAB'], ['MAR', 'VEL']],
    LAT: [['MAR', 'VEL'], ['MAR', 'RES']],
    VOL: [['MAR', 'PAS'], ['DES', 'PAS'], ['DES', 'CAB'], ['MAR', 'DES']],
    MEI: [['ARM', 'PAS'], ['ARM', 'DRI'], ['ARM', 'FIN'], ['FIN', 'PAS']],
    ATA: [['FIN', 'VEL'], ['FIN', 'CAB'], ['DRI', 'FIN'], ['DRI', 'PAS']]
  };
  const traitGroup = { GOL: 'GOL', ZAG: 'ZAG', LD: 'LAT', LE: 'LAT', VOL: 'VOL', MC: 'MEI', MEI: 'MEI', PD: 'ATA', PE: 'ATA', ATA: 'ATA' };
  function pickTraits(player, pos, all) {
    const pairs = traitPairs[traitGroup[pos] || 'MEI'];
    const given = player.traits || [];
    // A dupla do banco vale primeiro; fora da lista, a dupla permitida que mais aproveita o banco e depois os atributos.
    const score = code => (given.includes(code) ? 1000 : 0) + traitInfo[code][1].reduce((total, name) => total + (all[name] || 0), 0) / traitInfo[code][1].length;
    return pairs.reduce((best, pair) => score(pair[0]) + score(pair[1]) > score(best[0]) + score(best[1]) ? pair : best);
  }
  const engineCache = new WeakMap();
  // Atributos completos do motor (27, escala 1–99), gerados pelo próprio gerador do BRASFC a partir de
  // id, posição e força: determinísticos e fora do save, então evoluem junto com a força do atleta.
  function engineProfile(player) {
    const pos = player.pos || detailCycle[player.position]?.[0] || 'MC';
    const cached = engineCache.get(player);
    if (cached?.skill === player.skill && cached.pos === pos && cached.id === player.id) return cached.profile;
    const rng = M.createRng(M.deriveSeed(hash(player.id), 'atributos'));
    const { attributes, archetype } = M.generateAttributes(pos, clamp(player.skill, 1, 99), rng);
    const profile = { pos, attributes: Object.freeze(attributes), archetype, overall: M.computeOverall(attributes, pos), consistency: (hash(player.id + '|regularidade') % 11) - 5 };
    engineCache.set(player, { id: player.id, skill: player.skill, pos, profile });
    return profile;
  }

  function attributes(player) {
    const { attributes: all, pos } = engineProfile(player);
    const values = Object.fromEntries(attributeKeys.map(key => [key, Math.round(summary[key].reduce((total, name) => total + all[name], 0) / summary[key].length)]));
    const side = player.preferredSide || (pos === 'LE' || pos === 'PE' ? 'E' : pos === 'LD' || pos === 'PD' ? 'D' : (hash(player.id + '|pe') % 4 === 3 ? 'A' : 'D'));
    const best = pickTraits(player, pos, all);
    return { ...values, side, traits: best.map(code => traitInfo[code][0]), traitsShort: best, all, pos };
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
      fitness: 100, goals: 0, salary: Math.round(baseWage(skill) / 100) * 100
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
  const BRA_SERIE_B = 'CBF-2026/serie-b';
  const leagueRules = Object.freeze({
    [BRA_SERIE_B]: { order: ['points', 'wins', 'difference', 'gf'] },
    'next-standings-v1': { order: ['points', 'wins', 'difference', 'gf'] },
    'goal-difference-v1': { order: ['points', 'difference', 'gf', 'wins'] }
  });
  function rankValue(row, criterion) { return criterion === 'difference' ? row.gf - row.ga : row[criterion]; }
  function sortTable(rows, clubs, edition) {
    const order = leagueRules[edition]?.order || leagueRules['next-standings-v1'].order;
    const compare = (a, b) => {
      for (const criterion of order) {
        const delta = rankValue(b, criterion) - rankValue(a, criterion);
        if (delta) return delta;
      }
      return 0;
    };
    const byName = (a, b) => clubs[a.id].name.localeCompare(clubs[b.id].name, 'pt-BR') || a.id.localeCompare(b.id);
    const ranked = Object.values(rows).sort((a, b) => compare(a, b) || byName(a, b));
    if (edition !== BRA_SERIE_B) return ranked;
    for (let start = 0; start < ranked.length;) {
      let end = start + 1;
      while (end < ranked.length && !compare(ranked[start], ranked[end])) end++;
      if (end - start > 1) {
        const tied = ranked.slice(start, end).sort((a, b) =>
          (end - start === 2 ? -(a.headToHead?.[b.id] || 0) : 0) ||
          (a.reds || 0) - (b.reds || 0) || (a.yellows || 0) - (b.yellows || 0) ||
          a.draw - b.draw || byName(a, b));
        ranked.splice(start, tied.length, ...tied);
      }
      start = end;
    }
    return ranked;
  }

  const seasonEditions = Object.freeze({
    'GER-1': [{ from: 2026, through: 2026, size: 18, lowerSize: 18, direct: 2, playoffLegs: 2,
      id: 'DFL-2026-27/ascenso' }],
    'GER-2': [{ from: 2026, through: 2026, size: 18, lowerSize: 20, direct: 2, playoffLegs: 2,
      id: 'DFL-2026-27/ascenso' }]
  });
  const promotionEditions = Object.freeze({
    'BRA-2': [{ id: BRA_SERIE_B, from: 2026, through: 2026, size: 20, upperSize: 20,
      direct: 2, slots: 2, entrants: 4, roundRobin: true, stages: [
        [2, { name: 'Acesso', aggregateTie: 'higherSeed', extraTime: false }]
      ] }],
    'ENG-2': [{ id: 'EFL-2026-27/championship-play-offs', from: 2026, through: 2026, size: 24,
      direct: 2, slots: 1, entrants: 6, automaticSemifinal: 2, stages: [
        [1, { name: 'Eliminatória', extraTime: true }],
        [2, { name: 'Semifinal', entry: 'promotionSemifinal', extraTime: true }],
        [1, { name: 'Final', neutral: true, extraTime: true }]
      ] }]
  });
  function seasonEdition(league, lower, year) {
    return seasonEditions[league.id]?.find(rule => year >= rule.from && year <= rule.through &&
      Object.keys(league.table).length === rule.size && Object.keys(lower.table).length === rule.lowerSize &&
      league.relegated === rule.direct + 1 && league.relegatedDirect === rule.direct);
  }
  function arrangeSeason(state) {
    const groups = {};
    for (const club of Object.values(state.clubs)) {
      if (club.guest) continue;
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
    state.news = [];
    delete state.mundial;
    delete state.qualifiers;
    const tracks = { state: [], super: [], nat: [], reg: [], cont: [], over: [], wc: [], post1: [], post2: [], mun: [] };
    let leagueRounds = 0;
    for (const [id, ids] of Object.entries(groups)) {
      const club = state.clubs[ids[0]];
      const definition = state.definitions[club.country];
      const division = definition.divisions.find(item => item.number === club.division) || definition.divisions.at(-1);
      const league = state.leagues[id] = { id, country: club.country, division: club.division, name: division.name, table: resetTable(ids), relegated: division.relegated,
        relegatedDirect: Math.min(division.relegated, division.relegatedDirect ?? division.relegated),
        ...(Object.hasOwn(leagueRules, division.rulesEdition) ? { rulesEdition: division.rulesEdition } : {}) };
      league.tv = leagueTv(state, league);
      // Grupos (ex.: Argentina): sorteio equilibrado pela força, jogos dentro do grupo.
      let pools = [ids];
      const G = division.groups > 1 && ids.length >= division.groups * 3 ? division.groups : 0;
      if (G) {
        const rng = random(state.seed + '|' + state.year + '|grupos|' + id);
        const sorted = ids.map(entry => state.clubs[entry]).sort((a, b) => b.strength - a.strength);
        pools = Array.from({ length: G }, () => []);
        for (let start = 0; start < sorted.length; start += G) shuffled(sorted.slice(start, start + G), rng).forEach((entry, i) => pools[i].push(entry.id));
        league.groups = pools;
      }
      const repeat = division.roundCount > 0 ? division.roundCount : division.twoRounds === false ? 1 : 2;
      const opponents = G && G % 2 === 0 && division.gamesWithinGroup === false ?
        pools.slice(0, G / 2).map((pool, i) => [...pool, ...pools[i + G / 2]]) : pools;
      const schedules = opponents.map((pool, poolIndex) => {
        // Sorteio por carreira, ano, competição e grupo: preserva turnos e mandos.
        const rng = random(state.seed + '|' + state.year + '|calendario|' + id + '|' + poolIndex);
        // Preserve the original opening season and legacy replay fixtures; redraw on every rollover.
        const drawn = state.year === YEAR ? pool : shuffled([...pool].sort(), rng);
        const rounds = [];
        for (let k = 0; k < repeat; k += 2) rounds.push(...roundRobin(drawn, k + 1 < repeat));
        return rounds;
      });
      for (const rounds of schedules) {
        rounds.forEach((pairs, index) => pairs.forEach(([home, away]) => state.fixtures.push({ id: id + '-' + index + '-' + home, home, away, week: index + 1, comp: id })));
        leagueRounds = Math.max(leagueRounds, rounds.length);
      }
      // Mata-mata do título depois dos pontos corridos (regulamento do patch).
      const K = pow2Floor(Math.min(division.knockout || 0, ids.length));
      if (K >= 2) {
        const cup = newCup(id + '-PO', division.name + ' · Mata-mata', 'playoff', { league: id, country: club.country,
          source: { type: 'league', league: id, count: K, perGroup: Boolean(G) && !division.overall } });
        const legs = division.knockoutLegs || [];
        cup.phases = Array.from({ length: Math.log2(K) }, (_, i) => koPhase(legs[i] === false ? 1 : 2, { name: cupStageName(K / 2 ** i) }));
        league.playoff = cup.id;
        tracks.post1.push({ cup });
      }
    }
    // Acesso e rebaixamento por playoff entre divisões vizinhas.
    for (const league of Object.values(state.leagues)) {
      const lower = state.leagues[league.country + '-' + (league.division + 1)];
      if (!lower) continue;
      const lowerDef = state.definitions[league.country].divisions.find(item => item.number === lower.division) || {};
      const size = Object.keys(league.table).length, lowerSize = Object.keys(lower.table).length;
      const rel = Math.min(league.relegated, Math.floor(size / 2), Math.floor(lowerSize / 2));
      const edition = seasonEdition(league, lower, state.year);
      const promotion = promotionEditions[lower.id]?.find(rule => state.year >= rule.from && state.year <= rule.through &&
        lowerSize === rule.size && rel === rule.direct + rule.slots &&
        (!rule.upperSize || rule.upperSize === size) &&
        (rule.roundRobin ? !lower.groups && !lower.playoff && lowerDef.twoRounds !== false &&
          (!lowerDef.roundCount || lowerDef.roundCount === 2) && league.relegatedDirect === rel : lowerDef.promotion === rule.direct));
      if (promotion) {
        if (promotion.roundRobin) {
          lower.rulesEdition = promotion.id;
          for (const fixture of state.fixtures) if (fixture.comp === lower.id) fixture.discipline = lower.id;
          for (const row of Object.values(lower.table)) {
            row.headToHead = {};
            row.draw = hash(state.seed + '|' + state.year + '|' + lower.id + '|sorteio|' + row.id);
          }
        }
        const cup = newCup(lower.id + '-AC', lower.name + ' · Playoff de acesso', 'playoff', {
          country: league.country, rulesEdition: promotion.id,
          source: { type: 'promotion', league: lower.id, from: promotion.direct, count: promotion.entrants,
            slots: promotion.slots, bypass: promotion.automaticSemifinal }
        });
        cup.phases = promotion.stages.map(([legs, options]) => koPhase(legs, options));
        lower.promotionPlayoff = cup.id;
        tracks.post2.push({ cup });
      } else if (lowerDef.promotion > 0 && rel >= 1 && lowerSize >= rel + 3) {
        const cup = newCup(lower.id + '-AC', lower.name + ' · Playoff de acesso', 'playoff', { country: league.country, source: { type: 'promotion', league: lower.id, from: rel - 1, count: 4 } });
        const legs = lowerDef.promotionLegs || [];
        cup.phases = [koPhase(legs[0] ? 2 : 1, { name: 'Semifinal' }), koPhase(legs[1] ? 2 : 1, { name: 'Final' })];
        lower.promotionPlayoff = cup.id;
        tracks.post2.push({ cup });
      } else if (league.relegatedDirect < rel) {
        const direct = edition?.direct ?? league.relegatedDirect;
        const n = rel - direct;
        const cup = newCup(league.id + '-RB', league.name + ' · Playoff de rebaixamento', 'playoff', { country: league.country,
          source: { type: 'relegation', upper: league.id, lower: lower.id, n, direct },
          ...(edition ? { rulesEdition: edition.id } : {}) });
        const legs = edition?.playoffLegs ?? state.definitions[league.country].divisions.find(item => item.number === league.division)?.relegationLegs ?? 2;
        cup.phases = [koPhase(legs, { name: 'Playoff', ...(edition ? { extraTime: true } : {}) })];
        league.relegationPlayoff = cup.id;
        tracks.post2.push({ cup });
      }
    }
    for (const code of state.countries) {
      const cup = nationalCup(state, code);
      if (cup) tracks.nat.push({ cup, align: 'end' });
    }
    for (const cup of stateCups(state)) tracks.state.push({ cup });
    const recopa = recopaCup(state);
    if (recopa) tracks.super.push({ cup: recopa });
    for (const cup of regionalCups(state)) tracks.reg.push({ cup, align: 'end' });
    for (const entry of continentalCups(state)) (entry.overlay ? tracks.over : tracks.cont).push(entry);
    // Sem semanas suficientes para sobrepor (liga muito curta), as copas de convidados ganham datas próprias.
    const span = list => Math.max(0, ...list.map(entry => (entry.offset || 0) + cupNeed(entry.cup)));
    if (span(tracks.over) > leagueRounds + span(tracks.nat) + span(tracks.reg) + span(tracks.cont)) { tracks.cont.push(...tracks.over); tracks.over = []; }
    const wc = worldCup(state);
    if (wc) tracks.wc.push({ cup: wc });
    // Mundial de Clubes: campeões continentais primeiro (oito clubes com três ou mais copas continentais, senão quatro).
    const size = 8;
    const mundial = newCup('MUN', 'Mundial de Clubes', 'mundial', { source: { type: 'mundial' }, size, neutral: true });
    mundial.phases = knockoutPhases(size, () => 1);
    tracks.mun.push({ cup: mundial });
    const layout = layoutSeason(state, leagueRounds, tracks);
    for (const fixture of state.fixtures) fixture.week = layout.weeks.league[fixture.week - 1];
    for (const list of Object.values(tracks)) for (const { cup } of list) state.cups[cup.id] = cup;
    state.lastWeek = layout.total;
    startPhases(state);
    // Convites de seleção não chegam mais no início da carreira: vêm algumas semanas antes da Copa.
    if (state.cups.WC && state.week >= nationOfferWeek(state)) state.coaches.forEach((coach, index) => offerNations(state, index));
    return state;
  }
  // Opções de competição da carreira (estaduais, regionais escolhidos e seleções); só valem quando o patch traz os dados.
  const defaultOptions = () => ({ estaduais: true, regionais: Object.keys(REGIONAIS), selecoes: true });
  // Criação da carreira em etapas reais (a tela "O início" mostra cada uma quando termina de verdade).
  // Cada yield devolve { step, ...números da etapa }; o valor final é o estado pronto.
  const MAX_COACHES = 5;
  function* careerSteps(catalog, selected, coaches, seed = Date.now(), options = {}) {
    const active = [...new Set(selected)].filter(code => catalog.leagues[code]);
    const activeCountries = new Set(active);
    const clubs = Object.fromEntries(Object.entries(catalog.clubs).filter(([, club]) => activeCountries.has(club.country) && !club.guest));
    // Carreira nova: até 5 treinadores (MultiView mostra todas as partidas ao mesmo tempo). Saves antigos com mais seguem valendo;
    // options.maxCoaches só existe para reproduzir esses saves nos testes.
    const maxCoaches = Math.min(20, options.maxCoaches || MAX_COACHES);
    if (!active.length || !Object.keys(clubs).length || !coaches.length || coaches.length > maxCoaches) throw Error('Selecione os países e cadastre de um a ' + (maxCoaches === 5 ? 'cinco' : maxCoaches) + ' treinadores.');
    if (new Set(coaches.map(coach => coach.clubId)).size !== coaches.length ||
        coaches.some(coach => !clubs[coach.clubId] || !coach.name.trim())) throw Error('Dê um nome e escolha um clube diferente para cada treinador.');
    const state = {
      schema: 1, seed, dateScale: 1000, moneyEdition: MONEY_EDITION, management: 1, financeEdition: 1, year: YEAR, countries: active, definitions: structuredClone(catalog.leagues),
      catalogName: catalog.name, clubs: structuredClone(clubs), history: [], ...(catalog.sponsors?.length ? { sponsorDefs: structuredClone(catalog.sponsors) } : {}),
      coaches: coaches.map(coach => ({ name: coach.name.trim(), clubId: coach.clubId })),
      latest: null, marketLedger: [], news: [], options: { ...defaultOptions(), ...options },
      stateDefs: structuredClone(catalog.states || {}), coef: {}, size1: {}, orders: null, holders: {}
    };
    // Força de cada país do catálogo (todas as ligas, não só as escolhidas): define as vagas continentais.
    const byCountry = {};
    for (const club of Object.values(catalog.clubs)) (byCountry[club.country] ||= []).push(club);
    for (const [code, list] of Object.entries(byCountry)) {
      const first = list.filter(club => club.division === 1).sort((a, b) => b.strength - a.strength);
      if (!first.length) continue;
      state.coef[code] = first.slice(0, 4).reduce((sum, club) => sum + club.strength, 0) / Math.min(4, first.length);
      state.size1[code] = first.length;
    }
    // Convidados: os melhores clubes dos países fora da carreira jogam só as copas continentais (sem treinador humano).
    const ranks = countryRanks(state);
    for (const [code, list] of Object.entries(byCountry)) {
      if (activeCountries.has(code) || !state.coef[code]) continue;
      const seats = seatsOf(state, code, ranks);
      for (const club of [...list].sort((a, b) => b.strength - a.strength).slice(0, seats.main + seats.second)) state.clubs[club.id] = { ...structuredClone(club), guest: true };
    }
    // Escudos das seleções (do patch) para quem tem jogadores suficientes para a Copa.
    if (catalog.nations) {
      const counts = {};
      for (const club of Object.values(state.clubs)) for (const player of club.players) if (player.nat) counts[player.nat] = (counts[player.nat] || 0) + 1;
      state.nationCrests = Object.fromEntries(Object.entries(catalog.nations).filter(([code, info]) => counts[code] >= 16 && info.crest).map(([code, info]) => [code, info.crest]));
    }
    seatManagers(state, null, catalog);
    const allClubs = Object.values(state.clubs);
    yield { step: 'universo', countries: active.length, clubs: allClubs.filter(club => !club.guest).length, guests: allClubs.filter(club => club.guest).length };
    for (const club of allClubs) {
      // Salários sempre na escala atual (o banco publicado no servidor pode ter sido gerado com outra escala).
      for (const player of club.players) if (!player.youth) player.salary = Math.round(baseWage(player.skill) / 100) * 100;
      const budget = Math.round(typicalPayroll(club) * (club.division === 1 ? 22 : 16) / 10000) * 10000;
      // O treinador começa na formação padrão do clube, a mesma mostrada no seletor de time.
      Object.assign(club, { budget, lastTrainingWeek: 0, tactic: { formation: defaultFormation(club), mentality: 'equilibrada', style: 'posse', intensity: 'Normal', starters: [] }, finances: [] });
    }
    prepareState(state);
    yield { step: 'elencos', players: allClubs.reduce((sum, club) => sum + club.players.length, 0), youth: allClubs.reduce((sum, club) => sum + (club.youth?.length || 0), 0) };
    arrangeSeason(state);
    yield { step: 'calendario', fixtures: state.fixtures.length, leagues: Object.keys(state.leagues).length, cups: Object.keys(state.cups).length, weeks: state.lastWeek };
    // Motor: escala o onze de cada clube humano pelo motor de partidas (o mesmo cálculo da rodada).
    const lineups = state.coaches.map(coach => lineUp(state.clubs[coach.clubId]));
    if (lineups.some(list => !list || list.length < 11)) throw Error('O motor não conseguiu escalar onze jogadores para um dos clubes escolhidos.');
    yield { step: 'motor', engine: M.ENGINE_VERSION, lineups: lineups.length };
    return state;
  }
  function createCareer(catalog, selected, coaches, seed = Date.now(), options = {}) {
    const steps = careerSteps(catalog, selected, coaches, seed, options);
    for (;;) { const next = steps.next(); if (next.done) return next.value; }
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
  function rosterPosition(players, sector) {
    const roles = [...new Set(detailCycle[sector])];
    const counts = Object.fromEntries(roles.map(role => [role, 0]));
    for (const player of players) if (Object.hasOwn(counts, player.pos)) counts[player.pos]++;
    return roles.reduce((first, role) => counts[role] < counts[first] ? role : first);
  }
  // Perfil de treinador e formação "padrão" de cada clube (os mesmos que a IA usa no comando dele).
  function clubProfile(club) { return M.COACH_PROFILES[club.manager?.profile] || M.COACH_PROFILES[aiProfiles[hash(club.id + '|perfil') % aiProfiles.length]]; }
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
  const resultStates = new WeakSet();
  function resultPlayers(result) {
    const lines = result?.playerLines;
    if (!lines) return result?.players;
    const entries = [];
    for (let i = 0; i < lines.length; i += 6) {
      const [id, min, cond, g, a, rating] = lines.slice(i, i + 6);
      entries.push([id, { min, cond, g, a, rating }]);
    }
    return Object.fromEntries(entries);
  }
  function exposeResultPlayers(result) {
    Object.defineProperty(result, 'players', { configurable: true, get: archivedPlayers });
  }
  function archivedPlayers() { return resultPlayers(this); }
  function restoreResultAccess(state) {
    if (resultStates.has(state)) return;
    for (const result of state.results || []) if (result.playerLines) exposeResultPlayers(result);
    resultStates.add(state);
  }
  // Prepara um save (novo ou antigo) para o motor: posições detalhadas, tática completa, campos de jogo.
  function prepareState(state) {
    restoreResultAccess(state);
    migrateOfferDates(state);
    migrateMoney(state);
    // Verba de transferências saiu de vez: contratações só dependem do caixa (saves com teto ficam sem ele).
    for (const club of Object.values(state.clubs || {})) if (club.budgets && club.budgets.transfer != null) { delete club.budgets.transfer; delete club.budgets.transferStart; }
    // 3.0.0 gravava a cor escolhida em club.kit2 (por cima da camisa reserva oficial): sai, e a oficial volta do banco.
    for (const club of Object.values(state.clubs || {})) if (club.kit2 && typeof club.kit2 !== 'string') delete club.kit2;
    if (state.offers?.length) refreshMarketOffers(state);
    // Saves antigos: copas nacionais chamadas "Copa · País".
    for (const cup of Object.values(state.cups || {})) {
      if (!cup.phases && !cup.weeks && Number.isInteger(cup.start) && Number.isInteger(cup.interval)) {
        const rounds = cup.stage + Math.ceil(Math.log2(cup.teams.length));
        cup.weeks = Array.from({ length: rounds }, (_, phase) => cup.start + phase * cup.interval);
        cup.kind ||= cup.id === 'INT' ? 'continental' : 'nacional';
      }
      if (cup.kind === 'nacional' && /^Copa · /.test(cup.name || '')) cup.name = nationalCupName(cup.country || cup.id, cup.name.slice(7));
    }
    const humans = new Set((state.coaches || []).map(coach => coach.clubId));
    for (const club of Object.values(state.clubs)) {
      assignPositions(club);
      club.tactic = normalizeTactic(club.tactic, club, humans.has(club.id));
      const members = club.tactic.starters.length || club.tactic.bench?.length || club.tactic.grid ? new Set(club.players.map(player => player.id)) : null;
      if (club.tactic.starters.length) club.tactic.starters = [...new Set(club.tactic.starters.filter(id => members.has(id)))];
      if (club.tactic.bench?.length) club.tactic.bench = [...new Set(club.tactic.bench.filter(id => members.has(id)))];
      if (club.tactic.grid) {
        const used = new Set();
        for (const [slot, id] of Object.entries(club.tactic.grid)) {
          if (!members.has(id) || used.has(id)) club.tactic.grid[slot] = '';
          else used.add(id);
        }
      }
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
    // Banco de 12 (antes 9): o banco escolhido pelo treinador humano em saves antigos ganha os 3 melhores restantes.
    if ((state.benchSize || 9) < BENCH_SIZE) {
      for (const id of humans) {
        const club = state.clubs[id];
        if (!club || !Array.isArray(club.tactic.bench)) continue;
        const lineup = lineUp(club);
        const extra = benchOf(club, lineup, null, BENCH_SIZE).filter(pid => !club.tactic.bench.includes(pid));
        club.tactic.bench = [...club.tactic.bench, ...extra].slice(0, Math.max(club.tactic.bench.length, BENCH_SIZE));
      }
      state.benchSize = BENCH_SIZE;
    }
    // Economia 2 (curva exponencial do Brasfoot): saves antigos recebem salários e cota de TV na escala nova.
    if ((state.economy || 1) < 2 && state.leagues) {
      for (const club of Object.values(state.clubs)) for (const player of club.players) if (!player.youth) player.salary = salaryDemand(player);
      for (const league of Object.values(state.leagues)) league.tv = 0;
    }
    state.economy = 2;
    for (const league of Object.values(state.leagues || {})) if (!league.tv) league.tv = leagueTv(state, league);
    const nationHumans = new Set((state.coaches || []).map(coach => coach.nation).filter(Boolean));
    for (const nation of Object.values(state.nations || {})) {
      nation.tactic = normalizeTactic(nation.tactic, nation, nationHumans.has(nation.code));
      if (nationHumans.has(nation.code)) delete nation.tactic.coach;
    }
    // "Jogo pelas laterais" saiu dos estilos do treinador humano (o corredor de ataque já faz isso):
    // quem usava passa para Posse de bola com os ataques pelas laterais.
    for (const team of [...[...humans].map(id => state.clubs[id]), ...[...nationHumans].map(code => state.nations?.[code])]) {
      if (team?.tactic?.style !== 'laterais') continue;
      team.tactic.style = 'posse';
      if (!team.tactic.corridor) team.tactic.corridor = 3;
    }
    // Reajuste comercial de contratos ativos: somente parcelas futuras, sem crédito retroativo.
    migrateSponsorEconomy(state);
    // Base, aposentadoria, emprego e empréstimos (saves antigos recebem os campos e a primeira peneira).
    const fresh = !state.peneira;
    ensureCareerFields(state);
    seatManagers(state);
    // Ranking começa a contar agora: títulos já decididos em saves antigos não são atribuídos de novo.
    if (!state.statsEdition) {
      for (const cup of Object.values(state.cups || {})) if (cup.champion) cup.awarded = true;
      if (state.complete) for (const league of Object.values(state.leagues || {})) league.awarded = state.year;
      state.statsEdition = 1;
    }
    if (fresh) for (const club of Object.values(state.clubs)) {
      if (club.guest) continue;
      foundYouth(state, club);
      openPeneira(state, club, humans.has(club.id));
    }
    // Um log antigo aberto conserva a revisão até a conclusão da rodada.
    if (!state.liveLog || state.liveLog.engine === FOOTBALL_VERSION) state.engine = FOOTBALL_VERSION;
    else if (state.liveLog.engine === FORM_BOOST) state.engine = FORM_BOOST;
    else if (state.liveLog.engine === UNIFIED_FAST) state.engine = UNIFIED_FAST;
    else state.engine ||= M.ENGINE_VERSION;
    return state;
  }
  // Suspensão por competição: a liga usa ban/yellows; cada copa tem a sua contagem (cupBans/cupYellows).
  function cupKey(fixture) { return fixture?.discipline || (fixture?.cup ? fixture.comp : null); }
  function banFor(player, fixture) { const key = cupKey(fixture); return key ? (player.cupBans?.[key] || 0) : player.ban; }
  function available(player, fixture = null) { return !player.injury && !banFor(player, fixture); }
  // O elenco legado sem dados de posições secundárias mantém o encaixe MC/MEI original.
  const SAME_ROLE = { MC: ['MEI'], MEI: ['MC'] };
  function squadPlayer(player, index, alternate = false) {
    const profile = engineProfile(player);
    const parts = player.name.split(' ');
    return { id: player.id, name: player.name, shortName: parts[parts.length - 1] || player.name, number: index + 1, position: profile.pos, age: player.age,
      overall: player.skill, potential: player.potential, condition: player.fitness, attributes: profile.attributes, secondary: alternate === true ? (player.secondary ?? SAME_ROLE[profile.pos]) : undefined };
  }
  // Onze em ordem de slot da formação. Titulares escolhidos pelo treinador vão para o melhor slot
  // (algoritmo húngaro do BRASFC); vagas abertas por lesão, suspensão ou venda são preenchidas pelo
  // melhor disponível. Sem escolha, é o "melhor 11" do motor original.
  function lineUp(club, fixture = null, alternate = true) {
    const pool = club.players.filter(player => available(player, fixture));
    const squad = pool.map((player, index) => squadPlayer(player, index, alternate));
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
    ['mei-e', 'MEI', 'MEI', 'mei', 26, 32], ['mei-c', 'MEI', 'MEI', 'mei', 50, 32], ['mei-d', 'MEI', 'MEI', 'mei', 74, 32],
    ['sa-e', 'SA', 'ATA', 'sa', 30, 27], ['sa-c', 'SA', 'ATA', 'sa', 50, 27], ['sa-d', 'SA', 'ATA', 'sa', 70, 27],
    ['pe', 'PE', 'PE', 'ponta', 13, 21], ['pd', 'PD', 'PD', 'ponta', 87, 21],
    ['ata-e', 'ATA', 'ATA', 'ata', 30, 15], ['ata-c', 'ATA', 'ATA', 'ata', 50, 14], ['ata-d', 'ATA', 'ATA', 'ata', 70, 15]
  ].map(([key, label, position, row, x, y]) => ({ key, label, position, row, x, y }));
  const GRID_KEY = Object.fromEntries(GRID.map(slot => [slot.key, slot]));
  const SPREAD = { zag: { 2: [38, 62] }, zb: { 2: [38, 62] }, vol: { 2: [38, 62] }, mc: { 2: [36, 64] }, mei: { 2: [26, 74] }, sa: { 2: [40, 60] }, ata: { 2: [42, 58] } };
  const OLD_MEI_SHAPES = {
    '4-2-3-1': ['gol', 'ld', 'zag-d', 'zag-e', 'le', 'vol-d', 'vol-e', 'mc-d', 'mc-c', 'mc-e', 'ata-c'],
    '4-2-2-2': ['gol', 'ld', 'zag-d', 'zag-e', 'le', 'vol-d', 'vol-e', 'mc-d', 'mc-e', 'ata-d', 'ata-e']
  };
  // Formações prontas (seleção automática). As sete primeiras seguem, vaga a vaga, a ordem das formações do motor.
  const SHAPES = {
    '4-4-2': ['gol', 'ld', 'zag-d', 'zag-e', 'le', 'md', 'mc-d', 'mc-e', 'me', 'ata-d', 'ata-e'],
    '4-3-3': ['gol', 'ld', 'zag-d', 'zag-e', 'le', 'vol-c', 'mc-d', 'mc-e', 'pd', 'ata-c', 'pe'],
    '4-2-3-1': ['gol', 'ld', 'zag-d', 'zag-e', 'le', 'vol-d', 'vol-e', 'md', 'mei-c', 'me', 'ata-c'],
    '3-5-2': ['gol', 'zag-d', 'zag-c', 'zag-e', 'md', 'vol-c', 'mc-d', 'mc-e', 'me', 'ata-d', 'ata-e'],
    '5-3-2': ['gol', 'ld', 'zag-d', 'zag-c', 'zag-e', 'le', 'mc-d', 'vol-c', 'mc-e', 'ata-d', 'ata-e'],
    '4-2-2-2': ['gol', 'ld', 'zag-d', 'zag-e', 'le', 'vol-d', 'vol-e', 'mei-d', 'mei-e', 'ata-d', 'ata-e'],
    '3-4-3': ['gol', 'zag-d', 'zag-c', 'zag-e', 'md', 'mc-d', 'mc-e', 'me', 'pd', 'ata-c', 'pe'],
    '4-1-4-1': ['gol', 'ld', 'zag-d', 'zag-e', 'le', 'vol-c', 'md', 'mc-d', 'mc-e', 'me', 'ata-c'],
    '4-4-1-1': ['gol', 'ld', 'zag-d', 'zag-e', 'le', 'md', 'mc-d', 'mc-e', 'me', 'mei-c', 'ata-c'],
    '3-4-1-2': ['gol', 'zag-d', 'zag-c', 'zag-e', 'md', 'vol-d', 'vol-e', 'me', 'mei-c', 'ata-d', 'ata-e'],
    '5-4-1': ['gol', 'ld', 'zag-d', 'zag-c', 'zag-e', 'le', 'md', 'vol-d', 'vol-e', 'me', 'ata-c']
  };
  const gridOrder = keys => GRID.filter(slot => keys.includes(slot.key)).map(slot => slot.key);
  // Vagas efetivas de um conjunto de chaves: ME/MD viram alas (LE/LD) quando não há lateral daquele lado.
  // Chaves de uma formação da grade. Vaga marcada com "!" está vazia (expulso): fica no desenho, mas não conta na
  // distribuição da linha, para quem sobrou nela ir de verdade para o centro ou para o lado escolhido.
  const gradeKeys = id => id.slice(6).split(',').map(key => key.replace(/!$/, ''));
  const gradeEmpty = id => typeof id === 'string' && id.startsWith('grade:') ? id.slice(6).split(',').filter(key => key.endsWith('!')).map(key => key.slice(0, -1)) : [];
  function gridSlots(keys, empty = []) {
    const ordered = gridOrder(keys);
    const rows = {};
    ordered.forEach(key => { if (empty.includes(key)) return; const row = GRID_KEY[key].row; (rows[row] ||= []).push(key); });
    return ordered.map(key => {
      const base = GRID_KEY[key], row = rows[base.row] || [];
      let { x, position, label } = base;
      const spread = row.includes(key) && SPREAD[base.row]?.[row.length];
      if (spread) x = spread[row.indexOf(key)];
      if (key === 'me' && !ordered.includes('le')) { position = 'LE'; label = 'ALE'; }
      if (key === 'md' && !ordered.includes('ld')) { position = 'LD'; label = 'ALD'; }
      return { key, label, position, x, y: base.y };
    });
  }
  // Registra a formação da grade no motor (as formações são dados do motor: vagas com posição e coordenadas).
  function gridFormation(keys, empty = []) {
    const ordered = gridOrder(keys);
    const hole = ordered.filter(key => empty.includes(key));
    const id = 'grade:' + ordered.map(key => hole.includes(key) ? key + '!' : key).join(',');
    if (!M.FORMATIONS[id]) M.FORMATIONS[id] = gridSlots(ordered, hole).map(({ position, x, y }) => ({ position, x, y }));
    return id;
  }
  // Vagas da grade (as mesmas da Escalação) de uma formação do motor, na ordem das vagas dela. Formações da grade já
  // dizem as vagas; as prontas usam o desenho da seleção automática quando as posições batem, senão a vaga mais próxima.
  function formationKeys(id, legacy = false) {
    if (typeof id === 'string' && id.startsWith('grade:')) return ensureFormation(id) ? gridOrder(gradeKeys(id)) : null;
    const shape = M.FORMATIONS[id];
    if (!shape) return null;
    const preset = (legacy && OLD_MEI_SHAPES[id]) || SHAPES[id];
    if (preset && preset.length === shape.length) {
      const effective = Object.fromEntries(gridSlots(preset).map(slot => [slot.key, slot.position]));
      if (preset.every((key, index) => effective[key] === shape[index].position)) return [...preset];
    }
    const used = new Set();
    return shape.map(spot => {
      const pool = GRID.filter(slot => !used.has(slot.key) && (!legacy || slot.row !== 'mei'));
      const same = pool.filter(slot => slot.position === spot.position);
      const pick = (same.length ? same : pool).reduce((best, slot) => !best || Math.hypot(slot.x - spot.x, slot.y - spot.y) < Math.hypot(best.x - spot.x, best.y - spot.y) ? slot : best, null);
      used.add(pick.key);
      return pick.key;
    });
  }
  function ensureFormation(id) {
    if (typeof id === 'string' && id.startsWith('grade:') && !M.FORMATIONS[id]) {
      const keys = gradeKeys(id);
      if (keys.length === 11 && keys.every(key => GRID_KEY[key]) && keys.includes('gol')) gridFormation(keys, gradeEmpty(id));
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
    const def = count(['zag', 'zb', 'lat']), low = count(['vol', 'ala']), high = count(['mc', 'mei']), att = count(['ponta', 'sa', 'ata']);
    return (att >= 2 || !low || !high ? [def, low + high, att] : [def, low, high, att]).filter(Boolean).join('-');
  }
  // Grade atual do clube: a salva pelo treinador ou, sem ela, a formação e o onze atuais convertidos para a grade.
  function gridOf(club, fixture = null) {
    if (club.tactic.grid && Object.keys(club.tactic.grid).length === 11) return club.tactic.grid;
    const shape = formationKeys(club.tactic.formation) || SHAPES['4-4-2'];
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
  // O motor aceita até 12 reservas na partida (o banco automático do BRASFC original tem 9).
  const BENCH_SIZE = 12;
  // Banco de reservas escolhido pelo treinador (até 12, o banco do motor). Sem escolha, o motor monta o melhor banco.
  function benchList(club, fixture = null) {
    const lineup = lineUp(club, fixture);
    const starters = new Set(lineup.map(player => player.id));
    const squad = club.players.filter(player => available(player, fixture)).map(squadPlayer);
    const auto = M.bestBench(squad, lineup.map(player => player.id), { size: BENCH_SIZE });
    if (!Array.isArray(club.tactic.bench)) return auto;
    const usable = new Set(squad.map(player => player.id));
    const mine = club.tactic.bench.filter(id => usable.has(id) && !starters.has(id));
    // O banco escolhido não muda sozinho: só quem ficou indisponível (lesão, suspensão, venda ou virou titular)
    // ganha substituto automático. Quem o treinador tirou do banco não volta por conta própria.
    const lost = club.tactic.bench.filter(id => !usable.has(id) || starters.has(id)).length;
    return [...mine, ...auto.filter(id => !mine.includes(id)).slice(0, lost)].slice(0, BENCH_SIZE);
  }
  // Arrastar e soltar. Destinos: uma vaga da grade, 'banco', 'fora' (não relacionados) ou 'p:<id>' (sobre outro jogador).
  // Sempre encaixa: titular sobre titular troca os dois; titular numa vaga livre muda a formação; reserva sobre titular
  // entra no lugar dele e o titular vai para onde o reserva estava.
  function moveInGrid(state, clubId, playerId, target, fixture = null) {
    const club = teamOf(state, clubId);
    const player = club?.players.find(entry => entry.id === playerId);
    if (!player) throw Error('Jogador não encontrado.');
    const grid = { ...gridOf(club, fixture) };
    // Parte do banco que a tela mostra (inclusive o completado automaticamente): mexer nele grava exatamente isso.
    const bench = benchList(club, fixture).filter(id => !Object.values(grid).includes(id));
    const where = id => { const key = Object.keys(grid).find(k => grid[k] === id); return key ? { slot: key } : bench.includes(id) ? { bench: bench.indexOf(id) } : { out: true }; };
    const place = (id, at) => {
      if (at.slot) grid[at.slot] = id;
      else if (at.bench !== undefined) bench.splice(at.bench, 0, id);
    };
    const lift = id => { const at = where(id); if (at.slot) grid[at.slot] = ''; else if (at.bench !== undefined) bench.splice(at.bench, 1); return at; };
    const usable = id => { const entry = club.players.find(p => p.id === id); if (entry?.injury > 0) throw Error(entry.name + ' está lesionado.'); };
    const finish = () => {
      saveGrid(club, grid);
      club.tactic.bench = bench.filter(id => club.players.some(p => p.id === id)).slice(0, BENCH_SIZE);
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
      if (bench.length >= BENCH_SIZE) throw Error('O banco já tem ' + BENCH_SIZE + ' reservas: solte sobre um deles para trocar.');
      lift(playerId); bench.push(playerId);
      return finish();
    }
    if (target === 'fora') { lift(playerId); return finish(); }
    if (!GRID_KEY[target]) throw Error('Posição inválida.');
    if (from.slot === target) return finish();
    usable(playerId);
    if (target in grid) {
      const occupant = grid[target];
      if (occupant) return moveInGrid(state, clubId, playerId, 'p:' + occupant, fixture);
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
    const club = teamOf(state, clubId);
    const keys = SHAPES[shapeId];
    if (!keys) throw Error('Formação desconhecida.');
    const id = gridFormation(keys);
    const pool = club.players.filter(player => available(player));
    const order = gridOrder(keys);
    const ids = M.bestEleven(id, pool.map((player, i) => squadPlayer(player, i, true)));
    return saveGrid(club, Object.fromEntries(order.map((key, index) => [key, ids[index] || ''])));
  }
  // Seleção automática: mantém a formação da grade e escala os melhores disponíveis.
  function autoGrid(state, clubId) {
    const club = teamOf(state, clubId);
    const keys = gridOrder(Object.keys(gridOf(club)));
    const id = gridFormation(keys);
    const ids = M.bestEleven(id, club.players.filter(player => available(player)).map((player, i) => squadPlayer(player, i, true)));
    return saveGrid(club, Object.fromEntries(keys.map((key, index) => [key, ids[index] || ''])));
  }
  // Encaixe na vaga pela posição, como o motor conta: 1 = posição natural, 0,92 = secundária (MC/MEI),
  // 0,6 = posição vizinha (adaptado), 0,2 = improvisado. (A conta antiga dividia o rendimento, que eleva o
  // encaixe a 1,6: um jogador adaptado aparecia como improvisado.)
  function slotFit(player, slotPosition) {
    return M.slotFit(squadPlayer(player, 0, true), slotPosition);
  }
  // Escalações salvas: até 5 por clube, com a grade e a tática.
  const PRESET_LIMIT = 5;
  function saveLineupPreset(state, clubId, name) {
    const club = teamOf(state, clubId);
    const grid = { ...gridOf(club) };
    const t = club.tactic;
    const label = String(name || '').trim().slice(0, 24) || formationName(Object.keys(grid));
    t.presets ||= [];
    const preset = { name: label, grid, mentality: t.mentality, style: t.style, intensity: t.intensity, corridor: t.corridor || 0,
      ...Object.fromEntries(['instructions', 'orders', 'roles', 'freedom'].filter(key => t[key] !== undefined).map(key => [key, structuredClone(t[key])])) };
    const same = t.presets.findIndex(entry => entry.name === label);
    if (same >= 0) t.presets[same] = preset;
    else { if (t.presets.length >= PRESET_LIMIT) throw Error('Limite de ' + PRESET_LIMIT + ' escalações salvas: apague uma antes.'); t.presets.push(preset); }
    return preset;
  }
  function loadLineupPreset(state, clubId, index) {
    const club = teamOf(state, clubId);
    const preset = club.tactic.presets?.[index];
    if (!preset) throw Error('Escalação salva não encontrada.');
    const grid = Object.fromEntries(Object.entries(preset.grid).map(([key, id]) => [key, club.players.some(player => player.id === id) ? id : '']));
    saveGrid(club, grid);
    Object.assign(club.tactic, { mentality: preset.mentality, style: preset.style, intensity: preset.intensity, corridor: preset.corridor || 0 });
    for (const key of ['instructions', 'orders', 'roles', 'freedom']) {
      if (preset[key] === undefined) delete club.tactic[key];
      else club.tactic[key] = structuredClone(preset[key]);
    }
    return preset;
  }
  function deleteLineupPreset(state, clubId, index) {
    const club = teamOf(state, clubId);
    if (!club.tactic.presets?.[index]) throw Error('Escalação salva não encontrada.');
    club.tactic.presets.splice(index, 1);
  }
  // Banco automático: 12 para o treinador humano (o que a tela mostra); 9, como no BRASFC original, para a CPU,
  // assim as partidas de referência e os saves antigos continuam idênticos.
  function benchOf(club, lineup, fixture = null, size = M.MATCH_BENCH_SIZE) {
    const squad = club.players.filter(player => available(player, fixture)).map(squadPlayer);
    return M.bestBench(squad, lineup.map(player => player.id), { size });
  }
  function strength(lineup, shortRest = false) {
    return lineup.reduce((total, player) => total + player.skill * (0.8 + (player.fitness - (shortRest ? 12 : 0)) / 500), 0) / Math.max(1, lineup.length);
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
  // Tática avançada desativada: instruções finas, funções, ordens individuais e liberdade guardadas em saves antigos
  // deixam de valer; o time joga com formação, mentalidade, estilo, marcação e corredor de ataque.
  const ADVANCED_TACTICS = globalThis.BRASFC_ADVANCED_TACTICS === true;
  // Boa fase: bônus exclusivamente temporário, não altera valor de mercado ou força permanente.
  function formBoost(club, player) {
    const run = club.formRun || [];
    if (run.length < 3 || player.injury || player.rehab || player.fitness < 60) return 0;
    const points = run.reduce((a,b)=>a+b,0), share = points / (run.length * 3);
    if (share < .65 || (player.confidence || 0) < 0 || (player.formApps || 0) < 2) return 0;
    return Math.min(2, 99 - player.skill, Number(share >= .75) + Number(share >= .93 && player.confidence >= 2));
  }
  // Capitão e batedores. O treinador escolhe (tactic.captain / penaltyTaker / freeKickTaker); se o escolhido não estiver
  // entre os titulares, ou não houver escolha, vale a automática: capitão o mais experiente e forte; pênalti quem tem
  // mais finalização e frieza; falta e escanteio quem tem mais cruzamento, técnica e passe. O goleiro só bate se escolhido.
  const SET_PIECE_KEYS = { captain: 'captain', penalty: 'penaltyTaker', freeKick: 'freeKickTaker', cornerRight: 'cornerRightTaker', cornerLeft: 'cornerLeftTaker' };
  const TAKER_ROLES = ['penalty', 'freeKick', 'cornerRight', 'cornerLeft'];
  const leadership = player => player.skill + Math.min(player.age || 24, 34) * 1.1 + Math.min(player.apps || 0, 60) * .05;
  // As mesmas notas do motor (TAKER_SCORE): pênalti, falta direta e escanteio.
  const takerNote = (role, player) => role === 'captain' ? leadership(player) : M.TAKER_SCORE[role]({ attributes: engineProfile(player).attributes });
  function captainBonus(player) {
    // 0 a 2 pontos: idade, força e jogos pelo clube.
    return Math.round(clamp(((player.age || 24) - 23) * .14 + (player.skill - 62) * .035 + Math.min(player.apps || 0, 80) * .006, 0, 2) * 2) / 2;
  }
  function setPieceRoles(club, lineup = lineUp(club)) {
    const field = lineup.filter(Boolean), byId = new Map(field.map(player => [player.id, player]));
    const outfield = field.filter(player => player.position !== 'GOL');
    const best = (list, score) => list.reduce((top, player) => !top || score(player) > score(top) ? player : top, null);
    const chosen = {}, out = { chosen, order: field.slice().sort((a, b) => leadership(b) - leadership(a)).map(player => player.id) };
    for (const [role, key] of Object.entries(SET_PIECE_KEYS)) {
      const id = club.tactic?.[key], own = id && byId.get(id);
      if (own) chosen[role] = own.id;
      const auto = role === 'captain' ? best(field, leadership) : best(outfield, player => takerNote(role, player));
      const player = own || auto;
      out[role] = player ? { player, auto: !own, missing: Boolean(id && !own) } : null;
    }
    return out;
  }
  // Uniforme fora de casa: o treinador escolhe entre os uniformes oficiais do banco (2 = reserva, 3 = terceiro).
  // Sem escolha (ou se o escolhido se confunde com o mandante), a partida escolhe o oficial que contrasta.
  // As imagens oficiais (club.kit, kit2, kit3) nunca são alteradas aqui.
  function setAwayKit(state, clubId, choice) {
    const club = state.clubs[clubId];
    if (!club) return false;
    if (choice === '' || choice == null) { delete club.awayKit; return true; }
    const number = Number(choice);
    if (number !== 2 && number !== 3) return false;
    club.awayKit = number;
    return true;
  }
  // Treinador escolhe capitão ou batedor; playerId vazio volta para a escolha automática.
  function setSetPiece(state, clubId, role, playerId) {
    const club = state.clubs[clubId], key = SET_PIECE_KEYS[role];
    if (!club || !key) return false;
    club.tactic ||= {};
    if (!playerId) { delete club.tactic[key]; return true; }
    if (!club.players.some(player => player.id === playerId)) return false;
    club.tactic[key] = playerId;
    return true;
  }
  function teamSetup(club, fixture = null, lineup = lineUp(club, fixture), shortRest = false, advanced = false, eligible, positionAware = false, human = false, boostedForm = false, setPieces = false) {
    const all = eligible || club.players.filter(player => available(player, fixture));
    const squad = all.map((player, index) => squadPlayer(player, index, positionAware));
    const base = instructionsFor(club.tactic);
    // A CPU (clube com perfil de treinador) segue montando o próprio plano detalhado.
    const custom = advanced && (ADVANCED_TACTICS || Boolean(club.tactic.coach));
    const instructions = custom && club.tactic.instructions
      ? M.sanitizeInstructions(club.tactic.instructions, base || M.presetInstructions(club.tactic.mentality, club.tactic.style)) : base;
    const ready = advanced ? all.map(readiness) : null;
    const roles = custom && club.tactic.roles?.[club.tactic.formation];
    const familiarity = advanced ? {
      execution: clamp(57 + (club.cohesion || 0) * .22, 52, 72),
      setPieces: clamp(58 + (club.cohesion || 0) * .15, 50, 70),
      roles: Object.fromEntries(lineup.map(player => [player.id, clamp(56 + readiness(player).experience * .65 +
        (player.matchFit?.[club.tactic.formation] || 0) * .7, 50, 75)]))
    } : null;
    // Capitão e batedores: os escolhidos pelo treinador (se estiverem entre os titulares); senão, a escolha automática.
    const duty = setPieces ? setPieceRoles(club, lineup) : { chosen: {}, order: [] };
    const leaderBonus = duty.captain ? captainBonus(duty.captain.player) : 0;
    return {
      id: club.id, name: club.name, short: (club.short || club.name).slice(0, 3).toUpperCase(),
      colors: { primary: club.color || '#1c7f6c', secondary: '#f4f4f4' },
      players: squad.map((player, index) => {
        const retained = ready?.[index];
        const led = leaderBonus > 0 && player.id !== duty.captain.player.id && lineup.some(entry => entry.id === player.id);
        const attributes = retained || led ? { ...player.attributes } : player.attributes;
        if (retained && human && boostedForm) {
          const bonus = formBoost(club, all[index]);
          if (bonus > 0) for (const key of Object.keys(attributes)) attributes[key] = clamp(attributes[key] + bonus, 1, 99);
        }
        if (retained) {
          // Confiança, experiência e regularidade modulam leitura e controle, sem mudar a força do cadastro.
          attributes.decisoes = clamp(attributes.decisoes + retained.experience * .25 + retained.consistency * .24, 1, 99);
          attributes.compostura = clamp(attributes.compostura + retained.confidence * .21, 1, 99);
          attributes.concentracao = clamp(attributes.concentracao + retained.experience * .22 - retained.load * .027, 1, 99);
        }
        // Liderança do capitão em campo: um pouco mais de frieza e concentração para os companheiros.
        if (led) {
          attributes.compostura = clamp(attributes.compostura + leaderBonus, 1, 99);
          attributes.concentracao = clamp(attributes.concentracao + leaderBonus, 1, 99);
        }
        return { id: player.id, name: player.name, shortName: player.shortName, number: player.number, position: player.position,
          attributes, age: player.age, ...(player.secondary?.length ? { secondary: player.secondary } : {}), ...(retained ? { matchReadiness: retained } : {}),
          condition: clamp(player.condition - (shortRest ? 12 : 0) - (retained ? (retained.returning ? 6 : 0) + retained.load * .06 : 0), 30, 100) };
      }),
      tactic: { formation: club.tactic.formation, lineup: lineup.map(player => player.id), bench: Array.isArray(club.tactic.bench) ? benchList(club, fixture) : benchOf(club, lineup, fixture, human ? BENCH_SIZE : undefined), mentality: club.tactic.mentality, style: club.tactic.style, ...(instructions ? { instructions } : {}),
        ...(custom && club.tactic.orders ? { playerOrders: club.tactic.orders } : {}), ...(Array.isArray(roles) ? { roles } : {}),
        ...(duty.captain ? { captains: [duty.captain.player.id, ...duty.order.filter(id => id !== duty.captain.player.id)] } : {}),
        ...(TAKER_ROLES.some(role => duty.chosen[role]) ? { takers: Object.fromEntries(TAKER_ROLES.filter(role => duty.chosen[role]).map(role => [role, duty.chosen[role]])) } : {}),
        ...(custom && [1, 2, 3].includes(club.tactic.freedom) ? { freedom: club.tactic.freedom } : {}) },
      ...(familiarity ? { familiarity } : {}),
      ...(club.tactic.coach ? { coach: M.COACH_PROFILES[club.tactic.coach] } : {})
    };
  }
  // Movimentação financeira: entra no extrato e no resumo da temporada, por categoria.
  function cash(club, week, label, amount, kind = 'outros') {
    club.budget += amount;
    club.finances.unshift({ week, label, amount, kind });
    if (club.finances.length > 60) club.finances.length = 60;
    club.book ||= {};
    club.book[kind] = (club.book[kind] || 0) + amount;
  }
  // Carreira online: os resultados antigos de jogos sem clube de treinador perdem os detalhes que nenhuma tela nem o
  // motor leem (notas por jogador, lances menores, tática e revisão). Ficam placar, gols, estatísticas, público e
  // estádio. As 256 partidas mais recentes ficam inteiras (os relatórios de adversário leem só elas). Sem isso, o
  // estado de uma temporada longa passava do limite de memória do servidor.
  const RESULT_DETAIL = ['playerLines', 'moments', 'tactical', 'simulation'];
  function compactResults(state, keep = 256) {
    const results = state.results || [], managed = new Set(state.coaches.map(coach => coach.clubId).filter(Boolean));
    let trimmed = 0;
    for (let i = 0; i < results.length - keep; i++) {
      const result = results[i];
      if (managed.has(result.home) || managed.has(result.away) || !RESULT_DETAIL.some(key => key in result)) continue;
      for (const key of RESULT_DETAIL) delete result[key];
      delete result.players;
      trimmed++;
    }
    return trimmed;
  }
  function publicReports(results) {
    const index = new Map();
    for (let i = results.length - 1; i >= Math.max(0, results.length - 256); i--) {
      const match = results[i];
      if (!match.tactical?.home || !match.tactical?.away || match.forfeit) continue;
      for (const side of ['home', 'away']) {
        const id = match[side], previous = index.get(id) || [];
        if (previous.length < 3) index.set(id, [...previous, match.tactical[side]]);
      }
    }
    return index;
  }

  function observedPlan(setup) {
    const { formation, mentality, style } = setup.tactic;
    const orders = setup.tactic.instructions || M.presetInstructions(mentality, style);
    return { formation, line: orders.linha, press: orders.pressao, width: orders.amplitude, corridor: orders.corredor, overlap: orders.laterais };
  }

  function fixtureContext(state, fixture, home, away, lateFrom) {
    const decider = fixture.decider ?? Boolean(fixture.cup);
    const cup = state.cups[fixture.comp], phase = cup?.phases?.[fixture.phase];
    const continental = ['UCL', 'UEL', 'UECL'].includes(fixture.comp);
    const extraTime = decider && (phase?.extraTime ?? cup?.extraTime ?? (continental || ['WC', 'MUN'].includes(fixture.comp)));
    const derby = home.country === away.country && !!home.city && home.city === away.city;
    const table = state.leagues[fixture.comp]?.table;
    const late = table && fixture.week >= (lateFrom.get(fixture.comp) ?? 0);
    const lead = late ? Math.max(...Object.values(table).map(row => row.points)) : 0;
    const mustWin = Object.fromEntries([['home', home], ['away', away]].map(([side, club]) => [side,
      Boolean(late && table[club.id] && lead - table[club.id].points >= 2 && lead - table[club.id].points <= 6)]));
    return { homeAdvantage: !fixture.neutral, country: home.country === away.country ? home.country : fixture.cup ? undefined : home.country,
      tier: Math.min(home.division || 1, away.division || 1), aggregate: fixture.agg || [0, 0], extraTime,
      decider, decisive: decider || derby || Boolean(late), mustWin };
  }

  function readiness(player) {
    const experience = clamp(((player.careerApps || 0) / 25) + Math.max(0, player.age - 22) * .55, 0, 12);
    const consistency = engineProfile(player).consistency;
    return { load: player.matchLoad || 0, returning: player.rehab > 0, experience,
      confidence: clamp((player.confidence || 0) + consistency * .35, -12, 12), consistency };
  }

  function prepareSide(club, fixture, options) {
    const { human, shortRest, reports, context, side, seed } = options;
    const alternate = context.equilibrium !== false;
    if (human) {
      const lineup = lineUp(club, fixture, alternate);
      return { lineup, setup: lineup.length === 11 ? teamSetup(club, fixture, lineup, shortRest, true, undefined, context.positionAware, true, context.formBoost && !club.nation, context.setPieces) : null };
    }
    const profile = M.COACH_PROFILES[club.tactic.coach] || clubProfile(club);
    const players = club.players.filter(player => available(player, fixture));
    if (players.length < 11) return { lineup: players, setup: null };
    const adapted = players.map((player, index) => {
      const p = squadPlayer(player, index, alternate);
      const ready = readiness(player);
      return { ...p, condition: clamp(p.condition - (shortRest ? 12 : 0) - ready.load * .13 - (ready.returning ? 6 : 0), 25, 100) };
    });
    const own = new Map(players.map(player => [player.id, player]));
    const fit = Object.fromEntries(adapted.map(player => [player.id, player.condition]));
    const preferred = [...new Set([club.tactic.formation, ...profile.formations])].filter(id => M.FORMATION_IDS.includes(id));
    const recent = reports || [];
    const threshold = key => recent.filter(row => key(row)).length * 2 >= recent.length;
    const opponent = recent[0] && M.FORMATIONS[recent[0].formation];
    const rivalWings = Boolean(opponent && opponent.filter(pos => pos.position === 'PE' || pos.position === 'PD').length >= 2);
    const rng = random(seed + '|' + club.id + '|plano');
    let choice = null;
    for (const [rank, formation] of preferred.entries()) {
      const ids = M.bestEleven(formation, adapted, fit);
      const slots = M.FORMATIONS[formation];
      const wingCoverage = slots.filter(slot => ['LD', 'LE', 'PD', 'PE'].includes(slot.position)).length;
      const structural = rivalWings ? (wingCoverage - 2) * .4 : 0;
      const score = M.lineupScore(formation, ids, adapted, fit) + structural + Math.max(0, 3 - rank) * .25 + (formation === club.tactic.formation ? .65 : 0) + rng() * .6;
      if (!choice || score > choice.score) choice = { formation, ids, score };
    }
    if (!choice || choice.ids.filter(Boolean).length !== 11) return { lineup: players.slice(0, 10), setup: null };
    const lineup = choice.ids.map(id => own.get(id));
    const energy = lineup.reduce((sum, player) => sum + fit[player.id], 0) / 11;
    const diff = (context.aggregate[0] - context.aggregate[1]) * (side === 'home' ? 1 : -1);
    const urgency = context.mustWin[side] || (context.decider && diff < 0) ? 1 : context.decider && diff > 0 ? -1 : 0;
    const base = M.loadAdjustedPlan(M.presetInstructions(profile.mentality, profile.style), energy, urgency, side === 'away' && context.homeAdvantage);
    const forwards = lineup.filter(p => p.position === 'ATA');
    const scout = M.planAgainst(profile, base, { samples: recent.length, highPress: threshold(row => row.press >= 4),
      lowBlock: threshold(row => row.line <= 2), highLine: threshold(row => row.line >= 4),
      attackingFullbacks: threshold(row => row.overlap >= 3), centralFocus: threshold(row => row.corridor === 1),
      wideFocus: rivalWings || threshold(row => row.corridor === 3),
      fastForwards: forwards.some(p => engineProfile(p).attributes.velocidade >= 70) }, rng);
    const tactic = { ...club.tactic, formation: choice.formation, mentality: profile.mentality, style: profile.style,
      instructions: { ...base, ...scout.instructions }, starters: [], coach: profile.id };
    return { lineup, setup: teamSetup({ ...club, players: club.players, tactic }, fixture, lineup, shortRest, true, players, context.positionAware, false, false, context.setPieces), reasons: scout.reasons };
  }

  function matchSeed(state, fixture) { return hash(state.seed + '|' + state.year + '|' + fixture.id); }
  // Minuto oficial a partir do tick (1 tick = 1 s), como Match.minuteLabel do motor original.
  function clockOf(tick, halfEnd, extra = []) {
    const index = extra.findLastIndex(start => tick >= start);
    if (index >= 0) {
      const limit = 105 + index * 15, minute = limit - 14 + Math.floor((tick - extra[index]) / 60);
      return { minute: Math.min(limit, minute), label: minute > limit ? limit + '+' + (minute - limit) : String(minute), half: 3 + index };
    }
    if (!halfEnd || tick < halfEnd) { const m = Math.floor(tick / 60) + 1; return { minute: Math.min(45, m), label: m > 45 ? '45+' + (m - 45) : String(m) }; }
    const m = Math.floor((tick - halfEnd) / 60) + 46;
    return { minute: Math.min(90, m), label: m > 90 ? '90+' + (m - 90) : String(m) };
  }
  // Partida com treinador humano: motor completo do BRASFC, segundo a segundo. O lado humano começa
  // com o assistente (treinador automático) ligado; a interface pode desligá-lo e decidir ao vivo.
  function liveMatch(state, fixture, home, away, lineups, shortRest) {
    return new M.Match({ home: teamSetup(home, fixture, lineups.home, shortRest.home), away: teamSetup(away, fixture, lineups.away, shortRest.away), seed: matchSeed(state, fixture), ai: { home: true, away: true },
      ...(fixture.neutral ? { rules: { homeAdvantage: false } } : {}) });
  }
  function convertMatchResult(state, fixture, home, away, result, engine = 'completo') {
    const seed = result.seed;
    const halfEnd = result.events.find(event => event.type === 'second_half')?.tick || 0;
    const extra = result.events.filter(event => event.type === 'extra_second' || (event.type === 'kickoff' && event.data?.extra)).map(event => event.tick);
    const clubOf = side => side === 'home' ? home : away;
    const find = (club, id) => club.players.find(player => player.id === id);
    const events = [], moments = [];
    for (const event of result.events) {
      if (!['goal', 'yellow', 'red', 'injury', 'sub', 'penalty_miss', 'goal_disallowed'].includes(event.type)) continue;
      const club = clubOf(event.side), own = event.data?.ownGoal,
        player = find(own ? clubOf(event.side === 'home' ? 'away' : 'home') : club, event.player), when = clockOf(event.tick, halfEnd, extra);
      if (event.type === 'goal') {
        const assist = event.other && find(club, event.other);
        events.push({ minute: when.minute, label: when.label, team: club.id, pid: own ? null : player?.id || null, name: own ? (player?.name || 'Defensor') + ' (contra)' : player?.name || 'Gol contra', assist: assist?.name || null });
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
    return { hg: result.homeGoals, ag: result.awayGoals, events, moments, players, stats, ...(extra.length ? { extraTime: true } : {}), engine, seed, injured: result.events.filter(event => event.type === 'injury').map(event => event.player),
      sentOff: result.events.filter(event => event.type === 'red').map(event => event.player), booked: result.events.filter(event => event.type === 'yellow').map(event => event.player) };
  }
  // Demais partidas: modelo rápido do BRASFC (quick.ts), calibrado pelo motor completo.
  function simulateQuick(state, fixture, match) {
    const seed = matchSeed(state, fixture);
    const { setups, context } = match;
    const r = M.simulateFastModel(setups.home, setups.away, seed, context);
    const rng = random(seed + '|lances');
    const events = [], moments = [], booked = [], sentOff = [], injured = [], players = {};
    const needKickoff = context.equilibrium;
    if (needKickoff) match.kickoff = {};
    const [aggregateHome, aggregateAway] = context.aggregate;
    const needsShootout = context.decider && !fixture.aggregateTie &&
      r.homeGoals + aggregateHome === r.awayGoals + aggregateAway;
    for (const side of ['home', 'away']) {
      const setup = setups[side];
      const club = setup.id, byId = new Map(setup.players.map(p => [p.id, p]));
      const lineup = setup.tactic.lineup.map(id => byId.get(id));
      const bench = setup.tactic.bench.map(id => byId.get(id));
      const active = new Map(lineup.map(p => [p.id, p]));
      const shape = M.FORMATIONS[setup.tactic.formation];
      const appeared = new Map(lineup.map((p, index) => [p.id, { start: 0, stop: r.extraTime ? 120 : 90, p, slot: shape[index].position, g: 0, a: 0 }]));
      const seenYellow = new Set(), used = new Set();
      const tactics = setup.tactic.instructions || M.presetInstructions(setup.tactic.mentality, setup.tactic.style);
      const choose = (candidates, weigh) => {
        const weights = candidates.map(weigh);
        let roll = rng() * weights.reduce((sum, weight) => sum + weight, 0);
        return candidates.find((_, i) => (roll -= weights[i]) <= 0);
      };
      const scorePosition = { ATA: 4, PE: 2.5, PD: 2.5, MEI: 2.1, MC: 1.1, VOL: .7, LD: .55, LE: .55, ZAG: .5, GOL: 0 };
      const weight = p => Math.max(4, p.attributes.desarme + p.attributes.forca - 85);
      function replace(player, minute) {
        if (used.size >= 5) return;
        const out = appeared.get(player.id);
        const slot = context.positionAware ? out.slot : player.position;
        const fit = p => context.positionAware ? M.slotFit(p, slot) : M.positionFit(p.position, slot);
        const incoming = bench.filter(p => !used.has(p.id) && (p.position === 'GOL') === (slot === 'GOL'))
          .sort((a, b) => fit(b) * 22 + b.condition * .16 - fit(a) * 22 - a.condition * .16)[0];
        if (!incoming) return;
        used.add(incoming.id);
        active.delete(player.id);
        active.set(incoming.id, incoming);
        out.stop = minute;
        appeared.set(incoming.id, { start: minute, stop: r.extraTime ? 120 : 90, p: incoming, slot: out.slot, g: 0, a: 0 });
        moments.push({ type: 'sub', minute, team: club, name: incoming.name, other: player.name });
      }
      const planned = lineup.filter(p => p.position !== 'GOL' && p.condition < 86)
        .sort((a, b) => a.condition - b.condition).slice(0, 2)
        .map((p, i) => ({ type: 'rotation', minute: 61 + i * 10, player: p }));
      const records = [...r.events.filter(e => e.side === side), ...planned].sort((a, b) => a.minute - b.minute);
      for (const record of records) {
        const { type, minute } = record;
        if (type === 'rotation') {
          if (active.has(record.player.id)) replace(record.player, minute);
          continue;
        }
        const options = [...active.values()];
        const remaining = type === 'yellow' ? options.filter(p => !seenYellow.has(p.id)) : options;
        // Pênalti: bate o escolhido pelo treinador se ainda estiver em campo (o sorteio é feito igual, para não mudar o resto).
        const chosen = record.penalty && ['goal', 'penalty_miss'].includes(type) ? active.get(setup.tactic.takers?.penalty) : null;
        const player = chosen ? (choose(options, () => 1), chosen) : ['goal', 'penalty_miss'].includes(type)
          ? choose(options.filter(p => p.position !== 'GOL'), p => record.penalty
            ? Math.max(1, p.attributes.finalizacao + p.attributes.compostura - 65)
            : (scorePosition[p.position] || 0) * Math.max(4, p.attributes.finalizacao + p.attributes.compostura - 55))
          : choose(remaining, type === 'injury' ? p => 1 + Math.max(0, 85 - p.condition) * .07 + (p.matchReadiness?.load || 0) * .015 : weight);
        if (!player) continue;
        if (type === 'goal') {
          const helper = !record.penalty && rng() < .73 ? choose(options.filter(p => p !== player && p.position !== 'GOL'),
            p => Math.max(4, p.attributes.passe + p.attributes.visao - 63)) : null;
          appeared.get(player.id).g++;
          if (helper) appeared.get(helper.id).a++;
          events.push({ minute, team: club, type, pid: player.id, name: player.name, assist: helper?.name || null });
          continue;
        }
        if (type === 'yellow') { seenYellow.add(player.id); booked.push(player.id); }
        if (type === 'red') { sentOff.push(player.id); active.delete(player.id); appeared.get(player.id).stop = minute; }
        if (type === 'injury') { injured.push(player.id); replace(player, minute); }
        events.push({ minute, team: club, type, pid: player.id, name: player.name });
        moments.push({ minute, team: club, type, name: player.name });
      }
      const kickoff = needKickoff ? new Map() : null;
      for (const [id, item] of appeared) {
        if (kickoff) kickoff.set(id, item.p.condition);
        const min = Math.max(1, item.stop - item.start);
        const cost = (15 + tactics.pressao * 1.7 + (100 - item.p.attributes.resistencia) * .05 +
          (item.p.matchReadiness?.load || 0) * .055) * min / 90;
        players[id] = { min, cond: Math.round(clamp(item.p.condition - cost, 20, 100)), g: item.g, a: item.a,
          rating: Math.round(clamp(6.25 + item.g * .8 + item.a * .55 - Number(seenYellow.has(id)) * .3 - Number(sentOff.includes(id)) * 1.2, 3, 10) * 10) / 10 };
      }
      if (kickoff) match.kickoff[side] = kickoff;
      if (!needKickoff || needsShootout) {
        match.eligible ||= {};
        match.eligible[side] = [...active.values()].filter(p => !injured.includes(p.id));
      }
    }
    return { hg: r.homeGoals, ag: r.awayGoals, events, moments, booked, sentOff, injured, players,
      stats: r.stats, extraTime: r.extraTime, engine: 'rapido', seed, simulation: match.revision };
  }

  function quickMatchOf(state, fixture, home, away, lineups, ratings) {
    const seed = matchSeed(state, fixture);
    const r = M.quickMatch(ratings.home, ratings.away, seed, Boolean(fixture.neutral));
    const rng = random(seed + '|autores');
    const events = [], booked = [], sentOff = [], injured = [];
    for (const [club, goals, lineup] of [[home, r.homeGoals, lineups.home], [away, r.awayGoals, lineups.away]]) {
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
      const weight = player => { const all = engineProfile(player).attributes; return Math.max(1, all.finalizacao + all.compostura - 70) * ({ ATA: 4, PD: 2.6, PE: 2.6, MEI: 2.2, MC: 1.2, VOL: .7, LD: .5, LE: .5, ZAG: .5, GOL: 0 }[engineProfile(player).pos] ?? 1); };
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
    const capacity = Math.round(capacityOf(home) * (home.works ? .9 : 1) * (home.sanction?.games > 0 ? 1 - home.sanction.sector : 1)); // obra grande ou punição fecha um setor
    const rng = random(matchSeed(state, fixture) + '|publico');
    const row = state.leagues[home.country + '-' + home.division]?.table[home.id];
    const form = row && row.games ? (row.points / (row.games * 3) - .45) * .5 : 0;
    const interest = (.42 + form + (away.strength - 55) / 160 + (fixture.cup ? .12 : 0) + rng() * .28) * arenaPull(home);
    const occupancy = clamp(clamp(interest, .18, 1.15) * priceEffect(home, ticketPrice(home)), .05, 1);
    return { capacity, crowd: Math.round(capacity * occupancy) };
  }

  /* ---------- economia: ingresso, estádio, TV, patrocínio, empréstimos, contratos ---------- */
  // Escala da economia (edição 2): tudo em reais de clube de verdade. Saves antigos são convertidos uma vez em migrateMoney.
  const MONEY = 5, TICKET_SCALE = 4, MONEY_EDITION = 3;
  // Edição 3: salários de jogador pela metade; receitas, caixa e folha de referência dos clubes não mudam.
  const WAGE_SCALE = .5;
  const TICKET_MIN = 10, TICKET_MAX = 500, LOAN_MIN = 500000, PROSPECT_COST = 50000;
  const TICKET_BASE = { 1: 15 * TICKET_SCALE, 2: 15 * TICKET_SCALE };
  // Referência de preço: assentos melhores (acima do padrão do estádio) fazem a torcida aceitar pagar mais.
  function ticketBase(club) { return Math.round((TICKET_BASE[club.division] || 10 * TICKET_SCALE) * (1 + .08 * arenaGain(club, 'seats'))); }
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
    return Math.round(capacityOf(club) * clamp(clamp(.56 * arenaPull(club), .18, 1.15) * priceEffect(club, price), .05, 1));
  }
  function setTicket(state, clubId, price) {
    const club = state.clubs[clubId];
    const value = Math.round(Number(price));
    if (!club || !(value >= TICKET_MIN && value <= TICKET_MAX)) throw Error('O ingresso deve custar entre R$ ' + TICKET_MIN + ' e R$ ' + TICKET_MAX + '.');
    club.ticket = value;
    return value;
  }
  const WORKS = { 2000: 6, 5000: 10, 10000: 16 };
  const SEAT_COST = 850 * MONEY;
  const MAX_CAPACITY = 100000;
  function worksOptions(club) {
    return Object.entries(WORKS).map(([seats, rounds]) => ({ seats: Number(seats), rounds, cost: Number(seats) * SEAT_COST }))
      .filter(option => capacityOf(club) + option.seats <= Math.min(MAX_CAPACITY, ARENA_STYLES[arenaOf(club).style].max));
  }
  function expandStadium(state, clubId, seats) {
    const club = state.clubs[clubId];
    const option = worksOptions(club).find(entry => entry.seats === Number(seats));
    if (!option) throw Error('Ampliação indisponível para este estádio.');
    if (club.works) throw Error('Já existe uma obra estrutural em andamento.');
    if (club.budget < option.cost) throw Error('Saldo insuficiente para a obra.');
    ensureArena(club);
    cash(club, state.week, 'Obra · ampliação de ' + option.seats.toLocaleString('pt-BR') + ' lugares', -option.cost, 'estadio');
    club.works = { kind: 'expand', seats: option.seats, left: option.rounds, total: option.rounds };
    return club.works;
  }
  /* ---------- estádio: estilo, melhorias e reformas ----------
     O estádio nasce do tamanho do clube (capacidade) e evolui com obras pagas. Os níveis "de fábrica" de cada estádio não
     mudam nada na economia de ninguém: só o que o clube melhora acima deles conta (público, preço aceito, renda de placas). */
  const ARENA_STYLES = {
    modesto: { name: 'Estádio de bairro', article: 'um estádio de bairro', min: 0, max: 15000, text: 'Uma arquibancada principal, cabeceiras baixas e alambrado. Barato de manter.' },
    popular: { name: 'Estádio popular', article: 'um estádio popular', min: 5000, max: 60000, text: 'Lado principal grande e coberto, cabeceiras de concreto e torres de luz.' },
    europeu: { name: 'Caldeirão europeu', article: 'um caldeirão europeu', min: 15000, max: 75000, text: 'Quatro arquibancadas retas e íngremes coladas no gramado. A torcida em cima do lance.' },
    classico: { name: 'Oval clássico', article: 'um oval clássico', min: 25000, max: 100000, text: 'Anel de concreto com pista de atletismo e cobertura no lado principal.' },
    arena: { name: 'Arena moderna', article: 'uma arena moderna', min: 30000, max: 100000, text: 'Anel fechado em três andares, cobertura em volta e fachada iluminada.' },
  };
  const ARENA_UPGRADES = {
    roof: { name: 'Cobertura', levels: ['Sem cobertura', 'Cobertura na social', 'Cobertura parcial', 'Cobertura completa'], pull: .04, upkeep: .05, seat: 110, fixed: 400000, rounds: 8,
      text: 'Protege a torcida da chuva e do sol: mais gente vai ao estádio.' },
    seats: { name: 'Assentos', levels: ['Concreto', 'Cadeiras plásticas', 'Cadeiras nas cores do clube', 'Numeradas e camarotes'], pull: 0, upkeep: .04, seat: 75, fixed: 150000, rounds: 6,
      text: 'Conforto melhor: a torcida aceita pagar um ingresso mais caro (referência +8% por nível).' },
    lights: { name: 'Iluminação', levels: ['Refletores simples', 'Torres de luz', 'Iluminação de LED', 'LED com show de luzes'], pull: .02, upkeep: .03, seat: 25, fixed: 500000, rounds: 5,
      text: 'Jogos noturnos mais bonitos e mais atraentes.' },
    screen: { name: 'Telão e placas de LED', levels: ['Placas pintadas', 'Placas de LED', 'Placas de LED e telão'], pull: .01, upkeep: .03, seat: 20, fixed: 700000, rounds: 5,
      text: 'Renda extra de publicidade em cada jogo em casa.' },
    access: { name: 'Acesso e estacionamento', levels: ['Ruas do bairro', 'Estacionamento', 'Esplanada e estacionamento', 'Esplanada, metrô e estacionamento'], pull: .035, upkeep: .02, seat: 60, fixed: 300000, rounds: 7,
      text: 'Chegar ao estádio fica mais fácil: o público cresce.' },
    pitch: { name: 'Gramado', levels: ['Grama comum', 'Grama com drenagem', 'Gramado híbrido'], pull: .015, upkeep: .02, seat: 15, fixed: 350000, rounds: 4,
      text: 'Gramado bonito e sem poças em dia de chuva.' },
    // Next Generation (etapa 4): mais 14 categorias. Só quem melhora sente o efeito (a CPU continua nas seis de cima),
    // então a economia de quem nunca mexeu não muda. Efeitos: pull (público), price (ingresso de referência),
    // income (renda por torcedor em casa), save (corta parte da manutenção).
    tickets: { group: 'torcedor', name: 'Bilheterias e catracas', levels: ['Guichês simples', 'Bilheteria com catracas', 'Catracas eletrônicas', 'Ingresso digital e biometria'], pull: .012, upkeep: .006, seat: 18, fixed: 160000, rounds: 4,
      text: 'Fila menor no portão: mais gente chega a tempo. Mais catracas e guichês na esplanada.' },
    food: { group: 'negocios', name: 'Bares e lanchonetes', levels: ['Ambulantes', 'Lanchonetes', 'Bares em todos os setores', 'Praça de alimentação'], income: .35, upkeep: .01, seat: 22, fixed: 180000, rounds: 5,
      text: 'Renda extra de lanches em cada jogo em casa. Lanchonetes aparecem na esplanada.' },
    toilets: { group: 'torcedor', name: 'Banheiros', levels: ['Banheiros químicos', 'Banheiros de alvenaria', 'Banheiros em todos os setores'], pull: .012, upkeep: .006, seat: 14, fixed: 120000, rounds: 4,
      text: 'Conforto básico que a torcida nota: o público cresce um pouco.' },
    vip: { group: 'negocios', name: 'Camarotes e área VIP', levels: ['Sem camarotes', 'Camarotes simples', 'Camarotes com buffet', 'Lounge VIP'], income: .6, upkeep: .012, seat: 30, fixed: 450000, rounds: 7,
      text: 'Camarotes vendidos a empresas: renda em cada jogo em casa. Aparecem entre os anéis.' },
    press: { group: 'negocios', name: 'Tribuna de imprensa', levels: ['Mesa improvisada', 'Tribuna de imprensa', 'Cabines de transmissão'], income: .15, upkeep: .004, seat: 8, fixed: 200000, rounds: 4,
      text: 'Transmissões melhores rendem um pouco mais por jogo.' },
    accessibility: { group: 'torcedor', name: 'Acessibilidade', levels: ['Sem adaptação', 'Rampas e lugares reservados', 'Acessível em todo o estádio'], pull: .01, upkeep: .004, seat: 12, fixed: 140000, rounds: 4,
      text: 'Rampas, elevadores e lugares reservados: mais famílias no estádio.' },
    security: { group: 'torcedor', name: 'Segurança e monitoramento', levels: ['Policiamento', 'Câmeras nos portões', 'Central de monitoramento'], pull: .01, upkeep: .006, seat: 10, fixed: 220000, rounds: 4,
      text: 'Estádio mais seguro atrai famílias. Câmeras aparecem nos portões.' },
    medical: { group: 'torcedor', name: 'Posto médico', levels: ['Ambulância', 'Posto médico', 'Ambulatório completo'], pull: .006, upkeep: .004, seat: 6, fixed: 150000, rounds: 3,
      text: 'Atendimento rápido para torcedores e jogadores.' },
    museum: { group: 'negocios', name: 'Museu e loja oficial', levels: ['Sem museu', 'Loja oficial', 'Museu e loja', 'Tour do estádio'], income: .3, upkeep: .008, seat: 16, fixed: 380000, rounds: 6,
      text: 'Camisas, história e visitas guiadas: renda em cada jogo em casa. O prédio aparece na esplanada.' },
    facade: { group: 'estrutura', name: 'Fachada', levels: ['Concreto aparente', 'Pintada nas cores do clube', 'Fachada iluminada', 'Fachada de LED'], pull: .008, upkeep: .006, seat: 14, fixed: 260000, rounds: 5,
      text: 'O estádio vira cartão-postal da cidade, aceso à noite.' },
    sound: { group: 'estrutura', name: 'Som e animação', levels: ['Alto-falantes', 'Sistema de som', 'Som de show e DJ'], pull: .006, upkeep: .004, seat: 8, fixed: 180000, rounds: 3,
      text: 'Hino, gols e intervalo com som de verdade.' },
    solar: { group: 'sustentavel', name: 'Energia solar', levels: ['Rede elétrica', 'Painéis na cobertura', 'Usina solar completa'], save: .06, upkeep: 0, seat: 20, fixed: 400000, rounds: 5,
      text: 'Painéis na cobertura: a manutenção do estádio fica mais barata.' },
    water: { group: 'sustentavel', name: 'Água de reúso', levels: ['Sem reúso', 'Captação de chuva', 'Reúso completo'], save: .035, upkeep: 0, seat: 9, fixed: 180000, rounds: 4,
      text: 'Chuva e reúso irrigam o gramado e abastecem os banheiros: manutenção menor.' },
    wifi: { group: 'negocios', name: 'Wi-Fi e conectividade', levels: ['Sem sinal', 'Wi-Fi na social', 'Wi-Fi em todo o estádio'], pull: .004, income: .12, upkeep: .004, seat: 7, fixed: 160000, rounds: 3,
      text: 'Torcedor conectado compra pelo celular: um pouco mais de renda e de público.' },
  };
  // as seis originais (a CPU só investe nelas; a nota de estrelas também vem só delas, como sempre foi)
  const ARENA_CORE = ['roof', 'seats', 'lights', 'screen', 'access', 'pitch'];
  const ARENA_GROUPS = { estrutura: 'Estrutura', torcedor: 'Torcedor', negocios: 'Negócios', sustentavel: 'Sustentabilidade' };
  for (const key of ARENA_CORE) ARENA_UPGRADES[key].group = ['roof', 'lights', 'screen', 'pitch'].includes(key) ? 'estrutura' : 'torcedor';
  const ARENA_KEYS = Object.keys(ARENA_UPGRADES);
  // Estádio "de fábrica" pelo tamanho (com variação por clube): o mesmo para sempre enquanto ninguém mexer.
  function arenaDefaults(club) {
    const cap = club.capacity || baseCapacity(club), h = hash(club.id || club.name || ''), pick = list => list[h % list.length];
    let style = cap < 9000 ? pick(['modesto', 'modesto', 'popular']) : cap < 20000 ? pick(['popular', 'popular', 'europeu', 'modesto']) : cap < 38000 ? pick(['europeu', 'popular', 'classico'])
      : cap < 58000 ? pick(['classico', 'europeu', 'arena']) : pick(['arena', 'classico', 'arena']);
    if (cap < ARENA_STYLES[style].min || cap > ARENA_STYLES[style].max) style = cap > 15000 ? 'popular' : 'modesto';
    const band = cap < 9000 ? 0 : cap < 22000 ? 1 : cap < 45000 ? 2 : 3;
    return {
      style, roof: style === 'arena' ? 3 : Math.min(3, band === 0 ? h % 2 : band), seats: Math.min(3, band), lights: Math.min(3, band), screen: Math.min(2, band ? band - 1 : 0),
      access: Math.min(3, Math.max(0, band - 1)), pitch: club.division === 1 ? 1 : 0,
      // novas categorias: o estádio de fábrica já tem o que é comum no seu porte
      tickets: Math.min(3, band), food: Math.min(3, band), toilets: Math.min(2, band ? band - (band > 1 ? 1 : 0) : 0), vip: Math.max(0, Math.min(3, band - 1)),
      press: Math.min(2, band ? band - (band > 2 ? 1 : 0) : 0), accessibility: Math.min(2, Math.max(0, band - 1)), security: Math.min(2, Math.max(0, band - 1)),
      medical: Math.min(2, band ? 1 + (band > 2) : 0), museum: Math.max(0, Math.min(3, band - 1)), facade: style === 'arena' ? Math.min(3, band) : Math.max(0, Math.min(3, band - 1)),
      sound: Math.min(2, band ? band - (band > 1 ? 1 : 0) : 0), solar: 0, water: 0, wifi: Math.max(0, Math.min(2, band - 1)),
    };
  }
  function arenaOf(club) {
    const base = arenaDefaults(club), own = club.arena || {};
    const out = { style: ARENA_STYLES[own.style] ? own.style : base.style, base };
    for (const key of ARENA_KEYS) out[key] = Math.max(0, Math.min(ARENA_UPGRADES[key].levels.length - 1, Number.isInteger(own[key]) ? own[key] : base[key]));
    // arquitetura visual escolhida (Ultra Stadium); só aparência, validada pelo renderizador
    if (typeof own.architecture === 'string' && /^[a-z-]{3,24}$/.test(own.architecture)) out.architecture = own.architecture;
    return out;
  }
  // Quanto o clube melhorou um item acima do padrão do próprio estádio (nunca negativo para quem nunca mexeu).
  function arenaGain(club, key) {
    if (!club.arena) return 0;
    const now = arenaOf(club);
    return now[key] - Math.min(now[key], club.arena.start?.[key] ?? now.base[key]);
  }
  function arenaPull(club) { return 1 + ARENA_KEYS.reduce((sum, key) => sum + Math.max(0, arenaGain(club, key)) * (ARENA_UPGRADES[key].pull || 0), 0); }
  // renda extra por torcedor em jogo em casa (lanchonetes, camarotes, museu...) e quanto da manutenção a sustentabilidade corta
  function arenaIncome(club) { return ARENA_KEYS.reduce((sum, key) => sum + Math.max(0, arenaGain(club, key)) * (ARENA_UPGRADES[key].income || 0), 0); }
  function arenaSaving(club) { return Math.min(.3, ARENA_KEYS.reduce((sum, key) => sum + Math.max(0, arenaGain(club, key)) * (ARENA_UPGRADES[key].save || 0), 0)); }
  // Nota do estádio (1 a 5 estrelas): tamanho e estrutura.
  function arenaRating(club) {
    const now = arenaOf(club), cap = capacityOf(club);
    const size = cap >= 60000 ? 2 : cap >= 35000 ? 1.5 : cap >= 18000 ? 1 : cap >= 8000 ? .5 : 0;
    const levels = ARENA_CORE.reduce((sum, key) => sum + now[key] / (ARENA_UPGRADES[key].levels.length - 1), 0) / ARENA_CORE.length;
    return Math.max(1, Math.min(5, Math.round((1 + size + levels * 2 + (now.style === 'arena' ? .5 : 0)) * 2) / 2));
  }
  function upgradeCost(club, key, level) {
    const def = ARENA_UPGRADES[key];
    return Math.round((def.fixed + def.seat * capacityOf(club)) * level * MONEY / 10000) * 10000;
  }
  function arenaOptions(club) {
    const now = arenaOf(club), cap = capacityOf(club);
    return {
      upgrades: ARENA_KEYS.map(key => {
        const def = ARENA_UPGRADES[key], next = now[key] + 1, max = def.levels.length - 1;
        return { key, group: def.group, name: def.name, text: def.text, levels: def.levels, level: now[key], max, next: next <= max ? { level: next, cost: upgradeCost(club, key, next), rounds: def.rounds + next * 2 } : null };
      }),
      styles: Object.entries(ARENA_STYLES).map(([id, def]) => ({ id, ...def, current: id === now.style, allowed: cap >= def.min && cap <= def.max,
        cost: id === now.style ? 0 : Math.round((2500000 + cap * 260) * MONEY / 10000) * 10000, rounds: 18 })),
    };
  }
  function ensureArena(club) {
    if (!club.arena) { const now = arenaOf(club); club.arena = { style: now.style, ...Object.fromEntries(ARENA_KEYS.map(key => [key, now[key]])), start: { ...now.base } }; }
    else club.arena.start ||= { ...arenaDefaults(club) };
    return club.arena;
  }
  function upgradeArena(state, clubId, key) {
    const club = state.clubs[clubId], option = club && arenaOptions(club).upgrades.find(item => item.key === key);
    if (!option?.next) throw Error('Esta melhoria já está no nível máximo.');
    if (club.upgrade) throw Error('Já existe uma melhoria em andamento. Espere terminar.');
    if (club.budget < option.next.cost) throw Error('Saldo insuficiente para a melhoria.');
    ensureArena(club);
    cash(club, state.week, 'Obra · ' + option.name.toLowerCase() + ': ' + option.levels[option.next.level].toLowerCase(), -option.next.cost, 'estadio');
    club.upgrade = { key, level: option.next.level, left: option.next.rounds, total: option.next.rounds };
    return club.upgrade;
  }
  function restyleArena(state, clubId, style) {
    const club = state.clubs[clubId], option = club && arenaOptions(club).styles.find(item => item.id === style);
    if (!option || option.current) throw Error('Escolha um estilo diferente do atual.');
    if (!option.allowed) throw Error(option.name + ' pede entre ' + option.min.toLocaleString('pt-BR') + ' e ' + option.max.toLocaleString('pt-BR') + ' lugares.');
    if (club.works) throw Error('Já existe uma obra estrutural em andamento.');
    if (club.budget < option.cost) throw Error('Saldo insuficiente para a reforma.');
    ensureArena(club);
    cash(club, state.week, 'Reforma · ' + option.name.toLowerCase(), -option.cost, 'estadio');
    club.works = { kind: 'style', style, seats: 0, left: option.rounds, total: option.rounds };
    return club.works;
  }
  // Arquitetura dentro do mesmo estilo (Ultra Stadium): reforma só de aparência, mais barata e rápida que trocar de estilo.
  // A lista de arquiteturas válidas vem do renderizador; aqui só o formato e a família informada são conferidos.
  function architectureCost(club) { return Math.round((900000 + capacityOf(club) * 70) * MONEY / 10000) * 10000; }
  function rebuildArchitecture(state, clubId, architecture, family) {
    const club = state.clubs[clubId];
    if (!club) throw Error('Clube não encontrado.');
    if (typeof architecture !== 'string' || !/^[a-z-]{3,24}$/.test(architecture)) throw Error('Arquitetura inválida.');
    if (family && family !== arenaOf(club).style) throw Error('Essa arquitetura é de outro estilo de estádio.');
    if (arenaOf(club).architecture === architecture) throw Error('O estádio já tem essa arquitetura.');
    if (club.works) throw Error('Já existe uma obra estrutural em andamento.');
    const cost = architectureCost(club);
    if (club.budget < cost) throw Error('Saldo insuficiente para a reforma.');
    ensureArena(club);
    cash(club, state.week, 'Reforma · nova arquitetura', -cost, 'estadio');
    club.works = { kind: 'arch', architecture, seats: 0, left: 10, total: 10 };
    return club.works;
  }
  function renameStadium(state, clubId, name) {
    const club = state.clubs[clubId], clean = String(name || '').replace(/<[^>]*>/g, '').replace(/[<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 48);
    if (!club || clean.length < 3) throw Error('O nome do estádio precisa ter pelo menos 3 letras.');
    club.stadium = clean;
    return clean;
  }
  // Manutenção: pelo tamanho do estádio, limitada a 10% da folha do clube (estádio grande de time pequeno não quebra o clube).
  function maintenanceOf(club, payroll = refPayroll(club)) {
    const extra = ARENA_KEYS.reduce((sum, key) => sum + Math.max(0, arenaGain(club, key)) * ARENA_UPGRADES[key].upkeep, 0) * capacityOf(club) * MONEY;
    return Math.round((Math.min(capacityOf(club) * 1.2 * MONEY, Math.max(2000 * MONEY, payroll * .1)) + extra) * (1 - arenaSaving(club)) / 100) * 100;
  }
  // Folha do clube: emprestados recebidos entram só com a parte combinada do salário.
  function wagesOf(club) { return club.players.reduce((sum, player) => sum + Math.round(player.salary * (player.loan ? player.loan.share : 1)), 0); }
  // Folha na escala de referência (antes dos salários caírem pela metade): mede o porte do clube para TV, patrocínio,
  // audiência e manutenção, que continuam do mesmo tamanho.
  function refPayroll(club) { return wagesOf(club) / WAGE_SCALE; }
  function median(values) {
    const list = [...values].sort((a, b) => a - b);
    return list.length ? list[Math.floor(list.length / 2)] : 0;
  }
  // Cota de TV por rodada, igual para a divisão inteira: proporcional à folha típica da liga.
  function leagueTv(state, league) {
    const ids = Object.keys(league.table);
    return Math.round(median(ids.map(id => refPayroll(state.clubs[id]))) * .5 / 1000) * 1000;
  }
  // Patrocinadores fictícios por alcance. Marcas reais só entram por pacote com licença declarada (state.sponsorDefs).
  // Marcas inspiradas no conceito de patrocinadores reais do futebol, com nomes próprios (sem logos nem nomes reais).
  // [nome, segmento]: o segmento escolhe o ícone e a cor na tela. Marcas reais só entram por pacote licenciado.
  const SPONSORS_GLOBAL = [['Tribanda', 'esporte'], ['Vitorex', 'esporte'], ['Jaguara Sports', 'esporte'], ['Dunas Airways', 'aerea'], ['Golfo Air', 'aerea'],
    ['Rubi Cola', 'refri'], ['Onda Azul Cola', 'refri'], ['Estrela Verde Lager', 'cerveja'], ['Três Estrelas Eletrônicos', 'eletronico'], ['Duplo Card', 'cartao'],
    ['Bisão Energy', 'energetico'], ['Kansei Motors', 'carro'], ['Orbis Telecom', 'telecom'], ['Banco Meridiano', 'banco']];
  const SPONSORS_BRA = [['Cerveja Braúna', 'cerveja'], ['Itaquara Cerveja', 'cerveja'], ['Cofre Federal', 'banco'], ['Banco da Nação', 'banco'], ['Banco Bravo', 'banco'],
    ['Petrolar', 'energia'], ['Vivaz Telecom', 'telecom'], ['Clarim Telecom', 'telecom'], ['Magazine Lúcia', 'varejo'], ['Casas Pará', 'varejo'],
    ['Guaraná Ártico', 'refri'], ['Palpitex Bet', 'aposta'], ['Pixaposta', 'aposta'], ['Esportiva Bet', 'aposta'], ['Penalty Max', 'esporte'], ['Unimédica Saúde', 'saude']];
  const SPONSORS = [['Banco Horizonte', 'banco'], ['Rede Mercantil', 'varejo'], ['Viação Estrela', 'onibus'], ['Seguros Atlântico', 'seguro'], ['Construtora Pilar', 'construtora'],
    ['Telecom Aurora', 'telecom'], ['Cervejaria Serra', 'cerveja'], ['Farmácias Vida', 'saude'], ['Energia Delta', 'energia'], ['Supermercados Real', 'varejo'],
    ['Linhas Aéreas Rota', 'aerea'], ['Moto Veloz', 'carro'], ['Imobiliária Norte', 'construtora'], ['Palpite Certo Bet', 'aposta']];
  // Regionais: setor + praça (cidade do clube ou o gentílico do estado: "Café Paulista", "Banco Gaúcho").
  const SPONSORS_LOCAL = [['Café', 'cafe'], ['Banco', 'banco'], ['Frigorífico', 'frigorifico'], ['Moinho', 'moinho'], ['Atacadão', 'varejo'], ['Posto', 'energia'], ['Laticínio', 'laticinio'], ['Grupo', 'grupo']];
  const SPONSOR_SCOPES = { internacional: 'Internacional', nacional: 'Nacional', regional: 'Regional' };
  // Alcance de cada proposta (fixo, por vitória, equilibrado) pelo porte do clube.
  function sponsorScopes(club) {
    if (club.division === 1 && (club.strength || 0) >= 68) return ['internacional', 'nacional', 'internacional'];
    if (club.division <= 2 && (club.strength || 0) >= 55) return ['nacional', 'regional', 'nacional'];
    return ['regional', 'nacional', 'regional'];
  }
  // Marca de pacote licenciado que atende o clube (país, estado e força mínima).
  function licensedFor(state, club, scope) {
    return (state.sponsorDefs || []).filter(def => def.scope === scope && (!def.countries?.length || def.countries.includes(club.country)) &&
      (!def.states?.length || def.states.includes(club.state)) && (club.strength || 0) >= (def.minStrength || 0));
  }
  function sponsorBrands(state, club, rng) {
    const used = new Set();
    const local = club.city || STATE_NAMES[club.state] || countryName(club.country);
    const fictional = {
      internacional: shuffled(SPONSORS_GLOBAL, rng),
      nacional: shuffled(club.country === 'BRA' ? SPONSORS_BRA : SPONSORS, rng),
      regional: shuffled(SPONSORS_LOCAL, rng).map(([word, kind]) => [word + ' ' + local, kind])
    };
    return sponsorScopes(club).map(scope => {
      const licensed = shuffled(licensedFor(state, club, scope).filter(def => !used.has(def.name)), rng)[0];
      if (licensed) { used.add(licensed.name); return { name: licensed.name, scope, sponsorId: licensed.id }; }
      const [name, kind] = fictional[scope].find(([entry]) => !used.has(entry)) || SPONSORS.find(([entry]) => !used.has(entry));
      used.add(name);
      return { name, scope, kind };
    });
  }
  // Revisão comercial: receitas relevantes para reforços, com espaços secundários valorizados.
  // O porte estrutural e a exposição dão valor à marca; inflar salários não cria receita ilimitada.
  const SPONSOR_MASTER_FACTOR = 3.5;
  const LEGACY_SPONSOR_SHARES = { material: .14, manga: .1, costas: .08 };
  function migrateSponsorEconomy(state) {
    if (state.sponsorEdition === 3) return;
    const priorFactor = state.sponsorEdition === 2 ? 1.8 : 1;
    const priorShares = state.sponsorEdition === 2 ? { material: .22, manga: .18, costas: .16 } : LEGACY_SPONSOR_SHARES;
    const round = n => n > 0 ? Math.max(1000, Math.round(n / 1000) * 1000) : 0;
    for (const club of Object.values(state.clubs)) {
      const upgrade = (deal, factor) => {
        if (!deal || deal.until < state.year) return;
        deal.perRound = round(deal.perRound * factor);
        deal.winBonus = round((deal.winBonus || 0) * factor);
      };
      upgrade(club.sponsor, SPONSOR_MASTER_FACTOR / priorFactor);
      for (const [slot, info] of Object.entries(SPONSOR_SLOTS)) {
        upgrade(club.slotSponsors?.[slot], SPONSOR_MASTER_FACTOR * info.share / (priorFactor * priorShares[slot]));
      }
    }
    state.sponsorEdition = 3;
  }
  // Patrocínio master: porte, divisão, exposição e folha dentro de limites sustentáveis.
  function sponsorBase(state, club) {
    const league = state.leagues[club.country + '-' + club.division];
    const tv = league?.tv || leagueTv(state, league || { table: { [club.id]: {} } });
    const typical = typicalPayroll(club);
    const commercialPayroll = clamp(refPayroll(club), typical, typical * 1.25);
    const exposure = clamp(.9 + .06 * audience(state, club), 1, 1.3);
    return Math.round(Math.max(tv * .3, commercialPayroll * (club.division === 1 ? .35 : .38) * exposure) * SPONSOR_MASTER_FACTOR / 1000) * 1000;
  }
  function sponsorOffers(state, club) {
    const base = sponsorBase(state, club);
    const rng = random(state.seed + '|patrocinio|' + state.year + '|' + club.id);
    const brands = sponsorBrands(state, club, rng);
    const talks = club.sponsorTalks?.year === state.year ? club.sponsorTalks : {};
    return [
      { id: 0, ...brands[0], perRound: base * 1.12, winBonus: 0, seasons: 1, note: 'Valor fixo maior, só nesta temporada.' },
      { id: 1, ...brands[1], perRound: base * .8, winBonus: base * 1.1, seasons: 2, note: 'Fixo menor e bônus por vitória, por duas temporadas.' },
      { id: 2, ...brands[2], perRound: base, winBonus: base * .35, seasons: 3, note: 'Equilibrado, por três temporadas.' }
    ].map(offer => {
      const talk = talks[offer.id];
      const raise = talk === 'up20' ? 1.2 : talk === 'up10' ? 1.1 : 1;
      const k = value => Math.round(value / 1000) * 1000;
      return { ...offer, perRound: k(k(offer.perRound) * raise), winBonus: k(k(offer.winBonus) * raise),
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
      if (Number(index) !== 2) throw Error('Essa empresa retirou a proposta.');
      // Todas retiradas: a automática fica com a equilibrada mesmo (antes o erro travava o fim da rodada).
      offer = sponsorOffers(state, club).find(entry => !entry.withdrawn) || offer;
    }
    if (!offer) throw Error('Proposta de patrocínio inválida.');
    club.sponsor = { name: offer.name, scope: offer.scope, ...(offer.kind ? { kind: offer.kind } : {}), ...(offer.sponsorId ? { sponsorId: offer.sponsorId } : {}), perRound: offer.perRound, winBonus: offer.winBonus, until: state.year + offer.seasons - 1 };
    return club.sponsor;
  }
  // Outros espaços da camisa: material esportivo, manga e costas. Cada um tem duas propostas por temporada
  // (fixo maior ou fixo menor + bônus por vitória) e vale uma fração do master.
  const SPONSOR_SLOTS = { material: { label: 'Material esportivo', share: .30 }, manga: { label: 'Manga', share: .25 }, costas: { label: 'Costas', share: .22 } };
  const SPONSORS_KIT = [['Ritmo Sport', 'esporte'], ['Trama Esportes', 'esporte'], ['Ataque Uniformes', 'esporte'], ['Kanguru Sport', 'esporte'], ['Arena Têxtil', 'esporte']];
  const slotActive = (state, club, slot) => club.slotSponsors?.[slot] && club.slotSponsors[slot].until >= state.year ? club.slotSponsors[slot] : null;
  function slotOffers(state, club, slot) {
    const info = SPONSOR_SLOTS[slot];
    if (!info) return [];
    const base = sponsorBase(state, club) * info.share;
    const rng = random(state.seed + '|patrocinio|' + state.year + '|' + club.id + '|' + slot);
    const used = new Set([club.sponsor?.name, ...Object.values(club.slotSponsors || {}).map(entry => entry?.name)].filter(Boolean));
    const scopes = sponsorScopes(club);
    const local = club.city || STATE_NAMES[club.state] || countryName(club.country);
    const pools = {
      internacional: slot === 'material' ? SPONSORS_GLOBAL.filter(([, kind]) => kind === 'esporte') : SPONSORS_GLOBAL.filter(([, kind]) => kind !== 'esporte'),
      nacional: slot === 'material' ? [...SPONSORS_BRA, ...SPONSORS_GLOBAL].filter(([, kind]) => kind === 'esporte').concat(SPONSORS_KIT) : (club.country === 'BRA' ? SPONSORS_BRA : SPONSORS).filter(([, kind]) => kind !== 'esporte'),
      regional: slot === 'material' ? SPONSORS_KIT : SPONSORS_LOCAL.map(([word, kind]) => [word + ' ' + local, kind])
    };
    const k = value => Math.max(1000, Math.round(value / 1000) * 1000);
    return [scopes[0], scopes[1]].map((scope, id) => {
      const licensed = slot === 'material' ? null : shuffled(licensedFor(state, club, scope).filter(def => !used.has(def.name)), rng)[0];
      let brand;
      if (licensed) brand = { name: licensed.name, scope, sponsorId: licensed.id };
      else {
        const [name, kind] = shuffled(pools[scope], rng).find(([entry]) => !used.has(entry)) || SPONSORS_KIT.find(([entry]) => !used.has(entry)) || ['Parceiro ' + local, 'grupo'];
        brand = { name, scope, kind };
      }
      used.add(brand.name);
      return id === 0 ? { id, slot, ...brand, perRound: k(base * 1.08), winBonus: 0, seasons: 1, note: 'Valor fixo maior, só nesta temporada.' }
        : { id, slot, ...brand, perRound: k(base * .85), winBonus: k(base * .7), seasons: 2, note: 'Fixo menor e bônus por vitória, por duas temporadas.' };
    });
  }
  function chooseSlotSponsor(state, clubId, slot, index) {
    const club = state.clubs[clubId];
    if (!SPONSOR_SLOTS[slot]) throw Error('Espaço de patrocínio inválido.');
    if (slotActive(state, club, slot)) throw Error('Esse espaço já tem patrocinador nesta temporada.');
    const offer = slotOffers(state, club, slot)[Number(index)];
    if (!offer) throw Error('Proposta de patrocínio inválida.');
    club.slotSponsors ||= {};
    club.slotSponsors[slot] = { name: offer.name, scope: offer.scope, ...(offer.kind ? { kind: offer.kind } : {}), ...(offer.sponsorId ? { sponsorId: offer.sponsorId } : {}),
      perRound: offer.perRound, winBonus: offer.winBonus, until: state.year + offer.seasons - 1 };
    return club.slotSponsors[slot];
  }
  // Todos os patrocinadores em vigor: master primeiro, depois os outros espaços.
  function sponsorsOf(state, club) {
    const list = club.sponsor && club.sponsor.until >= state.year ? [{ slot: 'master', label: 'Master', ...club.sponsor }] : [];
    for (const [slot, info] of Object.entries(SPONSOR_SLOTS)) { const deal = slotActive(state, club, slot); if (deal) list.push({ slot, label: info.label, ...deal }); }
    return list;
  }
  // Contrato de TV: o clube escolhe o modelo na temporada (o longo prende por três).
  // Cota da liga: igual para todos. Pay-per-view: menos fixo, mais para quem tem torcida/força acima da média da liga.
  // Audiência: a folha do clube comparada à da liga (clube grande tem mais torcida e mais estrelas).
  function audience(state, club) {
    const league = state.leagues[club.country + '-' + club.division];
    const size = entry => Math.max(refPayroll(entry), typicalPayroll(entry));
    const ids = league ? Object.keys(league.table) : [club.id];
    return clamp(size(club) / Math.max(1, median(ids.map(id => size(state.clubs[id])))), .5, 8);
  }
  function tvOffers(state, club) {
    const league = state.leagues[club.country + '-' + club.division];
    const tv = league?.tv || 0;
    const pull = audience(state, club);
    return [
      { id: 'liga', name: 'Cota da liga', perRound: tv, seasons: 1, note: 'Valor igual para todos os clubes da divisão.' },
      { id: 'ppv', name: 'Pay-per-view', perRound: Math.round(tv * (.4 + .7 * pull) / 1000) * 1000, seasons: 1, note: 'Paga pela audiência: rende mais para clube grande, menos para pequeno.' },
      { id: 'longo', name: 'Contrato longo', perRound: Math.round(tv * 1.1 / 1000) * 1000, seasons: 3, note: '10% acima da cota, mas preso por três temporadas.' }
    ];
  }
  function tvIncome(state, club) {
    const deal = club.tvDeal && club.tvDeal.until >= state.year ? club.tvDeal.id : 'liga';
    const tv = state.leagues[club.country + '-' + club.division]?.tv || 0;
    if (deal === 'ppv') return Math.round(tv * (.4 + .7 * audience(state, club)) / 1000) * 1000;
    if (deal === 'longo') return Math.round(tv * 1.1 / 1000) * 1000;
    return tv;
  }
  function financeProjection(state, club) {
    const rounds = state.complete ? 0 : state.lastWeek - state.week + 1;
    const income = tvIncome(state, club) + sponsorsOf(state, club).reduce((sum, deal) => sum + deal.perRound, 0);
    const recurring = wagesOf(club) + (loanWagesOwed(state)[club.id] || 0) + academyCost(club, club.academy || 1) + maintenanceOf(club) + staffCost(club);
    const debt = (club.loans || []).reduce((sum, loan) =>
      sum + Math.min(loan.principal + loan.interest, loan.installment * Math.min(rounds, loan.left)), 0);
    return { rounds, income, recurring, debt, projected: club.budget + rounds * (income - recurring) - debt };
  }
  function chooseTv(state, clubId, id) {
    const club = state.clubs[clubId];
    if (club.tvDeal && club.tvDeal.until >= state.year) throw Error('O contrato de TV já está assinado até ' + club.tvDeal.until + '.');
    const offer = tvOffers(state, club).find(entry => entry.id === id);
    if (!offer) throw Error('Contrato de TV inválido.');
    club.tvDeal = { id: offer.id, year: state.year, until: state.year + offer.seasons - 1 };
    return offer;
  }
  // Empréstimo: o banco libera até 60% do valor do elenco mais 40 rodadas da folha típica.
  // Dá para pegar valores grandes (dezenas de milhões em clube grande) e pagar em até duas temporadas.
  const LOAN_TERMS = { 20: .08, 38: .15, 76: .28 };
  function loanLimit(state, club) {
    const value = club.players.reduce((sum, player) => sum + (player.loan ? 0 : playerPrice(player)), 0);
    const owed = (club.loans || []).reduce((sum, loan) => sum + loan.principal + loan.interest, 0);
    return Math.max(0, Math.floor((value * .6 + typicalPayroll(club) * 40 - owed) / 50000) * 50000);
  }
  function takeLoan(state, clubId, amount, rounds) {
    const club = state.clubs[clubId];
    const value = Math.round(Number(amount) / 10000) * 10000;
    const rate = LOAN_TERMS[rounds];
    if (rate === undefined) throw Error('Prazo de empréstimo inválido.');
    if (!(value >= LOAN_MIN)) throw Error('O empréstimo mínimo é de ' + money(LOAN_MIN) + '.');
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
    return Math.max(1000 * MONEY, Math.round(baseWage(player.skill) * factor / 100) * 100);
  }
  // Salário por rodada: dobra a cada 7 pontos de força (62 ≈ 25 mil, 76 ≈ 100 mil, 90 ≈ 400 mil; ×4 por mês).
  function baseWage(skill) { return 10000 * MONEY * WAGE_SCALE * 2 ** ((skill - 62) / 7); }
  // Folha de referência do nível do clube: base do patrocínio, do caixa inicial e dos limites. Fica na escala de antes
  // dos salários caírem pela metade, para as receitas continuarem do mesmo tamanho.
  function typicalPayroll(club) { return baseWage((club.strength || 60) - 3) / WAGE_SCALE * 25; }
  function renewContract(state, clubId, playerId, years, offer) {
    const club = state.clubs[clubId];
    const player = club?.players.find(entry => entry.id === playerId);
    const span = Number(years);
    if (!player) throw Error('Jogador não encontrado.');
    if (![1, 2, 3, 4].includes(span)) throw Error('Escolha de 1 a 4 temporadas.');
    if (player.loan || player.precontract) throw Error('Contrato comprometido com outro clube.');
    if (player.contract > 2) throw Error('O contrato ainda é longo; renove quando faltarem duas temporadas ou menos.');
    if (state.complete) throw Error('A temporada já terminou.');
    const demand = Math.max(Math.round(player.salary * .9 / 100) * 100, Math.round(salaryDemand(player) * (span >= 3 ? 1.05 : 1) / 100) * 100);
    if (!offer) { player.salary = demand; player.contract = span + 1; return player; }
    const terms = { ...offer, years: span };
    assertTerms(terms);
    if (terms.salary < demand || (terms.bonus || 0) > Math.max(0, club.budget)) throw Error('Salário recusado ou saldo insuficiente para as luvas.');
    checkBudgets(state, club, terms.bonus || 0, terms.salary, player.salary);
    if (terms.bonus) cash(club, state.week, 'Luvas · ' + player.name, -terms.bonus, 'salarios');
    spendBudget(state, club, terms.bonus || 0);
    setPlayerTerms(player, terms);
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
      if (club.guest) continue;
      const league = state.leagues[club.country + '-' + club.division];
      if (!club.sponsor || club.sponsor.until < state.year) {
        const pick = chooseSponsor(state, club.id, 2);
        if (humans.has(club.id)) state.news.unshift({ week: state.week, text: club.name + ' assinou com ' + pick.name + ' (patrocínio automático).' });
      }
      if (league?.tv && !humans.has(club.id) && !(club.tvDeal && club.tvDeal.until >= state.year)) {
        const best = tvOffers(state, club).reduce((a, b) => b.perRound > a.perRound ? b : a);
        club.tvDeal = { id: best.id, year: state.year, until: state.year + best.seasons - 1 };
      }
      if (league?.tv) cash(club, state.week, club.tvDeal && club.tvDeal.until >= state.year && club.tvDeal.id !== 'liga' ? 'TV · ' + (club.tvDeal.id === 'ppv' ? 'pay-per-view' : 'contrato longo') : 'Cota de TV', tvIncome(state, club), 'tv');
      for (const slot of Object.keys(SPONSOR_SLOTS)) {
        if (slotActive(state, club, slot)) continue;
        const pick = chooseSlotSponsor(state, club.id, slot, 0);
        if (humans.has(club.id)) state.news.unshift({ week: state.week, text: club.name + ' assinou com ' + pick.name + ' (' + SPONSOR_SLOTS[slot].label.toLowerCase() + ', automático).' });
      }
      for (const deal of sponsorsOf(state, club)) {
        cash(club, state.week, 'Patrocínio · ' + deal.name, deal.perRound, 'patrocinio');
        if (wins[club.id] && deal.winBonus) cash(club, state.week, 'Bônus de vitória · ' + deal.name, deal.winBonus * wins[club.id], 'patrocinio');
      }
      cash(club, state.week, 'Folha salarial', -wagesOf(club), 'salarios');
      if (owed[club.id]) cash(club, state.week, 'Salários de jogadores emprestados', -owed[club.id], 'salarios');
      cash(club, state.week, 'Categorias de base', -academyCost(club, club.academy || 1), 'base');
      const staff = staffCost(club);
      if (staff) cash(club, state.week, 'Comissão técnica', -staff, 'staff');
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
        const done = club.works;
        if (done.kind === 'arch') {
          ensureArena(club).architecture = done.architecture;
          if (humans.has(club.id)) state.news.unshift({ week: state.week, text: 'Reforma concluída: o ' + (club.stadium || 'estádio') + ' ganhou uma nova arquitetura.' });
        } else if (done.kind === 'style') {
          ensureArena(club).style = done.style; delete club.arena.architecture; // a arquitetura antiga era do outro estilo
          if (humans.has(club.id)) state.news.unshift({ week: state.week, text: 'Reforma concluída: o ' + (club.stadium || 'estádio') + ' agora é ' + ARENA_STYLES[done.style].article + '.' });
        } else {
          club.capacity = capacityOf(club) + done.seats;
          if (humans.has(club.id)) state.news.unshift({ week: state.week, text: 'Obra concluída: o estádio do ' + club.name + ' agora tem ' + club.capacity.toLocaleString('pt-BR') + ' lugares.' });
        }
        delete club.works;
      }
      if (club.upgrade && --club.upgrade.left <= 0) {
        const done = club.upgrade, def = ARENA_UPGRADES[done.key];
        ensureArena(club)[done.key] = done.level;
        if (humans.has(club.id) && def) state.news.unshift({ week: state.week, text: 'Melhoria entregue no ' + (club.stadium || 'estádio') + ': ' + def.name.toLowerCase() + ' · ' + def.levels[done.level] + '.' });
        delete club.upgrade;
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
      if (humans.has(club.id) || club.guest) continue;
      const log = club.occupancy || [];
      const base = ticketBase(club), price = ticketPrice(club);
      if (log.length >= 3) {
        const avg = log.reduce((sum, value) => sum + value, 0) / log.length;
        if (avg > .93 && price < base * 2) club.ticket = Math.min(Math.round(base * 2), Math.max(price + 1, Math.round(price * 1.1)));
        else if (avg < .45 && price > base * .7) club.ticket = Math.max(Math.round(base * .7), Math.min(price - 1, Math.round(price * .9)));
        if (club.ticket !== price) club.occupancy = [];
        const option = !club.works && avg > .9 && worksOptions(club).find(entry => entry.seats === 5000);
        if (option && club.budget > option.cost * 4) {
          ensureArena(club);
          cash(club, state.week, 'Obra · ampliação de ' + option.seats.toLocaleString('pt-BR') + ' lugares', -option.cost, 'estadio');
          club.works = { kind: 'expand', seats: option.seats, left: option.rounds, total: option.rounds };
        }
        // Estádio cheio que bateu no limite do estilo: reforma para o próximo (só clube com folga grande no caixa).
        const style = arenaOf(club).style;
        if (!club.works && avg > .92 && capacityOf(club) + 2000 > ARENA_STYLES[style].max) {
          const next = arenaOptions(club).styles.find(item => item.allowed && !item.current && ARENA_STYLES[item.id].max > ARENA_STYLES[style].max);
          if (next && club.budget > next.cost * 5) {
            ensureArena(club);
            cash(club, state.week, 'Reforma · ' + next.name.toLowerCase(), -next.cost, 'estadio');
            club.works = { kind: 'style', style: next.id, seats: 0, left: next.rounds, total: next.rounds };
          }
        }
      }
      // Melhorias da CPU: clube com caixa muito folgado investe aos poucos (sorteio fixo pela semente, nada aleatório).
      if (!club.upgrade && hash(state.seed + '|arena|' + state.year + '|' + state.week + '|' + club.id) % 12 === 0) {
        const pick = arenaOptions(club).upgrades.filter(item => item.next && ['roof', 'access', 'seats', 'lights', 'screen'].includes(item.key)).sort((a, b) => a.next.cost - b.next.cost)[0];
        if (pick && club.budget > pick.next.cost * 6 + wagesOf(club) * 6) {
          ensureArena(club);
          cash(club, state.week, 'Obra · ' + pick.name.toLowerCase() + ': ' + pick.levels[pick.next.level].toLowerCase(), -pick.next.cost, 'estadio');
          club.upgrade = { key: pick.key, level: pick.next.level, left: pick.next.rounds, total: pick.next.rounds };
        }
      }
      const wages = wagesOf(club);
      if (club.budget < -wages * 2 && !(club.loans || []).length) {
        const amount = Math.min(loanLimit(state, club), Math.ceil(wages * 8 / 10000) * 10000);
        if (amount >= LOAN_MIN) takeLoan(state, club.id, amount, 38);
      } else for (const loan of [...(club.loans || [])]) {
        if (club.budget > loanPayoff(loan) * 3 + wages * 4) repayLoan(state, club.id, loan.id);
      }
    }
  }
  // A premiação da liga usa as datas da própria competição. Fases de copa,
  // datas de seleções e ligas mais longas em outros países não ampliam a verba.
  // A parcela comum concentra a distribuição sem retirar seu componente esportivo.
  function payLeaguePrizes(state) {
    for (const league of Object.values(state.leagues)) {
      const rows = sortTable(league.table, state.clubs, league.rulesEdition);
      const dates = state.financeEdition ? fixtureIndex(state.fixtures).competition.get(league.id)?.size || 0 : state.lastWeek;
      rows.forEach((row, index) => {
        const rank = rows.length > 1 ? 1 - index / (rows.length - 1) : 1;
        const share = dates * (state.financeEdition ? .24 + .12 * rank : rows.length > 1 ? .5 - .4 * index / (rows.length - 1) : .5);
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
  // Assistente nas substituições: ligado por padrão, desligável de vez nas Opções. Desligado, cada partida
  // ao vivo do treinador começa com as trocas na mão dele (decisão no tick 0, registrada para a retomada).
  function assistantSubsOn(coach) { return coach?.assistantSubs !== false; }
  function setAssistantSubs(state, coachIndex, on) {
    const coach = state.coaches[coachIndex];
    if (!coach) throw Error('Treinador não encontrado.');
    coach.assistantSubs = Boolean(on);
    return coach.assistantSubs;
  }
  function assistantOff(state, round) {
    const decisions = [];
    round.entries.forEach((entry, index) => {
      if (!entry.match || entry.match.tick !== 0) return;
      for (const side of ['home', 'away']) {
        const coach = coachOfTeam(state, entry.fixture[side]);
        if (!coach || assistantSubsOn(coach) || !entry.match.teams[side].ai) continue;
        const change = { assistant: false };
        liveDecide(entry.match, side, change);
        decisions.push({ entry: index, side, change, tick: 0 });
      }
    });
    return decisions;
  }
  // Fim de contrato na virada da temporada: a IA renova; o clube de treinador renova sozinho com a renovação
  // automática ligada e, com ela desligada, perde quem não renovou.
  function expireContracts(state) {
    const humans = new Set(state.coaches.map(coach => coach.clubId));
    const automatic = new Set(state.coaches.filter(autoRenewOn).map(coach => coach.clubId));
    for (const club of Object.values(state.clubs)) {
      const surplus = !club.guest && !humans.has(club.id) ? cpuContractSurplus(state, club) : new Set();
      for (const player of [...club.players]) {
        player.contract = (player.contract || 1) - 1;
        if (player.contract > 0) continue;
        const coverage = club.players.length > 18 && club.players.filter(entry => entry.position === player.position).length > (player.position === 'GOL' ? 2 : 4);
        const affordable = club.budget >= 0 || salaryDemand(player) <= player.salary;
        if ((!humans.has(club.id) && affordable && !surplus.has(player.id)) || (automatic.has(club.id) && contractMood(player) !== 'Insatisfeito com os minutos') || !coverage) {
          player.salary = salaryDemand(player);
          player.contract = 1 + hash(player.id + '|' + state.year) % 3;
          if (automatic.has(club.id)) state.news.unshift({ week: 1, text: player.name + ' renovou automaticamente até ' + (state.year + player.contract) + '.' });
          else if (humans.has(club.id)) state.news.unshift({ week: 1, text: player.name + ' renovou por falta de reposição no elenco.' });
          continue;
        }
        addFreeAgent(state, club, player);
        ledger(state, { week: state.lastWeek, name: player.name, from: club.id, to: '', price: 0, free: true }, player);
        state.news.unshift({ week: 1, text: player.name + ' saiu do ' + club.name + ' ao fim do contrato.' });
      }
    }
    state.news = state.news.slice(0, 12);
  }
  function shootoutOf(entry, seed) {
    if (entry.match && fastCore(entry.revision)) return M.shootoutFromPlayers(entry.match.shootoutTeam('home'), entry.match.shootoutTeam('away'), seed);
    const team = side => {
      const setup = entry.setups?.[side];
      const eligible = entry.match ? entry.match.onPitch(side).filter(player => !player.injured && !player.sentOff).map(({ id, condition }) => {
        const player = setup.players.find(p => p.id === id);
        return { ...player, condition };
      }) : entry.eligible[side];
      const goalkeeper = entry.match?.teams[side].gkId;
      const keeper = eligible.find(p => p.id === goalkeeper) || eligible.find(p => p.position === 'GOL') || eligible[0];
      return { takers: eligible, keeper };
    };
    return M.shootoutFromPlayers(team('home'), team('away'), seed);
  }
  // Prévia da disputa de pênaltis para a tela da partida (realismo H): mesma regra e mesma semente que a súmula usa
  // em settleFixture, então as cobranças mostradas são exatamente as que ficam no resultado. Não muda nada no estado.
  function shootoutPreview(entry) {
    if (!entry?.match?.finished || entry.forfeit || !entry.fixture) return null;
    const fixture = entry.fixture;
    if (!(fixture.decider ?? Boolean(fixture.cup)) || fixture.aggregateTie === 'higherSeed') return null;
    const r = entry.match.result();
    if (r.homeGoals + (fixture.agg?.[0] || 0) !== r.awayGoals + (fixture.agg?.[1] || 0)) return null;
    const shootout = (entry.setups || entry.eligible) && shootoutOf(entry, r.seed);
    if (!shootout?.kicks?.length) return null;
    return { home: shootout.home, away: shootout.away, winner: shootout.winner, kicks: shootout.kicks.map(k => ({ side: k.side, player: k.player, scored: k.scored })) };
  }
  function settleFixture(state, entry) {
    const { fixture } = entry;
    const home = teamOf(state, fixture.home), away = teamOf(state, fixture.away);
    const full = Boolean(entry.match && !fastCore(entry.revision));
    const played = entry.match ? convertMatchResult(state, fixture, home, away,
      entry.match.finished ? entry.match.result() : entry.match.runToEnd(), full ? 'completo' : 'rapido') : entry.quick;
    played.events.sort((a, b) => a.minute - b.minute);
    if (!entry.forfeit) {
      applyAftermath(played, home, away, entry, full);
      if (fastCore(entry.revision) && entry.match) {
        learnTactic(state, home, entry.match.teams.home.tactic);
        learnTactic(state, away, entry.match.teams.away.tactic);
      }
    } else {
      for (const club of [home, away]) for (const player of club.players) serveBan(player, cupKey(fixture));
    }
    // Jogo único ou volta: o regulamento define o desempate do agregado.
    const decider = fixture.decider ?? Boolean(fixture.cup);
    let penaltyWinner = null, penalties = null, advance = null;
    if (decider) {
      if (entry.forfeit && entry.forfeit !== 'both') advance = entry.forfeit === 'home' ? away.id : home.id;
      const total = [played.hg + (fixture.agg?.[0] || 0), played.ag + (fixture.agg?.[1] || 0)];
      if (!advance && total[0] === total[1]) {
        if (fixture.aggregateTie === 'higherSeed') advance = home.id; // O cabeça de chave manda a volta.
        else {
          const shootout = ((entry.setups || entry.eligible) && shootoutOf(entry, played.seed)) ||
            M.penaltyShootout(entry.ratings.home, entry.ratings.away, played.seed);
          penaltyWinner = shootout.winner === 'home' ? home.id : away.id;
          penalties = [shootout.home, shootout.away];
          advance = penaltyWinner;
        }
      } else if (!advance) advance = total[0] > total[1] ? home.id : away.id;
    }
    const { injured, sentOff, booked, ...stored } = played;
    if (entry.tactical) {
      stored.tactical = entry.match ? {
        home: observedPlan({ tactic: { ...entry.match.teams.home.tactic, instructions: entry.match.teams.home.instructions } }),
        away: observedPlan({ tactic: { ...entry.match.teams.away.tactic, instructions: entry.match.teams.away.instructions } })
      } : entry.tactical;
      stored.simulation = entry.revision;
    }
    const result = { ...fixture, ...stored, crowd: entry.crowd, stadium: home.stadium, winner: played.hg > played.ag ? home.id : played.hg < played.ag ? away.id : penaltyWinner, penaltyWinner, penalties, advance, ...(entry.forfeit ? { forfeit: entry.forfeit } : {}) };
    if (state.management && result.engine === 'rapido' && result.players) {
      const lines = [];
      for (const [id, row] of Object.entries(result.players)) lines.push(id, row.min, row.cond, row.g, row.a, row.rating);
      delete result.players;
      result.playerLines = lines;
      exposeResultPlayers(result);
    }
    return result;
  }
  // Consequências da partida no elenco: gols, assistências, notas, energia, cartões, suspensões e lesões.
  function serveBan(player, key) {
    if (key) { if (player.cupBans?.[key] > 0) player.cupBans[key]--; }
    else if (player.ban > 0) player.ban--;
  }
  function applyAftermath(played, home, away, entry, full) {
    const key = cupKey(entry.fixture);
    const current = territorial(entry.revision);
    const wearFactor = entry.relaxedFitness ? .70 : 1;
    const yellowLimit = current && entry.fixture.discipline !== 'BRA-2' ? 5 : 3;
    for (const [side, club] of [['home', home], ['away', away]]) {
      const lineup = entry.lineups[side];
      const byId = new Map(club.players.map(player => [player.id, player]));
      const setup = entry.setups?.[side] || entry.match?.teams[side].setup;
      const conditions = entry.kickoff?.[side] || (setup && new Map(setup.players.map(p => [p.id, p.condition])));
      const shape = setup?.tactic.formation || entry.tactical?.[side].formation;
      if (entry.tactical) club.cohesion = clamp((club.cohesion || 0) + .9, 0, 48);
      for (const player of club.players) if (!lineup.includes(player)) serveBan(player, key);
      for (const player of club.players) if (player.playingPromise && !played.players?.[player.id] && available(player, entry.fixture)) player.playingPromise.matches++;
      for (const event of played.events) {
        if (event.team !== club.id || (event.type && event.type !== 'goal')) continue;
        const scorer = event.pid && byId.get(event.pid);
        if (scorer) scorer.goals++;
      }
      const rng = random(played.seed + '|departamento-medico|' + club.id);
      const benefits = staffBenefits(club);
      if (!full && !played.players) {
        for (const player of lineup) { player.fitness = Math.max(48, player.fitness - Math.round((club.tactic.intensity === 'Alta' ? 24 : club.tactic.intensity === 'Baixa' ? 14 : 19) * (entry.relaxedFitness ? .30 : 1))); player.apps++; }
      } else for (const player of club.players) {
        const line = played.players[player.id];
        if (!line) continue;
        player.apps++;
        if (player.appearanceBonus && !club.nation && !club.guest) cash(club, entry.fixture.week, 'Bônus por jogo · ' + player.name, -player.appearanceBonus, 'salarios');
        player.seasonMinutes = (player.seasonMinutes || 0) + line.min;
        if (player.playingPromise) { player.playingPromise.matches++; player.playingPromise.minutes += line.min; }
        player.assists += line.a;
        player.ratingSum += line.rating;
        const conditionAtKickoff = conditions?.get(player.id) ?? player.fitness;
        player.fitness = clamp(player.fitness - Math.round(Math.max(0, conditionAtKickoff - line.cond) * benefits.wear * wearFactor), 30, 100);
        if (entry.tactical) {
          player.careerApps = (player.careerApps || 0) + 1;
          player.matchLoad = Math.min(100, (player.matchLoad || 0) + Math.round(line.min * .34));
          player.confidence = clamp((player.confidence || 0) * .84 + (line.rating - 6.3) * 1.6, -12, 12);
          const mastery = (player.matchFit?.[shape] || 0) + line.min / 95;
          (player.matchFit ||= {})[shape] = Math.min(14, Math.round(mastery * 10) / 10);
        }
      }
      // Suspensões por competição. O regulamento acompanha a revisão salva da rodada.
      const suspend = player => {
        if (key) { player.cupBans = { ...(player.cupBans || {}), [key]: Math.max(1, player.cupBans?.[key] || 0) }; } else player.ban = Math.max(1, player.ban);
      };
      for (const id of played.booked || []) if (byId.has(id)) {
        const player = byId.get(id);
        if (key) {
          player.cupYellows = { ...(player.cupYellows || {}), [key]: (player.cupYellows?.[key] || 0) + 1 };
          if (player.cupYellows[key] >= yellowLimit) { player.cupYellows[key] = 0; suspend(player); }
        } else if (++player.yellows >= yellowLimit) { player.yellows = 0; suspend(player); }
      }
      for (const id of played.sentOff || []) if (byId.has(id)) suspend(byId.get(id));
      for (const id of played.injured || []) if (byId.has(id)) {
        const player = byId.get(id);
        if (current) {
          // A pancada encerra a participação no jogo. Só casos mais graves viram desfalque.
          // Calibrado para uma comissão mediana repetir os desfalques de antes do CT: sem comissão há mais, com uma ótima há menos.
          if (rng() >= .52 * benefits.risk) continue;
          const roll = rng();
          registerInjury(club, player, player.fitness < 60 && roll < .25 || roll > .93 ? 3 : roll < .6 ? 1 : 2, played.seed);
          continue;
        }
        // Mesma faixa do BRASFC (7–18 dias, até 30 se esgotado), em rodadas semanais.
        player.injuryCount = (player.injuryCount || 0) + 1;
        const severity = entry.tactical ? Math.round((player.matchLoad || 0) / 11 + Math.max(0, player.age - 30) * .7) : 0;
        const days = 7 + Math.floor(rng() * ((player.fitness < 60 ? 30 : 18) + severity - 7 + 1));
        player.injury = Math.max(player.injury, Math.ceil(days / 7));
      }
    }
  }
  function updateTable(state, result) {
    const { table, rulesEdition } = state.leagues[result.comp];
    const home = table[result.home], away = table[result.away];
    if (rulesEdition === BRA_SERIE_B) {
      const difference = result.hg - result.ag;
      home.headToHead[away.id] = (home.headToHead[away.id] || 0) + difference;
      away.headToHead[home.id] = (away.headToHead[home.id] || 0) - difference;
      for (const [row, side] of [[home, 'home'], [away, 'away']]) {
        row.reds = (row.reds || 0) + (result.stats?.[side]?.reds || 0);
        row.yellows = (row.yellows || 0) + (result.stats?.[side]?.yellows || 0);
      }
    }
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
  /* ---------- competições: confederações, copas continentais, estaduais, regionais, playoffs e seleções ---------- */
  // Confederação de cada país (trigrama da FIFA); quem não está na lista é tratado como europeu.
  const CONFED = {};
  for (const [conf, codes] of Object.entries({
    CONMEBOL: 'ARG BOL BRA CHI COL ECU PAR PER URU VEN',
    CONCACAF: 'USA MEX CAN CRC HON PAN JAM SLV GUA HAI TRI CUB DOM BLZ NCA SUR GUY PUR CUW ARU BER ATG BAH BRB CAY DMA GRN LCA MSR SKN VIN TCA VGB VIR AIA GLP MTQ GUF SMA SMN BOE',
    CAF: 'ALG ANG BEN BOT BFA BDI CMR CPV CTA CHA COM CGO COD DJI EGY EQG ERI SWZ ETH GAB GAM GHA GUI GNB CIV KEN LES LBR LBY MAD MWI MLI MTN MRI MAR MOZ NAM NIG NGA RWA STP SEN SEY SLE SOM RSA SSD SDN TAN TOG TUN UGA ZAM ZIM REU ZAN',
    AFC: 'AFG AUS BHR BAN BHU BRU CAM CHN TPE GUM HKG IND IDN IRN IRQ JPN JOR KOR PRK KUW KGZ LAO LBN MAC MAS MDV MNG MYA NEP OMA PAK PLE PHI QAT KSA SIN SRI SYR TJK THA TLS TKM UAE UZB VIE YEM NMI',
    OFC: 'NZL FIJ PNG SOL TAH VAN NCL SAM ASA COK TGA'
  })) for (const code of codes.split(' ')) CONFED[code] = conf;
  const confOf = code => CONFED[code] || 'UEFA';
  // Copas continentais por confederação: a principal (com fase preliminar) e a segunda, com as vagas por país
  // pela força do país na confederação (1º, 2º, 3º...; os demais repetem a última posição da lista).
  const CONTINENTAL = {
    CONMEBOL: { main: 'LIB', mainName: 'Copa Libertadores', pre: 'PRE', preName: 'Pré-Libertadores', second: 'SUL', secondName: 'Copa Sul-Americana', seats: [7, 6, 4], seats2: [6, 6, 4] },
    UEFA: { main: 'UCL', mainName: 'Liga dos Campeões', pre: 'UCQ', preName: 'Eliminatórias da Liga dos Campeões', second: 'UEL', secondName: 'Liga Europa',
      seats: [4, 4, 4, 4, 3, 3, 2, 2, 2, 2, 2, 2, 1], seats2: [3, 3, 3, 3, 2, 2, 2, 2, 1] },
    CONCACAF: { main: 'CCC', mainName: 'Copa dos Campeões da Concacaf', seats: [4, 4, 3, 2, 2, 1] },
    CAF: { main: 'CAF', mainName: 'Liga dos Campeões da África', seats: [4, 3, 3, 2, 2, 2, 1] },
    AFC: { main: 'ACL', mainName: 'Liga dos Campeões da Ásia', seats: [4, 4, 3, 3, 2, 2, 2, 1] },
    OFC: { main: 'OCL', mainName: 'Liga dos Campeões da Oceania', seats: [2, 2, 1] }
  };
  const CONTINENTAL_IDS = new Set(['REC', ...Object.values(CONTINENTAL).flatMap(conf => [conf.main, conf.pre, conf.second].filter(Boolean))]);
  const STATE_NAMES = { AC: 'Acreano', AL: 'Alagoano', AM: 'Amazonense', AP: 'Amapaense', BA: 'Baiano', CE: 'Cearense', DF: 'Brasiliense', ES: 'Capixaba',
    GO: 'Goiano', MA: 'Maranhense', MG: 'Mineiro', MS: 'Sul-Mato-Grossense', MT: 'Mato-Grossense', PA: 'Paraense', PB: 'Paraibano', PE: 'Pernambucano',
    PI: 'Piauiense', PR: 'Paranaense', RJ: 'Carioca', RN: 'Potiguar', RO: 'Rondoniense', RR: 'Roraimense', RS: 'Gaúcho', SC: 'Catarinense', SE: 'Sergipano',
    SP: 'Paulista', TO: 'Tocantinense' };
  // Regionais do Brasil (cada estado está em um só, então todos cabem nas mesmas datas). O jogador escolhe quais disputar.
  const REGIONAIS = {
    'copa-do-nordeste': { name: 'Copa do Nordeste', states: ['AL', 'BA', 'CE', 'MA', 'PB', 'PE', 'PI', 'RN', 'SE'] },
    'copa-verde': { name: 'Copa Verde', states: ['AC', 'AM', 'AP', 'PA', 'RO', 'RR', 'TO', 'MT', 'MS', 'DF', 'ES'] },
    'sul-minas': { name: 'Copa Sul-Minas', states: ['RS', 'SC', 'PR', 'MG'] },
    'rio-sao-paulo': { name: 'Torneio Rio-São Paulo', states: ['RJ', 'SP'] }
  };
  // Prêmio por fase vencida e pelo título (multiplicadores da cota de TV da 1ª divisão do país do clube).
  const PRIZES = { nacional: [.5, 6], continental: [1, 8], pre: [.4, 1], segunda: [.6, 4], mundial: [2, 15], estadual: [.2, 1.5], regional: [.3, 2], playoff: [.3, 3], selecoes: [0, 0] };
  const pow2Floor = n => n < 1 ? 0 : 2 ** Math.floor(Math.log2(n));
  const isPow2 = n => n >= 1 && (n & (n - 1)) === 0;
  function shuffled(list, rng) {
    const copy = [...list];
    for (let i = copy.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [copy[i], copy[j]] = [copy[j], copy[i]]; }
    return copy;
  }
  // Clubes e seleções pelo mesmo id: 'sel:BRA' é a seleção brasileira (elenco = jogadores convocados dos clubes).
  const nationCache = new WeakMap();
  const nationBindings = new WeakMap();
  function playerIndex(state) {
    const stamp = state.year * 1000 + state.week;
    const cached = nationCache.get(state);
    if (cached?.stamp === stamp) return cached;
    const index = { stamp, token: {}, players: new Map(), owner: new Map() };
    for (const club of Object.values(state.clubs)) for (const player of club.players) {
      index.players.set(player.id, player);
      index.owner.set(player.id, club.id);
    }
    nationCache.set(state, index);
    return index;
  }
  function teamOf(state, id) {
    if (typeof id !== 'string') return null;
    if (!id.startsWith('sel:')) return state.clubs[id] || null;
    const nation = state.nations?.[id.slice(4)];
    if (!nation) return null;
    const index = playerIndex(state), key = nation.callup.join(',');
    const cached = nationBindings.get(nation);
    if (cached?.token !== index.token || cached.key !== key) {
      const players = nation.callup.map(playerId => index.players.get(playerId)).filter(Boolean);
      Object.defineProperty(nation, 'players', { value: players, enumerable: false, writable: true, configurable: true });
      nationBindings.set(nation, { token: index.token, key });
    }
    return nation;
  }
  function playerClub(state, playerId) {
    return state.clubs[playerIndex(state).owner.get(playerId)] || null;
  }
  function teamMap(state) {
    if (!state.nations || !Object.keys(state.nations).length) return state.clubs;
    const map = Object.create(state.clubs);
    for (const code of Object.keys(state.nations)) map['sel:' + code] = state.nations[code];
    return map;
  }
  function newCup(id, name, kind, extra = {}) { return { id, name, kind, phases: [], champion: null, waiting: {}, ...extra }; }
  function koPhase(legs, extra = {}) { return { kind: 'ko', legs, dates: [], ties: null, ...extra }; }
  function groupPhase(G, size, double, advance, extra = {}) {
    const rounds = (size % 2 ? size : size - 1) * (double ? 2 : 1);
    return { kind: 'groups', G, double, advance, rounds, dates: [], groups: null, ...extra };
  }
  function phaseNeed(phase) { return phase.kind === 'groups' ? phase.rounds : phase.legs; }
  function cupNeed(cup) { return cup.phases.reduce((sum, phase) => sum + phaseNeed(phase), 0); }
  // Mata-mata puro: ida e volta em todas as fases, menos na final (jogo único, campo neutro se pedido).
  function knockoutPhases(teams, legsOf, finalNeutral = false) {
    const rounds = Math.max(1, Math.ceil(Math.log2(Math.max(2, teams))));
    return Array.from({ length: rounds }, (_, i) => koPhase(legsOf(i, rounds), { name: cupStageName(2 ** (rounds - i)), ...(i === rounds - 1 && finalNeutral ? { neutral: true } : {}) }));
  }
  // Força de cada país (média dos quatro melhores da 1ª divisão do catálogo) e a posição dele na confederação.
  function countryRanks(state) {
    const byConf = {};
    for (const [code, value] of Object.entries(state.coef || {})) (byConf[confOf(code)] ||= []).push([code, value]);
    const ranks = {};
    for (const list of Object.values(byConf)) list.sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).forEach(([code], i) => { ranks[code] = i; });
    return ranks;
  }
  function seatsOf(state, code, ranks = countryRanks(state)) {
    const conf = CONTINENTAL[confOf(code)];
    const size = state.size1?.[code] || 8;
    const at = (list, cap) => list ? Math.min(list[Math.min(ranks[code] ?? 99, list.length - 1)], Math.max(1, Math.round(size * cap))) : 0;
    return { main: at(conf.seats, .35), second: at(conf.seats2, .3) };
  }
  // Ordem de classificação de um país para as copas continentais: campeão, campeão da copa nacional e a tabela.
  function qualificationOrders(state) {
    const orders = {};
    for (const code of state.countries) {
      const league = state.leagues[code + '-1'];
      if (!league) continue;
      const rows = sortTable(league.table, state.clubs, league.rulesEdition).map(row => row.id);
      orders[code] = [...new Set([league.champion || rows[0], state.cups[code]?.champion, ...rows].filter(id => state.clubs[id]))];
    }
    return orders;
  }
  function orderOf(state, code, rng) {
    const known = state.orders?.[code]?.filter(id => state.clubs[id]);
    if (known?.length) return known;
    const clubs = Object.values(state.clubs).filter(club => club.country === code);
    const guests = clubs.some(club => club.guest);
    // Convidados (países fora da carreira) não têm liga: a campanha deles é sorteada pela força.
    return clubs.filter(club => guests || club.division === 1).map(club => [club.id, club.strength + (guests ? rng() * 8 : 0)])
      .sort((a, b) => b[1] - a[1]).map(item => item[0]);
  }
  function continentalCups(state) {
    const ranks = countryRanks(state);
    const rng = random(state.seed + '|continental|' + state.year);
    const codes = [...new Set(Object.values(state.clubs).map(club => club.country))].sort((a, b) => (ranks[a] ?? 99) - (ranks[b] ?? 99) || a.localeCompare(b));
    const built = [];
    for (const [confName, conf] of Object.entries(CONTINENTAL)) {
      const members = codes.filter(code => confOf(code) === confName);
      if (!members.length) continue;
      let direct = [], pre = [], second = [];
      for (const code of members) {
        const order = orderOf(state, code, rng), seats = seatsOf(state, code, ranks);
        const main = order.slice(0, seats.main);
        const preSeats = conf.pre && main.length >= 3 ? (main.length >= 6 ? 2 : 1) : 0;
        direct.push(...main.slice(0, main.length - preSeats));
        pre.push(...main.slice(main.length - preSeats));
        second.push(...order.slice(seats.main, seats.main + seats.second));
      }
      // Campeões da edição anterior garantem vaga direta na principal.
      for (const holder of [state.holders?.[conf.main], conf.second && state.holders?.[conf.second]]) {
        if (!holder || !state.clubs[holder] || direct.includes(holder) || confOf(state.clubs[holder].country) !== confName) continue;
        pre = pre.filter(id => id !== holder);
        second = second.filter(id => id !== holder);
        direct.unshift(holder);
      }
      const total = direct.length + pre.length;
      if (total < 2) continue;
      let mainCup, preCup = null, w = 0;
      if (total < 8) {
        const teams = [...direct, ...pre];
        mainCup = newCup(conf.main, conf.mainName, 'continental', { entrants: teams, conf: confName, draw: true });
        mainCup.phases = knockoutPhases(teams.length, (i, n) => i === n - 1 ? 1 : 2, true);
      } else {
        const target = [32, 16, 8].find(size => size <= total);
        while (direct.length > target) pre.unshift(direct.pop());
        w = target - direct.length;
        while (w > 0 && (!isPow2(w) || 2 * w > pre.length) && pre.length) { direct.push(pre.shift()); w--; }
        if (!pre.length) w = 0;
        if (!w) { second = [...pre, ...second]; pre = []; }
        const G = target / 4;
        mainCup = newCup(conf.main, conf.mainName, 'continental', { entrants: direct, conf: confName });
        mainCup.phases = [groupPhase(G, 4, true, 2), ...knockoutPhases(2 * G, (i, n) => i === n - 1 ? 1 : 2, true)];
        if (w) {
          const size = 2 ** Math.ceil(Math.log2(pre.length));
          preCup = newCup(conf.pre, conf.preName, 'pre', { entrants: pre, conf: confName, feeds: conf.main });
          preCup.phases = Array.from({ length: Math.log2(size / w) }, (_, i) => koPhase(2, { name: (i + 1) + 'ª fase' }));
          mainCup.waiting[0] = [];
        }
      }
      built.push({ cup: mainCup });
      if (preCup) built.push({ cup: preCup, pre: true });
      if (!conf.second) continue;
      const fed = preCup && mainCup.phases[0].kind === 'groups' ? w : 0;
      const total2 = second.length + fed;
      if (total2 < 2) continue;
      let secondCup;
      if (total2 < 8) {
        secondCup = newCup(conf.second, conf.secondName, 'segunda', { entrants: second, conf: confName, draw: true });
        secondCup.phases = knockoutPhases(second.length, (i, n) => i === n - 1 ? 1 : 2, true);
        if (preCup) delete preCup.feeds;
      } else {
        const target2 = [32, 16, 8].find(size => size <= total2);
        second = second.slice(0, target2 - fed);
        const G2 = target2 / 4;
        const playoff = mainCup.phases[0].kind === 'groups' && mainCup.phases[0].G === G2;
        secondCup = newCup(conf.second, conf.secondName, 'segunda', { entrants: second, conf: confName });
        secondCup.phases = [groupPhase(G2, 4, true, 2)];
        if (playoff) {
          secondCup.phases.push(koPhase(2, { entry: 'playoff', name: 'Playoffs' }));
          mainCup.phases[0].thirdsTo = { cup: conf.second, phase: 1 };
        }
        const ko = knockoutPhases(2 * G2, (i, n) => i === n - 1 ? 1 : 2, true);
        if (playoff) ko[0].entry = 'afterPlayoff';
        secondCup.phases.push(...ko);
        if (preCup) preCup.losersTo = { cup: conf.second, phase: 0 };
      }
      if (preCup && !preCup.losersTo) delete preCup.losersTo;
      built.push({ cup: secondCup });
    }
    // Calendário próprio: as preliminares terminam antes da fase de grupos; as copas começam juntas.
    // Copas só de convidados (nenhum clube da carreira) usam as semanas que já existem, sem alongar a temporada.
    const confs = {};
    for (const entry of built) (confs[entry.cup.conf] ||= []).push(entry);
    for (const list of Object.values(confs)) {
      const overlay = list.every(entry => [...(entry.cup.entrants || [])].every(id => state.clubs[id]?.guest));
      const preLen = Math.max(0, ...list.filter(entry => entry.pre).map(entry => cupNeed(entry.cup)));
      for (const entry of list) { entry.overlay = overlay; entry.offset = entry.pre ? preLen - cupNeed(entry.cup) : preLen; }
    }
    const preLen = Math.max(0, ...built.filter(entry => entry.pre && !entry.overlay).map(entry => cupNeed(entry.cup)));
    for (const entry of built) if (!entry.overlay) entry.offset = entry.pre ? preLen - cupNeed(entry.cup) : preLen;
    return built;
  }
  // Copa nacional: todos os clubes do país em sorteio; jogo único até as oitavas, depois ida e volta.
  const NATIONAL_CUPS = { BRA: 'Copa do Brasil', ARG: 'Copa Argentina', ESP: 'Copa do Rei', ENG: 'Copa da Inglaterra', FRA: 'Copa da França', ITA: 'Copa da Itália',
    GER: 'Copa da Alemanha', POR: 'Taça de Portugal', NED: 'Copa da Holanda', URU: 'Copa AUF Uruguai', CHI: 'Copa Chile', COL: 'Copa Colômbia', MEX: 'Copa México', USA: 'US Open Cup' };
  function nationalCupName(code, country) { return NATIONAL_CUPS[code] || 'Copa nacional · ' + country; }
  function nationalCup(state, code) {
    const ids = Object.values(state.clubs).filter(club => club.country === code && !club.guest).map(club => club.id);
    if (ids.length < 2) return null;
    const cup = newCup(code, nationalCupName(code, state.definitions[code].name), 'nacional', { entrants: ids, draw: true, country: code });
    const rounds = Math.ceil(Math.log2(ids.length));
    cup.phases = Array.from({ length: rounds }, (_, i) => koPhase(2 ** (rounds - i) <= 16 ? 2 : 1, { name: cupStageName(2 ** (rounds - i)) }));
    return cup;
  }
  function recopaCup(state) {
    const { LIB, SUL } = state.holders || {};
    if (!LIB || !SUL || LIB === SUL || !state.clubs[LIB] || !state.clubs[SUL]) return null;
    const cup = newCup('REC', 'Recopa Sul-Americana', 'continental',
      { entrants: [LIB, SUL], conf: 'CONMEBOL', rulesEdition: state.year === 2027 ? 'CONMEBOL-2027/recopa' : 'career/recopa-v1' });
    cup.phases = [koPhase(2, { name: 'Final' })];
    return cup;
  }
  function stateFormat(def, n) {
    const format = def?.format || '';
    const qualify = Number(format.match(/(\d+)-qualify/)?.[1] || (format.includes('groups') ? 8 : /^\d+-teams$/.test(format) ? 0 : 4));
    return { grouped: format.includes('groups'), qualify: Math.min(qualify, pow2Floor(n - 1)), finals: def?.finals || [false, false, true] };
  }
  // Estaduais: clubes do estado (todas as divisões); turno único (ou ida e volta com até 6 clubes) e mata-mata.
  // Estaduais e regionais desligados: o banco traz o estado de poucos clubes e as copas ficavam incompletas.
  const STATE_CUPS = false;
  function stateCups(state) {
    if (!STATE_CUPS || state.options?.estaduais === false) return [];
    const byState = {};
    for (const club of Object.values(state.clubs)) if (!club.guest && club.state && state.countries.includes(club.country)) (byState[club.state] ||= []).push(club);
    const cups = [];
    for (const [code, clubs] of Object.entries(byState).sort()) {
      if (clubs.length < 4) continue;
      const ids = clubs.sort((a, b) => b.strength - a.strength).slice(0, 20).map(club => club.id);
      const { grouped, qualify, finals } = stateFormat(state.stateDefs?.[code], ids.length);
      const cup = newCup('EST-' + code, 'Campeonato ' + (STATE_NAMES[code] || code), 'estadual', { entrants: ids, state: code });
      if (grouped && ids.length >= 8) {
        const G = ids.length >= 16 ? 4 : 2;
        cup.phases = [groupPhase(G, Math.ceil(ids.length / G), false, 2), ...knockoutPhases(2 * G, (i, n) => finals[3 - n + i] ? 2 : 1)];
      } else {
        cup.phases = [groupPhase(1, ids.length, ids.length <= 6, qualify || 1, { name: 'Fase de classificação' })];
        if (qualify >= 2) cup.phases.push(...knockoutPhases(qualify, (i, n) => finals[3 - n + i] ? 2 : 1));
      }
      cups.push(cup);
    }
    return cups;
  }
  function regionalCups(state) {
    const chosen = STATE_CUPS ? state.options?.regionais || [] : [];
    const cups = [];
    for (const key of chosen) {
      const def = REGIONAIS[key];
      if (!def) continue;
      const ids = Object.values(state.clubs).filter(club => !club.guest && state.countries.includes(club.country) && def.states.includes(club.state))
        .sort((a, b) => b.strength - a.strength).slice(0, 16).map(club => club.id);
      if (ids.length < 4) continue;
      const cup = newCup('REG-' + key, def.name, 'regional', { entrants: ids, region: key });
      if (ids.length >= 8) {
        const G = ids.length >= 16 ? 4 : 2;
        cup.phases = [groupPhase(G, Math.ceil(ids.length / G), false, 2), ...knockoutPhases(2 * G, (i, n) => i === n - 1 ? 2 : 1)];
      } else {
        cup.draw = true;
        cup.phases = knockoutPhases(ids.length, (i, n) => i === n - 1 ? 2 : 1);
      }
      cups.push(cup);
    }
    return cups;
  }
  /* ---------- seleções e Copa do Mundo ---------- */
  const WC_HOSTS = { 2026: ['USA', 'MEX', 'CAN'], 2030: ['ESP', 'POR', 'MAR'], 2034: ['KSA'], 2038: ['BRA'], 2042: ['ENG'], 2046: ['ARG'] };
  const NATION_COLORS = { BRA: '#f2c500', ARG: '#6cace4', URU: '#5aaadf', ENG: '#e9e9e9', ESP: '#c60b1e', FRA: '#1f3a93', ITA: '#0b5fb0', GER: '#1a1a1a', POR: '#a5121e',
    NED: '#f36c21', BEL: '#c8102e', CRO: '#d7141a', MEX: '#006847', USA: '#1b2a6b', COL: '#fcd116', CHI: '#d52b1e', JPN: '#1b3c8d', KOR: '#c60c30', MAR: '#c1272d', SEN: '#00853f' };
  const isWorldCupYear = year => year % 4 === 2;
  function nationPool(state) {
    const pool = {};
    for (const club of Object.values(state.clubs)) for (const player of club.players) if (player.nat) (pool[player.nat] ||= []).push(player);
    return pool;
  }
  const topAverage = (players, count) => {
    const best = players.map(player => player.skill).sort((a, b) => b - a).slice(0, count);
    return best.length ? best.reduce((sum, value) => sum + value, 0) / best.length : 0;
  };
  const CALLUP = 23, CALLUP_MIN = { GOL: 3, DEF: 8, MEI: 7, ATA: 5 };
  // Convocação da CPU: os melhores disponíveis, com o mínimo por setor.
  function autoCallup(state, code) {
    const pool = (nationPool(state)[code] || []).sort((a, b) => (available(b) - available(a)) || b.skill - a.skill);
    const picks = [];
    for (const [position, count] of Object.entries(CALLUP_MIN)) picks.push(...pool.filter(player => player.position === position).slice(0, count));
    for (const player of pool) { if (picks.length >= CALLUP) break; if (!picks.includes(player)) picks.push(player); }
    return picks.slice(0, CALLUP).map(player => player.id);
  }
  function ensureNation(state, code, rating) {
    state.nations ||= {};
    const nation = state.nations[code] ||= { id: 'sel:' + code, code, nation: true, name: countryName(code), color: NATION_COLORS[code] || '#2b6f4e',
      crest: state.nationCrests?.[code] || '', stadium: 'Estádio da Copa', capacity: 60000, division: 1, callup: [], tactic: {} };
    nation.strength = Math.round(rating);
    const human = (state.coaches || []).some(coach => coach.nation === code);
    nation.tactic = normalizeTactic(nation.tactic, nation, human);
    if (!human || !nation.callup.length) nation.callup = autoCallup(state, code);
    return nation;
  }
  function nationRatings(state) {
    return Object.entries(nationPool(state)).filter(([, list]) => list.length >= 16)
      .map(([code, list]) => ({ code, rating: topAverage(list, 16) })).sort((a, b) => b.rating - a.rating || a.code.localeCompare(b.code));
  }
  function worldCup(state) {
    if (!isWorldCupYear(state.year) || state.options?.selecoes === false) return null;
    const ranked = nationRatings(state);
    if (ranked.length < 8) return null;
    const expanded = ranked.length >= 48;
    const target = expanded ? 48 : ranked.length >= 32 ? 32 : ranked.length >= 16 ? 16 : 8;
    const quotas = expanded ? { UEFA: 16, CONMEBOL: 6, CAF: 9, AFC: 8, CONCACAF: 6, OFC: 1 } :
      { UEFA: 13, CONMEBOL: 5, CAF: 5, AFC: 5, CONCACAF: 3, OFC: 1 };
    const picks = [];
    for (const host of WC_HOSTS[state.year] || []) if (ranked.some(item => item.code === host)) picks.push(host);
    for (const [conf, quota] of Object.entries(quotas)) {
      const limit = expanded ? quota : Math.round(quota * target / 32);
      for (const item of ranked.filter(entry => confOf(entry.code) === conf && !picks.includes(entry.code)).slice(0, Math.max(0, limit - picks.filter(code => confOf(code) === conf).length))) picks.push(item.code);
    }
    for (const item of ranked) { if (picks.length >= target) break; if (!picks.includes(item.code)) picks.push(item.code); }
    const chosen = picks.slice(0, target);
    for (const code of chosen) ensureNation(state, code, ranked.find(item => item.code === code).rating);
    const G = target / 4;
    const cup = newCup('WC', 'Copa do Mundo ' + state.year, 'selecoes', { entrants: chosen.map(code => 'sel:' + code), neutral: true, hosts: WC_HOSTS[state.year] || [] });
    cup.rulesEdition = expanded ? 'career/world-cup-48-v1' : 'career/world-cup-reduced-v1';
    cup.phases = [groupPhase(G, 4, false, 2, expanded ? { bestThird: 8, rankEdition: 'goal-difference-v1' } : {}),
      ...knockoutPhases(expanded ? 32 : 2 * G, () => 1)];
    return cup;
  }
  // Semana dos convites: cinco semanas antes da estreia da Copa, nunca nas primeiras rodadas da temporada.
  function nationOfferWeek(state) {
    const start = state.cups.WC?.phases?.[0]?.dates?.[0];
    return Number.isInteger(start) ? Math.max(Math.min(4, start - 1), start - 5) : Infinity;
  }
  // Convites para treinar seleção antes da Copa: a reputação decide o nível das seleções que chamam.
  function offerNations(state, index) {
    const coach = state.coaches[index];
    const wc = state.cups.WC;
    if (!wc || coach.nation || !(coach.clubId || coach.fired)) return [];
    const taken = new Set(state.coaches.map(entry => entry.nation).filter(Boolean));
    const list = wc.entrants.map(id => id.slice(4)).filter(code => !taken.has(code) && !state.jobOffers.some(offer => offer.nation === code && offer.coach === index))
      .sort((a, b) => state.nations[b].strength - state.nations[a].strength);
    if (!list.length) return [];
    const { reputation } = coachStanding(state, index);
    const rng = random(state.seed + '|selecao|' + state.year + '|' + index);
    const center = Math.round((1 - clamp(reputation, 20, 95) / 100) * (list.length - 1));
    const picks = [...new Set([list[clamp(center + Math.floor(rng() * 5) - 2, 0, list.length - 1)], list[clamp(center + Math.floor(rng() * 9) - 4, 0, list.length - 1)],
      list[Math.floor(rng() * list.length)]])];
    const start = wc.phases[0].dates[0] || state.week + 1;
    const made = picks.map(code => ({ id: state.year + '-sel-' + index + '-' + code, coach: index, nation: code, kind: 'selecao', tier: 'parecido', year: state.year,
      week: state.week, deadline: stamp(state.year, start), reason: 'A seleção ' + (state.nations[code].name) + ' quer você no comando na ' + wc.name + '.', seen: false }));
    state.jobOffers.push(...made);
    return made;
  }
  function setCallup(state, code, ids) {
    const nation = state.nations?.[code];
    if (!nation) throw Error('Seleção não encontrada.');
    const pool = new Set((nationPool(state)[code] || []).map(player => player.id));
    const list = [...new Set(ids)].filter(id => pool.has(id));
    if (list.length > CALLUP) throw Error('A convocação tem no máximo ' + CALLUP + ' jogadores.');
    nation.callup = list;
    return list;
  }
  function toggleCallup(state, code, playerId) {
    const nation = state.nations?.[code];
    if (!nation) throw Error('Seleção não encontrada.');
    const next = nation.callup.includes(playerId) ? nation.callup.filter(id => id !== playerId) : [...nation.callup, playerId];
    setCallup(state, code, next);
    if (nation.tactic.grid) nation.tactic.grid = Object.fromEntries(Object.entries(nation.tactic.grid).filter(([, id]) => next.includes(id)));
    if (Array.isArray(nation.tactic.bench)) nation.tactic.bench = nation.tactic.bench.filter(id => next.includes(id));
    return nation.callup;
  }
  function nationCandidates(state, code) {
    return (nationPool(state)[code] || []).map(player => ({ player, club: playerClub(state, player.id) })).sort((a, b) => b.player.skill - a.player.skill);
  }
  /* ---------- montagem das fases, rodadas e resultados ---------- */
  function koFromList(state, cup, phase, list, rng, random_ = false) {
    const seeds = random_ ? shuffled(list, rng) : list;
    const size = 2 ** Math.ceil(Math.log2(Math.max(2, seeds.length)));
    let order = [1];
    while (order.length < size) { const n = order.length * 2; order = order.flatMap(s => [s, n + 1 - s]); }
    const ties = [];
    for (let i = 0; i < size; i += 2) {
      const high = seeds[order[i] - 1], low = seeds[order[i + 1] - 1];
      if (!high && !low) continue;
      if (!low || !high) { ties.push({ a: high || low, b: null, ga: 0, gb: 0, legs: 0, winner: high || low }); continue; }
      // Ida e volta: o melhor colocado decide em casa; jogo único: o melhor colocado manda.
      ties.push(phase.legs === 2 ? { a: low, b: high, ga: 0, gb: 0, legs: 0, winner: null } : { a: high, b: low, ga: 0, gb: 0, legs: 0, winner: null });
    }
    return ties;
  }
  function koFromPots(phase, high, low, rng, avoidSame) {
    const n = high.length;
    const shift = n > 1 ? (avoidSame ? 1 + Math.floor(rng() * (n - 1)) : Math.floor(rng() * n)) : 0;
    return high.map((team, i) => {
      const other = low[(i + shift) % n];
      return phase.legs === 2 ? { a: other, b: team, ga: 0, gb: 0, legs: 0, winner: null } : { a: team, b: other, ga: 0, gb: 0, legs: 0, winner: null };
    });
  }
  function seedGroups(state, cup, phase, list, rng) {
    const teams = list.map(id => teamOf(state, id)).filter(Boolean).sort((a, b) => b.strength - a.strength);
    const G = Math.max(1, Math.min(phase.G, Math.floor(teams.length / 2) || 1));
    const groups = Array.from({ length: G }, () => []);
    // Potes pela força; dentro do pote, o sorteio evita dois clubes do mesmo país no grupo quando possível.
    for (let start = 0; start < teams.length; start += G) {
      const pot = shuffled(teams.slice(start, start + G), rng);
      const free = groups.map((_, i) => i).filter(i => groups[i].length === start / G);
      for (const team of pot) {
        const choice = free.find(i => !groups[i].some(other => other.country && other.country === team.country)) ?? free[0];
        if (choice === undefined) { groups[groups.length - 1].push(team); continue; }
        groups[choice].push(team);
        free.splice(free.indexOf(choice), 1);
      }
    }
    phase.G = G;
    phase.groups = groups.filter(group => group.length).map((group, i) => {
      const ids = group.map(team => team.id);
      return { name: String.fromCharCode(65 + i), ids, table: resetTable(ids), schedule: roundRobin(ids, phase.double) };
    });
  }
  function leagueRows(state, leagueId) {
    const league = state.leagues[leagueId];
    return league ? sortTable(league.table, state.clubs, league.rulesEdition).map(row => row.id) : [];
  }
  function resolveEntrants(state, cup) {
    const source = cup.source;
    if (!source) return (cup.entrants || []).filter(id => teamOf(state, id));
    if (source.type === 'league') {
      const league = state.leagues[source.league];
      if (!league) return [];
      if (source.perGroup && league.groups?.length > 1) {
        const per = Math.max(1, Math.floor(source.count / league.groups.length));
        const ranked = league.groups.map(group => sortTable(Object.fromEntries(group.map(id => [id, league.table[id]])), state.clubs, league.rulesEdition).map(row => row.id));
        const out = [];
        for (let rank = 0; rank < per; rank++) for (const rows of ranked) if (rows[rank]) out.push(rows[rank]);
        return out;
      }
      return leagueRows(state, source.league).slice(0, source.count);
    }
    if (source.type === 'promotion') return leagueRows(state, source.league).slice(source.from, source.from + source.count);
    if (source.type === 'mundial') return mundialEntrants(state, cup.size);
    return [];
  }
  function mundialEntrants(state, size) {
    const picks = [];
    const add = id => { if (id && state.clubs[id] && !picks.includes(id)) picks.push(id); };
    for (const conf of Object.values(CONTINENTAL)) add(state.cups[conf.main]?.champion);
    for (const conf of Object.values(CONTINENTAL)) if (conf.second) add(state.cups[conf.second]?.champion);
    const tops = Object.values(state.leagues).filter(league => league.division === 1).map(league => [league.champion, ...leagueRows(state, league.id)]);
    tops.forEach(rows => add(rows[0]));
    for (let place = 1; picks.length < size && tops.some(rows => rows[place]); place++) tops.forEach(rows => add(rows[place]));
    return picks.slice(0, size);
  }
  function startPhase(state, cup, p) {
    const phase = cup.phases[p];
    if (phase.started) return;
    phase.started = true;
    const rng = random(state.seed + '|' + state.year + '|' + cup.id + '|' + p);
    const extra = (cup.waiting[p] || []).filter(id => teamOf(state, id));
    const prev = cup.phases[p - 1];
    if (p === 0) {
      const list = [...new Set([...resolveEntrants(state, cup), ...extra])];
      cup.teams = list;
      if (cup.rulesEdition === BRA_SERIE_B) {
        for (const id of list) for (const player of state.clubs[id].players) {
          // O saldo de amarelos zera, mas as suspensões já aplicadas seguem válidas.
          if (player.cupYellows) delete player.cupYellows[cup.source.league];
        }
      }
      if (cup.source?.type === 'mundial' && list.length >= 2) state.news.unshift({ week: state.week, text: 'Mundial de Clubes definido: ' + list.map(id => state.clubs[id].name).join(', ') + '.' });
      if (phase.kind === 'groups') seedGroups(state, cup, phase, list, rng);
      else if (cup.source?.type === 'relegation') {
        const upper = leagueRows(state, cup.source.upper), lower = leagueRows(state, cup.source.lower);
        const ups = upper.slice(upper.length - cup.source.direct - cup.source.n, upper.length - cup.source.direct).reverse();
        const lows = lower.slice(cup.source.direct, cup.source.direct + cup.source.n);
        cup.teams = [...ups, ...lows];
        phase.ties = ups.map((id, i) => lows[i] ? { a: id, b: lows[i], ga: 0, gb: 0, legs: 0, winner: null } : { a: id, b: null, ga: 0, gb: 0, legs: 0, winner: id });
      } else phase.ties = koFromList(state, cup, phase, list.slice(cup.source?.bypass || 0), rng, cup.draw);
    } else if (phase.entry === 'promotionSemifinal') {
      const seeded = cup.teams.slice(0, cup.source.bypass);
      const winners = [...prev.winners].sort((a, b) => cup.teams.indexOf(a) - cup.teams.indexOf(b));
      phase.ties = koFromList(state, cup, phase, [...seeded, ...winners], rng);
    } else if (phase.kind === 'groups') seedGroups(state, cup, phase, [...(prev.qualified || []), ...extra], rng);
    else if (phase.entry === 'playoff' && prev?.runners?.length && extra.length === prev.runners.length) phase.ties = koFromPots(phase, prev.runners, extra, rng, false);
    else if (phase.entry === 'afterPlayoff' && cup.phases[p - 2]?.winners?.length === prev?.winners?.length) phase.ties = koFromPots(phase, cup.phases[p - 2].winners, prev.winners, rng, false);
    else if (prev?.kind === 'groups' && prev.advance === 2 && !prev.bestThird && prev.groups?.length >= 2 && !extra.length) phase.ties = koFromPots(phase, prev.winners, prev.runners, rng, true);
    else if (prev?.kind === 'groups') phase.ties = koFromList(state, cup, phase, [...(prev.qualified || []), ...extra], rng);
    else {
      const list = [...(prev?.winners || []), ...extra];
      phase.ties = [];
      for (let i = 0; i < list.length; i += 2) phase.ties.push(list[i + 1] ? (phase.legs === 2 ? { a: list[i + 1], b: list[i], ga: 0, gb: 0, legs: 0, winner: null } :
        { a: list[i], b: list[i + 1], ga: 0, gb: 0, legs: 0, winner: null }) : { a: list[i], b: null, ga: 0, gb: 0, legs: 0, winner: list[i] });
    }
    if (phase.kind === 'ko') phase.name ||= cupStageName(phase.ties.length * 2);
    else phase.name ||= phase.G > 1 ? 'Fase de grupos' : 'Fase de classificação';
    // Sem adversários: a fase termina na hora (ex.: copa sem participantes suficientes).
    const teams = phase.kind === 'groups' ? phase.groups.flatMap(group => group.ids) : phase.ties.flatMap(tie => [tie.a, tie.b]).filter(Boolean);
    if (teams.length < 2) finishPhase(state, cup, p, true);
  }
  function startPhases(state) {
    for (const cup of Object.values(state.cups)) {
      if (!cup.phases || cup.champion || cup.over) continue;
      cup.phases.forEach((phase, p) => { if (!phase.started && phase.dates[0] === state.week) startPhase(state, cup, p); });
    }
  }
  function prizeBase(state, club) { return state.leagues[club.country + '-1']?.tv || 300000 * MONEY; }
  function cupPrize(state, cup, id, label, factor) {
    const club = state.clubs[id];
    if (!club || club.guest || !factor) return;
    cash(club, state.week, label + ' (' + cup.name + ')', Math.round(prizeBase(state, club) * factor / 1000) * 1000, 'premios');
  }
  function finishPhase(state, cup, p, early = false) {
    const phase = cup.phases[p];
    if (phase.done) return;
    phase.done = true;
    const [advance, title] = PRIZES[cup.kind] || [.5, 4];
    const teams = teamMap(state);
    if (phase.kind === 'groups') {
      const ranked = (phase.groups || []).map(group => sortTable(group.table, teams, phase.rankEdition).map(row => row.id));
      phase.winners = ranked.map(rows => rows[0]).filter(Boolean);
      phase.runners = ranked.map(rows => rows[1]).filter(Boolean);
      phase.thirds = ranked.map(rows => rows[2]).filter(Boolean);
      phase.qualified = [];
      for (let rank = 0; rank < phase.advance; rank++) for (const rows of ranked) if (rows[rank]) phase.qualified.push(rows[rank]);
      if (phase.bestThird) {
        const thirds = Object.fromEntries(ranked.flatMap((rows, i) =>
          rows[2] ? [[rows[2], phase.groups[i].table[rows[2]]]] : []));
        phase.qualified.push(...sortTable(thirds, teams, phase.rankEdition).slice(0, phase.bestThird).map(row => row.id));
      }
      if (phase.thirdsTo && state.cups[phase.thirdsTo.cup]) (state.cups[phase.thirdsTo.cup].waiting[phase.thirdsTo.phase] ||= []).push(...phase.thirds);
      if (p === cup.phases.length - 1 && ranked[0]?.[0]) cup.champion = ranked[0][0];
    } else {
      phase.winners = (phase.ties || []).map(tie => tie.winner).filter(Boolean);
      const losers = (phase.ties || []).filter(tie => tie.b && tie.winner).map(tie => tie.winner === tie.a ? tie.b : tie.a);
      if (cup.feeds && p === cup.phases.length - 1 && state.cups[cup.feeds]) (state.cups[cup.feeds].waiting[0] ||= []).push(...phase.winners);
      if (cup.losersTo && p === cup.phases.length - 1 && state.cups[cup.losersTo.cup]) (state.cups[cup.losersTo.cup].waiting[cup.losersTo.phase] ||= []).push(...losers);
      phase.qualified = phase.winners;
      if (p === cup.phases.length - 1 && phase.winners.length === 1 && !cup.feeds && cup.source?.type !== 'relegation' && cup.source?.type !== 'promotion') cup.champion = phase.winners[0];
    }
    if (!early) for (const id of phase.qualified || []) if (p < cup.phases.length - 1 || cup.kind === 'pre') cupPrize(state, cup, id, 'Classificação', advance * 2 ** Math.min(p, 5));
    if (p === cup.phases.length - 1 || early) cup.over = true;
    if (cup.champion) {
      cupPrize(state, cup, cup.champion, 'Título', title);
      if (cup.league && state.leagues[cup.league]) state.leagues[cup.league].champion = cup.champion;
      const team = teamOf(state, cup.champion);
      if (team) state.news.unshift({ week: state.week, text: team.name + ' é campeão: ' + cup.name + '.' });
      if (cup.kind === 'selecoes') reviewNations(state, cup);
    }
  }
  // Rodada de copas da semana (grupos e mata-mata; a volta leva o placar agregado da ida).
  function phasedFixtures(state, weeks) {
    const list = [];
    for (const cup of Object.values(state.cups)) {
      if (!cup.phases || cup.over) continue;
      cup.phases.forEach((phase, p) => {
        if (!phase.started || phase.done) return;
        const neutral = cup.neutral || phase.neutral ? { neutral: true } : {};
        for (const [day, week] of phase.dates.entries()) {
          if (!weeks(week)) continue;
          if (phase.kind === 'groups') {
            phase.groups.forEach((group, g) => {
              for (const [home, away] of group.schedule[day] || []) {
                list.push({ id: cup.id + '-' + p + '-' + day + '-' + home, home, away, week, comp: cup.id, cup: true, phase: p, group: g, decider: false,
                  stage: (phase.G > 1 ? 'Grupo ' + group.name + ' · ' : '') + (day + 1) + 'ª rodada', ...neutral });
              }
            });
            continue;
          }
          phase.ties.forEach((tie, t) => {
            if (!tie.b || tie.winner || day >= phase.legs) return;
            const second = day === 1;
            list.push({ id: cup.id + '-' + p + '-' + t + '-' + day, home: second ? tie.b : tie.a, away: second ? tie.a : tie.b, week, comp: cup.id, cup: true,
              phase: p, tie: t, leg: day, decider: phase.legs === 1 || second, agg: second && tie.legs ? [tie.gb, tie.ga] : [0, 0],
              stage: phase.name + (phase.legs === 2 ? (second ? ' · volta' : ' · ida') : ''),
              ...(second && phase.aggregateTie ? { aggregateTie: phase.aggregateTie } : {}),
              ...(cup.rulesEdition === BRA_SERIE_B ? { discipline: cup.source.league } : {}), ...neutral });
          });
        }
      });
    }
    return list;
  }
  function applyCupResults(state, results) {
    for (const result of results) {
      const cup = state.cups[result.comp];
      if (!cup?.phases || result.phase === undefined) continue;
      const phase = cup.phases[result.phase];
      if (phase.kind === 'groups') {
        const table = phase.groups[result.group].table;
        for (const [row, goals, conceded] of [[table[result.home], result.hg, result.ag], [table[result.away], result.ag, result.hg]]) {
          row.games++; row.gf += goals; row.ga += conceded;
          if (goals > conceded) { row.wins++; row.points += 3; } else if (goals === conceded) { row.draws++; row.points++; } else row.losses++;
        }
        continue;
      }
      const tie = phase.ties[result.tie];
      if (result.leg === 1) { tie.gb += result.hg; tie.ga += result.ag; } else { tie.ga += result.hg; tie.gb += result.ag; }
      tie.legs++;
      if (result.decider) {
        tie.winner = result.advance;
        if (result.penalties) tie.pens = result.home === tie.a ? result.penalties : [result.penalties[1], result.penalties[0]];
      }
    }
    for (const cup of Object.values(state.cups)) {
      if (!cup.phases || cup.over) continue;
      cup.phases.forEach((phase, p) => { if (phase.started && !phase.done && phase.dates.at(-1) === state.week) finishPhase(state, cup, p); });
    }
  }
  // Depois da Copa: o treinador humano de seleção forte eliminada na fase de grupos cai.
  function reviewNations(state, cup) {
    const groupsOut = new Set(cup.phases[0].groups?.flatMap(group => group.ids) || []);
    for (const phase of cup.phases.slice(1)) for (const tie of phase.ties || []) { groupsOut.delete(tie.a); groupsOut.delete(tie.b); }
    const ranked = nationRatings(state).map(item => item.code);
    state.coaches.forEach(coach => {
      if (!coach.nation) return;
      if (groupsOut.has('sel:' + coach.nation) && ranked.indexOf(coach.nation) < 8) {
        state.news.unshift({ week: state.week, text: coach.name + ' deixou a seleção ' + countryName(coach.nation) + ' após a eliminação na fase de grupos.' });
        if (state.nations[coach.nation]) state.nations[coach.nation].tactic = normalizeTactic({}, state.nations[coach.nation], false);
        coach.nation = null;
      }
    });
  }
  function leaveNation(state, coachIndex) {
    const coach = state.coaches[coachIndex];
    if (!coach?.nation) throw Error('Este treinador não comanda seleção.');
    const nation = state.nations?.[coach.nation];
    if (nation) { nation.tactic = normalizeTactic({}, nation, false); nation.callup = autoCallup(state, nation.code); }
    coach.nation = null;
  }
  // Calendário completo: estaduais na pré-temporada; copas nacionais, regionais e continentais entre as rodadas da
  // liga; a Copa do Mundo para tudo no meio do ano; mata-matas das ligas e playoffs depois; o Mundial fecha a temporada.
  function layoutSeason(state, leagueRounds, tracks) {
    const length = {}, entries = {};
    for (const [name, list] of Object.entries(tracks)) {
      entries[name] = list.map(entry => ({ ...entry, need: cupNeed(entry.cup) })).filter(entry => entry.need > 0);
      length[name] = Math.max(0, ...entries[name].map(entry => (entry.offset || 0) + entry.need));
      for (const entry of entries[name]) if (entry.align === 'end') entry.offset = length[name] - entry.need;
    }
    const slots = [];
    for (let s = 0; s < length.state; s++) slots.push({ block: 0, pos: s, order: 0, track: 'state', stage: s });
    for (let s = 0; s < length.super; s++) slots.push({ block: 0, pos: s, order: 1, track: 'super', stage: s });
    const L = Math.max(1, leagueRounds);
    ['nat', 'reg', 'cont'].forEach((track, order) => {
      const n = length[track];
      for (let s = 0; s < n; s++) slots.push({ block: 1, pos: track === 'cont' && s === n - 1 ? L : Math.max(1, Math.round((s + 1) * L / (n + 1))), order: order + 1, track, stage: s });
    });
    for (let s = 0; s < length.wc; s++) slots.push({ block: 1, pos: Math.floor(L / 2), order: 0, track: 'wc', stage: s });
    for (let r = 0; r < leagueRounds; r++) slots.push({ block: 1, pos: r, order: 5, track: 'league', stage: r });
    ['post1', 'post2', 'mun'].forEach((track, block) => { for (let s = 0; s < length[track]; s++) slots.push({ block: 2 + block, pos: s, order: 0, track, stage: s }); });
    slots.sort((x, y) => x.block - y.block || x.pos - y.pos || x.order - y.order || x.stage - y.stage);
    const weeks = {};
    slots.forEach((slot, index) => { (weeks[slot.track] ||= [])[slot.stage] = index + 1; });
    // Trilha sobreposta: espalhada pelas semanas da temporada (fora da Copa do Mundo).
    const season = slots.map((slot, index) => slot.block === 1 && slot.track !== 'wc' ? index + 1 : 0).filter(Boolean);
    const n = Math.min(length.over, season.length);
    weeks.over = Array.from({ length: n }, (_, s) => season[n > 1 ? Math.round(s * (season.length - 1) / (n - 1)) : season.length - 1]);
    for (const [name, list] of Object.entries(entries)) for (const entry of list) {
      const dates = (weeks[name] || []).slice(entry.offset || 0, (entry.offset || 0) + entry.need);
      let cursor = 0;
      for (const phase of entry.cup.phases) { phase.dates = dates.slice(cursor, cursor + phaseNeed(phase)); cursor += phaseNeed(phase); }
    }
    return { weeks, total: slots.length };
  }
  // Monta a rodada sem alterar a carreira: partidas com treinador humano ficam como Match do motor
  // (a interface pode jogá-las ao vivo); as demais já têm o placar do modelo rápido.
  // Classificados ao Mundial: campeão da copa internacional, campeões das primeiras divisões e das
  // copas nacionais; as vagas restantes vão para os melhores colocados das primeiras divisões.
  function createMundial(state) {
    const tops = Object.values(state.leagues).filter(league => league.division === 1).map(league => sortTable(league.table, state.clubs, league.rulesEdition));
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
  function cupFixtures(state, future = false) {
    const includesWeek = week => future ? week >= state.week : week === state.week;
    const list = phasedFixtures(state, includesWeek);
    for (const cup of Object.values(state.cups)) {
      const week = cup.weeks?.[cup.stage];
      if (cup.phases || cup.champion || !includesWeek(week)) continue;
      const bracketSize = 2 ** Math.ceil(Math.log2(cup.teams.length));
      const byes = bracketSize - cup.teams.length;
      for (let i = byes; i < cup.teams.length; i += 2) {
        list.push({ id: cup.id + '-cup-' + cup.stage + '-' + cup.teams[i], home: cup.teams[i], away: cup.teams[i + 1], week, comp: cup.id, cup: true, stage: cupStageName(cup.teams.length), ...(cup.neutral ? { neutral: true } : {}) });
      }
    }
    return list;
  }
  /* ---------- afinidade tática ----------
     Conhecimento do treinador: cresce a cada jogo com a mesma formação e o mesmo estilo e vai com ele para outro clube.
     Entrosamento do elenco: minutos dos jogadores na formação (matchFit) e coesão do clube; fica no clube.
     O conhecimento soma um bônus moderado na execução coletiva, nas bolas paradas e no encaixe das funções. */
  const KNOW_GAIN = 6, KNOW_STYLE_GAIN = 5;
  const KNOW_SCALE = typeof globalThis.BRASFC_KNOW_SCALE === 'number' ? globalThis.BRASFC_KNOW_SCALE : 1;
  function tacticShape(formation) {
    const id = String(formation || '');
    return id.startsWith('grade:') ? formationName(gradeKeys(id)) : id;
  }
  function coachOfTeam(state, teamId) {
    if (typeof teamId !== 'string') return null;
    return (state.coaches || []).find(coach => teamId.startsWith('sel:') ? coach.nation === teamId.slice(4) : coach.clubId === teamId) || null;
  }
  function coachKnowledge(coach, formation, style) {
    if (!coach?.know) return 0;
    return Math.round((coach.know.f?.[tacticShape(formation)] || 0) * .65 + (coach.know.s?.[style] || 0) * .35);
  }
  function squadSync(club, formation, lineup) {
    const players = lineup || [];
    const fit = players.length ? players.reduce((sum, player) => sum + Math.min(14, player.matchFit?.[formation] || 0), 0) / players.length / 14 : 0;
    return Math.round(fit * 70 + clamp((club.cohesion || 0) / 48, 0, 1) * 30);
  }
  function tacticAffinity(state, club, lineup = null) {
    const t = club.tactic || {};
    const coach = coachOfTeam(state, club.id);
    const know = coachKnowledge(coach, t.formation, t.style);
    const sync = squadSync(club, t.formation, lineup || lineUp(club));
    return { shape: tacticShape(t.formation), style: t.style, know, sync, total: Math.round(know * .6 + sync * .4), points: coach ? affinityPoints(know, sync) : 0 };
  }
  // Bônus da afinidade (só times de treinador humano): 60% conhecimento do treinador + 40% entrosamento do elenco.
  // Com afinidade máxima soma KNOW_POINTS pontos nos atributos do time, além de execução e bolas paradas mais afinadas.
  const KNOW_POINTS = typeof globalThis.BRASFC_KNOW_POINTS === 'number' ? globalThis.BRASFC_KNOW_POINTS : 2;
  function affinityPoints(know, sync) {
    return Math.round((clamp(know || 0, 0, 100) * .6 + clamp(sync || 0, 0, 100) * .4) / 100 * KNOW_POINTS * KNOW_SCALE * 100) / 100;
  }
  function withKnowledge(setup, know, sync) {
    const k = clamp(know || 0, 0, 100) * KNOW_SCALE;
    if (!setup?.familiarity) return setup;
    const f = setup.familiarity;
    const tuned = k > 0 ? { ...setup, familiarity: { execution: clamp(f.execution + k * .06, 0, 80), setPieces: clamp(f.setPieces + k * .04, 0, 78),
      roles: Object.fromEntries(Object.entries(f.roles).map(([id, value]) => [id, clamp(value + k * .05, 0, 80)])) } } : setup;
    return withEdge(tuned, affinityPoints(know, sync));
  }
  function learnTactic(state, team, tactic) {
    const coach = coachOfTeam(state, team.id);
    if (!coach || !tactic?.formation) return;
    const know = coach.know ||= { f: {}, s: {} };
    know.f ||= {}; know.s ||= {};
    const shape = tacticShape(tactic.formation);
    const grow = (bag, key, gain) => { if (key) bag[key] = Math.min(100, Math.round(((bag[key] || 0) + gain * (1 - (bag[key] || 0) / 100)) * 10) / 10); };
    grow(know.f, shape, KNOW_GAIN);
    grow(know.s, tactic.style, KNOW_STYLE_GAIN);
  }
  // Clubes e seleções comandados por treinadores humanos.
  function humanTeams(state) {
    return new Set(state.coaches.flatMap(coach => [coach.clubId, coach.nation && 'sel:' + coach.nation]).filter(Boolean));
  }
  // Bônus da revisão 5 mantido para reconstituir rodadas antigas salvas.
  const EDGE_BASE = typeof globalThis.BRASFC_EDGE_BASE === 'number' ? globalThis.BRASFC_EDGE_BASE : .5;
  const EDGE_UNDERDOG = typeof globalThis.BRASFC_EDGE_UNDERDOG === 'number' ? globalThis.BRASFC_EDGE_UNDERDOG : .45;
  const coachEdge = gap => EDGE_BASE + EDGE_UNDERDOG * Math.max(0, gap);
  function withEdge(setup, edge) {
    if (!setup || !(edge > 0)) return setup;
    return { ...setup, players: setup.players.map(player => ({ ...player,
      attributes: Object.fromEntries(Object.entries(player.attributes).map(([key, value]) => [key, typeof value === 'number' ? clamp(value + edge, 1, 99) : value])) })) };
  }
  const fixtureIndexes = new WeakMap();
  function fixtureIndex(fixtures) {
    const cached = fixtureIndexes.get(fixtures);
    if (cached?.length === fixtures.length) return cached;
    const week = new Map(), competition = new Map();
    for (const fixture of fixtures) {
      if (!week.has(fixture.week)) week.set(fixture.week, []);
      week.get(fixture.week).push(fixture);
      if (!competition.has(fixture.comp)) competition.set(fixture.comp, new Set());
      competition.get(fixture.comp).add(fixture.week);
    }
    const lateFrom = new Map();
    for (const [id, dates] of competition) lateFrom.set(id, [...dates].sort((a, b) => b - a)[3] ?? 0);
    const index = { week, competition, lateFrom, length: fixtures.length };
    fixtureIndexes.set(fixtures, index);
    return index;
  }
  function beginRound(state, revision = FOOTBALL_VERSION) {
    prepareState(state);
    const equilibrium = territorial(revision) || revision === MEASURED_EQUILIBRIUM || revision === EARLY_EQUILIBRIUM;
    const advanced = equilibrium || revision === PREVIOUS_FOOTBALL;
    const humans = humanTeams(state);
    const reports = advanced ? publicReports(state.results) : null;
    const schedule = fixtureIndex(state.fixtures);
    const fixtures = [...(schedule.week.get(state.week) || []).map(fixture => ({ ...fixture })), ...cupFixtures(state)];
    const keys = new Set();
    const ids = new Set();
    for (const { id, home, away, comp } of fixtures) {
      const meeting = JSON.stringify([comp, ...[home, away].sort()]);
      if (home === away || ids.has(id) || keys.has(meeting)) throw Error('O calendário contém uma partida duplicada nesta rodada.');
      ids.add(id);
      keys.add(meeting);
    }
    // Elenco curto (vendas, lesões e suspensões) nunca vira W.O.: antes do jogo o clube sobe juniores da base e,
    // sem base, contrata livres até ter 11 disponíveis. As vagas abertas por venda já são preenchidas no lineUp.
    for (const fixture of fixtures) for (const id of [fixture.home, fixture.away]) {
      const club = state.clubs[id];
      if (club && !club.guest) emergencyCallup(state, club, fixture, humans.has(id));
    }
    const played = new Set();
    const entries = fixtures.map(fixture => {
      const home = teamOf(state, fixture.home), away = teamOf(state, fixture.away);
      const shortRest = { home: played.has(home.id), away: played.has(away.id) };
      const context = advanced ? { ...fixtureContext(state, fixture, home, away, schedule.lateFrom), equilibrium,
        positionAware: fastCore(revision) || revision === POSITIONAL_FOOTBALL, ...(state.options?.onlineRelaxedFitness ? { relaxedFitness: true } : {}), ...(revision === FOOTBALL_VERSION || revision === FORM_BOOST || revision === SHOT_REALISM || revision === SHORT_STOPPAGE || revision === CALM_CARDS ? { calmCards: true } : {}), ...(revision === FOOTBALL_VERSION || revision === FORM_BOOST || revision === SHOT_REALISM || revision === SHORT_STOPPAGE ? { shortStoppage: true } : {}), ...(revision === FOOTBALL_VERSION || revision === FORM_BOOST || revision === SHOT_REALISM ? { realisticShots: true } : {}), ...(revision === FOOTBALL_VERSION || revision === FORM_BOOST ? { formBoost: true } : {}), ...(revision === FOOTBALL_VERSION ? { setPieces: true } : {}), projection: territorial(revision) ? 'territorial' : revision === EARLY_EQUILIBRIUM ? 'initial' : 'measured' } : null;
      const seed = matchSeed(state, fixture);
      const prepare = (club, rival, side) => advanced
        ? prepareSide(club, fixture, { human: humans.has(club.id), shortRest: shortRest[side], reports: reports.get(rival.id), context, side, seed })
        : { lineup: lineUp(club, fixture, false) };
      const left = prepare(home, away, 'home'), right = prepare(away, home, 'away');
      const lineups = { home: left.lineup, away: right.lineup };
      const ratings = { home: strength(lineups.home, shortRest.home), away: strength(lineups.away, shortRest.away) };
      const entry = { fixture, lineups, ratings, context, revision, relaxedFitness: state.options?.onlineRelaxedFitness === true, ...attendance(state, fixture, home, away) };
      const missingHome = lineups.home.length !== 11 || new Set(lineups.home.map(player => player.id)).size !== 11;
      const missingAway = lineups.away.length !== 11 || new Set(lineups.away.map(player => player.id)).size !== 11;
      if (missingHome || missingAway) {
        entry.forfeit = missingHome && missingAway ? 'both' : missingHome ? 'home' : 'away';
        entry.crowd = 0;
        entry.quick = { hg: missingAway && !missingHome ? 3 : 0, ag: missingHome && !missingAway ? 3 : 0,
          events: [], engine: 'wo', seed: matchSeed(state, fixture) };
      } else {
        played.add(home.id);
        played.add(away.id);
        if (advanced) {
          entry.setups = { home: left.setup, away: right.setup };
          // A branch de afinidade do Claude também gravava partidas como v2-football-5.
          if (revision === TERRITORIAL_WITH_EDGE && state.coaches.some(coach => coach.know)) {
            for (const [side, club] of [['home', home], ['away', away]]) {
              const coach = coachOfTeam(state, club.id);
              if (!coach) continue;
              const { formation, style } = club.tactic;
              entry.setups[side] = withKnowledge(entry.setups[side], coachKnowledge(coach, formation, style),
                squadSync(club, formation, lineups[side]));
            }
          }
          if (revision === TERRITORIAL_WITH_EDGE && humans.has(home.id) !== humans.has(away.id)) {
            const side = humans.has(home.id) ? 'home' : 'away', rival = side === 'home' ? 'away' : 'home';
            entry.edge = { side, points: Math.round(coachEdge(ratings[rival] - ratings[side]) * 10) / 10 };
            entry.setups[side] = withEdge(entry.setups[side], entry.edge.points);
          }
          entry.tactical = { home: observedPlan(left.setup), away: observedPlan(right.setup) };
          const followed = humans.has(home.id) || humans.has(away.id);
          if (fastCore(revision)) {
            const teams = { home, away };
            const coaches = { home: coachOfTeam(state, home.id), away: coachOfTeam(state, away.id) };
            const prepare = followed ? (side, setup) => {
              const coach = coaches[side];
              if (!coach) return setup;
              const { formation, style, lineup } = setup.tactic;
              const selected = new Set(lineup);
              return withKnowledge(setup, coachKnowledge(coach, formation, style),
                squadSync(teams[side], formation, teams[side].players.filter(player => selected.has(player.id))));
            } : undefined;
            const match = new M.FastMatch({ ...entry.setups, seed, context, prepare,
              aiTactics: { home: !coaches.home, away: !coaches.away } });
            if (followed) entry.match = match;
            else {
              entry.quick = convertMatchResult(state, fixture, home, away, match.runToEnd(), 'rapido');
              entry.tactical = Object.fromEntries(['home', 'away'].map(side => [side, observedPlan({ tactic: { ...match.teams[side].tactic, instructions: match.teams[side].instructions } })]));
              entry.kickoff = Object.fromEntries(['home', 'away'].map(side =>
                [side, new Map(entry.setups[side].players.filter(player => entry.quick.players[player.id])
                  .map(player => [player.id, player.condition]))]));
              if (context.decider && !fixture.aggregateTie &&
                  entry.quick.hg + context.aggregate[0] === entry.quick.ag + context.aggregate[1]) {
                entry.eligible = Object.fromEntries(['home', 'away'].map(side => [side, match.shootoutTeam(side).takers]));
              }
              entry.setups = null;
            }
          } else if (followed) {
            entry.match = new M.Match({ ...entry.setups, seed, rules: M.matchEngineRules(context),
              aiTactics: { home: !humans.has(home.id), away: !humans.has(away.id) } });
          } else {
            entry.quick = simulateQuick(state, fixture, entry);
            if (equilibrium) entry.setups = null;
          }
        } else if (humans.has(home.id) || humans.has(away.id)) entry.match = liveMatch(state, fixture, home, away, lineups, shortRest);
        else entry.quick = quickMatchOf(state, fixture, home, away, lineups, ratings);
      }
      return entry;
    });
    return { week: state.week, year: state.year, engine: revision, entries };
  }
  // Retoma uma rodada interrompida: o motor é determinístico (semente por partida), então refazer a
  // rodada e reaplicar as decisões do treinador no mesmo tick devolve exatamente o mesmo jogo.
  function resumeRound(state, log) {
    if (!log || log.year !== state.year || log.week !== state.week || state.complete) return null;
    const round = beginRound(state, log.engine || state.engine || M.ENGINE_VERSION);
    if (log.progress && (log.progress.length !== round.entries.length ||
        (log.subs != null && !round.entries[log.subs]?.match))) throw Error('O registro da rodada salva é incompatível.');
    for (const item of log.decisions || []) {
      if (!round.entries[item.entry]?.match || item.tick > (log.progress?.[item.entry]?.tick ?? log.entryTicks?.[item.entry] ?? log.tick)) {
        throw Error('O registro da rodada salva é incompatível.');
      }
    }
    round.entries.forEach((entry, index) => {
      if (!entry.match) return;
      for (const decision of (log.decisions || []).filter(item => item.entry === index)) {
        while (!entry.match.finished && entry.match.tick < decision.tick) entry.match.step();
        liveDecide(entry.match, decision.side, decision.change);
      }
      const tick = log.progress?.[index]?.tick ?? log.entryTicks?.[index] ?? log.tick ?? 0;
      while (!entry.match.finished && entry.match.tick < tick) entry.match.step();
    });
    return round;
  }
  // Fecha a rodada: termina as partidas ao vivo que faltarem e aplica resultados, tabelas, copas,
  // finanças, lesões e recuperação.
  function finishRound(state, round) {
    if (state.complete || round.week !== state.week || round.year !== state.year) throw Error('Esta rodada já foi encerrada.');
    const healing = new Set(Object.values(state.clubs).flatMap(club => club.players.filter(player => player.injury > 0).map(player => player.id)));
    const results = round.entries.map(entry => settleFixture(state, entry));
    const managed = new Set(state.coaches.map(coach => coach.clubId));
    for (const result of results) {
      if (result.forfeit) continue;
      const rows = resultPlayers(result) || {};
      for (const side of ['home','away']) {
        const club = state.clubs[result[side]];
        if (!club || !managed.has(club.id)) continue;
        const points = result.hg === result.ag ? 1 : (side === 'home' ? result.hg > result.ag : result.ag > result.hg) ? 3 : 0;
        club.formRun = [...(club.formRun || []), points].slice(-5);
        for (const player of club.players) {
          const minutes = rows[player.id]?.min || 0;
          player.formApps = minutes >= 20 ? Math.min(5,(player.formApps || 0)+1) : Math.max(0,(player.formApps || 0)-1);
          if (minutes > 0) {
            const quality = clamp(.8 + ((rows[player.id].rating || 6.5)-6)*.12,.75,1.2);
            const games = clamp(state.lastWeek*.65,16,42);
            humanDevelopment(state,player,4.1/games * Math.min(1,minutes/90) * quality * developmentAge(player.age));
          }
        }
      }
    }
    for (const result of results) if (!result.cup && !result.forfeit) { const invasion = pitchInvasion(state, result, result.hg, result.ag); if (invasion) result.invasion = invasion; }
    for (const result of results) if (!result.cup) updateTable(state, result);
    applyCupResults(state, results);
    for (const cup of Object.values(state.cups)) {
      if (cup.phases || cup.champion || (cup.weeks || [])[cup.stage] !== state.week) continue;
      const bracketSize = 2 ** Math.ceil(Math.log2(cup.teams.length));
      const next = cup.teams.slice(0, bracketSize - cup.teams.length);
      for (const result of results) if (result.comp === cup.id) {
        next.push(result.winner);
        const prize = Math.round((state.leagues[state.clubs[result.winner].country + '-1']?.tv || 300000 * MONEY) * (cup.id === 'MUN' ? 2 : .5) * 2 ** Math.min(cup.stage, 5) / 1000) * 1000;
        cash(state.clubs[result.winner], state.week, 'Copa · classificação (' + cup.name + ')', prize, 'premios');
      }
      cup.stage++;
      cup.teams = next;
      if (next.length === 1) {
        cup.champion = next[0];
        cash(state.clubs[cup.champion], state.week, 'Título · ' + cup.name, Math.round((state.leagues[state.clubs[cup.champion].country + '-1']?.tv || 300000 * MONEY) * (cup.id === 'MUN' ? 15 : 6) / 1000) * 1000, 'premios');
      }
    }
    for (const result of results) {
      const club = state.clubs[result.home];
      if (!club || club.guest || result.forfeit) continue;
      cash(club, state.week, 'Bilheteria · ' + result.crowd.toLocaleString('pt-BR') + ' torcedores', Math.round(result.crowd * ticketPrice(club)), 'bilheteria');
      club.occupancy = [...(club.occupancy || []), result.crowd / capacityOf(club)].slice(-5);
      if (club.sanction && --club.sanction.games <= 0) delete club.sanction;
      const screens = arenaGain(club, 'screen');
      if (screens > 0) cash(club, state.week, 'Telão e placas de LED', Math.round(result.crowd * .9 * TICKET_SCALE * screens), 'bilheteria');
      const extras = arenaIncome(club);
      if (extras > 0) cash(club, state.week, 'Lanchonetes, camarotes e loja', Math.round(result.crowd * extras * TICKET_SCALE), 'bilheteria');
    }
    for (const result of results) if (result.invasion) applyInvasion(state, result);
    roundEconomy(state, results);
    aiEconomy(state);
    reviewStaff(state);
    const playedThisWeek = new Set(results.filter(result => !result.forfeit).flatMap(result => [result.home, result.away]));
    const selectedPlayers = new Set([...playedThisWeek].filter(id => id.startsWith('sel:')).flatMap(id => teamOf(state, id)?.callup || []));
    const advanced = territorial(round.engine) || round.engine === MEASURED_EQUILIBRIUM || round.engine === EARLY_EQUILIBRIUM || round.engine === PREVIOUS_FOOTBALL;
    for (const club of Object.values(state.clubs)) {
      const benefits = staffBenefits(club);
      for (const player of club.players) {
        if (advanced && player.rehab > 0) player.rehab--;
        if (healing.has(player.id) && player.injury > 0) {
          healInjury(club, player);
          if (advanced && !player.injury) player.rehab = benefits.rehab;
        }
        const played = playedThisWeek.has(club.id) || selectedPlayers.has(player.id);
        if (advanced && player.matchLoad) player.matchLoad = Math.max(0, player.matchLoad - (played ? 27 : 48));
        // O ganho mínimo arredondado é 8, mesmo em reabilitação. Acima desse patamar
        // a recuperação satura sem gerar o perfil completo dos jogadores que não entraram.
        if (state.options?.onlineRelaxedFitness) {
          if (!played) player.fitness = Math.min(100, player.fitness + 14);
          else player.fitness = clamp(player.fitness + 3, 85, 100);
          continue;
        }
        if (player.fitness >= 92) { player.fitness = 100; continue; }
        const baseRecovery = (played ? 12 : 30) + benefits.energy;
        const recovery = baseRecovery * (0.85 + engineProfile(player).attributes.resistencia / 330) *
          (advanced && player.rehab ? .83 : 1);
        player.fitness = clamp(Math.round(player.fitness + recovery), 30, 100);
      }
    }
    if (fastCore(round.engine) || state.management && [POSITIONAL_FOOTBALL, TERRITORIAL_WITH_EDGE, TERRITORIAL_FAIR].includes(round.engine)) cpuMarket(state);
    youthGrowth(state);
    if (state.week === retireWeek(state)) announceRetirements(state);
    recordCareerStats(state, results);
    awardTitles(state);
    reviewOffices(state, results);
    if (state.week === state.lastWeek) closeOffices(state);
    feedRound(state, results);
    reviewCoaches(state, state.week === state.lastWeek);
    reviewManagers(state, state.week === state.lastWeek);
    state.results.push(...results);
    const human = humanTeams(state);
    state.engine = FOOTBALL_VERSION;
    state.latest = { week: state.week, matches: results.filter(result => human.has(result.home) || human.has(result.away)), total: results.length };
    state.news.unshift({ week: state.week, text: results.length + ' partidas disputadas.' });
    state.news = state.news.slice(0, 12);
    state.ready = [];
    state.activeCoach = 0;
    if (state.week === state.lastWeek) {
      payLeaguePrizes(state);
      for (const club of Object.values(state.clubs)) if (club.cashflow?.length) club.cashflow[club.cashflow.length - 1].budget = club.budget;
      state.complete = true;
      state.awards = { year: state.year, leagues: seasonAwards(state) };
    } else {
      state.week++;
      if (state.mundial && !state.cups.MUN && state.week === state.mundial.weeks[0]) createMundial(state);
      startPhases(state);
      if (state.cups.WC && state.week === nationOfferWeek(state)) state.coaches.forEach((coach, index) => offerNations(state, index));
    }
    if (state.offers?.length) refreshMarketOffers(state);
    if (state.news.length > 12) state.news.length = 12;
    return state.latest;
  }
  function simulateWeek(state) {
    prepareState(state);
    trainClubs(state);
    return finishRound(state, beginRound(state));
  }
  // A semana atual tem jogo de algum treinador humano (clube ou seleção)?
  function humanPlays(state) {
    const humans = humanTeams(state);
    return [...(fixtureIndex(state.fixtures).week.get(state.week) || []), ...cupFixtures(state)].some(fixture => humans.has(fixture.home) || humans.has(fixture.away));
  }
  // Simula de uma vez as semanas sem jogo humano, até o próximo jogo de algum treinador ou o fim da temporada.
  function skipQuietWeeks(state, limit = 300) {
    const weeks = [];
    while (!state.complete && weeks.length < limit && !humanPlays(state)) {
      weeks.push(state.week);
      simulateWeek(state);
      if (state.offers?.some(offer => offer.kind === 'incoming' && offer.created === weeks.at(-1))) break;
    }
    return weeks;
  }
  /* ---------- partida ao vivo (motor completo) ---------- */
  const highlightTypes = new Set(['goal', 'yellow', 'red', 'injury', 'sub', 'penalty_miss', 'goal_disallowed']);
  // Minuto oficial e tempo de jogo ("24'", "45+2'", "1º tempo"), como Match.minuteLabel do original.
  function liveClock(match) {
    const label = match.finished ? 'Fim de jogo' : match.phase === 'half_time'
      ? (match.period === 2 ? 'Antes da prorrogação' : 'Intervalo') : match.minuteLabel(match.tick);
    const extra = match.period > 2;
    const period = match.finished || match.phase === 'half_time' ? '' : extra ? (match.period - 2) + 'º tempo extra' : match.half + 'º tempo';
    const end = extra ? 120 : 90;
    return { label, half: match.half, period, progress: match.finished ? 1 : Math.min(1, match.elapsedMinute / end) };
  }
  const matchViews = new WeakMap();
  // O histórico do motor cresce durante a partida. Agrega apenas os eventos novos.
  // Mantém xG bruto separado para reproduzir exatamente o arredondamento do motor.
  function liveEventStats(match, cached) {
    const events = match.events;
    if (!cached || cached.source !== events || cached.count > events.length ||
        (cached.count && cached.last !== events[cached.count - 1])) {
      cached = { source: events, count: 0, last: null, stats: M.teamStatsFromEvents([]), xg: { home: 0, away: 0 } };
    }
    if (cached.count === events.length) return cached;
    const delta = events.slice(cached.count);
    const stats = M.teamStatsFromEvents(delta);
    for (const e of delta) if (e.type === 'shot' && (e.side === 'home' || e.side === 'away')) cached.xg[e.side] += Number(e.data?.xg ?? 0);
    for (const side of ['home', 'away']) {
      for (const key of Object.keys(stats[side])) if (key !== 'xg') cached.stats[side][key] += stats[side][key];
      cached.stats[side].xg = Math.round(cached.xg[side] * 100) / 100;
    }
    cached.count = events.length; cached.last = events.at(-1);
    return cached;
  }
  function liveView(match) {
    const cached = matchViews.get(match);
    if (cached?.tick === match.tick && cached.source === match.events && cached.events === match.events.length && cached.last === match.events.at(-1)) return cached.view;
    const aggregates = liveEventStats(match, cached?.aggregates), stats = aggregates.stats;
    const total = match.possession.home + match.possession.away;
    const halfEnd = match.periodStarts?.[1] || 0;
    const extra = match.periodStarts?.slice(2) || [];
    const side = key => ({ goals: match.score[key], possession: total ? Math.round(match.possession[key] / total * 100) : 50, shots: stats[key].shots, onTarget: stats[key].shotsOnTarget,
      offTarget: Math.max(0, stats[key].shots - stats[key].shotsOnTarget), tackles: stats[key].tackles, passErrors: stats[key].passes - stats[key].passesCompleted,
      xg: stats[key].xg, corners: stats[key].corners, fouls: stats[key].fouls, yellows: stats[key].yellows, reds: stats[key].reds });
    const periodKey = [halfEnd, ...extra].join('|');
    const reusable = cached?.source === match.events && cached.events <= match.events.length &&
      (!cached.events || cached.last === match.events[cached.events - 1]) && cached.periodKey === periodKey;
    const previous = reusable ? cached.view.highlights : [];
    const additions = match.events.slice(reusable ? cached.events : 0).filter(event => highlightTypes.has(event.type) && event.side).map(event => {
      const when = clockOf(event.tick, halfEnd, extra);
      return { type: event.type, side: event.side, minute: when.minute, label: when.label, half: when.half || (!halfEnd || event.tick < halfEnd ? 1 : 2), name: (match.player(event.player)?.name || '') + (event.data?.ownGoal ? ' (contra)' : ''), other: event.other ? match.player(event.other)?.name || '' : '' };
    });
    const highlights = additions.length ? previous.concat(additions) : previous;
    const view = { clock: liveClock(match), home: side('home'), away: side('away'),
      possession: total ? Math.round(match.possession.home / total * 100) : 50, highlights };
    matchViews.set(match, { tick: match.tick, events: match.events.length, source: match.events, last: match.events.at(-1), periodKey, aggregates, view });
    return view;
  }
  // Atletas em campo e no banco de um lado, com a energia do momento (tela de substituição).
  const liveRatings = new WeakMap();
  function liveSquad(match, side) {
    const team = match.teams[side];
    const shape = M.FORMATIONS[team.tactic.formation];
    // Nota ao vivo (0 a 10), pela mesma conta da nota final do motor sobre os lances até agora.
    let ratings = liveRatings.get(match);
    if (!ratings || ratings.tick !== match.tick || ratings.events !== match.events.length) {
      ratings = { tick: match.tick, events: match.events.length, stats: M.playerStatsFromEvents(match) };
      liveRatings.set(match, ratings);
    }
    const { stats } = ratings;
    // Em campo, cada jogador fica na vaga da grade da Escalação; as vagas sem ninguém aparecem para receber um titular.
    const keys = formationKeys(team.tactic.formation, !match.rules.football?.positionAware) || [];
    const spots = Object.fromEntries(gridSlots(keys, gradeEmpty(team.tactic.formation)).map(slot => [slot.key, slot]));
    const onPitch = match.onPitch(side).filter(state => !state.sentOff).map(state => {
      const spot = spots[keys[state.slot]];
      return { id: state.id, slot: state.slot, key: keys[state.slot] || '', x: spot?.x ?? shape[state.slot]?.x ?? 50, y: spot?.y ?? shape[state.slot]?.y ?? 50, slotPos: shape[state.slot]?.position,
        condition: Math.round(state.condition), injured: state.injured, yellow: state.yellow, role: team.roles[state.slot], order: team.tactic.playerOrders?.[state.id],
        player: team.byId.get(state.id), rating: stats[state.id]?.rating ?? 6 };
    });
    // Vaga de expulso continua no desenho do time e fica livre para receber um titular (ex.: outro jogador vira lateral).
    const taken = new Set(onPitch.map(item => item.key));
    const free = keys.length ? GRID.filter(slot => !keys.includes(slot.key) || !taken.has(slot.key)).map(({ key, label, x, y }) => ({ key, label, x, y, vacant: keys.includes(key) })) : [];
    const bench = match.bench(side).map(player => ({ id: player.id, player, condition: Math.round(player.condition) }));
    return { onPitch, free, bench, subsLeft: match.subsLeft(side), ai: team.ai, formation: team.tactic.formation, mentality: team.tactic.mentality, style: team.tactic.style,
      instructions: match.pending(side).findLast(d => d.type === 'instructions')?.value || team.instructions,
      freedom: match.pending(side).findLast(d => d.type === 'freedom')?.value || team.tactic.freedom || 2, pending: match.pending(side) };
  }
  // Decisões do treinador humano durante o jogo (aplicadas pelo motor na parada seguinte, se preciso).
  function liveDecide(match, side, change) {
    const team = match.teams[side];
    if (!team) throw Error('Lado inválido.');
    if (match.finished) throw Error('A partida já terminou.');
    if ('assistant' in change) { team.ai = Boolean(change.assistant); return; }
    if (change.sub) {
      if (match.subsLeft(side) - match.pending(side).filter(d => d.type === 'sub').length <= 0) throw Error('Sem substituições restantes.');
      match.submit(side, { type: 'sub', outId: change.sub.out, inId: change.sub.in });
      return;
    }
    // Troca de posição entre dois titulares (arrastar um sobre o outro no campo): vale na hora, sem gastar substituição.
    if (change.swap) {
      const problem = match.swapPositions(side, change.swap[0], change.swap[1]);
      if (problem) throw Error(problem + '.');
      return;
    }
    // Titular levado para uma vaga livre da grade (como na Escalação): a formação vira a da grade nova, sem mexer nos outros.
    if (change.place) {
      const { id, key, immediate } = change.place;
      const keys = formationKeys(team.tactic.formation, !match.rules.football?.positionAware);
      if (!keys || !GRID_KEY[key]) throw Error('Vaga inválida.');
      const byKey = {};
      for (const state of match.onPitch(side)) if (!state.sentOff && keys[state.slot]) byKey[keys[state.slot]] = state.id;
      if (keys.includes(key) && byKey[key]) throw Error('Essa vaga já está ocupada.');
      const from = Object.keys(byKey).find(slot => byKey[slot] === id);
      if (!from) throw Error('O jogador não está em campo.');
      // Goleiro expulso: um jogador de linha pode ir para o gol vazio.
      if (from === 'gol' || (key === 'gol' && byKey.gol)) throw Error('O goleiro fica no gol: troque de posição com outro jogador.');
      delete byKey[from]; byKey[key] = id;
      // Vaga vazia do próprio desenho (expulso): só o jogador muda de lugar e a vaga dele fica vazia.
      const ordered = gridOrder(keys.includes(key) ? keys : keys.map(slot => slot === from ? key : slot));
      const decision = { type: 'formation', value: gridFormation(ordered, ordered.filter(slot => !byKey[slot])), lineup: ordered.map(slot => byKey[slot] || '') };
      if (immediate) {
        const problem = match.placeFormation(side, decision);
        if (problem) throw Error(problem + '.');
        return;
      }
      if (match.phase === 'half_time') {
        const problem = match.prepareInterval(side, decision);
        if (problem) throw Error(problem + '.');
        return;
      }
      match.submit(side, decision);
      return;
    }
    if ('freedom' in change) {
      if (![1, 2, 3].includes(change.freedom)) throw Error('Liberdade criativa inválida.');
      match.submit(side, { type: 'freedom', value: change.freedom });
      return;
    }
    if (change.role) {
      const { playerId, role } = change.role;
      const player = match.onPitch(side).find(item => item.id === playerId);
      const position = player && M.FORMATIONS[team.tactic.formation][player.slot]?.position;
      if (!position || (role && (!Object.hasOwn(M.ROLES, role) || !M.ROLES[role].positions.includes(position)))) throw Error('Função inválida para a posição.');
      const move = { type: 'role', playerId, role };
      if (match.phase === 'half_time') {
        const problem = match.prepareInterval(side, move);
        if (problem) throw Error(problem + '.');
      } else match.submit(side, move);
      return;
    }
    if (change.individual) {
      const { playerId, order } = change.individual;
      const player = team.byId.get(playerId);
      const slot = match.onPitch(side).find(item => item.id === playerId);
      const position = slot && M.FORMATIONS[team.tactic.formation][slot.slot]?.position;
      if (!player || !position || (order !== null && (!M.isPlayerOrder(order) || !M.fitsOrder(order, player.position) || !M.fitsOrder(order, position)))) throw Error('Instrução individual inválida.');
      match.submit(side, { type: 'individual', playerId, order });
      return;
    }
    if (change.formation) {
      if (!M.FORMATIONS[change.formation]) throw Error('Formação inválida.');
      // Mesmo encaixe do "melhor 11" do BRASFC, só com quem está em campo (vagas de expulsos ficam vazias).
      const squad = match.onPitch(side).filter(state => !state.sentOff).map(state => {
        const player = team.byId.get(state.id);
        return { ...player, overall: M.computeOverall(player.attributes, player.position), potential: 0, age: player.age || 25, condition: state.condition };
      });
      const decision = { type: 'formation', value: change.formation, lineup: M.bestEleven(change.formation, squad) };
      // No intervalo a formação vale na hora: o campo já mostra as vagas novas e as trocas de posição feitas depois não são desfeitas na volta.
      if (match.phase === 'half_time') {
        const problem = match.prepareInterval(side, decision);
        if (problem) throw Error(problem + '.');
        return;
      }
      match.submit(side, decision);
      return;
    }
    if (change.mentality) { match.submit(side, { type: 'mentality', value: change.mentality }); return; }
    if (change.style) { match.submit(side, { type: 'style', value: change.style }); return; }
    const instructions = { ...(match.pending(side).findLast(d => d.type === 'instructions')?.value || team.instructions) };
    if (change.intensity) {
      const base = M.presetInstructions(team.tactic.mentality, team.tactic.style);
      const step = change.intensity === 'Alta' ? 1 : change.intensity === 'Baixa' ? -1 : 0;
      instructions.pressao = clamp(base.pressao + step, 1, 5);
      instructions.agressividade = clamp(base.agressividade + step, 1, 5);
    }
    if (change.corridor) instructions.corredor = change.corridor;
    match.submit(side, { type: 'instructions', value: M.sanitizeInstructions(change.instructions, instructions) });
  }
  // Turnos em ordem: cada treinador confirma; o último dispara a rodada. Com { live: true } a rodada
  // volta montada para ser jogada ao vivo (a carreira só muda em finishRound).
  function submitTurn(state, options = {}) {
    if (state.complete) throw Error('A temporada já terminou.');
    if (state.liveLog) throw Error('Conclua a rodada em andamento.');
    const coach = state.coaches[state.activeCoach];
    if (!coach || turnDone(state, state.activeCoach)) throw Error('Este treinador já apresentou o time.');
    const key = turnKey(state, state.activeCoach);
    ensureCareerFields(state);
    // Os dias até a partida passam quando o treinador entrega o time; os clubes da CPU treinam com o último.
    if (coach.clubId) trainClub(state, state.clubs[coach.clubId], true);
    if (state.ready.length + 1 === state.coaches.length) {
      trainClubs(state);
      const round = beginRound(state);
      if (options.live) return { round };
      return finishRound(state, round);
    }
    state.ready.push(key);
    state.activeCoach++;
    return null;
  }
  /* ---------- Melhores do campeonato (votação de fim de temporada) ----------
     Para cada liga da carreira: craque, artilheiro, revelação (até 21 anos), melhor goleiro, melhor técnico e a
     seleção do campeonato. Os votos saem do desempenho (nota média, gols, assistências, jogos e campanha do time),
     com um pouco de opinião dos jurados. Fica guardado com nomes, para a História não depender do elenco atual. */
  const AWARD_SECTOR = { GOL: 'GOL', LD: 'DEF', ZAG: 'DEF', LE: 'DEF', VOL: 'MEI', MC: 'MEI', MEI: 'MEI', PD: 'ATA', PE: 'ATA', ATA: 'ATA' };
  function seasonAwards(state) {
    const out = {};
    for (const league of Object.values(state.leagues || {})) {
      const ids = Object.keys(league.table || {});
      if (ids.length < 4) continue;
      const rows = sortTable(league.table, state.clubs, league.rulesEdition).map(row => row.id);
      const place = new Map(rows.map((id, i) => [id, i]));
      const games = Math.max(...ids.map(id => league.table[id].games || 0), (ids.length - 1) * 2);
      const minApps = Math.max(3, Math.round(games * .4));
      const pool = ids.flatMap(id => (state.clubs[id]?.players || []).map(player => ({ player, club: state.clubs[id] })))
        .filter(({ player }) => (player.apps || 0) >= minApps);
      if (pool.length < 11) continue;
      const rng = random(state.seed + '|premios|' + state.year + '|' + league.id);
      const rating = player => (player.ratingSum || 0) / Math.max(1, player.apps);
      const teamBonus = club => (1 - place.get(club.id) / ids.length) * .6;
      const score = ({ player, club }) => rating(player) * 1.6 + (player.goals || 0) * .12 + (player.assists || 0) * .08 + teamBonus(club);
      const entry = ({ player, club }, value) => ({ id: player.id, name: player.name, club: club.name, clubId: club.id, pos: player.pos || player.position, age: player.age,
        goals: player.goals || 0, assists: player.assists || 0, apps: player.apps || 0, rating: Math.round(rating(player) * 10) / 10, value });
      // Três finalistas por prêmio; os votos são proporcionais ao desempenho com um pouco de sorte dos jurados.
      const ballot = (list, valueOf) => {
        const top = [...list].sort((a, b) => valueOf(b) - valueOf(a) || a.player.id.localeCompare(b.player.id)).slice(0, 3);
        if (!top.length) return null;
        const floor = Math.min(...top.map(valueOf));
        const weights = top.map(item => Math.max(.2, valueOf(item) - floor + .6) * (.85 + rng() * .3));
        const total = weights.reduce((sum, value) => sum + value, 0);
        const nominees = top.map((item, i) => ({ ...entry(item, Math.round(valueOf(item) * 10) / 10), votes: Math.round(weights[i] / total * 1000) / 10 }))
          .sort((a, b) => b.votes - a.votes);
        return { nominees };
      };
      const sector = player => AWARD_SECTOR[player.pos] || player.position;
      const scorers = [...pool].sort((a, b) => (b.player.goals || 0) - (a.player.goals || 0) || rating(b.player) - rating(a.player)).slice(0, 3);
      const awards = {
        craque: ballot(pool, score),
        artilheiro: scorers.length ? { nominees: scorers.map(item => ({ ...entry(item, item.player.goals || 0), votes: null })) } : null,
        revelacao: ballot(pool.filter(({ player }) => player.age <= 21), score),
        goleiro: ballot(pool.filter(({ player }) => player.position === 'GOL'), item => rating(item.player) * 2 + teamBonus(item.club))
      };
      // Melhor técnico: campanha acima do esperado pela força do elenco, com peso para o título.
      const strengthRank = [...ids].sort((a, b) => (state.clubs[b].strength || 0) - (state.clubs[a].strength || 0));
      const coaches = ids.map(id => {
        const club = state.clubs[id], coach = state.coaches.find(entry => entry.clubId === id);
        const name = coach?.name || club.manager?.name;
        if (!name) return null;
        const over = strengthRank.indexOf(id) - place.get(id), champion = (league.champion || rows[0]) === id;
        return { name, club: club.name, clubId: id, human: Boolean(coach), place: place.get(id) + 1, value: over + (champion ? 4 : 0) + (ids.length - place.get(id)) * .25 };
      }).filter(Boolean).sort((a, b) => b.value - a.value).slice(0, 3);
      if (coaches.length) {
        const floor = Math.min(...coaches.map(c => c.value));
        const weights = coaches.map(c => Math.max(.2, c.value - floor + 1) * (.85 + rng() * .3)), total = weights.reduce((a, b) => a + b, 0);
        awards.tecnico = { nominees: coaches.map((c, i) => ({ ...c, value: Math.round(c.value * 10) / 10, votes: Math.round(weights[i] / total * 1000) / 10 })).sort((a, b) => b.votes - a.votes) };
      }
      // Seleção do campeonato: 1 goleiro, 4 defensores, 3 meias e 3 atacantes pela nota.
      const team = [];
      for (const [group, count] of [['GOL', 1], ['DEF', 4], ['MEI', 3], ['ATA', 3]]) {
        team.push(...pool.filter(({ player }) => sector(player) === group).sort((a, b) => score(b) - score(a)).slice(0, count).map(item => ({ ...entry(item, Math.round(score(item) * 10) / 10), sector: group })));
      }
      awards.selecao = team;
      out[league.id] = { name: (state.definitions[league.country]?.name || league.country) + ' · ' + league.name, champion: state.clubs[league.champion || rows[0]]?.name || '', awards };
    }
    return out;
  }
  // Evolução: cada jogador tem um teto (definido uma vez) e um ritmo próprio. Jovens se aproximam do teto mais
  // rápido quando jogam; no auge a força oscila pouco; veteranos caem aos poucos. Ninguém passa do teto.
  function peakOf(player) {
    if (Number.isFinite(player.peak)) return player.peak;
    if (Number.isFinite(player.ceiling)) return (player.peak = Math.max(player.skill, player.ceiling));
    const luck = hash(player.id + '|teto') % 1000 / 1000;
    const talent = clamp(((player.potential ?? 5) - 3) / 5, 0, 1);
    const span = player.age <= 19 ? 13 : player.age <= 21 ? 10 : player.age <= 23 ? 6 : player.age <= 26 ? 3 : 1;
    return (player.peak = clamp(player.skill + Math.round(span * (.2 + .45 * talent + .4 * luck)), player.skill, 96));
  }
  function seasonGrowth(state, player) {
    const room = peakOf(player) - player.skill, age = player.age;
    const rng = random(state.seed + '|evolucao|' + state.year + '|' + player.id);
    const minutes = player.seasonMinutes ?? player.apps * 70;
    // Ritmo do atleta: uns explodem cedo, outros demoram (0,7 a 1,3).
    const pace = .7 + hash(player.id + '|ritmo') % 61 / 100;
    if (age <= 23) {
      const play = minutes >= 1800 ? 1.1 : minutes >= 900 ? .9 : minutes >= 300 ? .7 : age <= 19 ? .55 : .35;
      const expected = room * (age <= 19 ? .28 : age <= 21 ? .24 : .2) * pace * play;
      return clamp(Math.floor(expected + rng() * 1.3 - .15), -1, Math.max(0, Math.min(3, room)));
    }
    const roll = rng();
    if (age <= 28) return room > 0 && roll < .25 + room * .08 ? 1 : roll > .94 ? -1 : 0;
    if (age <= 31) return room > 0 && roll < .08 ? 1 : roll > .72 ? -1 : 0;
    if (age <= 33) return roll < .2 ? -2 : roll < .75 ? -1 : 0;
    return roll < .35 ? -3 : roll < .85 ? -2 : -1;
  }
  function nextSeason(state) {
    if (!state.complete) throw Error('Conclua a temporada para avançar.');
    const { rankings, moves } = seasonMoves(state);
    state.management ||= 1;
    state.financeEdition = 1;
    nationCache.delete(state);
    const champions = rankings.map(({ league, rows }) => ({ competition: state.definitions[league.country].name + ' · ' + league.name,
      club: state.clubs[league.champion || rows[0].id].name }));
    for (const cup of Object.values(state.cups)) {
      if (cup.champion && !cup.league && teamOf(state, cup.champion)) champions.push({ competition: cup.name, club: teamOf(state, cup.champion).name, kind: cup.kind || 'copa' });
    }
    const archive = rankings.map(({ league, rows }) => {
      const record = field => rows.reduce((best, row) => !best || row[field] > best[field] ? row : best, null);
      const mostPoints = record('points'), mostGoals = record('gf');
      return { id: league.id, name: league.name, edition: league.rulesEdition || 'legacy',
        champion: league.champion || rows[0].id,
        rows: rows.map(({ id, points, wins, draws, losses, gf, ga }) => [id, points, wins, draws, losses, gf, ga]),
        records: { points: [mostPoints.id, mostPoints.points], goals: [mostGoals.id, mostGoals.gf] } };
    });
    // Vagas continentais da próxima temporada: ordem de cada país e campeões das copas continentais.
    state.orders = qualificationOrders(state);
    state.holders = Object.fromEntries(Object.values(CONTINENTAL).flatMap(conf => [conf.main, conf.second]).filter(id => id && state.cups[id]?.champion).map(id => [id, state.cups[id].champion]));
    const awards = state.awards?.year === state.year ? state.awards.leagues : seasonAwards(state);
    delete state.awards;
    state.history.unshift({ year: state.year, champions, archive, ...(Object.keys(awards).length ? { awards } : {}),
      movements: [...moves].map(([id, move]) => [id, state.clubs[id].division, move.division]),
      qualification: state.orders });
    moves.forEach((move, id) => { state.clubs[id].division = move.division; });
    returnLoans(state);
    retirePlayers(state);
    settlePrecontracts(state);
    expireContracts(state);
    pruneFreeAgents(state);
    for (const club of Object.values(state.clubs)) {
      club.lastTrainingWeek = 0;
      delete club.formRun;
      for (const player of club.players) {
        if (player.apps) {
          player.record ||= { goals: 0, assists: 0, seasons: 0, bestGoals: 0 };
          player.record.goals += player.goals;
          player.record.assists += player.assists;
          player.record.seasons++;
          player.record.bestGoals = Math.max(player.record.bestGoals, player.goals);
        }
        player.age++;
        const growth = seasonGrowth(state, player);
        player.skill = clamp(player.skill + (player.devYear === state.year ? Math.min(0,growth) : growth), 32, Math.max(player.skill, 96));
        delete player.devYear; delete player.devGain; delete player.devXP; delete player.formApps;
        player.fitness = 100;
        delete player.tg;
        Object.assign(player, { goals: 0, assists: 0, apps: 0, seasonMinutes: 0, ratingSum: 0, yellows: 0, ban: 0, cupBans: {}, cupYellows: {} });
        delete player.signed;
      }
      club.book = {};
      club.cashflow = [];
    }
    state.year++;
    state.marketDeclined = {};
    youthSeason(state);
    refillSquads(state);
    staffSeason(state);
    rotateGuests(state);
    state.latest = null;
    arrangeSeason(state);
    refreshMarketOffers(state);
    seasonOffices(state);
    seasonBudgets(state);
    if (state.transferList?.length) state.transferList = state.transferList.filter(({ clubId, playerId }) =>
      state.clubs[clubId]?.players.some(player => player.id === playerId && marketEligible(player)));
    return state;
  }
  /* ---------- Centro de Treinamento (CT) ----------
     Três profissionais por clube (club.staff), um plano de treinos por dia entre as partidas (club.ct.plan) e a
     recuperação das lesões em dias. Cada clube treina uma única vez por rodada: club.lastTrainingWeek é a trava. */
  const staffRoles = { medico: 'Médico', fisico: 'Preparador físico', auxiliar: 'Auxiliar técnico' };
  const STAFF_PAY = [0, 2000, 5000, 12000, 30000, 70000].map(pay => pay * MONEY);
  const MONTH_ROUNDS = 4, STAFF_POOL = 8, STAFF_POOL_MAX = 14;
  const STAFF_NAMES = {
    BRA: [['André', 'Marcelo', 'Rogério', 'Fábio', 'Cláudio', 'Renato', 'Paulo', 'Leandro'], ['Camila', 'Patrícia', 'Renata', 'Juliana', 'Luciana', 'Beatriz'], ['Nogueira', 'Teixeira', 'Barros', 'Figueiredo', 'Cardoso', 'Moreira', 'Peixoto', 'Siqueira']],
    ARG: [['Gustavo', 'Hernán', 'Pablo', 'Marcelo', 'Sergio'], ['Lucía', 'Valeria', 'Carolina', 'Florencia'], ['Benítez', 'Quiroga', 'Luna', 'Ferreyra', 'Godoy', 'Ledesma']],
    URU: [['Álvaro', 'Martín', 'Fernando', 'Óscar'], ['Natalia', 'Cecilia', 'Verónica'], ['Olivera', 'Pereyra', 'Silveira', 'Techera', 'Cabrera']],
    POR: [['Nuno', 'Vítor', 'Tiago', 'Henrique'], ['Inês', 'Marta', 'Catarina'], ['Carvalho', 'Pinheiro', 'Antunes', 'Lourenço', 'Vieira']],
    ESP: [['Javier', 'Álvaro', 'Raúl', 'Ignacio'], ['Marta', 'Elena', 'Nuria'], ['Navarro', 'Iglesias', 'Molina', 'Serrano', 'Pascual']],
    ITA: [['Paolo', 'Stefano', 'Marco', 'Roberto'], ['Chiara', 'Elena', 'Francesca'], ['Moretti', 'Galli', 'Ferrari', 'Marchetti', 'Bianchi']],
    ENG: [['James', 'Andrew', 'Peter', 'Simon'], ['Emma', 'Sarah', 'Rachel'], ['Turner', 'Hughes', 'Bennett', 'Parker', 'Whitmore']],
    FRA: [['Laurent', 'Julien', 'Mathieu', 'Olivier'], ['Claire', 'Sophie', 'Hélène'], ['Lefèvre', 'Girard', 'Roussel', 'Fontaine', 'Mercier']],
    GER: [['Stefan', 'Markus', 'Jürgen', 'Tobias'], ['Katrin', 'Anna', 'Julia'], ['Hoffmann', 'Richter', 'Vogel', 'Lehmann', 'Krüger']],
    NED: [['Jeroen', 'Pieter', 'Wouter', 'Ruud'], ['Sanne', 'Femke', 'Marieke'], ['Visser', 'Smit', 'Dekker', 'van Dijk', 'Mulder']]
  };
  const staffStars = (club, role) => club?.staff?.[role]?.stars || 0;
  // Tudo o que a comissão muda no jogo sai daqui: a simulação e as telas leem os mesmos números.
  function staffBenefits(club) {
    const doctor = staffStars(club, 'medico'), fitness = staffStars(club, 'fisico'), assistant = staffStars(club, 'auxiliar');
    const conditioning = clamp(club?.ct?.cond || 0, 0, 100);
    return {
      healing: 1 + doctor * .1, rehab: doctor >= 3 ? 1 : 2,
      energy: fitness * .9, recovery: 1 + fitness * .08,
      wear: (1 - fitness * .02) * (1 - conditioning * .0012), risk: (1 - fitness * .07) * (1 - conditioning * .0015),
      training: 1 + assistant * .12, chemistry: 1 + assistant * .08
    };
  }
  function staffPerRound(member) { return member ? Math.round(member.salary / MONTH_ROUNDS) : 0; }
  function staffCost(club) { return Object.keys(staffRoles).reduce((sum, role) => sum + staffPerRound(club.staff?.[role]), 0); }
  // Nome que ninguém mais usa na carreira (clubes e mercado). Esgotadas as combinações do país, entra um segundo sobrenome.
  function staffName(state, names, families, first, last) {
    const used = new Set(state.staffMarket.list.map(member => member.name));
    for (const club of Object.values(state.clubs)) for (const member of Object.values(club.staff || {})) if (member?.name) used.add(member.name);
    const size = families.length, total = names.length * size, start = first * size + last;
    for (let extra = 0; extra < size; extra++) for (let i = 0; i < total; i++) {
      const at = (start + i) % total, family = at % size;
      const name = names[Math.floor(at / size)] + ' ' + families[family] + (extra ? ' ' + families[(family + extra) % size] : '');
      if (!used.has(name)) return name;
    }
    return names[first] + ' ' + families[last];
  }
  function staffMember(state, role, stars, home) {
    const serial = state.staffMarket.next++, id = 'ct-' + serial;
    const rng = random(state.seed + '|comissao|' + id);
    const codes = Object.keys(STAFF_NAMES);
    const nat = STAFF_NAMES[home] && rng() < .6 ? home : codes[Math.floor(rng() * codes.length)];
    const [men, women, families] = STAFF_NAMES[nat];
    const sex = rng() < .35 ? 'f' : 'm', names = sex === 'f' ? women : men;
    const first = Math.floor(rng() * names.length), last = Math.floor(rng() * families.length);
    const member = { id, role, name: staffName(state, names, families, first, last), sex,
      age: 29 + stars * 2 + Math.floor(rng() * 24), nat, stars, salary: Math.round(STAFF_PAY[stars] * (.85 + rng() * .3) / 100) * 100 };
    // Retrato de 1 a 6 (ímpares: mais jovens; pares: mais velhos). Fica com a pessoa, mesmo quando ela envelhece.
    member.look = serial % 3 * 2 + (member.age < 46 ? 1 : 2);
    return member;
  }
  // Nível que cabe na folha do clube: a comissão inteira fica perto de 4,5% da folha típica.
  function staffLevel(club) {
    const limit = typicalPayroll(club) * .045;
    let stars = 1;
    while (stars < 5 && STAFF_PAY[stars + 1] / MONTH_ROUNDS * 3 <= limit) stars++;
    return stars;
  }
  function fillStaffMarket(state) {
    const list = state.staffMarket.list;
    for (const role of Object.keys(staffRoles)) {
      const group = list.filter(member => member.role === role);
      while (group.length > STAFF_POOL_MAX) list.splice(list.indexOf(group.shift()), 1);
      while (group.length < STAFF_POOL) {
        const roll = random(state.seed + '|mercado-ct|' + state.staffMarket.next)();
        const cheap = group.some(member => member.stars <= 2);
        const member = staffMember(state, role, !cheap || roll < .16 ? 1 : roll < .42 ? 2 : roll < .7 ? 3 : roll < .89 ? 4 : 5);
        group.push(member);
        list.push(member);
      }
    }
  }
  // Saves anteriores: os níveis 1 a 3 do médico e do preparador viram vaga aberta, 3 ou 4 estrelas.
  function ensureTrainingCentre(state) {
    const started = Boolean(state.fixtures);
    state.staffMarket ||= { next: 1, list: [] };
    const humans = new Set(state.coaches.map(coach => coach.clubId));
    for (const club of Object.values(state.clubs)) {
      if (club.guest) continue;
      if (club.ct) continue;
      const old = club.staff || {};
      club.ct = { plan: {}, cond: 40 };
      club.staff = { medico: null, fisico: null, auxiliar: null };
      const level = staffLevel(club);
      for (const role of Object.keys(staffRoles)) {
        let stars;
        if (started && humans.has(club.id)) stars = { 2: 3, 3: 4 }[old[role]] || 0;
        else {
          const roll = random(state.seed + '|equipe|' + club.id + '|' + role)();
          stars = clamp(level + (roll < .3 ? -1 : roll > .92 ? 1 : 0), 1, 5);
        }
        if (stars) club.staff[role] = staffMember(state, role, stars, club.country);
      }
    }
    if (!state.staffMarket.list.length) fillStaffMarket(state);
  }
  function staffClub(state, clubId, role) {
    const club = state.clubs[clubId];
    if (!club || club.guest) throw Error('Clube inválido.');
    if (state.complete) throw Error('A temporada terminou. Mude o CT depois da virada.');
    if (role !== undefined && !Object.hasOwn(staffRoles, role)) throw Error('Função inválida.');
    return club;
  }
  function refreshInjuries(club) {
    const { healing } = staffBenefits(club);
    for (const player of club.players) if (player.injury > 0) player.injury = injuryRounds(player.inj = injuryOf(player), healing);
  }
  function dismissStaff(state, club, role) {
    const member = club.staff[role];
    cash(club, state.week, 'Rescisão · ' + member.name, -member.salary, 'staff');
    club.staff[role] = null;
    state.staffMarket.list.push(member);
    return member;
  }
  // Contratar já substitui o ocupante do cargo, que recebe um mês de rescisão e volta ao mercado.
  function hireStaff(state, clubId, staffId) {
    const club = staffClub(state, clubId);
    const member = state.staffMarket.list.find(entry => entry.id === staffId);
    if (!member) throw Error('Esse profissional não está mais disponível.');
    const current = club.staff[member.role];
    if (club.budget < (current?.salary || 0) + member.salary * 2) throw Error('É preciso ter em caixa a rescisão atual e dois meses do novo salário.');
    if (current) dismissStaff(state, club, member.role);
    state.staffMarket.list.splice(state.staffMarket.list.indexOf(member), 1);
    club.staff[member.role] = member;
    if (member.role === 'medico') refreshInjuries(club);
    return { member, replaced: current || null };
  }
  function fireStaff(state, clubId, role) {
    const club = staffClub(state, clubId, role);
    if (!club.staff[role]) throw Error('O cargo já está vago.');
    const member = dismissStaff(state, club, role);
    if (role === 'medico') refreshInjuries(club);
    return member;
  }
  // Diretoria da CPU: corta o que não cabe no caixa, preenche vagas e, às vezes, melhora um cargo.
  function cpuStaff(state, club) {
    const list = state.staffMarket.list, level = staffLevel(club);
    const rng = random(state.seed + '|gestao-ct|' + state.year + '|' + state.week + '|' + club.id);
    for (const role of Object.keys(staffRoles)) {
      const current = club.staff[role];
      if (current && club.budget < 0 && current.stars > 1 && rng() < .5) dismissStaff(state, club, role);
      const ceiling = club.budget < 0 ? 1 : level;
      const held = club.staff[role];
      if (held && !(held.stars < ceiling && club.budget > held.salary + STAFF_PAY[ceiling] * 6 && rng() < .2)) continue;
      const pick = list.filter(entry => entry.role === role && entry.stars <= ceiling && entry.stars > (held?.stars || 0))
        .sort((a, b) => b.stars - a.stars || a.salary - b.salary)[0];
      if (pick && club.budget >= (held?.salary || 0) + pick.salary * 2) hireStaff(state, club.id, pick.id);
      else if (!held) club.staff[role] = staffMember(state, role, 1, club.country);
    }
  }
  // Uma vez por mês (4 rodadas) parte dos livres sai do mercado e chegam outros.
  function reviewStaff(state) {
    if (state.week % MONTH_ROUNDS) return;
    const humans = new Set(state.coaches.map(coach => coach.clubId));
    for (const club of Object.values(state.clubs)) if (club.ct && !club.guest && !humans.has(club.id)) cpuStaff(state, club);
    state.staffMarket.list = state.staffMarket.list.filter(member => random(state.seed + '|saida-ct|' + state.year + '|' + state.week + '|' + member.id)() > .3);
    fillStaffMarket(state);
  }
  function staffSeason(state) {
    const humans = new Set(state.coaches.map(coach => coach.clubId));
    const leaves = member => member.age >= 70 || (member.age >= 64 && random(state.seed + '|aposentadoria-ct|' + state.year + '|' + member.id)() < .3);
    state.staffMarket.list = state.staffMarket.list.filter(member => { member.age++; return !leaves(member); });
    for (const club of Object.values(state.clubs)) {
      if (club.guest || !club.ct) continue;
      club.ct.plan = {};
      delete club.ct.last;
      for (const role of Object.keys(staffRoles)) {
        const member = club.staff[role];
        if (!member) continue;
        member.age++;
        if (!leaves(member)) continue;
        club.staff[role] = null;
        if (humans.has(club.id)) state.news.unshift({ week: 1, text: member.name + ' (' + staffRoles[role].toLowerCase() + ') se aposentou. O cargo no ' + club.name + ' está vago.' });
        else club.staff[role] = staffMember(state, role, Math.max(1, Math.min(member.stars, staffLevel(club))), club.country);
      }
    }
    fillStaffMarket(state);
  }

  /* Lesões: o diagnóstico guarda os dias de tratamento; player.injury continua em rodadas, que é o que o resto do jogo usa. */
  const INJURY_KINDS = [
    ['Pancada no tornozelo', 'Contratura na coxa', 'Entorse leve no tornozelo', 'Contusão no joelho', 'Dor lombar'],
    ['Distensão na coxa', 'Entorse no tornozelo', 'Estiramento na panturrilha', 'Lesão na virilha'],
    ['Lesão muscular na coxa', 'Entorse no joelho', 'Lesão no ligamento do tornozelo', 'Fissura no pé']
  ];
  const HEAL_DAYS = 7;
  function injuryRounds(inj, healing = 1) { return inj.left > 0 ? Math.max(1, Math.ceil(inj.left / (HEAL_DAYS * healing) - 1e-9)) : 0; }
  // Lesão de save antigo (só rodadas): o diagnóstico é deduzido e passa a valer quando o tratamento avança.
  function injuryOf(player) {
    if (player.inj?.left > 0) return player.inj;
    const days = Math.max(1, player.injury) * HEAL_DAYS, kinds = INJURY_KINDS[clamp(player.injury, 1, 3) - 1];
    return { kind: kinds[hash(player.id + '|lesao') % kinds.length], days, left: days };
  }
  function registerInjury(club, player, rounds, seed) {
    const rng = random(seed + '|diagnostico|' + player.id);
    const days = (rounds - 1) * HEAL_DAYS + 1 + Math.floor(rng() * HEAL_DAYS);
    if (player.injury > 0 && injuryOf(player).left >= days) return;
    const kinds = INJURY_KINDS[clamp(rounds, 1, 3) - 1];
    player.inj = { kind: kinds[Math.floor(rng() * kinds.length)], days, left: days };
    player.injury = injuryRounds(player.inj, staffBenefits(club).healing);
  }
  function healInjury(club, player) {
    const inj = player.inj = injuryOf(player), { healing } = staffBenefits(club);
    inj.left = Math.max(0, Math.round((inj.left - HEAL_DAYS * healing) * 10) / 10);
    player.injury = injuryRounds(inj, healing);
    if (!player.injury) delete player.inj;
  }
  // O que a tela do departamento médico mostra de cada lesionado.
  function medicalReport(state, club) {
    const { healing } = staffBenefits(club);
    return club.players.filter(player => player.injury > 0).map(player => {
      const inj = injuryOf(player);
      const rounds = injuryRounds(inj, healing), days = Math.ceil(inj.left / healing);
      return { player, kind: inj.kind, days, rounds, week: state.week + rounds, progress: clamp(Math.round((1 - inj.left / inj.days) * 100), 0, 100),
        saved: Math.ceil(inj.left) - days, savedRounds: injuryRounds(inj) - rounds };
    }).sort((a, b) => a.rounds - b.rounds || b.progress - a.progress);
  }

  /* Treinos: energia e carga por dia, evolução por posição, entrosamento e condicionamento. */
  const trainings = {
    recuperacao: { name: 'Recuperação', short: 'Recuperação', energy: 3, load: -3, text: 'Devolve energia e alivia a carga dos jogos. Rende mais com um bom preparador físico.' },
    finalizacao: { name: 'Finalização', short: 'Finalização', energy: -1, load: 1, skill: { ATA: 1, PD: .8, PE: .8, MEI: .5, MC: .2 }, text: 'Evolui atacantes e pontas; meias ofensivos ganham menos.' },
    defesa: { name: 'Organização defensiva', short: 'Defesa', energy: -1, load: 1, cohesion: .2, skill: { ZAG: 1, LD: .8, LE: .8, VOL: .8, MC: .2 }, text: 'Evolui zagueiros, laterais e volantes, com um pouco de entrosamento.' },
    criacao: { name: 'Criação de jogadas', short: 'Criação', energy: -1, load: 1, cohesion: .2, skill: { MEI: 1, MC: 1, PD: .5, PE: .5, VOL: .4, LD: .3, LE: .3 }, text: 'Evolui meio-campistas, com ganho menor para pontas, laterais e volantes.' },
    goleiros: { name: 'Preparação de goleiros', short: 'Goleiros', energy: -.2, load: 0, keeper: -1, skill: { GOL: 1.5 }, text: 'Evolui os goleiros. O resto do elenco quase não se desgasta.' },
    fisico: { name: 'Condicionamento físico', short: 'Físico', energy: -1.8, load: 2, conditioning: 5, text: 'Cansa hoje, mas aumenta o condicionamento: menos desgaste e menos lesões nos jogos.' },
    entrosamento: { name: 'Entrosamento', short: 'Entrosamento', energy: -.6, load: .5, cohesion: .9, text: 'Aumenta o entrosamento do elenco, que melhora a execução coletiva e a afinidade tática.' },
    descanso: { name: 'Descanso', short: 'Descanso', energy: 2, load: -4, text: 'Folga: recupera energia e é o que mais alivia a carga, sem depender da comissão.' }
  };
  const TRAINING_STEP = .35;
  const trainingCap = age => age <= 21 ? 2 : 1;
  const trainingAge = age => age <= 21 ? 1.5 : age <= 25 ? 1 : age <= 29 ? .5 : age <= 32 ? .25 : .1;
  // Dias entre partidas: a temporada inteira cabe num ano, com 3 a 7 dias por rodada; o último é o dia do jogo.
  function roundDays(state) { return clamp(Math.floor(334 / Math.max(1, state.lastWeek || 1)), 3, 7); }
  function dayDate(state, week, day) { return new Date(Date.UTC(state.year, 0, 12 + (week - 1) * roundDays(state) + day)).toISOString().slice(0, 10); }
  function autoWeek(state, club, week) {
    const size = roundDays(state) - 1, fit = club.players.filter(player => !player.injury);
    const energy = week === state.week && fit.length ? fit.reduce((sum, player) => sum + player.fitness, 0) / fit.length : 88;
    const sector = position => {
      const group = club.players.filter(player => player.position === position);
      return group.reduce((sum, player) => sum + player.skill, 0) / Math.max(1, group.length);
    };
    const weakest = [['defesa', sector('DEF')], ['criacao', sector('MEI')], ['finalizacao', sector('ATA')]].sort((a, b) => a[1] - b[1])[0][0];
    // Primeiro o que o elenco pede (energia, condicionamento, entrosamento); o resto da semana reveza os setores.
    const days = [];
    if (energy < 95) days.push('recuperacao');
    if (energy < 75) days.push('recuperacao');
    if (size >= 4 && energy >= 80 && (club.ct?.cond || 0) < 65) days.push('fisico');
    if (size >= 4 && (club.cohesion || 0) < 40 && week % 2) days.push('entrosamento');
    const cycle = ['defesa', 'criacao', 'finalizacao', 'defesa', 'criacao', weakest, 'goleiros'];
    const start = week * 3 + hash(club.id) % cycle.length, rest = size >= 4 ? 1 : 0;
    for (let i = 0; days.length < size - rest; i++) days.push(cycle[(start + i) % cycle.length]);
    if (rest) days.push('descanso');
    return days.slice(0, size);
  }
  function weekPlan(state, club, week = state.week, manual = true) {
    const own = manual ? club.ct?.plan?.[week] : null;
    return autoWeek(state, club, week).map((focus, day) => {
      const chosen = Object.hasOwn(trainings, own?.[day] || '') ? own[day] : null;
      return { day, focus: chosen || focus, manual: Boolean(chosen) };
    });
  }
  const weekTrained = (state, club, week = state.week) => week < state.week || (week === state.week && club.lastTrainingWeek === state.week);
  function planClub(state, clubId, week) {
    const club = staffClub(state, clubId);
    if (!Number.isInteger(week) || week > state.lastWeek || weekTrained(state, club, week)) throw Error('Só dá para mudar os dias que ainda não passaram.');
    return club;
  }
  function setTraining(state, clubId, week, day, focus) {
    const club = planClub(state, clubId, week), size = roundDays(state) - 1;
    if (!Number.isInteger(day) || day < 0 || day >= size) throw Error('Esse dia não recebe treino.');
    if (focus !== null && !Object.hasOwn(trainings, focus)) throw Error('Treino inválido.');
    const days = Array.from({ length: size }, (_, i) => club.ct.plan[week]?.[i] || null);
    days[day] = focus;
    if (days.some(Boolean)) club.ct.plan[week] = days;
    else delete club.ct.plan[week];
    return weekPlan(state, club, week);
  }
  function autoTraining(state, clubId, week = null) {
    if (week === null) staffClub(state, clubId).ct.plan = {};
    else delete planClub(state, clubId, week).ct.plan[week];
  }
  function copyTraining(state, clubId, week, count = 4) {
    const club = planClub(state, clubId, week), days = weekPlan(state, club, week).map(entry => entry.focus);
    const last = Math.min(state.lastWeek, week + count);
    for (let next = week; next <= last; next++) club.ct.plan[next] = [...days];
    return last - week;
  }
  const developmentAge = age => age <= 25 ? 1 : age <= 29 ? .9 : age <= 32 ? .65 : .35;
  // XP fracionário persistido no save; limite anual por atleta (5), mesmo após transferências.
  const DEV_CAP = 5;
  function humanDevelopment(state, player, amount) {
    if (player.devYear !== state.year) {
      player.devYear = state.year;
      player.devGain = Math.min(DEV_CAP, player.tg || 0);
      player.devXP = 0;
    }
    const before = player.skill;
    player.devXP = Math.min(Math.max(0, DEV_CAP - player.devGain), (player.devXP || 0) + Math.max(0,amount));
    while (player.devXP >= 1 && player.devGain < DEV_CAP && player.skill < 96) {
      player.devXP -= 1; player.devGain++; player.skill++;
      player.peak = Math.max(player.peak || 0, player.skill);
    }
    if (player.skill >= 96 || player.devGain >= DEV_CAP) player.devXP = 0;
    return player.skill - before;
  }
  function trainClub(state, club, human = false) {
    if (!club?.ct || club.guest || state.complete || club.lastTrainingWeek === state.week) return null;
    const ct = club.ct, benefits = staffBenefits(club), plan = weekPlan(state, club, state.week, human);
    club.lastTrainingWeek = state.week;
    const tenth = value => Math.round(value * 10) / 10;
    // Temporadas com menos dias entre jogos têm treinos proporcionalmente mais fortes: a soma da semana é a mesma.
    // O mesmo vale para a evolução em temporadas com poucas rodadas.
    const unit = 5 / plan.length, pace = TRAINING_STEP * clamp(44 / Math.max(1, state.lastWeek), .8, 2.2), fit = new Map(club.players.map(player => [player, player.fitness]));
    const mean = () => tenth([...fit.values()].reduce((sum, value) => sum + value, 0) / Math.max(1, fit.size));
    const report = human ? { year: state.year, week: state.week, energy: [mean()], cohesion: [tenth(club.cohesion || 0)], cond: [Math.round(ct.cond)], days: [] } : null;
    ct.cond *= .92;
    for (const { focus } of plan) {
      const info = trainings[focus], before = human ? mean() : 0, up = [];
      let trained = 0, gained = 0;
      for (const player of club.players) {
        const energy = fit.get(player);
        if (player.injury > 0) { fit.set(player, Math.min(100, energy + 1.5 * unit)); continue; }
        // Quem volta de lesão faz metade da carga; quem está esgotado aproveita menos o treino.
        const careful = player.rehab > 0 ? .5 : 1;
        const change = info.keeper && player.position === 'GOL' ? info.keeper : info.energy;
        fit.set(player, clamp(energy + unit * (change > 0 ? change * (focus === 'recuperacao' ? benefits.recovery : 1) : change * careful * benefits.wear), 30, 100));
        player.matchLoad = clamp((player.matchLoad || 0) + (info.load > 0 ? info.load * careful : info.load) * unit, 0, 100);
        const weight = info.skill?.[engineProfile(player).pos] || 0;
        if (!weight) continue;
        if (human && state.coaches.some(coach=>coach.clubId===club.id)) {
          const gain = 1.7 / Math.max(1,state.lastWeek) * weight * unit * benefits.training * developmentAge(player.age) * careful * (energy < 60 ? .5 : 1);
          trained++; gained += gain*100;
          if (humanDevelopment(state,player,gain)) up.push([player.id,player.name,player.skill]);
          continue;
        }
        const gain = pace * weight * unit * benefits.training * trainingAge(player.age) * clamp((100 - player.skill) / 25, .3, 1.2) * careful * (energy < 60 ? .5 : 1);
        trained++;
        gained += gain;
        // Quem nunca treinou no CT já chega com parte do caminho andado (varia por atleta).
        player.tp = (player.tp ?? hash(player.id + '|treino') % 80) + gain;
        if (player.tp < 100) continue;
        const ceiling = Math.min(96, peakOf(player));
        if ((player.tg || 0) >= trainingCap(player.age) || player.skill >= ceiling) { player.tp = 100; continue; }
        player.tp -= 100;
        player.tg = (player.tg || 0) + 1;
        player.skill++;
        up.push([player.id, player.name, player.skill]);
      }
      const bond = (info.cohesion || 0) * unit * benefits.chemistry, shape = (info.conditioning || 0) * unit * benefits.recovery;
      if (bond) club.cohesion = clamp((club.cohesion || 0) + bond, 0, 48);
      if (shape) ct.cond = Math.min(100, ct.cond + shape);
      if (report) report.days.push({ focus, energy: tenth(mean() - before), trained, gain: trained ? tenth(gained / trained) : 0, cohesion: tenth(bond), cond: Math.round(shape), up });
    }
    ct.cond = tenth(ct.cond);
    if (club.cohesion) club.cohesion = Math.round(club.cohesion * 100) / 100;
    for (const [player, value] of fit) {
      player.fitness = Math.round(value);
      if (player.matchLoad) player.matchLoad = tenth(player.matchLoad);
      if (player.tp) player.tp = Math.round(player.tp * 100) / 100;
    }
    delete ct.plan[state.week];
    if (!report) return null;
    report.energy.push(mean());
    report.cohesion.push(tenth(club.cohesion || 0));
    report.cond.push(Math.round(ct.cond));
    report.injured = club.players.filter(player => player.injury > 0).length;
    ct.last = report;
    return report;
  }
  // Todos os clubes que ainda não treinaram nesta rodada (a CPU segue sempre o plano automático).
  function trainClubs(state) {
    const humans = new Set(state.coaches.map(coach => coach.clubId));
    for (const club of Object.values(state.clubs)) trainClub(state, club, humans.has(club.id));
  }
  // Treinar antes de jogar: adianta os dias do clube para o treinador rever a escalação. A rodada não treina de novo.
  function train(state, clubId) {
    const club = staffClub(state, clubId);
    if (club.lastTrainingWeek === state.week) throw Error('Os treinos até a próxima partida já foram feitos.');
    return trainClub(state, club, true);
  }
  // Valor de mercado: dobra a cada 4,5 pontos de força (na tela, overall 50 ≈ 1,5 mi, 60 ≈ 7 mi, 70 ≈ 33 mi, 75 ≈ 70 mi).
  // Valor de mercado: até 60 de força dobra a cada 5 pontos; acima, a cada 8,3 (70 ≈ 10 mi, 80 ≈ 23 mi, 90 ≈ 53 mi,
  // 95 ≈ 80 mi). Acima de 80 mi o preço amortece e nunca passa de 120 mi: só os melhores do mundo chegam perto.
  const PRICE_SOFT = 80e6, PRICE_CAP = 120e6;
  function skillValue(skill) { return skill <= 60 ? 20e6 * 2 ** ((skill - 71) / 5) : 20e6 * 2 ** (-11 / 5) * 2 ** ((skill - 60) / 8.3); }
  function priceCap(value) { return value <= PRICE_SOFT ? value : PRICE_SOFT + (PRICE_CAP - PRICE_SOFT) * (1 - Math.exp(-(value - PRICE_SOFT) / (PRICE_CAP - PRICE_SOFT))); }
  function ageValue(age) { return age <= 21 ? 1.35 : age <= 24 ? 1.2 : age <= 29 ? 1 : age <= 32 ? .7 : .45; }
  // Quanto a mais o jogador pede para jogar num time mais fraco (null: não aceita de jeito nenhum).
  function moveAppeal(state, player, buyerId, peers = state.clubs[buyerId]?.players) {
    const buyer = state.clubs[buyerId];
    if (!buyer) return 1;
    const gap = player.skill - (buyer.strength || 60) - 4 + (buyer.division - 1) * 3;
    if (gap > 18) return null;
    const above = player.age <= 23 ? peers.filter(peer => peer.position === player.position && peer.skill > player.skill).length : 0;
    const ambition = player.age <= 23 && above >= 3 ? .12 : 0;
    const prestige = clamp(((buyer.strength || 60) - 60) * .006, -.14, .14);
    return Math.max(.90, 1 + Math.max(0, gap) * .07 + ambition - prestige);
  }
  function playerPrice(player) {
    const age = player.age || 25;
    const prospect = age <= 23 ? 1 + clamp((player.potential || 5) - 5, -5, 5) * .045 : 1;
    const form = (player.apps || 0) >= 6 ? 1 + clamp(player.ratingSum / player.apps - 6.5, -1.5, 1.5) * .09 : 1;
    return Math.max(200000, Math.round(priceCap(skillValue(player.skill) * ageValue(age) * prospect * form) / 10000) * 10000);
  }
  // Frações da temporada simulada. Os regulamentos de datas reais não fazem parte deste calendário.
  const marketWindows = { BRA: [.26, .48, .62], ARG: [.25, .49, .63], ENG: [.24, .45, .56] };
  function marketWindow(state, club, week = state.week) {
    if (state.complete) return null;
    if (!state.management) return 'temporada';
    const ratio = (week - 1) / Math.max(1, state.lastWeek - 1);
    const [first, middle, close] = marketWindows[club?.country] || [.25, .46, .59];
    if (ratio <= first) return 'inicial';
    if (ratio >= middle && ratio <= close) return 'intermediária';
    return null;
  }
  function requireMarket(state, club) {
    if (!marketWindow(state, club)) throw Error('A janela de transferências deste país está fechada.');
  }
  function detachPlayer(club, player) {
    club.players.splice(club.players.indexOf(player), 1);
    club.tactic.starters = club.tactic.starters.filter(id => id !== player.id);
    if (club.tactic.bench) club.tactic.bench = club.tactic.bench.filter(id => id !== player.id);
    if (club.tactic.grid) for (const slot of Object.keys(club.tactic.grid)) if (club.tactic.grid[slot] === player.id) club.tactic.grid[slot] = '';
  }
  function assertTerms(terms) {
    if (!terms || !Number.isSafeInteger(terms.salary) || terms.salary < 100 || ![1, 2, 3, 4].includes(terms.years) ||
        ['bonus', 'clause', 'appearance'].some(field => !Number.isSafeInteger(terms[field] ?? 0) || (terms[field] ?? 0) < 0) ||
        ![undefined, 0, 45, 65].includes(terms.minutes)) throw Error('Termos de contrato inválidos.');
  }
  function setPlayerTerms(player, terms, extraYear = true) {
    player.salary = Math.round(terms.salary / 100) * 100;
    player.contract = terms.years + Number(extraYear);
    if (terms.appearance) player.appearanceBonus = terms.appearance; else delete player.appearanceBonus;
    if (terms.clause) player.releaseClause = terms.clause; else delete player.releaseClause;
    if (terms.minutes) player.playingPromise = { target: terms.minutes, minutes: 0, matches: 0 };
    else delete player.playingPromise;
  }
  function contractMood(player) {
    const promise = player.playingPromise;
    if (promise?.matches >= 6 && promise.minutes / promise.matches < promise.target) return 'Insatisfeito com os minutos';
    if (player.contract <= 1 && player.salary < salaryDemand(player) * .85) return 'Quer negociar';
    return 'Satisfeito';
  }
  function releasePlayer(state, clubId, playerId) {
    const club = state.clubs[clubId], player = club?.players.find(entry => entry.id === playerId);
    if (!player || player.loan || player.precontract || !canRelease(club, player) || state.complete) throw Error('Rescisão indisponível para este jogador.');
    const fee = Math.round(player.salary * Math.min(12, 2 + (player.contract || 1) * 2));
    if (club.budget < fee) throw Error('Saldo insuficiente para pagar a rescisão.');
    cash(club, state.week, 'Rescisão · ' + player.name, -fee, 'salarios');
    addFreeAgent(state, club, player);
    return fee;
  }
  function addFreeAgent(state, club, player) {
    detachPlayer(club, player);
    clearPlayerMarket(state, club.id, player.id);
    nationCache.delete(state);
    delete player.playingPromise;
    delete player.releaseClause;
    delete player.precontract;
    player.contract = 0;
    (state.freeAgents ||= []).push({ player, from: club.id, year: state.year });
  }
  function pruneFreeAgents(state) {
    if (!state.freeAgents) return;
    state.freeAgents = state.freeAgents.filter(({ player, year }) => {
      if (year < state.year) player.age++;
      return state.year - year < 2 && player.age < 39;
    });
  }
  function hireFreeAgent(state, clubId, playerId, terms) {
    const club = state.clubs[clubId];
    const record = state.freeAgents?.find(entry => entry.player.id === playerId);
    if (!club || club.guest || club.players.length >= 35 || !record) throw Error('Contratação livre indisponível.');
    requireMarket(state, club);
    assertTerms(terms);
    const { player } = record;
    const appeal = moveAppeal(state, player, clubId);
    const bonus = terms.bonus || 0;
    if (!appeal || terms.salary < Math.round(salaryDemand(player) * appeal * .95) || club.budget < bonus) throw Error('O salário ou as luvas não foram aceitos.');
    checkBudgets(state, club, bonus, terms.salary);
    if (bonus) cash(club, state.week, 'Luvas · ' + player.name, -bonus, 'salarios');
    spendBudget(state, club, bonus);
    setPlayerTerms(player, terms);
    state.freeAgents.splice(state.freeAgents.indexOf(record), 1);
    club.players.push(player);
    nationCache.delete(state);
    player.marketYear = state.year;
    ledger(state, { playerId, name: player.name, from: record.from, to: clubId, price: 0, free: true }, player);
    return player;
  }
  function activateReleaseClause(state, ownerId, buyerId, playerId, terms) {
    const player = state.clubs[ownerId]?.players.find(entry => entry.id === playerId);
    const price = player?.releaseClause;
    if (!Number.isSafeInteger(price) || price < 1) throw Error('Este jogador não tem multa rescisória.');
    assertTerms(terms);
    const appeal = moveAppeal(state, player, buyerId);
    if (!appeal || terms.salary < Math.round(salaryDemand(player) * appeal * .95)) throw Error('O jogador recusou o salário.');
    return transfer(state, ownerId, buyerId, playerId, false, price, terms);
  }
  function signPrecontract(state, originId, buyerId, playerId, terms) {
    const origin = state.clubs[originId], buyer = state.clubs[buyerId];
    const player = origin?.players.find(entry => entry.id === playerId);
    if (state.complete || state.week < Math.ceil(state.lastWeek / 2) || !player || !buyer || buyer.guest || buyer === origin ||
        player.loan || player.precontract || player.contract > 1 || player.retiring) throw Error('Pré-contrato indisponível.');
    assertTerms(terms);
    const appeal = moveAppeal(state, player, buyerId);
    if (!appeal || terms.salary < Math.round(salaryDemand(player) * appeal * .95) || buyer.budget < (terms.bonus || 0)) throw Error('O atleta recusou os termos do pré-contrato.');
    clearPlayerMarket(state, originId, playerId);
    player.precontract = { buyerId, terms: { ...terms }, year: state.year };
    return player;
  }
  function settlePrecontracts(state) {
    const moves = Object.values(state.clubs).flatMap(club => club.players.filter(player => player.precontract).map(player => [club, player]));
    for (const [club, player] of moves) {
      const { buyerId, terms, year } = player.precontract;
      delete player.precontract;
      const buyer = state.clubs[buyerId];
      if (year !== state.year || !buyer || buyer.players.length >= 35 || (terms.bonus && buyer.budget < terms.bonus)) continue;
      detachPlayer(club, player);
      if (terms.bonus) cash(buyer, state.week, 'Luvas · ' + player.name, -terms.bonus, 'salarios');
      // O contador geral de contratos ainda descontará a temporada encerrada.
      setPlayerTerms(player, terms);
      buyer.players.push(player);
      ledger(state, { playerId: player.id, name: player.name, from: club.id, to: buyerId, price: 0, free: true }, player);
    }
  }
  // A CPU avalia as carências na abertura e em mais dois momentos de cada janela.
  function marketReview(state, country) {
    const [first, middle, close] = marketWindows[country] || [.25, .46, .59];
    const span = Math.max(1, state.lastWeek - 1);
    const from = marketWindow(state, { country }) === 'intermediária' ? middle : 0;
    const to = from ? close : first;
    return [0, .35, .7].some(part => Math.ceil((from + (to - from) * part) * span) === state.week - 1);
  }
  const MARKET_OFFER_WEEKS = 4;
  const MARKET_SHORTLIST = 5;
  const MARKET_BIDS_PER_PLAYER = 4;
  const marketActive = (state, club) => club && !club.guest && state.countries.includes(club.country);
  // Quem vende para o treinador: clubes da carreira e também convidados e clubes do resto do mundo.
  const sellerActive = (state, club) => club && (club.guest || marketActive(state, club));

  /* ---------- Mundo: os clubes do banco fora da carreira ----------
     Ligas não escolhidas não são jogadas, mas os clubes delas existem: aparecem no Mercado com os elencos do banco
     de dados (idades atualizadas pelo ano da carreira). Para não pesar o save, um clube do mundo só entra na carreira
     (como convidado) quando o treinador abre a ficha, faz proposta ou pede empréstimo, ou quando é sorteado para as
     copas continentais. O banco é ligado à carreira pelo app com attachWorld e nunca vai para o save. */
  const worlds = new WeakMap(), worldViews = new WeakMap();
  function attachWorld(state, catalog) {
    if (!catalog?.clubs || (state.catalogName && catalog.name && catalog.name !== state.catalogName)) { worlds.delete(state); return false; }
    worlds.set(state, catalog);
    worldViews.delete(state);
    return true;
  }
  const worldOn = state => worlds.has(state);
  // Clube do banco com o elenco envelhecido até o ano da carreira (veteranos perdem força, quem passa dos 39 se aposenta).
  function agedClub(state, source) {
    const years = Math.max(0, state.year - YEAR);
    const players = source.players.map(player => {
      const age = player.age + years;
      const lost = years ? Math.max(0, Math.min(years, age - 31)) * 2 : 0;
      return lost ? { ...player, age, skill: clamp(player.skill - lost, 32, 96) } : years ? { ...player, age } : player;
    }).filter(player => player.age < 40);
    return { ...source, players };
  }
  // Clubes do mundo ainda fora da carreira, com elenco do ano (cache por temporada; não vai para o save).
  function worldClubs(state) {
    const catalog = worlds.get(state);
    if (!catalog) return [];
    const cached = worldViews.get(state);
    if (cached && cached.year === state.year && cached.size === Object.keys(state.clubs).length) return cached.list;
    const list = Object.values(catalog.clubs).filter(club => !state.clubs[club.id]).map(club => ({ ...agedClub(state, club), world: true }));
    worldViews.set(state, { year: state.year, size: Object.keys(state.clubs).length, list });
    return list;
  }
  function worldClub(state, id) { return worldClubs(state).find(club => club.id === id) || null; }
  // Traz um clube do mundo para a carreira como convidado (só copas continentais; nunca dirigido pelo treinador).
  function adoptClub(state, id, touched = true) {
    if (state.clubs[id]) { if (touched && state.clubs[id].guest) state.clubs[id].touched = true; return state.clubs[id]; }
    const source = worlds.get(state)?.clubs[id];
    if (!source) throw Error('Clube não encontrado no banco de dados.');
    const club = { ...structuredClone(agedClub(state, source)), guest: true, world: true, ...(touched ? { touched: true } : {}) };
    const budget = Math.round(typicalPayroll(club) * (club.division === 1 ? 22 : 16) / 10000) * 10000;
    Object.assign(club, { budget, lastTrainingWeek: 0, finances: [], youth: [], academy: club.division === 1 ? 2 : 1,
      tactic: { formation: defaultFormation(club), mentality: 'equilibrada', style: 'posse', intensity: 'Normal', starters: [] } });
    const coach = club.coach;
    delete club.coach;
    const pooled = (state.managerPool || []).findIndex(manager => manager.last === club.name && manager.name === coach?.name);
    if (pooled >= 0) club.manager = { ...state.managerPool.splice(pooled, 1)[0], history: [{ clubId: club.id, club: club.name, from: state.year }] };
    else if (coach?.name) club.manager = managerFrom(coach, club, true, state.year);
    else club.manager = fictionalManager(state, club, 'mundo');
    const record = state.worldRecords?.[id];
    if (record) { club.record = record.record; delete state.worldRecords[id]; }
    assignPositions(club);
    club.tactic = normalizeTactic(club.tactic, club, false);
    for (const player of club.players) {
      Object.assign(player, { injury: player.injury || 0, ban: player.ban || 0, yellows: player.yellows || 0, assists: player.assists || 0, apps: player.apps || 0, ratingSum: player.ratingSum || 0 });
      if (!(player.contract >= 1)) player.contract = 1 + hash(player.id + '|contrato') % 4;
    }
    state.clubs[id] = club;
    worldViews.delete(state);
    nationCache.delete(state);
    return club;
  }
  // Virada de temporada: os convidados das copas continentais são sorteados de novo entre os clubes da 1ª divisão de
  // cada país fora da carreira (força + sorte), então as copas não têm sempre os mesmos clubes. Convidados que saíram
  // e com quem o treinador nunca negociou voltam ao banco; o retrospecto deles fica guardado para o ranking.
  function rotateGuests(state) {
    const catalog = worlds.get(state);
    if (!catalog) return;
    const active = new Set(state.countries), ranks = countryRanks(state);
    const keep = new Set(Object.values(state.holders || {}));
    for (const club of Object.values(state.clubs)) for (const player of club.players) if (player.loan) keep.add(player.loan.from);
    const byCountry = {};
    for (const club of Object.values(catalog.clubs)) if (!active.has(club.country) && club.division === 1) (byCountry[club.country] ||= []).push(club);
    const rng = random(state.seed + '|convidados|' + state.year), chosen = new Set();
    for (const code of Object.keys(byCountry).sort()) {
      if (!state.coef[code]) continue;
      const seats = seatsOf(state, code, ranks);
      byCountry[code].map(club => [club.id, (state.clubs[club.id]?.strength ?? club.strength) + rng() * 14])
        .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, seats.main + seats.second).forEach(([id]) => chosen.add(id));
    }
    for (const club of Object.values(state.clubs)) {
      if (!club.guest || chosen.has(club.id) || keep.has(club.id) || club.touched || !catalog.clubs[club.id]) continue;
      if (club.record?.g) (state.worldRecords ||= {})[club.id] = { name: club.name, country: club.country, record: club.record };
      delete state.clubs[club.id];
    }
    for (const id of chosen) adoptClub(state, id, false);
    worldViews.delete(state);
    nationCache.delete(state);
  }
  const marketPrice = amount => Math.max(50000, Math.round(priceCap(amount) / 10000) * 10000);
  const marketPair = (buyer, player) => buyer + '|' + player;
  function marketEligible(player) { return !player.loan && !player.precontract && !player.retiring; }
  function salePrice(club, player, depth, rank, listed, value = playerPrice(player), payroll = wagesOf(club)) {
    const core = rank < Math.ceil(SQUAD_MIN[player.position] / 2);
    const cashPressure = clamp(1 - club.budget / Math.max(1, payroll * 16), 0, 1);
    const age = player.age || 25;
    const surplus = depth >= SQUAD_MIN[player.position] + 2;
    const factor = .98 + (core ? .33 : 0) - (surplus && !core ? .15 : 0) - cashPressure * .22 +
      clamp(((player.contract || 1) - 2) * .09, -.12, .18) + (age <= 23 && player.potential >= 6 ? .1 : age >= 31 ? -.12 : 0);
    return Math.min(player.releaseClause || Infinity, marketPrice(value * (listed ? Math.min(.91, factor) : factor)));
  }
  function askingPrice(state, player, clubId) {
    const club = state.clubs[clubId];
    if (!club) return playerPrice(player);
    const peers = club.players.filter(peer => peer.position === player.position);
    return salePrice(club, player, peers.length, peers.filter(peer => (peer.skill > player.skill || peer.skill === player.skill && peer.id.localeCompare(player.id) < 0)).length, false);
  }
  function marketFunds(state, club, owed) {
    const domesticPayroll = wagesOf(club);
    const payroll = domesticPayroll + owed;
    const installments = (club.loans || []).reduce((sum, loan) => sum + loan.installment, 0);
    const maintenance = maintenanceOf(club);
    const overhead = installments + maintenance + academyCost(club, club.academy || 1) + staffCost(club);
    const typical = typicalPayroll(club);
    const leagueTV = state.leagues[club.country + '-' + club.division]?.tv || 0;
    const regularTV = Math.max(leagueTV, (club.book?.tv || 0) / state.week);
    const sponsors = sponsorsOf(state, club).reduce((sum, deal) => sum + deal.perRound, 0);
    const gates = Math.min((club.book?.bilheteria || 0) / Math.max(4, state.week), capacityOf(club) * ticketPrice(club) * .35);
    const wageLimit = Math.max(typical * 1.58, (regularTV + sponsors + gates * .7 - overhead) * .85);
    return { payroll, weeklyCosts: payroll + overhead, reserveWeeks: Math.min(11, state.lastWeek - state.week + 3), typical, wageLimit };
  }
  function cpuContractSurplus(state, club) {
    const count = club.players.length;
    const payroll = wagesOf(club);
    const tight = club.budget < payroll * 8 || payroll > typicalPayroll(club) * 1.4;
    if (count <= (tight ? 22 : 25)) return new Set();
    const profile = marketProfile(state, club, 0);
    const candidates = positions.flatMap(position => {
      const starters = profile.needs[position].starters;
      const depth = Math.max(SQUAD_MIN[position], starters * 2);
      return profile.peers[position].slice(depth).filter(player => player.contract <= 1 &&
        marketEligible(player) && (player.age >= 24 || (player.potential || 5) < 6));
    });
    candidates.sort((a, b) => b.salary - a.salary || a.skill - b.skill || a.id.localeCompare(b.id));
    return new Set(candidates.slice(0, count - (tight ? 22 : 25)).map(player => player.id));
  }
  function marketProfile(state, club, owed) {
    const peers = { GOL: [], DEF: [], MEI: [], ATA: [] };
    for (const player of club.players) peers[player.position].push(player);
    for (const group of Object.values(peers)) group.sort((a, b) => b.skill - a.skill || a.id.localeCompare(b.id));
    const formation = M.FORMATIONS[club.tactic.formation] || M.FORMATIONS['4-4-2'];
    const roles = new Map();
    for (const { position } of formation) roles.set(position, (roles.get(position) || 0) + 1);
    const needs = Object.fromEntries(positions.map(position => [position, { starters: 0, roles: {} }]));
    for (const [role, needed] of roles) {
      const sector = coarseOf[role] || role;
      needs[sector].starters += needed;
      const depth = peers[sector].filter(player => player.pos === role || player.secondary?.includes(role));
      const starter = depth[needed - 1], reserve = depth[needed];
      needs[sector].roles[role] = (starter ? 0 : 3.5) + (reserve ? 0 : 1.3) +
        (starter?.age >= 32 ? 1.3 : 0);
    }
    const counts = Object.fromEntries(positions.map(position => [position, peers[position].length]));
    const best = positions.flatMap(position => peers[position].slice(0, { GOL: 1, DEF: 4, MEI: 4, ATA: 2 }[position]));
    const rating = best.reduce((sum, player) => sum + player.skill, 0) / Math.max(1, best.length);
    const reputation = (club.strength + rating) / 2 - (club.division - 1) * 1.8;
    return { club, peers, counts, needs, reputation, ...marketFunds(state, club, owed) };
  }
  function marketPosition(profile, position) {
    const { club, peers, counts, needs, payroll, typical, wageLimit, weeklyCosts, reserveWeeks } = profile;
    const shape = needs[position], group = peers[position], count = counts[position];
    const depth = Math.max(SQUAD_MIN[position], shape.starters * 2);
    const rotation = group[Math.min(count, depth) - 1];
    const firstTeam = group[Math.max(0, shape.starters - 1)];
    const depthScore = Math.min(Math.max(0, depth - count), 3) * 2.1 - Math.max(0, count - depth) * 1.7;
    const funds = club.budget - weeklyCosts * reserveWeeks;
    const feeLimit = Math.max(typical, payroll) * (count < SQUAD_MIN[position] ? 14 : 11);
    return { group, depth, roles: shape.roles, depthScore,
      rotationSkill: rotation?.skill ?? club.strength - 5, starterSkill: firstTeam?.skill ?? club.strength,
      development: rotation?.age >= 29 || firstTeam?.age >= 31 ? 1.3 : 1,
      salaryLimit: Math.min(Math.max(typical, payroll) * .13, wageLimit - payroll),
      maxFee: Math.min(funds * .64, feeLimit), feeLimit, funds, reserveWeeks };
  }
  function marketFit(profile, entry, target) {
    const { club, reputation } = profile;
    const { player, from, prospect, form } = entry;
    const gain = player.skill - target.rotationSkill;
    const firstTeamGain = player.skill - target.starterSkill;
    let roleFit = target.roles[player.pos] ?? -1;
    for (const role of player.secondary || []) roleFit = Math.max(roleFit, (target.roles[role] ?? -1) - .6);
    const stepDown = from ? Math.max(0, from.reputation - reputation - 4) : 0;
    const local = !from || from.club.country === club.country || player.nat === club.country;
    return clamp(gain, -14, 13) * .65 + clamp(firstTeamGain, -16, 12) * .24 + target.depthScore +
      roleFit + prospect * target.development + form - Math.max(0, player.age - 30) * .8 - stepDown * .45 - (local ? 0 : 1.4);
  }
  function marketQuote(state, profile, entry, minimum, target = marketPosition(profile, entry.player.position)) {
    const { club, payroll, counts } = profile;
    const { player, value, ask } = entry;
    if (ask > target.maxFee || entry.minimumSalary > target.salaryLimit ||
        (player.position === 'GOL' && counts.GOL >= 3)) return null;
    const score = marketFit(profile, entry, target);
    if (score < minimum) return null;
    // Usa o mesmo interesse do jogador em uma negociação manual, com a profundidade já calculada.
    const appeal = moveAppeal(state, player, club.id, target.group);
    if (!appeal) return null;
    const salary = Math.round(Math.max(entry.demand * appeal, entry.minimumWage) / 100) * 100;
    const surplus = target.funds - salary * target.reserveWeeks;
    if (salary > target.salaryLimit || surplus < 0) return null;
    const costLimit = Math.min(surplus * .64, target.feeLimit);
    const sportingLimit = value * clamp(.79 + score * .047, .92, 1.68);
    const ceiling = Math.floor(Math.min(costLimit, sportingLimit) / 10000) * 10000;
    if (ceiling < ask) return null;
    const price = ask ? Math.min(ceiling, Math.max(ask, marketPrice(ask + (ceiling - ask) * .24))) : 0;
    const wageShare = salary / Math.max(1, payroll);
    return { ...entry, price, ceiling, score: score - wageShare * 21 - (value ? price / value : 0) * 1.7,
      terms: { salary, years: player.age <= 23 ? 3 : player.age > 31 ? 1 : 2 } };
  }
  function marketEntry(from, player, rank, listed = false) {
    const value = playerPrice(player);
    const demand = salaryDemand(player);
    const form = player.apps >= 5 ? clamp((player.ratingSum / player.apps - 6.5) * 2, -3, 3) : 0;
    const prospect = player.age <= 23 ? (24 - player.age) * .42 + ((player.potential || 5) - 5) * .95 +
      clamp((player.ceiling || player.skill) - player.skill, 0, 12) * .23 : 0;
    const ask = from ? salePrice(from.club, player, from.counts[player.position], rank, listed, value, from.payroll) : 0;
    const minimumWage = (player.salary || 0) * (player.age >= 30 ? .85 : .95);
    const minimumSalary = Math.round(Math.max(demand * .9, minimumWage) / 100) * 100;
    return { from, player, value, ask, demand, form, prospect, minimumWage, minimumSalary };
  }
  function compareMarketQuotes(a, b) {
    return b.score - a.score || a.price - b.price || a.player.id.localeCompare(b.player.id);
  }
  function marketDeadline(state, buyer) {
    const window = marketWindow(state, buyer);
    let deadline = state.week;
    while (deadline < Math.min(state.lastWeek, state.week + MARKET_OFFER_WEEKS) &&
        marketWindow(state, buyer, deadline + 1) === window) deadline++;
    return deadline;
  }
  function addMarketOffer(state, profile, quote, kind) {
    const { club } = profile;
    const { from, player, price, ceiling, terms } = quote;
    const offer = { id: [state.year, state.week, from.club.id, club.id, player.id].join('|'), kind,
      clubId: from.club.id, buyer: club.id, playerId: player.id, price, ceiling, terms,
      year: state.year, created: state.week, deadline: marketDeadline(state, club) };
    (state.offers ||= []).push(offer);
    return offer;
  }
  function marketOfferReason(state, offer, humans) {
    const from = state.clubs[offer.clubId], buyer = state.clubs[offer.buyer];
    if (!(offer.kind === 'humano' ? sellerActive : marketActive)(state, from) || !marketActive(state, buyer) || from === buyer) return 'Clube indisponível.';
    if ((offer.kind !== 'humano' && humans.has(buyer.id)) || (offer.kind === 'cpu' && humans.has(from.id)) ||
        (offer.kind === 'incoming' && !humans.has(from.id))) return 'O comando de um dos clubes mudou.';
    if (offer.year !== state.year || state.week > offer.deadline || !marketWindow(state, buyer)) return 'O prazo da proposta acabou.';
    const player = from.players.find(entry => entry.id === offer.playerId);
    if (!player || !marketEligible(player) || !canRelease(from, player)) return 'O jogador ficou indisponível.';
    if (buyer.players.length >= 35 || buyer.budget < offer.price + (offer.terms?.bonus || 0)) return 'O comprador ficou sem espaço ou saldo.';
    return null;
  }
  function refreshMarketOffers(state) {
    const humans = new Set(state.coaches.map(coach => coach.clubId));
    state.offers = (state.offers || []).filter(offer => {
      // Propostas de saves antigos mantêm os termos e ganham um prazo na janela atual.
      offer.kind ||= 'incoming';
      offer.year ??= state.year;
      offer.created ??= state.week;
      offer.deadline ??= marketDeadline(state, state.clubs[offer.buyer]);
      const reason = marketOfferReason(state, offer, humans);
      if (reason && offer.kind === 'incoming' && humans.has(offer.clubId)) {
        const buyer = state.clubs[offer.buyer], player = state.clubs[offer.clubId]?.players.find(entry => entry.id === offer.playerId);
        if (buyer && player) state.news.unshift({ week: state.week, text: buyer.name + ' · ' + player.name + '. ' + reason });
      }
      return !reason;
    });
  }
  function withdrawMarketOffer(state, offer) {
    state.offers = state.offers.filter(entry => entry !== offer);
    (state.marketDeclined ||= {})[marketPair(offer.buyer, offer.playerId)] = state.week + MARKET_OFFER_WEEKS;
  }
  function marketOffers(state, clubId, playerId) {
    return (state.offers || []).filter(offer => offer.kind === 'incoming' && offer.clubId === clubId &&
      (!playerId || offer.playerId === playerId)).sort((a, b) => b.price - a.price || a.deadline - b.deadline || a.buyer.localeCompare(b.buyer));
  }
  function incomingOffer(state, clubId, id) {
    const offer = marketOffers(state, clubId).find(entry => entry.id === id);
    if (!offer) throw Error('Esta proposta já foi encerrada.');
    return offer;
  }
  function marketOfferTerms(state, offer, player, price, owed = loanWagesOwed(state)) {
    const club = state.clubs[offer.buyer];
    const { weeklyCosts, reserveWeeks } = marketFunds(state, club, owed[club.id] || 0);
    const appeal = moveAppeal(state, player, club.id);
    const salary = offer.terms?.salary || Math.round(Math.max(player.salary, salaryDemand(player) * (appeal || 1)) / 100) * 100;
    if (!appeal || salary < salaryDemand(player) * appeal * .95 ||
        club.budget - price < (weeklyCosts + salary) * reserveWeeks) return null;
    return offer.terms || { salary, years: 2 };
  }
  function actMarketOffer(state, clubId, id, action, amount) {
    if (!['accept', 'reject', 'counter'].includes(action)) throw Error('Resposta de transferência inválida.');
    const offer = incomingOffer(state, clubId, id);
    if (action === 'reject') { withdrawMarketOffer(state, offer); return null; }
    if (action === 'counter' && (offer.countered || !Number.isSafeInteger(amount) || amount <= offer.price)) {
      throw Error('Informe uma contraproposta maior que a oferta atual.');
    }
    const reason = marketOfferReason(state, offer, new Set(state.coaches.map(coach => coach.clubId)));
    const player = state.clubs[clubId].players.find(entry => entry.id === offer.playerId);
    const price = action === 'counter' ? amount : offer.price;
    const terms = !reason && marketOfferTerms(state, offer, player, price);
    if (!terms || action === 'counter' && amount > (offer.ceiling ?? offer.price)) {
      withdrawMarketOffer(state, offer);
      return { withdrawn: true, reason };
    }
    if (action === 'counter') {
      Object.assign(offer, { price, countered: true });
      return { offer };
    }
    return transfer(state, clubId, offer.buyer, offer.playerId, true, offer.price, terms);
  }
  function listedForMarket(state, clubId, playerId) {
    return (state.transferList || []).some(entry => entry.clubId === clubId && entry.playerId === playerId);
  }
  function unlistMarketPlayer(state, clubId, playerId) {
    state.transferList = (state.transferList || []).filter(entry => entry.clubId !== clubId || entry.playerId !== playerId);
  }
  function listMarketPlayer(state, clubId, playerId) {
    const club = state.clubs[clubId], player = club?.players.find(entry => entry.id === playerId);
    if (state.complete || !marketActive(state, club) || !state.coaches.some(coach => coach.clubId === clubId) ||
        !player || !marketEligible(player) || !canRelease(club, player)) throw Error('O jogador está indisponível ou o elenco precisa manter cobertura.');
    if (!listedForMarket(state, clubId, playerId)) (state.transferList ||= []).push({ clubId, playerId });
    const existing = marketOffers(state, clubId, playerId);
    const humans = new Set(state.coaches.map(coach => coach.clubId));
    const committed = new Set((state.offers || []).map(offer => offer.buyer));
    const owed = loanWagesOwed(state);
    const from = marketProfile(state, club, owed[clubId] || 0);
    const rank = from.peers[player.position].indexOf(player);
    const entry = marketEntry(from, player, rank, true);
    const candidates = [];
    for (const buyer of Object.values(state.clubs)) {
      if (!marketActive(state, buyer) || humans.has(buyer.id) || committed.has(buyer.id) || buyer.players.length >= 32 ||
          !marketWindow(state, buyer) || marketCooling(state, buyer.id, player.id)) continue;
      const profile = marketProfile(state, buyer, owed[buyer.id] || 0);
      const quote = marketQuote(state, profile, entry, 5);
      if (quote) candidates.push({ profile, quote });
    }
    candidates.sort((a, b) => b.quote.price - a.quote.price || b.quote.score - a.quote.score || a.profile.club.id.localeCompare(b.profile.club.id));
    const offers = candidates.slice(0, Math.max(0, 5 - existing.length)).map(({ profile, quote }) => addMarketOffer(state, profile, quote, 'incoming'));
    return [...existing, ...offers];
  }
  /* Venda imediata (ligas online): vender é sempre na hora, com ou sem interesse dos clubes. O vendedor recebe 80% do
     valor de mercado; compra o clube do computador com janela aberta, vaga no elenco e caixa para pagar (o mais rico do
     mesmo país primeiro, depois o mais rico do mundo). Mesmo motor no aparelho e no servidor: escolha determinística. */
  const QUICK_SALE = 0.8;
  function quickSalePrice(player) { return Math.round(playerPrice(player) * QUICK_SALE / 1000) * 1000; }
  function quickSaleBuyer(state, clubId, player) {
    const club = state.clubs[clubId], price = quickSalePrice(player);
    const humans = new Set(state.coaches.map(coach => coach.clubId));
    const buyers = Object.values(state.clubs).filter(buyer => buyer.id !== clubId && !humans.has(buyer.id) && !buyer.guest && marketActive(state, buyer) &&
      marketWindow(state, buyer) && buyer.players.length < 32 && buyer.budget >= price);
    buyers.sort((a, b) => (b.country === club.country) - (a.country === club.country) || b.budget - a.budget || a.id.localeCompare(b.id));
    return buyers[0] || null;
  }
  // Prévia da venda (a tela mostra antes de confirmar): { buyer, price } ou { error }.
  function quickSaleCheck(state, clubId, playerId) {
    const club = state.clubs[clubId], player = club?.players.find(entry => entry.id === playerId);
    if (state.complete) return { error: 'A janela reabre na próxima temporada.' };
    if (!state.coaches.some(coach => coach.clubId === clubId)) return { error: 'Só o treinador do clube pode vender.' };
    if (!player) return { error: 'O jogador já saiu do elenco.' };
    if (player.loan) return { error: 'Jogador emprestado não pode ser negociado.' };
    if (player.precontract || player.retiring) return { error: 'Este jogador firmou pré-contrato ou vai se aposentar.' };
    if (!marketEligible(player)) return { error: 'Este jogador não pode ser vendido agora.' };
    if (!canRelease(club, player)) return { error: 'O elenco precisa manter um mínimo de jogadores nessa posição: contrate outro antes de vender.' };
    if (!marketWindow(state, club)) return { error: 'A janela de transferências está fechada.' };
    const buyer = quickSaleBuyer(state, clubId, player);
    if (!buyer) return { error: 'Nenhum clube tem caixa para pagar esse valor agora.' };
    return { buyer, price: quickSalePrice(player) };
  }
  function quickSell(state, clubId, playerId) {
    const club = state.clubs[clubId], player = club?.players.find(entry => entry.id === playerId);
    const check = quickSaleCheck(state, clubId, playerId);
    if (check.error) throw Error(check.error);
    const buyer = check.buyer;
    const done = transfer(state, clubId, buyer.id, playerId, true, quickSalePrice(player));
    state.news.unshift({ week: state.week, text: club.name + ' vendeu ' + player.name + ' ao ' + buyer.name + ' por ' + money(done.price) + '.' });
    return { player: done.player.name, buyer: buyer.name, buyerId: buyer.id, price: done.price };
  }
  function marketCooling(state, buyer, player) {
    return (state.marketDeclined?.[marketPair(buyer, player)] || 0) >= state.week;
  }
  function marketListings(state, clubId) {
    return (state.transferList || []).filter(entry => entry.clubId === clubId);
  }
  function clearPlayerMarket(state, clubId, playerId) {
    if (state.offers?.length) state.offers = state.offers.filter(entry => entry.clubId !== clubId || entry.playerId !== playerId);
    if (state.transferList?.length) unlistMarketPlayer(state, clubId, playerId);
  }
  function settleCpuOffers(state) {
    const bids = (state.offers || []).filter(offer => offer.kind === 'cpu' && offer.created < state.week);
    bids.sort((a, b) => b.price - a.price || a.created - b.created || a.buyer.localeCompare(b.buyer));
    if (!bids.length) return;
    const settled = new Set(bids);
    const owed = loanWagesOwed(state);
    for (const offer of bids) {
      const seller = state.clubs[offer.clubId], player = seller.players.find(entry => entry.id === offer.playerId);
      if (!player || !canRelease(seller, player) || !marketOfferTerms(state, offer, player, offer.price, owed) ||
          offer.price < askingPrice(state, player, seller.id)) continue;
      transfer(state, seller.id, offer.buyer, player.id, false, offer.price, offer.terms);
      // A transferência remove também as demais propostas pelo jogador.
    }
    state.offers = state.offers.filter(offer => !settled.has(offer));
  }
  function placeCpuBids(state, scouting, humans) {
    const assigned = new Set();
    const competition = new Map();
    for (const offer of state.offers) {
      competition.set(offer.playerId, (competition.get(offer.playerId) || 0) + 1);
    }
    const free = new Set((state.freeAgents || []).map(entry => entry.player.id));
    // A primeira escolha tem prioridade. Quando um leilão está cheio, o clube passa ao próximo alvo.
    for (let rank = 0; rank < MARKET_SHORTLIST; rank++) {
      const bids = scouting.flatMap(({ profile, shortlist }) =>
        !assigned.has(profile.club.id) && shortlist[rank] ? [{ profile, quote: shortlist[rank] }] : []);
      bids.sort((a, b) => b.quote.price - a.quote.price || compareMarketQuotes(a.quote, b.quote) ||
        a.profile.club.id.localeCompare(b.profile.club.id));
      for (const { profile, quote } of bids) {
        const { player, from } = quote;
        if (from) {
          const waiting = competition.get(player.id) || 0;
          if (waiting >= MARKET_BIDS_PER_PLAYER) continue;
          competition.set(player.id, waiting + 1);
          addMarketOffer(state, profile, quote, humans.has(from.club.id) ? 'incoming' : 'cpu');
        } else {
          if (!free.delete(player.id)) continue;
          hireFreeAgent(state, profile.club.id, player.id, quote.terms);
        }
        assigned.add(profile.club.id);
      }
    }
  }
  function cpuMarket(state) {
    refreshMarketOffers(state);
    settleCpuOffers(state);
    const reviewing = new Set(state.countries.filter(code => marketWindow(state, { country: code }) && marketReview(state, code)));
    if (!reviewing.size) return;
    const humans = new Set(state.coaches.map(coach => coach.clubId));
    const busy = new Set(state.offers.map(offer => offer.buyer));
    const owed = loanWagesOwed(state);
    const clubs = Object.values(state.clubs).filter(club => marketActive(state, club));
    const reviewClubs = clubs.filter(club => reviewing.has(club.country) && !humans.has(club.id) && !busy.has(club.id) &&
      club.players.length < 32 && club.budget > wagesOf(club) * Math.min(11, state.lastWeek - state.week + 3));
    if (!reviewClubs.length) return;
    const profiles = clubs.map(club => marketProfile(state, club, owed[club.id] || 0));
    const activeBuyers = new Set(reviewClubs.map(club => club.id));
    const listed = new Set((state.transferList || []).map(entry => entry.playerId));
    // O índice por setor e força evita comparar cada clube com todos os jogadores do mundo.
    const pool = Object.fromEntries(positions.map(position => [position, new Map()]));
    const add = entry => {
      const group = pool[entry.player.position];
      const skill = Math.floor(entry.player.skill);
      if (!group.has(skill)) group.set(skill, []);
      group.get(skill).push(entry);
    };
    for (const profile of profiles) {
      if (profile.club.players.length <= 16) continue;
      for (const position of positions) {
        if (profile.counts[position] <= MARKET_MIN[position]) continue;
        profile.peers[position].forEach((player, rank) => {
          if (marketEligible(player) && player.marketYear !== state.year) add(marketEntry(profile, player, rank, listed.has(player.id)));
        });
      }
    }
    for (const { player } of state.freeAgents || []) {
      if (marketEligible(player)) add(marketEntry(null, player, 0));
    }
    for (const group of Object.values(pool)) {
      for (const entries of group.values()) entries.sort((a, b) => a.ask - b.ask);
    }
    const scouting = [];
    for (const profile of profiles) {
      const { club, counts, weeklyCosts, reserveWeeks } = profile;
      if (!activeBuyers.has(club.id) || club.budget <= weeklyCosts * reserveWeeks) continue;
      const signings = club.players.filter(player => player.marketYear === state.year);
      if (signings.length >= 3 && club.players.length >= 22) continue;
      const canWait = marketDeadline(state, club) > state.week;
      const minimum = club.players.length >= 27 ? 8 : 6;
      const shortlist = [];
      for (const position of positions) {
        const target = marketPosition(profile, position);
        if (target.salaryLimit < 900 * MONEY || counts[position] > target.depth + 2 || (position === 'GOL' && counts.GOL >= 3) ||
            (counts[position] >= SQUAD_MIN[position] && signings.some(player => player.position === position))) continue;
        const first = Math.max(0, Math.floor(target.rotationSkill - (counts[position] < target.depth ? 7 : 3)));
        const last = Math.min(100, Math.floor(club.strength + 22 - (club.division - 1) * 3));
        for (let skill = first; skill <= last; skill++) {
          for (const entry of pool[position].get(skill) || []) {
            if (entry.ask > target.maxFee) break;
            if (entry.minimumSalary > target.salaryLimit || entry.from === profile ||
                (state.marketDeclined && marketCooling(state, club.id, entry.player.id))) continue;
            const incoming = entry.from && humans.has(entry.from.club.id);
            // O vendedor precisa de uma rodada para comparar as propostas da CPU.
            if (entry.from && !incoming && !canWait) continue;
            const quote = marketQuote(state, profile, entry, minimum, target);
            if (!quote || (shortlist.length === MARKET_SHORTLIST && compareMarketQuotes(quote, shortlist.at(-1)) >= 0)) continue;
            shortlist.push(quote);
            shortlist.sort(compareMarketQuotes);
            if (shortlist.length > MARKET_SHORTLIST) shortlist.pop();
          }
        }
      }
      if (shortlist.length) scouting.push({ profile, shortlist });
    }
    placeCpuBids(state, scouting, humans);
  }
  function toggleWatch(state, clubId, playerId) {
    const club = state.clubs[clubId];
    if (!club || typeof playerId !== 'string' || !playerId) throw Error('Atleta inválido.');
    const list = club.watch ||= [];
    if (list.includes(playerId)) { list.splice(list.indexOf(playerId), 1); return false; }
    if (list.length >= 60) throw Error('A lista de observação tem 60 jogadores.');
    if (!(state.freeAgents || []).some(entry => entry.player.id === playerId) &&
        !Object.values(state.clubs).some(team => team.players.some(player => player.id === playerId))) throw Error('Atleta indisponível.');
    list.push(playerId);
    return true;
  }
  function transfer(state, from, to, playerId, selling = false, agreed = null, terms = null) {
    if (state.complete) throw Error('A janela reabre na próxima temporada.');
    const origin = state.clubs[from], destination = state.clubs[to];
    if (!sellerActive(state, origin) || !marketActive(state, destination) || from === to) throw Error('Clubes da transferência inválidos.');
    if (origin.guest && !state.coaches.some(coach => coach.clubId === to)) throw Error('Clubes da transferência inválidos.');
    requireMarket(state, destination);
    const index = origin.players.findIndex(player => player.id === playerId);
    if (index < 0) throw Error('O jogador já saiu desse clube.');
    const player = origin.players[index];
    if (player.loan) throw Error('Jogador emprestado não pode ser negociado.');
    if (player.precontract || player.retiring) throw Error('Este jogador firmou pré-contrato ou vai se aposentar.');
    if (!canRelease(origin, player)) {
      throw Error('O clube de origem precisa manter cobertura no elenco.');
    }
    if (destination.players.length >= 35) throw Error('O clube de destino atingiu o limite do elenco.');
    if (agreed !== null && (!Number.isSafeInteger(Math.round(agreed)) || typeof agreed !== 'number' || agreed < 0)) throw Error('Preço de transferência inválido.');
    if (terms) assertTerms(terms);
    const price = agreed !== null ? Math.round(agreed) : selling ? Math.round(playerPrice(player) * 0.8) : playerPrice(player);
    const bonus = terms?.bonus || 0;
    if (destination.budget < price + bonus) throw Error('O clube de destino tem saldo insuficiente.');
    const salary = terms ? Math.round(terms.salary / 100) * 100 : Math.max(player.salary, salaryDemand(player));
    checkBudgets(state, destination, price + bonus, salary, budgetRelief);
    detachPlayer(origin, player);
    destination.players.push(player);
    nationCache.delete(state);
    clearPlayerMarket(state, from, playerId);
    player.marketYear = state.year;
    setPlayerTerms(player, terms || { salary: Math.max(player.salary, salaryDemand(player)), years: 2 });
    if (bonus) cash(destination, state.week, 'Luvas · ' + player.name, -bonus, 'salarios');
    cash(origin, state.week, 'Venda · ' + player.name, price, 'vendas');
    cash(destination, state.week, 'Contratação · ' + player.name, -price, 'compras');
    spendBudget(state, destination, price + bonus);
    earnBudget(state, origin, price);
    ledger(state, { playerId, name: player.name, from, to, price }, player);
    return { player, price, origin, destination };
  }

  /* ---------- troca: jogadores + dinheiro ----------
     O treinador pode oferecer até dois jogadores do elenco para cobrir parte do preço. O clube vendedor avalia cada um
     pelo que precisa: jogador bem abaixo do nível do time, veterano demais ou de posição em que já sobra gente não
     interessa (vale zero e trava a troca); um ou dois do seu elenco que encaixam no que falta a eles são "os que eles
     querem" e valem mais que o preço de mercado. O jogador oferecido precisa aceitar ir para lá. */
  const SWAP_LIMIT = 2;
  let budgetRelief = 0; // salários que saem na mesma troca (descontados do teto da folha)
  const SWAP_STARTERS = { GOL: 1, DEF: 4, MEI: 3, ATA: 3 };
  function swapContext(seller, position) {
    const peers = seller.players.filter(peer => peer.position === position).map(peer => peer.skill).sort((a, b) => b - a);
    const need = { GOL: 2, DEF: 6, MEI: 6, ATA: 4 }[position] || 5;
    const level = seller.players.map(peer => peer.skill).sort((a, b) => b - a).slice(0, 11);
    const base = level.reduce((sum, value) => sum + value, 0) / Math.max(1, level.length);
    return { peers, need, base };
  }
  function swapFree(player) { return !player.loan && !player.precontract && !player.retiring; }
  // Por que o clube não quer esse jogador (texto curto) ou null se ele interessa.
  function swapRefusal(state, sellerId, player) {
    const seller = state.clubs[sellerId];
    if (!seller) return 'sem clube';
    const { peers, need, base } = swapContext(seller, player.position);
    if (player.skill < base - 8) return 'abaixo do nível do time';
    if (player.age >= 33) return 'veterano demais';
    if (peers.length >= need + 2 && player.skill <= (peers[need - 1] ?? 0)) return 'já sobra gente na posição';
    return null;
  }
  // Até dois jogadores do comprador que o vendedor quer de verdade: encaixam numa posição carente ou viram titulares lá.
  function swapWanted(state, sellerId, buyerId) {
    const seller = state.clubs[sellerId], buyer = state.clubs[buyerId];
    if (!seller || !buyer || sellerId === buyerId) return [];
    const picks = buyer.players.filter(player => swapFree(player) && player.age <= 29 && !swapRefusal(state, sellerId, player)).map(player => {
      const { peers, need, base } = swapContext(seller, player.position);
      const short = peers.length < need, starter = player.skill > (peers[SWAP_STARTERS[player.position] - 1] ?? 0);
      if (player.skill < base - 3 || (!short && !starter)) return null;
      const left = buyer.players.filter(entry => entry !== player && entry.position === player.position).length;
      if (left < MARKET_MIN[player.position] || !moveAppeal(state, player, sellerId)) return null;
      return [player, player.skill - base + (short ? 4 : 0) + (starter ? 3 : 0) + (player.age <= 24 ? 2 : 0) + hash(player.id + sellerId) % 3];
    }).filter(Boolean).sort((a, b) => b[1] - a[1]);
    return picks.slice(0, SWAP_LIMIT).map(([player]) => player.id);
  }
  // Interesse do vendedor num jogador oferecido: 'quer', 'ok' ou 'nao' (com o motivo).
  function swapInterest(state, sellerId, player, buyerId = null) {
    if (!swapFree(player)) return { level: 'nao', why: 'não pode entrar na negociação' };
    const why = swapRefusal(state, sellerId, player);
    if (why) return { level: 'nao', why };
    if (buyerId && swapWanted(state, sellerId, buyerId).includes(player.id)) return { level: 'quer', why: 'encaixa no que eles precisam' };
    return { level: 'ok', why: '' };
  }
  function swapValue(state, sellerId, player, buyerId = null) {
    const seller = state.clubs[sellerId];
    if (!seller || !swapFree(player)) return 0;
    const interest = swapInterest(state, sellerId, player, buyerId);
    if (interest.level === 'nao') return 0;
    const { peers, need } = swapContext(seller, player.position);
    let factor = .72;
    if (peers.length < need) factor += .12;
    if (player.skill > (peers[Math.min(peers.length - 1, Math.ceil(need / 2))] ?? 0)) factor += .1;
    if (player.age >= 31) factor -= .15; else if (player.age <= 23) factor += .05;
    factor = interest.level === 'quer' ? Math.max(factor, .9) * 1.25 : clamp(factor, .1, 1);
    return Math.max(0, Math.round(playerPrice(player) * Math.min(factor, 1.3) / 10000) * 10000);
  }
  function swapCheck(state, sellerId, buyerId, ids) {
    const buyer = state.clubs[buyerId], seller = state.clubs[sellerId];
    if (!Array.isArray(ids) || ids.length > SWAP_LIMIT || new Set(ids).size !== ids.length) throw Error('Ofereça no máximo ' + SWAP_LIMIT + ' jogadores.');
    const players = ids.map(id => buyer?.players.find(player => player.id === id));
    if (players.some(player => !player)) throw Error('Jogador oferecido não está no seu elenco.');
    const left = buyer.players.filter(player => !ids.includes(player.id));
    for (const player of players) {
      if (!swapFree(player)) throw Error(player.name + ' não pode entrar na negociação.');
      if (!moveAppeal(state, player, sellerId)) throw Error(player.name + ' não aceita ir para o ' + seller.name + '.');
      if (left.filter(entry => entry.position === player.position).length < MARKET_MIN[player.position]) throw Error('Seu elenco ficaria sem cobertura na posição de ' + player.name + '.');
    }
    if (seller.players.length + players.length - 1 > 35) throw Error('O ' + seller.name + ' não tem espaço no elenco para tantos jogadores.');
    return players;
  }
  // Contraproposta do vendedor: os jogadores que ele quer + o dinheiro que falta (null se não há quem ele queira).
  function swapCounter(state, sellerId, buyerId, asking) {
    const ids = swapWanted(state, sellerId, buyerId);
    if (!ids.length) return null;
    const buyer = state.clubs[buyerId];
    const worth = id => swapValue(state, sellerId, buyer.players.find(player => player.id === id), buyerId);
    // Se um só já cobre o preço, o clube pede só esse (o de menor valor entre os que cobrem); senão, os dois + o que faltar.
    const single = ids.filter(id => worth(id) >= asking).sort((a, b) => worth(a) - worth(b))[0];
    const pick = single ? [single] : ids;
    const value = pick.reduce((sum, id) => sum + worth(id), 0);
    return { ids: pick, names: pick.map(id => buyer.players.find(player => player.id === id).name), money: Math.max(0, asking - value) };
  }
  // Proposta com dinheiro + jogadores a um clube da IA (ou convidado). Devolve { accepted, total, asking, values, refused, counter }.
  function swapOffer(state, sellerId, buyerId, targetId, money, ids, terms = null) {
    const seller = state.clubs[sellerId], buyer = state.clubs[buyerId];
    if (!seller || !buyer || state.coaches.some(coach => coach.clubId === sellerId)) throw Error('Troca disponível só com clubes da IA.');
    const target = seller.players.find(player => player.id === targetId);
    if (!target) throw Error('O jogador já saiu desse clube.');
    if (!Number.isSafeInteger(money) || money < 0) throw Error('Valor inválido.');
    const players = swapCheck(state, sellerId, buyerId, ids);
    const values = players.map(player => swapValue(state, sellerId, player, buyerId));
    const asking = askingPrice(state, target, sellerId), total = money + values.reduce((sum, value) => sum + value, 0);
    const refused = players.map(player => ({ id: player.id, name: player.name, why: swapRefusal(state, sellerId, player) })).filter(entry => entry.why);
    if (refused.length || total < asking) {
      const counter = swapCounter(state, sellerId, buyerId, asking);
      // Só vale como contraproposta se for diferente do que já foi oferecido.
      const same = counter && counter.ids.length === ids.length && counter.ids.every(id => ids.includes(id)) && money >= counter.money;
      return { accepted: false, total, asking, values, refused, counter: same ? null : counter };
    }
    budgetRelief = players.reduce((sum, player) => sum + player.salary, 0);
    let deal;
    try { deal = transfer(state, sellerId, buyerId, targetId, false, money, terms); } finally { budgetRelief = 0; }
    for (const player of players) {
      detachPlayer(buyer, player);
      clearPlayerMarket(state, buyerId, player.id);
      seller.players.push(player);
      player.marketYear = state.year;
      setPlayerTerms(player, { salary: Math.max(player.salary, salaryDemand(player)), years: 2 });
      ledger(state, { playerId: player.id, name: player.name, from: buyerId, to: sellerId, price: 0, swap: true }, player);
    }
    if (seller.guest) seller.touched = true;
    assignPositions(seller);
    nationCache.delete(state);
    return { accepted: true, total, asking, values, deal };
  }

  /* ---------- categorias de base ---------- */
  // Investimento por rodada em cada nível da base: melhora a qualidade da peneira, a precisão do olheiro e a evolução dos juniores.
  const ACADEMY_COST = { 1: 8000, 2: 18000, 3: 32000, 4: 50000, 5: 75000 };
  // Custo da base pelo porte do clube: clube pequeno paga menos pelo mesmo nível.
  function academyCost(club, level) { return Math.round(ACADEMY_COST[level] * MONEY * clamp(typicalPayroll(club) / (400000 * MONEY), .25, 1.5) / 100) * 100; }
  // Treinador humano escolhe até 7 garotos por peneira (10 fazem teste); a CPU segue com 2 por temporada.
  const YOUTH_LIMIT = 16, PENEIRA_PICKS = 7, PENEIRA_TRIALS = 10, CPU_PICKS = 2, START_YOUTH_MAX = 8;
  const YOUTH_POSITIONS = ['GOL', 'DEF', 'DEF', 'MEI', 'MEI', 'ATA', 'ATA', 'DEF', 'MEI'];
  function ensureCareerFields(state) {
    state.peneira ||= {};
    state.options ||= { ...defaultOptions(), regionais: [] };
    state.holders ||= {};
    state.retireTalks ||= [];
    state.jobOffers ||= [];
    state.alerts ||= [];
    for (const club of Object.values(state.clubs)) {
      club.youth ||= [];
      if (!(club.academy >= 1)) club.academy = club.division === 1 ? 2 : 1;
    }
    ensureTrainingCentre(state);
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
    const id = club.id + ':b' + state.year + '-' + tag;
    const name = playerName(rng);
    const position = YOUTH_POSITIONS[Math.floor(rng() * YOUTH_POSITIONS.length)];
    const roles = detailCycle[position];
    return {
      id, name, position, pos: roles[hash(id + '|posição') % roles.length],
      nat: /^[A-Z]{3}$/.test(club.country) ? club.country : undefined,
      age: 15 + Math.floor(rng() * 3), skill, start: skill, ceiling, scouted: clamp(ceiling + error, 45, 96), potential: clamp(Math.round((ceiling - 40) / 7), 3, 8),
      fitness: 100, goals: 0, salary: 0, youth: true
    };
  }
  // Carreira nova: todo clube já tem a sua base (4 a 6 juniores de 15 a 18 anos), sem depender da peneira.
  function foundYouth(state, club) {
    club.youth ||= [];
    if (club.youth.length) return; // o banco de dados já trouxe os juniores do clube
    const count = 4 + hash(club.id + '|base-inicial') % 3;
    for (let index = 0; index < count && club.youth.length < START_YOUTH_MAX; index++) {
      const kid = youthProspect(state, club, 'i' + index);
      const grown = hash(kid.id + '|idade') % 4;
      kid.age = 15 + grown;
      kid.skill = kid.start = clamp(kid.skill + grown * 2, 30, Math.min(72, kid.ceiling));
      club.youth.push(kid);
    }
  }
  // Estrelas de potencial (1 a 5, de meia em meia) a partir da força máxima estimada.
  function potentialStars(value) { return clamp(Math.round((value - 50) / 9 * 2) / 2 + .5, .5, 5); }
  function openPeneira(state, club, human) {
    const prospects = Array.from({ length: human ? PENEIRA_TRIALS : 3 }, (_, index) => youthProspect(state, club, index));
    if (human) { state.peneira[club.id] = { year: state.year, picks: 0, prospects }; return; }
    prospects.sort((a, b) => b.ceiling - a.ceiling).slice(0, CPU_PICKS).forEach(prospect => {
      if (club.youth.length < 10) club.youth.push(prospect);
    });
  }
  function signProspect(state, clubId, prospectId) {
    const club = state.clubs[clubId], peneira = state.peneira[clubId];
    const prospect = peneira?.prospects.find(entry => entry.id === prospectId);
    if (!prospect) throw Error('Esse garoto não está mais na peneira.');
    if (peneira.picks >= PENEIRA_PICKS) throw Error('Você já escolheu ' + PENEIRA_PICKS + ' garotos nesta peneira.');
    if (club.youth.length >= YOUTH_LIMIT) throw Error('A base já tem ' + YOUTH_LIMIT + ' juniores. Promova ou dispense alguém antes.');
    const cost = PROSPECT_COST * club.academy;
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
    // Subir da base para o profissional não tem limite (o teto de 35 vale só para contratações).
    nationCache.delete(state);
    return promoteAcademyPlayer(club, player);
  }
  function promoteAcademyPlayer(club, player) {
    club.youth = club.youth.filter(entry => entry !== player);
    delete player.youth;
    delete player.scouted;
    Object.assign(player, { salary: Math.max(2000 * MONEY, Math.round(salaryDemand(player) * .6 / 100) * 100), contract: 3, fitness: 100,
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
        // Ganho esperado na temporada (até 6), repartido pelas rodadas: cresce com a academia, a distância do
        // teto e o ritmo do garoto. Antes eram cerca de 12 pontos por ano e a base chegava pronta ao teto.
        const pace = .7 + hash(player.id + '|ritmo') % 61 / 100;
        const season = Math.min(6, (player.ceiling - player.skill) * (.14 + (club.academy || 1) * .03) * pace);
        if (rng() < season / Math.max(10, state.lastWeek || 38)) player.skill++;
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
    const chance = player.age >= 40 ? 0 : clamp(.2 + Number(raise) * 1.4 + (player.age <= 35 ? .18 : 0) - (player.age >= 37 ? .25 : 0) + (player.skill >= 70 ? .08 : 0), .05, .9);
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
      for (const player of club.players.filter(entry => entry.retiring || entry.age >= 40)) {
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
  const MARKET_MIN = { GOL: 2, DEF: 5, MEI: 5, ATA: 3 };
  function canRelease(club, player) {
    return club.players.length > 15 &&
      club.players.filter(entry => entry.position === player.position).length > MARKET_MIN[player.position];
  }
  function freeAgent(state, club, position, index) {
    const rng = random(state.seed + '|livre|' + state.year + '|' + club.id + '|' + index);
    const skill = clamp(Math.round((club.strength || 60) - 6 + rng() * 10), 38, 88);
    return { id: club.id + ':l' + state.year + '-' + index, name: playerName(rng), position, pos: rosterPosition(club.players, position), nat: club.country, age: 21 + Math.floor(rng() * 9), skill,
      potential: 3 + Math.floor(rng() * 5), fitness: 100, goals: 0, salary: Math.round(baseWage(skill) / 100) * 100, contract: 2,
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
        const mandatory = Boolean(position);
        if (!mandatory && (human || club.players.length >= 22)) break;
        if (!position) position = ['DEF', 'MEI', 'ATA', 'MEI', 'DEF'][club.players.length % 5];
        const junior = !human && club.youth.filter(player => player.position === position && player.age >= 16).sort((a, b) => b.skill - a.skill)[0];
        if (junior) { promoteAcademyPlayer(club, junior); continue; }
        // Reposição gratuita só para o mínimo obrigatório, igualmente para humanos e CPU.
        // Para ampliar o elenco, a IA usa a base ou o mercado (com custos e contratos normais).
        if (!mandatory) break;
        const player = freeAgent(state, club, position, added++);
        club.players.push(player);
        if (human) state.news.unshift({ week: 1, text: player.name + ' (' + position + ') chegou sem custo para completar o elenco do ' + club.name + '.' });
      }
      assignPositions(club);
    }
  }

  function emergencyCallup(state, club, fixture, human) {
    const ready = () => club.players.filter(player => available(player, fixture));
    if (ready().length >= 11) return;
    const called = [];
    const lacking = () => {
      const have = ready();
      return Object.entries({ GOL: 1, DEF: 4, MEI: 3, ATA: 2 }).find(([position, count]) => have.filter(player => player.position === position).length < count)?.[0] ||
        ['DEF', 'MEI', 'ATA', 'MEI', 'DEF'][have.length % 5];
    };
    for (let guard = 0; ready().length < 11 && guard < 11; guard++) {
      const position = lacking();
      const youth = (club.youth || []).filter(player => player.age >= 16);
      const junior = youth.filter(player => player.position === position).sort((a, b) => b.skill - a.skill)[0] || youth.sort((a, b) => b.skill - a.skill)[0];
      if (junior) { promoteAcademyPlayer(club, junior); called.push(junior); continue; }
      const player = freeAgent(state, club, position, 'e' + state.week + '-' + guard);
      if (club.players.some(entry => entry.id === player.id)) break;
      club.players.push(player); called.push(player);
    }
    if (!called.length) return;
    assignPositions(club);
    nationCache.delete(state);
    if (human) state.news.unshift({ week: state.week, text: 'Elenco sem 11 disponíveis: ' + called.map(player => player.name + ' (' + player.position + ')').join(', ') + (called.length > 1 ? ' foram chamados' : ' foi chamado') + ' para o ' + club.name + ' não perder por W.O.' });
  }

  /* ---------- diretoria, demissão e propostas de emprego ---------- */
  function standingOf(state, club) {
    const league = state.leagues[club.country + '-' + club.division];
    if (!league) return null;
    const rows = sortTable(league.table, state.clubs, league.rulesEdition);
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
  /* ---------- Verbas da temporada (só clubes de treinador) ----------
     Contratações (taxas, luvas, empréstimos e opções de compra) podem usar todo o saldo em caixa, sem teto. A folha
     salarial é separada: o teto (salário por rodada que o elenco pode somar) é definido pela diretoria a cada temporada
     e só sobe numa reunião. spent/sold só registram o movimento da temporada. Clubes da IA seguem as regras antigas. */
  const BUDGET_MEETINGS = 3;
  function isCoachClub(state, clubId) { return state.coaches.some(coach => coach.clubId === clubId); }
  /* Regras de verba das ligas online (state.budgetRules = { from: ano }): contratações nunca têm teto (só o caixa
     limita). Na temporada `from` o teto da folha vale 50% a mais; a partir da seguinte, o teto da folha é calculado pelo
     porte (folha típica de um clube daquele nível). */
  const BUDGET_BOOST = 1.5;
  const capsActive = state => !!state.budgetRules && state.year > state.budgetRules.from;
  function budgetDefaults(state, club) {
    const wages = wagesOf(club), typical = typicalPayroll(club);
    if (capsActive(state)) return { year: state.year, wage: Math.round(Math.max(wages * 1.1, typical * 1.25) / 1000) * 1000, spent: 0, sold: 0, meetings: 0, meetWeek: -9 };
    const boost = state.budgetRules && state.year === state.budgetRules.from ? BUDGET_BOOST : 1;
    return { year: state.year, wage: Math.round(Math.max(wages * 1.12, typical * 1.1) * boost / 1000) * 1000, spent: 0, sold: 0, meetings: 0, meetWeek: -9 };
  }
  /* Liga online antiga: liga as regras novas uma vez. A temporada atual fica sem teto de transferências e com a folha
     50% maior (inclusive o que a diretoria já tinha liberado); os tetos calculados começam na próxima temporada.
     Devolve os nomes dos clubes ajustados (vazio se já estava ligada). */
  function applyBudgetRules(state) {
    if (state.budgetRules) return [];
    state.budgetRules = { from: state.year };
    const names = [];
    for (const coach of state.coaches) {
      const club = coach.clubId && state.clubs[coach.clubId];
      if (!club) continue;
      if (club.budgets?.year === state.year) { club.budgets.wage = Math.round(club.budgets.wage * BUDGET_BOOST / 1000) * 1000; delete club.budgets.transfer; delete club.budgets.transferStart; }
      else club.budgets = budgetDefaults(state, club);
      names.push(club.name);
    }
    if (names.length) state.news.unshift({ week: state.week, text: 'Liga: as contratações não têm teto (só o caixa limita) e, nesta temporada, o teto da folha salarial subiu 50% para todos os treinadores. A partir da próxima, cada diretoria define o teto da folha pelo porte do clube.' });
    return names;
  }
  function ensureBudgets(state, club) {
    if (!club || !isCoachClub(state, club.id)) return null;
    if (club.budgets?.year !== state.year) club.budgets = budgetDefaults(state, club);
    return club.budgets;
  }
  // Leitura para a interface (não grava nada).
  function budgetView(state, clubId) {
    const club = state.clubs[clubId];
    if (!club || !isCoachClub(state, clubId)) return null;
    const budgets = club.budgets?.year === state.year ? club.budgets : budgetDefaults(state, club);
    const coach = state.coaches.find(entry => entry.clubId === clubId);
    const board = coach?.office?.clubId === clubId ? Math.round(coach.office.board) : boardConfidence(state, clubId);
    const capped = budgets.transfer != null;
    return { ...budgets, capped, transfer: capped ? Math.max(0, Math.min(club.budget, budgets.transfer)) : Math.max(0, club.budget), payroll: wagesOf(club), room: budgets.wage - wagesOf(club), cash: club.budget, board,
      meetingsLeft: Math.max(0, BUDGET_MEETINGS - budgets.meetings), canMeet: budgets.meetings < BUDGET_MEETINGS && budgets.meetWeek !== state.week && !state.complete,
      rounds: state.complete ? 0 : Math.max(1, state.lastWeek - state.week + 1) };
  }
  // fee: dinheiro das contratações (só o caixa limita); wage: salário por rodada que entra na folha; relief: salário que sai.
  function checkBudgets(state, club, fee, wage = 0, relief = 0) {
    const budgets = ensureBudgets(state, club);
    if (!budgets) return;
    if (budgets.transfer != null && fee > 0 && fee > budgets.transfer) throw Error('A verba de transferências da temporada não cobre esse valor (resta ' + money(Math.max(0, budgets.transfer)) + '). Peça mais verba à diretoria em Finanças.');
    const before = wagesOf(club), after = before - relief + wage;
    if (after > before && after > budgets.wage) throw Error('O salário estoura o teto da folha salarial (' + money(budgets.wage * 4) + ' por mês). Peça um teto maior à diretoria em Finanças.');
  }
  function spendBudget(state, club, fee) {
    const budgets = ensureBudgets(state, club);
    if (!budgets || !fee) return;
    if (budgets.transfer != null) budgets.transfer -= fee;
    budgets.spent += fee;
  }
  function earnBudget(state, club, price) {
    const budgets = ensureBudgets(state, club);
    if (!budgets || !price) return;
    // Com teto: metade do valor das vendas volta para a verba de contratações.
    if (budgets.transfer != null) budgets.transfer += Math.round(price * .5);
    budgets.sold += price;
  }
  function seasonBudgets(state) {
    for (const coach of state.coaches) {
      const club = coach.clubId && state.clubs[coach.clubId];
      if (club) club.budgets = budgetDefaults(state, club);
    }
  }
  /* Reunião com a diretoria para pedir um teto maior para a folha. Até três por temporada, uma por rodada. A resposta
     depende da confiança da diretoria e do caixa: com o caixa apertado, ela recusa mesmo confiando no treinador.
     kind: 'folha' ('transferencias' é de versões antigas e é recusado). */
  function askBoardBudget(state, clubId, kind) {
    const club = state.clubs[clubId];
    if (!['transferencias', 'folha'].includes(kind)) throw Error('Pedido inválido.');
    const budgets = ensureBudgets(state, club);
    if (kind === 'transferencias' && budgets?.transfer == null) throw Error('Contratações já podem usar todo o saldo em caixa: não há verba a pedir.');
    if (!budgets) throw Error('Só o clube do treinador pode pedir verba.');
    if (state.complete) throw Error('A temporada terminou; a diretoria define as verbas da próxima.');
    if (budgets.meetings >= BUDGET_MEETINGS) throw Error('A diretoria já recebeu você ' + BUDGET_MEETINGS + ' vezes nesta temporada.');
    if (budgets.meetWeek === state.week) throw Error('A diretoria já recebeu você nesta rodada.');
    budgets.meetings++; budgets.meetWeek = state.week;
    const index = state.coaches.findIndex(coach => coach.clubId === clubId);
    const office = index >= 0 ? ensureOffice(state, index) : null;
    const board = office ? office.board : boardConfidence(state, clubId);
    const wages = wagesOf(club), rounds = Math.max(1, state.lastWeek - state.week + 1);
    // Dinheiro livre: caixa menos uma reserva de 6 rodadas de folha.
    const free = club.budget - wages * 6;
    let reason = '';
    const transfer = kind === 'transferencias';
    const wanted = transfer ? Math.round(Math.max(budgets.transferStart || 0, typicalPayroll(club) * 4) * .25 / 1e5) * 1e5 : Math.round(budgets.wage * .1 / 1000) * 1000;
    let granted = transfer ? Math.max(0, Math.min(wanted, Math.round(free * .3 / 1e5) * 1e5)) : Math.max(0, Math.min(wanted, Math.round(free * .4 / rounds / 1000) * 1000));
    if (granted < wanted * .3) { granted = 0; reason = transfer ? 'Com o caixa atual, a diretoria não libera mais dinheiro para contratações.' : 'Com o caixa atual, a diretoria não aceita aumentar a folha.'; }
    if (granted) {
      const chance = clamp((board - 30) / 45, .05, .95);
      if (random(state.seed + '|verba|' + state.year + '|' + state.week + '|' + clubId + '|' + kind)() >= chance) {
        granted = 0; reason = board < 50 ? 'A diretoria não confia no trabalho o bastante para liberar mais dinheiro.' : 'A diretoria preferiu esperar os próximos resultados.';
      }
    }
    if (transfer) budgets.transfer += granted; else budgets.wage += granted;
    const fx = granted ? { board: -1 } : { board: -2 };
    const text = transfer ? (granted ? 'Diretoria liberou mais ' + money(granted) + ' para contratações.' : 'Diretoria recusou mais verba para contratações. ' + reason)
      : granted ? 'Diretoria aumentou o teto da folha em ' + money(granted * 4) + ' por mês.' : 'Diretoria recusou o pedido de aumento da folha. ' + reason;
    if (office) { nudge(office, fx); officeLog(office, state, text, fx); }
    state.news.unshift({ week: state.week, text: club.name + ': ' + text });
    return { approved: granted > 0, granted, kind, reason, text, budgets: { ...budgets } };
  }
  // Remanejar verbas saiu (contratações usam todo o caixa). Fica a função para versões antigas do app: o pedido é recusado.
  function shiftBudget() { throw Error('Não há mais verba de transferências para remanejar: contratações usam todo o saldo em caixa.'); }

  /* ---------- Relações e pressão (treinador humano) ----------
     Diretoria, torcida, imprensa e elenco (0–100) mudam devagar, rodada a rodada: resultado contra o esperado pelo
     confronto, meta da temporada, finanças, entrevistas e promessas. Cada clube tem a sua paciência (os grandes cobram
     mais rápido). A meta muda no máximo uma posição por revisão: nada de reagir a um resultado isolado. */
  const OFFICE_BASE = { board: 70, fans: 62, press: 55, squad: 62 };
  function patienceOf(club) {
    const size = clamp((club.strength - 55) / 30, 0, 1);
    return Math.round((1.25 - size * .4 + (random(club.id + '|paciencia')() - .5) * .2) * 100) / 100;
  }
  // Meta da liga: força do elenco, dinheiro e títulos recentes (prestígio). Movimenta no máximo 1 posição por revisão.
  function clubGoal(state, club, previous) {
    const standing = standingOf(state, club);
    if (!standing) return previous || null;
    const { league, size, expected } = standing;
    const ids = Object.keys(league.table);
    const wealth = ids.map(id => state.clubs[id]).sort((a, b) => b.budget - a.budget).findIndex(entry => entry.id === club.id) + 1;
    const prestige = (club.titles || []).filter(title => title.year >= state.year - 6).length;
    const raw = clamp(Math.round(expected * .8 + wealth * .2 - Math.min(2, prestige * .5)), 1, size);
    const rank = previous?.rank ? clamp(raw, previous.rank - 1, previous.rank + 1) : raw;
    const drop = league.relegated || 0, up = club.division > 1 ? Math.max(1, league.promoted || 2) : 0;
    const kind = up && rank <= up + 1 ? 'acesso' : rank === 1 ? 'titulo' : drop && rank >= size - drop - 1 ? 'permanencia' : rank <= Math.ceil(size * .3) ? 'topo' : 'meio';
    const text = kind === 'acesso' ? 'Conquistar o acesso' : kind === 'titulo' ? 'Ser campeão da ' + league.name : kind === 'permanencia' ? 'Evitar o rebaixamento' :
      'Terminar entre os ' + rank + ' primeiros';
    return { rank: kind === 'acesso' ? Math.min(rank, up) : kind === 'permanencia' ? size - drop : rank, kind, text, week: state.week, year: state.year };
  }
  function ensureOffice(state, index) {
    const coach = state.coaches[index], club = coach?.clubId && state.clubs[coach.clubId];
    if (!club) return null;
    if (coach.office?.clubId === club.id) return coach.office;
    coach.office = { clubId: club.id, year: state.year, ...OFFICE_BASE, board: clamp(boardConfidence(state, club.id), 45, 80), goal: clubGoal(state, club, null),
      promises: [], log: [], pending: null, pressWeek: -9, boardWeek: -9, claim: null, seq: 0 };
    coach.office.pending = boardMeeting(state, index, 'inicio');
    return coach.office;
  }
  const officeOf = (state, index) => ensureOffice(state, index);
  function officeLog(office, state, text, delta) {
    office.log.unshift({ year: state.year, week: state.week, text, ...(delta ? { delta } : {}) });
    office.log = office.log.slice(0, 14);
  }
  function nudge(office, delta) {
    for (const key of Object.keys(OFFICE_BASE)) if (delta[key]) office[key] = Math.round(clamp(office[key] + delta[key], 0, 100) * 10) / 10;
  }
  // Pontos esperados de um jogo pela força dos dois lados e pelo mando.
  function expectedPoints(state, result, side) {
    const own = teamOf(state, side === 'home' ? result.home : result.away), rival = teamOf(state, side === 'home' ? result.away : result.home);
    return clamp(1.35 + ((own?.strength || 60) - (rival?.strength || 60)) * .07 + (side === 'home' ? .22 : -.22), .3, 2.6);
  }
  const derbyOf = (a, b) => a && b && a.country === b.country && ((a.city && a.city === b.city) || (a.state && a.state === b.state && a.division === 1 && b.division === 1));

  // ---- entrevistas ----
  const STANCES = {
    diplomatico: { label: 'Diplomático', fx: { board: 2, press: 3, squad: 1 }, morale: 0 },
    confiante: { label: 'Confiante', fx: { fans: 3, board: 1, press: 1, squad: 2 }, morale: 1.5 },
    humilde: { label: 'Humilde', fx: { fans: 1, board: 1, press: 2 }, morale: .5 },
    defensivo: { label: 'Defensivo', fx: { fans: -1, board: -1, press: -4, squad: 3 }, morale: .5 },
    critico: { label: 'Crítico com o elenco', fx: { fans: 2, board: 1, press: 2, squad: -6 }, morale: -1.5 },
    provocador: { label: 'Provocador', fx: { fans: 5, board: -3, press: -3, squad: 1 }, morale: 1 },
  };
  const PRESS_LINES = {
    derrota: { q: 'Derrota para o {r}. O que faltou para o time hoje?', a: { diplomatico: 'O adversário mereceu; vamos analisar com calma.', confiante: 'Foi um tropeço. Esse grupo vai dar a resposta já no próximo jogo.', humilde: 'Erramos e a responsabilidade é minha.', defensivo: 'Não vou ficar discutindo cada lance com vocês.', critico: 'Alguns jogadores não entregaram o que pedi.', provocador: 'Eles comemoram hoje; a tabela é longa.' } },
    goleada: { q: 'Vitória larga sobre o {r}. O time chegou ao seu melhor momento?', a: { diplomatico: 'Foi um bom jogo, mas ainda há muito a melhorar.', confiante: 'Esse é o nosso nível. Quem quiser nos parar vai ter trabalho.', humilde: 'Tudo mérito dos jogadores.', defensivo: 'Na semana passada vocês nos criticavam; hoje elogiam.', critico: 'Mesmo vencendo, cobrei atenção em vários lances.', provocador: 'Que o {r} aprenda: aqui é outro patamar.' } },
    sequencia_ruim: { q: 'São {n} jogos sem vencer. Seu cargo está ameaçado?', a: { diplomatico: 'Tenho uma relação franca com a diretoria e sigo trabalhando.', confiante: 'Essa fase vai passar. Confio totalmente no grupo.', humilde: 'Entendo a cobrança; ela é justa.', defensivo: 'Essa pergunta não ajuda em nada.', critico: 'Tem jogador que precisa acordar.', provocador: 'Quem quer a minha cadeira que venha treinar.' } },
    sequencia_boa: { q: 'São {n} jogos sem perder. Dá para sonhar mais alto?', a: { diplomatico: 'Um jogo de cada vez.', confiante: 'Dá, sim. Esse time pode ir muito longe.', humilde: 'Os méritos são dos jogadores; eu só organizo.', defensivo: 'Não vou alimentar expectativa de vocês.', critico: 'Ainda há vícios que preciso corrigir.', provocador: 'Os rivais já estão olhando para nós com medo.' } },
    classico: { q: 'Vem aí o clássico contra o {r}. Qual o recado para a torcida?', a: { diplomatico: 'Respeito o rival; vamos jogar com equilíbrio.', confiante: 'A torcida pode confiar: estamos prontos.', humilde: 'Clássico não tem favorito.', defensivo: 'Não vou falar sobre o rival.', critico: 'Quem não estiver pronto para o clássico não joga.', provocador: 'O {r} já sabe como termina essa história.' } },
    pressao: { q: 'A diretoria anda insatisfeita. Como você vê a cobrança?', a: { diplomatico: 'A cobrança faz parte; conversamos sempre.', confiante: 'Vou entregar a meta, podem anotar.', humilde: 'Precisamos melhorar, e eu primeiro.', defensivo: 'Cobrança vem de todo lado; foco no campo.', critico: 'O elenco também precisa assumir a sua parte.', provocador: 'Se quiserem trocar, que troquem.' } },
  };
  function pressTopic(state, index, office, result, side) {
    const club = state.clubs[office.clubId];
    const form = office.form || [];
    const winless = form.findIndex(points => points === 3); const unbeaten = form.findIndex(points => points === 0);
    const next = state.fixtures?.find?.(f => f.week > state.week && (f.home === club.id || f.away === club.id));
    const rivalNext = next && derbyOf(club, state.clubs[next.home === club.id ? next.away : next.home]) ? state.clubs[next.home === club.id ? next.away : next.home] : null;
    if (rivalNext) return { topic: 'classico', rival: rivalNext.name, p: .8 };
    if (result) {
      const gd = side === 'home' ? result.hg - result.ag : result.ag - result.hg;
      const rival = teamOf(state, side === 'home' ? result.away : result.home)?.name || '';
      if (gd <= -2) return { topic: 'derrota', rival, p: .7 };
      if (gd >= 3) return { topic: 'goleada', rival, p: .65 };
      if (gd < 0 && derbyOf(club, teamOf(state, side === 'home' ? result.away : result.home))) return { topic: 'derrota', rival, p: .8 };
    }
    if ((winless === -1 ? form.length : winless) >= 4) return { topic: 'sequencia_ruim', n: winless === -1 ? form.length : winless, p: .6 };
    if ((unbeaten === -1 ? form.length : unbeaten) >= 5) return { topic: 'sequencia_boa', n: unbeaten === -1 ? form.length : unbeaten, p: .45 };
    if (office.board < 45) return { topic: 'pressao', p: .4 };
    if (result && result.hg !== result.ag) return { topic: (side === 'home') === (result.hg > result.ag) ? 'goleada' : 'derrota', rival: teamOf(state, side === 'home' ? result.away : result.home)?.name || '', p: .3, soft: true };
    return null;
  }
  function pressConference(state, index, topic) {
    const lines = PRESS_LINES[topic.topic], fill = text => text.replace(/\{r\}/g, topic.rival || 'adversário').replace(/\{n\}/g, String(topic.n || ''));
    const office = state.coaches[index].office;
    return { type: 'press', id: 'p' + (++office.seq), week: state.week, year: state.year, topic: topic.topic, rival: topic.rival || '',
      question: fill(topic.soft ? (topic.topic === 'goleada' ? 'Boa vitória sobre o {r}. O que mais gostou?' : 'Resultado ruim contra o {r}. Como corrigir?') : lines.q),
      options: Object.keys(STANCES).map(id => ({ id, label: STANCES[id].label, text: fill(lines.a[id]) })) };
  }
  // Efeito de uma postura depende do momento: humildade pesa mais na derrota, confiança na boa fase, provocação no clássico.
  function stanceEffect(topic, stance) {
    const base = { ...STANCES[stance].fx };
    const add = (key, value) => { base[key] = (base[key] || 0) + value; };
    if (topic === 'derrota' || topic === 'sequencia_ruim' || topic === 'pressao') {
      if (stance === 'humilde') { add('fans', 2); add('board', 2); }
      if (stance === 'confiante') add('press', -2);
      if (stance === 'provocador') { add('board', -3); add('press', -2); }
    }
    if (topic === 'goleada' || topic === 'sequencia_boa') { if (stance === 'confiante') add('fans', 2); if (stance === 'critico') add('squad', 2); }
    if (topic === 'classico' && stance === 'provocador') { add('fans', 4); add('press', -2); }
    return base;
  }
  function answerPress(state, index, stance) {
    const office = officeOf(state, index);
    const pending = office?.pending;
    if (!pending || pending.type !== 'press' || !STANCES[stance]) throw Error('Não há entrevista para responder.');
    const fx = stanceEffect(pending.topic, stance), club = state.clubs[office.clubId];
    nudge(office, fx);
    const morale = STANCES[stance].morale;
    if (morale) for (const player of club.players) player.confidence = clamp((player.confidence || 0) + morale, -12, 12);
    const coach = state.coaches[index];
    if (stance === 'provocador' || stance === 'confiante') office.claim = { stance, week: state.week };
    if (stance === 'provocador') coach.reputation = Math.round(clamp((coach.reputation ?? 55) + (office.fans > 60 ? 1 : -1), 10, 95));
    const said = pending.options.find(option => option.id === stance)?.text || '';
    officeLog(office, state, 'Entrevista (' + STANCES[stance].label.toLowerCase() + '): “' + said + '”', fx);
    state.news.unshift({ week: state.week, text: coach.name + ' na coletiva: “' + said + '”' });
    office.pending = null; office.pressWeek = state.week;
    return { effect: fx, morale };
  }

  // ---- reuniões com a diretoria e promessas ----
  function boardMeeting(state, index, kind) {
    const office = state.coaches[index].office, club = state.clubs[office.clubId], goal = office.goal;
    const id = 'b' + (++office.seq), base = { type: 'board', id, kind, week: state.week, year: state.year };
    if (kind === 'inicio') return { ...base, title: 'Reunião de início de trabalho', text: 'A diretoria do ' + club.name + ' apresenta a meta: ' + (goal ? goal.text.toLowerCase() : 'fazer uma campanha digna') + '.',
      options: [{ id: 'aceitar', label: 'Aceitar a meta', text: 'Meta aceita. A diretoria gosta da postura.' },
        { id: 'ambicao', label: 'Prometer mais', text: 'Você promete ' + (goal ? (goal.rank > 1 ? 'terminar entre os ' + Math.max(1, goal.rank - 1) + ' primeiros' : 'o título') : 'uma boa campanha') + '. A promessa fica registrada.' },
        { id: 'cautela', label: 'Pedir uma meta menor', text: 'A diretoria aceita, mas não esconde a decepção.' }] };
    if (kind === 'crise') return { ...base, title: 'Reunião de emergência', text: 'A diretoria convocou uma reunião: a campanha preocupa.',
      options: [{ id: 'pontos', label: 'Prometer 7 pontos em 4 jogos', text: 'Promessa registrada. A diretoria vai cobrar.' },
        { id: 'paciencia', label: 'Pedir paciência', text: 'Você pede tempo para o trabalho amadurecer.' },
        { id: 'assumir', label: 'Assumir a responsabilidade', text: 'Você assume a culpa e promete mais trabalho.' }] };
    if (kind === 'elogio') return { ...base, title: 'A diretoria está satisfeita', text: 'A campanha supera a meta. A diretoria quer saber os próximos passos.',
      options: [{ id: 'investimento', label: 'Pedir investimento', text: 'A diretoria libera reforço de caixa em troca de uma meta mais alta.' },
        { id: 'pesnochao', label: 'Manter os pés no chão', text: 'Você agradece e pede calma: a temporada é longa.' }] };
    return { ...base, title: 'Revisão da meta', text: 'Com o elenco e o momento atuais, a diretoria revisou a meta para: ' + (goal?.text || '').toLowerCase() + '.',
      options: [{ id: 'aceitar', label: 'Concordar', text: 'Meta revisada aceita.' }, { id: 'contestar', label: 'Contestar', text: 'Você contesta; a meta anterior volta a valer, mas a diretoria não gostou.' }] };
  }
  function answerBoard(state, index, option) {
    const office = officeOf(state, index), pending = office?.pending;
    if (!pending || pending.type !== 'board') throw Error('Não há reunião para responder.');
    const club = state.clubs[office.clubId], played = clubPoints(state, club.id);
    let fx = {};
    const promise = data => office.promises.push({ id: 'pr' + (++office.seq), made: state.week, year: state.year, ...data });
    if (pending.kind === 'inicio') {
      if (option === 'aceitar') fx = { board: 3 };
      else if (option === 'ambicao' && office.goal) { office.goal = { ...office.goal, rank: Math.max(1, office.goal.rank - 1), text: office.goal.rank - 1 <= 1 ? 'Ser campeão' : 'Terminar entre os ' + (office.goal.rank - 1) + ' primeiros', promised: true }; fx = { board: 6, fans: 2 }; promise({ kind: 'posicao', rank: office.goal.rank, text: office.goal.text }); }
      else if (option === 'cautela' && office.goal) { office.goal = { ...office.goal, rank: Math.min(standingOf(state, club)?.size || 20, office.goal.rank + 2), text: 'Terminar entre os ' + Math.min(standingOf(state, club)?.size || 20, office.goal.rank + 2) + ' primeiros' }; fx = { board: -6, fans: -2 }; }
    } else if (pending.kind === 'crise') {
      if (option === 'pontos') { fx = { board: 8 }; promise({ kind: 'pontos', need: 7, games: 4, base: played.games, points: played.points, text: '7 pontos em 4 jogos' }); }
      else if (option === 'paciencia') fx = { board: patienceOf(club) >= 1 ? 4 : -3 };
      else fx = { board: 2, press: 3, fans: 2 };
    } else if (pending.kind === 'elogio') {
      if (option === 'investimento') {
        const bonus = Math.round(Math.max(200000 * MONEY, club.budget * .06) / 1000) * 1000;
        cash(club, state.week, 'Aporte da diretoria', bonus, 'outros');
        if (office.goal) { office.goal = { ...office.goal, rank: Math.max(1, office.goal.rank - 1), text: office.goal.rank - 1 <= 1 ? 'Ser campeão' : 'Terminar entre os ' + (office.goal.rank - 1) + ' primeiros', promised: true }; promise({ kind: 'posicao', rank: office.goal.rank, text: office.goal.text }); }
        fx = { board: 2 };
      } else fx = { board: 3, press: 2 };
    } else {
      if (option === 'contestar' && pending.previous) { office.goal = pending.previous; fx = { board: -3 }; } else fx = { board: 1 };
    }
    nudge(office, fx);
    officeLog(office, state, pending.title + ': ' + (pending.options.find(entry => entry.id === option)?.label || option), fx);
    office.pending = null; office.boardWeek = state.week;
    return { effect: fx };
  }
  function clubPoints(state, clubId) {
    const club = state.clubs[clubId], league = club && state.leagues[club.country + '-' + club.division];
    const row = league?.table[clubId];
    return { points: row?.points || 0, games: row?.games || 0 };
  }
  // Depois de cada rodada: resultado, metas, promessas, entrevista e reunião (uma pendência por vez).
  function reviewOffices(state, results) {
    state.coaches.forEach((coach, index) => {
      if (!coach.clubId || !state.clubs[coach.clubId]) return;
      const office = ensureOffice(state, index), club = state.clubs[coach.clubId];
      // Pendência sem resposta: a entrevista vira "sem comentários" (imprensa não gosta); a reunião fica no padrão.
      if (office.pending && office.pending.week < state.week) {
        if (office.pending.type === 'press') { nudge(office, { press: -2 }); officeLog(office, state, 'Sem comentários na coletiva.', { press: -2 }); }
        else officeLog(office, state, office.pending.title + ': sem resposta');
        office.pending = null;
      }
      const result = results.find(entry => entry.home === club.id || entry.away === club.id);
      const side = result ? (result.home === club.id ? 'home' : 'away') : null;
      const patience = patienceOf(club);
      if (result && !result.forfeit) {
        const gd = side === 'home' ? result.hg - result.ag : result.ag - result.hg;
        const points = gd > 0 ? 3 : gd === 0 ? 1 : 0, surprise = points - expectedPoints(state, result, side);
        const derby = derbyOf(club, teamOf(state, side === 'home' ? result.away : result.home));
        office.form = [points, ...(office.form || [])].slice(0, 8);
        nudge(office, { fans: surprise * (derby ? 5 : 3), press: surprise * 2, squad: surprise * 1.2 });
        // Promessa ousada na coletiva: a torcida cobra se o time perde logo depois.
        if (office.claim && office.claim.week < state.week) { if (points === 0) nudge(office, { fans: office.claim.stance === 'provocador' ? -6 : -3, press: -3 }); office.claim = null; }
      }
      for (const key of Object.keys(OFFICE_BASE)) if (key !== 'board') office[key] = Math.round((office[key] + (OFFICE_BASE[key] - office[key]) * .05) * 10) / 10;
      // Promessas vencidas.
      const now = clubPoints(state, club.id);
      for (const promise of office.promises) {
        if (promise.done != null) continue;
        if (promise.kind === 'pontos' && now.games - promise.base >= promise.games) {
          promise.done = now.points - promise.points >= promise.need;
          nudge(office, promise.done ? { board: 10, fans: 3 } : { board: -14, press: -5 });
          officeLog(office, state, 'Promessa ' + (promise.done ? 'cumprida' : 'quebrada') + ': ' + promise.text, promise.done ? { board: 10 } : { board: -14 });
        }
      }
      // Diretoria: campanha contra a meta, finanças, torcida e imprensa; muda devagar (clubes grandes mais rápido).
      const standing = standingOf(state, club);
      if (standing) {
        const weight = Math.min(1, standing.games / Math.max(4, standing.size - 1));
        const debt = (club.loans || []).reduce((sum, loan) => sum + loan.principal + loan.interest, 0);
        const goalRank = office.goal?.rank || standing.expected;
        const broken = office.promises.filter(promise => promise.done === false && promise.year === state.year).length;
        const target = clamp(80 + (goalRank - standing.rank) * 8 * weight + (club.budget < 0 ? -15 : 0) + (debt > Math.max(0, club.budget) * 2 ? -8 : 0) +
          (office.fans - 60) * .15 + (office.press - 55) * .08 - broken * 6, 3, 100);
        office.board = Math.round((office.board + (target - office.board) * clamp(.18 + (1.3 - patience) * .3, .15, .4)) * 10) / 10;
        // Revisão da meta a cada quarto de temporada.
        const quarter = Math.max(4, Math.round(state.lastWeek / 4));
        if (state.week % quarter === 0 && state.week < state.lastWeek - 2 && !office.goal?.promised) {
          const previous = office.goal, next = clubGoal(state, club, previous);
          if (next && previous && next.rank !== previous.rank && !office.pending) { office.goal = next; office.pending = { ...boardMeeting(state, index, 'revisao'), previous }; }
        }
      }
      if (office.pending) return;
      const rng = random(state.seed + '|escritorio|' + index + '|' + state.year + '|' + state.week);
      const settled = state.week >= 4;
      if (settled && office.board < 45 && state.week - office.boardWeek >= 6 && state.week < state.lastWeek - 4 && !office.promises.some(p => p.done == null && p.kind === 'pontos')) office.pending = boardMeeting(state, index, 'crise');
      else if (settled && office.board >= 88 && state.week - office.boardWeek >= 10 && state.week < state.lastWeek - 6 && rng() < .5) office.pending = boardMeeting(state, index, 'elogio');
      else if (state.week - office.pressWeek >= 2 && state.week < state.lastWeek) {
        const topic = pressTopic(state, index, office, result, side);
        if (topic && rng() < topic.p) office.pending = pressConference(state, index, topic);
      }
      if (office.pending?.type === 'board') office.boardWeek = state.week;
    });
  }
  // Fim de temporada: promessas de posição e nova meta (reunião de início).
  function closeOffices(state) {
    state.coaches.forEach((coach, index) => {
      const office = coach.office, club = office && state.clubs[office.clubId];
      if (!club || coach.clubId !== club.id) return;
      const rank = standingOf(state, club)?.rank;
      for (const promise of office.promises) if (promise.done == null && promise.kind === 'posicao' && promise.year === state.year) {
        promise.done = rank != null && rank <= promise.rank;
        nudge(office, promise.done ? { board: 12, fans: 4 } : { board: -10, press: -4 });
        officeLog(office, state, 'Promessa ' + (promise.done ? 'cumprida' : 'quebrada') + ': ' + promise.text);
      }
      // Promessa de pontos que a temporada interrompeu: cobrada na proporção dos jogos disputados.
      const now = clubPoints(state, club.id);
      for (const promise of office.promises) if (promise.done == null && promise.kind === 'pontos') {
        const games = now.games - promise.base;
        promise.done = games > 0 && (now.points - promise.points) >= promise.need * games / promise.games;
        nudge(office, promise.done ? { board: 6 } : { board: -8, press: -3 });
        officeLog(office, state, 'Promessa ' + (promise.done ? 'cumprida' : 'quebrada') + ': ' + promise.text);
      }
    });
  }
  /* ---------- Repercussão: atividades, notícias, ultimatos e avaliações ----------
     Tudo nasce de fatos da carreira (resultados, transferências, demissões, títulos, diretoria). O texto é escolhido de
     forma determinística: o mesmo estado gera a mesma notícia em todos os participantes, sem requisição a mais. */
  const FEED_LIMIT = 120, LEDGER_LIMIT = 120;
  function coachLabel(state, clubId) {
    const index = clubId ? state.coaches.findIndex(coach => coach.clubId === clubId) : -1;
    if (index >= 0) return { name: state.coaches[index].name, human: true, index };
    const manager = state.clubs[clubId]?.manager;
    return manager ? { name: manager.name, human: false } : null;
  }
  // Variação de texto: sorteio pela semente e nunca a mesma variação duas vezes seguidas para o mesmo tipo.
  function phrase(state, kind, list, key) {
    state.feedPick ||= {};
    let at = Math.floor(random(state.seed + '|nota|' + kind + '|' + state.year + '|' + state.week + '|' + key)() * list.length);
    if (list.length > 1 && at === state.feedPick[kind]) at = (at + 1) % list.length;
    state.feedPick[kind] = at;
    return list[at];
  }
  const fillText = (text, map) => text.replace(/\{(\w+)\}/g, (_, key) => map[key] ?? '');
  // Entrada do feed: k (tipo), t (linha de atividade), h/b (manchete e texto da notícia), c (clubes), hu (envolve humano).
  function feedPush(state, entry) {
    state.feed ||= [];
    state.feedSeq = (state.feedSeq || 0) + 1;
    state.feed.unshift({ id: state.feedSeq, y: state.year, w: state.week, ...entry });
    while (state.feed.length > FEED_LIMIT) {
      let at = -1;
      for (let i = state.feed.length - 1; i >= 0 && at < 0; i--) if (!state.feed[i].hu) at = i;
      state.feed.splice(at < 0 ? state.feed.length - 1 : at, 1);
    }
  }
  function story(state, kind, variants, map, entry, key = '') {
    const [h, b] = phrase(state, kind, variants, key);
    feedPush(state, { ...entry, h: fillText(h, map), ...(b ? { b: fillText(b, map) } : {}) });
  }
  const humanOffice = (state, clubId) => {
    const index = state.coaches.findIndex(coach => coach.clubId === clubId);
    const office = index >= 0 ? state.coaches[index].office : null;
    return office?.clubId === clubId ? { index, office, coach: state.coaches[index] } : null;
  };
  function officeEffect(state, clubId, text, delta) {
    const found = humanOffice(state, clubId);
    if (!found) return;
    nudge(found.office, delta);
    officeLog(found.office, state, text, delta);
  }

  // ---- transferências: histórico público com o treinador responsável e repercussão ----
  function ledger(state, entry, player = null) {
    const buyer = coachLabel(state, entry.to), seller = coachLabel(state, entry.from);
    const row = { year: state.year, week: state.week, ...entry, ...(buyer ? { by: buyer.name, ...(buyer.human ? { hb: 1 } : {}) } : {}),
      ...(seller ? { sb: seller.name, ...(seller.human ? { hs: 1 } : {}) } : {}) };
    state.marketLedger.unshift(row);
    if (state.marketLedger.length > LEDGER_LIMIT) state.marketLedger.length = LEDGER_LIMIT;
    transferNews(state, row, buyer, seller, player);
    return row;
  }
  const BUY_STORIES = [
    ['{to} anuncia a contratação de {p}', 'O {to} de {by} acertou com {p} ({pos}, força {sk}), que deixa o {from}{fee}.'],
    ['{p} é o novo reforço do {to}', '{by} ganha uma opção para o elenco: {p} ({pos}, força {sk}) chega do {from}{fee}.'],
    ['Reforço confirmado: {p} veste a camisa do {to}', 'Negócio fechado com o {from}{fee}. {p} tem {age} anos e força {sk}.'],
  ];
  const SELL_STORIES = [
    ['{p} deixa o {from} rumo ao {to}', 'O {from} de {sb} negociou {p} ({pos}, força {sk}){fee}.'],
    ['{from} vende {p} ao {to}', 'Venda confirmada{fee}. {p} se despede depois de defender o {from}.'],
    ['Saída confirmada: {p} troca o {from} pelo {to}', '{sb} perde {p} ({pos}, força {sk}){fee}.'],
  ];
  const DUEL_STORIES = [
    ['Negócio entre treinadores: {p} vai do {from} para o {to}', '{sb} e {by} fecharam a transferência{fee}.'],
    ['{by} tira {p} do {from}', 'O {to} convenceu {sb} a liberar {p} ({pos}, força {sk}){fee}.'],
  ];
  function transferNews(state, row, buyer, seller, player) {
    const to = state.clubs[row.to], from = state.clubs[row.from];
    const human = buyer?.human || seller?.human;
    const fee = row.loan ? (row.price ? ' (empréstimo, taxa de ' + money(row.price) + ')' : ' (empréstimo)') : row.free ? ' (sem custo)' : row.price ? ' por ' + money(row.price) : '';
    const t = row.name + ': ' + (from?.name || 'sem clube') + ' → ' + (to?.name || 'sem clube') + (row.loan ? ' · empréstimo' : row.free ? ' · sem custo' : row.price ? ' · ' + money(row.price) : '');
    const base = { k: 'mercado', t, c: [row.from, row.to].filter(Boolean) };
    if (!human) {
      // CPU: só negócios de peso, no máximo três por rodada.
      if (!to || to.guest || !player || player.skill < 76 || row.swap) return;
      if (state.feed?.filter(entry => entry.k === 'mercado' && !entry.hu && entry.w === state.week && entry.y === state.year).length >= 3) return;
      feedPush(state, base);
      return;
    }
    if (row.swap) { feedPush(state, { ...base, hu: 1 }); return; }
    const map = { p: row.name, to: to?.name || 'novo clube', from: from?.name || 'mercado', by: buyer?.name || '', sb: seller?.name || '',
      pos: player?.position || '', sk: player?.skill ?? '', age: player?.age ?? '', fee };
    if (!to) { feedPush(state, { ...base, hu: 1, h: row.name + ' deixa o ' + (from?.name || '') + ' ao fim do contrato', tone: 'neutro' }); return; }
    const list = buyer?.human && seller?.human ? DUEL_STORIES : buyer?.human ? BUY_STORIES : SELL_STORIES;
    story(state, 'transf', list, map, { ...base, hu: 1, tone: 'neutro' }, row.name);
    if (!player || row.loan) return;
    // Repercussão: vender um dos três melhores irrita a torcida; um reforço acima do nível do elenco anima.
    if (seller?.human && from && !row.free) {
      const better = from.players.filter(entry => entry.skill > player.skill).length;
      if (better < 3) {
        officeEffect(state, from.id, 'Torcida critica a venda de ' + player.name + '.', { fans: -4, press: -1 });
        feedPush(state, { k: 'torcida', t: 'Torcida do ' + from.name + ' critica a venda de ' + player.name + '.', h: 'Torcida do ' + from.name + ' desaprova a venda de ' + player.name,
          b: player.name + ' era um dos três melhores do elenco de ' + seller.name + '.', c: [from.id], hu: 1, tone: 'ruim' });
      }
    }
    if (buyer?.human) {
      const others = to.players.filter(entry => entry.id !== player.id);
      const average = others.reduce((sum, entry) => sum + entry.skill, 0) / Math.max(1, others.length);
      player.signed = { c: to.id, y: state.year, a: player.apps || 0, r: player.ratingSum || 0 };
      if (player.skill >= average + 4) {
        officeEffect(state, to.id, 'Contratação de ' + player.name + ' anima a torcida.', { fans: 2, press: 1 });
        feedPush(state, { k: 'torcida', t: 'A torcida do ' + to.name + ' festeja a chegada de ' + player.name + '.', c: [to.id], hu: 1, tone: 'bom' });
      }
    }
  }
  // Reforço depois de cinco jogos: brilha ou decepciona pela nota média desde a chegada.
  function signingReviews(state) {
    for (const coach of state.coaches) {
      const club = state.clubs[coach.clubId];
      if (!club) continue;
      for (const player of club.players) {
        const signed = player.signed;
        if (!signed) continue;
        if (signed.c !== club.id || signed.y !== state.year) { delete player.signed; continue; }
        const apps = (player.apps || 0) - signed.a;
        if (apps < 5) continue;
        const rating = ((player.ratingSum || 0) - signed.r) / apps;
        delete player.signed;
        const map = { p: player.name, c: club.name, n: apps, r: rating.toFixed(1).replace('.', ',') };
        if (rating >= 7) story(state, 'reforco-bom', [['{p} brilha no {c}', 'Nota média {r} em {n} jogos desde a chegada.'], ['Contratação de {p} dá resultado no {c}', '{n} jogos e média {r}: o reforço já é peça importante.']], map,
          { k: 'reforco', t: player.name + ' vai bem no ' + club.name + ' (média ' + map.r + ').', c: [club.id], hu: 1, tone: 'bom' }, player.id);
        else if (rating <= 6.2) story(state, 'reforco-mal', [['{p} decepciona no {c}', 'Nota média {r} em {n} jogos: abaixo do que se esperava.'], ['Reforço em baixa: {p} não engrena no {c}', 'São {n} jogos com média {r}.']], map,
          { k: 'reforco', t: player.name + ' ainda não rendeu no ' + club.name + ' (média ' + map.r + ').', c: [club.id], hu: 1, tone: 'ruim' }, player.id);
      }
    }
  }

  // ---- resultados, eliminações e sequências ----
  function feedRound(state, results) {
    const humans = new Set(state.coaches.map(coach => coach.clubId).filter(Boolean));
    let cpu = 0;
    for (const result of results) {
      if (result.forfeit || !Number.isFinite(result.hg) || String(result.home).startsWith('sel:') || String(result.away).startsWith('sel:')) continue;
      const home = state.clubs[result.home], away = state.clubs[result.away];
      if (!home || !away) continue;
      const hh = humans.has(home.id), ha = humans.has(away.id), human = hh || ha;
      const winner = result.hg > result.ag ? home : result.hg < result.ag ? away : null, loser = winner && (winner === home ? away : home);
      const diff = Math.abs(result.hg - result.ag), derby = derbyOf(home, away);
      const cup = result.cup ? state.cups[result.comp] : null, where = cup ? ' pela ' + cup.name : '';
      const score = home.name + ' ' + result.hg + ' x ' + result.ag + ' ' + away.name;
      const ch = coachLabel(state, home.id)?.name || '', ca = coachLabel(state, away.id)?.name || '';
      const map = { home: home.name, away: away.name, w: winner?.name, l: loser?.name, s: score, where, cw: winner && coachLabel(state, winner.id)?.name, cl: loser && coachLabel(state, loser.id)?.name, ch, ca, d: diff };
      const entry = { k: 'jogo', t: score + where, c: [home.id, away.id], ...(human ? { hu: 1 } : {}) };
      const key = result.home + result.away;
      // Mata-mata decidido: quem cai e quem avança.
      if (cup && result.decider && result.advance && (humans.has(home.id) || humans.has(away.id))) {
        const through = result.advance === home.id ? home : away, out = through === home ? away : home;
        const outSide = out === home ? 'home' : 'away';
        if (humans.has(out.id)) {
          const favorite = expectedPoints(state, result, outSide) >= 1.55;
          officeEffect(state, out.id, 'Eliminado da ' + cup.name + (favorite ? ' pelo azarão.' : '.'), favorite ? { board: -5, fans: -4, press: -2 } : { board: -2, fans: -1 });
          const found = humanOffice(state, out.id);
          if (found) { found.office.cupOut ||= []; found.office.cupOut.push({ y: state.year, name: cup.name, favorite }); found.office.cupOut = found.office.cupOut.slice(-6); }
        }
        if (humans.has(through.id)) officeEffect(state, through.id, 'Classificado na ' + cup.name + '.', { board: 2, fans: 2 });
        story(state, 'mata-mata', humans.has(out.id) ? [['{out} cai na {cup}', 'O {through} elimina o {out} no jogo decisivo ({s}).'], ['Fim da linha para o {out} na {cup}', 'A eliminação para o {through} (jogo decisivo: {s}) pesa na avaliação da diretoria.']] :
          [['{through} avança na {cup}', 'O time de {coach} passa pelo {out} no jogo decisivo ({s}).'], ['Classificação: {through} segue vivo na {cup}', 'Jogo decisivo: {s}.']],
          { ...map, out: out.name, through: through.name, cup: cup.name, coach: coachLabel(state, through.id)?.name || '' }, { ...entry, k: 'copa', tone: humans.has(out.id) && !humans.has(through.id) ? 'ruim' : 'bom' }, key);
        continue;
      }
      if (hh && ha) {
        story(state, 'duelo', winner ? [['Duelo de treinadores: {w} vence o {l}', '{cw} leva a melhor sobre {cl}: {s}{where}.'], ['{cw} supera {cl} no confronto direto', '{s}{where}.']] :
          [['{home} e {away} empatam no duelo de treinadores', '{ch} e {ca} dividem os pontos: {s}{where}.']], map, { ...entry, k: 'duelo', tone: 'neutro' }, key);
        continue;
      }
      if (human && derby) {
        story(state, 'classico', winner ? [['Clássico é do {w}', '{s}{where}. A torcida do {l} cobra reação.'], ['{w} vence o clássico contra o {l}', '{s}{where}.'], ['Festa do {w} no clássico', '{s}{where}: rivalidade decidida.']] :
          [['Clássico termina empatado', '{s}{where}.']], map, { ...entry, k: 'classico', tone: !winner ? 'neutro' : humans.has(winner.id) ? 'bom' : 'ruim' }, key);
        continue;
      }
      if (human && winner && expectedPoints(state, result, winner === home ? 'home' : 'away') <= .9) {
        story(state, 'zebra', [['Zebra: {w} surpreende o {l}', '{s}{where}. Ninguém esperava esse resultado.'], ['{w} derruba o favorito {l}', '{s}{where}.']], map,
          { ...entry, k: 'zebra', tone: humans.has(winner.id) ? 'bom' : 'ruim' }, key);
        continue;
      }
      if (human && winner && diff >= 3) {
        story(state, 'goleada', [['{w} aplica goleada no {l}', '{s}{where}.'], ['Atropelo: {w} vence o {l} por {d} gols de diferença', '{s}{where}.'], ['Noite de festa para o {w}', 'Goleada sobre o {l}: {s}{where}.']], map,
          { ...entry, k: 'goleada', tone: humans.has(winner.id) ? 'bom' : 'ruim' }, key);
        continue;
      }
      if (human) { feedPush(state, { ...entry, tone: !winner ? 'neutro' : humans.has(winner.id) ? 'bom' : 'ruim' }); continue; }
      // Mundo da IA: goleadas largas e clássicos da primeira divisão, no máximo dois por rodada.
      if (cpu < 2 && !cup && home.division === 1 && !home.guest && (diff >= 4 || (derby && winner))) {
        cpu++;
        feedPush(state, { ...entry, k: diff >= 4 ? 'goleada' : 'classico' });
      }
    }
    // Sequências dos treinadores humanos (só quando jogaram nesta rodada).
    state.coaches.forEach(coach => {
      const office = coach.office, club = state.clubs[coach.clubId];
      if (!club || office?.clubId !== club.id || !results.some(result => result.home === club.id || result.away === club.id)) return;
      const form = office.form || [];
      const run = test => { let n = 0; while (n < form.length && test(form[n])) n++; return n; };
      const wins = run(points => points === 3), winless = run(points => points < 3), losses = run(points => points === 0);
      const map = { c: club.name, coach: coach.name, n: 0 };
      if (wins === 4 || wins === 6 || wins === 8) story(state, 'embalo', [['{c} embala: {n} vitórias seguidas', 'O time de {coach} vive grande fase.'], ['Ninguém segura o {c}', 'São {n} vitórias consecutivas.']], { ...map, n: wins },
        { k: 'fase', t: club.name + ' chega a ' + wins + ' vitórias seguidas.', c: [club.id], hu: 1, tone: 'bom' }, club.id);
      else if (losses === 3) story(state, 'crise', [['Crise no {c}: três derrotas seguidas', 'A pressão sobre {coach} aumenta.'], ['{c} perde de novo e acende o alerta', 'Terceira derrota consecutiva.']], map,
        { k: 'crise', t: club.name + ' perde a terceira seguida.', c: [club.id], hu: 1, tone: 'ruim' }, club.id);
      else if (winless === 5 || winless === 8) story(state, 'jejum', [['Jejum no {c}: {n} jogos sem vencer', 'A torcida cobra {coach}.'], ['{c} segue sem vencer', 'Já são {n} partidas sem vitória.']], { ...map, n: winless },
        { k: 'crise', t: club.name + ' está há ' + winless + ' jogos sem vencer.', c: [club.id], hu: 1, tone: 'ruim' }, club.id);
    });
    signingReviews(state);
  }
  // Títulos: sempre para os humanos; para a IA, ligas de primeira divisão e copas.
  function titleNews(state, club, name, boss) {
    const human = boss?.human;
    if (!human && club.guest) return;
    if (!human && Object.values(state.leagues).some(league => league.name === name) && club.division !== 1) return;
    const map = { c: club.name, t: name, coach: boss?.name || '' };
    if (human) {
      officeEffect(state, club.id, 'Título: ' + name + '.', { board: 8, fans: 8, press: 4 });
      story(state, 'titulo', [['{c} é campeão da {t}!', '{coach} levanta a taça e entra para a história do clube.'], ['Taça na mão: {coach} conquista a {t} com o {c}', 'A torcida comemora o título.']], map,
        { k: 'titulo', t: club.name + ' conquista a ' + name + '.', c: [club.id], hu: 1, tone: 'bom' }, club.id + name);
    } else feedPush(state, { k: 'titulo', t: club.name + ' conquista a ' + name + (boss?.name ? ' com ' + boss.name : '') + '.', c: [club.id] });
  }

  // ---- ultimato com meta e prazo ----
  // A meta sai dos próximos jogos da liga: pontos esperados pela força dos adversários e pelo mando, ajustados pela
  // paciência do clube. Nunca menos que uma vitória e um empate, nunca o aproveitamento perfeito.
  function ultimatumTarget(state, club) {
    const league = club.country + '-' + club.division;
    const next = state.fixtures.filter(fixture => fixture.comp === league && fixture.week > state.week && (fixture.home === club.id || fixture.away === club.id))
      .sort((a, b) => a.week - b.week);
    const games = next.length >= 4 ? 4 : next.length >= 3 ? 3 : 0;
    if (!games) return null;
    const chosen = next.slice(0, games);
    const expected = chosen.reduce((sum, fixture) => sum + expectedPoints(state, fixture, fixture.home === club.id ? 'home' : 'away'), 0);
    const need = clamp(Math.round(expected * (.8 + (1 - patienceOf(club)) * .3)), Math.ceil(games * .75) + 1, games * 2 - 1);
    return { games, need, until: chosen[games - 1].week, expected: Math.round(expected * 10) / 10 };
  }
  function issueUltimatum(state, index, club, why) {
    const coach = state.coaches[index], target = ultimatumTarget(state, club);
    if (!target) return false;
    const now = clubPoints(state, club.id);
    coach.warned = { year: state.year, week: state.week };
    coach.ultimatum = { year: state.year, week: state.week, clubId: club.id, games: target.games, need: target.need, until: target.until,
      base: now.games, points: now.points, got: 0, played: 0, why, text: target.need + ' pontos nas próximas ' + target.games + ' partidas' };
    const text = 'A diretoria do ' + club.name + ' exige ' + coach.ultimatum.text + '. Sem isso, você será demitido.';
    state.alerts.push({ coach: index, type: 'ultimato', text });
    state.news.unshift({ week: state.week, text: 'Ultimato: a diretoria do ' + club.name + ' exige ' + coach.ultimatum.text + ' de ' + coach.name + '.' });
    officeEffect(state, club.id, 'Reunião extraordinária: ultimato de ' + coach.ultimatum.text + '.', { fans: -2, press: -2 });
    story(state, 'ultimato', [['Ultimato no {c}: {coach} precisa de {goal}', 'A diretoria convocou reunião extraordinária. {why}'], ['{coach} balança no {c}', 'A diretoria quer {goal}. {why}'], ['Prazo curto para {coach} no {c}', 'Meta de emergência: {goal}. {why}']],
      { c: club.name, coach: coach.name, goal: coach.ultimatum.text, why }, { k: 'diretoria', t: 'Ultimato no ' + club.name + ': ' + coach.ultimatum.text + '.', c: [club.id], hu: 1, tone: 'ruim' }, club.id);
    return true;
  }
  // Rodada a rodada: progresso, meta cumprida (recuperação gradual) ou demissão quando o prazo acaba ou a meta fica impossível.
  function reviewUltimatum(state, index, club) {
    const coach = state.coaches[index], ultimatum = coach.ultimatum;
    const now = clubPoints(state, club.id);
    ultimatum.got = now.points - ultimatum.points;
    ultimatum.played = now.games - ultimatum.base;
    const left = ultimatum.games - ultimatum.played;
    if (ultimatum.got >= ultimatum.need) {
      delete coach.ultimatum;
      Object.assign(coach, { warned: null, lowStreak: 0, relief: { year: state.year, week: state.week } });
      const office = humanOffice(state, club.id)?.office;
      if (office) { office.board = Math.max(office.board, Math.min(100, office.board + 12)); nudge(office, { fans: 3, press: 2 }); officeLog(office, state, 'Meta do ultimato cumprida: ' + ultimatum.text + '.', { board: 12, fans: 3 }); }
      state.news.unshift({ week: state.week, text: coach.name + ' cumpriu a meta da diretoria do ' + club.name + '.' });
      story(state, 'ultimato-ok', [['{coach} cumpre a meta e ganha fôlego no {c}', '{got} pontos em {played} jogos: a diretoria renova a confiança.'], ['Missão cumprida: {coach} segue no {c}', 'A meta de emergência foi atingida ({got} pontos).']],
        { c: club.name, coach: coach.name, got: ultimatum.got, played: ultimatum.played }, { k: 'diretoria', t: coach.name + ' cumpre o ultimato no ' + club.name + '.', c: [club.id], hu: 1, tone: 'bom' }, club.id);
      return 'ok';
    }
    if (left <= 0 || ultimatum.got + left * 3 < ultimatum.need) {
      delete coach.ultimatum;
      fireCoach(state, index, 'A meta do ultimato não foi cumprida: ' + ultimatum.got + ' de ' + ultimatum.need + ' pontos em ' + ultimatum.played + ' partidas.');
      return 'fired';
    }
    return 'open';
  }

  // ---- avaliações periódicas (a de meio de temporada é a mais profunda) ----
  function seasonReview(state, index, club, deep) {
    const coach = state.coaches[index], office = coach.office, standing = standingOf(state, club);
    if (!standing || office?.clubId !== club.id) return;
    const goalRank = office.goal?.rank || standing.expected;
    const form = (office.form || []).slice(0, 5), recent = form.reduce((sum, points) => sum + points, 0);
    let spent = 0;
    for (const row of state.marketLedger) if (row.year === state.year && !row.loan) { if (row.to === club.id) spent += row.price || 0; if (row.from === club.id) spent -= row.price || 0; }
    const exits = (office.cupOut || []).filter(entry => entry.y === state.year);
    const position = clamp((goalRank - standing.rank) / Math.max(1, standing.size / 8), -3, 3);
    const score = position + (form.length ? (recent / form.length - 1.4) * 1.5 : 0) + (office.fans - 60) / 20 -
      exits.filter(entry => entry.favorite).length * .6 + (spent > 0 && position < 0 ? -.6 : spent < 0 && position >= 0 ? .3 : 0);
    const grade = score >= 1.8 ? 'excelente' : score >= 0 ? 'dentro' : score >= -1.8 ? 'abaixo' : 'ruim';
    const label = { excelente: 'Acima da meta', dentro: 'Dentro do esperado', abaixo: 'Abaixo do esperado', ruim: 'Muito abaixo do esperado' }[grade];
    const items = [
      'Meta: ' + (office.goal?.text || 'campanha digna') + ' · hoje em ' + standing.rank + 'º de ' + standing.size,
      form.length ? recent + ' pontos nos últimos ' + form.length + ' jogos' : 'Ainda sem jogos',
      'Torcida: ' + Math.round(office.fans) + '%',
      ...(spent ? [(spent > 0 ? 'Investimento líquido de ' : 'Saldo positivo em vendas de ') + money(Math.abs(spent))] : []),
      ...(exits.length ? ['Eliminado: ' + exits.map(entry => entry.name).join(', ')] : []),
    ];
    const weight = deep ? 1 : .4;
    const delta = { excelente: { board: 6, fans: 2 }, dentro: { board: 2 }, abaixo: { board: -4 }, ruim: { board: -8, press: -2 } }[grade];
    const scaled = Object.fromEntries(Object.entries(delta).map(([key, value]) => [key, Math.round(value * weight * 10) / 10]));
    nudge(office, scaled);
    office.review = { y: state.year, w: state.week, deep: !!deep, grade, label, items };
    officeLog(office, state, (deep ? 'Avaliação de meio de temporada' : 'Avaliação da diretoria') + ': ' + label.toLowerCase() + '.', scaled);
    if (deep) story(state, 'avaliacao-' + grade, grade === 'excelente' || grade === 'dentro' ?
      [['Diretoria do {c} aprova o trabalho de {coach}', 'Avaliação de meio de temporada: {label}. {first}.'], ['Meio de temporada: {coach} passa na avaliação do {c}', '{label}. {first}.']] :
      [['Diretoria do {c} cobra {coach} na avaliação de meio de temporada', '{label}. {first}.'], ['Avaliação dura no {c}: {label}', '{coach} precisa reagir. {first}.']],
      { c: club.name, coach: coach.name, label, first: items[0] }, { k: 'diretoria', t: 'Avaliação de meio de temporada no ' + club.name + ': ' + label.toLowerCase() + '.', c: [club.id], hu: 1, tone: grade === 'excelente' || grade === 'dentro' ? 'bom' : 'ruim' }, club.id);
    if (deep && grade === 'ruim' && !coach.ultimatum && state.week < state.lastWeek - 4) issueUltimatum(state, index, club, 'A avaliação de meio de temporada ficou muito abaixo do esperado.');
  }
  // Situação no cargo (leitura pura para a interface): confiança, risco de demissão, ultimato e última avaliação.
  function boardStatus(state, index) {
    const coach = state.coaches[index], club = coach && state.clubs[coach.clubId];
    if (!club) return null;
    const office = coach.office?.clubId === club.id ? coach.office : null;
    const board = Math.round(office ? office.board : boardConfidence(state, club.id));
    const shift = (1 - patienceOf(club)) * 15, line = 30 + shift;
    const level = board >= 80 ? 'Total' : board >= 65 ? 'Alta' : board >= 50 ? 'Estável' : board >= 40 ? 'Em dúvida' : board >= 30 ? 'Baixa' : 'Crítica';
    const ultimatum = coach.ultimatum?.clubId === club.id ? { ...coach.ultimatum, left: Math.max(0, coach.ultimatum.games - (coach.ultimatum.played || 0)) } : null;
    let risk = clamp(Math.round(62 - (board - line) * 2.4 + (coach.lowStreak || 0) * 7), 0, 100);
    if (coach.warned) risk = Math.max(risk, 55);
    if (ultimatum) {
      const missing = Math.max(0, ultimatum.need - (ultimatum.got || 0));
      risk = Math.max(risk, clamp(Math.round(60 + missing / Math.max(1, ultimatum.left * 3) * 40), 60, 98));
    }
    const riskLabel = risk < 25 ? 'Baixo' : risk < 50 ? 'Moderado' : risk < 75 ? 'Alto' : 'Crítico';
    return { board, level, risk, riskLabel, line: Math.round(line), ultimatum, warned: !!coach.warned, lowStreak: coach.lowStreak || 0,
      review: office?.review?.y === state.year ? office.review : null, goal: office?.goal || null, patience: patienceOf(club) };
  }
  /* ---------- Invasão de campo (rara, decidida aqui, mostrada pelo campo 2D) ----------
     Festa: o mandante garante título, acesso ou permanência com esse resultado, em casa. Protesto: goleada sofrida
     ou clássico perdido em casa com a torcida em pé de guerra. Determinística pela semente da partida, calculada com a
     tabela de antes da rodada (a mesma que a tela ao vivo enxerga). Consequência: multa e, no protesto, setor interditado. */
  function money(value) {
    const abs = Math.abs(value);
    if (abs >= 1e9) { const b = Math.round(abs / 1e8) / 10; return 'R$ ' + String(b).replace('.', ',') + (b >= 2 ? ' bilhões' : ' bilhão'); }
    if (abs >= 1e6) { const m = Math.round(abs / 1e5) / 10; return 'R$ ' + String(m).replace('.', ',') + (m >= 2 ? ' milhões' : ' milhão'); }
    return abs >= 1000 ? 'R$ ' + Math.round(abs / 1000) + ' mil' : 'R$ ' + abs;
  }
  // Jogos de liga que faltam a cada clube a partir desta semana (contados uma vez por rodada).
  const leftCache = new WeakMap();
  function leagueLeft(state, league, clubId, fixture) {
    let cache = leftCache.get(state);
    if (!cache || cache.week !== state.week || cache.year !== state.year || cache.fixtures !== state.fixtures) {
      cache = { week: state.week, year: state.year, fixtures: state.fixtures, counts: new Map() };
      for (const item of state.fixtures || []) if (item.week >= state.week && state.leagues[item.comp]) {
        for (const id of [item.home, item.away]) cache.counts.set(item.comp + '|' + id, (cache.counts.get(item.comp + '|' + id) || 0) + 1);
      }
      leftCache.set(state, cache);
    }
    const left = cache.counts.get(league.id + '|' + clubId) || 0;
    return fixture && fixture.week >= state.week && (fixture.home === clubId || fixture.away === clubId) ? left - 1 : left;
  }
  function clinchOf(state, league, clubId, fixture, gained) {
    const rows = Object.values(league.table), me = league.table[clubId];
    if (!me) return null;
    const mine = me.points + gained, size = rows.length, drop = league.relegated || 0;
    const up = state.clubs[clubId]?.division > 1 ? Math.max(1, league.promoted || 2) : 0;
    let threats = 0, below = 0;
    for (const row of rows) {
      if (row.id === clubId) continue;
      const extra = row.id === fixture.home || row.id === fixture.away ? (gained === 3 ? 0 : gained === 1 ? 1 : 3) : 0;
      const max = row.points + extra + 3 * leagueLeft(state, league, row.id, fixture);
      if (max >= mine) threats++; else below++;
    }
    const rank = 1 + rows.filter(row => row.points > me.points).length; // posição antes da rodada: só comemora quem estava ameaçado
    return { title: threats === 0, up: up > 0 && threats < up, safe: drop > 0 && below >= drop && size > drop && rank >= size - drop - 1 };
  }
  function pitchInvasion(state, fixture, hg, ag) {
    if (!fixture || fixture.cup || !state.leagues?.[fixture.comp] || hg == null) return null;
    const league = state.leagues[fixture.comp], home = state.clubs[fixture.home], away = state.clubs[fixture.away];
    if (!home || !away || home.guest) return null;
    const rng = random(hash(state.seed + '|' + state.year + '|' + fixture.id) + '|invasao');
    const roll = rng();
    if (hg >= ag && leagueLeft(state, league, home.id, fixture) <= Math.ceil(Object.keys(league.table).length / 2)) {
      const after = clinchOf(state, league, home.id, fixture, hg > ag ? 3 : 1), before = clinchOf(state, league, home.id, fixture, 0);
      const reason = after?.title && !before?.title && home.division === 1 ? 'titulo' : after?.up && !before?.up ? 'acesso' : after?.safe && !before?.safe ? 'permanencia' : null;
      if (reason && roll < (reason === 'titulo' ? .6 : .45)) return { kind: 'festa', reason, club: home.id };
    }
    if (ag > hg) {
      const index = state.coaches.findIndex(coach => coach.clubId === home.id);
      const mood = index >= 0 && state.coaches[index].office?.clubId === home.id ? state.coaches[index].office.fans : boardConfidence(state, home.id);
      const derby = derbyOf(home, away);
      if ((ag - hg >= 3 && mood < 34 && roll < .3) || (derby && ag - hg >= 2 && mood < 40 && roll < .25)) return { kind: 'protesto', reason: derby ? 'classico' : 'goleada', club: home.id };
    }
    return null;
  }
  const INVASION_TEXT = { titulo: 'comemorar o título', acesso: 'comemorar o acesso', permanencia: 'comemorar a permanência', goleada: 'protestar contra a goleada', classico: 'protestar contra a derrota no clássico' };
  function applyInvasion(state, result) {
    const invasion = result.invasion, club = invasion && state.clubs[invasion.club];
    if (!club) return;
    const capacity = capacityOf(club), fine = Math.round(capacity * (invasion.kind === 'festa' ? 1.5 : 4) * MONEY / 1000) * 1000 || 1000;
    cash(club, state.week, 'Multa · invasão de campo', -fine, 'outros');
    if (invasion.kind === 'protesto') club.sanction = { sector: .5, games: 1, reason: 'invasão de campo' };
    state.news.unshift({ week: state.week, text: 'Torcedores do ' + club.name + ' invadiram o gramado para ' + INVASION_TEXT[invasion.reason] + '. Multa de ' + money(fine) +
      (invasion.kind === 'protesto' ? ' e metade do estádio interditada no próximo jogo em casa.' : '.') });
    const index = state.coaches.findIndex(coach => coach.clubId === club.id), office = index >= 0 && state.coaches[index].office;
    if (office && office.clubId === club.id) {
      const delta = invasion.kind === 'festa' ? { fans: 5, board: -1 } : { board: -4, press: -4, squad: -2 };
      nudge(office, delta);
      officeLog(office, state, invasion.kind === 'festa' ? 'Invasão festiva no gramado (multa ' + money(fine) + ')' : 'Protesto da torcida no gramado (multa ' + money(fine) + ')', delta);
    }
  }
  function seasonOffices(state) {
    state.coaches.forEach((coach, index) => {
      const office = coach.office;
      if (!office || office.clubId !== coach.clubId) return;
      office.promises = office.promises.filter(promise => promise.year >= state.year - 1).slice(-8);
      office.goal = clubGoal(state, state.clubs[office.clubId], null); office.year = state.year;
      office.pending = boardMeeting(state, index, 'inicio'); office.boardWeek = state.week;
    });
  }
  // Leitura para a interface.
  function officeView(state, index) {
    const office = ensureOffice(state, index);
    if (!office) return null;
    const club = state.clubs[office.clubId];
    return { board: Math.round(office.board), fans: Math.round(office.fans), press: Math.round(office.press), squad: Math.round(office.squad), goal: office.goal,
      patience: patienceOf(club), promises: office.promises.filter(p => p.year === state.year), log: office.log, pending: office.pending };
  }
  // Economia realista (edição 2): conversão única de todo dinheiro guardado no save. Nada é apagado; caixa, salários,
  // dívidas, contratos e propostas mudam de escala juntos, então as contas do clube continuam do mesmo tamanho relativo.
  function migrateMoney(state) {
    if ((state.moneyEdition || 1) >= MONEY_EDITION || !state.clubs) return;
    if ((state.moneyEdition || 1) < 2) migrateMoney2(state);
    halveWages(state);
    state.moneyEdition = MONEY_EDITION;
  }
  // Edição 3: salários de jogador (contratos, pré-contratos, livres e propostas abertas) caem pela metade, uma vez.
  function halveWages(state) {
    const half = obj => { if (obj && typeof obj.salary === 'number') obj.salary = Math.max(1000 * MONEY, Math.round(obj.salary * WAGE_SCALE / 100) * 100); };
    const person = player => { half(player); if (player.precontract) half(player.precontract.terms); };
    for (const club of Object.values(state.clubs)) for (const player of [...club.players || [], ...club.youth || []]) person(player);
    for (const entry of state.freeAgents || []) if (entry.player) person(entry.player);
    for (const offer of state.offers || []) half(offer.terms);
  }
  function migrateMoney2(state) {
    const k = MONEY, up = value => Number.isFinite(value) ? Math.round(value * k) : value;
    const scale = (obj, keys) => { if (obj) for (const key of keys) if (typeof obj[key] === 'number') obj[key] = up(obj[key]); };
    const terms = t => scale(t, ['salary', 'bonus', 'clause', 'appearance']);
    const person = player => {
      scale(player, ['salary', 'releaseClause', 'appearanceBonus']);
      if (player.loan) scale(player.loan, ['fee']);
      if (player.precontract) terms(player.precontract.terms);
    };
    for (const club of Object.values(state.clubs)) {
      scale(club, ['budget']);
      if (club.book) for (const key of Object.keys(club.book)) if (typeof club.book[key] === 'number') club.book[key] = up(club.book[key]);
      for (const point of club.cashflow || []) scale(point, ['budget']);
      for (const entry of club.finances || []) scale(entry, ['amount']);
      for (const player of [...club.players || [], ...club.youth || []]) person(player);
      for (const deal of [club.sponsor, ...Object.values(club.slotSponsors || {})]) scale(deal, ['perRound', 'winBonus']);
      for (const member of Object.values(club.staff || {})) scale(member, ['salary']);
      for (const loan of club.loans || []) scale(loan, ['principal', 'interest', 'installment']);
      if (Number.isFinite(club.ticket)) club.ticket = clamp(Math.round(club.ticket * TICKET_SCALE), TICKET_MIN, TICKET_MAX);
    }
    for (const entry of state.freeAgents || []) if (entry.player) person(entry.player);
    for (const member of state.staffMarket?.list || []) scale(member, ['salary']);
    for (const league of Object.values(state.leagues || {})) scale(league, ['tv']);
    for (const entry of state.marketLedger || []) scale(entry, ['price']);
    for (const offer of state.offers || []) { scale(offer, ['price', 'ceiling']); terms(offer.terms); }
  }
  // Edição 3: salários de jogador (contratos, pré-contratos, livres e propostas abertas) caem pela metade, uma vez.
  function halveWages(state) {
    const half = obj => { if (obj && typeof obj.salary === 'number') obj.salary = Math.max(1000 * MONEY, Math.round(obj.salary * WAGE_SCALE / 100) * 100); };
    const person = player => { half(player); if (player.precontract) half(player.precontract.terms); };
    for (const club of Object.values(state.clubs)) for (const player of [...club.players || [], ...club.youth || []]) person(player);
    for (const entry of state.freeAgents || []) if (entry.player) person(entry.player);
    for (const offer of state.offers || []) half(offer.terms);
  }
  // Mercado de treinadores. Toda proposta tem prazo em rodadas; quem está sem clube recebe propostas com mais frequência.
  // Os clubes vêm só dos países ativos e sem treinador humano. A faixa (maior, parecido, menor) depende da reputação.
  const stamp = (year, week) => year * 1000 + week;
  function migrateOfferDates(state) {
    if (state.dateScale === 1000) return;
    for (const offer of state.jobOffers || []) {
      if (offer.deadline >= 100000 && offer.deadline < 1000000) {
        const year = Number.isInteger(offer.year) ? offer.year + Number(offer.kind === 'fim') : Math.floor(offer.deadline / 100);
        offer.deadline = stamp(year, offer.deadline - year * 100);
      }
    }
    state.dateScale = 1000;
  }
  const JOB_DAYS = 3;
  function seasonMoves(state) {
    const rankings = Object.values(state.leagues).map(league => ({ league, rows: sortTable(league.table, state.clubs, league.rulesEdition) }));
    const moves = new Map();
    const lastWinners = id => { const cup = state.cups?.[id]; const phase = cup?.phases?.at(-1); return phase?.done ? phase.winners || [] : null; };
    for (const { league, rows } of rankings) {
      const below = rankings.find(entry => entry.league.country === league.country && entry.league.division === league.division + 1);
      if (!below) continue;
      const count = Math.min(Math.max(0, league.relegated), Math.floor(rows.length / 2), Math.floor(below.rows.length / 2));
      if (!count) continue;
      const playoff = league.relegationPlayoff && state.cups?.[league.relegationPlayoff];
      const direct = playoff ? Math.min(count, playoff.source.direct) : count;
      const down = rows.slice(rows.length - direct).map(row => row.id);
      const up = below.rows.slice(0, direct).map(row => row.id);
      const promotion = state.cups?.[below.league.promotionPlayoff];
      const promo = promotion && lastWinners(promotion.id);
      const slots = promotion?.source.slots ?? 1;
      if (slots <= up.length && promo?.length === slots && new Set(promo).size === slots &&
          promo.every(id => Object.hasOwn(below.league.table, id) && !up.slice(0, count - slots).includes(id))) {
        up.splice(count - slots, slots, ...promo);
      }
      // Playoff de rebaixamento (ex.: Alemanha): quem vence fica (ou sobe) na divisão de cima.
      if (playoff?.phases?.[0]?.done) {
        for (const { a, b, winner } of playoff.phases[0].ties || []) {
          if (!a || !b || !winner) continue;
          const [upper, lower] = Object.hasOwn(league.table, a) ? [a, b] : [b, a];
          if (winner === lower && Object.hasOwn(below.league.table, lower)) {
            up.push(lower);
            down.push(upper);
          }
        }
      }
      down.forEach(id => moves.set(id, { division: below.league.division, kind: 'cai' }));
      up.forEach(id => moves.set(id, { division: league.division, kind: 'sobe' }));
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
    if (Math.floor(offer.deadline / 1000) > state.year) return null;
    return Math.max(0, offer.deadline - now + 1);
  }
  function fireCoach(state, index, reason) {
    const coach = state.coaches[index], club = state.clubs[coach.clubId];
    const board = coach.office?.clubId === club.id ? coach.office.board : boardConfidence(state, club.id);
    coach.reputation = Math.round(clamp((coach.reputation ?? 55) * .6 + board * .4, 10, 95));
    coach.fired = { year: state.year, week: state.week, clubId: club.id, reason };
    const last = coach.history[coach.history.length - 1];
    if (last && last.clubId === club.id && !last.until) last.until = state.year;
    releaseClub(state, club);
    coach.clubId = null;
    Object.assign(coach, { warned: null, lowStreak: 0 });
    delete coach.ultimatum;
    state.jobOffers = state.jobOffers.filter(offer => offer.coach !== index);
    state.news.unshift({ week: state.week, text: 'A diretoria do ' + club.name + ' demitiu o treinador ' + coach.name + '.' });
    story(state, 'demissao', [['{c} demite {coach}', '{reason}'], ['Fim da linha: {coach} deixa o {c}', 'A diretoria comunicou a demissão. {reason}'], ['{coach} não resiste e cai no {c}', '{reason}']],
      { c: club.name, coach: coach.name, reason }, { k: 'tecnico', t: coach.name + ' foi demitido do ' + club.name + '.', c: [club.id], hu: 1, tone: 'ruim' }, club.id);
    state.alerts.push({ coach: index, type: 'demissao', text: reason });
    if (!state.complete && state.week < state.lastWeek) offerJobs(state, index, 2 + (random(state.seed + '|demitido|' + state.year + '|' + index)() < .5 ? 1 : 0), 'livre');
  }


  /* ---------- ranking: números de treinadores e clubes ao longo da carreira ---------- */
  // Cada jogo soma para o clube (club.record), para o treinador do momento (manager.stats ou coach.stats) e para a
  // passagem dele pelo clube (club.coachLog). Títulos vão para o clube, o treinador e a passagem.
  const blankStats = () => ({ g: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0 });
  function addResult(stats, gf, ga) {
    stats.g = (stats.g || 0) + 1; stats.gf = (stats.gf || 0) + gf; stats.ga = (stats.ga || 0) + ga;
    if (gf > ga) stats.w = (stats.w || 0) + 1; else if (gf === ga) stats.d = (stats.d || 0) + 1; else stats.l = (stats.l || 0) + 1;
  }
  // Quem comanda o time agora: { key, name, nat, human, ref } (ref recebe as estatísticas de carreira).
  function bossOf(state, teamId) {
    const index = state.coaches.findIndex(coach => teamId.startsWith('sel:') ? coach.nation === teamId.slice(4) : coach.clubId === teamId);
    if (index >= 0) { const coach = state.coaches[index]; return { key: 'h:' + index, name: coach.name, nat: '', human: true, ref: coach }; }
    const manager = state.clubs[teamId]?.manager;
    return manager ? { key: manager.id, name: manager.name, nat: manager.nat || '', human: false, ref: manager } : null;
  }
  // Passagem aberta do treinador atual no clube (cria ao estrear e fecha a do antecessor).
  function openStint(state, club, boss) {
    club.coachLog ||= [];
    const last = club.coachLog[club.coachLog.length - 1];
    if (last && !last.until && last.key === boss.key) return last;
    if (last && !last.until) last.until = state.year;
    const stint = { key: boss.key, name: boss.name, nat: boss.nat, human: boss.human, from: state.year, ...blankStats(), titles: 0 };
    club.coachLog.push(stint);
    return stint;
  }
  function recordCareerStats(state, results) {
    for (const result of results) {
      if (result.forfeit || !Number.isFinite(result.hg) || !Number.isFinite(result.ag)) continue;
      for (const [id, gf, ga] of [[result.home, result.hg, result.ag], [result.away, result.ag, result.hg]]) {
        const club = state.clubs[id];
        const boss = bossOf(state, id);
        if (club) { club.record ||= blankStats(); addResult(club.record, gf, ga); }
        if (!boss) continue;
        boss.ref.stats ||= { ...blankStats(), titles: [] };
        addResult(boss.ref.stats, gf, ga);
        if (club) addResult(openStint(state, club, boss), gf, ga);
      }
    }
  }
  function awardTitle(state, teamId, name) {
    const club = state.clubs[teamId];
    if (!club) return;
    const boss = bossOf(state, teamId);
    club.titles ||= [];
    if (club.titles.some(title => title.name === name && title.year === state.year)) return;
    club.titles.push({ name, year: state.year, coach: boss?.name || '' });
    titleNews(state, club, name, boss);
    if (!boss) return;
    boss.ref.stats ||= { ...blankStats(), titles: [] };
    boss.ref.stats.titles.push({ name, year: state.year, club: club.name, clubId: club.id });
    openStint(state, club, boss).titles++;
  }
  // Copas: o título vale quando o campeão sai; ligas: na última rodada (o treinador do momento leva).
  function awardTitles(state) {
    for (const cup of Object.values(state.cups)) {
      if (!cup.champion || cup.awarded || cup.league) continue;
      cup.awarded = true;
      if (state.clubs[cup.champion]) awardTitle(state, cup.champion, cup.name);
    }
    if (state.week !== state.lastWeek) return;
    for (const league of Object.values(state.leagues)) {
      if (league.awarded === state.year) continue;
      league.awarded = state.year;
      const champion = league.champion || sortTable(league.table, state.clubs, league.rulesEdition)[0]?.id;
      if (champion) awardTitle(state, champion, state.definitions[league.country].name + ' · ' + league.name);
    }
  }
  const efficiency = stats => stats?.g ? Math.round((stats.w * 3 + stats.d) / (stats.g * 3) * 1000) / 10 : 0;
  // Todos os treinadores da carreira (humanos, empregados e sem clube) com os números.
  function coachRanking(state) {
    const rows = [];
    state.coaches.forEach((coach, index) => rows.push({ key: 'h:' + index, name: coach.name, nat: '', human: true, clubId: coach.clubId, nation: coach.nation || null,
      stats: coach.stats || blankStats(), titles: coach.stats?.titles || [], profile: null, rep: coach.reputation ?? 55 }));
    for (const club of Object.values(state.clubs)) if (club.manager) rows.push({ key: club.manager.id, name: club.manager.name, nat: club.manager.nat, human: false, clubId: club.id,
      stats: club.manager.stats || blankStats(), titles: club.manager.stats?.titles || [], profile: club.manager.profile, rep: club.manager.rep, real: club.manager.real });
    for (const manager of state.managerPool || []) rows.push({ key: manager.id, name: manager.name, nat: manager.nat, human: false, clubId: null,
      stats: manager.stats || blankStats(), titles: manager.stats?.titles || [], profile: manager.profile, rep: manager.rep, real: manager.real, last: manager.last });
    for (const row of rows) row.pct = efficiency(row.stats);
    return rows;
  }
  // Passagens de um treinador por todos os clubes (com os números de cada uma).
  function coachStints(state, key) {
    const stints = [];
    for (const club of Object.values(state.clubs)) for (const stint of club.coachLog || []) if (stint.key === key) stints.push({ ...stint, clubId: club.id, pct: efficiency(stint) });
    return stints.sort((a, b) => b.from - a.from || (a.until ? 0 : -1));
  }
  function clubRanking(state) {
    return Object.values(state.clubs).filter(club => !club.guest || club.record?.g).map(club => ({ id: club.id, stats: club.record || blankStats(),
      titles: club.titles || [], pct: efficiency(club.record), coaches: (club.coachLog || []).length }));
  }

  /* ---------- treinadores da CPU (reais do banco, com mercado e histórico) ---------- */
  // Cada clube da IA tem um treinador com nome, nacionalidade e perfil tático; o perfil vai com ele quando muda de clube.
  // Quem é demitido entra no mercado de treinadores (state.managerPool) e pode ser contratado por outro clube.
  const POOL_LIMIT = 140;
  const legacyProfile = club => aiProfiles[hash(club.id + '|perfil') % aiProfiles.length];
  function managerFrom(source, club, real, year) {
    const id = 'tec:' + (real ? hash(source.name + '|' + (source.nat || '')) : hash(club.id + '|ficticio')).toString(36) + ':' + club.id;
    return { id, name: source.name, nat: source.nat || '', real, profile: legacyProfile(club), rep: Math.round(club.strength || 60),
      history: [{ clubId: club.id, club: club.name, from: year }] };
  }
  function fictionalManager(state, club, tag) {
    const rng = random(state.seed + '|tecnico|' + club.id + '|' + tag);
    return { ...managerFrom({ name: playerName(rng), nat: /^[A-Z]{3}$/.test(club.country) ? club.country : '' }, club, false, state.year), history: [] };
  }
  // Coloca um treinador em cada clube da IA. `source` mapeia id do clube → { name, nat } (banco importado);
  // sem dado real, o treinador é fictício. Clubes de treinador humano não têm treinador da IA.
  function seatManagers(state, source = null, catalog = null) {
    if (state.managerPool) return 0;
    const humans = new Set(state.coaches.map(coach => coach.clubId));
    const pool = [];
    let seated = 0;
    for (const club of Object.values(state.clubs)) {
      const data = source?.[club.id] || club.coach;
      delete club.coach;
      const real = Boolean(data?.name);
      const manager = real ? managerFrom(data, club, true, state.year) : fictionalManager(state, club, 'inicio');
      if (!real) manager.history = [{ clubId: club.id, club: club.name, from: state.year }];
      if (humans.has(club.id)) {
        manager.history = [];
        manager.last = club.name;
        if (real) pool.push(manager);
      } else { club.manager = manager; seated++; }
    }
    // Mercado inicial: treinadores reais de clubes do banco que ficaram fora da carreira (primeiro dos países ativos).
    if (catalog) {
      const outside = [...Object.values(catalog.clubs || {}), ...Object.values(catalog.reserves || {})]
        .filter(club => !state.clubs[club.id] && club.coach?.name)
        .sort((a, b) => Number(state.countries.includes(b.country)) - Number(state.countries.includes(a.country)) || b.strength - a.strength || a.id.localeCompare(b.id));
      for (const club of outside.slice(0, 60)) pool.push({ ...managerFrom(club.coach, club, true, state.year), history: [], last: club.name });
    }
    state.managerPool = pool;
    return seated;
  }
  // Reputação do treinador na escala de força dos clubes: sobe com bons trabalhos, cai com demissões.
  function hireManager(state, club, why = '') {
    if (!state.managerPool) return null;
    const rng = random(state.seed + '|contratacao|' + club.id + '|' + state.year + '|' + state.week);
    const target = club.strength || 60;
    const ranked = state.managerPool.map(manager => ({ manager,
      score: -Math.abs(manager.rep - target) * (manager.rep < target ? 1 : 1.6) + (manager.nat === club.country ? 4 : 0) + (manager.real ? 3 : 0) +
        (manager.firedFrom === club.id ? -40 : 0) + rng() * 5 }))
      .sort((a, b) => b.score - a.score);
    const manager = ranked[0]?.manager || fictionalManager(state, club, state.year + '|' + state.week);
    state.managerPool = state.managerPool.filter(entry => entry !== manager);
    delete manager.firedFrom;
    delete manager.last;
    manager.history.push({ clubId: club.id, club: club.name, from: state.year, week: state.week });
    club.manager = manager;
    club.managerRun = 0;
    // A IA passa a jogar do jeito do novo treinador.
    delete club.tactic.coach;
    club.tactic = normalizeTactic({ ...club.tactic, starters: [] }, club, false);
    if (why) managerNews(state, club, manager.name + ' é o novo treinador do ' + club.name + '.');
    return manager;
  }
  // O treinador sai do clube (demitido ou substituído por um humano) e vai para o mercado.
  function vacateManager(state, club, reason, fired = false) {
    const manager = club.manager;
    if (!manager) return null;
    delete club.manager;
    const last = manager.history[manager.history.length - 1];
    if (last && last.clubId === club.id && !last.until) Object.assign(last, { until: state.year, untilWeek: state.week, reason });
    if (fired) {
      manager.rep = Math.round(clamp(manager.rep - 3, 30, 95));
      manager.firedFrom = club.id;
    }
    manager.last = club.name;
    state.managerPool.unshift(manager);
    if (state.managerPool.length > POOL_LIMIT) state.managerPool.length = POOL_LIMIT;
    return manager;
  }
  function managerNews(state, club, text) {
    const watched = new Set(state.coaches.map(coach => state.clubs[coach.clubId]?.country).filter(Boolean));
    if (!watched.size || watched.has(club.country)) {
      state.news.unshift({ week: state.week, text });
      if (!club.guest) feedPush(state, { k: 'tecnico', t: text, c: [club.id] });
    }
  }
  // Demissões da IA: campanha ruim por várias rodadas (pela mesma confiança da diretoria dos humanos) ou temporada ruim.
  function reviewManagers(state, seasonEnd = false) {
    if (!state.managerPool) return;
    const settled = state.week >= Math.max(5, Math.floor(state.lastWeek * .3));
    for (const club of Object.values(state.clubs)) {
      if (club.guest || !club.manager || !state.leagues[club.country + '-' + club.division]) continue;
      const rng = random(state.seed + '|demissao-ia|' + club.id + '|' + state.year + '|' + state.week);
      const board = boardConfidence(state, club.id);
      const hired = club.manager.history[club.manager.history.length - 1];
      const fresh = hired && hired.from === state.year && (hired.week || 0) > state.week - 6;
      if (seasonEnd) {
        club.managerRun = 0;
        if (board < 35 && rng() < .55) {
          const old = vacateManager(state, club, 'Não teve o contrato renovado depois da temporada.', true);
          managerNews(state, club, 'O ' + club.name + ' não renovou com ' + old.name + '.');
          hireManager(state, club, 'fim');
        } else if (board >= 80) club.manager.rep = Math.round(clamp(club.manager.rep + 2, 30, 95));
        continue;
      }
      club.managerRun = board < 30 && settled && !fresh ? (club.managerRun || 0) + 1 : 0;
      if (club.managerRun >= 3 && state.week < state.lastWeek - 2 && rng() < .35) {
        const old = vacateManager(state, club, 'Demitido pela campanha ruim.', true);
        managerNews(state, club, 'A diretoria do ' + club.name + ' demitiu o treinador ' + old.name + '.');
        hireManager(state, club, 'demissao');
      }
    }
  }
  // Lista do mercado de treinadores: empregados (com o clube) e sem clube.
  function managerList(state) {
    const employed = Object.values(state.clubs).filter(club => club.manager).map(club => ({ ...club.manager, clubId: club.id }));
    return { employed, free: [...(state.managerPool || [])] };
  }
  // O clube sem treinador humano volta para a IA.
  function releaseClub(state, club) {
    delete club.tactic.coach;
    if (state.managerPool && !club.manager) hireManager(state, club, 'saida');
    club.tactic = normalizeTactic(club.tactic, club, false);
    club.tactic.starters = [];
    state.retireTalks = state.retireTalks.filter(talk => talk.clubId !== club.id);
    delete state.peneira[club.id];
    if (state.transferList?.length) state.transferList = state.transferList.filter(entry => entry.clubId !== club.id);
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
        const open = state.jobOffers.filter(offer => offer.coach === index && !offer.nation).length;
        if (open < 4 && rng() < (open ? .22 : .5)) offerJobs(state, index, 1, 'livre');
        return;
      }
      const club = state.clubs[coach.clubId];
      // Confiança da diretoria vem do escritório (campanha × meta, promessas, torcida, imprensa); a tolerância é do clube.
      const office = ensureOffice(state, index), board = office ? office.board : boardConfidence(state, club.id);
      const shift = (1 - patienceOf(club)) * 15;
      const settled = state.week >= Math.max(5, Math.floor(state.lastWeek * .3));
      if (seasonEnd) {
        if (coach.ultimatum?.clubId === club.id && coach.ultimatum.year === state.year && reviewUltimatum(state, index, club) === 'fired') { offerJobs(state, index, 3 + (rng() < .5 ? 1 : 0), 'fim'); return; }
        delete coach.ultimatum;
        const final = office ? office.board : board;
        coach.reputation = Math.round(clamp((coach.reputation ?? 55) * .5 + final * .5, 10, 95));
        if (final < 35 + shift) { fireCoach(state, index, 'A diretoria não renovou a confiança depois da temporada.'); offerJobs(state, index, 3 + (rng() < .5 ? 1 : 0), 'fim'); return; }
        offerJobs(state, index, 2 + (rng() < .5 ? 1 : 0), 'fim');
        return;
      }
      coach.lowStreak = board < 30 + shift && settled ? coach.lowStreak + 1 : 0;
      // Ultimato com meta e prazo: progresso a cada rodada, cumprido (fôlego) ou demissão.
      if (coach.ultimatum && (coach.ultimatum.clubId !== club.id || coach.ultimatum.year !== state.year)) delete coach.ultimatum;
      if (coach.ultimatum) { if (reviewUltimatum(state, index, club) === 'fired') return; }
      else if (board >= 45 + shift) coach.warned = null;
      // Avaliações a cada quarto da temporada; a do meio é a profunda.
      const quarter = Math.max(4, Math.round(state.lastWeek / 4));
      if (settled && state.week % quarter === 0 && state.week < state.lastWeek - 2) seasonReview(state, index, club, state.week === quarter * 2);
      if (!state.coaches[index].clubId) return;
      const calm = coach.relief?.year === state.year && state.week - coach.relief.week < 4;
      if (!coach.ultimatum && !calm && (coach.lowStreak >= 3 || coach.warned) && issueUltimatum(state, index, club, 'A diretoria está insatisfeita com a campanha.')) {
        // Ultimato emitido.
      } else if (!coach.ultimatum && coach.warned && coach.lowStreak >= 6) {
        // Sem jogos suficientes para uma meta justa: vale a regra antiga (seis rodadas de crise depois do aviso).
        fireCoach(state, index, 'A campanha ficou abaixo do esperado mesmo depois do ultimato.');
      } else if (coach.ultimatum) {
        // Durante o ultimato, nenhum clube sonda o treinador.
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
    const previousTurn = turnKey(state, index);
    const humans = new Set(state.coaches.map(entry => entry.clubId));
    const target = state.clubs[clubId], old = state.clubs[coach.clubId];
    if (!target || humans.has(clubId)) throw Error('Esse clube já tem treinador.');
    const last = coach.history[coach.history.length - 1];
    if (old && last && last.clubId === old.id && !last.until) last.until = state.year;
    coach.history.push({ clubId, from: state.year });
    coach.clubId = clubId;
    state.ready = state.ready.map(id => id === previousTurn ? clubId : id);
    Object.assign(coach, { fired: null, warned: null, lowStreak: 0 });
    delete coach.ultimatum; delete coach.relief;
    // O planejamento era do treinador: no clube novo e no antigo volta o plano automático.
    for (const club of [target, old]) if (club?.ct) { club.ct.plan = {}; delete club.ct.last; }
    delete target.tactic.coach;
    target.tactic.starters = [];
    if (target.manager) {
      const out = vacateManager(state, target, 'Deu lugar a ' + coach.name + '.');
      managerNews(state, target, out.name + ' deixa o ' + target.name + ' para a chegada de ' + coach.name + '.');
    }
    if (old) releaseClub(state, old);
    state.jobOffers = state.jobOffers.filter(offer => offer.nation || (offer.coach !== index && offer.clubId !== clubId));
    if (!state.peneira[clubId]) openPeneira(state, target, true);
  }
  // Carreira em andamento (online): um treinador novo assume um clube da IA dos países da carreira, do jeito que o
  // clube está (tabela, elenco, caixa). Mesmo caminho de quem aceita uma proposta: o técnico da IA sai e fica livre.
  function addCoach(state, name, clubId) {
    const club = state.clubs[clubId];
    if (!club || club.guest || !state.countries.includes(club.country)) throw Error('Escolha um clube dos países da carreira.');
    if (state.coaches.some(coach => coach.clubId === clubId)) throw Error('Esse clube já tem treinador.');
    const label = String(name ?? '').replace(/[\u0000-\u001f\u007f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 32) || 'Treinador';
    state.coaches.push({ name: label, clubId: null, history: [], lowStreak: 0 });
    const index = state.coaches.length - 1;
    switchClub(state, index, clubId);
    if (state.offers?.length) refreshMarketOffers(state);
    state.news.unshift({ week: state.week, text: label + ' assumiu o ' + club.name + '.' });
    feedPush(state, { k: 'tecnico', t: label + ' assumiu o ' + club.name + '.', h: label + ' é o novo treinador do ' + club.name, b: 'Mais um treinador humano entra na carreira.', c: [club.id], hu: 1, tone: 'neutro' });
    return index;
  }
  function acceptJob(state, offerId) {
    const offer = state.jobOffers.find(entry => entry.id === offerId);
    if (!offer) throw Error('A proposta não está mais disponível.');
    const coach = state.coaches[offer.coach], from = state.clubs[coach.clubId];
    // Seleção: o treinador acumula o cargo com o clube.
    if (offer.nation) {
      const nation = state.nations?.[offer.nation];
      if (!nation || state.coaches.some(entry => entry.nation === offer.nation)) throw Error('Essa seleção já tem treinador.');
      coach.nation = offer.nation;
      nation.tactic = normalizeTactic({ ...nation.tactic, coach: undefined }, nation, true);
      delete nation.tactic.coach;
      state.jobOffers = state.jobOffers.filter(entry => !(entry.nation && (entry.coach === offer.coach || entry.nation === offer.nation)));
      state.news.unshift({ week: state.week, text: coach.name + ' assumiu a seleção ' + nation.name + '.' });
      return nation;
    }
    switchClub(state, offer.coach, offer.clubId);
    if (state.offers?.length) refreshMarketOffers(state);
    state.news.unshift({ week: state.week, text: coach.name + (from ? ' deixou o ' + from.name + ' e' : '') + ' assumiu o ' + state.clubs[offer.clubId].name + '.' });
    feedPush(state, { k: 'tecnico', t: coach.name + (from ? ' deixou o ' + from.name + ' e' : '') + ' assumiu o ' + state.clubs[offer.clubId].name + '.', h: coach.name + ' é o novo treinador do ' + state.clubs[offer.clubId].name,
      b: from ? 'Ele deixa o ' + from.name + ' para assumir o novo desafio.' : 'Ele estava sem clube.', c: [offer.clubId, ...(from ? [from.id] : [])], hu: 1, tone: 'neutro' });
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
    if (player.precontract) throw Error('Este jogador já assinou pré-contrato.');
    if (player.retiring) throw Error('O jogador vai se aposentar no fim da temporada.');
    if (!canRelease(origin, player)) {
      throw Error('O clube precisa manter cobertura nessa posição.');
    }
  }
  // Move o jogador até o fim da temporada. Quem recebe paga a parte combinada do salário e a taxa; o dono paga o resto.
  function lendPlayer(state, fromId, toId, playerId, share, fee = 0, option = 0) {
    const origin = state.clubs[fromId], destination = state.clubs[toId];
    const player = origin?.players.find(entry => entry.id === playerId);
    if (!player || !destination || fromId === toId) throw Error('Empréstimo inválido.');
    if (!LOAN_SHARES.includes(Number(share))) throw Error('Parte do salário inválida.');
    if (!Number.isSafeInteger(fee) || fee < 0 || (fee > 0 && destination.budget < fee)) throw Error('Taxa de empréstimo inválida ou saldo insuficiente.');
    requireMarket(state, destination);
    if (!Number.isSafeInteger(option) || option < 0 || option && option < playerPrice(player)) throw Error('O valor da opção deve atingir o valor de mercado.');
    loanCheck(state, origin, player);
    if (destination.players.length >= 35) throw Error('O clube de destino atingiu o limite do elenco.');
    checkBudgets(state, destination, fee, Math.round(player.salary * Number(share)));
    detachPlayer(origin, player);
    clearPlayerMarket(state, fromId, playerId);
    destination.players.push(player);
    nationCache.delete(state);
    player.loan = { from: fromId, share: Number(share), year: state.year, fee: Number(fee) || 0, ...(option ? { option } : {}) };
    if (fee > 0) {
      cash(destination, state.week, 'Taxa de empréstimo · ' + player.name, -fee, 'compras');
      cash(origin, state.week, 'Taxa de empréstimo · ' + player.name, fee, 'vendas');
      spendBudget(state, destination, fee);
      earnBudget(state, origin, fee);
    }
    ledger(state, { playerId: player.id, name: player.name, from: fromId, to: toId, price: fee, loan: true }, player);
    return player;
  }
  // Pedido a um clube da IA. Ele não cede titulares; a chance cresce com a parte do salário assumida e com a taxa.
  function requestLoan(state, toId, ownerId, playerId, share, fee = 0, option = 0) {
    const owner = state.clubs[ownerId], destination = state.clubs[toId];
    if (!destination || toId === ownerId || !Number.isSafeInteger(fee) || fee < 0 ||
        (fee > 0 && destination.budget < fee) || !LOAN_SHARES.includes(Number(share))) throw Error('Proposta de empréstimo inválida.');
    if (destination.players.length >= 35) throw Error('O clube de destino atingiu o limite do elenco.');
    const player = owner?.players.find(entry => entry.id === playerId);
    if (!player) throw Error('Jogador não encontrado.');
    if (state.coaches.some(coach => coach.clubId === ownerId)) throw Error('Empréstimos entre treinadores não estão disponíveis.');
    requireMarket(state, destination);
    if (!Number.isSafeInteger(option) || option < 0 || option && option < playerPrice(player)) throw Error('O valor da opção deve atingir o valor de mercado.');
    loanCheck(state, owner, player);
    checkBudgets(state, destination, fee, Math.round(player.salary * Number(share)));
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
    lendPlayer(state, ownerId, toId, playerId, share, fee, option);
    return { accepted: true };
  }
  function exerciseLoanOption(state, clubId, playerId) {
    const club = state.clubs[clubId], player = club?.players.find(entry => entry.id === playerId);
    const loan = player?.loan, owner = loan && state.clubs[loan.from];
    if (!owner || !loan.option || loan.year !== state.year || player.retiring) throw Error('Opção de compra indisponível.');
    requireMarket(state, club);
    if (club.budget < loan.option) throw Error('Saldo insuficiente para exercer a opção de compra.');
    const salary = Math.max(player.salary, salaryDemand(player));
    checkBudgets(state, club, loan.option, salary, Math.round(player.salary * loan.share));
    cash(club, state.week, 'Opção de compra · ' + player.name, -loan.option, 'compras');
    cash(owner, state.week, 'Venda · ' + player.name, loan.option, 'vendas');
    spendBudget(state, club, loan.option);
    earnBudget(state, owner, loan.option);
    setPlayerTerms(player, { salary: Math.max(player.salary, salaryDemand(player)), years: 2 });
    delete player.loan;
    ledger(state, { playerId: player.id, name: player.name, from: owner.id, to: clubId, price: loan.option }, player);
    return player;
  }
  // Fim da temporada: emprestados voltam ao clube de origem.
  function returnLoans(state) {
    const humans = new Set(state.coaches.map(coach => coach.clubId));
    for (const club of Object.values(state.clubs)) {
      for (const player of club.players.filter(entry => entry.loan)) {
        const home = state.clubs[player.loan.from];
        delete player.loan;
        // Sem o clube dono (save antigo ou clube removido do banco), ele vira jogador livre em vez de sumir.
        if (!home) { addFreeAgent(state, club, player); continue; }
        club.players.splice(club.players.indexOf(player), 1);
        club.tactic.starters = club.tactic.starters.filter(id => id !== player.id);
        home.players.push(player);
        // Quem volta de empréstimo é reintegrado: o contrato cobre ao menos a próxima temporada, para o dono não
        // dispensá-lo no mesmo dia (antes ele ia direto para a lista de livres e parecia sumir).
        player.contract = Math.max(player.contract || 1, 2);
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

  return { fireCoach, assertTerms, resultPlayers, formBoost, staffRoles, staffBenefits, staffCost, staffPerRound, hireStaff, fireStaff, medicalReport, trainings, trainingCap, roundDays, dayDate, weekPlan, weekTrained, setTraining, autoTraining, copyTraining, financeProjection, activateReleaseClause, marketWindow, signPrecontract, contractMood, releasePlayer, hireFreeAgent, toggleWatch, exerciseLoanOption, nationalCupName, CONFED, confOf, CONTINENTAL, REGIONAIS, STATE_NAMES, CALLUP, team: teamOf, teamMap, humanTeams, playerClub, isWorldCupYear, nationRatings, nationCandidates, setCallup, toggleCallup,
    autoCallup: (state, code) => setCallup(state, code, autoCallup(state, code)), leaveNation, offerNations, nationOfferWeek, seatsOf, countryRanks, defaultOptions,
    ACADEMY_COST, MONEY, TICKET_MIN, TICKET_MAX, LOAN_MIN, PROSPECT_COST, YOUTH_LIMIT, PENEIRA_PICKS, PENEIRA_TRIALS, LOAN_SHARES, potentialStars, signProspect, setAcademy, releaseYouth, promoteYouth, retireWeek, convinceToStay,
    acceptRetirement, shootoutPreview, boardConfidence, budgetView, askBoardBudget, applyBudgetRules, quickSell, quickSalePrice, quickSaleBuyer, quickSaleCheck, shiftBudget, boardStatus, officeView, answerPress, answerBoard, patienceOf, stanceEffect, pitchInvasion, applyInvasion, addCoach, acceptJob, declineJob, pendingJob, jobsOf, jobDaysLeft, turnKey, turnDone, seasonMoves, loanSuitors, lendPlayer, requestLoan, loanedOut, loanWagesOwed,
    SWAP_LIMIT, swapValue, swapOffer, swapInterest, swapWanted, seasonAwards, attachWorld, worldOn, worldClubs, worldClub, adoptClub, rotateGuests,
    BENCH_SIZE, rosterPosition, invalidateNationalSquads: state => nationCache.delete(state), motor: M, matchEngineRules: M.matchEngineRules, simulateFastModel: M.simulateFastModel, prepareSide, fixtureContext, tacticAffinity, coachKnowledge, tacticShape, engineVersion: FOOTBALL_VERSION, GRID, SHAPES, gridSlots, gridFormation, ensureFormation, formationName, gridOf, saveGrid, moveInGrid, benchList, applyShape, autoGrid, slotFit, saveLineupPreset, loadLineupPreset, deleteLineupPreset, PRESET_LIMIT, YEAR, defaultFormation, previewClub, clubRating, positions, formations, slots, mentalities, playStyles, humanStyles, detailed, coarseOf, attributeKeys, attributeNames, attributes, countries, countryName, hash, random, clamp, fictionalPlayer, defaultCatalog,
    compactResults, roundRobin, sortTable, createCareer, careerSteps, prepareState, beginRound, finishRound, cupStageName, liveView, liveSquad, liveDecide, liveClock, eventClock: (match, tick) => clockOf(tick, match.periodStarts?.[1] || 0, match.periodStarts?.slice(2) || []), ticketPrice, ticketBase, priceEffect, setPieceRoles, setSetPiece, captainBonus, SET_PIECE_KEYS, takerNote, setAwayKit, expectedCrowd, capacityOf, setTicket, worksOptions, expandStadium, MAX_COACHES, maintenanceOf, arenaOf, arenaOptions, arenaRating, arenaPull, arenaIncome, arenaSaving, ARENA_CORE, ARENA_GROUPS, rebuildArchitecture, architectureCost, upgradeArena, restyleArena, renameStadium, ARENA_STYLES, ARENA_UPGRADES, wagesOf, sponsorOffers, chooseSponsor, negotiateSponsor, SPONSOR_SLOTS, slotOffers, chooseSlotSponsor, sponsorsOf, seatManagers, reviewManagers, managerList, hireManager, coachRanking, coachStints, clubRanking, efficiency, coachProfile: id => M.COACH_PROFILES[id] || null, SPONSOR_SCOPES, sponsorDef: (state, id) => (state.sponsorDefs || []).find(def => def.id === id) || null,
    humanPlays, skipQuietWeeks, LOAN_TERMS, askingPrice, moveAppeal, marketOffers, marketListings, listMarketPlayer, unlistMarketPlayer, actMarketOffer, loanLimit, academyCost, tvOffers, tvIncome, chooseTv, baseWage, skillValue, typicalPayroll, takeLoan, repayLoan, loanPayoff, salaryDemand, renewContract, contractEnd, autoRenewOn, setAutoRenew, assistantSubsOn, setAssistantSubs, assistantOff, lineUp, benchOf, available, banFor, cupFixtures, resumeRound, teamSetup, strength, engineProfile, submitTurn, nextSeason, train, playerPrice, transfer };
})();
