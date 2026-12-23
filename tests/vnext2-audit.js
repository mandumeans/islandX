'use strict';

const assert = require('assert');
const Types = require('../src/types.js');
const Spec = require('../src/spec-data.js');
const Engine = require('../src/engine.js');

const rng = Engine.createRng(77123);
let s = Engine.createInitialState(Types.REGIME_TYPES.DEMOCRACY, rng);
s.resources.food = 400;
s.resources.water = 400;
s.villagers.forEach(v => { v.stress = 0; v.health = 100; });
const patient = s.villagers[0];
Engine.infectVillager(s, patient, '검증 발병', Types.DISEASE_TYPES.ENDEMIC_FEVER);

for (let day = 0; day < 80 && s.diseaseChronicle.length === 0; day++) {
  s = Engine.dispatch(s, { type: Types.ACTION_TYPES.TICK }, rng);
  if (s.activeVote) s = Engine.dispatch(s, { type: Types.ACTION_TYPES.RESOLVE_VOTE, payload: { optionId: s.activeVote.winningOptionId } }, rng);
  if (s.phase === Types.GAME_PHASES.PAUSED_BIRTH) s = Engine.dispatch(s, { type: Types.ACTION_TYPES.RESOLVE_BIRTH, payload: { name: '항체 아이', selectedTraitIds: [] } }, rng);
  if (s.phase === Types.GAME_PHASES.PAUSED_RAFT_LAUNCH) s = Engine.dispatch(s, { type: Types.ACTION_TYPES.LAUNCH_RAFT, payload: { launch: false } }, rng);
}
const recoveredPatient = s.villagers.find(v => v.id === patient.id);
assert(recoveredPatient.antibodies[Types.DISEASE_TYPES.ENDEMIC_FEVER] >= s.day - 80, 'recovered patient should gain antibodies');
assert(s.villagers.filter(v => v.alive).length > 1, 'one outbreak must not wipe out the colony');
assert(s.diseaseChronicle.some(o => o.totalInfected >= 1 && o.endDay !== null && o.durationDays > 0 && o.recoveredIds.includes(patient.id)), 'cleared outbreak should be recorded with duration and recovery');
assert(Spec.vNext.diseaseSystem.diseases.WOUND_INFECTION.fatalityChance > Spec.vNext.diseaseSystem.diseases.ENDEMIC_FEVER.fatalityChance, 'wound infection should be more dangerous');

const immuneParent = s.villagers[0];
immuneParent.antibodies[Types.DISEASE_TYPES.ENDEMIC_FEVER] = s.day + 100;
const naiveCopy = Object.assign({}, immuneParent, { antibodies: {}, innateImmunity: 0, stress: 0, health: 100 });
const protectedCopy = Object.assign({}, immuneParent, { antibodies: { [Types.DISEASE_TYPES.ENDEMIC_FEVER]: s.day + 100 }, innateImmunity: 0.25, stress: 0, health: 100 });
assert(Engine.computeDiseaseInfectionChance(s, protectedCopy, Types.DISEASE_TYPES.ENDEMIC_FEVER) < Engine.computeDiseaseInfectionChance(s, naiveCopy, Types.DISEASE_TYPES.ENDEMIC_FEVER), 'innate and acquired immunity should lower infection chance');
assert(Types.validateStateInvariants(s).ok, 'disease state should preserve invariants');

let fatalState = Engine.createInitialState(Types.REGIME_TYPES.DEMOCRACY, Engine.createRng(9001));
fatalState.resources.food = 400; fatalState.resources.water = 400;
const founder = fatalState.villagers[0];
founder.age = 70; founder.lifeStage = Types.LIFE_STAGES.ELDER;
Engine.infectVillager(fatalState, founder, '검증 상처', Types.DISEASE_TYPES.WOUND_INFECTION);
founder.health = -founder.stats.willpower - 1;
fatalState = Engine.dispatch(fatalState, { type: Types.ACTION_TYPES.TICK }, Engine.createRng(9002));
assert(fatalState.activeOutbreaks[Types.DISEASE_TYPES.WOUND_INFECTION].deceasedIds.includes(founder.id), 'disease death should be included in the outbreak casualty list');
assert(fatalState.activeOutbreaks[Types.DISEASE_TYPES.WOUND_INFECTION].isImportantCasualty, 'founder loss should be marked important');
assert(!Spec.agendas.some(a => a.id === 'agenda_epidemic_response'), 'epidemic emergency agenda must not exist');
assert(Spec.vNext.diseaseSystem.minCutsceneInfections >= 3, 'minor outbreaks must not spam cutscenes');

console.log('[VNEXT2/3 PASS] Disease recovery, antibody storage, outbreak chronology, severity ordering, no epidemic agenda, and invariants verified.');
