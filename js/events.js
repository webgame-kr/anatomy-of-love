/* 장기연애 2.0 — 이벤트 (읽기 · 고르기 · 실행 · 약속 · 엔딩). 화면 없음, node로 시험 가능
 * 규격: docs/EVENT_SCHEMA.md 6·9·10·11장
 *
 * parseEvents(글, 파일)        → 이벤트 목록 (머리말 + 몸말 나무)
 * addEvents(world, 목록, 옵션)  → world.events / world.eventList 에 넣고 서로 맞는지 점검
 * 고르기: slotStart / placeEvent / menuItems / actionEvent / finalEvents
 * 실행:   startEvent(world, state, 이벤트, 방식) → Run  (run.next() / run.choose(k) / run.minigame(결과))
 * 엔딩:   endingCandidates / endingFor / commonEnding
 */
(function (root) {
'use strict';
const isNode = typeof module !== 'undefined' && module.exports;
const C = isNode ? require('./cond.js') : root.AOLCond;
const WD = isNode ? require('./world.js') : root.AOLWorld;
const { parseCond } = C;

class EventError extends Error {
  constructor(file, line, msg) { super(file ? `${file}:${line} ${msg}` : msg); this.file = file; this.line = line; }
}

// ------------------------------------------------------------------ 이름 표
const KINDS = { 공통: 'common', 첫만남: 'first', 일상: 'daily', 그룹: 'group', 개인: 'personal', 데이트: 'date', 갈등: 'conflict',
  특별: 'special', 돌발: 'random', 메시지: 'message', 미니게임: 'minigame', 엔딩: 'ending' };
const REPEAT_DEFAULT = { daily: 'always', minigame: 'always' };              // 나머지는 한 번
const ONCE_KINDS = ['personal', 'first', 'date', 'conflict', 'special', 'ending']; // @반복 예라도 한 번만
const TRIGGERS = { 자동: 'auto', 메뉴: 'menu', 행동: 'action', 장소: 'place', 약속: 'promise', 최종: 'final' };
const COST_DEFAULT = { auto: 0, menu: 1, place: 0, promise: 2, final: 0, action: 0, ending: 0 };
const REPEATS = { 아니오: 'once', 예: 'always', 하루1: 'day', 주1: 'week' };
const HEADER = ['이벤트', '종류', '제목', '발생', '장소', '시간', '날짜', '요일', '날씨', '행사', '등장', '조건', '필요', '반복',
  '우선순위', '필수', '메뉴', '비용', '화면', '앨범', '엔딩', '테스트'];
// 몸말 명령: [최소, 최대] 값 개수
const CMDS = { 호감: [2, 2], 신뢰: [2, 2], 기록: [1, 1], 기록지움: [1, 1], 약속: [5, 5], 약속취소: [1, 1], 연락처: [1, 1],
  고백: [2, 2], 연인해제: [1, 1], 고백가능: [1, 1], 일정: [3, 3], 다음이벤트: [1, 2], 완료: [1, 1], 시간끝: [0, 0],
  배경: [1, 1], 캐릭터: [1, 3], 표정: [2, 2], 옷: [2, 2], 퇴장: [1, 1], CG: [1, 1], 그림: [1, 1] };
const POS = ['왼쪽', '가운데', '오른쪽'];
const RESULT = { 성공: 'success', 부분: 'partial', 실패: 'fail', 건너뜀: 'skip', 완벽: 'success', 보통: 'partial' };
const GRADES = ['TRUE', 'NORMAL', 'BAD'];

// ------------------------------------------------------------------ 읽기
function toLines(src) {
  const out = [];
  src.replace(/\r/g, '').split('\n').forEach((raw, i) => {
    const line = raw.replace(/\t/g, '  ').replace(/\s+$/, '');
    if (!line.trim() || line.trim().startsWith('//')) return;
    out.push({ indent: line.length - line.trimStart().length, text: line.trim(), no: i + 1 });
  });
  return out;
}
function condOf(src, file, no) {
  try { return parseCond(src); } catch (e) { throw new EventError(file, no, e.message); }
}

/* 파일 하나 → 이벤트 목록. 한 파일에 @이벤트 여러 개 가능 */
function parseEvents(src, file) {
  const L = toLines(src);
  const blocks = [];
  for (const ln of L) {
    if (/^@이벤트(\s|$)/.test(ln.text)) { blocks.push([ln]); continue; }
    if (!blocks.length) throw new EventError(file, ln.no, '"@이벤트 이름표" 줄이 먼저 필요해요');
    blocks[blocks.length - 1].push(ln);
  }
  return blocks.map(b => parseOne(b, file));
}

function parseOne(lines, file) {
  const h = {}, conds = [];
  let i = 0;
  for (; i < lines.length; i++) {
    const m = lines[i].text.match(/^@(\S+)\s*(.*)$/);
    if (!m || !HEADER.includes(m[1])) break;
    if (m[1] === '조건') conds.push([m[2], lines[i].no]);
    else if (h[m[1]] !== undefined) throw new EventError(file, lines[i].no, `@${m[1]}이 두 번 나와요`);
    else h[m[1]] = { v: m[2].trim(), no: lines[i].no };
  }
  const first = lines[0];
  const id = h.이벤트.v;
  const err = (no, msg) => new EventError(file, no, `[${id}] ${msg}`);
  if (!/^[a-z0-9_]+$/.test(id)) throw err(first.no, '이벤트 이름표는 영어 소문자·숫자·_ 만 ("' + id + '")');
  const need = k => { if (!h[k] || !h[k].v) throw err(first.no, `@${k}이 필요해요`); return h[k].v; };
  const kind = KINDS[need('종류')];
  if (!kind) throw err(h.종류.no, `모르는 @종류 "${h.종류.v}" (${Object.keys(KINDS).join('·')})`);
  need('제목');

  // 발생 방식
  let trigger = { type: kind === 'ending' ? 'ending' : '' };
  if (h.발생) {
    const [t, a] = h.발생.v.split(/\s+/);
    if (!TRIGGERS[t]) throw err(h.발생.no, `@발생은 ${Object.keys(TRIGGERS).join('·')} 중 하나`);
    trigger = { type: TRIGGERS[t], action: a || '' };
    if (trigger.type === 'action' && !a) throw err(h.발생.no, '"@발생 행동 <행동 id>" 처럼 행동을 적어 주세요');
  } else if (kind !== 'ending') throw err(first.no, '@발생이 필요해요');

  const list = k => h[k] ? h[k].v.split(/[,\s]+/).filter(Boolean) : [];
  let days = null;
  if (h.날짜) {
    const m = h.날짜.v.replace(/\s+/g, '').match(/^(\d*)(~?)(\d*)$/);
    if (!m || (!m[1] && !m[3])) throw err(h.날짜.no, '@날짜는 3 / 3~10 / 10~ / ~10');
    days = m[2] ? [m[1] ? Number(m[1]) : 1, m[3] ? Number(m[3]) : Infinity] : [Number(m[1]), Number(m[1])];
  }
  let repeat = REPEAT_DEFAULT[kind] || 'once';
  if (h.반복) { repeat = REPEATS[h.반복.v]; if (!repeat) throw err(h.반복.no, '@반복은 아니오·예·하루1·주1'); }
  const forcedOnce = ONCE_KINDS.includes(kind) && repeat !== 'once';
  if (forcedOnce) repeat = 'once';
  let cost = null;
  if (h.비용) {
    cost = h.비용.v === '전부' ? '전부' : Number(h.비용.v);
    if (cost !== '전부' && !(cost >= 0)) throw err(h.비용.no, '@비용은 숫자 또는 전부');
  }
  let ending = null;
  if (h.엔딩) {
    const [c, g] = h.엔딩.v.split(/\s+/);
    const ok = c === '공통' ? ['FRIENDSHIP', 'NORMAL_LIFE'].includes(g) : GRADES.includes(g);
    if (!ok) throw err(h.엔딩.no, '@엔딩은 "<캐릭터> TRUE/NORMAL/BAD" 또는 "공통 FRIENDSHIP/NORMAL_LIFE"');
    ending = { char: c === '공통' ? '' : c, grade: g };
  }
  if (kind === 'ending' && !ending) throw err(first.no, '엔딩 이벤트는 @엔딩이 필요해요');

  let cond = null;
  const andWith = n => { cond = cond ? { and: [cond, n] } : n; };
  conds.forEach(([s, no]) => andWith(condOf(s, file, no)));
  for (const r of list('필요')) andWith({ t: 'word', key: '완료', args: [r] });
  const weekdays = h.요일 ? new Set(list('요일').flatMap(p => p === '평일' ? ['월', '화', '수', '목', '금'] : p === '주말' ? ['토', '일'] : [p])) : null;

  // 몸말
  const body = lines.slice(i);
  for (const ln of body) {
    const m = ln.text.match(/^@(\S+)/);
    if (m && HEADER.includes(m[1]) && ln.indent === (body[0] || ln).indent && !CMDS[m[1]])
      throw err(ln.no, `@${m[1]}은 머리말이라 이벤트 맨 위(대사보다 먼저)에 써야 해요`);
  }
  const ctx = { file, id, counter: 0, labels: {}, gotos: [] };
  const [nodes, j] = parseBlock(body, 0, body.length ? body[0].indent : 0, ctx);
  if (j < body.length) throw err(body[j].no, '들여쓰기가 맞지 않아요');
  nodes.forEach((n, k) => { if (n.t === 'label') ctx.labels[n.name] = k; });
  for (const g of ctx.gotos) if (g.label !== '끝' && !(g.label in ctx.labels)) throw err(g.line, `"-> ${g.label}" — 그런 "== ${g.label}" 이 없어요 (이름표는 맨 바깥 줄에)`);

  return { id, kind, title: h.제목.v, trigger, places: list('장소'), slots: list('시간'), days, weekdays,
    weather: h.날씨 ? (WD.WEATHER[h.날씨.v] || h.날씨.v) : '', schoolEvent: h.행사 ? h.행사.v : '', cast: list('등장'), cond,
    needs: list('필요'), repeat, forcedOnce, priority: h.우선순위 ? Number(h.우선순위.v) : 50, required: !!h.필수 && /^예$/.test(h.필수.v),
    menu: h.메뉴 ? h.메뉴.v : '', cost, screen: h.화면 && h.화면.v === '메시지' ? 'message' : 'talk', album: h.앨범 ? h.앨범.v : '',
    ending, test: !!h.테스트, nodes, labels: ctx.labels, file, line: first.no };
}

function parseSay(t, file, no) {
  if (t.startsWith(':')) return { t: 'say', who: '', text: t.slice(1).trim() };
  const m = t.match(/^([^:()]{1,16}?)(?:\(([^)]*)\))?\s*:\s?(.*)$/);
  if (!m) throw new EventError(file, no, `읽을 수 없는 줄: "${t}" (대사는 "이름: 대사", 내레이션은 ": 글")`);
  const node = { t: 'say', who: m[1].trim(), text: m[3] };
  if (m[2]) node.face = m[2].trim();
  return node;
}
function parseCmd(t, ctx, no) {
  const m = t.match(/^@(\S+)\s*(.*)$/);
  const cmd = m[1], args = m[2].trim() ? m[2].trim().split(/\s+/) : [];
  const spec = CMDS[cmd];
  const bad = msg => new EventError(ctx.file, no, `[${ctx.id}] @${cmd}: ${msg}`);
  if (!spec) throw new EventError(ctx.file, no, `[${ctx.id}] 모르는 명령 @${cmd}`);
  if (cmd === 'CG' || cmd === '그림' || cmd === '배경') { if (!args.length) throw bad('값이 필요해요'); return { t: 'cmd', cmd, args: [args.join(' ')], line: no }; }
  if (args.length < spec[0] || args.length > spec[1]) throw bad(`값이 ${spec[0] === spec[1] ? spec[0] : spec[0] + '~' + spec[1]}개 필요해요 (지금 ${args.length}개)`);
  if ((cmd === '호감' || cmd === '신뢰') && !/^[+-]\d+$/.test(args[1])) throw bad('"+2" / "-1" 처럼 써 주세요');
  if (cmd === '고백' && !['수락', '거절', '보류'].includes(args[1])) throw bad('수락·거절·보류 중 하나');
  if (cmd === '다음이벤트' && args[1] && !['다음시간', '내일'].includes(args[1])) throw bad('두 번째 값은 다음시간 또는 내일');
  if (cmd === '캐릭터' && args[2] && !POS.includes(args[2])) throw bad('위치는 왼쪽·가운데·오른쪽');
  if (cmd === '일정' && !/^(지금|오늘|내일|\d+일)$/.test(args[2])) throw bad('기간은 지금·오늘·내일·<n>일');
  return { t: 'cmd', cmd, args, line: no };
}
function parseSimple(t, ctx, no) {
  if (t.startsWith('@')) return parseCmd(t, ctx, no);
  if (t.startsWith('->')) { const g = { t: 'goto', label: t.slice(2).trim(), line: no }; ctx.gotos.push(g); return g; }
  const iff = t.match(/^\[만약\s+([^\]]+)\]\s*(.+)$/);
  if (iff) return { t: 'if', cond: condOf(iff[1], ctx.file, no), node: Object.assign(parseSimple(iff[2], ctx, no), { line: no }), line: no };
  return Object.assign(parseSay(t, ctx.file, no), { line: no });
}
function takeCont(L, i, indent, node) {
  while (i < L.length && L[i].indent > indent && node && 'text' in node) { node.text += '\n' + L[i].text; i++; }
  return i;
}
function parseBlock(L, i, indent, ctx) {
  const nodes = [];
  while (i < L.length) {
    const ln = L[i];
    if (ln.indent < indent) break;
    if (ln.indent > indent) throw new EventError(ctx.file, ln.no, `[${ctx.id}] 들여쓰기가 너무 깊어요`);
    const t = ln.text;
    let m;
    if (t.startsWith('==')) { nodes.push({ t: 'label', name: t.slice(2).trim(), line: ln.no }); i++; continue; }
    if (t.startsWith('?')) { i = parseChoice(L, i, indent, ctx, nodes); continue; }
    if ((m = t.match(/^\[미니게임\s+(\S+)\s+([^\]\s]+)\]\s*(.*)$/))) { i = parseMinigame(L, i, indent, ctx, nodes, m[1], m[2], m[3]); continue; }
    if ((m = t.match(/^\[특별데이트\s+([^\]\s]+)\]\s*(.*)$/))) { i = parseMinigame(L, i, indent, ctx, nodes, '타이핑', m[1], m[2]); continue; }
    if (/^\[(문제|엔딩)/.test(t)) throw new EventError(ctx.file, ln.no, `[${ctx.id}] 2.0 이벤트에서는 [미니게임 퀴즈 id] 를 써 주세요`);
    if (/^[^>\s]+>/.test(t) && RESULT[t.split('>')[0]] || t.startsWith('소개>') || t.startsWith('- '))
      throw new EventError(ctx.file, ln.no, `[${ctx.id}] "${t.split(/[> ]/)[0]}" 줄은 위에 미니게임·선택지가 있어야 해요`);
    const node = parseSimple(t, ctx, ln.no);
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
    const no = L[i].no;
    const opt = { text: '', love: 0, flags: [], cond: null, goto: '', body: [], line: no };
    for (;;) {
      let m;
      if (!opt.goto && (m = t.match(/\s*->\s*(\S+)\s*$/))) { opt.goto = m[1]; ctx.gotos.push({ label: m[1], line: no }); t = t.slice(0, m.index); continue; }
      if ((m = t.match(/\s*\[([^\]]*)\]\s*$/))) {
        const tag = m[1].trim();
        let x;
        if (/^[+-]\d+$/.test(tag)) opt.love += Number(tag);
        else if ((x = tag.match(/^기록\s+(.+)$/))) opt.flags.push(x[1].trim());
        else if ((x = tag.match(/^만약\s+(.+)$/))) opt.cond = condOf(x[1], ctx.file, no);
        else if (!t.slice(0, m.index).trim()) break;   // 보기 글 전체가 [ ] 하나 (예: "- [PLACEHOLDER 좋아]") → 그대로 보기 글
        else throw new EventError(ctx.file, no, `[${ctx.id}] 보기 꼬리표 [${tag}] — [+3] [기록 x] [만약 조건] 만 쓸 수 있어요`);
        t = t.slice(0, m.index); continue;
      }
      break;
    }
    opt.text = t.trim();
    i++;
    if (i < L.length && L[i].indent > indent) { const [body, j] = parseBlock(L, i, L[i].indent, ctx); opt.body = body; i = j; }
    node.options.push(opt);
  }
  if (node.options.length < 2) throw new EventError(ctx.file, ln.no, `[${ctx.id}] 선택지("- ")가 2개 이상 필요해요`);
  nodes.push(node);
  return i;
}
function parseMinigame(L, i, indent, ctx, nodes, kind, id, title) {
  const node = { t: 'minigame', kind, id, title: title.trim(), intro: '', success: [], partial: [], fail: [], skip: [], line: L[i].no };
  i++;
  while (i < L.length && L[i].indent === indent) {
    const r = L[i].text.match(/^([^>\s]+)>\s*(.*)$/);
    if (!r || !(r[1] === '소개' || RESULT[r[1]])) break;
    if (r[1] === '소개') { const holder = { text: r[2] }; i = takeCont(L, i + 1, indent, holder); node.intro = holder.text; continue; }
    const child = parseSimple(r[2], ctx, L[i].no);
    node[RESULT[r[1]]].push(child);
    i = takeCont(L, i + 1, indent, child.t === 'if' ? child.node : child);
  }
  nodes.push(node);
  return i;
}
function walk(nodes, fn) {
  for (const n of nodes || []) {
    fn(n);
    if (n.t === 'if') walk([n.node], fn);
    if (n.t === 'choice') n.options.forEach(o => walk(o.body, fn));
    if (n.t === 'minigame') ['success', 'partial', 'fail', 'skip'].forEach(k => walk(n[k], fn));
  }
}

