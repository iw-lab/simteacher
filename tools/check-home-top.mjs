#!/usr/bin/env node
// 첫 화면 위쪽 실측(2027-01-02 2차) — 방문 숫자 · 급식 · 이어서 하기 · 인기 순위 · 카드 밑 누적
//   ① 방문 숫자가 머리글에 늘 보인다(내려가도·다른 쪽에서도) · 한 개뿐 · 숫자가 5초 늦게 와도 아래가 1px 도 안 밀린다
//   ② 폰 차례: 급식 → 이어서 하기 → 오늘의 한 판과 온라인 방 작은 칸(선생님은 «지금 교실은?») → 종류 단추 → 카드. 기록이 없으면 이어서 하기가 없다
//   ③ 기록이 있으면 셋 · 늦게 뜬 뒤에도 카드가 안 밀린다 · 놀이를 누르고 돌아와도 칸이 새로 끼어들지 않는다
//   ④ 인기: 1위부터 안 건너뛴다 · 1~3위 색이 서로 다르다 · 끌어올린 것은 «새로» · 집계가 막히면 숫자가 없다 · 지난번 기억만 있으면 숫자가 없다 · 다른 단추에는 숫자가 없다
//   ⑧ 320·390·1366: 카드 폰 세 칸 18장·넓은 화면 다섯 칸 15장 + «더 보기» · 이름이 하나도 안 잘리고 이름 자리 높이가 같다 · 종류 단추 열 개가 다 보인다(폰 5개씩 두 줄)
//   ⑨ 로고 폰 30·컴퓨터 36px, 글자와 세로 가운데 · 방문 줄 오른쪽 정렬 · 오늘의 한 판 ≠ 1위 · 급식 줄 «만들어 보기»(학생만)
//   ⑩ 온라인 방 작은 칸 — 사람이 있으면 놀이 이름과 N명, 없으면 «새 방 열기» · 열린 방이 하나든 셋이든 «들어가기»가 칸 밖으로 안 나간다
//   ⑪ 지금 하는 놀이 — 그림 오른쪽 위 «지금 N명» 한 줄, «새로»와 안 겹치고 카드 높이가 그대로 · 이어서 하기·오늘의 한 판은 숫자만 · 방 목록은 한 번만 읽는다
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
const RECENT = JSON.stringify(['kongkong', 'sullae', 'gugu', 'baton']), SCHOOL = JSON.stringify({ c: '7130106', n: '○○초', r: '서울', g: '성동구' })
const b = await puppeteer.launch({ headless: 'new', timeout: 240000 })
// 집계가 2.5초 넘게 걸리면 카드는 숫자 없이 먼저 보인다(정해 둔 일). 이 컴퓨터가 바쁜 것과 섞이지 않게, 일부러 늦추거나 막은 판이 아니면 그 기다림만 30초로 늘린다
async function open({ w = 360, h = 640, rooms, view = 'student', recent = false, school = false, dark = false, ls = {}, route, path = '' }) {
  const c = await b.createBrowserContext(), p = await c.newPage(); p.errs = []; p.reads = []; p.writes = []; p.boards = 0
  p.on('pageerror', (e) => p.errs.push(e.message))
  await p.setViewport({ width: w, height: h, isMobile: w < 700, hasTouch: w < 700 })
  const set = { ...(recent && { 'simteacher:recent:v1': RECENT }), ...(school && { 'ssam.school': SCHOOL }), ...(dark && { theme: 'dark' }), ...ls }
  await p.evaluateOnNewDocument((o) => { try { if (!sessionStorage.getItem('t')) { sessionStorage.setItem('t', '1'); for (const k in o) localStorage.setItem(k, o[k]) } } catch { /* 빈 쪽 */ }
    window.__y = []; const f = () => { const t = [...document.querySelectorAll('[data-testid=student-grid],[data-testid=teacher-grid]')].find((e) => e.offsetParent), a = t?.querySelector('a'); if (a && getComputedStyle(a).visibility === 'visible') { const y = Math.round(t.getBoundingClientRect().top + scrollY); if (window.__y.at(-1) !== y) window.__y.push(y) } requestAnimationFrame(f) }; requestAnimationFrame(f) }, set)
  if (!route || ls['ssam.hot']) await p.evaluateOnNewDocument(() => { const st = window.setTimeout; window.setTimeout = (f, ms, ...r) => st(f, ms === 2500 ? 30000 : ms, ...r) })
  await p.setRequestInterception(true)
  p.on('request', (r) => {
    const u = r.url()
    if (/firestore\.googleapis\.com/.test(u) && r.method() !== 'OPTIONS') {
      if (/documents:commit/.test(u)) { p.writes.push(r.postData() || ''); return r.respond({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '{}' }) }
      p.reads.push(decodeURIComponent(u.split('/documents')[1]?.split('?')[0] || u))
    }
    if (/\/v1\/rooms/.test(u)) p.boards++
    if (rooms && /\/v1\/rooms/.test(u)) return r.respond({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ rooms, worlds: [] }) })
    const ms = route?.(u) ?? 0
    if (ms < 0) return r.abort(); if (!ms) return r.continue(); setTimeout(() => r.continue().catch(() => {}), ms)
  })
  await p.goto(`${url}${path}?view=${view}`, { waitUntil: 'networkidle2', timeout: 120000 })
  return p
}
const close = (p) => p.browserContext().close()
const tops = (p) => p.evaluate(() => { const y = (q) => { const e = [...document.querySelectorAll(q)].find((x) => x.getBoundingClientRect().height > 1); return e ? Math.round(e.getBoundingClientRect().top + scrollY) : null }; return { count: y('header [data-visit-counter]'), school: y('[data-testid=school-today]'), cont: y('[data-testid=continue-tiles]'), main: y('[data-testid=today-pan],[data-testid=when-row]'), pick: y('[data-testid=kind-chips],[data-testid=grade-row]'), grid: y('[data-testid=student-grid],[data-testid=teacher-grid]') } })
const marks = (p) => p.$$eval('[data-testid=student-grid] > li', (l) => l.filter((x) => x.offsetParent).map((x) => x.querySelector('[data-rank]')?.dataset.rank ?? (x.querySelector('[data-fresh-badge]') ? '새로' : '')))
const contrast = (p) => p.evaluate(() => {
  const cv = document.createElement('canvas').getContext('2d', { willReadFrequently: true }); cv.canvas.width = cv.canvas.height = 1
  const over = (c, base) => { cv.fillStyle = `rgb(${base})`; cv.fillRect(0, 0, 1, 1); cv.fillStyle = c; cv.fillRect(0, 0, 1, 1); return [...cv.getImageData(0, 0, 1, 1).data].slice(0, 3) }
  const lum = (c) => { const [r, g, b] = c.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 }); return 0.2126 * r + 0.7152 * g + 0.0722 * b }
  const bad = []; let n = 0
  for (const e of document.querySelectorAll('header [data-visit-counter] *, [data-testid=school-today] *, [data-testid=continue-tiles] *, [data-testid=rooms-tile] *, [data-testid=today-pan] *, [data-chip], [data-testid=low-grade], [data-fresh-badge], [data-rank], [data-views], [data-card-name]')) {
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
    const s = await p.evaluate(() => ({ over: document.documentElement.scrollWidth - innerWidth, n: document.querySelectorAll('[data-visit-counter]').length, tiles: [...document.querySelectorAll('[data-testid=continue-tiles]')].filter((e) => e.offsetParent).map((e) => e.querySelectorAll('li').length).join(), dark: document.documentElement.classList.contains('dark'), line: document.querySelector('[data-testid=school-today]').getBoundingClientRect().height, small: [...document.querySelectorAll('[data-testid=school-today] button,[data-testid=school-today] input,[data-testid=continue-tiles] a,[data-testid=continue-tiles] button')].filter((e) => e.offsetParent && e.getBoundingClientRect().height < 43.5).length, hdr: document.querySelector('header').getBoundingClientRect().bottom, sch: document.querySelector('[data-testid=school-today]').getBoundingClientRect().top, school: document.querySelector('[data-testid=school-meal]')?.textContent || '' }))
    const ordered = seq.every((y, i) => y !== null && (i === 0 || y > seq[i - 1]))
    ok(ordered && (recent ? s.tiles === '3' : t.cont === null && !s.tiles) && s.n === 1 && s.dark === dark && s.over <= 0 && !s.small && s.line <= 48 && s.sch >= s.hdr && s.sch - s.hdr <= 20 && !!s.school === school && !c.bad.length && !p.errs.length, `②⑥ ${tag}: ${seq.join(' < ')} · 이어서 ${s.tiles || 0} · 급식 줄 ${Math.round(s.line)}px(머리글 밑 ${Math.round(s.sch - s.hdr)}px) · 대비 ${c.n}곳 중 ${c.bad.length}${c.bad[0] ? ` (${c.bad.slice(0, 4)})` : ''} · 오류 ${p.errs[0] ?? 0}`)
    ok((await p.evaluate(() => window.__y)).length === 1, `③ ${tag}: 카드가 보인 뒤 안 밀린다(${await p.evaluate(() => window.__y)})`)
    if (m) { const n = m.filter((x) => /^\d+$/.test(x)).map(Number); ok(n.length >= 10 && n.every((x, i) => x === i + 1) && m.every(Boolean), `④ ${tag}: ${m.join(' ')}`) }
    if (!dark && !school && !recent) { const v = await p.$$eval(`[data-testid=${view}-grid] [data-views]`, (l) => l.filter((e) => e.offsetParent).map((e) => e.textContent)); ok(v.length >= 6 && v.every((x) => /^누적 [\d,]+번$/.test(x)), `⑤ ${tag}: 카드 밑 ${v.slice(0, 3)}`)
      const max = view === 'student' ? 7 : 8; ok(p.reads.length <= max, `⑦ ${tag}: Firestore 읽기 ${p.reads.length} / ${max}`) }
    if (shots) await p.screenshot({ path: `${shots}/top-${w}-${view}-${+recent}${+school}${+dark}.png` })
    await close(p)
  }
  { const p = await open({ recent: true }), col = await p.$$eval('[data-testid=student-grid] [data-rank]', (l) => Object.fromEntries(l.map((e) => [e.dataset.rank, getComputedStyle(e).color])))
    ok(col[1] === col[2] && col[2] === col[3] && col[3] !== col[4] && col[4] === col[5], `④ 1~3위와 나머지 색이 다르다 ${col[1]} ${col[4]}`)
    await p.click('[data-chip=new]'); ok((await p.$$('[data-testid=student-grid] [data-rank]')).length === 0, '④ «새로»에는 순위가 없다')
    await p.evaluate(() => scrollTo(0, 1500)); await wait(600)
    ok(await p.evaluate(() => { const r = document.querySelector('[data-visit-counter]').getBoundingClientRect(); return r.top >= 0 && r.bottom < 90 && r.height > 10 }), '① 내려가도 방문 숫자가 보인다'); await close(p) }
  const ROOM = (g, origin, n) => ({ g, title: g, code: 'AB12', n, max: 30, since: 0, url: `${origin}/?room=AB12` })
  for (const [w, h] of [[320, 640], [390, 844], [1366, 768]]) for (const rooms of [[], [ROOM('racket-rush', 'https://tennis-battle.pages.dev', 2)], ['AB12', 'AB13', 'AB14'].map((code) => ({ ...ROOM('racket-rush', 'https://tennis-battle.pages.dev', 12), code, url: `https://tennis-battle.pages.dev/?room=${code}` }))]) {
    const p = await open({ w, h, rooms, school: true, ls: { 'simteacher:recent:v1': JSON.stringify(['racket-rush', 'sullae', 'gugu']) } }); await wait(1000)
    const pan0 = await p.$eval('[data-testid=today-pan] a', (e) => e.dataset.slug)
    const phone = w < 700, k = phone ? [3, 18] : [5, 15]
    const d = await p.evaluate(() => {
      const box = (e) => e.getBoundingClientRect(), vis = (q) => [...document.querySelectorAll(q)].filter((e) => e.offsetParent), cut = (e) => e.scrollHeight > e.clientHeight + 1 || e.scrollWidth > e.clientWidth + 1
      const li = vis('[data-testid=student-grid] > li'), chips = vis('[data-chip]'), logo = document.querySelector('header a img'), txt = logo.parentElement.querySelector('span'), c = document.querySelector('[data-visit-counter]'), tile = vis('[data-testid=rooms-tile]')[0], live = vis('[data-testid=live-room]')
      const last = c.lastElementChild
      return { cols: new Set(li.map((e) => Math.round(box(e).left))).size, n: li.length, chips: chips.length, rows: new Set(chips.map((e) => Math.round(box(e).top))).size, chipCut: chips.filter((e) => cut(e) || box(e).right > innerWidth).length,
        logo: [Math.round(box(logo).width), Math.round(box(logo).height)], off: Math.abs(box(logo).top + box(logo).height / 2 - (box(txt).top + box(txt).height / 2)), alt: logo.getAttribute('alt'), seen: logo.complete && logo.naturalWidth > 0, gap: Math.round(box(logo).left - box(txt).right),
        right: Math.round(box(c).right - box(last).right), edge: Math.round(innerWidth - box(c).right), pan: document.querySelector('[data-testid=today-pan] a').dataset.slug, first: li.find((e) => e.querySelector('[data-rank="1"]'))?.querySelector('a').dataset.slug,
        small: vis('[data-pan-name],[data-testid=rooms-tile] span').filter(cut).map((e) => e.textContent), tile: tile?.innerText.replace(/\s+/g, ' ') ?? '', same: tile ? Math.round(box(tile).top - box(document.querySelector('[data-testid=today-pan]')).top) : 0, lunch: vis('[data-testid=lunch-make]').filter((e) => [...document.querySelectorAll('[data-testid=school-today-open] *')].every((x) => !x.getBoundingClientRect().width || box(x).right <= box(e).left + 0.5)).length,
        out: live.filter((a) => [...a.querySelectorAll('*')].some((e) => box(e).right > box(a).right + 0.5)).length, live: live.length, links: document.querySelectorAll('[data-testid=student-grid] a[href^=https]').length, over: document.documentElement.scrollWidth - innerWidth, wide: [...document.querySelectorAll('header *, [data-testid=school-today] *')].filter((e) => e.offsetParent && box(e).right > innerWidth + 0.5).length }
    })
    const tag = `${w} 열린 방 ${rooms.length}`
    if (shots) await p.screenshot({ path: `${shots}/v3-${w}-${rooms.length}.png` })
    ok(d.cols === k[0] && d.n === k[1] && d.links > 100, `⑧ ${tag}: ${d.cols}칸 ${d.n}장 · HTML 링크 ${d.links}`)
    ok(d.chips === 10 && (!phone || d.rows === 2) && !d.chipCut && d.over <= 0 && !d.wide, `⑧ ${tag}: 종류 단추 ${d.chips}개 ${d.rows}줄 · 잘림 ${d.chipCut} · 가로 넘침 ${d.over} · 머리글·급식 밖 ${d.wide}`)
    ok(d.logo.join() === (phone ? '30,30' : '36,36') && d.off <= 1.5 && d.seen && d.alt === '' && d.gap >= 0 && d.gap <= 8, `⑨ ${tag}: 로고 ${d.logo} 그림 ${d.seen ? '뜸' : '안 뜸'} · 글자와 가운데 차이 ${d.off.toFixed(1)}px · 사이 ${d.gap}px`)
    ok(d.right <= 1 && (!phone || d.edge <= 17), `⑨ ${tag}: 방문 줄 오른쪽 정렬(끝까지 ${d.edge}px)`)
    ok(!!d.pan && d.pan !== d.first, `⑨ ${tag}: 오늘의 한 판 ${d.pan} ≠ 1위 ${d.first}`); ok(d.lunch === 1, `⑨ ${tag}: 급식 줄 «만들어 보기»(다른 것과 안 겹친다)`)
    if (phone) ok((rooms.length ? /테니스 대결 \d+명/ : /새 방 열기/).test(d.tile) && !d.same && !d.small.length, `⑩ ${tag}: 작은 칸 «${d.tile}» · 잘린 이름 ${d.small}`)
    ok(d.live === Math.min(rooms.length, 4) && !d.out, `⑩ ${tag}: 열린 방 ${d.live}칸 가운데 밖으로 나간 칸 ${d.out}`)
    { const all = rooms.reduce((a, r) => a + r.n, 0), v = await p.evaluate(() => { const box = (e) => e.getBoundingClientRect()
        for (const li of document.querySelectorAll('[data-testid=student-grid] > li')) li.className = 'min-w-0'   // 가린 카드까지 펴서 잰다
        const b = [...document.querySelectorAll('[data-testid=student-grid] [data-live]')], t = [...document.querySelectorAll('[data-view-only=student] [data-testid=continue-tiles] [data-live]')]
        return { b: b.map((e) => { const q = box(e), im = box(e.parentElement), f = e.parentElement.querySelector('[data-fresh-badge]'); return { slug: e.closest('a').dataset.slug, t: e.textContent, in: q.left >= im.left && q.right <= im.right && q.top >= im.top && q.height <= 20, hit: !!f && box(f).top < q.bottom } }), t: t.map((e) => e.textContent), hs: ((l) => Math.max(...l) - Math.min(...l))([...document.querySelectorAll('[data-testid=student-grid] [data-card-name]')].map((e) => box(e.closest('a')).height)), teacher: document.querySelectorAll('[data-view-only=teacher] [data-live]').length } })
      ok(v.hs < 1 && !v.teacher && (rooms.length ? v.b.length === 1 && v.b[0].slug === 'racket-rush' && v.b[0].t === `지금 ${all}명지금 ${all}명이 하고 있어요` && v.b[0].in && !v.b[0].hit && v.t.length === 1 : !v.b.length && !v.t.length), `⑪ ${tag}: 카드 표 ${JSON.stringify(v.b)} · 이어서 하기 ${v.t} · 카드 높이 차이 ${v.hs.toFixed(2)}px`)
      ok(p.boards === 1 || p.boards === 2, `⑪ ${tag}: 방 목록 읽기 ${p.boards}번(20초에 한 번)`); await p.reload({ waitUntil: 'networkidle2' }); await wait(1000); ok((await p.$eval('[data-testid=today-pan] a', (e) => e.dataset.slug)) === pan0, `⑨ ${tag}: 다시 열어도 같은 오늘의 한 판`) }
    if (!rooms.length) {
      for (let i = 0; i < 9 && (await p.evaluate(() => { const e = document.querySelector('[data-testid=more-games]'); if (!e?.offsetParent) return false; e.click(); return true })); i++) await wait(150)
      const nm = await p.$$eval('[data-testid=student-grid] [data-card-name]', (l) => { const v = l.filter((e) => e.offsetParent); return { n: v.length, all: l.length, h: [...new Set(v.map((e) => Math.round(e.getBoundingClientRect().height)))], cut: v.filter((e) => e.scrollHeight > e.clientHeight + 1 || e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent) } })
      ok(nm.n === nm.all && nm.h.length === 1 && !nm.cut.length, `⑧ ${tag}: 더 보기 끝까지 ${nm.n}/${nm.all}장 · 이름 높이 ${nm.h} · 잘린 이름 ${nm.cut.length} ${nm.cut.slice(0, 8)}`)
      for (const c of ['action', 'puzzle', 'sports', 'grow', 'board', 'rhythm', 'typing', 'study', 'new']) { await p.click(`[data-chip=${c}]`); const n = await p.$$eval('[data-testid=student-grid] > li', (l) => l.length); if (!(n >= 1 && (await p.$eval(`[data-chip=${c}]`, (e) => e.ariaPressed)) === 'true')) ok(false, `③ ${c} 단추`) }
      await p.click('[data-chip=all]'); await p.click('[data-testid=low-grade]'); const low = await p.$$eval('[data-testid=student-grid] > li', (l) => l.length); ok(low >= 18 && low < nm.all && (await p.$eval('[data-testid=low-grade]', (e) => e.ariaChecked)) === 'true', `⑧ ${tag}: «1·2학년만» ${low}곳`)
      if (phone) { await p.click('[data-testid=rooms-tile]'); await wait(1500); ok(await p.evaluate(() => { const r = document.querySelector('[data-testid=live-rooms]').getBoundingClientRect(); return r.top > 0 && r.top < innerHeight / 2 && document.querySelector('[data-testid=online-all]').ariaExpanded === 'true' }), `⑩ ${tag}: «새 방 열기» → 방 칸이 펼쳐진다`) }
    }
    ok(!p.errs.length, `⑩ ${tag}: 오류 ${p.errs[0] ?? 0}`); await close(p)
  }
  for (const w of [320, 360, 768, 1024, 1366, 1920]) { const p = await open({ w, h: 800, path: 'tools/' }); const r = await p.evaluate(() => { const e = document.querySelector('header [data-visit-counter]'), q = e.getBoundingClientRect(), m = document.querySelector('main h1, main h2').getBoundingClientRect(); return { t: e.innerText.replace(/\s+/g, ' '), right: q.right, in: e.scrollWidth <= e.clientWidth + 1, gap: m.top - document.querySelector('header').getBoundingClientRect().bottom } })
    ok(/오늘 방문.*누적.*오늘 이용/.test(r.t) && r.in && r.right <= w && r.gap >= 0, `① ${w} 다른 쪽(/tools/)에서도 «${r.t}» · 제목을 안 가린다(${Math.round(r.gap)}px)`); await close(p) }
  for (const w of [360, 1366]) { const p = await open({ w, h: 768, route: (u) => (/documents\/stats\//.test(u) ? 5000 : 0) }); await p.waitForFunction(() => /누적 [\d,]+/.test(document.querySelector('[data-visit-counter]').textContent), { timeout: 30000 }).catch(() => {})
    ok((await p.evaluate(() => window.__y)).length === 1 && /누적 [\d,]+/.test(await p.$eval('[data-visit-counter]', (e) => e.textContent)), `① ${w}: 숫자가 5초 늦어도 안 밀린다`); await close(p) }
  { const p = await open({ route: (u) => (/firestore\.googleapis/.test(u) ? -1 : 0) }); await wait(2500); ok(!(await p.$('[data-testid=student-grid] [data-rank]')), '④ 집계가 막히면 순위 숫자가 없다'); ok((await p.$$eval('[data-testid=student-grid] [data-views]', (l) => l.every((e) => !e.textContent))), '⑤ 누적도 지어내지 않는다'); await close(p) }
  { const p = await open({ ls: { 'ssam.hot': JSON.stringify({ t: Date.now() - 36e5, c: { kongkong: 9999, sullae: 9998 } }) }, route: (u) => (/firestore\.googleapis/.test(u) ? -1 : 0) }); await wait(1800); const first = await p.$eval('[data-testid=student-grid] a', (a) => a.dataset.slug); ok(first === 'kongkong' && !(await p.$('[data-testid=student-grid] [data-rank]')), '④ 지난번 기억만 있으면 그 차례로 보이되 숫자는 없다'); await close(p) }
  { const p = await open({}); await p.$eval('[data-testid=student-grid] a', (a) => { a.addEventListener('click', (e) => e.preventDefault()); a.click() }); await wait(500)
    ok((await p.evaluate(() => window.__y)).length === 1 && !(await p.$('[data-testid=continue-tiles]')), '③ 놀이를 눌러도 보고 있던 카드가 안 밀린다'); await p.reload({ waitUntil: 'networkidle2' }); ok((await p.$$('[data-view-only=student] [data-testid=continue-tiles] li')).length === 1, '③ 다시 들어오면 이어서 하기에 있다')
    await p.evaluate(() => document.querySelector('[data-view-only=student] [data-testid=continue-clear]').click()); await wait(300); ok(!(await p.evaluate(() => [...document.querySelectorAll('[data-testid=continue-tiles]')].some((e) => e.offsetParent))), '③ 지우기를 누르면 칸이 사라진다'); await close(p) }
  if (av.includes('--visit')) for (const view of ['student', 'teacher']) { const p = await open({ view }); await wait(1500); const v = () => p.writes.filter((x) => /documents\/stats\//.test(x)).length; const a = v()
    await p.click('[data-testid=menu-more]'); await wait(400); await p.reload({ waitUntil: 'networkidle2' }); await wait(1500); ok(a === 1 && v() === 1, `⑦ ${view}: 방문 기록 ${a}번 · 더 보기를 열고 새로 고쳐도 ${v()}번`); await close(p) }
} finally { await b.close() }
console.log(fails.length ? `FAIL (${fails.length})\n- ${fails.join('\n- ')}` : 'PASS'); process.exit(fails.length ? 1 : 0)
