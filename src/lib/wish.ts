// «이런 놀이 만들어 주세요» 부탁(2027-01-02) — 규칙 = firestore.rules wishes·wishMeta·wishVotes·triedSum
// 학교 망은 Firestore 실시간 채널을 막는다 → SDK 대신 REST(읽기 = GET·:runQuery, 쓰기 = :commit).
// 쓰기 묶음을 만드는 함수(createWishWrites·needWrites·setStatusWrites·triedWrites)는 순수 함수이고,
// tests/rules.test.ts 가 이 함수를 그대로 에뮬레이터에 보내 규칙이 통과·거절하는지 본다.
import { patientGet } from './patient'
import { FS_DOCS, FS_KEY, FS_ROOT } from './fs-rest'
import { assertCanSave } from './preview-mode'

// ── 모양 ─────────────────────────────────────────────────────────────────────

export const WHAT_MAX = 40
export const WHEN_MAX = 100
/** 기다리는 글이 이만큼 쌓이면 더 받지 않는다(규칙과 같은 값) */
export const WAIT_CAP = 50
/** 보이는 부탁(show+making)이 이만큼이면 새 부탁 대신 «나도 필요해요»를 누르게 한다(규칙과 같은 값) */
export const SHOW_CAP = 10

export const GRADES = ['all', '12', '34', '56'] as const
export type WishGrade = (typeof GRADES)[number]
export const GRADE_LABEL: Record<WishGrade, string> = {
  all: '모든 학년',
  '12': '1·2학년',
  '34': '3·4학년',
  '56': '5·6학년',
}

export const WISH_STATUSES = ['wait', 'show', 'making', 'done', 'hide'] as const
export type WishStatus = (typeof WISH_STATUSES)[number]
/** 누구나 볼 수 있는 상태(규칙의 get·list 와 같다) */
export const PUBLIC_STATUSES: readonly WishStatus[] = ['show', 'making', 'done']
/** «나도 필요해요»를 누를 수 있는 상태 */
export const NEEDABLE_STATUSES: readonly WishStatus[] = ['show', 'making']
export const STATUS_LABEL: Record<WishStatus, string> = {
  wait: '기다림',
  show: '보이기',
  making: '만드는 중',
  done: '나왔어요',
  hide: '안 보이기',
}

export const WISH_SLUG = /^[a-z0-9-]{1,60}$/
const WISH_ID = /^[A-Za-z0-9]{1,40}$/

export interface WishInput {
  what: string
  when: string
  grade: WishGrade
}

export interface Wish extends WishInput {
  id: string
  status: WishStatus
  needs: number
  /** 올린 때(ms) — 서버 시각 */
  at: number
  slug?: string
  /** 문서가 마지막으로 바뀐 때(REST updateTime) — 상태 바꾸기의 전제조건 */
  updateTime: string
}

export interface WishMeta {
  wait: number
  show: number
}

// ── 글 검사(규칙 wishTextOk·wishHasContact 와 같은 잣대) ────────────────────────