// ------------------------------------------------------------------ 미니게임 내용 찾기
// 퀴즈·타이핑 = 문제은행(world.quiz), 순서·타이밍 = data/minigames 정의(world.minigames). 없으면 null
const MG_KIND = { 퀴즈: 'quiz', 타이핑: 'typing', 순서: 'order', 타이밍: 'timing' };
function minigameDef(W, kind, id) {
  const k = MG_KIND[kind] || kind;
  const Q = W.quiz || { questions: {}, typing: {}, mechanisms: {} };
  if (k === 'quiz') { const q = Q.questions[id]; return q ? { kind: 'quiz', id, learn: true, q, mech: Q.mechanisms[q.mechanism] || null, source: q.source } : null; }
  if (k === 'typing') { const t = Q.typing[id]; const m = Q.mechanisms[id] || {}; return t ? { kind: 'typing', id, learn: true, items: t.items, name: m.name || id, source: m.source || '' } : null; }
  const d = (W.minigames || {})[id];
  return d && d.kind === k ? d : null;
}

// ------------------------------------------------------------------ world에 넣고 점검
// 반환 { errors, warnings } — errors가 있으면 불러오기를 멈춘다
function addEvents(W, list, opts = {}) {
  W.events = W.events || {};
  const errors = [], warnings = [];
  const at = ev => `${ev.file}:${ev.line} [${ev.id}]`;
  for (const ev of list) {
    if (ev.test && !opts.test) continue;
    if (W.events[ev.id]) { errors.push(`${at(ev)} 이벤트 이름표가 겹쳐요 (먼저 ${W.events[ev.id].file})`); continue; }
    W.events[ev.id] = ev;
  }
  W.eventList = Object.values(W.events);
  const hasChar = c => !!W.chars[c];
  for (const ev of W.eventList) {
    const e = msg => errors.push(`${at(ev)} ${msg}`);
    if (ev.forcedOnce) warnings.push(`${at(ev)} 중요한 이벤트는 @반복 예를 써도 한 번만 일어나요`);
    if (ev.trigger.type === 'action' && !W.actions[ev.trigger.action]) e(`없는 행동 "${ev.trigger.action}"`);
    ev.places.forEach(p => { if (!W.locs[p]) e(`없는 장소 "${p}"`); });
    ev.slots.forEach(s => { if (!W.slotIds.has(s)) e(`없는 시간대 "${s}"`); });
    ev.cast.forEach(c => { if (!hasChar(c)) e(`없는 캐릭터 "${c}" (@등장)`); });
    ev.needs.forEach(n => { if (!W.events[n]) e(`없는 이벤트 "${n}" (@필요)`); });
    if (ev.schoolEvent && !W.schoolEvents[ev.schoolEvent]) e(`없는 행사 "${ev.schoolEvent}"`);
    if (ev.ending && ev.ending.char && !hasChar(ev.ending.char)) e(`없는 캐릭터 "${ev.ending.char}" (@엔딩)`);
    if (ev.trigger.type === 'menu' && !ev.menu) warnings.push(`${at(ev)} @메뉴 이름이 없어 @제목을 씀`);
    if (ev.ending && C.refs(ev.cond).some(r => r.key === '미니게임')) warnings.push(`${at(ev)} 엔딩 조건에 미니게임 결과를 쓰지 않기로 했어요`);
    walk(ev.nodes, n => {
      if (n.t === 'minigame') {
        if (!MG_KIND[n.kind]) e(`(${n.line}줄) 모르는 미니게임 종류 "${n.kind}" (${Object.keys(MG_KIND).join('·')})`);
        else if (!minigameDef(W, n.kind, n.id)) e(`(${n.line}줄) 없는 ${n.kind} 미니게임 "${n.id}" (${['퀴즈', '타이핑'].includes(n.kind) ? 'data/quiz 문제은행' : 'data/minigames'}에서 찾지 못함)`);
        return;
      }
      if (n.t !== 'cmd') return;
      const a = n.args, where = `(${n.line}줄 @${n.cmd})`;
      const charArg = ['호감', '신뢰', '약속', '연락처', '고백', '연인해제', '고백가능', '일정', '표정', '옷'].includes(n.cmd) ||
        (n.cmd === '캐릭터') || (n.cmd === '퇴장' && a[0] !== '모두');
      if (charArg && !hasChar(a[0])) e(`없는 캐릭터 "${a[0]}" ${where}`);
      if (n.cmd === '약속') {
        if (!W.slotIds.has(a[2])) e(`없는 시간대 "${a[2]}" ${where}`);
        if (!W.locs[a[3]]) e(`없는 장소 "${a[3]}" ${where}`);
        const t = W.events[a[4]];
        if (!t) e(`없는 이벤트 "${a[4]}" ${where}`);
        else if (t.trigger.type !== 'promise') e(`"${a[4]}"는 @발생 약속 이어야 해요 ${where}`);
      }
      if (n.cmd === '일정' && !W.locs[a[1]]) e(`없는 장소 "${a[1]}" ${where}`);
      if (['다음이벤트', '완료', '약속취소'].includes(n.cmd) && !W.events[a[0]]) e(`없는 이벤트 "${a[0]}" ${where}`);
    });
  }
  return { errors, warnings };
}

