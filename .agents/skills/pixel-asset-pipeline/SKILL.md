---
name: pixel-asset-pipeline
description: "islandX의 2D 도트 그래픽을 Nano Banana(image-generator) AI로 생성하고, 외곽선 보존형 BFS Flood-Fill 투명화 및 연결 요소 캡션 제거, Zero-CORS Base64 PNG 번들(src/assets-bundle.js)로 패키징하는 파이프라인 스킬."
---

# AI 픽셀 아트 & Zero-CORS PNG 파이프라인

## 절대 원칙
* JavaScript 코드 내 `ctx.fillRect()` 사각형이나 문자열 도트 배열로 캐릭터/건물/배경을 하드코딩하지 않습니다.
* 모든 시각 리소스는 정식 `.png` 바이너리(시그니처 `89 50 4E 47`)로 생성·정제하고 `src/assets-bundle.js`에 `window.SnowmanAssetBundle`로 번들링해 로컬 `file://` 실행 시 CORS 에러가 전혀 없어야 합니다.

## 4단계 파이프라인

### 1단계: Nano Banana (`image-generator`) AI 에셋 생성
* **가로형 16:9 무인도 맵 배경 (`assets/island_map_bg.png`)**
  * 16-bit 따뜻한 픽셀 아트 탑다운/쿼터뷰 무인도 전경.
  * 좌측/하단: 모래사장 해안가(뗏목 건조 공간)
  * 중앙: 풀밭 광장 & 모닥불 터(의제 회의장)
  * 상단/우측: 숲·바위 자원지 및 고지대(왕궁 건설 공간)
  * 주민 캐릭터가 걸어 다닐 수 있는 넓은 동선을 확보하고, 텍스트/UI 라벨 없이 순수 배경만 생성.
* **4×4 그리드 스프라이트 시트 (`assets/spritesheet_raw.png`)**
  * 순백색(`#FFFFFF`) 단색 배경 위에 짙은 외곽선을 가진 16칸 캐릭터/오브젝트 시트 생성.
  * 포함 권장 대상:
    * 생존자(추종자/중립/반란군 의상 바리에이션, 작업·투표·전투 포즈)
    * 2세 아이 캐릭터
    * 주요 구조물/아이콘(모닥불, 뗏목 단계별, 왕궁 단계별, 식량/물/목재/석재/무기)
  * 하단 영문 캡션 생성 방지 프롬프트 명시(그래도 생기면 2단계에서 제거).

### 2단계: 외곽선 보존형 BFS Flood-Fill 투명화 & 캡션 제거
* 단순 흰색 치환 금지(눈동자·흰 옷·연기 등 내부 흰색 보존 필수).
* 각 그리드 셀의 **4면 테두리(Border) 픽셀에서 시작하는 BFS Flood-Fill**로 바깥쪽 배경만 `Alpha = 0` 처리.
* **2D Connected-Component 필터**로 메인 본체(예: 350픽셀 이상 연결 덩어리)만 남기고 작은 픽셀 섬(캡션 글자, 노이즈)을 제거.
* 바운딩 박스 기준 `96×96` 프레임 정중앙 정렬 후 `assets/spritesheet_clean.png`로 저장.

### 3단계: Zero-CORS Base64 PNG 번들러 (`src/assets-bundle.js`)
* 각 PNG의 헤더(`89 50 4E 47`)와 IHDR 해상도를 검증한 뒤, `window.SnowmanAssetBundle = { island_map_bg: "data:image/png;base64,...", spritesheet_clean: "data:image/png;base64,..." }` 형태로 생성.

### 4단계: Phaser 3 `BootScene` 등록 연동 가이드
* `textures.addImage()` 및 `textures.addSpriteSheet(..., { frameWidth: 96, frameHeight: 96 })` 규격과 프레임 인덱스 맵을 `@ui-ux-dev`에 명확히 전달.
