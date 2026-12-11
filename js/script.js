/* 장기연애 대본 읽기 도구 (브라우저와 node 둘 다에서 씀)
 * 글로 쓴 대본(.txt)을 게임이 읽는 데이터로 바꾼다. 문법은 docs/대본_쓰는_법.md 참고.
 *
 * 한 줄 요약
 *   : 내레이션            이름: 대사           이름(표정): 대사
 *   @그림 heart/x  @배경  @CG  @캐릭터  @기록 이름표   (그림 경로는 img/ 와 .webp 생략)
 *   ? 이름: 질문          - 선택지 [+3] [기록 x] -> 장면    (선택지 밑에 들여 쓴 줄 = 고른 뒤 장면)
 *   [문제 id] 이름: 질문   정답> 한 줄   오답> 한 줄
 *   [특별데이트 기전id] 제목   소개> 글  완벽> / 보통> / 실패> / 건너뜀> 한 줄
 *   [엔딩]   == 장면이름   -> 장면이름   [만약 기록] 한 줄   [만약 !기록] 한 줄   // 메모
 *   더 깊게 들여 쓴 줄 = 바로 위 글의 다음 줄
 */
(function (root) {
'use strict';

class ScriptError extends Error {
  constructor(file, line, msg) { super(`${file}:${line} ${msg}`); this.file = file; this.line = line; }
}

// 그림 경로: "heart/x" → "img/heart/x.webp"
function imgPath(p) {
  p = (p || '').trim();
  if (!p) return '';
  if (!/\.[a-z0-9]+$/i.test(p)) p += '.webp';
  if (!p.startsWith('img/')) p = 'img/' + p;
  return p;
}

// 파일을 {indent, text, no} 줄 목록으로
function toLines(src) {
  const out = [];
  src.replace(/\r/g, '').split('\n').forEach((raw, i) => {
    const line = raw.replace(/\t/g, '  ').replace(/\s+$/, '');
    if (!line.trim() || line.trim().startsWith('//')) return;
    out.push({ indent: line.length - line.trimStart().length, text: line.trim(), no: i + 1 });
  });
  return out;
}

function parseSay(t, file, no) {
  if (t.startsWith(':')) return { t: 'say', who: '', text: t.slice(1).trim() };
  const m = t.match(/^([^:()]{1,16}?)(?:\(([^)]*)\))?\s*:\s?(.*)$/);
  if (!m) throw new ScriptError(file, no, `읽을 수 없는 줄: "${t}" (대사는 "이름: 대사", 내레이션은 ": 글")`);
  const node = { t: 'say', who: m[1].trim(), text: m[3] };
  if (m[2]) node.face = m[2].trim();
  return node;
}

function parseCommand(t, file, no) {
  const m = t.match(/^@(\S+)\s*(.*)$/);
  const [cmd, arg] = [m[1], m[2].trim()];
  switch (cmd) {
    case '그림': return { t: 'img', path: imgPath(arg) };
    case '배경': return { t: 'bg', path: imgPath(arg) };
    case 'CG': return arg === '끄기' ? { t: 'cg', path: '' } : { t: 'cg', path: imgPath(arg) };
    case '캐릭터': {
      const [who, face, pos] = arg.split(/\s+/);
      return who === '끄기' ? { t: 'char', off: true, who: face || '' } : { t: 'char', who, face: face || '기본', pos: pos || '가운데' };
    }
    case '기록': return { t: 'flag', name: arg };
    default: throw new ScriptError(file, no, `모르는 명령 @${cmd}`);
  }
}

// 한 줄짜리 장면 (선택지 몸통·반응 줄에서도 씀)
function parseSimple(t, file, no) {
  if (t.startsWith('@')) return parseCommand(t, file, no);
  if (t.startsWith('->')) return { t: 'goto', label: t.slice(2).trim() };
  const iff = t.match(/^\[만약\s+(!?)([^\]]+)\]\s*(.+)$/);
  if (iff) return { t: 'if', flag: iff[2].trim(), not: !!iff[1], node: parseSimple(iff[3], file, no) };
  return parseSay(t, file, no);
}

// 더 깊게 들여 쓴 줄을 바로 위 글에 이어 붙인다
function takeCont(L, i, indent, node) {
  while (i < L.length && L[i].indent > indent && node && 'text' in node) {
    node.text += '\n' + L[i].text; i++;
  }
  return i;
}

