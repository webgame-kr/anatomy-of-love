/* 2.0 콘텐츠 점검 도구 — 규격: docs/EVENT_SCHEMA.md 13장
 * 실행: node tools/check_content.js          정식 데이터만 (data/ 중 data/test 빼고)
 *       node tools/check_content.js --test   TEST 데이터까지 함께
 * 오류(고쳐야 함)가 하나라도 있으면 끝 코드 1. 경고는 알림만.
 * (먼저 node tools/build_index.js 로 파일 목록을 새로 만들어 두세요)
 */
const fs = require('fs'), path = require('path');
process.chdir(path.join(__dirname, '..'));
const WD = require('../js/world.js');
const E = require('../js/events.js');
const D = require('../js/data.js');
const C = require('../js/cond.js');

const TEST = process.argv.includes('--test');
const read = f => fs.readFileSync(f, 'utf8');
const errors = [], warnings = [];
const err = m => errors.push(m), warn = m => warnings.push(m);

(async () => {
  let W;
  try { W = await D.loadAll(async f => read(f), { test: TEST }); }
  catch (e) {   // 문법 오류·id 겹침·없는 이름 (읽는 단계에서 멈춤)
    console.log(`장기연애 2.0 내용 점검 (${TEST ? '정식 + TEST' : '정식만'})\n`);
    console.log('오류 — 데이터를 읽다가 멈췄어요:');
    (e.errors || [e.message]).forEach(m => console.log('  ✗ ' + m));
    process.exit(1);
  }
  const R = W.rules;
  const at = ev => `${ev.file}:${ev.line} [${ev.id}]`;
  const assets = new Set(JSON.parse(read('data/assets.json')).files.map(f => f.replace(/\.[a-z0-9]+$/i, '')));
  const hasImg = p => assets.has('img/' + String(p).replace(/^img\//, '').replace(/\.[a-z0-9]+$/i, ''));
  const hasBgFamily = n => [...assets].some(a => a === 'img/bg/' + n || a.startsWith('img/bg/' + n + '_'));
  const allSlots = [...R.slots.weekday, ...R.slots.weekend, ...Object.values(W.schoolEvents).flatMap(s => s.slots)];
  const maxAP = ids => Math.max(0, ...allSlots.filter(s => !ids || !ids.length || ids.includes(s.id)).map(s => s.ap || 0));
  W.warnings.forEach(warn);

  // ---------------------------------------------------------------- 엔딩
  const endings = W.eventList.filter(ev => ev.ending);
  const hasEnd = (c, g) => endings.some(ev => ev.ending.char === c && ev.ending.grade === g);
  for (const c of W.playable) for (const g of ['TRUE', 'NORMAL', 'BAD'])
    if (!hasEnd(c, g)) err(`엔딩 누락: ${W.chars[c].name}(${c}) ${g} — @엔딩 ${c} ${g} 이벤트가 없어요`);
  for (const g of ['FRIENDSHIP', 'NORMAL_LIFE']) if (!hasEnd('', g)) err(`엔딩 누락: 공통 ${g} — @엔딩 공통 ${g} 이벤트가 없어요`);
  for (const ev of endings) {
    const refs = C.refs(ev.cond).map(r => r.key);
    if (refs.includes('학습')) warn(`${at(ev)} 엔딩 조건에 학습 결과 — 학습을 안 해도 TRUE가 가능해야 해요`);   // 미니게임 조건은 events.js가 이미 경고
  }
  for (const c of W.playable) if (!W.eventList.some(ev => ev.kind === 'first' && ev.cast.includes(c)))
    warn(`${W.chars[c].name}(${c}) 첫 만남 이벤트가 없어요 (지인 단계로 가는 길이 행동뿐)`);

  // ---------------------------------------------------------------- 일정
  for (const [c, sch] of Object.entries(W.schedules)) {
    if (!W.chars[c]) err(`일정 "${c}": 없는 캐릭터`);
    for (const r of sch.rules || sch) {
      if (r.loc && !W.locs[r.loc]) err(`일정 ${c} (${r.line}줄): 없는 장소 "${r.loc}"`);
      if (r.slots) for (const s of r.slots) if (!W.slotIds.has(s)) err(`일정 ${c} (${r.line}줄): 없는 시간대 "${s}"`);
      if (r.event && !W.schoolEvents[r.event]) err(`일정 ${c} (${r.line}줄): 없는 행사 "${r.event}"`);
    }
  }
  for (const c of W.playable) if (!W.schedules[c]) warn(`${W.chars[c].name}(${c}) 일정이 없어요 (아무 장소에도 안 나타남)`);

  // ---------------------------------------------------------------- 행동
  for (const a of Object.values(W.actions)) {
    const m = maxAP(a.slots);
    if (a.cost > m) err(`${a.src} 행동 ${a.id}: 비용 ${a.cost}이 그 시간대 최대 AP ${m}보다 커요 (영영 못 함)`);
    if (a.kind === 'personal' && !W.eventList.some(ev => ev.trigger.type === 'action' && ev.trigger.action === a.id))
      warn(`${a.src} 행동 ${a.id}: 연결 이벤트가 0개 (기본 보상만 있음)`);
  }

  // ---------------------------------------------------------------- 이벤트
  const promised = new Set(), queued = new Set();
  W.eventList.forEach(ev => E.walk(ev.nodes, n => {
    if (n.t !== 'cmd') return;
    if (n.cmd === '약속') promised.add(n.args[4]);
    if (n.cmd === '다음이벤트') queued.add(n.args[0]);
  }));
  const days = R.period.days;
  for (const ev of W.eventList) {
    // 비용
    if (typeof ev.cost === 'number' && ev.cost > maxAP(ev.slots) && ['menu'].includes(ev.trigger.type))
      err(`${at(ev)} @비용 ${ev.cost}이 그 시간대 최대 AP ${maxAP(ev.slots)}보다 커요`);
    // 일어날 수 없는 이벤트
    if (ev.days && (ev.days[0] > days || ev.days[1] < 1)) warn(`${at(ev)} @날짜가 기간(1~${days}일) 밖이라 일어날 수 없어요`);
    if (ev.trigger.type === 'promise' && !promised.has(ev.id)) warn(`${at(ev)} 약속 이벤트인데 어디서도 @약속으로 부르지 않아요`);
    if ((ev.trigger.type === 'place' || ev.trigger.type === 'menu') && !ev.places.length && ev.trigger.type === 'place')
      warn(`${at(ev)} 장소 이벤트에 @장소가 없어요`);
    for (const p of ev.places) {
      const loc = W.locs[p];
      const evDay = ev.schoolEvent && W.schoolEvents[ev.schoolEvent];   // 행사 날에는 행사 장소가 열림
      if (evDay && evDay.places.includes(p)) continue;
      if (loc && loc.open.length && ev.slots.length && !ev.slots.some(s => loc.open.includes(s)))
        warn(`${at(ev)} ${p}는 @시간(${ev.slots.join(',')})에 열리지 않아요`);
    }
    if (ev.weather === 'rain' && !(R.weather || {}).randomRain && !Object.values(W.days).some(d => d.weather === 'rain'))
      warn(`${at(ev)} 비 오는 날 이벤트인데 달력에 비 오는 날이 없어요 (randomRain 0)`);
    if (ev.schoolEvent && !Object.values(W.days).some(d => d.event === ev.schoolEvent))
      warn(`${at(ev)} 행사 "${ev.schoolEvent}"가 달력에 없어요`);
    if (ev.cond && ev.trigger.type === 'auto' && C.refs(ev.cond).some(r => r.key === '기록') && !queued.has(ev.id)) {
      const flags = C.refs(ev.cond).filter(r => r.key === '기록').map(r => r.args[0]);
      const setAnywhere = f => W.eventList.some(e2 => { let hit = false; E.walk(e2.nodes, n => { if ((n.t === 'cmd' && n.cmd === '기록' && n.args[0] === f) || (n.flags || []).includes(f) || (n.t === 'choice' && JSON.stringify(n).includes(f))) hit = true; }); return hit; });
      flags.filter(f => !setAnywhere(f)).forEach(f => warn(`${at(ev)} 조건의 기록 "${f}"을 남기는 곳이 없어요`));
    }
    // 그림
    E.walk(ev.nodes, n => {
      if (n.t !== 'cmd') return;
      if ((n.cmd === 'CG' || n.cmd === '그림') && n.args[0] !== '끄기' && !hasImg(n.args[0])) warn(`${at(ev)} (${n.line}줄) 없는 그림 "${n.args[0]}"`);
      if (n.cmd === '배경' && n.args[0].includes('/') && !hasImg(n.args[0])) warn(`${at(ev)} (${n.line}줄) 없는 배경 "${n.args[0]}"`);
    });
  }
  // 필수 공통 이벤트 겹침
  const req = W.eventList.filter(ev => ev.required && ev.trigger.type === 'auto');
  for (let i = 0; i < req.length; i++) for (let j = i + 1; j < req.length; j++) {
    const a = req[i], b = req[j];
    const dayOver = !a.days || !b.days || (a.days[0] <= b.days[1] && b.days[0] <= a.days[1]);
    const slotOver = !a.slots.length || !b.slots.length || a.slots.some(s => b.slots.includes(s));
    if (dayOver && slotOver) warn(`필수 이벤트 ${a.id} 와 ${b.id} 가 같은 날·시간대에 겹칠 수 있어요 (하나는 다음 시간대로 밀림)`);
  }

  // ---------------------------------------------------------------- 그림 (장소 배경·스탠딩)
  const noBg = Object.values(W.locs).filter(l => !hasBgFamily(l.bg));
  const legacyOnly = noBg.filter(l => l.legacy && hasImg(l.legacy));
  const nothing = noBg.filter(l => !(l.legacy && hasImg(l.legacy)));
  if (legacyOnly.length) warn(`새 16:9 배경 없음 → 옛 4:3 그림으로 대신 (${legacyOnly.length}곳): ${legacyOnly.map(l => l.id).join(', ')}`);
  if (nothing.length) warn(`배경 그림이 아예 없음 (${nothing.length}곳): ${nothing.map(l => l.id).join(', ')}`);
  const cast = new Set(W.eventList.flatMap(ev => ev.cast));
  const noStand = Object.values(W.chars).filter(c => cast.has(c.id) && ![...assets].some(a => a.startsWith('img/' + (c.standing || 'char/' + c.id) + '/')));
  if (noStand.length) warn(`스탠딩 그림 없음 (${noStand.length}명, TEST 모드에서만 자리 상자): ${noStand.map(c => c.id).join(', ')}`);

  // ---------------------------------------------------------------- 정식 폴더에 TEST·PLACEHOLDER
  for (const f of [...(W.index.defs || []), ...(W.index.events || [])]) {
    read(f).split(/\r?\n/).forEach((ln, i) => {
      if (/^\s*\/\//.test(ln)) return;
      if (/\[(TEST|PLACEHOLDER)\]/.test(ln)) warn(`${f}:${i + 1} 정식 폴더에 [TEST]/[PLACEHOLDER] 글이 있어요`);
    });
  }

  // ---------------------------------------------------------------- 결과
  const counts = `이벤트 ${W.eventList.length} · 행동 ${Object.keys(W.actions).length} · 장소 ${Object.keys(W.locs).length} · 캐릭터 ${Object.keys(W.chars).length} (공략 ${W.playable.length}) · 문제 ${Object.keys(W.quiz.questions).length}`;
  console.log(`장기연애 2.0 내용 점검 (${TEST ? '정식 + TEST' : '정식만'}) — ${counts}\n`);
  console.log(`오류 ${errors.length}개${errors.length ? ' (고쳐야 함)' : ''}`);
  errors.forEach(m => console.log('  ✗ ' + m));
  console.log(`\n경고 ${warnings.length}개${warnings.length ? ' (알림)' : ''}`);
  warnings.forEach(m => console.log('  · ' + m));
  console.log(errors.length ? '\n오류가 있어요 ✗' : '\n오류 없음 ✓');
  process.exit(errors.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
