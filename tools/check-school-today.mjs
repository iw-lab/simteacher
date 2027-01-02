#!/usr/bin/env node
// «우리 학교 급식» 실제 화면 — 넓은 화면·폰에서: ① 학교 안 고른 첫 화면에 찾기 칸 ② 찾아 고르면 급식이 뜬다(진짜 나이스)
//   ③ 새로고침해도 남는다 ④ 펼치면 다음 급식들 ⑤ 놀이 배너로 온 #sch=코드 가 학교를 바꾸고 주소에서 지워진다 ⑥ 나이스가 막혀도 화면이 안 깨진다 ⑦ 옆으로 안 넘친다
// 쓰기: node tools/check-school-today.mjs <선행쌤 주소> [사진 폴더]
import { createRequire } from 'node:module'
import os from 'node:os'
const puppeteer = createRequire(os.homedir() + '/.claude/skills/game-builder/')('puppeteer')
const url = (process.argv[2] || 'http://localhost:4177/').replace(/\/?$/, '/'), shots = process.argv[3]
const fails = []
const ok = (c, m) => { console.log(`${c ? '✅' : '❌'} ${m}`); if (!c) fails.push(m) }
const b = await puppeteer.launch({ headless: 'new', timeout: 240000 })
const text = (p, id) => p.$eval(`[data-testid=${id}]`, (e) => e.innerText.replace(/\s+/g, ' ')).catch(() => '')
const meal = (p) => p.waitForFunction(() => /급식 .+·/.test(document.querySelector('[data-testid=school-meal]')?.innerText || ''), { timeout: 20000 }).then(() => text(p, 'school-meal')).catch(() => '')
try {
  for (const [w, h] of [[1600, 950], [390, 844]]) {
    const ctx = await b.createBrowserContext(), p = await ctx.newPage(), errs = []
    p.on('pageerror', (e) => errs.push(e.message))
    await p.setViewport({ width: w, height: h })
    await p.goto(url, { waitUntil: 'networkidle2', timeout: 60000 })
    const top = await p.$eval('[data-testid=school-find]', (e) => e.getBoundingClientRect().bottom).catch(() => 1e9)
    // 2027-01-02 새 첫 화면: 넓은 화면은 오른쪽 칸(첫 화면 안) · 폰은 놀이·온라인 방·학생 놀이가 먼저라 그 아래(놀이 모두 보기보다는 위)
    const before = await p.evaluate(() => document.querySelector('[data-testid=school-find]').getBoundingClientRect().bottom < document.getElementById('learning-sites').getBoundingClientRect().top)
    ok(w >= 1280 ? top < h : before, `${w}: 학교 찾기 칸 자리(${Math.round(top)}px)`)
    ok(!(await p.$('[data-testid=school-meal], [data-testid=school-rank]')), `${w}: 학교를 고르기 전에는 급식·순위가 없다`)
    if (shots) await p.screenshot({ path: `${shots}/today-${w}-0.png` })
    await p.type('[data-testid=school-find]', '옥수')
    await p.waitForSelector('[data-testid=school-hit]', { timeout: 15000 })
    await p.evaluate(() => [...document.querySelectorAll('[data-testid=school-hit]')].find((x) => x.innerText.includes('서울옥수초')).click())
    const m = await meal(p); ok(!!m, `${w}: 고르면 급식 «${m.slice(0, 50)}»`)
    await p.reload({ waitUntil: 'networkidle2' }); ok(!!(await meal(p)), `${w}: 새로고침해도 남는다`)
    if (w >= 1280) ok(await p.$eval('[data-testid=school-meal]', (e) => e.getBoundingClientRect().width) > 180, `${w}: 급식 글 자리 180px+`)
    const vac = await text(p, 'school-vacation'); console.log(`   ${w}: 방학 «${vac}»`)
    await p.click('[data-testid=school-today-open]')
    ok((await p.$$('[data-testid=school-today-panel] li')).length >= 1, `${w}: 펼치면 다음 급식`)
    // 전국 친구들 투표(2026-12-18)는 펼쳤을 때만 1~3위(2027-01-02)
    const nat = await p.$eval('[data-testid=meal-national]', (e) => e.querySelectorAll('b').length).catch(() => null)
    if (nat === null) console.log(`   ${w}: 이번 주 표 없음 — 전국 인기 생략`); else ok(nat >= 1 && nat <= 3, `${w}: 전국 친구들 투표 ${nat}개`)
    if (shots) await p.screenshot({ path: `${shots}/today-${w}-1.png` })
    ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${w}: 옆으로 안 넘친다`)
    await p.goto('about:blank'); await p.goto(url + '#sch=8382047', { waitUntil: 'networkidle2' })
    await p.waitForFunction(() => /중앙초/.test(document.querySelector('[data-testid=school-today]')?.innerText || ''), { timeout: 15000 }).catch(() => {})
    ok(/중앙초/.test(await text(p, 'school-today')) && !p.url().includes('sch='), `${w}: 놀이에서 온 학교로 바뀌고 주소는 깨끗`)
    await p.evaluate(() => localStorage.removeItem('ssam.meal2'))
    await p.setRequestInterception(true); p.on('request', (r) => (/neis\.go\.kr|schooldesk-meal/.test(r.url()) ? r.abort() : r.continue()))
    await p.reload({ waitUntil: 'networkidle2' })
    await p.waitForFunction(() => /못 불러왔어요/.test(document.querySelector('[data-testid=school-meal]')?.innerText || ''), { timeout: 15000 }).catch(() => {})
    ok(/못 불러왔어요/.test(await text(p, 'school-meal')), `${w}: 나이스가 막히면 «못 불러왔어요»`)
    ok(!errs.length, `${w}: 오류 0 ${errs[0] ?? ''}`)
    await ctx.close()
  }
} finally { await b.close() }
console.log(fails.length ? `FAIL ${fails.length}` : 'PASS'); process.exit(fails.length ? 1 : 0)
