'use strict';

const assert = require('assert');
const Types = require('./types.js');
const Spec = require('./spec-data.js');
const Engine = require('./engine.js');

const { ACTION_TYPES, GAME_PHASES, REGIME_TYPES, FACTION_TYPES, ROLE_TYPES, TECH_BRANCHES, ZONES, ENDING_TYPES, REBELLION_STAGES, CIVILIZATION_STAGES, WEATHER_TYPES, validateStateInvariants } = Types;

function checkInv(state, label) {
  const res = validateStateInvariants(state);
  assert.strictEqual(res.ok, true, '[INVARIANT FAIL: ' + label + '] ' + res.violations.join('; '));
}

function advanceDays(state, days, rng, autoAcceptVotes) {
  let s = state;
  for (let i = 0; i < days; i++) {
    s = Engine.dispatch(s, { type: ACTION_TYPES.TICK }, rng);
    checkInv(s, 'day ' + s.day);
    if (autoAcceptVotes && (s.phase === GAME_PHASES.PAUSED_VOTE || s.phase === GAME_PHASES.PAUSED_FUNERAL)) {
      s = Engine.dispatch(s, { type: ACTION_TYPES.RESOLVE_VOTE, payload: { optionId: s.activeVote.winningOptionId } }, rng);
      checkInv(s, 'after vote day ' + s.day);
    }
    if (s.phase === GAME_PHASES.PAUSED_BIRTH) {
      s = Engine.dispatch(s, { type: ACTION_TYPES.RESOLVE_BIRTH, payload: { name: s.pendingBirth.suggestedName, selectedTraitIds: [] } }, rng);
      checkInv(s, 'after birth day ' + s.day);
    }
    if (s.phase === GAME_PHASES.ENDED) break;
  }
  return s;
}

// 1. 초기 생성 검증
{
  const rng = Engine.createRng(1001);
  const s0 = Engine.createInitialState(REGIME_TYPES.DEMOCRACY, rng);
  checkInv(s0, 'initial');
  assert.strictEqual(s0.villagers.length, 10);
  assert.strictEqual(s0.villagers.filter(v => v.sex === 'M').length, 5);
  assert.strictEqual(s0.villagers.filter(v => v.sex === 'F').length, 5);
  assert(s0.villagers.every(v => v.role === ROLE_TYPES.UNASSIGNED));
  assert(s0.villagers.every(v => v.zone === ZONES.COAST));
  assert.strictEqual(s0.mainCampZone, ZONES.COAST);
  assert.deepStrictEqual(s0.unlockedZones, [ZONES.COAST, ZONES.FOREST]);
  console.log('[PASS] 1. Initial random generation (10 survivors 5M/5F, UNASSIGNED, COAST start)');
}

// 2. 개명, 역할 배정, 자율 역할 선택, 2단계 승급 & 거점/안개 해금
{
  const rng = Engine.createRng(1002);
  let s = Engine.createInitialState(REGIME_TYPES.DEMOCRACY, rng);
  const v0 = s.villagers[0];
  s = Engine.dispatch(s, { type: ACTION_TYPES.RENAME_VILLAGER, payload: { villagerId: v0.id, name: '새이름' } }, rng);
  assert.strictEqual(s.villagers[0].name, '새이름');
  s = Engine.dispatch(s, { type: ACTION_TYPES.ASSIGN_ROLE, payload: { villagerId: v0.id, role: ROLE_TYPES.WOODCUTTER } }, rng);
  assert.strictEqual(s.villagers[0].role, ROLE_TYPES.WOODCUTTER);
  assert.strictEqual(s.villagers[0].zone, ZONES.FOREST);

  // 2일 이상 경과하면 미정 주민들이 스스로 역할 선택
  s = advanceDays(s, 3, rng, true);
  const assignedCount = s.villagers.filter(v => v.role !== ROLE_TYPES.UNASSIGNED).length;
  assert(assignedCount >= 8, 'Expected auto role assignment, got ' + assignedCount);

  // 10일차까지는 테크 1단계 달성 여부와 무관하게 해변(COAST)에서 생존 확보기 유지
  s = advanceDays(s, 7, rng, true);
  assert.strictEqual(s.civStage, CIVILIZATION_STAGES.SURVIVAL_DAWN, 'Expected SURVIVAL_DAWN through Day 10, got ' + s.civStage);
  assert.strictEqual(s.mainCampZone, ZONES.COAST, 'Expected COAST through Day 10, got ' + s.mainCampZone);

  // 18일차(테크 선행 시 15일차) 진입 시 SETTLEMENT_FORK, PLAZA/HIGHLAND 해금, mainCampZone = PLAZA
  s = advanceDays(s, 8, rng, true);
  assert(s.civStage !== CIVILIZATION_STAGES.SURVIVAL_DAWN, 'Expected era advance past SURVIVAL_DAWN, got ' + s.civStage);
  assert(s.unlockedZones.includes(ZONES.PLAZA) && s.unlockedZones.includes(ZONES.HIGHLAND), 'Expected PLAZA & HIGHLAND unlocked');
  assert.strictEqual(s.mainCampZone, ZONES.PLAZA);
  console.log('[PASS] 2. Rename, role assignment, auto role pick, era advance & fog unlock');
}

// 3. 정치 체제 3종 표결 & 강제 번복 반발 차이
{
  const results = {};
  for (const reg of [REGIME_TYPES.DEMOCRACY, REGIME_TYPES.AUTOCRACY, REGIME_TYPES.REPUBLIC]) {
    const rng = Engine.createRng(2025);
    let s = Engine.createInitialState(reg, rng);
    if (reg === REGIME_TYPES.AUTOCRACY) assert(s.leaderId !== null);
    if (reg === REGIME_TYPES.REPUBLIC) assert.strictEqual(s.representativeIds.length, 3);
    s = advanceDays(s, 5, rng, false);
    assert(s.activeVote, reg + ' should open vote');
    const agenda = Spec.agendas.find(a => a.id === s.activeVote.agendaId);
    const otherOpt = agenda.options.find(o => o.id !== s.activeVote.winningOptionId);
    const winTally = s.activeVote.tallies.find(t => t.optionId === s.activeVote.winningOptionId);
    const beforeMajorityFaith = winTally.voterIds.reduce((sum, vid) => sum + s.villagers.find(v => v.id === vid).faith, 0) / winTally.voterIds.length;
    const optFaithBonus = (otherOpt.effects && otherOpt.effects.allFaith) ? otherOpt.effects.allFaith : 0;
    const previewPenalty = s.activeVote.overridePreview[otherOpt.id];
    s = Engine.dispatch(s, { type: ACTION_TYPES.RESOLVE_VOTE, payload: { optionId: otherOpt.id } }, rng);
    const afterMajorityFaith = winTally.voterIds.reduce((sum, vid) => sum + s.villagers.find(v => v.id === vid).faith, 0) / winTally.voterIds.length;
    const pureOverrideDelta = Number((afterMajorityFaith - beforeMajorityFaith - optFaithBonus).toFixed(2));
    results[reg] = { agenda: agenda.id, pureOverrideDelta, previewPenalty, overrides: s.totalOverrides };
    assert(previewPenalty > 0 && pureOverrideDelta < 0, reg + ' override penalty must lower majority faith');
    checkInv(s, 'override ' + reg);
  }
  console.log('[PASS] 3. Regime 3-way override penalties verified:', JSON.stringify(results));
}

// 4. 강제 번복 누적 -> 레지스탕스 -> 전면전 -> 내분 파멸
{
  const rng = Engine.createRng(3003);
  let s = Engine.createInitialState(REGIME_TYPES.AUTOCRACY, rng);
  let sawResistance = false;
  let sawCivilWar = false;
  for (let d = 0; d < 80; d++) {
    s = Engine.dispatch(s, { type: ACTION_TYPES.TICK }, rng);
    if (s.villagers.some(v => v.faction === FACTION_TYPES.RESISTANCE)) sawResistance = true;
    if (s.civilWar.active) sawCivilWar = true;
    if (s.activeVote) {
      const ag = Spec.agendas.find(a => a.id === s.activeVote.agendaId);
      const other = ag.options.find(o => o.id !== s.activeVote.winningOptionId);
      s = Engine.dispatch(s, { type: ACTION_TYPES.RESOLVE_VOTE, payload: { optionId: other.id } }, rng);
    }
    if (s.phase === GAME_PHASES.PAUSED_DEFECTOR) {
      s = Engine.dispatch(s, { type: ACTION_TYPES.RESOLVE_DEFECTOR_RETURN, payload: { accept: false } }, rng);
    }
    if (s.phase === GAME_PHASES.PAUSED_BIRTH) {
      s = Engine.dispatch(s, { type: ACTION_TYPES.RESOLVE_BIRTH, payload: { name: '반란아이', selectedTraitIds: s.pendingBirth.candidateTraitIds } }, rng);
    }
    checkInv(s, 'tyrant d' + d);
    if (s.phase === GAME_PHASES.ENDED) break;
  }
  assert(sawResistance, 'Tyrant overrides should trigger RESISTANCE');
  assert(sawCivilWar || s.ending === ENDING_TYPES.ENDING_REBEL_REVOLUTION || s.ending === ENDING_TYPES.ENDING_CIVIL_WAR_COLLAPSE, 'RESISTANCE should escalate to CIVIL_WAR or collapse/revolution ending');
  console.log('[PASS] 4. Tyrant escalation (RESISTANCE -> ' + (sawCivilWar ? 'CIVIL_WAR' : String(s.ending)) + ', ended=' + String(s.ending) + ', day=' + s.day + ')');
}