/** 보이는 글자(한글·영문·숫자·한자·가나·이모지·문장부호)가 하나라도 있나 — 규칙 wishTextVisible */
const VISIBLE = /[가-힣ㄱ-ㅎㅏ-ㅣA-Za-z0-9\u4E00-\u9FFF\u3040-\u30FF\u2600-\u27BF!?.,~^*()<>:;'"#%&+=/@[\]-]|[\u{1F300}-\u{1FAFF}]/u
/** 숫자 9개 이상이 띄어쓰기·하이픈·점 등(한 번에 3글자까지)으로 이어진 것 */
const PHONE = /[0-9\uFF10-\uFF19](?:[^0-9\uFF10-\uFF19가-힣A-Za-z]{0,3}[0-9\uFF10-\uFF19]){8,}/u
const MAIL = /[@\uFF20]/
const ADDRESS = /(?:https?:|www[.]|[.\u3002\uFF0E] *(?:com|kr|net|org|io|me|co|ly|gl|link|site)(?:[^a-z]|$))/i

/** 규칙이 세는 글자 수(코드 포인트) */
export function textSize(t: string): number {
  return Array.from(t).length
}

/** 연락처 모양이면 그 까닭, 아니면 null */
export function contactReason(t: string): string | null {
  if (PHONE.test(t)) return '전화번호처럼 보이는 숫자가 있어요.'
  if (MAIL.test(t)) return '메일 주소처럼 보이는 @ 가 있어요.'
  if (ADDRESS.test(t)) return '인터넷 주소처럼 보이는 글이 있어요.'
  return null
}

/** 보내기 전 검사 — 문제가 있으면 화면에 보일 까닭, 없으면 null */
export function checkWishInput(input: WishInput): string | null {
  const what = input.what.trim()
  const when = input.when.trim()
  if (!what || !VISIBLE.test(what)) return '어떤 놀이인지 적어 주세요.'
  if (textSize(what) > WHAT_MAX) return `어떤 놀이는 ${WHAT_MAX}자까지 적어요.`
  if (textSize(when) > WHEN_MAX) return `언제 쓸지는 ${WHEN_MAX}자까지 적어요.`
  if (when && !VISIBLE.test(when)) return '언제 쓸지를 글자로 적어 주세요.'
  if (!GRADES.includes(input.grade)) return '학년을 골라 주세요.'
  const bad = contactReason(what) ?? contactReason(when)
  if (bad) return `${bad} 이름·학교·연락처는 적지 마세요.`
  return null
}

/** 새 부탁을 받을 수 있나 — full = 보이는 부탁이 꽉 참, backlog = 읽을 글이 밀림 */
export function wishGate(meta: WishMeta): 'open' | 'full' | 'backlog' {
  if (meta.show >= SHOW_CAP) return 'full'
  if (meta.wait >= WAIT_CAP) return 'backlog'
  return 'open'
}

/** 문서 id — 같은 묶음에서 meta.last 로 가리켜야 해서 브라우저가 미리 정한다 */
export function newWishId(rand: (n: number) => Uint8Array = (n) => crypto.getRandomValues(new Uint8Array(n))): string {
  const abc = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'
  return Array.from(rand(20), (b) => abc[b % abc.length]).join('')
}

// ── 쓰기 묶음(순수 함수) ──────────────────────────────────────────────────────

const str = (v: string): { stringValue: string } => ({ stringValue: v })
const inc = (fieldPath: string, n: number) => ({
  fieldPath,
  increment: { integerValue: String(n) },
})

export function metaName(root: string): string {
  return `${root}/wishMeta/count`
}

/** 새 부탁 한 개 — 글(wait·needs 0·서버 시각) + meta.wait +1·last */
export function createWishWrites(root: string, id: string, input: WishInput, uid: string) {
  if (!WISH_ID.test(id)) throw new Error('부탁 id 모양이 아니에요.')
  const wish = {
    update: {
      name: `${root}/wishes/${id}`,
      fields: {
        what: str(input.what.trim()),
        when: str(input.when.trim()),
        grade: str(input.grade),
        status: str('wait'),
        needs: { integerValue: '0' },
      },
    },
    updateTransforms: [{ fieldPath: 'at', setToServerValue: 'REQUEST_TIME' }],
    currentDocument: { exists: false },
  }
  const meta = {
    update: { name: metaName(root), fields: { last: str(id) } },
    updateMask: { fieldPaths: ['last'] },
    // show +0 — meta 가 아직 없을 때(첫 글) show 칸을 0 으로 만든다. 있으면 그대로
    updateTransforms: [inc('wait', 1), inc('show', 0)],
  }
  // 한 사람 하루 한 개 — 규칙이 이 문서의 앞 시각을 본다
  const day = {
    update: { name: `${root}/wishDays/${uid}`, fields: { w: str(id) } },
    updateTransforms: [{ fieldPath: 'at', setToServerValue: 'REQUEST_TIME' }],
  }
  return [wish, meta, day] as [typeof wish, typeof meta, typeof day]
}

/** «나도 필요해요» 한 번 — 글 needs +1 + 내 표 문서(이미 있으면 묶음째 실패) */
export function needWrites(root: string, wishId: string, uid: string) {
  if (!WISH_ID.test(wishId)) throw new Error('부탁 id 모양이 아니에요.')
  const bump = {
    update: {
      name: `${root}/wishes/${wishId}`,
      fields: {} as Record<string, { stringValue: string }>,
    },
    updateMask: { fieldPaths: [] as string[] },
    updateTransforms: [inc('needs', 1)],
    currentDocument: { exists: true },
  }
  const vote = {
    update: {
      name: `${root}/wishVotes/${wishId}__${uid}`,
      fields: { w: str(wishId) },
    },
    currentDocument: { exists: false },
  }
  return [bump, vote] as [typeof bump, typeof vote]
}

/** 상태가 바뀔 때 meta 의 wait·show 가 얼마나 움직이나 */
export function statusDeltas(from: WishStatus, to: WishStatus): WishMeta {
  const w = (s: WishStatus) => (s === 'wait' ? 1 : 0)
  const s = (x: WishStatus) => (NEEDABLE_STATUSES.includes(x) ? 1 : 0)
  return { wait: w(to) - w(from), show: s(to) - s(from) }
}

/** 주인이 상태를 바꾼다 — 글은 읽을 때의 updateTime 이 그대로일 때만(두 번 눌러도 한 번만), meta 는 증감으로 맞춘다 */
export function setStatusWrites(root: string, wish: Pick<Wish, 'id' | 'status' | 'updateTime'>, next: WishStatus, slug?: string) {
  if (!WISH_ID.test(wish.id)) throw new Error('부탁 id 모양이 아니에요.')
  if (next === 'done' && !(slug && WISH_SLUG.test(slug))) throw new Error('나왔어요는 놀이를 골라야 해요.')
  const d = statusDeltas(wish.status, next)
  const transforms = [...(d.wait ? [inc('wait', d.wait)] : []), ...(d.show ? [inc('show', d.show)] : [])]
  return [
    {
      // slug 를 mask 에 넣고 fields 에서 빼면 지워진다(나왔어요 → 다른 상태)
      update: {
        name: `${root}/wishes/${wish.id}`,
        fields: {
          status: str(next),
          ...(next === 'done' ? { slug: str(slug as string) } : {}),
        },
      },
      updateMask: { fieldPaths: ['status', 'slug'] },
      currentDocument: { updateTime: wish.updateTime },
    },
    ...(transforms.length
      ? [
          {
            update: { name: metaName(root), fields: {} },
            updateMask: { fieldPaths: [] as string[] },
            updateTransforms: transforms,
          },
        ]
      : []),
  ]
}

/** «해 봤어요» 합계 한 칸 +1(clickSum 과 같은 계약) */
export function triedWrites(root: string, slug: string) {
  if (!WISH_SLUG.test(slug)) throw new Error('놀이 이름 모양이 아니에요.')
  return [
    {
      update: { name: `${root}/triedSum/total`, fields: { k: str(slug) } },
      updateMask: { fieldPaths: ['k'] },
      updateTransforms: [inc(`c.\`${slug}\``, 1)],
    },
  ]
}

// ── REST 문서 읽기 ──────────────────────────────────────────────────────────

interface RestField {
  stringValue?: string
  integerValue?: string
  doubleValue?: number
  timestampValue?: string
}
export interface RestDoc {
  name: string
  fields?: Record<string, RestField>
  updateTime?: string
}

const num = (f?: RestField) => Number(f?.integerValue ?? f?.doubleValue ?? 0) || 0

/** REST 문서 → Wish. 모양이 어긋나면 null(화면이 깨지지 않게 버린다) */
export function parseWish(d: RestDoc): Wish | null {
  const f = d.fields ?? {}
  const id = d.name.split('/').pop() ?? ''
  const status = f.status?.stringValue as WishStatus | undefined
  const grade = f.grade?.stringValue as WishGrade | undefined
  const what = f.what?.stringValue
  if (!id || !what || !status || !WISH_STATUSES.includes(status) || !grade || !GRADES.includes(grade)) return null
  const slug = f.slug?.stringValue
  return {
    id,
    what,
    when: f.when?.stringValue ?? '',
    grade,
    status,
    needs: num(f.needs),
    at: f.at?.timestampValue ? Date.parse(f.at.timestampValue) : 0,
    ...(slug ? { slug } : {}),
    updateTime: d.updateTime ?? '',
  }
}

export function parseMeta(d: RestDoc | null): WishMeta {
  return { wait: num(d?.fields?.wait), show: num(d?.fields?.show) }
}

/** 공개 쪽 순서 — 기다리는 부탁(표 많은 순 → 먼저 올린 순) · 만드는 중 · 나왔어요(나중 것 먼저) */
export function groupPublic(list: Wish[]) {
  const by = (s: WishStatus) => list.filter((w) => w.status === s)
  return {
    waiting: by('show').sort((a, b) => b.needs - a.needs || a.at - b.at),
    making: by('making').sort((a, b) => b.needs - a.needs || a.at - b.at),
    done: by('done').sort((a, b) => b.at - a.at),
  }
}

/** 주인 쪽 순서 — 기다리는 것 먼저, 그다음 보이기·만드는 중·나왔어요·안 보이기, 같은 상태는 먼저 올린 순 */
export function sortForAdmin(list: Wish[]): Wish[] {
  const rank: Record<WishStatus, number> = {
    wait: 0,
    show: 1,
    making: 2,
    done: 3,
    hide: 4,
  }
  return [...list].sort((a, b) => rank[a.status] - rank[b.status] || a.at - b.at)
}

/** 공개 목록 질의(규칙: status 로 거른 질의 · limit 100 이하) */
export function publicQuery(limit = 100) {
  return {
    structuredQuery: {
      from: [{ collectionId: 'wishes' }],
      where: {
        fieldFilter: {
          field: { fieldPath: 'status' },
          op: 'IN',
          value: { arrayValue: { values: PUBLIC_STATUSES.map((s) => str(s)) } },
        },
      },
      limit,
    },
  }
}

/** 주인 목록 질의(거르지 않음) */
export function adminQuery(limit = 500) {
  return { structuredQuery: { from: [{ collectionId: 'wishes' }], limit } }
}

// ── 네트워크 ─────────────────────────────────────────────────────────────────

const withKey = (url: string) => (FS_KEY ? `${url}${url.includes('?') ? '&' : '?'}key=${FS_KEY}` : url)

async function runQuery(body: unknown, token?: string): Promise<Wish[]> {
  let last: unknown
  // 읽기는 두 번 해도 수가 안 바뀐다 — 6초에 안 오면 20초로 한 번 더
  for (const ms of [6000, 20000]) {
    try {
      const r = await fetch(withKey(`${FS_DOCS}:runQuery`), {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          ...(token ? { authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify(body),
        cache: 'no-store',
        signal: AbortSignal.timeout(ms),
      })
      if (!r.ok) throw new Error(`wish query ${r.status}`)
      const rows = (await r.json()) as { document?: RestDoc }[]
      return rows.flatMap((row) => (row.document ? [parseWish(row.document)] : [])).filter((w): w is Wish => !!w)
    } catch (e) {
      last = e
      if (!(e instanceof DOMException) || e.name !== 'TimeoutError') break
    }
  }
  throw last
}

/** 부탁 수(문서 1개). 아직 글이 없어 문서가 없으면 0·0 */
export async function fetchWishMeta(): Promise<WishMeta> {
  const r = await patientGet(withKey(`${FS_DOCS}/wishMeta/count`))
  if (r.status === 404) return { wait: 0, show: 0 }
  if (!r.ok) throw new Error(`wish meta ${r.status}`)
  return parseMeta((await r.json()) as RestDoc)
}

export function fetchPublicWishes(): Promise<Wish[]> {
  return runQuery(publicQuery())
}

/** 주인만 — 로그인 토큰을 실어 전체 글을 읽는다 */
export async function fetchAllWishes(): Promise<Wish[]> {
  const { token } = await signedIn()
  return sortForAdmin(await runQuery(adminQuery(), token))
}

/** 쓰기 실패의 종류 — 화면이 까닭을 고른다 */
export class WishWriteError extends Error {
  constructor(
    readonly kind: 'denied' | 'stale' | 'network',
    message: string,
  ) {
    super(message)
    this.name = 'WishWriteError'
  }
}

async function signedIn(): Promise<{ uid: string; token: string }> {
  const { ensureUid, getAuthClient } = await import('./firebase')
  const uid = await ensureUid()
  const user = getAuthClient().currentUser
  if (!user) throw new WishWriteError('denied', '로그인하지 못했어요.')
  return { uid, token: await user.getIdToken() }
}

async function commit(writes: unknown[], token: string): Promise<void> {
  let r: Response
  try {
    r = await fetch(withKey(`${FS_DOCS}:commit`), {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ writes }),
      signal: AbortSignal.timeout(15000),
    })
  } catch (e) {
    throw new WishWriteError('network', (e as Error)?.message ?? '연결 끊김')
  }
  if (r.ok) return
  const text = await r.text().catch(() => '')
  if (r.status === 403 || /PERMISSION_DENIED/.test(text)) throw new WishWriteError('denied', `거절됨 ${r.status}`)
  if (/FAILED_PRECONDITION|ALREADY_EXISTS|NOT_FOUND/.test(text) || r.status === 409 || r.status === 404)
    throw new WishWriteError('stale', `이미 바뀜 ${r.status}`)
  throw new WishWriteError('network', `저장 실패 ${r.status}`)
}

/** 새 부탁 보내기 — 만든 글 id 를 돌려준다 */
export async function submitWish(input: WishInput): Promise<string> {
  assertCanSave()
  const bad = checkWishInput(input)
  if (bad) throw new Error(bad)
  const { uid, token } = await signedIn()
  const id = newWishId()
  await commit(createWishWrites(FS_ROOT, id, input, uid), token)
  return id
}

/** 이 사람이 오늘(한국 날짜) 벌써 보냈나 — 보내기가 거절됐을 때 까닭을 말하려고 읽는다 */
export async function sentToday(now = Date.now()): Promise<boolean> {
  const { uid, token } = await signedIn()
  const r = await fetch(withKey(`${FS_DOCS}/wishDays/${uid}`), { headers: { authorization: `Bearer ${token}` }, cache: 'no-store', signal: AbortSignal.timeout(10000) })
  if (!r.ok) return false
  const at = ((await r.json()) as RestDoc).fields?.at?.timestampValue
  const day = (ms: number) => Math.floor((ms + 9 * 3600e3) / 86400e3)
  return !!at && day(Date.parse(at)) === day(now)
}

/** «나도 필요해요» 한 번 — 이미 눌렀으면 WishWriteError('stale' 또는 'denied') */
export async function pressNeed(wishId: string): Promise<void> {
  assertCanSave()
  const { uid, token } = await signedIn()
  await commit(needWrites(FS_ROOT, wishId, uid), token)
}

/** 주인 — 상태 바꾸기 */
export async function setWishStatus(wish: Pick<Wish, 'id' | 'status' | 'updateTime'>, next: WishStatus, slug?: string): Promise<void> {
  assertCanSave()
  const { token } = await signedIn()
  let now = wish
  for (let left = 3; ; left--) {
    try {
      return await commit(setStatusWrites(FS_ROOT, now, next, slug), token)
    } catch (e) {
      // 그사이 누가 «나도 필요해요»를 눌러도 문서 시각이 바뀐다 — 상태가 그대로면 새 시각으로 다시 보낸다(2027-01-02 실측: 첫 번째 누름이 헛돌았다)
      if (!(e instanceof WishWriteError) || e.kind !== 'stale' || left <= 0) throw e
      const r = await fetch(withKey(`${FS_DOCS}/wishes/${wish.id}`), { headers: { authorization: `Bearer ${token}` }, cache: 'no-store', signal: AbortSignal.timeout(15000) })
      const fresh = r.ok ? parseWish((await r.json()) as RestDoc) : null
      if (!fresh || fresh.status !== wish.status) throw e
      now = fresh
    }
  }
}

// ── 이 기기가 누른 부탁(localStorage) ────────────────────────────────────────

export const NEEDED_KEY = 'simteacher:wish-needed:v1'
type Store = Pick<Storage, 'getItem' | 'setItem'>

function store(): Store | null {
  try {
    return typeof window === 'undefined' ? null : window.localStorage
  } catch {
    return null
  }
}

export function readNeeded(s: Store | null = store()): string[] {
  if (!s) return []
  try {
    const v: unknown = JSON.parse(s.getItem(NEEDED_KEY) || '[]')
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && WISH_ID.test(x)).slice(-300) : []
  } catch {
    return []
  }
}

export function markNeeded(id: string, s: Store | null = store()): string[] {
  const next = [...readNeeded(s).filter((x) => x !== id), id].slice(-300)
  try {
    s?.setItem(NEEDED_KEY, JSON.stringify(next))
  } catch {
    /* 저장이 막힌 브라우저 — 이번 화면에서만 기억한다 */
  }
  return next
}
