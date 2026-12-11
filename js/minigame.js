/* 장기연애 2.0 — 미니게임 (퀴즈 · 타이핑 · 순서 · 타이밍)  규격: docs/EVENT_SCHEMA.md 5-7·6-9
 * 채점 함수는 화면 없이 node로 시험할 수 있고(grade*), play()는 브라우저 화면을 띄운다.
 * 결과는 언제나 'success' | 'partial' | 'fail' | 'skip' 네 가지 중 하나. 시작 화면에 늘 "건너뛰기"가 있다.
 */
(function (root) {
'use strict';

// ------------------------------------------------------------------ 채점 (초기값 — 규격 5-7)
const clean = t => String(t || '').replace(/\s+/g, '').trim().toLowerCase();
// 순서: 제자리에 놓인 항목 수. 전부 = 성공, 절반 이상 = 부분
function gradeOrder(answer, items) {
  const right = items.filter((x, i) => answer[i] === x).length;
  return { right, total: items.length, result: right === items.length ? 'success' : right * 2 >= items.length ? 'partial' : 'fail' };
}
// 타이밍: count번 중 맞힌 수. 5번 기준 4+ 성공, 2~3 부분 (= 80% / 40%)
function gradeTiming(hits, count) {
  return hits >= Math.ceil(count * 0.8) ? 'success' : hits >= Math.ceil(count * 0.4) ? 'partial' : 'fail';
}
const timingHit = (pos, center, range) => Math.abs(pos - center) <= range / 2;
// 퀴즈: 한 번에 맞힘 = 성공, 다시 풀어 맞힘 = 부분, 틀림 = 실패
const gradeQuiz = (firstRight, retryRight) => firstRight ? 'success' : retryRight ? 'partial' : 'fail';
// 타이핑: v1 채점 — 전부 = 성공, 절반 이상 = 부분
const typingMatch = (input, answers) => answers.some(a => clean(a) === clean(input));
const gradeTyping = (right, total) => right === total ? 'success' : right * 2 >= total ? 'partial' : 'fail';
// 타이밍 막대 위치 (0~1 왕복). speed 1 = 한쪽 끝에서 끝까지 1.4초
function sweep(t, speed) { const x = (t * speed / 1.4) % 2; return x <= 1 ? x : 2 - x; }

const KIND_NAME = { quiz: '퀴즈', typing: '타이핑', order: '순서 맞추기', timing: '타이밍' };
const LABEL = { success: 'SUCCESS ♥', partial: 'GOOD', fail: 'MISS', skip: 'SKIP' };

// ------------------------------------------------------------------ 화면 (브라우저)
/* ui: { el, wait, layer, stage, esc, fill } — game.js 가 넘겨 줌 */
async function play(def, step, ui) {
  const { esc, fill } = ui;
  const kindName = def ? KIND_NAME[def.kind] : step.kind;
  const desc = def ? (def.desc || (def.kind === 'typing' ? `${def.name} — 용어를 입력해요` : def.kind === 'quiz' && def.mech ? def.mech.name : '')) : '';
  const go = await box(ui, `<div class="sd">${def && def.learn ? '학습 ' : ''}미니게임 · ${esc(kindName)}</div>
    <h2>${esc(fill(step.title || (def && def.name) || step.id))}</h2>
    ${introHtml(step.intro, ui)}${desc ? `<p class="src">${esc(fill(desc))}</p>` : ''}
    ${def && def.learn ? `<p class="src">건너뛰어도 이야기는 이어져요.</p>` : ''}
    ${def ? '' : '<p class="src">미니게임 내용을 찾지 못했어요.</p>'}`, def ? ['시작', '건너뛰기'] : ['건너뛰기']);
  if (!def || go === 1) return 'skip';
  if (def.kind === 'quiz') return playQuiz(def, ui);
  if (def.kind === 'typing') return playTyping(def, ui);
  if (def.kind === 'order') return playOrder(def, ui);
  if (def.kind === 'timing') return playTiming(def, ui);
  return 'skip';
}
// 소개> 줄: "이름: 대사" / ": 내레이션" / 그냥 글
function introHtml(t, ui) {
  if (!t) return '';
  const m = String(t).match(/^([^:()]{0,16}?)(?:\(([^)]*)\))?\s*:\s?([\s\S]*)$/);
  if (!m) return `<p>${ui.esc(t)}</p>`;
  const who = m[1].trim();
  return `<p class="intro">${who ? `<b>${ui.esc(ui.name ? ui.name(who) : who)}</b> ` : ''}${ui.esc(m[3])}</p>`;
}
// 카드 하나 + 버튼 → 누른 번호. setup(카드)로 안을 꾸밀 수 있음
function box(ui, html, buttons, setup) {
  ui.stage.classList.add('dim');
  const b = ui.el(`<div class="center"><div class="card mg date-card">${html}<div class="row" style="justify-content:center"></div></div></div>`);
  ui.layer.appendChild(b);
  const row = b.querySelector('.row');
  return ui.wait(done => {
    const end = v => { cleanup(); b.remove(); ui.stage.classList.remove('dim'); done(v); };
    let cleanup = () => {};
    buttons.forEach((t, i) => {
      const x = ui.el(`<button class="btn ${i > 0 ? 'ghost' : ''}">${ui.esc(t)}</button>`);
      x.onclick = () => end(i); row.appendChild(x);
    });
    if (buttons.length) row.firstElementChild.focus();
    if (setup) cleanup = setup(b.querySelector('.card'), end) || cleanup;
  });
}
function resultCard(ui, result, lines, source) {
  return box(ui, `<div class="sd">결과</div><div class="grade ${result}">${LABEL[result]}</div>${lines}
    ${source ? `<p class="src" style="text-align:center">[근거] ${ui.esc(source)}</p>` : ''}`, ['확인']);
}

// 퀴즈 — 문제은행 문제. 재도전 가능 문제는 한 번 더
async function playQuiz(def, ui) {
  const { esc, fill } = ui, q = def.q;
  const ask = (disabled) => box(ui, `<div class="sd">${def.mech ? esc(def.mech.name) : '퀴즈'}</div>
    <p class="q">${q.asker ? `<b>${esc(fill(q.asker))}</b> ` : ''}${esc(fill(q.ask || '정답을 골라 보자'))}</p>
    <div class="choices quiz mg-opts">${q.options.map((o, i) => `<button class="choice" data-i="${i}" ${disabled.includes(i) ? 'disabled' : ''}><span class="no">${i + 1}</span><span>${esc(fill(o))}</span></button>`).join('')}</div>
    ${disabled.length ? '<p class="fb ng" style="text-align:center">아쉬워요. 한 번 더 생각해 보자</p>' : ''}`, [], (card, end) => {
    card.querySelectorAll('.choice').forEach(b => b.onclick = () => end(Number(b.dataset.i)));
  });
  let k = await ask([]);
  const first = k === q.answer - 1;
  let retry = false;
  if (!first && q.retry) retry = (await ask([k])) === q.answer - 1;
  const result = gradeQuiz(first, retry);
  const ans = result === 'fail' ? `<p class="answer-line">정답: ${q.answer}. ${esc(fill(q.options[q.answer - 1]))}</p>` : '';
  await resultCard(ui, result, `${ans}<p>${esc(fill(q.explain || ''))}</p>`, q.source);
  return result;
}

// 타이핑 — 문제은행 타이핑 세트 (v1 화면·채점 그대로)
async function playTyping(def, ui) {
  const qs = def.items;
  let right = 0;
  const r = await box(ui, `<div class="sd">용어 타이핑</div><h2>${ui.esc(def.name)}</h2><div class="prog"></div><p class="q"></p>
    <input type="text" autocomplete="off" placeholder="답을 입력하고 Enter"><div class="fb"></div>`, ['입력', '그만하기'], (card, end) => {
    card.classList.add('typing');
    const prog = card.querySelector('.prog'), q = card.querySelector('.q'), input = card.querySelector('input'), fb = card.querySelector('.fb');
    const [okBtn, stopBtn] = card.querySelectorAll('.row .btn');
    prog.innerHTML = qs.map((_, i) => (i ? '<b></b>' : '') + '<i></i>').join('');
    const dots = prog.querySelectorAll('i');
    let k = 0, locked = false;
    const show = () => { q.textContent = `[${k + 1}/${qs.length}] ${qs[k][0]}`; input.value = ''; fb.textContent = ''; fb.className = 'fb'; input.focus({ preventScroll: true }); };
    show();
    const submit = () => {
      if (locked) return;
      if (clean(input.value) === '') { fb.textContent = '답을 입력해 주세요'; return; }
      const ok = typingMatch(input.value, qs[k][1]);
      dots[k].classList.add(ok ? 'ok' : 'ng');
      if (ok) { right++; fb.textContent = '정답! ♥'; fb.className = 'fb ok'; }
      else { fb.textContent = `아쉬워요. 정답은 "${qs[k][1][0]}"`; fb.className = 'fb ng'; }
      locked = true;
      setTimeout(() => { locked = false; k++; if (k < qs.length) show(); else end('done'); }, ok ? 650 : 1500);
    };
    input.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing) submit(); });
    okBtn.onclick = submit;
    stopBtn.onclick = () => end('stop');
  });
  const result = r === 'stop' && right * 2 < qs.length ? 'fail' : gradeTyping(right, qs.length);
  await resultCard(ui, result, `<p style="text-align:center">${right} / ${qs.length} 정답</p>`, def.source);
  return result;
}

