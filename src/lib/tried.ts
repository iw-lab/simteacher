// «+ 해 봤어요» — 놀이마다 한 기기 하루 한 번. 합계는 문서 하나(triedSum/total)라 첫 화면에서 한 번만 읽는다(2027-01-02).
//   인기 순위·머리글 «오늘 이용»(clickSum)과 섞지 않는다. 규칙 = firestore.rules triedSum
import { FS_DOCS, FS_KEY, FS_ROOT } from './fs-rest'
import { patientGet } from './patient'
import { PREVIEW } from './preview-mode'
import { todayKey } from './community'

export const TRIED_KEY = 'ssam.tried'
/** 이만큼 모여야 숫자를 보인다 — 1명·2명은 오히려 썰렁하다 */
export const TRIED_MIN = 5
const SLUG = /^[a-z0-9-]{1,60}$/

export const triedWrites = (root: string, slug: string) => [
  {
    update: { name: `${root}/triedSum/total`, fields: { k: { stringValue: slug } } },
    updateMask: { fieldPaths: ['k'] },
    updateTransforms: [{ fieldPath: `c.\`${slug}\``, increment: { integerValue: '1' } }],
  },
]
/** 저장된 «오늘 누른 것» — 날짜가 지났거나 깨졌으면 빈 목록 */
export function readTried(raw: string | null, day: string): string[] {
  try {
    const v = JSON.parse(raw ?? '') as { d?: unknown; s?: unknown }
    return v.d === day && Array.isArray(v.s) ? v.s.filter((x): x is string => typeof x === 'string' && SLUG.test(x)) : []
  } catch { return [] }
}
export const triedToday = (): string[] => { try { return readTried(localStorage.getItem(TRIED_KEY), todayKey()) } catch { return [] } }

let once: Promise<Record<string, number>> | null = null
/** 합계 문서 1개 — 아직 없거나 못 읽으면 빈 칸(숫자를 안 보일 뿐 단추는 된다) */
export function fetchTriedOnce(): Promise<Record<string, number>> {
  once ??= (async () => {
    try {
      const r = await patientGet(`${FS_DOCS}/triedSum/total?key=${FS_KEY}`)
      if (!r.ok) return {}
      const j = (await r.json()) as { fields?: { c?: { mapValue?: { fields?: Record<string, { integerValue?: string }> } } } }
      return Object.fromEntries(Object.entries(j.fields?.c?.mapValue?.fields ?? {}).map(([k, v]) => [k, Number(v.integerValue ?? 0)]))
    } catch { return {} }
  })()
  return once
}
/** +1. 같은 기기에서 오늘 이미 눌렀거나 저장이 막혔으면 세지 않는다. 기억은 서버가 받은 뒤에 한다.
 *  'off' = 시험 주소라 저장 안 함 */
export async function markTried(slug: string): Promise<'ok' | 'already' | 'off' | 'fail'> {
  if (!SLUG.test(slug)) return 'fail'
  if (PREVIEW) return 'off'
  const day = todayKey()
  const mine = triedToday()
  if (mine.includes(slug)) return 'already'
  try {
    localStorage.setItem(`${TRIED_KEY}:probe`, day); localStorage.removeItem(`${TRIED_KEY}:probe`)
    const r = await fetch(`${FS_DOCS}:commit?key=${FS_KEY}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ writes: triedWrites(FS_ROOT, slug) }), signal: AbortSignal.timeout(10000) })
    if (!r.ok) return 'fail'
    localStorage.setItem(TRIED_KEY, JSON.stringify({ d: day, s: [...new Set([...triedToday(), slug])] }))
    return 'ok'
  } catch { return 'fail' }
}
