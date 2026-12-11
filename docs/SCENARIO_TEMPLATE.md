# ANATOMY OF LOVE 2.0 — 시나리오 작성 양식 (SCENARIO_TEMPLATE)

> **규격 v0.1 (초안, 2026-12-11)** · 이 문서 하나만 보고 정식 시나리오를 쓸 수 있게 만든 양식이다.
> 엔진 쪽 자세한 규칙은 [EVENT_SCHEMA.md](EVENT_SCHEMA.md), 무엇을 몇 개 써야 하는지는 [CONTENT_REQUIREMENTS.md](CONTENT_REQUIREMENTS.md), 세계관·캐릭터 설정은 [기획서.md](기획서.md) 2부·3부.
> 아래 예시의 대사는 전부 `[PLACEHOLDER]`이다. 예시 내용을 정식 설정으로 쓰지 말 것.

---

## 0. 작성자(ChatGPT)에게 — 먼저 지킬 것
1. **바꾸지 않는 설정:** 장기연애(臟器戀愛) · ANATOMY OF LOVE, 인연고등학교, 장기 의인화 현대 학원물, 전학생 **여학생** 주인공(이름은 플레이어 입력 `{name}`), 기존 캐릭터의 성격·외형·말투·관계·상징색(기획서 3부).
2. **2.0은 한 시간선이다.** 심장군·폐군·신장군이 같은 학교, 같은 날에 함께 있다. 서로 아는 사이로 쓴다.
3. **연애가 먼저, 학습은 보조.** 일반 대화 중에 갑자기 객관식 문제를 내지 않는다. 학습은 `[미니게임]` 블록으로만, 건너뛸 수 있고, 성공 보너스는 호감 +1~2.
4. **학습을 몰라도 모든 TRUE END에 갈 수 있게** 엔딩 조건을 쓴다.
5. 다른 캐릭터와 시간을 보냈다고 **자동으로 호감을 깎지 않는다.** 질투·갈등은 조건을 정해 이벤트로 쓴다.
6. 이름표(id)는 **영어 소문자·숫자·밑줄**만. 명령어는 이 문서의 한국어 그대로.
7. 그림 파일이 아직 없어도 된다. 필요한 그림은 이름을 지어 쓰고, 각 파일 끝에 `// 필요 그림:` 메모로 모아 적는다(8장).
8. 한 번에 보낼 때는 **파일 경로를 제목으로** 붙인다:
   ````
   ### data/events/personal/heart/heart_personal.txt
   ```
   (내용)
   ```
   ````

---

## 1. 무엇을 어디에 쓰나
| 쓰는 것 | 파일 | 형식 |
|---|---|---|
| 프롤로그·공통 이야기 | `data/events/common/*.txt` | 이벤트 대본 (2~6장) |
| 일상 대화 | `data/events/daily/<캐릭터>.txt` | 〃 |
| 그룹 이벤트 | `data/events/group/*.txt` | 〃 |
| 개인 이벤트(첫 만남·개인·갈등) | `data/events/personal/<캐릭터>/*.txt` | 〃 |
| 데이트 | `data/events/date/<캐릭터>.txt` | 〃 |
| 학교 행사 | `data/events/special/<행사>/*.txt` | 〃 |
| 돌발(날씨·우연) | `data/events/random/*.txt` | 〃 |
| 저녁 메시지 | `data/events/message/<캐릭터>.txt` | 〃 |
| 엔딩 | `data/events/endings/<캐릭터>.txt`, `common.txt` | 〃 (6장) |
| 캐릭터 일정 | `data/schedules/<캐릭터>.txt` | 정의 (7-1) |
| 장소 | `data/locations/school.txt`, `outside.txt` | 정의 (7-2) |
| 행동 메뉴 | `data/actions/*.txt` | 정의 (7-3) |
| 달력·행사 | `data/config/calendar.txt`, `school_events.txt` | 정의 (7-4) |
| 미니게임 내용 | `data/minigames/*.txt` | 정의 (7-5) |

**한 파일에 이벤트를 여러 개** 넣을 수 있다. 이벤트는 `@이벤트` 줄에서 시작해 다음 `@이벤트` 줄 전까지.

---

## 2. 쓸 수 있는 이름표 (id)

**캐릭터** — 대사에서는 이름(`심장군:`), 명령에서는 id(`@호감 heart +1`)

