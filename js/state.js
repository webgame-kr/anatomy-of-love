/* 장기연애 2.0 — 저장(v3) · 엔딩 기록 · 앨범 (화면 없음, node로 시험 가능)  규격: docs/EVENT_SCHEMA.md 12장
 * 저장 장소는 주입: store = { get(키) → 글|null, set(키, 글) }  (브라우저는 localStorage)
 * 키: aol2.save.auto / aol2.save.1~3 / aol2.records / aol2.album / aol2.opt   — 옛 v1 키 aol.* 는 건드리지 않는다.
 * 저장은 "안전한 때"(자유행동 화면)에만 한다 → 이벤트 도중 상태가 저장되지 않아 불러온 뒤 이벤트·AP가 두 번 적용되지 않는다.
 */
(function (root) {
'use strict';
const isNode = typeof module !== 'undefined' && module.exports;
const WD = isNode ? require('./world.js') : root.AOLWorld;
const EV = isNode ? require('./events.js') : root.AOLEvents;

const KEY = { auto: 'aol2.save.auto', slot: n => 'aol2.save.' + n, records: 'aol2.records', album: 'aol2.album' };
const SLOTS = ['auto', '1', '2', '3'];
const keyOf = k => k === 'auto' ? KEY.auto : KEY.slot(k);
const FIELDS = ['player', 'day', 'slotIndex', 'slot', 'ap', 'seed', 'location', 'rel', 'flags', 'done', 'seen', 'actionLog',
  'promises', 'broken', 'overrides', 'queued', 'minigames', 'rewarded', 'ending', 'phase', 'autoAt', 'entered', 'log'];
const clone = o => JSON.parse(JSON.stringify(o));

// ------------------------------------------------------------------ 저장 데이터 만들기·읽기
function serialize(W, S, label = '') {
  const out = { v: 3, time: Date.now(), label };
  for (const f of FIELDS) if (S[f] !== undefined) out[f] = clone(S[f]);
  return out;
}
/* 저장 데이터 → 게임 상태. 데이터 파일이 바뀌어 없어진 id는 그 항목만 버리고 warnings에 적는다 */
function deserialize(W, data) {
  if (!data || data.v !== 3) throw new Error('2.0 저장 데이터(v3)가 아니에요');
  const warnings = [];
  const drop = (what, n) => { if (n) warnings.push(`${what} ${n}개는 지금 데이터에 없어 버렸어요`); };
  const S = WD.newState(W, { name: (data.player || {}).name || '', seed: data.seed });
  for (const f of FIELDS) if (data[f] !== undefined && f !== 'rel') S[f] = clone(data[f]);
  // 관계: 지금 있는 캐릭터만 (새 캐릭터는 기본값)
  let n = 0;
  for (const [c, r] of Object.entries(data.rel || {})) { if (S.rel[c]) Object.assign(S.rel[c], clone(r)); else n++; }
  drop('캐릭터 관계', n);
  const evOK = id => !!(W.events || {})[id];
  const filterObj = (o, ok, what) => { let k = 0; const out = {}; for (const [id, v] of Object.entries(o || {})) { if (ok(id)) out[id] = v; else k++; } drop(what, k); return out; };
  S.done = filterObj(S.done, evOK, '본 이벤트 기록');
  S.seen = filterObj(S.seen, evOK, '반복 이벤트 기록');
  S.actionLog = filterObj(S.actionLog, k => !!W.actions[k.split(':')[0]], '행동 기록');
  const before = { p: S.promises.length, o: S.overrides.length, q: S.queued.length };
  S.promises = S.promises.filter(p => S.rel[p.char] && W.locs[p.loc] && evOK(p.event));
  S.overrides = S.overrides.filter(o => S.rel[o.char] && W.locs[o.loc]);
  S.queued = S.queued.filter(q => evOK(q.event));
  drop('약속', before.p - S.promises.length); drop('일정 바꿈', before.o - S.overrides.length); drop('예약 이벤트', before.q - S.queued.length);
  // 날짜·시간대 (기간·시간표가 바뀌었을 때)
  const days = W.rules.period.days;
  if (S.day > days) { warnings.push(`저장된 날(${S.day})이 기간(${days}일)보다 뒤라 마지막 날로 옮겼어요`); S.day = days; }
  const slots = WD.slotsOf(W, S.day);
  if (!slots[S.slotIndex] || slots[S.slotIndex].id !== S.slot) {
    const i = slots.findIndex(s => s.id === S.slot);
    if (i < 0) warnings.push('저장된 시간대가 지금 시간표에 없어 그날 첫 시간대로 옮겼어요');
    S.slotIndex = Math.max(0, i);
    S.slot = slots[S.slotIndex].id;
    S.ap = Math.min(S.ap, slots[S.slotIndex].ap || 0);
  }
  if (S.location && !W.locs[S.location]) S.location = '';
  S.entered = Array.isArray(S.entered) ? S.entered : [];
  return { S, warnings };
}

// ------------------------------------------------------------------ 슬롯
function readJSON(store, key, fallback = null) { try { const t = store.get(key); return t ? JSON.parse(t) : fallback; } catch (e) { return fallback; } }
function save(store, W, S, slot, label) { const d = serialize(W, S, label); store.set(keyOf(slot), JSON.stringify(d)); return d; }
const read = (store, slot) => { const d = readJSON(store, keyOf(slot)); return d && d.v === 3 ? d : null; };
function latest(store) {
  let best = null, bestSlot = '';
  for (const s of SLOTS) { const d = read(store, s); if (d && (!best || d.time > best.time)) { best = d; bestSlot = s; } }
  return best ? { slot: bestSlot, data: best } : null;
}

// ------------------------------------------------------------------ 엔딩 기록
function addRecord(store, rec) {
  const list = readJSON(store, KEY.records, []);
  list.push(Object.assign({ time: Date.now() }, rec));
  while (list.length > 100) list.shift();
  store.set(KEY.records, JSON.stringify(list));
  return list;
}
const records = store => readJSON(store, KEY.records, []);

// ------------------------------------------------------------------ 앨범 (저장 슬롯과 상관없이 누적)
const emptyAlbum = () => ({ v: 1, images: [], events: [], endings: [], review: {} });
const loadAlbum = store => Object.assign(emptyAlbum(), readJSON(store, KEY.album, {}));
const saveAlbum = (store, a) => store.set(KEY.album, JSON.stringify(a));
// 이벤트 앨범 칸: @앨범이 정하면 그것, 아니면 종류별 (EVENT_SCHEMA 3-7). null = 앨범에 안 남김
function albumSection(W, ev) {
  if (ev.album === '아니오') return null;
  if (ev.album) return ev.album;
  const lead = ev.cast[0] && W.chars[ev.cast[0]] && W.chars[ev.cast[0]].playable ? ev.cast[0] : '';
  switch (ev.kind) {
    case 'common': return '이야기';
    case 'first': case 'personal': case 'date': case 'conflict': return lead || '이야기';
    case 'group': return '그룹';
    case 'special': return '행사';
    case 'ending': return '엔딩';
    default: return null;   // 일상·돌발·메시지·미니게임
  }
}
// 이벤트 하나가 끝났을 때 앨범에 넣기 → 새로 생긴 것 수
function unlockEvent(W, album, ev, images = []) {
  let n = 0;
  if (albumSection(W, ev) && !album.events.includes(ev.id)) { album.events.push(ev.id); n++; }
  for (const p of images) if (p && !album.images.includes(p)) { album.images.push(p); n++; }
  return n;
}
function unlockEnding(album, char, grade) {
  const k = (char || '공통') + ':' + grade;
  if (album.endings.includes(k)) return 0;
  album.endings.push(k); return 1;
}
function recordReview(album, id, result) {
  const r = album.review[id] = album.review[id] || { tries: 0, best: '' };
  r.tries++;
  const rank = { success: 3, partial: 2, fail: 1, skip: 0, '': -1 };
  if (rank[result] > rank[r.best]) r.best = result;
  return r;
}
// 앨범 목록 (전체 칸 수를 알기 위해 이벤트에서 그림·칸을 모음)
function catalog(W) {
  const sections = {}, images = [];
  for (const ev of W.eventList || []) {
    const sec = albumSection(W, ev);
    if (sec) (sections[sec] = sections[sec] || []).push(ev);
    EV.walk(ev.nodes, n => { if (n.t === 'cmd' && (n.cmd === 'CG' || n.cmd === '그림') && n.args[0] !== '끄기') images.push({ path: n.args[0], ev: ev.id, legacy: n.cmd === '그림' }); });
  }
  const seenImg = new Set();
  return { sections, images: images.filter(x => !seenImg.has(x.path) && seenImg.add(x.path)) };
}

const api = { KEY, SLOTS, serialize, deserialize, save, read, latest, addRecord, records, emptyAlbum, loadAlbum, saveAlbum,
  albumSection, unlockEvent, unlockEnding, recordReview, catalog };
if (isNode) module.exports = api;
else root.AOLState = api;
})(typeof window !== 'undefined' ? window : globalThis);
