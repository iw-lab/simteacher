#!/usr/bin/env node
// «급식 한 표»·«아침 칠판» 실제 화면 — 나이스·투표 서버는 가짜(진짜 표를 더럽히지 않는다), 시계는 고정.
// 쓰기: node tools/check-morning.mjs <선행쌤 주소> [사진 폴더]
import { createRequire } from 'node:module'
import os from 'node:os'
const puppeteer = createRequire(os.homedir() + '/.claude/skills/game-builder/')('puppeteer')
const url = (process.argv[2] || 'http://localhost:4177/').replace(/\/?$/, '/'), shots = process.argv[3]
const fails = [], ok = (c, m) => { console.log(`${c ? '✅' : '❌'} ${m}`); if (!c) fails.push(m) }
const H = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'content-type', 'content-type': 'application/json' }
const row = (d, s) => ({ MLSV_YMD: d, DDISH_NM: s })
const MEAL = { mealServiceDietInfo: [{ head: [] }, { row: [row('20270405', '친환경찹쌀백미밥 (5)<br/>쇠고기미역국 (5.6.16)<br/>수제치즈돈가스 (1.2.5.6.10)<br/>콩나물무침 (5)<br/>배추김치 (9)<br/>샤인머스캣'), row('20270406', '비빔밥<br/>국')] }] }
const EV = [{ d: '20270501', n: '체육대회', k: '' }, { d: '20270724', n: '여름방학', k: '휴업일' }]
const b = await puppeteer.launch({ headless: 'new', timeout: 240000, protocolTimeout: 240000 })
async function open(path, w, h, at, votes) {
  const ctx = await b.createBrowserContext(), p = await ctx.newPage(); p.errs = []; p.sent = []; p.on('pageerror', (e) => p.errs.push(e.message))
  await p.setViewport({ width: w, height: h })
  await p.evaluateOnNewDocument((t) => { const D = Date, off = D.parse(t) - D.now(); globalThis.Date = class extends D { constructor(...a) { if (a.length) super(...a); else super(D.now() + off) } static now() { return D.now() + off } }
    localStorage.setItem('ssam.school', JSON.stringify({ c: '7134103', n: '서울옥수초', r: '서울', g: '성동구' })) }, at)
  await p.setRequestInterception(true)
  p.on('request', (r) => {
    p.sent.push(r.url() + ' ' + (r.postData() ?? '')); const u = r.url(), send = (o) => r.respond({ status: 200, headers: H, body: JSON.stringify(o) })
    if (u.includes('mealServiceDietInfo')) return send(MEAL)
    if (u.includes('/local?')) return send({ weather: { current: { temperature: 7.2, weatherCode: 3 }, daily: { tempMin: 5, tempMax: 12 }, hours: [{ hour: 15, code: 63, pop: 70 }, { hour: 21, code: 63, pop: 60 }] }, air: { pm10: 90, pm25: 20, station: '성동구' } })
    if (u.includes('schooldesk-meal')) return send(EV)
    if (u.includes('ssam-meal')) { if (votes === 'down') return r.abort(); if (r.method() === 'OPTIONS') return send({}); if (r.method() === 'POST') votes.push(JSON.parse(r.postData())); const n = votes.length; return send({ ok: true, mine: n ? [{ d: votes[0].dish, n: 3 }, { d: '샤인머스캣', n: 5 }] : [], total: n ? 8 : 0, top: [{ d: '치즈돈가스', n: 120 }, { d: '마라탕', n: 98 }] }) }
    return r.continue()
  })
  await p.goto(url + path, { waitUntil: 'load', timeout: 120000 }); return p
}
const has = (p, id) => p.$(`[data-testid=${id}]`).then(Boolean)
const txt = (p, id) => p.$eval(`[data-testid=${id}]`, (e) => e.innerText.replace(/\s+/g, ' ')).catch(() => '')
const flat = (p) => p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)
try {
  for (const [w, h] of [[1600, 950], [390, 844]]) {
    let votes = [], p = await open('', w, h, '2027-04-05T09:00+09:00', votes)
    ok(!(await has(p, 'meal-ask')), `${w}: 점심 전엔 «한 표»가 없다`)
    votes = []; p = await open('', w, h, '2027-04-05T13:40+09:00', votes)
    await p.waitForSelector('[data-testid=meal-ask]', { timeout: 30000 }).catch(() => {}); ok(await has(p, 'meal-ask'), `${w}: 점심 뒤 «한 표»`); await p.waitForSelector('[data-testid=school-today-open]', { timeout: 30000 }); await p.click('[data-testid=school-today-open]'); await p.waitForSelector('[data-testid=meal-pick]')
    if (shots) await p.screenshot({ path: `${shots}/vote-${w}.png` })
    await p.evaluate(() => [...document.querySelectorAll('[data-testid=meal-pick]')].find((x) => x.innerText === '수제치즈돈가스').click())
    await p.waitForSelector('[data-testid=meal-result]', { timeout: 8000 })
    ok(/성동구 흐림 7°.*미세먼지 나쁨/.test(await txt(p, 'school-weather-line')), `${w}: 날씨 줄 «${await txt(p, 'school-weather-line')}»`)
    const v = votes[0]; ok(votes.length === 1 && v.dish === '수제치즈돈가스' && v.office === 'B10' && /^[0-9a-f]{32}$/.test(v.dev) && Object.keys(v).length === 4, `${w}: 표 하나 · 보낸 것은 학교·음식·기기뿐`)
    ok(/내가 고름/.test(await txt(p, 'meal-result')) && /마라탕/.test(await txt(p, 'meal-top')), `${w}: 우리 학교 결과·전국 인기 메뉴`)
    ok(!(await has(p, 'meal-ask')) && await flat(p), `${w}: 고른 뒤 «한 표» 사라짐 · 안 넘침`)
    ok(/미세먼지가 나빠서 실내 놀이/.test(await txt(p, 'outdoor')), `${w}: 바깥 놀이 «${await txt(p, 'outdoor')}»`)
    ok(!(await has(p, 'allergy-hit')), `${w}: 안 고르면 알레르기 표시 없음`)
    await p.click('[data-testid=allergy-open]'); await p.waitForSelector('[data-testid=allergy-pick]')
    await p.evaluate(() => [...document.querySelectorAll('[data-testid=allergy-pick]')].find((x) => x.innerText === '우유').click()); await p.waitForSelector('[data-testid=allergy-hit]')
    const hit = await p.$$eval('[data-testid=allergy-hit]', (e) => e.map((x) => x.innerText.trim()))
    ok(hit.length === 1 && hit[0] === '수제치즈돈가스(우유)' && await has(p, 'allergy-note') && await has(p, 'allergy-unknown') && await flat(p), `${w}: 알레르기 «${hit}» · 확인 안내 · 번호 없는 날 안내`)
    ok(!p.sent.some((u) => /allergy|우유/.test(decodeURIComponent(u))), `${w}: 고른 알레르기는 밖으로 안 나간다`)
    if (shots) await p.screenshot({ path: `${shots}/voted-${w}.png` })
    await p.reload({ waitUntil: 'load', timeout: 120000 }); ok(!(await has(p, 'meal-ask')), `${w}: 새로고침해도 오늘은 한 번`)
    p = await open('', w, h, '2027-04-05T13:40+09:00', 'down'); await p.waitForSelector('[data-testid=school-today-open]', { timeout: 30000 }); await p.click('[data-testid=school-today-open]'); await new Promise((r) => setTimeout(r, 1500))
    ok(!(await has(p, 'meal-vote')) && await has(p, 'school-today-panel') && !p.errs.length, `${w}: 투표 서버가 막혀도 급식은 그대로`)
  }
  for (const [w, h] of [[1920, 1080], [1366, 768], [390, 844]]) {
    const p = await open('morning/', w, h, '2027-04-05T08:40+09:00', [])
    await p.waitForSelector('[data-testid=morning-meal]', { timeout: 10000 })
    ok(/미역국/.test(await txt(p, 'morning-meal')) && /방학 D-110/.test(await txt(p, 'morning-vacation')) && /오늘은 식목일/.test(await txt(p, 'morning')), `${w}: 급식·방학·식목일`)
    await p.waitForSelector('[data-testid=morning-weather]', { timeout: 15000 }).catch(() => {})
    ok(/7°.*15시쯤 비 70%.*미세먼지 나쁨/.test(await txt(p, 'morning-weather')), `${w}: 날씨 «${await txt(p, 'morning-weather')}»`)
    ok(/실내 놀이/.test(await txt(p, 'morning-outdoor')), `${w}: 칠판 바깥 놀이`)
    const q = await txt(p, 'morning-proverb'); await p.click('[data-testid=morning-answer]'); const a = await txt(p, 'morning-proverb')
    ok(q.includes('?') && !a.includes('?'), `${w}: 속담 «${q}» → «${a}»`)
    await p.type('[data-testid=morning-note]', '1교시 과학실'); await p.reload({ waitUntil: 'load', timeout: 120000 })
    await p.waitForFunction(() => document.querySelector('[data-testid=morning-note]')?.value, { timeout: 15000 }).catch(() => {}); ok(await p.$eval('[data-testid=morning-note]', (e) => e.value) === '1교시 과학실', `${w}: 한마디가 남는다`)
    await p.waitForSelector('[data-testid=morning-proverb]'); await p.click('[data-testid=morning-answer]'); await p.waitForSelector('[data-testid=morning-meal]'); await p.waitForSelector('[data-testid=morning-weather]')
    const m = await p.$eval('[data-testid=morning]', (e) => [e.scrollHeight, e.clientHeight, e.scrollWidth, e.clientWidth])
    ok(m[2] <= m[3] && (w < 1000 || m[0] <= m[1] + 1), `${w}: 한 화면에 다 들어간다(${m[0]}/${m[1]})`)
    ok(!p.errs.length, `${w}: 오류 0 ${p.errs[0] ?? ''}`)
    if (shots) await p.screenshot({ path: `${shots}/morning-${w}.png` })
  }
} finally { await b.close() }
console.log(fails.length ? `FAIL ${fails.length}` : 'PASS'); process.exit(fails.length ? 1 : 0)