// 순서 맞추기 — 섞인 항목을 순서대로 누름. 시간 제한이 있으면 끝날 때 놓인 것까지만 채점
async function playOrder(def, ui) {
  const { esc } = ui, items = def.items;
  let pool = items.slice();
  for (let n = 0; n < 20 && pool.every((x, i) => x === items[i]); n++) pool.sort(() => Math.random() - .5);
  let answer = [];
  await box(ui, `<div class="sd">순서 맞추기 ${def.time ? `<span class="timer"></span>` : ''}</div>
    <p class="q">${esc(def.desc || '순서대로 눌러 보자')}</p><ol class="ord-ans"></ol><div class="ord-pool"></div>`, ['완성', '하나 지우기'], (card, end) => {
    const ans = card.querySelector('.ord-ans'), poolEl = card.querySelector('.ord-pool');
    const [doneBtn, undoBtn] = card.querySelectorAll('.row .btn');
    const draw = () => {
      ans.innerHTML = items.map((_, i) => `<li class="${answer[i] ? 'on' : ''}">${answer[i] ? esc(answer[i]) : '　'}</li>`).join('');
      poolEl.innerHTML = pool.map((x, i) => `<button class="pill" data-i="${i}" ${answer.includes(x) ? 'disabled' : ''}>${esc(x)}</button>`).join('');
      poolEl.querySelectorAll('.pill').forEach(b => b.onclick = () => { answer.push(pool[Number(b.dataset.i)]); draw(); if (answer.length === items.length) doneBtn.focus(); });
    };
    draw();
    doneBtn.onclick = () => end('done');
    undoBtn.onclick = () => { answer.pop(); draw(); };
    if (!def.time) return;
    const t0 = Date.now(), timer = card.querySelector('.timer');
    const iv = setInterval(() => {
      const left = Math.max(0, def.time - Math.floor((Date.now() - t0) / 1000));
      timer.textContent = `· ${left}초`;
      if (left <= 0) end('time');
    }, 250);
    return () => clearInterval(iv);
  });
  const g = gradeOrder(answer, items);
  await resultCard(ui, g.result, `<p style="text-align:center">${g.right} / ${g.total} 제자리</p>
    <ol class="ord-ans result">${items.map((x, i) => `<li class="${answer[i] === x ? 'ok' : 'ng'}">${esc(x)}</li>`).join('')}</ol>`, def.source);
  return g.result;
}

