/* v1 옛 대본 점검 도구 — 실행: node tools/check_script.js  (옛 대본은 data/legacy/v1/ 로 옮김. 2.0 이벤트 점검은 node tools/test_events.js)
 * 확인하는 것: 문법 오류(파일:줄), 없는 그림, 없는 문제·기전·타이핑, 쓰이지 않은 문제,
 *             없는 장면 이름(->), 쓰이지 않는 기록, 엔딩 누락,
 *             갈림길 중 한쪽에만 있는 기전 문제(어느 길로 가도 같은 문제를 풀어야 함) */
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const P = require(path.join(ROOT, 'js/script.js'));
const rd = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const errors = [], warns = [];
const err = m => errors.push(m), warn = m => warns.push(m);
const tryParse = (fn, ...a) => { try { return fn(...a); } catch (e) { err(e.message); return null; } };
const imgOk = (p, where) => { if (p && !fs.existsSync(path.join(ROOT, p))) err(`${where}: 그림 없음 ${p}`); };

const game = JSON.parse(rd('data/legacy/v1/game.json'));
const base = `data/legacy/v1/script/${game.version}/`;
imgOk(P.imgPath(game.titleImage), 'game.json'); imgOk(P.imgPath(game.albumImage), 'game.json');

const pr = tryParse(P.parseScene, rd(base + 'prologue.txt'), base + 'prologue.txt');
if (pr) { imgOk(pr.image, 'prologue'); P.walk(pr.nodes, n => imgOk(n.path, `prologue:${n.line}`)); }