| id | 이름 | 비고 |
|---|---|---|
| `heart` | 심장군 | 공략 |
| `lung` | 폐군 | 공략 |
| `kidney` | 신장군 | 공략 |
| `nerve` | 신경군 | 조연 (추후 공략) |
| `vessel` | 혈관군 | 조연 (추후 공략) |
| `teacher` | 담임 선생님 | 조연 |
| `muscle` | 골격근군 | 조연 |
| `stomach` | 위군 | 조연 |
| `bladder` | 방광군 | 조연 (1학년 후배, 주인공을 "선배"라 부름) |
| `adrenal` | 부신군 | 조연 |

**시간대:** `commute`(등교) · `am_class`(오전 수업) · `lunch`(점심) · `pm_class`(오후 수업) · `after`(방과 후) · `evening`(저녁) · `weekend`(주말 낮) · `weekend_evening`(주말 저녁)

**장소:** `school_gate` 정문 · `classroom` 교실 · `hallway` 복도 · `rooftop` 옥상 · `science_room` 과학실 · `sports_field` 운동장 · `council_room` 학생회실 · `library` 도서관 · `store` 매점 · `infirmary` 보건실 · `entrance` 현관 · `park` 공원 · `cafe` 카페 · `downtown` 시내 · `night_road` 밤길 · `home` 내 방
(새 장소가 필요하면 7-2 형식으로 추가해서 같이 보낸다.)

**표정:** 기본 · 웃음 · 부끄러움 · 놀람 · 진지 · 슬픔 · 삐짐 (+ 캐릭터 전용: 심장군 `두근`, 폐군 `장난` `지침`, 신장군 `안경` `당황` — 쓰면 그림 목록에 추가됨)
**위치:** 왼쪽 · 가운데 · 오른쪽 (최대 3명)
**옷:** 교복 · 체육복 · 사복 · (행사용은 이름을 지어 쓰고 그림 메모에 적기)
**날씨:** 맑음 · 흐림 · 비 · 눈
**요일:** 월 화 수 목 금 토 일 · 평일 · 주말

---

## 3. 이벤트 머리말

```
@이벤트 heart_personal_001
@종류 개인
@제목 [PLACEHOLDER 제목]
@발생 메뉴
@메뉴 심장군과 계주 연습하기
@비용 1
@장소 sports_field
@시간 after
@날짜 5~20
@등장 heart
@조건 호감.heart >= 25
@필요 heart_first
@우선순위 60
```

| 명령 | 꼭 | 쓰는 값 | 설명 |
|---|:---:|---|---|
| `@이벤트` | ✓ | id | 전체에서 하나뿐인 이름. 권장 모양 `<캐릭터>_<종류>_<번호>` |
| `@종류` | ✓ | 공통·첫만남·일상·그룹·개인·데이트·갈등·특별·돌발·메시지·미니게임·엔딩 | |
| `@제목` | ✓ | 글 | 앨범에 보임 |
| `@발생` | ✓ | 자동·메뉴·행동 <id>·장소·약속·최종 | 아래 표 |
| `@장소` | | 장소 id (여러 개는 `, `) | |
| `@시간` | | 시간대 id | |
| `@날짜` | | `3` / `3~10` / `10~` | 며칠째 |
| `@요일` | | `월,수` / `평일` / `주말` | |
| `@날씨` | | 비 | |
| `@행사` | | 행사 id | 그 행사 날에만 |
| `@등장` | | 캐릭터 id 목록 | **첫 번째 = 이 이벤트의 주인공** |
| `@조건` | | 조건식 (5장) | 여러 줄이면 모두 만족해야 함 |
| `@필요` | | 이벤트 id 목록 | 먼저 봐야 하는 이벤트 |
| `@반복` | | 아니오 · 예 · 하루1 · 주1 | 기본: 일상·메시지·미니게임은 예, 나머지 아니오 |
| `@우선순위` | | 0~100 | 기본 50. 클수록 먼저 |
| `@필수` | | 예 | 공통 이야기 중 꼭 일어나야 하는 것 |
| `@메뉴` | | 글 | `@발생 메뉴`일 때 메뉴 이름 |
| `@비용` | | 숫자 · 전부 | 행동 포인트. 메뉴 기본 1, 자동 기본 0. 데이트 보통 2 |
| `@화면` | | 대화 · 메시지 | 메시지 = 휴대폰 화면 (저녁) |
| `@엔딩` | | `heart TRUE` 등 | 엔딩 이벤트만 |

