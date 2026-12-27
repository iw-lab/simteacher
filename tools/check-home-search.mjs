#!/usr/bin/env node
// 첫 화면 찾기 실측(2026-12-23 사용자 «검색이 잘 안 보이고 · 축구라고 치면 축구 게임이 검색되게»)
//   ① 찾기 칸이 스크롤 없이 첫 화면 위쪽(넓은 화면 260px · 폰 300px 안)에 44px 로 ② «축구 게임» → 첫 결과 골든 휘슬 · 결과가 화면 안 ③ «피구» → 빈손이 아니다
//   ④ 한참 내려간 뒤 머리말 돋보기 → 칸에 커서 ⑤ 다른 쪽에서 /#find → 커서 ⑥ 폰 머리말이 안 겹친다 · 옆으로 안 넘친다
// 쓰기: node tools/check-home-search.mjs <선행쌤 주소>
import { createRequire } from 'node:module'
import os from 'node:os'
const puppeteer = createRequire(os.homedir() + '/.claude/skills/game-builder/')('puppeteer')
const url = (process.argv[2] || 'http://localhost:4177/').replace(/\/?$/, '/')
const S = '[data-testid=home-search]', fails = []
const ok = (c, m) => { console.log(`${c ? '✅' : '❌'} ${m}`); if (!c) fails.push(m) }
const b = await puppeteer.launch({ headless: 'new', timeout: 240000 })
try {
  for (const [w, h] of [[1600, 950], [1280, 720], [390, 844]]) {
    const p = await b.newPage()
    await p.setViewport({ width: w, height: h })
    await p.goto(url, { waitUntil: 'networkidle2', timeout: 60000 })
    const at = await p.$eval(S, (e) => { const r = e.getBoundingClientRect(); return { bottom: r.bottom, h: r.height, w: r.width } }).catch(() => null)
    ok(at && at.h >= 44 && at.bottom < (w < 500 ? 300 : 260) && at.w > 240, `${w}: 찾기 칸 자리 ${JSON.stringify(at)}`)
    if (!at) continue
    const find = async (q) => {
      await p.click(S, { count: 3 }); await p.keyboard.press('Backspace'); await p.type(S, q)
      await p.waitForSelector('[data-found]', { timeout: 8000 }).catch(() => null)
      return p.evaluate(() => { const l = [...document.querySelectorAll('[data-found]')], r = l[0]?.getBoundingClientRect(); const top = r && document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return { keys: l.map((e) => e.dataset.found), seen: !!top && l[0].contains(top) && r.bottom < innerHeight && r.right <= innerWidth } })
    }
    const f = await find('축구 게임'); ok(f.keys[0] === 'golden-whistle' && f.seen, `${w}: «축구 게임» → ${f.keys[0]} · 화면에 보임 ${f.seen}`)
    const d = await find('피구'); ok(d.keys.length > 3, `${w}: «피구» → ${d.keys.length}곳`)
    ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${w}: 옆으로 안 넘친다`)
    if (w >= 640) {
      await p.keyboard.press('Escape'); await p.evaluate(() => scrollTo(0, 2500)); await p.click('[data-testid=header-find]')
      ok(await p.waitForFunction((s) => document.activeElement === document.querySelector(s) && scrollY < 10, { timeout: 8000 }, S).then(() => true, () => false), `${w}: 머리말 돋보기 → 찾기 칸`)
    } else {
      const gap = await p.evaluate(() => { const a = document.querySelector('header a').getBoundingClientRect(), n = document.querySelector('header a').nextElementSibling; const k = [...document.querySelectorAll('header *')].filter((e) => !e.children.length && /오늘 방문/.test(e.textContent)).map((e) => e.getBoundingClientRect()).find((r) => r.width); return k ? k.left - a.right : n ? 99 : 0 })
      ok(gap >= 0, `${w}: 머리말 로고와 방문자 수 사이 ${Math.round(gap)}px`)
    }
    await p.close()
  }
  const p = await b.newPage(); await p.setViewport({ width: 1600, height: 950 })
  await p.goto(url + 'tools/', { waitUntil: 'networkidle2', timeout: 60000 }); await p.click('[data-testid=header-find]')
  ok(await p.waitForFunction((s) => location.pathname === '/' && document.activeElement === document.querySelector(s), { timeout: 15000 }, S).then(() => true, () => false), '수업 보조 도구 쪽에서 돋보기 → 첫 화면 찾기 칸')
} finally { await b.close() }
console.log(fails.length ? `FAIL ${fails.length}` : 'PASS')
process.exit(fails.length ? 1 : 0)