let scenes = 0, totalQ = 0;
for (const c of game.characters) {
  imgOk(P.imgPath(c.image), `game.json ${c.id}`);
  if (!c.playable) continue;
  const qf = `data/quiz/${c.id}.txt`;
  const quiz = tryParse(P.parseQuiz, rd(qf), qf) || { mechanisms: {}, questions: {}, typing: {} };
  for (const q of Object.values(quiz.questions)) {
    if (!quiz.mechanisms[q.mechanism]) err(`${qf}:${q.line} 문제 ${q.id}: 없는 기전 "${q.mechanism}"`);
    if (q.options.length < 2 || q.options.some(o => !o)) err(`${qf}:${q.line} 문제 ${q.id}: 보기가 빠졌어요`);
    if (!(q.answer >= 1 && q.answer <= q.options.length)) err(`${qf}:${q.line} 문제 ${q.id}: 정답 번호가 보기 범위 밖`);
    if (!q.explain) warn(`${qf}:${q.line} 문제 ${q.id}: 해설 없음`);
    if (!q.source) warn(`${qf}:${q.line} 문제 ${q.id}: 근거 없음`);
  }
  const used = new Set(), flagsSet = new Set(), flagsUsed = [];
  const mechCovered = new Set();
  let hasEnding = false;
  for (const f of c.episodes) {
    const file = `${base}${c.id}/${f}.txt`;
    if (!fs.existsSync(path.join(ROOT, file))) { err(`${file} 파일 없음 (game.json 에피소드 목록)`); continue; }
    const ep = tryParse(P.parseScene, rd(file), file);
    if (!ep) continue;
    if (!ep.title) warn(`${file}: @제목 없음`);
    imgOk(ep.image, file);
    const labels = {};
    ep.nodes.forEach((n, i) => { if (n.t === 'label') { if (n.name in labels) err(`${file}:${n.line} 장면 이름 "${n.name}"이 두 번 나와요`); labels[n.name] = i; } });
    P.walk(ep.nodes, n => {
      scenes++;
      imgOk(n.path, `${file}:${n.line}`);
      if (n.t === 'question') { used.add(n.id); totalQ++; if (!quiz.questions[n.id]) err(`${file}:${n.line} 학습 파일에 없는 문제 "${n.id}"`); else mechCovered.add(quiz.questions[n.id].mechanism); }
      if (n.t === 'typing') { if (!quiz.mechanisms[n.mech]) err(`${file}:${n.line} 없는 기전 "${n.mech}"`); if (!quiz.typing[n.mech]) err(`${file}:${n.line} 타이핑 세트 없음 "${n.mech}"`); mechCovered.add(n.mech); }
      if (n.t === 'goto' && !(n.label in labels)) err(`${file}:${n.line} 없는 장면 이름 "-> ${n.label}"`);
      if (n.t === 'choice') n.options.forEach(o => { if (o.goto && !(o.goto in labels)) err(`${file}:${o.line} 없는 장면 이름 "-> ${o.goto}"`); if (o.flag) flagsSet.add(o.flag); });
      if (n.t === 'flag') flagsSet.add(n.name);
      if (n.t === 'if') flagsUsed.push([n.flag, `${file}:${n.line}`]);
      if (n.t === 'ending') hasEnding = true;
    });
    // 갈림길 검사: 모든 길에서 같은 문제를 푸는지
    const gotoIn = list => { for (const x of list || []) { if (x.t === 'goto') return x.label; if (x.t === 'if' && x.node.t === 'goto') return x.node.label; } return null; };
    const qsIn = list => { const a = []; P.walk(list, x => { if (x.t === 'question') a.push(x.id); }); return a; };
    const alts = n => {
      if (n.t === 'choice') return n.options.map(o => ({ q: qsIn(o.body), go: gotoIn(o.body) || o.goto || null }));
      if (n.t === 'question') return [{ q: [n.id, ...qsIn(n.ok)], go: gotoIn(n.ok) }, { q: [n.id, ...qsIn(n.ng)], go: gotoIn(n.ng) }];
      if (n.t === 'goto') return [{ q: [], go: n.label }];
      if (n.t === 'if') return [{ q: qsIn([n.node]), go: n.node.t === 'goto' ? n.node.label : null }, { q: [], go: null }];
      return [{ q: [], go: null }];
    };
    const sets = new Set(); let paths = 0, loop = false;
    const dfs = (i, got, steps) => {
      if (paths > 5000) return;
      if (steps > ep.nodes.length * 4) { loop = true; return; }
      if (i >= ep.nodes.length) { paths++; sets.add([...new Set(got)].sort().join(',')); return; }
      for (const a of alts(ep.nodes[i])) dfs(a.go && a.go in labels ? labels[a.go] + 1 : i + 1, got.concat(a.q), steps + 1);
    };
    dfs(0, [], 0);
    if (loop) err(`${file}: 끝나지 않는 길이 있어요 (-> 가 계속 되돌아감)`);
    if (sets.size > 1) {
      const all = [...sets].map(x => x.split(',').filter(Boolean));
      const common = all.reduce((a, b) => a.filter(x => b.includes(x)));
      const only = [...new Set(all.flat())].filter(x => !common.includes(x));
      err(`${file}: 갈림길 중 한쪽에서만 푸는 문제 ${only.join(', ')} — 기전 문제는 공통 부분에 두세요`);
    }
  }
  for (const q of Object.keys(quiz.questions)) if (!used.has(q)) warn(`${qf}: 대본에서 안 쓰는 문제 ${q}`);
  for (const m of Object.keys(quiz.mechanisms)) if (quiz.mechanisms[m].required && !mechCovered.has(m)) err(`${qf}: 필수 기전 ${m}을 배우는 장면이 없어요 (TRUE 엔딩 불가)`);
  for (const [f, where] of flagsUsed) if (!flagsSet.has(f)) warn(`${where}: [만약 ${f}] — 이 기록을 남기는 곳이 없어요`);
  if (!hasEnding) err(`${c.id}: [엔딩] 줄이 없어요`);
  const ef = `${base}${c.id}/endings.txt`;
  const en = tryParse(P.parseEndings, rd(ef), ef);
  if (en) for (const g of ['TRUE', 'NORMAL', 'BAD']) {
    if (!en[g]) err(`${ef}: [엔딩 ${g}] 없음`);
    else P.walk(en[g].nodes, n => imgOk(n.path, `${ef}:${n.line}`));
  }
}

console.log(`장면 ${scenes}개, 문제 ${totalQ}개 확인`);
warns.forEach(w => console.log('  주의 ' + w));
errors.forEach(e => console.log('  오류 ' + e));
console.log(errors.length ? `오류 ${errors.length}개 — 고쳐야 게임이 제대로 돌아가요` : '오류 없음 ✓');
process.exit(errors.length ? 1 : 0);