// ------------------------------------------------------------------ 고르기
const T = (W, S, node, ctx) => WD.test(W, S, node, ctx);
function repeatOK(W, S, ev) {
  const seen = S.seen[ev.id] || [];
  switch (ev.repeat) {
    case 'once': return !(ev.id in S.done);
    case 'day': return !seen.includes(S.day);
    case 'week': return !seen.some(d => WD.week(d) === WD.week(S.day));
    default: return true;
  }
}
// 머리말 줄임 조건 + @조건. ctx.loc: 플레이어가 있는 장소(메뉴·장소·행동일 때)
function eligible(W, S, ev, ctx = {}) {
  if (!repeatOK(W, S, ev)) return false;
  const info = WD.dayInfo(W, S);
  if (ev.days && (S.day < ev.days[0] || S.day > ev.days[1])) return false;
  if (ev.weekdays && !ev.weekdays.has(info.weekday)) return false;
  if (ev.weather && ev.weather !== info.weather) return false;
  if (ev.schoolEvent && !(info.event && info.event.id === ev.schoolEvent)) return false;
  if (ev.slots.length && !ev.slots.includes(S.slot)) return false;
  if (ctx.loc !== undefined && ev.places.length && !ev.places.includes(ctx.loc)) return false;
  if (ctx.loc !== undefined && ev.cast.length) {
    const here = WD.presentAt(W, S, ctx.loc);
    if (!ev.cast.every(c => here.includes(c))) return false;
  }
  return T(W, S, ev.cond, { loc: ctx.loc, target: ev.cast[0] });
}
function tierOf(ev, via) {
  if (via === 'queued') return 1;
  if (ev.required && ev.kind === 'common') return 1;
  if (via === 'promise') return 2;
  if (ev.kind === 'special' || ev.schoolEvent) return 3;
  if (['daily', 'message', 'minigame'].includes(ev.kind)) return 5;
  return 4;
}
const order = (a, b) => a.tier - b.tier || b.ev.priority - a.ev.priority;
const slotKey = S => S.day + ':' + S.slotIndex;

