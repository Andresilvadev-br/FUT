/* BRASFC V2 · Living World — o entorno vivo do estádio na partida 2.5D.
 *
 * Duas partes, sem nada de aleatório fora da semente do jogo (o mesmo jogo mostra o mesmo bairro):
 *   1. SURROUNDINGS: 15 entornos (cidade grande, centro histórico, morro, porto, beira-rio, cerrado...). Cada um é uma
 *      ficha que o renderizador (src/ultrapitch.js) usa para o horizonte e os quarteirões em volta do estádio.
 *   2. Simulação do dia de jogo em metros do campo (x 0–105 da esquerda para a direita, y 0–68 do lado de lá para o de
 *      cá; fora do campo os valores passam disso). Estacionamentos com vagas de verdade que enchem com o público e
 *      esvaziam no fim, carros que circulam por ruas e corredores, ônibus das delegações e de torcida, metrô,
 *      torcedores andando até os portões e fazendo fila, ambulantes, policiamento e ambulância.
 *      Regras espaciais: carro só anda em rua ou corredor, mantém distância do carro da frente e espera a vaga ser
 *      liberada; pedestre só anda fora do estádio, não atravessa na frente de carro e mantém distância de quem está
 *      perto; fila anda na vazão do portão. Nada disso toca no motor da partida.
 * A parte de simulação não usa o DOM: os testes rodam em Node (tests/living-world.test.cjs). */
