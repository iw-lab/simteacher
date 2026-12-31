// 페이지마다 제목·설명이 달라야 한다 — 「use client」 페이지가 metadata 를 못 내보내 홈 것을 물려받으면
// 구글이 중복으로 묶고 글이 가장 긴 페이지(포트폴리오)를 «선행쌤» 대표로 띄웠다(2026-10-24 사용자 검색 실측).
//   node tools/check-seo-unique.mjs [out]   (postbuild · 겹치면 rc 1)
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs'
import { join } from 'node:path'

// canonical·og:url 이 가리켜야 하는 주소 = 검색 대표(web.app · 2026-12-31 src/lib/siteUrl.ts). 옛 .com 문만 자기 주소
const SITE = process.env.NEXT_PUBLIC_COM_DOOR === '1' ? (process.env.NEXT_PUBLIC_SITE_URL || '').replace(/\/$/, '') : 'https://sunhaengssam.web.app'

const OUT = process.argv[2] || 'out'
if (!existsSync(OUT)) { console.error(`check-seo-unique: ${OUT}/ 없음`); process.exit(1) }
const SKIP = /^(404|_not-found|admin|jinhwa)(\/|$)/ // 검색에 안 내보내는 쪽·따로 사는 게임
const pages = []
const walk = (d) => { for (const f of readdirSync(d)) { const p = join(d, f); if (statSync(p).isDirectory()) { if (f !== '_next') walk(p) } else if (f === 'index.html') pages.push(p) } }
walk(OUT)
const seen = { title: new Map(), description: new Map(), 'og:title': new Map() }
let bad = 0
for (const p of pages) {
  const rel = p.slice(OUT.length + 1).replace(/index\.html$/, '')
  if (SKIP.test(rel)) continue
  const h = readFileSync(p, 'utf8')
  const title = (h.match(/<title>([^<]*)<\/title>/) || [])[1]
  const description = (h.match(/<meta name="description" content="([^"]*)"/) || [])[1]
  // og:url·canonical 은 자기 주소여야 한다 — 하위 페이지 og:url 이 홈을 가리키면 구글이 홈과 한 묶음으로 본다
  const want = `${SITE}/${rel}`
  for (const [k, re] of [['og:url', /<meta property="og:url" content="([^"]*)"/], ['canonical', /<link rel="canonical" href="([^"]*)"/]]) {
    const v = (h.match(re) || [])[1]
    if (v !== want) { console.error(`FAIL /${rel} ${k}=${v} (기대 ${want})`); bad++ }
  }
  // og:title 도 — 레이아웃이 홈 og:title 을 하위 페이지 전부에 물려 «문의»가 대표로 떴다(2026-10-30). 없으면 <title> 을 쓰니 없어도 된다
  const og = (h.match(/<meta property="og:title" content="([^"]*)"/) || [])[1]
  if (og) { if (seen['og:title'].has(og)) { console.error(`FAIL /${rel} og:title 이 /${seen['og:title'].get(og)} 와 같다: ${og}`); bad++ } else seen['og:title'].set(og, rel) }
  for (const [k, v] of Object.entries({ title, description })) {
    if (!v) { console.error(`FAIL /${rel} ${k} 없음`); bad++; continue }
    if (seen[k].has(v)) { console.error(`FAIL /${rel} ${k} 가 /${seen[k].get(v)} 와 같다: ${v}`); bad++ } else seen[k].set(v, rel)
  }
}
console.log(`check-seo-unique: ${bad ? 'FAIL' : 'PASS'} pages=${seen.title.size} dup=${bad}`)
process.exit(bad ? 1 : 0)
