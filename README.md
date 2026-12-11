# 장기연애(臟器戀愛) : Anatomy of Love — 웹 미연시

장기를 의인화한 캐릭터(심장군·폐군·신장군)와 가까워지는 동안, 대화 속 문제를 풀며 생리학 기전을 익히는 학습용 비주얼 노벨.

**플레이:** https://webgame-kr.github.io/anatomy-of-love/

- 원작: 데이터프로그래밍 8조 파이썬(IDLE + Turtle) 게임. 대본 660장면·그림 57장을 그대로 옮겼다.
- 규칙(호감도, 엔딩 TRUE 45 + 필수 기전 / NORMAL 30, 타이핑 채점)은 원작과 같다.
- 기전 근거: OpenStax Anatomy & Physiology 2e. 콘텐츠 상태 DRAFT(수업 자료 쪽 대조 진행 중).

## 기능
- 타이틀, 이름 입력, 프롤로그, 캐릭터 선택(12명 중 3명 공략 가능)
- 대화창(글자 출력, 클릭·Enter·Space로 넘기기), AUTO, SKIP, LOG
- 연애 선택지, 기전 문제(재도전, 해설·근거 카드), 특별 데이트 타이핑
- 엔딩 3종과 학습 결과, 추억 앨범(인연·다시 보기·특별 데이트·기전 기록·오답 복습·학습 결과)
- 저장: 자동 저장 + 슬롯 3개 (브라우저 localStorage)

## 구조
| 파일 | 내용 |
|---|---|
| `index.html` | 화면 틀 |
| `css/style.css` | 디자인 |
| `js/game.js` | 엔진 (대본을 읽어 진행) |
| `js/script.js` | 글 대본 읽기 도구 |
| `data/game.json` | 캐릭터 목록·규칙 |
| `data/script/female/` | 대본 (프롤로그, 캐릭터별 에피소드·엔딩 글 파일) |
| `data/quiz/` | 캐릭터별 기전·문제·해설·근거·타이핑 |
| `img/` | 그림 57장 (WebP 1280×960) |
| `tools/check_script.js` | 대본 점검 도구 |
| `docs/기획서.md` | 개편 기획·세계관·캐릭터 설정 |
| `docs/대본_쓰는_법.md` | 대본 문법 |

대본을 고친 뒤: `node tools/check_script.js` → `오류 없음 ✓` 확인

로컬 실행: `python -m http.server 3800` 후 http://localhost:3800 (파일을 불러오므로 더블클릭으로는 안 열림)
