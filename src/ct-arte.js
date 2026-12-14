/* BRASFC V2 · Arte do Centro de Treinamento, desenhada em SVG pelo próprio jogo (nada de fotos).
 * - portrait(member): retrato ilustrado de um profissional da comissão. Os traços (pele, cabelo, cor do cabelo, barba ou
 *   acessório, óculos, sobrancelha e olhos) saem do número de série do profissional por uma bijeção: dois profissionais
 *   do mesmo sexo nunca têm o mesmo rosto até a série passar de 119 070. A roupa segue o cargo (médico, físico, auxiliar)
 *   e a idade deixa o cabelo grisalho e marca rugas.
 * - scene(name): cenários do CT (visão geral, campo, academia, clínica, sala da comissão) e um para cada treino.
 * Os ids de gradiente são únicos por chamada, então a mesma arte pode aparecer várias vezes na página. As animações são
 * CSS (ct.css) e param com "reduzir movimento". */
window.BrasfcCTArt = (() => {
  'use strict';
  let uid = 0;
  const LIME = '#c5fb79';
  const hash = value => { let h = 2166136261; for (const ch of String(value)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return h >>> 0; };
  const shade = (hex, amount) => {
    const n = parseInt(hex.slice(1), 16), f = c => Math.max(0, Math.min(255, Math.round(c * (1 + amount))));
    return '#' + [f(n >> 16), f(n >> 8 & 255), f(n & 255)].map(c => c.toString(16).padStart(2, '0')).join('');
  };
  const mix = (a, b, t) => {
    const x = parseInt(a.slice(1), 16), y = parseInt(b.slice(1), 16), c = s => Math.round((x >> s & 255) * (1 - t) + (y >> s & 255) * t);
    return '#' + [c(16), c(8), c(0)].map(v => v.toString(16).padStart(2, '0')).join('');
  };
  const svg = (box, body, cls = '', aspect = 'xMidYMid slice') => '<svg class="' + cls + '" viewBox="' + box + '" preserveAspectRatio="' + aspect + '" xmlns="http://www.w3.org/2000/svg" focusable="false" aria-hidden="true">' + body + '</svg>';

  /* ---------- retratos ---------- */
  const SKIN = ['#f6d3b9', '#ecbd97', '#d9a074', '#c08457', '#9b6541', '#76482b', '#55331f'];
  const HAIR = ['#17110e', '#3a2417', '#5e3a1f', '#8a5a2b', '#c49a55', '#e0c27e', '#8a3a1e'];
  const EYES = ['#3b2414', '#5a3a1c', '#3f6b4a', '#3d6187'];
  // Tamanho de cada traço: pele, cabelo, cor do cabelo, barba ou acessório, óculos, sobrancelha, olhos.
  const SIZES = [7, 9, 7, 5, 6, 3, 3], SPACE = SIZES.reduce((a, b) => a * b, 1);
  function traits(member) {
    const serial = /^ct-(\d+)$/.exec(member.id || '')?.[1];
    // Bijeção: 7919 é primo e não divide SPACE, então séries diferentes dão combinações diferentes.
    let n = serial !== undefined ? (Number(serial) * 7919 + 4099) % SPACE : hash(member.id || member.name) % SPACE;
    return SIZES.map(size => { const value = n % size; n = Math.floor(n / size); return value; });
  }
  const CAP = 'M86,84 C84,52 102,40 120,40 C140,40 156,52 154,84 C148,64 136,56 120,56 C104,56 92,64 86,84Z';
  const MALE_HAIR = [
    { front: c => '<path d="M87,80 C87,54 104,46 120,46 C136,46 153,54 153,80 C148,64 136,58 120,58 C104,58 92,64 87,80Z" fill="' + c + '" opacity=".82"/>' },
    { front: c => '<path d="M85,88 C80,50 106,36 126,39 C148,42 160,60 155,90 C151,72 145,62 135,58 C120,66 100,64 92,68 C88,74 86,80 85,88Z" fill="' + c + '"/>' },
    { front: c => '<path d="' + CAP + '" fill="' + c + '"/>' + [[92, 66], [96, 54], [106, 46], [119, 42], [132, 44], [143, 50], [150, 62]].map(([x, y]) => '<circle cx="' + x + '" cy="' + y + '" r="9" fill="' + c + '"/>').join('') },
    { back: c => '<circle cx="120" cy="66" r="47" fill="' + c + '"/>', front: c => '<path d="' + CAP + '" fill="' + c + '"/>' },
    { front: c => '<path d="M85.5,74 C84,86 85,98 90,106 L93,103 C90,95 89.5,85 90.5,74Z M154.5,74 C156,86 155,98 150,106 L147,103 C150,95 150.5,85 149.5,74Z" fill="' + c + '" opacity=".9"/><ellipse cx="108" cy="54" rx="9" ry="4" fill="#fff" opacity=".12" transform="rotate(-20 108 54)"/>' },
    { front: c => '<path d="M86,88 C86,70 92,62 100,60 C106,58 108,62 104,66 C96,70 92,78 91,92Z M154,88 C154,70 148,62 140,60 C134,58 132,62 136,66 C144,70 148,78 149,92Z" fill="' + c + '"/><path d="M104,50 C114,46 126,46 136,50" stroke="' + c + '" stroke-width="3" fill="none" opacity=".5"/>' },
    { front: c => '<path d="' + CAP + '" fill="' + c + '"/><path d="M98,52 C110,46 128,46 142,54 M96,60 C110,54 130,54 146,62" stroke="#fff" stroke-opacity=".18" stroke-width="2" fill="none"/>' },
    { front: c => '<path d="M87,82 C87,58 102,48 120,48 C138,48 153,58 153,82 C148,66 136,60 120,60 C104,60 92,66 87,82Z" fill="' + c + '" opacity=".7"/><path d="M98,58 C100,36 132,28 148,44 C140,46 136,50 134,58 C122,52 108,52 98,58Z" fill="' + c + '"/>' },
    { back: c => '<circle cx="120" cy="36" r="12" fill="' + c + '"/>', front: c => '<path d="' + CAP + '" fill="' + c + '"/>' }
  ];
  const FEMALE_HAIR = [
    { back: c => '<path d="M84,80 C78,120 80,162 90,178 L150,178 C160,162 162,120 156,80 C150,50 134,40 120,40 C106,40 90,50 84,80Z" fill="' + c + '"/>', front: c => '<path d="M86,86 C82,50 104,38 124,40 C146,42 158,58 154,88 C150,72 142,62 130,58 C118,68 100,72 88,88Z" fill="' + c + '"/>' },
    { back: c => '<path d="M80,84 C78,110 82,128 94,134 L146,134 C158,128 162,110 160,84 C154,50 136,40 120,40 C104,40 86,50 80,84Z" fill="' + c + '"/>', front: c => '<path d="M86,84 C84,50 104,40 120,40 C136,40 156,50 154,84 L150,72 C140,64 130,70 120,64 C110,70 98,64 90,72Z" fill="' + c + '"/>' },
    { back: c => '<circle cx="120" cy="36" r="15" fill="' + c + '"/>', front: c => '<path d="' + CAP + '" fill="' + c + '"/><path d="M100,50 C112,44 130,44 142,52" stroke="#fff" stroke-opacity=".15" stroke-width="2" fill="none"/>' },
    { back: c => '<path d="M146,52 C172,56 182,86 176,118 C172,138 164,150 158,156 C162,138 162,118 158,100 C154,84 150,72 140,64Z" fill="' + c + '"/><circle cx="150" cy="58" r="6" fill="' + LIME + '" opacity=".9"/>', front: c => '<path d="' + CAP + '" fill="' + c + '"/>' },
    { back: c => [[86, 88, 17], [83, 116, 17], [90, 146, 16], [154, 88, 17], [157, 116, 17], [150, 146, 16], [120, 46, 24], [98, 54, 18], [142, 54, 18], [104, 160, 14], [136, 160, 14]].map(([x, y, r]) => '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + c + '"/>').join(''),
      front: c => '<path d="' + CAP + '" fill="' + c + '"/>' + [[94, 62], [106, 50], [120, 46], [134, 50], [146, 62]].map(([x, y]) => '<circle cx="' + x + '" cy="' + y + '" r="8" fill="' + c + '"/>').join('') },
    { back: c => '<path d="M92,96 L94,182 M148,96 L146,182" stroke="' + c + '" stroke-width="11" stroke-linecap="round" fill="none"/><path d="M92,110 L94,182 M148,110 L146,182" stroke="#000" stroke-opacity=".25" stroke-width="11" stroke-dasharray="2 7" fill="none"/>', front: c => '<path d="' + CAP + '" fill="' + c + '"/><path d="M120,42 L120,56" stroke="#000" stroke-opacity=".25" stroke-width="1.6"/>' },
    { front: c => '<path d="M85,90 C80,52 104,38 124,40 C148,42 160,58 155,84 C150,70 140,62 128,60 C116,72 98,72 90,90Z" fill="' + c + '"/>' },
    { back: c => '<circle cx="120" cy="74" r="55" fill="' + c + '"/>', front: c => '<path d="' + CAP + '" fill="' + c + '"/>' },
    { back: c => '<path d="M84,78 C76,104 84,118 78,138 C74,156 86,172 96,176 L144,176 C154,172 166,156 162,138 C156,118 164,104 156,78 C150,50 134,40 120,40 C106,40 90,50 84,78Z" fill="' + c + '"/>', front: c => '<path d="M86,84 C84,50 104,38 120,40 C136,40 156,50 154,84 C146,64 134,58 120,60 C106,58 94,64 86,84Z" fill="' + c + '"/>' }
  ];
  const OUTFIT = {
    medico: { bg: ['#0f3d43', '#061a20'], body: '#eef3f4', details: () =>
      '<path d="M100,148 L120,178 L140,148Z" fill="#2aa198"/><path d="M96,149 L120,184 L104,200 L86,200 C88,180 90,162 96,149Z M144,149 L120,184 L136,200 L154,200 C152,180 150,162 144,149Z" fill="#d5dfe2"/>' +
      '<path d="M101,150 C90,168 94,186 110,190 M139,150 C150,168 146,186 130,190" stroke="#2c3b44" stroke-width="3" fill="none" stroke-linecap="round"/><circle cx="120" cy="192" r="7" fill="#a9bcc4" stroke="#2c3b44" stroke-width="2.4"/>' +
      '<path d="M152,170 L172,170 L171,186 L153,186Z" fill="#dfe7ea"/><rect x="156" y="164" width="3" height="9" rx="1.5" fill="#2aa198"/><rect x="162" y="165" width="3" height="8" rx="1.5" fill="#1f2b33"/>' },
    fisico: { bg: ['#22401a', '#0a150b'], body: '#b9ef6a', details: () =>
      '<path d="M44,186 C56,166 76,156 96,150 L100,160 C82,166 62,176 50,200Z M196,186 C184,166 164,156 144,150 L140,160 C158,166 178,176 190,200Z" fill="#0f2a16"/>' +
      '<path d="M101,146 C108,156 132,156 139,146 L137,140 C128,148 112,148 103,140Z" fill="#0f2a16"/><path d="M120,154 L120,200" stroke="#0f2a16" stroke-width="2.2"/>' +
      '<path d="M112,152 C122,160 132,164 142,166 M130,152 C136,158 140,162 142,166" stroke="#0f2a16" stroke-width="1.8" fill="none"/><rect x="140" y="164" width="5" height="4" rx="1" fill="#2a2a2a"/><circle cx="142.5" cy="176" r="8.5" fill="#f2f4f5" stroke="#2a2a2a" stroke-width="2.4"/><path d="M142.5,176 L142.5,170.5 M142.5,176 L146.5,178" stroke="#2a2a2a" stroke-width="1.6" stroke-linecap="round"/>' },
    auxiliar: { bg: ['#12382a', '#07140f'], body: '#0f3d2a', details: () =>
      '<path d="M100,146 L114,166 L120,152Z M140,146 L126,166 L120,152Z" fill="' + LIME + '"/><rect x="116" y="152" width="8" height="24" fill="#0a2b1d"/><circle cx="120" cy="160" r="1.4" fill="#d9f5b0"/><circle cx="120" cy="168" r="1.4" fill="#d9f5b0"/>' +
      '<path d="M146,166 L162,166 L162,176 C162,182 154,186 154,186 C154,186 146,182 146,176Z" fill="' + LIME + '"/><text x="154" y="179" text-anchor="middle" font-size="9" font-weight="800" fill="#0f3d2a" font-family="system-ui, sans-serif">B</text>' +
      '<path d="M40,190 C52,170 72,158 96,150 M200,190 C188,170 168,158 144,150" stroke="' + LIME + '" stroke-width="2" fill="none" opacity=".55"/>' }
  };
  function portrait(member) {
    const id = 'cp' + (++uid), [skinI, hairI, colorI, extraI, glassesI, browI, eyeI] = traits(member), female = member.sex === 'f';
    const outfit = OUTFIT[member.role] || OUTFIT.auxiliar, skin = SKIN[skinI], dark = shade(skin, -.22), age = member.age || 40;
    const base = HAIR[colorI], hair = age >= 58 ? mix(base, '#d6d6d6', .82) : age >= 50 ? mix(base, '#bdbdbd', .45) : base;
    const style = (female ? FEMALE_HAIR : MALE_HAIR)[hairI], browColor = shade(hair, colorI >= 4 && age < 50 ? -.35 : -.05);
    const look = hash(member.id || member.name), eyeColor = EYES[look % EYES.length];
    let body = '<defs><linearGradient id="' + id + 'b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + outfit.bg[0] + '"/><stop offset="1" stop-color="' + outfit.bg[1] + '"/></linearGradient>' +
      '<radialGradient id="' + id + 'l" cx=".5" cy=".38" r=".55"><stop offset="0" stop-color="#fff" stop-opacity=".16"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient></defs>' +
      '<rect width="240" height="200" fill="url(#' + id + 'b)"/><rect width="240" height="200" fill="url(#' + id + 'l)"/>' +
      '<path d="M-10,150 L250,40 L250,62 L-10,172Z" fill="' + LIME + '" opacity=".06"/><path d="M-10,182 L250,72 L250,80 L-10,190Z" fill="' + LIME + '" opacity=".05"/>';
    body += '<path d="M26,202 C32,168 64,151 96,147 L144,147 C176,151 208,168 214,202Z" fill="' + outfit.body + '"/>';
    if (style.back) body += style.back(hair);
    body += '<path d="M105,116 L105,150 C112,158 128,158 135,150 L135,116Z" fill="' + dark + '"/><path d="M105,122 C112,132 128,132 135,122 L135,116 L105,116Z" fill="#000" opacity=".14"/>' + outfit.details();
    body += '<ellipse cx="86" cy="92" rx="6.5" ry="9.5" fill="' + skin + '"/><ellipse cx="154" cy="92" rx="6.5" ry="9.5" fill="' + skin + '"/><ellipse cx="86" cy="92" rx="3" ry="5" fill="' + dark + '" opacity=".5"/><ellipse cx="154" cy="92" rx="3" ry="5" fill="' + dark + '" opacity=".5"/>';
    body += '<path d="M86,80 C86,50 102,44 120,44 C138,44 154,50 154,80 C154,106 146,126 120,130 C94,126 86,106 86,80Z" fill="' + skin + '"/>';
    body += '<path d="M88,96 C92,116 104,128 120,130 C104,124 94,112 88,96Z" fill="' + dark + '" opacity=".22"/><ellipse cx="108" cy="66" rx="14" ry="8" fill="#fff" opacity=".07"/>';
    // olhos
    const eye = x => eyeI === 0 ? '<circle cx="' + x + '" cy="89" r="3.8" fill="#1c1410"/><circle cx="' + (x + 1.2) + '" cy="87.8" r="1.2" fill="#fff"/>' :
      eyeI === 1 ? '<ellipse cx="' + x + '" cy="89" rx="6" ry="3.8" fill="#fbfbf8"/><circle cx="' + x + '" cy="89" r="3.1" fill="' + eyeColor + '"/><circle cx="' + x + '" cy="89" r="1.3" fill="#111"/><circle cx="' + (x + .9) + '" cy="88.2" r=".8" fill="#fff"/>' :
        '<circle cx="' + x + '" cy="90" r="3.2" fill="#1c1410"/><path d="M' + (x - 5) + ',87 Q' + x + ',83.5 ' + (x + 5) + ',87" stroke="' + dark + '" stroke-width="1.6" fill="none" stroke-linecap="round"/>';
    body += eye(106) + eye(134);
    const brow = (x, dir) => browI === 2 ? '<path d="M' + (x - 7) + ',' + 77 + ' Q' + x + ',' + 71 + ' ' + (x + 7) + ',' + 76 + '" stroke="' + browColor + '" stroke-width="' + (female ? 2.2 : 3) + '" fill="none" stroke-linecap="round"/>' :
      '<path d="M' + (x - 7 * dir) + ',' + 77 + ' L' + (x + 7 * dir) + ',' + 75 + '" stroke="' + browColor + '" stroke-width="' + (browI ? (female ? 2.8 : 4.2) : (female ? 1.8 : 2.4)) + '" stroke-linecap="round"/>';
    body += brow(106, 1) + brow(134, -1);
    body += '<path d="M120,92 C118,100 115,104 119,107 C121,108 124,107 125,105" stroke="' + dark + '" stroke-width="2" fill="none" stroke-linecap="round"/>';
    body += '<circle cx="100" cy="104" r="6" fill="#e0526a" opacity=".1"/><circle cx="140" cy="104" r="6" fill="#e0526a" opacity=".1"/>';
    if (age >= 45) body += '<path d="M110,103 C107,108 108,112 110,115 M130,103 C133,108 132,112 130,115" stroke="' + dark + '" stroke-width="1.2" fill="none" opacity=".45"/>';
    if (age >= 52) body += '<path d="M96,88 L92,86 M96,91 L92,92 M144,88 L148,86 M144,91 L148,92 M108,64 C116,62 124,62 132,64 M110,69 C116,67 124,67 130,69" stroke="' + dark + '" stroke-width="1.1" fill="none" opacity=".45" stroke-linecap="round"/>';
    // barba (homens) ou acessório (mulheres)
    if (!female && extraI === 1) body += '<path d="M88,96 C90,118 104,130 120,130 C136,130 150,118 152,96 C146,112 136,121 120,121 C104,121 94,112 88,96Z" fill="' + hair + '" opacity=".34"/>';
    if (!female && extraI === 2) body += '<path d="M86,90 C86,122 102,140 120,140 C138,140 154,122 154,90 C150,106 142,112 132,110 C126,108 114,108 108,110 C98,112 90,106 86,90Z" fill="' + hair + '"/>';
    if (!female && extraI === 3) body += '<path d="M110,118 C111,132 129,132 130,118 C126,122 114,122 110,118Z" fill="' + hair + '"/>';
    if (!female && extraI >= 2) body += '<path d="M106,111 C112,104 128,104 134,111 C128,108 112,108 106,111Z" fill="' + hair + '" stroke="' + hair + '" stroke-width="2.4"/>';
    if (!female && extraI === 4) body += '<path d="M105,112 C111,103 129,103 135,112 C128,109 112,109 105,112Z" fill="' + hair + '" stroke="' + hair + '" stroke-width="3"/><path d="M88,96 C92,116 104,128 120,129 C136,128 148,116 152,96" fill="none" stroke="' + hair + '" stroke-width="4" opacity=".3"/>';
    const mouthKind = look >> 3 & 3, lip = female && extraI === 3 ? '#b23a4c' : '#7a3a33';
    body += mouthKind === 0 ? '<path d="M110,115 L130,115" stroke="' + lip + '" stroke-width="2.4" stroke-linecap="round"/>' :
      mouthKind === 1 ? '<path d="M108,113 Q120,124 132,113 Q120,118 108,113Z" fill="#fff" stroke="' + lip + '" stroke-width="2" stroke-linejoin="round"/>' :
        '<path d="M109,114 Q120,121 131,114" stroke="' + lip + '" stroke-width="' + (female && extraI === 3 ? 3.2 : 2.4) + '" fill="none" stroke-linecap="round"/>';
    if (female && extraI === 1) body += '<circle cx="86" cy="101" r="2.6" fill="#f3c74f"/><circle cx="154" cy="101" r="2.6" fill="#f3c74f"/>';
    if (female && extraI === 2) body += '<circle cx="86" cy="106" r="5" fill="none" stroke="#f3c74f" stroke-width="1.8"/><circle cx="154" cy="106" r="5" fill="none" stroke="#f3c74f" stroke-width="1.8"/>';
    if (female && extraI === 4) body += [[100, 98], [104, 101], [98, 103], [140, 98], [136, 101], [142, 103]].map(([x, y]) => '<circle cx="' + x + '" cy="' + y + '" r=".9" fill="' + dark + '"/>').join('');
    body += style.front(hair);
    if (glassesI === 4) body += '<g fill="#fff" fill-opacity=".08" stroke="#15191c" stroke-width="2.3"><circle cx="106" cy="89" r="9"/><circle cx="134" cy="89" r="9"/><path d="M115,88 Q120,85 125,88 M97,87 L87,85 M143,87 L153,85" fill="none"/></g>';
    if (glassesI === 5) body += '<g fill="#fff" fill-opacity=".08" stroke="#15191c" stroke-width="2.3"><rect x="95" y="82" width="21" height="14" rx="3"/><rect x="124" y="82" width="21" height="14" rx="3"/><path d="M116,88 L124,88 M95,86 L87,85 M145,86 L153,85" fill="none"/></g>';
    return svg('0 0 240 200', body, 'cta-face');
  }

  /* ---------- cenários ---------- */
  const W = 320, H = 180;
  const P = { // poses em coordenadas do boneco (pés no 0, cabeça em −36)
    stand: { h: [0, -36], n: [0, -30], p: [0, -15], a: [[-6, -23, -7, -16], [6, -23, 7, -16]], l: [[-3, -7, -4, 0], [3, -7, 4, 0]] },
    run: { h: [3, -36], n: [2, -30], p: [0, -15], a: [[-5, -25, -10, -20], [7, -22, 11, -27]], l: [[6, -9, 10, -2], [-4, -7, -10, -5]] },
    kick: { h: [-3, -36], n: [-2, -30], p: [0, -15], a: [[-9, -26, -15, -23], [6, -27, 11, -31]], l: [[-1, -7, -2, 0], [7, -12, 14, -16]] },
    dive: { h: [-23, -17], n: [-17, -16], p: [0, -12], a: [[-24, -21, -31, -25], [-23, -18, -31, -20]], l: [[8, -11, 16, -9], [7, -14, 15, -18]] },
    sit: { h: [0, -27], n: [0, -21], p: [0, -8], a: [[5, -15, 9, -10], [6, -16, 10, -11]], l: [[8, -8, 14, 0], [8, -9, 15, -1]] },
    up: { h: [0, -36], n: [0, -30], p: [0, -15], a: [[-7, -36, -8, -44], [7, -36, 8, -44]], l: [[-3, -7, -4, 0], [3, -7, 4, 0]] },
    lift: { h: [0, -36], n: [0, -30], p: [0, -15], a: [[-9, -32, -11, -41], [9, -32, 11, -41]], l: [[-5, -7, -6, 0], [5, -7, 6, 0]] },
    lie: { h: [-27, -7], n: [-21, -6], p: [0, -6], a: [[-12, -3, -3, -2], [-12, -8, -4, -10]], l: [[10, -5, 21, -5], [10, -7, 21, -8]] },
    point: { h: [0, -36], n: [0, -30], p: [0, -15], a: [[-6, -23, -7, -16], [9, -30, 17, -33]], l: [[-3, -7, -4, 0], [3, -7, 4, 0]] }
  };
  function fig(x, y, s, pose, color = LIME, flip = false, cls = '') {
    const q = P[pose], seg = (a, b, c, d) => 'M' + a + ',' + b + ' L' + c + ',' + d;
    const limbs = [...q.a.map(([ex, ey, hx, hy]) => seg(q.n[0], q.n[1], ex, ey) + ' L' + hx + ',' + hy), ...q.l.map(([kx, ky, fx, fy]) => seg(q.p[0], q.p[1], kx, ky) + ' L' + fx + ',' + fy)];
    // A animação (CSS) fica num grupo de fora: um transform de CSS substituiria o atributo de posição.
    return '<g class="' + cls + '"><g transform="translate(' + x + ' ' + y + ') scale(' + (flip ? -s : s) + ' ' + s + ')"><path d="' + seg(q.n[0], q.n[1], q.p[0], q.p[1]) + ' ' + limbs.join(' ') + '" stroke="' + color + '" stroke-width="5.4" stroke-linecap="round" stroke-linejoin="round" fill="none"/>' +
      '<circle cx="' + q.h[0] + '" cy="' + q.h[1] + '" r="4.8" fill="' + color + '"/></g></g>';
  }
  const ball = (x, y, r = 3.2, cls = '', style = '') => '<g class="' + cls + '" style="' + style + '"><circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="#fff"/><path d="M' + (x - r * .5) + ',' + (y - r * .3) + ' l' + r * .5 + ',' + (-r * .35) + ' l' + r * .5 + ',' + r * .35 + ' l' + (-r * .2) + ',' + r * .55 + ' h' + (-r * .6) + 'Z" fill="#1b1b1b"/></g>';
  const pitchX = y => [70 - (y - 98) * 70 / 82, 250 + (y - 98) * 70 / 82];
  function sky(id, top = '#06101a', bottom = '#13304a') {
    return '<defs><linearGradient id="' + id + 's" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + top + '"/><stop offset="1" stop-color="' + bottom + '"/></linearGradient>' +
      '<radialGradient id="' + id + 'g"><stop offset="0" stop-color="#fffbe0" stop-opacity=".95"/><stop offset=".35" stop-color="#fffbe0" stop-opacity=".35"/><stop offset="1" stop-color="#fffbe0" stop-opacity="0"/></radialGradient>' +
      '<linearGradient id="' + id + 'w" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#14283a"/><stop offset="1" stop-color="#0c1824"/></linearGradient></defs>' +
      '<rect width="' + W + '" height="' + H + '" fill="url(#' + id + 's)"/>' + [[24, 14], [60, 30], [118, 10], [178, 22], [232, 12], [286, 28], [150, 34], [304, 8]].map(([x, y]) => '<circle cx="' + x + '" cy="' + y + '" r=".8" fill="#fff" opacity=".5"/>').join('');
  }
  function stands(id) {
    let crowd = '';
    for (let i = 0; i < 70; i++) { const x = 6 + (i * 37 % 308), y = 72 + (i * 13 % 22); crowd += '<rect x="' + x + '" y="' + y + '" width="1.6" height="1.6" fill="' + (i % 9 === 0 ? LIME : '#9fb6c8') + '" opacity="' + (.25 + (i % 4) * .1) + '"/>'; }
    return '<path d="M0,98 L0,70 C40,62 80,60 120,62 L200,62 C240,60 280,62 320,70 L320,98Z" fill="#0a1824"/><path d="M0,70 C40,62 80,60 120,62 L200,62 C240,60 280,62 320,70" stroke="' + LIME + '" stroke-opacity=".35" stroke-width="1.2" fill="none"/>' + crowd;
  }
  const trees = () => '<path d="M0,98 L0,80 C14,70 22,78 32,72 C44,64 52,76 66,70 C80,64 90,74 104,72 C118,68 128,62 144,70 C158,76 170,66 186,70 C200,74 210,64 226,70 C240,76 252,66 268,72 C284,78 296,68 320,76 L320,98Z" fill="#0a1a14"/>';
  function tower(id, x, y = 30) {
    return '<path d="M' + x + ',' + (y + 4) + ' L' + x + ',98" stroke="#1e3344" stroke-width="2"/><rect x="' + (x - 9) + '" y="' + (y - 4) + '" width="18" height="8" rx="1.5" fill="#dfe8ef"/>' +
      '<circle class="cta-glow" cx="' + x + '" cy="' + y + '" r="26" fill="url(#' + id + 'g)"/><path d="M' + (x - 8) + ',' + (y + 4) + ' L' + (x - 40) + ',140 L' + (x + 40) + ',140 L' + (x + 8) + ',' + (y + 4) + 'Z" fill="#fffbe0" opacity=".035"/>';
  }
  function pitch(lines = true) {
    let out = '', ys = [98, 104, 112, 122, 135, 152, 180];
    for (let i = 0; i < ys.length - 1; i++) { const [a, b] = pitchX(ys[i]), [c, d] = pitchX(ys[i + 1]); out += '<path d="M' + a + ',' + ys[i] + ' L' + b + ',' + ys[i] + ' L' + d + ',' + ys[i + 1] + ' L' + c + ',' + ys[i + 1] + 'Z" fill="' + (i % 2 ? '#1f7440' : '#1a6638') + '"/>'; }
    if (lines) out += '<g stroke="#e9fff0" stroke-opacity=".55" stroke-width="1" fill="none"><path d="M70,98 L250,98 M70,98 L0,180 M250,98 L320,180"/><path d="M33,141 L287,141"/><ellipse cx="160" cy="141" rx="34" ry="11"/></g>';
    return out;
  }
  function room(id, accent = LIME) {
    return '<defs><linearGradient id="' + id + 'w" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#132a3b"/><stop offset="1" stop-color="#0b1824"/></linearGradient>' +
      '<radialGradient id="' + id + 'g"><stop offset="0" stop-color="#fffbe0" stop-opacity=".9"/><stop offset="1" stop-color="#fffbe0" stop-opacity="0"/></radialGradient>' +
      '<linearGradient id="' + id + 'f" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0d1a24"/><stop offset="1" stop-color="#060e15"/></linearGradient></defs>' +
      '<rect width="' + W + '" height="' + H + '" fill="url(#' + id + 'w)"/><rect y="126" width="' + W + '" height="54" fill="url(#' + id + 'f)"/>' +
      '<g stroke="#ffffff" stroke-opacity=".05">' + [-80, -20, 40, 100, 160, 220, 280, 340, 400].map(x => '<path d="M160,126 L' + x + ',180"/>').join('') + '</g>' +
      '<rect y="40" width="' + W + '" height="5" fill="' + accent + '" opacity=".55"/><text x="12" y="34" font-size="9" font-weight="800" letter-spacing="2" fill="' + accent + '" opacity=".7" font-family="system-ui, sans-serif">BRASFC</text>';
  }
  function window_(id, x, y, w, h, moon = false) {
    return '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="3" fill="#081422" stroke="#2b4558" stroke-width="2"/>' +
      '<rect x="' + (x + 2) + '" y="' + (y + h * .62) + '" width="' + (w - 4) + '" height="' + (h * .38 - 2) + '" fill="#1a6638"/>' +
      (moon ? '<circle cx="' + (x + w * .7) + '" cy="' + (y + h * .3) + '" r="6" fill="#f3f0d8"/><circle cx="' + (x + w * .7 + 3) + '" cy="' + (y + h * .3 - 2) + '" r="5.4" fill="#081422"/>' :
        '<circle class="cta-glow" cx="' + (x + w * .25) + '" cy="' + (y + h * .25) + '" r="12" fill="url(#' + id + 'g)"/><circle class="cta-glow" cx="' + (x + w * .78) + '" cy="' + (y + h * .25) + '" r="12" fill="url(#' + id + 'g)"/>') +
      '<path d="M' + (x + w / 2) + ',' + y + ' L' + (x + w / 2) + ',' + (y + h) + '" stroke="#2b4558" stroke-width="2"/>';
  }
  const cone = (x, y, s = 1) => '<path d="M' + (x - 3 * s) + ',' + y + ' L' + x + ',' + (y - 7 * s) + ' L' + (x + 3 * s) + ',' + y + 'Z" fill="#ff9f43"/><rect x="' + (x - 4 * s) + '" y="' + y + '" width="' + 8 * s + '" height="' + 1.4 * s + '" fill="#ff9f43"/>';
  function goal(x, y, w, h) {
    let net = '';
    for (let i = 1; i < 8; i++) net += '<path d="M' + (x + w * i / 8) + ',' + y + ' L' + (x + w * i / 8) + ',' + (y + h) + '"/>';
    for (let i = 1; i < 4; i++) net += '<path d="M' + x + ',' + (y + h * i / 4) + ' L' + (x + w) + ',' + (y + h * i / 4) + '"/>';
    return '<g stroke="#ffffff" stroke-opacity=".28" stroke-width=".6">' + net + '</g><path d="M' + x + ',' + (y + h) + ' L' + x + ',' + y + ' L' + (x + w) + ',' + y + ' L' + (x + w) + ',' + (y + h) + '" stroke="#f4f7f9" stroke-width="2.4" fill="none"/>';
  }
  const outdoor = (id, crowd = false) => sky(id) + (crowd ? stands(id) : trees()) + tower(id, 26) + tower(id, 294) + pitch();
  const SCENES = {
    ct: id => sky(id) + trees() + tower(id, 20, 28) + tower(id, 300, 28) + tower(id, 200, 40) +
      '<rect x="30" y="58" width="112" height="40" fill="#0f2231"/><rect x="30" y="54" width="112" height="6" fill="' + LIME + '"/>' + [0, 1, 2, 3, 4, 5, 6, 7].map(i => '<rect x="' + (38 + i * 13) + '" y="66" width="8" height="6" fill="#f7e7a1" opacity="' + (i % 3 ? .75 : .3) + '"/><rect x="' + (38 + i * 13) + '" y="80" width="8" height="6" fill="#f7e7a1" opacity="' + (i % 2 ? .3 : .7) + '"/>').join('') +
      '<text x="86" y="52" text-anchor="middle" font-size="9" font-weight="900" letter-spacing="2" fill="' + LIME + '" font-family="system-ui, sans-serif">CT BRASFC</text>' +
      '<path d="M210,90 L320,90 L320,98 L200,98Z" fill="#1f7440"/><path d="M226,92 L300,92" stroke="#e9fff0" stroke-opacity=".4"/>' + pitch() +
      fig(120, 150, .9, 'run') + fig(176, 132, .75, 'run', LIME, true) + fig(214, 160, 1, 'stand', '#f1f5f7') + ball(140, 150, 3, 'cta-roll'),
    campo: id => outdoor(id) + [0, 1, 2, 3, 4, 5].map(i => cone(100 + i * 24, 128 + (i % 2) * 6)).join('') + goal(140, 104, 40, 14) +
      fig(84, 160, 1.05, 'run') + fig(190, 146, .9, 'run', LIME, true) + fig(250, 168, 1.1, 'point', '#f1f5f7') + ball(98, 160, 3.2, 'cta-roll'),
    finalizacao: id => sky(id) + stands(id) + tower(id, 26) + tower(id, 294) + pitch() + goal(206, 96, 62, 30) + fig(244, 126, .8, 'stand', '#ffb347') +
      fig(96, 166, 1.25, 'kick') + ball(116, 150, 3.6, 'cta-shot', '--dx:118px;--dy:-38px'),
    defesa: id => outdoor(id) + [96, 134, 172, 210].map((x, i) => fig(x, 148 + (i % 2) * 4, 1, 'stand')).join('') +
      '<path d="M96,140 L134,144 L172,140 L210,144" stroke="' + LIME + '" stroke-width="1.6" stroke-dasharray="4 4" fill="none" class="cta-pass"/>' +
      fig(160, 114, .8, 'run', '#f1f5f7', true) + '<path d="M150,122 L120,132" stroke="#ff8a8a" stroke-width="1.6" fill="none" marker-end="none"/><path d="M120,132 l6,-5 M120,132 l8,1" stroke="#ff8a8a" stroke-width="1.6"/>',
    criacao: id => outdoor(id) + fig(90, 160, 1.05, 'kick') + fig(180, 126, .85, 'run', LIME, true) + fig(240, 158, 1, 'stand') +
      '<path d="M104,154 L178,124 L236,150 L104,154" stroke="' + LIME + '" stroke-width="1.6" stroke-dasharray="4 4" fill="none" class="cta-pass"/>' + ball(104, 154, 3.2, 'cta-tri'),
    goleiros: id => sky(id) + stands(id) + tower(id, 26) + tower(id, 294) + pitch() + goal(96, 82, 128, 52) +
      fig(176, 126, 1.25, 'dive', '#ffb347') + ball(128, 106, 3.8, 'cta-save'),
    fisico: id => outdoor(id) + '<g stroke="#f1f5f7" stroke-width="1.4" fill="none" opacity=".85">' + [0, 1, 2, 3, 4, 5].map(i => '<path d="M' + (70 + i * 16) + ',' + 150 + ' l10,-12"/>').join('') + '<path d="M70,150 L166,150 M80,138 L176,138"/></g>' +
      [0, 1, 2].map(i => '<path d="M' + (200 + i * 30) + ',' + (130 + i * 8) + ' v-10 h16 v10" stroke="' + LIME + '" stroke-width="2" fill="none"/>').join('') + fig(120, 156, 1.15, 'run', LIME, false, 'cta-bob') +
      '<g transform="translate(286 24)"><circle r="13" fill="#0b1a26" stroke="#f1f5f7" stroke-width="2.4"/><rect x="-3" y="-19" width="6" height="4" fill="#f1f5f7"/><path class="cta-hand" d="M0,0 L0,-9" stroke="' + LIME + '" stroke-width="2.2" stroke-linecap="round"/></g>',
    entrosamento: id => outdoor(id) + '<ellipse cx="160" cy="152" rx="70" ry="14" fill="' + LIME + '" opacity=".12"/>' +
      [[110, 150, 'up'], [136, 146, 'stand'], [160, 152, 'up'], [184, 146, 'stand'], [210, 150, 'up']].map(([x, y, pose], i) => fig(x, y, 1, pose, i % 2 ? LIME : '#e7ffd0', i > 2, 'cta-bob')).join(''),
    recuperacao: id => room(id, '#7fd6ff') + window_(id, 210, 56, 84, 54) +
      [[44, 128], [128, 128]].map(([x, y]) => '<rect x="' + x + '" y="' + (y - 18) + '" width="70" height="34" rx="9" fill="#d9e4ea"/><rect x="' + (x + 5) + '" y="' + (y - 14) + '" width="60" height="12" rx="5" fill="#7fd6ff" opacity=".8"/>' +
        '<path class="cta-steam" d="M' + (x + 18) + ',' + (y - 22) + ' c-4,-6 4,-10 0,-16 M' + (x + 36) + ',' + (y - 22) + ' c-4,-6 4,-10 0,-16 M' + (x + 54) + ',' + (y - 22) + ' c-4,-6 4,-10 0,-16" stroke="#e8f7ff" stroke-width="2" stroke-linecap="round" fill="none" opacity=".6"/>').join('') +
      '<circle cx="78" cy="106" r="6" fill="' + LIME + '"/><path d="M70,114 L86,114" stroke="' + LIME + '" stroke-width="6" stroke-linecap="round"/>' +
      '<rect x="236" y="120" width="40" height="5" rx="2" fill="#f1f5f7"/><rect x="240" y="125" width="10" height="20" fill="' + LIME + '" opacity=".8"/><rect x="254" y="125" width="10" height="16" fill="#7fd6ff" opacity=".8"/>',
    descanso: id => room(id) + window_(id, 206, 54, 90, 58, true) + '<rect x="40" y="130" width="140" height="8" rx="3" fill="#6b4a2e"/><rect x="48" y="138" width="6" height="18" fill="#4b331f"/><rect x="166" y="138" width="6" height="18" fill="#4b331f"/>' +
      fig(110, 131, 1.15, 'sit') + '<rect x="146" y="116" width="8" height="14" rx="2" fill="#7fd6ff"/><rect x="148" y="112" width="4" height="4" fill="#f1f5f7"/>' +
      '<g class="cta-zz" fill="' + LIME + '" font-family="system-ui, sans-serif" font-weight="800"><text x="124" y="86" font-size="12">z</text><text x="134" y="74" font-size="9">z</text><text x="142" y="64" font-size="7">z</text></g>',
    academia: id => room(id) + window_(id, 196, 52, 108, 56) + '<rect x="24" y="96" width="80" height="6" rx="2" fill="#2b4558"/>' + [0, 1, 2, 3, 4].map(i => '<rect x="' + (30 + i * 15) + '" y="88" width="10" height="8" rx="2" fill="' + (i % 2 ? LIME : '#c3cbd1') + '"/>').join('') +
      '<path d="M140,152 L192,152 L200,128" stroke="#2b4558" stroke-width="5" fill="none" stroke-linecap="round"/><rect x="136" y="148" width="60" height="6" rx="3" fill="#0f2231"/>' +
      '<g class="cta-lift">' + fig(84, 160, 1.15, 'lift') + '<path d="M60,113 L108,113" stroke="#c3cbd1" stroke-width="3" stroke-linecap="round"/><rect x="58" y="105" width="7" height="16" rx="2" fill="' + LIME + '"/><rect x="103" y="105" width="7" height="16" rx="2" fill="' + LIME + '"/></g>',
    clinica: id => room(id, '#7fe3d0') + '<g transform="translate(270 76)"><rect x="-14" y="-4" width="28" height="8" rx="2" fill="#7fe3d0"/><rect x="-4" y="-14" width="8" height="28" rx="2" fill="#7fe3d0"/></g>' +
      '<rect x="40" y="128" width="130" height="10" rx="4" fill="#e3ecef"/><rect x="40" y="122" width="30" height="8" rx="4" fill="#ffffff"/>' + fig(92, 128, 1.1, 'lie', LIME) + '<rect x="48" y="138" width="5" height="22" fill="#59636b"/><rect x="156" y="138" width="5" height="22" fill="#59636b"/>' +
      '<rect x="188" y="74" width="56" height="40" rx="4" fill="#06131c" stroke="#2b4558" stroke-width="2"/><path class="cta-beat" d="M192,96 L204,96 L208,86 L213,106 L218,92 L222,96 L240,96" stroke="#7fe3d0" stroke-width="1.8" fill="none" stroke-linejoin="round"/>' +
      '<path d="M216,114 L216,160" stroke="#2b4558" stroke-width="3"/><rect x="24" y="64" width="40" height="50" rx="3" fill="#0f2231" stroke="#2b4558"/><path d="M30,80 h28 M30,96 h28" stroke="#2b4558"/>',
    comissao: id => room(id) + '<rect x="52" y="52" width="216" height="74" rx="4" fill="#123b28" stroke="#c3cbd1" stroke-width="3"/>' +
      '<g stroke="#e9fff0" stroke-opacity=".55" fill="none" stroke-width="1"><path d="M160,52 L160,126"/><circle cx="160" cy="89" r="12"/></g>' +
      '<g stroke="#f1f5f7" stroke-width="2" stroke-linecap="round">' + [[88, 70], [88, 108], [120, 89]].map(([x, y]) => '<path d="M' + (x - 4) + ',' + (y - 4) + ' l8,8 M' + (x + 4) + ',' + (y - 4) + ' l-8,8"/>').join('') + '</g>' +
      '<g fill="none" stroke="' + LIME + '" stroke-width="2">' + [[200, 70], [214, 100], [236, 84]].map(([x, y]) => '<circle cx="' + x + '" cy="' + y + '" r="4.5"/>').join('') + '<path class="cta-pass" d="M124,86 C150,70 176,70 196,72" stroke-dasharray="4 3"/><path d="M196,72 l-6,-3 M196,72 l-5,4"/></g>' +
      fig(56, 170, 1.15, 'point', '#e7ffd0') + fig(266, 172, 1.1, 'stand', LIME, true) + '<rect x="120" y="144" width="80" height="6" rx="2" fill="#2b4558"/><rect x="146" y="136" width="20" height="8" rx="1" fill="#f1f5f7"/>'
  };
  // Panorama para faixas largas (topo da visão geral): estádio inteiro, prédio do CT à direita e o treino no campo.
  function hero(id) {
    const HW = 960, left = y => 200 - (y - 100) * 300 / 80, right = y => 760 + (y - 100) * 300 / 80;
    let out = '<defs><linearGradient id="' + id + 's" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#050d16"/><stop offset="1" stop-color="#14324c"/></linearGradient>' +
      '<radialGradient id="' + id + 'g"><stop offset="0" stop-color="#fffbe0" stop-opacity=".95"/><stop offset=".35" stop-color="#fffbe0" stop-opacity=".35"/><stop offset="1" stop-color="#fffbe0" stop-opacity="0"/></radialGradient></defs>' +
      '<rect width="' + HW + '" height="' + H + '" fill="url(#' + id + 's)"/>';
    for (let i = 0; i < 26; i++) out += '<circle cx="' + (i * 211 % HW) + '" cy="' + (6 + i * 17 % 40) + '" r=".8" fill="#fff" opacity=".45"/>';
    out += '<path d="M0,100 L0,70 C160,58 320,56 480,58 C640,56 800,58 960,70 L960,100Z" fill="#0a1824"/><path d="M0,70 C160,58 320,56 480,58 C640,56 800,58 960,70" stroke="' + LIME + '" stroke-opacity=".35" stroke-width="1.2" fill="none"/>';
    for (let i = 0; i < 200; i++) out += '<rect x="' + (4 + i * 37 % 952) + '" y="' + (66 + i * 13 % 30) + '" width="1.6" height="1.6" fill="' + (i % 9 === 0 ? LIME : '#9fb6c8') + '" opacity="' + (.22 + (i % 4) * .1) + '"/>';
    out += '<rect x="640" y="46" width="230" height="54" fill="#0f2231"/><rect x="640" y="42" width="230" height="6" fill="' + LIME + '"/><text x="755" y="96" text-anchor="middle" font-size="11" font-weight="900" letter-spacing="3" fill="' + LIME + '" font-family="system-ui, sans-serif">CT BRASFC</text>';
    for (let i = 0; i < 16; i++) out += '<rect x="' + (650 + i * 14) + '" y="' + (56 + (i % 2) * 18) + '" width="8" height="7" fill="#f7e7a1" opacity="' + (i % 3 ? .75 : .3) + '"/>';
    out += [40, 250, 560, 920].map(x => tower(id, x, 26)).join('');
    const ys = [100, 106, 114, 124, 137, 154, 180];
    for (let i = 0; i < ys.length - 1; i++) out += '<path d="M' + left(ys[i]) + ',' + ys[i] + ' L' + right(ys[i]) + ',' + ys[i] + ' L' + right(ys[i + 1]) + ',' + ys[i + 1] + ' L' + left(ys[i + 1]) + ',' + ys[i + 1] + 'Z" fill="' + (i % 2 ? '#1f7440' : '#1a6638') + '"/>';
    out += '<g stroke="#e9fff0" stroke-opacity=".5" stroke-width="1" fill="none"><path d="M200,100 L760,100 M200,100 L-100,180 M760,100 L1060,180 M480,100 L480,180"/><ellipse cx="480" cy="140" rx="70" ry="14"/></g>';
    out += [0, 1, 2, 3, 4].map(i => cone(560 + i * 34, 132 + (i % 2) * 6)).join('') + goal(700, 104, 46, 14);
    out += fig(560, 166, 1.1, 'run') + fig(640, 150, .95, 'run', LIME, true) + fig(720, 170, 1.15, 'kick') + fig(820, 146, .9, 'stand', '#ffb347') + fig(880, 172, 1.2, 'point', '#f1f5f7', true) + ball(740, 160, 3.4, 'cta-roll');
    return out;
  }
  function scene(name) {
    if (name === 'hero') return svg('0 0 960 ' + H, hero('cs' + (++uid)), 'cta-scene cta-hero', 'xMaxYMax slice');
    const build = SCENES[name] || SCENES.ct;
    return svg('0 0 ' + W + ' ' + H, build('cs' + (++uid)), 'cta-scene cta-' + name);
  }
  // Cor de cima do fundo do retrato: preenche o quadro quando ele é mais alto que o desenho.
  const portraitBg = member => (OUTFIT[member.role] || OUTFIT.auxiliar).bg[0];
  return { portrait, portraitBg, scene, has: name => Boolean(SCENES[name]) };
})();
