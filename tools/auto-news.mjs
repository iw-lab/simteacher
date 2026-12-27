#!/usr/bin/env node
// 새 소식 자동 적기(2026-12-27 사용자 «선행쌤에 새소식으로 안 뜨지? 다른 게임도 · 자동으로 업데이트되게») — npm run deploy 맨 앞에서 돈다.
//   ① 이 맥의 저장소에서 «마지막 소식 뒤»의 feat 커밋을 찾아 등재 주소와 잇는다.
//   ② 그 고침이 «배포까지 됐나»를 직접 본다 — 이 맥 빌드(dist·out·build)의 해시 붙은 파일 이름이 지금 배포본 HTML 에 있고, 그 빌드가 커밋보다 늦으면 배포됨.
//   ③ 배포된 것만 src/data/projects.ts 의 updated 를 그 날짜로 적는다. 확인 못 한 것은 알리기만 한다(거짓 «새 소식» 금지).
//   쓰기: node tools/auto-news.mjs [--dry] [--commit] [--only <저장소 폴더>] · 시험: --selftest
import { execFileSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync, realpathSync, statSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const INFRA = /^feat\((seo|stats?|usage|tools|qa|diag|deploy|gate|ci|build|verify|rooms|hub|school|users|server|net)\)/
const FILE = new URL('../src/data/projects.ts', import.meta.url)

/** 빌드가 남기는 해시 붙은 파일 이름들 */
export const hashed = (html) => [...new Set([...html.matchAll(/[\w.-]*[-.](?=[\w-]*\d)[A-Za-z0-9_-]{8,}\.(?:js|css|mjs)/g)].map((m) => m[0]))]
/** 배포됐나 — 이 맥 빌드의 이름이 배포본에 있고 빌드가 커밋(초)보다 늦다 */
export const deployed = (localHtml, builtAt, liveHtml, commitAt) => builtAt >= commitAt && hashed(localHtml).some((n) => liveHtml.includes(n))
/** 그 slug 묶음에 updated 를 적는다(없으면 added 다음 줄에) */
export function setUpdated(src, slug, day) {
  const at = src.search(new RegExp(`^\\s+slug: '${slug}',$`, 'm'))
  if (at < 0) return src
  const from = src.indexOf(`slug: '${slug}',`, at) + slug.length + 9   // 제 slug 줄을 지나서부터 다음 묶음을 찾는다
  const next = src.slice(from).search(/^\s+slug: '/m)
  const end = next < 0 ? src.length : from + next
  let b = src.slice(at, end)
  b = /^\s+updated: '[^']*',$/m.test(b) ? b.replace(/^(\s+updated: ')[^']*(',)$/m, `$1${day}$2`) : b.replace(/^(\s+)added: '[^']*',$/m, (l, sp) => `${l}\n${sp.replace(/\n/g, '')}updated: '${day}',`)
  return src.slice(0, at) + b + src.slice(end)
}

if (process.argv.includes('--selftest')) {
  const s = "  {\n    slug: 'a',\n    added: '2026-01-01T00:00',\n    name: 'A',\n  },\n  {\n    slug: 'b',\n    added: '2026-01-01T00:00',\n    updated: '2026-02-01',\n  },\n"
  const one = setUpdated(s, 'a', '2026-03-01'), two = setUpdated(s, 'b', '2026-03-01')
  const h = '<script src="/assets/index-Bx81kQ2z.js"></script>'
  const bad = [
    [one.includes("added: '2026-01-01T00:00',\n    updated: '2026-03-01',\n    name: 'A'"), '없던 줄 더하기'],
    [one.includes("updated: '2026-02-01'"), '남의 줄은 그대로'],
    [two.includes("updated: '2026-03-01'") && !two.includes('2026-02-01'), '있던 줄 바꾸기'],
    [deployed(h, 20, h, 10), '배포됨'], [!deployed(h, 5, h, 10), '커밋 전 빌드는 아님'], [!deployed(h, 20, '<script src="/assets/index-Zz91kQ2z.js">', 10), '배포본이 다르면 아님'],
  ].filter(([ok]) => !ok).map(([, n]) => n)
  console.log(bad.length ? `❌ auto-news selftest: ${bad.join(' · ')}` : '✅ auto-news selftest 6칸')
  process.exit(bad.length ? 1 : 0)
}

