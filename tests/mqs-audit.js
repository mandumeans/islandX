'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');

const Types = require('../src/types.js');
const Spec = require('../src/spec-data.js');
const Engine = require('../src/engine.js');
const Bundle = require('../src/assets-bundle.js');

const { ACTION_TYPES, GAME_PHASES, REGIME_TYPES, FACTION_TYPES, TECH_BRANCHES, ENDING_TYPES } = Types;

function runRegimeSample(regime, seeds) {
  let totalFaithDrop = 0;
  let totalRebels = 0;
  let totalDays = 0;
  for (const seed of seeds) {
    const rng = Engine.createRng(seed);
    let s = Engine.createInitialState(regime, rng);
    for (let d = 0; d < 25; d++) {
      s = Engine.dispatch(s, { type: ACTION_TYPES.TICK }, rng);
      if (s.activeVote) {
        const ag = Spec.agendas.find(a => a.id === s.activeVote.agendaId);
        const other = ag.options.find(o => o.id !== s.activeVote.winningOptionId);
        const fBefore = s.villagers.filter(v => v.alive).reduce((a, b) => a + b.faith, 0);
        s = Engine.dispatch(s, { type: ACTION_TYPES.RESOLVE_VOTE, payload: { optionId: other.id } }, rng);
        const fAfter = s.villagers.filter(v => v.alive).reduce((a, b) => a + b.faith, 0);
        totalFaithDrop += (fBefore - fAfter);
      }
      if (s.phase === GAME_PHASES.PAUSED_BIRTH) {
        s = Engine.dispatch(s, { type: ACTION_TYPES.RESOLVE_BIRTH, payload: { name: '검증', selectedTraitIds: [] } }, rng);
      }
      if (s.phase === GAME_PHASES.ENDED) break;
    }
    totalRebels += s.villagers.filter(v => v.faction === FACTION_TYPES.RESISTANCE).length;
    totalDays += s.day;
  }
  return {
    avgFaithDrop: Number((totalFaithDrop / seeds.length).toFixed(2)),
    avgRebels: Number((totalRebels / seeds.length).toFixed(2)),
    avgDays: Number((totalDays / seeds.length).toFixed(2))
  };
}

// MQS 1: 정치 체제 3종 실효성
const seeds = Array.from({ length: 30 }, (_, i) => 1000 + i * 17);
const mqs1 = {
  DEMOCRACY: runRegimeSample(REGIME_TYPES.DEMOCRACY, seeds),
  AUTOCRACY: runRegimeSample(REGIME_TYPES.AUTOCRACY, seeds),
  REPUBLIC: runRegimeSample(REGIME_TYPES.REPUBLIC, seeds)
};
assert(mqs1.DEMOCRACY.avgFaithDrop !== mqs1.AUTOCRACY.avgFaithDrop, 'DEMOCRACY and AUTOCRACY must differ');
assert(mqs1.AUTOCRACY.avgFaithDrop !== mqs1.REPUBLIC.avgFaithDrop, 'AUTOCRACY and REPUBLIC must differ');
console.log('[MQS 1 PASS] Political regime differentiation:', JSON.stringify(mqs1));

