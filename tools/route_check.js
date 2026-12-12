/* 2.0 공략 경로 확인 — 한 캐릭터만 쫓는 플레이어가 원하는 엔딩에 실제로 갈 수 있는지 (브라우저 없이)
 * 실행: node tools/route_check.js [판 수=20] [--test]
 *   캐릭터마다 TRUE / NORMAL / BAD 목표로 각각 여러 판. 미니게임은 전부 건너뜀(학습 안 해도 되는지).
 *   플레이어: 그 캐릭터가 있는 곳으로 가고, 그 캐릭터 관련 행동·메뉴를 고르고,
 *             이벤트 안 보기는 가능한 조합을 끝까지 다 해 보고 점수가 가장 좋은 조합을 고른다 (같은 이벤트를 처음부터 다시 돌려 비교).
 *   이건 "갈 수 있는 길이 있나"를 보는 도구이고, 사람이 그렇게 고를지는 따로 판단해야 한다.
 */
const fs = require('fs'), path = require('path');
process.chdir(path.join(__dirname, '..'));
const W = require('../js/world.js');
const E = require('../js/events.js');
const D = require('../js/data.js');
const RUNS = Number(process.argv.find(a => /^\d+$/.test(a)) || 20);
const clone = o => JSON.parse(JSON.stringify(o));

(async () => {
  const world = await D.loadAll(async f => fs.readFileSync(f, 'utf8'), { test: process.argv.includes('--test') });
  const goals = ['TRUE', 'NORMAL', 'BAD'];

  // 목표별 점수 (높을수록 좋음)
  const score = (S, c, goal) => {
    const r = S.rel[c], f = S.flags;
    let s = r.affection + 3 * r.trust;
    const resolved = f.includes(c + '_resolved');
    if (goal === 'BAD') s += resolved ? -500 : 0;
    else s += resolved ? 200 : 0;
    if (r.lover) s += goal === 'TRUE' ? 1000 : -1000;
    if (r.confession === '보류') s += goal === 'NORMAL' ? 1000 : -100;
    if (r.confession === '거절') s += goal === 'BAD' ? 1000 : -1000;
    if (f.includes('final_pick_' + c)) s += 300;
    return s;
  };
  // 정해 둔 보기 순서(prefix)로 이벤트를 끝까지 돌림 (prefix 다음 보기는 0번)
  function runWith(S, ev, via, extra, prefix) {
    const run = E.startEvent(world, S, ev, via, extra);
    let k = 0;
    for (let n = 0; n < 3000; n++) {
      const st = run.next();
      if (st.t === 'end') return st.result;
      if (st.t === 'choice') run.choose(k < prefix.length ? prefix[k++] : 0);
      if (st.t === 'minigame') run.minigame('skip');
    }
    return { endSlot: true };
  }
  // 이벤트 안 보기 조합을 모두 해 보고(최대 600가지) 점수가 가장 좋은 조합을 고름
  function playBest(S, ev, via, extra, c, goal) {
    let best = [], bestScore = -Infinity, leaves = 0;
    const explore = prefix => {
      if (leaves > 600) return;
      const T = clone(S);
      const run = E.startEvent(world, T, ev, via, extra);
      let k = 0, opts = 0;
      for (let n = 0; n < 3000; n++) {
        const st = run.next();
        if (st.t === 'end') break;
        if (st.t === 'minigame') run.minigame('skip');
        if (st.t === 'choice') { if (k === prefix.length) { opts = st.options.length; break; } run.choose(prefix[k++]); }
      }
      if (!opts) { leaves++; const sc = score(T, c, goal); if (sc > bestScore) { bestScore = sc; best = prefix; } return; }
      for (let o = 0; o < opts; o++) explore([...prefix, o]);
    };
    explore([]);
    const prefix = best;
    // 진짜 상태에 적용
    const fresh = clone(S);
    const res = runWith(fresh, ev, via, extra, prefix);
    Object.keys(S).forEach(k => delete S[k]); Object.assign(S, fresh);
    return res;
  }

  const results = {};
  for (const c of world.playable) for (const goal of goals) {
    const tally = {};
    for (let run = 0; run < RUNS; run++) {
      const S = W.newState(world, { seed: 1000 + run, name: '시험' });
      const pick = W.rng(run * 31 + 7);
      let entered = '';
      const next = () => { W.advance(world, S); entered = ''; };
      for (let steps = 0; S.phase === 'play' && steps < 20000; steps++) {
        const st = E.slotStart(world, S);
        if (st) {
          const ch = st.choices.find(x => (x.promise && x.promise.char === c) || x.ev.cast.includes(c)) || st.choices[0];
          if (playBest(S, ch.ev, ch.via, ch, c, goal).endSlot) { next(); continue; }
        }
        const slot = W.curSlot(world, S);
        if (slot.auto || slot.dayEnd || S.ap <= 0) { next(); continue; }
        const open = W.openLocations(world, S);
        if (!open.length) { next(); continue; }
        // 그 캐릭터가 있는 곳 → 없으면 아무 데나
        const withC = open.filter(l => W.presentAt(world, S, l.id).includes(c));
        const loc = (withC.length ? withC : open)[Math.floor(pick() * (withC.length ? withC : open).length)].id;
        S.location = loc;
        if (entered !== loc) {
          entered = loc;
          const pe = E.placeEvent(world, S, loc);
          if (pe && playBest(S, pe, 'place', undefined, c, goal).endSlot) { next(); continue; }
        }
        const items = [...E.menuItems(world, S, loc), ...W.actionsAt(world, S, loc)].filter(i => i.enabled);
        if (!items.length) { next(); continue; }
        const mine = items.filter(i => (i.type === 'event' && i.ev.cast.includes(c)) || (i.type === 'action' && (i.targets || []).includes(c) && i.mult > 0));
        const it = mine[0] || items[Math.floor(pick() * items.length)];
        let r = {};
        if (it.type === 'action') {
          const ev = E.actionEvent(world, S, it);
          if (ev) r = playBest(S, ev, 'action', { item: it }, c, goal);
          W.finishAction(world, S, it);
        } else r = playBest(S, it.ev, 'menu', undefined, c, goal);
        if (r.endSlot) next();
      }
      for (const ev of E.finalEvents(world, S)) playBest(S, ev, 'final', undefined, c, goal);
      const cands = E.endingCandidates(world, S);
      const end = cands.includes(c) ? E.endingFor(world, S, c) : E.commonEnding(world, S);
      const key = `${end.char || '공통'} ${end.grade}`;
      tally[key] = (tally[key] || 0) + 1;
      if (run === 0) tally._sample = `호감 ${S.rel[c].affection} · 신뢰 ${S.rel[c].trust} · 해결 ${S.flags.includes(c + '_resolved') ? 'O' : 'X'}`;
    }
    const hit = tally[`${c} ${goal}`] || 0;
    results[`${c} ${goal}`] = hit;
    const sample = tally._sample; delete tally._sample;
    console.log(`${c.padEnd(6)} 목표 ${goal.padEnd(6)} → 성공 ${hit}/${RUNS}   (${Object.entries(tally).map(([k, v]) => `${k} ${v}`).join(' · ')})   첫 판: ${sample}`);
  }
  const fails = Object.entries(results).filter(([, v]) => !v).map(([k]) => k);
  console.log(fails.length ? `\n갈 수 없는 엔딩: ${fails.join(', ')}` : '\n모든 캐릭터의 TRUE·NORMAL·BAD에 실제로 갈 수 있음 ✓');
  process.exit(fails.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
