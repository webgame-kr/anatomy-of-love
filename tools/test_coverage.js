/* 2.0 — 23장 필수 시험 기준 중 node로 확인하는 것 (TEST 데이터 사용). 실행: node tools/test_coverage.js
 * 나머지 기준은 test_world / test_events / test_minigames / test_state / simulate / 미리보기에서 확인 (docs/TEST_CHECKLIST.md)
 */
const fs = require('fs'), path = require('path');
process.chdir(path.join(__dirname, '..'));
const W = require('../js/world.js');
const E = require('../js/events.js');
const D = require('../js/data.js');

let pass = 0, fail = 0;
const ok = (c, name, extra = '') => { if (c) pass++; else { fail++; console.log('  실패: ' + name + (extra ? ' — ' + extra : '')); } };
const section = t => console.log('· ' + t);
// 이벤트를 끝까지. pickFn(step) → 보기 번호 (보기 글로 고르기 쉽게)
function play(world, S, ev, via = 'menu', pickFn = () => 0, extra) {
  const run = E.startEvent(world, S, ev, via, extra);
  for (let k = 0; k < 500; k++) {
    const s = run.next();
    if (s.t === 'end') return s.result;
    if (s.t === 'choice') run.choose(pickFn(s));
    if (s.t === 'minigame') run.minigame('skip');
  }
}
const pickText = re => s => Math.max(0, s.options.findIndex(o => re.test(o.text)));
const toSlot = (world, S, day, slot) => { while (S.phase === 'play' && !(S.day === day && S.slot === slot)) W.advance(world, S); };

