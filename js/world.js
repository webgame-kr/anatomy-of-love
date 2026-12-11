/* 장기연애 2.0 — 날짜·시간대·행동 포인트·일정·장소·행동·약속 (화면 없음, node로 시험 가능)
 * 규격: docs/EVENT_SCHEMA.md 4·5·7·10·11·12장
 *
 * buildWorld(rules, defs)  → world  (정의 파일들을 게임이 쓰기 좋은 모양으로)
 * newState(world, opts)    → 새 게임 상태 (저장 형식 v3)
 * 그 밖의 함수는 (world, state, …)를 받아 계산하거나 state를 바꾼다.
 */
(function (root) {
'use strict';
const isNode = typeof module !== 'undefined' && module.exports;
const C = isNode ? require('./cond.js') : root.AOLCond;
const SP = isNode ? require('./script.js') : root.AOLScript;
const { parseCond, evalCond } = C;
const { defFields, splitList } = SP;

class WorldError extends Error {}
const WEEK = ['월', '화', '수', '목', '금', '토', '일'];
const WEATHER = { 맑음: 'sunny', 흐림: 'cloudy', 비: 'rain', 눈: 'snow', sunny: 'sunny', cloudy: 'cloudy', rain: 'rain', snow: 'snow' };
const WEATHER_NAME = { sunny: '맑음', cloudy: '흐림', rain: '비', snow: '눈' };
const where = d => `${d.file}:${d.line}`;

// ------------------------------------------------------------------ 정의 → world
function buildWorld(rules, defs) {
  const W = { rules, chars: {}, locs: {}, actions: {}, schedules: {}, days: {}, schoolEvents: {}, minigames: {}, defs };
  const slotIds = new Set([...rules.slots.weekday, ...rules.slots.weekend].map(s => s.id));
  const seen = {};
  for (const d of defs) {
    const key = d.kind + ':' + d.id;
    if (seen[key]) throw new WorldError(`${where(d)} "${d.kind} ${d.id}"가 두 번 나와요 (먼저 ${seen[key]})`);
    seen[key] = where(d);
    const f = defFields(d);
    switch (d.kind) {
      case '캐릭터': W.chars[d.id] = compileChar(d, f); break;
      case '장소': W.locs[d.id] = { id: d.id, name: f.이름 || d.id, zone: f.구역 || '학교', open: splitList(f.열림),
        weekdays: f.요일 ? dayList(f.요일) : null, cond: cond(f.조건, d), bg: f.배경 || d.id, legacy: f.옛그림 || '', desc: f.설명 || '', src: where(d) }; break;
      case '행동': W.actions[d.id] = compileAction(d, f); break;
      case '일정': W.schedules[d.id] = compileSchedule(d); break;
      case '날': W.days[Number(d.id)] = { event: f.행사 || '', weather: f.날씨 ? (WEATHER[f.날씨] || f.날씨) : '', memo: f.메모 || '' }; break;
      case '행사': W.schoolEvents[d.id] = compileSchoolEvent(d, f, rules); W.schoolEvents[d.id].slots.forEach(s => slotIds.add(s.id)); break;
      case '순서': case '타이밍': W.minigames[d.id] = compileMinigame(d, f); break;
      default: throw new WorldError(`${where(d)} 모르는 정의 종류 "${d.kind}" (캐릭터·장소·행동·일정·날·행사·순서·타이밍)`);
    }
  }
  W.slotIds = slotIds;
  W.playable = Object.values(W.chars).filter(c => c.playable).map(c => c.id);
  return W;
}

function cond(src, d) {
  if (!src) return null;
  try { return parseCond(src); } catch (e) { throw new WorldError(`${where(d)} ${e.message}`); }
}
function dayList(v) {
  const out = new Set();
  for (const p of splitList(v)) {
    if (p === '평일') ['월', '화', '수', '목', '금'].forEach(x => out.add(x));
    else if (p === '주말') ['토', '일'].forEach(x => out.add(x));
    else if (WEEK.includes(p)) out.add(p);
  }
  return out;
}
function compileChar(d, f) {
  const map = v => { const o = {}; splitList(v).forEach(p => { const [k, x] = p.split('='); if (x) o[k.trim()] = x.trim(); }); return o; };
  return { id: d.id, name: f.이름 || d.id, eng: f.영문 || '', color: f.색 || '', playable: f.공략 === '예',
    card: f.카드 || '', intro: f.소개 || '', standing: f.스탠딩 || 'char/' + d.id, outfit: f.기본옷 || 'uniform',
    outfits: map(f.옷), faces: map(f.표정), startAffection: f.시작호감 !== undefined ? Number(f.시작호감) : null,
    startTrust: f.시작신뢰 !== undefined ? Number(f.시작신뢰) : null, contact: f.연락처 === '예', appear: cond(f.등장조건, d), src: where(d) };
}
const KIND = { 개인: 'solo', 그룹: 'group', 데이트: 'date', 혼자: 'alone' };
function compileAction(d, f) {
  if (!KIND[f.종류]) throw new WorldError(`${where(d)} 행동 종류는 개인·그룹·데이트·혼자 중 하나 ("${f.종류 || ''}")`);
  const cost = Number(f.비용);
  if (!(cost >= 0)) throw new WorldError(`${where(d)} 비용은 숫자 ("${f.비용 || ''}")`);
  const reward = {};
  for (const p of splitList(f.보상)) {
    const m = p.match(/^(호감|신뢰)\s*([+-]\d+)$/);
    if (!m) throw new WorldError(`${where(d)} 보상은 "호감 +1, 신뢰 +1" 모양 ("${p}")`);
    reward[m[1] === '호감' ? 'affection' : 'trust'] = Number(m[2]);
  }
  return { id: d.id, name: f.이름 || d.id, kind: KIND[f.종류], cost, places: f.장소 || '전체', slots: splitList(f.시간),
    target: f.대상 || (f.종류 === '그룹' ? '모두' : f.종류 === '혼자' ? '' : '각자'), min: Number(f.최소인원 || 2),
    condSrc: f.조건 || '', reward, decay: f.반복감소 === '예', desc: f.설명 || '', src: where(d) };
}
function compileSchedule(d) {
  const rules = [];
  for (const e of d.entries) {
    let [pre, cnd] = e.key.split(/\s*만약\s+/);
    const r = { days: null, weather: null, event: null, slots: null, cond: null, loc: e.value === '-' ? null : e.value, line: e.line };
    if (cnd) r.cond = cond(cnd, { file: d.file, line: e.line });
    const tk = (pre || '').split(/\s+/).filter(Boolean);
    for (let i = 0; i < tk.length; i++) {
      const t = tk[i];
      if (t === '기본') continue;
      if (t === '행사') { r.event = tk[++i]; continue; }
      for (const p of t.split(',').filter(Boolean)) {
        if (p === '평일' || p === '주말' || WEEK.includes(p)) { r.days = r.days || new Set(); dayList(p).forEach(x => r.days.add(x)); }
        else if (WEATHER[p]) { r.weather = WEATHER[p]; }
        else { r.slots = r.slots || new Set(); r.slots.add(p); }
      }
    }
    rules.push(r);
  }
  return { id: d.id, rules, src: where(d) };
}
// 미니게임 내용 (EVENT_SCHEMA 5-7). 퀴즈·타이핑은 data/quiz 문제은행을 쓰므로 여기 없음
function compileMinigame(d, f) {
  const yes = v => /^(예|네|yes|true)$/i.test(String(v || '').trim());
  const num = (v, def, name) => { if (v === undefined || v === '') return def; const n = Number(v); if (!(n > 0)) throw new WorldError(`${where(d)} ${name}은 0보다 큰 숫자 ("${v}")`); return n; };
  const base = { id: d.id, desc: f.설명 || '', learn: yes(f.학습), source: f.근거 || '', src: where(d) };
  if (d.kind === '순서') {
    const items = (f.항목 || '').split('/').map(x => x.trim()).filter(Boolean);
    if (items.length < 2) throw new WorldError(`${where(d)} 순서 미니게임은 "항목: A / B / C" 처럼 2개 이상`);
    return Object.assign(base, { kind: 'order', items, time: num(f.시간, 0, '시간') });
  }
  const range = num(f.범위, 0.15, '범위');
  if (range >= 1) throw new WorldError(`${where(d)} 범위는 0~1 사이 (막대 길이 중 맞는 칸 비율)`);
  return Object.assign(base, { kind: 'timing', count: Math.round(num(f.횟수, 5, '횟수')), speed: num(f.속도, 1, '속도'), range });
}
function compileSchoolEvent(d, f, rules) {
  const slots = [];
  const re = /([a-z0-9_]+)(?:\s*\(\s*([^,)]+?)\s*(?:,\s*(\d+))?\s*\))?/g;
  let m;
  const std = id => [...rules.slots.weekday, ...rules.slots.weekend].find(s => s.id === id);
  while ((m = re.exec(f.시간표 || ''))) {
    const base = std(m[1]);
    slots.push(base && !m[2] ? Object.assign({}, base) : { id: m[1], name: m[2] || m[1], ap: Number(m[3] || 0) });
  }
  if (slots.length && !slots.some(s => s.dayEnd)) slots.push(Object.assign({}, rules.slots.weekday.find(s => s.dayEnd)));
  const [a, b] = (f.기간 || '').split('~').map(Number);
  return { id: d.id, name: f.이름 || d.id, slots, places: splitList(f.장소), period: a ? [a, b || a] : null, bg: f.배경 || '', src: where(d) };
}

// ------------------------------------------------------------------ 상태
function rng(seed) {   // mulberry32 — 같은 seed면 늘 같은 수
  let t = seed >>> 0;
  return () => { t += 0x6D2B79F5; let r = Math.imul(t ^ (t >>> 15), 1 | t); r ^= r + Math.imul(r ^ (r >>> 7), 61 | r); return ((r ^ (r >>> 14)) >>> 0) / 4294967296; };
}
function newState(W, opts = {}) {
  const R = W.rules;
  const rel = {};
  for (const c of Object.values(W.chars)) {
    rel[c.id] = { affection: c.startAffection ?? R.affection.start, trust: c.startTrust ?? R.trust.start, met: 0, solo: 0, dates: [],
      contact: c.contact, confession: '', lover: false, canConfess: false, metDay: 0 };
  }
  const S = { v: 3, time: Date.now(), label: '', player: { name: opts.name || '', version: R.version || 'female' },
    day: 1, slotIndex: 0, slot: '', ap: 0, seed: opts.seed ?? Math.floor(Math.random() * 2 ** 31), location: '',
    rel, flags: [], done: {}, seen: {}, actionLog: {}, promises: [], broken: [], overrides: [], queued: [],
    minigames: {}, rewarded: [], ending: null, phase: 'play', log: [] };
  enterSlot(W, S);
  return S;
}

// ------------------------------------------------------------------ 달력
function weekday(W, day) { const s = WEEK.indexOf(W.rules.period.startWeekday || '월'); return WEEK[(s + day - 1) % 7]; }
const isWeekend = (W, day) => ['토', '일'].includes(weekday(W, day));
function schoolEventOn(W, day) {
  const d = W.days[day];
  return d && d.event ? W.schoolEvents[d.event] || { id: d.event, name: d.event, slots: [], places: [], period: null } : null;
}
function slotsOf(W, day) {
  const ev = schoolEventOn(W, day);
  if (ev && ev.slots.length) return ev.slots;
  return isWeekend(W, day) ? W.rules.slots.weekend : W.rules.slots.weekday;
}
function weatherOf(W, S, day) {
  const d = W.days[day];
  if (d && d.weather) return d.weather;
  const R = W.rules.weather || {};
  if (R.randomRain && rng(S.seed * 31 + day)() < R.randomRain) return 'rain';
  return R.default || 'sunny';
}
function dayInfo(W, S, day = S.day) {
  const ev = schoolEventOn(W, day);
  return { day, weekday: weekday(W, day), weekend: isWeekend(W, day), weather: weatherOf(W, S, day),
    weatherName: WEATHER_NAME[weatherOf(W, S, day)] || weatherOf(W, S, day), event: ev, slots: slotsOf(W, day),
    daysLeft: W.rules.period.days - day,
    periodEvents: Object.values(W.schoolEvents).filter(e => e.period && day >= e.period[0] && day <= e.period[1]) };
}
const curSlot = (W, S) => slotsOf(W, S.day)[S.slotIndex];
const week = day => Math.floor((day - 1) / 7);

// ------------------------------------------------------------------ 시간 흐름
function enterSlot(W, S) {
  const s = curSlot(W, S);
  S.slot = s.id;
  S.ap = (W.rules.apCarryOver ? S.ap : 0) + (s.ap || 0);
  S.location = '';
}
// 다음 시간대로. 반환: { dayEnded, gameEnded }
function advance(W, S) {
  if (S.phase !== 'play') return { dayEnded: false, gameEnded: true };
  const slots = slotsOf(W, S.day);
  const leaving = slots[S.slotIndex];
  S.overrides = S.overrides.filter(o => !(o.slot && o.slot === leaving.id && o.to === S.day));
  if (S.slotIndex + 1 < slots.length) {
    S.slotIndex++;
    enterSlot(W, S);
    return { dayEnded: false, gameEnded: false };
  }
  // 하루 끝
  const missed = S.promises.filter(p => p.day <= S.day);
  for (const p of missed) breakPromise(W, S, p);
  if (S.day >= W.rules.period.days) { S.phase = 'ending'; S.ap = 0; return { dayEnded: true, gameEnded: true }; }
  S.day++;
  S.slotIndex = 0;
  S.overrides = S.overrides.filter(o => o.to >= S.day);
  enterSlot(W, S);
  return { dayEnded: true, gameEnded: false };
}
// AP 쓰기 — 모자라면 아무것도 바꾸지 않고 false
function spendAP(W, S, n) {
  if (n === '전부') { S.ap = 0; return true; }
  n = Number(n) || 0;
  if (n < 0 || n > S.ap) return false;
  S.ap -= n;
  return true;
}

// ------------------------------------------------------------------ 캐릭터 위치
function scheduleLoc(W, S, id, day, slot) {
  const sc = W.schedules[id];
  if (!sc) return null;
  const info = { weekday: weekday(W, day), weather: weatherOf(W, S, day), event: (W.days[day] || {}).event || '' };
  let loc = null;
  for (const r of sc.rules) {
    if (r.days && !r.days.has(info.weekday)) continue;
    if (r.weather && r.weather !== info.weather) continue;
    if (r.event && r.event !== info.event) continue;
    if (r.slots && !r.slots.has(slot)) continue;
    if (r.cond && !test(W, S, r.cond, {})) continue;
    loc = r.loc;   // 아래 줄이 위 줄을 덮는다
  }
  return loc;
}
// 한 캐릭터가 지금(또는 day·slot) 있는 곳 — 언제나 하나 또는 null
function whereIs(W, S, id, day = S.day, slot = S.slot) {
  const c = W.chars[id];
  if (!c) return null;
  if (c.appear && !test(W, S, c.appear, {})) return null;
  const hit = (o) => o.char === id && day >= o.from && day <= o.to && (!o.slot || o.slot === slot);
  const ev = S.overrides.filter(o => o.event && hit(o));
  if (ev.length) return ev[ev.length - 1].loc;
  const pr = S.promises.find(p => p.char === id && p.day === day && p.slot === slot);
  if (pr) return pr.loc;
  const ov = S.overrides.filter(o => !o.event && hit(o));
  if (ov.length) return ov[ov.length - 1].loc;
  return scheduleLoc(W, S, id, day, slot);
}
function presentAt(W, S, loc, day = S.day, slot = S.slot) {
  return Object.keys(W.chars).filter(id => whereIs(W, S, id, day, slot) === loc);
}
// 일정 덮기 — when: 지금/오늘/내일/<n>일, event: 자동 이벤트 등장(가장 강함)
function override(W, S, id, loc, when = '오늘', event = false) {
  let from = S.day, to = S.day, slot = null;
  if (when === '지금') slot = S.slot;
  else if (when === '내일') { from = to = S.day + 1; }
  else if (/^\d+일$/.test(when)) to = S.day + parseInt(when, 10) - 1;
  else if (when !== '오늘') throw new WorldError(`@일정 기간은 지금·오늘·내일·<n>일 ("${when}")`);
  S.overrides.push({ char: id, loc, from, to, slot, event });
}

// ------------------------------------------------------------------ 장소·행동
function openLocations(W, S) {
  const s = curSlot(W, S);
  if (!s.ap) return [];
  const ev = schoolEventOn(W, S.day);
  const wd = weekday(W, S.day);
  return Object.values(W.locs).filter(l => {
    if (ev && ev.places.length) return ev.places.includes(l.id);
    if (!l.open.includes(s.id)) return false;
    if (l.weekdays && !l.weekdays.has(wd)) return false;
    if (l.cond && !test(W, S, l.cond, {})) return false;
    return true;
  });
}
function placeMatch(W, a, loc) {
  if (a.places === '전체') return true;
  if (a.places === '외출') return (W.locs[loc] || {}).zone === '외출';
  return splitList(a.places).includes(loc);
}
const label = (W, a, targets) => a.name.split('{캐릭터}').join(targets.map(t => W.chars[t].name).join('·'));
const repeatKey = (a, targets) => a.id + ':' + targets.join('+');
function repeatMult(W, S, a, targets) {
  if (!a.decay) return 1;
  const R = W.rules.repeat || { multipliers: [1] };
  const n = (S.actionLog[repeatKey(a, targets)] || []).filter(d => R.window !== 'week' || week(d) === week(S.day)).length;
  const m = R.multipliers;
  return m[Math.min(n, m.length - 1)];
}
// 지금 장소에서 고를 수 있는 행동 목록 (이벤트 메뉴는 events.js가 더함)
function actionsAt(W, S, loc) {
  const s = curSlot(W, S);
  const present = presentAt(W, S, loc);
  const out = [];
  for (const a of Object.values(W.actions)) {
    if (!placeMatch(W, a, loc)) continue;
    if (a.slots.length && !a.slots.includes(s.id)) continue;
    let groups = [];
    if (a.kind === 'alone') groups = [[]];
    else if (a.kind === 'group') {
      const want = a.target === '모두' ? present : splitList(a.target);
      if (want.length >= a.min && want.every(c => present.includes(c))) groups = [want];
    } else {
      const want = a.target === '각자' ? present : splitList(a.target).filter(c => present.includes(c));
      groups = want.filter(c => W.chars[c]).map(c => [c]);
    }
    for (const targets of groups) {
      if (a.condSrc) {
        let ok = true;
        for (const t of targets.length ? targets : ['']) {
          const node = parseCond(a.condSrc.split('{대상}').join(t));
          if (!test(W, S, node, { loc })) { ok = false; break; }
        }
        if (!ok) continue;
      }
      const enough = a.cost <= S.ap;
      out.push({ type: 'action', id: a.id, action: a, targets, label: label(W, a, targets), cost: a.cost,
        enabled: enough, reason: enough ? '' : '행동 포인트가 모자라요', mult: repeatMult(W, S, a, targets) });
    }
  }
  return out;
}
// 행동 끝내기 — AP 차감 + 기본 보상 + 횟수 기록. 이벤트가 다 끝난 뒤 한 번만 부른다.
function finishAction(W, S, item) {
  const a = item.action;
  if (!spendAP(W, S, a.cost)) return { ok: false, reason: '행동 포인트가 모자라요' };
  const mult = repeatMult(W, S, a, item.targets);
  const changes = [];
  for (const c of item.targets) {
    for (const [k, v] of Object.entries(a.reward)) {
      const amt = Math.round(v * mult);
      if (amt) changes.push(changeRel(W, S, c, k, amt));
    }
    meet(W, S, c);
    if (a.kind === 'solo' || a.kind === 'date') S.rel[c].solo++;
    if (a.kind === 'date') S.rel[c].dates.push(S.day);
  }
  (S.actionLog[repeatKey(a, item.targets)] = S.actionLog[repeatKey(a, item.targets)] || []).push(S.day);
  return { ok: true, changes, mult };
}

// ------------------------------------------------------------------ 관계
function changeRel(W, S, c, key, amt) {
  const r = S.rel[c];
  if (!r) throw new WorldError(`모르는 캐릭터 "${c}"`);
  const lim = W.rules[key] || { min: 0, max: 100 };
  const before = r[key];
  r[key] = Math.max(lim.min, Math.min(lim.max, before + amt));
  return { char: c, key, before, after: r[key], delta: r[key] - before };
}
function meet(W, S, c) { const r = S.rel[c]; if (r && r.metDay !== S.day) { r.met++; r.metDay = S.day; } }
function stageIndex(W, aff) { let k = 0; W.rules.stages.forEach((s, i) => { if (aff >= s.affection) k = i; }); return k; }
function stageOf(W, S, c) { return W.rules.stages[stageIndex(W, S.rel[c].affection)]; }
function stageLookup(W, v) {
  const n = String(v).replace(/\s+/g, '');
  const i = W.rules.stages.findIndex(s => s.id === n || s.name.replace(/\s+/g, '') === n);
  if (i < 0) throw new WorldError(`모르는 관계 단계 "${v}"`);
  return i;
}

// ------------------------------------------------------------------ 약속
function resolveDay(W, S, spec) {
  spec = String(spec).trim();
  if (/^\d+$/.test(spec)) return Number(spec);
  if (/^\+\d+$/.test(spec)) return S.day + Number(spec.slice(1));
  const next = pred => { for (let d = S.day + 1; d <= W.rules.period.days; d++) if (pred(d)) return d; return null; };
  if (spec === '다음주말') return next(d => weekday(W, d) === '토');
  if (spec === '다음평일') return next(d => !isWeekend(W, d));
  throw new WorldError(`약속 날짜는 12 / +2 / 다음주말 / 다음평일 ("${spec}")`);
}
function addPromise(W, S, char, daySpec, slot, loc, event) {
  let day = resolveDay(W, S, daySpec);
  if (!day || day < S.day) return null;   // 지난 날은 약속 불가
  // 그 날에 그 시간대가 없으면(행사 날 등) 다음 가능한 날로
  while (day && day <= W.rules.period.days && !slotsOf(W, day).some(s => s.id === slot)) day++;
  if (!day || day > W.rules.period.days || (day === S.day && slotsOf(W, day).findIndex(s => s.id === slot) <= S.slotIndex)) return null;
  const p = { char, day, slot, loc, event };
  S.promises.push(p);
  return p;
}
function promisesNow(W, S) { return S.promises.filter(p => p.day === S.day && p.slot === S.slot); }
function keepPromise(W, S, p) { S.promises = S.promises.filter(x => x !== p); }
function breakPromise(W, S, p) {
  S.promises = S.promises.filter(x => x !== p);
  S.broken.push(p.event);
  const b = W.rules.brokenPromise || {};
  if (b.trust) changeRel(W, S, p.char, 'trust', b.trust);
  if (b.affection) changeRel(W, S, p.char, 'affection', b.affection);
}

// ------------------------------------------------------------------ 조건 계산
// ctx: { loc, target } — 이벤트·행동마다 다른 값
function test(W, S, node, ctx = {}) {
  return evalCond(node, t => {
    if (t.t === 'value') return t.key === 'stage' ? stageLookup(W, t.value) : t.value;
    if (t.t === 'num') {
      if (t.key === 'day') return S.day;
      if (t.key === 'daysLeft') return W.rules.period.days - S.day;
      const r = S.rel[t.char];
      if (!r) throw new WorldError(`조건에 모르는 캐릭터 "${t.char}"`);
      if (t.key === 'stage') return stageIndex(W, r.affection);
      if (t.key === 'dates') return r.dates.length;
      return r[t.key];
    }
    const [a, b] = t.args;
    const rel = c => { if (!S.rel[c]) throw new WorldError(`조건에 모르는 캐릭터 "${c}"`); return S.rel[c]; };
    switch (t.key) {
      case '기록': return S.flags.includes(a);
      case '완료': return a in S.done;
      case '연인': return rel(a).lover;
      case '연인없음': return !Object.values(S.rel).some(r => r.lover);
      case '고백': return rel(a).confession === b;
      case '고백가능': return rel(a).canConfess;
      case '약속': return S.promises.some(p => p.char === a);
      case '약속어김': return S.broken.includes(a);
      case '연락처': return rel(a).contact;
      case '날씨': return weatherOf(W, S, S.day) === (WEATHER[a] || a);
      case '행사': return ((W.days[S.day] || {}).event || '') === a;
      case '요일': return dayList(a).has(weekday(W, S.day));
      case '시간': return S.slot === a;
      case '장소': return (ctx.loc || S.location) === a;
      case '있음': return whereIs(W, S, a) === (ctx.loc || S.location);
      case '미니게임': { const r = S.minigames[a]; return b === '성공이상' ? r === 'success' || r === 'partial' : r === ({ 성공: 'success', 부분: 'partial', 실패: 'fail', 건너뜀: 'skip' }[b] || b); }
      case '가장높음': { const top = Math.max(...W.playable.map(c => S.rel[c].affection)); return rel(a).affection === top; }
    }
    throw new WorldError(`모르는 조건 "${t.key}"`);
  });
}

const api = { WorldError, WEEK, WEATHER, WEATHER_NAME, buildWorld, newState, weekday, isWeekend, dayInfo, slotsOf, curSlot, weatherOf,
  schoolEventOn, advance, spendAP, whereIs, presentAt, override, openLocations, actionsAt, finishAction, changeRel, meet,
  stageOf, stageIndex, stageLookup, resolveDay, addPromise, promisesNow, keepPromise, breakPromise, test, rng, week };
if (isNode) module.exports = api;
else root.AOLWorld = api;
})(typeof window !== 'undefined' ? window : globalThis);
