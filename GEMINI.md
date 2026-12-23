# GEMINI.md — islandX 프로젝트 운영 지침

본 워크스페이스는 `islandX` (**가로형 16:9 관찰형 무인도 생존 · 정치 시뮬레이션**)의 실제 개발 세션용 지침서입니다.
모든 에이전트는 작업 시작 전 [`AGENTS.md`](AGENTS.md)와 [`GDD_draft.md`](GDD_draft.md), 그리고 자신의 역할 정의서(`.agents/agents/*.md`)를 준수합니다.

## 프로젝트 핵심 정체성
- **장르**: God-View 관찰형 생존 · 정치 시뮬레이션 (*림월드* × *파리대왕*)
- **화면/플랫폼**: 모바일 가로형(**16:9**) 기준 반응형 웹/Phaser 3 (PC 브라우저 `file://` 더블클릭 실행 겸용)
- **핵심 기술 스택**: `Phaser 3` + 순수 JS 상태 머신(`src/engine.js`) + `Nano Banana (image-generator)` AI 도트 PNG 파이프라인 + Zero-CORS 번들(`src/assets-bundle.js`) + Web Audio(`src/audio.js`)

## 필수 스킬 참조
- 설계·계약 작성 시: [`.agents/skills/islandx-design-contract/SKILL.md`](.agents/skills/islandx-design-contract/SKILL.md)
- 그래픽 에셋 생성/정제 시: [`.agents/skills/pixel-asset-pipeline/SKILL.md`](.agents/skills/pixel-asset-pipeline/SKILL.md)
- QA 감사·몬테카를로 검증 시: [`.agents/skills/qa-monte-carlo/SKILL.md`](.agents/skills/qa-monte-carlo/SKILL.md)
- Herdr 멀티패널 오케스트레이션 시: [`.agents/skills/herdr-orchestration/SKILL.md`](.agents/skills/herdr-orchestration/SKILL.md)

## 작업 완료 기준 (Definition of Done)
1. `src/test-engine.js` 단위 테스트 전 항목 통과.
2. `tests/mqs-audit.js` 5대 적대적 MQS 기준 위반 0건.
3. `tests/qa-simulation.js` 1,000회(방임/온건/폭군) 몬테카를로 시뮬레이션 불변 조건 위반 0건 및 전략 변별력 입증.
4. `src/assets-bundle.js`에 포함된 PNG 에셋이 모두 정상 헤더(`89 50 4E 47`)와 투명 배경을 갖추고 Phaser 3 `BootScene`에 로드됨.
5. `index.html`을 로컬 파일(`file://`)로 열었을 때 콘솔 에러/CORS 에러 없이 가로 16:9 관찰 씬과 모든 핵심 개입 모달이 정상 동작함.
6. [`GDD_draft.md`](GDD_draft.md) 본문 및 `## 변경 이력 (Change Log)`이 최신 합의 사항·`game-spec.json`·실제 구현 코드와 일치함(GDD Drift 0건).
