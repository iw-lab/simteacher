// 최근 실행 — 이 컴퓨터(브라우저)에서 연 게임·도구를 최근 것부터 기억한다(2026-12-14 «킹수학 최근 실행 우리도»).
// 서버로 보내지 않는다(localStorage 만). slug 만 남기고 이름·그림·주소는 그릴 때 작품 목록에서 다시 찾는다 —
// 목록에서 빠진 작품은 저절로 사라지고, 주소가 바뀌어도 새 주소로 열린다. 시험 tests/recent.test.ts

export const RECENT_KEY = 'simteacher:recent:v1'
/** 저장 상한 — 보이는 건 RECENT_SHOW 개 */
export const RECENT_MAX = 12
export const RECENT_SHOW = 10
/** 같은 창의 줄을 다시 그리라는 알림(다른 창은 storage 이벤트가 알린다) */
export const RECENT_EVENT = 'simteacher:recent'

type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>
const SLUG = /^[a-z0-9-]{1,60}$/

function store(): Store | null {
  try {
    return typeof window === 'undefined' ? null : window.localStorage
  } catch {
    return null // 사파리 프라이빗 등은 읽기부터 막힌다
  }
}

/** 저장된 slug 목록(최근 것 먼저). 깨진 값·이상한 slug·중복은 버린다 */
export function readRecent(s: Store | null = store()): string[] {
  if (!s) return []
  let raw: unknown
  try {
    raw = JSON.parse(s.getItem(RECENT_KEY) || '[]')
  } catch {
    return []
  }
  if (!Array.isArray(raw)) return []
  const out: string[] = []
  for (const v of raw) if (typeof v === 'string' && SLUG.test(v) && !out.includes(v)) out.push(v)
  return out.slice(0, RECENT_MAX)
}

/** 맨 앞에 올린다(이미 있으면 앞으로 옮김). 저장 실패는 조용히 넘긴다 — 링크는 그대로 열린다 */
export function pushRecent(slug: string, s: Store | null = store()): void {
  if (!s || !SLUG.test(slug)) return
  const next = [slug, ...readRecent(s).filter((x) => x !== slug)].slice(0, RECENT_MAX)
  try {
    s.setItem(RECENT_KEY, JSON.stringify(next))
  } catch {
    return
  }
  notify()
}

/** 한 개만 지운다(칸에 마우스를 올리면 뜨는 ×, 2026-12-15). 없는 slug 면 아무것도 안 함 */
export function removeRecent(slug: string, s: Store | null = store()): void {
  if (!s) return
  const cur = readRecent(s)
  if (!cur.includes(slug)) return
  try {
    s.setItem(RECENT_KEY, JSON.stringify(cur.filter((x) => x !== slug)))
  } catch {
    return
  }
  notify()
}

export function clearRecent(s: Store | null = store()): void {
  if (!s) return
  try {
    s.removeItem(RECENT_KEY)
  } catch {
    return
  }
  notify()
}

/** slug → 작품. 목록에 없거나 주소가 없는 건 빼고 RECENT_SHOW 개까지 */
export function resolveRecent<T extends { slug: string; url?: string }>(slugs: string[], sites: T[]): T[] {
  const by = new Map(sites.map((x) => [x.slug, x]))
  const out: T[] = []
  for (const k of slugs) {
    const site = by.get(k)
    if (site?.url) out.push(site)
    if (out.length >= RECENT_SHOW) break
  }
  return out
}

function notify() {
  try {
    window.dispatchEvent(new Event(RECENT_EVENT))
  } catch {
    /* 창이 없는 곳(시험) */
  }
}
