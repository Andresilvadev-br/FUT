/* BRASFC V2 · Ultra Stadium — arquiteturas modulares do estádio da partida 2.5D.
 *
 * O motor da carreira conhece 5 estilos de estádio (src/engine.js, ARENA_STYLES): eles definem capacidade, preço da
 * reforma e nota. Cada estilo é uma FAMÍLIA com 4 arquiteturas visuais; o clube fica sempre com a mesma (sorteada
 * pelo próprio clube), e um pacote gráfico pode fixar qualquer uma das 20. Nada aqui muda economia ou partida.
 *
 * Uma arquitetura é uma ficha de módulos que o renderizador (src/ultrapitch.js) monta em volta do campo:
 *   lados do anel (0 = lado de lá, 2 = direita, 4 = lado de cá, 6 = esquerda; 1, 3, 5, 7 = cantos);
 *   anéis de arquibancada por lado: [distância da 1ª fileira, da última, altura da 1ª, da última] em metros;
 *   ring (anel fechado), corners (cantos preenchidos num estádio de retas), omit (lado sem arquibancada),
 *   span (trecho do lado ocupado), grass (barranco de terra com gente em pé), building (setor em obras);
 *   roof [início, fim, altura] e roofType (flat, gable, cantilever, ring, retractable, translucent), roofAll;
 *   columns (pilares do telhado na frente da torcida), fence (alambrado), cabins (faixa de camarotes),
 *   facade (brises, brick, glass, lit, plain), materials (cores de estrutura possíveis), masts (torres de luz),
 *   track (pista de atletismo), small (estádio pequeno: câmera mais perto), cap (capacidade de referência).
 * Variações por clube (material, cobertura, cores dos assentos, anéis, horário) multiplicam as 20 bases. */