// MQS 2: 분기 테크 & 3종 엔딩 도달성 + 필수 의제 게이트 검증
function reachTechEnding(branch) {
  const rng = Engine.createRng(777);
  let s = Engine.createInitialState(REGIME_TYPES.DEMOCRACY, rng);
  s = Engine.dispatch(s, { type: ACTION_TYPES.SET_PRIORITY_BRANCH, payload: { branch } }, rng);
  s.proposedAgendas = ['agenda_raft_requisition', 'agenda_palace_tax', 'agenda_final_mobilization', 'agenda_branch_priority'];
  s.passedAgendaOptions = {
    agenda_branch_priority: branch === TECH_BRANCHES.RAFT ? 'prioritize_raft' : 'prioritize_palace'
  };
  for (let i = 0; i < 30 && s.phase !== GAME_PHASES.ENDED; i++) {
    s.resources.food = 400; s.resources.water = 400; s.resources.wood = 400; s.resources.stone = 400;
    s.divinePower = 100; s.godPowerCooldowns = {};
    s = Engine.dispatch(s, { type: ACTION_TYPES.GOD_ACTION, payload: { powerId: 'MIRACLE_PROGRESS' } }, rng);
    if (s.phase === GAME_PHASES.PAUSED_RAFT_LAUNCH) {
      s = Engine.dispatch(s, { type: ACTION_TYPES.LAUNCH_RAFT, payload: { launch: true } }, rng);
    }
  }
  return s;
}
assert.strictEqual(reachTechEnding(TECH_BRANCHES.RAFT).ending, ENDING_TYPES.ENDING_RAFT_ESCAPE);
assert.strictEqual(reachTechEnding(TECH_BRANCHES.PALACE).ending, ENDING_TYPES.ENDING_PALACE_SETTLEMENT);
const collapseRng = Engine.createRng(888);
let cs = Engine.createInitialState(REGIME_TYPES.AUTOCRACY, collapseRng);
for (let d = 0; d < 80 && cs.phase !== GAME_PHASES.ENDED; d++) {
  cs = Engine.dispatch(cs, { type: ACTION_TYPES.TICK }, collapseRng);
  if (cs.activeVote) {
    const ag = Spec.agendas.find(a => a.id === cs.activeVote.agendaId);
    const other = ag.options.find(o => o.id !== cs.activeVote.winningOptionId);
    cs = Engine.dispatch(cs, { type: ACTION_TYPES.RESOLVE_VOTE, payload: { optionId: other.id } }, collapseRng);
  }
  if (cs.phase === GAME_PHASES.PAUSED_DEFECTOR) {
    cs = Engine.dispatch(cs, { type: ACTION_TYPES.RESOLVE_DEFECTOR_RETURN, payload: { accept: false } }, collapseRng);
  }
  if (cs.phase === GAME_PHASES.PAUSED_BIRTH) {
    cs = Engine.dispatch(cs, { type: ACTION_TYPES.RESOLVE_BIRTH, payload: { name: '검증', selectedTraitIds: [] } }, collapseRng);
  }
}
assert.strictEqual(cs.ending, ENDING_TYPES.ENDING_CIVIL_WAR_COLLAPSE);
console.log('[MQS 2 PASS] All 3 endings reachable (RAFT / PALACE / CIVIL_WAR_COLLAPSE)');

// MQS 3: 파벌 & 반란 에스컬레이션
function sampleRebellionEscalation(seed) {
  let sawSab = false, sawAgi = false, sawRes = false, sawWar = false;
  const r3 = Engine.createRng(seed);
  let s3 = Engine.createInitialState(REGIME_TYPES.AUTOCRACY, r3);
  for (let d = 0; d < 80 && s3.phase !== GAME_PHASES.ENDED; d++) {
    s3 = Engine.dispatch(s3, { type: ACTION_TYPES.TICK }, r3);
    for (const v of s3.villagers) {
      if (v.rebellionStage === 'SABOTAGE') sawSab = true;
      if (v.rebellionStage === 'AGITATION') sawAgi = true;
      if (v.rebellionStage === 'RESISTANCE') sawRes = true;
    }
    if (s3.civilWar.active) sawWar = true;
    if (s3.activeVote) {
      const ag = Spec.agendas.find(a => a.id === s3.activeVote.agendaId);
      const other = ag.options.find(o => o.id !== s3.activeVote.winningOptionId);
      s3 = Engine.dispatch(s3, { type: ACTION_TYPES.RESOLVE_VOTE, payload: { optionId: other.id } }, r3);
    }
    if (s3.phase === GAME_PHASES.PAUSED_DEFECTOR) {
      s3 = Engine.dispatch(s3, { type: ACTION_TYPES.RESOLVE_DEFECTOR_RETURN, payload: { accept: false } }, r3);
    }
    if (s3.phase === GAME_PHASES.PAUSED_BIRTH) {
      s3 = Engine.dispatch(s3, { type: ACTION_TYPES.RESOLVE_BIRTH, payload: { name: '검증', selectedTraitIds: [] } }, r3);
    }
  }
  return { seed, sawSab, sawAgi, sawRes, sawWar, ending: s3.ending };
}

// Early resource and work changes can shift a specific seed toward a revolution without civil war.
// Require all stages in the same run and reproduce that path across independent seeds.
const escalations = Array.from({ length: 12 }, (_, i) => sampleRebellionEscalation(3003 + i));
const fullEscalations = escalations.filter(run => run.sawSab && run.sawAgi && run.sawRes && run.sawWar);
assert(escalations.every(run => run.sawRes), 'Forced overrides should reach organized resistance: ' + JSON.stringify(escalations));
assert(fullEscalations.length * 2 >= escalations.length, 'Too few complete escalations: ' + JSON.stringify(escalations));
console.log('[MQS 3 PASS] Complete rebellion escalation:', fullEscalations.length + '/' + escalations.length + ' fixed seeds');