**`@발생` 고르기**
| 값 | 언제 | 쓰는 곳 |
|---|---|---|
| `자동` | 그 시간대가 시작되면 저절로 | 공통 이야기, 행사, 수업 중 사건, 저녁 메시지 |
| `메뉴` | 조건이 맞으면 장소 메뉴에 ★로 보이고, 플레이어가 고르면 | 개인 이벤트, 데이트 신청, 특별한 활동 |
| `행동 <id>` | 플레이어가 그 일반 행동(예: `talk`)을 골랐을 때, 연결된 것 중 하나 | 일상 대화 묶음, 그룹 활동 |
| `장소` | 그 장소에 들어가는 순간 | 첫 만남, 우연한 만남 |
| `약속` | `@약속`으로 잡은 날·시간대에만 (약속 없이는 안 일어남) | 데이트 |
| `최종` | 마지막 날이 끝난 뒤 엔딩 직전 | 최종 고백일 |

**우선 순서** (같은 때 여러 개가 맞을 때): ① 필수 공통 → ② 약속 → ③ 행사·기간 한정 특별 → ④ 첫만남·개인·데이트·갈등·그룹·돌발 → ⑤ 일상·메시지. 같은 순서끼리는 `@우선순위`, 그래도 같으면 플레이어가 고른다.

---

## 4. 이벤트 몸말

### 4-1. 대사와 흐름
```
: 내레이션은 콜론으로 시작한다.
심장군: 대사.
심장군(웃음): 표정을 바꾸며 대사.
  두 칸 들여 쓰면 같은 대사가 이어진다.
{name}: 주인공 대사. {name}은 플레이어 이름이 된다.
// 메모는 게임에 안 나온다.
```

### 4-2. 선택지
```
? 심장군: [PLACEHOLDER 질문]
- [PLACEHOLDER 보기 1] [+2]
  심장군(부끄러움): [PLACEHOLDER 반응]
  @신뢰 heart +1
- [PLACEHOLDER 보기 2] [기록 heart_refused_help]
  심장군(기본): [PLACEHOLDER 반응]
- [PLACEHOLDER 보기 3] [만약 호감.heart >= 45] -> 고백_장면
```
| 보기 뒤에 붙이는 것 | 뜻 |
|---|---|
| `[+2]` / `[-1]` | 이 이벤트 주인공(`@등장` 첫 번째)의 호감 |
| `[기록 이름]` | 선택 기록 (나중 대사·이벤트·엔딩 조건에 씀) |
| `[만약 조건]` | 조건이 맞을 때만 이 보기가 보임 |
| `-> 이름표` | 고르면 그 장면으로 |

- 보기 밑에 **두 칸 들여 쓴 줄**이 그 보기를 골랐을 때의 장면. 들여쓰기가 끝나면 다음 공통 줄로 이어진다.
- 다른 캐릭터 호감·신뢰는 들여 쓴 줄 안에 `@호감 lung +1`처럼.
- **거절한 보기의 결과를 나중 대사에서 강제하지 않는다** — 나중 대사가 선택에 따라 달라야 하면 `[만약 기록 …]`으로 나눈다.

### 4-3. 장면 나누기
```
== 이름표          ← 장면 이름 (한 이벤트 안에서 하나뿐)
-> 이름표          ← 그 장면으로 이동
-> 끝              ← 이벤트 끝
[만약 기록 x] 심장군: 이 기록이 있을 때만 나오는 한 줄
[만약 !기록 x] -> 다른_장면
```
갈린 장면은 끝에 `-> 합류` 같은 이름표로 다시 모으거나 `-> 끝`으로 끝낸다.

