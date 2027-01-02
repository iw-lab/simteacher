#!/usr/bin/env node
// «이런 놀이 만들어 주세요»와 «해 봤어요»를 진짜 화면에서 처음부터 끝까지 눌러 본다 — 에뮬레이터 전용(진짜 Firestore 를 건드리지 않는다).
//   ① 첫 화면 선생님 띠: 전화번호는 안 보내진다 · 보내면 고마워요 ② 주인이 보기 전에는 /wish/ 에 안 보인다 ③ 주인 «보이기» → 보인다
//   ④ 나도 필요해요 +1 · 새로 고쳐도 눌림 · 기억을 지우고 또 눌러도 안 는다 · 다른 기기는 +1 ⑤ 만드는 중 → 나왔어요 + 바로 하기 ⑥ 부탁 10개면 꽉 찼어요
//   ⑦ 해 봤어요: 누르면 합계 +1 · 같은 날 또 눌러도 그대로 · 놀이는 안 열린다
// 쓰기(자바 21 · 에뮬레이터용 빌드가 out 에 있을 때):
//   NEXT_PUBLIC_EMULATOR=1 npx next build   (자리를 바꾸려면 NEXT_PUBLIC_EMULATOR_FS · NEXT_PUBLIC_EMULATOR_AUTH)
//   firebase emulators:exec --only firestore,auth --project demo-rules 'node tools/check-wish-flow.mjs http://localhost:4177/ [사진 폴더]'
import { createRequire } from 'node:module'
import { readFileSync } from 'node:fs'
import { randomBytes } from 'node:crypto'
import os from 'node:os'
const puppeteer = createRequire(os.homedir() + '/.claude/skills/game-builder/')('puppeteer')
const url = (process.argv[2] || 'http://localhost:4177/').replace(/\/?$/, '/'), dir = process.argv[3]
const FS = process.env.FIRESTORE_EMULATOR_HOST, AUTH = process.env.FIREBASE_AUTH_EMULATOR_HOST
if (!FS || !AUTH) { console.error('✖ 에뮬레이터 안에서만 돈다(emulators:exec)'); process.exit(1) }
const docs = `http://${FS}/v1/projects/demo-rules/databases/(default)/documents`, admin = { authorization: 'Bearer owner', 'content-type': 'application/json' }
const doc = async (p) => (await (await fetch(`${docs}/${p}`, { headers: admin })).json()).fields ?? {}
const owner = readFileSync('firestore.rules', 'utf8').match(/function ownerUid\(\)[^'"]*['"]([^'"]+)/)[1]
const email = 'owner@example.test', pass = randomBytes(9).toString('hex')   // 에뮬레이터 안에서만 쓰고 버린다
await fetch(`http://${AUTH}/identitytoolkit.googleapis.com/v1/projects/demo-rules/accounts`, { method: 'POST', headers: admin, body: JSON.stringify({ localId: owner, email, password: pass }) })
const fails = [], ok = (c, m) => { console.log(`${c ? '✅' : '❌'} ${m}`); if (!c) fails.push(m) }
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const b = await puppeteer.launch({ headless: 'new', timeout: 240000 })
const person = async () => { const p = await (await b.createBrowserContext()).newPage(); await p.setViewport({ width: 1366, height: 900 }); return p }
const go = (p, path) => p.goto(url + path, { waitUntil: 'networkidle2', timeout: 120000 })
const text = (p) => p.evaluate(() => document.querySelector('main')?.innerText ?? document.body.innerText)
const has = (p, t, ms = 15000) => p.waitForFunction((x) => document.body.innerText.includes(x), { timeout: ms }, t).then(() => true, () => false)
const press = async (p, sel) => { await p.waitForSelector(sel, { timeout: 15000 }); await p.$eval(sel, (e) => e.scrollIntoView({ block: 'center' })); await p.click(sel) }
const needBtn = (p) => p.evaluate(() => { const e = [...document.querySelectorAll('button')].find((x) => /나도 필요해요/.test(x.textContent)); return e ? { t: e.textContent.trim(), on: e.ariaPressed } : null })
const clickNeed = (p) => p.evaluate(() => [...document.querySelectorAll('button')].find((x) => /나도 필요해요/.test(x.textContent)).click())
try {
  const a = await person(), o = await person(), c = await person(), WHAT = '모둠이 이어서 푸는 낱말 놀이'
  await go(a, '?view=teacher')
  await press(a, '#wish-what-c'); await a.type('#wish-what-c', '010 1234 5678 로 알려 주세요'); await a.keyboard.press('Enter')
  ok(await has(a, '연락처는 적지 마세요') && !(await doc('wishMeta/count')).wait, '① 전화번호가 있으면 안 보내진다')
  await a.click('#wish-what-c', { count: 3 }); await a.type('#wish-what-c', WHAT)
  if (dir) await a.screenshot({ path: `${dir}/wish-form.png` })
  await a.keyboard.press('Enter'); ok(await has(a, '고마워요'), '① 보내면 고마워요'); ok((await doc('wishMeta/count')).wait?.integerValue === '1', '① 기다리는 글 1')
  await go(a, '?view=teacher'); await press(a, '#wish-what-c'); await a.type('#wish-what-c', '하나 더 보내기'); await a.keyboard.press('Enter')
  ok((await has(a, '하루에 한 개만')) && (await doc('wishMeta/count')).wait?.integerValue === '1', '① 같은 날 두 번째는 «하루에 한 개만» · 그대로 1')
  await go(a, 'wish/'); ok((await has(a, '아직 올라온 부탁이 없어요')) && !(await text(a)).includes(WHAT), '② 주인이 보기 전에는 안 보인다')
  await go(o, 'admin/'); ok(!(await o.$('[data-testid=wish-admin]')), '② 로그인 전에는 관리 칸이 없다')
  await o.type('input[type=email]', email); await o.type('input[type=password]', pass); await o.keyboard.press('Enter')
  ok(await has(o, WHAT), '③ 주인 화면에 기다리는 글'); if (dir) await (await o.$('[data-testid=wish-admin]')).screenshot({ path: `${dir}/wish-admin.png` })
  await press(o, '[data-testid=wish-show]'); await o.waitForSelector('[data-testid=wish-row][data-status=show]', { timeout: 15000 })
  await go(a, 'wish/'); ok(await has(a, WHAT), '③ 보이기 → /wish/ 에 보인다')
  await clickNeed(a); await wait(1500); ok((await needBtn(a)).t.endsWith('1') && (await needBtn(a)).on === 'true', `④ ${JSON.stringify(await needBtn(a))}`)
  await a.reload({ waitUntil: 'networkidle2' }); await has(a, WHAT); ok((await needBtn(a)).on === 'true', '④ 새로 고쳐도 눌려 있다')
  await a.evaluate(() => localStorage.removeItem('simteacher:wish-needed:v1')); await a.reload({ waitUntil: 'networkidle2' }); await has(a, WHAT); await clickNeed(a); await wait(1500)
  await go(c, 'wish/'); await has(c, WHAT); ok((await needBtn(c)).t.endsWith('1'), '④ 기억을 지우고 또 눌러도 그대로 1'); await clickNeed(c); await wait(1500); ok((await needBtn(c)).t.endsWith('2'), '④ 다른 기기는 2')
  if (dir) await c.screenshot({ path: `${dir}/wish-board.png` })
  await press(o, '[data-testid=wish-making]'); await o.waitForSelector('[data-status=making]', { timeout: 15000 }); await go(c, 'wish/'); ok(await has(c, '만드는 중'), '⑤ 만드는 중')
  await o.select('[data-testid=wish-row] select', 'kongkong'); await press(o, '[data-testid=wish-done]'); await o.waitForSelector('[data-status=done]', { timeout: 15000 })
  await go(c, 'wish/'); ok((await has(c, '나왔어요')) && (await has(c, '바로 하기')), '⑤ 나왔어요 + 바로 하기')
  const m = await doc('wishMeta/count'); ok(m.wait.integerValue === '0' && m.show.integerValue === '0', '⑤ 기다림 0 · 보임 0 으로 맞다')
  await fetch(`${docs}/wishMeta/count`, { method: 'PATCH', headers: admin, body: JSON.stringify({ fields: { wait: { integerValue: '0' }, show: { integerValue: '10' }, last: { stringValue: 'x' } } }) })
  await go(c, '?view=teacher'); ok((await has(c, '지금은 부탁이 꽉 찼어요')) && !(await c.$('#wish-what-c')), '⑥ 10개면 꽉 찼어요 · 칸이 없다')
  await go(c, '?view=student'); const n = (await b.pages()).length, slug = await c.$eval('[data-testid=student-grid] [data-tried]', (e) => e.closest('li').querySelector('a').dataset.slug)
  const sum = async () => Number((await doc('triedSum/total')).c?.mapValue?.fields?.[slug]?.integerValue ?? 0)
  await press(c, '[data-testid=student-grid] [data-tried]'); await wait(1500); ok((await sum()) === 1 && (await b.pages()).length === n, `⑦ 해 봤어요 → 합계 ${await sum()} · 놀이는 안 열린다`)
  await c.click('[data-testid=student-grid] [data-tried]').catch(() => {}); await wait(800); await c.reload({ waitUntil: 'networkidle2' }); await wait(800)
  ok(await c.evaluate((s) => document.querySelector(`[data-testid=student-grid] a[data-slug="${s}"]`)?.closest('li').querySelector('[data-tried]').ariaPressed, slug) !== 'false' && (await sum()) === 1, '⑦ 또 눌러도 1 · 새로 고쳐도 눌림')
} catch (e) { fails.push(String(e.message)); console.log('❌', e.message) } finally { await b.close() }
console.log(fails.length ? `FAIL (${fails.length})` : 'PASS'); process.exit(fails.length ? 1 : 0)
