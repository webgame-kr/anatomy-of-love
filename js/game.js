/* 장기연애(臟器戀愛) : Anatomy of Love 2.0 — 화면과 진행 (자유행동형)
 * 규칙 계산은 world.js(날짜·장소·행동) · events.js(이벤트·엔딩)가 하고, 이 파일은 화면에 보여 주고 고른 것을 넘긴다.
 * 그림 층은 stage.js. v1(루트 선택형)은 v1/ 폴더에 그대로 있다.
 * 주소 뒤 ?test=1 → data/test/ 의 TEST 데이터만으로 실행 (엔진 시험, 정식 콘텐츠 아님 표시)
 * 주소 뒤 ?dev=1  → 정식 이야기 + TEST 도구(날짜 건너뛰기·호감 올리기 등). 저장은 따로 보관
 */
(async () => {
'use strict';
const $ = (q, el = document) => el.querySelector(q);
const WD = window.AOLWorld, EV = window.AOLEvents, ST = window.AOLStage;
const TEST = new URLSearchParams(location.search).has('test');
const DEV = !TEST && new URLSearchParams(location.search).has('dev');
const TOOLS = TEST || DEV;

// ------------------------------------------------------------------ 불러오기
const get = async f => {
  const r = await fetch(f, { cache: 'no-cache' });
  if (!r.ok) throw new Error(`${f} 파일을 읽지 못했어요 (${r.status})`);
  return r.text();
};
let W;
try {
  W = await window.AOLData.loadAll(get, { test: TEST, testOnly: TEST });
  ST.init(JSON.parse(await get('data/assets.json')), W, { test: TOOLS });
} catch (e) {
  console.error(e);
  $('#layer').innerHTML = `<div class="center"><div class="card"><div class="kicker">데이터 오류</div><h2>데이터를 읽다가 멈췄어요</h2>
    <p></p><p class="src">파일 이름 뒤 숫자가 줄 번호예요. 고친 뒤 새로고침하세요. (node tools/test_events.js 로도 확인 가능)</p></div></div>`;
  $('#layer p').textContent = e.message;
  return;
}
if (W.warnings && W.warnings.length) console.warn('이벤트 점검 경고\n' + W.warnings.join('\n'));
const R = W.rules;
const hasContent = W.eventList.length > 0 && Object.keys(W.actions).length > 0;
const stage = $('#stage'), layer = $('#layer'), modal = $('#modal');
const dialog = $('#dialog'), nameplate = $('#nameplate'), textEl = $('#text');
const PLAYER_COLOR = '#E0607E', OTHER_COLOR = '#64748B';
if (TEST) document.body.classList.add('test');

const opt = Object.assign({ speed: 45, auto: 1.6, showNumbers: R.showNumbers }, JSON.parse(localStorage.getItem('aol2.opt') || '{}'));
const saveOpt = () => localStorage.setItem('aol2.opt', JSON.stringify(opt));
let S = null;          // 게임 상태 (world.newState)
// 저장·앨범 (js/state.js). TEST 모드는 정식 저장과 섞이지 않게 aol2.test.* 키를 씀
const SV = window.AOLState;
const PFX = TEST ? 'aol2.test.' : DEV ? 'aol2.dev.' : 'aol2.';
const store = {
  get: k => localStorage.getItem(k.replace(/^aol2\./, PFX)),
  set: (k, v) => { try { localStorage.setItem(k.replace(/^aol2\./, PFX), v); } catch (e) { toast('저장 공간이 모자라 저장하지 못했어요'); } },
};
const album = SV.loadAlbum(store);
const saveAlbum = () => SV.saveAlbum(store, album);
let canSave = false;   // 자유행동 화면(장소 고르기·장소 안)에서만 저장 가능 — 이벤트 도중 저장 금지
let replaying = false; // 앨범 다시 보기 중 (기록·보상 안 남김)
let backlog = [];
let mode = '';         // '' / 'auto' / 'skip'
const entered = new Set();   // 이 시간대에 들어가 본 장소 (장소 이벤트는 들어갈 때 한 번 확인)

const fill = t => String(t || '').split('{name}').join((S && S.player.name) || '나');
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
function el(html) { const d = document.createElement('div'); d.innerHTML = html.trim(); return d.firstElementChild; }
const charName = c => (W.chars[c] || {}).name || c;
const charColor = c => (W.chars[c] || {}).color || OTHER_COLOR;

// ------------------------------------------------------------------ 중단(타이틀로) 처리
const ABORT = { abort: true };
const pending = new Set();
function wait(setup) {
  return new Promise((res, rej) => {
    const item = { rej };
    pending.add(item);
    setup(v => { if (pending.has(item)) { pending.delete(item); res(v); } });
  });
}
function abortAll() {
  pending.forEach(p => p.rej(ABORT)); pending.clear();
  layer.innerHTML = ''; modal.innerHTML = ''; stage.classList.remove('dim', 'side-menu'); dialog.hidden = true; stopTyping();
}
const sleep = ms => wait(done => setTimeout(done, ms));
async function run(flow) {
  try { await flow(); } catch (e) { if (e !== ABORT) { console.error(e); toast('오류: ' + e.message); } }
}

// ------------------------------------------------------------------ 날짜 글자
const [M0, D0] = (R.period.startDateLabel || '4월 1일').match(/\d+/g).map(Number);
function dateLabel(day) { const d = new Date(2001, M0 - 1, D0 + day - 1); return `${d.getMonth() + 1}월 ${d.getDate()}일`; }
const WEATHER_ICON = { sunny: '☀', cloudy: '☁', rain: '☂', snow: '❄' };
const slotName = (day, id) => (WD.slotsOf(W, day).find(s => s.id === id) || { name: id }).name;
const tagNow = () => (R.timeTags || {})[S.slot] || ((WD.curSlot(W, S) || {}).dayEnd ? 'night' : 'day');

// ------------------------------------------------------------------ 위쪽 정보 (HUD)
function hud(on) {
  $('#hud').hidden = !on; $('#toolbar').hidden = !on;
  if (!on || !S) return;
  const info = WD.dayInfo(W, S), slot = WD.curSlot(W, S);
  $('#hudDay').innerHTML = `<b>D${S.day}</b> ${esc(info.weekday)} · ${dateLabel(S.day)}${info.event ? ` · <span class="ev">${esc(info.event.name)}</span>` : ''}`;
  $('#hudSlot').innerHTML = `${esc(slot.name)} <span class="wx">${WEATHER_ICON[info.weather] || ''} ${esc(info.weatherName)}</span>`;
  const max = Math.max(slot.ap || 0, S.ap);
  $('#hudAP').innerHTML = max ? 'AP ' + '<i class="on"></i>'.repeat(S.ap) + '<i></i>'.repeat(max - S.ap) : '';
  $('#hudLeft').textContent = `남은 날 ${R.period.days - S.day}`;
}

// ------------------------------------------------------------------ 대사 출력
let typing = null, keyHandler = null;
function stopTyping() { if (typing) { clearInterval(typing.t); typing = null; } }
function pages(text) {
  const lines = fill(text).split('\n');
  const out = [];
  for (let i = 0; i < lines.length; i += 3) out.push(lines.slice(i, i + 3).join('\n'));
  return out.filter(p => p.trim() !== '' || out.length === 1);
}
async function say(name, text, color) {
  name = name ? fill(name) : '';
  backlog.push({ name, text: fill(text) });
  if (backlog.length > 300) backlog.shift();
  for (const page of pages(text)) await sayPage(name, page, color);
}
// 기다리지 않고 대화창에 한 줄 (선택지 질문)
function showLine(name, text, color) {
  name = name ? fill(name) : '';
  backlog.push({ name, text: fill(text) });
  stopTyping(); keyHandler = null; dialog.onclick = null;
  dialog.hidden = false; dialog.classList.toggle('narration', !name); dialog.classList.remove('done');
  nameplate.textContent = name; dialog.style.borderColor = name ? color || '' : ''; nameplate.style.background = color || '';
  textEl.textContent = fill(text);
}
function sayPage(name, page, color) {
  dialog.hidden = false;
  dialog.classList.toggle('narration', !name);
  dialog.classList.remove('done');
  nameplate.textContent = name;
  dialog.style.borderColor = name ? color || '' : '';
  nameplate.style.background = color || '';
  return wait(done => {
    let i = 0; stopTyping();
    let advanced = false;
    const adv = () => { if (advanced) return; advanced = true; dialog.onclick = null; done(); };
    const finish = () => {
      stopTyping(); textEl.textContent = page; dialog.classList.add('done');
      if (mode === 'skip') setTimeout(adv, 70);
      else if (mode === 'auto') setTimeout(() => { if (mode === 'auto') adv(); }, opt.auto * 1000 + page.length * 35);
    };
    textEl.textContent = '';
    if (mode === 'skip' || opt.speed >= 100) finish();
    else typing = { t: setInterval(() => { i += 1; textEl.textContent = page.slice(0, i); if (i >= page.length) finish(); }, Math.max(8, 110 - opt.speed)) };
    dialog.onclick = e => { e.stopPropagation(); if (typing) finish(); else adv(); };
    keyHandler = () => dialog.onclick({ stopPropagation() {} });
  });
}
document.addEventListener('keydown', e => {
  if (e.target.tagName === 'INPUT') return;
  if ((e.key === 'Enter' || e.key === ' ') && keyHandler && !modal.children.length && !layer.querySelector('.choice,.btn,input,.go')) {
    e.preventDefault(); keyHandler();
  }
});

// ------------------------------------------------------------------ 레이어 도구
function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('on');
  clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), 2000);
}
function pop(html, color) {
  const p = el(`<div class="lovepop" style="background:${color || 'var(--crimson)'}">${html}</div>`);
  $('#fx').appendChild(p); setTimeout(() => p.remove(), 1700);
}
// 관계 변화 알림 — 숫자는 설정(showNumbers)일 때만
function showChanges(changes) {
  let k = 0;
  for (const c of changes || []) {
    if (c.promise !== undefined) {
      setTimeout(() => toast(c.promise ? `약속: ${c.promise.day}일(${WD.weekday(W, c.promise.day)}) ${slotName(c.promise.day, c.promise.slot)} · ${(W.locs[c.promise.loc] || {}).name || c.promise.loc}` : '약속을 잡지 못했어요'), 200);
      continue;
    }
    if (!c.delta) continue;
    const what = c.key === 'affection' ? '호감' : '신뢰';
    const amt = opt.showNumbers ? ` ${c.delta > 0 ? '+' : ''}${c.delta}` : (c.delta > 0 ? ' ↑' : ' ↓');
    setTimeout(() => pop(`${c.key === 'affection' ? '♥' : '◆'} ${esc(charName(c.char))} ${what}${amt}`, charColor(c.char)), 350 * k++);
  }
}
function choose(options, o = {}) {
  if (mode === 'skip') setMode('');
  stage.classList.add('dim');
  const box = el(`<div class="center"><div class="choices"></div></div>`);
  const list = box.firstElementChild;
  if (o.ask) list.appendChild(el(`<div class="ask">${esc(fill(o.ask))}</div>`));
  const btns = options.map((t, i) => {
    const b = el(`<button class="choice"><span class="no">${i + 1}</span><span>${esc(fill(t))}</span></button>`);
    list.appendChild(b); return b;
  });
  layer.appendChild(box);
  list.style.marginBottom = (dialog.hidden ? 40 : dialog.offsetHeight + 40) + 'px';
  return wait(done => {
    btns.forEach((b, i) => b.onclick = () => {
      box.remove(); stage.classList.remove('dim');
      backlog.push({ name: '선택', text: fill(options[i]) });
      done(i);
    });
  });
}
function card(html, buttons = ['확인'], cls = '') {
  dialog.hidden = true;
  stage.classList.add('dim');
  const box = el(`<div class="center"><div class="card ${cls}">${html}<div class="row"></div></div></div>`);
  const row = box.querySelector('.row');
  layer.appendChild(box);
  return wait(done => {
    buttons.forEach((t, i) => {
      const b = el(`<button class="btn ${i > 0 ? 'ghost' : ''}">${esc(t)}</button>`);
      b.onclick = () => { box.remove(); stage.classList.remove('dim'); done(i); };
      row.appendChild(b);
    });
    if (buttons.length) row.firstElementChild.focus();
  });
}
// 짧게 띄웠다 사라지는 글 (누르면 바로 넘어감)
function banner(html, ms = 1100) {
  const box = el(`<div class="center go"><div class="ep-card">${html}</div></div>`);
  layer.appendChild(box);
  return wait(done => {
    const end = () => { box.remove(); done(); };
    box.onclick = end; keyHandler = end;
    setTimeout(end, mode === 'skip' ? 200 : ms);
  });
}
function setMode(m) {
  mode = mode === m ? '' : m;
  document.querySelectorAll('#toolbar button').forEach(b => b.classList.toggle('on', b.dataset.act === mode));
  if (mode && keyHandler && dialog.classList.contains('done')) keyHandler();
}
// 모달 패널 (게임 진행과 따로 — 닫으면 하던 화면 그대로)
function panel(html, cls = '') {
  const box = el(`<div class="center veil"><div class="card ${cls}"><button class="close-x">✕</button>${html}</div></div>`);
  box.querySelector('.close-x').onclick = () => box.remove();
  box.onclick = e => { if (e.target === box) box.remove(); };
  modal.innerHTML = ''; modal.appendChild(box);
  return box;
}

