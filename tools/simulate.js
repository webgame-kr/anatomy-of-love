/* 2.0 무작위 플레이 시뮬레이션 — 아무렇게나 골라도 규칙이 깨지지 않는지 (브라우저 없이)
 * 실행: node tools/simulate.js [판 수=2000] [--skip-minigames] [--test]
 * 매 판: 시간대 시작 자동 이벤트 → 장소 고르기 → 장소 이벤트 → 행동/★메뉴 이벤트 → … → 최종 이벤트 → 엔딩
 *        보기·미니게임 결과·장소·행동을 무작위로 고르고, 가끔 시간대 시작에서 저장→불러오기(JSON)를 한다.
 * 검사: AP가 음수·최대 초과 안 됨 / 한 캐릭터가 두 장소에 동시에 없음 / 시간이 거꾸로 안 감
 *       / 모든 판이 엔딩까지 감 (진행 불가 없음) / 호감·신뢰 0~100
 *       / 한 번만 일어날 이벤트가 두 번 안 일어남 / 하루1 이벤트가 같은 날 두 번 안 일어남
 *       / 기간·행사·시간대가 안 맞는 이벤트가 안 일어남 / 약속 이벤트는 약속으로만
 *       / 한 시간대에 자동 이벤트가 두 번 안 일어남 (불러오기 뒤 포함)
 */
const fs = require('fs'), path = require('path');
process.chdir(path.join(__dirname, '..'));
const W = require('../js/world.js');
const E = require('../js/events.js');
const D = require('../js/data.js');
const ST = require('../js/state.js');
const RUNS = Number(process.argv.find(a => /^\d+$/.test(a)) || 2000);
const SKIP_MG = process.argv.includes('--skip-minigames');
const TESTDATA = process.argv.includes('--test');   // 기본 = 정식 이야기, --test = 엔진 시험용 TEST 데이터만   // 미니게임을 전부 건너뛰는 판 (학습 안 해도 TRUE 가능한지)