/* 장면 목록 읽기. ctx = {file, counter} */
function parseBlock(L, i, indent, ctx, top) {
  const nodes = [];
  while (i < L.length) {
    const ln = L[i];
    if (ln.indent < indent) break;
    if (ln.indent > indent) throw new ScriptError(ctx.file, ln.no, '들여쓰기가 너무 깊어요 (위 줄의 다음 줄이면 위 줄이 글이어야 해요)');
    const t = ln.text;
    let m;
    // 파일 맨 위 정보
    if (top && (m = t.match(/^@(제목|라벨|부제|대표그림)\s+(.*)$/))) { const k = { 제목: 'title', 라벨: 'label', 부제: 'subtitle', 대표그림: 'image' }[m[1]]; ctx.meta[k] = k === 'image' ? imgPath(m[2]) : m[2].trim(); i++; continue; }
    if (t.startsWith('==')) { nodes.push({ t: 'label', name: t.slice(2).trim(), line: ln.no }); i++; continue; }
    if (t === '[엔딩]') { nodes.push({ t: 'ending', line: ln.no }); i++; continue; }
    if (t.startsWith('?')) { i = parseChoice(L, i, indent, ctx, nodes); continue; }
    if ((m = t.match(/^\[문제\s+([^\]]+)\]\s*(.*)$/))) { i = parseQuestion(L, i, indent, ctx, nodes, m); continue; }
    if ((m = t.match(/^\[특별데이트\s+([^\]]+)\]\s*(.*)$/))) { i = parseTyping(L, i, indent, ctx, nodes, m); continue; }
    if (/^(정답|오답|소개|완벽|보통|실패|건너뜀)>/.test(t) || t.startsWith('- ')) throw new ScriptError(ctx.file, ln.no, `"${t.split(/[> ]/)[0]}" 줄은 위에 문제·특별데이트·선택지가 있어야 해요`);
    const node = parseSimple(t, ctx.file, ln.no);
    node.line = ln.no;
    nodes.push(node);
    i = takeCont(L, i + 1, indent, node.t === 'if' ? node.node : node);
  }
  return [nodes, i];
}

function parseChoice(L, i, indent, ctx, nodes) {
  const ln = L[i];
  const node = Object.assign(parseSay(ln.text.slice(1).trim(), ctx.file, ln.no), { t: 'choice', options: [], line: ln.no, key: 'c' + (++ctx.counter) });
  i = takeCont(L, i + 1, indent, node);
  while (i < L.length && L[i].indent === indent && L[i].text.startsWith('- ')) {
    let t = L[i].text.slice(2).trim();
    const opt = { love: 0, flag: '', goto: '', body: [], line: L[i].no };
    let m;
    if ((m = t.match(/\s*->\s*(\S+)\s*$/))) { opt.goto = m[1]; t = t.slice(0, m.index); }
    if ((m = t.match(/\s*\[기록\s+([^\]]+)\]\s*$/))) { opt.flag = m[1].trim(); t = t.slice(0, m.index); }
    if ((m = t.match(/\s*\[([+-]\d+)\]\s*$/))) { opt.love = Number(m[1]); t = t.slice(0, m.index); }
    // 순서가 바뀌어 써도 읽히게 한 번 더
    if (!opt.flag && (m = t.match(/\s*\[기록\s+([^\]]+)\]\s*$/))) { opt.flag = m[1].trim(); t = t.slice(0, m.index); }
    opt.text = t.trim();
    i++;
    if (i < L.length && L[i].indent > indent) {
      const [body, j] = parseBlock(L, i, L[i].indent, ctx, false);
      opt.body = body; i = j;
    }
    node.options.push(opt);
  }
  if (node.options.length < 2) throw new ScriptError(ctx.file, ln.no, '선택지("- ")가 2개 이상 필요해요');
  nodes.push(node);
  return i;
}

// "정답> 한 줄" 같은 반응 줄들을 모은다
function takeReactions(L, i, indent, ctx, node, kinds) {
  while (i < L.length && L[i].indent === indent) {
    const m = L[i].text.match(/^([^>\s]+)>\s*(.*)$/);
    if (!m || !(m[1] in kinds)) break;
    const key = kinds[m[1]];
    const child = parseSimple(m[2], ctx.file, L[i].no);
    child.line = L[i].no;
    node[key].push(child);
    i = takeCont(L, i + 1, indent, child.t === 'if' ? child.node : child);
  }
  return i;
}