// ------------------------------------------------------------------ 이벤트 보여 주기
function sceneCtx(speaker) {
  const ev = S ? WD.schoolEventOn(W, S.day) : null;   // 행사 날 장소 배경 변형 (행사 정의 "배경:")
  return { tag: tagNow(), weather: WD.weatherOf(W, S, S.day), speaker, variant: ev && ev.bg ? ev.bg : '' };
}
async function playEvent(ev, via, extra = {}) {
  const runE = EV.startEvent(W, S, ev, via, extra);
  const phone = ev.screen === 'message' ? openPhone(ev) : null;
  hud(S.phase === 'play' && !replaying);
  for (;;) {
    const step = runE.next();
    ST.render(runE.scene, sceneCtx(step.char));
    if (step.t === 'end') break;
    if (step.t === 'say') {
      const nm = step.char ? charName(step.char) : step.who;
      const color = step.char ? charColor(step.char) : (fill(step.who) === fill('{name}') || step.who === '나' ? PLAYER_COLOR : OTHER_COLOR);
      if (phone) await phone.say(nm, step.text, color, !step.char && !!step.who);
      else await say(nm, step.text, color);
    } else if (step.t === 'choice') {
      // 질문은 대화창에 띄운 채로 바로 보기를 보여 준다
      const nm = step.char ? charName(step.char) : step.who;
      if (step.text && phone) phone.show(nm, step.text, charColor(step.char));
      else if (step.text) showLine(nm, step.text, step.char ? charColor(step.char) : OTHER_COLOR);
      else dialog.hidden = true;
      runE.choose(await choose(step.options.map(o => o.text), {}));
    } else if (step.t === 'minigame') {
      runE.minigame(await minigame(step));
    }
  }
  if (phone) phone.close();
  dialog.hidden = true; keyHandler = null;
  const r = runE.result;
  if (!replaying) { showChanges(r.changes); if (SV.unlockEvent(W, album, ev, r.images)) saveAlbum(); }
  hud(S.phase === 'play' && !replaying);
  return r;
}
// 저녁 메시지 화면 (휴대폰 모양)
function openPhone(ev) {
  const box = el(`<div class="center phone-wrap"><div class="phone"><div class="ph-top">${esc(ev.title)}</div><div class="ph-body"></div><div class="ph-tap">눌러서 계속 ▼</div></div></div>`);
  layer.appendChild(box);
  const body = box.querySelector('.ph-body');
  return {
    say(name, text, color, mine) {
      backlog.push({ name: name || '', text: fill(text) });
      const b = el(`<div class="bubble ${mine ? 'mine' : ''}">${name && !mine ? `<b style="color:${color}">${esc(fill(name))}</b>` : ''}<span></span></div>`);
      b.querySelector('span').textContent = fill(text);
      body.appendChild(b); body.scrollTop = body.scrollHeight;
      return wait(done => {
        const go = () => { box.onclick = null; done(); };
        box.onclick = go; keyHandler = go;
        if (mode === 'skip') setTimeout(go, 80);
      });
    },
    show(name, text, color) {
      backlog.push({ name: name || '', text: fill(text) });
      const b = el(`<div class="bubble">${name ? `<b style="color:${color}">${esc(fill(name))}</b>` : ''}<span></span></div>`);
      b.querySelector('span').textContent = fill(text);
      body.appendChild(b); body.scrollTop = body.scrollHeight;
    },
    close() { box.remove(); }
  };
}
// 미니게임 — js/minigame.js (퀴즈·타이핑·순서·타이밍). 시작 화면에 언제나 건너뛰기.
async function minigame(step) {
  dialog.hidden = true; keyHandler = null;
  if (mode === 'skip') setMode('');
  const r = await window.AOLMinigame.play(step.def, step, mgUI);
  // 학습 미니게임은 앨범 "복습"에 결과를 남김 (저장 슬롯과 상관없이)
  if (step.def && step.def.learn && r !== 'skip' && !replaying) { SV.recordReview(album, step.def.kind + ':' + step.def.id, r); saveAlbum(); }
  return r;
}
const mgUI = { el, wait, layer, stage, esc, fill, name: who => (W.chars[who] ? W.chars[who].name : who) };