// 5. 뗏목/왕궁 의제 게이트 차단 검증 + 엔딩 & 무한 관찰 모드(day > 120)
{
  for (const branch of [TECH_BRANCHES.RAFT, TECH_BRANCHES.PALACE]) {
    const rng = Engine.createRng(4004);
    let s = Engine.createInitialState(REGIME_TYPES.DEMOCRACY, rng);
    s = Engine.dispatch(s, { type: ACTION_TYPES.SET_PRIORITY_BRANCH, payload: { branch } }, rng);
    // 의제 미발안 상태에서는 1단계 완공 후 2단계에서 차단되어야 함
    for (let step = 0; step < 10; step++) {
      s.resources.food = 300; s.resources.water = 300; s.resources.wood = 300; s.resources.stone = 300;
      s.divinePower = 100; s.godPowerCooldowns = {};
      s = Engine.dispatch(s, { type: ACTION_TYPES.GOD_ACTION, payload: { powerId: 'MIRACLE_PROGRESS' } }, rng);
    }
    assert.strictEqual(s.tech[branch].stage, 1, branch + ' must block stage 2 until required agenda passes');

    // 필수 의제 발안 및 가결
    s.proposedAgendas = ['agenda_raft_requisition', 'agenda_palace_tax', 'agenda_final_mobilization', 'agenda_branch_priority'];
    s.passedAgendaOptions = {
      agenda_branch_priority: branch === TECH_BRANCHES.RAFT ? 'prioritize_raft' : 'prioritize_palace'
    };
    for (let step = 0; step < 30 && s.phase !== GAME_PHASES.ENDED; step++) {
      s.resources.food = 300; s.resources.water = 300; s.resources.wood = 300; s.resources.stone = 300;
      s.divinePower = 100; s.godPowerCooldowns = {};
      s = Engine.dispatch(s, { type: ACTION_TYPES.GOD_ACTION, payload: { powerId: 'MIRACLE_PROGRESS' } }, rng);
    }
    const expectedEnding = branch === TECH_BRANCHES.RAFT ? ENDING_TYPES.ENDING_RAFT_ESCAPE : ENDING_TYPES.ENDING_PALACE_SETTLEMENT;
    if (branch === TECH_BRANCHES.RAFT) {
      assert.strictEqual(s.tech.RAFT.completed, true, 'RAFT should be completed');
      assert.strictEqual(s.raftReady, true, 'RAFT should mark raftReady');
      assert.strictEqual(s.phase, GAME_PHASES.PAUSED_RAFT_LAUNCH, 'RAFT completion should pause for launch confirmation');
      // 출항 보류 시 계속 플레이 가능
      s = Engine.dispatch(s, { type: ACTION_TYPES.LAUNCH_RAFT, payload: { launch: false } }, rng);
      assert.strictEqual(s.phase, GAME_PHASES.PLAYING, 'Declining RAFT launch should keep playing');
      assert.strictEqual(s.ending, null, 'Declining RAFT launch should not trigger ending');
      // 언제든 수동 출항 가능
      s = Engine.dispatch(s, { type: ACTION_TYPES.LAUNCH_RAFT, payload: { launch: true } }, rng);
    }
    assert.strictEqual(s.ending, expectedEnding, 'Expected ' + expectedEnding + ', got ' + s.ending);
    s = Engine.dispatch(s, { type: ACTION_TYPES.CONTINUE_ENDLESS, payload: { departEscapists: false } }, rng);
    assert.strictEqual(s.endlessMode, true);
    assert.strictEqual(s.phase, GAME_PHASES.PAUSED_VOTE, 'CONTINUE_ENDLESS should open new era regime agenda');
    assert.strictEqual(s.activeVote.agendaId, 'agenda_new_era_regime', 'Expected agenda_new_era_regime on endless entry');
    s = Engine.dispatch(s, { type: ACTION_TYPES.RESOLVE_VOTE, payload: { optionId: 'declare_republic' } }, rng);
    assert.strictEqual(s.phase, GAME_PHASES.PLAYING);
    assert.strictEqual(s.regime, REGIME_TYPES.REPUBLIC);
    if (branch === TECH_BRANCHES.RAFT) {
      // 무한 모드에서도 원할 때 다시 출항 엔딩 열람 가능
      const relaunched = Engine.dispatch(s, { type: ACTION_TYPES.LAUNCH_RAFT, payload: { launch: true } }, rng);
      assert.strictEqual(relaunched.ending, ENDING_TYPES.ENDING_RAFT_ESCAPE);
    }
    s.day = 135;
    s = Engine.dispatch(s, { type: ACTION_TYPES.TICK }, rng);
    assert(s.day >= 136, 'Endless mode should advance past 120 days');
    checkInv(s, 'endless ' + branch);
  }
  console.log('[PASS] 5. RAFT & PALACE agenda gates + endings + CONTINUE_ENDLESS beyond day 120');
}

// 6. 결혼 -> 2세 출산 -> 과욕 유전 부작용
{
  const rng = Engine.createRng(5005);
  let s = Engine.createInitialState(REGIME_TYPES.DEMOCRACY, rng);
  const m = s.villagers.find(v => v.sex === 'M');
  const f = s.villagers.find(v => v.sex === 'F');
  m.age = 24; f.age = 24;
  m.zone = ZONES.COAST; f.zone = ZONES.COAST;
  m.relationships[f.id] = 74;
  f.relationships[m.id] = 74;
  s.resources.food = 200; s.resources.water = 200;

  let sawMarriage = false;
  let sawBirth = false;
  for (let d = 0; d < 25; d++) {
    s = Engine.dispatch(s, { type: ACTION_TYPES.TICK }, rng);
    if (s.villagers.find(v => v.id === m.id).spouseId === f.id) sawMarriage = true;
    if (s.phase === GAME_PHASES.PAUSED_BIRTH) {
      sawBirth = true;
      break;
    }
    if (s.activeVote) {
      s = Engine.dispatch(s, { type: ACTION_TYPES.RESOLVE_VOTE, payload: { optionId: s.activeVote.winningOptionId } }, rng);
    }
  }
  assert(sawMarriage, 'Expected marriage at relationship >= 75');
  assert(sawBirth, 'Expected PAUSED_BIRTH after marriage affinity');

  let sideEffectCount = 0;
  for (let trial = 0; trial < 10; trial++) {
    const trng = Engine.createRng(6000 + trial);
    const bs = Engine.dispatch(s, {
      type: ACTION_TYPES.RESOLVE_BIRTH,
      payload: { name: '아기' + trial, selectedTraitIds: s.pendingBirth.candidateTraitIds }
    }, trng);
    checkInv(bs, 'birth trial ' + trial);
    const baby = bs.villagers[bs.villagers.length - 1];
    sideEffectCount += baby.sideEffects.length;
  }
  assert(sideEffectCount > 0, 'Selecting all 4 positive traits should trigger sideEffects');
  console.log('[PASS] 6. Marriage -> PAUSED_BIRTH -> 4-trait greed risk (total sideEffects in 10 trials: ' + sideEffectCount + ')');
}

// 7. 자율 크래프팅 조합법 발견
{
  const rng = Engine.createRng(7007);
  let s = Engine.createInitialState(REGIME_TYPES.DEMOCRACY, rng);
  s.resources.food = 300; s.resources.water = 300; s.resources.wood = 200;
  s.resources.stone = 200; s.resources.fiber = 200; s.resources.herb = 100; s.resources.hide = 100;
  for (let i = 0; i < 4; i++) {
    s.villagers[i].role = ROLE_TYPES.CRAFTER;
    s.villagers[i].stats.dexterity = 18;
  }
  s = advanceDays(s, 15, rng, true);
  assert(s.discoveredRecipes.length > 0, 'Expected autonomous crafting recipe discovery');
  console.log('[PASS] 7. Autonomous crafting discovered ' + s.discoveredRecipes.length + ' recipes:', s.discoveredRecipes.join(', '));
}

// 8. 정신력 기반 사망 경계 & 식인 의제 & 인간성 음수 짐승화
{
  const rng = Engine.createRng(8008);
  let s = Engine.createInitialState(REGIME_TYPES.DEMOCRACY, rng);
  s.resources.food = 0;
  s.resources.water = 300;
  const victim = s.villagers[0];
  victim.stats.willpower = 10;
  victim.health = -10; // 정확히 -willpower -> 생존해야 함!
  checkInv(s, 'health === -willpower boundary');
  assert.strictEqual(victim.alive, true);

  // 굶주림 5명 이상 조성
  for (let i = 1; i <= 6; i++) {
    s.villagers[i].hunger = 80;
    s.villagers[i].starvingDays = 3;
  }
  victim.health = -11; // < -willpower -> 사망 & 식인 의제 발동!
  s = Engine.dispatch(s, { type: ACTION_TYPES.TICK }, rng);
  assert.strictEqual(s.phase, GAME_PHASES.PAUSED_FUNERAL, 'Expected PAUSED_FUNERAL');
  assert.strictEqual(s.activeVote.agendaId, 'agenda_funeral_cannibalism', 'Expected cannibalism agenda when >=5 starving');
  assert.strictEqual(s.pendingFuneral.cannibalismUnlocked, true);

  // 식인 통과 시 인간성 급락 -> 재차 하락 시 짐승화
  s.villagers[1].humanity = 10;
  s = Engine.dispatch(s, { type: ACTION_TYPES.RESOLVE_VOTE, payload: { optionId: 'enact_cannibalism' } }, rng);
  checkInv(s, 'after cannibalism');
  assert(s.villagers[1].humanity < 0, 'Expected negative humanity after cannibalism');
  assert.strictEqual(s.villagers[1].isFeral, true, 'Expected feral state when humanity < 0');
  console.log('[PASS] 8. -willpower survival/death boundary, cannibalism agenda, humanity < 0 feral mode');
}

// 9. AI 스토리텔러 사건·사고 & 날씨 전이
{
  const rng = Engine.createRng(9009);
  let s = Engine.createInitialState(REGIME_TYPES.DEMOCRACY, rng);
  s.resources.food = 200;
  s.resources.water = 200;
  let sawIncident = false;
  let sawNonClearWeather = false;
  for (let d = 0; d < 80; d++) {
    s = advanceDays(s, 1, rng, true);
    if (s.activeIncident) sawIncident = true;
    if (s.activeWeather !== WEATHER_TYPES.CLEAR) sawNonClearWeather = true;
    if (s.phase === GAME_PHASES.ENDED) break;
  }
  assert(sawIncident, 'Expected at least 1 storyteller incident in 80 days (day=' + s.day + ')');
  console.log('[PASS] 9. AI storyteller incident verified (day=' + s.day + ', nonClearWeather=' + sawNonClearWeather + ')');
}

// 10. 100틱 이상 연속 불변 조건 스트레스 테스트
{
  const rng = Engine.createRng(12345);
  let s = Engine.createInitialState(REGIME_TYPES.REPUBLIC, rng);
  let ticks = 0;
  for (let i = 0; i < 115; i++) {
    s = advanceDays(s, 1, rng, true);
    ticks++;
    if (s.phase === GAME_PHASES.ENDED) break;
  }
  checkInv(s, 'final stress check');
  console.log('[PASS] 10. Continuous stress run (' + ticks + ' days, 0 invariant violations, phase=' + s.phase + ')');
}

// 11. vNext 1: 2세 레지스탕스 중복 로그 0건, 호랑이 사냥 의제 & TIGER_SCAR, 체제 개혁 2회 전환
{
  const rng = Engine.createRng(6101);
  let s = Engine.createInitialState(REGIME_TYPES.DEMOCRACY, rng);
  s.civStage = Types.CIVILIZATION_STAGES.SETTLEMENT_FORK;
  const pA = s.villagers[0];
  const pB = s.villagers[1];
  pA.stress = 85; pA.faith = 20;
  s.pendingBirth = {
    parentAId: pA.id, parentBId: pB.id, sex: 'M',
    suggestedName: '반항아', candidateTraitIds: Spec.genetics.positiveTraitIds.slice(0, 4), dayCreated: 1
  };
  s.phase = GAME_PHASES.PAUSED_BIRTH;
  s = Engine.dispatch(s, { type: ACTION_TYPES.RESOLVE_BIRTH, payload: { name: '반항아', selectedTraitIds: s.pendingBirth.candidateTraitIds } }, rng);
  const baby = s.villagers[s.villagers.length - 1];
  baby.disposition = Types.DISPOSITION_TYPES.REBELLIOUS;
  baby.sideEffects = ['EXTREME_REBEL'];
  s.resources.food = 300; s.resources.water = 300;
  // 0~4세 유아는 반항하지 않아야 함
  baby.age = 2;
  s = Engine.dispatch(s, { type: ACTION_TYPES.TICK }, rng);
  assert.strictEqual(s.logs.filter(l => l.type === 'CHILD_RESISTANCE').length, 0, 'toddler (age 2) must not rebel');
  // 사춘기(5세+)로 성장하면 반항 가능 + 중복 로그 없음
  s.villagers.find(v => v.id === baby.id).age = 6;
  let count1 = 0;
  for (let t = 0; t < 25 && count1 === 0; t++) {
    s = Engine.dispatch(s, { type: ACTION_TYPES.TICK }, rng);
    if (s.activeVote) s = Engine.dispatch(s, { type: ACTION_TYPES.RESOLVE_VOTE, payload: { optionId: s.activeVote.winningOptionId } }, rng);
    count1 = s.logs.filter(l => l.type === 'CHILD_RESISTANCE').length;
  }
  assert.strictEqual(count1, 1, 'adolescent (age 6) 2nd-gen rebel should trigger once');
  s = Engine.dispatch(s, { type: ACTION_TYPES.TICK }, rng);
  const count2 = s.logs.filter(l => l.type === 'CHILD_RESISTANCE').length;
  assert.strictEqual(count2, 1, '2nd-gen child resistance must not duplicate on next tick');

  // 호랑이 사냥 스펙 및 결과 검증
  assert(Spec.genetics.sideEffectTraits.some(t => t.id === 'TIGER_SCAR'), 'TIGER_SCAR must be defined in spec');
  assert(!Spec.agendas.some(a => a.id === 'agenda_epidemic_response'), 'agenda_epidemic_response must be removed');
  Engine.resolveTigerHuntOutcome(s, 'HIDE', rng);
  Engine.resolveTigerHuntOutcome(s, 'HUNT_TOGETHER', rng);

  // 엔딩 이후 체제 개혁 2회 전환 + voteHistory 검증
  s.endlessMode = true;
  s.activeVote = null;
  s.phase = GAME_PHASES.PLAYING;
  s.lastRegimeReformDay = -99;
  s = Engine.dispatch(s, { type: ACTION_TYPES.PROPOSE_REGIME_REFORM }, rng);
  assert.strictEqual(s.activeVote.agendaId, 'agenda_new_era_regime');
  s = Engine.dispatch(s, { type: ACTION_TYPES.RESOLVE_VOTE, payload: { optionId: 'declare_autocracy' } }, rng);
  assert.strictEqual(s.regime, REGIME_TYPES.AUTOCRACY);
  s.day += 15;
  s = Engine.dispatch(s, { type: ACTION_TYPES.PROPOSE_REGIME_REFORM }, rng);
  s = Engine.dispatch(s, { type: ACTION_TYPES.RESOLVE_VOTE, payload: { optionId: 'declare_republic' } }, rng);
  assert.strictEqual(s.regime, REGIME_TYPES.REPUBLIC);
  assert(s.villagers.some(v => Array.isArray(v.voteHistory) && v.voteHistory.length >= 2), 'voteHistory should record votes');
  checkInv(s, 'vNext1 checks');
  console.log('[PASS] 11. vNext 1 (no dup child rebel log, tiger hunt & TIGER_SCAR, 2x regime reform, voteHistory)');
}