function parseQuestion(L, i, indent, ctx, nodes, m) {
  const ln = L[i];
  const say = m[2] ? parseSay(m[2], ctx.file, ln.no) : { who: '', text: '' };
  const node = { t: 'question', id: m[1].trim(), who: say.who, text: say.text, ok: [], ng: [], line: ln.no };
  i = takeCont(L, i + 1, indent, node);
  i = takeReactions(L, i, indent, ctx, node, { 정답: 'ok', 오답: 'ng' });
  nodes.push(node);
  return i;
}

function parseTyping(L, i, indent, ctx, nodes, m) {
  const ln = L[i];
  const node = { t: 'typing', mech: m[1].trim(), title: m[2].trim(), intro: '', perfect: [], normal: [], fail: [], skip: [], line: ln.no };
  i++;
  // 소개는 여러 줄일 수 있어서 따로 처리
  while (i < L.length && L[i].indent === indent) {
    const r = L[i].text.match(/^([^>\s]+)>\s*(.*)$/);
    if (!r) break;
    if (r[1] === '소개') {
      const holder = { text: r[2] };
      i = takeCont(L, i + 1, indent, holder);
      node.intro = holder.text;
      continue;
    }
    const before = i;
    i = takeReactions(L, i, indent, ctx, node, { 완벽: 'perfect', 보통: 'normal', 실패: 'fail', 건너뜀: 'skip' });
    if (i === before) break;
  }
  nodes.push(node);
  return i;
}

/* 에피소드·프롤로그 파일 */
function parseScene(src, file) {
  const ctx = { file, counter: 0, meta: {} };
  const L = toLines(src);
  const [nodes, i] = parseBlock(L, 0, L.length ? L[0].indent : 0, ctx, true);
  if (i < L.length) throw new ScriptError(file, L[i].no, '들여쓰기가 맞지 않아요');
  return Object.assign({ nodes }, ctx.meta);
}

/* 엔딩 파일: [엔딩 TRUE] 제목 으로 나눈다 */
function parseEndings(src, file) {
  const parts = {}; let cur = null; const buf = {};
  src.replace(/\r/g, '').split('\n').forEach((line, i) => {
    const m = line.trim().match(/^\[엔딩\s+(TRUE|NORMAL|BAD)\]\s*(.*)$/);
    if (m) { cur = m[1]; parts[cur] = { title: m[2].trim(), start: i }; buf[cur] = []; return; }
    if (cur) buf[cur].push(line); else if (line.trim() && !line.trim().startsWith('//')) throw new ScriptError(file, i + 1, '[엔딩 TRUE] 같은 머리줄 전에 글이 있어요');
  });
  for (const g of Object.keys(parts)) {
    // 줄 번호가 맞게 앞을 빈 줄로 채움
    const pad = '\n'.repeat(parts[g].start + 1);
    parts[g].nodes = parseScene(pad + buf[g].join('\n'), file).nodes;
    delete parts[g].start;
  }
  return parts;
}