/* 시간대 시작 — 자동 이벤트 후보.
 * 반환 null(이미 확인함·없음) 또는 { choices: [{ev, via, promise?}] } — 2개 이상이면 플레이어가 고름.
 * 한 시간대에 한 번만 후보를 낸다(불러오기 뒤 다시 실행되지 않게 S.autoAt에 적어 둠). */
function slotStart(W, S) {
  if (S.phase !== 'play' || S.autoAt === slotKey(S)) return null;
  S.autoAt = slotKey(S);
  const cands = [];
  // 1단계 예약(@다음이벤트)
  for (const q of S.queued) {
    const due = q.when === 'tomorrow' ? S.day > q.day : (S.day > q.day || S.slotIndex > q.slot);
    const ev = W.events[q.event];
    if (due && ev && repeatOK(W, S, ev)) cands.push({ ev, via: 'queued', tier: 1, queued: q });
  }
  for (const p of WD.promisesNow(W, S)) {
    const ev = W.events[p.event];
    if (ev && repeatOK(W, S, ev)) cands.push({ ev, via: 'promise', tier: tierOf(ev, 'promise'), promise: p });
  }
  for (const ev of W.eventList || []) {
    if (ev.trigger.type !== 'auto' || !eligible(W, S, ev)) continue;
    if (cands.some(c => c.ev === ev)) continue;
    cands.push({ ev, via: 'auto', tier: tierOf(ev, 'auto') });
  }
  if (!cands.length) return null;
  cands.sort(order);
  const top = cands.filter(c => c.tier === cands[0].tier && c.ev.priority === cands[0].ev.priority);
  return { choices: top };
}
// 장소에 들어갈 때 — 가장 앞선 것 하나 또는 null
function placeEvent(W, S, loc) {
  const c = (W.eventList || []).filter(ev => ev.trigger.type === 'place' && eligible(W, S, ev, { loc }))
    .map(ev => ({ ev, tier: tierOf(ev, 'place') })).sort(order);
  return c.length ? c[0].ev : null;
}
// 장소 메뉴의 ★ 이벤트 항목
function menuItems(W, S, loc) {
  return (W.eventList || []).filter(ev => ev.trigger.type === 'menu' && eligible(W, S, ev, { loc })).map(ev => {
    const cost = costOf(ev, 'menu');
    const enough = cost === '전부' ? S.ap > 0 : cost <= S.ap;
    return { type: 'event', id: ev.id, ev, label: (ev.menu || ev.title) + ' ★', cost, enabled: enough, reason: enough ? '' : '행동 포인트가 모자라요' };
  }).sort((a, b) => b.ev.priority - a.ev.priority);
}
// 행동을 골랐을 때 이어지는 이벤트 — 단계 → 우선순위 → 안 본 것 → 가장 오래전에 본 것
function actionEvent(W, S, item) {
  const loc = S.location;
  const lastSeen = ev => { const s = S.seen[ev.id]; return s && s.length ? s[s.length - 1] : -1; };
  const c = (W.eventList || []).filter(ev => {
    if (ev.trigger.type !== 'action' || ev.trigger.action !== item.id) return false;
    if (ev.cast.length && item.targets.length && !item.targets.includes(ev.cast[0])) return false;
    return eligible(W, S, ev, { loc });
  }).map(ev => ({ ev, tier: tierOf(ev, 'action') }));
  c.sort((a, b) => order(a, b) || lastSeen(a.ev) - lastSeen(b.ev));
  return c.length ? c[0].ev : null;
}
function finalEvents(W, S) {
  return (W.eventList || []).filter(ev => ev.trigger.type === 'final' && repeatOK(W, S, ev) && T(W, S, ev.cond, {}))
    .sort((a, b) => b.priority - a.priority);
}
function costOf(ev, via) {
  if (via === 'action' || via === 'queued') return ev.cost === null ? 0 : ev.cost;
  return ev.cost === null ? COST_DEFAULT[via] || 0 : ev.cost;
}

