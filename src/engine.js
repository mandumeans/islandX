(function (root, factory) {
  'use strict';
  var types = null;
  var spec = null;
  if (typeof module === 'object' && module.exports) {
    types = require('./types.js');
    spec = require('./spec-data.js');
  } else {
    types = root.IslandXTypes;
    spec = root.IslandXSpec;
  }
  var exported = factory(types, spec);
  if (typeof module === 'object' && module.exports) {
    module.exports = exported;
  }
  if (root && typeof root === 'object') {
    root.IslandXEngine = exported;
  }
})(typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : this), function (Types, Spec) {
  'use strict';

  var ACTION_TYPES = Types.ACTION_TYPES;
  var GAME_PHASES = Types.GAME_PHASES;
  var REGIME_TYPES = Types.REGIME_TYPES;
  var FACTION_TYPES = Types.FACTION_TYPES;
  var ROLE_TYPES = Types.ROLE_TYPES;
  var DISPOSITION_TYPES = Types.DISPOSITION_TYPES;
  var TECH_BRANCHES = Types.TECH_BRANCHES;
  var ZONES = Types.ZONES;
  var ENDING_TYPES = Types.ENDING_TYPES;
  var REBELLION_STAGES = Types.REBELLION_STAGES;
  var LIFE_STAGES = Types.LIFE_STAGES;
  var WORK_DIRECTIVES = Types.WORK_DIRECTIVES;
  var CIVILIZATION_STAGES = Types.CIVILIZATION_STAGES;
  var WEATHER_TYPES = Types.WEATHER_TYPES;
  var DISEASE_TYPES = Types.DISEASE_TYPES;
  var TRIBE_TYPES = Types.TRIBE_TYPES;
  var DIPLOMACY_STATES = Types.DIPLOMACY_STATES;
  var PRESERVATION_TECHS = Types.PRESERVATION_TECHS;
  var TABOO_TYPES = Types.TABOO_TYPES;
  var INVARIANTS = Types.INVARIANTS;
  var clamp = Types.clamp;

  var RESOURCE_KEYS = ['food', 'water', 'wood', 'stone', 'fiber', 'herb', 'hide', 'weapons'];
  var DISPOSITION_LIST = Object.values(DISPOSITION_TYPES);
  var STAGE_ORDER = [
    CIVILIZATION_STAGES.SURVIVAL_DAWN,
    CIVILIZATION_STAGES.SETTLEMENT_FORK,
    CIVILIZATION_STAGES.FACTION_ERA,
    CIVILIZATION_STAGES.CLIMAX_ORDER
  ];

  // Lookup maps
  var TRAIT_MAP = {};
  for (var ti = 0; ti < Spec.traits.baseTraits.length; ti++) {
    TRAIT_MAP[Spec.traits.baseTraits[ti].id] = Spec.traits.baseTraits[ti];
  }
  var SIDE_EFFECT_MAP = {};
  for (var si = 0; si < Spec.genetics.sideEffectTraits.length; si++) {
    SIDE_EFFECT_MAP[Spec.genetics.sideEffectTraits[si].id] = Spec.genetics.sideEffectTraits[si];
  }
  var AGENDA_MAP = {};
  for (var ai = 0; ai < Spec.agendas.length; ai++) {
    AGENDA_MAP[Spec.agendas[ai].id] = Spec.agendas[ai];
  }
  var RECIPE_MAP = {};
  for (var ri = 0; ri < Spec.crafting.recipes.length; ri++) {
    RECIPE_MAP[Spec.crafting.recipes[ri].id] = Spec.crafting.recipes[ri];
  }

  /**
   * 결정론적 Mulberry32 PRNG
   * @param {number} seed
   * @returns {function(): number}
   */
  function createRng(seed) {
    var a = (Number(seed) || 1) >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function safeRng(rng) {
    return typeof rng === 'function' ? rng : createRng(1);
  }

  function randInt(rng, min, max) {
    return min + Math.floor(rng() * (max - min + 1));
  }

  function pickOne(rng, arr) {
    if (!arr || arr.length === 0) return null;
    return arr[Math.floor(rng() * arr.length)];
  }

  function cloneState(state) {
    return JSON.parse(JSON.stringify(state));
  }

  function addLog(state, type, message, zone) {
    state.logSeq = (state.logSeq || 0) + 1;
    state.logs.push({
      day: state.day,
      type: type,
      message: message,
      zone: zone || null
    });
    if (state.logs.length > 1500) {
      state.logs.splice(0, state.logs.length - 1500);
    }
  }

  function getTraitDefs(v) {
    var defs = [];
    if (Array.isArray(v.traits)) {
      for (var i = 0; i < v.traits.length; i++) {
        if (TRAIT_MAP[v.traits[i]]) defs.push(TRAIT_MAP[v.traits[i]]);
      }
    }
    if (Array.isArray(v.sideEffects)) {
      for (var j = 0; j < v.sideEffects.length; j++) {
        if (SIDE_EFFECT_MAP[v.sideEffects[j]]) defs.push(SIDE_EFFECT_MAP[v.sideEffects[j]]);
      }
    }
    return defs;
  }

  function getTraitMult(v, key, base) {
    var val = base === undefined ? 1.0 : base;
    var defs = getTraitDefs(v);
    for (var i = 0; i < defs.length; i++) {
      if (typeof defs[i][key] === 'number') val *= defs[i][key];
    }
    return val;
  }

  function getTraitBonus(v, key) {
    var val = 0;
    var defs = getTraitDefs(v);
    for (var i = 0; i < defs.length; i++) {
      if (typeof defs[i][key] === 'number') val += defs[i][key];
    }
    return val;
  }

  function hasTrait(v, traitId) {
    return Boolean(v && Array.isArray(v.traits) && v.traits.indexOf(traitId) !== -1);
  }

  function hasEquipOrTrait(v, id) {
    if (v.equipment && (v.equipment.tool === id || v.equipment.weapon === id || v.equipment.charm === id)) return true;
    return false;
  }

  function getEquipMult(v, key) {
    var val = 1.0;
    if (!v.equipment) return val;
    var slots = ['tool', 'weapon', 'charm'];
    for (var i = 0; i < slots.length; i++) {
      var rid = v.equipment[slots[i]];
      if (rid && RECIPE_MAP[rid] && RECIPE_MAP[rid].effects && typeof RECIPE_MAP[rid].effects[key] === 'number') {
        val *= RECIPE_MAP[rid].effects[key];
      }
    }
    return val;
  }

  function getEquipBonus(v, key) {
    var val = 0;
    if (!v.equipment) return val;
    var slots = ['tool', 'weapon', 'charm'];
    for (var i = 0; i < slots.length; i++) {
      var rid = v.equipment[slots[i]];
      if (rid && RECIPE_MAP[rid] && RECIPE_MAP[rid].effects && typeof RECIPE_MAP[rid].effects[key] === 'number') {
        val += RECIPE_MAP[rid].effects[key];
      }
    }
    return val;
  }

  function getZoneAnchor(zoneId) {
    var z = Spec.zones[zoneId] || Spec.zones.COAST;
    return { x: z.anchorX, y: z.anchorY };
  }

  function scatterInZone(rng, zoneId) {
    var z = Spec.zones[zoneId] || Spec.zones.COAST;
    var padX = Math.floor(z.width * 0.22);
    var padY = Math.floor(z.height * 0.22);
    return {
      x: Math.round(z.x + padX + rng() * (z.width - padX * 2)),
      y: Math.round(z.y + padY + rng() * (z.height - padY * 2))
    };
  }

  function resolveZoneForRole(state, role) {
    if (role === ROLE_TYPES.BUILDER) {
      return state.priorityBranch === TECH_BRANCHES.PALACE ? ZONES.HIGHLAND : ZONES.COAST;
    }
    var roleSpec = Spec.roles[role];
    if (!roleSpec) return state.mainCampZone;
    if (roleSpec.usesMainCamp) return state.mainCampZone;
    if (state.unlockedZones.indexOf(roleSpec.primaryZone) === -1) return state.mainCampZone;
    return roleSpec.primaryZone;
  }

  function getAliveVillagers(state) {
    var list = [];
    for (var i = 0; i < state.villagers.length; i++) {
      if (state.villagers[i].alive) list.push(state.villagers[i]);
    }
    return list;
  }

  function getVillagerById(state, id) {
    for (var i = 0; i < state.villagers.length; i++) {
      if (state.villagers[i].id === id) return state.villagers[i];
    }
    return null;
  }

  function getRelationshipTier(score) {
    var tiers = Spec.relationship.tiers;
    for (var i = 0; i < tiers.length; i++) {
      if (score >= tiers[i].min && score <= tiers[i].max) return tiers[i].id;
    }
    return 'ACQUAINTANCE';
  }

  function computeFoodConsumption(v) {
    var cs = Spec.coreStats.strength;
    var base = v.lifeStage === LIFE_STAGES.CHILD ? Spec.survival.dailyFoodPerChild : Spec.survival.dailyFoodPerAdult;
    var strMult = cs.foodConsumptionBase + v.stats.strength * cs.foodConsumptionPerPoint;
    var traitMult = getTraitMult(v, 'foodConsumptionMult', 1.0);
    return base * strMult * traitMult;
  }

  function computeCombatPower(v) {
    var base = v.stats.strength * Spec.coreStats.strength.combatPowerFactor;
    var equipBonus = getEquipBonus(v, 'combatBonus');
    var traitMult = getTraitMult(v, 'combatMult', 1.0);
    var ageMult = v.lifeStage === LIFE_STAGES.ELDER ? Spec.lifecycle.elderCombatMult : (v.lifeStage === LIFE_STAGES.CHILD ? 0.2 : 1.0);
    return (base + equipBonus) * traitMult * ageMult;
  }

  function computeGreedRisk(selectedCount) {
    var curve = Spec.genetics.greedRiskCurve;
    var idx = clamp(Math.round(selectedCount), 0, curve.length - 1);
    return curve[idx];
  }

  function getTraitInheritanceChance(source) {
    var map = (Spec.genetics && Spec.genetics.inheritanceChanceBySource) || {
      BOTH: 1.0,
      RECOVERED_PARENT: 1.0,
      PARENT_A: 0.8,
      PARENT_B: 0.8,
      MUTATION: 0.6
    };
    if (source && typeof map[source] === 'number') return map[source];
    return typeof map.MUTATION === 'number' ? map.MUTATION : 0.6;
  }

  function applyStressDelta(v, rawDelta, extraMult) {
    var wp = Spec.coreStats.willpower;
    var mult = extraMult === undefined ? 1.0 : extraMult;
    if (rawDelta > 0) {
      var wpVuln = clamp(wp.stressVulnBase + (v.stats.willpower - 10) * wp.stressVulnPerPointFromTen, wp.stressVulnMin, wp.stressVulnMax);
      var traitMult = getTraitMult(v, 'stressGainMult', 1.0) * getEquipMult(v, 'stressGainMult');
      v.stress = clamp(v.stress + rawDelta * wpVuln * traitMult * mult, 0, 100);
    } else {
      v.stress = clamp(v.stress + rawDelta, 0, 100);
    }
  }

  function applyHumanityDelta(v, rawDelta, state) {
    if (rawDelta < 0) {
      var mult = getTraitMult(v, 'humanityLossMult', 1.0);
      v.humanity = clamp(v.humanity + rawDelta * mult, INVARIANTS.HUMANITY_MIN, INVARIANTS.HUMANITY_MAX);
    } else {
      v.humanity = clamp(v.humanity + rawDelta, INVARIANTS.HUMANITY_MIN, INVARIANTS.HUMANITY_MAX);
    }
    if (!v.isFeral && v.humanity < Spec.humanity.feralThreshold) {
      v.isFeral = true;
      v.activity = 'FERAL_ROAM';
      setSpeech(state, v, 'monologue', 'feral', 'FERAL', null);
      if (state) addLog(state, 'FERAL', '🐾 ' + v.name + '의 인간성이 무너져 야성화되었습니다.', v.zone);
    } else if (v.isFeral && v.humanity >= Spec.humanity.recoveryThreshold) {
      v.isFeral = false;
      v.activity = 'IDLE';
      if (state) addLog(state, 'FERAL', '🕯 ' + v.name + '이(가) 인간성을 되찾았습니다.', v.zone);
    }
  }

  function hashSpeechSeed(str) {
    var s = String(str || '');
    var h = 0;
    for (var i = 0; i < s.length; i++) {
      h = (h * 31 + s.charCodeAt(i)) | 0;
    }
    return Math.abs(h);
  }

  function getGenderedSpeechPool(entry, sex) {
    if (!entry) return [];
    if (Array.isArray(entry)) return entry;
    var key = sex === 'F' ? 'F' : 'M';
    if (Array.isArray(entry[key]) && entry[key].length > 0) return entry[key];
    if (Array.isArray(entry.M) && entry.M.length > 0) return entry.M;
    if (Array.isArray(entry.F) && entry.F.length > 0) return entry.F;
    return [];
  }

  function pickSpeechLine(state, v, category, subKey, rng, salt) {
    var group = Spec.dialogueTemplates && Spec.dialogueTemplates[category];
    var pool = group ? getGenderedSpeechPool(group[subKey], v ? v.sex : 'M') : [];
    if (!pool || pool.length === 0) return null;
    if (typeof rng === 'function') return pickOne(rng, pool);
    var dayVal = state ? state.day : 0;
    var idSeed = hashSpeechSeed(v ? v.id : '');
    var ageVal = v && typeof v.age === 'number' ? v.age : 0;
    var idx = Math.abs(dayVal * 31 + idSeed * 17 + ageVal * 7 + (salt || 0)) % pool.length;
    return pool[idx];
  }

  var HIGH_SPEECH_KEYS = {
    critical: true, funeral: true, feral: true, rebel_join: true, agitate: true,
    exile: true, brawl: true, combat_loyalist: true, combat_rebel: true, combat_hit: true,
    sheriff_win: true, sheriff_hurt: true, tough_win: true, tough_hurt: true, craft: true,
    succession_rival: true, succession_heir: true, republic_rival: true, affair: true,
    monogamy_backlash: true, quarantine: true, sick: true, cold: true
  };

  function recordThought(state, v, kind, text, mood) {
    if (!v || !text) return;
    if (!Array.isArray(v.thoughtLog)) v.thoughtLog = [];
    var day = state ? state.day : 0;
    var last = v.thoughtLog.length > 0 ? v.thoughtLog[v.thoughtLog.length - 1] : null;
    if (last && last.day === day && last.text === text) return;
    v.thoughtLog.push({ day: day, kind: kind || 'THOUGHT', text: text, mood: mood || 'NEUTRAL' });
    if (v.thoughtLog.length > 20) v.thoughtLog.shift();
  }

  function setSpeech(state, v, category, subKey, mood, rng, targetId, suffix, salt, priority) {
    if (!v) return;
    var text = pickSpeechLine(state, v, category, subKey, rng, salt);
    if (!text) return;
    var prio = priority || (HIGH_SPEECH_KEYS[subKey] ? 'HIGH' : 'NORMAL');
    var finalText = suffix ? (text + suffix) : text;
    v.speechBubble = {
      text: finalText,
      mood: mood,
      targetId: targetId || null,
      day: state ? state.day : 0,
      priority: prio
    };
    recordThought(state, v, 'SPEECH', finalText, mood);
  }

  function assignAmbientSituationalSpeech(state) {
    var alive = getAliveVillagers(state);
    var ambientBudget = 1;
    var highBudget = 2;
    for (var i = 0; i < alive.length; i++) {
      var v = alive[i];
      if (v.isFeral || v.exiled) continue;
      var ageSinceLast = v.speechBubble ? (state.day - v.speechBubble.day) : 999;
      var idSeed = hashSpeechSeed(v.id);

      // 진짜 위기(격리/감염/저체온/극심한 갈증·굶주림)는 4일 쿨타임 + HIGH 우선순위
      if (highBudget > 0 && ageSinceLast >= 4 && (state.day + idSeed) % 3 === 0) {
        if (v.isQuarantined) {
          setSpeech(state, v, 'monologue', 'quarantine', 'ANGRY', null, null, null, 11, 'HIGH');
          highBudget--;
          continue;
        } else if (v.isSick) {
          setSpeech(state, v, 'monologue', 'sick', 'ANGRY', null, null, null, 13, 'HIGH');
          highBudget--;
          continue;
        } else if (state.campfire < Spec.survival.campfireColdThreshold) {
          setSpeech(state, v, 'monologue', 'cold', 'ANGRY', null, null, null, 17, 'HIGH');
          highBudget--;
          continue;
        } else if (v.thirst >= 72) {
          setSpeech(state, v, 'monologue', 'thirst', 'ANGRY', null, null, null, 19, 'HIGH');
          highBudget--;
          continue;
        } else if (v.hunger >= 72) {
          setSpeech(state, v, 'monologue', 'hungry', 'ANGRY', null, null, null, 23, 'HIGH');
          highBudget--;
          continue;
        }
      }

      // 평소 일상 잡담은 마을 전체 하루 최대 1명, 개인 쿨타임 6일 이상, 12일 주기
      if (ambientBudget <= 0 || ageSinceLast < 6 || (state.day + idSeed) % 12 !== 0) continue;
      ambientBudget--;
      if (state.activeWeather === 'TYPHOON' || state.activeWeather === 'RAIN') {
        setSpeech(state, v, 'bySituationWork', 'TYPHOON', 'NEUTRAL', null, null, null, 29, 'NORMAL');
      } else if (state.activeWeather === 'DROUGHT') {
        setSpeech(state, v, 'bySituationWork', 'DROUGHT', 'ANGRY', null, null, null, 31, 'NORMAL');
      } else if (v.lifeStage === LIFE_STAGES.CHILD) {
        setSpeech(state, v, 'bySituationWork', 'CHILD', 'HAPPY', null, null, null, 37, 'NORMAL');
      } else {
        var slot = (state.day + idSeed) % 3;
        if (slot === 1) {
          if (v.faith >= 80) {
            setSpeech(state, v, 'monologue', 'devout', 'HAPPY', null, null, null, 41, 'NORMAL');
          } else if (v.faith <= 25) {
            setSpeech(state, v, 'monologue', 'doubt', 'ANGRY', null, null, null, 43, 'NORMAL');
          } else if (v.role === ROLE_TYPES.LOGGER) {
            setSpeech(state, v, 'bySituationWork', 'CHOP_WOOD', 'NEUTRAL', null, null, null, 47, 'NORMAL');
          } else if (v.role === ROLE_TYPES.MINER) {
            setSpeech(state, v, 'bySituationWork', 'MINE_STONE', 'NEUTRAL', null, null, null, 53, 'NORMAL');
          } else if (v.role === ROLE_TYPES.BUILDER || v.role === ROLE_TYPES.CRAFTER) {
            setSpeech(state, v, 'bySituationWork', 'BUILD_TECH', 'NEUTRAL', null, null, null, 59, 'NORMAL');
          } else if (v.role === ROLE_TYPES.PEACEKEEPER) {
            setSpeech(state, v, 'bySituationWork', 'PATROL', 'NEUTRAL', null, null, null, 61, 'NORMAL');
          } else if (v.role === ROLE_TYPES.FORAGER) {
            setSpeech(state, v, 'monologue', 'forage', 'NEUTRAL', null, null, null, 67, 'NORMAL');
          } else if (v.role === ROLE_TYPES.WATER_BEARER) {
            setSpeech(state, v, 'monologue', 'water', 'NEUTRAL', null, null, null, 71, 'NORMAL');
          } else {
            var dMood1 = (v.disposition === DISPOSITION_TYPES.REBELLIOUS && v.stress >= 45) ? 'ANGRY' : 'NEUTRAL';
            setSpeech(state, v, 'byDisposition', v.disposition, dMood1, null, null, null, 73, 'NORMAL');
          }
        } else {
          var dMood = (v.disposition === DISPOSITION_TYPES.REBELLIOUS && v.stress >= 45) ? 'ANGRY' : 'NEUTRAL';
          setSpeech(state, v, 'byDisposition', v.disposition, dMood, null, null, null, 79, 'NORMAL');
        }
      }
    }
  }

  function getConflictIntensity(state) {
    var stageSpec = Spec.civilizationStages[state.civStage];
    var weatherSpec = Spec.weather[state.activeWeather] || Spec.weather.CLEAR;
    var base = stageSpec && typeof stageSpec.conflictIntensityMult === 'number' ? stageSpec.conflictIntensityMult : 1.0;
    return base * (weatherSpec.conflictMult || 1.0);
  }

  function pickWeightedTrait(rng, traitList) {
    if (!Array.isArray(traitList) || traitList.length === 0) return null;
    var tiers = (Spec.traits && Spec.traits.rarityTiers) || {};
    var totalW = 0;
    var weights = [];
    for (var i = 0; i < traitList.length; i++) {
      var tr = traitList[i];
      var tMeta = tr && tr.rarity ? tiers[tr.rarity] : null;
      var w = (tMeta && typeof tMeta.weight === 'number') ? tMeta.weight : 1.0;
      weights.push(w);
      totalW += w;
    }
    if (totalW <= 0) return pickOne(rng, traitList);
    var roll = rng() * totalW;
    for (var j = 0; j < traitList.length; j++) {
      roll -= weights[j];
      if (roll <= 0) return traitList[j];
    }
    return traitList[traitList.length - 1];
  }

  function rollNonConflictingTraits(rng, count) {
    var pool = Spec.traits.baseTraits.filter(function (t) { return !t.castawayOnly; });
    var chosen = [];
    var guard = 0;
    while (chosen.length < count && pool.length > 0 && guard < 40) {
      guard++;
      var cand = pickWeightedTrait(rng, pool);
      var idx = pool.indexOf(cand);
      if (idx !== -1) pool.splice(idx, 1);
      var conflicts = false;
      for (var i = 0; i < chosen.length; i++) {
        if (cand.conflictsWith.indexOf(chosen[i]) !== -1) {
          conflicts = true;
          break;
        }
      }
      if (!conflicts) chosen.push(cand.id);
    }
    return chosen;
  }

  function pickUnusedName(state, sex, rng) {
    var pool = Spec.survivorGeneration.namePools[sex] || Spec.survivorGeneration.namePools.M;
    var used = {};
    for (var i = 0; i < state.villagers.length; i++) {
      used[state.villagers[i].name] = true;
    }
    var avail = [];
    for (var j = 0; j < pool.length; j++) {
      if (!used[pool[j]]) avail.push(pool[j]);
    }
    if (avail.length > 0) return pickOne(rng, avail);
    return pickOne(rng, pool) + String(state.nextVillagerSeq);
  }

  function createVillager(state, opts, rng) {
    var sg = Spec.survivorGeneration;
    var id = 'v' + String(state.nextVillagerSeq).padStart(2, '0');
    state.nextVillagerSeq += 1;

    var sex = opts.sex || (rng() < 0.5 ? 'M' : 'F');
    var name = opts.name || pickUnusedName(state, sex, rng);
    var disposition = opts.disposition || pickOne(rng, DISPOSITION_LIST);
    var traits = Array.isArray(opts.traits)
      ? opts.traits.slice()
      : rollNonConflictingTraits(rng, randInt(rng, sg.initialTraitCountMin, sg.initialTraitCountMax));
    var sideEffects = Array.isArray(opts.sideEffects) ? opts.sideEffects.slice() : [];

    var stats = {
      strength: opts.stats ? opts.stats.strength : randInt(rng, sg.baseStatMin, sg.baseStatMax),
      dexterity: opts.stats ? opts.stats.dexterity : randInt(rng, sg.baseStatMin, sg.baseStatMax),
      charisma: opts.stats ? opts.stats.charisma : randInt(rng, sg.baseStatMin, sg.baseStatMax),
      willpower: opts.stats ? opts.stats.willpower : randInt(rng, sg.baseStatMin, sg.baseStatMax)
    };

    var faithBonus = 0;
    var immunityBonus = 0;
    var allTraits = traits.concat(sideEffects);
    for (var ti = 0; ti < allTraits.length; ti++) {
      var def = TRAIT_MAP[allTraits[ti]] || SIDE_EFFECT_MAP[allTraits[ti]];
      if (!def) continue;
      if (def.statMods) {
        if (typeof def.statMods.strength === 'number') stats.strength += def.statMods.strength;
        if (typeof def.statMods.dexterity === 'number') stats.dexterity += def.statMods.dexterity;
        if (typeof def.statMods.charisma === 'number') stats.charisma += def.statMods.charisma;
        if (typeof def.statMods.willpower === 'number') stats.willpower += def.statMods.willpower;
      }
      if (typeof def.faithBonus === 'number') faithBonus += def.faithBonus;
      if (typeof def.immunityBonus === 'number') immunityBonus += def.immunityBonus;
    }

    stats.strength = clamp(Math.round(stats.strength), INVARIANTS.CORE_STAT_MIN, INVARIANTS.CORE_STAT_MAX);
    stats.dexterity = clamp(Math.round(stats.dexterity), INVARIANTS.CORE_STAT_MIN, INVARIANTS.CORE_STAT_MAX);
    stats.charisma = clamp(Math.round(stats.charisma), INVARIANTS.CORE_STAT_MIN, INVARIANTS.CORE_STAT_MAX);
    stats.willpower = clamp(Math.round(stats.willpower), INVARIANTS.CORE_STAT_MIN, INVARIANTS.CORE_STAT_MAX);

    var age = typeof opts.age === 'number' ? opts.age : randInt(rng, sg.initialAgeMin, sg.initialAgeMax);
    var lifeStage = age < Spec.lifecycle.childAdultAge
      ? LIFE_STAGES.CHILD
      : (age >= Spec.lifecycle.adultElderAge ? LIFE_STAGES.ELDER : LIFE_STAGES.ADULT);
    var zone = opts.zone || sg.initialZone;
    var pos = scatterInZone(rng, zone);

    var baseFaith = typeof opts.faith === 'number' ? opts.faith : randInt(rng, sg.initialFaithMin, sg.initialFaithMax);
    var baseStress = typeof opts.stress === 'number' ? opts.stress : randInt(rng, sg.initialStressMin, sg.initialStressMax);

    var faction = opts.faction || FACTION_TYPES.NEUTRAL;
    if (!opts.faction && state.civStage !== CIVILIZATION_STAGES.SURVIVAL_DAWN) {
      if (disposition === DISPOSITION_TYPES.ESCAPIST) faction = FACTION_TYPES.ESCAPIST;
      else if (disposition === DISPOSITION_TYPES.SETTLER) faction = FACTION_TYPES.SETTLER;
      else if (disposition === DISPOSITION_TYPES.CONFORMIST) faction = FACTION_TYPES.LOYALIST;
    }

    return {
      id: id,
      name: name,
      sex: sex,
      age: age,
      lifeStage: lifeStage,
      generation: opts.generation || 1,
      parentIds: [opts.parentAId, opts.parentBId].filter(Boolean),
      childIds: [],
      inheritedTraits: opts.inheritedTraits || { selected: traits.slice(), risks: sideEffects.slice() },
      ideology: typeof opts.ideology === 'number' ? clamp(opts.ideology, -100, 100) : (disposition === DISPOSITION_TYPES.ESCAPIST ? -45 : (disposition === DISPOSITION_TYPES.SETTLER ? 45 : 0)),
      ideologyConflictDays: 0,
      innateImmunity: clamp(immunityBonus, 0, 0.8),
      antibodies: opts.antibodies ? Object.assign({}, opts.antibodies) : {},
      infectionType: null,
      infectionExposedDays: {},
      tribe: opts.tribe || TRIBE_TYPES.COLONY,
      isCastaway: Boolean(opts.isCastaway),
      castawayClashCount: 0,
      regimeAffinity: opts.regimeAffinity || null,
      voteHistory: [],
      thoughtLog: [],
      alive: true,
      disposition: disposition,
      faction: faction,
      role: opts.role || ROLE_TYPES.UNASSIGNED,
      workDirective: opts.workDirective || WORK_DIRECTIVES.AUTO,
      zone: zone,
      stats: stats,
      health: 100,
      lastDamageCause: null,
      deathCause: null,
      deathDay: null,
      criticalWarned: false,
      hunger: 0,
      thirst: 0,
      fatigue: 0,
      faith: clamp(Math.round(baseFaith + faithBonus), 0, 100),
      stress: clamp(Math.round(baseStress), 0, 100),
      humanity: clamp(opts.humanity !== undefined ? opts.humanity : sg.initialHumanity, INVARIANTS.HUMANITY_MIN, INVARIANTS.HUMANITY_MAX),
      isFeral: false,
      isSick: false,
      sickDays: 0,
      isQuarantined: false,
      isIsolated: false,
      starvingDays: 0,
      rebellionStage: REBELLION_STAGES.NONE,
      highStressDays: 0,
      resistanceDays: 0,
      rebelJoinedDay: null,
      rebelDiscontent: 0,
      defectorCooldownUntil: 0,
      lastGrievance: null,
      rebellionReason: null,
      daysUnassigned: 0,
      spouseId: null,
      spouseIds: [],
      relationships: {},
      affinity: 0,
      birthCooldown: 0,
      traits: traits,
      sideEffects: sideEffects,
      inventory: [],
      equipment: { tool: null, weapon: null, charm: null },
      speechBubble: null,
      exiled: false,
      activity: 'IDLE',
      combatTargetId: null,
      x: pos.x,
      y: pos.y,
      parentAId: opts.parentAId || null,
      parentBId: opts.parentBId || null
    };
  }

  function initRelationshipsFor(state, v, rng) {
    var relSpec = Spec.relationship;
    for (var i = 0; i < state.villagers.length; i++) {
      var other = state.villagers[i];
      if (other.id === v.id) continue;
      if (typeof v.relationships[other.id] !== 'number') {
        var bonus = other.disposition === v.disposition ? 6 : 0;
        var score = clamp(randInt(rng, relSpec.initialMin, relSpec.initialMax) + bonus, -100, 100);
        v.relationships[other.id] = score;
      }
      if (typeof other.relationships[v.id] !== 'number') {
        other.relationships[v.id] = v.relationships[other.id];
      }
    }
  }

  function findHeirsOf(state, deceased) {
    if (!deceased) return [];
    var direct = [];
    var allChildIds = {};
    for (var i = 0; i < state.villagers.length; i++) {
      var v = state.villagers[i];
      if (v.parentAId === deceased.id || v.parentBId === deceased.id) {
        allChildIds[v.id] = true;
        if (v.alive && !v.isFeral && !v.exiled && v.faction !== FACTION_TYPES.RESISTANCE) {
          direct.push(v);
        }
      }
    }
    var pool = direct;
    if (pool.length === 0) {
      var grand = [];
      for (var j = 0; j < state.villagers.length; j++) {
        var gv = state.villagers[j];
        if (!gv.alive || gv.isFeral || gv.exiled || gv.faction === FACTION_TYPES.RESISTANCE) continue;
        if (allChildIds[gv.parentAId] || allChildIds[gv.parentBId]) {
          grand.push(gv);
        }
      }
      pool = grand;
    }
    pool.sort(function (a, b) {
      var aAdult = a.lifeStage !== LIFE_STAGES.CHILD ? 1 : 0;
      var bAdult = b.lifeStage !== LIFE_STAGES.CHILD ? 1 : 0;
      if (aAdult !== bAdult) return bAdult - aAdult;
      var sa = a.stats.strength * 0.5 + a.stats.charisma * 0.5;
      var sb = b.stats.strength * 0.5 + b.stats.charisma * 0.5;
      if (sb !== sa) return sb - sa;
      return b.age - a.age;
    });
    return pool;
  }

  function updatePoliticalLeadership(state) {
    var alive = getAliveVillagers(state).filter(function (v) {
      return v.lifeStage !== LIFE_STAGES.CHILD && !v.isFeral && v.faction !== FACTION_TYPES.RESISTANCE && v.tribe !== TRIBE_TYPES.REBEL_TRIBE && !v.exiled;
    });
    if (alive.length === 0) {
      state.leaderId = null;
      state.representativeIds = [];
      return;
    }
    if (state.regime === REGIME_TYPES.AUTOCRACY) {
      var curLeader = state.leaderId ? getVillagerById(state, state.leaderId) : null;
      if (curLeader && curLeader.alive && !curLeader.isFeral && !curLeader.exiled && curLeader.faction !== FACTION_TYPES.RESISTANCE) {
        state.representativeIds = [];
        return;
      }
      var prevLeader = state.leaderId;
      alive.sort(function (a, b) {
        var sa = a.stats.strength * 0.6 + a.stats.charisma * 0.4;
        var sb = b.stats.strength * 0.6 + b.stats.charisma * 0.4;
        return sb - sa;
      });
      state.leaderId = alive[0].id;
      state.representativeIds = [];
      if ((state.day > 0 || state.logs.length > 0) && state.leaderId && state.leaderId !== prevLeader) {
        addLog(state, 'LEADER', '👑 ' + alive[0].name + '이(가) 독재자로 추대되었습니다.', state.mainCampZone);
      }
    } else if (state.regime === REGIME_TYPES.REPUBLIC) {
      var prevRepIds = Array.isArray(state.representativeIds) ? state.representativeIds.slice() : [];
      var prevReps = prevRepIds.join(',');
      alive.sort(function (a, b) {
        var sa = a.stats.charisma + a.stats.willpower + (a.lifeStage === LIFE_STAGES.ELDER ? Spec.lifecycle.elderCharismaBonus : 0);
        var sb = b.stats.charisma + b.stats.willpower + (b.lifeStage === LIFE_STAGES.ELDER ? Spec.lifecycle.elderCharismaBonus : 0);
        return sb - sa;
      });
      var repCount = Math.min(Spec.regimes.REPUBLIC.representativeCount, alive.length);
      state.representativeIds = alive.slice(0, repCount).map(function (v) { return v.id; });
      state.leaderId = state.representativeIds[0] || null;
      state.nextElectionDay = state.day + Spec.regimes.REPUBLIC.electionIntervalDays;
      if (state.day > 0 && prevRepIds.length > 0 && state.representativeIds[0]) {
        var topRep = getVillagerById(state, state.representativeIds[0]);
        for (var pr = 0; pr < prevRepIds.length; pr++) {
          var lostId = prevRepIds[pr];
          if (state.representativeIds.indexOf(lostId) !== -1) continue;
          var ousted = getVillagerById(state, lostId);
          if (ousted && ousted.alive && topRep && topRep.id !== ousted.id) {
            var eRel = clamp((ousted.relationships[topRep.id] || 0) - 15, -100, 100);
            ousted.relationships[topRep.id] = eRel;
            topRep.relationships[ousted.id] = eRel;
            applyStressDelta(ousted, 12, 1.0);
            ousted.lastGrievance = '의회 낙선·알력';
          }
        }
      }
      if ((state.day > 0 || state.logs.length > 0) && state.representativeIds.length > 0 && state.representativeIds.join(',') !== prevReps) {
        addLog(state, 'LEADER', '🏛 의회 선출: ' + alive.slice(0, repCount).map(function (r) { return r.name; }).join(', '), state.mainCampZone);
      }
    } else {
      state.leaderId = null;
      state.representativeIds = [];
    }
  }

  function getOfficeCharismaBonus(state, v) {
    if (!state || !v) return 0;
    var rSpec = Spec.regimes[state.regime];
    if (!rSpec) return 0;
    if (state.regime === REGIME_TYPES.AUTOCRACY && v.id === state.leaderId) {
      return rSpec.leaderCharismaBonus || 0;
    }
    if (state.regime === REGIME_TYPES.REPUBLIC && Array.isArray(state.representativeIds) && state.representativeIds.indexOf(v.id) !== -1) {
      return rSpec.repCharismaBonus || 0;
    }
    return 0;
  }

  function josa(word, pair) {
    var w = String(word || '');
    if (!w) return '';
    var code = w.charCodeAt(w.length - 1);
    var hasBatchim = code >= 0xAC00 && code <= 0xD7A3 && ((code - 0xAC00) % 28 !== 0);
    var parts = String(pair || '이/가').split('/');
    return w + (hasBatchim ? parts[0] : (parts[1] || parts[0]));
  }

  function computeCivicScore(v) {
    if (!v) return 50;
    var cfg = (Spec.vNext4 && Spec.vNext4.civicSystem) || {};
    var baseMap = cfg.dispositionBase || { CONFORMIST: 75, SURVIVALIST: 65, SETTLER: 58, ESCAPIST: 42, REBELLIOUS: 22 };
    var score = typeof baseMap[v.disposition] === 'number' ? baseMap[v.disposition] : 50;
    score += ((v.faith || 50) - 50) * 0.25;
    score -= Math.max(0, (v.stress || 0) - 40) * 0.22;
    score += ((v.humanity || 50) - 50) * 0.15;
    if (hasTrait(v, 'EMPATH') || hasTrait(v, 'WORKAHOLIC') || hasTrait(v, 'SOCIABLE')) score += 10;
    if (hasTrait(v, 'LONER') || hasTrait(v, 'COLD_BLOODED') || hasTrait(v, 'HOSTILE')) score -= 12;
    return clamp(Math.round(score), 0, 100);
  }

  function getRegimeCharisma(state) {
    if (!state) return 10;
    if (state.regime === REGIME_TYPES.AUTOCRACY) {
      var ldr = state.leaderId ? getVillagerById(state, state.leaderId) : null;
      return ldr && ldr.alive ? getEffectiveCharisma(state, ldr) : 8;
    }
    if (state.regime === REGIME_TYPES.REPUBLIC) {
      var reps = (state.representativeIds || []).map(function (id) { return getVillagerById(state, id); }).filter(function (v) { return v && v.alive; });
      if (reps.length === 0) return 10;
      var sum = 0;
      for (var i = 0; i < reps.length; i++) sum += getEffectiveCharisma(state, reps[i]);
      return Math.round(sum / reps.length);
    }
    return 12;
  }

  function getEffectiveCharisma(state, v) {
    return clamp(v.stats.charisma + getOfficeCharismaBonus(state, v), INVARIANTS.CORE_STAT_MIN, INVARIANTS.CORE_STAT_MAX);
  }

  /**
   * 초기 게임 상태 생성
   * @param {string} regime
   * @param {function(): number} rng
   * @param {{ maleCount?: number }} [opts]
   */
  function createInitialState(regime, rng, opts) {
    var r = safeRng(rng);
    var selectedRegime = REGIME_TYPES[regime] ? regime : REGIME_TYPES.DEMOCRACY;
    var sg = Spec.survivorGeneration;
    var initRes = {};
    for (var i = 0; i < RESOURCE_KEYS.length; i++) {
      initRes[RESOURCE_KEYS[i]] = Spec.initialResources[RESOURCE_KEYS[i]] || 0;
    }

    var state = {
      day: 0,
      phase: regime ? GAME_PHASES.PLAYING : GAME_PHASES.REGIME_SELECT,
      regime: selectedRegime,
      civStage: CIVILIZATION_STAGES.SURVIVAL_DAWN,
      mainCampZone: sg.initialMainCampZone,
      unlockedZones: sg.initialUnlockedZones.slice(),
      endlessMode: false,
      collectiveMadness: 0,
      prestige: 0,
      lastRegimeReformDay: -99,
      achievedEndings: [],
      activeWeather: WEATHER_TYPES.CLEAR,
      weatherDaysLeft: 0,
      lastIncidentDay: 0,
      incidentCooldowns: {},
      activeIncident: null,
      epidemicPolicy: 'NONE',
      speed: 1,
      marriageLaw: Spec.relationship.initialMarriageLaw || 'OPEN',
      resources: initRes,
      campfire: Spec.survival.initialCampfire,
      divinePower: Spec.survival.initialDivinePower,
      craftPower: (Spec.crafting && Spec.crafting.craftPower && Spec.crafting.craftPower.initial) || 10,
      storages: (Spec.storageSystem && Array.isArray(Spec.storageSystem.facilities) ? Spec.storageSystem.facilities : []).map(function (f) {
        return {
          id: f.id,
          name: f.name,
          zone: f.zone,
          x: f.x,
          y: f.y,
          spriteKey: f.spriteKey,
          maxHp: f.maxHp,
          hp: 0,
          unlockCondition: f.unlockCondition,
          built: false,
          buildProgress: 0,
          destroyed: false,
          lastDamagedDay: -99,
          capacities: Object.assign({}, f.capacities)
        };
      }),
      lastTyphoonStrikeSeq: 0,
      earlyMilestones: {
        fireLit: false,
        fireAttempts: 0,
        fireLitDay: null,
        fireStarterName: null,
        fireStarterDex: 0,
        shelterBuilt: false,
        shelterProgress: 0,
        shelterCollapses: 0,
        shelterFailCount: 0,
        shelterBuiltDay: null,
        shelterBuilderName: null,
        shelterBuilderDex: 0,
        wildernessSkill: 0,
        mishapCount: 0,
        lastMilestoneSeq: 0
      },
      nextVoteDay: Spec.votingRules.firstVoteDay,
      nextElectionDay: Spec.regimes.REPUBLIC.electionIntervalDays,
      leaderId: null,
      representativeIds: [],
      priorityBranch: TECH_BRANCHES.RAFT,
      tech: {
        RAFT: { stage: 0, workProgress: 0, completed: false },
        PALACE: { stage: 0, workProgress: 0, completed: false }
      },
      discoveredRecipes: [],
      craftedVault: {},
      villagers: [],
      activeVote: null,
      pendingBirth: null,
      pendingFuneral: null,
      pendingNewEraRegime: false,
      pendingTigerHunt: false,
      lastTigerEncounterDay: 0,
      forestClosedThroughDay: 0,
      rebelTribe: {
        founded: false,
        dayFounded: 0,
        regime: REGIME_TYPES.AUTOCRACY,
        diplomacy: DIPLOMACY_STATES.HOSTILE,
        resources: { food: 18, water: (Spec.vNext4 && Spec.vNext4.rebelTribe.initialWater) || 24, wood: 10, weapons: 0 },
        techBranch: TECH_BRANCHES.PALACE,
        techProgress: 0,
        secretPlotCount: 0,
        lastIntelDay: 0,
        lastTradeDay: -99
      },
      hygiene: {
        foodWaste: 0,
        pestLevel: 0,
        waterPurity: (Spec.vNext4 && Spec.vNext4.preservation.initialWaterPurity) || 95
      },
      foodFreshness: (Spec.vNext4 && Spec.vNext4.preservation.initialFoodFreshness) || 92,
      preservationTechs: [],
      spoilageDeaths: 0,
      ecosystem: {
        forest: (Spec.vNext4 && Spec.vNext4.ecosystem.initial.forest) || 100,
        forage: (Spec.vNext4 && Spec.vNext4.ecosystem.initial.forage) || 100,
        herbivores: (Spec.vNext4 && Spec.vNext4.ecosystem.initial.herbivores) || 100,
        predators: (Spec.vNext4 && Spec.vNext4.ecosystem.initial.predators) || 100,
        fishStock: (Spec.vNext4 && Spec.vNext4.ecosystem.initial.fishStock) || 100,
        forestTier: 'NEAR',
        forageTier: 'NEAR',
        marineFishingActive: false,
        irrigationActive: false
      },
      primaryIndustry: {
        farmPlots: 0,
        cropProgress: 0,
        soilFertility: 90,
        totalHarvests: 0,
        lastHarvestDay: -99,
        lastHarvestAmount: 0
      },
      taboos: [],
      overrideHistoryDays: [],
      totalOverrides: 0,
      lowFaithDays: 0,
      endlessRescueCount: 0,
      castawayReputation: (Spec.vNext4 && Spec.vNext4.castawaySystem && Spec.vNext4.castawaySystem.initialReputation) || 65,
      castawayPolicy: 'OPEN',
      resistanceWeaponProgress: 0,
      civilWar: {
        active: false,
        dayStarted: 0,
        skirmishCount: 0,
        loyalistCasualties: 0,
        rebelCasualties: 0
      },
      lastCombat: null,
      godPowerCooldowns: {},
      activeModifiers: {},
      ending: null,
      endingReason: null,
      endingLegend: null,
      activeOutbreaks: {},
      diseaseChronicle: [],
      nextOutbreakSeq: 1,
      diagnostics: {
        dailySnapshots: [],
        relationEvents: []
      },
      logs: [],
      logSeq: 0,
      lastNotice: null,
      noticeSeq: 0,
      nextVillagerSeq: 1,
      totalBirths: 0,
      totalDeaths: 0,
      lastBirthDay: -99,
      pendingDefectorReturn: null,
      lastDefectorRequestDay: -99,
      raftReady: false,
      raftLaunchPrompted: false,
      agendaCooldowns: {},
      proposedAgendas: [],
      passedAgendaOptions: {},
      romanceNotifiedPairs: {}
    };

    var totalInit = sg.initialCount || (sg.maleCount + sg.femaleCount);
    var initMales = (opts && typeof opts.maleCount === 'number')
      ? clamp(Math.round(opts.maleCount), 0, totalInit)
      : sg.maleCount;
    var initFemales = totalInit - initMales;

    for (var m = 0; m < initMales; m++) {
      state.villagers.push(createVillager(state, { sex: 'M', zone: sg.initialZone, role: ROLE_TYPES.UNASSIGNED }, r));
    }
    for (var f = 0; f < initFemales; f++) {
      state.villagers.push(createVillager(state, { sex: 'F', zone: sg.initialZone, role: ROLE_TYPES.UNASSIGNED }, r));
    }
    for (var vi = 0; vi < state.villagers.length; vi++) {
      initRelationshipsFor(state, state.villagers[vi], r);
    }

    updatePoliticalLeadership(state);
    addLog(state, 'START', '난파 해변에 문명인 10명이 떠밀려 왔습니다. 불도 지붕도 없는 맨손 상태에서 살아남아야 합니다.', ZONES.COAST);
    clampAllState(state);
    return state;
  }

  function clampAllState(state) {
    state.campfire = clamp(state.campfire, 0, 100);
    state.divinePower = clamp(state.divinePower, 0, 100);
    state.craftPower = clamp(Math.round((state.craftPower === undefined ? 10 : state.craftPower) * 10) / 10, 0, 100);
    if (state.weatherDaysLeft < 0 || !Number.isFinite(state.weatherDaysLeft)) state.weatherDaysLeft = 0;
    state.collectiveMadness = clamp(state.collectiveMadness || 0, 0, 100);
    if (typeof state.castawayReputation === 'number') state.castawayReputation = clamp(Math.round(state.castawayReputation * 10) / 10, 0, 100);
    if (typeof state.foodFreshness === 'number') state.foodFreshness = clamp(Math.round(state.foodFreshness * 10) / 10, 0, 100);
    if (state.hygiene && typeof state.hygiene === 'object') {
      state.hygiene.foodWaste = clamp(Math.round((state.hygiene.foodWaste || 0) * 10) / 10, 0, 100);
      state.hygiene.pestLevel = clamp(Math.round((state.hygiene.pestLevel || 0) * 10) / 10, 0, 100);
      state.hygiene.waterPurity = clamp(Math.round((state.hygiene.waterPurity === undefined ? 95 : state.hygiene.waterPurity) * 10) / 10, 0, 100);
    }
    if (state.ecosystem && typeof state.ecosystem === 'object') {
      state.ecosystem.forest = clamp(Math.round((state.ecosystem.forest === undefined ? 100 : state.ecosystem.forest) * 10) / 10, 0, 100);
      state.ecosystem.forage = clamp(Math.round((state.ecosystem.forage === undefined ? 100 : state.ecosystem.forage) * 10) / 10, 0, 100);
      state.ecosystem.herbivores = clamp(Math.round((state.ecosystem.herbivores === undefined ? 100 : state.ecosystem.herbivores) * 10) / 10, 0, 100);
      state.ecosystem.predators = clamp(Math.round((state.ecosystem.predators === undefined ? 100 : state.ecosystem.predators) * 10) / 10, 0, 100);
      state.ecosystem.fishStock = clamp(Math.round((state.ecosystem.fishStock === undefined ? 100 : state.ecosystem.fishStock) * 10) / 10, 0, 100);
    }
    if (state.primaryIndustry && typeof state.primaryIndustry === 'object') {
      state.primaryIndustry.farmPlots = clamp(Math.floor(state.primaryIndustry.farmPlots || 0), 0, 3);
      state.primaryIndustry.cropProgress = clamp(Math.round((state.primaryIndustry.cropProgress || 0) * 10) / 10, 0, 100);
      state.primaryIndustry.soilFertility = clamp(Math.round((state.primaryIndustry.soilFertility === undefined ? 90 : state.primaryIndustry.soilFertility) * 10) / 10, 0, 100);
    }
    if (state.rebelTribe && state.rebelTribe.resources) {
      state.rebelTribe.resources.food = Math.max(0, Math.round((state.rebelTribe.resources.food || 0) * 10) / 10);
      state.rebelTribe.resources.water = Math.max(0, Math.round((state.rebelTribe.resources.water === undefined ? 20 : state.rebelTribe.resources.water) * 10) / 10);
      state.rebelTribe.resources.wood = Math.max(0, Math.round((state.rebelTribe.resources.wood || 0) * 10) / 10);
      state.rebelTribe.resources.weapons = Math.max(0, Math.round((state.rebelTribe.resources.weapons || 0) * 10) / 10);
    }
    if (state.craftedVault && typeof state.craftedVault === 'object') {
      var vkList = Object.keys(state.craftedVault);
      for (var vki = 0; vki < vkList.length; vki++) {
        var vkey = vkList[vki];
        var vqty = Math.floor(Number(state.craftedVault[vkey]) || 0);
        if (vqty <= 0) delete state.craftedVault[vkey];
        else state.craftedVault[vkey] = vqty;
      }
    } else {
      state.craftedVault = {};
    }
    for (var i = 0; i < RESOURCE_KEYS.length; i++) {
      var rk = RESOURCE_KEYS[i];
      state.resources[rk] = Math.max(0, Number.isFinite(state.resources[rk]) ? Math.round(state.resources[rk] * 100) / 100 : 0);
    }
    for (var v = 0; v < state.villagers.length; v++) {
      var p = state.villagers[v];
      p.stats.strength = clamp(Math.round(p.stats.strength), 1, 20);
      p.stats.dexterity = clamp(Math.round(p.stats.dexterity), 1, 20);
      p.stats.charisma = clamp(Math.round(p.stats.charisma), 1, 20);
      p.stats.willpower = clamp(Math.round(p.stats.willpower), 1, 20);
      p.health = clamp(Math.round(p.health * 10) / 10, p.alive ? -p.stats.willpower : -100, 100);
      p.hunger = clamp(Math.round(p.hunger * 10) / 10, 0, 100);
      p.thirst = clamp(Math.round(p.thirst * 10) / 10, 0, 100);
      p.fatigue = clamp(Math.round(p.fatigue * 10) / 10, 0, 100);
      p.faith = clamp(Math.round(p.faith * 10) / 10, 0, 100);
      p.stress = clamp(Math.round(p.stress * 10) / 10, 0, 100);
      p.humanity = clamp(Math.round(p.humanity * 10) / 10, -100, 100);
      p.affinity = clamp(Math.round(p.affinity * 10) / 10, 0, 100);
      var rKeys = Object.keys(p.relationships);
      for (var rk2 = 0; rk2 < rKeys.length; rk2++) {
        p.relationships[rKeys[rk2]] = clamp(Math.round(p.relationships[rKeys[rk2]]), -100, 100);
      }
      if (p.inventory.length > INVARIANTS.MAX_INVENTORY_SLOTS) {
        p.inventory.length = INVARIANTS.MAX_INVENTORY_SLOTS;
      }
      for (var inv = 0; inv < p.inventory.length; inv++) {
        p.inventory[inv].qty = Math.max(0, Math.round(p.inventory[inv].qty));
      }
    }
  }

  function isTechStageGateMet(state, stageObj) {
    if (!stageObj || !stageObj.requiredAgendaId) return true;
    var proposed = Array.isArray(state.proposedAgendas) ? state.proposedAgendas : [];
    var passed = state.passedAgendaOptions || {};
    if (stageObj.requiredOptionId) {
      return passed[stageObj.requiredAgendaId] === stageObj.requiredOptionId;
    }
    return proposed.indexOf(stageObj.requiredAgendaId) !== -1;
  }

  function addTechWork(state, branchId, amount) {
    var tree = Spec.techTrees[branchId];
    var branchState = state.tech[branchId];
    if (!tree || !branchState || branchState.completed) return;
    if (amount < 0) {
      branchState.workProgress = Math.max(0, branchState.workProgress + amount);
      return;
    }
    var curStage = tree.stages[branchState.stage];
    if (!curStage) return;

    var gateMet = isTechStageGateMet(state, curStage);

    // 자원이 부족해도 부분 작업량은 누적 가능, 완공 시 게이트+자원 모두 필요
    var canAfford = true;
    var costEntries = Object.entries(curStage.cost);
    for (var i = 0; i < costEntries.length; i++) {
      var k = costEntries[i][0];
      var need = costEntries[i][1];
      if ((state.resources[k] || 0) < need) {
        canAfford = false;
        break;
      }
    }

    branchState.workProgress += amount;
    var cap = (canAfford && gateMet) ? curStage.workRequired + 1000 : curStage.workRequired * 0.9;
    if (branchState.workProgress > cap) branchState.workProgress = cap;

    if (canAfford && gateMet && branchState.workProgress >= curStage.workRequired) {
      for (var j = 0; j < costEntries.length; j++) {
        var ck = costEntries[j][0];
        state.resources[ck] = Math.max(0, state.resources[ck] - costEntries[j][1]);
      }
      branchState.workProgress = 0;
      branchState.stage += 1;
      addLog(state, 'TECH', tree.label + ' ' + branchState.stage + '단계 완공: ' + curStage.name, tree.zone);

      // 단계 효과 적용
      var eff = curStage.effects || {};
      var alive = getAliveVillagers(state);
      for (var vi = 0; vi < alive.length; vi++) {
        var p = alive[vi];
        if (eff.settlerStress && p.faction === FACTION_TYPES.SETTLER) applyStressDelta(p, eff.settlerStress, 1.0);
        if (eff.escapistStress && p.faction === FACTION_TYPES.ESCAPIST) applyStressDelta(p, eff.escapistStress, 1.0);
        if (eff.rebelStress && (p.disposition === DISPOSITION_TYPES.REBELLIOUS || p.faction === FACTION_TYPES.RESISTANCE)) {
          applyStressDelta(p, eff.rebelStress, 1.0);
        }
        if (branchId === TECH_BRANCHES.PALACE && branchState.stage >= 2 && p.tribe !== TRIBE_TYPES.REBEL_TRIBE && p.lifeStage !== LIFE_STAGES.CHILD) {
          if (p.faction === FACTION_TYPES.ESCAPIST || p.disposition === DISPOSITION_TYPES.ESCAPIST) {
            p.ideology = clamp((p.ideology || 0) - 6, -100, 100);
            p.faith = clamp(p.faith - 6, 0, 100);
            p.lastGrievance = '왕궁 강행 반발';
          } else if (p.disposition === DISPOSITION_TYPES.REBELLIOUS) {
            p.faith = clamp(p.faith - 6, 0, 100);
            p.lastGrievance = '왕궁 강행 반발';
          }
        }
        if (eff.loyalistFaith && p.faction === FACTION_TYPES.LOYALIST) p.faith = clamp(p.faith + eff.loyalistFaith, 0, 100);
      }

      if (branchState.stage >= tree.stages.length) {
        branchState.completed = true;
        if (branchId === TECH_BRANCHES.RAFT) {
          state.raftReady = true;
          if (!state.raftLaunchPrompted) {
            state.raftLaunchPrompted = true;
            state.phase = GAME_PHASES.PAUSED_RAFT_LAUNCH;
            addLog(state, 'TECH', '⛵ 대형 뗏목이 완성되었습니다! 지금 출항할지 선택하세요.', ZONES.COAST);
          }
        } else {
          triggerEnding(state, tree.ending, Spec.endings[tree.ending].description);
        }
      }
    }
  }

  function recordDailySnapshot(state) {
    if (!state.diagnostics) state.diagnostics = { dailySnapshots: [], relationEvents: [] };
    if (!Array.isArray(state.diagnostics.dailySnapshots)) state.diagnostics.dailySnapshots = [];
    var alive = getAliveVillagers(state);
    var males = 0, females = 0, stressSum = 0, faithSum = 0, hpSum = 0, rebels = 0;
    for (var i = 0; i < alive.length; i++) {
      var v = alive[i];
      if (v.sex === 'F') females += 1;
      else males += 1;
      stressSum += v.stress;
      faithSum += v.faith;
      hpSum += v.health;
      if (v.faction === FACTION_TYPES.RESISTANCE) rebels += 1;
    }
    var n = Math.max(1, alive.length);
    var snaps = state.diagnostics.dailySnapshots;
    if (snaps.length > 0 && snaps[snaps.length - 1].day === state.day) {
      snaps.pop();
    }
    snaps.push({
      day: state.day,
      alive: alive.length,
      males: males,
      females: females,
      food: Math.round(state.resources.food * 10) / 10,
      water: Math.round(state.resources.water * 10) / 10,
      wood: Math.round(state.resources.wood * 10) / 10,
      stone: Math.round(state.resources.stone * 10) / 10,
      campfire: Math.round(state.campfire),
      avgStress: Math.round(stressSum / n),
      avgFaith: Math.round(faithSum / n),
      avgHealth: Math.round(hpSum / n),
      civStage: state.civStage,
      weather: state.activeWeather,
      activeWar: Boolean(state.civilWar && state.civilWar.active),
      rebels: rebels
    });
    if (snaps.length > 200) snaps.shift();
  }

  function recordRelationEvent(state, a, b, kind, reason, score) {
    if (!state.diagnostics) state.diagnostics = { dailySnapshots: [], relationEvents: [] };
    if (!Array.isArray(state.diagnostics.relationEvents)) state.diagnostics.relationEvents = [];
    var evs = state.diagnostics.relationEvents;
    evs.push({
      day: state.day,
      a: a ? a.name : '',
      b: b ? b.name : '',
      kind: kind,
      reason: reason || '',
      score: Math.round(score || 0)
    });
    if (evs.length > 300) evs.shift();
  }

  function computeSurvivalLegendEpilogue(state) {
    var alive = getAliveVillagers(state);
    var n = alive.length;
    var females = 0, males = 0, elders = 0, maxGen = 1;
    for (var i = 0; i < alive.length; i++) {
      var v = alive[i];
      if (v.sex === 'F') females += 1;
      else males += 1;
      if (v.lifeStage === LIFE_STAGES.ELDER) elders += 1;
      if ((v.generation || 1) > maxGen) maxGen = v.generation || 1;
    }
    var korNums = ['', '외', '쌍', '삼', '사', '오'];
    var kWord = (n >= 1 && n <= 5) ? korNums[n] : (n + '인의 ');
    if (n === 3 && females === 3 && elders === 3) {
      return { title: '전설의 삼할멈', subtitle: '할머니가 될 때까지 자급자족으로 섬을 지켜낸 전설의 세 여인' };
    }
    if (n >= 2 && females === n && elders === n) {
      return { title: '전설의 ' + kWord + '할멈', subtitle: '백발이 되도록 서로를 의지하며 120일을 살아낸 여인들' };
    }
    if (n >= 2 && males === n && elders === n) {
      return { title: '전설의 ' + kWord + '영감', subtitle: '거친 세월을 이겨내고 백발이 된 섬의 노장들' };
    }
    if (n === 1 && females === 1 && elders === 1) {
      return { title: '무인도의 전설 할멈', subtitle: '홀로 120일을 버텨내며 섬의 주인이 된 최후의 할머니' };
    }
    if (n === 1 && males === 1 && elders === 1) {
      return { title: '무인도의 전설 영감', subtitle: '홀로 120일을 버텨내며 섬의 주인이 된 최후의 할아버지' };
    }
    if (n === 1) {
      return { title: '섬의 마지막 전설', subtitle: '끝내 홀로 남아 120일을 자급자족한 최후의 생존자' };
    }
    if (elders === n && n >= 2) {
      return { title: '황혼의 전설들', subtitle: '백발이 될 때까지 자급자족으로 섬을 지킨 노장들' };
    }
    if (females === n && n >= 2) {
      return { title: '아마존의 전설', subtitle: '서로를 의지하며 120일을 자급자족한 여인들의 섬' };
    }
    if (males === n && n >= 2) {
      return { title: '강철의 형제들', subtitle: '거친 파도 속 120일을 버텨낸 사내들의 섬' };
    }
    if (maxGen >= 3) {
      return { title: '삼대(三代)의 낙원', subtitle: '세대가 이어지며 무인도에 뿌리내린 새로운 부족' };
    }
    if (maxGen === 2) {
      return { title: '두 세대의 보금자리', subtitle: '다음 세대에게 불씨를 물려준 자급자족 공동체' };
    }
    return { title: '120일의 자급자족 전설', subtitle: '탈출도 왕궁도 없었지만, 끝내 살아남아 섬의 주인이 되었다' };
  }

  function triggerEnding(state, endingId, reason, forceShow) {
    if (!forceShow && state.achievedEndings.indexOf(endingId) !== -1 && state.endlessMode) {
      return;
    }
    if (state.achievedEndings.indexOf(endingId) === -1) {
      state.achievedEndings.push(endingId);
    }
    state.ending = endingId;
    state.endingReason = reason;
    if (endingId === ENDING_TYPES.ENDING_SURVIVAL_LEGEND && !state.endingLegend) {
      state.endingLegend = computeSurvivalLegendEpilogue(state);
    }
    state.phase = GAME_PHASES.ENDED;
    state.speed = 0;
    recordDailySnapshot(state);
    var endTitle = (endingId === ENDING_TYPES.ENDING_SURVIVAL_LEGEND && state.endingLegend)
      ? state.endingLegend.title
      : Spec.endings[endingId].title;
    var endSub = (endingId === ENDING_TYPES.ENDING_SURVIVAL_LEGEND && state.endingLegend)
      ? state.endingLegend.subtitle
      : Spec.endings[endingId].subtitle;
    addLog(state, 'ENDING', endTitle + ' — ' + endSub, null);
  }

  function checkAndAdvanceCivStage(state) {
    var maxTech = Math.max(state.tech.RAFT.stage, state.tech.PALACE.stage);
    var curIdx = STAGE_ORDER.indexOf(state.civStage);
    var targetIdx = curIdx;
    for (var i = curIdx + 1; i < STAGE_ORDER.length; i++) {
      var stSpec = Spec.civilizationStages[STAGE_ORDER[i]];
      var earliest = typeof stSpec.earliestDay === 'number' ? stSpec.earliestDay : stSpec.minDay;
      if (state.day >= stSpec.minDay || (state.day >= earliest && maxTech >= stSpec.minTechStage)) {
        targetIdx = i;
      }
    }
    if (targetIdx > curIdx) {
      for (var s = curIdx + 1; s <= targetIdx; s++) {
        var nextId = STAGE_ORDER[s];
        var ns = Spec.civilizationStages[nextId];
        state.civStage = nextId;
        if (Array.isArray(ns.unlocksZones)) {
          for (var u = 0; u < ns.unlocksZones.length; u++) {
            if (state.unlockedZones.indexOf(ns.unlocksZones[u]) === -1) {
              state.unlockedZones.push(ns.unlocksZones[u]);
            }
          }
        }
        if (ns.setsMainCampZone && state.unlockedZones.indexOf(ns.setsMainCampZone) !== -1) {
          state.mainCampZone = ns.setsMainCampZone;
        }
        addLog(state, 'ERA', ns.label + ' 진입', state.mainCampZone);
        if (nextId === CIVILIZATION_STAGES.SETTLEMENT_FORK) {
          addLog(state, 'GUIDE', '🏔 고지대 채석장 해금! 채석꾼이 석재를 캐고 2단계 건설·석기 제작이 열립니다.', ZONES.HIGHLAND);
        } else if (nextId === CIVILIZATION_STAGES.FACTION_ERA) {
          addLog(state, 'GUIDE', '⚔ 세력화 진입 — 우측 동굴 은신처가 열렸습니다.', ZONES.HIDEOUT);
        }

        // 2단계 진입 시 파벌 분열 활성화
        if (ns.factionSplitEnabled) {
          var alive = getAliveVillagers(state);
          for (var vi = 0; vi < alive.length; vi++) {
            var p = alive[vi];
            if (p.faction === FACTION_TYPES.NEUTRAL && !p.isFeral) {
              if (p.disposition === DISPOSITION_TYPES.ESCAPIST) p.faction = FACTION_TYPES.ESCAPIST;
              else if (p.disposition === DISPOSITION_TYPES.SETTLER) p.faction = FACTION_TYPES.SETTLER;
              else if (p.disposition === DISPOSITION_TYPES.CONFORMIST && p.faith >= 55) p.faction = FACTION_TYPES.LOYALIST;
            }
            if (!p.isFeral && p.faction !== FACTION_TYPES.RESISTANCE) {
              var rz = resolveZoneForRole(state, p.role);
              p.zone = rz;
            }
          }
        }
      }
    }
  }

  function autoAssignRoles(state, rng) {
    var civicCfg = (Spec.vNext4 && Spec.vNext4.civicSystem) || { civicThreshold: 55, woodSurplusThreshold: 90, rebalanceIntervalDays: 5 };
    var colonyAlive = getAliveVillagers(state).filter(function (x) { return x.tribe !== TRIBE_TYPES.REBEL_TRIBE; });
    var roleCounts = {};
    var allRoles = Object.values(ROLE_TYPES);
    for (var ri = 0; ri < allRoles.length; ri++) roleCounts[allRoles[ri]] = 0;
    for (var i = 0; i < colonyAlive.length; i++) {
      roleCounts[colonyAlive[i].role] = (roleCounts[colonyAlive[i].role] || 0) + 1;
    }

    var threshold = Spec.survivorGeneration.autoAssignRoleAfterDays;
    var woodSurplus = state.resources.wood >= (civicCfg.woodSurplusThreshold || 90);
    var needWater = state.resources.water < colonyAlive.length * 4 || (roleCounts[ROLE_TYPES.WATER_BEARER] || 0) < 2;
    var needFood = state.resources.food < colonyAlive.length * 4 || (roleCounts[ROLE_TYPES.FORAGER] || 0) < 2;
    var needCrafter = Array.isArray(state.storages) && state.storages.some(function (storage) { return !storage.built && storage.unlockCondition === 'INITIAL'; });

    for (var j = 0; j < colonyAlive.length; j++) {
      var v = colonyAlive[j];
      if (v.lifeStage === LIFE_STAGES.CHILD || v.isFeral || v.faction === FACTION_TYPES.RESISTANCE) continue;
      if (v.role !== ROLE_TYPES.UNASSIGNED) continue;
      v.daysUnassigned += 1;
      var urgent = state.resources.food < 24 || state.resources.water < 24 || (v.generation || 1) >= 2;
      if (v.daysUnassigned < threshold && !urgent) continue;

      var civic = computeCivicScore(v);
      var isCivicMinded = civic >= (civicCfg.civicThreshold || 55);
      var aff = Spec.survivorGeneration.dispositionRoleAffinity[v.disposition] || [ROLE_TYPES.FORAGER, ROLE_TYPES.WATER_BEARER];
      var bestRole = aff[0];
      var bestScore = -999;
      var candidates = [ROLE_TYPES.FORAGER, ROLE_TYPES.WATER_BEARER, ROLE_TYPES.WOODCUTTER, ROLE_TYPES.MINER, ROLE_TYPES.BUILDER, ROLE_TYPES.CRAFTER, ROLE_TYPES.PEACEKEEPER];
      for (var c = 0; c < candidates.length; c++) {
        var rId = candidates[c];
        if (rId === ROLE_TYPES.MINER && state.unlockedZones.indexOf(ZONES.HIGHLAND) === -1) continue;
        var score = rng() * 2;
        if (aff.indexOf(rId) !== -1) score += isCivicMinded ? 4 : 8;
        if (isCivicMinded) {
          if (rId === ROLE_TYPES.WATER_BEARER && needWater) score += 14;
          if (rId === ROLE_TYPES.FORAGER && needFood) score += 12;
          if (rId === ROLE_TYPES.WOODCUTTER && woodSurplus) score -= 12;
        } else {
          if (rId === ROLE_TYPES.WATER_BEARER && state.resources.water < 18) score += 5;
          if (rId === ROLE_TYPES.FORAGER && state.resources.food < 18) score += 5;
          if (rId === ROLE_TYPES.WOODCUTTER && woodSurplus) score -= 3;
        }
        if (rId === ROLE_TYPES.WOODCUTTER && state.resources.wood < 22) score += 7;
        if (rId === ROLE_TYPES.BUILDER && state.resources.wood >= 20) score += 4;
        if (rId === ROLE_TYPES.CRAFTER && needCrafter && roleCounts[ROLE_TYPES.CRAFTER] === 0) score += 18;
        var pStat = Spec.roles[rId].primaryStat;
        if (pStat && typeof v.stats[pStat] === 'number') score += v.stats[pStat] * (isCivicMinded ? 0.2 : 0.4);
        score -= (roleCounts[rId] || 0) * 2.8;
        if (score > bestScore) {
          bestScore = score;
          bestRole = rId;
        }
      }
      v.role = bestRole;
      v.zone = resolveZoneForRole(state, bestRole);
      var pos = scatterInZone(rng, v.zone);
      v.x = pos.x;
      v.y = pos.y;
      roleCounts[bestRole] = (roleCounts[bestRole] || 0) + 1;
      addLog(state, 'ROLE', josa(v.name, '이/가') + ' 스스로 ' + Spec.roles[bestRole].label + ' 역할을 맡았습니다.', v.zone);
    }

    // 자발적 역할 전환: 목재 과잉 + 식수/식량 부족 시 공동체 지향 벌목꾼 1명 재배치
    var interval = civicCfg.rebalanceIntervalDays || 5;
    if (state.day > 0 && state.day % interval === 0) {
      if (woodSurplus && (state.resources.water < 25 || state.resources.food < 25)) {
        var targetRole = state.resources.water <= state.resources.food ? ROLE_TYPES.WATER_BEARER : ROLE_TYPES.FORAGER;
        var donor = colonyAlive.find(function (u) {
          return u.lifeStage !== LIFE_STAGES.CHILD && !u.isFeral && u.faction !== FACTION_TYPES.RESISTANCE
            && u.role === ROLE_TYPES.WOODCUTTER && computeCivicScore(u) >= (civicCfg.civicThreshold || 55);
        });
        if (donor) {
          donor.role = targetRole;
          donor.zone = resolveZoneForRole(state, targetRole);
          var dPos = scatterInZone(rng, donor.zone);
          donor.x = dPos.x;
          donor.y = dPos.y;
          addLog(state, 'ROLE', josa(donor.name, '이/가') + ' 공동체를 위해 스스로 ' + Spec.roles[targetRole].label + ' 역할로 전환했습니다.', donor.zone);
        }
      } else if ((state.resources.wood < 8 || state.campfire < 20) && (roleCounts[ROLE_TYPES.WOODCUTTER] || 0) === 0) {
        var eligibleWood = colonyAlive.filter(function (u) {
          return u.lifeStage !== LIFE_STAGES.CHILD && !u.isFeral && u.faction !== FACTION_TYPES.RESISTANCE
            && u.role !== ROLE_TYPES.WOODCUTTER && u.role !== ROLE_TYPES.UNASSIGNED;
        });
        var woodDonor = eligibleWood.find(function (u) { return (roleCounts[u.role] || 0) >= 2; })
          || eligibleWood.find(function (u) { return u.role === ROLE_TYPES.MINER || u.role === ROLE_TYPES.CRAFTER || u.role === ROLE_TYPES.BUILDER; })
          || eligibleWood[0];
        if (woodDonor) {
          roleCounts[woodDonor.role] = Math.max(0, (roleCounts[woodDonor.role] || 0) - 1);
          woodDonor.role = ROLE_TYPES.WOODCUTTER;
          woodDonor.zone = resolveZoneForRole(state, ROLE_TYPES.WOODCUTTER);
          var wPos = scatterInZone(rng, woodDonor.zone);
          woodDonor.x = wPos.x;
          woodDonor.y = wPos.y;
          roleCounts[ROLE_TYPES.WOODCUTTER] = (roleCounts[ROLE_TYPES.WOODCUTTER] || 0) + 1;
          addLog(state, 'ROLE', josa(woodDonor.name, '이/가') + ' 꺼져가는 모닥불을 위해 스스로 벌목꾼 역할로 전환했습니다.', woodDonor.zone);
        }
      } else if (state.resources.wood >= 30 && state.resources.food >= 20 && state.resources.water >= 20 && (roleCounts[ROLE_TYPES.BUILDER] || 0) === 0) {
        var eligibleBuild = colonyAlive.filter(function (u) {
          return u.lifeStage !== LIFE_STAGES.CHILD && !u.isFeral && u.faction !== FACTION_TYPES.RESISTANCE;
        });
        if (eligibleBuild.length >= 5) {
          var buildDonor = eligibleBuild.find(function (u) { return (u.role === ROLE_TYPES.WOODCUTTER || u.role === ROLE_TYPES.MINER) && (roleCounts[u.role] || 0) >= 2; })
            || eligibleBuild.find(function (u) { return (u.role === ROLE_TYPES.FORAGER || u.role === ROLE_TYPES.WATER_BEARER) && (roleCounts[u.role] || 0) >= 3; })
            || eligibleBuild.find(function (u) { return (roleCounts[u.role] || 0) >= 2; });
          if (buildDonor) {
            roleCounts[buildDonor.role] = Math.max(0, (roleCounts[buildDonor.role] || 0) - 1);
            buildDonor.role = ROLE_TYPES.BUILDER;
            buildDonor.zone = resolveZoneForRole(state, ROLE_TYPES.BUILDER);
            var bPos = scatterInZone(rng, buildDonor.zone);
            buildDonor.x = bPos.x;
            buildDonor.y = bPos.y;
            roleCounts[ROLE_TYPES.BUILDER] = (roleCounts[ROLE_TYPES.BUILDER] || 0) + 1;
            addLog(state, 'ROLE', josa(buildDonor.name, '이/가') + ' 문명 건설을 위해 스스로 건설가 역할로 전환했습니다.', buildDonor.zone);
          }
        }
      }
    }
  }

  function addItemToInventory(v, itemId, qty) {
    if (qty <= 0) return;
    for (var i = 0; i < v.inventory.length; i++) {
      if (v.inventory[i].itemId === itemId) {
        v.inventory[i].qty += qty;
        return;
      }
    }
    if (v.inventory.length < INVARIANTS.MAX_INVENTORY_SLOTS) {
      v.inventory.push({ itemId: itemId, qty: qty });
    }
  }

  function canAffordRecipeFromPool(state, recipe) {
    var entries = Object.entries(recipe.inputs);
    for (var i = 0; i < entries.length; i++) {
      if ((state.resources[entries[i][0]] || 0) < entries[i][1]) return false;
    }
    return true;
  }

  function getStorageCapacity(state, rk) {
    var sCfg = Spec.storageSystem || {};
    var floor = (sCfg.emergencyFloor && typeof sCfg.emergencyFloor[rk] === 'number') ? sCfg.emergencyFloor[rk] : 10;
    if (!state || !Array.isArray(state.storages)) return 9999;
    var sum = 0;
    var hadFacility = false;
    for (var i = 0; i < state.storages.length; i++) {
      var st = state.storages[i];
      if (!st || !st.built) continue;
      var baseCap = (st.capacities && st.capacities[rk]) || 0;
      if (baseCap > 0) {
        hadFacility = true;
        if (!st.destroyed && st.hp > 0) sum += Math.round(baseCap * st.hp / Math.max(1, st.maxHp));
      }
    }
    if (!hadFacility && sCfg.looseCapacity) floor = Math.max(floor, sCfg.looseCapacity[rk] || 0);
    return Math.max(floor, sum);
  }

  function getStorageCapacities(state) {
    var out = {};
    if (state.craftedVault && typeof state.craftedVault === 'object') {
      var vkList = Object.keys(state.craftedVault);
      for (var vki = 0; vki < vkList.length; vki++) {
        var vkey = vkList[vki];
        var vqty = Math.floor(Number(state.craftedVault[vkey]) || 0);
        if (vqty <= 0) delete state.craftedVault[vkey];
        else state.craftedVault[vkey] = vqty;
      }
    } else {
      state.craftedVault = {};
    }
    for (var i = 0; i < RESOURCE_KEYS.length; i++) {
      var rk = RESOURCE_KEYS[i];
      out[rk] = getStorageCapacity(state, rk);
    }
    return out;
  }

  function addResource(state, rk, delta) {
    if (!Number.isFinite(delta) || delta === 0) return 0;
    if (delta < 0) {
      state.resources[rk] = Math.max(0, (state.resources[rk] || 0) + delta);
      return delta;
    }
    var cur = state.resources[rk] || 0;
    var cap = getStorageCapacity(state, rk);
    if (cur >= cap) return 0;
    var nextVal = Math.min(cap, cur + delta);
    state.resources[rk] = nextVal;
    return nextVal - cur;
  }

  function isStorageRecipeAvailable(state, storage) {
    return state.unlockedZones.indexOf(storage.zone) !== -1
      && (storage.unlockCondition !== 'ZONE_HIGHLAND_STAGE2' || Math.max(state.tech.RAFT.stage, state.tech.PALACE.stage) >= 2);
  }

  function workOnStorage(state, worker, work) {
    if (!Spec.storageSystem || !Array.isArray(state.storages) || work <= 0) return false;
    var definition;
    var project = state.storages.find(function (st) {
      if (st.built || !isStorageRecipeAvailable(state, st)) return false;
      definition = Spec.storageSystem.facilities.find(function (f) { return f.id === st.id; });
      return definition && definition.recipe && (st.buildProgress > 0 || canAffordRecipeFromPool(state, definition.recipe));
    });
    if (!project) return false;

    var recipe = definition.recipe;
    if (!(project.buildProgress > 0)) {
      Object.entries(recipe.inputs).forEach(function (input) {
        state.resources[input[0]] -= input[1];
      });
      addLog(state, 'STORAGE', '🔨 ' + josa(worker.name, '이/가') + ' ' + josa(project.name, '을/를') + ' 만들기 시작했습니다.', project.zone);
    }
    project.buildProgress = Math.min(recipe.work, (project.buildProgress || 0) + work);
    worker.activity = 'CRAFT_STORAGE';
    worker.storageTargetId = project.id;
    worker.zone = project.zone;
    if (project.buildProgress === recipe.work) {
      project.built = true;
      project.hp = project.maxHp;
      project.builtById = worker.id;
      addLog(state, 'STORAGE', '📦 ' + josa(worker.name, '이/가') + ' ' + josa(project.name, '을/를') + ' 완성했습니다.', project.zone);
    }
    return true;
  }

  function getMostDamagedStorage(state) {
    if (!state || !Array.isArray(state.storages)) return null;
    var worst = null;
    var worstRatio = 1.0;
    for (var i = 0; i < state.storages.length; i++) {
      var st = state.storages[i];
      if (!st || !st.built || st.hp >= st.maxHp) continue;
      var ratio = st.hp / Math.max(1, st.maxHp);
      if (ratio < worstRatio) {
        worstRatio = ratio;
        worst = st;
      }
    }
    return worst;
  }

  function repairDamagedStorages(state, repairWorker) {
    var st = getMostDamagedStorage(state);
    if (!st) return false;
    var sCfg = Spec.storageSystem || {};
    var woodCost = sCfg.repairWoodCost || 3;
    var gain = sCfg.emergencyRepairNoWood || 12;
    if ((state.resources.wood || 0) >= woodCost) {
      state.resources.wood = Math.max(0, state.resources.wood - woodCost);
      gain = sCfg.repairPerBuilder || 25;
    }
    st.hp = Math.min(st.maxHp, st.hp + gain);
    if (st.destroyed && st.hp >= Math.round(st.maxHp * 0.4)) {
      st.destroyed = false;
    }
    if (st.hp >= st.maxHp) {
      addLog(state, 'STORAGE', '🔨 ' + repairWorker.name + '이(가) ' + st.name + '을(를) 완전히 복구했습니다!', st.zone);
    }
    return true;
  }

  var RES_LABEL_SHORT = {
    food: '식량',
    water: '식수',
    wood: '목재',
    stone: '석재',
    fiber: '덩굴',
    herb: '약초',
    hide: '가죽',
    weapons: '무기'
  };

  function resolveTyphoonDestruction(state, rng, isFollowUpDay) {
    if (!state || !Array.isArray(state.storages)) return [];
    var r = safeRng(rng);
    var mitigation = ((state.tech && state.tech.PALACE && state.tech.PALACE.stage >= 2) || (Array.isArray(state.discoveredRecipes) && state.discoveredRecipes.indexOf('shelter_kit') !== -1)) ? 0.55 : 1.0;
    var intact = state.storages.filter(function (st) { return st && st.built && st.hp > 0; });
    if (intact.length === 0) return [];

    // 해변(COAST) 저장소 우선 피해, 이후 광장/고지대
    var coastPool = intact.filter(function (st) { return st.zone === ZONES.COAST; });
    var otherPool = intact.filter(function (st) { return st.zone !== ZONES.COAST; });
    function shuffleLocal(arr) {
      var copy = arr.slice();
      for (var si = copy.length - 1; si > 0; si--) {
        var sj = Math.floor(r() * (si + 1));
        var tmp = copy[si]; copy[si] = copy[sj]; copy[sj] = tmp;
      }
      return copy;
    }
    var ordered = shuffleLocal(coastPool).concat(shuffleLocal(otherPool));
    var strikeCount = (!isFollowUpDay && mitigation >= 1.0 && ordered.length >= 3) ? 2 : 1;
    var targets = ordered.slice(0, strikeCount);

    if (!state.activeIncident) {
      state.activeIncident = {
        id: 'inc_typhoon',
        title: '열대 태풍 상륙',
        category: 'WEATHER',
        severity: 'HIGH',
        zone: ZONES.COAST,
        dayStarted: state.day,
        daysLeft: 2,
        summary: ''
      };
    }
    if (!Array.isArray(state.activeIncident.typhoonStrikes)) {
      state.activeIncident.typhoonStrikes = [];
    }

    var strikes = [];
    var summaryParts = [];
    for (var ti = 0; ti < targets.length; ti++) {
      var st = targets[ti];
      var totalCapBefore = {};
      var capKeys = Object.keys(st.capacities || {});
      for (var ci = 0; ci < capKeys.length; ci++) {
        var rk = capKeys[ci];
        totalCapBefore[rk] = getStorageCapacity(state, rk);
      }
      var dmg = Math.round((55 + r() * 45) * mitigation * (isFollowUpDay ? 0.75 : 1.0));
      st.hp = Math.max(0, st.hp - dmg);
      if (st.hp <= 0) {
        st.hp = 0;
        st.destroyed = true;
      }
      st.lastDamagedDay = state.day;

      var losses = {};
      var lossLabels = [];
      for (var li = 0; li < capKeys.length; li++) {
        var lrk = capKeys[li];
        var capShare = (st.capacities[lrk] || 0) / Math.max(1, totalCapBefore[lrk]);
        var storedInside = (state.resources[lrk] || 0) * capShare;
        var lossRatio = st.destroyed ? (0.75 * mitigation) : (0.42 * mitigation);
        var destroyedAmt = Math.min(state.resources[lrk] || 0, Math.round(storedInside * lossRatio));
        if (storedInside >= 2 && destroyedAmt < 1) destroyedAmt = 1;
        state.resources[lrk] = Math.max(0, (state.resources[lrk] || 0) - destroyedAmt);

        var newCap = getStorageCapacity(state, lrk);
        if ((state.resources[lrk] || 0) > newCap) {
          var spilled = state.resources[lrk] - newCap;
          state.resources[lrk] = newCap;
          destroyedAmt += Math.round(spilled);
        }
        if (destroyedAmt > 0) {
          losses[lrk] = destroyedAmt;
          lossLabels.push((RES_LABEL_SHORT[lrk] || lrk) + ' -' + destroyedAmt);
        }
      }

      var rec = {
        storageId: st.id,
        name: st.name,
        x: st.x,
        y: st.y,
        zone: st.zone,
        destroyed: st.destroyed,
        hpAfter: st.hp,
        maxHp: st.maxHp,
        losses: losses,
        day: state.day
      };
      strikes.push(rec);
      state.activeIncident.typhoonStrikes.push(rec);
      state.lastTyphoonStrikeSeq = (state.lastTyphoonStrikeSeq || 0) + 1;

      var lossText = lossLabels.join(', ');
      summaryParts.push(st.name + (st.destroyed ? ' 완파' : ' 파손'));
      addLog(
        state,
        'TYPHOON_DAMAGE',
        '🌪️ 태풍이 ' + st.name + '을(를) 강타해 ' + (st.destroyed ? '완파' : '파손(HP ' + Math.round(st.hp) + ')') + '시켰습니다!' + (lossText ? ' 저장 자원 소실: ' + lossText : ''),
        st.zone
      );
    }

    if (summaryParts.length > 0) {
      state.activeIncident.summary = summaryParts.join(' · ') + ' — 저장 물자 유실!';
    }
    return strikes;
  }

  function getWildernessWorkMult(state) {
    if (!state || !state.earlyMilestones) return 1.0;
    var cfg = Spec.earlyAdaptation || {};
    var base = typeof cfg.initialWorkMult === 'number' ? cfg.initialWorkMult : 0.72;
    var skill = clamp(state.earlyMilestones.wildernessSkill || 0, 0, 100);
    return base + (1.0 - base) * (skill / 100);
  }

  function computeFireChance(state, v) {
    var em = (state && state.earlyMilestones) || { fireAttempts: 0 };
    var cfg = Spec.earlyAdaptation || {};
    if ((em.fireAttempts || 0) >= (cfg.fireMaxFailsBeforeGuarantee || 6)) return 1.0;
    var dex = (v && v.stats && v.stats.dexterity) || 8;
    var c = (cfg.fireBaseSuccessChance || 0.06)
      + (dex - 5) * (cfg.fireDexScale || 0.025)
      + (em.fireAttempts || 0) * (cfg.fireAttemptBonusPerFail || 0.09);
    if (v && hasTrait(v, 'NIMBLE_HANDS')) c += 0.10;
    if (v && hasTrait(v, 'INVENTIVE')) c += 0.08;
    if (v && hasTrait(v, 'CLUMSY')) c -= 0.08;
    if (state && (state.activeWeather === WEATHER_TYPES.RAIN || state.activeWeather === WEATHER_TYPES.TYPHOON)) {
      c *= (cfg.fireRainPenaltyMult || 0.45);
    }
    return clamp(c, 0.04, 0.96);
  }

  function computeShelterBuildChance(state, v) {
    var em = (state && state.earlyMilestones) || { shelterFailCount: 0 };
    var cfg = Spec.earlyAdaptation || {};
    var dex = (v && v.stats && v.stats.dexterity) || 8;
    var c = (cfg.shelterBuildBaseChance || 0.28)
      + (dex - 5) * (cfg.shelterBuildDexScale || 0.032)
      + (em.shelterFailCount || 0) * 0.06;
    if (v && hasTrait(v, 'NIMBLE_HANDS')) c += 0.12;
    if (v && hasTrait(v, 'INVENTIVE')) c += 0.06;
    if (v && hasTrait(v, 'CLUMSY')) c -= 0.12;
    if (state && (state.activeWeather === WEATHER_TYPES.RAIN || state.activeWeather === WEATHER_TYPES.TYPHOON)) {
      c *= 0.65;
    }
    return clamp(c, 0.14, 0.92);
  }

  function computeShelterCollapseChance(state, v) {
    var cfg = Spec.earlyAdaptation || {};
    var dex = (v && v.stats && v.stats.dexterity) || 8;
    var c = (cfg.shelterCollapseBaseChance || 0.42) - (dex - 5) * (cfg.shelterCollapseDexReduce || 0.022);
    if (v && hasTrait(v, 'CLUMSY')) c += 0.12;
    if (v && hasTrait(v, 'NIMBLE_HANDS')) c -= 0.10;
    return clamp(c, 0.10, 0.58);
  }

  function handleEarlyFireStruggle(state, rng) {
    if (!state || !state.earlyMilestones) return;
    var em = state.earlyMilestones;
    if (!em.fireLit && state.campfire >= 40) {
      em.fireLit = true;
      if (em.fireLitDay === null) em.fireLitDay = state.day;
      return;
    }
    if (em.fireLit) return;

    var cfg = Spec.earlyAdaptation || {};
    var candidates = getAliveVillagers(state).filter(function (v) {
      return v.lifeStage !== LIFE_STAGES.CHILD
        && !v.isFeral
        && !v.isQuarantined
        && v.tribe !== TRIBE_TYPES.REBEL_TRIBE;
    });
    if (candidates.length === 0) return;

    candidates.sort(function (a, b) {
      var aP = (a.role === ROLE_TYPES.WOODCUTTER || a.role === ROLE_TYPES.BUILDER || a.role === ROLE_TYPES.CRAFTER) ? 1 : 0;
      var bP = (b.role === ROLE_TYPES.WOODCUTTER || b.role === ROLE_TYPES.BUILDER || b.role === ROLE_TYPES.CRAFTER) ? 1 : 0;
      if (aP !== bP) return bP - aP;
      return (b.stats.dexterity || 0) - (a.stats.dexterity || 0);
    });
    var starter = candidates[0];
    var helper = candidates.length > 1 ? candidates[1] : null;
    starter.zone = state.mainCampZone;
    starter.activity = 'MAKE_FIRE';
    if (helper) {
      helper.zone = state.mainCampZone;
      helper.activity = 'MAKE_FIRE';
    }

    var chance = computeFireChance(state, starter);

    if (rng() < chance) {
      em.fireLit = true;
      em.fireLitDay = state.day;
      em.fireStarterName = starter.name;
      em.fireStarterDex = starter.stats.dexterity || 8;
      em.wildernessSkill = clamp((em.wildernessSkill || 0) + (cfg.milestoneSkillGain || 22), 0, 100);
      em.lastMilestoneSeq = (em.lastMilestoneSeq || 0) + 1;
      state.campfire = cfg.fireInitialLitLevel || 58;
      var colonyAlive = getAliveVillagers(state).filter(function (v) { return v.tribe !== TRIBE_TYPES.REBEL_TRIBE; });
      for (var ci = 0; ci < colonyAlive.length; ci++) {
        applyStressDelta(colonyAlive[ci], -(cfg.fireMilestoneStressRelief || 12), 1.0);
        colonyAlive[ci].faith = clamp(colonyAlive[ci].faith + (cfg.fireMilestoneFaithGain || 5), 0, 100);
      }
      var winLine = '붙었다!! 드디어 불이 붙었어!! 다들 이리 와!';
      starter.speechBubble = { text: winLine, mood: 'HAPPY', targetId: null, day: state.day, priority: 'HIGH' };
      recordThought(state, starter, 'SPEECH', winLine, 'HAPPY');
      addLog(state, 'MILESTONE', '🔥 ' + (em.fireAttempts + 1) + '번의 시도 끝에 ' + starter.name + '(솜씨 ' + em.fireStarterDex + ')이(가) 마침내 첫 모닥불을 피워냈습니다! (전원 스트레스 -12, 신앙 +5)', state.mainCampZone);
    } else {
      em.fireAttempts += 1;
      em.wildernessSkill = clamp((em.wildernessSkill || 0) + (cfg.mishapSkillGain || 6), 0, 100);
      var waste = Math.min(state.resources.wood || 0, cfg.fireWoodWasteOnFail || 2);
      state.resources.wood = Math.max(0, (state.resources.wood || 0) - waste);
      starter.fatigue = clamp(starter.fatigue + 8, 0, 100);
      applyStressDelta(starter, 4, 1.0);
      var failLines = [
        '손바닥에 물집만 잡혔어… 라이터 하나가 이렇게 그리울 줄이야.',
        '연기만 매캐하게 나고 불씨가 안 붙어! 젖은 나무라 그런가?',
        '부싯돌을 아무리 쳐도 불꽃이 튀다 꺼지네… 콜록콜록!',
        '영상에선 쉬워 보였는데 나무를 비벼서 불을 어떻게 피워?!'
      ];
      var fLine = pickOne(rng, failLines);
      starter.speechBubble = { text: fLine, mood: 'ANGRY', targetId: null, day: state.day, priority: 'HIGH' };
      recordThought(state, starter, 'SPEECH', fLine, 'ANGRY');
      addLog(state, 'FIRE_STRUGGLE', '💨 ' + starter.name + '(솜씨 ' + (starter.stats.dexterity || 8) + ')의 불 피우기 실패(' + em.fireAttempts + '차) — 연기만 피어올랐습니다.' + (waste > 0 ? ' (목재 -' + waste + ')' : ''), state.mainCampZone);
    }
  }

  function handleEarlyShelterStruggle(state, rng) {
    if (!state || !state.earlyMilestones || state.earlyMilestones.shelterBuilt) return;
    var em = state.earlyMilestones;
    var cfg = Spec.earlyAdaptation || {};
    var isRain = state.activeWeather === WEATHER_TYPES.RAIN || state.activeWeather === WEATHER_TYPES.TYPHOON;
    var colonyAlive = getAliveVillagers(state).filter(function (v) { return v.tribe !== TRIBE_TYPES.REBEL_TRIBE; });
    for (var ni = 0; ni < colonyAlive.length; ni++) {
      colonyAlive[ni].fatigue = clamp(colonyAlive[ni].fatigue + (isRain ? 6 : 3), 0, 100);
      applyStressDelta(colonyAlive[ni], isRain ? 3 : 1.5, 1.0);
    }

    var candidates = colonyAlive.filter(function (v) {
      return v.lifeStage !== LIFE_STAGES.CHILD && !v.isFeral && !v.isQuarantined;
    });
    if (candidates.length === 0) return;

    var nonFire = candidates.filter(function (v) { return v.activity !== 'MAKE_FIRE'; });
    var pool = nonFire.length > 0 ? nonFire : candidates;
    pool.sort(function (a, b) {
      var aP = (a.role === ROLE_TYPES.BUILDER || a.role === ROLE_TYPES.WOODCUTTER || a.role === ROLE_TYPES.UNASSIGNED) ? 1 : 0;
      var bP = (b.role === ROLE_TYPES.BUILDER || b.role === ROLE_TYPES.WOODCUTTER || b.role === ROLE_TYPES.UNASSIGNED) ? 1 : 0;
      if (aP !== bP) return bP - aP;
      return (b.stats.dexterity || 0) - (a.stats.dexterity || 0);
    });
    var builder = pool[0];
    var helper = pool.length > 1 ? pool[1] : null;
    builder.zone = state.mainCampZone;
    builder.activity = 'BUILD_SHELTER';

    var woodUse = Math.min(state.resources.wood || 0, 2);
    state.resources.wood = Math.max(0, (state.resources.wood || 0) - woodUse);

    var goal = cfg.shelterGoal || 100;
    var buildChance = computeShelterBuildChance(state, builder);
    var buildRoll = rng();
    if (buildRoll >= buildChance) {
      if (em.shelterProgress >= 20 && em.shelterProgress < 95 && em.shelterCollapses < (cfg.shelterMaxCollapses || 3) && rng() < computeShelterCollapseChance(state, builder)) {
        em.shelterCollapses += 1;
        em.shelterFailCount = (em.shelterFailCount || 0) + 1;
        em.shelterProgress = Math.max(10, em.shelterProgress - (cfg.shelterCollapseProgressLoss || 28));
        em.wildernessSkill = clamp((em.wildernessSkill || 0) + (cfg.mishapSkillGain || 6), 0, 100);
        var cwLoss = Math.min(state.resources.wood || 0, cfg.shelterCollapseWoodLoss || 3);
        state.resources.wood = Math.max(0, (state.resources.wood || 0) - cwLoss);
        builder.health -= 3;
        builder.lastDamageCause = '임시 거처 붕괴 타박상';
        applyStressDelta(builder, 5, 1.0);
        var cLines = [
          '와르르—! 밧줄 매듭이 풀려서 기둥이 통째로 무너졌어!',
          '아이고 내 발등! 설계도 없이 세웠더니 바닷바람에 날아가네…',
          '지붕 잎사귀가 죄다 무너졌어! 처음부터 다시 엮어야겠어.'
        ];
        var cLine = pickOne(rng, cLines);
        builder.speechBubble = { text: cLine, mood: 'ANGRY', targetId: null, day: state.day, priority: 'HIGH' };
        recordThought(state, builder, 'SPEECH', cLine, 'ANGRY');
        addLog(state, 'SHELTER_STRUGGLE', '🪵💥 ' + builder.name + '(솜씨 ' + (builder.stats.dexterity || 8) + ')이(가) 세우던 임시 거처가 삐걱거리다 무너졌습니다! (진행도 ' + em.shelterProgress + '% ' + (cwLoss > 0 ? '· 목재 -' + cwLoss : '') + ')', state.mainCampZone);
        return;
      }
      em.shelterFailCount = (em.shelterFailCount || 0) + 1;
      em.shelterProgress = Math.min(goal - 5, em.shelterProgress + (cfg.shelterFumbleProgress || 6));
      em.wildernessSkill = clamp((em.wildernessSkill || 0) + (cfg.mishapSkillGain || 6), 0, 100);
      var fWood = Math.min(state.resources.wood || 0, 1);
      state.resources.wood = Math.max(0, (state.resources.wood || 0) - fWood);
      applyStressDelta(builder, 2, 1.0);
      var fumbleLines = [
        '매듭이 자꾸 미끄러져… 손재주가 없어서 몇 번을 다시 묶는지 모르겠네.',
        '기둥 각도가 안 맞아서 반나절을 날렸어…'
      ];
      var fmLine = pickOne(rng, fumbleLines);
      builder.speechBubble = { text: fmLine, mood: 'ANGRY', targetId: null, day: state.day, priority: 'NORMAL' };
      recordThought(state, builder, 'SPEECH', fmLine, 'ANGRY');
      addLog(state, 'SHELTER_STRUGGLE', '🪵 ' + builder.name + '(솜씨 ' + (builder.stats.dexterity || 8) + ')의 거처 작업이 서툴러 더디게 진행되었습니다. (진행도 ' + em.shelterProgress + '%)', state.mainCampZone);
      return;
    }

    var gain = Math.round((cfg.shelterBaseDailyProgress || 22) * (0.75 + (builder.stats.dexterity || 8) * 0.025 + (builder.stats.strength || 8) * 0.015 + (helper ? 0.30 : 0)));
    em.shelterProgress = Math.min(goal, em.shelterProgress + gain);
    if (em.shelterProgress >= goal) {
      em.shelterBuilt = true;
      em.shelterBuiltDay = state.day;
      em.shelterBuilderName = builder.name;
      em.shelterBuilderDex = builder.stats.dexterity || 8;
      em.wildernessSkill = clamp((em.wildernessSkill || 0) + (cfg.milestoneSkillGain || 22), 0, 100);
      em.lastMilestoneSeq = (em.lastMilestoneSeq || 0) + 1;
      for (var bi = 0; bi < colonyAlive.length; bi++) {
        applyStressDelta(colonyAlive[bi], -(cfg.shelterMilestoneStressRelief || 10), 1.0);
        colonyAlive[bi].fatigue = clamp(colonyAlive[bi].fatigue - (cfg.shelterMilestoneFatigueRelief || 12), 0, 100);
        colonyAlive[bi].faith = clamp(colonyAlive[bi].faith + (cfg.shelterMilestoneFaithGain || 4), 0, 100);
      }
      var sLine = '삐뚤빼뚤하지만 드디어 비바람 피할 첫 지붕이 생겼어!';
      builder.speechBubble = { text: sLine, mood: 'HAPPY', targetId: null, day: state.day, priority: 'HIGH' };
      recordThought(state, builder, 'SPEECH', sLine, 'HAPPY');
      addLog(state, 'MILESTONE', '🛖 ' + (em.shelterCollapses > 0 ? em.shelterCollapses + '번의 붕괴 끝에 ' : '') + builder.name + '(솜씨 ' + em.shelterBuilderDex + ')이(가) 드디어 첫 임시 거처를 완성했습니다! (전원 스트레스 -10, 피로 -12)', state.mainCampZone);
    }
  }

  function handleEarlyClumsyMishap(state, rng) {
    if (!state || !state.earlyMilestones) return;
    var em = state.earlyMilestones;
    var cfg = Spec.earlyAdaptation || {};
    em.wildernessSkill = clamp((em.wildernessSkill || 0) + (cfg.dailySkillGain || 7), 0, 100);
    if (em.wildernessSkill >= 65 || state.day > 7) return;
    if (rng() >= (cfg.clumsyMishapDailyChance || 0.22)) return;

    var pool = getAliveVillagers(state).filter(function (v) {
      return v.lifeStage !== LIFE_STAGES.CHILD
        && !v.isFeral
        && !v.isQuarantined
        && v.tribe !== TRIBE_TYPES.REBEL_TRIBE
        && v.activity !== 'MAKE_FIRE'
        && v.activity !== 'BUILD_SHELTER';
    });
    if (pool.length === 0) return;
    var v = pickOne(rng, pool);
    em.mishapCount = (em.mishapCount || 0) + 1;
    em.wildernessSkill = clamp(em.wildernessSkill + (cfg.mishapSkillGain || 6), 0, 100);

    var msg = '';
    var bubble = '';
    if (v.role === ROLE_TYPES.WOODCUTTER) {
      state.resources.wood = Math.max(0, (state.resources.wood || 0) - 1);
      bubble = '생나무가 이렇게 질긴 줄 몰랐네… 손바닥 다 까졌어.';
      msg = '🩹 ' + v.name + '이(가) 서툰 도끼질로 손에 물집이 잡혔습니다. (목재 -1)';
    } else if (v.role === ROLE_TYPES.FORAGER) {
      v.health -= 3;
      v.lastDamageCause = '쓴 열매 배탈';
      bubble = '이 열매 먹어도 되는 건가? 아… 엄청 쓰네…';
      msg = '🤢 ' + v.name + '이(가) 설익은 야생 열매를 먹어 배탈이 났습니다. (체력 -3)';
    } else if (v.role === ROLE_TYPES.WATER_BEARER) {
      state.resources.water = Math.max(0, (state.resources.water || 0) - 2);
      bubble = '돌부리에 걸려서 힘들게 뜬 물을 다 쏟았어!';
      msg = '💧 ' + v.name + '이(가) 발이 꼬여 식수를 엎질렀습니다. (식수 -2)';
    } else if (v.role === ROLE_TYPES.BUILDER || v.role === ROLE_TYPES.CRAFTER) {
      v.health -= 2;
      v.lastDamageCause = '서툰 작업 타박상';
      bubble = '앗! 내 엄지! 문명 사회의 전동드릴이 그립다…';
      msg = '🤕 ' + v.name + '이(가) 서툰 망치질로 엄지를 찧었습니다. (체력 -2)';
    } else {
      applyStressDelta(v, 3, 1.0);
      bubble = '와이파이도, 편의점도, 라이터도 없다니…';
      msg = '😵 ' + v.name + '이(가) 문명 없는 맨몸 생존에 쩔쩔매고 있습니다.';
    }
    v.speechBubble = { text: bubble, mood: 'ANGRY', targetId: null, day: state.day, priority: 'NORMAL' };
    recordThought(state, v, 'SPEECH', bubble, 'ANGRY');
    addLog(state, 'ADAPTATION', msg, v.zone || state.mainCampZone);
  }

  function getCraftedVaultCapacity(state) {
    var vCfg = (Spec.crafting && Spec.crafting.vaultCapacity) || { initial: 16, plazaBonus: 20, highlandBonus: 20 };
    if (!state || !Array.isArray(state.storages)) return vCfg.initial;
    var slots = { coast_stockpile: vCfg.initial, plaza_stockpile: vCfg.plazaBonus, highland_vault: vCfg.highlandBonus };
    return state.storages.reduce(function (cap, st) {
      return cap + (st.built && !st.destroyed ? (slots[st.id] || 0) : 0);
    }, 0);
  }

  function getCraftedVaultCount(state) {
    if (!state || !state.craftedVault || typeof state.craftedVault !== 'object') return 0;
    var sum = 0;
    var keys = Object.keys(state.craftedVault);
    for (var i = 0; i < keys.length; i++) {
      var q = Math.floor(Number(state.craftedVault[keys[i]]) || 0);
      if (q > 0) sum += q;
    }
    return sum;
  }

  function addToCraftedVault(state, itemId, qty) {
    if (!state || !itemId || qty <= 0) return 0;
    if (!state.craftedVault || typeof state.craftedVault !== 'object') state.craftedVault = {};
    var rem = getCraftedVaultCapacity(state) - getCraftedVaultCount(state);
    if (rem <= 0) return 0;
    var add = Math.min(rem, Math.floor(qty));
    state.craftedVault[itemId] = (state.craftedVault[itemId] || 0) + add;
    return add;
  }

  function removeFromCraftedVault(state, itemId, qty) {
    if (!state || !state.craftedVault || !itemId || qty <= 0) return 0;
    var cur = Math.floor(Number(state.craftedVault[itemId]) || 0);
    if (cur <= 0) return 0;
    var rem = Math.min(cur, Math.floor(qty));
    var nextQty = cur - rem;
    if (nextQty <= 0) delete state.craftedVault[itemId];
    else state.craftedVault[itemId] = nextQty;
    return rem;
  }

  function removeItemFromInventory(v, itemId, qty) {
    if (!v || !Array.isArray(v.inventory) || !itemId || qty <= 0) return 0;
    for (var i = 0; i < v.inventory.length; i++) {
      if (v.inventory[i].itemId === itemId) {
        var cur = v.inventory[i].qty || 0;
        var rem = Math.min(cur, Math.floor(qty));
        v.inventory[i].qty = cur - rem;
        if (v.inventory[i].qty <= 0) v.inventory.splice(i, 1);
        return rem;
      }
    }
    return 0;
  }

  function getInventoryItemQty(v, itemId) {
    if (!v || !Array.isArray(v.inventory)) return 0;
    for (var i = 0; i < v.inventory.length; i++) {
      if (v.inventory[i].itemId === itemId) return v.inventory[i].qty || 0;
    }
    return 0;
  }

  function consumeItemForVillager(state, v, itemId, source) {
    if (!state || !v || !v.alive) return false;
    var recipe = RECIPE_MAP[itemId];
    if (!recipe) return false;
    var eff = recipe.effects || {};
    var src = source || 'AUTO';
    var removed = 0;
    if (src === 'INVENTORY') {
      removed = removeItemFromInventory(v, itemId, 1);
    } else if (src === 'VAULT') {
      removed = removeFromCraftedVault(state, itemId, 1);
    } else {
      removed = removeItemFromInventory(v, itemId, 1);
      if (removed <= 0) removed = removeFromCraftedVault(state, itemId, 1);
    }
    if (removed <= 0) return false;

    if (eff.stressRelief) applyStressDelta(v, -eff.stressRelief, 1.0);
    if (eff.fatigueRelief) v.fatigue = clamp(v.fatigue - eff.fatigueRelief, 0, 100);
    if (eff.fatigueGain) v.fatigue = clamp(v.fatigue + eff.fatigueGain, 0, 100);
    if (eff.healthRestore) v.health = clamp(v.health + eff.healthRestore, -v.stats.willpower, 100);
    if (eff.healthLoss) v.health = Math.max(1, v.health - eff.healthLoss);
    if (eff.hungerRelief) v.hunger = clamp(v.hunger - eff.hungerRelief, 0, 100);
    if (eff.humanityGain) applyHumanityDelta(v, eff.humanityGain, state);
    if (eff.faithBonus) v.faith = clamp(v.faith + eff.faithBonus, 0, 100);

    var ico = recipe.icon || '📦';
    if (itemId === 'wild_cigarette') {
      var cigLine = '후우… 잎담배 한 모금에 겨우 살 것 같네.';
      v.speechBubble = { text: cigLine, mood: 'HAPPY', targetId: null, day: state.day, priority: 'NORMAL' };
      recordThought(state, v, 'SPEECH', cigLine, 'HAPPY');
      addLog(state, 'ITEM_USE', ico + ' ' + josa(v.name, '이/가') + ' 야생 잎담배를 피우며 긴장을 풀었습니다. (스트레스 -' + (eff.stressRelief || 0) + ')', v.zone);
    } else if (itemId === 'berry_wine') {
      var wineLine = '과실주 한 잔 마시니 조금 숨통이 트인다…';
      v.speechBubble = { text: wineLine, mood: 'HAPPY', targetId: null, day: state.day, priority: 'NORMAL' };
      recordThought(state, v, 'SPEECH', wineLine, 'HAPPY');
      addLog(state, 'ITEM_USE', ico + ' ' + josa(v.name, '이/가') + ' 야생 과실주를 마시며 마음을 달랬습니다. (스트레스 -' + (eff.stressRelief || 0) + ')', v.zone);
    } else if (itemId === 'herbal_salve') {
      addLog(state, 'ITEM_USE', ico + ' ' + josa(v.name, '이/가') + ' 약초 연고를 발라 상처를 치료했습니다.', v.zone);
    } else if (itemId === 'dried_jerky') {
      addLog(state, 'ITEM_USE', ico + ' ' + josa(v.name, '이/가') + ' 비상용 말린 육포를 먹었습니다.', v.zone);
    } else {
      addLog(state, 'ITEM_USE', ico + ' ' + josa(v.name, '이/가') + ' [' + recipe.label + ']을(를) 사용했습니다.', v.zone);
    }
    return true;
  }

  function handleAutonomousItemUsage(state, rng) {
    if (!state || !state.craftedVault) return;
    var alive = getAliveVillagers(state).filter(function (v) {
      return v.lifeStage !== LIFE_STAGES.CHILD
        && !v.isFeral
        && !v.isQuarantined
        && v.tribe !== TRIBE_TYPES.REBEL_TRIBE;
    });

    for (var i = 0; i < alive.length; i++) {
      var v = alive[i];
      if (!v.equipment) v.equipment = { tool: null, weapon: null, charm: null };
      if (!Array.isArray(v.inventory)) v.inventory = [];

      // A) 생산품 보관함에서 역할 맞춤 장비 자동 수령
      if (!v.equipment.tool) {
        var toolPref = v.role === ROLE_TYPES.WOODCUTTER ? ['stone_axe', 'torch']
          : (v.role === ROLE_TYPES.MINER ? ['stone_pick', 'torch']
            : (v.role === ROLE_TYPES.WATER_BEARER ? ['water_skin', 'torch'] : ['torch']));
        for (var ti = 0; ti < toolPref.length; ti++) {
          if ((state.craftedVault[toolPref[ti]] || 0) > 0) {
            removeFromCraftedVault(state, toolPref[ti], 1);
            v.equipment.tool = toolPref[ti];
            break;
          }
        }
      }
      if (!v.equipment.weapon && (v.role === ROLE_TYPES.PEACEKEEPER || v.role === ROLE_TYPES.FORAGER || hasTrait(v, 'BRAWLER'))) {
        var wepPref = ['bow', 'reinforced_club', 'spear'];
        for (var wi = 0; wi < wepPref.length; wi++) {
          if ((state.craftedVault[wepPref[wi]] || 0) > 0) {
            removeFromCraftedVault(state, wepPref[wi], 1);
            v.equipment.weapon = wepPref[wi];
            break;
          }
        }
      }
      if (!v.equipment.charm && (v.stress >= 35 || v.faith <= 50)) {
        var charmPref = ['shell_flute', 'totem_charm'];
        for (var ci = 0; ci < charmPref.length; ci++) {
          if ((state.craftedVault[charmPref[ci]] || 0) > 0) {
            removeFromCraftedVault(state, charmPref[ci], 1);
            v.equipment.charm = charmPref[ci];
            break;
          }
        }
      }

      // 보관함 여유분이 2개 이상이면 개인 주머니에 1개 휴대
      var pocketPrefs = ['wild_cigarette', 'herbal_salve', 'dried_jerky'];
      for (var pi = 0; pi < pocketPrefs.length; pi++) {
        var pid = pocketPrefs[pi];
        if ((state.craftedVault[pid] || 0) >= 2 && getInventoryItemQty(v, pid) === 0 && v.inventory.length < INVARIANTS.MAX_INVENTORY_SLOTS) {
          removeFromCraftedVault(state, pid, 1);
          addItemToInventory(v, pid, 1);
        }
      }

      // B) 필요 시 소모품/기호품 자율 사용 (개인 인벤토리 우선, 없으면 보관함)
      if (v.stress >= 48) {
        if (getInventoryItemQty(v, 'wild_cigarette') > 0 || (state.craftedVault.wild_cigarette || 0) > 0) {
          consumeItemForVillager(state, v, 'wild_cigarette', 'AUTO');
        } else if (getInventoryItemQty(v, 'berry_wine') > 0 || (state.craftedVault.berry_wine || 0) > 0) {
          consumeItemForVillager(state, v, 'berry_wine', 'AUTO');
        }
      } else if (v.health <= 65 || v.isSick) {
        if (getInventoryItemQty(v, 'herbal_salve') > 0 || (state.craftedVault.herbal_salve || 0) > 0) {
          consumeItemForVillager(state, v, 'herbal_salve', 'AUTO');
        }
      } else if (v.hunger >= 55) {
        if (getInventoryItemQty(v, 'dried_jerky') > 0 || (state.craftedVault.dried_jerky || 0) > 0) {
          consumeItemForVillager(state, v, 'dried_jerky', 'AUTO');
        }
      }
    }
  }

  function tryAutonomousCrafting(state, v, rng) {
    var recipes = Spec.crafting.recipes;
    var cpCfg = (Spec.crafting && Spec.crafting.craftPower) || { crafterRecipeCost: 5, baseRecipeCost: 8 };
    var craftCost = v.role === ROLE_TYPES.CRAFTER ? cpCfg.crafterRecipeCost : cpCfg.baseRecipeCost;
    if ((state.craftPower === undefined ? 10 : state.craftPower) < craftCost) return;
    var craftChance = v.role === ROLE_TYPES.CRAFTER ? 0.55 : 0.14;
    if (rng() > craftChance) return;

    var affordable = [];
    for (var i = 0; i < recipes.length; i++) {
      if (canAffordRecipeFromPool(state, recipes[i])) {
        affordable.push(recipes[i]);
      }
    }
    if (affordable.length === 0) return;
    var recipe = pickOne(rng, affordable);
    var alreadyKnown = state.discoveredRecipes.indexOf(recipe.id) !== -1;

    if (!alreadyKnown) {
      var chance = Spec.crafting.baseDiscoveryChance
        + v.stats.dexterity * Spec.crafting.dexterityDiscoveryFactor
        + (v.role === ROLE_TYPES.CRAFTER ? Spec.crafting.crafterRoleDiscoveryBonus : 0)
        + getTraitBonus(v, 'discoveryBonus')
        + (state.activeModifiers.craftDiscoveryBoost || 0)
        - recipe.discoveryDifficulty;
      if (rng() > clamp(chance, 0.05, 0.95)) return;
      state.discoveredRecipes.push(recipe.id);
      if (state.earlyMilestones) {
        state.earlyMilestones.wildernessSkill = clamp((state.earlyMilestones.wildernessSkill || 0) + 8, 0, 100);
      }
      setSpeech(state, v, 'monologue', 'craft', 'CRAFT', rng);
      addLog(state, 'CRAFT', josa(v.name, '이/가') + ' 새 조합법 [' + recipe.label + ']' + (function (w) { var c = w.charCodeAt(w.length - 1); return (c >= 0xAC00 && c <= 0xD7A3 && (c - 0xAC00) % 28 !== 0) ? '을' : '를'; })(recipe.label) + ' 발견했습니다!', v.zone);
    }

    var entries = Object.entries(recipe.inputs);
    for (var j = 0; j < entries.length; j++) {
      state.resources[entries[j][0]] = Math.max(0, state.resources[entries[j][0]] - entries[j][1]);
    }
    state.craftPower = clamp((state.craftPower === undefined ? 10 : state.craftPower) - craftCost, 0, 100);

    // 효과 적용 및 장비 장착 / 생산품 보관함·개인 인벤토리 분배
    var eff = recipe.effects || {};
    var isConsumableOrComfort = Boolean(recipe.consumable || (recipe.category === 'COMFORT' && !recipe.slot));
    if (recipe.slot) {
      if (!v.equipment[recipe.slot] && v.role !== ROLE_TYPES.CRAFTER) {
        v.equipment[recipe.slot] = recipe.id;
        if (eff.faithBonus) v.faith = clamp(v.faith + eff.faithBonus, 0, 100);
      } else if (addToCraftedVault(state, recipe.id, 1) === 0) {
        if (!v.equipment[recipe.slot]) v.equipment[recipe.slot] = recipe.id;
        else addItemToInventory(v, recipe.id, 1);
      }
      if (eff.weaponsAdd) addResource(state, 'weapons', eff.weaponsAdd);
      if (eff.campfireRestore) state.campfire = clamp(state.campfire + eff.campfireRestore, 0, 100);
      if (recipe.id === 'torch' && eff.stressRelief) applyStressDelta(v, -eff.stressRelief, 1.0);
    } else if (isConsumableOrComfort) {
      var vaultQty = (state.craftedVault && state.craftedVault[recipe.id]) || 0;
      if (vaultQty >= 2 && getInventoryItemQty(v, recipe.id) === 0 && v.inventory.length < INVARIANTS.MAX_INVENTORY_SLOTS) {
        addItemToInventory(v, recipe.id, 1);
      } else if (addToCraftedVault(state, recipe.id, 1) === 0) {
        addItemToInventory(v, recipe.id, 1);
      }
    } else {
      if (eff.techWorkBonus) addTechWork(state, state.priorityBranch, eff.techWorkBonus);
      if (eff.fatigueRelief) v.fatigue = clamp(v.fatigue - eff.fatigueRelief, 0, 100);
      if (addToCraftedVault(state, recipe.id, 1) === 0) {
        addItemToInventory(v, recipe.id, 1);
      }
    }
    v.activity = 'CRAFT';
  }

  function getSpouseList(v) {
    if (Array.isArray(v.spouseIds)) return v.spouseIds;
    return v.spouseId ? [v.spouseId] : [];
  }

  function syncPrimarySpouse(v) {
    if (!Array.isArray(v.spouseIds)) {
      v.spouseIds = v.spouseId ? [v.spouseId] : [];
    }
    v.spouseId = v.spouseIds.length > 0 ? v.spouseIds[0] : null;
  }

  function linkSpouses(a, b) {
    if (!Array.isArray(a.spouseIds)) a.spouseIds = a.spouseId ? [a.spouseId] : [];
    if (!Array.isArray(b.spouseIds)) b.spouseIds = b.spouseId ? [b.spouseId] : [];
    if (a.spouseIds.indexOf(b.id) === -1) a.spouseIds.push(b.id);
    if (b.spouseIds.indexOf(a.id) === -1) b.spouseIds.push(a.id);
    syncPrimarySpouse(a);
    syncPrimarySpouse(b);
  }

  function unlinkSpouses(a, b) {
    if (a && Array.isArray(a.spouseIds)) {
      a.spouseIds = a.spouseIds.filter(function (id) { return id !== b.id; });
      syncPrimarySpouse(a);
    }
    if (b && Array.isArray(b.spouseIds)) {
      b.spouseIds = b.spouseIds.filter(function (id) { return id !== a.id; });
      syncPrimarySpouse(b);
    }
  }

  function enforceMonogamy(state) {
    var alive = getAliveVillagers(state);
    var severedCount = 0;
    for (var i = 0; i < alive.length; i++) {
      var v = alive[i];
      var list = getSpouseList(v).slice();
      if (list.length <= 1) continue;
      // 관계 점수가 가장 높은 배우자 1명만 유지
      list.sort(function (idA, idB) {
        return (v.relationships[idB] || 0) - (v.relationships[idA] || 0);
      });
      var keepId = list[0];
      for (var k = 1; k < list.length; k++) {
        var dropId = list[k];
        var dropped = getVillagerById(state, dropId);
        unlinkSpouses(v, dropped || { id: dropId });
        if (dropped && dropped.alive) {
          v.relationships[dropId] = clamp((v.relationships[dropId] || 0) - 20, -100, 100);
          dropped.relationships[v.id] = clamp((dropped.relationships[v.id] || 0) - 20, -100, 100);
          applyStressDelta(dropped, 10, 1.0);
          severedCount += 1;
        }
      }
      v.spouseIds = [keepId];
      syncPrimarySpouse(v);
    }
    if (severedCount > 0) {
      addLog(state, 'MARRIAGE_LAW', '일부일처제 시행 — ' + severedCount + '건의 다중 혼인이 정리되었습니다.', state.mainCampZone);
    }
  }

  function countPolygamousOrMultiCrush(state) {
    var alive = getAliveVillagers(state);
    var crushTh = Spec.relationship.crushThreshold || 40;
    var minAge = Spec.lifecycle.reproductionMinAge || 15;
    var maxAge = Spec.lifecycle.reproductionMaxAge || 52;
    var score = 0;
    for (var i = 0; i < alive.length; i++) {
      var v = alive[i];
      if (v.lifeStage === LIFE_STAGES.CHILD || v.isFeral || v.exiled) continue;
      if (v.age < minAge || v.age > maxAge) continue;
      var spList = getSpouseList(v);
      if (spList.length >= 2) {
        score += 2;
        continue;
      }
      var rels = v.relationships || {};
      if (spList.length === 1) {
        var hasAffairCrush = false;
        for (var j = 0; j < alive.length; j++) {
          var o = alive[j];
          if (o.id === v.id || o.sex === v.sex || o.lifeStage === LIFE_STAGES.CHILD || o.isFeral || o.exiled) continue;
          if (o.age < minAge || o.age > maxAge) continue;
          if (spList.indexOf(o.id) !== -1) continue;
          if ((rels[o.id] || 0) >= crushTh + 8) {
            hasAffairCrush = true;
            break;
          }
        }
        if (hasAffairCrush) score += 1;
      } else {
        var crushes = 0;
        for (var k = 0; k < alive.length; k++) {
          var o2 = alive[k];
          if (o2.id === v.id || o2.sex === v.sex || o2.lifeStage === LIFE_STAGES.CHILD || o2.isFeral || o2.exiled) continue;
          if (o2.age < minAge || o2.age > maxAge) continue;
          if ((rels[o2.id] || 0) >= crushTh + 12) crushes += 1;
        }
        if (crushes >= 2) score += 1;
      }
    }
    return score;
  }

  function pickExileTarget(state) {
    var alive = getAliveVillagers(state);
    var candidates = alive.filter(function (v) {
      return !v.exiled && v.faction !== FACTION_TYPES.RESISTANCE;
    });
    if (candidates.length > 1 && state.regime === REGIME_TYPES.AUTOCRACY && state.leaderId) {
      candidates = candidates.filter(function (v) { return v.id !== state.leaderId; });
    }
    if (candidates.length === 0) return null;
    candidates.sort(function (a, b) {
      var scoreA = ((state.regime === REGIME_TYPES.AUTOCRACY && a.isCastaway && (a.castawayClashCount || 0) > 0) ? 90 : 0)
        + (a.rebellionStage === REBELLION_STAGES.AGITATION ? 80 : 0)
        + (a.rebellionStage === REBELLION_STAGES.SABOTAGE ? 40 : 0)
        + (a.isIsolated ? 25 : 0)
        + (a.disposition === DISPOSITION_TYPES.REBELLIOUS ? 15 : 0)
        + a.stress
        + (100 - a.faith) * 0.4;
      var scoreB = ((state.regime === REGIME_TYPES.AUTOCRACY && b.isCastaway && (b.castawayClashCount || 0) > 0) ? 90 : 0)
        + (b.rebellionStage === REBELLION_STAGES.AGITATION ? 80 : 0)
        + (b.rebellionStage === REBELLION_STAGES.SABOTAGE ? 40 : 0)
        + (b.isIsolated ? 25 : 0)
        + (b.disposition === DISPOSITION_TYPES.REBELLIOUS ? 15 : 0)
        + b.stress
        + (100 - b.faith) * 0.4;
      return scoreB - scoreA;
    });
    return candidates[0];
  }

  function selectAgendaProposer(state, agenda, voters, isFuneral, targetVillager) {
    var pool = voters.length > 0 ? voters : getAliveVillagers(state);
    if (pool.length === 0) return { id: null, name: '생존자들', reason: '공동의 결정이 필요합니다.' };

    var proposer = pool[0];
    if (isFuneral && state.pendingFuneral) {
      var deceasedId = state.pendingFuneral.deceasedId;
      var bestRel = -999;
      for (var i = 0; i < pool.length; i++) {
        var rel = (pool[i].relationships && typeof pool[i].relationships[deceasedId] === 'number')
          ? pool[i].relationships[deceasedId] : 0;
        if (rel > bestRel) {
          bestRel = rel;
          proposer = pool[i];
        }
      }
      var rText = state.pendingFuneral.cannibalismUnlocked
        ? '굶주린 사람이 ' + state.pendingFuneral.starvingCount + '명이나 됩니다... ' + state.pendingFuneral.deceasedName + '의 일을 어떻게 해야 할까요?'
        : state.pendingFuneral.deceasedName + '을(를) 보내줄 방법을 정해야 합니다.';
      return { id: proposer.id, name: proposer.name, reason: rText };
    }

    if (agenda.category === 'SURVIVAL') {
      if (agenda.id.indexOf('food') !== -1 || agenda.id.indexOf('hunt') !== -1) {
        proposer = pool.slice().sort(function (a, b) { return b.hunger - a.hunger; })[0];
        return {
          id: proposer.id,
          name: proposer.name,
          reason: '식량이 ' + Math.floor(state.resources.food) + '뿐입니다. 먹거리 기준을 정해야 해요.'
        };
      }
      if (agenda.id.indexOf('water') !== -1) {
        proposer = pool.slice().sort(function (a, b) { return b.thirst - a.thirst; })[0];
        return {
          id: proposer.id,
          name: proposer.name,
          reason: '식수가 ' + Math.floor(state.resources.water) + ' 남았습니다. 물길부터 확보합시다.'
        };
      }
      if (agenda.id.indexOf('campfire') !== -1) {
        proposer = pool.find(function (v) { return v.disposition === DISPOSITION_TYPES.SURVIVALIST; }) || pool[0];
        return {
          id: proposer.id,
          name: proposer.name,
          reason: '모닥불이 ' + Math.round(state.campfire) + '까지 식었어요. 밤이 추워집니다.'
        };
      }
      proposer = pool.slice().sort(function (a, b) { return b.fatigue - a.fatigue; })[0];
      return {
        id: proposer.id,
        name: proposer.name,
        reason: '다들 지쳤습니다. 당장 몸을 추스를 방도가 필요해요.'
      };
    }

    if (agenda.category === 'TECH_BRANCH') {
      if (agenda.id.indexOf('raft') !== -1 || agenda.id.indexOf('logging') !== -1) {
        proposer = pool.find(function (v) { return v.faction === FACTION_TYPES.ESCAPIST || v.disposition === DISPOSITION_TYPES.ESCAPIST; }) || pool[0];
        return { id: proposer.id, name: proposer.name, reason: '이 섬을 나가려면 목재와 뗏목 공정에 힘을 모아야 합니다.' };
      }
      if (agenda.id.indexOf('palace') !== -1 || agenda.id.indexOf('quarry') !== -1) {
        proposer = pool.find(function (v) { return v.faction === FACTION_TYPES.SETTLER || v.disposition === DISPOSITION_TYPES.SETTLER; }) || pool[0];
        return { id: proposer.id, name: proposer.name, reason: '버틸 거점부터 단단히 세워야 살아남을 수 있어요.' };
      }
      proposer = pool.find(function (v) { return v.role === ROLE_TYPES.BUILDER; }) || pool[0];
      return { id: proposer.id, name: proposer.name, reason: '이제 앞으로의 방향을 확실히 정해야 할 때입니다.' };
    }

    if (agenda.id === 'agenda_monogamy_law') {
      var jealousVictim = pool.find(function (v) {
        var sps = getSpouseList(v);
        for (var s = 0; s < sps.length; s++) {
          var spObj = getVillagerById(state, sps[s]);
          if (spObj && spObj.alive && getSpouseList(spObj).length >= 2) return true;
        }
        return false;
      });
      var nonPhil = pool.filter(function (v) { return !hasTrait(v, 'PHILANDERER'); });
      var candPool = nonPhil.length > 0 ? nonPhil : pool;
      proposer = jealousVictim
        || candPool.find(function (v) { return v.disposition === DISPOSITION_TYPES.CONFORMIST; })
        || candPool.slice().sort(function (a, b) { return b.stress - a.stress; })[0];
      var monoReason = proposer.sex === 'F'
        ? '한 사람이 여러 명이랑 얽혀 다툼이 끊이질 않잖아. 이제 일부일처제를 정해야 해!'
        : '한 사람이 여러 명과 얽혀 다툼이 끊이질 않는군. 이제 일부일처제를 정해야 한다!';
      return {
        id: proposer.id,
        name: proposer.name,
        reason: monoReason
      };
    }

    if (agenda.id === 'agenda_epidemic_response') {
      proposer = pool.find(function (v) { return v.role === ROLE_TYPES.PEACEKEEPER; })
        || pool.slice().sort(function (a, b) { return b.stress - a.stress; })[0];
      return {
        id: proposer.id,
        name: proposer.name,
        reason: '전염병이 돌고 있어요! 감염자들을 격리할지, 치료할지, 아니면 극단적 결정을 내릴지 당장 정해야 합니다!'
      };
    }

    if (agenda.id === 'agenda_exile_agitator' && targetVillager) {
      var nonTargetPool = pool.filter(function (v) { return v.id !== targetVillager.id; });
      var exileCandPool = nonTargetPool.length > 0 ? nonTargetPool : pool;
      proposer = exileCandPool.find(function (v) { return v.id === state.leaderId; })
        || exileCandPool.find(function (v) { return v.disposition === DISPOSITION_TYPES.CONFORMIST; })
        || exileCandPool[0];
      if (state.regime === REGIME_TYPES.AUTOCRACY && targetVillager.isCastaway) {
        return {
          id: proposer.id,
          name: proposer.name,
          reason: '굴러들어온 표류자가 질서를 어지럽히고 있습니다. 당장 섬에서 추방해야 합니다!'
        };
      }
      return {
        id: proposer.id,
        name: proposer.name,
        reason: targetVillager.name + '의 불만과 선동이 공동체를 흔들고 있습니다. 추방할지 정해야 합니다.'
      };
    }

    if (agenda.category === 'CRAFTING') {
      proposer = pool.find(function (v) { return v.role === ROLE_TYPES.CRAFTER; }) || pool[0];
      return { id: proposer.id, name: proposer.name, reason: '도구가 있으면 생존이 훨씬 수월해집니다.' };
    }

    if (state.leaderId) {
      var leader = pool.find(function (v) { return v.id === state.leaderId; });
      if (leader) {
        return {
          id: leader.id,
          name: leader.name,
          reason: '섬 안의 긴장이 높아지고 있습니다. 질서를 바로잡을 결정이 필요합니다.'
        };
      }
    }
    proposer = pool.slice().sort(function (a, b) { return b.stress - a.stress; })[0];
    return {
      id: proposer.id,
      name: proposer.name,
      reason: '불만이 커지고 있어요. 더 늦기 전에 모두의 뜻을 모아야 합니다.'
    };
  }

  function openVoteForAgenda(state, agenda, isFuneral) {
    var alive = getAliveVillagers(state);
    var voters = alive.filter(function (v) {
      return v.lifeStage !== LIFE_STAGES.CHILD && !v.isFeral && v.faction !== FACTION_TYPES.RESISTANCE && !v.exiled;
    });
    var exileTarget = agenda.id === 'agenda_exile_agitator' ? pickExileTarget(state) : null;
    var regimeSpec = Spec.regimes[state.regime];
    var talliesMap = {};
    var tallies = [];
    for (var i = 0; i < agenda.options.length; i++) {
      var opt = agenda.options[i];
      var entry = { optionId: opt.id, weight: 0, voterIds: [], voters: [] };
      talliesMap[opt.id] = entry;
      tallies.push(entry);
    }

    var livingVoterCount = voters.length;
    for (var vIdx = 0; vIdx < voters.length; vIdx++) {
      var p = voters[vIdx];
      var weight = 1.0;
      if (state.regime === REGIME_TYPES.AUTOCRACY) {
        if (p.id === state.leaderId) {
          weight = Math.max(regimeSpec.leaderVoteWeightBase, Math.floor(livingVoterCount * regimeSpec.leaderVoteLivingMult));
        } else {
          weight = 1.0;
        }
      } else if (state.regime === REGIME_TYPES.REPUBLIC) {
        if (state.representativeIds.indexOf(p.id) !== -1) {
          weight = regimeSpec.leaderVoteWeightBase;
        } else {
          weight = 0.0;
        }
      }
      if (p.traits.indexOf('SILVER_TONGUE') !== -1) weight += 0.5;

      // AI 옵션 선택: 성향 + 현재 생존 압박 반영
      var bestOptId = agenda.options[0].id;
      var bestScore = -9999;
      for (var o = 0; o < agenda.options.length; o++) {
        var op = agenda.options[o];
        var bias = (op.ideologyBias && typeof op.ideologyBias[p.disposition] === 'number') ? op.ideologyBias[p.disposition] : 0;
        if (agenda.id === 'agenda_monogamy_law' && hasTrait(p, 'PHILANDERER')) {
          if (op.id === 'keep_open_union') bias += 12;
          if (op.id === 'enact_monogamy') bias -= 12;
        }
        if ((agenda.id === 'agenda_regime_reform' || agenda.id === 'agenda_new_era_regime') && p.isCastaway) {
          if (op.id === 'shift_democracy' || op.id === 'declare_democracy') bias += 6;
          if (op.id === 'shift_autocracy' || op.id === 'declare_autocracy') bias -= 6;
        }
        if (agenda.id === 'agenda_castaway_policy') {
          if (p.isCastaway) {
            if (op.id === 'accept_castaways') bias += 8;
            if (op.id === 'reject_castaways') bias -= 8;
          } else {
            if ((p.ideology || 0) > 15 && op.id === 'reject_castaways') bias += 3;
            if ((state.castawayReputation === undefined ? 65 : state.castawayReputation) < 35 && op.id === 'reject_castaways') bias += 4;
          }
        }
        if (agenda.id === 'agenda_epidemic_response') {
          if (hasTrait(p, 'EMPATH')) {
            if (op.id === 'care_with_herbs') bias += 6;
            if (op.id === 'purge_infected') bias -= 6;
          }
          if (hasTrait(p, 'COLD_BLOODED') && op.id === 'purge_infected') bias += 6;
          if (p.isSick) {
            if (op.id === 'purge_infected') bias -= 15;
            if (op.id === 'care_with_herbs') bias += 8;
          }
        }
        if (agenda.id === 'agenda_defector_return' && state.pendingDefectorReturn) {
          var defId = state.pendingDefectorReturn.villagerId;
          var defV = getVillagerById(state, defId);
          var isFam = false;
          if (defV) {
            isFam = getSpouseList(p).indexOf(defId) !== -1
              || p.parentAId === defId || p.parentBId === defId
              || defV.parentAId === p.id || defV.parentBId === p.id;
          }
          var relDef = (p.relationships && typeof p.relationships[defId] === 'number') ? p.relationships[defId] : 0;
          if (isFam) bias += op.id === 'accept_defector' ? 10 : -10;
          else if (relDef >= 30) bias += op.id === 'accept_defector' ? 5 : -5;
          else if (relDef <= -25) bias += op.id === 'accept_defector' ? -6 : 6;
          if (hasTrait(p, 'EMPATH')) bias += op.id === 'accept_defector' ? 4 : -4;
          if (hasTrait(p, 'COLD_BLOODED') || hasTrait(p, 'HOSTILE')) bias += op.id === 'accept_defector' ? -4 : 4;
        }
        if (exileTarget) {
          if (p.id === exileTarget.id) {
            if (op.id === 'exile_top_rebel') bias -= 20;
            else bias += 20;
          } else {
            var relToTarget = (p.relationships && typeof p.relationships[exileTarget.id] === 'number')
              ? p.relationships[exileTarget.id] : 0;
            var isTargetSpouse = getSpouseList(p).indexOf(exileTarget.id) !== -1;
            if (isTargetSpouse || relToTarget >= 45) {
              if (op.id === 'exile_top_rebel') bias -= 6;
              else bias += 6;
            } else if (relToTarget <= -15) {
              if (op.id === 'exile_top_rebel') bias += 6;
              else bias -= 6;
            }
          }
        }
        if (p.hunger >= 55 && op.effects && (op.effects.food > 0 || op.effects.starvingHungerRelief > 0)) bias += 4;
        if (state.resources.water < 20 && op.effects && op.effects.water > 0) bias += 3;
        if (state.campfire < 30 && op.effects && op.effects.campfire > 0) bias += 3;
        if (bias > bestScore) {
          bestScore = bias;
          bestOptId = op.id;
        }
      }

      talliesMap[bestOptId].weight += weight;
      talliesMap[bestOptId].voterIds.push(p.id);
      talliesMap[bestOptId].voters.push({
        id: p.id,
        name: p.name,
        weight: weight,
        faction: p.faction,
        isLeader: p.id === state.leaderId,
        isRep: state.representativeIds.indexOf(p.id) !== -1
      });
    }

    var winningOptionId = tallies[0].optionId;
    var maxWeight = -1;
    for (var t = 0; t < tallies.length; t++) {
      if (tallies[t].weight > maxWeight) {
        maxWeight = tallies[t].weight;
        winningOptionId = tallies[t].optionId;
      }
    }

    var overridePreview = {};
    var vr = Spec.votingRules;
    for (var pr = 0; pr < agenda.options.length; pr++) {
      var oid = agenda.options[pr].id;
      if (oid === winningOptionId) {
        overridePreview[oid] = 0;
      } else {
        overridePreview[oid] = Math.round(vr.overrideBaseFaithLoss * regimeSpec.overridePenaltyMult * agenda.controversy);
      }
    }

    var proposer = selectAgendaProposer(state, agenda, voters, isFuneral, exileTarget);
    state.activeVote = {
      agendaId: agenda.id,
      title: agenda.title,
      category: agenda.category,
      stageGroup: agenda.stageGroup,
      controversy: agenda.controversy,
      dayOpened: state.day,
      proposerId: proposer.id,
      proposerName: proposer.name,
      proposerReason: proposer.reason,
      targetVillagerId: exileTarget ? exileTarget.id : null,
      tallies: tallies,
      winningOptionId: winningOptionId,
      overridePreview: overridePreview
    };
    state.phase = isFuneral ? GAME_PHASES.PAUSED_FUNERAL : GAME_PHASES.PAUSED_VOTE;
  }

  function applyAgendaEffects(state, option, rng, targetVillagerId) {
    var eff = option.effects || {};
    var alive = getAliveVillagers(state);
    if (eff.food) addResource(state, 'food', eff.food);
    if (eff.water) addResource(state, 'water', eff.water);
    if (eff.wood) addResource(state, 'wood', eff.wood);
    if (eff.stone) addResource(state, 'stone', eff.stone);
    if (eff.fiber) addResource(state, 'fiber', eff.fiber);
    if (eff.herb) addResource(state, 'herb', eff.herb);
    if (eff.hide) addResource(state, 'hide', eff.hide);
    if (eff.weapons) addResource(state, 'weapons', eff.weapons);
    if (eff.campfire) state.campfire = clamp(state.campfire + eff.campfire, 0, 100);
    if (eff.divinePower) state.divinePower = clamp(state.divinePower + eff.divinePower, 0, 100);
    if (eff.craftDiscoveryBoost) state.activeModifiers.craftDiscoveryBoost = eff.craftDiscoveryBoost;

    if (eff.priorityBranch && TECH_BRANCHES[eff.priorityBranch]) {
      state.priorityBranch = eff.priorityBranch;
    }
    if (eff.raftWork) addTechWork(state, TECH_BRANCHES.RAFT, eff.raftWork);
    if (eff.palaceWork) addTechWork(state, TECH_BRANCHES.PALACE, eff.palaceWork);
    if (eff.priorityWork) addTechWork(state, state.priorityBranch, eff.priorityWork);

    if (eff.setMarriageLaw) {
      state.marriageLaw = eff.setMarriageLaw;
      if (eff.setMarriageLaw === 'MONOGAMY') {
        enforceMonogamy(state);
        for (var pm = 0; pm < alive.length; pm++) {
          var pmv = alive[pm];
          if (hasTrait(pmv, 'PHILANDERER')) {
            applyStressDelta(pmv, 18, 1.0);
            pmv.faith = clamp(pmv.faith - 12, 0, 100);
            pmv.lastGrievance = '일부일처제 강제 반발';
            setSpeech(state, pmv, 'monologue', 'monogamy_backlash', 'ANGRY', null);
          }
        }
        addLog(state, 'MARRIAGE_LAW', '일부일처제가 제정되었습니다.', state.mainCampZone);
      } else {
        addLog(state, 'MARRIAGE_LAW', '자유연애(다처다부제)가 유지됩니다.', state.mainCampZone);
      }
    }

    if (eff.epidemicPolicy) {
      if (eff.epidemicPolicy === 'QUARANTINE') {
        state.epidemicPolicy = 'QUARANTINE';
        for (var qp = 0; qp < alive.length; qp++) {
          if (alive[qp].isSick) {
            alive[qp].isQuarantined = true;
            alive[qp].zone = ZONES.COAST;
            alive[qp].activity = 'REST';
            applyStressDelta(alive[qp], 12, 1.0);
            alive[qp].lastGrievance = '전염병 격리 조치';
          }
        }
        addLog(state, 'DISEASE', '🚧 전염병 감염자 전원 별도 격리 조치가 시행되었습니다.', ZONES.COAST);
      } else if (eff.epidemicPolicy === 'CARE') {
        state.epidemicPolicy = 'CARE';
        var herbsUsed = Math.min(4, Math.floor(state.resources.herb));
        state.resources.herb = Math.max(0, state.resources.herb - herbsUsed);
        for (var cp2 = 0; cp2 < alive.length; cp2++) {
          if (alive[cp2].isSick) {
            alive[cp2].health = clamp(alive[cp2].health + 10 + herbsUsed * 3, -alive[cp2].stats.willpower, 100);
          }
        }
        addLog(state, 'DISEASE', '🌿 약초 집중 치료가 시작되었습니다. (약초 ' + herbsUsed + '개 투입)', state.mainCampZone);
      } else if (eff.epidemicPolicy === 'PURGE') {
        var purgedNames = [];
        for (var pp = 0; pp < alive.length; pp++) {
          var pv2 = alive[pp];
          if (!pv2.isSick) continue;
          pv2.alive = false;
          pv2.activity = 'DEAD';
          pv2.isSick = false;
          pv2.isQuarantined = false;
          pv2.deathCause = '전염병 방역 처형';
          pv2.deathDay = state.day;
          state.totalDeaths += 1;
          purgedNames.push(pv2.name);
          var pSp = getSpouseList(pv2).slice();
          for (var psi = 0; psi < pSp.length; psi++) {
            var spObj2 = getVillagerById(state, pSp[psi]);
            if (spObj2) unlinkSpouses(spObj2, pv2);
          }
          pv2.spouseIds = [];
          pv2.spouseId = null;
          addLog(state, 'DEATH', '🪦 ' + pv2.name + ' 사망 — 사인: 전염병 방역 처형', state.mainCampZone);
          handleLeadershipSuccession(state, pv2, rng);
        }
        state.epidemicPolicy = 'NONE';
        addLog(state, 'DISEASE', '☠ 극단적 방역 결정 — 감염자 ' + purgedNames.length + '명이 처형되었습니다.', state.mainCampZone);
      }
    }

    if (eff.setRegime && REGIME_TYPES[eff.setRegime]) {
      state.regime = eff.setRegime;
      updatePoliticalLeadership(state);
      addLog(state, 'REGIME', Spec.regimes[state.regime].label + ' 체제로 전환되었습니다.', state.mainCampZone);
    }

    if (eff.reformRegime && REGIME_TYPES[eff.reformRegime]) {
      var prevReg = state.regime;
      state.regime = eff.reformRegime;
      state.pendingNewEraRegime = false;
      state.lastRegimeReformDay = state.day;
      updatePoliticalLeadership(state);
      var regAlive = getAliveVillagers(state).filter(function (v) { return v.tribe !== TRIBE_TYPES.REBEL_TRIBE; });
      for (var rg = 0; rg < regAlive.length; rg++) {
        var vReg = regAlive[rg];
        if (prevReg !== eff.reformRegime && vReg.regimeAffinity && vReg.regimeAffinity !== eff.reformRegime) {
          applyStressDelta(vReg, 7, 1.0);
          vReg.faith = clamp(vReg.faith - 4, 0, 100);
          vReg.lastGrievance = '체제 개혁 반발';
        }
        vReg.regimeAffinity = eff.reformRegime;
      }
      addLog(state, 'REGIME_REFORM', '🏛 새 시대 체제 선포: ' + Spec.regimes[prevReg].label + ' → ' + Spec.regimes[eff.reformRegime].label, state.mainCampZone);
    }

    if (eff.tigerHuntMode) {
      resolveTigerHuntOutcome(state, eff.tigerHuntMode, rng);
    }

    if (eff.rebelDiplomacy && DIPLOMACY_STATES[eff.rebelDiplomacy]) {
      applyRebelDiplomacy(state, eff.rebelDiplomacy, rng);
    }

    if (eff.setCastawayPolicy === 'OPEN' || eff.setCastawayPolicy === 'CLOSED') {
      state.castawayPolicy = eff.setCastawayPolicy;
      if (eff.setCastawayPolicy === 'CLOSED') {
        var closedMsg = '이제 우리 무인도로 표류된 생존자들은 섬에서 추방됩니다. 배도 없는데 어디로 가냐고요? 그건 저도 모르겠습니다.';
        state.noticeSeq = (state.noticeSeq || 0) + 1;
        state.lastNotice = { seq: state.noticeSeq, title: '📢 해안 봉쇄 · 표류자 추방 포고', message: closedMsg };
        addLog(state, 'CASTAWAY_POLICY', '🚫 ' + closedMsg, state.mainCampZone);
      } else {
        addLog(state, 'CASTAWAY_POLICY', '🛟 표류자 수용 유지 — 해안을 개방합니다.', state.mainCampZone);
      }
    }
    if (typeof eff.castawayRepDelta === 'number') {
      state.castawayReputation = clamp((state.castawayReputation === undefined ? 65 : state.castawayReputation) + eff.castawayRepDelta, 0, 100);
    }

    if (option.id === 'enact_cannibalism') {
      registerTaboo(state, TABOO_TYPES.BLOOD_TABOO, '식인의 금기가 세대에 각인되었습니다.');
    }

    var conflictMult = getConflictIntensity(state);
    for (var i = 0; i < alive.length; i++) {
      var p = alive[i];
      var ideologyShift = option.ideologyBias && typeof option.ideologyBias[p.disposition] === 'number' ? option.ideologyBias[p.disposition] : 0;
      if (ideologyShift) p.ideology = clamp((p.ideology || 0) + ideologyShift * 2, -100, 100);
      if (eff.allStress) {
        var sMult = eff.allStress > 0 ? conflictMult : 1.0;
        if (option.id === 'enact_cannibalism') sMult *= getTraitMult(p, 'cannibalismStressMult', 1.0);
        else if (option.id === 'formal_burial' || option.id === 'quick_cremation' || option.id === 'abandon_body') {
          sMult *= getTraitMult(p, 'funeralStressMult', 1.0);
        }
        applyStressDelta(p, eff.allStress, sMult);
      }
      if (eff.allFatigue) p.fatigue = clamp(p.fatigue + eff.allFatigue, 0, 100);
      if (eff.allHealth) p.health = clamp(p.health + eff.allHealth, -p.stats.willpower, 100);
      if (eff.allFaith) p.faith = clamp(p.faith + eff.allFaith, 0, 100);
      if (eff.allHumanity) applyHumanityDelta(p, eff.allHumanity, state);
      if (eff.allIdeologyDelta) p.ideology = clamp((p.ideology || 0) + eff.allIdeologyDelta, -100, 100);
      if (eff.starvingHungerRelief && p.hunger >= Spec.funeral.cannibalismHungerThreshold) {
        p.hunger = clamp(p.hunger - eff.starvingHungerRelief, 0, 100);
      }
      if (eff.settlerStress && p.faction === FACTION_TYPES.SETTLER) applyStressDelta(p, eff.settlerStress, conflictMult);
      if (eff.escapistStress && p.faction === FACTION_TYPES.ESCAPIST) applyStressDelta(p, eff.escapistStress, conflictMult);
      if (eff.settlerFaith && p.faction === FACTION_TYPES.SETTLER) p.faith = clamp(p.faith + eff.settlerFaith, 0, 100);
      if (eff.escapistFaith && p.faction === FACTION_TYPES.ESCAPIST) p.faith = clamp(p.faith + eff.escapistFaith, 0, 100);
      if (eff.rebelStress && (p.faction === FACTION_TYPES.RESISTANCE || p.disposition === DISPOSITION_TYPES.REBELLIOUS)) {
        applyStressDelta(p, eff.rebelStress, conflictMult);
      }
      if (eff.rebelFaith && (p.faction === FACTION_TYPES.RESISTANCE || p.disposition === DISPOSITION_TYPES.REBELLIOUS)) {
        p.faith = clamp(p.faith + eff.rebelFaith, 0, 100);
      }
      if (eff.loyalistFaith && p.faction === FACTION_TYPES.LOYALIST) p.faith = clamp(p.faith + eff.loyalistFaith, 0, 100);
      if (eff.rebellionRelief) {
        if (p.rebellionStage === REBELLION_STAGES.AGITATION) p.rebellionStage = REBELLION_STAGES.SABOTAGE;
        else if (p.rebellionStage === REBELLION_STAGES.SABOTAGE) p.rebellionStage = REBELLION_STAGES.NONE;
      }
    }

    if (eff.exileTopAgitator) {
      var target = targetVillagerId ? getVillagerById(state, targetVillagerId) : null;
      if (!target || !target.alive || target.exiled) {
        target = pickExileTarget(state);
      }
      if (target) {
        target.exiled = true;
        target.faction = FACTION_TYPES.RESISTANCE;
        target.rebellionStage = REBELLION_STAGES.RESISTANCE;
        target.lastGrievance = '추방 보복';
        target.rebellionReason = '추방 보복';
        if (state.unlockedZones.indexOf(ZONES.HIDEOUT) === -1) state.unlockedZones.push(ZONES.HIDEOUT);
        target.zone = ZONES.HIDEOUT;
        var hp = scatterInZone(rng, ZONES.HIDEOUT);
        target.x = hp.x;
        target.y = hp.y;
        state.noticeSeq = (state.noticeSeq || 0) + 1;
        if (target.isCastaway) {
          var exileMsg = target.name + '이(가) 추방되었습니다. 이제 우리 무인도로 표류된 생존자들은 섬에서 추방됩니다. 배도 없는데 어디로 가냐고요? 그건 저도 모르겠습니다.';
          state.lastNotice = { seq: state.noticeSeq, title: '📢 표류자 추방 완료', message: exileMsg };
        } else {
          state.lastNotice = { seq: state.noticeSeq, title: '📢 추방 결정', message: target.name + '이(가) 섬에서 추방되었습니다. 배도 없는데 어디로 가냐고요? 일단 절벽 너머 은신처로 갔습니다.' };
        }
        setSpeech(state, target, 'monologue', 'exile', 'ANGRY', null);
        addLog(state, 'EXILE', target.name + '이(가) 추방 보복으로 레지스탕스에 합류했습니다.', ZONES.HIDEOUT);
      }
    }
  }

  function triggerFuneralIfNeeded(state, deceased, cause, rng) {
    if (!deceased || state.phase === GAME_PHASES.ENDED || state.pendingFuneral) return;
    var alive = getAliveVillagers(state);
    if (alive.length < Spec.rebellion.minSurvivorsForGame) return;

    var starvingCount = 0;
    for (var i = 0; i < alive.length; i++) {
      if (alive[i].hunger >= Spec.funeral.cannibalismHungerThreshold) starvingCount++;
      // 전원 작업 중단 및 주 거점 집결
      alive[i].zone = state.mainCampZone;
      var pos = scatterInZone(rng, state.mainCampZone);
      alive[i].x = pos.x;
      alive[i].y = pos.y;
      alive[i].activity = 'FUNERAL';
      setSpeech(state, alive[i], 'social', 'funeral', 'GRIEF', rng);
    }

    var cannibalismUnlocked = starvingCount > (alive.length * (Spec.funeral.cannibalismMajorityRatio || 0.5));
    var agendaId = cannibalismUnlocked ? Spec.funeral.cannibalismAgendaId : Spec.funeral.regularAgendaId;
    var agenda = AGENDA_MAP[agendaId];
    state.pendingFuneral = {
      deceasedId: deceased.id,
      deceasedName: deceased.name,
      cause: cause,
      dayDied: state.day,
      starvingCount: starvingCount,
      cannibalismUnlocked: cannibalismUnlocked
    };
    addLog(state, 'FUNERAL', deceased.name + ' 사망(' + cause + ') — 장례 방식 결정 대기' + (cannibalismUnlocked ? ' [식인 의제 출현!]' : ''), state.mainCampZone);
    openVoteForAgenda(state, agenda, true);
  }

  function handleLeadershipSuccession(state, deceased, rng) {
    if (!deceased || state.phase === GAME_PHASES.ENDED) return;
    var aliveAll = getAliveVillagers(state);
    if (aliveAll.length === 0) return;

    function leaderScore(v) {
      return v.stats.strength * 0.6 + v.stats.charisma * 0.4;
    }

    if (state.regime === REGIME_TYPES.AUTOCRACY && state.leaderId === deceased.id) {
      var contenders = aliveAll.filter(function (v) {
        return v.lifeStage !== LIFE_STAGES.CHILD && !v.isFeral && !v.exiled && v.faction !== FACTION_TYPES.RESISTANCE;
      });
      contenders.sort(function (a, b) { return leaderScore(b) - leaderScore(a); });
      var heirs = findHeirsOf(state, deceased);

      if (heirs.length > 0) {
        var heir = heirs[0];
        state.leaderId = heir.id;
        state.representativeIds = [];
        addLog(state, 'LEADER', '👑 [왕위 계승] 독재자 ' + deceased.name + ' 사망 — ' + heir.generation + '세 ' + heir.name + '이(가) 권력을 세습했습니다.', state.mainCampZone);

        var rival = null;
        if (heirs.length >= 2 && heirs[1].lifeStage !== LIFE_STAGES.CHILD) {
          rival = heirs[1];
        } else {
          for (var ci = 0; ci < contenders.length; ci++) {
            var c = contenders[ci];
            if (c.id === heir.id) continue;
            if (c.disposition === DISPOSITION_TYPES.REBELLIOUS
              || areDispositionsClashing(c.disposition, heir.disposition)
              || c.disposition !== heir.disposition
              || (heir.relationships[c.id] || 0) < 35
              || heir.lifeStage === LIFE_STAGES.CHILD
              || leaderScore(c) > leaderScore(heir)) {
              rival = c;
              break;
            }
          }
        }

        var struggleChance = clamp(
          0.45
          + (heirs.length >= 2 ? 0.25 : 0)
          + (heir.lifeStage === LIFE_STAGES.CHILD ? 0.25 : 0)
          + (rival && leaderScore(rival) > leaderScore(heir) ? 0.15 : 0),
          0.25,
          0.92
        );
        if (rival && rng() < struggleChance) {
          var hrRel = clamp((heir.relationships[rival.id] || 0) - 35, -100, 100);
          heir.relationships[rival.id] = hrRel;
          rival.relationships[heir.id] = hrRel;

          for (var bi = 0; bi < aliveAll.length; bi++) {
            var bp = aliveAll[bi];
            if (bp.id === heir.id || bp.id === rival.id || bp.lifeStage === LIFE_STAGES.CHILD) continue;
            var favorRival = (bp.relationships[rival.id] || 0) > (bp.relationships[heir.id] || 0) || bp.disposition === rival.disposition;
            if (favorRival) {
              var bhRel = clamp((bp.relationships[heir.id] || 0) - 15, -100, 100);
              bp.relationships[heir.id] = bhRel;
              heir.relationships[bp.id] = bhRel;
              applyStressDelta(bp, 14, 1.0);
              bp.lastGrievance = '왕위 계승 알력 싸움';
            } else {
              var brRel = clamp((bp.relationships[rival.id] || 0) - 15, -100, 100);
              bp.relationships[rival.id] = brRel;
              rival.relationships[bp.id] = brRel;
            }
          }

          rival.health = Math.max(-rival.stats.willpower + 2, rival.health - 10);
          rival.lastDamageCause = '왕위 계승 알력 싸움';
          if (heir.lifeStage !== LIFE_STAGES.CHILD) {
            heir.health = Math.max(-heir.stats.willpower + 2, heir.health - 8);
            heir.lastDamageCause = '왕위 계승 알력 싸움';
          }
          state.lastCombat = {
            day: state.day,
            attackerId: rival.id,
            defenderId: heir.id,
            damage: 8,
            zone: state.mainCampZone,
            kind: 'BRAWL'
          };

          var canUsurp = heir.lifeStage === LIFE_STAGES.CHILD || computeCombatPower(rival) > computeCombatPower(heir) * 1.25;
          if (canUsurp && rng() < 0.4) {
            state.leaderId = rival.id;
            applyStressDelta(heir, 35, 1.0);
            heir.faith = clamp(heir.faith - 25, 0, 100);
            heir.lastGrievance = '왕위 찬탈 원한';
            setSpeech(state, rival, 'social', 'succession_rival', 'ANGRY', null, heir.id, null, 1);
            addLog(state, 'LEADER', '⚔ [왕위 찬탈] ' + rival.name + '이(가) 알력 싸움 끝에 ' + heir.name + '을(를) 밀어내고 독재자가 되었습니다!', state.mainCampZone);
          } else {
            applyStressDelta(rival, 32, 1.0);
            rival.faith = clamp(rival.faith - 22, 0, 100);
            rival.lastGrievance = '왕위 계승 알력 싸움';
            setSpeech(state, rival, 'social', 'succession_rival', 'ANGRY', null, heir.id, null, 2);
            setSpeech(state, heir, 'social', 'succession_heir', 'ANGRY', null, rival.id, null, 3);
            addLog(state, 'CLASH', '⚔ [계승 알력] ' + rival.name + '이(가) ' + heir.name + '의 왕위 세습에 반발해 충돌했습니다!', state.mainCampZone);
          }
        }
      } else if (contenders.length > 0) {
        var c1 = contenders[0];
        var c2 = contenders[1] || null;
        state.leaderId = c1.id;
        state.representativeIds = [];
        addLog(state, 'LEADER', '👑 독재자 ' + deceased.name + ' 사망(후계 없음) — ' + c1.name + '이(가) 권력을 장악했습니다.', state.mainCampZone);
        if (c2 && rng() < 0.65) {
          var vRel = clamp((c1.relationships[c2.id] || 0) - 30, -100, 100);
          c1.relationships[c2.id] = vRel;
          c2.relationships[c1.id] = vRel;
          applyStressDelta(c1, 15, 1.0);
          applyStressDelta(c2, 15, 1.0);
          c2.faith = clamp(c2.faith - 15, 0, 100);
          c2.lastGrievance = '권력 공백 알력 싸움';
          c1.health = Math.max(-c1.stats.willpower + 2, c1.health - 6);
          c2.health = Math.max(-c2.stats.willpower + 2, c2.health - 8);
          c1.lastDamageCause = '권력 공백 알력 싸움';
          c2.lastDamageCause = '권력 공백 알력 싸움';
          state.lastCombat = {
            day: state.day,
            attackerId: c2.id,
            defenderId: c1.id,
            damage: 6,
            zone: state.mainCampZone,
            kind: 'BRAWL'
          };
          setSpeech(state, c2, 'social', 'succession_rival', 'ANGRY', null, c1.id, null, 4);
          addLog(state, 'CLASH', '⚔ [권력 다툼] ' + c2.name + '이(가) ' + c1.name + '의 집권에 반발해 충돌했습니다!', state.mainCampZone);
        }
      } else {
        state.leaderId = null;
      }
      return;
    }

    if (state.regime === REGIME_TYPES.REPUBLIC && Array.isArray(state.representativeIds) && state.representativeIds.indexOf(deceased.id) !== -1) {
      state.representativeIds = state.representativeIds.filter(function (id) { return id !== deceased.id; });
      var repContenders = aliveAll.filter(function (v) {
        return v.lifeStage !== LIFE_STAGES.CHILD && !v.isFeral && !v.exiled
          && v.faction !== FACTION_TYPES.RESISTANCE
          && state.representativeIds.indexOf(v.id) === -1;
      });
      repContenders.sort(function (a, b) {
        var sa = a.stats.charisma + a.stats.willpower + (a.lifeStage === LIFE_STAGES.ELDER ? Spec.lifecycle.elderCharismaBonus : 0);
        var sb = b.stats.charisma + b.stats.willpower + (b.lifeStage === LIFE_STAGES.ELDER ? Spec.lifecycle.elderCharismaBonus : 0);
        return sb - sa;
      });
      var adultHeirs = findHeirsOf(state, deceased).filter(function (h) {
        return h.lifeStage !== LIFE_STAGES.CHILD && state.representativeIds.indexOf(h.id) === -1;
      });

      if (adultHeirs.length > 0) {
        var repHeir = adultHeirs[0];
        state.representativeIds.push(repHeir.id);
        state.leaderId = state.representativeIds[0] || null;
        addLog(state, 'LEADER', '🏛 [의석 계승] 대표 ' + deceased.name + ' 사망 — ' + repHeir.generation + '세 ' + repHeir.name + '이(가) 의석을 승계했습니다.', state.mainCampZone);
        var repRival = null;
        for (var rri = 0; rri < repContenders.length; rri++) {
          if (repContenders[rri].id !== repHeir.id) { repRival = repContenders[rri]; break; }
        }
        if (repRival && rng() < 0.55) {
          var rrRel = clamp((repRival.relationships[repHeir.id] || 0) - 28, -100, 100);
          repRival.relationships[repHeir.id] = rrRel;
          repHeir.relationships[repRival.id] = rrRel;
          applyStressDelta(repRival, 24, 1.0);
          repRival.faith = clamp(repRival.faith - 15, 0, 100);
          repRival.lastGrievance = '의회 세습 알력 싸움';
          setSpeech(state, repRival, 'social', 'republic_rival', 'ANGRY', null, repHeir.id, null, 5);
          addLog(state, 'CLASH', '⚡ [의회 알력] ' + repRival.name + '이(가) ' + repHeir.name + '의 의석 세습에 반발했습니다!', state.mainCampZone);
        }
      } else if (repContenders.length > 0) {
        var rc1 = repContenders[0];
        var rc2 = repContenders[1] || null;
        state.representativeIds.push(rc1.id);
        state.leaderId = state.representativeIds[0] || null;
        addLog(state, 'LEADER', '🏛 [보궐 승계] ' + rc1.name + '이(가) 공석이 된 의회 대표직을 맡았습니다.', state.mainCampZone);
        if (rc2 && rng() < 0.50) {
          var rcRel = clamp((rc1.relationships[rc2.id] || 0) - 22, -100, 100);
          rc1.relationships[rc2.id] = rcRel;
          rc2.relationships[rc1.id] = rcRel;
          applyStressDelta(rc2, 18, 1.0);
          rc2.faith = clamp(rc2.faith - 10, 0, 100);
          rc2.lastGrievance = '의회 권력 알력 싸움';
          setSpeech(state, rc2, 'social', 'republic_rival', 'ANGRY', null, rc1.id, null, 6);
          addLog(state, 'CLASH', '⚡ [의회 알력] ' + rc2.name + '이(가) ' + rc1.name + '의 대표 선출에 반발했습니다!', state.mainCampZone);
        }
      } else {
        state.leaderId = state.representativeIds[0] || null;
      }
    }
  }

  function killVillager(state, v, cause, rng) {
    if (!v.alive) return;
    var finalCause = cause || v.lastDamageCause || '체력 고갈';
    v.alive = false;
    v.activity = 'DEAD';
    v.deathCause = finalCause;
    v.deathDay = state.day;
    if (v.isSick && v.infectionType && state.activeOutbreaks && state.activeOutbreaks[v.infectionType]) {
      var fatalOutbreak = state.activeOutbreaks[v.infectionType];
      if (fatalOutbreak.deceasedIds.indexOf(v.id) === -1) fatalOutbreak.deceasedIds.push(v.id);
      if ((v.generation || 1) === 1 || v.id === state.leaderId || (state.representativeIds || []).indexOf(v.id) !== -1 || v.prestige >= 10) fatalOutbreak.isImportantCasualty = true;
      v.isSick = false;
    }
    state.totalDeaths += 1;
    addLog(state, 'DEATH', '🪦 ' + v.name + ' 사망 — 사인: ' + finalCause, state.mainCampZone);
    // 모든 생존자의 배우자 목록에서 사망자 제거 (유령 참조 방지)
    var sps = getSpouseList(v).slice();
    for (var si = 0; si < sps.length; si++) {
      var sp = getVillagerById(state, sps[si]);
      if (sp) unlinkSpouses(sp, v);
    }
    v.spouseIds = [];
    v.spouseId = null;
    handleLeadershipSuccession(state, v, rng);
    triggerFuneralIfNeeded(state, v, finalCause, rng);
    updateDiseaseOutbreaks(state);
  }

  function checkCriticalWarnings(state) {
    var list = getAliveVillagers(state);
    for (var i = 0; i < list.length; i++) {
      var v = list[i];
      if (v.health >= 45) {
        v.criticalWarned = false;
      } else if (v.health <= 20 && v.health >= -v.stats.willpower && !v.criticalWarned) {
        v.criticalWarned = true;
        setSpeech(state, v, 'monologue', 'critical', 'ANGRY', null);
        addLog(state, 'CRITICAL', '🚨 ' + v.name + ' 위독! (' + (v.lastDamageCause || '체력 저하') + ')', v.zone);
      }
    }
  }

  function getDiseaseImmunity(state, v, diseaseId) {
    var cfg = Spec.vNext.diseaseSystem;
    var immunity = cfg.immunity.base + (v.innateImmunity || 0);
    if (v.antibodies && (v.antibodies[diseaseId] || 0) >= state.day) immunity += cfg.immunity.antibodyBonus;
    immunity -= (v.stress || 0) * cfg.immunity.stressPenaltyPerPoint;
    if (state.resources.food < 12) immunity -= cfg.immunity.poorNutritionPenalty;
    if (v.health < 55) immunity -= cfg.immunity.injuryPenalty;
    if (v.age >= Spec.lifecycle.adultElderAge) immunity -= cfg.immunity.elderRisk;
    if (v.age <= 1) immunity -= cfg.immunity.infantRisk;
    if ((state.taboos || []).indexOf(TABOO_TYPES.PLAGUE_PURITY) !== -1 && (v.generation || 1) >= 2) immunity += 0.05;
    return clamp(immunity, 0, 0.92);
  }

  function infectVillager(state, v, sourceLabel, diseaseId) {
    if (!v || !v.alive || v.isSick) return false;
    var inferred = diseaseId;
    if (!inferred) {
      var source = String(sourceLabel || '').toLowerCase();
      inferred = (source.indexOf('교상') !== -1 || source.indexOf('상처') !== -1 || source.indexOf('사냥') !== -1 || source.indexOf('멧돼지') !== -1 || source.indexOf('호랑이') !== -1)
        ? DISEASE_TYPES.WOUND_INFECTION : DISEASE_TYPES.ENDEMIC_FEVER;
    }
    if (!Spec.vNext.diseaseSystem.diseases[inferred]) inferred = DISEASE_TYPES.ENDEMIC_FEVER;
    v.isSick = true;
    v.sickDays = 0;
    v.infectionType = inferred;
    v.lastDamageCause = Spec.vNext.diseaseSystem.diseases[inferred].label;
    if (!state.activeOutbreaks) state.activeOutbreaks = {};
    var outbreak = state.activeOutbreaks[inferred];
    if (!outbreak || outbreak.finalized) {
      outbreak = {
        outbreakId: 'outbreak_' + state.nextOutbreakSeq + '_' + inferred,
        diseaseId: inferred,
        diseaseName: Spec.vNext.diseaseSystem.diseases[inferred].label,
        startDay: state.day,
        endDay: null,
        durationDays: 0,
        totalInfected: 0,
        recoveredIds: [],
        deceasedIds: [],
        isImportantCasualty: false,
        zeroSince: null,
        finalized: false
      };
      state.nextOutbreakSeq = (state.nextOutbreakSeq || 1) + 1;
      state.activeOutbreaks[inferred] = outbreak;
    }
    outbreak.zeroSince = null;
    outbreak.totalInfected += 1;
    addLog(state, 'DISEASE', '☣ ' + v.name + ' — ' + v.lastDamageCause + '에 걸렸습니다.', v.zone);
    recordThought(state, v, 'THOUGHT', v.lastDamageCause + '… 몸이 불덩이 같다.', 'ANGRY');
    return true;
  }

  function computeDiseaseInfectionChance(state, v, diseaseId, contactMult) {
    var cfg = Spec.vNext.diseaseSystem;
    var disease = cfg.diseases[diseaseId];
    if (!disease) return 0;
    if (v && v.antibodies && (v.antibodies[diseaseId] || 0) >= state.day) return 0;
    var environment = 1 + Math.max(0, getAliveVillagers(state).length - 8) * cfg.environment.crowdingPerVillager;
    if (diseaseId === DISEASE_TYPES.WATERBORNE_PLAGUE && state.resources.water < cfg.environment.poorHygieneWaterThreshold) environment *= cfg.environment.poorHygieneMultiplier;
    return Math.max(cfg.immunity.minimumChance, disease.transmissionRate * (1 - getDiseaseImmunity(state, v, diseaseId)) * environment * (contactMult || 1));
  }

  function tryDiseaseExposure(state, v, diseaseId, sourceLabel, rng, contactMult) {
    if (!v || !v.alive || v.isSick) return false;
    var cfg = Spec.vNext.diseaseSystem;
    var disease = cfg.diseases[diseaseId];
    if (!disease) return false;
    var chance = computeDiseaseInfectionChance(state, v, diseaseId, contactMult);
    if (rng() < chance) return infectVillager(state, v, sourceLabel, diseaseId);
    if (v.antibodies && (v.antibodies[diseaseId] || 0) >= state.day && (!v.lastImmunityLogDay || v.lastImmunityLogDay < state.day)) {
      v.lastImmunityLogDay = state.day;
      addLog(state, 'IMMUNITY', '🛡 ' + v.name + '의 항체가 ' + disease.label + '를 막았습니다.', v.zone);
    }
    return false;
  }

  function recoverFromDisease(state, v, diseaseId, disease) {
    v.isSick = false;
    v.sickDays = 0;
    v.isQuarantined = false;
    v.infectionType = null;
    if (!v.antibodies) v.antibodies = {};
    v.antibodies[diseaseId] = state.day + 10000;
    var outbreak = state.activeOutbreaks && state.activeOutbreaks[diseaseId];
    if (outbreak && outbreak.recoveredIds.indexOf(v.id) === -1) outbreak.recoveredIds.push(v.id);
    addLog(state, 'HEAL', '💚 ' + josa(v.name, '이/가') + ' ' + josa(disease.label, '을/를') + ' 이겨내고 항체를 얻었습니다.', v.zone);
    recordThought(state, v, 'THOUGHT', disease.label + '을 이겨냈다. 아직 살아갈 힘이 있다.', 'HAPPY');
  }

  function registerTaboo(state, tabooId, msg) {
    if (!tabooId || !TABOO_TYPES[tabooId]) return;
    if (!Array.isArray(state.taboos)) state.taboos = [];
    if (state.taboos.indexOf(tabooId) !== -1) return;
    state.taboos.push(tabooId);
    addLog(state, 'TABOO', '🕯 금기 각인: ' + (msg || tabooId), state.mainCampZone);
  }

  function unlockNextPreservationTech(state, reasonLabel) {
    var cfg = Spec.vNext4 && Spec.vNext4.preservation;
    if (!cfg) return null;
    if (!Array.isArray(state.preservationTechs)) state.preservationTechs = [];
    for (var i = 0; i < cfg.techs.length; i++) {
      var tid = cfg.techs[i];
      if (state.preservationTechs.indexOf(tid) === -1) {
        state.preservationTechs.push(tid);
        var label = (cfg.techLabels && cfg.techLabels[tid]) || tid;
        addLog(state, 'PRESERVATION', '🧂 보존 기술 [' + label + '] 해금! (' + reasonLabel + ')', state.mainCampZone);
        state.foodFreshness = clamp((state.foodFreshness || 50) + 18, 0, 100);
        return tid;
      }
    }
    return null;
  }

  function applyRebelDiplomacy(state, mode, rng) {
    if (!state.rebelTribe) return;
    var cfg = Spec.vNext4 && Spec.vNext4.rebelTribe;
    var prev = state.rebelTribe.diplomacy || DIPLOMACY_STATES.HOSTILE;
    state.rebelTribe.diplomacy = mode;
    if (mode === DIPLOMACY_STATES.TRADE) {
      if (state.resources.wood >= cfg.tradeCostWood) {
        state.resources.wood -= cfg.tradeCostWood;
        addResource(state, 'food', cfg.tradeGainFood);
        state.rebelTribe.resources.wood += cfg.tradeCostWood;
        state.rebelTribe.resources.food = Math.max(0, state.rebelTribe.resources.food - Math.min(state.rebelTribe.resources.food, cfg.tradeGainFood * 0.6));
        state.rebelTribe.lastTradeDay = state.day;
        addLog(state, 'DIPLOMACY', '🤝 독립 부족과 물자 거래 성립 (목재 -' + cfg.tradeCostWood + ' / 식량 +' + cfg.tradeGainFood + ')', ZONES.HIDEOUT);
      } else {
        state.rebelTribe.diplomacy = DIPLOMACY_STATES.TRUCE;
        addLog(state, 'DIPLOMACY', '🕊 목재가 부족해 불가침 휴전만 체결했습니다.', ZONES.HIDEOUT);
      }
      if (state.civilWar.active) {
        state.civilWar.active = false;
        state.lastCombat = null;
      }
    } else if (mode === DIPLOMACY_STATES.TRUCE) {
      if (state.civilWar.active) {
        state.civilWar.active = false;
        state.lastCombat = null;
      }
      addLog(state, 'DIPLOMACY', '🕊 독립 부족과 불가침 경계 상태에 들어갔습니다.', ZONES.HIDEOUT);
    } else if (mode === DIPLOMACY_STATES.WAR) {
      state.civilWar.active = true;
      state.civilWar.dayStarted = state.day;
      state.phase = GAME_PHASES.CIVIL_WAR;
      addLog(state, 'CIVIL_WAR', '⚔ 독립 부족과의 전면전이 선포되었습니다! (' + prev + ' → WAR)', ZONES.HIDEOUT);
    }
  }

  function resolveTigerHuntOutcome(state, mode, rng) {
    var cfg = Spec.vNext.tigerRaid;
    state.lastTigerEncounterDay = typeof state.lastTigerEncounterDay === 'number' ? state.lastTigerEncounterDay : 0;
    if (state.lastTigerEncounterDay > 0 && (!state.endlessMode || state.day - state.lastTigerEncounterDay < cfg.endlessCooldownDays)) return false;
    var alive = getAliveVillagers(state).filter(function (v) { return v.tribe !== TRIBE_TYPES.REBEL_TRIBE && v.lifeStage !== LIFE_STAGES.CHILD && !v.isFeral && !v.isQuarantined && !v.exiled; });
    state.pendingTigerHunt = false;
    state.lastTigerEncounterDay = state.day;
    state.forestClosedThroughDay = typeof state.forestClosedThroughDay === 'number' ? state.forestClosedThroughDay : 0;
    if (state.activeIncident && state.activeIncident.id === cfg.id) {
      state.activeIncident.targetIds = [];
      state.activeIncident.defenderIds = [];
      state.activeIncident.wildlifeOutcome = mode === 'HIDE' ? 'SHELTERED' : 'PENDING';
    }
    if (state.ecosystem) {
      state.ecosystem.predators = clamp(state.ecosystem.predators - (mode === 'HUNT_TOGETHER' ? 14 : 4), 0, 100);
    }
    if (mode === 'HIDE') {
      state.forestClosedThroughDay = Math.max(state.forestClosedThroughDay, state.day + (cfg.forestClosureDays || 1));
      var foodLoss = Math.min(state.resources.food, 8);
      state.resources.food = Math.max(0, state.resources.food - foodLoss);
      for (var hi = 0; hi < alive.length; hi++) {
        applyStressDelta(alive[hi], 6, 1.0);
        alive[hi].ideology = clamp((alive[hi].ideology || 0) - 4, -100, 100);
      }
      addLog(state, 'TIGER_HUNT', '🏕 호랑이 습격을 피해 거점에 은신했습니다. (식량 -' + foodLoss + ')', state.mainCampZone);
      return true;
    }

    var fighters = alive.filter(function (v) {
      var equipped = v.equipment && (v.equipment.weapon || v.equipment.tool);
      return v.lifeStage === LIFE_STAGES.ADULT && v.health >= (cfg.minHunterHealth || 50)
        && (v.role === ROLE_TYPES.PEACEKEEPER || equipped);
    });
    fighters.sort(function (a, b) { return (b.role === ROLE_TYPES.PEACEKEEPER ? 1 : 0) - (a.role === ROLE_TYPES.PEACEKEEPER ? 1 : 0) || computeCombatPower(b) - computeCombatPower(a); });
    fighters = fighters.slice(0, cfg.maxHunters || 4);
    if (fighters.length === 0) {
      state.forestClosedThroughDay = Math.max(state.forestClosedThroughDay, state.day + (cfg.forestClosureDays || 1));
      if (state.activeIncident && state.activeIncident.id === cfg.id) state.activeIncident.wildlifeOutcome = 'ESCAPED';
      addLog(state, 'TIGER_HUNT', '호랑이를 마주한 주민이 없어 숲을 닫았습니다.', ZONES.FOREST);
      return false;
    }
    if (state.activeIncident && state.activeIncident.id === cfg.id) state.activeIncident.defenderIds = fighters.map(function (v) { return v.id; });
    var power = state.resources.weapons * 10;
    for (var fi = 0; fi < fighters.length; fi++) {
      fighters[fi].zone = ZONES.FOREST;
      fighters[fi].activity = 'FIGHT';
      power += computeCombatPower(fighters[fi]) * (fighters[fi].role === ROLE_TYPES.PEACEKEEPER ? 1.45 : 1.0);
    }
    var tigerWon = power >= cfg.combatCheck;
    if (state.activeIncident && state.activeIncident.id === cfg.id) state.activeIncident.wildlifeOutcome = tigerWon ? 'KILLED' : 'ESCAPED';
    var anyDeath = false;
    for (var tp = 0; tp < fighters.length; tp++) {
      var fv = fighters[tp];
      if (!tigerWon) {
        fv.health -= Math.round(cfg.failDamage * 0.65);
        fv.lastDamageCause = '호랑이 습격';
      }
      if (rng() < cfg.permanentInjuryChance && fv.sideEffects.indexOf('TIGER_SCAR') === -1) {
        fv.sideEffects = fv.sideEffects.concat(['TIGER_SCAR']);
        addLog(state, 'TIGER_HUNT', '🩹 ' + fv.name + '이(가) 호랑이 발톱 흉터를 입었습니다.', ZONES.FOREST);
      }
      if (rng() < cfg.deathChance * (tigerWon ? 0.45 : 0.9)) {
        fv.lastDamageCause = '호랑이 사냥 희생';
        killVillager(state, fv, fv.lastDamageCause, rng);
        anyDeath = true;
      } else if (fv.health < 90 && rng() < 0.35) {
        infectVillager(state, fv, '호랑이 발톱 상처', DISEASE_TYPES.WOUND_INFECTION);
      }
      if (tigerWon) {
        fv.faith = clamp(fv.faith + 5, 0, 100);
        fv.ideology = clamp((fv.ideology || 0) + 4, -100, 100);
      } else {
        applyStressDelta(fv, 9, 1.0);
        fv.ideology = clamp((fv.ideology || 0) - 5, -100, 100);
      }
    }
    if (tigerWon) {
      addResource(state, 'food', cfg.winFood);
      addResource(state, 'hide', cfg.winHide);
      state.prestige = (state.prestige || 0) + cfg.winPrestige;
      addLog(state, 'TIGER_HUNT', '🐅 합동 사냥 성공! 식량 +' + cfg.winFood + ', 가죽 +' + cfg.winHide + ', 명성 +' + cfg.winPrestige, ZONES.FOREST);
    } else {
      addLog(state, 'TIGER_HUNT', '🩸 호랑이 토벌 실패! 사냥대가 큰 피해를 입었습니다.', ZONES.FOREST);
    }
    if (anyDeath) {
      registerTaboo(state, TABOO_TYPES.TIGER_FEAR, '호랑이의 공포가 부족의 금기로 남았습니다.');
    }
  }

  function handlePreservationAndCascade(state, rng) {
    var pCfg = Spec.vNext4 && Spec.vNext4.preservation;
    var cCfg = Spec.vNext4 && Spec.vNext4.cascade;
    if (!pCfg || !cCfg) return;
    if (!state.hygiene) state.hygiene = { foodWaste: 0, pestLevel: 0, waterPurity: pCfg.initialWaterPurity };
    if (!Array.isArray(state.preservationTechs)) state.preservationTechs = [];
    if (typeof state.foodFreshness !== 'number') state.foodFreshness = pCfg.initialFoodFreshness;

    var colonyAlive = getAliveVillagers(state).filter(function (v) { return v.tribe !== TRIBE_TYPES.REBEL_TRIBE; });
    var weather = Spec.weather[state.activeWeather] || Spec.weather.CLEAR;
    var techMult = Math.pow(pCfg.decayMultPerTech, state.preservationTechs.length);
    var excessFood = Math.max(0, state.resources.food - 24);

    // 1) 음식 신선도 저하 (과잉 축적 + 날씨 가속 / 보존 기술로 크게 완화)
    var weatherDecay = (state.activeWeather === WEATHER_TYPES.DROUGHT || state.activeWeather === WEATHER_TYPES.RAIN) ? 1.25 : 1.0;
    var decay = (pCfg.dailyFoodDecayBase * 0.45 + Math.min(3.5, excessFood * 0.04)) * weatherDecay * techMult;
    state.foodFreshness = clamp(state.foodFreshness - decay, 0, 100);
    // 신선한 신규 채집이 있거나 식량이 적으면 자연스럽게 회전율이 높아져 회복
    if (state.resources.food <= 20) state.foodFreshness = clamp(state.foodFreshness + 3.5, 0, 100);

    // 2) 부패 & 쓰레기 → 해충/쥐 → 수원 오염 연쇄 반응
    var wasteGain = colonyAlive.length * cCfg.wastePerDayPerPop * (state.foodFreshness < 55 ? 1.45 : 0.85);
    var wasteClean = cCfg.wasteDecayPerDay + (state.tech.PALACE.stage >= 2 ? 1.4 : 0);
    state.hygiene.foodWaste = clamp(state.hygiene.foodWaste + wasteGain - wasteClean, 0, 100);

    if (state.hygiene.foodWaste >= cCfg.pestThreshold) {
      var pestGain = (state.hygiene.foodWaste - cCfg.pestThreshold) * cCfg.pestRisePerWaste * 0.25;
      state.hygiene.pestLevel = clamp(state.hygiene.pestLevel + pestGain, 0, 100);
    } else {
      state.hygiene.pestLevel = clamp(state.hygiene.pestLevel - cCfg.pestDecayPerDay, 0, 100);
    }

    if (state.hygiene.pestLevel >= 12) {
      state.hygiene.waterPurity = clamp(state.hygiene.waterPurity - (state.hygiene.pestLevel * cCfg.waterContamPerPest * 0.08), 0, 100);
    } else {
      state.hygiene.waterPurity = clamp(state.hygiene.waterPurity + cCfg.waterPurityRecoverPerDay, 0, 100);
    }

    // 3) 과학적 연구(베스트 루트)로 보존 기술 해금
    var targetTechCount = Math.min(pCfg.techs.length, Math.floor((state.discoveredRecipes || []).length / pCfg.researchCraftsToUnlock));
    if (state.preservationTechs.length < targetTechCount) {
      unlockNextPreservationTech(state, '공방 연구 성과');
    }

    // 4) 부패 식중독 판정 (무지의 대가 -> 비극적 학습)
    if (state.foodFreshness < pCfg.spoilageIllnessThreshold && state.resources.food > 0 && colonyAlive.length > 0) {
      var spoilLoss = Math.min(state.resources.food, Math.max(0.5, state.resources.food * 0.04));
      state.resources.food = Math.max(0, state.resources.food - spoilLoss);
      var tabooGuard = (state.taboos || []).indexOf(TABOO_TYPES.ROTTEN_AVERSION) !== -1 ? 0.45 : 1.0;
      if (rng() < 0.28 * tabooGuard * (state.preservationTechs.length === 0 ? 1.0 : 0.45)) {
        var victim = pickOne(rng, colonyAlive);
        if (victim) {
          victim.health -= 12;
          victim.lastDamageCause = '상한 음식 식중독';
          tryDiseaseExposure(state, victim, DISEASE_TYPES.WATERBORNE_PLAGUE, '부패한 식량', rng, 1.3);
          if (state.preservationTechs.length === 0 && rng() < pCfg.spoilageFatalityChance) {
            victim.health = -victim.stats.willpower - 1;
            state.spoilageDeaths = (state.spoilageDeaths || 0) + 1;
            registerTaboo(state, TABOO_TYPES.ROTTEN_AVERSION, '상한 음식을 피하는 금기가 생겼습니다.');
            unlockNextPreservationTech(state, '비극적 학습');
          } else {
            addLog(state, 'SPOILAGE', '🤢 ' + victim.name + '이(가) 상한 음식을 먹고 탈이 났습니다.', victim.zone);
          }
        }
      }
    }

    // 5) 수원 오염 시 수인성 역병 노출 증가
    if (state.hygiene.waterPurity < 55 && colonyAlive.length > 0 && rng() < 0.14) {
      var wVictim = pickOne(rng, colonyAlive.filter(function (v) { return !v.isSick; }));
      if (wVictim) {
        tryDiseaseExposure(state, wVictim, DISEASE_TYPES.WATERBORNE_PLAGUE, '오염된 식수', rng, 1.45);
      }
    }
  }

  function computeEcoDistanceTier(level) {
    var bands = (Spec.vNext4 && Spec.vNext4.ecosystem && Spec.vNext4.ecosystem.distanceBands) || { nearMin: 65, midMin: 30 };
    var val = typeof level === 'number' ? level : 100;
    if (val >= (bands.nearMin || 65)) return 'NEAR';
    if (val >= (bands.midMin || 30)) return 'MID';
    return 'FAR';
  }

  function computeEcoYieldMult(level) {
    var val = clamp(typeof level === 'number' ? level : 100, 0, 100);
    if (val >= 65) return 0.85 + 0.15 * ((val - 65) / 35);
    if (val >= 30) return 0.45 + 0.40 * ((val - 30) / 35);
    return 0.15 + 0.30 * (val / 30);
  }

  function computeEcoDistanceFatigueMult(level) {
    var tier = computeEcoDistanceTier(level);
    if (tier === 'FAR') return 1.32;
    if (tier === 'MID') return 1.15;
    return 1.0;
  }

  function handleEcosystemAndPrimaryIndustry(state, rng) {
    var eCfg = Spec.vNext4 && Spec.vNext4.ecosystem;
    if (!eCfg) return;
    if (!state.ecosystem) {
      state.ecosystem = Object.assign({ fishStock: 100, forestTier: 'NEAR', forageTier: 'NEAR', marineFishingActive: false, irrigationActive: false }, eCfg.initial);
    }
    if (!state.primaryIndustry) {
      state.primaryIndustry = { farmPlots: 0, cropProgress: 0, soilFertility: 90, totalHarvests: 0, lastHarvestDay: -99, lastHarvestAmount: 0 };
    }
    var eco = state.ecosystem;
    var pi = state.primaryIndustry;
    var prevForestTier = eco.forestTier || computeEcoDistanceTier(eco.forest);
    var prevForageTier = eco.forageTier || computeEcoDistanceTier(eco.forage);

    eco.forest = clamp(eco.forest + eCfg.regen.forest, 0, 100);
    eco.forage = clamp(eco.forage + eCfg.regen.forage, 0, 100);
    eco.fishStock = clamp((eco.fishStock === undefined ? 100 : eco.fishStock) + (eCfg.regen.fishStock || 2.0), 0, 100);
    var predPenalty = eco.predators < eCfg.overhuntHerbivoreBoomThreshold ? 1.8 : 1.0;
    eco.herbivores = clamp(eco.herbivores + eCfg.regen.herbivores * predPenalty, 0, 100);
    eco.predators = clamp(eco.predators + eCfg.regen.predators, 0, 100);

    var tierRank = { NEAR: 0, MID: 1, FAR: 2 };
    var nextForestTier = computeEcoDistanceTier(eco.forest);
    var nextForageTier = computeEcoDistanceTier(eco.forage);
    eco.forestTier = nextForestTier;
    eco.forageTier = nextForageTier;
    if (tierRank[nextForestTier] > tierRank[prevForestTier]) {
      addLog(state, 'ECOSYSTEM', '🌲 캠프 주변 나무가 바닥나 벌목꾼들이 더 먼 숲(' + (nextForestTier === 'FAR' ? '외곽 오지' : '깊은 숲') + ')으로 이동합니다. (효율·피로 악화)', ZONES.FOREST);
    }
    if (tierRank[nextForageTier] > tierRank[prevForageTier]) {
      addLog(state, 'ECOSYSTEM', '🫐 가까운 채집지가 고갈되어 더 먼 숲(' + (nextForageTier === 'FAR' ? '외곽 오지' : '깊은 숲') + ')으로 원정 채집을 나섭니다.', ZONES.FOREST);
    }

    // 맹수 감소 -> 초식동물 폭증 -> 농작물/식량 피해 연쇄
    if (eco.predators < eCfg.overhuntHerbivoreBoomThreshold && eco.herbivores >= 80 && rng() < 0.25) {
      var cropLoss = Math.min(state.resources.food, 3.5);
      state.resources.food = Math.max(0, state.resources.food - cropLoss);
      addLog(state, 'ECOSYSTEM', '🦌 초식동물 폭증으로 채집지 식량이 줄었습니다. (-' + cropLoss.toFixed(1) + ')', ZONES.FOREST);
    }

    // 육상 고갈 시 해안 어업 전환 (어장 자원량·일일 상한 반영, 태풍 시 조업 중단)
    var wasFishing = eco.marineFishingActive;
    eco.marineFishingActive = eco.forage < eCfg.marineFishingThreshold;
    if (eco.marineFishingActive && !wasFishing) {
      addLog(state, 'ECOSYSTEM', '🐟 육상 채집지가 고갈되어 해안 어업으로 전환했습니다.', ZONES.COAST);
    }
    if (eco.marineFishingActive && state.activeWeather !== WEATHER_TYPES.TYPHOON) {
      var fishYield = Math.min(eCfg.marineFishingMaxDaily || 5.5, (eCfg.marineFishingFoodYield || 4.2) * computeEcoYieldMult(eco.fishStock));
      addResource(state, 'food', fishYield);
      eco.fishStock = clamp(eco.fishStock - ((eCfg.depletionHarvestCost && eCfg.depletionHarvestCost.fish) || 2.5), 0, 100);
    }

    // 개간 농지(밭) 단계 해금 & 관개 농경 주기
    var fCfg = eCfg.farm || {};
    var prevPlots = pi.farmPlots || 0;
    var hasPlaza = state.unlockedZones && state.unlockedZones.indexOf(ZONES.PLAZA) !== -1;
    var maxPlots = fCfg.maxPlots || 3;
    var targetPlots = 0;
    if (state.tech && state.tech.PALACE && state.tech.PALACE.stage >= eCfg.irrigationPalaceStage) targetPlots = maxPlots;
    else if (hasPlaza && (state.civStage === CIVILIZATION_STAGES.FACTION_ERA || state.civStage === CIVILIZATION_STAGES.CLIMAX_ORDER || (state.tech && state.tech.PALACE && state.tech.PALACE.stage >= 1))) targetPlots = Math.min(2, maxPlots);
    else if (hasPlaza) targetPlots = 1;
    pi.farmPlots = Math.max(prevPlots, targetPlots);
    if (pi.farmPlots > prevPlots) {
      addLog(state, 'ECOSYSTEM', '🌱 광장 비옥지에 개간 농지(' + pi.farmPlots + '구획)를 조성했습니다!', ZONES.PLAZA);
    }

    var wasIrrig = eco.irrigationActive;
    eco.irrigationActive = state.tech.PALACE.stage >= eCfg.irrigationPalaceStage;
    if (eco.irrigationActive && !wasIrrig) {
      addLog(state, 'ECOSYSTEM', '🌾 왕국 관개·농경망이 가동되어 생태 한계를 극복하기 시작했습니다!', ZONES.HIGHLAND);
    }

    if (pi.farmPlots > 0) {
      if (state.activeWeather === WEATHER_TYPES.DROUGHT) {
        pi.soilFertility = clamp((pi.soilFertility === undefined ? 90 : pi.soilFertility) - 2, fCfg.minSoilFertility || 35, 100);
      } else {
        pi.soilFertility = clamp((pi.soilFertility === undefined ? 90 : pi.soilFertility) + (eco.irrigationActive ? (fCfg.soilRegenIrrigated || 6) : (fCfg.soilRegenNormal || 3)), fCfg.minSoilFertility || 35, 100);
      }

      if (state.activeWeather === WEATHER_TYPES.TYPHOON) {
        var beforeCrop = pi.cropProgress || 0;
        pi.cropProgress = Math.max(0, beforeCrop - (fCfg.typhoonCropLoss || 45));
        if (beforeCrop > 0) {
          addLog(state, 'ECOSYSTEM', '🌪️ 태풍에 개간 농지 작물이 휩쓸렸습니다!', ZONES.PLAZA);
        }
      } else {
        var workers = getAliveVillagers(state).filter(function (v) {
          return v.tribe !== TRIBE_TYPES.REBEL_TRIBE && (v.role === ROLE_TYPES.FORAGER || v.role === ROLE_TYPES.BUILDER);
        }).length;
        var workerFactor = clamp(0.65 + workers * 0.12, 0.65, 1.35);
        var weatherMult = state.activeWeather === WEATHER_TYPES.DROUGHT ? (fCfg.droughtGrowthMult || 0.35) : (state.activeWeather === WEATHER_TYPES.RAIN ? 1.15 : 1.0);
        var fertilityMult = clamp((pi.soilFertility || 80) / 100, 0.4, 1.0);
        pi.cropProgress = (pi.cropProgress || 0) + (fCfg.growthPerDayBase || 28) * workerFactor * weatherMult * fertilityMult;
        if (pi.cropProgress >= 100) {
          pi.cropProgress = Math.max(0, pi.cropProgress - 100);
          var perPlot = eco.irrigationActive ? (fCfg.irrigationHarvestPerPlot || 16) : (fCfg.harvestPerPlot || 12);
          var harvest = Math.min(fCfg.maxHarvestPerCycle || 44, Math.round(pi.farmPlots * perPlot * fertilityMult));
          addResource(state, 'food', harvest);
          pi.soilFertility = clamp(pi.soilFertility - (fCfg.soilDecayPerHarvest || 12), fCfg.minSoilFertility || 35, 100);
          pi.totalHarvests = (pi.totalHarvests || 0) + 1;
          pi.lastHarvestDay = state.day;
          pi.lastHarvestAmount = harvest;
          addLog(state, 'ECOSYSTEM', '🌾 농지(' + pi.farmPlots + '구획) 수확 완료! 식량 +' + harvest + ' (토양 비옥도 ' + Math.round(pi.soilFertility) + '%)', ZONES.PLAZA);
        }
      }
    }
  }

  function isRadicalizedRebel(state, v) {
    if (!v || !v.alive || v.lifeStage === LIFE_STAGES.CHILD) return false;
    if (v.faction !== FACTION_TYPES.RESISTANCE) return false;
    var cfg = (Spec.vNext4 && Spec.vNext4.rebelTribe) || {};
    var radStress = cfg.radicalStressThreshold || 88;
    var radFaith = cfg.radicalFaithThreshold || 12;
    var radDays = cfg.radicalDaysRequired || 3;
    if (v.exiled) return true;
    if (v.stress >= radStress || v.faith <= radFaith) return true;
    if ((v.resistanceDays || 0) >= radDays && (v.stress >= 72 || v.faith <= 25)) return true;
    if ((state.totalOverrides || 0) >= 3 && (v.stress >= 76 || v.faith <= 22)) return true;
    return false;
  }

  function hasLivingFamilyInColony(state, v) {
    if (!v) return [];
    var names = [];
    var aliveColony = getAliveVillagers(state).filter(function (x) { return x.id !== v.id && x.tribe !== TRIBE_TYPES.REBEL_TRIBE; });
    var spouses = getSpouseList(v);
    for (var i = 0; i < aliveColony.length; i++) {
      var o = aliveColony[i];
      var isFam = spouses.indexOf(o.id) !== -1
        || v.parentAId === o.id || v.parentBId === o.id
        || o.parentAId === v.id || o.parentBId === v.id
        || (Array.isArray(v.childIds) && v.childIds.indexOf(o.id) !== -1);
      if (isFam) names.push(o.name);
    }
    return names;
  }

  function assignRebelChildren(state, rng) {
    var cfg = Spec.vNext4 && Spec.vNext4.rebelTribe;
    if (!cfg || !cfg.childrenFollowRebelParents) return;
    var founded = state.rebelTribe && state.rebelTribe.founded;
    getAliveVillagers(state).forEach(function (child) {
      if (child.lifeStage !== LIFE_STAGES.CHILD) return;
      var parents = [getVillagerById(state, child.parentAId), getVillagerById(state, child.parentBId)];
      var rebelParent = parents.some(function (parent) {
        return parent && (parent.tribe === TRIBE_TYPES.REBEL_TRIBE || parent.faction === FACTION_TYPES.RESISTANCE);
      });
      if (!rebelParent) return;
      child.faction = FACTION_TYPES.RESISTANCE;
      child.rebellionStage = REBELLION_STAGES.NONE;
      if (founded && child.tribe !== TRIBE_TYPES.REBEL_TRIBE) {
        child.tribe = TRIBE_TYPES.REBEL_TRIBE;
        child.zone = ZONES.HIDEOUT;
        child.rebelJoinedDay = state.day;
        var pos = scatterInZone(rng, ZONES.HIDEOUT);
        child.x = pos.x;
        child.y = pos.y;
      }
    });
  }

  function absorbRadicalizedRebelsIntoTribe(state, rng) {
    var rt = state.rebelTribe;
    if (!rt || !rt.founded) return;
    var alive = getAliveVillagers(state);
    var joiners = alive.filter(function (v) {
      return v.tribe !== TRIBE_TYPES.REBEL_TRIBE && isRadicalizedRebel(state, v);
    });
    if (joiners.length === 0) return;
    if (state.unlockedZones.indexOf(ZONES.HIDEOUT) === -1) state.unlockedZones.push(ZONES.HIDEOUT);
    for (var i = 0; i < joiners.length; i++) {
      var jv = joiners[i];
      jv.tribe = TRIBE_TYPES.REBEL_TRIBE;
      jv.zone = ZONES.HIDEOUT;
      jv.rebelJoinedDay = state.day;
      jv.rebelDiscontent = 0;
      jv.activity = 'PATROL';
      var jp = scatterInZone(rng, ZONES.HIDEOUT);
      jv.x = jp.x;
      jv.y = jp.y;
      if (state.leaderId === jv.id) state.leaderId = null;
      if (Array.isArray(state.representativeIds)) {
        state.representativeIds = state.representativeIds.filter(function (rid) { return rid !== jv.id; });
      }
      addLog(state, 'REBEL_DEFECT', '🎭 ' + josa(jv.name, '이/가') + ' 우리 부족을 떠나 동굴의 독립 레지스탕스 부족에 합류했습니다.', ZONES.HIDEOUT);
      recordThought(state, jv, 'THOUGHT', '더는 못 참겠다. 동굴 부족에 합류한다.', 'ANGRY');
    }
  }

  function applyDefectorReturnDecision(state, accept, rng) {
    var req = state.pendingDefectorReturn;
    state.pendingDefectorReturn = null;
    if (!req) return false;
    var v = getVillagerById(state, req.villagerId);
    if (!v || !v.alive) return false;
    var rt = state.rebelTribe;
    if (accept) {
      v.tribe = TRIBE_TYPES.COLONY;
      v.faction = (v.ideology || 0) < -20 ? FACTION_TYPES.ESCAPIST : ((v.ideology || 0) > 20 ? FACTION_TYPES.SETTLER : FACTION_TYPES.NEUTRAL);
      v.rebellionStage = REBELLION_STAGES.NONE;
      v.resistanceDays = 0;
      v.rebelJoinedDay = null;
      v.rebelDiscontent = 0;
      v.rebellionReason = null;
      v.exiled = false;
      v.stress = clamp((v.stress || 0) - 35, 0, 100);
      v.faith = clamp(Math.max(v.faith || 0, 55), 0, 100);
      v.zone = state.mainCampZone;
      var pos = scatterInZone(rng, state.mainCampZone);
      v.x = pos.x;
      v.y = pos.y;
      v.activity = 'REST';
      var famMembers = getAliveVillagers(state).filter(function (o) {
        return o.id !== v.id && o.tribe !== TRIBE_TYPES.REBEL_TRIBE && (
          getSpouseList(v).indexOf(o.id) !== -1
          || v.parentAId === o.id || v.parentBId === o.id
          || o.parentAId === v.id || o.parentBId === v.id
        );
      });
      for (var fi = 0; fi < famMembers.length; fi++) {
        var fm = famMembers[fi];
        fm.stress = clamp((fm.stress || 0) - 10, 0, 100);
        if (!fm.relationships) fm.relationships = {};
        if (!v.relationships) v.relationships = {};
        fm.relationships[v.id] = clamp((fm.relationships[v.id] || 0) + 15, -100, 100);
        v.relationships[fm.id] = clamp((v.relationships[fm.id] || 0) + 15, -100, 100);
      }
      if (rt) {
        var remain = getAliveVillagers(state).filter(function (x) { return x.tribe === TRIBE_TYPES.REBEL_TRIBE; });
        if (remain.length === 0) {
          rt.founded = false;
          rt.diplomacy = DIPLOMACY_STATES.HOSTILE;
        }
      }
      addLog(state, 'DEFECTOR_RETURN', '🕊 ' + josa(v.name, '이/가') + ' 귀순을 허락받아 우리 부족으로 복귀했습니다!', state.mainCampZone);
      recordThought(state, v, 'THOUGHT', '다시 돌아올 수 있어 다행이다. 이번엔 함께 버티자.', 'HAPPY');
      return true;
    } else {
      v.tribe = TRIBE_TYPES.REBEL_TRIBE;
      v.zone = ZONES.HIDEOUT;
      v.stress = clamp((v.stress || 0) + 15, 0, 100);
      v.faith = clamp((v.faith || 0) - 15, 0, 100);
      v.rebelDiscontent = 0;
      v.defectorCooldownUntil = state.day + 12;
      addLog(state, 'DEFECTOR_REJECT', '🚫 ' + v.name + '의 귀순 요청이 거부되어 동굴 부족으로 되돌아갔습니다.', ZONES.HIDEOUT);
      recordThought(state, v, 'THOUGHT', '결국 받아주지 않는군… 돌아갈 곳이 없다.', 'ANGRY');
      return false;
    }
  }

  function handleDefectorReturnRequest(state, rng) {
    if (state.phase !== GAME_PHASES.PLAYING || state.civilWar.active || state.activeVote || state.pendingDefectorReturn) return;
    var rt = state.rebelTribe;
    var cfg = (Spec.vNext4 && Spec.vNext4.rebelTribe) || {};
    if (!rt || !rt.founded) return;
    if (state.day - (state.lastDefectorRequestDay || -99) < (cfg.defectorCooldownDays || 8)) return;
    var minDays = cfg.defectorMinDaysInTribe || 5;
    var minDis = cfg.defectorDiscontentThreshold || 45;
    var candidates = getAliveVillagers(state).filter(function (v) {
      return v.tribe === TRIBE_TYPES.REBEL_TRIBE
        && v.lifeStage !== LIFE_STAGES.CHILD
        && state.day - (v.rebelJoinedDay || rt.dayFounded || 0) >= minDays
        && (v.rebelDiscontent || 0) >= minDis
        && state.day >= (v.defectorCooldownUntil || 0);
    });
    if (candidates.length === 0) return;
    if (rng() >= (cfg.defectorDailyChance || 0.28)) return;
    candidates.sort(function (a, b) { return (b.rebelDiscontent || 0) - (a.rebelDiscontent || 0); });
    var m = candidates[0];
    var familyNames = hasLivingFamilyInColony(state, m);
    var reason = (rt.resources.food < 10 || rt.resources.water < 10)
      ? '동굴 부족의 자원 고갈'
      : (rt.regime === REGIME_TYPES.AUTOCRACY
        ? '동굴 부족 독재 반발'
        : (familyNames.length > 0 ? '가족이 있는 부족으로 복귀 희망' : '동굴 부족 내부 갈등'));
    state.lastDefectorRequestDay = state.day;
    state.pendingDefectorReturn = {
      villagerId: m.id,
      name: m.name,
      reason: reason,
      dayRequested: state.day,
      familyNames: familyNames
    };
    recordThought(state, m, 'THOUGHT', '여기도 답이 없다… 원래 부족으로 돌아가고 싶다.', 'NEUTRAL');
    if (state.regime === REGIME_TYPES.AUTOCRACY) {
      state.phase = GAME_PHASES.PAUSED_DEFECTOR;
      addLog(state, 'DEFECTOR_REQUEST', '🕊 ' + josa(m.name, '이/가') + ' 동굴 부족을 떠나 귀순을 요청했습니다. (족장의 결정 대기)', state.mainCampZone);
    } else if (AGENDA_MAP.agenda_defector_return) {
      openVoteForAgenda(state, AGENDA_MAP.agenda_defector_return, false);
      state.activeVote.title = '귀순 요청: ' + m.name + ' 수용 여부';
      state.activeVote.description = m.name + ' · 사유: ' + reason + (familyNames.length > 0 ? (' · 부족 내 가족: ' + familyNames.join(', ')) : '');
      state.activeVote.targetVillagerId = m.id;
      addLog(state, 'DEFECTOR_REQUEST', '🕊 ' + josa(m.name, '이/가') + ' 동굴 부족을 떠나 귀순을 요청했습니다. (투표 상정)', state.mainCampZone);
    }
  }

  function handleRebelTribe(state, rng) {
    var cfg = Spec.vNext4 && Spec.vNext4.rebelTribe;
    if (!cfg) return;
    if (!state.rebelTribe) {
      state.rebelTribe = {
        founded: false, dayFounded: 0, regime: REGIME_TYPES.AUTOCRACY, diplomacy: DIPLOMACY_STATES.HOSTILE,
        resources: { food: 18, water: cfg.initialWater || 24, wood: 10, weapons: 0 }, techBranch: TECH_BRANCHES.PALACE, techProgress: 0,
        secretPlotCount: 0, lastIntelDay: 0, lastTradeDay: -99
      };
    }
    var alive = getAliveVillagers(state);
    var radAdults = alive.filter(function (v) { return v.tribe !== TRIBE_TYPES.REBEL_TRIBE && isRadicalizedRebel(state, v); });
    var rt = state.rebelTribe;

    if (!rt.founded && radAdults.length >= cfg.secessionThreshold) {
      rt.founded = true;
      rt.dayFounded = state.day;
      rt.regime = pickOne(rng, [REGIME_TYPES.AUTOCRACY, REGIME_TYPES.DEMOCRACY, REGIME_TYPES.REPUBLIC]);
      rt.techBranch = rng() < 0.5 ? TECH_BRANCHES.RAFT : TECH_BRANCHES.PALACE;
      // 폭군 강제 번복 3회 미만이면 바로 전면전을 걸지 않고 동굴 거점 구축 유예(TRUCE)
      rt.diplomacy = state.totalOverrides >= 3 ? DIPLOMACY_STATES.HOSTILE : DIPLOMACY_STATES.TRUCE;
      if (!rt.resources || typeof rt.resources !== 'object') rt.resources = { food: 18, water: cfg.initialWater || 24, wood: 10, weapons: 0 };
      if (rt.resources.water === undefined) rt.resources.water = cfg.initialWater || 24;
      if (state.unlockedZones.indexOf(ZONES.HIDEOUT) === -1) state.unlockedZones.push(ZONES.HIDEOUT);
      for (var i = 0; i < radAdults.length; i++) {
        radAdults[i].tribe = TRIBE_TYPES.REBEL_TRIBE;
        radAdults[i].zone = ZONES.HIDEOUT;
        radAdults[i].rebelJoinedDay = state.day;
        radAdults[i].rebelDiscontent = 0;
        if (state.leaderId === radAdults[i].id) state.leaderId = null;
        if (Array.isArray(state.representativeIds)) {
          state.representativeIds = state.representativeIds.filter(function (rid) { return rid !== radAdults[i].id; });
        }
        var pos = scatterInZone(rng, ZONES.HIDEOUT);
        radAdults[i].x = pos.x;
        radAdults[i].y = pos.y;
      }
      addLog(state, 'REBEL_SECESSION', '🎭 레지스탕스 ' + radAdults.length + '명이 가면과 창을 들고 우측 동굴에 독립 부족을 선언했습니다! (' + Spec.regimes[rt.regime].label + (rt.diplomacy === DIPLOMACY_STATES.TRUCE ? ' · 거점 구축 중' : '') + ')', ZONES.HIDEOUT);
      for (var rtIdx = 0; rtIdx < radAdults.length; rtIdx++) {
        recordThought(state, radAdults[rtIdx], 'THOUGHT', '이제 저들과는 다른 길이다. 동굴로 간다.', 'ANGRY');
      }
    }

    assignRebelChildren(state, rng);
    if (!rt.founded) return;

    // 이미 창설된 독립 부족이 있으면 이후 과격화된 성인 반란군도 즉시 합류
    absorbRadicalizedRebelsIntoTribe(state, rng);

    // 유예 기간 종료 후 적대 전환 가능
    var graceDays = cfg.secessionGraceDays || 8;
    if (rt.diplomacy === DIPLOMACY_STATES.TRUCE && !state.civilWar.active && state.day - (rt.dayFounded || 0) >= graceDays && rt.resources.weapons >= 3) {
      rt.diplomacy = DIPLOMACY_STATES.HOSTILE;
      addLog(state, 'REBEL_INTEL', '👁 [신의 첩보] 독립 부족이 거점 정비를 마치고 적대 태세로 돌아섰습니다!', ZONES.HIDEOUT);
    }

    var tribeMembers = alive.filter(function (v) { return v.tribe === TRIBE_TYPES.REBEL_TRIBE; });
    if (tribeMembers.length === 0) {
      rt.founded = false;
      rt.diplomacy = DIPLOMACY_STATES.HOSTILE;
      return;
    }

    if (rt.resources.water === undefined) rt.resources.water = cfg.initialWater || 24;

    // 독립 부족원 개인별 자율 노동(채집·식수·벌목·무기 제작·건축·휴식) + 불만 누적
    for (var tm = 0; tm < tribeMembers.length; tm++) {
      var m = tribeMembers[tm];
      if (m.lifeStage === LIFE_STAGES.CHILD) {
        m.activity = 'REST';
        continue;
      }
      if (!state.civilWar.active) {
        if (m.zone !== ZONES.HIDEOUT) {
          m.zone = ZONES.HIDEOUT;
          var tp = scatterInZone(rng, ZONES.HIDEOUT);
          m.x = tp.x;
          m.y = tp.y;
        }
        if (m.fatigue >= 72 || m.health <= 40) {
          m.activity = 'REST';
          m.fatigue = clamp(m.fatigue - 28, 0, 100);
          m.health = clamp(m.health + 8, -m.stats.willpower, 100);
        } else {
          if (rt.resources.water < tribeMembers.length * 4.5 || (tm % 5 === 0 && rt.resources.water < 40)) {
            m.activity = 'FETCH_WATER';
            rt.resources.water += (cfg.waterGatherPerMember || 3.0) * (0.9 + m.stats.dexterity * 0.03);
          } else if (rt.resources.food < tribeMembers.length * 4.5 || (tm % 5 === 1 && rt.resources.food < 40)) {
            m.activity = 'FORAGE_FOOD';
            rt.resources.food += (cfg.foodGatherPerMember || 2.8) * (0.9 + m.stats.dexterity * 0.03);
            if (state.ecosystem) state.ecosystem.forage = clamp(state.ecosystem.forage - 0.35, 0, 100);
          } else if (rt.resources.wood < 22 || (tm % 5 === 2 && rt.resources.wood < 45)) {
            m.activity = 'CHOP_WOOD';
            rt.resources.wood += (cfg.woodGatherPerMember || 1.8) * (0.9 + m.stats.strength * 0.03);
            if (state.ecosystem) state.ecosystem.forest = clamp(state.ecosystem.forest - 0.35, 0, 100);
          } else if (rt.resources.weapons < Math.max(4, tribeMembers.length * 1.5) || tm % 5 === 3) {
            m.activity = 'CRAFT_ITEM';
            rt.resources.weapons += (cfg.armsBuildPerMember || 0.45) * 1.1;
            if (rt.resources.wood >= 0.5) rt.resources.wood -= 0.5;
          } else {
            m.activity = 'BUILD_TECH';
            rt.techProgress = clamp(rt.techProgress + (cfg.techWorkPerMember || 1.4), 0, 400);
          }
          m.fatigue = clamp(m.fatigue + 10, 0, 100);
        }
      }

      // 독립 부족 내부 불만 누적(독재·자원고갈·가족 그리움·성향)
      var famInColony = hasLivingFamilyInColony(state, m);
      var disDelta = 0;
      if (rt.regime === REGIME_TYPES.AUTOCRACY) disDelta += 4;
      if (rt.resources.food < 10 || rt.resources.water < 10) disDelta += 5;
      if ((m.stress || 0) >= 60) disDelta += 3;
      if (famInColony.length > 0) disDelta += 2.5;
      if (m.disposition === DISPOSITION_TYPES.REBELLIOUS) disDelta += 1.5;
      if (rt.resources.food >= 25 && rt.resources.water >= 25 && (m.stress || 0) < 45) disDelta -= 2;
      m.rebelDiscontent = clamp((m.rebelDiscontent || 0) + disDelta, 0, 100);
    }

    // 신은 알고, 주민은 모른다: 비밀 회의·무기 비축 첩보 로그
    if (state.day - rt.lastIntelDay >= 4 && rng() < cfg.secretPlotChance) {
      rt.lastIntelDay = state.day;
      rt.secretPlotCount += 1;
      var plotMsg = rng() < 0.5
        ? '비밀 회의 포착 — 가면 부족(' + tribeMembers.length + '명)이 무기(' + Math.floor(rt.resources.weapons) + ')를 비축 중입니다.'
        : '정찰 포착 — 독립 부족이 ' + (rt.techBranch === TECH_BRANCHES.RAFT ? '탈출 뗏목' : '자체 왕국') + '을 준비 중입니다.';
      addLog(state, 'REBEL_INTEL', '👁 [신의 첩보] ' + plotMsg, ZONES.HIDEOUT);
    }
  }

  function updateDiseaseOutbreaks(state) {
    if (!state.activeOutbreaks) state.activeOutbreaks = {};
    if (!Array.isArray(state.diseaseChronicle)) state.diseaseChronicle = [];
    Object.keys(state.activeOutbreaks).forEach(function (diseaseId) {
      var outbreak = state.activeOutbreaks[diseaseId];
      if (!outbreak || outbreak.finalized) return;
      var active = getAliveVillagers(state).some(function (v) { return v.isSick && v.infectionType === diseaseId; });
      if (active) { outbreak.zeroSince = null; return; }
      if (outbreak.zeroSince === null || outbreak.zeroSince === undefined) outbreak.zeroSince = state.day;
      if (state.day - outbreak.zeroSince < Spec.vNext.diseaseSystem.outbreakGraceDays) return;
      outbreak.endDay = state.day;
      outbreak.durationDays = Math.max(1, outbreak.endDay - outbreak.startDay + 1);
      outbreak.finalized = true;
      state.diseaseChronicle.push(JSON.parse(JSON.stringify(outbreak)));
      if (outbreak.deceasedIds.length > 0) registerTaboo(state, TABOO_TYPES.PLAGUE_PURITY, '전염병의 공포가 위생 금기로 남았습니다.');
      addLog(state, 'DISEASE_END', '☀ ' + outbreak.diseaseName + ' 유행이 ' + outbreak.durationDays + '일 만에 끝났습니다.', state.mainCampZone);
    });
  }

  function handleDiseaseAndEpidemic(state, rng) {
    var alive = getAliveVillagers(state);
    var cfg = Spec.vNext.diseaseSystem;
    // 오염된 물과 집단 광기는 위험 요인을 통해서만 간헐적으로 전염병을 일으킵니다.
    if (state.resources.water < cfg.environment.poorHygieneWaterThreshold && rng() < cfg.environment.waterborneDailyChance) {
      var waterTarget = pickOne(rng, alive.filter(function (v) { return !v.isSick; }));
      if (waterTarget) tryDiseaseExposure(state, waterTarget, DISEASE_TYPES.WATERBORNE_PLAGUE, '오염된 수원', rng, 1.6);
    }
    if ((state.collectiveMadness || 0) >= cfg.environment.madnessThreshold && rng() < cfg.environment.madnessDailyChance) {
      var mindTarget = pickOne(rng, alive.filter(function (v) { return !v.isSick; }));
      if (mindTarget) tryDiseaseExposure(state, mindTarget, DISEASE_TYPES.MADNESS_FEVER, '섬의 집단 광기', rng, 1.8);
    }

    var sickList = alive.filter(function (v) { return v.isSick; });
    var newInfections = 0;
    for (var si = 0; si < sickList.length; si++) {
      var sv = sickList[si];
      if (!sv.alive || !sv.isSick) continue;
      var diseaseId = DISEASE_TYPES[sv.infectionType] ? sv.infectionType : DISEASE_TYPES.ENDEMIC_FEVER;
      var disease = cfg.diseases[diseaseId];
      sv.sickDays = (sv.sickDays || 0) + 1;
      var damage = disease.dailyDamage;
      if (state.epidemicPolicy === 'CARE' && state.resources.herb >= 1) {
        state.resources.herb = Math.max(0, state.resources.herb - 1);
        damage *= 0.45;
      }
      if (sv.age >= Spec.lifecycle.adultElderAge || sv.age <= 1) damage *= 1.35;
      sv.health -= damage;
      sv.lastDamageCause = disease.label;
      sv.fatigue = clamp(sv.fatigue + 6, 0, 100);
      applyStressDelta(sv, 4, 1.0);
      if (diseaseId === DISEASE_TYPES.MADNESS_FEVER) {
        sv.ideology = clamp((sv.ideology || 0) + (sv.ideology < 0 ? -4 : 4), -100, 100);
        sv.stress = clamp(sv.stress + 3, 0, 100);
      }
      var ageRisk = (sv.age >= Spec.lifecycle.adultElderAge || sv.age <= 1) ? 1.8 : 1;
      if (rng() < disease.fatalityChance * ageRisk * 0.22) sv.health = -sv.stats.willpower - 1;
      var recoveryBonus = Math.max(0, sv.health - 40) / 250 + (sv.innateImmunity || 0) * 0.25;
      if (sv.sickDays >= disease.recoveryDays && rng() < 0.45 + recoveryBonus) {
        recoverFromDisease(state, sv, diseaseId, disease);
        continue;
      }
      if (diseaseId === DISEASE_TYPES.ENDEMIC_FEVER || diseaseId === DISEASE_TYPES.WATERBORNE_PLAGUE) {
        for (var oj = 0; oj < alive.length && newInfections < 2; oj++) {
          var other = alive[oj];
          if (!other.alive || other.isSick || other.id === sv.id || other.isQuarantined) continue;
          var contact = other.zone === sv.zone ? 1 : 0.35;
          if (tryDiseaseExposure(state, other, diseaseId, sv.name + '와 접촉', rng, contact)) newInfections += 1;
        }
      }
    }
    if (getAliveVillagers(state).filter(function (v) { return v.isSick; }).length === 0) state.epidemicPolicy = 'NONE';
  }

  function spawnCastaway(state, rng) {
    var alive = getAliveVillagers(state);
    if (alive.length >= INVARIANTS.MAX_POPULATION) return null;
    var csCfg = (Spec.vNext4 && Spec.vNext4.castawaySystem) || {
      abnormalChance: 0.5,
      abnormalTraitIds: ['AGITATOR', 'CULT_PROPHET', 'ONE_ARMED', 'DOOMSDAY_HERALD']
    };
    var rMin = Spec.lifecycle.reproductionMinAge || 15;
    var rMax = Spec.lifecycle.reproductionMaxAge || 52;
    var fMales = 0, fFemales = 0;
    for (var ci = 0; ci < alive.length; ci++) {
      var cv = alive[ci];
      if (!cv.isFeral && cv.age >= rMin && cv.age <= rMax) {
        if (cv.sex === 'F') fFemales += 1;
        else fMales += 1;
      }
    }
    var fTotal = Math.max(1, fMales + fFemales);
    var scarceSex = null;
    if (fMales === 0 || (fMales / fTotal) < 0.25) scarceSex = 'M';
    else if (fFemales === 0 || (fFemales / fTotal) < 0.25) scarceSex = 'F';

    var castOpts = { zone: state.mainCampZone, role: ROLE_TYPES.UNASSIGNED };
    if (scarceSex && rng() < 0.75) {
      castOpts.sex = scarceSex;
      castOpts.age = 20 + Math.floor(rng() * 11);
    }

    var isAbnormal = rng() < csCfg.abnormalChance;
    var abnormalId = isAbnormal ? pickOne(rng, csCfg.abnormalTraitIds) : null;
    if (abnormalId) {
      var baseT = rollNonConflictingTraits(rng, 1).filter(function (tid) { return tid !== abnormalId; });
      castOpts.traits = [abnormalId].concat(baseT);
      if (abnormalId === 'AGITATOR') castOpts.disposition = DISPOSITION_TYPES.REBELLIOUS;
      if (abnormalId === 'CULT_PROPHET') castOpts.ideology = rng() < 0.5 ? -40 : 40;
    }

    castOpts.isCastaway = true;
    castOpts.regimeAffinity = REGIME_TYPES.DEMOCRACY;
    var newcomer = createVillager(state, castOpts, rng);
    if (abnormalId === 'AGITATOR') {
      newcomer.faith = 34; newcomer.stress = 42; newcomer.hunger = 25; newcomer.thirst = 25;
    } else if (abnormalId === 'CULT_PROPHET') {
      newcomer.faith = 18; newcomer.stress = 28; newcomer.hunger = 20; newcomer.thirst = 20;
      state.collectiveMadness = clamp((state.collectiveMadness || 0) + 4, 0, 100);
    } else if (abnormalId === 'ONE_ARMED') {
      newcomer.faith = 52; newcomer.stress = 26; newcomer.hunger = 28; newcomer.thirst = 24;
    } else if (abnormalId === 'DOOMSDAY_HERALD') {
      newcomer.humanity = 30; newcomer.faith = 25; newcomer.stress = 38; newcomer.hunger = 24; newcomer.thirst = 24;
    } else {
      newcomer.faith = clamp(newcomer.faith + 18, 58, 86);
      newcomer.stress = 12; newcomer.hunger = 15; newcomer.thirst = 15;
    }

    state.villagers.push(newcomer);
    initRelationshipsFor(state, newcomer, rng);

    var csRepCfg = (Spec.vNext4 && Spec.vNext4.castawaySystem) || {};
    var repDelta = abnormalId ? (csRepCfg.abnormalArrivalRepDelta || -8) : (csRepCfg.normalArrivalRepDelta || 5);
    state.castawayReputation = clamp((state.castawayReputation === undefined ? 65 : state.castawayReputation) + repDelta, 0, 100);

    var autocracyHostile = state.regime === REGIME_TYPES.AUTOCRACY;
    if (autocracyHostile) {
      newcomer.faith = clamp(newcomer.faith - 12, 0, 100);
      newcomer.stress = clamp(newcomer.stress + 10, 0, 100);
      newcomer.lastGrievance = '독재 체제 반감(표류자)';
    }

    var relShift = 15;
    if (abnormalId === 'AGITATOR') relShift = -8;
    else if (abnormalId === 'CULT_PROPHET') relShift = -10;
    else if (abnormalId === 'ONE_ARMED') relShift = 4;
    else if (abnormalId === 'DOOMSDAY_HERALD') relShift = -12;

    for (var ri2 = 0; ri2 < alive.length; ri2++) {
      var ov = alive[ri2];
      var boost = relShift;
      if (!isAbnormal && scarceSex && newcomer.sex === scarceSex && ov.sex !== newcomer.sex && !ov.isFeral && ov.age >= rMin && ov.age <= rMax) {
        boost += 22;
      }
      if (autocracyHostile && ov.id === state.leaderId) {
        boost += (csRepCfg.autocracyLeaderRelPenalty || -18);
      }
      var wScore = clamp((newcomer.relationships[ov.id] || 0) + boost, -100, 100);
      newcomer.relationships[ov.id] = wScore;
      ov.relationships[newcomer.id] = wScore;
    }
    if (!abnormalId && autocracyHostile) {
      newcomer.speechBubble = { text: '독재자 밑에서 또 억눌려 살 순 없어...', mood: 'ANGRY', targetId: state.leaderId || null, day: state.day, priority: 'HIGH' };
      recordThought(state, newcomer, 'SPEECH', newcomer.speechBubble.text, 'ANGRY');
    }

    if (abnormalId) {
      var abDef = TRAIT_MAP[abnormalId];
      var abLabel = abDef ? abDef.label : abnormalId;
      newcomer.speechBubble = { text: abnormalId === 'ONE_ARMED' ? '한쪽 팔을 잃었지만 살았다...' : (abnormalId === 'CULT_PROPHET' ? '심연의 눈이 너희를 지켜본다.' : (abnormalId === 'AGITATOR' ? '여기 질서도 썩었겠군.' : '끝이 다가오고 있다...')), mood: 'ANGRY', targetId: null, day: state.day, priority: 'HIGH' };
      recordThought(state, newcomer, 'SPEECH', newcomer.speechBubble.text, 'ANGRY');
      recordRelationEvent(state, newcomer, alive[0] || newcomer, 'CASTAWAY', '비정상 표류자(' + abLabel + ') 합류', relShift);
      addLog(state, 'CASTAWAY', '⚠ [수상한 표류자 합류] ' + newcomer.name + '(' + (newcomer.sex === 'F' ? '여' : '남') + ', ' + newcomer.age + '세) — [' + abLabel + ']', state.mainCampZone);
    } else {
      recordRelationEvent(state, newcomer, alive[0] || newcomer, 'CASTAWAY', scarceSex ? '희소 이성 표류자 환대' : '구조 합류 환대', 30);
      addLog(state, 'CASTAWAY', '🛟 [표류자 합류] ' + newcomer.name + '(' + (newcomer.sex === 'F' ? '여' : '남') + ', ' + newcomer.age + '세)이(가) 구조되어 거점에 합류했습니다.', state.mainCampZone);
    }
    return newcomer;
  }

  function handleAbnormalCastaways(state, rng) {
    var csCfg = (Spec.vNext4 && Spec.vNext4.castawaySystem) || { agitatorDailyChance: 0.45, cultDailyChance: 0.45, doomsdayDailyChance: 0.4 };
    var alive = getAliveVillagers(state).filter(function (v) { return v.tribe !== TRIBE_TYPES.REBEL_TRIBE && !v.isQuarantined; });
    for (var i = 0; i < alive.length; i++) {
      var src = alive[i];
      if (!src.alive || src.lifeStage === LIFE_STAGES.CHILD) continue;
      var peers = alive.filter(function (t) { return t.id !== src.id && t.zone === src.zone && t.lifeStage !== LIFE_STAGES.CHILD && !t.isFeral; });
      if (peers.length === 0) continue;

      if (state.regime === REGIME_TYPES.AUTOCRACY && src.isCastaway && src.id !== state.leaderId && !src.exiled && src.stress >= 42 && rng() < 0.38) {
        var leaderPeer = peers.find(function (t) { return t.id === state.leaderId; });
        var loyPeer = peers.find(function (t) { return t.faction === FACTION_TYPES.LOYALIST; });
        var clashTarget = leaderPeer || loyPeer || pickOne(rng, peers);
        var cr1 = clamp((src.relationships[clashTarget.id] || 0) - 12, -100, 100);
        src.relationships[clashTarget.id] = cr1;
        clashTarget.relationships[src.id] = cr1;
        applyStressDelta(clashTarget, 6, 1.0);
        src.castawayClashCount = (src.castawayClashCount || 0) + 1;
        state.castawayReputation = clamp((state.castawayReputation === undefined ? 65 : state.castawayReputation) - 6, 0, 100);
        src.speechBubble = { text: '독재자에게 복종하느니 차라리 바다로 돌아가겠다!', mood: 'ANGRY', targetId: clashTarget.id, day: state.day, priority: 'HIGH' };
        recordThought(state, src, 'SPEECH', src.speechBubble.text, 'ANGRY');
        addLog(state, 'CLASH', '💥 표류자 ' + src.name + '이(가) 독재 체제에 반발해 ' + clashTarget.name + '와 충돌했습니다!', src.zone);
      } else if (hasTrait(src, 'AGITATOR') && rng() < csCfg.agitatorDailyChance) {
        var targetA = pickOne(rng, peers);
        applyStressDelta(targetA, 5, 1.0);
        targetA.faith = clamp(targetA.faith - 3, 0, 100);
        targetA.lastGrievance = '선동가 영향(' + src.name + ')';
        src.speechBubble = { text: '이 섬의 질서는 썩었어!', mood: 'ANGRY', targetId: targetA.id, day: state.day, priority: 'HIGH' };
        recordThought(state, src, 'SPEECH', src.speechBubble.text, 'ANGRY');
        state.castawayReputation = clamp((state.castawayReputation === undefined ? 65 : state.castawayReputation) + ((Spec.vNext4 && Spec.vNext4.castawaySystem.abnormalIncidentRepDelta) || -6), 0, 100);
        addLog(state, 'AGITATION', '🔥 선동가 ' + src.name + '이(가) ' + targetA.name + '의 불만을 부추겼습니다.', src.zone);
      } else if (hasTrait(src, 'CULT_PROPHET') && rng() < csCfg.cultDailyChance) {
        var targetC = pickOne(rng, peers);
        targetC.faith = clamp(targetC.faith - 5, 0, 100);
        applyStressDelta(targetC, 3, 1.0);
        targetC.lastGrievance = '사이비 교리(' + src.name + ')';
        state.collectiveMadness = clamp((state.collectiveMadness || 0) + 0.9, 0, 100);
        src.speechBubble = { text: '거짓 신을 버리고 심연의 눈을 섬겨라!', mood: 'DEVOUT', targetId: targetC.id, day: state.day, priority: 'HIGH' };
        recordThought(state, src, 'SPEECH', src.speechBubble.text, 'DEVOUT');
        state.castawayReputation = clamp((state.castawayReputation === undefined ? 65 : state.castawayReputation) + ((Spec.vNext4 && Spec.vNext4.castawaySystem.abnormalIncidentRepDelta) || -6), 0, 100);
        addLog(state, 'CULT', '👁 사이비 교주 ' + src.name + '이(가) ' + targetC.name + '에게 기괴한 교리를 전파했습니다.', src.zone);
      } else if (hasTrait(src, 'DOOMSDAY_HERALD') && rng() < csCfg.doomsdayDailyChance) {
        var targetD = pickOne(rng, peers);
        applyHumanityDelta(targetD, -2.5, state);
        applyStressDelta(targetD, 4, 1.0);
        targetD.ideology = clamp((targetD.ideology || 0) + ((targetD.ideology || 0) < 0 ? -5 : 5), -100, 100);
        src.speechBubble = { text: '곧 모두가 잿더미가 될 것이다...', mood: 'FERAL', targetId: targetD.id, day: state.day, priority: 'HIGH' };
        recordThought(state, src, 'SPEECH', src.speechBubble.text, 'FERAL');
        state.castawayReputation = clamp((state.castawayReputation === undefined ? 65 : state.castawayReputation) + ((Spec.vNext4 && Spec.vNext4.castawaySystem.abnormalIncidentRepDelta) || -6), 0, 100);
        addLog(state, 'OMEN', '☠ 종말 예언자 ' + src.name + '의 말에 ' + targetD.name + '이(가) 공포에 떨었습니다.', src.zone);
      }
    }
  }

  function isBeastRaidId(id) {
    return id === 'inc_wild_boar_raid' || id === 'inc_beast_pack_prowl' || id === 'inc_ferocious_beast';
  }

  function resolveOngoingBeastProwl(state, rng) {
    var inc = state.activeIncident;
    var alive = getAliveVillagers(state);
    if (alive.length === 0) return;

    var colonyAdults = alive.filter(function (v) {
      return v.lifeStage !== LIFE_STAGES.CHILD
        && !v.isFeral
        && !v.isQuarantined
        && v.tribe !== TRIBE_TYPES.REBEL_TRIBE
        && v.faction !== FACTION_TYPES.RESISTANCE;
    });
    var sheriffs = colonyAdults.filter(function (v) { return v.role === ROLE_TYPES.PEACEKEEPER; });
    var toughFighters = colonyAdults.filter(function (v) {
      return hasTrait(v, 'BRAWLER') || hasTrait(v, 'HERCULEAN') || v.stats.strength >= 13 || v.disposition === DISPOSITION_TYPES.REBELLIOUS;
    });
    toughFighters.sort(function (a, b) { return computeCombatPower(b) - computeCombatPower(a); });

    var check = Math.round((inc.combatCheck || 42) * 0.85);
    var defenders = sheriffs.length > 0 ? sheriffs : (toughFighters.length > 0 ? [toughFighters[0]] : []);

    if (defenders.length > 0) {
      var defPower = state.resources.weapons * (sheriffs.length > 0 ? 10 : 6);
      for (var di = 0; di < defenders.length; di++) {
        defPower += computeCombatPower(defenders[di]) * (sheriffs.length > 0 ? 1.45 : 1.15) + (sheriffs.length > 0 ? 18 : alive.length * 1.5);
      }
      var lead = defenders[0];
      lead.zone = inc.zone || state.mainCampZone;
      lead.activity = 'FIGHT';
      inc.defenderIds = defenders.map(function (d) { return d.id; });
      if (defPower >= check) {
        inc.repelled = true;
        inc.targetIds = [];
        addResource(state, 'food', 12);
        addResource(state, 'hide', 3);
        setSpeech(state, lead, 'social', 'sheriff_win', 'HAPPY', null);
        inc.summary = lead.name + '이(가) 캠프를 배회하던 ' + inc.title + '을(를) 마침내 몰아냈습니다!';
        addLog(state, 'SKIRMISH', '🛡 ' + lead.name + '이(가) 캠프를 배회하던 ' + inc.title + '을(를) 마침내 몰아냈습니다!', inc.zone || state.mainCampZone);
        return;
      }
    }

    var colonyPool = alive.filter(function (v) { return v.tribe !== TRIBE_TYPES.REBEL_TRIBE; });
    var targetPool = colonyPool.filter(function (v) {
      return v.lifeStage !== LIFE_STAGES.CHILD
        && (v.zone === state.mainCampZone || v.zone === ZONES.FOREST);
    });
    if (targetPool.length === 0) targetPool = colonyPool.length > 0 ? colonyPool : alive;
    var victim = pickOne(rng, targetPool);
    if (!victim) return;
    var chaseDmg = Math.round((inc.failDamage || 18) * 0.6);
    victim.health -= chaseDmg;
    victim.lastDamageCause = inc.title + ' 추격';
    applyStressDelta(victim, 6, 1.0);
    state.resources.food = Math.max(0, state.resources.food - 4);
    inc.targetIds = [victim.id];
    inc.zone = victim.zone || state.mainCampZone;
    inc.summary = victim.name + '이(가) 배회하던 맹수에게 쫓겨 부상을 입었습니다!';
    addLog(state, 'INCIDENT', '🐗 배회하던 ' + inc.title + '이(가) ' + victim.name + '을(를) 추격해 부상을 입혔습니다!', inc.zone);
  }

  function resolveBoarEncounter(state, rng, pursuit) {
    var inc = state.activeIncident;
    if (!inc || inc.id !== 'inc_wild_boar_raid') return;
    inc.isBeastRaid = true;
    inc.targetIds = Array.isArray(inc.targetIds) ? inc.targetIds : [];
    inc.defenderIds = Array.isArray(inc.defenderIds) ? inc.defenderIds : [];
    inc.wildlifeOutcome = pursuit ? 'PURSUIT' : 'PENDING';
    inc.repelled = false;
    var adults = getAliveVillagers(state).filter(function (v) {
      return v.lifeStage === LIFE_STAGES.ADULT && !v.isFeral && !v.isQuarantined
        && v.tribe !== TRIBE_TYPES.REBEL_TRIBE && v.faction !== FACTION_TYPES.RESISTANCE;
    });
    if (pursuit) {
      inc.zone = state.mainCampZone;
      var campDefenders = adults.filter(function (v) { return v.role === ROLE_TYPES.PEACEKEEPER || hasTrait(v, 'BRAWLER') || hasTrait(v, 'HERCULEAN') || v.stats.strength >= 13; });
      campDefenders.sort(function (a, b) { return (b.role === ROLE_TYPES.PEACEKEEPER ? 1 : 0) - (a.role === ROLE_TYPES.PEACEKEEPER ? 1 : 0) || computeCombatPower(b) - computeCombatPower(a); });
      var campDefender = campDefenders[0] || null;
      inc.defenderIds = campDefender ? [campDefender.id] : [];
      var armedCampWin = campDefender && state.resources.weapons > 0 && computeCombatPower(campDefender) + state.resources.weapons * 10 >= (inc.combatCheck || 42);
      var unarmedCampWin = campDefender && computeCombatPower(campDefender) >= (inc.combatCheck || 42);
      if (armedCampWin) {
        inc.wildlifeOutcome = 'KILLED'; inc.repelled = true; inc.targetIds = [];
        addResource(state, 'food', 22); addResource(state, 'hide', 5);
        inc.summary = josa(campDefender.name, '이/가') + ' 캠프를 지키며 멧돼지를 잡았습니다.';
      } else if (unarmedCampWin) {
        inc.wildlifeOutcome = 'DRIVEN_OFF'; inc.repelled = true; inc.targetIds = [];
        inc.summary = josa(campDefender.name, '이/가') + ' 멧돼지를 캠프에서 몰아냈습니다.';
      } else {
        inc.wildlifeOutcome = 'ESCAPED';
        var campTargets = adults.filter(function (v) { return v.zone === state.mainCampZone; });
        var campVictim = campTargets.length ? pickOne(rng, campTargets) : (adults[0] || null);
        inc.targetIds = campVictim ? [campVictim.id] : [];
        if (campVictim) { campVictim.health -= Math.round((inc.failDamage || 22) * 0.6); campVictim.lastDamageCause = inc.title + ' 캠프 추격'; applyStressDelta(campVictim, 6, 1); }
        state.resources.food = Math.max(0, state.resources.food - 4);
        inc.summary = campVictim ? josa(campVictim.name, '이/가') + ' 캠프에서 멧돼지에게 다쳤습니다.' : '멧돼지가 캠프를 휘젓고 숲으로 달아났습니다.';
      }
      addLog(state, 'WILDLIFE', inc.summary, inc.zone);
      inc.daysLeft = 0;
      state.incidentCooldowns[inc.id] = state.day + (Spec.vNext.boarScaling.minGapDays || 14);
      return;
    }
    var workerPool = adults.filter(function (v) { return v.zone === ZONES.FOREST && (v.activity === 'CHOP_WOOD' || v.activity === 'FORAGE_FOOD'); });
    if (workerPool.length === 0) { state.activeIncident = null; return; }
    var sheriffs = adults.filter(function (v) { return v.role === ROLE_TYPES.PEACEKEEPER; });
    var actor = sheriffs[0] || workerPool[0];
    inc.defenderIds = [actor.id];
    if (state.resources.weapons > 0 && computeCombatPower(actor) + state.resources.weapons * 10 >= (inc.combatCheck || 42)) {
      inc.wildlifeOutcome = 'KILLED'; inc.repelled = true; inc.targetIds = [actor.id];
      addResource(state, 'food', 22); addResource(state, 'hide', 5);
      inc.daysLeft = 0;
      state.incidentCooldowns[inc.id] = state.day + (Spec.vNext.boarScaling.minGapDays || 14);
      inc.summary = josa(actor.name, '이/가') + ' 멧돼지를 잡았습니다.';
      addLog(state, 'WILDLIFE', inc.summary, inc.zone);
      return;
    }
    if (computeCombatPower(actor) >= (inc.combatCheck || 42)) {
      inc.wildlifeOutcome = 'DRIVEN_OFF'; inc.repelled = true; inc.targetIds = [actor.id]; inc.daysLeft = 0;
      state.incidentCooldowns[inc.id] = state.day + (Spec.vNext.boarScaling.minGapDays || 14);
      inc.summary = josa(actor.name, '이/가') + ' 멧돼지를 쫓아냈습니다.';
      addLog(state, 'WILDLIFE', inc.summary, inc.zone);
      return;
    }
    inc.wildlifeOutcome = 'PURSUIT';
    var targets = workerPool.filter(function (v) { return v.id !== actor.id; });
    var victim = targets.length ? pickOne(rng, targets) : actor;
    inc.targetIds = victim ? [victim.id] : [];
    if (victim) { victim.health -= inc.failDamage || 22; victim.lastDamageCause = inc.title; applyStressDelta(victim, 7, 1); }
    state.forestClosedThroughDay = state.day + (Spec.vNext.boarScaling.forestClosureDays || 1);
    inc.daysLeft = 2;
    inc.summary = victim ? josa(victim.name, '이/가') + ' 멧돼지에게 다쳤습니다.' : inc.title;
    addLog(state, 'WILDLIFE', inc.summary, inc.zone || state.mainCampZone);
  }

  function resolveIncident(state, rng) {
    if (state.activeIncident) {
      if (state.activeIncident.id === 'inc_tiger_hunt' && state.pendingTigerHunt) {
        state.activeIncident.daysLeft = Math.max(1, state.activeIncident.daysLeft || 1);
        state.forestClosedThroughDay = Math.max(state.forestClosedThroughDay || 0, state.day + (Spec.vNext.tigerRaid.forestClosureDays || 1));
        if (!state.activeVote && state.phase === GAME_PHASES.PLAYING && AGENDA_MAP.agenda_tiger_hunt) openVoteForAgenda(state, AGENDA_MAP.agenda_tiger_hunt, false);
      }
      if (state.activeIncident.id === 'inc_typhoon' && state.activeIncident.dayStarted < state.day) {
        resolveTyphoonDestruction(state, rng, true);
      } else if (state.activeIncident.id === 'inc_wild_boar_raid' && state.activeIncident.dayStarted < state.day) {
        if (state.activeIncident.wildlifeOutcome === 'ESCAPED' || state.activeIncident.wildlifeOutcome === 'KILLED' || state.activeIncident.wildlifeOutcome === 'DRIVEN_OFF') state.activeIncident = null;
        else resolveBoarEncounter(state, rng, true);
      } else if (state.activeIncident.id === 'inc_tiger_hunt' && !state.pendingTigerHunt && state.activeIncident.dayStarted < state.day
        && state.activeIncident.wildlifeOutcome && state.activeIncident.wildlifeOutcome !== 'PENDING') {
        state.activeIncident = null;
      } else if (state.activeIncident.isBeastRaid && !state.activeIncident.repelled && state.activeIncident.dayStarted < state.day) {
        resolveOngoingBeastProwl(state, rng);
      }
      return;
    }
    var rules = Spec.incidentRules;
    if (state.day < rules.minDayForIncidents) return;
    if (state.day - state.lastIncidentDay < rules.minGapDays) return;

    var chance = state.endlessMode ? rules.endlessModeDailyChance : rules.baseDailyChance;
    // 무한모드 저인구 시 표류자 합류 확률 보정 + AI 스토리텔러 Pity Timer
    var alive = getAliveVillagers(state);
    var calmDays = state.day - state.lastIncidentDay;
    chance = Math.min(0.45, chance * (1 + Math.max(0, alive.length - 8) * Spec.vNext.boarScaling.populationFactorPerVillager + Math.max(0, STAGE_ORDER.indexOf(state.civStage)) * Spec.vNext.boarScaling.settlementFactorPerStage));
    var pityStart = rules.pityStartDays || 8;
    var maxCalm = rules.maxCalmDays || 11;
    if (calmDays >= pityStart) {
      chance = Math.min(1.0, chance + (calmDays - pityStart + 1) * (rules.pityChancePerExtraDay || 0.18));
    }
    if (calmDays >= maxCalm) {
      chance = 1.0;
    }
    var rescueMax = (Spec.vNext4 && Spec.vNext4.castawaySystem && Spec.vNext4.castawaySystem.endlessRescueMaxCount) || 2;
    var lowPopRescue = state.endlessMode && alive.length <= Spec.endlessMode.castawayRescueMinPop && (state.endlessRescueCount || 0) < rescueMax;
    if (lowPopRescue) chance += Spec.endlessMode.castawayRescueChanceBonus;
    if (chance < 1.0 && rng() > chance) return;

    var curStageIdx = STAGE_ORDER.indexOf(state.civStage);
    var candidates = [];
    for (var i = 0; i < Spec.incidents.length; i++) {
      var inc = Spec.incidents[i];
      var minIdx = STAGE_ORDER.indexOf(inc.minStage);
      if (minIdx > curStageIdx) continue;
      if ((state.incidentCooldowns[inc.id] || 0) > state.day) continue;
      if (inc.id === 'inc_castaway_arrival') {
        var ecoCap = state.ecosystem ? (state.ecosystem.forage + state.ecosystem.forest) / 200 : 1;
        var popRatio = alive.length / INVARIANTS.MAX_POPULATION;
        if (alive.length >= INVARIANTS.MAX_POPULATION || (popRatio >= ((Spec.vNext4 && Spec.vNext4.ecosystem.castawayDynamicMaxPopRatio) || 0.72) && rng() > ecoCap * 0.35)) continue;
      }
      if (inc.id === 'inc_wild_boar_raid') {
        var forestWorker = alive.some(function (v) { return v.alive && v.lifeStage === LIFE_STAGES.ADULT && !v.isFeral && !v.isQuarantined && v.tribe !== TRIBE_TYPES.REBEL_TRIBE && v.faction !== FACTION_TYPES.RESISTANCE && v.zone === ZONES.FOREST && (v.activity === 'CHOP_WOOD' || v.activity === 'FORAGE_FOOD' || v.activity === 'PATROL'); });
        if (!forestWorker || (state.forestClosedThroughDay || 0) >= state.day) continue;
      }
      if (inc.id === 'inc_tiger_hunt') {
        var lastTigerDay = typeof state.lastTigerEncounterDay === 'number' ? state.lastTigerEncounterDay : 0;
        var tigerGap = state.endlessMode ? Spec.vNext.tigerRaid.endlessCooldownDays : Infinity;
        var completedTigerTech = Math.max((state.tech.RAFT && state.tech.RAFT.stage) || 0, (state.tech.PALACE && state.tech.PALACE.stage) || 0);
        if (state.day < Spec.vNext.tigerRaid.minDay || lastTigerDay > 0 && state.day - lastTigerDay < tigerGap
          || (alive.length < Spec.vNext.tigerRaid.populationThreshold && completedTigerTech < Spec.vNext.tigerRaid.techStageThreshold)) continue;
      }
      candidates.push(inc);
    }
    if (candidates.length === 0) return;

    var picked = null;
    if (lowPopRescue) {
      for (var c = 0; c < candidates.length; c++) {
        if (candidates[c].id === 'inc_castaway_arrival') {
          picked = candidates[c];
          break;
        }
      }
    }
    if (!picked) {
      var highMult = 1.0;
      if (curStageIdx >= STAGE_ORDER.indexOf(CIVILIZATION_STAGES.FACTION_ERA)) {
        highMult = rules.lateGameHighSeverityMult || 1.85;
      } else if (state.tech && state.tech.PALACE && state.tech.PALACE.stage >= 2) {
        highMult = 1.35;
      }
      var totalW = 0;
      var cWeights = candidates.map(function (incObj) {
        var w = (incObj.severity === 'HIGH' || incObj.severity === 'CRITICAL') ? highMult : 1.0;
        totalW += w;
        return w;
      });
      var roll = rng() * totalW;
      picked = candidates[candidates.length - 1];
      for (var cw = 0; cw < candidates.length; cw++) {
        roll -= cWeights[cw];
        if (roll <= 0) { picked = candidates[cw]; break; }
      }
    }

    state.lastIncidentDay = state.day;
    state.incidentCooldowns[picked.id] = state.day + rules.defaultCooldownDays;
    state.activeIncident = {
      id: picked.id,
      title: picked.title,
      category: picked.category,
      severity: picked.severity,
      zone: state.unlockedZones.indexOf(picked.zone) !== -1 ? picked.zone : state.mainCampZone,
      dayStarted: state.day,
      daysLeft: picked.durationDays,
      summary: picked.description
    };
    if (picked.weatherSet && WEATHER_TYPES[picked.weatherSet]) {
      state.activeWeather = picked.weatherSet;
      state.weatherDaysLeft = picked.durationDays;
    }

    var eff = Object.assign({}, picked.effects || {});
    if (picked.id === 'inc_tiger_hunt') {
      state.pendingTigerHunt = true;
      state.activeIncident.wildlifeOutcome = 'PENDING';
      state.activeIncident.targetIds = [];
      state.activeIncident.defenderIds = [];
      if (!state.activeVote && AGENDA_MAP.agenda_tiger_hunt && state.phase === GAME_PHASES.PLAYING) {
        addLog(state, 'TIGER_HUNT', '🐅 거대한 호랑이가 나타났습니다! 전원 사냥 vs 은신 긴급 투표!', state.activeIncident.zone);
        openVoteForAgenda(state, AGENDA_MAP.agenda_tiger_hunt, false);
        return;
      }
      return;
    }
    if (picked.id === 'inc_wild_boar_raid') {
      var boarScale = 1 + Math.max(0, alive.length - 8) * Spec.vNext.boarScaling.populationFactorPerVillager;
      state.activeIncident.combatCheck = Math.round((eff.combatCheck || 42) * boarScale);
      state.activeIncident.failDamage = Math.round((eff.failDamage || 22) * boarScale);
      resolveBoarEncounter(state, rng, false);
      return;
    }
    var dmgTargets = [];
    var mitigation = 1.0;
    if (picked.id === 'inc_typhoon' && state.tech.PALACE.stage >= 2) mitigation = 0.5;
    if (eff.campfire) state.campfire = clamp(state.campfire + eff.campfire * mitigation, 0, 100);
    if (eff.raftWork) addTechWork(state, TECH_BRANCHES.RAFT, eff.raftWork * mitigation);
    if (eff.food) addResource(state, 'food', eff.food);
    if (eff.foodLossRatio) {
      var loss = Math.max(eff.foodLossMin || 0, Math.round(state.resources.food * eff.foodLossRatio));
      state.resources.food = Math.max(0, state.resources.food - loss);
    }
    if (eff.water) addResource(state, 'water', eff.water);
    if (eff.wood) addResource(state, 'wood', eff.wood);
    if (eff.fiber) addResource(state, 'fiber', eff.fiber);
    if (eff.hide) addResource(state, 'hide', eff.hide);
    if (eff.weapons) addResource(state, 'weapons', eff.weapons);
    if (picked.id === 'inc_typhoon') {
      resolveTyphoonDestruction(state, rng, false);
    }

    if (eff.combatCheck) {
      var beastRaid = isBeastRaidId(picked.id);
      if (beastRaid) {
        state.activeIncident.isBeastRaid = true;
        state.activeIncident.combatCheck = eff.combatCheck;
        state.activeIncident.failDamage = eff.failDamage || 20;
        state.activeIncident.targetIds = [];
        state.activeIncident.defenderIds = [];
        state.activeIncident.repelled = false;
      }
      var sheriffs = alive.filter(function (v) {
        return v.role === ROLE_TYPES.PEACEKEEPER
          && v.lifeStage !== LIFE_STAGES.CHILD
          && !v.isFeral
          && !v.isQuarantined
          && v.tribe !== TRIBE_TYPES.REBEL_TRIBE
          && v.faction !== FACTION_TYPES.RESISTANCE;
      });
      var toughFighters = alive.filter(function (v) {
        return v.lifeStage !== LIFE_STAGES.CHILD
          && !v.isFeral
          && !v.isQuarantined
          && v.tribe !== TRIBE_TYPES.REBEL_TRIBE
          && v.faction !== FACTION_TYPES.RESISTANCE
          && (hasTrait(v, 'BRAWLER') || hasTrait(v, 'HERCULEAN') || v.stats.strength >= 13 || v.disposition === DISPOSITION_TYPES.REBELLIOUS);
      });
      toughFighters.sort(function (a, b) { return computeCombatPower(b) - computeCombatPower(a); });

      if (sheriffs.length > 0) {
        var sheriffPower = state.resources.weapons * 10;
        for (var sh = 0; sh < sheriffs.length; sh++) {
          sheriffs[sh].zone = state.activeIncident.zone;
          sheriffs[sh].activity = 'FIGHT';
          sheriffPower += computeCombatPower(sheriffs[sh]) * 1.45 + 18;
        }
        if (eff.lowCampfireThreshold && state.campfire < eff.lowCampfireThreshold) sheriffPower *= 0.75;
        var lead = sheriffs[0];
        if (beastRaid) state.activeIncident.defenderIds = sheriffs.map(function (s) { return s.id; });
        if (sheriffPower >= eff.combatCheck) {
          if (beastRaid) state.activeIncident.repelled = true;
          if (eff.winFood) addResource(state, 'food', eff.winFood);
          if (eff.winHide) addResource(state, 'hide', eff.winHide);
          setSpeech(state, lead, 'social', 'sheriff_win', 'HAPPY', null);
          state.activeIncident.summary = '보안관 ' + lead.name + '이(가) ' + picked.title + '을(를) 때려잡아 격퇴했습니다!';
          addLog(state, 'SKIRMISH', '🛡 보안관 ' + lead.name + '이(가) ' + picked.title + '을(를) 때려잡았습니다!', state.activeIncident.zone);
        } else {
          if (beastRaid) {
            state.activeIncident.repelled = false;
            state.activeIncident.targetIds = [lead.id];
          }
          lead.health -= Math.round((eff.failDamage || 20) * 0.85);
          lead.lastDamageCause = picked.title;
          setSpeech(state, lead, 'social', 'sheriff_hurt', 'ANGRY', null);
          state.activeIncident.summary = '보안관 ' + lead.name + '이(가) 맞섰으나 부상을 입었습니다.';
          if (rng() < (eff.diseaseChance || 0.35) * 0.6) {
            infectVillager(state, lead, picked.title + ' 교상 감염');
          }
        }
      } else if (toughFighters.length > 0) {
        var fighter = toughFighters[0];
        fighter.zone = state.activeIncident.zone;
        fighter.activity = 'FIGHT';
        if (beastRaid) state.activeIncident.defenderIds = [fighter.id];
        var fighterPower = computeCombatPower(fighter) * 1.15 + state.resources.weapons * 6 + alive.length * 1.5;
        if (eff.lowCampfireThreshold && state.campfire < eff.lowCampfireThreshold) fighterPower *= 0.7;
        if (fighterPower >= eff.combatCheck) {
          if (beastRaid) state.activeIncident.repelled = true;
          if (eff.winFood) addResource(state, 'food', eff.winFood);
          if (eff.winHide) addResource(state, 'hide', eff.winHide);
          setSpeech(state, fighter, 'social', 'tough_win', 'HAPPY', null);
          if (rng() < 0.35) {
            fighter.health -= 24;
            fighter.lastDamageCause = picked.title + ' 교전 부상';
            if (rng() < (eff.diseaseChance || 0.4)) {
              infectVillager(state, fighter, picked.title + ' 상처 감염');
            }
          }
          state.activeIncident.summary = fighter.name + '이(가) ' + picked.title + '과 맞서 격퇴했습니다!';
        } else {
          if (beastRaid) {
            state.activeIncident.repelled = false;
            state.activeIncident.targetIds = [fighter.id];
          }
          var critDmg = Math.max(34, (eff.failDamage || 22) + 12);
          fighter.health -= critDmg;
          fighter.lastDamageCause = picked.title + ' 치명상';
          applyStressDelta(fighter, 18, 1.0);
          setSpeech(state, fighter, 'social', 'tough_hurt', 'ANGRY', null);
          addLog(state, 'CRITICAL', '🩸 ' + fighter.name + '이(가) ' + picked.title + '과 맞서다 치명상을 입었습니다!', state.activeIncident.zone);
          if (rng() < Math.max(0.55, eff.diseaseChance || 0.55)) {
            infectVillager(state, fighter, '치명상 감염');
          }
          state.activeIncident.summary = fighter.name + '이(가) ' + picked.title + '과 맞서다 치명상을 입었습니다!';
        }
      } else {
        var colonyAlive = alive.filter(function (v) { return v.tribe !== TRIBE_TYPES.REBEL_TRIBE; });
        var zonePool = colonyAlive.filter(function (v) { return v.zone === state.activeIncident.zone; });
        var restPool = colonyAlive.filter(function (v) { return v.zone !== state.activeIncident.zone; });
        function pickShuffled(arr) {
          var copy = arr.slice();
          for (var si = copy.length - 1; si > 0; si--) {
            var sj = Math.floor(rng() * (si + 1));
            var tmp = copy[si]; copy[si] = copy[sj]; copy[sj] = tmp;
          }
          return copy;
        }
        var targetOrdered = pickShuffled(zonePool).concat(pickShuffled(restPool));
        if (targetOrdered.length === 0) targetOrdered = pickShuffled(alive);
        dmgTargets = targetOrdered.slice(0, eff.failTargets || 1);
        if (beastRaid) {
          state.activeIncident.repelled = false;
          state.activeIncident.targetIds = dmgTargets.map(function (t) { return t.id; });
        }
        for (var dt = 0; dt < dmgTargets.length; dt++) {
          dmgTargets[dt].health -= eff.failDamage || 15;
          dmgTargets[dt].lastDamageCause = picked.title;
          if (rng() < (eff.diseaseChance || 0.35)) {
            infectVillager(state, dmgTargets[dt], picked.title + ' 교상 감염');
          }
        }
        state.activeIncident.summary = picked.title + ' 피해 발생!';
      }
      if (beastRaid && !state.activeIncident.repelled) {
        state.activeIncident.daysLeft = Math.max(2, state.activeIncident.daysLeft || 1);
        state.activeIncident.zone = state.mainCampZone;
      }
    } else if (eff.infectCount) {
      var healMult = 1.0;
      if (eff.herbCureCost && state.resources.herb >= eff.herbCureCost) {
        state.resources.herb -= eff.herbCureCost;
        healMult = 0.5;
      }
      var count = Math.min(eff.infectCount, alive.length);
      for (var inf = 0; inf < count; inf++) {
        var idx = Math.floor(rng() * alive.length);
        alive[idx].health -= eff.healthLoss * healMult;
        alive[idx].lastDamageCause = '풍토열병';
        alive[idx].fatigue = clamp(alive[idx].fatigue + eff.fatigueGain, 0, 100);
        infectVillager(state, alive[idx], picked.title);
      }
    } else if (eff.damage && eff.damageTargets) {
      var dCount = Math.min(eff.damageTargets, alive.length);
      for (var dc = 0; dc < dCount; dc++) {
        alive[dc].health -= eff.damage;
        alive[dc].lastDamageCause = '모닥불 화재 화상';
      }
    } else if (eff.targetCount && eff.healthLoss) {
      var pool = alive.filter(function (v) { return v.zone === eff.targetZone; });
      var victim = pickOne(rng, pool.length > 0 ? pool : alive);
      if (victim) {
        var cured = eff.herbCureCost && state.resources.herb >= eff.herbCureCost;
        if (cured) state.resources.herb -= eff.herbCureCost;
        else {
          victim.health -= eff.healthLoss;
          victim.lastDamageCause = '독사 교상';
          infectVillager(state, victim, picked.title);
          if (eff.stressGain) applyStressDelta(victim, eff.stressGain, 1.0);
        }
      }
    } else if (eff.spawnCastaway && alive.length < INVARIANTS.MAX_POPULATION) {
      if ((state.castawayPolicy || 'OPEN') === 'CLOSED') {
        var rejChance = (Spec.vNext4 && Spec.vNext4.castawaySystem && Spec.vNext4.castawaySystem.rejectedJoinRebelChance) || 0.4;
        if (rng() < rejChance) {
          var angryRebel = createVillager(state, {
            zone: ZONES.HIDEOUT,
            role: ROLE_TYPES.UNASSIGNED,
            faction: FACTION_TYPES.RESISTANCE,
            tribe: (state.rebelTribe && state.rebelTribe.founded) ? TRIBE_TYPES.REBEL_TRIBE : TRIBE_TYPES.COLONY,
            isCastaway: true,
            regimeAffinity: REGIME_TYPES.DEMOCRACY
          }, rng);
          angryRebel.rebellionStage = REBELLION_STAGES.RESISTANCE;
          angryRebel.rebellionReason = '해안 봉쇄 거절 분노';
          angryRebel.faith = 20;
          angryRebel.stress = 68;
          if (state.unlockedZones.indexOf(ZONES.HIDEOUT) === -1) state.unlockedZones.push(ZONES.HIDEOUT);
          state.villagers.push(angryRebel);
          initRelationshipsFor(state, angryRebel, rng);
          addLog(state, 'REBEL', '🎭 해안에서 쫓겨난 표류자 ' + angryRebel.name + '이(가) 분노해 레지스탕스에 합류했습니다!', ZONES.HIDEOUT);
        } else {
          addLog(state, 'CASTAWAY_POLICY', '🚫 해안 봉쇄 정책으로 표류자를 돌려보냈습니다.', ZONES.COAST);
        }
      } else {
        var spawned = spawnCastaway(state, rng);
        if (spawned && lowPopRescue) state.endlessRescueCount = (state.endlessRescueCount || 0) + 1;
      }
    }

    for (var ai2 = 0; ai2 < alive.length; ai2++) {
      if (eff.allStress) applyStressDelta(alive[ai2], eff.allStress * mitigation, 1.0);
      if (eff.allFatigue) alive[ai2].fatigue = clamp(alive[ai2].fatigue + eff.allFatigue * mitigation, 0, 100);
      if (eff.allFaith) alive[ai2].faith = clamp(alive[ai2].faith + eff.allFaith, 0, 100);
      if (eff.allHumanity) applyHumanityDelta(alive[ai2], eff.allHumanity, state);
    }
    if (alive.length > 0) {
      alive[0].speechBubble = { text: picked.speechText, mood: picked.category === 'FORTUNE' ? 'HAPPY' : 'ANGRY', targetId: null, day: state.day, priority: 'HIGH' };
      recordThought(state, alive[0], 'SPEECH', picked.speechText, alive[0].speechBubble.mood);
    }
    addLog(state, 'INCIDENT', picked.title + ' — ' + state.activeIncident.summary, state.activeIncident.zone);
  }

  function areDispositionsClashing(d1, d2) {
    if (!d1 || !d2 || d1 === d2) return false;
    return (d1 === DISPOSITION_TYPES.ESCAPIST && d2 === DISPOSITION_TYPES.SETTLER)
      || (d1 === DISPOSITION_TYPES.SETTLER && d2 === DISPOSITION_TYPES.ESCAPIST)
      || (d1 === DISPOSITION_TYPES.CONFORMIST && d2 === DISPOSITION_TYPES.REBELLIOUS)
      || (d1 === DISPOSITION_TYPES.REBELLIOUS && d2 === DISPOSITION_TYPES.CONFORMIST)
      || (d1 === DISPOSITION_TYPES.REBELLIOUS && d2 === DISPOSITION_TYPES.SURVIVALIST)
      || (d1 === DISPOSITION_TYPES.SURVIVALIST && d2 === DISPOSITION_TYPES.REBELLIOUS);
  }

  function isDissidentToRegime(state, v) {
    if (!v || !v.alive || v.lifeStage === LIFE_STAGES.CHILD || v.isFeral) return false;
    var rCha = getRegimeCharisma(state);
    if (state.regime === REGIME_TYPES.AUTOCRACY) {
      var leader = state.leaderId ? getVillagerById(state, state.leaderId) : null;
      if (!leader || !leader.alive || v.id === leader.id) return false;
      if (v.disposition === leader.disposition) return false;
      var autoFaithTh = Math.max(25, 58 - Math.max(0, rCha - 10) * 2.8);
      return v.disposition === DISPOSITION_TYPES.REBELLIOUS
        || areDispositionsClashing(leader.disposition, v.disposition)
        || (v.disposition !== DISPOSITION_TYPES.CONFORMIST && v.faith < autoFaithTh);
    }
    if (state.regime === REGIME_TYPES.REPUBLIC) {
      var repIds = Array.isArray(state.representativeIds) ? state.representativeIds : [];
      var reps = [];
      for (var ri = 0; ri < repIds.length; ri++) {
        var rep = getVillagerById(state, repIds[ri]);
        if (rep && rep.alive) reps.push(rep);
      }
      if (reps.length === 0) return false;
      if (repIds.indexOf(v.id) !== -1) return false;
      var repDisps = reps.map(function (r) { return r.disposition; });
      if (repDisps.indexOf(v.disposition) !== -1) return false;
      if (v.disposition === DISPOSITION_TYPES.REBELLIOUS) return true;
      for (var rd = 0; rd < repDisps.length; rd++) {
        if (areDispositionsClashing(repDisps[rd], v.disposition)) return true;
      }
      var repFaithTh = Math.max(24, 52 - Math.max(0, rCha - 10) * 2.5);
      return v.disposition !== DISPOSITION_TYPES.CONFORMIST && v.faith < repFaithTh;
    }
    return false;
  }

  function handleRelationshipsAndBirth(state, rng) {
    var alive = getAliveVillagers(state);
    var relSpec = Spec.relationship;
    var conflictMult = getConflictIntensity(state);
    var rMinAge = Spec.lifecycle.reproductionMinAge || 15;
    var rMaxAge = Spec.lifecycle.reproductionMaxAge || 52;
    var fertileMales = 0;
    var fertileFemales = 0;
    for (var fc = 0; fc < alive.length; fc++) {
      var fv = alive[fc];
      if (fv.isFeral || fv.exiled) continue;
      if (fv.age >= rMinAge && fv.age <= rMaxAge) {
        if (fv.sex === 'F') fertileFemales += 1;
        else fertileMales += 1;
      }
    }
    var crisisPop = alive.length <= 6;

    for (var i = 0; i < alive.length; i++) {
      var a = alive[i];
      if (a.birthCooldown > 0) a.birthCooldown -= 1;
      for (var j = i + 1; j < alive.length; j++) {
        var b = alive[j];
        if (a.isFeral || b.isFeral) continue;
        var sameZone = a.zone === b.zone;
        var zoneMult = sameZone ? 1.0 : 0.55;
        var isAlreadyMarried = getSpouseList(a).indexOf(b.id) !== -1;
        var avgChar = (getEffectiveCharisma(state, a) + getEffectiveCharisma(state, b)) / 2;
        var charMult = clamp(1 + (avgChar - 10) * relSpec.charismaGainFactor, 0.4, 2.0);
        var traitMult = getTraitMult(a, 'relationshipGainMult', 1.0) * getTraitMult(b, 'relationshipGainMult', 1.0);
        var delta = relSpec.dailyEncounterBaseGain * charMult * traitMult * zoneMult;
        var dropCause = null;
        if (isAlreadyMarried && !sameZone) delta += 3.5;
        if (sameZone && a.role === b.role && a.role !== ROLE_TYPES.UNASSIGNED) {
          var srMult = Math.max(getTraitMult(a, 'sameRoleRelationshipMult', 1.0), getTraitMult(b, 'sameRoleRelationshipMult', 1.0));
          delta += relSpec.sameRoleBonus * srMult;
        }
        if (a.disposition === b.disposition) delta += relSpec.sameDispositionBonus;
        var opposite = (a.faction === FACTION_TYPES.ESCAPIST && b.faction === FACTION_TYPES.SETTLER)
          || (a.faction === FACTION_TYPES.SETTLER && b.faction === FACTION_TYPES.ESCAPIST)
          || (a.faction === FACTION_TYPES.RESISTANCE && b.faction === FACTION_TYPES.LOYALIST)
          || (a.faction === FACTION_TYPES.LOYALIST && b.faction === FACTION_TYPES.RESISTANCE);
        if (opposite) {
          delta += relSpec.oppositeFactionPenalty * conflictMult;
          dropCause = '파벌 대립';
        }

        var curRel = a.relationships[b.id] || 0;
        var bothFertile = (a.age >= rMinAge && a.age <= rMaxAge && b.age >= rMinAge && b.age <= rMaxAge);
        var scarceSexPair = (fertileMales <= 2 || fertileFemales <= 2);
        var instinctShield = false;
        if (a.sex !== b.sex && bothFertile && a.faction !== FACTION_TYPES.RESISTANCE && b.faction !== FACTION_TYPES.RESISTANCE) {
          if (scarceSexPair || crisisPop) {
            delta += (scarceSexPair ? 4.8 : 0) + (crisisPop ? 2.5 : 0);
            instinctShield = true;
            if (sameZone && (curRel >= 15 || scarceSexPair)) {
              applyStressDelta(a, -1.5, 1.0);
              applyStressDelta(b, -1.5, 1.0);
            }
          }
        }

        var aPhil = hasTrait(a, 'PHILANDERER');
        var bPhil = hasTrait(b, 'PHILANDERER');
        if (a.sex !== b.sex) {
          if ((aPhil || bPhil) && delta > 0) {
            delta *= Math.max(getTraitMult(a, 'oppositeSexRelMult', 1.0), getTraitMult(b, 'oppositeSexRelMult', 1.0));
          }
        } else if (aPhil || bPhil) {
          delta += getTraitBonus(a, 'sameSexRelPenalty') + getTraitBonus(b, 'sameSexRelPenalty');
          if ((aPhil && getSpouseList(a).length > 0) || (bPhil && getSpouseList(b).length > 0)) {
            delta -= 1.8;
          }
          if (!dropCause) dropCause = '질투·치정';
        }
        var isCloseOrSpouse = curRel >= 45 || getSpouseList(a).indexOf(b.id) !== -1;
        var dispClash = areDispositionsClashing(a.disposition, b.disposition);
        if (state.regime === REGIME_TYPES.DEMOCRACY) {
          if (a.disposition !== b.disposition && !isCloseOrSpouse) {
            var shieldMult = instinctShield ? 0.35 : 1.0;
            delta -= (dispClash ? 4.4 : 2.4) * conflictMult * shieldMult;
            if (!dropCause) dropCause = '성향 충돌';
            var demClashChance = clamp(
              ((dispClash ? 0.28 : 0.14) * conflictMult + getTraitBonus(a, 'conflictChanceBonus') + getTraitBonus(b, 'conflictChanceBonus')) * shieldMult,
              0,
              0.72
            );
            if (rng() < demClashChance) {
              delta -= 7;
              dropCause = '성향 충돌';
              applyStressDelta(a, 3.5 * conflictMult, 1.0);
              applyStressDelta(b, 3.5 * conflictMult, 1.0);
              a.lastGrievance = '성향 충돌·다툼';
              b.lastGrievance = '성향 충돌·다툼';
              if (sameZone && curRel <= -15 && rng() < 0.35) {
                a.health -= 4;
                b.health -= 4;
                a.lastDamageCause = '동료와 다툼';
                b.lastDamageCause = '동료와 다툼';
                a.combatTargetId = b.id;
                b.combatTargetId = a.id;
                state.lastCombat = {
                  day: state.day,
                  attackerId: a.id,
                  defenderId: b.id,
                  damage: 4,
                  zone: a.zone,
                  kind: 'BRAWL'
                };
                setSpeech(state, a, 'social', 'brawl', 'ANGRY', null, b.id);
                addLog(state, 'CLASH', '⚡ ' + a.name + ' ↔ ' + b.name + ' 성향 충돌로 다툼 발생', a.zone);
              } else {
                if ((!a.speechBubble || state.day - a.speechBubble.day >= 5) && rng() < 0.2) setSpeech(state, a, 'social', 'hostile', 'ANGRY', rng, b.id);
              }
            }
          }
        } else {
          var aDiss = isDissidentToRegime(state, a);
          var bDiss = isDissidentToRegime(state, b);
          if (!aDiss && !bDiss) {
            delta += (state.regime === REGIME_TYPES.AUTOCRACY ? 2.4 : 1.4);
          } else if (aDiss !== bDiss) {
            delta -= (state.regime === REGIME_TYPES.AUTOCRACY ? 5.2 : 3.6) * Math.max(0.6, conflictMult) * (instinctShield ? 0.35 : 1.0);
            if (!dropCause) dropCause = '체제 성향 고립';
          } else {
            delta += 1.5;
          }
        }

        var conflictChance = ((relSpec.hostileConflictChance * conflictMult) + getTraitBonus(a, 'conflictChanceBonus') + getTraitBonus(b, 'conflictChanceBonus')) * (instinctShield ? 0.35 : 1.0);
        if (opposite && rng() < clamp(conflictChance, 0, 0.9)) {
          delta += relSpec.hostileConflictLoss;
          dropCause = '파벌 대립';
          if ((!a.speechBubble || state.day - a.speechBubble.day >= 5) && rng() < 0.2) setSpeech(state, a, 'social', 'hostile', 'ANGRY', rng, b.id);
        } else if (delta > 6 && (!a.speechBubble || state.day - a.speechBubble.day >= 5) && rng() < 0.08) {
          var moodKey = (a.spouseId === b.id || (a.relationships[b.id] || 0) >= 65) ? 'romance' : 'friendly';
          setSpeech(state, a, 'social', moodKey, moodKey === 'romance' ? 'ROMANCE' : 'HAPPY', rng, b.id);
        }

        var nextScore = clamp((a.relationships[b.id] || 0) + delta, -100, 100);
        a.relationships[b.id] = nextScore;
        b.relationships[a.id] = nextScore;

        if (curRel > -50 && nextScore <= -50) {
          recordRelationEvent(state, a, b, 'ENEMY', dropCause || '누적 갈등', nextScore);
        } else if (curRel > -15 && nextScore <= -15) {
          recordRelationEvent(state, a, b, 'RIVAL', dropCause || '누적 갈등', nextScore);
        }

        // 썸/관심 발생 알림 (미혼이거나 자유연애 모드일 때)
        var crushTh = relSpec.crushThreshold || 45;
        var openLaw = (state.marriageLaw || 'OPEN') === 'OPEN';
        var canCrush = openLaw || (getSpouseList(a).length === 0 && getSpouseList(b).length === 0);
        if (canCrush && getSpouseList(a).indexOf(b.id) === -1 && a.sex !== b.sex && nextScore >= crushTh
          && a.age >= Spec.lifecycle.reproductionMinAge && a.age <= Spec.lifecycle.reproductionMaxAge
          && b.age >= Spec.lifecycle.reproductionMinAge && b.age <= Spec.lifecycle.reproductionMaxAge) {
          var pairKey = a.id < b.id ? (a.id + '_' + b.id) : (b.id + '_' + a.id);
          if (!state.romanceNotifiedPairs) state.romanceNotifiedPairs = {};
          if (!state.romanceNotifiedPairs[pairKey]) {
            state.romanceNotifiedPairs[pairKey] = true;
            setSpeech(state, a, 'social', 'romance', 'ROMANCE', rng, b.id);
            var cReason = scarceSexPair ? '희소 이성 번식 본능' : (crisisPop ? '극한 생존 유대' : '호감 누적');
            recordRelationEvent(state, a, b, 'CRUSH', cReason, nextScore);
            addLog(state, 'CRUSH', '💕 ' + a.name + ' & ' + b.name + '이(가) 서로 관심을 보입니다.', a.zone);
          }
        }

        // 결혼 판정: 자유연애(OPEN)=최대 3명(+바람둥이 +1) 다중 혼인 / 일부일처(MONOGAMY)=1:1
        var maxSpA = openLaw ? ((relSpec.maxOpenSpouses || 3) + getTraitBonus(a, 'maxOpenSpousesBonus')) : 1;
        var maxSpB = openLaw ? ((relSpec.maxOpenSpouses || 3) + getTraitBonus(b, 'maxOpenSpousesBonus')) : 1;
        var alreadySpouse = getSpouseList(a).indexOf(b.id) !== -1;
        var canMarry = !alreadySpouse
          && getSpouseList(a).length < maxSpA
          && getSpouseList(b).length < maxSpB
          && a.sex !== b.sex
          && a.age >= Spec.lifecycle.reproductionMinAge && a.age <= Spec.lifecycle.reproductionMaxAge
          && b.age >= Spec.lifecycle.reproductionMinAge && b.age <= Spec.lifecycle.reproductionMaxAge;
        if (canMarry && nextScore >= relSpec.marriageThreshold) {
          linkSpouses(a, b);
          a.affinity = Math.max(a.affinity || 0, 30);
          b.affinity = Math.max(b.affinity || 0, 30);
          setSpeech(state, a, 'social', 'romance', 'ROMANCE', rng, b.id);
          var mReason = scarceSexPair ? '희소 이성 번식 본능' : (crisisPop ? '극한 생존 유대' : '관계 성숙');
          recordRelationEvent(state, a, b, 'MARRIAGE', mReason, nextScore);
          var multiTag = (getSpouseList(a).length > 1 || getSpouseList(b).length > 1) ? ' [다중 혼인]' : '';
          addLog(state, 'MARRIAGE', a.name + '♥' + b.name + ' 결혼 성립!' + multiTag, a.zone);
          recordThought(state, a, 'THOUGHT', b.name + '와 평생을 함께하기로 했다.', 'ROMANCE');
          recordThought(state, b, 'THOUGHT', a.name + '와 평생을 함께하기로 했다.', 'ROMANCE');
        }
      }
    }

    // 독재/의회 성향 불일치 고립 판정
    for (var ii = 0; ii < alive.length; ii++) {
      var iv = alive[ii];
      if (state.regime === REGIME_TYPES.DEMOCRACY || iv.lifeStage === LIFE_STAGES.CHILD || iv.isFeral || iv.faction === FACTION_TYPES.RESISTANCE) {
        iv.isIsolated = false;
        continue;
      }
      var diss = isDissidentToRegime(state, iv);
      var relSum = 0;
      var relCnt = 0;
      for (var oj = 0; oj < alive.length; oj++) {
        if (alive[oj].id === iv.id) continue;
        relSum += (iv.relationships[alive[oj].id] || 0);
        relCnt += 1;
      }
      var wasIso = Boolean(iv.isIsolated);
      var avgRel = relCnt > 0 ? relSum / relCnt : 0;
      var ciCfg = (Spec.vNext4 && Spec.vNext4.charismaIsolation) || { baseCharisma: 8, reductionPerPoint: 0.055, maxReduction: 0.72 };
      var rChaNow = getRegimeCharisma(state);
      var isoProtect = clamp((rChaNow - ciCfg.baseCharisma) * ciCfg.reductionPerPoint, 0, ciCfg.maxReduction);
      var wantIso = diss && (avgRel <= 8 || state.day >= 6);
      if (wantIso && !wasIso && rng() < isoProtect) wantIso = false;
      iv.isIsolated = wantIso;
      if (!wasIso && iv.isIsolated) {
        addLog(state, 'ISOLATED', '🧊 ' + josa(iv.name, '이/가') + ' 체제 성향 불일치로 고립되었습니다.', iv.zone);
        recordThought(state, iv, 'THOUGHT', '내 생각이 여기 질서와 맞지 않는 걸까…', 'ANGRY');
      }
      if (iv.isIsolated) {
        var isoScale = Math.max(0.5, conflictMult) * (1 - isoProtect * 0.6);
        if (state.regime === REGIME_TYPES.AUTOCRACY) {
          applyStressDelta(iv, 3.2 * isoScale, 1.0);
          iv.faith = clamp(iv.faith - 1.8 * isoScale, 0, 100);
          iv.lastGrievance = '독재자 성향 불일치(고립)';
        } else {
          applyStressDelta(iv, 2.2 * isoScale, 1.0);
          iv.faith = clamp(iv.faith - 1.2 * isoScale, 0, 100);
          iv.lastGrievance = '의회 성향 불일치(고립)';
        }
        if (rng() < 0.08 && (!iv.speechBubble || state.day - iv.speechBubble.day >= 5)) {
          setSpeech(state, iv, 'monologue', state.regime === REGIME_TYPES.AUTOCRACY ? 'isolated_autocracy' : 'isolated_republic', 'ANGRY', null);
        }
      }
    }

    // 자유연애 모드 질투 스트레스 / 일부일처제 바람기 치정 갈등
    if ((state.marriageLaw || 'OPEN') === 'OPEN') {
      var jealStress = relSpec.jealousyStressPerExtraPartner || 2.5;
      for (var ji = 0; ji < alive.length; ji++) {
        var jv = alive[ji];
        var jSp = getSpouseList(jv);
        if (jSp.length >= 2) {
          var jMult = getTraitMult(jv, 'jealousyStressMult', 1.0);
          var jPhil = hasTrait(jv, 'PHILANDERER');
          for (var js = 0; js < jSp.length; js++) {
            var spObj = getVillagerById(state, jSp[js]);
            if (spObj && spObj.alive) {
              applyStressDelta(spObj, jealStress * jMult, getConflictIntensity(state));
              if (jPhil) {
                var decayed = clamp((jv.relationships[spObj.id] || 0) - 3.0, -100, 100);
                jv.relationships[spObj.id] = decayed;
                spObj.relationships[jv.id] = decayed;
              }
              if (spObj.stress >= 35) spObj.lastGrievance = '치정·질투 갈등';
              if (rng() < 0.05 && (!spObj.speechBubble || state.day - spObj.speechBubble.day >= 5)) setSpeech(state, spObj, 'social', 'jealous', 'ANGRY', rng, jv.id);
            }
          }
          if (jPhil) {
            for (var s1 = 0; s1 < jSp.length; s1++) {
              for (var s2 = s1 + 1; s2 < jSp.length; s2++) {
                var spA = getVillagerById(state, jSp[s1]);
                var spB = getVillagerById(state, jSp[s2]);
                if (spA && spB && spA.alive && spB.alive) {
                  var triRel = clamp((spA.relationships[spB.id] || 0) - 4.5, -100, 100);
                  spA.relationships[spB.id] = triRel;
                  spB.relationships[spA.id] = triRel;
                }
              }
            }
          }
        }
      }
    } else {
      for (var mi = 0; mi < alive.length; mi++) {
        var pv = alive[mi];
        if (!hasTrait(pv, 'PHILANDERER') || pv.isFeral) continue;
        var pvSpList = getSpouseList(pv);
        if (pvSpList.length === 0) continue;
        var flirt = null;
        for (var fi = 0; fi < alive.length; fi++) {
          var cand = alive[fi];
          if (cand.id === pv.id || cand.sex === pv.sex || cand.zone !== pv.zone || cand.isFeral) continue;
          if (pvSpList.indexOf(cand.id) !== -1) continue;
          if ((pv.relationships[cand.id] || 0) >= 50) {
            flirt = cand;
            break;
          }
        }
        if (flirt && rng() < 0.22) {
          var mainSp = getVillagerById(state, pvSpList[0]);
          if (mainSp && mainSp.alive) {
            var spRel = clamp((mainSp.relationships[pv.id] || 0) - 14, -100, 100);
            mainSp.relationships[pv.id] = spRel;
            pv.relationships[mainSp.id] = spRel;
            applyStressDelta(mainSp, 10, 1.0);
            mainSp.lastGrievance = '배우자 외도 갈등';
            setSpeech(state, mainSp, 'social', 'affair', 'ANGRY', null, pv.id);
            addLog(state, 'CLASH', '💔 ' + mainSp.name + '이(가) ' + pv.name + '의 바람기에 분노했습니다.', mainSp.zone);
          }
          var fSpList = getSpouseList(flirt);
          if (fSpList.length > 0 && fSpList[0] !== pv.id) {
            var fSp = getVillagerById(state, fSpList[0]);
            if (fSp && fSp.alive) {
              var rivalRel = clamp((fSp.relationships[pv.id] || 0) - 12, -100, 100);
              fSp.relationships[pv.id] = rivalRel;
              pv.relationships[fSp.id] = rivalRel;
            }
          }
        }
      }
    }

    // 결혼 부부 출산 친밀도 누적 (콜로니 출산 간격 & 부모 안정 상태 & 다중 배우자 순회)
    if (state.pendingBirth || state.phase !== GAME_PHASES.PLAYING || alive.length >= INVARIANTS.MAX_POPULATION) return;
    var colonyGap = Spec.lifecycle.colonyBirthMinGapDays || 3;
    var canTriggerBirthToday = (state.day - (typeof state.lastBirthDay === 'number' ? state.lastBirthDay : -99)) >= colonyGap
      && state.resources.food >= 5;
    var birthed = false;
    for (var k = 0; k < alive.length && !birthed; k++) {
      var p1 = alive[k];
      var p1Spouses = getSpouseList(p1);
      if (p1Spouses.length === 0 || p1.birthCooldown > 0 || p1.isFeral || p1.hunger >= 70 || p1.stress >= 80) continue;
      for (var sk = 0; sk < p1Spouses.length && !birthed; sk++) {
        var p2 = getVillagerById(state, p1Spouses[sk]);
        if (!p2 || !p2.alive || p2.birthCooldown > 0 || p2.isFeral || p2.hunger >= 70 || p2.stress >= 80) continue;
        if (p1.id > p2.id) continue;
        var birthRelTh = relSpec.birthRelationshipThreshold - ((hasTrait(p1, 'PHILANDERER') || hasTrait(p2, 'PHILANDERER')) ? 10 : 0);
        if ((p1.relationships[p2.id] || 0) < birthRelTh) continue;
        var prevAff = p1.affinity;
        var affMult = Math.max(getTraitMult(p1, 'affinityGainMult', 1.0), getTraitMult(p2, 'affinityGainMult', 1.0));
        p1.affinity = clamp(p1.affinity + Spec.lifecycle.affinityGainPerDay * affMult, 0, 100);
        p2.affinity = p1.affinity;
        if (prevAff < 50 && p1.affinity >= 50) {
          addLog(state, 'LOVE', '💕 ' + p1.name + ' ♥ ' + p2.name + '이(가) 깊은 사랑을 나누었습니다.', p1.zone);
        }
        if (p1.affinity >= Spec.lifecycle.affinityBirthThreshold && canTriggerBirthToday) {
          p1.affinity = 0;
          p2.affinity = 0;
          p1.birthCooldown = Math.max(4, Math.round(Spec.lifecycle.birthCooldownDays * getTraitMult(p1, 'birthCooldownMult', 1.0)));
          p2.birthCooldown = Math.max(4, Math.round(Spec.lifecycle.birthCooldownDays * getTraitMult(p2, 'birthCooldownMult', 1.0)));
          state.lastBirthDay = state.day;
          var nextGen = Math.max(p1.generation || 1, p2.generation || 1) + 1;
          var babySex = rng() < 0.5 ? 'M' : 'F';
          var posPool = Spec.genetics.positiveTraitIds.slice();
          var candidates = [];
          var pTraits = p1.traits.concat(p2.traits);
          for (var pt = 0; pt < pTraits.length; pt++) {
            if (posPool.indexOf(pTraits[pt]) !== -1 && candidates.indexOf(pTraits[pt]) === -1 && candidates.length < Spec.genetics.candidateCount) {
              candidates.push(pTraits[pt]);
            }
          }
          while (candidates.length < Spec.genetics.candidateCount && posPool.length > 0) {
            var posTraitDefs = posPool.map(function (id) { return TRAIT_MAP[id] || { id: id, rarity: 'RARE' }; });
            var pickedDef = pickWeightedTrait(rng, posTraitDefs);
            var candId = pickedDef ? pickedDef.id : posPool[0];
            posPool.splice(posPool.indexOf(candId), 1);
            if (candidates.indexOf(candId) === -1) candidates.push(candId);
          }
          var hasParentAntibodies = Object.keys(p1.antibodies || {}).length > 0 || Object.keys(p2.antibodies || {}).length > 0;
          if (hasParentAntibodies && candidates.indexOf('IMMUNE') === -1) {
            if (candidates.length >= Spec.genetics.candidateCount) candidates.pop();
            candidates.push('IMMUNE');
          }
          var candidateSources = {};
          for (var csIdx = 0; csIdx < candidates.length; csIdx++) {
            var cid = candidates[csIdx];
            var inA = p1.traits.indexOf(cid) !== -1;
            var inB = p2.traits.indexOf(cid) !== -1;
            if (cid === 'IMMUNE' && hasParentAntibodies) candidateSources[cid] = 'RECOVERED_PARENT';
            else if (inA && inB) candidateSources[cid] = 'BOTH';
            else if (inA) candidateSources[cid] = 'PARENT_A';
            else if (inB) candidateSources[cid] = 'PARENT_B';
            else candidateSources[cid] = 'MUTATION';
          }
          state.pendingBirth = {
            parentAId: p1.id,
            parentBId: p2.id,
            sex: babySex,
            generation: nextGen,
            suggestedName: pickUnusedName(state, babySex, rng),
            candidateTraitIds: candidates,
            candidateTraitSources: candidateSources,
            dayCreated: state.day
          };
          state.phase = GAME_PHASES.PAUSED_BIRTH;
          addLog(state, 'BIRTH', p1.name + ' & ' + p2.name + ' 사이에서 ' + nextGen + '세 탄생 대기!', state.mainCampZone);
          birthed = true;
        }
      }
    }
  }

  function inferRebellionReason(state, p) {
    if (p.lastGrievance) return p.lastGrievance;
    if (p.hunger >= 60) return '굶주림';
    if (p.thirst >= 60) return '갈증';
    if (state.campfire < Spec.survival.campfireColdThreshold) return '추위';
    if (p.faith <= Spec.rebellion.resistanceFaithThreshold) return '신에 대한 불신';
    return '극심한 스트레스';
  }

  function handleIdeologyAndContagion(state, rng) {
    var cfg = Spec.vNext;
    if (!cfg) return;
    var alive = getAliveVillagers(state);
    var colonyRes = alive.filter(function (v) { return v.faction === FACTION_TYPES.RESISTANCE && v.tribe !== TRIBE_TYPES.REBEL_TRIBE; });
    var madnessDelta = colonyRes.length > 0 ? colonyRes.length * cfg.contagion.madness.gainPerResistancePerDay : -0.5;
    state.collectiveMadness = clamp((state.collectiveMadness || 0) + madnessDelta, 0, 100);
    for (var i = 0; i < alive.length; i++) {
      var a = alive[i];
      if (a.lifeStage === LIFE_STAGES.CHILD || rng() >= cfg.ideology.debate.dailyChance + state.collectiveMadness * cfg.contagion.madness.debateChanceBonus) continue;
      var peers = alive.filter(function (b) { return b.id !== a.id && b.zone === a.zone && b.lifeStage !== LIFE_STAGES.CHILD && Math.abs((b.ideology || 0) - (a.ideology || 0)) >= 30; });
      var b = peers.length ? pickOne(rng, peers) : null;
      if (!b) continue;
      var rel = a.relationships[b.id] || 0;
      var persuades = rng() < cfg.ideology.debate.persuasionBase + Math.max(0, rel) / 400 + a.stats.charisma / 100;
      if (persuades) b.ideology = clamp((b.ideology || 0) + Math.sign(a.ideology - b.ideology) * Math.min(8, Math.abs(a.ideology - b.ideology) * 0.18), -100, 100);
      else {
        a.ideology = clamp(a.ideology + Math.sign(a.ideology || 1) * cfg.ideology.debate.failedPolarization, -100, 100);
        b.ideology = clamp(b.ideology + Math.sign(b.ideology || -1) * cfg.ideology.debate.failedPolarization, -100, 100);
        applyStressDelta(a, cfg.ideology.debate.failureStress, 1);
        applyStressDelta(b, cfg.ideology.debate.failureStress, 1);
        if (Math.abs(a.ideology - b.ideology) >= 85) { a.ideologyConflictDays = (a.ideologyConflictDays || 0) + 1; b.ideologyConflictDays = (b.ideologyConflictDays || 0) + 1; }
        addLog(state, 'DEBATE', '🗯 ' + josa(a.name, '과/와') + ' ' + b.name + '의 말다툼이 깊어졌습니다.', a.zone);
        recordThought(state, a, 'THOUGHT', b.name + '의 고집을 꺾을 수 없다.', 'ANGRY');
        recordThought(state, b, 'THOUGHT', a.name + '의 주장이 도무지 이해되지 않는다.', 'ANGRY');
      }
    }
    for (var ri = 0; ri < colonyRes.length; ri++) {
      var source = colonyRes[ri];
      for (var ti = 0; ti < alive.length; ti++) {
        var target = alive[ti];
        if (target.id === source.id || target.faction === FACTION_TYPES.RESISTANCE || target.tribe !== source.tribe) continue;
        var weight = 1;
        var relLabel = '동료';
        if (target.parentAId === source.id || target.parentBId === source.id) { weight = cfg.contagion.familyWeights.parentChild; relLabel = '부모'; }
        else if (source.parentAId === target.id || source.parentBId === target.id) { weight = cfg.contagion.familyWeights.parentChild; relLabel = '자녀'; }
        else if (target.parentAId && (target.parentAId === source.parentAId || target.parentAId === source.parentBId || target.parentBId === source.parentAId || target.parentBId === source.parentBId)) { weight = cfg.contagion.familyWeights.siblings; relLabel = '형제'; }
        else if ((target.spouseIds || []).indexOf(source.id) !== -1 || (source.spouseIds || []).indexOf(target.id) !== -1 || target.spouseId === source.id || source.spouseId === target.id) { weight = cfg.contagion.familyWeights.spouses; relLabel = '배우자'; }
        if (source.lifeStage === LIFE_STAGES.CHILD && Spec.vNext.lineage.secondGenerationResistance.childContagionFamilyOnly) {
          if (relLabel === '동료' || relLabel === '배우자') continue;
          weight *= (Spec.vNext.lineage.secondGenerationResistance.childContagionWeightMult || 0.45);
        }
        var chance = (0.008 + state.collectiveMadness * cfg.contagion.madness.contagionChanceBonus) * weight;
        if (rng() < chance) {
          target.stress = clamp(target.stress + 8, 0, 100);
          target.faith = clamp(target.faith - 4, 0, 100);
          target.lastGrievance = relLabel + '의 레지스탕스 영향';
          addLog(state, 'CONTAGION', '🩸 ' + josa(target.name, '이/가') + ' ' + relLabel + ' ' + source.name + '의 영향을 받아 흔들립니다.', target.zone);
          recordThought(state, target, 'THOUGHT', relLabel + ' ' + source.name + '의 말이 자꾸 맴돈다…', 'ANGRY');
        }
      }
    }
  }

  function handleRebellionAndCivilWar(state, rng) {
    var rb = Spec.rebellion;
    var stageSpec = Spec.civilizationStages[state.civStage];
    var splitEnabled = stageSpec ? stageSpec.factionSplitEnabled !== false : true;
    var alive = getAliveVillagers(state);
    var rebels = [];
    var loyalDefenders = [];

    for (var i = 0; i < alive.length; i++) {
      var p = alive[i];
      if (p.lifeStage === LIFE_STAGES.CHILD) {
        var srCfg = Spec.vNext.lineage.secondGenerationResistance;
        var minAge = srCfg.minAge || 5;
        if ((p.generation || 1) >= 2 && p.age >= minAge) {
          var parents = [getVillagerById(state, p.parentAId), getVillagerById(state, p.parentBId)].filter(Boolean);
          var dissent = parents.some(function (q) { return q.stress >= Spec.rebellion.agitationStressThreshold || q.faith <= Spec.rebellion.agitationFaithThreshold; });
          var risky = p.sideEffects && p.sideEffects.length > 0;
          var rebellious = p.disposition === DISPOSITION_TYPES.REBELLIOUS;
          var triggers = (dissent ? 1 : 0) + (risky ? 1 : 0) + (rebellious ? 1 : 0);
          var chance = typeof srCfg.dailyTriggerChance === 'number' ? srCfg.dailyTriggerChance : 0.22;
          if (p.faction !== FACTION_TYPES.RESISTANCE && triggers >= srCfg.minConditions && splitEnabled && rng() < chance) {
            p.faction = FACTION_TYPES.RESISTANCE; p.rebellionStage = REBELLION_STAGES.RESISTANCE;
            addLog(state, 'CHILD_RESISTANCE', '🔥 사춘기 ' + josa(p.name, '이/가') + ' 어른들의 질서에 맞서기 시작했습니다.', p.zone);
            recordThought(state, p, 'THOUGHT', '어른들 말대로만 살고 싶지 않다.', 'ANGRY');
            parents.forEach(function (q) { if (q && q.faction !== p.faction) addLog(state, 'PARENT_CHILD_FACTION_SPLIT', '💔 ' + josa(q.name, '과/와') + ' 자녀 ' + p.name + '의 편이 갈렸습니다.', p.zone); });
          }
        }
        continue;
      }
      if (p.rebellionStage === REBELLION_STAGES.NONE && (p.stress >= rb.sabotageStressThreshold || p.faith <= rb.sabotageFaithThreshold)) {
        p.rebellionStage = REBELLION_STAGES.SABOTAGE;
        setSpeech(state, p, 'monologue', 'strike', 'ANGRY', null);
      } else if (p.rebellionStage === REBELLION_STAGES.SABOTAGE && p.stress < rb.calmStressThreshold && p.faith > rb.calmFaithThreshold) {
        p.rebellionStage = REBELLION_STAGES.NONE;
        p.rebellionReason = null;
      }

      if (p.stress >= rb.agitationStressThreshold || p.faith <= rb.agitationFaithThreshold) {
        p.highStressDays += 1;
        if (p.rebellionStage === REBELLION_STAGES.SABOTAGE && p.highStressDays >= rb.agitationDaysRequired) {
          p.rebellionStage = REBELLION_STAGES.AGITATION;
          var agReason = inferRebellionReason(state, p);
          setSpeech(state, p, 'monologue', 'agitate', 'ANGRY', null);
          addLog(state, 'AGITATION', '🔥 ' + p.name + ' 선동 시작 — ' + agReason, p.zone);
        }
      } else {
        p.highStressDays = Math.max(0, p.highStressDays - 1);
      }

      if (p.rebellionStage === REBELLION_STAGES.AGITATION) {
        var agPeers = alive.filter(function (u) { return u.id !== p.id && u.tribe === p.tribe; });
        for (var sp = 0; sp < rb.agitationSpreadCount && agPeers.length > 0; sp++) {
          var target = pickOne(rng, agPeers);
          if (target) {
            applyStressDelta(target, rb.agitationSpreadStress + getTraitBonus(p, 'agitationBonusStress'), 1.0);
            target.faith = clamp(target.faith - rb.agitationSpreadFaithLoss, 0, 100);
            target.lastGrievance = '선동가 영향(' + p.name + ')';
          }
        }
      }

      // 1단계(SURVIVAL_DAWN)에서 신의 강제 번복(0회) 없이 초기 신앙값만으로 조기 반란이 터지지 않도록 제어
      var allowRebel = splitEnabled || state.totalOverrides > 0 || p.stress >= rb.resistanceStressThreshold;
      if (p.faction === FACTION_TYPES.RESISTANCE && p.tribe !== TRIBE_TYPES.REBEL_TRIBE) {
        p.resistanceDays = (p.resistanceDays || 0) + 1;
        if (p.stress < 38 && p.faith > 62 && !p.exiled) {
          p.faction = FACTION_TYPES.NEUTRAL;
          p.rebellionStage = REBELLION_STAGES.NONE;
          p.resistanceDays = 0;
          p.rebellionReason = null;
          addLog(state, 'REBEL', '🕊 ' + josa(p.name, '이/가') + ' 불만을 접고 부족 질서에 다시 협조합니다.', p.zone);
        }
      } else if (allowRebel && p.faction !== FACTION_TYPES.RESISTANCE && p.rebellionStage !== REBELLION_STAGES.RESISTANCE && p.rebellionStage !== REBELLION_STAGES.ARMED && (p.stress >= rb.resistanceStressThreshold || p.faith <= rb.resistanceFaithThreshold || (p.ideologyConflictDays || 0) >= Spec.vNext.ideology.debate.resistanceConflictDays)) {
        p.rebellionStage = REBELLION_STAGES.RESISTANCE;
        p.faction = FACTION_TYPES.RESISTANCE;
        p.resistanceDays = 1;
        var reason = inferRebellionReason(state, p);
        p.rebellionReason = reason;
        setSpeech(state, p, 'monologue', 'rebel_join', 'ANGRY', null, null, ' (' + reason + ')');
        if (p.isCastaway) state.castawayReputation = clamp((state.castawayReputation === undefined ? 65 : state.castawayReputation) + ((Spec.vNext4 && Spec.vNext4.castawaySystem.rebelCastawayRepDelta) || -10), 0, 100);
        addLog(state, 'REBEL', '⚔ ' + p.name + ' 반항 세력 가담 — ' + reason, p.zone);
      } else if (p.faction !== FACTION_TYPES.RESISTANCE && p.faith >= rb.loyaltyPromoteFaith && p.stress <= rb.loyaltyPromoteStress) {
        p.faction = FACTION_TYPES.LOYALIST;
      }

      if (p.faction === FACTION_TYPES.RESISTANCE) rebels.push(p);
      else loyalDefenders.push(p);
    }

    // 이미 독립 부족이 창설된 경우 과격화된 반란군은 즉시 독립 부족으로 이동
    absorbRadicalizedRebelsIntoTribe(state, rng);
    assignRebelChildren(state, rng);

    // 성인 생존자 전원이 레지스탕스/독립 부족이면 혁명 엔딩 (유혈 내전 전멸은 기존 파멸 엔딩 유지)
    var livingAdults = alive.filter(function (v) { return v.lifeStage !== LIFE_STAGES.CHILD; });
    var nonRebelAdults = livingAdults.filter(function (v) { return v.faction !== FACTION_TYPES.RESISTANCE && v.tribe !== TRIBE_TYPES.REBEL_TRIBE; });
    if (livingAdults.length >= 1 && nonRebelAdults.length === 0) {
      if (!state.civilWar.active || (state.civilWar.loyalistCasualties || 0) === 0) {
        state.civilWar.active = false;
        triggerEnding(state, ENDING_TYPES.ENDING_REBEL_REVOLUTION, '성인 생존자 모두가 레지스탕스가 되어 신의 질서를 끝냈습니다.');
        return;
      }
    }

    var fighters = alive.filter(function (v) {
      return v.lifeStage !== LIFE_STAGES.CHILD && (v.tribe === TRIBE_TYPES.REBEL_TRIBE || isRadicalizedRebel(state, v));
    });
    var rebelPeace = state.rebelTribe && state.rebelTribe.founded && (state.rebelTribe.diplomacy === DIPLOMACY_STATES.TRUCE || state.rebelTribe.diplomacy === DIPLOMACY_STATES.TRADE);
    // 단독 개인으로는 싸움을 걸지 않으며(fighters.length >= 2), 과격화/독립 집단만 전면전 가능
    if (fighters.length >= 2 && !state.civilWar.active && !rebelPeace) {
      state.resistanceWeaponProgress += rb.resistanceWeaponProgressPerDay * fighters.length;
      if (state.resistanceWeaponProgress >= rb.civilWarFallbackDays
        || (fighters.length >= rb.civilWarMinRebels && state.resources.weapons >= rb.civilWarMinWeapons)
        || fighters.length / Math.max(1, alive.length) >= rb.civilWarRebelRatio) {
        state.civilWar.active = true;
        state.civilWar.dayStarted = state.day;
        state.phase = GAME_PHASES.CIVIL_WAR;
        for (var rw = 0; rw < fighters.length; rw++) fighters[rw].rebellionStage = REBELLION_STAGES.ARMED;
        rebels = fighters.slice();
        addLog(state, 'CIVIL_WAR', '전면전 발발! 추종자 vs 레지스탕스 충돌!', ZONES.HIDEOUT);
      }
    }

    if (state.civilWar.active) {
      if (rebels.length === 0) {
        state.civilWar.active = false;
        state.phase = GAME_PHASES.PLAYING;
        state.lastCombat = null;
        state.resistanceWeaponProgress = 0;
        for (var clr = 0; clr < alive.length; clr++) alive[clr].combatTargetId = null;
        addLog(state, 'CIVIL_WAR', '반란군이 진압되었습니다.', state.mainCampZone);
        return;
      }
      if (loyalDefenders.length === 0) {
        if ((state.civilWar.loyalistCasualties || 0) === 0) {
          state.civilWar.active = false;
          triggerEnding(state, ENDING_TYPES.ENDING_REBEL_REVOLUTION, '성인 생존자 모두가 레지스탕스가 되어 신의 질서를 끝냈습니다.');
        } else {
          triggerEnding(state, ENDING_TYPES.ENDING_CIVIL_WAR_COLLAPSE, '신의 추종자들이 모두 쓰러졌습니다.');
        }
        return;
      }

      var battleZone = state.mainCampZone;
      for (var ri = 0; ri < rebels.length; ri++) {
        rebels[ri].zone = battleZone;
        rebels[ri].activity = 'FIGHT';
        rebels[ri].combatTargetId = loyalDefenders[ri % loyalDefenders.length].id;
      }
      for (var li = 0; li < loyalDefenders.length; li++) {
        loyalDefenders[li].zone = battleZone;
        loyalDefenders[li].activity = 'FIGHT';
        loyalDefenders[li].combatTargetId = rebels[li % rebels.length].id;
      }

      var warDays = Math.max(1, state.day - (state.civilWar.dayStarted || state.day) + 1);
      var baseDmg = rb.skirmishBaseDamage + Math.min(16, Math.max(0, warDays - 2) * (rb.skirmishDayEscalation || 3));
      var counterDmg = Math.max(4, Math.round(baseDmg * (rb.skirmishCounterMult || 0.22)));
      var pairCount = clamp(Math.min(rebels.length, loyalDefenders.length), 1, 2);

      var loyPow = state.resources.weapons * rb.skirmishLoyalistWeaponBonus + (state.tech.PALACE.stage >= 2 ? 20 : 0);
      for (var lp = 0; lp < loyalDefenders.length; lp++) loyPow += computeCombatPower(loyalDefenders[lp]) * 0.4;
      var rebPow = rb.skirmishRebelWeaponBonus * Math.floor(state.resistanceWeaponProgress);
      for (var rp = 0; rp < rebels.length; rp++) rebPow += computeCombatPower(rebels[rp]) * 0.4;

      var pickBattleTarget = function (list) {
        if (!list || list.length === 0) return null;
        if (list.length === 1 || rng() < 0.7) {
          var lowest = list[0];
          for (var ti = 1; ti < list.length; ti++) {
            if (list[ti].health < lowest.health) lowest = list[ti];
          }
          return lowest;
        }
        return pickOne(rng, list);
      };

      var applyWarDamage = function (target, dmg) {
        var prevHealth = target.health;
        target.health -= dmg;
        if (warDays <= 2 && prevHealth > 35 && target.health < 12) {
          target.health = 12;
        }
        target.lastDamageCause = '내전 전사';
      };

      for (var pc = 0; pc < pairCount; pc++) {
        rebels = rebels.filter(function (v) { return v.alive; });
        loyalDefenders = loyalDefenders.filter(function (v) { return v.alive; });
        if (rebels.length === 0 || loyalDefenders.length === 0) break;

        state.civilWar.skirmishCount += 1;
        var winLoy = loyPow >= rebPow;
        var atkList = winLoy ? loyalDefenders : rebels;
        var defList = winLoy ? rebels : loyalDefenders;
        var attacker = atkList[(state.civilWar.skirmishCount + pc) % atkList.length];
        var defender = pickBattleTarget(defList);
        if (!attacker || !defender) break;

        defender.combatTargetId = attacker.id;
        attacker.combatTargetId = defender.id;
        applyWarDamage(defender, baseDmg);
        if (!winLoy) applyStressDelta(defender, rb.skirmishDefeatFaithLoss, 1.0);
        setSpeech(state, attacker, 'social', winLoy ? 'combat_loyalist' : 'combat_rebel', 'ANGRY', null, defender.id, null, state.civilWar.skirmishCount);
        setSpeech(state, defender, 'social', 'combat_hit', 'ANGRY', null, attacker.id, null, state.civilWar.skirmishCount + (winLoy ? 1 : 2));
        state.lastCombat = {
          day: state.day,
          attackerId: attacker.id,
          defenderId: defender.id,
          damage: baseDmg,
          zone: battleZone,
          kind: 'CIVIL_WAR'
        };
        if (defender.health < -defender.stats.willpower) {
          if (winLoy) state.civilWar.rebelCasualties += 1;
          else state.civilWar.loyalistCasualties += 1;
          killVillager(state, defender, '내전 전사', rng);
        } else {
          addLog(state, 'SKIRMISH', '⚔ ' + attacker.name + ' → ' + defender.name + ' 교전 (-' + baseDmg + ')', battleZone);
        }

        // 약세 진영의 반격(충분한 전력이 있을 때만 유의미한 반격)
        if (defender.alive && attacker.alive && (!winLoy || rebPow > loyPow * 0.55)) {
          applyWarDamage(attacker, counterDmg);
          if (attacker.health < -attacker.stats.willpower) {
            if (winLoy) state.civilWar.loyalistCasualties += 1;
            else state.civilWar.rebelCasualties += 1;
            killVillager(state, attacker, '내전 전사', rng);
          }
        }
      }

      // 교전 직후 잔여 병력 재집계
      rebels = rebels.filter(function (v) { return v.alive; });
      loyalDefenders = loyalDefenders.filter(function (v) { return v.alive; });
      if (rebels.length === 0) {
        state.civilWar.active = false;
        state.phase = GAME_PHASES.PLAYING;
        state.lastCombat = null;
        state.resistanceWeaponProgress = 0;
        var postAlive = getAliveVillagers(state);
        for (var clr2 = 0; clr2 < postAlive.length; clr2++) {
          postAlive[clr2].combatTargetId = null;
          postAlive[clr2].health = clamp(postAlive[clr2].health + 10, -postAlive[clr2].stats.willpower, 100);
          applyStressDelta(postAlive[clr2], -10, 1.0);
        }
        addLog(state, 'CIVIL_WAR', '반란군이 진압되었습니다.', state.mainCampZone);
        return;
      }
      if (loyalDefenders.length === 0) {
        if ((state.civilWar.loyalistCasualties || 0) === 0) {
          state.civilWar.active = false;
          triggerEnding(state, ENDING_TYPES.ENDING_REBEL_REVOLUTION, '성인 생존자 모두가 레지스탕스가 되어 신의 질서를 끝냈습니다.');
        } else {
          triggerEnding(state, ENDING_TYPES.ENDING_CIVIL_WAR_COLLAPSE, '신의 추종자들이 모두 쓰러졌습니다.');
        }
        return;
      }

      // 사기 붕괴 / 항복 / 휴전 판정 (너무 길어지지 않도록 5~8일차 내 결착)
      var minRoutDays = rb.skirmishMinDaysForRout || 5;
      var maxRoutDays = rb.skirmishMaxDaysForRout || 8;
      if (warDays >= minRoutDays) {
        var rebHpSum = 0;
        for (var rhi = 0; rhi < rebels.length; rhi++) rebHpSum += rebels[rhi].health;
        var avgRebHp = rebHpSum / rebels.length;
        var loyHpSum = 0;
        for (var lhi = 0; lhi < loyalDefenders.length; lhi++) loyHpSum += loyalDefenders[lhi].health;
        var avgLoyHp = loyHpSum / loyalDefenders.length;

        if (loyPow >= rebPow && (avgRebHp <= 48 || warDays >= maxRoutDays)) {
          for (var sr = 0; sr < rebels.length; sr++) {
            var rv = rebels[sr];
            rv.faction = FACTION_TYPES.NEUTRAL;
            rv.rebellionStage = REBELLION_STAGES.NONE;
            rv.rebellionReason = null;
            rv.lastGrievance = null;
            rv.highStressDays = 0;
            rv.stress = clamp(rv.stress - 45, 20, 45);
            rv.faith = Math.max(rv.faith, 38);
            rv.combatTargetId = null;
            rv.zone = state.mainCampZone;
            rv.activity = 'REST';
          }
          var allAfterRout = getAliveVillagers(state);
          for (var clr3 = 0; clr3 < allAfterRout.length; clr3++) {
            allAfterRout[clr3].combatTargetId = null;
            if (rebels.indexOf(allAfterRout[clr3]) === -1) {
              allAfterRout[clr3].health = clamp(allAfterRout[clr3].health + 10, -allAfterRout[clr3].stats.willpower, 100);
              applyStressDelta(allAfterRout[clr3], -10, 1.0);
            }
          }
          state.civilWar.active = false;
          state.phase = GAME_PHASES.PLAYING;
          state.lastCombat = null;
          state.resistanceWeaponProgress = 0;
          addLog(state, 'CIVIL_WAR', '🏳 [내전 종결] 레지스탕스 전의 상실 — 생존 반란군 ' + rebels.length + '명이 항복했습니다.', state.mainCampZone);
        } else if (rebPow > loyPow && (avgLoyHp <= 35 || (warDays >= maxRoutDays && (rebels.length >= loyalDefenders.length || rebPow >= loyPow * 1.2)))) {
          triggerEnding(state, ENDING_TYPES.ENDING_CIVIL_WAR_COLLAPSE, '내전 패배 — 반란군이 거점을 장악하고 신의 질서가 무너졌습니다.');
        } else if (warDays >= maxRoutDays) {
          for (var tr = 0; tr < rebels.length; tr++) {
            var tv = rebels[tr];
            tv.faction = FACTION_TYPES.NEUTRAL;
            tv.rebellionStage = REBELLION_STAGES.NONE;
            tv.rebellionReason = null;
            tv.lastGrievance = null;
            tv.highStressDays = 0;
            tv.stress = clamp(tv.stress - 35, 25, 50);
            tv.faith = Math.max(tv.faith, 34);
            tv.combatTargetId = null;
            tv.zone = state.mainCampZone;
            tv.activity = 'REST';
          }
          var allAfterTruce = getAliveVillagers(state);
          for (var clr4 = 0; clr4 < allAfterTruce.length; clr4++) allAfterTruce[clr4].combatTargetId = null;
          state.civilWar.active = false;
          state.phase = GAME_PHASES.PLAYING;
          state.lastCombat = null;
          state.resistanceWeaponProgress = 0;
          addLog(state, 'CIVIL_WAR', '🏳 [내전 휴전] 양측 모두 지쳐 교전이 소강상태에 접어들었습니다.', state.mainCampZone);
        }
      }
    }
  }

  function processTick(state, rng) {
    if (state.phase !== GAME_PHASES.PLAYING && state.phase !== GAME_PHASES.CIVIL_WAR) {
      return state;
    }

    if (!state.endlessMode && state.day >= INVARIANTS.MAX_DAYS) {
      triggerEnding(state, ENDING_TYPES.ENDING_CIVIL_WAR_COLLAPSE, '제한 시간(120일) 내에 탈출 또는 왕궁 완공에 실패했습니다.');
      return state;
    }

    state.day += 1;

    // 쿨다운 및 날씨 기간 감소
    var gpKeys = Object.keys(state.godPowerCooldowns);
    for (var gi = 0; gi < gpKeys.length; gi++) {
      if (state.godPowerCooldowns[gpKeys[gi]] > 0) state.godPowerCooldowns[gpKeys[gi]] -= 1;
    }
    if (state.activeModifiers.blessHarvestDays > 0) state.activeModifiers.blessHarvestDays -= 1;
    if (state.weatherDaysLeft > 0) {
      state.weatherDaysLeft -= 1;
      if (state.weatherDaysLeft === 0) state.activeWeather = WEATHER_TYPES.CLEAR;
    }
    if (state.activeIncident && state.activeIncident.daysLeft > 0 && !(state.activeIncident.id === 'inc_tiger_hunt' && state.pendingTigerHunt)) {
      state.activeIncident.daysLeft -= 1;
      if (state.activeIncident.daysLeft === 0) state.activeIncident = null;
    }

    var weather = Spec.weather[state.activeWeather] || Spec.weather.CLEAR;
    var regimeSpec = Spec.regimes[state.regime];

    checkAndAdvanceCivStage(state);
    autoAssignRoles(state, rng);

    if (state.regime === REGIME_TYPES.REPUBLIC && state.day >= state.nextElectionDay) {
      updatePoliticalLeadership(state);
    }

    // 모닥불 감소 및 자동 연료 보충 (첫 불 피우기 완료 이후에만 자동 장작 투입)
    state.campfire = clamp(state.campfire - Spec.survival.dailyCampfireDecay * weather.campfireDecayMult, 0, 100);
    if ((!state.earlyMilestones || state.earlyMilestones.fireLit) && state.campfire < 55 && state.resources.wood >= Spec.survival.campfireWoodFuel) {
      var burn = Math.min(Spec.survival.campfireWoodFuel, Math.ceil((70 - state.campfire) / Spec.survival.campfireRestorePerWood));
      if (state.resources.wood >= burn && burn > 0) {
        state.resources.wood -= burn;
        state.campfire = clamp(state.campfire + burn * Spec.survival.campfireRestorePerWood, 0, 100);
      }
    }

    var alive = getAliveVillagers(state);
    if (!state.civilWar.active) {
      for (var ct = 0; ct < alive.length; ct++) alive[ct].combatTargetId = null;
      if (state.lastCombat && state.day - state.lastCombat.day > 1) state.lastCombat = null;
    }
    var harvestMult = (state.activeModifiers.blessHarvestDays > 0 ? Spec.godPowers.BLESS_HARVEST.yieldMult : 1.0);
    var palaceFoodWaterBonus = state.tech.PALACE.stage >= 2 ? 1.25 : 1.0;
    var techGatherBonus = 1.0 + (state.tech.RAFT.stage >= 1 ? 0.1 : 0) + (state.tech.PALACE.stage >= 1 ? 0.1 : 0);

    var peacekeeperCount = 0;
    var diedThisTick = null;
    var daysPerYear = Spec.lifecycle.daysPerYear || 3;
    var isYearTick = state.day % daysPerYear === 0;

    var earlyCold = Spec.earlyAdaptation || {};
    // 1) 소비·노화·한기·인간성 단계 (전원 동일 시점의 아침 비축량 기준 판정)
    for (var i = 0; i < alive.length; i++) {
      var v = alive[i];
      if (isYearTick) v.age += 1;
      var elderOffset = getTraitBonus(v, 'elderAgeOffset');
      var maxAgeOffset = getTraitBonus(v, 'maxAgeOffset');
      if (v.lifeStage === LIFE_STAGES.CHILD && v.age >= Spec.lifecycle.childAdultAge) {
        v.lifeStage = LIFE_STAGES.ADULT;
      } else if (v.lifeStage === LIFE_STAGES.ADULT && v.age >= Spec.lifecycle.adultElderAge + elderOffset) {
        v.lifeStage = LIFE_STAGES.ELDER;
      }
      var natDeathStart = Spec.lifecycle.naturalDeathStartAge + elderOffset;
      var maxAge = Spec.lifecycle.maxAge + maxAgeOffset;
      if (v.age >= maxAge || (isYearTick && v.age > natDeathStart && rng() < (v.age - natDeathStart) * Spec.lifecycle.naturalDeathRatePerAge)) {
        v.health = -v.stats.willpower - 1;
        v.lastDamageCause = '노환';
        diedThisTick = { v: v, cause: '노환' };
        continue;
      }

      var isRebelTribeMem = v.tribe === TRIBE_TYPES.REBEL_TRIBE && state.rebelTribe && state.rebelTribe.resources;
      var foodPool = isRebelTribeMem ? state.rebelTribe.resources : state.resources;
      var waterPool = isRebelTribeMem ? state.rebelTribe.resources : state.resources;
      var foodNeed = computeFoodConsumption(v);
      var waterNeed = (v.lifeStage === LIFE_STAGES.CHILD ? Spec.survival.dailyWaterPerChild : Spec.survival.dailyWaterPerAdult) * weather.thirstGainMult * getEquipMult(v, 'thirstDecayMult');
      if (foodPool.food >= foodNeed) {
        foodPool.food -= foodNeed;
        v.hunger = clamp(v.hunger - Spec.survival.fedHungerRelief, 0, 100);
        v.starvingDays = 0;
        if (v.health < 100) v.health = clamp(v.health + Spec.survival.wellFedHealthRestore, -v.stats.willpower, 100);
        applyStressDelta(v, -Spec.survival.wellFedStressRelief, 1.0);
      } else {
        foodPool.food = 0;
        v.hunger = clamp(v.hunger + Spec.survival.starvationHungerGain, 0, 100);
        v.starvingDays += 1;
        v.health -= Spec.survival.starvationHealthLoss * getTraitMult(v, 'healthLossMult', 1.0);
        v.lastDamageCause = '굶주림(아사)';
        applyStressDelta(v, Spec.survival.starvationStressGain, 1.0);
        v.lastGrievance = '굶주림';
        if (rng() < 0.12 && (!v.speechBubble || state.day - v.speechBubble.day >= 4)) setSpeech(state, v, 'monologue', 'hungry', 'ANGRY', rng);
      }

      if (waterPool.water >= waterNeed) {
        waterPool.water -= waterNeed;
        v.thirst = clamp(v.thirst - Spec.survival.hydratedThirstRelief, 0, 100);
      } else {
        waterPool.water = 0;
        v.thirst = clamp(v.thirst + Spec.survival.dehydrationThirstGain * weather.thirstGainMult, 0, 100);
        v.health -= Spec.survival.dehydrationHealthLoss * getTraitMult(v, 'healthLossMult', 1.0);
        v.lastDamageCause = '탈수';
        applyStressDelta(v, Spec.survival.dehydrationStressGain, 1.0);
        v.lastGrievance = '갈증';
      }

      if (state.campfire < Spec.survival.campfireColdThreshold) {
        var earlyUnlitGrace = state.earlyMilestones && !state.earlyMilestones.fireLit && state.day <= (earlyCold.unlitEarlyColdDays || 4);
        var coldDmg = earlyUnlitGrace ? (earlyCold.unlitEarlyColdHealthLoss ?? 2) : Spec.survival.campfireColdHealthLoss;
        var coldStr = earlyUnlitGrace ? (earlyCold.unlitEarlyColdStress ?? 4) : Spec.survival.campfireColdStress;
        v.health -= coldDmg * getTraitMult(v, 'healthLossMult', 1.0);
        v.lastDamageCause = earlyUnlitGrace ? '밤바다 한기(불 없음)' : '저체온(모닥불 꺼짐)';
        applyStressDelta(v, coldStr, 1.0);
        v.lastGrievance = earlyUnlitGrace ? '불 없는 밤의 추위' : '모닥불 한기';
      }
      if (v.id !== state.leaderId && regimeSpec.dailyNonLeaderStress > 0) {
        var autocracyCalmCfg = (Spec.vNext4 && Spec.vNext4.charismaIsolation) || {};
        var leaderCharisma = state.regime === REGIME_TYPES.AUTOCRACY ? getRegimeCharisma(state) : 0;
        var charismaStressRelief = state.regime === REGIME_TYPES.AUTOCRACY
          ? clamp(Math.max(0, leaderCharisma - (autocracyCalmCfg.baseCharisma || 8)) * (autocracyCalmCfg.dailyStressReductionPerCharisma || 0), 0, autocracyCalmCfg.maxDailyStressReduction || 0)
          : 0;
        applyStressDelta(v, regimeSpec.dailyNonLeaderStress * (1 - charismaStressRelief) * getConflictIntensity(state), 1.0);
        if (v.stress >= 45) v.lastGrievance = state.regime === REGIME_TYPES.AUTOCRACY ? '독재 체제 반발' : '의회 불신·체제 불만';
        if (v.isCastaway && state.regime === REGIME_TYPES.AUTOCRACY && v.tribe !== TRIBE_TYPES.REBEL_TRIBE) {
          var acCfg = (Spec.vNext4 && Spec.vNext4.castawaySystem) || {};
          applyStressDelta(v, (acCfg.autocracyDailyStress || 2.5) * (1 - charismaStressRelief), 1.0);
          v.faith = clamp(v.faith - (acCfg.autocracyDailyFaithLoss || 1.5), 0, 100);
          v.lastGrievance = '독재 체제 반감(표류자)';
        }
      }
      var dailyFaith = getTraitBonus(v, 'faithDailyDelta');
      if (dailyFaith !== 0) v.faith = clamp(v.faith + dailyFaith, 0, 100);
      if (weather.humanityDelta) applyHumanityDelta(v, weather.humanityDelta, state);

      if (v.hunger >= Spec.humanity.starvingHungerThreshold) {
        var hLoss = -(Spec.humanity.starvingBaseLoss + Math.floor(v.starvingDays * Spec.humanity.starvingPerExtraDayLoss));
        applyHumanityDelta(v, hLoss, state);
      }

      if (v.isFeral) {
        v.zone = rng() < 0.5 ? ZONES.FOREST : ZONES.COAST;
        v.activity = 'FERAL_ROAM';
        state.resources.food = Math.max(0, state.resources.food - Spec.humanity.feralFoodStealAmount);
        setSpeech(state, v, 'monologue', 'feral', 'FERAL', rng);
        if (rng() < Spec.humanity.feralAttackChance && alive.length > 1) {
          var victim = pickOne(rng, alive);
          if (victim && victim.id !== v.id) {
            victim.health -= Spec.humanity.feralAttackDamage;
            victim.lastDamageCause = '야성 생존자 습격';
            state.lastCombat = {
              day: state.day,
              attackerId: v.id,
              defenderId: victim.id,
              damage: Spec.humanity.feralAttackDamage,
              zone: victim.zone,
              kind: 'FERAL'
            };
            applyStressDelta(victim, 6, 1.0);
          }
        }
        continue;
      }

      if (!diedThisTick && v.health < -v.stats.willpower) {
        diedThisTick = { v: v, cause: v.lastDamageCause || (v.hunger >= 70 ? '굶주림(아사)' : (v.thirst >= 70 ? '탈수' : '부상/탈진')) };
      }
    }

    // 2) 자율 노동 & 크래프팅 단계 (당일 채집분은 익일 아침 비축분으로 적립)
    for (var wi = 0; wi < alive.length; wi++) {
      var wv = alive[wi];
      if (!wv.alive || wv.isFeral || wv.health < -wv.stats.willpower) continue;
      if (wv.lifeStage === LIFE_STAGES.CHILD) {
        var mother = wv.parentBId ? getVillagerById(state, wv.parentBId) : null;
        var father = wv.parentAId ? getVillagerById(state, wv.parentAId) : null;
        var guardian = (mother && mother.alive) ? mother : ((father && father.alive) ? father : null);
        wv.zone = guardian ? guardian.zone : state.mainCampZone;
        wv.activity = guardian ? 'FOLLOW_PARENT' : 'IDLE';
        continue;
      }
      if (wv.tribe === TRIBE_TYPES.REBEL_TRIBE || wv.exiled) continue;
      if (wv.isQuarantined) {
        wv.zone = ZONES.COAST;
        wv.activity = 'REST';
        continue;
      }

      var dir = wv.workDirective || WORK_DIRECTIVES.AUTO;
      var forestClosed = (state.forestClosedThroughDay || 0) >= state.day;
      if (forestClosed && (wv.zone === ZONES.FOREST || wv.role === ROLE_TYPES.WOODCUTTER || dir === WORK_DIRECTIVES.SURVIVE || dir === WORK_DIRECTIVES.FORAGE)) {
        wv.zone = state.mainCampZone;
        wv.activity = 'REST';
        wv.fatigue = clamp(wv.fatigue - 8, 0, 100);
        continue;
      }
      var effectiveMode = 'ROLE';
      var isAutonomousOverride = false;

      if (dir === WORK_DIRECTIVES.SURVIVE) {
        if (wv.hunger >= 30 || state.resources.food < 4) {
          wv.zone = ZONES.FOREST;
          wv.activity = 'FORAGE_FOOD';
          wv.hunger = clamp(wv.hunger - 22, 0, 100);
          wv.starvingDays = 0;
          addResource(state, 'food', 2.2);
          wv.health = clamp(wv.health + 6, -wv.stats.willpower, 100);
          if (wv.health <= 35 && state.resources.herb >= 1) {
            state.resources.herb -= 1;
            wv.health = clamp(wv.health + 14, -wv.stats.willpower, 100);
          }
          wv.fatigue = clamp(wv.fatigue + 4, 0, 100);
          continue;
        }
        if (wv.thirst >= 30 || state.resources.water < 4) {
          wv.zone = state.mainCampZone;
          wv.activity = 'FETCH_WATER';
          wv.thirst = clamp(wv.thirst - 24, 0, 100);
          addResource(state, 'water', 2.5);
          wv.health = clamp(wv.health + 6, -wv.stats.willpower, 100);
          wv.fatigue = clamp(wv.fatigue + 4, 0, 100);
          continue;
        }
        wv.zone = state.mainCampZone;
        wv.activity = 'REST';
        wv.fatigue = clamp(wv.fatigue - 30, 0, 100);
        applyStressDelta(wv, -12, 1.0);
        var healAmt = 12;
        if (wv.health <= 40 && state.resources.herb >= 1) {
          state.resources.herb -= 1;
          healAmt = 20;
        }
        wv.health = clamp(wv.health + healAmt, -wv.stats.willpower, 100);
        continue;
      }

      if (dir === WORK_DIRECTIVES.REST) {
        effectiveMode = 'REST';
      } else if (dir === WORK_DIRECTIVES.FORAGE) {
        effectiveMode = 'FORAGE';
      } else if (dir === WORK_DIRECTIVES.WATER) {
        effectiveMode = 'WATER';
      } else if (dir === WORK_DIRECTIVES.WORK) {
        if (wv.fatigue >= 95) {
          effectiveMode = 'REST';
        } else {
          effectiveMode = 'ROLE';
          if (wv.fatigue >= 65 || wv.hunger >= 55) {
            applyStressDelta(wv, 2.5, 1.0);
            wv.lastGrievance = '무리한 노동 지시';
          }
        }
      } else {
        // AUTO: 극심한 탈수·기아 위기 시 움직일 수 있는 주민은 휴식 데드락을 피하고 긴급 확보 우선
        if (wv.health > 15 && wv.fatigue < 92 && state.resources.water < alive.length * 0.8 && (wv.role === ROLE_TYPES.WATER_BEARER || wv.thirst >= 45)) {
          effectiveMode = 'WATER';
          isAutonomousOverride = true;
        } else if (wv.health > 15 && wv.fatigue < 92 && state.resources.food < alive.length * 0.8 && (wv.role === ROLE_TYPES.FORAGER || wv.hunger >= 45)) {
          effectiveMode = 'FORAGE';
          isAutonomousOverride = true;
        } else if (wv.fatigue >= 70 || wv.health <= 45 || wv.stress >= 82) {
          effectiveMode = 'REST';
          isAutonomousOverride = true;
        } else if (wv.hunger >= 45 || (wv.hunger >= 20 && state.resources.food < alive.length * 1.2)) {
          effectiveMode = 'FORAGE';
          isAutonomousOverride = true;
        } else if (wv.thirst >= 45 || (wv.thirst >= 20 && state.resources.water < alive.length * 1.3)) {
          effectiveMode = 'WATER';
          isAutonomousOverride = true;
        } else {
          effectiveMode = 'ROLE';
        }
      }

      if (effectiveMode === 'REST') {
        var restForHealth = wv.health <= 45;
        wv.zone = state.mainCampZone;
        wv.fatigue = clamp(wv.fatigue - (dir === WORK_DIRECTIVES.REST ? 28 : 26), 0, 100);
        wv.health = clamp(wv.health + (dir === WORK_DIRECTIVES.REST ? 8 : 6), -wv.stats.willpower, 100);
        applyStressDelta(wv, dir === WORK_DIRECTIVES.REST ? -10 : -8, 1.0);
        wv.activity = 'REST';
        if (isAutonomousOverride && restForHealth && (!wv.speechBubble || state.day - wv.speechBubble.day >= 6)) {
          setSpeech(state, wv, 'monologue', 'hurt', 'NEUTRAL', null);
        }
        continue;
      }

      var effectiveRole = wv.role;
      var outputMult = 1.0;
      if (effectiveMode === 'FORAGE') {
        effectiveRole = ROLE_TYPES.FORAGER;
        wv.zone = ZONES.FOREST;
        outputMult = isAutonomousOverride && wv.role !== ROLE_TYPES.FORAGER ? 0.78 : 1.0;
        wv.hunger = clamp(wv.hunger - 5, 0, 100);
        if (isAutonomousOverride && wv.role !== ROLE_TYPES.FORAGER && (!wv.speechBubble || state.day - wv.speechBubble.day >= 6)) {
          setSpeech(state, wv, 'monologue', 'forage', 'ANGRY', null);
        }
      } else if (effectiveMode === 'WATER') {
        effectiveRole = ROLE_TYPES.WATER_BEARER;
        wv.zone = state.mainCampZone;
        outputMult = isAutonomousOverride && wv.role !== ROLE_TYPES.WATER_BEARER ? 0.78 : 1.0;
        if (isAutonomousOverride && wv.role !== ROLE_TYPES.WATER_BEARER && (!wv.speechBubble || state.day - wv.speechBubble.day >= 6)) {
          setSpeech(state, wv, 'monologue', 'water', 'ANGRY', null);
        }
      } else {
        wv.zone = resolveZoneForRole(state, wv.role);
      }

      if ((state.forestClosedThroughDay || 0) >= state.day && wv.zone === ZONES.FOREST) {
        wv.zone = state.mainCampZone;
        wv.activity = 'REST';
        wv.fatigue = clamp(wv.fatigue - 8, 0, 100);
        continue;
      }

      var roleSpec = Spec.roles[effectiveRole];
      var workMult = regimeSpec.workSpeedMult
        * weather.outdoorWorkMult
        * getWildernessWorkMult(state)
        * getTraitMult(wv, 'workMult', 1.0)
        * (wv.lifeStage === LIFE_STAGES.ELDER ? Spec.lifecycle.elderWorkMult : 1.0)
        * (wv.rebellionStage !== REBELLION_STAGES.NONE ? Spec.rebellion.sabotageWorkMult : 1.0)
        * (wv.fatigue >= Spec.survival.fatigueExhaustionThreshold ? Spec.survival.exhaustionWorkMult : 1.0)
        * outputMult;

      var cpGainCfg = (Spec.crafting && Spec.crafting.craftPower) || { crafterDailyGain: 6.5, helperDailyGain: 0.7 };
      var cpGain = effectiveRole === ROLE_TYPES.CRAFTER
        ? cpGainCfg.crafterDailyGain * (1 + wv.stats.dexterity * 0.05) * workMult
        : cpGainCfg.helperDailyGain * workMult;
      if (effectiveRole === ROLE_TYPES.CRAFTER && workOnStorage(state, wv, cpGain)) {
        wv.fatigue = clamp(wv.fatigue + Spec.survival.fatigueGainPerWork * getTraitMult(wv, 'fatigueGainMult', 1.0), 0, 100);
        continue;
      }

      var out = roleSpec ? roleSpec.output : {};
      var ecoForageMult = state.ecosystem ? computeEcoYieldMult(state.ecosystem.forage) : 1.0;
      var ecoForestMult = state.ecosystem ? computeEcoYieldMult(state.ecosystem.forest) : 1.0;
      var purityWorkMult = (state.hygiene && state.hygiene.waterPurity < 45) ? 0.85 : 1.0;
      var primaryResMap = {
        FORAGER: 'food',
        WATER_BEARER: 'water',
        WOODCUTTER: 'wood',
        MINER: 'stone'
      };
      var primaryKey = primaryResMap[effectiveRole] || null;
      if (primaryKey && (state.resources[primaryKey] || 0) >= getStorageCapacity(state, primaryKey)) {
        if (getMostDamagedStorage(state) && repairDamagedStorages(state, wv)) {
          wv.fatigue = clamp(wv.fatigue + Spec.survival.fatigueGainPerWork * 0.75 * getTraitMult(wv, 'fatigueGainMult', 1.0), 0, 100);
          wv.activity = 'REPAIR_STORAGE';
        } else if (dir === WORK_DIRECTIVES.AUTO && wv.fatigue < 55) {
          addTechWork(state, state.priorityBranch, 0.35 * (1 + wv.stats.dexterity * 0.05) * workMult);
          wv.fatigue = clamp(wv.fatigue + Spec.survival.fatigueGainPerWork * 0.55 * getTraitMult(wv, 'fatigueGainMult', 1.0), 0, 100);
          wv.activity = 'STORAGE_FULL';
        } else {
          wv.fatigue = clamp(wv.fatigue - 8, 0, 100);
          wv.activity = 'STORAGE_FULL';
        }
        continue;
      }
      if (out.food) {
        addResource(state, 'food', out.food * (1 + wv.stats.dexterity * 0.06) * harvestMult * palaceFoodWaterBonus * techGatherBonus * workMult * ecoForageMult * purityWorkMult * getEquipMult(wv, 'foodMult') * getTraitMult(wv, 'gatherMult', 1.0));
        if (state.ecosystem) state.ecosystem.forage = clamp(state.ecosystem.forage - ((Spec.vNext4 && Spec.vNext4.ecosystem.depletionHarvestCost.forage) || 2.2) * 0.65, 0, 100);
      }
      if (out.water) addResource(state, 'water', out.water * (1 + wv.stats.dexterity * 0.06) * harvestMult * palaceFoodWaterBonus * weather.waterYieldMult * workMult * purityWorkMult * getEquipMult(wv, 'waterMult'));
      if (out.wood) {
        addResource(state, 'wood', out.wood * (1 + wv.stats.strength * 0.06) * techGatherBonus * workMult * ecoForestMult * getEquipMult(wv, 'woodMult'));
        if (state.ecosystem) state.ecosystem.forest = clamp(state.ecosystem.forest - ((Spec.vNext4 && Spec.vNext4.ecosystem.depletionHarvestCost.wood) || 2.4) * 0.65, 0, 100);
      }
      if (out.stone) addResource(state, 'stone', out.stone * (1 + wv.stats.strength * 0.06) * techGatherBonus * workMult * getEquipMult(wv, 'stoneMult'));
      if (out.fiber) addResource(state, 'fiber', out.fiber * workMult);
      if (out.herb) addResource(state, 'herb', out.herb * workMult);
      if (out.hide) addResource(state, 'hide', out.hide * workMult);
      var repairedThisTurn = false;
      if (out.techWork) {
        var earlyTechMult = (state.earlyMilestones && (!state.earlyMilestones.fireLit || !state.earlyMilestones.shelterBuilt)) ? 0.55 : 1.0;
        if (effectiveRole === ROLE_TYPES.BUILDER && getMostDamagedStorage(state)) {
          repairedThisTurn = repairDamagedStorages(state, wv);
          addTechWork(state, state.priorityBranch, out.techWork * 0.5 * earlyTechMult * (1 + wv.stats.dexterity * 0.07) * workMult);
        } else {
          addTechWork(state, state.priorityBranch, out.techWork * earlyTechMult * (1 + wv.stats.dexterity * 0.07) * workMult);
        }
      }
      state.craftPower = clamp((state.craftPower === undefined ? 10 : state.craftPower) + cpGain, 0, 100);
      if (out.stressRelief) peacekeeperCount += 1 + getEffectiveCharisma(state, wv) * 0.05;

      var distFatigueMult = (state.ecosystem && effectiveRole === ROLE_TYPES.WOODCUTTER)
        ? computeEcoDistanceFatigueMult(state.ecosystem.forest)
        : ((state.ecosystem && effectiveRole === ROLE_TYPES.FORAGER) ? computeEcoDistanceFatigueMult(state.ecosystem.forage) : 1.0);
      wv.fatigue = clamp(wv.fatigue + Spec.survival.fatigueGainPerWork * distFatigueMult * getTraitMult(wv, 'fatigueGainMult', 1.0), 0, 100);
      tryAutonomousCrafting(state, wv, rng);
      if (wv.activity !== 'CRAFT') {
        if (repairedThisTurn) {
          wv.activity = 'REPAIR_STORAGE';
        } else {
          var roleActivityMap = {
            FORAGER: 'FORAGE_FOOD',
            WATER_BEARER: 'FETCH_WATER',
            WOODCUTTER: 'CHOP_WOOD',
            MINER: 'MINE_STONE',
            BUILDER: 'BUILD_TECH',
            CRAFTER: 'CRAFT_ITEM',
            PEACEKEEPER: 'PATROL',
            UNASSIGNED: 'IDLE'
          };
          wv.activity = roleActivityMap[effectiveRole] || 'WORK';
        }
      }
    }

    // v2.11: 문명인 야생 적응기 — 첫 불 피우기 / 첫 임시 거처 / 서툰 실수
    handleEarlyFireStruggle(state, rng);
    handleEarlyShelterStruggle(state, rng);
    handleEarlyClumsyMishap(state, rng);
    handleAutonomousItemUsage(state, rng);

    // 치안관 효과 적용
    if (peacekeeperCount > 0) {
      for (var pk = 0; pk < alive.length; pk++) {
        if (!alive[pk].alive) continue;
        applyStressDelta(alive[pk], -Spec.roles.PEACEKEEPER.output.stressRelief * peacekeeperCount * 0.4, 1.0);
        alive[pk].faith = clamp(alive[pk].faith + Spec.roles.PEACEKEEPER.output.faithGain * peacekeeperCount * 0.4, 0, 100);
      }
    }

    // 신앙 권능 회복 및 신앙 붕괴 체크
    var stillAlive = getAliveVillagers(state);
    var avgFaith = 0;
    for (var af = 0; af < stillAlive.length; af++) avgFaith += stillAlive[af].faith;
    avgFaith = stillAlive.length > 0 ? avgFaith / stillAlive.length : 0;
    state.divinePower = clamp(state.divinePower + Spec.survival.divinePowerBaseRecovery + avgFaith * Spec.survival.divinePowerFaithFactor, 0, 100);

    if (avgFaith <= Spec.rebellion.collapseLowFaithThreshold) {
      state.lowFaithDays += 1;
      if (state.lowFaithDays >= Spec.rebellion.collapseLowFaithDays) {
        triggerEnding(state, ENDING_TYPES.ENDING_CIVIL_WAR_COLLAPSE, '신의 권위가 완전히 무너졌습니다.');
        clampAllState(state);
        return state;
      }
    } else {
      state.lowFaithDays = 0;
    }

    if (stillAlive.length < Spec.rebellion.minSurvivorsForGame) {
      triggerEnding(state, ENDING_TYPES.ENDING_CIVIL_WAR_COLLAPSE, '생존자가 거의 남지 않았습니다.');
      clampAllState(state);
      return state;
    }

    // vNext 4: 자원 신선도/부패·연쇄 반응, 생태계·1차 산업
    handlePreservationAndCascade(state, rng);

    // v2.8: 왕궁 2단계+ 건설 강행 시 탈출파·반항파 일일 긴장 누적 및 사보타주
    if (state.priorityBranch === TECH_BRANCHES.PALACE && state.tech.PALACE && state.tech.PALACE.stage >= 2 && !state.tech.PALACE.completed) {
      var pStageNum = state.tech.PALACE.stage;
      var pDailyStress = pStageNum >= 3 ? 3.0 : 1.5;
      var pDailyFaith = pStageNum >= 3 ? 1.5 : 1.0;
      var sabCandidates = [];
      for (var pv = 0; pv < stillAlive.length; pv++) {
        var pm = stillAlive[pv];
        if (pm.tribe === TRIBE_TYPES.REBEL_TRIBE || pm.lifeStage === LIFE_STAGES.CHILD || pm.isFeral) continue;
        if (pm.faction === FACTION_TYPES.ESCAPIST || pm.disposition === DISPOSITION_TYPES.ESCAPIST || pm.disposition === DISPOSITION_TYPES.REBELLIOUS || pm.faction === FACTION_TYPES.RESISTANCE) {
          applyStressDelta(pm, pDailyStress, 1.0);
          pm.faith = clamp(pm.faith - pDailyFaith, 0, 100);
          if (pm.stress >= 45) pm.lastGrievance = '왕궁 강행 반발';
          if (pm.stress >= 68) sabCandidates.push(pm);
        }
      }
      if (sabCandidates.length > 0 && state.tech.PALACE.workProgress >= 20 && rng() < 0.08) {
        var sab = pickOne(rng, sabCandidates);
        state.tech.PALACE.workProgress = Math.max(0, state.tech.PALACE.workProgress - 12);
        addLog(state, 'SABOTAGE', '🔥 ' + josa(sab.name, '이/가') + ' 왕궁 건설 현장에 반발해 공정을 방해했습니다! (-12)', ZONES.HIGHLAND);
        recordThought(state, sab, 'THOUGHT', '이 돌덩이보다 바다로 떠날 길이 먼저다!', 'ANGRY');
      }
    }
    handleEcosystemAndPrimaryIndustry(state, rng);

    // 전염병 진행 및 확산
    handleDiseaseAndEpidemic(state, rng);
    updateDiseaseOutbreaks(state);

    // 사망 처리 -> 장례/식인 이벤트 즉시 발동
    if (diedThisTick && diedThisTick.v.alive) {
      killVillager(state, diedThisTick.v, diedThisTick.cause, rng);
      if (state.civilWar.active && state.phase !== GAME_PHASES.ENDED) {
        var cwAlive1 = getAliveVillagers(state);
        var cwReb1 = cwAlive1.filter(function (v) { return v.lifeStage !== LIFE_STAGES.CHILD && v.faction === FACTION_TYPES.RESISTANCE; }).length;
        var cwLoy1 = cwAlive1.filter(function (v) { return v.lifeStage !== LIFE_STAGES.CHILD && v.faction !== FACTION_TYPES.RESISTANCE; }).length;
        if (cwReb1 === 0) {
          state.civilWar.active = false;
          state.lastCombat = null;
          state.resistanceWeaponProgress = 0;
          for (var c1 = 0; c1 < cwAlive1.length; c1++) cwAlive1[c1].combatTargetId = null;
          addLog(state, 'CIVIL_WAR', '반란군이 진압되었습니다.', state.mainCampZone);
        } else if (cwLoy1 === 0) {
          triggerEnding(state, ENDING_TYPES.ENDING_CIVIL_WAR_COLLAPSE, '신의 추종자들이 모두 쓰러졌습니다.');
        }
      }
      clampAllState(state);
      return state;
    }
    for (var dc = 0; dc < stillAlive.length; dc++) {
      if (stillAlive[dc].health < -stillAlive[dc].stats.willpower) {
        killVillager(state, stillAlive[dc], stillAlive[dc].lastDamageCause || '체력 고갈', rng);
        if (state.civilWar.active && state.phase !== GAME_PHASES.ENDED) {
          var cwAlive2 = getAliveVillagers(state);
          var cwReb2 = cwAlive2.filter(function (v) { return v.lifeStage !== LIFE_STAGES.CHILD && v.faction === FACTION_TYPES.RESISTANCE; }).length;
          var cwLoy2 = cwAlive2.filter(function (v) { return v.lifeStage !== LIFE_STAGES.CHILD && v.faction !== FACTION_TYPES.RESISTANCE; }).length;
          if (cwReb2 === 0) {
            state.civilWar.active = false;
            state.lastCombat = null;
            state.resistanceWeaponProgress = 0;
            for (var c2 = 0; c2 < cwAlive2.length; c2++) cwAlive2[c2].combatTargetId = null;
            addLog(state, 'CIVIL_WAR', '반란군이 진압되었습니다.', state.mainCampZone);
          } else if (cwLoy2 === 0) {
            triggerEnding(state, ENDING_TYPES.ENDING_CIVIL_WAR_COLLAPSE, '신의 추종자들이 모두 쓰러졌습니다.');
          }
        }
        clampAllState(state);
        return state;
      }
    }

    checkCriticalWarnings(state);

    if (state.phase === GAME_PHASES.ENDED) {
      clampAllState(state);
      return state;
    }

    handleAbnormalCastaways(state, rng);
    handleIdeologyAndContagion(state, rng);
    handleRebelTribe(state, rng);
    handleRebellionAndCivilWar(state, rng);
    if (state.phase === GAME_PHASES.ENDED || state.phase === GAME_PHASES.PAUSED_FUNERAL) {
      clampAllState(state);
      return state;
    }

    resolveIncident(state, rng);
    checkCriticalWarnings(state);

    // 단계별 랜덤 의제 투표 상정 (테크 필수 의제·독립 부족 외교·일부일처제 우선 상정; 전염병 긴급 의제 제외)
    if (state.phase === GAME_PHASES.PLAYING && !state.activeVote && state.day >= state.nextVoteDay) {
      var pickedAgenda = null;
      var cPolicy = state.castawayPolicy || 'OPEN';
      var cRep = state.castawayReputation === undefined ? 65 : state.castawayReputation;
      var cTh = (Spec.vNext4 && Spec.vNext4.castawaySystem && Spec.vNext4.castawaySystem.closedPolicyThreshold) || 40;
      var hasClashingCastaway = state.regime === REGIME_TYPES.AUTOCRACY && getAliveVillagers(state).some(function (v) {
        return v.isCastaway && !v.exiled && v.faction !== FACTION_TYPES.RESISTANCE && (v.castawayClashCount || 0) >= 1;
      });
      if (hasClashingCastaway
        && (state.agendaCooldowns.agenda_exile_agitator || 0) <= state.day
        && AGENDA_MAP.agenda_exile_agitator) {
        pickedAgenda = AGENDA_MAP.agenda_exile_agitator;
      }
      if (!pickedAgenda && ((cPolicy === 'OPEN' && cRep <= cTh) || (cPolicy === 'CLOSED' && getAliveVillagers(state).length <= 6))
        && (state.agendaCooldowns.agenda_castaway_policy || 0) <= state.day
        && AGENDA_MAP.agenda_castaway_policy) {
        pickedAgenda = AGENDA_MAP.agenda_castaway_policy;
      }
      if (!pickedAgenda && state.rebelTribe && state.rebelTribe.founded
        && (state.agendaCooldowns.agenda_rebel_diplomacy || 0) <= state.day
        && AGENDA_MAP.agenda_rebel_diplomacy) {
        pickedAgenda = AGENDA_MAP.agenda_rebel_diplomacy;
      }
      var priTree = Spec.techTrees[state.priorityBranch];
      var priState = state.tech[state.priorityBranch];
      if (!pickedAgenda && priTree && priState && !priState.completed) {
        var priStage = priTree.stages[priState.stage];
        if (priStage && priStage.requiredAgendaId && !isTechStageGateMet(state, priStage) && AGENDA_MAP[priStage.requiredAgendaId]) {
          var reqAg = AGENDA_MAP[priStage.requiredAgendaId];
          var reqStageIdx = reqAg.stageGroup ? STAGE_ORDER.indexOf(reqAg.stageGroup) : 0;
          var curStageIdxNow = STAGE_ORDER.indexOf(state.civStage);
          if (curStageIdxNow >= reqStageIdx && (state.agendaCooldowns[priStage.requiredAgendaId] || 0) <= state.day && (priState.stage >= 1 || priState.workProgress >= priStage.workRequired * 0.4)) {
            pickedAgenda = reqAg;
          }
        }
      }
      if (!pickedAgenda && (state.marriageLaw || 'OPEN') === 'OPEN' && state.civStage !== CIVILIZATION_STAGES.SURVIVAL_DAWN
        && (state.agendaCooldowns.agenda_monogamy_law || 0) <= state.day
        && countPolygamousOrMultiCrush(state) >= (Spec.relationship.polygamyTriggerCount || 2)
        && AGENDA_MAP.agenda_monogamy_law) {
        pickedAgenda = AGENDA_MAP.agenda_monogamy_law;
      }
      // 파퓰리즘 성향 독재자는 민심이 크게 흔들릴 때 완화책을 의제로 올린다.
      // 현재 능력치 계약에 지능 항목이 없어 덱스터리티를 판단력의 대리 지표로 사용한다.
      if (!pickedAgenda && state.regime === REGIME_TYPES.AUTOCRACY && state.leaderId) {
        var popCfg = (Spec.vNext4 && Spec.vNext4.charismaIsolation) || {};
        var popLeader = getVillagerById(state, state.leaderId);
        var dissatisfiedCount = getAliveVillagers(state).filter(function (v) {
          return v.lifeStage !== LIFE_STAGES.CHILD && v.id !== state.leaderId && (v.stress >= 45 || v.faith <= 40);
        }).length;
        var minDissent = popCfg.populistAgendaMinDissent || 3;
        var popLeaderHasHighJudgment = popLeader && popLeader.stats
          && popLeader.stats.dexterity >= (popCfg.highJudgmentDexterityThreshold || 14);
        var popAgendaId = popLeaderHasHighJudgment && state.resources.water < 25 && AGENDA_MAP.agenda_water_source
          ? 'agenda_water_source' : 'agenda_food_ration';
        if (state.day >= (popCfg.populistAgendaMinDay || 6) && popLeader
          && dissatisfiedCount >= minDissent && AGENDA_MAP[popAgendaId]
          && (state.agendaCooldowns[popAgendaId] || 0) <= state.day) {
          pickedAgenda = AGENDA_MAP[popAgendaId];
        }
      }
      if (!pickedAgenda) {
        var stSpec = Spec.civilizationStages[state.civStage];
        var poolIds = stSpec ? stSpec.agendaIds.slice() : Spec.civilizationStages.SURVIVAL_DAWN.agendaIds.slice();
        if (state.endlessMode) {
          Spec.vNext.postEnding.repeatableAgendaIds.forEach(function (rid) { if (poolIds.indexOf(rid) === -1) poolIds.push(rid); });
        }
        var avail = [];
        var eligibleExileAdults = getAliveVillagers(state).filter(function (v) {
          return !v.exiled;
        }).length;
        var canExileVote = eligibleExileAdults >= 3 && Boolean(pickExileTarget(state));
        for (var ap = 0; ap < poolIds.length; ap++) {
          var aid = poolIds[ap];
          if (aid === 'agenda_exile_agitator' && !canExileVote) continue;
          if ((state.agendaCooldowns[aid] || 0) <= state.day && AGENDA_MAP[aid]) avail.push(AGENDA_MAP[aid]);
        }
        if (avail.length === 0) {
          for (var ap2 = 0; ap2 < poolIds.length; ap2++) {
            var aid2 = poolIds[ap2];
            if (aid2 === 'agenda_exile_agitator' && !canExileVote) continue;
            if (AGENDA_MAP[aid2]) avail.push(AGENDA_MAP[aid2]);
          }
        }
        if (avail.length > 0) {
          var repW = (Spec.votingRules && Spec.votingRules.repeatPenaltyWeight) || 0.2;
          var proposedSet = Array.isArray(state.proposedAgendas) ? state.proposedAgendas : [];
          var totalW = 0;
          var weights = avail.map(function (ag) {
            var w = proposedSet.indexOf(ag.id) !== -1 ? repW : 1.0;
            totalW += w;
            return w;
          });
          var roll = rng() * totalW;
          pickedAgenda = avail[avail.length - 1];
          for (var pw = 0; pw < avail.length; pw++) {
            roll -= weights[pw];
            if (roll <= 0) { pickedAgenda = avail[pw]; break; }
          }
        }
      }
      if (pickedAgenda) {
        state.agendaCooldowns[pickedAgenda.id] = state.day + Spec.votingRules.agendaCooldownDays;
        state.nextVoteDay = state.day + regimeSpec.voteIntervalDays;
        openVoteForAgenda(state, pickedAgenda, false);
      }
    }

    // 귀순 요청 및 의제·장례·종료가 없는 틱에만 출산 대기(PAUSED_BIRTH)를 열어 출산 스팸으로 의제가 막히지 않도록 방지
    if (state.phase === GAME_PHASES.PLAYING && !state.activeVote) {
      handleDefectorReturnRequest(state, rng);
    }
    if (state.phase === GAME_PHASES.PLAYING && !state.activeVote) {
      handleRelationshipsAndBirth(state, rng);
    }

    if (!state.endlessMode && state.day >= INVARIANTS.MAX_DAYS && state.phase !== GAME_PHASES.ENDED) {
      if (getAliveVillagers(state).length >= 1 && !state.civilWar.active) {
        var legend = computeSurvivalLegendEpilogue(state);
        state.endingLegend = legend;
        triggerEnding(state, ENDING_TYPES.ENDING_SURVIVAL_LEGEND, legend.title + ' — ' + legend.subtitle);
      } else {
        triggerEnding(state, ENDING_TYPES.ENDING_CIVIL_WAR_COLLAPSE, '제한 시간(120일) 내에 탈출 또는 왕궁 완공에 실패했습니다.');
      }
    }

    if (state.day === 1 || state.day % 5 === 0) {
      recordDailySnapshot(state);
    }

    if (state.phase === GAME_PHASES.PLAYING) {
      assignAmbientSituationalSpeech(state);
    }

    clampAllState(state);
    return state;
  }

  /**
   * 순수 결정론적 리듀서
   * @param {State} state
   * @param {Action} action
   * @param {function(): number} rng
   * @returns {State}
   */
  function dispatch(state, action, rng) {
    var r = safeRng(rng);
    if (!action || !action.type) return state;

    if (action.type === ACTION_TYPES.RESTART) {
      var nextRegime = (action.payload && action.payload.regime) || (state && state.regime) || REGIME_TYPES.DEMOCRACY;
      return createInitialState(nextRegime, r);
    }

    var next = cloneState(state);
    var payload = action.payload || {};

    switch (action.type) {
      case ACTION_TYPES.SELECT_REGIME: {
        if (!REGIME_TYPES[payload.regime]) break;
        if (next.phase === GAME_PHASES.REGIME_SELECT && typeof payload.maleCount === 'number') {
          next = createInitialState(payload.regime, r, { maleCount: payload.maleCount });
          next.phase = GAME_PHASES.PLAYING;
          addLog(next, 'REGIME', Spec.regimes[next.regime].label + ' 체제가 선택되었습니다.', next.mainCampZone);
          break;
        }
        next.regime = payload.regime;
        updatePoliticalLeadership(next);
        if (next.phase === GAME_PHASES.REGIME_SELECT) {
          next.phase = GAME_PHASES.PLAYING;
        }
        addLog(next, 'REGIME', Spec.regimes[next.regime].label + ' 체제가 선택되었습니다.', next.mainCampZone);
        break;
      }

      case ACTION_TYPES.SET_SPEED: {
        if (Spec.timing.speedOptions.indexOf(payload.speed) !== -1) {
          next.speed = payload.speed;
        }
        break;
      }

      case ACTION_TYPES.PROPOSE_REGIME_REFORM: {
        if (!next.endlessMode) break;
        if (next.activeVote || !AGENDA_MAP.agenda_new_era_regime) break;
        if (next.day - (typeof next.lastRegimeReformDay === 'number' ? next.lastRegimeReformDay : -99) < Spec.vNext.postEnding.regimeReformCooldownDays) break;
        openVoteForAgenda(next, AGENDA_MAP.agenda_new_era_regime, false);
        addLog(next, 'REGIME_REFORM', '🏛 체제 개혁 의제가 상정되었습니다.', next.mainCampZone);
        break;
      }

      case ACTION_TYPES.RESOLVE_TIGER_HUNT: {
        if (!next.pendingTigerHunt) break;
        var huntMode = payload.mode === 'HIDE' ? 'HIDE' : 'HUNT_TOGETHER';
        resolveTigerHuntOutcome(next, huntMode, r);
        break;
      }

      case ACTION_TYPES.REBEL_DIPLOMACY: {
        if (!next.rebelTribe || !next.rebelTribe.founded) break;
        if (!DIPLOMACY_STATES[payload.mode]) break;
        applyRebelDiplomacy(next, payload.mode, r);
        break;
      }

      case ACTION_TYPES.REFORM_REGIME: {
        if (!next.endlessMode || !REGIME_TYPES[payload.regime] || payload.regime === next.regime) break;
        if (next.day - (typeof next.lastRegimeReformDay === 'number' ? next.lastRegimeReformDay : -99) < Spec.vNext.postEnding.regimeReformCooldownDays) break;
        var oldRegime = next.regime;
        next.regime = payload.regime;
        updatePoliticalLeadership(next);
        var affected = getAliveVillagers(next);
        for (var rg = 0; rg < affected.length; rg++) {
          var vReg = affected[rg];
          applyStressDelta(vReg, 6, 1);
          if (vReg.regimeAffinity && vReg.regimeAffinity !== payload.regime) vReg.faith = clamp(vReg.faith - 3, 0, 100);
          vReg.regimeAffinity = payload.regime;
        }
        next.lastRegimeReformDay = next.day;
        addLog(next, 'REGIME_REFORM', '🏛 새 시대 선포: ' + Spec.regimes[oldRegime].label + ' → ' + Spec.regimes[payload.regime].label, next.mainCampZone);
        break;
      }

      case ACTION_TYPES.SET_PRIORITY_BRANCH: {
        if (TECH_BRANCHES[payload.branch]) {
          next.priorityBranch = payload.branch;
          var aliveB = getAliveVillagers(next);
          for (var bi = 0; bi < aliveB.length; bi++) {
            if (aliveB[bi].role === ROLE_TYPES.BUILDER && aliveB[bi].faction !== FACTION_TYPES.RESISTANCE && !aliveB[bi].isFeral) {
              aliveB[bi].zone = resolveZoneForRole(next, ROLE_TYPES.BUILDER);
            }
          }
        }
        break;
      }

      case ACTION_TYPES.ASSIGN_ROLE: {
        var rv = getVillagerById(next, payload.villagerId);
        if (rv && rv.alive && ROLE_TYPES[payload.role]) {
          rv.role = payload.role;
          rv.daysUnassigned = 0;
          if (!rv.isFeral && rv.faction !== FACTION_TYPES.RESISTANCE) {
            rv.zone = resolveZoneForRole(next, rv.role);
            var rp = scatterInZone(r, rv.zone);
            rv.x = rp.x;
            rv.y = rp.y;
          }
        }
        break;
      }

      case ACTION_TYPES.SET_WORK_DIRECTIVE: {
        var newDir = payload.directive;
        if (!WORK_DIRECTIVES[newDir]) break;
        var dirLabelMap = {
          AUTO: '자율',
          SURVIVE: '생존 집중',
          WORK: '근무',
          REST: '휴식',
          FORAGE: '식량',
          WATER: '식수'
        };
        var defaultActMap = {
          FORAGER: 'FORAGE_FOOD',
          WATER_BEARER: 'FETCH_WATER',
          WOODCUTTER: 'CHOP_WOOD',
          MINER: 'MINE_STONE',
          BUILDER: 'BUILD_TECH',
          CRAFTER: 'CRAFT_ITEM',
          PEACEKEEPER: 'PATROL',
          UNASSIGNED: 'IDLE'
        };
        var targets = payload.all
          ? getAliveVillagers(next)
          : [getVillagerById(next, payload.villagerId)];
        for (var ti = 0; ti < targets.length; ti++) {
          var tvDir = targets[ti];
          if (!tvDir || !tvDir.alive || tvDir.lifeStage === LIFE_STAGES.CHILD || tvDir.isFeral || tvDir.faction === FACTION_TYPES.RESISTANCE) {
            continue;
          }
          tvDir.workDirective = newDir;
          if (newDir === WORK_DIRECTIVES.SURVIVE) {
            if (tvDir.hunger >= 30 || next.resources.food < 4) {
              tvDir.zone = ZONES.FOREST;
              tvDir.activity = 'FORAGE_FOOD';
            } else if (tvDir.thirst >= 30 || next.resources.water < 4) {
              tvDir.zone = next.mainCampZone;
              tvDir.activity = 'FETCH_WATER';
            } else {
              tvDir.zone = next.mainCampZone;
              tvDir.activity = 'REST';
            }
          } else if (newDir === WORK_DIRECTIVES.REST) {
            tvDir.zone = next.mainCampZone;
            tvDir.activity = 'REST';
          } else if (newDir === WORK_DIRECTIVES.FORAGE) {
            tvDir.zone = ZONES.FOREST;
            tvDir.activity = 'FORAGE_FOOD';
          } else if (newDir === WORK_DIRECTIVES.WATER) {
            tvDir.zone = next.mainCampZone;
            tvDir.activity = 'FETCH_WATER';
          } else {
            tvDir.zone = resolveZoneForRole(next, tvDir.role);
            tvDir.activity = defaultActMap[tvDir.role] || 'IDLE';
          }
          if (!payload.all && tvDir.health <= 20) {
            if (newDir === WORK_DIRECTIVES.SURVIVE) {
              addLog(next, 'ORDER', '🛡 ' + tvDir.name + ' 생존 집중 지시', tvDir.zone);
            } else if (newDir === WORK_DIRECTIVES.WORK) {
              addLog(next, 'ORDER', '⚒ ' + tvDir.name + ' 근무 강행 지시', tvDir.zone);
            }
          }
        }
        if (payload.all) {
          addLog(next, 'ORDER', '전체 행동 지침: ' + (dirLabelMap[newDir] || newDir), next.mainCampZone);
        }
        break;
      }

      case ACTION_TYPES.RENAME_VILLAGER: {
        var nv = getVillagerById(next, payload.villagerId);
        var cleanName = typeof payload.name === 'string' ? payload.name.trim().slice(0, 12) : '';
        if (nv && cleanName.length > 0) {
          var oldName = nv.name;
          nv.name = cleanName;
          if (oldName !== cleanName) {
            addLog(next, 'RENAME', '✏ ' + oldName + ' → ' + cleanName + ' 개명', nv.zone);
          }
        }
        break;
      }

      case ACTION_TYPES.GOD_ACTION: {
        var pSpec = Spec.godPowers[payload.powerId];
        if (!pSpec) break;
        if ((next.godPowerCooldowns[pSpec.id] || 0) > 0) break;
        if (next.divinePower < pSpec.cost) break;

        next.divinePower = clamp(next.divinePower - pSpec.cost, 0, 100);
        next.godPowerCooldowns[pSpec.id] = pSpec.cooldownDays;
        var aliveG = getAliveVillagers(next);
        if (pSpec.id === 'BLESS_HARVEST') {
          next.activeModifiers.blessHarvestDays = pSpec.durationDays;
          next.resources.food += pSpec.instantFood;
          next.resources.water += pSpec.instantWater;
        } else if (pSpec.id === 'MIRACLE_PROGRESS') {
          addTechWork(next, next.priorityBranch, pSpec.techWorkBonus);
          next.campfire = clamp(next.campfire + pSpec.campfireBonus, 0, 100);
        }
        for (var gv = 0; gv < aliveG.length; gv++) {
          var gp = aliveG[gv];
          if (pSpec.faithBonus) gp.faith = clamp(gp.faith + pSpec.faithBonus, 0, 100);
          if (pSpec.stressDelta) applyStressDelta(gp, pSpec.stressDelta, 1.0);
          if (pSpec.humanityGain) applyHumanityDelta(gp, pSpec.humanityGain, next);
          if (pSpec.rebellionRelief) {
            if (gp.rebellionStage === REBELLION_STAGES.AGITATION) gp.rebellionStage = REBELLION_STAGES.SABOTAGE;
            else if (gp.rebellionStage === REBELLION_STAGES.SABOTAGE) gp.rebellionStage = REBELLION_STAGES.NONE;
          }
        }
        addLog(next, 'GOD_POWER', pSpec.label + ' 발동!', next.mainCampZone);
        break;
      }

      case ACTION_TYPES.RESOLVE_VOTE: {
        if (!next.activeVote) break;
        var vote = next.activeVote;
        var agenda = AGENDA_MAP[vote.agendaId];
        if (!agenda) {
          next.activeVote = null;
          next.phase = next.civilWar.active ? GAME_PHASES.CIVIL_WAR : GAME_PHASES.PLAYING;
          break;
        }
        var chosenId = payload.optionId || vote.winningOptionId;
        var chosenOpt = null;
        for (var oi = 0; oi < agenda.options.length; oi++) {
          if (agenda.options[oi].id === chosenId) {
            chosenOpt = agenda.options[oi];
            break;
          }
        }
        if (!chosenOpt) chosenOpt = agenda.options[0];

        var isOverride = chosenOpt.id !== vote.winningOptionId;
        var regimeSpec = Spec.regimes[next.regime];
        var vr = Spec.votingRules;

        var winTally = null;
        var chosenTally = null;
        for (var ti2 = 0; ti2 < vote.tallies.length; ti2++) {
          if (vote.tallies[ti2].optionId === vote.winningOptionId) winTally = vote.tallies[ti2];
          if (vote.tallies[ti2].optionId === chosenOpt.id) chosenTally = vote.tallies[ti2];
        }

        if (isOverride) {
          next.totalOverrides += 1;
          next.overrideHistoryDays.push(next.day);
          next.overrideHistoryDays = next.overrideHistoryDays.filter(function (d) {
            return next.day - d <= vr.tyrannyWindowDays;
          });
          var faithLoss = Math.round(vr.overrideBaseFaithLoss * regimeSpec.overridePenaltyMult * agenda.controversy);
          var stressGain = Math.round(vr.overrideBaseStressGain * regimeSpec.overridePenaltyMult * agenda.controversy);

          if (winTally) {
            for (var wi = 0; wi < winTally.voterIds.length; wi++) {
              var wp = getVillagerById(next, winTally.voterIds[wi]);
              if (!wp || !wp.alive) continue;
              wp.faith = clamp(wp.faith - faithLoss * getTraitMult(wp, 'overridePenaltyMult', 1.0), 0, 100);
              applyStressDelta(wp, stressGain * getTraitMult(wp, 'overrideStressMult', 1.0), 1.0);
              wp.lastGrievance = '신의 강제 번복';
              if (wp.id === next.leaderId && regimeSpec.leaderOverrideExtraStress > 0) {
                applyStressDelta(wp, regimeSpec.leaderOverrideExtraStress, 1.0);
                wp.faith = clamp(wp.faith - regimeSpec.leaderOverrideExtraFaithLoss, 0, 100);
                wp.lastGrievance = '신의 강제 번복';
              }
              if (next.representativeIds.indexOf(wp.id) !== -1 && regimeSpec.repOverrideExtraFaithLoss > 0) {
                wp.faith = clamp(wp.faith - regimeSpec.repOverrideExtraFaithLoss, 0, 100);
              }
            }
          }
          if (chosenTally) {
            for (var ci = 0; ci < chosenTally.voterIds.length; ci++) {
              var cp = getVillagerById(next, chosenTally.voterIds[ci]);
              if (!cp || !cp.alive) continue;
              cp.faith = clamp(cp.faith + vr.overrideSupporterFaithGain, 0, 100);
              applyStressDelta(cp, -vr.overrideSupporterStressRelief, 1.0);
            }
          }
          if (next.overrideHistoryDays.length >= vr.tyrannyStackThreshold) {
            var stacks = next.overrideHistoryDays.length - 1;
            var allAlive = getAliveVillagers(next);
            for (var ts = 0; ts < allAlive.length; ts++) {
              applyStressDelta(allAlive[ts], vr.tyrannyExtraStressPerStack * stacks, 1.0);
              allAlive[ts].faith = clamp(allAlive[ts].faith - vr.tyrannyExtraFaithLossPerStack * stacks, 0, 100);
              allAlive[ts].lastGrievance = '신의 강제 번복';
            }
          }
          addLog(next, 'OVERRIDE', '[강제 번복] ' + agenda.title + ' → ' + chosenOpt.label, next.mainCampZone);
        } else {
          // 소수파 불만 누적 (+ 독재/공화정 가중 표결로 과반 인원의 뜻을 꺾었을 때 추가 반발)
          var chosenHeadcount = chosenTally ? chosenTally.voterIds.length : 0;
          var losingHeadcount = 0;
          for (var hc = 0; hc < vote.tallies.length; hc++) {
            if (vote.tallies[hc].optionId !== chosenOpt.id) losingHeadcount += vote.tallies[hc].voterIds.length;
          }
          var unilateralOverrule = (next.regime === REGIME_TYPES.AUTOCRACY || next.regime === REGIME_TYPES.REPUBLIC) && losingHeadcount > chosenHeadcount;
          for (var mt = 0; mt < vote.tallies.length; mt++) {
            if (vote.tallies[mt].optionId === chosenOpt.id) continue;
            for (var mv = 0; mv < vote.tallies[mt].voterIds.length; mv++) {
              var mp = getVillagerById(next, vote.tallies[mt].voterIds[mv]);
              if (!mp || !mp.alive) continue;
              applyStressDelta(mp, vr.minorityBaseStressGain * regimeSpec.minorityStressMult * agenda.controversy * getConflictIntensity(next), 1.0);
              if (unilateralOverrule) {
                applyStressDelta(mp, (vr.unilateralMajorityStress || 6) * agenda.controversy, 1.0);
                mp.faith = clamp(mp.faith - (vr.unilateralMajorityFaithLoss || 5) * agenda.controversy, 0, 100);
                mp.lastGrievance = next.regime === REGIME_TYPES.AUTOCRACY ? '독재자의 일방적 강행' : '의회의 일방적 강행';
              } else if (mp.stress >= 40) {
                mp.lastGrievance = '투표 결과 불만';
              }
            }
          }
          addLog(next, 'VOTE', '[투표 가결] ' + agenda.title + ' → ' + chosenOpt.label, next.mainCampZone);
        }

        if (!Array.isArray(next.proposedAgendas)) next.proposedAgendas = [];
        if (!next.passedAgendaOptions) next.passedAgendaOptions = {};
        if (next.proposedAgendas.indexOf(agenda.id) === -1) next.proposedAgendas.push(agenda.id);
        next.passedAgendaOptions[agenda.id] = chosenOpt.id;
        if (agenda.id === 'agenda_monogamy_law' && chosenOpt.effects && chosenOpt.effects.setMarriageLaw === 'OPEN') {
          next.agendaCooldowns.agenda_monogamy_law = next.day + (vr.monogamyRejectCooldownDays || 28);
        }

        // 각 투표 참여 주민의 voteHistory 기록 (최근 6건)
        for (var vht = 0; vht < vote.tallies.length; vht++) {
          var vOptId = vote.tallies[vht].optionId;
          var vOptObj = agenda.options.find(function (oo) { return oo.id === vOptId; });
          var vOptLbl = vOptObj ? vOptObj.label : vOptId;
          var vIds = vote.tallies[vht].voterIds || [];
          for (var vhi = 0; vhi < vIds.length; vhi++) {
            var voter = getVillagerById(next, vIds[vhi]);
            if (!voter) continue;
            if (!Array.isArray(voter.voteHistory)) voter.voteHistory = [];
            voter.voteHistory.push({ day: next.day, agendaId: agenda.id, title: agenda.title, optionId: vOptId, optionLabel: vOptLbl });
            if (voter.voteHistory.length > 6) voter.voteHistory.shift();
          }
        }
        var pendingFuneralBeforeEffects = next.pendingFuneral;
        applyAgendaEffects(next, chosenOpt, r, vote.targetVillagerId);
        if (agenda.id === 'agenda_defector_return') {
          applyDefectorReturnDecision(next, chosenOpt.id === 'accept_defector', r);
        }
        // 의제 게이트가 새로 열렸을 때 이미 찬 작업량/자원 즉시 완공 체크
        addTechWork(next, TECH_BRANCHES.RAFT, 0);
        addTechWork(next, TECH_BRANCHES.PALACE, 0);
        if (next.activeVote === vote) next.activeVote = null;
        if (next.pendingFuneral === pendingFuneralBeforeEffects) next.pendingFuneral = null;
        if (next.phase !== GAME_PHASES.ENDED && !next.activeVote) {
          next.phase = next.civilWar.active ? GAME_PHASES.CIVIL_WAR : GAME_PHASES.PLAYING;
        }
        break;
      }

      case ACTION_TYPES.RESOLVE_BIRTH: {
        if (!next.pendingBirth) break;
        var pb = next.pendingBirth;
        var selected = [];
        if (Array.isArray(payload.selectedTraitIds)) {
          for (var st = 0; st < payload.selectedTraitIds.length; st++) {
            var tid = payload.selectedTraitIds[st];
            if (pb.candidateTraitIds.indexOf(tid) !== -1 && selected.indexOf(tid) === -1) {
              selected.push(tid);
            }
          }
        }
        var risk = computeGreedRisk(selected.length);
        var sideEffects = [];
        if (risk.maxSideEffects > 0 && r() < risk.sideEffectChance) {
          var sePool = Spec.genetics.sideEffectTraits.filter(function (trait) { return trait.id !== 'TIGER_SCAR'; });
          var seCount = risk.maxSideEffects === 2 && r() < 0.55 ? 2 : 1;
          for (var sc = 0; sc < seCount && sePool.length > 0; sc++) {
            var sePicked = pickOne(r, sePool);
            sePool.splice(sePool.indexOf(sePicked), 1);
            sideEffects.push(sePicked.id);
          }
        }

        var sources = pb.candidateTraitSources || {};
        var inherited = [];
        for (var inh = 0; inh < selected.length; inh++) {
          var inhId = selected[inh];
          var inhChance = getTraitInheritanceChance(sources[inhId] || 'MUTATION');
          if (inhChance >= 1 || r() < inhChance) inherited.push(inhId);
        }

        var parentA = getVillagerById(next, pb.parentAId);
        var parentB = getVillagerById(next, pb.parentBId);
        var gen = Math.max(parentA ? parentA.generation : 1, parentB ? parentB.generation : 1) + 1;
        var inheritedIdeology = ((parentA ? parentA.ideology || 0 : 0) + (parentB ? parentB.ideology || 0 : 0)) / (parentA && parentB ? 2 : 1);
        var babyName = (typeof payload.name === 'string' && payload.name.trim().length > 0)
          ? payload.name.trim().slice(0, 12)
          : pb.suggestedName;

        var baby = createVillager(next, {
          sex: pb.sex,
          name: babyName,
          age: 0,
          generation: gen,
          ideology: clamp(inheritedIdeology + (r() - 0.5) * 20, -100, 100),
          zone: next.mainCampZone,
          role: ROLE_TYPES.UNASSIGNED,
          traits: inherited,
          sideEffects: sideEffects,
          parentAId: pb.parentAId,
          parentBId: pb.parentBId
        }, r);
        next.villagers.push(baby);
        assignRebelChildren(next, r);
        if (parentA && !Array.isArray(parentA.childIds)) parentA.childIds = [];
        if (parentB && !Array.isArray(parentB.childIds)) parentB.childIds = [];
        if (parentA && parentA.childIds.indexOf(baby.id) === -1) parentA.childIds.push(baby.id);
        if (parentB && parentB.childIds.indexOf(baby.id) === -1) parentB.childIds.push(baby.id);
        baby.inheritedTraits = { selected: selected.slice(), inherited: inherited.slice(), risks: sideEffects.slice(), sources: sources };
        initRelationshipsFor(next, baby, r);
        if (parentA) {
          baby.relationships[parentA.id] = 60;
          parentA.relationships[baby.id] = 60;
        }
        if (parentB) {
          baby.relationships[parentB.id] = 60;
          parentB.relationships[baby.id] = 60;
        }
        next.totalBirths += 1;
        next.pendingBirth = null;
        next.phase = next.civilWar.active ? GAME_PHASES.CIVIL_WAR : GAME_PHASES.PLAYING;
        var parentLabel = (parentA && parentB) ? (parentA.name + ' ♥ ' + parentB.name + '의 ') : '';
        var birthTags = [];
        if (inherited.length > 0) {
          var inhLabels = inherited.map(function (id) { return (TRAIT_MAP[id] && TRAIT_MAP[id].label) || id; });
          birthTags.push(inhLabels.join(', '));
        }
        if (sideEffects.length > 0) {
          var seMap = {};
          Spec.genetics.sideEffectTraits.forEach(function (t) { seMap[t.id] = t.label; });
          var seLabels = sideEffects.map(function (id) { return seMap[id] || id; });
          birthTags.push('부작용: ' + seLabels.join(', '));
        }
        addLog(next, 'BIRTH', '👶 ' + parentLabel + baby.generation + '세 [' + baby.name + '] 탄생!' + (birthTags.length > 0 ? (' (' + birthTags.join(' · ') + ')') : ''), next.mainCampZone);
        break;
      }

      case ACTION_TYPES.CONTINUE_ENDLESS: {
        if (next.phase !== GAME_PHASES.ENDED) break;
        if (Spec.endlessMode.allowContinueFrom.indexOf(next.ending) === -1) break;
        if (payload.departEscapists && next.ending === ENDING_TYPES.ENDING_RAFT_ESCAPE) {
          var aliveE = getAliveVillagers(next);
          var escapists = aliveE.filter(function (v) { return v.faction === FACTION_TYPES.ESCAPIST; });
          if (aliveE.length - escapists.length >= 2) {
            for (var ei = 0; ei < escapists.length; ei++) {
              escapists[ei].alive = false;
              escapists[ei].exiled = true;
              escapists[ei].activity = 'DEPARTED';
            }
          }
        }
        next.endlessMode = true;
        next.ending = null;
        next.endingReason = null;
        next.pendingNewEraRegime = true;
        next.phase = next.civilWar.active ? GAME_PHASES.CIVIL_WAR : GAME_PHASES.PLAYING;
        next.speed = 1;
        addLog(next, 'ENDLESS', '엔딩 이후 계속 진행 모드가 시작되었습니다.', next.mainCampZone);
        if (!next.civilWar.active && AGENDA_MAP.agenda_new_era_regime) {
          openVoteForAgenda(next, AGENDA_MAP.agenda_new_era_regime, false);
        }
        break;
      }

      case ACTION_TYPES.LAUNCH_RAFT: {
        if (next.tech && next.tech.RAFT && next.tech.RAFT.completed) {
          if (payload.launch === false) {
            if (next.phase === GAME_PHASES.PAUSED_RAFT_LAUNCH) {
              next.phase = next.civilWar.active ? GAME_PHASES.CIVIL_WAR : GAME_PHASES.PLAYING;
            }
            addLog(next, 'TECH', '🏝 뗏목 출항을 보류했습니다. 원할 때 언제든 출항할 수 있습니다.', ZONES.COAST);
          } else {
            triggerEnding(next, ENDING_TYPES.ENDING_RAFT_ESCAPE, Spec.endings.ENDING_RAFT_ESCAPE.description, true);
          }
        }
        break;
      }

      case ACTION_TYPES.RESOLVE_DEFECTOR_RETURN: {
        if (next.pendingDefectorReturn) {
          applyDefectorReturnDecision(next, Boolean(payload.accept), r);
        }
        if (next.phase === GAME_PHASES.PAUSED_DEFECTOR) {
          next.phase = next.civilWar.active ? GAME_PHASES.CIVIL_WAR : GAME_PHASES.PLAYING;
        }
        break;
      }

      case ACTION_TYPES.GIVE_ITEM_FROM_VAULT: {
        var gv = getVillagerById(next, payload.villagerId);
        var gItem = payload.itemId;
        var gRec = RECIPE_MAP[gItem];
        if (gv && gv.alive && gv.tribe !== TRIBE_TYPES.REBEL_TRIBE && gRec && (next.craftedVault[gItem] || 0) >= 1) {
          if (gRec.slot) {
            if (!gv.equipment) gv.equipment = { tool: null, weapon: null, charm: null };
            var prevEq = gv.equipment[gRec.slot];
            removeFromCraftedVault(next, gItem, 1);
            if (prevEq) addToCraftedVault(next, prevEq, 1);
            gv.equipment[gRec.slot] = gItem;
            addLog(next, 'ITEM_USE', '📦 ' + gv.name + '에게 [' + gRec.label + ']을(를) 지급·장착했습니다.', gv.zone);
          } else {
            var hasStack = getInventoryItemQty(gv, gItem) > 0;
            if (hasStack || (gv.inventory && gv.inventory.length < INVARIANTS.MAX_INVENTORY_SLOTS)) {
              removeFromCraftedVault(next, gItem, 1);
              addItemToInventory(gv, gItem, 1);
              addLog(next, 'ITEM_USE', '📦 ' + gv.name + '에게 [' + gRec.label + ']을(를) 지급했습니다.', gv.zone);
            }
          }
        }
        break;
      }

      case ACTION_TYPES.STORE_ITEM_TO_VAULT: {
        var sv = getVillagerById(next, payload.villagerId);
        if (sv && sv.alive && getCraftedVaultCount(next) < getCraftedVaultCapacity(next)) {
          if (payload.fromSlot && sv.equipment && sv.equipment[payload.fromSlot]) {
            var unEq = sv.equipment[payload.fromSlot];
            if (addToCraftedVault(next, unEq, 1) > 0) {
              sv.equipment[payload.fromSlot] = null;
            }
          } else if (payload.itemId && getInventoryItemQty(sv, payload.itemId) > 0) {
            if (addToCraftedVault(next, payload.itemId, 1) > 0) {
              removeItemFromInventory(sv, payload.itemId, 1);
            }
          }
        }
        break;
      }

      case ACTION_TYPES.USE_VILLAGER_ITEM: {
        var uv = getVillagerById(next, payload.villagerId);
        if (uv && uv.alive && payload.itemId) {
          consumeItemForVillager(next, uv, payload.itemId, payload.source || 'AUTO');
        }
        break;
      }

      case ACTION_TYPES.TICK: {
        processTick(next, r);
        break;
      }

      default:
        break;
    }

    clampAllState(next);
    return next;
  }

  return Object.freeze({
    createRng: createRng,
    createInitialState: createInitialState,
    dispatch: dispatch,
    getRelationshipTier: getRelationshipTier,
    computeGreedRisk: computeGreedRisk,
    getTraitInheritanceChance: getTraitInheritanceChance,
    computeCombatPower: computeCombatPower,
    computeFoodConsumption: computeFoodConsumption,
    getDiseaseImmunity: getDiseaseImmunity,
    computeDiseaseInfectionChance: computeDiseaseInfectionChance,
    infectVillager: infectVillager,
    isTechStageGateMet: isTechStageGateMet,
    getOfficeCharismaBonus: getOfficeCharismaBonus,
    getEffectiveCharisma: getEffectiveCharisma,
    isDissidentToRegime: isDissidentToRegime,
    findHeirsOf: findHeirsOf,
    computeSurvivalLegendEpilogue: computeSurvivalLegendEpilogue,
    pickExileTarget: pickExileTarget,
    resolveTigerHuntOutcome: resolveTigerHuntOutcome,
    unlockNextPreservationTech: unlockNextPreservationTech,
    applyRebelDiplomacy: applyRebelDiplomacy,
    registerTaboo: registerTaboo,
    spawnCastaway: spawnCastaway,
    handleAbnormalCastaways: handleAbnormalCastaways,
    josa: josa,
    computeCivicScore: computeCivicScore,
    getRegimeCharisma: getRegimeCharisma,
    recordThought: recordThought,
    isRadicalizedRebel: isRadicalizedRebel,
    handleDefectorReturnRequest: handleDefectorReturnRequest,
    getStorageCapacity: getStorageCapacity,
    isStorageRecipeAvailable: isStorageRecipeAvailable,
    getStorageCapacities: getStorageCapacities,
    addResource: addResource,
    resolveTyphoonDestruction: resolveTyphoonDestruction,
    getWildernessWorkMult: getWildernessWorkMult,
    computeFireChance: computeFireChance,
    computeShelterBuildChance: computeShelterBuildChance,
    computeShelterCollapseChance: computeShelterCollapseChance,
    getCraftedVaultCapacity: getCraftedVaultCapacity,
    getCraftedVaultCount: getCraftedVaultCount,
    addToCraftedVault: addToCraftedVault,
    removeFromCraftedVault: removeFromCraftedVault,
    consumeItemForVillager: consumeItemForVillager,
    computeEcoDistanceTier: computeEcoDistanceTier,
    computeEcoYieldMult: computeEcoYieldMult,
    computeEcoDistanceFatigueMult: computeEcoDistanceFatigueMult
  });
});
