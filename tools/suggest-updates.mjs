#!/usr/bin/env node
// 크게 고친 뒤 updated 를 안 적은 놀이 찾기(2026-12-25 «새로 업데이트한 것도 순위에») — npm run deploy 맨 앞에서 알리기만 한다(막지 않음).
//   이 맥의 저장소에서 «마지막 소식 다음 날부터 · 최근 14일»의 feat 커밋을 찾아 등재 주소와 잇는다.
//   배포됐는지는 모른다 — 배포본을 확인한 뒤 src/data/projects.ts 의 updated 를 적는다. 쓰기: node tools/suggest-updates.mjs
import { execFileSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'

const DEV = join(homedir(), 'Documents/dev')
if (!existsSync(DEV)) process.exit(0)
const INFRA = /^feat\((seo|stats?|usage|tools|qa|diag|deploy|gate|ci|build|verify|rooms|hub|school|users|server|net)\)/
const git = (dir, ...a) => { try { return execFileSync('git', ['-C', dir, ...a], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], timeout: 15000 }).trim() } catch { return '' } }
const src = readFileSync(new URL('../src/data/projects.ts', import.meta.url), 'utf8')
const sites = new Map()
for (const b of src.split(/^\s+slug: '/m).slice(1)) {
  const added = b.match(/added: '([^']+)'/)?.[1], url = b.match(/\burl: '([^']+)'/)?.[1]
  if (!added || !url) continue
  const news = [added.slice(0, 10), b.match(/updated: '([^']+)'/)?.[1] ?? ''].sort().at(-1)
  sites.set(new URL(url).host, { slug: b.slice(0, b.indexOf("'")), news })
}
const floor = new Date(Date.now() - 14 * 864e5).toISOString().slice(0, 10)
const seen = new Set()
for (const name of readdirSync(DEV)) {
  const dir = join(DEV, name)
  if (!existsSync(join(dir, '.git'))) continue
  const feats = git(dir, 'log', `--since=${floor}`, '--date=format:%Y-%m-%d', '--format=%ad %s').split('\n').filter((l) => /^feat[(:]/.test(l.slice(11)) && !INFRA.test(l.slice(11)))
  if (!feats.length) continue
  const n = {}
  for (const h of git(dir, 'grep', '-hoE', '[a-z0-9-]+(\\.simssijjang[a-z0-9-]*)?\\.(pages\\.dev|workers\\.dev|web\\.app)', '--', 'package.json', 'README.md', 'index.html', 'CLAUDE.md', 'tools/*deploy*', 'scripts/*deploy*', '*.toml', 'wrangler*').split('\n')) if (sites.has(h)) n[h] = (n[h] ?? 0) + 1
  const host = Object.keys(n).sort((a, b) => n[b] - n[a])[0]
  const site = sites.get(host)
  if (!site || seen.has(site.slug)) continue
  const later = feats.filter((l) => l.slice(0, 10) > site.news)
  if (!later.length) continue
  seen.add(site.slug)
  console.log(`🆕 ${site.slug} — 마지막 소식 ${site.news} 뒤 고침 ${later.length}건: ${later[0].slice(0, 110)}`)
}
console.log(seen.size ? `↑ 배포본에서 확인되면 projects.ts 에 updated 를 적는다(목록 앞·순위 줄 3칸마다)` : '✅ updated 를 빠뜨린 놀이 없음')