// ------------------------------------------------------------------ 자유행동 화면
function placeChars(ids) {
  const pos = ids.length === 1 ? ['가운데'] : ids.length === 2 ? ['왼쪽', '오른쪽'] : ['왼쪽', '가운데', '오른쪽'];
  return ids.slice(0, 3).map((id, i) => ({ id, face: '기본', pos: pos[i], outfit: '' }));
}
const metOrTest = c => S.rel[c] && S.rel[c].met > 0;
function whoChips(ids) {
  return ids.map(c => metOrTest(c) ? `<span class="chip" style="--c:${charColor(c)}">${esc(charName(c))}</span>`
    : `<span class="chip unknown">누군가 있다</span>`).join('');
}
// 장소 고르기 → {type:'loc', id} | {type:'next'}
function mapScreen() {
  ST.render({ bg: S.location || (WD.openLocations(W, S)[0] || {}).id || '', chars: [] }, sceneCtx());
  const open = WD.openLocations(W, S);
  const zones = {};
  open.forEach(l => (zones[l.zone] = zones[l.zone] || []).push(l));
  const promises = WD.promisesNow(W, S);
  const box = el(`<div class="free"><div class="free-card map">
    <div class="free-head"><b>어디로 갈까?</b><span>${esc(WD.curSlot(W, S).name)} · AP ${S.ap}</span></div>
    ${promises.length ? `<div class="promise-note">♥ 약속: ${promises.map(p => esc(charName(p.char)) + ' — ' + esc((W.locs[p.loc] || {}).name || p.loc)).join(', ')}</div>` : ''}
    ${Object.entries(zones).map(([z, ls]) => `<div class="zone">${esc(z)}</div><div class="locs">${ls.map(l => {
      const here = WD.presentAt(W, S, l.id).filter(c => W.chars[c] && (W.chars[c].playable || metOrTest(c)));
      return `<button class="loc" data-id="${l.id}"><b>${esc(l.name)}</b><span>${whoChips(here) || '<span class="empty">조용하다</span>'}</span></button>`;
    }).join('')}</div>`).join('')}
    ${open.length ? '' : '<p class="src">지금 갈 수 있는 곳이 없어요.</p>'}
    <div class="free-foot"><button class="btn ghost go" data-next>다음 시간으로 ⏭</button></div>
  </div></div>`);
  layer.appendChild(box);
  return wait(done => {
    box.querySelectorAll('.loc').forEach(b => b.onclick = () => { box.remove(); done({ type: 'loc', id: b.dataset.id }); });
    box.querySelector('[data-next]').onclick = () => { box.remove(); done({ type: 'next' }); };
    keyHandler = null;
  });
}
// 장소 안 메뉴 → {type:'item', item} | {type:'map'} | {type:'next'}
function placeScreen(locId) {
  const loc = W.locs[locId];
  const here = WD.presentAt(W, S, locId);
  ST.render({ bg: locId, chars: placeChars(here.filter(c => W.chars[c].playable || metOrTest(c))) }, sceneCtx());
  const items = [...EV.menuItems(W, S, locId), ...WD.actionsAt(W, S, locId)];
  const note = it => {
    if (!it.enabled) return it.reason;
    if (it.type === 'action' && it.mult < 1 && Object.keys(it.action.reward).length) return it.mult === 0 ? '익숙해져서 보상 없음' : '반복이라 보상 줄어듦';
    return '';
  };
  const box = el(`<div class="free right"><div class="free-card place">
    <div class="free-head"><b>${esc(loc.name)}</b><span>AP ${S.ap}</span></div>
    <div class="here">${here.length ? whoChips(here) : '<span class="empty">아무도 없다</span>'}</div>
    <div class="items">${items.map((it, i) => `<button class="item ${it.type === 'event' ? 'star' : ''}" data-i="${i}" ${it.enabled ? '' : 'disabled'}>
      <b>${esc(it.label)}</b><span class="cost">${it.cost === '전부' ? 'AP 전부' : 'AP ' + it.cost}</span>${note(it) ? `<small>${esc(note(it))}</small>` : ''}</button>`).join('') || '<p class="src">여기서 할 수 있는 일이 없어요.</p>'}</div>
    <div class="free-foot"><button class="btn ghost go" data-map>↩ 다른 장소</button><button class="btn ghost go" data-next>다음 시간 ⏭</button></div>
  </div></div>`);
  layer.appendChild(box);
  stage.classList.add('side-menu');   // 스탠딩을 메뉴 상자 왼쪽에 모음 (css)
  const close = () => { box.remove(); stage.classList.remove('side-menu'); };
  return wait(done => {
    box.querySelectorAll('.item').forEach(b => b.onclick = () => { close(); done({ type: 'item', item: items[Number(b.dataset.i)] }); });
    box.querySelector('[data-map]').onclick = () => { close(); done({ type: 'map' }); };
    box.querySelector('[data-next]').onclick = () => { close(); done({ type: 'next' }); };
    keyHandler = null;
  });
}
// 행동 하나 실행 (연결 이벤트가 있으면 이벤트 → 그 뒤 AP·기본 보상)
async function doItem(it) {
  if (it.type === 'event') return playEvent(it.ev, 'menu');
  const ev = EV.actionEvent(W, S, it);
  let r = { endSlot: false, changes: [] };
  if (ev) r = await playEvent(ev, 'action', { item: it });
  const f = WD.finishAction(W, S, it);
  if (!f.ok) { toast(f.reason); return r; }
  if (!ev) toast(`${it.label} — 했다`);
  showChanges(f.changes);
  hud(true);
  return r;
}

