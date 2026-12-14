// 막힌 사이트 표시 — 네트워크 오류 = 막힘 · 응답 = 열림 · 느림 = 모름(막힘으로 치지 않는다)
import { describe, it, expect, beforeEach, vi } from 'vitest'
import { probe, _resetReachCache } from '../src/lib/reachability'

beforeEach(() => _resetReachCache())
describe('probe', () => {
  it('응답이 오면 열림', async () => {
    expect(await probe('https://a.pages.dev/x', { fetchImpl: (async () => new Response(null)) as typeof fetch })).toBe('ok')
  })
  it('곧바로 실패(DNS 127.0.0.1 → 연결 거부 1ms)면 막힘', async () => {
    let t = 0; const now = () => t
    expect(await probe('https://b.pages.dev/', { now, fetchImpl: (async () => { t = 1; throw new TypeError('Failed to fetch') }) as typeof fetch })).toBe('blocked')
  })
  it('왕복 뒤 실패(사이트의 CORP same-origin · vocaworm 51ms)는 모름 — 열리는 사이트를 막힘으로 찍지 않는다', async () => {
    let t = 0; const now = () => t
    expect(await probe('https://vocaworm.vercel.app/', { now, retryDelayMs: () => 0, fetchImpl: (async () => { t += 51; throw new TypeError('Failed to fetch') }) as typeof fetch })).toBe('unknown')
  })
  it('한꺼번에 재느라 늦은 막힘은 다시 재서 잡는다(딱1 로켓)', async () => {
    let t = 0, n = 0; const now = () => t
    expect(await probe('https://ttak1.pages.dev/', { now, retryDelayMs: () => 0, fetchImpl: (async () => { t += ++n === 1 ? 40 : 1; throw new TypeError('Failed to fetch') }) as typeof fetch })).toBe('blocked')
  })
  it('느리면 모름 — 막힘으로 치지 않는다', async () => {
    vi.useFakeTimers()
    const p = probe('https://c.pages.dev/', { fetchImpl: (() => new Promise(() => {})) as typeof fetch, timeoutMs: 100 })
    vi.advanceTimersByTime(200); expect(await p).toBe('unknown'); vi.useRealTimers()
  })
  it('같은 주소는 한 번만 잰다', async () => {
    const f = vi.fn(async () => new Response(null)) as unknown as typeof fetch
    await probe('https://d.pages.dev/a', { fetchImpl: f }); await probe('https://d.pages.dev/b', { fetchImpl: f })
    expect(f).toHaveBeenCalledTimes(1)
  })
})

// 2026-12-14 사용자 «선행쌤 들어갈때.. 렉걸리가 제대로 안뜰때가 있네?? 새로고침하면 괜찮고»
//   실측(느린 와이파이 흉내): 첫 진입 4.85MB·10초 = 통짜 글꼴 4개 3.1MB + 뜨자마자 96곳 두드리기 · 새로고침 0.04MB·0.3초
describe('첫 진입이 무겁지 않다', () => {
  it('줄 세워 잰다 — 한 번에 4곳까지만', async () => {
    const { probeQueued, PROBE_LANES } = await import('../src/lib/reachability')
    let on = 0, peak = 0
    const fetchImpl = (async () => { on++; peak = Math.max(peak, on); await new Promise((r) => setTimeout(r, 5)); on--; return new Response(null) }) as typeof fetch
    const rs = await Promise.all(Array.from({ length: 14 }, (_, i) => probeQueued(`https://q${i}.pages.dev/`, { fetchImpl })))
    expect(rs.every((r) => r === 'ok')).toBe(true)
    expect(PROBE_LANES).toBe(4); expect(peak).toBeLessThanOrEqual(4); expect(peak).toBeGreaterThan(1)
  })
  it('카드는 뜨자마자 재지 않는다 — 화면에 들어올 때(probeWhenSeen)', async () => {
    const fs = await import('node:fs')
    const src = fs.readFileSync('src/components/home/Cards.tsx', 'utf8')
    expect(src).toMatch(/probeWhenSeen\(/); expect(src).not.toMatch(/[^a-zA-Z]probe\(/)
  })
  it('글꼴은 쪼갠 묶음 — 통짜(pretendard.min.css · 굵기마다 0.8MB)를 다시 걸지 않는다', async () => {
    const fs = await import('node:fs')
    const src = fs.readFileSync('src/app/layout.tsx', 'utf8')
    const hrefs = [...src.matchAll(/href="([^"]*pretendard[^"]*\.css)"/gi)].map((m) => m[1])
    expect(hrefs.length).toBe(1); expect(hrefs[0]).toMatch(/dynamic-subset/)
    expect(fs.readFileSync('src/app/globals.css', 'utf8')).toMatch(/font-family: 'Pretendard Variable'/)
  })
})
