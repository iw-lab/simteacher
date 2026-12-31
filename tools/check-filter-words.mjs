// 학교 망 필터 분류어 검사 — 빌드 뒤(postbuild).
// 학교 망 필터가 ssamzip.com 을 막았다(2026-10-26). 필터는 사이트를 제목·설명으로 분류하는데 제목이 «학습 게임·사이트 모음»이었다
// (사용자 «이름에 학습 게임 이런 게 들어가서 그런 거 아닐까 — 교실 놀이로»). 모든 페이지의 <title>·description·og·키워드·메뉴에 «게임» 금지.
//   node tools/check-filter-words.mjs [out 폴더]
import { readFileSync, readdirSync, statSync } from 'node:fs'
import path from 'node:path'
const OUT = process.argv[2] || 'out'
// 해외 언어판(/en/ 등 · 2026-12-19)도 같은 필터에 걸린다 — 일·중·서·베 «게임» 낱말까지
const WORDS = /게임|game|ゲーム|游戏|遊戲|juego|trò chơi/i
const pages = []
const walk = (d) => { for (const f of readdirSync(d)) { const p = path.join(d, f); if (statSync(p).isDirectory()) walk(p); else if (f === 'index.html') pages.push(p) } }
walk(OUT)
let bad = 0
// 블로그 글 하나하나(blog/<글>/)는 글쓴이의 글이라 뺀다 — 사이트 자체(첫 화면·메뉴 페이지·블로그 목록)만 본다
for (const p of pages.filter((p) => !/^blog\/[^/]+\/index\.html$/.test(path.relative(OUT, p)))) {
  const h = readFileSync(p, 'utf8')
  const meta = [...h.matchAll(/<title>([^<]*)<\/title>|<meta (?:name|property)="(?:description|og:title|og:description|twitter:title|twitter:description|keywords)" content="([^"]*)"/g)].map((m) => m[1] ?? m[2])
  const nav = (h.match(/<nav[^>]*>[\s\S]*?<\/nav>/g) || []).map((n) => n.replace(/<[^>]+>/g, ' '))
  for (const t of [...meta, ...nav]) if (WORDS.test(t)) { console.error(`FAIL ${path.relative(OUT, p)}: «${t.trim().replace(/\s+/g, ' ').slice(0, 80)}» — 제목·설명·메뉴에 «게임»(학교 망이 게임 사이트로 분류해 막는다 · «교실 놀이»로)`); bad++ }
}
// 🔴 제목·설명·메뉴만 보면 **분류기가 실제로 읽는 본문**을 못 본다.
//    2026-10-28 실측: 게이트는 초록인데 첫 화면 본문에 «게임»이 8곳 남아 있었다
//    (어제 「게이트가 훑는 범위」와 같은 결함). 첫 화면 본문도 본다.
//    🔸 사이트 하나하나의 «소개 글»(카드 설명)은 글쓴이의 문장이라 빼고,
//       화면 틀에 해당하는 글(제목·안내문·갈래 이름)만 본다 — data-blurb 로 표시한다.
{
  const h = readFileSync(path.join(OUT, 'index.html'), 'utf8')
  let b = h.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, '')
  b = b.replace(/<[^>]*data-blurb[^>]*>[\s\S]*?<\/[a-z]+>/g, ' ')   // 소개 글은 뺀다
  const text = b.replace(/<[^>]+>/g, ' ').replace(/&[a-z]+;/g, ' ')
  for (const m of text.matchAll(/.{0,18}(게임|game).{0,18}/gi)) {
    console.error(`FAIL index.html 본문: «${m[0].replace(/\s+/g, ' ').trim()}» — 첫 화면 틀 글자에 «게임»(«놀이»로)`)
    bad++
  }
}

// 소개·모아 보기 쪽(/guide/ · /topic/ · 2026-12-31)은 본문 전체에 «게임»이 없어야 한다 — 새로 검색에 내보내는 쪽이라 분류기가 그대로 읽는다(lib/plain.ts 가 바꾼다)
for (const p of pages.filter((p) => /^(guide|topic)\//.test(path.relative(OUT, p)))) {
  const m = readFileSync(p, 'utf8').match(/<main[\s\S]*?<\/main>/)
  if (!m) { console.error(`FAIL ${path.relative(OUT, p)}: <main> 없음`); bad++; continue }
  const text = m[0].replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, '').replace(/<[^>]+>/g, ' ')
  const hit = text.match(/.{0,18}(게임|game).{0,18}/i)
  if (hit) { console.error(`FAIL ${path.relative(OUT, p)} 본문: «${hit[0].replace(/\s+/g, ' ').trim()}»`); bad++ }
}

// 첫 화면 검색 설명 맨 앞에 두 문 주소(학교 와이파이가 ssamzip.com 을 막을 때 검색 화면에서 바로 보이게 · 2026-10-26)
{ const h = readFileSync(path.join(OUT, 'index.html'), 'utf8'); const d = (h.match(/<meta name="description" content="([^"]*)"/) || [])[1] || ''
  // 2026-12-31 검색 대표가 된 web.app 자신은 «선행쌤»으로 시작한다(자기 주소로 오라는 말은 군말)
  if (process.env.NEXT_PUBLIC_SITE_URL === 'https://sunhaengssam.web.app') { if (!/^선행쌤/.test(d)) { console.error(`FAIL index.html web.app 검색 설명이 «선행쌤»으로 시작하지 않는다: «${d.slice(0, 60)}»`); bad++ } }
  else if (!/^학교 와이파이에서 안 열리면 sunhaengssam\.web\.app/.test(d)) { console.error(`FAIL index.html 검색 설명이 «학교 와이파이에서 안 열리면 sunhaengssam.web.app» 으로 시작하지 않는다: «${d.slice(0, 60)}»`); bad++ } }
console.log(`check-filter-words: ${bad ? 'FAIL' : 'PASS'} pages=${pages.length} bad=${bad}`)
process.exit(bad ? 1 : 0)
