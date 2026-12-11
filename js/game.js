/* 장기연애(臟器戀愛) : Anatomy of Love — 웹 미연시 엔진
 * 대본은 글 파일(data/script/…, data/quiz/…)에 있고 js/script.js 가 읽어 준다.
 * 이 파일은 읽은 대본을 화면에 보여 주기만 한다. 규칙은 파이썬 원본과 같다. */
(async () => {
'use strict';
const $ = (q, el = document) => el.querySelector(q);
const P = window.AOLScript;

// ------------------------------------------------------------------ 대본 불러오기
async function loadStory() {
  const get = async f => {
    const r = await fetch(f, { cache: 'no-cache' });
    if (!r.ok) throw new Error(`${f} 파일을 읽지 못했어요 (${r.status})`);
    return r.text();
  };
  const game = JSON.parse(await get('data/game.json'));
  const base = `data/script/${game.version}/`;
  const S = { version: game.version, rules: game.rules, contentStatus: game.contentStatus,
    titleImage: P.imgPath(game.titleImage), albumImage: P.imgPath(game.albumImage),
    characters: [], episodes: {}, endings: {}, mechanisms: {}, typingSets: {}, quiz: {} };
  const jobs = [get(base + 'prologue.txt').then(t => { S.prologue = P.parseScene(t, base + 'prologue.txt'); })];
  for (const c of game.characters) {
    S.characters.push(Object.assign({}, c, { image: P.imgPath(c.image), episodes: c.episodes.map(f => c.id + f) }));
    if (!c.playable) continue;
    const qf = `data/quiz/${c.id}.txt`;
    jobs.push(get(qf).then(t => {
      const q = P.parseQuiz(t, qf);
      Object.assign(S.mechanisms, q.mechanisms); Object.assign(S.quiz, q.questions);
      for (const [k, v] of Object.entries(q.typing)) S.typingSets[k] = v.items;
    }));
    for (const f of c.episodes) {
      const file = `${base}${c.id}/${f}.txt`;
      jobs.push(get(file).then(t => { S.episodes[c.id + f] = P.parseScene(t, file); }));
    }
    const ef = `${base}${c.id}/endings.txt`;
    jobs.push(get(ef).then(t => { S.endings[c.id] = P.parseEndings(t, ef); }));
  }
  await Promise.all(jobs);
  return S;
}
let S;
try { S = await loadStory(); }
catch (e) {
  console.error(e);
  $('#layer').innerHTML = `<div class="center"><div class="card"><div class="kicker">대본 오류</div><h2>대본을 읽다가 멈췄어요</h2>
    <p></p><p class="src">파일 이름 뒤 숫자가 줄 번호예요. 고친 뒤 새로고침하세요.</p></div></div>`;
  $('#layer p').textContent = e.message;
  return;
}
const R = S.rules;
const stage = $('#stage'), layer = $('#layer'), modal = $('#modal');
const dialog = $('#dialog'), nameplate = $('#nameplate'), textEl = $('#text');

const CHAR_COLOR = { heart: '#BF113C', lung: '#3A78B8', kidney: '#5B2A4E' };   // 그림 색 기준 (폐 하늘파랑, 신장 자두보라)
const PLAYER_COLOR = '#E0607E', OTHER_COLOR = '#64748B';

// ------------------------------------------------------------------ 상태
let G = { name: '', cur: '', prog: {} };   // 플레이어 이름, 지금 캐릭터, 캐릭터별 진행
let cur = null;                              // 지금 진행 중인 progress (다시 보기면 임시)
let place = null;                            // 저장용 위치 {ep, scene}
let backlog = [];
const opt = Object.assign({ speed: 45, auto: 1.6 }, JSON.parse(localStorage.getItem('aol.opt') || '{}'));
let mode = '';                               // '' / 'auto' / 'skip'
let inGame = false;

const byId = {}; S.characters.forEach(c => byId[c.id] = c);
const fill = t => (t || '').split('{name}').join(G.name || '나');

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
  clearLayer(); hideDialog(); stopTyping();
}
const sleep = ms => wait(done => setTimeout(done, ms));

// ------------------------------------------------------------------ 그림
let bgFront = $('#bgA'), bgBack = $('#bgB'), shown = '', baseImage = '';
function showImage(path) {
  if (!path || path === shown) return;
  shown = path;
  bgBack.src = path;
  bgBack.onload = () => {
    bgBack.classList.add('on'); bgFront.classList.remove('on');
    [bgFront, bgBack] = [bgBack, bgFront];
    $('#bgBlur').style.backgroundImage = `url("${path}")`;
  };
}
// 장면 그림은 앞 그림을 이어 쓰므로, 중간부터 시작할 때는 그 전까지 마지막 그림을 찾는다
function imageBefore(ep, index) {
  const nodes = S.episodes[ep].nodes;
  for (let i = index - 1; i >= 0; i--) if ((nodes[i].t === 'img' || nodes[i].t === 'bg') && nodes[i].path) return nodes[i].path;
  return S.episodes[ep].image || '';
}
// 그림 미리 불러오기
function preload(list) { list.forEach(p => { if (p) { const i = new Image(); i.src = p; } }); }

// ------------------------------------------------------------------ 반짝이
function particles(on) {
  const box = $('#particles');
  clearInterval(particles.t); box.innerHTML = '';
  if (!on) return;
  particles.t = setInterval(() => {
    if (document.hidden) return;
    const s = document.createElement('span');
    s.className = 'pt'; s.textContent = Math.random() < .5 ? '♥' : '✦';
    s.style.left = Math.random() * 100 + '%';
    s.style.fontSize = 8 + Math.random() * 14 + 'px';
    s.style.animationDuration = 7 + Math.random() * 6 + 's';
    box.appendChild(s);
    setTimeout(() => s.remove(), 14000);
  }, 650);
}

// ------------------------------------------------------------------ HUD
function relation(love) { for (const [v, n] of R.stages) if (love >= v) return n; return '첫 만남'; }
function hud(on, day) {
  $('#hud').hidden = !on; $('#toolbar').hidden = !on;
  if (!on || !cur) return;
  const c = byId[cur.character];
  $('#hudChar').textContent = c.name;
  if (day !== undefined) $('#hudDay').textContent = day ? 'DAY ' + String(day).padStart(2, '0') : '';
  const f = Math.floor(cur.love / 10);
  $('#hudHearts').innerHTML = '♥'.repeat(f) + '<span class="off">' + '♡'.repeat(10 - f) + '</span>';
  $('#hudLove').textContent = cur.love;
  $('#hudStage').textContent = relation(cur.love);
  stage.style.setProperty('--who', CHAR_COLOR[cur.character] || '#BF113C');
}

// ------------------------------------------------------------------ 대사 출력
let typing = null;
function stopTyping() { if (typing) { clearInterval(typing.t); typing = null; } }
function hideDialog() { dialog.hidden = true; }
function colorFor(name) {
  if (!name) return null;
  if (name === G.name) return PLAYER_COLOR;
  const c = S.characters.find(x => x.name === name);
  if (c && CHAR_COLOR[c.id]) return CHAR_COLOR[c.id];
  return OTHER_COLOR;
}
// 긴 글은 3줄씩 나눠 보여 준다
function pages(text) {
  const lines = fill(text).split('\n');
  const out = [];
  for (let i = 0; i < lines.length; i += 3) out.push(lines.slice(i, i + 3).join('\n'));
  return out.filter(p => p.trim() !== '' || out.length === 1);
}
async function say(name, text, o = {}) {
  name = name ? fill(name) : '';
  backlog.push({ name, text: fill(text) });
  if (backlog.length > 300) backlog.shift();
  const list = o.whole ? [fill(text)] : pages(text);   // 문제·선택지 질문은 나누지 않는다 (조건이 사라지지 않게)
  for (const page of list) await sayPage(name, page, o);
}
function sayPage(name, page, o) {
  dialog.hidden = false;
  dialog.classList.toggle('narration', !name);
  dialog.classList.remove('done');
  nameplate.textContent = name;
  const col = colorFor(name);
  dialog.style.borderColor = col || '';
  nameplate.style.background = col || '';
  return wait(done => {
    let i = 0; stopTyping();
    const finish = () => {
      stopTyping(); textEl.textContent = page; dialog.classList.add('done');
      if (mode === 'skip') setTimeout(() => adv(), 70);
      else if (mode === 'auto') setTimeout(() => { if (mode === 'auto') adv(); }, opt.auto * 1000 + page.length * 35);
    };
    let advanced = false;
    const adv = () => { if (advanced) return; advanced = true; dialog.onclick = null; done(); };
    textEl.textContent = '';
    if (mode === 'skip' || opt.speed >= 100) finish();
    else typing = { t: setInterval(() => {
      i += 1; textEl.textContent = page.slice(0, i);
      if (i >= page.length) finish();
    }, Math.max(8, 110 - opt.speed)) };
    dialog.onclick = e => {
      e.stopPropagation();
      if (typing) finish(); else adv();
    };
    keyHandler = () => dialog.onclick({ stopPropagation() {} });
  });
}
let keyHandler = null;
document.addEventListener('keydown', e => {
  if (e.target.tagName === 'INPUT') return;
  if ((e.key === 'Enter' || e.key === ' ') && !dialog.hidden && !modal.children.length && !layer.querySelector('.choice,.btn,input')) {
    e.preventDefault(); keyHandler && keyHandler();
  }
});

// ------------------------------------------------------------------ 레이어 도구
function clearLayer() { layer.innerHTML = ''; stage.classList.remove('dim'); }
function el(html) { const d = document.createElement('div'); d.innerHTML = html.trim(); return d.firstElementChild; }
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('on');
  clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), 1800);
}
function lovePop(n) {
  const p = el(`<div class="lovepop">♥ 호감도 +${n}</div>`);
  $('#fx').appendChild(p); setTimeout(() => p.remove(), 1700);
}
// 버튼 여러 개 중 하나 고르기 → 1부터 번호
function choose(options, o = {}) {
  if (mode === 'skip') setMode('');
  stage.classList.add('dim');
  const box = el(`<div class="center"><div class="choices ${o.quiz ? 'quiz' : ''}"></div></div>`);
  const list = box.firstElementChild;
  if (o.badge) list.appendChild(el(`<div style="text-align:center"><span class="badge">${esc(o.badge)}</span></div>`));
  if (o.ask) list.appendChild(el(`<div class="ask">${esc(o.ask)}</div>`));
  const btns = options.map((t, i) => {
    const b = el(`<button class="choice"><span class="no">${i + 1}</span><span>${esc(fill(t))}</span></button>`);
    if (o.disabled && o.disabled.includes(i + 1)) b.disabled = true;
    list.appendChild(b); return b;
  });
  layer.appendChild(box);
  list.style.marginBottom = (dialog.hidden ? 40 : dialog.offsetHeight + 40) + 'px';   // 대화창 위에 뜨게
  return wait(done => {
    btns.forEach((b, i) => b.onclick = () => {
      box.remove(); stage.classList.remove('dim');
      backlog.push({ name: '선택', text: fill(options[i]) });
      done(i + 1);
    });
  });
}
// 카드 하나 띄우고 버튼으로 닫기 → 누른 버튼 번호(0부터)
function card(html, buttons = ['확인'], cls = '') {
  hideDialog();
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
function setMode(m) {
  mode = mode === m ? '' : m;
  document.querySelectorAll('#toolbar button').forEach(b => b.classList.toggle('on', b.dataset.act === mode));
  if (mode && keyHandler && dialog.classList.contains('done')) keyHandler();
}

// ------------------------------------------------------------------ 진행 상태 (파이썬 new_progress와 같음)
function newProgress(id, replay = false) {
  return { character: id, replay, love: R.startLove, episode: 0, scene: 0, rewarded: [], first_result: {},
    wrong: [], retry_right: [], reviewed: [], solved: [], typing_unlocked: [], typing_done: [], episodes_done: [], flags: [], ending: '' };
}
function giveLove(p, key, amount) {
  if (!amount) return;
  if (p.replay) { toast('다시 보기라 호감도는 바뀌지 않아요'); return; }
  if (p.rewarded.includes(key)) { toast('이미 받은 보상이에요'); return; }
  p.rewarded.push(key);
  const love = Math.max(0, Math.min(R.maxLove, p.love + amount));
  const gained = love - p.love; p.love = love;
  if (gained > 0) lovePop(gained);
  hud(true);
}
// 문제 목록: [문제 id, 학습 데이터(보기·정답·해설), 대본 장면]
function questions(id) {
  const out = [];
  for (const ep of byId[id].episodes) P.walk((S.episodes[ep] || {}).nodes, n => { if (n.t === 'question' && S.quiz[n.id]) out.push([n.id, S.quiz[n.id], n]); });
  return out;
}
const mechIds = id => Object.keys(S.mechanisms).filter(k => k.startsWith(id + '.'));
function mechDone(p, m) {
  if (p.typing_done.includes(m)) return true;
  let n = 0;
  for (const [q, s] of questions(p.character)) if (s.mechanism === m) { n++; if (!p.solved.includes(q)) return false; }
  return n > 0;
}
const doneMechs = p => mechIds(p.character).filter(m => mechDone(p, m));
const firstRight = p => Object.values(p.first_result).filter(Boolean).length;
function accuracy(p) {
  const t = Object.keys(p.first_result).length;
  return t ? Math.round(firstRight(p) / t * 100) + '%' : '기록 없음';
}
function decideEnding(p) {
  const all = mechIds(p.character).every(m => !S.mechanisms[m].required || mechDone(p, m));
  if (p.love >= R.trueEnd && all) return 'TRUE';
  if (p.love >= R.normalEnd) return 'NORMAL';
  return 'BAD';
}

// ------------------------------------------------------------------ 장면 처리
const charName = p => byId[p.character].name;
const hasFlag = (p, f) => (p.flags || []).includes(f);
function setFlag(p, f) { p.flags = p.flags || []; if (f && !p.flags.includes(f)) p.flags.push(f); }

// 장면 목록을 차례로 실행. "-> 장면이름"을 만나면 {goto} 를 돌려준다
async function runNodes(p, ep, nodes) {
  for (const n of nodes || []) { const r = await runNode(p, ep, n); if (r) return r; }
}
async function runNode(p, ep, n) {
  switch (n.t) {
    case 'img': case 'bg': baseImage = n.path; showImage(n.path); break;
    case 'cg': showImage(n.path || baseImage); break;
    case 'char': break;                       // 스탠딩 그림 층은 다음 단계에서
    case 'flag': setFlag(p, n.name); break;
    case 'if': if (hasFlag(p, n.flag) !== n.not) return runNode(p, ep, n.node); break;
    case 'say': await say(fill(n.who), n.text); break;
    case 'choice': return runChoice(p, ep, n);
    case 'question': return runQuestion(p, ep, n);
    case 'typing': return runTyping(p, ep, n);
    case 'ending': await runEnding(p); break;
    case 'goto': return { goto: n.label };
  }
}

async function runChoice(p, ep, n) {
  await say(fill(n.who), n.text, { whole: true });
  const k = await choose(n.options.map(o => o.text), { ask: n.who ? '어떻게 대답할까?' : '어떻게 할까?' });
  const o = n.options[k - 1];
  giveLove(p, 'choice:' + ep + '#' + n.key, o.love);
  setFlag(p, o.flag);
  const r = await runNodes(p, ep, o.body);
  if (r) return r;
  if (o.goto) return { goto: o.goto };
}

async function runQuestion(p, ep, n) {
  const qid = n.id, s = S.quiz[qid];
  if (!s) { toast(`문제 ${qid}를 찾지 못했어요`); return; }
  await say(fill(n.who), n.text, { whole: true });
  let k = await choose(s.options, { quiz: true, badge: '기전 문제', ask: '정답을 골라 보자' });
  let right = k === s.answer;
  const firstTry = right;
  if (!(qid in p.first_result)) { p.first_result[qid] = right; if (!right) p.wrong.push(qid); }
  if (!right && s.retry) {
    toast('틀렸어요. 한 번 더 생각해 보자');
    k = await choose(s.options, { quiz: true, badge: '다시 한 번', disabled: [k] });
    right = k === s.answer;
    if (right && !p.retry_right.includes(qid)) p.retry_right.push(qid);
  }
  if (right && !p.solved.includes(qid)) p.solved.push(qid);
  if (firstTry) giveLove(p, 'question:' + qid, s.reward || R.score.question_right);
  const react = right ? n.ok : n.ng;
  const r = react.length ? await runNodes(p, ep, react) : await say(charName(p), '...');
  await explain(s, right);
  return r;
}
function explain(s, right) {
  const ans = right ? '' : `<p class="answer-line">정답: ${s.answer}. ${esc(fill(s.options[s.answer - 1]))}</p>`;
  return card(`<div class="kicker">✦ 기전 기록 · ${esc(S.mechanisms[s.mechanism] ? S.mechanisms[s.mechanism].name : '')}</div>
    <h2>${right ? '정답!' : '아쉬워요'}</h2>${ans}<p>${esc(fill(s.explain || ''))}</p>
    ${s.source ? `<p class="src">[근거] ${esc(s.source)}</p>` : ''}`, ['계속'], 'explain');
}

async function runTyping(p, ep, n) {
  const m = n.mech, c = byId[p.character];
  if (!p.typing_unlocked.includes(m)) p.typing_unlocked.push(m);
  hideDialog();
  const join = await card(`<div class="sd">♥ SPECIAL DATE ♥</div><h2>${esc(fill(n.title || ''))}</h2>
    <p>${esc(fill(n.intro || c.name + '과의 특별 이벤트가 시작됩니다.'))}</p>
    <p class="src">기전 용어 타이핑 · 성공하면 추가 호감도</p>`, ['참여하기', '다음에 함께하기'], 'date-card');
  if (join === 1) return n.skip.length ? runNodes(p, ep, n.skip) : say(c.name, '...');
  const grade = await playTyping(m);
  if (grade !== 'incomplete' && !p.typing_done.includes(m)) p.typing_done.push(m);
  giveLove(p, 'typing:' + ep + ':' + m, R.score['typing_' + grade]);
  return runNodes(p, ep, n[grade === 'incomplete' ? 'fail' : grade]);
}

// 타이핑 미니게임 (파이썬 typing_game.play와 같은 채점)
const clean = t => t.replace(/ /g, '').trim().toLowerCase();
function playTyping(m) {
  const qs = S.typingSets[m];
  if (!qs) return Promise.resolve('incomplete');
  hideDialog(); stage.classList.add('dim');
  const box = el(`<div class="center"><div class="card typing date-card">
    <div class="sd">기전 타이핑</div><h2>${esc(S.mechanisms[m].name)}</h2>
    <div class="prog"></div><p class="q"></p>
    <input type="text" autocomplete="off" placeholder="답을 입력하고 Enter">
    <div class="fb"></div>
    <div class="row"><button class="btn ghost" data-k="stop">그만하기</button><button class="btn" data-k="ok">입력</button></div>
  </div></div>`);
  layer.appendChild(box);
  const prog = $('.prog', box), q = $('.q', box), input = $('input', box), fb = $('.fb', box);
  prog.innerHTML = qs.map((_, k) => (k ? '<b></b>' : '') + '<i></i>').join('');
  const dots = prog.querySelectorAll('i');
  let k = 0, right = 0, locked = false;
  const show = () => { q.textContent = `[${k + 1}/${qs.length}] ${qs[k][0]}`; input.value = ''; fb.textContent = ''; fb.className = 'fb'; input.focus(); };
  show();
  return wait(done => {
    const end = g => { box.remove(); stage.classList.remove('dim'); done(g); };
    const submit = () => {
      if (locked) return;
      const v = input.value;
      if (v.trim() === '그만') return end('incomplete');
      if (clean(v) === '') { fb.textContent = '답을 입력해 주세요'; return; }
      const ok = qs[k][1].some(a => clean(a) === clean(v));
      dots[k].classList.add(ok ? 'ok' : 'ng');
      if (ok) { right++; fb.textContent = '정답! ♥'; fb.className = 'fb ok'; }
      else { fb.textContent = `아쉬워요. 정답은 "${qs[k][1][0]}"`; fb.className = 'fb ng'; }
      locked = true;
      setTimeout(async () => {
        locked = false; k++;
        if (k < qs.length) return show();
        const g = right === qs.length ? 'perfect' : right * 2 >= qs.length ? 'normal' : 'incomplete';
        const label = { perfect: 'PERFECT ♥', normal: 'GOOD', incomplete: 'MISS' }[g];
        const src = S.mechanisms[m].source;
        box.querySelector('.card').innerHTML = `<div class="sd">결과</div><div class="grade">${label}</div>
          <p style="text-align:center">${right} / ${qs.length} 정답</p>${src ? `<p class="src" style="text-align:center">[근거] ${esc(src)}</p>` : ''}
          <div class="row" style="justify-content:center"><button class="btn">확인</button></div>`;
        box.querySelector('.btn').onclick = () => end(g);
        box.querySelector('.btn').focus();
      }, ok ? 650 : 1500);
    };
    input.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing) submit(); });
    $('[data-k=ok]', box).onclick = submit;
    $('[data-k=stop]', box).onclick = () => end('incomplete');
  });
}

