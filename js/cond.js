/* 장기연애 2.0 — 조건식 읽기 (브라우저와 node 둘 다에서 씀)
 * "호감.heart >= 10 그리고 (기록 x 또는 !완료 y)" → 나무 모양 데이터로 바꾼다.
 * 계산은 evalCond(나무, test) — test(항목)는 게임 상태를 아는 쪽(world.js)이 준다.
 * 문법: docs/EVENT_SCHEMA.md 7장
 */
(function (root) {
'use strict';

class CondError extends Error {}

const OPS = ['>=', '<=', '==', '!=', '>', '<'];
// 숫자 비교 항목: 이름.캐릭터 또는 이름 하나
const NUM_KEYS = { 호감: 'affection', 신뢰: 'trust', 만남: 'met', 개인: 'solo', 데이트: 'dates', 단계: 'stage', 날짜: 'day', 남은날: 'daysLeft' };
// 낱말 항목: 이름 → 뒤에 오는 값 개수
const WORD_KEYS = { 기록: 1, 완료: 1, 연인: 1, 연인없음: 0, 고백: 2, 고백가능: 1, 약속: 1, 약속어김: 1, 연락처: 1,
  날씨: 1, 행사: 1, 요일: 1, 시간: 1, 장소: 1, 있음: 1, 미니게임: 2, 가장높음: 1 };

function tokenize(src) {
  let s = ' ' + src + ' ';
  s = s.replace(/(>=|<=|==|!=|>|<)/g, ' $1 ').replace(/([()])/g, ' $1 ');
  const out = [];
  for (let t of s.split(/\s+/)) {
    if (!t) continue;
    while (t.length > 1 && t[0] === '!' && t[1] !== '=') { out.push('!'); t = t.slice(1); }
    out.push(t);
  }
  return out;
}

function parseCond(src) {
  src = (src || '').trim();
  if (!src) return null;
  const tk = tokenize(src);
  let i = 0;
  const peek = () => tk[i];
  const expr = () => {
    let left = andExpr();
    while (peek() === '또는') { i++; left = { or: [left, andExpr()] }; }
    return left;
  };
  const andExpr = () => {
    let left = unary();
    while (peek() === '그리고') { i++; left = { and: [left, unary()] }; }
    return left;
  };
  const unary = () => {
    const t = peek();
    if (t === undefined) throw new CondError(`조건이 덜 끝났어요: "${src}"`);
    if (t === '!') { i++; return { not: unary() }; }
    if (t === '(') {
      i++; const e = expr();
      if (peek() !== ')') throw new CondError(`괄호가 닫히지 않았어요: "${src}"`);
      i++; return e;
    }
    const words = [];
    while (i < tk.length && !['그리고', '또는', ')'].includes(peek())) words.push(tk[i++]);
    if (!words.length) throw new CondError(`빈 조건이 있어요: "${src}"`);
    return term(words, src);
  };
  const e = expr();
  if (i < tk.length) throw new CondError(`"${tk[i]}" 앞에서 조건을 읽지 못했어요: "${src}"`);
  return e;
}

function term(w, src) {
  // 숫자 비교: 호감.heart >= 10, 날짜 >= 3
  if (w.length === 3 && OPS.includes(w[1])) {
    const [k, c] = w[0].split('.');
    if (!(k in NUM_KEYS)) throw new CondError(`모르는 수치 "${k}": "${src}"`);
    const needChar = !['날짜', '남은날'].includes(k);
    if (needChar && !c) throw new CondError(`"${k}." 뒤에 캐릭터가 필요해요 (예: ${k}.heart): "${src}"`);
    const v = NUM_KEYS[k] === 'stage' ? w[2] : Number(w[2]);
    if (NUM_KEYS[k] !== 'stage' && Number.isNaN(v)) throw new CondError(`"${w[2]}"는 숫자가 아니에요: "${src}"`);
    return { t: 'num', key: NUM_KEYS[k], char: c || '', op: w[1], value: v };
  }
  if (w[0] in WORD_KEYS) {
    const n = WORD_KEYS[w[0]];
    if (w.length - 1 !== n) throw new CondError(`"${w[0]}" 뒤에 값이 ${n}개 필요해요: "${src}"`);
    return { t: 'word', key: w[0], args: w.slice(1) };
  }
  // v1 호환: 낱말 하나 = 기록
  if (w.length === 1) return { t: 'word', key: '기록', args: [w[0]] };
  throw new CondError(`읽을 수 없는 조건 "${w.join(' ')}": "${src}"`);
}

function compare(a, op, b) {
  switch (op) {
    case '>=': return a >= b; case '<=': return a <= b; case '>': return a > b;
    case '<': return a < b; case '==': return a === b; case '!=': return a !== b;
  }
  return false;
}

// test(항목) → 참/거짓. 숫자 항목은 test가 숫자를 돌려주면 여기서 비교한다.
function evalCond(node, test) {
  if (!node) return true;
  if (node.and) return evalCond(node.and[0], test) && evalCond(node.and[1], test);
  if (node.or) return evalCond(node.or[0], test) || evalCond(node.or[1], test);
  if (node.not) return !evalCond(node.not, test);
  if (node.t === 'num') return compare(test(node), node.op, test({ t: 'value', key: node.key, value: node.value }));
  return !!test(node);
}

// 조건에 나오는 이름표 모으기 (점검 도구용)
function refs(node, out = []) {
  if (!node) return out;
  if (node.and || node.or) { refs((node.and || node.or)[0], out); refs((node.and || node.or)[1], out); }
  else if (node.not) refs(node.not, out);
  else out.push(node);
  return out;
}

const api = { CondError, parseCond, evalCond, refs, tokenize };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
else root.AOLCond = api;
})(typeof window !== 'undefined' ? window : globalThis);
