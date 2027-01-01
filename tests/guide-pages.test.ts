// 하나하나 소개(/guide/)·모아 보기(/topic/) — 2026-12-31. 빠진 곳·겹친 제목·«게임» 낱말·빈 갈래를 잡는다.
import { describe, it, expect } from 'vitest'
import { existsSync, readFileSync } from 'node:fs'
import { learningSites, teacherTools } from '../src/data/projects'
import { GUIDES, guideDescription, guideHref, guideTitle, relatedGuides } from '../src/lib/guide'
import { TOPICS, topicGuides } from '../src/lib/topics'
import { plain } from '../src/lib/plain'

const GAME = /게임|game/i
const OUT = process.env.OUT_DIR || 'out'

describe('소개 쪽 자료', () => {
  it('공개한 놀이·도구가 하나도 빠지지 않고 주소가 겹치지 않는다', () => {
    const want = [...learningSites, ...teacherTools].filter((s) => s.url).map((s) => s.slug).sort()
    expect(GUIDES.map((g) => g.slug).sort()).toEqual(want)
    expect(new Set(GUIDES.map((g) => g.key)).size).toBe(GUIDES.length)
    for (const g of GUIDES) expect(g.key, g.slug).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/i)
  })
  it('«게임»이 주소·제목·설명·본문 어디에도 없다(학교 망 필터)', () => {
    for (const g of GUIDES) {
      const text = [g.key, guideTitle(g), guideDescription(g), g.description, ...g.features].join('\n')
      expect(text.match(GAME)?.[0], g.slug).toBeUndefined()
    }
    for (const t of TOPICS) expect(JSON.stringify(t)).not.toMatch(GAME)
  })
  it('바꾼 말의 조사가 맞다', () => {
    expect(plain('리듬 게임입니다. 이 게임은 게임을 게임으로')).toBe('리듬 놀이입니다. 이 놀이는 놀이를 놀이로')
    expect(plain('실시간 «게임»이 열리고 게임이 멈추면')).toBe('실시간 «놀이»가 열리고 놀이가 멈추면')
    expect(plain('보드게임이라 쉽다')).toBe('보드놀이라 쉽다')
  })
  it('제목·설명이 서로 다르고 정규 수업용으로 읽히는 말이 없다(2026-10-24)', () => {
    const titles = GUIDES.map(guideTitle), descs = GUIDES.map(guideDescription)
    expect(new Set(titles).size).toBe(titles.length)
    expect(new Set(descs).size).toBe(descs.length)
    for (const d of descs) expect(d).not.toMatch(/[!?.…]\./)   // «로켓 발사!. 대상» 처럼 마침표가 겹치지 않는다
    const all = [...titles, ...descs, ...TOPICS.flatMap((t) => [t.title, t.h1, t.lead])].join('\n')
    for (const b of ['수업에 바로', '한 시간 수업', '정규 수업용', '심의 불필요', '심의 대상 아님']) expect(all).not.toContain(b)
  })
  it('모아 보기 갈래는 4곳 이상일 때만 · 비슷한 곳은 자기를 빼고 준다', () => {
    for (const t of TOPICS) expect(topicGuides(t).length, t.key).toBeGreaterThanOrEqual(4)
    for (const g of GUIDES) expect(relatedGuides(g).some((r) => r.slug === g.slug)).toBe(false)
  })
})

// 선생님용 한 장(2027-01-01) — 종이에 박힌 QR 은 고칠 수 없다. 가리키는 소개 쪽이 사라지거나 이름이 바뀌면 여기서 멈춘다.
describe('선생님용 한 장', () => {
  const src = readFileSync('src/app/first-week/page.tsx', 'utf8')
  const keys = [...(src.match(/const KEYS = \[([^\]]*)\]/)?.[1] ?? '').matchAll(/'([^']+)'/g)].map((m) => m[1])
  it('QR 이 가리키는 소개 쪽 셋이 그대로 있다', () => {
    expect(keys).toEqual(['iwpick', 'draw-guess-class', 'tajawangguk'])
    for (const k of keys) expect(GUIDES.some((g) => g.key === k), k).toBe(true)
  })
  it.runIf(existsSync(`${OUT}/guide`))('구운 쪽·PDF·그림이 나간다', () => {
    for (const p of ['first-week/index.html', 'print/first-week.pdf', 'print/first-week.webp', ...keys.map((k) => `guide/${k}/index.html`)]) expect(existsSync(`${OUT}/${p}`), p).toBe(true)
    expect(readFileSync(`${OUT}/print/first-week.pdf`).subarray(0, 5).toString()).toBe('%PDF-')
  })
})

describe.runIf(existsSync(`${OUT}/guide`))('빌드된 소개 쪽', () => {
  const html = (p: string) => readFileSync(`${OUT}/${p}/index.html`, 'utf8')
  it('소개 쪽마다 바깥 링크·그림·구조화 데이터가 HTML 에 있다(스크립트를 안 돌리는 검색 로봇·AI 도 읽게)', () => {
    for (const g of GUIDES) {
      const h = html(`guide/${g.key}`)
      expect(h, g.slug).toContain('application/ld+json')
      expect(h, g.slug).toContain(`href="${g.url.replace(/&/g, '&amp;')}"`)
      const ld = JSON.parse(h.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)![1])
      expect(ld[0].name).toBe(g.name)
    }
  })
  it('모든 소개 쪽이 모아 보기나 포트폴리오에서 링크로 닿는다', () => {
    const linked = [html('portfolio'), ...TOPICS.map((t) => html(`topic/${t.key}`))].join('')
    for (const g of GUIDES) expect(linked, g.slug).toContain(`href="${guideHref(g.slug)}"`)
  })
})