const DEV = join(homedir(), 'Documents/dev')
if (!existsSync(DEV)) process.exit(0)
const dry = process.argv.includes('--dry'), oi = process.argv.indexOf('--only'), only = oi > 0 ? realpathSync(process.argv[oi + 1]) : ''
const git = (dir, ...a) => { try { return execFileSync('git', ['-C', dir, ...a], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], timeout: a[0] === 'push' || a[0] === 'commit' ? 180000 : 15000 }).trim() } catch { return '' } }
let src = readFileSync(FILE, 'utf8')
const sites = new Map()
for (const b of src.split(/^\s+slug: '/m).slice(1)) {
  const added = b.match(/added: '([^']+)'/)?.[1], url = b.match(/\burl: '([^']+)'/)?.[1]
  if (!added || !url) continue
  sites.set(new URL(url).host, { slug: b.slice(0, b.indexOf("'")), url, news: [added.slice(0, 10), b.match(/updated: '([^']+)'/)?.[1] ?? ''].sort().at(-1) })
}
const floor = new Date(Date.now() - 14 * 864e5).toISOString().slice(0, 10)
const best = new Map()
/** ship.sh 가 배포·실측을 찍은 때 — 주소별 */
const shipped = new Map(), SHIP = join(homedir(), '.claude/state/ship')
if (existsSync(SHIP)) for (const f of readdirSync(SHIP).filter((x) => x.endsWith('.json'))) try {
  const st = JSON.parse(readFileSync(join(SHIP, f), 'utf8')).stages, h = new URL(st.deploy.arg).host
  shipped.set(h, [...(shipped.get(h) ?? []), st.deploy.ts, ...(st.live ? [st.live.ts] : [])])
} catch { /* 배포 전이거나 주소가 없다 */ }
for (const name of readdirSync(DEV)) {
  const dir = join(DEV, name)
  if (!existsSync(join(dir, '.git')) || (only && realpathSync(dir) !== only)) continue
  const feats = git(dir, 'log', `--since=${floor}`, '--date=format:%Y-%m-%d', '--format=%ct %ad %H %s').split('\n')
    .map((l) => l.match(/^(\d+) (\S+) (\S+) (.*)$/)).filter((m) => m && /^feat[(:!]/.test(m[4]) && !INFRA.test(m[4])).map((m) => ({ at: +m[1], day: m[2], sha: m[3], msg: m[4] }))
  if (!feats.length) continue
  const n = {}
  for (const h of git(dir, 'grep', '-hoE', '[a-z0-9-]+(\\.simssijjang[a-z0-9-]*)?\\.(pages\\.dev|workers\\.dev|web\\.app)', '--', 'package.json', 'README.md', 'index.html', 'CLAUDE.md', 'tools/*deploy*', 'scripts/*deploy*', '*.toml', 'wrangler*').split('\n')) if (sites.has(h)) n[h] = (n[h] ?? 0) + 1
  const site = sites.get(Object.keys(n).sort((a, b) => n[b] - n[a])[0])
  const later = site ? feats.filter((f) => f.day > site.news) : []
  if (!later.length) continue
  let live = ''
  try { live = await (await fetch(site.url, { signal: AbortSignal.timeout(15000) })).text() } catch { /* 못 읽으면 확인 못 함 */ }
  let hit = null
  // 둘째 증거 = 배포본 실측 기록 — live-all·ship 이 그 주소를 잰 시각이 커밋보다 늦으면 배포됨(파일 이름에 해시가 없는 앱)
  const proofs = [...['docs/live-check.log', 'docs/LIVE.log'].map((p) => join(dir, p)).filter((f) => existsSync(f) && readFileSync(f, 'utf8').includes(new URL(site.url).host)).map((f) => statSync(f).mtimeMs / 1000), ...(shipped.get(new URL(site.url).host) ?? [])]
  for (const t of proofs) { const ok = later.filter((c) => c.at <= t).sort((a, b) => b.at - a.at)[0]; if (ok && (!hit || ok.at > hit.at)) hit = ok }
  for (const d of ['dist', 'out', 'build', 'client/dist', 'web/dist', 'public']) {
    const f = join(dir, d, 'index.html')
    if (!existsSync(f)) continue
    const built = statSync(f).mtimeMs / 1000, html = readFileSync(f, 'utf8')
    const ok = later.filter((c) => deployed(html, built, live, c.at)).sort((a, b) => b.at - a.at)[0]
    if (ok && (!hit || ok.at > hit.at)) hit = ok
  }
  // 셋째 증거 = 고친 파일 그 자체 — 소스를 그대로 올리는 앱은 커밋이 바꾼 js·css 가 배포본과 글자까지 같으면 배포됨
  if (!hit) for (const c of later) {
    const files = git(dir, 'show', '--name-only', '--format=', c.sha, '--').split('\n').filter((p) => /\.(js|mjs|css)$/.test(p) && !/(^|\/)(tools|tests?|scripts|server|worker|functions)\//.test(p)).slice(0, 6)
    for (const p of files) {
      const want = [git(dir, 'show', `HEAD:./${p}`), git(dir, 'show', `${c.sha}:./${p}`)].filter(Boolean), before = git(dir, 'show', `${c.sha}~1:./${p}`)
      try {
        const got = (await (await fetch(new URL(p.replace(/^(public|client|www|web|src)\//, ''), site.url), { signal: AbortSignal.timeout(15000) })).text()).trim()
        if (want.includes(got) && got !== before) { hit = c; break }
      } catch { /* 다음 파일 */ }
    }
    if (hit) break
  }
  const old = best.get(site.slug)
  if (!old || (hit && (!old.hit || hit.at > old.hit.at))) best.set(site.slug, { hit, site, later })
}
let wrote = 0
for (const [slug, { hit, site, later }] of best) {
  if (hit) { src = setUpdated(src, slug, hit.day); wrote++; console.log(`🆕 ${slug} ${site.news} → ${hit.day} · ${hit.msg.slice(0, 80)}`) }
  else console.log(`❔ ${slug} — 고침 ${later.length}건 있으나 배포됐는지 확인 못 함: ${later[0].msg.slice(0, 70)}`)
}
const root = fileURLToPath(new URL('..', import.meta.url)), rel = 'src/data/projects.ts'
const mine = git(root, 'status', '--porcelain', '--', rel) === ''   // 남이 고치는 중인 파일은 대신 커밋하지 않는다
if (wrote && !dry) {
  writeFileSync(FILE, src)
  if (process.argv.includes('--commit') && mine) {
    git(root, 'add', '--', rel); git(root, 'commit', '-q', '-m', `feat(news): 새 소식 날짜 자동 — ${[...best].filter(([, b]) => b.hit).map(([s]) => s).slice(0, 6).join(' · ')}${wrote > 6 ? ` 등 ${wrote}곳` : ''}`, '--', rel); git(root, 'push', '-q')
    if (git(root, 'log', '--oneline', '@{u}..HEAD')) console.log('⚠️ 푸시가 안 됐다 — git push')
    console.log(`   커밋 ${git(root, 'log', '-1', '--format=%h %s').slice(0, 100)}`)
  }
}
console.log(wrote ? `✅ 새 소식 ${wrote}곳${dry ? ' (적지 않음)' : ' 적음 — src/data/projects.ts 커밋'}` : '✅ 새로 적을 소식 없음')