async function runEnding(p) {
  if (p.replay) { await say('', '(지난 이야기 다시 보기에서는 엔딩을 정하지 않아요)'); return; }
  const id = p.character, c = byId[id];
  const ending = decideEnding(p);
  p.ending = ending;
  const d = S.endings[id][ending];
  const first = d.nodes.find(x => x.t === 'img' || x.t === 'bg');
  if (first) showImage(first.path);
  hideDialog(); hud(false); particles(ending === 'TRUE');
  const t = el(`<div class="center veil"><div class="ep-card ending-card ${ending}">
    <div class="route">${esc(c.eng)} ROUTE</div><h2>${ending} END</h2><div class="label">${esc(fill(d.title || ''))}</div></div></div>`);
  layer.appendChild(t);
  await sleep(2600); t.remove();
  await runNodes(p, 'ending', d.nodes);
  saveRecord(p);
  await card(`<div class="kicker">♥ ${esc(c.name)} · ${ending} END</div><h2>학습 결과</h2>
    <div class="stat"><div><b>${p.love}</b>호감도</div><div><b>${relation(p.love)}</b>관계</div>
    <div><b>${doneMechs(p).length} / ${mechIds(id).length}</b>기전 학습</div><div><b>${accuracy(p)}</b>최초 시도 정답률</div></div>`, ['확인']);
  particles(false);
}

