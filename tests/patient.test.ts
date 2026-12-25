// 느린 망에서도 방문 수가 뜬다 — 2026-12-25 배포 점검이 가끔 60초를 기다려도 빈칸이던 것
import { afterEach, describe, expect, it, vi } from 'vitest'
import { patientGet, within } from '../src/lib/patient'

afterEach(() => vi.unstubAllGlobals())
const never = (_: string, o: RequestInit) => new Promise<Response>((_ok, no) => o.signal!.addEventListener('abort', () => no(o.signal!.reason)))
describe('느린 망', () => {
  it('첫 요청이 시간을 넘기면 한 번 더 받는다', async () => {
    let n = 0
    vi.stubGlobal('fetch', (u: string, o: RequestInit) => (++n === 1 ? never(u, o) : Promise.resolve(new Response('ok'))))
    expect(await (await patientGet('https://x', [20, 500])).text()).toBe('ok')
    expect(n).toBe(2)
  })
  it('두 번 다 안 오면 실패로 끝난다(멈추지 않는다)', async () => {
    vi.stubGlobal('fetch', never)
    await expect(patientGet('https://x', [10, 20])).rejects.toMatchObject({ name: 'TimeoutError' })
  })
  it('끝나지 않는 약속은 버리고, 제때 오면 그대로 돌려준다', async () => {
    await expect(within(new Promise(() => {}), 20)).rejects.toMatchObject({ name: 'TimeoutError' })
    expect(await within(Promise.resolve(3), 500)).toBe(3)
  })
})
