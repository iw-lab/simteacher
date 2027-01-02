// 방문자 수(오늘·전체)는 상단 머리글에 있다 — 2026-10-23 «총 방문자와 오늘 방문자 수를 상단으로 올리자».
// 바닥글로 되돌아가거나 두 곳에 같이 그려지면(조회가 두 번 나간다) 빨갛다.
import { describe, it, expect, vi } from 'vitest'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')

describe('방문자 수 자리', () => {
  it('머리글에 딱 한 번, 숨는 «더 보기» 칸 밖에 그린다(2027-01-02 «늘 보이게») — 둘이면 방문이 두 번 세진다', () => {
    const h = read('src/components/layout/Header.tsx')
    expect(h.match(/<VisitCounter\b/g)).toHaveLength(1)
    expect(h.indexOf('<VisitCounter')).toBeLessThan(h.indexOf('id="more-panel"'))
    expect(h.match(/<VisitCounter className="([^"]*)"/)![1]).not.toMatch(/hidden/)
    const all = execFileSync('git', ['grep', '-l', '<VisitCounter', '--', 'src'], { encoding: 'utf8' }).trim().split('\n')
    expect(all).toEqual(['src/components/layout/Header.tsx'])
  })
  it('숫자가 오기 전에도 줄을 그려 자리를 잡는다', () => {
    expect(read('src/components/community/VisitCounter.tsx')).not.toMatch(/return null/)
  })
  it('바닥글에는 없다(한 곳만)', () => {
    expect(read('src/components/layout/Footer.tsx')).not.toMatch(/VisitCounter/)
  })
})

// 2026-12-17 사용자 «껐다 다시 키면 세야지» — localStorage 로 되돌리면(하루 한 번) 빨갛다.
describe('방문 세는 법', () => {
  const store = () => {
    const m = new Map<string, string>()
    return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) }
  }
  it('새로고침은 안 세고, 껐다 다시 켜면 또 센다', async () => {
    let n = 0
    vi.stubGlobal('fetch', async () => (n++, new Response('{}')))
    const { recordVisit } = await import('../src/lib/community')
    const win = { localStorage: store(), sessionStorage: store() }
    vi.stubGlobal('window', win)
    await recordVisit()
    await recordVisit()
    expect(n).toBe(1)
    win.sessionStorage = store() // 탭을 닫았다 다시 연 것
    await recordVisit()
    expect(n).toBe(2)
    vi.unstubAllGlobals()
  })
})
