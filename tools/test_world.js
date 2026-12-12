/* 2.0 엔진 시험 — 날짜·시간대·행동 포인트·일정·행동·약속·조건 (브라우저 없이)
 * 실행: node tools/test_world.js     (TEST 데이터 data/test/ 를 씀)
 */
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
process.chdir(ROOT);
const C = require('../js/cond.js');
const W = require('../js/world.js');
const D = require('../js/data.js');

let pass = 0, fail = 0;
function ok(cond, name, extra = '') {
  if (cond) pass++;
  else { fail++; console.log('  실패: ' + name + (extra ? ' — ' + extra : '')); }
}
function section(t) { console.log('· ' + t); }
const read = async f => fs.readFileSync(f, 'utf8');

(async () => {
  const world = await D.loadAll(read, { test: true, testOnly: true });
  const fresh = () => W.newState(world, { seed: 7, name: '테스트' });

  section('조건식');
  {
    const t = C.parseCond('호감.heart >= 10 그리고 (기록 a 또는 !완료 b)');
    ok(t.and && t.and[1].or && t.and[1].or[1].not, '그리고·또는·괄호·! 구조');
    ok(C.parseCond('rain_flag').t === 'word' && C.parseCond('rain_flag').key === '기록', 'v1 호환: 낱말 하나 = 기록');
    ok(C.parseCond('호감.heart>=10').op === '>=', '띄어쓰기 없는 비교');
    let threw = false; try { C.parseCond('호감 >= 3'); } catch (e) { threw = true; } ok(threw, '캐릭터 빠진 호감은 오류');
    threw = false; try { C.parseCond('(기록 a'); } catch (e) { threw = true; } ok(threw, '안 닫힌 괄호는 오류');
    const S = fresh();
    S.flags.push('a'); S.rel.heart.affection = 30;
    ok(W.test(world, S, t), '계산: 참');
    S.rel.heart.affection = 5;
    ok(!W.test(world, S, t), '계산: 거짓');
    ok(W.test(world, S, C.parseCond('단계.heart >= 첫만남')) && !W.test(world, S, C.parseCond('단계.heart >= 친구')), '관계 단계 이름 비교');
    S.rel.heart.affection = 25;
    ok(W.test(world, S, C.parseCond('단계.heart >= friend')), '관계 단계 id 비교 (25 = 친구)');
    ok(W.test(world, S, C.parseCond('요일 월')) && W.test(world, S, C.parseCond('요일 평일')), '요일 조건 (1일 = 월)');
    ok(W.test(world, S, C.parseCond('연인없음')), '연인없음');
  }

  section('달력·시간대');
  {
    ok(W.weekday(world, 1) === '월' && W.weekday(world, 6) === '토' && W.weekday(world, 28) === '일', '요일 계산');
    const S = fresh();
    const seq = [];
    while (S.day === 1) { seq.push(S.slot + ':' + S.ap); W.advance(world, S); }
    ok(seq.join(' ') === 'commute:1 am_class:0 lunch:1 pm_class:0 after:2 evening:0', '평일 시간대·AP 순서', seq.join(' '));
    while (S.day < 6) W.advance(world, S);
    ok(S.slot === 'weekend' && S.ap === 3, '토요일 = 주말 낮 3회', S.slot + ':' + S.ap);
    while (S.day < 12) W.advance(world, S);
    ok(S.slot === 'sports_am' && S.ap === 1, '행사 날(12일) 특별 시간표', S.slot);
    const sp = W.slotsOf(world, 12).map(s => s.id).join(',');
    ok(sp === 'sports_am,sports_lunch,sports_pm,evening', '체육대회 시간표 + 저녁 자동 추가', sp);
    ok(W.weatherOf(world, S, 3) === 'rain' && W.weatherOf(world, S, 4) === 'sunny', '달력 날씨');
    let guard = 0;
    while (S.phase === 'play' && guard++ < 1000) W.advance(world, S);
    ok(S.phase === 'ending' && S.day === 28, '28일 저녁 뒤 엔딩 단계', S.day + ' ' + S.phase);
    ok(W.advance(world, S).gameEnded, '엔딩 단계에서는 더 안 넘어감');
  }

  section('기간 바꾸기 (코드 고정 아님)');
  {
    const r2 = JSON.parse(JSON.stringify(world.rules)); r2.period.days = 21;
    const w2 = W.buildWorld(r2, world.defs);
    const S = W.newState(w2, { seed: 1 });
    let guard = 0; while (S.phase === 'play' && guard++ < 1000) W.advance(w2, S);
    ok(S.day === 21 && S.phase === 'ending', '21일이면 21일에 끝남', String(S.day));
  }

  section('행동 포인트');
  {
    const S = fresh();
    ok(!W.spendAP(world, S, 2) && S.ap === 1, '등교(1) 때 2 쓰기 불가, 그대로 1');
    ok(W.spendAP(world, S, 1) && S.ap === 0, '1 쓰기');
    ok(!W.spendAP(world, S, 1) && S.ap === 0, '0에서 더 못 씀');
    W.advance(world, S); W.advance(world, S);   // lunch
    ok(S.ap === 1, '남은 AP 넘기지 않음 (점심 1)');
    S.ap = 1;
    const items = W.actionsAt(world, S, 'classroom');
    ok(items.length > 0 && items.every(i => i.cost <= S.ap ? i.enabled : !i.enabled), '비용 > AP 인 행동은 못 고름');
    while (S.day < 6) W.advance(world, S);
    const out = W.actionsAt(world, S, 'downtown').find(i => i.id === 'long_outing');
    ok(out && out.enabled && out.cost === 3, '주말에 3짜리 외출 가능');
    ok(W.finishAction(world, S, out).ok && S.ap === 0, '외출 뒤 AP 0');
    ok(!W.finishAction(world, S, out).ok && S.ap === 0, '다시 하면 거절, AP 음수 없음');
  }

  section('캐릭터 일정');
  {
    const S = fresh();   // 1일 월 commute
    ok(W.whereIs(world, S, 'heart') === 'classroom' && W.whereIs(world, S, 'lung') === 'school_gate', '월 등교 위치');
    ok(W.whereIs(world, S, 'heart', 1, 'after') === 'sports_field' && W.whereIs(world, S, 'heart', 2, 'after') === 'classroom', '요일별 방과 후');
    ok(W.whereIs(world, S, 'lung', 3, 'after') === 'science_room', '비 오는 날 규칙(아래 줄이 덮음)');
    ok(W.whereIs(world, S, 'kidney', 4, 'after') === 'library', '목요일 규칙');
    ok(W.whereIs(world, S, 'heart', 12, 'sports_am') === 'sports_field' && W.whereIs(world, S, 'heart', 12, 'sports_lunch') === 'classroom', '행사 날 일정');
    ok(W.whereIs(world, S, 'heart', 6, 'weekend') === null, '주말 = 없음');
    ok(W.whereIs(world, S, 'lung', 6, 'weekend') === null, '조건 일정: 호감 낮으면 공원에 없음');
    S.rel.lung.affection = 30;
    ok(W.whereIs(world, S, 'lung', 6, 'weekend') === 'park', '조건 일정: 호감 25 이상이면 토요일 공원');
    ok(W.whereIs(world, S, 'stomach') === null, '일정 없는 조연은 없음');
    W.override(world, S, 'lung', 'infirmary', '오늘');
    ok(W.whereIs(world, S, 'lung') === 'infirmary' && W.whereIs(world, S, 'lung', 1, 'after') === 'infirmary', '@일정 오늘 덮기');
    ok(W.whereIs(world, S, 'lung', 2, 'commute') === 'school_gate', '다음 날은 원래 일정');
    W.override(world, S, 'lung', 'rooftop', '지금', true);
    ok(W.whereIs(world, S, 'lung') === 'rooftop', '자동 이벤트 등장이 가장 강함');
    W.advance(world, S);
    ok(W.whereIs(world, S, 'lung') === 'infirmary', '"지금" 덮기는 시간대가 지나면 풀림');
  }

  section('장소');
  {
    const S = fresh();
    const ids = W.openLocations(world, S).map(l => l.id);
    ok(ids.includes('classroom') && !ids.includes('rooftop') && !ids.includes('park'), '등교 시간에 열린 장소', ids.join(','));
    W.advance(world, S);
    ok(W.openLocations(world, S).length === 0, '수업 시간엔 장소 없음');
    while (S.day < 6) W.advance(world, S);
    const w = W.openLocations(world, S).map(l => l.id).sort().join(',');
    ok(w === 'cafe,downtown,park', '주말은 외출 장소', w);
    while (S.day < 12) W.advance(world, S);
    const e = W.openLocations(world, S).map(l => l.id).sort().join(',');
    ok(e === 'classroom,sports_field', '행사 날은 행사 장소만', e);
  }

  section('개인·그룹 행동, 여러 캐릭터 동시 변화, 반복 감소');
  {
    const S = fresh();
    while (S.slot !== 'after') W.advance(world, S);   // 월 방과 후: 심장·폐 운동장
    S.location = 'sports_field';
    const items = W.actionsAt(world, S, 'sports_field');
    const talks = items.filter(i => i.id === 'talk').map(i => i.targets[0]).sort().join(',');
    ok(talks === 'heart,lung', '개인 행동은 있는 사람마다', talks);
    const g = items.find(i => i.id === 'group_exercise');
    ok(g && g.targets.sort().join(',') === 'heart,lung', '그룹 행동은 두 명 이상일 때, 대상 = 모두');
    const r = W.finishAction(world, S, g);
    ok(r.ok && S.rel.heart.affection === 1 && S.rel.lung.affection === 1 && S.rel.heart.trust === 1 && S.rel.lung.trust === 1, '그룹 행동: 두 캐릭터 호감·신뢰 같이 오름');
    ok(S.rel.heart.met === 1 && S.rel.lung.met === 1, '만남 횟수');
    ok(!W.actionsAt(world, S, 'library').some(i => i.id === 'group_exercise'), '다른 장소엔 그룹 운동 없음');
    // 반복 감소: 같은 주 같은 대상 talk 4번 → 1,1,1(0.5 반올림),0
    const S2 = fresh(); const gains = [];
    for (let k = 0; k < 4; k++) {
      S2.ap = 1;
      const t = W.actionsAt(world, S2, 'classroom').find(i => i.id === 'talk' && i.targets[0] === 'heart');
      const before = S2.rel.heart.affection; W.finishAction(world, S2, t); gains.push(S2.rel.heart.affection - before);
    }
    ok(gains.join(',') === '1,1,1,0', '같은 주 반복 보상 감소', gains.join(','));
    ok(S2.rel.heart.met === 1, '하루에 만남은 한 번만 셈');
    while (S2.day < 8) W.advance(world, S2);
    S2.ap = 1; S2.slot = 'commute';
    const t2 = W.actionsAt(world, S2, 'classroom').find(i => i.id === 'talk' && i.targets[0] === 'heart');
    ok(t2 && t2.mult === 1, '다음 주엔 보상 회복');
    // 조건 있는 행동
    const S3 = fresh(); while (S3.slot !== 'lunch') W.advance(world, S3);
    ok(!W.actionsAt(world, S3, 'classroom').some(i => i.id === 'lunch_together'), '점심 같이 먹기: 지인 전엔 안 보임');
    S3.rel.heart.affection = 10;
    ok(W.actionsAt(world, S3, 'classroom').some(i => i.id === 'lunch_together' && i.targets[0] === 'heart'), '지인이 되면 보임');
  }

  section('약속');
  {
    const S = fresh();
    const p = W.addPromise(world, S, 'kidney', '다음주말', 'weekend', 'cafe', 'kidney_date_test');
    ok(p && p.day === 6, '다음주말 = 6일(토)', p && String(p.day));
    ok(W.whereIs(world, S, 'kidney', 6, 'weekend') === 'cafe', '약속이 일정을 덮음');
    ok(W.test(world, S, C.parseCond('약속 kidney')), '약속 조건');
    const p2 = W.addPromise(world, S, 'heart', '12', 'after', 'classroom', 'x');
    ok(p2 && p2.day === 15, '행사 날(12)·주말(13·14)에 없는 시간대면 다음 평일(15)로', p2 && String(p2.day));
    S.rel.kidney.trust = 10; const before = 10;
    while (S.day < 7) W.advance(world, S);
    ok(S.broken.includes('kidney_date_test') && S.rel.kidney.trust === before - 3 && !W.test(world, S, C.parseCond('약속 kidney')), '지키지 못한 약속 → 어김 기록 + 신뢰 -3');
    ok(W.test(world, S, C.parseCond('약속어김 kidney_date_test')), '약속어김 조건');
    ok(W.addPromise(world, S, 'heart', '3', 'after', 'classroom', 'y') === null, '지난 날짜 약속은 거절');
  }

  section('관계 범위');
  {
    const S = fresh();
    W.changeRel(world, S, 'heart', 'affection', 500);
    ok(S.rel.heart.affection === 100, '호감 최대 100');
    W.changeRel(world, S, 'heart', 'affection', -500);
    ok(S.rel.heart.affection === 0, '호감 최소 0');
    ok(W.stageOf(world, S, 'heart').name === '첫 만남', '0 = 첫 만남');
    S.rel.heart.affection = 80;
    ok(W.stageOf(world, S, 'heart').name === '고백 가능', '80 = 고백 가능');
    ok(!S.rel.heart.lover, '호감만으로 연인이 되지 않음');
  }

  console.log(`\n통과 ${pass} · 실패 ${fail}`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
