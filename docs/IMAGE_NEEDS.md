# 새 그림 목록 — 장기연애 2.0 (전부 새로 그리기, 2026-12-12)

> 방침: **v1 그림은 다시 쓰지 않고 모두 새로 그린다.** 평소에는 배경과 스탠딩으로 진행하고, 중요한 이벤트에서는 그 장면만을 위한 **전용 일러스트(CG)**를 띄운다.
> 그림 프롬프트는 ChatGPT가 쓴다. 이 문서에는 파일 이름, 규격, 장면, 대본에 적힌 상황만 적었다.
> 새 그림을 이름대로 넣고 `node tools/build_assets.js`를 돌리면 끝이다. 새 그림이 없는 동안에는 지금의 옛 그림이 그대로 나온다. 옛 그림 57장은 지우지 않는다(v1이 쓴다).

## 한눈에 보기

| 묶음 | 장수 | 비고 |
|---|---|---|
| A. 배경 (16:9, 사람 없음) | 기본 16장 + 변형 약 20장 | 자유행동과 이벤트 전체 |
| B. 스탠딩 (투명) | 필수 24장, 기본 세트까지 약 35장 | 대화 장면 전체 |
| C-1. 대본에 이미 그림 자리가 있는 CG | 45장 (이벤트 36 + 엔딩 9) | 이름만 같게 그리면 대본 수정 없이 바로 바뀜 |
| C-2. 중요 장면 전용 CG (새로 추가한 자리) | 15장 | 대본에 `@CG` 줄 추가 완료 — 그림만 넣으면 뜸 |

권장 순서: **스탠딩 `_normal` 3장 → 배경 기본 16장 → 엔딩 9장 → 고백·첫만남 CG → 나머지 CG → 변형 배경·표정**

---

## A. 배경 — `img/bg/<장소>_<시간>.webp`, 16:9 (1920×1080)

### A-1. 기본 16장 (필수)
| 파일 | 장소 | 열리는 때 |
|---|---|---|
| `school_gate_day` | 학교 정문 | 등교·방과 후 |
| `classroom_day` | 2학년 교실 | 등교·점심·방과 후 (이벤트 가장 많음) |
| `hallway_day` | 복도 | 등교·점심·방과 후 |
| `rooftop_day` | 옥상 | 점심·방과 후 |
| `science_room_day` | 과학실 | 점심·방과 후 |
| `sports_field_day` | 운동장 | 등교·점심·방과 후 |
| `council_room_day` | 학생회실 | 점심·방과 후 |
| `library_day` | 도서관 | 점심·방과 후 |
| `store_day` | 매점 | 등교·점심 |
| `entrance_day` | 학교 현관 | 방과 후 (비 이벤트) |
| `park_day` | 공원 | 주말 |
| `cafe_day` | 카페 | 주말 |
| `downtown_day` | 시내 | 주말 |
| `night_road_night` | 밤길 | 마지막 날·축제 밤 |
| `home_night` | 내 방 | 매일 저녁 |
| `infirmary_day` | 보건실 | (지금 쓰는 이벤트 없음 — 맨 나중) |

### A-2. 변형 (선택, 없으면 기본이 대신 나옴)
- **노을 `_sunset`** (방과 후): 정문, 교실, 복도, 옥상, 과학실, 운동장, 학생회실, 도서관, 현관
- **비 `_day_rain` / `_sunset_rain`**: 비 오는 날은 18일·24일이다. 현관과 정문 먼저.
- **체육대회 `<장소>_sports_day`**: `sports_field_sports_day`, `classroom_sports_day`
- **축제 `<장소>_festival`**: `classroom_festival`, `hallway_festival`, `school_gate_festival`, `rooftop_festival`, `council_room_festival`
  - 축제 밤 공연 장면은 `school_gate_festival_night`가 있으면 더 좋다.

## B. 스탠딩 — `img/char/<캐릭터>/<옷>_<표정>.webp` (배경 투명)

- 캐릭터: `heart` 심장군 · `lung` 폐군 · `kidney` 신장군
- 옷: `uniform` 교복 · `gym` 체육복 · `casual` 사복
- 없는 표정은 `<옷>_normal`로, 그것도 없으면 `uniform_normal`로 대신 보인다.