/* 학습 파일: == 기전 / == 문제 / == 타이핑 */
function parseQuiz(src, file) {
  const out = { mechanisms: {}, questions: {}, typing: {} };
  let cur = null;
  const lines = src.replace(/\r/g, '').split('\n');
  const yes = v => /^(예|네|yes|true|o)$/i.test(v.trim());
  lines.forEach((raw, idx) => {
    const no = idx + 1, t = raw.trim();
    if (!t || t.startsWith('//')) return;
    let m;
    if ((m = t.match(/^==\s*(기전|문제|타이핑)\s+(\S+)\s*$/))) {
      const id = m[2];
      const group = { 기전: out.mechanisms, 문제: out.questions, 타이핑: out.typing }[m[1]];
      if (group[id]) throw new ScriptError(file, no, `"${id}"가 두 번 나와요`);
      if (m[1] === '기전') cur = out.mechanisms[id] = { kind: 'mech', id, name: '', source: '', required: true, line: no };
      if (m[1] === '문제') cur = out.questions[id] = { kind: 'q', id, mechanism: '', ask: '', asker: '', options: [], answer: 0, retry: false, reward: 0, explain: '', source: '', line: no };
      if (m[1] === '타이핑') cur = out.typing[id] = { kind: 'typing', id, items: [], line: no };
      return;
    }
    if (!cur) throw new ScriptError(file, no, '"== 기전 / == 문제 / == 타이핑" 머리줄이 먼저 필요해요');
    if (raw.match(/^\s+/) && cur.last) { cur[cur.last] += '\n' + t; return; }
    if (cur.kind === 'typing') {
      const [q, a] = t.split(' = ');
      if (!a) throw new ScriptError(file, no, '타이핑 줄은 "질문 = 답1 / 답2" 모양이어야 해요');
      cur.items.push([q.trim(), a.split(' / ').map(x => x.trim()).filter(Boolean)]);
      return;
    }
    if (cur.kind === 'q' && (m = t.match(/^(\d)\)\s*(.*)$/))) { cur.options[Number(m[1]) - 1] = m[2]; cur.last = null; return; }
    if (!(m = t.match(/^([^:]+):\s*(.*)$/))) throw new ScriptError(file, no, `읽을 수 없는 줄: "${t}"`);
    const [k, v] = [m[1].trim(), m[2]];
    const map = cur.kind === 'mech'
      ? { 이름: 'name', 근거: 'source', 필수: 'required' }
      : { 기전: 'mechanism', 정답: 'answer', 재도전: 'retry', 보상: 'reward', 해설: 'explain', 근거: 'source', 질문: 'ask', 말한이: 'asker' };
    const key = map[k];
    if (!key) throw new ScriptError(file, no, `모르는 항목 "${k}"`);
    if (key === 'required' || key === 'retry') cur[key] = yes(v);
    else if (key === 'answer' || key === 'reward') cur[key] = Number(v);
    else { cur[key] = v; cur.last = key; return; }
    cur.last = null;
  });
  for (const g of ['mechanisms', 'questions', 'typing']) for (const x of Object.values(out[g])) delete x.last;
  return out;
}

/* 장면 목록을 돌며 모든 장면(선택지 안·반응 안 포함)을 꺼낸다 */
function walk(nodes, fn) {
  for (const n of nodes || []) {
    fn(n);
    if (n.t === 'if') walk([n.node], fn);
    if (n.t === 'choice') n.options.forEach(o => walk(o.body, fn));
    if (n.t === 'question') { walk(n.ok, fn); walk(n.ng, fn); }
    if (n.t === 'typing') { walk(n.perfect, fn); walk(n.normal, fn); walk(n.fail, fn); walk(n.skip, fn); }
  }
}

// ------------------------------------------------------------------ 정의 파일 (2.0)
// == 종류 id
// 항목: 값          (들여 쓴 줄은 바로 위 값에 이어짐, // 메모)
// → [{ kind, id, file, line, entries: [{ key, value, line }] }]   항목 순서를 그대로 둔다(일정은 순서가 중요)
function parseDefs(src, file) {
  const out = [];
  let cur = null;
  src.replace(/\r/g, '').split('\n').forEach((raw, i) => {
    const no = i + 1;
    const line = raw.replace(/\t/g, '  ').replace(/\s+$/, '');
    const t = line.trim();
    if (!t || t.startsWith('//')) return;
    const m = t.match(/^==\s*(\S+)\s+(\S+)\s*$/);
    if (m) { cur = { kind: m[1], id: m[2], file, line: no, entries: [] }; out.push(cur); return; }
    if (!cur) throw new ScriptError(file, no, '맨 앞에 "== 종류 이름표" 줄이 먼저 나와야 해요');
    const indented = line.length - line.trimStart().length > 0;
    if (indented && cur.entries.length) { cur.entries[cur.entries.length - 1].value += '\n' + t; return; }
    const k = t.indexOf(':');
    if (k < 0) throw new ScriptError(file, no, `"항목: 값" 모양이 아니에요: "${t}"`);
    cur.entries.push({ key: t.slice(0, k).trim(), value: t.slice(k + 1).replace(/\s+\/\/.*$/, '').trim(), line: no });   // 줄 끝 // 메모는 뺌
  });
  return out;
}
// 정의 하나의 항목을 {항목: 값}으로 (같은 항목이 여러 번이면 마지막 값)
const defFields = d => { const o = {}; d.entries.forEach(e => { o[e.key] = e.value; }); return o; };
const splitList = v => (v || '').split(/\s*,\s*/).map(s => s.trim()).filter(Boolean);

const api = { ScriptError, imgPath, parseScene, parseEndings, parseQuiz, walk, parseDefs, defFields, splitList };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
else root.AOLScript = api;
})(typeof window !== 'undefined' ? window : globalThis);