// ------------------------------------------------------------------ 에피소드·루트
async function episodeTitle(p, number, ep) {
  const c = byId[p.character], e = S.episodes[ep];
  showImage(e.image); hideDialog(); hud(true, number);
  const t = el(`<div class="center veil"><div class="ep-card">
    <div class="route">${esc(c.eng)} ROUTE</div><div class="label">${esc(e.label || 'EPISODE ' + String(number).padStart(2, '0'))}</div>
    <h2>${esc(fill(e.title))}</h2><div class="day">DAY ${String(number).padStart(2, '0')}</div>
    <div class="lv">${esc(c.name)} · 호감도 ${p.love} (${relation(p.love)})</div></div></div>`);
  layer.appendChild(t);
  await wait(done => { const go = () => { t.remove(); done(); }; t.onclick = go; setTimeout(go, mode === 'skip' ? 300 : 2400); });
}
async function playEpisode(p, ep, start) {
  const nodes = S.episodes[ep].nodes;
  const labels = {};
  nodes.forEach((n, i) => { if (n.t === 'label') labels[n.name] = i; });
  const imgs = []; P.walk(nodes, n => { if (n.path) imgs.push(n.path); }); preload(imgs);
  baseImage = S.episodes[ep].image || '';
  if (start > 0) { baseImage = imageBefore(ep, start); showImage(baseImage); }
  for (let i = start; i < nodes.length; i++) {
    if (!p.replay) { p.scene = i; place = { ep, scene: i }; }
    const r = await runNode(p, ep, nodes[i]);
    if (r && r.goto) {
      if (r.goto in labels) i = labels[r.goto];
      else console.warn(`${ep}: 없는 장면 이름 "${r.goto}"`);
    }
    if (nodes[i].t === 'typing' && !p.replay) { p.scene = i + 1; autoSave(); }
  }
  hideDialog();
}
async function playRoute(id) {
  G.cur = id; const p = G.prog[id]; cur = p; inGame = true;
  const eps = byId[id].episodes;
  while (p.episode < eps.length) {
    const ep = eps[p.episode];
    await episodeTitle(p, p.episode + 1, ep);
    await playEpisode(p, ep, p.scene);
    if (!p.episodes_done.includes(ep)) p.episodes_done.push(ep);
    p.episode++; p.scene = 0; place = null; autoSave();
    if (p.ending) break;
    if (p.episode < eps.length) {
      const k = await card(`<div class="kicker">♥ ${esc(byId[id].name)}</div><h2>이야기 한 편이 끝났어요</h2>
        <p>자동 저장했어요. 다음 이야기로 갈까요?</p>`, ['다음 이야기로', '저장하고 타이틀로']);
      if (k === 1) return;
    }
  }
  await card(`<h2>${esc(byId[id].name)}과의 이야기가 끝났어요</h2><p>추억 앨범에서 다시 볼 수 있어요.\n다른 인연도 만나 볼까요?</p>`, ['타이틀로']);
}

