#!/usr/bin/env node
// 맨 위 인기 순위 줄 실측 — 2026-10-23 «자동으로 다음 순위로 넘어가게 · 일정 간격 두고» → «글자 깨진다 7개로 줄이고 7개 한번에 넘어가게».
//   ① 넓은 화면(1280·1600)에 카드가 한 번에 7장 온전히 보인다 · 폰(390)은 3장 · 카드 이름이 잘리지 않을 만큼 넓다(≥140px)
//   ② 가만히 두면 간격마다 «한 화면(7장)씩» 넘어간다 — 넘어간 뒤 첫 카드가 8등
//   ③ 마우스를 올려 두면 멈춘다
//   ④ 끝에서 1등으로 돌아갈 때 되감지 않는다(중간 위치를 지나지 않고 바로 0) — «다시 뒤감기 말고 1번부터 시작»
//   ⑥ 넘기기 단추 «‹» 는 1등 카드 왼쪽 가운데, «›» 는 7등 카드 오른쪽 가운데 — 2026-10-23 «그게 더 직관적이야»
//   ⑤ 아래 카드(학습 게임·선생님 프로그램) 하나하나 밑에 «누적 N번» 조회수가 있다 — 2026-10-23 «모든 카드 밑에 누적 조회수»
//   ⑦ 새로 올리거나 크게 고친 곳이 3칸마다 한 자리 — 첫 7장에 2곳 · 당겨 온 카드엔 순위 숫자가 없다 · 목록도 마지막 소식 순(2026-12-25)
//   ⑧ 딱지가 썸네일을 가리지 않는다(2026-12-25 «썸네일 가림»)
// 쓰기: node tools/check-popular-strip.mjs <주소>   (종료코드 0 통과 · 1 실패)
import { createRequire } from 'node:module'
import os from 'node:os'
const puppeteer = createRequire(os.homedir() + '/.claude/skills/game-builder/')('puppeteer')
const url = process.argv[2] || 'http://localhost:4177/'
const fails = []
const b = await puppeteer.launch({ headless: 'new', timeout: 240000 })
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
async function open(w) {
  const p = await b.newPage(); p.setDefaultNavigationTimeout(240000)
  await p.setViewport({ width: w, height: 900 })
  await p.goto(url, { waitUntil: 'networkidle2' })
  await p.waitForSelector('[data-testid=popular-rail] a', { timeout: 20000 })
  return p
}
const visible = (p) => p.$eval('[data-testid=popular-rail]', (el) => {
  const r = el.getBoundingClientRect()
  return [...el.children].filter((li) => { const c = li.getBoundingClientRect(); return c.left >= r.left - 4 && c.right <= r.right + 4 }).length
})
for (const [w, lo, hi] of [[390, 3, 3], [1280, 7, 7], [1600, 7, 7]]) {
  const p = await open(w)
  const n = await visible(p)
  console.log(`① ${w}px 한 번에 ${n}장`)
  const over = await p.$$eval('[data-fresh-badge]', (els) => ({ n: els.length, bad: els.filter((e) => { const g = e.closest('a').querySelector('img').parentElement.getBoundingClientRect(), r = e.getBoundingClientRect(); return r.top < g.bottom - 1 || e.scrollWidth > e.clientWidth + 1 }).length }))
  console.log(`⑧ ${w}px 딱지 ${over.n}개 · 그림을 가리거나 잘린 것 ${over.bad}개`)
  const skew = await p.$$eval('[data-testid=popular-rail] > li', (lis) => lis.filter((l) => { const n = l.querySelector('p.font-bold'), c = [...l.querySelectorAll('p')].find((x) => x.textContent.startsWith('48시간')); return Math.abs(n.getBoundingClientRect().left - c.getBoundingClientRect().left) > 2 }).length)
  if (skew) fails.push(`⑧ ${w}px «48시간» 글자가 이름과 왼쪽 줄이 안 맞는다 ${skew}장`)
  if (over.bad) fails.push(`⑧ ${w}px «새 소식»·«새로 나옴» 딱지가 그림을 가리거나 잘린다 ${over.bad}개`)
  if (n < lo || n > hi) fails.push(`① ${w}px ${n}장 (기대 ${lo}~${hi})`)
  if (w >= 1280) {
    const cw = await p.$eval('[data-testid=popular-rail] > li', (li) => li.getBoundingClientRect().width)
    if (cw < 140) fails.push(`① ${w}px 카드 너비 ${Math.round(cw)}px (글자가 깨진다 · ≥140)`)
  }
  if (w === 1280) {
    const a = await p.evaluate(() => {
      // 맥이 바쁘면 재기 전에 저절로 넘어가 있다 — 처음으로 돌려놓고 같은 순간에 잰다(2026-12-25)
      const el0 = document.querySelector('[data-testid=popular-rail]'); el0.style.scrollBehavior = 'auto'; el0.scrollLeft = 0; el0.style.scrollBehavior = ''
      const rail = document.querySelector('[data-testid=popular-rail]').getBoundingClientRect()
      const plain = (r) => r && { left: r.left, right: r.right, top: r.top, width: r.width, height: r.height }
      const box = (id) => plain(document.querySelector(`[data-testid=${id}]`)?.getBoundingClientRect())
      const prev = box('popular-prev'), next = box('popular-next')
      const cards = [...document.querySelectorAll('[data-testid=popular-rail] > li')].map((li) => plain(li.getBoundingClientRect()))
      return { rail: { top: rail.top, bottom: rail.bottom, mid: (rail.top + rail.bottom) / 2 }, prev, next, first: cards[0], seventh: cards[6] }
    })
    const ok = (b, side) => b && b.width > 0 && Math.abs(b.top + b.height / 2 - a.rail.mid) < 12 &&
      (side === 'L' ? b.left + b.width / 2 <= a.first.left + 4 : b.left + b.width / 2 >= a.seventh.right - 4)
    console.log(`⑥ ‹ ${a.prev ? Math.round(a.prev.left) : '없음'} · › ${a.next ? Math.round(a.next.left) : '없음'} · 줄 가운데 ${Math.round(a.rail.mid)}`)
    if (!ok(a.prev, 'L')) fails.push('⑥ «‹» 단추가 1등 카드 왼쪽 가운데에 없다')
    if (!ok(a.next, 'R')) fails.push('⑥ «›» 단추가 7등 카드 오른쪽 가운데에 없다')
    await p.waitForSelector('#learning-sites [data-views]', { timeout: 15000 }).catch(() => {})
    const v = await p.evaluate(() => {
      const learn = [...document.querySelectorAll('#learning-sites a[target=_blank]')].filter((a) => a.querySelector('img'))
      const tools = [] // 선생님 책상 프로그램은 /tools 로 갔다(2026-10-24) — 그쪽은 check-tools-split 이 본다
      const miss = [...learn, ...tools].filter((c) => !/누적 [\d,]+번/.test(c.querySelector('[data-views]')?.textContent || ''))
      return { cards: learn.length + tools.length, miss: miss.length, ex: miss[0]?.querySelector('h3')?.textContent || '' }
    })
    console.log(`⑤ 카드 ${v.cards}장 중 조회수 없는 카드 ${v.miss}장`)
    if (!v.cards) fails.push('⑤ 아래 카드를 못 찾았다')
    else if (v.miss) fails.push(`⑤ 누적 조회수가 없는 카드 ${v.miss}장(예: ${v.ex})`)
    const fr = await p.evaluate(() => {
      const lis = [...document.querySelectorAll('[data-testid=popular-rail] > li')]
      const dates = [...document.querySelectorAll('#learning-sites a[data-slug] time')].map((x) => x.dateTime)
      const cut = new Date(Date.now() - 12 * 864e5).toISOString().slice(0, 10)
      const clip = [...document.querySelectorAll('[data-fresh-badge]')].slice(0, 7).filter((e) => { const a = e.getBoundingClientRect(), c = e.closest('a').getBoundingClientRect(); return a.left < c.left || a.right > c.right }).length
      return { recent: dates.filter((d) => d.slice(0, 10) > cut).length, first7: lis.slice(0, 7).filter((l) => l.dataset.fresh).length, names: lis.slice(0, 7).map((l) => (l.querySelector('p')?.textContent || '') + (l.dataset.promoted ? '*' : '')),
        fake: lis.filter((l) => l.dataset.promoted && l.querySelector('[data-rank-badge]')).length, clip,
        // 새로 나옴 → 새 소식 → 나머지(2026-12-28). 새 소식끼리는 48시간 클릭 많은 순(순위 줄에 적힌 수)
        order: (() => { const k = { new: 0, updated: 1 }, up = (a) => a.every((x, i) => !i || a[i - 1] <= x); const list = [...document.querySelectorAll('#learning-sites a[data-slug] time')].map((x) => k[x.dataset.fresh] ?? 2), pro = lis.filter((l) => l.dataset.promoted);
          return list.includes(0) && up(list) && up(pro.map((l) => k[l.dataset.fresh] ?? 2)) && up(pro.filter((l) => l.dataset.fresh === 'updated').map((l) => -Number((l.textContent.match(/48시간 ([\d,]+)번/) || [0, '0'])[1].replace(/,/g, '')))) })() }
    })
    console.log(`⑦ 14일 안 소식 ${fr.recent}곳 · 첫 7장에 ${fr.first7}곳 · ${fr.names.join(' | ')}`)
    if (fr.recent >= 9 && fr.first7 < 2) fails.push(`⑦ 새 소식이 ${fr.recent}곳인데 첫 7장에 ${fr.first7}곳뿐`)
    if (fr.fake) fails.push(`⑦ 당겨 온 카드에 순위 숫자 ${fr.fake}장`)
    if (!fr.order) fails.push('⑦ 새로 나옴 → 새 소식(48시간 클릭 순) → 나머지 순서가 아니다')
    if (fr.clip) fails.push(`⑦ 딱지가 카드 밖으로 나간다 ${fr.clip}장`)
    const ms = Number(await p.$eval('[data-testid=popular-rail]', (el) => el.dataset.autoMs || 0))
    const x0 = await p.$eval('[data-testid=popular-rail]', (el) => { el.style.scrollBehavior = 'auto'; el.scrollLeft = 0; el.style.scrollBehavior = ''; return el.scrollLeft })
    // 첫 넘김이 시작되는 순간을 잡고(간격 안에 두 번 넘어가는 것을 세지 않도록) 부드럽게 멈출 때까지 기다린다
    const t0 = Date.now()
    while (Date.now() - t0 < (ms || 4000) + 1500) {
      if (Math.abs((await p.$eval('[data-testid=popular-rail]', (el) => el.scrollLeft)) - x0) > 4) break
      await wait(100)
    }
    await wait(1200)
    const x1 = await p.$eval('[data-testid=popular-rail]', (el) => el.scrollLeft)
    const firstRank = await p.$eval('[data-testid=popular-rail]', (el) => {
      const r = el.getBoundingClientRect()
      const li = [...el.children].find((c) => c.getBoundingClientRect().left >= r.left - 2)
      return li ? Number(li.dataset.pos) : null
    })
    console.log(`② 간격 ${ms}ms · scrollLeft ${x0} → ${x1} · 첫 카드 ${firstRank}번째`)
    if (!ms || ms < 2000 || ms > 8000) fails.push(`② 간격 ${ms}ms (2~8초여야)`)
    if (!(x1 > x0)) fails.push('② 자동으로 넘어가지 않는다')
    else if (firstRank !== 8) fails.push(`② 한 번에 7장 넘기지 않는다(넘긴 뒤 첫 카드 ${firstRank}번째)`)
    const box = await p.$eval('[data-testid=popular-rail]', (el) => { const r = el.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 } })
    await p.mouse.move(box.x, box.y)
    await wait(600)
    const h0 = await p.$eval('[data-testid=popular-rail]', (el) => el.scrollLeft)
    await wait((ms || 4000) * 2 + 500)
    const h1 = await p.$eval('[data-testid=popular-rail]', (el) => el.scrollLeft)
    console.log(`③ 마우스 올림 · scrollLeft ${h0} → ${h1}`)
    if (h1 !== h0) fails.push('③ 마우스를 올려 둬도 넘어간다')
    await p.mouse.move(0, 0)
    // 맨 끝으로 보내 두고 다음 넘김 동안 위치를 30ms 마다 찍는다
    const trace = await p.$eval('[data-testid=popular-rail]', (el, ms) => new Promise((res) => {
      el.style.scrollBehavior = 'auto'; el.scrollLeft = el.scrollWidth; el.style.scrollBehavior = ''
      const max = el.scrollLeft, xs = []
      const id = setInterval(() => { xs.push(Math.round(el.scrollLeft)) }, 30)
      setTimeout(() => { clearInterval(id); res({ max, xs }) }, ms + 600)
    }), ms || 4000)
    const mid = trace.xs.filter((x) => x > 4 && x < trace.max - 4)
    const back = trace.xs.some((x) => x <= 4)
    console.log(`④ 끝(${trace.max}) → ${back ? 0 : '안 돌아옴'} · 중간 위치 ${mid.length}번`)
    if (mid.length) fails.push(`④ 1등으로 되감는다(중간 위치 ${mid.length}번 지남)`)
    else if (!back) fails.push('④ 끝에서 1등으로 돌아가지 않는다')
  }
  await p.close()
}
await b.close()
console.log(fails.length ? `FAIL (${fails.length})\n- ${fails.join('\n- ')}` : 'PASS')
process.exit(fails.length ? 1 : 0)