globalThis.LivingWorld = (() => {
  'use strict';
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  function rng(seed) { let s = (seed >>> 0) || 1; return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; }
  function hash(text) { let h = 2166136261; for (const c of String(text)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }

  /* ---------------- 15 entornos ----------------
     hills: altura dos morros no horizonte (0 = plano) · water: mar, rio ou lago · tall: altura dos prédios (0–1)
     density: quanto do horizonte tem prédio · trees: árvores (0–1) · rural: quarteirões viram sítios e mato
     roofs: paleta dos telhados · ground: tom do chão · special: elementos próprios do lugar. */
  const S = {
    metropole: { label: 'Metrópole', hills: 0, tall: 1, density: 1, trees: .1, roofs: 'moderno', special: ['torres'] },
    cidade: { label: 'Cidade', hills: 0, tall: .55, density: .9, trees: .2, roofs: 'misto' },
    litoral: { label: 'Litoral', hills: 26, water: 'mar', tall: .5, density: .8, trees: .25, roofs: 'misto', special: ['coqueiros'] },
    serra: { label: 'Serra', hills: 60, tall: .3, density: .5, trees: .7, rural: true, roofs: 'colonial', special: ['pinheiros'] },
    campo: { label: 'Campo', hills: 26, tall: .12, density: .15, trees: .8, rural: true, roofs: 'colonial' },
    historico: { label: 'Centro histórico', hills: 18, tall: .3, density: .85, trees: .2, roofs: 'colonial', special: ['igrejas'] },
    residencial: { label: 'Bairro residencial', hills: 0, tall: .25, density: .75, trees: .55, roofs: 'misto' },
    morro: { label: 'Morro', hills: 70, tall: .2, density: .6, trees: .3, roofs: 'colorido', special: ['casario'] },
    porto: { label: 'Zona portuária', hills: 12, water: 'mar', tall: .35, density: .55, trees: .05, roofs: 'industrial', special: ['guindastes', 'conteineres'] },
    industrial: { label: 'Distrito industrial', hills: 0, tall: .3, density: .6, trees: .08, roofs: 'industrial', special: ['chamines', 'galpoes'] },
    universitario: { label: 'Cidade universitária', hills: 0, tall: .35, density: .55, trees: .6, roofs: 'moderno', special: ['campus'] },
    parque: { label: 'Parque urbano', hills: 10, water: 'lago', tall: .6, density: .7, trees: .9, roofs: 'misto' },
    'beira-rio': { label: 'Beira-rio', hills: 14, water: 'rio', tall: .45, density: .7, trees: .35, roofs: 'misto', special: ['ponte'] },
    avenida: { label: 'Avenida expressa', hills: 0, tall: .7, density: .9, trees: .12, roofs: 'moderno', special: ['viaduto'] },
    cerrado: { label: 'Cerrado', hills: 8, tall: .15, density: .2, trees: .35, rural: true, roofs: 'colonial', ground: 'terra', special: ['ipes'] },
  };
  const SURROUNDINGS = Object.keys(S);
  for (const [name, spec] of Object.entries(S)) spec.name = name;
  const ROOFS = {
    moderno: ['#7d8288', '#6a6f75', '#8e9399', '#a7acb2', '#5b6066', '#90969c'],
    misto: ['#9c5a43', '#7d8288', '#a8a196', '#6a6f75', '#b46b4f', '#8e8a80'],
    colonial: ['#a5523a', '#b4613f', '#9a4a35', '#c07a52', '#8e8a80', '#a95d40'],
    colorido: ['#d4553f', '#e2b53e', '#3d8bc4', '#61a35a', '#e98a3a', '#c9c2b4', '#a84a6e'],
    industrial: ['#7a8087', '#5c6269', '#8e959c', '#9aa0a5', '#6a7a86', '#b0a088'],
  };
  const spec = name => S[name] || S.cidade;
  // Entorno automático pelo tamanho do estádio e pelo clube (sempre o mesmo para o mesmo clube).
  function pick(capacity, seed) {
    const list = capacity >= 50000 ? ['metropole', 'cidade', 'litoral', 'avenida', 'beira-rio', 'parque']
      : capacity >= 16000 ? ['cidade', 'litoral', 'serra', 'historico', 'residencial', 'morro', 'porto', 'industrial', 'universitario', 'beira-rio']
      : ['campo', 'serra', 'cidade', 'residencial', 'cerrado', 'historico', 'industrial'];
    return list[(seed >>> 3) % list.length];
  }

  /* ---------------- planta do dia de jogo ----------------
     plaza: raio da esplanada (m, já com a escala k do estádio) · outer: fim da arquibancada · acc: nível de acesso (0–3). */
  // tickets/food/museum: níveis das melhorias do estádio (bilheterias e catracas, bares e lanchonetes, museu e loja);
  // works: melhoria da esplanada em obra (vira canteiro com tapume no lugar de uma bilheteria).
  function layout({ plaza, outer, k = 1, acc = 1, tickets = 1, food = 1, museum = 0, works = null }) {
    const lots = [], rows = acc >= 2 ? 3 : 2, stall = 2.7 * k, carL = 4.4 * k, carW = 1.85 * k, y0 = 2, y1 = 66;
    if (acc >= 1) for (const dir of [1, -1]) {
      const x0 = dir > 0 ? 105 + (plaza + 1.5) * k : -(plaza + 1.5) * k, X = u => x0 + dir * u;
      const depth = (rows * 2 * 5.2 + (rows - 1) * 6.5 + 3) * k;
      const lot = { dir, x0, depth, y0, y1, rows, stall, carL, carW, slots: [], aisles: [] };
      let u = 1.5 * k;
      for (let row = 0; row < rows; row++) {
        // fileiras de costas uma para a outra: a metade de dentro sai pelo corredor de antes, a de fora pelo de depois
        // (na primeira fileira, a faixa de serviço junto da esplanada; na última, a faixa junto da avenida)
        const before = u - 3.25 * k, after = row < rows - 1 ? u + 10.4 * k + 3.25 * k : u + 10.4 * k + 2.2 * k;
        lot.aisles.push(X(after));
        for (const half of [0, 1]) {
          const a = u + half * 5.2 * k, aisleU = half ? after : before;
          for (let y = y0 + 1; y + stall <= y1 - 1 + .01; y += stall) {
            const c0 = a + (5.2 * k - carL) / 2;
            lot.slots.push({ x: X(c0 + carL / 2), y: y + stall / 2, half, row, aisle: X(aisleU), dir, state: 0 });
          }
        }
        u += 10.4 * k + 6.5 * k;
      }
      lots.push(lot);
    }
    // ruas: avenida de fora de cada estacionamento (vertical, vem do lado de cá) e a rua de cima do pátio (y = 0)
    for (const lot of lots) lot.road = lot.x0 + lot.dir * (lot.depth + 6 * k);
    const roadY = 0;
    // portões nas cabeceiras e nos cantos (na borda de fora da arquibancada)
    const gates = [];
    for (const y of [12, 34, 56]) { gates.push({ x: 105 + (outer + .5) * k, y, side: 2, q: [] }); gates.push({ x: -(outer + .5) * k, y, side: 6, q: [] }); }
    // baía dos ônibus das delegações, ambulância e polícia (lado de lá, perto da rua)
    // ônibus das delegações na beira da avenida (lado de cá), ambulância na esplanada, metrô depois da avenida
    const busBay = lots.map(l => ({ x: l.road + l.dir * 3.6 * k, y: 76, dir: l.dir }));
    const ambulance = { x: 105 + (outer + (plaza - outer) * .5) * k, y: 63 };
    const metro = acc >= 3 && lots[0] ? { x: lots[0].road + 8 * k, y0: -60, y1: 140, stop: 20 } : null;
    // Entrada de verdade: cada portão tem uma bateria de catracas (uma fila por catraca, com grade de contenção);
    // bilheterias com guichês entre os portões e lanchonetes perto dos cantos. Tudo na esplanada, fora da arquibancada.
    const pw = Math.max(3, plaza - outer) * k, edge = side => side === 2 ? 105 + outer * k : -outer * k, sgn = side => side === 2 ? 1 : -1;
    const nL = 2 + clamp(tickets | 0, 0, 3), blocks = [];
    for (const g of gates) {
      const o = sgn(g.side);
      g.out = o; g.lanes = [];
      for (let j = 0; j < nL; j++) g.lanes.push({ x: g.x + o * 1.4 * k, y: g.y + (j - (nL - 1) / 2) * 1.15 * k, out: o, q: [], svc: 3.4, timer: 0, spin: 0, kind: 'catraca', gate: g });
    }
    const booths = [], snacks = [], trucks = [];
    // canteiro de obras da esplanada: lado esquerdo, no lugar da segunda bilheteria
    const site = works ? { x: edge(6) - (Math.min(pw * .42, 4.2 * k) + 1.6 * k), y: 45, half: 3.2 * k, d: 2 * k, key: works } : null;
    if (site) blocks.push({ x0: site.x - site.d, x1: site.x + site.d, y0: site.y - site.half, y1: site.y + site.half });
    for (const side of [2, 6]) {
      const o = sgn(side);
      for (const y of (tickets | 0) >= 1 ? [23, 45] : [23]) {
        if (site && side === 6 && y === 45) continue;
        const x = edge(side) + o * (Math.min(pw * .42, 4.2 * k) + 1.1 * k), half = 2.6 * k;
        const b = { x, y, side, out: o, d: 1.1 * k, half, windows: [] };
        for (const dy of [-1.6, 0, 1.6]) b.windows.push({ x: x + o * 1.6 * k, y: y + dy * k, out: o, q: [], svc: 5, timer: 0, kind: 'guiche', booth: b });
        booths.push(b); blocks.push({ x0: x - 1.2 * k, x1: x + 1.2 * k, y0: y - half - .2 * k, y1: y + half + .2 * k });
      }
      for (const y of (food | 0) >= 2 ? [2.5, 65.5] : (food | 0) === 1 ? [65.5] : []) {
        const x = edge(side) + o * (Math.min(pw * .45, 5 * k) + 1.4 * k), half = 1.5 * k;
        const sn = { x, y, side, out: o, d: 1.3 * k, half, counters: [], tables: [] };
        for (const dy of [-.7, .7]) sn.counters.push({ x: x + o * 1.9 * k, y: y + dy * k, out: o, q: [], svc: 6, timer: 0, kind: 'balcao', snack: sn });
        const ty = y < 34 ? 1 : -1;
        for (let i = 0; i < 3; i++) sn.tables.push({ x: x + o * (2.2 + i * 1.5) * k, y: y + ty * 3.2 * k });
        snacks.push(sn); blocks.push({ x0: x - 1.5 * k, x1: x + 1.5 * k, y0: y - half - .2 * k, y1: y + half + .2 * k });
      }
    }
    // praça de alimentação: food trucks perto das lanchonetes
    if ((food | 0) >= 3) for (const sn of snacks) trucks.push({ x: sn.x + sn.out * Math.min(pw * .3, 3.5 * k), y: sn.y + (sn.y < 34 ? 7 : -7) * k * .8, out: sn.out });
    // museu e loja oficial: prédio de vidro no canto de cá, do lado direito
    const mus = (museum | 0) >= 1 ? { x: edge(2) + Math.min(pw * .45, 5 * k) + 1.6 * k, y: 72, d: 1.6 * k, half: 2.6 * k, level: museum | 0, out: 1 } : null;
    if (mus) blocks.push({ x0: mus.x - mus.d - .2 * k, x1: mus.x + mus.d + .2 * k, y0: mus.y - mus.half - .2 * k, y1: mus.y + mus.half + .2 * k });
    const vendors = [];
    for (const side of [2, 6]) for (const y of (food | 0) ? [17, 51] : [17, 34 - 6, 51, 62]) vendors.push({ x: edge(side) + sgn(side) * Math.min(pw * .55, 5 * k), y });
    return { lots, roadY, gates, busBay, ambulance, metro, vendors, booths, snacks, trucks, museum: mus, site, blocks, plaza, outer, k };
  }
  // dentro do estádio (arquibancada/campo)? Pedestre e carro nunca entram ali.
  function insideStadium(lay, x, y) {
    const dx = x < 0 ? -x : x > 105 ? x - 105 : 0, dy = y < 0 ? -y : y > 68 ? y - 68 : 0;
    return Math.hypot(dx, dy) < lay.outer * lay.k - .01;
  }

  /* ---------------- simulação ----------------
     update(dt, { minute, ended, leaving }): minute < 0 antes do apito; leaving 0–1 (quanto da torcida já foi embora). */
  function createSim(opts) {
    const lay = opts.layout, r = rng(opts.seed || 1), k = lay.k;
    const occ = clamp(opts.occupancy ?? .7, 0, 1), cap = opts.capacity || 20000;
    const slots = lay.lots.flatMap(l => l.slots);
    const cars = [], walkers = [], trains = [];
    const MAX_CARS = opts.maxMoving ?? 22, MAX_WALKERS = opts.maxWalkers ?? 160, GAP = 6 * k, WALK = 1.35, DRIVE = 6.5 * Math.max(.6, k);
    const sim = { lay, slots, cars, walkers, trains, t: 0, version: 0, entered: 0, passed: 0, tickets: 0, meals: 0, police: null };
    // ordem determinística em que as vagas enchem (perto do portão primeiro)
    const order = slots.map((s, i) => ({ s, w: Math.abs(s.y - 34) * .6 + Math.abs(s.x - (s.dir > 0 ? 105 : 0)) + r() * 14, i })).sort((a, b) => a.w - b.w).map(o => o.s);
    // estado inicial: quem chegou cedo já parou
    const target0 = Math.round(order.length * clamp(occ * 1.05, 0, .97) * .82);
    for (let i = 0; i < target0; i++) order[i].state = 2;
    const parked = () => slots.reduce((n, s) => n + (s.state === 2), 0);
    const busy = () => slots.reduce((n, s) => n + (s.state !== 0), 0);
    sim.parked = parked;
    // patrulha: viatura que circula na rua do lado de lá
    const patrolLot = lay.lots[0];
    sim.police = patrolLot ? { x: patrolLot.road + 1.1 * k, y: 30, vy: DRIVE * .5, light: 0, heading: Math.PI / 2 } : null;
    sim.officers = lay.gates.filter((g, i) => i % 2 === 0 || g.y === 34).flatMap(g => [{ x: g.x + (g.side === 2 ? 2.5 : -2.5) * k, y: g.y - 3 }, { x: g.x + (g.side === 2 ? 2.5 : -2.5) * k, y: g.y + 3 }]);
    // carro: caminho em L (rua → corredor → vaga). Estado: 'in' entrando, 'out' saindo.
    let nextId = 1;
    function spawnCar(slot, out) {
      // Corredores de mão única, como num estacionamento de estádio: entra pela rua de cima do pátio, desce o corredor e
      // vira na vaga; quem sai continua descendo o corredor e deixa o pátio pela rua de baixo. Na avenida, ida e volta
      // em faixas separadas. Ninguém anda na contramão nem cruza o fluxo oposto.
      const lot = lay.lots.find(l => l.dir === slot.dir), laneIn = -1.1 * k * lot.dir, laneOut = 1.1 * k * lot.dir;
      const top = lay.roadY + .9, bottom = lot.y1 + 1.2;
      const path = out
        ? [[slot.x, slot.y], [slot.aisle, slot.y], [slot.aisle, bottom], [lot.road + laneOut, bottom], [lot.road + laneOut, 88]]
        : [[lot.road + laneIn, 88], [lot.road + laneIn, top], [slot.aisle, top], [slot.aisle, slot.y], [slot.x, slot.y]];
      if (cars.some(c => Math.hypot(c.x - path[0][0], c.y - path[0][1]) < 6 * k)) return false; // entrada ocupada: espera
      const color = ['#c8352f', '#f1f1ee', '#2f63c0', '#1d2024', '#a7adb4', '#e0b53a', '#3a7d4a', '#7a2f3a'][Math.floor(r() * 8)];
      cars.push({ id: nextId++, slot, out, path, seg: 0, x: path[0][0], y: path[0][1], heading: Math.atan2(path[1][1] - path[0][1], path[1][0] - path[0][0]), color, wait: 0, lot });
      slot.state = out ? 3 : 1;
      return true;
    }
    // Roteiro do torcedor: lista de paradas. Fila = { points } (escolhe a fila mais curta ao chegar);
    // ponto simples = { x, y, stay } (mesa da lanchonete, vaga do carro).
    const points = [...lay.gates.flatMap(g => g.lanes || []), ...(lay.booths || []).flatMap(b => b.windows), ...(lay.snacks || []).flatMap(sn => sn.counters)];
    const nearest = (list, x, y) => list.reduce((a, b) => Math.hypot(b.x - x, b.y - y) < Math.hypot(a.x - x, a.y - y) ? b : a, list[0]);
    function walkerTo(x, y, goal, kind) {
      if (walkers.length >= MAX_WALKERS) return;
      const plan = [];
      if (kind === 'in') {
        // sem ingresso (uns 30%) passa antes na bilheteria; uns 20% param na lanchonete; depois a catraca do portão
        if (lay.booths?.length && r() < .3) { const b = nearest(lay.booths, x, y); plan.push({ points: b.windows }); }
        if (lay.snacks?.length && r() < .2) { const sn = nearest(lay.snacks, x, y); plan.push({ points: sn.counters }); const tb = sn.tables[Math.floor(r() * sn.tables.length)]; plan.push({ x: tb.x + (r() - .5) * .9 * k, y: tb.y + (r() - .5) * .9 * k, stay: 3 + r() * 5 }); }
        const g = nearestGate(goal.x, goal.y);
        plan.push({ points: g.lanes });
      } else {
        // na saída, alguns ainda passam na lanchonete antes de ir embora
        if (lay.snacks?.length && r() < .12) { const sn = nearest(lay.snacks, x, y); plan.push({ points: sn.counters }); const tb = sn.tables[Math.floor(r() * sn.tables.length)]; plan.push({ x: tb.x, y: tb.y, stay: 2 + r() * 4 }); }
        plan.push({ x: goal.x, y: goal.y, stay: 0 });
      }
      walkers.push({ x, y, plan, kind, speed: WALK * (.8 + r() * .45), color: r() < .7 ? opts.home : r() < .5 ? '#f1f1ee' : opts.away || '#24262b', t: 0, qp: null, through: null });
    }
    const carHalf = 2.2 * k;
    // corpo do carro: segmento do para-choque de trás ao da frente
    function body(c) { const hx = Math.cos(c.heading), hy = Math.sin(c.heading); return [[c.x - hx * carHalf, c.y - hy * carHalf], [c.x + hx * carHalf, c.y + hy * carHalf]]; }
    function segDist2(p, a, b) { const vx = b[0] - a[0], vy = b[1] - a[1], l2 = vx * vx + vy * vy || 1e-9; const t = clamp(((p[0] - a[0]) * vx + (p[1] - a[1]) * vy) / l2, 0, 1); const dx = p[0] - a[0] - vx * t, dy = p[1] - a[1] - vy * t; return dx * dx + dy * dy; }
    // pontos do caminho à frente do carro (de `from` até `to` metros do centro), seguindo as curvas
    function along(c, from, to, rear = true) {
      const pts = []; let x = c.x, y = c.y, seg = c.seg, dist = 0, next = from;
      while (seg < c.path.length - 1 && next <= to) {
        const [tx, ty] = c.path[seg + 1], d = Math.hypot(tx - x, ty - y);
        if (dist + d >= next) { const u = (next - dist) / (d || 1); pts.push([x + (tx - x) * u, y + (ty - y) * u]); next += .7 * k; continue; }
        dist += d; x = tx; y = ty; seg++;
        // ao virar, o carro inteiro vai ocupar o trecho novo: reserva também onde a traseira vai ficar
        const nx2 = c.path[seg + 1]; if (rear && nx2 && next <= to) { const ddx = nx2[0] - x, ddy = nx2[1] - y, dl = Math.hypot(ddx, ddy) || 1; for (let b2 = .7 * k; b2 <= carHalf + .01; b2 += .7 * k) pts.push([x - ddx / dl * b2, y - ddy / dl * b2]); }
      }
      return pts;
    }
    function advance(c, step) {
      while (step > 0 && c.seg < c.path.length - 1) {
        const [tx, ty] = c.path[c.seg + 1], dx = tx - c.x, dy = ty - c.y, d = Math.hypot(dx, dy);
        if (d > .01) c.heading = Math.atan2(dy, dx);
        if (d <= step) { c.x = tx; c.y = ty; c.seg++; step -= d; }
        else { c.x += dx / d * step; c.y += dy / d * step; step = 0; }
      }
    }
    const nearestGate = (x, y) => lay.gates.reduce((best, g) => Math.hypot(g.x - x, g.y - y) < Math.hypot(best.x - x, best.y - y) ? g : best, lay.gates[0]);
    function update(dt, ctx = {}) {
      sim.t += dt;
      const minute = ctx.minute ?? 0, leaving = clamp(ctx.leaving ?? 0, 0, 1), ended = !!ctx.ended;
      // quantas vagas deveriam estar ocupadas agora
      const arrival = minute < 0 ? .86 : clamp(.86 + minute / 20 * .14, .86, 1);
      const want = Math.round(order.length * clamp(occ * 1.05, 0, .97) * (ended || leaving > 0 ? 1 - leaving : arrival));
      const moving = cars.length;
      if (moving < MAX_CARS) {
        const now = busy();
        if (now < want && r() < dt * 1.6) { const s = order.find(x => x.state === 0); if (s) spawnCar(s, false); }
        else if (parked() > want && r() < dt * (ended ? 4 : 1.2)) { const s = order.findLast(x => x.state === 2); if (s) spawnCar(s, true); }
      }
      // Carros com reserva de espaço: cada um ocupa o corpo (3,5 m) e, para andar, reserva o trecho do caminho logo à
      // frente. Ninguém entra em espaço ocupado ou já reservado: não há como dois carros se sobreporem. O mais antigo
      // reserva primeiro (prioridade de quem chegou antes no cruzamento e na manobra); faixas separadas de ida e volta.
      const HALF = carHalf, CLEAR = 1.55 * k;
      const bodies = cars.map(c => body(c));
      const claims = new Map();
      const hits = (pts, skip, clear = CLEAR, bodiesOnly = false) => {
        for (let i = 0; i < cars.length; i++) { if (cars[i] === skip) continue; const [a0, a1] = bodies[i]; for (const p of pts) if (segDist2(p, a0, a1) < clear * clear) return cars[i]; }
        if (bodiesOnly) return null;
        // reservas de todos (a deste quadro de quem já andou, a do quadro anterior de quem ainda não andou)
        for (const o of cars) { if (o === skip) continue; const cl = claims.get(o) || o.claim || []; for (const p of pts) for (const q of cl) { const dx = p[0] - q[0], dy = p[1] - q[1]; if (dx * dx + dy * dy < CLEAR * CLEAR) return o; } }
        return null;
      };
      for (const c of cars) {
        const man = c.out ? c.seg === 0 : c.seg === c.path.length - 2, onRoad = c.out ? c.seg === c.path.length - 2 : c.seg === 0;
        const speed = DRIVE * (man ? .45 : onRoad ? 1.6 : 1), look = HALF + 1.2 * k + speed * dt * 2;
        const ahead = along(c, HALF * .6, look);
        let blocker = hits(ahead, c);
        // impasse mútuo no cruzamento (um esperando o outro): o mais antigo passa raspando, com folga menor
        // (depois de liberado, continua passando até sair do impasse, sem esperar de novo a cada passo)
        if (blocker && (c.squeeze === blocker || (blocker.blocker === c && c.wait > 1 && c.id < blocker.id)) && !hits(along(c, HALF * .6, look, false), c, .55 * k, true)) { c.squeeze = blocker; blocker = null; }
        else if (!blocker) c.squeeze = null;
        c.blocker = blocker;
        // pedestre na frente: espera um pouco (quem está a pé abre caminho, ver abaixo)
        c.yield = false;
        if (!blocker && (c.walkWait || 0) < 2) for (const w of walkers) { if (ahead.some(p => { const dx = w.x - p[0], dy = w.y - p[1]; return dx * dx + dy * dy < .81 * k * k; })) { c.yield = true; break; } }
        c.walkWait = c.yield ? (c.walkWait || 0) + dt : 0;
        c.stopped = Boolean(blocker) || c.yield;
        // impasse: quem está saindo da vaga e travou com um carro do corredor (um esperando o outro) volta de ré para
        // a vaga e deixa o corredor livre; tenta de novo depois que o outro passar
        if (blocker && c.out && c.seg === 0 && blocker.blocker === c && c.wait > .4) c.backoff = 2.5;
        if (c.backoff > 0) {
          const [sx, sy] = c.path[0], dx = sx - c.x, dy = sy - c.y, d = Math.hypot(dx, dy);
          if (d > .01) { const st = Math.min(d, DRIVE * .35 * dt); c.x += dx / d * st; c.y += dy / d * st; }
          else c.backoff -= dt;
          c.wait += dt * .1; c.stopped = true; c.claim = []; claims.set(c, c.claim); continue;
        }
        if (c.stopped) { c.wait += dt; c.claim = []; claims.set(c, c.claim); continue; }
        c.wait = 0;
        c.claim = ahead; claims.set(c, ahead);
        advance(c, speed * dt);
      }
      for (let i = cars.length - 1; i >= 0; i--) {
        const c = cars[i];
        if (c.seg >= c.path.length - 1) {
          cars.splice(i, 1); sim.version++;
          if (c.out) c.slot.state = 0;
          else {
            c.slot.state = 2;
            // os ocupantes descem e vão para o portão
            if (!ended && leaving < .05) for (let n = 0; n < 1 + (r() < .6); n++) walkerTo(c.slot.x, c.slot.y + (n - .5) * .8, nearestGate(c.slot.x, c.slot.y), 'in');
          }
        }
      }
      // fim de jogo: quem sai do estádio vai para o carro, para o ônibus ou para o metrô
      if ((ended || leaving > .05) && walkers.length < MAX_WALKERS && r() < dt * (ended ? 6 : 2) * clamp(leaving + .2, 0, 1)) {
        const g = lay.gates[Math.floor(r() * lay.gates.length)], mine = slots.filter(x => x.dir === (g.side === 2 ? 1 : -1) && x.state === 2), s = mine[Math.floor(r() * mine.length)];
        if (s) walkerTo(g.x, g.y + (r() - .5) * 3, { x: s.x, y: s.y }, 'out');
      }
      // antes do jogo e no começo: torcedores chegando a pé (metrô, ônibus, bairro) e fila nos portões
      if (!ended && minute < 30 && walkers.length < MAX_WALKERS && r() < dt * 3 * occ * clamp(cap / 30000, .4, 1.5) * (minute < 10 ? 1 : .35)) {
        const from = lay.metro && r() < .4 ? { x: lay.metro.x - 3 * k, y: lay.metro.stop + (r() - .5) * 6 } : lay.lots.length ? { x: lay.lots[Math.floor(r() * lay.lots.length)].x0, y: 4 + r() * 60 } : { x: r() < .5 ? -lay.plaza * k : 105 + lay.plaza * k, y: r() * 68 };
        walkerTo(from.x, from.y, nearestGate(from.x, from.y), 'in');
      }
      // pedestres: andam, mantêm distância (grade espacial), fazem as paradas do roteiro (guichê, lanchonete, mesa) e
      // a fila da catraca; a fila anda no ritmo do atendimento de cada ponto
      const cell = 2, grid = new Map(), key = (x, y) => Math.floor(x / cell) + ',' + Math.floor(y / cell);
      for (const w of walkers) { const kk = key(w.x, w.y); (grid.get(kk) || grid.set(kk, []).get(kk)).push(w); }
      const alive = new Set(walkers);
      for (const p of points) { if (p.q.length && !alive.has(p.q[0])) p.timer = 0; p.q = p.q.filter(w => alive.has(w)); p.spin = Math.max(0, (p.spin || 0) - dt * 2.5); }
      for (const w of walkers) {
        w.t += dt;
        const st = w.plan[0];
        let tx, ty, slow = 1;
        if (w.through) { tx = w.through.x; ty = w.through.y; slow = .8; }
        else if (!st) { w.done = true; continue; }
        else if (st.points) { // fila: cada um atrás do anterior, saindo do ponto de atendimento para fora
          const qp = w.qp;
          if (qp) { const idx = qp.q.indexOf(w); tx = qp.x + qp.out * (.55 + idx * .72) * k; ty = qp.y + Math.sin(idx * 1.7 + w.t * .2) * .12 * k; if (idx > 0) slow = .4; }
          else {
            const near = st.points.reduce((a, b) => Math.hypot(b.x - w.x, b.y - w.y) < Math.hypot(a.x - w.x, a.y - w.y) ? b : a);
            tx = near.x + near.out * 1.5 * k; ty = near.y;
            if (Math.hypot(tx - w.x, ty - w.y) < (5 + near.q.length * .72) * k) { const best = st.points.reduce((a, b) => b.q.length < a.q.length ? b : a); best.q.push(w); w.qp = best; }
          }
        } else { tx = st.x; ty = st.y; } // ponto simples (mesa da lanchonete, vaga do carro)
        let dx = tx - w.x, dy = ty - w.y, d = Math.hypot(dx, dy);
        // separação de quem está perto (na fila, só de quem não é da mesma fila)
        let sx = 0, sy = 0;
        const cx = Math.floor(w.x / cell), cy = Math.floor(w.y / cell);
        for (let ix = -1; ix <= 1; ix++) for (let iy = -1; iy <= 1; iy++) for (const o of grid.get((cx + ix) + ',' + (cy + iy)) || []) {
          if (o === w || (w.qp && o.qp === w.qp)) continue; const ox = w.x - o.x, oy = w.y - o.y, od = Math.hypot(ox, oy);
          if (od < .6 && od > 1e-4) { sx += ox / od * (.6 - od); sy += oy / od * (.6 - od); }
        }
        // bilheteria e lanchonete são construções: ninguém passa por dentro
        for (const b of lay.blocks) if (w.x > b.x0 && w.x < b.x1 && w.y > b.y0 && w.y < b.y1) {
          const ex = Math.min(w.x - b.x0, b.x1 - w.x), ey = Math.min(w.y - b.y0, b.y1 - w.y);
          if (ex < ey) sx += (w.x - b.x0 < b.x1 - w.x ? -1 : 1) * 2.5; else sy += (w.y - b.y0 < b.y1 - w.y ? -1 : 1) * 2.5;
        }
        // não atravessa na frente de carro andando; carro parado esperando: contorna (sai da frente)
        let stop = false;
        for (const c of cars) {
          const cd = Math.hypot(c.x - w.x, c.y - w.y);
          if (cd < 3 * k && !c.stopped) { const toCar = (c.x - w.x) * dx + (c.y - w.y) * dy; if (toCar > 0) { stop = true; break; } }
          if (cd < 2.2 * k && cd > 1e-4) { sx += (w.x - c.x) / cd * 1.4; sy += (w.y - c.y) / cd * 1.4; }
        }
        const v0 = stop ? 0 : w.speed * slow;
        const step = Math.min(d, v0 * dt);
        let nx = w.x + (d ? dx / d * step : 0) + sx * dt * 2, ny = w.y + (d ? dy / d * step : 0) + sy * dt * 2;
        if (!insideStadium(lay, nx, ny) || insideStadium(lay, w.x, w.y)) { w.x = nx; w.y = ny; }
        else { // desliza pela borda do estádio em vez de entrar
          const ang = Math.atan2(dy, dx) + Math.PI / 2; nx = w.x + Math.cos(ang) * step * .5; ny = w.y + Math.sin(ang) * step * .5; if (!insideStadium(lay, nx, ny)) { w.x = nx; w.y = ny; }
        }
        w.moving = step > 1e-3;
        // passou a catraca: some pelo portão (entrou no estádio)
        if (w.through) { if (Math.hypot(tx - w.x, ty - w.y) < .3 * k) { w.done = true; sim.entered++; } continue; }
        // parada simples: chegou; espera o tempo de ficar (comendo, conversando) e segue o roteiro
        if (!st.points && d < .4 * k) { w.stay = (w.stay || 0) + dt; if (w.stay >= (st.stay || 0)) { w.plan.shift(); w.stay = 0; } }
      }
      // atendimento: o primeiro da fila, já no balcão, é atendido no tempo do ponto; catraca gira e ele passa
      for (const p of points) {
        const w = p.q[0];
        if (!w || Math.hypot(w.x - (p.x + p.out * .55 * k), w.y - p.y) > .9 * k) continue;
        p.timer += dt;
        if (p.timer < p.svc) continue;
        p.timer = 0; p.q.shift(); w.qp = null; w.plan.shift();
        if (p.kind === 'catraca') { p.spin = 1; sim.passed++; w.through = { x: p.gate.x, y: p.y }; }
        else if (p.kind === 'guiche') sim.tickets++;
        else sim.meals++;
      }
      for (let i = walkers.length - 1; i >= 0; i--) if (walkers[i].done || walkers[i].t > 240) walkers.splice(i, 1);
      // viatura em patrulha: vai e volta pela rua, luzes girando
      const pc = sim.police;
      if (pc) {
        pc.light += dt;
        const ahead = cars.some(c => Math.abs(c.x - pc.x) < 1.6 * k && (c.y - pc.y) * Math.sign(pc.vy) > 0 && Math.abs(c.y - pc.y) < GAP);
        if (!ahead) pc.y += pc.vy * dt;
        if (pc.y > 96 || pc.y < -6) { pc.vy = -pc.vy; pc.y = clamp(pc.y, -6, 96); pc.x = patrolLot.road + (pc.vy > 0 ? 1.1 : -1.1) * k; }
        pc.heading = pc.vy > 0 ? Math.PI / 2 : -Math.PI / 2;
      }
      // metrô: um trem a cada 45 s, para 8 s na estação
      if (lay.metro) {
        if (!trains.length && (sim.t % 45) < dt) trains.push({ y: lay.metro.y0, wait: 0 });
        for (const t of trains) {
          const speed = 16, stopY = lay.metro.stop;
          if (t.wait > 0) { t.wait -= dt; if (t.wait <= 0) t.wait = -1; continue; }
          const before = t.y; t.y += speed * dt;
          if (t.wait === 0 && before < stopY && t.y >= stopY) { t.y = stopY; t.wait = 8; }
        }
        for (let i = trains.length - 1; i >= 0; i--) if (trains[i].y > lay.metro.y1) trains.splice(i, 1);
      }
    }
    // quem chegou cedo já está nas filas quando a transmissão começa (catracas, guichês, balcões e mesas)
    {
      const crowd = clamp(occ * clamp(cap / 30000, .5, 1.4), .2, 1.3), fill = (p, n) => {
        for (let i = 0; i < n && walkers.length < MAX_WALKERS; i++) {
          const x = p.x + p.out * (.55 + p.q.length * .72) * k, y = p.y;
          const plan = p.kind === 'catraca' ? [{ points: p.gate.lanes }] : p.kind === 'guiche' ? [{ points: p.booth.windows }, { points: nearestGate(x, y).lanes }] : [{ points: p.snack.counters }, { x: p.snack.tables[i % 3].x, y: p.snack.tables[i % 3].y, stay: 3 + r() * 4 }, { points: nearestGate(x, y).lanes }];
          const w = { x, y, plan, kind: 'in', speed: WALK * (.8 + r() * .45), color: r() < .7 ? opts.home : r() < .5 ? '#f1f1ee' : opts.away || '#24262b', t: r() * 20, qp: p, through: null };
          walkers.push(w); p.q.push(w);
        }
      };
      for (const p of points) fill(p, Math.round((p.kind === 'catraca' ? 2 + r() * 6 : p.kind === 'guiche' ? 1 + r() * 4 : r() * 3) * crowd * MAX_WALKERS / 160));
      for (const sn of lay.snacks || []) for (const tb of sn.tables) if (r() < .7 * crowd && walkers.length < MAX_WALKERS) walkers.push({ x: tb.x + (r() - .5) * .8 * k, y: tb.y + (r() - .5) * .8 * k, plan: [{ x: tb.x, y: tb.y, stay: 4 + r() * 10 }, { points: nearestGate(tb.x, tb.y).lanes }], kind: 'in', speed: WALK, color: r() < .7 ? opts.home : opts.away || '#24262b', t: r() * 20, qp: null, through: null });
    }
    sim.update = update;
    return sim;
  }
  return { SURROUNDINGS, ROOFS, spec, pick, layout, createSim, insideStadium, hash };
})();
if (typeof module !== 'undefined') module.exports = globalThis.LivingWorld;