// ------------------------------------------------------------------ 이름·프롤로그·캐릭터 선택
function askName() {
  const box = el(`<div class="center veil"><div class="card" style="width:min(460px,100%);text-align:center">
    <div class="kicker">전학 첫날</div><h2>당신의 이름은?</h2>
    <input type="text" maxlength="10" style="width:100%;font-size:20px;padding:12px;border-radius:14px;border:2px solid var(--pink-b);text-align:center;font-family:var(--body);margin-top:10px">
    <div class="row" style="justify-content:center"><button class="btn ghost">돌아가기</button><button class="btn">시작하기</button></div></div></div>`);
  layer.appendChild(box);
  const input = $('input', box); input.value = G.name || ''; setTimeout(() => input.focus(), 50);
  return wait(done => {
    const ok = () => {
      const n = input.value.replace(/[=;\[\]]/g, '').trim().slice(0, 10);
      if (!n) { toast('이름을 한 글자 이상 입력해 주세요'); return; }
      box.remove(); done(n);
    };
    box.querySelectorAll('.btn')[1].onclick = ok;
    box.querySelectorAll('.btn')[0].onclick = () => { box.remove(); done(''); };
    input.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing) ok(); });
  });
}
async function playPrologue() {
  const pr = S.prologue;
  showImage(pr.image); hideDialog();
  const t = el(`<div class="center veil"><div class="ep-card"><div class="route">PROLOGUE</div>
    <h2>${esc(fill(pr.title))}</h2><div class="label">${esc(fill(pr.subtitle || ''))}</div></div></div>`);
  layer.appendChild(t);
  await wait(done => { const go = () => { t.remove(); done(); }; t.onclick = go; setTimeout(go, 2400); });
  await runNodes({ flags: [], replay: true }, 'prologue', pr.nodes);
  hideDialog();
}
function chooseCharacter(start = 0) {
  hideDialog(); hud(false);
  let idx = start;
  const box = el(`<div class="center veil"><div style="width:min(900px,100%)">
    <div class="select"><button class="arrow" data-k="-1">◀</button><div class="slot-card"></div><button class="arrow" data-k="1">▶</button></div>
    <div class="dots"></div></div></div>`);
  layer.appendChild(box);
  const slot = $('.slot-card', box), dots = $('.dots', box);
  dots.innerHTML = S.characters.map(() => '<span></span>').join('');
  return wait(done => {
    const draw = () => {
      const c = S.characters[idx], col = CHAR_COLOR[c.id] || OTHER_COLOR;
      const p = G.prog[c.id];
      const state = !c.playable ? '<div class="lock">※ 준비 중인 캐릭터예요</div>'
        : p && p.ending ? `<div class="lock">이미 ${p.ending} END로 끝난 이야기예요</div>` : '';
      slot.innerHTML = `<div class="char-card" style="--who:${col}">
        <div class="pic ${c.playable ? '' : 'locked'}" style="background-image:url('${c.image}')"></div>
        <div class="info"><div class="count">CHARACTER ${String(idx + 1).padStart(2, '0')} / ${S.characters.length}</div>
        <h2>${esc(c.name)}</h2><div class="eng">${esc(c.eng)}</div><p class="intro">${esc(c.intro)}</p>${state}
        <div class="row"><button class="btn ghost" data-k="back">돌아가기</button>
        <button class="btn" data-k="pick" style="background:${col}" ${c.playable && !(p && p.ending) ? '' : 'disabled'}>이 캐릭터와 시작</button></div></div></div>`;
      dots.querySelectorAll('span').forEach((d, i) => d.classList.toggle('on', i === idx));
      $('[data-k=back]', slot).onclick = () => { box.remove(); done(''); };
      $('[data-k=pick]', slot).onclick = () => { box.remove(); done(c.id); };
    };
    box.querySelectorAll('.arrow').forEach(a => a.onclick = () => {
      idx = (idx + Number(a.dataset.k) + S.characters.length) % S.characters.length; draw();
    });
    draw();
  });
}

