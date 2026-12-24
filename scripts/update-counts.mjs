// data/*/*.json 맨 위 count·date와 README "데이터 현황"을 실제 개수에 맞춰요
// - count가 바뀐 파일만 date를 오늘로 바꿔요
// - JSON은 맨 위 "count"/"date" 줄만 글자로 바꿔서, 한 줄 배열 같은 기존 형식은 그대로 둬요
// 단독 실행: node scripts/update-counts.mjs [--dry-run]
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');

// README에 표시하는 순서·이름
const GROUPS = [
  { label: '스벅조아', unit: '매장', dir: 'data/sbuckzoa', prefix: 'sbuck' },
  { label: '카페조아', unit: '카페', dir: 'data/cafezoa', prefix: 'cafe' },
];
const KINDS = ['basic', 'details', 'ratings', 'reviews'];

export const today = () => new Date().toLocaleDateString('sv-SE'); // YYYY-MM-DD (로컬 시간)

// touched: 이번에 내용이 바뀐 JSON 경로들 (개수가 같아도 date를 오늘로)
export function updateCounts({ dry = false, touched = [] } = {}) {
  const date = today();
  const changes = [];
  const counts = {};
  let anyCountChanged = false;

  for (const g of GROUPS) {
    counts[g.label] = {};
    for (const k of KINDS) {
      const rel = `${g.dir}/${g.prefix}-${k}.json`;
      const p = path.join(ROOT, rel);
      if (!fs.existsSync(p)) continue;
      const txt = fs.readFileSync(p, 'utf8');
      const json = JSON.parse(txt);
      if (!json.item) { console.warn(`   ⚠ ${rel}: item이 없어 건너뜀`); continue; }
      const count = Object.keys(json.item).length;
      counts[g.label][k] = count;
      const countChanged = json.count !== count;
      if (countChanged) anyCountChanged = true;
      if (!countChanged && !touched.includes(p)) continue;
      const next = txt
        .replace(/^  "count": \d+,$/m, `  "count": ${count},`)
        .replace(/^  "date": "[^"]*",$/m, `  "date": "${date}",`);
      if (next === txt) continue;
      changes.push(`${rel} (${countChanged ? `${json.count}→${count}` : `${count}`}, ${date})`);
      if (!dry) fs.writeFileSync(p, next);
    }
  }

  // README 데이터 현황
  const readme = path.join(ROOT, 'README.md');
  if (fs.existsSync(readme)) {
    const txt = fs.readFileSync(readme, 'utf8');
    let next = txt;
    for (const g of GROUPS) {
      const c = counts[g.label];
      const line = `- ${g.label}: ${g.unit} ${c.basic ?? 0}개 (${KINDS.map((k) => `${k} ${c[k] ?? 0}`).join(' · ')})`;
      next = next.replace(new RegExp(`^- ${g.label}: .*$`, 'm'), line);
    }
    if (next !== txt) {
      next = next.replace(/^### 데이터 현황 \(.*기준\)$/m, `### 데이터 현황 (${date} 기준)`);
      changes.push(`README.md 데이터 현황 (${date})`);
      if (!dry) fs.writeFileSync(readme, next);
    } else if (anyCountChanged) {
      console.warn('   ⚠ README에서 "- 스벅조아: …" / "- 카페조아: …" 줄을 못 찾았어요');
    }
  }
  return changes;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const dry = process.argv.includes('--dry-run');
  const changes = updateCounts({ dry });
  console.log(changes.length ? `개수 갱신${dry ? ' (dry-run)' : ''}:\n   ${changes.join('\n   ')}` : '개수 변경 없음');
}
