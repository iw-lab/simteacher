// 방문자 수(오늘·전체)는 상단 머리글에 있다 — 2026-10-23 «총 방문자와 오늘 방문자 수를 상단으로 올리자».
// 바닥글로 되돌아가거나 두 곳에 같이 그려지면(조회가 두 번 나간다) 빨갛다.
import { describe, it, expect, vi } from 'vitest'
import { readFileSync } from 'node:fs'

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')

describe('방문자 수 자리', () => {
  it('머리글에 그린다', () => {
    expect(read('src/components/layout/Header.tsx')).toMatch(/<VisitCounter\b/)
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