// ------------------------------------------------------------------ 저장 (브라우저 localStorage)
const KEY = 'aol.save.';
function snapshot(label) {
  const p = G.prog[G.cur];
  return { v: 2, time: Date.now(), name: G.name, cur: G.cur, prog: JSON.parse(JSON.stringify(G.prog)),
    place: place ? { ...place } : null, label: label || '', image: shown,
    info: p ? `${byId[G.cur].name} · EP ${String(Math.min(p.episode + 1, byId[G.cur].episodes.length)).padStart(2, '0')} · 호감도 ${p.love}` : '' };
}
function autoSave() { if (!cur || cur.replay) return; localStorage.setItem(KEY + 'auto', JSON.stringify(snapshot('자동 저장'))); }
const readSlot = k => { try { return JSON.parse(localStorage.getItem(KEY + k)); } catch (e) { return null; } };
function latestSave() {
  return ['auto', 1, 2, 3].map(readSlot).filter(Boolean).sort((a, b) => b.time - a.time)[0] || null;
}
function saveRecord(p) {
  const recs = JSON.parse(localStorage.getItem('aol.records') || '[]');
  recs.push({ time: Date.now(), player: G.name, character: p.character, love: p.love, ending: p.ending,
    total: Object.keys(p.first_result).length, first_right: firstRight(p), mechanisms: doneMechs(p).length });
  localStorage.setItem('aol.records', JSON.stringify(recs.slice(-50)));
  autoSave();
}
function slotPanel(kind) {
  const slots = kind === 'save' ? [1, 2, 3] : ['auto', 1, 2, 3];
  const box = el(`<div class="center veil"><div class="card"><button class="close-x">✕</button>
    <div class="kicker">♥ ${kind === 'save' ? 'SAVE' : 'LOAD'}</div><h2>${kind === 'save' ? '저장하기' : '불러오기'}</h2><div class="slots"></div></div></div>`);
  modal.appendChild(box);
  const list = $('.slots', box);
  slots.forEach(k => {
    const d = readSlot(k);
    const b = el(`<button class="slot ${d ? '' : 'empty'}"><div class="th" style="${d && d.image ? `background-image:url('${d.image}')` : ''}"></div>
      <div><b>${k === 'auto' ? '자동 저장' : '슬롯 ' + k}</b><small>${d ? esc(d.info) + '<br>' + new Date(d.time).toLocaleString('ko-KR') : '비어 있음'}</small></div></button>`);
    b.onclick = () => {
      if (kind === 'save') {
        localStorage.setItem(KEY + k, JSON.stringify(snapshot())); toast('저장했어요'); box.remove();
      } else if (d) { box.remove(); loadAndPlay(d); }
    };
    list.appendChild(b);
  });
  $('.close-x', box).onclick = () => box.remove();
}