// ------------------------------------------------------------------ 시간 흐름
function nextSlot() {
  const r = WD.advance(W, S);
  entered.clear();
  return r;
}
async function slotIntro(newDay) {
  hud(true);
  const info = WD.dayInfo(W, S), slot = WD.curSlot(W, S);
  if (newDay) {
    ST.render({ bg: '', chars: [] }, sceneCtx());
    await banner(`<div class="route">DAY ${S.day}</div><h2>${dateLabel(S.day)} (${esc(info.weekday)})</h2>
      ${info.event ? `<div class="day">${esc(info.event.name)}</div>` : ''}<div class="lv">${WEATHER_ICON[info.weather] || ''} ${esc(info.weatherName)} · 남은 날 ${R.period.days - S.day}</div>`, 1500);
  }
  if (slot.auto) await banner(`<div class="label">${esc(slot.name)}</div>`, 900);
}
async function dayEnd() {
  const met = W.playable.filter(c => S.rel[c].metDay === S.day).map(charName);
  const tomorrow = S.promises.filter(p => p.day === S.day + 1);
  await card(`<div class="kicker">D${S.day} · 하루 끝</div><h2>${dateLabel(S.day)} 저녁</h2>
    <p>${met.length ? '오늘 만난 사람: ' + met.map(esc).join(', ') : '오늘은 아무와도 깊게 이야기하지 않았다.'}</p>
    ${tomorrow.length ? `<p>내일 약속: ${tomorrow.map(p => esc(charName(p.char)) + ' (' + esc(slotName(p.day, p.slot)) + ')').join(', ')}</p>` : ''}
    <p class="src">하루가 끝나면 자동 저장돼요.</p>`, [S.day >= R.period.days ? '마지막 날을 마친다' : '다음 날로']);
}