### 4-4. 관계·상태 바꾸기 (이벤트 안의 대화·선택은 행동 포인트를 쓰지 않는다)
| 명령 | 예 |
|---|---|
| `@호감 <캐릭터> <±n>` | `@호감 lung +2` |
| `@신뢰 <캐릭터> <±n>` | `@신뢰 kidney +1` |
| `@기록 <이름>` / `@기록지움 <이름>` | `@기록 festival_with_lung` |
| `@연락처 <캐릭터>` | 연락처 교환 → 저녁 메시지가 열림 |
| `@약속 <캐릭터> <날> <시간대> <장소> <이벤트id>` | `@약속 kidney 다음주말 weekend cafe kidney_date_001` |
| `@약속취소 <이벤트id>` | |
| `@고백 <캐릭터> <수락/거절/보류>` | `@고백 heart 수락` → 연인 |
| `@연인해제 <캐릭터>` | |
| `@고백가능 <캐릭터>` | 마지막 날 엔딩 후보로 올림 |
| `@일정 <캐릭터> <장소> <지금/오늘/내일/n일>` | `@일정 lung infirmary 오늘` (그 동안 거기 있음) |
| `@다음이벤트 <이벤트id> <다음시간/내일>` | 이어지는 사건 예약 |
| `@완료 <이벤트id>` | 다른 이벤트를 본 것으로 처리 (다른 갈래 닫기) |
| `@시간끝` | 이 이벤트 뒤 바로 다음 시간대로 |

`<날>`: `12`(12일째) · `+2`(이틀 뒤) · `다음주말` · `다음평일`

**호감 변화 기준 (임시 밸런스):** 일상 대화 +1 · 공동 활동 +1~2 · 좋은 선택 +1~3 · 데이트 +4~6 · 중요한 개인 이벤트 +3~5 · 학습 미니게임 성공 추가 +1~2 · 관계에 나쁜 선택 −1~−3.
행동 메뉴 자체가 주는 기본 보상(보통 +1)이 따로 있으니, 일상 이벤트 안에서는 0~+1이면 충분하다.

### 4-5. 그림
| 명령 | 뜻 |
|---|---|
| `@배경 <이름>` | 배경 바꾸기. 장소에 들어가면 그 장소 배경이 자동으로 깔리므로 **장소를 옮길 때만** 쓴다 |
| `@캐릭터 <캐릭터> <표정> <위치>` | 스탠딩 등장 (`@캐릭터 heart 기본 왼쪽`) |
| `@표정 <캐릭터> <표정>` | 표정만 (대사 `심장군(웃음):`으로도 바뀜) |
| `@옷 <캐릭터> <옷>` | 옷 갈아입기 (`@옷 heart 체육복`) |
| `@퇴장 <캐릭터>` / `@퇴장 모두` | |
| `@CG <경로>` / `@CG 끄기` | 특별한 순간 그림. 경로 예: `cg/heart/relay_finish` |
| `@그림 <경로>` | 옛 그림(4:3) 그대로 쓰기. 경로 예: `lung/festival_hand` (8장 목록) |

- 스탠딩은 최대 3명. 말하는 사람이 자동으로 밝아진다.
- 이벤트가 끝나면 스탠딩·CG는 치워진다.

### 4-6. 미니게임
```
[미니게임 순서 heart_conduction] [PLACEHOLDER 제목]
소개> 심장군: [PLACEHOLDER 시작 전 대사]
성공> 심장군(웃음): [PLACEHOLDER]
성공> @호감 heart +1
부분> 심장군: [PLACEHOLDER]
실패> 심장군: [PLACEHOLDER]
건너뜀> 심장군: [PLACEHOLDER]
```
- 종류: `순서`(순서 맞추기) · `타이밍`(누르는 때 맞추기) · `퀴즈`(기존 문제은행 문제 id) · `타이핑`(기존 타이핑 세트 기전 id)
- 결과는 성공 · 부분 · 실패 · 건너뜀. 줄을 안 쓴 결과는 그냥 지나감. 결과 줄에 `-> 이름표`도 가능.
- **실패·건너뜀이어도 이야기와 연애가 계속되게** 쓴다. 학습 미니게임 보너스는 `@호감 +1~2`까지.
- 내용(순서 항목, 타이밍 설정)은 7-5 형식으로 `data/minigames/`에.

---

