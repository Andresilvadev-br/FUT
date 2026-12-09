'use strict';

/* Logos dos patrocinadores (imagens SVG geradas no próprio jogo, sem arquivos externos e offline).
 * As marcas são fictícias, inspiradas no segmento das marcas que patrocinam o futebol; emblemas e letreiros são
 * desenhos próprios, sem copiar logotipos reais. Cada logo é uma placa 240×96 com emblema e nome. */
globalThis.SponsorArt = (() => {
  // Emblemas (caixa 24×24, traço). Formas simples e próprias para cada segmento.
  const GLYPHS = {
    esporte: '<circle cx="12" cy="12" r="8"/><path d="M12 7l4 3-1.5 4.5h-5L8 10zM12 4v3M20 10l-4 0M17 19l-2.5-4.5M7 19l2.5-4.5M4 10h4"/>',
    corrida: '<path d="M3 16h8M5 12h9M8 8h10l3 4-3 4h-4"/>',
    aerea: '<path d="M2 13l20-8-6 15-4-6zM12 14l4-6"/>',
    refri: '<path d="M10 2h4v3l2 3v12a2 2 0 01-2 2h-4a2 2 0 01-2-2V8l2-3z"/><circle cx="12" cy="13" r="1.3"/><circle cx="13.5" cy="17" r="1"/>',
    cerveja: '<path d="M12 22V9M12 9c-3-1-4-4-4-6 3 0 4 3 4 6zm0 0c3-1 4-4 4-6-3 0-4 3-4 6zM12 15c-3-1-4-4-4-6M12 15c3-1 4-4 4-6"/>',
    eletronico: '<rect x="3" y="3" width="8" height="8" rx="2"/><rect x="13" y="3" width="8" height="8" rx="2"/><rect x="3" y="13" width="8" height="8" rx="2"/><path d="M13 17h8M17 13v8"/>',
    cartao: '<rect x="2" y="6" width="13" height="10" rx="2.5"/><rect x="9" y="9" width="13" height="10" rx="2.5"/>',
    energetico: '<path d="M14 2L5 13.5h6L9 22l10-12h-6z"/>',
    carro: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2.5"/><path d="M12 3v6.5M4.2 16.5l5.6-3.2M19.8 16.5l-5.6-3.2"/>',
    telecom: '<circle cx="12" cy="17" r="2"/><path d="M7.5 12.5a6.5 6.5 0 019 0M4.5 9.5a10.5 10.5 0 0115 0"/>',
    banco: '<path d="M3 9l9-6 9 6M5 10v8M9.5 10v8M14.5 10v8M19 10v8M3 21h18"/>',
    cofre: '<rect x="3" y="4" width="18" height="16" rx="2.5"/><circle cx="12" cy="12" r="4"/><path d="M12 8v1.5M12 14.5V16M8 12h1.5M14.5 12H16"/>',
    energia: '<path d="M12 2c4 5 6 8 6 11a6 6 0 01-12 0c0-3 2-6 6-11z"/><path d="M12 11c1.5 2 2 3 2 4a2 2 0 01-4 0c0-1 .5-2 2-4z"/>',
    varejo: '<path d="M5 8h14l-1.5 12h-11zM9 8V6a3 3 0 016 0v2"/>',
    aposta: '<path d="M12 2l2.6 6.3L21 9l-5 4.3L17.6 20 12 16.6 6.4 20 8 13.3 3 9l6.4-.7z"/>',
    saude: '<path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6z"/>',
    onibus: '<rect x="4" y="3" width="16" height="14" rx="3"/><path d="M4 10h16M7 21v-4M17 21v-4"/>',
    seguro: '<path d="M12 2l8 3.5v6c0 5-3.5 8.6-8 10.5-4.5-1.9-8-5.5-8-10.5v-6z"/><path d="M8.5 12l2.5 2.5 4.5-5"/>',
    construtora: '<path d="M4 21V9l7-5v17M11 21h9V12l-9-3M7 11h1M7 15h1M14.5 14h2M14.5 17h2"/>',
    cafe: '<path d="M5 9h11v6a5 5 0 01-5 5h-1a5 5 0 01-5-5zM16 11h1.5a2.5 2.5 0 010 5H16M8 3c0 2 2 2 2 4M12 3c0 2 2 2 2 4"/>',
    frigorifico: '<path d="M4 4h16v16H4zM4 10h16M8 7h.01M8 13v4"/>',
    moinho: '<path d="M12 12L5 5M12 12l7-7M12 12l-7 7M12 12l7 7"/><circle cx="12" cy="12" r="2"/>',
    laticinio: '<path d="M9 2h6M10 2v4l-3 4v12h10V10l-3-4V2M7 15h10"/>',
    grupo: '<rect x="3" y="3" width="8" height="8" rx="2"/><rect x="13" y="3" width="8" height="8" rx="2"/><rect x="3" y="13" width="8" height="8" rx="2"/><rect x="13" y="13" width="8" height="8" rx="2"/>'
  };
  // Formas do emblema (caixa 72×72).
  const SHAPES = {
    circle: '<circle cx="36" cy="36" r="33"/>',
    square: '<rect x="3" y="3" width="66" height="66" rx="16"/>',
    hex: '<path d="M36 2l30 17v34L36 70 6 53V19z"/>',
    shield: '<path d="M36 2l31 11v20c0 20-13 32-31 37C18 65 5 53 5 33V13z"/>',
    diamond: '<path d="M36 1l35 35-35 35L1 36z"/>',
    slant: '<path d="M14 3h55L58 69H3z"/>'
  };
  // Identidade de cada marca: fundo, cor do letreiro, cor do emblema, forma, emblema e estilo da letra.
  const BRANDS = {
    'Tribanda': { bg: '#0b0b0d', fg: '#ffffff', accent: '#f5f5f5', shape: 'slant', glyph: 'corrida', italic: true, upper: true },
    'Vitorex': { bg: '#f97316', fg: '#ffffff', accent: '#111111', shape: 'slant', glyph: 'corrida', italic: true, upper: true },
    'Jaguara Sports': { bg: '#141414', fg: '#facc15', accent: '#facc15', shape: 'diamond', glyph: 'esporte', italic: true, upper: true },
    'Dunas Airways': { bg: '#7f1d1d', fg: '#fde68a', accent: '#fde68a', shape: 'circle', glyph: 'aerea' },
    'Golfo Air': { bg: '#3b0764', fg: '#f5d0fe', accent: '#f0abfc', shape: 'circle', glyph: 'aerea', upper: true },
    'Rubi Cola': { bg: '#dc2626', fg: '#ffffff', accent: '#ffffff', shape: 'circle', glyph: 'refri', italic: true },
    'Onda Azul Cola': { bg: '#1d4ed8', fg: '#ffffff', accent: '#93c5fd', shape: 'circle', glyph: 'refri' },
    'Estrela Verde Lager': { bg: '#14532d', fg: '#ffffff', accent: '#facc15', shape: 'hex', glyph: 'cerveja' },
    'Três Estrelas Eletrônicos': { bg: '#0f172a', fg: '#e2e8f0', accent: '#38bdf8', shape: 'square', glyph: 'eletronico', upper: true },
    'Duplo Card': { bg: '#111827', fg: '#ffffff', accent: '#f59e0b', shape: 'square', glyph: 'cartao' },
    'Bisão Energy': { bg: '#0c1e4a', fg: '#fde047', accent: '#ef4444', shape: 'hex', glyph: 'energetico', italic: true, upper: true },
    'Kansei Motors': { bg: '#e5e7eb', fg: '#111827', accent: '#b91c1c', shape: 'circle', glyph: 'carro', upper: true },
    'Orbis Telecom': { bg: '#6d28d9', fg: '#ffffff', accent: '#ddd6fe', shape: 'circle', glyph: 'telecom' },
    'Banco Meridiano': { bg: '#1e3a8a', fg: '#ffffff', accent: '#fbbf24', shape: 'square', glyph: 'banco' },
    'Cerveja Braúna': { bg: '#1e40af', fg: '#ffffff', accent: '#fbbf24', shape: 'hex', glyph: 'cerveja', italic: true },
    'Itaquara Cerveja': { bg: '#b91c1c', fg: '#ffffff', accent: '#fde68a', shape: 'shield', glyph: 'cerveja' },
    'Cofre Federal': { bg: '#0b5cad', fg: '#ffffff', accent: '#f97316', shape: 'square', glyph: 'cofre', upper: true },
    'Banco da Nação': { bg: '#facc15', fg: '#1e3a8a', accent: '#1e3a8a', shape: 'diamond', glyph: 'banco' },
    'Banco Bravo': { bg: '#be123c', fg: '#ffffff', accent: '#ffffff', shape: 'square', glyph: 'banco', upper: true },
    'Petrolar': { bg: '#047857', fg: '#fde047', accent: '#fde047', shape: 'shield', glyph: 'energia', upper: true },
    'Vivaz Telecom': { bg: '#7e22ce', fg: '#ffffff', accent: '#f0abfc', shape: 'circle', glyph: 'telecom' },
    'Clarim Telecom': { bg: '#e11d48', fg: '#ffffff', accent: '#ffffff', shape: 'circle', glyph: 'telecom' },
    'Magazine Lúcia': { bg: '#2563eb', fg: '#ffffff', accent: '#fde047', shape: 'square', glyph: 'varejo' },
    'Casas Pará': { bg: '#1d4ed8', fg: '#fde047', accent: '#ef4444', shape: 'square', glyph: 'varejo', upper: true },
    'Guaraná Ártico': { bg: '#15803d', fg: '#ffffff', accent: '#fca5a5', shape: 'circle', glyph: 'refri', italic: true },
    'Palpitex Bet': { bg: '#111827', fg: '#a3e635', accent: '#a3e635', shape: 'slant', glyph: 'aposta', italic: true },
    'Pixaposta': { bg: '#0ea5e9', fg: '#ffffff', accent: '#082f49', shape: 'diamond', glyph: 'aposta', italic: true },
    'Esportiva Bet': { bg: '#ea580c', fg: '#ffffff', accent: '#ffffff', shape: 'hex', glyph: 'aposta', upper: true },
    'Penalty Max': { bg: '#f8fafc', fg: '#0f172a', accent: '#dc2626', shape: 'slant', glyph: 'esporte', italic: true, upper: true },
    'Unimédica Saúde': { bg: '#16a34a', fg: '#ffffff', accent: '#ffffff', shape: 'circle', glyph: 'saude' },
    'Palpite Certo Bet': { bg: '#0f172a', fg: '#fbbf24', accent: '#fbbf24', shape: 'slant', glyph: 'aposta', italic: true }
  };
  // Marcas sem identidade própria (regionais e antigas): cores e forma pelo segmento.
  const KIND_STYLE = {
    banco: ['#1d4ed8', '#ffffff', '#bfdbfe', 'square'], varejo: ['#ea580c', '#ffffff', '#ffedd5', 'square'], onibus: ['#0f766e', '#ffffff', '#99f6e4', 'square'],
    seguro: ['#0369a1', '#ffffff', '#bae6fd', 'shield'], construtora: ['#a16207', '#ffffff', '#fef08a', 'hex'], telecom: ['#7c3aed', '#ffffff', '#ddd6fe', 'circle'],
    cerveja: ['#b45309', '#ffffff', '#fde68a', 'hex'], saude: ['#16a34a', '#ffffff', '#dcfce7', 'circle'], energia: ['#ca8a04', '#ffffff', '#fef9c3', 'shield'],
    aerea: ['#0284c7', '#ffffff', '#e0f2fe', 'circle'], cafe: ['#78350f', '#fde68a', '#fde68a', 'circle'], carro: ['#be123c', '#ffffff', '#ffe4e6', 'circle'],
    frigorifico: ['#991b1b', '#ffffff', '#fecaca', 'square'], moinho: ['#a16207', '#ffffff', '#fef3c7', 'circle'], laticinio: ['#0ea5e9', '#ffffff', '#e0f2fe', 'circle'],
    grupo: ['#4f46e5', '#ffffff', '#e0e7ff', 'square'], aposta: ['#16a34a', '#ffffff', '#dcfce7', 'slant'], refri: ['#dc2626', '#ffffff', '#fee2e2', 'circle'],
    esporte: ['#111827', '#ffffff', '#e5e7eb', 'slant']
  };
  const LEGACY_KIND = { Banco: 'banco', Rede: 'varejo', Viação: 'onibus', Seguros: 'seguro', Construtora: 'construtora', Telecom: 'telecom', Cervejaria: 'cerveja',
    Farmácias: 'saude', Energia: 'energia', Supermercados: 'varejo', Aço: 'construtora', Linhas: 'aerea', Café: 'cafe', Moto: 'carro', Imobiliária: 'construtora', Têxtil: 'grupo' };
  const esc = text => String(text).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch]);
  const cache = new Map();
  function style(name, kind) {
    if (BRANDS[name]) return BRANDS[name];
    const k = kind || LEGACY_KIND[String(name).split(' ')[0]] || 'grupo';
    const [bg, fg, accent, shape] = KIND_STYLE[k] || KIND_STYLE.grupo;
    return { bg, fg, accent, shape, glyph: GLYPHS[k] ? k : 'grupo' };
  }
  // Nome em uma ou duas linhas: a palavra principal grande e o complemento menor ("DUNAS" / "AIRWAYS").
  function lines(name) {
    const words = String(name).split(' ');
    if (words.length === 1) return [name, ''];
    if (words.length === 2) return words[0].length >= words[1].length || /^(Bet|Air|Card|Max|Motors|Sports|Energy|Telecom|Airways|Saúde|Lager|Cola|Cerveja|Eletrônicos)$/.test(words[1]) ? [words[0], words[1]] : [words[1], words[0]];
    const descriptor = /^(Bet|Air|Card|Max|Motors|Sports|Energy|Telecom|Airways|Saúde|Lager|Cola|Cerveja|Eletrônicos)$/.test(words.at(-1));
    return descriptor ? [words.slice(0, -1).join(' '), words.at(-1)] : [words.at(-1), words.slice(0, -1).join(' ')];
  }
  function svg(name, kind) {
    const s = style(name, kind);
    const [main, sub] = lines(name);
    const top = s.upper ? main.toUpperCase() : main;
    // Letreiro cabe em 132 px: tamanho pela largura estimada e, se ainda passar, compressão do texto.
    const width = (s.upper ? .72 : .6) * top.length;
    const size = Math.max(16, Math.min(34, Math.floor(132 / width)));
    const fit = width * size > 132 ? ' textLength="132" lengthAdjust="spacingAndGlyphs"' : '';
    const slant = s.italic ? ' font-style="italic"' : '';
    const font = 'font-family="Segoe UI, Inter, Arial, sans-serif"';
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 96" width="240" height="96">' +
      '<rect width="240" height="96" rx="16" fill="' + s.bg + '"/>' +
      '<g transform="translate(12 12)" fill="' + s.accent + '">' + SHAPES[s.shape] + '</g>' +
      '<g transform="translate(24 24) scale(2)" fill="none" stroke="' + s.bg + '" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + GLYPHS[s.glyph] + '</g>' +
      '<text x="96" y="' + (sub ? 50 : 60) + '" ' + font + ' font-weight="900" font-size="' + size + '"' + slant + ' letter-spacing="' + (s.upper ? 1 : -.5) + '"' + fit + ' fill="' + s.fg + '">' + esc(top) + '</text>' +
      (sub ? '<text x="97" y="72" ' + font + ' font-weight="700" font-size="13" letter-spacing="3" fill="' + s.fg + '" opacity=".85">' + esc(sub.toUpperCase()) + '</text>' : '') +
      '</svg>';
  }
  // Imagem do logo como data URL (aceita pela política de conteúdo do jogo: img-src data:).
  function logo(name, kind) {
    const key = name + '|' + (kind || '');
    if (!cache.has(key)) cache.set(key, 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg(name, kind)));
    return cache.get(key);
  }
  // Ilustrações dos contratos de TV (cenas próprias do jogo, 320×160): estádio ao vivo, pay-per-view e contrato longo.
  const TV_SCENES = {
    liga: () => {
      const crowd = Array.from({ length: 26 }, (_, i) => '<circle cx="' + (8 + i * 12.2) + '" cy="' + (78 + (i % 3) * 4) + '" r="4.5" fill="' + ['#ffffff33', '#ffffff22', '#c5fb7944'][i % 3] + '"/>').join('');
      return '<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0b1f3a"/><stop offset="1" stop-color="#16406b"/></linearGradient>' +
        '<linearGradient id="beam" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient></defs>' +
        '<rect width="320" height="160" fill="url(#sky)"/>' +
        '<path d="M40 20L10 110h70zM280 20l30 90h-70z" fill="url(#beam)" opacity=".6"/>' +
        '<g fill="#dfe8f2"><rect x="36" y="8" width="10" height="70"/><rect x="26" y="4" width="30" height="12" rx="2"/><rect x="274" y="8" width="10" height="70"/><rect x="264" y="4" width="30" height="12" rx="2"/></g>' +
        '<g fill="#fff9">' + [30, 38, 46, 268, 276, 284].map(x => '<circle cx="' + (x - 1) + '" cy="10" r="2.6"/>').join('') + '</g>' +
        '<path d="M0 70q160-26 320 0v30H0z" fill="#0d2238"/>' + crowd +
        '<path d="M0 104q160-14 320 0v56H0z" fill="#1f8a4c"/><path d="M0 120q160-12 320 0" stroke="#ffffff66" stroke-width="2" fill="none"/>' +
        '<path d="M60 160L110 110h100l50 50" stroke="#ffffff55" stroke-width="2" fill="none"/><ellipse cx="160" cy="134" rx="30" ry="8" stroke="#ffffff66" stroke-width="2" fill="none"/>' +
        '<circle cx="176" cy="140" r="4" fill="#fff"/>' +
        '<g transform="translate(222 108)"><rect x="0" y="6" width="44" height="24" rx="4" fill="#20262e"/><rect x="44" y="12" width="12" height="12" rx="2" fill="#20262e"/><circle cx="14" cy="18" r="8" fill="#3b4652"/><circle cx="14" cy="18" r="4" fill="#6cb6ff"/>' +
        '<path d="M10 30l-6 22M34 30l6 22M22 30v22" stroke="#20262e" stroke-width="3"/></g>' +
        '<g transform="translate(14 22)"><rect width="74" height="22" rx="11" fill="#e5383b"/><circle cx="14" cy="11" r="4" fill="#fff"/><text x="24" y="15.5" font-family="Segoe UI, Arial" font-weight="900" font-size="11" fill="#fff" letter-spacing="1">AO VIVO</text></g>';
    },
    ppv: () => '<defs><linearGradient id="bgp" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2a0f4f"/><stop offset="1" stop-color="#5b1f8a"/></linearGradient>' +
        '<linearGradient id="scr" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1f8a4c"/><stop offset="1" stop-color="#166b3b"/></linearGradient></defs>' +
        '<rect width="320" height="160" fill="url(#bgp)"/>' +
        '<g opacity=".25" fill="#fff">' + Array.from({ length: 18 }, (_, i) => '<circle cx="' + ((i * 53) % 320) + '" cy="' + ((i * 37) % 160) + '" r="' + (1 + i % 3) + '"/>').join('') + '</g>' +
        '<rect x="70" y="22" width="180" height="104" rx="10" fill="#111"/><rect x="78" y="30" width="164" height="88" rx="4" fill="url(#scr)"/>' +
        '<path d="M160 30v88M78 74h164" stroke="#ffffff55" stroke-width="1.5"/><circle cx="160" cy="74" r="16" stroke="#ffffff55" stroke-width="1.5" fill="none"/>' +
        '<g fill="#fff"><circle cx="120" cy="60" r="4"/><circle cx="196" cy="88" r="4"/></g><g fill="#ffd166"><circle cx="138" cy="92" r="4"/><circle cx="182" cy="52" r="4"/></g>' +
        '<rect x="140" y="126" width="40" height="8" fill="#111"/><rect x="118" y="134" width="84" height="6" rx="3" fill="#111"/>' +
        '<g transform="translate(206 12)"><rect width="56" height="26" rx="13" fill="#ffd166"/><text x="28" y="18" text-anchor="middle" font-family="Segoe UI, Arial" font-weight="900" font-size="13" fill="#3a2600">PPV</text></g>' +
        '<g transform="translate(24 60)"><circle r="18" cx="18" cy="18" fill="#ffd166"/><circle r="13" cx="18" cy="18" fill="none" stroke="#c79100" stroke-width="2"/><text x="18" y="24" text-anchor="middle" font-family="Segoe UI, Arial" font-weight="900" font-size="16" fill="#8a5a00">$</text></g>' +
        '<g transform="translate(266 56)">' + [14, 26, 38, 50].map((h, i) => '<rect x="' + (i * 10) + '" y="' + (56 - h) + '" width="7" height="' + h + '" rx="2" fill="#c5fb79" opacity="' + (.5 + i * .15) + '"/>').join('') + '</g>',
    longo: () => '<defs><linearGradient id="bgl" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3a2a06"/><stop offset="1" stop-color="#8a6512"/></linearGradient></defs>' +
        '<rect width="320" height="160" fill="url(#bgl)"/>' +
        '<g opacity=".18" stroke="#fff" stroke-width="1">' + Array.from({ length: 9 }, (_, i) => '<path d="M' + (i * 40 - 40) + ' 160L' + (i * 40 + 60) + ' 0"/>').join('') + '</g>' +
        '<g transform="rotate(-6 120 80)"><rect x="52" y="20" width="124" height="128" rx="6" fill="#fdf8ec"/><rect x="52" y="20" width="124" height="22" rx="6" fill="#e9c46a"/>' +
        '<text x="114" y="36" text-anchor="middle" font-family="Segoe UI, Arial" font-weight="900" font-size="11" fill="#5a3d00" letter-spacing="1.5">CONTRATO</text>' +
        [56, 68, 80, 92, 104].map(y => '<rect x="64" y="' + y + '" width="' + (y === 104 ? 60 : 100) + '" height="5" rx="2.5" fill="#d9cdb0"/>').join('') +
        '<path d="M66 130c10-10 18 6 26-4s14 8 24-2" stroke="#1d4ed8" stroke-width="2.4" fill="none" stroke-linecap="round"/><path d="M64 136h70" stroke="#b9a983" stroke-width="1.5"/></g>' +
        '<g transform="translate(186 30)"><rect width="110" height="100" rx="10" fill="#fff"/><rect width="110" height="26" rx="10" fill="#e5383b"/><rect y="16" width="110" height="10" fill="#e5383b"/>' +
        '<circle cx="28" cy="6" r="3" fill="#fff"/><circle cx="82" cy="6" r="3" fill="#fff"/>' +
        '<text x="55" y="68" text-anchor="middle" font-family="Segoe UI, Arial" font-weight="900" font-size="38" fill="#222">3</text>' +
        '<text x="55" y="88" text-anchor="middle" font-family="Segoe UI, Arial" font-weight="800" font-size="11" fill="#555" letter-spacing="1.5">TEMPORADAS</text></g>' +
        '<g transform="translate(22 104)"><circle r="20" cx="20" cy="20" fill="#e9c46a"/><path d="M12 30l-4 16 12-6 12 6-4-16" fill="#c0392b"/><circle r="14" cx="20" cy="20" fill="#f4d58d" stroke="#b8860b" stroke-width="2"/>' +
        '<text x="20" y="25" text-anchor="middle" font-family="Segoe UI, Arial" font-weight="900" font-size="12" fill="#7a5200">+10%</text></g>'
  };
  function tv(id) {
    const key = 'tv|' + id;
    if (!cache.has(key) && TV_SCENES[id]) cache.set(key, 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 160" width="320" height="160">' + TV_SCENES[id]() + '</svg>'));
    return cache.get(key) || '';
  }
  return { logo, svg, tv, brands: Object.keys(BRANDS) };
})();