async function playLoop() {
  let lastDay = 0, lastSlot = -1;
  while (S.phase === 'play') {
    const newDay = S.day !== lastDay;
    if (newDay || S.slotIndex !== lastSlot) { await slotIntro(newDay); lastDay = S.day; lastSlot = S.slotIndex; }
    const slot = WD.curSlot(W, S);
    // 1. 시간대 시작 자동 이벤트 (약속·필수·행사·메시지)
    const st = EV.slotStart(W, S);
    if (st) {
      let c = st.choices[0];
      if (st.choices.length > 1) {
        const i = await choose(st.choices.map(x => x.via === 'promise' ? `♥ ${charName(x.promise.char)}와의 약속` : (x.ev.menu || x.ev.title)), { ask: '누구와 함께할까?' });
        c = st.choices[i];
      }
      const r = await playEvent(c.ev, c.via, c);
      if (r.endSlot) { nextSlot(); continue; }
    }
    // 2. 수업·저녁은 지나감
    if (slot.dayEnd) { await dayEnd(); nextSlot(); autoSave(); continue; }
    if (slot.auto || S.ap <= 0) { nextSlot(); continue; }
    // 3. 자유행동
    let res;
    canSave = true;
    try { res = !S.location ? await mapScreen() : await placeScreen(S.location); } finally { canSave = false; }
    if (res.type === 'next') { nextSlot(); continue; }
    if (res.type === 'map') { S.location = ''; continue; }
    if (res.type === 'loc') {
      S.location = res.id;
      if (!entered.has(res.id)) {
        entered.add(res.id);
        const pe = EV.placeEvent(W, S, res.id);
        if (pe) { const r = await playEvent(pe, 'place'); if (r.endSlot) { nextSlot(); continue; } }
      }
      continue;
    }
    if (res.type === 'item') {
      const r = await doItem(res.item);
      if (r.endSlot) nextSlot();
    }
  }
  await endingPhase();
}

// ------------------------------------------------------------------ 엔딩
async function endingPhase() {
  hud(false);
  ST.render({ bg: '', chars: [] }, sceneCtx());
  for (const ev of EV.finalEvents(W, S)) await playEvent(ev, 'final');
  hud(false);
  const cands = EV.endingCandidates(W, S);
  let who = '';
  if (cands.length === 1) who = cands[0];
  else if (cands.length > 1) {
    const i = await choose([...cands.map(c => charName(c) + '에게 간다'), '아무에게도 가지 않는다'], { ask: '마지막 날, 누구에게 갈까?' });
    who = cands[i] || '';
  }
  const end = who ? EV.endingFor(W, S, who) : EV.commonEnding(W, S);
  if (end.ev) await playEvent(end.ev, 'ending');
  hud(false);
  S.ending = { char: end.char, grade: end.grade, event: end.ev ? end.ev.id : '' };
  S.phase = 'done';
  SV.addRecord(store, { name: S.player.name, char: end.char || '', grade: end.grade, event: S.ending.event });
  SV.unlockEnding(album, end.char, end.grade); saveAlbum();
  const label = { TRUE: 'TRUE END', NORMAL: 'NORMAL END', BAD: 'BAD END', FRIENDSHIP: 'FRIENDSHIP END', NORMAL_LIFE: 'NORMAL END' }[end.grade];
  await card(`<div class="ending-card ${end.grade}" style="text-align:center"><div class="kicker">${end.char ? esc(charName(end.char)) : '공통'}</div>
    <h2>${label}</h2><p>${end.ev ? esc(end.ev.title) : '[PLACEHOLDER] 엔딩 이벤트가 아직 없어요'}</p></div>`, ['타이틀로']);
  goTitle();
}

