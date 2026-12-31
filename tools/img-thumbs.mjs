// 카드용 작은 그림 — 첫 화면 카드는 화면에 40~380px 로 보이는데 원본(1200×750, 150~260KB)을 그대로 받았다.
//   2026-11-08 «파이어베이스 쓸데없는 요금 몇천원»: Hosting 전송 24GB/30일(₩3,182) — 새 방문자 1명이 첫 1분에 그림 72장 9MB.
//   x.webp → x.thumb.webp(폭 640 · 품질 72). 같은 폴더라 img-versions 가 해시를 붙인다. 원본은 포트폴리오 상세에 그대로 쓴다.
//   node tools/img-thumbs.mjs          → 없거나 원본보다 오래된 것만 만든다(prebuild)
//   node tools/img-thumbs.mjs --check  → 원본마다 작은 그림이 있고 원본보다 작아야 통과(rc 1)
import sharp from 'sharp'
import { readdirSync, readFileSync, statSync, existsSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { join } from 'node:path'
import { execFileSync } from 'node:child_process'
const DIR = 'public/images/portfolio', W = 640, Q = 72
const srcs = readdirSync(DIR).filter((f) => /\.(webp|png|jpe?g)$/.test(f) && !f.includes('.thumb.'))
// 🔒 카드 그림 = 제목 글자가 든 그림(2026-12-29 «왜 썸네일에 문구가 없어?» · 2026-12-31 «테니스 대결 왜 그냥 게임화면이네» — 이름을 바꾸며 그림을 화면 캡처로 덮었다)
//    모든 카드: 이름이나 그림이 바뀌면 눈으로 보고 다시 기록해야 빌드가 된다. 넣기·기록 = tools/thumb-title.py
{ const T = JSON.parse(readFileSync('src/data/thumbTitles.json', 'utf8')), P = readFileSync(process.env.PROJECTS || 'src/data/projects.ts', 'utf8'), bad = []; let n = 0
  for (const b of P.split(/(?=\n\s+slug: ')/).slice(1)) {
    const g = (k) => b.match(new RegExp(`\\n\\s+${k}: '([^']+)'`))?.[1], slug = g('slug'), name = g('name') ?? '', image = g('image'), t = T[slug]; n++
    const sha = image && existsSync('public' + image) ? createHash('sha1').update(readFileSync('public' + image)).digest('hex').slice(0, 10) : ''
    if (!t) bad.push(`${slug}(기록 없음)`)
    else if (name !== t.title && !name.startsWith(t.title + ' ')) bad.push(`${slug}(이름이 바뀜: ${t.title} → ${name})`)
    else if (sha !== t.sha) bad.push(`${slug}(그림이 바뀜)`)
  }
  if (!n) bad.push('카드를 하나도 못 읽음')
  if (bad.length) { console.error(`img-thumbs FAIL — 제목이 든 카드 그림인지 확인 안 됨: ${bad.join(', ')}\n  → python3 tools/thumb-title.py <slug> "<제목>" "<한 줄>" --src <글자 없는 그림> (이미 제목이 든 그림이면 눈으로 보고 --mark <slug> "<제목>") · 게임 화면 캡처는 쓰지 않는다`); process.exit(1) } }
const thumbOf = (f) => f.replace(/\.(webp|png|jpe?g)$/, '.thumb.webp')
if (process.argv.includes('--check')) {
  const bad = srcs.filter((f) => { const t = join(DIR, thumbOf(f)); return !existsSync(t) || statSync(t).size >= statSync(join(DIR, f)).size })
  if (bad.length) { console.error(`img-thumbs FAIL — 작은 그림 없음/원본보다 큼 ${bad.length}개: ${bad.slice(0, 8).join(', ')}`); process.exit(1) }
  console.log(`img-thumbs PASS — ${srcs.length}개`)
} else {
  // 새 worktree 는 파일 시각이 체크아웃 순서라 멀쩡한 작은 그림을 다시 굽는다 → 바이트가 달라져 그림 문(캐시 1일)과 어긋나 배포가 막혔다(2026-12-15 song-title-singer-quiz 47708→35680)
  let changed = null
  try { changed = new Set(execFileSync('git', ['status', '--porcelain', '--untracked-files=all', '--', DIR], { encoding: 'utf8' }).split('\n').filter(Boolean).map((l) => l.slice(3).trim())) } catch { changed = { has: () => true } }   /* git 없음 = 예전처럼 시각으로 */
  let made = 0
  for (const f of srcs) {
    const s = join(DIR, f), t = join(DIR, thumbOf(f))
    if (existsSync(t) && (statSync(t).mtimeMs >= statSync(s).mtimeMs || !changed.has(s))) continue   // 원본이 커밋 그대로면 커밋된 작은 그림을 쓴다
    await sharp(s).resize({ width: W, withoutEnlargement: true }).webp({ quality: Q }).toFile(t)
    made++
  }
  console.log(`img-thumbs: ${made}개 새로 만듦 · 전체 ${srcs.length}개`)
}