// MQS 4: 유전 부작용 실효성
let se0 = 0, se4 = 0;
for (let i = 0; i < 40; i++) {
  const rng = Engine.createRng(5000 + i);
  let s = Engine.createInitialState(REGIME_TYPES.DEMOCRACY, rng);
  s.pendingBirth = {
    parentAId: s.villagers[0].id,
    parentBId: s.villagers[1].id,
    sex: 'M',
    suggestedName: '아이',
    candidateTraitIds: Spec.genetics.positiveTraitIds.slice(0, 4),
    dayCreated: 1
  };
  s.phase = GAME_PHASES.PAUSED_BIRTH;
  const r0 = Engine.dispatch(s, { type: ACTION_TYPES.RESOLVE_BIRTH, payload: { name: '무욕', selectedTraitIds: [] } }, Engine.createRng(5000 + i));
  const r4 = Engine.dispatch(s, { type: ACTION_TYPES.RESOLVE_BIRTH, payload: { name: '과욕', selectedTraitIds: s.pendingBirth.candidateTraitIds } }, Engine.createRng(5000 + i));
  se0 += r0.villagers[r0.villagers.length - 1].sideEffects.length;
  se4 += r4.villagers[r4.villagers.length - 1].sideEffects.length;
}
assert.strictEqual(se0, 0, '0 traits must have 0 sideEffects');
assert(se4 >= 30, '4 traits should strongly trigger sideEffects, got ' + se4);
console.log('[MQS 4 PASS] Genetics greed risk verified (0-trait=' + se0 + ', 4-trait=' + se4 + ' in 40 births)');

// MQS 5: Zero-CORS & PNG 무결성 & Anti-Slop 코드 감사
for (const key of [
  'island_map_bg', 'spritesheet_clean', 'spritesheet_female_clean', 'spritesheet_props_clean',
  'tiger_map',
  'spritesheet_rebel_clean', 'spritesheet_typhoon_clean', 'spritesheet_farm_clean',
  'ending_palace_art', 'ending_raft_art',
  'cutscene_disease_eradication', 'ending_collapse_art', 'ending_legend_art',
  'cutscene_rebel_secession', 'cutscene_tiger_hunt', 'cutscene_typhoon',
  'cutscene_first_fire', 'cutscene_first_shelter'
]) {
  const uri = Bundle[key];
  assert(uri && uri.startsWith('data:image/png;base64,'), 'Invalid URI: ' + key);
  const buf = Buffer.from(uri.slice('data:image/png;base64,'.length), 'base64');
  assert.strictEqual(buf.slice(0, 8).toString('hex'), '89504e470d0a1a0a', 'Invalid PNG signature: ' + key);
}
assert(!Spec.agendas.some(a => a.id === 'agenda_epidemic_response'), 'agenda_epidemic_response must not exist (vnext2 rule)');
const uiCode = fs.readFileSync(path.resolve(__dirname, '../src/ui.js'), 'utf8');
const htmlCode = fs.readFileSync(path.resolve(__dirname, '../index.html'), 'utf8');
assert(!uiCode.includes('fillRect('), 'ui.js must not use fillRect(');
assert(!uiCode.includes('fetch('), 'ui.js must not use fetch(');
assert(!htmlCode.includes('type="module"'), 'index.html must not use type="module"');
assert(htmlCode.includes('modal-disease-epilogue') && htmlCode.includes('btn-disease-skip'), 'Disease ending report must be skippable');
assert(htmlCode.includes('family-edges') && htmlCode.includes('modal-rebel-tribe') && htmlCode.includes('modal-disaster-cutscene'), 'Family SVG edges, rebel tribe modal, and disaster cutscene must exist');
assert(uiCode.includes('showDiseaseEpilogueIfNeeded') && uiCode.includes('drawFamilyEdges') && uiCode.includes('cutscene_disease_eradication') && uiCode.includes('cutscene_typhoon'), 'Disease report, family edges, and cutscene arts should be wired');
assert(htmlCode.includes('hud-build-pill') && htmlCode.includes('hud-craft-pill'), 'HUD build/craft power gauges must exist');
assert(htmlCode.includes('tab-vil-info') && htmlCode.includes('tab-vil-log') && htmlCode.includes('vil-thought-list'), 'Villager inspector tabs and thought log must exist');
assert(uiCode.includes('st.tech.RAFT.stage >= 2') && uiCode.includes("st.priorityBranch === 'RAFT'"), 'Raft sprite must only appear at stage >= 2 on RAFT branch');
assert(fs.existsSync(path.resolve(__dirname, '../vendor/phaser.min.js')), 'Missing offline vendor/phaser.min.js');
console.log('[MQS 5 PASS] Zero-CORS PNG integrity (incl. rebel sheet), offline Phaser, no fillRect/fetch/module');

console.log('\nALL 5 MQS AUDITS PASSED!');
