/* 2.0 저장(v3)·엔딩 기록·앨범 시험 (브라우저 없이) — 실행: node tools/test_state.js */
const fs = require('fs'), path = require('path');
process.chdir(path.join(__dirname, '..'));
const W = require('../js/world.js');
const E = require('../js/events.js');
const D = require('../js/data.js');
const ST = require('../js/state.js');

let pass = 0, fail = 0;
const ok = (c, name, extra = '') => { if (c) pass++; else { fail++; console.log('  실패: ' + name + (extra ? ' — ' + extra : '')); } };
const section = t => console.log('· ' + t);
const memStore = () => { const m = {}; return { m, get: k => (k in m ? m[k] : null), set: (k, v) => { m[k] = v; } }; };

// 한 판을 정해진 무작위로 끝까지. hook(S) → 바꿔 낄 S (저장→불러오기 흉내)
function playGame(world, seed, hook) {
  let S = W.newState(world, { seed, name: '시험' });
  const pick = W.rng(seed * 101 + 7), any = a => a[Math.floor(pick() * a.length)];
  const evs = [];
  const runEv = (ev, via, extra) => {
    evs.push(ev.id);
    const run = E.startEvent(world, S, ev, via, extra);
    for (;;) { const s = run.next(); if (s.t === 'end') return s.result; if (s.t === 'choice') run.choose(Math.floor(pick() * s.options.length)); if (s.t === 'minigame') run.minigame(any(['success', 'partial', 'fail', 'skip'])); }
  };
  let entered = '';
  for (let steps = 0; S.phase === 'play' && steps < 20000; steps++) {
    if (hook) { S.entered = entered ? [entered] : []; S = hook(S); entered = (S.entered || [])[0] || ''; }
    const st = E.slotStart(world, S);
    if (st) { const c = st.choices[0]; if (runEv(c.ev, c.via, c).endSlot) { W.advance(world, S); entered = ''; continue; } }
    const slot = W.curSlot(world, S);
    if (slot.auto || slot.dayEnd || S.ap <= 0) { W.advance(world, S); entered = ''; continue; }
    const open = W.openLocations(world, S);
    if (!open.length) { W.advance(world, S); entered = ''; continue; }
    const loc = open[Math.floor(pick() * open.length)].id;
    S.location = loc;
    if (entered !== loc) { entered = loc; const pe = E.placeEvent(world, S, loc); if (pe && runEv(pe, 'place').endSlot) { W.advance(world, S); entered = ''; continue; } }
    const items = [...W.actionsAt(world, S, loc), ...E.menuItems(world, S, loc)].filter(i => i.enabled);
    if (!items.length) { W.advance(world, S); entered = ''; continue; }
    const it = any(items);
    let r = {};
    if (it.type === 'action') { const ev = E.actionEvent(world, S, it); if (ev) r = runEv(ev, 'action', { item: it }); W.finishAction(world, S, it); }
    else r = runEv(it.ev, 'menu');
    if (r.endSlot) { W.advance(world, S); entered = ''; }
  }
  return { S, evs };
}
const strip = S => { const o = JSON.parse(JSON.stringify(S)); delete o.time; delete o.label; delete o.entered; delete o.v; return JSON.stringify(o); };

