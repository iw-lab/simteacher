// «+ 해 봤어요» — 한 기기 하루 한 번 · 인기 순위와 안 섞임(2027-01-02)
import { afterEach, describe, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { TRIED_KEY, markTried, readTried, triedWrites } from '../src/lib/tried'

const store = (bad = false) => { const m = new Map<string, string>(); const no = () => { throw new Error('막힘') }; return bad ? { getItem: no, setItem: no, removeItem: no } : { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) } }
afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers() })

describe('해 봤어요', () => {
  it('따로 둔 합계 문서 하나에만 +1 — 인기 순위(clicks·clickSum)는 안 건드린다', () => {
    const w = triedWrites('r', 'a-b')
    expect(w.map((x) => x.update.name)).toEqual(['r/triedSum/total'])
    expect(w[0].updateTransforms[0]).toEqual({ fieldPath: 'c.`a-b`', increment: { integerValue: '1' } })
    expect(readFileSync('src/components/home/TriedButton.tsx', 'utf8')).not.toMatch(/recordClick/)
  })
  it('같은 날 두 번은 안 세고, 다음 날은 센다', async () => {
    let n = 0
    vi.stubGlobal('fetch', async () => (n++, new Response('{}'))); vi.stubGlobal('localStorage', store())
    vi.useFakeTimers({ now: Date.parse('2027-01-02T10:00:00+09:00'), toFake: ['Date'] })
    expect([await markTried('a'), await markTried('a'), await markTried('b')]).toEqual(['ok', 'already', 'ok']); expect(n).toBe(2)
    vi.setSystemTime(Date.parse('2027-01-03T00:01:00+09:00'))
    expect(await markTried('a')).toBe('ok'); expect(n).toBe(3)
  })
  it('서버가 거절하면 눌린 것으로 기억하지 않고, 저장이 막혔으면 아예 안 보낸다', async () => {
    let n = 0
    const s = store(); vi.stubGlobal('localStorage', s); vi.stubGlobal('fetch', async () => (n++, new Response('', { status: 403 })))
    expect(await markTried('a')).toBe('fail'); expect(s.getItem(TRIED_KEY)).toBeNull()
    vi.stubGlobal('localStorage', store(true))
    expect(await markTried('a')).toBe('fail'); expect(n).toBe(1)
  })
  it('깨진 기억은 빈 것으로', () => { expect(readTried('{x', '1')).toEqual([]); expect(readTried('{"d":"1","s":["a",3,"<b>"]}', '1')).toEqual(['a']); expect(readTried('{"d":"0","s":["a"]}', '1')).toEqual([]) })
  it('거절(403)·없음(404)은 한 번만 읽고, 연결이 끊긴 것은 다음에 다시 읽는다', async () => {
    for (const [answer, times] of [[403, 1], [404, 1], ['끊김', 2]] as const) {
      vi.resetModules()
      const get = vi.fn(async () => { if (answer === '끊김') throw new Error('끊김'); return new Response('{}', { status: answer }) })
      vi.doMock('../src/lib/patient', () => ({ patientGet: get }))
      const m = await import('../src/lib/tried')
      expect(await m.fetchTriedOnce()).toEqual({}); expect(await m.fetchTriedOnce()).toEqual({})
      expect(get, String(answer)).toHaveBeenCalledTimes(times)
      vi.doUnmock('../src/lib/patient')
    }
  })
})