// ------------------------------------------------------------------ 패널: 달력·관계·로그·메뉴
function calendarPanel() {
  const head = WD.WEEK.map(d => `<div class="wd">${d}</div>`).join('');
  const startIdx = WD.WEEK.indexOf(WD.weekday(W, 1));
  let cells = '<div class="cal-cell blank"></div>'.repeat(startIdx);
  for (let d = 1; d <= R.period.days; d++) {
    const info = WD.dayInfo(W, S, d);
    const pr = S.promises.filter(p => p.day === d);
    cells += `<div class="cal-cell ${d === S.day ? 'today' : ''} ${d < S.day ? 'past' : ''} ${info.weekend ? 'we' : ''}">
      <b>${d}</b><small>${dateLabel(d)}</small>
      ${info.event ? `<span class="tag">${esc(info.event.name)}</span>` : ''}
      ${info.periodEvents.map(e => `<span class="tag soft">${esc(e.name)} 기간</span>`).join('')}
      ${pr.map(p => `<span class="tag pr" style="--c:${charColor(p.char)}">♥ ${esc(charName(p.char))} ${esc(slotName(d, p.slot))}</span>`).join('')}
      ${d === S.day ? `<span class="wx">${WEATHER_ICON[info.weather] || ''}</span>` : ''}</div>`;
  }
  panel(`<div class="kicker">달력</div><h2>${dateLabel(1)} ~ ${dateLabel(R.period.days)}</h2><div class="cal">${head}${cells}</div>`, 'wide');
}
function relationPanel() {
  const stages = R.stages.length;
  const rows = W.playable.map(c => {
    const r = S.rel[c], ch = W.chars[c];
    const k = WD.stageIndex(W, r.affection);
    const known = r.met > 0;
    const pic = ST.pathOf(ch.card);
    const pr = S.promises.filter(p => p.char === c);
    return `<div class="bond ${known ? '' : 'unknown'}" style="--c:${ch.color}"><div class="face" style="background-image:url('${pic}')"></div><div>
      <b style="color:${ch.color}">${known ? esc(ch.name) : '???'}</b>${r.lover ? '<span class="end-badge">연인</span>' : ''}
      <div class="hearts">${'♥'.repeat(k + 1)}<span class="off">${'♡'.repeat(stages - k - 1)}</span> <span>${known ? esc(R.stages[k].name) : '아직 만나지 않음'}</span></div>
      ${known && opt.showNumbers ? `<small>호감 ${r.affection} · 신뢰 ${r.trust} · 만남 ${r.met}일 · 데이트 ${r.dates.length}</small>` : ''}
      ${known ? `<small>${r.contact ? '연락처 ✓' : '연락처 없음'}${r.canConfess ? ' · 고백 가능' : ''}${pr.length ? ' · 약속 ' + pr.map(p => p.day + '일').join(', ') : ''}</small>` : ''}
    </div></div>`;
  }).join('');
  panel(`<div class="kicker">관계</div><h2>사람들</h2>${rows}<p class="src">숫자는 설정에서 켜면 보여요.</p>`);
}
function logPanel() {
  panel(`<div class="kicker">LOG</div><h2>지난 대사</h2><div class="log">${backlog.slice(-80).map(b => `<p>${b.name ? `<b>${esc(b.name)}</b>` : ''}${esc(b.text)}</p>`).join('') || '<p>아직 없어요.</p>'}</div>`);
  const c = modal.querySelector('.card'); c.scrollTop = c.scrollHeight;
}
function settingsPanel() {
  const box = panel(`<div class="kicker">설정</div><h2>설정</h2><div class="settings">
    <label>글자 속도 <input type="range" min="10" max="100" value="${opt.speed}" data-k="speed"></label>
    <label>자동 진행 기다림(초) <input type="range" min="0.5" max="4" step="0.1" value="${opt.auto}" data-k="auto"></label>
    <label><input type="checkbox" data-k="showNumbers" ${opt.showNumbers ? 'checked' : ''}> 관계 숫자(호감·신뢰) 보기</label></div>`);
  box.querySelectorAll('input').forEach(i => i.oninput = () => { opt[i.dataset.k] = i.type === 'checkbox' ? i.checked : Number(i.value); saveOpt(); });
}
function menuPanel() {
  const box = panel(`<div class="kicker">메뉴</div><h2>메뉴</h2>
    <button class="list-btn" data-a="cal">달력</button><button class="list-btn" data-a="rel">관계</button>
    <button class="list-btn" data-a="save" ${canSave ? '' : 'disabled'}>저장${canSave ? '' : ' (장소를 고르는 화면에서만 할 수 있어요)'}</button>
    <button class="list-btn" data-a="load">불러오기</button><button class="list-btn" data-a="album">추억 앨범</button>
    <button class="list-btn" data-a="set">설정</button>${TOOLS ? '<button class="list-btn" data-a="test">TEST 도구</button>' : ''}
    <button class="list-btn" data-a="title">타이틀로 (마지막 저장 뒤 진행은 사라져요)</button>`);
  box.querySelectorAll('[data-a]').forEach(b => b.onclick = () => ({ cal: calendarPanel, rel: relationPanel, set: settingsPanel, test: testPanel,
    save: () => slotPanel('save'), load: () => slotPanel('load'), album: () => albumPanel('ev'),
    title: () => { modal.innerHTML = ''; goTitle(); } })[b.dataset.a]());
}
// ------------------------------------------------------------------ 저장·불러오기
const slotTitle = s => s === 'auto' ? '자동 저장' : '슬롯 ' + s;
function autoSave() {
  if (!S || (S.phase !== 'play' && S.phase !== 'ending')) return;
  S.entered = [];
  SV.save(store, W, S, 'auto', S.phase === 'ending' ? '마지막 날 밤' : `${S.day}일 아침`);
  toast('자동 저장했어요');
}
function saveTo(slot) {
  S.entered = [...entered];
  const where = S.location ? (W.locs[S.location] || {}).name || '' : '';
  SV.save(store, W, S, slot, `${S.day}일 ${slotName(S.day, S.slot)}${where ? ' · ' + where : ''}`);
  toast(`${slotTitle(slot)}에 저장했어요`);
}
function slotPanel(kind) {
  const saving = kind === 'save';
  const slots = SV.SLOTS.filter(s => !saving || s !== 'auto');
  const box = panel(`<div class="kicker">${saving ? '저장' : '불러오기'}</div><h2>${saving ? '어디에 저장할까?' : '어느 기록을 불러올까?'}</h2>
    ${slots.map(s => { const d = SV.read(store, s); return `<button class="list-btn slot" data-s="${s}" ${!saving && !d ? 'disabled' : ''}>
      <b>${slotTitle(s)}</b><span>${d ? `${esc(d.player.name || '')} · D${d.day} · ${esc(d.label)}<small>${new Date(d.time).toLocaleString('ko-KR')}</small>` : '비어 있음'}</span></button>`; }).join('')}
    <p class="src">${saving ? '이미 있는 슬롯은 두 번 눌러야 덮어써요.' : '하루가 끝날 때마다 자동 저장돼요.'}${TOOLS ? ' (시험 모드 저장은 정식 저장과 따로 보관)' : ''}</p>`);
  box.querySelectorAll('[data-s]').forEach(b => b.onclick = () => {
    const s = b.dataset.s;
    if (saving) {
      if (!canSave) return toast('지금은 저장할 수 없어요');
      if (SV.read(store, s) && !b.classList.contains('warn')) { b.classList.add('warn'); b.querySelector('span').textContent = '한 번 더 누르면 덮어써요'; return; }
      saveTo(s); slotPanel('save');
    } else loadGame(SV.read(store, s));
  });
}
function loadGame(data) {
  let res;
  try { res = SV.deserialize(W, data); } catch (e) { toast(e.message); return; }
  abortAll(); setMode('');
  S = res.S; backlog = []; entered.clear(); (S.entered || []).forEach(x => entered.add(x));
  if (res.warnings.length) toast('데이터가 바뀌어 일부 기록을 정리했어요: ' + res.warnings.join(' / '));
  else toast('불러왔어요');
  run(playLoop);
}

