#!/usr/bin/env node
// 첫 화면 위쪽 실측(2027-01-02 2차) — 방문 숫자 · 급식 · 이어서 하기 · 인기 순위 · 카드 밑 누적
//   ① 방문 숫자가 머리글에 늘 보인다(내려가도·다른 쪽에서도) · 한 개뿐 · 숫자가 5초 늦게 와도 아래가 1px 도 안 밀린다
//   ② 폰 차례: 급식 → 이어서 하기 → 오늘의 한 판(선생님은 «지금 교실은?») → 고르기·카드. 기록이 없으면 이어서 하기가 없다
//   ③ 기록이 있으면 셋 · 늦게 뜬 뒤에도 카드가 안 밀린다 · 놀이를 누르고 돌아와도 칸이 새로 끼어들지 않는다
//   ④ 인기: 1위부터 안 건너뛴다 · 1~3위 색이 서로 다르다 · 끌어올린 것은 «새로» · 집계가 막히면 숫자가 없다 · 지난번 기억만 있으면 숫자가 없다 · 다른 단추에는 숫자가 없다
//   ⑤ 카드 밑 누적 N번 · 막히면 안 적는다
//   ⑥ 위쪽 글자 대비 4.5 이상(밝은·어두운 화면)
//   ⑦ Firestore 읽기가 안 늘었다(학생 7 · 선생님 8까지) · 방문 기록은 한 번(--visit: 저장이 켜진 빌드에서만. 보내는 것은 가로채 진짜 집계에 안 남긴다)
// 쓰기: node tools/check-home-top.mjs <주소> [--visit] [--shots 폴더]   (종료코드 0 통과 · 1 실패)
import { createRequire } from 'node:module'
import os from 'node:os'
const puppeteer = createRequire(os.homedir() + '/.claude/skills/game-builder/')('puppeteer')
const av = process.argv.slice(2), url = (av.find((x) => /^https?:/.test(x)) || 'http://localhost:4177/').replace(/\/?$/, '/')
const shots = av.includes('--shots') ? av[av.indexOf('--shots') + 1] : '', fails = []
const ok = (c, m) => { console.log(`${c ? '✅' : '❌'} ${m}`); if (!c) fails.push(m) }
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const RECENT = JSON.stringify(['kongkong', 'sullae', 'gugu', 'baton']), SCHOOL = JSON.stringify({ c: '7130106', n: '서울옥수초', r: '서울', g: '성동구' })
const b = await puppeteer.launch({ headless: 'new', timeout: 240000 })
// 집계가 2.5초 넘게 걸리면 카드는 숫자 없이 먼저 보인다(정해 둔 일) — 이 컴퓨터가 바빠 그리 된 판은 버리고 다시 연다. 일부러 늦추거나 막은 판은 그대로
async function open(o) {
  for (let i = 0; ; i++) { const p = await open1(o); if (i >= 5 || (o.route && !o.ls) || (await p.evaluate(() => document.documentElement.dataset.picks)) !== 'late') return p; console.log('   (집계가 늦은 판 — 다시)'); await close(p) }
}
async function open1({ w = 360, h = 640, view = 'student', recent = false, school = false, dark = false, ls = {}, route, path = '' }) {
  const c = await b.createBrowserContext(), p = await c.newPage(); p.errs = []; p.reads = []; p.writes = []
  p.on('pageerror', (e) => p.errs.push(e.message))
  await p.setViewport({ width: w, height: h, isMobile: w < 700, hasTouch: w < 700 })
  const set = { ...(recent && { 'simteacher:recent:v1': RECENT }), ...(school && { 'ssam.school': SCHOOL }), ...(dark && { theme: 'dark' }), ...ls }
  await p.evaluateOnNewDocument((o) => { try { if (!sessionStorage.getItem('t')) { sessionStorage.setItem('t', '1'); for (const k in o) localStorage.setItem(k, o[k]) } } catch { /* 빈 쪽 */ }
    window.__y = []; const f = () => { const t = [...document.querySelectorAll('[data-testid=student-grid],[data-testid=teacher-grid]')].find((e) => e.offsetParent), a = t?.querySelector('a'); if (a && getComputedStyle(a).visibility === 'visible') { const y = Math.round(t.getBoundingClientRect().top + scrollY); if (window.__y.at(-1) !== y) window.__y.push(y) } requestAnimationFrame(f) }; requestAnimationFrame(f) }, set)
  await p.setRequestInterception(true)
  p.on('request', (r) => {
    const u = r.url()
    if (/firestore\.googleapis\.com/.test(u) && r.method() !== 'OPTIONS') {
      if (/documents:commit/.test(u)) { p.writes.push(r.postData() || ''); return r.respond({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '{}' }) }
      p.reads.push(decodeURIComponent(u.split('/documents')[1]?.split('?')[0] || u))
    }
    const ms = route?.(u) ?? 0
    if (ms < 0) return r.abort(); if (!ms) return r.continue(); setTimeout(() => r.continue().catch(() => {}), ms)
  })
  await p.goto(`${url}${path}?view=${view}`, { waitUntil: 'networkidle2', timeout: 120000 })
  return p
}
const close = (p) => p.browserContext().close()
const tops = (p) => p.evaluate(() => { const y = (q) => { const e = [...document.querySelectorAll(q)].find((x) => x.getBoundingClientRect().height > 1); return e ? Math.round(e.getBoundingClientRect().top + scrollY) : null }; return { count: y('header [data-visit-counter]'), school: y('[data-testid=school-today]'), cont: y('[data-testid=continue-tiles]'), main: y('[data-testid=today-pan],[data-testid=when-row]'), pick: y('[data-testid=student-picks],[data-testid=grade-row]'), grid: y('[data-testid=student-grid],[data-testid=teacher-grid]') } })
const marks = (p) => p.$$eval('[data-testid=student-grid] > li', (l) => l.map((x) => x.querySelector('[data-rank]')?.dataset.rank ?? ''))
const contrast = (p) => p.evaluate(() => {
  const cv = document.createElement('canvas').getContext('2d', { willReadFrequently: true }); cv.canvas.width = cv.canvas.height = 1
  const over = (c, base) => { cv.fillStyle = `rgb(${base})`; cv.fillRect(0, 0, 1, 1); cv.fillStyle = c; cv.fillRect(0, 0, 1, 1); return [...cv.getImageData(0, 0, 1, 1).data].slice(0, 3) }
  const lum = (c) => { const [r, g, b] = c.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 }); return 0.2126 * r + 0.7152 * g + 0.0722 * b }
  const bad = []; let n = 0
  for (const e of document.querySelectorAll('header [data-visit-counter] *, [data-testid=school-today] *, [data-testid=continue-tiles] *, [data-rank], [data-views], [data-card-name]')) {
    if (![...e.childNodes].some((t) => t.nodeType === 3 && t.textContent.trim()) || !e.getBoundingClientRect().height || e.ariaHidden === 'true') continue
    const up = []; for (let x = e; x; x = x.parentElement) up.unshift(getComputedStyle(x).backgroundColor)
    const bg = up.reduce((a, c) => over(c, a), [255, 255, 255]), a = lum(bg), f = lum(over(getComputedStyle(e).color, bg)), r = (Math.max(a, f) + 0.05) / (Math.min(a, f) + 0.05)
    n++; if (r < 4.5) bad.push(`${e.textContent.trim().slice(0, 12)} ${r.toFixed(1)}`)
  }
  return { n, bad }
})
try {
  for (const w of [360, 1366]) for (const view of ['student', 'teacher']) for (const recent of [false, true]) for (const school of [false, true]) for (const dark of [false, true]) {
    const p = await open({ w, h: w < 700 ? 640 : 768, view, recent, school, dark }); await wait(1200)
    const tag = `${w} ${view === 'student' ? '학생' : '선생님'} 기록${recent ? 'O' : 'X'} 학교${school ? 'O' : 'X'} ${dark ? '어둡게' : '밝게'}`
    const t = await tops(p), c = await contrast(p), m = view === 'student' ? await marks(p) : null
    const seq = [t.count, t.school, ...(recent ? [t.cont] : []), ...(w < 700 || view === 'teacher' ? [t.main, t.pick] : [t.pick]), t.grid]
    const s = await p.evaluate(() => ({ over: document.documentElement.scrollWidth - innerWidth, n: document.querySelectorAll('[data-visit-counter]').length, tiles: [...document.querySelectorAll('[data-testid=continue-tiles]')].filter((e) => e.offsetParent).map((e) => e.querySelectorAll('li').length).join(), dark: document.documentElement.classList.contains('dark'), line: document.querySelector('[data-testid=school-today]').getBoundingClientRect().height, small: [...document.querySelectorAll('[data-testid=school-today] button,[data-testid=school-today] input,[data-testid=continue-tiles] a,[data-testid=continue-tiles] button')].filter((e) => e.offsetParent && e.getBoundingClientRect().height < 43.5).length, hdr: document.querySelector('header').getBoundingClientRect().bottom, sch: document.querySelector('[data-testid=school-today]').getBoundingClientRect().top, school: document.querySelector('[data-testid=school-meal]')?.innerText || '' }))
    const ordered = seq.every((y, i) => y !== null && (i === 0 || y > seq[i - 1]))
    ok(ordered && (recent ? s.tiles === '3' : t.cont === null && !s.tiles) && s.n === 1 && s.dark === dark && s.over <= 0 && !s.small && s.line <= 48 && s.sch >= s.hdr && s.sch - s.hdr <= 20 && !!s.school === school && !c.bad.length && !p.errs.length, `②⑥ ${tag}: ${seq.join(' < ')} · 이어서 ${s.tiles || 0} · 급식 줄 ${Math.round(s.line)}px(머리글 밑 ${Math.round(s.sch - s.hdr)}px) · 대비 ${c.n}곳 중 ${c.bad.length}${c.bad[0] ? ` (${c.bad.slice(0, 4)})` : ''} · 오류 ${p.errs[0] ?? 0}`)
    ok((await p.evaluate(() => window.__y)).length === 1, `③ ${tag}: 카드가 보인 뒤 안 밀린다(${await p.evaluate(() => window.__y)})`)
    if (m) { const n = m.filter((x) => /^\d+$/.test(x)).map(Number); ok(n.length >= 5 && n.every((x, i) => x === i + 1) && m.every(Boolean), `④ ${tag}: ${m.join(' ')}`) }
    if (!dark && !school && !recent) { const v = await p.$$eval(`[data-testid=${view}-grid] [data-views]`, (l) => l.filter((e) => e.offsetParent).map((e) => e.textContent)); ok(v.length >= 6 && v.every((x) => /^누적 [\d,]+번$/.test(x)), `⑤ ${tag}: 카드 밑 ${v.slice(0, 3)}`)
      const max = view === 'student' ? 7 : 8; ok(p.reads.length <= max, `⑦ ${tag}: Firestore 읽기 ${p.reads.length} / ${max}`) }
    if (shots) await p.screenshot({ path: `${shots}/top-${w}-${view}-${+recent}${+school}${+dark}.png` })
    await close(p)
  }
  { const p = await open({ recent: true }), col = await p.$$eval('[data-testid=student-grid] [data-rank]', (l) => Object.fromEntries(l.map((e) => [e.dataset.rank, getComputedStyle(e).backgroundColor])))
    ok(new Set([col[1], col[2], col[3], col[4]]).size === 4, `④ 1·2·3위 색이 서로 다르고 4위와도 다르다 ${JSON.stringify(col)}`)
    await p.click('[data-chip=solo]'); ok((await marks(p)).every((x) => !x), '④ 다른 단추에는 순위가 없다')
    await p.evaluate(() => scrollTo(0, 1500)); await wait(600)
    ok(await p.evaluate(() => { const r = document.querySelector('[data-visit-counter]').getBoundingClientRect(); return r.top >= 0 && r.bottom < 90 && r.height > 10 }), '① 내려가도 방문 숫자가 보인다'); await close(p) }
  for (const w of [360, 768, 1024, 1366, 1920]) { const p = await open({ w, h: 800, path: 'tools/' }); const r = await p.evaluate(() => { const e = document.querySelector('header [data-visit-counter]'), q = e.getBoundingClientRect(), m = document.querySelector('main h1, main h2').getBoundingClientRect(); return { t: e.innerText.replace(/\s+/g, ' '), right: q.right, in: e.scrollWidth <= e.clientWidth + 1, gap: m.top - document.querySelector('header').getBoundingClientRect().bottom } })
    ok(/오늘 방문.*누적.*오늘 이용/.test(r.t) && r.in && r.right <= w && r.gap >= 0, `① ${w} 다른 쪽(/tools/)에서도 «${r.t}» · 제목을 안 가린다(${Math.round(r.gap)}px)`); await close(p) }
  for (const w of [360, 1366]) { const p = await open({ w, h: 768, route: (u) => (/documents\/stats\//.test(u) ? 5000 : 0) }); await p.waitForFunction(() => /누적 [\d,]+/.test(document.querySelector('[data-visit-counter]').textContent), { timeout: 30000 }).catch(() => {})
    ok((await p.evaluate(() => window.__y)).length === 1 && /누적 [\d,]+/.test(await p.$eval('[data-visit-counter]', (e) => e.textContent)), `① ${w}: 숫자가 5초 늦어도 안 밀린다`); await close(p) }
  { const p = await open({ route: (u) => (/firestore\.googleapis/.test(u) ? -1 : 0) }); await wait(2500); ok((await marks(p)).every((x) => !x), '④ 집계가 막히면 순위 숫자가 없다'); ok((await p.$$eval('[data-testid=student-grid] [data-views]', (l) => l.every((e) => !e.textContent))), '⑤ 누적도 지어내지 않는다'); await close(p) }
  { const p = await open({ ls: { 'ssam.hot': JSON.stringify({ t: Date.now() - 36e5, c: { kongkong: 9999, sullae: 9998 } }) }, route: (u) => (/clickSum/.test(u) ? -1 : 0) }); await wait(1800); const first = await p.$eval('[data-testid=student-grid] a', (a) => a.dataset.slug); ok(first === 'kongkong' && (await marks(p)).every((x) => !x), '④ 지난번 기억만 있으면 그 차례로 보이되 숫자는 없다'); await close(p) }
  { const p = await open({}); await p.$eval('[data-testid=student-grid] a', (a) => { a.addEventListener('click', (e) => e.preventDefault()); a.click() }); await wait(500)
    ok((await p.evaluate(() => window.__y)).length === 1 && !(await p.$('[data-testid=continue-tiles]')), '③ 놀이를 눌러도 보고 있던 카드가 안 밀린다'); await p.reload({ waitUntil: 'networkidle2' }); ok((await p.$$('[data-view-only=student] [data-testid=continue-tiles] li')).length === 1, '③ 다시 들어오면 이어서 하기에 있다')
    await p.evaluate(() => document.querySelector('[data-view-only=student] [data-testid=continue-clear]').click()); await wait(300); ok(!(await p.evaluate(() => [...document.querySelectorAll('[data-testid=continue-tiles]')].some((e) => e.offsetParent))), '③ 지우기를 누르면 칸이 사라진다'); await close(p) }
  if (av.includes('--visit')) for (const view of ['student', 'teacher']) { const p = await open({ view }); await wait(1500); const v = () => p.writes.filter((x) => /documents\/stats\//.test(x)).length; const a = v()
    await p.click('[data-testid=menu-more]'); await wait(400); await p.reload({ waitUntil: 'networkidle2' }); await wait(1500); ok(a === 1 && v() === 1, `⑦ ${view}: 방문 기록 ${a}번 · 더 보기를 열고 새로 고쳐도 ${v()}번`); await close(p) }
} finally { await b.close() }
console.log(fails.length ? `FAIL (${fails.length})\n- ${fails.join('\n- ')}` : 'PASS'); process.exit(fails.length ? 1 : 0)