// ------------------------------------------------------------------ 메뉴·로그·설정
function logPanel() {
  const box = el(`<div class="center veil"><div class="card log"><button class="close-x">✕</button><div class="kicker">♥ LOG</div><h2>지난 대사</h2>
    ${backlog.slice(-80).map(l => `<p>${l.name ? `<b>${esc(l.name)}</b>` : ''}${esc(l.text)}</p>`).join('')}</div></div>`);
  modal.appendChild(box);
  const c = $('.card', box); c.scrollTop = c.scrollHeight;
  $('.close-x', box).onclick = () => box.remove();
}
function settingsPanel() {
  const box = el(`<div class="center veil"><div class="card settings" style="width:min(480px,100%)"><button class="close-x">✕</button>
    <div class="kicker">♥ SETTINGS</div><h2>설정</h2>
    <label>글자 속도 <input type="range" min="10" max="100" value="${opt.speed}" data-k="speed"></label>
    <label>자동 진행 대기 (${opt.auto}초) <input type="range" min="0.5" max="4" step="0.1" value="${opt.auto}" data-k="auto"></label>
    <p class="src">대화창을 누르거나 Enter·Space로 넘겨요. AUTO는 자동으로, SKIP은 빠르게 넘겨요.</p></div></div>`);
  modal.appendChild(box);
  box.querySelectorAll('input').forEach(i => i.oninput = () => {
    opt[i.dataset.k] = Number(i.value); localStorage.setItem('aol.opt', JSON.stringify(opt));
    if (i.dataset.k === 'auto') i.parentElement.firstChild.textContent = `자동 진행 대기 (${opt.auto}초) `;
  });
  $('.close-x', box).onclick = () => box.remove();
}
function menuPanel() {
  const box = el(`<div class="center veil"><div class="card" style="width:min(380px,100%)"><button class="close-x">✕</button>
    <div class="kicker">♥ MENU</div><h2>메뉴</h2><div class="menu" style="width:100%"></div></div></div>`);
  modal.appendChild(box);
  const m = $('.menu', box);
  [['설정', settingsPanel], ['타이틀로 (자동 저장)', () => { autoSave(); goTitle(); }]].forEach(([t, f]) => {
    const b = el(`<button>${t}</button>`); b.onclick = () => { box.remove(); f(); }; m.appendChild(b);
  });
  $('.close-x', box).onclick = () => box.remove();
}
$('#toolbar').addEventListener('click', e => {
  const a = e.target.closest('button'); if (!a) return;
  e.stopPropagation();
  const act = a.dataset.act;
  if (act === 'auto' || act === 'skip') setMode(act);
  else { if (mode) setMode(mode); ({ log: logPanel, save: () => slotPanel('save'), load: () => slotPanel('load'), menu: menuPanel })[act](); }
});
// 배경을 눌러도 대사 넘기기
stage.addEventListener('click', e => {
  if (e.target === stage || e.target.closest('#bg,#vignette,#particles')) {
    if (!dialog.hidden && keyHandler && !layer.querySelector('.choice,.btn,input') && !modal.children.length) keyHandler();
  }
});

