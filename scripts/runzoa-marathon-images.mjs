// runzoa: 업로드한 이미지에 맞춰 runzoa.com 대회 데이터(data/marathons_연도.json)의 images를 채워요.
// - 대회마다 <slug>.webp(대표 포스터)가 있으면 첫 장, 그 뒤에 <slug>-01, -02 … 순서
// - 이미지가 없으면 [] (사이트에서 기본 이미지)
// - 파일 모양을 유지하려고 images 줄만 바꿔요. 다른 내용이 바뀌면 저장하지 않아요.
import fs from 'node:fs';
import path from 'node:path';

const FILE_RE = /^marathons_\d{4}\.json$/;

/**
 * @param {string} dataDir  runzoa.com/data 폴더 (절대 경로)
 * @param {string[]} webps  R2에 올라가 있는 webp 파일 이름
 * @param {string} publicUrl https://img.runzoa.com
 * @param {boolean} dry     true면 저장하지 않고 바뀔 내용만 알려줘요
 */
export function syncMarathonImages(dataDir, webps, publicUrl, dry) {
  if (!fs.existsSync(dataDir)) {
    console.warn(`3) JSON: runzoa.com 데이터 폴더가 없어서 건너뜀 (${dataDir})`);
    return { changed: [], noImage: [] };
  }
  const names = new Set(webps);
  const changed = [];
  const noImage = [];

  for (const file of fs.readdirSync(dataDir).filter((f) => FILE_RE.test(f)).sort()) {
    const jsonPath = path.join(dataDir, file);
    const raw = fs.readFileSync(jsonPath, 'utf8');
    const data = JSON.parse(raw);
    const lines = raw.split('\n');
    const starts = lines.flatMap((l, i) => (l === '  {' ? [i] : []));
    const ends = lines.flatMap((l, i) => (/^  \},?$/.test(l) ? [i] : []));
    if (starts.length !== data.length || ends.length !== data.length) {
      console.warn(`   ⚠ ${file}: 파일 모양이 예상과 달라서 건너뜀 (대회 ${data.length}개, 블록 ${starts.length}/${ends.length}개)`);
      continue;
    }

    const fileChanged = [];
    // 뒤에서부터 고쳐야 앞쪽 줄 번호가 안 바뀌어요
    for (let idx = data.length - 1; idx >= 0; idx--) {
      const m = data[idx];
      const want = imagesFor(m.slug, names, webps).map((f) => `${publicUrl}/${f}`);
      if (want.length === 0) noImage.push(m.slug);
      if (JSON.stringify(m.images ?? null) === JSON.stringify(want)) continue;

      const block = want.length <= 1
        ? [`    "images": ${JSON.stringify(want)}`]
        : ['    "images": [', ...want.map((u, k) => `      "${u}"${k < want.length - 1 ? ',' : ''}`), '    ]'];

      const s = starts[idx];
      const e = ends[idx];
      let i = s;
      while (i < e && !lines[i].startsWith('    "images":')) i++;
      if (i < e) {
        // 이미 있는 images 바꾸기 (마지막 항목이라 뒤에 쉼표 없음)
        let j = i;
        if (lines[i].trimEnd().endsWith('[')) while (!/^\s*\],?$/.test(lines[j])) j++;
        lines.splice(i, j - i + 1, ...block);
      } else {
        // 없으면 대회 마지막에 추가
        lines[e - 1] += ',';
        lines.splice(e, 0, ...block);
      }
      fileChanged.push(`${m.slug}(${(m.images ?? []).length}→${want.length})`);
    }

    if (fileChanged.length === 0) continue;
    const next = lines.join('\n');
    // 안전장치: images 말고 바뀐 게 있으면 저장하지 않아요
    const parsed = JSON.parse(next);
    const strip = (list) => JSON.stringify(list.map(({ images, ...rest }) => rest));
    if (parsed.length !== data.length || strip(parsed) !== strip(data)) {
      console.warn(`   ⚠ ${file}: images 외의 내용이 달라져서 저장하지 않았어요`);
      continue;
    }
    if (!dry) fs.writeFileSync(jsonPath, next);
    changed.push(...fileChanged.reverse().map((c) => `${file.replace(/^marathons_|\.json$/g, '')} ${c}`));
  }
  return { changed, noImage };
}

function imagesFor(slug, names, webps) {
  const extra = webps
    .filter((f) => f.startsWith(`${slug}-`) && /^\d{2}\.webp$/.test(f.slice(slug.length + 1)))
    .sort();
  return [...(names.has(`${slug}.webp`) ? [`${slug}.webp`] : []), ...extra];
}
