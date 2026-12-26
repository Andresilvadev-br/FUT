// GERADO por tools/bundle-motor.mjs a partir de vendor/brasfc-motor (motor do BRASFC original). Não edite.
var BRASFC_MOTOR = (() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __defNormalProp = (obj, key, value) => key in obj ? __defProp(obj, key, { enumerable: true, configurable: true, writable: true, value }) : obj[key] = value;
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);
  var __publicField = (obj, key, value) => __defNormalProp(obj, typeof key !== "symbol" ? key + "" : key, value);

  // vendor/brasfc-motor/index.ts
  var index_exports = {};
  __export(index_exports, {
    ALL_ATTRIBUTES: () => ALL_ATTRIBUTES,
    ATTRIBUTE_LABELS: () => ATTRIBUTE_LABELS,
    COACH_PROFILES: () => COACH_PROFILES,
    DEFAULT_ROLE: () => DEFAULT_ROLE,
    DEFAULT_RULES: () => DEFAULT_RULES,
    ENGINE_VERSION: () => ENGINE_VERSION,
    FORMATIONS: () => FORMATIONS,
    FORMATION_IDS: () => FORMATION_IDS,
    FastMatch: () => FastMatch,
    GOALKEEPING: () => GOALKEEPING,
    HALF_LENGTH_TICKS: () => HALF_LENGTH_TICKS,
    INSTRUCTION_KEYS: () => INSTRUCTION_KEYS,
    INSTRUCTION_LABELS: () => INSTRUCTION_LABELS,
    LEVEL_REFERENCE: () => LEVEL_REFERENCE,
    MATCH_BENCH_SIZE: () => MATCH_BENCH_SIZE,
    MENTAL: () => MENTAL,
    MENTALITIES: () => MENTALITIES,
    MENTALITY_LABELS: () => MENTALITY_LABELS,
    Match: () => Match,
    PHYSICAL: () => PHYSICAL,
    PITCH: () => PITCH,
    PLAYER_ORDERS: () => PLAYER_ORDERS,
    POSITIONS: () => POSITIONS,
    POSITION_INFO: () => POSITION_INFO,
    QUICK_MODEL: () => QUICK_MODEL,
    ROLES: () => ROLES,
    STYLES: () => STYLES,
    STYLE_LABELS: () => STYLE_LABELS,
    TAKER_SCORE: () => TAKER_SCORE,
    TECHNICAL: () => TECHNICAL,
    autoLineup: () => autoLineup,
    averageOf: () => averageOf,
    bestBench: () => bestBench,
    bestEleven: () => bestEleven,
    buildTeamSetup: () => buildTeamSetup,
    computeOverall: () => computeOverall,
    computeResult: () => computeResult,
    createRng: () => createRng,
    deriveSeed: () => deriveSeed,
    engineFamiliarity: () => engineFamiliarity,
    fitsOrder: () => fitsOrder,
    generateAttributes: () => generateAttributes,
    hashString: () => hashString,
    initialTacticalState: () => initialTacticalState,
    isPlayerOrder: () => isPlayerOrder,
    learnFromMatch: () => learnFromMatch,
    level5: () => level5,
    lineupScore: () => lineupScore,
    loadAdjustedPlan: () => loadAdjustedPlan,
    matchEngineRules: () => matchEngineRules,
    matchLevelShift: () => matchLevelShift,
    narrate: () => narrate,
    optionIndex: () => optionIndex,
    overridesOf: () => overridesOf,
    paramsFromInstructions: () => paramsFromInstructions,
    penaltyShootout: () => penaltyShootout,
    planAgainst: () => planAgainst,
    playerStatsFromEvents: () => playerStatsFromEvents,
    positionExecution: () => positionExecution,
    positionFit: () => positionFit,
    possessionPct: () => possessionPct,
    presetInstructions: () => presetInstructions,
    quickMatch: () => quickMatch,
    rate: () => rate,
    recommendRoles: () => recommendRoles,
    roleCompatibility: () => roleCompatibility,
    roleGroup: () => roleGroup,
    sanitizeInstructions: () => sanitizeInstructions,
    sanitizeTacticalState: () => sanitizeTacticalState,
    shootoutFromPlayers: () => shootoutFromPlayers,
    simulateFastModel: () => simulateFastModel,
    simulateMatch: () => simulateMatch,
    slotFit: () => slotFit,
    slotValue: () => slotValue,
    syncSquad: () => syncSquad,
    takerOf: () => takerOf,
    teamMastery: () => teamMastery,
    teamStatsFromEvents: () => teamStatsFromEvents,
    toEnginePlayer: () => toEnginePlayer,
    valueAt: () => valueAt
  });

  // vendor/brasfc-motor/lib/engine/roles.ts
  var B = { shoot: 1, dribble: 1, cross: 1, progress: 1, safe: 1, run: 1 };
  var ROLES = {
    "gk-tradicional": { id: "gk-tradicional", label: "Goleiro tradicional", positions: ["GOL"], key: { reflexos: 3, posicionamentoGol: 3, defesa: 2, jogoAereo: 1 }, space: { attack: 0, defend: 0, narrow: 0 }, bias: { ...B, safe: 1.2 }, summary: "Fica sob as traves e prioriza a defesa.", risk: "Pouco ajuda contra bolas nas costas da defesa." },
    "gk-libero": { id: "gk-libero", label: "Goleiro-líbero", positions: ["GOL"], key: { saidas: 3, reposicao: 2, passe: 2, velocidade: 1, decisoes: 1 }, space: { attack: 9, defend: 5, narrow: 0 }, bias: { ...B, progress: 1.2 }, summary: "Joga adiantado, corta lançamentos e participa da saída.", risk: "Fica exposto a chutes de longe e erros na saída." },
    "zag-tradicional": { id: "zag-tradicional", label: "Zagueiro tradicional", positions: ["ZAG"], key: { desarme: 3, cabeceio: 2, posicionamento: 2, forca: 2 }, space: { attack: -2, defend: -1, narrow: 0 }, bias: { ...B, safe: 1.3, progress: 0.8, dribble: 0.6 }, summary: "Protege a área, ganha pelo alto e joga simples.", risk: "Contribui pouco para a construção." },
    "zag-construtor": { id: "zag-construtor", label: "Zagueiro construtor", positions: ["ZAG"], key: { passe: 3, visao: 2, compostura: 2, desarme: 2 }, space: { attack: 2, defend: 0, narrow: 0 }, bias: { ...B, progress: 1.25, safe: 0.95 }, summary: "Inicia jogadas com passes verticais.", risk: "Uma perda na saída vira chance clara do rival." },
    "lat-defensivo": { id: "lat-defensivo", label: "Lateral defensivo", positions: ["LD", "LE"], key: { desarme: 3, posicionamento: 2, velocidade: 1, concentracao: 1 }, space: { attack: -6, defend: -1, narrow: 2 }, bias: { ...B, cross: 0.7, safe: 1.2 }, summary: "Fica atrás e fecha o corredor.", risk: "O time perde amplitude no ataque." },
    "lat-ofensivo": { id: "lat-ofensivo", label: "Lateral ofensivo", positions: ["LD", "LE"], key: { cruzamento: 3, velocidade: 2, resistencia: 2, drible: 1 }, space: { attack: 6, defend: 0, narrow: 0 }, bias: { ...B, cross: 1.3, progress: 1.15 }, summary: "Apoia, cruza e dá amplitude.", risk: "Deixa espaço nas costas para o contra-ataque." },
    ala: { id: "ala", label: "Ala", positions: ["LD", "LE"], key: { resistencia: 3, velocidade: 2, cruzamento: 2, drible: 1 }, space: { attack: 11, defend: 2, narrow: -1 }, bias: { ...B, cross: 1.35, dribble: 1.15, progress: 1.2 }, summary: "Ocupa todo o corredor, quase como ponta.", risk: "Cansa rápido e expõe a defesa." },
    "vol-marcador": { id: "vol-marcador", label: "Volante marcador", positions: ["VOL", "MC"], key: { desarme: 3, posicionamento: 2, antecipacao: 2, resistencia: 1 }, space: { attack: -5, defend: -2, narrow: 3 }, bias: { ...B, safe: 1.3, progress: 0.85, shoot: 0.5, dribble: 0.6 }, summary: "Protege a zaga e rouba bolas.", risk: "Pouca criação a partir do meio." },
    "vol-construtor": { id: "vol-construtor", label: "Organizador recuado", positions: ["VOL", "MC"], key: { passe: 3, visao: 3, compostura: 2, decisoes: 1 }, space: { attack: -3, defend: -1, narrow: 3 }, bias: { ...B, progress: 1.25, shoot: 0.6 }, summary: "Dita o ritmo de trás com passes longos e verticais.", risk: "Marcado de perto, a saída trava." },
    "mc-organizador": { id: "mc-organizador", label: "Construtor", positions: ["MC", "VOL", "MEI"], key: { passe: 3, visao: 2, tecnica: 2, decisoes: 2 }, space: { attack: 0, defend: 0, narrow: 2 }, bias: { ...B, progress: 1.15, safe: 1.05 }, summary: "Faz a bola circular e liga defesa e ataque.", risk: "Pouca chegada à área." },
    "mc-area-a-area": { id: "mc-area-a-area", label: "Área a área", positions: ["MC"], key: { resistencia: 3, desarme: 1, passe: 1, finalizacao: 1, trabalhoEquipe: 2 }, space: { attack: 5, defend: -1, narrow: 0 }, bias: { ...B, shoot: 1.15, run: 1.2 }, summary: "Defende e chega à área adversária.", risk: "Cansa e pode deixar o meio desprotegido." },
    "mc-infiltrador": { id: "mc-infiltrador", label: "Meia infiltrador", positions: ["MC", "MEI"], key: { antecipacao: 3, finalizacao: 2, velocidade: 1, compostura: 1 }, space: { attack: 9, defend: 1, narrow: 2 }, bias: { ...B, shoot: 1.3, run: 1.4, safe: 0.9 }, summary: "Entra na área vindo de trás.", risk: "Abre um buraco no meio quando o time perde a bola." },
    "mei-armador": { id: "mei-armador", label: "Armador avançado", positions: ["MEI", "MC"], key: { visao: 3, passe: 3, tecnica: 2, drible: 1 }, space: { attack: 2, defend: 1, narrow: 3 }, bias: { ...B, progress: 1.3, shoot: 0.9 }, summary: "Cria as chances entre as linhas.", risk: "Marca pouco." },
    "mei-infiltrador": { id: "mei-infiltrador", label: "Meia-atacante infiltrador", positions: ["MEI"], key: { antecipacao: 3, finalizacao: 2, drible: 1, aceleracao: 1 }, space: { attack: 7, defend: 2, narrow: 2 }, bias: { ...B, shoot: 1.35, run: 1.4 }, summary: "Ataca o espaço como um segundo atacante.", risk: "Some da construção." },
    "pt-classico": { id: "pt-classico", label: "Ponta clássico", positions: ["PD", "PE"], key: { cruzamento: 3, velocidade: 2, drible: 2 }, space: { attack: 2, defend: 0, narrow: -3 }, bias: { ...B, cross: 1.4, dribble: 1.1, shoot: 0.85 }, summary: "Fica aberto, vai à linha de fundo e cruza.", risk: "Depende de gente na área." },
    "pt-invertido": { id: "pt-invertido", label: "Ponta invertido", positions: ["PD", "PE"], key: { drible: 3, finalizacao: 2, tecnica: 2, aceleracao: 1 }, space: { attack: 2, defend: 0, narrow: 7 }, bias: { ...B, shoot: 1.3, dribble: 1.2, cross: 0.6 }, summary: "Corta para dentro e finaliza com a perna boa.", risk: "Precisa do lateral para dar amplitude." },
    "pt-interior": { id: "pt-interior", label: "Atacante interior", positions: ["PD", "PE", "MEI"], key: { finalizacao: 3, antecipacao: 2, velocidade: 2 }, space: { attack: 6, defend: 1, narrow: 9 }, bias: { ...B, shoot: 1.35, run: 1.35, cross: 0.5 }, summary: "Ataca a área pela diagonal.", risk: "Some do corredor e o time fica estreito." },
    "ata-referencia": { id: "ata-referencia", label: "Centroavante de referência", positions: ["ATA"], key: { cabeceio: 3, forca: 3, finalizacao: 2, dominio: 1 }, space: { attack: 1, defend: 2, narrow: 3 }, bias: { ...B, run: 0.7, shoot: 1.1, safe: 1.1 }, summary: "Segura a bola, briga pelo alto e finaliza na área.", risk: "Pouco útil contra linhas altas e rápidas." },
    "ata-movel": { id: "ata-movel", label: "Atacante móvel", positions: ["ATA"], key: { velocidade: 3, antecipacao: 2, finalizacao: 2, aceleracao: 1 }, space: { attack: 3, defend: 1, narrow: 0 }, bias: { ...B, run: 1.45, dribble: 1.1 }, summary: "Ataca a profundidade e se movimenta muito.", risk: "Contra bloco baixo, falta espaço e sobra impedimento." },
    "ata-falso9": { id: "ata-falso9", label: "Falso 9", positions: ["ATA", "MEI"], key: { visao: 3, passe: 2, tecnica: 2, drible: 2 }, space: { attack: -7, defend: 0, narrow: 2 }, bias: { ...B, progress: 1.25, run: 0.5, shoot: 0.85 }, summary: "Recua para criar e arrasta os zagueiros.", risk: "Sem ninguém atacando a área, falta finalizador." }
  };
  var ROLE_IDS = Object.keys(ROLES);
  var DEFAULT_ROLE = {
    GOL: "gk-tradicional",
    ZAG: "zag-tradicional",
    LD: "lat-ofensivo",
    LE: "lat-ofensivo",
    VOL: "vol-marcador",
    MC: "mc-organizador",
    MEI: "mei-armador",
    PD: "pt-invertido",
    PE: "pt-invertido",
    ATA: "ata-referencia"
  };
  function defaultRoleForSlot(shape, i) {
    const pos = shape[i].position;
    if (pos === "ATA" && shape.slice(0, i).some((s) => s.position === "ATA")) return "ata-movel";
    if ((pos === "LD" || pos === "LE") && shape.filter((s) => s.position === "ZAG").length === 3) return "ala";
    if (pos === "MC" && !shape.some((s) => s.position === "PD" || s.position === "PE") && !shape.slice(0, i).some((s) => s.position === "MC")) return "mc-area-a-area";
    return DEFAULT_ROLE[pos];
  }
  function rolesFor(position) {
    return ROLE_IDS.map((id) => ROLES[id]).filter((r) => r.positions.includes(position));
  }
  function roleCompatibility(attrs, role, slotPosition) {
    const def = ROLES[role];
    let sum = 0;
    let w = 0;
    for (const [k, wt] of Object.entries(def.key)) {
      sum += attrs[k] * wt;
      w += wt;
    }
    const keyAvg = sum / Math.max(1, w);
    let score = 50 + (keyAvg - 60) * 1.6;
    if (slotPosition && !def.positions.includes(slotPosition)) score -= 25;
    return Math.max(0, Math.min(100, Math.round(score)));
  }
  function recommendRoles(attrs, position) {
    return rolesFor(position).map((role) => {
      const strongest = Object.keys(role.key).sort((a, b) => attrs[b] - attrs[a]).slice(0, 2);
      return { role, score: roleCompatibility(attrs, role.id, position), reason: strongest.map((k) => `${k} ${attrs[k]}`).join(", ") };
    }).sort((a, b) => b.score - a.score);
  }

  // vendor/brasfc-motor/lib/domain/positions.ts
  var POSITIONS = ["GOL", "LD", "ZAG", "LE", "VOL", "MC", "MEI", "PD", "PE", "ATA"];
  var POSITION_INFO = {
    GOL: { label: "Goleiro", sector: "goleiro" },
    LD: { label: "Lateral direito", sector: "defesa" },
    ZAG: { label: "Zagueiro", sector: "defesa" },
    LE: { label: "Lateral esquerdo", sector: "defesa" },
    VOL: { label: "Volante", sector: "meio" },
    MC: { label: "Meio-campista", sector: "meio" },
    MEI: { label: "Meia ofensivo", sector: "meio" },
    PD: { label: "Ponta direita", sector: "ataque" },
    PE: { label: "Ponta esquerda", sector: "ataque" },
    ATA: { label: "Atacante", sector: "ataque" }
  };
  var RELATED = {
    GOL: [],
    LD: ["ZAG", "PD"],
    ZAG: ["VOL", "LD", "LE"],
    LE: ["ZAG", "PE"],
    VOL: ["MC", "ZAG"],
    MC: ["VOL", "MEI"],
    MEI: ["MC", "PD", "PE", "ATA"],
    PD: ["PE", "MEI", "ATA"],
    PE: ["PD", "MEI", "ATA"],
    ATA: ["PD", "PE", "MEI"]
  };
  function positionFit(natural, slot) {
    if (natural === slot) return 1;
    if (RELATED[natural].includes(slot)) return 0.6;
    return 0.2;
  }

  // vendor/brasfc-motor/lib/domain/player-orders.ts
  var PLAYER_ORDERS = {
    profundidade: { label: "Atacar profundidade", positions: ["ATA", "PD", "PE", "MEI"], attack: 7, defend: 0, width: 0 },
    aproximar: { label: "Aproximar na construção", positions: ["ATA", "PD", "PE", "MEI", "MC", "VOL"], attack: -6, defend: 0, width: -0.18 },
    amplitude: { label: "Manter amplitude", positions: ["PD", "PE", "MEI", "LD", "LE"], attack: 0, defend: 0, width: 0.28 },
    cobertura: { label: "Proteger o centro", positions: ["MC", "VOL", "ZAG", "LD", "LE"], attack: -4, defend: -4, width: -0.29 },
    ultrapassar: { label: "Ultrapassar por fora", positions: ["LD", "LE"], attack: 7, defend: 0, width: 0.22 },
    marcacao: { label: "Antecipar a marcação", positions: ["ZAG", "VOL"], attack: 0, defend: 4, width: -0.1 },
    adiantado: { label: "Adiantar a cobertura", positions: ["GOL"], attack: 4, defend: 2, width: 0 },
    conservador: { label: "Proteger a meta", positions: ["GOL"], attack: -3, defend: -3, width: 0 }
  };
  function isPlayerOrder(value) {
    return typeof value === "string" && Object.hasOwn(PLAYER_ORDERS, value);
  }
  function fitsOrder(value, position) {
    return PLAYER_ORDERS[value].positions.includes(position);
  }
  function sanitizeOrders(raw, squad) {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return;
    const source = raw;
    const entries = squad.flatMap(({ id, position }) => {
      const value = Object.hasOwn(source, id) ? source[id] : void 0;
      return isPlayerOrder(value) && fitsOrder(value, position) ? [[id, value]] : [];
    });
    return entries.length ? Object.fromEntries(entries) : void 0;
  }
  function sanitizeCaptains(raw, squad) {
    if (!Array.isArray(raw)) return;
    const ids = new Set(squad.map(({ id }) => id));
    const result = [...new Set(raw.filter((id) => typeof id === "string" && ids.has(id)))].slice(0, 11);
    return result.length ? result : void 0;
  }

  // vendor/brasfc-motor/lib/engine/tactics.ts
  var MENTALITY = {
    defensiva: { defLine: 30, blockLength: 32, progressWeight: 0.9, safetyWeight: 1.15, shotThreshold: 0.122, support: 0.3, boxDefense: 1.45, counterBoost: 0.5 },
    cautelosa: { defLine: 30.5, blockLength: 36, progressWeight: 0.95, safetyWeight: 1.07, shotThreshold: 0.117, support: 0.4, boxDefense: 1.2, counterBoost: 0.25 },
    equilibrada: { defLine: 31, blockLength: 40, progressWeight: 1, safetyWeight: 1, shotThreshold: 0.112, support: 0.5 },
    ofensiva: { defLine: 33, blockLength: 42, progressWeight: 1.08, safetyWeight: 0.92, shotThreshold: 0.107, support: 0.62, boxDefense: 0.92, fatigueCost: 0.02 },
    "muito-ofensiva": { defLine: 35, blockLength: 44, progressWeight: 1.15, safetyWeight: 0.85, shotThreshold: 0.102, support: 0.75, boxDefense: 0.84, fatigueCost: 0.035 }
  };
  var STYLE = {
    posse: { shortBias: 0.6, longBias: -0.4, tempo: 2.3, safetyWeight: 1.08, progressWeight: 0.12, width: 1, passAccuracy: 1.05, boxDefense: 1.1 },
    "tiki-taka": { shortBias: 1, longBias: -0.8, tempo: 1.8, safetyWeight: 1.15, width: 0.9, pressDistance: 14, pressers: 2, fatigueCost: 0.055, passAccuracy: 0.98, boxDefense: 0.95 },
    "contra-ataque": { counterBoost: 1, longBias: 0.3, tempo: 2.1, width: 0.95, defLine: -1, passAccuracy: 0.98 },
    "bola-longa": { longBias: 1, shortBias: -0.5, tempo: 1.8, progressWeight: 0.3, passAccuracy: 0.96 },
    laterais: { wideBias: 0.8, width: 1.15, tempo: 2.2, boxDefense: 0.95 },
    pressao: { pressDistance: 20, pressers: 3, fatigueCost: 0.055, defLine: 2 },
    vertical: { progressWeight: 0.15, tempo: 1.9, shortBias: -0.1, longBias: 0.2, passAccuracy: 0.98, boxDefense: 1.05 }
  };
  var BASE = {
    defLine: 31,
    blockLength: 40,
    width: 1,
    pressDistance: 11,
    pressers: 1,
    fatigueCost: 0,
    progressWeight: 1,
    safetyWeight: 1,
    shortBias: 0,
    longBias: 0,
    wideBias: 0,
    tempo: 2.6,
    shotThreshold: 0.085,
    support: 0.5,
    counterBoost: 0,
    passAccuracy: 1,
    boxDefense: 1
  };
  function tacticalParams(mentality, style) {
    const m = MENTALITY[mentality];
    const s = STYLE[style];
    const p = { ...BASE, ...m };
    for (const [k, v] of Object.entries(s)) {
      if (k === "defLine") p.defLine += v;
      else if (k === "progressWeight") p.progressWeight += v;
      else if (k === "safetyWeight") p.safetyWeight = (p.safetyWeight + v) / 2;
      else if (k === "boxDefense" || k === "passAccuracy") p[k] *= v;
      else p[k] = v;
    }
    return p;
  }

  // vendor/brasfc-motor/lib/engine/instructions.ts
  var INSTRUCTION_KEYS = [
    "construcao",
    "ritmo",
    "distancia",
    "amplitude",
    "corredor",
    "laterais",
    "passe",
    "abordagem",
    "profundidade",
    "presencaArea",
    "linha",
    "pressao",
    "bloco",
    "compactacao",
    "marcacao",
    "agressividade",
    "aoRecuperar",
    "aposPerder"
  ];
  var NEUTRAL = {
    construcao: 2,
    ritmo: 3,
    distancia: 3,
    amplitude: 3,
    corredor: 2,
    laterais: 2,
    passe: 2,
    abordagem: 2,
    profundidade: 3,
    presencaArea: 3,
    linha: 3,
    pressao: 3,
    bloco: 2,
    compactacao: 3,
    marcacao: "zona",
    agressividade: 3,
    aoRecuperar: "equilibrado",
    aposPerder: "equilibrado"
  };
  var MENTALITY_PRESET = {
    defensiva: { linha: 2, bloco: 1, compactacao: 4, presencaArea: 2, laterais: 1, abordagem: 2, pressao: 2 },
    cautelosa: { linha: 2, compactacao: 4, laterais: 1 },
    equilibrada: {},
    ofensiva: { linha: 4, presencaArea: 4, laterais: 3, pressao: 3 },
    "muito-ofensiva": { linha: 5, presencaArea: 5, laterais: 3, pressao: 4, ritmo: 4, profundidade: 4 }
  };
  var STYLE_PRESET = {
    posse: { construcao: 1, ritmo: 2, passe: 1, abordagem: 1, distancia: 2 },
    "tiki-taka": { construcao: 1, ritmo: 4, passe: 1, distancia: 1, abordagem: 1, pressao: 4, aposPerder: "pressionar", amplitude: 2 },
    "contra-ataque": { aoRecuperar: "contra-ataque", abordagem: 3, passe: 2, profundidade: 4, linha: 2 },
    "bola-longa": { construcao: 3, passe: 3, ritmo: 4, profundidade: 4 },
    laterais: { corredor: 3, amplitude: 5, laterais: 3 },
    pressao: { pressao: 5, linha: 4, bloco: 3, aposPerder: "pressionar", agressividade: 4 },
    vertical: { ritmo: 4, abordagem: 3, profundidade: 4 }
  };
  function presetInstructions(mentality, style) {
    return { ...NEUTRAL, ...MENTALITY_PRESET[mentality], ...STYLE_PRESET[style] };
  }
  var LEVEL3_KEYS = ["construcao", "corredor", "laterais", "passe", "abordagem", "bloco"];
  var LEVEL5_KEYS = ["ritmo", "distancia", "amplitude", "profundidade", "presencaArea", "linha", "pressao", "compactacao", "agressividade"];
  function sanitizeInstructions(input, base) {
    const out = { ...base };
    if (!input || typeof input !== "object") return out;
    const raw = input;
    for (const k of LEVEL3_KEYS) if ([1, 2, 3].includes(raw[k])) out[k] = raw[k];
    for (const k of LEVEL5_KEYS) if ([1, 2, 3, 4, 5].includes(raw[k])) out[k] = raw[k];
    if (raw.marcacao === "zona" || raw.marcacao === "individual") out.marcacao = raw.marcacao;
    if (raw.aoRecuperar === "contra-ataque" || raw.aoRecuperar === "equilibrado" || raw.aoRecuperar === "reter") out.aoRecuperar = raw.aoRecuperar;
    if (raw.aposPerder === "pressionar" || raw.aposPerder === "equilibrado" || raw.aposPerder === "recompor") out.aposPerder = raw.aposPerder;
    return out;
  }
  function overridesOf(instr, preset) {
    const out = {};
    for (const k of INSTRUCTION_KEYS) if (instr[k] !== preset[k]) out[k] = instr[k];
    return out;
  }
  function paramsFromInstructions(mentality, style, instr) {
    const base = tacticalParams(mentality, style);
    const preset = presetInstructions(mentality, style);
    const i = instr ?? preset;
    const d = (k) => Number(i[k]) - Number(preset[k]);
    const p = {
      ...base,
      buildDirect: 0,
      runDepth: 0.5,
      boxRunners: 0,
      manMarking: false,
      aggression: 1,
      counterPress: 0,
      retreat: 0.5,
      retain: 0.5,
      spacing: 0
    };
    p.tempo = Math.max(1.2, p.tempo * (1 - d("ritmo") * 0.12));
    p.passAccuracy *= 1 - d("ritmo") * 8e-3;
    p.spacing = d("distancia") * 2.5;
    p.shortBias -= d("distancia") * 0.12;
    p.width = Math.min(1.25, Math.max(0.6, p.width + d("amplitude") * 0.06));
    p.wideBias += d("corredor") * 0.45;
    p.support = Math.min(1, Math.max(0, p.support + d("laterais") * 0.18));
    p.shortBias -= d("passe") * 0.35;
    p.longBias += d("passe") * 0.35;
    p.buildDirect = Math.min(1, Math.max(0, (Number(i.construcao) - 1) / 2));
    p.progressWeight += d("abordagem") * 0.14;
    p.safetyWeight -= d("abordagem") * 0.07;
    p.runDepth = Math.min(1, Math.max(0, 0.5 + d("profundidade") * 0.12));
    p.boxRunners = d("presencaArea") * 0.5;
    p.support = Math.min(1, Math.max(0, p.support + d("presencaArea") * 0.06));
    p.defLine += d("linha") * 2.5 + d("bloco") * 2.5;
    p.pressDistance = Math.max(6, p.pressDistance + d("pressao") * 3 + d("bloco") * 1.5);
    p.pressers = Math.max(1, Math.round(p.pressers + d("pressao") * 0.5));
    p.fatigueCost = Math.max(0, p.fatigueCost + Math.max(0, d("pressao")) * 0.012);
    p.blockLength = Math.max(28, p.blockLength - d("compactacao") * 2.5);
    p.boxDefense *= 1 + d("compactacao") * 0.04;
    p.manMarking = i.marcacao === "individual";
    p.aggression = 1 + (Number(i.agressividade) - 3) * 0.1;
    if (i.aoRecuperar !== preset.aoRecuperar) {
      p.counterBoost = i.aoRecuperar === "contra-ataque" ? 1 : i.aoRecuperar === "reter" ? 0 : 0.3;
    }
    p.retain = i.aoRecuperar === "reter" ? 1 : i.aoRecuperar === "contra-ataque" ? 0 : 0.5;
    p.counterPress = i.aposPerder === "pressionar" ? 6 : 0;
    p.retreat = i.aposPerder === "recompor" ? 1 : i.aposPerder === "pressionar" ? 0.2 : 0.5;
    if (i.aposPerder === "pressionar" && preset.aposPerder !== "pressionar") p.fatigueCost += 0.015;
    return p;
  }
  var INSTRUCTION_LABELS = {
    construcao: { label: "Saída de bola", options: ["Curta", "Mista", "Direta"], group: "ataque", hint: "Curta valoriza goleiro e zagueiros com passe; direta pula a pressão, mas devolve mais bolas." },
    ritmo: { label: "Ritmo", options: ["Cadenciado", "Calmo", "Normal", "Rápido", "Acelerado"], group: "ataque", hint: "Mais rápido chega antes à área, mas erra mais passes." },
    distancia: { label: "Distância entre jogadores", options: ["Muito próximos", "Próximos", "Normal", "Espaçados", "Muito espaçados"], group: "ataque", hint: "Próximos facilitam tabelas; espaçados abrem o campo e alongam os passes." },
    amplitude: { label: "Amplitude", options: ["Muito fechado", "Fechado", "Normal", "Aberto", "Muito aberto"], group: "ataque", hint: "Aberto estica a defesa rival, mas deixa o meio menos povoado." },
    corredor: { label: "Corredor preferido", options: ["Centro", "Misto", "Lados"], group: "ataque", hint: "Pelos lados gera cruzamentos; pelo centro, tabelas e chutes de média distância." },
    laterais: { label: "Laterais", options: ["Contidos", "Equilibrados", "Sempre apoiam"], group: "ataque", hint: "Laterais que apoiam dão amplitude, mas deixam espaço nas costas." },
    passe: { label: "Tipo de passe", options: ["Curto", "Misto", "Longo"], group: "ataque", hint: "Passes longos avançam rápido e erram mais." },
    abordagem: { label: "Abordagem", options: ["Posicional", "Mista", "Transição"], group: "ataque", hint: "Posicional rodeia a defesa; transição ataca enquanto o rival está desorganizado." },
    profundidade: { label: "Movimentos em profundidade", options: ["Raros", "Poucos", "Normais", "Frequentes", "Constantes"], group: "ataque", hint: "Exige atacantes rápidos e inteligentes; contra linha baixa rende pouco e gera impedimentos." },
    presencaArea: { label: "Presença na área", options: ["Mínima", "Pouca", "Normal", "Grande", "Máxima"], group: "ataque", hint: "Mais gente na área ajuda nos cruzamentos e deixa o time exposto na perda." },
    linha: { label: "Linha defensiva", options: ["Muito baixa", "Baixa", "Média", "Alta", "Muito alta"], group: "defesa", hint: "Alta encurta o campo, mas oferece espaço às costas para atacantes rápidos." },
    pressao: { label: "Intensidade de pressão", options: ["Mínima", "Baixa", "Média", "Alta", "Máxima"], group: "defesa", hint: "Recupera a bola mais cedo e cansa mais." },
    bloco: { label: "Bloco", options: ["Baixo", "Médio", "Alto"], group: "defesa", hint: "Onde o time começa a marcar." },
    compactacao: { label: "Compactação", options: ["Solto", "Pouco", "Normal", "Compacto", "Muito compacto"], group: "defesa", hint: "Compacto fecha o meio e a área; o rival encontra espaço pelos lados." },
    marcacao: { label: "Marcação", options: ["Por zona", "Individual"], group: "defesa", hint: "Individual cola nos adversários, mas pode ser arrastada e abrir espaços." },
    agressividade: { label: "Agressividade", options: ["Cautelosa", "Contida", "Normal", "Firme", "Muito agressiva"], group: "defesa", hint: "Ganha mais disputas e comete mais faltas e cartões." },
    aoRecuperar: { label: "Ao recuperar a bola", options: ["Contra-atacar", "Equilibrado", "Manter a posse"], group: "transicao", hint: "Contra-ataque explora a desorganização; manter a posse controla o ritmo." },
    aposPerder: { label: "Ao perder a bola", options: ["Pressionar", "Equilibrado", "Recompor"], group: "transicao", hint: "Pressionar recupera rápido (e cansa); recompor protege a defesa." }
  };
  var ORDER = { marcacao: ["zona", "individual"], aoRecuperar: ["contra-ataque", "equilibrado", "reter"], aposPerder: ["pressionar", "equilibrado", "recompor"] };
  function optionIndex(k, v) {
    return ORDER[k] ? ORDER[k].indexOf(v) : Number(v) - 1;
  }
  function valueAt(k, idx) {
    return ORDER[k] ? ORDER[k][idx] : idx + 1;
  }

  // vendor/brasfc-motor/lib/domain/tactics.ts
  var FORMATIONS = {
    "4-3-3": [
      { position: "GOL", x: 50, y: 92 },
      { position: "LD", x: 84, y: 72 },
      { position: "ZAG", x: 62, y: 76 },
      { position: "ZAG", x: 38, y: 76 },
      { position: "LE", x: 16, y: 72 },
      { position: "VOL", x: 50, y: 58 },
      { position: "MC", x: 70, y: 46 },
      { position: "MC", x: 30, y: 46 },
      { position: "PD", x: 82, y: 24 },
      { position: "ATA", x: 50, y: 16 },
      { position: "PE", x: 18, y: 24 }
    ],
    "4-4-2": [
      { position: "GOL", x: 50, y: 92 },
      { position: "LD", x: 84, y: 72 },
      { position: "ZAG", x: 62, y: 76 },
      { position: "ZAG", x: 38, y: 76 },
      { position: "LE", x: 16, y: 72 },
      { position: "PD", x: 84, y: 44 },
      { position: "MC", x: 61, y: 50 },
      { position: "MC", x: 39, y: 50 },
      { position: "PE", x: 16, y: 44 },
      { position: "ATA", x: 58, y: 17 },
      { position: "ATA", x: 42, y: 27 }
    ],
    "4-2-3-1": [
      { position: "GOL", x: 50, y: 92 },
      { position: "LD", x: 84, y: 72 },
      { position: "ZAG", x: 62, y: 76 },
      { position: "ZAG", x: 38, y: 76 },
      { position: "LE", x: 16, y: 72 },
      { position: "VOL", x: 62, y: 58 },
      { position: "VOL", x: 38, y: 58 },
      { position: "PD", x: 82, y: 34 },
      { position: "MEI", x: 50, y: 36 },
      { position: "PE", x: 18, y: 34 },
      { position: "ATA", x: 50, y: 15 }
    ],
    "3-5-2": [
      { position: "GOL", x: 50, y: 92 },
      { position: "ZAG", x: 72, y: 75 },
      { position: "ZAG", x: 50, y: 78 },
      { position: "ZAG", x: 28, y: 75 },
      { position: "LD", x: 88, y: 48 },
      { position: "VOL", x: 50, y: 58 },
      { position: "MC", x: 67, y: 44 },
      { position: "MC", x: 33, y: 44 },
      { position: "LE", x: 12, y: 48 },
      { position: "ATA", x: 58, y: 17 },
      { position: "ATA", x: 42, y: 27 }
    ],
    "5-3-2": [
      { position: "GOL", x: 50, y: 92 },
      { position: "LD", x: 88, y: 66 },
      { position: "ZAG", x: 69, y: 76 },
      { position: "ZAG", x: 50, y: 78 },
      { position: "ZAG", x: 31, y: 76 },
      { position: "LE", x: 12, y: 66 },
      { position: "MC", x: 70, y: 46 },
      { position: "VOL", x: 50, y: 52 },
      { position: "MC", x: 30, y: 46 },
      { position: "ATA", x: 58, y: 17 },
      { position: "ATA", x: 42, y: 27 }
    ],
    "4-2-2-2": [
      { position: "GOL", x: 50, y: 92 },
      { position: "LD", x: 84, y: 72 },
      { position: "ZAG", x: 62, y: 76 },
      { position: "ZAG", x: 38, y: 76 },
      { position: "LE", x: 16, y: 72 },
      { position: "VOL", x: 62, y: 57 },
      { position: "VOL", x: 38, y: 57 },
      { position: "MEI", x: 74, y: 36 },
      { position: "MEI", x: 26, y: 36 },
      { position: "ATA", x: 58, y: 17 },
      { position: "ATA", x: 42, y: 27 }
    ],
    "3-4-3": [
      { position: "GOL", x: 50, y: 92 },
      { position: "ZAG", x: 72, y: 75 },
      { position: "ZAG", x: 50, y: 78 },
      { position: "ZAG", x: 28, y: 75 },
      { position: "LD", x: 86, y: 50 },
      { position: "MC", x: 61, y: 52 },
      { position: "MC", x: 39, y: 52 },
      { position: "LE", x: 14, y: 50 },
      { position: "PD", x: 78, y: 22 },
      { position: "ATA", x: 50, y: 16 },
      { position: "PE", x: 22, y: 22 }
    ]
  };
  var FORMATION_IDS = Object.keys(FORMATIONS);
  var MENTALITIES = ["defensiva", "cautelosa", "equilibrada", "ofensiva", "muito-ofensiva"];
  var MENTALITY_LABELS = {
    defensiva: "Defensiva",
    cautelosa: "Cautelosa",
    equilibrada: "Equilibrada",
    ofensiva: "Ofensiva",
    "muito-ofensiva": "Muito ofensiva"
  };
  var STYLES = ["posse", "tiki-taka", "contra-ataque", "bola-longa", "laterais", "pressao", "vertical"];
  var STYLE_LABELS = {
    posse: "Posse de bola",
    "tiki-taka": "Tiki-taka",
    "contra-ataque": "Contra-ataque",
    "bola-longa": "Bola longa",
    laterais: "Jogo pelas laterais",
    pressao: "Pressão alta",
    vertical: "Construção vertical"
  };
  var MATCH_BENCH_SIZE = 9;
  function autoLineup(formation, squad) {
    const slots = FORMATIONS[formation];
    const available = new Set(squad.map((p) => p.id));
    const byId = new Map(squad.map((p) => [p.id, p]));
    const order = slots.map((s, i) => i).sort((a, b) => scarcity(slots[a].position) - scarcity(slots[b].position));
    const lineup = new Array(slots.length).fill("");
    for (const i of order) {
      let best = null;
      let bestScore = -Infinity;
      for (const id of available) {
        const p = byId.get(id);
        const fit = Math.max(positionFit(p.position, slots[i].position), p.secondary?.includes(slots[i].position) ? 0.92 : 0);
        const score = fit * 100 + p.overall;
        if (score > bestScore) {
          best = p;
          bestScore = score;
        }
      }
      if (best) {
        lineup[i] = best.id;
        available.delete(best.id);
      }
    }
    return lineup;
  }
  function scarcity(position) {
    return position === "GOL" ? 0 : position === "LD" || position === "LE" ? 1 : 2;
  }

  // vendor/brasfc-motor/lib/domain/lineup-optimizer.ts
  function slotFit(p, slot) {
    if (p.position === slot) return 1;
    if (p.secondary?.includes(slot)) return 0.92;
    return positionFit(p.position, slot);
  }
  function positionExecution(player, slot) {
    return 1 - (1 - slotFit(player, slot)) * 0.3;
  }
  var rolesByPosition = /* @__PURE__ */ new Map();
  var compatibilityByAttributes = /* @__PURE__ */ new WeakMap();
  function positionCompatibility(attributes, position) {
    const immutable = Object.isFrozen(attributes);
    let known = immutable ? compatibilityByAttributes.get(attributes) : void 0;
    const previous = known?.get(position);
    if (previous !== void 0) return previous;
    let roles = rolesByPosition.get(position);
    if (!roles) {
      roles = rolesFor(position);
      rolesByPosition.set(position, roles);
    }
    let best = -Infinity;
    for (const role of roles) best = Math.max(best, roleCompatibility(attributes, role.id, position));
    if (immutable) {
      if (!known) compatibilityByAttributes.set(attributes, known = /* @__PURE__ */ new Map());
      known.set(position, best);
    }
    return best;
  }
  function slotValue(p, slot, fitness) {
    const fit = slotFit(p, slot);
    const attrs = positionCompatibility(p.attributes, slot);
    const condition = fitness?.[p.id] ?? p.condition ?? 95;
    const cond = condition >= 85 ? 1 : condition >= 70 ? 0.96 : condition >= 55 ? 0.88 : 0.75;
    const quality = p.overall * 0.65 + attrs * 0.35;
    return Math.pow(fit, 1.6) * quality * cond;
  }
  function hungarian(cost) {
    const n = cost.length;
    const m = cost[0]?.length ?? 0;
    const INF = 1e18;
    const u = new Array(n + 1).fill(0);
    const v = new Array(m + 1).fill(0);
    const p = new Array(m + 1).fill(0);
    const way = new Array(m + 1).fill(0);
    for (let i = 1; i <= n; i++) {
      p[0] = i;
      let j0 = 0;
      const minv = new Array(m + 1).fill(INF);
      const used = new Array(m + 1).fill(false);
      do {
        used[j0] = true;
        const i0 = p[j0];
        let delta = INF;
        let j1 = 0;
        for (let j = 1; j <= m; j++) {
          if (used[j]) continue;
          const cur = cost[i0 - 1][j - 1] - u[i0] - v[j];
          if (cur < minv[j]) {
            minv[j] = cur;
            way[j] = j0;
          }
          if (minv[j] < delta) {
            delta = minv[j];
            j1 = j;
          }
        }
        for (let j = 0; j <= m; j++) {
          if (used[j]) {
            u[p[j]] += delta;
            v[j] -= delta;
          } else minv[j] -= delta;
        }
        j0 = j1;
      } while (p[j0] !== 0);
      do {
        const j1 = way[j0];
        p[j0] = p[j1];
        j0 = j1;
      } while (j0);
    }
    const result = new Array(n).fill(-1);
    for (let j = 1; j <= m; j++) if (p[j] > 0) result[p[j] - 1] = j - 1;
    return result;
  }
  function bestEleven(formation, squad, o = {}) {
    const slots = FORMATIONS[formation];
    const pool = squad.filter((p) => !o.unavailable?.has(p.id));
    if (!pool.length) return new Array(slots.length).fill("");
    const hasKeeper = pool.some((p) => p.position === "GOL");
    const rows = /* @__PURE__ */ new Map();
    let max = -Infinity;
    const value = slots.map(({ position }) => {
      let row = rows.get(position);
      if (!row) {
        row = pool.map((p) => {
          const value2 = hasKeeper && position === "GOL" !== (p.position === "GOL") ? -1e3 : slotValue(p, position, o.fitness);
          max = Math.max(max, value2);
          return value2;
        });
        rows.set(position, row);
      }
      return row;
    });
    if (pool.length < slots.length) {
      const out = new Array(slots.length).fill("");
      const used = /* @__PURE__ */ new Set();
      slots.map((_, i) => i).sort((a, b) => Math.max(...value[b]) - Math.max(...value[a])).forEach((i) => {
        const j = value[i].map((v, k) => [v, k]).filter(([, k]) => !used.has(k)).sort((a, b) => b[0] - a[0])[0]?.[1];
        if (j !== void 0) {
          used.add(j);
          out[i] = pool[j].id;
        }
      });
      return out;
    }
    const costs = /* @__PURE__ */ new Map();
    const assignment = hungarian(value.map((row) => {
      let cost = costs.get(row);
      if (!cost) costs.set(row, cost = row.map((v) => max - v));
      return cost;
    }));
    return assignment.map((j) => j >= 0 ? pool[j].id : "");
  }
  function bestBench(squad, lineup, o = {}) {
    const size = o.size ?? MATCH_BENCH_SIZE;
    const rest = squad.filter((p) => !lineup.includes(p.id) && !o.unavailable?.has(p.id));
    const score = (p) => p.overall * ((o.fitness?.[p.id] ?? p.condition ?? 95) >= 70 ? 1 : 0.9);
    const sorted = [...rest].sort((a, b) => score(b) - score(a));
    const out = [];
    const take = (pred) => {
      const p = sorted.find((x) => pred(x) && !out.includes(x.id));
      if (p && out.length < size) out.push(p.id);
    };
    take((p) => p.position === "GOL");
    take((p) => ["ZAG", "LD", "LE"].includes(p.position));
    take((p) => ["VOL", "MC", "MEI"].includes(p.position));
    take((p) => ["PD", "PE", "ATA"].includes(p.position));
    for (const p of sorted) {
      if (out.length >= size) break;
      if (!out.includes(p.id) && p.position !== "GOL") out.push(p.id);
    }
    return out;
  }
  function lineupScore(formation, lineup, squad, fitness) {
    const byId = new Map(squad.map((p) => [p.id, p]));
    const slots = FORMATIONS[formation];
    const total = lineup.reduce((s, id, i) => s + (byId.get(id) ? slotValue(byId.get(id), slots[i].position, fitness) : 0), 0);
    return Math.round(total / slots.length * 10) / 10;
  }

  // vendor/brasfc-motor/lib/engine/types.ts
  var PITCH = { length: 105, width: 68, goalWidth: 7.32, boxDepth: 16.5, boxWidth: 40.3 };
  var LEGACY_ENGINE_VERSION = "0.5.0";
  var ENGINE_VERSION = "0.5.3";
  var DEFAULT_RULES = { maxSubs: 5, maxWindows: 3, halfMinutes: 45, homeAdvantage: true, redCardReorg: true };

  // vendor/brasfc-motor/lib/engine/geometry.ts
  function toRel(side, x, y) {
    return side === "home" ? [x, y] : [PITCH.length - x, PITCH.width - y];
  }
  var toAbs = toRel;
  function dist(ax, ay, bx, by) {
    const dx = ax - bx;
    const dy = ay - by;
    return Math.sqrt(dx * dx + dy * dy);
  }
  function segmentDistance(px, py, ax, ay, bx, by) {
    const vx = bx - ax;
    const vy = by - ay;
    const len2 = vx * vx + vy * vy || 1;
    let t = ((px - ax) * vx + (py - ay) * vy) / len2;
    t = Math.max(0, Math.min(1, t));
    const ex = px - (ax + t * vx);
    const ey = py - (ay + t * vy);
    return { d: Math.sqrt(ex * ex + ey * ey), t };
  }
  function baseXg(ax, ay) {
    const dx = Math.max(0.5, PITCH.length - ax);
    const dy = Math.abs(PITCH.width / 2 - ay);
    const d = Math.hypot(dx, dy);
    const byDistance = 1 / (1 + Math.exp(0.18 * (d - 5)));
    const half = PITCH.goalWidth / 2;
    const angle = Math.atan2(PITCH.goalWidth * dx, dx * dx + dy * dy - half * half);
    const central = Math.atan2(PITCH.goalWidth * d, d * d - half * half);
    const angleFactor = Math.max(0.05, Math.min(1, angle / central));
    return byDistance * angleFactor;
  }
  function inBox(ax, ay) {
    return ax >= PITCH.length - PITCH.boxDepth && Math.abs(ay - PITCH.width / 2) <= PITCH.boxWidth / 2;
  }
  function clampToPitch(x, y) {
    return [Math.max(0.5, Math.min(PITCH.length - 0.5, x)), Math.max(0.5, Math.min(PITCH.width - 0.5, y))];
  }

  // vendor/brasfc-motor/equilibrium.ts
  var limit = (value, min, max) => Math.max(min, Math.min(max, value));
  var HOME_FACTOR = 1.035;
  var PENALTY_XG = 0.78;
  var MAX_XG = 0.95;
  function finishing(attributes, header = false) {
    return 0.6 * (header ? attributes.cabeceio : attributes.finalizacao) + 0.27 * attributes.compostura + 0.13 * attributes.tecnica;
  }
  function goalkeeping(attributes) {
    return 0.45 * attributes.reflexos + 0.3 * attributes.posicionamentoGol + 0.15 * attributes.defesa + 0.1 * attributes.agilidade;
  }
  function physicalFactor(condition) {
    return 0.76 + limit(condition, 30, 100) * 24e-4;
  }
  function opportunity(base, conversion, edge) {
    return limit(base * conversion * Math.exp(edge), 5e-3, MAX_XG);
  }
  function shotProbabilities(xg, finisher, keeper, condition, keeperCondition, blocked, penalty = false) {
    const onTarget = penalty ? 0.89 : limit(0.44 + (xg - 0.105) * 0.85 + (finisher - 60) * 24e-4, 0.22, 0.86) * physicalFactor(condition);
    const execution = penalty ? 1 : limit(0.965 + (finisher - keeper) * 42e-4 + (condition - keeperCondition) * 14e-4, 0.73, 1.22);
    const goal = limit(xg * execution / (onTarget * (1 - blocked)), 0.012, 0.96);
    return { onTarget, goal };
  }
  var profiles = /* @__PURE__ */ new WeakMap();
  var positionalProfiles = /* @__PURE__ */ new WeakMap();
  var liveProfiles = /* @__PURE__ */ new WeakMap();
  function matchProfile(team, positionAware = false, live = false) {
    const cache = live ? liveProfiles : positionAware ? positionalProfiles : profiles;
    const saved = cache.get(team);
    if (saved) return saved;
    const players = new Map(team.players.map((player) => [player.id, player]));
    const shape = FORMATIONS[team.tactic.formation];
    const instructions = team.tactic.instructions ?? presetInstructions(team.tactic.mentality, team.tactic.style);
    const params = paramsFromInstructions(team.tactic.mentality, team.tactic.style, instructions);
    let buildup = 0, attack = 0, backline = 0, speed = 0, coverSpeed = 0, condition = 0;
    let attackWeight = 0, backWeight = 0, total = 0, outlets = 0, support = 0;
    let keeper = 25;
    for (const [i, id] of team.tactic.lineup.entries()) {
      const player = players.get(id);
      const spot = shape[i];
      if (!player || !spot) continue;
      const a = player.attributes;
      const execution = positionAware ? positionExecution(player, spot.position) : 1;
      if (spot.position === "GOL") {
        keeper = goalkeeping(a) * execution;
        continue;
      }
      const roleId = live ? team.tactic.roles?.[i] : void 0;
      const role = roleId && Object.hasOwn(ROLES, roleId) && ROLES[roleId].positions.includes(spot.position) ? ROLES[roleId] : null;
      const roleFactor = role ? 1 + (roleCompatibility(a, role.id, spot.position) - 60) / 260 : 1;
      const orderId = live ? team.tactic.playerOrders?.[id] : void 0;
      const order = orderId && fitsOrder(orderId, spot.position) ? PLAYER_ORDERS[orderId] : void 0;
      const creation = 0.3 * a.passe + 0.2 * a.visao + 0.2 * a.decisoes + 0.15 * a.tecnica + 0.15 * a.dominio;
      const defending = 0.32 * a.desarme + 0.28 * a.antecipacao + 0.26 * a.posicionamento + 0.14 * a.concentracao;
      const gain2 = (order?.attack || 0) + (role?.space.attack || 0);
      const cover = (order?.defend || 0) + (role?.space.defend || 0);
      const ahead = limit((64 - spot.y + gain2) / 44, 0.12, 1);
      const behind = limit((spot.y - 28 - cover) / 45, 0.1, 1);
      const mastery = live ? 1 + ((team.familiarity?.roles?.[id] ?? 60) - 60) / 350 : 1;
      buildup += creation * execution * roleFactor * mastery;
      attack += finishing(a) * ahead * execution * roleFactor * mastery;
      backline += defending * behind * execution * roleFactor * mastery;
      speed += (0.65 * a.velocidade + 0.35 * a.aceleracao) * ahead;
      coverSpeed += (0.65 * a.velocidade + 0.35 * a.aceleracao) * behind;
      condition += player.condition;
      attackWeight += ahead;
      backWeight += behind;
      total++;
      if (spot.x > 75 || spot.x < 25) outlets += ahead * (1 + (order?.width || 0));
      if (spot.y >= 30 && spot.y <= 59) support += 1;
    }
    const result = {
      buildup: buildup / Math.max(1, total),
      attack: attack / Math.max(0.1, attackWeight),
      backline: backline / Math.max(0.1, backWeight),
      keeper,
      condition: condition / Math.max(1, total),
      speed: speed / Math.max(0.1, attackWeight),
      coverSpeed: coverSpeed / Math.max(0.1, backWeight),
      outlets,
      support,
      control: params.passAccuracy + (live ? ((team.familiarity?.execution ?? 60) - 60) * 3e-3 - ((team.tactic.freedom ?? 2) - 2) * 0.025 : 0),
      instructions
    };
    cache.set(team, result);
    return result;
  }
  function advantage(own, opp, side, homeAdvantage) {
    return (homeAdvantage ? (side === "home" ? 1 : -1) * (HOME_FACTOR - 1) * 2 : 0) + (own.buildup - opp.buildup) * 0.013 + (own.attack - opp.attack) * 0.015 + (own.backline - opp.backline) * 0.016 + (own.keeper - opp.keeper) * 6e-3 + (own.condition - opp.condition) * 3e-3;
  }
  function matchup(own, opp, a = own.instructions, d = opp.instructions) {
    const pos = (v) => Math.max(0, v);
    const outletSpace = pos(own.outlets - 1.45) * (a.construcao === 1 ? 0.17 : 0.077) * (1 - pos(d.pressao - 3) * 0.12 + pos(d.laterais - 2) * 0.16);
    const circulation = (own.control - opp.control) * 0.22 + (own.support - 3) * 0.014 + outletSpace;
    const depth = pos(d.linha - 3) * pos(a.profundidade - 2) * (0.01 + pos(own.speed - opp.speed + 4) * 42e-5);
    const width = pos(a.amplitude - 2) * pos(d.compactacao - 2) * (3e-3 + own.outlets * 4e-3);
    const pressing = pos(d.pressao - 2) * (0.016 - (a.construcao - 2) * 0.011 - (own.buildup - opp.backline) * 3e-4);
    const risk = (a.presencaArea - 3) * 0.021 - (d.compactacao - 3) * 0.011;
    const transition = pos(d.laterais - 2) * (a.aoRecuperar === "contra-ataque" ? 0.03 : 5e-3);
    const fatigue = (pos(a.ritmo - 3) + pos(a.pressao - 3)) * (100 - own.condition) * 65e-5;
    return limit(circulation + depth + width - pressing + risk + transition - fatigue, -0.19, 0.19);
  }

  // vendor/brasfc-motor/territory.ts
  var cap = (v, min, max) => Math.max(min, Math.min(max, v));
  function mobility(speed, acceleration, condition) {
    return (4.9 + (0.7 * speed + 0.3 * acceleration - 60) * 0.027) * (0.72 + 28e-4 * condition);
  }
  function arrivalShare(runner, cover, headStart) {
    return cap(0.5 + (runner - cover) * 0.19 + headStart * 0.04, 0.15, 0.85);
  }
  function fieldPressure(chasers, cover, transition) {
    return cap(chasers * 0.12 + cover * 0.07 - (transition ? 0.07 : 0), 0, 0.54);
  }
  function routeCompletion(distance, skill, pressure, congestion, race = 0.5) {
    return cap(0.93 - distance * 69e-4 + (skill - 60) * 31e-4 - pressure - congestion + (race - 0.5) * 0.24, 0.09, 0.97);
  }
  function territoryUtility(progress, probability, distanceToGoal, space) {
    const gain2 = 0.38 + Math.max(0, progress) * 0.024 + (1 - cap(distanceToGoal / 55, 0, 1)) * 0.39 + space * 0.018;
    return probability * gain2 - (1 - probability) * (distanceToGoal > 65 ? 0.58 : 0.19);
  }
  function chanceAt(x, y, pressure, conversion, headed, realisticShots = false) {
    const original = opportunity(
      baseXg(x, y) * (headed ? 0.62 : 1) + 8e-3,
      conversion,
      -0.25 - 1.15 * pressure
    );
    if (!realisticShots || inBox(x, y)) return original;
    const distance = Math.hypot(PITCH.length - x, y - PITCH.width / 2);
    return 0.65 * Math.min(original, 0.065 * Math.exp(-0.085 * Math.max(0, distance - PITCH.boxDepth)));
  }
  function projectPossession(rng, own, rival, transition, lead, observe, realisticShots = false) {
    const a = own.instructions, d = rival.instructions;
    const lateRisk = lead < 0 ? 0.1 : lead > 0 ? -0.03 : 0;
    const wide = rng.next() < cap(0.29 + (a.amplitude - 3) * 0.065 + (a.corredor - 2) * 0.075, 0.14, 0.62);
    const compact = (d.compactacao - 3) * (wide ? -0.13 : 0.17);
    const inside = wide ? 16 : 7;
    const y = PITCH.width / 2 + (rng.next() - 0.5) * inside * 2;
    let x = transition ? 52 + rng.next() * 14 : 32 + rng.next() * 23;
    const race = arrivalShare(
      mobility(own.speed, own.speed, own.condition),
      mobility(rival.coverSpeed, rival.coverSpeed, rival.condition),
      (d.linha - 3) * 0.6
    );
    const approach = 0.65 * own.buildup + 0.35 * own.attack;
    let pressure = 0;
    for (let step = 0; step < 4; step++) {
      const press = x < 65 ? 0.62 + (d.pressao - 3) * 0.23 : 0.62;
      const coverage = 0.9 + compact + (rival.backline - 55) * 0.019;
      pressure = fieldPressure(press, coverage, transition && !step);
      const near = PITCH.length - x;
      const danger = baseXg(x, y);
      const appetite = cap(0.16 + danger * 1.8 + lateRisk + (a.presencaArea - 3) * 0.047, 0.07, 0.92);
      const shoot = realisticShots && !inBox(x, y) ? appetite * cap(0.72 - Math.max(0, near - PITCH.boxDepth) * 0.025, 0.25, 0.72) : appetite;
      if (near < 36 && rng.next() < shoot) return { x, y, pressure, wide, transition, passes: step };
      const distance = cap(13 + 3 * (a.profundidade - 3) + (transition && !step ? 7 : 0) + rng.next() * 13, 9, 33);
      const support = cap((own.support - 3.5) * 0.036 + (wide ? (own.outlets - 1.5) * 0.037 : 0), -0.1, 0.12);
      const control = (own.control - 1) * 0.5 + (a.construcao === 1 ? 0.026 : 0);
      const ahead = Math.min(PITCH.length - 7, x + distance);
      const contested = distance >= 19 && (a.profundidade >= 3 || transition);
      const complete = routeCompletion(
        ahead - x,
        approach + 15 * (support + control),
        pressure,
        cap((rival.backline - 60) * 32e-4, -0.06, 0.09),
        contested ? race : 0.5
      );
      const progress = territoryUtility(ahead - x, complete, PITCH.length - ahead, 3 + support * 20);
      if (rng.next() >= complete) {
        observe?.("pass_fail");
        break;
      }
      if (observe && contested && ahead > 75 && rng.next() < 0.04 + (d.linha - 1) * 0.013) {
        if (ahead > 84) return { x: ahead, y, pressure, offside: true, wide, transition, passes: step };
        observe("offside");
        break;
      }
      observe?.("pass");
      x = progress >= 0.22 ? ahead : Math.min(PITCH.length - 8, x + distance * 0.55);
    }
    return null;
  }

  // vendor/brasfc-motor/lib/domain/rng.ts
  function createRng(seed) {
    let a = seed >>> 0;
    const next = () => {
      a = a + 1831565813 >>> 0;
      let t = a;
      t = Math.imul(t ^ t >>> 15, t | 1);
      t ^= t + Math.imul(t ^ t >>> 7, t | 61);
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
    return {
      next,
      int: (min, max) => min + Math.floor(next() * (max - min + 1)),
      pick: (list) => list[Math.floor(next() * list.length)],
      chance: (p) => next() < p,
      shuffle(list) {
        const out = [...list];
        for (let i = out.length - 1; i > 0; i--) {
          const j = Math.floor(next() * (i + 1));
          [out[i], out[j]] = [out[j], out[i]];
        }
        return out;
      }
    };
  }
  function hashString(text) {
    let h = 2166136261;
    for (let i = 0; i < text.length; i++) {
      h ^= text.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }
  function deriveSeed(seed, ...parts) {
    return hashString(`${seed}:${parts.join(":")}`);
  }

  // vendor/brasfc-motor/v2-football.ts
  var clamp = (x, low, high) => Math.max(low, Math.min(high, x));
  var level5 = (x) => clamp(x, 1, 5);
  function environment(context) {
    const base = context.country === "ENG" ? { pace: 1.05, conversion: 1.04, discipline: 0.98 } : context.country === "GER" ? { pace: 1.04, conversion: 1.03, discipline: 1 } : context.country === "BRA" ? { pace: 0.95, conversion: 0.94, discipline: 1.12 } : { pace: 1, conversion: 1, discipline: 1 };
    return { ...base, pace: base.pace * (context.tier && context.tier > 1 ? 0.97 : 1) };
  }
  function matchEngineRules(context) {
    const territorial = context.equilibrium !== false && (context.projection === void 0 || context.projection === "territorial");
    return {
      homeAdvantage: context.homeAdvantage !== false,
      football: {
        ...environment(context),
        ...territorial ? { territorial } : {},
        ...context.positionAware ? { positionAware: true } : {},
        ...context.shortStoppage ? { shortStoppage: true } : {},
        equilibrium: context.equilibrium !== false,
        decisive: !!context.decisive,
        decider: !!context.decider,
        mustWin: context.mustWin,
        aggregate: context.aggregate || [0, 0],
        extraTime: !!context.extraTime
      }
    };
  }
  function decisionView(view, context, side, elapsed) {
    const [home, away] = context.aggregate;
    const diff = view.goalDiff + (context.decider ? side === "home" ? home - away : away - home : 0);
    return { ...view, minute: elapsed, goalDiff: diff === 0 && context.mustWin?.[side] ? -1 : diff };
  }
  function loadAdjustedPlan(base, condition, urgency, away) {
    const tired = condition < 81;
    return {
      ...base,
      pressao: level5(base.pressao - (tired ? 1 : 0)),
      ritmo: level5(base.ritmo - (tired ? 1 : 0)),
      linha: level5(base.linha - (tired && away ? 1 : 0)),
      presencaArea: level5(base.presencaArea + urgency)
    };
  }
  var modelCache = /* @__PURE__ */ new WeakMap();
  function model(team) {
    const cached = modelCache.get(team);
    if (cached) return cached;
    const players = new Map(team.players.map((p) => [p.id, p]));
    const starters = team.tactic.lineup.flatMap((id) => players.has(id) ? [players.get(id)] : []);
    const outfield = starters.filter((p) => p.position !== "GOL");
    const forwards = team.tactic.lineup.flatMap((id, n) => players.has(id) && ["ATA", "PD", "PE", "MEI"].includes(FORMATIONS[team.tactic.formation][n].position) ? [players.get(id)] : []);
    const backs = team.tactic.lineup.flatMap((id, n) => players.has(id) && ["ZAG", "LD", "LE", "VOL"].includes(FORMATIONS[team.tactic.formation][n].position) ? [players.get(id)] : []);
    const keeper = players.get(team.tactic.lineup[0])?.attributes;
    const average = (list, read) => list.reduce((sum, p) => sum + read(p), 0) / Math.max(list.length, 1);
    const a = (p) => p.attributes;
    const build = average(outfield, (p) => 0.45 * a(p).passe + 0.3 * a(p).decisoes + 0.25 * a(p).tecnica);
    const finish = average(forwards.length ? forwards : outfield, (p) => 0.55 * a(p).finalizacao + 0.25 * a(p).compostura + 0.2 * a(p).cabeceio);
    const marking = average(backs.length ? backs : outfield, (p) => 0.38 * a(p).antecipacao + 0.33 * a(p).posicionamento + 0.29 * a(p).desarme);
    const speed = average(forwards.length ? forwards : outfield, (p) => a(p).velocidade);
    const condition = average(outfield, (p) => p.condition);
    const keeperRating = keeper ? 0.42 * keeper.reflexos + 0.34 * keeper.posicionamentoGol + 0.24 * keeper.defesa : 25;
    const width = FORMATIONS[team.tactic.formation].filter((slot) => ["LE", "LD", "PE", "PD"].includes(slot.position)).length;
    const ability = 0.28 * build + 0.24 * finish + 0.26 * marking + 0.14 * keeperRating + 0.08 * speed;
    const output = {
      ability,
      build,
      finish,
      keeper: keeperRating,
      condition,
      width,
      speed,
      marking,
      instructions: team.tactic.instructions ?? presetInstructions(team.tactic.mentality, team.tactic.style)
    };
    modelCache.set(team, output);
    return output;
  }
  function tacticalEdge(own, opp) {
    const a = own.instructions, d = opp.instructions;
    const range = (x) => Math.max(0, x);
    const space = range(d.linha - 3) * range(a.profundidade - 2) * (5e-3 + range(own.speed - opp.speed + 8) * 32e-5);
    const wide = range(a.amplitude - 2) * range(d.compactacao - 2) * (3e-3 + own.width * 15e-4);
    const press = range(d.pressao - 2) * (0.011 - (a.construcao - 2) * 8e-3 - (own.build - opp.marking) * 32e-5);
    const combinations = range(a.presencaArea - 2) * 0.013 + (a.ritmo - 3) * 8e-3 - (d.compactacao - 3) * 0.013;
    const exposure = range(d.laterais - 2) * (a.aoRecuperar === "contra-ataque" ? 0.025 : 6e-3);
    const costs = range(a.ritmo - 3) * (100 - own.condition) * 55e-5 + range(a.pressao - 3) * (100 - own.condition) * 65e-5;
    return clamp(space + wide - press + combinations + exposure - costs, -0.1, 0.1);
  }
  function poisson(rng, mean) {
    let product = 1, n = 0;
    const end = Math.exp(-mean);
    while (n < 32) {
      product *= rng.next();
      if (product <= end) break;
      n++;
    }
    return n;
  }
  var empty = () => ({ shots: 0, onTarget: 0, xg: 0, fouls: 0, corners: 0, yellows: 0, reds: 0, penalties: 0, injuries: 0, possession: 0 });
  var TAKER_SCORE = {
    penalty: ({ attributes: a }) => (a.finalizacao + a.compostura) / 2,
    freeKick: ({ attributes: a }) => (a.tecnica * 2 + a.finalizacao + a.compostura) / 4,
    cornerRight: ({ attributes: a }) => (a.cruzamento * 2 + a.tecnica + a.passe) / 4,
    cornerLeft: ({ attributes: a }) => (a.cruzamento * 2 + a.tecnica + a.passe) / 4
  };
  function takerOf(players, chosen, kind) {
    const own = chosen ? players.find((player) => player.id === chosen) : void 0;
    if (own) return own;
    const score = TAKER_SCORE[kind];
    return players.filter((player) => player.position !== "GOL").reduce((top, player) => !top || score(player) > score(top) ? player : top, void 0);
  }
  function takerSkill(setup, kind) {
    const lineup = new Set(setup.tactic.lineup.filter(Boolean));
    const field = setup.players.filter((player) => lineup.has(player.id));
    const kinds = kind === "corner" ? ["cornerRight", "cornerLeft"] : [kind];
    const notes = kinds.map((k) => {
      const player = takerOf(field, setup.tactic.takers?.[k], k);
      return player ? TAKER_SCORE[k](player) : null;
    }).filter((n) => n !== null);
    return notes.length ? notes.reduce((a, b) => a + b, 0) / notes.length : null;
  }
  function createFastSimulation(seed, context = {}, record) {
    const sides = ["home", "away"];
    const rng = createRng(deriveSeed(seed, "fast-football-v2"));
    const tuning = environment(context);
    const unified = context.equilibrium !== false;
    const territorial = unified && (context.projection === void 0 || context.projection === "territorial");
    const measuredPace = unified && context.projection !== "initial";
    const opportunities = context.country === "BRA" ? 2.04 : context.country === "ENG" ? 1.76 : context.country === "GER" ? 1.82 : 1.96;
    const score = { home: 0, away: 0 };
    const stats = { home: empty(), away: empty() };
    const events = [];
    const emit = (event) => {
      if (record) return record(event);
      events.push(event);
    };
    const homeAdvantage = context.homeAdvantage !== false ? 0.095 : 0;
    const ceiling = territorial ? 0.63 : measuredPace ? 0.72 : unified ? 0.66 : 0.78;
    let setups;
    let teams;
    let measured;
    let edge;
    let baseBalance;
    function setTeams(home, away) {
      setups = { home, away };
      teams = { home: model(home), away: model(away) };
      measured = unified ? { home: matchProfile(home, context.positionAware, !!record), away: matchProfile(away, context.positionAware, !!record) } : null;
      edge = territorial ? { home: 0, away: 0 } : measured ? { home: matchup(measured.home, measured.away), away: matchup(measured.away, measured.home) } : { home: tacticalEdge(teams.home, teams.away), away: tacticalEdge(teams.away, teams.home) };
      baseBalance = clamp((measured ? advantage(measured.home, measured.away, "home", context.homeAdvantage !== false) : (teams.home.ability - teams.away.ability) * 0.047 + homeAdvantage) + edge.home - edge.away, -ceiling, ceiling);
    }
    const daily = createRng((seed ^ 2654435769) >>> 0);
    const form = unified ? (daily.next() - daily.next()) * 0.14 : 0;
    const [aggH, aggA] = context.aggregate || [0, 0];
    let possession = 0, periods = 0;
    const block = (start, minutes = 15, condition, redDifference) => {
      const fraction = minutes / 15;
      const numerical = (redDifference ?? stats.away.reds - stats.home.reds) * 0.15;
      const tired = unified ? 0 : (teams.home.condition - teams.away.condition) * 3e-3;
      const balance = clamp(baseBalance + tired + numerical + form, -0.95, 0.95);
      const share = 50 + balance * (unified ? 5 : 8) + (teams.home.build - teams.away.build) * 0.08 + (measured ? (measured.home.control - measured.away.control) * 3 : 0);
      possession += share;
      periods++;
      const startScore = { ...score };
      for (const side of sides) {
        const isHome = side === "home";
        const opp = isHome ? "away" : "home";
        const attack = teams[side], defense = teams[opp], s = stats[side];
        const sign = isHome ? 1 : -1;
        const instructions = attack.instructions;
        const goalDiff = startScore[side] - startScore[opp] + (context.decider ? sign * (aggH - aggA) : 0);
        const chasing = start >= 60 && (goalDiff < 0 || goalDiff === 0 && context.mustWin?.[side]) ? 1.08 : 1;
        const exposure = start >= 60 && goalDiff > 0 ? unified ? 0.95 : 1.05 : 1;
        const pace = tuning.pace * (1 + (instructions.ritmo - 3) * 0.035 + (instructions.presencaArea - 3) * 0.023);
        const foulCount = poisson(rng, (unified ? 1.86 : 1.75) * tuning.discipline * (1 + (instructions.agressividade - 3) * 0.12) * fraction);
        s.fouls += foulCount;
        for (let f = 0; f < foulCount; f++) {
          const minute = start + rng.int(1, minutes);
          if (record) emit({ type: "foul", minute, side });
          if (rng.next() < (context.calmCards ? 36e-4 : 85e-4) && s.reds < 3) {
            s.reds++;
            emit({ type: "red", minute, side });
          } else if (rng.next() < 0.189) {
            s.yellows++;
            emit({ type: "yellow", minute, side });
          }
        }
        const corners = poisson(rng, (unified ? 1 : 0.78) * (1 + (instructions.amplitude - 3) * 0.1) * Math.exp(sign * balance * 0.4) * fraction);
        s.corners += corners;
        if (record) for (let i = 0; i < corners; i++) emit({ type: "corner", minute: start + minutes, side });
        const injuryChance = 0.027 * (1 + Math.max(0, 85 - (condition?.[side] ?? attack.condition)) * 0.043 + (start >= 90 ? 0.24 : 0)) * fraction;
        if (rng.next() < injuryChance) {
          s.injuries++;
          emit({ type: "injury", minute: start + rng.int(1, minutes), side });
        }
        const finish = measured?.[side];
        const marking = measured?.[opp];
        const chances = [];
        if (territorial && finish && marking) {
          const possessions = poisson(rng, opportunities * 3.35 * pace * Math.exp(sign * balance * 0.37) * fraction);
          for (let i = 0; i < possessions; i++) {
            const counter = rng.next() < clamp(0.2 + (instructions.aoRecuperar === "contra-ataque" ? 0.09 : 0) + (marking.instructions.laterais - 2) * 0.035 + sign * balance * 0.11, 0.07, 0.42);
            const attack2 = projectPossession(
              rng,
              finish,
              marking,
              counter,
              start >= 60 ? goalDiff : 0,
              record ? (outcome) => emit({ type: outcome, minute: start + minutes, side }) : void 0,
              !!context.realisticShots
            );
            if (attack2) {
              const delivery = context.setPieces && record && corners > 0 && chances.length === 0 ? takerSkill(setups[side], "corner") : null;
              const setPieces = record && corners > 0 && chances.length === 0 ? (1 + ((setups[side].familiarity?.setPieces ?? 60) - 60) * 8e-3) * (delivery === null ? 1 : clamp(1 + (delivery - 66) * 4e-3, 0.92, 1.08)) : 1;
              chances.push({
                xg: chanceAt(attack2.x, attack2.y, attack2.pressure, tuning.conversion * setPieces, false, !!context.realisticShots),
                offside: attack2.offside,
                // Só para a animação: de onde saiu o chute e como a jogada nasceu (não muda nenhum sorteio).
                look: { x: attack2.x, y: attack2.y, wide: attack2.wide, counter: attack2.transition, passes: attack2.passes, pressure: attack2.pressure }
              });
            }
          }
        }
        const shoots = territorial ? chances.length : poisson(rng, (measuredPace ? opportunities : unified ? 2.29 : 2.36) * pace * (1 + (unified ? 0.39 : 0.32) * Math.abs(balance)) * Math.exp(sign * balance * 0.62 + edge[side]) / Math.cosh(balance * 0.62) * chasing * exposure * fraction);
        const penalty = rng.next() < (unified ? 0.018 : 0.0145) * Math.exp(sign * balance * 0.4) * fraction;
        if (penalty) s.penalties++;
        for (let i = 0; i < shoots + Number(penalty); i++) {
          const kick = i === shoots;
          const minute = start + rng.int(1, minutes);
          const roll = territorial ? 0 : rng.next();
          const taker = context.setPieces && kick && setups ? takerSkill(setups[side], "penalty") : null;
          const raw = kick ? PENALTY_XG * (taker === null ? 1 : clamp(1 + (taker - 74) * 5e-3, 0.86, 1.09)) : roll < 0.65 ? 0.045 : roll < 0.93 ? 0.145 : 0.31;
          const xg = kick ? raw : territorial ? chances[i].xg : unified ? opportunity(raw, tuning.conversion, sign * balance * 0.47 + edge[side] * 0.44) : clamp(raw * Math.exp(sign * balance * 0.49 + edge[side]) * tuning.conversion / (1 + 0.18 * Math.abs(balance)), 0.025, 0.62);
          const blocked = marking && !kick ? clamp(0.14 + (marking.backline - 60) * 3e-3 + (marking.instructions.compactacao - 3) * 0.018, 0.07, 0.28) : 0;
          const sampled = finish && marking ? shotProbabilities(xg, finish.attack, marking.keeper, condition?.[side] ?? finish.condition - start * 0.14, condition?.[opp] ?? marking.condition - start * 0.14, blocked, kick) : null;
          const hit = sampled?.onTarget ?? (kick ? 0.89 : clamp(0.35 + (xg - 0.111) * 0.56 + (attack.finish - 64) * 15e-4, 0.25, 0.7));
          const conversion = sampled?.goal ?? clamp(xg * (1 + (attack.finish - defense.keeper) * 4e-3) / hit, 0.02, 0.95);
          if (chances[i]?.offside) {
            emit({ type: "offside", minute, side });
            if (rng.next() < xg) emit({ type: "goal_disallowed", minute, side });
            continue;
          }
          s.shots++;
          s.xg += xg;
          const boost = record ? emit({ type: "shot", minute, side, xg, ...kick ? { penalty: true } : {}, ...!kick && chances[i]?.look ? { look: chances[i].look } : {} }) : void 0;
          const converts = typeof boost === "number" ? clamp(conversion * boost, 0.01, 0.97) : conversion;
          const blockedShot = !!blocked && rng.next() < blocked;
          if (!blockedShot && rng.next() < hit) {
            s.onTarget++;
            if (rng.next() < converts) {
              score[side]++;
              emit({ type: "goal", minute, side, ...kick ? { penalty: true } : {} });
              continue;
            }
            if (record) emit({ type: "shot_saved", minute, side });
          } else if (record) {
            if (blockedShot && rng.next() < 0.02) {
              score[side]++;
              emit({ type: "goal", minute, side, ownGoal: true });
            } else emit({ type: blockedShot ? "shot_blocked" : "shot_off", minute, side });
          }
          if (kick) emit({ type: "penalty_miss", minute, side, penalty: true });
        }
      }
      return share;
    };
    return { setTeams, block, score, stats, events, possession: () => periods ? possession / periods : 50 };
  }
  function simulateFastModel(home, away, seed, context = {}) {
    const simulation = createFastSimulation(seed, context);
    const { score, stats, events, block } = simulation;
    simulation.setTeams(home, away);
    for (let minute = 0; minute < 90; minute += 15) block(minute);
    const [aggH, aggA] = context.aggregate || [0, 0];
    const extraTime = !!(context.extraTime && score.home + aggH === score.away + aggA);
    if (extraTime) {
      block(90);
      block(105);
    }
    stats.home.possession = Math.round(clamp(simulation.possession(), 25, 75));
    stats.away.possession = 100 - stats.home.possession;
    const totals = { shots: 0, onTarget: 0, xg: 0, fouls: 0, corners: 0, yellows: 0, reds: 0, penalties: 0, injuries: 0, homePossession: stats.home.possession };
    for (const key of ["shots", "onTarget", "xg", "fouls", "corners", "yellows", "reds", "penalties", "injuries"]) totals[key] = stats.home[key] + stats.away[key];
    return { homeGoals: score.home, awayGoals: score.away, extraTime, events: events.sort((a, b) => a.minute - b.minute), stats, totals };
  }
  function shootoutFromPlayers(home, away, seed) {
    const rng = createRng(deriveSeed(seed, "shootout-football-v2"));
    const size = Math.min(home.takers.length, away.takers.length);
    if (!size) return null;
    const quality = (p) => p.attributes.finalizacao * 0.48 + p.attributes.tecnica * 0.12 + p.attributes.compostura * 0.3 + p.condition * 0.1;
    const order = (team) => team.takers.slice().sort((a, b) => quality(b) - quality(a) || a.id.localeCompare(b.id)).slice(0, size);
    const takers = { home: order(home), away: order(away) };
    const score = { home: 0, away: 0 };
    const kicks = [];
    const first = rng.next() < 0.5 ? "home" : "away";
    const second = first === "home" ? "away" : "home";
    const take = (side, i) => {
      const keeper = (side === "home" ? away : home).keeper;
      const taker = takers[side][i % size];
      const saving = 0.6 * keeper.attributes.reflexos + 0.4 * keeper.attributes.posicionamentoGol;
      const scored = rng.next() < clamp(0.75 + (quality(taker) - saving) * 4e-3, 0.58, 0.88);
      if (scored) score[side]++;
      kicks.push({ side, player: taker.id, scored });
    };
    for (let i = 0; i < 5 || score.home === score.away; i++) {
      take(first, i);
      if (i < 5 && (score[first] > score[second] + 5 - i || score[second] > score[first] + 4 - i)) break;
      take(second, i);
      if (i < 5 && Math.abs(score.home - score.away) > 4 - i) break;
    }
    return { ...score, winner: score.home > score.away ? "home" : "away", kicks };
  }

  // vendor/brasfc-motor/lib/engine/attributes.ts
  var TECHNICAL = ["passe", "finalizacao", "drible", "dominio", "cruzamento", "cabeceio", "desarme", "tecnica"];
  var PHYSICAL = ["velocidade", "aceleracao", "resistencia", "forca", "agilidade", "impulsao"];
  var MENTAL = ["visao", "posicionamento", "antecipacao", "concentracao", "decisoes", "compostura", "trabalhoEquipe"];
  var GOALKEEPING = ["reflexos", "posicionamentoGol", "saidas", "defesa", "reposicao", "jogoAereo"];
  var ALL_ATTRIBUTES = [...TECHNICAL, ...PHYSICAL, ...MENTAL, ...GOALKEEPING];
  var ATTRIBUTE_LABELS = {
    passe: "Passe",
    finalizacao: "Finalização",
    drible: "Drible",
    dominio: "Domínio",
    cruzamento: "Cruzamento",
    cabeceio: "Cabeceio",
    desarme: "Desarme",
    tecnica: "Técnica",
    velocidade: "Velocidade",
    aceleracao: "Aceleração",
    resistencia: "Resistência",
    forca: "Força",
    agilidade: "Agilidade",
    impulsao: "Impulsão",
    visao: "Visão",
    posicionamento: "Posicionamento",
    antecipacao: "Antecipação",
    concentracao: "Concentração",
    decisoes: "Decisões",
    compostura: "Compostura",
    trabalhoEquipe: "Trabalho em equipe",
    reflexos: "Reflexos",
    posicionamentoGol: "Posicionamento (gol)",
    saidas: "Saídas",
    defesa: "Defesa",
    reposicao: "Reposição",
    jogoAereo: "Jogo aéreo"
  };
  function roleGroup(p) {
    switch (p) {
      case "GOL":
        return "GOL";
      case "ZAG":
        return "ZAG";
      case "LD":
      case "LE":
        return "LAT";
      case "VOL":
        return "VOL";
      case "MC":
        return "MC";
      case "MEI":
        return "MEI";
      case "PD":
      case "PE":
        return "PON";
      case "ATA":
        return "ATA";
    }
  }
  var OVERALL_WEIGHTS = {
    GOL: { reflexos: 5, posicionamentoGol: 4, defesa: 4, saidas: 3, jogoAereo: 3, reposicao: 2, concentracao: 2, decisoes: 1, compostura: 1, agilidade: 1 },
    ZAG: { desarme: 5, posicionamento: 5, cabeceio: 4, forca: 3, antecipacao: 3, impulsao: 2, concentracao: 2, decisoes: 2, passe: 1, velocidade: 1, compostura: 1 },
    LAT: { desarme: 3, velocidade: 3, resistencia: 3, cruzamento: 3, posicionamento: 3, passe: 2, aceleracao: 2, drible: 1, antecipacao: 2, trabalhoEquipe: 2, decisoes: 1 },
    VOL: { desarme: 4, posicionamento: 4, passe: 3, antecipacao: 3, resistencia: 3, trabalhoEquipe: 3, forca: 2, decisoes: 2, concentracao: 2, dominio: 1 },
    MC: { passe: 4, visao: 3, decisoes: 3, dominio: 3, resistencia: 3, tecnica: 2, trabalhoEquipe: 3, desarme: 1, posicionamento: 1, compostura: 1, finalizacao: 1 },
    MEI: { passe: 4, visao: 5, tecnica: 4, drible: 3, dominio: 3, decisoes: 2, compostura: 2, finalizacao: 2, agilidade: 1 },
    PON: { drible: 4, velocidade: 4, aceleracao: 4, cruzamento: 3, tecnica: 2, finalizacao: 2, agilidade: 2, dominio: 2, passe: 1, decisoes: 1 },
    ATA: { finalizacao: 6, compostura: 3, posicionamento: 3, cabeceio: 2, dominio: 2, antecipacao: 2, velocidade: 2, aceleracao: 2, forca: 2, tecnica: 1, decisoes: 1 }
  };
  function computeOverall(attrs, position) {
    const weights = OVERALL_WEIGHTS[roleGroup(position)];
    let total = 0;
    let sum = 0;
    for (const [k, w] of Object.entries(weights)) {
      total += attrs[k] * w;
      sum += w;
    }
    return Math.round(total / sum);
  }
  var ARCHETYPES = {
    GOL: [
      { id: "reflexo", label: "Goleiro de reflexos", mod: { reflexos: 8, agilidade: 6, saidas: -4, reposicao: -3 } },
      { id: "seguro", label: "Goleiro seguro", mod: { posicionamentoGol: 6, defesa: 6, jogoAereo: 4, reflexos: -3 } },
      { id: "libero", label: "Goleiro com os pés", mod: { reposicao: 10, saidas: 6, passe: 8, compostura: 4, jogoAereo: -4 } }
    ],
    ZAG: [
      { id: "xerife", label: "Zagueiro xerife", mod: { forca: 8, cabeceio: 7, impulsao: 5, passe: -6, velocidade: -4 } },
      { id: "construtor", label: "Zagueiro construtor", mod: { passe: 9, visao: 6, compostura: 6, forca: -4, cabeceio: -3 } },
      { id: "rapido", label: "Zagueiro rápido", mod: { velocidade: 9, aceleracao: 7, antecipacao: 4, forca: -4, cabeceio: -3 } }
    ],
    LAT: [
      { id: "apoiador", label: "Lateral apoiador", mod: { cruzamento: 8, drible: 6, resistencia: 5, desarme: -5, posicionamento: -4 } },
      { id: "defensivo", label: "Lateral defensivo", mod: { desarme: 7, posicionamento: 7, forca: 3, cruzamento: -5, drible: -5 } },
      { id: "veloz", label: "Lateral veloz", mod: { velocidade: 9, aceleracao: 8, cruzamento: 2, forca: -5, cabeceio: -3 } }
    ],
    VOL: [
      { id: "marcador", label: "Volante marcador", mod: { desarme: 8, forca: 6, antecipacao: 5, visao: -6, tecnica: -5 } },
      { id: "construtor", label: "Volante construtor", mod: { passe: 8, visao: 7, compostura: 5, desarme: -4, forca: -3 } },
      { id: "incansavel", label: "Volante incansável", mod: { resistencia: 10, trabalhoEquipe: 7, velocidade: 3, tecnica: -5, finalizacao: -4 } }
    ],
    MC: [
      { id: "box", label: "Meia box-to-box", mod: { resistencia: 8, forca: 4, finalizacao: 5, desarme: 3, visao: -5 } },
      { id: "armador", label: "Meia armador", mod: { passe: 8, visao: 8, tecnica: 5, forca: -6, desarme: -5 } },
      { id: "tatico", label: "Meia tático", mod: { posicionamento: 7, decisoes: 7, trabalhoEquipe: 6, drible: -5, velocidade: -4 } }
    ],
    MEI: [
      { id: "camisa10", label: "Camisa 10 clássico", mod: { visao: 9, passe: 7, tecnica: 6, velocidade: -6, resistencia: -5 } },
      { id: "driblador", label: "Meia driblador", mod: { drible: 9, agilidade: 7, aceleracao: 5, visao: -4, passe: -3 } },
      { id: "chegada", label: "Meia de chegada", mod: { finalizacao: 8, posicionamento: 6, compostura: 5, passe: -5, visao: -4 } }
    ],
    PON: [
      { id: "velocista", label: "Ponta velocista", mod: { velocidade: 10, aceleracao: 9, drible: 3, passe: -5, visao: -5 } },
      { id: "driblador", label: "Ponta driblador", mod: { drible: 10, agilidade: 7, tecnica: 5, forca: -6, cabeceio: -5 } },
      { id: "cruzador", label: "Ponta cruzador", mod: { cruzamento: 10, passe: 5, visao: 3, drible: -4, finalizacao: -4 } }
    ],
    ATA: [
      { id: "finalizador", label: "Finalizador", mod: { finalizacao: 9, compostura: 7, posicionamento: 6, passe: -6, desarme: -6 } },
      { id: "pivo", label: "Centroavante pivô", mod: { forca: 10, cabeceio: 9, impulsao: 6, velocidade: -7, drible: -5 } },
      { id: "velocista", label: "Atacante de profundidade", mod: { velocidade: 10, aceleracao: 9, antecipacao: 5, forca: -6, cabeceio: -5 } }
    ]
  };
  var clamp2 = (v) => Math.max(20, Math.min(99, Math.round(v)));
  function generateAttributes(position, target, rng, archetypeId) {
    const group = roleGroup(position);
    const options = ARCHETYPES[group];
    const arche = options.find((a) => a.id === archetypeId) ?? rng.pick(options);
    const weights = OVERALL_WEIGHTS[group];
    const attrs = {};
    for (const k of ALL_ATTRIBUTES) {
      const relevant = (weights[k] ?? 0) > 0;
      const isGk = GOALKEEPING.includes(k);
      let base;
      if (group === "GOL") base = isGk ? target : k === "finalizacao" || k === "drible" || k === "cruzamento" ? target - 35 : target - 18;
      else base = isGk ? 25 + rng.int(0, 10) : relevant ? target : target - 12;
      attrs[k] = base + (arche.mod[k] ?? 0) + rng.int(-5, 5);
    }
    for (let i = 0; i < 3; i++) {
      const delta = target - computeOverall(attrs, position);
      if (delta === 0) break;
      for (const k of Object.keys(weights)) attrs[k] += delta;
    }
    for (const k of ALL_ATTRIBUTES) attrs[k] = clamp2(attrs[k]);
    return { attributes: attrs, archetype: arche.id };
  }
  function averageOf(attrs, keys) {
    return keys.reduce((s, k) => s + attrs[k], 0) / keys.length;
  }

  // vendor/brasfc-motor/lib/engine/stats.ts
  function emptyTeamStats() {
    return {
      goals: 0,
      shots: 0,
      shotsOnTarget: 0,
      xg: 0,
      passes: 0,
      passesCompleted: 0,
      possessionTicks: 0,
      corners: 0,
      fouls: 0,
      offsides: 0,
      yellows: 0,
      reds: 0,
      subs: 0,
      tackles: 0,
      interceptions: 0
    };
  }
  function emptyPlayerStats() {
    return {
      minutes: 0,
      goals: 0,
      assists: 0,
      shots: 0,
      shotsOnTarget: 0,
      passes: 0,
      passesCompleted: 0,
      keyPasses: 0,
      dribbles: 0,
      dribblesFailed: 0,
      tackles: 0,
      interceptions: 0,
      clearances: 0,
      aerialsWon: 0,
      foulsCommitted: 0,
      foulsWon: 0,
      saves: 0,
      goalsConceded: 0,
      yellow: 0,
      red: 0,
      offsides: 0,
      errorsLeadingToGoal: 0,
      rating: 6,
      condition: 100
    };
  }
  var OTHER = { home: "away", away: "home" };
  function teamStatsFromEvents(events) {
    const t = { home: emptyTeamStats(), away: emptyTeamStats() };
    for (const e of events) {
      if (!e.side) continue;
      const s = t[e.side];
      switch (e.type) {
        case "goal":
          s.goals++;
          if (!e.data?.ownGoal) s.shotsOnTarget++;
          break;
        case "shot":
          s.shots++;
          s.xg += Number(e.data?.xg ?? 0);
          break;
        case "shot_saved":
          t[OTHER[e.side]].shotsOnTarget++;
          break;
        case "pass":
          s.passes++;
          s.passesCompleted++;
          break;
        case "pass_fail":
          s.passes++;
          break;
        case "corner":
          s.corners++;
          break;
        case "foul":
          s.fouls++;
          break;
        case "offside":
          s.offsides++;
          break;
        case "yellow":
          s.yellows++;
          break;
        case "red":
          s.reds++;
          break;
        case "sub":
          s.subs++;
          break;
        case "tackle":
          s.tackles++;
          break;
        case "interception":
          s.interceptions++;
          break;
      }
    }
    for (const side of ["home", "away"]) t[side].xg = Math.round(t[side].xg * 100) / 100;
    return t;
  }
  function intervals(m) {
    const out = /* @__PURE__ */ new Map();
    for (const s of m.states.values()) out.set(s.id, [s.minutesIn, s.minuteOut ?? m.tick]);
    return out;
  }
  function playerStatsFromEvents(m) {
    const stats = {};
    const span = intervals(m);
    const get = (id) => id ? stats[id] ?? (stats[id] = emptyPlayerStats()) : null;
    for (const [id, [a, b]] of span) {
      const p = get(id);
      p.minutes = Math.max(0, Math.round((b - a) / 60));
      p.condition = Math.round(m.states.get(id).condition);
    }
    for (const e of m.events) {
      const p = get(e.player);
      switch (e.type) {
        case "goal": {
          if (!e.data?.ownGoal) {
            p.goals++;
            p.shotsOnTarget++;
          }
          const assist = get(e.data?.assist);
          if (assist) assist.assists++;
          const err = get(e.data?.error);
          if (err) err.errorsLeadingToGoal++;
          for (const [id, [a, b]] of span) {
            const st = m.states.get(id);
            if (st.side !== e.side && e.tick >= a && e.tick <= b) stats[id].goalsConceded++;
          }
          break;
        }
        case "shot": {
          p.shots++;
          const kp = get(e.data?.keyPassFrom);
          if (kp) kp.keyPasses++;
          break;
        }
        case "shot_saved": {
          if (p) p.saves++;
          const shooter = get(e.other);
          if (shooter) shooter.shotsOnTarget++;
          break;
        }
        case "pass":
          p.passes++;
          p.passesCompleted++;
          break;
        case "pass_fail":
          p.passes++;
          break;
        case "dribble":
          p.dribbles++;
          break;
        case "dribble_fail":
          p.dribblesFailed++;
          break;
        case "tackle":
          p.tackles++;
          break;
        case "interception":
          p.interceptions++;
          break;
        case "clearance":
          p.clearances++;
          break;
        case "aerial":
          if (p) p.aerialsWon++;
          break;
        case "foul": {
          p.foulsCommitted++;
          const v = get(e.other);
          if (v) v.foulsWon++;
          break;
        }
        case "yellow":
          p.yellow++;
          break;
        case "red":
          p.red++;
          break;
        case "offside":
          p.offsides++;
          break;
      }
    }
    for (const [id, s] of Object.entries(stats)) {
      const info = m.player(id);
      s.rating = rate(s, info.position);
    }
    return stats;
  }
  function rate(s, position) {
    if (s.minutes === 0) return 6;
    const g = roleGroup(position);
    const def = g === "ZAG" || g === "LAT" || g === "VOL";
    const gk = g === "GOL";
    let r = 6;
    r += s.goals * (g === "ATA" ? 1 : 1.25);
    r += s.assists * 0.7;
    r += s.keyPasses * 0.12;
    r += (s.shotsOnTarget - s.goals) * 0.08 - (s.shots - s.shotsOnTarget) * 0.04;
    r += s.passesCompleted * (g === "MC" || g === "MEI" || g === "VOL" ? 4e-3 : 3e-3);
    r -= (s.passes - s.passesCompleted) * (g === "MEI" ? 0.015 : 0.02);
    r += s.dribbles * 0.08 - s.dribblesFailed * 0.04;
    r += s.tackles * (def ? 0.03 : 0.02) + s.interceptions * (def ? 0.025 : 0.015) + s.clearances * (def ? 0.03 : 0.01);
    r += s.aerialsWon * 0.04;
    r += s.foulsWon * 0.03 - s.foulsCommitted * 0.07;
    r -= s.yellow * 0.3 + s.red * 1.6 + s.offsides * 0.03 + s.errorsLeadingToGoal * 0.6;
    if (gk) r += s.saves * 0.25 - s.goalsConceded * 0.3;
    else if (def) r -= s.goalsConceded * 0.12;
    if (s.minutes < 25) r = 6 + (r - 6) * (s.minutes / 25);
    return Math.round(Math.max(3, Math.min(10, r)) * 10) / 10;
  }
  function computeResult(m) {
    const stats = teamStatsFromEvents(m.events);
    stats.home.possessionTicks = m.possession.home;
    stats.away.possessionTicks = m.possession.away;
    return {
      seed: m.seed,
      homeGoals: m.score.home,
      awayGoals: m.score.away,
      events: m.events,
      decisions: m.applied,
      stats,
      players: playerStatsFromEvents(m),
      addedTime: [...m.added],
      durationTicks: m.tick
    };
  }
  function possessionPct(stats) {
    const total = stats.home.possessionTicks + stats.away.possessionTicks || 1;
    const home = Math.round(stats.home.possessionTicks / total * 100);
    return { home, away: 100 - home };
  }

  // vendor/brasfc-motor/lib/engine/ai-coach.ts
  var COACH_PROFILES = {
    pragmatico: { id: "pragmatico", label: "Pragmático", mentality: "equilibrada", style: "contra-ataque", formations: ["4-4-2", "4-2-3-1", "4-3-3"], adaptability: 0.8, risk: 0.4 },
    ofensivo: { id: "ofensivo", label: "Ofensivo", mentality: "ofensiva", style: "vertical", formations: ["4-3-3", "3-4-3", "4-2-2-2"], adaptability: 0.5, risk: 0.8 },
    reativo: { id: "reativo", label: "Reativo", mentality: "defensiva", style: "contra-ataque", formations: ["4-4-2", "5-3-2", "4-2-3-1"], adaptability: 0.7, risk: 0.3 },
    posse: { id: "posse", label: "Jogo de posse", mentality: "equilibrada", style: "posse", formations: ["4-3-3", "4-2-3-1", "3-5-2"], adaptability: 0.5, risk: 0.5 },
    pressao: { id: "pressao", label: "Pressão alta", mentality: "ofensiva", style: "pressao", formations: ["4-3-3", "4-2-3-1", "3-4-3"], adaptability: 0.6, risk: 0.7 },
    retranqueiro: { id: "retranqueiro", label: "Retranqueiro", mentality: "defensiva", style: "bola-longa", formations: ["5-3-2", "4-4-2", "3-5-2"], adaptability: 0.4, risk: 0.2 },
    equilibrado: { id: "equilibrado", label: "Equilibrado", mentality: "equilibrada", style: "laterais", formations: ["4-2-3-1", "4-3-3", "4-4-2"], adaptability: 0.6, risk: 0.5 }
  };
  var clamp5 = (v) => Math.max(1, Math.min(5, Math.round(v)));
  var clamp3 = (v) => Math.max(1, Math.min(3, Math.round(v)));
  function planAgainst(profile, base, s, roll) {
    const out = {};
    const reasons = [];
    if (!s.samples) return { instructions: out, reasons };
    const go = (k) => roll(k) < profile.adaptability;
    if (s.highPress && go("press")) {
      out.construcao = 3;
      out.profundidade = clamp5(base.profundidade + 1);
      reasons.push("Rival pressiona alto: saída direta e bolas nas costas.");
    }
    if (s.highLine && s.fastForwards && go("line")) {
      out.profundidade = clamp5((out.profundidade ?? base.profundidade) + 1);
      out.aoRecuperar = "contra-ataque";
      reasons.push("Linha alta do rival: atacantes rápidos atacam o espaço.");
    }
    if (s.lowBlock && go("block")) {
      out.amplitude = clamp5(base.amplitude + 1);
      out.corredor = 3;
      out.ritmo = clamp5(base.ritmo - 1);
      reasons.push("Rival se fecha atrás: amplitude e paciência.");
    }
    if (s.attackingFullbacks && go("fb")) {
      out.aoRecuperar = "contra-ataque";
      out.corredor = 3;
      reasons.push("Laterais do rival sobem muito: explorar os lados na transição.");
    }
    if (s.centralFocus && go("center")) {
      out.compactacao = clamp5(base.compactacao + 1);
      out.amplitude = clamp5((out.amplitude ?? base.amplitude) - 1);
      reasons.push("Rival concentra o jogo pelo meio: fechar o corredor central.");
    }
    if (s.wideFocus && go("wide")) {
      out.laterais = clamp3(base.laterais - 1);
      reasons.push("Rival ataca pelos lados: laterais mais contidos.");
    }
    return { instructions: out, reasons };
  }
  function inMatchAdjustment(profile, cur, mentality, v, done, roll) {
    const options = [];
    const late = v.half === 2 && v.minute >= 60;
    if (v.playersOnPitch < v.oppPlayersOnPitch && !done.has("menos")) {
      options.push({ key: "menos", change: { linha: clamp5(cur.linha - 1), compactacao: clamp5(cur.compactacao + 1), pressao: clamp5(cur.pressao - 1) }, reason: "Com um a menos, o time se compacta." });
    }
    if (v.goalDiff < 0 && late && !done.has("buscar")) {
      const bold = profile.risk >= 0.5 || v.minute >= 75;
      options.push({ key: "buscar", change: { presencaArea: clamp5(cur.presencaArea + 1), ritmo: clamp5(cur.ritmo + 1) }, mentality: bold && !mentality.includes("ofensiva") ? "ofensiva" : void 0, reason: "Atrás no placar: mais gente na área e mais ritmo." });
    }
    if (v.goalDiff > 0 && v.half === 2 && v.minute >= 75 && !done.has("segurar")) {
      options.push({ key: "segurar", change: { compactacao: clamp5(cur.compactacao + 1), aoRecuperar: "reter", linha: clamp5(cur.linha - 1) }, mentality: mentality.includes("ofensiva") ? "equilibrada" : void 0, reason: "Vencendo no fim: controlar o jogo e proteger a área." });
    }
    if (v.minute >= 25 && v.shotsAgainst >= v.shotsFor + 5 && v.onTargetAgainst >= 3 && !done.has("proteger")) {
      options.push({ key: "proteger", change: { compactacao: clamp5(cur.compactacao + 1), bloco: clamp3(cur.bloco - 1) }, reason: "Rival finaliza muito: bloco mais baixo e compacto." });
    }
    if (v.avgCondition < 62 && cur.pressao >= 3 && !done.has("poupar")) {
      options.push({ key: "poupar", change: { pressao: clamp5(cur.pressao - 1) }, reason: "Time cansado: pressão menos intensa." });
    }
    if (v.minute >= 20 && v.oppDefLine > 38 && v.fastForwards && !done.has("costas")) {
      options.push({ key: "costas", change: { profundidade: clamp5(cur.profundidade + 1), passe: clamp3(cur.passe + 1) }, reason: "Linha do rival alta: bolas nas costas." });
    }
    if (v.minute >= 30 && v.possession >= 58 && v.shotsFor <= v.shotsAgainst + 1 && !done.has("abrir")) {
      options.push({ key: "abrir", change: { amplitude: clamp5(cur.amplitude + 1), corredor: 3 }, reason: "Muita posse e pouca chance: abrir o campo." });
    }
    if (!options.length) return null;
    const pick2 = options[0];
    if (pick2.key !== "menos" && roll > 0.25 + profile.adaptability * 0.75) return null;
    return pick2;
  }

  // vendor/brasfc-motor/lib/engine/match.ts
  var OTHER2 = { home: "away", away: "home" };
  var HALF_LENGTH = PITCH.length / 2;
  var DEFENSIVE = /* @__PURE__ */ new Set(["ZAG", "LD", "LE", "VOL"]);
  var ATTACKING = /* @__PURE__ */ new Set(["ATA", "PD", "PE", "MEI"]);
  var LEVEL_REFERENCE = 56;
  function matchLevelShift(home, away) {
    let sum = 0;
    let n = 0;
    for (const setup of [home, away]) {
      const byId = new Map(setup.players.map((p) => [p.id, p]));
      for (const id of setup.tactic.lineup) {
        const p = byId.get(id);
        if (!p || p.position === "GOL") continue;
        for (const v of Object.values(p.attributes)) {
          sum += v;
          n++;
        }
      }
    }
    if (!n) return 0;
    return Math.round((sum / n - LEVEL_REFERENCE) * 10) / 10;
  }
  function shiftSetup(setup, shift, spread = 1) {
    if (!shift && spread === 1) return setup;
    return {
      ...setup,
      players: setup.players.map((p) => {
        const attributes = { ...p.attributes };
        for (const k of Object.keys(attributes)) attributes[k] = Math.max(1, Math.min(99, Math.round((LEVEL_REFERENCE + (attributes[k] - shift - LEVEL_REFERENCE) * spread) * 10) / 10));
        return { ...p, attributes };
      })
    };
  }
  var SHAPES = /* @__PURE__ */ new Map();
  function shapeOf(formation) {
    let v = SHAPES.get(formation);
    if (!v) {
      const f = FORMATIONS[formation];
      v = { threeBack: f.filter((x) => x.position === "ZAG").length === 3, wideForwards: f.filter((x) => x.position === "PD" || x.position === "PE").length };
      SHAPES.set(formation, v);
    }
    return v;
  }
  var THREE_BACK = /* @__PURE__ */ new Map();
  function threeBackOf(formation) {
    let v = THREE_BACK.get(formation);
    if (v === void 0) {
      v = FORMATIONS[formation].filter((x) => x.position === "ZAG").length === 3;
      THREE_BACK.set(formation, v);
    }
    return v;
  }
  var Match = class {
    constructor(opts, rapid = false) {
      __publicField(this, "rules");
      __publicField(this, "seed");
      __publicField(this, "teams");
      __publicField(this, "states", /* @__PURE__ */ new Map());
      __publicField(this, "events", []);
      __publicField(this, "applied", []);
      __publicField(this, "possession", { home: 0, away: 0 });
      __publicField(this, "score", { home: 0, away: 0 });
      __publicField(this, "tick", 0);
      __publicField(this, "phase", "first_half");
      __publicField(this, "half", 1);
      __publicField(this, "added", [0, 0]);
      __publicField(this, "period", 1);
      __publicField(this, "periodStarts", [0]);
      __publicField(this, "extraAdded", 0);
      __publicField(this, "aiTactics");
      __publicField(this, "profiles");
      __publicField(this, "opportunityEdge");
      __publicField(this, "ball");
      __publicField(this, "rng");
      __publicField(this, "allowDisallowedGoals");
      __publicField(this, "usePressingLanes");
      __publicField(this, "queue", { home: [], away: [] });
      __publicField(this, "replay", null);
      __publicField(this, "restart", null);
      __publicField(this, "deadUntil", 0);
      __publicField(this, "actAt", 0);
      __publicField(this, "lastTouch", null);
      /** passe que deixou o atual portador com a bola (para assistências) */
      __publicField(this, "lastPass", null);
      /** perdas de posse recentes (erros que levam a gol) */
      __publicField(this, "recentLosses", []);
      __publicField(this, "halfEnd", HALF_LENGTH_TICKS);
      __publicField(this, "stoppageSeconds", 0);
      __publicField(this, "kickoffSide", "home");
      /** janela de contra-ataque: até que tick cada lado está em transição rápida */
      __publicField(this, "counterUntil", { home: -1, away: -1 });
      /** "dia" de cada equipe (0,93–1,07): o mais forte nem sempre vence */
      __publicField(this, "form");
      /** deslocamento aplicado aos atributos (nível da partida − referência da calibração) */
      __publicField(this, "levelShift");
      /** Cache de quem está em campo (invalidado em substituições e expulsões). Não ordenar o retorno no lugar. */
      __publicField(this, "pitchCache", { home: null, away: null });
      __publicField(this, "targetCache", new Array(64));
      __publicField(this, "targetStamps", new Int32Array(64));
      __publicField(this, "targetStamp", 0);
      __publicField(this, "fitCache", /* @__PURE__ */ new Map());
      __publicField(this, "pendingPass", null);
      this.rules = { ...DEFAULT_RULES, ...opts.rules ?? {} };
      this.seed = opts.seed >>> 0;
      this.profiles = !rapid && this.rules.football?.equilibrium ? { home: matchProfile(opts.home, this.rules.football.positionAware), away: matchProfile(opts.away, this.rules.football.positionAware) } : null;
      const possessionBalance = this.profiles ? advantage(this.profiles.home, this.profiles.away, "home", this.rules.homeAdvantage) : 0;
      this.opportunityEdge = { home: possessionBalance, away: -possessionBalance };
      this.aiTactics = { home: opts.aiTactics?.home ?? true, away: opts.aiTactics?.away ?? true };
      this.allowDisallowedGoals = opts.version !== LEGACY_ENGINE_VERSION;
      this.usePressingLanes = (opts.version ?? ENGINE_VERSION) === ENGINE_VERSION;
      this.rng = createRng(this.seed);
      const formRng = createRng((this.seed ^ 2654435769) >>> 0);
      this.form = { home: 0.9 + formRng.next() * 0.2, away: 0.9 + formRng.next() * 0.2 };
      this.levelShift = rapid ? 0 : matchLevelShift(opts.home, opts.away);
      const spread = this.profiles ? 0.8 : this.rules.football ? 0.89 : 1;
      this.teams = {
        home: this.makeTeam(rapid ? opts.home : shiftSetup(opts.home, this.levelShift, spread), opts.ai?.home ?? true),
        away: this.makeTeam(rapid ? opts.away : shiftSetup(opts.away, this.levelShift, spread), opts.ai?.away ?? true)
      };
      if (opts.replay) {
        this.replay = /* @__PURE__ */ new Map();
        for (const d of opts.replay) {
          const list = this.replay.get(d.tick) ?? [];
          list.push(d);
          this.replay.set(d.tick, list);
        }
      }
      for (const side of ["home", "away"]) {
        const t = this.teams[side];
        t.tactic.lineup.forEach((id, slot) => {
          const p = t.byId.get(id);
          const spot = FORMATIONS[t.tactic.formation][slot];
          const [x, y] = rapid ? toAbs(side, (100 - spot.y) * PITCH.length / 100, spot.x * PITCH.width / 100) : this.slotTarget(side, slot, false, HALF_LENGTH, PITCH.width / 2);
          this.states.set(id, {
            id,
            side,
            slot,
            x,
            y,
            px: x,
            py: y,
            condition: p.condition,
            onPitch: true,
            sentOff: false,
            injured: false,
            yellow: 0,
            minutesIn: 0,
            minuteOut: null
          });
        });
      }
      this.ball = { x: HALF_LENGTH, y: PITCH.width / 2, px: HALF_LENGTH, py: PITCH.width / 2, owner: null, flight: null };
      this.setRestart({ type: "kickoff", side: "home", x: HALF_LENGTH, y: PITCH.width / 2 }, 0);
      this.emit("kickoff", { side: "home" });
    }
    makeTeam(setup, ai) {
      const tactic = { ...setup.tactic, lineup: [...setup.tactic.lineup], bench: [...setup.tactic.bench] };
      tactic.captains = sanitizeCaptains(tactic.captains, setup.players);
      tactic.playerOrders = sanitizeOrders(tactic.playerOrders, setup.players);
      const byId = new Map(setup.players.map((p) => [p.id, p]));
      if (tactic.lineup.length !== 11 || new Set(tactic.lineup).size !== 11 || tactic.lineup.some((id) => !byId.has(id))) {
        throw new Error(`Escalação inválida para ${setup.name}`);
      }
      if (!FORMATIONS[tactic.formation]) throw new Error(`Formação desconhecida: ${tactic.formation}`);
      tactic.bench = tactic.bench.filter((id) => byId.has(id) && !tactic.lineup.includes(id)).slice(0, 12);
      const instructions = tactic.instructions ?? presetInstructions(tactic.mentality, tactic.style);
      const shape = FORMATIONS[tactic.formation];
      const roles = shape.map((_, i) => {
        const r = tactic.roles?.[i];
        return r && ROLES[r] ? r : defaultRoleForSlot(shape, i);
      });
      return {
        setup,
        tactic,
        params: this.matchParams(tactic.mentality, tactic.style, instructions, tactic.formation),
        instructions,
        roles,
        coach: setup.coach ?? COACH_PROFILES.equilibrado,
        aiDone: /* @__PURE__ */ new Set(),
        counterPressUntil: -1,
        byId,
        subsUsed: 0,
        windows: [],
        usedBench: /* @__PURE__ */ new Set(),
        gkId: tactic.lineup[0],
        ai,
        regainTick: -100
      };
    }
    // ──────────────────────────────────────────────── consultas
    get minute() {
      return Math.floor(this.tick / 60);
    }
    matchParams(mentality, style, instructions, formation) {
      const p = withFormation(paramsFromInstructions(mentality, style, instructions), formation);
      if (!this.rules.football) return p;
      p.boxDefense = 1 + (p.boxDefense - 1) * 0.44;
      p.pressDistance = 12 + (p.pressDistance - 12) * 0.6;
      p.pressers = Math.min(2, p.pressers);
      p.width = 1 + (p.width - 1) * 0.62;
      p.support = 0.5 + (p.support - 0.5) * 0.6;
      p.defLine = 31 + (p.defLine - 31) * 0.67;
      p.blockLength = 39 + (p.blockLength - 39) * 0.62;
      p.shortBias *= 0.55;
      p.longBias *= 0.55;
      p.wideBias *= 0.55;
      p.counterBoost *= 0.7;
      p.tempo = (2.55 + (p.tempo - 2.55) * 0.42) / this.rules.football.pace;
      p.progressWeight = 1 + (p.progressWeight - 1) * 0.64;
      p.safetyWeight = 1 + (p.safetyWeight - 1) * 0.66;
      p.passAccuracy = 1 + (p.passAccuracy - 1) * (this.profiles ? 0.36 : 0.62);
      p.fatigueCost += Math.max(0, instructions.pressao - 2) * 6e-3 + Math.max(0, instructions.ritmo - 3) * 0.012;
      return p;
    }
    get elapsedMinute() {
      const starts = [0, 45, 90, 105];
      return starts[this.period - 1] + Math.floor((this.tick - this.periodStarts[this.period - 1]) / 60);
    }
    get finished() {
      return this.phase === "finished";
    }
    /** Relógio de jogo no formato do placar ("45+2", "67"). */
    clock() {
      if (this.period > 2) return this.minuteLabel(this.tick);
      const regular = this.half === 1 ? 45 : 90;
      const elapsed = this.half === 1 ? this.tick : this.tick - this.halfEnd + 45 * 60;
      const m = Math.floor(elapsed / 60);
      const s = elapsed % 60;
      if (m >= regular && this.phase !== "finished") return `${regular}+${m - regular + 1}`;
      return `${String(Math.min(m, regular)).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
    }
    /** Minuto "oficial" de um tick (ex.: 47 no 1º tempo vira "45+2"). */
    minuteLabel(tick) {
      if (this.periodStarts.length > 2 && tick >= this.periodStarts[2]) {
        const second = this.periodStarts.length > 3 && tick >= this.periodStarts[3];
        const limit2 = second ? 120 : 105;
        const minute = (second ? 106 : 91) + Math.floor((tick - this.periodStarts[second ? 3 : 2]) / 60);
        return (minute > limit2 ? limit2 + "+" + (minute - limit2) : minute) + "'";
      }
      const secondStart = this.periodStarts[1] ?? this.halfEnd;
      const half2 = tick >= secondStart && this.halfEnd > 0 && (this.half === 2 || this.phase === "finished");
      if (!half2) {
        const m2 = Math.floor(tick / 60) + 1;
        return m2 > 45 ? `45+${m2 - 45}` : `${m2}'`;
      }
      const m = Math.floor((tick - secondStart) / 60) + 46;
      return m > 90 ? `90+${m - 90}` : `${m}'`;
    }
    player(id) {
      return this.teams.home.byId.get(id) ?? this.teams.away.byId.get(id);
    }
    dirtyPitch() {
      this.pitchCache.home = null;
      this.pitchCache.away = null;
    }
    onPitch(side) {
      let out = this.pitchCache[side];
      if (out) return out;
      out = [];
      for (const s of this.states.values()) if (s.side === side && s.onPitch) out.push(s);
      this.pitchCache[side] = out;
      return out;
    }
    bench(side) {
      const t = this.teams[side];
      return t.tactic.bench.filter((id) => !t.usedBench.has(id)).map((id) => t.byId.get(id));
    }
    subsLeft(side) {
      return this.rules.maxSubs - this.teams[side].subsUsed;
    }
    /** Recebe uma decisão do treinador; ela é aplicada no momento permitido pelas regras. */
    submit(side, decision) {
      if (this.finished || this.replay) return;
      this.queue[side].push(decision);
    }
    /** A troca de posições entre titulares não depende de uma parada nem consome uma substituição. */
    swapPositions(side, first, second) {
      if (this.finished || this.replay) return "Este confronto já terminou ou é uma reprodução.";
      this.applyDecision(side, { type: "swap", first, second }, false, true);
      return this.applied.at(-1)?.rejected;
    }
    /** Reposiciona os jogadores em campo sem avançar o relógio. */
    placeFormation(side, decision) {
      if (this.finished || this.replay) return "Este confronto já terminou ou é uma reprodução.";
      this.applyDecision(side, decision, false, true);
      return this.applied.at(-1)?.rejected;
    }
    /** Confere e prepara uma mudança no intervalo sem avançar o relógio. */
    prepareInterval(side, decision) {
      if (this.phase !== "half_time" || this.replay) return "O confronto ainda não está no intervalo.";
      this.applyDecision(side, decision, false);
      return this.applied.at(-1)?.rejected;
    }
    captain(side) {
      const eligible = this.onPitch(side).filter((player) => !player.injured && !player.sentOff);
      return this.teams[side].tactic.captains?.find((id) => eligible.some((p) => p.id === id)) ?? eligible[0]?.id ?? null;
    }
    pending(side) {
      return [...this.queue[side]];
    }
    // ──────────────────────────────────────────────── laço principal
    /** Avança um segundo de jogo. Retorna false quando a partida terminou. */
    step() {
      if (this.finished) return false;
      for (const s of this.states.values()) {
        s.px = s.x;
        s.py = s.y;
      }
      this.ball.px = this.ball.x;
      this.ball.py = this.ball.y;
      this.applyDecisions();
      if (this.phase === "half_time") {
        this.startPeriod();
        return true;
      }
      const dead = this.restart !== null;
      if (dead && this.tick >= this.deadUntil) this.takeRestart();
      else if (!dead) this.live();
      this.movePlayers();
      this.fatigue();
      if (this.ball.owner || this.ball.flight) {
        const side = this.ball.owner ? this.states.get(this.ball.owner).side : this.lastTouch?.side;
        if (side) this.possession[side]++;
      }
      this.tick++;
      this.checkClock();
      return !this.finished;
    }
    /** Simula até o fim (modo resultado / servidor). */
    runToEnd() {
      let guard = 0;
      while (this.step() && guard++ < 2e4) {
      }
      return this.result();
    }
    result() {
      return computeResult(this);
    }
    // ──────────────────────────────────────────────── tempo e fases
    checkClock() {
      if (this.period > 2) {
        const regularEnd = this.periodStarts[this.period - 1] + 15 * 60;
        if (this.tick === regularEnd) this.extraAdded = Math.min(3, Math.max(1, Math.round(this.stoppageSeconds / 60)));
        if (this.tick >= regularEnd + this.extraAdded * 60) {
          if (this.period === 3) {
            this.phase = "half_time";
            this.emit("extra_half", {});
          } else this.endMatch();
        }
        return;
      }
      if (this.phase === "first_half" && this.tick === HALF_LENGTH_TICKS) {
        this.added[0] = this.addedMinutes(1);
        this.halfEnd = HALF_LENGTH_TICKS + this.added[0] * 60;
      }
      if (this.phase === "first_half" && this.tick >= this.halfEnd && this.tick >= HALF_LENGTH_TICKS) {
        this.phase = "half_time";
        this.emit("half_time", {});
        return;
      }
      if (this.phase === "second_half") {
        const regularEnd = this.halfEnd + HALF_LENGTH_TICKS;
        if (this.tick === regularEnd) this.added[1] = this.addedMinutes(2);
        if (this.tick >= regularEnd + this.added[1] * 60 && this.tick >= regularEnd) {
          const rules = this.rules.football;
          if (rules?.extraTime && this.score.home + rules.aggregate[0] === this.score.away + rules.aggregate[1]) {
            this.phase = "half_time";
            this.emit("extra_time", {});
          } else this.endMatch();
        }
      }
    }
    addedMinutes(half) {
      const stopped = this.stoppageSeconds;
      this.stoppageSeconds = 0;
      if (this.rules.football?.shortStoppage) {
        const extra2 = stopped * (half === 1 ? 0.38 : 0.5) / 60;
        return Math.max(1, Math.min(half === 1 ? 4 : 7, Math.round(extra2 + (half === 1 ? 0 : 0.9))));
      }
      const extra = Math.round(stopped / 60);
      return Math.max(half === 1 ? 1 : 2, Math.min(half === 1 ? 5 : 8, extra + 1));
    }
    endMatch() {
      this.phase = "finished";
      this.ball.owner = null;
      this.ball.flight = null;
      this.emit("full_time", {});
    }
    startPeriod() {
      this.period++;
      this.periodStarts.push(this.tick);
      if (this.period > 2) {
        this.startExtraPeriod();
        return;
      }
      this.half = 2;
      this.phase = "second_half";
      for (const s of this.states.values()) if (s.onPitch) s.condition = Math.min(100, s.condition + 4);
      this.halfEnd = this.tick;
      this.kickoffSide = "away";
      this.ball.owner = null;
      this.ball.flight = null;
      this.setRestart({ type: "kickoff", side: "away", x: HALF_LENGTH, y: PITCH.width / 2 }, 0);
      this.emit("second_half", {});
      this.tick++;
    }
    startExtraPeriod() {
      this.phase = "second_half";
      this.stoppageSeconds = 0;
      this.extraAdded = 0;
      for (const s of this.states.values()) if (s.onPitch) s.condition = Math.min(100, s.condition + 2);
      const first = this.seed & 1 ? "home" : "away";
      const side = this.period === 3 ? first : OTHER2[first];
      this.kickoffSide = side;
      this.ball.owner = null;
      this.ball.flight = null;
      this.lastPass = null;
      this.setRestart({ type: "kickoff", side, x: HALF_LENGTH, y: PITCH.width / 2 }, 0);
      this.emit(this.period === 3 ? "kickoff" : "extra_second", { side, data: { extra: true } });
      this.tick++;
    }
    // ──────────────────────────────────────────────── decisões do treinador
    applyDecisions() {
      const replayed = this.replay?.get(this.tick) ?? [];
      for (const d of replayed) {
        if (d.beforeTick && !d.rejected && !this.teams[d.side].ai) this.applyDecision(d.side, d.decision, true, true);
      }
      for (const side of ["home", "away"]) {
        if (this.replay && !this.teams[side].ai) {
          for (const d of replayed) if (d.side === side && !d.beforeTick && !d.rejected) this.applyDecision(side, d.decision, true);
          continue;
        }
        if (this.teams[side].ai) this.aiManager(side);
        const keep = [];
        for (const d of this.queue[side]) {
          const needsStop = d.type === "sub";
          const stopped = this.restart !== null || this.phase === "half_time";
          if (needsStop && !stopped) keep.push(d);
          else this.applyDecision(side, d, false);
        }
        this.queue[side] = keep;
      }
    }
    applyDecision(side, d, fromReplay, beforeTick) {
      const t = this.teams[side];
      this.fitCache.clear();
      const record = (rejected) => this.applied.push({ tick: this.tick, side, decision: d, ...beforeTick ? { beforeTick } : {}, ...rejected ? { rejected } : {} });
      if (d.type === "individual") {
        const player = this.states.get(d.playerId);
        const info = t.byId.get(d.playerId);
        const slot2 = player && FORMATIONS[t.tactic.formation][player.slot];
        if (!player?.onPitch || player.side !== side || !info || !slot2 || d.order && (!fitsOrder(d.order, info.position) || !fitsOrder(d.order, slot2.position))) {
          return record("Instrução incompatível com o atleta em campo");
        }
        const orders = { ...t.tactic.playerOrders };
        if (d.order) orders[d.playerId] = d.order;
        else delete orders[d.playerId];
        t.tactic.playerOrders = orders;
        record();
        this.emit("tactic", { side, player: d.playerId, data: { kind: "individual", value: d.order ?? "padrao" } });
        return;
      }
      if (d.type === "role") {
        const player = this.states.get(d.playerId);
        const shape = FORMATIONS[t.tactic.formation];
        const slot2 = player && shape[player.slot];
        const role = d.role && Object.hasOwn(ROLES, d.role) ? ROLES[d.role] : null;
        if (!player?.onPitch || player.side !== side || !slot2 || d.role && !role?.positions.includes(slot2.position)) {
          return record("Função incompatível com a posição em campo");
        }
        t.roles[player.slot] = role?.id ?? defaultRoleForSlot(shape, player.slot);
        record();
        this.emit("tactic", { side, player: d.playerId, data: { kind: "role", value: t.roles[player.slot] } });
        return;
      }
      if (d.type === "freedom") {
        if (![1, 2, 3].includes(d.value)) return record("Liberdade criativa inválida");
        t.tactic.freedom = d.value;
        record();
        this.emit("tactic", { side, data: { kind: "freedom", value: d.value } });
        return;
      }
      if (d.type === "captains") {
        const eligible = sanitizeCaptains(d.order, [...t.byId.values()]);
        if (d.order.length && eligible?.length !== d.order.length) return record("Hierarquia de capitães inválida");
        t.tactic.captains = eligible;
        record();
        this.emit("tactic", { side, player: this.captain(side) ?? void 0, data: { kind: "captains" } });
        return;
      }
      if (d.type === "mentality" || d.type === "style") {
        const custom = overridesOf(t.instructions, presetInstructions(t.tactic.mentality, t.tactic.style));
        if (d.type === "mentality") t.tactic.mentality = d.value;
        else t.tactic.style = d.value;
        t.instructions = { ...presetInstructions(t.tactic.mentality, t.tactic.style), ...custom };
        t.params = this.matchParams(t.tactic.mentality, t.tactic.style, t.instructions, t.tactic.formation);
        record();
        this.emit("tactic", { side, data: { kind: d.type, value: d.value } });
        return;
      }
      if (d.type === "instructions") {
        t.instructions = { ...d.value };
        t.params = this.matchParams(t.tactic.mentality, t.tactic.style, t.instructions, t.tactic.formation);
        record();
        this.emit("tactic", { side, data: { kind: "instructions" } });
        return;
      }
      if (d.type === "formation") {
        const active = this.onPitch(side).map((s) => s.id);
        const size = FORMATIONS[d.value].length;
        const named = d.lineup.filter((id) => active.includes(id));
        const vacancies = d.lineup.filter((id) => !active.includes(id));
        const valid = d.lineup.length === size && named.length === active.length && new Set(named).size === named.length && vacancies.every((id) => id === "" || this.states.get(id)?.side === side && !this.states.get(id)?.onPitch);
        if (!valid) return record("Escalação não corresponde aos atletas em campo");
        const gone = [...t.tactic.lineup].filter((id) => !active.includes(id));
        t.tactic.formation = d.value;
        const lineup = d.lineup.map((id) => active.includes(id) ? id : "");
        lineup.forEach((id, slot2) => {
          const st = id ? this.states.get(id) : null;
          if (st) st.slot = slot2;
        });
        t.tactic.lineup = lineup.map((id) => id || gone.shift() || "");
        const gk = lineup.findIndex((_, i) => FORMATIONS[d.value][i].position === "GOL");
        if (gk >= 0 && lineup[gk]) t.gkId = lineup[gk];
        t.params = this.matchParams(t.tactic.mentality, t.tactic.style, t.instructions, d.value);
        t.roles = FORMATIONS[d.value].map((_, i) => {
          const r = d.roles?.[i];
          return r && ROLES[r] ? r : defaultRoleForSlot(FORMATIONS[d.value], i);
        });
        this.dirtyPitch();
        record();
        this.emit("tactic", { side, data: { kind: "formation", value: d.value } });
        return;
      }
      if (d.type === "move") {
        const st = this.states.get(d.playerId);
        const formation = FORMATIONS[t.tactic.formation];
        const occupied = this.onPitch(side).some((s) => s.slot === d.slot);
        if (!st?.onPitch || st.side !== side || st.sentOff || !Number.isInteger(d.slot) || d.slot < 0 || d.slot >= formation.length) return record("Escolha um atleta seu em campo e uma posição válida");
        if (occupied) return record("A posição está ocupada: troque os dois atletas de lugar");
        const from = st.slot;
        const leaving = t.tactic.lineup[d.slot];
        t.tactic.lineup[d.slot] = st.id;
        t.tactic.lineup[from] = leaving && leaving !== st.id ? leaving : "";
        st.slot = d.slot;
        if (formation[d.slot].position === "GOL") t.gkId = st.id;
        else if (t.gkId === st.id) t.gkId = this.onPitch(side).find((s) => formation[s.slot]?.position === "GOL")?.id ?? t.gkId;
        this.dirtyPitch();
        record();
        this.emit("tactic", { side, player: st.id, data: { kind: "move", value: formation[d.slot].position } });
        return;
      }
      if (d.type === "swap") {
        const first = this.states.get(d.first);
        const second = this.states.get(d.second);
        if (!first?.onPitch || !second?.onPitch || first.side !== side || second.side !== side || first === second || first.sentOff || second.sentOff || t.tactic.lineup[first.slot] !== first.id || t.tactic.lineup[second.slot] !== second.id) return record("Escolha dois atletas do seu time que estejam em campo");
        [t.tactic.lineup[first.slot], t.tactic.lineup[second.slot]] = [second.id, first.id];
        [first.slot, second.slot] = [second.slot, first.slot];
        if (t.gkId === first.id) t.gkId = second.id;
        else if (t.gkId === second.id) t.gkId = first.id;
        record();
        this.emit("tactic", { side, player: first.id, other: second.id, data: { kind: "swap" } });
        return;
      }
      const out = this.states.get(d.outId);
      const incoming = t.byId.get(d.inId);
      const halfTime = this.phase === "half_time";
      let reason = null;
      if (!out || out.side !== side || !out.onPitch) reason = "Jogador que sai não está em campo";
      else if (!incoming || !t.tactic.bench.includes(d.inId) || t.usedBench.has(d.inId)) reason = "Reserva indisponível";
      else if (t.subsUsed >= this.rules.maxSubs) reason = "Limite de substituições atingido";
      else if (!halfTime && !t.windows.includes(this.tick) && t.windows.length >= this.rules.maxWindows) reason = "Janelas de substituição esgotadas";
      else if (d.slot !== void 0 && d.slot !== out.slot && (!Number.isInteger(d.slot) || d.slot < 0 || d.slot >= FORMATIONS[t.tactic.formation].length || this.onPitch(side).some((s) => s.slot === d.slot))) reason = "A posição escolhida para o reserva não está vaga";
      if (reason) {
        if (!fromReplay) record(reason);
        return;
      }
      if (!halfTime && !t.windows.includes(this.tick)) t.windows.push(this.tick);
      t.subsUsed++;
      t.usedBench.add(d.inId);
      out.onPitch = false;
      out.minuteOut = this.tick;
      this.dirtyPitch();
      const slot = d.slot ?? out.slot;
      if (slot !== out.slot) t.tactic.lineup[out.slot] = "";
      this.states.set(d.inId, {
        id: d.inId,
        side,
        slot,
        x: out.x,
        y: out.y,
        px: out.x,
        py: out.y,
        condition: incoming.condition,
        onPitch: true,
        sentOff: false,
        injured: false,
        yellow: 0,
        minutesIn: this.tick,
        minuteOut: null
      });
      this.dirtyPitch();
      t.tactic.lineup[slot] = d.inId;
      if (t.gkId === d.outId) t.gkId = d.inId;
      if (this.ball.owner === d.outId) this.ball.owner = d.inId;
      this.stoppageSeconds += 30;
      record();
      this.emit("sub", { side, player: d.inId, other: d.outId });
    }
    /** O que o banco de um time consegue observar agora (sem dados ocultos do rival). */
    matchView(side) {
      const opp = OTHER2[side];
      let shotsFor = 0;
      let shotsAgainst = 0;
      let onTargetAgainst = 0;
      for (const e of this.events) {
        if (e.type === "shot") e.side === side ? shotsFor++ : shotsAgainst++;
        else if (e.type === "shot_saved" && e.side === side || e.type === "goal" && e.side === opp) onTargetAgainst++;
      }
      const mine = this.onPitch(side);
      const theirs = this.onPitch(opp);
      const oppDef = theirs.filter((s) => s.id !== this.teams[opp].gkId).map((s) => toRel(opp, s.x, s.y)[0]).sort((a, b) => a - b).slice(0, 4);
      const fwd = mine.filter((s) => ["ATA", "PD", "PE"].includes(this.player(s.id).position));
      const total = this.possession.home + this.possession.away || 1;
      return {
        minute: this.minute,
        half: this.half,
        goalDiff: this.score[side] - this.score[opp],
        shotsFor,
        shotsAgainst,
        onTargetAgainst,
        possession: this.possession[side] / total * 100,
        avgCondition: mine.reduce((acc, s) => acc + s.condition, 0) / Math.max(1, mine.length),
        playersOnPitch: mine.length,
        oppPlayersOnPitch: theirs.length,
        // A altura da linha rival só é lida quando o rival está defendendo (nós com a bola).
        oppDefLine: this.ball.owner && this.states.get(this.ball.owner)?.side === side ? oppDef.reduce((a, b) => a + b, 0) / Math.max(1, oppDef.length) : 0,
        fastForwards: fwd.length > 0 && fwd.reduce((acc, s) => acc + this.player(s.id).attributes.velocidade, 0) / fwd.length >= 70
      };
    }
    /** Treinador automático: substitui lesionados e cansados e ajusta instruções conforme o jogo. */
    aiManager(side) {
      const t = this.teams[side];
      if (this.queue[side].length) return;
      const stopped = this.restart !== null || this.phase === "half_time";
      if (stopped && t.subsUsed < this.rules.maxSubs) {
        const minute = this.rules.football ? this.elapsedMinute : this.minute;
        const candidates = this.onPitch(side).filter((s) => s.injured || minute >= 58 && s.condition < 66 || minute >= 70 && s.condition < 72 && s.yellow > 0 || !!this.rules.football && minute >= 45 && s.condition < 74 && (this.player(s.id)?.matchReadiness?.load ?? 0) > 55).sort((a, b) => Number(b.injured) - Number(a.injured) || a.condition - b.condition);
        const newWindow = !t.windows.includes(this.tick) && this.phase !== "half_time";
        const canOpen = !newWindow || t.windows.length < this.rules.maxWindows;
        if (candidates.length && canOpen) {
          const maxNow = candidates[0].injured ? 2 : t.windows.length >= this.rules.maxWindows - 1 ? 3 : 2;
          for (const out of candidates.slice(0, Math.min(maxNow, this.rules.maxSubs - t.subsUsed))) {
            const slotPos = FORMATIONS[t.tactic.formation][out.slot]?.position ?? this.player(out.id).position;
            const aware = this.rules.football?.positionAware;
            const best = this.bench(side).filter((p) => (!aware || p.position === "GOL" === (slotPos === "GOL")) && !this.queue[side].some((q) => q.type === "sub" && q.inId === p.id)).sort((a, b) => fitScore(b, slotPos, aware) - fitScore(a, slotPos, aware) + (this.rules.football ? (b.condition - a.condition) * 0.22 : 0))[0];
            if (best) this.queue[side].push({ type: "sub", outId: out.id, inId: best.id });
          }
        }
      }
      if (this.rules.redCardReorg !== false && this.aiTactics[side]) {
        const plan = this.redCardPlan(side, stopped);
        if (plan) this.queue[side].push(plan);
      }
      if (this.aiTactics[side] && this.tick % 300 === 0 && this.tick >= 15 * 60 && this.phase !== "half_time") {
        const visible = this.matchView(side);
        const view = this.rules.football ? decisionView(visible, this.rules.football, side, this.elapsedMinute) : visible;
        const adj = inMatchAdjustment(t.coach, t.instructions, t.tactic.mentality, view, t.aiDone, hashNoise(this.tick, side === "home" ? 7 : 11, 3) * 0.5 + 0.5);
        if (adj) {
          t.aiDone.add(adj.key);
          if (adj.mentality && adj.mentality !== t.tactic.mentality) this.queue[side].push({ type: "mentality", value: adj.mentality });
          const custom = overridesOf(t.instructions, presetInstructions(t.tactic.mentality, t.tactic.style));
          const nextPreset = presetInstructions(adj.mentality ?? t.tactic.mentality, t.tactic.style);
          this.queue[side].push({ type: "instructions", value: { ...nextPreset, ...custom, ...adj.change } });
        }
      }
    }
    /** Vaga aberta por expulsão numa posição defensiva → decisão de reorganização (uma vez por vaga). */
    redCardPlan(side, stopped) {
      const t = this.teams[side];
      const formation = FORMATIONS[t.tactic.formation];
      const pitch = this.onPitch(side);
      if (pitch.length >= formation.length) return null;
      const taken = new Set(pitch.map((s) => s.slot));
      const vacant = formation.map((_, i) => i).find((i) => !taken.has(i) && DEFENSIVE.has(formation[i].position));
      if (vacant === void 0) return null;
      const key = `reorg:${vacant}:${pitch.length}`;
      if (t.aiDone.has(key)) return null;
      const attackers = pitch.filter((s) => ATTACKING.has(formation[s.slot]?.position) && !s.injured);
      if (!attackers.length) {
        t.aiDone.add(key);
        return null;
      }
      const need = formation[vacant].position;
      const newWindow = !t.windows.includes(this.tick) && this.phase !== "half_time";
      const canSub = stopped && t.subsUsed < this.rules.maxSubs && (!newWindow || t.windows.length < this.rules.maxWindows);
      const aware = this.rules.football?.positionAware;
      const best = this.bench(side).filter((p) => p.position !== "GOL" || need === "GOL").sort((a, b) => fitScore(b, need, aware) - fitScore(a, need, aware))[0];
      if (canSub && best && (aware ? slotFit(best, need) : positionFit(best.position, need)) >= 0.6) {
        const out = [...attackers].sort((a, b) => a.condition - b.condition || this.player(a.id).attributes.desarme - this.player(b.id).attributes.desarme)[0];
        t.aiDone.add(key);
        return { type: "sub", outId: out.id, inId: best.id, slot: vacant };
      }
      if (!stopped && t.subsUsed < this.rules.maxSubs && best) return null;
      const mover = [...attackers].sort((a, b) => fitScore(this.player(b.id), need, aware) - fitScore(this.player(a.id), need, aware))[0];
      t.aiDone.add(key);
      return { type: "move", playerId: mover.id, slot: vacant };
    }
    // ──────────────────────────────────────────────── posicionamento
    /** Posição-alvo de um atleta pela formação, fase do jogo e posição da bola. */
    slotTarget(side, slot, inPossession, ballX, ballY) {
      const t = this.teams[side];
      const formation = FORMATIONS[t.tactic.formation];
      const s = formation[Math.min(slot, formation.length - 1)];
      const p = t.params;
      const [bx, by] = toRel(side, ballX, ballY);
      const depth = (100 - s.y) / 100;
      const lateral = s.x / 100 * PITCH.width;
      let ax;
      let ay;
      const order = t.tactic.playerOrders?.[t.tactic.lineup[slot]];
      const adjustment = order && fitsOrder(order, s.position) ? PLAYER_ORDERS[order] : null;
      if (s.position === "GOL") {
        const libero = t.roles[slot] === "gk-libero" ? inPossession ? 1 : 0.6 : 0;
        ax = Math.max(3, Math.min(16 + libero * 8, 4 + (bx - 30) * (0.12 + libero * 0.08)));
        ay = PITCH.width / 2 + (by - PITCH.width / 2) * 0.15;
        return toAbs(side, adjustment ? clamp4(ax + (inPossession ? adjustment.attack : adjustment.defend), 2, 23) : ax, ay);
      }
      const chosen = ROLES[t.roles[slot] ?? DEFAULT_ROLE[s.position]];
      const std = ROLES[DEFAULT_ROLE[s.position]];
      const attack = chosen.space.attack - std.space.attack;
      const defend = chosen.space.defend - std.space.defend;
      const narrow = chosen.space.narrow - std.space.narrow;
      if (inPossession) {
        const line = clamp4(p.defLine + 10 + (bx - 52) * 0.4, 20, 64);
        const span = Math.min(p.blockLength + 14 + p.spacing, 98 - line);
        const shape = shapeOf(t.tactic.formation);
        const attackDepth = this.profiles ? 0.47 + (depth - 0.47) * 0.86 : depth;
        ax = line + (attackDepth - 0.24) / 0.6 * span;
        if ((s.position === "LD" || s.position === "LE") && bx > 45) ax += 8 * p.support + 4;
        if (shape.threeBack && (s.position === "LD" || s.position === "LE") && bx > 35) ax += 9 * (0.6 + p.support * 0.8);
        if (shape.wideForwards === 0 && (s.position === "MC" || s.position === "MEI") && bx > 40) ax += 6;
        ax += attack * (bx > 40 ? 1 : 0.5);
        const wide = s.x <= 25 || s.x >= 75;
        if (bx > 40 && depth > 0.4 && depth < 0.7 && (s.position === "PD" || s.position === "PE" || s.position === "MEI" && wide)) ax += 12;
        if (bx > 40 && s.position === "MEI" && !wide && depth > 0.55) ax += 5;
        if (this.rules.football && bx > 36 && s.position === "VOL" && (s.x < 46 || s.x > 54)) {
          ax += by < PITCH.width / 2 === s.x < 50 ? 5 : -3;
        }
        if (bx > 70 && (s.position === "MC" || s.position === "MEI")) ax += p.boxRunners * 3;
        ay = PITCH.width / 2 + (lateral - PITCH.width / 2) * p.width;
        ay += (PITCH.width / 2 - ay) * Math.min(0.8, Math.max(-0.3, narrow / 20));
        ay += (by - PITCH.width / 2) * 0.12;
      } else {
        let line = clamp4(p.defLine + (bx - 52) * 0.28, 11, 52);
        const threeBack = threeBackOf(t.tactic.formation);
        const effDepth = threeBack && (s.position === "LD" || s.position === "LE") ? 0.3 : depth;
        line = Math.min(line, Math.max(8, bx - 4));
        const span = bx < 40 ? p.blockLength * (0.62 + bx / 40 * 0.38) / Math.sqrt(p.boxDefense) : p.blockLength;
        ax = line + (effDepth - 0.24) / 0.6 * span;
        ax = Math.min(ax, Math.max(line + 4, bx + 6));
        ax += defend;
        if (this.rules.football && bx < 65 && s.position === "VOL" && (s.x < 46 || s.x > 54)) {
          ax += by < PITCH.width / 2 === s.x < 50 ? 1 : -5;
        }
        const narrowCB = threeBack && s.position === "ZAG" ? 0.62 : 0.72;
        ay = PITCH.width / 2 + (lateral - PITCH.width / 2) * narrowCB + (by - PITCH.width / 2) * 0.32;
      }
      const jitter = inPossession ? 0 : Math.max(0, 0.6 - this.execution(side)) * 6;
      if (jitter > 0.05) {
        ax += hashNoise(this.tick >> 3, slot, side === "home" ? 1 : 2) * jitter;
        ay += hashNoise(this.tick >> 3, slot + 17, side === "home" ? 3 : 4) * jitter;
      }
      if (adjustment) {
        ax += inPossession ? adjustment.attack : adjustment.defend;
        ay += (ay - PITCH.width / 2) * adjustment.width;
      }
      [ax, ay] = clampToPitch(ax, ay);
      return toAbs(side, ax, ay);
    }
    /**
     * Linha prevista para o próximo segundo: a defesa que está subindo continua subindo.
     * Atacantes que leem o jogo usam esta previsão para não ficarem impedidos na linha-burra.
     */
    predictedOffsideLine(attacking) {
      return this.defensiveLine(attacking, true);
    }
    offsideLine(attacking) {
      return this.defensiveLine(attacking, false);
    }
    /** As duas maiores coordenadas bastam. Empates continuam contando dois defensores. */
    defensiveLine(attacking, predicted) {
      let first = -Infinity, second = -Infinity;
      const fromHome = attacking === "home";
      for (const player of this.onPitch(OTHER2[attacking])) {
        const x = fromHome ? player.x : PITCH.length - player.x;
        const previous = fromHome ? player.px : PITCH.length - player.px;
        const at = predicted ? x + Math.min(0, x - previous) * 1.2 : x;
        if (at >= first) {
          second = first;
          first = at;
        } else if (at > second) second = at;
      }
      const ball = fromHome ? this.ball.x : PITCH.length - this.ball.x;
      return Math.max(second, ball, HALF_LENGTH);
    }
    movePlayers() {
      const ownerState = this.ball.owner ? this.states.get(this.ball.owner) : null;
      const posSide = ownerState?.side ?? (this.ball.flight ? this.lastTouch?.side ?? null : this.restart?.side ?? null);
      const focusX = this.ball.flight ? this.ball.flight.toX : this.ball.x;
      const focusY = this.ball.flight ? this.ball.flight.toY : this.ball.y;
      const pressers = /* @__PURE__ */ new Map();
      if (ownerState && this.restart === null) {
        const def = OTHER2[ownerState.side];
        const dt = this.teams[def];
        const p = dt.params;
        const gegen = this.tick < dt.counterPressUntil;
        const pressersN = Math.max(1, (gegen ? Math.max(p.pressers, this.rules.football ? 2 : 3) : p.pressers) - (this.execution(def) < 0.35 ? 1 : 0));
        const pressDist = gegen ? Math.max(p.pressDistance, 20) : p.pressDistance;
        const near = this.onPitch(def).filter((s) => s.id !== this.teams[def].gkId).map((s) => ({ s, d: dist(s.x, s.y, ownerState.x, ownerState.y) })).sort((a, b) => a.d - b.d);
        const [cax] = toRel(ownerState.side, ownerState.x, ownerState.y);
        const danger = cax > 68 ? 2 : 0;
        near.forEach((n, i) => {
          if (i === 0 && n.d < Math.max(pressDist, 12)) pressers.set(n.s.id, pressers.size);
          else if (i < pressersN && n.d < pressDist) pressers.set(n.s.id, pressers.size);
          else if (i < 1 + danger && n.d < 14) pressers.set(n.s.id, pressers.size);
        });
      }
      const lines = { home: this.offsideLine("home"), away: this.offsideLine("away") };
      const predicted = { home: this.predictedOffsideLine("home"), away: this.predictedOffsideLine("away") };
      const targets = this.targetCache;
      const stamp = ++this.targetStamp;
      const target = (side, slot, inPos) => {
        const key = (side === "home" ? 0 : 32) + (inPos ? 16 : 0) + slot;
        if (this.targetStamps[key] !== stamp) {
          targets[key] = this.slotTarget(side, slot, inPos, focusX, focusY);
          this.targetStamps[key] = stamp;
        }
        return targets[key];
      };
      const marks = posSide && this.restart === null ? this.assignMarking(OTHER2[posSide], pressers, focusX, focusY, target) : /* @__PURE__ */ new Map();
      for (const s of this.states.values()) {
        if (!s.onPitch || s.id === this.ball.owner) continue;
        const mine = posSide === s.side;
        let [tx, ty] = target(s.side, s.slot, mine);
        const info = this.player(s.id);
        if (pressers.has(s.id) && ownerState) {
          const [ox, oy] = toRel(s.side, ownerState.x, ownerState.y);
          const rank = this.usePressingLanes ? pressers.get(s.id) : 0;
          if (!rank) [tx, ty] = toAbs(s.side, ox - 1.2, oy);
          else {
            const width = 2.2 * Math.ceil(rank / 2);
            const direction = oy < PITCH.width / 2 ? 1 : -1;
            const lateral = width * direction * (rank % 2 ? 1 : -1);
            [tx, ty] = toAbs(s.side, ...clampToPitch(ox - 1.8 - rank * 0.4, oy + lateral));
          }
        } else if (mine && s.id !== this.teams[s.side].gkId) {
          const [rx, ry] = toRel(s.side, tx, ty);
          const read = Math.min(1, info.attributes.antecipacao / 85);
          const line = lines[s.side] + (Math.min(lines[s.side], predicted[s.side]) - lines[s.side]) * read;
          const attacker = info.position === "ATA" || info.position === "PD" || info.position === "PE" || info.position === "MEI";
          const depthDrive = attacker && (info.attributes.velocidade + info.attributes.antecipacao) / 2 > 68 ? 6 * (0.5 + this.teams[s.side].params.runDepth) * Math.min(1.3, this.relativeBias(s).run) : 0;
          const at = info.attributes;
          const margin = -(0.8 + (100 - at.antecipacao) / 60);
          const passImminent = ownerState?.side === s.side && this.actAt - this.tick <= 1;
          const risk = passImminent ? Math.max(4e-3, 0.05 - at.antecipacao * 4e-4 - at.decisoes * 1e-4) : 0;
          const overshoot = attacker && risk > 0 && this.rng.next() < risk ? 0.8 : margin;
          [tx, ty] = toAbs(s.side, Math.min(rx + depthDrive, line + overshoot), ry);
        } else if (marks.has(s.id)) {
          [tx, ty] = marks.get(s.id);
        } else if (!mine && this.ball.flight && this.ball.flight.target === null) {
          const d2 = dist(s.x, s.y, focusX, focusY);
          if (d2 < 12) [tx, ty] = [focusX, focusY];
        }
        if (this.restart) {
          const r = this.restart;
          if (r.type === "corner" || r.type === "free_kick" && inBox(...toRel(r.side, r.x, r.y))) {
            [tx, ty] = this.setPieceTarget(s, r);
          }
        }
        const speed = this.speed(s);
        const d = dist(s.x, s.y, tx, ty);
        if (d > 0.05) {
          const k = Math.min(1, speed / d);
          s.x += (tx - s.x) * k;
          s.y += (ty - s.y) * k;
        }
      }
      if (ownerState && this.restart === null && this.tick < this.actAt) this.carry(ownerState);
      if (ownerState) {
        this.ball.x = ownerState.x;
        this.ball.y = ownerState.y;
      }
    }
    /**
     * Marcação: cada defensor (sem a bola) acompanha o adversário mais próximo da sua zona,
     * posicionado entre ele e o gol. Quem tem bom posicionamento/antecipação marca mais justo.
     */
    assignMarking(defSide, pressers, ballX, ballY, target) {
      const out = /* @__PURE__ */ new Map();
      const attSide = OTHER2[defSide];
      const attackers = [];
      for (const player of this.onPitch(attSide)) {
        if (player.id === this.ball.owner || player.id === this.teams[attSide].gkId) continue;
        const [x, lateral] = toRel(attSide, player.x, player.y);
        if (x > 45) attackers.push({ player, lateral });
      }
      if (!attackers.length) return out;
      const defense = this.teams[defSide];
      const pairs = [];
      const manMarking = defense.params.manMarking;
      const formationSlots = FORMATIONS[defense.tactic.formation];
      const reachMark = manMarking ? 16 : 11;
      for (const d of this.onPitch(defSide)) {
        if (d.id === defense.gkId || pressers.has(d.id)) continue;
        const home = target ? target(defSide, d.slot, false) : this.slotTarget(defSide, d.slot, false, ballX, ballY);
        const isCB = formationSlots[d.slot]?.position === "ZAG";
        for (const { player: a, lateral } of attackers) {
          if (isCB && !manMarking && Math.abs(lateral - PITCH.width / 2) > 15) continue;
          if (Math.abs(home[0] - a.x) >= reachMark || Math.abs(home[1] - a.y) >= reachMark) continue;
          const dd = dist(home[0], home[1], a.x, a.y);
          if (dd < reachMark) pairs.push({ d, a, home, dist: dd });
        }
      }
      if (!pairs.length) return out;
      pairs.sort((x, y) => x.dist - y.dist);
      const taken = /* @__PURE__ */ new Set();
      const used = /* @__PURE__ */ new Set();
      for (const { d, a, home } of pairs) {
        if (used.has(d.id) || taken.has(a.id)) continue;
        used.add(d.id);
        taken.add(a.id);
        const at = this.player(d.id).attributes;
        const tight = manMarking ? 0.97 : 0.5 + (at.posicionamento + at.antecipacao) / 400;
        const [ax, ay] = toRel(defSide, a.x, a.y);
        const [gx, gy] = [0, PITCH.width / 2];
        const k = 1.6 / Math.max(1.6, Math.hypot(ax - gx, ay - gy));
        const mx = ax + (gx - ax) * k;
        const my = ay + (gy - ay) * k;
        const [hx, hy] = toRel(defSide, ...home);
        out.set(d.id, toAbs(defSide, hx + (mx - hx) * tight, hy + (my - hy) * tight));
      }
      return out;
    }
    setPieceTarget(s, r) {
      const info = this.player(s.id);
      const attacking = s.side === r.side;
      const [rx] = toRel(r.side, r.x, r.y);
      if (rx < 70) return [s.x, s.y];
      const aerial = info.attributes.cabeceio + info.attributes.impulsao;
      if (attacking) {
        if (s.id === this.teams[s.side].gkId) return [s.x, s.y];
        if (aerial > 120 || ["ZAG", "ATA"].includes(info.position)) {
          const off2 = s.slot * 37 % 14 - 7;
          return toAbs(r.side, PITCH.length - 9 + s.slot % 3, PITCH.width / 2 + off2);
        }
        return toAbs(r.side, PITCH.length - 24, PITCH.width / 2 + s.slot * 23 % 20 - 10);
      }
      if (s.id === this.teams[s.side].gkId) return toAbs(r.side, PITCH.length - 1.5, PITCH.width / 2);
      const off = s.slot * 41 % 18 - 9;
      return toAbs(r.side, PITCH.length - 7, PITCH.width / 2 + off);
    }
    speed(s) {
      const a = this.player(s.id).attributes;
      const territorial = this.rules.football?.territorial;
      const base = territorial ? mobility(a.velocidade, a.aceleracao, s.condition) : 3 + a.velocidade * 0.042 + a.aceleracao * 0.01;
      const t = this.teams[s.side];
      const counter = this.tick < this.counterUntil[s.side] ? 1.1 : t.params.counterBoost && this.tick - t.regainTick < 8 ? 1 + 0.08 * t.params.counterBoost : 1;
      const other = this.teams[OTHER2[s.side]];
      const recover = this.tick - other.regainTick < 6 ? 1 + 0.08 * (t.params.retreat - 0.5) : 1;
      const injured = s.injured ? 0.6 : 1;
      return base * (territorial ? 1 : this.physFactor(s)) * counter * recover * injured * (1 + (this.homeBoost(s.side) - 1) * 0.5);
    }
    physFactor(s) {
      return 0.68 + 0.32 * (s.condition / 100);
    }
    techFactor(s) {
      const condition = 0.86 + 0.14 * (s.condition / 100);
      if (!this.rules.football?.positionAware) return condition;
      const slot = FORMATIONS[this.teams[s.side].tactic.formation][s.slot]?.position;
      const player = this.player(s.id);
      return slot && player ? condition * positionExecution(player, slot) : condition;
    }
    /** Execução coletiva 0–1 (domínio tático da equipe); 0,6 = referência da calibração. */
    execution(side) {
      return clamp4((this.teams[side].setup.familiarity?.execution ?? 60) / 100, 0, 1);
    }
    roleOf(s) {
      const t = this.teams[s.side];
      const pos = FORMATIONS[t.tactic.formation][s.slot]?.position ?? this.player(s.id).position;
      return ROLES[t.roles[s.slot] ?? DEFAULT_ROLE[pos]];
    }
    /** Inclinações da função escolhida divididas pelas da função padrão da posição. */
    relativeBias(s) {
      const t = this.teams[s.side];
      const pos = FORMATIONS[t.tactic.formation][s.slot]?.position ?? this.player(s.id).position;
      const role = this.roleOf(s).bias;
      const std = ROLES[DEFAULT_ROLE[pos]].bias;
      return {
        shoot: role.shoot / std.shoot,
        dribble: role.dribble / std.dribble,
        cross: role.cross / std.cross,
        progress: role.progress / std.progress,
        safe: role.safe / std.safe,
        run: role.run / std.run
      };
    }
    /**
     * Qualidade de leitura do atleta na função (0–100): compatibilidade dos atributos
     * com a função e domínio adquirido nela. Afeta a QUALIDADE das escolhas.
     */
    roleFit(s) {
      const role = this.roleOf(s);
      const key = `${s.id}:${role.id}:${s.slot}`;
      let v = this.fitCache.get(key);
      if (v === void 0) {
        const t = this.teams[s.side];
        const pos = FORMATIONS[t.tactic.formation][s.slot]?.position;
        const compat = roleCompatibility(this.player(s.id).attributes, role.id, pos);
        const fam = t.setup.familiarity?.roles?.[s.id] ?? 60;
        v = compat * 0.6 + fam * 0.4;
        this.fitCache.set(key, v);
      }
      return v;
    }
    homeBoost(side) {
      return (this.rules.homeAdvantage && side === "home" ? this.profiles ? HOME_FACTOR : this.rules.football ? 1.045 : 1.09 : 1) * this.form[side];
    }
    fatigue() {
      if (this.restart !== null && this.tick % 2 === 1) return;
      for (const s of this.states.values()) {
        if (!s.onPitch) continue;
        const a = this.player(s.id).attributes;
        const t = this.teams[s.side];
        const load = this.rules.football ? (this.player(s.id).matchReadiness?.load ?? 0) * 65e-5 : 0;
        const perMinute = 0.13 + (100 - a.resistencia) * 24e-4 + t.params.fatigueCost * 3 + load + (s.id === this.ball.owner ? 0.05 : 0);
        s.condition = Math.max(5, s.condition - perMinute / 60);
      }
    }
    // ──────────────────────────────────────────────── bola em jogo
    live() {
      const flight = this.ball.flight;
      if (flight) {
        this.ball.x += (flight.toX - this.ball.x) / Math.max(1, flight.arrive - this.tick);
        this.ball.y += (flight.toY - this.ball.y) / Math.max(1, flight.arrive - this.tick);
        if (this.tick >= flight.arrive) this.landFlight();
        return;
      }
      if (!this.ball.owner) {
        this.contestLooseBall(this.ball.x, this.ball.y);
        return;
      }
      const owner = this.states.get(this.ball.owner);
      if (this.tick >= this.actAt) this.act(owner);
      else this.pressureDuel(owner);
    }
    giveBall(id, reactionTicks) {
      const s = this.states.get(id);
      const previous = this.lastTouch?.side;
      this.ball.owner = id;
      this.ball.flight = null;
      this.ball.x = s.x;
      this.ball.y = s.y;
      if (previous && previous !== s.side) {
        this.teams[s.side].regainTick = this.tick;
        const [bx] = toRel(s.side, s.x, s.y);
        const committed = this.onPitch(OTHER2[s.side]).filter((o) => toRel(s.side, o.x, o.y)[0] < bx - 3).length;
        if (committed >= 5 && bx < 75) this.counterUntil[s.side] = this.tick + 9;
        const loser = this.teams[OTHER2[s.side]];
        if (loser.params.counterPress > 0) loser.counterPressUntil = this.tick + loser.params.counterPress;
      }
      this.lastTouch = { side: s.side, player: id };
      const a = this.player(id).attributes;
      const t = this.teams[s.side].params;
      const pressured = this.nearestOpponentDistance(s) < 4;
      const tempo = t.tempo * (1.25 - a.decisoes / 220) * (pressured ? 0.6 : 1);
      const counter = this.tick < this.counterUntil[s.side] ? this.rules.football ? 0.77 : 0.6 : t.counterBoost && this.tick - this.teams[s.side].regainTick < 6 ? 1 - 0.3 * t.counterBoost : 1;
      this.actAt = this.tick + Math.max(1, reactionTicks ?? Math.round(tempo * counter + this.rng.next() * 1.2));
    }
    nearestOpponentDistance(s) {
      let best = Infinity;
      for (const o of this.states.values()) {
        if (o.onPitch && o.side !== s.side) best = Math.min(best, dist(s.x, s.y, o.x, o.y));
      }
      return best;
    }
    /** Conduz a bola para frente quando há espaço; protege quando pressionado. */
    carry(owner) {
      const [ax, ay] = toRel(owner.side, owner.x, owner.y);
      const nearest = this.nearestOpponentDistance(owner);
      if (nearest < 3.5) return;
      for (const o of this.onPitch(OTHER2[owner.side])) {
        const [ox, oy] = toRel(owner.side, o.x, o.y);
        if (ox > ax && ox - ax < 7 && Math.abs(oy - ay) < 3.5) return;
      }
      const a = this.player(owner.id).attributes;
      const step = (2.2 + a.velocidade * 0.03 + a.drible * 0.01) * this.physFactor(owner);
      const targetY = ay + (PITCH.width / 2 - ay) * 0.06;
      const [nx, ny] = toAbs(owner.side, Math.min(PITCH.length - 3, ax + step), targetY);
      owner.x = nx;
      owner.y = ny;
    }
    /** Defensor colado tenta o desarme antes de o portador agir. */
    pressureDuel(owner) {
      const t = this.teams[OTHER2[owner.side]];
      for (const d of this.onPitch(OTHER2[owner.side])) {
        if (d.id === t.gkId) continue;
        if (dist(d.x, d.y, owner.x, owner.y) > 1.9) continue;
        const intent = (0.16 + t.params.pressers * 0.04) * t.params.aggression;
        if (this.rng.next() > intent) continue;
        this.tackleContest(d, owner, false);
        return;
      }
    }
    /** Disputa de desarme. Pode terminar em roubada, falta, ou portador mantendo a bola. */
    tackleContest(def, att, takeOn) {
      const da = this.player(def.id).attributes;
      const aa = this.player(att.id).attributes;
      const aggr = this.teams[def.side].params.aggression;
      const defScore = (da.desarme * 0.55 + da.posicionamento * 0.2 + da.forca * 0.15 + da.antecipacao * 0.1) * this.physFactor(def) * this.homeBoost(def.side) * Math.sqrt(aggr);
      const attScore = (aa.drible * 0.45 + aa.agilidade * 0.2 + aa.forca * 0.15 + aa.dominio * 0.2) * this.techFactor(att) * this.homeBoost(att.side) * (takeOn ? 0.88 : 1.15);
      const pWin = defScore / (defScore + attScore);
      const r = this.rng.next();
      const inOwnBox = inBox(...toRel(att.side, att.x, att.y));
      const caution = (def.yellow > 0 ? 0.55 : 1) * (inOwnBox ? 0.22 : 1);
      const foulChance = (0.075 + Math.max(0, 62 - da.desarme) / 500 + (1 - def.condition / 100) * 0.06 + (takeOn ? 0.03 : 0)) * caution * Math.pow(aggr, this.rules.football ? 1.18 : 1.6);
      const zone = this.rules.football ? inOwnBox ? 0.32 : 0.91 : 1;
      if (r < foulChance * zone * (this.rules.football?.discipline ?? 1)) {
        this.foul(def, att);
        return "foul";
      }
      if (this.rng.next() < pWin) {
        this.emit("tackle", { side: def.side, player: def.id, other: att.id, x: def.x, y: def.y });
        if (takeOn) this.emit("dribble_fail", { side: att.side, player: att.id, other: def.id });
        this.loss(att);
        this.injuryCheck(att, 2e-3);
        if (this.rng.next() < 0.78) this.giveBall(def.id);
        else this.looseBall(def.x, def.y, 5);
        return "won";
      }
      if (takeOn) {
        this.emit("dribble", { side: att.side, player: att.id, other: def.id, x: att.x, y: att.y });
        const [ax, ay] = toRel(att.side, att.x, att.y);
        [att.x, att.y] = toAbs(att.side, Math.min(PITCH.length - 9, ax + 3.5), ay);
        [def.x, def.y] = toAbs(att.side, ax - 1.5, ay + (this.rng.next() - 0.5) * 3);
      }
      return "lost";
    }
    loss(s) {
      this.recentLosses.push({ player: s.id, side: s.side, tick: this.tick });
      if (this.recentLosses.length > 12) this.recentLosses.shift();
    }
    injuryCheck(s, base) {
      if (s.injured || !s.onPitch) return;
      const player = this.player(s.id);
      const readiness = player.matchReadiness;
      const medical = this.rules.football ? 1 + (readiness?.load ?? 0) / 250 + (readiness?.returning ? 0.24 : 0) + Math.max(0, (player.age ?? 25) - 29) * 0.025 : 1;
      const p = base * (1.6 - s.condition / 100) * (1.3 - player.attributes.forca / 250) * medical * (this.rules.football ? 0.88 : 1);
      if (this.rng.next() < p) {
        s.injured = true;
        this.stoppageSeconds += 60;
        this.emit("injury", { side: s.side, player: s.id, x: s.x, y: s.y });
      }
    }
    // ──────────────────────────────────────────────── decisões do portador
    act(owner) {
      const side = owner.side;
      const info = this.player(owner.id);
      const a = info.attributes;
      const p = this.teams[side].params;
      const [ax, ay] = toRel(side, owner.x, owner.y);
      const mates = this.onPitch(side).filter((s) => s.id !== owner.id);
      const opps = this.onPitch(OTHER2[side]);
      const oppBox = this.teams[OTHER2[side]].params.boxDefense;
      const pressure = opps.filter((o) => dist(o.x, o.y, owner.x, owner.y) < (ax > 80 ? 3 * oppBox : 3)).length;
      const diff = this.score[side] - this.score[OTHER2[side]];
      const late = this.half === 2 && this.tick - this.halfEnd > 30 * 60;
      const bias = this.relativeBias(owner);
      const rb = (v) => 1 + (v - 1) * 0.3;
      const justWon = this.tick - this.teams[side].regainTick < 8;
      const freedom = this.rules.football ? (this.teams[side].tactic.freedom ?? 2) - 2 : 0;
      const safety = p.safetyWeight * rb(bias.safe) * (justWon ? 1 + 0.3 * (p.retain - 0.5) : 1) * (1 - freedom * 0.085);
      const ownHalf = ax < 35;
      const shortB = p.shortBias - (ownHalf ? p.buildDirect * 0.3 : 0);
      const longB = p.longBias + (ownHalf ? p.buildDirect * 0.5 : 0);
      const options = [];
      const xg = baseXg(ax, ay) * Math.pow(0.72, Math.min(2, pressure));
      const goalDist = Math.hypot(PITCH.length - ax, PITCH.width / 2 - ay);
      if (ax > 66) {
        let threshold = p.shotThreshold * (1.15 - a.compostura / 300);
        if (late && diff < 0) threshold *= 0.75;
        let u = xg >= threshold ? 0.26 + xg * 5 : xg >= threshold * 0.6 ? 0.04 + xg * 2 : xg;
        if (goalDist < 16 && xg < threshold && xg >= threshold * 0.6) u = Math.max(u, 0.06 + xg * 3 + (a.finalizacao - 60) / 300 + (a.compostura - 60) / 600);
        if (goalDist > 16.5 && goalDist < 28 && pressure === 0) u = Math.max(u, 0.04 + a.finalizacao / 330 + a.tecnica / 900 - (goalDist - 16.5) * 0.02);
        const restraint = this.rules.football && goalDist > 20 ? 0.8 : 1;
        options.push({ u: u * restraint * rb(bias.shoot), run: () => this.shoot(owner, false) });
      }
      const territorial = this.rules.football?.territorial;
      const visionRange = 22 + a.visao * 0.42;
      const line = this.offsideLine(side);
      for (const m of mates) {
        const d = dist(owner.x, owner.y, m.x, m.y);
        if (d < 4 || d > visionRange) continue;
        const mi = this.player(m.id);
        let [tx, ty] = toRel(side, m.x, m.y);
        const offside = tx > line + 0.3 && tx > HALF_LENGTH;
        const mateRun = this.relativeBias(m).run * (["ATA", "PD", "PE", "MEI"].includes(mi.position) ? 1 : 0.85);
        const runner = (mi.position === "ATA" || mi.position === "PD" || mi.position === "PE" || mi.position === "MEI" || mateRun >= 1.3) && mateRun > 0.6 && !offside;
        const spaceBehind = PITCH.length - 6 - line;
        const inCounter = this.tick < this.counterUntil[side];
        const depthNeed = (inCounter ? 8 : 16) * (1.5 - p.runDepth) / Math.max(0.6, rb(mateRun));
        const through = runner && tx > line - 7 && spaceBehind > depthNeed && a.visao > 50;
        let throughFactor = 1;
        if (through) {
          tx = Math.min(PITCH.length - 9, line + Math.min(20, spaceBehind * 0.55));
          if (!territorial) {
            const defenders = this.onPitch(OTHER2[side]);
            const defPace = defenders.reduce((acc, o) => acc + this.player(o.id).attributes.velocidade, 0) / (this.rules.football ? Math.max(1, defenders.length) : 11);
            throughFactor = clamp4((0.22 + (a.visao + a.passe) / 650 + (mi.attributes.velocidade - defPace) / 110 + (inCounter ? 0.15 : 0)) * (0.85 + 0.3 * p.runDepth), 0.1, 0.72);
          }
        }
        if (offside && this.rng.next() > (1 - (a.visao + a.decisoes) / 200) * 0.22 / (1 + (tx - line) * 0.8)) continue;
        const [absX, absY] = toAbs(side, tx, ty);
        let prob;
        if (through) {
          prob = clamp4(throughFactor * (0.8 + a.passe / 500), 0.15, 0.9);
          if (this.profiles) {
            const path = this.passSuccess(owner, absX, absY, opps, dist(owner.x, owner.y, absX, absY));
            if (territorial && this.profiles) {
              const rival = this.profiles[OTHER2[side]];
              const race = arrivalShare(
                mobility(mi.attributes.velocidade, mi.attributes.aceleracao, m.condition),
                mobility(rival.coverSpeed, rival.coverSpeed, rival.condition),
                spaceBehind * 0.06
              );
              prob = path * race;
            } else prob *= 0.58 + path * 0.42;
          }
        } else prob = this.passSuccess(owner, absX, absY, opps, d);
        const progress = tx - ax;
        const recvXg = baseXg(tx, ty);
        const space = Math.min(8, this.nearestOpponentDistanceTo(OTHER2[side], absX, absY));
        const pw = p.progressWeight * rb(bias.progress) * (this.tick < this.counterUntil[side] ? 1.4 : 1) * (justWon ? 1 - 0.2 * (p.retain - 0.5) : 1);
        let u = Math.pow(prob, 1.2 * safety) * (0.4 + Math.max(0, progress) * 0.032 * pw + recvXg * 5 + space * 0.025);
        if (territorial) u = 0.65 * u + 0.35 * territoryUtility(progress, prob, PITCH.length - tx, space);
        if (d < 18) u += 0.12 * shortB;
        if (d > 30) u += 0.12 * longB;
        if (Math.abs(ty - PITCH.width / 2) > 22) u += 0.1 * p.wideBias;
        if (progress < -6) u -= 0.08 * p.progressWeight;
        if (late && diff > 0 && progress < 0) u += 0.05;
        if (this.lastPass && this.lastPass.from === m.id && this.lastPass.to === owner.id && this.tick - this.lastPass.tick <= 4) u -= 0.22;
        u -= (1 - prob) * (ax < 35 ? 0.9 : ax < 55 ? 0.35 : 0.08);
        const runTicks = through ? Math.ceil(dist(m.x, m.y, absX, absY) / Math.max(4, this.speed(m))) : 0;
        options.push({ u, run: () => this.pass(owner, m, absX, absY, prob, offside, d, runTicks) });
      }
      if (ax > 76 && Math.abs(ay - PITCH.width / 2) > 15) {
        const targets = mates.filter((m) => inBox(...toRel(side, m.x, m.y))).length;
        const u = a.cruzamento / 100 * (targets ? 0.55 + targets * 0.08 : 0.1) * (1 + p.wideBias * 0.5) * rb(bias.cross);
        options.push({ u, run: () => this.cross(owner) });
      }
      const ahead = opps.map((o) => ({ o, rel: toRel(side, o.x, o.y) })).filter(({ rel }) => rel[0] > ax && rel[0] < ax + 6 && Math.abs(rel[1] - ay) < 4).sort((x, y) => x.rel[0] - y.rel[0])[0];
      if (ahead) {
        const skill = (a.drible + a.agilidade + a.aceleracao) / 3;
        const crowd = opps.filter((o) => dist(o.x, o.y, owner.x, owner.y) < 7).length;
        const u = skill / 100 * 0.6 * (ax > 60 ? 1.1 : 0.8) * (info.position === "ZAG" || info.position === "GOL" ? 0.3 : 1) * (crowd >= 2 ? 0.65 : 1) * rb(bias.dribble);
        options.push({ u, run: () => this.takeOn(owner, this.states.get(ahead.o.id)) });
      } else if (ax < PITCH.length - 18) {
        options.push({ u: 0.45 + a.drible / 400, run: () => this.carryAction(owner) });
      }
      if (ax < 35 && this.nearestOpponentDistance(owner) < 5) {
        options.push({ u: 0.32 + (ax < 20 ? this.rules.football ? 0.23 : 0.15 : 0) + (p.safetyWeight - 1) * 0.3 + (60 - a.compostura) / 250, run: () => this.clear(owner) });
      }
      if (!options.length) {
        this.carryAction(owner);
        return;
      }
      const fitMult = 1 + (56 - this.roleFit(owner)) / 100 * 0.8;
      const execMult = 1 - (this.execution(side) - 0.6) * 0.7;
      const temp = Math.max(0.05, 0.22 - a.decisoes / 650) * fitMult * execMult * (1 + freedom * (0.14 - (a.visao - 55) / 500));
      const max = Math.max(...options.map((o) => o.u));
      const weights = options.map((o) => Math.exp((o.u - max) / temp));
      const total = weights.reduce((s, w) => s + w, 0);
      let r = this.rng.next() * total;
      for (let i = 0; i < options.length; i++) {
        r -= weights[i];
        if (r <= 0) return options[i].run();
      }
      options[options.length - 1].run();
    }
    nearestOpponentDistanceTo(side, x, y) {
      let best = Infinity;
      for (const o of this.states.values()) if (o.onPitch && o.side === side) best = Math.min(best, dist(x, y, o.x, o.y));
      return best;
    }
    passSuccess(owner, tx, ty, opps, d) {
      const a = this.player(owner.id).attributes;
      let base = d <= 30 ? 0.975 - d * 45e-4 : 0.84 - (d - 30) * 0.011;
      base *= 0.79 + a.passe / 360 + a.tecnica / 1100 + a.visao / 2e3;
      base *= this.techFactor(owner) * this.homeBoost(owner.side) * this.teams[owner.side].params.passAccuracy * (1 + (this.execution(owner.side) - 0.6) * 0.06);
      let threat = 0;
      for (const o of opps) {
        const { d: seg, t } = segmentDistance(o.x, o.y, owner.x, owner.y, tx, ty);
        const reach = 1.3 + this.player(o.id).attributes.antecipacao / 80;
        if (seg < reach && t > 0.12) threat += (1 - seg / reach) * (0.22 + 0.18 * t);
      }
      const oppPress = this.teams[OTHER2[owner.side]].params.pressDistance;
      const pressure = this.nearestOpponentDistance(owner) < 2.5 ? 0.92 - Math.max(0, oppPress - 11) * 4e-3 * (d < 18 ? 1 : 0.4) : 1;
      const [trx, try_] = toRel(owner.side, tx, ty);
      if (trx > 80) {
        for (const o of opps) if (dist(o.x, o.y, tx, ty) < 4.5) threat += 0.1;
        void try_;
      }
      if (this.rules.football?.territorial) {
        const skill = (0.55 * a.passe + 0.25 * a.visao + 0.2 * a.tecnica) * this.techFactor(owner) * this.homeBoost(owner.side);
        const pressureLoad = fieldPressure((1 - pressure) * 8, 0, this.tick < this.counterUntil[owner.side]);
        return routeCompletion(d, skill * this.teams[owner.side].params.passAccuracy, pressureLoad, threat);
      }
      return clamp4(base * pressure * (1 - Math.min(0.85, threat)), 0.05, 0.985);
    }
    pass(owner, mate, tx, ty, prob, offside, d, runTicks = 0) {
      const side = owner.side;
      const speed = d > 30 ? 21 : 15;
      const arrive = this.tick + Math.max(1, Math.round(d / speed), runTicks);
      this.ball.owner = null;
      const [ctx, cty] = clampToPitch(tx, ty);
      if (offside) {
        this.ball.flight = { toX: ctx, toY: cty, arrive, target: mate.id, outcome: { kind: "offside" } };
        this.pendingPass = { from: owner.id, to: mate.id, side };
        return;
      }
      if (this.rng.next() < prob) {
        this.ball.flight = { toX: ctx, toY: cty, arrive, target: mate.id, outcome: { kind: "receive" } };
      } else {
        const opps = this.onPitch(OTHER2[side]);
        let interceptor = null;
        let best = Infinity;
        for (const o of opps) {
          const { d: seg } = segmentDistance(o.x, o.y, owner.x, owner.y, ctx, cty);
          if (seg < best) {
            best = seg;
            interceptor = o;
          }
        }
        const overshoot = this.rng.next() < 0.2;
        if (interceptor && best < 6 && !overshoot) {
          this.ball.flight = { toX: interceptor.x, toY: interceptor.y, arrive, target: interceptor.id, outcome: { kind: "intercept", by: interceptor.id } };
        } else {
          const [rx, ry] = toRel(side, ctx, cty);
          const errX = rx + (this.rng.next() - 0.3) * 10;
          const errY = ry + (this.rng.next() - 0.5) * 14;
          if (errX >= PITCH.length) {
            this.ball.flight = { toX: toAbs(side, PITCH.length, errY)[0], toY: toAbs(side, PITCH.length, errY)[1], arrive, target: null, outcome: { kind: "out", restart: "goal_kick", side: OTHER2[side] } };
          } else if (errY <= 0 || errY >= PITCH.width) {
            const [ox, oy] = toAbs(side, errX, errY <= 0 ? 0 : PITCH.width);
            this.ball.flight = { toX: ox, toY: oy, arrive, target: null, outcome: { kind: "out", restart: "throw_in", side: OTHER2[side] } };
          } else {
            const [lx, ly] = toAbs(side, errX, errY);
            this.ball.flight = { toX: lx, toY: ly, arrive, target: null, outcome: { kind: "loose" } };
          }
        }
        this.loss(owner);
      }
      this.pendingPass = { from: owner.id, to: mate.id, side };
    }
    landFlight() {
      const f = this.ball.flight;
      const pp = this.pendingPass;
      this.pendingPass = null;
      this.ball.x = f.toX;
      this.ball.y = f.toY;
      this.ball.flight = null;
      switch (f.outcome.kind) {
        case "receive": {
          const r = this.states.get(f.target);
          if (!r.onPitch) return this.looseBall(f.toX, f.toY, 3);
          r.x = f.toX;
          r.y = f.toY;
          if (pp) {
            this.emit("pass", { side: pp.side, player: pp.from, other: pp.to });
            this.lastPass = { from: pp.from, to: pp.to, tick: this.tick, side: pp.side };
          }
          const ra = this.player(r.id).attributes;
          const [rrx] = toRel(r.side, r.x, r.y);
          if (rrx > 78) {
            for (const d of this.onPitch(OTHER2[r.side])) {
              if (d.id === this.teams[d.side].gkId || dist(d.x, d.y, r.x, r.y) > 3) continue;
              const da = this.player(d.id).attributes;
              const pWin = clamp4((0.3 + (da.posicionamento + da.desarme + da.antecipacao) / 3 / 300 - (ra.dominio + ra.forca + ra.agilidade) / 3 / 380) * this.teams[d.side].params.boxDefense, 0.1, 0.6);
              if (this.rng.next() < pWin) {
                if (pp) this.emit("pass", { side: pp.side, player: pp.from, other: pp.to });
                this.emit("interception", { side: d.side, player: d.id, x: r.x, y: r.y, data: { marking: true } });
                this.loss(r);
                return this.giveBall(d.id);
              }
            }
          }
          const close = this.nearestOpponentDistance(r);
          const failControl = close < 1.5 ? Math.max(0.02, 0.12 - ra.dominio / 800) : 0.01;
          if (this.rng.next() < failControl) {
            this.loss(r);
            return this.looseBall(f.toX, f.toY, 3);
          }
          return this.giveBall(r.id);
        }
        case "intercept": {
          const by = this.states.get(f.outcome.by);
          const [byx] = toRel(by.side, by.x, by.y);
          if (byx < 14 && pp && this.rng.next() < 0.35) {
            this.emit("pass_fail", { side: pp.side, player: pp.from, other: pp.to });
            this.emit("interception", { side: by.side, player: by.id, x: by.x, y: by.y, data: { deflection: true } });
            this.lastTouch = { side: by.side, player: by.id };
            return this.outOfPlay("corner", pp.side, ...this.cornerSpot(pp.side, by.y));
          }
          if (pp) {
            this.emit("pass_fail", { side: pp.side, player: pp.from, other: pp.to });
          }
          this.emit("interception", { side: by.side, player: by.id, x: by.x, y: by.y });
          return this.giveBall(by.id);
        }
        case "loose":
          if (pp) this.emit("pass_fail", { side: pp.side, player: pp.from, other: pp.to });
          return this.contestLooseBall(f.toX, f.toY);
        case "out":
          if (pp) this.emit("pass_fail", { side: pp.side, player: pp.from, other: pp.to });
          return this.outOfPlay(f.outcome.restart, f.outcome.side, f.toX, f.toY);
        case "offside": {
          const off = this.states.get(f.target);
          this.emit("offside", { side: off.side, player: off.id, x: off.x, y: off.y });
          if (pp) this.emit("pass_fail", { side: pp.side, player: pp.from, other: pp.to, data: { offside: true } });
          const [x] = toRel(off.side, off.x, off.y);
          if (this.allowDisallowedGoals && off.onPitch && !off.injured && x >= PITCH.length - PITCH.boxDepth) {
            this.shoot(off, false, false, false, pp?.from ?? null);
          }
          return this.setRestart({ type: "free_kick", side: OTHER2[off.side], x: off.x, y: off.y }, 12);
        }
      }
    }
    looseBall(x, y, spread) {
      const [cx, cy] = clampToPitch(x + (this.rng.next() - 0.5) * spread, y + (this.rng.next() - 0.5) * spread);
      this.ball.owner = null;
      this.ball.flight = { toX: cx, toY: cy, arrive: this.tick + 1, target: null, outcome: { kind: "loose" } };
    }
    /** Bola dividida: vence quem chega antes, ponderado por antecipação e força. */
    contestLooseBall(x, y) {
      let best = null;
      let bestScore = -Infinity;
      for (const s of this.states.values()) {
        if (!s.onPitch || s.injured) continue;
        const d = dist(s.x, s.y, x, y);
        if (d > 14) continue;
        const a = this.player(s.id).attributes;
        const score = -d * 1.6 + a.antecipacao * 0.05 + a.forca * 0.02 + this.rng.next() * 3;
        if (score > bestScore) {
          bestScore = score;
          best = s;
        }
      }
      if (!best) {
        let nearest = null;
        let nd = Infinity;
        for (const s of this.states.values()) {
          if (!s.onPitch) continue;
          const d = dist(s.x, s.y, x, y);
          if (d < nd) {
            nd = d;
            nearest = s;
          }
        }
        if (!nearest) return;
        best = nearest;
      }
      best.x = x;
      best.y = y;
      if (this.lastTouch && this.lastTouch.side !== best.side) {
        this.emit("interception", { side: best.side, player: best.id, x, y, data: { loose: true } });
      }
      this.giveBall(best.id);
    }
    takeOn(owner, def) {
      const res = this.tackleContest(def, owner, true);
      if (res === "lost") this.giveBall(owner.id, 1);
    }
    carryAction(owner) {
      this.carry(owner);
      this.giveBall(owner.id, 1);
    }
    clear(owner) {
      const a = this.player(owner.id).attributes;
      const [ax, ay] = toRel(owner.side, owner.x, owner.y);
      const tx = Math.min(80, ax + 30 + a.forca * 0.15 + this.rng.next() * 15);
      const ty = clampToPitch(0, ay + (this.rng.next() - 0.5) * 40)[1];
      const [x, y] = toAbs(owner.side, tx, ty);
      this.emit("clearance", { side: owner.side, player: owner.id, x: owner.x, y: owner.y });
      if (this.rules.football && ax < 13 && Math.abs(ay - PITCH.width / 2) < 14 && this.nearestOpponentDistance(owner) < 4 && this.rng.next() < 9e-3 + Math.max(0, 65 - a.tecnica) * 42e-5 + (100 - owner.condition) * 16e-5) {
        return this.goal(owner, void 0, true);
      }
      if (ax < 18 && this.rng.next() < 0.12) {
        this.lastTouch = { side: owner.side, player: owner.id };
        return this.outOfPlay("corner", OTHER2[owner.side], ...this.cornerSpot(OTHER2[owner.side], owner.y));
      }
      this.ball.owner = null;
      this.ball.flight = { toX: x, toY: y, arrive: this.tick + 2, target: null, outcome: { kind: "loose" } };
      this.lastTouch = { side: owner.side, player: owner.id };
    }
    // ──────────────────────────────────────────────── cruzamentos e jogo aéreo
    cross(owner) {
      const side = owner.side;
      const a = this.player(owner.id).attributes;
      const ok = this.rng.next() < clamp4(0.42 + a.cruzamento / 220 - (this.nearestOpponentDistance(owner) < 2 ? 0.15 : 0), 0.2, 0.85) * this.techFactor(owner);
      this.emit("cross", { side, player: owner.id, x: owner.x, y: owner.y, data: { ok } });
      this.ball.owner = null;
      this.lastTouch = { side, player: owner.id };
      if (!ok) {
        this.loss(owner);
        const roll = this.rng.next();
        if (roll < 0.18) return this.outOfPlay("corner", side, ...this.cornerSpot(side, owner.y));
        if (roll < 0.55) {
          const [x, y] = toAbs(side, PITCH.length, PITCH.width / 2 + (this.rng.next() - 0.5) * 30);
          this.ball.flight = { toX: x, toY: y, arrive: this.tick + 2, target: null, outcome: { kind: "out", restart: "goal_kick", side: OTHER2[side] } };
        } else {
          const [x, y] = toAbs(side, PITCH.length - 10 - this.rng.next() * 10, PITCH.width / 2 + (this.rng.next() - 0.5) * 30);
          this.ball.flight = { toX: x, toY: y, arrive: this.tick + 2, target: null, outcome: { kind: "loose" } };
        }
        return;
      }
      this.aerialDuel(owner, false);
    }
    /** Disputa aérea na área: atacantes × defensores × goleiro. */
    aerialDuel(crosser, setPiece) {
      const side = crosser.side;
      const [tx, ty] = toAbs(side, PITCH.length - 6 - this.rng.next() * 6, PITCH.width / 2 + (this.rng.next() - 0.5) * 16);
      const gk = this.states.get(this.teams[OTHER2[side]].gkId);
      if (gk?.onPitch) {
        const ga = this.player(gk.id).attributes;
        const [, rely] = toRel(side, tx, ty);
        const claim = clamp4(0.12 + (ga.saidas + ga.jogoAereo - 110) / 300 - Math.abs(rely - PITCH.width / 2) / 60, 0.03, 0.4);
        if (this.rng.next() < claim) {
          this.emit("aerial", { side: OTHER2[side], player: gk.id, data: { claim: true } });
          this.ball.x = gk.x;
          this.ball.y = gk.y;
          return this.giveBall(gk.id, 3);
        }
      }
      const near = (s) => this.onPitch(s).filter((p) => p.id !== this.teams[s].gkId && dist(p.x, p.y, tx, ty) < 9).sort((a, b) => dist(a.x, a.y, tx, ty) - dist(b.x, b.y, tx, ty)).slice(0, 3);
      const attackers = near(side);
      const defenders = near(OTHER2[side]);
      const aerial = (p) => {
        const at = this.player(p.id).attributes;
        return (at.cabeceio * 0.45 + at.impulsao * 0.3 + at.forca * 0.15 + at.posicionamento * 0.1) * this.physFactor(p) * this.homeBoost(p.side) + this.rng.next() * 18;
      };
      const drilled = setPiece ? ((this.teams[side].setup.familiarity?.setPieces ?? 50) - 50) / 8 : 0;
      const bestAtt = attackers.map((p) => ({ p, s: aerial(p) + drilled })).sort((a, b) => b.s - a.s)[0];
      const bestDef = defenders.map((p) => ({ p, s: aerial(p) + 4 })).sort((a, b) => b.s - a.s)[0];
      if (bestAtt && (!bestDef || bestAtt.s > bestDef.s)) {
        bestAtt.p.x = tx;
        bestAtt.p.y = ty;
        this.emit("aerial", { side, player: bestAtt.p.id, other: bestDef?.p.id });
        this.lastPass = { from: crosser.id, to: bestAtt.p.id, tick: this.tick, side };
        this.ball.x = tx;
        this.ball.y = ty;
        this.ball.owner = bestAtt.p.id;
        return this.shoot(bestAtt.p, true, setPiece);
      }
      if (bestDef) {
        this.emit("aerial", { side: OTHER2[side], player: bestDef.p.id, other: bestAtt?.p.id });
        bestDef.p.x = tx;
        bestDef.p.y = ty;
        if (this.rng.next() < 0.3) {
          this.lastTouch = { side: OTHER2[side], player: bestDef.p.id };
          return this.outOfPlay("corner", side, ...this.cornerSpot(side, ty));
        }
        this.ball.owner = bestDef.p.id;
        return this.clear(bestDef.p);
      }
      this.looseBall(tx, ty, 6);
    }
    // ──────────────────────────────────────────────── finalizações
    shoot(shooter, header, setPiece = false, penalty = false, offsidePasser) {
      const side = shooter.side;
      const a = this.player(shooter.id).attributes;
      const [ax, ay] = toRel(side, shooter.x, shooter.y);
      const opps = this.onPitch(OTHER2[side]);
      const pressure = opps.filter((o) => dist(o.x, o.y, shooter.x, shooter.y) < 4 * Math.sqrt(this.teams[OTHER2[side]].params.boxDefense)).length;
      let xg = penalty ? PENALTY_XG : baseXg(ax, ay) * Math.pow(0.68, Math.min(3, pressure)) * (header ? 0.6 : 1) / Math.sqrt(this.teams[OTHER2[side]].params.boxDefense);
      const football = this.rules.football;
      const finishingSpace = football && !penalty ? 1.18 * (1 + (football.conversion - 0.94) * 0.85) : 1;
      xg = Math.min(0.95, xg * finishingSpace);
      const skillAttr = header ? a.cabeceio : a.finalizacao;
      const skill = (0.6 + skillAttr / 250 + a.compostura / 500 + (header ? 0 : a.tecnica / 2500)) * this.techFactor(shooter) * this.homeBoost(side);
      const gkState = this.states.get(this.teams[OTHER2[side]].gkId);
      const gk = gkState?.onPitch ? this.player(gkState.id).attributes : null;
      const gkRating = gk ? gk.reflexos * 0.45 + gk.posicionamentoGol * 0.3 + gk.defesa * 0.15 + gk.agilidade * 0.1 : 25;
      const gkFactor = 1.07 - gkRating / 100 * 0.36 * (gkState ? this.physFactor(gkState) / 0.98 : 0);
      const ready = this.player(shooter.id).matchReadiness;
      const execution = this.rules.football && !penalty ? this.rules.football.conversion * (1 + (ready?.confidence ?? 0) * 2e-3 + (this.rules.football.decisive ? (ready?.experience ?? 0) * 2e-3 : 0)) : 1;
      const pGoal = clamp4(xg * skill * gkFactor * execution, 5e-3, 0.97);
      const boxDef = this.teams[OTHER2[side]].params.boxDefense;
      const blockChance = penalty ? 0 : clamp4((0.06 + this.defendersInLane(shooter) * 0.11) * boxDef, 0, 0.45);
      let onTarget = clamp4(0.5 + (skillAttr - 60) / 160 + (a.compostura - 60) / 320 - pressure * 0.07 - Math.max(0, PITCH.length - ax - 16) * 5e-3, 0.16, 0.86) * this.techFactor(shooter);
      let pGoalGivenTarget = clamp4(pGoal / onTarget / (1 - blockChance), 0.02, 0.96);
      if (this.profiles) {
        const other = OTHER2[side], own = this.profiles[side], rival = this.profiles[other];
        const edge = matchup(own, rival, this.teams[side].instructions, this.teams[other].instructions);
        const geometry = xg / finishingSpace;
        xg = penalty ? PENALTY_XG : opportunity(
          geometry * 0.86 + 0.012,
          (football?.conversion ?? 1) * 1.15,
          edge * 0.44 + this.opportunityEdge[side] * 0.09
        );
        if (football?.territorial && !penalty) {
          xg = chanceAt(
            ax,
            ay,
            fieldPressure(pressure * 0.72, boxDef, this.tick < this.counterUntil[side]),
            football.conversion,
            header
          );
        }
        ({ onTarget, goal: pGoalGivenTarget } = shotProbabilities(
          xg,
          finishing(a, header),
          gk ? goalkeeping(gk) : 25,
          shooter.condition,
          gkState?.condition ?? 65,
          blockChance,
          penalty
        ));
      }
      if (offsidePasser !== void 0) {
        const review = createRng(deriveSeed(this.seed, "offside-finish", this.tick, shooter.id));
        if (review.next() >= blockChance && review.next() < onTarget && review.next() < pGoalGivenTarget) {
          this.emit("goal_disallowed", {
            side,
            player: shooter.id,
            other: offsidePasser ?? void 0,
            x: shooter.x,
            y: shooter.y,
            data: { reason: "impedimento", score: `${this.score.home}-${this.score.away}` }
          });
        }
        return;
      }
      const assist = this.lastPass && this.lastPass.to === shooter.id && this.tick - this.lastPass.tick <= 6 && this.lastPass.side === side ? this.lastPass.from : void 0;
      const data = { xg: Math.round(xg * 1e3) / 1e3, header, setPiece, penalty, ...assist ? { keyPassFrom: assist } : {} };
      this.emit("shot", { side, player: shooter.id, x: shooter.x, y: shooter.y, data });
      this.ball.owner = null;
      this.lastTouch = { side, player: shooter.id };
      this.lastPass = null;
      if (this.rng.next() < blockChance) {
        const blocker = [...opps].sort((p, q) => dist(p.x, p.y, shooter.x, shooter.y) - dist(q.x, q.y, shooter.x, shooter.y))[0];
        this.emit("shot_blocked", { side: OTHER2[side], player: blocker?.id, other: shooter.id });
        const blockedEv = this.lastEvent("shot_blocked");
        if (this.rng.next() < 0.35) {
          annotate(blockedEv, { header, rebound: "corner" });
          return this.outOfPlay("corner", side, ...this.cornerSpot(side, shooter.y));
        }
        annotate(blockedEv, { header, rebound: "loose" });
        return this.looseBall(shooter.x, shooter.y, 10);
      }
      if (this.rng.next() >= onTarget) {
        this.emit("shot_off", { side, player: shooter.id });
        annotate(this.lastEvent("shot_off"), { header, xg: data.xg, penalty });
        if (penalty) this.emit("penalty_miss", { side, player: shooter.id });
        return this.outOfPlay("goal_kick", OTHER2[side], ...toAbs(side, PITCH.length, PITCH.width / 2));
      }
      if (this.rng.next() < pGoalGivenTarget) {
        this.goal(shooter, assist);
        annotate(this.lastEvent("goal"), { header, penalty });
        return;
      }
      if (gkState) this.emit("shot_saved", { side: OTHER2[side], player: gkState.id, other: shooter.id, data: { xg: data.xg } });
      const savedEv = gkState ? this.lastEvent("shot_saved") : null;
      annotate(savedEv, { header, penalty });
      if (penalty) this.emit("penalty_miss", { side, player: shooter.id });
      const hold = gk ? clamp4(0.42 + gk.defesa / 280, 0.3, 0.8) : 0.3;
      if (gkState && this.rng.next() < hold) {
        annotate(savedEv, { save: "hold" });
        this.ball.x = gkState.x;
        this.ball.y = gkState.y;
        return this.giveBall(gkState.id, 4);
      }
      if (this.rng.next() < 0.45) {
        annotate(savedEv, { save: "corner" });
        return this.outOfPlay("corner", side, ...this.cornerSpot(side, shooter.y));
      }
      annotate(savedEv, { save: "rebound" });
      return this.looseBall(...toAbs(side, PITCH.length - 8, PITCH.width / 2), 10);
    }
    defendersInLane(shooter) {
      const [gx, gy] = toAbs(shooter.side, PITCH.length, PITCH.width / 2);
      let n = 0;
      for (const o of this.onPitch(OTHER2[shooter.side])) {
        if (o.id === this.teams[o.side].gkId) continue;
        const { d, t } = segmentDistance(o.x, o.y, shooter.x, shooter.y, gx, gy);
        if (d < 1.4 && t > 0.05) n++;
      }
      return Math.min(3, n);
    }
    cornerSpot(side, nearY) {
      const [, ry] = toRel(side, 0, nearY);
      return toAbs(side, PITCH.length, ry < PITCH.width / 2 ? 0 : PITCH.width);
    }
    goal(scorer, assist, ownGoal = false) {
      const side = ownGoal ? OTHER2[scorer.side] : scorer.side;
      this.score[side]++;
      const error = this.recentLosses.filter((l) => l.side === OTHER2[side] && this.tick - l.tick <= 12).at(-1);
      this.emit("goal", {
        side,
        player: scorer.id,
        x: scorer.x,
        y: scorer.y,
        data: { score: `${this.score.home}-${this.score.away}`, ...assist ? { assist } : {}, ...error && !ownGoal ? { error: error.player } : {}, ...ownGoal ? { ownGoal: true } : {} },
        ...assist ? { other: assist } : {}
      });
      this.stoppageSeconds += 35;
      this.setRestart({ type: "kickoff", side: OTHER2[side], x: HALF_LENGTH, y: PITCH.width / 2 }, 35);
    }
    // ──────────────────────────────────────────────── faltas e cartões
    foul(offender, victim) {
      const side = offender.side;
      const [vx, vy] = toRel(victim.side, victim.x, victim.y);
      const counter = this.tick - this.teams[victim.side].regainTick < 8 && vx > 50;
      this.emit("foul", { side, player: offender.id, other: victim.id, x: victim.x, y: victim.y });
      this.injuryCheck(victim, 0.012);
      this.ball.owner = null;
      this.ball.flight = null;
      const da = this.player(offender.id).attributes;
      const severity = 0.15 + (counter ? this.rules.football ? 0.19 : 0.25 : 0) + (inBox(vx, vy) ? 0.05 : 0) + (60 - da.desarme) / 500 + (60 - da.concentracao) / 700;
      const r = this.rng.next();
      if (r < 1e-3 + (counter ? 2e-3 : 0)) this.card(offender, "red");
      else if (r < severity * (this.rules.football && offender.yellow ? 0.46 : 1)) this.card(offender, "yellow");
      this.stoppageSeconds += 15;
      if (inBox(vx, vy)) {
        return this.setRestart({ type: "penalty", side: victim.side, ...absPoint(toAbs(victim.side, PITCH.length - 11, PITCH.width / 2)) }, 45);
      }
      this.setRestart({ type: "free_kick", side: victim.side, x: victim.x, y: victim.y }, 14 + Math.round(this.rng.next() * 8));
    }
    card(s, kind) {
      if (kind === "yellow") {
        s.yellow++;
        this.emit("yellow", { side: s.side, player: s.id });
        if (s.yellow < 2) return;
        this.emit("red", { side: s.side, player: s.id, data: { secondYellow: true } });
      } else {
        this.emit("red", { side: s.side, player: s.id });
      }
      s.sentOff = true;
      s.onPitch = false;
      this.dirtyPitch();
      s.minuteOut = this.tick;
      if (this.ball.owner === s.id) this.ball.owner = null;
      const t = this.teams[s.side];
      if (t.gkId === s.id) {
        const stand = [...this.onPitch(s.side)].sort((a, b) => {
          const aa = this.player(a.id).attributes;
          const bb = this.player(b.id).attributes;
          return bb.reflexos + bb.jogoAereo - (aa.reflexos + aa.jogoAereo);
        })[0];
        if (stand) {
          t.gkId = stand.id;
          const old = stand.slot;
          stand.slot = 0;
          t.tactic.lineup[0] = stand.id;
          t.tactic.lineup[old] = s.id;
        }
      }
    }
    // ──────────────────────────────────────────────── bola parada
    outOfPlay(type, side, x, y) {
      this.ball.owner = null;
      this.ball.flight = null;
      const delay = type === "throw_in" ? 6 : type === "goal_kick" ? 12 : 20;
      this.stoppageSeconds += type === "corner" ? 6 : 2;
      this.setRestart({ type, side, x, y }, delay + Math.round(this.rng.next() * 6));
    }
    setRestart(r, delay) {
      const [x, y] = clampToPitch(r.x, r.y);
      this.restart = { ...r, x, y };
      this.ball.x = x;
      this.ball.y = y;
      this.ball.owner = null;
      this.ball.flight = null;
      const t = this.teams[r.side];
      const wasting = this.half === 2 && this.tick - this.halfEnd > 35 * 60 && this.score[r.side] > this.score[OTHER2[r.side]] ? 6 : 0;
      this.deadUntil = this.tick + delay + wasting;
      void t;
      if (r.type !== "kickoff") this.emit(r.type, { side: r.side, x, y });
    }
    takeRestart() {
      const r = this.restart;
      this.restart = null;
      const t = this.teams[r.side];
      const team = this.onPitch(r.side).filter((s) => !s.injured);
      const pick2 = (score) => team.sort((a, b) => score(this.player(b.id), b) - score(this.player(a.id), a))[0];
      let taker;
      switch (r.type) {
        case "kickoff":
          taker = pick2((p, s) => (p.position === "ATA" ? 100 : 0) - dist(s.x, s.y, r.x, r.y));
          break;
        case "goal_kick":
          taker = this.states.get(t.gkId) ?? team[0];
          break;
        case "corner":
          taker = pick2((p) => p.attributes.cruzamento);
          break;
        case "penalty":
          taker = pick2((p) => p.attributes.finalizacao + p.attributes.compostura);
          break;
        case "free_kick": {
          const [rx] = toRel(r.side, r.x, r.y);
          taker = rx > 70 ? pick2((p) => p.attributes.cruzamento + p.attributes.tecnica + p.attributes.finalizacao / 2) : pick2((_, s) => -dist(s.x, s.y, r.x, r.y));
          break;
        }
        default:
          taker = pick2((_, s) => -dist(s.x, s.y, r.x, r.y));
      }
      if (!taker) return;
      taker.x = r.x;
      taker.y = r.y;
      this.ball.x = r.x;
      this.ball.y = r.y;
      this.lastTouch = { side: r.side, player: taker.id };
      this.lastPass = null;
      if (r.type === "corner") {
        this.ball.owner = taker.id;
        return this.cornerKick(taker);
      }
      if (r.type === "penalty") {
        this.ball.owner = taker.id;
        return this.shoot(taker, false, true, true);
      }
      if (r.type === "free_kick") {
        const [rx, ry] = toRel(r.side, r.x, r.y);
        const dGoal = Math.hypot(PITCH.length - rx, PITCH.width / 2 - ry);
        if (dGoal < 30 && Math.abs(ry - PITCH.width / 2) < 18) {
          this.ball.owner = taker.id;
          const a = this.player(taker.id).attributes;
          if (this.rng.next() < 0.45 + (a.finalizacao + a.tecnica - 130) / 200) return this.shoot(taker, false, true);
          return this.cross(taker);
        }
        if (rx > 72) {
          this.ball.owner = taker.id;
          return this.cross(taker);
        }
      }
      if (r.type === "goal_kick") {
        const a = this.player(taker.id).attributes;
        const p = t.params;
        const long = this.rng.next() < clamp4(0.5 + p.longBias * 0.3 - p.shortBias * 0.3 + (p.buildDirect - 0.5) * 0.4 - (a.reposicao - 60) / 150, 0.1, 0.92);
        if (long) {
          const [tx, ty] = toAbs(r.side, 55 + this.rng.next() * 15, PITCH.width / 2 + (this.rng.next() - 0.5) * 30);
          this.ball.flight = { toX: tx, toY: ty, arrive: this.tick + 3, target: null, outcome: { kind: "loose" } };
          return;
        }
      }
      this.giveBall(taker.id, 1);
    }
    cornerKick(taker) {
      this.emit("cross", { side: taker.side, player: taker.id, x: taker.x, y: taker.y, data: { corner: true, ok: true } });
      this.ball.owner = null;
      const a = this.player(taker.id).attributes;
      if (this.rng.next() < 0.18 - a.cruzamento / 1e3) {
        this.loss(taker);
        return this.looseBall(...toAbs(taker.side, PITCH.length - 18, PITCH.width / 2), 14);
      }
      this.aerialDuel(taker, true);
    }
    // ──────────────────────────────────────────────── registro
    /** O evento recém-emitido deste tipo neste tick (para anotar detalhes visuais). */
    lastEvent(type) {
      const e = this.events.at(-1);
      return e && e.type === type && e.tick === this.tick ? e : null;
    }
    emit(type, e) {
      if (this.phase === "finished" && type !== "full_time") return;
      this.events.push({ tick: this.tick, type, ...e });
    }
  };
  var HALF_LENGTH_TICKS = 45 * 60;
  function annotate(e, info) {
    if (!e) return;
    const current = e.visual || {};
    Object.defineProperty(e, "visual", { value: { ...current, ...info }, enumerable: false, configurable: true, writable: true });
  }
  function withFormation(p, f) {
    const backs = FORMATIONS[f].filter((s) => s.position === "ZAG").length;
    if (backs === 3) p.boxDefense *= 1.18;
    return p;
  }
  function hashNoise(a, b, c) {
    let h = a * 374761393 + b * 668265263 + c * 2147483647 >>> 0;
    h = Math.imul(h ^ h >>> 13, 1274126177) >>> 0;
    return ((h ^ h >>> 16) >>> 0) / 21474836475e-1 - 1;
  }
  function clamp4(v, lo, hi) {
    return Math.max(lo, Math.min(hi, v));
  }
  function absPoint([x, y]) {
    return { x, y };
  }
  function fitScore(p, slot, aware = false) {
    return (aware ? slotFit(p, slot) : positionFit(p.position, slot)) * 100 + overallish(p.attributes) + p.condition * 0.1;
  }
  function overallish(a) {
    return (a.passe + a.drible + a.desarme + a.finalizacao + a.velocidade + a.posicionamento + a.decisoes) / 7;
  }
  function simulateMatch(opts) {
    return new Match(opts).runToEnd();
  }

  // vendor/brasfc-motor/fast-match.ts
  var SIDES = ["home", "away"];
  var OTHER3 = { home: "away", away: "home" };
  var MINUTE = 60;
  var scoringRole = { GOL: 0.05, ZAG: 0.6, LD: 0.75, LE: 0.75, VOL: 0.85, MC: 1.3, MEI: 2.4, PE: 2.8, PD: 2.8, ATA: 4 };
  var FastMatch = class extends Match {
    constructor(options) {
      super({ ...options, rules: matchEngineRules(options.context) }, true);
      this.options = options;
      __publicField(this, "simulation");
      __publicField(this, "actors");
      __publicField(this, "profilesDirty", true);
      __publicField(this, "athleticChange", false);
      __publicField(this, "shooter");
      __publicField(this, "penaltyShot", false);
      /**
       * Sorteios só dos registros da bola parada (lateral, tiro de meta, falta direta, mão na bola, cera). Gerador próprio,
       * com semente derivada: não consome nada do sorteio da partida nem do sorteio dos jogadores, então placar,
       * estatísticas, notas e cansaço continuam exatamente os mesmos.
       */
      __publicField(this, "extras");
      this.actors = createRng(deriveSeed(this.seed, "fast-action-actors"));
      this.extras = createRng(deriveSeed(this.seed, "fast-restarts"));
      this.simulation = createFastSimulation(this.seed, options.context, (event) => this.record(event));
    }
    setupFor(side) {
      const team = this.teams[side];
      const available = new Set(this.onPitch(side).filter((player) => !player.injured).map((player) => player.id));
      const lineup = team.tactic.lineup.map((id) => available.has(id) ? id : "");
      const setup = { ...team.setup, tactic: { ...team.tactic, lineup, instructions: team.instructions, roles: [...team.roles] } };
      return this.options.prepare?.(side, setup) ?? setup;
    }
    /** Revisão 13: quem cobra é o escolhido pelo treinador (se em campo) ou o melhor em campo nessa cobrança. */
    taker(side, kind) {
      if (!this.options.context.setPieces) return void 0;
      const field = this.onPitch(side).filter((player) => !player.injured && !player.sentOff);
      const byId = new Map(field.map((state) => [state.id, state]));
      const athletes = this.teams[side].setup.players.filter((player) => byId.has(player.id));
      const chosen = takerOf(athletes, this.teams[side].tactic.takers?.[kind], kind);
      return chosen ? byId.get(chosen.id) : void 0;
    }
    pick(side, weight, exclude) {
      const candidates = this.onPitch(side).filter((player) => player.id !== exclude && !player.injured);
      const weights = candidates.map((state) => weight(this.player(state.id), state));
      const total = weights.reduce((sum, value) => sum + value, 0);
      if (total <= 0) return void 0;
      let roll = this.actors.next() * total;
      return candidates.find((_, i) => (roll -= weights[i]) < 0);
    }
    record(event) {
      const { type, side } = event;
      if (type === "shot") {
        const slots = FORMATIONS[this.teams[side].tactic.formation];
        const keeper = (player, state) => slots[state.slot].position === "GOL" || player.position === "GOL";
        this.shooter = this.pick(side, (player, state) => {
          const skill = player.attributes.finalizacao + player.attributes.compostura;
          if (event.penalty) return keeper(player, state) && player.attributes.finalizacao < 75 ? 0 : Math.pow(skill / 100, 4);
          return keeper(player, state) ? 0 : scoringRole[slots[state.slot].position] * skill;
        }) ?? this.onPitch(side)[0];
        if (event.penalty) this.shooter = this.taker(side, "penalty") ?? this.shooter;
        this.penaltyShot = !!event.penalty;
        const foul = !event.penalty && event.look && !event.look.counter ? this.recentFoul(OTHER3[side]) : void 0;
        const distance = event.look ? 105 - event.look.x : 0;
        const direct = !!foul && distance >= 17 && distance <= 34 && Math.abs(event.look.y - 34) < 20 && this.extras.next() < 0.85;
        if (direct) {
          this.shooter = this.taker(side, "freeKick") ?? this.shooter;
          annotate(foul, { freeKick: true });
          this.emit("free_kick", { side, player: this.shooter?.id, data: { direct: true } });
        }
        const handball = !!event.penalty && this.extras.next() < 0.2;
        this.emit(type, { side, player: this.shooter?.id, data: { xg: event.xg ?? 0, penalty: !!event.penalty, ...handball ? { handball: true } : {} } });
        if (event.look) annotate(this.events.at(-1) ?? null, { look: direct ? { ...event.look, freeKick: true } : event.look });
        if (direct && this.options.context.setPieces && this.shooter) {
          const athlete = this.teams[side].setup.players.find((player) => player.id === this.shooter.id);
          if (athlete) return Math.max(0.85, Math.min(1.18, 1 + (TAKER_SCORE.freeKick(athlete) - 66) * 8e-3));
        }
      } else if (type === "goal") {
        this.score[side]++;
        const assist = event.penalty || event.ownGoal ? void 0 : this.pick(side, (player) => player.position === "GOL" ? 0 : player.attributes.passe, this.shooter?.id)?.id;
        const scorer = event.ownGoal ? this.pick(OTHER3[side], (p) => p.attributes.desarme)?.id : this.shooter?.id;
        this.stoppageSeconds += 30;
        this.emit(type, { side, player: scorer, other: assist, data: { ...assist ? { assist } : {}, penalty: !!event.penalty, ownGoal: !!event.ownGoal } });
      } else if (type === "shot_saved") {
        this.emit(type, { side: OTHER3[side], player: this.teams[OTHER3[side]].gkId, other: this.shooter?.id });
      } else if (type === "shot_blocked" || type === "shot_off" || type === "penalty_miss") {
        this.emit(type, { side, player: this.shooter?.id });
        if (type === "shot_off" && !this.penaltyShot) this.emit("goal_kick", { side: OTHER3[side], player: this.teams[OTHER3[side]].gkId });
      } else if (type === "yellow" || type === "red") {
        const active = this.onPitch(side).length;
        const eligible = type === "red" && active <= 7 ? void 0 : this.pick(side, (player, state) => type === "yellow" && state.yellow > 0 && active <= 7 ? 0 : (player.attributes.desarme + player.attributes.forca) * (this.options.context.calmCards && type === "yellow" && state.yellow > 0 ? 0.18 : 1));
        if (eligible) {
          this.card(eligible, type);
          if (eligible.sentOff) this.athleticChange = true;
        }
      } else if (type === "goal_disallowed") {
        this.emit(type, { side, player: this.events.at(-1)?.player, data: { reason: "offside" } });
      } else if (type === "injury") {
        const state = this.pick(side, (_player, athlete) => 130 - athlete.condition);
        if (!state) return;
        state.injured = true;
        this.athleticChange = true;
        this.stoppageSeconds += MINUTE;
        this.emit(type, { side, player: state.id });
      } else {
        if (type === "corner") this.stoppageSeconds += 6;
        if (type === "foul") this.stoppageSeconds += 12;
        let player = this.pick(side, (player2) => player2.attributes.passe)?.id;
        const roll = type === "foul" || type === "pass_fail" ? this.extras.next() : 1;
        const flank = type === "corner" && this.options.context.setPieces ? this.extras.next() < 0.5 ? "right" : "left" : null;
        if (flank) player = this.taker(side, flank === "right" ? "cornerRight" : "cornerLeft")?.id ?? player;
        this.emit(type, { side, player, ...type === "foul" && roll < 0.05 ? { data: { handball: true } } : flank ? { data: { flank } } : {} });
        if (type === "pass_fail" && roll < 0.38) this.emit("throw_in", { side: OTHER3[side] });
        else if (type === "pass_fail" && roll < 0.46) this.emit("goal_kick", { side: OTHER3[side], player: this.teams[OTHER3[side]].gkId });
      }
    }
    recentFoul(side) {
      for (let i = this.events.length - 1; i >= 0 && this.events[i].tick >= this.tick - MINUTE - 1; i--) {
        const e = this.events[i];
        if (e.type === "foul" && e.side === side && !e.visual?.freeKick) return e;
      }
      return void 0;
    }
    shootoutTeam(side) {
      const setup = this.setupFor(side), players = new Map(setup.players.map((player) => [player.id, player]));
      const takers = this.onPitch(side).filter((player) => !player.injured).map(({ id, condition }) => ({ ...players.get(id), condition }));
      const keeper = takers.find((player) => player.id === this.teams[side].gkId) ?? takers.find((player) => player.position === "GOL") ?? takers[0];
      return { takers, keeper };
    }
    step() {
      return this.advanceTo(this.tick + 1);
    }
    /** A apresentação pode avançar alguns segundos, ou ir direto ao próximo minuto sem desenhar. */
    advanceTo(limit2) {
      while (!this.finished && this.tick < limit2) {
        const offset = this.tick % MINUTE;
        if (!offset || this.phase === "half_time") {
          const decisions = this.applied.length;
          this.applyDecisions();
          if (this.phase === "half_time") this.startPeriod();
          this.profilesDirty || (this.profilesDirty = this.applied.length !== decisions);
        }
        const boundary = this.tick + MINUTE - this.tick % MINUTE;
        this.tick = Math.min(limit2, boundary);
        if (this.tick < boundary) break;
        if (this.profilesDirty) {
          this.simulation.setTeams(this.setupFor("home"), this.setupFor("away"));
          this.profilesDirty = false;
        }
        const condition = { home: 0, away: 0 };
        const dismissals = { home: 0, away: 0 };
        for (const side of SIDES) {
          const active = this.onPitch(side);
          for (const state of active) {
            const stamina = this.player(state.id).attributes.resistencia;
            state.condition = Math.max(1, state.condition - (0.16 + this.teams[side].instructions.pressao * 0.019 + (100 - stamina) * 56e-5) * (this.options.context.relaxedFitness ? 0.4 : 1));
            condition[side] += state.condition;
          }
          condition[side] /= Math.max(1, active.length);
        }
        for (const state of this.states.values()) if (state.sentOff) dismissals[state.side]++;
        const share = this.simulation.block(this.elapsedMinute - 1, 1, condition, dismissals.away - dismissals.home);
        const lead = this.score.home - this.score.away;
        if (this.elapsedMinute >= 75 && lead && this.extras.next() < 0.07) {
          const slow = lead > 0 ? "home" : "away";
          this.emit("time_wasting", { side: slow, player: this.teams[slow].gkId });
        }
        this.possession.home += share;
        this.possession.away += 100 - share;
        this.profilesDirty || (this.profilesDirty = this.athleticChange);
        this.athleticChange = false;
        const end = this.events.length;
        for (let i = end - 1; i >= 0 && this.events[i].tick === this.tick; i--) this.events[i].tick--;
        this.checkClock();
      }
      return !this.finished;
    }
    runToEnd() {
      this.advanceTo(2e4);
      if (!this.finished) throw Error("A partida rápida ultrapassou o limite do relógio.");
      return this.result();
    }
  };

  // vendor/brasfc-motor/lib/engine/narration.ts
  function pick(tick, options) {
    return options[tick % options.length];
  }
  function narrate(e, ctx) {
    const p = ctx.name(e.player);
    const o = ctx.name(e.other);
    const t = ctx.team(e.side);
    const base = { tick: e.tick, minute: ctx.minute(e.tick), side: e.side };
    const xg = typeof e.data?.xg === "number" ? e.data.xg : 0;
    switch (e.type) {
      case "kickoff":
        return { ...base, tone: "whistle", text: "Bola rolando! Começa a partida." };
      case "half_time":
        return { ...base, tone: "whistle", text: "Fim do primeiro tempo." };
      case "second_half":
        return { ...base, tone: "whistle", text: "Recomeça o jogo para o segundo tempo." };
      case "full_time":
        return { ...base, tone: "whistle", text: "Apita o árbitro: fim de jogo!" };
      case "goal_disallowed":
        return { ...base, tone: "whistle", text: `Gol anulado${e.data?.reason === "impedimento" ? " por impedimento" : ""}. ${p} balançou a rede e o placar permanece ${e.data?.score ?? "inalterado"}.` };
      case "goal":
        return {
          ...base,
          tone: "goal",
          text: e.data?.penalty ? `GOOOL! ${p} cobra o pênalti e marca para o ${t}!` : e.other ? `GOOOL do ${t}! ${p} balança a rede${pick(e.tick, [` após passe de ${o}`, `, servido por ${o}`, `; assistência de ${o}`])}!` : `GOOOL do ${t}! ${p} ${pick(e.tick, ["manda para o fundo da rede", "não perdoa", "marca um belo gol"])}!`
        };
      case "shot":
        if (xg < 0.3 && !e.data?.header || e.data?.penalty) return null;
        return { ...base, tone: "chance", text: e.data?.header ? `${p} sobe e cabeceia!` : `${p} ${pick(e.tick, ["finaliza", "bate para o gol", "arrisca"])} — chance clara!` };
      case "shot_saved":
        return { ...base, tone: "chance", text: `${pick(e.tick, ["Defende", "Que defesa de", "Espalma"])} ${p}!` };
      case "shot_off":
        return { ...base, tone: "info", text: `${p} ${pick(e.tick, ["manda para fora", "erra o alvo", "finaliza por cima"])}.` };
      case "shot_blocked":
        return { ...base, tone: "info", text: `${p} bloqueia a finalização de ${o}.` };
      case "penalty":
        return { ...base, tone: "chance", text: `Pênalti para o ${t}!` };
      case "penalty_miss":
        return { ...base, tone: "chance", text: `${p} desperdiça a cobrança!` };
      case "yellow":
        return { ...base, tone: "card", text: `Cartão amarelo para ${p}.` };
      case "red":
        return { ...base, tone: "card", text: e.data?.secondYellow ? `Segundo amarelo: ${p} está expulso!` : `Vermelho direto! ${p} está expulso.` };
      case "injury":
        return { ...base, tone: "info", text: `${p} sente uma lesão e recebe atendimento.` };
      case "sub":
        return { ...base, tone: "info", text: `Substituição no ${t}: entra ${p}, sai ${o}.` };
      case "tactic":
        return { ...base, tone: "info", text: `O ${t} muda a ${e.data?.kind === "formation" ? "formação" : e.data?.kind === "style" ? "forma de jogar" : "mentalidade"}.` };
      case "corner":
        return { ...base, tone: "info", text: `Escanteio para o ${t}.` };
      case "offside":
        return { ...base, tone: "info", text: `Impedimento de ${p}.` };
      default:
        return null;
    }
  }

  // vendor/brasfc-motor/lib/engine/teams.ts
  function toEnginePlayer(p) {
    return {
      id: p.id,
      name: p.name,
      shortName: p.shortName,
      number: p.number,
      position: p.position,
      attributes: p.attributes,
      condition: p.condition,
      ...p.pending ? { pending: true } : {},
      ...typeof p.age === "number" && !(p.cbfId && !p.birthDate) ? { age: p.age } : {}
    };
  }
  function pickBench(squad, lineup, size = MATCH_BENCH_SIZE) {
    const rest = squad.filter((p) => !lineup.includes(p.id)).sort((a, b) => b.overall - a.overall);
    const gk = rest.find((p) => p.position === "GOL");
    const others = rest.filter((p) => p !== gk);
    return [...gk ? [gk.id] : [], ...others.slice(0, size - (gk ? 1 : 0)).map((p) => p.id)];
  }
  function buildTeamSetup(team, squad, tactic) {
    const lineup = tactic.lineup && tactic.lineup.length === 11 ? tactic.lineup : autoLineup(tactic.formation, squad);
    const eligible = new Set(squad.map((player) => player.id));
    const bench = tactic.bench === void 0 ? pickBench(squad, lineup) : [...new Set(tactic.bench)].filter((id) => eligible.has(id) && !lineup.includes(id)).slice(0, MATCH_BENCH_SIZE);
    return {
      id: team.id,
      name: team.name,
      short: team.short,
      colors: team.colors,
      players: squad.map(toEnginePlayer),
      tactic: { formation: tactic.formation, lineup, bench, mentality: tactic.mentality, style: tactic.style, captains: tactic.captains, playerOrders: tactic.playerOrders }
    };
  }

  // vendor/brasfc-motor/lib/domain/quick.ts
  var QUICK_MODEL = {
    /** gols esperados do mandante e do visitante entre times iguais */
    home: 1.37,
    away: 0.98,
    /** sensibilidade por ponto de força (média dos 11 melhores) */
    beta: 0.088,
    /** origem dos parâmetros: 280 jogos do motor completo (2,41 gols/jogo; mandante vence 39%) */
    fonte: "scripts/quick-calibrate.ts"
  };
  function poisson2(rng, lambda) {
    const l = Math.exp(-lambda);
    let k = 0;
    let p = 1;
    do {
      k++;
      p *= rng.next();
    } while (p > l && k < 15);
    return k - 1;
  }
  function quickMatch(homeStrength, awayStrength, seed, neutral = false) {
    const rng = createRng(deriveSeed(seed, "quick"));
    const d = homeStrength - awayStrength;
    const adv = neutral ? (QUICK_MODEL.home + QUICK_MODEL.away) / 2 : 0;
    const lh = (neutral ? adv : QUICK_MODEL.home) * Math.exp(QUICK_MODEL.beta * d);
    const la = (neutral ? adv : QUICK_MODEL.away) * Math.exp(-QUICK_MODEL.beta * d);
    return { homeGoals: poisson2(rng, lh), awayGoals: poisson2(rng, la) };
  }
  function penaltyShootout(homeStrength, awayStrength, seed) {
    const rng = createRng(deriveSeed(seed, "penaltis"));
    const p = (att, def) => Math.max(0.6, Math.min(0.88, 0.75 + (att - def) * 4e-3));
    const ph = p(homeStrength, awayStrength);
    const pa = p(awayStrength, homeStrength);
    let h = 0;
    let a = 0;
    const kicks = [];
    const take = (side, scored) => {
      kicks.push({ side, scored });
      if (scored) {
        if (side === "home") h++;
        else a++;
      }
    };
    for (let i = 0; i < 5; i++) {
      take("home", rng.next() < ph);
      if (h > a + (5 - i)) break;
      take("away", rng.next() < pa);
      if (a > h + (4 - i) || h > a + (4 - i)) break;
    }
    let guard = 0;
    while (h === a && guard++ < 30) {
      const sh = rng.next() < ph;
      const sa = rng.next() < pa;
      take("home", sh);
      take("away", sa);
    }
    if (h === a) take("home", true);
    return { home: h, away: a, winner: h > a ? "home" : "away", kicks };
  }

  // vendor/brasfc-motor/lib/domain/tactical.ts
  var TACTICAL_VERSION = 1;
  var clamp6 = (v, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, v));
  var round1 = (v) => Math.round(v * 10) / 10;
  function initialTacticalState(squad, formation, style) {
    const formations = Object.fromEntries(FORMATION_IDS.map((f) => [f, f === formation ? 45 : 22 + similarity(f, formation) * 12]));
    const styles = Object.fromEntries(STYLES.map((s) => [s, s === style ? 40 : 22 + styleSimilarity(s, style) * 12]));
    const integration = {};
    const roles = {};
    for (const p of squad) {
      integration[p.id] = 45;
      roles[p.id] = { [DEFAULT_ROLE[p.position]]: 45 };
    }
    return { v: TACTICAL_VERSION, formations: round(formations), styles: round(styles), instructions: 50, instructionsKey: "", integration, roles, setPieces: 40, history: [] };
  }
  function round(o) {
    return Object.fromEntries(Object.entries(o).map(([k, v]) => [k, round1(v)]));
  }
  function similarity(a, b) {
    if (a === b) return 1;
    const pa = FORMATIONS[a].map((s) => s.position);
    const pb = [...FORMATIONS[b].map((s) => s.position)];
    let common = 0;
    for (const p of pa) {
      const i = pb.indexOf(p);
      if (i >= 0) {
        common++;
        pb.splice(i, 1);
      }
    }
    const backs = (f) => FORMATIONS[f].filter((s) => s.position === "ZAG").length;
    const penalty = backs(a) === backs(b) ? 0 : 0.15;
    return Math.max(0, common / 11 - penalty);
  }
  var STYLE_SIM = {
    posse: { "tiki-taka": 0.7, laterais: 0.35, pressao: 0.2 },
    "tiki-taka": { posse: 0.7, pressao: 0.4 },
    "contra-ataque": { vertical: 0.5, "bola-longa": 0.35 },
    "bola-longa": { vertical: 0.4, "contra-ataque": 0.35 },
    laterais: { posse: 0.35, vertical: 0.2 },
    pressao: { "tiki-taka": 0.4, vertical: 0.3, posse: 0.2 },
    vertical: { "contra-ataque": 0.5, "bola-longa": 0.4, pressao: 0.3 }
  };
  function styleSimilarity(a, b) {
    if (a === b) return 1;
    return STYLE_SIM[a]?.[b] ?? STYLE_SIM[b]?.[a] ?? 0.1;
  }
  function learningRate(p) {
    const a = p.attributes;
    const m = (a.decisoes + a.posicionamento + a.trabalhoEquipe + a.concentracao + a.antecipacao) / 5;
    return clamp6(0.75 + (m - 45) / 80, 0.75, 1.25);
  }
  function instructionsKey(i) {
    return i ? INSTRUCTION_KEYS.map((k) => String(i[k])).join("|") : "";
  }
  function changedInstructions(a, b) {
    if (!a || !b) return 0;
    const x = a.split("|");
    const y = b.split("|");
    return x.reduce((n, v, i) => n + (v === y[i] ? 0 : 1), 0);
  }
  function gain(v, k) {
    return k * Math.pow(1 - v / 100, 1.3);
  }
  function learnFromMatch(prev, m) {
    var _a, _b;
    const st = structuredClone(prev);
    const byId = new Map(m.squad.map((p) => [p.id, p]));
    const used = m.appearances.filter((a) => a.minutes > 0 && byId.has(a.id));
    const rate2 = used.length ? used.reduce((s, a) => s + learningRate(byId.get(a.id)) * a.minutes, 0) / used.reduce((s, a) => s + a.minutes, 0) : 1;
    for (const f of FORMATION_IDS) {
      const v = st.formations[f] ?? 20;
      if (f === m.formation) st.formations[f] = clamp6(v + gain(v, 3.2) * rate2);
      else {
        const sim = similarity(f, m.formation);
        const next = sim >= 0.5 ? v + gain(v, 3.2) * rate2 * sim * 0.45 : v - (v > 30 ? 0.25 : 0);
        st.formations[f] = clamp6(next, 15);
      }
      st.formations[f] = round1(st.formations[f]);
    }
    for (const s of STYLES) {
      const v = st.styles[s] ?? 20;
      if (s === m.style) st.styles[s] = clamp6(v + gain(v, 3) * rate2);
      else {
        const sim = styleSimilarity(s, m.style);
        st.styles[s] = clamp6(sim >= 0.35 ? v + gain(v, 3) * rate2 * sim * 0.4 : v - (v > 30 ? 0.25 : 0), 15);
      }
      st.styles[s] = round1(st.styles[s]);
    }
    const key = instructionsKey(m.instructions);
    const changed = changedInstructions(st.instructionsKey, key);
    st.instructions = round1(clamp6(st.instructions - Math.min(30, changed * 4) + gain(st.instructions - Math.min(30, changed * 4), 4) * rate2, 10));
    st.instructionsKey = key;
    const playing = new Set(used.map((a) => a.id));
    for (const p of m.squad) {
      const cur = st.integration[p.id] ?? 15;
      if (playing.has(p.id)) {
        const a = used.find((u) => u.id === p.id);
        st.integration[p.id] = round1(clamp6(cur + gain(cur, 3.5) * (a.minutes / 90) * learningRate(p)));
        const roles = (_a = st.roles)[_b = p.id] ?? (_a[_b] = {});
        const rv = roles[a.role] ?? 20;
        roles[a.role] = round1(clamp6(rv + gain(rv, 5) * (a.minutes / 90) * learningRate(p)));
        for (const other of Object.values(ROLES)) {
          if (other.id === a.role || !other.positions.includes(p.position)) continue;
          const ov = roles[other.id] ?? 20;
          roles[other.id] = round1(clamp6(ov + gain(ov, 5) * (a.minutes / 90) * 0.2));
        }
      } else {
        st.integration[p.id] = round1(clamp6(cur - 0.4, 10));
      }
    }
    for (const id of Object.keys(st.integration)) if (!byId.has(id)) delete st.integration[id];
    for (const id of Object.keys(st.roles)) if (!byId.has(id)) delete st.roles[id];
    return st;
  }
  function syncSquad(prev, squad) {
    const st = structuredClone(prev);
    for (const p of squad) {
      if (st.integration[p.id] === void 0) st.integration[p.id] = 15;
      if (!st.roles[p.id]) st.roles[p.id] = { [DEFAULT_ROLE[p.position]]: 25 };
    }
    return st;
  }
  function teamMastery(st, formation, style, lineup, instructions) {
    const f = st.formations[formation] ?? 20;
    const s = st.styles[style] ?? 20;
    const pending = changedInstructions(st.instructionsKey, instructionsKey(instructions));
    const i = clamp6(st.instructions - Math.min(30, pending * 4));
    const cohesion = lineup.length ? lineup.reduce((acc, id) => acc + (st.integration[id] ?? 15), 0) / lineup.length : 0;
    const execution = f * 0.35 + s * 0.25 + i * 0.15 + cohesion * 0.25;
    return { formation: round1(f), style: round1(s), instructions: round1(i), cohesion: round1(cohesion), execution: round1(execution) };
  }
  function engineFamiliarity(st, formation, style, lineup, roles, instructions) {
    const m = teamMastery(st, formation, style, lineup, instructions);
    const roleFam = {};
    lineup.forEach((id, i) => {
      roleFam[id] = st.roles[id]?.[roles[i]] ?? 20;
    });
    return { execution: m.execution, roles: roleFam, setPieces: st.setPieces };
  }
  function sanitizeTacticalState(input, squad, formation, style) {
    const base = initialTacticalState(squad, formation, style);
    if (!input || typeof input !== "object") return base;
    const raw = input;
    const num = (v, d) => typeof v === "number" && Number.isFinite(v) ? clamp6(v) : d;
    const st = {
      v: TACTICAL_VERSION,
      formations: Object.fromEntries(FORMATION_IDS.map((f) => [f, num(raw.formations?.[f], base.formations[f])])),
      styles: Object.fromEntries(STYLES.map((s) => [s, num(raw.styles?.[s], base.styles[s])])),
      instructions: num(raw.instructions, base.instructions),
      instructionsKey: typeof raw.instructionsKey === "string" ? raw.instructionsKey : "",
      integration: {},
      roles: {},
      setPieces: num(raw.setPieces, base.setPieces),
      history: Array.isArray(raw.history) ? raw.history.slice(-120) : []
    };
    for (const p of squad) {
      st.integration[p.id] = num(raw.integration?.[p.id], base.integration[p.id]);
      const r = raw.roles?.[p.id];
      st.roles[p.id] = r && typeof r === "object" ? Object.fromEntries(Object.entries(r).filter(([k, v]) => k in ROLES && typeof v === "number").map(([k, v]) => [k, clamp6(v)])) : base.roles[p.id];
    }
    return st;
  }
  return __toCommonJS(index_exports);
})();
if (typeof module !== 'undefined') module.exports = BRASFC_MOTOR;