## 5. 조건식 (`@조건`, `[만약 …]`, 보기 `[만약 …]`)
| 쓰는 법 | 뜻 |
|---|---|
| `호감.heart >= 25` · `신뢰.lung >= 5` | 수치 (`>= > <= < == !=`) |
| `만남.kidney >= 3` · `개인.heart >= 2` · `데이트.lung >= 1` | 만난 날·개인 활동·데이트 횟수 |
| `단계.heart >= 친구` | 관계 단계 (띄어쓰기 없이): 첫만남 → 지인 → 친구 → 썸 → 특별한관계 → 고백가능 |
| `날짜 >= 10` · `남은날 <= 3` | |
| `기록 이름` | 선택 기록 |
| `완료 이벤트id` | 그 이벤트를 봄 |
| `연인 heart` · `연인없음` · `고백 heart 거절` · `고백가능 lung` | |
| `약속 kidney` · `약속어김 kidney_date_001` · `연락처 heart` | |
| `날씨 비` · `행사 festival` · `요일 토` · `시간 lunch` · `장소 rooftop` · `있음 lung` | 지금 상황 (`있음` = 지금 장소에 있음) |
| `미니게임 heart_conduction 성공` | 성공 · 부분 · 실패 · 건너뜀 · 성공이상 |
| `가장높음 heart` | 공략 캐릭터 중 호감 1위 |

- `!` = 아님, `그리고`, `또는`, `( )` 괄호. 예: `@조건 (호감.lung >= 45 그리고 완료 lung_personal_003) 또는 기록 lung_promise`
- 엔딩 조건에 학습·미니게임 결과를 쓰지 않는다.

---

## 6. 엔딩 쓰는 법
캐릭터마다 TRUE · NORMAL · BAD 3개, 공통 2개(FRIENDSHIP · NORMAL_LIFE).

**마지막 날이 끝나면 엔진이:**
1. `@발생 최종` 이벤트(최종 고백일 등)를 먼저 보여 준다.
2. 엔딩 후보(연인이거나, `@고백가능`이거나, 그 캐릭터의 TRUE·BAD 조건이 맞는 공략 캐릭터)를 찾는다.
3. 후보가 2명 이상이면 **플레이어가 고른다**("아무에게도 가지 않는다" 보기 포함). 1명이면 그 사람.
4. 그 캐릭터의 엔딩을 TRUE → NORMAL → BAD 순서로 조건 검사, 처음 맞는 것을 보여 준다. 단 `@조건`을 안 쓴 NORMAL은 "아무것도 안 맞을 때" 쓰는 기본값이라 BAD 뒤에 검사한다.
5. 후보가 없으면(또는 아무에게도 안 가면) 공통 엔딩: FRIENDSHIP 조건이 맞으면 우정 엔딩, 아니면 평범한 학교생활 엔딩.

**만나지 않은 캐릭터의 BAD END는 나오지 않는다.** BAD는 "깊어졌지만 갈등을 풀지 못했다 / 고백이 어긋났다" 같은 조건으로.

```
@이벤트 heart_end_true
@종류 엔딩
@엔딩 heart TRUE
@제목 [PLACEHOLDER]
@조건 연인 heart
@조건 완료 heart_conflict_001

@그림 heart/true_end
: [PLACEHOLDER]
심장군: [PLACEHOLDER]

@이벤트 heart_end_normal
@종류 엔딩
@엔딩 heart NORMAL
@제목 [PLACEHOLDER]
@조건 단계.heart >= 썸

: [PLACEHOLDER]

@이벤트 heart_end_bad
@종류 엔딩
@엔딩 heart BAD
@제목 [PLACEHOLDER]
@조건 단계.heart >= 썸 그리고 !완료 heart_conflict_001

: [PLACEHOLDER]

@이벤트 common_end_friendship
@종류 엔딩
@엔딩 공통 FRIENDSHIP
@제목 [PLACEHOLDER]
@조건 단계.heart >= 친구 그리고 단계.lung >= 친구

: [PLACEHOLDER]

@이벤트 common_end_normal_life
@종류 엔딩
@엔딩 공통 NORMAL_LIFE
@제목 [PLACEHOLDER]

: [PLACEHOLDER]
```

---

## 7. 정의 파일 (이벤트가 아닌 데이터)
모양: `== 종류 id` 다음 줄부터 `항목: 값`. `//`는 메모.

### 7-1. 일정 `data/schedules/<캐릭터>.txt`
```
== 일정 lung
기본: -
평일 commute: school_gate
평일 lunch: rooftop
월,수,금 after: sports_field
화,목 after: rooftop
비 after: science_room
행사 sports_day: sports_field
주말: -
```
- 줄 모양: `[요일/평일/주말/날씨/행사 id] [시간대] [만약 조건]: 장소 또는 -` (`-` = 없음)
- **아래 줄이 위 줄을 덮는다.** 그래서 한 시간대에 한 장소에만 있다.
- 주말 데이트는 약속(`@약속`)으로 만나는 것이 기본. 주말에 "우연히" 만나는 곳을 두고 싶으면 `토 weekend: park`처럼.

