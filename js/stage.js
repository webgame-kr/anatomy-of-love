/* 장기연애 2.0 — 그림 층 (배경 → 스탠딩 3자리 → CG/옛 그림)  규격: docs/EVENT_SCHEMA.md 8장
 * 그림이 있는지는 data/assets.json(node tools/build_assets.js)으로 확인하고, 없으면 다음 후보로 넘어간다.
 *   배경: (행사 날) img/bg/<이름>_<행사배경>_<시간> → <이름>_<행사배경> →
 *         img/bg/<이름>_<시간>_<날씨> → <이름>_<시간> → <이름>_day → <이름> → 장소의 옛그림(v1 4:3) → 어두운 화면
 *   @그림 a/b: img/cg/a/b(새 16:9) → img/a/b(옛 4:3)
 *   스탠딩: img/char/<캐릭터>/<옷>_<표정> → <옷>_normal → uniform_normal → 안 보임 (TEST 모드면 이름 상자)
 */
(function (root) {
'use strict';
const $ = q => document.querySelector(q);
const FACE = { 기본: 'normal', 웃음: 'smile', 부끄러움: 'shy', 놀람: 'surprised', 진지: 'serious', 슬픔: 'sad', 삐짐: 'pout' };
const OUTFIT = { 교복: 'uniform', 체육복: 'gym', 사복: 'casual' };
const POS = { 왼쪽: 'left', 가운데: 'center', 오른쪽: 'right' };

let have = new Map();   // "img/bg/rooftop" → "img/bg/rooftop.webp"
let W = null, test = false;
let front, back, shown = '';

function init(assets, world, opts = {}) {
  have = new Map((assets.files || []).map(f => [f.replace(/\.[a-z0-9]+$/i, ''), f]));
  W = world; test = !!opts.test;
  front = $('#bgA'); back = $('#bgB');
}
const find = base => have.get(base) || '';
// "common/classroom" 같은 경로도 받음
function pathOf(p) { if (!p) return ''; p = p.replace(/^img\//, '').replace(/\.[a-z0-9]+$/i, ''); return find('img/' + p); }

// 실제로 보일 그림: 새 img/cg/<p> → 옛 img/<p>
const shownOf = p => p ? (pathOf('cg/' + p.replace(/^(img\/)?(cg\/)?/, '')) || pathOf(p)) : '';

function bgFor(name, tag, weather, variant) {
  if (!name) return { path: '', legacy: false };
  if (name.includes('/')) return { path: pathOf(name), legacy: !name.startsWith('bg/') };
  const loc = W && (W.locs[name] || Object.values(W.locs).find(l => l.bg === name));
  const n = loc ? loc.bg : name;
  const order = [`${n}_${tag}_${weather}`, `${n}_${tag}`, `${n}_day`, n];
  if (variant) order.unshift(`${n}_${variant}_${tag}`, `${n}_${variant}`);   // 행사 날 (예: sports_field_sports_day)
  for (const b of order) {
    const p = find('img/bg/' + b);
    if (p) return { path: p, legacy: false };
  }
  if (loc && loc.legacy) return { path: pathOf(loc.legacy), legacy: true };
  return { path: '', legacy: false };
}
function standFor(c, outfit, face) {
  const ch = W.chars[c] || {};
  const o = (ch.outfits || {})[outfit] || OUTFIT[outfit] || outfit || ch.outfit || 'uniform';
  const f = (ch.faces || {})[face] || FACE[face] || face || 'normal';
  const base = 'img/' + (ch.standing || 'char/' + c) + '/';
  return find(base + `${o}_${f}`) || find(base + `${o}_normal`) || find(base + 'uniform_normal');
}

function setBg(path, legacy) {
  $('#stage').classList.toggle('legacy', !!legacy);
  if (path === shown) return;
  shown = path;
  if (!path) { front.classList.remove('on'); back.classList.remove('on'); $('#bgBlur').style.backgroundImage = ''; return; }
  back.onload = () => {
    back.classList.add('on'); front.classList.remove('on');
    [front, back] = [back, front];
    $('#bgBlur').style.backgroundImage = `url("${path}")`;
  };
  back.src = path;
}

/* scene = { bg, chars:[{id, face, pos, outfit}], cg, img }, ctx = { tag, weather, speaker } */
function render(scene, ctx = {}) {
  if (scene.bg !== null && scene.bg !== undefined) {   // null = 지금 배경 그대로
    const b = bgFor(scene.bg, ctx.tag || 'day', ctx.weather || 'sunny', ctx.variant);
    setBg(b.path, b.legacy);
  }
  // 스탠딩
  const box = $('#chars');
  const want = scene.img ? [] : (scene.chars || []);   // 옛 통짜 그림일 때는 스탠딩 숨김
  [...box.children].forEach(n => { if (!want.some(c => c.id === n.dataset.id)) n.remove(); });
  for (const c of want) {
    let n = box.querySelector(`[data-id="${c.id}"]`);
    const src = standFor(c.id, c.outfit, c.face);
    if (!src && !test) { if (n) n.remove(); continue; }
    if (!n) { n = document.createElement('div'); n.className = 'stand'; n.dataset.id = c.id; box.appendChild(n); }
    n.dataset.pos = POS[c.pos] || 'center';
    n.classList.toggle('talking', !ctx.speaker || ctx.speaker === c.id);
    if (src) {
      if (n.dataset.src !== src) { n.dataset.src = src; n.innerHTML = `<img src="${src}" alt="">`; }
    } else {
      const ch = W.chars[c.id] || {};
      n.dataset.src = '';
      n.innerHTML = `<div class="ph" style="--c:${ch.color || '#64748B'}"><b>${ch.name || c.id}</b><small>[PLACEHOLDER]<br>${c.outfit || ch.outfit || 'uniform'}_${(ch.faces || {})[c.face] || FACE[c.face] || c.face || 'normal'}</small></div>`;
    }
  }
  // CG / 옛 그림
  // @그림 heart/x 는 새로 그린 img/cg/heart/x(16:9)가 있으면 그걸, 없으면 옛 4:3 그림을 쓴다
  // @CG 그림이 아직 없으면 같은 자리의 @그림을 대신 보여 준다
  const cgP = scene.cg ? pathOf(scene.cg) : '';
  const imgP = !cgP && scene.img ? shownOf(scene.img) : '';
  const cg = $('#cg');
  const p = cgP || imgP;
  cg.hidden = !p;
  cg.classList.toggle('legacy', !cgP && !!imgP && !imgP.startsWith('img/cg/'));
  if (p && cg.dataset.src !== p) { cg.dataset.src = p; cg.innerHTML = `<div class="blur" style="background-image:url('${p}')"></div><img src="${p}" alt="">`; }
  if (!p) cg.dataset.src = '';
}

const api = { init, render, bgFor, standFor, pathOf, shownOf, FACE };
root.AOLStage = api;
})(window);
