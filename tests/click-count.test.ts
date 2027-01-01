// 게임 클릭이 빠짐없이 세어지나 — 2026-12-17 사용자 «들어온 사람보다 게임한 게 더 작네 · 모든 게임 클릭률 맞지?»
import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { clickWrites, sumClicks } from '../src/lib/click-writes'

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')
describe('게임 클릭 집계', () => {
  it('한 번 누르면 네 문서에 +1', () => {
    const w = clickWrites('r', 'a-b', '가', '20261217')
    expect(w.map((x) => x.update.name)).toEqual(['r/clicksDaily/20261217__a-b', 'r/clicks/a-b', 'r/clickSum/20261217', 'r/clickSum/total'])
    expect(w[2].updateTransforms[0].fieldPath).toBe('c.`a-b`')
  })
  it('인쇄한 한 장 QR(sheet-*)과 인스타그램 링크(insta-*)는 따로만 세고 «오늘 이용»·인기 순위 합계에는 안 넣는다', () => {
    const w = clickWrites('r', 'sheet-home', '가', '20270101')
    expect(w.map((x) => x.update.name)).toEqual(['r/clicksDaily/20270101__sheet-home', 'r/clicks/sheet-home'])
    expect(clickWrites('r', 'insta-home', '가', '20270101').map((x) => x.update.name)).toEqual(['r/clicksDaily/20270101__insta-home', 'r/clicks/insta-home'])
    // 놀이 이름이 sheet- · insta- 로 시작하면 그 놀이의 이용이 통째로 안 세어진다
    expect(read('src/data/projects.ts')).not.toMatch(/slug: '(?:sheet|insta)-/)
    const only = read('src/lib/community.ts').match(/export function countOnly[\s\S]*?\n}/)?.[0] ?? ''
    expect(only).toMatch(/restCommitClick\(/)
    expect(only).not.toMatch(/pushRecent/)
  })
  it('학교 망에서도 세게 REST 를 먼저 쓴다', () =>
    expect(read('src/lib/community.ts')).toMatch(/export function recordClick[\s\S]{0,500}void restCommitClick\(/))
  it('앱 주소로 나가는 링크는 전부 센다', () => {
    const files = execFileSync('git', ['ls-files', 'src/**/*.tsx'], { encoding: 'utf8' }).trim().split('\n').filter((f) => !f.includes('/admin/'))
    const miss: string[] = []
    let seen = 0
    for (const f of files)
      for (const m of read(f).replace(/^\s*\/\/.*$/gm, '').matchAll(/<(?:motion\.)?a\b[^<]*?href=\{[^\n]*?(?:\b(?:site|tool|WHILEPLAY|ARTON|w|r)\??\.(?:url|altUrl)|playUrl\()[\s\S]*?\n?[^\n]*className=/g)) {
        seen++
        if (!/onClick=/.test(m[0])) miss.push(`${f}: ${m[0].slice(0, 80)}`)
      }
    expect(seen).toBeGreaterThan(8)
    expect(miss).toEqual([])
  })
  it('«오늘 이용» = 게임·도구를 모두 더한다', () => {
    expect(sumClicks({ a: 3, tool: 5, b: 2 })).toBe(10)
    const v = read('src/components/community/VisitCounter.tsx')
    expect(v).toMatch(/오늘 이용 </)
    expect(v).toMatch(/sumClicks\(await fetchTodayClicks\(\)\)/) // 도구를 다시 빼면 빨강
  })
  it('머리글 숫자는 들어올 때 한 번만 읽는다(자동 갱신 없음)', () =>
    expect(read('src/components/community/VisitCounter.tsx')).not.toMatch(/onSnapshot|setInterval|visibilitychange/))
})