// ------------------------------------------------------------------ 추억 앨범 (저장 슬롯과 상관없이 쌓임)
const GRADE_NAME = { TRUE: 'TRUE END', NORMAL: 'NORMAL END', BAD: 'BAD END', FRIENDSHIP: 'FRIENDSHIP END', NORMAL_LIFE: 'NORMAL END' };
const RESULT_NAME = { success: '성공', partial: '부분', fail: '실패' };
function albumPanel(tab) {
  const cat = SV.catalog(W);
  const tabs = [['ev', '이벤트'], ['img', '그림'], ['end', '엔딩'], ['study', '복습'], ['rec', '기록']];
  let body = '';
  if (tab === 'ev') {
    const rank = k => k === '이야기' ? 0 : W.chars[k] ? 1 + W.playable.indexOf(k) / 100 : k === '그룹' ? 2 : k === '행사' ? 3 : k === '엔딩' ? 5 : 4;
    const secs = Object.entries(cat.sections).sort((x, y) => rank(x[0]) - rank(y[0]));
    body = secs.map(([sec, evs]) => {
      const got = evs.filter(e => album.events.includes(e.id)).length;
      return `<h3>${esc(W.chars[sec] ? charName(sec) : sec)} <small>${got} / ${evs.length}</small></h3><div class="alb-list">${evs.map(e => album.events.includes(e.id)
        ? `<div class="alb-ev on"><span>${esc(e.title)}</span>${S ? '' : `<button class="mini" data-replay="${e.id}">다시 보기</button>`}</div>`
        : '<div class="alb-ev">？？？</div>').join('')}</div>`;
    }).join('') || '<p>아직 앨범에 남는 이벤트가 없어요.</p>';
    if (S && secs.length) body += '<p class="src">다시 보기는 타이틀 화면의 앨범에서 할 수 있어요.</p>';
  } else if (tab === 'img') {
    const imgs = cat.images.filter(im => ST.shownOf(im.path));   // 아직 안 그린 CG는 앨범 칸도 만들지 않음
    body = `<div class="alb-grid">${imgs.map(im => album.images.includes(im.path)
      ? `<button class="alb-img" data-img="${esc(im.path)}" style="background-image:url('${ST.shownOf(im.path)}')"></button>`
      : '<div class="alb-img locked">？</div>').join('')}</div>${imgs.length ? '' : '<p>아직 앨범에 남는 그림이 없어요.</p>'}`;
  } else if (tab === 'end') {
    const rows = W.playable.map(c => [charName(c), c, ['TRUE', 'NORMAL', 'BAD']]);
    rows.push(['공통', '공통', ['FRIENDSHIP', 'NORMAL_LIFE']]);
    body = rows.map(([nm, key, gs]) => `<div class="alb-end"><b>${esc(nm)}</b>${gs.map(g => `<span class="${album.endings.includes(key + ':' + g) ? 'on ' + g : ''}">${album.endings.includes(key + ':' + g) ? GRADE_NAME[g] : '？？？'}</span>`).join('')}</div>`).join('');
  } else if (tab === 'study') {
    const Q = W.quiz, byMech = {};
    Object.values(Q.questions).forEach(q => (byMech[q.mechanism] = byMech[q.mechanism] || []).push(q));
    const badge = k => { const r = album.review[k]; return r && r.best ? `<em class="rb ${r.best}">${RESULT_NAME[r.best] || ''}</em>` : ''; };
    body = '<p class="src">게임 밖에서 문제은행을 다시 풀어 봐요. 결과는 게임 진행에 영향이 없어요.</p>' + Object.entries(byMech).map(([m, qs]) => `<h3>${esc((Q.mechanisms[m] || {}).name || m)}</h3><div class="alb-list">
      ${qs.map(q => `<button class="list-btn mini-row" data-q="${esc(q.id)}">${esc(fill(q.ask || q.id)).slice(0, 44)}${badge('quiz:' + q.id)}</button>`).join('')}
      ${Q.typing[m] ? `<button class="list-btn mini-row" data-t="${esc(m)}">⌨ 용어 타이핑 (${Q.typing[m].items.length}개)${badge('typing:' + m)}</button>` : ''}</div>`).join('');
  } else if (tab === 'rec') {
    const recs = SV.records(store).slice().reverse();
    body = recs.length ? `<div class="alb-list">${recs.map(r => `<div class="alb-ev on"><span>${esc(r.name || '')} · ${r.char ? esc(charName(r.char)) : '공통'} ${GRADE_NAME[r.grade] || r.grade}</span><small>${new Date(r.time).toLocaleDateString('ko-KR')}</small></div>`).join('')}</div>` : '<p>아직 본 엔딩이 없어요.</p>';
  }
  const box = panel(`<div class="kicker">추억 앨범</div><h2>앨범</h2>
    <div class="tabs">${tabs.map(([k, n]) => `<button data-tab="${k}" class="${k === tab ? 'on' : ''}">${n}</button>`).join('')}</div>${body}`, 'wide');
  box.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => albumPanel(b.dataset.tab));
  box.querySelectorAll('[data-img]').forEach(b => b.onclick = () => {
    const v = el(`<div class="center veil alb-view"><img src="${ST.shownOf(b.dataset.img)}" alt=""></div>`);
    v.onclick = () => v.remove(); modal.appendChild(v);
  });
  box.querySelectorAll('[data-replay]').forEach(b => b.onclick = () => run(() => replay(W.events[b.dataset.replay])));
  const study = async (kind, id) => {
    modal.innerHTML = '';
    const def = EV.minigameDef(W, kind === 'quiz' ? '퀴즈' : '타이핑', id);
    const r = await window.AOLMinigame.play(def, { kind, id, title: kind === 'quiz' ? '복습 퀴즈' : '복습 타이핑', intro: '' }, mgUI);
    if (r !== 'skip') { SV.recordReview(album, kind + ':' + id, r); saveAlbum(); }
    albumPanel('study');
  };
  box.querySelectorAll('[data-q]').forEach(b => b.onclick = () => run(() => study('quiz', b.dataset.q)));
  box.querySelectorAll('[data-t]').forEach(b => b.onclick = () => run(() => study('typing', b.dataset.t)));
}
// 다시 보기: 임시 상태로 이벤트만 재생 (진짜 저장·앨범·관계에는 영향 없음). 타이틀에서만
async function replay(ev) {
  const lastName = (SV.records(store).slice(-1)[0] || {}).name || '나';
  abortAll(); layer.innerHTML = '';
  replaying = true;
  S = WD.newState(W, { name: lastName, seed: 1 });
  try { await playEvent(ev, 'replay'); } finally { replaying = false; }
  goTitle(); albumPanel('ev');
}

