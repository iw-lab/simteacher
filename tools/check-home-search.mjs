#!/usr/bin/env node
// 첫 화면 찾기 실측(2026-12-23 사용자 «검색이 잘 안 보이고 · 축구라고 치면 축구 게임이 검색되게»)
//   ① 찾기 칸이 스크롤 없이 첫 화면 위쪽(넓은 화면 260px · 폰 300px 안)에 44px 로 ② «축구 게임» → 첫 결과 골든 휘슬 · 결과가 화면 안 ③ «피구» → 우리 놀이가 먼저(빈손 아님) · 학생이 만든 놀이 제목으로도 찾아진다
//   ④ 찾기 칸은 하나뿐 · 넓은 화면은 한참 내려가도 머리글에 그대로, 폰은 «더 보기 › 찾기»로 펴진다 ⑤ 다른 쪽에서도 그 자리에서 찾는다 · /#find → 커서 ⑥ 폰 머리말이 안 겹친다 · 옆으로 안 넘친다(2027-01-02 새 머리글 기준)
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
    const d = await find('피구'); ok(d.keys[0] === 'online-dodgeball', `${w}: «피구» → ${d.keys[0]} 등 ${d.keys.length}곳`)
    // 전에는 «피구 4곳 이상»을 봤는데 학생 작품 목록이 바뀌면 저절로 빨개졌다(2027-01-02 진짜 사이트에서도 2곳) → 지금 떠 있는 학생 작품 하나를 골라 그 제목으로 찾는다
    const kid = await p.$eval('[data-kid-game]', (e) => ({ id: e.dataset.kidGame, title: e.querySelector('.truncate').textContent.trim() })).catch(() => null)
    if (!kid) console.log(`   ${w}: 떠 있는 학생 작품 없음 — 이 항 생략`)
    else { await p.keyboard.press('Escape'); const k = await find(kid.title); ok(k.keys.includes(kid.id), `${w}: 학생이 만든 놀이 제목으로 찾기 → ${k.keys.length}곳`) }
    ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${w}: 옆으로 안 넘친다`)
    ok((await p.$$('input[type=search]')).length === 1, `${w}: 찾기 칸은 하나`)
    await p.click(S, { count: 3 }); await p.keyboard.press('Backspace'); await p.keyboard.press('Escape'); await p.evaluate(() => scrollTo({ top: 2500, behavior: 'instant' })); await new Promise((r) => setTimeout(r, 400))
    if (w >= 640) ok(await p.$eval(S, (e) => { const r = e.getBoundingClientRect(); return r.top >= 0 && r.bottom < 80 }), `${w}: 내려가도 찾기 칸이 머리글에`)
    else {
      await p.click('[data-testid=menu-more]'); await p.click('[data-testid=menu-find]')
      ok(await p.waitForFunction((s) => { const e = document.querySelector(s); return document.activeElement === e && e.getBoundingClientRect().height >= 44 }, { timeout: 8000 }, S).then(() => true, () => false), `${w}: 더 보기 › 찾기 → 칸이 펴지고 커서`)
      const gap = await p.evaluate(() => { const q = ['header a', '[data-testid=view-teacher]', '[data-testid=view-student]', '[data-testid=menu-more]'].map((x) => document.querySelector(x).getBoundingClientRect()); return Math.min(...q.slice(1).map((r, i) => r.left - q[i].right), innerWidth - q[3].right) })
      ok(gap >= 0 || w >= 640, `${w}: 머리말 이름·단추·줄 세 개 사이 가장 좁은 곳 ${Math.round(gap)}px`)
    }
    await p.close()
  }
  const p = await b.newPage(); await p.setViewport({ width: 1600, height: 950 })
  await p.goto(url + 'tools/', { waitUntil: 'networkidle2', timeout: 60000 }); await p.type(S, '축구')
  ok(await p.waitForSelector('[data-found=golden-whistle]', { timeout: 15000 }).then(() => true, () => false), '수업 도구 쪽에서도 그 자리에서 찾는다')
  await p.goto('about:blank'); await p.goto(url + '#find', { waitUntil: 'networkidle2', timeout: 60000 })
  ok(await p.waitForFunction((s) => document.activeElement === document.querySelector(s), { timeout: 15000 }, S).then(() => true, () => false), '/#find → 찾기 칸에 커서')
} finally { await b.close() }
console.log(fails.length ? `FAIL ${fails.length}` : 'PASS')
process.exit(fails.length ? 1 : 0)