(async () => {
  const world = await D.loadAll(async f => fs.readFileSync(f, 'utf8'), { test: true, testOnly: true });

  section('저장 → 불러오기 = 그대로');
  {
    let same = 0, saves = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const A = playGame(world, seed);
      const B = playGame(world, seed, S => { saves++; return ST.deserialize(world, JSON.parse(JSON.stringify(ST.serialize(world, S)))).S; });
      if (strip(A.S) === strip(B.S) && A.evs.join() === B.evs.join()) same++;
      else if (same === seed - 1) console.log('    처음 다른 판 seed', seed, A.evs.length, B.evs.length);
    }
    ok(same === 40, '40판 모두: 매 순간 저장·불러오기를 해도 끝 상태·이벤트 순서가 같음 (중복 실행 없음)', `${same}/40, 저장 ${saves}번`);
  }
  {
    const S = W.newState(world, { seed: 3, name: '하나' });
    const st = E.slotStart(world, S);
    const run = E.startEvent(world, S, st.choices[0].ev, st.choices[0].via, st.choices[0]);
    for (;;) { const s = run.next(); if (s.t === 'end') break; if (s.t === 'choice') run.choose(0); }
    const L = ST.deserialize(world, ST.serialize(world, S)).S;
    ok(!E.slotStart(world, L), '자동 이벤트를 본 뒤 불러오면 그 시간대 자동 이벤트를 다시 안 함');
    ok(L.player.name === '하나' && L.day === S.day && L.ap === S.ap, '이름·날·AP 그대로');
  }

  section('데이터가 바뀐 저장 불러오기');
  {
    const S = W.newState(world, { seed: 5 });
    const d = JSON.parse(JSON.stringify(ST.serialize(world, S)));
    d.done.no_such_event = 1; d.rel.no_such_char = { affection: 5 }; d.promises.push({ char: 'heart', loc: 'nowhere', event: 'x', day: 3, slot: 'after' });
    d.day = 99;
    const { S: L, warnings } = ST.deserialize(world, d);
    ok(!L.done.no_such_event && !L.rel.no_such_char && !L.promises.length, '없어진 이벤트·캐릭터·장소 기록은 버림');
    ok(L.day === world.rules.period.days, '기간보다 뒤 날짜는 마지막 날로');
    ok(warnings.length >= 4, '버린 것마다 알림', warnings.join(' / '));
    ok((() => { try { ST.deserialize(world, { v: 2 }); } catch (e) { return true; } return false; })(), 'v3가 아니면 거절 (v1 저장은 v1에서)');
  }

  section('슬롯 · 엔딩 기록');
  {
    const store = memStore();
    ok(!ST.latest(store), '빈 저장소: 이어하기 없음');
    const S = W.newState(world, { seed: 1 });
    ST.save(store, world, S, '1', '첫 저장');
    S.day = 4; ST.save(store, world, S, 'auto', '자동');
    const l = ST.latest(store);
    ok(l && l.slot === 'auto' && l.data.day === 4, '이어하기 = 가장 최근 저장');
    ok(ST.read(store, '1').label === '첫 저장' && !ST.read(store, '2'), '슬롯 1 읽기 / 빈 슬롯 2');
    store.set('aol2.save.3', '{"v":2}'); store.set('aol2.save.2', '깨진 글');
    ok(!ST.read(store, '3') && !ST.read(store, '2'), '옛 형식·깨진 저장은 무시 (지우지 않음)');
    ok(store.m['aol2.save.2'] === '깨진 글', '깨진 저장도 그대로 둠');
    ST.addRecord(store, { char: 'heart', grade: 'TRUE', day: 28 });
    ok(ST.records(store).length === 1 && ST.records(store)[0].grade === 'TRUE', '엔딩 기록 쌓임');
    ok(!Object.keys(store.m).some(k => k.startsWith('aol.')), 'v1 키(aol.*)는 안 건드림');
  }

  section('앨범');
  {
    const A = ST.emptyAlbum();
    const ev = id => world.events[id];
    ok(ST.albumSection(world, ev('test_transfer')) === '이야기', '공통 이벤트 → 이야기 칸');
    ok(ST.albumSection(world, ev('test_heart_first')) === 'heart', '첫 만남 → 그 캐릭터 칸');
    ok(ST.albumSection(world, ev('test_evening_msg')) === null, '메시지 이벤트는 앨범에 안 남음');
    ok(ST.unlockEvent(world, A, ev('test_heart_first'), ['img/x.png']) === 2 && ST.unlockEvent(world, A, ev('test_heart_first'), ['img/x.png']) === 0, '처음만 새로 해금');
    ok(ST.unlockEnding(A, 'heart', 'TRUE') === 1 && ST.unlockEnding(A, 'heart', 'TRUE') === 0 && A.endings[0] === 'heart:TRUE', '엔딩 해금');
    ST.recordReview(A, 'q1', 'fail'); ST.recordReview(A, 'q1', 'success'); ST.recordReview(A, 'q1', 'partial');
    ok(A.review.q1.tries === 3 && A.review.q1.best === 'success', '복습: 시도 수·최고 결과');
    const store = memStore(); ST.saveAlbum(store, A);
    ok(JSON.stringify(ST.loadAlbum(store)) === JSON.stringify(A), '앨범 저장·읽기');
    const cat = ST.catalog(world);
    ok(cat.sections.heart && cat.sections.heart.length >= 3, '앨범 목록: 캐릭터 칸', Object.keys(cat.sections).join());
  }

  console.log(`\n통과 ${pass} · 실패 ${fail}`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
