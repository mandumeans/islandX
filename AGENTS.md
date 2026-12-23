# AGENTS.md — islandX 멀티에이전트 협업 및 품질 헌장

이 프로젝트(`islandX`)는 **가로형(16:9) 모바일 최적화 관찰형(God-View) 무인도 생존 · 정치 시뮬레이션 게임**입니다.
기준 기획서는 [`GDD_draft.md`](GDD_draft.md)이며, 핵심 정체성은 ***림월드(RimWorld)*의 자율 AI 관찰 + *파리대왕(Lord of the Flies)*의 집단 광기 · 파벌 내전**입니다.

---

## 1. 에이전트 로스터 (초기 고성능 티어링 구성)

| 에이전트 | 모델 ID | 핵심 책임 |
| :--- | :--- | :--- |
| **`@coordinator`** | `gemini-pro-orchestrator-neon` | 전체 파이프라인 지휘, 벤치마크 깊이 수호, 단계별 게이트 통과 판정 |
| **`@game-designer`** | `gemini-4-neon-xhigh` | 정치 체제·의제 투표·분기 테크 트리·파벌/반란·세대교체/유전 수식 및 계약 스키마(`game-spec.json`, `src/types.js`) 선행 설계 |
| **`@game-engine-dev`** | `gemini-4-neon-medium` | DOM 의존성 0% 순수 시뮬레이션 엔진(`src/engine.js`: `dispatch(state, action, rng)`) 및 단위 테스트(`src/test-engine.js`) 구현 |
| **`@pixel-artist`** | `gemini-helium-high` | Nano Banana(`image-generator`) AI 도트 생성 + 외곽선 보존 Flood-Fill 투명화 + Zero-CORS PNG 번들(`src/assets-bundle.js`) 구축 |
| **`@ui-ux-dev`** | `gemini-4-neon-high` | Phaser 3 가로형(16:9) 관찰 씬, 한 손/엄지 조작 HUD, 말풍선·파벌 연출, 의제 투표/2세 유전 모달, Web Audio 신시사이저(`src/audio.js`) 구현 |
| **`@qa-adversary`** | `gemini-4-neon-high` | 자체 MQS 감사(`tests/mqs-audit.js`) 및 3대 아키타입(방임/온건/폭군) 1,000회 몬테카를로 시뮬레이션(`tests/qa-simulation.js`) 실측 검증 |

> *유지보수 참고*: 초기 핵심 뼈대 및 1차 QA 통과 이후 단순 밸런싱/버그 수정 단계에서는 `@game-engine-dev`와 `@pixel-artist`를 `gemini-helium-low` / `gemini-helium-medium`으로 낮춰 속도와 쿼터를 절약할 수 있습니다.

---

## 2. Contract-First (계약 우선) 개발 파이프라인

1. **Stage 1 — 기획·스키마 계약 (`@game-designer`)**
   * `game-spec.json`과 `src/types.js`에 자원, 주민 속성, 정치 체제, 의제 풀, 테크 트리(뗏목 vs 왕궁), 파벌/반란 임계치, 유전 형질/부작용 테이블, 엔딩 조건을 확정합니다.
   * **계약 확정 전에는 구현 에이전트가 `src/engine.js`나 `src/ui.js`를 작성하지 않습니다.**
2. **Stage 2 — AI 에셋 파이프라인 (`@pixel-artist`) & 코어 엔진 (`@game-engine-dev`) 병렬 착수**
   * `@pixel-artist`: `pixel-asset-pipeline` 스킬에 따라 가로형(16:9) 무인도 타일맵 및 4×4 스프라이트 시트 PNG 생성 → Flood-Fill 투명화 → `src/assets-bundle.js` 생성.
   * `@game-engine-dev`: `src/engine.js` 결정론적 상태 머신 + `src/test-engine.js` 단위 테스트 작성.
3. **Stage 3 — Phaser 3 관찰 씬 & 가로형 UI (`@ui-ux-dev`)**
   * `BootScene`에서 `window.SnowmanAssetBundle` PNG 텍스처를 등록해 렌더링합니다. (`fillRect` 캐릭터/배경 하드코딩 절대 금지)
   * 가로형 16:9 뷰포트에서 넓은 무인도 전경 관찰을 유지하면서 좌우 엄지 영역에 핵심 개입 버튼/의제 알림을 배치합니다.
4. **Stage 4 — 적대적 QA & 밸런스 실측 (`@qa-adversary`)**
   * `qa-monte-carlo` 스킬 기준으로 1,000회 시뮬레이션 및 MQS 5대 기준 감사를 통과해야 완료 판정합니다.

---

## 3. 절대 준수 규칙 (Non-Negotiable Rules)

1. **하드코딩 도형 그래픽 금지**: 캐릭터, 건물, 지형, 자원 아이콘을 `ctx.fillRect()` 사각형이나 문자열 도트 배열로 때우지 않습니다. 반드시 정식 PNG 바이너리(`89 50 4E 47`)와 Base64 Zero-CORS 번들(`src/assets-bundle.js`)을 사용합니다.
2. **반복 노동 배제 (관찰형 정체성 수호)**: 플레이어에게 직접 나무 캐기/불 피우기 미니게임을 요구하지 않습니다. AI 주민들이 스스로 판단해 움직이고 갈등하며, 플레이어는 **역할 배치 · 의제 승인/강제 번복 · 2세 작명/유전 선택**에만 집중합니다.
3. **결정론적 RNG**: 모든 랜덤 판정은 `dispatch(state, action, rng)`의 외부 주입 `rng`를 사용합니다.
4. **임의 스펙 축소 금지**: 구현 에이전트가 어렵다는 이유로 파벌 전쟁, 정치 체제 차이, 유전 부작용을 삭제하거나 장식용 버튼으로 대체하는 것을 금지합니다.
5. **로컬 실행 보장 (`file://` Zero-CORS)**: 사용자가 `index.html`을 더블클릭해도 CORS 에러 없이 실행되어야 합니다.
6. **UI 절제 및 시스템 은닉 (Anti-Slop / Show, Don't Tell)**: 게임 내 UI에 시스템 원리·공식·수치 설명을 장황하게 늘어놓지 않습니다. 내부 규칙·계산식·히든 메커니즘(정신력 빈사 버팀 공식, 인간성 하락식, 조합 발견 확률 등)은 화면에 직접 설명하지 않고 **시각 연출·아이콘·짧은 1줄 말풍선·간결한 라벨**로 플레이어가 관찰하며 체득하게 합니다. 상세 설명/패널은 사용자가 명시적으로 요청한 항목에 한해서만 추가합니다.
7. **살아있는 기획서(Living GDD) 동기화 강제**: [`GDD_draft.md`](GDD_draft.md)는 단일 진실 공급원(SSOT)입니다. 대화·피드백·밸런싱 과정에서 스펙 변경 사항(기능 추가/삭제/수정, 수식·밸런스 조정, UI 흐름, 해금/엔딩 조건, 아트 방향 등)이 합의되면 **코드를 수정하기 전(늦어도 같은 턴 내)에 반드시 `GDD_draft.md` 본문과 하단 `## 변경 이력 (Change Log)`을 최신화**하고 `game-spec.json`·`src/types.js`와 동기화합니다. 기획서 갱신 없이 코드만 변경(GDD Drift)하는 행위를 금지합니다.
