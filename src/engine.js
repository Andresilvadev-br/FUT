'use strict';

globalThis.V2 = (() => {
  const YEAR = 2026;
  const positions = ['GOL', 'DEF', 'MEI', 'ATA'];
  const formations = {
    '4-4-2': [1, 4, 4, 2], '4-3-3': [1, 4, 3, 3], '4-2-3-1': [1, 4, 5, 1],
    '3-5-2': [1, 3, 5, 2], '5-3-2': [1, 5, 3, 2]
  };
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

  // Estilo de jogo: [bônus de ataque, bônus de defesa]
  const styles = {
    Equilibrada: [0, 0], Ofensiva: [5, -4], Defensiva: [-4, 5], 'Contra-ataque': [1, 3],
    'Posse de bola': [2, 1], 'Pressão alta': [4, -1], 'Jogo direto': [3, -2]
  };
  const attributeKeys = ['gol', 'def', 'arm', 'fin', 'vel', 'tec', 'pas'];
  const attributeNames = { gol: 'Goleiro', def: 'Desarme', arm: 'Armação', fin: 'Finalização', vel: 'Velocidade', tec: 'Técnica', pas: 'Passe' };
  const profiles = {
    GOL: { gol: 1, def: .1, arm: .1, fin: .08, vel: .42, tec: .42, pas: .4 },
    DEF: { gol: .06, def: 1, arm: .42, fin: .16, vel: .58, tec: .5, pas: .55 },
    MEI: { gol: .06, def: .45, arm: .96, fin: .5, vel: .6, tec: .9, pas: .95 },
    ATA: { gol: .06, def: .16, arm: .45, fin: 1, vel: .86, tec: .84, pas: .6 }
  };
  const keeperTraits = ['Reflexo', 'Colocação', 'Saída do gol', 'Pênaltis'];
  // Atributos derivados de forma determinística do id e da força: não alteram o formato dos saves.
  function attributes(player) {
    const rng = random(player.id + '|atributos');
    const weights = profiles[player.position] || profiles.MEI;
    const values = {};
    for (const key of attributeKeys) {
      const weight = weights[key];
      const spread = weight > .3 ? 18 : 8;
      values[key] = clamp(Math.round(player.skill * weight + rng() * spread - spread / 2), 1, 99);
    }
    const side = ['D', 'D', 'E', 'A'][Math.floor(rng() * 4)];
    let traits;
    if (player.position === 'GOL') {
      const first = Math.floor(rng() * keeperTraits.length);
      traits = [keeperTraits[first], keeperTraits[(first + 1 + Math.floor(rng() * 3)) % keeperTraits.length]];
    } else {
      traits = attributeKeys.filter(key => key !== 'gol').sort((a, b) => values[b] - values[a]).slice(0, 2).map(key => attributeNames[key]);
    }
    return { ...values, side, traits };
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
  function roundRobin(ids, twoRounds = true) {
    if (ids.length < 2) return [];
    const rotating = [...ids];
    if (rotating.length % 2) rotating.push(null);
    const rounds = [];
    for (let week = 0; week < rotating.length - 1; week++) {
      const pairs = [];
      for (let i = 0; i < rotating.length / 2; i++) {
        const a = rotating[i], b = rotating[rotating.length - i - 1];
        if (a && b) pairs.push((i + week) % 2 === 0 ? [a, b] : [b, a]);
      }
      rounds.push(pairs);
      rotating.splice(1, 0, rotating.pop());
    }
    return twoRounds ? [...rounds, ...rounds.map(pairs => pairs.map(([a, b]) => [b, a]))] : rounds;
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
    for (const [code, name, ids] of cupConfig) {
      if (ids.length < 2) continue;
      const rng = random(state.seed + '|' + state.year + '|' + code);
      const teams = ids.map(id => [id, rng()]).sort((a, b) => a[1] - b[1]).map(item => item[0]);
      const rounds = Math.ceil(Math.log2(teams.length));
      const interval = Math.max(2, Math.floor(lastWeek / (rounds + 1)));
      state.cups[code] = { id: code, name, teams, stage: 0, start: 2, interval, champion: null };
      lastWeek = Math.max(lastWeek, 2 + (rounds - 1) * interval);
    }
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
      Object.assign(club, { budget, lastTrainingWeek: 0, tactic: { formation: '4-4-2', mentality: 'Equilibrada', intensity: 'Normal', starters: [] }, finances: [] });
    }
    return arrangeSeason(state);
  }
  function lineUp(club) {
    const target = formations[club.tactic.formation] || formations['4-4-2'];
    const preferred = club.tactic.starters;
    return positions.flatMap((position, index) => club.players.filter(player => player.position === position)
      .sort((a, b) => Number(preferred.includes(b.id)) - Number(preferred.includes(a.id)) ||
        (b.skill * b.fitness - a.skill * a.fitness)).slice(0, target[index]));
  }
  function rating(club) {
    const lineup = lineUp(club);
    const sum = group => {
      const players = lineup.filter(player => group.includes(player.position));
      return players.length ? players.reduce((total, player) => total + player.skill * (0.72 + player.fitness / 355), 0) / players.length : 34;
    };
    const attack = sum(['MEI', 'ATA']);
    const defense = sum(['DEF', 'GOL']);
    const [up, down] = styles[club.tactic.mentality] || styles.Equilibrada;
    return { attack: attack + up, defense: defense + down,
      boost: club.tactic.intensity === 'Alta' ? 3 : club.tactic.intensity === 'Baixa' ? -2 : 0, lineup };
  }
  function poisson(rng, expected) {
    let n = -1, product = 1;
    const limit = Math.exp(-expected);
    do { product *= rng(); n++; } while (product > limit && n < 10);
    return n;
  }
  function cash(club, week, label, amount) {
    club.budget += amount;
    club.finances.unshift({ week, label, amount });
    club.finances = club.finances.slice(0, 24);
  }
  function simulateMatch(state, fixture, refs) {
    const home = state.clubs[fixture.home], away = state.clubs[fixture.away];
    const h = refs.get(home.id) || rating(home), a = refs.get(away.id) || rating(away);
    const rng = random(state.seed + '|' + state.year + '|' + fixture.id);
    const expected = (side, other, local) => clamp((local ? 1.48 : 1.10) * Math.exp((side.attack + side.boost - other.defense) / 32), 0.35, 3.8);
    const hg = poisson(rng, expected(h, a, true)), ag = poisson(rng, expected(a, h, false));
    const events = [];
    for (const [club, data, goals] of [[home, h, hg], [away, a, ag]]) {
      const pool = data.lineup.filter(player => player.position === 'ATA' || player.position === 'MEI');
      for (let i = 0; i < goals; i++) {
        const scorer = (pool.length ? pool : data.lineup)[Math.floor(rng() * (pool.length || data.lineup.length))];
        if (scorer) scorer.goals++;
        events.push({ minute: 1 + Math.floor(rng() * 90), team: club.id, name: scorer?.name || 'Gol contra' });
      }
      for (const player of data.lineup) {
        player.fitness = Math.max(48, player.fitness - (club.tactic.intensity === 'Alta' ? 12 : club.tactic.intensity === 'Baixa' ? 5 : 8));
      }
    }
    const knockout = Boolean(fixture.cup);
    const penaltyWinner = knockout && hg === ag ? (rng() < 0.5 ? home.id : away.id) : null;
    return { ...fixture, hg, ag, events: events.sort((left, right) => left.minute - right.minute),
      winner: penaltyWinner || (hg > ag ? home.id : hg < ag ? away.id : null), penaltyWinner };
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
  function simulateWeek(state) {
    for (const club of Object.values(state.clubs)) {
      for (const player of club.players) player.fitness = Math.min(100, player.fitness + 7);
    }
    const refs = new Map(Object.values(state.clubs).map(club => [club.id, rating(club)]));
    const fixtures = state.fixtures.filter(fixture => fixture.week === state.week);
    const results = fixtures.map(fixture => {
      const result = simulateMatch(state, fixture, refs);
      updateTable(state, result);
      return result;
    });
    for (const cup of Object.values(state.cups)) {
      if (cup.champion || cup.start + cup.stage * cup.interval !== state.week) continue;
      const bracketSize = 2 ** Math.ceil(Math.log2(cup.teams.length));
      const byes = bracketSize - cup.teams.length;
      const next = cup.teams.slice(0, byes);
      for (let i = byes; i < cup.teams.length; i += 2) {
        const [home, away] = [cup.teams[i], cup.teams[i + 1]];
        const result = simulateMatch(state, { id: cup.id + '-cup-' + cup.stage + '-' + home,
          home, away, week: state.week, comp: cup.id, cup: true }, refs);
        results.push(result);
        next.push(result.winner);
      }
      cup.stage++;
      cup.teams = next;
      if (next.length === 1) {
        cup.champion = next[0];
        cash(state.clubs[cup.champion], state.week, 'Prêmio · ' + cup.name, 750000);
      }
    }
    for (const result of results) {
      const club = state.clubs[result.home];
      cash(club, state.week, 'Bilheteria', Math.round(25000 + club.strength * 1400 + result.hg * 8500));
    }
    for (const club of Object.values(state.clubs)) {
      const wages = club.players.reduce((sum, player) => sum + player.salary, 0);
      cash(club, state.week, 'Folha e patrocínio', Math.round(club.strength * 1550) - wages);
    }
    state.results.push(...results);
    const human = new Set(state.coaches.map(coach => coach.clubId));
    state.latest = { week: state.week, matches: results.filter(result => human.has(result.home) || human.has(result.away)), total: results.length };
    state.news.unshift({ week: state.week, text: results.length + ' partidas disputadas.' });
    state.news = state.news.slice(0, 12);
    state.ready = [];
    state.activeCoach = 0;
    if (state.week === state.lastWeek) state.complete = true;
    else state.week++;
    return state.latest;
  }
  function submitTurn(state) {
    if (state.complete) throw Error('A temporada já terminou.');
    const coach = state.coaches[state.activeCoach];
    if (!coach || state.ready.includes(coach.clubId)) throw Error('Este treinador já apresentou o time.');
    state.ready.push(coach.clubId);
    if (state.ready.length === state.coaches.length) return simulateWeek(state);
    state.activeCoach++;
    return null;
  }
  function nextSeason(state) {
    if (!state.complete) throw Error('Conclua a temporada para avançar.');
    const rankings = Object.values(state.leagues).map(league => ({ league, rows: sortTable(league.table, state.clubs) }));
    const champions = rankings.map(({ league, rows }) => ({ competition: state.definitions[league.country].name + ' · ' + league.name,
      club: state.clubs[rows[0].id].name }));
    for (const cup of Object.values(state.cups)) {
      if (cup.champion) champions.push({ competition: cup.name, club: state.clubs[cup.champion].name });
    }
    state.history.unshift({ year: state.year, champions });
    state.qualifiers = rankings.filter(({ league }) => league.division === 1).flatMap(({ rows }) => rows.slice(0, 2).map(row => row.id));
    const moves = [];
    for (const { league, rows } of rankings) {
      const below = rankings.find(entry => entry.league.country === league.country && entry.league.division === league.division + 1);
      if (!below) continue;
      const count = Math.min(Math.max(0, league.relegated), Math.floor(rows.length / 2), Math.floor(below.rows.length / 2));
      if (!count) continue;
      rows.slice(-count).forEach(row => moves.push([row.id, below.league.division]));
      below.rows.slice(0, count).forEach(row => moves.push([row.id, league.division]));
    }
    moves.forEach(([id, division]) => { state.clubs[id].division = division; });
    for (const club of Object.values(state.clubs)) {
      club.lastTrainingWeek = 0;
      for (const player of club.players) {
        player.age++;
        player.skill = clamp(player.skill + (player.age < 25 ? 1 : player.age > 32 ? -1 : 0), 32, 96);
        player.fitness = 100;
        player.goals = 0;
      }
      cash(club, state.lastWeek, 'Cota da nova temporada', club.division === 1 ? 1200000 : 700000);
    }
    state.year++;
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
  function transfer(state, from, to, playerId, selling = false, agreed = null) {
    if (state.complete) throw Error('A janela reabre na próxima temporada.');
    const origin = state.clubs[from], destination = state.clubs[to];
    if (!origin || !destination || from === to) throw Error('Clubes da transferência inválidos.');
    const index = origin.players.findIndex(player => player.id === playerId);
    if (index < 0) throw Error('O jogador já saiu desse clube.');
    const player = origin.players[index];
    if (origin.players.length <= 15 || origin.players.filter(entry => entry.position === player.position).length <= (player.position === 'GOL' ? 1 : 3)) {
      throw Error('O clube de origem precisa manter cobertura no elenco.');
    }
    if (destination.players.length >= 35) throw Error('O clube de destino atingiu o limite do elenco.');
    const price = Number.isFinite(agreed) && agreed > 0 ? Math.round(agreed) : selling ? Math.round(playerPrice(player) * 0.8) : playerPrice(player);
    if (destination.budget < price) throw Error('O clube de destino tem saldo insuficiente.');
    origin.players.splice(index, 1);
    origin.tactic.starters = origin.tactic.starters.filter(id => id !== player.id);
    destination.players.push(player);
    cash(origin, state.week, 'Venda · ' + player.name, price);
    cash(destination, state.week, 'Contratação · ' + player.name, -price);
    state.marketLedger.unshift({ week: state.week, name: player.name, from, to, price });
    state.marketLedger = state.marketLedger.slice(0, 60);
    return { player, price, origin, destination };
  }

  return { YEAR, positions, formations, styles: Object.keys(styles), attributeKeys, attributeNames, attributes, countries, countryName, hash, random, clamp, fictionalPlayer, defaultCatalog,
    roundRobin, sortTable, createCareer, lineUp, submitTurn, nextSeason, train, playerPrice, transfer };
})();
