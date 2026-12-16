'use strict';

globalThis.V2Packs = (() => {
  const textDecoder = new TextDecoder('utf-8', { fatal: true });
  const MAX_COMPRESSED = 88 * 1024 * 1024;
  const MAX_EXPANDED = 132 * 1024 * 1024;
  const MAX_ENTRY = 2 * 1024 * 1024;
  const OFFICIAL = 'https://raw.githubusercontent.com/Brasfoot-Next/database/pack/';
  const safeKey = /^[a-z0-9][a-z0-9_-]{0,77}$/;
  const packPaths = /^(manifest\.toml|clubs\/[a-z0-9-]+\/[a-z0-9_-]+\/(?:club\.toml|squad\.csv|youth\.csv|crest\.png|kit[23]?\.png)|leagues\/[a-z0-9-]+\.toml|state-leagues\/[a-z]{2}\.toml|national-teams\/[a-z0-9]{3}\/crest\.png|sponsors\/[a-z0-9_-]+\/(?:sponsor\.toml|logo\.png))$/;
  const roots = ['clubs', 'leagues', 'state-leagues', 'national-teams', 'sponsors'];
  const pngSignature = [137, 80, 78, 71, 13, 10, 26, 10];

  function contentPath(name) {
    const parts = name.replaceAll('\\', '/').split('/');
    if (parts.some(part => part === '..' || part === '.') || !parts[0] || parts.length > 5) return '';
    if (parts.length > 1 && !roots.includes(parts[0])) parts.shift();
    const path = parts.join('/');
    return packPaths.test(path) ? path : '';
  }
  async function inflate(bytes, expected) {
    if (!globalThis.DecompressionStream) throw Error('Use uma versão atual do Edge, Chrome ou Firefox para importar ZIP.');
    const reader = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
    let used = 0;
    const output = new Uint8Array(expected);
    try {
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        if (used + value.length > expected) throw Error('O tamanho de um arquivo compactado diverge do índice ZIP.');
        output.set(value, used);
        used += value.length;
      }
    } finally { await reader.cancel().catch(() => {}); }
    if (used !== expected) throw Error('Arquivo compactado incompleto.');
    return output;
  }
  function crc32(bytes) {
    let crc = -1;
    for (const byte of bytes) {
      crc ^= byte;
      for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
    }
    return (crc ^ -1) >>> 0;
  }
  async function readZip(arrayBuffer, files, limits) {
    const view = new DataView(arrayBuffer);
    const bytes = new Uint8Array(arrayBuffer);
    limits.compressed += bytes.length;
    if (limits.compressed > MAX_COMPRESSED) throw Error('O pacote excede 88 MB compactados.');
    if (view.byteLength < 22) throw Error('O arquivo não é um ZIP válido.');
    let end = view.byteLength - 22;
    while (end >= Math.max(0, view.byteLength - 65557) && view.getUint32(end, true) !== 0x06054b50) end--;
    if (end < Math.max(0, view.byteLength - 65557) || end + 22 + view.getUint16(end + 20, true) !== view.byteLength) {
      throw Error('O índice do ZIP não foi encontrado.');
    }
    const count = view.getUint16(end + 10, true);
    let cursor = view.getUint32(end + 16, true);
    const centralEnd = cursor + view.getUint32(end + 12, true);
    limits.entries = (limits.entries || 0) + count;
    if (limits.entries > 24000 || centralEnd !== end || view.getUint16(end + 4, true) ||
        view.getUint16(end + 6, true) || view.getUint16(end + 8, true) !== count) throw Error('Estrutura ZIP incompatível.');
    for (let i = 0; i < count; i++) {
      if (cursor + 46 > centralEnd || view.getUint32(cursor, true) !== 0x02014b50) throw Error('Índice ZIP inválido.');
      const flag = view.getUint16(cursor + 8, true), method = view.getUint16(cursor + 10, true);
      const checksum = view.getUint32(cursor + 16, true), packed = view.getUint32(cursor + 20, true);
      const length = view.getUint32(cursor + 24, true), nameLength = view.getUint16(cursor + 28, true);
      const local = view.getUint32(cursor + 42, true);
      const next = cursor + 46 + nameLength + view.getUint16(cursor + 30, true) + view.getUint16(cursor + 32, true);
      if (next > centralEnd || view.getUint16(cursor + 34, true)) throw Error('Entrada ZIP incompleta.');
      const name = textDecoder.decode(bytes.subarray(cursor + 46, cursor + 46 + nameLength));
      const path = contentPath(name);
      cursor = next;
      if (!path) continue;
      limits.expanded += length;
      if (length > MAX_ENTRY || limits.expanded > MAX_EXPANDED) throw Error('O conteúdo descompactado excede o limite do importador.');
      const centralStart = view.getUint32(end + 16, true);
      if (flag & 1 || ![0, 8].includes(method) || local + 30 > centralStart ||
          view.getUint32(local, true) !== 0x04034b50 || view.getUint16(local + 6, true) !== flag ||
          view.getUint16(local + 8, true) !== method) throw Error('Método ZIP incompatível.');
      const nameEnd = local + 30 + view.getUint16(local + 26, true);
      const start = nameEnd + view.getUint16(local + 28, true);
      if (start + packed > centralStart || (method === 0 && packed !== length) ||
          textDecoder.decode(bytes.subarray(local + 30, nameEnd)) !== name) throw Error('Arquivo compactado truncado ou inconsistente.');
      const compressed = bytes.subarray(start, start + packed);
      const data = method === 0 ? compressed.slice() : await inflate(compressed, length);
      if (crc32(data) !== checksum) throw Error('O ZIP está corrompido em ' + path + '.');
      const previous = files.get(path);
      if (previous && (previous.length !== data.length || previous.some((byte, index) => byte !== data[index]))) {
        throw Error('O pacote contém arquivos divergentes para ' + path + '.');
      }
      files.set(path, data);
    }
    if (cursor !== centralEnd) throw Error('O índice ZIP contém entradas não declaradas.');
  }
  function uncomment(line) {
    let quote = '', escaped = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (escaped) escaped = false;
      else if (quote === '"' && ch === '\\') escaped = true;
      else if (quote && ch === quote) quote = '';
      else if (!quote && (ch === '"' || ch === "'")) quote = ch;
      else if (!quote && ch === '#') return line.slice(0, i);
    }
    return line;
  }
  function parseValue(value) {
    const normalized = value.trim();
    if (normalized.startsWith('"') || normalized.startsWith('[')) {
      try { return JSON.parse(normalized); } catch { return normalized; }
    }
    if (normalized.startsWith("'") && normalized.endsWith("'")) return normalized.slice(1, -1);
    if (normalized === 'true' || normalized === 'false') return normalized === 'true';
    if (/^-?[0-9][0-9_]*$/.test(normalized)) return Number(normalized.replaceAll('_', ''));
    return normalized;
  }
  function parseToml(content) {
    const result = Object.create(null);
    let current = result;
    for (const rawLine of String(content).split(/\r?\n/)) {
      const line = uncomment(rawLine).trim();
      const arraySection = line.match(/^\[\[([a-z_]+)\]\]$/i);
      const section = line.match(/^\[([a-z_]+)\]$/i);
      const pair = line.match(/^([a-z0-9_-]+)\s*=\s*(.*)$/i);
      if (arraySection) {
        const name = arraySection[1];
        if (!Array.isArray(result[name])) result[name] = [];
        current = Object.create(null);
        result[name].push(current);
      } else if (section) {
        const name = section[1];
        result[name] = Object.create(null);
        current = result[name];
      } else if (pair) current[pair[1]] = parseValue(pair[2]);
    }
    return result;
  }
  function csvRows(content) {
    const rows = [];
    let row = [], value = '', quoted = false;
    const input = content.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
    for (let index = 0; index < input.length; index++) {
      const ch = input[index];
      if (quoted) {
        if (ch === '"' && input[index + 1] === '"') { value += '"'; index++; }
        else if (ch === '"') quoted = false;
        else value += ch;
      } else if (ch === '"' && !value) quoted = true;
      else if (ch === ',' || ch === '\n') {
        row.push(value);
        value = '';
        if (ch === '\n') { rows.push(row); row = []; }
      } else value += ch;
    }
    if (quoted) throw Error('O CSV do elenco tem um campo entre aspas sem fechamento.');
    if (row.length || value) rows.push([...row, value]);
    const headers = rows.shift() || [];
    if (new Set(headers).size !== headers.length) throw Error('O CSV do elenco tem colunas duplicadas.');
    return rows.filter(entry => entry.some(Boolean)).map(entry => Object.fromEntries(headers.map((key, index) => [key, entry[index] || ''])));
  }
  function png(bytes) {
    if (!bytes || bytes.length < 33 || !pngSignature.every((byte, index) => bytes[index] === byte)) return '';
    const header = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    if (header.getUint32(8) !== 13 || header.getUint32(12) !== 0x49484452 ||
        !header.getUint32(16) || !header.getUint32(20) || header.getUint32(16) > 2048 || header.getUint32(20) > 2048) return '';
    let binary = '';
    for (let i = 0; i < bytes.length; i += 8192) binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
    return 'data:image/png;base64,' + btoa(binary);
  }
  function text(files, path) { return files.has(path) ? textDecoder.decode(files.get(path)) : ''; }
  function safeString(value, fallback = '') { return typeof value === 'string' && value.trim() ? value.trim().slice(0, 110) : fallback; }
  function numeric(value, fallback) { return Number.isFinite(value) ? value : fallback; }
  // Características do banco (inglês) → siglas do jogo; as que o Brasfoot não usa são descartadas.
  const TRAIT_CODES = {
    reflexes: 'REF', positioning: 'COL', 'penalty-saving': 'PEN', marking: 'MAR', tackling: 'DES', heading: 'CAB',
    pace: 'VEL', stamina: 'RES', passing: 'PAS', playmaking: 'ARM', dribbling: 'DRI', finishing: 'FIN'
  };
  // Força do clube pelo nível do banco (1 a 25), na escala de overall do Brasfoot: o topo da Europa perto de 88,
  // clubes de nível intermediário na casa dos 70 e as divisões de baixo entre 40 e 55.
  const LEVEL_CURVE = [[1, 38], [10, 54], [14, 62], [19, 71], [21, 76], [24, 85], [25, 88]];
  // Ligas fora da Europa ficam um degrau abaixo da Europa do mesmo nível (Flamengo perto de Valencia e Athletic, não de Chelsea).
  const LEVEL_OFFSET = { CONMEBOL: -2, CONCACAF: -2, CAF: -2, AFC: -2, OFC: -2 };
  function levelStrength(level) {
    for (let i = 1; i < LEVEL_CURVE.length; i++) {
      const [x1, y1] = LEVEL_CURVE[i], [x0, y0] = LEVEL_CURVE[i - 1];
      if (level <= x1) return y0 + (y1 - y0) * (Math.max(level, x0) - x0) / (x1 - x0);
    }
    return LEVEL_CURVE.at(-1)[1];
  }
  // 4: posições de fonte (Wikidata, posicoes-fonte.js) e meia ofensivo/ponta de volta à regra automática.
  const FORMAT_POSITIONS = 4;
  const NEXT_SECTOR = { GK: 'GOL', FB: 'DEF', CB: 'DEF', MF: 'MEI', FW: 'ATA' };
  if (typeof require === 'function') {
    for (const file of ['./posicoes-reais.js', './posicoes-fonte.js']) { try { require(file); } catch { /* sem a tabela */ } }
  }
  function positionCodes(value) {
    return String(value).toUpperCase().split('/').map(code => code.trim()).filter(code => Object.hasOwn(V2.coarseOf, code));
  }
  // Tabela conferida à mão "Nome=POS/SEC; ..." por clube → Map(nome → [pos, ...secundárias]), lida uma vez por clube.
  const realCache = new Map();
  function realPosition(clubId, name) {
    const table = globalThis.BRASFC_REAL_POSITIONS;
    if (!table || !Object.hasOwn(table, clubId)) return null;
    let map = realCache.get(clubId);
    if (!map) {
      map = new Map();
      for (const entry of String(table[clubId]).split(';')) {
        const at = entry.lastIndexOf('=');
        if (at < 1) continue;
        const codes = positionCodes(entry.slice(at + 1));
        if (codes.length) map.set(entry.slice(0, at).trim().toLowerCase(), codes);
      }
      realCache.set(clubId, map);
    }
    return map.get(String(name || '').trim().toLowerCase()) || null;
  }
  // Posições de fonte pública para o banco inteiro: "Nome|PAÍS|ano de nascimento=POS/SEC" (vale em qualquer clube,
  // então acompanha transferências). O ano sai da idade do banco no ano da edição (V2.YEAR); com banco novo, gere a tabela de novo.
  let sourceMap = null, sourceTable = null;
  function sourcePosition(row) {
    const table = globalThis.BRASFC_SOURCE_POSITIONS;
    if (!table) return null;
    if (sourceTable !== table) {
      sourceTable = table;
      sourceMap = new Map();
      for (const entry of String(table).split(';')) {
        const at = entry.lastIndexOf('=');
        if (at > 0) sourceMap.set(entry.slice(0, at).toLowerCase(), entry.slice(at + 1));
      }
    }
    const age = Number(row.age);
    if (!Number.isFinite(age) || !row.name) return null;
    // Ano exato: com tolerância, apelidos comuns (Marcinho, Vitinho) achavam o homônimo de outra idade.
    const found = sourceMap.get(String(row.name).trim().toLowerCase() + '|' + String(row.country || '').trim().toLowerCase() + '|' + (V2.YEAR - age));
    return found ? positionCodes(found) : null;
  }
  function detailOf(codes, row) {
    const [pos, ...secondary] = codes;
    const foot = row.side?.trim().toUpperCase();
    const side = /^(LE|PE)$/.test(pos) ? 'E' : /^(LD|PD)$/.test(pos) ? 'D' : foot === 'L' ? 'E' : foot === 'R' ? 'D' : undefined;
    return { position: V2.coarseOf[pos], pos, preferredSide: side,
      secondary: [...new Set(secondary.filter(code => code !== pos && (code === 'GOL') === (pos === 'GOL')))].slice(0, 3) };
  }
  const GK_TRAITS = ['reflexes', 'penalty-saving', 'rushing-out'];
  // Duplas de características em que volante ou meia ofensivo aparecem acima da média nas fichas conferidas.
  const MF_VOL = new Set(['marking+tackling', 'marking+stamina', 'stamina+tackling', 'passing+tackling', 'finishing+tackling']);
  const MF_MEI = new Set(['dribbling+stamina', 'dribbling+playmaking', 'dribbling+pace', 'dribbling+passing', 'dribbling+finishing', 'passing+playmaking', 'playmaking+stamina']);
  // Regra para quem não está em nenhuma tabela (base, ligas pequenas). O banco só traz o grupo (GK, CB, FB, MF, FW),
  // o pé (side) e duas características; o papel dentro do grupo sai do perfil das características.
  function inferredPosition(row, id) {
    let code = row.position.trim().toUpperCase();
    // Goleiro cadastrado como jogador de linha: as duas características são de goleiro (reflexo, pênalti, saída, colocação).
    const keeper = [row.trait1, row.trait2];
    if (code !== 'GK' && keeper.some(trait => GK_TRAITS.includes(trait)) && keeper.every(trait => GK_TRAITS.includes(trait) || trait === 'positioning')) code = 'GK';
    const foot = row.side?.trim().toUpperCase();
    const preferredSide = foot === 'L' ? 'E' : foot === 'R' ? 'D' : undefined;
    const traits = [row.trait1, row.trait2];
    const has = trait => traits.includes(trait);
    const count = list => list.filter(has).length;
    let pos = Object.hasOwn(V2.coarseOf, code) ? code : { GK: 'GOL', CB: 'ZAG', MF: 'MC', FW: 'ATA' }[code] || 'MC';
    let inferred = [];
    // Ajustada pelos ~7,8 mil atletas do banco com posição conferida nas fichas da Wikipédia: as características só puxam
    // o papel quando a tendência aparece nesses dados; sem tendência, fica o papel mais comum do setor.
    if (code === 'FB') {
      pos = foot === 'L' || (!preferredSide && V2.hash(id) % 2 === 0) ? 'LE' : 'LD';
      const other = pos === 'LE' ? 'LD' : 'LE';
      // Lateral de marcação também joga de zagueiro (quase metade aparece assim nas fichas).
      inferred = has('marking') || has('tackling') || has('heading') ? ['ZAG', other] : !preferredSide || has('crossing') ? [other] : [];
    } else if (code === 'MF') {
      const pair = [...traits].sort().join('+');
      if (MF_VOL.has(pair)) { pos = 'VOL'; inferred = ['MC']; }
      else if (MF_MEI.has(pair)) { pos = 'MEI'; inferred = pair === 'dribbling+pace' ? ['MC', foot === 'L' ? 'PE' : 'PD'] : ['MC']; }
      else { pos = 'MC'; inferred = has('marking') || has('tackling') || has('heading') || pair === 'passing+stamina' || pair === 'pace+passing' ? ['VOL', 'MEI'] : ['MEI', 'VOL']; }
    } else if (code === 'FW') {
      // Drible com velocidade é o perfil de ponta; o lado segue o pé e o outro lado fica de secundária (muito ponta joga invertido).
      if (has('dribbling') && has('pace')) { pos = foot === 'L' ? 'PE' : 'PD'; inferred = [pos === 'PE' ? 'PD' : 'PE', 'ATA']; }
      else inferred = has('dribbling') || has('pace') || has('crossing') ? [foot === 'L' ? 'PE' : 'PD'] : [];
    }
    const secondary = !String(row.secondary || '').trim() ? inferred : row.secondary.toUpperCase().split(/[|,;/]/).map(value => value.trim());
    return { position: Object.hasOwn(NEXT_SECTOR, code) ? NEXT_SECTOR[code] : V2.coarseOf[pos], pos, preferredSide,
      secondary: [...new Set(secondary.filter(value => Object.hasOwn(V2.coarseOf, value) && value !== pos && (value === 'GOL') === (pos === 'GOL')))].slice(0, 3) };
  }
  // Ordem: tabela conferida do clube, fonte pública (Wikidata) e por fim a regra automática.
  function playerPosition(row, id) {
    const real = realPosition(String(id).split(':')[0], row.name);
    if (real) return detailOf(real, row);
    const source = !String(row.secondary || '').trim() && sourcePosition(row);
    if (source?.length) return detailOf(source, row);
    return inferredPosition(row, id);
  }

  function createPlayer(player, id, strength, index) {
    const detail = playerPosition({ ...player, position: player.position || '' }, id + ':j' + index);
    const result = V2.fictionalPlayer(id, index, strength, detail.position);
    Object.assign(result, detail);
    result.name = safeString(player.name, result.name);
    result.age = V2.clamp(Number(player.age) || result.age, 16, 48);
    result.potential = V2.clamp(Number(player.potential) || 0, 0, 10);
    // Titular acima do nível do clube, reserva abaixo; craque e estrela mundial se destacam.
    const starter = player.starter === 'true';
    const bonus = player.world_class === 'true' ? 8 : player.star === 'true' ? 4 : 0;
    const youth = !starter && result.age <= 20 ? -3 : 0;
    const rng = V2.random(id + '|overall|' + index);
    const traits = [player.trait1, player.trait2].map(name => TRAIT_CODES[name]).filter(Boolean);
    if (traits.length) result.traits = traits;
    result.skill = V2.clamp(Math.round(strength + (starter ? 2 : -5) + bonus + youth + rng() * 6 - 3), 30, 95);
    result.salary = Math.round(V2.baseWage(result.skill) / 100) * 100;
    if (/^[A-Z]{3}$/.test(player.country)) result.nat = player.country;
    return result;
  }
  // Treinador do clube no banco ([coach] name/country). Sem nome, o jogo cria um fictício.
  function coachOf(config) {
    const name = safeString(config?.coach?.name, '');
    if (!name) return null;
    return { name, nat: /^[A-Z]{3}$/.test(config.coach.country) ? config.coach.country : '' };
  }
  function catalogFromFiles(input, previous, preferredManifest) {
    const files = Object.fromEntries(input);
    let manifest = preferredManifest || parseToml(text(input, 'manifest.toml'));
    if (!manifest || Number(manifest.format) !== 1 || !['base', 'patch'].includes(manifest.kind)) throw Error('O pacote não tem um manifest.toml compatível com o formato 1.');
    let sources = files;
    if (manifest.kind === 'patch') {
      if (!previous?.files) throw Error('Importe primeiro a base correspondente a este patch.');
      const baseId = previous.manifest.base || previous.manifest.id;
      if (manifest.base && manifest.base !== baseId) throw Error('O patch foi criado para outra base.');
      sources = { ...previous.files, ...files };
      const removals = manifest.remove || {};
      for (const id of Array.isArray(removals.clubs) ? removals.clubs : []) {
        for (const path of Object.keys(sources).filter(key => key.startsWith('clubs/' + id + '/'))) delete sources[path];
      }
      for (const id of Array.isArray(removals.leagues) ? removals.leagues : []) delete sources['leagues/' + String(id).toLowerCase() + '.toml'];
      for (const id of Array.isArray(removals.state_leagues) ? removals.state_leagues : []) delete sources['state-leagues/' + String(id).toLowerCase() + '.toml'];
    }
    const merged = new Map(Object.entries(sources));
    const official = manifest.id === 'brasfoot-next/database' || manifest.base === 'brasfoot-next/database';
    const catalog = { name: safeString(manifest.name, 'Pacote importado'), version: safeString(manifest.version, 'local'),
      source: safeString(manifest.id, 'Pacote local'), clubs: {}, leagues: {}, reserves: {}, states: {}, nations: {} };
    const byCountry = {};
    const definitions = {};
    let skippedPlayers = 0, skippedSponsors = 0;
    const sourceLevels = new Map();
    for (const path of merged.keys()) {
      const leagueMatch = path.match(/^leagues\/([a-z0-9-]+)\.toml$/);
      if (leagueMatch) {
        definitions[leagueMatch[1].toUpperCase()] = parseToml(text(merged, path));
        continue;
      }
      // Estaduais: formato da 1ª divisão de cada estado (as outras divisões não têm clubes no jogo).
      const stateMatch = path.match(/^state-leagues\/([a-z]{2})\.toml$/);
      if (stateMatch) {
        const first = (parseToml(text(merged, path)).divisions || []).find(item => Number(item.division) === 1);
        if (first) catalog.states[stateMatch[1].toUpperCase()] = { format: safeString(first.format, ''), relegated: numeric(first.relegated, 2),
          finals: Array.isArray(first.two_legged_finals) ? first.two_legged_finals.slice(0, 3).map(Boolean) : [false, false, true] };
        continue;
      }
      // Patrocinadores de pacote: só entram com licença de uso declarada (campo license); o logo fica guardado no banco local.
      const sponsorMatch = path.match(/^sponsors\/([a-z0-9_-]+)\/sponsor\.toml$/);
      if (sponsorMatch) {
        const def = parseToml(text(merged, path));
        const license = safeString(def.license, '');
        const scope = ['internacional', 'nacional', 'regional'].includes(def.scope) ? def.scope : '';
        const name = safeString(def.name, '');
        if (!license || !scope || !name) { skippedSponsors++; continue; }
        const logo = png(merged.get('sponsors/' + sponsorMatch[1] + '/logo.png'));
        (catalog.sponsors ||= []).push({ id: sponsorMatch[1], name, scope, license, ...(safeString(def.license_url, '') ? { licenseUrl: safeString(def.license_url, '') } : {}),
          countries: Array.isArray(def.countries) ? def.countries.filter(code => /^[A-Z]{3}$/.test(code)) : [],
          states: Array.isArray(def.states) ? def.states.filter(code => /^[A-Z]{2}$/.test(code)) : [],
          minStrength: numeric(def.min_strength, 0), ...(logo ? { logo } : {}) });
        continue;
      }
      const nationMatch = path.match(/^national-teams\/([a-z0-9]{3})\/crest\.png$/);
      if (nationMatch) {
        const image = png(merged.get(path));
        if (image) catalog.nations[nationMatch[1].toUpperCase()] = { crest: image };
        continue;
      }
      const match = path.match(/^clubs\/([a-z0-9-]+)\/([a-z0-9_-]+)\/club\.toml$/);
      if (!match || !safeKey.test(match[2])) continue;
      const [, countryKey, slug] = match;
      const code = countryKey.toUpperCase();
      const folder = 'clubs/' + countryKey + '/' + slug + '/';
      const config = parseToml(text(merged, path));
      const level = V2.clamp(numeric(config.level, 10), 1, 25);
      const strength = Math.round(levelStrength(V2.clamp(level + (LEVEL_OFFSET[V2.confOf(code)] || 0), 1, 25)));
      const id = countryKey + '/' + slug;
      const sourcePlayers = csvRows(text(merged, folder + 'squad.csv')).slice(0, 90);
      // Juniores do banco: os mesmos dados do elenco (nome, idade, posição, país, potencial, características).
      // Quem também aparece no squad.csv fica só no elenco profissional; linhas repetidas entram uma vez.
      const pros = new Set(sourcePlayers.map(row => safeString(row.name, '').toLowerCase()).filter(Boolean));
      const seen = new Set();
      const youth = csvRows(text(merged, folder + 'youth.csv')).slice(0, 90).map((row, i) => {
        const player = createPlayer(row, id + ':academy', strength - 8, i);
        const ceiling = V2.clamp(55 + player.potential * 4, player.skill, 96);
        return { ...player, youth: true, salary: 0, start: player.skill, ceiling, scouted: ceiling };
      }).filter(player => {
        const key = player.name.toLowerCase() + '|' + player.age + '|' + (player.nat || '') + '|' + player.pos;
        if (pros.has(player.name.toLowerCase()) || seen.has(key)) return false;
        seen.add(key);
        return true;
      });
      const players = sourcePlayers.map((player, index) => createPlayer(player, id, strength, index));
      const needed = [2, 5, 5, 3];
      for (let index = 0; index < needed.length; index++) {
        const pos = V2.positions[index];
        const count = players.filter(player => player.position === pos).length;
        for (let i = count; i < needed[index]; i++) {
          const player = V2.fictionalPlayer(id, players.length, strength - 8, pos);
          player.pos = V2.rosterPosition(players, pos);
          players.push(player);
          skippedPlayers++;
        }
      }
      const color = Array.isArray(config.colors) && /^#[0-9a-f]{6}$/i.test(config.colors[0]) ? config.colors[0] : '#1c7f6c';
      const capacity = numeric(config.stadium?.capacity, 0);
      sourceLevels.set(id, level);
      const coach = coachOf(config);
      const club = { id, country: code, division: 1, name: safeString(config.name, slug), city: safeString(config.city, ''), ...(coach ? { coach } : {}),
        stadium: safeString(config.stadium?.name, ''), state: /^[A-Z]{2}$/.test(config.state) ? config.state : '', strength, color, players,
        ...(youth.length ? { youth } : {}),
        ...(Number.isInteger(capacity) && capacity >= 1000 && capacity <= 120000 ? { capacity } : {}),
        colors: Array.isArray(config.colors) ? config.colors.filter(c=>/^#[0-9a-f]{6}$/i.test(c)).slice(0,3) : [color],
        crest: png(merged.get(folder + 'crest.png')), kit: png(merged.get(folder + 'kit.png')),
        kit2: png(merged.get(folder + 'kit2.png')), kit3: png(merged.get(folder + 'kit3.png')) };
      (byCountry[code] ||= []).push(club);
    }
    let simplified = 0;
    for (const [country, clubs] of Object.entries(byCountry)) {
      const setup = definitions[country];
      const minimum = official && !setup ? 10 : 2;
      if (clubs.length < minimum) {
        for (const club of clubs) catalog.reserves[club.id] = club;
        continue;
      }
      const ranking = clubs.sort((a, b) => sourceLevels.get(b.id) - sourceLevels.get(a.id) || a.id.localeCompare(b.id));
      const divisions = [];
      const options = Array.isArray(setup?.divisions) && setup.divisions.length ?
        [...setup.divisions].sort((a, b) => numeric(a.division, 0) - numeric(b.division, 0)) : [{ teams: clubs.length }];
      let remaining = ranking.length;
      let offset = 0;
      for (const option of options) {
        if (remaining < 2) break;
        const number = divisions.length + 1;
        if (option.division !== undefined && option.division !== number) {
          throw Error('Numeração de divisões inválida para ' + country + '.');
        }
        const count = V2.clamp(Math.floor(numeric(option.teams, remaining)), 2, remaining);
        if (count !== option.teams) simplified++;
        // Regulamento completo da divisão: grupos, mata-mata, acesso e rebaixamento por playoff.
        const legs = (value, size) => Array.from({ length: size }, (_, i) => Array.isArray(value) ? value[i] === true : true);
        const relegated = V2.clamp(numeric(option.relegated, 2), 0, Math.floor(count / 2));
        divisions.push({ number, name: safeString(option.division_name, number + 'ª Divisão'), size: count,
          twoRounds: option.two_rounds !== false, relegated,
          relegatedDirect: V2.clamp(numeric(option.relegated_directly, relegated), 0, relegated),
          roundCount: V2.clamp(numeric(option.round_count, 0), 0, 4),
          groups: V2.clamp(numeric(option.groups, 0), 0, 8),
          knockout: V2.clamp(numeric(option.knockout_teams, 0), 0, 32),
          knockoutLegs: legs(option.two_legged_knockout, 7),
          gamesWithinGroup: option.games_within_group !== false,
          rulesEdition: 'next-standings-v1',
          ...(Array.isArray(option.two_legged_relegation_playoff) ? { relegationLegs: option.two_legged_relegation_playoff[0] ? 2 : 1 } : {}),
          overall: option.qualify_by_overall_table === true,
          promotion: V2.clamp(numeric(option.promotion_places, 0), 0, 4),
          promotionLegs: Array.isArray(option.two_legged_promotion_knockout) ? option.two_legged_promotion_knockout.slice(0, 3).map(Boolean) : [false, false, false] });
        for (const club of ranking.slice(offset, offset + count)) catalog.clubs[club.id] = { ...club, division: number };
        remaining -= count;
        offset += count;
      }
      for (const club of ranking.slice(offset)) catalog.reserves[club.id] = club;
      if (divisions.length) catalog.leagues[country] = { country, name: V2.countryName(country), divisions };
    }
    if (!Object.keys(catalog.leagues).length) throw Error('Nenhum país tem pelo menos dois clubes válidos para montar uma liga.');
    if (manifest.kind === 'patch') manifest = { ...manifest, base: manifest.base || previous.manifest.base || previous.manifest.id };
    return { catalog, files: sources, manifest, simplified, reservePlayers: skippedPlayers, positionFormat: FORMAT_POSITIONS, coachFormat: FORMAT_COACHES, skippedSponsors };
  }
  async function fromFiles(archives, previous, progress = () => {}) {
    if (!archives.length) throw Error('Escolha pelo menos um ZIP.');
    if (archives.reduce((total, file) => total + file.size, 0) > MAX_COMPRESSED) throw Error('O pacote excede 88 MB compactados.');
    const files = new Map(), limits = { compressed: 0, expanded: 0 };
    for (let i = 0; i < archives.length; i++) {
      progress('Lendo pacote ' + (i + 1) + '/' + archives.length + '…');
      await readZip(await archives[i].arrayBuffer(), files, limits);
    }
    return catalogFromFiles(files, previous, null);
  }
  async function fetchOfficial(progress = () => {}, fetchFile = fetch) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 140000);
    const request = async path => {
      const result = await fetchFile(OFFICIAL + path, { signal: controller.signal, referrerPolicy: 'no-referrer' });
      if (!result.ok) throw Error('O servidor do Brasfoot Next retornou ' + result.status + '.');
      return result;
    };
    try {
      progress('Consultando o banco oficial…');
      const index = await (await request('index.json')).json();
      if (index.format !== 1 || !Array.isArray(index.chunks) || !index.chunks.length || index.chunks.length > 40 ||
          index.chunks.some(chunk => !chunk || !/^[a-z0-9-]+\.zip$/.test(chunk.file) || !/^[0-9a-f]{64}$/.test(chunk.sha256) ||
            !Number.isSafeInteger(chunk.size) || chunk.size < 22)) {
        throw Error('O índice oficial tem um formato inesperado.');
      }
      if (index.chunks.reduce((sum, chunk) => sum + chunk.size, 0) > MAX_COMPRESSED) throw Error('O pacote oficial excede o limite de download.');
      const files = new Map(), limits = { compressed: 0, expanded: 0 };
      const chunks = index.chunks.filter(chunk => chunk.file.startsWith('clubs-') || chunk.file === 'data.zip' || chunk.file === 'national-teams.zip');
      for (let i = 0; i < chunks.length; i++) {
        const chunk = chunks[i];
        progress('Baixando banco oficial · ' + (i + 1) + '/' + chunks.length + '…');
        const response = await request(chunk.file);
        const reader = response.body.getReader();
        const bytes = new Uint8Array(chunk.size);
        let offset = 0;
        try {
          for (;;) {
            const { done, value } = await reader.read();
            if (done) break;
            if (offset + value.length > bytes.length) throw Error('O tamanho do arquivo oficial diverge do índice.');
            bytes.set(value, offset);
            offset += value.length;
          }
        } finally { await reader.cancel().catch(() => {}); }
        if (offset !== bytes.length || !globalThis.crypto?.subtle) throw Error('Não foi possível verificar o arquivo oficial.');
        const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
        const hash = Array.from(digest, byte => byte.toString(16).padStart(2, '0')).join('');
        if (hash !== chunk.sha256) throw Error('O arquivo ' + chunk.file + ' falhou na verificação SHA-256.');
        await readZip(bytes.buffer, files, limits);
      }
      return catalogFromFiles(files, null, index.manifest);
    } finally {
      controller.abort();
      clearTimeout(timer);
    }
  }
  // Atualiza o banco persistido pelos CSVs já guardados no IndexedDB, sem baixar ou recriar elencos.
  function upgradePositions(pack) {
    if (!pack?.files || pack.positionFormat === FORMAT_POSITIONS) return pack;
    const files = new Map(Object.entries(pack.files));
    for (const clubs of [pack.catalog.clubs, pack.catalog.reserves]) {
      for (const club of Object.values(clubs || {})) for (const [file, roster, prefix] of [
        ['squad.csv', club.players, club.id], ['youth.csv', club.youth, club.id + ':academy']
      ]) {
        const byId = new Map((roster || []).map(player => [player.id, player]));
        csvRows(text(files, 'clubs/' + club.id + '/' + file)).slice(0, 90).forEach((row, index) => {
          const id = prefix + ':j' + index;
          const player = byId.get(id);
          if (player) Object.assign(player, playerPosition({ ...row, position: row.position || '' }, id));
        });
      }
    }
    pack.positionFormat = FORMAT_POSITIONS;
    return pack;
  }

  // Bancos importados antes dos treinadores reais: lê o [coach] dos club.toml já guardados.
  const FORMAT_COACHES = 1;
  function upgradeCoaches(pack) {
    if (!pack?.files || pack.coachFormat === FORMAT_COACHES) return pack;
    const files = new Map(Object.entries(pack.files));
    for (const clubs of [pack.catalog.clubs, pack.catalog.reserves]) {
      for (const club of Object.values(clubs || {})) {
        let coach = null;
        try { coach = coachOf(parseToml(text(files, 'clubs/' + club.id + '/club.toml'))); } catch { coach = null; }
        if (coach) club.coach = coach;
      }
    }
    pack.coachFormat = FORMAT_COACHES;
    return pack;
  }
  // Carreira salva antes dos treinadores reais: coloca nos clubes os treinadores do banco de origem (antes do prepareState).
  function seatCareerCoaches(state, pack) {
    if (state.managerPool) return 0;
    const source = {};
    for (const clubs of [pack?.catalog?.clubs, pack?.catalog?.reserves]) for (const club of Object.values(clubs || {})) if (club.coach) source[club.id] = club.coach;
    return V2.seatManagers(state, source, pack?.catalog || null);
  }

  const positionIndexes = new WeakMap();
  function repairCareerPositions(state, pack) {
    if (!pack || state.liveLog || pack.positionFormat !== FORMAT_POSITIONS) return 0;
    let source = positionIndexes.get(pack);
    if (!source) {
      source = new Map();
      for (const clubs of [pack.catalog.clubs, pack.catalog.reserves]) {
        for (const club of Object.values(clubs || {})) for (const player of [...club.players, ...(club.youth || [])]) {
          if (Array.isArray(player.secondary)) source.set(player.id, player);
        }
      }
      positionIndexes.set(pack, source);
    }
    let corrected = 0;
    // Carreira de antes das posições reais: refaz a posição de todos os atletas do banco (uma vez por formato).
    const refresh = (state.positionFormat || 0) < FORMAT_POSITIONS;
    const repair = player => {
      if (Array.isArray(player.secondary) && !refresh) return;
      const row = source.get(player.id);
      // IDs do Next usam a linha do CSV. Nome e nacionalidade impedem aplicar a posição de outro atleta de um patch.
      if (!row || row.name !== player.name || row.nat !== player.nat || Math.abs(row.age + state.year - V2.YEAR - player.age) > 1) return;
      const { position, pos, preferredSide, secondary } = row;
      if (player.pos === pos && player.position === position && player.preferredSide === preferredSide && String(player.secondary) === String(secondary)) return;
      Object.assign(player, { position, pos, preferredSide, secondary: [...secondary] });
      corrected++;
    };
    for (const club of Object.values(state.clubs)) {
      for (const player of club.players) repair(player);
      for (const player of club.youth || []) repair(player);
    }
    for (const { player } of state.freeAgents || []) repair(player);
    state.positionFormat = FORMAT_POSITIONS;
    if (corrected) V2.invalidateNationalSquads(state);
    return corrected;
  }

  // Recupera uniformes ausentes em carreiras anteriores, sem sobrescrever personalizações.
  function repairCareerKits(state, pack) {
    if (!pack?.catalog || state.catalogName !== pack.catalog.name) return 0;
    let fixed=0;
    for (const club of Object.values(state.clubs || {})) {
      const source=pack.catalog.clubs?.[club.id] || pack.catalog.reserves?.[club.id];
      if (!source) continue;
      for(const key of ['kit','kit2','kit3','colors']) {
        if (!club[key] && source[key]) { club[key]=source[key]; fixed++; }
      }
    }
    return fixed;
  }

  return { parseToml, csvRows, fromFiles, fetchOfficial, catalogFromFiles, upgradePositions, upgradeCoaches, repairCareerPositions, repairCareerKits, seatCareerCoaches, playerPosition };
})();
