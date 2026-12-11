/* 장기연애 2.0 — 데이터 불러오기 (브라우저: fetch, node: 파일 읽기 — 읽는 함수만 다름)
 * data/index.json 에 적힌 파일을 모두 읽어 정의(== 종류 id)와 이벤트(@이벤트)를 모은다.
 * index.json 은 node tools/build_index.js 가 data/ 폴더를 훑어 만든다 → 새 파일 추가 = 파일 넣고 도구 한 번.
 */
(function (root) {
'use strict';
const isNode = typeof module !== 'undefined' && module.exports;
const SP = isNode ? require('./script.js') : root.AOLScript;
const WD = isNode ? require('./world.js') : root.AOLWorld;
const EV = isNode ? require('./events.js') : root.AOLEvents;

// readText(경로) → Promise<글>   opts.test: data/test/ 도 읽기
async function loadAll(readText, opts = {}) {
  const index = JSON.parse(await readText('data/index.json'));
  const rules = JSON.parse(await readText(index.rules || 'data/config/rules.json'));
  const files = index.defs.concat(opts.test ? index.testDefs || [] : []);
  const texts = await Promise.all(files.map(readText));
  const defs = [];
  files.forEach((f, i) => { defs.push(...SP.parseDefs(texts[i], f)); });
  const world = WD.buildWorld(rules, defs);
  world.index = index;
  world.test = !!opts.test;
  // 문제은행 (퀴즈·타이핑 미니게임, 앨범 복습)
  world.quiz = { mechanisms: {}, questions: {}, typing: {} };
  const qFiles = index.quiz || [];
  const qTexts = await Promise.all(qFiles.map(readText));
  qFiles.forEach((f, i) => { const q = SP.parseQuiz(qTexts[i], f); for (const k of Object.keys(world.quiz)) Object.assign(world.quiz[k], q[k]); });
  // 이벤트 파일 (TEST 이벤트는 test 옵션일 때만)
  const evFiles = (index.events || []).concat(opts.test ? index.testEvents || [] : []);
  const evTexts = await Promise.all(evFiles.map(readText));
  const list = [];
  evFiles.forEach((f, i) => { list.push(...EV.parseEvents(evTexts[i], f)); });
  const chk = EV.addEvents(world, list, { test: opts.test });
  world.warnings = chk.warnings;
  if (chk.errors.length) { const e = new Error('이벤트 점검 오류\n' + chk.errors.join('\n')); e.errors = chk.errors; throw e; }
  return world;
}

const api = { loadAll };
if (isNode) module.exports = api;
else root.AOLData = api;
})(typeof window !== 'undefined' ? window : globalThis);