// ------------------------------------------------------------------ 약속 (1단계 이벤트와 겹치면 다음 날로)
function requiredClash(W, S, day, slot) {
  return (W.eventList || []).some(ev => ev.required && ev.kind === 'common' && !(ev.id in S.done) && ev.days &&
    ev.days[0] === day && ev.days[1] === day && (!ev.slots.length || ev.slots.includes(slot)));
}
function promise(W, S, char, daySpec, slot, loc, event) {
  let day = WD.resolveDay(W, S, daySpec);
  for (let tries = 0; day && day <= W.rules.period.days && tries < 60; tries++) {
    const p = WD.addPromise(W, S, char, String(day), slot, loc, event);
    if (!p) return null;
    if (!requiredClash(W, S, p.day, slot)) return p;
    S.promises = S.promises.filter(x => x !== p);
    day = p.day + 1;
  }
  return null;
}

// ------------------------------------------------------------------ 실행
/* via: auto / menu / action / place / promise / queued / final / ending
 * extra: { promise, queued, item } */
function startEvent(W, S, ev, via, extra = {}) { return new Run(W, S, ev, via, extra); }

class Run {
  constructor(W, S, ev, via, extra) {
    this.W = W; this.S = S; this.ev = ev; this.via = via; this.extra = extra;
    this.stack = [{ nodes: ev.nodes, i: 0 }];
    this.pending = null; this.finished = false; this.endSlot = false; this.result = null;
    this.firstTime = !(S.seen[ev.id] || []).length;
    this.reward = ev.repeat === 'once' || this.firstTime;   // 반복 이벤트 보상은 처음 볼 때만
    this.changes = [];
    this.images = [];
    const lead = ev.cast[0];
    this.scene = { bg: '', chars: [], cg: '', img: '' };
    // 자동·약속·예약 이벤트: 등장 캐릭터를 이 시간대 동안 이벤트 장소로 옮김
    const place = (extra.promise && extra.promise.loc) || ev.places[0] || '';
    if (['auto', 'promise', 'queued'].includes(via) && place) {
      S.location = place;
      for (const c of ev.cast) WD.override(W, S, c, place, '지금', true);
    }
    if (via === 'promise') {   // 같은 시간대의 다른 약속은 못 지킴
      for (const p of WD.promisesNow(W, S)) if (p !== extra.promise) WD.breakPromise(W, S, p);
      WD.keepPromise(W, S, extra.promise);
    }
    if (via === 'queued') S.queued = S.queued.filter(q => q !== extra.queued);
    const loc = W.locs[S.location];
    this.scene.bg = loc ? loc.bg : null;   // null = 화면에 있던 배경 그대로
    this.lead = lead;
  }
  name(t) { return String(t).split('{name}').join(this.S.player.name || '나'); }
  charOf(who) {
    const W = this.W;
    if (W.chars[who]) return who;
    const c = Object.values(W.chars).find(x => x.name === who);
    return c ? c.id : '';
  }
  // 다음에 보여 줄 것: {t:'say'} {t:'choice'} {t:'minigame'} {t:'end'}
  next() {
    if (this.pending) throw new EventError('', 0, '선택지·미니게임 결과를 먼저 넣어 주세요');
    if (this.finished) return { t: 'end', result: this.result };
    for (let guard = 0; guard < 100000; guard++) {
      if (!this.stack.length) return this.finish();
      const f = this.stack[this.stack.length - 1];
      if (f.i >= f.nodes.length) { this.stack.pop(); continue; }
      const n = f.nodes[f.i++];
      switch (n.t) {
        case 'label': break;
        case 'goto':
          if (n.label === '끝') { this.stack = []; break; }
          this.stack = [{ nodes: this.ev.nodes, i: this.ev.labels[n.label] + 1 }];
          break;
        case 'if': if (T(this.W, this.S, n.cond, { loc: this.S.location, target: this.lead })) this.stack.push({ nodes: [n.node], i: 0, cap: f.cap }); break;
        case 'cmd': this.cmd(n, f.cap); break;
        case 'say': {
          const c = this.charOf(n.who);
          if (n.face && c) { const s = this.scene.chars.find(x => x.id === c); if (s) s.face = n.face; }
          return { t: 'say', who: n.who, char: c, face: n.face || '', text: this.name(n.text), line: n.line };
        }
        case 'choice': {
          const opts = n.options.map((o, k) => ({ o, k })).filter(x => T(this.W, this.S, x.o.cond, { loc: this.S.location, target: this.lead }));
          if (!opts.length) break;   // 보일 보기가 없으면 건너뜀
          this.pending = { type: 'choice', node: n, opts };
          return { t: 'choice', who: n.who, char: this.charOf(n.who), text: this.name(n.text), options: opts.map((x, i) => ({ index: i, text: this.name(x.o.text) })), line: n.line };
        }
        case 'minigame':
          this.pending = { type: 'minigame', node: n };
          return { t: 'minigame', kind: n.kind, id: n.id, title: n.title, intro: this.name(n.intro), def: minigameDef(this.W, n.kind, n.id), line: n.line };
      }
    }
    throw new EventError(this.ev.file, this.ev.line, `[${this.ev.id}] 끝나지 않는 이벤트 (-> 이동이 계속 돌아요)`);
  }
  choose(k) {
    const p = this.pending;
    if (!p || p.type !== 'choice' || !p.opts[k]) throw new EventError('', 0, '고를 수 없는 보기');
    this.pending = null;
    const o = p.opts[k].o;
    if (o.love && this.lead && this.reward) this.changes.push(WD.changeRel(this.W, this.S, this.lead, 'affection', o.love));
    for (const fl of o.flags) if (!this.S.flags.includes(fl)) this.S.flags.push(fl);
    const nodes = o.body.slice();
    if (o.goto) nodes.push({ t: 'goto', label: o.goto });
    if (nodes.length) this.stack.push({ nodes, i: 0 });
  }
  minigame(result) {
    const p = this.pending;
    if (!p || p.type !== 'minigame' || !['success', 'partial', 'fail', 'skip'].includes(result)) throw new EventError('', 0, '미니게임 결과는 success·partial·fail·skip');
    this.pending = null;
    this.S.minigames[p.node.id] = result;
    const def = minigameDef(this.W, p.node.kind, p.node.id);
    // 학습 미니게임 결과 줄의 @호감은 minigameBonusMax 까지 (일반 미니게임은 그대로)
    if (p.node[result].length) this.stack.push({ nodes: p.node[result], i: 0, cap: !def || def.learn });
  }
  cmd(n, cap) {
    const W = this.W, S = this.S, a = n.args;
    switch (n.cmd) {
      case '호감': case '신뢰': {
        if (!this.reward) break;
        let d = Number(a[1]);
        if (cap && n.cmd === '호감') d = Math.min(d, W.rules.minigameBonusMax ?? d);   // 학습 보너스 상한
        this.changes.push(WD.changeRel(W, S, a[0], n.cmd === '호감' ? 'affection' : 'trust', d));
        break;
      }
      case '기록': if (!S.flags.includes(a[0])) S.flags.push(a[0]); break;
      case '기록지움': S.flags = S.flags.filter(x => x !== a[0]); break;
      case '약속': { const p = promise(W, S, a[0], a[1], a[2], a[3], a[4]); this.changes.push({ promise: p, want: a.join(' ') }); break; }
      case '약속취소': S.promises = S.promises.filter(p => p.event !== a[0]); break;
      case '연락처': S.rel[a[0]].contact = true; break;
      case '고백': S.rel[a[0]].confession = a[1]; S.rel[a[0]].lover = a[1] === '수락'; break;
      case '연인해제': S.rel[a[0]].lover = false; break;
      case '고백가능': S.rel[a[0]].canConfess = true; break;
      case '일정': WD.override(W, S, a[0], a[1], a[2], false); break;
      case '다음이벤트': S.queued.push({ event: a[0], when: a[1] === '내일' ? 'tomorrow' : 'next', day: S.day, slot: S.slotIndex }); break;
      case '완료': if (!(a[0] in S.done)) S.done[a[0]] = S.day; break;
      case '시간끝': this.endSlot = true; break;
      // 그림 — 화면이 run.scene 을 보고 그린다
      case '배경': this.scene.bg = a[0]; break;
      case '캐릭터': {
        const [id, face = '기본', pos = '가운데'] = a;
        let cs = this.scene.chars.filter(x => x.id !== id && x.pos !== pos);
        if (cs.length >= 3) cs = cs.slice(1);
        cs.push({ id, face, pos, outfit: (this.scene.chars.find(x => x.id === id) || {}).outfit || '' });
        this.scene.chars = cs;
        break;
      }
      case '표정': { const s = this.scene.chars.find(x => x.id === a[0]); if (s) s.face = a[1]; break; }
      case '옷': { const s = this.scene.chars.find(x => x.id === a[0]); if (s) s.outfit = a[1]; (this.outfits = this.outfits || {})[a[0]] = a[1]; break; }
      case '퇴장': this.scene.chars = a[0] === '모두' ? [] : this.scene.chars.filter(x => x.id !== a[0]); break;
      case 'CG': this.scene.cg = a[0] === '끄기' ? '' : a[0]; if (this.scene.cg) this.images.push(this.scene.cg); break;
      case '그림': this.scene.img = a[0] === '끄기' ? '' : a[0]; if (this.scene.img) this.images.push(this.scene.img); break;
    }
  }
  // 끝까지 봄 — 기록·만남·AP. AP는 여기서 한 번만 (행동으로 시작한 이벤트는 world.finishAction이 씀)
  finish() {
    const W = this.W, S = this.S, ev = this.ev;
    this.finished = true;
    if (!(ev.id in S.done)) S.done[ev.id] = S.day;
    (S.seen[ev.id] = S.seen[ev.id] || []).push(S.day);
    for (const c of ev.cast) WD.meet(W, S, c);
    if (ev.kind === 'date' && this.lead) S.rel[this.lead].dates.push(S.day);
    const cost = costOf(ev, this.via);
    if (this.via !== 'action') {
      if (cost === '전부') { S.ap = 0; this.endSlot = true; }
      else S.ap = Math.max(0, S.ap - cost);   // 자동·약속은 모자라도 일어남 (남은 만큼만)
    }
    S.log.push({ day: S.day, slot: S.slot, event: ev.id, via: this.via });
    if (S.log.length > 300) S.log.splice(0, S.log.length - 300);
    this.scene = { bg: this.scene.bg, chars: [], cg: '', img: '' };   // 스탠딩·CG 치움
    this.result = { endSlot: this.endSlot, changes: this.changes, images: this.images };
    return { t: 'end', result: this.result };
  }
}