### 필수 24장 (대본에서 실제로 쓰는 것)
| 캐릭터 | 교복 | 체육복 | 사복 |
|---|---|---|---|
| 심장군 | normal, smile, shy, serious | normal | normal, shy |
| 폐군 | normal, smile, shy, serious, playful | normal, smile, playful | normal, smile |
| 신장군 | normal, smile, shy, serious, glasses, flustered | — | normal |

### 기본 세트 나머지 (나중)
- 교복 공통: surprised 놀람, sad 슬픔, pout 삐짐 (×3명)
- 전용: 심장군 heartbeat 두근, 폐군 tired 지침
- 체육복·사복의 smile, shy 등은 대본에서 쓰기 시작하면 추가

> 표정: normal 기본 · smile 웃음 · shy 부끄러움 · serious 진지 · playful 장난 · glasses 안경 · flustered 당황

---

## C-1. 대본에 이미 그림 자리가 있는 CG — `img/cg/<캐릭터>/<이름>.webp`, 16:9

대본의 `@그림 heart/science_room` 줄은 `img/cg/heart/science_room.webp`가 생기면 **자동으로 새 그림을 띄운다.** 대본은 고치지 않아도 된다. CG가 떠 있는 동안 스탠딩은 숨겨진다.

| 이벤트 | 장면 | 파일 (`img/cg/…`) |
|---|---|---|
| **심장군** | | |
| heart_relay 「손을 잡았을 뿐인데」 | 계주 연습 → 손을 잡음 | `heart/sports_field`, `heart/holding_hand` |
| heart_work 「두 사람 몫의 책상」 | 축제 준비 | `heart/festival_preparation` |
| heart_science 「같은 박동」 | 과학실 | `heart/science_room` |
| heart_conflict 「혼자 남은 반장」 | 갈등 | `heart/festival_day` ※ |
| heart_resolve 「같이 해도 괜찮아」 | 화해 | `heart/classroom_shy` |
| heart_date 「시내에서 함께 걷기」 | 문구점 밖, 책갈피 봉투를 건넴, 사복 | `heart/bookshop_date` (`@CG`) |
| **폐군** | | |
| lung_first 「바람이 부는 곳」 | 옥상 첫만남 | `lung/rooftop_normal` |
| lung_run 「너에게 맞추는 속도」 | 운동장 → 같이 달림 → 음료 | `lung/sports_field`, `lung/running_together`, `lung/sports_drink` |
| lung_science 「둘만의 방과 후」 | 과학실 | `lung/science_room`, `lung/science_room_smile` |
| lung_roof 「농담이 아닌 말」 | 옥상 | `lung/rooftop_playful` |
| lung_conflict 「웃지 않는 얼굴」 | 지친 폐군 | `lung/sports_tired` |
| lung_resolve 「기다려 주는 사람」 | 옥상 → 위로 | `lung/rooftop_sad`, `lung/rooftop_comfort` |
| lung_date 「공원 산책」 | 산책 → 기침 → 벤치, 사복 | `lung/park_walk`, `lung/park_cough`, `lung/park_bench` |
| **신장군** | | |
| kidney_first 「예정에 없는 방문」 | 학생회실 첫만남 | `kidney/council_room` |
| kidney_lost 「버릴 것과 남길 것」 | 분실물 → 사진 | `kidney/lost_found`, `kidney/lost_photo` |
| kidney_science 「허용 가능한 오차」 | 과학실 → 당황 | `kidney/science_room`, `kidney/science_embarrassed` |
| kidney_key 「믿는 사람」 | 열쇠를 맡김 | `kidney/council_key` |
| kidney_conflict 「숫자로 설명할 수 없는 것」 | 갈등 | `kidney/council_conflict` |
| kidney_resolve 「기준을 바꾸는 일」 | 화해 | `kidney/council_honest` |
| kidney_rain 「비가 내리는 방과 후」 | 현관에서 기다림 → 우산 같이 씀 | `kidney/rain_waiting`, `kidney/umbrella_walk` ※ |
| kidney_date 「계획에 없던 카페」 | 카페, 사복 | `kidney/cafe_normal`, `kidney/cafe_shy` |
| **행사** | | |
| sports_afternoon 「경기가 끝난 뒤」 | 심장군 / 폐군 갈래 | `heart/sports_field` ※, `lung/sports_finish` |
| festival_afternoon 「누구와 함께할까」 | 심장군 / 폐군(→손) / 신장군 갈래 | `heart/festival_day` ※, `lung/festival_date`, `lung/festival_hand`, `kidney/festival_date` (`@CG`) |
| **엔딩 9장** | | |
| 각 TRUE / NORMAL / BAD | | `heart/true_end`, `heart/normal_end`, `heart/bad_end`, `lung/…` 3장, `kidney/…` 3장 |