// 12. vNext 4: 독립 레지스탕스 부족 창설/외교 + 부패/보존 기술 + 생태계/어업/관개
{
  const rng = Engine.createRng(6202);
  let s = Engine.createInitialState(REGIME_TYPES.DEMOCRACY, rng);
  s.resources.food = 300; s.resources.water = 300; s.resources.wood = 40;
  s.campfire = 70; s.earlyMilestones.fireLit = true; s.earlyMilestones.shelterBuilt = true;
  // 3명의 과격 성인 레지스탕스 배치 -> 독립 부족 선언 확인
  for (let i = 0; i < 3; i++) {
    s.villagers[i].faction = Types.FACTION_TYPES.RESISTANCE;
    s.villagers[i].rebellionStage = Types.REBELLION_STAGES.RESISTANCE;
    s.villagers[i].stress = 98;
    s.villagers[i].faith = 10;
  }
  s = Engine.dispatch(s, { type: ACTION_TYPES.TICK }, rng);
  assert.strictEqual(s.rebelTribe.founded, true, 'Rebel tribe should found with 3 adult rebels');
  assert(s.villagers.filter(v => v.tribe === Types.TRIBE_TYPES.REBEL_TRIBE).length >= 3, 'Members should move to REBEL_TRIBE');
  s = Engine.dispatch(s, { type: ACTION_TYPES.REBEL_DIPLOMACY, payload: { mode: 'TRADE' } }, rng);
  assert.strictEqual(s.rebelTribe.diplomacy, Types.DIPLOMACY_STATES.TRADE);

  // 보존 기술 해금 & 생태계 어업/관개 전환
  const t1 = Engine.unlockNextPreservationTech(s, '테스트');
  assert.strictEqual(t1, Types.PRESERVATION_TECHS.SMOKING);
  s.ecosystem.forage = 25;
  s.tech.PALACE.stage = 2;
  s = Engine.dispatch(s, { type: ACTION_TYPES.TICK }, rng);
  assert.strictEqual(s.ecosystem.marineFishingActive, true, 'Depleted forage should activate marine fishing');
  assert.strictEqual(s.ecosystem.irrigationActive, true, 'Palace stage 2 should activate irrigation');
  checkInv(s, 'vNext4 checks');
  console.log('[PASS] 12. vNext 4 (rebel tribe secession & diplomacy, preservation tech, marine fishing & irrigation)');
}

// 13. 표류자 50% 정상 / 50% 비정상 형질 + 무한 모드 구조 상한 검증
{
  const rng = Engine.createRng(8801);
  const abnormalIds = Spec.vNext4.castawaySystem.abnormalTraitIds;
  let abnormalCount = 0;
  const trials = 60;
  for (let i = 0; i < trials; i++) {
    const s = Engine.createInitialState(REGIME_TYPES.DEMOCRACY, Engine.createRng(9000 + i));
    const nc = Engine.spawnCastaway(s, rng);
    assert(nc, 'castaway should spawn when under max pop');
    if (nc.traits.some(t => abnormalIds.includes(t))) abnormalCount++;
    checkInv(s, 'castaway trial ' + i);
  }
  assert(abnormalCount >= Math.floor(trials * 0.25) && abnormalCount <= Math.ceil(trials * 0.75), 'Abnormal castaway ratio should be around 50%, got ' + abnormalCount + '/' + trials);

  // 비정상 형질 효과 검증 (선동가/사이비/외팔이/종말 예언자)
  const fxRng = Engine.createRng(8802);
  let fxState = Engine.createInitialState(REGIME_TYPES.DEMOCRACY, fxRng);
  const victim = fxState.villagers[0];
  victim.stress = 10; victim.faith = 80; victim.humanity = 70;
  fxState.villagers[1].traits = ['CULT_PROPHET'];
  fxState.villagers[2].traits = ['AGITATOR'];
  fxState.villagers[3].traits = ['DOOMSDAY_HERALD'];
  fxState.villagers[4].traits = ['ONE_ARMED'];
  for (let d = 0; d < 12; d++) Engine.handleAbnormalCastaways(fxState, fxRng);
  assert(fxState.villagers.some(v => v.faith < 76), 'CULT_PROPHET should lower faith');
  assert(fxState.logs.some(l => l.type === 'CULT' || l.type === 'AGITATION' || l.type === 'OMEN'), 'Abnormal castaways should emit event logs');
  const armed = Object.assign({}, fxState.villagers[4], { traits: ['HERCULEAN'] });
  assert(Engine.computeCombatPower(fxState.villagers[4]) < Engine.computeCombatPower(armed), 'ONE_ARMED should reduce combat power');

  // 무한 모드 저인구 구조 상한 확인
  assert.strictEqual(Spec.vNext4.castawaySystem.endlessRescueMaxCount, 2, 'endlessRescueMaxCount should cap infinite castaways');
  console.log('[PASS] 13. Castaway 50/50 abnormal traits (' + abnormalCount + '/' + trials + ') & endless rescue cap');
}

// 14. 표류자 평판 -> 해안 봉쇄(보수화) 투표 + 독재 반감/민주정 선호 검증
{
  const rng = Engine.createRng(9901);
  let s = Engine.createInitialState(REGIME_TYPES.AUTOCRACY, rng);
  s.resources.food = 300; s.resources.water = 300;
  const cw = Engine.spawnCastaway(s, rng);
  assert.strictEqual(cw.isCastaway, true, 'spawned villager should be marked isCastaway');
  assert.strictEqual(cw.regimeAffinity, REGIME_TYPES.DEMOCRACY, 'castaway should prefer DEMOCRACY');
  assert(cw.lastGrievance && cw.lastGrievance.includes('독재'), 'castaway should resent autocracy on arrival');
  const ldrRel = cw.relationships[s.leaderId];
  assert(typeof ldrRel === 'number' && ldrRel < 20, 'castaway should have worsened relation with dictator');

  // 평판 하락 -> 표류자 수용 정책 투표 -> 거절 시 CLOSED + 전 주민 보수화
  s.castawayReputation = 30;
  s.nextVoteDay = s.day + 1;
  s.activeVote = null;
  s.phase = GAME_PHASES.PLAYING;
  const avgIdeoBefore = s.villagers.filter(v => v.alive).reduce((a, b) => a + (b.ideology || 0), 0) / s.villagers.filter(v => v.alive).length;
  s = Engine.dispatch(s, { type: ACTION_TYPES.TICK }, rng);
  assert(s.activeVote && s.activeVote.agendaId === 'agenda_castaway_policy', 'low reputation should trigger agenda_castaway_policy');
  s = Engine.dispatch(s, { type: ACTION_TYPES.RESOLVE_VOTE, payload: { optionId: 'reject_castaways' } }, rng);
  assert.strictEqual(s.castawayPolicy, 'CLOSED', 'rejecting castaways should close the coast');
  const avgIdeoAfter = s.villagers.filter(v => v.alive).reduce((a, b) => a + (b.ideology || 0), 0) / s.villagers.filter(v => v.alive).length;
  assert(avgIdeoAfter > avgIdeoBefore, 'closing coast should shift colony more conservative');
  assert(s.lastNotice && s.lastNotice.message.includes('배도 없는데 어디로 가냐고요? 그건 저도 모르겠습니다.'), 'closed policy should emit black humor notice');

  // 독재정 표류자 충돌 -> 추방 표결 자동 상정 -> 블랙 유머 포고
  const cwNow = s.villagers.find(v => v.id === cw.id);
  cwNow.castawayClashCount = 1;
  s.activeVote = null;
  s.phase = GAME_PHASES.PLAYING;
  s.nextVoteDay = s.day + 1;
  s.agendaCooldowns = {};
  s = Engine.dispatch(s, { type: ACTION_TYPES.TICK }, rng);
  assert(s.activeVote && s.activeVote.agendaId === 'agenda_exile_agitator', 'autocracy should propose exile vote for clashing castaway');
  assert.strictEqual(s.activeVote.targetVillagerId, cw.id, 'exile vote should target the clashing castaway');
  s = Engine.dispatch(s, { type: ACTION_TYPES.RESOLVE_VOTE, payload: { optionId: 'exile_top_rebel' } }, rng);
  assert(s.lastNotice && s.lastNotice.message.includes('배도 없는데 어디로 가냐고요? 그건 저도 모르겠습니다.'), 'castaway exile should emit black humor notice');

  checkInv(s, 'castaway policy & anti-autocracy');
  console.log('[PASS] 14. Castaway reputation, closed-coast conservative shift (+' + (avgIdeoAfter - avgIdeoBefore).toFixed(1) + '), dictator exile & black humor notice');
}