### 7-2. 장소 `data/locations/*.txt`
```
== 장소 rooftop
이름: 옥상
구역: 학교
열림: lunch, after
배경: rooftop
옛그림: lung/rooftop_normal
설명: [PLACEHOLDER 한 줄]
조건: 완료 lung_first
```

### 7-3. 행동 `data/actions/*.txt`
```
== 행동 talk
이름: {캐릭터}에게 말 걸기
종류: 개인
비용: 1
장소: 전체
대상: 각자
보상: 호감 +1
반복감소: 예

== 행동 group_exercise
이름: 다 같이 운동하기
종류: 그룹
비용: 1
장소: sports_field
시간: after
대상: 모두
최소인원: 2
보상: 호감 +1
```
- `대상: 각자` = 장소에 있는 캐릭터마다 메뉴가 하나씩 생김.
- 행동을 고르면 `@발생 행동 talk`인 이벤트 중 조건에 맞는 하나가 나온다. **일상 이벤트는 캐릭터·장소마다 여러 개** 써 두면 반복이 덜하다.

### 7-4. 달력·행사 `data/config/calendar.txt`, `school_events.txt`
```
== 날 1
행사: transfer_day
== 날 12
행사: sports_day
날씨: 맑음

== 행사 sports_day
이름: 체육대회
시간표: sports_am(오전 경기, 1), sports_lunch(점심, 1), sports_pm(오후 경기, 1), evening
장소: sports_field, classroom
기간: 8~11
```
- `시간표`의 `id(이름, 행동 포인트)`가 그날만 쓰는 시간대가 된다. 이벤트 `@시간`에 그 id를 쓴다.

### 7-5. 미니게임 내용 `data/minigames/*.txt`
```
== 순서 heart_conduction
설명: [PLACEHOLDER 규칙 한 줄]
항목: 동방결절 / 방실결절 / 히스속 / 좌우 다발갈래 / 푸르키녜 섬유
학습: 예
근거: OpenStax A&P 2e 19.2절

== 타이밍 relay_baton
설명: [PLACEHOLDER]
횟수: 5
속도: 1.0
범위: 0.15
```
학습 미니게임은 `근거:`(교재 단원)를 꼭 적는다.

---

## 8. 그림 이름 짓기
| 종류 | 경로 | 예 |
|---|---|---|
| 배경 | `bg/<장소>` (시간·날씨 변형은 엔진이 `_sunset`, `_night`, `_rain`을 붙여 찾음) | `@배경 rooftop` |
| 스탠딩 | `char/<캐릭터>/<옷>_<표정>` | (명령으로 자동) |
| 이벤트 CG | `cg/<캐릭터 또는 common>/<장면>` | `@CG cg/heart/relay_finish` |
| 옛 그림 (지금 있는 57장) | `<폴더>/<이름>` | `@그림 lung/festival_hand` |

**지금 있는 옛 그림** (그대로 `@그림`으로 쓸 수 있음, 4:3):
- common: school_gate, hallway, classroom
- heart: classroom_normal, classroom_shy, festival_preparation, sports_field, holding_hand, science_room, festival_day, night_walk, true_end, normal_end, bad_end
- lung: rooftop_normal, rooftop_playful, rooftop_sad, rooftop_comfort, rooftop_sunset, sports_field, running_together, sports_drink, sports_tired, sports_finish, science_room, science_room_smile, park_walk, park_cough, park_bench, festival_day, festival_date, festival_hand, true_end, normal_end, bad_end
- kidney: council_room, council_glasses, council_conflict, council_honest, council_key, lost_found, lost_photo, science_room, science_embarrassed, cafe_normal, cafe_shy, festival_day, rain_waiting, umbrella_walk, true_end, normal_end, bad_end

새 CG가 필요하면 파일 끝에:
```
// 필요 그림: cg/heart/relay_finish — 계주 결승선, 심장군이 숨을 고르며 주인공을 봄(주인공 얼굴 안 보임), 노을, 16:9
```

---

## 9. 전체 예시 (모든 대사 PLACEHOLDER)

