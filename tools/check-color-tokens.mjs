// 소스에 쓴 색 class 가 빌드 CSS 에 실제로 있는가 — text-bg 처럼 없는 토큰은 조용히 무시돼 글자가 바탕색에 묻힌다
// (2026-12-19 언어판 «Play» 단추·TierCode «넣기» 글자가 안 보였다). 대상 = fg·bg·card·line 계열 토큰 낱말만.
import { readFileSync, readdirSync, statSync } from 'node:fs'
import path from 'node:path'
const walk = (d) => readdirSync(d).flatMap((f) => { const p = path.join(d, f); return statSync(p).isDirectory() ? walk(p) : [p] })
const css = walk('out/_next').filter((f) => f.endsWith('.css')).map((f) => readFileSync(f, 'utf8')).join('')
const used = new Set()
for (const f of walk('src').filter((f) => /\.(tsx|ts)$/.test(f))) {
  for (const m of readFileSync(f, 'utf8').matchAll(/(?<![\w-])((?:text|bg|border)-(?:bg|fg|card|line|muted-fg))(?![\w-])/g)) used.add(`${m[1]}\t${f}`)
}
let bad = 0
for (const u of used) {
  const [cls, f] = u.split('\t')
  if (!new RegExp(`\\.${cls}(?![\\w-])`).test(css)) { console.error(`FAIL ${f}: «${cls}» 는 빌드 CSS 에 없다 — 글자·바탕이 안 칠해진다`); bad++ }
}
console.log(`check-color-tokens: ${bad ? 'FAIL' : 'PASS'} used=${used.size} bad=${bad}`)
process.exit(bad ? 1 : 0)
