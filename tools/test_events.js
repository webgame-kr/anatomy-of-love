/* 2.0 이벤트 엔진 시험 — 읽기·점검·발생·우선순위·반복·효과·약속·미니게임·엔딩 (브라우저 없이)
 * 실행: node tools/test_events.js     (TEST 이벤트 data/test/events/ 를 씀)
 */
const fs = require('fs'), path = require('path');
process.chdir(path.join(__dirname, '..'));
const W = require('../js/world.js');
const E = require('../js/events.js');
const D = require('../js/data.js');

let pass = 0, fail = 0;
function ok(cond, name, extra = '') {
  if (cond) pass++;
  else { fail++; console.log('  실패: ' + name + (extra ? ' — ' + extra : '')); }
}
function section(t) { console.log('· ' + t); }
const throws = (fn, re) => { try { fn(); } catch (e) { return !re || re.test(e.message); } return false; };
const read = async f => fs.readFileSync(f, 'utf8');

// 이벤트를 끝까지 돌림. pick(step) → 보기 번호, mg → 미니게임 결과
function play(run, pick = () => 0, mg = 'success') {
  const says = [];
  for (let k = 0; k < 1000; k++) {
    const s = run.next();
    if (s.t === 'end') return { says, result: s.result };
    if (s.t === 'say') says.push(s.text);
    if (s.t === 'choice') run.choose(pick(s));
    if (s.t === 'minigame') run.minigame(mg);
  }
  throw new Error('끝나지 않음');
}
// day일 slot 시간대까지 시간을 보냄
function goTo(world, S, day, slot) {
  for (let k = 0; k < 500 && !(S.day === day && S.slot === slot); k++) W.advance(world, S);
  if (S.day !== day || S.slot !== slot) throw new Error(`${day}일 ${slot}에 못 감`);
}

