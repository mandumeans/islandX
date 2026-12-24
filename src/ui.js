(function () {
  'use strict';

  var Types = window.IslandXTypes;
  var Spec = window.IslandXSpec;
  var Engine = window.IslandXEngine;
  var Bundle = window.SnowmanAssetBundle;
  var Audio = window.IslandXAudio;

  var ACTION_TYPES = Types.ACTION_TYPES;
  var GAME_PHASES = Types.GAME_PHASES;
  var FACTION_TYPES = Types.FACTION_TYPES;
  var ROLE_TYPES = Types.ROLE_TYPES;
  var ZONES = Types.ZONES;
  var LIFE_STAGES = Types.LIFE_STAGES;
  var WEATHER_TYPES = Types.WEATHER_TYPES;
  var FRAME_MAP = Bundle.frameMap;

  var WORLD_W = Spec.meta.worldWidth;
  var WORLD_H = Spec.meta.worldHeight;
  var VIEW_W = Spec.meta.viewportWidth;
  var VIEW_H = Spec.meta.viewportHeight;
  var phaserGame = null;
  var pinchHandlersBound = false;

  function isMobileTouch() {
    if (typeof window === 'undefined') return false;
    var coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
    return Boolean(coarse || ('ontouchstart' in window) || window.innerWidth <= 960);
  }

  function getEffectiveMinZoom(cam) {
    var cw = (cam && cam.width) || (typeof window !== 'undefined' ? window.innerWidth : VIEW_W) || 640;
    var ch = (cam && cam.height) || (typeof window !== 'undefined' ? window.innerHeight : VIEW_H) || 360;
    var coverZoom = Math.max(cw / WORLD_W, ch / WORLD_H);
    return Math.max(0.32, Math.min(Spec.meta.camera.maxZoom, coverZoom));
  }

  function showHintBanner(title, message) {
    var nBar = $('humor-notice-bar');
    if (!nBar) return;
    $('humor-notice-title').textContent = title;
    $('humor-notice-msg').textContent = message;
    nBar.classList.remove('hidden');
  }

  function requestViewportResize() {
    if (!phaserGame || !phaserGame.scale) return;
    var w = Math.max(1, window.innerWidth || VIEW_W);
    var h = Math.max(1, window.innerHeight || VIEW_H);
    phaserGame.scale.resize(w, h);
  }

  var ERA_SHORT = {
    SURVIVAL_DAWN: '표류 초기',
    SETTLEMENT_FORK: '기반 구축',
    FACTION_ERA: '세력 갈등',
    CLIMAX_ORDER: '격변기'
  };

  var DISPOSITION_LABEL = {
    SURVIVALIST: '생존주의',
    ESCAPIST: '탈출파',
    SETTLER: '정착파',
    CONFORMIST: '순응파',
    REBELLIOUS: '반항파'
  };

  var WEATHER_SVG = {
    CLEAR: '<svg class="ix-ico" viewBox="0 0 16 16"><circle cx="8" cy="8" r="4" fill="#ffd166"/><path d="M8 1v2M8 13v2M1 8h2M13 8h2M3 3l1.5 1.5M11.5 11.5L13 13M13 3l-1.5 1.5M4.5 11.5L3 13" stroke="#ffd166" stroke-width="1.4" stroke-linecap="round"/></svg>',
    RAIN: '<svg class="ix-ico" viewBox="0 0 16 16"><path d="M4.5 9.5h7a2.5 2.5 0 00.3-5A3.5 3.5 0 005 4.2 2.7 2.7 0 004.5 9.5z" fill="#90e0ef"/><path d="M5.5 11.5l-.8 2.2M8.5 11.5l-.8 2.2M11.5 11.5l-.8 2.2" stroke="#4ea8de" stroke-width="1.3" stroke-linecap="round"/></svg>',
    TYPHOON: '<svg class="ix-ico" viewBox="0 0 16 16"><circle cx="8" cy="8" r="2.2" fill="#90e0ef"/><path d="M8 2.5c3.2 0 5.5 2.3 5.5 5.5M8 13.5C4.8 13.5 2.5 11.2 2.5 8" fill="none" stroke="#48cae4" stroke-width="1.6" stroke-linecap="round"/></svg>',
    DROUGHT: '<svg class="ix-ico" viewBox="0 0 16 16"><circle cx="8" cy="7.5" r="3.6" fill="#ff7b00"/><path d="M2 12.5h12" stroke="#f4a261" stroke-width="1.8" stroke-linecap="round"/></svg>',
    BLOOD_MOON: '<svg class="ix-ico" viewBox="0 0 16 16"><path d="M10.5 2.3a5.8 5.8 0 100 11.4 4.6 4.6 0 110-11.4z" fill="#e63946"/></svg>'
  };

  var MUTE_SVG_ON = '<svg class="ix-ico" viewBox="0 0 16 16"><path d="M3 6h2.8l3.7-3v10l-3.7-3H3V6z" fill="currentColor"/><path d="M11.6 5.2a4 4 0 010 5.6M13.3 3.6a6.2 6.2 0 010 8.8" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/></svg>';
  var MUTE_SVG_OFF = '<svg class="ix-ico" viewBox="0 0 16 16"><path d="M3 6h2.8l3.7-3v10l-3.7-3H3V6z" fill="currentColor"/><path d="M11.5 5.5l3 5M14.5 5.5l-3 5" stroke="#e63946" stroke-width="1.6" stroke-linecap="round"/></svg>';
  var REP_BADGE_SVG = '<svg class="ix-ico rep-gold-badge" viewBox="0 0 18 18" aria-label="의회 의원">'
    + '<g fill="#ffd859" stroke="#8f5b0c" stroke-width="0.85">'
    + '<ellipse cx="9" cy="4.3" rx="2.6" ry="3.2"/>'
    + '<ellipse cx="9" cy="4.3" rx="2.6" ry="3.2" transform="rotate(72 9 9)"/>'
    + '<ellipse cx="9" cy="4.3" rx="2.6" ry="3.2" transform="rotate(144 9 9)"/>'
    + '<ellipse cx="9" cy="4.3" rx="2.6" ry="3.2" transform="rotate(216 9 9)"/>'
    + '<ellipse cx="9" cy="4.3" rx="2.6" ry="3.2" transform="rotate(288 9 9)"/>'
    + '</g>'
    + '<circle cx="9" cy="9" r="3.4" fill="#e09f24" stroke="#7a4b06" stroke-width="0.8"/>'
    + '<circle cx="9" cy="9" r="1.9" fill="#fff3b0"/>'
    + '<circle cx="9" cy="9" r="0.8" fill="#7a4b06"/>'
    + '</svg>';

  var repCycleIndex = 0;

  var FACTION_HEX = {
    LOYALIST: 0x4ea8de,
    NEUTRAL: 0xadb5bd,
    ESCAPIST: 0xf4a261,
    SETTLER: 0x2a9d8f,
    RESISTANCE: 0xe63946
  };

  var FACTION_CSS = {
    LOYALIST: '#4ea8de',
    NEUTRAL: '#adb5bd',
    ESCAPIST: '#f4a261',
    SETTLER: '#2a9d8f',
    RESISTANCE: '#e63946'
  };

  var ACTION_EMOJI = {
    CHOP_WOOD: '🪓',
    MINE_STONE: '⛏',
    FORAGE_FOOD: '🫐',
    FETCH_WATER: '💧',
    BUILD_TECH: '🔨',
    CRAFT_ITEM: '🛠',
    CRAFT: '🛠',
    PATROL: '🛡',
    SLEEP: '💤',
    SOCIAL: '💬',
    ROMANCE: '💕',
    REST: '😮‍💨',
    FUNERAL: '🕯',
    FERAL_ROAM: '🐾',
    FOLLOW_PARENT: '👶',
    FIGHT: '⚔',
    REPAIR_STORAGE: '🔨',
    STORAGE_FULL: '📦',
    MAKE_FIRE: '🔥',
    BUILD_SHELTER: '🛖',
    IDLE: '👣'
  };

  var ACTION_LABEL = {
    CHOP_WOOD: '🪓 벌목',
    MINE_STONE: '⛏ 채석',
    FORAGE_FOOD: '🫐 채집',
    FETCH_WATER: '💧 식수',
    BUILD_TECH: '🔨 건설',
    CRAFT_ITEM: '🛠 제작',
    CRAFT: '🛠 제작',
    PATROL: '🛡 순찰',
    SLEEP: '💤 수면',
    SOCIAL: '💬 대화',
    ROMANCE: '💕 교류',
    REST: '😮‍💨 휴식',
    FUNERAL: '🕯 장례',
    FERAL_ROAM: '🐾 배회',
    FOLLOW_PARENT: '👶 부모 곁',
    FIGHT: '⚔ 교전 중',
    REPAIR_STORAGE: '🔨 창고 수리',
    STORAGE_FULL: '📦 저장소 가득',
    MAKE_FIRE: '🔥 불 피우기',
    BUILD_SHELTER: '🛖 첫 거처',
    IDLE: '대기'
  };

  var WORK_DIRECTIVES = Types.WORK_DIRECTIVES;
  var DIRECTIVE_META = {
    AUTO: { icon: '🤖', label: '자율' },
    SURVIVE: { icon: '🛡', label: '생존' },
    WORK: { icon: '⚒', label: '근무' },
    REST: { icon: '💤', label: '휴식' },
    FORAGE: { icon: '🍖', label: '식량' },
    WATER: { icon: '💧', label: '식수' }
  };

  var ROLE_ORDER = ['FORAGER', 'WATER_BEARER', 'WOODCUTTER', 'MINER', 'BUILDER', 'CRAFTER', 'PEACEKEEPER', 'UNASSIGNED'];
  var ROLE_SHORT = {
    FORAGER: '채집',
    WATER_BEARER: '식수',
    WOODCUTTER: '벌목',
    MINER: '채석',
    BUILDER: '건설',
    CRAFTER: '제작',
    PEACEKEEPER: '보안관',
    UNASSIGNED: '미정'
  };
  var DIRECTIVE_CYCLE = ['AUTO', 'SURVIVE', 'WORK', 'REST', 'FORAGE', 'WATER'];

  // 각 구역 내 실제 작업 스팟 좌표(나무/바위/물가/공방/캠프)
  var ZONE_SPOTS = {
    FOREST: [
      { x: 310, y: 260 }, { x: 460, y: 310 }, { x: 640, y: 290 },
      { x: 340, y: 470 }, { x: 520, y: 490 }, { x: 740, y: 460 }, { x: 430, y: 590 }
    ],
    COAST: [
      { x: 280, y: 1030 }, { x: 430, y: 1080 }, { x: 560, y: 1040 },
      { x: 670, y: 1120 }, { x: 390, y: 1210 }, { x: 560, y: 1200 }, { x: 740, y: 1090 }
    ],
    PLAZA: [
      { x: 1160, y: 610 }, { x: 1320, y: 620 }, { x: 1470, y: 640 },
      { x: 1190, y: 780 }, { x: 1340, y: 790 }, { x: 1490, y: 760 }
    ],
    HIGHLAND: [
      { x: 1880, y: 280 }, { x: 2040, y: 260 }, { x: 2220, y: 290 },
      { x: 1930, y: 450 }, { x: 2110, y: 460 }, { x: 2260, y: 420 }
    ],
    HIDEOUT: [
      { x: 1920, y: 990 }, { x: 2110, y: 1030 }, { x: 2270, y: 1040 },
      { x: 1960, y: 1160 }, { x: 2150, y: 1170 }
    ]
  };
  var FOREST_RINGS = {
    NEAR: [{ x: 520, y: 600 }, { x: 640, y: 560 }, { x: 420, y: 580 }],
    MID: [{ x: 460, y: 420 }, { x: 620, y: 390 }, { x: 350, y: 440 }],
    FAR: [{ x: 240, y: 220 }, { x: 410, y: 210 }, { x: 760, y: 230 }, { x: 260, y: 340 }]
  };
  var COAST_FISH_SPOTS = [{ x: 240, y: 1210 }, { x: 690, y: 1230 }];

  var REBEL_WORK_SPOTS = {
    FORAGE_FOOD: [{ x: 1850, y: 970 }, { x: 1900, y: 1080 }],
    FETCH_WATER: [{ x: 1960, y: 1210 }, { x: 2040, y: 1230 }],
    CHOP_WOOD: [{ x: 2290, y: 990 }, { x: 2340, y: 1070 }],
    CRAFT_ITEM: [{ x: 2090, y: 1060 }, { x: 2140, y: 1090 }],
    BUILD_TECH: [{ x: 2220, y: 1130 }, { x: 2260, y: 1170 }],
    REST: [{ x: 2050, y: 1010 }, { x: 2130, y: 1010 }],
    PATROL: [{ x: 1940, y: 1020 }, { x: 2240, y: 1040 }]
  };

  function generateRunId() {
    var d = new Date();
    function p2(n) { return String(n).padStart(2, '0'); }
    var stamp = d.getFullYear() + p2(d.getMonth() + 1) + p2(d.getDate())
      + '-' + p2(d.getHours()) + p2(d.getMinutes()) + p2(d.getSeconds());
    var rand = Math.floor(Math.random() * 0xffff).toString(16).toUpperCase().padStart(4, '0');
    return 'IX-' + stamp + '-' + rand;
  }

  var rngSeed = (Date.now() & 0x7fffffff) || 42;
  var runId = generateRunId();
  var rng = Engine.createRng(rngSeed);
  var UNIFIED_LOG_FILENAME = 'islandX-plays.log';
  var UNIFIED_LOG_STORAGE_KEY = 'islandX_unified_plays_log_v1';
  var autoDownloadedRunIds = {};
  var autoDownloadedAt = {};
  var logDirHandle = null;
  var lastLoggedDay = -1;
  var state = Engine.createInitialState(null, rng);
  state.phase = GAME_PHASES.REGIME_SELECT;
  state.speed = 0;

  var dayProgress = 0; // 0.0 = 06:00, 0.25 = 12:00, 0.5 = 18:00, 0.75 = 00:00
  var lastActiveSpeed = 1;
  var activeScene = null;
  var selectedVillagerId = null;
  var activeVillagerTab = 'INFO';
  var followedVillagerId = null;
  var viewedTechBranch = 'RAFT';
  var introMaleCount = 5;
  var birthSelectedTraits = [];
  var lastToastZone = ZONES.COAST;
  var lastLogCount = 0;
  var lastCivilWarSkirmishes = 0;
  var lastDiscoveredCount = 0;
  var lastDeathCount = 0;
  var lastRosterRefresh = 0;
  var activeCriticalId = null;
  var warnedCriticalIds = {};
  var lastCombatSig = '';
  var lastLiveClashSfx = 0;
  var endingLogFilter = 'ALL';
  var liveLogFilter = 'ALL';
  var RUN_HISTORY_KEY = 'islandX_run_history_v1';
  var runArchivedForEnding = false;
  var seenDiseaseEpilogues = {};
  var seenRebelCutscene = false;
  var seenDisasterKeys = {};
  var seenMilestoneKeys = {};
  var activeMilestoneFocus = null;
  var lastNoticeSeq = 0;

  var TRAIT_LABEL_MAP = {};
  var TRAIT_DESC_MAP = {};
  var TRAIT_RARITY_MAP = {};
  var TRAIT_ICON_MAP = {
    HERCULEAN: '💪',
    WEAKLING: '🥀',
    NIMBLE_HANDS: '🛠',
    CLUMSY: '🧱',
    SILVER_TONGUE: '🗣',
    LONER: '🌑',
    IRON_MIND: '🛡',
    FRAGILE_MIND: '💔',
    SOCIABLE: '🤝',
    HOSTILE: '💢',
    GLUTTON: '🍖',
    ASCETIC: '🧘',
    ZEALOT: '🙏',
    SKEPTIC: '🧐',
    INVENTIVE: '💡',
    BRAWLER: '🥊',
    EMPATH: '💗',
    COLD_BLOODED: '🧊',
    WORKAHOLIC: '⚡',
    SWIFT_FOOT: '💨',
    PHILANDERER: '💋',
    IMMUNE: '🧬',
    AGITATOR: '🔥',
    CULT_PROPHET: '👁',
    ONE_ARMED: '🦾',
    DOOMSDAY_HERALD: '☠',
    FRAIL: '🩺',
    PARANOID: '🫣',
    VIOLENT: '⚔',
    EXTREME_REBEL: '🚩',
    PREMATURE_AGING: '⏳',
    GLUTTONOUS: '🍽',
    FRAGILE_PSYCHE: '😵',
    FERAL_INSTINCT: '🐺',
    TIGER_SCAR: '🐯'
  };
  Spec.traits.baseTraits.forEach(function (t) {
    TRAIT_LABEL_MAP[t.id] = t.label;
    if (t.description) TRAIT_DESC_MAP[t.id] = t.description;
    TRAIT_RARITY_MAP[t.id] = t.rarity || (t.isPositive ? 'RARE' : 'FLAW');
  });
  Spec.genetics.sideEffectTraits.forEach(function (t) {
    TRAIT_LABEL_MAP[t.id] = t.label;
    if (t.description) TRAIT_DESC_MAP[t.id] = t.description;
    TRAIT_RARITY_MAP[t.id] = t.rarity || 'CURSE';
  });
  function getRarityMeta(tid, fallbackBad) {
    var tiers = (Spec.traits && Spec.traits.rarityTiers) || {};
    var rid = TRAIT_RARITY_MAP[tid] || (fallbackBad ? 'CURSE' : 'RARE');
    var def = tiers[rid] || { id: rid, label: rid, stars: '★' };
    return { id: rid, label: def.label, stars: def.stars, cls: 'rarity-' + rid.toLowerCase() };
  }
  var RECIPE_LABEL_MAP = {};
  var RECIPE_META = {};
  var vaultFilter = 'ALL';
  Spec.crafting.recipes.forEach(function (r) {
    RECIPE_LABEL_MAP[r.id] = r.label;
    RECIPE_META[r.id] = r;
  });

  function $(id) {
    return document.getElementById(id);
  }

  function getClockHour() {
    return (6 + dayProgress * 24) % 24;
  }

  function formatClock() {
    var totalMin = Math.floor(getClockHour() * 60);
    var hh = Math.floor(totalMin / 60) % 24;
    var mm = Math.floor((totalMin % 60) / 10) * 10;
    var icon = hh >= 6 && hh < 9 ? '🌅' : (hh >= 9 && hh < 17 ? '☀️' : (hh >= 17 && hh < 20 ? '🌇' : '🌙'));
    return icon + ' ' + String(hh).padStart(2, '0') + ':' + String(mm).padStart(2, '0');
  }

  function getDayPeriod() {
    var h = getClockHour();
    if (h >= 21.5 || h < 5.5) return 'NIGHT';
    if (h >= 18 && h < 21.5) return 'EVENING';
    return 'DAY';
  }

  function getFrameForVillager(v) {
    if (v.lifeStage === LIFE_STAGES.CHILD) return FRAME_MAP.child;
    if (v.isFeral) return FRAME_MAP.feral;
    if (v.faction === FACTION_TYPES.RESISTANCE) return FRAME_MAP.rebel;
    if (v.lifeStage === LIFE_STAGES.ELDER) return FRAME_MAP.elder;
    if (v.faction === FACTION_TYPES.LOYALIST) return FRAME_MAP.loyalist;
    if (v.faction === FACTION_TYPES.ESCAPIST) return FRAME_MAP.escapist;
    if (v.faction === FACTION_TYPES.SETTLER) return FRAME_MAP.settler;
    return FRAME_MAP.neutral;
  }

  var USER_POPUP_IDS = ['modal-villager', 'modal-work', 'modal-vault', 'modal-tech', 'modal-log', 'modal-family', 'modal-disease-epilogue', 'modal-rebel-tribe', 'modal-rebel-cutscene', 'modal-disaster-cutscene', 'modal-milestone-cutscene'];

  function isUserPopupOpen() {
    for (var i = 0; i < USER_POPUP_IDS.length; i++) {
      var dlg = $(USER_POPUP_IDS[i]);
      if (dlg && dlg.open) return true;
    }
    return false;
  }

  function isAnyModalOpen() {
    return Boolean(document.querySelector('dialog[open]'));
  }

  function getEffectiveSimSpeed() {
    if (!state || state.speed <= 0) return 0;
    if ($('modal-disease-epilogue') && $('modal-disease-epilogue').open) return 0;
    if ($('modal-rebel-cutscene') && $('modal-rebel-cutscene').open) return 0;
    if ($('modal-disaster-cutscene') && $('modal-disaster-cutscene').open) return 0;
    if ($('modal-milestone-cutscene') && $('modal-milestone-cutscene').open) return 0;
    return isUserPopupOpen() ? 0.5 : state.speed;
  }

  function showModal(id) {
    if (activeScene) {
      activeScene.isDragging = false;
      activeScene.isPinching = false;
    }
    var dlg = $(id);
    if (dlg && !dlg.open) dlg.showModal();
    if (USER_POPUP_IDS.indexOf(id) !== -1 && state && $('speed-controls')) updateHUD();
  }

  function hideModal(id) {
    if (activeScene) {
      activeScene.isDragging = false;
      activeScene.isPinching = false;
    }
    var dlg = $(id);
    if (dlg && dlg.open) dlg.close();
    if (USER_POPUP_IDS.indexOf(id) !== -1 && state && $('speed-controls')) updateHUD();
  }

  function closeAllModalsExcept(keepId) {
    ['modal-regime', 'modal-vote', 'modal-birth', 'modal-defector', 'modal-villager', 'modal-tech', 'modal-work', 'modal-vault', 'modal-log', 'modal-family', 'modal-disease-epilogue', 'modal-rebel-tribe', 'modal-rebel-cutscene', 'modal-disaster-cutscene', 'modal-milestone-cutscene', 'modal-raft-launch', 'modal-ending'].forEach(function (id) {
      if (id !== keepId) hideModal(id);
    });
  }

  function setIntroStep(step) {
    var storyEl = $('intro-step-story');
    var regimeEl = $('intro-step-regime');
    if (!storyEl || !regimeEl) return;
    storyEl.classList.toggle('hidden', step !== 'story');
    regimeEl.classList.toggle('hidden', step !== 'regime');
  }

  function dispatchAndSync(action) {
    var prevPhase = state.phase;
    if (action && action.type === ACTION_TYPES.RESTART) {
      seenDiseaseEpilogues = {};
      seenRebelCutscene = false;
      seenDisasterKeys = {};
      seenMilestoneKeys = {};
      activeMilestoneFocus = null;
      lastNoticeSeq = 0;
      lastLoggedDay = -1;
      if ($('humor-notice-bar')) $('humor-notice-bar').classList.add('hidden');
    }
    if (action.type === ACTION_TYPES.SET_SPEED && action.payload && action.payload.speed > 0) {
      lastActiveSpeed = action.payload.speed;
    }
    state = Engine.dispatch(state, action, rng);
    handleFeedbackEffects(prevPhase);
    updateHUD();
    updateRoster();
    if (activeScene && activeScene.syncState) {
      activeScene.syncState(state);
    }
    var workDlg = $('modal-work');
    if (workDlg && workDlg.open) {
      renderWorkModal();
    }
    var vaultDlg = $('modal-vault');
    if (vaultDlg && vaultDlg.open) {
      renderVaultModal();
    }
    var vilDlg = $('modal-villager');
    if (vilDlg && vilDlg.open && selectedVillagerId && activeVillagerTab === 'INV') {
      var liveVil = state.villagers.find(function (p) { return p.id === selectedVillagerId; });
      if (liveVil) renderVillagerInventoryTab(liveVil);
    }
    var logDlg = $('modal-log');
    if (logDlg && logDlg.open) {
      renderLiveLogModal();
    }
    syncModals(prevPhase);
    if (state && state.phase !== GAME_PHASES.REGIME_SELECT && state.day !== lastLoggedDay) {
      lastLoggedDay = state.day;
      persistSessionLog(false);
    }
    showDiseaseEpilogueIfNeeded();
    showRebelCutsceneIfNeeded();
    showDisasterCutsceneIfNeeded();
    showMilestoneCutsceneIfNeeded();
  }

  function handleFeedbackEffects(prevPhase) {
    if (state.civilWar.skirmishCount > lastCivilWarSkirmishes) {
      lastCivilWarSkirmishes = state.civilWar.skirmishCount;
      Audio.playClash();
      if (activeScene) activeScene.shake(180, 0.008);
    }
    if (state.discoveredRecipes.length > lastDiscoveredCount) {
      lastDiscoveredCount = state.discoveredRecipes.length;
      Audio.playCraft();
    }
    if (state.totalDeaths > lastDeathCount) {
      lastDeathCount = state.totalDeaths;
      Audio.playFuneral();
    }
    if (state.phase === GAME_PHASES.PAUSED_BIRTH && prevPhase !== GAME_PHASES.PAUSED_BIRTH) {
      Audio.playBirth();
      if (activeScene) activeScene.focusZone(state.mainCampZone);
    }
    if (state.phase === GAME_PHASES.PAUSED_FUNERAL && prevPhase !== GAME_PHASES.PAUSED_FUNERAL) {
      Audio.playFuneral();
      if (activeScene) activeScene.focusZone(state.mainCampZone);
    }
    if (state.phase === GAME_PHASES.CIVIL_WAR && prevPhase !== GAME_PHASES.CIVIL_WAR) {
      if (activeScene) {
        activeScene.focusZone(state.mainCampZone);
        activeScene.shake(260, 0.009);
      }
    }
    if (state.lastCombat) {
      var c = state.lastCombat;
      var sig = c.day + '_' + c.kind + '_' + c.attackerId + '_' + c.defenderId + '_' + state.civilWar.skirmishCount;
      if (sig !== lastCombatSig) {
        lastCombatSig = sig;
        Audio.playClash();
        if (activeScene && activeScene.playCombatStrike) {
          activeScene.playCombatStrike(c);
        }
      }
    }
    var curLogSeq = state.logSeq || state.logs.length;
    if (state.logs.length > 0 && curLogSeq !== lastLogCount) {
      lastLogCount = curLogSeq;
      var latest = state.logs[state.logs.length - 1];
      lastToastZone = latest.zone || state.mainCampZone;
      var toast = $('event-toast');
      toast.textContent = latest.message;
      toast.classList.remove('hidden');
      if (latest.type === 'CLASH') {
        Audio.playClash();
      }
      if (latest.type === 'INCIDENT' && activeScene && latest.zone) {
        if (state.activeIncident && state.activeIncident.id === 'inc_typhoon' && activeScene.focusTyphoon) {
          activeScene.focusTyphoon();
        } else if (state.activeIncident && (state.activeIncident.id === 'inc_wild_boar_raid' || state.activeIncident.id === 'inc_beast_pack_prowl' || state.activeIncident.id === 'inc_ferocious_beast' || state.activeIncident.id === 'inc_tiger_hunt') && activeScene.focusBeast) {
          activeScene.focusBeast();
        } else {
          activeScene.focusZone(latest.zone);
        }
        if (!state.activeIncident || state.activeIncident.id !== 'inc_typhoon') {
          activeScene.shake(220, 0.007);
        }
      }
    }
    if (state.lastNotice && state.lastNotice.seq && state.lastNotice.seq !== lastNoticeSeq) {
      lastNoticeSeq = state.lastNotice.seq;
      var nBar = $('humor-notice-bar');
      if (nBar) {
        $('humor-notice-title').textContent = state.lastNotice.title || '📢 포고';
        $('humor-notice-msg').textContent = state.lastNotice.message || '';
        nBar.classList.remove('hidden');
        Audio.playGavel();
      }
    }
  }

  function getSpouseList(v) {
    if (Array.isArray(v.spouseIds)) return v.spouseIds;
    return v.spouseId ? [v.spouseId] : [];
  }

  function getRomanceTag(v) {
    var sps = getSpouseList(v);
    if (sps.length >= 2) return '💍×' + sps.length;
    if (sps.length === 1) return v.affinity >= 50 ? '💍👶' : '💍';
    var rels = v.relationships || {};
    var crushTh = Spec.relationship.crushThreshold || 45;
    var best = -999;
    Object.keys(rels).forEach(function (oid) {
      var o = state.villagers.find(function (x) { return x.id === oid && x.alive; });
      if (o && o.sex !== v.sex && rels[oid] > best) best = rels[oid];
    });
    if (best >= crushTh) return '💕';
    return '';
  }

  function isRepresentative(v) {
    return Boolean(v && state.regime === 'REPUBLIC' && Array.isArray(state.representativeIds) && state.representativeIds.indexOf(v.id) !== -1);
  }

  function appendRoleBadge(el, v) {
    if (state.regime === 'AUTOCRACY' && v && v.id === state.leaderId) {
      el.appendChild(document.createTextNode('👑 '));
    } else if (isRepresentative(v)) {
      var wrap = document.createElement('span');
      wrap.style.display = 'inline-flex';
      wrap.style.alignItems = 'center';
      wrap.innerHTML = REP_BADGE_SVG;
      if (wrap.firstChild) el.appendChild(wrap.firstChild);
    }
  }

  function setBadgeTitle(el, v, text) {
    el.innerHTML = '';
    appendRoleBadge(el, v);
    el.appendChild(document.createTextNode(text));
  }

  function updateHUD() {
    $('hud-day').textContent = 'Day ' + state.day + (state.endlessMode ? ' ∞' : '');
    var endlessBadge = $('hud-endless-badge');
    if (endlessBadge) endlessBadge.classList.toggle('hidden', !state.endlessMode);
    var closedBadge = $('hud-closed-badge');
    if (closedBadge) closedBadge.classList.toggle('hidden', state.castawayPolicy !== 'CLOSED');
    var reformBtn = $('btn-regime-reform');
    if (reformBtn) {
      reformBtn.classList.toggle('hidden', !state.endlessMode);
      reformBtn.disabled = Boolean(state.activeVote) || (state.day - (typeof state.lastRegimeReformDay === 'number' ? state.lastRegimeReformDay : -99) < Spec.vNext.postEnding.regimeReformCooldownDays);
    }
    var rebelBtn = $('btn-rebel-tribe');
    if (rebelBtn) {
      var rtCount = state.villagers.filter(function (v) { return v.alive && v.tribe === 'REBEL_TRIBE'; }).length;
      rebelBtn.classList.toggle('hidden', !(state.rebelTribe && state.rebelTribe.founded && rtCount > 0));
      var rcEl = $('hud-rebel-count');
      if (rcEl) rcEl.textContent = rtCount;
    }
    var fEl = $('hud-freshness');
    if (fEl && typeof state.foodFreshness === 'number') {
      fEl.textContent = Math.round(state.foodFreshness);
    }
    var eEl = $('hud-eco');
    if (eEl && state.ecosystem) {
      var ecoPrefix = state.ecosystem.irrigationActive ? '🌾' : (state.ecosystem.marineFishingActive ? '🐟' : '🌲');
      var ecoPill = $('hud-eco-pill');
      var tMap = { NEAR: '근', MID: '중', FAR: '원' };
      var fTier = state.ecosystem.forestTier || (Engine.computeEcoDistanceTier ? Engine.computeEcoDistanceTier(state.ecosystem.forest) : 'NEAR');
      var foTier = state.ecosystem.forageTier || (Engine.computeEcoDistanceTier ? Engine.computeEcoDistanceTier(state.ecosystem.forage) : 'NEAR');
      if (ecoPill) {
        ecoPill.firstChild.textContent = ecoPrefix;
        var piInfo = state.primaryIndustry;
        var farmTxt = (piInfo && piInfo.farmPlots > 0) ? (' · 농지 ' + piInfo.farmPlots + '구획(' + Math.round(piInfo.soilFertility || 0) + '%)') : '';
        ecoPill.title = '산림 ' + Math.round(state.ecosystem.forest) + '%(' + (tMap[fTier] || fTier) + ') · 채집 ' + Math.round(state.ecosystem.forage) + '%(' + (tMap[foTier] || foTier) + ') · 어장 ' + Math.round(state.ecosystem.fishStock === undefined ? 100 : state.ecosystem.fishStock) + '%' + farmTxt;
      }
      eEl.textContent = Math.round((state.ecosystem.forest + state.ecosystem.forage) / 2);
    }
    var tPill = $('hud-taboo-pill');
    var tEl = $('hud-taboos');
    if (tPill && tEl) {
      var tLen = Array.isArray(state.taboos) ? state.taboos.length : 0;
      tPill.classList.toggle('hidden', tLen === 0);
      tEl.textContent = tLen;
    }
    $('hud-clock').textContent = formatClock();
    $('hud-era').textContent = ERA_SHORT[state.civStage] || state.civStage;
    $('hud-weather').innerHTML = WEATHER_SVG[state.activeWeather] || WEATHER_SVG.CLEAR;
    var aliveCount = state.villagers.filter(function (v) { return v.alive; }).length;
    $('hud-pop-num').textContent = aliveCount;

    var regBtn = $('hud-regime');
    if (regBtn) {
      var rChaTxt = (Engine.getRegimeCharisma && state.regime !== 'DEMOCRACY') ? (' · 카리스마 ' + Engine.getRegimeCharisma(state)) : '';
      regBtn.title = (state.endlessMode ? '엔딩 이후 계속 진행 · ' : '현재 정치 체제 · ') + (Spec.regimes[state.regime].label || state.regime) + rChaTxt;
      if (state.regime === 'AUTOCRACY') {
        var ldr = state.villagers.find(function (v) { return v.id === state.leaderId && v.alive; });
        regBtn.textContent = '👑 ' + (ldr ? ldr.name : '독재');
      } else if (state.regime === 'REPUBLIC') {
        var reps = (state.representativeIds || [])
          .map(function (rid) { return state.villagers.find(function (v) { return v.id === rid && v.alive; }); })
          .filter(Boolean);
        regBtn.innerHTML = '';
        if (reps.length > 0) {
          regBtn.appendChild(createIconLabel(REP_BADGE_SVG, reps[0].name + (reps.length > 1 ? ' +' + (reps.length - 1) : '')));
        } else {
          regBtn.textContent = '공화정';
        }
      } else {
        regBtn.textContent = '민주';
      }
    }

    var caps = Engine.getStorageCapacities ? Engine.getStorageCapacities(state) : null;
    var resKeysHud = ['food', 'water', 'wood', 'stone', 'weapons', 'fiber', 'herb', 'hide'];
    resKeysHud.forEach(function (rk) {
      var valEl = $('res-' + rk);
      if (valEl) valEl.textContent = Math.floor(state.resources[rk] || 0);
      var capEl = $('cap-' + rk);
      if (capEl && caps && typeof caps[rk] === 'number') {
        capEl.textContent = '/' + caps[rk];
        var pillEl = valEl ? valEl.closest('.res-pill') : null;
        if (pillEl) pillEl.classList.toggle('res-full', Math.floor(state.resources[rk] || 0) >= caps[rk]);
      }
    });
    var warnBtn = $('hud-storage-warn');
    var warnNum = $('hud-storage-broken');
    if (warnBtn && warnNum && Array.isArray(state.storages)) {
      var brokenList = state.storages.filter(function (s) { return s.built && s.hp < s.maxHp; });
      warnBtn.classList.toggle('hidden', brokenList.length === 0);
      warnNum.textContent = brokenList.length;
    }
    var stonePill = $('res-stone-pill');
    if (stonePill) {
      var stoneLocked = state.unlockedZones.indexOf('HIGHLAND') === -1 && state.resources.stone <= 0;
      stonePill.classList.toggle('locked', stoneLocked);
      stonePill.title = stoneLocked ? '2페이즈 고지대 해금 시 채굴 가능' : '석재';
    }
    var bPill = $('hud-build-pill');
    var bVal = $('hud-build-val');
    var bFill = $('hud-build-fill');
    if (bVal && bFill) {
      var bBranch = state.priorityBranch || 'RAFT';
      var bTree = Spec.techTrees[bBranch];
      var bState = state.tech[bBranch];
      if (bState && bState.completed) {
        bVal.textContent = '완공';
        bFill.style.width = '100%';
      } else if (bTree && bState && bTree.stages[bState.stage]) {
        var req = bTree.stages[bState.stage].workRequired || 1;
        var cur = Math.min(req, Math.round(bState.workProgress || 0));
        bVal.textContent = cur + '/' + req;
        bFill.style.width = Math.min(100, Math.round((cur / req) * 100)) + '%';
      }
      if (bPill) bPill.title = (bBranch === 'PALACE' ? '왕궁 건설 진행도' : '뗏목 건설 진행도');
    }
    var cVal = $('hud-craft-val');
    var cFill = $('hud-craft-fill');
    if (cVal && cFill) {
      var cp = Math.round(state.craftPower === undefined ? 10 : state.craftPower);
      cVal.textContent = cp;
      cFill.style.width = Math.max(0, Math.min(100, cp)) + '%';
    }

    $('hud-fire').textContent = Math.round(state.campfire);
    var fireBadge = $('hud-fire') ? $('hud-fire').closest('.badge') : null;
    if (fireBadge) {
      var fireUnlit = state.earlyMilestones && !state.earlyMilestones.fireLit && state.campfire <= 0;
      fireBadge.classList.toggle('fire-unlit', Boolean(fireUnlit));
      fireBadge.title = fireUnlit ? '아직 첫 불을 피우지 못했습니다' : '모닥불 온도';
    }
    $('hud-power').textContent = Math.round(state.divinePower);

    $('prog-raft').textContent = state.tech.RAFT.stage + '/4';
    $('prog-palace').textContent = state.tech.PALACE.stage + '/4';
    var vaultCntEl = $('hud-vault-count');
    if (vaultCntEl && Engine.getCraftedVaultCount) {
      vaultCntEl.textContent = Engine.getCraftedVaultCount(state);
    }

    var isPaused = state.speed === 0 || (state.phase !== GAME_PHASES.PLAYING && state.phase !== GAME_PHASES.CIVIL_WAR);
    $('hud-paused-pill').classList.toggle('hidden', state.speed !== 0 || state.phase === GAME_PHASES.REGIME_SELECT);
    var warPill = $('hud-war-pill');
    if (warPill) warPill.classList.toggle('hidden', !state.civilWar.active);
    $('btn-step-tick').disabled = state.phase !== GAME_PHASES.PLAYING && state.phase !== GAME_PHASES.CIVIL_WAR;

    var critBar = $('critical-alert-bar');
    if (critBar) {
      var critList = state.villagers
        .filter(function (v) { return v.alive && v.health <= 20; })
        .sort(function (a, b) { return a.health - b.health; });
      var nextCritMap = {};
      var shouldWarnSound = false;
      critList.forEach(function (cv) {
        nextCritMap[cv.id] = true;
        if (!warnedCriticalIds[cv.id]) shouldWarnSound = true;
      });
      warnedCriticalIds = nextCritMap;
      if (shouldWarnSound && state.phase !== GAME_PHASES.REGIME_SELECT) {
        Audio.playWarning();
      }
      if (critList.length > 0 && state.phase !== GAME_PHASES.REGIME_SELECT && state.phase !== GAME_PHASES.ENDED) {
        var cv = critList[0];
        activeCriticalId = cv.id;
        var canDirectCrit = cv.lifeStage !== LIFE_STAGES.CHILD && !cv.isFeral && cv.faction !== FACTION_TYPES.RESISTANCE;
        var cvDir = cv.workDirective || 'AUTO';
        $('crit-text').textContent = '🚨 ' + cv.name + ' 위독 (' + Math.round(cv.health) + ') · ' + (cv.lastDamageCause || '체력 저하')
          + (critList.length > 1 ? ' 외 ' + (critList.length - 1) + '명' : '');
        var sBtn = $('btn-crit-survive');
        var wBtn = $('btn-crit-work');
        sBtn.disabled = !canDirectCrit;
        wBtn.disabled = !canDirectCrit;
        sBtn.classList.toggle('active', cvDir === 'SURVIVE');
        wBtn.classList.toggle('active', cvDir === 'WORK');
        critBar.classList.remove('hidden');
      } else {
        activeCriticalId = null;
        critBar.classList.add('hidden');
      }
    }

    var effSpeed = getEffectiveSimSpeed();
    var popupLocked = isUserPopupOpen() && state.speed > 0;
    var speedBox = $('speed-controls');
    if (speedBox) {
      speedBox.title = popupLocked ? '팝업 열림 중 0.5배속 고정' : '';
    }
    document.querySelectorAll('#speed-controls [data-speed]').forEach(function (btn) {
      var val = Number(btn.getAttribute('data-speed'));
      btn.classList.toggle('active', val === effSpeed);
      btn.disabled = popupLocked;
    });

    document.querySelectorAll('[data-branch]').forEach(function (btn) {
      btn.classList.toggle('active', btn.getAttribute('data-branch') === state.priorityBranch);
    });

    var dockLaunchBtn = $('btn-launch-raft-dock');
    if (dockLaunchBtn) {
      var canLaunch = Boolean(state.tech && state.tech.RAFT && state.tech.RAFT.completed)
        && state.phase !== GAME_PHASES.ENDED
        && state.phase !== GAME_PHASES.REGIME_SELECT;
      dockLaunchBtn.classList.toggle('hidden', !canLaunch);
    }

    document.querySelectorAll('[data-power]').forEach(function (btn) {
      var pid = btn.getAttribute('data-power');
      var ps = Spec.godPowers[pid];
      var cd = state.godPowerCooldowns[pid] || 0;
      btn.disabled = !ps || cd > 0 || state.divinePower < ps.cost || isPaused && state.phase !== GAME_PHASES.PLAYING && state.phase !== GAME_PHASES.CIVIL_WAR;
    });

    document.querySelectorAll('#zone-controls [data-zone]').forEach(function (btn) {
      btn.disabled = state.unlockedZones.indexOf(btn.getAttribute('data-zone')) === -1;
    });

    var dirEligible = state.villagers.filter(function (v) {
      return v.alive && v.lifeStage !== LIFE_STAGES.CHILD && !v.isFeral && v.faction !== FACTION_TYPES.RESISTANCE;
    });
    document.querySelectorAll('#colony-directive-bar [data-colony-dir]').forEach(function (btn) {
      var dKey = btn.getAttribute('data-colony-dir');
      var allMatch = dirEligible.length > 0 && dirEligible.every(function (v) {
        return (v.workDirective || 'AUTO') === dKey;
      });
      btn.classList.toggle('active', allMatch);
    });
  }

  function updateRoster() {
    var rail = $('survivor-roster');
    if (!rail) return;
    rail.innerHTML = '';
    var alive = state.villagers.filter(function (v) { return v.alive && v.tribe !== 'REBEL_TRIBE'; });
    alive.forEach(function (v) {
      var isLeader = state.regime === 'AUTOCRACY' && v.id === state.leaderId;
      var isRep = state.regime === 'REPUBLIC' && Array.isArray(state.representativeIds) && state.representativeIds.indexOf(v.id) !== -1;
      var card = document.createElement('div');
      card.className = 'roster-card'
        + (followedVillagerId === v.id ? ' selected' : '')
        + (v.isFeral ? ' feral' : '')
        + (v.isSick ? ' sick' : '')
        + (v.isIsolated ? ' isolated' : '')
        + (v.health <= 20 ? ' critical' : '')
        + (isLeader ? ' leader' : (isRep ? ' rep' : ''));

      var accentColor = isLeader ? '#ffd166' : (v.health <= 20 ? '#e63946' : (FACTION_CSS[v.faction] || '#adb5bd'));
      var portrait = createPortraitEl(v, 32);
      portrait.style.borderColor = accentColor;
      card.style.borderLeftColor = accentColor;

      var info = document.createElement('div');
      info.className = 'roster-info';
      var nameEl = document.createElement('div');
      nameEl.className = 'roster-name';
      setBadgeTitle(nameEl, v, v.name + (getRomanceTag(v) ? ' ' + getRomanceTag(v) : ''));

      var compactRoster = isMobileTouch();
      var liveAct = (activeScene && activeScene.getLiveActionLabel) ? activeScene.getLiveActionLabel(v.id) : null;
      var actEl = document.createElement('div');
      actEl.className = 'roster-act';
      if (v.health <= 20) {
        actEl.textContent = compactRoster ? '🚨 위독' : ('🚨 위독 · ' + (v.lastDamageCause || '체력 저하'));
      } else if (state.civilWar.active && v.activity === 'FIGHT') {
        actEl.textContent = v.faction === FACTION_TYPES.RESISTANCE ? '⚔ 반란 교전' : '⚔ 교전 중';
      } else if (v.faction === FACTION_TYPES.RESISTANCE) {
        actEl.textContent = compactRoster ? '⚔ 반란' : ('⚔ 반란' + (v.rebellionReason ? ' · ' + v.rebellionReason : ''));
      } else if (v.rebellionStage === 'AGITATION') {
        actEl.textContent = '🔥 선동 중';
      } else if (v.rebellionStage === 'SABOTAGE') {
        actEl.textContent = '⚠ 태업';
      } else if (v.isQuarantined) {
        actEl.textContent = compactRoster ? '🚧 격리' : '🚧 격리 · 전염병';
      } else if (v.isSick) {
        actEl.textContent = compactRoster ? '☣ 감염' : ('☣ 감염 · ' + (liveAct || ACTION_LABEL[v.activity] || Spec.roles[v.role].label));
      } else if (v.isIsolated) {
        actEl.textContent = compactRoster ? '고립' : ('고립 · ' + (liveAct || ACTION_LABEL[v.activity] || Spec.roles[v.role].label));
      } else {
        var dirKey = v.workDirective || 'AUTO';
        var dirTag = (dirKey !== 'AUTO' && DIRECTIVE_META[dirKey]) ? (DIRECTIVE_META[dirKey].icon + ' ') : '';
        var roleTag = ROLE_SHORT[v.role] || '미정';
        var liveTxt = liveAct || ACTION_LABEL[v.activity] || Spec.roles[v.role].label;
        actEl.textContent = compactRoster ? (dirTag + liveTxt) : ('[' + roleTag + '] ' + dirTag + liveTxt);
      }

      var hp = document.createElement('div');
      hp.className = 'roster-hp';
      var hpFill = document.createElement('div');
      hpFill.className = 'roster-hp-fill';
      var pct = Math.max(4, Math.min(100, Math.round(v.health)));
      hpFill.style.width = pct + '%';
      hpFill.style.background = v.health <= 20 ? '#e63946' : (v.health <= 55 ? '#f4a261' : '#2a9d8f');
      hp.appendChild(hpFill);

      info.appendChild(nameEl);
      info.appendChild(actEl);
      info.appendChild(hp);

      var detailBtn = document.createElement('button');
      detailBtn.className = 'roster-detail-btn';
      detailBtn.textContent = 'ℹ';
      detailBtn.title = '상세';
      detailBtn.addEventListener('click', function (e) {
        e.stopPropagation();
        openVillagerInspector(v.id);
      });

      card.addEventListener('click', function () {
        Audio.unlock();
        Audio.playClick();
        if (isMobileTouch() && followedVillagerId === v.id) {
          openVillagerInspector(v.id);
          return;
        }
        followedVillagerId = v.id;
        if (activeScene) activeScene.focusVillager(v.id);
        updateRoster();
      });

      card.appendChild(portrait);
      card.appendChild(info);
      card.appendChild(detailBtn);
      rail.appendChild(card);
    });
  }

  function syncModals(prevPhase) {
    if (state.phase === GAME_PHASES.REGIME_SELECT) {
      if (prevPhase !== GAME_PHASES.REGIME_SELECT) {
        setIntroStep('story');
      }
      closeAllModalsExcept('modal-regime');
      showModal('modal-regime');
      return;
    }
    if (state.phase === GAME_PHASES.PAUSED_VOTE || state.phase === GAME_PHASES.PAUSED_FUNERAL) {
      renderVoteModal();
      closeAllModalsExcept('modal-vote');
      showModal('modal-vote');
      return;
    }
    if (state.phase === GAME_PHASES.PAUSED_BIRTH) {
      if (prevPhase !== GAME_PHASES.PAUSED_BIRTH) {
        birthSelectedTraits = [];
        $('birth-name-input').value = state.pendingBirth.suggestedName;
      }
      renderBirthModal();
      closeAllModalsExcept('modal-birth');
      showModal('modal-birth');
      return;
    }
    if (state.phase === GAME_PHASES.PAUSED_DEFECTOR && state.pendingDefectorReturn) {
      renderDefectorModal();
      closeAllModalsExcept('modal-defector');
      showModal('modal-defector');
      return;
    }
    if (state.phase === GAME_PHASES.PAUSED_RAFT_LAUNCH) {
      closeAllModalsExcept('modal-raft-launch');
      showModal('modal-raft-launch');
      return;
    }
    if (state.phase === GAME_PHASES.ENDED) {
      renderEndingModal();
      closeAllModalsExcept('modal-ending');
      showModal('modal-ending');
      return;
    }
    hideModal('modal-regime');
    hideModal('modal-vote');
    hideModal('modal-birth');
    hideModal('modal-defector');
    hideModal('modal-raft-launch');
    hideModal('modal-ending');
  }

  function renderVoteModal() {
    var vote = state.activeVote;
    if (!vote) return;
    $('vote-title').textContent = vote.title;
    $('vote-tag').textContent = state.phase === GAME_PHASES.PAUSED_FUNERAL ? '장례' : '의제';

    var voteArtWrap = $('vote-art-wrap');
    var voteArtImg = $('vote-art-img');
    if (voteArtWrap && voteArtImg) {
      var vArt = null;
      if (vote.agendaId === 'agenda_tiger_hunt' && Bundle.cutscene_tiger_hunt) {
        vArt = Bundle.cutscene_tiger_hunt;
      } else if (vote.agendaId === 'agenda_rebel_diplomacy' && Bundle.cutscene_rebel_secession) {
        vArt = Bundle.cutscene_rebel_secession;
      }
      if (vArt) {
        voteArtImg.src = vArt;
        voteArtWrap.classList.remove('hidden');
      } else {
        voteArtImg.removeAttribute('src');
        voteArtWrap.classList.add('hidden');
      }
    }

    var deathBanner = $('vote-death-banner');
    if (deathBanner) {
      if (state.phase === GAME_PHASES.PAUSED_FUNERAL && state.pendingFuneral) {
        var pf = state.pendingFuneral;
        deathBanner.textContent = '🪦 ' + pf.deceasedName + ' 사망 · 사인: ' + (pf.cause || '불명');
        deathBanner.classList.remove('hidden');
      } else {
        deathBanner.classList.add('hidden');
      }
    }

    var targetCard = $('vote-target-card');
    if (targetCard) {
      targetCard.innerHTML = '';
      var tv = vote.targetVillagerId
        ? state.villagers.find(function (x) { return x.id === vote.targetVillagerId; })
        : null;
      if (tv) {
        targetCard.classList.remove('hidden');
        targetCard.onclick = function () {
          openVillagerInspector(tv.id);
        };
        var portrait = createPortraitEl(tv, 44);
        var info = document.createElement('div');
        info.className = 'vote-target-info';

        var nmRow = document.createElement('div');
        nmRow.className = 'vote-target-name';
        var tagEl = document.createElement('span');
        tagEl.className = 'badge';
        if (vote.agendaId === 'agenda_defector_return') {
          tagEl.style.background = 'rgba(42, 157, 143, 0.35)';
          tagEl.style.borderColor = 'rgba(155, 246, 232, 0.7)';
          tagEl.textContent = '귀순 요청';
        } else {
          tagEl.style.background = 'rgba(230, 57, 70, 0.35)';
          tagEl.style.borderColor = 'rgba(255, 130, 140, 0.7)';
          tagEl.textContent = '추방 대상';
        }
        var nameTxt = document.createElement('span');
        nameTxt.textContent = tv.name + ' (' + (tv.sex === 'F' ? '여' : '남') + ' · ' + tv.age + '세)';
        nmRow.appendChild(tagEl);
        nmRow.appendChild(nameTxt);

        var metaRow = document.createElement('div');
        metaRow.className = 'vote-target-meta';
        var dispTxt = DISPOSITION_LABEL[tv.disposition] || tv.disposition;
        var roleTxt = ROLE_SHORT[tv.role] || '미정';
        metaRow.textContent = dispTxt + ' · ' + roleTxt + ' · 스트레스 ' + Math.round(tv.stress) + ' · 신앙 ' + Math.round(tv.faith)
          + (tv.lastGrievance ? (' · ' + tv.lastGrievance) : '');

        var trRow = document.createElement('div');
        trRow.className = 'vote-target-traits';
        (tv.traits || []).forEach(function (tid) {
          var tc = document.createElement('span');
          tc.className = 'chip';
          tc.textContent = TRAIT_LABEL_MAP[tid] || tid;
          trRow.appendChild(tc);
        });
        (tv.sideEffects || []).forEach(function (sid) {
          var sc = document.createElement('span');
          sc.className = 'chip bad';
          sc.textContent = TRAIT_LABEL_MAP[sid] || sid;
          trRow.appendChild(sc);
        });

        info.appendChild(nmRow);
        info.appendChild(metaRow);
        if (trRow.childNodes.length > 0) info.appendChild(trRow);

        var detailBtn = document.createElement('button');
        detailBtn.type = 'button';
        detailBtn.className = 'hud-btn vote-target-btn';
        detailBtn.textContent = '상세 보기';
        detailBtn.addEventListener('click', function (e) {
          e.stopPropagation();
          openVillagerInspector(tv.id);
        });

        targetCard.appendChild(portrait);
        targetCard.appendChild(info);
        targetCard.appendChild(detailBtn);
      } else {
        targetCard.onclick = null;
        targetCard.classList.add('hidden');
      }
    }

    var propBox = $('vote-proposer');
    if (vote.proposerName) {
      propBox.classList.remove('hidden');
      $('vote-proposer-name').textContent = vote.proposerName;
      $('vote-proposer-reason').textContent = vote.proposerReason || '';
    } else {
      propBox.classList.add('hidden');
    }

    var box = $('vote-options');
    box.innerHTML = '';
    var agenda = Spec.agendas.find(function (a) { return a.id === vote.agendaId; });
    if (!agenda) return;
    var totalWeight = vote.tallies.reduce(function (s, t) { return s + t.weight; }, 0) || 1;

    agenda.options.forEach(function (opt) {
      var tally = vote.tallies.find(function (t) { return t.optionId === opt.id; }) || { weight: 0, voterIds: [], voters: [] };
      var isWinner = opt.id === vote.winningOptionId;
      var pct = Math.round((tally.weight / totalWeight) * 100);

      var card = document.createElement('div');
      card.className = 'vote-option' + (isWinner ? ' winner' : '');

      var top = document.createElement('div');
      top.className = 'vote-opt-top';
      var lbl = document.createElement('span');
      lbl.textContent = (isWinner ? '👑 ' : '') + opt.label;
      var cnt = document.createElement('span');
      cnt.textContent = pct + '%';
      top.appendChild(lbl);
      top.appendChild(cnt);

      var track = document.createElement('div');
      track.className = 'bar-track';
      var fill = document.createElement('div');
      fill.className = 'bar-fill';
      fill.style.width = pct + '%';
      track.appendChild(fill);

      var voterRow = document.createElement('div');
      voterRow.className = 'vote-voters';
      var votersList = tally.voters && tally.voters.length > 0
        ? tally.voters
        : (tally.voterIds || []).map(function (vid) {
          var v = state.villagers.find(function (x) { return x.id === vid; });
          return { name: v ? v.name : vid, weight: 1, isLeader: vid === state.leaderId };
        });
      votersList.forEach(function (ve) {
        var chip = document.createElement('span');
        chip.className = 'voter-chip' + (ve.isLeader ? ' leader' : (ve.isRep ? ' rep' : '')) + (ve.id ? ' clickable' : '');
        var wTag = ve.weight !== 1 && ve.weight > 0 ? '×' + ve.weight : '';
        if (ve.isLeader) {
          chip.textContent = '👑 ' + ve.name + wTag;
        } else if (ve.isRep) {
          chip.appendChild(createIconLabel(REP_BADGE_SVG, ve.name + wTag));
        } else {
          chip.textContent = ve.name + wTag;
        }
        if (ve.id) {
          chip.title = ve.name + ' 상세 보기';
          chip.addEventListener('click', function () {
            openVillagerInspector(ve.id);
          });
        }
        voterRow.appendChild(chip);
      });

      var btn = document.createElement('button');
      btn.className = 'hud-btn ' + (isWinner ? 'active' : 'danger');
      btn.style.width = '100%';
      btn.textContent = isWinner ? '승인' : ('강제 번복 (신앙 -' + (vote.overridePreview[opt.id] || 0) + ')');
      btn.addEventListener('click', function () {
        Audio.unlock();
        if (isWinner) Audio.playGavel();
        else Audio.playOverride();
        dispatchAndSync({ type: ACTION_TYPES.RESOLVE_VOTE, payload: { optionId: opt.id } });
      });

      card.appendChild(top);
      card.appendChild(track);
      if (votersList.length > 0) card.appendChild(voterRow);
      card.appendChild(btn);
      box.appendChild(card);
    });
  }

  function createPortraitEl(v, size) {
    var frame = getFrameForVillager(v);
    var col = frame % 4;
    var row = Math.floor(frame / 4);
    var isFemale = v.sex === 'F' && Bundle.spritesheet_female_clean;
    var sheetUri = isFemale ? Bundle.spritesheet_female_clean : Bundle.spritesheet_clean;
    var sheetRows = isFemale ? 2 : 4;
    var el = document.createElement('div');
    el.className = 'roster-portrait';
    el.style.width = size + 'px';
    el.style.height = size + 'px';
    el.style.backgroundImage = 'url("' + sheetUri + '")';
    el.style.backgroundSize = (size * 4) + 'px ' + (size * sheetRows) + 'px';
    el.style.backgroundPosition = (-col * size) + 'px ' + (-row * size) + 'px';
    el.style.borderColor = v.sex === 'M' ? '#4ea8de' : '#ff6b9d';
    return el;
  }

  function renderBirthModal() {
    var pb = state.pendingBirth;
    if (!pb) return;
    var pA = state.villagers.find(function (v) { return v.id === pb.parentAId; });
    var pB = state.villagers.find(function (v) { return v.id === pb.parentBId; });
    var gen = pb.generation || (Math.max(pA ? (pA.generation || 1) : 1, pB ? (pB.generation || 1) : 1) + 1);
    $('birth-title').textContent = '👶 ' + gen + '세 탄생';
    $('birth-parents').textContent = (pb.sex === 'M' ? '♂' : '♀') + ' 신생아';

    var lineage = $('birth-lineage');
    lineage.innerHTML = '';
    if (pA) {
      var cA = document.createElement('div');
      cA.className = 'birth-parent-card';
      cA.appendChild(createPortraitEl(pA, 34));
      var nA = document.createElement('span');
      nA.className = 'birth-parent-name ' + (pA.sex === 'M' ? 'male' : 'female');
      nA.textContent = (pA.sex === 'M' ? '♂ ' : '♀ ') + pA.name;
      cA.appendChild(nA);
      lineage.appendChild(cA);
    }
    var heart = document.createElement('span');
    heart.textContent = '♥';
    heart.style.color = '#ff6b9d';
    heart.style.fontSize = '18px';
    lineage.appendChild(heart);
    if (pB) {
      var cB = document.createElement('div');
      cB.className = 'birth-parent-card';
      cB.appendChild(createPortraitEl(pB, 34));
      var nB = document.createElement('span');
      nB.className = 'birth-parent-name ' + (pB.sex === 'M' ? 'male' : 'female');
      nB.textContent = (pB.sex === 'M' ? '♂ ' : '♀ ') + pB.name;
      cB.appendChild(nB);
      lineage.appendChild(cB);
    }

    var grid = $('birth-traits');
    grid.innerHTML = '';
    var sources = pb.candidateTraitSources || {};
    var selectedChanceSum = 0;
    var selectedChanceCount = 0;

    function resolveTraitSource(tid) {
      var s = sources[tid];
      if (!s) {
        var inA = pA && pA.traits.indexOf(tid) !== -1;
        var inB = pB && pB.traits.indexOf(tid) !== -1;
        s = (inA && inB) ? 'BOTH' : (inA ? 'PARENT_A' : (inB ? 'PARENT_B' : 'MUTATION'));
      }
      return s;
    }

    pb.candidateTraitIds.forEach(function (tid) {
      var src = resolveTraitSource(tid);
      var rar = getRarityMeta(tid, false);
      var inheritChance = Engine.getTraitInheritanceChance ? Engine.getTraitInheritanceChance(src) : 0.8;
      var inheritPct = Math.round(inheritChance * 100);
      var srcLabel = '✨ 변이';
      var probText = '발현 ' + inheritPct + '%';
      if (src === 'RECOVERED_PARENT') {
        srcLabel = '🛡 부모 면역';
        probText = '유전 ' + inheritPct + '%';
      } else if (src === 'BOTH') {
        srcLabel = '♥ 부모 공통';
        probText = '유전 ' + inheritPct + '%';
      } else if (src === 'PARENT_A' && pA) {
        srcLabel = (pA.sex === 'M' ? '♂ ' : '♀ ') + pA.name;
        probText = '유전 ' + inheritPct + '%';
      } else if (src === 'PARENT_B' && pB) {
        srcLabel = (pB.sex === 'M' ? '♂ ' : '♀ ') + pB.name;
        probText = '유전 ' + inheritPct + '%';
      }

      var btn = document.createElement('button');
      var active = birthSelectedTraits.indexOf(tid) !== -1;
      if (active) {
        selectedChanceSum += inheritPct;
        selectedChanceCount += 1;
      }
      btn.className = 'hud-btn birth-trait-btn ' + rar.cls + (active ? ' active' : '');

      var topRow = document.createElement('div');
      topRow.className = 'birth-trait-top';
      var rTag = document.createElement('span');
      rTag.className = 'birth-rarity-tag';
      rTag.textContent = rar.stars + ' ' + rar.label;
      var probPill = document.createElement('span');
      probPill.className = 'birth-prob-pill';
      probPill.textContent = probText;
      topRow.appendChild(rTag);
      topRow.appendChild(probPill);

      var tName = document.createElement('span');
      tName.className = 'birth-trait-title';
      tName.textContent = (TRAIT_ICON_MAP[tid] ? (TRAIT_ICON_MAP[tid] + ' ') : '') + (TRAIT_LABEL_MAP[tid] || tid);
      var srcSpan = document.createElement('span');
      srcSpan.className = 'birth-src-meta';
      srcSpan.textContent = srcLabel;
      tName.appendChild(srcSpan);

      var tDesc = document.createElement('span');
      tDesc.className = 'birth-trait-desc';
      tDesc.textContent = TRAIT_DESC_MAP[tid] || '';

      btn.appendChild(topRow);
      btn.appendChild(tName);
      if (tDesc.textContent) btn.appendChild(tDesc);
      btn.addEventListener('click', function () {
        Audio.playClick();
        var idx = birthSelectedTraits.indexOf(tid);
        if (idx === -1) birthSelectedTraits.push(tid);
        else birthSelectedTraits.splice(idx, 1);
        renderBirthModal();
      });
      grid.appendChild(btn);
    });

    var risk = Engine.computeGreedRisk(birthSelectedTraits.length);
    var riskPct = Math.round(risk.sideEffectChance * 100);
    var inhEl = $('birth-inherit-prob');
    if (inhEl) {
      if (selectedChanceCount === 0) {
        inhEl.textContent = '형질 미선택 · 안전 출산';
        inhEl.className = 'safe';
      } else {
        inhEl.textContent = '선택 ' + selectedChanceCount + '개 · 평균 유전 ' + Math.round(selectedChanceSum / selectedChanceCount) + '%';
        inhEl.className = '';
      }
    }
    var riskEl = $('birth-risk-prob');
    if (riskEl) {
      riskEl.textContent = '부작용 출현 ' + riskPct + '%' + (risk.maxSideEffects > 0 ? (' (최대 ' + risk.maxSideEffects + '개)') : '');
      riskEl.className = riskPct >= 70 ? 'danger' : (riskPct >= 35 ? 'warn' : 'safe');
    }
    var fill = $('birth-risk-fill');
    fill.style.width = riskPct + '%';
    fill.style.background = risk.sideEffectChance >= 0.7 ? '#e63946' : (risk.sideEffectChance >= 0.35 ? '#f4a261' : '#2a9d8f');
  }

  function setVillagerTab(tab) {
    activeVillagerTab = (tab === 'LOG' || tab === 'INV') ? tab : 'INFO';
    var infoBtn = $('tab-vil-info');
    var invBtn = $('tab-vil-inv');
    var logBtn = $('tab-vil-log');
    var infoPanel = $('vil-panel-info');
    var invPanel = $('vil-panel-inv');
    var logPanel = $('vil-panel-log');
    if (infoBtn) infoBtn.classList.toggle('active', activeVillagerTab === 'INFO');
    if (invBtn) invBtn.classList.toggle('active', activeVillagerTab === 'INV');
    if (logBtn) logBtn.classList.toggle('active', activeVillagerTab === 'LOG');
    if (infoPanel) infoPanel.classList.toggle('hidden', activeVillagerTab !== 'INFO');
    if (invPanel) invPanel.classList.toggle('hidden', activeVillagerTab !== 'INV');
    if (logPanel) logPanel.classList.toggle('hidden', activeVillagerTab !== 'LOG');
  }

  function renderVillagerInventoryTab(v) {
    var eqBox = $('vil-equip-slots');
    if (eqBox) {
      eqBox.innerHTML = '';
      var slotDefs = [
        { k: 'tool', lbl: '도구' },
        { k: 'weapon', lbl: '무기' },
        { k: 'charm', lbl: '장신구' }
      ];
      slotDefs.forEach(function (sd) {
        var eid = v.equipment && v.equipment[sd.k];
        var meta = eid ? RECIPE_META[eid] : null;
        var card = document.createElement('div');
        card.className = 'inv-slot-card' + (meta ? '' : ' empty');
        if (!meta) {
          card.textContent = sd.lbl + ' 비어있음';
        } else {
          var head = document.createElement('div');
          head.className = 'inv-slot-head';
          head.textContent = (meta.icon || '⚙') + ' ' + meta.label;
          var eff = document.createElement('div');
          eff.className = 'inv-slot-eff';
          eff.textContent = meta.shortEffect || '';
          var act = document.createElement('div');
          act.className = 'inv-slot-actions';
          var btnStore = document.createElement('button');
          btnStore.className = 'hud-btn';
          btnStore.type = 'button';
          btnStore.textContent = '보관';
          btnStore.addEventListener('click', function () {
            Audio.playClick();
            dispatchAndSync({ type: ACTION_TYPES.STORE_ITEM_TO_VAULT, payload: { villagerId: v.id, fromSlot: sd.k } });
          });
          act.appendChild(btnStore);
          card.appendChild(head);
          card.appendChild(eff);
          card.appendChild(act);
        }
        eqBox.appendChild(card);
      });
    }

    var invItems = Array.isArray(v.inventory) ? v.inventory : [];
    if ($('vil-inv-cap')) $('vil-inv-cap').textContent = invItems.length + '/' + (Spec.crafting.maxInventorySlots || 6);
    var grid = $('vil-inv-grid');
    if (grid) {
      grid.innerHTML = '';
      var maxSlots = Spec.crafting.maxInventorySlots || 6;
      for (var i = 0; i < maxSlots; i++) {
        var it = invItems[i];
        var card = document.createElement('div');
        if (!it) {
          card.className = 'inv-slot-card empty';
          card.textContent = '빈 칸';
          grid.appendChild(card);
          continue;
        }
        var meta = RECIPE_META[it.itemId] || { icon: '📦', label: it.itemId, shortEffect: '' };
        card.className = 'inv-slot-card';
        var h = document.createElement('div');
        h.className = 'inv-slot-head';
        h.textContent = (meta.icon || '📦') + ' ' + meta.label + ' ×' + it.qty;
        var e = document.createElement('div');
        e.className = 'inv-slot-eff';
        e.textContent = meta.shortEffect || '';
        var a = document.createElement('div');
        a.className = 'inv-slot-actions';
        if (meta.consumable || meta.category === 'COMFORT' || meta.category === 'CONSUMABLE') {
          var bUse = document.createElement('button');
          bUse.className = 'hud-btn active';
          bUse.type = 'button';
          bUse.textContent = it.itemId === 'wild_cigarette' ? '피우기' : '사용';
          bUse.addEventListener('click', (function (iid) {
            return function () {
              Audio.playClick();
              dispatchAndSync({ type: ACTION_TYPES.USE_VILLAGER_ITEM, payload: { villagerId: v.id, itemId: iid, source: 'INVENTORY' } });
            };
          })(it.itemId));
          a.appendChild(bUse);
        }
        var bPut = document.createElement('button');
        bPut.className = 'hud-btn';
        bPut.type = 'button';
        bPut.textContent = '보관';
        bPut.addEventListener('click', (function (iid) {
          return function () {
            Audio.playClick();
            dispatchAndSync({ type: ACTION_TYPES.STORE_ITEM_TO_VAULT, payload: { villagerId: v.id, itemId: iid } });
          };
        })(it.itemId));
        a.appendChild(bPut);
        card.appendChild(h);
        card.appendChild(e);
        card.appendChild(a);
        grid.appendChild(card);
      }
    }

    var qBox = $('vil-vault-quick');
    if (qBox) {
      qBox.innerHTML = '';
      var vault = state.craftedVault || {};
      var vKeys = Object.keys(vault).filter(function (k) { return vault[k] > 0; });
      if (vKeys.length === 0) {
        var emp = document.createElement('span');
        emp.className = 'chip';
        emp.textContent = '보관함 비어있음';
        qBox.appendChild(emp);
      } else {
        vKeys.forEach(function (iid) {
          var meta = RECIPE_META[iid] || { icon: '📦', label: iid };
          var btn = document.createElement('button');
          btn.className = 'hud-btn';
          btn.type = 'button';
          btn.textContent = (meta.icon || '📦') + ' ' + meta.label + ' ×' + vault[iid] + ' +';
          btn.addEventListener('click', function () {
            Audio.playClick();
            dispatchAndSync({ type: ACTION_TYPES.GIVE_ITEM_FROM_VAULT, payload: { villagerId: v.id, itemId: iid } });
          });
          qBox.appendChild(btn);
        });
      }
    }
  }

  function renderVaultModal() {
    var cap = Engine.getCraftedVaultCapacity ? Engine.getCraftedVaultCapacity(state) : 16;
    var cnt = Engine.getCraftedVaultCount ? Engine.getCraftedVaultCount(state) : 0;
    if ($('vault-cap-badge')) $('vault-cap-badge').textContent = cnt + '/' + cap;

    var sel = $('vault-target-select');
    var prevTarget = sel ? sel.value : '';
    if (sel) {
      sel.innerHTML = '';
      var candidates = state.villagers.filter(function (v) { return v.alive && v.tribe !== 'REBEL_TRIBE' && v.lifeStage !== LIFE_STAGES.CHILD; });
      candidates.forEach(function (v) {
        var opt = document.createElement('option');
        opt.value = v.id;
        opt.textContent = v.name + ' (' + (ROLE_SHORT[v.role] || v.role) + ')';
        sel.appendChild(opt);
      });
      if (prevTarget && candidates.some(function (v) { return v.id === prevTarget; })) sel.value = prevTarget;
    }

    var grid = $('vault-grid');
    if (grid) {
      grid.innerHTML = '';
      var vault = state.craftedVault || {};
      var keys = Object.keys(vault).filter(function (k) {
        if (vault[k] <= 0) return false;
        var m = RECIPE_META[k];
        if (!m) return true;
        if (vaultFilter === 'GEAR') return m.category === 'TOOL' || m.category === 'WEAPON' || m.category === 'CHARM';
        if (vaultFilter === 'COMFORT') return m.category === 'COMFORT' || m.category === 'CONSUMABLE';
        return true;
      });
      if (keys.length === 0) {
        var emp = document.createElement('div');
        emp.className = 'vault-empty';
        emp.textContent = '아직 보관된 생산품이 없습니다. 공방 제작가가 돌도끼·연고·잎담배 등을 만들어 이곳에 채웁니다.';
        grid.appendChild(emp);
      } else {
        keys.forEach(function (iid) {
          var meta = RECIPE_META[iid] || { icon: '📦', label: iid, shortEffect: '', category: 'MATERIAL' };
          var card = document.createElement('div');
          card.className = 'vault-card' + (meta.category === 'COMFORT' ? ' comfort' : '');
          var head = document.createElement('div');
          head.className = 'vault-card-head';
          head.innerHTML = '<span>' + (meta.icon || '📦') + ' ' + meta.label + '</span><span class="vault-card-qty">×' + vault[iid] + '</span>';
          var eff = document.createElement('div');
          eff.className = 'vault-card-eff';
          eff.textContent = meta.shortEffect || '';
          var act = document.createElement('div');
          act.className = 'vault-card-actions';

          var btnGive = document.createElement('button');
          btnGive.className = 'hud-btn';
          btnGive.type = 'button';
          btnGive.textContent = meta.slot ? '장착 지급' : '지급';
          btnGive.addEventListener('click', function () {
            var tid = $('vault-target-select') ? $('vault-target-select').value : '';
            if (!tid) return;
            Audio.playClick();
            dispatchAndSync({ type: ACTION_TYPES.GIVE_ITEM_FROM_VAULT, payload: { villagerId: tid, itemId: iid } });
          });
          act.appendChild(btnGive);

          if (meta.consumable || meta.category === 'COMFORT' || meta.category === 'CONSUMABLE') {
            var btnUse = document.createElement('button');
            btnUse.className = 'hud-btn active';
            btnUse.type = 'button';
            btnUse.textContent = iid === 'wild_cigarette' ? '피우기' : '사용';
            btnUse.addEventListener('click', function () {
              var tid = $('vault-target-select') ? $('vault-target-select').value : '';
              if (!tid) return;
              Audio.playClick();
              dispatchAndSync({ type: ACTION_TYPES.USE_VILLAGER_ITEM, payload: { villagerId: tid, itemId: iid, source: 'VAULT' } });
            });
            act.appendChild(btnUse);
          }

          card.appendChild(head);
          card.appendChild(eff);
          card.appendChild(act);
          grid.appendChild(card);
        });
      }
    }

    var recBox = $('vault-recipes-strip');
    if (recBox) {
      recBox.innerHTML = '';
      var known = Array.isArray(state.discoveredRecipes) ? state.discoveredRecipes : [];
      if (known.length === 0) {
        var c0 = document.createElement('span');
        c0.className = 'chip';
        c0.textContent = '아직 발견한 조합법 없음';
        recBox.appendChild(c0);
      } else {
        known.forEach(function (rid) {
          var rm = RECIPE_META[rid];
          var chip = document.createElement('span');
          chip.className = 'chip';
          chip.textContent = ((rm && rm.icon) || '⚙') + ' ' + ((rm && rm.label) || rid);
          if (rm && rm.shortEffect) chip.title = rm.shortEffect;
          recBox.appendChild(chip);
        });
      }
    }
  }

  function openVaultModal() {
    Audio.unlock();
    Audio.playClick();
    renderVaultModal();
    showModal('modal-vault');
  }

  function renderVillagerThoughtTab(v) {
    var mindEl = $('vil-mind-now');
    if (mindEl) {
      var mindText = '';
      if (v.speechBubble && v.speechBubble.text && state.day - v.speechBubble.day <= 3) {
        mindText = '“' + v.speechBubble.text + '”';
      } else if (v.rebellionReason) {
        mindText = '불만의 원인: ' + v.rebellionReason;
      } else if (v.lastGrievance) {
        mindText = '요즘 신경 쓰이는 일: ' + v.lastGrievance;
      } else if (v.isSick) {
        mindText = '몸 상태가 좋지 않다.';
      } else if (v.hunger >= 60) {
        mindText = '배가 많이 고프다.';
      } else if (v.thirst >= 60) {
        mindText = '목이 타들어 간다.';
      } else {
        mindText = '특별한 말은 없지만 하루를 묵묵히 보내는 중이다.';
      }
      mindEl.textContent = mindText;
    }

    var listEl = $('vil-thought-list');
    if (!listEl) return;
    listEl.innerHTML = '';

    var items = [];
    (Array.isArray(v.thoughtLog) ? v.thoughtLog : []).forEach(function (t) {
      items.push({ day: t.day || 0, kind: t.kind === 'SPEECH' ? 'speech' : 'thought', icon: t.kind === 'SPEECH' ? '💬' : '💭', text: t.text });
    });
    var seenTexts = {};
    items.forEach(function (it) { seenTexts[it.day + '|' + it.text] = true; });
    (Array.isArray(state.logs) ? state.logs : []).forEach(function (lg) {
      if (!lg || !lg.message || !v.name || lg.message.indexOf(v.name) === -1) return;
      var k = lg.day + '|' + lg.message;
      if (seenTexts[k]) return;
      seenTexts[k] = true;
      items.push({ day: lg.day || 0, kind: 'event', icon: '📜', text: lg.message });
    });
    items.sort(function (a, b) { return b.day - a.day; });

    if (items.length === 0) {
      var empty = document.createElement('div');
      empty.className = 'vil-thought-row kind-event';
      empty.textContent = '아직 남겨진 생각이나 발언 기록이 없습니다.';
      listEl.appendChild(empty);
      return;
    }

    items.slice(0, 30).forEach(function (it) {
      var row = document.createElement('div');
      row.className = 'vil-thought-row kind-' + it.kind;
      var dEl = document.createElement('span');
      dEl.className = 'vil-thought-day';
      dEl.textContent = 'D' + it.day;
      var iEl = document.createElement('span');
      iEl.className = 'vil-thought-ico';
      iEl.textContent = it.icon;
      var tEl = document.createElement('span');
      tEl.className = 'vil-thought-txt';
      tEl.textContent = it.text;
      row.appendChild(dEl);
      row.appendChild(iEl);
      row.appendChild(tEl);
      listEl.appendChild(row);
    });
  }

  function openVillagerInspector(villagerId, keepTab) {
    var sameVil = selectedVillagerId === villagerId;
    selectedVillagerId = villagerId;
    var v = state.villagers.find(function (p) { return p.id === villagerId; });
    if (!v) return;
    Audio.unlock();
    Audio.playClick();
    if (!keepTab && !sameVil) activeVillagerTab = 'INFO';
    setVillagerTab(activeVillagerTab);

    $('vil-title').textContent = v.name + (v.sex === 'M' ? ' ♂' : ' ♀');
    $('vil-rename-input').value = v.name;

    var meta = $('vil-meta');
    meta.innerHTML = '';
    var fSpec = Spec.factions[v.faction];
    var isRepVil = isRepresentative(v);
    var metaItems = [
      { t: v.age + '세', c: '' },
      { t: state.regime === 'AUTOCRACY' && v.id === state.leaderId ? '👑 독재자' : '', c: 'good' },
      { t: isRepVil ? '의회 의원' : '', c: 'rep-gold', svg: isRepVil ? REP_BADGE_SVG : null },
      { t: fSpec ? fSpec.label : v.faction, c: '' },
      { t: Spec.roles[v.role] ? Spec.roles[v.role].label : v.role, c: 'good' },
      { t: v.isFeral ? '야성' : (v.spouseId ? '💍 기혼' : (getRomanceTag(v) === '💕' ? '💕 호감' : '')), c: v.isFeral ? 'bad' : 'good' },
      { t: v.isQuarantined ? '🚧 격리' : (v.isSick ? '☣ 감염' : ''), c: 'bad' },
      { t: v.tribe === 'REBEL_TRIBE' ? '🎭 독립 부족' : '', c: 'bad' },
      { t: v.isCastaway ? '🛟 표류자' : '', c: '' },
      { t: ((v.ideology || 0) < -20 ? '🔵 진보 ' : ((v.ideology || 0) > 20 ? '🟠 보수 ' : '⚪ 중립 ')) + Math.round(v.ideology || 0), c: '' },
      { t: (Engine.computeCivicScore ? (Engine.computeCivicScore(v) >= 55 ? '🤝 공동체' : '🧭 개인주의') : ''), c: '' },
      { t: v.isIsolated ? '고립' : '', c: 'bad' },
      { t: v.rebellionReason ? ('⚠ ' + v.rebellionReason) : (v.rebellionStage !== 'NONE' && v.lastGrievance ? ('⚠ ' + v.lastGrievance) : ''), c: 'bad' }
    ];
    metaItems.forEach(function (info) {
      if (!info.t) return;
      var chip = document.createElement('span');
      chip.className = 'chip ' + info.c;
      if (info.svg) chip.appendChild(createIconLabel(info.svg, info.t));
      else chip.textContent = info.t;
      meta.appendChild(chip);
    });

    $('stat-str').textContent = v.stats.strength;
    $('stat-dex').textContent = v.stats.dexterity;
    var chaBonus = Engine.getOfficeCharismaBonus ? Engine.getOfficeCharismaBonus(state, v) : 0;
    $('stat-cha').textContent = chaBonus > 0 ? (v.stats.charisma + ' (+' + chaBonus + ')') : v.stats.charisma;
    $('stat-wil').textContent = v.stats.willpower;

    var vitals = $('vil-vitals');
    vitals.innerHTML = '';
    [
      { t: '❤️ ' + Math.round(v.health), c: v.health <= 0 ? 'bad' : '' },
      { t: '🍖 ' + Math.round(v.hunger), c: v.hunger >= 70 ? 'bad' : '' },
      { t: '💧 ' + Math.round(v.thirst), c: v.thirst >= 70 ? 'bad' : '' },
      { t: '😮‍💨 ' + Math.round(v.fatigue), c: v.fatigue >= 65 ? 'bad' : '' },
      { t: '💢 ' + Math.round(v.stress), c: v.stress >= 60 ? 'bad' : '' },
      { t: '🙏 ' + Math.round(v.faith), c: v.faith <= 30 ? 'bad' : 'good' },
      { t: '🕯 ' + Math.round(v.humanity), c: v.humanity < 0 ? 'bad' : '' }
    ].forEach(function (info) {
      var chip = document.createElement('span');
      chip.className = 'chip ' + info.c;
      chip.textContent = info.t;
      vitals.appendChild(chip);
    });

    var dirBox = $('vil-directive');
    if (dirBox) {
      dirBox.innerHTML = '';
      var canDirect = v.alive && v.lifeStage !== LIFE_STAGES.CHILD && !v.isFeral && v.faction !== FACTION_TYPES.RESISTANCE;
      var curDir = v.workDirective || 'AUTO';
      ['AUTO', 'SURVIVE', 'WORK', 'REST', 'FORAGE', 'WATER'].forEach(function (did) {
        var dm = DIRECTIVE_META[did];
        var dBtn = document.createElement('button');
        dBtn.className = 'hud-btn' + (curDir === did ? ' active' : '');
        dBtn.style.padding = '3px 7px';
        dBtn.style.fontSize = '11px';
        dBtn.disabled = !canDirect;
        dBtn.textContent = dm.icon + ' ' + dm.label;
        dBtn.addEventListener('click', function () {
          Audio.playClick();
          dispatchAndSync({ type: ACTION_TYPES.SET_WORK_DIRECTIVE, payload: { villagerId: v.id, directive: did } });
          openVillagerInspector(v.id);
        });
        dirBox.appendChild(dBtn);
      });
    }

    var roles = $('vil-roles');
    roles.innerHTML = '';
    Object.values(ROLE_TYPES).forEach(function (rid) {
      var btn = document.createElement('button');
      btn.className = 'hud-btn' + (v.role === rid ? ' active' : '');
      btn.style.padding = '3px 7px';
      btn.style.fontSize = '11px';
      btn.textContent = Spec.roles[rid].label;
      btn.addEventListener('click', function () {
        Audio.playClick();
        dispatchAndSync({ type: ACTION_TYPES.ASSIGN_ROLE, payload: { villagerId: v.id, role: rid } });
        openVillagerInspector(v.id);
      });
      roles.appendChild(btn);
    });

    var trBox = $('vil-traits');
    trBox.innerHTML = '';
    function appendTraitChip(id, isBad) {
      var rar = getRarityMeta(id, isBad);
      var chip = document.createElement('span');
      chip.className = 'chip vil-trait-chip ' + rar.cls;
      var icon = TRAIT_ICON_MAP[id] ? (TRAIT_ICON_MAP[id] + ' ') : '';
      var desc = TRAIT_DESC_MAP[id] || '';
      var nameEl = document.createElement('span');
      nameEl.textContent = rar.stars + ' ' + icon + (TRAIT_LABEL_MAP[id] || id);
      chip.appendChild(nameEl);
      if (desc) {
        chip.title = '[' + rar.label + '] ' + desc;
        var descEl = document.createElement('span');
        descEl.className = 'vil-trait-desc';
        descEl.textContent = '· ' + desc;
        chip.appendChild(descEl);
      }
      trBox.appendChild(chip);
    }
    v.traits.forEach(function (tid) {
      var tDef = Spec.traits.baseTraits.find(function (t) { return t.id === tid; });
      appendTraitChip(tid, Boolean(tDef && (tDef.isAbnormal || tDef.castawayOnly)));
    });
    v.sideEffects.forEach(function (sid) {
      appendTraitChip(sid, true);
    });

    var itemBox = $('vil-items');
    itemBox.innerHTML = '';
    ['tool', 'weapon', 'charm'].forEach(function (slot) {
      var eid = v.equipment && v.equipment[slot];
      if (!eid) return;
      var chip = document.createElement('span');
      chip.className = 'chip';
      chip.textContent = '⚙ ' + (RECIPE_LABEL_MAP[eid] || eid);
      itemBox.appendChild(chip);
    });
    v.inventory.forEach(function (it) {
      var chip = document.createElement('span');
      chip.className = 'chip';
      chip.textContent = (RECIPE_LABEL_MAP[it.itemId] || it.itemId) + '×' + it.qty;
      itemBox.appendChild(chip);
    });

    var abKeys = Object.keys(v.antibodies || {}).filter(function (id) { return v.antibodies[id] >= state.day; });
    abKeys.forEach(function (did) {
      var abChip = document.createElement('span');
      abChip.className = 'chip good';
      var dInfo = Spec.vNext.diseaseSystem.diseases[did];
      abChip.textContent = '🛡 ' + (dInfo ? dInfo.label : did);
      trBox.appendChild(abChip);
    });

    var voteBox = $('vil-votes');
    if (voteBox) {
      voteBox.innerHTML = '';
      var vh = Array.isArray(v.voteHistory) ? v.voteHistory.slice(-4).reverse() : [];
      vh.forEach(function (entry) {
        var vChip = document.createElement('span');
        vChip.className = 'chip';
        vChip.textContent = '🗳 D' + entry.day + ' ' + entry.optionLabel;
        vChip.title = entry.title;
        voteBox.appendChild(vChip);
      });
    }

    var relBox = $('vil-relations');
    relBox.innerHTML = '';
    Object.entries(v.relationships || {})
      .filter(function (pair) { return state.villagers.some(function (x) { return x.id === pair[0] && x.alive; }); })
      .sort(function (a, b) { return Math.abs(b[1]) - Math.abs(a[1]); })
      .slice(0, 5)
      .forEach(function (pair) {
        var other = state.villagers.find(function (x) { return x.id === pair[0]; });
        var chip = document.createElement('span');
        chip.className = 'chip ' + (pair[1] >= 45 ? 'good' : (pair[1] <= -15 ? 'bad' : ''));
        var sym = (getSpouseList(v).indexOf(pair[0]) !== -1) ? '💍 ' : (pair[1] >= 45 ? '💕 ' : (pair[1] >= 0 ? '♥ ' : '⚡ '));
        chip.textContent = sym + (other ? other.name : pair[0]) + ' ' + pair[1];
        relBox.appendChild(chip);
      });

    if ($('vil-sec-traits')) $('vil-sec-traits').classList.toggle('hidden', trBox.childNodes.length === 0);
    if ($('vil-sec-items')) $('vil-sec-items').classList.toggle('hidden', itemBox.childNodes.length === 0);
    if ($('vil-sec-votes')) $('vil-sec-votes').classList.toggle('hidden', !voteBox || voteBox.childNodes.length === 0);
    if ($('vil-sec-relations')) $('vil-sec-relations').classList.toggle('hidden', relBox.childNodes.length === 0);

    renderVillagerInventoryTab(v);
    renderVillagerThoughtTab(v);
    showModal('modal-villager');
  }

  var RES_SVG = {
    food: '<svg class="ix-ico" viewBox="0 0 16 16"><ellipse cx="8.5" cy="8" rx="5" ry="3.8" fill="#e07a5f"/><circle cx="10.2" cy="7.2" r="1.2" fill="#f6efe2"/><path d="M2.5 9.5l2.2-1.2" stroke="#f6efe2" stroke-width="2" stroke-linecap="round"/></svg>',
    water: '<svg class="ix-ico" viewBox="0 0 16 16"><path d="M8 2C8 2 3.5 7 3.5 10a4.5 4.5 0 009 0C12.5 7 8 2 8 2z" fill="#4ea8de"/><circle cx="6.6" cy="10.2" r="1.1" fill="#caf0f8"/></svg>',
    wood: '<svg class="ix-ico" viewBox="0 0 16 16"><rect x="2.5" y="6" width="11" height="4.5" rx="2" fill="#9c6644"/><ellipse cx="3.2" cy="8.25" rx="1.5" ry="2.25" fill="#ddb892"/><path d="M6.5 6.5h4M7.5 8.8h4" stroke="#7f4f24" stroke-width="1"/></svg>',
    stone: '<svg class="ix-ico" viewBox="0 0 16 16"><path d="M3 11.5L5.2 5l4.6-1 3.2 4.5-1.5 3.5-8.5-.5z" fill="#9ea7ad"/><path d="M5.2 5l4.6-1 1.4 3.5-5.5.8L5.2 5z" fill="#cfd6db"/></svg>',
    fiber: '<svg class="ix-ico" viewBox="0 0 16 16"><path d="M3 12c2-6 8-6 10-8M3 8c3 4 7 4 10-2" fill="none" stroke="#8ecae6" stroke-width="1.8" stroke-linecap="round"/></svg>',
    herb: '<svg class="ix-ico" viewBox="0 0 16 16"><path d="M8 13V5M8 9c-3 0-4.5-2-4.5-4.5C6 4.5 8 6 8 9zM8 8c3 0 4.5-2 4.5-4.5C10 3.5 8 5 8 8z" fill="#52b788" stroke="#2d6a4f" stroke-width="1"/></svg>',
    hide: '<svg class="ix-ico" viewBox="0 0 16 16"><path d="M4 3h8l1.2 4-1.2 6H4L2.8 7 4 3z" fill="#bc8a5f" stroke="#7f4f24" stroke-width="1"/></svg>',
    weapons: '<svg class="ix-ico" viewBox="0 0 16 16"><path d="M12.5 2.5L6.2 8.8l1 1 6.3-6.3-1-1z" fill="#dfe7ec"/><path d="M4.5 8.5l3 3" stroke="#f4a261" stroke-width="1.8" stroke-linecap="round"/><path d="M5.5 10.5L3 13" stroke="#b07d4f" stroke-width="2" stroke-linecap="round"/></svg>'
  };

  var TECH_UI_SVG = {
    scroll: '<svg class="ix-ico" viewBox="0 0 16 16"><rect x="3" y="2.5" width="10" height="11" rx="1.5" fill="#f3d5a5" stroke="#b07d4f" stroke-width="1"/><path d="M5.5 6h5M5.5 8.5h5M5.5 11h3" stroke="#7f4f24" stroke-width="1.2" stroke-linecap="round"/></svg>',
    check: '<svg class="ix-ico" viewBox="0 0 16 16"><circle cx="8" cy="8" r="6" fill="#2a9d8f"/><path d="M5 8.2l2 2 4-4.2" fill="none" stroke="#f6efe2" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    lock: '<svg class="ix-ico" viewBox="0 0 16 16"><rect x="3.5" y="7" width="9" height="6.5" rx="1.4" fill="#d9a05b"/><path d="M5.5 7V5a2.5 2.5 0 015 0v2" fill="none" stroke="#cfd6db" stroke-width="1.5" stroke-linecap="round"/></svg>',
    trophy: '<svg class="ix-ico" viewBox="0 0 16 16"><path d="M4.5 3h7v3.8a3.5 3.5 0 01-7 0V3z" fill="#ffd166"/><path d="M4.5 4H2.8a1.5 1.5 0 000 3h1.7M11.5 4h1.7a1.5 1.5 0 010 3h-1.7" fill="none" stroke="#f4a261" stroke-width="1.3"/><path d="M8 10.3v2.4M5.5 13h5" stroke="#ffd166" stroke-width="1.6" stroke-linecap="round"/></svg>'
  };

  function createIconLabel(svgMarkup, text) {
    var frag = document.createDocumentFragment();
    if (svgMarkup) {
      var wrap = document.createElement('span');
      wrap.style.display = 'inline-flex';
      wrap.style.alignItems = 'center';
      wrap.innerHTML = svgMarkup;
      frag.appendChild(wrap.firstChild);
    }
    frag.appendChild(document.createTextNode(text));
    return frag;
  }

  function openWorkModal() {
    renderWorkModal();
    showModal('modal-work');
  }

  function renderWorkModal() {
    var sumEl = $('work-role-summary');
    var wrapEl = $('work-table-wrap');
    var badgeEl = $('work-pop-badge');
    if (!sumEl || !wrapEl) return;

    var alive = state.villagers.filter(function (v) { return v.alive && v.tribe !== 'REBEL_TRIBE'; });
    var counts = {};
    ROLE_ORDER.forEach(function (r) { counts[r] = 0; });
    var eligibleCount = 0;
    alive.forEach(function (v) {
      if (v.lifeStage !== LIFE_STAGES.CHILD && !v.isFeral) {
        eligibleCount += 1;
        counts[v.role] = (counts[v.role] || 0) + 1;
      }
    });

    if (badgeEl) badgeEl.textContent = '가용 ' + eligibleCount + '명';

    sumEl.innerHTML = '';
    ROLE_ORDER.forEach(function (rId) {
      var pill = document.createElement('span');
      var cnt = counts[rId] || 0;
      pill.className = 'work-sum-pill' + (cnt === 0 ? ' zero' : '');
      pill.textContent = ROLE_SHORT[rId] + ' ' + cnt;
      sumEl.appendChild(pill);
    });

    var table = document.createElement('table');
    table.className = 'work-table';

    var thead = document.createElement('thead');
    var hRow = document.createElement('tr');
    var thName = document.createElement('th');
    thName.textContent = '생존자';
    hRow.appendChild(thName);
    var thDir = document.createElement('th');
    thDir.textContent = '지침';
    hRow.appendChild(thDir);
    ROLE_ORDER.forEach(function (rId) {
      var th = document.createElement('th');
      th.textContent = ROLE_SHORT[rId];
      hRow.appendChild(th);
    });
    thead.appendChild(hRow);
    table.appendChild(thead);

    var tbody = document.createElement('tbody');
    alive.forEach(function (v) {
      var tr = document.createElement('tr');
      var tdVil = document.createElement('td');
      var vilWrap = document.createElement('div');
      vilWrap.className = 'work-vil-cell';
      var portrait = createPortraitEl(v, 26);
      portrait.style.borderColor = FACTION_CSS[v.faction] || '#adb5bd';
      var vMeta = document.createElement('div');
      vMeta.className = 'work-vil-meta';
      var vName = document.createElement('span');
      vName.className = 'work-vil-name';
      setBadgeTitle(vName, v, v.name);
      var vStats = document.createElement('span');
      vStats.className = 'work-vil-stats';
      vStats.textContent = '힘' + v.stats.strength + ' 솜' + v.stats.dexterity + ' 매' + v.stats.charisma;
      vMeta.appendChild(vName);
      vMeta.appendChild(vStats);
      vilWrap.appendChild(portrait);
      vilWrap.appendChild(vMeta);
      vilWrap.addEventListener('click', function () {
        Audio.playClick();
        followedVillagerId = v.id;
        if (activeScene) activeScene.focusVillager(v.id);
        openVillagerInspector(v.id);
      });
      tdVil.appendChild(vilWrap);
      tr.appendChild(tdVil);

      var eligible = v.lifeStage !== LIFE_STAGES.CHILD && !v.isFeral;
      var tdDir = document.createElement('td');
      if (eligible) {
        var curDir = v.workDirective || 'AUTO';
        var dm = DIRECTIVE_META[curDir] || DIRECTIVE_META.AUTO;
        var dirBtn = document.createElement('button');
        dirBtn.className = 'hud-btn work-dir-btn' + (curDir !== 'AUTO' ? ' active' : '');
        dirBtn.textContent = dm.icon + ' ' + dm.label;
        dirBtn.addEventListener('click', function () {
          Audio.playClick();
          var nextIdx = (DIRECTIVE_CYCLE.indexOf(curDir) + 1) % DIRECTIVE_CYCLE.length;
          dispatchAndSync({
            type: ACTION_TYPES.SET_WORK_DIRECTIVE,
            payload: { villagerId: v.id, directive: DIRECTIVE_CYCLE[nextIdx] }
          });
          renderWorkModal();
        });
        tdDir.appendChild(dirBtn);
      } else {
        tdDir.textContent = '—';
      }
      tr.appendChild(tdDir);

      if (!eligible) {
        var tdStatus = document.createElement('td');
        tdStatus.colSpan = ROLE_ORDER.length;
        tdStatus.className = 'work-status-cell';
        tdStatus.textContent = v.lifeStage === LIFE_STAGES.CHILD ? '아동' : (v.isFeral ? '야성' : '반란군');
        tr.appendChild(tdStatus);
      } else {
        ROLE_ORDER.forEach(function (rId) {
          var td = document.createElement('td');
          var btn = document.createElement('button');
          var isAct = v.role === rId;
          var pStat = Spec.roles[rId] && Spec.roles[rId].primaryStat;
          var isApt = !isAct && pStat && v.stats[pStat] >= 13;
          btn.className = 'work-cell' + (isAct ? ' active' : '') + (isApt ? ' apt' : '');
          btn.textContent = isAct ? '✓' : (isApt ? '·' : '');
          btn.title = ROLE_SHORT[rId];
          btn.addEventListener('click', function () {
            Audio.playClick();
            dispatchAndSync({
              type: ACTION_TYPES.ASSIGN_ROLE,
              payload: { villagerId: v.id, role: rId }
            });
            renderWorkModal();
          });
          td.appendChild(btn);
          tr.appendChild(td);
        });
      }

      tbody.appendChild(tr);
    });

    table.appendChild(tbody);
    wrapEl.innerHTML = '';
    wrapEl.appendChild(table);
  }

  function openTechTreeModal(branch) {
    if (branch && Spec.techTrees[branch]) viewedTechBranch = branch;
    renderTechTreeModal();
    showModal('modal-tech');
  }

  function drawFamilyEdges(canvas, members, marriagePairs) {
    var svg = $('family-edges');
    if (!svg) return;
    while (svg.firstChild) svg.removeChild(svg.firstChild);
    var cRect = canvas.getBoundingClientRect();
    var scaleX = canvas.offsetWidth ? (cRect.width / canvas.offsetWidth) : 1;
    var scaleY = canvas.offsetHeight ? (cRect.height / canvas.offsetHeight) : 1;
    if (!scaleX || !scaleY) return;
    svg.setAttribute('width', String(canvas.scrollWidth));
    svg.setAttribute('height', String(canvas.scrollHeight));

    var nodeEls = {};
    var nodeRects = {};
    canvas.querySelectorAll('.family-node[data-vid]').forEach(function (el) {
      var id = el.getAttribute('data-vid');
      nodeEls[id] = el;
      var r = el.getBoundingClientRect();
      nodeRects[id] = {
        left: (r.left - cRect.left) / scaleX,
        right: (r.right - cRect.left) / scaleX,
        top: (r.top - cRect.top) / scaleY,
        bottom: (r.bottom - cRect.top) / scaleY,
        cx: (r.left - cRect.left + r.width / 2) / scaleX,
        cy: (r.top - cRect.top + r.height / 2) / scaleY
      };
    });
    var villagerMap = {};
    state.villagers.forEach(function (v) { villagerMap[v.id] = v; });

    var NS = 'http://www.w3.org/2000/svg';
    function addSvgPath(d, stroke, width, dash) {
      var p = document.createElementNS(NS, 'path');
      p.setAttribute('d', d);
      p.setAttribute('fill', 'none');
      p.setAttribute('stroke', stroke);
      p.setAttribute('stroke-width', String(width));
      p.setAttribute('stroke-linecap', 'round');
      p.setAttribute('stroke-linejoin', 'round');
      if (dash) p.setAttribute('stroke-dasharray', dash);
      svg.appendChild(p);
      return p;
    }
    function addSvgText(x, y, text, size, fill) {
      var t = document.createElementNS(NS, 'text');
      t.setAttribute('x', String(x));
      t.setAttribute('y', String(y));
      t.setAttribute('text-anchor', 'middle');
      t.setAttribute('dominant-baseline', 'central');
      t.setAttribute('font-size', String(size));
      if (fill) t.setAttribute('fill', fill);
      t.textContent = text;
      svg.appendChild(t);
      return t;
    }

    // 1) 혼인선 (멘델 페디그리 가로 연결 + 다중혼/교차세대 상단 아치)
    var coupleAnchors = {};
    var archIdx = 0;
    (marriagePairs || []).forEach(function (pair) {
      var idA = pair[0];
      var idB = pair[1];
      var rA = nodeRects[idA];
      var rB = nodeRects[idB];
      if (!rA || !rB) return;
      var pairKey = idA < idB ? (idA + '|' + idB) : (idB + '|' + idA);
      var L = rA.left <= rB.left ? rA : rB;
      var R = rA.left <= rB.left ? rB : rA;
      var vA = villagerMap[idA];
      var vB = villagerMap[idB];
      var sameRow = Math.abs(L.cy - R.cy) < 30;
      var gap = R.left - L.right;

      if (sameRow && gap >= -4 && gap <= 60) {
        var midY = (L.cy + R.cy) / 2;
        var midX = (L.right + R.left) / 2;
        addSvgPath('M ' + L.right + ' ' + midY + ' L ' + R.left + ' ' + midY, '#ff8fab', 2.2);
        addSvgText(midX, midY, '♥', 11, '#ff8fab');
        coupleAnchors[pairKey] = { x: midX, y: midY };
      } else {
        var crossGen = vA && vB && (vA.generation || 1) !== (vB.generation || 1);
        var archY = Math.min(L.top, R.top) - 10 - (archIdx % 4) * 7;
        archIdx += 1;
        addSvgPath(
          'M ' + L.cx + ' ' + L.top + ' L ' + L.cx + ' ' + archY + ' L ' + R.cx + ' ' + archY + ' L ' + R.cx + ' ' + R.top,
          '#ff8fab',
          1.6,
          crossGen ? '4,3' : null
        );
        var amx = (L.cx + R.cx) / 2;
        addSvgText(amx, archY, '♥', 10, '#ff8fab');
        coupleAnchors[pairKey] = { x: amx, y: archY };
      }
    });

    // 2) 부모 → 자녀 직각 T자형 혈연 하강선
    var childGroups = {};
    var groupOrder = [];
    members.forEach(function (child) {
      if (!nodeRects[child.id]) return;
      var pIds = [child.parentAId, child.parentBId].filter(function (pid) { return pid && villagerMap[pid]; }).sort();
      if (pIds.length === 0) return;
      var pKey = pIds.join('|');
      if (!childGroups[pKey]) {
        childGroups[pKey] = { pIds: pIds, children: [] };
        groupOrder.push(pKey);
      }
      childGroups[pKey].children.push(child);
    });

    groupOrder.forEach(function (pKey, groupIdx) {
      var grp = childGroups[pKey];
      var pIds = grp.pIds;
      var anchor = coupleAnchors[pKey];
      var startX = null;
      var startY = null;

      if (anchor) {
        startX = anchor.x;
        startY = anchor.y;
      } else {
        var validPRects = pIds.map(function (pid) { return nodeRects[pid]; }).filter(Boolean);
        if (validPRects.length === 0) return;
        startX = validPRects.reduce(function (acc, r) { return acc + r.cx; }, 0) / validPRects.length;
        startY = Math.max.apply(null, validPRects.map(function (r) { return r.bottom; }));
      }

      var cItems = grp.children.map(function (child) {
        var cr = nodeRects[child.id];
        var conflict = pIds.some(function (pid) {
          var parent = villagerMap[pid];
          if (!parent) return false;
          return (parent.faction !== child.faction && (parent.faction === FACTION_TYPES.RESISTANCE || child.faction === FACTION_TYPES.RESISTANCE))
            || Math.abs((parent.ideology || 0) - (child.ideology || 0)) >= 45;
        });
        return { child: child, x: cr.cx, y: cr.top, conflict: conflict };
      });
      if (cItems.length === 0) return;

      var minChildTop = Math.min.apply(null, cItems.map(function (c) { return c.y; }));
      var busY = minChildTop - 16 - (groupIdx % 4) * 6;
      if (minChildTop - startY < 16) {
        busY = (startY + minChildTop) / 2;
      } else if (busY < startY + 8) {
        busY = startY + 8;
      }

      var minX = Math.min.apply(null, [startX].concat(cItems.map(function (c) { return c.x; })));
      var maxX = Math.max.apply(null, [startX].concat(cItems.map(function (c) { return c.x; })));

      addSvgPath('M ' + startX + ' ' + startY + ' L ' + startX + ' ' + busY, 'rgba(155,246,232,0.68)', 1.8);
      if (maxX - minX > 0.5) {
        addSvgPath('M ' + minX + ' ' + busY + ' L ' + maxX + ' ' + busY, 'rgba(155,246,232,0.68)', 1.8);
      }

      cItems.forEach(function (ci) {
        if (ci.conflict) {
          addSvgPath('M ' + ci.x + ' ' + busY + ' L ' + ci.x + ' ' + ci.y, '#ff4d6d', 2.2, '5,4');
          addSvgText(ci.x + 9, (busY + ci.y) / 2, '⚡', 11, '#ff4d6d');
        } else {
          addSvgPath('M ' + ci.x + ' ' + busY + ' L ' + ci.x + ' ' + ci.y, 'rgba(155,246,232,0.72)', 1.8);
        }
      });
    });
  }

  function renderFamilyTree() {
    var canvas = $('family-canvas');
    var familyMembers = state.villagers.filter(function (v) {
      var hasParents = (Array.isArray(v.parentIds) && v.parentIds.length > 0) || Boolean(v.parentAId) || Boolean(v.parentBId);
      var hasChildren = Array.isArray(v.childIds) && v.childIds.length > 0;
      var hasSpouses = (Array.isArray(v.spouseIds) && v.spouseIds.length > 0) || Boolean(v.spouseId);
      return hasParents || hasChildren || hasSpouses;
    });
    var memberMap = {};
    familyMembers.forEach(function (v) { memberMap[v.id] = v; });

    // 배우자 쌍 + 공동 부모 쌍(사망/일부일처 정리 후에도 자녀 기준 유지) 중복 제거 수집
    var pairSeen = {};
    var marriagePairs = [];
    function addMarriagePair(idA, idB) {
      if (!idA || !idB || idA === idB || !memberMap[idA] || !memberMap[idB]) return;
      var key = idA < idB ? (idA + '|' + idB) : (idB + '|' + idA);
      if (pairSeen[key]) return;
      pairSeen[key] = true;
      marriagePairs.push(idA < idB ? [idA, idB] : [idB, idA]);
    }
    familyMembers.forEach(function (v) {
      var spIds = Array.isArray(v.spouseIds) ? v.spouseIds : (v.spouseId ? [v.spouseId] : []);
      spIds.forEach(function (sid) { addMarriagePair(v.id, sid); });
      if (v.parentAId && v.parentBId) addMarriagePair(v.parentAId, v.parentBId);
    });

    var maxGen = 1;
    familyMembers.forEach(function (v) { maxGen = Math.max(maxGen, v.generation || 1); });
    $('family-era').textContent = (state.endlessMode ? '엔딩 이후 · ' : '') + (Spec.regimes[state.regime].label || state.regime);
    $('btn-family-reform').classList.toggle('hidden', !state.endlessMode);
    $('btn-family-reform').disabled = Boolean(state.activeVote) || (state.day - (typeof state.lastRegimeReformDay === 'number' ? state.lastRegimeReformDay : -99) < Spec.vNext.postEnding.regimeReformCooldownDays);
    $('btn-family-reform').title = $('btn-family-reform').disabled ? '다음 개혁을 준비 중입니다.' : '체제 개혁 의제를 상정합니다.';
    var history = $('family-disease-history');
    history.innerHTML = '';
    (state.diseaseChronicle || []).forEach(function (outbreak) {
      var row = document.createElement('span'); row.className = 'family-disease-record';
      row.textContent = '☀ ' + outbreak.diseaseName + ' · ' + outbreak.durationDays + '일 · ' + outbreak.totalInfected + '명 감염 · ' + outbreak.deceasedIds.length + '명 희생';
      history.appendChild(row);
    });
    var svg = $('family-edges');
    canvas.innerHTML = '';
    if (svg) canvas.appendChild(svg);
    if (familyMembers.length === 0) {
      var empty = document.createElement('div');
      empty.className = 'family-empty';
      empty.textContent = '아직 가계에 기록된 혼인·부모·자녀 관계가 없습니다.';
      canvas.appendChild(empty);
      return;
    }

    function buildFamilyNode(v) {
      var node = document.createElement('button');
      node.setAttribute('data-vid', v.id);
      node.className = 'family-node '
        + (!v.alive ? 'dead ' : '')
        + (v.tribe === 'REBEL_TRIBE' ? 'rebel-tribe ' : '')
        + (v.faction === FACTION_TYPES.RESISTANCE ? 'resistance' : (v.faction === FACTION_TYPES.ESCAPIST ? 'escapist' : (v.faction === FACTION_TYPES.SETTLER ? 'settler' : '')));
      var face = createPortraitEl(v, 32);
      var body = document.createElement('div');
      body.className = 'family-node-body';

      var nameSpan = document.createElement('span');
      nameSpan.className = 'family-node-name';
      var sexBadge = document.createElement('span');
      var isMale = v.sex === 'M';
      sexBadge.className = 'family-sex-badge ' + (isMale ? 'male' : 'female');
      sexBadge.textContent = isMale ? '♂' : '♀';
      nameSpan.appendChild(sexBadge);
      var tag = v.tribe === 'REBEL_TRIBE' ? ' 🎭' : (v.lifeStage === LIFE_STAGES.CHILD && v.faction === FACTION_TYPES.RESISTANCE ? ' 🍼반항아' : (v.faction === FACTION_TYPES.RESISTANCE ? ' ⚔' : ''));
      var nameText = document.createTextNode((v.alive ? '' : '🪦 ') + v.name + tag);
      nameSpan.appendChild(nameText);

      var facSpan = document.createElement('span');
      facSpan.className = 'family-node-meta';
      facSpan.textContent = (v.tribe === 'REBEL_TRIBE' ? '독립 부족' : (Spec.factions[v.faction] ? Spec.factions[v.faction].label : v.faction));

      var ideoSpan = document.createElement('span');
      ideoSpan.className = 'family-node-meta';
      ideoSpan.textContent = ((v.ideology || 0) < -20 ? '진보' : ((v.ideology || 0) > 20 ? '보수' : '중립')) + ' · ' + Math.round(v.ideology || 0);

      var trSpan = document.createElement('span');
      trSpan.className = 'family-node-meta';
      var traits = (v.traits || []).slice(0, 2).map(function (id) {
        var rm = getRarityMeta(id, false);
        return rm.stars + (TRAIT_LABEL_MAP[id] || id);
      }).join(' · ');
      trSpan.textContent = traits || '형질 없음';

      var stSpan = document.createElement('span');
      stSpan.className = 'family-node-meta';
      var antibodies = Object.keys(v.antibodies || {}).filter(function (id) { return v.antibodies[id] >= state.day; });
      var illness = v.isSick ? ('☣ ' + ((Spec.vNext.diseaseSystem.diseases[v.infectionType] || {}).label || '감염')) : (antibodies.length ? '🛡 항체 ' + antibodies.length : '');
      var diseaseDeath = Object.values(Spec.vNext.diseaseSystem.diseases).some(function (d) { return v.deathCause && v.deathCause.indexOf(d.label) !== -1; });
      var death = !v.alive && diseaseDeath ? (' · ' + v.deathCause) : '';
      stSpan.textContent = illness + death;

      body.appendChild(nameSpan);
      body.appendChild(facSpan);
      body.appendChild(ideoSpan);
      body.appendChild(trSpan);
      if (stSpan.textContent) body.appendChild(stSpan);

      node.appendChild(face);
      node.appendChild(body);
      node.addEventListener('click', function () { hideModal('modal-family'); openVillagerInspector(v.id); });
      return node;
    }

    var renderedOrder = {};
    for (var g = 1; g <= maxGen; g++) {
      var generationMembers = familyMembers.filter(function (v) { return (v.generation || 1) === g; });
      if (generationMembers.length === 0) continue;

      var genIds = {};
      var adj = {};
      generationMembers.forEach(function (v) {
        genIds[v.id] = true;
        adj[v.id] = [];
      });
      marriagePairs.forEach(function (pair) {
        if (genIds[pair[0]] && genIds[pair[1]]) {
          adj[pair[0]].push(pair[1]);
          adj[pair[1]].push(pair[0]);
        }
      });

      var visited = {};
      var components = [];
      generationMembers.forEach(function (v) {
        if (visited[v.id]) return;
        var queue = [v.id];
        visited[v.id] = true;
        var comp = [];
        while (queue.length > 0) {
          var cur = queue.shift();
          comp.push(memberMap[cur]);
          adj[cur].forEach(function (nxt) {
            if (!visited[nxt]) {
              visited[nxt] = true;
              queue.push(nxt);
            }
          });
        }
        // 부부/다중혼 클러스터 내부 배치 순서 정리
        if (comp.length === 2) {
          comp.sort(function (a, b) {
            if (a.sex === 'M' && b.sex !== 'M') return -1;
            if (a.sex !== 'M' && b.sex === 'M') return 1;
            return 0;
          });
        } else if (comp.length >= 3) {
          var hub = comp[0];
          comp.forEach(function (m) {
            if (adj[m.id].length > adj[hub.id].length) hub = m;
          });
          var arranged = [hub];
          var placed = {};
          placed[hub.id] = true;
          var sideToggle = true;
          adj[hub.id].forEach(function (sid) {
            if (placed[sid]) return;
            placed[sid] = true;
            if (sideToggle) arranged.push(memberMap[sid]);
            else arranged.unshift(memberMap[sid]);
            sideToggle = !sideToggle;
          });
          comp.forEach(function (m) {
            if (!placed[m.id]) {
              placed[m.id] = true;
              arranged.push(m);
            }
          });
          comp = arranged;
        }
        components.push(comp);
      });

      // 2세대 이상은 부모의 이전 세대 가로 평균 위치 기준으로 정렬해 부모 바로 아래에 배치
      if (g >= 2) {
        components.sort(function (cA, cB) {
          function avgParentIdx(comp) {
            var sum = 0;
            var cnt = 0;
            comp.forEach(function (m) {
              [m.parentAId, m.parentBId].forEach(function (pid) {
                if (pid && typeof renderedOrder[pid] === 'number') {
                  sum += renderedOrder[pid];
                  cnt += 1;
                }
              });
            });
            return cnt > 0 ? (sum / cnt) : 99999;
          }
          return avgParentIdx(cA) - avgParentIdx(cB);
        });
      }

      var row = document.createElement('section');
      row.className = 'family-generation';
      var head = document.createElement('h3');
      head.className = 'family-gen-label';
      head.textContent = g + '세대';
      row.appendChild(head);

      var clustersWrap = document.createElement('div');
      clustersWrap.className = 'family-gen-clusters';
      var orderCursor = 0;
      components.forEach(function (comp) {
        var box = document.createElement('div');
        box.className = comp.length > 1 ? 'family-couple-group' : 'family-single-group';
        comp.forEach(function (m) {
          renderedOrder[m.id] = orderCursor;
          orderCursor += 1;
          box.appendChild(buildFamilyNode(m));
        });
        clustersWrap.appendChild(box);
      });
      row.appendChild(clustersWrap);
      canvas.appendChild(row);
    }
    requestAnimationFrame(function () { drawFamilyEdges(canvas, familyMembers, marriagePairs); });
  }

  function renderRebelTribeModal() {
    var rt = state.rebelTribe;
    if (!rt || !rt.founded) return;
    var members = state.villagers.filter(function (v) { return v.alive && v.tribe === 'REBEL_TRIBE'; });
    var sum = $('rebel-tribe-summary');
    sum.innerHTML = '';
    var dipLbl = { HOSTILE: '적대', TRUCE: '불가침', TRADE: '거래 중', WAR: '전면전' };
    [
      '인원 ' + members.length + '명',
      '체제: ' + ((Spec.regimes[rt.regime] && Spec.regimes[rt.regime].label) || rt.regime),
      '외교: ' + (dipLbl[rt.diplomacy] || rt.diplomacy),
      '식량 ' + Math.floor(rt.resources.food || 0),
      '물 ' + Math.floor(rt.resources.water || 0),
      '목재 ' + Math.floor(rt.resources.wood || 0),
      '무기 ~' + Math.floor(rt.resources.weapons || 0),
      (rt.techBranch === 'RAFT' ? '뗏목 ' : '왕궁 ') + Math.round(rt.techProgress || 0)
    ].forEach(function (t) {
      var c = document.createElement('span');
      c.className = 'chip';
      c.textContent = t;
      sum.appendChild(c);
    });
    var memWrap = $('rebel-tribe-members');
    if (memWrap) {
      memWrap.innerHTML = '';
      members.forEach(function (m) {
        var chip = document.createElement('span');
        chip.className = 'rebel-member-chip';
        var actTxt = ACTION_LABEL[m.activity] || '정찰';
        chip.textContent = '🎭 ' + m.name + ' · ' + actTxt;
        memWrap.appendChild(chip);
      });
    }
    var intel = $('rebel-tribe-intel');
    intel.innerHTML = '';
    var logs = (state.logs || []).filter(function (l) {
      return l.type === 'REBEL_INTEL' || l.type === 'REBEL_SECESSION' || l.type === 'DIPLOMACY';
    }).slice(-10).reverse();
    if (logs.length === 0) {
      var none = document.createElement('div');
      none.className = 'chronicle-row';
      none.textContent = '아직 포착된 첩보가 없습니다.';
      intel.appendChild(none);
    } else {
      logs.forEach(function (l) {
        var r = document.createElement('div');
        r.className = 'chronicle-row';
        r.textContent = 'Day ' + l.day + ' · ' + l.message;
        intel.appendChild(r);
      });
    }
  }

  function renderDefectorModal() {
    var req = state.pendingDefectorReturn;
    if (!req) return;
    var v = state.villagers.find(function (x) { return x.id === req.villagerId; });
    var card = $('defector-card');
    if (card) {
      card.innerHTML = '';
      if (v) {
        var p = createPortraitEl(v, 44);
        var info = document.createElement('div');
        info.className = 'vote-target-info';
        var nm = document.createElement('div');
        nm.className = 'vote-target-name';
        nm.textContent = v.name + ' (' + (v.sex === 'F' ? '여' : '남') + ' · ' + v.age + '세)';
        var meta = document.createElement('div');
        meta.className = 'vote-target-meta';
        meta.textContent = (DISPOSITION_LABEL[v.disposition] || v.disposition)
          + ' · 스트레스 ' + Math.round(v.stress || 0)
          + (req.familyNames && req.familyNames.length ? (' · 가족: ' + req.familyNames.join(', ')) : '');
        info.appendChild(nm);
        info.appendChild(meta);
        card.appendChild(p);
        card.appendChild(info);
      }
    }
    var reasonEl = $('defector-reason');
    if (reasonEl) {
      reasonEl.textContent = '동굴 부족에서 반발해 복귀를 요청했습니다 · 사유: ' + (req.reason || '내부 갈등');
    }
  }

  function openRebelTribeModal() {
    renderRebelTribeModal();
    showModal('modal-rebel-tribe');
  }

  function openFamilyTree() { renderFamilyTree(); showModal('modal-family'); }

  function showRebelCutsceneIfNeeded() {
    if (seenRebelCutscene) return;
    if (!state || !state.rebelTribe || !state.rebelTribe.founded) return;
    if (state.phase === GAME_PHASES.ENDED || state.phase === GAME_PHASES.PAUSED_VOTE) return;
    seenRebelCutscene = true;
    var artImg = $('rebel-cutscene-art');
    if (artImg && Bundle.cutscene_rebel_secession) {
      artImg.src = Bundle.cutscene_rebel_secession;
    }
    var members = state.villagers.filter(function (v) { return v.alive && v.tribe === 'REBEL_TRIBE'; });
    var lead = $('rebel-cutscene-lead');
    if (lead) {
      lead.textContent = '가면과 창을 든 ' + members.length + '명이 숲 너머 절벽 은신처로 떠났다.';
    }
    if (Audio.playWarning) Audio.playWarning();
    showModal('modal-rebel-cutscene');
  }

  function showDisasterCutsceneIfNeeded() {
    if (!state || !state.activeIncident) return;
    if (state.phase === GAME_PHASES.ENDED || state.phase === GAME_PHASES.PAUSED_VOTE) return;
    var inc = state.activeIncident;
    var key = inc.id + '_' + inc.dayStarted;
    if (seenDisasterKeys[key]) return;
    var artSrc = null;
    var tagTxt = '재난 경보';
    if (inc.id === 'inc_typhoon' && Bundle.cutscene_typhoon) {
      artSrc = Bundle.cutscene_typhoon;
      tagTxt = '태풍 경보';
    } else if (inc.id === 'inc_blood_moon_omen' && Bundle.ending_collapse_art) {
      artSrc = Bundle.ending_collapse_art;
      tagTxt = '불길한 징조';
    }
    if (!artSrc) return;
    seenDisasterKeys[key] = true;
    var artImg = $('disaster-cutscene-art');
    if (artImg) artImg.src = artSrc;
    if ($('disaster-cutscene-tag')) $('disaster-cutscene-tag').textContent = tagTxt;
    if ($('disaster-cutscene-title')) $('disaster-cutscene-title').textContent = inc.title;
    if ($('disaster-cutscene-lead')) $('disaster-cutscene-lead').textContent = inc.summary || '거센 재난이 섬을 덮쳤습니다.';
    var bWrap = $('disaster-cutscene-badges');
    if (bWrap) {
      bWrap.innerHTML = '';
      ['지속 ' + inc.daysLeft + '일', '모닥불 ' + Math.round(state.campfire), '위험도 ' + inc.severity].forEach(function (txt) {
        var sp = document.createElement('span');
        sp.className = 'badge';
        sp.textContent = txt;
        bWrap.appendChild(sp);
      });
    }
    if (Audio.playWarning) Audio.playWarning();
    if (inc.id !== 'inc_typhoon' && activeScene && activeScene.shake) activeScene.shake(320, 0.01);
    showModal('modal-disaster-cutscene');
  }

  function showMilestoneCutsceneIfNeeded() {
    if (!state || !state.earlyMilestones) return;
    if (state.phase === GAME_PHASES.ENDED
      || state.phase === GAME_PHASES.PAUSED_VOTE
      || state.phase === GAME_PHASES.PAUSED_BIRTH
      || state.phase === GAME_PHASES.PAUSED_FUNERAL
      || state.phase === GAME_PHASES.REGIME_SELECT) return;
    if (($('modal-disaster-cutscene') && $('modal-disaster-cutscene').open)
      || ($('modal-rebel-cutscene') && $('modal-rebel-cutscene').open)
      || ($('modal-disease-epilogue') && $('modal-disease-epilogue').open)
      || ($('modal-milestone-cutscene') && $('modal-milestone-cutscene').open)) return;

    var em = state.earlyMilestones;
    var cfg = null;
    if (em.fireLit && em.fireLitDay > 0 && !seenMilestoneKeys.FIRST_FIRE) {
      seenMilestoneKeys.FIRST_FIRE = true;
      activeMilestoneFocus = 'FIRE';
      cfg = {
        art: Bundle.cutscene_first_fire || null,
        tag: '🔥 첫 불꽃 점화',
        title: '어둠을 가른 첫 모닥불',
        lead: ((em.fireAttempts || 0) + 1) + '번의 시행착오 끝, ' + (em.fireStarterName || '생존자') + '의 손끝에서 마침내 첫 불꽃이 피어올랐습니다.',
        badges: ['Day ' + em.fireLitDay, '시도 ' + ((em.fireAttempts || 0) + 1) + '회', '솜씨 ' + (em.fireStarterDex || '?'), '스트레스 -12', '신앙 +5']
      };
    } else if (em.shelterBuilt && em.shelterBuiltDay > 0 && !seenMilestoneKeys.FIRST_SHELTER) {
      seenMilestoneKeys.FIRST_SHELTER = true;
      activeMilestoneFocus = 'SHELTER';
      cfg = {
        art: Bundle.cutscene_first_shelter || null,
        tag: '🛖 첫 거처 완공',
        title: '바람을 막아준 첫 지붕',
        lead: (em.shelterCollapses > 0 ? em.shelterCollapses + '번의 붕괴를 딛고 ' : '') + (em.shelterBuilderName || '생존자') + '이(가) 해변에 첫 임시 거처를 세웠습니다.',
        badges: ['Day ' + em.shelterBuiltDay, '붕괴 ' + (em.shelterCollapses || 0) + '회', '솜씨 ' + (em.shelterBuilderDex || '?'), '스트레스 -10', '피로 -12']
      };
    }
    if (!cfg) return;

    var artWrap = $('milestone-cutscene-art-wrap');
    var artImg = $('milestone-cutscene-art');
    if (artWrap && artImg) {
      if (cfg.art) {
        artImg.src = cfg.art;
        artWrap.classList.remove('hidden');
      } else {
        artImg.removeAttribute('src');
        artWrap.classList.add('hidden');
      }
    }
    if ($('milestone-cutscene-tag')) $('milestone-cutscene-tag').textContent = cfg.tag;
    if ($('milestone-cutscene-title')) $('milestone-cutscene-title').textContent = cfg.title;
    if ($('milestone-cutscene-lead')) $('milestone-cutscene-lead').textContent = cfg.lead;
    var bWrap = $('milestone-cutscene-badges');
    if (bWrap) {
      bWrap.innerHTML = '';
      cfg.badges.forEach(function (txt) {
        var sp = document.createElement('span');
        sp.className = 'badge';
        sp.textContent = txt;
        bWrap.appendChild(sp);
      });
    }
    if (Audio.playGodPower) Audio.playGodPower();
    showModal('modal-milestone-cutscene');
  }

  function showDiseaseEpilogueIfNeeded() {
    var records = state && Array.isArray(state.diseaseChronicle) ? state.diseaseChronicle : [];
    for (var i = 0; i < records.length; i++) {
      var outbreak = records[i];
      if (seenDiseaseEpilogues[outbreak.outbreakId]) continue;
      seenDiseaseEpilogues[outbreak.outbreakId] = true;
      if (outbreak.totalInfected < Spec.vNext.diseaseSystem.minCutsceneInfections && outbreak.deceasedIds.length === 0) continue;
      var artWrap = $('disease-epilogue-art-wrap');
      var artImg = $('disease-epilogue-art');
      if (artWrap && artImg) {
        if (Bundle.cutscene_disease_eradication) {
          artImg.src = Bundle.cutscene_disease_eradication;
          artWrap.classList.remove('hidden');
        } else {
          artWrap.classList.add('hidden');
        }
      }
      $('disease-epilogue-title').textContent = outbreak.diseaseName + ' 종식';
      $('disease-epilogue-lead').textContent = outbreak.durationDays + '일간의 사투가 끝났다.';
      var statWrap = $('disease-epilogue-stats');
      statWrap.innerHTML = '';
      [outbreak.totalInfected + '명 감염', outbreak.recoveredIds.length + '명 항체 획득', outbreak.deceasedIds.length + '명 희생'].forEach(function (label) {
        var badge = document.createElement('span'); badge.className = 'badge'; badge.textContent = label; statWrap.appendChild(badge);
      });
      var lostNames = outbreak.deceasedIds.map(function (id) {
        var v = state.villagers.find(function (x) { return x.id === id; });
        if (!v) return '';
        var roleTag = v.id === state.leaderId ? '지도자 ' : ((v.generation || 1) === 1 ? '창립자 ' : ((state.representativeIds || []).indexOf(v.id) !== -1 ? '의원 ' : ''));
        return roleTag + v.name;
      }).filter(Boolean);
      $('disease-epilogue-losses').textContent = lostNames.length ? '우리는 ' + lostNames.join(' · ') + '을(를) 잃었다.' : '우리는 한 사람도 잃지 않았다.';
      if ($('disease-epilogue-resolve')) {
        $('disease-epilogue-resolve').textContent = lostNames.length
          ? '하지만, 그래도 우리는 살아간다.'
          : '어떤 역병도 우리의 의지를 꺾을 수 없었다.';
      }
      var survivorWrap = $('disease-epilogue-survivors'); survivorWrap.innerHTML = '';
      var survivors = outbreak.recoveredIds.map(function (id) { return state.villagers.find(function (x) { return x.id === id && x.alive; }); }).filter(Boolean);
      survivors.sort(function (a, b) { return (b.generation || 1) - (a.generation || 1); });
      if (survivors.length > 0) {
        var chip = document.createElement('span');
        chip.className = 'disease-epilogue-survivor-chip';
        chip.textContent = '🌿 생존·항체: ' + survivors.slice(0, 6).map(function (v) {
          return v.name + ((v.generation || 1) > 1 ? '(' + v.generation + '세)' : '');
        }).join(', ') + (survivors.length > 6 ? ' 외 ' + (survivors.length - 6) + '명' : '');
        survivorWrap.appendChild(chip);
      }
      Audio.playEpidemicResolution();
      if (Audio.playReconstructionTheme) Audio.playReconstructionTheme();
      showModal('modal-disease-epilogue');
      break;
    }
  }

  function renderTechTreeModal() {
    var tree = Spec.techTrees[viewedTechBranch];
    var bState = state.tech[viewedTechBranch];
    if (!tree || !bState) return;

    $('tab-tech-raft').classList.toggle('active', viewedTechBranch === 'RAFT');
    $('tab-tech-palace').classList.toggle('active', viewedTechBranch === 'PALACE');

    var priBtn = $('btn-tech-prioritize');
    var isPri = state.priorityBranch === viewedTechBranch;
    priBtn.textContent = isPri ? '✓ 우선 노선' : '우선 노선 지정';
    priBtn.classList.toggle('active', isPri);

    var box = $('tech-tree-nodes');
    box.innerHTML = '';

    tree.stages.forEach(function (st, idx) {
      var isDone = bState.stage > idx;
      var isCurrent = bState.stage === idx && !bState.completed;
      var gateMet = Engine.isTechStageGateMet(state, st);

      if (idx > 0) {
        var c1 = document.createElement('div');
        c1.className = 'tree-connector' + (isDone ? ' done' : '');
        box.appendChild(c1);
      }

      if (st.requiredAgendaId) {
        var agNode = document.createElement('div');
        agNode.className = 'tree-agenda-node' + (gateMet ? ' done' : '');
        var agLeft = document.createElement('span');
        agLeft.appendChild(createIconLabel(TECH_UI_SVG.scroll, st.requiredAgendaLabel || st.requiredAgendaId));
        var agRight = document.createElement('span');
        agRight.appendChild(createIconLabel(gateMet ? TECH_UI_SVG.check : TECH_UI_SVG.lock, gateMet ? '완료' : '미발안'));
        agNode.appendChild(agLeft);
        agNode.appendChild(agRight);
        box.appendChild(agNode);

        var c2 = document.createElement('div');
        c2.className = 'tree-connector' + (gateMet ? ' done' : '');
        box.appendChild(c2);
      }

      var node = document.createElement('div');
      node.className = 'tree-stage-node ' + (isDone ? 'done' : (isCurrent ? 'current' : 'locked'));

      var top = document.createElement('div');
      top.className = 'tree-stage-top';
      var title = document.createElement('span');
      title.textContent = st.stage + '단계 · ' + st.name;
      var badge = document.createElement('span');
      badge.className = 'badge';
      badge.textContent = isDone ? '완료' : (isCurrent ? (gateMet ? '진행 중' : '의제 대기') : '잠김');
      top.appendChild(title);
      top.appendChild(badge);

      var costRow = document.createElement('div');
      costRow.className = 'tree-costs';
      Object.entries(st.cost).forEach(function (pair) {
        var k = pair[0];
        var need = pair[1];
        var have = Math.floor(state.resources[k] || 0);
        var pill = document.createElement('span');
        pill.className = 'cost-pill ' + (isDone || have >= need ? 'ok' : 'lack');
        pill.appendChild(createIconLabel(RES_SVG[k], isDone ? String(need) : (have + '/' + need)));
        costRow.appendChild(pill);
      });

      var pct = isDone ? 100 : (isCurrent ? Math.min(100, Math.round((bState.workProgress / st.workRequired) * 100)) : 0);
      var track = document.createElement('div');
      track.className = 'bar-track';
      var fill = document.createElement('div');
      fill.className = 'bar-fill';
      fill.style.width = pct + '%';
      fill.style.background = isDone ? '#2a9d8f' : (viewedTechBranch === 'PALACE' ? '#2a9d8f' : '#f4a261');
      track.appendChild(fill);

      node.appendChild(top);
      node.appendChild(costRow);
      node.appendChild(track);
      box.appendChild(node);
    });

    var endConn = document.createElement('div');
    endConn.className = 'tree-connector' + (bState.completed ? ' done' : '');
    box.appendChild(endConn);

    var endSpec = Spec.endings[tree.ending];
    var endNode = document.createElement('div');
    endNode.className = 'tree-ending-node';
    endNode.appendChild(createIconLabel(TECH_UI_SVG.trophy, endSpec ? endSpec.subtitle : tree.ending));
    if (viewedTechBranch === 'RAFT' && bState.completed) {
      var launchBtn = document.createElement('button');
      launchBtn.type = 'button';
      launchBtn.className = 'hud-btn tree-launch-btn';
      launchBtn.textContent = '⛵ 지금 출항하기 (엔딩 보기)';
      launchBtn.addEventListener('click', function () {
        Audio.unlock();
        Audio.playGodPower();
        hideModal('modal-tech');
        dispatchAndSync({ type: ACTION_TYPES.LAUNCH_RAFT, payload: { launch: true } });
      });
      endNode.appendChild(launchBtn);
    }
    box.appendChild(endNode);
  }

  function getLogCategory(type) {
    if (type === 'CRUSH' || type === 'MARRIAGE' || type === 'LOVE' || type === 'BIRTH' || type === 'MARRIAGE_LAW') return 'LIFE';
    if (type === 'DEATH' || type === 'FUNERAL' || type === 'FERAL' || type === 'CRITICAL' || type === 'DISEASE') return 'DEATH';
    if (type === 'CLASH' || type === 'ISOLATED' || type === 'AGITATION' || type === 'CULT' || type === 'REBEL' || type === 'CIVIL_WAR' || type === 'SKIRMISH' || type === 'EXILE') return 'WAR';
    return 'CIV';
  }

  function openLiveLogModal() {
    renderLiveLogModal();
    showModal('modal-log');
  }

  function renderLiveLogModal() {
    var listEl = $('live-log-list');
    var titleEl = $('live-log-title');
    if (!listEl || !titleEl) return;

    document.querySelectorAll('#live-log-filters [data-log-filter]').forEach(function (btn) {
      btn.classList.toggle('active', btn.getAttribute('data-log-filter') === liveLogFilter);
    });

    var logs = Array.isArray(state.logs) ? state.logs : [];
    var filtered = liveLogFilter === 'ALL'
      ? logs
      : logs.filter(function (entry) { return getLogCategory(entry.type) === liveLogFilter; });

    titleEl.textContent = '섬 일지 · ' + runId + ' (' + filtered.length + '건)';
    listEl.innerHTML = '';

    if (filtered.length === 0) {
      var empty = document.createElement('div');
      empty.className = 'chronicle-row';
      empty.textContent = '기록된 사건이 없습니다.';
      listEl.appendChild(empty);
      return;
    }

    filtered.slice().reverse().forEach(function (entry) {
      var cat = getLogCategory(entry.type);
      var row = document.createElement('div');
      row.className = 'chronicle-row cat-' + cat.toLowerCase() + (entry.zone ? ' clickable' : '');

      var dayEl = document.createElement('span');
      dayEl.className = 'chronicle-day';
      dayEl.textContent = 'D' + entry.day;

      var msgEl = document.createElement('span');
      msgEl.className = 'chronicle-msg';
      msgEl.textContent = entry.message;

      row.appendChild(dayEl);
      row.appendChild(msgEl);

      if (entry.zone) {
        row.title = entry.zone + ' 구역으로 이동';
        row.addEventListener('click', function () {
          Audio.unlock();
          Audio.playClick();
          hideModal('modal-log');
          if (activeScene) activeScene.focusZone(entry.zone);
        });
      }
      listEl.appendChild(row);
    });
  }

  function renderEndingChronicle() {
    var listEl = $('ending-chronicle');
    var countEl = $('ending-chronicle-count');
    if (!listEl || !countEl) return;

    document.querySelectorAll('#ending-log-filters [data-log-filter]').forEach(function (btn) {
      btn.classList.toggle('active', btn.getAttribute('data-log-filter') === endingLogFilter);
    });

    var logs = Array.isArray(state.logs) ? state.logs : [];
    var filtered = endingLogFilter === 'ALL'
      ? logs
      : logs.filter(function (entry) { return getLogCategory(entry.type) === endingLogFilter; });

    countEl.textContent = '섬 연대기 (' + filtered.length + '건)';
    listEl.innerHTML = '';

    if (filtered.length === 0) {
      var empty = document.createElement('div');
      empty.className = 'chronicle-row';
      empty.textContent = '기록된 사건이 없습니다.';
      listEl.appendChild(empty);
      return;
    }

    filtered.forEach(function (entry) {
      var cat = getLogCategory(entry.type);
      var row = document.createElement('div');
      row.className = 'chronicle-row cat-' + cat.toLowerCase();

      var dayEl = document.createElement('span');
      dayEl.className = 'chronicle-day';
      dayEl.textContent = 'D' + entry.day;

      var msgEl = document.createElement('span');
      msgEl.className = 'chronicle-msg';
      msgEl.textContent = entry.message;

      row.appendChild(dayEl);
      row.appendChild(msgEl);
      listEl.appendChild(row);
    });
  }

  function loadRunHistory() {
    try {
      var raw = localStorage.getItem(RUN_HISTORY_KEY);
      if (!raw) return [];
      var parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      return [];
    }
  }

  function saveRunHistory(list) {
    try {
      localStorage.setItem(RUN_HISTORY_KEY, JSON.stringify(list.slice(0, 15)));
    } catch (e) {
      // ignore storage quota errors
    }
  }

  function downloadTextFile(filename, text, mime) {
    try {
      var blob = new Blob([text], { type: mime || 'text/plain;charset=utf-8' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    } catch (e) {
      // ignore download errors
    }
  }

  function upsertRunBlock(existingText, curRunId, report) {
    var startMarker = '=== [RUN ' + curRunId + '] ===';
    var endMarker = '=== [END ' + curRunId + '] ===';
    var block = startMarker + '\n' + String(report || '').trim() + '\n' + endMarker;
    var text = String(existingText || '');
    var startIdx = text.indexOf(startMarker);
    if (startIdx >= 0) {
      var endIdx = text.indexOf(endMarker, startIdx);
      if (endIdx >= 0) {
        return text.slice(0, startIdx) + block + text.slice(endIdx + endMarker.length);
      }
    }
    var trimmed = text.replace(/\s+$/, '');
    return (trimmed ? (trimmed + '\n\n') : '') + block + '\n';
  }

  function getUnifiedLogText() {
    try {
      return localStorage.getItem(UNIFIED_LOG_STORAGE_KEY) || '';
    } catch (e) {
      return '';
    }
  }

  function writeUnifiedLogToBoundDirectory(curRunId, report) {
    if (!logDirHandle || typeof logDirHandle.getFileHandle !== 'function') return;
    logDirHandle.getFileHandle(UNIFIED_LOG_FILENAME, { create: true })
      .then(function (fh) {
        return fh.getFile().then(function (file) {
          return file.text().catch(function () { return ''; });
        }).then(function (existing) {
          var merged = upsertRunBlock(existing, curRunId, report);
          return fh.createWritable().then(function (w) {
            return w.write(merged).then(function () { return w.close(); });
          });
        });
      })
      .catch(function () {});
  }

  function persistSessionLog(isEnding) {
    if (!state) return;
    var report = buildAnalysisReportText(state, rngSeed, runId);
    var merged = upsertRunBlock(getUnifiedLogText(), runId, report);
    try {
      localStorage.setItem(UNIFIED_LOG_STORAGE_KEY, merged);
    } catch (e) {}

    var isLocalHost = typeof window !== 'undefined' && window.location && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');
    if (isLocalHost && (window.location.protocol === 'http:' || window.location.protocol === 'https:') && typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
      try {
        var payload = JSON.stringify({
          runId: runId,
          seed: rngSeed,
          day: state.day,
          regime: state.regime,
          ending: state.ending || null,
          report: report
        });
        navigator.sendBeacon('/api/run-log', new Blob([payload], { type: 'application/json' }));
      } catch (e) {}
    }

    if (logDirHandle) {
      writeUnifiedLogToBoundDirectory(runId, report);
    }

    if (isEnding && typeof window !== 'undefined' && window.location && window.location.protocol === 'file:' && !autoDownloadedRunIds[runId] && !logDirHandle) {
      autoDownloadedRunIds[runId] = true;
      autoDownloadedAt[runId] = Date.now();
      downloadTextFile(UNIFIED_LOG_FILENAME, merged, 'text/plain;charset=utf-8');
    }
  }

  function buildAnalysisReportText(st, seed, curRunId) {
    var lines = [];
    var endSpec = st.ending ? (Spec.endings[st.ending] || { title: st.ending, subtitle: '' }) : { title: '진행 중', subtitle: '' };
    var title = (st.ending === 'ENDING_SURVIVAL_LEGEND' && st.endingLegend) ? st.endingLegend.title : endSpec.title;
    var sub = (st.ending === 'ENDING_SURVIVAL_LEGEND' && st.endingLegend) ? st.endingLegend.subtitle : endSpec.subtitle;

    lines.push('=== islandX 판 분석 로그 ===');
    lines.push('플레이 ID: ' + (curRunId || runId) + ' | 시드: ' + seed + ' | 체제: ' + st.regime + ' | 일수: Day ' + st.day);
    lines.push('엔딩: ' + title + (sub ? (' (' + sub + ')') : ''));
    if (st.endingReason) lines.push('엔딩 사유: ' + st.endingReason);
    lines.push('거점: ' + st.mainCampZone + ' | 시대: ' + st.civStage + ' | 혼인법: ' + (st.marriageLaw || 'OPEN'));
    lines.push('자원: 식량=' + Math.round(st.resources.food) + ', 물=' + Math.round(st.resources.water)
      + ', 목재=' + Math.round(st.resources.wood) + ', 석재=' + Math.round(st.resources.stone)
      + ', 무기=' + Math.round(st.resources.weapons) + ', 모닥불=' + Math.round(st.campfire));
    lines.push('테크: RAFT ' + st.tech.RAFT.stage + '/4 (' + Math.round(st.tech.RAFT.workProgress) + '), PALACE ' + st.tech.PALACE.stage + '/4 (' + Math.round(st.tech.PALACE.workProgress) + ')');
    lines.push('출생/사망: ' + st.totalBirths + ' / ' + st.totalDeaths + ' | 발견 조합법: ' + st.discoveredRecipes.length + '종');
    lines.push('');

    var deathCounts = {};
    var rebelCounts = {};
    st.villagers.forEach(function (v) {
      if (!v.alive && v.deathCause) {
        deathCounts[v.deathCause] = (deathCounts[v.deathCause] || 0) + 1;
      }
      if (v.rebellionReason) {
        rebelCounts[v.rebellionReason] = (rebelCounts[v.rebellionReason] || 0) + 1;
      }
    });
    lines.push('[사망 사유 집계]');
    var dKeys = Object.keys(deathCounts);
    lines.push(dKeys.length ? dKeys.map(function (k) { return '- ' + k + ': ' + deathCounts[k] + '명'; }).join('\n') : '- 없음');
    lines.push('[반란 합류 사유 집계]');
    var rbKeys = Object.keys(rebelCounts);
    lines.push(rbKeys.length ? rbKeys.map(function (k) { return '- ' + k + ': ' + rebelCounts[k] + '명'; }).join('\n') : '- 없음');
    lines.push('');

    var diag = st.diagnostics || { dailySnapshots: [], relationEvents: [] };
    lines.push('[관계 변화 이벤트 (최근 ' + Math.min(120, (diag.relationEvents || []).length) + '건)]');
    var relEvs = (diag.relationEvents || []).slice(-120);
    if (relEvs.length === 0) {
      lines.push('- 기록 없음');
    } else {
      relEvs.forEach(function (e) {
        lines.push('D' + e.day + ' [' + e.kind + '] ' + e.a + ' ↔ ' + e.b + ' (' + e.score + ') · ' + e.reason);
      });
    }
    lines.push('');

    lines.push('[전체 캐릭터 상세]');
    var vById = {};
    st.villagers.forEach(function (v) { vById[v.id] = v; });
    st.villagers.forEach(function (v) {
      var relArr = Object.keys(v.relationships || {}).map(function (oid) {
        return { name: vById[oid] ? vById[oid].name : oid, score: v.relationships[oid] };
      }).sort(function (a, b) { return Math.abs(b.score) - Math.abs(a.score); }).slice(0, 3);
      var relTxt = relArr.map(function (r) { return r.name + ':' + Math.round(r.score); }).join(', ');
      var status = v.alive ? ('생존(' + v.zone + ')') : ('사망 D' + (v.deathDay || '?') + ' 사인:' + (v.deathCause || '불명'));
      lines.push('- ' + v.name + ' [' + (v.sex === 'F' ? '여' : '남') + '/' + v.age + '세/' + (v.generation || 1) + '세] '
        + v.disposition + ' | ' + v.role + ' | ' + status
        + (v.rebellionReason ? (' | 반란:' + v.rebellionReason) : '')
        + ' | 형질:' + (v.traits || []).join(',')
        + ' | HP:' + Math.round(v.health) + ' STR:' + Math.round(v.stress) + ' FTH:' + Math.round(v.faith) + ' HUM:' + Math.round(v.humanity)
        + (relTxt ? (' | 주요관계[' + relTxt + ']') : ''));
    });
    lines.push('');

    lines.push('[5일 단위 추이]');
    (diag.dailySnapshots || []).forEach(function (sn) {
      lines.push('D' + sn.day + ' 생존:' + sn.alive + '(남' + sn.males + '/여' + sn.females + ') 식량:' + sn.food + ' 물:' + sn.water
        + ' 목:' + sn.wood + ' 돌:' + sn.stone + ' 불:' + sn.campfire
        + ' STR:' + sn.avgStress + ' FTH:' + sn.avgFaith + ' HP:' + sn.avgHealth
        + ' 날씨:' + sn.weather + (sn.activeWar ? (' [내전 반란:' + sn.rebels + ']') : ''));
    });
    lines.push('');

    lines.push('[전체 연대기 (' + (st.logs || []).length + '건)]');
    (st.logs || []).forEach(function (l) {
      lines.push('D' + l.day + ' [' + l.type + '] ' + l.message);
    });
    return lines.join('\n');
  }

  function archiveEndedRunIfNeeded() {
    if (runArchivedForEnding || !state || state.phase !== GAME_PHASES.ENDED) return;
    runArchivedForEnding = true;
    var history = loadRunHistory();
    var endTitle = (state.ending === 'ENDING_SURVIVAL_LEGEND' && state.endingLegend)
      ? state.endingLegend.title
      : ((Spec.endings[state.ending] && Spec.endings[state.ending].title) || state.ending);
    history.unshift({
      runId: runId,
      timestamp: new Date().toISOString(),
      seed: rngSeed,
      regime: state.regime,
      day: state.day,
      ending: state.ending,
      endingTitle: endTitle,
      endingReason: state.endingReason,
      alive: state.villagers.filter(function (v) { return v.alive; }).length,
      totalBirths: state.totalBirths,
      totalDeaths: state.totalDeaths,
      report: buildAnalysisReportText(state, rngSeed, runId)
    });
    saveRunHistory(history);
    persistSessionLog(true);
  }

  function renderEndingModal() {
    if (state.ending === 'ENDING_SURVIVAL_LEGEND' && !state.endingLegend && Engine.computeSurvivalLegendEpilogue) {
      state.endingLegend = Engine.computeSurvivalLegendEpilogue(state);
    }
    var endSpec = Spec.endings[state.ending] || { title: '종료', subtitle: '' };
    var displayTitle = (state.ending === 'ENDING_SURVIVAL_LEGEND' && state.endingLegend)
      ? state.endingLegend.title
      : endSpec.title;
    var displaySub = (state.ending === 'ENDING_SURVIVAL_LEGEND' && state.endingLegend)
      ? state.endingLegend.subtitle
      : endSpec.subtitle;
    $('ending-title').textContent = displayTitle;
    $('ending-sub').textContent = displaySub + ' · ID ' + runId;

    var artWrap = $('ending-art-wrap');
    var artImg = $('ending-art-img');
    if (artWrap && artImg) {
      var artSrc = null;
      if (state.ending === 'ENDING_PALACE_SETTLEMENT' && Bundle.ending_palace_art) {
        artSrc = Bundle.ending_palace_art;
      } else if (state.ending === 'ENDING_RAFT_ESCAPE' && Bundle.ending_raft_art) {
        artSrc = Bundle.ending_raft_art;
      } else if (state.ending === 'ENDING_CIVIL_WAR_COLLAPSE' && Bundle.ending_collapse_art) {
        artSrc = Bundle.ending_collapse_art;
      } else if (state.ending === 'ENDING_SURVIVAL_LEGEND' && Bundle.ending_legend_art) {
        artSrc = Bundle.ending_legend_art;
      } else if (state.ending === 'ENDING_REBEL_REVOLUTION' && Bundle.cutscene_rebel_secession) {
        artSrc = Bundle.cutscene_rebel_secession;
      }
      if (artSrc) {
        artImg.src = artSrc;
        artWrap.classList.remove('hidden');
      } else {
        artImg.removeAttribute('src');
        artWrap.classList.add('hidden');
      }
    }

    var castEl = $('ending-cast');
    if (castEl) {
      castEl.innerHTML = '';
      var aliveList = state.villagers.filter(function (v) { return v.alive; });
      var showcase = aliveList.length > 0
        ? aliveList
        : state.villagers.slice(-6);
      var isFallen = aliveList.length === 0;
      showcase.forEach(function (v) {
        var card = document.createElement('div');
        card.className = 'ending-cast-card' + (isFallen || !v.alive ? ' fallen' : '');
        var p = createPortraitEl(v, 52);
        p.style.borderColor = FACTION_CSS[v.faction] || '#adb5bd';
        var nm = document.createElement('div');
        nm.className = 'ending-cast-name';
        nm.textContent = v.name;
        var meta = document.createElement('div');
        meta.className = 'ending-cast-meta';
        meta.textContent = (v.sex === 'F' ? '여' : '남') + ' · ' + v.age + '세 · ' + (v.generation || 1) + '세';
        var roleEl = document.createElement('div');
        roleEl.className = 'ending-cast-role';
        roleEl.textContent = v.alive
          ? ((v.tribe === 'REBEL_TRIBE' || v.faction === FACTION_TYPES.RESISTANCE) ? '🎭 레지스탕스' : (ROLE_SHORT[v.role] || '미정'))
          : ('✝ ' + (v.deathCause || '사망'));
        card.appendChild(p);
        card.appendChild(nm);
        card.appendChild(meta);
        card.appendChild(roleEl);
        castEl.appendChild(card);
      });
    }

    var stats = $('ending-stats');
    stats.innerHTML = '';
    var aliveCount = state.villagers.filter(function (v) { return v.alive; }).length;
    [
      ['생존 일수', state.day + '일'],
      ['생존자', aliveCount + '명'],
      ['출생 / 사망', state.totalBirths + ' / ' + state.totalDeaths],
      ['발견 조합법', state.discoveredRecipes.length + '종']
    ].forEach(function (pair) {
      var box = document.createElement('div');
      box.className = 'stat-box';
      var val = document.createElement('div');
      val.className = 'stat-val';
      val.textContent = pair[1];
      var lbl = document.createElement('div');
      lbl.className = 'stat-lbl';
      lbl.textContent = pair[0];
      box.appendChild(val);
      box.appendChild(lbl);
      stats.appendChild(box);
    });

    endingLogFilter = 'ALL';
    renderEndingChronicle();
    archiveEndedRunIfNeeded();

    var histBtn = $('btn-ending-history');
    if (histBtn) {
      var savedRuns = loadRunHistory();
      histBtn.classList.toggle('hidden', savedRuns.length === 0);
      histBtn.textContent = '전체 판 기록 (' + savedRuns.length + ')';
    }

    var canEndless = Spec.endlessMode.allowContinueFrom.indexOf(state.ending) !== -1;
    $('btn-ending-endless').classList.toggle('hidden', !canEndless);
    $('btn-ending-depart').classList.toggle('hidden', state.ending !== 'ENDING_RAFT_ESCAPE');
  }

  function bindDOM() {
    $('hud-res-strip').addEventListener('click', function () {
      Audio.playClick();
      this.classList.toggle('expanded');
    });

    $('btn-mute').addEventListener('click', function () {
      Audio.unlock();
      this.innerHTML = Audio.toggleMute() ? MUTE_SVG_OFF : MUTE_SVG_ON;
    });

    $('btn-open-log').addEventListener('click', function () {
      Audio.unlock();
      Audio.playClick();
      openLiveLogModal();
    });

    $('btn-live-log-close').addEventListener('click', function () {
      hideModal('modal-log');
    });

    if ($('btn-log-dir-bind')) {
      $('btn-log-dir-bind').addEventListener('click', function () {
        Audio.unlock();
        Audio.playClick();
        if (typeof window.showDirectoryPicker !== 'function') {
          showToast('이 브라우저는 폴더 연결을 지원하지 않습니다. play-with-logs.cmd를 사용하세요.', state.mainCampZone);
          return;
        }
        window.showDirectoryPicker({ mode: 'readwrite' }).then(function (handle) {
          logDirHandle = handle;
          $('btn-log-dir-bind').textContent = '✓ logs 연결됨';
          $('btn-log-dir-bind').classList.add('active');
          persistSessionLog(false);
        }).catch(function () {});
      });
    }

    function copyTextToClipboard(text) {
      if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        return navigator.clipboard.writeText(text).catch(function () {
          return fallbackCopyText(text);
        });
      }
      return fallbackCopyText(text);
    }

    function fallbackCopyText(text) {
      return new Promise(function (resolve) {
        try {
          var ta = document.createElement('textarea');
          ta.value = text;
          ta.style.position = 'fixed';
          ta.style.opacity = '0';
          document.body.appendChild(ta);
          ta.select();
          document.execCommand('copy');
          document.body.removeChild(ta);
        } catch (e) {}
        resolve();
      });
    }

    function flashBtn(btn, msg) {
      if (!btn) return;
      if (!btn.dataset.origLabel) btn.dataset.origLabel = btn.textContent;
      btn.textContent = msg;
      setTimeout(function () { btn.textContent = btn.dataset.origLabel; }, 2000);
    }

    function buildCompactIssueBody(st, seed, curRunId) {
      var full = buildAnalysisReportText(st, seed, curRunId);
      var parts = full.split('[전체 연대기');
      var head = (parts[0] || '').trim();
      var chronLines = parts[1] ? parts[1].split('\n').slice(1).filter(function (l) {
        return l && !/\[(IMMUNITY|CONTAGION|DEBATE|CRUSH|LOVE)\]/.test(l);
      }) : [];
      var tail = chronLines.slice(-25).join('\n');
      var body = '### 플레이 로그 요약 (`' + curRunId + '`)\n\n```\n' + head.slice(0, 2200) + '\n```\n\n';
      if (tail) body += '#### 주요 사건 (최근 25건)\n```\n' + tail.slice(0, 1400) + '\n```\n';
      return body.slice(0, 3800);
    }

    if ($('btn-live-log-copy')) {
      $('btn-live-log-copy').addEventListener('click', function () {
        Audio.playClick();
        var btn = $('btn-live-log-copy');
        copyTextToClipboard(buildAnalysisReportText(state, rngSeed, runId)).then(function () {
          flashBtn(btn, '복사됨 ✓');
        });
      });
    }

    $('btn-live-log-export').addEventListener('click', function () {
      Audio.unlock();
      Audio.playClick();
      var merged = upsertRunBlock(getUnifiedLogText(), runId, buildAnalysisReportText(state, rngSeed, runId));
      try { localStorage.setItem(UNIFIED_LOG_STORAGE_KEY, merged); } catch (e) {}
      if (logDirHandle) {
        writeUnifiedLogToBoundDirectory(runId, buildAnalysisReportText(state, rngSeed, runId));
      } else {
        downloadTextFile(UNIFIED_LOG_FILENAME, merged, 'text/plain;charset=utf-8');
      }
    });

    document.querySelectorAll('#live-log-filters [data-log-filter]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        Audio.playClick();
        liveLogFilter = btn.getAttribute('data-log-filter') || 'ALL';
        renderLiveLogModal();
      });
    });

    $('hud-war-pill').addEventListener('click', function () {
      Audio.unlock();
      Audio.playClick();
      if (activeScene) activeScene.focusZone(state.mainCampZone);
    });

    $('crit-text').addEventListener('click', function () {
      if (!activeCriticalId) return;
      Audio.unlock();
      Audio.playClick();
      followedVillagerId = activeCriticalId;
      if (activeScene) activeScene.focusVillager(activeCriticalId);
      updateRoster();
    });

    $('btn-crit-survive').addEventListener('click', function () {
      if (!activeCriticalId) return;
      Audio.unlock();
      Audio.playClick();
      dispatchAndSync({ type: ACTION_TYPES.SET_WORK_DIRECTIVE, payload: { villagerId: activeCriticalId, directive: 'SURVIVE' } });
    });

    $('btn-crit-work').addEventListener('click', function () {
      if (!activeCriticalId) return;
      Audio.unlock();
      Audio.playClick();
      dispatchAndSync({ type: ACTION_TYPES.SET_WORK_DIRECTIVE, payload: { villagerId: activeCriticalId, directive: 'WORK' } });
    });

    $('hud-regime').addEventListener('click', function () {
      Audio.unlock();
      Audio.playClick();
      if (state.regime === 'AUTOCRACY' && state.leaderId) {
        followedVillagerId = state.leaderId;
        if (activeScene) activeScene.focusVillager(state.leaderId);
        updateRoster();
      } else if (state.regime === 'REPUBLIC' && Array.isArray(state.representativeIds) && state.representativeIds.length > 0) {
        var targetId = state.representativeIds[repCycleIndex % state.representativeIds.length];
        repCycleIndex += 1;
        followedVillagerId = targetId;
        if (activeScene) activeScene.focusVillager(targetId);
        updateRoster();
      }
    });

    document.querySelectorAll('#speed-controls [data-speed]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        if (isUserPopupOpen()) return;
        Audio.unlock();
        Audio.playClick();
        dispatchAndSync({ type: ACTION_TYPES.SET_SPEED, payload: { speed: Number(btn.getAttribute('data-speed')) } });
      });
    });

    USER_POPUP_IDS.forEach(function (id) {
      var dlg = $(id);
      if (dlg) {
        dlg.addEventListener('close', function () {
          if (state && $('speed-controls')) updateHUD();
        });
      }
    });

    $('btn-step-tick').addEventListener('click', function () {
      Audio.unlock();
      Audio.playClick();
      if (state.phase === GAME_PHASES.PLAYING || state.phase === GAME_PHASES.CIVIL_WAR) {
        dayProgress = 0;
        dispatchAndSync({ type: ACTION_TYPES.TICK });
        if (state.phase === GAME_PHASES.PLAYING || state.phase === GAME_PHASES.CIVIL_WAR) {
          dispatchAndSync({ type: ACTION_TYPES.SET_SPEED, payload: { speed: 0 } });
        }
      }
    });

    document.querySelectorAll('#colony-directive-bar [data-colony-dir]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        Audio.unlock();
        Audio.playClick();
        dispatchAndSync({
          type: ACTION_TYPES.SET_WORK_DIRECTIVE,
          payload: { all: true, directive: btn.getAttribute('data-colony-dir') }
        });
      });
    });

    document.querySelectorAll('[data-branch]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        Audio.unlock();
        Audio.playClick();
        openTechTreeModal(btn.getAttribute('data-branch'));
      });
    });

    document.querySelectorAll('[data-tech-tab]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        Audio.playClick();
        viewedTechBranch = btn.getAttribute('data-tech-tab');
        renderTechTreeModal();
      });
    });

    $('btn-tech-prioritize').addEventListener('click', function () {
      Audio.playClick();
      dispatchAndSync({ type: ACTION_TYPES.SET_PRIORITY_BRANCH, payload: { branch: viewedTechBranch } });
      renderTechTreeModal();
    });

    if ($('hud-build-pill')) {
      $('hud-build-pill').addEventListener('click', function () {
        Audio.unlock();
        Audio.playClick();
        openTechTreeModal(state.priorityBranch || 'RAFT');
      });
    }

    $('btn-tech-close').addEventListener('click', function () {
      hideModal('modal-tech');
    });

    $('btn-open-family').addEventListener('click', openFamilyTree);
    if ($('btn-open-vault')) $('btn-open-vault').addEventListener('click', openVaultModal);
    if ($('btn-vault-close')) $('btn-vault-close').addEventListener('click', function () { hideModal('modal-vault'); });
    document.querySelectorAll('[data-vault-filter]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        Audio.playClick();
        vaultFilter = btn.getAttribute('data-vault-filter') || 'ALL';
        document.querySelectorAll('[data-vault-filter]').forEach(function (b) { b.classList.toggle('active', b === btn); });
        renderVaultModal();
      });
    });
    $('btn-family-close').addEventListener('click', function () { hideModal('modal-family'); });
    $('btn-family-reform').addEventListener('click', function () {
      hideModal('modal-family');
      dispatchAndSync({ type: ACTION_TYPES.PROPOSE_REGIME_REFORM });
    });
    if ($('btn-regime-reform')) {
      $('btn-regime-reform').addEventListener('click', function () {
        Audio.unlock();
        Audio.playClick();
        dispatchAndSync({ type: ACTION_TYPES.PROPOSE_REGIME_REFORM });
      });
    }
    if ($('btn-rebel-tribe')) {
      $('btn-rebel-tribe').addEventListener('click', function () {
        Audio.unlock();
        Audio.playClick();
        openRebelTribeModal();
      });
    }
    if ($('btn-rebel-close')) {
      $('btn-rebel-close').addEventListener('click', function () { hideModal('modal-rebel-tribe'); });
    }
    if ($('btn-defector-accept')) {
      $('btn-defector-accept').addEventListener('click', function () {
        Audio.unlock();
        Audio.playClick();
        hideModal('modal-defector');
        dispatchAndSync({ type: ACTION_TYPES.RESOLVE_DEFECTOR_RETURN, payload: { accept: true } });
      });
    }
    if ($('btn-defector-reject')) {
      $('btn-defector-reject').addEventListener('click', function () {
        Audio.unlock();
        Audio.playClick();
        hideModal('modal-defector');
        dispatchAndSync({ type: ACTION_TYPES.RESOLVE_DEFECTOR_RETURN, payload: { accept: false } });
      });
    }
    if ($('btn-humor-notice-close')) {
      $('btn-humor-notice-close').addEventListener('click', function () {
        Audio.playClick();
        $('humor-notice-bar').classList.add('hidden');
      });
    }
    document.querySelectorAll('[data-rebel-dip]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        Audio.unlock();
        Audio.playGavel();
        dispatchAndSync({ type: ACTION_TYPES.REBEL_DIPLOMACY, payload: { mode: btn.getAttribute('data-rebel-dip') } });
        renderRebelTribeModal();
      });
    });
    ['btn-disease-skip', 'btn-disease-continue'].forEach(function (id) {
      $(id).addEventListener('click', function () { Audio.playClick(); hideModal('modal-disease-epilogue'); });
    });
    ['btn-rebel-cutscene-skip', 'btn-rebel-cutscene-continue'].forEach(function (id) {
      if ($(id)) $(id).addEventListener('click', function () { Audio.playClick(); hideModal('modal-rebel-cutscene'); });
    });
    if ($('hud-storage-warn')) {
      $('hud-storage-warn').addEventListener('click', function () {
        Audio.playClick();
        if (!activeScene || !Array.isArray(state.storages)) return;
        var worst = state.storages.filter(function (s) { return s.built && s.hp < s.maxHp; })
          .sort(function (a, b) { return (a.hp / a.maxHp) - (b.hp / b.maxHp); })[0];
        if (worst) {
          followedVillagerId = null;
          activeScene.cameras.main.pan(worst.x, worst.y, 400, 'Sine.easeInOut');
          var hpPct = Math.round((worst.hp / Math.max(1, worst.maxHp)) * 100);
          activeScene.spawnFloat(worst.x, worst.y - 44, worst.name + ' ' + hpPct + '%', worst.destroyed ? '#ff5a66' : '#ffd166');
        }
      });
    }
    ['btn-disaster-skip', 'btn-disaster-continue'].forEach(function (id) {
      if ($(id)) $(id).addEventListener('click', function () {
        Audio.playClick();
        hideModal('modal-disaster-cutscene');
        if (activeScene && state.activeIncident) {
          if (state.activeIncident.id === 'inc_typhoon' && activeScene.focusTyphoon) {
            activeScene.focusTyphoon();
          } else if ((state.activeIncident.id === 'inc_wild_boar_raid' || state.activeIncident.id === 'inc_beast_pack_prowl' || state.activeIncident.id === 'inc_ferocious_beast' || state.activeIncident.id === 'inc_tiger_hunt') && activeScene.focusBeast) {
            activeScene.focusBeast();
          } else {
            activeScene.focusZone(state.activeIncident.zone);
          }
        }
      });
    });
    ['btn-milestone-skip', 'btn-milestone-continue'].forEach(function (id) {
      if ($(id)) $(id).addEventListener('click', function () {
        Audio.playClick();
        hideModal('modal-milestone-cutscene');
        if (activeScene) {
          if (activeMilestoneFocus === 'SHELTER') {
            followedVillagerId = null;
            activeScene.cameras.main.pan(405, 1005, 420, 'Sine.easeInOut');
          } else if (activeScene.propFire) {
            followedVillagerId = null;
            activeScene.cameras.main.pan(activeScene.propFire.x, activeScene.propFire.y, 420, 'Sine.easeInOut');
          }
        }
      });
    });
    if ($('btn-rebel-cutscene-open-dip')) {
      $('btn-rebel-cutscene-open-dip').addEventListener('click', function () {
        Audio.playClick();
        hideModal('modal-rebel-cutscene');
        openRebelTribeModal();
      });
    }
    (function () {
      var vp = $('family-viewport'), canvas = $('family-canvas'), drag = null, scale = 1, tx = 0, ty = 0, pinchDist = 0;
      function paint() { canvas.style.transform = 'translate(' + tx + 'px,' + ty + 'px) scale(' + scale + ')'; }
      vp.addEventListener('pointerdown', function (e) { if (e.target.closest('.family-node')) return; drag = { x: e.clientX - tx, y: e.clientY - ty }; vp.classList.add('dragging'); vp.setPointerCapture(e.pointerId); });
      vp.addEventListener('pointermove', function (e) { if (!drag) return; tx = e.clientX - drag.x; ty = e.clientY - drag.y; paint(); });
      ['pointerup', 'pointercancel'].forEach(function (ev) { vp.addEventListener(ev, function () { drag = null; vp.classList.remove('dragging'); }); });
      vp.addEventListener('wheel', function (e) { e.preventDefault(); scale = Math.max(.55, Math.min(1.8, scale + (e.deltaY < 0 ? .08 : -.08))); paint(); }, { passive: false });
      vp.addEventListener('touchstart', function (e) { if (e.touches.length === 2) pinchDist = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY); }, { passive: true });
      vp.addEventListener('touchmove', function (e) { if (e.touches.length === 2 && pinchDist > 0) { var d = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY); scale = Math.max(.55, Math.min(1.8, scale * (d / pinchDist))); pinchDist = d; paint(); } }, { passive: true });
      if ($('btn-family-zoom-in')) $('btn-family-zoom-in').addEventListener('click', function () { scale = Math.min(1.8, scale + 0.15); paint(); });
      if ($('btn-family-zoom-out')) $('btn-family-zoom-out').addEventListener('click', function () { scale = Math.max(0.55, scale - 0.15); paint(); });
      if ($('btn-family-zoom-reset')) $('btn-family-zoom-reset').addEventListener('click', function () { scale = 1; tx = 0; ty = 0; paint(); });
    })();

    $('btn-launch-raft-dock').addEventListener('click', function () {
      Audio.unlock();
      Audio.playClick();
      showModal('modal-raft-launch');
    });

    $('btn-raft-launch-now').addEventListener('click', function () {
      Audio.unlock();
      Audio.playGodPower();
      hideModal('modal-raft-launch');
      dispatchAndSync({ type: ACTION_TYPES.LAUNCH_RAFT, payload: { launch: true } });
    });

    $('btn-raft-launch-later').addEventListener('click', function () {
      Audio.unlock();
      Audio.playClick();
      hideModal('modal-raft-launch');
      dispatchAndSync({ type: ACTION_TYPES.LAUNCH_RAFT, payload: { launch: false } });
    });

    $('btn-open-work').addEventListener('click', function () {
      Audio.unlock();
      Audio.playClick();
      openWorkModal();
    });

    $('btn-work-close').addEventListener('click', function () {
      hideModal('modal-work');
    });

    document.querySelectorAll('[data-power]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        Audio.unlock();
        Audio.playGodPower();
        dispatchAndSync({ type: ACTION_TYPES.GOD_ACTION, payload: { powerId: btn.getAttribute('data-power') } });
      });
    });

    document.querySelectorAll('#zone-controls [data-zone]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        Audio.unlock();
        Audio.playClick();
        followedVillagerId = null;
        if (activeScene) activeScene.focusZone(btn.getAttribute('data-zone'));
        updateRoster();
      });
    });

    $('btn-zoom-in').addEventListener('click', function () { if (activeScene) activeScene.adjustZoom(0.18); });
    $('btn-zoom-out').addEventListener('click', function () { if (activeScene) activeScene.adjustZoom(-0.18); });
    $('btn-zoom-fit').addEventListener('click', function () { if (activeScene) activeScene.zoomFit(); });

    var fsBtn = $('btn-mobile-fullscreen');
    var rotBtn = $('btn-mobile-rotate');
    function getFullscreenEl() {
      return document.fullscreenElement || document.webkitFullscreenElement || null;
    }
    function requestFs() {
      var el = document.documentElement;
      if (el.requestFullscreen) return el.requestFullscreen();
      if (el.webkitRequestFullscreen) return Promise.resolve(el.webkitRequestFullscreen());
      return Promise.reject(new Error('unsupported'));
    }
    function exitFs() {
      if (document.exitFullscreen) return document.exitFullscreen();
      if (document.webkitExitFullscreen) return Promise.resolve(document.webkitExitFullscreen());
      return Promise.resolve();
    }
    function syncFsButton() {
      var active = Boolean(getFullscreenEl()) || ($('game-root') && $('game-root').classList.contains('mobile-immersive'));
      if (fsBtn) {
        fsBtn.classList.toggle('active', active);
        fsBtn.title = active ? '전체화면 종료' : '전체화면';
      }
      setTimeout(requestViewportResize, 80);
    }
    document.addEventListener('fullscreenchange', syncFsButton);
    document.addEventListener('webkitfullscreenchange', syncFsButton);

    if (fsBtn) {
      fsBtn.addEventListener('click', function () {
        Audio.unlock();
        Audio.playClick();
        var rootEl = $('game-root');
        if (getFullscreenEl()) {
          exitFs().catch(function () {});
          if (rootEl) rootEl.classList.remove('mobile-immersive');
          return;
        }
        requestFs().then(function () {
          if (rootEl) rootEl.classList.remove('mobile-immersive');
          syncFsButton();
        }).catch(function () {
          if (rootEl) rootEl.classList.toggle('mobile-immersive');
          try { window.scrollTo(0, 1); } catch (e) {}
          syncFsButton();
          showHintBanner('📱 전체화면 안내', '이 브라우저는 자동 전체화면을 지원하지 않습니다. 주소창을 위로 밀거나 홈 화면에 추가해 보세요.');
        });
      });
    }

    if (rotBtn) {
      rotBtn.addEventListener('click', function () {
        Audio.unlock();
        Audio.playClick();
        var target = (window.innerWidth >= window.innerHeight) ? 'portrait' : 'landscape';
        var canLock = typeof screen !== 'undefined' && screen.orientation && typeof screen.orientation.lock === 'function';
        if (!canLock) {
          showHintBanner('🔄 화면 회전 안내', '기기 설정에서 자동 회전을 켠 뒤 가로로 돌려주세요.');
          return;
        }
        var ensureFs = getFullscreenEl() ? Promise.resolve() : requestFs().catch(function () {});
        ensureFs.then(function () {
          return screen.orientation.lock(target);
        }).then(function () {
          setTimeout(requestViewportResize, 120);
        }).catch(function () {
          showHintBanner('🔄 화면 회전 안내', '기기 설정에서 자동 회전을 켠 뒤 가로로 돌려주세요.');
        });
      });
    }

    var resStrip = $('hud-res-strip');
    if (resStrip) {
      resStrip.addEventListener('dblclick', function () {
        resStrip.classList.toggle('expanded');
      });
    }

    $('event-toast').addEventListener('click', function () {
      if (activeScene && lastToastZone) activeScene.focusZone(lastToastZone);
    });

    $('btn-intro-next').addEventListener('click', function () {
      Audio.unlock();
      Audio.playClick();
      setIntroStep('regime');
    });

    $('btn-intro-back').addEventListener('click', function () {
      Audio.playClick();
      setIntroStep('story');
    });

    function updateIntroGenderUI() {
      var mEl = $('intro-male-val');
      var fEl = $('intro-female-val');
      if (mEl) mEl.textContent = introMaleCount;
      if (fEl) fEl.textContent = 10 - introMaleCount;
    }

    $('btn-male-minus').addEventListener('click', function () {
      Audio.playClick();
      introMaleCount = Math.max(0, introMaleCount - 1);
      updateIntroGenderUI();
    });

    $('btn-male-plus').addEventListener('click', function () {
      Audio.playClick();
      introMaleCount = Math.min(10, introMaleCount + 1);
      updateIntroGenderUI();
    });

    document.querySelectorAll('.regime-card').forEach(function (btn) {
      btn.addEventListener('click', function () {
        Audio.unlock();
        Audio.playGavel();
        dayProgress = 0;
        lastActiveSpeed = 1;
        runArchivedForEnding = false;
        dispatchAndSync({ type: ACTION_TYPES.SELECT_REGIME, payload: { regime: btn.getAttribute('data-regime'), maleCount: introMaleCount } });
        dispatchAndSync({ type: ACTION_TYPES.SET_SPEED, payload: { speed: 1 } });
        if (activeScene && activeScene.resetWorld) activeScene.resetWorld(state);
      });
    });

    $('btn-birth-confirm').addEventListener('click', function () {
      Audio.unlock();
      Audio.playBirth();
      dispatchAndSync({
        type: ACTION_TYPES.RESOLVE_BIRTH,
        payload: {
          name: $('birth-name-input').value,
          selectedTraitIds: birthSelectedTraits.slice()
        }
      });
    });

    $('btn-vil-close').addEventListener('click', function () { hideModal('modal-villager'); });
    if ($('tab-vil-info')) $('tab-vil-info').addEventListener('click', function () { Audio.playClick(); setVillagerTab('INFO'); });
    if ($('tab-vil-inv')) $('tab-vil-inv').addEventListener('click', function () {
      Audio.playClick();
      setVillagerTab('INV');
      if (selectedVillagerId) {
        var vObj = state.villagers.find(function (p) { return p.id === selectedVillagerId; });
        if (vObj) renderVillagerInventoryTab(vObj);
      }
    });
    if ($('tab-vil-log')) $('tab-vil-log').addEventListener('click', function () {
      Audio.playClick();
      setVillagerTab('LOG');
      var curV = selectedVillagerId ? state.villagers.find(function (x) { return x.id === selectedVillagerId; }) : null;
      if (curV) renderVillagerThoughtTab(curV);
    });
    $('btn-vil-rename').addEventListener('click', function () {
      if (!selectedVillagerId) return;
      Audio.playClick();
      dispatchAndSync({
        type: ACTION_TYPES.RENAME_VILLAGER,
        payload: { villagerId: selectedVillagerId, name: $('vil-rename-input').value }
      });
      openVillagerInspector(selectedVillagerId);
    });

    document.querySelectorAll('#ending-log-filters [data-log-filter]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        Audio.playClick();
        endingLogFilter = btn.getAttribute('data-log-filter') || 'ALL';
        renderEndingChronicle();
      });
    });

    $('btn-ending-endless').addEventListener('click', function () {
      Audio.playGodPower();
      dispatchAndSync({ type: ACTION_TYPES.CONTINUE_ENDLESS, payload: { departEscapists: false } });
    });

    $('btn-ending-depart').addEventListener('click', function () {
      Audio.playGodPower();
      dispatchAndSync({ type: ACTION_TYPES.CONTINUE_ENDLESS, payload: { departEscapists: true } });
    });

    if ($('btn-ending-copy')) {
      $('btn-ending-copy').addEventListener('click', function () {
        Audio.playClick();
        var btn = $('btn-ending-copy');
        copyTextToClipboard(buildAnalysisReportText(state, rngSeed, runId)).then(function () {
          flashBtn(btn, '복사됨 ✓');
        });
      });
    }

    if ($('btn-ending-share')) {
      $('btn-ending-share').addEventListener('click', function () {
        Audio.playClick();
        var btn = $('btn-ending-share');
        var report = buildAnalysisReportText(state, rngSeed, runId);
        if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
          navigator.share({ title: 'islandX 플레이 로그 (' + runId + ')', text: report }).catch(function () {});
        } else {
          copyTextToClipboard(report).then(function () { flashBtn(btn, '복사됨 ✓'); });
        }
      });
    }

    if ($('btn-ending-gh-issue')) {
      $('btn-ending-gh-issue').addEventListener('click', function () {
        Audio.playClick();
        var btn = $('btn-ending-gh-issue');
        var full = buildAnalysisReportText(state, rngSeed, runId);
        copyTextToClipboard(full);
        var title = '[PlayLog] ' + runId + ' · ' + state.regime + ' · D' + state.day + ' · ' + (state.ending || '진행중');
        var body = buildCompactIssueBody(state, rngSeed, runId);
        var url = 'https://github.com/mandumeans/islandX/issues/new?title=' + encodeURIComponent(title) + '&body=' + encodeURIComponent(body);
        window.open(url, '_blank', 'noopener');
        flashBtn(btn, 'Issue 열림 ✓');
      });
    }

    $('btn-ending-export').addEventListener('click', function () {
      Audio.playClick();
      var btn = $('btn-ending-export');
      if (!logDirHandle && autoDownloadedAt[runId] && (Date.now() - autoDownloadedAt[runId] < 15000)) {
        var prevText = btn.textContent;
        btn.textContent = '이미 자동 저장됨';
        setTimeout(function () { btn.textContent = prevText; }, 2000);
        return;
      }
      var merged = upsertRunBlock(getUnifiedLogText(), runId, buildAnalysisReportText(state, rngSeed, runId));
      try { localStorage.setItem(UNIFIED_LOG_STORAGE_KEY, merged); } catch (e) {}
      if (logDirHandle) {
        writeUnifiedLogToBoundDirectory(runId, buildAnalysisReportText(state, rngSeed, runId));
      } else {
        downloadTextFile(UNIFIED_LOG_FILENAME, merged, 'text/plain;charset=utf-8');
      }
    });

    $('btn-ending-history').addEventListener('click', function () {
      Audio.playClick();
      var savedRuns = loadRunHistory();
      downloadTextFile('islandX_all_runs_' + savedRuns.length + '.json', JSON.stringify(savedRuns, null, 2), 'application/json;charset=utf-8');
    });

    $('btn-ending-restart').addEventListener('click', function () {
      Audio.playClick();
      rngSeed = (Date.now() & 0x7fffffff) || 42;
      runId = generateRunId();
      rng = Engine.createRng(rngSeed);
      lastLoggedDay = -1;
      dayProgress = 0;
      lastLogCount = 0;
      lastCivilWarSkirmishes = 0;
      lastDiscoveredCount = 0;
      lastDeathCount = 0;
      activeCriticalId = null;
      warnedCriticalIds = {};
      lastCombatSig = '';
      followedVillagerId = null;
      selectedVillagerId = null;
      viewedTechBranch = 'RAFT';
      endingLogFilter = 'ALL';
      repCycleIndex = 0;
      lastToastZone = ZONES.COAST;
      runArchivedForEnding = false;
      dispatchAndSync({ type: ACTION_TYPES.RESTART });
      state.phase = GAME_PHASES.REGIME_SELECT;
      state.speed = 0;
      setIntroStep('story');
      syncModals(GAME_PHASES.ENDED);
      if (activeScene && activeScene.resetWorld) {
        activeScene.resetWorld(state);
      } else if (activeScene) {
        activeScene.syncState(state);
        activeScene.focusZone(ZONES.COAST);
      }
    });

    // 단축키: Space(일시정지/재개), 1~4(배속)
    document.addEventListener('keydown', function (e) {
      var tag = e.target && e.target.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (state.phase !== GAME_PHASES.PLAYING && state.phase !== GAME_PHASES.CIVIL_WAR) return;
      if (e.key === 'w' || e.key === 'W') {
        var wDlg = $('modal-work');
        if (wDlg && wDlg.open) hideModal('modal-work');
        else openWorkModal();
        return;
      }
      if (e.key === 'l' || e.key === 'L') {
        var lDlg = $('modal-log');
        if (lDlg && lDlg.open) hideModal('modal-log');
        else openLiveLogModal();
        return;
      }
      if (isUserPopupOpen()) return;
      if (e.code === 'Space') {
        e.preventDefault();
        var nextSpd = state.speed === 0 ? (lastActiveSpeed || 1) : 0;
        dispatchAndSync({ type: ACTION_TYPES.SET_SPEED, payload: { speed: nextSpd } });
      } else if (e.key === '1') {
        dispatchAndSync({ type: ACTION_TYPES.SET_SPEED, payload: { speed: 0.5 } });
      } else if (e.key === '2') {
        dispatchAndSync({ type: ACTION_TYPES.SET_SPEED, payload: { speed: 1 } });
      } else if (e.key === '3') {
        dispatchAndSync({ type: ACTION_TYPES.SET_SPEED, payload: { speed: 2 } });
      } else if (e.key === '4') {
        dispatchAndSync({ type: ACTION_TYPES.SET_SPEED, payload: { speed: 4 } });
      }
    });
  }

  // ===== Phaser 3 Scenes =====
  function createBootScene() {
    return {
      key: 'BootScene',
      create: function () {
        var scene = this;
        var hasFemale = Boolean(Bundle.spritesheet_female_clean);
        var hasProps = Boolean(Bundle.spritesheet_props_clean);
        var hasRebel = Boolean(Bundle.spritesheet_rebel_clean);
        var hasTyphoon = Boolean(Bundle.spritesheet_typhoon_clean);
        var hasFarm = Boolean(Bundle.spritesheet_farm_clean);
        var total = 2 + (hasFemale ? 1 : 0) + (hasProps ? 1 : 0) + (hasRebel ? 1 : 0) + (hasTyphoon ? 1 : 0) + (hasFarm ? 1 : 0);
        var loaded = 0;
        var bgImg = new Image();
        var shImg = new Image();
        var fImg = hasFemale ? new Image() : null;
        var pImg = hasProps ? new Image() : null;
        var rImg = hasRebel ? new Image() : null;
        var tyImg = hasTyphoon ? new Image() : null;
        var fmImg = hasFarm ? new Image() : null;
        function done() {
          loaded += 1;
          if (loaded === total) {
            scene.textures.addImage('island_bg', bgImg);
            scene.textures.addSpriteSheet('sprites', shImg, {
              frameWidth: Bundle.meta.frameWidth,
              frameHeight: Bundle.meta.frameHeight
            });
            if (fImg) {
              scene.textures.addSpriteSheet('sprites_f', fImg, {
                frameWidth: Bundle.meta.frameWidth,
                frameHeight: Bundle.meta.frameHeight
              });
            }
            if (pImg) {
              scene.textures.addSpriteSheet('props', pImg, {
                frameWidth: Bundle.meta.frameWidth,
                frameHeight: Bundle.meta.frameHeight
              });
            }
            if (rImg) {
              scene.textures.addSpriteSheet('sprites_rebel', rImg, {
                frameWidth: Bundle.meta.frameWidth,
                frameHeight: Bundle.meta.frameHeight
              });
            }
            if (tyImg) {
              scene.textures.addSpriteSheet('sprites_typhoon', tyImg, {
                frameWidth: Bundle.meta.typhoonFrameWidth || 160,
                frameHeight: Bundle.meta.typhoonFrameHeight || 160
              });
            }
            if (fmImg) {
              scene.textures.addSpriteSheet('sprites_farm', fmImg, {
                frameWidth: Bundle.meta.farmFrameWidth || 160,
                frameHeight: Bundle.meta.farmFrameHeight || 160
              });
            }
            scene.scene.start('IslandScene');
          }
        }
        bgImg.onload = done;
        shImg.onload = done;
        bgImg.src = Bundle.island_map_bg;
        shImg.src = Bundle.spritesheet_clean;
        if (fImg) {
          fImg.onload = done;
          fImg.src = Bundle.spritesheet_female_clean;
        }
        if (pImg) {
          pImg.onload = done;
          pImg.src = Bundle.spritesheet_props_clean;
        }
        if (rImg) {
          rImg.onload = done;
          rImg.src = Bundle.spritesheet_rebel_clean;
        }
        if (tyImg) {
          tyImg.onload = done;
          tyImg.src = Bundle.spritesheet_typhoon_clean;
        }
        if (fmImg) {
          fmImg.onload = done;
          fmImg.src = Bundle.spritesheet_farm_clean;
        }
      }
    };
  }

  function createIslandScene() {
    return {
      key: 'IslandScene',
      create: function () {
        var scene = this;
        activeScene = scene;

        scene.cameras.main.setBounds(0, 0, WORLD_W, WORLD_H);
        scene.bg = scene.add.image(WORLD_W / 2, WORLD_H / 2, 'island_bg');
        scene.bg.setDisplaySize(WORLD_W, WORLD_H);
        scene.bg.setDepth(0);

        // 월드 구조물 프롭
        scene.propShip = scene.add.sprite(330, 1140, 'sprites', FRAME_MAP.shipwreck).setScale(1.35).setDepth(2);
        scene.propFire = scene.add.sprite(480, 1070, 'sprites', FRAME_MAP.campfire).setScale(0.95).setDepth(3);
        scene.propWorkshop = scene.add.sprite(580, 1020, 'sprites', FRAME_MAP.workshop).setScale(0.85).setDepth(2).setVisible(false);
        scene.propWorkshop.setInteractive({ useHandCursor: true });
        scene.propWorkshop.on('pointerup', function (ptr) {
          if (isAnyModalOpen()) { scene.isDragging = false; return; }
          if (Math.hypot(ptr.x - scene.dragStart.x, ptr.y - scene.dragStart.y) < 10) {
            scene.isDragging = false;
            openVaultModal();
          }
        });
        scene.propRaft = scene.add.sprite(640, 1160, 'sprites', FRAME_MAP.raft).setScale(0.7).setDepth(2).setVisible(false);
        scene.propPalace = scene.add.sprite(2100, 340, 'sprites', FRAME_MAP.palace).setScale(0.85).setDepth(2).setVisible(false);
        scene.propGrave = scene.add.sprite(1210, 740, 'sprites', FRAME_MAP.grave).setScale(0.72).setDepth(2).setVisible(false);
        scene.boarActors = [];
        var boarStartSpots = [
          { x: 520, y: 440 },
          { x: 420, y: 340 },
          { x: 660, y: 460 }
        ];
        for (var bi = 0; bi < 3; bi++) {
          var bSpot = boarStartSpots[bi];
          var bContainer = scene.add.container(bSpot.x, bSpot.y).setDepth(44).setVisible(false);
          var bShadow = scene.add.ellipse(0, 18, 46, 16, 0x000000, 0.34);
          var bRing = scene.add.circle(0, 12, 26, 0xff3b4e, 0).setStrokeStyle(2, 0xff4d5a, 0.85).setVisible(false);
          var bSprite = scene.add.sprite(0, 0, 'sprites', FRAME_MAP.boar).setScale(0.92);
          var bBadge = scene.add.text(0, -34, '🐗', {
            fontSize: '15px',
            stroke: '#10181d',
            strokeThickness: 3
          }).setOrigin(0.5);
          bContainer.add([bShadow, bRing, bSprite, bBadge]);
          scene.boarActors.push({
            index: bi,
            container: bContainer,
            shadow: bShadow,
            aggroRing: bRing,
            sprite: bSprite,
            badge: bBadge,
            role: 'AMBIENT',
            aiState: 'PROWL',
            targetId: null,
            targetX: bSpot.x,
            targetY: bSpot.y,
            stateTimer: 0,
            attackCooldown: 0,
            dustTimer: 0,
            raidRepelDelay: 999,
            baseScale: 0.92,
            active: false,
            orbitAngle: bi * 2.1
          });
        }
        scene.propBoar = scene.boarActors[0].container;
        scene.lastBeastIncKey = null;
        scene.propOmen = scene.add.sprite(1320, 620, 'sprites', FRAME_MAP.omen).setScale(0.95).setDepth(3).setVisible(false);
        scene.propRebelTotem = scene.textures.exists('sprites_rebel') ? scene.add.sprite(2085, 1080, 'sprites_rebel', (Bundle.rebelFrameMap && Bundle.rebelFrameMap.rebel_totem) || 3).setScale(1.0).setDepth(3).setVisible(false) : null;

        // 해변 캠프 -> 내륙 마을 점진적 발전 프롭
        scene.growthProps = [];
        var pMap = Bundle.propsFrameMap || {};
        if (scene.textures.exists('props')) {
          var defs = [
            // 해변 초기 정비 (저장소 3종은 scene.storageNodes로 통합)
            { key: 'beach_lean_1', f: pMap.lean_to_tent, x: 405, y: 1005, s: 0.9, cond: function (st) { return st.earlyMilestones ? (st.earlyMilestones.shelterBuilt || st.earlyMilestones.shelterProgress > 0) : (st.day >= 2); } },
            { key: 'beach_lean_2', f: pMap.lean_to_tent, x: 395, y: 1155, s: 0.88, cond: function (st) { return st.earlyMilestones ? (st.earlyMilestones.shelterBuilt && st.day >= (st.earlyMilestones.shelterBuiltDay || 0) + 2) : (st.day >= 4); } },
            { key: 'beach_tent_1', f: pMap.hide_tent, x: 475, y: 955, s: 0.92, cond: function (st) { return st.day >= 7 || st.discoveredRecipes.length >= 2; } },
            { key: 'beach_tent_2', f: pMap.hide_tent, x: 615, y: 985, s: 0.9, cond: function (st) { return st.day >= 9 || st.discoveredRecipes.length >= 3; } },
            // 내륙 광장 거점 정비 (저장소는 scene.storageNodes로 통합)
            { key: 'plaza_tent', f: pMap.hide_tent, x: 1175, y: 610, s: 0.92, cond: function (st) { return st.unlockedZones.indexOf('PLAZA') !== -1; } },
            { key: 'plaza_hut_1', f: pMap.wooden_hut, x: 1265, y: 560, s: 1.0, cond: function (st) { return st.unlockedZones.indexOf('PLAZA') !== -1 && (st.day >= 15 || Math.max(st.tech.RAFT.stage, st.tech.PALACE.stage) >= 1); } },
            { key: 'plaza_hut_2', f: pMap.wooden_hut, x: 1440, y: 610, s: 1.0, cond: function (st) { return st.unlockedZones.indexOf('PLAZA') !== -1 && (st.day >= 18 || Math.max(st.tech.RAFT.stage, st.tech.PALACE.stage) >= 1); } },
            { key: 'plaza_shrine', f: pMap.totem_shrine, x: 1320, y: 790, s: 0.9, cond: function (st) { return st.unlockedZones.indexOf('PLAZA') !== -1 && (st.day >= 15 || st.totalOverrides >= 1); } },
            { key: 'plaza_gate_1', f: pMap.palisade_gate, x: 1125, y: 745, s: 0.92, cond: function (st) { return st.civStage === 'FACTION_ERA' || st.civStage === 'CLIMAX_ORDER' || st.tech.PALACE.stage >= 2; } },
            { key: 'plaza_gate_2', f: pMap.palisade_gate, x: 1500, y: 720, s: 0.92, cond: function (st) { return st.civStage === 'FACTION_ERA' || st.civStage === 'CLIMAX_ORDER' || st.tech.PALACE.stage >= 2; } }
          ];
          defs.forEach(function (d) {
            if (typeof d.f !== 'number') return;
            var sp = scene.add.sprite(d.x, d.y, 'props', d.f).setScale(0).setDepth(Math.round(d.y / 10)).setVisible(false);
            scene.growthProps.push({ key: d.key, sprite: sp, targetScale: d.s, cond: d.cond, shown: false });
          });
        }

        // 물리 자원 저장소 노드 (파괴 가능 · 수리 가능 · 가득 참 표시)
        scene.storageNodes = {};
        scene.ensureStorageNode = function (storage) {
          if (scene.storageNodes[storage.id]) return scene.storageNodes[storage.id];
          var cont = scene.add.container(storage.x, storage.y).setDepth(Math.round(storage.y / 10)).setVisible(false);
          var shadow = scene.add.ellipse(0, 20, 56, 18, 0x000000, 0.34);
          var hasPropTex = scene.textures.exists('props') && typeof pMap[storage.spriteKey] === 'number';
          var sp = hasPropTex
            ? scene.add.sprite(0, 0, 'props', pMap[storage.spriteKey])
            : scene.add.sprite(0, 0, 'sprites', FRAME_MAP.workshop);
          var baseScale = storage.spriteKey === 'wooden_hut' ? 0.96 : (storage.spriteKey === 'water_well' ? 0.88 : 0.84);
          sp.setScale(baseScale);
          sp.setInteractive({ useHandCursor: true });
          sp.on('pointerup', function (ptr) {
            if (isAnyModalOpen()) { scene.isDragging = false; return; }
            if (Math.hypot(ptr.x - scene.dragStart.x, ptr.y - scene.dragStart.y) >= 10) return;
            scene.isDragging = false;
            var liveSt = (state.storages || []).find(function (x) { return x.id === storage.id; });
            if (!liveSt) return;
            var capsNow = Engine.getStorageCapacities ? Engine.getStorageCapacities(state) : {};
            var hpPct = Math.round((liveSt.hp / Math.max(1, liveSt.maxHp)) * 100);
            var rkLabels = { food: '식량', water: '식수', wood: '목재', stone: '석재', fiber: '덩굴', herb: '약초', hide: '가죽', weapons: '무기' };
            var parts = Object.keys(liveSt.capacities || {}).map(function (rk) {
              return (rkLabels[rk] || rk) + ' ' + Math.floor(state.resources[rk] || 0) + '/' + (capsNow[rk] || liveSt.capacities[rk]);
            });
            var msg = liveSt.name + ' (HP ' + hpPct + '%) · ' + parts.join(', ');
            scene.spawnFloat(liveSt.x, liveSt.y - 48, liveSt.name + ' ' + hpPct + '%', liveSt.destroyed ? '#ff5a66' : '#ffe3bd');
            var toast = $('event-toast');
            if (toast) {
              toast.textContent = '📦 ' + msg;
              toast.classList.remove('hidden');
            }
          });
          var barGfx = scene.add.graphics();
          var statusTxt = scene.add.text(0, -40, '', {
            fontSize: '11px',
            fontFamily: 'Pretendard, Malgun Gothic, sans-serif',
            color: '#ffe3bd',
            stroke: '#0d171c',
            strokeThickness: 3
          }).setOrigin(0.5);
          cont.add([shadow, sp, barGfx, statusTxt]);
          scene.storageNodes[storage.id] = {
            id: storage.id,
            container: cont,
            shadow: shadow,
            sprite: sp,
            barGfx: barGfx,
            statusTxt: statusTxt,
            baseScale: baseScale
          };
          return scene.storageNodes[storage.id];
        };

        // 배회형 파괴 태풍 소용돌이 액터 (Nano Banana 4프레임 16비트 픽셀 아트)
        if (scene.textures.exists('sprites_typhoon') && !scene.anims.exists('typhoon_spin')) {
          scene.anims.create({
            key: 'typhoon_spin',
            frames: scene.anims.generateFrameNumbers('sprites_typhoon', { start: 0, end: 3 }),
            frameRate: 10,
            repeat: -1
          });
        }
        var tyCont = scene.add.container(-180, 1180).setDepth(20).setVisible(false);
        var tyShadow = scene.add.ellipse(0, 52, 168, 70, 0x07131c, 0.42);
        var tyOuter = null;
        var tyCore = null;
        if (scene.textures.exists('sprites_typhoon')) {
          tyOuter = scene.add.sprite(0, -8, 'sprites_typhoon', 2).setScale(1.85).setAlpha(0.28);
          tyOuter.play('typhoon_spin');
          tyCore = scene.add.sprite(0, -16, 'sprites_typhoon', 0).setScale(1.38);
          tyCore.play('typhoon_spin');
          tyCont.add([tyShadow, tyOuter, tyCore]);
        } else {
          tyCore = scene.add.sprite(0, -16, 'sprites', FRAME_MAP.omen).setScale(1.3);
          tyCont.add([tyShadow, tyCore]);
        }
        scene.lightningTimer = 5.5;
        scene.lightningFlash = 0;
        scene.typhoonActor = {
          container: tyCont,
          shadow: tyShadow,
          outerSprite: tyOuter,
          coreSprite: tyCore,
          active: false,
          leaving: false,
          targetQueue: [],
          currentTarget: null,
          impactTimer: 0,
          fxTimer: 0,
          lastStrikeSeqPlayed: 0
        };

        // 개간 농지(밭) 3구획 비주얼 오브젝트 (4단계 픽셀 아트 스프라이트)
        scene.farmPlotNodes = [];
        scene.lastHarvestCount = 0;
        var farmCoords = [
          { x: 1125, y: 845 },
          { x: 1240, y: 858 },
          { x: 1355, y: 868 }
        ];
        farmCoords.forEach(function (fc) {
          var fCont = scene.add.container(fc.x, fc.y).setDepth(Math.round(fc.y / 10)).setVisible(false);
          var fSprite = scene.textures.exists('sprites_farm')
            ? scene.add.sprite(0, 0, 'sprites_farm', 0).setScale(0.74)
            : scene.add.sprite(0, 0, 'sprites', FRAME_MAP.campfire).setScale(0.6);
          fSprite.setInteractive({ useHandCursor: true });
          fSprite.on('pointerup', function (ptr) {
            if (isAnyModalOpen()) { scene.isDragging = false; return; }
            if (Math.hypot(ptr.x - scene.dragStart.x, ptr.y - scene.dragStart.y) >= 10) return;
            scene.isDragging = false;
            var piNow = state && state.primaryIndustry ? state.primaryIndustry : null;
            if (!piNow) return;
            var cPct = Math.min(100, Math.round(piNow.cropProgress || 0));
            var fert = Math.round(piNow.soilFertility || 0);
            var msg = '개간 농지 · 성장 ' + cPct + '% · 비옥도 ' + fert + '%';
            scene.spawnFloat(fc.x, fc.y - 38, '🌾 ' + msg, '#e9f5db');
            var toast = $('event-toast');
            if (toast) {
              toast.textContent = '🌾 ' + msg;
              toast.classList.remove('hidden');
            }
          });
          var fLabel = scene.add.text(0, 42, '0%', {
            fontSize: '10px',
            fontFamily: 'Pretendard, Malgun Gothic, sans-serif',
            color: '#e9f5db',
            stroke: '#10181d',
            strokeThickness: 3
          }).setOrigin(0.5);
          fCont.add([fSprite, fLabel]);
          scene.farmPlotNodes.push({ container: fCont, sprite: fSprite, label: fLabel, x: fc.x, y: fc.y });
        });

        // 모닥불 야간 빛무리
        scene.fireGlowOuter = scene.add.circle(480, 1070, 190, 0xff9f43, 0).setDepth(15);
        scene.fireGlowInner = scene.add.circle(480, 1070, 105, 0xffd166, 0).setDepth(15);

        // 안개(Fog of War)
        scene.fogMap = {};
        Object.keys(Spec.zones).forEach(function (zk) {
          var z = Spec.zones[zk];
          var grp = scene.add.container(z.anchorX, z.anchorY).setDepth(12);
          for (var i = 0; i < 6; i++) {
            var ox = (i % 3 - 1) * (z.width * 0.24);
            var oy = (Math.floor(i / 3) - 0.5) * (z.height * 0.25);
            grp.add(scene.add.ellipse(ox, oy, z.width * 0.56, z.height * 0.56, 0xd8e6e8, 0.78));
          }
          grp.setVisible(Boolean(z.fogInitially));
          scene.fogMap[zk] = grp;
        });

        // 로맨스/하트 연결 점선 그래픽 & 중앙 이모지 풀
        scene.romanceGfx = scene.add.graphics().setDepth(14);
        scene.romanceMidIcons = [];

        // 낮/밤 & 날씨 오버레이
        scene.nightOverlay = scene.add.ellipse(WORLD_W / 2, WORLD_H / 2, WORLD_W * 1.5, WORLD_H * 1.5, 0x0b1630, 0).setDepth(16);
        scene.weatherOverlay = scene.add.ellipse(WORLD_W / 2, WORLD_H / 2, WORLD_W * 1.5, WORLD_H * 1.5, 0x000000, 0).setDepth(17);

        scene.rainDrops = [];
        for (var rd = 0; rd < 55; rd++) {
          var line = scene.add.line(0, 0, 0, 0, -6, 18, 0xbfebff, 0.55).setDepth(19).setVisible(false);
          line.x = Math.random() * WORLD_W;
          line.y = Math.random() * WORLD_H;
          scene.rainDrops.push(line);
        }

        scene.villagerNodes = {};
        scene.combatGraphics = scene.add.graphics().setDepth(16);
        scene.floats = [];

        scene.playCombatStrike = function (combat) {
          if (!combat) return;
          var att = scene.villagerNodes[combat.attackerId];
          var def = scene.villagerNodes[combat.defenderId];
          if (att && def && att.container.visible && def.container.visible) {
            var ddx = def.container.x - att.container.x;
            var ddy = def.container.y - att.container.y;
            var len = Math.max(1, Math.hypot(ddx, ddy));
            var ux = ddx / len;
            var uy = ddy / len;
            att.sprite.setFlipX(ux < 0);
            scene.tweens.add({
              targets: att.sprite,
              x: ux * 16,
              y: uy * 10 - 4,
              duration: 110,
              yoyo: true,
              ease: 'Quad.easeOut'
            });
            def.sprite.setTint(0xff3b4e);
            scene.tweens.add({
              targets: def.sprite,
              x: ux * 9,
              duration: 95,
              yoyo: true,
              ease: 'Quad.easeOut'
            });
            scene.time.delayedCall(200, function () {
              if (def && def.sprite && def.sprite.active) def.sprite.clearTint();
            });
            var mx = (att.container.x + def.container.x) / 2;
            var my = (att.container.y + def.container.y) / 2 - 22;
            scene.spawnFloat(mx, my, '💥', '#ffe169');
            scene.spawnFloat(def.container.x, def.container.y - 44, '-' + combat.damage, '#ff5a66');
          } else if (def && def.container.visible) {
            def.sprite.setTint(0xff3b4e);
            scene.time.delayedCall(200, function () {
              if (def && def.sprite && def.sprite.active) def.sprite.clearTint();
            });
            scene.spawnFloat(def.container.x, def.container.y - 44, '-' + combat.damage, '#ff5a66');
          }
        };

        scene.spawnFloat = function (x, y, text, color) {
          var ft = scene.add.text(x, y, text, {
            fontSize: '14px',
            fontFamily: 'Pretendard, Malgun Gothic, sans-serif',
            color: color || '#fff6e5',
            stroke: '#10181d',
            strokeThickness: 3
          }).setOrigin(0.5).setDepth(22);
          scene.floats.push({ text: ft, life: 1.1, vy: -32 });
        };

        // 드래그 팬 & 휠 줌 & 멀티터치 핀치 줌
        scene.input.addPointer(1);
        scene.isDragging = false;
        scene.isPinching = false;
        scene.dragStart = { x: 0, y: 0, camX: 0, camY: 0 };
        scene.input.on('pointerdown', function (pointer) {
          Audio.unlock();
          if (isAnyModalOpen() || scene.isPinching || (scene.input.pointer1.isDown && scene.input.pointer2.isDown)) {
            scene.isDragging = false;
            return;
          }
          scene.isDragging = true;
          scene.dragStart.x = pointer.x;
          scene.dragStart.y = pointer.y;
          scene.dragStart.camX = scene.cameras.main.scrollX;
          scene.dragStart.camY = scene.cameras.main.scrollY;
        });
        scene.input.on('pointermove', function (pointer) {
          if (isAnyModalOpen()) {
            scene.isDragging = false;
            return;
          }
          if (!scene.isDragging || scene.isPinching || (scene.input.pointer1.isDown && scene.input.pointer2.isDown)) return;
          if (!pointer.isDown) {
            scene.isDragging = false;
            return;
          }
          followedVillagerId = null;
          var z = scene.cameras.main.zoom;
          scene.cameras.main.scrollX = scene.dragStart.camX - (pointer.x - scene.dragStart.x) / z;
          scene.cameras.main.scrollY = scene.dragStart.camY - (pointer.y - scene.dragStart.y) / z;
        });
        scene.input.on('pointerup', function () { scene.isDragging = false; });
        scene.input.on('pointerupoutside', function () { scene.isDragging = false; scene.isPinching = false; });
        if (!window.__ixDragResetBound) {
          window.__ixDragResetBound = true;
          window.addEventListener('pointerup', function () {
            if (activeScene) { activeScene.isDragging = false; activeScene.isPinching = false; }
          });
          window.addEventListener('blur', function () {
            if (activeScene) { activeScene.isDragging = false; activeScene.isPinching = false; }
          });
        }
        scene.input.on('wheel', function (pointer, objs, dx, dy) {
          if (isAnyModalOpen()) return;
          scene.adjustZoom(dy > 0 ? -0.1 : 0.1);
        });

        if (!pinchHandlersBound) {
          var pWrap = $('phaser-container');
          if (pWrap) {
            pinchHandlersBound = true;
            var pinchState = { active: false, startDist: 0, startZoom: 1, lastMidX: 0, lastMidY: 0 };
            function touchDist(t1, t2) {
              return Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
            }
            pWrap.addEventListener('touchstart', function (e) {
              if (!activeScene || isAnyModalOpen() || e.touches.length !== 2) return;
              e.preventDefault();
              var cam = activeScene.cameras.main;
              activeScene.tweens.killTweensOf(cam);
              activeScene.isPinching = true;
              activeScene.isDragging = false;
              pinchState.active = true;
              pinchState.startDist = Math.max(10, touchDist(e.touches[0], e.touches[1]));
              pinchState.startZoom = cam.zoom;
              pinchState.lastMidX = (e.touches[0].clientX + e.touches[1].clientX) / 2;
              pinchState.lastMidY = (e.touches[0].clientY + e.touches[1].clientY) / 2;
            }, { passive: false });
            pWrap.addEventListener('touchmove', function (e) {
              if (!pinchState.active || !activeScene || isAnyModalOpen() || e.touches.length !== 2) return;
              e.preventDefault();
              var cam = activeScene.cameras.main;
              var d = Math.max(10, touchDist(e.touches[0], e.touches[1]));
              var minZ = getEffectiveMinZoom(cam);
              var maxZ = Spec.meta.camera.maxZoom;
              cam.zoom = Math.max(minZ, Math.min(maxZ, pinchState.startZoom * (d / pinchState.startDist)));
              var mx = (e.touches[0].clientX + e.touches[1].clientX) / 2;
              var my = (e.touches[0].clientY + e.touches[1].clientY) / 2;
              cam.scrollX -= (mx - pinchState.lastMidX) / cam.zoom;
              cam.scrollY -= (my - pinchState.lastMidY) / cam.zoom;
              pinchState.lastMidX = mx;
              pinchState.lastMidY = my;
            }, { passive: false });
            function endPinch(e) {
              if (e.touches && e.touches.length >= 2) return;
              pinchState.active = false;
              if (activeScene) {
                activeScene.isPinching = false;
                activeScene.isDragging = false;
              }
            }
            pWrap.addEventListener('touchend', endPinch, { passive: true });
            pWrap.addEventListener('touchcancel', endPinch, { passive: true });
          }
        }

        scene.scale.on('resize', function () {
          var cam = scene.cameras.main;
          cam.setBounds(0, 0, WORLD_W, WORLD_H);
          var minZ = getEffectiveMinZoom(cam);
          if (cam.zoom < minZ) cam.setZoom(minZ);
          if (cam.zoom > Spec.meta.camera.maxZoom) cam.setZoom(Spec.meta.camera.maxZoom);
        });

        scene.focusZone = function (zoneId) {
          var z = Spec.zones[zoneId];
          if (z) scene.cameras.main.pan(z.anchorX, z.anchorY, 420, 'Sine.easeInOut');
        };

        scene.focusBeast = function () {
          if (scene.boarActors) {
            for (var fb = 0; fb < scene.boarActors.length; fb++) {
              var ba = scene.boarActors[fb];
              if (ba && ba.active && ba.container && ba.container.visible) {
                scene.cameras.main.pan(ba.container.x, ba.container.y, 380, 'Sine.easeInOut');
                return;
              }
            }
          }
          if (state.activeIncident && state.activeIncident.zone) scene.focusZone(state.activeIncident.zone);
        };

        scene.focusTyphoon = function () {
          if (scene.typhoonActor && scene.typhoonActor.active && scene.typhoonActor.container.visible) {
            scene.cameras.main.pan(scene.typhoonActor.container.x, scene.typhoonActor.container.y, 380, 'Sine.easeInOut');
            return;
          }
          if (state.activeIncident && state.activeIncident.zone) scene.focusZone(state.activeIncident.zone);
        };

        scene.focusVillager = function (vid) {
          var n = scene.villagerNodes[vid];
          if (n && n.container.visible) {
            scene.cameras.main.pan(n.container.x, n.container.y, 380, 'Sine.easeInOut');
          }
        };

        scene.adjustZoom = function (delta) {
          var cam = scene.cameras.main;
          var minZ = getEffectiveMinZoom(cam);
          var nextZoom = Math.max(minZ, Math.min(Spec.meta.camera.maxZoom, cam.zoom + delta));
          scene.tweens.add({ targets: cam, zoom: nextZoom, duration: 180, ease: 'Sine.easeOut' });
        };

        scene.zoomFit = function () {
          followedVillagerId = null;
          var cam = scene.cameras.main;
          var minZ = getEffectiveMinZoom(cam);
          scene.tweens.add({ targets: cam, zoom: minZ, duration: 240 });
          cam.pan(WORLD_W / 2, WORLD_H / 2, 320, 'Sine.easeInOut');
        };

        scene.shake = function (dur, intensity) {
          scene.cameras.main.shake(dur || 160, intensity || 0.006);
        };

        scene.getLiveActionLabel = function (vid) {
          var n = scene.villagerNodes[vid];
          if (!n) return null;
          if (n.liveState === 'WALK') return '🚶 이동 중';
          return ACTION_LABEL[n.liveAction] || null;
        };

        function findParentNode(v) {
          var pB = v.parentBId ? scene.villagerNodes[v.parentBId] : null;
          if (pB && pB.container.visible) return pB;
          var pA = v.parentAId ? scene.villagerNodes[v.parentAId] : null;
          if (pA && pA.container.visible) return pA;
          return null;
        }
        scene.findParentNode = findParentNode;

        function pickNextSpot(v, n, period, idx) {
          var camp = Spec.zones[state.mainCampZone] || Spec.zones.COAST;
          if (state.civilWar.active && v.lifeStage !== LIFE_STAGES.CHILD && !v.isFeral) {
            var oppNode = v.combatTargetId ? scene.villagerNodes[v.combatTargetId] : null;
            if (oppNode && oppNode.container.visible) {
              n.targetX = oppNode.container.x + (v.faction === FACTION_TYPES.RESISTANCE ? -32 : 32);
              n.targetY = oppNode.container.y;
            } else {
              var bAng = (idx / Math.max(1, state.villagers.length)) * Math.PI * 2;
              n.targetX = camp.anchorX + Math.cos(bAng) * 70;
              n.targetY = camp.anchorY + Math.sin(bAng) * 50;
            }
            n.liveAction = 'FIGHT';
            return;
          }
          if (!state.civilWar.active && v.tribe === 'REBEL_TRIBE') {
            var actKey = period === 'NIGHT' ? 'REST' : (period === 'EVENING' ? 'CRAFT_ITEM' : (v.activity || 'PATROL'));
            var hSpots = REBEL_WORK_SPOTS[actKey] || ZONE_SPOTS.HIDEOUT;
            var hSpot = hSpots[idx % hSpots.length];
            n.targetX = hSpot.x + (Math.random() - 0.5) * 40;
            n.targetY = hSpot.y + (Math.random() - 0.5) * 28;
            n.liveAction = period === 'NIGHT' ? 'SLEEP' : (period === 'EVENING' ? 'SOCIAL' : (v.activity || 'PATROL'));
            return;
          }
          if (v.lifeStage === LIFE_STAGES.CHILD) {
            var pNode = findParentNode(v);
            if (pNode) {
              var side = (idx % 2 === 0) ? -26 : 26;
              n.targetX = (period === 'NIGHT' ? pNode.targetX : pNode.container.x) + side;
              n.targetY = (period === 'NIGHT' ? pNode.targetY : pNode.container.y) + (period === 'NIGHT' ? 8 : 18);
              n.liveAction = period === 'NIGHT' ? 'SLEEP' : 'FOLLOW_PARENT';
              return;
            }
          }
          if (period === 'NIGHT') {
            var angle = (idx / Math.max(1, state.villagers.length)) * Math.PI * 2;
            n.targetX = camp.anchorX + Math.cos(angle) * 110;
            n.targetY = camp.anchorY + Math.sin(angle) * 78;
            n.liveAction = 'SLEEP';
            return;
          }
          if (period === 'EVENING') {
            // 썸/배우자 있으면 나란히 모닥불에 앉도록 유도
            if (v.spouseId && scene.villagerNodes[v.spouseId]) {
              var sp = scene.villagerNodes[v.spouseId];
              var ang = (idx % 6) * 1.05;
              n.targetX = camp.anchorX + Math.cos(ang) * 76 + (v.sex === 'M' ? -18 : 18);
              n.targetY = camp.anchorY + Math.sin(ang) * 56;
              n.liveAction = 'ROMANCE';
              return;
            }
            var eAng = (idx / Math.max(1, state.villagers.length)) * Math.PI * 2;
            n.targetX = camp.anchorX + Math.cos(eAng) * 86;
            n.targetY = camp.anchorY + Math.sin(eAng) * 60;
            n.liveAction = 'SOCIAL';
            return;
          }
          // 낮: 엔진 활동(REST/FORAGE_FOOD/FETCH_WATER) 우선 반영 후 역할 구역 작업 스팟 순환
          if (v.isFeral) {
            var fSpots = ZONE_SPOTS[v.zone || ZONES.FOREST] || ZONE_SPOTS.FOREST;
            var fChosen = fSpots[Math.floor(Math.random() * fSpots.length)];
            n.targetX = fChosen.x + (Math.random() - 0.5) * 44;
            n.targetY = fChosen.y + (Math.random() - 0.5) * 32;
            n.liveAction = 'FERAL_ROAM';
            return;
          }
          if (v.activity === 'MAKE_FIRE') {
            n.targetX = camp.anchorX + (idx % 2 === 0 ? -28 : 28);
            n.targetY = camp.anchorY + 6;
            n.liveAction = 'MAKE_FIRE';
            return;
          }
          if (v.activity === 'BUILD_SHELTER') {
            n.targetX = 405 + (idx % 2 === 0 ? -32 : 32);
            n.targetY = 1019;
            n.liveAction = 'BUILD_SHELTER';
            return;
          }
          if (v.activity === 'REST') {
            n.targetX = camp.anchorX + (Math.random() - 0.5) * 150;
            n.targetY = camp.anchorY + (Math.random() - 0.5) * 110;
            n.liveAction = 'REST';
            return;
          }
          if (v.activity === 'FORAGE_FOOD') {
            var foTier = (state.ecosystem && state.ecosystem.forageTier) || (Engine.computeEcoDistanceTier ? Engine.computeEcoDistanceTier(state.ecosystem ? state.ecosystem.forage : 100) : 'NEAR');
            var useFishingSpot = Boolean(state.ecosystem && state.ecosystem.marineFishingActive && Math.random() < 0.35);
            var foSpots = useFishingSpot ? COAST_FISH_SPOTS : (FOREST_RINGS[foTier] || ZONE_SPOTS.FOREST);
            var foChosen = foSpots[Math.floor(Math.random() * foSpots.length)];
            n.targetX = foChosen.x + (Math.random() - 0.5) * 44;
            n.targetY = foChosen.y + (Math.random() - 0.5) * 32;
            n.liveAction = 'FORAGE_FOOD';
            return;
          }
          if (v.role === ROLE_TYPES.WOODCUTTER || v.activity === 'CHOP_WOOD') {
            var wTier = (state.ecosystem && state.ecosystem.forestTier) || (Engine.computeEcoDistanceTier ? Engine.computeEcoDistanceTier(state.ecosystem ? state.ecosystem.forest : 100) : 'NEAR');
            var wRing = FOREST_RINGS[wTier] || ZONE_SPOTS.FOREST;
            var wPick = wRing[Math.floor(Math.random() * wRing.length)];
            n.targetX = wPick.x + (Math.random() - 0.5) * 44;
            n.targetY = wPick.y + (Math.random() - 0.5) * 32;
            n.liveAction = 'CHOP_WOOD';
            return;
          }
          if (v.activity === 'FETCH_WATER') {
            var wSpots = ZONE_SPOTS[state.mainCampZone] || ZONE_SPOTS.COAST;
            var wChosen = wSpots[Math.floor(Math.random() * wSpots.length)];
            n.targetX = wChosen.x + (Math.random() - 0.5) * 44;
            n.targetY = wChosen.y + (Math.random() - 0.5) * 32;
            n.liveAction = 'FETCH_WATER';
            return;
          }
          var zoneId = v.zone || state.mainCampZone;
          var spots = ZONE_SPOTS[zoneId] || ZONE_SPOTS.COAST;
          var chosen = spots[Math.floor(Math.random() * spots.length)];
          n.targetX = chosen.x + (Math.random() - 0.5) * 44;
          n.targetY = chosen.y + (Math.random() - 0.5) * 32;
          var rAct = {
            FORAGER: 'FORAGE_FOOD',
            WATER_BEARER: 'FETCH_WATER',
            WOODCUTTER: 'CHOP_WOOD',
            MINER: 'MINE_STONE',
            BUILDER: 'BUILD_TECH',
            CRAFTER: 'CRAFT_ITEM',
            PEACEKEEPER: 'PATROL',
            UNASSIGNED: 'IDLE'
          };
          n.liveAction = rAct[v.role] || 'IDLE';
        }
        scene.pickNextSpot = pickNextSpot;

        scene.resetWorld = function (st) {
          scene.tweens.killAll();
          Object.keys(scene.villagerNodes).forEach(function (vid) {
            if (scene.villagerNodes[vid] && scene.villagerNodes[vid].container) {
              scene.villagerNodes[vid].container.destroy();
            }
          });
          scene.villagerNodes = {};
          Object.keys(scene.fogMap).forEach(function (zk) {
            var unlocked = st.unlockedZones.indexOf(zk) !== -1;
            var fog = scene.fogMap[zk];
            fog.setVisible(!unlocked).setAlpha(unlocked ? 0 : 0.72);
          });
          if (scene.growthProps) {
            scene.growthProps.forEach(function (gp) {
              gp.shown = false;
              gp.sprite.setVisible(false).setScale(0);
            });
          }
          if (scene.romanceGfx) scene.romanceGfx.clear();
          if (scene.combatGraphics) scene.combatGraphics.clear();
          if (scene.romanceMidIcons) {
            scene.romanceMidIcons.forEach(function (ic) { ic.setVisible(false); });
          }
          if (scene.boarActors) {
            var rSpots = [
              { x: 520, y: 440 },
              { x: 420, y: 340 },
              { x: 660, y: 460 }
            ];
            scene.boarActors.forEach(function (ba, idx) {
              var rs = rSpots[idx] || rSpots[0];
              ba.container.setPosition(rs.x, rs.y).setVisible(false);
              ba.sprite.clearTint().setAngle(0).setPosition(0, 0).setScale(0.92);
              ba.aggroRing.setVisible(false);
              ba.badge.setText('🐗');
              ba.role = 'AMBIENT';
              ba.aiState = 'PROWL';
              ba.targetId = null;
              ba.targetX = rs.x;
              ba.targetY = rs.y;
              ba.stateTimer = 0;
              ba.attackCooldown = 0;
              ba.dustTimer = 0;
              ba.raidRepelDelay = 999;
              ba.baseScale = 0.92;
              ba.active = false;
            });
            scene.lastBeastIncKey = null;
          }
          if (scene.storageNodes) {
            Object.keys(scene.storageNodes).forEach(function (sid) {
              var sn = scene.storageNodes[sid];
              if (sn && sn.container) sn.container.setVisible(false);
            });
          }
          if (scene.typhoonActor) {
            scene.typhoonActor.active = false;
            scene.typhoonActor.leaving = false;
            scene.typhoonActor.targetQueue = [];
            scene.typhoonActor.currentTarget = null;
            scene.typhoonActor.impactTimer = 0;
            scene.typhoonActor.fxTimer = 0;
            scene.typhoonActor.lastStrikeSeqPlayed = 0;
            scene.typhoonActor.container.setPosition(-180, 1180).setVisible(false);
            if (scene.typhoonActor.coreSprite) scene.typhoonActor.coreSprite.setAngle(0).setScale(1.38);
            scene.lightningTimer = 5.5;
            scene.lightningFlash = 0;
          }
          scene.wasFireLit = Boolean(st.earlyMilestones && st.earlyMilestones.fireLit);
          scene.wasShelterBuilt = Boolean(st.earlyMilestones && st.earlyMilestones.shelterBuilt);
          scene.lastShelterCollapses = (st.earlyMilestones && st.earlyMilestones.shelterCollapses) || 0;
          if (scene.farmPlotNodes) {
            scene.farmPlotNodes.forEach(function (fn) { fn.container.setVisible(false); });
            scene.lastHarvestCount = 0;
          }
          if (scene.nightOverlay) scene.nightOverlay.setFillStyle(0x0b1630, 0);
          if (scene.weatherOverlay) scene.weatherOverlay.setFillStyle(0x000000, 0);
          scene.syncState(st);
          scene.focusZone(ZONES.COAST);
        };

        scene.syncState = function (st) {
          Object.keys(scene.fogMap).forEach(function (zk) {
            var unlocked = st.unlockedZones.indexOf(zk) !== -1;
            var fog = scene.fogMap[zk];
            if (unlocked && fog.visible) {
              scene.tweens.add({ targets: fog, alpha: 0, duration: 700, onComplete: function () { fog.setVisible(false); } });
            } else if (!unlocked && !fog.visible) {
              fog.setVisible(true).setAlpha(0.72);
            }
          });

          var camp = Spec.zones[st.mainCampZone] || Spec.zones.COAST;
          scene.propFire.setPosition(camp.anchorX, camp.anchorY - 12);
          scene.fireGlowOuter.setPosition(camp.anchorX, camp.anchorY - 12);
          scene.fireGlowInner.setPosition(camp.anchorX, camp.anchorY - 12);
          var fireLitNow = st.campfire > 0 && (!st.earlyMilestones || st.earlyMilestones.fireLit || st.campfire >= 20);
          if (!fireLitNow) {
            scene.propFire.setTint(0x3a322e).setScale(0.45).setRotation(0);
          } else {
            scene.propFire.clearTint();
            var targetFireScale = 0.5 + (st.campfire / 100) * 0.7;
            if (scene.wasFireLit === false && st.day > 0) {
              scene.propFire.setScale(0.35);
              scene.tweens.add({ targets: scene.propFire, scale: targetFireScale, duration: 520, ease: 'Back.easeOut' });
              scene.spawnFloat(camp.anchorX, camp.anchorY - 46, '🔥 첫 모닥불!', '#ffd166');
              if (Audio.playGodPower) Audio.playGodPower();
            } else {
              scene.propFire.setScale(targetFireScale);
            }
          }
          scene.wasFireLit = Boolean(fireLitNow);

          scene.propWorkshop.setPosition(camp.anchorX + 96, camp.anchorY - 40);
          scene.propWorkshop.setVisible(st.discoveredRecipes.length > 0 || st.civStage !== 'SURVIVAL_DAWN');

          scene.propRaft.setVisible(st.tech.RAFT.stage >= 2 && (st.priorityBranch === 'RAFT' || st.tech.RAFT.completed));
          scene.propRaft.setScale(0.55 + Math.max(0, st.tech.RAFT.stage - 1) * 0.24);

          scene.propPalace.setVisible(st.tech.PALACE.stage >= 1 && (st.priorityBranch === 'PALACE' || st.tech.PALACE.completed));
          scene.propPalace.setScale(0.65 + st.tech.PALACE.stage * 0.24);

          scene.propGrave.setPosition(camp.anchorX - 110, camp.anchorY + 55);
          scene.propGrave.setVisible(st.totalDeaths > 0);

          var inc = st.activeIncident;
          var isBeastInc = Boolean(inc && (inc.id === 'inc_wild_boar_raid' || inc.id === 'inc_beast_pack_prowl' || inc.id === 'inc_ferocious_beast' || inc.id === 'inc_tiger_hunt'));
          if (scene.boarActors) {
            if (isBeastInc) {
              var bKey = inc.id + '_' + inc.dayStarted;
              if (bKey !== scene.lastBeastIncKey) {
                scene.lastBeastIncKey = bKey;
                var raidCount = inc.id === 'inc_beast_pack_prowl' ? 3 : (inc.id === 'inc_wild_boar_raid' ? 2 : 1);
                var raidScale = (inc.id === 'inc_ferocious_beast' || inc.id === 'inc_tiger_hunt') ? 1.18 : 0.96;
                var bz = Spec.zones[inc.zone] || Spec.zones.FOREST;
                var anchorX = bz.anchorX;
                var anchorY = bz.anchorY;
                if (Array.isArray(inc.targetIds) && inc.targetIds.length > 0 && scene.villagerNodes[inc.targetIds[0]] && scene.villagerNodes[inc.targetIds[0]].container.visible) {
                  anchorX = scene.villagerNodes[inc.targetIds[0]].container.x;
                  anchorY = scene.villagerNodes[inc.targetIds[0]].container.y;
                }
                scene.boarActors.forEach(function (ba, idx) {
                  if (idx < raidCount) {
                    var sAng = (idx * 2.15) - 0.8;
                    var sx = Math.max(140, Math.min(WORLD_W - 140, anchorX + Math.cos(sAng) * 210));
                    var sy = Math.max(140, Math.min(WORLD_H - 140, anchorY + Math.sin(sAng) * 160));
                    ba.active = true;
                    ba.role = 'RAID';
                    ba.aiState = 'CHARGE';
                    ba.baseScale = raidScale;
                    ba.sprite.setScale(raidScale);
                    ba.container.setPosition(sx, sy).setVisible(true);
                    ba.targetId = (Array.isArray(inc.targetIds) && inc.targetIds.length > 0)
                      ? inc.targetIds[idx % inc.targetIds.length]
                      : null;
                    ba.stateTimer = 0;
                    ba.attackCooldown = 0.25;
                    ba.dustTimer = 0;
                    ba.raidRepelDelay = inc.repelled ? 3.8 : 999;
                    ba.aggroRing.setVisible(true);
                    ba.badge.setText('💢');
                  } else {
                    ba.active = false;
                    ba.role = 'AMBIENT';
                    ba.container.setVisible(false);
                    ba.aggroRing.setVisible(false);
                  }
                });
              } else {
                scene.boarActors.forEach(function (ba) {
                  if (ba.active && ba.role === 'RAID' && inc.repelled) {
                    ba.raidRepelDelay = Math.min(ba.raidRepelDelay, 2.5);
                  }
                });
              }
            } else {
              scene.lastBeastIncKey = null;
              var canAmbient = st.unlockedZones.indexOf('FOREST') !== -1
                && st.phase !== GAME_PHASES.ENDED
                && (!st.ecosystem || st.ecosystem.herbivores > 15);
              scene.boarActors.forEach(function (ba, idx) {
                if (idx === 0) {
                  if (!canAmbient) {
                    ba.active = false;
                    ba.container.setVisible(false);
                    ba.aggroRing.setVisible(false);
                    ba.role = 'AMBIENT';
                    return;
                  }
                  ba.active = true;
                  ba.container.setVisible(true);
                  ba.baseScale = 0.9;
                  ba.sprite.setScale(0.9);
                  if (ba.role === 'RAID') {
                    ba.role = 'AMBIENT';
                    ba.aiState = 'RETREAT';
                    ba.targetId = null;
                    ba.targetX = 360;
                    ba.targetY = 300;
                    ba.stateTimer = 2.6;
                    ba.sprite.clearTint();
                    ba.aggroRing.setVisible(false);
                    ba.badge.setText('💨');
                  }
                } else {
                  ba.active = false;
                  ba.role = 'AMBIENT';
                  ba.container.setVisible(false);
                  ba.aggroRing.setVisible(false);
                }
              });
            }
          }
          scene.propOmen.setVisible(st.activeWeather === WEATHER_TYPES.BLOOD_MOON);
          if (scene.propRebelTotem) scene.propRebelTotem.setVisible(Boolean(st.rebelTribe && st.rebelTribe.founded));

          // 점진적 캠프/마을 건축물 출현 애니메이션 (+ 첫 임시 거처 공사중/붕괴/완공 연출)
          if (scene.growthProps) {
            var emSync = st.earlyMilestones || null;
            scene.growthProps.forEach(function (gp) {
              var shouldShow = Boolean(gp.cond(st));
              if (shouldShow && !gp.shown) {
                gp.shown = true;
                gp.sprite.setVisible(true).setScale(0.05);
                scene.tweens.add({
                  targets: gp.sprite,
                  scale: gp.key === 'beach_lean_1' && emSync && !emSync.shelterBuilt ? Math.max(0.38, 0.38 + 0.45 * (emSync.shelterProgress / 100)) : gp.targetScale,
                  duration: 460,
                  ease: 'Back.easeOut'
                });
              } else if (!shouldShow && gp.shown) {
                gp.shown = false;
                gp.sprite.setVisible(false).setScale(0);
              }
              if (gp.key === 'beach_lean_1' && gp.shown && emSync) {
                if (!emSync.shelterBuilt && emSync.shelterProgress > 0) {
                  var pScale = 0.38 + 0.45 * (emSync.shelterProgress / 100);
                  gp.sprite.setScale(pScale).setTint(0x9ea7ad).setAngle(emSync.shelterCollapses > 0 ? -14 : -6);
                  if ((emSync.shelterCollapses || 0) > (scene.lastShelterCollapses || 0)) {
                    scene.tweens.add({ targets: gp.sprite, x: gp.sprite.x + 6, duration: 65, yoyo: true, repeat: 2 });
                    scene.spawnFloat(gp.sprite.x, gp.sprite.y - 44, '🪵💥 거처 붕괴!', '#ff9f43');
                    scene.shake(180, 0.007);
                    if (Audio.playClash) Audio.playClash();
                  }
                } else if (emSync.shelterBuilt) {
                  gp.sprite.clearTint().setAngle(0);
                  if (scene.wasShelterBuilt === false && st.day > 0) {
                    gp.sprite.setScale(0.55);
                    scene.tweens.add({ targets: gp.sprite, scale: gp.targetScale, duration: 480, ease: 'Back.easeOut' });
                    scene.spawnFloat(gp.sprite.x, gp.sprite.y - 46, '🛖 첫 거처 완성!', '#ffe3bd');
                  } else {
                    gp.sprite.setScale(gp.targetScale);
                  }
                }
                scene.lastShelterCollapses = emSync.shelterCollapses || 0;
                scene.wasShelterBuilt = Boolean(emSync.shelterBuilt);
              }
            });
          }

          // 물리 자원 저장소 상태·파손·만재 동기화
          if (scene.storageNodes && Array.isArray(st.storages)) {
            var capsSync = Engine.getStorageCapacities ? Engine.getStorageCapacities(st) : {};
            st.storages.forEach(function (storage) {
              var sn = scene.ensureStorageNode(storage);
              if (!sn) return;
              sn.container.setVisible(Boolean(storage.built));
              if (!storage.built) return;
              sn.container.setPosition(storage.x, storage.y).setDepth(Math.round(storage.y / 10));
              var hpRatio = storage.hp / Math.max(1, storage.maxHp);
              if (storage.destroyed || storage.hp <= 0) {
                sn.sprite.setTint(0x4a4340).setAngle(-28).setScale(sn.baseScale, sn.baseScale * 0.65);
              } else if (hpRatio < 0.99) {
                sn.sprite.setTint(0x9aa5ad).setAngle(-10).setScale(sn.baseScale);
              } else {
                sn.sprite.clearTint().setAngle(0).setScale(sn.baseScale);
              }

              var capKeysS = Object.keys(storage.capacities || {});
              var maxFillRatio = 0;
              var anyFull = false;
              for (var csi = 0; csi < capKeysS.length; csi++) {
                var srk = capKeysS[csi];
                var sCap = Math.max(1, capsSync[srk] || storage.capacities[srk] || 1);
                var sRatio = Math.min(1, (st.resources[srk] || 0) / sCap);
                if (sRatio > maxFillRatio) maxFillRatio = sRatio;
                if (Math.floor(st.resources[srk] || 0) >= sCap) anyFull = true;
              }
              sn.barGfx.clear();
              sn.barGfx.lineStyle(5, 0x0d171c, 0.78);
              sn.barGfx.lineBetween(-20, 26, 20, 26);
              if (hpRatio < 0.99) {
                sn.barGfx.lineStyle(3, storage.destroyed ? 0xff5a66 : 0xf4a261, 0.95);
                sn.barGfx.lineBetween(-19, 26, -19 + Math.round(38 * Math.max(0.05, hpRatio)), 26);
                sn.statusTxt.setText(storage.destroyed ? '💥 파손' : '🛠 ' + Math.round(hpRatio * 100) + '%').setColor(storage.destroyed ? '#ff5a66' : '#ffd166').setVisible(true);
              } else if (anyFull) {
                sn.barGfx.lineStyle(3, 0xff5a66, 0.95);
                sn.barGfx.lineBetween(-19, 26, 19, 26);
                sn.statusTxt.setText('MAX').setColor('#ffd166').setVisible(true);
              } else {
                sn.barGfx.lineStyle(3, maxFillRatio >= 0.8 ? 0xffd166 : 0x52b788, 0.9);
                sn.barGfx.lineBetween(-19, 26, -19 + Math.round(38 * maxFillRatio), 26);
                sn.statusTxt.setText('').setVisible(false);
              }
            });
          }

          // 개간 농지(밭) 4단계 픽셀 아트 프레임 동기화
          if (scene.farmPlotNodes && st.primaryIndustry) {
            var piSync = st.primaryIndustry;
            var cropPct = Math.min(100, Math.round(piSync.cropProgress || 0));
            var farmFrame = (st.activeWeather === WEATHER_TYPES.DROUGHT || st.activeWeather === WEATHER_TYPES.TYPHOON)
              ? 3
              : (cropPct >= 85 ? 2 : (cropPct >= 40 ? 1 : 0));
            scene.farmPlotNodes.forEach(function (fn, idx) {
              var vis = idx < (piSync.farmPlots || 0);
              fn.container.setVisible(vis);
              if (vis) {
                if (fn.sprite && fn.sprite.texture && fn.sprite.texture.key === 'sprites_farm') {
                  fn.sprite.setFrame(farmFrame);
                }
                fn.label.setText(cropPct + '%');
              }
            });
            if ((piSync.totalHarvests || 0) > (scene.lastHarvestCount || 0)) {
              scene.lastHarvestCount = piSync.totalHarvests || 0;
              scene.spawnFloat(1240, 825, '+🌾 ' + (piSync.lastHarvestAmount || 0), '#ffd166');
            }
          }
          if (scene.typhoonActor) {
            var isTyNow = st.activeWeather === WEATHER_TYPES.TYPHOON || (st.activeIncident && st.activeIncident.id === 'inc_typhoon');
            if (isTyNow && st.phase !== GAME_PHASES.ENDED) {
              if (!scene.typhoonActor.active || scene.typhoonActor.leaving) {
                scene.typhoonActor.active = true;
                scene.typhoonActor.leaving = false;
                scene.typhoonActor.container.setVisible(true);
                if (scene.typhoonActor.container.x < 40) {
                  scene.typhoonActor.container.setPosition(140, 1180);
                }
              }
            } else if (scene.typhoonActor.active) {
              scene.typhoonActor.leaving = true;
            }
          }

          if (st.activeWeather === WEATHER_TYPES.BLOOD_MOON) scene.weatherOverlay.setFillStyle(0x9e1120, 0.24);
          else if (st.activeWeather === WEATHER_TYPES.DROUGHT) scene.weatherOverlay.setFillStyle(0xf4a261, 0.14);
          else if (st.activeWeather === WEATHER_TYPES.TYPHOON || st.activeWeather === WEATHER_TYPES.RAIN) scene.weatherOverlay.setFillStyle(0x163142, 0.22);
          else scene.weatherOverlay.setFillStyle(0x000000, 0);

          // 말풍선 과다 노출 방지: 추적 대상 우선 + HIGH(위기/사건) 최대 3개, NORMAL 일상 최대 1개
          var visibleBubbleIds = {};
          var bubbleCandidates = st.villagers.filter(function (vv) {
            if (!vv.alive || !vv.speechBubble || !vv.speechBubble.text) return false;
            var age = st.day - vv.speechBubble.day;
            if (age < 0) return false;
            var isHigh = vv.speechBubble.priority === 'HIGH'
              || vv.speechBubble.mood === 'ANGRY'
              || vv.speechBubble.mood === 'GRIEF'
              || vv.speechBubble.mood === 'FERAL'
              || vv.speechBubble.mood === 'CRAFT';
            return isHigh ? age <= 1 : age === 0;
          }).sort(function (a, b) {
            var aF = a.id === followedVillagerId ? 1 : 0;
            var bF = b.id === followedVillagerId ? 1 : 0;
            if (aF !== bF) return bF - aF;
            var aH = a.speechBubble.priority === 'HIGH' ? 1 : 0;
            var bH = b.speechBubble.priority === 'HIGH' ? 1 : 0;
            if (aH !== bH) return bH - aH;
            return b.speechBubble.day - a.speechBubble.day;
          });
          var bubbleTotal = 0;
          var bubbleNormal = 0;
          for (var bc = 0; bc < bubbleCandidates.length && bubbleTotal < 3; bc++) {
            var cv = bubbleCandidates[bc];
            var cHigh = cv.speechBubble.priority === 'HIGH'
              || cv.speechBubble.mood === 'ANGRY'
              || cv.speechBubble.mood === 'GRIEF'
              || cv.speechBubble.mood === 'FERAL'
              || cv.speechBubble.mood === 'CRAFT';
            if (!cHigh) {
              if (bubbleNormal >= 1) continue;
              bubbleNormal++;
            }
            visibleBubbleIds[cv.id] = true;
            bubbleTotal++;
          }

          var activeIds = {};
          st.villagers.forEach(function (v, idx) {
            activeIds[v.id] = true;
            var node = scene.villagerNodes[v.id];
            if (!v.alive) {
              if (node) node.container.setVisible(false);
              return;
            }
            var isTribeRebel = v.tribe === 'REBEL_TRIBE' && scene.textures.exists('sprites_rebel');
            var frame = isTribeRebel ? ((idx % 3 === 0) ? 1 : (idx % 3 === 1 ? 0 : 2)) : getFrameForVillager(v);
            var texKey = isTribeRebel ? 'sprites_rebel' : ((v.sex === 'F' && scene.textures.exists('sprites_f')) ? 'sprites_f' : 'sprites');
            var fColor = isTribeRebel ? 0xff1e42 : (FACTION_HEX[v.faction] || 0xadb5bd);

            if (!node) {
              var container = scene.add.container(v.x, v.y).setDepth(6);
              var selectRing = scene.add.ellipse(0, 26, 56, 22, 0xffe3a3, 0).setVisible(false);
              selectRing.setStrokeStyle(2.5, 0xffe3a3, 0.95);
              var ring = scene.add.ellipse(0, 26, 46, 18, fColor, 0.42);
              ring.setStrokeStyle(2.5, fColor, 0.95);
              var sprite = scene.add.sprite(0, 0, texKey, frame).setScale(0.76);
              sprite.setInteractive({ useHandCursor: true });
              sprite.on('pointerup', function (ptr) {
                if (isAnyModalOpen()) { scene.isDragging = false; return; }
                if (Math.hypot(ptr.x - scene.dragStart.x, ptr.y - scene.dragStart.y) < 10) {
                  followedVillagerId = v.id;
                  openVillagerInspector(v.id);
                  updateRoster();
                }
              });
              var actIcon = scene.add.text(24, -18, '', { fontSize: '16px' }).setOrigin(0.5);
              var romIcon = scene.add.text(-22, -24, '', { fontSize: '14px' }).setOrigin(0.5);
              var repBadge = scene.add.graphics().setPosition(-22, -24).setVisible(false);
              repBadge.fillStyle(0xffd859, 1);
              repBadge.lineStyle(1, 0x8f5b0c, 1);
              for (var rp = 0; rp < 5; rp++) {
                var rAng = (rp * Math.PI * 2) / 5 - Math.PI / 2;
                repBadge.fillCircle(Math.cos(rAng) * 4.4, Math.sin(rAng) * 4.4, 3.2);
                repBadge.strokeCircle(Math.cos(rAng) * 4.4, Math.sin(rAng) * 4.4, 3.2);
              }
              repBadge.fillStyle(0xe09f24, 1);
              repBadge.fillCircle(0, 0, 3.6);
              repBadge.lineStyle(0.9, 0x7a4b06, 1);
              repBadge.strokeCircle(0, 0, 3.6);
              repBadge.fillStyle(0xfff3b0, 1);
              repBadge.fillCircle(0, 0, 1.9);
              repBadge.fillStyle(0x7a4b06, 1);
              repBadge.fillCircle(0, 0, 0.8);
              var nameText = scene.add.text(0, 34, v.name, {
                fontSize: '12px',
                fontFamily: 'Pretendard, Malgun Gothic, sans-serif',
                color: '#fff6e5',
                stroke: '#10181d',
                strokeThickness: 3
              }).setOrigin(0.5, 0);
              var bubbleBg = scene.add.text(0, -48, '', {
                fontSize: '11px',
                fontFamily: 'Pretendard, Malgun Gothic, sans-serif',
                color: '#1b1c1f',
                backgroundColor: 'rgba(255,250,238,0.92)',
                padding: { x: 6, y: 3 }
              }).setOrigin(0.5, 1).setVisible(false);

              container.add([selectRing, ring, sprite, actIcon, repBadge, romIcon, nameText, bubbleBg]);
              node = {
                id: v.id,
                container: container,
                selectRing: selectRing,
                ring: ring,
                sprite: sprite,
                actIcon: actIcon,
                repBadge: repBadge,
                romIcon: romIcon,
                nameText: nameText,
                bubble: bubbleBg,
                targetX: v.x,
                targetY: v.y,
                liveState: 'WORK',
                liveAction: 'IDLE',
                lastActivity: v.activity,
                lastDirective: v.workDirective || 'AUTO',
                waitTimer: 0.4 + Math.random() * 2.0,
                fxTimer: 0.6 + Math.random() * 1.4
              };
              pickNextSpot(v, node, getDayPeriod(), idx);
              scene.villagerNodes[v.id] = node;
            } else {
              node.container.setVisible(true);
              node.sprite.setTexture(texKey, frame);
              node.ring.setFillStyle(fColor, 0.42);
              node.ring.setStrokeStyle(2.5, fColor, 0.95);
              node.nameText.setText(v.name);
              var curDir = v.workDirective || 'AUTO';
              if ((node.lastActivity !== v.activity || node.lastDirective !== curDir) && getDayPeriod() === 'DAY') {
                node.lastActivity = v.activity;
                node.lastDirective = curDir;
                pickNextSpot(v, node, 'DAY', idx);
              }
            }

            var isLeader = st.regime === 'AUTOCRACY' && v.id === st.leaderId;
            var isRep = st.regime === 'REPUBLIC' && Array.isArray(st.representativeIds) && st.representativeIds.indexOf(v.id) !== -1;
            var statusPrefix = (v.health <= 20 ? '🚨' : '') + (v.isQuarantined ? '🚧' : (v.isSick ? '☣' : ''));
            if (node.repBadge) node.repBadge.setVisible(isRep);
            node.romIcon.setPosition(isRep ? -6 : -22, -24);
            node.romIcon.setText(statusPrefix + (isLeader ? '👑' : '') + getRomanceTag(v));
            if (isTribeRebel) {
              node.ring.setFillStyle(0xc9184a, 0.56);
              node.ring.setStrokeStyle(3.2, 0xff4d6d, 1.0);
              node.sprite.setScale(0.84);
            } else {
              node.sprite.setScale(0.76);
            }
            if (v.isSick) node.sprite.setTint(0x9ef0a8);
            else node.sprite.clearTint();
            if (isLeader) {
              node.ring.setStrokeStyle(3.2, 0xffd166, 1.0);
            } else if (isRep) {
              node.ring.setStrokeStyle(2.8, 0xf4c430, 0.98);
            }
            node.selectRing.setVisible(followedVillagerId === v.id);

            if (visibleBubbleIds[v.id] && v.speechBubble && v.speechBubble.text) {
              node.bubble.setText(v.speechBubble.text).setVisible(true);
            } else {
              node.bubble.setVisible(false);
            }
          });
          Object.keys(scene.villagerNodes).forEach(function (nid) {
            if (!activeIds[nid]) {
              scene.villagerNodes[nid].container.destroy();
              delete scene.villagerNodes[nid];
            }
          });
        };

        scene.cameras.main.centerOn(Spec.zones.COAST.anchorX, Spec.zones.COAST.anchorY);
        var initZoom = isMobileTouch() ? 1.15 : Spec.meta.camera.defaultZoom;
        scene.cameras.main.setZoom(Math.max(getEffectiveMinZoom(scene.cameras.main), Math.min(Spec.meta.camera.maxZoom, initZoom)));
        scene.syncState(state);
        updateRoster();
      },

      update: function (time, delta) {
        var scene = this;
        var dt = Math.min(0.08, delta / 1000);
        var effSpeed = getEffectiveSimSpeed();
        var simRunning = (state.phase === GAME_PHASES.PLAYING || state.phase === GAME_PHASES.CIVIL_WAR) && effSpeed > 0;

        // 1) 24시간 시계 및 하루 틱 진행
        if (simRunning) {
          var intervalMs = Spec.timing.speedIntervalMs[String(effSpeed)] || 12000;
          if (intervalMs > 0) {
            dayProgress += delta / intervalMs;
            if (dayProgress >= 1.0) {
              dayProgress -= 1.0;
              dispatchAndSync({ type: ACTION_TYPES.TICK });
            }
          }
          $('hud-clock').textContent = formatClock();
        }

        // 2) 낮/밤 조명 & 모닥불 빛무리
        var hour = getClockHour();
        var nightAlpha = 0;
        var nightColor = 0x0b1630;
        if (hour >= 21 || hour < 5) {
          nightAlpha = 0.48;
        } else if (hour >= 5 && hour < 7.5) {
          nightColor = 0xffb38a;
          nightAlpha = (1 - (hour - 5) / 2.5) * 0.24;
        } else if (hour >= 17.5 && hour < 21) {
          var t = (hour - 17.5) / 3.5;
          nightColor = t < 0.45 ? 0xf48c53 : 0x0b1630;
          nightAlpha = t < 0.45 ? t * 0.42 : 0.19 + ((t - 0.45) / 0.55) * 0.29;
        }
        scene.nightOverlay.setFillStyle(nightColor, nightAlpha);

        var glowStrength = nightAlpha > 0.14 && state.campfire > 5 ? (0.14 + Math.sin(time * 0.006) * 0.03) * (state.campfire / 100) : 0;
        scene.fireGlowOuter.setFillStyle(0xff9f43, glowStrength * 0.75);
        scene.fireGlowInner.setFillStyle(0xffd166, glowStrength * 1.15);

        // 3) 빗줄기
        var raining = state.activeWeather === WEATHER_TYPES.RAIN || state.activeWeather === WEATHER_TYPES.TYPHOON;
        for (var r = 0; r < scene.rainDrops.length; r++) {
          var drop = scene.rainDrops[r];
          drop.setVisible(raining);
          if (raining && simRunning) {
            drop.y += (state.activeWeather === WEATHER_TYPES.TYPHOON ? 22 : 13) * Math.max(0.5, effSpeed);
            drop.x -= (state.activeWeather === WEATHER_TYPES.TYPHOON ? 8 : 3) * Math.max(0.5, effSpeed);
            if (drop.y > WORLD_H) drop.y = -20;
            if (drop.x < 0) drop.x = WORLD_W;
          }
        }

        // 3-B) 배회형 파괴 태풍 소용돌이 AI (Nano Banana 4프레임 픽셀 아트, 파괴 시에만 화면 흔들림)
        if (state.activeWeather === WEATHER_TYPES.TYPHOON && simRunning) {
          scene.lightningTimer = (scene.lightningTimer === undefined ? 5.5 : scene.lightningTimer) - dt;
          if (scene.lightningTimer <= 0) {
            scene.lightningTimer = 5.0 + Math.random() * 3.0;
            scene.lightningFlash = 0.14;
          }
          if (scene.lightningFlash > 0) {
            scene.lightningFlash = Math.max(0, scene.lightningFlash - dt);
            var flAlpha = (scene.lightningFlash / 0.14) * 0.34;
            scene.weatherOverlay.setFillStyle(0xdcf4ff, flAlpha);
          } else {
            scene.weatherOverlay.setFillStyle(0x102736, 0.26);
          }
        }
        if (scene.typhoonActor && scene.typhoonActor.active && scene.typhoonActor.container.visible) {
          var ty = scene.typhoonActor;
          var tySpeedMult = Math.max(0.55, effSpeed);
          if (ty.coreSprite) {
            var breathe = 1.38 + Math.sin(time * 0.008) * 0.04;
            ty.coreSprite.setScale(breathe);
          }
          if (ty.outerSprite) {
            ty.outerSprite.setScale(1.85 + Math.sin(time * 0.006) * 0.08);
          }
          if (ty.shadow) {
            ty.shadow.setScale(1 + Math.sin(time * 0.007) * 0.06, 1 + Math.cos(time * 0.007) * 0.05);
          }

          if (simRunning) {
            if (ty.fxTimer > 0) ty.fxTimer -= dt * tySpeedMult;

            if (ty.leaving) {
              var lx = -180 - ty.container.x;
              var ly = 1260 - ty.container.y;
              var ldist = Math.hypot(lx, ly);
              if (ldist > 24) {
                var lstep = Math.min(ldist, 220 * tySpeedMult * dt);
                ty.container.x += (lx / ldist) * lstep;
                ty.container.y += (ly / ldist) * lstep;
                if (ty.coreSprite) ty.coreSprite.setAngle((lx / ldist) * 6);
              } else {
                ty.active = false;
                ty.leaving = false;
                ty.currentTarget = null;
                ty.targetQueue = [];
                ty.container.setVisible(false);
                if (ty.coreSprite) ty.coreSprite.setAngle(0);
              }
            } else {
              // 강타 기록 우선 큐 구성
              var strikesNow = (state.activeIncident && Array.isArray(state.activeIncident.typhoonStrikes)) ? state.activeIncident.typhoonStrikes : [];
              if ((state.lastTyphoonStrikeSeq || 0) > ty.lastStrikeSeqPlayed && strikesNow.length > 0) {
                ty.lastStrikeSeqPlayed = state.lastTyphoonStrikeSeq || 0;
                strikesNow.slice(-2).forEach(function (stRec) {
                  ty.targetQueue.unshift({ x: stRec.x, y: stRec.y, strike: stRec, storageId: stRec.storageId });
                });
              }

              if (!ty.currentTarget) {
                if (ty.targetQueue.length === 0) {
                  var builtStorages = (state.storages || []).filter(function (s) { return s.built; });
                  builtStorages.forEach(function (s) {
                    ty.targetQueue.push({ x: s.x, y: s.y, storageId: s.id, name: s.name });
                  });
                  if (scene.propFire && scene.propFire.visible) ty.targetQueue.push({ x: scene.propFire.x, y: scene.propFire.y, prop: scene.propFire });
                  if (scene.propWorkshop && scene.propWorkshop.visible) ty.targetQueue.push({ x: scene.propWorkshop.x, y: scene.propWorkshop.y, prop: scene.propWorkshop });
                  if (scene.propRaft && scene.propRaft.visible) ty.targetQueue.push({ x: scene.propRaft.x, y: scene.propRaft.y, prop: scene.propRaft });
                  if (scene.growthProps) {
                    scene.growthProps.forEach(function (gp) {
                      if (gp.shown && gp.sprite.visible) ty.targetQueue.push({ x: gp.sprite.x, y: gp.sprite.y, prop: gp.sprite });
                    });
                  }
                }
                if (ty.targetQueue.length > 0) {
                  ty.currentTarget = ty.targetQueue.shift();
                  ty.impactTimer = 0.95;
                }
              }

              if (ty.currentTarget) {
                var txT = ty.currentTarget.x;
                var tyT = ty.currentTarget.y;
                var tdxT = txT - ty.container.x;
                var tdyT = tyT - ty.container.y;
                var tdistT = Math.hypot(tdxT, tdyT);

                if (tdistT > 48) {
                  var tstep = Math.min(tdistT, 165 * tySpeedMult * dt);
                  var perpX = -tdyT / Math.max(1, tdistT);
                  var perpY = tdxT / Math.max(1, tdistT);
                  var weave = Math.sin(time * 0.0055) * 26 * dt;
                  ty.container.x += (tdxT / tdistT) * tstep + perpX * weave;
                  ty.container.y += (tdyT / tdistT) * tstep + perpY * weave;
                  if (ty.coreSprite) {
                    var targetTilt = Math.max(-7, Math.min(7, (tdxT / Math.max(1, tdistT)) * 7));
                    ty.coreSprite.angle += (targetTilt - ty.coreSprite.angle) * 0.12;
                  }
                } else {
                  // 구조물 위에서 회전 — 실제 파손/완파 시에만 화면 흔들림 & 자원 유실 팝업
                  ty.impactTimer -= dt * tySpeedMult;
                  var rattleProp = ty.currentTarget.prop
                    || (ty.currentTarget.storageId && scene.storageNodes[ty.currentTarget.storageId] ? scene.storageNodes[ty.currentTarget.storageId].sprite : null);
                  if (rattleProp && rattleProp.active && ty.fxTimer <= 0) {
                    ty.fxTimer = 0.34;
                    scene.tweens.add({
                      targets: rattleProp,
                      x: rattleProp.x + (Math.random() - 0.5) * 8,
                      duration: 70,
                      yoyo: true,
                      ease: 'Quad.easeOut'
                    });
                    var stInfo = ty.currentTarget.strike;
                    if (stInfo && !stInfo._floated) {
                      stInfo._floated = true;
                      scene.shake(220, 0.009);
                      scene.spawnFloat(txT, tyT - 54, stInfo.destroyed ? '💥 완파!' : '💥 파손!', '#ff5a66');
                      var icoMap = { food: '🍖', water: '💧', wood: '🪵', stone: '🪨', fiber: '🌿', herb: '🍀', hide: '🦌', weapons: '⚔' };
                      var lKeys = Object.keys(stInfo.losses || {});
                      lKeys.slice(0, 3).forEach(function (lk, li) {
                        scene.spawnFloat(txT + (li - 1) * 24, tyT - 34 - li * 10, '-' + (icoMap[lk] || lk) + stInfo.losses[lk], '#ffd166');
                      });
                      if (time - lastLiveClashSfx > 1200) {
                        lastLiveClashSfx = time;
                        Audio.playClash();
                      }
                    }
                  }
                  if (ty.impactTimer <= 0) {
                    ty.currentTarget = null;
                  }
                }
              }

              // 주변 생존자 강풍 밀침
              if (scene.villagerNodes) {
                state.villagers.forEach(function (vv) {
                  if (!vv.alive) return;
                  var vn = scene.villagerNodes[vv.id];
                  if (!vn || !vn.container.visible) return;
                  var gdx = vn.container.x - ty.container.x;
                  var gdy = vn.container.y - ty.container.y;
                  var gdist = Math.hypot(gdx, gdy);
                  if (gdist > 8 && gdist < 190) {
                    var push = (1 - gdist / 190) * 140 * tySpeedMult * dt;
                    vn.container.x = Math.max(120, Math.min(WORLD_W - 120, vn.container.x + (gdx / gdist) * push));
                    vn.container.y = Math.max(120, Math.min(WORLD_H - 120, vn.container.y + (gdy / gdist) * push));
                    if (vn.actIcon) vn.actIcon.setText('😱');
                  }
                });
              }
            }
          }
        }

        // 4) 생존자 실제 보행, 작업/제작/수면/교전 애니메이션 (순간이동 없음)
        var period = getDayPeriod();
        var walkSpeed = 92 * Math.max(0.5, effSpeed);
        if (scene.combatGraphics) scene.combatGraphics.clear();

        // 4-A) 능동형 야생 멧돼지 / 맹수 추적·돌진·배회 AI
        var activeBoars = [];
        if (scene.boarActors) {
          var liveInc = state.activeIncident;
          var visibleVillagers = state.villagers.filter(function (vv) {
            return vv.alive && scene.villagerNodes[vv.id] && scene.villagerNodes[vv.id].container.visible;
          });
          var fSpotsAll = ZONE_SPOTS.FOREST || [{ x: 460, y: 310 }];

          scene.boarActors.forEach(function (b) {
            if (!b.active || !b.container.visible) return;
            if (simRunning) {
              if (b.attackCooldown > 0) b.attackCooldown -= dt * Math.max(0.5, effSpeed);
              if (b.dustTimer > 0) b.dustTimer -= dt * Math.max(0.5, effSpeed);

              var bx = b.container.x;
              var by = b.container.y;

              if (b.role === 'RAID') {
                if (liveInc && liveInc.repelled) {
                  b.raidRepelDelay -= dt * Math.max(0.5, effSpeed);
                  if (b.raidRepelDelay <= 0 && b.aiState !== 'RETREAT') {
                    b.aiState = 'RETREAT';
                    b.targetX = 240;
                    b.targetY = 220;
                    b.sprite.clearTint();
                    b.aggroRing.setVisible(false);
                    b.badge.setText('💨');
                  }
                }

                if (b.aiState === 'RETREAT') {
                  var rdx = b.targetX - bx;
                  var rdy = b.targetY - by;
                  var rdist = Math.hypot(rdx, rdy);
                  if (rdist > 18) {
                    var rstep = Math.min(rdist, walkSpeed * 2.1 * dt);
                    b.container.x += (rdx / rdist) * rstep;
                    b.container.y += (rdy / rdist) * rstep;
                    b.sprite.setFlipX(rdx < 0);
                    b.sprite.setAngle(rdx < 0 ? -8 : 8);
                    b.sprite.y = -Math.abs(Math.sin(time * 0.024 + b.index)) * 7;
                  } else {
                    if (b.index > 0) {
                      b.active = false;
                      b.container.setVisible(false);
                      return;
                    }
                    b.role = 'AMBIENT';
                    b.aiState = 'PROWL';
                    b.targetId = null;
                    b.badge.setText('🐗');
                    b.sprite.setAngle(0);
                  }
                } else {
                  var tNode = null;
                  var tVillager = null;
                  if (b.targetId && scene.villagerNodes[b.targetId] && scene.villagerNodes[b.targetId].container.visible) {
                    tVillager = visibleVillagers.find(function (vv) { return vv.id === b.targetId; }) || null;
                    if (tVillager) tNode = scene.villagerNodes[tVillager.id];
                  }
                  if (!tNode && liveInc) {
                    var prioIds = [];
                    if (Array.isArray(liveInc.targetIds)) prioIds = prioIds.concat(liveInc.targetIds);
                    if (Array.isArray(liveInc.defenderIds)) prioIds = prioIds.concat(liveInc.defenderIds);
                    var prioPool = visibleVillagers.filter(function (vv) { return prioIds.indexOf(vv.id) !== -1; });
                    if (prioPool.length > 0) {
                      tVillager = prioPool[b.index % prioPool.length];
                      b.targetId = tVillager.id;
                      tNode = scene.villagerNodes[tVillager.id];
                    }
                  }
                  if (!tNode && visibleVillagers.length > 0) {
                    var bestD = 99999;
                    var bestV = null;
                    for (var vi = 0; vi < visibleVillagers.length; vi++) {
                      var cv = visibleVillagers[vi];
                      var cn = scene.villagerNodes[cv.id];
                      var vd = Math.hypot(cn.container.x - bx, cn.container.y - by);
                      if (vd < bestD) { bestD = vd; bestV = cv; }
                    }
                    if (bestV) {
                      tVillager = bestV;
                      b.targetId = bestV.id;
                      tNode = scene.villagerNodes[bestV.id];
                    }
                  }

                  if (tNode) {
                    var tx = tNode.container.x;
                    var ty = tNode.container.y;
                    var tdx = tx - bx;
                    var tdy = ty - by;
                    var tdist = Math.hypot(tdx, tdy);

                    if (b.aiState === 'PROWL' || b.aiState === 'STALK') b.aiState = 'CHARGE';

                    if (b.aiState === 'CIRCLE') {
                      b.stateTimer -= dt * Math.max(0.5, effSpeed);
                      b.orbitAngle += dt * 3.8 * (b.index % 2 === 0 ? 1 : -1);
                      var ox = tx + Math.cos(b.orbitAngle) * 76;
                      var oy = ty + Math.sin(b.orbitAngle) * 58;
                      var odx = ox - bx;
                      var ody = oy - by;
                      var odist = Math.max(1, Math.hypot(odx, ody));
                      var ostep = Math.min(odist, walkSpeed * 1.45 * dt);
                      b.container.x += (odx / odist) * ostep;
                      b.container.y += (ody / odist) * ostep;
                      b.sprite.setFlipX(tdx < 0);
                      b.sprite.setAngle(0);
                      b.sprite.y = -Math.abs(Math.sin(time * 0.02 + b.index)) * 5;
                      b.badge.setText('🐗');
                      if (b.stateTimer <= 0) {
                        b.aiState = 'CHARGE';
                        b.badge.setText('💢');
                      }
                    } else {
                      var cSpd = walkSpeed * (b.index === 0 ? 2.25 : 2.05);
                      if (tdist > 44) {
                        var bstep = Math.min(tdist, cSpd * dt);
                        b.container.x += (tdx / tdist) * bstep;
                        b.container.y += (tdy / tdist) * bstep;
                        b.sprite.setFlipX(tdx < 0);
                        b.sprite.setAngle(tdx < 0 ? -12 : 12);
                        b.sprite.y = -Math.abs(Math.sin(time * 0.028 + b.index * 2)) * 9;
                        b.sprite.setTint(0xffb4a2);
                        b.aggroRing.setVisible(true);
                        var ringPulse = 0.92 + Math.sin(time * 0.016 + b.index) * 0.16;
                        b.aggroRing.setScale(ringPulse);
                        b.badge.setText('💢');
                        if (b.dustTimer <= 0) {
                          b.dustTimer = 0.65;
                          scene.spawnFloat(bx, by + 10, '💨', '#f1faee');
                        }
                      } else if (b.attackCooldown <= 0) {
                        b.attackCooldown = 1.15;
                        b.aiState = 'CIRCLE';
                        b.stateTimer = 0.65;
                        b.orbitAngle = Math.atan2(by - ty, bx - tx);
                        var lDirX = tdx / Math.max(1, tdist);
                        var lDirY = tdy / Math.max(1, tdist);
                        scene.tweens.add({
                          targets: b.sprite,
                          x: lDirX * 16,
                          y: lDirY * 10 - 6,
                          duration: 95,
                          yoyo: true,
                          ease: 'Quad.easeOut'
                        });
                        tNode.sprite.setTint(0xff3b4e);
                        (function (targetSp) {
                          scene.time.delayedCall(180, function () {
                            if (targetSp && targetSp.active) targetSp.clearTint();
                          });
                        })(tNode.sprite);
                        if (scene.combatGraphics) {
                          scene.combatGraphics.lineStyle(2.5, 0xff4d5a, 0.72);
                          scene.combatGraphics.lineBetween(bx, by - 4, tx, ty - 8);
                        }
                        scene.spawnFloat((bx + tx) / 2, (by + ty) / 2 - 22, Math.random() < 0.5 ? '💥' : '🐗!', '#ffe169');
                        scene.shake(110, 0.004);
                        if (time - lastLiveClashSfx > 1400) {
                          lastLiveClashSfx = time;
                          Audio.playClash();
                        }
                      }
                    }
                  }
                }
              } else {
                // AMBIENT 모드: 평소에도 숲을 배회하며 접근한 생존자를 추적·위협 돌진
                var scanRange = (state.campfire < 42 || period === 'NIGHT') ? 460 : 360;
                var nearV = null;
                var nearD = scanRange;
                for (var avi = 0; avi < visibleVillagers.length; avi++) {
                  var av = visibleVillagers[avi];
                  var an = scene.villagerNodes[av.id];
                  var ad = Math.hypot(an.container.x - bx, an.container.y - by);
                  var effR = av.zone === ZONES.FOREST ? Math.max(scanRange, 460) : scanRange;
                  if (ad < effR && ad < nearD) {
                    nearD = ad;
                    nearV = av;
                  }
                }

                if (b.aiState === 'RETREAT') {
                  b.stateTimer -= dt * Math.max(0.5, effSpeed);
                  var ardx = b.targetX - bx;
                  var ardy = b.targetY - by;
                  var ardist = Math.hypot(ardx, ardy);
                  if (ardist > 18 && b.stateTimer > 0) {
                    var arstep = Math.min(ardist, walkSpeed * 1.55 * dt);
                    b.container.x += (ardx / ardist) * arstep;
                    b.container.y += (ardy / ardist) * arstep;
                    b.sprite.setFlipX(ardx < 0);
                    b.sprite.setAngle(0);
                    b.sprite.y = -Math.abs(Math.sin(time * 0.02)) * 6;
                  } else {
                    b.aiState = 'PROWL';
                    b.sprite.clearTint();
                    b.aggroRing.setVisible(false);
                    b.badge.setText('🐗');
                    var np = fSpotsAll[Math.floor(Math.random() * fSpotsAll.length)];
                    b.targetX = np.x + (Math.random() - 0.5) * 90;
                    b.targetY = np.y + (Math.random() - 0.5) * 70;
                  }
                } else if (nearV && b.attackCooldown <= 0) {
                  var nn = scene.villagerNodes[nearV.id];
                  var ndx = nn.container.x - bx;
                  var ndy = nn.container.y - by;
                  var ndist = Math.hypot(ndx, ndy);
                  var isShooer = nearV.role === ROLE_TYPES.PEACEKEEPER
                    || (Array.isArray(nearV.traits) && (nearV.traits.indexOf('BRAWLER') !== -1 || nearV.traits.indexOf('HERCULEAN') !== -1));

                  if (ndist < 55 || (isShooer && ndist < 95)) {
                    b.attackCooldown = 3.2;
                    b.aiState = 'RETREAT';
                    b.stateTimer = 2.8;
                    b.sprite.clearTint();
                    b.aggroRing.setVisible(false);
                    var shooSpot = fSpotsAll[Math.floor(Math.random() * fSpotsAll.length)];
                    b.targetX = shooSpot.x + (Math.random() - 0.5) * 80;
                    b.targetY = shooSpot.y + (Math.random() - 0.5) * 60;
                    b.badge.setText('💨');
                    scene.spawnFloat(bx, by - 32, isShooer ? '🛡!' : '🐗!', isShooer ? '#9bf6e8' : '#ffe169');
                  } else if (ndist < 145) {
                    b.aiState = 'CHARGE';
                    var feintStep = Math.min(ndist, walkSpeed * 1.95 * dt);
                    b.container.x += (ndx / ndist) * feintStep;
                    b.container.y += (ndy / ndist) * feintStep;
                    b.sprite.setFlipX(ndx < 0);
                    b.sprite.setAngle(ndx < 0 ? -10 : 10);
                    b.sprite.y = -Math.abs(Math.sin(time * 0.026)) * 8;
                    b.sprite.setTint(0xffcab8);
                    b.aggroRing.setVisible(true);
                    b.badge.setText('💢');
                    if (b.dustTimer <= 0) {
                      b.dustTimer = 0.7;
                      scene.spawnFloat(bx, by + 10, '💨', '#f1faee');
                    }
                  } else {
                    b.aiState = 'STALK';
                    var stalkStep = Math.min(ndist, walkSpeed * 1.35 * dt);
                    b.container.x += (ndx / ndist) * stalkStep;
                    b.container.y += (ndy / ndist) * stalkStep;
                    b.sprite.setFlipX(ndx < 0);
                    b.sprite.setAngle(0);
                    b.sprite.y = -Math.abs(Math.sin(time * 0.018)) * 5;
                    b.sprite.clearTint();
                    b.aggroRing.setVisible(false);
                    b.badge.setText('👀');
                  }
                } else {
                  b.aiState = 'PROWL';
                  b.sprite.clearTint();
                  b.aggroRing.setVisible(false);
                  b.badge.setText('🐗');
                  var pdx = b.targetX - bx;
                  var pdy = b.targetY - by;
                  var pdist = Math.hypot(pdx, pdy);
                  if (pdist > 14) {
                    var pstep = Math.min(pdist, walkSpeed * 0.95 * dt);
                    b.container.x += (pdx / pdist) * pstep;
                    b.container.y += (pdy / pdist) * pstep;
                    b.sprite.setFlipX(pdx < 0);
                    b.sprite.setAngle(0);
                    b.sprite.y = -Math.abs(Math.sin(time * 0.015)) * 5;
                  } else {
                    var driftNearCamp = (state.campfire < 42 || period === 'NIGHT') && Math.random() < 0.45;
                    var pPool = driftNearCamp ? (ZONE_SPOTS[state.mainCampZone] || fSpotsAll) : fSpotsAll;
                    var nextP = pPool[Math.floor(Math.random() * pPool.length)];
                    b.targetX = nextP.x + (Math.random() - 0.5) * 110;
                    b.targetY = nextP.y + (Math.random() - 0.5) * 80;
                  }
                }
              }

              b.container.x = Math.max(120, Math.min(WORLD_W - 120, b.container.x));
              b.container.y = Math.max(120, Math.min(WORLD_H - 120, b.container.y));
            }
            b.container.setDepth(Math.round(b.container.y / 10));
            activeBoars.push(b);
          });
        }

        state.villagers.forEach(function (v, idx) {
          var n = scene.villagerNodes[v.id];
          if (!n || !n.container.visible) return;

          n.selectRing.setVisible(followedVillagerId === v.id);
          if (simRunning) {
            // 내전 중에는 상대 진영을 향해 실제로 돌진하고 근접 교전 연출
            if (state.civilWar.active && v.lifeStage !== LIFE_STAGES.CHILD && !v.isFeral) {
              var oppNode = v.combatTargetId ? scene.villagerNodes[v.combatTargetId] : null;
              if (!oppNode || !oppNode.container.visible) {
                var isReb = v.faction === FACTION_TYPES.RESISTANCE;
                var fallbackOpp = state.villagers.find(function (ov) {
                  return ov.alive && ov.id !== v.id && ov.lifeStage !== LIFE_STAGES.CHILD && !ov.isFeral
                    && (isReb ? ov.faction !== FACTION_TYPES.RESISTANCE : ov.faction === FACTION_TYPES.RESISTANCE)
                    && scene.villagerNodes[ov.id] && scene.villagerNodes[ov.id].container.visible;
                });
                oppNode = fallbackOpp ? scene.villagerNodes[fallbackOpp.id] : null;
              }
              if (oppNode) {
                var cdx = oppNode.container.x - n.container.x;
                var cdy = oppNode.container.y - n.container.y;
                var cdist = Math.hypot(cdx, cdy);
                n.sprite.setFlipX(cdx < 0);
                n.liveAction = 'FIGHT';
                n.actIcon.setText('⚔');
                if (cdist > 46) {
                  var cstep = Math.min(cdist, walkSpeed * 1.65 * dt);
                  n.container.x += (cdx / cdist) * cstep;
                  n.container.y += (cdy / cdist) * cstep;
                  n.sprite.x = 0;
                  n.sprite.setAngle(0);
                  n.sprite.y = -Math.abs(Math.sin(time * 0.018 + idx)) * 8;
                  n.liveState = 'WALK';
                } else {
                  n.liveState = 'ACT';
                  n.fxTimer -= dt * Math.max(0.5, effSpeed);
                  var dirSign = cdx < 0 ? -1 : 1;
                  var swing = Math.sin(time * 0.022 + idx);
                  n.sprite.x = dirSign * swing * 10;
                  n.sprite.y = 0;
                  n.sprite.setAngle(dirSign * swing * 18);
                  if (scene.combatGraphics) {
                    scene.combatGraphics.lineStyle(2.5, 0xff4d5a, 0.58);
                    scene.combatGraphics.lineBetween(n.container.x, n.container.y - 10, oppNode.container.x, oppNode.container.y - 10);
                  }
                  if (n.fxTimer <= 0) {
                    n.fxTimer = 0.85 + Math.random() * 0.55;
                    var cmx = (n.container.x + oppNode.container.x) / 2;
                    var cmy = (n.container.y + oppNode.container.y) / 2 - 22;
                    scene.spawnFloat(cmx, cmy, Math.random() < 0.5 ? '💥' : '⚔', '#ffe169');
                    oppNode.sprite.setTint(0xff5a66);
                    (function (targetSprite) {
                      scene.time.delayedCall(130, function () {
                        if (targetSprite && targetSprite.active) targetSprite.clearTint();
                      });
                    })(oppNode.sprite);
                    if (time - lastLiveClashSfx > 1600) {
                      lastLiveClashSfx = time;
                      Audio.playClash();
                    }
                  }
                }
                n.container.setDepth(Math.round(n.container.y / 10));
                return;
              }
            }
            n.sprite.x = 0;
            // 4-B) 야생 멧돼지/맹수 위협 시 실시간 도주 또는 보안관/전투원 요격
            if (!state.civilWar.active && v.lifeStage !== LIFE_STAGES.CHILD && activeBoars.length > 0) {
              var threatBoar = null;
              var threatDist = 99999;
              for (var tbi = 0; tbi < activeBoars.length; tbi++) {
                var candB = activeBoars[tbi];
                if (candB.aiState !== 'CHARGE' && candB.aiState !== 'STALK') continue;
                var tdB = Math.hypot(candB.container.x - n.container.x, candB.container.y - n.container.y);
                if (tdB < threatDist) { threatDist = tdB; threatBoar = candB; }
              }
              if (threatBoar) {
                var incDef = state.activeIncident && Array.isArray(state.activeIncident.defenderIds) && state.activeIncident.defenderIds.indexOf(v.id) !== -1;
                var isDefender = v.role === ROLE_TYPES.PEACEKEEPER
                  || incDef
                  || (threatBoar.role === 'RAID' && Array.isArray(v.traits) && (v.traits.indexOf('BRAWLER') !== -1 || v.traits.indexOf('HERCULEAN') !== -1));
                var bdx = threatBoar.container.x - n.container.x;
                var bdy = threatBoar.container.y - n.container.y;
                if (isDefender && ((threatBoar.role === 'RAID' && threatDist < 520) || (threatBoar.role === 'AMBIENT' && threatDist < 150))) {
                  n.sprite.setFlipX(bdx < 0);
                  n.actIcon.setText(v.role === ROLE_TYPES.PEACEKEEPER ? '🛡' : '⚔');
                  if (threatDist > 58) {
                    var iStep = Math.min(threatDist, walkSpeed * 1.45 * dt);
                    n.container.x += (bdx / Math.max(1, threatDist)) * iStep;
                    n.container.y += (bdy / Math.max(1, threatDist)) * iStep;
                    n.sprite.setAngle(0);
                    n.sprite.y = -Math.abs(Math.sin(time * 0.018 + idx)) * 7;
                    n.liveState = 'WALK';
                  } else {
                    var iSign = bdx < 0 ? -1 : 1;
                    var iSwing = Math.sin(time * 0.024 + idx);
                    n.sprite.x = iSign * iSwing * 10;
                    n.sprite.y = 0;
                    n.sprite.setAngle(iSign * iSwing * 18);
                    if (scene.combatGraphics) {
                      scene.combatGraphics.lineStyle(2.2, 0x70d6ff, 0.72);
                      scene.combatGraphics.lineBetween(n.container.x, n.container.y - 10, threatBoar.container.x, threatBoar.container.y - 4);
                    }
                    n.liveState = 'ACT';
                  }
                  n.liveAction = 'FIGHT';
                  n.container.setDepth(Math.round(n.container.y / 10));
                  return;
                } else if (!isDefender && ((threatBoar.role === 'RAID' && threatDist < 280) || (threatBoar.role === 'AMBIENT' && threatBoar.aiState === 'CHARGE' && threatDist < 150))) {
                  var awayX = -bdx / Math.max(1, threatDist);
                  var awayY = -bdy / Math.max(1, threatDist);
                  var fleeCamp = Spec.zones[state.mainCampZone] || Spec.zones.COAST;
                  var toCampX = (fleeCamp.anchorX - n.container.x) / Math.max(1, Math.hypot(fleeCamp.anchorX - n.container.x, fleeCamp.anchorY - n.container.y));
                  var toCampY = (fleeCamp.anchorY - n.container.y) / Math.max(1, Math.hypot(fleeCamp.anchorX - n.container.x, fleeCamp.anchorY - n.container.y));
                  var fvx = awayX * 0.78 + toCampX * 0.22;
                  var fvy = awayY * 0.78 + toCampY * 0.22;
                  var fLen = Math.max(1, Math.hypot(fvx, fvy));
                  var fStep = walkSpeed * 1.32 * dt;
                  n.container.x = Math.max(120, Math.min(WORLD_W - 120, n.container.x + (fvx / fLen) * fStep));
                  n.container.y = Math.max(120, Math.min(WORLD_H - 120, n.container.y + (fvy / fLen) * fStep));
                  n.sprite.setFlipX(fvx < 0);
                  n.sprite.setAngle(fvx < 0 ? -8 : 8);
                  n.sprite.y = -Math.abs(Math.sin(time * 0.02 + idx)) * 7;
                  n.actIcon.setText('😱');
                  n.liveState = 'WALK';
                  n.fxTimer -= dt * Math.max(0.5, effSpeed);
                  if (n.fxTimer <= 0) {
                    n.fxTimer = 2.0 + Math.random() * 1.2;
                    scene.spawnFloat(n.container.x, n.container.y - 36, '😱', '#ffd166');
                  }
                  n.container.setDepth(Math.round(n.container.y / 10));
                  return;
                }
              }
            }
            // 2세 아동은 실시간으로 살아 있는 엄마/아빠 곁을 추종
            if (v.lifeStage === LIFE_STAGES.CHILD) {
              var parentNode = scene.findParentNode(v);
              if (parentNode) {
                var cSide = (idx % 2 === 0) ? -24 : 24;
                if (period === 'NIGHT') {
                  n.targetX = parentNode.targetX + cSide;
                  n.targetY = parentNode.targetY + 8;
                  n.liveAction = 'SLEEP';
                } else {
                  n.targetX = parentNode.container.x + cSide;
                  n.targetY = parentNode.container.y + 18;
                  n.liveAction = 'FOLLOW_PARENT';
                }
              }
            }

            var dx = n.targetX - n.container.x;
            var dy = n.targetY - n.container.y;
            var dist = Math.hypot(dx, dy);

            if (dist > 10) {
              // 실제 걸어가는 중
              var step = Math.min(dist, walkSpeed * dt);
              n.container.x += (dx / dist) * step;
              n.container.y += (dy / dist) * step;
              n.sprite.setFlipX(dx < 0);
              n.sprite.setAngle(0);
              n.sprite.y = -Math.abs(Math.sin(time * 0.012 + idx)) * 6;
              n.liveState = 'WALK';
              n.actIcon.setText('');
            } else {
              // 목표 지점 도착 -> 행동 애니메이션 수행
              n.liveState = 'ACT';
              n.waitTimer -= dt * Math.max(0.5, effSpeed);
              n.fxTimer -= dt * Math.max(0.5, effSpeed);

              if (period === 'NIGHT') {
                n.sprite.setAngle(-82);
                n.sprite.y = 12 + Math.sin(time * 0.002 + idx) * 1.4;
                n.actIcon.setText('💤');
                if (n.fxTimer <= 0) {
                  n.fxTimer = 2.6 + Math.random() * 1.5;
                  scene.spawnFloat(n.container.x + 12, n.container.y - 14, 'Zzz', '#b8dcff');
                }
              } else {
                n.sprite.setAngle(0);
                var icon = ACTION_EMOJI[n.liveAction] || '';
                n.actIcon.setText(icon);
                if (n.liveAction === 'MAKE_FIRE') {
                  n.sprite.setAngle(Math.sin(time * 0.025 + idx) * 14);
                  n.sprite.y = 2;
                  if (n.fxTimer <= 0) {
                    n.fxTimer = 1.6 + Math.random() * 0.9;
                    scene.spawnFloat(n.container.x, n.container.y - 34, Math.random() < 0.6 ? '💨' : '🪨', '#d8e6e8');
                  }
                } else if (n.liveAction === 'BUILD_SHELTER') {
                  n.sprite.setAngle(Math.sin(time * 0.016 + idx) * 12);
                  n.sprite.y = 0;
                  if (n.fxTimer <= 0) {
                    n.fxTimer = 2.0 + Math.random() * 1.1;
                    scene.spawnFloat(n.container.x, n.container.y - 36, Math.random() < 0.5 ? '🪵' : '🔨', '#ffe3bd');
                  }
                } else if (n.liveAction === 'CHOP_WOOD' || n.liveAction === 'MINE_STONE' || n.liveAction === 'BUILD_TECH') {
                  n.sprite.setAngle(Math.sin(time * 0.015 + idx) * 11);
                  n.sprite.y = 0;
                  if (n.fxTimer <= 0) {
                    n.fxTimer = 2.2 + Math.random() * 1.2;
                    var popTxt = n.liveAction === 'CHOP_WOOD' ? '+🪵' : (n.liveAction === 'MINE_STONE' ? '+🪨' : '+🔨');
                    scene.spawnFloat(n.container.x, n.container.y - 36, popTxt, '#ffe3bd');
                  }
                } else if (n.liveAction === 'FORAGE_FOOD' || n.liveAction === 'FETCH_WATER' || n.liveAction === 'CRAFT_ITEM') {
                  n.sprite.y = Math.sin(time * 0.01 + idx) * 3;
                  if (n.fxTimer <= 0) {
                    n.fxTimer = 2.5 + Math.random() * 1.5;
                    var fTxt = n.liveAction === 'FORAGE_FOOD' ? '+🍖' : (n.liveAction === 'FETCH_WATER' ? '+💧' : '✨');
                    scene.spawnFloat(n.container.x, n.container.y - 34, fTxt, '#a8f0df');
                  }
                } else if (n.liveAction === 'REST') {
                  n.sprite.setAngle(-35);
                  n.sprite.y = 8 + Math.sin(time * 0.003 + idx) * 1.2;
                  if (n.fxTimer <= 0) {
                    n.fxTimer = 2.8 + Math.random() * 1.4;
                    scene.spawnFloat(n.container.x + 10, n.container.y - 20, v.health <= 45 ? '+❤️' : 'Zzz', '#9bf6e8');
                  }
                } else {
                  n.sprite.y = Math.sin(time * 0.004 + idx) * 2;
                }
              }

              if (n.waitTimer <= 0) {
                n.waitTimer = period === 'NIGHT' ? 6.0 : (3.2 + Math.random() * 2.8);
                scene.pickNextSpot(v, n, period, idx);
              }
            }
          }
          n.container.setDepth(Math.round(n.container.y / 10));
        });

        // 5) 로맨스 / 부부 은은한 점선 + 중앙 하트/반지 이모지 (OPEN=다중 허용 / MONOGAMY=1:1)
        scene.romanceGfx.clear();
        var crushTh = Spec.relationship.crushThreshold || 45;
        var isOpenLaw = (state.marriageLaw || 'OPEN') === 'OPEN';
        var drawnPairs = {};
        var midIdx = 0;

        function shouldDrawPair(a, b) {
          var aSp = getSpouseList(a);
          var bSp = getSpouseList(b);
          var isSpouse = aSp.indexOf(b.id) !== -1;
          if (isSpouse) return { kind: 'SPOUSE' };
          if (a.sex === b.sex) return null;
          var rel = (a.relationships && a.relationships[b.id]) || 0;
          if (rel < crushTh) return null;
          if (isOpenLaw) return { kind: 'CRUSH' };
          if (aSp.length > 0 || bSp.length > 0) return null;
          return { kind: 'CRUSH' };
        }

        state.villagers.forEach(function (a) {
          if (!a.alive) return;
          var na = scene.villagerNodes[a.id];
          if (!na || !na.container.visible) return;
          state.villagers.forEach(function (b) {
            if (!b.alive || a.id >= b.id) return;
            var nb = scene.villagerNodes[b.id];
            if (!nb || !nb.container.visible) return;
            var pk = a.id + '_' + b.id;
            if (drawnPairs[pk]) return;
            var info = shouldDrawPair(a, b);
            if (!info) return;
            var dist = Math.hypot(na.container.x - nb.container.x, na.container.y - nb.container.y);
            if (dist >= 260) return;
            drawnPairs[pk] = true;
            var isSpouse = info.kind === 'SPOUSE';
            var dotColor = isSpouse ? 0xffd166 : 0xffb3c6;
            scene.romanceGfx.fillStyle(dotColor, isSpouse ? 0.65 : 0.45);
            for (var d = 1; d <= 5; d++) {
              var frac = d / 6;
              var px = na.container.x + (nb.container.x - na.container.x) * frac;
              var py = (na.container.y - 6) + ((nb.container.y - 6) - (na.container.y - 6)) * frac;
              scene.romanceGfx.fillCircle(px, py, isSpouse ? 3 : 2.2);
            }
            var mx = (na.container.x + nb.container.x) / 2;
            var my = (na.container.y + nb.container.y) / 2 - 22 + Math.sin(time * 0.005 + midIdx) * 3;
            var iconEl = scene.romanceMidIcons[midIdx];
            if (!iconEl) {
              iconEl = scene.add.text(mx, my, '💕', { fontSize: '15px' }).setOrigin(0.5).setDepth(15);
              scene.romanceMidIcons.push(iconEl);
            }
            iconEl.setText(isSpouse ? '💍' : '💕').setPosition(mx, my).setVisible(true);
            midIdx += 1;
          });
        });
        for (var mi = midIdx; mi < scene.romanceMidIcons.length; mi++) {
          scene.romanceMidIcons[mi].setVisible(false);
        }

        // 6) 부유 팝업 업데이트
        for (var fi = scene.floats.length - 1; fi >= 0; fi--) {
          var f = scene.floats[fi];
          f.life -= dt;
          f.text.y += f.vy * dt;
          f.text.setAlpha(Math.max(0, f.life));
          if (f.life <= 0) {
            f.text.destroy();
            scene.floats.splice(fi, 1);
          }
        }

        // 7) 팔로우 중인 생존자 카메라 추적
        if (followedVillagerId && !scene.isDragging && scene.villagerNodes[followedVillagerId]) {
          var fn = scene.villagerNodes[followedVillagerId].container;
          if (fn.visible) {
            var cam = scene.cameras.main;
            var targetSX = fn.x - cam.width / (2 * cam.zoom);
            var targetSY = fn.y - cam.height / (2 * cam.zoom);
            cam.scrollX += (targetSX - cam.scrollX) * 0.08;
            cam.scrollY += (targetSY - cam.scrollY) * 0.08;
          }
        }

        if (scene.propFire && (!state.earlyMilestones || state.earlyMilestones.fireLit || state.campfire > 0)) {
          scene.propFire.rotation = Math.sin(time * 0.012) * 0.03;
        } else if (scene.propFire) {
          scene.propFire.rotation = 0;
        }

        // 8) 로스터 행동 상태 주기적 갱신
        if (time - lastRosterRefresh > 750) {
          lastRosterRefresh = time;
          updateRoster();
        }
      }
    };
  }

  function boot() {
    bindDOM();
    updateHUD();
    syncModals(null);

    phaserGame = new Phaser.Game({
      type: Phaser.AUTO,
      parent: 'phaser-container',
      width: Math.max(1, window.innerWidth || VIEW_W),
      height: Math.max(1, window.innerHeight || VIEW_H),
      backgroundColor: '#1b6d80',
      pixelArt: true,
      scale: {
        mode: Phaser.Scale.RESIZE,
        autoCenter: Phaser.Scale.NO_CENTER
      },
      scene: [createBootScene(), createIslandScene()]
    });

    window.addEventListener('orientationchange', function () {
      setTimeout(requestViewportResize, 120);
      setTimeout(requestViewportResize, 320);
    });
    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', requestViewportResize);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