### 9-1. 일상 대화 묶음 — `data/events/daily/heart.txt`
```
@이벤트 heart_daily_001
@종류 일상
@제목 [PLACEHOLDER]
@발생 행동 talk
@등장 heart
@장소 classroom
@시간 commute, lunch

@캐릭터 heart 기본 가운데
심장군: [PLACEHOLDER 짧은 대화]
{name}: [PLACEHOLDER]
심장군(웃음): [PLACEHOLDER]

@이벤트 heart_daily_002
@종류 일상
@제목 [PLACEHOLDER]
@발생 행동 talk
@등장 heart
@조건 단계.heart >= 친구

@캐릭터 heart 기본 가운데
심장군: [PLACEHOLDER]
[만약 기록 heart_lunch_together] 심장군(부끄러움): [PLACEHOLDER 점심 이야기를 기억함]
```

### 9-2. 첫 만남 — `data/events/personal/lung/lung_first.txt`
```
@이벤트 lung_first
@종류 첫만남
@제목 [PLACEHOLDER]
@발생 장소
@장소 rooftop
@등장 lung
@우선순위 80

@캐릭터 lung 기본 가운데
: [PLACEHOLDER]
폐군(장난): [PLACEHOLDER]

? 폐군: [PLACEHOLDER]
- [PLACEHOLDER] [+2]
  폐군(웃음): [PLACEHOLDER]
- [PLACEHOLDER]
  폐군: [PLACEHOLDER]
@연락처 lung
```

### 9-3. 그룹 활동 (여러 명 호감 따로) — `data/events/group/sports.txt`
```
@이벤트 group_sports_001
@종류 그룹
@제목 [PLACEHOLDER]
@발생 행동 group_exercise
@장소 sports_field
@등장 heart, lung

@캐릭터 heart 기본 왼쪽
@캐릭터 lung 웃음 오른쪽
: [PLACEHOLDER]

? 폐군: [PLACEHOLDER]
- 심장군과 계주 연습을 한다
  @호감 heart +2
  @기록 practiced_relay_heart
  심장군(진지): [PLACEHOLDER]
- 폐군과 달리기를 한다
  @호감 lung +2
  @기록 ran_with_lung
  폐군(웃음): [PLACEHOLDER]
- 셋이 함께 뛴다
  @호감 heart +1
  @호감 lung +1
  : [PLACEHOLDER]
- 옆에서 응원한다
  @신뢰 heart +1
  @신뢰 lung +1
  심장군(부끄러움): [PLACEHOLDER]
  폐군(장난): [PLACEHOLDER]
```

### 9-4. 약속 → 데이트 — `data/events/date/kidney.txt`
```
@이벤트 kidney_invite_001
@종류 개인
@제목 [PLACEHOLDER]
@발생 메뉴
@메뉴 신장군에게 주말 계획 물어보기
@비용 1
@장소 council_room
@시간 after
@요일 목,금
@등장 kidney
@조건 단계.kidney >= 친구 그리고 !약속 kidney

신장군: [PLACEHOLDER]
? 신장군: [PLACEHOLDER 주말에 시간 되나?]
- [PLACEHOLDER 좋아]
  @약속 kidney 다음주말 weekend cafe kidney_date_001
  신장군(안경): [PLACEHOLDER]
- [PLACEHOLDER 이번 주는 어려워]
  신장군: [PLACEHOLDER]

@이벤트 kidney_date_001
@종류 데이트
@제목 [PLACEHOLDER]
@발생 약속
@장소 cafe
@등장 kidney
@비용 2

@배경 cafe
@옷 kidney 사복
@캐릭터 kidney 기본 가운데
: [PLACEHOLDER]
@호감 kidney +5
@CG cg/kidney/cafe_date
신장군(부끄러움): [PLACEHOLDER]
@CG 끄기

@이벤트 kidney_promise_broken
@종류 갈등
@제목 [PLACEHOLDER]
@발생 메뉴
@메뉴 신장군에게 사과하기
@장소 council_room
@등장 kidney
@조건 약속어김 kidney_date_001

신장군(진지): [PLACEHOLDER]
```

### 9-5. 날씨 돌발 — `data/events/random/rain.txt`
```
@이벤트 kidney_rain_001
@종류 돌발
@제목 [PLACEHOLDER]
@발생 장소
@장소 entrance
@시간 after
@날씨 비
@등장 kidney
@조건 단계.kidney >= 썸

@그림 kidney/rain_waiting
: [PLACEHOLDER]
? 신장군: [PLACEHOLDER]
- [PLACEHOLDER 같이 쓰자] [+3] [기록 kidney_umbrella]
  @그림 kidney/umbrella_walk
  신장군: [PLACEHOLDER]
- [PLACEHOLDER 먼저 갈게]
  신장군: [PLACEHOLDER]
@시간끝
```