- **※ 한 그림을 여러 장면이 같이 쓰는 곳**: `heart/festival_day`(갈등·축제), `heart/sports_field`(계주 연습·체육대회), `kidney/umbrella_walk`(비·마지막 날).
- 표정만 다른 짝(`cafe_normal`/`cafe_shy`, `science_room`/`science_room_smile`, `rooftop_sad`/`rooftop_comfort`)은 같은 구도에서 표정만 바꿔 그리면 작업이 줄어든다.

## C-2. 중요 장면 전용 CG (15장) — 대본에 자리 추가함 (2026-12-12)

대본에 `@CG cg/…` 줄을 넣어 두었다(대사는 그대로, 그림 줄 15개 + 행사 아침 장면 끝에 `@CG 끄기` 2개).
- 그림이 아직 없으면: 같은 자리에 옛 `@그림`이 있으면 그것이, 없으면 지금처럼 배경·스탠딩이 나온다. 앨범에도 그린 것만 칸이 생긴다.
- 고백 CG는 고백 갈래(`== *_confession`)에 들어가서 고백까지 간 사람만 본다.
- 체육대회·축제 아침 CG는 첫 장면에만 뜨고, 고르기 직전에 꺼진다.

| 우선 | 이벤트 | 왜 | 파일 (`img/` 아래) |
|---|---|---|---|
| ★ | final_day — 심장군 고백 | 지금은 `heart/night_walk`를 다시 씀 | `cg/heart/confession` |
| ★ | final_day — 폐군 고백 | 지금은 `lung/rooftop_sunset`을 다시 씀(축제 밤과 같음) | `cg/lung/confession` |
| ★ | final_day — 신장군 고백 | 지금은 `kidney/umbrella_walk`를 다시 씀(비 이벤트와 같음) | `cg/kidney/confession` |
| ★ | heart_first 「창가의 옆자리」 | 셋 중 심장군만 첫만남 그림이 없음 | `cg/heart/first` |
| ★ | festival_night_event 「마지막 공연」 — 심장군 / 폐군 / 신장군 | 지금은 다른 장면 그림을 다시 씀, 신장군은 그림 없음 | `cg/heart/festival_night`, `cg/lung/festival_night`, `cg/kidney/festival_night` |
| ★ | common_end_friendship 「우리라는 이름」 | 엔딩인데 그림 없음 | `cg/common/end_friendship` |
| ★ | common_end_normal_life 「나의 새로운 일상」 | 엔딩인데 그림 없음 | `cg/common/end_normal_life` |
| | prologue 「낯선 교문 앞」 | 게임 첫 장면 | `cg/common/prologue` |
| | sports_morning 「출발선 앞에서」 | 체육대회 시작, 세 명 체육복 | `cg/common/sports_start` |
| | sports_evening 「오늘의 사진」 | 하루를 정리하는 사진 | `cg/common/sports_photo` |
| | festival_morning 「우리들의 축제」 | 축제 시작 | `cg/common/festival_start` |
| | heart_rain / lung_rain 「비가 내리는 방과 후」 | 신장군만 비 그림이 있음 | `cg/heart/rain`, `cg/lung/rain` |

- `*_before_final` 「아직 하지 못한 말」(3개)과 `*_repair` 「다시 건네는 말」(3개)도 후보다. 장면 수를 늘리려면 이쪽부터.

## 규격
- 배경·CG: 16:9, 1920×1080 권장, webp. 새 CG는 화면을 꽉 채운다(옛 4:3처럼 양옆 흐림 없음).
- 스탠딩: 배경 투명, 위쪽 여백 없이 아래 끝을 화면 바닥에 맞춘다. 세 명이 나란히 서도 되도록 너무 넓게 퍼진 포즈는 피한다.
- 폴더: 새 그림은 `img/bg`, `img/char`, `img/cg`에만 넣는다. 옛 `img/heart|lung|kidney|common`은 그대로 둔다.
