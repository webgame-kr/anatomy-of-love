/* 2.0 미니게임·학교 행사 시험 (브라우저 없이) — 실행: node tools/test_minigames.js */
const fs = require('fs'), path = require('path');
process.chdir(path.join(__dirname, '..'));
const W = require('../js/world.js');
const E = require('../js/events.js');
const D = require('../js/data.js');
const M = require('../js/minigame.js');
const SP = require('../js/script.js');

let pass = 0, fail = 0;
const ok = (c, name, extra = '') => { if (c) pass++; else { fail++; console.log('  실패: ' + name + (extra ? ' — ' + extra : '')); } };
const section = t => console.log('· ' + t);
const throws = (fn, re) => { try { fn(); } catch (e) { return !re || re.test(e.message); } return false; };
const read = async f => fs.readFileSync(f, 'utf8');
function play(run, mg) {
  for (let k = 0; k < 1000; k++) {
    const s = run.next();
    if (s.t === 'end') return s.result;
    if (s.t === 'choice') run.choose(0);
    if (s.t === 'minigame') run.minigame(mg);
  }
}

(async () => {
  const world = await D.loadAll(read, { test: true, testOnly: true });

  section('채점');
  {
    const it = ['a', 'b', 'c', 'd'];
    ok(M.gradeOrder(['a', 'b', 'c', 'd'], it).result === 'success', '순서: 전부 맞음 = 성공');
    ok(M.gradeOrder(['a', 'b', 'd', 'c'], it).result === 'partial', '순서: 절반 맞음 = 부분');
    ok(M.gradeOrder(['b', 'a', 'd', 'c'], it).result === 'fail', '순서: 하나도 제자리 아님 = 실패');
    ok(M.gradeOrder(['a'], it).result === 'fail' && M.gradeOrder(['a'], it).right === 1, '순서: 시간 끝나 일부만 놓음');
    ok(M.gradeTiming(4, 5) === 'success' && M.gradeTiming(5, 5) === 'success', '타이밍: 5번 중 4+ = 성공');
    ok(M.gradeTiming(2, 5) === 'partial' && M.gradeTiming(3, 5) === 'partial', '타이밍: 2~3 = 부분');
    ok(M.gradeTiming(1, 5) === 'fail', '타이밍: 1 이하 = 실패');
    ok(M.timingHit(0.5, 0.5, 0.2) && M.timingHit(0.59, 0.5, 0.2) && !M.timingHit(0.62, 0.5, 0.2), '타이밍: 초록 칸 안/밖');
    const xs = Array.from({ length: 50 }, (_, i) => M.sweep(i * 0.13, 1.3));
    ok(xs.every(x => x >= 0 && x <= 1), '타이밍: 표시는 0~1 안에서 왕복');
    ok(M.gradeQuiz(true, false) === 'success' && M.gradeQuiz(false, true) === 'partial' && M.gradeQuiz(false, false) === 'fail', '퀴즈: 한 번에/재도전/틀림');
    ok(M.typingMatch(' SA node ', ['동방결절', 'SA node']) && M.typingMatch('동방 결절', ['동방결절']) && !M.typingMatch('방실결절', ['동방결절']), '타이핑: 띄어쓰기·대소문자 무시');
    ok(M.gradeTyping(5, 5) === 'success' && M.gradeTyping(3, 5) === 'partial' && M.gradeTyping(2, 5) === 'fail', '타이핑: v1 채점');
  }

  section('미니게임 내용 읽기·찾기');
  {
    ok(Object.keys(world.quiz.questions).length === 44, '문제은행 44문항', String(Object.keys(world.quiz.questions).length));
    ok(Object.values(world.quiz.questions).every(q => q.ask), '모든 문제에 질문 글 (v1 대본에서 옮김)');
    const q = E.minigameDef(world, '퀴즈', 'heartep2_q1');
    ok(q && q.kind === 'quiz' && q.learn && q.q.options.length === 3 && q.mech, '퀴즈 = 문제은행 문제 (학습)');
    const t = E.minigameDef(world, '타이핑', 'heart.conduction');
    ok(t && t.items.length === 5 && t.learn, '타이핑 = 문제은행 타이핑 세트 (학습)');
    const o = E.minigameDef(world, '순서', 'test_order');
    ok(o && o.items.length === 4 && o.learn && o.time === 40, '순서 정의 (항목 / 시간 / 학습)');
    const r = E.minigameDef(world, '타이밍', 'test_relay');
    ok(r && r.count === 5 && r.range === 0.18 && !r.learn, '타이밍 정의 (학습 아님)');
    ok(!E.minigameDef(world, '순서', 'test_relay'), '종류가 다르면 못 찾음');
    const bad = src => () => W.buildWorld(world.rules, SP.parseDefs(src, 'x.txt'));
    ok(throws(bad('== 순서 a\n항목: 하나'), /2개 이상/), '순서 항목 1개는 오류');
    ok(throws(bad('== 타이밍 a\n범위: 1.5'), /0~1/), '타이밍 범위 1 이상은 오류');
    ok(throws(bad('== 퍼즐 a\n설명: x'), /모르는 정의 종류/), '모르는 정의 종류는 오류');
    const w2 = await D.loadAll(read, { test: true, testOnly: true });
    const chk = E.addEvents(w2, E.parseEvents('@이벤트 zz\n@종류 미니게임\n@제목 t\n@발생 메뉴\n[미니게임 퀴즈 no_such_q] t\n\n@이벤트 zy\n@종류 미니게임\n@제목 t\n@발생 메뉴\n[미니게임 퍼즐 x] t', 'y.txt'), { test: true, testOnly: true });
    ok(chk.errors.some(e => /no_such_q/.test(e)) && chk.errors.some(e => /모르는 미니게임 종류/.test(e)), '점검: 없는 문제·모르는 종류');
  }

  section('결과 → 이벤트 · 학습 보너스 상한');
  {
    const S = W.newState(world, { seed: 1 });
    play(E.startEvent(world, S, world.events.test_study_order, 'menu'), 'success');
    ok(S.minigames.test_order === 'success' && S.rel.heart.affection === world.rules.minigameBonusMax, '학습 미니게임 보너스 +3 → 상한 2', String(S.rel.heart.affection));
    const S2 = W.newState(world, { seed: 1 });
    play(E.startEvent(world, S2, world.events.test_play_relay, 'menu'), 'success');
    ok(S2.rel.heart.affection === 3, '일반 미니게임 보너스는 그대로 +3');
    const S3 = W.newState(world, { seed: 1 });
    const r = play(E.startEvent(world, S3, world.events.test_study_quiz, 'menu'), 'skip');
    ok(S3.minigames.heartep2_q1 === 'skip' && S3.rel.heart.affection === 0 && r, '건너뛰어도 이벤트는 끝까지 (보상 없음)');
    ok(W.test(world, S, require('../js/cond.js').parseCond('미니게임 test_order 성공이상')), '조건 "미니게임 id 성공이상"');
    const S4 = W.newState(world, { seed: 1 });
    play(E.startEvent(world, S4, world.events.test_study_quiz, 'menu'), 'success');
    play(E.startEvent(world, S4, world.events.test_study_quiz, 'menu'), 'success');
    ok(S4.rel.heart.affection === 2, '반복 미니게임 보너스는 처음 한 번만', String(S4.rel.heart.affection));
  }

  section('학교 행사');
  {
    const S = W.newState(world, { seed: 1 });
    while (S.day < 12) W.advance(world, S);
    ok(W.slotsOf(world, 12).map(s => s.id).join() === 'sports_am,sports_lunch,sports_pm,evening', '행사 날 시간표');
    ok(S.slot === 'sports_am' && S.ap === 1, '행사 시간대 AP');
    ok(W.openLocations(world, S).map(l => l.id).sort().join() === 'classroom,sports_field', '행사 날에는 행사 장소만 열림');
    ok(W.dayInfo(world, S, 9).periodEvents.some(e => e.id === 'sports_day'), '준비 기간(8~11) 표시');
    const S2 = W.newState(world, { seed: 1 });
    while (S2.day < 11) W.advance(world, S2);
    const p = W.addPromise(world, S2, 'heart', '12', 'after', 'rooftop', 'test_heart_date');
    ok(p && p.day === 15, '행사 날에 없는 시간대 약속은 다음 평일로 (12 금 → 15 월)', JSON.stringify(p));
    while (S.slot !== 'sports_lunch') W.advance(world, S);
    ok(W.whereIs(world, S, 'heart') === 'classroom' && W.whereIs(world, S, 'lung') === 'sports_field', '행사 날 일정 ("행사 sports_day sports_lunch")');
  }

  console.log(`\n통과 ${pass} · 실패 ${fail}`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
