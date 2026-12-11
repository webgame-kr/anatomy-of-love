# 장기연애(臟器戀愛) : Anatomy of Love — 웹 미연시

장기를 의인화한 캐릭터(심장군·폐군·신장군)와 가까워지는 동안, 대화 속 문제를 풀며 생리학 기전을 익히는 학습용 비주얼 노벨.

**플레이:** https://webgame-kr.github.io/anatomy-of-love/

- 원작: 데이터프로그래밍 8조 파이썬(IDLE + Turtle) 게임. 대본 660장면·그림 57장을 그대로 옮겼다.
- 규칙(호감도, 엔딩 TRUE 45 + 필수 기전 / NORMAL 30, 타이핑 채점)은 원작과 같다.
- 기전 근거: OpenStax Anatomy & Physiology 2e. 콘텐츠 상태 DRAFT(수업 자료 쪽 대조 진행 중).

> **2.0 개편(자유행동형) 진행 중.** 정식 시나리오는 준비 중이라 첫 화면에서 이전 버전(v1)이나 시스템 시험용 TEST 모드(`?test=1`)를 고를 수 있다. 계획·규격: `docs/REFACTOR_PLAN.md`, `docs/EVENT_SCHEMA.md`, 시나리오 양식: `docs/SCENARIO_TEMPLATE.md`.

- **v1 (루트 선택형) 플레이:** https://webgame-kr.github.io/anatomy-of-love/v1/ — 원작 대본·문제·규칙 그대로 (`v1/` 폴더, git 태그 `v1.0`)

## 2.0 구조
| 파일 | 내용 |
|---|---|
| `index.html` · `css/style.css` | 16:9 화면 틀·디자인 |
| `js/cond.js` | 조건식 (`호감.heart >= 10 그리고 기록 x`) |
| `js/world.js` | 달력·시간대·행동 포인트·날씨·행사·캐릭터 일정·장소·행동·약속 |
| `js/events.js` | 이벤트 읽기·발생·우선순위·효과·엔딩 판정 |
| `js/data.js` | `data/index.json`에 적힌 파일 불러오기 |
| `js/stage.js` | 그림 층 (배경 → 스탠딩 3자리 → CG) |
| `js/game.js` | 화면과 진행 (자유행동·이벤트·달력·관계·엔딩) |
| `js/script.js` | 정의 파일 읽기 (+ v1 대본 문법) |
| `data/config/rules.json` | 기간·AP·관계 단계 등 숫자 (바꾸면 바로 반영) |
| `data/characters/` · `data/locations/` | 캐릭터·장소 정의 |
| `data/test/` | TEST 데이터 (정식 아님, `?test=1`에서만) |
| `data/quiz/` | 문제은행 (v1 문제 44개) |
| `data/legacy/v1/` | v1 대본 보존 (2.0은 읽지 않음) |
| `img/` | 그림 57장 (v1 4:3 그대로) |

데이터 파일을 넣거나 뺀 뒤: `node tools/build_index.js`, 그림을 넣거나 뺀 뒤: `node tools/build_assets.js`

시험: `node tools/test_world.js` · `node tools/test_events.js` · `node tools/simulate.js` · (v1 대본) `node tools/check_script.js`

로컬 실행: `python -m http.server 3800` 후 http://localhost:3800 (파일을 불러오므로 더블클릭으로는 안 열림)
