#!/usr/bin/env node
// 첫 화면 고르기 카드 실측 — 2027-01-02 새 첫 화면(전에는 «인기 순위» 가로 줄을 쟀다. 뜻은 그대로: 인기가 맨 먼저 · 글자 안 깨짐 · 새 것도 보임 · 가짜 숫자 없음).
//   ① 학생: 넓은 화면 다섯 칸 세 줄, 폰 세 칸 여섯 줄(2027-01-02 다음 판) · 카드 너비 90px 이상 · 첫 두 줄이 스크롤 없이 다 보인다
//   ② 인기 카드에 새로 나온 곳이 섞여 있다 · 딱지는 그림 왼쪽 아래 작게
//   ③ 고르기 단추를 누르면 카드가 바뀌고, 로고를 누르면 처음으로
//   ④ 선생님: 처음 «다 같이 칠판으로» 눌림 · 단추를 겹쳐 고르면 제목이 그 말로 · 모자라면 과목·학년은 지키고 «다른 방법»으로 채웠다고 말한다
//   ⑤ 처음 온 기기 = 학생 → 선생님 누르고 다시 열면 선생님 → ?view=student 면 학생 · 저장이 막혀도 열리고 바뀐다 · 첫 그리기에 다른 화면이 안 비친다
//   ⑥ 오늘의 한 판이 있고, 다시 열어도 같은 놀이 · 기록이 있으면 이어서 하기 셋
//   ⑦ 놀이 모두 보기 카드마다 «누적 N번»과 «해 봤어요» · 해 봤어요를 눌러도 놀이가 안 열린다
//   ⑨ 카드가 한 번 보이면 자리를 안 바꾼다 — 집계가 늦거나(1초·4초) 막혀도 · 두 화면 모두 · /teacher/ 로 바로 들어와도 «선생님»이 켜진다
//   ⑧ 누르는 곳 44px 이상 · 옆으로 안 넘침(360·390·768·1024·1366·1920·3840, 두 화면 모두) · 오류 0
// 쓰기: node tools/check-popular-strip.mjs <주소>   (종료코드 0 통과 · 1 실패)
import { createRequire } from 'node:module'
import os from 'node:os'
const puppeteer = createRequire(os.homedir() + '/.claude/skills/game-builder/')('puppeteer')
const url = (process.argv[2] || 'http://localhost:4177/').replace(/\/?$/, '/')
const fails = []
const ok = (c, m) => { console.log(`${c ? '✅' : '❌'} ${m}`); if (!c) fails.push(m) }
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const b = await puppeteer.launch({ headless: 'new', timeout: 240000 })
const GRID = '[data-testid=student-grid]', T = '[data-testid=teacher-grid]'
async function open(w, h, path = '', ctx, before) {
  const c = ctx ?? (await b.createBrowserContext()), p = await c.newPage(); p.errs = []
  p.on('pageerror', (e) => p.errs.push(e.message)); p.setDefaultNavigationTimeout(240000)
  await p.setViewport({ width: w, height: h, isMobile: w < 700, hasTouch: w < 700 })
  if (before) await p.evaluateOnNewDocument(before)
  await p.goto(url + path, { waitUntil: 'networkidle2' })
  await p.waitForFunction(() => document.querySelector('[data-testid=today-pan] a')?.dataset.slug, { timeout: 30000 }).catch(() => {})
  return p
}
const cards = (p, g) => p.$eval(g, (el) => [...el.children].map((li) => { const r = li.getBoundingClientRect(); return { slug: li.querySelector('a').dataset.slug, x: Math.round(r.left), y: Math.round(r.top), w: r.width, b: r.bottom } }).filter((c) => c.w > 0))
const slugs = async (p, g) => (await cards(p, g)).map((c) => c.slug).join()
const view = (p) => p.evaluate(() => { const on = (v) => document.querySelector(`[data-view-only=${v}]`).getBoundingClientRect().height > 0; return `${on('student') ? '학생' : ''}${on('teacher') ? '선생님' : ''}` })
try {
  for (const [w, h, cols, rows] of [[390, 844, 3, 6], [1366, 768, 5, 3], [1600, 950, 5, 3]]) {
    const p = await open(w, h), c = await cards(p, GRID)
    ok(new Set(c.map((x) => x.x)).size === cols && new Set(c.map((x) => x.y)).size === rows && c.length === cols * rows, `① ${w}: 카드 ${cols}×${rows}(${c.length}장)`)
    ok(Math.min(...c.map((x) => x.w)) >= 90, `① ${w}: 카드 너비 ${Math.round(c[0].w)}px`)
    ok(c[cols * 2 - 1].b <= h, `① ${w}: 카드 두 줄이 첫 화면 안(${Math.round(c[cols * 2 - 1].b)} / ${h})`)
    if (w === 1366) {
      const f = await p.evaluate((g) => { const l = [...document.querySelectorAll(`${g} [data-fresh-badge]`)].filter((e) => e.offsetParent); return { n: l.length, over: l.filter((e) => { const a = e.getBoundingClientRect(), i = e.closest('li').querySelector('img').getBoundingClientRect(); return !(a.left - i.left <= 8 && i.bottom - a.bottom >= 0 && i.bottom - a.bottom <= 8 && a.height < i.height * 0.35) }).length, recent: l.length } }, GRID)
      ok(f.recent < 3 || f.n >= 2, `② 새로 나온 곳 ${f.n}장(14일 안 ${f.recent}곳)`); ok(!f.over, `② «새로»가 그림 왼쪽 아래를 벗어난 카드 ${f.over}장`)
      const hot = await slugs(p, GRID)
      for (const k of ['action', 'puzzle', 'study', 'typing']) { await p.click(`[data-chip="${k}"]`); ok((await cards(p, GRID)).length >= 4 && (await p.$eval(`[data-chip="${k}"]`, (e) => e.ariaPressed)) === 'true', `③ «${k}» → ${(await cards(p, GRID)).length}장`) }
      ok((await slugs(p, GRID)) !== hot, '③ 단추를 누르면 카드가 바뀐다')
      await p.click('header a'); await wait(300); ok((await slugs(p, GRID)) === hot, '③ 로고를 누르면 처음 카드로')
      const pan = await p.$eval('[data-testid=today-pan] a', (e) => e.dataset.slug)
      ok(!!pan, `⑥ 오늘의 한 판 ${pan}`)   // 2027-01-02: 인기에서 빼지 않는다(순위가 건너뛴다) — 순위는 check-home-top ④
      await p.evaluate(() => localStorage.removeItem('ssam.pan')); await p.reload({ waitUntil: 'networkidle2' }); await wait(1500)
      ok((await p.$eval('[data-testid=today-pan] a', (e) => e.dataset.slug)) === pan, '⑥ 다시 열어도 같은 놀이'); ok(!(await p.$('[data-testid=continue-tiles]')), '⑥ 기록이 없으면 이어서 하기가 없다')
      await p.evaluate(() => localStorage.setItem('simteacher:recent:v1', JSON.stringify(['kongkong', 'sullae', 'gugu', 'baton']))); await p.reload({ waitUntil: 'networkidle2' })
      ok((await p.$$('[data-view-only=student] [data-testid=continue-tiles] li')).length === 3, '⑥ 이어서 하기 셋')
      await p.waitForSelector('[data-testid=student-grid] [data-views]', { timeout: 15000 }).catch(() => {})
      const v = await p.evaluate(() => { const l = [...document.querySelectorAll('[data-testid=student-grid] a[data-slug]')]; return { n: l.length, views: l.filter((a) => /누적 [\d,]+번/.test(a.querySelector('[data-views]')?.textContent || '')).length, tried: document.querySelectorAll('[data-testid=student-grid] [data-tried]').length } })
      ok(v.n > 100 && v.views === v.n && v.tried === v.n, `⑦ 카드 전부 ${v.n}장 · 누적 ${v.views} · 해 봤어요 ${v.tried}`)
      const tabs = (await b.pages()).length
      await p.setRequestInterception(true); p.on('request', (r) => (/documents:commit/.test(r.url()) ? r.respond({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '{}' }) : r.continue()))   // 진짜 집계에 시험 수를 안 남긴다
      await p.click(`${GRID} [data-tried]`); await wait(900)
      ok((await b.pages()).length === tabs, '⑦ 해 봤어요를 눌러도 놀이가 안 열린다')
      ok(await p.evaluate((g) => document.querySelector(`${g} [data-tried]`).ariaPressed === 'true' || /저장되지 않아요/.test(document.querySelector(`${g} [role=status]`)?.textContent || ''), GRID), '⑦ 누르면 눌린 표시(시험 주소면 까닭)')
    }
    ok(!p.errs.length, `⑧ ${w}: 오류 ${p.errs[0] ?? 0}`); await p.browserContext().close()
  }
  { const p = await open(1366, 768)
    ok((await view(p)) === '학생', '⑤ 처음 온 기기는 학생 화면')
    await p.click('[data-testid=view-teacher]'); ok((await view(p)) === '선생님', '⑤ 선생님을 누르면 선생님 화면')
    const title = () => p.$eval('[data-testid=teacher-title]', (e) => e.textContent)
    ok((await title()) === '다 같이 칠판으로 하는 놀이' && (await cards(p, T)).length === 8, `④ 처음 제목 «${await title()}» 8장`)
    await p.click('[data-grade="34"]'); ok((await title()) === '다 같이 칠판으로 하는 3·4학년 놀이', `④ «${await title()}»`)
    await p.click('[data-grade="34"]')
    const note = () => p.$eval('[data-testid=teacher-note]', (e) => e.textContent.trim()).catch(() => '')
    const tags = (g) => p.$$eval(`${g} a[data-slug]`, (l) => l.map((a) => a.dataset.slug))
    for (const s of ['영어', '사회']) {
      await p.click(`[data-subject="${s}"]`); const c = await cards(p, T), f = (await p.$$(`${T} [data-filled]`)).length
      ok((await title()).includes(s) && c.length === 8 && f > 0 && f < 8 && (await note()).includes(`다른 방법으로 하는 ${s} 놀이`), `④ 칠판 + ${s} → «${await title()}» ${c.length}장(채움 ${f}) «${await note()}»`)
    }
    await p.click('[data-grade="12"]'); ok((await title()) === '1·2학년 사회 놀이' && /칠판으로 하는 1·2학년 사회 놀이가 아직 없어서 다른 방법으로 하는 1·2학년 사회 놀이예요/.test(await note()), `④ 딱 맞는 것이 없으면 과목·학년은 지킨다 «${await note()}» ${await tags(T)}`)
    const q = await open(1366, 768, '', p.browserContext()); ok((await view(q)) === '선생님', '⑤ 다시 열면 선생님 화면')
    await q.goto(url + '?view=student', { waitUntil: 'networkidle2' }); ok((await view(q)) === '학생' && !q.url().includes('view='), '⑤ ?view=student → 학생 · 주소는 깨끗')
    await q.goto(url + 'teacher/', { waitUntil: 'networkidle2' }); await q.click('header a'); await q.waitForFunction(() => location.pathname === '/' && document.querySelector('[data-view-only=teacher]'), { timeout: 15000 }); await wait(500)
    ok((await view(q)) === '선생님', '⑤ 선생님 도구 쪽에서 첫 화면으로 → 선생님 화면')
    await p.browserContext().close() }
  { const block = () => Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('막힘', 'SecurityError') } })
    const p = await open(390, 844, '', undefined, block); ok((await view(p)) === '학생' && (await cards(p, GRID)).length === 18, '⑤ 저장이 막힌 브라우저에서도 열린다')
    await p.click('[data-testid=view-teacher]'); await p.reload({ waitUntil: 'networkidle2' }); ok((await view(p)) === '선생님', '⑤ 저장이 막혀도 새로 고치면 그대로(주소에 남김)')
    ok(!p.errs.length, `⑤ 저장 막힘 오류 ${p.errs[0] ?? 0}`); await p.browserContext().close() }
  { // 대본(JS)이 아직 안 왔을 때 — 글·링크는 보이고, 기억한 화면이 처음부터 맞다
    const c = await b.createBrowserContext(), p = await c.newPage(); await p.setViewport({ width: 1366, height: 768 }); await p.setRequestInterception(true)
    p.on('request', (r) => (/\/_next\/.*\.js/.test(r.url()) ? r.abort() : r.continue()))
    await p.goto(url + '?view=teacher', { waitUntil: 'domcontentloaded' }); ok((await view(p)) === '선생님' && (await cards(p, T)).length === 8, '⑤ JS 가 안 와도 선생님 화면과 카드 8장')
    await p.goto(url + '?view=student', { waitUntil: 'domcontentloaded' }); ok((await view(p)) === '학생' && (await p.$$eval('#learning-sites a[href^=https]', (l) => l.length)) > 100, '⑤ JS 가 안 와도 학생 화면과 놀이 전체 링크')
    await c.close() }
  for (const [v, ms] of [['student', 0], ['student', 1000], ['student', 4000], ['student', -1], ['teacher', 1000]]) {
    const c = await b.createBrowserContext(), p = await c.newPage(); await p.setViewport({ width: 1366, height: 768 }); await p.setRequestInterception(true)
    p.on('request', (r) => { if (!/clickSum/.test(r.url())) return r.continue(); if (ms < 0) return r.abort(); setTimeout(() => r.continue().catch(() => {}), ms) })
    await p.evaluateOnNewDocument((g) => { const S = (window.__seen = []); const f = () => { const u = document.querySelector(g); if (u && u.firstElementChild && getComputedStyle(u.querySelector('a')).visibility === 'visible') { const t = [...u.querySelectorAll('a[data-slug]')].map((a) => a.dataset.slug).join(); if (S.at(-1)?.t !== t) S.push({ t, at: Math.round(performance.now()) }) } requestAnimationFrame(f) }; requestAnimationFrame(f) }, v === 'teacher' ? T : GRID)
    await p.goto(url + `?view=${v}`, { waitUntil: 'domcontentloaded' }); await wait(7000)
    const s = await p.evaluate(() => window.__seen); ok(s.length === 1 && s[0].t.split(',').length >= 8, `⑨ ${v} 집계 ${ms < 0 ? '막힘' : `${ms}ms 늦음`}: 보인 차례 ${s.length}가지 · ${s.map((x) => x.at)}ms 에`)
    await c.close()
  }
  { const p = await open(1366, 768, 'teacher/'); ok((await p.$eval('[data-testid=view-teacher]', (e) => e.ariaPressed)) === 'true', '⑨ /teacher/ 로 바로 들어와도 «선생님»이 켜진다'); await p.browserContext().close() }
  for (const [w, h] of [[360, 640], [390, 844], [768, 1024], [1024, 768], [1366, 768], [1920, 1080], [3840, 2160]]) for (const v of ['student', 'teacher']) {
    const p = await open(w, h, `?view=${v}`)
    const r = await p.evaluate(() => {
      const small = [...document.querySelectorAll('header button, header a, [data-view-only] button, [data-view-only] a, [data-view-only] input, aside button, aside a, [data-testid=school-today] button, [data-testid=school-today] input')].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 1 && r.height > 1 && (r.height < 43.5 || r.width < 43.5) }).map((e) => `${e.textContent.trim().slice(0, 12)} ${Math.round(e.getBoundingClientRect().width)}×${Math.round(e.getBoundingClientRect().height)}`)
      const cut = [...document.querySelectorAll('header a, header button, [aria-pressed]')].filter((e) => e.offsetParent && e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent.trim().slice(0, 12))
      return { over: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - document.documentElement.clientWidth, small, cut }
    })
    ok(r.over <= 0 && !r.small.length && !r.cut.length, `⑧ ${w} ${v}: 넘침 ${r.over} · 44px 아래 ${r.small.length}${r.small[0] ? ` (${r.small.slice(0, 3)})` : ''} · 잘린 단추 ${r.cut.length}${r.cut[0] ? ` (${r.cut[0]})` : ''}`)
    await p.browserContext().close()
  }
} finally { await b.close() }
console.log(fails.length ? `FAIL (${fails.length})\n- ${fails.join('\n- ')}` : 'PASS')
process.exit(fails.length ? 1 : 0)