// 15. v2.1 실플레이 로그 6대 패치 검증
{
  const rng = Engine.createRng(21021);
  // (a) 한국어 조사 보정
  assert.strictEqual(Engine.josa('지아', '과/와'), '지아와');
  assert.strictEqual(Engine.josa('유준', '과/와'), '유준과');
  assert.strictEqual(Engine.josa('지우', '이/가'), '지우가');
  assert.strictEqual(Engine.josa('수인성 역병', '을/를'), '수인성 역병을');

  // (b) 독립 부족 HIDEOUT 격리 · TRUCE 유예 · 자체 식량/식수 소비 · ARMED 중복 로그 0건
  let s = Engine.createInitialState(REGIME_TYPES.AUTOCRACY, rng);
  s.resources.food = 100; s.resources.water = 100; s.resources.wood = 120;
  for (let i = 0; i < 3; i++) {
    s.villagers[i].faction = Types.FACTION_TYPES.RESISTANCE;
    s.villagers[i].rebellionStage = Types.REBELLION_STAGES.RESISTANCE;
    s.villagers[i].stress = 98;
    s.villagers[i].faith = 10;
  }
  s = Engine.dispatch(s, { type: ACTION_TYPES.TICK }, rng);
  assert.strictEqual(s.rebelTribe.founded, true);
  assert.strictEqual(s.rebelTribe.diplomacy, Types.DIPLOMACY_STATES.TRUCE, 'non-tyrant secession should start with TRUCE grace');
  const rebelLogBefore = s.logs.filter(l => l.type === 'REBEL').length;
  s.villagers[0].rebellionStage = Types.REBELLION_STAGES.ARMED;
  s.villagers[0].stress = 99;
  const rtWaterBefore = s.rebelTribe.resources.water;
  assert(typeof rtWaterBefore === 'number' && rtWaterBefore > 0, 'rebelTribe should hold its own water pool');
  s = Engine.dispatch(s, { type: ACTION_TYPES.TICK }, rng);
  assert.strictEqual(s.logs.filter(l => l.type === 'REBEL').length, rebelLogBefore, 'ARMED rebel must not emit duplicate REBEL join log');
  assert(s.villagers.filter(v => v.tribe === Types.TRIBE_TYPES.REBEL_TRIBE).every(v => v.zone === ZONES.HIDEOUT), 'rebel tribe must remain in HIDEOUT during peace');

  // (c) 공동체 성향 vs 개인 성향 & 목재 과잉 시 자발적 역할 전환
  const civicV = s.villagers.find(v => v.tribe === Types.TRIBE_TYPES.COLONY && v.alive);
  civicV.disposition = Types.DISPOSITION_TYPES.CONFORMIST;
  civicV.faith = 85; civicV.stress = 10; civicV.role = Types.ROLE_TYPES.WOODCUTTER;
  assert(Engine.computeCivicScore(civicV) >= 55, 'conformist devout villager should be civic-minded');
  s.day = 4;
  s.resources.wood = 200;
  s.resources.water = 10;
  s = Engine.dispatch(s, { type: ACTION_TYPES.TICK }, rng);
  assert.strictEqual(s.villagers.find(v => v.id === civicV.id).role, Types.ROLE_TYPES.WATER_BEARER, 'civic woodcutter should switch to water bearer when water scarce and wood abundant');

  // (d) 통치 카리스마 계산
  const ldr = s.villagers.find(v => v.id === s.leaderId && v.alive)
    || s.villagers.find(v => v.alive && v.tribe === Types.TRIBE_TYPES.COLONY);
  s.leaderId = ldr.id;
  ldr.stats.charisma = 20;
  assert(Engine.getRegimeCharisma(s) >= 18, 'getRegimeCharisma should reflect high dictator charisma');
  checkInv(s, 'v2.1 checks');
  console.log('[PASS] 15. v2.1 (josa, rebel HIDEOUT/water/TRUCE/no-dup ARMED, civic rebalance, regime charisma)');
}

// 16. v2.2: 1페이즈 석재 0 시작 + 목재/덩굴 1단계 완공 + craftPower 충전/소모 + 2페이즈 고지대 가이드
{
  const rng = Engine.createRng(22022);
  let s = Engine.createInitialState(REGIME_TYPES.DEMOCRACY, rng);
  assert.strictEqual(s.resources.stone, 0, 'Phase 1 should start with 0 stone');
  assert.strictEqual(s.craftPower, 10, 'Initial craftPower should be 10');
  s.resources.wood = 40; s.resources.fiber = 20; s.resources.food = 200; s.resources.water = 200;
  s.villagers[0].role = ROLE_TYPES.BUILDER;
  s.tech.RAFT.workProgress = 45;
  s = Engine.dispatch(s, { type: ACTION_TYPES.TICK }, rng);
  assert(s.tech.RAFT.stage >= 1, 'RAFT stage 1 should complete with wood & fiber only (no stone)');

  // 제작력 충전 & 소모 확인
  const cpBefore = s.craftPower;
  for (let i = 0; i < 4; i++) s.villagers[i].role = ROLE_TYPES.CRAFTER;
  s.resources.fiber = 50; s.resources.wood = 50; s.resources.hide = 30; s.resources.herb = 30;
  for (let d = 0; d < 5; d++) {
    s = Engine.dispatch(s, { type: ACTION_TYPES.TICK }, rng);
    if (s.activeVote) s = Engine.dispatch(s, { type: ACTION_TYPES.RESOLVE_VOTE, payload: { optionId: s.activeVote.winningOptionId } }, rng);
  }
  assert(s.craftPower >= cpBefore || s.discoveredRecipes.length > 0, 'CRAFTERs should build or spend craftPower');

  // 2페이즈 고지대 해금 가이드 로그 확인
  s.day = 17;
  s = Engine.dispatch(s, { type: ACTION_TYPES.TICK }, rng);
  assert(s.unlockedZones.includes(ZONES.HIGHLAND), 'HIGHLAND should unlock in Phase 2');
  assert(s.logs.some(l => l.type === 'GUIDE' && l.message.includes('고지대 채석장 해금')), 'Phase 2 guide log should mention highland quarry unlock');

  // 개인 생각·발언 thoughtLog 기록 및 상한(20건) 검증
  const tv = s.villagers[0];
  for (let k = 0; k < 25; k++) Engine.recordThought(s, tv, 'THOUGHT', '생각 ' + k, 'NEUTRAL');
  assert(Array.isArray(tv.thoughtLog) && tv.thoughtLog.length === 20, 'thoughtLog should cap at 20 entries');
  assert.strictEqual(tv.thoughtLog[19].text, '생각 24', 'thoughtLog should keep latest entries');
  checkInv(s, 'v2.2 checks');
  console.log('[PASS] 16. v2.2 (phase 1 wood/fiber stage 1, craftPower gauge, phase 2 highland stone guide)');
}

// 17. v2.3: 왕궁 1단계 명칭/비용 동기화 + 공화정 반발 문구 + 항체 재감염 차단 + 탈수 REST 데드락 해소
{
  // (a) PALACE Stage 1 명칭 및 석재 불필요 확인
  const palaceS1 = Spec.techTrees.PALACE.stages[0];
  assert(!palaceS1.name.includes('돌도끼'), 'PALACE Stage 1 name must not reference 돌도끼');
  assert(!palaceS1.cost.stone, 'PALACE Stage 1 cost must not require stone');

  // (b) 공화정 체제 고스트레스 반발 사유 분리
  const rngB = Engine.createRng(23001);
  let sB = Engine.createInitialState(REGIME_TYPES.REPUBLIC, rngB);
  const nonLeader = sB.villagers.find(v => v.id !== sB.leaderId);
  nonLeader.stress = 60;
  nonLeader.lastGrievance = null;
  sB.resources.food = 200; sB.resources.water = 200; sB.campfire = 80;
  sB = Engine.dispatch(sB, { type: ACTION_TYPES.TICK }, rngB);
  const nonLeaderAfter = sB.villagers.find(v => v.id === nonLeader.id);
  assert.strictEqual(nonLeaderAfter.lastGrievance, '의회 불신·체제 불만', 'REPUBLIC high stress should use 의회 불신·체제 불만');
  assert.notStrictEqual(nonLeaderAfter.lastGrievance, '독재 체제 반발', 'REPUBLIC must not report 독재 체제 반발');

  // (c) 완치 항체 보유자 동일 질병 당일 재감염 차단
  const rngC = Engine.createRng(23002);
  let sC = Engine.createInitialState(REGIME_TYPES.DEMOCRACY, rngC);
  const immuneV = sC.villagers[0];
  immuneV.stress = 100;
  immuneV.health = 20;
  immuneV.antibodies = {};
  immuneV.antibodies[Types.DISEASE_TYPES.WATERBORNE_PLAGUE] = sC.day;
  assert.strictEqual(
    Engine.computeDiseaseInfectionChance(sC, immuneV, Types.DISEASE_TYPES.WATERBORNE_PLAGUE, 3.0),
    0,
    'Active antibody must completely block same-disease reinfection'
  );

  // (d) 탈수 위기 시 체력 낮은 WATER_BEARER가 REST 데드락에 빠지지 않고 물 확보
  const rngD = Engine.createRng(23003);
  let sD = Engine.createInitialState(REGIME_TYPES.DEMOCRACY, rngD);
  sD.resources.water = 0;
  sD.resources.food = 200;
  sD.campfire = 80;
  sD.villagers.forEach(v => {
    v.role = ROLE_TYPES.WATER_BEARER;
    v.workDirective = Types.WORK_DIRECTIVES.AUTO;
    v.health = 30;
    v.fatigue = 20;
    v.stress = 90;
    v.thirst = 60;
  });
  sD = Engine.dispatch(sD, { type: ACTION_TYPES.TICK }, rngD);
  assert(sD.resources.water > 0 || sD.villagers.some(v => v.thirst < 60), 'Dehydration crisis must not deadlock all WATER_BEARERs into REST');

  checkInv(sD, 'v2.3 checks');
  console.log('[PASS] 17. v2.3 (palace s1 text, republic grievance, antibody immunity block, dehydration deadlock fix)');
}

