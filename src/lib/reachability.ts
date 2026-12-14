// 이 와이파이에서 그 사이트가 열리나 — 카드에 «막혀 있어요» 표시(2026-10-26).
// 학교 망 필터가 게임 사이트·새 도메인을 DNS 127.0.0.1 로 막아(철모특공대·딱1 로켓·끝까지 진화) 아이들이 눌러도 빈 화면이었다.
// 판정: fetch(no-cors) 응답이 오면 열림. 실패는 «얼마나 빨리»로 가른다 — 망이 DNS 를 127.0.0.1 로 주면 연결 거부가 1ms 안에 온다(실측 tinhelmet 1ms),
//   사이트 자체가 Cross-Origin-Resource-Policy 로 거절하면 실제 왕복 뒤에 온다(실측 vocaworm 51ms — 열리는 사이트를 «막힘»으로 잘못 찍었다).
//   20ms 안 실패 = 막힘 · 그보다 늦은 실패·6초 넘음 = 모름(막힘으로 치지 않는다 — 헛경보보다 놓치는 쪽이 낫다).
// 우회 주소로 몰래 넘기지 않는다 — 학교가 막은 건 알려만 준다(선행쌤 자신만 두 문 주소 sunhaengssam.web.app).
export type Reach = 'ok' | 'blocked' | 'unknown'
const cache = new Map<string, Promise<Reach>>()

export const FAST_FAIL_MS = 20
export function probe(url: string, { fetchImpl = fetch, timeoutMs = 6000, now = () => performance.now(), retryDelayMs = () => 1500 + Math.random() * 1500 }: { fetchImpl?: typeof fetch; timeoutMs?: number; now?: () => number; retryDelayMs?: () => number } = {}): Promise<Reach> {
  let origin: string
  try { origin = new URL(url).origin } catch { return Promise.resolve('unknown') }
  const hit = cache.get(origin)
  if (hit) return hit
  // 카드 수십 장이 한꺼번에 재면 빠른 실패도 20ms 를 넘긴다(실측 딱1 로켓 놓침) → 늦은 실패는 1.5~3초 뒤 혼자 한 번 더(그땐 DNS 도 캐시)
  const once = () => new Promise<'ok' | 'fast' | 'slow' | 'timeout'>((res) => {
    const t = setTimeout(() => res('timeout'), timeoutMs)
    const t0 = now()
    fetchImpl(origin + '/', { mode: 'no-cors', cache: 'no-store', method: 'HEAD' })
      .then(() => { clearTimeout(t); res('ok') })
      .catch(() => { clearTimeout(t); res(now() - t0 < FAST_FAIL_MS ? 'fast' : 'slow') })
  })
  const p = (async (): Promise<Reach> => {
    let r = await once()
    if (r === 'slow') { await new Promise((w) => setTimeout(w, retryDelayMs())); r = await once() }
    return r === 'ok' ? 'ok' : r === 'fast' ? 'blocked' : 'unknown'
  })()
  cache.set(origin, p)
  return p
}

// 첫 화면이 다 뜬 뒤에 · 눈에 들어온 카드만 · 한 번에 4곳씩 잰다.
//   예전엔 카드 220장이 뜨자마자(0.4초) 96곳을 한꺼번에 두드려 그림·글꼴과 연결을 다퉜다(2026-12-14 «들어갈 때 렉 걸리고 제대로 안 뜰 때가 있네»).
//   한꺼번에 재면 빠른 실패도 20ms 를 넘겨 판정까지 흐려졌다(위 once 머리말) — 줄을 세우면 둘 다 낫는다.
export const PROBE_LANES = 4
let active = 0
const waiting: (() => void)[] = []
let ready: Promise<void> | null = null
function pageReady(): Promise<void> {
  return (ready ??= new Promise<void>((res) => {
    if (typeof window === 'undefined' || typeof document === 'undefined') { res(); return }
    const idle = () => {
      const ric = (window as unknown as { requestIdleCallback?: (f: () => void, o: { timeout: number }) => void }).requestIdleCallback
      if (ric) ric(() => res(), { timeout: 3000 }); else setTimeout(res, 1500)
    }
    if (document.readyState === 'complete') idle(); else window.addEventListener('load', idle, { once: true })
  }))
}
export function probeQueued(url: string, opt?: Parameters<typeof probe>[1]): Promise<Reach> {
  return pageReady().then(() => new Promise<Reach>((res) => {
    const run = () => { active++; probe(url, opt).then((r) => { active--; waiting.shift()?.(); res(r) }) }
    if (active < PROBE_LANES) run(); else waiting.push(run)
  }))
}
/** 카드가 화면 가까이 왔을 때만 잰다. 돌려주는 함수 = 그만 보기 */
export function probeWhenSeen(el: Element, url: string, cb: (r: Reach) => void): () => void {
  let live = true
  const go = () => { void probeQueued(url).then((r) => { if (live) cb(r) }) }
  if (typeof IntersectionObserver === 'undefined') { go(); return () => { live = false } }
  const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { io.disconnect(); go() } }, { rootMargin: '300px' })
  io.observe(el)
  return () => { live = false; io.disconnect() }
}

export function _resetReachCache() { cache.clear(); active = 0; waiting.length = 0; ready = null }