// ------------------------------------------------------------------ 엔딩
function endingEvents(W, char, grade) {
  return (W.eventList || []).filter(ev => ev.ending && ev.ending.char === char && ev.ending.grade === grade).sort((a, b) => b.priority - a.priority);
}
const endingOK = (W, S, ev) => T(W, S, ev.cond, {});
// 후보: 만난 적 있는 공략 캐릭터 중 연인 / @고백가능 / TRUE·BAD 조건 맞음
function endingCandidates(W, S) {
  return W.playable.filter(c => {
    const r = S.rel[c];
    if (!r.met) return false;
    if (r.lover || r.canConfess) return true;
    return [...endingEvents(W, c, 'TRUE'), ...endingEvents(W, c, 'BAD')].some(ev => endingOK(W, S, ev));
  });
}
// 그 캐릭터 엔딩: TRUE → (조건 있는) NORMAL → BAD 중 처음 맞는 것, 없으면 조건 없는 NORMAL(기본)
function endingFor(W, S, c) {
  for (const g of GRADES) for (const ev of endingEvents(W, c, g)) {
    if (g === 'NORMAL' && !ev.cond) continue;   // 조건 없는 NORMAL은 맨 마지막 기본값
    if (endingOK(W, S, ev)) return { char: c, grade: g, ev };
  }
  const n = endingEvents(W, c, 'NORMAL').find(ev => !ev.cond) || endingEvents(W, c, 'NORMAL')[0];
  return { char: c, grade: 'NORMAL', ev: n || null };
}
function commonEnding(W, S) {
  const fr = endingEvents(W, '', 'FRIENDSHIP')[0];
  let friendship;
  if (fr && fr.cond) friendship = endingOK(W, S, fr);
  else {
    const R = W.rules.friendshipEnding || { minFriends: 2, stage: 'friend' };
    const need = WD.stageLookup(W, R.stage);
    friendship = W.playable.filter(c => WD.stageIndex(W, S.rel[c].affection) >= need).length >= R.minFriends;
  }
  if (friendship) return { char: '', grade: 'FRIENDSHIP', ev: fr || null };
  return { char: '', grade: 'NORMAL_LIFE', ev: endingEvents(W, '', 'NORMAL_LIFE')[0] || null };
}

const api = { EventError, KINDS, MG_KIND, minigameDef, parseEvents, addEvents, walk, eligible, repeatOK, tierOf, slotStart, placeEvent, menuItems,
  actionEvent, finalEvents, costOf, promise, startEvent, Run, endingCandidates, endingFor, commonEnding };
if (isNode) module.exports = api;
else root.AOLEvents = api;
})(typeof window !== 'undefined' ? window : globalThis);