// 18. v2.4: 2단계 반항(온건 부족 유지 / 단독 교전 금지 / 과격화 독립 합류) + 독립 부족 자율 노동 + 귀순 요청(독재 결정 / 민주 투표)
{
  const rng = Engine.createRng(24001);
  let s = Engine.createInitialState(REGIME_TYPES.DEMOCRACY, rng);
  s.civStage = Types.CIVILIZATION_STAGES.FACTION_ERA;
  s.resources.food = 250; s.resources.water = 250; s.resources.wood = 40; s.campfire = 80;
  s.earlyMilestones.fireLit = true; s.earlyMilestones.shelterBuilt = true;
  // (a) 온건 반항(stress 85, faith 16, 1명)은 COLONY 유지 + 비과격화 + 단독 전면전 금지
  const mild = s.villagers[0];
  mild.role = ROLE_TYPES.WOODCUTTER;
  mild.workDirective = Types.WORK_DIRECTIVES.WORK;
  mild.stress = 85; mild.faith = 16;
  s = Engine.dispatch(s, { type: ACTION_TYPES.TICK }, rng);
  const mildAfter = s.villagers.find(v => v.id === mild.id);
  assert.strictEqual(mildAfter.faction, Types.FACTION_TYPES.RESISTANCE, 'Mild rebel should enter Tier-1 RESISTANCE');
  assert.strictEqual(mildAfter.tribe, Types.TRIBE_TYPES.COLONY, 'Mild Tier-1 rebel must stay in COLONY');
  assert.strictEqual(Engine.isRadicalizedRebel(s, mildAfter), false, 'Mild Tier-1 rebel should not yet be radicalized');
  assert.strictEqual(s.civilWar.active, false, 'Single rebel must not trigger solo CIVIL_WAR');

  // (b) 과격화 3명이 독립 부족 창설 -> 자율 노동 수행 -> 4번째 과격화 반란군 자동 합류
  const rngB = Engine.createRng(24002);
  let sB = Engine.createInitialState(REGIME_TYPES.AUTOCRACY, rngB);
  sB.resources.food = 250; sB.resources.water = 250; sB.resources.wood = 80; sB.campfire = 80;
  sB.earlyMilestones.fireLit = true; sB.earlyMilestones.shelterBuilt = true;
  for (let i = 0; i < 3; i++) {
    sB.villagers[i].faction = Types.FACTION_TYPES.RESISTANCE;
    sB.villagers[i].rebellionStage = Types.REBELLION_STAGES.RESISTANCE;
    sB.villagers[i].stress = 98;
    sB.villagers[i].faith = 10;
  }
  sB = Engine.dispatch(sB, { type: ACTION_TYPES.TICK }, rngB);
  assert.strictEqual(sB.rebelTribe.founded, true, '3 radical rebels should found REBEL_TRIBE');
  const rebelActs = sB.villagers.filter(v => v.tribe === Types.TRIBE_TYPES.REBEL_TRIBE).map(v => v.activity);
  const validActs = ['FORAGE_FOOD', 'FETCH_WATER', 'CHOP_WOOD', 'CRAFT_ITEM', 'BUILD_TECH', 'REST'];
  assert(rebelActs.every(a => validActs.includes(a)), 'REBEL_TRIBE members must perform real activities, got ' + JSON.stringify(rebelActs));
  // 4번째 과격화 반란군 -> 이미 창설된 독립 부족 자동 합류
  const joiner = sB.villagers[3];
  joiner.faction = Types.FACTION_TYPES.RESISTANCE;
  joiner.rebellionStage = Types.REBELLION_STAGES.RESISTANCE;
  joiner.stress = 98;
  joiner.faith = 10;
  sB = Engine.dispatch(sB, { type: ACTION_TYPES.TICK }, rngB);
  assert.strictEqual(sB.villagers.find(v => v.id === joiner.id).tribe, Types.TRIBE_TYPES.REBEL_TRIBE, '4th radical rebel should auto-join REBEL_TRIBE');

  // (c) 독재정 귀순 요청 -> PAUSED_DEFECTOR -> 족장 수용으로 COLONY 복귀
  const defMem = sB.villagers.find(v => v.tribe === Types.TRIBE_TYPES.REBEL_TRIBE);
  defMem.rebelJoinedDay = 0;
  defMem.rebelDiscontent = 95;
  defMem.defectorCooldownUntil = 0;
  sB.day = 15;
  sB.lastDefectorRequestDay = -99;
  sB.activeVote = null;
  sB.phase = GAME_PHASES.PLAYING;
  sB.civilWar.active = false;
  sB.rebelTribe.diplomacy = Types.DIPLOMACY_STATES.TRADE;
  sB.nextVoteDay = sB.day + 50;
  for (let t = 0; t < 25 && !sB.pendingDefectorReturn; t++) {
    sB = Engine.dispatch(sB, { type: ACTION_TYPES.TICK }, rngB);
    if (sB.activeVote) sB = Engine.dispatch(sB, { type: ACTION_TYPES.RESOLVE_VOTE, payload: { optionId: sB.activeVote.winningOptionId } }, rngB);
    if (sB.phase === GAME_PHASES.PAUSED_BIRTH) sB = Engine.dispatch(sB, { type: ACTION_TYPES.RESOLVE_BIRTH, payload: { name: '검증', selectedTraitIds: [] } }, rngB);
  }
  assert.strictEqual(sB.phase, GAME_PHASES.PAUSED_DEFECTOR, 'AUTOCRACY defector request must open PAUSED_DEFECTOR');
  const dId = sB.pendingDefectorReturn.villagerId;
  sB = Engine.dispatch(sB, { type: ACTION_TYPES.RESOLVE_DEFECTOR_RETURN, payload: { accept: true } }, rngB);
  assert.strictEqual(sB.villagers.find(v => v.id === dId).tribe, Types.TRIBE_TYPES.COLONY, 'Accepting defector must return them to COLONY');

  // (d) 민주정 귀순 요청 -> PAUSED_VOTE (agenda_defector_return) -> 투표 거부 시 REBEL_TRIBE 유지
  sB.regime = REGIME_TYPES.DEMOCRACY;
  const defMem2 = sB.villagers.find(v => v.alive && v.tribe === Types.TRIBE_TYPES.REBEL_TRIBE);
  defMem2.rebelJoinedDay = 0;
  defMem2.rebelDiscontent = 95;
  defMem2.defectorCooldownUntil = 0;
  sB.lastDefectorRequestDay = -99;
  sB.activeVote = null;
  sB.pendingDefectorReturn = null;
  sB.phase = GAME_PHASES.PLAYING;
  sB.civilWar.active = false;
  sB.rebelTribe.diplomacy = Types.DIPLOMACY_STATES.TRADE;
  sB.nextVoteDay = sB.day + 50;
  for (let t = 0; t < 25 && (!sB.activeVote || sB.activeVote.agendaId !== 'agenda_defector_return'); t++) {
    sB = Engine.dispatch(sB, { type: ACTION_TYPES.TICK }, rngB);
    if (sB.activeVote && sB.activeVote.agendaId !== 'agenda_defector_return') {
      sB = Engine.dispatch(sB, { type: ACTION_TYPES.RESOLVE_VOTE, payload: { optionId: sB.activeVote.winningOptionId } }, rngB);
    }
    if (sB.phase === GAME_PHASES.PAUSED_BIRTH) sB = Engine.dispatch(sB, { type: ACTION_TYPES.RESOLVE_BIRTH, payload: { name: '검증', selectedTraitIds: [] } }, rngB);
  }
  assert(sB.activeVote && sB.activeVote.agendaId === 'agenda_defector_return', 'DEMOCRACY defector request must open agenda_defector_return vote');
  const dId2 = sB.pendingDefectorReturn.villagerId;
  sB = Engine.dispatch(sB, { type: ACTION_TYPES.RESOLVE_VOTE, payload: { optionId: 'reject_defector' } }, rngB);
  assert.strictEqual(sB.villagers.find(v => v.id === dId2).tribe, Types.TRIBE_TYPES.REBEL_TRIBE, 'Rejecting defector must keep them in REBEL_TRIBE');

  checkInv(sB, 'v2.4 checks');
  console.log('[PASS] 18. v2.4 (2-tier resistance, no solo war, active rebel work, auto-join, autocracy/democracy defector return)');
}

// 19. 레지스탕스 혁명 엔딩: 아동이 남아 있어도 성인 전원이 레지스탕스/독립 부족이면 즉시 종료
{
  const rng = Engine.createRng(24019);
  let s = Engine.createInitialState(REGIME_TYPES.DEMOCRACY, rng);
  s.resources.food = 250; s.resources.water = 250; s.resources.wood = 80; s.campfire = 80;
  s.villagers.forEach((v, idx) => {
    if (idx === 0) {
      v.lifeStage = Types.LIFE_STAGES.CHILD;
      v.age = 3;
      v.faction = Types.FACTION_TYPES.NEUTRAL;
      v.tribe = Types.TRIBE_TYPES.COLONY;
    } else {
      v.faction = Types.FACTION_TYPES.RESISTANCE;
      v.rebellionStage = Types.REBELLION_STAGES.RESISTANCE;
      v.tribe = idx <= 4 ? Types.TRIBE_TYPES.REBEL_TRIBE : Types.TRIBE_TYPES.COLONY;
      v.stress = 85;
      v.faith = 20;
    }
  });
  s = Engine.dispatch(s, { type: ACTION_TYPES.TICK }, rng);
  assert.strictEqual(s.phase, GAME_PHASES.ENDED, 'All-rebel adults should immediately end the game');
  assert.strictEqual(s.ending, ENDING_TYPES.ENDING_REBEL_REVOLUTION, 'Expected ENDING_REBEL_REVOLUTION');
  assert(!Spec.endlessMode.allowContinueFrom.includes(ENDING_TYPES.ENDING_REBEL_REVOLUTION), 'Revolution ending should not be in endlessMode.allowContinueFrom');
  console.log('[PASS] 19. Resistance revolution ending (all adults rebel -> ENDING_REBEL_REVOLUTION)');
}

// 20. 유전 형질 출처별 확률 판정 검증 (BOTH/RECOVERED_PARENT 100%, PARENT 80%, MUTATION 60%)
{
  assert.strictEqual(Engine.getTraitInheritanceChance('BOTH'), 1.0);
  assert.strictEqual(Engine.getTraitInheritanceChance('RECOVERED_PARENT'), 1.0);
  assert.strictEqual(Engine.getTraitInheritanceChance('PARENT_A'), 0.8);
  assert.strictEqual(Engine.getTraitInheritanceChance('PARENT_B'), 0.8);
  assert.strictEqual(Engine.getTraitInheritanceChance('MUTATION'), 0.6);

  let bothHit = 0;
  let mutHit = 0;
  const trials = 40;
  for (let i = 0; i < trials; i++) {
    const rng = Engine.createRng(25000 + i);
    const s = Engine.createInitialState(REGIME_TYPES.DEMOCRACY, rng);
    s.pendingBirth = {
      parentAId: s.villagers[0].id,
      parentBId: s.villagers[1].id,
      sex: 'F',
      suggestedName: '유전아',
      candidateTraitIds: ['HERCULEAN', 'SWIFT_FOOT'],
      candidateTraitSources: { HERCULEAN: 'BOTH', SWIFT_FOOT: 'MUTATION' },
      dayCreated: 1
    };
    s.phase = GAME_PHASES.PAUSED_BIRTH;
    const bs = Engine.dispatch(s, {
      type: ACTION_TYPES.RESOLVE_BIRTH,
      payload: { name: '유전아', selectedTraitIds: ['HERCULEAN', 'SWIFT_FOOT'] }
    }, rng);
    const baby = bs.villagers[bs.villagers.length - 1];
    if (baby.traits.includes('HERCULEAN')) bothHit += 1;
    if (baby.traits.includes('SWIFT_FOOT')) mutHit += 1;
  }
  assert.strictEqual(bothHit, trials, 'BOTH trait should inherit 100% of the time');
  assert(mutHit > 0 && mutHit < trials, 'MUTATION trait should inherit probabilistically, got ' + mutHit + '/' + trials);
  console.log('[PASS] 20. Genetics inheritance probability (BOTH=' + bothHit + '/' + trials + ', MUTATION=' + mutHit + '/' + trials + ')');
}

// 21. 형질 레어도 & 별 등급 메타데이터 완결성 검증
{
  const tiers = Spec.traits.rarityTiers;
  assert(tiers && tiers.RARE && tiers.EPIC && tiers.LEGENDARY && tiers.MYTHIC && tiers.FLAW && tiers.CURSE, 'All 6 rarity tiers must exist');
  for (const t of Spec.traits.baseTraits) {
    assert(t.rarity && tiers[t.rarity], 'baseTrait ' + t.id + ' must have a valid rarity, got ' + t.rarity);
  }
  for (const t of Spec.genetics.sideEffectTraits) {
    assert(t.rarity && tiers[t.rarity], 'sideEffect ' + t.id + ' must have a valid rarity, got ' + t.rarity);
  }
  const byId = Object.fromEntries(Spec.traits.baseTraits.map(t => [t.id, t]));
  assert.strictEqual(byId.IMMUNE.rarity, 'MYTHIC');
  assert.strictEqual(tiers.MYTHIC.stars, '★★★★');
  assert.strictEqual(byId.IRON_MIND.rarity, 'LEGENDARY');
  assert.strictEqual(byId.ZEALOT.rarity, 'LEGENDARY');
  assert.strictEqual(byId.HERCULEAN.rarity, 'EPIC');
  assert.strictEqual(byId.SWIFT_FOOT.rarity, 'RARE');
  console.log('[PASS] 21. Trait rarity tiers & stars verified (RARE/EPIC/LEGENDARY/MYTHIC/FLAW/CURSE)');
}

