/* data/index.json 만들기 — 게임이 읽을 파일 목록 (정적 사이트는 폴더 안을 못 보므로)
 * 실행: node tools/build_index.js
 * 정의 파일(.txt 중 "== 종류 id"로 시작하는 것)과 이벤트 파일을 나눠 적는다.
 * data/legacy/(v1 옛 대본), data/quiz/(문제은행 — 따로 읽음)는 넣지 않는다.
 */
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const rel = p => path.relative(ROOT, p).split(path.sep).join('/');
function walk(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]);
}
const SKIP = ['data/legacy/', 'data/script/', 'data/quiz/'];
const isDef = f => /^\s*(\/\/[^\n]*\n|\s*\n)*\s*==\s*\S+\s+\S+/.test(fs.readFileSync(f, 'utf8').replace(/\r/g, ''));
const out = { note: '자동 생성: node tools/build_index.js — 직접 고치지 마세요', rules: 'data/config/rules.json', quiz: [], defs: [], events: [], testDefs: [], testEvents: [] };
for (const f of walk(path.join(ROOT, 'data')).map(rel).filter(f => f.endsWith('.txt')).sort()) {
  if (f.startsWith('data/quiz/')) { out.quiz.push(f); continue; }   // 문제은행 (퀴즈·타이핑 미니게임)
  if (SKIP.some(s => f.startsWith(s))) continue;
  const test = f.startsWith('data/test/');
  const kind = f.includes('/events/') || !isDef(path.join(ROOT, f)) ? 'events' : 'defs';
  out[test ? 'test' + kind[0].toUpperCase() + kind.slice(1) : kind].push(f);
}
fs.writeFileSync(path.join(ROOT, 'data/index.json'), JSON.stringify(out, null, 2) + '\n');
console.log(`문제은행 ${out.quiz.length} · 정의 ${out.defs.length} · 이벤트 ${out.events.length} · TEST 정의 ${out.testDefs.length} · TEST 이벤트 ${out.testEvents.length} → data/index.json`);
