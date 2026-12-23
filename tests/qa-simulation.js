'use strict';

const assert = require('assert');
const Types = require('../src/types.js');
const Spec = require('../src/spec-data.js');
const Engine = require('../src/engine.js');

const { ACTION_TYPES, GAME_PHASES, REGIME_TYPES, FACTION_TYPES, ROLE_TYPES, TECH_BRANCHES, ENDING_TYPES, validateStateInvariants } = Types;

const ARCHETYPES = [
  { name: 'BALANCED', count: 350, baseSeed: 10000 },
  { name: 'TYRANT', count: 350, baseSeed: 20000 },
  { name: 'IDLE', count: 300, baseSeed: 30000 }
];

const summary = {};
let totalViolations = 0;

for (const arch of ARCHETYPES) {
  let wins = 0;
  let collapses = 0;
  let resistanceGames = 0;
  let civilWarGames = 0;
  let totalBirths = 0;
  let totalCrafts = 0;
  let totalIncidents = 0;
  let totalSurvivedDays = 0;
  let totalAliveAtEnd = 0;
  let rebelTribeGames = 0;
  let preservationGames = 0;
  let totalGen2 = 0;
  let totalGen2Rebels = 0;
  let orphanNodes = 0;

  for (let i = 0; i < arch.count; i++) {
    const seed = arch.baseSeed + i;
    const rng = Engine.createRng(seed);
    const regime = arch.name === 'TYRANT'
      ? REGIME_TYPES.AUTOCRACY
      : (i % 2 === 0 ? REGIME_TYPES.DEMOCRACY : REGIME_TYPES.REPUBLIC);
    let s = Engine.createInitialState(regime, rng);

    if (arch.name === 'BALANCED') {
      // 온건 개입형: 초기 역할 균형 배정 + 위기 시 신앙 권능 사용
      const roles = [
        ROLE_TYPES.FORAGER, ROLE_TYPES.FORAGER,
        ROLE_TYPES.WATER_BEARER, ROLE_TYPES.WATER_BEARER,
        ROLE_TYPES.WOODCUTTER, ROLE_TYPES.WOODCUTTER,
        ROLE_TYPES.BUILDER, ROLE_TYPES.BUILDER,
        ROLE_TYPES.PEACEKEEPER, ROLE_TYPES.CRAFTER
      ];
      s.villagers.forEach((v, idx) => {
        s = Engine.dispatch(s, { type: ACTION_TYPES.ASSIGN_ROLE, payload: { villagerId: v.id, role: roles[idx] } }, rng);
      });
    }

    let sawResistance = false;
    let sawCivilWar = false;
    let lastIncDay = 0;

    for (let step = 0; step < 125 && s.phase !== GAME_PHASES.ENDED; step++) {
      if (arch.name === 'BALANCED') {
        if (s.resources.food < 18 || s.resources.water < 18) {
          s = Engine.dispatch(s, { type: ACTION_TYPES.GOD_ACTION, payload: { powerId: 'BLESS_HARVEST' } }, rng);
        } else if (s.villagers.some(v => v.alive && v.stress >= 50)) {
          s = Engine.dispatch(s, { type: ACTION_TYPES.GOD_ACTION, payload: { powerId: 'CALM_SPIRITS' } }, rng);
        } else if (s.divinePower >= 30 && s.resources.wood >= 25) {
          s = Engine.dispatch(s, { type: ACTION_TYPES.GOD_ACTION, payload: { powerId: 'MIRACLE_PROGRESS' } }, rng);
        }
      }

      s = Engine.dispatch(s, { type: ACTION_TYPES.TICK }, rng);
      const inv = validateStateInvariants(s);
      if (!inv.ok) {
        totalViolations++;
        console.error('Invariant fail', arch.name, 'seed=' + seed, 'day=' + s.day, inv.violations);
      }

      if (s.lastIncidentDay !== lastIncDay) {
        totalIncidents++;
        lastIncDay = s.lastIncidentDay;
      }
      if (s.villagers.some(v => v.faction === FACTION_TYPES.RESISTANCE)) sawResistance = true;
      if (s.civilWar.active) sawCivilWar = true;

      if (s.phase === GAME_PHASES.PAUSED_VOTE || s.phase === GAME_PHASES.PAUSED_FUNERAL) {
        const ag = Spec.agendas.find(a => a.id === s.activeVote.agendaId);
        let pickId = s.activeVote.winningOptionId;
        if (arch.name === 'TYRANT' && ag && ag.options.length > 1) {
          const other = ag.options.find(o => o.id !== s.activeVote.winningOptionId);
          pickId = other.id;
        } else if (arch.name === 'BALANCED' && ag && ag.id === 'agenda_branch_priority') {
          pickId = s.priorityBranch === TECH_BRANCHES.PALACE ? 'prioritize_palace' : 'prioritize_raft';
        }
        s = Engine.dispatch(s, { type: ACTION_TYPES.RESOLVE_VOTE, payload: { optionId: pickId } }, rng);
      }
      if (s.phase === GAME_PHASES.PAUSED_BIRTH) {
        const traits = arch.name === 'TYRANT'
          ? s.pendingBirth.candidateTraitIds.slice()
          : (arch.name === 'BALANCED' ? s.pendingBirth.candidateTraitIds.slice(0, 1) : []);
        s = Engine.dispatch(s, { type: ACTION_TYPES.RESOLVE_BIRTH, payload: { name: s.pendingBirth.suggestedName, selectedTraitIds: traits } }, rng);
      }
      if (s.phase === GAME_PHASES.PAUSED_DEFECTOR) {
        s = Engine.dispatch(s, { type: ACTION_TYPES.RESOLVE_DEFECTOR_RETURN, payload: { accept: arch.name !== 'TYRANT' } }, rng);
      }
      if (s.phase === GAME_PHASES.PAUSED_RAFT_LAUNCH) {
        s = Engine.dispatch(s, { type: ACTION_TYPES.LAUNCH_RAFT, payload: { launch: true } }, rng);
      }
    }

    if (s.ending === ENDING_TYPES.ENDING_RAFT_ESCAPE || s.ending === ENDING_TYPES.ENDING_PALACE_SETTLEMENT) wins++;
    else collapses++;
    if (sawResistance) resistanceGames++;
    if (sawCivilWar) civilWarGames++;
    if (s.rebelTribe && s.rebelTribe.founded) rebelTribeGames++;
    if (Array.isArray(s.preservationTechs) && s.preservationTechs.length > 0) preservationGames++;
    const vIds = new Set(s.villagers.map(v => v.id));
    for (const vv of s.villagers) {
      if ((vv.generation || 1) >= 2) {
        totalGen2++;
        if (vv.faction === FACTION_TYPES.RESISTANCE) totalGen2Rebels++;
        if (!vv.parentAId || !vIds.has(vv.parentAId) || !vv.parentBId || !vIds.has(vv.parentBId)) orphanNodes++;
      }
    }
    totalBirths += s.totalBirths;
    totalCrafts += s.discoveredRecipes.length;
    totalSurvivedDays += s.day;
    totalAliveAtEnd += s.villagers.filter(v => v.alive).length;
  }

  summary[arch.name] = {
    runs: arch.count,
    winRate: Number((wins / arch.count * 100).toFixed(1)),
    collapseRate: Number((collapses / arch.count * 100).toFixed(1)),
    resistanceRate: Number((resistanceGames / arch.count * 100).toFixed(1)),
    civilWarRate: Number((civilWarGames / arch.count * 100).toFixed(1)),
    rebelTribeRate: Number((rebelTribeGames / arch.count * 100).toFixed(1)),
    preservationRate: Number((preservationGames / arch.count * 100).toFixed(1)),
    gen2RebelPct: totalGen2 > 0 ? Number((totalGen2Rebels / totalGen2 * 100).toFixed(1)) : 0,
    orphanNodes: orphanNodes,
    avgBirths: Number((totalBirths / arch.count).toFixed(2)),
    avgRecipes: Number((totalCrafts / arch.count).toFixed(2)),
    avgIncidents: Number((totalIncidents / arch.count).toFixed(2)),
    avgDays: Number((totalSurvivedDays / arch.count).toFixed(1)),
    avgAlive: Number((totalAliveAtEnd / arch.count).toFixed(1))
  };
}

console.log('=== 1,000x Monte Carlo QA Summary ===');
console.log(JSON.stringify(summary, null, 2));

assert.strictEqual(totalViolations, 0, 'Invariant violations detected: ' + totalViolations);
assert.strictEqual(summary.BALANCED.orphanNodes, 0, 'Orphan lineage nodes detected in BALANCED');
assert(summary.BALANCED.gen2RebelPct > 0 && summary.BALANCED.gen2RebelPct < 100, '2nd-gen rebel rate must not be extreme: ' + summary.BALANCED.gen2RebelPct);
assert(summary.TYRANT.resistanceRate > summary.BALANCED.resistanceRate, 'TYRANT resistanceRate must exceed BALANCED');
assert(summary.TYRANT.civilWarRate > summary.BALANCED.civilWarRate, 'TYRANT civilWarRate must exceed BALANCED');
assert(summary.BALANCED.winRate > summary.TYRANT.winRate, 'BALANCED winRate must exceed TYRANT');
assert(summary.BALANCED.winRate > summary.IDLE.winRate, 'BALANCED winRate must exceed IDLE');

console.log('\n[PASS] 1,000x MONTE CARLO QA PASSED! (0 invariant violations, strong strategy differentiation)');