globalThis.UltraStadium = (() => {
  'use strict';
  const MAT = {
    concreto: '#7b7c80', 'concreto-claro': '#8f8b83', 'concreto-velho': '#7c7468', tijolo: '#7a3d30', aco: '#2a2f37',
    'aco-claro': '#4a515c', branco: '#c9ccd0', pintado: null, // pintado: cor do clube (escurecida)
  };
  const A = {
    // ---------------- Família "modesto" (até 15 mil lugares) ----------------
    modesto: { family: 'modesto', label: 'Estádio modesto', cap: 7000, sizeMax: 1.55, small: true,
      tiers: [[4, 15, .6, 6.5]], endTiers: [[5, 11, .4, 3.5]], roof: [6, 16, 9.5], roofType: 'flat', columns: true, masts: true, fence: true, materials: ['concreto-velho', 'concreto-claro'] },
    bairro: { family: 'modesto', label: 'Estádio de bairro', cap: 4500, sizeMax: 1.6, small: true,
      tiers: [[3.5, 10, .5, 4.2]], span: { 0: [.26, .74] }, endTiers: [[4, 12, .2, 2.4]], grass: [2, 6], roof: [4.5, 11, 6.8], roofType: 'gable', columns: true, fence: true, masts: true,
      materials: ['concreto-claro', 'pintado', 'tijolo'] },
    interior: { family: 'modesto', label: 'Estádio do interior', cap: 9000, sizeMax: 1.5, small: true,
      tiers: [[4, 17, .6, 7.5]], span: { 0: [.1, .9], 2: [.14, .86], 6: [.14, .86] }, endTiers: [[5, 13, .5, 4.6]], roof: [5.5, 18.5, 11], roofType: 'gable', columns: true, fence: true, masts: true,
      materials: ['concreto-velho', 'pintado', 'concreto-claro'] },
    inacabado: { family: 'modesto', label: 'Estádio em construção', cap: 8000, sizeMax: 1.5, small: true,
      tiers: [[4, 16, .6, 7]], span: { 0: [.12, .88] }, endTiers: [[5, 13, .5, 4.6]], building: [2], roof: [5.5, 17.5, 10.5], roofType: 'flat', columns: true, fence: true, masts: true,
      materials: ['concreto-claro', 'concreto-velho'] },
    // ---------------- Família "popular" (5 a 60 mil) ----------------
    popular: { family: 'popular', label: 'Estádio popular', cap: 26000,
      tiers: [[5, 26, 1, 13], [22, 38, 17, 26]], endTiers: [[6, 22, 1, 8]], roof: [18, 40, 30], masts: true, materials: ['concreto', 'concreto-claro'] },
    setores: { family: 'popular', label: 'Setores independentes', cap: 24000,
      tiers: [[5, 24, 1, 12], [21, 34, 15, 23]], sideTiers: { 2: [[6, 20, 1, 9.5]], 6: [[5, 13, 1, 5.5]] }, span: { 2: [.08, .92], 6: [.18, .82] }, roof: [17, 36, 27],
      masts: true, sectorColors: true, materials: ['concreto', 'aco-claro', 'pintado'] },
    assimetrico: { family: 'popular', label: 'Estádio assimétrico', cap: 22000,
      tiers: [[5, 26, 1, 13], [22, 36, 17, 25]], sideTiers: { 6: [[6, 22, 1, 9]], 2: [[5, 10, .2, 1.8]] }, grass: [2], roof: [18, 38, 29], masts: true,
      materials: ['concreto', 'concreto-velho', 'pintado'] },
    ferradura: { family: 'popular', label: 'Ferradura', cap: 30000, ring: true, omit: [2, 1, 3],
      tiers: [[6, 26, 1, 12]], roof: [20, 30, 22], masts: true, materials: ['concreto', 'concreto-claro', 'branco'] },
    // ---------------- Família "europeu" (15 a 75 mil) ----------------
    europeu: { family: 'europeu', label: 'Caldeirão europeu', cap: 36000,
      tiers: [[4.5, 19, 1, 12], [16, 32, 15, 27]], roof: [3.5, 34, 31], ends: 1, materials: ['aco-claro', 'concreto'] },
    ingles: { family: 'europeu', label: 'Estádio inglês', cap: 32000,
      tiers: [[3, 16, .8, 10], [14, 24, 12, 19]], endTiers: [[3, 14, .8, 8.5]], roof: [2.5, 26, 23], roofType: 'gable', roofMin: 2, columns: true, facade: 'brick',
      materials: ['tijolo', 'tijolo', 'pintado'] },
    'ingles-moderno': { family: 'europeu', label: 'Inglês moderno', cap: 42000, corners: [1, 7],
      tiers: [[3.5, 18, 1, 11.5], [15.5, 30, 14.5, 25]], cornerTiers: [[4, 17, 1, 10]], roof: [3, 32, 29], roofType: 'cantilever', roofMin: 2, facade: 'glass',
      materials: ['aco', 'aco-claro', 'branco'] },
    caldeirao: { family: 'europeu', label: 'Caldeirão tradicional', cap: 40000, ring: true,
      tiers: [[3, 14, 1, 13], [12, 22, 15, 27]], roof: [2.8, 24, 30], masts: true, materials: ['concreto', 'concreto-velho', 'pintado'] },
    // ---------------- Família "classico" (25 a 100 mil) ----------------
    classico: { family: 'classico', label: 'Oval clássico', cap: 52000, ring: true,
      tiers: [[13, 36, 1, 13], [33, 56, 17, 31]], roof: [30, 60, 37], masts: true, track: true, materials: ['concreto', 'concreto-claro'] },
    olimpico: { family: 'classico', label: 'Olímpico com pista', cap: 60000, ring: true,
      tiers: [[14, 46, 1, 19]], roof: [38, 50, 26], masts: true, track: true, materials: ['concreto-claro', 'concreto', 'branco'] },
    'pista-aberta': { family: 'classico', label: 'Municipal com pista', cap: 34000,
      tiers: [[13, 36, 1, 13], [32, 46, 16, 24]], sideTiers: { 2: [[14, 22, .3, 3.2]], 6: [[14, 22, .3, 3.2]] }, grass: [2, 6], roof: [28, 48, 30], masts: true, track: true,
      materials: ['concreto', 'concreto-velho'] },
    sulamericano: { family: 'classico', label: 'Alçapão sul-americano', cap: 50000, ring: true, tierCount: 3,
      tiers: [[5, 22, 1, 11], [19, 32, 14, 24]], sideTiers: { 0: [[4, 10, 1, 12], [9, 15, 14, 26], [14, 20, 28, 40]] }, roof: [15, 23, 44], masts: true, cabins: true,
      materials: ['pintado', 'concreto', 'pintado'] },
    // ---------------- Família "arena" (30 a 100 mil) ----------------
    arena: { family: 'arena', label: 'Arena moderna', cap: 58000, ring: true,
      tiers: [[5, 24, 1, 12], [21, 38, 16, 28], [34, 52, 31, 44]], roof: [7, 58, 49], facade: 'lit', cabins: true, materials: ['aco', 'aco-claro'] },
    'anel-duplo': { family: 'arena', label: 'Anel duplo coberto', cap: 70000, ring: true,
      tiers: [[6, 30, 1, 14], [27, 50, 19, 33]], roof: [8, 56, 40], roofType: 'ring', roofAll: true, facade: 'lit', cabins: true, materials: ['branco', 'aco-claro'] },
    retratil: { family: 'arena', label: 'Arena de teto retrátil', cap: 62000, ring: true,
      tiers: [[5, 23, 1, 12.5], [20, 37, 16.5, 29], [33, 50, 32, 45]], roof: [6, 56, 52], roofType: 'retractable', roofAll: true, facade: 'glass', cabins: true, materials: ['aco', 'branco'] },
    compacta: { family: 'arena', label: 'Arena compacta', cap: 42000, ring: true,
      tiers: [[4, 18, 1, 10], [16, 28, 13, 21]], roof: [4, 32, 27], roofType: 'translucent', roofAll: true, facade: 'glass', cabins: true, materials: ['aco', 'aco-claro', 'branco'] },
  };
  const FAMILIES = {};
  for (const [name, spec] of Object.entries(A)) { spec.name = name; (FAMILIES[spec.family] ||= []).push(name); }
  const ARCHITECTURES = Object.keys(A);
  function hash(text) { let h = 2166136261; for (const c of String(text)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
  const spec = name => A[name] || A.popular;
  // Arquitetura do clube dentro da família (sempre a mesma para o mesmo clube).
  const pick = (family, seed) => { const list = FAMILIES[family] || FAMILIES.popular; return list[(hash(String(seed)) >>> 3) % list.length]; };
  const material = (name, seed) => { const list = spec(name).materials || ['concreto']; return list[(hash('m' + seed) >>> 5) % list.length]; };
  // Quantidade de combinações estruturais distintas: arquitetura × material × cobertura (0–3) × assentos (4) × anéis.
  function combinations() {
    let n = 0;
    for (const s of Object.values(A)) n += new Set(s.materials || ['concreto']).size * 4 * 4 * Math.max(1, (s.sideTiers?.[0] || s.tiers).length);
    return n;
  }
  return { ARCHITECTURES, FAMILIES, MATERIALS: MAT, spec, pick, material, combinations };
})();
if (typeof module !== 'undefined') module.exports = globalThis.UltraStadium;