// 22. v2.6.1: 동굴 격리 REBEL_TRIBE는 COLONY 집단 광기·전염·선동을 유발하지 않음
{
  const rng = Engine.createRng(26001);
  let s = Engine.createInitialState(REGIME_TYPES.DEMOCRACY, rng);
  s.resources.food = 250; s.resources.water = 250; s.resources.wood = 80; s.campfire = 80;
  s.collectiveMadness = 40;
  s.rebelTribe.founded = true;
  s.rebelTribe.dayFounded = 1;
  s.rebelTribe.diplomacy = Types.DIPLOMACY_STATES.TRADE;
  for (let i = 0; i < 3; i++) {
    s.villagers[i].tribe = Types.TRIBE_TYPES.REBEL_TRIBE;
    s.villagers[i].faction = Types.FACTION_TYPES.RESISTANCE;
    s.villagers[i].rebellionStage = Types.REBELLION_STAGES.AGITATION;
    s.villagers[i].zone = ZONES.HIDEOUT;
  }
  const rebelNames = new Set(s.villagers.slice(0, 3).map(v => v.name));
  const madBefore = s.collectiveMadness;
  for (let t = 0; t < 10; t++) {
    s = Engine.dispatch(s, { type: ACTION_TYPES.TICK }, rng);
    if (s.activeVote) s = Engine.dispatch(s, { type: ACTION_TYPES.RESOLVE_VOTE, payload: { optionId: s.activeVote.winningOptionId } }, rng);
    if (s.phase === GAME_PHASES.PAUSED_BIRTH) s = Engine.dispatch(s, { type: ACTION_TYPES.RESOLVE_BIRTH, payload: { name: '검증', selectedTraitIds: [] } }, rng);
    if (s.phase === GAME_PHASES.PAUSED_DEFECTOR) s = Engine.dispatch(s, { type: ACTION_TYPES.RESOLVE_DEFECTOR_RETURN, payload: { accept: false } }, rng);
  }
  assert(s.collectiveMadness < madBefore, 'collectiveMadness must decay when all rebels are isolated in REBEL_TRIBE');
  const crossContagion = s.logs.filter(l => l.type === 'CONTAGION' && [...rebelNames].some(n => l.message.includes(n + '의 영향')));
  assert.strictEqual(crossContagion.length, 0, 'Isolated REBEL_TRIBE must not spread CONTAGION to COLONY');
  console.log('[PASS] 22. Isolated REBEL_TRIBE does not drive COLONY madness or contagion');
}

// 23. v2.8: AI 스토리텔러 Pity Timer 확정 사건 + 테크 의제 시대 게이트 + 독재 일방적 강행 반발
{
  // (a) Pity Timer: 11일 이상 무풍지대 방지
  const rngA = Engine.createRng(28001);
  let sA = Engine.createInitialState(REGIME_TYPES.DEMOCRACY, rngA);
  sA.day = 6;
  sA.lastIncidentDay = 0;
  sA.resources.food = 250; sA.resources.water = 250; sA.resources.wood = 80; sA.campfire = 80;
  let sawInc = false;
  for (let t = 0; t < 6; t++) {
    sA = Engine.dispatch(sA, { type: ACTION_TYPES.TICK }, rngA);
    if (sA.lastIncidentDay > 0) { sawInc = true; break; }
    if (sA.activeVote) sA = Engine.dispatch(sA, { type: ACTION_TYPES.RESOLVE_VOTE, payload: { optionId: sA.activeVote.winningOptionId } }, rngA);
    if (sA.phase === GAME_PHASES.PAUSED_BIRTH) sA = Engine.dispatch(sA, { type: ACTION_TYPES.RESOLVE_BIRTH, payload: { name: '검증', selectedTraitIds: [] } }, rngA);
  }
  assert.strictEqual(sawInc, true, 'Pity timer must guarantee an incident by maxCalmDays (11)');

  // (b) 시대 게이트: SETTLEMENT_FORK에서 FACTION_ERA 필수 의제(agenda_palace_tax) 조기 상정 차단
  const rngB = Engine.createRng(28002);
  let sB = Engine.createInitialState(REGIME_TYPES.DEMOCRACY, rngB);
  sB.priorityBranch = TECH_BRANCHES.PALACE;
  sB.tech.PALACE.stage = 2;
  sB.civStage = Types.CIVILIZATION_STAGES.SETTLEMENT_FORK;
  sB.passedAgendaOptions = { agenda_branch_priority: 'prioritize_palace' };
  sB.nextVoteDay = 1;
  sB.day = 1;
  sB.resources.food = 250; sB.resources.water = 250; sB.resources.wood = 80; sB.campfire = 80;
  sB.earlyMilestones.fireLit = true; sB.earlyMilestones.shelterBuilt = true;
  sB = Engine.dispatch(sB, { type: ACTION_TYPES.TICK }, rngB);
  assert(!sB.activeVote || sB.activeVote.agendaId !== 'agenda_palace_tax', 'agenda_palace_tax must not open before FACTION_ERA');

  // (c) 독재정 가중 표결로 과반 인원 반대 묵살 시 '독재자의 일방적 강행' 기록
  const rngC = Engine.createRng(28003);
  let sC = Engine.createInitialState(REGIME_TYPES.AUTOCRACY, rngC);
  const leaderId = sC.leaderId;
  const losers = sC.villagers.filter(v => v.id !== leaderId).map(v => v.id);
  sC.activeVote = {
    agendaId: 'agenda_palace_tax',
    title: '왕궁 건축 공물제',
    description: '테스트',
    winningOptionId: 'enact_tax',
    tallies: [
      { optionId: 'enact_tax', weight: 10, voterIds: [leaderId], voters: [] },
      { optionId: 'cancel_tax', weight: losers.length, voterIds: losers, voters: [] }
    ]
  };
  sC.phase = GAME_PHASES.PAUSED_VOTE;
  sC = Engine.dispatch(sC, { type: ACTION_TYPES.RESOLVE_VOTE, payload: { optionId: 'enact_tax' } }, rngC);
  const overruled = sC.villagers.find(v => v.id === losers[0]);
  assert.strictEqual(overruled.lastGrievance, '독재자의 일방적 강행', 'Overruled majority must receive 독재자의 일방적 강행 grievance');
  console.log('[PASS] 23. v2.8 (pity timer incident guarantee, tech agenda era gate, unilateral overrule backlash)');
}

// 24. v2.9: 능동형 멧돼지 습격 메타데이터 & 미격퇴 시 2일차 캠프 추격/격퇴
{
  const rng = Engine.createRng(29001);
  let s = Engine.createInitialState(REGIME_TYPES.DEMOCRACY, rng);
  s.resources.food = 250; s.resources.water = 250; s.resources.wood = 80; s.campfire = 80;
  s.weapons = 0; s.resources.weapons = 0;
  s.day = 10;
  s.lastIncidentDay = 0;
  // 모든 주민을 비전투·약체로 만들어 1일차 미격퇴 유도
  for (const v of s.villagers) {
    v.role = ROLE_TYPES.FORAGER;
    v.stats.strength = 4;
    v.traits = [];
    v.disposition = Types.DISPOSITION_TYPES.CONFORMIST;
    v.zone = ZONES.FOREST;
  }
  s = Engine.dispatch(s, { type: ACTION_TYPES.TICK }, rng);
  // 강제 시나리오로 미격퇴 멧돼지 습격 상태 검증 (결정론적 2일차 resolveOngoingBeastProwl 확인)
  s.nextVoteDay = 99;
  s.activeVote = null;
  s.phase = GAME_PHASES.PLAYING;
  s.activeIncident = {
    id: 'inc_wild_boar_raid',
    title: '광폭한 멧돼지 습격',
    category: 'WILDLIFE',
    severity: 'MEDIUM',
    zone: s.mainCampZone,
    dayStarted: s.day,
    daysLeft: 2,
    summary: '광폭한 멧돼지 습격 피해 발생!',
    isBeastRaid: true,
    combatCheck: 42,
    failDamage: 22,
    targetIds: [s.villagers[0].id],
    defenderIds: [],
    repelled: false
  };
  s.lastIncidentDay = s.day;
  const hpSumBefore = s.villagers.reduce((acc, v) => acc + v.health, 0);
  const sChase = Engine.dispatch(s, { type: ACTION_TYPES.TICK }, Engine.createRng(29002));
  assert(sChase.activeIncident && sChase.activeIncident.isBeastRaid === true, 'Unrepelled boar must persist on day 2');
  assert.strictEqual(sChase.activeIncident.wildlifeOutcome, 'ESCAPED', 'Next-day pursuit must resolve and mark boar escaped');
  assert(sChase.logs.some(l => l.message.includes('캠프에서')), 'Day-2 camp pursuit log must be recorded');
  assert(sChase.activeIncident.targetIds.length > 0, 'Pursuit must retain the specific target id');
  assert(sChase.incidentCooldowns.inc_wild_boar_raid >= sChase.day + 14, 'Boar cooldown must begin at resolution');

  // 이제 보안관+무기를 배치하면 2일차 추격 멧돼지를 격퇴하고 다음 틱에 정리됨
  s.resources.weapons = 5;
  s.villagers[0].role = ROLE_TYPES.PEACEKEEPER;
  s.villagers[0].stats.strength = 18;
  s.villagers[0].lifeStage = Types.LIFE_STAGES.ADULT;
  s.villagers[0].faction = Types.FACTION_TYPES.LOYALIST;
  s.villagers[0].tribe = Types.TRIBE_TYPES.COLONY;
  const cache = s.storages.find(st => st.id === "coast_stockpile");
  cache.built = true;
  cache.hp = cache.maxHp;
  const sRepel = Engine.dispatch(s, { type: ACTION_TYPES.TICK }, Engine.createRng(29003));
  assert.strictEqual(sRepel.activeIncident.wildlifeOutcome, 'KILLED', 'Armed sheriff must kill the boar during camp pursuit');
  assert.deepStrictEqual(sRepel.activeIncident.defenderIds, [s.villagers[0].id], 'Camp pursuit must report the sheriff participant');
  assert.strictEqual(sRepel.resources.hide, s.resources.hide + 5, 'Boar hide loot must be granted once on the kill');
  const sCleared = Engine.dispatch(sRepel, { type: ACTION_TYPES.TICK }, Engine.createRng(29004));
  assert(!sCleared.activeIncident || sCleared.activeIncident.dayStarted !== s.activeIncident.dayStarted, 'Repelled boar incident must clear on next tick');
  console.log('[PASS] 24. v2.9 (active wild boar raid metadata, day-2 camp pursuit, peacekeeper repel)');
}

// 25. Storage recipes consume materials and assigned crafter work.
{
  const rng = Engine.createRng(30001);
  let s = Engine.createInitialState(REGIME_TYPES.DEMOCRACY, rng);
  assert(s.storages.every(st => !st.built && st.hp === 0), 'No finished storage on arrival');
  assert.strictEqual(Engine.getStorageCapacity(s, 'food'), Spec.storageSystem.looseCapacity.food);
  assert.strictEqual(Engine.addResource(s, 'food', 99), 0, 'Loose supplies have a cap');
  assert.strictEqual(Engine.getCraftedVaultCapacity(s), 0);
  s.unlockedZones.push(ZONES.PLAZA, ZONES.HIGHLAND);
  s.tech.RAFT.stage = 2;
  s.nextVoteDay = 99;
  s.campfire = 85;
  s.earlyMilestones.fireLit = true;
  s.earlyMilestones.shelterBuilt = true;
  s.villagers.forEach(v => {
    v.role = ROLE_TYPES.BUILDER;
    v.workDirective = Types.WORK_DIRECTIVES.REST;
  });
  const noCrafter = Engine.dispatch(s, { type: ACTION_TYPES.TICK }, Engine.createRng(30002));
  assert(noCrafter.storages.every(st => !st.built && st.buildProgress === 0), 'Unlocked facilities must wait for a crafter');
  const firstCrafter = s.villagers[0];
  firstCrafter.role = ROLE_TYPES.CRAFTER;
  firstCrafter.stats.dexterity = 1;
  firstCrafter.workDirective = Types.WORK_DIRECTIVES.WORK;
  const empty = JSON.parse(JSON.stringify(s));
  empty.resources.wood = 0;
  const noMaterials = Engine.dispatch(empty, { type: ACTION_TYPES.TICK }, Engine.createRng(30003));
  assert(noMaterials.storages.every(st => !st.built && st.buildProgress === 0), 'A crafter cannot start without materials');
  const rack = Spec.storageSystem.facilities.find(st => st.id === 'coast_food_rack');
  const fiberBefore = s.resources.fiber;
  s = Engine.dispatch(s, { type: ACTION_TYPES.TICK }, rng);
  let project = s.storages.find(st => st.id === rack.id);
  assert(!project.built && project.buildProgress > 0, 'A work turn starts an unfinished storage project');
  assert.strictEqual(s.resources.fiber, fiberBefore - rack.recipe.inputs.fiber);
  assert.strictEqual(Engine.getStorageCapacity(s, 'food'), Spec.storageSystem.looseCapacity.food);
  s.villagers[0].workDirective = Types.WORK_DIRECTIVES.REST;
  s.villagers[1].role = ROLE_TYPES.CRAFTER;
  s.villagers[1].workDirective = Types.WORK_DIRECTIVES.WORK;
  s = Engine.dispatch(s, { type: ACTION_TYPES.TICK }, rng);
  project = s.storages.find(st => st.id === rack.id);
  assert(project.built && project.hp === project.maxHp, 'A second crafter can finish the same project');
  assert.strictEqual(project.builtById, s.villagers[1].id);
  assert.strictEqual(s.resources.fiber, fiberBefore - rack.recipe.inputs.fiber, 'Materials are paid only once');
  assert.strictEqual(Engine.getStorageCapacity(s, 'food'), rack.capacities.food);
  assert(s.storages.filter(st => st.zone === ZONES.PLAZA).every(st => !st.built));
  console.log('[PASS] 25. Storage recipe materials, crafter handoff, capacity and no automatic unlock construction');
}