// 타이밍 — 움직이는 표시가 초록 칸에 있을 때 누르기 (버튼·Space·Enter)
async function playTiming(def, ui) {
  let hits = 0;
  await box(ui, `<div class="sd">타이밍</div><p class="q">${ui.esc(def.desc || '초록 칸에서 눌러!')}</p>
    <div class="prog"></div><div class="tbar"><div class="tzone"></div><div class="tmark"></div></div><div class="fb"></div>`, ['누르기!'], (card, end) => {
    card.classList.add('typing', 'timing');
    const prog = card.querySelector('.prog'), zone = card.querySelector('.tzone'), mark = card.querySelector('.tmark'), fb = card.querySelector('.fb');
    const btn = card.querySelector('.row .btn');
    prog.innerHTML = Array.from({ length: def.count }, (_, i) => (i ? '<b></b>' : '') + '<i></i>').join('');
    const dots = prog.querySelectorAll('i');
    let k = 0, center = 0.5, t0 = performance.now(), pos = 0, paused = false, raf = 0, alive = true;
    const place = () => {
      center = def.range / 2 + 0.08 + Math.random() * (1 - def.range - 0.16);
      zone.style.left = (center - def.range / 2) * 100 + '%'; zone.style.width = def.range * 100 + '%';
      t0 = performance.now() - Math.random() * 600;
    };
    const loop = now => {
      if (!alive) return;
      if (!paused) { pos = sweep((now - t0) / 1000, def.speed); mark.style.left = pos * 100 + '%'; }
      raf = requestAnimationFrame(loop);
    };
    const press = () => {
      if (paused || k >= def.count) return;
      paused = true;
      const ok = timingHit(pos, center, def.range);
      if (ok) hits++;
      dots[k].classList.add(ok ? 'ok' : 'ng');
      fb.textContent = ok ? '좋아! ♥' : '아깝다!'; fb.className = 'fb ' + (ok ? 'ok' : 'ng');
      k++;
      setTimeout(() => { if (k >= def.count) return end('done'); fb.textContent = ''; place(); paused = false; }, 700);
    };
    const key = e => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); e.stopImmediatePropagation(); press(); } };
    btn.onclick = press;
    document.addEventListener('keydown', key, true);
    place(); raf = requestAnimationFrame(loop);
    return () => { alive = false; cancelAnimationFrame(raf); document.removeEventListener('keydown', key, true); };
  });
  const result = gradeTiming(hits, def.count);
  await resultCard(ui, result, `<p style="text-align:center">${hits} / ${def.count} 성공</p>`, def.source);
  return result;
}

const api = { clean, gradeOrder, gradeTiming, timingHit, gradeQuiz, typingMatch, gradeTyping, sweep, play, KIND_NAME };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
else root.AOLMinigame = api;
})(typeof window !== 'undefined' ? window : globalThis);