### 9-6. 학교 행사 — `data/events/special/sports_day/lunch.txt`
```
@이벤트 sports_day_lunch
@종류 특별
@제목 [PLACEHOLDER]
@발생 자동
@행사 sports_day
@시간 sports_lunch
@장소 sports_field
@등장 heart, lung, kidney

: [PLACEHOLDER 점심시간]
? : 누구와 점심을 먹을까?    // 화자 없는 질문은 "? : 글"
- 심장군 [기록 sports_lunch_heart]
  @호감 heart +2
  -> 끝
- 폐군 [기록 sports_lunch_lung]
  @호감 lung +2
  -> 끝
- 신장군 [기록 sports_lunch_kidney]
  @호감 kidney +2
  -> 끝
- 다 같이 [기록 sports_lunch_all]
  @호감 heart +1
  @호감 lung +1
  @호감 kidney +1

@이벤트 sports_day_relay_heart
@종류 특별
@제목 [PLACEHOLDER]
@발생 자동
@행사 sports_day
@시간 sports_pm
@등장 heart
@조건 기록 practiced_relay_heart
@우선순위 70

@CG cg/heart/relay_finish
심장군: [PLACEHOLDER]
```

### 9-7. 저녁 메시지 — `data/events/message/heart.txt`
```
@이벤트 heart_msg_001
@종류 메시지
@제목 [PLACEHOLDER]
@발생 자동
@시간 evening
@화면 메시지
@등장 heart
@조건 연락처 heart 그리고 완료 heart_personal_001
@반복 아니오

심장군: [PLACEHOLDER 메시지]
? : 답장
- [PLACEHOLDER] [+1]
  심장군: [PLACEHOLDER]
- [PLACEHOLDER]
  심장군: [PLACEHOLDER]
```

### 9-8. 고백 — `data/events/personal/heart/heart_confess.txt`
```
@이벤트 heart_confess
@종류 개인
@제목 [PLACEHOLDER]
@발생 메뉴
@메뉴 심장군과 하교하기 ★
@비용 2
@장소 school_gate
@시간 after
@등장 heart
@조건 단계.heart >= 고백가능 그리고 완료 heart_conflict_001

@배경 night_road
@캐릭터 heart 진지 가운데
심장군: [PLACEHOLDER]
? 심장군: [PLACEHOLDER 고백]
- [PLACEHOLDER 받아들인다]
  @고백 heart 수락
  @CG cg/heart/confession
  심장군(두근): [PLACEHOLDER]
- [PLACEHOLDER 조금만 시간을 줘]
  @고백 heart 보류
  @고백가능 heart
  심장군: [PLACEHOLDER]
- [PLACEHOLDER 거절한다]
  @고백 heart 거절
  심장군(슬픔): [PLACEHOLDER]
```

---

## 10. 보내기 전 확인 목록
- [ ] 모든 이벤트에 `@이벤트` `@종류` `@제목` `@발생`이 있다
- [ ] id가 겹치지 않는다 (영어 소문자·숫자·밑줄)
- [ ] 명령에는 캐릭터 **id**(`heart`), 대사 줄에는 캐릭터 **이름**(`심장군:`)
- [ ] 선택지는 보기 2개 이상, 보기 장면은 두 칸 들여쓰기
- [ ] `-> 이름표`의 이름표가 같은 이벤트 안에 있다
- [ ] 일반 대화 중 갑작스러운 문제 없음, 학습은 `[미니게임]`으로만, 실패·건너뜀에도 이야기가 이어짐
- [ ] 엔딩 조건에 학습 결과를 쓰지 않았다
- [ ] 다른 캐릭터와 만났다는 이유만으로 호감을 깎지 않았다
- [ ] 필요한 새 그림을 `// 필요 그림:`으로 적었다
- [ ] 캐릭터 말투가 기획서 3부와 맞다 (심장군 짧은 반말·단답 / 폐군 가벼운 반말·질문형 / 신장군 문어체 반말 "~군." / 방광군 존댓말)