(async () => {
  const world = await D.loadAll(read, { test: true, testOnly: true });
  const fresh = () => W.newState(world, { seed: 3, name: '테스트' });

  section('이벤트 파일 읽기·문법 오류');
  {
    const one = E.parseEvents('@이벤트 a_1\n@종류 일상\n@제목 t\n@발생 행동 talk\n@등장 heart\n: 글\n', 'x.txt');
    ok(one.length === 1 && one[0].kind === 'daily' && one[0].repeat === 'always' && one[0].trigger.action === 'talk', '머리말 읽기 (일상 = 반복 예)');
    const two = E.parseEvents('@이벤트 a\n@종류 개인\n@제목 t\n@발생 메뉴\n@반복 예\n: 1\n\n@이벤트 b\n@종류 공통\n@제목 t\n@발생 자동\n@날짜 3~\n: 2\n', 'x.txt');
    ok(two.length === 2, '한 파일에 이벤트 여러 개');
    ok(two[0].repeat === 'once' && two[0].forcedOnce, '개인 이벤트는 @반복 예여도 한 번만');
    ok(two[1].days[0] === 3 && two[1].days[1] === Infinity, '@날짜 3~');
    ok(throws(() => E.parseEvents('@이벤트 a\n@제목 t\n@발생 자동\n: x', 'x.txt'), /@종류/), '@종류 빠지면 오류');
    ok(throws(() => E.parseEvents('@이벤트 a\n@종류 일상\n@제목 t\n@발생 자동\n-> 없음', 'x.txt'), /없어요/), '없는 이름표로 이동은 오류');
    ok(throws(() => E.parseEvents('@이벤트 a\n@종류 일상\n@제목 t\n@발생 자동\n: x\n@조건 기록 a', 'x.txt'), /머리말/), '대사 뒤 머리말은 오류');
    ok(throws(() => E.parseEvents('@이벤트 a\n@종류 일상\n@제목 t\n@발생 자동\n@날기 x', 'x.txt'), /모르는 명령/), '모르는 명령은 오류');
    ok(throws(() => E.parseEvents('@이벤트 a\n@종류 일상\n@제목 t\n@발생 자동\n? : 질문\n- 하나 [뭐지]\n- 둘', 'x.txt'), /꼬리표/), '모르는 보기 꼬리표는 오류');
    ok(throws(() => E.parseEvents('@이벤트 a\n@종류 일상\n@제목 t\n@발생 자동\n? : 질문\n- 하나', 'x.txt'), /2개/), '보기 1개는 오류');
    ok(throws(() => E.parseEvents('@이벤트 a\n@종류 일상\n@제목 t\n@발생 자동\n@호감 heart 2', 'x.txt'), /\+2/), '@호감 값 모양 오류');
    ok(throws(() => E.parseEvents(': 글\n@이벤트 a', 'x.txt'), /먼저/), '@이벤트 전에 글이 있으면 오류');
    const bad = E.parseEvents('@이벤트 zz\n@종류 개인\n@제목 t\n@발생 메뉴\n@등장 ghost\n@약속 heart 3 after rooftop test_heart_first\n', 'x.txt');
    const w2 = await D.loadAll(read, { test: true, testOnly: true });
    const chk = E.addEvents(w2, bad, { test: true, testOnly: true });
    ok(chk.errors.some(e => /ghost/.test(e)), '점검: 없는 캐릭터');
    ok(chk.errors.some(e => /@발생 약속/.test(e)), '점검: 약속이 가리키는 이벤트는 @발생 약속');
    const w3 = await D.loadAll(read, { test: false });
    ok(!w3.eventList.some(ev => ev.test || ev.file.startsWith('data/test/')), 'TEST 이벤트는 test 옵션 없이는 안 읽힘');
  }

  section('보기 글이 [ ] 하나뿐');
  {
    const [ev] = E.parseEvents('@이벤트 zz\n@종류 일상\n@제목 t\n@발생 메뉴\n? : 질문\n- [PLACEHOLDER 좋아] [+2]\n- [PLACEHOLDER]\n', 'x.txt');
    const ch = ev.nodes.find(n => n.t === 'choice');
    ok(ch.options[0].text === '[PLACEHOLDER 좋아]' && ch.options[0].love === 2 && ch.options[1].text === '[PLACEHOLDER]', '[ ]만 있는 보기 글은 글로, 뒤 꼬리표는 꼬리표로');
    ok(throws(() => E.parseEvents('@이벤트 zy\n@종류 일상\n@제목 t\n@발생 메뉴\n? : 질문\n- 좋아 [+ 3]\n', 'x.txt'), /보기 꼬리표/), '글 뒤의 잘못된 꼬리표는 여전히 오류');
  }

  section('자동 이벤트 · 필수 · 예약(@다음이벤트)');
  {
    const S = fresh();
    const st = E.slotStart(world, S);
    ok(st && st.choices.length === 1 && st.choices[0].ev.id === 'test_transfer', '1일 등교: 필수 공통 이벤트', st && st.choices.map(c => c.ev.id).join());
    ok(E.slotStart(world, S) === null, '같은 시간대에 두 번 후보를 내지 않음');
    const run = E.startEvent(world, S, st.choices[0].ev, 'auto');
    ok(W.whereIs(world, S, 'heart') === 'classroom' && S.location === 'classroom', '자동 이벤트가 등장 캐릭터를 이벤트 장소로');
    const r = play(run, () => 0);
    ok(r.says[0].includes('테스트'), '{name} 바꾸기');
    ok(S.rel.heart.affection === 2 && S.flags.includes('test_flag_a'), '보기 [+2] [기록 x]');
    ok(S.rel.heart.contact, '@연락처');
    ok('test_transfer' in S.done && S.rel.heart.met === 1, '완료 기록·만남 +1');
    ok(S.ap === 1, '자동 이벤트는 AP 0 (기본)');
    W.advance(world, S);   // 오전 수업
    const q = E.slotStart(world, S);
    ok(q && q.choices[0].ev.id === 'test_followup' && q.choices[0].via === 'queued', '@다음이벤트 다음시간 → 다음 시간대 1단계', q && q.choices.map(c => c.ev.id).join());
    play(E.startEvent(world, S, q.choices[0].ev, 'queued', { queued: q.choices[0].queued }));
    ok(!S.queued.length, '예약은 한 번 실행 뒤 지워짐');
    const S2 = fresh(); W.advance(world, S2);
    ok(E.slotStart(world, S2) === null, '예약 전용 이벤트는 혼자 일어나지 않음');
  }

  section('장소 이벤트 · 행동 이벤트 · 반복');
  {
    const S = fresh();
    goTo(world, S, 1, 'lunch');
    S.location = 'classroom';
    const pe = E.placeEvent(world, S, 'classroom');
    ok(pe && pe.id === 'test_heart_first', '장소 이벤트 (심장군이 있는 교실)');
    ok((E.placeEvent(world, S, 'rooftop') || {}).id !== 'test_heart_first', '그 캐릭터가 없는 장소에서는 안 일어남');
    play(E.startEvent(world, S, pe, 'place'));
    ok(!E.placeEvent(world, S, 'classroom'), '첫만남은 한 번만');
    const talk = W.actionsAt(world, S, 'classroom').find(i => i.id === 'talk' && i.targets[0] === 'heart');
    const order = [];
    for (let k = 0; k < 3; k++) {
      const ev = E.actionEvent(world, S, talk);
      order.push(ev.id);
      play(E.startEvent(world, S, ev, 'action', { item: talk }), () => 0);
      S.day += k === 0 ? 0 : 0;
    }
    ok(order.join() === 'test_heart_talk_a,test_heart_talk_b,test_heart_talk_a', '안 본 것 먼저 → 오래전에 본 것', order.join());
    ok(S.rel.heart.affection === 1, '반복 이벤트 보기 보상은 처음 볼 때만', String(S.rel.heart.affection));
    const lungTalk = { id: 'talk', targets: ['lung'] };
    ok(!E.actionEvent(world, S, lungTalk), '다른 캐릭터 대상 행동에는 심장군 일상이 안 붙음');
  }

  section('메뉴 이벤트 · 약속');
  {
    const S = fresh();
    goTo(world, S, 1, 'after');   // 월요일 방과 후: 심장군 운동장
    const heartMenu = () => E.menuItems(world, S, 'sports_field').filter(i => i.id === 'test_heart_menu');
    ok(!heartMenu().length, '조건(지인) 전에는 메뉴에 안 보임');
    S.rel.heart.affection = 10;
    const m = heartMenu();
    ok(m.length === 1 && m[0].label.endsWith('★') && m[0].cost === 1, '메뉴 ★ 항목 (비용 기본 1)');
    ok(!E.menuItems(world, S, 'classroom').length, '다른 장소 메뉴에는 없음');
    S.location = 'sports_field';
    const r = play(E.startEvent(world, S, m[0].ev, 'menu'), () => 0);
    ok(S.ap === 1, '메뉴 이벤트가 끝난 뒤 AP 1 차감');
    const p = S.promises[0];
    ok(p && p.day === 6 && p.slot === 'weekend' && p.loc === 'park', '약속: 다음주말(6일) 주말 낮 공원', JSON.stringify(p));
    ok(W.test(world, S, require('../js/cond.js').parseCond('약속 heart')), '조건 "약속 heart"');
    goTo(world, S, 6, 'weekend');
    ok(W.whereIs(world, S, 'heart') === 'park', '약속한 날 심장군은 공원');
    const st = E.slotStart(world, S);
    ok(st && st.choices[0].via === 'promise' && st.choices[0].ev.id === 'test_heart_date', '약속 시간대 → 약속 이벤트 (2단계)');
    const aff = S.rel.heart.affection;
    play(E.startEvent(world, S, st.choices[0].ev, 'promise', { promise: st.choices[0].promise }));
    ok(S.ap === 1 && S.rel.heart.dates.length === 1 && S.rel.heart.affection === aff + 3, '데이트: AP 2 차감, 데이트 기록, @호감');
    ok(!S.promises.length && !S.broken.length, '지킨 약속은 목록에서 빠짐');
    // 못 지킨 약속
    const S2 = fresh();
    E.promise(world, S2, 'heart', '다음주말', 'weekend', 'park', 'test_heart_date');
    goTo(world, S2, 7, 'weekend');
    ok(S2.broken.includes('test_heart_date') && S2.rel.heart.trust === 0, '약속을 놓치면 약속어김 기록 (신뢰는 0 아래로 안 감)');
    // 1단계 이벤트와 겹치는 약속은 다음 날로
    const S3 = fresh();
    const p3 = E.promise(world, S3, 'heart', '1', 'commute', 'classroom', 'test_heart_date');
    ok(p3 === null, '지난(지금) 시간대 약속은 안 잡힘');
    const w4 = await D.loadAll(read, { test: true, testOnly: true });
    E.addEvents(w4, E.parseEvents('@이벤트 must8\n@종류 공통\n@제목 t\n@발생 자동\n@필수 예\n@날짜 8\n@시간 after\n: x', 'y.txt'), { test: true, testOnly: true });
    const S4 = W.newState(w4, { seed: 1 });
    const p4 = E.promise(w4, S4, 'heart', '8', 'after', 'rooftop', 'test_heart_date');
    ok(p4 && p4.day === 9, '필수 이벤트와 겹치는 약속은 다음 날로', JSON.stringify(p4));
  }

  section('행사 · 미니게임 · 저녁 메시지 · 날씨');
  {
    const S = fresh();
    goTo(world, S, 12, 'sports_am');
    const st = E.slotStart(world, S);
    ok(st && st.choices[0].ev.id === 'test_sports_open', '체육대회 날 자동 특별 이벤트');
    const run = E.startEvent(world, S, st.choices[0].ev, 'auto');
    ok(['heart', 'lung', 'kidney'].every(c => W.whereIs(world, S, c) === 'sports_field'), '등장 캐릭터 모두 운동장');
    const r = play(run, () => 0, 'success');
    ok(S.minigames.test_relay === 'success', '미니게임 결과 기록');
    ok(S.rel.heart.affection === 5, '일반(학습 아님) 미니게임 결과 보상은 그대로', String(S.rel.heart.affection));
    ok(S.ap === 0 && r.result.endSlot, '@비용 전부 → AP 0, 시간대 끝');
    const S2 = fresh();
    goTo(world, S2, 12, 'sports_am');
    E.slotStart(world, S2);
    play(E.startEvent(world, S2, world.events.test_sports_open, 'auto'), () => 0, 'skip');
    ok(S2.minigames.test_relay === 'skip' && S2.rel.heart.affection === 0, '건너뛰기도 결과로 돌아감 (보상 없음)');
    const S3 = fresh();
    goTo(world, S3, 2, 'evening');
    ok(E.slotStart(world, S3) === null, '연락처 없으면 저녁 메시지 없음');
    S3.rel.heart.contact = true; S3.autoAt = '';
    const m = E.slotStart(world, S3);
    ok(m && m.choices[0].ev.id === 'test_evening_msg' && m.choices[0].ev.screen === 'message', '저녁 메시지 (휴대폰 화면)');
    play(E.startEvent(world, S3, m.choices[0].ev, 'auto'));
    S3.autoAt = '';
    ok(E.slotStart(world, S3) === null, '@반복 하루1: 같은 날 두 번 안 됨');
    goTo(world, S3, 3, 'evening');
    ok(E.slotStart(world, S3) !== null, '@반복 하루1: 다음 날 다시');
    const S4 = fresh();
    goTo(world, S4, 3, 'after');   // 3일 = 비
    ok(W.whereIs(world, S4, 'lung') === 'science_room', '비 오는 방과 후 폐군은 과학실');
    ok(E.placeEvent(world, S4, 'science_room').id === 'test_lung_rain', '@날씨 비 장소 이벤트');
    const S5 = fresh(); goTo(world, S5, 5, 'after');
    ok(!E.placeEvent(world, S5, 'science_room'), '맑은 날에는 없음');
  }

  section('엔딩');
  {
    const S = fresh();
    ok(!E.endingCandidates(world, S).length, '아무도 안 만났으면 후보 없음');
    ok(E.commonEnding(world, S).grade === 'NORMAL_LIFE', '→ 일반 엔딩');
    S.rel.heart.met = 1; S.rel.lung.met = 1;
    S.rel.heart.affection = 30; S.rel.lung.affection = 26;
    ok(E.commonEnding(world, S).grade === 'FRIENDSHIP', '친구 2명 이상 → 우정 엔딩');
    ok(!E.endingCandidates(world, S).length, '친하기만 하면 후보 아님');
    S.rel.heart.affection = 10; S.rel.lung.affection = 5;   // 폐군은 고백 조건(10) 아래
    const fin = E.finalEvents(world, S);
    ok(fin.length === 1 && fin[0].id === 'test_final_day', '최종 이벤트');
    play(E.startEvent(world, S, fin[0], 'final'), () => 0);
    ok(S.rel.heart.canConfess && S.rel.heart.lover, '최종 이벤트: @고백가능 → [만약 고백가능] 보기 → @고백 수락');
    ok(E.endingCandidates(world, S).join() === 'heart', '연인은 후보');
    ok(E.endingFor(world, S, 'heart').grade === 'TRUE', '연인 → TRUE');
    const S2 = fresh();
    S2.rel.heart.met = 1; S2.broken.push('test_heart_date');
    ok(E.endingCandidates(world, S2).join() === 'heart' && E.endingFor(world, S2, 'heart').grade === 'BAD', '약속 어김 → BAD 조건 → 후보·BAD');
    const S3 = fresh();
    S3.rel.heart.met = 1; S3.rel.heart.canConfess = true; S3.rel.lung.met = 1; S3.rel.lung.canConfess = true;
    ok(E.endingCandidates(world, S3).length === 2, '후보 2명 (화면에서 고름)');
    ok(E.endingFor(world, S3, 'lung').grade === 'NORMAL', '조건이 없는 캐릭터는 NORMAL');
    const S4 = fresh(); S4.broken.push('test_heart_date');
    ok(!E.endingCandidates(world, S4).length, '안 만난 캐릭터는 BAD 조건이 맞아도 후보 아님');
  }

  console.log(`\n통과 ${pass} · 실패 ${fail}`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
