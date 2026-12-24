(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  }
  if (root && typeof root === 'object') {
    root.IslandXSpec = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : this), function () {
  return {
  "meta": {
    "title": "islandX",
    "version": "2.2.0",
    "genre": "God-View Observation Survival & Political Simulation",
    "orientation": "landscape",
    "aspectRatio": "16:9",
    "logicalWidth": 1280,
    "logicalHeight": 720,
    "viewportWidth": 1280,
    "viewportHeight": 720,
    "worldWidth": 2560,
    "worldHeight": 1440,
    "camera": {
      "defaultZoom": 1,
      "minZoom": 0.55,
      "maxZoom": 2.4,
      "initialFocusZone": "COAST",
      "dragPan": true,
      "quickJumpButtons": true,
      "eventAutoFocus": true,
      "fogOfWar": true
    },
    "zeroCorsFileProtocol": true
  },
  "timing": {
    "tickUnit": "day",
    "maxDays": 120,
    "targetMinDays": 35,
    "targetMaxDays": 65,
    "speedOptions": [
      0,
      0.5,
      1,
      2,
      4
    ],
    "speedIntervalMs": {
      "0": 0,
      "1": 12000,
      "2": 6000,
      "4": 3000,
      "0.5": 24000
    }
  },
  "survivorGeneration": {
    "initialCount": 10,
    "maleCount": 5,
    "femaleCount": 5,
    "initialRole": "UNASSIGNED",
    "initialZone": "COAST",
    "initialMainCampZone": "COAST",
    "initialUnlockedZones": [
      "COAST",
      "FOREST"
    ],
    "autoAssignRoleAfterDays": 2,
    "baseStatMin": 5,
    "baseStatMax": 15,
    "initialTraitCountMin": 1,
    "initialTraitCountMax": 2,
    "initialAgeMin": 18,
    "initialAgeMax": 32,
    "initialFaithMin": 42,
    "initialFaithMax": 72,
    "initialStressMin": 10,
    "initialStressMax": 28,
    "initialHumanity": 70,
    "allowGodRename": true,
    "namePools": {
      "M": [
        "민준",
        "도윤",
        "태오",
        "현우",
        "강민",
        "시우",
        "준서",
        "지호",
        "건우",
        "우진",
        "선우",
        "연우",
        "유준",
        "은호",
        "재원",
        "아온",
        "루민",
        "카엘",
        "이안",
        "세준",
        "라온",
        "하람",
        "도하",
        "준혁",
        "승민"
      ],
      "F": [
        "서연",
        "하윤",
        "지아",
        "수아",
        "유진",
        "서윤",
        "지우",
        "하은",
        "민서",
        "지민",
        "채원",
        "다은",
        "예은",
        "소율",
        "나연",
        "세라",
        "노아",
        "미나",
        "리안",
        "가온",
        "다인",
        "예나",
        "아린",
        "하린",
        "유나"
      ]
    },
    "dispositionRoleAffinity": {
      "SURVIVALIST": [
        "FORAGER",
        "WATER_BEARER",
        "CRAFTER"
      ],
      "ESCAPIST": [
        "WOODCUTTER",
        "BUILDER",
        "FORAGER"
      ],
      "SETTLER": [
        "MINER",
        "BUILDER",
        "PEACEKEEPER"
      ],
      "CONFORMIST": [
        "PEACEKEEPER",
        "WATER_BEARER",
        "FORAGER"
      ],
      "REBELLIOUS": [
        "MINER",
        "WOODCUTTER",
        "CRAFTER"
      ]
    }
  },
  "coreStats": {
    "min": 1,
    "max": 20,
    "strength": {
      "id": "strength",
      "label": "힘",
      "foodConsumptionBase": 0.7,
      "foodConsumptionPerPoint": 0.05,
      "woodWorkFactor": 0.06,
      "stoneWorkFactor": 0.06,
      "combatPowerFactor": 4,
      "description": "벌목·채석 효율 및 전투력이 오르지만 식량 소비 배수(0.7 + 힘×0.05)도 함께 상승합니다."
    },
    "dexterity": {
      "id": "dexterity",
      "label": "솜씨",
      "forageWorkFactor": 0.06,
      "waterWorkFactor": 0.06,
      "buildWorkFactor": 0.07,
      "craftSpeedFactor": 0.06,
      "recipeDiscoveryPerPoint": 0.015,
      "description": "식량/물 채집, 건설 속도, 크래프팅 속도 및 조합법 자동 발견 확률을 높입니다."
    },
    "charisma": {
      "id": "charisma",
      "label": "매력",
      "relationshipGainFactor": 0.06,
      "peacekeepFactor": 0.06,
      "autocratScoreWeight": 0.4,
      "republicScoreWeight": 1,
      "description": "대인 관계 상승 속도, 치안관 중재력, 정치적 영향력을 높입니다."
    },
    "willpower": {
      "id": "willpower",
      "label": "정신력",
      "stressVulnBase": 1,
      "stressVulnPerPointFromTen": -0.04,
      "stressVulnMin": 0.4,
      "stressVulnMax": 1.5,
      "fatalHealthFormula": "health < -willpower",
      "republicScoreWeight": 1,
      "description": "스트레스 취약도를 낮추고 체력 빈사 버팀 한계(-정신력)를 결정합니다."
    }
  },
  "lifecycle": {
    "maxPopulation": 18,
    "daysPerYear": 3,
    "childAdultAge": 12,
    "adultElderAge": 60,
    "reproductionMinAge": 15,
    "reproductionMaxAge": 52,
    "naturalDeathStartAge": 65,
    "naturalDeathRatePerAge": 0.04,
    "maxAge": 85,
    "childConsumptionMult": 0.5,
    "elderWorkMult": 0.75,
    "elderCombatMult": 0.75,
    "elderCharismaBonus": 2,
    "affinityGainPerDay": 20,
    "affinityBirthThreshold": 100,
    "birthCooldownDays": 10,
    "colonyBirthMinGapDays": 3
  },
  "initialResources": {
    "food": 45,
    "water": 45,
    "wood": 20,
    "stone": 0,
    "fiber": 15,
    "herb": 8,
    "hide": 6,
    "weapons": 0
  },
  "survival": {
    "dailyFoodPerAdult": 1,
    "dailyWaterPerAdult": 1.2,
    "dailyFoodPerChild": 0.5,
    "dailyWaterPerChild": 0.6,
    "initialCampfire": 0,
    "dailyCampfireDecay": 12,
    "campfireWoodFuel": 3,
    "campfireRestorePerWood": 10,
    "campfireColdThreshold": 25,
    "campfireColdStress": 6,
    "campfireColdHealthLoss": 4,
    "starvationHungerThreshold": 70,
    "starvationHealthLoss": 10,
    "starvationStressGain": 8,
    "dehydrationThirstThreshold": 70,
    "dehydrationHealthLoss": 12,
    "dehydrationStressGain": 10,
    "starvationHungerGain": 20,
    "dehydrationThirstGain": 22,
    "fedHungerRelief": 24,
    "hydratedThirstRelief": 26,
    "wellFedStressRelief": 2,
    "wellFedHealthRestore": 3,
    "fatigueGainPerWork": 12,
    "fatigueReliefPerRest": 20,
    "fatigueExhaustionThreshold": 85,
    "exhaustionWorkMult": 0.65,
    "initialDivinePower": 40,
    "divinePowerBaseRecovery": 3,
    "divinePowerFaithFactor": 0.08
  },
  "humanity": {
    "initial": 70,
    "min": -100,
    "max": 100,
    "feralThreshold": 0,
    "recoveryThreshold": 15,
    "starvingHungerThreshold": 75,
    "starvingBaseLoss": 4,
    "starvingPerExtraDayLoss": 0.5,
    "cannibalismLoss": -30,
    "abandonBodyLoss": -8,
    "combatKillLoss": -6,
    "formalBurialGain": 4,
    "rejectCannibalismGain": 6,
    "calmSpiritsHumanityGain": 6,
    "feralFoodStealAmount": 4,
    "feralAttackDamage": 12,
    "feralAttackChance": 0.35
  },
  "funeral": {
    "cannibalismHungerThreshold": 70,
    "cannibalismMinStarvingCount": 5,
    "cannibalismMajorityRatio": 0.5,
    "regularAgendaId": "agenda_funeral_rite",
    "cannibalismAgendaId": "agenda_funeral_cannibalism",
    "gatheringZone": "COAST",
    "usesMainCamp": true
  },
  "roles": {
    "UNASSIGNED": {
      "label": "미정",
      "primaryZone": "COAST",
      "usesMainCamp": true,
      "primaryStat": "charisma",
      "output": {},
      "description": "역할이 정해지지 않았습니다. 신이 배정하거나 시간이 지나면 스스로 성향에 맞는 일을 찾습니다."
    },
    "FORAGER": {
      "label": "채집가",
      "primaryZone": "FOREST",
      "usesMainCamp": false,
      "primaryStat": "dexterity",
      "output": {
        "food": 4.2,
        "fiber": 1.4,
        "herb": 0.8
      },
      "description": "숲에서 식량·덩굴·약초를 자율 채집합니다."
    },
    "WATER_BEARER": {
      "label": "식수 담당",
      "primaryZone": "PLAZA",
      "usesMainCamp": true,
      "primaryStat": "dexterity",
      "output": {
        "water": 4.5
      },
      "description": "현재 거점(해변 캠프 → 내륙 광장)에서 식수를 확보합니다."
    },
    "WOODCUTTER": {
      "label": "벌목꾼",
      "primaryZone": "FOREST",
      "usesMainCamp": false,
      "primaryStat": "strength",
      "output": {
        "wood": 3.8,
        "fiber": 0.9
      },
      "description": "목재를 베고 덩굴을 수집해 모닥불과 건축에 공급합니다."
    },
    "MINER": {
      "label": "채석꾼",
      "primaryZone": "HIGHLAND",
      "usesMainCamp": false,
      "primaryStat": "strength",
      "output": {
        "stone": 3,
        "hide": 0.5
      },
      "description": "고지대에서 석재를 채굴하고 가죽 부산물을 확보합니다."
    },
    "BUILDER": {
      "label": "건설가",
      "primaryZone": "COAST",
      "usesMainCamp": false,
      "primaryStat": "dexterity",
      "output": {
        "techWork": 6.8
      },
      "description": "우선 노선(뗏목=해안가, 왕궁=고지대)의 테크 작업을 수행합니다."
    },
    "CRAFTER": {
      "label": "공방 제작가",
      "primaryZone": "PLAZA",
      "usesMainCamp": true,
      "primaryStat": "dexterity",
      "output": {
        "craftAttempt": 1,
        "fiber": 0.6,
        "hide": 0.4
      },
      "description": "현재 거점(해변 캠프 → 내륙 공방)에서 재료를 조합해 도구·무기·소모품을 제작합니다."
    },
    "PEACEKEEPER": {
      "label": "보안관",
      "primaryZone": "PLAZA",
      "usesMainCamp": true,
      "primaryStat": "charisma",
      "output": {
        "stressRelief": 3.2,
        "faithGain": 1.3
      },
      "description": "거점을 순찰해 스트레스를 완화하고, 들짐승·맹수 습격 시 앞장서서 때려잡아 동료들을 지킵니다."
    }
  },
  "items": {
    "raw": [
      {
        "id": "food",
        "label": "식량",
        "category": "RAW",
        "description": "열매와 고기 등 생존 식량"
      },
      {
        "id": "water",
        "label": "식수",
        "category": "RAW",
        "description": "마실 수 있는 담수"
      },
      {
        "id": "wood",
        "label": "목재",
        "category": "RAW",
        "description": "모닥불·건축·도구 제작용 통나무"
      },
      {
        "id": "stone",
        "label": "석재",
        "category": "RAW",
        "description": "석기 도구와 왕궁 건설용 돌"
      },
      {
        "id": "fiber",
        "label": "덩굴/섬유",
        "category": "RAW",
        "description": "밧줄·활시위·천막을 엮는 섬유"
      },
      {
        "id": "herb",
        "label": "약초",
        "category": "RAW",
        "description": "치료 연고와 진정제 재료"
      },
      {
        "id": "hide",
        "label": "가죽",
        "category": "RAW",
        "description": "물통·방한구·무기 손잡이 재료"
      }
    ]
  },
  "crafting": {
    "maxInventorySlots": 6,
    "vaultCapacity": {
      "initial": 16,
      "plazaBonus": 20,
      "highlandBonus": 20
    },
    "baseDiscoveryChance": 0.12,
    "dexterityDiscoveryFactor": 0.015,
    "crafterRoleDiscoveryBonus": 0.15,
    "recipes": [
      {
        "id": "rope",
        "label": "밧줄",
        "icon": "🪢",
        "category": "MATERIAL",
        "slot": null,
        "inputs": {
          "fiber": 3
        },
        "discoveryDifficulty": 0.05,
        "effects": {
          "techWorkBonus": 4
        },
        "shortEffect": "건설 +4",
        "description": "기초 결속용 밧줄. 뗏목/건축 공정을 보조합니다."
      },
      {
        "id": "stone_axe",
        "label": "돌도끼",
        "icon": "🪓",
        "category": "TOOL",
        "slot": "tool",
        "inputs": {
          "wood": 2,
          "stone": 2,
          "fiber": 1
        },
        "discoveryDifficulty": 0.1,
        "effects": {
          "woodMult": 1.35,
          "strengthBonus": 1
        },
        "shortEffect": "벌목 +35% · 힘 +1",
        "description": "벌목 효율 +35%, 전투 보조."
      },
      {
        "id": "stone_pick",
        "label": "돌곡괭이",
        "icon": "⛏",
        "category": "TOOL",
        "slot": "tool",
        "inputs": {
          "wood": 2,
          "stone": 3,
          "fiber": 1
        },
        "discoveryDifficulty": 0.12,
        "effects": {
          "stoneMult": 1.35
        },
        "shortEffect": "채석 +35%",
        "description": "채석 효율 +35%."
      },
      {
        "id": "spear",
        "label": "나무 창",
        "icon": "🔱",
        "category": "WEAPON",
        "slot": "weapon",
        "inputs": {
          "wood": 3,
          "fiber": 1
        },
        "discoveryDifficulty": 0.14,
        "effects": {
          "combatBonus": 10,
          "weaponsAdd": 1
        },
        "shortEffect": "전투 +10 · 무기 +1",
        "description": "전투력 +10, 공용 무기 비축 +1."
      },
      {
        "id": "bow",
        "label": "사냥 활",
        "icon": "🏹",
        "category": "WEAPON",
        "slot": "weapon",
        "inputs": {
          "wood": 3,
          "fiber": 3,
          "hide": 1
        },
        "discoveryDifficulty": 0.2,
        "effects": {
          "combatBonus": 14,
          "foodMult": 1.2,
          "weaponsAdd": 1
        },
        "shortEffect": "전투 +14 · 채집 +20%",
        "description": "전투력 +14, 채집/사냥 효율 +20%."
      },
      {
        "id": "torch",
        "label": "횃불",
        "icon": "🔥",
        "category": "TOOL",
        "slot": "tool",
        "inputs": {
          "wood": 2,
          "fiber": 1
        },
        "discoveryDifficulty": 0.08,
        "effects": {
          "campfireRestore": 12,
          "stressRelief": 3
        },
        "shortEffect": "모닥불 +12 · 스트레스 -3",
        "description": "모닥불 +12, 야간 공포 스트레스 완화."
      },
      {
        "id": "herbal_salve",
        "label": "약초 연고",
        "icon": "🩹",
        "category": "CONSUMABLE",
        "slot": null,
        "consumable": true,
        "inputs": {
          "herb": 2,
          "water": 1
        },
        "discoveryDifficulty": 0.1,
        "effects": {
          "healthRestore": 20,
          "stressRelief": 5
        },
        "shortEffect": "체력 +20 · 스트레스 -5",
        "description": "즉시 체력 +20, 스트레스 -5 회복."
      },
      {
        "id": "water_skin",
        "label": "가죽 물통",
        "icon": "🫗",
        "category": "TOOL",
        "slot": "tool",
        "inputs": {
          "hide": 2,
          "fiber": 1
        },
        "discoveryDifficulty": 0.13,
        "effects": {
          "waterMult": 1.3,
          "thirstDecayMult": 0.8
        },
        "shortEffect": "식수 +30% · 갈증 -20%",
        "description": "식수 확보 +30%, 갈증 증가 -20%."
      },
      {
        "id": "dried_jerky",
        "label": "말린 육포",
        "icon": "🥩",
        "category": "CONSUMABLE",
        "slot": null,
        "consumable": true,
        "inputs": {
          "food": 2,
          "wood": 1
        },
        "discoveryDifficulty": 0.09,
        "effects": {
          "hungerRelief": 35,
          "humanityGain": 3
        },
        "shortEffect": "허기 -35 · 인간성 +3",
        "description": "즉시 배고픔 -35, 인간성 +3 회복."
      },
      {
        "id": "totem_charm",
        "label": "신앙의 부적",
        "icon": "🧿",
        "category": "CHARM",
        "slot": "charm",
        "inputs": {
          "wood": 1,
          "stone": 1,
          "fiber": 1,
          "herb": 1
        },
        "discoveryDifficulty": 0.18,
        "effects": {
          "faithBonus": 10,
          "stressGainMult": 0.85
        },
        "shortEffect": "신앙 +10 · 스트레스 증가 -15%",
        "description": "신뢰도 +10, 스트레스 증가 -15%."
      },
      {
        "id": "reinforced_club",
        "label": "석재 곤봉",
        "icon": "🏏",
        "category": "WEAPON",
        "slot": "weapon",
        "inputs": {
          "wood": 2,
          "stone": 2,
          "hide": 1
        },
        "discoveryDifficulty": 0.15,
        "effects": {
          "combatBonus": 12,
          "weaponsAdd": 1
        },
        "shortEffect": "전투 +12 · 무기 +1",
        "description": "근접 전투력 +12, 공용 무기 비축 +1."
      },
      {
        "id": "shelter_kit",
        "label": "간이 천막 키트",
        "icon": "⛺",
        "category": "MATERIAL",
        "slot": null,
        "inputs": {
          "wood": 3,
          "fiber": 2,
          "hide": 2
        },
        "discoveryDifficulty": 0.19,
        "effects": {
          "fatigueRelief": 15,
          "techWorkBonus": 10
        },
        "shortEffect": "피로 -15 · 건설 +10",
        "description": "휴식 효율 개선, 테크 공정 +10 보조."
      },
      {
        "id": "wild_cigarette",
        "label": "야생 잎담배",
        "icon": "🚬",
        "category": "COMFORT",
        "slot": null,
        "consumable": true,
        "inputs": {
          "herb": 2,
          "fiber": 1
        },
        "discoveryDifficulty": 0.08,
        "effects": {
          "stressRelief": 18,
          "fatigueRelief": 6,
          "healthLoss": 2
        },
        "shortEffect": "스트레스 -18 · 피로 -6 · 체력 -2",
        "description": "말린 약초 잎을 말아 피우는 무인도 담배. 긴장을 크게 덜어줍니다."
      },
      {
        "id": "berry_wine",
        "label": "야생 과실주",
        "icon": "🍷",
        "category": "COMFORT",
        "slot": null,
        "consumable": true,
        "inputs": {
          "food": 2,
          "water": 1
        },
        "discoveryDifficulty": 0.13,
        "effects": {
          "stressRelief": 22,
          "humanityGain": 3,
          "fatigueGain": 5
        },
        "shortEffect": "스트레스 -22 · 인간성 +3 · 피로 +5",
        "description": "야생 열매를 발효한 술. 고된 밤의 스트레스를 풀어줍니다."
      },
      {
        "id": "shell_flute",
        "label": "조개 피리",
        "icon": "🪈",
        "category": "COMFORT",
        "slot": "charm",
        "inputs": {
          "wood": 1,
          "fiber": 2
        },
        "discoveryDifficulty": 0.11,
        "effects": {
          "stressGainMult": 0.8,
          "faithBonus": 4
        },
        "shortEffect": "스트레스 증가 -20% · 신앙 +4",
        "description": "소라껍데기와 나무로 만든 피리. 지니고 있으면 마음이 차분해집니다."
      }
    ],
    "craftPower": {
      "initial": 10,
      "max": 100,
      "crafterDailyGain": 6.5,
      "helperDailyGain": 0.7,
      "baseRecipeCost": 8,
      "crafterRecipeCost": 5
    }
  },
  "relationship": {
    "min": -100,
    "max": 100,
    "initialMin": -10,
    "initialMax": 20,
    "tiers": [
      {
        "id": "ENEMY",
        "label": "원수",
        "min": -100,
        "max": -50
      },
      {
        "id": "RIVAL",
        "label": "반목",
        "min": -49,
        "max": -15
      },
      {
        "id": "ACQUAINTANCE",
        "label": "지인",
        "min": -14,
        "max": 24
      },
      {
        "id": "FRIEND",
        "label": "친구",
        "min": 25,
        "max": 64
      },
      {
        "id": "LOVER",
        "label": "연인",
        "min": 65,
        "max": 100
      }
    ],
    "dailyEncounterBaseGain": 4.6,
    "charismaGainFactor": 0.06,
    "sameRoleBonus": 2.6,
    "sameDispositionBonus": 2,
    "oppositeFactionPenalty": -6,
    "hostileConflictChance": 0.25,
    "hostileConflictLoss": -10,
    "initialMarriageLaw": "OPEN",
    "maxOpenSpouses": 3,
    "polygamyTriggerCount": 2,
    "jealousyStressPerExtraPartner": 2.5,
    "crushThreshold": 40,
    "marriageThreshold": 65,
    "birthRelationshipThreshold": 68
  },
  "traits": {
    "rarityTiers": {
      "RARE": {
        "id": "RARE",
        "label": "희귀",
        "stars": "★",
        "weight": 1
      },
      "EPIC": {
        "id": "EPIC",
        "label": "영웅",
        "stars": "★★",
        "weight": 0.65
      },
      "LEGENDARY": {
        "id": "LEGENDARY",
        "label": "전설",
        "stars": "★★★",
        "weight": 0.35
      },
      "MYTHIC": {
        "id": "MYTHIC",
        "label": "불사",
        "stars": "★★★★",
        "weight": 0.18
      },
      "FLAW": {
        "id": "FLAW",
        "label": "약점",
        "stars": "⚠",
        "weight": 0.85
      },
      "CURSE": {
        "id": "CURSE",
        "label": "부작용",
        "stars": "☠",
        "weight": 0.5
      }
    },
    "baseTraits": [
      {
        "id": "HERCULEAN",
        "label": "괴력",
        "isPositive": true,
        "statMods": {
          "strength": 5
        },
        "foodConsumptionMult": 1.2,
        "conflictsWith": [
          "WEAKLING"
        ],
        "description": "힘 +5 · 식량소비 +20%",
        "rarity": "EPIC"
      },
      {
        "id": "WEAKLING",
        "label": "허약함",
        "isPositive": false,
        "statMods": {
          "strength": -4
        },
        "healthLossMult": 1.2,
        "conflictsWith": [
          "HERCULEAN"
        ],
        "description": "힘 -4 · 피해 +20%",
        "rarity": "FLAW"
      },
      {
        "id": "NIMBLE_HANDS",
        "label": "신들린 손재주",
        "isPositive": true,
        "statMods": {
          "dexterity": 5
        },
        "discoveryBonus": 0.3,
        "conflictsWith": [
          "CLUMSY"
        ],
        "description": "솜씨 +5 · 조합 +30%",
        "rarity": "EPIC"
      },
      {
        "id": "CLUMSY",
        "label": "둔한 손",
        "isPositive": false,
        "statMods": {
          "dexterity": -4
        },
        "craftSpeedMult": 0.85,
        "conflictsWith": [
          "NIMBLE_HANDS"
        ],
        "description": "솜씨 -4 · 제작 -15%",
        "rarity": "FLAW"
      },
      {
        "id": "SILVER_TONGUE",
        "label": "달변가",
        "isPositive": true,
        "statMods": {
          "charisma": 5
        },
        "relationshipGainMult": 1.35,
        "conflictsWith": [
          "LONER"
        ],
        "description": "매력 +5 · 관계 +35%",
        "rarity": "EPIC"
      },
      {
        "id": "LONER",
        "label": "외톨이",
        "isPositive": false,
        "statMods": {
          "charisma": -4
        },
        "relationshipGainMult": 0.7,
        "conflictsWith": [
          "SILVER_TONGUE",
          "PHILANDERER"
        ],
        "description": "매력 -4 · 관계 -30%",
        "rarity": "FLAW"
      },
      {
        "id": "IRON_MIND",
        "label": "강철 정신",
        "isPositive": true,
        "statMods": {
          "willpower": 5
        },
        "stressGainMult": 0.75,
        "conflictsWith": [
          "FRAGILE_MIND"
        ],
        "description": "정신력 +5 · 스트레스 -25%",
        "rarity": "LEGENDARY"
      },
      {
        "id": "FRAGILE_MIND",
        "label": "유리 멘탈",
        "isPositive": false,
        "statMods": {
          "willpower": -4
        },
        "stressGainMult": 1.3,
        "conflictsWith": [
          "IRON_MIND"
        ],
        "description": "정신력 -4 · 스트레스 +30%",
        "rarity": "FLAW"
      },
      {
        "id": "SOCIABLE",
        "label": "붙임성",
        "isPositive": true,
        "statMods": {
          "charisma": 3
        },
        "sameRoleRelationshipMult": 1.5,
        "conflictsWith": [
          "HOSTILE"
        ],
        "description": "매력 +3 · 협업관계 +50%",
        "rarity": "RARE"
      },
      {
        "id": "HOSTILE",
        "label": "시비조",
        "isPositive": false,
        "statMods": {
          "strength": 2,
          "charisma": -3
        },
        "conflictChanceBonus": 0.2,
        "conflictsWith": [
          "SOCIABLE"
        ],
        "description": "힘 +2 · 매력 -3 · 반목 +20%",
        "rarity": "FLAW"
      },
      {
        "id": "GLUTTON",
        "label": "대식가",
        "isPositive": false,
        "statMods": {
          "strength": 2
        },
        "foodConsumptionMult": 1.4,
        "conflictsWith": [
          "ASCETIC"
        ],
        "description": "힘 +2 · 식량소비 +40%",
        "rarity": "FLAW"
      },
      {
        "id": "ASCETIC",
        "label": "금욕가",
        "isPositive": true,
        "statMods": {
          "willpower": 2
        },
        "foodConsumptionMult": 0.75,
        "humanityLossMult": 0.75,
        "conflictsWith": [
          "GLUTTON",
          "PHILANDERER"
        ],
        "description": "정신력 +2 · 식량소비 -25% · 인간성보호",
        "rarity": "RARE"
      },
      {
        "id": "ZEALOT",
        "label": "광신도",
        "isPositive": true,
        "faithBonus": 20,
        "overridePenaltyMult": 0.65,
        "conflictsWith": [
          "SKEPTIC"
        ],
        "description": "신앙 +20 · 번복반발 -35%",
        "rarity": "LEGENDARY"
      },
      {
        "id": "SKEPTIC",
        "label": "회의론자",
        "isPositive": false,
        "faithBonus": -18,
        "overrideStressMult": 1.4,
        "discoveryBonus": 0.15,
        "conflictsWith": [
          "ZEALOT"
        ],
        "description": "신앙 -18 · 번복스트레스 +40% · 조합 +15%",
        "rarity": "FLAW"
      },
      {
        "id": "INVENTIVE",
        "label": "기발함",
        "isPositive": true,
        "statMods": {
          "dexterity": 3,
          "willpower": 1
        },
        "discoveryBonus": 0.45,
        "conflictsWith": [],
        "description": "솜씨 +3 · 정신력 +1 · 조합 +45%",
        "rarity": "EPIC"
      },
      {
        "id": "BRAWLER",
        "label": "싸움꾼",
        "isPositive": true,
        "statMods": {
          "strength": 4,
          "charisma": -2
        },
        "combatMult": 1.25,
        "conflictsWith": [],
        "description": "힘 +4 · 매력 -2 · 전투 +25%",
        "rarity": "EPIC"
      },
      {
        "id": "EMPATH",
        "label": "공감가",
        "isPositive": true,
        "statMods": {
          "charisma": 3,
          "willpower": 2
        },
        "funeralStressMult": 0.75,
        "cannibalismStressMult": 1.35,
        "conflictsWith": [
          "COLD_BLOODED"
        ],
        "description": "매력 +3 · 정신력 +2 · 장례스트레스 -25%",
        "rarity": "RARE"
      },
      {
        "id": "COLD_BLOODED",
        "label": "냉혈한",
        "isPositive": false,
        "statMods": {
          "willpower": 3,
          "charisma": -2
        },
        "funeralStressMult": 0.5,
        "relationshipGainMult": 0.85,
        "conflictsWith": [
          "EMPATH"
        ],
        "description": "정신력 +3 · 매력 -2 · 장례스트레스 -50%",
        "rarity": "FLAW"
      },
      {
        "id": "WORKAHOLIC",
        "label": "일벌레",
        "isPositive": true,
        "statMods": {
          "dexterity": 2,
          "strength": 1
        },
        "workMult": 1.15,
        "fatigueGainMult": 1.2,
        "conflictsWith": [],
        "description": "솜씨 +2 · 힘 +1 · 작업 +15% · 피로 +20%",
        "rarity": "RARE"
      },
      {
        "id": "SWIFT_FOOT",
        "label": "날쌘돌이",
        "isPositive": true,
        "statMods": {
          "dexterity": 3
        },
        "fatigueGainMult": 0.8,
        "gatherMult": 1.15,
        "conflictsWith": [],
        "description": "솜씨 +3 · 채집 +15% · 피로 -20%",
        "rarity": "RARE"
      },
      {
        "id": "PHILANDERER",
        "label": "바람둥이",
        "isPositive": true,
        "statMods": {
          "charisma": 4
        },
        "oppositeSexRelMult": 1.45,
        "sameSexRelPenalty": -2.2,
        "affinityGainMult": 1.65,
        "birthCooldownMult": 0.55,
        "maxOpenSpousesBonus": 1,
        "jealousyStressMult": 1.6,
        "opposesMonogamy": true,
        "conflictsWith": [
          "ASCETIC",
          "LONER"
        ],
        "description": "매력 +4 · 출산 +65% · 치정 +60%",
        "rarity": "EPIC"
      },
      {
        "id": "IMMUNE",
        "label": "강인한 면역",
        "isPositive": true,
        "immunityBonus": 0.25,
        "conflictsWith": [],
        "description": "면역 +25%",
        "rarity": "MYTHIC"
      },
      {
        "id": "AGITATOR",
        "label": "선동가",
        "isPositive": false,
        "isAbnormal": true,
        "castawayOnly": true,
        "agitationBonusStress": 5,
        "conflictsWith": [
          "CONFORMIST"
        ],
        "description": "선동스트레스 +5",
        "rarity": "CURSE"
      },
      {
        "id": "CULT_PROPHET",
        "label": "사이비 교주",
        "isPositive": false,
        "isAbnormal": true,
        "castawayOnly": true,
        "faithDailyDelta": -2,
        "conflictsWith": [
          "ZEALOT"
        ],
        "description": "일일신앙 -2",
        "rarity": "CURSE"
      },
      {
        "id": "ONE_ARMED",
        "label": "외팔이",
        "isPositive": false,
        "isAbnormal": true,
        "castawayOnly": true,
        "statMods": {
          "strength": -3,
          "dexterity": -4,
          "willpower": 3
        },
        "workMult": 0.62,
        "combatMult": 0.65,
        "fatigueGainMult": 1.25,
        "conflictsWith": [],
        "description": "힘 -3 · 솜씨 -4 · 정신력 +3 · 작업 -38% · 전투 -35%",
        "rarity": "CURSE"
      },
      {
        "id": "DOOMSDAY_HERALD",
        "label": "종말 예언자",
        "isPositive": false,
        "isAbnormal": true,
        "castawayOnly": true,
        "overrideStressMult": 1.35,
        "conflictsWith": [],
        "description": "번복스트레스 +35%",
        "rarity": "CURSE"
      }
    ]
  },
  "genetics": {
    "candidateCount": 4,
    "maxSelectable": 4,
    "inheritanceChanceBySource": {
      "BOTH": 1,
      "RECOVERED_PARENT": 1,
      "PARENT_A": 0.8,
      "PARENT_B": 0.8,
      "MUTATION": 0.6
    },
    "positiveTraitIds": [
      "HERCULEAN",
      "NIMBLE_HANDS",
      "SILVER_TONGUE",
      "IRON_MIND",
      "SOCIABLE",
      "ASCETIC",
      "ZEALOT",
      "INVENTIVE",
      "BRAWLER",
      "EMPATH",
      "WORKAHOLIC",
      "SWIFT_FOOT",
      "PHILANDERER",
      "IMMUNE"
    ],
    "greedRiskCurve": [
      {
        "count": 0,
        "sideEffectChance": 0,
        "severity": "NONE",
        "maxSideEffects": 0
      },
      {
        "count": 1,
        "sideEffectChance": 0.12,
        "severity": "MILD",
        "maxSideEffects": 1
      },
      {
        "count": 2,
        "sideEffectChance": 0.4,
        "severity": "MODERATE",
        "maxSideEffects": 1
      },
      {
        "count": 3,
        "sideEffectChance": 0.78,
        "severity": "SEVERE",
        "maxSideEffects": 2
      },
      {
        "count": 4,
        "sideEffectChance": 0.98,
        "severity": "CRITICAL",
        "maxSideEffects": 2
      }
    ],
    "sideEffectTraits": [
      {
        "id": "FRAIL",
        "label": "허약체질",
        "severity": "MILD",
        "healthLossMult": 1.3,
        "statMods": {
          "strength": -3
        },
        "description": "힘 -3 · 피해 +30%",
        "rarity": "CURSE"
      },
      {
        "id": "PARANOID",
        "label": "편집증",
        "severity": "MODERATE",
        "faithDailyDelta": -1.5,
        "stressGainMult": 1.25,
        "description": "일일신앙 -1.5 · 스트레스 +25%",
        "rarity": "CURSE"
      },
      {
        "id": "VIOLENT",
        "label": "폭력적 선동가",
        "severity": "SEVERE",
        "statMods": {
          "strength": 3,
          "charisma": -4
        },
        "agitationBonusStress": 3,
        "description": "힘 +3 · 매력 -4 · 선동 +3",
        "rarity": "CURSE"
      },
      {
        "id": "EXTREME_REBEL",
        "label": "극단적 반골",
        "severity": "CRITICAL",
        "overrideStressMult": 1.8,
        "faithBonus": -18,
        "description": "신앙 -18 · 번복스트레스 +80%",
        "rarity": "CURSE"
      },
      {
        "id": "PREMATURE_AGING",
        "label": "조기 노화",
        "severity": "SEVERE",
        "elderAgeOffset": -10,
        "maxAgeOffset": -15,
        "description": "수명 -15년",
        "rarity": "CURSE"
      },
      {
        "id": "GLUTTONOUS",
        "label": "탐식증",
        "severity": "MILD",
        "foodConsumptionMult": 1.5,
        "description": "식량소비 +50%",
        "rarity": "CURSE"
      },
      {
        "id": "FRAGILE_PSYCHE",
        "label": "정신 붕괴 취약",
        "severity": "MODERATE",
        "statMods": {
          "willpower": -4
        },
        "stressGainMult": 1.35,
        "description": "정신력 -4 · 스트레스 +35%",
        "rarity": "CURSE"
      },
      {
        "id": "FERAL_INSTINCT",
        "label": "야수 본능",
        "severity": "CRITICAL",
        "humanityLossMult": 1.5,
        "description": "인간성손실 +50%",
        "rarity": "CURSE"
      },
      {
        "id": "TIGER_SCAR",
        "label": "호랑이 발톱 흉터",
        "statMods": {
          "strength": -2,
          "willpower": 2
        },
        "combatMult": 0.85,
        "description": "힘 -2 · 정신력 +2 · 전투 -15%",
        "rarity": "CURSE"
      }
    ]
  },
  "godPowers": {
    "BLESS_HARVEST": {
      "id": "BLESS_HARVEST",
      "label": "풍요의 축복",
      "cost": 18,
      "cooldownDays": 5,
      "durationDays": 3,
      "yieldMult": 1.5,
      "instantFood": 12,
      "instantWater": 10,
      "faithBonus": 6,
      "stressDelta": -6,
      "description": "3일간 채집량 +50%, 즉시 식량 +12/물 +10, 신뢰도 +6, 스트레스 -6"
    },
    "CALM_SPIRITS": {
      "id": "CALM_SPIRITS",
      "label": "안식의 속삭임",
      "cost": 20,
      "cooldownDays": 6,
      "stressDelta": -20,
      "faithBonus": 10,
      "humanityGain": 6,
      "rebellionRelief": 1,
      "description": "전 주민 스트레스 -20, 신뢰도 +10, 인간성 +6, 태업/선동 1단계 진정"
    },
    "MIRACLE_PROGRESS": {
      "id": "MIRACLE_PROGRESS",
      "label": "영감의 기적",
      "cost": 25,
      "cooldownDays": 7,
      "techWorkBonus": 28,
      "campfireBonus": 20,
      "faithBonus": 4,
      "stressDelta": 0,
      "description": "우선 노선 작업량 +28, 모닥불 +20, 전 주민 신뢰도 +4"
    }
  },
  "regimes": {
    "DEMOCRACY": {
      "id": "DEMOCRACY",
      "label": "민주주의",
      "description": "성인·노인 전 주민 1인 1표 다수결. 소수파 반발은 낮지만 신의 번복에 크게 반발합니다.",
      "voteIntervalDays": 4,
      "minorityStressMult": 0.75,
      "overridePenaltyMult": 1.25,
      "workSpeedMult": 0.95,
      "dailyNonLeaderStress": 0,
      "leaderVoteWeightMode": "EQUAL",
      "leaderVoteWeightBase": 1,
      "representativeCount": 0,
      "electionIntervalDays": 0,
      "leaderOverrideExtraStress": 0,
      "leaderOverrideExtraFaithLoss": 0,
      "repOverrideExtraFaithLoss": 0,
      "leaderCharismaBonus": 0,
      "repCharismaBonus": 0
    },
    "AUTOCRACY": {
      "id": "AUTOCRACY",
      "label": "독재",
      "description": "AI 독재자(최고 힘×0.6+매력×0.4)가 절대 표결권을 행사합니다. 속도는 빠르나 반발과 충돌 위험이 큽니다.",
      "voteIntervalDays": 3,
      "minorityStressMult": 1.4,
      "overridePenaltyMult": 1.1,
      "workSpeedMult": 1.2,
      "dailyNonLeaderStress": 1.2,
      "leaderVoteWeightMode": "AUTOCRAT",
      "leaderVoteWeightBase": 5,
      "leaderVoteLivingMult": 1.5,
      "representativeCount": 0,
      "electionIntervalDays": 0,
      "leaderOverrideExtraStress": 18,
      "leaderOverrideExtraFaithLoss": 20,
      "repOverrideExtraFaithLoss": 0,
      "leaderCharismaBonus": 5,
      "repCharismaBonus": 0
    },
    "REPUBLIC": {
      "id": "REPUBLIC",
      "label": "공화정",
      "description": "대표자 3인(매력+정신력 상위, 12일 주기 재선)이 각 3표로 합의합니다. 속도와 안정의 균형을 제공합니다.",
      "voteIntervalDays": 4,
      "minorityStressMult": 1,
      "overridePenaltyMult": 1,
      "workSpeedMult": 1.08,
      "dailyNonLeaderStress": 0.3,
      "leaderVoteWeightMode": "REPRESENTATIVES",
      "leaderVoteWeightBase": 3,
      "representativeCount": 3,
      "electionIntervalDays": 12,
      "leaderOverrideExtraStress": 0,
      "leaderOverrideExtraFaithLoss": 0,
      "repOverrideExtraFaithLoss": 16,
      "leaderCharismaBonus": 0,
      "repCharismaBonus": 2
    }
  },
  "votingRules": {
    "firstVoteDay": 3,
    "overrideBaseFaithLoss": 16,
    "overrideBaseStressGain": 14,
    "overrideSupporterFaithGain": 5,
    "overrideSupporterStressRelief": 4,
    "minorityBaseStressGain": 6,
    "tyrannyWindowDays": 10,
    "tyrannyStackThreshold": 2,
    "tyrannyExtraStressPerStack": 4,
    "tyrannyExtraFaithLossPerStack": 4,
    "agendaCooldownDays": 16,
    "repeatPenaltyWeight": 0.2,
    "monogamyRejectCooldownDays": 28,
    "unilateralMajorityStress": 6,
    "unilateralMajorityFaithLoss": 5
  },
  "civilizationStages": {
    "SURVIVAL_DAWN": {
      "id": "SURVIVAL_DAWN",
      "label": "표류 초기 (생존 확보기)",
      "minDay": 1,
      "minTechStage": 0,
      "conflictIntensityMult": 0.35,
      "factionSplitEnabled": false,
      "unlocksZones": [
        "COAST",
        "FOREST"
      ],
      "setsMainCampZone": "COAST",
      "theme": "난파 해변 생존기 — 당장 살아남는 것이 최우선이라 정치·파벌 갈등이 억제되고 연대가 우선됩니다.",
      "agendaIds": [
        "agenda_campfire_duty",
        "agenda_food_ration",
        "agenda_water_source",
        "agenda_emergency_hunt",
        "agenda_medical_herbs"
      ]
    },
    "SETTLEMENT_FORK": {
      "id": "SETTLEMENT_FORK",
      "label": "기반 구축기 (노선 분기기)",
      "minDay": 18,
      "earliestDay": 15,
      "minTechStage": 1,
      "conflictIntensityMult": 1,
      "factionSplitEnabled": true,
      "unlocksZones": [
        "PLAZA",
        "HIGHLAND"
      ],
      "setsMainCampZone": "PLAZA",
      "theme": "먹고살 만해진 기반 구축기 — 기초 생존이 안정되고 내륙 거점이 개간되면서 정치·이념·분배·관계·거점 등 다층적 갈등이 본격화됩니다.",
      "agendaIds": [
        "agenda_branch_priority",
        "agenda_logging_expedition",
        "agenda_quarry_expansion",
        "agenda_craft_workshop",
        "agenda_sacred_ritual"
      ]
    },
    "FACTION_ERA": {
      "id": "FACTION_ERA",
      "label": "세력화·갈등기",
      "minDay": 32,
      "earliestDay": 26,
      "minTechStage": 2,
      "conflictIntensityMult": 1.35,
      "factionSplitEnabled": true,
      "unlocksZones": [
        "HIDEOUT"
      ],
      "setsMainCampZone": "PLAZA",
      "theme": "세력화·갈등기 — 정치·파벌 대립이 심화되어 외곽 은신처에 레지스탕스가 집결하고 무장이 시작됩니다.",
      "agendaIds": [
        "agenda_weapon_policy",
        "agenda_dissident_response",
        "agenda_exile_agitator",
        "agenda_raft_requisition",
        "agenda_palace_tax"
      ]
    },
    "CLIMAX_ORDER": {
      "id": "CLIMAX_ORDER",
      "label": "격변기 (최종 결전)",
      "minDay": 48,
      "earliestDay": 40,
      "minTechStage": 3,
      "conflictIntensityMult": 1.65,
      "factionSplitEnabled": true,
      "unlocksZones": [
        "HIDEOUT"
      ],
      "setsMainCampZone": "PLAZA",
      "theme": "격변기 — 체제 위기, 계엄, 전면전 또는 최종 탈출/왕궁 완공을 향한 극한 대립.",
      "agendaIds": [
        "agenda_regime_reform",
        "agenda_martial_law",
        "agenda_final_mobilization"
      ]
    },
    "FUNERAL_EVENT": {
      "id": "FUNERAL_EVENT",
      "label": "장례 특수 이벤트",
      "eventTriggered": true,
      "agendaIds": [
        "agenda_funeral_rite",
        "agenda_funeral_cannibalism"
      ]
    }
  },
  "agendas": [
    {
      "id": "agenda_campfire_duty",
      "stageGroup": "SURVIVAL_DAWN",
      "title": "야간 모닥불 당번 배정",
      "category": "SURVIVAL",
      "controversy": 0.65,
      "description": "밤새 모닥불을 지킬 당번 방식을 결정합니다.",
      "options": [
        {
          "id": "all_rotate",
          "label": "전원 순환 당번",
          "description": "모닥불을 안정적으로 유지하지만 피로가 약간 쌓입니다.",
          "effects": {
            "campfire": 35,
            "wood": -6,
            "allStress": 3,
            "allFatigue": 6
          },
          "ideologyBias": {
            "CONFORMIST": 3,
            "SURVIVALIST": 2,
            "ESCAPIST": 0,
            "SETTLER": 1,
            "REBELLIOUS": -1
          }
        },
        {
          "id": "minimal_fire",
          "label": "장작 절약 축소 운영",
          "description": "목재를 아끼지만 야간 한기 위험이 커집니다.",
          "effects": {
            "wood": 10,
            "campfire": -15,
            "allStress": -2,
            "allHealth": -2
          },
          "ideologyBias": {
            "CONFORMIST": -1,
            "SURVIVALIST": -2,
            "ESCAPIST": 2,
            "SETTLER": 1,
            "REBELLIOUS": 2
          }
        }
      ]
    },
    {
      "id": "agenda_food_ration",
      "stageGroup": "SURVIVAL_DAWN",
      "title": "식량 배급제 개편",
      "category": "SURVIVAL",
      "controversy": 0.85,
      "description": "식량 분배 기준을 두고 주민들이 대립합니다.",
      "options": [
        {
          "id": "equal_ration",
          "label": "균등 배급",
          "description": "신뢰도와 결속을 지키지만 비축 식량이 줄어듭니다.",
          "effects": {
            "food": -10,
            "allStress": -6,
            "allFaith": 4
          },
          "ideologyBias": {
            "CONFORMIST": 2,
            "SURVIVALIST": 1,
            "ESCAPIST": 0,
            "SETTLER": 2,
            "REBELLIOUS": 1
          }
        },
        {
          "id": "strict_ration",
          "label": "작업자 우선 절약 배급",
          "description": "식량을 비축하지만 반발과 스트레스가 상승합니다.",
          "effects": {
            "food": 14,
            "allStress": 8,
            "allFaith": -5
          },
          "ideologyBias": {
            "CONFORMIST": 0,
            "SURVIVALIST": 3,
            "ESCAPIST": 2,
            "SETTLER": -1,
            "REBELLIOUS": -2
          }
        }
      ]
    },
    {
      "id": "agenda_water_source",
      "stageGroup": "SURVIVAL_DAWN",
      "title": "식수원 확장 공사",
      "category": "SURVIVAL",
      "controversy": 0.6,
      "description": "안정적 담수 확보를 위해 어디에 투자할지 논의합니다.",
      "options": [
        {
          "id": "build_cistern",
          "label": "돌 수조 설치",
          "description": "석재와 목재를 들여 물을 대량 확보하고 스트레스를 낮춥니다.",
          "effects": {
            "stone": -8,
            "wood": -6,
            "water": 28,
            "allStress": -3
          },
          "ideologyBias": {
            "CONFORMIST": 1,
            "SURVIVALIST": 2,
            "ESCAPIST": -1,
            "SETTLER": 3,
            "REBELLIOUS": 0
          }
        },
        {
          "id": "rain_tarp",
          "label": "간이 빗물 천막",
          "description": "자원을 절약해 소량의 물을 확보합니다.",
          "effects": {
            "wood": -3,
            "fiber": -2,
            "water": 14,
            "allFaith": 1
          },
          "ideologyBias": {
            "CONFORMIST": 0,
            "SURVIVALIST": 1,
            "ESCAPIST": 2,
            "SETTLER": -1,
            "REBELLIOUS": 1
          }
        }
      ]
    },
    {
      "id": "agenda_emergency_hunt",
      "stageGroup": "SURVIVAL_DAWN",
      "title": "야생 멧돼지 몰이사냥",
      "category": "SURVIVAL",
      "controversy": 0.65,
      "description": "식량과 가죽 비축을 위해 위험한 사냥대를 편성할지 결정합니다.",
      "options": [
        {
          "id": "organize_hunt",
          "label": "사냥대 출동",
          "description": "식량과 가죽을 크게 얻지만 체력과 피로 소모가 발생합니다.",
          "effects": {
            "food": 28,
            "hide": 4,
            "allFatigue": 8,
            "allHealth": -4
          },
          "ideologyBias": {
            "CONFORMIST": 0,
            "SURVIVALIST": 4,
            "ESCAPIST": 1,
            "SETTLER": 1,
            "REBELLIOUS": 1
          }
        },
        {
          "id": "focus_fishing",
          "label": "해안 낚시 집중",
          "description": "안전하게 식량과 물을 소량 확보합니다.",
          "effects": {
            "food": 12,
            "water": 6,
            "allStress": -3
          },
          "ideologyBias": {
            "CONFORMIST": 2,
            "SURVIVALIST": 1,
            "ESCAPIST": 2,
            "SETTLER": 0,
            "REBELLIOUS": 0
          }
        }
      ]
    },
    {
      "id": "agenda_medical_herbs",
      "stageGroup": "SURVIVAL_DAWN",
      "title": "약초 재배 및 휴식일 선포",
      "category": "SURVIVAL",
      "controversy": 0.55,
      "description": "지친 주민들을 위해 휴식일과 약초 채집을 선포할지 논의합니다.",
      "options": [
        {
          "id": "declare_rest",
          "label": "약초 치료 및 휴식일",
          "description": "체력·피로·스트레스를 회복하고 약초를 얻습니다.",
          "effects": {
            "water": -6,
            "herb": 4,
            "allHealth": 12,
            "allFatigue": -18,
            "allStress": -10
          },
          "ideologyBias": {
            "CONFORMIST": 2,
            "SURVIVALIST": 2,
            "ESCAPIST": 1,
            "SETTLER": 1,
            "REBELLIOUS": 1
          }
        },
        {
          "id": "keep_working",
          "label": "작업 강행",
          "description": "우선 노선 공정이 전진하지만 피로와 스트레스가 증가합니다.",
          "effects": {
            "priorityWork": 12,
            "allFatigue": 8,
            "allStress": 6
          },
          "ideologyBias": {
            "CONFORMIST": 0,
            "SURVIVALIST": 1,
            "ESCAPIST": 2,
            "SETTLER": 2,
            "REBELLIOUS": -2
          }
        }
      ]
    },
    {
      "id": "agenda_branch_priority",
      "stageGroup": "SETTLEMENT_FORK",
      "title": "문명의 방향: 탈출 vs 정착",
      "category": "TECH_BRANCH",
      "controversy": 1.15,
      "description": "섬의 역량을 뗏목 탈출과 왕궁 정착 중 어디에 집중할지 결정합니다.",
      "options": [
        {
          "id": "prioritize_raft",
          "label": "뗏목 탈출 최우선",
          "description": "탈출파가 환호하며 뗏목 공정이 빨라지지만 정착파가 반발합니다.",
          "effects": {
            "priorityBranch": "RAFT",
            "raftWork": 18,
            "factionShift": {
              "ESCAPIST": 1
            },
            "settlerStress": 8,
            "escapistFaith": 6
          },
          "ideologyBias": {
            "CONFORMIST": 0,
            "SURVIVALIST": 1,
            "ESCAPIST": 5,
            "SETTLER": -3,
            "REBELLIOUS": 1
          }
        },
        {
          "id": "prioritize_palace",
          "label": "왕궁 정착 최우선",
          "description": "정착파가 환호하며 왕궁 공정이 빨라지지만 탈출파가 반발합니다.",
          "effects": {
            "priorityBranch": "PALACE",
            "palaceWork": 18,
            "factionShift": {
              "SETTLER": 1
            },
            "escapistStress": 8,
            "settlerFaith": 6
          },
          "ideologyBias": {
            "CONFORMIST": 1,
            "SURVIVALIST": 0,
            "ESCAPIST": -3,
            "SETTLER": 5,
            "REBELLIOUS": -1
          }
        }
      ]
    },
    {
      "id": "agenda_logging_expedition",
      "stageGroup": "SETTLEMENT_FORK",
      "title": "원시림 대규모 벌목",
      "category": "TECH_BRANCH",
      "controversy": 0.7,
      "description": "깊은 숲으로 들어가 목재와 덩굴을 대량 확보할지 결정합니다.",
      "options": [
        {
          "id": "deep_cut",
          "label": "집중 벌목 강행",
          "description": "목재·덩굴과 뗏목 작업을 얻지만 피로가 쌓입니다.",
          "effects": {
            "wood": 26,
            "fiber": 6,
            "raftWork": 8,
            "allFatigue": 10,
            "allStress": 4
          },
          "ideologyBias": {
            "CONFORMIST": 0,
            "SURVIVALIST": 2,
            "ESCAPIST": 3,
            "SETTLER": 0,
            "REBELLIOUS": -1
          }
        },
        {
          "id": "safe_trim",
          "label": "안전 구역 채집",
          "description": "피로를 줄이고 식량도 챙기지만 목재량이 적습니다.",
          "effects": {
            "wood": 10,
            "food": 8,
            "allFatigue": -4,
            "allStress": -2
          },
          "ideologyBias": {
            "CONFORMIST": 2,
            "SURVIVALIST": 1,
            "ESCAPIST": -1,
            "SETTLER": 2,
            "REBELLIOUS": 1
          }
        }
      ]
    },
    {
      "id": "agenda_quarry_expansion",
      "stageGroup": "SETTLEMENT_FORK",
      "title": "고지대 채석장 확장",
      "category": "TECH_BRANCH",
      "controversy": 0.7,
      "description": "석재 수급을 위해 고지대 채석 규모를 정합니다.",
      "options": [
        {
          "id": "expand_quarry",
          "label": "대규모 채석 개방",
          "description": "석재와 왕궁 작업량을 늘리지만 피로와 스트레스가 증가합니다.",
          "effects": {
            "stone": 24,
            "palaceWork": 8,
            "allFatigue": 10,
            "allStress": 4
          },
          "ideologyBias": {
            "CONFORMIST": 1,
            "SURVIVALIST": 0,
            "ESCAPIST": -1,
            "SETTLER": 3,
            "REBELLIOUS": -1
          }
        },
        {
          "id": "steady_quarry",
          "label": "소규모 유지 채석",
          "description": "안전하게 소량의 석재와 물을 확보합니다.",
          "effects": {
            "stone": 9,
            "water": 8,
            "allStress": -3
          },
          "ideologyBias": {
            "CONFORMIST": 2,
            "SURVIVALIST": 2,
            "ESCAPIST": 2,
            "SETTLER": -1,
            "REBELLIOUS": 1
          }
        }
      ]
    },
    {
      "id": "agenda_craft_workshop",
      "stageGroup": "SETTLEMENT_FORK",
      "title": "공동 공방 및 조합 장려",
      "category": "CRAFTING",
      "controversy": 0.6,
      "description": "도구와 조합법 연구에 인력과 재료를 투자할지 결정합니다.",
      "options": [
        {
          "id": "open_workshop",
          "label": "공동 공방 개설",
          "description": "섬유·가죽을 투입해 조합법 발견 기회를 높이고 사기를 올립니다.",
          "effects": {
            "wood": -6,
            "fiber": 8,
            "hide": 4,
            "craftDiscoveryBoost": 0.25,
            "allFaith": 4,
            "allStress": -3
          },
          "ideologyBias": {
            "CONFORMIST": 1,
            "SURVIVALIST": 2,
            "ESCAPIST": 2,
            "SETTLER": 3,
            "REBELLIOUS": 1
          }
        },
        {
          "id": "individual_craft",
          "label": "각자 자율 제작",
          "description": "목재를 아끼며 소규모 제작만 이어갑니다.",
          "effects": {
            "wood": 6,
            "fiber": 3,
            "allStress": -1
          },
          "ideologyBias": {
            "CONFORMIST": 0,
            "SURVIVALIST": 1,
            "ESCAPIST": 1,
            "SETTLER": -1,
            "REBELLIOUS": 2
          }
        }
      ]
    },
    {
      "id": "agenda_sacred_ritual",
      "stageGroup": "SETTLEMENT_FORK",
      "title": "섬의 신에게 바치는 의식",
      "category": "POLITICS",
      "controversy": 0.75,
      "description": "공동체 결속을 위한 신앙 의식 개최 여부를 투표합니다.",
      "options": [
        {
          "id": "hold_ritual",
          "label": "성대한 봉헌 의식",
          "description": "식량을 바쳐 신앙과 권능, 인간성을 회복합니다.",
          "effects": {
            "food": -10,
            "campfire": 15,
            "divinePower": 22,
            "allFaith": 10,
            "allStress": -8,
            "allHumanity": 5
          },
          "ideologyBias": {
            "CONFORMIST": 4,
            "SURVIVALIST": 0,
            "ESCAPIST": 0,
            "SETTLER": 2,
            "REBELLIOUS": -3
          }
        },
        {
          "id": "skip_ritual",
          "label": "실용 우선 (의식 생략)",
          "description": "자원을 아끼지만 신앙이 약간 떨어집니다.",
          "effects": {
            "wood": 6,
            "food": 6,
            "allFaith": -5,
            "allStress": 2
          },
          "ideologyBias": {
            "CONFORMIST": -2,
            "SURVIVALIST": 3,
            "ESCAPIST": 2,
            "SETTLER": 0,
            "REBELLIOUS": 3
          }
        }
      ]
    },
    {
      "id": "agenda_weapon_policy",
      "stageGroup": "FACTION_ERA",
      "title": "무기 제작 허가 안건",
      "category": "ORDER",
      "controversy": 1.1,
      "description": "내부 갈등과 짐승화 위험에 대비해 무기를 제작할지 결정합니다.",
      "options": [
        {
          "id": "forge_weapons",
          "label": "무기 제작 허가",
          "description": "무기를 확보하지만 불신과 긴장이 고조됩니다.",
          "effects": {
            "wood": -8,
            "stone": -6,
            "weapons": 3,
            "allStress": 8,
            "allFaith": -3
          },
          "ideologyBias": {
            "CONFORMIST": -1,
            "SURVIVALIST": 2,
            "ESCAPIST": -1,
            "SETTLER": 2,
            "REBELLIOUS": 3
          }
        },
        {
          "id": "ban_weapons",
          "label": "무기 제작 금지",
          "description": "평화와 신뢰도, 인간성을 높이지만 무장 대비가 약해집니다.",
          "effects": {
            "allStress": -6,
            "allFaith": 6,
            "allHumanity": 3
          },
          "ideologyBias": {
            "CONFORMIST": 3,
            "SURVIVALIST": 0,
            "ESCAPIST": 2,
            "SETTLER": 1,
            "REBELLIOUS": -2
          }
        }
      ]
    },
    {
      "id": "agenda_dissident_response",
      "stageGroup": "FACTION_ERA",
      "title": "불만 세력 대응책",
      "category": "FACTION",
      "controversy": 1.05,
      "description": "태업과 선동이 확산되는 불만 세력에 대한 대응 방침을 정합니다.",
      "options": [
        {
          "id": "appease_dissidents",
          "label": "유화책 (배급 확대·중재)",
          "description": "식량을 소모해 불만과 스트레스를 크게 가라앉힙니다.",
          "effects": {
            "food": -12,
            "water": -8,
            "allStress": -14,
            "allFaith": 8,
            "allHumanity": 4,
            "rebellionRelief": 1
          },
          "ideologyBias": {
            "CONFORMIST": 2,
            "SURVIVALIST": 1,
            "ESCAPIST": 2,
            "SETTLER": 1,
            "REBELLIOUS": 3
          }
        },
        {
          "id": "crackdown_dissidents",
          "label": "강경 진압·감시 강화",
          "description": "무기를 확보하지만 반항 세력의 분노가 폭발할 수 있습니다.",
          "effects": {
            "weapons": 1,
            "rebelStress": 14,
            "rebelFaith": -10,
            "loyalistFaith": 6,
            "allStress": 4,
            "allHumanity": -3
          },
          "ideologyBias": {
            "CONFORMIST": 1,
            "SURVIVALIST": 1,
            "ESCAPIST": -1,
            "SETTLER": 2,
            "REBELLIOUS": -4
          }
        }
      ]
    },
    {
      "id": "agenda_exile_agitator",
      "stageGroup": "FACTION_ERA",
      "title": "선동자 추방 표결",
      "category": "FACTION",
      "controversy": 1.25,
      "description": "가장 불만이 높은 주민 1인을 외곽으로 추방할지 논의합니다.",
      "options": [
        {
          "id": "exile_top_rebel",
          "label": "주동자 추방 집행",
          "description": "광장은 일시 안정되나 추방자가 레지스탕스로 전향합니다.",
          "effects": {
            "exileTopAgitator": true,
            "allStress": -6,
            "allFaith": -8,
            "allHumanity": -4
          },
          "ideologyBias": {
            "CONFORMIST": 2,
            "SURVIVALIST": 1,
            "ESCAPIST": 0,
            "SETTLER": 2,
            "REBELLIOUS": -4
          }
        },
        {
          "id": "grant_pardon",
          "label": "사면 및 공동 책임",
          "description": "신앙과 인간성을 지키지만 불만이 남을 수 있습니다.",
          "effects": {
            "allFaith": 7,
            "allStress": 4,
            "allHumanity": 4
          },
          "ideologyBias": {
            "CONFORMIST": 1,
            "SURVIVALIST": 0,
            "ESCAPIST": 1,
            "SETTLER": 0,
            "REBELLIOUS": 4
          }
        }
      ]
    },
    {
      "id": "agenda_raft_requisition",
      "stageGroup": "FACTION_ERA",
      "title": "뗏목 자재 징발령",
      "category": "TECH_BRANCH",
      "controversy": 1.05,
      "description": "해안 조선소를 위해 공용 목재와 식량을 징발할지 투표합니다.",
      "options": [
        {
          "id": "approve_raft_req",
          "label": "징발 승인 (탈출 가속)",
          "description": "뗏목 공정이 크게 진전되지만 정착파가 반발합니다.",
          "effects": {
            "wood": -12,
            "food": -8,
            "raftWork": 26,
            "settlerStress": 10,
            "escapistFaith": 6
          },
          "ideologyBias": {
            "CONFORMIST": -1,
            "SURVIVALIST": 0,
            "ESCAPIST": 5,
            "SETTLER": -3,
            "REBELLIOUS": 0
          }
        },
        {
          "id": "reject_raft_req",
          "label": "징발 거부 (비축 유지)",
          "description": "생존 자원을 지키지만 탈출파의 불만이 쌓입니다.",
          "effects": {
            "food": 6,
            "wood": 6,
            "escapistStress": 8,
            "settlerFaith": 4
          },
          "ideologyBias": {
            "CONFORMIST": 2,
            "SURVIVALIST": 3,
            "ESCAPIST": -3,
            "SETTLER": 2,
            "REBELLIOUS": 1
          }
        }
      ]
    },
    {
      "id": "agenda_palace_tax",
      "stageGroup": "FACTION_ERA",
      "title": "왕궁 건축 공물제",
      "category": "TECH_BRANCH",
      "controversy": 1.05,
      "description": "고지대 왕궁 건설을 위해 전 주민에게 공물을 부과할지 정합니다.",
      "options": [
        {
          "id": "enact_tax",
          "label": "공물제 시행 (왕궁 가속)",
          "description": "왕궁 공정이 크게 진전되지만 탈출파와 반항층이 반발합니다.",
          "effects": {
            "stone": -10,
            "wood": -8,
            "palaceWork": 26,
            "escapistStress": 10,
            "settlerFaith": 6
          },
          "ideologyBias": {
            "CONFORMIST": 1,
            "SURVIVALIST": -1,
            "ESCAPIST": -3,
            "SETTLER": 5,
            "REBELLIOUS": -3
          }
        },
        {
          "id": "cancel_tax",
          "label": "공물 철회 (자율 분담)",
          "description": "전원의 스트레스가 내려가지만 정착파가 실망합니다.",
          "effects": {
            "allStress": -6,
            "settlerStress": 6,
            "escapistFaith": 4
          },
          "ideologyBias": {
            "CONFORMIST": 1,
            "SURVIVALIST": 2,
            "ESCAPIST": 3,
            "SETTLER": -2,
            "REBELLIOUS": 3
          }
        }
      ]
    },
    {
      "id": "agenda_regime_reform",
      "stageGroup": "CLIMAX_ORDER",
      "title": "정치 체제 개편 국민투표",
      "category": "POLITICS",
      "controversy": 1.2,
      "description": "누적된 갈등 속에서 섬의 통치 체제를 개편할지 결정합니다.",
      "options": [
        {
          "id": "shift_democracy",
          "label": "민주주의로 전환",
          "description": "모든 성인이 평등한 1표를 행사해 소수파 불만을 줄입니다.",
          "effects": {
            "setRegime": "DEMOCRACY",
            "allStress": -8,
            "allFaith": 6
          },
          "ideologyBias": {
            "CONFORMIST": 1,
            "SURVIVALIST": 1,
            "ESCAPIST": 2,
            "SETTLER": -1,
            "REBELLIOUS": 3
          }
        },
        {
          "id": "shift_republic",
          "label": "공화정으로 전환",
          "description": "대표자 합의제로 효율과 안정의 균형을 도모합니다.",
          "effects": {
            "setRegime": "REPUBLIC",
            "allStress": -4,
            "allFaith": 4
          },
          "ideologyBias": {
            "CONFORMIST": 3,
            "SURVIVALIST": 2,
            "ESCAPIST": 1,
            "SETTLER": 2,
            "REBELLIOUS": 0
          }
        },
        {
          "id": "shift_autocracy",
          "label": "독재 체제 선포",
          "description": "지도자 중심으로 속도를 높이지만 반발 위험이 급증합니다.",
          "effects": {
            "setRegime": "AUTOCRACY",
            "allStress": 10,
            "allFaith": -8
          },
          "ideologyBias": {
            "CONFORMIST": 0,
            "SURVIVALIST": 1,
            "ESCAPIST": -1,
            "SETTLER": 3,
            "REBELLIOUS": -4
          }
        }
      ]
    },
    {
      "id": "agenda_martial_law",
      "stageGroup": "CLIMAX_ORDER",
      "title": "비상 계엄 선포 vs 자치 합의",
      "category": "ORDER",
      "controversy": 1.3,
      "description": "섬의 혼란이 극에 달했습니다. 무력 통제와 자치 합의 중 택합니다.",
      "options": [
        {
          "id": "declare_martial_law",
          "label": "비상 계엄 선포",
          "description": "무기와 작업 강제를 얻지만 반발과 인간성 하락이 큽니다.",
          "effects": {
            "weapons": 2,
            "priorityWork": 20,
            "allStress": 12,
            "allFaith": -8,
            "allHumanity": -6
          },
          "ideologyBias": {
            "CONFORMIST": 1,
            "SURVIVALIST": 1,
            "ESCAPIST": -1,
            "SETTLER": 3,
            "REBELLIOUS": -5
          }
        },
        {
          "id": "community_accord",
          "label": "대타협 자치 합의",
          "description": "스트레스와 반란을 크게 완화하지만 자원을 소모합니다.",
          "effects": {
            "food": -10,
            "water": -10,
            "allStress": -16,
            "allFaith": 10,
            "allHumanity": 6,
            "rebellionRelief": 1
          },
          "ideologyBias": {
            "CONFORMIST": 3,
            "SURVIVALIST": 2,
            "ESCAPIST": 2,
            "SETTLER": 1,
            "REBELLIOUS": 3
          }
        }
      ]
    },
    {
      "id": "agenda_final_mobilization",
      "stageGroup": "CLIMAX_ORDER",
      "title": "최후의 총동원령",
      "category": "TECH_BRANCH",
      "controversy": 1.15,
      "description": "탈출 또는 왕궁 완공을 앞두고 전 주민을 총동원할지 투표합니다.",
      "options": [
        {
          "id": "total_mobilization",
          "label": "총동원령 발동",
          "description": "우선 노선 공정이 폭발적으로 진행되지만 큰 피로와 스트레스가 따릅니다.",
          "effects": {
            "priorityWork": 35,
            "allFatigue": 18,
            "allStress": 10
          },
          "ideologyBias": {
            "CONFORMIST": 1,
            "SURVIVALIST": 0,
            "ESCAPIST": 3,
            "SETTLER": 3,
            "REBELLIOUS": -3
          }
        },
        {
          "id": "measured_push",
          "label": "지속 가능한 추진",
          "description": "속도는 완만하지만 체력과 결속을 보존합니다.",
          "effects": {
            "priorityWork": 12,
            "allHealth": 6,
            "allStress": -6,
            "allFaith": 4
          },
          "ideologyBias": {
            "CONFORMIST": 2,
            "SURVIVALIST": 3,
            "ESCAPIST": 1,
            "SETTLER": 1,
            "REBELLIOUS": 2
          }
        }
      ]
    },
    {
      "id": "agenda_monogamy_law",
      "stageGroup": "SETTLEMENT_FORK",
      "title": "일부일처제 제정 안건",
      "category": "ORDER",
      "controversy": 1.05,
      "description": "다중 연애와 치정 다툼이 번지고 있습니다. 혼인 규범을 정합니다.",
      "options": [
        {
          "id": "enact_monogamy",
          "label": "일부일처제 제정",
          "description": "1인 1배우자 규범을 세우고 질서를 바로잡습니다. 기존 다중 배우자는 가장 깊은 1명만 남깁니다.",
          "effects": {
            "setMarriageLaw": "MONOGAMY",
            "allHumanity": 5,
            "allFaith": 5,
            "allStress": -6
          },
          "ideologyBias": {
            "CONFORMIST": 4,
            "SURVIVALIST": 1,
            "ESCAPIST": 0,
            "SETTLER": 3,
            "REBELLIOUS": -3
          }
        },
        {
          "id": "keep_open_union",
          "label": "자유연애 유지",
          "description": "개인의 선택을 막지 않지만 질투와 갈등이 계속됩니다.",
          "effects": {
            "setMarriageLaw": "OPEN",
            "allStress": 4,
            "loyalistFaith": -4
          },
          "ideologyBias": {
            "CONFORMIST": -3,
            "SURVIVALIST": 1,
            "ESCAPIST": 1,
            "SETTLER": -1,
            "REBELLIOUS": 4
          }
        }
      ]
    },
    {
      "id": "agenda_funeral_rite",
      "stageGroup": "FUNERAL_EVENT",
      "title": "동료의 장례 방식 결정",
      "category": "FUNERAL",
      "controversy": 0.9,
      "description": "모든 생존자가 하던 일을 멈추고 광장에 모였습니다. 고인을 어떻게 보내드릴지 결정합니다.",
      "options": [
        {
          "id": "formal_burial",
          "label": "정중한 매장",
          "description": "목재를 들여 예를 갖춥니다. 스트레스가 적고 인간성과 신앙이 오릅니다.",
          "effects": {
            "wood": -6,
            "allStress": 4,
            "allHumanity": 4,
            "allFaith": 5
          },
          "ideologyBias": {
            "CONFORMIST": 4,
            "SURVIVALIST": 0,
            "ESCAPIST": 1,
            "SETTLER": 3,
            "REBELLIOUS": 0
          }
        },
        {
          "id": "quick_cremation",
          "label": "간소 화장",
          "description": "모닥불에 화장을 치릅니다. 자원은 아끼나 슬픔이 더 남습니다.",
          "effects": {
            "campfire": 10,
            "allStress": 10,
            "allHumanity": 0,
            "allFaith": 0
          },
          "ideologyBias": {
            "CONFORMIST": 1,
            "SURVIVALIST": 3,
            "ESCAPIST": 2,
            "SETTLER": 0,
            "REBELLIOUS": 1
          }
        },
        {
          "id": "abandon_body",
          "label": "시신 유기",
          "description": "자원을 쓰지 않지만 집단 트라우마와 인간성 붕괴가 발생합니다.",
          "effects": {
            "allStress": 18,
            "allHumanity": -8,
            "allFaith": -8
          },
          "ideologyBias": {
            "CONFORMIST": -4,
            "SURVIVALIST": 1,
            "ESCAPIST": -1,
            "SETTLER": -2,
            "REBELLIOUS": 2
          }
        }
      ]
    },
    {
      "id": "agenda_funeral_cannibalism",
      "stageGroup": "FUNERAL_EVENT",
      "title": "금기의 장례: 식인 의제",
      "category": "FUNERAL",
      "controversy": 1.6,
      "description": "굶주림에 지친 생존자가 5명 이상입니다. 절망 속에서 금기를 깰지 논의합니다.",
      "options": [
        {
          "id": "enact_cannibalism",
          "label": "금기를 깨고 식량 확보 (식인)",
          "description": "즉시 식량 +35 및 배고픔 대폭 해소. 단, 전 생존자 인간성 -30!",
          "effects": {
            "food": 35,
            "starvingHungerRelief": 45,
            "allHumanity": -30,
            "allStress": 12,
            "allFaith": -10
          },
          "ideologyBias": {
            "CONFORMIST": -5,
            "SURVIVALIST": 3,
            "ESCAPIST": 0,
            "SETTLER": -2,
            "REBELLIOUS": 2
          }
        },
        {
          "id": "reject_and_bury",
          "label": "금기 수호 및 매장",
          "description": "목재를 들여 인간으로서의 존엄을 지킵니다.",
          "effects": {
            "wood": -4,
            "allHumanity": 6,
            "allStress": 8,
            "allFaith": 6
          },
          "ideologyBias": {
            "CONFORMIST": 4,
            "SURVIVALIST": -1,
            "ESCAPIST": 1,
            "SETTLER": 2,
            "REBELLIOUS": -1
          }
        }
      ]
    },
    {
      "id": "agenda_tiger_hunt",
      "stageGroup": "SETTLEMENT_FORK",
      "title": "호랑이 출현: 전원 사냥 vs 은신",
      "category": "SURVIVAL",
      "controversy": 1.25,
      "description": "섬의 최상위 포식자가 거점을 위협합니다. 맞서 사냥할지, 거점에 숨어 지날지 결정합니다.",
      "options": [
        {
          "id": "hunt_together",
          "label": "전원 합동 사냥",
          "description": "부상·후유증·사망 위험을 감수하고 호랑이를 토벌해 큰 보상을 노립니다.",
          "effects": {
            "tigerHuntMode": "HUNT_TOGETHER",
            "allStress": 6
          },
          "ideologyBias": {
            "SETTLER": 3,
            "SURVIVALIST": 1,
            "CONFORMIST": 1,
            "ESCAPIST": -2,
            "REBELLIOUS": 2
          }
        },
        {
          "id": "hide_in_camp",
          "label": "거점 은신 방어",
          "description": "모닥불 주변에 숨어 희생을 줄이지만 비축 자원 손실과 공포가 따릅니다.",
          "effects": {
            "tigerHuntMode": "HIDE",
            "allStress": 4,
            "allFaith": -4
          },
          "ideologyBias": {
            "ESCAPIST": 3,
            "CONFORMIST": 2,
            "SURVIVALIST": 1,
            "SETTLER": -2,
            "REBELLIOUS": -2
          }
        }
      ]
    },
    {
      "id": "agenda_defector_return",
      "title": "독립 부족 귀순자 수용 여부",
      "description": "독립 레지스탕스 부족에서 반발해 돌아온 이탈자가 우리 부족 복귀를 요청합니다.",
      "category": "FACTION",
      "minStage": "SURVIVAL_DAWN",
      "isSpecialEvent": true,
      "controversy": 1,
      "options": [
        {
          "id": "accept_defector",
          "label": "수용 — 부족으로 다시 받아들인다",
          "description": "귀순자를 우리 부족 일원으로 복귀시키고 반란 이력을 사면합니다.",
          "ideologyBias": {
            "SURVIVALIST": 2,
            "CONFORMIST": 1,
            "ESCAPIST": 1,
            "SETTLER": 1,
            "REBELLIOUS": 2
          },
          "effects": {}
        },
        {
          "id": "reject_defector",
          "label": "거부 — 배신자는 돌려보낸다",
          "description": "귀순 요청을 거부하고 동굴 부족으로 되돌려보냅니다.",
          "ideologyBias": {
            "SURVIVALIST": 0,
            "CONFORMIST": 1,
            "ESCAPIST": 0,
            "SETTLER": 1,
            "REBELLIOUS": -1
          },
          "effects": {}
        }
      ]
    },
    {
      "id": "agenda_new_era_regime",
      "stageGroup": "CLIMAX_ORDER",
      "title": "새 시대의 체제 선포",
      "category": "POLITICS",
      "controversy": 1,
      "description": "새로운 시대를 열 통치 체제를 선포합니다. 기존 체제에 익숙한 주민들의 반발이 따릅니다.",
      "options": [
        {
          "id": "declare_democracy",
          "label": "민주주의 선포",
          "description": "모든 성인이 평등한 1표를 행사해 소수파 반발을 줄입니다.",
          "effects": {
            "reformRegime": "DEMOCRACY",
            "allStress": -4,
            "allFaith": 4
          },
          "ideologyBias": {
            "CONFORMIST": 1,
            "SURVIVALIST": 1,
            "ESCAPIST": 2,
            "SETTLER": -1,
            "REBELLIOUS": 3
          }
        },
        {
          "id": "declare_republic",
          "label": "공화정 선포",
          "description": "대표자 합의로 안정과 추진력의 균형을 잡습니다.",
          "effects": {
            "reformRegime": "REPUBLIC",
            "allStress": -2,
            "allFaith": 2
          },
          "ideologyBias": {
            "CONFORMIST": 3,
            "SURVIVALIST": 2,
            "ESCAPIST": 1,
            "SETTLER": 2,
            "REBELLIOUS": 0
          }
        },
        {
          "id": "declare_autocracy",
          "label": "독재 체제 선포",
          "description": "한 사람의 강력한 의지로 이끌지만 반발 위험이 높아집니다.",
          "effects": {
            "reformRegime": "AUTOCRACY",
            "allStress": 8,
            "allFaith": -6
          },
          "ideologyBias": {
            "CONFORMIST": 0,
            "SURVIVALIST": 1,
            "ESCAPIST": -1,
            "SETTLER": 3,
            "REBELLIOUS": -4
          }
        }
      ]
    },
    {
      "id": "agenda_rebel_diplomacy",
      "stageGroup": "FACTION_ERA",
      "title": "독립 레지스탕스 부족 대응",
      "category": "FACTION",
      "controversy": 1.25,
      "description": "가면과 창으로 무장해 떨어져 나간 독립 부족을 어떻게 대할지 결정합니다.",
      "options": [
        {
          "id": "propose_truce_trade",
          "label": "불가침·물자 거래 제안",
          "description": "목재를 건네고 식량을 교환하며 충돌을 늦춥니다.",
          "effects": {
            "rebelDiplomacy": "TRADE",
            "allStress": -5,
            "allFaith": -2
          },
          "ideologyBias": {
            "CONFORMIST": 2,
            "ESCAPIST": 2,
            "SURVIVALIST": 2,
            "SETTLER": -2,
            "REBELLIOUS": 1
          }
        },
        {
          "id": "prepare_defense",
          "label": "경계 강화·무장 대비",
          "description": "불가침을 유지하고 보안관과 무기를 준비해 방어 태세를 갖춥니다.",
          "effects": {
            "rebelDiplomacy": "TRUCE",
            "weapons": 2,
            "allStress": 3
          },
          "ideologyBias": {
            "SURVIVALIST": 2,
            "CONFORMIST": 1,
            "SETTLER": 2,
            "ESCAPIST": 0,
            "REBELLIOUS": -1
          }
        },
        {
          "id": "declare_war",
          "label": "선제 토벌 선언",
          "description": "독립 부족과의 전면전에 돌입합니다.",
          "effects": {
            "rebelDiplomacy": "WAR",
            "allStress": 10,
            "allHumanity": -4
          },
          "ideologyBias": {
            "SETTLER": 3,
            "REBELLIOUS": 2,
            "SURVIVALIST": -1,
            "ESCAPIST": -2,
            "CONFORMIST": -1
          }
        }
      ]
    },
    {
      "id": "agenda_castaway_policy",
      "stageGroup": "SETTLEMENT_FORK",
      "title": "표류자 수용 정책",
      "category": "POLITICS",
      "controversy": 1.2,
      "description": "외부 표류자에 대한 불신이 커졌습니다. 해안을 봉쇄할지, 수용을 유지할지 결정합니다.",
      "options": [
        {
          "id": "reject_castaways",
          "label": "해안 봉쇄 · 표류자 거절",
          "description": "외부인 수용을 중단하고 질서를 다집니다. 주민들이 더 보수화되지만 쫓겨난 이들이 반란군에 합류할 수 있습니다.",
          "effects": {
            "setCastawayPolicy": "CLOSED",
            "allIdeologyDelta": 14,
            "allHumanity": -6,
            "settlerStress": -5,
            "escapistStress": 6
          },
          "ideologyBias": {
            "SETTLER": 4,
            "CONFORMIST": 2,
            "SURVIVALIST": 2,
            "ESCAPIST": -3,
            "REBELLIOUS": -2
          }
        },
        {
          "id": "accept_castaways",
          "label": "표류자 수용 유지",
          "description": "표류자를 계속 받아들입니다. 사회가 더 개방적·진보적으로 변하지만 보수파의 불안이 커집니다.",
          "effects": {
            "setCastawayPolicy": "OPEN",
            "castawayRepDelta": 15,
            "allIdeologyDelta": -8,
            "allHumanity": 4,
            "settlerStress": 5
          },
          "ideologyBias": {
            "ESCAPIST": 4,
            "REBELLIOUS": 2,
            "CONFORMIST": 0,
            "SURVIVALIST": -1,
            "SETTLER": -3
          }
        }
      ]
    }
  ],
  "techTrees": {
    "RAFT": {
      "id": "RAFT",
      "label": "뗏목 노선 (탈출)",
      "zone": "COAST",
      "ending": "ENDING_RAFT_ESCAPE",
      "stages": [
        {
          "stage": 1,
          "name": "밧줄과 기초 공구",
          "cost": {
            "wood": 25,
            "fiber": 10
          },
          "workRequired": 40,
          "requiredAgendaId": null,
          "requiredOptionId": null,
          "requiredAgendaLabel": null,
          "effects": {
            "gatherBonus": 0.1
          },
          "description": "질긴 덩굴 밧줄과 기초 작업 공구를 제작합니다."
        },
        {
          "stage": 2,
          "name": "원목 집하 및 선체 골조",
          "cost": {
            "wood": 45,
            "stone": 15
          },
          "workRequired": 65,
          "requiredAgendaId": "agenda_branch_priority",
          "requiredOptionId": "prioritize_raft",
          "requiredAgendaLabel": "문명의 방향: 뗏목 탈출 최우선",
          "effects": {
            "settlerStress": 8
          },
          "description": "해안가에 대형 통나무 선체 골조를 조립합니다. (정착파 반발)"
        },
        {
          "stage": 3,
          "name": "대형 돛과 항해 식량 비축",
          "cost": {
            "wood": 40,
            "food": 35,
            "water": 25
          },
          "workRequired": 80,
          "requiredAgendaId": "agenda_raft_requisition",
          "requiredOptionId": null,
          "requiredAgendaLabel": "뗏목 자재 징발령 발안",
          "effects": {
            "sabotageRisk": 0.15,
            "settlerStress": 10
          },
          "description": "원양 항해를 위한 돛과 보존 식량·식수를 준비합니다."
        },
        {
          "stage": 4,
          "name": "대형 뗏목 진수",
          "cost": {
            "wood": 50,
            "food": 30,
            "water": 30
          },
          "workRequired": 95,
          "requiredAgendaId": "agenda_final_mobilization",
          "requiredOptionId": null,
          "requiredAgendaLabel": "최후의 총동원령 발안",
          "effects": {
            "ending": "ENDING_RAFT_ESCAPE"
          },
          "description": "대형 뗏목을 완성해 무인도를 탈출합니다."
        }
      ]
    },
    "PALACE": {
      "id": "PALACE",
      "label": "왕궁 노선 (정착)",
      "zone": "HIGHLAND",
      "ending": "ENDING_PALACE_SETTLEMENT",
      "stages": [
        {
          "stage": 1,
          "name": "통나무 울타리와 거처 보강",
          "cost": {
            "wood": 25,
            "fiber": 8
          },
          "workRequired": 40,
          "requiredAgendaId": null,
          "requiredOptionId": null,
          "requiredAgendaLabel": null,
          "effects": {
            "gatherBonus": 0.1
          },
          "description": "목재와 덩굴로 견고한 임시 거처와 울타리를 구축합니다."
        },
        {
          "stage": 2,
          "name": "석재 방벽과 계단식 농장",
          "cost": {
            "wood": 30,
            "stone": 60
          },
          "workRequired": 90,
          "requiredAgendaId": "agenda_branch_priority",
          "requiredOptionId": "prioritize_palace",
          "requiredAgendaLabel": "문명의 방향: 왕궁 정착 최우선",
          "effects": {
            "foodWaterBonus": 0.25,
            "defenseBonus": 0.2,
            "escapistStress": 14,
            "rebelStress": 10
          },
          "description": "식량·식수 생산성과 방어력이 오르지만 탈출파가 반발합니다."
        },
        {
          "stage": 3,
          "name": "권위의 홀과 섬의 법전",
          "cost": {
            "wood": 40,
            "stone": 75
          },
          "workRequired": 115,
          "requiredAgendaId": "agenda_palace_tax",
          "requiredOptionId": null,
          "requiredAgendaLabel": "왕궁 건축 공물제 발안",
          "effects": {
            "loyalistFaith": 10,
            "escapistDailyStress": 3,
            "rebelDailyStress": 3,
            "escapistStress": 10
          },
          "description": "질서와 권위가 확립되지만 탈출·반항 세력의 긴장이 커집니다."
        },
        {
          "stage": 4,
          "name": "무인도 왕궁 완공",
          "cost": {
            "wood": 55,
            "stone": 95,
            "food": 35
          },
          "workRequired": 135,
          "requiredAgendaId": "agenda_final_mobilization",
          "requiredOptionId": null,
          "requiredAgendaLabel": "최후의 총동원령 발안",
          "effects": {
            "ending": "ENDING_PALACE_SETTLEMENT"
          },
          "description": "영구 문명 거점인 왕궁을 완공합니다."
        }
      ]
    }
  },
  "factions": {
    "LOYALIST": {
      "label": "추종자",
      "color": "#4ea8de",
      "description": "신의 질서와 현 체제를 신뢰합니다."
    },
    "NEUTRAL": {
      "label": "중립",
      "color": "#adb5bd",
      "description": "생존과 안정을 우선하며 상황에 따라 기울어집니다."
    },
    "ESCAPIST": {
      "label": "탈출파",
      "color": "#f4a261",
      "description": "뗏목을 타고 섬을 떠나길 원합니다."
    },
    "SETTLER": {
      "label": "정착파",
      "color": "#2a9d8f",
      "description": "왕궁을 세워 섬에 문명을 정착시키려 합니다."
    },
    "RESISTANCE": {
      "label": "레지스탕스",
      "color": "#e63946",
      "description": "신과 체제를 거부하며 외곽 은신처에 집결합니다."
    }
  },
  "rebellion": {
    "sabotageStressThreshold": 55,
    "sabotageFaithThreshold": 35,
    "sabotageWorkMult": 0.5,
    "calmStressThreshold": 40,
    "calmFaithThreshold": 48,
    "agitationStressThreshold": 70,
    "agitationFaithThreshold": 25,
    "agitationDaysRequired": 2,
    "agitationSpreadCount": 2,
    "agitationSpreadStress": 4,
    "agitationSpreadFaithLoss": 3,
    "resistanceStressThreshold": 82,
    "resistanceFaithThreshold": 18,
    "resistanceWeaponProgressPerDay": 0.5,
    "resistanceWeaponBonusCost": 1,
    "civilWarMinRebels": 3,
    "civilWarRebelRatio": 0.3,
    "civilWarMinWeapons": 2,
    "civilWarFallbackDays": 4,
    "skirmishLoyalistWeaponBonus": 8,
    "skirmishRebelWeaponBonus": 8,
    "skirmishBaseDamage": 24,
    "skirmishDayEscalation": 3,
    "skirmishCounterMult": 0.22,
    "skirmishMinDaysForRout": 5,
    "skirmishMaxDaysForRout": 8,
    "skirmishLoyalistStressLoss": 2,
    "skirmishDefeatFaithLoss": 6,
    "collapseLowFaithThreshold": 10,
    "collapseLowFaithDays": 3,
    "minSurvivorsForGame": 2,
    "loyaltyPromoteFaith": 68,
    "loyaltyPromoteStress": 35
  },
  "zones": {
    "COAST": {
      "id": "COAST",
      "label": "난파 해변 / 초기 캠프 → 조선소",
      "x": 100,
      "y": 820,
      "width": 760,
      "height": 520,
      "anchorX": 480,
      "anchorY": 1080,
      "unlockStage": "SURVIVAL_DAWN",
      "fogInitially": false,
      "description": "생존자 10명이 불시착해 첫 모닥불과 임시 캠프를 꾸리는 해변. 후반에는 뗏목 조선소로 진화합니다."
    },
    "FOREST": {
      "id": "FOREST",
      "label": "원시림 / 자원지",
      "x": 140,
      "y": 140,
      "width": 820,
      "height": 580,
      "anchorX": 550,
      "anchorY": 430,
      "unlockStage": "SURVIVAL_DAWN",
      "fogInitially": false,
      "description": "식량, 목재, 덩굴, 약초를 채집하는 울창한 숲"
    },
    "PLAZA": {
      "id": "PLAZA",
      "label": "내륙 개간지 / 중앙 광장",
      "x": 960,
      "y": 440,
      "width": 720,
      "height": 520,
      "anchorX": 1320,
      "anchorY": 700,
      "unlockStage": "SETTLEMENT_FORK",
      "fogInitially": true,
      "description": "기반 구축기(2단계)에 개간되어 큰 모닥불, 식수대, 공동 공방, 의제 회의장 및 장례 집결지로 발전합니다."
    },
    "HIGHLAND": {
      "id": "HIGHLAND",
      "label": "고지대 / 왕궁 터",
      "x": 1740,
      "y": 120,
      "width": 720,
      "height": 560,
      "anchorX": 2100,
      "anchorY": 400,
      "unlockStage": "SETTLEMENT_FORK",
      "fogInitially": true,
      "description": "석재 채굴과 왕궁 건설이 이뤄지는 고지대"
    },
    "HIDEOUT": {
      "id": "HIDEOUT",
      "label": "외곽 절벽 / 은신처",
      "x": 1760,
      "y": 840,
      "width": 700,
      "height": 500,
      "anchorX": 2110,
      "anchorY": 1090,
      "unlockStage": "FACTION_ERA",
      "fogInitially": true,
      "description": "레지스탕스와 추방자가 집결하는 어두운 절벽 은신처"
    }
  },
  "dialogueTemplates": {
    "monologue": {
      "hungry": {
        "M": [
          "젠장, 배가 고파서 손에 힘이 안 들어가는군.",
          "속이 텅 비었어. 고기든 열매든 먹어야지.",
          "이러다 굶어 쓰러지겠군... 식량이 어디 있나?"
        ],
        "F": [
          "휴... 배가 너무 고파서 어지럽잖아.",
          "속이 쓰려... 뭐라도 좀 먹고 싶어.",
          "이대로 굶다간 정말 쓰러질 것 같아..."
        ]
      },
      "thirst": {
        "M": [
          "목이 타들어 가는군. 물부터 찾아야겠다.",
          "어이, 입술이 다 갈라졌어. 식수가 급하군.",
          "이 더위에 물 없이 버티긴 무리지."
        ],
        "F": [
          "아... 목이 너무 말라서 말도 잘 안 나와.",
          "시원한 물 한 모금만 마시면 살 것 같아...",
          "식수부터 챙겨야겠어, 입술이 다 텄잖아."
        ]
      },
      "cold": {
        "M": [
          "불씨가 죽었군... 뼛속까지 시리다.",
          "젠장, 바람이 너무 차갑잖아. 불을 지펴야지.",
          "몸이 굳기 전에 모닥불을 살려야 한다."
        ],
        "F": [
          "으으... 너무 추워. 모닥불이 꺼졌나 봐.",
          "손끝이 다 얼었어... 불 좀 다시 지펴줘.",
          "이 추위는 정말 버티기 힘드네..."
        ]
      },
      "rest": {
        "M": [
          "좀 꺾이겠군... 잠깐 숨 돌리고 가자고.",
          "뼈가 쑤시는군. 잠시 눈 좀 붙여야겠다.",
          "무리하면 쓰러져. 잠깐 쉬어두자."
        ],
        "F": [
          "휴... 너무 지쳤어. 잠깐만 쉴래.",
          "온몸이 나른하네... 조금만 누워 있어야겠어.",
          "무리하다 쓰러질 것 같아, 숨 좀 돌릴게."
        ]
      },
      "hurt": {
        "M": [
          "크윽... 상처가 꽤 아프군. 쉬어야겠어.",
          "몸 상태가 영 아니야. 잠깐 물러서자고.",
          "피가 덜 멎었군... 무리하지 않는 게 낫겠어."
        ],
        "F": [
          "아... 몸이 너무 안 좋아. 조금 쉬어야겠어.",
          "여기저기 쑤셔서 움직이기가 힘드네...",
          "괜찮은 줄 알았는데 꽤 아픈가 봐..."
        ]
      },
      "critical": {
        "M": [
          "젠장... 정신이 아득해지는군. 누가 좀...",
          "이대로 끝낼 순 없다... 손 좀 빌려줘.",
          "앞이 흐려지는군... 버텨야 한다..."
        ],
        "F": [
          "힘이 다 빠져... 누가 나 좀 도와줘...",
          "어지러워... 정신을 잃을 것 같아...",
          "무서워... 이대로 눈 감고 싶진 않아..."
        ]
      },
      "sick": {
        "M": [
          "열이 끓어오르는군... 빌어먹을 병이.",
          "기침이 안 멈춰. 옮기지 않게 조심해야겠군.",
          "몸에 기운이 싹 빠졌어... 약초가 필요한데."
        ],
        "F": [
          "으... 온몸이 불덩이 같아. 열이 안 내려...",
          "자꾸 기침이 나네... 다른 사람한테 옮으면 어쩌지.",
          "약초라도 좀 있었으면 좋겠어..."
        ]
      },
      "quarantine": {
        "M": [
          "여기에 갇혀 있어야 한다니, 답답해 죽겠군.",
          "남들을 위해서라지만... 이 고독은 지독하군.",
          "얼른 나아서 이 구역을 나가야지."
        ],
        "F": [
          "혼자 떨어져 있으려니 너무 외롭잖아...",
          "모두를 위한 거라지만 솔직히 좀 서럽네.",
          "빨리 괜찮아져서 다들 얼굴 보고 싶어."
        ]
      },
      "forage": {
        "M": [
          "먹을 만한 게 있는지 숲을 뒤져보지.",
          "배를 채우려면 직접 뛰는 수밖에 없군.",
          "열매든 뿌리든 뭐라도 건져오겠다."
        ],
        "F": [
          "먹거리부터 찾아봐야겠어, 배고프잖아.",
          "숲에 잘 익은 열매가 남아 있을지 모르겠네.",
          "다들 굶기 전에 조금이라도 구해와야지."
        ]
      },
      "water": {
        "M": [
          "마실 물부터 길어와야겠군.",
          "갈증은 못 참지. 샘으로 가보자고.",
          "물통을 채워와야 하루를 버티지."
        ],
        "F": [
          "목이 타네... 물부터 떠와야겠어.",
          "깨끗한 물이 남아 있었으면 좋겠어.",
          "얼른 물 길어와서 한 모금 마셔야지."
        ]
      },
      "craft": {
        "M": [
          "이 재료면 쓸 만한 물건이 나오겠군.",
          "좋아, 새 조합법을 찾아냈다.",
          "투박해도 손에 딱 맞는 도구로군."
        ],
        "F": [
          "어머, 이렇게 엮으니 꽤 근사한 도구가 되네!",
          "새 조합법을 떠올렸어! 빨리 만들어볼래.",
          "손에 익으니까 만드는 게 재밌어지네."
        ]
      },
      "devout": {
        "M": [
          "하늘이 우리를 지켜보고 계신다는 걸 안다.",
          "이 불빛은 분명 신의 뜻일 거다.",
          "흔들리지 마라. 끝까지 버티면 길이 열린다."
        ],
        "F": [
          "하늘이 우리를 꼭 지켜주실 거야.",
          "따뜻한 불빛을 보니 신께 감사하게 되네.",
          "괜찮아, 분명 다 뜻이 있을 거야."
        ]
      },
      "doubt": {
        "M": [
          "하늘은 침묵하고, 피를 흘리는 건 우리뿐이군.",
          "정말 구원이라는 게 있긴 한 건가?",
          "이젠 누구의 명령도 곧이곧대로 믿기 어렵다."
        ],
        "F": [
          "정말 우리를 구해주시려는 걸까...?",
          "아무리 빌어도 달라지는 게 없잖아.",
          "솔직히 이제 누구 말도 믿기 어려워졌어."
        ]
      },
      "isolated_autocracy": {
        "M": [
          "독재자 놈 눈 밖에 났군... 아무도 내 편이 없다.",
          "입 다물고 살라고? 점점 숨이 막히는군.",
          "내 뜻을 알아주는 놈이 하나도 없군."
        ],
        "F": [
          "독재자 눈 밖에 났나 봐... 아무도 내 편이 없네.",
          "다들 눈치만 보느라 내 말은 듣지도 않아.",
          "이 섬에서 나 혼자 동떨어진 기분이야..."
        ]
      },
      "isolated_republic": {
        "M": [
          "의회 놈들은 우리 목소리를 들을 생각도 없군.",
          "표만 챙기면 다인가? 결국 힘없는 놈만 소외된다.",
          "이대로 계속 밀려날 순 없지."
        ],
        "F": [
          "의회는 우리 목소리를 전혀 듣지 않잖아...",
          "회의는 매번 하는데 왜 내 얘긴 빠져 있을까.",
          "자꾸 소외되는 기분이 들어서 서운하네."
        ]
      },
      "strike": {
        "M": [
          "젠장, 이럴 바엔 일손을 놓는 게 낫군.",
          "누구를 위해 뼈 빠지게 구르는 건지 모르겠어.",
          "오늘부로 난 못 해먹겠다."
        ],
        "F": [
          "이런 대접 받으면서까지 일하고 싶진 않아...",
          "진짜 못 살겠어, 잠깐 다 내려놓을래.",
          "아무리 애써도 돌아오는 게 없잖아."
        ]
      },
      "agitate": {
        "M": [
          "다들 정신 차려! 우린 지금 속고 있다고!",
          "이대로 침묵하면 다 같이 끌려갈 뿐이다!",
          "눈 뜨고 당하지만 말고 목소리를 내자고!"
        ],
        "F": [
          "다들 속고 있는 거야! 이제 눈 좀 떠봐!",
          "우리가 왜 계속 참기만 해야 해? 말도 안 돼!",
          "함께 목소리를 내야 바꿀 수 있어!"
        ]
      },
      "rebel_join": {
        "M": [
          "더는 못 참는다! 내 손으로 끝장을 보지",
          "한계를 넘었군. 이제 맞서 싸우겠다",
          "복종은 오늘로 끝이다! 각오해라"
        ],
        "F": [
          "더는 못 참겠어! 나도 맞설래",
          "이제 조용히 당하지만은 않을 거야",
          "끝까지 버티는 수밖에 없어, 가자"
        ]
      },
      "exile": {
        "M": [
          "날 쫓아낸 대가를 톡톡히 치르게 해주지.",
          "기억해둬라. 난 반드시 돌아온다.",
          "네놈들이 날 내몬 걸 후회하게 될 거다."
        ],
        "F": [
          "날 쫓아낸 걸 꼭 후회하게 해줄게.",
          "이렇게 내몬 사람들, 절대 잊지 않을 거야.",
          "두고 봐... 나도 그대로 있진 않을 테니까."
        ]
      },
      "monogamy_backlash": {
        "M": [
          "일부일처제라니, 사내를 가두는 법도 있나!",
          "제기랄, 사랑에 무슨 울타리를 친다는 건가.",
          "숨 막혀서 못 살겠군. 이 법은 인정 못 해."
        ],
        "F": [
          "일부일처제라니, 숨 막혀서 진짜 못 살겠어!",
          "마음이 가는 걸 어떻게 법으로 막아?",
          "이건 너무 답답하잖아... 절대 동의 못 해."
        ]
      },
      "feral": {
        "M": [
          "크르르... 고기... 내놔...!",
          "다 비켜! 내 먹잇감이다!",
          "규칙? 신? 그런 건 뜯어먹을 수 없지!"
        ],
        "F": [
          "흐르륵... 배고파... 내놔...!",
          "가까이 오지 마! 다 내 거야!",
          "규칙도 이름도 이제 다 필요 없어...!"
        ]
      }
    },
    "social": {
      "friendly": {
        "M": [
          "같이 구르니 한결 든든하군, 고맙다.",
          "어이, 잠깐 물 한 모금 나누자고.",
          "네 덕분에 오늘도 무사히 버텼어."
        ],
        "F": [
          "같이 일하니까 훨씬 든든하네!",
          "잠깐 쉬면서 물 한 모금 나눌래?",
          "너 덕분에 오늘도 힘낼 수 있었어."
        ]
      },
      "romance": {
        "M": [
          "이 섬에서 너와 함께라면 버틸 만하군.",
          "밤하늘 볼 때마다 네 생각부터 나더라.",
          "무슨 일이 있어도 내가 끝까지 지켜주마."
        ],
        "F": [
          "이 섬에서 너와 함께라면 괜찮을 것 같아.",
          "밤하늘 아래서 너랑 얘기하는 게 제일 좋아.",
          "우리, 끝까지 꼭 같이 살아남자."
        ]
      },
      "hostile": {
        "M": [
          "이봐, 자꾸 거슬리게 굴지 마라.",
          "네 방식으론 다 같이 뒈질 뿐이다.",
          "내 구역에서 당장 비켜라."
        ],
        "F": [
          "자꾸 거슬리게 굴지 좀 마!",
          "네 방식대로 하다간 다 같이 망하잖아.",
          "지금 내 앞에서 당장 떨어져줘."
        ]
      },
      "brawl": {
        "M": [
          "말로 해서 안 통하면 주먹으로 보여주지!",
          "네 헛소린 더 못 들어주겠군, 덤벼라!",
          "그 방식이 다 망친다고 몇 번을 말했냐!"
        ],
        "F": [
          "진짜 못 참아! 그만 좀 우기라고!",
          "네 방식대로 하다간 다 망해, 알아들어?",
          "내 말 무시한 거, 오늘 제대로 따질 거야!"
        ]
      },
      "jealous": {
        "M": [
          "쳇, 그 녀석이랑만 붙어 다니는군.",
          "이 섬에 도덕이란 게 있긴 한 건가?",
          "내 눈앞에서 그러는 건 좀 심하지 않나?"
        ],
        "F": [
          "그 사람이랑만 붙어 다니네... 좀 서운해.",
          "이 섬에 도덕이란 게 있긴 한 거야?",
          "도대체 누구 마음을 갖고 노는 거야!"
        ]
      },
      "affair": {
        "M": [
          "이봐, 다른 녀석한테 눈길 돌리지 마라!",
          "날 두고 딴살림이라도 차릴 셈인가?",
          "내 체면이 뭐가 되나! 똑바로 해라!"
        ],
        "F": [
          "다른 사람한테 눈길 주지 마! 진짜 화나.",
          "나 두고 대체 누구랑 그렇게 웃는 거야?",
          "이렇게 배신할 줄 몰랐어... 설명해봐!"
        ]
      },
      "funeral": {
        "M": [
          "편히 잠들어라... 네 몫까지 살아남으마.",
          "젠장, 다음은 누구 차례가 될지 모르겠군.",
          "불이 꺼지지 않게 우리가 지켜야 한다."
        ],
        "F": [
          "편히 잠들길... 절대 잊지 않을게.",
          "어떡해... 다음은 누구 차례일까...",
          "슬퍼도 불씨가 꺼지지 않게 지켜야겠지."
        ]
      },
      "combat_loyalist": {
        "M": [
          "반란군 놈들을 막아라! 물러서지 마라!",
          "질서를 지키는 게 우리가 사는 길이다!",
          "한 발짝도 들이지 못하게 막아!"
        ],
        "F": [
          "여기서 물러서면 다 무너져! 막아야 해!",
          "우린 섬의 질서를 지켜야 한다고!",
          "정신 차려! 절대 밀리지 말자!"
        ]
      },
      "combat_rebel": {
        "M": [
          "폭정을 끝장낼 때다! 돌격해라!",
          "우리 자유를 되찾겠다, 비켜라!",
          "이제 네놈들 밑에선 못 산다!"
        ],
        "F": [
          "폭정을 끝낼 거야! 더는 안 참아!",
          "우리 자유는 우리 손으로 되찾자!",
          "물러서지 마! 끝까지 싸워!"
        ]
      },
      "combat_hit": {
        "M": [
          "크윽... 제법이군, 하지만 포기 안 한다!",
          "젠장, 피가 나잖아! 지원이 필요해!",
          "이 정도 상처로 날 쓰러뜨릴 순 없다!"
        ],
        "F": [
          "으악... 아파! 그래도 포기 안 할 거야!",
          "어떡해... 상처가 깊어, 누가 좀 도와줘!",
          "아직 안 끝났어... 다시 일어설 거야!"
        ]
      },
      "sheriff_win": {
        "M": [
          "물러서라! 저 맹수는 내가 때려잡았다!",
          "보안관이 있는 한 누구도 못 건드린다!",
          "해치웠군. 다들 안심해도 좋다."
        ],
        "F": [
          "다들 물러서! 내가 저 맹수를 막아냈어!",
          "보안관이 여기 있는 한 걱정하지 마!",
          "후... 해치웠네. 다친 사람 없어?"
        ]
      },
      "sheriff_hurt": {
        "M": [
          "크윽... 놈이 생각보다 훨씬 거칠군!",
          "제기랄, 한 방 먹었군... 아직 버틸 만해!",
          "물러나지 않는다... 다시 맞붙자고!"
        ],
        "F": [
          "아윽... 놈이 너무 거칠잖아!",
          "잠깐, 꽤 세게 당했어... 숨 좀 고를게.",
          "무서워도 물러설 순 없어, 다시 막아야 해!"
        ]
      },
      "tough_win": {
        "M": [
          "비켜! 내가 직접 꺾어버렸다!",
          "이 정도 놈한테 질 내가 아니지!",
          "하! 다음엔 더 큰 놈이 와도 상대해주마."
        ],
        "F": [
          "비켜봐! 내가 직접 때려잡았어!",
          "우습게 보지 마, 나도 만만치 않다고!",
          "휴... 손이 떨리긴 해도 이겼잖아!"
        ]
      },
      "tough_hurt": {
        "M": [
          "으악...! 빌어먹을, 너무 깊게 물렸군...",
          "크윽... 이놈 힘 한번 지독하군...",
          "젠장, 다리가 풀리는군... 도와줘!"
        ],
        "F": [
          "으악...! 너무 깊게 물렸어... 아파...",
          "세상에... 피가 안 멈춰, 어떡해...",
          "무서워... 너무 크게 다친 것 같아..."
        ]
      },
      "succession_rival": {
        "M": [
          "이제 이 섬의 주인은 나다! 비켜라!",
          "세습 따윈 인정 못 한다, 내가 맡겠다!",
          "네놈이 왜 대표야? 내가 적임자다!"
        ],
        "F": [
          "이제 이 섬을 이끌 사람은 나야!",
          "세습이라니 말도 안 돼, 내가 맡을래!",
          "네가 왜 그 자리야? 내가 더 어울리잖아!"
        ]
      },
      "succession_heir": {
        "M": [
          "부모님의 뜻을 잇겠다! 반역자는 물러나라!",
          "이 자리는 내 피와 맹세로 지켜낸다!",
          "함부로 덤비지 마라, 내가 계승자다!"
        ],
        "F": [
          "부모님의 뜻을 꼭 잇겠어! 물러나!",
          "소중한 유산을 함부로 넘기지 않을 거야!",
          "흔들리지 않아. 내가 정당한 계승자잖아!"
        ]
      },
      "republic_rival": {
        "M": [
          "공화정 의석을 세습하다니! 공정한 선거를 치러라!",
          "이번 대표 자리는 내 몫이었다고!",
          "권력은 대물림하는 게 아니다, 다시 뽑자!"
        ],
        "F": [
          "의석을 세습하다니! 공정한 선거를 치러야지!",
          "이번 대표 자리는 내 몫이었잖아!",
          "이건 공화정이 아니야! 다시 투표하자!"
        ]
      }
    },
    "byDisposition": {
      "SURVIVALIST": {
        "M": [
          "정치 놀이 할 시간에 식량 하나라도 더 쌓자고.",
          "오늘 살아남아야 내일도 있는 법이다.",
          "허튼소린 집어치워. 물과 불이 먼저다."
        ],
        "F": [
          "말싸움할 시간에 식량부터 챙기자니까.",
          "오늘 무사히 버티는 게 제일 중요하잖아.",
          "배고프면 다 소용없어. 실속부터 챙겨야지."
        ]
      },
      "ESCAPIST": {
        "M": [
          "젠장, 저 수평선 너머로 당장 나가고 싶군.",
          "이 좁아터진 섬에 뼈를 묻을 순 없지.",
          "뗏목만 완성하면... 반드시 돌아간다."
        ],
        "F": [
          "휴... 저 바다 너머로 꼭 돌아가고 싶어.",
          "여기서 평생 살 생각은 조금도 없어.",
          "뗏목을 만들어서 얼른 탈출하자, 응?"
        ]
      },
      "SETTLER": {
        "M": [
          "어설픈 뗏목보단 든든한 거점을 세워야지.",
          "이 땅을 제대로 일구면 충분히 살 만한 곳이 된다.",
          "흔들리지 않는 보금자리가 우리를 지킨다."
        ],
        "F": [
          "위험하게 나가기보단 여길 가꿔서 살자.",
          "튼튼한 집이 있으면 훨씬 안심이 되잖아.",
          "우리 손으로 멋진 터전을 만들어볼까?"
        ]
      },
      "CONFORMIST": {
        "M": [
          "질서가 무너지면 다 끝이다. 규칙을 따르자고.",
          "다수가 정한 뜻이라면 나도 따르겠다.",
          "모두가 한마음으로 움직여야 버틸 수 있다."
        ],
        "F": [
          "규칙이 있어야 다들 안심하고 지내지.",
          "서로 조금씩 양보하고 뜻을 모으는 게 좋아.",
          "함께 정한 약속은 꼭 지켜야 한다고 생각해."
        ]
      },
      "REBELLIOUS": {
        "M": [
          "누구든 내 위에 서려 들면 가만두지 않겠다.",
          "틀에 박힌 명령 따윈 듣기 싫군.",
          "내 방식대로 살 거다. 간섭하지 마라."
        ],
        "F": [
          "왜 자꾸 이래라저래라 하는 건지 모르겠네.",
          "억지로 시키는 규칙 따윈 따르고 싶지 않아.",
          "내 길은 내가 정해. 아무도 막지 마!"
        ]
      }
    },
    "bySituationWork": {
      "CHOP_WOOD": {
        "M": [
          "도끼질 좀 해볼까. 통나무가 꽤 굵군.",
          "어이, 나무 쓸어가는 소리 좀 들어보라고.",
          "팔이 뻐근해도 장작은 넉넉히 쌓아야지."
        ],
        "F": [
          "영차... 이 통나무 생각보다 무겁네.",
          "장작이 모자라면 밤에 추우니까 열심히 해야지.",
          "손에 물집 잡히겠다... 조금만 더 베자."
        ]
      },
      "MINE_STONE": {
        "M": [
          "단단한 바위로군. 한 방에 깨주지.",
          "돌가루가 눈을 찌르는군... 젠장.",
          "이 정도 돌이면 성벽도 거뜬히 쌓겠다."
        ],
        "F": [
          "어휴, 바위가 정말 단단하잖아.",
          "튼튼한 돌을 골라야 건물이 무너지지 않지.",
          "조금씩 깨서 옮기면 금방 쌓일 거야."
        ]
      },
      "BUILD_TECH": {
        "M": [
          "이 골조만 올리면 한 단계 더 나아간다.",
          "망치질 소리가 울리니 살맛이 좀 나는군.",
          "대충 짓지 마라. 바람 불면 다 날아간다."
        ],
        "F": [
          "조금씩 모양이 잡히니까 뿌듯하네!",
          "튼튼하게 엮어야 태풍이 와도 버티잖아.",
          "다들 조금만 더 힘내자, 곧 완성할 수 있어!"
        ]
      },
      "PATROL": {
        "M": [
          "이상 무. 맹수든 반란군이든 내 선에서 막는다.",
          "경계는 잠시도 늦출 수 없지.",
          "이 구역의 안전은 내가 책임진다."
        ],
        "F": [
          "주변을 꼼꼼히 둘러봐야 안심이 되네.",
          "수풀 쪽에서 이상한 소리가 안 나나 살펴볼게.",
          "다들 편히 쉴 수 있게 내가 지키고 있을게."
        ]
      },
      "TYPHOON": {
        "M": [
          "젠장, 비바람이 미쳤군! 지붕부터 묶어라!",
          "이 태풍만 지나가면 다들 한숨 돌리겠군.",
          "바람에 날아가지 않게 단단히 잡아라!"
        ],
        "F": [
          "어머, 바람이 너무 거세! 무섭잖아...",
          "비바람에 다 젖었어... 모닥불이 괜찮을까?",
          "이 태풍이 빨리 지나갔으면 좋겠네."
        ]
      },
      "DROUGHT": {
        "M": [
          "땅이 쩍쩍 갈라지는군... 빌어먹을 가뭄이다.",
          "땀만 비 오듯 쏟는군. 물을 아껴야겠어.",
          "하늘이 너무 무심하군. 비 한 방울 안 주다니."
        ],
        "F": [
          "햇볕이 너무 따가워... 현기증이 날 것 같아.",
          "땅이 다 말라버렸잖아, 물 아껴 써야 해.",
          "구름 한 점 없네... 비 좀 내려줬으면."
        ]
      },
      "CHILD": {
        "M": [
          "우와! 나도 크면 저런 큰 배 만들 거야!",
          "아빠, 엄마! 저기 신기한 게 있어!",
          "빨리 커서 섬에서 제일 센 형이 될래!"
        ],
        "F": [
          "헤헤, 예쁜 조개껍데기 찾았어!",
          "엄마, 아빠랑 같이 있으니까 하나도 안 무서워!",
          "나도 빨리 커서 다들 도와줄래!"
        ]
      }
    }
  },
  "endlessMode": {
    "enabled": true,
    "unlimitedDays": true,
    "allowContinueFrom": [
      "ENDING_RAFT_ESCAPE",
      "ENDING_PALACE_SETTLEMENT",
      "ENDING_SURVIVAL_LEGEND"
    ],
    "raftDepartureOption": true,
    "castawayRescueMinPop": 4,
    "castawayRescueChanceBonus": 0.25,
    "description": "엔딩 달성 후에도 [계속 지켜보기]를 선택하면 maxDays 제한 없이 세대 교체·내분·사건사고를 끝없이 관찰할 수 있습니다."
  },
  "weather": {
    "CLEAR": {
      "id": "CLEAR",
      "label": "맑음",
      "campfireDecayMult": 1,
      "outdoorWorkMult": 1,
      "waterYieldMult": 1,
      "thirstGainMult": 1,
      "conflictMult": 1,
      "humanityDelta": 0,
      "description": "온화한 섬의 날씨입니다."
    },
    "RAIN": {
      "id": "RAIN",
      "label": "폭우",
      "campfireDecayMult": 1.4,
      "outdoorWorkMult": 0.85,
      "waterYieldMult": 1.5,
      "thirstGainMult": 0.6,
      "conflictMult": 1,
      "humanityDelta": 0,
      "description": "식수 확보가 쉬워지지만 모닥불이 빠르게 꺼지고 야외 작업 효율이 소폭 감소합니다."
    },
    "TYPHOON": {
      "id": "TYPHOON",
      "label": "태풍",
      "campfireDecayMult": 2.1,
      "outdoorWorkMult": 0.55,
      "waterYieldMult": 1.3,
      "thirstGainMult": 0.7,
      "conflictMult": 1.15,
      "humanityDelta": 0,
      "description": "강풍과 폭우로 해안 뗏목과 모닥불이 큰 피해를 입으며 주민 피로와 스트레스가 상승합니다."
    },
    "DROUGHT": {
      "id": "DROUGHT",
      "label": "가뭄",
      "campfireDecayMult": 0.85,
      "outdoorWorkMult": 0.9,
      "waterYieldMult": 0.45,
      "thirstGainMult": 1.6,
      "conflictMult": 1.25,
      "humanityDelta": -1,
      "description": "식수가 빠르게 고갈되고 갈증과 예민함이 극심해져 갈등이 잦아집니다."
    },
    "BLOOD_MOON": {
      "id": "BLOOD_MOON",
      "label": "붉은 달",
      "campfireDecayMult": 1.15,
      "outdoorWorkMult": 0.9,
      "waterYieldMult": 1,
      "thirstGainMult": 1,
      "conflictMult": 2,
      "humanityDelta": -3,
      "description": "불길한 붉은 달이 떠 집단 광기와 반목이 두 배로 증폭되며 인간성이 잠식됩니다."
    }
  },
  "incidentRules": {
    "minDayForIncidents": 5,
    "minGapDays": 5,
    "baseDailyChance": 0.13,
    "endlessModeDailyChance": 0.15,
    "defaultCooldownDays": 14,
    "pityStartDays": 8,
    "pityChancePerExtraDay": 0.18,
    "maxCalmDays": 11,
    "lateGameHighSeverityMult": 1.85
  },
  "incidents": [
    {
      "id": "inc_wild_boar_raid",
      "title": "광폭한 멧돼지 습격",
      "category": "WILDLIFE",
      "severity": "MEDIUM",
      "minStage": "SURVIVAL_DAWN",
      "zone": "FOREST",
      "durationDays": 1,
      "weatherSet": null,
      "cameraFocus": true,
      "effects": {
        "combatCheck": 42,
        "failDamage": 22,
        "failTargets": 2,
        "winFood": 22,
        "winHide": 5,
        "allStress": 6,
        "diseaseChance": 0.35
      },
      "speechText": "으악! 거대한 멧돼지가 달려온다!",
      "description": "숲에서 굶주린 멧돼지가 튀어나왔습니다. 힘과 무기로 격퇴하면 식량과 가죽을 얻고, 실패하면 부상자가 발생합니다."
    },
    {
      "id": "inc_typhoon",
      "title": "열대 태풍 상륙",
      "category": "WEATHER",
      "severity": "HIGH",
      "minStage": "SURVIVAL_DAWN",
      "zone": "COAST",
      "durationDays": 2,
      "weatherSet": "TYPHOON",
      "cameraFocus": true,
      "effects": {
        "campfire": -35,
        "raftWork": -10,
        "allStress": 10,
        "allFatigue": 10,
        "mitigatedBy": [
          "shelter_kit",
          "palace_stage_2"
        ]
      },
      "speechText": "바람이 너무 거세! 모닥불과 뗏목을 지켜!",
      "description": "거대한 열대 태풍이 해변을 강타합니다. 석재 방벽이나 천막 키트가 있으면 피해를 절반으로 줄입니다."
    },
    {
      "id": "inc_monsoon_rain",
      "title": "스콜성 폭우",
      "category": "WEATHER",
      "severity": "LOW",
      "minStage": "SURVIVAL_DAWN",
      "zone": "PLAZA",
      "durationDays": 2,
      "weatherSet": "RAIN",
      "cameraFocus": false,
      "effects": {
        "water": 24,
        "campfire": -18,
        "allFatigue": 5
      },
      "speechText": "비를 받아둬! 식수는 걱정 없겠어.",
      "description": "쏟아지는 스콜 덕분에 식수를 넉넉히 확보하지만 모닥불이 약해집니다."
    },
    {
      "id": "inc_severe_drought",
      "title": "극심한 가뭄과 폭염",
      "category": "WEATHER",
      "severity": "HIGH",
      "minStage": "SETTLEMENT_FORK",
      "zone": "HIGHLAND",
      "durationDays": 3,
      "weatherSet": "DROUGHT",
      "cameraFocus": true,
      "effects": {
        "water": -10,
        "allStress": 8,
        "allFatigue": 6
      },
      "speechText": "물웅덩이가 다 말라붙었어...",
      "description": "며칠째 비가 오지 않고 폭염이 이어집니다. 갈증이 급증하고 물 확보 효율이 크게 떨어집니다."
    },
    {
      "id": "inc_fever_outbreak",
      "title": "풍토열병 유행",
      "category": "ILLNESS",
      "severity": "HIGH",
      "minStage": "SURVIVAL_DAWN",
      "zone": "PLAZA",
      "durationDays": 1,
      "weatherSet": null,
      "cameraFocus": true,
      "effects": {
        "infectCount": 3,
        "healthLoss": 20,
        "fatigueGain": 25,
        "herbCureCost": 4
      },
      "speechText": "온몸이 불덩이 같아... 약초가 필요해.",
      "description": "원인 모를 열병이 번집니다. 공용 약초 4개를 보유하면 자동 치료해 피해를 절반으로 줄입니다."
    },
    {
      "id": "inc_food_spoilage",
      "title": "식량 부패 및 쥐떼 습격",
      "category": "DISASTER",
      "severity": "MEDIUM",
      "minStage": "SURVIVAL_DAWN",
      "zone": "COAST",
      "durationDays": 1,
      "weatherSet": null,
      "cameraFocus": false,
      "effects": {
        "foodLossRatio": 0.25,
        "foodLossMin": 8,
        "allStress": 5
      },
      "speechText": "안 돼! 비축해 둔 식량이 썩어버렸어!",
      "description": "습한 해풍과 쥐떼 때문에 비축 식량의 25%를 잃었습니다."
    },
    {
      "id": "inc_camp_fire_accident",
      "title": "모닥불 불티 화재",
      "category": "DISASTER",
      "severity": "MEDIUM",
      "minStage": "SETTLEMENT_FORK",
      "zone": "PLAZA",
      "durationDays": 1,
      "weatherSet": null,
      "cameraFocus": true,
      "effects": {
        "wood": -12,
        "fiber": -5,
        "campfire": 20,
        "damage": 12,
        "damageTargets": 2,
        "allStress": 8
      },
      "speechText": "불이 번진다! 자재부터 꺼내!",
      "description": "바람에 튄 불티가 자재 더미에 옮겨붙어 목재·덩굴 손실과 화상 부상이 발생했습니다."
    },
    {
      "id": "inc_shipwreck_drift",
      "title": "난파선 보급 상자 표착",
      "category": "FORTUNE",
      "severity": "LOW",
      "minStage": "SURVIVAL_DAWN",
      "zone": "COAST",
      "durationDays": 1,
      "weatherSet": null,
      "cameraFocus": true,
      "effects": {
        "food": 15,
        "wood": 12,
        "fiber": 8,
        "weapons": 1,
        "allStress": -6,
        "allFaith": 4
      },
      "speechText": "저기 해변에 상자가 떠밀려 왔어!",
      "description": "난파선에서 떨어져 나온 보급 상자가 해안에 닿았습니다. 하늘의 은총으로 여겨집니다."
    },
    {
      "id": "inc_castaway_arrival",
      "title": "새로운 표류자 합류",
      "category": "FORTUNE",
      "severity": "MEDIUM",
      "minStage": "SETTLEMENT_FORK",
      "zone": "COAST",
      "durationDays": 1,
      "weatherSet": null,
      "cameraFocus": true,
      "effects": {
        "spawnCastaway": 1,
        "allStress": -2
      },
      "speechText": "살아있는 사람이 또 있었어!",
      "description": "파도에 떠밀려 온 낯선 표류자가 해변에 도착했습니다. (인구 상한 미만 시 합류)"
    },
    {
      "id": "inc_venomous_snake",
      "title": "독사 교상 사고",
      "category": "WILDLIFE",
      "severity": "LOW",
      "minStage": "SURVIVAL_DAWN",
      "zone": "FOREST",
      "durationDays": 1,
      "weatherSet": null,
      "cameraFocus": true,
      "effects": {
        "targetZone": "FOREST",
        "targetCount": 1,
        "healthLoss": 22,
        "stressGain": 10,
        "herbCureCost": 2
      },
      "speechText": "앗! 풀숲에서 독사에게 물렸어!",
      "description": "숲 작업자 1명이 독사에게 물렸습니다. 약초 2개가 있으면 즉시 해독합니다."
    },
    {
      "id": "inc_blood_moon_omen",
      "title": "붉은 달의 불길한 징조",
      "category": "OMEN",
      "severity": "HIGH",
      "minStage": "SETTLEMENT_FORK",
      "zone": "PLAZA",
      "durationDays": 2,
      "weatherSet": "BLOOD_MOON",
      "cameraFocus": true,
      "effects": {
        "allStress": 14,
        "allHumanity": -8,
        "allFaith": -5
      },
      "speechText": "달이... 피처럼 붉게 물들었어...",
      "description": "기이한 붉은 달이 하늘을 덮었습니다. 2일간 주민들의 반목과 인간성 붕괴가 가속됩니다."
    },
    {
      "id": "inc_beast_pack_prowl",
      "title": "야생 들개 무리 야습",
      "category": "WILDLIFE",
      "severity": "CRITICAL",
      "minStage": "FACTION_ERA",
      "zone": "HIDEOUT",
      "durationDays": 1,
      "weatherSet": null,
      "cameraFocus": true,
      "effects": {
        "lowCampfireThreshold": 40,
        "combatCheck": 60,
        "failDamage": 28,
        "failTargets": 2,
        "winFood": 28,
        "winHide": 8,
        "allStress": 12,
        "diseaseChance": 0.45
      },
      "speechText": "어둠 속에서 들개 떼 눈빛이 번뜩여!",
      "description": "야생 들개 무리가 밤을 틈타 덮쳤습니다. 모닥불이 약하면 피해가 커지며 격퇴 시 대량의 식량과 가죽을 얻습니다."
    },
    {
      "id": "inc_ferocious_beast",
      "title": "흉포한 맹수 습격",
      "category": "WILDLIFE",
      "severity": "HIGH",
      "minStage": "SURVIVAL_DAWN",
      "zone": "FOREST",
      "durationDays": 1,
      "weatherSet": null,
      "cameraFocus": true,
      "effects": {
        "combatCheck": 52,
        "failDamage": 34,
        "failTargets": 2,
        "winFood": 28,
        "winHide": 7,
        "allStress": 9,
        "diseaseChance": 0.45
      },
      "speechText": "으아악! 거대한 맹수가 캠프로 덮쳐온다!",
      "description": "숲에서 흉포한 맹수가 나타났습니다. 보안관이 앞장서서 때려잡거나 거친 동료가 맞서 싸웁니다."
    },
    {
      "id": "inc_tiger_hunt",
      "title": "호랑이 출현 — 합동 사냥",
      "category": "WILDLIFE",
      "severity": "CRITICAL",
      "minStage": "SETTLEMENT_FORK",
      "zone": "FOREST",
      "durationDays": 1,
      "weatherSet": null,
      "cameraFocus": true,
      "effects": {
        "combatCheck": 78,
        "failDamage": 38,
        "failTargets": 3,
        "winFood": 45,
        "winHide": 12,
        "allStress": 12,
        "diseaseChance": 0.2
      },
      "speechText": "호랑이다! 전부 나서거나 숨어!",
      "description": "섬의 최상위 포식자가 정착지를 노립니다. 주민들은 함께 맞서며 부상과 희생을 감수합니다."
    }
  ],
  "endings": {
    "ENDING_RAFT_ESCAPE": {
      "id": "ENDING_RAFT_ESCAPE",
      "title": "수평선 너머로",
      "subtitle": "뗏목 탈출 엔딩",
      "description": "수많은 희생과 대립 끝에 대형 뗏목이 완성되었습니다. 생존자들은 붉은 수평선을 향해 노를 저어 무인도를 떠납니다."
    },
    "ENDING_PALACE_SETTLEMENT": {
      "id": "ENDING_PALACE_SETTLEMENT",
      "title": "섬의 새로운 왕국",
      "subtitle": "왕궁 정착 엔딩",
      "description": "고지대에 솟아오른 석조 왕궁 아래, 난파선은 과거가 되었고 신의 질서 속에 새로운 문명이 뿌리를 내렸습니다."
    },
    "ENDING_CIVIL_WAR_COLLAPSE": {
      "id": "ENDING_CIVIL_WAR_COLLAPSE",
      "title": "잿더미가 된 낙원",
      "subtitle": "내분 파멸 엔딩",
      "description": "불신과 광기가 섬을 집어삼켰습니다. 신의 추종자들은 무너졌고 모닥불이 꺼진 해변에는 침묵만이 남았습니다."
    },
    "ENDING_SURVIVAL_LEGEND": {
      "id": "ENDING_SURVIVAL_LEGEND",
      "title": "120일의 생존 전설",
      "subtitle": "자급자족 전설 엔딩",
      "description": "탈출도 왕궁도 없었지만, 생존자들은 거친 무인도에서 끝내 살아남아 전설이 되었습니다."
    },
    "ENDING_REBEL_REVOLUTION": {
      "id": "ENDING_REBEL_REVOLUTION",
      "title": "가면의 새벽",
      "subtitle": "레지스탕스 혁명 엔딩",
      "description": "섬의 모든 성인이 신의 질서를 거부하고 가면을 썼습니다. 옛 부족은 역사 속으로 사라지고, 레지스탕스가 섬의 새로운 주인이 되었습니다."
    }
  },
  "vNext": {
    "diseaseSystem": {
      "diseases": {
        "ENDEMIC_FEVER": {
          "label": "풍토열",
          "transmissionRate": 0.15,
          "fatalityChance": 0.03,
          "recoveryDays": 3,
          "dailyDamage": 3
        },
        "WOUND_INFECTION": {
          "label": "상처 감염",
          "transmissionRate": 0.04,
          "fatalityChance": 0.18,
          "recoveryDays": 4,
          "dailyDamage": 7
        },
        "WATERBORNE_PLAGUE": {
          "label": "수인성 역병",
          "transmissionRate": 0.12,
          "fatalityChance": 0.12,
          "recoveryDays": 4,
          "dailyDamage": 6
        },
        "MADNESS_FEVER": {
          "label": "광기열",
          "transmissionRate": 0.08,
          "fatalityChance": 0.08,
          "recoveryDays": 4,
          "dailyDamage": 5
        }
      },
      "immunity": {
        "base": 0.08,
        "geneticBonus": 0.25,
        "antibodyBonus": 0.68,
        "stressPenaltyPerPoint": 0.002,
        "poorNutritionPenalty": 0.18,
        "injuryPenalty": 0.15,
        "elderRisk": 0.12,
        "infantRisk": 0.08,
        "minimumChance": 0.01
      },
      "environment": {
        "crowdingPerVillager": 0.025,
        "poorHygieneWaterThreshold": 12,
        "poorHygieneMultiplier": 1.35,
        "madnessThreshold": 45,
        "waterborneDailyChance": 0.08,
        "madnessDailyChance": 0.06
      },
      "outbreakGraceDays": 2,
      "minCutsceneInfections": 4
    },
    "lineage": {
      "fields": [
        "parentIds",
        "childIds",
        "generation",
        "inheritedTraits"
      ],
      "secondGenerationResistance": {
        "conditions": [
          "parentDissent",
          "inheritedRiskTriggered",
          "rebelliousDisposition"
        ],
        "minConditions": 2,
        "faction": "RESISTANCE",
        "logEvents": [
          "CHILD_RESISTANCE",
          "PARENT_CHILD_FACTION_SPLIT"
        ],
        "minAge": 5,
        "dailyTriggerChance": 0.22,
        "childContagionFamilyOnly": true,
        "childContagionWeightMult": 0.45
      }
    },
    "ideology": {
      "axis": {
        "min": -100,
        "max": 100,
        "raftEscape": -100,
        "palaceSettlement": 100
      },
      "debate": {
        "dailyChance": 0.12,
        "persuasionBase": 0.35,
        "failureStress": 5,
        "failedPolarization": 4,
        "resistanceConflictDays": 3
      }
    },
    "contagion": {
      "familyWeights": {
        "parentChild": 2.2,
        "siblings": 1.8,
        "spouses": 1.5,
        "other": 1
      },
      "madness": {
        "min": 0,
        "max": 100,
        "gainPerResistancePerDay": 0.35,
        "debateChanceBonus": 0.003,
        "contagionChanceBonus": 0.004
      }
    },
    "postEnding": {
      "modeFlag": "endlessMode",
      "repeatableAgendaIds": [
        "agenda_food_ration",
        "agenda_water_source",
        "agenda_campfire_duty",
        "agenda_regime_reform",
        "agenda_new_era_regime"
      ],
      "regimeReformCooldownDays": 12,
      "availableRegimes": [
        "DEMOCRACY",
        "AUTOCRACY",
        "REPUBLIC"
      ],
      "preserveEndingChronicle": true
    },
    "tigerRaid": {
      "id": "inc_tiger_hunt",
      "minDay": 28,
      "populationThreshold": 11,
      "techStageThreshold": 2,
      "maxHunters": 4,
      "minHunterHealth": 50,
      "endlessCooldownDays": 40,
      "forestClosureDays": 1,
      "combatCheck": 78,
      "failDamage": 38,
      "failTargets": 3,
      "permanentInjuryChance": 0.35,
      "deathChance": 0.2,
      "winFood": 45,
      "winHide": 12,
      "winPrestige": 20,
      "agendaOptions": [
        "HUNT_TOGETHER",
        "HIDE"
      ]
    },
    "boarScaling": {
      "populationFactorPerVillager": 0.025,
      "settlementFactorPerStage": 0.08,
      "minGapDays": 14,
      "forestClosureDays": 1
    }
  },
  "vNext4": {
    "rebelTribe": {
      "secessionThreshold": 2,
      "childrenFollowRebelParents": true,
      "secretPlotChance": 0.22,
      "armsBuildPerMember": 0.45,
      "techWorkPerMember": 1.4,
      "diplomacyStates": [
        "HOSTILE",
        "TRUCE",
        "TRADE",
        "WAR"
      ],
      "tradeCostWood": 8,
      "tradeGainFood": 10,
      "foodGatherPerMember": 2.8,
      "woodGatherPerMember": 1.8,
      "secessionGraceDays": 8,
      "waterGatherPerMember": 3,
      "initialWater": 24,
      "radicalStressThreshold": 88,
      "radicalFaithThreshold": 12,
      "radicalDaysRequired": 3,
      "defectorMinDaysInTribe": 5,
      "defectorDiscontentThreshold": 45,
      "defectorDailyChance": 0.28,
      "defectorCooldownDays": 8
    },
    "cascade": {
      "wastePerDayPerPop": 0.35,
      "wasteDecayPerDay": 2,
      "pestThreshold": 28,
      "pestRisePerWaste": 0.22,
      "pestDecayPerDay": 1.4,
      "waterContamPerPest": 0.45,
      "waterPurityRecoverPerDay": 1.2,
      "tabooTriggers": [
        "TIGER_FEAR",
        "PLAGUE_PURITY",
        "ROTTEN_AVERSION",
        "BLOOD_TABOO"
      ]
    },
    "preservation": {
      "initialFoodFreshness": 92,
      "initialWaterPurity": 95,
      "dailyFoodDecayBase": 3.2,
      "spoilageIllnessThreshold": 40,
      "spoilageFatalityChance": 0.08,
      "tragedyDeathsToUnlock": 1,
      "researchCraftsToUnlock": 5,
      "techs": [
        "SMOKING",
        "DRYING",
        "SALTING"
      ],
      "techLabels": {
        "SMOKING": "훈연",
        "DRYING": "건조",
        "SALTING": "염장"
      },
      "decayMultPerTech": 0.55
    },
    "ecosystem": {
      "initial": {
        "forest": 100,
        "forage": 100,
        "herbivores": 100,
        "predators": 100,
        "fishStock": 100
      },
      "regen": {
        "forest": 1.5,
        "forage": 1.8,
        "herbivores": 2.2,
        "predators": 1.2,
        "fishStock": 2
      },
      "depletionHarvestCost": {
        "wood": 2.4,
        "forage": 2.2,
        "hunt": 4.5,
        "fish": 2.5
      },
      "distanceBands": {
        "nearMin": 65,
        "midMin": 30
      },
      "lowThreshold": 30,
      "overhuntHerbivoreBoomThreshold": 35,
      "marineFishingThreshold": 55,
      "marineFishingFoodYield": 4.2,
      "marineFishingMaxDaily": 5.5,
      "irrigationPalaceStage": 2,
      "farmFoodBonusPerBuilder": 3,
      "farm": {
        "maxPlots": 3,
        "growthPerDayBase": 28,
        "harvestPerPlot": 12,
        "irrigationHarvestPerPlot": 16,
        "maxHarvestPerCycle": 44,
        "soilDecayPerHarvest": 12,
        "soilRegenNormal": 3,
        "soilRegenIrrigated": 6,
        "minSoilFertility": 35,
        "droughtGrowthMult": 0.35,
        "typhoonCropLoss": 45
      },
      "castawayDynamicMaxPopRatio": 0.72
    },
    "castawaySystem": {
      "abnormalChance": 0.5,
      "abnormalTraitIds": [
        "AGITATOR",
        "CULT_PROPHET",
        "ONE_ARMED",
        "DOOMSDAY_HERALD"
      ],
      "endlessRescueMaxCount": 2,
      "agitatorDailyChance": 0.45,
      "cultDailyChance": 0.45,
      "doomsdayDailyChance": 0.4,
      "initialReputation": 65,
      "normalArrivalRepDelta": 5,
      "abnormalArrivalRepDelta": -8,
      "abnormalIncidentRepDelta": -6,
      "rebelCastawayRepDelta": -10,
      "closedPolicyThreshold": 40,
      "rejectedJoinRebelChance": 0.4,
      "autocracyDailyStress": 2.5,
      "autocracyDailyFaithLoss": 1.5,
      "autocracyLeaderRelPenalty": -18
    },
    "civicSystem": {
      "civicThreshold": 55,
      "woodSurplusThreshold": 90,
      "rebalanceIntervalDays": 5,
      "dispositionBase": {
        "CONFORMIST": 75,
        "SURVIVALIST": 65,
        "SETTLER": 58,
        "ESCAPIST": 42,
        "REBELLIOUS": 22
      }
    },
    "charismaIsolation": {
      "baseCharisma": 8,
      "reductionPerPoint": 0.055,
      "maxReduction": 0.72,
      "dailyStressReductionPerCharisma": 0.08,
      "maxDailyStressReduction": 0.65,
      "highJudgmentDexterityThreshold": 14,
      "populistAgendaMinDissent": 3,
      "populistAgendaMinDay": 6
    }
  },
  "storageSystem": {
    "looseCapacity": {
      "food": 45,
      "water": 45,
      "wood": 30,
      "stone": 24,
      "fiber": 16,
      "herb": 8,
      "hide": 6,
      "weapons": 3
    },
    "emergencyFloor": {
      "food": 12,
      "water": 12,
      "wood": 10,
      "stone": 8,
      "fiber": 8,
      "herb": 6,
      "hide": 6,
      "weapons": 3
    },
    "repairPerBuilder": 25,
    "repairWoodCost": 3,
    "emergencyRepairNoWood": 12,
    "facilities": [
      {
        "id": "coast_food_rack",
        "name": "해변 식량 건조대",
        "zone": "COAST",
        "x": 565,
        "y": 1085,
        "spriteKey": "drying_rack",
        "maxHp": 100,
        "unlockCondition": "INITIAL",
        "recipe": {
          "inputs": {
            "wood": 5,
            "fiber": 3
          },
          "work": 10
        },
        "capacities": {
          "food": 75,
          "herb": 24
        }
      },
      {
        "id": "coast_water_barrel",
        "name": "해변 식수 저장조",
        "zone": "COAST",
        "x": 445,
        "y": 1145,
        "spriteKey": "water_well",
        "maxHp": 100,
        "unlockCondition": "INITIAL",
        "recipe": {
          "inputs": {
            "wood": 5,
            "fiber": 3
          },
          "work": 10
        },
        "capacities": {
          "water": 75
        }
      },
      {
        "id": "coast_stockpile",
        "name": "해변 자재 창고",
        "zone": "COAST",
        "x": 520,
        "y": 1150,
        "spriteKey": "stockpile_crates",
        "maxHp": 100,
        "unlockCondition": "INITIAL",
        "recipe": {
          "inputs": {
            "wood": 8,
            "fiber": 4
          },
          "work": 14
        },
        "capacities": {
          "wood": 70,
          "stone": 40,
          "fiber": 40,
          "hide": 24,
          "weapons": 10
        }
      },
      {
        "id": "plaza_granary",
        "name": "광장 식량·약초고",
        "zone": "PLAZA",
        "x": 1395,
        "y": 675,
        "spriteKey": "drying_rack",
        "maxHp": 120,
        "unlockCondition": "ZONE_PLAZA",
        "recipe": {
          "inputs": {
            "wood": 12,
            "stone": 6,
            "fiber": 4
          },
          "work": 18
        },
        "capacities": {
          "food": 95,
          "herb": 36
        }
      },
      {
        "id": "plaza_well",
        "name": "광장 석조 우물",
        "zone": "PLAZA",
        "x": 1215,
        "y": 690,
        "spriteKey": "water_well",
        "maxHp": 120,
        "unlockCondition": "ZONE_PLAZA",
        "recipe": {
          "inputs": {
            "wood": 8,
            "stone": 12,
            "fiber": 3
          },
          "work": 20
        },
        "capacities": {
          "water": 95
        }
      },
      {
        "id": "plaza_stockpile",
        "name": "광장 중앙 물자창고",
        "zone": "PLAZA",
        "x": 1415,
        "y": 745,
        "spriteKey": "stockpile_crates",
        "maxHp": 120,
        "unlockCondition": "ZONE_PLAZA",
        "recipe": {
          "inputs": {
            "wood": 14,
            "stone": 10,
            "fiber": 4
          },
          "work": 22
        },
        "capacities": {
          "wood": 90,
          "stone": 110,
          "fiber": 50,
          "hide": 36,
          "weapons": 18
        }
      },
      {
        "id": "highland_vault",
        "name": "고지대 석재 금고",
        "zone": "HIGHLAND",
        "x": 2030,
        "y": 395,
        "spriteKey": "wooden_hut",
        "maxHp": 150,
        "unlockCondition": "ZONE_HIGHLAND_STAGE2",
        "recipe": {
          "inputs": {
            "wood": 12,
            "stone": 24,
            "fiber": 4
          },
          "work": 30
        },
        "capacities": {
          "wood": 60,
          "stone": 90,
          "food": 50,
          "water": 50,
          "weapons": 14
        }
      }
    ]
  },
  "earlyAdaptation": {
    "fireBaseSuccessChance": 0.06,
    "fireDexScale": 0.025,
    "fireAttemptBonusPerFail": 0.09,
    "fireRainPenaltyMult": 0.45,
    "fireMaxFailsBeforeGuarantee": 6,
    "fireInitialLitLevel": 58,
    "fireWoodWasteOnFail": 2,
    "fireMilestoneStressRelief": 12,
    "fireMilestoneFaithGain": 5,
    "shelterGoal": 100,
    "shelterBuildBaseChance": 0.28,
    "shelterBuildDexScale": 0.032,
    "shelterBaseDailyProgress": 22,
    "shelterFumbleProgress": 6,
    "shelterCollapseBaseChance": 0.42,
    "shelterCollapseDexReduce": 0.022,
    "shelterMaxCollapses": 3,
    "shelterCollapseProgressLoss": 28,
    "shelterCollapseWoodLoss": 3,
    "shelterMilestoneStressRelief": 10,
    "shelterMilestoneFatigueRelief": 12,
    "shelterMilestoneFaithGain": 4,
    "initialWorkMult": 0.72,
    "dailySkillGain": 7,
    "milestoneSkillGain": 22,
    "mishapSkillGain": 6,
    "clumsyMishapDailyChance": 0.22,
    "unlitEarlyColdDays": 6,
    "unlitEarlyColdHealthLoss": 2,
    "unlitEarlyColdStress": 4
  }
};
});