// ------------------------------------------------------------------ 큰 흐름
async function run(flow) {
  try { await flow(); } catch (e) { if (e !== ABORT) console.error(e); else return; }
  goTitle();
}
function goTitle() {
  abortAll(); modal.innerHTML = ''; inGame = false; cur = null; place = null;
  if (mode) setMode(mode);
  hud(false); titleScreen();
}
async function newStory() {
  if (latestSave()) {
    const k = await card('<h2>새로 시작할까요?</h2><p>저장된 이야기가 있어요. 새로 시작해도 저장 슬롯은 그대로 남아요.</p>', ['새로 시작', '돌아가기']);
    if (k === 1) return;
  }
  const name = await askName();
  if (!name) return;
  G = { name, cur: '', prog: {} }; backlog = [];
  await playPrologue();
  const id = await chooseCharacter();
  if (!id) return;
  G.prog[id] = newProgress(id);
  await playRoute(id);
}
async function continueFrom(save) {
  G = { name: save.name, cur: save.cur, prog: save.prog };
  backlog = [];
  // v1 저장(글 대본 이전)은 장면 번호가 달라서, 이번 편 처음부터 이어 간다
  for (const p of Object.values(G.prog)) {
    p.flags = p.flags || [];
    if (!save.v && p.scene) { p.scene = 0; toast('예전 저장이라 이번 편 처음부터 이어 가요'); }
  }
  let id = G.cur;
  if (!id || !G.prog[id]) return;
  if (G.prog[id].ending) {
    await card(`<h2>${esc(byId[id].name)}과의 이야기는 ${G.prog[id].ending} END로 끝났어요</h2><p>다음 인연을 만나 볼까요?</p>`, ['캐릭터 고르기']);
    id = await chooseCharacter();
    if (!id) return;
    if (!G.prog[id]) G.prog[id] = newProgress(id);
  }
  await playRoute(id);
}
function loadAndPlay(save) { abortAll(); particles(false); modal.innerHTML = ''; run(() => continueFrom(save)); }

