(function (root, factory) {
  'use strict';
  var exported = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = exported;
  }
  if (root && typeof root === 'object') {
    root.IslandXTypes = exported;
  }
})(typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : this), function () {
  'use strict';

  /**
  * @typedef {'SELECT_REGIME'|'TICK'|'ASSIGN_ROLE'|'RENAME_VILLAGER'|'RESOLVE_VOTE'|'GOD_ACTION'|'RESOLVE_BIRTH'|'RESOLVE_DEFECTOR_RETURN'|'CONTINUE_ENDLESS'|'REFORM_REGIME'|'PROPOSE_REGIME_REFORM'|'RESOLVE_TIGER_HUNT'|'REBEL_DIPLOMACY'|'LAUNCH_RAFT'|'SET_SPEED'|'SET_PRIORITY_BRANCH'|'SET_WORK_DIRECTIVE'|'GIVE_ITEM_FROM_VAULT'|'STORE_ITEM_TO_VAULT'|'USE_VILLAGER_ITEM'|'RESTART'} ActionType
   * @typedef {'AUTO'|'SURVIVE'|'WORK'|'REST'|'FORAGE'|'WATER'} WorkDirective
   * @typedef {'REGIME_SELECT'|'PLAYING'|'PAUSED_VOTE'|'PAUSED_BIRTH'|'PAUSED_FUNERAL'|'PAUSED_DEFECTOR'|'PAUSED_RAFT_LAUNCH'|'CIVIL_WAR'|'ENDED'} GamePhase
   * @typedef {'DEMOCRACY'|'AUTOCRACY'|'REPUBLIC'} RegimeType
   * @typedef {'LOYALIST'|'NEUTRAL'|'ESCAPIST'|'SETTLER'|'RESISTANCE'} FactionType
   * @typedef {'UNASSIGNED'|'FORAGER'|'WATER_BEARER'|'WOODCUTTER'|'MINER'|'BUILDER'|'CRAFTER'|'PEACEKEEPER'} RoleType
   * @typedef {'SURVIVALIST'|'ESCAPIST'|'SETTLER'|'CONFORMIST'|'REBELLIOUS'} DispositionType
   * @typedef {'RAFT'|'PALACE'} TechBranchType
   * @typedef {'COAST'|'PLAZA'|'FOREST'|'HIGHLAND'|'HIDEOUT'} ZoneType
   * @typedef {'ENDING_RAFT_ESCAPE'|'ENDING_PALACE_SETTLEMENT'|'ENDING_CIVIL_WAR_COLLAPSE'|'ENDING_SURVIVAL_LEGEND'|'ENDING_REBEL_REVOLUTION'} EndingType
   * @typedef {'NONE'|'SABOTAGE'|'AGITATION'|'RESISTANCE'|'ARMED'} RebellionStage
   * @typedef {'CHILD'|'ADULT'|'ELDER'} LifeStage
   * @typedef {'BLESS_HARVEST'|'CALM_SPIRITS'|'MIRACLE_PROGRESS'} GodPowerType
   * @typedef {'SURVIVAL'|'TECH_BRANCH'|'ORDER'|'FACTION'|'POLITICS'|'CRAFTING'|'FUNERAL'} AgendaCategory
   * @typedef {'SURVIVAL_DAWN'|'SETTLEMENT_FORK'|'FACTION_ERA'|'CLIMAX_ORDER'|'FUNERAL_EVENT'} CivilizationStage
   * @typedef {'ENEMY'|'RIVAL'|'ACQUAINTANCE'|'FRIEND'|'LOVER'} RelationshipTier
   * @typedef {'RAW'|'TOOL'|'WEAPON'|'CONSUMABLE'|'COMFORT'|'CHARM'|'MATERIAL'} ItemCategory
   * @typedef {'NEUTRAL'|'HAPPY'|'ANGRY'|'DEVOUT'|'CRAFT'|'ROMANCE'|'GRIEF'|'FERAL'} SpeechMood
   * @typedef {'NONE'|'MILD'|'MODERATE'|'SEVERE'|'CRITICAL'} TraitSeverity
   * @typedef {'CLEAR'|'RAIN'|'TYPHOON'|'DROUGHT'|'BLOOD_MOON'} WeatherType
   * @typedef {'OPEN'|'MONOGAMY'} MarriageLaw
   * @typedef {'WILDLIFE'|'WEATHER'|'DISASTER'|'ILLNESS'|'OMEN'|'FORTUNE'} IncidentCategory
   * @typedef {'LOW'|'MEDIUM'|'HIGH'|'CRITICAL'} IncidentSeverity
   */

  /**
   * @typedef {Object} Resources
   * @property {number} food
   * @property {number} water
   * @property {number} wood
   * @property {number} stone
   * @property {number} fiber
   * @property {number} herb
   * @property {number} hide
   * @property {number} weapons
   */

  /**
   * 4대 핵심 능력치 (1~20 정수)
   * @typedef {Object} VillagerStats
   * @property {number} strength   - 힘: 벌목, 채석, 전투, 식량 소비 배수 (0.7 + strength * 0.05)
   * @property {number} dexterity  - 솜씨: 채집, 건설, 크래프팅 속도 및 조합법 발견 확률
   * @property {number} charisma   - 매력: 대인 관계 상승 배수, 치안 중재, 정치 영향력
   * @property {number} willpower  - 정신력: 스트레스 취약도 보정, 체력 사망 하한선(-willpower)
   */

  /**
   * @typedef {Object} InventoryItem
   * @property {string} itemId
   * @property {number} qty
   */

  /**
   * @typedef {Object} VillagerEquipment
   * @property {string|null} tool
   * @property {string|null} weapon
   * @property {string|null} charm
   */

  /**
   * @typedef {Object} SpeechBubble
   * @property {string} text
   * @property {SpeechMood} mood
   * @property {string|null} targetId
   * @property {number} day
   */

  /**
   * @typedef {Object} Villager
   * @property {string} id
   * @property {string} name
   * @property {'M'|'F'} sex
   * @property {number} age
   * @property {LifeStage} lifeStage
   * @property {number} generation
   * @property {boolean} alive
   * @property {DispositionType} disposition
   * @property {FactionType} faction
   * @property {RoleType} role
   * @property {WorkDirective} [workDirective]
   * @property {ZoneType} zone
   * @property {VillagerStats} stats
   * @property {number} health             - -willpower ~ 100 (alive 시 health < -willpower 이면 사망)
   * @property {string|null} [lastDamageCause]
   * @property {string|null} [deathCause]
   * @property {number|null} [deathDay]
   * @property {boolean} [criticalWarned]
   * @property {number} hunger             - 0~100 (0=배부름, 100=극심한 굶주림)
   * @property {number} thirst             - 0~100 (0=충분, 100=극심한 탈수)
   * @property {number} fatigue            - 0~100 (0=상쾌, 100=탈진)
   * @property {number} faith              - 0~100 (신과의 관계 / 신앙심)
   * @property {number} stress             - 0~100 (높을수록 위험)
   * @property {number} humanity           - -100~100 (0 미만 시 짐승화)
   * @property {boolean} isFeral           - 인간성 < 0 짐승화 상태
   * @property {boolean} [isSick]          - 전염병 감염 여부
   * @property {number} [sickDays]         - 감염 지속 일수
   * @property {boolean} [isQuarantined]   - 격리 여부
   * @property {boolean} [isIsolated]      - 체제(독재/의회) 성향 불일치 고립 상태
   * @property {number} starvingDays       - 극심한 배고픔 지속 일수
   * @property {RebellionStage} rebellionStage
   * @property {number} highStressDays
   * @property {string|null} [lastGrievance]
   * @property {string|null} [rebellionReason]
   * @property {number} daysUnassigned
   * @property {string|null} spouseId      - 대표 배우자 ID (하위 호환)
   * @property {string[]} [spouseIds]      - 전체 배우자 ID 목록 (자유연애 시 다중 혼인 가능)
   * @property {Object.<string, number>} relationships - 타 생존자 ID별 관계 점수 (-100~100)
   * @property {number} affinity           - 0~100 (배우자 출산 친밀도)
   * @property {number} birthCooldown
   * @property {string[]} traits           - 일반/유전 형질 ID 목록
   * @property {string[]} sideEffects      - 2세 과욕 부작용 ID 목록
   * @property {InventoryItem[]} inventory - 개인 인벤토리 (최대 6슬롯)
   * @property {VillagerEquipment} equipment
   * @property {SpeechBubble|null} speechBubble
   * @property {boolean} exiled
   * @property {string} activity
   * @property {string} [storageTargetId] 제작 중인 저장소 ID
   * @property {string|null} [combatTargetId]
   * @property {number} x
   * @property {number} y
   * @property {string[]} [parentIds]
   * @property {string[]} [childIds]
   * @property {number} [generation]
   * @property {Object} [inheritedTraits]
   * @property {number} [ideology] - -100 탈출/진보 ~ +100 정착/보수
   * @property {number} [innateImmunity] - 선천 면역 보정 0~1
   * @property {Object.<string, number>} [antibodies] - 질병별 항체 만료 일자
   * @property {string|null} [infectionType]
   * @property {'COLONY'|'REBEL_TRIBE'} [tribe]
   * @property {Array<{day:number, agendaId:string, title:string, optionId:string, optionLabel:string}>} [voteHistory]
   * @property {Array<{day:number, kind:'SPEECH'|'THOUGHT', text:string, mood:string}>} [thoughtLog]
   * @property {string|null} parentAId
   * @property {string|null} parentBId
   */

  /**
   * @typedef {Object} VoterEntry
   * @property {string} id
   * @property {string} name
   * @property {number} weight
   * @property {FactionType} faction
   * @property {boolean} isLeader
   * @property {boolean} isRep
   */

  /**
   * @typedef {Object} VoteTallyOption
   * @property {string} optionId
   * @property {number} weight
   * @property {string[]} voterIds
   * @property {VoterEntry[]} [voters]
   */

  /**
   * @typedef {Object} ActiveVote
   * @property {string} agendaId
   * @property {string} title
   * @property {AgendaCategory} category
   * @property {CivilizationStage} stageGroup
   * @property {number} controversy
   * @property {number} dayOpened
   * @property {string|null} [proposerId]
   * @property {string|null} [proposerName]
   * @property {string|null} [proposerReason]
   * @property {VoteTallyOption[]} tallies
   * @property {string} winningOptionId
   * @property {Object.<string, number>} overridePreview
   */

  /**
   * @typedef {Object} PendingBirth
   * @property {string} parentAId
   * @property {string} parentBId
   * @property {'M'|'F'} sex
   * @property {string} suggestedName
   * @property {string[]} candidateTraitIds
   * @property {Object.<string, 'PARENT_A'|'PARENT_B'|'BOTH'|'MUTATION'>} [candidateTraitSources]
   * @property {number} dayCreated
   */

  /**
   * @typedef {Object} PendingFuneral
   * @property {string} deceasedId
   * @property {string} deceasedName
   * @property {string} cause
   * @property {number} dayDied
   * @property {number} starvingCount
   * @property {boolean} cannibalismUnlocked
   */

  /**
   * @typedef {Object} TechBranchState
   * @property {number} stage
   * @property {number} workProgress
   * @property {boolean} completed
   */

  /**
   * @typedef {Object} CivilWarState
   * @property {boolean} active
   * @property {number} dayStarted
   * @property {number} skirmishCount
   * @property {number} loyalistCasualties
   * @property {number} rebelCasualties
   */

  /**
   * @typedef {Object} EventLogEntry
   * @property {number} day
   * @property {string} type
   * @property {string} message
   * @property {string|null} zone
   */

  /**
   * @typedef {Object} ActiveIncident
   * @property {string} id
   * @property {string} title
   * @property {IncidentCategory} category
   * @property {IncidentSeverity} severity
   * @property {ZoneType} zone
   * @property {number} dayStarted
   * @property {number} daysLeft
   * @property {string} summary
   * @property {'PENDING'|'PURSUIT'|'KILLED'|'DRIVEN_OFF'|'ESCAPED'|'SHELTERED'} [wildlifeOutcome]
   * @property {string[]} [targetIds] 주민 피해 또는 추격 대상
   * @property {string[]} [defenderIds] 조우에 대응한 주민
   */

  /**
   * @typedef {Object} StorageConstruction
   * @property {string} id
   * @property {boolean} built
   * @property {boolean} destroyed
   * @property {number} hp
   * @property {number} maxHp
   * @property {number} [buildProgress] 자재가 한 번 투입된 뒤에만 누적되는 제작 작업량
   * @property {string} [builtById] 저장소를 완성한 제작가 ID
   */

  /**
   * @typedef {Object} State
   * @property {number} day
   * @property {GamePhase} phase
   * @property {RegimeType} regime
   * @property {CivilizationStage} civStage
   * @property {ZoneType} mainCampZone
   * @property {ZoneType[]} unlockedZones
   * @property {boolean} endlessMode
   * @property {number} [collectiveMadness]
   * @property {number} [prestige]
   * @property {number} [lastRegimeReformDay]
   * @property {Object.<string, DiseaseOutbreak>} [activeOutbreaks]
   * @property {DiseaseOutbreak[]} [diseaseChronicle]
   * @property {number} [nextOutbreakSeq]
   * @property {EndingType[]} achievedEndings
   * @property {WeatherType} activeWeather
   * @property {number} weatherDaysLeft
   * @property {number} lastIncidentDay
   * @property {Object.<string, number>} incidentCooldowns
   * @property {ActiveIncident|null} activeIncident
   * @property {StorageConstruction[]} [storages] 완공 전에는 저장 한도를 제공하지 않는 시설 상태
   * @property {number} speed
   * @property {Resources} resources
   * @property {number} campfire
   * @property {number} divinePower
   * @property {number} [craftPower]
   * @property {number} nextVoteDay
   * @property {number} nextElectionDay
   * @property {string|null} leaderId
   * @property {string[]} representativeIds
   * @property {TechBranchType} priorityBranch
   * @property {Object.<TechBranchType, TechBranchState>} tech
   * @property {string[]} discoveredRecipes
   * @property {Villager[]} villagers
   * @property {ActiveVote|null} activeVote
   * @property {PendingBirth|null} pendingBirth
   * @property {PendingFuneral|null} pendingFuneral
   * @property {number[]} overrideHistoryDays
   * @property {number} totalOverrides
   * @property {number} lowFaithDays
   * @property {number} resistanceWeaponProgress
   * @property {CivilWarState} civilWar
   * @property {'NONE'|'QUARANTINE'|'CARE'|'PURGE'} [epidemicPolicy]
   * @property {{day:number, attackerId:string, defenderId:string, damage:number, zone:ZoneType, kind:'CIVIL_WAR'|'BRAWL'|'FERAL'}|null} [lastCombat]
   * @property {Object.<string, number>} godPowerCooldowns
   * @property {Object.<string, number>} activeModifiers
   * @property {EndingType|null} ending
   * @property {string|null} endingReason
   * @property {EventLogEntry[]} logs
   * @property {number} [logSeq]
   * @property {number} nextVillagerSeq
   * @property {number} totalBirths
   * @property {number} totalDeaths
   * @property {Object.<string, number>} agendaCooldowns
   * @property {MarriageLaw} [marriageLaw]
   * @property {string[]} [proposedAgendas]
   * @property {Object.<string, string>} [passedAgendaOptions]
   * @property {Object.<string, boolean>} [romanceNotifiedPairs]
   * @property {boolean} [pendingNewEraRegime]
   * @property {boolean} [pendingTigerHunt]
   * @property {number} [lastTigerEncounterDay] 호랑이를 발견한 날, 미발견은 0
   * @property {number} [forestClosedThroughDay] 숲 작업을 중단하는 마지막 날, 중단하지 않을 때는 0
   * @property {Object} [rebelTribe]
   * @property {{foodWaste:number, pestLevel:number, waterPurity:number}} [hygiene]
   * @property {number} [foodFreshness]
   * @property {string[]} [preservationTechs]
   * @property {number} [spoilageDeaths]
   * @property {{forest:number, forage:number, herbivores:number, predators:number, marineFishingActive:boolean, irrigationActive:boolean}} [ecosystem]
   * @property {string[]} [taboos]
   */

  /** @typedef {{outbreakId:string,diseaseId:string,diseaseName:string,startDay:number,endDay:number|null,durationDays:number,totalInfected:number,recoveredIds:string[],deceasedIds:string[],isImportantCasualty:boolean,zeroSince:number|null,finalized:boolean}} DiseaseOutbreak */

  /**
   * @typedef {Object} Action
   * @property {ActionType} type
   * @property {Object} [payload]
   */

  var ACTION_TYPES = Object.freeze({
    SELECT_REGIME: 'SELECT_REGIME',
    TICK: 'TICK',
    ASSIGN_ROLE: 'ASSIGN_ROLE',
    RENAME_VILLAGER: 'RENAME_VILLAGER',
    RESOLVE_VOTE: 'RESOLVE_VOTE',
    GOD_ACTION: 'GOD_ACTION',
    RESOLVE_BIRTH: 'RESOLVE_BIRTH',
    RESOLVE_DEFECTOR_RETURN: 'RESOLVE_DEFECTOR_RETURN',
    CONTINUE_ENDLESS: 'CONTINUE_ENDLESS',
    REFORM_REGIME: 'REFORM_REGIME',
    PROPOSE_REGIME_REFORM: 'PROPOSE_REGIME_REFORM',
    RESOLVE_TIGER_HUNT: 'RESOLVE_TIGER_HUNT',
    REBEL_DIPLOMACY: 'REBEL_DIPLOMACY',
    LAUNCH_RAFT: 'LAUNCH_RAFT',
    SET_SPEED: 'SET_SPEED',
    SET_PRIORITY_BRANCH: 'SET_PRIORITY_BRANCH',
    SET_WORK_DIRECTIVE: 'SET_WORK_DIRECTIVE',
    GIVE_ITEM_FROM_VAULT: 'GIVE_ITEM_FROM_VAULT',
    STORE_ITEM_TO_VAULT: 'STORE_ITEM_TO_VAULT',
    USE_VILLAGER_ITEM: 'USE_VILLAGER_ITEM',
    RESTART: 'RESTART'
  });

  var WORK_DIRECTIVES = Object.freeze({
    AUTO: 'AUTO',
    SURVIVE: 'SURVIVE',
    WORK: 'WORK',
    REST: 'REST',
    FORAGE: 'FORAGE',
    WATER: 'WATER'
  });

  var GAME_PHASES = Object.freeze({
    REGIME_SELECT: 'REGIME_SELECT',
    PLAYING: 'PLAYING',
    PAUSED_VOTE: 'PAUSED_VOTE',
    PAUSED_BIRTH: 'PAUSED_BIRTH',
    PAUSED_FUNERAL: 'PAUSED_FUNERAL',
    PAUSED_DEFECTOR: 'PAUSED_DEFECTOR',
    PAUSED_RAFT_LAUNCH: 'PAUSED_RAFT_LAUNCH',
    CIVIL_WAR: 'CIVIL_WAR',
    ENDED: 'ENDED'
  });

  var REGIME_TYPES = Object.freeze({
    DEMOCRACY: 'DEMOCRACY',
    AUTOCRACY: 'AUTOCRACY',
    REPUBLIC: 'REPUBLIC'
  });

  var FACTION_TYPES = Object.freeze({
    LOYALIST: 'LOYALIST',
    NEUTRAL: 'NEUTRAL',
    ESCAPIST: 'ESCAPIST',
    SETTLER: 'SETTLER',
    RESISTANCE: 'RESISTANCE'
  });

  var ROLE_TYPES = Object.freeze({
    UNASSIGNED: 'UNASSIGNED',
    FORAGER: 'FORAGER',
    WATER_BEARER: 'WATER_BEARER',
    WOODCUTTER: 'WOODCUTTER',
    MINER: 'MINER',
    BUILDER: 'BUILDER',
    CRAFTER: 'CRAFTER',
    PEACEKEEPER: 'PEACEKEEPER'
  });

  var DISPOSITION_TYPES = Object.freeze({
    SURVIVALIST: 'SURVIVALIST',
    ESCAPIST: 'ESCAPIST',
    SETTLER: 'SETTLER',
    CONFORMIST: 'CONFORMIST',
    REBELLIOUS: 'REBELLIOUS'
  });

  var TECH_BRANCHES = Object.freeze({
    RAFT: 'RAFT',
    PALACE: 'PALACE'
  });

  var ZONES = Object.freeze({
    COAST: 'COAST',
    PLAZA: 'PLAZA',
    FOREST: 'FOREST',
    HIGHLAND: 'HIGHLAND',
    HIDEOUT: 'HIDEOUT'
  });

  var ENDING_TYPES = Object.freeze({
    ENDING_RAFT_ESCAPE: 'ENDING_RAFT_ESCAPE',
    ENDING_PALACE_SETTLEMENT: 'ENDING_PALACE_SETTLEMENT',
    ENDING_CIVIL_WAR_COLLAPSE: 'ENDING_CIVIL_WAR_COLLAPSE',
    ENDING_SURVIVAL_LEGEND: 'ENDING_SURVIVAL_LEGEND',
    ENDING_REBEL_REVOLUTION: 'ENDING_REBEL_REVOLUTION'
  });

  var REBELLION_STAGES = Object.freeze({
    NONE: 'NONE',
    SABOTAGE: 'SABOTAGE',
    AGITATION: 'AGITATION',
    RESISTANCE: 'RESISTANCE',
    ARMED: 'ARMED'
  });

  var LIFE_STAGES = Object.freeze({
    CHILD: 'CHILD',
    ADULT: 'ADULT',
    ELDER: 'ELDER'
  });

  var GOD_POWER_TYPES = Object.freeze({
    BLESS_HARVEST: 'BLESS_HARVEST',
    CALM_SPIRITS: 'CALM_SPIRITS',
    MIRACLE_PROGRESS: 'MIRACLE_PROGRESS'
  });

  var AGENDA_CATEGORIES = Object.freeze({
    SURVIVAL: 'SURVIVAL',
    TECH_BRANCH: 'TECH_BRANCH',
    ORDER: 'ORDER',
    FACTION: 'FACTION',
    POLITICS: 'POLITICS',
    CRAFTING: 'CRAFTING',
    FUNERAL: 'FUNERAL'
  });

  var CIVILIZATION_STAGES = Object.freeze({
    SURVIVAL_DAWN: 'SURVIVAL_DAWN',
    SETTLEMENT_FORK: 'SETTLEMENT_FORK',
    FACTION_ERA: 'FACTION_ERA',
    CLIMAX_ORDER: 'CLIMAX_ORDER',
    FUNERAL_EVENT: 'FUNERAL_EVENT'
  });

  var RELATIONSHIP_TIERS = Object.freeze({
    ENEMY: 'ENEMY',
    RIVAL: 'RIVAL',
    ACQUAINTANCE: 'ACQUAINTANCE',
    FRIEND: 'FRIEND',
    LOVER: 'LOVER'
  });

  var ITEM_CATEGORIES = Object.freeze({
    RAW: 'RAW',
    TOOL: 'TOOL',
    WEAPON: 'WEAPON',
    CONSUMABLE: 'CONSUMABLE',
    COMFORT: 'COMFORT',
    CHARM: 'CHARM',
    MATERIAL: 'MATERIAL'
  });

  var SPEECH_MOODS = Object.freeze({
    NEUTRAL: 'NEUTRAL',
    HAPPY: 'HAPPY',
    ANGRY: 'ANGRY',
    DEVOUT: 'DEVOUT',
    CRAFT: 'CRAFT',
    ROMANCE: 'ROMANCE',
    GRIEF: 'GRIEF',
    FERAL: 'FERAL'
  });

  var TRAIT_SEVERITIES = Object.freeze({
    NONE: 'NONE',
    MILD: 'MILD',
    MODERATE: 'MODERATE',
    SEVERE: 'SEVERE',
    CRITICAL: 'CRITICAL'
  });

  var MARRIAGE_LAWS = Object.freeze({
    OPEN: 'OPEN',
    MONOGAMY: 'MONOGAMY'
  });

  var WEATHER_TYPES = Object.freeze({
    CLEAR: 'CLEAR',
    RAIN: 'RAIN',
    TYPHOON: 'TYPHOON',
    DROUGHT: 'DROUGHT',
    BLOOD_MOON: 'BLOOD_MOON'
  });

  var INCIDENT_CATEGORIES = Object.freeze({
    WILDLIFE: 'WILDLIFE',
    WEATHER: 'WEATHER',
    DISASTER: 'DISASTER',
    ILLNESS: 'ILLNESS',
    OMEN: 'OMEN',
    FORTUNE: 'FORTUNE'
  });

  var INCIDENT_SEVERITIES = Object.freeze({
    LOW: 'LOW',
    MEDIUM: 'MEDIUM',
    HIGH: 'HIGH',
    CRITICAL: 'CRITICAL'
  });

  var DISEASE_TYPES = Object.freeze({ ENDEMIC_FEVER: 'ENDEMIC_FEVER', WOUND_INFECTION: 'WOUND_INFECTION', WATERBORNE_PLAGUE: 'WATERBORNE_PLAGUE', MADNESS_FEVER: 'MADNESS_FEVER' });

  var TRIBE_TYPES = Object.freeze({
    COLONY: 'COLONY',
    REBEL_TRIBE: 'REBEL_TRIBE'
  });

  var DIPLOMACY_STATES = Object.freeze({
    HOSTILE: 'HOSTILE',
    TRUCE: 'TRUCE',
    TRADE: 'TRADE',
    WAR: 'WAR'
  });

  var PRESERVATION_TECHS = Object.freeze({
    SMOKING: 'SMOKING',
    DRYING: 'DRYING',
    SALTING: 'SALTING'
  });

  var TABOO_TYPES = Object.freeze({
    TIGER_FEAR: 'TIGER_FEAR',
    PLAGUE_PURITY: 'PLAGUE_PURITY',
    ROTTEN_AVERSION: 'ROTTEN_AVERSION',
    BLOOD_TABOO: 'BLOOD_TABOO'
  });

  var CASTAWAY_POLICIES = Object.freeze({
    OPEN: 'OPEN',
    CLOSED: 'CLOSED'
  });

  var INVARIANTS = Object.freeze({
    STAT_MIN: 0,
    STAT_MAX: 100,
    CORE_STAT_MIN: 1,
    CORE_STAT_MAX: 20,
    HEALTH_MAX: 100,
    HUMANITY_MIN: -100,
    HUMANITY_MAX: 100,
    RELATIONSHIP_MIN: -100,
    RELATIONSHIP_MAX: 100,
    RESOURCE_MIN: 0,
    MAX_DAYS: 120,
    MAX_POPULATION: 18,
    MAX_INVENTORY_SLOTS: 6,
    WORLD_WIDTH: 2560,
    WORLD_HEIGHT: 1440,
    VIEWPORT_WIDTH: 1280,
    VIEWPORT_HEIGHT: 720,
    CHILD_ADULT_AGE: 8,
    ADULT_ELDER_AGE: 50,
    MAX_AGE: 85,
    CANNIBALISM_HUNGER_THRESHOLD: 70,
    CANNIBALISM_MIN_STARVING_COUNT: 5,
    MARRIAGE_RELATIONSHIP_THRESHOLD: 75
  });

  var VALID_REGIMES = new Set(Object.values(REGIME_TYPES));
  var VALID_PHASES = new Set(Object.values(GAME_PHASES));
  var VALID_CIV_STAGES = new Set(Object.values(CIVILIZATION_STAGES));
  var VALID_FACTIONS = new Set(Object.values(FACTION_TYPES));
  var VALID_ROLES = new Set(Object.values(ROLE_TYPES));
  var VALID_DISPOSITIONS = new Set(Object.values(DISPOSITION_TYPES));
  var VALID_ZONES = new Set(Object.values(ZONES));
  var VALID_REBELLION_STAGES = new Set(Object.values(REBELLION_STAGES));
  var VALID_LIFE_STAGES = new Set(Object.values(LIFE_STAGES));
  var VALID_BRANCHES = new Set(Object.values(TECH_BRANCHES));
  var VALID_ENDINGS = new Set(Object.values(ENDING_TYPES));
  var VALID_WEATHERS = new Set(Object.values(WEATHER_TYPES));
  var VALID_INCIDENT_SEVERITIES = new Set(Object.values(INCIDENT_SEVERITIES));
  var RESOURCE_KEYS = Object.freeze(['food', 'water', 'wood', 'stone', 'fiber', 'herb', 'hide', 'weapons']);
  var VILLAGER_PERCENT_KEYS = Object.freeze(['hunger', 'thirst', 'fatigue', 'faith', 'stress', 'affinity']);
  var VILLAGER_CORE_STAT_KEYS = Object.freeze(['strength', 'dexterity', 'charisma', 'willpower']);

  /**
   * 숫자를 [min, max] 범위로 클램프하고 NaN/Infinity를 방어합니다.
   * @param {number} value
   * @param {number} min
   * @param {number} max
   * @returns {number}
   */
  function clamp(value, min, max) {
    if (typeof value !== 'number' || Number.isNaN(value) || !Number.isFinite(value)) {
      return min;
    }
    if (value < min) return min;
    if (value > max) return max;
    return value;
  }

  function isFiniteNumber(v) {
    return typeof v === 'number' && !Number.isNaN(v) && Number.isFinite(v);
  }

  /**
   * 시뮬레이션 상태의 불변 조건(Invariants)을 검사합니다.
   * @param {State} state
   * @returns {{ ok: boolean, violations: string[] }}
   */
  function validateStateInvariants(state) {
    var violations = [];
    if (!state || typeof state !== 'object') {
      return { ok: false, violations: ['state must be a non-null object'] };
    }

    var isEndless = state.endlessMode === true;
    if (!isFiniteNumber(state.day) || state.day < 0 || (!isEndless && state.day > INVARIANTS.MAX_DAYS)) {
      violations.push('day out of range: ' + String(state.day));
    }
    if (state.achievedEndings !== undefined) {
      if (!Array.isArray(state.achievedEndings)) {
        violations.push('achievedEndings must be an array');
      } else {
        for (var ae = 0; ae < state.achievedEndings.length; ae++) {
          if (!VALID_ENDINGS.has(state.achievedEndings[ae])) {
            violations.push('invalid achievedEnding: ' + String(state.achievedEndings[ae]));
          }
        }
      }
    }
    if (state.activeWeather !== undefined && !VALID_WEATHERS.has(state.activeWeather)) {
      violations.push('invalid activeWeather: ' + String(state.activeWeather));
    }
    if (state.weatherDaysLeft !== undefined && (!isFiniteNumber(state.weatherDaysLeft) || state.weatherDaysLeft < 0)) {
      violations.push('weatherDaysLeft invalid: ' + String(state.weatherDaysLeft));
    }
    if (state.activeIncident !== null && state.activeIncident !== undefined) {
      if (typeof state.activeIncident !== 'object') {
        violations.push('activeIncident must be an object or null');
      } else {
        if (!VALID_ZONES.has(state.activeIncident.zone)) {
          violations.push('invalid activeIncident.zone: ' + String(state.activeIncident.zone));
        }
        if (!VALID_INCIDENT_SEVERITIES.has(state.activeIncident.severity)) {
          violations.push('invalid activeIncident.severity: ' + String(state.activeIncident.severity));
        }
      }
    }
    if (!VALID_PHASES.has(state.phase)) {
      violations.push('invalid phase: ' + String(state.phase));
    }
    if (!VALID_REGIMES.has(state.regime)) {
      violations.push('invalid regime: ' + String(state.regime));
    }
    if (!VALID_CIV_STAGES.has(state.civStage)) {
      violations.push('invalid civStage: ' + String(state.civStage));
    }
    if (!VALID_ZONES.has(state.mainCampZone)) {
      violations.push('invalid mainCampZone: ' + String(state.mainCampZone));
    }
    if (!Array.isArray(state.unlockedZones) || state.unlockedZones.length === 0) {
      violations.push('unlockedZones must be a non-empty array');
    } else {
      for (var uz = 0; uz < state.unlockedZones.length; uz++) {
        if (!VALID_ZONES.has(state.unlockedZones[uz])) {
          violations.push('invalid unlockedZone: ' + String(state.unlockedZones[uz]));
        }
      }
      if (VALID_ZONES.has(state.mainCampZone) && state.unlockedZones.indexOf(state.mainCampZone) === -1) {
        violations.push('mainCampZone must be included in unlockedZones: ' + String(state.mainCampZone));
      }
    }
    if (!VALID_BRANCHES.has(state.priorityBranch)) {
      violations.push('invalid priorityBranch: ' + String(state.priorityBranch));
    }
    if (state.ending !== null && state.ending !== undefined && !VALID_ENDINGS.has(state.ending)) {
      violations.push('invalid ending: ' + String(state.ending));
    }

    if (!isFiniteNumber(state.campfire) || state.campfire < INVARIANTS.STAT_MIN || state.campfire > INVARIANTS.STAT_MAX) {
      violations.push('campfire out of range [0,100]: ' + String(state.campfire));
    }
    if (!isFiniteNumber(state.divinePower) || state.divinePower < INVARIANTS.STAT_MIN || state.divinePower > INVARIANTS.STAT_MAX) {
      violations.push('divinePower out of range [0,100]: ' + String(state.divinePower));
    }
    if (state.craftPower !== undefined && (!isFiniteNumber(state.craftPower) || state.craftPower < 0 || state.craftPower > 100)) {
      violations.push('craftPower out of range [0,100]: ' + String(state.craftPower));
    }

    if (!state.resources || typeof state.resources !== 'object') {
      violations.push('resources missing');
    } else {
      for (var r = 0; r < RESOURCE_KEYS.length; r++) {
        var rKey = RESOURCE_KEYS[r];
        var rVal = state.resources[rKey];
        if (!isFiniteNumber(rVal) || rVal < INVARIANTS.RESOURCE_MIN) {
          violations.push('resource ' + rKey + ' invalid or negative: ' + String(rVal));
        }
      }
    }

    if (!Array.isArray(state.discoveredRecipes)) {
      violations.push('discoveredRecipes must be an array');
    }

    if (!Array.isArray(state.villagers)) {
      violations.push('villagers must be an array');
      if (state.foodFreshness !== undefined && (!isFiniteNumber(state.foodFreshness) || state.foodFreshness < 0 || state.foodFreshness > 100)) {
      violations.push('foodFreshness out of range [0,100]: ' + String(state.foodFreshness));
    }
    if (state.hygiene && typeof state.hygiene === 'object') {
      ['foodWaste', 'pestLevel', 'waterPurity'].forEach(function (hk) {
        var hv = state.hygiene[hk];
        if (!isFiniteNumber(hv) || hv < 0 || hv > 100) {
          violations.push('hygiene.' + hk + ' out of range [0,100]: ' + String(hv));
        }
      });
    }
    if (state.ecosystem && typeof state.ecosystem === 'object') {
      ['forest', 'forage', 'herbivores', 'predators'].forEach(function (ek) {
        var ev = state.ecosystem[ek];
        if (!isFiniteNumber(ev) || ev < 0 || ev > 100) {
          violations.push('ecosystem.' + ek + ' out of range [0,100]: ' + String(ev));
        }
      });
    }
    if (state.rebelTribe && typeof state.rebelTribe === 'object') {
      if (state.rebelTribe.diplomacy && !DIPLOMACY_STATES[state.rebelTribe.diplomacy]) {
        violations.push('invalid rebelTribe.diplomacy: ' + String(state.rebelTribe.diplomacy));
      }
      if (state.rebelTribe.regime && !VALID_REGIMES.has(state.rebelTribe.regime)) {
        violations.push('invalid rebelTribe.regime: ' + String(state.rebelTribe.regime));
      }
    }
    if (state.collectiveMadness !== undefined && (!isFiniteNumber(state.collectiveMadness) || state.collectiveMadness < 0 || state.collectiveMadness > 100)) {
      violations.push('collectiveMadness out of range [0,100]: ' + String(state.collectiveMadness));
    }
    if (state.castawayReputation !== undefined && (!isFiniteNumber(state.castawayReputation) || state.castawayReputation < 0 || state.castawayReputation > 100)) {
      violations.push('castawayReputation out of range [0,100]: ' + String(state.castawayReputation));
    }
    if (state.castawayPolicy !== undefined && !CASTAWAY_POLICIES[state.castawayPolicy]) {
      violations.push('invalid castawayPolicy: ' + String(state.castawayPolicy));
    }

    var byIdMap = {};
    for (var m = 0; m < state.villagers.length; m++) byIdMap[state.villagers[m].id] = state.villagers[m];
    for (var c = 0; c < state.villagers.length; c++) {
      var start = state.villagers[c];
      var visited = {};
      var stack = [start.parentAId, start.parentBId].filter(Boolean);
      while (stack.length > 0) {
        var curId = stack.pop();
        if (curId === start.id) {
          violations.push('lineage cycle detected at ' + start.id);
          break;
        }
        if (visited[curId]) continue;
        visited[curId] = true;
        var pNode = byIdMap[curId];
        if (pNode) {
          if (pNode.parentAId) stack.push(pNode.parentAId);
          if (pNode.parentBId) stack.push(pNode.parentBId);
        }
      }
    }

    return { ok: violations.length === 0, violations: violations };
    }

    var idSet = new Set();
    var aliveCount = 0;
    for (var i = 0; i < state.villagers.length; i++) {
      var v = state.villagers[i];
      if (!v || typeof v !== 'object' || typeof v.id !== 'string' || v.id.length === 0) {
        violations.push('villager[' + i + '] invalid id');
        continue;
      }
      if (idSet.has(v.id)) {
        violations.push('duplicate villager id: ' + v.id);
      }
      idSet.add(v.id);
      if (v.alive) aliveCount++;

      if (!isFiniteNumber(v.age) || v.age < 0 || v.age > INVARIANTS.MAX_AGE + 1) {
        violations.push(v.id + ' age out of range: ' + String(v.age));
      }
      if (!VALID_LIFE_STAGES.has(v.lifeStage)) {
        violations.push(v.id + ' invalid lifeStage: ' + String(v.lifeStage));
      }
      if (!VALID_FACTIONS.has(v.faction)) {
        violations.push(v.id + ' invalid faction: ' + String(v.faction));
      }
      if (!VALID_ROLES.has(v.role)) {
        violations.push(v.id + ' invalid role: ' + String(v.role));
      }
      if (v.workDirective !== undefined && !WORK_DIRECTIVES[v.workDirective]) {
        violations.push(v.id + ' invalid workDirective: ' + String(v.workDirective));
      }
      if (!VALID_DISPOSITIONS.has(v.disposition)) {
        violations.push(v.id + ' invalid disposition: ' + String(v.disposition));
      }
      if (!VALID_ZONES.has(v.zone)) {
        violations.push(v.id + ' invalid zone: ' + String(v.zone));
      }
      if (!VALID_REBELLION_STAGES.has(v.rebellionStage)) {
        violations.push(v.id + ' invalid rebellionStage: ' + String(v.rebellionStage));
      }

      // 4대 핵심 능력치 (1~20)
      var willpowerVal = 0;
      if (!v.stats || typeof v.stats !== 'object') {
        violations.push(v.id + ' stats missing');
      } else {
        for (var s = 0; s < VILLAGER_CORE_STAT_KEYS.length; s++) {
          var sKey = VILLAGER_CORE_STAT_KEYS[s];
          var sVal = v.stats[sKey];
          if (!isFiniteNumber(sVal) || sVal < INVARIANTS.CORE_STAT_MIN || sVal > INVARIANTS.CORE_STAT_MAX) {
            violations.push(v.id + ' stats.' + sKey + ' out of range [1,20]: ' + String(sVal));
          }
        }
        if (isFiniteNumber(v.stats.willpower)) {
          willpowerVal = v.stats.willpower;
        }
      }

      // 체력 및 정신력 사망 하한선(-willpower) 검증
      if (!isFiniteNumber(v.health) || v.health > INVARIANTS.HEALTH_MAX) {
        violations.push(v.id + ' health invalid or above max: ' + String(v.health));
      } else if (v.alive && v.health < -willpowerVal) {
        violations.push(v.id + ' alive below fatal health threshold (-willpower): ' + v.health + ' < ' + (-willpowerVal));
      } else if (!v.alive && v.health < -100) {
        violations.push(v.id + ' dead health out of range [-100,100]: ' + String(v.health));
      }

      // 인간성 (-100~100)
      if (!isFiniteNumber(v.humanity) || v.humanity < INVARIANTS.HUMANITY_MIN || v.humanity > INVARIANTS.HUMANITY_MAX) {
        violations.push(v.id + ' humanity out of range [-100,100]: ' + String(v.humanity));
      }

      // 퍼센트 수치 (0~100)
      for (var p = 0; p < VILLAGER_PERCENT_KEYS.length; p++) {
        var pKey = VILLAGER_PERCENT_KEYS[p];
        var pVal = v[pKey];
        if (!isFiniteNumber(pVal) || pVal < INVARIANTS.STAT_MIN || pVal > INVARIANTS.STAT_MAX) {
          violations.push(v.id + ' ' + pKey + ' out of range [0,100]: ' + String(pVal));
        }
      }

      // 개인 인벤토리 (최대 6슬롯, 수량 >= 0)
      if (!Array.isArray(v.inventory)) {
        violations.push(v.id + ' inventory must be an array');
      } else {
        if (v.inventory.length > INVARIANTS.MAX_INVENTORY_SLOTS) {
          violations.push(v.id + ' inventory exceeds max slots: ' + v.inventory.length);
        }
        for (var inv = 0; inv < v.inventory.length; inv++) {
          var item = v.inventory[inv];
          if (!item || typeof item.itemId !== 'string' || !isFiniteNumber(item.qty) || item.qty < 0) {
            violations.push(v.id + ' invalid inventory entry at index ' + inv);
          }
        }
      }
    }

    if (aliveCount > INVARIANTS.MAX_POPULATION) {
      violations.push('alive population exceeds MAX_POPULATION: ' + aliveCount + ' > ' + INVARIANTS.MAX_POPULATION);
    }

    // 유령 참조 및 대인 관계 검증
    for (var j = 0; j < state.villagers.length; j++) {
      var vj = state.villagers[j];
      if (vj.spouseId !== null && vj.spouseId !== undefined && !idSet.has(vj.spouseId)) {
        violations.push(vj.id + ' ghost spouseId: ' + vj.spouseId);
      }
      if (Array.isArray(vj.spouseIds)) {
        for (var spIdx = 0; spIdx < vj.spouseIds.length; spIdx++) {
          if (!idSet.has(vj.spouseIds[spIdx])) {
            violations.push(vj.id + ' ghost spouseIds entry: ' + String(vj.spouseIds[spIdx]));
          }
        }
      }
      if (vj.parentAId !== null && vj.parentAId !== undefined && !idSet.has(vj.parentAId)) {
        violations.push(vj.id + ' ghost parentAId: ' + vj.parentAId);
      }
      if (vj.parentBId !== null && vj.parentBId !== undefined && !idSet.has(vj.parentBId)) {
        violations.push(vj.id + ' ghost parentBId: ' + vj.parentBId);
      }
      if (Array.isArray(vj.parentIds)) {
        for (var pid = 0; pid < vj.parentIds.length; pid++) if (!idSet.has(vj.parentIds[pid])) violations.push(vj.id + ' ghost parentIds entry: ' + String(vj.parentIds[pid]));
      }
      if (Array.isArray(vj.childIds)) {
        for (var cid = 0; cid < vj.childIds.length; cid++) if (!idSet.has(vj.childIds[cid])) violations.push(vj.id + ' ghost childIds entry: ' + String(vj.childIds[cid]));
      }
      if (vj.ideology !== undefined && (!isFiniteNumber(vj.ideology) || vj.ideology < -100 || vj.ideology > 100)) violations.push(vj.id + ' ideology out of range [-100,100]');
      if (vj.innateImmunity !== undefined && (!isFiniteNumber(vj.innateImmunity) || vj.innateImmunity < 0 || vj.innateImmunity > 1)) violations.push(vj.id + ' innateImmunity out of range [0,1]');
      if (vj.isSick && vj.infectionType && !DISEASE_TYPES[vj.infectionType]) violations.push(vj.id + ' invalid infectionType: ' + String(vj.infectionType));
      if (vj.antibodies && typeof vj.antibodies !== 'object') violations.push(vj.id + ' antibodies must be an object');
      if (vj.tribe !== undefined && !TRIBE_TYPES[vj.tribe]) violations.push(vj.id + ' invalid tribe: ' + String(vj.tribe));
      if (vj.parentAId === vj.id || vj.parentBId === vj.id) violations.push(vj.id + ' self parent cycle');
      if (!vj.relationships || typeof vj.relationships !== 'object') {
        violations.push(vj.id + ' relationships must be an object');
      } else {
        var relKeys = Object.keys(vj.relationships);
        for (var rk = 0; rk < relKeys.length; rk++) {
          var targetId = relKeys[rk];
          var relVal = vj.relationships[targetId];
          if (!idSet.has(targetId)) {
            violations.push(vj.id + ' ghost relationship key: ' + targetId);
          }
          if (!isFiniteNumber(relVal) || relVal < INVARIANTS.RELATIONSHIP_MIN || relVal > INVARIANTS.RELATIONSHIP_MAX) {
            violations.push(vj.id + ' relationship[' + targetId + '] out of range [-100,100]: ' + String(relVal));
          }
        }
      }
    }

    if (state.leaderId !== null && state.leaderId !== undefined && !idSet.has(state.leaderId)) {
      violations.push('ghost leaderId: ' + state.leaderId);
    }
    if (Array.isArray(state.representativeIds)) {
      for (var k = 0; k < state.representativeIds.length; k++) {
        var repId = state.representativeIds[k];
        if (!idSet.has(repId)) {
          violations.push('ghost representativeId: ' + String(repId));
        }
      }
    }
    if (state.pendingBirth && typeof state.pendingBirth === 'object') {
      if (!idSet.has(state.pendingBirth.parentAId)) {
        violations.push('ghost pendingBirth.parentAId: ' + String(state.pendingBirth.parentAId));
      }
      if (!idSet.has(state.pendingBirth.parentBId)) {
        violations.push('ghost pendingBirth.parentBId: ' + String(state.pendingBirth.parentBId));
      }
    }
    if (state.pendingFuneral && typeof state.pendingFuneral === 'object') {
      if (!idSet.has(state.pendingFuneral.deceasedId)) {
        violations.push('ghost pendingFuneral.deceasedId: ' + String(state.pendingFuneral.deceasedId));
      }
    }
    if (state.activeVote && Array.isArray(state.activeVote.tallies)) {
      for (var t = 0; t < state.activeVote.tallies.length; t++) {
        var opt = state.activeVote.tallies[t];
        if (Array.isArray(opt.voterIds)) {
          for (var u = 0; u < opt.voterIds.length; u++) {
            if (!idSet.has(opt.voterIds[u])) {
              violations.push('ghost activeVote voterId: ' + String(opt.voterIds[u]));
            }
          }
        }
      }
    }

    // 테크 상태 검증
    if (!state.tech || typeof state.tech !== 'object') {
      violations.push('tech missing');
    } else {
      var branches = Object.values(TECH_BRANCHES);
      for (var b = 0; b < branches.length; b++) {
        var bKey = branches[b];
        var tb = state.tech[bKey];
        if (!tb || !isFiniteNumber(tb.stage) || tb.stage < 0 || tb.stage > 4) {
          violations.push('tech.' + bKey + '.stage invalid');
        }
        if (!tb || !isFiniteNumber(tb.workProgress) || tb.workProgress < 0) {
          violations.push('tech.' + bKey + '.workProgress invalid');
        }
      }
    }

    return { ok: violations.length === 0, violations: violations };
  }

  return Object.freeze({
    ACTION_TYPES: ACTION_TYPES,
    GAME_PHASES: GAME_PHASES,
    REGIME_TYPES: REGIME_TYPES,
    FACTION_TYPES: FACTION_TYPES,
    ROLE_TYPES: ROLE_TYPES,
    WORK_DIRECTIVES: WORK_DIRECTIVES,
    DISPOSITION_TYPES: DISPOSITION_TYPES,
    TECH_BRANCHES: TECH_BRANCHES,
    ZONES: ZONES,
    ENDING_TYPES: ENDING_TYPES,
    REBELLION_STAGES: REBELLION_STAGES,
    LIFE_STAGES: LIFE_STAGES,
    GOD_POWER_TYPES: GOD_POWER_TYPES,
    AGENDA_CATEGORIES: AGENDA_CATEGORIES,
    CIVILIZATION_STAGES: CIVILIZATION_STAGES,
    RELATIONSHIP_TIERS: RELATIONSHIP_TIERS,
    ITEM_CATEGORIES: ITEM_CATEGORIES,
    SPEECH_MOODS: SPEECH_MOODS,
    TRAIT_SEVERITIES: TRAIT_SEVERITIES,
    WEATHER_TYPES: WEATHER_TYPES,
    MARRIAGE_LAWS: MARRIAGE_LAWS,
    INCIDENT_CATEGORIES: INCIDENT_CATEGORIES,
    INCIDENT_SEVERITIES: INCIDENT_SEVERITIES,
    DISEASE_TYPES: DISEASE_TYPES,
    TRIBE_TYPES: TRIBE_TYPES,
    DIPLOMACY_STATES: DIPLOMACY_STATES,
    PRESERVATION_TECHS: PRESERVATION_TECHS,
    TABOO_TYPES: TABOO_TYPES,
    CASTAWAY_POLICIES: CASTAWAY_POLICIES,
    INVARIANTS: INVARIANTS,
    clamp: clamp,
    validateStateInvariants: validateStateInvariants
  });
});