(async () => {
  const world = await D.loadAll(async f => fs.readFileSync(f, 'utf8'), { test: TESTDATA, testOnly: TESTDATA });
  const problems = [];
  const stats = { actions: 0, events: 0, saves: 0, endings: {}, seenEvents: {} };
  let curRun = 0, S;
  const bad = msg => { if (problems.length < 30) problems.push(`판 ${curRun} · ${S.day}일 ${S.slot}: ${msg}`); };

  for (curRun = 0; curRun < RUNS; curRun++) {
    S = W.newState(world, { seed: curRun + 1, name: '시험' });
    const pick = W.rng(curRun * 7919 + 13);
    const any = arr => arr[Math.floor(pick() * arr.length)];
    const ran = {}, autoBySlot = {};
    let lastDay = 1, lastIdx = 0, steps = 0, entered = '';

    // 이벤트 하나를 끝까지 (규칙 검사 포함)
    const runEvent = (ev, via, extra) => {
      const info = W.dayInfo(world, S);
      if (ev.trigger.type === 'promise' && via !== 'promise') bad(`${ev.id}: 약속 이벤트가 약속 없이 일어남`);
      if (via !== 'queued' && via !== 'promise') {
        if (ev.days && (S.day < ev.days[0] || S.day > ev.days[1])) bad(`${ev.id}: 기간 밖에서 일어남`);
        if (ev.schoolEvent && !(info.event && info.event.id === ev.schoolEvent)) bad(`${ev.id}: 행사 날이 아닌데 일어남`);
        if (ev.slots.length && !ev.slots.includes(S.slot)) bad(`${ev.id}: 시간대가 안 맞음`);
      }
      if (ev.repeat === 'once' && ran[ev.id]) bad(`${ev.id}: 한 번만 일어날 이벤트가 또 일어남`);
      if (ev.repeat === 'day' && ran[ev.id] === S.day) bad(`${ev.id}: 하루1 이벤트가 같은 날 또 일어남`);
      ran[ev.id] = S.day;
      stats.events++; stats.seenEvents[ev.id] = (stats.seenEvents[ev.id] || 0) + 1;
      const run = E.startEvent(world, S, ev, via, extra);
      for (let k = 0; k < 2000; k++) {
        const s = run.next();
        if (s.t === 'end') return s.result;
        if (s.t === 'choice') run.choose(Math.floor(pick() * s.options.length));
        if (s.t === 'minigame') run.minigame(SKIP_MG ? 'skip' : any(['success', 'partial', 'fail', 'skip']));
      }
      bad(`${ev.id}: 끝나지 않음`);
      return { endSlot: true };
    };
    const next = () => {
      W.advance(world, S);
      entered = '';
      if (S.phase === 'play') {
        if (S.day < lastDay || (S.day === lastDay && S.slotIndex <= lastIdx)) bad('시간이 거꾸로 감');
        lastDay = S.day; lastIdx = S.slotIndex;
      }
    };

    while (S.phase === 'play') {
      if (++steps > 20000) { bad('끝나지 않음'); break; }
      const slot = W.curSlot(world, S);
      if (S.ap < 0 || S.ap > Math.max(slot.ap, 0)) bad(`AP 범위 밖 (${S.ap}/${slot.ap})`);
      const where = {};
      for (const l of Object.keys(world.locs)) for (const c of W.presentAt(world, S, l)) {
        if (where[c]) bad(`${c}가 ${where[c]}와 ${l}에 동시에 있음`);
        where[c] = l;
      }
      // 시간대 시작: 가끔 저장 → 불러오기
      if (S.autoAt !== S.day + ':' + S.slotIndex && pick() < 0.05) { S = ST.deserialize(world, JSON.parse(JSON.stringify(ST.serialize(world, S)))).S; stats.saves++; }
      const st = E.slotStart(world, S);
      if (st) {
        const key = S.day + ':' + S.slotIndex;
        if (autoBySlot[key]) bad('한 시간대에 자동 이벤트가 두 번');
        autoBySlot[key] = true;
        const c = any(st.choices);
        const r = runEvent(c.ev, c.via, c);
        if (r.endSlot) { next(); continue; }
      }
      if (slot.auto || slot.dayEnd || S.ap <= 0) { next(); continue; }
      const open = W.openLocations(world, S);
      if (!open.length || pick() < 0.08) { next(); continue; }
      const loc = any(open).id;
      S.location = loc;
      if (entered !== loc) {
        entered = loc;
        const pe = E.placeEvent(world, S, loc);
        if (pe && runEvent(pe, 'place').endSlot) { next(); continue; }
      }
      const items = [...W.actionsAt(world, S, loc), ...E.menuItems(world, S, loc)].filter(i => i.enabled);
      if (!items.length) continue;
      const it = any(items);
      const before = S.ap;
      let r = {};
      if (it.type === 'action') {
        const ev = E.actionEvent(world, S, it);
        if (ev) r = runEvent(ev, 'action', { item: it });
        const f = W.finishAction(world, S, it);
        if (!f.ok) bad('고를 수 있다던 행동이 거절됨');
        else { stats.actions++; if (before - S.ap !== it.cost) bad(`AP가 ${before - S.ap} 줄었는데 비용은 ${it.cost}`); }
      } else {
        r = runEvent(it.ev, 'menu');
        if (it.cost !== '전부' && before - S.ap !== it.cost) bad(`${it.id}: AP가 ${before - S.ap} 줄었는데 비용은 ${it.cost}`);
      }
      if (r.endSlot) next();
    }

    // 엔딩 단계
    if (S.phase !== 'ending' || S.day !== world.rules.period.days) bad(`엔딩 단계에 못 감 (${S.phase})`);
    for (const ev of E.finalEvents(world, S)) runEvent(ev, 'final');
    const cands = E.endingCandidates(world, S);
    const who = cands.length ? any([...cands, '']) : '';   // '' = 아무에게도 가지 않음
    const end = who ? E.endingFor(world, S, who) : E.commonEnding(world, S);
    if (!end || !end.grade) bad('엔딩을 정하지 못함');
    else {
      if (end.ev) runEvent(end.ev, 'ending');
      S.ending = { char: end.char, grade: end.grade, event: end.ev ? end.ev.id : '' };
      S.phase = 'done';
      const k = (end.char || '공통') + ' ' + end.grade;
      stats.endings[k] = (stats.endings[k] || 0) + 1;
    }
    for (const [c, r] of Object.entries(S.rel)) {
      if (r.affection < 0 || r.affection > 100 || r.trust < 0 || r.trust > 100) bad(`${c} 수치 범위 밖`);
      if (r.lover && r.confession !== '수락') bad(`${c}: 고백 수락 없이 연인`);
    }
  }

  const never = world.eventList.filter(ev => !stats.seenEvents[ev.id]).map(ev => ev.id);
  if (SKIP_MG) {
    const trueEnds = Object.entries(stats.endings).filter(([k]) => / TRUE$/.test(k));
    console.log('미니게임 전부 건너뜀 → TRUE 엔딩: ' + (trueEnds.map(([k, v]) => `${k} ${v}`).join(' · ') || '없음'));
    if (!trueEnds.length) console.log('  (무작위 플레이라 TRUE가 드물 수 있음 — 갈 수 있는지는 node tools/route_check.js 로 확인. 그 도구는 미니게임을 늘 건너뜀)');
  }
  console.log(`[${TESTDATA ? 'TEST 데이터' : '정식 이야기'}] ${RUNS}판${SKIP_MG ? ' (미니게임 전부 건너뜀)' : ''} · 이벤트 ${stats.events}번 · 행동 ${stats.actions}번 · 중간 저장·불러오기 ${stats.saves}번`);
  console.log('엔딩: ' + Object.entries(stats.endings).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(' · '));
  console.log('한 번도 안 나온 이벤트: ' + (never.join(', ') || '없음'));
  problems.forEach(p => console.log('  문제: ' + p));
  console.log(problems.length ? `문제 ${problems.length}건` : '문제 없음 ✓');
  process.exit(problems.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
