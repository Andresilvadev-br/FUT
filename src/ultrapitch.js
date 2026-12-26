/* BRASFC V2 · UltraPitch 2D — a engine visual da partida (Stadium Experience).
 *
 * Só desenha: quem decide o que acontece é o motor (src/motor-brasfc.js), e quem transforma cada lance numa jogada é o
 * diretor do campinho (src/pitch2d.js). Este módulo recebe o estado do diretor a cada quadro e pinta:
 *   - o estádio em perspectiva 2.5D, em camadas (arquitetura, arquibancadas, torcida, cobertura, placas, gramado);
 *   - a torcida animada e reativa, com setor visitante, bandeiras, faixas, mosaicos, sinalizadores e papel picado;
 *   - clima (chuva, neblina) e horário (dia, tarde, noite com refletores);
 *   - jogadores 2D, bola com altura e sombra, redes, marcas de lance.
 * Nada aqui toca no motor: a qualidade gráfica e o FPS não mudam resultados.
 *
 * Organização: Settings (preferências da Tela de jogo, perfis, importar/exportar), Palette (cores do clube),
 * Stadium (modelo do estádio a partir do clube e do público), Packs (pacotes gráficos locais), Audio (torcida e apito
 * sintetizados, sem arquivos) e View (um painel de partida: camadas em cache + quadro dinâmico). */
globalThis.UltraPitch = (() => {
  'use strict';
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  // Poses com braços (comemorações e reações): o desenho fica em drawLimbs.
  const LIMBS = { airplane: 1, knees: 1, trophy: 1, point: 1, shush: 2, heart: 1, cradle: 2, dance: 1, head: 1, clap: 1, protest: 1, tired: 2, hips: 1, shake: 2, drink: 2, punch: 1, thumbs: 1, anthem: 2, console: 1, swap: 1, jostle: 2, stretch: 2, shield: 1, fingertip: 1 }; // 2: na frente do botão
  const mix = (a, b, t) => a + (b - a) * t;
  function rng(seed) { let s = (seed >>> 0) || 1; return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; }
  function hash(text) { let h = 2166136261; for (const c of String(text)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
  const isHex = v => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v);
  const rgbCache = new Map();
  const rgb = hex => {
    let color = rgbCache.get(hex);
    if (!color) {
      color = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
      if (rgbCache.size >= 512) rgbCache.clear();
      rgbCache.set(hex, color);
    }
    return color;
  };
  const toHex = c => '#' + c.map(v => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0')).join('');
  const shade = (hex, f) => toHex(rgb(hex).map(v => f < 0 ? v * (1 + f) : v + (255 - v) * f));
  const blend = (a, b, t) => { const x = rgb(a), y = rgb(b); return toHex(x.map((v, i) => mix(v, y[i], t))); };
  const luma = hex => { const [r, g, b] = rgb(hex); return (r * 299 + g * 587 + b * 114) / 255000; };
  const dist = (a, b) => { const x = rgb(a), y = rgb(b); return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]); };
  const alpha = (hex, a) => { const [r, g, b] = rgb(hex); return 'rgba(' + r + ',' + g + ',' + b + ',' + a + ')'; };
  // Arquiteturas modulares do estádio (src/ultra-stadium.js). Fora do navegador (testes) o módulo é carregado aqui.
  const US = globalThis.UltraStadium || (typeof require === 'function' ? require('./ultra-stadium.js') : null);
  // Entorno vivo (15 entornos e a simulação do dia de jogo): src/living-world.js.
  const LW = globalThis.LivingWorld || (typeof require === 'function' ? require('./living-world.js') : null);

  /* ======================= Preferências (Tela de jogo) ======================= */
  const KEY = 'brasfc-v2:tela-de-jogo', PROFILES = 'brasfc-v2:tela-de-jogo-perfis';
  const QUALITY = {
    baixa: { label: 'Baixa', profile: 'Econômico', fps: 30, crowd: .55, particles: 0, flags: 2, dpr: 1, anim: 0, glow: 0, world: 0 },
    media: { label: 'Média', profile: 'Equilibrado', fps: 60, crowd: .8, particles: .45, flags: 4, dpr: 1.25, anim: 1, glow: .6, world: .6 },
    alta: { label: 'Alta', profile: 'Premium', fps: 120, crowd: 1, particles: .8, flags: 6, dpr: 1.75, anim: 1, glow: 1, world: 1 },
    ultra: { label: 'Ultra', profile: 'Cinematográfico', fps: 0, crowd: 1.2, particles: 1.2, flags: 9, dpr: 2, anim: 1, glow: 1.2, world: 1.3 },
  };
  const DEFAULTS = Object.freeze({
    version: 1,
    mode: 'classico',              // PC: 'classico' | 'ultrapitch'. Celular usa sempre a UltraPitch 2D.
    quality: 'auto',               // auto | baixa | media | alta | ultra
    // Interface
    accent: '#c5fb79', uiScale: 1, panelOpacity: .85, fontScale: 1, scorePos: 'tl', theme: 'escuro',
    showStats: true, showFeed: true, showNames: true, showNumbers: true, showPossession: true,
    // Campo e jogadores
    camera: 'cinematic', tvCamera: true, replays: true, zoom: 1, playerSize: 1, playerStyle: 'disco', grass: 'listras', shadows: .7, light: .8,
    // Torcida e efeitos (o estádio em si é o do clube: menu Estádio da carreira)
    crowdDensity: 1, crowdMotion: 1, flags: true, banners: true, bannerText: '', mosaics: true, flares: true, particles: 1, ads: true, entrance: true, broadcast: true,
    // Áudio
    audio: { master: .6, crowd: .7, effects: .7, whistle: .6, ambience: .6, celebration: .8 },
  });
  const ENUMS = {
    mode: ['classico', 'ultrapitch'], quality: ['auto', 'baixa', 'media', 'alta', 'ultra'], scorePos: ['tl', 'tc', 'tr', 'bl', 'br'],
    theme: ['escuro', 'claro', 'clube'], camera: ['cinematic'], playerStyle: ['disco', 'camisa'], grass: ['listras', 'xadrez', 'liso', 'circulos'],
  };
  const RANGES = { uiScale: [.8, 1.3], panelOpacity: [.4, 1], fontScale: [.85, 1.3], zoom: [.85, 1.4], playerSize: [.7, 1.5], shadows: [0, 1], light: [.3, 1],
    crowdDensity: [0, 1], crowdMotion: [0, 1], particles: [0, 1.5] };
  const BOOLS = ['tvCamera', 'replays', 'showStats', 'showFeed', 'showNames', 'showNumbers', 'showPossession', 'flags', 'banners', 'mosaics', 'flares', 'ads', 'entrance', 'broadcast'];
  // Normaliza qualquer objeto vindo do armazenamento ou de um arquivo importado (valores fora do esperado viram o padrão).
  function sanitize(raw) {
    const out = JSON.parse(JSON.stringify(DEFAULTS));
    if (!raw || typeof raw !== 'object') return out;
    for (const [key, list] of Object.entries(ENUMS)) if (list.includes(raw[key])) out[key] = raw[key];
    for (const [key, [a, b]] of Object.entries(RANGES)) if (Number.isFinite(raw[key])) out[key] = clamp(raw[key], a, b);
    for (const key of BOOLS) if (typeof raw[key] === 'boolean') out[key] = raw[key];
    if (isHex(raw.accent)) out.accent = raw.accent.toLowerCase();
    if (typeof raw.bannerText === 'string') out.bannerText = raw.bannerText.replace(/[<>]/g, '').slice(0, 28);
    if (raw.audio && typeof raw.audio === 'object') for (const key of Object.keys(out.audio)) if (Number.isFinite(raw.audio[key])) out.audio[key] = clamp(raw.audio[key], 0, 1);
    return out;
  }
  let cached = null;
  const listeners = new Set();
  const store = globalThis.localStorage;
  function get() {
    if (cached) return cached;
    try { cached = sanitize(JSON.parse(store?.getItem(KEY) || 'null')); } catch { cached = sanitize(null); }
    return cached;
  }
  function set(patch) {
    const next = sanitize({ ...get(), ...patch, audio: { ...get().audio, ...(patch?.audio || {}) } });
    cached = next;
    try { store?.setItem(KEY, JSON.stringify(next)); } catch { /* sem espaço: fica só nesta sessão */ }
    for (const fn of listeners) { try { fn(next); } catch (error) { console.error(error); } }
    return next;
  }
  function reset() { try { store?.removeItem(KEY); } catch { /* ok */ } cached = null; return set({}); }
  const exportProfile = (name = 'Meu perfil') => JSON.stringify({ format: 'brasfc-tela-de-jogo', version: 1, name: String(name).slice(0, 40), settings: get() }, null, 2);
  function importProfile(text) {
    let data;
    try { data = typeof text === 'string' ? JSON.parse(text) : text; } catch { throw Error('Arquivo de perfil inválido (não é JSON).'); }
    if (!data || data.format !== 'brasfc-tela-de-jogo' || typeof data.settings !== 'object') throw Error('Este arquivo não é um perfil da Tela de jogo do BRASFC.');
    return set(sanitize(data.settings));
  }
  function profiles() { try { const list = JSON.parse(store?.getItem(PROFILES) || '[]'); return Array.isArray(list) ? list.filter(p => p && typeof p.name === 'string').slice(0, 12) : []; } catch { return []; } }
  function saveProfile(name) {
    const clean = String(name || '').trim().slice(0, 40) || 'Perfil ' + (profiles().length + 1);
    const list = profiles().filter(p => p.name !== clean);
    list.unshift({ name: clean, settings: get() });
    try { store?.setItem(PROFILES, JSON.stringify(list.slice(0, 12))); } catch { throw Error('Sem espaço para guardar o perfil.'); }
    return clean;
  }
  function loadProfile(name) { const found = profiles().find(p => p.name === name); if (!found) throw Error('Perfil não encontrado.'); return set(sanitize(found.settings)); }
  function deleteProfile(name) { try { store?.setItem(PROFILES, JSON.stringify(profiles().filter(p => p.name !== name))); } catch { /* ok */ } }
  // Celular: sempre UltraPitch. PC: o modo escolhido (Clássico por padrão).
  const isMobile = () => Boolean(globalThis.document?.documentElement?.dataset.mob);
  const active = () => isMobile() || get().mode === 'ultrapitch';
  // Qualidade efetiva: a escolhida, ou a do perfil de gráficos do jogo (Econômico/Equilibrado/Premium/Cinematográfico).
  function quality() {
    const q = get().quality;
    if (q !== 'auto') return q;
    try {
      const profile = JSON.parse(store?.getItem('brasfc-v2:graficos') || '{}').profile;
      return { economico: 'baixa', equilibrado: 'media', premium: 'alta', cinematic: 'ultra' }[profile] || (isMobile() ? 'media' : 'alta');
    } catch { return 'media'; }
  }
  const motionQuery = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
  const reduced = () => globalThis.document?.documentElement?.dataset.calm === '1' || !!motionQuery?.matches;

  /* ======================= Pacotes gráficos (patches locais) ======================= */
  /* Formato documentado em docs/patches-graficos.md. Um pacote é um JSON (ou .brasfc-grafico) com:
     { format: 'brasfc-pacote-grafico', version: 1, id, name, author?, clubs: { <clubId ou nome>: { colors?, stadium?, banners?, chants?, mosaic?, grass?, kit?, crowd? } },
       defaults?: {...mesmos campos}, assets?: { <nome>: 'data:image/png;base64,...' }, sounds?: { goal?, crowd?, whistle?: 'data:audio/...' } }
     Tudo é validado; o que não passar é ignorado e o visual original continua valendo. Ficam no IndexedDB (sem internet). */
  const MODEL_STYLES = ['modesto', 'popular', 'classico', 'europeu', 'arena'], SCENERIES = LW.SURROUNDINGS;
  const PACK_DB = 'brasfc-v2-graficos', PACK_STORE = 'pacotes';
  const MAX_PACK = 24 * 1024 * 1024, MAX_ASSET = 4 * 1024 * 1024;
  const assetRe = /^data:(image\/(png|jpeg|webp)|audio\/(mpeg|ogg|wav|webm));base64,[a-z0-9+/=]+$/i;
  const idRe = /^[a-z0-9][a-z0-9_-]{1,47}$/;
  let packs = [];
  const images = new Map();
  function cleanClubLook(raw, assets) {
    if (!raw || typeof raw !== 'object') return null;
    const look = {};
    if (Array.isArray(raw.colors)) { const list = raw.colors.filter(isHex).slice(0, 3).map(c => c.toLowerCase()); if (list.length) look.colors = list; }
    if (raw.stadium && typeof raw.stadium === 'object') {
      const s = {};
      if (US.ARCHITECTURES.includes(raw.stadium.architecture)) s.architecture = raw.stadium.architecture;
      if (Number.isInteger(raw.stadium.tiers)) s.tiers = clamp(raw.stadium.tiers, 1, 3);
      if (typeof raw.stadium.roof === 'boolean') s.roof = raw.stadium.roof;
      if (isHex(raw.stadium.seats)) s.seats = raw.stadium.seats;
      if (isHex(raw.stadium.structure)) s.structure = raw.stadium.structure;
      if (typeof raw.stadium.image === 'string' && assets[raw.stadium.image]) s.image = raw.stadium.image;
      if (Object.keys(s).length) look.stadium = s;
    }
    const texts = list => Array.isArray(list) ? list.filter(t => typeof t === 'string').map(t => t.replace(/[<>]/g, '').trim().slice(0, 28)).filter(Boolean).slice(0, 8) : null;
    const banners = texts(raw.banners); if (banners?.length) look.banners = banners;
    if (typeof raw.mosaic === 'string' && raw.mosaic.trim()) look.mosaic = raw.mosaic.replace(/[<>]/g, '').trim().slice(0, 6).toUpperCase();
    if (ENUMS.grass.includes(raw.grass)) look.grass = raw.grass;
    if (SCENERIES.includes(raw.scenery)) look.scenery = raw.scenery;
    for (const key of ['flag', 'ads', 'grassTexture', 'crowdTexture', 'kit']) if (typeof raw[key] === 'string' && assets[raw[key]]) look[key] = raw[key];
    return Object.keys(look).length ? look : null;
  }
  function validatePack(data, size = 0) {
    if (size > MAX_PACK) throw Error('Pacote grande demais (máximo 24 MB).');
    if (!data || data.format !== 'brasfc-pacote-grafico') throw Error('Arquivo não é um pacote gráfico do BRASFC (format: "brasfc-pacote-grafico").');
    if (data.version !== 1) throw Error('Versão de pacote não suportada (use version: 1).');
    if (typeof data.id !== 'string' || !idRe.test(data.id)) throw Error('Identificador do pacote inválido: use letras minúsculas, números, "-" ou "_" (2 a 48).');
    const assets = {}, problems = [];
    for (const [name, value] of Object.entries(data.assets || {})) {
      if (!/^[a-z0-9][a-z0-9_.-]{0,63}$/i.test(name)) { problems.push('asset "' + name + '": nome inválido'); continue; }
      if (typeof value !== 'string' || !assetRe.test(value)) { problems.push('asset "' + name + '": use data URL PNG, JPEG ou WebP'); continue; }
      if (value.length * .75 > MAX_ASSET) { problems.push('asset "' + name + '": maior que 4 MB'); continue; }
      assets[name] = value;
    }
    const clubs = {};
    for (const [key, raw] of Object.entries(data.clubs || {}).slice(0, 2000)) {
      const look = cleanClubLook(raw, assets);
      if (look) clubs[String(key).slice(0, 80)] = look; else problems.push('clube "' + key + '": nada aproveitável');
    }
    const sounds = {};
    for (const key of ['goal', 'crowd', 'whistle', 'boo']) if (typeof data.sounds?.[key] === 'string' && assetRe.test(data.sounds[key]) && /^data:audio/.test(data.sounds[key])) sounds[key] = data.sounds[key];
    const theme = data.theme && typeof data.theme === 'object' && isHex(data.theme.accent) ? { accent: data.theme.accent.toLowerCase() } : null;
    return { pack: { format: data.format, version: 1, id: data.id, name: String(data.name || data.id).replace(/[<>]/g, '').slice(0, 60), author: String(data.author || '').replace(/[<>]/g, '').slice(0, 60),
      enabled: true, clubs, defaults: cleanClubLook(data.defaults, assets), assets, sounds, theme }, problems };
  }
  function openDb() {
    return new Promise((resolve, reject) => {
      if (!globalThis.indexedDB) return reject(Error('Este navegador não guarda pacotes (IndexedDB indisponível).'));
      const req = indexedDB.open(PACK_DB, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(PACK_STORE, { keyPath: 'id' });
      req.onsuccess = () => resolve(req.result); req.onerror = () => reject(req.error);
    });
  }
  async function dbRun(mode, fn) {
    const db = await openDb();
    try {
      return await new Promise((resolve, reject) => {
        const tx = db.transaction(PACK_STORE, mode), result = fn(tx.objectStore(PACK_STORE));
        tx.oncomplete = () => resolve(result?.result ?? result); tx.onerror = () => reject(tx.error);
      });
    } finally { db.close(); }
  }
  async function loadPacks() {
    try { packs = (await dbRun('readonly', s => s.getAll())) || []; } catch { packs = []; }
    images.clear(); invalidateLooks();
    return packs;
  }
  async function installPack(text, size = 0) {
    let data;
    try { data = typeof text === 'string' ? JSON.parse(text) : text; } catch { throw Error('O pacote não é um JSON válido.'); }
    const { pack, problems } = validatePack(data, size || (typeof text === 'string' ? text.length : 0));
    await dbRun('readwrite', s => s.put(pack));
    await loadPacks();
    return { pack, problems };
  }
  async function removePack(id) { await dbRun('readwrite', s => s.delete(id)); return loadPacks(); }
  async function togglePack(id, enabled) {
    const pack = packs.find(p => p.id === id); if (!pack) return packs;
    await dbRun('readwrite', s => s.put({ ...pack, enabled }));
    return loadPacks();
  }
  // Visual de um clube vindo dos pacotes ativos (o último instalado vence). Procura pelo id e pelo nome.
  let lookCache = new Map();
  function invalidateLooks() { lookCache = new Map(); }
  function packLook(club) {
    const key = club?.id || club?.name || '';
    if (lookCache.has(key)) return lookCache.get(key);
    let look = null;
    for (const pack of packs) {
      if (!pack.enabled) continue;
      const own = pack.clubs[club?.id] || pack.clubs[club?.name] || null;
      const base = own || pack.defaults;
      if (base) look = { ...(look || {}), ...base, stadium: { ...(look?.stadium || {}), ...(base.stadium || {}) }, pack };
    }
    lookCache.set(key, look);
    return look;
  }
  function packImage(pack, name) {
    if (!pack || !name || !pack.assets[name]) return null;
    const key = pack.id + '/' + name;
    if (!images.has(key)) { const img = new Image(); img.src = pack.assets[name]; images.set(key, img); }
    const img = images.get(key);
    return img.complete && img.naturalWidth ? img : null;
  }

  /* ======================= Cores do clube ======================= */
  // Extrai as cores do tecido, evitando transparência, contorno e pequenos detalhes de patrocínio.
  function sampleKit(data,w,h) {
    const at=(x,y)=>{const i=(Math.min(h-1,Math.round(y))*w+Math.min(w-1,Math.round(x)))*4;return data[i+3]>200?[data[i],data[i+1],data[i+2]]:null;};
    const buckets=new Map(); let total=0;
    for(let y=Math.ceil(h*.30);y<h*.86;y++) for(let x=Math.ceil(w*.30);x<w*.70;x++){
      const c=at(x,y);if(!c)continue;
      const key=c.map(v=>v>>5).join(','), b=buckets.get(key)||{n:0,sum:[0,0,0]};
      b.n++;total++;c.forEach((v,i)=>b.sum[i]+=v);buckets.set(key,b);
    }
    const ranked=[...buckets.values()].map(b=>({n:b.n,c:b.sum.map(v=>Math.round(v/b.n))})).sort((a,b)=>b.n-a.n);
    if(!ranked.length)return null;
    const distance=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
    const saturation=c=>Math.max(...c)-Math.min(...c);
    const hex=c=>'#'+c.map(v=>v.toString(16).padStart(2,'0')).join('');
    let primary=ranked[0];
    // Camisa listrada escura: uma cor cromática relevante identifica melhor o clube.
    if(saturation(primary.c)<36 && Math.max(...primary.c)<120){
      const vivid=ranked.find(b=>saturation(b.c)>65 && ranked.filter(q=>distance(q.c,b.c)<80).reduce((sum,q)=>sum+q.n,0)>=total*.19);
      if(vivid)primary=vivid;
    }
    const a=primary.c, second=ranked.find(b=>distance(a,b.c)>90 && ranked.filter(q=>distance(q.c,b.c)<65).reduce((sum,q)=>sum+q.n,0)>=total*.12);
    const b=second?.c;
    const runs=list=>list.reduce((n,c,i)=>n+(i&&c!==list[i-1]?1:0),0);
    const side=c=>!b?0:distance(c,a)<=distance(c,b)?0:1;
    const column=[],line=[];
    for(let y=Math.ceil(h*.30);y<h*.86;y++){const c=at(w/2,y);if(c)column.push(side(c));}
    for(let x=Math.ceil(w*.30);x<w*.70;x++){const c=at(x,h*.60);if(c)line.push(side(c));}
    return {a:hex(a),b:b?hex(b):'',stripes:b&&runs(column)>=3?'h':b&&runs(line)>=3?'v':''};
  }
  // Identidade da torcida/estádio permanece a do uniforme principal, mesmo como visitante.
  function palette(club, look) {
    const fromPack=packLook(club)?.colors;
    const primary=isHex(fromPack?.[0])?fromPack[0]:isHex(look?.a)?look.a:isHex(club?.color)?club.color:'#1c7f6c';
    let secondary=isHex(fromPack?.[1])?fromPack[1]:isHex(look?.b)&&dist(look.b,primary)>70?look.b:isHex(club?.colors?.[1])&&dist(club.colors[1],primary)>70?club.colors[1]:'';
    if(!secondary)secondary=luma(primary)>.55?'#141414':'#f6f6f6';
    const tertiary=isHex(fromPack?.[2])?fromPack[2]:['#111111','#f5f5f5',shade(primary,-.45)].find(c=>dist(c,primary)>80&&dist(c,secondary)>80)||shade(primary,-.5);
    // Reserva e terceiro: só os uniformes oficiais do banco (kit2.png e kit3.png). prefer = escolha do treinador para jogar fora.
    const packed=(look?.alternates||[]).filter(k=>isHex(k?.a));
    const uniforms=[{a:primary,b:look?.b||secondary,stripes:look?.stripes||''},...packed].sort((x,y)=>(x.number||0)-(y.number||0));
    const prefer=[2,3].includes(club?.awayKit)?club.awayKit:0;
    return {primary,secondary,tertiary,uniforms,prefer};
  }
  // Mandante usa o primeiro uniforme. Visitante tenta 1, 2 e 3, nessa ordem.
  // O contraste é entre as cores predominantes; o segundo uniforme não é a segunda cor da camisa titular.
  function kitPair(home,away) {
    const homeKit=home.uniforms[0], candidates=away.uniforms;
    const contrast=k=>dist(homeKit.a,k.a)>=110 && (!homeKit.stripes || !isHex(homeKit.b) || dist(homeKit.b,k.a)>=90);
    // Uniforme oficial escolhido pelo treinador para jogar fora: vale se não se confundir com o do mandante.
    const chosen=away.prefer&&candidates.find(k=>k.number===away.prefer);
    const picked=chosen&&contrast(chosen)?chosen:candidates.find(contrast);
    const fallback=['#f5f5f5','#151515','#f4d03f','#2856c6','#d82979'].sort((a,b)=>
      Math.min(dist(b,homeKit.a),homeKit.stripes&&isHex(homeKit.b)?dist(b,homeKit.b):Infinity)-Math.min(dist(a,homeKit.a),homeKit.stripes&&isHex(homeKit.b)?dist(a,homeKit.b):Infinity))[0];
    const visitor=picked||{a:fallback,b:'',stripes:''};
    return {home:homeKit.a,away:visitor.a,homeLook:homeKit,awayLook:visitor,awayIndex:picked?(picked.number||candidates.indexOf(picked)+1):0};
  }

  /* ======================= Modelo do estádio ======================= */
  const NICK_CHANTS = ['Vamos, {c}!', 'Até o fim', 'Nossa paixão', 'Raça e amor', 'Sempre {c}', 'Aqui é {c}', 'Pra cima deles', 'Ninguém cala', 'A maior torcida', 'Juntos somos mais'];
  function shortName(name) {
    const words = String(name || 'Time').replace(/\b(Esporte|Sport|Futebol|Football|Clube|Club|Associação|Atlético|Athletic|Sociedade|Esportiva|FC|EC|SC|AC|CF|CA)\b\.?/gi, ' ').trim().split(/\s+/).filter(Boolean);
    return (words[0] || String(name || 'Time').split(/\s+/)[0]).slice(0, 14);
  }
  // Alcunhas e torcida conferidas (Wikipédia) dos clubes do banco oficial, pela pasta do clube (ex.: bra/sport).
  function fanIdentity(club) {
    const table = globalThis.BRASFC_FAN_IDENTITY, key = String(club?.id || '').split(':')[0];
    const raw = table && Object.hasOwn(table, key) ? table[key] : null;
    if (!raw) return null;
    const names = (raw.apelidos || []).map(t => String(t).toUpperCase());
    const short = names.filter(t => t && t.length <= 20), faixas = short.length >= 2 ? short : names.filter(Boolean); // faixa longa fica espremida
    if (!faixas.length) return null;
    const mosaico = raw.mosaico ? String(raw.mosaico).toUpperCase().slice(0, 6) : null;
    return { faixas, mosaico, apelidos: raw.apelidos || [], fonte: raw.fonte || '' };
  }
  // Obra em andamento no estádio (menu Estádio): o que é, onde aparece e quanto falta. Só aparência.
  const STAND_WORKS = ['roof', 'seats', 'lights', 'screen', 'facade', 'vip', 'solar', 'sound', 'press'];
  function worksOf(w) {
    if (!w || typeof w !== 'object') return null;
    const total = Math.max(1, Number(w.total) || 1), left = clamp(Number(w.left) || 0, 0, total);
    const key = typeof w.key === 'string' ? w.key : w.kind === 'expand' || w.kind === 'style' || w.kind === 'arch' || !w.kind ? 'estrutura' : 'obra';
    return { key, stand: key === 'estrutura' || STAND_WORKS.includes(key), progress: 1 - left / total };
  }
  function stadiumFor(home, away, info = {}) {
    const cfg = get(), look = packLook(home) || {}, seed = hash(home?.id || home?.name || 'x');
    const capacity = Math.max(1500, info.capacity || 15000), crowd = clamp(info.crowd ?? capacity * .6, 0, capacity);
    const variant = seed % 3; // mesma capacidade, estádios diferentes de clube para clube
    // Família automática pelo tamanho do estádio (com variação por clube); o menu Estádio ou um pacote podem fixar.
    const auto = capacity >= 58000 ? ['arena', 'classico', 'arena'][variant] : capacity >= 38000 ? ['classico', 'europeu', 'arena'][variant]
      : capacity >= 16000 ? ['europeu', 'popular', 'popular'][variant] : ['modesto', 'popular', 'modesto'][variant];
    // O estádio é o do clube (menu Estádio): estilo, cobertura, assentos, luz, telão, acesso e gramado vêm das obras feitas.
    // O estilo do motor é a FAMÍLIA; dentro dela cada clube tem sempre a mesma das 4 arquiteturas (src/ultra-stadium.js).
    const known = style => MODEL_STYLES.includes(style) || US.ARCHITECTURES.includes(style);
    const arena = info.arena && known(info.arena.style) ? info.arena : null;
    // Fixa a arquitetura: pacote gráfico > arena.architecture (galeria, testes, obras) > estilo que já é uma arquitetura.
    // (a arquitetura salva só vale se for do estilo atual: depois de uma reforma de estilo volta a automática)
    const own = arena?.architecture && US.ARCHITECTURES.includes(arena.architecture) && (!MODEL_STYLES.includes(arena.style) || US.spec(arena.architecture).family === arena.style) ? arena.architecture : null;
    const named = [look.stadium?.architecture, own, arena && !MODEL_STYLES.includes(arena.style) ? arena.style : null].find(a => US.ARCHITECTURES.includes(a));
    const family = named ? US.spec(named).family : arena ? arena.style : auto;
    const architecture = named || US.pick(family, home?.id || home?.name || 'x');
    const spec = US.spec(architecture);
    const maxTiers = Math.max(...[spec.tiers, ...Object.values(spec.sideTiers || {})].map(list => list.length));
    const tiers = look.stadium?.tiers || Math.min(spec.tierCount || { modesto: 1, popular: 2, classico: 2, europeu: 2, arena: 3 }[family], maxTiers, capacity < 10000 ? 1 : capacity < 32000 ? 2 : 3);
    const roofAuto = look.stadium?.roof ?? { modesto: variant !== 2, popular: true, classico: variant !== 1, europeu: true, arena: true }[family];
    let roofLevel = arena && (arena.custom || look.stadium?.roof == null) ? clamp(arena.roof | 0, 0, 3) : roofAuto ? ({ modesto: 1, popular: 1, classico: 1, europeu: 3, arena: 3 }[family]) : 0;
    if (roofLevel > 0 && spec.roofMin) roofLevel = Math.max(roofLevel, spec.roofMin);
    const size = clamp(Math.sqrt(capacity / spec.cap), .62, spec.sizeMax || 1.18);
    const material = US.material(architecture, seed);
    const level = (key, fallback, max) => arena ? clamp(arena[key] | 0, 0, max) : fallback;
    // categorias novas (etapa 4): estádio antigo ou de outro país sem o dado usa o comum para o porte
    const extra = (key, fallback, max) => arena && Number.isInteger(arena[key]) ? clamp(arena[key], 0, max) : fallback;
    const band = capacity < 9000 ? 0 : capacity < 22000 ? 1 : capacity < 45000 ? 2 : 3;
    const scenery = look.scenery || LW.pick(capacity, seed);
    const hp = palette(home, info.homeLook), ap = palette(away, info.awayLook);
    // Identidade da torcida: pacote gráfico > alcunhas conferidas do clube (src/torcidas.js) > frases genéricas com o nome.
    const fan = fanIdentity(home);
    const shuffled = list => list.slice().sort((a, b) => hash(a + seed) - hash(b + seed));
    const chants = (look.banners?.length ? look.banners : fan ? shuffled(fan.faixas).slice(0, 4) : shuffled(NICK_CHANTS).slice(0, 4)).map(t => t.replace('{c}', shortName(home?.name)));
    const big = Boolean(info.big);
    const r = rng(seed ^ (info.week || 1) * 2654435761);
    const night = info.time ? info.time === 'noite' : r() < .45;
    // jogo de manhã (11h): parte dos jogos diurnos, escolhida pela semente
    const time = info.time || (night ? 'noite' : r() < .5 ? 'tarde' : (seed >>> 0) % 4 === 1 ? 'manha' : 'dia');
    const weather = info.weather || (r() < .12 ? 'chuva' : r() < .08 ? 'neblina' : r() < .25 ? 'nublado' : 'limpo');
    const occupancy = clamp(crowd / capacity, 0, 1);
    return {
      architecture, family, material, variant, tiers, roof: roofLevel > 0, roofLevel, size, scenery, capacity,
      standColors: ['concreto', 'neutro', 'clube', 'listras'][level('seats', Math.min(2, band + 1), 3)],
      lights: level('lights', Math.min(3, band), 3), screen: level('screen', band >= 2 ? 1 : 0, 2), access: level('access', Math.max(0, band - 1), 3), pitch: level('pitch', 1, 2),
      services: { tickets: extra('tickets', Math.min(3, band), 3), food: extra('food', Math.min(3, band), 3), vip: extra('vip', Math.max(0, band - 1), 3), museum: extra('museum', Math.max(0, band - 1), 3),
        security: extra('security', Math.max(0, Math.min(2, band - 1)), 2), facade: extra('facade', family === 'arena' ? Math.min(3, band) : Math.max(0, band - 1), 3), solar: extra('solar', 0, 2) },
      works: worksOf(arena?.works),
      stadiumName: info.stadiumName || '', crowd, occupancy, time, weather, big, seed, week: info.week || 1,
      home: hp, away: ap, kits: kitPair(hp, ap),
      awayShare: clamp(info.awayShare ?? (big ? .12 : .07), .03, .2),
      seats: look.stadium?.seats || hp.primary,
      structure: look.stadium?.structure || null,
      chants: cfg.bannerText ? [cfg.bannerText, ...chants.slice(1)] : chants,
      awayBanner: (fanIdentity(away)?.faixas.find(t => t.length <= 14) || shortName(away?.name)).toUpperCase(), mosaic: look.mosaic || fan?.mosaico || (shortName(home?.name).length <= 6 ? shortName(home?.name) : shortName(home?.name).slice(0, 4)).toUpperCase(), fan: fan || null,
      grass: look.grass || cfg.grass,
      look, homeName: home?.name || '', awayName: away?.name || '',
    };
  }

  /* ======================= Áudio sintetizado ======================= */
  // Torcida (ruído filtrado que respira com a emoção do jogo), apito e comemoração. Começa só depois de um toque/clique.
  const Audio = (() => {
    let ac = null, master = null, crowdGain = null, crowdFilter = null, noise = null, level = .25, enabled = false, unlocked = false, crowdAt = -Infinity;
    const vol = () => { const a = get().audio; return a.master; };
    function unlock() { unlocked = true; if (ac?.state === 'suspended') ac.resume().catch(() => {}); }
    if (globalThis.addEventListener) { addEventListener('pointerdown', unlock, { capture: true, passive: true }); addEventListener('keydown', unlock, { capture: true }); }
    function ensure() {
      if (ac || !unlocked) return Boolean(ac);
      const Ctx = globalThis.AudioContext || globalThis.webkitAudioContext;
      if (!Ctx) return false;
      try {
        ac = new Ctx();
        master = ac.createGain(); master.gain.value = vol(); master.connect(ac.destination);
        const len = ac.sampleRate * 2, buf = ac.createBuffer(1, len, ac.sampleRate), data = buf.getChannelData(0);
        let b0 = 0, b1 = 0, b2 = 0;
        for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; b0 = .99765 * b0 + w * .099; b1 = .963 * b1 + w * .2965; b2 = .57 * b2 + w * 1.0527; data[i] = (b0 + b1 + b2 + w * .1848) * .2; }
        noise = ac.createBufferSource(); noise.buffer = buf; noise.loop = true;
        crowdFilter = ac.createBiquadFilter(); crowdFilter.type = 'bandpass'; crowdFilter.frequency.value = 700; crowdFilter.Q.value = .6;
        crowdGain = ac.createGain(); crowdGain.gain.value = 0;
        noise.connect(crowdFilter).connect(crowdGain).connect(master); noise.start();
      } catch { ac = null; }
      return Boolean(ac);
    }
    function crowd(target) {
      level = target;
      if (!enabled || !ensure()) return;
      const a = get().audio, now = ac.currentTime;
      if (now - crowdAt < .05 && now >= crowdAt) return;
      crowdAt = now;
      master.gain.setTargetAtTime(a.master, now, .1);
      crowdGain.gain.setTargetAtTime((.04 + target * .3) * a.crowd * (.4 + a.ambience * .6), now, .35);
      crowdFilter.frequency.setTargetAtTime(500 + target * 900, now, .4);
    }
    function tone(freq, dur, type = 'sine', gain = .2, slide = 0) {
      if (!enabled || !ensure()) return;
      const now = ac.currentTime, o = ac.createOscillator(), g = ac.createGain();
      o.type = type; o.frequency.setValueAtTime(freq, now); if (slide) o.frequency.linearRampToValueAtTime(freq + slide, now + dur);
      g.gain.setValueAtTime(0, now); g.gain.linearRampToValueAtTime(gain, now + .015); g.gain.exponentialRampToValueAtTime(.0001, now + dur);
      o.connect(g).connect(master); o.start(now); o.stop(now + dur + .05);
    }
    function whistle(long = false) {
      const v = get().audio.whistle * .25;
      if (!v) return;
      if (enabled && ensure() && playPack('whistle', v * 3)) { if (long) setTimeout(() => playPack('whistle', v * 3), 1000); return; }
      tone(2850, long ? .9 : .32, 'square', v * .3, -40);
      tone(2920, long ? .9 : .32, 'sine', v, 30);
      if (long) setTimeout(() => tone(2880, .55, 'sine', v), 1000);
    }
    // Sons de pacote gráfico (data:audio em base64): decodificados uma vez no próprio WebAudio, sem rede.
    const packBuffers = new Map();
    function packSound(kind) {
      const pack = packs.find(item => item.enabled && item.sounds?.[kind]);
      if (!pack || !ac) return null;
      const id = pack.id + '|' + kind;
      if (packBuffers.has(id)) return packBuffers.get(id);
      packBuffers.set(id, null);
      try {
        const raw = atob(pack.sounds[kind].split(',')[1] || ''), bytes = new Uint8Array(raw.length);
        for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
        ac.decodeAudioData(bytes.buffer).then(buffer => packBuffers.set(id, buffer), () => {});
      } catch { /* som inválido: fica o sintetizado */ }
      return null;
    }
    function playPack(kind, volume) {
      const buffer = packSound(kind);
      if (!buffer) return false;
      const src = ac.createBufferSource(), g = ac.createGain();
      src.buffer = buffer; g.gain.value = volume; src.connect(g).connect(master); src.start();
      return true;
    }
    function burst(kind) {
      if (!enabled || !ensure()) return;
      if (playPack(kind === 'chance' ? 'crowd' : kind, (kind === 'goal' ? get().audio.celebration : get().audio.crowd) * .9)) return;
      const a = get().audio, now = ac.currentTime;
      const peak = kind === 'goal' ? .9 * a.celebration : kind === 'boo' ? .35 : kind === 'groan' ? .42 : kind === 'chance' ? .5 : .3;
      const g = ac.createGain(), f = ac.createBiquadFilter(), src = ac.createBufferSource();
      src.buffer = noise.buffer; f.type = kind === 'boo' || kind === 'groan' ? 'lowpass' : 'bandpass'; f.frequency.value = kind === 'boo' ? 380 : kind === 'groan' ? 520 : kind === 'goal' ? 1200 : 900; f.Q.value = .7;
      const dur = kind === 'goal' ? 4.5 : kind === 'chance' ? 1.6 : 2;
      g.gain.setValueAtTime(0, now); g.gain.linearRampToValueAtTime(peak * a.crowd * .5, now + (kind === 'goal' ? .12 : .4)); g.gain.exponentialRampToValueAtTime(.0001, now + dur);
      src.connect(f).connect(g).connect(master); src.start(now, Math.random()); src.stop(now + dur + .1);
      if (kind === 'goal') { tone(196, .5, 'sawtooth', .02 * a.effects); }
    }
    const kick = (power = 1) => tone(120 + power * 40, .09, 'triangle', .12 * get().audio.effects * power, -60);
    // Ruído curto (caixa da bateria, rede balançando) e tom com queda (surdo), agendados no relógio do áudio.
    function hit(t, gain, freq, type, dur) {
      const g = ac.createGain(), f = ac.createBiquadFilter(), src = ac.createBufferSource();
      src.buffer = noise.buffer; f.type = type; f.frequency.value = freq;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + .004); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
      src.connect(f).connect(g).connect(master); src.start(t, Math.random() * 1.5); src.stop(t + dur + .05);
    }
    function surdo(t, gain, freq) {
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = 'sine'; o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(freq * .62, t + .3);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + .008); g.gain.exponentialRampToValueAtTime(.0001, t + .42);
      o.connect(g).connect(master); o.start(t); o.stop(t + .5);
    }
    // Bateria da torcida (surdo de marcação, resposta e caixa): ritmo e volume seguem a empolgação da arquibancada.
    let drumAt = 0, drumStep = 0;
    function drums(intensity) {
      if (!enabled || !ensure()) return;
      const a = get().audio, vol = clamp(intensity, 0, 1.2) * a.crowd * (.3 + a.ambience * .7) * .42;
      const now = ac.currentTime;
      if (vol < .03) { drumAt = 0; return; }
      const step = 60 / (100 + intensity * 16) / 2;
      if (drumAt < now) drumAt = now + .05;
      while (drumAt < now + .22) {
        const s = drumStep % 16;
        if (s % 8 === 0) surdo(drumAt, vol, 72);
        if (s % 8 === 4) surdo(drumAt, vol * .8, 58);
        if (s === 6 || s === 14 || s === 11) surdo(drumAt, vol * .45, 92);
        hit(drumAt, vol * (s % 4 === 2 ? .5 : s % 2 ? .18 : .3), 3200, 'highpass', .06);
        drumAt += step; drumStep++;
      }
    }
    const post = () => { if (!enabled || !ensure()) return; const v = get().audio.effects * .1; tone(1180, .5, 'triangle', v); tone(1770, .35, 'sine', v * .6); tone(2650, .22, 'sine', v * .3); };
    const net = () => { if (!enabled || !ensure()) return; hit(ac.currentTime, .22 * get().audio.effects, 1800, 'bandpass', .45); };
    return {
      setEnabled(on) { enabled = on; if (!on && crowdGain && ac) crowdGain.gain.setTargetAtTime(0, ac.currentTime, .2); else if (on) crowd(level); },
      crowd, whistle, burst, kick, drums, post, net, get enabled() { return enabled; },
    };
  })();

  /* ======================= Projeção 2.5D ======================= */
  // Campo: x = comprimento 0..100 (gol do mandante à esquerda), y = largura 0..100 (0 = lado de lá, 100 = lado de cá/bancos).
  // Câmera cinematográfica: o lado de cá do campo é mais largo que o de lá; alturas sobem na tela (arquibancadas, traves).
  function camera(W, H, zoom = 1, view = null) {
    const far = view?.far ?? .7, tilt = view?.tilt ?? .5;
    // painéis estreitos (celular em pé): o campo usa quase toda a largura; muito largos: sobra menos céu
    const aspect = W / H;
    let wn = W * (aspect < 1.4 ? .94 : .8) * zoom, depth = wn * 68 / 105 * tilt;
    const top = H * (view?.top ?? (aspect > 2.1 ? .3 : .36)), bottom = H * (view?.bottom ?? .1), room = H - top - bottom;
    if (depth > room) { const k = room / depth; wn *= k; depth *= k; }
    const cx = W / 2, ty = top + (room - depth) * .55, by = ty + depth, z0 = 1 / far;
    return {
      far, tilt, cx, ty, by, wn, depth, m: wn / 105 * .82,
      s(y) { return 1 / Math.max(.18, mix(z0, 1, y / 100)); },
      // ponto do campo (x, y em %, h em metros de altura) → [x, y, escala] na tela
      p(x, y, h = 0) {
        const z = Math.max(.18, mix(z0, 1, y / 100)), s = 1 / z, u = (s - far) / (1 - far);
        return [this.cx + (x / 100 - .5) * this.wn * s, mix(this.ty, this.by, u) - h * s * this.m, s];
      },
    };
  }
  // Enquadramento da tomada aérea: câmera mais alta e mais longe, para o entorno (esplanada, estacionamento, ruas)
  // aparecer mesmo atrás das arquibancadas grandes.
  const AERIAL = { zoom: .42, tilt: .95, far: .8, top: .18, bottom: .18 };
  /* ======================= Painel de partida (View) ======================= */
  // Mantém a fase do limite de FPS em vez de reiniciar o relógio no quadro atrasado.
  // Em monitores com frequência não divisível pelo limite, alterna os intervalos sem perder FPS cumulativamente.
  function frameDue(clock, now, fps) {
    if (!fps) { clock.fps = 0; clock.next = null; clock.last = now; return true; }
    const step = 1000 / fps, tolerance = Math.min(1, step * .1);
    if (clock.fps !== fps || clock.next == null || now < clock.last || now - clock.last > 250) {
      clock.fps = fps; clock.next = now + step; clock.last = now; return true;
    }
    clock.last = now;
    if (now + tolerance < clock.next) return false;
    clock.next += step * Math.max(1, Math.floor((now + tolerance - clock.next) / step) + 1);
    return true;
  }
  // Orçamento visual: reage a pressão de CPU ou intervalos perdidos, não reduz a frequência do jogo.
  // Histerese evita oscilar a resolução a cada quadro. O fundo de alta definição continua em cache.
  // Em 60/59,94 Hz o limitador de 60 FPS não pode descartar um VSync.
  // Quando o perfil pede uma taxa próxima da nativa, renderiza cada callback.
  function presentationCap(fps, refresh) {
    if (!fps || fps >= refresh * .97) return 0;
    // Uma cadência inteira de VSync evita alternar, por exemplo, 8,3/16,7 ms.
    const divisor = Math.max(1, Math.round(refresh / fps)), aligned = refresh / divisor;
    return Math.abs(aligned - fps) <= 10 ? aligned : fps;
  }
  function renderBudget(b, now, work, gap, target, expectedGap) {
    const ms = 1000 / target;
    b.scale ??= 1; b.changed ??= -Infinity; b.hot ??= 0; b.cool ??= 0;
    const slow = gap > Math.max(expectedGap + 1.5, 1000 / Math.max(1, target - 10));
    const hot = slow || work > ms * .75;
    b.hot = hot ? b.hot + (slow ? 2 : 1) : Math.max(0, b.hot - 1);
    b.cool = !slow && work < ms * .43 ? b.cool + 1 : 0;
    if (b.hot >= 4 && now - b.changed >= 500 && b.scale > .65) {
      b.scale = Math.max(.65, Math.round((b.scale - .12) * 100) / 100);
      b.changed = now; b.hot = 0; b.cool = 0;
    } else if (b.cool >= target * 5 && now - b.changed >= 5000 && b.scale < 1) {
      b.scale = Math.min(1, Math.round((b.scale + .06) * 100) / 100);
      b.changed = now; b.hot = 0; b.cool = 0;
    }
    return b.scale;
  }
  function createView(canvas, opts = {}) {
    const ctx = canvas.getContext('2d');
    const v = {
      canvas, ctx, W: 0, H: 0, dpr: 1, cam: null, model: null, layers: null, crowd: [], sprites: null, q: QUALITY.media, cfg: opts.cfg ? { ...get(), ...opts.cfg } : get(),
      t: 0, last: 0, kickoffs: 0, excite: { home: .25, away: .25 }, mood: { home: 0, away: 0 }, wave: 0, particles: [], smoke: [], rain: [], flashes: [],
      flags: [], focus: { x: 50, y: 50, s: 1 }, names: new Map(), mine: new Set(opts.mine || []), lowDetail: false, dirtyStatic: true, frameClock: {},
      title: opts.title || '', ballTrail: [], perf: { static: 0, park: 0, skipped: 0 }, budget: { scale: 1 }, frameStats: { lastCall: null, samples: [], refresh: 60, work: 0, gap: 0 }, glowSprites: new Map(),
    };
    function setup(model) {
      // Partida nova (outro estádio/semente): a torcida recomeça do zero (chegada, mosaico, ola, bandeirões).
      if (v.model?.seed !== model?.seed) { v.kickoffs = 0; v.mosT = null; v.arrived = false; v.ola = null; v.olaLast = null; v.banderas = []; v.aval = null; v.empty = null; v.atmo = null; v.scuffs = []; v.wearCv = null; }
      v.model = model; v.dirtyStatic = true;
    }
    function resize() {
      const box = canvas.getBoundingClientRect();
      const W = Math.max(120, Math.round(box.width)), H = Math.max(80, Math.round(box.height));
      v.cfg = opts.cfg ? { ...get(), ...opts.cfg } : get(); v.q = QUALITY[quality()] || QUALITY.media;
      // Painéis pequenos (MultiView com 4-5 jogos, celular) ganham menos detalhe automaticamente.
      // No celular a tela é uma só e tem alta densidade (2x-3x): desenha na resolução da tela, sem cortar detalhe.
      const phone = isMobile() && !opts.multi;
      v.lowDetail = !phone && W * H < 170000;
      const phoneDpr = { baixa: 2, media: 2.6, alta: 3, ultra: 3 }[quality()] || 2.6;
      const dpr = Math.min(globalThis.devicePixelRatio || 1, phone ? phoneDpr : v.lowDetail ? Math.min(1.5, v.q.dpr) : v.q.dpr);
      // Câmera de TV: as camadas paradas (estádio, gramado, torcida) são desenhadas com folga de resolução para o zoom
      // não borrar (limitado a 4096 px e menos no celular, para não pesar na memória).
      const lz = v.cfg.tvCamera ? Math.min(phone || opts.multi ? 1.3 : Math.max(1.45, opts.cineZoom || 0), 4096 / (W * dpr), 4096 / (H * dpr)) : 1, ldpr = dpr * Math.max(1, lz);
      if (W === v.W && H === v.H && dpr === v.dpr && ldpr === v.ldpr && !v.dirtyStatic) return;
      v.W = W; v.H = H; v.dpr = dpr; v.ldpr = ldpr; v.deviceDpr = globalThis.devicePixelRatio || 1;
      resizeOutput();
      v.dirtyStatic = true;
    }
    function resizeOutput() {
      const pixelW = Math.round(v.W * v.dpr * v.budget.scale), pixelH = Math.round(v.H * v.dpr * v.budget.scale);
      // Alterar width/height limpa o contexto e realoca o buffer, mesmo se o valor for idêntico.
      if (canvas.width !== pixelW) canvas.width = pixelW;
      if (canvas.height !== pixelH) canvas.height = pixelH;
      v.outputDpr = v.dpr * v.budget.scale;
    }
    // ---------- camadas estáticas (em cache) ----------
    // back: céu, cidade, chão, torres · frames[0/1]: arquibancadas com a torcida parada/pulando · pitch: gramado, pista,
    // placas, bancos e traves · front: coberturas. A cada quadro só o que se move é desenhado por cima.
    function off(w, h) { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; }
    function layer() { const c = off(v.W * v.ldpr, v.H * v.ldpr), g = c.getContext('2d'); g.scale(v.ldpr, v.ldpr); return [c, g]; }
    function buildStatic() {
      v.dirtyStatic = false; v.perf.static++;
      const { W, H, model } = v;
      if (!model) return;
      // Vista aérea (abertura da transmissão): a planta do estádio sai da câmera normal (mesma escala, o entorno
      // vivo não recomeça); só o enquadramento muda.
      v.camGen = (v.camGen || 0) + 1; // camadas do clima (molhado, desgaste) se refazem quando a câmera muda
      v.cam = camera(W, H, v.cfg.zoom);
      v.lights = []; v.horizonY = null;
      v.plan = designStadium(model, v.cam, H);
      if (v.aerial) v.cam = camera(W, H, v.aerial.zoom, v.aerial);
      const [back, b] = layer();
      drawSky(b); drawScenery(b); drawGround(b); drawFacades(b); drawMasts(b, false);
      const [pitch, p] = layer();
      drawPitch(p, v.cam);
      const [front, f] = layer();
      drawRoofs(f);
      v.layers = { back, pitch, front };
      buildCrowdFrames();
      v.flags = buildFlags();
      // Brilho dos refletores: rasterizado uma vez, nunca por quadro. Uma camada a mais, inteira e quase transparente,
      // custava ~9 ms por quadro para compor; agora o brilho vai junto da camada da frente. No jogo de fim de tarde
      // (refletores que acendem durante o jogo) há duas versões da camada da frente, apagada e acesa.
      if (model.time !== 'dia' && model.time !== 'manha' && v.q.glow && v.lights?.length) {
        if (model.time === 'tarde') { const [lit, lc] = layer(); lc.drawImage(front, 0, 0, W, H); drawLights(lc, model); v.layers.frontLit = lit; }
        else drawLights(f, model);
      }
      v.glowSprites.clear();
    }
    // Ponto do anel em volta do campo (metros): lado 0 = lado de lá, 2 = direita, 4 = lado de cá, 6 = esquerda;
    // 1, 3, 5, 7 = cantos (arco). f vai de 0 a 1 ao longo do lado (passa disso = prolonga em linha reta).
    function ringPt(side, f, d) {
      switch (side) {
        case 0: return [f * 105, -d];
        case 1: { const a = -Math.PI / 2 + f * Math.PI / 2; return [105 + Math.cos(a) * d, Math.sin(a) * d]; }
        case 2: return [105 + d, f * 68];
        case 3: { const a = f * Math.PI / 2; return [105 + Math.cos(a) * d, 68 + Math.sin(a) * d]; }
        case 4: return [105 - f * 105, 68 + d];
        case 5: { const a = Math.PI / 2 + f * Math.PI / 2; return [Math.cos(a) * d, 68 + Math.sin(a) * d]; }
        case 6: return [-d, 68 - f * 68];
        default: { const a = Math.PI + f * Math.PI / 2; return [Math.cos(a) * d, Math.sin(a) * d]; }
      }
    }
    // ponto (lado, f, distância em m, altura em m) → tela, com a escala `k` do estádio para caber no painel
    function P(side, f, d, h) { const k = v.plan?.k ?? 1, [x, y] = ringPt(side, f, d * k); return v.cam.p(x / 1.05, y / .68, h * k); }
    /* Modelos de estádio. Cada peça é um trecho do anel com anéis de arquibancada (tiers: distância e altura da
       primeira e da última fileira) e, se tiver, cobertura. Os cantos (lados ímpares) fecham o anel nos estádios-arena. */
    const MODELS = {
      // Arena moderna: anel fechado, três anéis, cobertura em volta, fachada iluminada.
      arena: { ring: true, tiers: [[5, 24, 1, 12], [21, 38, 16, 28], [34, 52, 31, 44]], roof: [7, 58, 49], structure: '#2b3038', masts: false, track: false },
      // Europeu: quatro arquibancadas retas e íngremes coladas no campo, cantos abertos com prédios de serviço.
      europeu: { ring: false, tiers: [[4.5, 19, 1, 12], [16, 32, 15, 27]], roof: [3.5, 34, 31], structure: '#3b3f46', masts: false, track: false, ends: 1 },
      // Clássico: oval de concreto com pista de atletismo, cobertura só no lado de lá, torres de luz.
      classico: { ring: true, tiers: [[13, 36, 1, 13], [33, 56, 17, 31]], roof: [30, 60, 37], roofOnly: [0], structure: '#7b7c80', masts: true, track: true },
      // Popular: lado de lá grande e coberto, cabeceiras baixas sem cobertura, cantos vazios.
      popular: { ring: false, tiers: [[5, 26, 1, 13], [22, 38, 17, 26]], roof: [18, 40, 30], roofOnly: [0], endTiers: [[6, 22, 1, 8]], structure: '#6a6862', masts: true, track: false },
      // Modesto: arquibancada pequena no lado de lá com cobertura simples, alambrado e barrancos.
      modesto: { ring: false, tiers: [[4, 15, .6, 6.5]], roof: [6, 16, 9.5], roofOnly: [0], endTiers: [[5, 11, .4, 3.5]], structure: '#8a8174', masts: true, track: false, small: true },
    };
    function designStadium(m, cam, H) {
      // Os 5 modelos originais ficam exatamente como eram; as outras 15 arquiteturas vêm das fichas modulares.
      const spec = US.spec(m.architecture), base = MODELS[m.architecture];
      const mat = US.MATERIALS[m.material] || null;
      const structure = m.structure || base?.structure || (m.material === 'pintado' || !mat ? shade(blend(m.home?.primary || '#59595f', '#3a3d42', .55), -.15) : mat);
      const arch = { ...spec, ...(base || {}), structure, masts: base ? base.masts : !!spec.masts, track: base ? base.track : !!spec.track };
      // melhorias compradas que aparecem na estrutura: camarotes entre os anéis e fachada iluminada
      const sv = m.services || {};
      if (sv.vip >= 2) arch.cabins = true;
      if (sv.facade >= 2 && (!arch.facade || arch.facade === 'brises')) arch.facade = 'lit';
      // obra na arquibancada: uma cabeceira (ou o lado de cá do canto) vira canteiro, sem torcida, com guindaste
      if (m.works?.stand) arch.building = [...(arch.building || []), (m.seed % 2 ? 2 : 6)]; // do lado oposto ao da torcida visitante
      const sz = m.size || 1, scaleTier = t => [t[0], t[0] + (t[1] - t[0]) * sz, t[2] * sz, t[3] * sz];
      const fit = list => list.slice(0, Math.max(1, m.tiers || list.length)).map(scaleTier);
      // anéis seguintes começam onde o anterior termina (depois da escala)
      const chain = list => { const out = fit(list); for (let i = 1; i < out.length; i++) { const gap = list[i][0] - list[i - 1][1]; out[i] = [out[i - 1][1] + gap, out[i - 1][1] + gap + (list[i][1] - list[i][0]) * sz, out[i - 1][3] + (list[i][2] - list[i - 1][3]) * sz, out[i - 1][3] + (list[i][3] - list[i - 1][3]) * sz]; } return out; };
      const mainTiers = chain(arch.tiers), endTiers = arch.endTiers ? chain(arch.endTiers) : mainTiers;
      const pieces = [], omit = arch.omit || [], grass = arch.grass || [], building = arch.building || [];
      const tiersFor = side => arch.sideTiers?.[side] ? chain(arch.sideTiers[side]) : side % 2 ? (arch.cornerTiers ? chain(arch.cornerTiers) : mainTiers) : side % 4 === 0 ? mainTiers : endTiers;
      const add = (side, f0, f1, tiers) => {
        if (omit.includes(side)) return;
        const span = arch.span?.[side];
        pieces.push({ side, f0: span ? span[0] : f0, f1: span ? span[1] : f1, tiers: side === 4 ? tiers.slice(0, 1) : tiers, grass: grass.includes(side), building: building.includes(side) });
      };
      if (arch.ring) for (let side = 0; side < 8; side++) add(side, 0, 1, tiersFor(side));
      else {
        const ext = arch.small ? -.02 : arch.corners ? 0 : .06; // retas passam um pouco do campo
        add(0, arch.small ? .18 : -ext, arch.small ? .82 : 1 + ext, tiersFor(0));
        for (const side of arch.corners || []) add(side, 0, 1, tiersFor(side));
        if (!(m.architecture === 'modesto' && m.variant === 1)) add(2, arch.small ? .1 : 0, arch.small ? .9 : 1, tiersFor(2));
        add(6, arch.small ? .1 : 0, arch.small ? .9 : 1, tiersFor(6));
        add(4, -ext, 1 + ext, tiersFor(4));
      }
      // Cobertura: [distância da borda, até onde vai, altura]
      let lvl = m.roofLevel ?? (m.roof ? 3 : 0);
      if (lvl > 0 && arch.roofAll) lvl = 3;
      const far = pieces.find(pc => pc.side === 0), farTiers = far ? far.tiers : mainTiers, topT = mainTiers.at(-1);
      const roof = lvl > 0 && arch.roof ? { d0: arch.roof[0], d1: Math.min(arch.roof[1], topT[1] + 3), h: Math.max(topT[3] + 5, arch.roof[2] * Math.min(1, sz + .15)),
        sides: lvl === 1 ? [0] : lvl === 2 ? [0, 1, 7, 2, 6] : [0, 1, 2, 3, 5, 6, 7], type: arch.roofType || (arch.ring && lvl === 3 && !base ? 'ring' : 'flat') } : null;
      if (roof && !arch.ring && lvl < 3) roof.sides = roof.sides.filter(side => side % 2 === 0 || (arch.corners || []).includes(side)); // estádio de retas: sem cantos
      if (roof) roof.sides = roof.sides.filter(side => { const pc = pieces.find(p => p.side === side); return !pc || (!pc.grass && !pc.building); });
      // Escala que faz o lado de lá caber no painel (deixando céu e cidade aparecendo em cima).
      v.plan = { k: 1 };
      const topTier = farTiers.at(-1), roofFar = roof && roof.sides.includes(0) ? roofFor(roof, far) : null;
      const topH = Math.max(topTier[3] + 2.5, roofFar ? roofFar.h + 1 : 0);
      const farTop = Math.min(P(0, .5, topTier[1], topH)[1], P(0, 0, topTier[1], topH)[1]);
      const want = H * (arch.small ? .3 : .11), farLine = cam.p(50, 0)[1];
      const k = farTop < want ? clamp((farLine - want) / (farLine - farTop), .45, 1) : 1;
      return { arch: { ...arch, tiers: farTiers }, pieces, roof, k, name: m.architecture, original: !!base };
    }
    // Cobertura de uma peça: acompanha o anel mais alto daquele lado (setores de alturas diferentes).
    function roofFor(roof, piece) {
      const t = piece?.tiers.at(-1);
      if (!t) return roof;
      return { ...roof, d1: t[1] > roof.d1 ? t[1] + 1 : roof.d1, h: Math.max(roof.h, t[3] + 5) };
    }
    // ---------- céu, cidade e entorno ----------
    function drawSky(b) {
      const { W, H, model: m } = v, night = m.time === 'noite', dusk = m.time === 'tarde', grey = m.weather === 'nublado' || m.weather === 'chuva';
      const g = b.createLinearGradient(0, 0, 0, H * .5);
      if (night) { g.addColorStop(0, '#03050b'); g.addColorStop(1, '#101a2b'); }
      else if (dusk) { g.addColorStop(0, grey ? '#6d6a74' : '#3d5d8a'); g.addColorStop(.55, grey ? '#a7958a' : '#f0a465'); g.addColorStop(1, grey ? '#b9a99a' : '#ffd29a'); }
      else if (m.time === 'manha') { g.addColorStop(0, grey ? '#8a93a0' : '#6aa6dc'); g.addColorStop(.7, grey ? '#c4c6c6' : '#cfe2ef'); g.addColorStop(1, grey ? '#d6d0c6' : '#f6dfb8'); }
      else { g.addColorStop(0, grey ? '#7d8895' : '#3f86d6'); g.addColorStop(1, grey ? '#b8c0c8' : '#a9d3f5'); }
      b.fillStyle = g; b.fillRect(0, 0, W, H);
      const r = rng(m.seed + 11);
      if (night) { b.fillStyle = '#ffffff'; for (let i = 0; i < 90; i++) { b.globalAlpha = .2 + r() * .6; b.fillRect(r() * W, r() * H * .35, 1.2, 1.2); } b.globalAlpha = 1; }
      else for (let i = 0; i < 7; i++) { // nuvens
        const x = r() * W, y = r() * H * .2, w = 60 + r() * 140;
        b.fillStyle = dusk ? 'rgba(255,220,190,.35)' : grey ? 'rgba(235,238,242,.55)' : 'rgba(255,255,255,.55)';
        for (let j = 0; j < 5; j++) { b.beginPath(); b.ellipse(x + j * w / 5, y + Math.sin(j) * 4, w / 4, w / 9, 0, 0, 7); b.fill(); }
      }
    }
    // Horizonte logo acima do topo do lado de lá: a cidade aparece atrás do estádio.
    function horizon() {
      if (v.horizonY != null) return v.horizonY;
      const plan = v.plan, t = plan.arch.tiers.at(-1), rf = plan.roof && plan.roof.sides.includes(0) ? roofFor(plan.roof, plan.pieces.find(pc => pc.side === 0)) : null, roofH = rf ? rf.h + 3 : 0;
      const top = P(0, .5, Math.max(t[1], rf?.d1 || 0), Math.max(t[3] + 2.5, roofH))[1];
      return (v.horizonY = clamp(top + v.H * (plan.arch.small ? .02 : .04), v.H * .1, v.H * .42));
    }
    // Horizonte do entorno (src/living-world.js): morros, água, prédios e o que é próprio do lugar (porto, morro,
    // chaminés, campus, igrejas, ponte, viaduto...). Tudo desenhado com a semente do jogo, uma vez, na camada de fundo.
    function drawScenery(b) {
      const { W, model: m } = v, r = rng(m.seed + 23), y0 = horizon(), night = m.time === 'noite', dusk = m.time === 'tarde';
      const sp = LW.spec(m.scenery), has = f => (sp.special || []).includes(f);
      const far = night ? '#0d1320' : dusk ? '#6b5a66' : '#8396a8', near = night ? '#121a29' : dusk ? '#4b4150' : '#5f6f80';
      const hillPts = [];
      // morros ao fundo (duas camadas)
      if (sp.hills > 0) {
        for (let layerN = 0; layerN < 2; layerN++) {
          b.fillStyle = layerN ? (night ? '#0f1a18' : sp.name === 'serra' ? '#4d6a5a' : sp.name === 'cerrado' ? '#8a8a55' : '#5d7d58') : (night ? '#0b1214' : '#7f97a0');
          b.beginPath(); b.moveTo(0, y0);
          for (let x = 0; x <= W; x += 20) {
            const y = y0 - sp.hills * (layerN ? .6 : 1) * (.4 + .6 * Math.abs(Math.sin(x / (90 + layerN * 40) + m.seed % 7))) - r() * 6;
            b.lineTo(x, y); if (layerN) hillPts.push([x, y]);
          }
          b.lineTo(W, y0 + 4); b.lineTo(0, y0 + 4); b.closePath(); b.fill();
        }
      }
      // casario subindo o morro: casinhas coloridas coladas umas nas outras
      if (has('casario') && hillPts.length) {
        const pal = LW.ROOFS.colorido;
        for (let i = 0; i < 260; i++) {
          const x = r() * W, top = hillPts[Math.min(hillPts.length - 1, Math.round(x / 20))][1], y = top + r() * (y0 - top), w = 4 + r() * 5, h = 3 + r() * 3;
          b.fillStyle = night ? (r() < .35 ? '#ffd58a' : '#1a1f28') : pal[Math.floor(r() * pal.length)]; b.fillRect(x, y - h, w, h);
          if (!night) { b.fillStyle = 'rgba(0,0,0,.18)'; b.fillRect(x, y - 1, w, 1); }
        }
      }
      // água: mar com espuma, rio com margem ou lago
      if (sp.water === 'mar') { b.fillStyle = night ? '#0a1626' : '#2f6f9a'; b.fillRect(0, y0 - 6, W, 10); b.fillStyle = 'rgba(255,255,255,.25)'; for (let i = 0; i < 30; i++) b.fillRect(r() * W, y0 - 5 + r() * 8, 8 + r() * 12, 1); }
      if (sp.water === 'rio') { b.fillStyle = night ? '#0b1a2a' : '#4f86a8'; b.beginPath(); b.moveTo(0, y0 - 2); for (let x = 0; x <= W; x += 30) b.lineTo(x, y0 - 3 - Math.sin(x / 140) * 2); b.lineTo(W, y0 + 3); b.lineTo(0, y0 + 3); b.closePath(); b.fill(); }
      if (sp.water === 'lago') { b.fillStyle = night ? '#0b1a2a' : '#5b93b3'; b.beginPath(); b.ellipse(W * (.25 + r() * .5), y0 - 1, W * .14, 4, 0, 0, 7); b.fill(); }
      // guindastes de porto e pilhas de contêineres na beira do mar
      if (has('guindastes')) {
        for (let i = 0; i < 4; i++) {
          const x = W * (.12 + i * .23 + r() * .05), h = 38 + r() * 14, col = night ? '#2a2f36' : ['#c9462c', '#2f63c0', '#e0b53a'][i % 3];
          b.strokeStyle = col; b.lineWidth = 2.2; b.beginPath(); b.moveTo(x - 7, y0 - 6); b.lineTo(x - 3, y0 - 6 - h); b.lineTo(x + 3, y0 - 6 - h); b.lineTo(x + 7, y0 - 6); b.stroke();
          b.lineWidth = 2.6; b.beginPath(); b.moveTo(x - 16, y0 - 6 - h * .82); b.lineTo(x + 28, y0 - 6 - h * .82); b.stroke();
          if (night) v.lights.push([x, y0 - 6 - h, .35]);
        }
        for (let i = 0; i < 36; i++) { const x = r() * W, st = 1 + Math.floor(r() * 3); for (let j = 0; j < st; j++) { b.fillStyle = night ? '#1b2027' : ['#b4442f', '#2c5aa0', '#3b7a4a', '#d6a23a', '#7d8288'][Math.floor(r() * 5)]; b.fillRect(x, y0 - 6 - (j + 1) * 3, 9, 3); } }
      }
      // prédios (densidade e altura do entorno)
      const tall = sp.tall;
      if (tall > .15) {
        for (let pass = 0; pass < 2; pass++) {
          let x = -10;
          while (x < W) {
            const w = 14 + r() * (pass ? 34 : 26), h = (12 + r() * 70 * tall + (r() < .12 * tall ? 60 * tall : 0)) * (pass ? 1 : .75);
            if (r() > sp.density) { x += w; continue; }
            const top = y0 - h + (pass ? 6 : -4);
            b.fillStyle = pass ? near : far; b.fillRect(x, top, w, y0 - top + 6);
            if (pass && r() < .2) { b.fillRect(x + w * .45, top - 8, 2, 8); }
            if (night || dusk) {
              for (let wy = top + 4; wy < y0 - 2; wy += 5) for (let wx = x + 3; wx < x + w - 3; wx += 4) if (r() < (night ? .32 : .12)) {
                b.fillStyle = night ? (r() < .7 ? '#ffd58a' : '#bfe0ff') : 'rgba(255,230,180,.55)'; b.fillRect(wx, wy, 1.6, 2);
              }
            }
            x += w + (pass ? 2 + r() * 6 : r() * 3);
          }
        }
      }
      // arranha-céus da metrópole
      if (has('torres')) for (let i = 0; i < 5; i++) {
        const x = W * (.08 + r() * .84), w = 16 + r() * 14, h = 110 + r() * 70;
        b.fillStyle = night ? '#0e1522' : dusk ? '#57505e' : '#6d8296'; b.fillRect(x, y0 - h, w, h + 4);
        b.fillStyle = night ? 'rgba(255,210,140,.5)' : 'rgba(255,255,255,.14)'; for (let wy = y0 - h + 5; wy < y0; wy += 6) b.fillRect(x + 2, wy, w - 4, 1.2);
        b.fillStyle = '#ff4a3a'; if (night) b.fillRect(x + w / 2 - 1, y0 - h - 5, 2, 2); b.fillStyle = night ? '#0e1522' : '#6d8296'; b.fillRect(x + w / 2 - .7, y0 - h - 4, 1.4, 4);
      }
      // torres das igrejas do centro histórico
      if (has('igrejas')) for (let i = 0; i < 2; i++) {
        const x = W * (.2 + i * .45 + r() * .1), h = 46 + r() * 16, w = 9;
        b.fillStyle = night ? '#1a1f28' : '#e8e1cf'; b.fillRect(x, y0 - h, w, h); b.fillRect(x + w + 10, y0 - h, w, h); b.fillRect(x - 4, y0 - h * .55, w * 2 + 18, h * .55);
        b.fillStyle = night ? '#121620' : '#7a4b33'; for (const tx of [x, x + w + 10]) { b.beginPath(); b.moveTo(tx - 1, y0 - h); b.lineTo(tx + w / 2, y0 - h - 12); b.lineTo(tx + w + 1, y0 - h); b.fill(); }
      }
      // chaminés com fumaça e galpões de telhado serrilhado
      if (has('chamines')) for (let i = 0; i < 4; i++) {
        const x = W * (.1 + i * .24 + r() * .06), h = 50 + r() * 24;
        b.fillStyle = night ? '#1a1d22' : '#9a5a48'; b.fillRect(x, y0 - h, 6, h);
        b.fillStyle = night ? '#1a1d22' : '#efefef'; b.fillRect(x, y0 - h + 6, 6, 3);
        for (let j = 0; j < 5; j++) { b.fillStyle = night ? 'rgba(120,120,130,.14)' : 'rgba(225,225,228,' + (.45 - j * .07) + ')'; b.beginPath(); b.arc(x + 3 + j * 6, y0 - h - 4 - j * 5, 4 + j * 2, 0, 7); b.fill(); }
      }
      if (has('galpoes')) for (let i = 0; i < 5; i++) {
        const x = W * (.05 + i * .2 + r() * .05), w = 50 + r() * 30, h = 14;
        b.fillStyle = night ? '#141a22' : '#8a9097'; b.fillRect(x, y0 - h, w, h + 4);
        b.fillStyle = night ? '#0f141b' : '#6c737b'; for (let sx = x; sx < x + w - 6; sx += 8) { b.beginPath(); b.moveTo(sx, y0 - h); b.lineTo(sx + 8, y0 - h - 6); b.lineTo(sx + 8, y0 - h); b.fill(); }
      }
      // campus: blocos baixos e a torre do relógio
      if (has('campus')) {
        for (let i = 0; i < 6; i++) { const x = W * (.04 + i * .16), w = 40 + r() * 20; b.fillStyle = night ? '#151c27' : '#c8b9a0'; b.fillRect(x, y0 - 16, w, 18); b.fillStyle = night ? 'rgba(255,210,140,.45)' : 'rgba(60,70,80,.35)'; for (let wx = x + 3; wx < x + w - 3; wx += 5) b.fillRect(wx, y0 - 12, 2, 6); }
        const x = W * (.45 + r() * .1); b.fillStyle = night ? '#151c27' : '#b8a88d'; b.fillRect(x, y0 - 64, 12, 66);
        b.fillStyle = night ? '#ffe7b0' : '#f4f1ea'; b.beginPath(); b.arc(x + 6, y0 - 54, 4, 0, 7); b.fill();
      }
      // ponte estaiada sobre o rio
      if (has('ponte')) {
        const x0 = W * (.15 + r() * .2), x1 = x0 + W * .42, ym = y0 - 8, px = (x0 + x1) / 2;
        b.strokeStyle = night ? '#3a4250' : '#e9ecef'; b.lineWidth = 2.4; b.beginPath(); b.moveTo(x0, ym); b.lineTo(x1, ym); b.stroke();
        b.lineWidth = 3; b.beginPath(); b.moveTo(px, ym + 6); b.lineTo(px, ym - 46); b.stroke();
        b.lineWidth = .8; for (let i = 1; i <= 7; i++) { b.beginPath(); b.moveTo(px, ym - 46 + i * 3); b.lineTo(px - i * (x1 - x0) / 16, ym); b.moveTo(px, ym - 46 + i * 3); b.lineTo(px + i * (x1 - x0) / 16, ym); b.stroke(); }
        if (night) for (let x = x0; x < x1; x += 14) v.lights.push([x, ym - 1, .25]);
      }
      // viaduto da avenida expressa com faróis
      if (has('viaduto')) {
        const y = y0 - 18;
        b.fillStyle = night ? '#1a1f27' : '#a8acb0'; b.fillRect(0, y, W, 5);
        for (let x = 20; x < W; x += 60) b.fillRect(x, y + 5, 5, 18);
        for (let x = r() * 20; x < W; x += 9 + r() * 18) { b.fillStyle = night ? (r() < .5 ? '#fff2c0' : '#ff4a3a') : ['#c8352f', '#f1f1ee', '#2f63c0', '#1d2024'][Math.floor(r() * 4)]; b.fillRect(x, y - 2, night ? 2 : 4, night ? 1.5 : 2); }
      }
      // árvores do lugar: coqueiros, pinheiros, ipês ou copas comuns
      const nTrees = Math.round(sp.trees * 50);
      for (let i = 0; i < nTrees; i++) {
        const x = r() * W, sz = 5 + r() * 9;
        if (has('coqueiros') && i % 2) { b.strokeStyle = night ? '#0f1712' : '#6b5a3c'; b.lineWidth = 1.4; b.beginPath(); b.moveTo(x, y0); b.lineTo(x + 2, y0 - sz * 2.4); b.stroke(); b.fillStyle = night ? '#0b130f' : '#3f7a3a'; for (let j = 0; j < 5; j++) { b.beginPath(); b.ellipse(x + 2 + Math.cos(j * 1.25) * sz * .45, y0 - sz * 2.4 + Math.sin(j * 1.25) * sz * .2, sz * .55, sz * .16, j * 1.25, 0, 7); b.fill(); } continue; }
        if (has('pinheiros') && i % 2) { b.fillStyle = night ? '#0b130f' : '#2d5236'; b.beginPath(); b.moveTo(x - sz * .5, y0); b.lineTo(x, y0 - sz * 2.2); b.lineTo(x + sz * .5, y0); b.fill(); continue; }
        b.fillStyle = night ? '#0b130f' : has('ipes') && i % 3 === 0 ? (i % 2 ? '#e8c23a' : '#d97fb4') : '#355e34';
        b.beginPath(); b.arc(x, y0 - sz * .4, sz, 0, 7); b.fill();
      }
    }
    // Estacionamento atrás das cabeceiras, com as ruas do dia de jogo (src/living-world.js): pátio de asfalto com vagas
    // pintadas, corredores de mão única, rua de cima (entrada) e de baixo (saída), avenida de fora com faixa dupla,
    // placa "P", baía dos ônibus e, com acesso nível 3, a linha e a estação do metrô. Os carros são da simulação.
    function drawParking(b, lay, night) {
      const k = lay.k, G = (x, y, h = 0) => v.cam.p(x / 1.05, y / .68, h);
      const quad = pts => { b.beginPath(); pts.forEach((pt, i) => i ? b.lineTo(pt[0], pt[1]) : b.moveTo(pt[0], pt[1])); b.closePath(); };
      const rect = (xa, xb, ya, yb) => quad([G(xa, ya), G(xb, ya), G(xb, yb), G(xa, yb)]);
      const asphalt = night ? '#171b21' : '#4a4e53', road = night ? '#121519' : '#3c3f43', paint = night ? 'rgba(255,255,255,.16)' : 'rgba(255,255,255,.62)';
      for (const lot of lay.lots) {
        const X = u => lot.x0 + lot.dir * u, inner = X(-4.6 * k), outerX = lot.road + lot.dir * 3.2 * k;
        // pátio (com a faixa de serviço junto da esplanada) e as duas ruas do pátio
        b.fillStyle = asphalt; rect(inner, X(lot.depth + 2.4 * k), -.6, lot.y1 + 2.6); b.fill();
        b.strokeStyle = night ? '#2c323a' : '#b9b6ac'; b.lineWidth = 1.5; b.stroke();
        // avenida de fora: duas faixas com a linha amarela no meio
        b.fillStyle = road; rect(lot.road - lot.dir * 2.6 * k, outerX, -12, 100); b.fill();
        b.strokeStyle = night ? 'rgba(230,190,60,.4)' : '#e3b93a'; b.lineWidth = 1.2; const m0 = G(lot.road, -12), m1 = G(lot.road, 100); b.beginPath(); b.moveTo(m0[0], m0[1]); b.lineTo(m1[0], m1[1]); b.stroke();
        // ligação da avenida com as ruas do pátio
        b.fillStyle = road; rect(X(lot.depth), lot.road, -.6, 2.4); b.fill(); rect(X(lot.depth), lot.road, lot.y1 - .2, lot.y1 + 2.6); b.fill();
        // faixas das vagas
        b.strokeStyle = paint; b.lineWidth = 1;
        let u = 1.5 * k;
        for (let row = 0; row < lot.rows; row++) {
          for (const half of [0, 1]) {
            const a = u + half * 5.2 * k, z = a + 5.2 * k;
            for (let y = lot.y0 + 1; y <= lot.y1 - 1 + .01; y += lot.stall) { const p1 = G(X(a), y), p2 = G(X(z), y); b.beginPath(); b.moveTo(p1[0], p1[1]); b.lineTo(p2[0], p2[1]); b.stroke(); }
          }
          u += 10.4 * k + 6.5 * k;
        }
        // setas de mão única nos corredores (descendo)
        b.fillStyle = paint;
        for (const ax of lot.aisles) for (const y of [14, 34, 54]) { const t = G(ax, y + 1.6), l = G(ax - .7 * k, y), rr = G(ax + .7 * k, y); b.beginPath(); b.moveTo(t[0], t[1]); b.lineTo(l[0], l[1]); b.lineTo(rr[0], rr[1]); b.fill(); }
        // placa azul "P" na entrada
        const sp = G(X(lot.depth + 1.2 * k), -1.5), sz = Math.max(8, 2.6 * k * sp[2] * v.cam.m);
        b.fillStyle = '#5d636b'; b.fillRect(sp[0] - 1, sp[1] - sz * 1.9, 2, sz * 1.9);
        b.fillStyle = '#1f5fc4'; b.fillRect(sp[0] - sz / 2, sp[1] - sz * 2.6, sz, sz);
        b.strokeStyle = '#fff'; b.lineWidth = 1; b.strokeRect(sp[0] - sz / 2 + 1, sp[1] - sz * 2.6 + 1, sz - 2, sz - 2);
        b.fillStyle = '#fff'; b.font = '900 ' + Math.round(sz * .72) + 'px system-ui, sans-serif'; b.textAlign = 'center'; b.textBaseline = 'middle'; b.fillText('P', sp[0], sp[1] - sz * 2.1);
        if (night) { b.fillStyle = 'rgba(255,214,140,.1)'; rect(inner, X(lot.depth), lot.y0, lot.y1); b.fill(); for (const y of [10, 34, 58]) v.lights.push([...G(X(lot.depth * .5), y, 9).slice(0, 2), .45]); }
      }
      // metrô: trilhos ao lado da avenida e a estação com o "M"
      if (lay.metro) {
        const mx = lay.metro.x;
        b.fillStyle = night ? '#1b1f25' : '#8c8a84'; rect(mx - 1.8 * k, mx + 1.8 * k, -60, 140); b.fill();
        b.strokeStyle = night ? '#4a515c' : '#5d6168'; b.lineWidth = 1;
        for (const o of [-.75, .75]) { const a = G(mx + o * k, -60), z = G(mx + o * k, 140); b.beginPath(); b.moveTo(a[0], a[1]); b.lineTo(z[0], z[1]); b.stroke(); }
        b.fillStyle = night ? '#2a313b' : '#cfd3d8'; rect(mx - 4.6 * k, mx - 2 * k, lay.metro.stop - 9, lay.metro.stop + 9); b.fill();
        const pt = G(mx - 3.3 * k, lay.metro.stop - 9, 0), h2 = Math.max(7, 3 * k * pt[2] * v.cam.m);
        b.fillStyle = '#2a63c6'; b.fillRect(pt[0] - h2 * .6, pt[1] - h2 * 2.2, h2 * 1.2, h2 * 1.2);
        b.fillStyle = '#fff'; b.font = '900 ' + Math.round(h2 * .9) + 'px system-ui, sans-serif'; b.textAlign = 'center'; b.textBaseline = 'middle'; b.fillText('M', pt[0], pt[1] - h2 * 1.6);
      }
    }
    // Entorno do estádio em perspectiva: quarteirões, telhados, ruas com postes, árvores e estacionamento.
    // Só aparece onde a arquibancada não cobre (vãos, cantos, estádios pequenos).
    function drawGround(b) {
      const { W, H, model: m } = v, y0 = horizon(), night = m.time === 'noite', dusk = m.time === 'tarde';
      const sp = LW.spec(m.scenery), rural = !!sp.rural, roofPal = LW.ROOFS[sp.roofs] || LW.ROOFS.misto, red = sp.ground === 'terra';
      const g = b.createLinearGradient(0, y0, 0, H);
      g.addColorStop(0, night ? '#10151c' : red ? '#a8885a' : rural ? '#6f8a5e' : '#75797a'); g.addColorStop(1, night ? '#0a0d11' : red ? '#8a5f3c' : rural ? '#4f6b44' : '#4a4f50');
      b.fillStyle = g; b.fillRect(0, y0, W, H - y0);
      const r = rng(m.seed + 41);
      // faixas de profundidade (mais finas perto do horizonte)
      let y = y0 + 1, band = 3;
      while (y < H) {
        const k = (y - y0) / Math.max(1, H - y0), bh = band;
        // rua
        b.fillStyle = night ? '#07090c' : '#3c3f42'; b.fillRect(0, y + bh * .78, W, Math.max(1, bh * .16));
        if (night) { b.fillStyle = 'rgba(255,196,110,.75)'; for (let x = r() * 30; x < W; x += 26 + k * 40) b.fillRect(x, y + bh * .72, 1.4 + k * 2, 1.4 + k * 2); }
        // quarteirões: casas e prédios baixos com telhado
        let x = -r() * 20;
        while (x < W) {
          const w = (6 + r() * 16) * (1 + k * 5), h = bh * (.45 + r() * .35);
          if (rural && r() < .6) { b.fillStyle = night ? '#0c1410' : r() < .5 ? '#3f6a3a' : '#57804a'; b.beginPath(); b.arc(x + w / 2, y + bh * .5, Math.min(w, bh) * .45, 0, 7); b.fill(); }
          else if (r() < .1 + sp.trees * .3) { b.fillStyle = night ? '#0d130f' : red ? '#6f7a3a' : '#4b7a44'; b.beginPath(); b.arc(x + w / 2, y + bh * .55, Math.min(w, bh) * .38, 0, 7); b.fill(); }
          else if (r() < .1 && !rural) { // estacionamento
            b.fillStyle = night ? '#14181d' : '#5b5f63'; b.fillRect(x, y + bh * .2, w, bh * .55);
            for (let cx = x + 2; cx < x + w - 2; cx += 3 + k * 4) { b.fillStyle = ['#c43b3b', '#e8e8e8', '#2e5aa8', '#222', '#9aa1a8'][Math.floor(r() * 5)]; b.fillRect(cx, y + bh * .3, 1.5 + k * 2.4, 1 + k * 1.6); }
          } else {
            const roof = night ? '#151b24' : blend(roofPal[Math.floor(r() * roofPal.length)], rural ? '#5f7a52' : '#6b6f70', sp.roofs === 'colorido' ? .15 : .45);
            b.fillStyle = shade(roof, -.25); b.fillRect(x, y + bh * .75 - h, w, h);              // fachada
            b.fillStyle = roof; b.fillRect(x - .5, y + bh * .75 - h - bh * .14, w + 1, bh * .16);  // telhado
            if (night) for (let wy = y + bh * .75 - h + 2; wy < y + bh * .7; wy += 3 + k * 3) for (let wx = x + 1.5; wx < x + w - 2; wx += 3 + k * 4) if (r() < .3) { b.fillStyle = r() < .75 ? '#ffcf7a' : '#a9d4ff'; b.fillRect(wx, wy, 1 + k, 1 + k); }
          }
          x += w + 1 + r() * 3;
        }
        y += bh; band = Math.min(70, band * 1.35 + 1);
      }
      if (dusk) { b.fillStyle = 'rgba(255,150,70,.07)'; b.fillRect(0, y0, W, H - y0); }
      // terreno do estádio: esplanada, muro e árvores em volta
      const plan = v.plan, outer = Math.max(...plan.pieces.flatMap(pc => pc.tiers.map(t => t[1])), plan.roof?.d1 || 0) + 8;
      const ringPoly = d => { const pts = []; for (let side = 0; side < 8; side++) for (let i = 0; i <= (side % 2 ? 6 : 1); i++) pts.push(P(side, i / (side % 2 ? 6 : 1), d, 0)); return pts; };
      const acc = m.access ?? 1, plaza = outer + [3, 8, 13, 15][acc];
      b.fillStyle = night ? '#1a1f26' : acc ? (rural ? '#8b8a7e' : '#9a968c') : (rural ? '#6f7a5e' : '#7d7a72'); poly(b, ringPoly(plaza)); b.fill();
      b.strokeStyle = night ? '#2a3038' : '#6e6a62'; b.lineWidth = 2; poly(b, ringPoly(plaza)); b.stroke();
      if (acc >= 2) { // esplanada com piso desenhado
        b.strokeStyle = night ? 'rgba(255,255,255,.04)' : 'rgba(255,255,255,.18)'; b.lineWidth = 1;
        for (let d = outer + 2; d < plaza - 1; d += 2.5) { poly(b, ringPoly(d)); b.stroke(); }
      }
      // dia de jogo: planta do entorno (ruas, vagas, portões) e a simulação; a mesma enquanto a geometria não muda
      const sv = m.services || {}, lay = LW.layout({ plaza, outer, k: v.plan.k, acc, tickets: sv.tickets, food: sv.food, museum: sv.museum, works: m.works && !m.works.stand ? m.works.key : null }), wkey = [plaza, outer, v.plan.k.toFixed(3), acc, m.seed, sv.tickets, sv.food, sv.museum, m.works?.key].join(':');
      if (!v.world || v.world.key !== wkey) v.world = { key: wkey, lay, sim: null, park: null };
      else v.world.lay = lay;
      if (acc >= 1) drawParking(b, v.world.sim?.lay || lay, night);
      const rt = rng(m.seed + 51);
      for (let i = 0; i < 10 + acc * 8; i++) { const side = [0, 1, 7, 2, 6][i % 5], pt = P(side, rt(), plaza - 3 + rt() * 3, 0), s2 = 3 + 4 * pt[2]; b.fillStyle = night ? '#0c140f' : '#3f6d3a'; b.beginPath(); b.arc(pt[0], pt[1] - s2 * .6, s2, 0, 7); b.fill(); }
    }
    // Fachada atrás de cada arquibancada coberta (liga o telhado à estrutura) e a casca externa da arena.
    // Acabamento pela ficha da arquitetura: brises (padrão), tijolo, vidro ou iluminada (cor do clube à noite).
    function drawFacades(b) {
      const plan = v.plan, roof = plan.roof, night = v.model.time === 'noite';
      const facade = plan.arch.facade || (plan.name === 'arena' ? 'lit' : 'brises');
      const struct = shade(facade === 'brick' ? '#7a3d30' : plan.arch.structure, night ? -.5 : 0);
      for (const piece of plan.pieces) {
        if (piece.side === 4 || piece.side === 3 || piece.side === 5) continue;
        if (piece.building) { drawCrane(b, piece); continue; }
        if (piece.grass) continue;
        const covered = roof && roof.sides.includes(piece.side), rf = covered ? roofFor(roof, piece) : null, t = piece.tiers.at(-1);
        const d = covered ? rf.d1 : t[1], hTop = covered ? rf.h + 3 : t[3] + 2.5;
        const n = piece.side % 2 ? 4 : 12;
        for (let i = 0; i < n; i++) {
          const fa = mix(piece.f0, piece.f1, i / n), fb = mix(piece.f0, piece.f1, (i + 1) / n);
          const q = [P(piece.side, fa, d, 0), P(piece.side, fb, d, 0), P(piece.side, fb, d, hTop), P(piece.side, fa, d, hTop)];
          if (facade === 'glass') {
            const g = b.createLinearGradient(0, Math.min(q[2][1], q[3][1]), 0, Math.max(q[0][1], q[1][1]));
            g.addColorStop(0, night ? '#0d1826' : '#9fc2dc'); g.addColorStop(1, night ? '#121c2a' : '#56708a');
            b.fillStyle = g;
          } else b.fillStyle = shade(struct, i % 2 ? -.08 : -.02);
          poly(b, q); b.fill();
          // pilares e janelas/brises/tijolos da fachada
          b.strokeStyle = facade === 'glass' ? 'rgba(20,26,34,.55)' : 'rgba(0,0,0,.28)'; b.lineWidth = 1; b.beginPath(); b.moveTo(q[0][0], q[0][1]); b.lineTo(q[3][0], q[3][1]); b.stroke();
          const rows = facade === 'lit' ? 5 : facade === 'brick' ? 7 : facade === 'glass' ? 4 : 3;
          for (let rr = 1; rr <= rows; rr++) {
            const a = lerp2(q[0], q[3], rr / (rows + 1)), z = lerp2(q[1], q[2], rr / (rows + 1));
            b.strokeStyle = facade === 'brick' ? (night ? 'rgba(0,0,0,.35)' : 'rgba(40,16,10,.35)')
              : facade === 'glass' ? (night ? 'rgba(255,214,150,.4)' : 'rgba(255,255,255,.3)')
              : night ? (facade === 'lit' ? alpha(v.model.home.primary, .7) : 'rgba(255,215,140,.35)') : 'rgba(255,255,255,.12)';
            b.lineWidth = night && facade !== 'brick' ? 1.6 : 1; b.beginPath(); b.moveTo(a[0], a[1]); b.lineTo(z[0], z[1]); b.stroke();
          }
          if (facade === 'brick' && i % 3 === 1) { // janelas em arco do estádio de tijolo
            const w = lerp2(lerp2(q[0], q[1], .5), lerp2(q[3], q[2], .5), .35), size = Math.max(1.5, Math.abs(q[1][0] - q[0][0]) * .16);
            b.fillStyle = night ? 'rgba(255,205,130,.75)' : 'rgba(30,22,20,.55)'; b.beginPath(); b.arc(w[0], w[1], size, Math.PI, 0); b.lineTo(w[0] + size, w[1] + size * 1.4); b.lineTo(w[0] - size, w[1] + size * 1.4); b.fill();
          }
        }
      }
    }
    // Setor em obras: esqueleto de concreto + guindaste de torre atrás dele.
    function drawCrane(b, piece) {
      const night = v.model.time === 'noite', t = piece.tiers.at(-1), side = piece.side;
      const base = P(side, mix(piece.f0, piece.f1, .7), t[1] + 6, 0), h = t[3] + 26, top = P(side, mix(piece.f0, piece.f1, .7), t[1] + 6, h);
      const lw = Math.max(1.5, v.cam.wn / 420);
      b.strokeStyle = night ? '#6b5a20' : '#e2b021'; b.lineWidth = lw * 1.6;
      b.beginPath(); b.moveTo(base[0], base[1]); b.lineTo(top[0], top[1]); b.stroke();
      // treliça da torre
      b.lineWidth = lw * .5;
      for (let i = 0; i < 8; i++) { const a = lerp2(base, top, i / 8), z = lerp2(base, top, (i + 1) / 8); b.beginPath(); b.moveTo(a[0] - lw * 2, a[1]); b.lineTo(z[0] + lw * 2, z[1]); b.stroke(); }
      // lança (sobre a arquibancada) e contralança com contrapeso
      const jib = P(side, mix(piece.f0, piece.f1, .3), Math.max(2, t[0] - 2), h), back = P(side, mix(piece.f0, piece.f1, .86), t[1] + 12, h);
      b.lineWidth = lw * 1.2; b.beginPath(); b.moveTo(back[0], back[1]); b.lineTo(jib[0], jib[1]); b.stroke();
      b.fillStyle = night ? '#2a2c30' : '#4b4f55'; b.fillRect(back[0] - lw * 3, back[1], lw * 6, lw * 4);
      b.fillStyle = night ? '#6b5a20' : '#e2b021'; b.fillRect(top[0] - lw * 2.5, top[1] + lw * 2, lw * 5, lw * 4); // cabine
      const hook = lerp2(top, jib, .7);
      b.strokeStyle = 'rgba(30,30,30,.7)'; b.lineWidth = .8; b.beginPath(); b.moveTo(hook[0], hook[1]); b.lineTo(hook[0], hook[1] + (base[1] - top[1]) * .45); b.stroke();
      if (night) v.lights.push([top[0], top[1] - 2, .6]);
    }
    function drawMasts(c, nearSide) {
      if (!v.plan.arch.masts) return;
      const night = v.model.time === 'noite';
      for (const [side, f] of [[7, .5], [1, .5], [3, .5], [5, .5]]) {
        const isNear = side === 3 || side === 5;
        if (isNear !== nearSide) continue;
        const weak = (v.model.lights ?? 2) === 0, d = v.plan.arch.small ? 18 : 46, base = P(side, f, d, 0), top = P(side, f, d, (v.plan.arch.small ? 26 : 62) * (weak ? .62 : 1));
        c.strokeStyle = night ? '#1b2027' : '#5d6168'; c.lineWidth = Math.max(2, v.cam.wn / 260);
        c.beginPath(); c.moveTo(base[0], base[1]); c.lineTo(top[0], top[1]); c.stroke();
        const w = v.cam.wn * .045 * top[2] * (weak ? .6 : 1), h = w * .55;
        c.fillStyle = '#20252c'; c.fillRect(top[0] - w / 2, top[1] - h, w, h);
        c.fillStyle = night ? '#fffbe8' : '#d6dbe0';
        for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) c.fillRect(top[0] - w / 2 + 2 + i * (w - 4) / 4, top[1] - h + 2 + j * (h - 4) / 2, (w - 4) / 4 - 1.5, (h - 4) / 2 - 1.5);
        v.lights.push([top[0], top[1] - h / 2, 1.4]);
      }
    }
    // ---------- arquibancadas + torcida (dois quadros) ----------
    function buildCrowdFrames() {
      const { W, H, ldpr: dpr, model: m, plan } = v, q = v.q, cfg = v.cfg;
      const density = clamp(cfg.crowdDensity, 0, 1) * q.crowd;
      const night = m.time === 'noite';
      const skin = ['#f1c9a5', '#d9a77f', '#b07d56', '#8a5a3c', '#5e3b27'];
      const mosaic = cfg.mosaics && m.big;
      v.lights = v.lights || [];
      // segmentos de todas as peças, do fundo para a frente (lado de lá → cantos → cabeceiras → lado de cá)
      const segs = [];
      for (const piece of plan.pieces) {
        const corner = piece.side % 2 === 1;
        const len = corner ? Math.PI / 2 * 30 : (piece.side % 4 === 0 ? 105 : 68) * (piece.f1 - piece.f0);
        const n = Math.max(2, Math.ceil(len / (v.lowDetail ? 11 : 7)));
        for (let i = 0; i < n; i++) {
          const fa = mix(piece.f0, piece.f1, i / n), fb = mix(piece.f0, piece.f1, (i + 1) / n);
          const mid = ringPt(piece.side, (fa + fb) / 2, piece.tiers[0][0]);
          segs.push({ piece, fa, fb, depth: mid[1] / .68, i, n });
        }
      }
      segs.sort((a, b) => a.depth - b.depth);
      // setor visitante: um pedaço de uma cabeceira (ou de um canto da arena)
      const awaySide = m.seed % 2 ? 6 : 2;
      const isAway = s => s.piece.side === awaySide && ((s.fa + s.fb) / 2 > (awaySide === 6 ? .58 : .08)) && ((s.fa + s.fb) / 2 < (awaySide === 6 ? .92 : .42));
      const frames = [off(W * dpr, H * dpr), off(W * dpr, H * dpr)]; // dpr aqui = resolução das camadas (v.ldpr)
      v.sectors = []; v.gaps = null; v.bannerRects = [];
      // mosaico: o texto vira uma máscara e cada torcedor do anel de cima levanta o cartão da cor certa
      const farPiece = plan.pieces.find(pc => pc.side === 0);
      // Com cobertura do lado de lá, a beirada esconde o anel de cima: o mosaico vai para o anel de baixo (sempre à vista).
      const roofedFar = Boolean(plan.roof && plan.roof.sides.includes(0)), farTop = farPiece ? (roofedFar && farPiece.tiers.length > 1 ? 0 : farPiece.tiers.length - 1) : -1;
      let card = null;
      if (mosaic && farPiece && m.mosaic) {
        const [d0, d1, h0, h1] = farPiece.tiers[farTop];
        const box = [P(0, .2, d0, h0), P(0, .8, d0, h0), P(0, .8, d1, h1), P(0, .2, d1, h1)];
        const roofed = roofedFar && farTop === farPiece.tiers.length - 1; // anel único coberto: a beirada esconde o topo
        const x0 = Math.min(...box.map(p => p[0])), x1 = Math.max(...box.map(p => p[0])), y0 = Math.min(...box.map(p => p[1])), y1 = Math.max(...box.map(p => p[1]));
        const mw = Math.ceil(W), mh = Math.ceil(H), mk = off(mw, mh), mc = mk.getContext('2d');
        let size = (y1 - y0) * (roofed ? .47 : .8); mc.font = '900 ' + size + 'px system-ui, sans-serif';
        const tw = mc.measureText(m.mosaic).width; if (tw > (x1 - x0) * .96) { size *= (x1 - x0) * .96 / tw; mc.font = '900 ' + size + 'px system-ui, sans-serif'; }
        mc.fillStyle = '#fff'; mc.textAlign = 'center'; mc.textBaseline = 'middle'; mc.fillText(m.mosaic, (x0 + x1) / 2, y0 + (y1 - y0) * (roofed ? .73 : .54));
        const data = mc.getImageData(0, 0, mw, mh).data;
        const base = m.home.primary, ink = Math.abs(luma(m.home.primary) - luma(m.home.secondary)) > .28 ? m.home.secondary : luma(base) > .5 ? '#111418' : '#f4f4f2';
        card = (x, y) => { const xi = Math.round(x), yi = Math.round(y); return xi >= 0 && yi >= 0 && xi < mw && yi < mh && data[(yi * mw + xi) * 4 + 3] > 110 ? ink : base; };
      }
      const struct = shade(plan.arch.structure, night ? -.55 : 0);
      let mos = null;
      if (card) {
        const lay = () => { const cv = off(W * dpr, H * dpr), cx = cv.getContext('2d'); cx.scale(dpr, dpr); return [cv, cx]; };
        const [bc, bx] = lay(), [fc, fx] = lay();
        mos = { base: bx, full: fx, box: [Infinity, Infinity, -Infinity, -Infinity] };
        v.mosaic = { base: bc, full: fc, box: mos.box };
      } else v.mosaic = null;
      for (let f = 0; f < 2; f++) {
        const c = frames[f].getContext('2d'); c.scale(dpr, dpr);
        const rr = rng(m.seed + 7);
        // paredes laterais das peças soltas (fecham os vãos com estrutura)
        if (!plan.arch.ring) for (const piece of plan.pieces) for (const fEdge of [piece.f0, piece.f1]) {
          if (piece.side === 4) continue;
          const t = piece.tiers.at(-1), t0 = piece.tiers[0];
          const pts = [P(piece.side, fEdge, t0[0], 0), P(piece.side, fEdge, t0[0], t0[2]), P(piece.side, fEdge, t[1], t[3] + 2), P(piece.side, fEdge, t[1], 0)];
          c.fillStyle = shade(struct, -.12); poly(c, pts); c.fill();
          c.strokeStyle = 'rgba(0,0,0,.25)'; c.lineWidth = 1; c.stroke();
        }
        for (const s of segs) {
          const { piece, fa, fb } = s, away = isAway(s), side = piece.side;
          const kind = side === 0 || side === 1 || side === 7 ? 'far' : side === 4 || side === 3 || side === 5 ? 'near' : 'end';
          const grassy = piece.grass, works = piece.building;
          piece.tiers.forEach(([d0, d1, h0, h1], t) => {
            // muro da frente (até o chão) ou faixa de LED entre anéis; barranco não tem muro
            if (t === 0 && grassy) { c.fillStyle = night ? '#1b2414' : '#6b5a3c'; poly(c, [P(side, fa, d0, 0), P(side, fb, d0, 0), P(side, fb, d0, h0), P(side, fa, d0, h0)]); c.fill(); }
            else if (t === 0) { c.fillStyle = shade(struct, -.25); poly(c, [P(side, fa, d0, 0), P(side, fb, d0, 0), P(side, fb, d0, h0), P(side, fa, d0, h0)]); c.fill(); }
            else {
              const [pd0, pd1, ph0, ph1] = piece.tiers[t - 1];
              // concurso entre anéis (parede escura com acessos)
              const conc = [P(side, fa, pd1, ph1), P(side, fb, pd1, ph1), P(side, fb, d0, h0 - 3), P(side, fa, d0, h0 - 3)];
              c.fillStyle = shade(struct, -.35); poly(c, conc); c.fill();
              void pd0; void ph0;
              // camarotes: faixa de vidro entre os anéis (acesa à noite)
              if (plan.arch.cabins && t === 1 && !works && (kind === 'far' || kind === 'end')) {
                const top = lerp2(conc[3], conc[0], .2), top2 = lerp2(conc[2], conc[1], .2), bot = lerp2(conc[3], conc[0], .85), bot2 = lerp2(conc[2], conc[1], .85);
                const panes = 3;
                for (let k = 0; k < panes; k++) {
                  const u0 = (k + .08) / panes, u1 = (k + .92) / panes;
                  c.fillStyle = night ? (rr() < .8 ? 'rgba(255,214,150,.8)' : 'rgba(170,205,255,.7)') : 'rgba(150,185,210,.75)';
                  poly(c, [lerp2(top, top2, u0), lerp2(top, top2, u1), lerp2(bot, bot2, u1), lerp2(bot, bot2, u0)]); c.fill();
                }
              }
              const led = [P(side, fa, d0, h0 - 3), P(side, fb, d0, h0 - 3), P(side, fb, d0, h0), P(side, fa, d0, h0)];
              c.fillStyle = night ? '#07090d' : '#14181e'; poly(c, led); c.fill();
              c.fillStyle = alpha(s.i % 2 ? m.home.primary : v.cfg.accent, night ? .85 : .55);
              const l2 = [lerp2(led[0], led[3], .35), lerp2(led[1], led[2], .35), lerp2(led[1], led[2], .7), lerp2(led[0], led[3], .7)]; poly(c, l2); c.fill();
            }
            // degraus (cadeiras)
            const seat = grassy ? (s.i % 2 ? '#6f9a48' : '#679143') : works ? '#a9a59c' : away ? '#4b5058' : seatColor(t, s.i, side);
            const surf = [P(side, fa, d1, h1), P(side, fb, d1, h1), P(side, fb, d0, h0), P(side, fa, d0, h0)];
            c.fillStyle = shade(seat, night ? -.6 : grassy ? -.1 : -.3); poly(c, surf); c.fill();
            // fileiras
            const front = [P(side, fa, d0, h0), P(side, fb, d0, h0)], backE = [P(side, fa, d1, h1), P(side, fb, d1, h1)];
            const depthPx = Math.hypot(lerp2(front[0], front[1], .5)[0] - lerp2(backE[0], backE[1], .5)[0], lerp2(front[0], front[1], .5)[1] - lerp2(backE[0], backE[1], .5)[1]);
            const rows = clamp(Math.round(depthPx / 3.4), 2, Math.round((d1 - d0) / .85));
            c.strokeStyle = grassy ? 'rgba(60,45,25,.16)' : 'rgba(0,0,0,.22)'; c.lineWidth = .8;
            const order = [];
            for (let r = 0; r < rows; r++) {
              const qr = (r + .5) / rows, a = P(side, fa, mix(d0, d1, qr), mix(h0, h1, qr)), bq = P(side, fb, mix(d0, d1, qr), mix(h0, h1, qr));
              order.push({ qr, a, bq, y: (a[1] + bq[1]) / 2 });
              c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(bq[0], bq[1]); c.stroke();
            }
            // escadas (acessos) a cada segmento
            if (s.i % 3 === 0 && !grassy) { c.strokeStyle = 'rgba(210,210,210,.28)'; c.lineWidth = 1.2; const a = P(side, fa, d0, h0), z = P(side, fa, d1, h1); c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(z[0], z[1]); c.stroke(); }
            // parapeito de trás do último anel
            if (works) { // obra: andaimes sobre os degraus crus e faixa zebrada no muro
              c.strokeStyle = night ? 'rgba(120,120,120,.45)' : 'rgba(70,70,70,.55)'; c.lineWidth = .9; c.beginPath();
              for (let k = 0; k <= 3; k++) { const a = lerp2(surf[3], surf[2], k / 3), z = lerp2(surf[0], surf[1], k / 3); c.moveTo(a[0], a[1]); c.lineTo(z[0], z[1] - 6); }
              for (let k = 1; k < 4; k++) { const a = lerp2(surf[3], surf[0], k / 4), z = lerp2(surf[2], surf[1], k / 4); c.moveTo(a[0], a[1] - 3); c.lineTo(z[0], z[1] - 3); }
              c.stroke();
              if (t === 0) { const w0 = P(side, fa, d0, h0 * .5), w1 = P(side, fb, d0, h0 * .5); c.strokeStyle = s.i % 2 ? '#f08a1c' : '#f4f4f0'; c.lineWidth = 2.2; c.beginPath(); c.moveTo(w0[0], w0[1]); c.lineTo(w1[0], w1[1]); c.stroke(); }
            }
            if (t === piece.tiers.length - 1 && !grassy && !works) {
              c.fillStyle = struct; poly(c, [P(side, fa, d1, h1), P(side, fb, d1, h1), P(side, fb, d1, h1 + 2.5), P(side, fa, d1, h1 + 2.5)]); c.fill();
            }
            // torcida
            const pal = away ? [m.away.primary, m.away.primary, m.away.secondary, m.away.tertiary] : [m.home.primary, m.home.primary, m.home.secondary, m.home.tertiary];
            const fill = (away ? clamp(m.awayShare * 6.5, .25, .95) : clamp(m.occupancy * 1.04, .03, 1)) * (grassy ? .55 : 1);
            order.sort((x, y) => x.y - y.y);
            if (!works) for (const row of order) {
              const width = Math.hypot(row.bq[0] - row.a[0], row.bq[1] - row.a[1]);
              const size = clamp(depthPx / rows * .78, 1.1, 9);
              const n = Math.max(1, Math.floor(width / (size * 1.2) * (.55 + density * .45)));
              const holds = card && side === 0 && !away && t === farTop;
              for (let i = 0; i < n; i++) {
                const seated = rr() <= fill * (.6 + density * .4);
                if (!seated && !holds) continue;
                const u = (i + .5) / n, x = mix(row.a[0], row.bq[0], u) + (rr() - .5) * size * .35, y = mix(row.a[1], row.bq[1], u);
                let color = pal[Math.floor(rr() * pal.length)];
                if (rr() < .12) color = rr() < .5 ? '#f3f3f3' : '#24262b';
                // Mosaico: o cartão de cada um vai para camadas à parte (cor de base e desenho), mostradas em etapas.
                if (holds && f === 0) {
                  const ink = card(x, y - size * .1);
                  for (const [layer, col] of [[mos.base, m.home.primary], [mos.full, ink]]) { layer.fillStyle = night ? shade(col, -.3) : col; layer.fillRect(x - size * .55, y - size * .8, size * 1.1, size * 1.25); }
                  mos.box[0] = Math.min(mos.box[0], x - size); mos.box[1] = Math.min(mos.box[1], y - size); mos.box[2] = Math.max(mos.box[2], x + size); mos.box[3] = Math.max(mos.box[3], y + size);
                }
                if (!seated) continue;
                const jump = f === 1 ? size * (.3 + rr() * .6) : 0, yy = y - jump;
                c.fillStyle = night ? shade(color, -.3) : color;
                c.fillRect(x - size * .45, yy - size * .25, size * .9, size * .9);
                c.fillStyle = night ? shade(skin[(i + s.i) % 5], -.35) : skin[(i * 7 + s.i * 3) % 5];
                c.beginPath(); c.arc(x, yy - size * .5, size * .3, 0, 7); c.fill();
                if (f === 1 && rr() < .4) { c.fillRect(x - size * .6, yy - size * 1.1, size * .2, size * .55); c.fillRect(x + size * .42, yy - size * 1.1, size * .2, size * .55); }
              }
            }
            if (t === 0 && plan.arch.fence && !works) { // alambrado na frente da arquibancada
              const a0 = P(side, fa, d0 - .4, h0), a1 = P(side, fb, d0 - .4, h0), b0 = P(side, fa, d0 - .4, h0 + 3), b1 = P(side, fb, d0 - .4, h0 + 3);
              c.strokeStyle = night ? 'rgba(150,160,170,.22)' : 'rgba(225,230,235,.35)'; c.lineWidth = .6; c.beginPath();
              const cells = Math.max(3, Math.round(Math.hypot(a1[0] - a0[0], a1[1] - a0[1]) / 4));
              for (let k = 0; k <= cells; k++) { const p0 = lerp2(a0, a1, k / cells), p1 = lerp2(b0, b1, k / cells); c.moveTo(p0[0], p0[1]); c.lineTo(p1[0], p1[1]); }
              for (const q of [0, .5, 1]) { const p0 = lerp2(a0, b0, q), p1 = lerp2(a1, b1, q); c.moveTo(p0[0], p0[1]); c.lineTo(p1[0], p1[1]); }
              c.stroke();
            }
            if (f === 0 && !works) v.sectors.push({ seat: shade(seat, night ? -.6 : -.3), kind, side, tier: t, away, quad: [P(side, fa, d1, h1), P(side, fb, d1, h1), P(side, fb, d0, h0), P(side, fa, d0, h0)].map(p => [p[0], p[1]]), seg: s.i });
          });
        }
        // faixas penduradas no muro do lado de lá
        if (cfg.banners) {
          const far = plan.pieces.find(pc => pc.side === 0);
          // penduradas no parapeito do anel de cima (acima das placas); num anel só, estendidas no meio dele
          const hang = (piece, sd, fa, fb) => {
            const up = piece.tiers.length > 1, [d0, d1, h0, h1] = piece.tiers[up ? 1 : 0], q = up ? 0 : .42;
            return [P(sd, fa, mix(d0, d1, q), mix(h0, h1, q)), P(sd, fb, mix(d0, d1, q), mix(h0, h1, q))];
          };
          if (far) m.chants.slice(0, m.big ? 3 : 2).forEach((text, i, list) => {
            const fc = (i + 1) / (list.length + 1), [a, z] = hang(far, 0, fc - .1, fc + .1);
            bannerAt(c, a, z, text, m.home);
          });
          const awayPiece = plan.pieces.find(pc => pc.side === awaySide);
          if (awayPiece) { const [a, z] = hang(awayPiece, awaySide, awaySide === 6 ? .62 : .12, awaySide === 6 ? .88 : .38); bannerAt(c, [Math.min(a[0], z[0]), Math.max(a[1], z[1])], [Math.max(a[0], z[0]), Math.max(a[1], z[1])], m.awayBanner || shortName(m.awayName).toUpperCase(), m.away); }
        }
      }
      // colunas de 16 px (cada uma escolhe o quadro parado ou pulando)
      const r = rng(m.seed + 9), cols = [], step = 16;
      const awayXs = v.sectors.filter(s => s.away).flatMap(s => s.quad.map(p => p[0]));
      const ax0 = awayXs.length ? Math.min(...awayXs) - 6 : -1, ax1 = awayXs.length ? Math.max(...awayXs) + 6 : -1;
      for (let x = 0; x < W; x += step) cols.push({ x, w: Math.min(step, W - x), phase: r() * 6.28, side: x + step / 2 >= ax0 && x + step / 2 <= ax1 ? 'away' : 'home' });
      v.sprites = { frames, cols };
    }
    function seatColor(tier, i, side = 0) {
      const m = v.model, look = m.look.stadium?.seats;
      if (look) return look;
      if (m.standColors === 'concreto') return i % 3 ? '#8e8a82' : '#86827a';
      // setores independentes: cada arquibancada com sua cor (lado de lá do clube, cabeceiras alternando)
      if (v.plan?.arch.sectorColors && side % 2 === 0) return side === 0 ? m.home.primary : side === 2 ? (luma(m.home.secondary) > .85 ? '#4a515c' : m.home.secondary) : side === 6 ? '#3a4048' : m.home.primary;
      if (m.standColors === 'neutro') return tier % 2 ? '#4a515c' : '#3a4048';
      if (m.standColors === 'listras') return i % 2 ? m.home.primary : m.home.secondary;
      return tier % 2 ? m.home.secondary === '#f6f6f6' || m.home.secondary === '#f1f1f1' ? shade(m.home.primary, -.35) : m.home.secondary : m.home.primary;
    }
    // ---------- coberturas (por cima da torcida) ----------
    // Tipos: flat (chapa com treliça), gable (duas águas, estádio inglês e de interior), cantilever (balanço fino com
    // faixa translúcida), ring (anel de membrana clara), retractable (trilhos e painéis do teto móvel), translucent (ETFE).
    function drawRoofs(c) {
      const roof0 = v.plan.roof, m = v.model, night = m.time === 'noite';
      if (!roof0) return;
      const type = roof0.type || 'flat', membrane = type === 'ring' || type === 'translucent' || type === 'retractable';
      const metal = night ? '#0b0e13' : membrane ? '#e8ebee' : shade(v.plan.arch.structure, -.3);
      const opacity = type === 'translucent' ? .5 : 1;
      for (const piece of v.plan.pieces) {
        if (!roof0.sides.includes(piece.side) || piece.side === 4 || piece.side === 3 || piece.side === 5) continue;
        const roof = roofFor(roof0, piece);
        const n = piece.side % 2 ? 4 : 10, side = piece.side;
        for (let i = 0; i < n; i++) {
          const fa = mix(piece.f0, piece.f1, i / n), fb = mix(piece.f0, piece.f1, (i + 1) / n);
          const top = [P(side, fa, roof.d1, roof.h + 3), P(side, fb, roof.d1, roof.h + 3), P(side, fb, roof.d0, roof.h), P(side, fa, roof.d0, roof.h)];
          const a0 = (side === 0 ? .96 : .82) * opacity;
          if (type === 'gable') {
            // duas águas: cumeeira no meio, águas com tons diferentes, oitão nas pontas
            const dm = (roof.d0 + roof.d1) / 2, hr = roof.h + 3 + (roof.d1 - roof.d0) * .16;
            const ridge = [P(side, fa, dm, hr), P(side, fb, dm, hr)];
            c.fillStyle = alpha(shade(metal, night ? .05 : .14), a0); poly(c, [top[0], top[1], ridge[1], ridge[0]]); c.fill();
            c.fillStyle = alpha(shade(metal, night ? -.05 : -.06), a0); poly(c, [ridge[0], ridge[1], top[2], top[3]]); c.fill();
            c.strokeStyle = night ? 'rgba(255,255,255,.07)' : 'rgba(0,0,0,.22)'; c.lineWidth = .8;
            for (let k = 1; k < 4; k++) { const p0 = lerp2(top[3], top[2], k / 4), p1 = lerp2(ridge[0], ridge[1], k / 4); c.beginPath(); c.moveTo(p0[0], p0[1]); c.lineTo(p1[0], p1[1]); c.stroke(); }
            if (i === 0 || i === n - 1) { // oitão (empena triangular) nas pontas
              const f = i === 0 ? fa : fb, tri = [P(side, f, roof.d0, roof.h), P(side, f, roof.d1, roof.h + 3), P(side, f, dm, hr)];
              c.fillStyle = shade(v.plan.arch.structure, night ? -.55 : -.12); poly(c, tri); c.fill();
            }
          } else {
            const gr = c.createLinearGradient(0, Math.min(top[0][1], top[1][1]), 0, Math.max(top[2][1], top[3][1]));
            gr.addColorStop(0, alpha(shade(metal, membrane ? -.04 : .12), a0)); gr.addColorStop(1, alpha(metal, a0));
            c.fillStyle = gr; poly(c, top); c.fill();
            c.strokeStyle = night ? 'rgba(255,255,255,.06)' : membrane ? 'rgba(120,130,140,.35)' : 'rgba(255,255,255,.16)'; c.lineWidth = 1; c.beginPath();
            if (type === 'translucent') { // almofadas de ETFE em grade
              for (let k = 1; k < 4; k++) { const p0 = lerp2(top[0], top[3], k / 4), p1 = lerp2(top[1], top[2], k / 4); c.moveTo(p0[0], p0[1]); c.lineTo(p1[0], p1[1]); }
              c.moveTo(top[0][0], top[0][1]); c.lineTo(top[3][0], top[3][1]);
            } else if (type === 'ring' || type === 'retractable') { // cabos radiais do anel / trilhos do teto móvel
              c.moveTo(top[0][0], top[0][1]); c.lineTo(top[3][0], top[3][1]);
              const mid0 = lerp2(top[0], top[1], .5), mid1 = lerp2(top[3], top[2], .5); c.moveTo(mid0[0], mid0[1]); c.lineTo(mid1[0], mid1[1]);
            } else { c.moveTo(top[0][0], top[0][1]); c.lineTo(top[3][0], top[3][1]); c.moveTo(top[0][0], top[0][1]); c.lineTo(top[2][0], top[2][1]); }
            c.stroke();
            if (type === 'cantilever') { // faixa translúcida na ponta do balanço
              const strip = [lerp2(top[3], top[0], .22), lerp2(top[2], top[1], .22), top[2], top[3]];
              c.fillStyle = night ? 'rgba(160,190,220,.12)' : 'rgba(235,245,255,.45)'; poly(c, strip); c.fill();
            }
            if (type === 'retractable' && side === 0 && i === 0) { // painéis do teto recolhidos sobre o lado de lá
              for (let k = 0; k < 3; k++) {
                const f0 = mix(piece.f0, piece.f1, .3 + k * .14), f1 = f0 + .12, hh = roof.h + 4 + k * .8;
                const pan = [P(0, f0, roof.d1 - 2, hh + 1), P(0, f1, roof.d1 - 2, hh + 1), P(0, f1, roof.d0 + 4, hh), P(0, f0, roof.d0 + 4, hh)];
                c.fillStyle = night ? '#1a2029' : '#c9cfd6'; poly(c, pan); c.fill(); c.strokeStyle = 'rgba(0,0,0,.25)'; c.stroke();
              }
            }
          }
          // energia solar: painéis sobre a cobertura (um trecho sim, outro não no primeiro nível; tudo no segundo)
          const solar = m.services?.solar || 0;
          if (solar && type !== 'retractable' && (solar >= 2 || i % 2 === 0)) {
            const u = (a, z, t) => lerp2(a, z, t), q0 = u(top[0], top[3], .18), q1 = u(top[1], top[2], .18), q2 = u(top[1], top[2], .78), q3 = u(top[0], top[3], .78);
            const pan = [u(q0, q1, .08), u(q0, q1, .92), u(q3, q2, .92), u(q3, q2, .08)];
            c.fillStyle = night ? 'rgba(18,30,56,.9)' : 'rgba(34,64,118,.92)'; poly(c, pan); c.fill();
            c.strokeStyle = night ? 'rgba(120,150,200,.18)' : 'rgba(190,215,240,.5)'; c.lineWidth = .7; c.beginPath();
            for (let g = 1; g < 3; g++) { const a = u(pan[0], pan[3], g / 3), z = u(pan[1], pan[2], g / 3); c.moveTo(a[0], a[1]); c.lineTo(z[0], z[1]); }
            for (let g = 1; g < 4; g++) { const a = u(pan[0], pan[1], g / 4), z = u(pan[3], pan[2], g / 4); c.moveTo(a[0], a[1]); c.lineTo(z[0], z[1]); }
            c.stroke();
          }
          const thick = type === 'cantilever' ? 1.6 : type === 'gable' ? 1.8 : 2.6;
          const edge = [P(side, fa, roof.d0, roof.h), P(side, fb, roof.d0, roof.h), P(side, fb, roof.d0, roof.h - thick), P(side, fa, roof.d0, roof.h - thick)];
          c.fillStyle = night ? '#151a22' : type === 'gable' ? shade(v.plan.arch.structure, -.1) : '#dfe3e8'; poly(c, edge); c.fill();
          const mid = lerp2(edge[2], edge[3], .5);
          if (piece.side === 0 || i % 2 === 0) v.lights.push([mid[0], mid[1], 1]);
        }
      }
      for (const [x, y] of v.lights) { c.fillStyle = night ? '#fffdf0' : '#f4f6f8'; c.fillRect(x - 3, y - 1.5, 6, 3); }
      // pilares do telhado na frente da torcida (estádios antigos e pequenos)
      if (v.plan.arch.columns) for (const piece of v.plan.pieces) {
        if (!roof0.sides.includes(piece.side) || piece.side % 2 || piece.side === 4) continue;
        const roof = roofFor(roof0, piece), n = piece.side === 0 ? 4 : 3;
        for (let i = 0; i <= n; i++) { const f = mix(piece.f0, piece.f1, i / n), a = P(piece.side, f, roof.d0 + 1, 0), z = P(piece.side, f, roof.d0 + 1, roof.h - 2.6); c.strokeStyle = night ? '#20242a' : '#3a3d42'; c.lineWidth = 2; c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(z[0], z[1]); c.stroke(); }
      }
    }
    function drawPitch(b, cam) {
      const m = v.model, night = m.time === 'noite';
      const P2 = (x, y) => cam.p(x, y);
      const corners = [P2(0, 0), P2(100, 0), P2(100, 100), P2(0, 100)];
      // área em volta do campo (pista de atletismo no clássico, piso nos outros)
      const dTrack = v.plan.arch.track ? 12 * v.plan.k : 4 * v.plan.k;
      const around = [P(7, .5, 0, 0)];
      const ringPoly = d => { const pts = []; for (let side = 0; side < 8; side++) for (let i = 0; i <= (side % 2 ? 6 : 1); i++) pts.push(P(side, i / (side % 2 ? 6 : 1), d, 0)); return pts; };
      void around;
      if (v.plan.arch.track) {
        b.fillStyle = night ? '#5a2a22' : '#a2493a'; poly(b, ringPoly(dTrack / v.plan.k)); b.fill();
        b.strokeStyle = 'rgba(255,255,255,.35)'; b.lineWidth = .8;
        for (let lane = 1; lane < 6; lane++) { poly(b, ringPoly(2 + lane * 1.6)); b.stroke(); }
      }
      const pl = m.pitch ?? 1, base = shade(night ? '#2f7d35' : m.time === 'tarde' ? '#4b8a36' : '#3f8f3a', [-.08, 0, .05][pl]);
      b.fillStyle = shade(base, -.18); poly(b, ringPoly(v.plan.arch.track ? 2.5 : 4.2)); b.fill();
      const grass = m.grass, tex = packImage(m.look.pack, m.look.grassTexture);
      if (tex) { b.save(); poly(b, corners); b.clip(); b.globalAlpha = .92; b.drawImage(tex, corners[3][0], corners[0][1], corners[2][0] - corners[3][0], corners[3][1] - corners[0][1]); b.restore(); }
      else {
        const bands = 14, cells = grass === 'xadrez' ? 8 : 1;
        for (let i = 0; i < bands; i++) for (let j = 0; j < cells; j++) {
          const x0 = i * 100 / bands, x1 = (i + 1) * 100 / bands, y0 = j * 100 / cells, y1 = (j + 1) * 100 / cells;
          const light = grass === 'liso' ? 0 : grass === 'xadrez' ? (i + j) % 2 : i % 2;
          b.fillStyle = light ? shade(base, [.05, .08, .11][pl]) : shade(base, [-.02, -.04, -.06][pl]);
          poly(b, [P2(x0, y0), P2(x1, y0), P2(x1, y1), P2(x0, y1)]); b.fill();
        }
        // Desgaste: cresce ao longo da temporada (rodada) e é menor num gramado melhor; com chuva vira lama.
        const wet = m.weather === 'chuva', wear = clamp((.25 + (m.week || 1) / 38 * .75) * [1, .6, .3][pl] + (wet ? .2 : 0), 0, 1);
        if (wear > .08) {
          b.save(); poly(b, corners); b.clip();
          const r = rng(m.seed + 41), mud = wet ? [92, 70, 44] : [150, 128, 84];
          const spots = [[4.5, 50, 4, 7, 1], [95.5, 50, 4, 7, 1], [10.5, 50, 2.2, 2, .8], [89.5, 50, 2.2, 2, .8], [50, 50, 6, 5, .7], [30, 12, 9, 2.4, .35], [70, 88, 9, 2.4, .35], [30, 88, 9, 2.4, .35], [70, 12, 9, 2.4, .35]];
          for (const [x, y, rx, ry, k] of spots) {
            const n = 3 + Math.round(wear * 6 * k);
            for (let i = 0; i < n; i++) {
              const ox = x + (r() - .5) * rx * 1.2, oy = y + (r() - .5) * ry * 1.6, sz = (.6 + r() * .8) * Math.min(rx, ry) * (.45 + wear * .55);
              b.fillStyle = 'rgba(' + mud.join(',') + ',' + (.1 + wear * .26 * k + r() * .06).toFixed(3) + ')';
              blotch(b, cam, ox, oy, sz, r);
            }
          }
          if (wet) { // poças: brilho do céu (ou dos refletores) nas áreas que mais encharcam
            for (const [x, y] of [[6, 46], [94, 54], [48, 52]]) { b.fillStyle = night ? 'rgba(220,230,255,.16)' : 'rgba(200,215,235,.14)'; blotch(b, cam, x + (r() - .5) * 3, y + (r() - .5) * 4, 2 + r() * 1.5, r); }
          }
          b.restore();
        }
        if (grass === 'circulos') { b.save(); poly(b, corners); b.clip(); b.strokeStyle = 'rgba(255,255,255,.06)'; for (let r = 8; r < 70; r += 8) { b.lineWidth = 4; ellipseOnPitch(b, cam, 50, 50, r); b.stroke(); } b.restore(); }
      }
      // luz: centro mais claro, sombra da cobertura no lado de lá (de dia), vinheta
      const [cx, cy] = cam.p(50, 55);
      const g = b.createRadialGradient(cx, cy, 10, cx, cy, cam.wn * .7);
      g.addColorStop(0, night ? 'rgba(255,255,240,.14)' : 'rgba(255,255,230,.05)'); g.addColorStop(1, 'rgba(0,0,0,' + (.3 * (1 - v.cfg.light) + (night ? .16 : .05)) + ')');
      b.fillStyle = g; poly(b, corners); b.fill();
      if (!night && v.plan.roof && v.cfg.shadows > 0) {
        const depth = m.time === 'tarde' ? 30 : 16;
        b.fillStyle = 'rgba(0,0,0,' + (.2 * v.cfg.shadows) + ')'; poly(b, [P2(-2, -4), P2(102, -4), P2(102, depth * (m.variant + 1) / 2), P2(-2, depth * (m.variant + 1) / 2 + 4)]); b.fill();
      }
      // linhas
      b.strokeStyle = 'rgba(255,255,255,.88)'; b.lineWidth = Math.max(1, cam.wn / 560);
      const line = pts => { b.beginPath(); pts.forEach(([x, y], i) => { const [sx, sy] = P2(x, y); i ? b.lineTo(sx, sy) : b.moveTo(sx, sy); }); b.stroke(); };
      line([[0, 0], [100, 0], [100, 100], [0, 100], [0, 0]]);
      line([[50, 0], [50, 100]]);
      ellipseOnPitch(b, cam, 50, 50, 8.7); b.stroke();
      for (const L of [true, false]) {
        const x0 = L ? 0 : 100, d = L ? 1 : -1;
        line([[x0, 20.4], [x0 + d * 15.7, 20.4], [x0 + d * 15.7, 79.6], [x0, 79.6]]);
        line([[x0, 36.5], [x0 + d * 5.2, 36.5], [x0 + d * 5.2, 63.5], [x0, 63.5]]);
        const [px, py] = P2(x0 + d * 10.5, 50); b.fillStyle = '#fff'; b.beginPath(); b.arc(px, py, Math.max(1, cam.wn / 420), 0, 7); b.fill();
        b.beginPath();
        let open = false;
        for (let a = -1.2; a <= 1.2; a += .05) {
          const u = 10.5 + Math.cos(a) * 8.7;
          if (u <= 15.7) { open = false; continue; }
          const [sx, sy] = P2(x0 + d * u, 50 + Math.sin(a) * 8.7 * 105 / 68);
          if (open) b.lineTo(sx, sy); else { b.moveTo(sx, sy); open = true; }
        }
        b.stroke();
      }
      const [dx, dy] = P2(50, 50); b.fillStyle = '#fff'; b.beginPath(); b.arc(dx, dy, Math.max(1, cam.wn / 400), 0, 7); b.fill();
      // bandeirinhas de escanteio
      for (const [x, y] of [[0, 0], [100, 0], [100, 100], [0, 100]]) { const [sx, sy, s] = cam.p(x, y), h = 7 * s; b.strokeStyle = '#eee'; b.lineWidth = 1; b.beginPath(); b.moveTo(sx, sy); b.lineTo(sx, sy - h); b.stroke(); b.fillStyle = v.cfg.accent; b.fillRect(sx, sy - h, h * .5, h * .35); }
      // traves (a rede balança no quadro dinâmico)
      v.goals = [0, 100].map(x0 => {
        const d = x0 ? 1 : -1, pts = [[x0, 44.6], [x0, 55.4]].map(([x, y]) => P2(x, y)), back = [[x0 + d * 2, 44.6], [x0 + d * 2, 55.4]].map(([x, y]) => P2(x, y));
        return { x0, d, pts, back, h: 2.44 };
      });
      // placas de LED no lado de lá e atrás dos gols; bancos e túnel no lado de cá
      if (v.cfg.ads) {
        // Altura das placas: antes ~5 px numa tela de 1280 (texto ilegível); agora a placa lembra a de transmissão.
        const a = P(0, -.01, 2.2, 0), z = P(0, 1.01, 2.2, 0), h = Math.max(7, cam.wn / 66) * a[2];
        v.ads = { x0: a[0], x1: z[0], y: a[1], h, texts: adTexts(m) }; v.adsCache = null;
        for (const side of [2, 6]) {
          const p0 = P(side, .22, 2.5, 0), p1 = P(side, .78, 2.5, 0), hh = h * 1.1;
          b.fillStyle = '#0b0e13'; poly(b, [p0, p1, [p1[0], p1[1] - hh * p1[2]], [p0[0], p0[1] - hh * p0[2]]]); b.fill();
          b.fillStyle = alpha(m.home.primary, .85); poly(b, [lerp2(p0, p1, .05), lerp2(p0, p1, .95), [mix(p0[0], p1[0], .95), mix(p0[1], p1[1], .95) - hh * .8 * p1[2]], [mix(p0[0], p1[0], .05), mix(p0[1], p1[1], .05) - hh * .8 * p0[2]]]); b.fill();
        }
      } else v.ads = null;
      const benchY = 3.2, bw = 7;
      for (const [f, kit] of [[.33, m.kits.home], [.67, m.kits.away]]) {
        const a = P(4, f + bw / 210, benchY, 0), z = P(4, f - bw / 210, benchY, 0);
        const h = 2.2 * a[2] * cam.m;
        b.fillStyle = 'rgba(190,205,220,.55)'; roundRect(b, Math.min(a[0], z[0]), a[1] - h, Math.abs(z[0] - a[0]), h * 1.1, 4); b.fill();
        b.fillStyle = shade(kit, -.25); b.fillRect(Math.min(a[0], z[0]) + 3, a[1] - h * .45, Math.abs(z[0] - a[0]) - 6, h * .4);
      }
      const t0 = P(4, .5, 3, 0), tw = cam.wn * .03 * t0[2];
      b.fillStyle = '#121418'; b.fillRect(t0[0] - tw, t0[1] - tw * .6, tw * 2, tw * 1.2);
      b.fillStyle = shade(m.home.primary, -.2); b.fillRect(t0[0] - tw * 1.1, t0[1] - tw * .7, tw * 2.2, tw * .25);
    }
    function adTexts(m) {
      const fromPack = packImage(m.look.pack, m.look.ads);
      return { image: fromPack, list: ['BRASFC V2', shortName(m.homeName).toUpperCase(), 'ULTRAPITCH 2D', 'TORCIDA ' + shortName(m.homeName).toUpperCase(), 'STADIUM EXPERIENCE', 'BRASFC V2'] };
    }
    function bannerAt(c, p0, p1, text, pal) {
      const w = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]), h = Math.max(5, w * .085), ang = Math.atan2(p1[1] - p0[1], p1[0] - p0[0]);
      c.save(); c.translate(p0[0], p0[1]); c.rotate(ang);
      c.fillStyle = pal.primary; c.fillRect(0, 0, w, h);
      c.fillStyle = pal.secondary; c.fillRect(0, h * .78, w, h * .22);
      c.fillStyle = luma(pal.primary) > .55 ? '#111' : '#fff';
      c.font = '800 ' + Math.max(5, Math.round(h * .62)) + 'px system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(String(text).toUpperCase(), w / 2, h * .42, w * .94);
      c.restore();
      // Área da faixa: as bandeiras da torcida não são fincadas na frente dela (a faixa ficava escondida).
      const ex = -Math.sin(ang) * h, ey = Math.cos(ang) * h;
      const xs = [p0[0], p1[0], p0[0] + ex, p1[0] + ex], ys = [p0[1], p1[1], p0[1] + ey, p1[1] + ey];
      (v.bannerRects ||= []).push([Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]);
    }
    function buildFlags() {
      const list = [], n = v.cfg.flags ? Math.round(v.q.flags * (v.lowDetail ? .5 : 1)) : 0, r = rng(v.model.seed + 3);
      const spots = v.sectors.filter(s => s.kind !== 'near');
      const rects = v.bannerRects || [];
      for (let i = 0; i < n && spots.length; i++) {
        // Até 6 tentativas de achar um lugar onde a bandeira aberta (mastro + pano) não cubra uma faixa.
        for (let k = 0; k < 6; k++) {
          const s = spots[Math.floor(r() * spots.length)];
          const p = lerp2(lerp2(s.quad[0], s.quad[1], .2 + r() * .6), lerp2(s.quad[3], s.quad[2], .2 + r() * .6), .3 + r() * .5);
          const size = clamp(v.cam.wn / 44, 5, 22) * (.7 + r() * .5), phase = r() * 6, big = i === 0 && v.model.big, w = size * (big ? 1.9 : 1.05);
          const box = [p[0] - 4, p[1] - size * 1.6 - 4, p[0] + w + 4, p[1] + 2];
          if (rects.some(q => box[0] < q[2] && box[2] > q[0] && box[1] < q[3] && box[3] > q[1])) continue;
          list.push({ x: p[0], y: p[1], size, phase, pal: s.away ? v.model.away : v.model.home, big });
          break;
        }
      }
      return list;
    }
    // ---------- reações ----------
    // type: goal | goal-mine | chance | save | miss | penalty | foul | card | boo | kickoff | half | end | sub | injury | offside
    function react(type, side) {
      const m = v.model; if (!m) return;
      const fan = side || 'home', rival = fan === 'home' ? 'away' : 'home';
      const bump = (s, val) => { v.excite[s] = clamp(Math.max(v.excite[s], val), 0, 1.4); };
      coachReact(type, fan, rival);
      switch (type) {
        case 'goal': case 'goal-mine':
          bump(fan, 1.4); v.mood[fan] = 1; v.mood[rival] = -.6; v.excite[rival] = .1;
          if (v.cfg.flares && v.q.particles) flares(fan, 1);
          if ((m.lights ?? 0) >= 3 && fan === 'home' && !reduced()) v.show = 3.2;
          confetti(fan);
          // Avalanche na arquibancada de quem comemora (desce em onda a partir de um ponto) e bandeirões.
          if (!reduced()) { v.aval = { t0: v.t, side: fan, x: (v.W || 800) * (.2 + Math.random() * .6) }; fx('avalanche'); }
          bigFlags(fan);
          (touch().photo ||= {})[fan === 'home' ? 'r' : 'l'] = v.t + 2.2; // fotógrafos daquele gol disparam
          // Gol do visitante: o grosso da torcida (da casa) lamenta; a festa é só do setor visitante.
          // Gol do treinador humano é sempre festa no som.
          if (fan === 'away' && type !== 'goal-mine') { Audio.burst('groan'); Audio.burst('chance'); } else Audio.burst('goal');
          break;
        case 'chance': bump(fan, .85); bump(rival, .5); Audio.burst('chance'); (touch().photo ||= {})[fan === 'home' ? 'r' : 'l'] = v.t + .9; break;
        case 'penalty': bump('home', .9); bump('away', .9); break;
        case 'save': case 'miss': bump(fan, .6); v.mood[fan] = -.3; break;
        case 'foul': case 'card': case 'offside': v.mood[rival] = -.5; bump(rival, .55); if (type === 'card') Audio.burst('boo'); else Audio.whistle(false);
          if (type === 'offside') { const tt = touch(); tt.flag = { key: fan === 'home' ? 'r' : 'l', until: v.t + 2.4 }; } // o bandeirinha do lado do ataque ergue a bandeira
          break;
        case 'boo': v.mood[fan] = -.7; Audio.burst('boo'); break;
        case 'kickoff': bump('home', .7); bump('away', .6); Audio.whistle(false); if (m.big && v.cfg.flares && v.q.particles) flares('home', .5);
          if (!v.kickoffs++) bigFlags('home'); else if (v.mosaic && v.cfg.mosaics && v.t - (v.mosT ?? -99) > 60) startMosaic(); // volta do intervalo: mosaico de novo
          break;
        // Intervalo / fim de jogo com o time da casa perdendo: a torcida vaia (realismo F); vencendo, aplaude.
        case 'half': { Audio.whistle(true); v.excite.home = .3; v.excite.away = .3; const sc = v.lastScore; if (sc && sc.away > sc.home) { v.mood.home = -.8; Audio.burst('boo'); v.booed = (v.booed || 0) + 1; } else if (sc && sc.home > sc.away) bump('home', .7); break; }
        case 'end': Audio.whistle(true); bump(fan, 1); if (side) confetti(side); break; // a vaia da derrota em casa vem da tela da partida
        default: break;
      }
    }
    // Invasão de campo (decidida pelo motor da carreira, aqui só mostrada): festa ou protesto da torcida da casa
    // depois do apito final. Cada torcedor segue um roteiro em função do tempo (sem física): corre, fica, sai.
    function invade(kind) {
      const m = v.model; if (!m) return;
      const r = rng(m.seed ^ 0x9e3779b9), festa = kind === 'festa';
      const n = Math.round((festa ? 28 : 16) * clamp(.5 + m.occupancy * .6, .5, 1.1) * clamp(v.q.crowd, .55, 1.2) * (v.lowDetail ? .6 : 1));
      const skins = ['#f1c9a5', '#d9a77f', '#b07d56', '#8a5a3c', '#5e3b27'];
      const fans = [];
      for (let i = 0; i < n; i++) {
        const near = r() < .62, sx = 6 + r() * 88, sy = near ? 104 : -4;
        fans.push({ sx, sy, tx: 50 + (r() - .5) * (festa ? 46 : 24), ty: 50 + (r() - .5) * (festa ? 40 : 22), delay: r() * 1.6, speed: .8 + r() * .5, seed: r() * 6.28,
          shirt: r() < .75 ? m.home.primary : m.home.secondary, skin: skins[Math.floor(r() * skins.length)], flag: r() < (festa ? .3 : .12), shirtless: festa && r() < .15 });
      }
      const stewards = festa ? [] : Array.from({ length: 7 }, (_, i) => ({ sx: 8 + i * 14, sy: i % 2 ? 104 : -4, seed: i }));
      v.invasion = { kind, t0: v.t, fans, stewards };
      if (festa) { v.excite.home = 1.4; v.mood.home = 1; confetti('home'); Audio.burst('goal'); }
      else { v.mood.home = -1; Audio.burst('boo'); }
    }
    // Bonequinho de torcedor (cabeça, corpo, braços para cima) ou segurança (colete laranja com faixa refletiva).
    function drawPerson(c, x, y, r, o) {
      const arm = o.arms || 0; // 0 baixo, 1 para cima (festa), 2 punho erguido (protesto)
      c.lineCap = 'round'; c.lineWidth = Math.max(1.2, r * .32); c.strokeStyle = o.skin;
      if (arm === 1) { const w = Math.sin(o.wave) * r * .35; c.beginPath(); c.moveTo(x - r * .55, y - r * .9); c.lineTo(x - r * 1.05 + w, y - r * 2.1); c.moveTo(x + r * .55, y - r * .9); c.lineTo(x + r * 1.05 - w, y - r * 2.1); c.stroke(); }
      else if (arm === 2) { c.beginPath(); c.moveTo(x + r * .55, y - r * .9); c.lineTo(x + r * .8, y - r * 2.2); c.stroke(); c.fillStyle = o.skin; c.beginPath(); c.arc(x + r * .8, y - r * 2.3, r * .28, 0, 7); c.fill(); }
      // pernas
      c.strokeStyle = o.legs || '#22262e'; c.lineWidth = Math.max(1.2, r * .34);
      const step = Math.sin(o.wave * 1.7) * r * .3;
      c.beginPath(); c.moveTo(x - r * .25, y - r * .1); c.lineTo(x - r * .3 + step, y + r * .75); c.moveTo(x + r * .25, y - r * .1); c.lineTo(x + r * .3 - step, y + r * .75); c.stroke();
      // corpo
      c.fillStyle = o.body; c.beginPath(); roundRect(c, x - r * .62, y - r * 1.15, r * 1.24, r * 1.2, r * .35); c.fill();
      c.strokeStyle = 'rgba(0,0,0,.5)'; c.lineWidth = 1; c.stroke();
      if (o.vest) { c.fillStyle = '#e8eef5'; c.fillRect(x - r * .62, y - r * .62, r * 1.24, r * .2); }
      // cabeça
      c.fillStyle = o.skin; c.beginPath(); c.arc(x, y - r * 1.55, r * .45, 0, 7); c.fill(); c.stroke();
      if (o.cap) { c.fillStyle = '#1b1f27'; c.beginPath(); c.arc(x, y - r * 1.65, r * .45, Math.PI, 0); c.fill(); }
      if (o.flag) {
        c.strokeStyle = '#ddd'; c.lineWidth = 1; c.beginPath(); c.moveTo(x - r * 1, y - r * 2); c.lineTo(x - r * 1, y - r * 4.2); c.stroke();
        const fw = Math.sin(o.wave * 2) * r * .3;
        c.fillStyle = o.flagA; c.beginPath(); c.moveTo(x - r, y - r * 4.2); c.lineTo(x + r * 1.4 + fw, y - r * 4 + fw * .3); c.lineTo(x + r * 1.3 + fw, y - r * 3.1); c.lineTo(x - r, y - r * 3.2); c.closePath(); c.fill();
        c.fillStyle = o.flagB; c.fillRect(x - r, y - r * 3.85, r * 2.2, r * .28);
      }
    }
    function drawInvasion(c, base, calm) {
      const inv = v.invasion, t = v.t - inv.t0, cam = v.cam, festa = inv.kind === 'festa', END = festa ? 11 : 10, m = v.model;
      if (t > END) { v.invasion = null; return; }
      const ease = x => x < 0 ? 0 : x > 1 ? 1 : x * x * (3 - 2 * x);
      const leave = festa ? 7.5 : 6.2; // protesto: os seguranças entram e levam todo mundo de volta
      const people = [];
      for (const f of inv.fans) {
        const go = ease((t - f.delay) / (2.6 / f.speed)), back = ease((t - leave - f.delay * .5) / (2.8 / f.speed));
        const x = f.sx + (f.tx - f.sx) * go - (f.tx - f.sx) * back, y = f.sy + (f.ty - f.sy) * go - (f.ty - f.sy) * back;
        const hop = calm ? 0 : festa ? Math.abs(Math.sin(v.t * 9 + f.seed)) * .7 * go * (1 - back) : Math.abs(Math.sin(v.t * 5 + f.seed)) * .2;
        people.push({ x, y, hop, o: { body: f.shirtless ? f.skin : f.shirt, skin: f.skin, arms: festa ? (go > .9 && back < .1 ? 1 : 0) : 2, wave: v.t * 6 + f.seed, flag: f.flag, flagA: m.home.primary, flagB: m.home.secondary } });
      }
      inv.stewards.forEach((st, i) => {
        const go = ease((t - 2.4 - i * .15) / 2.2), back = ease((t - leave - .3) / 2.8), fan = inv.fans[i % inv.fans.length];
        if (!fan) return;
        const tx = fan.tx + 2, ty = fan.ty + 1.5;
        people.push({ x: st.sx + (tx - st.sx) * go - (tx - fan.sx) * back * go, y: st.sy + (ty - st.sy) * go - (ty - fan.sy) * back * go, hop: 0,
          o: { body: '#ff7a1a', skin: '#d9a77f', vest: true, cap: true, legs: '#101318', wave: v.t * 7 + i } });
      });
      people.sort((a, b) => a.y - b.y);
      for (const p of people) {
        const [px, py, s] = cam.p(p.x, Math.min(p.y, 106)), r = base * s * 1.05;
        const fade = p.y > 100 ? clamp(1 - (p.y - 100) / 5, 0, 1) : p.y < 0 ? clamp(1 + p.y / 5, 0, 1) : 1;
        if (fade <= 0) continue;
        c.globalAlpha = fade * .3; c.fillStyle = '#000'; c.beginPath(); c.ellipse(px, py + r * .8, r * .8, r * .28, 0, 0, 7); c.fill();
        c.globalAlpha = fade; drawPerson(c, px, py - p.hop * r, r, p.o);
      }
      c.globalAlpha = 1;
      // Aviso no campo: deixa claro o que está acontecendo.
      if (t < END - 1) {
        const text = festa ? 'INVASÃO DE CAMPO · FESTA DA TORCIDA' : 'PROTESTO DA TORCIDA · INVASÃO DE CAMPO';
        const size = clamp(v.W / 42, 11, 22), a = Math.min(1, t * 2, (END - 1 - t) * 2);
        c.font = '900 ' + Math.round(size) + 'px system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
        const tw = c.measureText(text).width + size * 1.6, y = v.H * .8;
        c.globalAlpha = a; c.fillStyle = festa ? 'rgba(20,90,40,.88)' : 'rgba(150,24,24,.9)'; roundRect(c, v.W / 2 - tw / 2, y - size, tw, size * 2, size); c.fill();
        c.fillStyle = '#fff'; c.fillText(text, v.W / 2, y + 1); c.globalAlpha = 1;
      }
    }
    function flares(side, power) {
      const secs = v.sectors.filter(s => side === 'away' ? s.away : !s.away && s.kind !== 'near');
      const r = Math.random, n = Math.round(3 * power * v.q.particles * v.cfg.particles * (v.lowDetail ? .5 : 1));
      for (let i = 0; i < n && secs.length; i++) {
        const s = secs[Math.floor(r() * secs.length)], p = lerp2(lerp2(s.quad[0], s.quad[1], r()), lerp2(s.quad[3], s.quad[2], r()), .3 + r() * .5);
        v.particles.push({ kind: 'flare', side, x: p[0], y: p[1], life: 4 + r() * 3, age: 0, color: r() < .5 ? '#ff5a2a' : '#ff2a3a' });
      }
    }
    function confetti(side) {
      const n = Math.round(60 * v.q.particles * v.cfg.particles * (v.lowDetail ? .4 : 1));
      const pal = side === 'away' ? v.model.away : v.model.home;
      const secs = v.sectors.filter(s => side === 'away' ? s.away : !s.away);
      for (let i = 0; i < n && secs.length; i++) {
        const s = secs[i % secs.length], p = lerp2(lerp2(s.quad[0], s.quad[1], Math.random()), lerp2(s.quad[3], s.quad[2], Math.random()), Math.random());
        if (v.particles.length > 260) break;
        v.particles.push({ kind: 'paper', x: p[0], y: p[1] - 10, vx: (Math.random() - .5) * 30, vy: -20 - Math.random() * 40, life: 3 + Math.random() * 2, age: 0, color: [pal.primary, pal.secondary, '#ffffff'][i % 3], spin: Math.random() * 6 });
      }
    }
    // ---------- quadro dinâmico ----------
    // state: { dir (diretor pitch2d), kits?, labels: Map(id→{number,name}), flash: Map(id→'scorer'|'assist'), running, ended }
    // Quem vai embora: goleada sofrida em casa nos minutos finais; depois do apito todo mundo sai aos poucos.
    // Usa o placar e o minuto que a tela mostra (nunca adianta o resultado).
    function emptying(state, dt) {
      const dir = state?.dir, e = v.empty ||= { home: 0, away: 0 };
      if (v.emptyForce) { e.home = v.emptyForce.home; e.away = v.emptyForce.away; return; }
      if (!dir) return;
      const sc = dir.score || { home: 0, away: 0 }, min = state.minute ?? 0, end = dir.ended;
      // Entrada aos poucos: no aquecimento e nos primeiros minutos ainda tem gente chegando (some até os 15').
      const arriving = end ? 0 : dir.intro ? .42 : min < 15 ? .42 * (1 - min / 15) : 0;
      if (!v.arrived) { v.arrived = true; if (arriving > 0) { e.home = arriving; e.away = arriving * .6; } }
      const want = side => {
        const behind = sc[side === 'home' ? 'away' : 'home'] - sc[side];
        if (end) return behind > 0 ? .85 : .7;
        if (arriving > 0) return side === 'home' ? arriving : arriving * .6;
        if (behind >= 3 && min >= 65) return clamp(.2 + (min - 65) / 25 * .4, 0, .6);
        if (behind >= 2 && min >= 80) return clamp(.1 + (min - 80) / 10 * .2, 0, .3);
        return 0;
      };
      for (const side of ['home', 'away']) { const w = want(side); e[side] += (w - e[side]) * Math.min(1, dt * (w > e[side] ? (end ? .12 : .06) : arriving > 0 ? .25 : .5)); }
      crowdLife(state, dir, sc, min, end);
    }
    // Torcida viva (Ultra Crowd): ola quando o time da casa está tranquilo, mosaico em etapas antes do jogo e na volta do
    // intervalo, avalanche e bandeirões nos gols. Tudo é desenho: nada muda o jogo.
    const fx = name => { (v.crowdFx ||= {})[name] = (v.crowdFx[name] || 0) + 1; };
    function crowdLife(state, dir, sc, min, end) {
      const m = v.model;
      if (v.mosaic && v.cfg.mosaics && (dir.intro || (state.running && min < 1)) && !v.mosT) startMosaic();
      // Ola: casa ganhando com folga no segundo tempo, ou jogo morno (torcida parada há um tempo); uma de cada vez.
      const lead = sc.home - sc.away, quiet = v.excite.home < .3 && v.excite.away < .3;
      if (!end && !v.ola && state.running && min > 20 && v.t - (v.olaLast ?? -99) > 75 && ((lead >= 2 && min >= 55) || (quiet && min > 30 && m.occupancy > .45))) {
        if (Math.random() < .004) { v.ola = { t0: v.t, dur: 8.5 + Math.random() * 3, dir: Math.random() < .5 ? 1 : -1 }; v.olaLast = v.t; fx('ola'); }
      }
      if (v.ola && v.t - v.ola.t0 > v.ola.dur) v.ola = null;
    }
    function startMosaic() { v.mosT = v.t; fx('mosaico'); }
    function bigFlags(side) {
      if (!v.cfg.flags || !v.sectors?.length) return;
      // Faixa de setores vizinhos (mesmo anel, mesmo lado da arquibancada): o pano cobre vários de uma vez.
      const runs = [], sorted = v.sectors.filter(s => (side === 'away') === Boolean(s.away) && s.kind !== 'near')
        .sort((a, b) => a.side - b.side || a.tier - b.tier || a.seg - b.seg);
      for (const s of sorted) {
        const last = runs.at(-1)?.at(-1);
        if (last && last.side === s.side && last.tier === s.tier && last.seg + 1 === s.seg) runs.at(-1).push(s);
        else runs.push([s]);
      }
      const pool = runs.filter(r => r.length >= (side === 'away' ? 1 : 3)).sort((a, b) => b.length - a.length).slice(0, 6);
      for (let i = 0; i < (side === 'away' ? 1 : v.model.big ? 2 : 1) && pool.length; i++) {
        const run = pool.splice(Math.floor(Math.random() * pool.length), 1)[0], n = Math.min(run.length, side === 'away' ? 3 : 6), at = Math.floor(Math.random() * (run.length - n + 1));
        const a = run[at], z = run[at + n - 1];
        (v.banderas ||= []).push({ quad: [a.quad[0], z.quad[1], z.quad[2], a.quad[3]], t0: v.t + i * .8, life: 7, side, dir: Math.random() < .5 ? 1 : -1, phase: Math.random() * 6 });
      }
      fx('bandeirao');
    }
    function draw(state, now = performance.now()) {
      if (!canvas.isConnected) return false;
      // Painel fora da tela (MultiView rolado, aba escondida atrás de outra): não desenha até voltar a aparecer.
      if (v.offscreen) { v.last = 0; v.perf.skipped++; return false; }
      const stats = v.frameStats;
      const callGap = stats.lastCall == null ? 0 : now - stats.lastCall;
      stats.lastCall = now;
      // Estima a frequência do monitor sem rebaixar a referência durante uma travada.
      if (callGap < 0) { stats.samples.length = 0; stats.refresh = 60; }
      if (callGap >= 1.8 && callGap <= 40) {
        stats.samples.push(callGap);
        if (stats.samples.length >= 24) {
          stats.samples.sort((a, b) => a - b);
          // Percentil 25 em vez do mínimo isolado, que pode ser ruído do relógio.
          const hz = 1000 / stats.samples[5];
          const known = [30, 50, 60, 75, 90, 100, 120, 144, 165, 180, 200, 240, 280, 300, 360, 480, 500];
          const closest = known.reduce((a, b) => Math.abs(b - hz) < Math.abs(a - hz) ? b : a);
          stats.refresh = Math.max(stats.refresh, closest);
          stats.samples.length = 0;
        }
      }
      const cap = presentationCap(v.q.fps, stats.refresh);
      if (!frameDue(v.frameClock, now, cap)) return false;
      const started = performance.now();
      const dtMs = v.last ? Math.max(0, now - v.last) : 16;
      v.last = now;
      const dt = Math.min(.1, dtMs / 1000);
      // Abertura da transmissão: vista aérea enquanto o diretor estiver nela (só na tela de um jogo).
      const op = !opts.multi && state?.dir?.opening;
      if (Boolean(op) !== Boolean(v.aerial)) {
        v.aerial = op ? AERIAL : null; v.dirtyStatic = true; v.tvCut = true;
        if (v.world) { v.world.park = null; v.world.props = null; }
        if (!op) v.wipe = { t: v.t, into: false, side: 'home' };
      }
      v.openT = op ? op.t : null; v.openDur = op ? op.dur : 0;
      const rebuilding = v.dirtyStatic || !v.layers;
      if (rebuilding) { resize(); buildStatic(); }
      else if (v.outputDpr !== v.dpr * v.budget.scale) resizeOutput();
      if (!v.layers || !v.cam) return false;
      v.t += dt;
      const { ctx: c, W, H, outputDpr: dpr, cam, model: m } = v;
      const calm = reduced() || !v.q.anim;
      // Replay do gol: o diretor entrega o quadro gravado e a tela desenha ele no lugar do ao vivo.
      const liveDir = state?.dir || null;
      v.liveDir = liveDir;
      if (liveDir) liveDir.replays = v.cfg.replays;
      const rf = liveDir?.replay || null;
      // Cada replay ganha um ângulo diferente do anterior: fechado na bola, aberto na jogada ou atrás do gol.
      if (rf && !v.replay) { v.replayN = (v.replayN || 0) + 1; v.replayAngle = rf.hl != null ? 'perto' : ['perto', 'aberto', 'gol'][v.replayN % 3]; }
      if (Boolean(rf) !== Boolean(v.replay)) { v.ballTrail.length = 0; v.wipe = { t: v.t, into: Boolean(rf), side: rf?.side || v.replay?.side }; v.tvCut = true; }
      v.replay = rf;
      if (rf) { v.rlabels = state?.labels; v.clockOf = state?.clockOf; state = { ...state, dir: replayDir(liveDir, rf) }; }
      emptying(state, dt); v.lastScore = state?.dir?.score || v.lastScore;
      const tv = tvCamera(state, dt);
      c.setTransform(dpr * tv.z, 0, 0, dpr * tv.z, dpr * (W / 2 - tv.x * tv.z), dpr * (H / 2 - tv.y * tv.z));
      c.drawImage(v.layers.back, 0, 0, W, H);
      v.tvNow = tv;
      drawWorld(c, state, dt);
      // emoção da torcida
      // Clima da arquibancada: a relação da torcida com o clube (carreira) muda o nível de repouso do barulho e do humor.
      const fans = m.fans == null ? 0 : clamp((m.fans - 60) / 40, -1, 1);
      for (const s of ['home', 'away']) {
        const rest = s === 'home' ? fans : 0;
        v.excite[s] = mix(v.excite[s], .22 + rest * .07 + (state?.running ? .06 : 0), Math.min(1, dt * .35)); v.mood[s] = mix(v.mood[s], rest * .35, Math.min(1, dt * .25));
      }
      Audio.crowd(Math.max(v.excite.home, v.excite.away));
      // bateria: só com a partida rolando e a torcida da casa não abatida
      if (state?.running && v.mood.home > -.45 && !state?.dir?.ended) Audio.drums(v.excite.home * (1 + v.mood.home * .3)); else Audio.drums(0);
      drawCrowd(c, dt, calm);
      drawFlags(c, calm);
      drawBanderas(c, calm);
      c.drawImage(v.layers.pitch, 0, 0, W, H);
      atmosphere(state, dt);
      drawWear(c, state);
      drawWet(c);
      drawAds(c);
      c.drawImage(v.atmo.light >= .5 && v.layers.frontLit ? v.layers.frontLit : v.layers.front, 0, 0, W, H);
      // fim de tarde: o céu escurece durante o jogo e os refletores acendem no segundo tempo
      const ak = v.atmo;
      if (ak.dusk > 0) { c.fillStyle = 'rgba(18,22,48,' + (.3 * ak.dusk).toFixed(3) + ')'; c.fillRect(-W, -H, W * 3, H * 3); }
      drawScreen(c, state);
      drawShow(c, dt);
      drawSmoke(c, dt);
      if (state?.dir) drawMatch(c, state, dt, calm);
      drawParticles(c, dt);
      drawWeather(c, dt, m);
      c.setTransform(dpr, 0, 0, dpr, 0, 0); // daqui em diante: grafismos da transmissão, fora do zoom
      drawReplay(c);
      drawIntro(c, state);
      drawBroadcast(c, state);
      // Mede custo real de CPU e cadência dos quadros; não confunde a montagem inicial com queda sustentada.
      const refresh = stats.refresh;
      const target = Math.min(refresh, cap || refresh);
      const expectedGap = Math.ceil(refresh / target - .001) * 1000 / refresh;
      stats.work = performance.now() - started; stats.gap = dtMs; stats.target = target;
      if (!rebuilding && dtMs < 250 && callGap >= 0) renderBudget(v.budget, now, stats.work, dtMs, target, expectedGap);
      return true;
    }
    // ---------- entorno vivo (src/living-world.js) ----------
    // A simulação anda em tempo real (não depende da velocidade da partida). Carros parados, ônibus, ambulantes e
    // policiais ficam numa camada em cache refeita só quando alguém estaciona ou sai; o que anda é desenhado por quadro.
    function drawWorld(c, state, dt) {
      const w = v.world, m = v.model; if (!w || !m) return;
      const lvl = v.q.world ?? 1, night = m.time === 'noite', dir = state?.dir;
      if (!w.sim) w.sim = LW.createSim({ layout: w.lay, seed: m.seed, occupancy: m.occupancy, capacity: m.capacity, home: m.home.primary, away: m.away.primary, maxMoving: Math.round(22 * lvl), maxWalkers: Math.round(160 * lvl) });
      const sim = w.sim;
      if (lvl > 0 && !reduced()) {
        const e = v.empty || { home: 0, away: 0 }, leaving = e.home * (1 - m.awayShare) + e.away * m.awayShare;
        sim.update(Math.min(dt, .05), { minute: dir?.intro ? -1 : state?.minute ?? 0, ended: !!dir?.ended, leaving });
      }
      if (!w.park || (w.park.version !== sim.version && v.t - w.park.t > .45) || w.park.W !== v.W || w.park.H !== v.H || w.park.dpr !== v.ldpr) buildPark(w, sim, night);
      c.drawImage(w.park.canvas, 0, 0, v.W, v.H);
      if (lvl <= 0) return;
      // o que está fora da tela (câmera de TV) nem é desenhado
      const tv = v.tvNow || { x: v.W / 2, y: v.H / 2, z: 1 }, hw = v.W / 2 / tv.z + 40, hh = v.H / 2 / tv.z + 40;
      const seen = pt => Math.abs(pt[0] - tv.x) < hw && Math.abs(pt[1] - tv.y) < hh;
      const k = w.lay.k;
      for (const car of sim.cars) { const pt = G3(car.x, car.y); if (seen(pt)) drawCar(c, car.x, car.y, car.heading, car.color, night, k, true); }
      if (sim.police) { const pc = sim.police, pt = G3(pc.x, pc.y); if (seen(pt)) { drawCar(c, pc.x, pc.y, pc.heading, '#1d2b4a', night, k, true, 'policia', pc.light); } }
      // chegada das delegações: os dois ônibus descem a avenida e encostam na baía (com batedores na frente)
      if (v.aerial && v.openDur) w.lay.busBay.forEach((b, i) => {
        const kk = clamp((v.openT - i * .9) / (v.openDur * .62), 0, 1), e = 1 - (1 - kk) ** 3, y = mix(-30, b.y, e);
        drawBus(c, b.x, y, i ? m.away.primary : m.home.primary, night, k);
        if (kk < 1) for (const d of [9.5, 14.5]) { const py = y + d * k; drawCar(c, b.x, py, Math.PI / 2, '#1d2b4a', night, k, true, 'policia', Math.floor(v.t * 6 + i) % 2); }
      });
      // ambulância: giroflex quando há atendimento em campo
      const amb = w.lay.ambulance, ap = G3(amb.x, amb.y);
      if (seen(ap) && (dir?.medics || Math.floor(v.t * 1.2) % 9 === 0)) { const on = Math.floor(v.t * 6) % 2; c.fillStyle = on ? '#ff3b30' : '#ffffff'; const tp = G3(amb.x, amb.y, 2.6 * k); c.fillRect(tp[0] - 2, tp[1] - 2, 4, 3); if (night) { c.fillStyle = 'rgba(255,60,48,.18)'; c.beginPath(); c.arc(tp[0], tp[1], 12, 0, 7); c.fill(); } }
      // metrô
      if (w.lay.metro) for (const t of sim.trains) for (let i = 0; i < 4; i++) {
        const y = t.y - i * 19 * k, x = w.lay.metro.x, pt = G3(x, y); if (!seen(pt)) continue;
        const L = 18 * k, Wd = 2.9 * k, q = [G3(x - Wd / 2, y - L / 2, 3 * k), G3(x + Wd / 2, y - L / 2, 3 * k), G3(x + Wd / 2, y + L / 2, 3 * k), G3(x - Wd / 2, y + L / 2, 3 * k)];
        const side = [G3(x + Wd / 2, y - L / 2, 0), G3(x + Wd / 2, y + L / 2, 0), q[2], q[1]];
        c.fillStyle = night ? '#3a4250' : '#c9ced4'; poly(c, side); c.fill(); c.fillStyle = night ? '#525b68' : '#e6e9ec'; poly(c, q); c.fill();
        c.strokeStyle = night ? 'rgba(255,220,150,.8)' : '#2a63c6'; c.lineWidth = 1.4; const s0 = lerp2(side[0], side[3], .55), s1 = lerp2(side[1], side[2], .55); c.beginPath(); c.moveTo(s0[0], s0[1]); c.lineTo(s1[0], s1[1]); c.stroke();
      }
      // Esplanada em profundidade: bilheterias, catracas com grades de fila, lanchonetes, mesas e torcedores
      // desenhados de trás para a frente (quem está atrás de uma bilheteria fica escondido por ela).
      const items = w.props || (w.props = worldProps(w.lay, m));
      const list = w.drawList || (w.drawList = []), pool = w.walkerPool || (w.walkerPool = []);
      list.length = 0;
      for (const it of items) { const pt = G3(it.cx, it.cy); if (seen(pt)) list.push(it); }
      let count = 0;
      for (const p of sim.walkers) { const pt = G3(p.x, p.y); if (seen(pt)) {
        const item = pool[count] || (pool[count] = {}); count++;
        item.y = p.y; item.walker = p; item.pt = pt; list.push(item);
      } }
      pool.length = count;
      list.sort((a, b2) => a.y - b2.y);
      for (const it of list) {
        if (it.walker) { drawWalker(c, it.walker, it.pt, k, night); continue; }
        it.draw(c, night);
      }
    }
    function drawWalker(c, p, pt, k, night) {
      const ppm = v.cam.wn / 105 * pt[2] * k, h = Math.max(2, 1.7 * ppm), bw = Math.max(1, .55 * ppm), step = p.moving ? Math.sin(p.t * 9) * (h * .06) : 0;
      if (p.through) c.globalAlpha = .75;
      c.fillStyle = night ? shade(p.color, -.45) : p.color; c.fillRect(pt[0] - bw / 2, pt[1] - h * .82 + step, bw, h * .55);
      c.fillStyle = night ? '#6b5444' : '#d9a77f'; c.fillRect(pt[0] - bw * .35, pt[1] - h + step, bw * .7, h * .2);
      c.fillStyle = night ? '#111' : '#2b2e33'; c.fillRect(pt[0] - bw / 2, pt[1] - h * .28, bw * .4, h * .28 + step); c.fillRect(pt[0] + bw * .1, pt[1] - h * .28, bw * .4, h * .28 - step);
      c.globalAlpha = 1;
    }
    // caixa em perspectiva: topo, frente (lado de cá) e a lateral que a câmera vê
    function box3(c, x0, x1, y0, y1, h0, h1, top, front, side) {
      const T = [G3(x0, y0, h1), G3(x1, y0, h1), G3(x1, y1, h1), G3(x0, y1, h1)];
      const sx = (x0 + x1) / 2 < 52.5 ? x1 : x0;
      c.fillStyle = side; poly(c, [G3(sx, y0, h0), G3(sx, y1, h0), G3(sx, y1, h1), G3(sx, y0, h1)]); c.fill();
      c.fillStyle = front; poly(c, [G3(x0, y1, h0), G3(x1, y1, h0), G3(x1, y1, h1), G3(x0, y1, h1)]); c.fill();
      c.fillStyle = top; poly(c, T); c.fill();
      return T;
    }
    function label(c, text, x, y, h, size, color) {
      const pt = G3(x, y, h), px = size * v.cam.wn / 105 * pt[2];
      if (px < 5) return;
      c.font = `800 ${Math.min(14, px).toFixed(1)}px system-ui, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = color; c.fillText(text, pt[0], pt[1]);
    }
    // Peças fixas da esplanada (calculadas uma vez por estádio). Cada uma tem a profundidade (y) e o desenho.
    function worldProps(lay, m) {
      const k = lay.k, out = [], home = m.home.primary;
      const rail = (xa, xb, y) => out.push({ y, cx: (xa + xb) / 2, cy: y, draw(c, night) {
        c.strokeStyle = night ? 'rgba(120,130,142,.45)' : '#8d949c'; c.lineWidth = 1;
        const a = G3(xa, y, .95 * k), z = G3(xb, y, .95 * k); c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(z[0], z[1]);
        const n = Math.max(1, Math.round(Math.abs(xb - xa) / (1.6 * k)));
        for (let i = 0; i <= n; i++) { const x = xa + (xb - xa) * i / n, p0 = G3(x, y, 0), p1 = G3(x, y, .95 * k); c.moveTo(p0[0], p0[1]); c.lineTo(p1[0], p1[1]); }
        c.stroke();
      } });
      // catracas: grades separando as filas, os postes com o braço que gira quando alguém passa e o pórtico do portão
      lay.gates.forEach((g, gi) => {
        const L = g.lanes, o = g.out, len = 4.6 * k;
        for (let j = 0; j <= L.length; j++) { const y = (j < L.length ? L[j].y : L[j - 1].y) - (j < L.length ? .575 : -.575) * k; rail(L[0].x + o * .25 * k, L[0].x + o * (.25 * k + len), y); }
        for (const ln of L) out.push({ y: ln.y + .01, cx: ln.x, cy: ln.y, draw(c, night) {
          const p0 = G3(ln.x, ln.y - .5 * k, 0), p1 = G3(ln.x, ln.y - .5 * k, 1 * k);
          c.fillStyle = night ? '#5a626c' : '#b9c0c7'; c.fillRect(p1[0] - 1.5, p1[1], 3, p0[1] - p1[1]);
          const ang = (1 - ln.spin) * Math.PI * 2 / 3, ax = ln.x + Math.cos(ang) * .2 * k * o, ay = ln.y - .5 * k + .9 * k * (.5 + .5 * Math.cos(ang * 1.5));
          const a = G3(ln.x, ln.y - .5 * k, .8 * k), z = G3(ax, Math.min(ay, ln.y + .45 * k), .8 * k);
          c.strokeStyle = night ? '#c7ccd2' : '#e6e9ec'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(z[0], z[1]); c.stroke();
          c.fillStyle = ln.spin > .05 ? '#38d26b' : night ? '#d23a32' : '#b8322c'; c.fillRect(p1[0] - 1, p1[1] - 2, 2, 2);
        } });
        const ya = L[0].y - .9 * k, yb = L[L.length - 1].y + .9 * k, px = g.x + o * .2 * k;
        out.push({ y: yb, cx: px, cy: g.y, draw(c, night) {
          const col = night ? shade(home, -.45) : home;
          for (const y of [ya, yb]) { const b0 = G3(px, y, 0), b1 = G3(px, y, 3.2 * k); c.fillStyle = night ? '#3a3f46' : '#d4d0c8'; c.fillRect(b1[0] - 2, b1[1], 4, b0[1] - b1[1]); }
          const t0 = G3(px, ya, 3.2 * k), t1 = G3(px, yb, 3.2 * k), t2 = G3(px, yb, 3.9 * k), t3 = G3(px, ya, 3.9 * k);
          c.fillStyle = col; poly(c, [t0, t1, t2, t3]); c.fill();
          label(c, 'PORTÃO ' + (Math.floor(gi / 2) + (g.side === 2 ? 4 : 1)), px, g.y, 3.55 * k, .62 * k, night ? '#f4e9c8' : '#ffffff');
          // segurança: câmeras no pórtico (e LED vermelho de gravação)
          if ((m.services?.security || 0) >= 1) for (const y of [ya, yb]) {
            const cm = G3(px, y, 3.25 * k), sz = Math.max(1.5, .35 * k * v.cam.wn / 105 * cm[2]);
            c.fillStyle = night ? '#9aa1a8' : '#2b2f35'; c.beginPath(); c.arc(cm[0] + o * sz, cm[1] + sz, sz, 0, 7); c.fill();
            if (Math.floor(v.t * 1.5 + gi) % 2) { c.fillStyle = '#ff3b30'; c.fillRect(cm[0] + o * sz - .8, cm[1] + sz - .8, 1.6, 1.6); }
          }
        } });
      });
      // bilheterias: guichês com vidro, toldo e letreiro; à noite, luz acesa
      for (const b of lay.booths || []) {
        const x0 = b.x - b.d, x1 = b.x + b.d, y0 = b.y - b.half, y1 = b.y + b.half;
        out.push({ y: y1, cx: b.x, cy: b.y, draw(c, night) {
          box3(c, x0, x1, y0, y1, 0, 2.7 * k, night ? '#2c3138' : '#c9c3b6', night ? '#3e444c' : '#ece6da', night ? '#33383f' : '#d9d3c6');
          const fx = b.out > 0 ? x1 : x0;
          for (const wdw of b.windows) {
            const q = [G3(fx, wdw.y - .5 * k, 1 * k), G3(fx, wdw.y + .5 * k, 1 * k), G3(fx, wdw.y + .5 * k, 2 * k), G3(fx, wdw.y - .5 * k, 2 * k)];
            c.fillStyle = night ? 'rgba(255,214,140,.9)' : 'rgba(70,110,140,.85)'; poly(c, q); c.fill();
          }
          // toldo para o lado da fila e o letreiro no alto da frente
          const tw = [G3(fx, y0, 2.7 * k), G3(fx, y1, 2.7 * k), G3(fx + b.out * 1.1 * k, y1, 2.3 * k), G3(fx + b.out * 1.1 * k, y0, 2.3 * k)];
          c.fillStyle = night ? shade(home, -.5) : home; poly(c, tw); c.fill();
          const s0 = [G3(x0, y1, 2.05 * k), G3(x1, y1, 2.05 * k), G3(x1, y1, 2.6 * k), G3(x0, y1, 2.6 * k)];
          c.fillStyle = night ? '#141820' : '#1f2833'; poly(c, s0); c.fill();
          label(c, 'BILHETERIA', b.x, y1, 2.33 * k, .5 * k, night ? '#ffd88a' : '#f2f2ee');
          if (night) { c.fillStyle = 'rgba(255,210,130,.12)'; const g0 = G3(fx + b.out * 1.4 * k, b.y, 0); c.beginPath(); c.ellipse(g0[0], g0[1], 26, 10, 0, 0, 7); c.fill(); }
        } });
      }
      // lanchonetes: quiosque com toldo listrado, balcão, cardápio e mesas altas
      for (const sn of lay.snacks || []) {
        const x0 = sn.x - sn.d, x1 = sn.x + sn.d, y0 = sn.y - sn.half, y1 = sn.y + sn.half;
        out.push({ y: y1, cx: sn.x, cy: sn.y, draw(c, night) {
          box3(c, x0, x1, y0, y1, 0, 2.5 * k, night ? '#3a2e26' : '#c99a5c', night ? '#4a3a2c' : '#e2b778', night ? '#3f3228' : '#d2a566');
          const fx = sn.out > 0 ? x1 : x0;
          for (let i = 0; i < 6; i++) { // toldo listrado
            const ya = y0 + (y1 - y0) * i / 6, yb = y0 + (y1 - y0) * (i + 1) / 6;
            c.fillStyle = i % 2 ? (night ? '#5a5650' : '#f4f1ea') : (night ? '#6a2420' : '#d23a32');
            poly(c, [G3(fx, ya, 2.5 * k), G3(fx, yb, 2.5 * k), G3(fx + sn.out * 1.3 * k, yb, 2.05 * k), G3(fx + sn.out * 1.3 * k, ya, 2.05 * k)]); c.fill();
          }
          const bal = [G3(fx, y0 + .2 * k, 1.05 * k), G3(fx, y1 - .2 * k, 1.05 * k), G3(fx + sn.out * .35 * k, y1 - .2 * k, 1.05 * k), G3(fx + sn.out * .35 * k, y0 + .2 * k, 1.05 * k)];
          c.fillStyle = night ? '#8a7a66' : '#f1ece2'; poly(c, bal); c.fill();
          const s0 = [G3(x0, y1, 1.75 * k), G3(x1, y1, 1.75 * k), G3(x1, y1, 2.35 * k), G3(x0, y1, 2.35 * k)];
          c.fillStyle = night ? '#1b1410' : '#3b2618'; poly(c, s0); c.fill();
          label(c, 'LANCHES', sn.x, y1, 2.05 * k, .5 * k, night ? '#ffc86a' : '#ffd36b');
          if (night) { c.fillStyle = 'rgba(255,190,110,.14)'; const g0 = G3(fx + sn.out * 1.6 * k, sn.y, 0); c.beginPath(); c.ellipse(g0[0], g0[1], 24, 9, 0, 0, 7); c.fill(); }
        } });
        for (const tb of sn.tables) out.push({ y: tb.y - .01, cx: tb.x, cy: tb.y, draw(c, night) {
          const p0 = G3(tb.x, tb.y, 0), p1 = G3(tb.x, tb.y, 1.1 * k), r0 = Math.max(2, .45 * k * v.cam.wn / 105 * p1[2]);
          c.strokeStyle = night ? '#55595f' : '#6d737a'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(p0[0], p0[1]); c.lineTo(p1[0], p1[1]); c.stroke();
          c.fillStyle = night ? '#4a4f56' : '#e9e6df'; c.beginPath(); c.ellipse(p1[0], p1[1], r0, r0 * .45, 0, 0, 7); c.fill();
        } });
      }
      // food trucks da praça de alimentação
      for (const tr of lay.trucks || []) out.push({ y: tr.y + 1.2 * k, cx: tr.x, cy: tr.y, draw(c, night) {
        const x0 = tr.x - 2.6 * k, x1 = tr.x + 2.6 * k, y0 = tr.y - 1.1 * k, y1 = tr.y + 1.1 * k;
        box3(c, x0, x1, y0, y1, .5 * k, 2.7 * k, night ? '#3b3f46' : '#f1eee7', night ? '#4a4038' : shade(m.home.primary, .1), night ? '#3a3530' : '#e7e2d8');
        const win = [G3(x0 + 1 * k, y1, 1.3 * k), G3(x1 - 1.4 * k, y1, 1.3 * k), G3(x1 - 1.4 * k, y1, 2.1 * k), G3(x0 + 1 * k, y1, 2.1 * k)];
        c.fillStyle = night ? 'rgba(255,205,130,.9)' : '#2c3540'; poly(c, win); c.fill();
        const aw = [G3(x0 + .8 * k, y1, 2.3 * k), G3(x1 - 1.2 * k, y1, 2.3 * k), G3(x1 - 1.2 * k, y1 + .9 * k, 2 * k), G3(x0 + .8 * k, y1 + .9 * k, 2 * k)];
        c.fillStyle = night ? '#5a2020' : '#e0b53a'; poly(c, aw); c.fill();
        for (const wx of [x0 + 1.1 * k, x1 - 1.1 * k]) { const wp = G3(wx, y1, .35 * k), r0 = Math.max(1.5, .35 * k * v.cam.wn / 105 * wp[2]); c.fillStyle = '#16181b'; c.beginPath(); c.arc(wp[0], wp[1], r0, 0, 7); c.fill(); }
      } });
      // museu e loja oficial: caixa de vidro com faixa na cor do clube; no nível do tour, letreiro aceso
      if (lay.museum) { const mu = lay.museum; out.push({ y: mu.y + mu.half, cx: mu.x, cy: mu.y, draw(c, night) {
        const x0 = mu.x - mu.d, x1 = mu.x + mu.d, y0 = mu.y - mu.half, y1 = mu.y + mu.half, hh = (3.2 + mu.level * .6) * k;
        box3(c, x0, x1, y0, y1, 0, hh, night ? '#1c2129' : '#d9dde2', night ? '#22303e' : '#8fb2cc', night ? '#1d2834' : '#7c9db6');
        for (let i = 1; i < 4; i++) { const a = G3(x0 + (x1 - x0) * i / 4, y1, 0), z = G3(x0 + (x1 - x0) * i / 4, y1, hh); c.strokeStyle = night ? 'rgba(255,214,150,.35)' : 'rgba(255,255,255,.45)'; c.lineWidth = 1; c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(z[0], z[1]); c.stroke(); }
        const band = [G3(x0, y1, hh - .9 * k), G3(x1, y1, hh - .9 * k), G3(x1, y1, hh - .2 * k), G3(x0, y1, hh - .2 * k)];
        c.fillStyle = night ? shade(m.home.primary, -.2) : m.home.primary; poly(c, band); c.fill();
        label(c, mu.level >= 2 ? 'MUSEU' : 'LOJA', mu.x, y1, hh - .55 * k, .55 * k, '#ffffff');
        if (night) { c.fillStyle = 'rgba(160,200,255,.1)'; const g0 = G3(mu.x, y1 + 1.5 * k, 0); c.beginPath(); c.ellipse(g0[0], g0[1], 30, 10, 0, 0, 7); c.fill(); }
      } }); }
      // canteiro de obras na esplanada: tapume, betoneira, operários de colete e guindaste
      if (lay.site) { const st = lay.site; out.push({ y: st.y + st.half, cx: st.x, cy: st.y, draw(c, night) {
        const x0 = st.x - st.d, x1 = st.x + st.d, y0 = st.y - st.half, y1 = st.y + st.half, wk = v.model.works;
        // esqueleto subindo com o andamento da obra
        const hh = (1 + 2.4 * (wk?.progress ?? .5)) * k;
        box3(c, x0 + .4 * k, x1 - .4 * k, y0 + .4 * k, y1 - .4 * k, 0, hh, night ? '#2a2d31' : '#b9b4aa', night ? '#33363b' : '#cfcac0', night ? '#2d3034' : '#c3beb4');
        for (let i = 1; i < 4; i++) { const a = G3(x0 + .4 * k, y0 + (y1 - y0) * i / 4, hh), z = G3(x1 - .4 * k, y0 + (y1 - y0) * i / 4, hh); c.strokeStyle = 'rgba(90,60,20,.6)'; c.lineWidth = 1; c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(z[0], z[1]); c.stroke(); }
        // tapume listrado (frente)
        for (let i = 0; i < 8; i++) { const xa = x0 + (x1 - x0) * i / 8, xb = x0 + (x1 - x0) * (i + 1) / 8; c.fillStyle = i % 2 ? (night ? '#5a4a1a' : '#f0c419') : (night ? '#2a2a2a' : '#2b2b2b'); poly(c, [G3(xa, y1, 0), G3(xb, y1, 0), G3(xb, y1, 1.1 * k), G3(xa, y1, 1.1 * k)]); c.fill(); }
        // guindaste
        const base = G3(st.x + st.d * .6 * (st.x < 0 ? -1 : 1), y0 + .8 * k, 0), top = G3(st.x + st.d * .6 * (st.x < 0 ? -1 : 1), y0 + .8 * k, 11 * k), jib = G3(st.x - st.d * 2.2 * (st.x < 0 ? -1 : 1), y0 + .8 * k, 11 * k);
        c.strokeStyle = night ? '#6b5a20' : '#e2b021'; c.lineWidth = 2; c.beginPath(); c.moveTo(base[0], base[1]); c.lineTo(top[0], top[1]); c.lineTo(jib[0], jib[1]); c.stroke();
        const sw = Math.sin(v.t * .6) * .25, hook = lerp2(top, jib, .55 + sw * .3);
        c.strokeStyle = 'rgba(30,30,30,.7)'; c.lineWidth = .8; c.beginPath(); c.moveTo(hook[0], hook[1]); c.lineTo(hook[0], hook[1] + (base[1] - top[1]) * .5); c.stroke();
        if (night) { c.fillStyle = '#ff3b30'; c.fillRect(top[0] - 1.5, top[1] - 3, 3, 3); }
        // operários
        for (let i = 0; i < 3; i++) { const wx = x0 + (x1 - x0) * (.2 + i * .3), wy = y1 + .8 * k + Math.sin(v.t * .8 + i * 2) * .3 * k, pt = G3(wx, wy), ppm = v.cam.wn / 105 * pt[2] * k, h = Math.max(2, 1.7 * ppm), bw = Math.max(1, .55 * ppm);
          c.fillStyle = '#ff7a1a'; c.fillRect(pt[0] - bw / 2, pt[1] - h * .82, bw, h * .55); c.fillStyle = '#f1f1ee'; c.fillRect(pt[0] - bw * .4, pt[1] - h * 1.02, bw * .8, h * .18); c.fillStyle = '#2b2e33'; c.fillRect(pt[0] - bw / 2, pt[1] - h * .28, bw, h * .28); }
      } }); }
      return out;
    }
    function G3(x, y, h = 0) { return v.cam.p(x / 1.05, y / .68, h); }
    // carro em perspectiva (corpo, teto, para-brisa, sombra); viatura com giroflex; à noite, faróis
    function drawCar(c, x, y, heading, color, night, k, moving, kind, light = 0) {
      const L = (kind === 'ambulancia' ? 5.6 : 4.4) * k, Wd = 1.85 * k, hx = Math.cos(heading), hy = Math.sin(heading), nx = -hy, ny = hx;
      const at = (u, s2, h = 0) => G3(x + hx * u + nx * s2, y + hy * u + ny * s2, h);
      const box = (u0, u1, w2, h) => [at(u0, -w2, h), at(u1, -w2, h), at(u1, w2, h), at(u0, w2, h)];
      c.fillStyle = 'rgba(0,0,0,.3)'; poly(c, box(-L / 2 + .3 * k, L / 2 + .3 * k, Wd / 2 + .2 * k, 0)); c.fill();
      const body = kind === 'ambulancia' ? '#f3f4f2' : color;
      c.fillStyle = night ? shade(body, -.6) : body; poly(c, box(-L / 2, L / 2, Wd / 2, .9 * k)); c.fill();
      c.fillStyle = night ? 'rgba(0,0,0,.45)' : shade(body, -.22); poly(c, box(-L * .22, L * .2, Wd * .36, 1.4 * k)); c.fill();
      c.fillStyle = night ? '#0d1218' : 'rgba(150,190,220,.85)'; poly(c, box(L * .2, L * .34, Wd * .4, 1.2 * k)); c.fill();
      if (kind === 'policia') { c.fillStyle = night ? '#d9dde2' : '#f1f1ee'; poly(c, box(-L * .22, L * .2, Wd * .12, 1.45 * k)); c.fill(); const on = Math.floor(light * 5) % 2; const a = at(0, -Wd * .25, 1.6 * k), z = at(0, Wd * .25, 1.6 * k); c.fillStyle = on ? '#ff3b30' : '#2f6bff'; c.fillRect(a[0] - 1.5, a[1] - 1.5, 3, 2.5); c.fillStyle = on ? '#2f6bff' : '#ff3b30'; c.fillRect(z[0] - 1.5, z[1] - 1.5, 3, 2.5); }
      if (kind === 'ambulancia') { c.fillStyle = '#d23a32'; poly(c, box(-L / 2, L / 2, Wd / 2 + .01, .55 * k).map((p, i) => i < 2 ? p : p)); c.globalAlpha = .9; poly(c, [at(-L / 2, Wd / 2, .45 * k), at(L / 2, Wd / 2, .45 * k), at(L / 2, Wd / 2, .7 * k), at(-L / 2, Wd / 2, .7 * k)]); c.fill(); c.globalAlpha = 1; }
      if (night && moving) { const f = at(L / 2, 0, .5 * k), r2 = at(-L / 2, 0, .5 * k); c.fillStyle = 'rgba(255,245,210,.9)'; c.fillRect(f[0] - 1.5, f[1] - 1, 3, 2); c.fillStyle = 'rgba(255,40,30,.85)'; c.fillRect(r2[0] - 1.2, r2[1] - 1, 2.4, 2); c.fillStyle = 'rgba(255,240,200,.08)'; const ff = at(L / 2 + 6 * k, 0); c.beginPath(); c.moveTo(f[0], f[1]); c.lineTo(ff[0] - 8, ff[1]); c.lineTo(ff[0] + 8, ff[1]); c.fill(); }
    }
    // camada em cache: carros parados, ônibus das delegações e de torcida, ambulância, ambulantes e policiais
    function buildPark(w, sim, night) {
      v.perf.park++;
      const { W, H, ldpr: dpr, model: m } = v, k = w.lay.k;
      const cv = w.park?.canvas && w.park.canvas.width === Math.round(W * dpr) && w.park.canvas.height === Math.round(H * dpr) ? w.park.canvas : off(W * dpr, H * dpr);
      const c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H);
      const rc = rng(m.seed + 77), colors = ['#c8352f', '#f1f1ee', '#2f63c0', '#1d2024', '#a7adb4', '#e0b53a', '#3a7d4a', '#7a2f3a', '#f1f1ee', '#a7adb4'];
      for (const s of sim.slots) { const col = colors[Math.floor(rc() * colors.length)]; if (s.state === 2) drawCar(c, s.x, s.y, s.half ? Math.PI : 0, col, night, k, false); }
      // ônibus das delegações (cores dos clubes) na beira da avenida
      // (na abertura da transmissão o ônibus de cada delegação ainda está chegando: é desenhado andando em drawWorld)
      w.lay.busBay.forEach((b, i) => { const col = i ? m.away.primary : m.home.primary; if (!v.aerial) drawBus(c, b.x, b.y, col, night, k); drawBus(c, b.x, b.y + 15 * k, i ? shade(m.away.primary, -.2) : '#f1f1ee', night, k); });
      drawCar(c, w.lay.ambulance.x, w.lay.ambulance.y, Math.PI / 2, '#f3f4f2', night, k, false, 'ambulancia');
      // ambulantes: carrinho com guarda-sol
      w.lay.vendors.forEach((p, i) => {
        const pt = G3(p.x, p.y), ppm = v.cam.wn / 105 * pt[2] * k;
        c.fillStyle = night ? '#3a3f46' : '#d8d2c4'; c.fillRect(pt[0] - ppm * .8, pt[1] - ppm * .9, ppm * 1.6, ppm * .9);
        c.fillStyle = night ? shade(['#d23a32', '#2f6bff', '#e0b53a'][i % 3], -.5) : ['#d23a32', '#2f6bff', '#e0b53a'][i % 3];
        c.beginPath(); c.ellipse(pt[0], pt[1] - ppm * 2.2, ppm * 1.3, ppm * .55, 0, 0, 7); c.fill();
        c.strokeStyle = '#555'; c.lineWidth = 1; c.beginPath(); c.moveTo(pt[0], pt[1] - ppm * .9); c.lineTo(pt[0], pt[1] - ppm * 2.2); c.stroke();
      });
      // policiamento nos portões: colete refletivo
      for (const o of sim.officers) {
        const pt = G3(o.x, o.y), ppm = v.cam.wn / 105 * pt[2] * k, h = Math.max(2, 1.8 * ppm), bw = Math.max(1, .6 * ppm);
        c.fillStyle = night ? '#141a26' : '#1d2b4a'; c.fillRect(pt[0] - bw / 2, pt[1] - h * .85, bw, h * .85);
        c.fillStyle = '#d7f23a'; c.fillRect(pt[0] - bw / 2, pt[1] - h * .7, bw, h * .22);
        c.fillStyle = night ? '#6b5444' : '#b07d56'; c.fillRect(pt[0] - bw * .35, pt[1] - h, bw * .7, h * .17);
      }
      w.park = { canvas: cv, version: sim.version, t: v.t, W, H, dpr };
    }
    function drawBus(c, x, y, color, night, k) {
      const L = 12 * k, Wd = 2.55 * k, Hh = 3.3 * k;
      const top = [G3(x - Wd / 2, y - L / 2, Hh), G3(x + Wd / 2, y - L / 2, Hh), G3(x + Wd / 2, y + L / 2, Hh), G3(x - Wd / 2, y + L / 2, Hh)];
      const side = [G3(x + Wd / 2, y - L / 2, 0), G3(x + Wd / 2, y + L / 2, 0), top[2], top[1]];
      const front = [G3(x - Wd / 2, y + L / 2, 0), G3(x + Wd / 2, y + L / 2, 0), top[2], top[3]];
      c.fillStyle = 'rgba(0,0,0,.3)'; poly(c, [G3(x - Wd / 2 + .4, y - L / 2 + .4), G3(x + Wd / 2 + .6, y - L / 2 + .4), G3(x + Wd / 2 + .6, y + L / 2 + .6), G3(x - Wd / 2 + .4, y + L / 2 + .6)]); c.fill();
      c.fillStyle = night ? shade(color, -.55) : shade(color, -.1); poly(c, side); c.fill(); poly(c, front); c.fill();
      c.fillStyle = night ? shade(color, -.45) : color; poly(c, top); c.fill();
      c.fillStyle = night ? 'rgba(255,214,150,.55)' : 'rgba(20,28,38,.7)'; poly(c, [lerp2(side[0], side[3], .5), lerp2(side[1], side[2], .5), lerp2(side[1], side[2], .85), lerp2(side[0], side[3], .85)]); c.fill();
    }
    // Quadro do replay no formato do diretor (o que não está gravado continua vindo do ao vivo).
    function replayDir(live, rf) {
      const none = { value: null };
      return Object.create(live, {
        players: { value: rf.players }, ball: { value: rf.ball }, ref: { value: rf.ref }, owner: { value: rf.owner }, t: { value: rf.t },
        flight: none, mark: none, spray: none, medics: none, party: none, woodwork: none,
        net: { value: rf.net && rf.net.until > rf.t ? rf.net : null },
      });
    }
    // Câmera de TV: segue a bola com zoom, um pouco à frente de quem ataca, com movimento suave (sem tranco).
    // Abre o plano na entrada dos times, no fim do jogo e quando a opção está desligada; no replay fecha mais.
    function tvCamera(state, dt) {
      const tv = v.tv ||= { x: v.W / 2, y: v.H / 2, z: 1 };
      const dir = state?.dir, on = v.cfg.tvCamera && dir && !reduced() && !dir.intro && !dir.ended && !v.invasion;
      let tx = v.W / 2, ty = v.H / 2, tz = 1, rate = 1.4;
      if (on) {
        const b = dir.ball, fl = dir.flight, party = dir.party;
        let fx = b.x, fy = b.y;
        if (party) {
          // comemoração: a câmera vai em quem comemora
          let n = 0, sx = 0, sy = 0;
          for (const p of dir.players.values()) if (p.side === party.side && ['celebrate', 'slide', 'badge', 'wave'].includes(p.pose)) { sx += p.x; sy += p.y; n++; }
          if (n) { fx = sx / n; fy = sy / n; }
        } else if (fl) { fx = mix(b.x, fl.tx, fl.shot ? .3 : .45); fy = mix(b.y, fl.ty, fl.shot ? .3 : .45); }
        else { const own = dir.owner && dir.players.get(dir.owner); if (own) fx += (own.side === 'home' ? 1 : -1) * 5; }
        const [sx, sy] = v.cam.p(clamp(fx, -2, 102), clamp(fy, 0, 100));
        tx = sx; ty = sy - v.H * .03;
        const portrait = v.W / v.H < 1.15;
        tz = (opts.multi ? 1.22 : portrait ? 1.3 : 1.45) * (v.replay ? 1.12 : party ? .92 : 1);
        rate = v.replay ? 3.2 : 2.1;
        if (v.replay && v.replayAngle === 'aberto') { tz = opts.multi ? 1.05 : 1.12; rate = 1.6; }
        else if (v.replay && v.replayAngle === 'gol') {
          // câmera parada na boca do gol de quem sofreu: a bola chega até ela
          const gx = v.replay.side === 'away' ? 0 : 100, [gsx, gsy] = v.cam.p(mix(gx, fx, .35), mix(50, fy, .35));
          tx = gsx; ty = gsy - v.H * .02; tz = (opts.multi ? 1.3 : 1.75); rate = 2.4;
        }
      }
      if (v.aerial && v.openDur) {
        // tomada aérea: aproximação lenta e contínua em direção ao estádio
        const k = clamp(v.openT / v.openDur, 0, 1), e = k * k * (3 - 2 * k);
        const [sx, sy] = v.cam.p(50, 50); tx = mix(v.W / 2, sx, e); ty = mix(v.H / 2, sy, e); tz = 1 + .3 * e; rate = 6;
      }
      // Câmera dirigida (opcional, só para gravações: vídeos e capturas). Não mexe na partida, só no enquadramento.
      const cine = typeof v.cine === 'function' ? v.cine(state, v.t) : v.cine;
      if (cine) {
        if (cine.x != null) { const [sx, sy] = v.cam.p(cine.x, cine.y); tx = sx; ty = sy; }
        if (cine.z != null) tz = cine.z;
        if (cine.rate != null) rate = cine.rate;
        if (cine.cut) v.tvCut = true;
      }
      const cut = v.tvCut; v.tvCut = false;
      const k = cut ? 1 : 1 - Math.exp(-dt * rate), kz = cut ? 1 : 1 - Math.exp(-dt * (cine?.zrate ?? 1.2));
      tv.z += (tz - tv.z) * kz; tv.x += (tx - tv.x) * k; tv.y += (ty - tv.y) * k;
      const hw = v.W / (2 * tv.z), hh = v.H / (2 * tv.z);
      tv.x = clamp(tv.x, hw, v.W - hw); tv.y = clamp(tv.y, hh, v.H - hh);
      return tv;
    }
    // tela ↔ mundo (o zoom da câmera de TV), para os toques e o nome do técnico
    const toWorld = (x, y) => { const tv = v.tv || { x: v.W / 2, y: v.H / 2, z: 1 }; return [(x - v.W / 2) / tv.z + tv.x, (y - v.H / 2) / tv.z + tv.y]; };
    const toScreen = (x, y) => { const tv = v.tv || { x: v.W / 2, y: v.H / 2, z: 1 }; return [(x - tv.x) * tv.z + v.W / 2, (y - tv.y) * tv.z + v.H / 2]; };
    // Grafismo do replay: faixa de entrada/saída nas cores de quem marcou, tarjas de cinema, selo REPLAY com o
    // andamento e o aviso de que um toque pula.
    function drawReplay(c) {
      const { W, H } = v, m = v.model, w = v.wipe, rf = v.replay;
      if (rf) {
        const k = clamp((v.t - (w?.into ? w.t : 0)) / .35, 0, 1), bar = H * .055 * k;
        c.fillStyle = 'rgba(0,0,0,.82)'; c.fillRect(0, 0, W, bar); c.fillRect(0, H - bar, W, bar);
        const g = c.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .35, W / 2, H / 2, Math.max(W, H) * .75);
        g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.35)'); c.fillStyle = g; c.fillRect(0, 0, W, H);
        const size = clamp(W / 52, 10, 17), pal = rf.side === 'away' ? m.away : m.home;
        c.save(); c.font = '900 ' + Math.round(size) + 'px system-ui, sans-serif'; c.textBaseline = 'middle';
        // Melhores momentos (fim de jogo): qual gol, de quem e em que minuto.
        const hl = rf.hl != null, who = rf.scorer && v.rlabels?.get(rf.scorer)?.name, when = rf.tick != null && v.clockOf ? v.clockOf(rf.tick) : '';
        const label = hl ? 'MELHORES MOMENTOS' : 'REPLAY · ' + ({ perto: 'CÂMERA PRINCIPAL', aberto: 'PLANO ABERTO', gol: 'ATRÁS DO GOL' }[v.replayAngle] || 'CÂMERA PRINCIPAL'), sub = hl ? ['Gol ' + (rf.hl + 1) + ' de ' + rf.total, who, when && when + "'"].filter(Boolean).join(' · ') : '';
        c.font = '700 ' + Math.round(size * .78) + 'px system-ui, sans-serif'; const sw = sub ? c.measureText(sub).width : 0;
        c.font = '900 ' + Math.round(size) + 'px system-ui, sans-serif';
        const tw = Math.max(c.measureText(label).width, sw), bw = tw + size * 2.6, bh = size * (sub ? 3.1 : 2);
        // embaixo, à direita: em cima ficam o placar e os painéis; à esquerda, os lances
        const x = W - bw - size * .8, y = H - bar - bh - size * .7;
        c.globalAlpha = k;
        c.fillStyle = 'rgba(8,12,18,.88)'; roundRect(c, x, y, bw, bh, size * .45); c.fill();
        c.fillStyle = pal.primary; c.fillRect(x, y, size * .5, bh);
        c.fillStyle = '#fff'; c.fillText(label, x + size * 1.15, y + (sub ? size * 1.05 : bh * .52));
        if (sub) { c.font = '700 ' + Math.round(size * .78) + 'px system-ui, sans-serif'; c.fillStyle = 'rgba(255,255,255,.78)'; c.fillText(sub, x + size * 1.15, y + size * 2.1); c.font = '900 ' + Math.round(size) + 'px system-ui, sans-serif'; }
        // ponto "gravando" piscando + barra do andamento
        if (Math.sin(v.t * 6) > -.2) { c.fillStyle = '#ff4a4a'; c.beginPath(); c.arc(x + bw - size * .75, y + (sub ? size * 1.05 : bh / 2), size * .26, 0, 7); c.fill(); }
        c.fillStyle = 'rgba(255,255,255,.18)'; c.fillRect(x + size * .5, y + bh - 3, bw - size * .5, 3);
        c.fillStyle = v.cfg.accent; c.fillRect(x + size * .5, y + bh - 3, (bw - size * .5) * rf.progress, 3);
        c.font = '700 ' + Math.round(size * .72) + 'px system-ui, sans-serif'; c.fillStyle = 'rgba(255,255,255,.7)'; c.textAlign = 'center';
        if (bar > 6) c.fillText(hl ? (rf.total > 1 ? 'Toque para o próximo gol' : 'Fim de jogo') : 'Toque para pular', W / 2, H - bar / 2);
        c.restore();
      }
      // faixa de transição (entra e sai do replay): passa pela tela na cor do clube
      if (w && v.t - w.t < .45) {
        const k = (v.t - w.t) / .45, pal = w.side === 'away' ? m.away : m.home, x = -W * .4 + k * W * 1.8;
        c.save(); c.globalAlpha = Math.sin(k * Math.PI) * .9;
        c.fillStyle = pal.primary; c.beginPath(); c.moveTo(x, 0); c.lineTo(x + W * .28, 0); c.lineTo(x + W * .18, H); c.lineTo(x - W * .1, H); c.closePath(); c.fill();
        c.fillStyle = pal.secondary || '#fff'; c.beginPath(); c.moveTo(x + W * .28, 0); c.lineTo(x + W * .31, 0); c.lineTo(x + W * .21, H); c.lineTo(x + W * .18, H); c.closePath(); c.fill();
        c.restore();
      }
    }
    // Grafismos da transmissão: na tomada aérea, selo AO VIVO com o estádio e o confronto (e o aviso de que um toque
    // pula); na entrada pelo túnel, as duas escalações nas laterais da tela, nas cores dos clubes.
    function drawBroadcast(c, state) {
      const dir = state?.dir, m = v.model; if (!dir || !m || opts.multi || v.cfg.broadcast === false) { v.lineT = null; return; }
      const { W, H } = v, size = clamp(W / 52, 10, 18);
      if (v.aerial && v.openDur) {
        const a = clamp((v.openT - .5) / .5, 0, 1) * clamp((v.openDur - v.openT) / .4, 0, 1); if (a <= 0) return;
        c.save(); c.globalAlpha = a; c.textBaseline = 'middle';
        const name = m.stadiumName || 'Estádio do ' + shortName(m.homeName), x = size * 1.4, y = H - size * 6.2;
        c.font = '900 ' + Math.round(size * 1.35) + 'px system-ui, sans-serif'; const nw = c.measureText(name).width;
        c.font = '800 ' + Math.round(size * .95) + 'px system-ui, sans-serif';
        const match = shortName(m.homeName) + '  ×  ' + shortName(m.awayName), mw = c.measureText(match).width, bw = Math.max(nw, mw + size * 1.6) + size * 2.2;
        c.fillStyle = 'rgba(8,12,18,.86)'; roundRect(c, x, y, bw, size * 4.3, size * .4); c.fill();
        c.fillStyle = '#e0242b'; roundRect(c, x + size * 1.1, y - size * .7, size * 5.4, size * 1.4, size * .3); c.fill();
        c.fillStyle = '#fff'; c.font = '900 ' + Math.round(size * .8) + 'px system-ui, sans-serif'; c.fillText('AO VIVO', x + size * 1.55, y);
        if (Math.sin(v.t * 5) > -.3) { c.beginPath(); c.arc(x + size * 5.95, y, size * .22, 0, 7); c.fill(); }
        c.font = '900 ' + Math.round(size * 1.35) + 'px system-ui, sans-serif'; c.fillText(name, x + size * 1.1, y + size * 1.65);
        c.fillStyle = m.home.primary; c.fillRect(x + size * 1.1, y + size * 2.8, size * .5, size); c.fillStyle = m.away.primary; c.fillRect(x + size * 1.75, y + size * 2.8, size * .5, size);
        c.font = '800 ' + Math.round(size * .95) + 'px system-ui, sans-serif'; c.fillStyle = 'rgba(255,255,255,.86)'; c.fillText(match, x + size * 2.7, y + size * 3.3);
        c.font = '700 ' + Math.round(size * .75) + 'px system-ui, sans-serif'; c.textAlign = 'right'; c.fillStyle = 'rgba(255,255,255,.75)';
        c.fillText('Toque para pular', W - size * 1.2, H - size * 1.2);
        c.restore(); return;
      }
      if (!dir.intro || !state.labels?.size) { v.lineT = null; return; }
      v.lineT ??= v.t;
      const k = clamp((v.t - v.lineT) / .5, 0, 1), e = 1 - (1 - k) ** 3, labels = state.labels;
      const rows = side => [...dir.players.values()].filter(p => p.side === side && !p.medic && !p.ref).sort((a, b) => (b.keeper ? 1 : 0) - (a.keeper ? 1 : 0) || a.bu - b.bu || a.bv - b.bv).map(p => labels.get(p.id)).filter(Boolean);
      const fs = clamp(Math.min(W / 70, H / 30), 8, 14), lh = fs * 1.55, cw = fs * 13;
      for (const side of ['home', 'away']) {
        const list = rows(side); if (!list.length) continue;
        const pal = side === 'home' ? m.home : m.away, ch = lh * (list.length + 1.6), y = clamp(H * .5 - ch / 2, fs * 5, H - ch - fs);
        const x = side === 'home' ? mix(-cw, fs, e) : mix(W, W - cw - fs, e);
        c.save(); c.textBaseline = 'middle';
        c.fillStyle = 'rgba(8,12,18,.84)'; roundRect(c, x, y, cw, ch, fs * .4); c.fill();
        c.fillStyle = pal.primary; roundRect(c, x, y, cw, lh * 1.3, fs * .4); c.fill();
        c.fillStyle = pal.secondary && pal.secondary !== pal.primary ? pal.secondary : '#fff';
        c.font = '900 ' + Math.round(fs) + 'px system-ui, sans-serif'; c.fillText(shortName(side === 'home' ? m.homeName : m.awayName).toUpperCase(), x + fs * .7, y + lh * .66, cw - fs * 1.4);
        list.forEach((it, i) => {
          const ry = y + lh * (1.9 + i);
          c.font = '900 ' + Math.round(fs * .9) + 'px system-ui, sans-serif'; c.fillStyle = pal.primary === '#ffffff' ? '#ddd' : pal.primary; c.textAlign = 'right'; c.fillText(String(it.number || ''), x + fs * 2.1, ry);
          c.textAlign = 'left'; c.font = '700 ' + Math.round(fs * .9) + 'px system-ui, sans-serif'; c.fillStyle = 'rgba(255,255,255,.92)'; c.fillText(it.name || '', x + fs * 2.7, ry, cw - fs * 3.2);
        });
        c.restore();
      }
    }
    // Entrada dos times: a torcida levanta, sobe fumaça nos jogos grandes e aparece a legenda.
    function drawIntro(c, state) {
      const intro = !!state?.dir?.intro;
      if (intro && !v.intro) {
        v.excite.home = Math.max(v.excite.home, 1.1); v.excite.away = Math.max(v.excite.away, .8);
        if (v.cfg.flares && v.q.particles && v.model?.big) { flares('home', .8); flares('away', .4); }
        Audio.burst('chance');
      }
      v.intro = intro;
      if (!intro || v.aerial) return;
      if (!opts.multi && state?.labels?.size) return; // na tela de um jogo o quadro das escalações faz o papel da legenda
      v.excite.home = Math.max(v.excite.home, .8); v.excite.away = Math.max(v.excite.away, .6);
      const size = clamp(v.W / 46, 11, 22);
      c.save(); c.font = '800 ' + Math.round(size) + 'px system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
      const text = 'Os times entram em campo', w = c.measureText(text).width + size * 2, y = v.H * .42;
      c.fillStyle = 'rgba(0,0,0,.55)'; roundRect(c, v.W / 2 - w / 2, y - size, w, size * 2, size); c.fill();
      c.fillStyle = '#fff'; c.fillText(text, v.W / 2, y + 1); c.restore();
    }
    // Estádio esvaziando: cadeiras vazias por cima da torcida, em grupos (quem sai vai junto). O quanto cada lado
    // esvazia vem do placar e do minuto que a tela está mostrando (v.empty, ajustado em draw()).
    function ih(a, b, c, d) { let h = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 0x27d4eb2f, 0xc2b2ae35) ^ Math.imul(c + 0x165667b1, 0x27d4eb2f) ^ Math.imul(d + 0x61c88647, 0x85ebca6b); h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); h ^= h >>> 12; return (h >>> 0) % 1000 / 1000; }
    function emptyLayer() {
      const e = v.empty; if (!e || (e.home < .03 && e.away < .03) || !v.sectors?.length) return null;
      const key = Math.round(e.home * 20) + ':' + Math.round(e.away * 20) + ':' + v.W + 'x' + v.H;
      if (v.gaps && v.gaps.key === key) return v.gaps.canvas;
      const { W, H, ldpr: dpr } = v, cv = v.gaps?.canvas && v.gaps.canvas.width === Math.round(W * dpr) && v.gaps.canvas.height === Math.round(H * dpr) ? v.gaps.canvas : off(W * dpr, H * dpr);
      const c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H);
      const lvl = { home: Math.round(e.home * 20) / 20, away: Math.round(e.away * 20) / 20 }, seed = v.model.seed;
      for (const s of v.sectors) {
        const level = s.away ? lvl.away : lvl.home; if (level <= 0) continue;
        const [a, b, cc, d] = s.quad, top = Math.hypot(b[0] - a[0], b[1] - a[1]), hgt = Math.hypot(d[0] - a[0], d[1] - a[1]);
        const cs = clamp(hgt / 9, 1.6, 5.5), nu = Math.max(1, Math.ceil(top / cs)), nv = Math.max(1, Math.ceil(hgt / cs));
        c.fillStyle = s.seat || '#555'; const back = shade(s.seat || '#555', -.35);
        for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
          // ruído em blocos: fileiras inteiras esvaziam juntas, com alguns ainda sentados
          const block = ih(seed, s.seg * 7 + s.tier, Math.floor(i / 5), Math.floor(j / 3)), cell = ih(seed + 1, s.seg * 7 + s.tier, i, j);
          if (block * .7 + cell * .3 >= level) continue;
          const u = (i + .5) / nu, w = (j + .5) / nv, p = lerp2(lerp2(a, b, u), lerp2(d, cc, u), w);
          c.fillRect(p[0] - cs * .5, p[1] - cs * .7, cs, cs * 1.05);
          c.fillStyle = back; c.fillRect(p[0] - cs * .5, p[1] - cs * .7, cs, cs * .32); c.fillStyle = s.seat || '#555'; // encosto
        }
      }
      // As faixas da torcida ficam penduradas na frente das cadeiras: o vazio não é pintado por cima delas.
      for (const r of v.bannerRects || []) c.clearRect(r[0] - 1, r[1] - 1, r[2] - r[0] + 2, r[3] - r[1] + 2);
      v.gaps = { key, canvas: cv };
      return cv;
    }
    function drawCrowd(c, dt, calm) {
      const sp = v.sprites; if (!sp) return;
      const { W, ldpr: dpr } = v, motion = v.cfg.crowdMotion * (calm ? 0 : 1);
      v.wave += dt * (1.2 + Math.max(v.excite.home, v.excite.away) * 3);
      const aval = v.aval && motion > 0 && v.t - v.aval.t0 < 2.4 ? v.aval : null, ola = v.ola && motion > 0 ? v.ola : null;
      const front = ola ? (ola.dir > 0 ? -60 + (v.t - ola.t0) / ola.dur * (W + 120) : W + 60 - (v.t - ola.t0) / ola.dur * (W + 120)) : 0;
      // Agrupa faixas contíguas do mesmo sprite/altura. Sem movimento, uma única composição.
      // O deslocamento da avalanche continua individual quando necessário.
      // A câmera recorta o estádio; não envia tiras completamente fora da tela à GPU.
      const tv = v.tvNow || { x: W / 2, z: 1 }, left = tv.x - W / (2 * tv.z) - 4, right = tv.x + W / (2 * tv.z) + 4;
      let runX = 0, runW = 0, runFrame = 0, runDy = 0;
      const flushRun = () => {
        if (!runW) return;
        c.drawImage(sp.frames[runFrame], runX * dpr, 0, runW * dpr, v.H * dpr, runX, runDy, runW, v.H);
        runW = 0;
      };
      for (const col of sp.cols) {
        if (col.x + col.w < left || col.x > right) continue;
        const e = v.excite[col.side];
        // pula quando está animada; parada quando está tensa/triste
        let up = motion > 0 && (Math.sin(v.wave * (2 + e * 4) + col.phase) > 1 - e * 1.1 * motion);
        // ola: a faixa de colunas perto da frente da onda levanta junto
        if (ola && Math.abs(col.x + col.w / 2 - front) < 34) up = true;
        // avalanche: as colunas de quem comemora descem e voltam, em onda a partir do ponto do estouro
        let dy = 0;
        if (aval && col.side === aval.side) { const k = (v.t - aval.t0 - Math.abs(col.x - aval.x) / Math.max(200, W) * 1.1) / .9; if (k > 0 && k < 1) { dy = Math.sin(k * Math.PI) * 3.2; up = true; } }
        const frame = up ? 1 : 0;
        if (runW && (frame !== runFrame || dy !== runDy || col.x !== runX + runW)) flushRun();
        if (!runW) { runX = col.x; runFrame = frame; runDy = dy; }
        runW += col.w;
      }
      flushRun();
      drawMosaic(c);
      const gaps = emptyLayer();
      if (gaps) c.drawImage(gaps, 0, 0, v.W, v.H);
      // flashes de celular à noite / em partidas grandes
      if (!calm && v.q.particles && (v.model.time === 'noite' || v.model.big)) {
        const n = Math.round(4 * v.q.particles * (1 + Math.max(v.excite.home, v.excite.away)));
        c.fillStyle = 'rgba(255,255,255,.85)';
        for (let i = 0; i < n; i++) {
          if (Math.random() > .35) continue;
          const s = v.sectors[Math.floor(Math.random() * v.sectors.length)], p = lerp2(lerp2(s.quad[0], s.quad[1], Math.random()), lerp2(s.quad[3], s.quad[2], Math.random()), Math.random());
          c.fillRect(p[0], p[1], 1.4, 1.4);
        }
      }
      void W;
    }
    // Mosaico em etapas: os cartões sobem fileira por fileira na cor do clube, o desenho aparece da esquerda para a
    // direita, fica um tempo no alto e os cartões descem de cima para baixo.
    function drawMosaic(c) {
      const ms = v.mosaic; if (!ms || v.mosT == null) return;
      const t = v.t - v.mosT, [x0, y0, x1, y1] = ms.box, W = v.W, H = v.H, dpr = v.ldpr;
      if (t > 11 || !(x1 > x0)) return;
      const h = y1 - y0, w = x1 - x0;
      const part = (cv, cx0, cy0, cw, ch) => { if (cw <= 0 || ch <= 0) return; c.drawImage(cv, cx0 * dpr, cy0 * dpr, cw * dpr, ch * dpr, cx0, cy0, cw, ch); };
      if (t < 2.4) { const k = t / 2.4; part(ms.base, x0, y1 - h * k, w, h * k); return; }
      if (t < 4.2) { const k = (t - 2.4) / 1.8; part(ms.base, x0, y0, w, h); part(ms.full, x0, y0, w * k, h); return; }
      if (t < 9) { part(ms.full, x0, y0, w, h); return; }
      const k = 1 - (t - 9) / 2; part(ms.full, x0, y1 - h * k, w, h * k);
      void W; void H;
    }
    // Bandeirão: um pano enorme passando por cima de um setor, de um lado para o outro, ondulando.
    function drawBanderas(c, calm) {
      const list = v.banderas; if (!list?.length) return;
      for (let i = list.length - 1; i >= 0; i--) {
        const b = list[i], t = v.t - b.t0;
        if (t > b.life) { list.splice(i, 1); continue; }
        if (t < 0) continue;
        const pal = b.side === 'away' ? v.model.away : v.model.home, [a, bb, cc, d] = b.quad;
        const k = t / b.life, span = .55, u0 = b.dir > 0 ? -span + k * (1 + span) : 1 - k * (1 + span), u1 = u0 + span;
        const fade = Math.min(1, t * 2, (b.life - t) * 2);
        const pt = (u, w) => { const uu = clamp(u, 0, 1); return lerp2(lerp2(a, bb, uu), lerp2(d, cc, uu), w); };
        if (u1 <= 0 || u0 >= 1) continue;
        const N = 10, top = [], bot = [];
        for (let j = 0; j <= N; j++) {
          const u = u0 + (u1 - u0) * j / N, wob = calm ? 0 : Math.sin(v.t * 3.4 + j * .9 + b.phase) * .06;
          top.push(pt(u, .12 + wob)); bot.push(pt(u, .88 + wob * .6));
        }
        c.save(); c.globalAlpha = fade * .96;
        c.beginPath(); c.moveTo(top[0][0], top[0][1]); for (const q of top) c.lineTo(q[0], q[1]); for (let j = bot.length - 1; j >= 0; j--) c.lineTo(bot[j][0], bot[j][1]); c.closePath();
        c.fillStyle = pal.primary; c.fill();
        c.clip();
        c.strokeStyle = pal.secondary; c.lineWidth = Math.max(2, Math.hypot(bot[0][0] - top[0][0], bot[0][1] - top[0][1]) * .22);
        c.beginPath(); for (let j = 0; j <= N; j++) { const q = lerp2(top[j], bot[j], .5); if (j) c.lineTo(q[0], q[1]); else c.moveTo(q[0], q[1]); } c.stroke();
        c.fillStyle = 'rgba(0,0,0,.14)'; for (let j = 0; j < N; j += 2) { c.beginPath(); c.moveTo(top[j][0], top[j][1]); c.lineTo(top[j + 1][0], top[j + 1][1]); c.lineTo(bot[j + 1][0], bot[j + 1][1]); c.lineTo(bot[j][0], bot[j][1]); c.fill(); }
        c.restore();
      }
    }
    function drawFlags(c, calm) {
      for (const f of v.flags) {
        const e = v.excite[f.pal === v.model.away ? 'away' : 'home'];
        const t = v.t * (2 + e * 3) + f.phase, wave = calm ? 0 : Math.sin(t) * f.size * .25;
        const w = f.size * (f.big ? 1.9 : 1.05), h = f.size * (f.big ? 1 : .62);
        c.strokeStyle = '#ddd'; c.lineWidth = 1; c.beginPath(); c.moveTo(f.x, f.y); c.lineTo(f.x + (calm ? 0 : Math.sin(t * .5) * 3), f.y - f.size * 1.6); c.stroke();
        const x0 = f.x + (calm ? 0 : Math.sin(t * .5) * 3), y0 = f.y - f.size * 1.6;
        c.beginPath(); c.moveTo(x0, y0);
        c.quadraticCurveTo(x0 + w * .5, y0 + wave, x0 + w, y0 + wave * .4);
        c.lineTo(x0 + w, y0 + h + wave * .4); c.quadraticCurveTo(x0 + w * .5, y0 + h + wave, x0, y0 + h); c.closePath();
        const g = c.createLinearGradient(x0, y0, x0, y0 + h);
        g.addColorStop(0, f.pal.primary); g.addColorStop(.5, f.pal.primary); g.addColorStop(.5, f.pal.secondary); g.addColorStop(1, f.pal.secondary);
        c.fillStyle = g; c.fill();
      }
    }
    function drawLights(c, m) {
      if (!v.lights || m.time === 'dia' || m.time === 'manha') return;
      const night = m.time === 'noite', k = v.q.glow * (night ? 1 : .4) * [.5, .85, 1, 1.15][m.lights ?? 2];
      if (!k) return;
      for (const [x, y] of v.lights) {
        const g = c.createRadialGradient(x, y, 0, x, y, v.cam.wn * .09);
        g.addColorStop(0, 'rgba(255,250,225,' + (.75 * k) + ')'); g.addColorStop(.25, 'rgba(255,245,210,' + (.18 * k) + ')'); g.addColorStop(1, 'rgba(255,245,210,0)');
        c.fillStyle = g; c.fillRect(x - v.cam.wn * .09, y - v.cam.wn * .09, v.cam.wn * .18, v.cam.wn * .18);
      }
    }
    // Show de luzes (iluminação de LED com show): feixes coloridos varrendo o estádio depois do gol.
    function drawShow(c, dt) {
      if (!(v.show > 0)) return;
      v.show -= dt;
      const m = v.model, a = Math.min(1, v.show / 1.2) * (m.time === 'noite' ? .5 : .22), cols = [m.home.primary, m.home.secondary, '#ffffff'];
      c.save(); c.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 6; i++) {
        const [x, y] = P(0, (i + .5) / 6, (v.plan.roof?.d1 || 30) - 2, (v.plan.roof?.h || 20)), ang = Math.PI / 2 + Math.sin(v.t * 2.2 + i * 1.3) * .7, len = v.H * .9;
        const g = c.createLinearGradient(x, y, x + Math.cos(ang) * len, y + Math.sin(ang) * len);
        g.addColorStop(0, alpha(cols[i % 3], a)); g.addColorStop(1, alpha(cols[i % 3], 0));
        c.fillStyle = g; c.beginPath(); c.moveTo(x, y);
        c.lineTo(x + Math.cos(ang - .07) * len, y + Math.sin(ang - .07) * len); c.lineTo(x + Math.cos(ang + .07) * len, y + Math.sin(ang + .07) * len); c.closePath(); c.fill();
      }
      c.restore();
    }
    // Telão (telão e placas de LED, nível 2): placar no alto do canto do estádio.
    function drawScreen(c, state) {
      const m = v.model; if ((m.screen ?? 0) < 2 || !v.plan) return;
      const ring = v.plan.pieces.some(pc => pc.side === 7), top = v.plan.arch.tiers.at(-1);
      const [x, y, sc] = ring ? P(7, .5, top[0] + 3, top[3] + 3) : P(0, .1, top[0] + 3, top[3] + 3);
      const w = Math.max(34, v.cam.wn * .085 * sc / Math.max(.4, v.plan.k)), h = w * .42;
      c.fillStyle = '#0a0c10'; c.fillRect(x - w / 2 - 2, y - h - 2, w + 4, h + 4);
      c.fillStyle = '#2a2f37'; c.fillRect(x - 1, y + 2, 2, h * .6);
      const g = c.createLinearGradient(0, y - h, 0, y); g.addColorStop(0, '#101826'); g.addColorStop(1, '#05070b');
      c.fillStyle = g; c.fillRect(x - w / 2, y - h, w, h);
      c.textAlign = 'center'; c.textBaseline = 'middle';
      const sc2 = state?.score, flash = v.show > 0 && Math.floor(v.t * 6) % 2;
      if (sc2) {
        c.font = '900 ' + Math.round(h * .42) + 'px system-ui, sans-serif'; c.fillStyle = flash ? v.cfg.accent : '#ffffff';
        c.fillText(sc2[0] + ' - ' + sc2[1], x, y - h * .58, w - 6);
        c.font = '700 ' + Math.max(6, Math.round(h * .2)) + 'px system-ui, sans-serif'; c.fillStyle = '#9fb0c4';
        c.fillText((state.clock || '') + '', x, y - h * .2, w - 6);
      } else { c.font = '800 ' + Math.round(h * .3) + 'px system-ui, sans-serif'; c.fillStyle = m.home.primary === '#ffffff' ? '#ddd' : '#fff'; c.fillText(shortName(m.homeName).toUpperCase(), x, y - h / 2, w - 6); }
    }
    function drawAds(c) {
      const a = v.ads; if (!a) return;
      const w = a.x1 - a.x0, segs = a.texts.list.length, night = v.model.time === 'noite';
      c.fillStyle = '#0b0e13'; c.fillRect(a.x0, a.y - a.h, w, a.h);
      if (a.texts.image) { c.drawImage(a.texts.image, a.x0, a.y - a.h, w, a.h); return; }
      const painted = (v.model.screen ?? 1) === 0, shift = reduced() || painted ? 0 : Math.floor(v.t / 5) % segs;
      // Placas: o texto só muda a cada 5 s, então fica desenhado num quadro guardado (nada de fillText a cada quadro).
      const key = shift + '|' + a.x0 + '|' + a.y + '|' + w + '|' + a.h + '|' + v.ldpr + '|' + night + '|' + v.model.seed + '|' + v.cfg.accent;
      if (v.adsCache?.key !== key) {
        const off = document.createElement('canvas');
        off.width = Math.max(1, Math.ceil(w * v.ldpr)); off.height = Math.max(1, Math.ceil(a.h * v.ldpr));
        const oc = off.getContext('2d'); oc.setTransform(v.ldpr, 0, 0, v.ldpr, -a.x0 * v.ldpr, -(a.y - a.h) * v.ldpr);
        drawAdsInto(oc, a, w, segs, shift, painted, night);
        v.adsCache = { key, canvas: off };
      }
      c.drawImage(v.adsCache.canvas, a.x0, a.y - a.h, w, a.h);
    }
    function drawAdsInto(c, a, w, segs, shift, painted, night) {
      c.font = '900 ' + Math.max(6, Math.round(a.h * .66)) + 'px system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
      for (let i = 0; i < segs; i++) {
        const x = a.x0 + w * i / segs, pal = (i + shift) % 2 ? v.model.home : { primary: '#11151b', secondary: v.cfg.accent };
        c.fillStyle = shade(pal.primary, painted ? -.3 : night ? .05 : -.1); c.fillRect(x + 1, a.y - a.h + 1, w / segs - 2, a.h - 2);
        c.fillStyle = luma(pal.primary) > .55 ? '#111' : pal === v.model.home ? '#fff' : v.cfg.accent;
        c.fillText(a.texts.list[(i + shift) % segs], x + w / segs / 2, a.y - a.h / 2, w / segs - 6);
      }
    }
    // Texturas pequenas reutilizadas para fumaça e sinalizadores, evitando dezenas de gradientes por quadro.
    function glowSprite(kind, color) {
      const key = kind + ':' + color;
      let sprite = v.glowSprites.get(key);
      if (sprite) return sprite;
      sprite = off(64, 64);
      const g = sprite.getContext('2d'), radial = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      if (kind === 'flare') { radial.addColorStop(0, 'rgba(255,240,200,1)'); radial.addColorStop(.2, alpha(color, .7)); }
      else radial.addColorStop(0, alpha(color, 1));
      radial.addColorStop(1, alpha(color, 0)); g.fillStyle = radial; g.fillRect(0, 0, 64, 64);
      if (v.glowSprites.size >= 32) v.glowSprites.delete(v.glowSprites.keys().next().value);
      v.glowSprites.set(key, sprite);
      return sprite;
    }
    function effectVisible(x, y, radius) {
      const tv = v.tvNow;
      return !tv || (Math.abs(x - tv.x) <= v.W / (2 * tv.z) + radius && Math.abs(y - tv.y) <= v.H / (2 * tv.z) + radius);
    }
    function drawSmoke(c, dt) {
      for (let i = v.smoke.length - 1; i >= 0; i--) {
        const s = v.smoke[i], wind = v.wind ?? (v.wind = ((v.model?.seed || 1) % 7 - 3) * 2.2);
        s.age += dt; s.r += dt * (8 + s.age * 2); s.y -= dt * (7 - s.age * .6); s.x += dt * (wind + Math.sin(s.age * 1.3 + s.r) * 1.5);
        if (s.age > s.life) { v.smoke.splice(i, 1); continue; }
        const k = s.age / s.life, a = Math.min(1, s.age * 3) * (1 - k) * .55;
        if (!effectVisible(s.x, s.y, s.r)) continue;
        const oldAlpha = c.globalAlpha;
        c.globalAlpha = oldAlpha * a;
        c.drawImage(glowSprite('smoke', s.color), s.x - s.r, s.y - s.r, s.r * 2, s.r * 2);
        c.globalAlpha = oldAlpha;
      }
    }
    function drawParticles(c, dt) {
      for (let i = v.particles.length - 1; i >= 0; i--) {
        const p = v.particles[i]; p.age += dt;
        if (p.age > p.life) { v.particles.splice(i, 1); continue; }
        if (p.kind === 'flare') {
          // pluma contínua: cada sinalizador solta fumaça enquanto queima, levada pelo vento
          p.emit = (p.emit ?? 0) - dt;
          if (p.emit <= 0 && v.smoke.length < (v.lowDetail ? 30 : 80)) {
            p.emit = .2 + Math.random() * .12; const pal = p.side === 'away' ? v.model.away : v.model.home;
            const q = Math.random(); v.smoke.push({ x: p.x + (Math.random() - .5) * 4, y: p.y - 2, r: 5 + Math.random() * 3, life: 6 + Math.random() * 3, age: 0, color: q < .4 ? pal.primary : q < .75 ? pal.secondary || '#eee' : '#ddd6cf' });
          }
          const flick = .7 + Math.random() * .3, r = 2.5 + Math.random() * 1.5;
          if (!effectVisible(p.x, p.y, r * 6)) continue;
          const oldAlpha = c.globalAlpha;
          c.globalAlpha = oldAlpha * flick;
          c.drawImage(glowSprite('flare', p.color), p.x - r * 6, p.y - r * 6, r * 12, r * 12);
          c.globalAlpha = oldAlpha;
        } else {
          p.vy += 18 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= .99; p.spin += dt * 8;
          if (effectVisible(p.x, p.y, 4)) { c.fillStyle = p.color; c.fillRect(p.x, p.y, 2.4, 1.2 + Math.abs(Math.sin(p.spin)) * 1.6); }
        }
      }
    }
    // ---------- Ultra Atmosphere ----------
    // Estado do tempo ao longo do jogo (só visual; o motor não sabe de clima): luz do fim de tarde, refletores,
    // chuva que começa, aperta e alivia, vento, gramado que vai molhando e neblina que passa.
    function atmosphere(state, dt) {
      const m = v.model, seed = (m.seed >>> 0) || 1, a = v.atmo ||= { rain: m.weather === 'chuva' ? .8 : 0, wet: m.weather === 'chuva' ? .55 : 0, light: m.time === 'noite' ? 1 : 0, dusk: 0, wind: ((seed % 7) - 3) * 2.2, fog: 0 };
      const min = Math.max(0, state?.minute ?? 0), on = state?.dir?.ended ? 1 : 0;
      v.wind = a.wind;
      // luz: no fim de tarde escurece do minuto 35 ao fim; refletores acendem piscando entre o 52 e o 60
      if (m.time === 'tarde') {
        a.dusk = clamp((min - 35) / 55, 0, 1) * .85;
        const k = Math.max(on * .6, clamp((min - 52) / 8, 0, 1));
        a.light = k >= 1 || k <= 0 ? k : k * (Math.sin(v.t * 37 + Math.floor(k * 9)) > -.2 ? 1 : .35);
        if (k > 0 && !a.lit) { a.lit = true; a.litT = v.t; }
      } else if (m.time === 'noite') { a.light = 1; a.dusk = 0; } else { a.light = 0; a.dusk = 0; }
      // chuva: dia de chuva oscila (aperta e alivia); nublado pode virar chuva num minuto sorteado
      let target = 0;
      if (m.weather === 'chuva') target = .78 + .32 * Math.sin(v.t * .05 + seed % 13) * Math.sin(v.t * .013 + 1);
      else if (m.weather === 'nublado' && seed % 3 === 0) target = min >= 25 + seed % 45 ? .62 : 0;
      if (v.forceRain != null) target = v.forceRain;
      a.rain += (target - a.rain) * Math.min(1, dt * .18);
      a.wet = clamp(a.wet + dt * (a.rain * .02 - .0015), 0, 1);
      a.fog = m.weather === 'neblina' ? 1 : 0;
    }
    function drawWeather(c, dt, m) {
      const a = v.atmo || { rain: 0, wind: 0, fog: 0 };
      if (a.rain > .02 && v.q.particles) {
        const n = Math.round(110 * a.rain * v.q.particles * (v.lowDetail ? .5 : 1)), slant = -.12 - a.wind * .035;
        while (v.rain.length < n) v.rain.push({ x: Math.random() * v.W, y: Math.random() * v.H, s: .6 + Math.random() * .6 });
        if (v.rain.length > n) v.rain.length = n;
        c.strokeStyle = 'rgba(200,215,235,' + (.22 + a.rain * .16).toFixed(3) + ')'; c.lineWidth = 1; c.beginPath();
        for (const d of v.rain) { d.y += dt * 520 * d.s; d.x += dt * 520 * d.s * slant; if (d.y > v.H) { d.y = -10; d.x = Math.random() * v.W; } if (d.x < -10) d.x += v.W + 20; else if (d.x > v.W + 10) d.x -= v.W + 20; c.moveTo(d.x, d.y); c.lineTo(d.x - 9 * d.s * slant, d.y + 9 * d.s); }
        c.stroke();
        c.fillStyle = 'rgba(40,55,75,' + (.13 * a.rain).toFixed(3) + ')'; c.fillRect(0, 0, v.W, v.H);
      }
      if (a.fog) {
        const g = c.createLinearGradient(0, 0, 0, v.H); g.addColorStop(0, 'rgba(210,215,222,.42)'); g.addColorStop(.6, 'rgba(210,215,222,.12)'); g.addColorStop(1, 'rgba(210,215,222,.04)');
        c.fillStyle = g; c.fillRect(0, 0, v.W, v.H);
        // bancos de neblina passando com o vento
        if (v.q.particles) for (let i = 0; i < 4; i++) {
          const span = v.W * 1.6, x = ((i * span / 4 + v.t * (6 + Math.abs(a.wind) * 3) * (a.wind < 0 ? -1 : 1)) % span + span) % span - v.W * .3, y = v.H * (.22 + i * .14), r = v.W * (.22 + (i % 2) * .08);
          const fg = c.createRadialGradient(x, y, 0, x, y, r); fg.addColorStop(0, 'rgba(225,229,234,.2)'); fg.addColorStop(1, 'rgba(225,229,234,0)');
          c.fillStyle = fg; c.beginPath(); c.ellipse(x, y, r, r * .32, 0, 0, 7); c.fill();
        }
      } else if (m.weather === 'nublado') { c.fillStyle = 'rgba(60,70,85,.08)'; c.fillRect(0, 0, v.W, v.H); }
      if (m.time === 'tarde') { c.fillStyle = 'rgba(255,150,60,' + (.06 * (1 - (a.dusk || 0))).toFixed(3) + ')'; c.fillRect(0, 0, v.W, v.H); }
      if (m.time === 'manha') {
        // sol baixo da manhã: luz morna vinda da esquerda e névoa leve no horizonte
        const g = c.createLinearGradient(0, 0, v.W, 0); g.addColorStop(0, 'rgba(255,214,150,.12)'); g.addColorStop(.6, 'rgba(255,214,150,0)');
        c.fillStyle = g; c.fillRect(0, 0, v.W, v.H);
      }
    }
    // Gramado molhado: brilho por cima do campo e poças que aparecem conforme molha (camada em cache, só a opacidade muda).
    function drawWet(c) {
      const a = v.atmo; if (!a || a.wet < .03) return;
      const key = v.W + 'x' + v.H + ':' + v.ldpr + ':' + v.camGen;
      if (!v.wetCv || v.wetCv.key !== key) {
        const cv = off(v.W * v.ldpr, v.H * v.ldpr), g = cv.getContext('2d'); g.setTransform(v.ldpr, 0, 0, v.ldpr, 0, 0);
        const cam = v.cam, q = [cam.p(0, 0), cam.p(100, 0), cam.p(100, 100), cam.p(0, 100)];
        const sh = g.createLinearGradient(0, q[0][1], 0, q[2][1]); sh.addColorStop(0, 'rgba(230,240,255,.16)'); sh.addColorStop(.5, 'rgba(230,240,255,.05)'); sh.addColorStop(1, 'rgba(230,240,255,.1)');
        g.fillStyle = sh; poly(g, q); g.fill();
        const r = rng((v.model.seed >>> 0) + 991);
        for (let i = 0; i < 14; i++) {
          const fx = [6, 12, 50, 88, 94][i % 5] + (r() - .5) * 8, fy = 30 + r() * 40, [x, y, sc] = cam.p(fx, fy), rx = cam.wn / 105 * sc * (2 + r() * 3.5);
          g.fillStyle = 'rgba(120,140,160,.28)'; g.beginPath(); g.ellipse(x, y, rx, rx * .3, 0, 0, 7); g.fill();
          g.fillStyle = 'rgba(235,242,255,.32)'; g.beginPath(); g.ellipse(x - rx * .25, y - rx * .06, rx * .45, rx * .09, 0, 0, 7); g.fill();
        }
        v.wetCv = { key, cv };
      }
      c.globalAlpha = Math.min(1, a.wet * 1.2); c.drawImage(v.wetCv.cv, 0, 0, v.W, v.H); c.globalAlpha = 1;
    }
    // Desgaste do gramado durante o jogo: a cada meio minuto de partida com a bola nas áreas ou no meio, uma marca
    // de grama batida fica onde ela está (camada em cache; só a marca nova é carimbada).
    function drawWear(c, state) {
      const dir = state?.dir, min = state?.minute ?? 0;
      v.scuffs ||= [];
      if (dir && state.running && !dir.intro && !dir.ended && !v.replay) {
        const step = Math.floor(min * 2);
        if (v.scStep == null || step < v.scStep) v.scStep = step;
        if (step > v.scStep && v.scuffs.length < 260) {
          v.scStep = step;
          const b = dir.ball, hot = (b.x < 19 || b.x > 81) && b.y > 18 && b.y < 82 || Math.hypot((b.x - 50) * 1.05, (b.y - 50) * .68) < 9;
          if (hot) { const r = rng((v.model.seed >>> 0) + step * 31); v.scuffs.push({ x: clamp(b.x + (r() - .5) * 3, 1, 99), y: clamp(b.y + (r() - .5) * 4, 1, 99), s: .7 + r() * .8, w: (v.atmo?.wet || 0) > .3 }); }
        }
      }
      if (!v.scuffs.length) return;
      const key = v.W + 'x' + v.H + ':' + v.ldpr + ':' + v.camGen;
      if (!v.wearCv || v.wearCv.key !== key) { const cv = off(v.W * v.ldpr, v.H * v.ldpr); v.wearCv = { key, cv, n: 0 }; }
      const wc = v.wearCv;
      if (wc.n < v.scuffs.length) {
        const g = wc.cv.getContext('2d'); g.setTransform(v.ldpr, 0, 0, v.ldpr, 0, 0);
        for (; wc.n < v.scuffs.length; wc.n++) {
          const sc = v.scuffs[wc.n], [x, y, s] = v.cam.p(sc.x, sc.y), rx = v.cam.wn / 105 * s * 1.3 * sc.s;
          g.fillStyle = sc.w ? 'rgba(86,66,40,.2)' : 'rgba(128,112,72,.16)'; g.beginPath(); g.ellipse(x, y, rx, rx * .36, 0, 0, 7); g.fill();
        }
      }
      c.drawImage(wc.cv, 0, 0, v.W, v.H);
    }
    // Jogadores, bola, redes e marcas (ordenados pela profundidade para quem está mais perto ficar na frente).
    function drawMatch(c, state, dt, calm) {
      if (v.aerial) return; // tomada aérea: os times ainda estão no vestiário
      const { cam, model: m, cfg } = v, dir = state.dir, kits = state.kits || m.kits;
      // Lista reaproveitada (sem criar array novo a cada quadro) e ordenada pela profundidade.
      const players = v.plist || (v.plist = []);
      players.length = 0; for (const p of dir.players.values()) players.push(p);
      // árbitro (botão preto) e atendimento médico entram na mesma ordem de profundidade
      if (dir.ref && !dir.intro) players.push(dir.ref);
      const med = dir.medics;
      if (med) med.list.forEach((q, i) => players.push({ medic: true, i, q, med, x: q.x, y: q.y - .01 }));
      players.sort((a, b) => a.y - b.y);
      const base = clamp(cam.wn / 105 * 1.25, 3.2, 13) * cfg.playerSize;
      // redes atrás de tudo
      const net = dir.net;
      for (const goal of v.goals) {
        const ripple = net && ((net.side === 'l' && goal.x0 === 0) || (net.side === 'r' && goal.x0 === 100)) ? Math.sin(v.t * 30) * 2 : 0;
        drawGoal(c, goal, ripple);
      }
      // spray da barreira: a linha aparece aos poucos (o árbitro passando) e some depois da cobrança
      const sp = dir.spray;
      if (sp) {
        const k = clamp((dir.t - sp.t0) / 1.1, 0, 1), fadeS = clamp((sp.until - dir.t) / 3, 0, 1);
        if (k > 0) {
          c.save(); c.globalAlpha = .82 * fadeS; c.fillStyle = '#f7f7f2';
          const bw = clamp(cam.wn / 105 * 1.25, 3.2, 13) * cfg.playerSize; // mesma escala dos botões
          const [ax, ay, as] = cam.p(sp.a[0], sp.a[1]), [zx, zy] = cam.p(mix(sp.a[0], sp.b[0], k), mix(sp.a[1], sp.b[1], k));
          c.strokeStyle = '#f7f7f2'; c.lineCap = 'round'; c.lineWidth = Math.max(1.6, bw * as * .3);
          c.setLineDash([bw * as * .55, bw * as * .22]); c.beginPath(); c.moveTo(ax, ay); c.lineTo(zx, zy); c.stroke(); c.setLineDash([]);
          const [x0, y0, s0] = cam.p(sp.ball[0], sp.ball[1]);
          c.lineWidth = Math.max(1.4, bw * s0 * .22); c.beginPath(); c.ellipse(x0, y0, bw * s0 * .95, bw * s0 * .42, 0, 0, 7 * k); c.stroke();
          c.restore();
        }
      }
      drawScuffs(c, dir, players, base);
      matchSounds(dir, dt);
      drawWater(c, dir, dt, base);
      if (dir.booFor && dir.booFor.t !== v.booT) { v.booT = dir.booFor.t; react('boo', dir.booFor.side); } // cera: a torcida de quem perde vaia
      const ball = dir.ball;
      const [bx, by, bs] = cam.p(ball.x, ball.y);
      // sombras
      if (cfg.shadows > 0) {
        c.fillStyle = 'rgba(0,0,0,' + (.32 * cfg.shadows) + ')';
        const night = m.time === 'noite', dx = m.time === 'tarde' ? 4 + (v.duskK || 0) * 3 : m.time === 'manha' ? -4.5 : night ? 0 : 2;
        for (const p of players) {
          if (p.y > 108) continue;
          const [x, y, s] = cam.p(p.x, Math.min(p.y, 106));
          c.beginPath(); c.ellipse(x + dx * s, y + 1, base * s * (night ? 1.1 : .95), base * s * .38, 0, 0, 7); c.fill();
        }
        c.beginPath(); c.ellipse(bx, by, Math.max(1.5, base * bs * .35 * Math.max(.5, 1 - ball.z * .04)), base * bs * .16, 0, 0, 7); c.fill();
      }
      const owner = dir.owner, flash = state.flash;
      let ballDrawn = false;
      for (const p of players) {
        if (!ballDrawn && p.y > ball.y) { drawBall(c, ball, bx, by, bs, base); ballDrawn = true; }
        if (p.medic) { drawMedic(c, p, base, calm); continue; }
        if (p.ref) { drawReferee(c, p, base, calm); continue; }
        const fade = p.y > 100 ? clamp(1 - (p.y - 100) / 9, 0, 1) : 1;
        if (fade <= 0) continue;
        const [x, y0, s] = cam.p(p.x, Math.min(p.y, 108));
        const r = base * s;
        let y = y0 - r * 1.05;
        if (p.pose === 'celebrate' && !calm) y -= Math.abs(Math.sin(v.t * 11 + p.seed)) * r * .9;
        else if (p.pose === 'wave' && !calm) y -= Math.abs(Math.sin(v.t * 5 + p.seed)) * r * .3;
        else if (p.pose === 'header' && !calm) y -= r * .85;
        else if (p.pose === 'flip' && !calm) { const k = clamp(1 - (p.poseUntil - (dir.t ?? 0)) / .75, 0, 1); y -= Math.sin(k * Math.PI) * r * 1.7; }
        else if ((p.pose === 'dance' || p.pose === 'trophy') && !calm) y -= Math.abs(Math.sin(v.t * (p.pose === 'dance' ? 8 : 4) + p.seed)) * r * .35;
        else if (p.pose === 'knees') y += r * .3;
        if (p.pose === 'slide' && !calm && Math.hypot(p.vx, p.vy) > .5) {
          c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = r * .5; c.lineCap = 'round'; c.beginPath();
          c.moveTo(x, y0); c.lineTo(x - p.vx * r * .9, y0 - p.vy * r * .3); c.stroke();
        }
        const color = p.keeper ? (p.side === 'home' ? '#2fb5a0' : '#e8c341') : kits[p.side];
        const ink = luma(color) > .6 ? '#111' : '#fff';
        c.globalAlpha = fade;
        c.save(); c.translate(x, y);
        if (p.pose === 'dive') { c.rotate((p.vy > 0 ? 1 : -1) * .9); c.scale(1.35, .75); }
        else if (p.pose === 'down') c.scale(1.3, .55);
        // Finalizações e defesas (realismo G): peixinho e bicicleta deitam o corpo; voleio inclina; goleiro abafando
        // se joga nos pés, defende com a perna aberta, espalma na ponta dos dedos ou sobe para dar o soco.
        else if (p.pose === 'divehead') { c.rotate((p.side === 'home' ? 1 : -1) * 1.3); c.scale(1.4, .72); }
        else if (p.pose === 'bicycle') { c.rotate(-clamp(1 - (p.poseUntil - (dir.t ?? 0)) / .8, 0, 1) * Math.PI * (p.side === 'home' ? 1 : -1)); c.scale(1.12, .9); }
        else if (p.pose === 'volley') { c.rotate((p.side === 'home' ? -1 : 1) * .38); c.scale(1.16, 1.02); }
        else if (p.pose === 'smother') { c.rotate((p.side === 'home' ? 1 : -1) * 1.1); c.scale(1.45, .62); }
        else if (p.pose === 'leg') { c.rotate((p.vy > 0 ? 1 : -1) * .3); c.scale(1.3, .92); }
        else if (p.pose === 'fingertip') { c.rotate((p.vy > 0 ? 1 : -1) * 1.05); c.scale(1.55, .7); }
        else if (p.pose === 'kick') c.scale(1.12, 1.12);
        else if (p.pose === 'header') c.scale(.95, 1.1);
        else if (p.pose === 'catch') c.scale(1.05, 1.18);
        else if (p.pose === 'block') c.scale(1.28, .95);
        else if (p.pose === 'slide') { c.rotate((p.vx >= 0 ? 1 : -1) * .45); c.scale(1.3, .78); }
        else if (p.pose === 'sad') { c.scale(.9, .9); c.globalAlpha = fade * .82; }
        else if (p.pose === 'badge' && !calm) { const k = 1 + Math.abs(Math.sin(v.t * 7 + p.seed)) * .16; c.scale(k, k); } // bate no escudo
        else if (p.pose === 'airplane' && !calm) c.rotate(Math.sin(v.t * 3.2 + p.seed) * .35);
        else if (p.pose === 'flip' && !calm) c.rotate(-clamp(1 - (p.poseUntil - (dir.t ?? 0)) / .75, 0, 1) * Math.PI * 2 * (p.side === 'home' ? 1 : -1));
        else if (p.pose === 'dance' && !calm) { c.translate(Math.sin(v.t * 8 + p.seed) * r * .35, 0); c.rotate(Math.sin(v.t * 8 + p.seed) * .18); }
        else if (p.pose === 'cradle' && !calm) c.rotate(Math.sin(v.t * 6 + p.seed) * .22);
        else if (p.pose === 'knees') c.scale(1.06, .86);
        else if (p.pose === 'head') c.scale(.94, .94);
        const limbs = LIMBS[p.pose];
        if (limbs === 1 && !calm) drawLimbs(c, p.pose, r, color, v.t + p.seed);
        // aro de quem está com a bola / meu time
        const mineTeam = v.mine.has(p.side);
        if (cfg.playerStyle === 'camisa') {
          c.fillStyle = color; c.beginPath();
          c.moveTo(-r, -r * .5); c.lineTo(-r * .45, -r); c.lineTo(r * .45, -r); c.lineTo(r, -r * .5); c.lineTo(r * .75, -r * .15); c.lineTo(r * .55, -r * .25); c.lineTo(r * .55, r); c.lineTo(-r * .55, r); c.lineTo(-r * .55, -r * .25); c.lineTo(-r * .75, -r * .15); c.closePath(); c.fill();
          c.strokeStyle = 'rgba(0,0,0,.45)'; c.lineWidth = 1; c.stroke();
        } else {
          c.fillStyle = color; c.beginPath(); c.arc(0, 0, r, 0, 7); c.fill();
          c.lineWidth = Math.max(1, r * .2); c.strokeStyle = mineTeam ? v.cfg.accent : 'rgba(0,0,0,.5)'; c.stroke();
        }
        if (p.pose === 'badge' && !calm) { c.lineWidth = Math.max(1, r * .16); c.strokeStyle = 'rgba(255,255,255,' + (.45 + Math.abs(Math.sin(v.t * 7 + p.seed)) * .5) + ')'; c.beginPath(); c.arc(0, 0, r * .55, 0, 7); c.stroke(); }
        if (limbs === 2 && !calm) drawLimbs(c, p.pose, r, shade(color, -.25), v.t + p.seed);
        if (cfg.showPossession && p.id === owner) { c.lineWidth = Math.max(1, r * .22); c.strokeStyle = '#fff'; c.beginPath(); c.arc(0, 0, r * 1.38, 0, 7); c.stroke(); }
        const fl = flash?.get(p.id);
        if (fl) { c.lineWidth = Math.max(1.5, r * .3); c.strokeStyle = fl === 'scorer' ? '#ffd84a' : '#9fe7ff'; c.beginPath(); c.arc(0, 0, r * 1.7 + Math.sin(v.t * 10) * r * .2, 0, 7); c.stroke(); }
        if (cfg.showNumbers && r >= 4.2) {
          const label = state.labels?.get(p.id);
          c.fillStyle = ink; c.font = '800 ' + Math.round(r * 1.05) + 'px system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
          c.fillText(String(label?.number ?? ''), 0, r * .06);
        }
        c.restore();
        if (p.card) { c.fillStyle = p.card === 'red' ? '#e02424' : '#ffd21f'; c.fillRect(x + r * .7, y - r * 1.5, r * .55, r * .75); }
        if (cfg.showNames && (p.id === owner || fl) && r >= 3.5) {
          const label = state.labels?.get(p.id);
          if (label?.name) {
            c.font = '700 ' + Math.max(8, Math.round(r * 1.05)) + 'px system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
            const tw = c.measureText(label.name).width + 8;
            c.fillStyle = 'rgba(8,12,18,.78)'; roundRect(c, x - tw / 2, y - r * 2.9, tw, r * 1.5, r * .5); c.fill();
            c.fillStyle = '#fff'; c.fillText(label.name, x, y - r * 2.15);
          }
        }
        c.globalAlpha = 1;
      }
      if (!ballDrawn) drawBall(c, ball, bx, by, bs, base);
      drawCoaches(c, dir, base, dt, calm, kits);
      if (v.invasion) drawInvasion(c, base, calm);
      // Bola dentro do gol (ou batendo nele): traves e travessão por cima dela, para ela ficar atrás da linha.
      for (const goal of v.goals) {
        const inside = Math.abs(ball.y - 50) < 7 && (goal.x0 ? ball.x > 99.2 : ball.x < .8);
        const shake = dir.woodwork && dir.woodwork.until > dir.t && Math.abs(ball.x - goal.x0) < 4 ? Math.sin(v.t * 70) * 1.2 : 0;
        if (inside || shake) drawFrame(c, goal, shake);
      }
      // marca do lance: ícone desenhado aqui (sem emoji) + rótulo
      const mk = dir.mark;
      if (mk && mk.icon) {
        const [mx, my, ms] = cam.p(mk.x, mk.y), sz = clamp(base * ms * 2.2, 10, 26), top = my - base * ms * 2.3;
        const left = Math.max(0, (mk.until ?? 0) - (dir.t ?? 0)), a = clamp(left / .25, 0, 1);
        c.save(); c.globalAlpha = a;
        markIcon(c, mk.icon, mx, top - sz * .55, sz);
        if (mk.label) {
          c.font = '800 ' + Math.round(sz * .62) + 'px system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'bottom';
          const w = c.measureText(mk.label).width + sz * .6, y = top - sz * 1.15;
          c.fillStyle = 'rgba(10,14,20,.78)'; c.beginPath(); c.roundRect(mx - w / 2, y - sz * .78, w, sz * .82, sz * .3); c.fill();
          c.fillStyle = '#fff'; c.fillText(mk.label, mx, y - sz * .06);
        }
        c.restore();
      }
      void dt;
    }
    // Ícones das marcas de lance, em vetor (bandeira, luva, trave, falta, cartões, maca, apito, pênalti)
    function markIcon(c, kind, x, y, sz) {
      const u = sz / 10; c.save(); c.translate(x, y); c.lineJoin = 'round'; c.lineCap = 'round';
      c.shadowColor = 'rgba(0,0,0,.45)'; c.shadowBlur = u * 1.5; c.shadowOffsetY = u * .4;
      const stick = () => { c.strokeStyle = '#e9e6df'; c.lineWidth = u * .9; c.beginPath(); c.moveTo(-u * 3, u * 5); c.lineTo(-u * 3, -u * 5); c.stroke(); };
      if (kind === 'flag') { stick(); c.fillStyle = '#f2c230'; c.fillRect(-u * 3, -u * 5, u * 3.2, u * 3.6); c.fillStyle = '#d8392b'; c.fillRect(-u * .2, -u * 5, u * 3.2, u * 3.6); }
      else if (kind === 'corner') { stick(); c.fillStyle = '#f2c230'; c.beginPath(); c.moveTo(-u * 3, -u * 5); c.lineTo(u * 4, -u * 3.2); c.lineTo(-u * 3, -u * 1.4); c.fill(); }
      else if (kind === 'yellow' || kind === 'red') { c.rotate(.18); c.fillStyle = kind === 'red' ? '#d8262b' : '#f6cf1f'; c.beginPath(); c.roundRect(-u * 2.6, -u * 4, u * 5.2, u * 7.6, u * .7); c.fill(); }
      else if (kind === 'glove') {
        c.fillStyle = '#f5f5f0'; c.strokeStyle = '#2c6fd6'; c.lineWidth = u * .8;
        c.beginPath(); c.roundRect(-u * 3, -u * 1, u * 6, u * 5, u * 1.2); c.fill(); c.stroke();
        for (let i = 0; i < 4; i++) { c.beginPath(); c.roundRect(-u * 3 + i * u * 1.55, -u * 5, u * 1.35, u * 4.6, u * .65); c.fill(); c.stroke(); }
        c.beginPath(); c.roundRect(u * 2.6, -u * .4, u * 2.4, u * 1.5, u * .7); c.fill(); c.stroke();
      } else if (kind === 'post') {
        c.strokeStyle = '#fff'; c.lineWidth = u * 1.1; c.beginPath(); c.moveTo(-u * 4, u * 5); c.lineTo(-u * 4, -u * 4); c.lineTo(u * 4, -u * 4); c.lineTo(u * 4, u * 5); c.stroke();
        c.strokeStyle = '#ffd34d'; c.lineWidth = u * .6; for (const ang of [-.9, -.4, .1]) { c.beginPath(); c.moveTo(-u * 4 + Math.cos(ang) * u * 1.4, -u * 1 + Math.sin(ang) * u * 1.4); c.lineTo(-u * 4 + Math.cos(ang) * u * 3, -u * 1 + Math.sin(ang) * u * 3); c.stroke(); }
      } else if (kind === 'spark') {
        c.fillStyle = '#ffd34d'; c.beginPath(); c.moveTo(u * 1, -u * 5); c.lineTo(-u * 3, u * .6); c.lineTo(-u * .2, u * .6); c.lineTo(-u * 1.2, u * 5); c.lineTo(u * 3, -u * .8); c.lineTo(u * .2, -u * .8); c.closePath(); c.fill();
      } else if (kind === 'hand') {
        c.fillStyle = '#fff'; c.beginPath(); c.arc(0, u * 3, u * 4.2, Math.PI, 0); c.fill();
        c.fillStyle = '#1c2430'; c.font = '900 ' + Math.round(u * 6) + 'px system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.fillText('F', 0, u * 2.6);
      } else if (kind === 'medic') {
        c.fillStyle = '#fff'; c.beginPath(); c.arc(0, 0, u * 4.6, 0, 7); c.fill();
        c.fillStyle = '#d8262b'; c.fillRect(-u * 1.1, -u * 3.2, u * 2.2, u * 6.4); c.fillRect(-u * 3.2, -u * 1.1, u * 6.4, u * 2.2);
      } else if (kind === 'whistle') {
        c.fillStyle = '#e7e9ee'; c.beginPath(); c.arc(-u * .8, u * .8, u * 3, 0, 7); c.fill(); c.fillRect(-u * .8, -u * 2.2, u * 5.4, u * 2.6);
        c.fillStyle = '#1c2430'; c.beginPath(); c.arc(-u * .8, u * .8, u * 1.1, 0, 7); c.fill();
      } else if (kind === 'coin') {
        const flip = Math.abs(Math.sin(performance.now() / 120));
        c.fillStyle = '#e8c341'; c.strokeStyle = '#9a7a1c'; c.lineWidth = u * .7; c.beginPath(); c.ellipse(0, 0, u * 4, u * 4 * Math.max(.15, flip), 0, 0, 7); c.fill(); c.stroke();
      } else if (kind === 'clock') {
        c.fillStyle = '#fff'; c.beginPath(); c.arc(0, 0, u * 4.4, 0, 7); c.fill(); c.strokeStyle = '#1c2430'; c.lineWidth = u * .9;
        c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -u * 3); c.moveTo(0, 0); c.lineTo(u * 2.2, u * .8); c.stroke();
      } else if (kind === 'spot') {
        c.fillStyle = '#fff'; c.beginPath(); c.arc(0, 0, u * 2.2, 0, 7); c.fill(); c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = u * .6; c.beginPath(); c.arc(0, 0, u * 4, 0, 7); c.stroke();
      }
      c.restore();
    }
    // Marcas do jogo no gramado: carrinho, queda e mergulho do goleiro deixam marcas que ficam até o fim
    // (guardadas no diretor, sobrevivem à troca de tela). Na chuva a marca é lama, maior e mais escura.
    function drawScuffs(c, dir, players, base) {
      const list = dir.scuffs || (dir.scuffs = []), wet = v.model.weather === 'chuva';
      for (const p of players) {
        if (!p.pose || p.ref || p.medic || p.y > 100) continue;
        const kind = p.pose === 'slide' ? 'slide' : p.pose === 'dive' ? 'dive' : p.pose === 'down' ? 'down' : null;
        if (!kind) continue;
        const key = p.id + ':' + kind + ':' + Math.round((p.poseUntil || 0) * 10);
        if (list.some(s => s.key === key)) continue;
        const ang = Math.atan2((p.vy || 0) * .68, (p.vx || 0) * 1.05);
        list.push({ key, x: p.x, y: p.y, ang, len: kind === 'slide' ? 3.2 : kind === 'dive' ? 2.4 : 1.2, wet });
        if (list.length > 140) list.shift();
      }
      if (!list.length) return;
      c.save();
      for (const s of list) {
        const [x0, y0, sc] = v.cam.p(s.x - Math.cos(s.ang) * s.len * .5, s.y - Math.sin(s.ang) * s.len * .5), [x1, y1] = v.cam.p(s.x + Math.cos(s.ang) * s.len * .5, s.y + Math.sin(s.ang) * s.len * .5);
        c.strokeStyle = s.wet ? 'rgba(78,58,36,.5)' : 'rgba(140,118,76,.32)'; c.lineCap = 'round'; c.lineWidth = Math.max(1.2, base * sc * (s.wet ? .55 : .38));
        c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke();
      }
      c.restore();
    }
    // Física da bola na tela (realismo B): poças no gramado encharcado, respingo quando a bola quica, rola rápido no
    // molhado ou passa numa poça; no seco, um tufo de grama no quique. Só desenho.
    function drawWater(c, dir, dt, base) {
      const a = v.atmo || {}, wet = a.wet || 0, ball = dir.ball, list = v.splash || (v.splash = []);
      if (!v.q.anim || reduced()) { list.length = 0; return; }
      const pools = wet > .45 ? (v.pools ||= Array.from({ length: 7 }, (_, i) => { const h = ((v.model.seed >>> 0) + i * 2654435761) >>> 0; return { x: 8 + (h % 8400) / 100, y: 12 + ((h >>> 8) % 7600) / 100, r: 1.6 + (h >>> 20) % 26 / 10 }; })) : null;
      if (pools) {
        c.save(); c.globalAlpha = Math.min(.6, (wet - .45) * 2.4);
        for (const q of pools) { const [x, y, sc] = v.cam.p(q.x, q.y); c.fillStyle = 'rgba(70,96,110,.55)'; c.beginPath(); c.ellipse(x, y, q.r * base * sc * .9, q.r * base * sc * .32, 0, 0, 7); c.fill(); c.fillStyle = 'rgba(210,230,240,.35)'; c.beginPath(); c.ellipse(x - q.r * base * sc * .25, y - 1, q.r * base * sc * .3, q.r * base * sc * .08, 0, 0, 7); c.fill(); }
        c.restore();
      }
      const burst = (n, spread, up, color) => { for (let i = 0; i < n && list.length < 90; i++) list.push({ x: ball.x, y: ball.y, z: .1, vx: (Math.random() - .5) * spread, vy: (Math.random() - .5) * spread * .7, vz: up * (.6 + Math.random() * .6), life: .45 + Math.random() * .3, age: 0, color }); };
      const b = dir.bounceAt;
      if (b && b.t !== v.lastBounce) { v.lastBounce = b.t; burst(wet > .3 ? 12 : 5, wet > .3 ? 7 : 4, wet > .3 ? 5 : 3, wet > .3 ? 'rgba(220,235,245,.85)' : 'rgba(120,170,80,.8)'); }
      const sp = v.snd?.sp || 0;
      if (wet > .35 && (ball.z || 0) < .2 && sp > 11 && Math.random() < dt * 30 * wet) burst(1, 3, 2.5, 'rgba(220,235,245,.7)');
      if (pools && (ball.z || 0) < .2 && sp > 4) for (const q of pools) if (Math.hypot((ball.x - q.x) * 1.05, (ball.y - q.y) * .68) < q.r && Math.random() < dt * 40) burst(2, 5, 4, 'rgba(220,235,245,.85)');
      if (!list.length) return;
      c.save();
      for (let i = list.length - 1; i >= 0; i--) {
        const d = list[i]; d.age += dt;
        if (d.age >= d.life) { list.splice(i, 1); continue; }
        d.x += d.vx * dt / 1.05; d.y += d.vy * dt / .68; d.vz -= 14 * dt; d.z = Math.max(0, d.z + d.vz * dt);
        const [x, y, sc] = v.cam.p(d.x, d.y), lift = d.z * v.cam.wn / 105 * sc * .9;
        c.globalAlpha = 1 - d.age / d.life; c.fillStyle = d.color; c.beginPath(); c.arc(x, y - lift, Math.max(.8, base * sc * .09), 0, 7); c.fill();
      }
      c.restore();
    }
    // Sons do lance a partir do que a animação mostra: chute/passe (a bola ganha velocidade de repente), trave e rede.
    function matchSounds(dir, dt) {
      const b = dir.ball, s = v.snd || (v.snd = { x: b.x, y: b.y, sp: 0, wood: null, net: null, quiet: 0 });
      const sp = dt > 0 ? Math.hypot((b.x - s.x) * 1.05, (b.y - s.y) * .68) / dt : 0;
      s.quiet -= dt;
      if (dt > 0 && sp > 9 && sp - s.sp > 7 && s.quiet <= 0) { Audio.kick(sp > 24 ? 1.4 : .8); s.quiet = .18; }
      s.x = b.x; s.y = b.y; s.sp = sp;
      if (dir.woodwork && dir.woodwork !== s.wood) { s.wood = dir.woodwork; Audio.post(); }
      if (dir.net && dir.net !== s.net) { s.net = dir.net; Audio.net(); }
    }
    // Braços das comemorações e reações (só enquanto dura a pose): traços curtos na cor do uniforme, com contorno, atrás
    // do botão. Troféu: taça dourada erguida acima da cabeça.
    function drawLimbs(c, pose, r, color, t) {
      const arm = (x0, y0, x1, y1) => { c.moveTo(x0 * r, y0 * r); c.lineTo(x1 * r, y1 * r); };
      const pump = Math.sin(t * 9) * .25;
      c.save(); c.lineCap = 'round';
      c.beginPath();
      if (pose === 'airplane') { arm(-.6, -.1, -2.1, -.05); arm(.6, -.1, 2.1, -.05); }
      else if (pose === 'knees' || pose === 'trophy') { arm(-.55, -.5, -.95, -1.85 - pump); arm(.55, -.5, .95, -1.85 + pump); }
      else if (pose === 'point') { arm(.55, -.5, .85, -2.05); arm(-.6, -.2, -1.15, .25); }
      else if (pose === 'shush') { arm(.75, .1, .2, -.55); }
      else if (pose === 'heart') { arm(-.6, -.45, -.45, -1.55); arm(.6, -.45, .45, -1.55); }
      else if (pose === 'cradle') { arm(-.95, -.15, .95, .25); arm(-.95, .25, .95, -.15); }
      else if (pose === 'dance') { arm(-.6, -.3, -1.35, -1 - pump); arm(.6, -.3, 1.35, .2 + pump); }
      else if (pose === 'head') { arm(-.85, -.1, -.35, -1.05); arm(.85, -.1, .35, -1.05); }
      else if (pose === 'clap') { const k = .15 + Math.abs(Math.sin(t * 10)) * .35; arm(-.7, -.2, -k, -1.15); arm(.7, -.2, k, -1.15); }
      else if (pose === 'protest') { const w = Math.sin(t * 7) * .3; arm(-.6, -.3, -1.55, -1.1 + w); arm(.6, -.3, 1.55, -1.1 - w); } // braços abertos reclamando
      else if (pose === 'tired') { arm(-.55, .05, -.6, .95); arm(.55, .05, .6, .95); } // mãos nos joelhos
      else if (pose === 'fingertip') { arm(.5, -.3, 2.3, -.55); } // braço esticado até a ponta dos dedos
      else if (pose === 'shield') { arm(-.6, -.2, -1.7, .35); arm(.6, -.2, 1.7, .35); } // braços abertos protegendo a bola de costas
      else if (pose === 'stretch') { const w = Math.sin(t * 2.5) * .12; arm(-.55, -.1, -.25, .95 + w); arm(.55, -.1, .25, .95 + w); } // segurando a perna do adversário com cãibra
      else if (pose === 'jostle') { const w = Math.sin(t * 6) * .18; arm(-.6, -.25, -.35 + w, -1.05); arm(.6, -.25, .35 - w, -1.05); } // segurando/empurrando o adversário
      else if (pose === 'hips') { arm(-.7, -.15, -1.1, .3); arm(.7, -.15, 1.1, .3); } // mãos na cintura
      else if (pose === 'shake') { arm(.55, -.1, 1.55, -.15 + Math.sin(t * 12) * .08); } // aperto de mão
      else if (pose === 'drink') { arm(.6, -.2, .2, -.85); } // garrafinha na boca
      else if (pose === 'punch') { arm(-.3, -.5, -.45, -2.25); arm(.3, -.5, .45, -2.25); } // soco do goleiro
      else if (pose === 'thumbs') { arm(.6, -.3, 1.05, -1.4); }
      else if (pose === 'anthem') { arm(.6, -.2, -.05, -.35); arm(-.6, -.1, -.7, .6); } // mão no peito
      else if (pose === 'console') { arm(-.6, -.3, -1.7, -.55); } // braço no ombro do outro
      else if (pose === 'swap') { arm(-.6, -.5, -1.2, -1.9); arm(.6, -.5, 1.2, -1.9); } // camisa trocada erguida
      c.strokeStyle = 'rgba(0,0,0,.55)'; c.lineWidth = Math.max(1.6, r * .42); c.stroke();
      c.strokeStyle = color; c.lineWidth = Math.max(1, r * .26); c.stroke();
      if (pose === 'shush') { c.fillStyle = '#f1d2b6'; c.beginPath(); c.arc(.12 * r, -.62 * r, Math.max(.8, r * .16), 0, 7); c.fill(); }
      if (pose === 'drink') { c.fillStyle = '#7fd0ff'; c.fillRect(.05 * r, -1.25 * r, r * .26, r * .5); c.fillStyle = '#fff'; c.fillRect(.05 * r, -1.32 * r, r * .26, r * .1); }
      if (pose === 'thumbs') { c.fillStyle = '#f1d2b6'; c.beginPath(); c.arc(1.05 * r, -1.5 * r, Math.max(.8, r * .2), 0, 7); c.fill(); }
      if (pose === 'swap') { c.fillStyle = color; c.globalAlpha = .9; c.beginPath(); c.moveTo(-1.3 * r, -2.1 * r); c.lineTo(1.3 * r, -2.1 * r); c.lineTo(.9 * r, -1.2 * r); c.lineTo(-.9 * r, -1.2 * r); c.closePath(); c.fill(); c.globalAlpha = 1; }
      if (pose === 'heart') {
        const y = -1.95 * r, w = r * .55;
        c.beginPath(); c.moveTo(0, y + w * .9); c.bezierCurveTo(-w * 1.6, y - w * .1, -w * .7, y - w * 1.3, 0, y - w * .35); c.bezierCurveTo(w * .7, y - w * 1.3, w * 1.6, y - w * .1, 0, y + w * .9);
        c.lineWidth = Math.max(1, r * .2); c.strokeStyle = '#fff'; c.stroke();
      }
      if (pose === 'trophy') {
        const y = -2.35 * r - Math.abs(pump) * r * .4, w = r * .62;
        c.fillStyle = '#e8b923'; c.strokeStyle = '#7a5a07'; c.lineWidth = Math.max(1, r * .1);
        c.beginPath(); c.moveTo(-w, y - w * .9); c.lineTo(w, y - w * .9); c.quadraticCurveTo(w * .9, y + w * .3, 0, y + w * .45); c.quadraticCurveTo(-w * .9, y + w * .3, -w, y - w * .9); c.fill(); c.stroke();
        c.beginPath(); c.arc(-w * 1.05, y - w * .35, w * .32, Math.PI * .5, Math.PI * 1.5); c.stroke(); c.beginPath(); c.arc(w * 1.05, y - w * .35, w * .32, -Math.PI * .5, Math.PI * .5); c.stroke();
        c.fillRect(-w * .14, y + w * .45, w * .28, w * .45); c.fillRect(-w * .55, y + w * .9, w * 1.1, w * .26);
        c.fillStyle = 'rgba(255,255,255,.55)'; c.fillRect(-w * .55, y - w * .7, w * .18, w * .7);
      }
      c.restore();
    }
    // Árbitro: botão preto com aro amarelo, sem número (mesma identidade dos jogadores). Mostra o cartão erguido.
    function drawReferee(c, p, base, calm) {
      const fade = p.y > 100 ? clamp(1 - (p.y - 100) / 9, 0, 1) : 1;
      if (fade <= 0) return;
      const [x, y0, s] = v.cam.p(p.x, Math.min(p.y, 108)), r = base * s * .9, y = y0 - r * 1.05;
      c.save(); c.globalAlpha = fade;
      c.fillStyle = '#15171b'; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
      c.lineWidth = Math.max(1, r * .2); c.strokeStyle = '#e9d23a'; c.stroke();
      c.fillStyle = '#e9d23a'; c.fillRect(x - r * .5, y - r * .12, r, r * .24); // faixa da camisa
      if (p.show) {
        const lift = calm ? 0 : Math.min(1, (p.showUntil - v.t) > 0 ? 1 : 0);
        c.strokeStyle = '#15171b'; c.lineWidth = Math.max(1, r * .22); c.beginPath(); c.moveTo(x + r * .6, y - r * .3); c.lineTo(x + r * 1.1, y - r * 1.6); c.stroke();
        c.fillStyle = p.show === 'r' ? '#d8262b' : '#f6cf1f'; c.beginPath(); c.roundRect(x + r * .75, y - r * (2.6 + lift * .1), r * .8, r * 1.15, r * .12); c.fill();
      } else if (p.pose === 'point' && !calm) {
        c.strokeStyle = '#15171b'; c.lineWidth = Math.max(1, r * .22); c.beginPath(); c.moveTo(x + r * .7, y); c.lineTo(x + r * 1.7, y - r * .5); c.stroke();
      } else if (p.pose === 'advantage' && !calm) {
        // Vantagem: os dois braços estendidos para a frente, na direção do ataque.
        c.strokeStyle = '#15171b'; c.lineWidth = Math.max(1, r * .22); c.beginPath(); c.moveTo(x - r * .6, y); c.lineTo(x - r * 1.5, y - r * .9); c.moveTo(x + r * .6, y); c.lineTo(x + r * 1.5, y - r * .9); c.stroke();
      } else if (p.pose === 'spray' && !calm) {
        c.fillStyle = 'rgba(255,255,255,.8)'; for (let i = 0; i < 3; i++) { c.beginPath(); c.arc(x + r * (1 + Math.sin(v.t * 20 + i) * .3), y0 - r * (.2 + i * .25), r * .18, 0, 7); c.fill(); }
      }
      c.restore();
    }
    // Médicos (figuras de branco com a cruz vermelha); na saída de maca carregam o jogador entre os dois.
    function drawMedic(c, it, base, calm) {
      const { q, med, i } = it, [x, y0, s] = v.cam.p(q.x, Math.min(q.y, 109)), r = base * s * .82;
      const fade = q.y > 104 ? clamp(1 - (q.y - 104) / 3, 0, 1) : 1;
      if (fade <= 0) return;
      if (i === 0 && med.phase === 'carry' && med.list[1]) {
        const [x1, y1] = v.cam.p(med.list[1].x, Math.min(med.list[1].y, 109));
        c.save(); c.globalAlpha = fade; c.strokeStyle = '#c9ced6'; c.lineWidth = Math.max(2, r * .9); c.lineCap = 'round';
        c.beginPath(); c.moveTo(x, y0 - r * 1.2); c.lineTo(x1, y1 - r * 1.2); c.stroke(); c.restore();
      }
      drawFigure(c, x, y0, r, { jacket: '#f3f4f2', trim: '#d8262b', pants: '#2a3038', seed: 31 + i * 17, pose: med.phase === 'treat' ? 'sit' : med.phase === 'carry' ? 'carry' : '', moving: q.moving && !calm, ph: q.ph || 0, calm, fade, side: med.side });
      if (r > 3) { c.save(); c.globalAlpha = fade; c.fillStyle = '#d8262b'; const cy = y0 - r * (med.phase === 'treat' ? 1.5 : 2.1); c.fillRect(x - r * .32, cy - r * .1, r * .64, r * .2); c.fillRect(x - r * .1, cy - r * .32, r * .2, r * .64); c.restore(); }
    }
    /* ---------- beira do campo: técnicos, comissão, reservas, quarto árbitro e objetos ----------
       Técnico e comissão são figuras (os jogadores, inclusive os reservas, continuam botões). Tudo reage só quando o
       lance aparece na tela (react) e nada mexe na simulação. Cada técnico tem um temperamento próprio (tirado do nome):
       uns comemoram contidos e aplaudem o time na chance perdida; outros vibram, reclamam e chutam a garrafa.
       Objetos têm estado: a garrafa chutada voa, quica, fica no chão e o auxiliar depois recolhe para o cooler. */
    const BENCH_X = { home: 67, away: 33 }, AREA_Y = 101.7, SEAT_Y = 104.3;
    const out = side => side === 'home' ? 1 : -1; // lado do banco que fica longe do túnel (o túnel está no meio)
    function temper(side) {
      const h = hash(String(v.model?.coaches?.[side] || side));
      return { heat: (h % 100) / 100, flair: ((h >>> 8) % 100) / 100 };
    }
    function touch() {
      return v.touch ||= { score: { home: 0, away: 0 }, bottles: [], staff: {}, fourth: { x: 50, y: 102.4, tx: 50, ph: 0, look: null, until: 0 }, cheer: { home: 0, away: 0 }, gloom: { home: 0, away: 0 } };
    }
    function coachState(side) {
      v.coaches ||= {};
      let co = v.coaches[side];
      if (!co) {
        const bx = BENCH_X[side];
        co = v.coaches[side] = { side, x: bx - 3 * out(side), y: AREA_Y, tx: bx - 3 * out(side), ty: AREA_Y, pose: '', until: 0, next: v.t + 2 + Math.random() * 4, cool: 0, ph: Math.random() * 6, fade: 1, task: null };
      }
      return co;
    }
    function staffState(side, fresh) {
      const t = touch();
      let s = t.staff[side];
      if (!s) {
        const bx = BENCH_X[side];
        s = t.staff[side] = { side, x: bx + 1.8 * out(side), y: AREA_Y + 1.3, tx: bx + 1.8 * out(side), ty: AREA_Y + 1.3, ph: Math.random() * 6, pose: '', until: 0, task: null, next: v.t + 6 + Math.random() * 6 };
        // três garrafas de cada banco: com a entrada dos times, chegam no engradado do gandula; senão já estão no cooler
        for (let i = 0; i < 3; i++) t.bottles.push({ side, slot: i, state: fresh ? 'crate' : 'cooler', x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, spin: 0, at: 0 });
      }
      return s;
    }
    // Gandula de cada banco: sai do túnel com o engradado, põe as garrafas no cooler e fica no canto do campo.
    function boyState(side, fresh) {
      const t = touch();
      t.boys ||= {};
      let b = t.boys[side];
      if (!b) {
        const post = [50 + out(side) * 45.5, 102.9];
        b = t.boys[side] = fresh ? { x: 50 + out(side) * .5, y: 110.5, tx: 50 + out(side) * .5, ty: 110.5, task: 'wait', go: v.t + 1.2 + (side === 'home' ? 0 : .7), next: 0, ph: Math.random() * 6, post }
          : { x: post[0], y: post[1], tx: post[0], ty: post[1], task: 'post', go: 0, next: 0, ph: Math.random() * 6, post };
      }
      return b;
    }
    const coolerAt = side => [ (v.coaches?.[side]?.bx ?? BENCH_X[side]) + 4.7 * out(side), SEAT_Y - .2 ];
    function coachPose(side, pose, dur, chance = 1, force = false) {
      if (!v.model?.coaches) return;
      const co = coachState(side);
      if ((!force && v.t < co.cool) || Math.random() > chance) return;
      if (co.task && !force) return;
      if (force) co.task = null;
      co.pose = pose; co.until = v.t + dur; co.cool = v.t + dur + 1.2;
      const bx = co.bx ?? BENCH_X[side];
      if (pose === 'celebrate') { co.ty = AREA_Y - .9; co.tx = clamp(co.x - 2.5 * out(side), bx - 6, bx + 6); }
      if (pose === 'protest') { const f = touch().fourth; f.look = side; f.until = v.t + dur + .6; co.tx = clamp(co.x - 1.2 * out(side), bx - 6, bx + 6); }
    }
    // Chuta uma garrafa do cooler (frustração de quem tem pavio curto).
    function coachKick(side) {
      const co = coachState(side), t = touch(); staffState(side);
      const bottle = t.bottles.find(b => b.side === side && b.state === 'cooler');
      if (!bottle) { coachPose(side, 'despair', 1.8, 1, true); return; }
      const [cx, cy] = coolerAt(side);
      Object.assign(bottle, { state: 'aim', x: cx - .8 * out(side), y: cy - .9, z: 0 });
      co.pose = 'stomp'; co.until = v.t + 4; co.cool = v.t + 5;
      co.task = { kind: 'kick', bottle };
      co.tx = bottle.x - .9 * out(side); co.ty = bottle.y - .25;
    }
    function coachSit(side, secs) {
      const co = coachState(side), bx = co.bx ?? BENCH_X[side];
      co.task = { kind: 'sit', until: v.t + secs }; co.pose = 'sit'; co.until = v.t + secs + 2; co.cool = v.t + secs + 2;
      co.tx = bx - 2.8 * out(side); co.ty = SEAT_Y - .15;
    }
    function coachReact(type, fan, rival) {
      if (!v.model?.coaches) return;
      const t = touch(), me = temper(fan);
      switch (type) {
        case 'goal': case 'goal-mine': {
          t.score[fan]++;
          const lead = t.score[fan] - t.score[rival];
          // Contexto: gol que empata ou vira, jogo grande e temperamento decidem a intensidade.
          const decisive = lead === 0 || lead === 1, big = Boolean(v.model.big);
          const intense = me.heat > .55 || (decisive && (big || me.heat > .3)) || (me.flair > .7 && lead > 0);
          coachPose(fan, intense ? 'celebrate' : 'pump', intense ? 3.2 : 1.8, 1, true);
          if (intense && me.flair > .5) { const s = staffState(fan); s.task = { kind: 'hug' }; s.until = v.t + 3; }
          t.cheer[fan] = v.t + (intense ? 3.4 : 2.4);
          const them = temper(rival), trail = t.score[rival] - t.score[fan];
          t.gloom[rival] = v.t + 3.5;
          if (them.heat > .72 && Math.random() < .65) coachKick(rival);
          else if (them.heat > .35 || trail >= 0) coachPose(rival, them.heat > .5 ? 'despair' : 'hips', 2.2, 1, true);
          else coachSit(rival, 5 + Math.random() * 3);
          break;
        }
        case 'save': case 'miss':
          // Chance perdida: o nervoso põe as mãos na cabeça; o calmo aplaude e incentiva.
          if (me.heat > .45) coachPose(fan, 'despair', 1.6, .75); else coachPose(fan, 'clap', 1.6, .7);
          break;
        case 'chance': coachPose(fan, Math.random() < .5 ? 'point' : 'shout', 1.4, .35 + me.heat * .3); break;
        case 'card': if (me.heat > .3) coachPose(fan, 'protest', 1.4, .55 + me.heat * .4); else coachPose(fan, 'hips', 1.6, .6); break;
        case 'foul': coachPose(fan, 'protest', 1.1, .15 + me.heat * .35); break;
        case 'offside': coachPose(fan, 'protest', 1, me.heat * .4); break;
        default: break;
      }
    }
    // Centro da área técnica: o do banco, ou o ponto livre mais próximo dele se placar/botões/painéis cobrem o banco.
    function benchX(side, r) {
      const home = BENCH_X[side], rects = v.avoid || [], pad = r * 2;
      const covered = px => { const [x, y] = v.cam.p(px, AREA_Y); return rects.some(b => x > b.x - pad && x < b.x + b.w + pad && y > b.y - r * 5 && y < b.y + b.h + r); };
      // Sempre do próprio lado do túnel (que fica no meio).
      const own = px => side === 'home' ? px >= 54 && px <= 92 : px <= 46 && px >= 8;
      for (let k = 0; k <= 26; k += 1.5) for (const dx of side === 'home' ? [-k, k] : [k, -k]) if (own(home + dx) && !covered(home + dx)) return home + dx;
      return home;
    }
    const walkTo = (o, speed, dt) => {
      const dx = o.tx - o.x, dy = o.ty - o.y, d = Math.hypot(dx * 1.05, dy * .68);
      if (d > .05) { const k = Math.min(1, speed / 1.05 * dt / Math.max(.01, d)); o.x += dx * k; o.y += dy * k; }
      return d;
    };
    // Garrafa: voa, quica (perde energia a cada batida), rola, para e fica no chão até alguém recolher.
    function stepBottles(dt) {
      for (const b of touch().bottles) {
        if (b.state === 'fly') {
          b.vz -= 19 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.spin += dt * (6 + Math.hypot(b.vx, b.vy));
          if (b.y < 100.7) { b.y = 100.7; b.vy = Math.abs(b.vy) * .4; } // não invade o gramado
          if (b.z <= 0) {
            b.z = 0;
            if (b.vz < -1.6) { b.vz = -b.vz * .42; b.vx *= .62; b.vy *= .62; }
            else { b.vz = 0; b.vx *= Math.pow(.05, dt); b.vy *= Math.pow(.05, dt); if (Math.hypot(b.vx, b.vy) < .25) { b.state = 'ground'; b.at = v.t; b.lie = b.spin; } }
          }
        }
      }
    }
    function drawTouchline(c, dir, base, dt, calm, kits) {
      const m = v.model, names = m?.coaches;
      if (!names) return;
      v.coachHit = [];
      // Posição de todos fica no diretor do lance: tela remontada (troca de aba, intervalo) não os manda de volta ao túnel.
      if (dir.coaches !== v.coaches) {
        if (dir.coaches) {
          for (const co of Object.values(dir.coaches)) { co.pose = ''; co.until = 0; co.cool = 0; co.next = v.t + 2 + Math.random() * 3; co.benchAt = 0; co.task = null; }
          v.coaches = dir.coaches; v.touch = dir.touch || null;
        } else dir.coaches = v.coaches ||= {};
      }
      const t = dir.touch = touch();
      const items = []; // tudo da beira do campo, desenhado de trás para a frente
      for (const side of ['home', 'away']) {
        const co = coachState(side), st = staffState(side, dir.intro), o = out(side);
        if (!(v.t < co.benchAt)) { co.benchAt = v.t + .5; const nb = benchX(side, base * v.cam.p(BENCH_X[side], AREA_Y)[2]); if (co.bx != null && Math.abs(nb - co.bx) > .5) { co.tx = nb; co.next = v.t + 3; co.task = null; } co.bx = nb; }
        const bx = co.bx, me = temper(side);
        // Entrada: saem do túnel junto com os times (uma vez); fim de jogo: cumprimentam o outro técnico e vão ao vestiário.
        if (dir.intro) { if (!co.entered) { co.entered = true; co.x = 50 - o; co.y = 109; } co.tx = bx - 3 * o; co.ty = AREA_Y; }
        else if (dir.ended) {
          co.entered = false; co.task = null;
          if (!co.shook) { co.tx = 50 + o * .9; co.ty = 102.2; if (Math.abs(co.x - co.tx) < .3) { co.shook = v.t; co.pose = 'shake'; co.until = v.t + 1.4; } }
          else if (v.t > co.shook + 1.4) { co.pose = ''; co.tx = 50 + o * 1.5; co.ty = 111; }
        } else {
          co.shook = 0;
          const task = co.task;
          if (task?.kind === 'kick') {
            const b = task.bottle;
            if (Math.abs(co.x - co.tx) < .35 && Math.abs(co.y - co.ty) < .35) {
              // O pé encontra a garrafa: sai rodando para o lado de fora da área técnica.
              Object.assign(b, { state: 'fly', vx: o * (4 + Math.random() * 3), vy: -1 - Math.random() * 1.5, vz: 3.5 + Math.random() * 2.5, z: .1 });
              co.pose = 'kick'; co.until = v.t + .7; co.task = { kind: 'after', until: v.t + .7 };
            } else if (v.t > co.until) { co.task = null; b.state = 'cooler'; }
          } else if (task?.kind === 'after' && v.t > task.until) { co.task = null; co.pose = 'hips'; co.until = v.t + 1.6; co.tx = bx - 2 * o; co.ty = AREA_Y; }
          else if (task?.kind === 'sit' && v.t > task.until) { co.task = null; co.pose = ''; co.tx = bx - 3 * o; co.ty = AREA_Y; }
          else if (task?.kind === 'drink') {
            if (!task.has && Math.abs(co.x - co.tx) < .35) { task.has = true; task.bottle.state = 'held'; co.pose = 'drink'; co.until = v.t + 1.5; task.until = v.t + 1.5; }
            else if (task.has && v.t > task.until) { task.bottle.state = 'cooler'; co.task = null; co.pose = ''; co.tx = bx - 3 * o; co.ty = AREA_Y; }
          }
          if (!co.task) {
            if (co.pose && co.until <= v.t) { co.pose = ''; co.ty = AREA_Y; }
            if (!co.pose && v.t > co.next) {
              // Rotina moderada e diferente para cada um: anda, orienta, cruza os braços, conversa com o auxiliar,
              // consulta a prancheta, bebe água ou senta um pouco. Nunca o mesmo gesto em seguida.
              const roll = Math.random(), pick = roll < .3 ? 'walk' : roll < .45 ? 'instruct' : roll < .58 ? 'arms' : roll < .68 ? 'talk' : roll < .78 ? 'board' : roll < .86 ? 'drink' : roll < .93 ? 'sit' : 'hips';
              const choice = pick === co.lastIdle ? 'walk' : pick;
              co.lastIdle = choice;
              if (choice === 'walk') co.tx = bx + (Math.random() * 2 - 1) * (bx === BENCH_X[side] ? 5.5 : 1.5);
              else if (choice === 'talk') { co.pose = 'talk'; co.until = v.t + 2.2; st.tx = co.x + 1.1 * o; st.ty = co.y + .5; st.pose = 'talk'; st.until = v.t + 2.2; }
              else if (choice === 'drink') {
                const bottle = t.bottles.find(b => b.side === side && b.state === 'cooler');
                if (bottle) { const [cx, cy] = coolerAt(side); co.task = { kind: 'drink', bottle, has: false }; co.tx = cx - .9 * o; co.ty = cy - .5; }
              } else if (choice === 'sit') coachSit(side, 4 + Math.random() * 4);
              else { co.pose = choice; co.until = v.t + (choice === 'instruct' ? 1.6 : 2.6); }
              co.next = v.t + (4.5 + Math.random() * 7) * (1.25 - me.heat * .5);
            }
          }
        }
        const moving = walkTo(co, dir.ended || dir.intro ? 4.5 : co.pose === 'celebrate' || co.task?.kind === 'kick' ? 5 : 1.6, dt) > .15 && !calm;
        if (calm) { co.x = co.tx; co.y = co.ty; }
        co.ph += dt * (moving ? 9 : 0);
        const fade = co.y > 105 ? clamp(1 - (co.y - 105) / 4, 0, 1) : 1;
        if (fade > 0) items.push({ y: co.y, draw: () => {
          const [x, y0, sc] = v.cam.p(co.x, Math.min(co.y, 109)), r = base * sc;
          drawCoach(c, x, y0, r, side, co, moving, calm, fade, dir);
          v.coachHit.push({ side, x, y: y0 - r * 1.6, r: r * 2.2 });
        } });
        // Auxiliar: fica atrás do técnico, conversa com ele, comemora junto e recolhe garrafas do chão.
        if (!dir.ended) {
          const lying = t.bottles.find(b => b.side === side && b.state === 'ground' && v.t - b.at > 5);
          if (st.task?.kind === 'fetch') {
            const b = st.task.bottle;
            if (!st.task.has && Math.abs(st.x - st.tx) < .4 && Math.abs(st.y - st.ty) < .4) { st.task.has = true; b.state = 'carry'; const [cx, cy] = coolerAt(side); st.tx = cx - .6 * o; st.ty = cy - .4; }
            else if (st.task.has && Math.abs(st.x - st.tx) < .4) { b.state = 'cooler'; st.task = null; }
          } else if (st.task?.kind === 'hug') { st.tx = co.x + .8 * o; st.ty = co.y + .3; if (v.t > st.until) st.task = null; }
          else if (lying && !st.task) { st.task = { kind: 'fetch', bottle: lying, has: false }; st.tx = lying.x; st.ty = lying.y - .2; }
          else if (!st.task && !st.pose) { if (v.t > st.next) { st.tx = bx + (1.2 + Math.random() * 1.6) * o; st.ty = AREA_Y + 1.1 + Math.random() * .5; st.next = v.t + 6 + Math.random() * 8; } }
          if (st.pose && v.t > st.until) st.pose = '';
        } else { st.tx = 50 + o * 2.2; st.ty = 111; }
        const stMoving = walkTo(st, st.task ? 3.2 : dir.ended ? 4 : 1.3, dt) > .15 && !calm;
        if (calm) { st.x = st.tx; st.y = st.ty; }
        st.ph += dt * (stMoving ? 9 : 0);
        const stFade = st.y > 105.5 ? clamp(1 - (st.y - 105.5) / 4, 0, 1) : 1;
        if (stFade > 0 && !dir.intro) items.push({ y: st.y, draw: () => {
          const [x, y0, sc] = v.cam.p(st.x, Math.min(st.y, 109)), r = base * sc * .88;
          const carry = st.task?.kind === 'fetch' && st.task.has;
          drawFigure(c, x, y0, r, { jacket: shade((side === 'home' ? m.home : m.away).secondary || '#ddd', -.05), trim: (side === 'home' ? m.home : m.away).primary, pants: '#2a3038', seed: hash(side + 'aux'), pose: st.task?.kind === 'hug' ? 'celebrate' : st.pose || (carry ? 'carry' : ''), moving: stMoving, ph: st.ph, calm, fade: stFade, side });
        } });
        // Gandula: leva o engradado até o cooler, coloca as garrafas uma a uma e vai para o canto do campo.
        const boy = boyState(side, dir.intro);
        {
          const [kx, ky] = coolerAt(side), left = t.bottles.filter(b => b.side === side && b.state === 'crate');
          if (boy.task === 'wait' && v.t > boy.go) boy.task = 'deliver';
          if (boy.task === 'deliver') { boy.tx = kx - .85 * o; boy.ty = ky - .35; if (Math.abs(boy.x - boy.tx) < .3 && Math.abs(boy.y - boy.ty) < .3) { boy.task = 'place'; boy.next = v.t + .5; } }
          else if (boy.task === 'place' && v.t > boy.next) {
            if (left.length) { left[0].state = 'cooler'; boy.next = v.t + .55; } else boy.task = 'post';
          }
          if (boy.task === 'post') { boy.tx = boy.post[0]; boy.ty = boy.post[1]; }
          if (calm) { for (const b of left) b.state = 'cooler'; boy.task = 'post'; boy.x = boy.tx = boy.post[0]; boy.y = boy.ty = boy.post[1]; }
          const bm = boy.task !== 'wait' && walkTo(boy, 3.6, dt) > .15 && !calm;
          boy.ph += dt * (bm ? 10 : 0);
          const bf = boy.y > 105 ? clamp(1 - (boy.y - 105) / 4, 0, 1) : 1;
          if (bf > 0) items.push({ y: boy.y, draw: () => {
            const [x, y0, sc] = v.cam.p(boy.x, Math.min(boy.y, 109)), r = base * sc * .74;
            const n = t.bottles.filter(b => b.side === side && b.state === 'crate').length, carrying = n > 0;
            const pose = boy.task === 'place' ? 'place' : carrying ? 'crate' : boy.task === 'post' && !bm ? 'arms' : '';
            drawFigure(c, x, y0, r, { jacket: '#ff7a1a', trim: '#1d232b', pants: '#1d232b', seed: hash(side + 'gandula'), pose, moving: bm, ph: boy.ph, calm, fade: bf, side });
            if (carrying) { // engradado azul com as garrafas que faltam
              const ex = x + r * .75 * o, ey = y0 - r * (pose === 'place' ? 1.15 : 1.55);
              c.save(); c.globalAlpha = bf;
              for (let k = 0; k < n; k++) drawBottle(c, ex - r * .32 + k * r * .32, ey - r * .1, r * .8, 0, 1);
              c.fillStyle = '#2b6fd6'; roundRect(c, ex - r * .6, ey - r * .25, r * 1.2, r * .55, r * .08); c.fill();
              c.strokeStyle = 'rgba(0,0,0,.55)'; c.lineWidth = Math.max(1, r * .1); c.stroke();
              c.restore();
            }
          } });
        }
        // Cooler com as garrafas que ainda estão nele (já fica no banco desde a entrada; vazio até o gandula chegar).
        items.push({ y: SEAT_Y - .2, draw: () => {
          const [cx, cy] = coolerAt(side), [x, y0, sc] = v.cam.p(cx, cy), r = base * sc, pal = side === 'home' ? m.home : m.away;
          c.fillStyle = 'rgba(0,0,0,.28)'; c.beginPath(); c.ellipse(x, y0 + 1, r * 1.1, r * .32, 0, 0, 7); c.fill();
          c.fillStyle = pal.primary; roundRect(c, x - r * .9, y0 - r * 1.1, r * 1.8, r * 1.1, r * .18); c.fill();
          c.strokeStyle = 'rgba(0,0,0,.55)'; c.lineWidth = Math.max(1, r * .1); c.stroke();
          c.fillStyle = '#f4f6f8'; roundRect(c, x - r * .95, y0 - r * 1.3, r * 1.9, r * .3, r * .1); c.fill();
          let k = 0;
          for (const b of t.bottles) if (b.side === side && b.state === 'cooler') drawBottle(c, x - r * .55 + k++ * r * .55, y0 - r * 1.3, r, 0, 1);
        } });
        // Reservas: botões no banco. Pulam no gol do time, murcham no gol sofrido e dois aquecem ao lado do banco.
        const kit = kits?.[side] || (side === 'home' ? m.home.primary : m.away.primary);
        const cheer = v.t < t.cheer[side], gloom = v.t < t.gloom[side];
        if (!dir.intro && !dir.ended) for (let i = 0; i < 7; i++) {
          const warm = i >= 5, seed = hash(side + i) % 628 / 100;
          let px = bx + (i - 2) * 1.45, py = SEAT_Y + .35;
          if (warm) {
            // aquecimento: trote de ida e volta ao lado do banco, com pausas para alongar
            const cyc = (v.t * .16 + seed) % 2, run = cyc < 1 ? cyc : 2 - cyc;
            px = bx + o * (8 + run * 5 + (i - 5) * 1.2); py = 103.2 + (i - 5) * .7;
          }
          items.push({ y: py, draw: () => {
            const [x, y0, sc] = v.cam.p(px, py), r = base * sc * (warm ? .62 : .52);
            let hop = 0, sx = 1, sy = 1;
            if (!calm) {
              if (cheer) hop = Math.abs(Math.sin(v.t * 10 + seed * 3)) * r * 1.1;
              else if (gloom) { sy = .86; sx = 1.06; }
              else if (warm) { const st2 = Math.sin(v.t * 1.3 + seed * 2); if (st2 > .85) { sx = 1.18; sy = .84; } else hop = Math.abs(Math.sin(v.t * 9 + seed)) * r * .25; }
              else hop = Math.max(0, Math.sin(v.t * .7 + seed * 5)) > .985 ? r * .3 : 0; // ajeita no banco de vez em quando
            }
            c.fillStyle = 'rgba(0,0,0,.3)'; c.beginPath(); c.ellipse(x, y0 + 1, r * .95, r * .34, 0, 0, 7); c.fill();
            c.save(); c.translate(x, y0 - r * 1.02 - hop); c.scale(sx, sy);
            c.fillStyle = warm ? '#f0c400' : kit; c.beginPath(); c.arc(0, 0, r, 0, 7); c.fill(); // colete de aquecimento
            c.lineWidth = Math.max(1, r * .2); c.strokeStyle = warm ? shade(kit, -.15) : 'rgba(0,0,0,.5)'; c.stroke();
            c.restore();
          } });
        }
      }
      // Quarto árbitro: entre os bancos; vira para o técnico que reclama.
      const f = t.fourth;
      if (!dir.intro && !dir.ended) {
        const look = f.look && v.t < f.until ? f.look : null;
        f.tx = look ? 50 + (look === 'home' ? 2.2 : -2.2) : 50;
        f.ty = 102.4; f.y ??= 102.4;
        // Acréscimos: vai até a linha e ergue a placa luminosa com os minutos.
        const board = dir.board;
        if (board) { f.tx = 50; f.ty = 101.2; }
        const fm = walkTo(f, 2, dt) > .1 && !calm; if (calm) f.x = f.tx; f.ph += dt * (fm ? 9 : 0);
        items.push({ y: f.y, draw: () => {
          const [x, y0, sc] = v.cam.p(f.x, f.y), r = base * sc * .9;
          drawFigure(c, x, y0, r, { jacket: '#15181d', trim: '#e9ff6a', pants: '#15181d', seed: 77, pose: board ? 'flag' : look ? 'calm' : '', moving: fm, ph: f.ph, calm, fade: 1, side: look || 'home' });
          if (board && r > 2) {
            const up = calm ? 1 : Math.min(1, (v.t - (board.shownAt ??= v.t)) / .5), bw = r * 3.4, bh = r * 2.1, bx = x - bw / 2 + r * .4, by = y0 - r * 4.6 - up * r * .8 - bh;
            c.save(); c.fillStyle = '#0d0f12'; c.strokeStyle = '#e9ff6a'; c.lineWidth = Math.max(1, r * .14);
            c.beginPath(); c.roundRect(bx, by, bw, bh, r * .25); c.fill(); c.stroke();
            c.fillStyle = (Math.floor(v.t * 2) % 2 || calm) ? '#38ff6a' : '#2bd457'; c.font = '900 ' + Math.max(7, Math.round(bh * .78)) + 'px system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
            c.fillText('+' + board.n, bx + bw / 2, by + bh / 2 + 1); c.restore();
          }
        } });
      }
      if (!dir.intro && !dir.ended) crew(c, dir, t, items, base, dt, calm);
      // Garrafas fora do cooler (no pé, voando, no chão, na mão).
      stepBottles(calm ? 0 : dt);
      for (const b of t.bottles) {
        if (b.state === 'cooler' || b.state === 'crate') continue;
        let bx = b.x, by = b.y, bz = b.z, ang = b.state === 'ground' ? (b.lie || 0) : b.state === 'fly' ? b.spin : 0;
        if (b.state === 'held') { const co = v.coaches[b.side]; bx = co.x + .35 * out(b.side); by = co.y - .1; bz = 1.6; ang = -.9 * out(b.side); }
        if (b.state === 'carry') { const st = touch().staff[b.side]; bx = st.x + .45 * out(b.side); by = st.y; bz = .9; ang = 0; }
        items.push({ y: by, draw: () => {
          const [x, y0, sc] = v.cam.p(bx, by), r = base * sc;
          if (b.state !== 'held' && b.state !== 'carry') { c.fillStyle = 'rgba(0,0,0,.25)'; c.beginPath(); c.ellipse(x, y0, r * .35, r * .12, 0, 0, 7); c.fill(); }
          drawBottle(c, x, y0 - bz * r * .9, r, b.state === 'ground' ? Math.PI / 2 + Math.sin(ang) * .2 : ang, 1);
        } });
      }
      items.sort((a, b) => a.y - b.y);
      for (const it of items) it.draw();
      // nome do técnico (por cima de tudo)
      for (const side of ['home', 'away']) {
        if (!(v.tip?.side === side && (v.tip.until == null || v.tip.until > performance.now()))) continue;
        const hit = v.coachHit.find(h => h.side === side); if (!hit) continue;
        const r = hit.r / 2.2, x = hit.x, y0 = hit.y + r * 1.6;
        const label = String(names[side] || 'Técnico');
        c.font = '700 ' + Math.max(10, Math.round(r * 1.1)) + 'px system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
        const tw = c.measureText(label).width + 12, ty = y0 - r * 4.4;
        c.fillStyle = 'rgba(8,12,18,.88)'; roundRect(c, x - tw / 2, ty - r * .9, tw, r * 1.8, r * .6); c.fill();
        c.fillStyle = side === 'home' ? m.home.primary : m.away.primary; c.fillRect(x - tw / 2 + 4, ty + r * .62, tw - 8, Math.max(1.5, r * .16));
        c.fillStyle = '#fff'; c.fillText(label, x, ty);
      }
    }
    // compatibilidade com o nome antigo
    function drawCoaches(c, dir, base, dt, calm, kits) { drawTouchline(c, dir, base, dt, calm, kits); }
    // Living Touchline: bandeirinhas na linha do penúltimo defensor (erguem a bandeira no impedimento), fotógrafos atrás
    // dos gols (flash no gol e nas chances daquele lado), seguranças virados para a torcida, cinegrafista no trilho do lado
    // de lá seguindo a bola e a equipe médica de plantão no canto. Tudo é cena: nada muda o jogo.
    function crew(c, dir, t, items, base, dt, calm) {
      const ball = dir.ball, list = [...dir.players.values()].filter(p => !p.medic && !p.ref && p.y < 100.5 && p.y > -.5);
      const n = t.crewN = { bandeirinhas: 2, fotografos: 8, segurancas: 8, cinegrafista: 1, medicos: dir.medics ? 0 : 2, bandeira: t.crewN?.bandeira || 0, flashes: t.crewN?.flashes || 0 };
      if (t.flag && v.t < t.flag.until && t.flag.seen !== t.flag.until) { t.flag.seen = t.flag.until; n.bandeira++; }
      if (!calm && (t.photo?.l > v.t || t.photo?.r > v.t)) n.flashes++;
      const second = (side, far) => { const xs = list.filter(p => p.side === side).map(p => p.x).sort((a, b) => far ? b - a : a - b); return xs[1] ?? (far ? 99 : 1); };
      // Bandeirinhas: o de cá cuida da metade direita (quem defende ali é o visitante), o de lá da esquerda.
      t.lines ||= { r: { x: 75, y: 100.9, tx: 75, ty: 100.9, ph: 0 }, l: { x: 25, y: -1.1, tx: 25, ty: -1.1, ph: 1 } };
      for (const [key, lo, hi, side, far] of [['r', 50, 99.5, 'away', true], ['l', .5, 50, 'home', false]]) {
        const a = t.lines[key], line = second(side, far);
        a.tx = clamp(far ? Math.max(line, ball.x) : Math.min(line, ball.x), lo, hi);
        const moving = walkTo(a, 7.5, dt) > .12 && !calm; a.ph += dt * (moving ? 11 : 0);
        const up = t.flag && t.flag.key === key && v.t < t.flag.until;
        items.push({ y: a.y, draw: () => {
          const [x, y0, sc] = v.cam.p(a.x, a.y), r = base * sc * .9;
          drawFigure(c, x, y0, r, { jacket: '#15181d', trim: '#e9ff6a', pants: '#15181d', seed: key === 'r' ? 91 : 133, pose: up ? 'flag' : '', moving, ph: a.ph, calm, fade: 1, side: key === 'r' ? 'home' : 'away', flag: true });
        } });
      }
      // Fotógrafos agachados atrás das linhas de fundo (fora do gol), com a lente para o campo.
      for (const [end, gx] of [['l', -3.4], ['r', 103.4]]) for (const [i, gy] of [24, 33, 67, 76].entries()) {
        const flash = !calm && t.photo?.[end] > v.t && Math.sin(v.t * 37 + i * 2.1 + gx) > .55;
        items.push({ y: gy, draw: () => {
          const [x, y0, sc] = v.cam.p(gx, gy), r = base * sc * .78, face = end === 'l' ? 'home' : 'away';
          drawFigure(c, x, y0, r, { jacket: i % 2 ? '#3b4250' : '#20242c', trim: '#c9ced6', pants: '#2a2f38', seed: 300 + i * 7 + (end === 'l' ? 0 : 50), pose: 'sit', moving: false, ph: i, calm, fade: 1, side: face, camera: true });
          if (flash) { const g = c.createRadialGradient(x, y0 - r * 2, 0, x, y0 - r * 2, r * 3.2); g.addColorStop(0, 'rgba(255,255,255,.95)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(x - r * 3.2, y0 - r * 5.2, r * 6.4, r * 6.4); }
        } });
      }
      // Seguranças de colete, de costas para o campo, entre as placas e a arquibancada de cá e nas cabeceiras.
      for (const [i, [sx, sy]] of [[8, 106], [22, 106.2], [78, 106.2], [92, 106], [-6, 14], [-6, 86], [106, 14], [106, 86]].entries()) {
        items.push({ y: sy, draw: () => {
          const [x, y0, sc] = v.cam.p(sx, sy), r = base * sc * .82;
          drawFigure(c, x, y0, r, { jacket: '#ff7a1a', trim: '#e8eef5', pants: '#1b1f27', seed: 500 + i * 11, pose: t.cheer?.home > v.t || t.cheer?.away > v.t ? 'calm' : 'hips', moving: false, ph: i, calm, fade: 1, side: sx < 50 ? 'home' : 'away', vest: true });
        } });
      }
      // Cinegrafista no trilho do lado de lá: acompanha a bola devagar.
      const cam = t.tvcam ||= { x: 50, y: -2.6, tx: 50, ty: -2.6, ph: 0 };
      cam.tx = clamp(ball.x, 14, 86); const cm = walkTo(cam, 4.2, dt) > .1 && !calm; cam.ph += dt * (cm ? 6 : 0);
      items.push({ y: cam.y, draw: () => {
        const [x, y0, sc] = v.cam.p(cam.x, cam.y), r = base * sc * .86, [x1] = v.cam.p(14, cam.y), [x2] = v.cam.p(86, cam.y);
        c.strokeStyle = 'rgba(60,64,72,.75)'; c.lineWidth = Math.max(1, r * .14); c.beginPath(); c.moveTo(x1, y0 + r * .1); c.lineTo(x2, y0 + r * .1); c.stroke(); // trilho
        drawFigure(c, x, y0, r, { jacket: '#2b3038', trim: '#8a93a0', pants: '#1b1f27', seed: 777, pose: '', moving: cm, ph: cam.ph, calm, fade: 1, side: 'home', camera: 'tv' });
      } });
      // Equipe médica de plantão no canto do banco de cá (os maqueiros entram quando o motor manda).
      if (!dir.medics) for (const [i, mx] of [[0, 9], [1, 11.2]]) items.push({ y: 104.6, draw: () => {
        const [x, y0, sc] = v.cam.p(mx, 104.6), r = base * sc * .8;
        drawFigure(c, x, y0, r, { jacket: '#f4f6f8', trim: '#d8262b', pants: '#f4f6f8', seed: 900 + i * 13, pose: 'sit', moving: false, ph: i, calm, fade: 1, side: 'home', cross: true });
      } });
    }
    function drawBottle(c, x, y, r, ang, a) {
      c.save(); c.translate(x, y); c.rotate(ang); c.globalAlpha *= a;
      const w = Math.max(1.6, r * .26), h = Math.max(3.4, r * .62);
      c.fillStyle = 'rgba(170,215,255,.92)'; roundRect(c, -w / 2, -h, w, h, w * .35); c.fill();
      c.fillStyle = '#1f6fd1'; c.fillRect(-w / 2, -h * .62, w, h * .28); // rótulo
      c.fillStyle = '#f2f2f2'; c.fillRect(-w * .3, -h - w * .35, w * .6, w * .4); // tampa
      c.restore();
    }
    // Figura humana da beira do campo (técnico, auxiliar, quarto árbitro): pernas, corpo, braços conforme a pose e cabeça.
    function drawFigure(c, x, y0, r, o) {
      const { jacket, trim, pants, seed, pose, moving, ph, calm, fade, side, flag, camera, vest, cross } = o;
      const skin = ['#f2c9a0', '#d9a273', '#b07a4f', '#7d5536'][seed % 4], hair = ['#2a1d14', '#5a3a22', '#9a9a9a', '#1b1b1b', '#c9b08a'][(seed >> 3) % 5];
      const dirX = side === 'home' ? 1 : -1, wave = calm ? 0 : Math.sin(v.t * 8 + ph) * r * .25;
      let jump = 0, lean = 0, shake = 0, sitting = pose === 'sit';
      if (!calm) {
        if (pose === 'celebrate') jump = Math.abs(Math.sin(v.t * 9 + ph)) * r * .95;
        else if (pose === 'pump') jump = Math.max(0, Math.sin(v.t * 7 + ph)) * r * .35;
        else if (pose === 'protest' || pose === 'stomp') shake = Math.sin(v.t * 22 + ph) * r * .12;
        else if (pose === 'shout' || pose === 'instruct' || pose === 'point') lean = -.14 * dirX;
        else if (pose === 'drink') lean = .18 * dirX;
        else if (pose === 'place') lean = .32 * dirX;
        else if (pose === 'despair') lean = Math.sin(v.t * 4 + ph) * .08;
        else if (!moving) jump = Math.sin(v.t * 1.6 + ph) * r * .03; // respiração
      }
      const y = y0 - jump, step = moving ? Math.sin(ph) * r * .35 : 0, cx = x + shake;
      c.save(); c.globalAlpha = fade;
      c.fillStyle = 'rgba(0,0,0,.3)'; c.beginPath(); c.ellipse(x, y0 + 1, r * .9, r * .32, 0, 0, 7); c.fill();
      c.translate(cx, y); c.rotate(lean); c.translate(-cx, -y);
      c.lineCap = 'round';
      const hip = sitting ? y - r * .75 : y - r * 1.05;
      c.strokeStyle = pants; c.lineWidth = Math.max(1.4, r * .42);
      c.beginPath();
      if (sitting) { c.moveTo(cx - r * .22, hip); c.lineTo(cx - r * .3, hip + r * .2); c.lineTo(cx - r * .3, y); c.moveTo(cx + r * .22, hip); c.lineTo(cx + r * .3, hip + r * .2); c.lineTo(cx + r * .3, y); }
      else if (pose === 'kick') { c.moveTo(cx - r * .22 * dirX, hip); c.lineTo(cx - r * .25 * dirX, y); c.moveTo(cx + r * .22 * dirX, hip); c.lineTo(cx + r * 1.0 * dirX, y - r * .55); }
      else { c.moveTo(cx - r * .22, hip); c.lineTo(cx - r * .25 + step, y); c.moveTo(cx + r * .22, hip); c.lineTo(cx + r * .25 - step, y); }
      c.stroke();
      // corpo (paletó/agasalho) com contorno escuro + brilho claro para aparecer sobre qualquer gramado
      const top = hip - r * 1.4 + (pose === 'despair' || pose === 'sad' ? r * .1 : 0);
      c.shadowColor = 'rgba(255,255,255,.5)'; c.shadowBlur = Math.max(2, r * .55);
      c.fillStyle = jacket; roundRect(c, cx - r * .62, top, r * 1.24, hip - top + r * .1, r * .3); c.fill();
      c.shadowBlur = 0; c.strokeStyle = '#0b0f14'; c.lineWidth = Math.max(1.2, r * .14); c.stroke();
      c.fillStyle = trim; c.beginPath(); c.moveTo(cx - r * .3, top); c.lineTo(cx, top + r * .55); c.lineTo(cx + r * .3, top); c.closePath(); c.fill();
      // braços
      const sh = top + r * .2, armW = Math.max(1.3, r * .3);
      c.strokeStyle = jacket; c.lineWidth = armW; c.shadowColor = 'rgba(0,0,0,.55)'; c.shadowBlur = Math.max(1, r * .2);
      const arm = (sx, ex, ey, mx, my) => { c.beginPath(); c.moveTo(cx + sx, sh); if (mx != null) c.lineTo(cx + mx, my); c.lineTo(cx + ex, ey); c.stroke(); };
      const clap = calm ? 0 : Math.abs(Math.sin(v.t * 14 + ph)) * r * .3;
      switch (pose) {
        case 'celebrate': arm(-r * .55, -r * 1.0, sh - r * 1.2 + wave); arm(r * .55, r * 1.0, sh - r * 1.2 - wave); break;
        case 'pump': arm(-r * .55, -r * .7, sh + r * 1.0); arm(r * .55 * dirX, r * .7 * dirX, sh - r * 1.3, r * .9 * dirX, sh - r * .2); break; // soco no ar
        case 'despair': arm(-r * .55, -r * .3, sh - r * 1.0, -r * .95, sh - r * .5); arm(r * .55, r * .3, sh - r * 1.0, r * .95, sh - r * .5); break; // mãos na cabeça
        case 'sad': case 'sit': arm(-r * .55, -r * .5, sh + r * .9); arm(r * .55, r * .5, sh + r * .9); break;
        case 'instruct': arm(-r * .55 * dirX, -r * .7 * dirX, sh + r * 1.0); arm(r * .55 * dirX, r * 1.5 * dirX, sh - r * .55 + wave); break;
        case 'point': arm(-r * .55 * dirX, -r * .7 * dirX, sh + r * 1.0); arm(r * .55 * dirX, r * 1.75 * dirX, sh - r * .9); break;
        case 'shout': arm(-r * .55, -r * .2, sh - r * .55, -r * .7, sh + r * .1); arm(r * .55, r * .2, sh - r * .55, r * .7, sh + r * .1); break; // mãos em concha
        case 'protest': case 'stomp': arm(-r * .55, -r * 1.35, sh - r * .1 + wave); arm(r * .55, r * 1.35, sh - r * .1 - wave); break;
        case 'clap': arm(-r * .55, -r * .12 - clap, sh - r * .35, -r * .75, sh + r * .2); arm(r * .55, r * .12 + clap, sh - r * .35, r * .75, sh + r * .2); break;
        case 'hips': arm(-r * .55, -r * .6, sh + r * .95, -r * 1.05, sh + r * .45); arm(r * .55, r * .6, sh + r * .95, r * 1.05, sh + r * .45); break; // mãos na cintura
        case 'arms': case 'calm': c.lineWidth = armW * 1.1; c.beginPath(); c.moveTo(cx - r * .55, sh + r * .5); c.lineTo(cx + r * .55, sh + r * .7); c.moveTo(cx + r * .55, sh + r * .5); c.lineTo(cx - r * .55, sh + r * .7); c.stroke(); break; // braços cruzados
        case 'talk': arm(-r * .55, -r * .65, sh + r * 1.05); arm(r * .55 * dirX, r * 1.0 * dirX, sh + r * .3 + wave * .5); break;
        case 'board': arm(-r * .55, -r * .35, sh + r * .55, -r * .75, sh + r * .35); arm(r * .55, r * .35, sh + r * .55, r * .75, sh + r * .35); break;
        case 'drink': arm(-r * .55, -r * .65, sh + r * 1.05); arm(r * .55 * dirX, r * .25 * dirX, sh - r * .75, r * .8 * dirX, sh - r * .1); break;
        case 'flag': arm(-r * .55, -r * .65, sh + r * 1.05); arm(r * .55, r * .75, sh - r * 1.45); break; // bandeira erguida
        case 'carry': arm(-r * .55, -r * .65, sh + r * 1.05); arm(r * .55 * dirX, r * .7 * dirX, sh + r * .6); break;
        case 'crate': arm(-r * .55 * dirX, r * .45 * dirX, sh + r * .5, r * .1 * dirX, sh + r * .75); arm(r * .55 * dirX, r * 1.05 * dirX, sh + r * .5, r * .9 * dirX, sh + r * .75); break; // segura o engradado
        case 'place': arm(-r * .55 * dirX, r * .5 * dirX, sh + r * .95, r * .2 * dirX, sh + r * 1.1); arm(r * .55 * dirX, r * 1.1 * dirX, sh + r * .95, r * 1.0 * dirX, sh + r * 1.05); break; // abaixa e põe no cooler
        case 'shake': arm(-r * .55 * dirX, -r * .65 * dirX, sh + r * 1.05); arm(r * .55 * dirX, r * 1.25 * dirX, sh + r * .55 + Math.sin(v.t * 16) * r * .12); break; // aperto de mão
        default: arm(-r * .55, -r * .65, sh + r * 1.05); arm(r * .55, r * .65, sh + r * 1.05);
      }
      c.shadowBlur = 0;
      if (vest) { c.fillStyle = trim; c.fillRect(cx - r * .62, top + (hip - top) * .45, r * 1.24, Math.max(1, r * .2)); } // faixa refletiva
      if (cross) { c.fillStyle = trim; c.fillRect(cx - r * .09, top + r * .3, r * .18, r * .55); c.fillRect(cx - r * .28, top + r * .48, r * .56, r * .18); }
      if (flag) { // bandeira quadriculada do assistente: erguida no impedimento, baixa no resto
        const fx = pose === 'flag' ? cx + r * .75 : cx + r * .7, fy = pose === 'flag' ? sh - r * 1.45 : sh + r * 1.05, s2 = r * .55, up = pose === 'flag' ? -1 : 1;
        c.strokeStyle = '#d9d9d9'; c.lineWidth = Math.max(1, r * .08); c.beginPath(); c.moveTo(fx, fy); c.lineTo(fx, fy + up * r * .9); c.stroke();
        const wv = calm ? 0 : Math.sin(v.t * 12 + ph) * r * .08, y1 = fy + up * r * .9 - (up < 0 ? 0 : s2);
        c.fillStyle = '#f6cf1f'; c.fillRect(fx, y1 + wv, s2, s2 * .8); c.fillStyle = '#d8262b'; c.fillRect(fx, y1 + wv, s2 / 2, s2 * .4); c.fillRect(fx + s2 / 2, y1 + wv + s2 * .4, s2 / 2, s2 * .4);
      }
      if (camera) { // câmera de fotógrafo (lente para o campo) ou de TV no ombro
        const fx = cx + dirX * r * (camera === 'tv' ? .45 : .55), fy = top + r * (camera === 'tv' ? -.15 : .25);
        c.fillStyle = '#121418'; c.fillRect(fx - r * .32, fy - r * .26, r * (camera === 'tv' ? 1.1 : .64), r * .52);
        c.fillStyle = '#3a3f48'; c.fillRect(fx + dirX * r * (camera === 'tv' ? .7 : .3) - r * .12, fy - r * .16, r * .5, r * .32);
      }
      if (pose === 'board') { // prancheta
        c.fillStyle = '#e9e1cf'; roundRect(c, cx - r * .5, sh + r * .05, r * 1.0, r * .62, r * .08); c.fill();
        c.strokeStyle = '#6b5a3a'; c.lineWidth = Math.max(1, r * .08); c.stroke();
        c.strokeStyle = '#2f7d3a'; c.beginPath(); c.moveTo(cx - r * .3, sh + r * .25); c.lineTo(cx + r * .3, sh + r * .25); c.moveTo(cx - r * .3, sh + r * .45); c.lineTo(cx + r * .1, sh + r * .45); c.stroke();
      }
      // cabeça (cabisbaixo quando triste; inclinada para trás ao beber; boca aberta ao gritar)
      const hy = top - r * .4 + (pose === 'sad' || pose === 'sit' ? r * .22 : 0), hx = cx + (pose === 'drink' ? r * .12 * dirX : 0);
      c.fillStyle = skin; c.beginPath(); c.arc(hx, hy, r * .48, 0, 7); c.fill();
      const bald = (seed >> 6) % 5 === 0;
      if (!bald) { c.fillStyle = hair; c.beginPath(); c.arc(hx, hy - r * .12, r * .48, Math.PI * 1.05, Math.PI * 1.95); c.fill(); }
      if ((pose === 'shout' || pose === 'protest' || pose === 'stomp' || pose === 'celebrate') && r > 4) { c.fillStyle = '#3a1410'; c.beginPath(); c.ellipse(hx + r * .12 * dirX, hy + r * .2, r * .12, r * .1 + clap * .1, 0, 0, 7); c.fill(); }
      // ondas do grito, desenhadas no gramado em direção ao campo
      if (pose === 'shout' && !calm && r > 3) {
        c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = Math.max(1, r * .12);
        for (let k = 0; k < 2; k++) { const rr = r * (.8 + ((v.t * 2 + k * .5) % 1) * 1.1); c.globalAlpha = fade * (1 - ((v.t * 2 + k * .5) % 1)); c.beginPath(); c.arc(hx + r * .3 * dirX, hy, rr, -Math.PI * .75, -Math.PI * .25); c.stroke(); }
      }
      c.restore();
    }
    function drawCoach(c, x, y0, r, side, co, moving, calm, fade) {
      const pal = side === 'home' ? v.model.home : v.model.away;
      const seed = hash(String(v.model.coaches[side] || side));
      // Treinador: paletó na cor do clube, gola na secundária; agasalho esportivo para alguns (o temperamento ajuda a variar).
      const tracksuit = (seed >> 9) % 3 === 0;
      drawFigure(c, x, y0, r, { jacket: pal.primary, trim: tracksuit ? '#ffffff' : pal.secondary || '#fff', pants: tracksuit ? shade(pal.primary, -.45) : '#1d222b', seed, pose: co.pose, moving, ph: co.ph, calm, fade, side });
    }
    // Nome do técnico: ao passar o mouse (PC) ou tocar (celular) perto dele.
    function coachAt(ev) {
      const box = canvas.getBoundingClientRect(), [px, py] = toWorld(ev.clientX - box.left, ev.clientY - box.top), z = v.tv?.z || 1;
      return (v.coachHit || []).find(h => Math.hypot(px - h.x, py - h.y) < Math.max(14 / z, h.r))?.side || null;
    }
    if (canvas.addEventListener) {
      canvas.addEventListener('pointermove', ev => { if (ev.pointerType !== 'mouse') return; const side = coachAt(ev); v.tip = side ? { side } : null; canvas.style.cursor = side ? 'help' : ''; });
      canvas.addEventListener('pointerleave', () => { if (v.tip && v.tip.until == null) v.tip = null; });
      if (typeof IntersectionObserver === 'function') {
        v.io = new IntersectionObserver(list => { for (const e of list) v.offscreen = !e.isIntersecting; });
        v.io.observe(canvas);
      }
      canvas.addEventListener('pointerdown', ev => { if (v.aerial) { v.liveDir?.skipOpening?.(); return; } if (v.replay) { v.liveDir?.skipReplay?.(); return; } const side = coachAt(ev); if (side) v.tip = { side, until: performance.now() + 2600 }; });
    }
    function drawBall(c, ball, bx, by, bs, base) {
      const lift = ball.z * v.cam.wn / 105 * bs * .9;
      const r = Math.max(1.6, base * bs * .42 * (1 + ball.z * .03));
      // rastro curto em bolas rápidas
      v.ballTrail.push([bx, by - lift]); if (v.ballTrail.length > 5) v.ballTrail.shift();
      if (v.q.anim && !reduced()) {
        c.strokeStyle = 'rgba(255,255,255,.25)'; c.lineWidth = r * .9; c.lineCap = 'round'; c.beginPath();
        v.ballTrail.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.stroke();
      }
      const g = c.createRadialGradient(bx - r * .3, by - lift - r * .3, r * .2, bx, by - lift, r);
      g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#c9ced6');
      c.fillStyle = g; c.beginPath(); c.arc(bx, by - lift, r, 0, 7); c.fill();
      c.strokeStyle = 'rgba(0,0,0,.45)'; c.lineWidth = .8; c.stroke();
    }
    function drawFrame(c, goal, shake = 0) {
      const { pts, h } = goal, cam = v.cam;
      const top = pts.map(([x, y]) => [x + shake, y - h * cam.wn / 105 * cam.s(50)]);
      c.strokeStyle = '#fff'; c.lineWidth = Math.max(1.2, cam.wn / 300); c.beginPath();
      c.moveTo(pts[0][0] + shake, pts[0][1]); c.lineTo(top[0][0], top[0][1]); c.lineTo(top[1][0], top[1][1]); c.lineTo(pts[1][0] + shake, pts[1][1]); c.stroke();
    }
    function drawGoal(c, goal, ripple) {
      const { pts, back, h } = goal, cam = v.cam;
      const top = pts.map(([x, y]) => [x, y - h * cam.wn / 105 * cam.s(50)]);
      c.fillStyle = 'rgba(255,255,255,.14)';
      c.beginPath(); c.moveTo(top[0][0], top[0][1]); c.lineTo(top[1][0], top[1][1]); c.lineTo(back[1][0] + ripple, back[1][1] - h * .4); c.lineTo(back[0][0] + ripple, back[0][1] - h * .4); c.closePath(); c.fill();
      c.beginPath(); c.moveTo(back[0][0] + ripple, back[0][1]); c.lineTo(back[1][0] + ripple, back[1][1]); c.lineTo(top[1][0], top[1][1]); c.lineTo(top[0][0], top[0][1]); c.closePath();
      c.fillStyle = 'rgba(255,255,255,' + (ripple ? .28 : .12) + ')'; c.fill();
      c.strokeStyle = '#fff'; c.lineWidth = Math.max(1.2, cam.wn / 300); c.beginPath();
      c.moveTo(pts[0][0], pts[0][1]); c.lineTo(top[0][0], top[0][1]); c.lineTo(top[1][0], top[1][1]); c.lineTo(pts[1][0], pts[1][1]); c.stroke();
    }
    return {
      setup, resize() {
        const box = canvas.getBoundingClientRect();
        if (Math.max(120, Math.round(box.width)) !== v.W || Math.max(80, Math.round(box.height)) !== v.H || (globalThis.devicePixelRatio || 1) !== v.deviceDpr) v.dirtyStatic = true;
      }, draw, react, invade, get invading() { return Boolean(v.invasion); },
      setMine(list) { v.mine = new Set(list || []); },
      setAvoid(rects) { v.avoid = rects; },
      // testes: provoca reações da beira do campo sem depender do lance
      set aerialTest(a) { v.aerial = a; v.dirtyStatic = true; if (v.world) { v.world.park = null; v.world.props = null; } },
      touchTest: { kick: side => coachKick(side), sit: side => coachSit(side, 6), pose: (side, pose) => coachPose(side, pose, 2.5, 1, true), empty: (home, away) => { v.emptyForce = home == null ? null : { home, away: away ?? 0 }; }, flares: side => flares(side, 1.5), ola: () => { v.ola = { t0: v.t, dur: 9, dir: 1 }; fx('ola'); }, mosaic: () => startMosaic(), bandeirao: side => bigFlags(side || 'home') },
      get atmosphere() { const a = v.atmo || {}; return { light: a.light || 0, dusk: a.dusk || 0, rain: a.rain || 0, wet: a.wet || 0, fog: a.fog || 0, scuffs: (v.scuffs || []).length, time: v.model?.time, weather: v.model?.weather }; },
      set forceRain(k) { v.forceRain = k; },
      get perf() { return { ...v.perf }; },
      get crew() { return { ...(touch().crewN || {}) }; },
      get crowdFx() { return { ...(v.crowdFx || {}) }; }, get mosaicReady() { return Boolean(v.mosaic && v.mosaic.box[2] > v.mosaic.box[0]); },
      get coachHit() { return (v.coachHit || []).map(h => { const [x, y] = toScreen(h.x, h.y); return { ...h, x, y, r: h.r * (v.tv?.z || 1) }; }); }, get tv() { return v.tv || null; }, set cine(f) { v.cine = f || null; }, project(x, y) { if (!v.cam) return null; const [px, py] = v.cam.p(x, y); return toScreen(px, py); }, get replay() { return v.replay || null; }, get coaches() { return v.coaches || {}; },
      refresh() { v.cfg = get(); v.dirtyStatic = true; v.flags = []; },
      get model() { return v.model; }, get lowDetail() { return v.lowDetail; }, get performance() { return { target: v.frameStats.target, work: v.frameStats.work, gap: v.frameStats.gap, scale: v.budget.scale }; },
      destroy() { v.io?.disconnect(); v.particles.length = 0; v.smoke.length = 0; v.layers = null; v.sprites = null; v.world = null; v.gaps = null; v.wetCv = null; v.wearCv = null; v.mosaic = null; v.glowSprites.clear(); },
    };
  }
  // ---------- geometria auxiliar ----------
  function poly(c, pts) { c.beginPath(); pts.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.closePath(); }
  function lerp2(a, b, t) { return [mix(a[0], b[0], t), mix(a[1], b[1], t)]; }
  function roundRect(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  // Mancha irregular no gramado (raio variando com o ângulo), em coordenadas do campo.
  function blotch(c, cam, cx, cy, rad, r) {
    const k1 = r() * 6.28, k2 = r() * 6.28, a1 = .18 + r() * .2, a2 = .1 + r() * .15;
    c.beginPath();
    for (let a = 0; a <= 6.3; a += .3) {
      const rr = rad * (1 + Math.sin(a * 2 + k1) * a1 + Math.sin(a * 3 + k2) * a2);
      const [x, y] = cam.p(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr * 105 / 68);
      a ? c.lineTo(x, y) : c.moveTo(x, y);
    }
    c.closePath(); c.fill();
  }
  function ellipseOnPitch(c, cam, cx, cy, r) {
    c.beginPath();
    for (let a = 0; a <= 6.3; a += .2) { const [x, y] = cam.p(cx + Math.cos(a) * r, cy + Math.sin(a) * r * 105 / 68); a ? c.lineTo(x, y) : c.moveTo(x, y); }
    c.closePath();
  }

  /* ======================= MultiView: uma tela por partida distinta ======================= */
  // entries: [{ id, fixture: { home, away } }] da rodada; humans: Set/Array de ids de times com treinador humano.
  // Devolve os índices das partidas com treinador humano, sem repetir o mesmo jogo (dois humanos no mesmo jogo = 1 tela).
  function distinctMatches(entries, humans) {
    const human = humans instanceof Set ? humans : new Set(humans || []);
    const seen = new Set(), out = [];
    entries.forEach((entry, index) => {
      if (!entry || entry.played === false) return;
      const f = entry.fixture || entry;
      if (!human.has(f.home) && !human.has(f.away)) return;
      const key = entry.id ?? f.id ?? (f.comp || '') + '|' + f.home + '|' + f.away;
      if (seen.has(key)) return;
      seen.add(key); out.push(index);
    });
    return out;
  }
  // Grade de N painéis: 1 cheio, 2 lado a lado, 3 (2+1 deitado ou 1+2), 4 em 2×2, 5 com 3 em cima e 2 embaixo.
  // Em retrato (celular em pé) empilha em colunas. Devolve { cols, rows, areas: [[col, row, colSpan, rowSpan]] } numa grade de 6 colunas.
  function gridLayout(n, portrait = false) {
    if (n <= 1) return { cols: 6, rows: 1, areas: [[1, 1, 6, 1]] };
    if (portrait) {
      if (n === 2) return { cols: 6, rows: 2, areas: [[1, 1, 6, 1], [1, 2, 6, 1]] };
      if (n === 3) return { cols: 6, rows: 3, areas: [[1, 1, 6, 1], [1, 2, 6, 1], [1, 3, 6, 1]] };
      if (n === 4) return { cols: 6, rows: 2, areas: [[1, 1, 3, 1], [4, 1, 3, 1], [1, 2, 3, 1], [4, 2, 3, 1]] };
      return { cols: 6, rows: 3, areas: [[1, 1, 6, 1], [1, 2, 3, 1], [4, 2, 3, 1], [1, 3, 3, 1], [4, 3, 3, 1]] };
    }
    if (n === 2) return { cols: 6, rows: 1, areas: [[1, 1, 3, 1], [4, 1, 3, 1]] };
    if (n === 3) return { cols: 6, rows: 2, areas: [[1, 1, 3, 1], [4, 1, 3, 1], [2, 2, 4, 1]] };
    if (n === 4) return { cols: 6, rows: 2, areas: [[1, 1, 3, 1], [4, 1, 3, 1], [1, 2, 3, 1], [4, 2, 3, 1]] };
    return { cols: 6, rows: 2, areas: [[1, 1, 2, 1], [3, 1, 2, 1], [5, 1, 2, 1], [1, 2, 3, 1], [4, 2, 3, 1]] };
  }

  return {
    QUALITY, DEFAULTS, get, set, reset, sanitize, onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    exportProfile, importProfile, profiles, saveProfile, loadProfile, deleteProfile,
    active, isMobile, quality, reduced,
    sampleKit, palette, kitPair, stadiumFor, shortName, createView, frameDue, presentationCap, renderBudget, Audio,
    packs: { load: loadPacks, install: installPack, remove: removePack, toggle: togglePack, validate: validatePack, list: () => packs.slice(), look: packLook },
    distinctMatches, gridLayout, camera, ARCHITECTURES: US.ARCHITECTURES, STADIUM_FAMILIES: US.FAMILIES,
  };
})();
if (typeof module !== 'undefined') module.exports = globalThis.UltraPitch;