// 26. v2.10: 태풍 저장소 파괴·저장 자원 소실·건축가 자동 복구
{
  const rng = Engine.createRng(30002);
  let s = Engine.createInitialState(REGIME_TYPES.DEMOCRACY, rng);
  s.storages.filter(st => st.zone === ZONES.COAST).forEach(st => { st.built = true; st.hp = st.maxHp; });
  s.resources.food = 75;
  s.resources.water = 75;
  s.resources.wood = 70;
  s.resources.stone = 20;
  s.resources.fiber = 30;
  s.resources.herb = 20;
  s.resources.hide = 20;
  s.resources.weapons = 5;
  s.activeWeather = Types.WEATHER_TYPES.TYPHOON;
  s.weatherDaysLeft = 2;

  const beforeSum = s.resources.food + s.resources.water + s.resources.wood + s.resources.stone + s.resources.fiber + s.resources.herb + s.resources.hide + s.resources.weapons;
  const strikes = Engine.resolveTyphoonDestruction(s, rng, false);
  assert(strikes.length >= 1, 'Typhoon must strike at least one built storage');
  assert(s.activeIncident && Array.isArray(s.activeIncident.typhoonStrikes) && s.activeIncident.typhoonStrikes.length >= 1, 'typhoonStrikes must be recorded');
  const afterSum = s.resources.food + s.resources.water + s.resources.wood + s.resources.stone + s.resources.fiber + s.resources.herb + s.resources.hide + s.resources.weapons;
  assert(afterSum < beforeSum, 'Typhoon must destroy stored resources inside struck storage(s)');
  const damaged = s.storages.find(st => st.built && st.hp < st.maxHp);
  assert(damaged, 'At least one built storage must have reduced HP after typhoon');
  const hpAfterTyphoon = damaged.hp;

  // 건설가 배치 후 틱 진행 -> 파손 저장소 자동 복구
  s.activeWeather = Types.WEATHER_TYPES.CLEAR;
  s.weatherDaysLeft = 0;
  s.activeIncident = null;
  s.nextVoteDay = 99;
  s.resources.food = 60;
  s.resources.water = 60;
  s.resources.wood = 30;
  s.campfire = 85;
  s.villagers.forEach(v => {
    v.role = ROLE_TYPES.BUILDER;
    v.fatigue = 10;
    v.health = 100;
    v.stress = 10;
    v.hunger = 10;
    v.thirst = 10;
    v.workDirective = Types.WORK_DIRECTIVES.WORK;
  });
  s = Engine.dispatch(s, { type: ACTION_TYPES.TICK }, rng);
  const repaired = s.storages.find(st => st.id === damaged.id);
  assert(repaired.hp > hpAfterTyphoon, 'Builders must repair typhoon-damaged storage (' + hpAfterTyphoon + ' -> ' + repaired.hp + ')');
  console.log('[PASS] 26. v2.10 (typhoon destroys storage & stored resources, builder auto-repair)');
}

// 27. v2.11: 문명인의 야생 적응기 — 첫 불 피우기, 임시 거처 붕괴/완공, 숙련도 성장
{
  const rng = Engine.createRng(31001);
  let s = Engine.createInitialState(REGIME_TYPES.DEMOCRACY, rng);
  assert.strictEqual(s.campfire, 0, 'Initial campfire must start unlit (0)');
  assert.strictEqual(s.earlyMilestones.fireLit, false, 'fireLit must start false');
  assert.strictEqual(s.earlyMilestones.shelterBuilt, false, 'shelterBuilt must start false');
  assert.strictEqual(s.earlyMilestones.wildernessSkill, 0, 'wildernessSkill must start at 0');
  const startMult = Engine.getWildernessWorkMult(s);
  assert(startMult < 0.8, 'Early wilderness workMult must start clumsy (< 0.8), got ' + startMult);

  function campfireDay(day, fireLit, campfire) {
    const trial = Engine.createInitialState(REGIME_TYPES.DEMOCRACY, Engine.createRng(6391));
    trial.day = day - 1;
    trial.lastIncidentDay = trial.day;
    trial.nextVoteDay = 99;
    trial.campfire = campfire;
    trial.resources.wood = 0;
    trial.earlyMilestones.fireLit = fireLit;
    trial.earlyMilestones.shelterBuilt = true;
    trial.villagers.forEach((v, index) => {
      v.age = 25;
      v.lifeStage = Types.LIFE_STAGES.ADULT;
      v.traits = [];
      v.sideEffects = [];
      v.stats.willpower = 10;
      v.health = 90;
      v.stress = 25;
      v.fatigue = 0;
      v.role = index === 0 ? ROLE_TYPES.WOODCUTTER : ROLE_TYPES.BUILDER;
      v.workDirective = Types.WORK_DIRECTIVES.WORK;
    });
    return Engine.dispatch(trial, { type: ACTION_TYPES.TICK }, () => 0.99).villagers.at(-1);
  }
  for (const [day, fireLit, healthLoss, stressGain] of [[1, false, 2, 4], [6, false, 2, 4], [7, false, 4, 6], [1, true, 4, 6]]) {
    const cold = campfireDay(day, fireLit, 0);
    const warm = campfireDay(day, fireLit, 70);
    assert.deepStrictEqual([warm.health - cold.health, cold.stress - warm.stress], [healthLoss, stressGain], 'Cold penalties must match the first-fire grace window');
  }

  s.resources.food = 75;
  s.resources.water = 75;
  s.resources.wood = 40;
  s.nextVoteDay = 99;
  for (let d = 0; d < 18; d++) {
    s = Engine.dispatch(s, { type: ACTION_TYPES.TICK }, rng);
    if (s.activeVote) s = Engine.dispatch(s, { type: ACTION_TYPES.RESOLVE_VOTE, payload: { optionId: s.activeVote.winningOptionId } }, rng);
    if (s.phase === GAME_PHASES.PAUSED_BIRTH) s = Engine.dispatch(s, { type: ACTION_TYPES.RESOLVE_BIRTH, payload: { name: '아기', selectedTraitIds: [] } }, rng);
    if (s.phase === GAME_PHASES.ENDED) break;
  }
  assert.strictEqual(s.earlyMilestones.fireLit, true, 'First fire must be lit within 18 days of struggle');
  assert.strictEqual(s.earlyMilestones.shelterBuilt, true, 'First shelter must be built within 18 days');
  assert(s.logs.some(l => l.type === 'MILESTONE'), 'Milestone logs must be recorded');
  assert(Engine.getWildernessWorkMult(s) > startMult, 'Wilderness workMult must improve as survivors adapt');
  console.log('[PASS] 27. v2.11 (early unlit fire struggle, shelter build, wilderness skill ramp: ' + startMult.toFixed(2) + ' -> ' + Engine.getWildernessWorkMult(s).toFixed(2) + ')');
}

// 28. v2.12: 솜씨(dexterity) & 손재주/덜렁이 형질 기반 불 피우기·거처 짓기·붕괴 확률 검증
{
  const rng = Engine.createRng(32001);
  const s = Engine.createInitialState(REGIME_TYPES.DEMOCRACY, rng);
  const nimble = Object.assign({}, s.villagers[0], { stats: { strength: 10, dexterity: 16, charisma: 10, willpower: 10 }, traits: ['NIMBLE_HANDS'] });
  const clumsy = Object.assign({}, s.villagers[1], { stats: { strength: 10, dexterity: 6, charisma: 10, willpower: 10 }, traits: ['CLUMSY'] });

  const fireNimble = Engine.computeFireChance(s, nimble);
  const fireClumsy = Engine.computeFireChance(s, clumsy);
  assert(fireNimble > fireClumsy + 0.25, 'Nimble survivor must have much higher fire chance (' + fireNimble + ' vs ' + fireClumsy + ')');

  const buildNimble = Engine.computeShelterBuildChance(s, nimble);
  const buildClumsy = Engine.computeShelterBuildChance(s, clumsy);
  assert(buildNimble > buildClumsy + 0.30, 'Nimble survivor must have much higher shelter build chance (' + buildNimble + ' vs ' + buildClumsy + ')');

  const colNimble = Engine.computeShelterCollapseChance(s, nimble);
  const colClumsy = Engine.computeShelterCollapseChance(s, clumsy);
  assert(colNimble < colClumsy - 0.25, 'Nimble survivor must have much lower shelter collapse risk (' + colNimble + ' vs ' + colClumsy + ')');

  console.log('[PASS] 28. v2.12 (dexterity-driven probabilities: fire ' + fireClumsy.toFixed(2) + '->' + fireNimble.toFixed(2) + ', build ' + buildClumsy.toFixed(2) + '->' + buildNimble.toFixed(2) + ', collapse ' + colClumsy.toFixed(2) + '->' + colNimble.toFixed(2) + ')');
}

