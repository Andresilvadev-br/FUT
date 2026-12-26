// Ponto de entrada do motor do BRASFC original dentro do BRASFC V2.
// Os módulos da base e as extensões do V2 estão descritos em ORIGEM.md.
export { Match, simulateMatch, matchLevelShift, HALF_LENGTH_TICKS, LEVEL_REFERENCE } from '#lib/engine/match.ts';
export { FastMatch } from './fast-match.ts';
export { ENGINE_VERSION, DEFAULT_RULES, PITCH } from '#lib/engine/types.ts';
export { ALL_ATTRIBUTES, ATTRIBUTE_LABELS, TECHNICAL, PHYSICAL, MENTAL, GOALKEEPING, computeOverall, generateAttributes, roleGroup, averageOf } from '#lib/engine/attributes.ts';
export { computeResult, playerStatsFromEvents, possessionPct, rate, teamStatsFromEvents } from '#lib/engine/stats.ts';
export { narrate } from '#lib/engine/narration.ts';
export { COACH_PROFILES, planAgainst } from '#lib/engine/ai-coach.ts';
export { presetInstructions, paramsFromInstructions, INSTRUCTION_KEYS, INSTRUCTION_LABELS } from '#lib/engine/instructions.ts';
export { ROLES, DEFAULT_ROLE, roleCompatibility, recommendRoles } from '#lib/engine/roles.ts';
export { buildTeamSetup, toEnginePlayer } from '#lib/engine/teams.ts';
export { createRng, deriveSeed, hashString } from '#lib/domain/rng.ts';
export { POSITIONS, POSITION_INFO, positionFit } from '#lib/domain/positions.ts';
export { FORMATIONS, FORMATION_IDS, MENTALITIES, MENTALITY_LABELS, STYLES, STYLE_LABELS, MATCH_BENCH_SIZE, autoLineup } from '#lib/domain/tactics.ts';
export { quickMatch, penaltyShootout, QUICK_MODEL } from '#lib/domain/quick.ts';
export { bestEleven, bestBench, lineupScore, slotValue, slotFit, positionExecution } from '#lib/domain/lineup-optimizer.ts';
export { initialTacticalState, learnFromMatch, syncSquad, teamMastery, engineFamiliarity, sanitizeTacticalState } from '#lib/domain/tactical.ts';
export { sanitizeInstructions, overridesOf, valueAt, optionIndex } from '#lib/engine/instructions.ts';
export { PLAYER_ORDERS, isPlayerOrder, fitsOrder } from '#lib/domain/player-orders.ts';
export { level5, loadAdjustedPlan, matchEngineRules, simulateFastModel, shootoutFromPlayers, TAKER_SCORE, takerOf } from './v2-football.ts';
