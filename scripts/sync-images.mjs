// 원본 이미지 → webp 변환 → R2 업로드 → details JSON의 images 갱신 (detailsJson이 있는 서비스만)
// 사용법: node scripts/sync-images.mjs <서비스> [--dry-run] [--force-upload]
//   --dry-run       변환/업로드/JSON 수정 없이 할 일만 출력
//   --force-upload  R2에 이미 있어도 전부 다시 업로드
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import sharp from 'sharp';
import { services, WEBP_QUALITY, CACHE_CONTROL } from './sync.config.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const UPLOAD_CONCURRENCY = 6;

const [name, ...flags] = process.argv.slice(2);
const DRY = flags.includes('--dry-run');
const FORCE = flags.includes('--force-upload');
const cfg = services[name];

if (!cfg) fail(`알 수 없는 서비스: ${name ?? '(없음)'} — 사용 가능: ${Object.keys(services).join(', ')}`);
if (!cfg.publicUrl) fail(`${name}: publicUrl이 설정되지 않았어요. R2 버킷/도메인 연결 후 scripts/sync.config.mjs를 채워주세요.`);

const abs = (p) => path.join(ROOT, p);
const originalDir = abs(cfg.originalDir);
const webpDir = abs(cfg.webpDir);
const jsonPath = cfg.detailsJson ? abs(cfg.detailsJson) : null;
const NAME_RE = /^(.+)-(\d+)$/; // <매장ID>-<번호>
// JSON을 갱신하는 서비스만 이름 규칙을 지켜야 해요 (runzoa는 아무 이름이나 OK)
const nameOk = (f) => !jsonPath || NAME_RE.test(stem(f));

if (!fs.existsSync(originalDir)) fail(`원본 폴더가 없어요: ${cfg.originalDir}`);
fs.mkdirSync(webpDir, { recursive: true });

console.log(`\n▶ ${name}${DRY ? '  (dry-run)' : ''}`);

// 1. 변환: webp가 없거나 원본보다 오래된 것만
const originals = fs.readdirSync(originalDir).filter((f) => /\.(jpe?g|png)$/i.test(f));
const badNames = originals.filter((f) => !nameOk(f));
if (badNames.length) console.warn(`⚠ 파일 이름 규칙(<매장ID>-<번호>)에 안 맞아 건너뜀: ${badNames.join(', ')}`);

const toConvert = originals.filter((f) => {
  if (!nameOk(f)) return false;
  const out = path.join(webpDir, stem(f) + '.webp');
  return !fs.existsSync(out) || fs.statSync(out).mtimeMs < fs.statSync(path.join(originalDir, f)).mtimeMs;
});

console.log(`1) 변환: 원본 ${originals.length}장 중 ${toConvert.length}장`);
const converted = [];
for (const f of toConvert) {
  const out = path.join(webpDir, stem(f) + '.webp');
  if (!DRY) {
    let img = sharp(path.join(originalDir, f)).rotate();
    if (cfg.resize) img = img.resize(cfg.resize.width, cfg.resize.height, { fit: 'cover' });
    await img.webp({ quality: WEBP_QUALITY, effort: 6 }).toFile(out);
  }
  converted.push(path.basename(out));
  console.log(`   ${f} → ${path.basename(out)}`);
}

// 2. 업로드: 새로 변환한 파일 + 버킷에 없거나 크기가 다른 파일
const webps = [...new Set([...fs.readdirSync(webpDir).filter((f) => f.endsWith('.webp')), ...converted])].sort();
const remote = FORCE ? new Map() : await listRemote();
const toUpload = webps.filter((f) =>
  FORCE || converted.includes(f) || remote.get(f) !== fs.statSync(path.join(webpDir, f)).size);
console.log(`2) 업로드: webp ${webps.length}장 중 ${toUpload.length}장 → ${cfg.bucket}`);

const failed = [];
if (!DRY) {
  await runPool(toUpload, UPLOAD_CONCURRENCY, async (f) => {
    const ok = await wrangler(['r2', 'object', 'put', `${cfg.bucket}/${f}`, '--file', path.join(webpDir, f),
      '--content-type', 'image/webp', '--cache-control', CACHE_CONTROL, '--remote']);
    console.log(`   ${ok ? '✓' : '✗'} ${f}`);
    if (!ok) failed.push(f);
  });
} else toUpload.forEach((f) => console.log(`   ${f}`));