// 29. v2.13: 개인 인벤토리 · 생산품 보관함 · 스트레스 해소 기호품(야생 잎담배/과실주/조개 피리)
{
  const recipeIds = Spec.crafting.recipes.map(r => r.id);
  assert(recipeIds.includes('wild_cigarette') && recipeIds.includes('berry_wine') && recipeIds.includes('shell_flute'), 'Comfort recipes must exist in spec');

  const rng = Engine.createRng(33001);
  let s = Engine.createInitialState(REGIME_TYPES.DEMOCRACY, rng);
  const v = s.villagers[0];
  v.stress = 60;
  v.health = 90;
  v.equipment.tool = 'torch';

  // 보관함 적재 한도 및 지급/교환
  assert.strictEqual(Engine.addToCraftedVault(s, 'stone_axe', 1), 0, 'No shared vault before construction');
  const stockpile = s.storages.find(st => st.id === 'coast_stockpile');
  stockpile.built = true;
  stockpile.hp = stockpile.maxHp;
  assert.strictEqual(Engine.getCraftedVaultCapacity(s), 16, 'The completed stockpile provides 16 slots');
  Engine.addToCraftedVault(s, 'stone_axe', 1);
  Engine.addToCraftedVault(s, 'wild_cigarette', 2);
  assert.strictEqual(Engine.getCraftedVaultCount(s), 3);

  s = Engine.dispatch(s, { type: ACTION_TYPES.GIVE_ITEM_FROM_VAULT, payload: { villagerId: v.id, itemId: 'stone_axe' } }, rng);
  assert.strictEqual(s.villagers[0].equipment.tool, 'stone_axe', 'stone_axe should equip to tool slot');
  assert.strictEqual(s.craftedVault.torch, 1, 'Previously equipped torch should return to vault');

  s = Engine.dispatch(s, { type: ACTION_TYPES.GIVE_ITEM_FROM_VAULT, payload: { villagerId: v.id, itemId: 'wild_cigarette' } }, rng);
  assert(s.villagers[0].inventory.some(it => it.itemId === 'wild_cigarette' && it.qty === 1), 'wild_cigarette should enter personal inventory');

  // 수동 사용 -> 스트레스 감소 & 로그 기록
  const stressBefore = s.villagers[0].stress;
  s = Engine.dispatch(s, { type: ACTION_TYPES.USE_VILLAGER_ITEM, payload: { villagerId: v.id, itemId: 'wild_cigarette', source: 'INVENTORY' } }, rng);
  assert(s.villagers[0].stress < stressBefore - 10, 'Smoking wild_cigarette must reduce stress substantially');
  assert(s.logs.some(l => l.type === 'ITEM_USE' && l.message.includes('야생 잎담배')), 'ITEM_USE log must record wild_cigarette');

  // 보관함 반납 & 고스트레스 자율 흡연 확인
  s = Engine.dispatch(s, { type: ACTION_TYPES.STORE_ITEM_TO_VAULT, payload: { villagerId: v.id, fromSlot: 'tool' } }, rng);
  assert.strictEqual(s.villagers[0].equipment.tool, null, 'Tool slot should clear after storing');
  assert.strictEqual(s.craftedVault.stone_axe, 1, 'stone_axe should return to vault');

  s.villagers[0].stress = 70;
  s.resources.food = 70; s.resources.water = 70; s.campfire = 75;
  s.earlyMilestones.fireLit = true; s.earlyMilestones.shelterBuilt = true;
  s.nextVoteDay = 99;
  const sAuto = Engine.dispatch(s, { type: ACTION_TYPES.TICK }, rng);
  assert.strictEqual(sAuto.craftedVault.wild_cigarette || 0, 0, 'Stressed survivor should automatically smoke remaining wild_cigarette from vault');
  console.log('[PASS] 29. v2.13 (personal inventory, craftedVault give/swap/store, wild_cigarette manual & auto stress relief)');
}

// 30. v2.14: 비선형 자원 고갈 거리 단계(근→중→원) & 1차 산업 개간 농지/어업
{
  assert.strictEqual(Engine.computeEcoDistanceTier(80), 'NEAR');
  assert.strictEqual(Engine.computeEcoDistanceTier(50), 'MID');
  assert.strictEqual(Engine.computeEcoDistanceTier(15), 'FAR');

  const yHigh = Engine.computeEcoYieldMult(100);
  const yMid = Engine.computeEcoYieldMult(50);
  const yLow = Engine.computeEcoYieldMult(15);
  assert.strictEqual(yHigh, 1.0);
  assert(yHigh > yMid && yMid > yLow && yLow < 0.35, 'Eco yield must diminish non-linearly: ' + [yHigh, yMid, yLow].join(','));
  assert(Engine.computeEcoDistanceFatigueMult(80) < Engine.computeEcoDistanceFatigueMult(50));
  assert(Engine.computeEcoDistanceFatigueMult(50) < Engine.computeEcoDistanceFatigueMult(15));

  const rng = Engine.createRng(34001);
  let s = Engine.createInitialState(REGIME_TYPES.DEMOCRACY, rng);
  s.earlyMilestones.fireLit = true; s.earlyMilestones.shelterBuilt = true;
  s.campfire = 80; s.nextVoteDay = 99;
  s.resources.food = 60; s.resources.water = 60; s.resources.wood = 20;
  s.villagers.forEach((v, i) => {
    v.role = i < 5 ? ROLE_TYPES.WOODCUTTER : ROLE_TYPES.FORAGER;
    v.fatigue = 5; v.stress = 10; v.hunger = 10; v.thirst = 10;
    v.workDirective = Types.WORK_DIRECTIVES.WORK;
  });
  for (let d = 0; d < 10; d++) {
    s.resources.wood = 10; s.resources.food = 40; s.resources.water = 60; s.campfire = 80;
    s = Engine.dispatch(s, { type: ACTION_TYPES.TICK }, rng);
    if (s.phase === GAME_PHASES.PAUSED_BIRTH) s = Engine.dispatch(s, { type: ACTION_TYPES.RESOLVE_BIRTH, payload: { name: '검증', selectedTraitIds: [] } }, rng);
    if (s.phase === GAME_PHASES.ENDED) break;
  }
  assert(s.ecosystem.forest < 65, 'Heavy woodcutting must push forest out of NEAR band, got ' + s.ecosystem.forest);
  assert(s.logs.some(l => l.type === 'ECOSYSTEM' && l.message.includes('더 먼 숲')), 'Distance tier shift log must be recorded');

  // 광장 해금 -> 농지 개간 -> 수확 주기 & 토양 비옥도 감소 -> 가뭄 감속 / 태풍 피해
  s.unlockedZones.push(ZONES.PLAZA);
  s.activeWeather = Types.WEATHER_TYPES.CLEAR;
  s.weatherDaysLeft = 0;
  let harvestsBefore = s.primaryIndustry.totalHarvests;
  const fertInit = s.primaryIndustry.soilFertility;
  for (let d = 0; d < 6 && s.primaryIndustry.totalHarvests === harvestsBefore; d++) {
    s.resources.food = 40; s.resources.water = 60; s.campfire = 80;
    s = Engine.dispatch(s, { type: ACTION_TYPES.TICK }, rng);
    if (s.phase === GAME_PHASES.PAUSED_BIRTH) s = Engine.dispatch(s, { type: ACTION_TYPES.RESOLVE_BIRTH, payload: { name: '검증', selectedTraitIds: [] } }, rng);
    if (s.phase === GAME_PHASES.ENDED) break;
  }
  assert(s.primaryIndustry.farmPlots >= 1, 'PLAZA unlock must clear farm plots');
  assert(s.primaryIndustry.totalHarvests > harvestsBefore, 'Farm crops must reach harvest cycle');
  assert(s.primaryIndustry.soilFertility <= fertInit, 'Harvesting must draw soil fertility');

  s.primaryIndustry.cropProgress = 70;
  s.activeWeather = Types.WEATHER_TYPES.TYPHOON;
  s.weatherDaysLeft = 2;
  s = Engine.dispatch(s, { type: ACTION_TYPES.TICK }, rng);
  assert(s.primaryIndustry.cropProgress < 70, 'Typhoon must damage farm cropProgress');
  console.log('[PASS] 30. v2.14 (non-linear eco rings NEAR/MID/FAR, fatigue scaling, farm plot cycle & typhoon crop loss)');
}

// 31. Wildlife regressions: queued tiger agenda remains alive until voting, fatal hunt uses death system once
{
  const rng = Engine.createRng(35001);
  let queued = Engine.createInitialState(REGIME_TYPES.DEMOCRACY, rng);
  queued.endlessMode = true;
  queued.lastRegimeReformDay = -99;
  queued = Engine.dispatch(queued, { type: ACTION_TYPES.PROPOSE_REGIME_REFORM }, rng);
  assert(queued.activeVote, 'A blocking agenda vote must exist for the queue regression');
  queued.activeIncident = { id: 'inc_tiger_hunt', title: 'Tiger', category: 'WILDLIFE', severity: 'CRITICAL', zone: ZONES.FOREST, dayStarted: queued.day, daysLeft: 1, wildlifeOutcome: 'PENDING', targetIds: [], defenderIds: [] };
  queued.pendingTigerHunt = true;
  const blocked = Engine.dispatch(queued, { type: ACTION_TYPES.TICK }, rng);
  assert(blocked.activeIncident && blocked.pendingTigerHunt, 'Blocked tiger hunt must remain queued through the tick');
  assert(blocked.activeIncident.daysLeft >= 1, 'Queued tiger incident must not expire');
  assert(blocked.forestClosedThroughDay >= blocked.day, 'Forest must stay closed while the hunt vote is deferred');
  assert.strictEqual(blocked.activeVote.agendaId, 'agenda_new_era_regime', 'Blocked tiger must not replace an active vote');
  blocked.activeVote = null;
  blocked.phase = GAME_PHASES.PLAYING;
  const opened = Engine.dispatch(blocked, { type: ACTION_TYPES.TICK }, rng);
  assert(opened.activeVote && opened.activeVote.agendaId === 'agenda_tiger_hunt', 'Queued tiger vote must open when the phase clears');

  let fatal = Engine.createInitialState(REGIME_TYPES.DEMOCRACY, Engine.createRng(35002));
  fatal.day = 35;
  fatal.resources.weapons = 100;
  fatal.activeIncident = { id: 'inc_tiger_hunt', title: 'Tiger', category: 'WILDLIFE', severity: 'CRITICAL', zone: ZONES.FOREST, dayStarted: fatal.day, daysLeft: 1, wildlifeOutcome: 'PENDING', targetIds: [], defenderIds: [] };
  const hunter = fatal.villagers.find(v => v.lifeStage === Types.LIFE_STAGES.ADULT && v.tribe !== Types.TRIBE_TYPES.REBEL_TRIBE);
  hunter.role = ROLE_TYPES.PEACEKEEPER;
  hunter.stats.strength = 20;
  hunter.equipment.tool = 'stone_axe';
  fatal.pendingTigerHunt = true;
  fatal.activeIncident = { id: 'inc_tiger_hunt', title: 'Tiger', category: 'WILDLIFE', severity: 'CRITICAL', zone: ZONES.FOREST, dayStarted: fatal.day, daysLeft: 1, wildlifeOutcome: 'PENDING', targetIds: [], defenderIds: [] };
  fatal = Engine.dispatch(fatal, { type: ACTION_TYPES.TICK }, Engine.createRng(35003));
  assert(fatal.activeVote && fatal.activeVote.agendaId === 'agenda_tiger_hunt', 'Pending tiger hunt must use its agenda vote');
  fatal = Engine.dispatch(fatal, { type: ACTION_TYPES.RESOLVE_VOTE, payload: { optionId: 'hunt_together' } }, () => 0);
  assert(fatal.activeIncident.defenderIds.includes(hunter.id), 'Tiger incident must report selected hunter ids');
  assert(fatal.logs.some(l => l.type === 'TABOO' && fatal.taboos.includes(Types.TABOO_TYPES.TIGER_FEAR)), 'A fatal hunt must record TIGER_FEAR');
  assert.strictEqual(fatal.villagers.find(v => v.id === hunter.id).alive, false, 'Tiger fatality must pass through normal death processing');
  assert.strictEqual(fatal.logs.filter(l => l.type === 'DEATH' && l.message.includes(hunter.name)).length, 1, 'Hunter must have one normal death record');
  assert.strictEqual(fatal.logs.filter(l => l.type === 'TABOO').length, 1, 'Tiger taboo must not duplicate during death processing');
  assert(fatal.pendingFuneral && fatal.activeVote && fatal.phase === GAME_PHASES.PAUSED_FUNERAL, 'RESOLVE_VOTE must preserve the funeral vote opened by the tiger fatality');
  const deathCount = fatal.totalDeaths;
  fatal = Engine.dispatch(fatal, { type: ACTION_TYPES.RESOLVE_TIGER_HUNT, payload: { mode: 'HUNT_TOGETHER' } }, () => 0);
  assert.strictEqual(fatal.totalDeaths, deathCount, 'Direct repeated tiger dispatch must not repeat the hunt');
  console.log('[PASS] 31. wildlife regressions (queued tiger vote, forest hold, actual fatality and one taboo)');
}

console.log('\nALL 31 ENGINE UNIT TESTS PASSED!');
