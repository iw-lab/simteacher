#!/usr/bin/env node
// 첫 화면 글씨 최소·한 줄(2026-10-23 «첫화면 글씨좀 최소화 · 최대한 한줄로») — 폰 폭 390px 에서
//   머리글 이름·온라인 방 제목·«요즘 인기» 제목이 각각 한 줄이고 화면 밖으로 넘치지 않는다 · 첫 화면(스크롤 전) 글자가 적다(2027-01-02 새 첫 화면 기준) · «새 창에서 열립니다» 같은 안내 문장이 없다
// 쓰기: node tools/check-home-oneline.mjs <주소>   (종료코드 0 통과 · 1 실패)
import { createRequire } from 'node:module'
import os from 'node:os'
const puppeteer = createRequire(os.homedir() + '/.claude/skills/game-builder/')('puppeteer')
const base = (process.argv[2] || 'http://localhost:4177/').replace(/\/$/, '')
const b = await puppeteer.launch({ headless: 'new', timeout: 240000 })
const p = await b.newPage()
await p.setViewport({ width: 390, height: 844, deviceScaleFactor: 1, isMobile: true })
await p.goto(base + '/', { waitUntil: 'networkidle2' })
await new Promise((r) => setTimeout(r, 2000))
const r = await p.evaluate(() => {
  const line = (el) => {
    if (!el) return null
    const lh = parseFloat(getComputedStyle(el).lineHeight) || parseFloat(getComputedStyle(el).fontSize) * 1.5
    const rc = el.getBoundingClientRect()
    return { lines: Math.round(rc.height / lh), right: Math.round(rc.right), text: el.textContent.trim().slice(0, 40) }
  }
  const h2s = [...document.querySelectorAll('h2')]
  return {
    vw: innerWidth,
    brand: line(document.querySelector('header a span') || document.querySelector('header a')),
    rooms: line(document.getElementById('live-rooms-title')),
    catalog: line(document.getElementById('picks-title')),
    // 스크롤 전 화면에 실제로 보이는 글자 수(찾기 안내말·알림 빼고)
    chars: (() => { let n = 0; const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); while (w.nextNode()) { const t = w.currentNode, e = t.parentElement; if (!e || e.closest('script,style,[data-testid=preview-note]') || !t.textContent.trim()) continue; const g = document.createRange(); g.selectNodeContents(t); const q = g.getBoundingClientRect(); if (q.width > 2 && q.height > 2 && q.top < innerHeight && q.bottom > 0 && q.left < innerWidth) n += t.textContent.trim().length } return n })(),
    wordy: /새 창에서 열립니다|Learning Games|눌러서 바로 쓰세요/.test(document.body.innerText),
  }
})
await b.close()
const fails = []
for (const k of ['brand', 'rooms', 'catalog']) {
  const x = r[k]
  console.log(k, JSON.stringify(x))
  if (!x) { fails.push(`${k} 를 못 찾았다`); continue }
  if (x.lines > 1) fails.push(`${k} 가 ${x.lines}줄이다`)
  if (x.right > r.vw) fails.push(`${k} 가 화면 밖(${x.right}px > ${r.vw}px)으로 넘친다`)
}
console.log('첫 화면 글자', r.chars)
// 180 → 220: 사용자가 방문 숫자를 늘 보이게, 급식을 맨 위로, 카드 밑에 누적을 적게 했다(2027-01-02 실측 198) → 300: 다음 판은 폰 세 칸과 종류 단추 열 개(실측 284)
if (r.chars > 300) fails.push(`첫 화면 글자가 ${r.chars}자(300자까지)`)
if (r.wordy) fails.push('안내 문장(새 창에서 열립니다 등)이 남아 있다')
console.log(fails.length ? `FAIL\n- ${fails.join('\n- ')}` : 'PASS')
process.exit(fails.length ? 1 : 0)
