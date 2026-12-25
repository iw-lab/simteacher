// 느리거나 막힌 망에서 «끝없이 기다리다 칸이 사라지는» 일을 막는다(2026-12-25 — 방문 수가 가끔 60초가 지나도 안 뜸)

/** ms 안에 안 끝나면 버린다 — 실시간 채널이 막힌 망에서 Firestore SDK 는 성공도 실패도 하지 않는다 */
export function within<T>(p: Promise<T>, ms: number): Promise<T> {
  let id: ReturnType<typeof setTimeout>
  return Promise.race([
    p,
    new Promise<never>((_, no) => {
      id = setTimeout(() => no(new DOMException(`${ms}ms 넘김`, 'TimeoutError')), ms)
    }),
  ]).finally(() => clearTimeout(id))
}

/** 읽기 전용 GET — 6초에 안 오면 20초로 한 번 더(읽기는 두 번 해도 셈이 안 바뀐다) */
export async function patientGet(url: string, waits: number[] = [6000, 20000]): Promise<Response> {
  let last: unknown
  for (const ms of waits) {
    try {
      return await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(ms) })
    } catch (e) {
      last = e
    }
  }
  throw last
}