// 3. JSON images 갱신 (업로드 실패한 파일은 제외) — detailsJson이 없는 서비스(runzoa)는 여기서 끝
if (!jsonPath) {
  console.log('3) JSON: 이 서비스는 JSON을 갱신하지 않아요');
  console.log('\n── 요약');
  console.log(`   변환 ${converted.length} · 업로드 ${toUpload.length - failed.length} · 실패 ${failed.length}`);
  if (failed.length) console.warn(`   ✗ 업로드 실패: ${failed.join(', ')} — 다시 실행하면 재시도해요`);
  process.exit(failed.length ? 1 : 0);
}
const data = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
const byStore = {};
for (const f of webps.filter((f) => !failed.includes(f))) {
  const [, id, num] = stem(f).match(NAME_RE);
  (byStore[id] ??= []).push({ f, num: Number(num) });
}

let changedStores = [];
for (const [id, store] of Object.entries(data)) {
  const next = (byStore[id] ?? []).sort((a, b) => a.num - b.num).map(({ f }) => `${cfg.publicUrl}/${f}`);
  if (JSON.stringify(store.images ?? []) !== JSON.stringify(next)) {
    changedStores.push(`${id}(${(store.images ?? []).length}→${next.length})`);
    store.images = next;
  }
}
const orphanIds = Object.keys(byStore).filter((id) => !(id in data));
const emptyIds = Object.keys(data).filter((id) => !byStore[id]);

if (changedStores.length && !DRY) fs.writeFileSync(jsonPath, JSON.stringify(data, null, 2) + '\n');
console.log(`3) JSON: ${changedStores.length ? changedStores.join(', ') : '변경 없음'}`);

// 요약
console.log('\n── 요약');
console.log(`   변환 ${converted.length} · 업로드 ${toUpload.length - failed.length} · 실패 ${failed.length} · JSON 변경 매장 ${changedStores.length}`);
if (failed.length) console.warn(`   ✗ 업로드 실패: ${failed.join(', ')} — 다시 실행하면 재시도해요`);
if (orphanIds.length) console.warn(`   ⚠ JSON에 없는 매장의 이미지: ${orphanIds.join(', ')}`);
if (emptyIds.length) console.warn(`   ⚠ 이미지가 없는 매장: ${emptyIds.join(', ')}`);
if (failed.length) process.exitCode = 1;

// ── helpers
function stem(f) { return f.replace(/\.[^.]+$/, ''); }
function fail(msg) { console.error(`✗ ${msg}`); process.exit(1); }

// 버킷의 파일 목록 { key → size } (wrangler 로그인 토큰으로 Cloudflare API 조회)
async function listRemote() {
  const token = await getToken();
  const map = new Map();
  let cursor = '';
  do {
    const url = `https://api.cloudflare.com/client/v4/accounts/${cfg.accountId}/r2/buckets/${cfg.bucket}/objects`
      + `?per_page=1000${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ''}`;
    const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
    const body = await res.json();
    if (!body.success) fail(`버킷 목록 조회 실패 (${cfg.bucket}): ${JSON.stringify(body.errors)} — npx wrangler login 후 다시 시도하세요`);
    for (const o of body.result) map.set(o.key, o.size);
    cursor = body.result_info?.is_truncated ? body.result_info.cursor : '';
  } while (cursor);
  return map;
}

function getToken() {
  return new Promise((resolve) => {
    const p = spawn('npx', ['wrangler', 'auth', 'token', '--json'], { cwd: ROOT, stdio: ['ignore', 'pipe', 'ignore'] });
    let out = '';
    p.stdout.on('data', (d) => (out += d));
    p.on('close', () => {
      try {
        const j = JSON.parse(out.slice(out.indexOf('{')));
        resolve(j.token ?? j.apiToken ?? j.value ?? fail('wrangler 토큰 형식을 읽지 못했어요'));
      } catch {
        fail('wrangler 로그인 토큰을 가져오지 못했어요 — npx wrangler login 후 다시 시도하세요');
      }
    });
  });
}

function wrangler(args) {
  return new Promise((resolve) => {
    const p = spawn('npx', ['wrangler', ...args], {
      cwd: ROOT, stdio: 'ignore', env: { ...process.env, CLOUDFLARE_ACCOUNT_ID: cfg.accountId },
    });
    p.on('close', (code) => resolve(code === 0));
    p.on('error', () => resolve(false));
  });
}

async function runPool(items, n, fn) {
  const queue = [...items];
  await Promise.all(Array.from({ length: Math.min(n, queue.length) }, async () => {
    while (queue.length) await fn(queue.shift());
  }));
}
