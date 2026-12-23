---
name: herdr-orchestration
description: "Herdr(HERDR_ENV=1) 환경에서 islandX 6인 에이전트 팀을 멀티 패널로 실행·감시·취합하는 오케스트레이션 스킬."
---

# Herdr Orchestration Skill (`islandX`)

이 스킬은 `@coordinator`가 **Herdr 터미널 멀티플렉서(`HERDR_ENV=1`)** 안에서 실행 중일 때, `islandX`의 5대 워커 에이전트를 Herdr 패널로 기동·지휘하기 위한 규약입니다.

---

## 1. 사전 환경 점검
* PowerShell: `$env:HERDR_ENV -eq "1"`
* `HERDR_ENV`가 `1`이 아니라면 Herdr CLI를 호출하지 말고 기본 서브에이전트 방식으로 폴백합니다.

---

## 2. 6인 에이전트 패널 & 모델 매핑 (`AGENTS.md`와 100% 동기화)

| 에이전트 패널명 | 역할 | 실행 명령 템플릿 |
| :--- | :--- | :--- |
| *(현재 메인 패널)* | `@coordinator` | `run-harness.cmd` (`--model gemini-pro-orchestrator-neon --dangerously-skip-permissions`) |
| `designer` | `@game-designer` | `herdr agent start designer --kind agy --pane <PANE_ID> -- --model gemini-4-neon-xhigh --dangerously-skip-permissions` |
| `engine` | `@game-engine-dev` | `herdr agent start engine --kind agy --pane <PANE_ID> -- --model gemini-4-neon-medium --dangerously-skip-permissions` |
| `artist` | `@pixel-artist` | `herdr agent start artist --kind agy --pane <PANE_ID> -- --model gemini-helium-high --dangerously-skip-permissions` |
| `ui` | `@ui-ux-dev` | `herdr agent start ui --kind agy --pane <PANE_ID> -- --model gemini-4-neon-high --dangerously-skip-permissions` |
| `qa` | `@qa-adversary` | `herdr agent start qa --kind agy --pane <PANE_ID> -- --model gemini-4-neon-high --dangerously-skip-permissions` |

*(에이전트 이름은 `[a-z][a-z0-9_-]{0,31}` 규칙을 따르며 세션 내 고유해야 합니다.)*

---

## 3. 실행 및 패널 재사용 절차

1. **기존 에이전트 확인 및 재사용 (중복 스폰 금지)**:
   * `herdr agent list`로 대상 에이전트(`designer`, `engine`, `artist`, `ui`, `qa`)가 이미 살아 있는지 확인합니다. 살아 있으면 새로 분할하지 말고 바로 `herdr agent prompt`로 작업을 전달합니다.
2. **없을 때만 패널 분할 (`--no-focus` 유지) & 기동**:
   ```powershell
   herdr pane split --current --direction right --cwd "$PWD" --no-focus
   # 반환 JSON의 .result.pane.pane_id를 기록 (예: w1:p2)
   herdr agent start designer --kind agy --pane <PANE_ID> -- --model gemini-4-neon-xhigh --dangerously-skip-permissions
   ```
   *(동일 방향 반복 분할로 너무 좁아지지 않도록 가로/세로 비율을 보고 `right`/`down`을 번갈아 사용합니다.)*
3. **작업 프롬프트 전달 & 완료 대기**:
   ```powershell
   herdr agent prompt designer ".agents/agents/game-designer.md 및 .agents/skills/islandx-design-contract/SKILL.md 규칙 준수. game-spec.json 및 src/types.js 작성 후 핵심 요약." --wait --timeout 300000
   ```
4. **결과 판독**:
   ```powershell
   herdr agent get designer
   herdr agent read designer --source recent-unwrapped --lines 100
   ```

---

## 4. 안전 수칙
* 사용자가 직접 만든 패널이나 워크스페이스를 임의로 닫지 마십시오.
* `agent prompt`가 `agent_blocked`를 반환하면 임의로 입력을 밀어 넣지 말고 `herdr agent read`로 차단 사유를 먼저 확인하십시오.
* `herdr server stop`이나 메인 Herdr 프로세스 종료를 절대 실행하지 마십시오.