function mgSamples() {
  const out = Object.values(W.minigames).map(d => ({ kind: d.kind === 'order' ? '순서' : '타이밍', id: d.id, label: `${d.kind === 'order' ? '순서' : '타이밍'} · ${d.id}`, def: d }));
  const q = Object.keys(W.quiz.questions)[0], t = Object.keys(W.quiz.typing)[0];
  if (q) out.push({ kind: '퀴즈', id: q, label: '퀴즈 · ' + q, def: EV.minigameDef(W, '퀴즈', q) });
  if (t) out.push({ kind: '타이핑', id: t, label: '타이핑 · ' + t, def: EV.minigameDef(W, '타이핑', t) });
  return out;
}
// TEST 모드 도구 — 화면 확인을 빠르게 (정식 게임에는 안 보임)
function testPanel() {
  const box = panel(`<div class="kicker">TEST 도구</div><h2>시험용</h2><p class="src">TEST·개발 모드(?test=1, ?dev=1)에서만 보여요.</p>
    <label>날짜 건너뛰기 <input type="number" min="${S.day + 1}" max="${R.period.days}" value="${Math.min(S.day + 1, R.period.days)}" data-day style="width:5em"></label>
    <button class="list-btn" data-a="jump">그 날 아침으로 (사이 이벤트는 건너뜀)</button>
    ${W.playable.map(c => `<button class="list-btn" data-love="${c}">${esc(charName(c))} 호감 +10 · 만남 처리</button>`).join('')}
    <button class="list-btn" data-a="end">바로 엔딩 단계로</button>
    <h3>미니게임 바로 해 보기 (결과는 게임에 안 남음)</h3>
    ${mgSamples().map((m, i) => `<button class="list-btn" data-mg="${i}">${esc(m.label)}</button>`).join('')}`);
  box.querySelectorAll('[data-mg]').forEach(b => b.onclick = async () => {
    const m = mgSamples()[Number(b.dataset.mg)];
    modal.innerHTML = '';
    const r = await window.AOLMinigame.play(m.def, { kind: m.kind, id: m.id, title: m.label, intro: '' }, mgUI);
    toast('결과: ' + r);
  });
  const restart = () => { modal.innerHTML = ''; abortAll(); run(playLoop); };
  box.querySelector('[data-a=jump]').onclick = () => {
    const d = Number(box.querySelector('[data-day]').value);
    while (S.phase === 'play' && S.day < d) nextSlot();
    S.location = ''; restart();
  };
  box.querySelectorAll('[data-love]').forEach(b => b.onclick = () => {
    const c = b.dataset.love; WD.changeRel(W, S, c, 'affection', 10); WD.meet(W, S, c); toast(`${charName(c)} 호감 ${S.rel[c].affection}`);
  });
  box.querySelector('[data-a=end]').onclick = () => { S.phase = 'ending'; restart(); };
}
$('#toolbar').onclick = e => {
  const a = e.target.closest('button'); if (!a) return;
  ({ log: logPanel, auto: () => setMode('auto'), skip: () => setMode('skip'), cal: calendarPanel, rel: relationPanel, menu: menuPanel })[a.dataset.act]();
};

// ------------------------------------------------------------------ 타이틀
function goTitle() {
  abortAll(); hud(false); setMode(''); S = null;
  ST.render({ bg: R.titleImage || 'common/title', chars: [] }, { tag: 'day', weather: 'sunny' });
  const box = el(`<div class="title-screen"><div class="title-box">
    <div class="sub">ANATOMY OF LOVE 2.0</div>
    <h1>장기연애<small>臟器戀愛 · 인연고등학교</small></h1>
    <p class="tag">전학 온 첫날부터 ${R.period.days}일. 누구와 시간을 보낼지는 네가 정한다.</p>
    ${!hasContent && !TEST ? `<p class="notice">2.0 정식 이야기를 준비하고 있어요. 지금은 이전 버전(v1)을 플레이하거나, 시스템 시험용 TEST 모드를 볼 수 있어요.</p>` : ''}
    ${DEV ? `<p class="notice test">개발 모드 — 정식 이야기에 시험 도구(☰ → TEST 도구)를 켠 상태예요. 저장은 따로 보관돼요.</p>` : ''}
    ${TEST ? `<p class="notice test">TEST 모드 — 화면에 나오는 이야기는 시스템 시험용 임시 데이터예요 (정식 시나리오 아님).</p>` : ''}
    <div class="menu">
      ${hasContent || TEST ? '<button data-a="new">새로 시작</button>' : '<button data-a="test">TEST 모드로 보기</button>'}
      <button data-a="cont" ${SV.latest(store) ? '' : 'disabled'}>이어하기</button>
      <button data-a="load">불러오기</button>
      <button data-a="album">추억 앨범</button>
      <button data-a="v1">이전 버전 (v1) 플레이</button>
      <button data-a="set">설정</button>
    </div></div><div class="title-foot">${TEST ? 'TEST 데이터' : DEV ? '개발 모드 · DRAFT' : 'DRAFT'} · v1은 /v1/ 에 그대로 보존</div></div>`);
  layer.appendChild(box);
  box.querySelectorAll('[data-a]').forEach(b => b.onclick = () => {
    const a = b.dataset.a;
    if (a === 'new') run(newGame);
    if (a === 'test') location.search = '?test=1';
    if (a === 'v1') location.href = 'v1/';
    if (a === 'set') settingsPanel();
    if (a === 'cont') { const l = SV.latest(store); if (l) loadGame(l.data); }
    if (a === 'load') slotPanel('load');
    if (a === 'album') albumPanel('ev');
  });
}
function askName() {
  const box = el(`<div class="center veil"><div class="card"><div class="kicker">전학생</div><h2>이름을 알려 줘</h2>
    <p>인연고등학교 2학년으로 전학 온 너의 이름.</p><input class="name-in" maxlength="8" placeholder="이름 (8자까지)">
    <div class="row"><button class="btn">시작</button></div></div></div>`);
  layer.appendChild(box);
  const inp = box.querySelector('input');
  setTimeout(() => inp.focus({ preventScroll: true }), 50);
  return wait(done => {
    const go = () => { const v = inp.value.trim(); if (!v) { inp.focus(); toast('이름을 적어 주세요'); return; } box.remove(); done(v); };
    box.querySelector('.btn').onclick = go;
    inp.onkeydown = e => { if (e.key === 'Enter') go(); };
  });
}
async function newGame() {
  layer.innerHTML = '';
  const name = await askName();
  S = WD.newState(W, { name });
  backlog = []; entered.clear();
  await playLoop();
}

goTitle();
})();