// ------------------------------------------------------------------ 추억 앨범
async function album() {
  const save = inGame ? null : latestSave();
  const prog = inGame ? G.prog : save ? save.prog : null;
  if (save) G.name = save.name;
  if (!prog || !Object.keys(prog).length) { await card('<h2>추억 앨범</h2><p>아직 함께한 이야기가 없어요.\n[새로운 이야기]로 시작해 주세요.</p>', ['확인']); return; }
  showImage(S.albumImage);
  let tab = 'bond';
  while (true) {
    const res = await albumPanel(prog, tab);
    if (!res) return;
    tab = res.tab;
    if (res.replay) {
      const [id, ep] = res.replay;
      const temp = newProgress(id, true); cur = temp;
      await episodeTitle(temp, byId[id].episodes.indexOf(ep) + 1, ep);
      await playEpisode(temp, ep, 0);
      hud(false); cur = null; showImage(S.albumImage);
    } else if (res.typing) {
      await playTyping(res.typing);
    } else if (res.review) {
      await reviewWrong(prog, save);
    }
  }
}
function albumPanel(prog, tab) {
  const ids = Object.keys(prog);
  const tabs = [['bond', '함께한 인연'], ['story', '지난 이야기'], ['date', '특별 데이트'], ['mech', '기전 기록'], ['wrong', '오답 복습'], ['result', '학습 결과']];
  const box = el(`<div class="center veil"><div class="card" style="width:min(820px,100%)"><button class="close-x">✕</button>
    <div class="kicker">♥ MEMORY ALBUM</div><h2>추억 앨범</h2><div class="tabs"></div><div class="body"></div></div></div>`);
  layer.appendChild(box);
  const body = $('.body', box);
  return wait(done => {
    const draw = t => {
      tab = t;
      $('.tabs', box).innerHTML = tabs.map(([k, n]) => `<button data-t="${k}" class="${k === t ? 'on' : ''}">${n}</button>`).join('');
      $('.tabs', box).querySelectorAll('button').forEach(b => b.onclick = () => draw(b.dataset.t));
      let h = '';
      if (t === 'bond') h = ids.map(id => {
        const p = prog[id], c = byId[id];
        return `<div class="bond"><div class="face" style="background-image:url('${p.ending ? S.endings[id][p.ending].image : c.image}')"></div>
          <div><b>${esc(c.name)}</b>${p.ending ? `<span class="end-badge ${p.ending}">${p.ending} END</span>` : ''}
          <div>관계 ${relation(p.love)} · 호감도 ${p.love} / ${R.maxLove}</div>
          <div class="src">지난 에피소드 ${p.episodes_done.length} / ${c.episodes.length}${p.ending ? ' · “' + esc(fill(S.endings[id][p.ending].title)) + '”' : ''}</div></div></div>`;
      }).join('');
      if (t === 'story') {
        const list = ids.flatMap(id => prog[id].episodes_done.map(ep => [id, ep]));
        h = list.length ? list.map(([id, ep], i) => `<button class="list-btn" data-r="${i}">${esc(byId[id].name)} · ${esc(S.episodes[ep].label || '')} ${esc(fill(S.episodes[ep].title))}</button>`).join('')
          + '<p class="src">다시 보기는 호감도·학습 기록을 바꾸지 않아요.</p>' : '<p>아직 끝낸 에피소드가 없어요.</p>';
        body.innerHTML = h;
        body.querySelectorAll('[data-r]').forEach(b => b.onclick = () => { box.remove(); done({ tab, replay: list[b.dataset.r] }); });
        return;
      }
      if (t === 'date') {
        const list = ids.flatMap(id => prog[id].typing_unlocked);
        h = list.length ? list.map(m => `<button class="list-btn" data-m="${m}">♥ ${esc(S.mechanisms[m].name)}</button>`).join('') + '<p class="src">다시 하기는 호감도를 바꾸지 않아요.</p>'
          : '<p>아직 만난 특별 데이트가 없어요.</p>';
        body.innerHTML = h;
        body.querySelectorAll('[data-m]').forEach(b => b.onclick = () => { box.remove(); done({ tab, typing: b.dataset.m }); });
        return;
      }
      if (t === 'mech') h = ids.map(id => {
        const p = prog[id];
        return `<h3>${esc(byId[id].name)}에게 배운 기전 (${doneMechs(p).length} / ${mechIds(id).length})</h3>` + mechIds(id).map(m => {
          const done = mechDone(p, m), mm = S.mechanisms[m];
          const ex = done ? questions(id).filter(([, s]) => s.mechanism === m).map(([, s]) => `<p class="src">· ${esc(fill(s.explain || ''))}</p>`).join('') : '';
          return `<div class="mech ${done ? 'done' : ''}"><b>${done ? '✓' : '○'} ${esc(mm.name)}</b>${ex}${done && mm.source ? `<p class="src">[근거] ${esc(mm.source)}</p>` : ''}</div>`;
        }).join('');
      }).join('');
      if (t === 'wrong') {
        const n = ids.reduce((a, id) => a + prog[id].wrong.filter(q => !prog[id].reviewed.includes(q)).length, 0);
        h = n ? `<p>처음에 틀렸던 문제 ${n}개를 다시 풀어 봐요. 맞히면 기전 학습에 반영돼요 (최초 정답률은 그대로).</p><button class="btn teal" data-w>오답 복습 시작</button>`
          : '<p>복습할 오답이 없어요. ♥</p>';
        body.innerHTML = h;
        const w = body.querySelector('[data-w]'); if (w) w.onclick = () => { box.remove(); done({ tab, review: true }); };
        return;
      }
      if (t === 'result') h = ids.map(id => {
        const p = prog[id], c = byId[id], t2 = Object.keys(p.first_result).length, fr = firstRight(p);
        return `<h3>${esc(c.name)}</h3><div class="stat"><div><b>${accuracy(p)}</b>최초 시도 정답률</div><div><b>${fr} / ${t2}</b>처음에 맞힌 문제</div>
          <div><b>${p.retry_right.length}</b>재도전 정답</div><div><b>${p.reviewed.length} / ${p.wrong.length}</b>오답 복습</div>
          <div><b>${p.typing_done.length} / ${p.typing_unlocked.length}</b>특별 데이트</div><div><b>${p.episodes_done.length} / ${c.episodes.length}</b>에피소드</div></div>`;
      }).join('') + '<p class="src">※ 정답률은 문제 풀이 기록이며, 기전 이해도를 모두 재는 값은 아니에요.</p>';
      body.innerHTML = h;
    };
    draw(tab);
    $('.close-x', box).onclick = () => { box.remove(); done(null); };
  });
}
async function reviewWrong(prog, save) {
  for (const id of Object.keys(prog)) {
    const p = prog[id];
    for (const qid of p.wrong.slice()) {
      if (p.reviewed.includes(qid)) continue;
      const pair = questions(id).find(([q]) => q === qid); if (!pair) continue;
      const [, s, node] = pair;
      await say('복습', node.text, { whole: true });
      const n = await choose(s.options, { quiz: true, badge: '오답 복습' });
      const right = n === s.answer;
      await explain(s, right);
      if (right) { p.reviewed.push(qid); if (!p.solved.includes(qid)) p.solved.push(qid); }
    }
  }
  hideDialog();
  // 저장 파일에도 반영
  if (save) { const k = ['auto', 1, 2, 3].find(x => { const d = readSlot(x); return d && d.time === save.time; }); if (k) { save.prog = prog; localStorage.setItem(KEY + k, JSON.stringify(save)); } }
  else autoSave();
  toast('복습 결과를 저장했어요');
}

// ------------------------------------------------------------------ 타이틀
function titleScreen() {
  clearLayer(); hideDialog(); showImage(S.titleImage); particles(true);
  const has = !!latestSave();
  const box = el(`<div class="title-screen"><div class="title-box">
    <div class="sub">학습용 연애 시뮬레이션</div>
    <h1>장기연애<small>臟器戀愛 : Anatomy of Love</small></h1>
    <p class="tag">전학생인 내가 심장군·폐군·신장군과 가까워지는 동안,<br>대화 속 문제를 풀며 생리학 기전을 익히는 이야기.</p>
    <div class="menu">
      <button data-k="new">새로운 이야기</button>
      <button data-k="cont" ${has ? '' : 'disabled'}>이어하기</button>
      <button data-k="load" ${has ? '' : 'disabled'}>불러오기</button>
      <button data-k="album">추억 앨범</button>
      <button data-k="opt">설정</button>
    </div></div>
    <div class="title-foot">원작: 데이터프로그래밍 8조 파이썬 게임 · 기전 근거 OpenStax A&amp;P 2e · 콘텐츠 상태 ${esc(S.contentStatus)}</div></div>`);
  layer.appendChild(box);
  box.querySelectorAll('[data-k]').forEach(b => b.onclick = () => {
    const k = b.dataset.k;
    if (k === 'opt') return settingsPanel();
    if (k === 'load') return slotPanel('load');
    box.remove(); particles(false);
    if (k === 'new') run(newStory);
    if (k === 'cont') run(() => continueFrom(latestSave()));
    if (k === 'album') run(album);
  });
}

preload([S.titleImage, S.prologue.image, ...S.characters.map(c => c.image)]);
titleScreen();
})();
