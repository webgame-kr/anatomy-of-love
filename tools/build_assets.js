/* data/assets.json 만들기 — img/ 안 그림 목록 (브라우저는 폴더 안을 못 보므로)
 * 실행: node tools/build_assets.js   (그림을 넣거나 뺀 뒤 한 번)
 * 게임은 이 목록으로 "배경 rooftop_sunset_rain 이 있나?" 를 확인하고 없으면 다음 후보로 넘어간다 (EVENT_SCHEMA 8장).
 */
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
function walk(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]);
}
const files = walk(path.join(ROOT, 'img')).map(f => path.relative(ROOT, f).split(path.sep).join('/'))
  .filter(f => /\.(webp|png|jpg|jpeg)$/i.test(f)).sort();
fs.writeFileSync(path.join(ROOT, 'data/assets.json'), JSON.stringify({ note: '자동 생성: node tools/build_assets.js — 직접 고치지 마세요', files }, null, 1) + '\n');
console.log(`그림 ${files.length}장 → data/assets.json`);
