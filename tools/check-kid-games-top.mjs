#!/usr/bin/env node
// «학생이 만든 놀이»(와일플레이) 칸이 고르기 카드 바로 밑에 있다 — 2026-12-09 사용자 «인기 순위 바로 아래에 · 너무 안 보인다»
//   (전엔 긴 게임 목록 맨 아래 → 스크롤 끝까지 가야 보였다)
//   넓은 화면 1600·1366 = 고르기 카드 밑 80px 안에서 시작 · 놀이 모두 보기보다 위 · 첫 화면 안에서 시작(2027-01-02 새 첫 화면 기준)
//   폰 390 = 게임 목록보다 위(실시간 방은 그 위 — 🔒 check-live-rooms) · 가로 스크롤 없음
//   와일플레이 전시를 못 읽으면 칸째 숨으므로 «칸 없음»은 실패로 친다(그날 원인부터 본다).
// 쓰기: node tools/check-kid-games-top.mjs <선행쌤 주소>   (종료코드 0 통과 · 1 실패)
import { createRequire } from 'node:module'
import os from 'node:os'
const puppeteer = createRequire(os.homedir() + '/.claude/skills/game-builder/')('puppeteer')
const base = (process.argv[2] || 'http://localhost:4177/').replace(/\/$/, '')
const fails = []
const b = await puppeteer.launch({ headless: 'new', timeout: 240000 })
try {
  for (const [w, h] of [[1600, 950], [1366, 768], [390, 844]]) {
    const ctx = await b.createBrowserContext(), p = await ctx.newPage()   // 폭마다 처음 온 기기로(보기 기억이 안 섞이게)
    await p.setViewport({ width: w, height: h, isMobile: w < 500 })
    await p.goto(base + '/', { waitUntil: 'networkidle2', timeout: 60000 })
    await p.waitForSelector('[data-testid=kid-games]', { timeout: 15000 }).catch(() => {})
    const r = await p.evaluate(() => {
      const box = (el) => (el ? (({ top, bottom }) => ({ top: Math.round(top + scrollY), bottom: Math.round(bottom + scrollY) }))(el.getBoundingClientRect()) : null)
      return {
        popular: box(document.querySelector('[data-testid=student-picks]')),
        kid: box(document.querySelector('[data-testid=kid-games]')),
        catalog: box(document.getElementById('learning-sites')),
        overflowX: document.documentElement.scrollWidth > innerWidth + 1,
      }
    })
    const tag = `${w}px`
    console.log(tag, JSON.stringify(r))
    if (!r.popular) { fails.push(`${tag}: 고르기 카드를 못 찾았다`); continue }
    if (!r.kid) { fails.push(`${tag}: «학생이 만든 놀이» 칸이 없다(와일플레이 /api/showcase 확인)`); continue }
    if (r.catalog && r.kid.top > r.catalog.top) fails.push(`${tag}: 학생 게임 칸(${r.kid.top})이 게임 목록(${r.catalog.top})보다 아래다`)
    if (w >= 1280) {
      const gap = r.kid.top - r.popular.bottom
      if (gap < 0 || gap > 80) fails.push(`${tag}: 고르기 카드 밑과 학생 놀이 칸 사이가 ${gap}px(0~80 이어야 바로 밑)`)
      if (r.kid.top > h) fails.push(`${tag}: 학생 게임 칸이 첫 화면(${h}px) 밖 ${r.kid.top}px 에서 시작한다`)
    }
    if (r.overflowX) fails.push(`${tag}: 가로 스크롤이 생겼다`)
    // 선생님 화면에서도 사라지지 않는다
    await p.click('[data-testid=view-teacher]')
    if (!(await p.$eval('[data-testid=kid-games]', (e) => e.getBoundingClientRect().height > 60))) fails.push(`${tag}: 선생님 화면에서 학생이 만든 놀이가 사라졌다`)
    await ctx.close()
  }
} finally {
  await b.close()
}
console.log(fails.length ? `FAIL\n- ${fails.join('\n- ')}` : 'PASS')
process.exit(fails.length ? 1 : 0)