(async () => {
  const world = await D.loadAll(async f => fs.readFileSync(f, 'utf8'), { test: true, testOnly: true });

  section('이벤트 파일을 넣기만 하면 등록');
  {
    const idx = JSON.parse(fs.readFileSync('data/index.json', 'utf8'));
    ok(idx.testEvents.includes('data/test/events/coverage.txt'), 'build_index가 새 파일(coverage.txt)을 찾음');
    ok(['test_lung_first', 'test_group_lunch', 'test_kidney_end_true'].every(id => world.events[id]), '그 파일의 이벤트가 엔진 수정 없이 들어옴');
  }

  section('개인/그룹 · 여러 캐릭터 호감 동시 변경');
  {
    const S = W.newState(world, { seed: 1 });
    ok(world.events.test_group_lunch.kind === 'group' && world.events.test_heart_first.kind === 'first', '종류 구분 (그룹 / 첫만남)');
    play(world, S, world.events.test_group_lunch);
    ok(S.rel.heart.affection === 1 && S.rel.lung.affection === 1 && S.rel.kidney.affection === 0, '그룹 이벤트 하나로 두 사람 호감 +1, 다른 사람은 그대로');
    const a = W.actionsAt(world, (toSlot(world, S, 1, 'after'), S), 'sports_field').find(i => i.id === 'group_exercise');
    ok(a && a.targets.length >= 2, '그룹 행동은 그 장소의 여러 명이 대상', a && a.targets.join());
  }

  section('선택 결과가 뒤에 반영 · 거절한 것은 강제되지 않음');
  {
    const S = W.newState(world, { seed: 1 });
    play(world, S, world.events.test_transfer, 'auto', pickText(/호감 \+2/));
    ok(S.flags.includes('test_flag_a'), '첫날 보기 → 기록 test_flag_a');
    let echoed = false;   // 시간대 시작 이벤트를 실제로 보며 하루씩 진행
    while (S.day <= 5 && S.phase === 'play') { const st = E.slotStart(world, S); if (st) { if (st.choices[0].ev.id === 'test_flag_echo') echoed = S.day; play(world, S, st.choices[0].ev, st.choices[0].via, () => 0, st.choices[0]); } W.advance(world, S); }
    ok(echoed >= 2, '다음 날(2~5일) 그 기록으로 이벤트가 일어남', String(echoed));
    const S2 = W.newState(world, { seed: 1 });
    play(world, S2, world.events.test_transfer, 'auto', pickText(/아무 일/));
    let echo2 = false;
    while (S2.day <= 5 && S2.phase === 'play') { const st = E.slotStart(world, S2); if (st) { if (st.choices.some(c => c.ev.id === 'test_flag_echo')) echo2 = true; play(world, S2, st.choices[0].ev, st.choices[0].via, () => 0, st.choices[0]); } W.advance(world, S2); }
    ok(!echo2, '다른 보기를 고르면 2~5일 내내 열리지 않음');
    // 약속 거절
    const S3 = W.newState(world, { seed: 1 }); S3.rel.heart.affection = 10;
    play(world, S3, world.events.test_heart_menu, 'menu', pickText(/다음에/));
    ok(!S3.promises.length, '"다음에"를 고르면 약속이 안 생김');
    let forced = false;
    while (S3.phase === 'play') { const s = E.slotStart(world, S3); if (s && s.choices.some(c => c.ev.id === 'test_heart_date')) forced = true; W.advance(world, S3); }
    ok(!forced, '거절한 데이트 이벤트는 28일 동안 한 번도 시작되지 않음');
    const S4 = W.newState(world, { seed: 1 }); S4.rel.heart.affection = 10;
    play(world, S4, world.events.test_heart_menu, 'menu', pickText(/약속한다/));
    ok(S4.promises.length === 1 && S4.promises[0].event === 'test_heart_date', '"약속한다"를 고르면 약속이 생김');
  }

  section('마지막: 여러 명 중 선택 / 아무와도 연애 안 함 / 우정');
  {
    const S = W.newState(world, { seed: 1 });
    S.rel.heart.affection = 30; S.rel.lung.affection = 30; S.rel.kidney.affection = 30;
    W.meet(world, S, 'heart'); W.meet(world, S, 'lung'); W.meet(world, S, 'kidney');
    S.phase = 'ending';
    const fin = E.finalEvents(world, S);
    ok(fin.some(ev => ev.id === 'test_final_day'), '최종 이벤트');
    let opts = [];
    play(world, S, world.events.test_final_day, 'final', s => { opts = s.options.map(o => o.text); return opts.findIndex(t => /폐군/.test(t)); });
    ok(opts.length === 4, '호감 조건을 넘은 세 명 모두 고백 보기로 나옴', opts.join(' / '));
    ok(S.rel.lung.lover && !S.rel.heart.lover, '고른 사람만 연인');
    const cands = E.endingCandidates(world, S);
    ok(cands.length >= 2 && cands.includes('lung'), '엔딩 후보 여러 명 → 고를 수 있음', cands.join());
    ok(E.endingFor(world, S, 'lung').grade === 'TRUE', '연인에게 가면 TRUE');
    ok(E.endingFor(world, S, 'heart').grade === 'NORMAL', '연인이 아닌 사람에게 가면 NORMAL');
    const c = E.commonEnding(world, S);
    ok(c && c.grade === 'FRIENDSHIP', '아무에게도 안 감 + 친구 2명 이상 → 우정 엔딩', c && c.grade);
    const S2 = W.newState(world, { seed: 1 }); S2.phase = 'ending';
    ok(E.commonEnding(world, S2).grade === 'NORMAL_LIFE', '아무와도 안 친함 → 일반 엔딩');
    const S3 = W.newState(world, { seed: 1 }); S3.flags.push('test_kidney_cold'); W.meet(world, S3, 'kidney'); S3.phase = 'ending';
    ok(E.endingCandidates(world, S3).includes('kidney') && E.endingFor(world, S3, 'kidney').grade === 'BAD', 'BAD 조건(차갑게 대함) → BAD');
  }

  section('공략 3명 모두 TRUE/NORMAL/BAD 엔딩 있음');
  for (const c of world.playable) for (const g of ['TRUE', 'NORMAL', 'BAD'])
    ok(world.eventList.some(ev => ev.ending && ev.ending.char === c && ev.ending.grade === g), `${c} ${g}`);

  console.log(`\n통과 ${pass} · 실패 ${fail}`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
