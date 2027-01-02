// 공개 방명록 + 방문자/클릭 카운터.
// 정적 사이트(next export)라 서버가 없다 — 전부 브라우저에서 Firestore 로 직접 읽고 쓴다.
// 그래서 "무엇을 쓸 수 있는가"의 진짜 경계선은 firestore.rules 다. 이 파일은 편의 계층일 뿐,
// 여기서 막는 것(길이·쿨다운)은 규칙에서도 한 번 더 막혀 있어야 한다.
import { patientGet, within } from './patient'
import { FS_DOCS, FS_KEY, FS_ROOT } from './fs-rest'
import { PREVIEW, assertCanSave } from './preview-mode'
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  writeBatch,
  where,
  type Unsubscribe,
} from 'firebase/firestore'
import { getDb, ensureUid, isOwnerSignedIn } from './firebase'
import { clickWrites, SUM_SLUG } from './click-writes'
import { sumWindow, window48 } from './ranking'
import { pushRecent } from './recent'

// ── 방명록 ──────────────────────────────────────────────────────────────────

export interface GuestbookEntry {
  id: string
  nickname: string
  message: string
  color: string
  uid: string
  createdAt: number | null
  /** 말머리 — 옛 글(분류 없음)은 'hello'(후기·인사)로 읽는다 */
  category: NoteCategory
  /** 제목 — 비어 있으면 화면이 본문 첫 줄을 쓴다 */
  title: string
}

export const NICKNAME_MAX = 20
export const MESSAGE_MAX = 500
/** 포스트잇 색. 규칙에서도 이 목록만 허용한다. */
export const NOTE_COLORS = ['yellow', 'mint', 'sky', 'pink', 'lilac'] as const
export type NoteColor = (typeof NOTE_COLORS)[number]
/** 말머리(2026-11-13 «게시판처럼 · 어떤 글이 있는지 분류»). 규칙에서도 이 목록만 허용한다. */
export const NOTE_CATEGORIES = ['ask', 'request', 'bug', 'hello', 'etc'] as const
export type NoteCategory = (typeof NOTE_CATEGORIES)[number]
export const CATEGORY_LABEL: Record<NoteCategory, string> = {
  ask: '질문',
  request: '요청',
  bug: '오류',
  hello: '후기·인사',
  etc: '기타',
}
export const TITLE_MAX = 60
/** 말머리가 생기기 전 글(2026-11-13 이전 8개) — 내용을 읽고 나눈 값. 새 글은 쓸 때 고른다. */
const LEGACY_CATEGORY: Record<string, NoteCategory> = {
  gkOM1TBksLNrdDWcu6R8: 'request',
  bsfMUftl0s67emkBm3AY: 'bug',
  rko5ecrJhlOjTavjEu0f: 'bug',
  EWkYWouQzae17B6Ly4vQ: 'bug',
  QO0J0qv48yacTcuJf6nv: 'hello',
  CsTECwSwRGsNpp5V05jh: 'ask',
  '4nrZeLy9iYS8XsOswm7H': 'ask',
  vuOBoE0kmA8mNbnZ4toz: 'request',
}
export const toCategory = (v: unknown): NoteCategory =>
  (NOTE_CATEGORIES as readonly string[]).includes(v as string) ? (v as NoteCategory) : 'hello'
/** 목록 한 줄 제목 — 제목이 없으면 본문 첫 줄 */
export function noteTitle(e: Pick<GuestbookEntry, 'title' | 'message'>): string {
  const t = e.title.trim() || e.message.trim().split('\n')[0].trim()
  return t.length > TITLE_MAX ? t.slice(0, TITLE_MAX - 1) + '…' : t
}

const COOLDOWN_MS = 30_000
const COOLDOWN_KEY = 'simteacher:guestbook:lastPost'

export function cooldownLeftMs(): number {
  if (typeof window === 'undefined') return 0
  const last = Number(window.localStorage.getItem(COOLDOWN_KEY) ?? 0)
  return Math.max(0, COOLDOWN_MS - (Date.now() - last))
}

function markPosted() {
  try {
    window.localStorage.setItem(COOLDOWN_KEY, String(Date.now()))
  } catch {
    /* 저장 실패는 무시 — 쿨다운은 편의 기능이다 */
  }
}

/** 최신 글부터 구독. 컴포넌트 언마운트 시 반환값을 호출해 끊는다. */
export function subscribeGuestbook(
  onData: (entries: GuestbookEntry[]) => void,
  onError: (e: unknown) => void,
  max = 100
): Unsubscribe {
  const q = query(
    collection(getDb(), 'guestbook'),
    orderBy('createdAt', 'desc'),
    limit(max)
  )
  return onSnapshot(
    q,
    (snap) => {
      onData(
        snap.docs.map((d) => {
          const v = d.data()
          const ts = v.createdAt
          return {
            id: d.id,
            nickname: String(v.nickname ?? ''),
            message: String(v.message ?? ''),
            color: String(v.color ?? 'yellow'),
            uid: String(v.uid ?? ''),
            createdAt: ts instanceof Timestamp ? ts.toMillis() : null,
            category: toCategory(v.category ?? LEGACY_CATEGORY[d.id]),
            title: typeof v.title === 'string' ? v.title : '',
          }
        })
      )
    },
    onError
  )
}

export async function postGuestbook(input: {
  nickname: string
  message: string
  color: NoteColor
  category: NoteCategory
  title?: string
}): Promise<string> {
  assertCanSave()
  const nickname = input.nickname.trim().slice(0, NICKNAME_MAX)
  const title = (input.title ?? '').trim().slice(0, TITLE_MAX)
  if (!(NOTE_CATEGORIES as readonly string[]).includes(input.category)) throw new Error('말머리를 골라주세요.')
  const message = input.message.trim().slice(0, MESSAGE_MAX)
  if (!message) throw new Error('내용을 적어주세요.')
  if (cooldownLeftMs() > 0) throw new Error('조금 전에 남기셨어요. 30초 뒤에 다시 시도해주세요.')

  const uid = await ensureUid()
  const ref = await addDoc(collection(getDb(), 'guestbook'), {
    nickname: nickname || '익명의 선생님',
    message,
    color: input.color,
    category: input.category,
    ...(title ? { title } : {}),
    uid,
    createdAt: serverTimestamp(),
  })
  markPosted()
  return ref.id
}

/** 본인 글만 삭제된다(규칙이 uid 를 검사). 남의 글이면 권한 오류가 난다. */
export async function deleteGuestbook(id: string): Promise<void> {
  assertCanSave()
  await ensureUid()
  await deleteDoc(doc(getDb(), 'guestbook', id))
}

/** 내 브라우저의 익명 uid — 내 글에만 삭제 버튼을 보여주려고 쓴다. */
export async function myUid(): Promise<string> {
  return ensureUid()
}

// ── 방문자 수 ───────────────────────────────────────────────────────────────

export function todayKey(d = new Date()): string {
  // KST 고정 — 방문자 통계는 한국 날짜 기준이어야 자정에 맞춰 초기화된다.
  const kst = new Date(d.getTime() + 9 * 60 * 60 * 1000)
  return kst.toISOString().slice(0, 10).replace(/-/g, '')
}

export interface VisitCounts {
  today: number
  total: number
}

const VISIT_KEY = 'simteacher:visited'

/**
 * 방문 1회 기록. 껐다가 다시 들어오면 또 센다 — 탭이 살아 있는 동안(새로고침·페이지 이동)만 한 번(sessionStorage 기준).
 * 2026-12-17 사용자 «껐다 다시 키면 세야지». 그 전 숫자는 «기기당 하루 한 번»이라 바로 비교하지 않는다.
 */
export async function recordVisit(): Promise<void> {
  if (PREVIEW) return
  const day = todayKey()
  try {
    if (window.sessionStorage.getItem(VISIT_KEY) === day) return
  } catch {
    return // 저장이 안 되는 브라우저면 중복 집계를 막을 수 없으니 아예 세지 않는다
  }

  // 일반 HTTPS(REST) 먼저 — Firestore 실시간 채널(WebChannel)이 막힌 망(학교 망·광고 차단기)에선 SDK 쓰기·읽기가 멈춰
  // 머리글 «오늘·전체» 칸이 통째로 사라졌다(2026-11-18 사용자 «입장 수 어디로 감»). REST 가 안 되면 SDK 로 한 번 더.
  try {
    await restCommitVisit(day)
  } catch (e) {
    // 답이 늦은 것뿐이면 이미 세어졌을 수 있다 — 두 번 세지 않는다. 막힌 망의 SDK 는 끝나지 않으니 6초만 기다린다(2026-12-25)
    if ((e as Error)?.name === 'TimeoutError') throw e
    const db = getDb()
    await within(Promise.all([
      setDoc(doc(db, 'stats', `d_${day}`), { count: increment(1) }, { merge: true }),
      setDoc(doc(db, 'stats', 'total'), { count: increment(1) }, { merge: true }),
    ]), 6000)
  }

  // 쓰기가 성공한 뒤에 표시한다. 먼저 표시해 버리면 규칙 거절·네트워크 실패로 못 센 방문이
  // "이미 셌다"로 남아 그날은 영영 재시도되지 않는다(배포 직전 방문에서 실제로 겪었다).
  try {
    window.sessionStorage.setItem(VISIT_KEY, day)
  } catch {
    /* 여기까지 왔으면 집계는 이미 됐다 */
  }
}


/** REST 로 문서 하나의 count — 없으면 0(그날 첫 방문 전). 규칙상 stats 는 누구나 읽는다. */
async function restCount(id: string): Promise<number> {
  const r = await patientGet(`${FS_DOCS}/stats/${id}?key=${FS_KEY}`)
  if (r.status === 404) return 0
  if (!r.ok) throw new Error(`stats ${id} ${r.status}`)
  const j = (await r.json()) as { fields?: { count?: { integerValue?: string; doubleValue?: number } } }
  return Number(j.fields?.count?.integerValue ?? j.fields?.count?.doubleValue ?? 0)
}

/** REST 로 오늘·전체 +1(서버 increment — 규칙: count 가 정확히 1 늘어야 통과) */
async function restCommitVisit(day: string): Promise<void> {
  const inc = (id: string) => ({ transform: { document: `${FS_ROOT}/stats/${id}`, fieldTransforms: [{ fieldPath: 'count', increment: { integerValue: '1' } }] } })
  const r = await fetch(`${FS_DOCS}:commit?key=${FS_KEY}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ writes: [inc(`d_${day}`), inc('total')] }), signal: AbortSignal.timeout(6000) })
  if (!r.ok) throw new Error(`visit commit ${r.status}`)
}

/** 합계 문서(clickSum/하루·total) 하나 — slug → 수. 문서가 없으면 null. 한 화면에서 같은 문서는 한 번만 읽는다.
 *  일반 HTTPS 먼저 — 실시간 채널이 막힌 학교 망에선 SDK 읽기가 끝나지 않아 인기 차례가 안 떴다. 안 되면 SDK 로 한 번 더(2027-01-02) */
const sums = new Map<string, Promise<Record<string, number> | null>>()
function readSum(id: string): Promise<Record<string, number> | null> {
  let p = sums.get(id)
  if (!p) {
    p = restSum(id)
      .catch(async () => {
        const d = await within(getDoc(doc(getDb(), 'clickSum', id)), 8000)
        return d.exists() ? toCounts((d.data().c ?? {}) as Record<string, unknown>) : null
      })
      .catch((e) => { sums.delete(id); throw e })
    sums.set(id, p)
  }
  return p
}
const toCounts = (c: Record<string, unknown>) => Object.fromEntries(Object.entries(c).map(([k, v]) => [k, Number(v) || 0]))
async function restSum(id: string): Promise<Record<string, number> | null> {
  const r = await patientGet(`${FS_DOCS}/clickSum/${id}?key=${FS_KEY}`)
  if (r.status === 404) return null
  if (!r.ok) throw new Error(`clickSum ${id} ${r.status}`)
  const j = (await r.json()) as { fields?: { c?: { mapValue?: { fields?: Record<string, { integerValue?: string; doubleValue?: number }> } } } }
  return toCounts(Object.fromEntries(Object.entries(j.fields?.c?.mapValue?.fields ?? {}).map(([k, v]) => [k, v.integerValue ?? v.doubleValue])))
}
/** 오늘 앱별 클릭 수 — slug → 수. 그날 첫 클릭 전이면 빈 칸. */
export async function fetchTodayClicks(day = todayKey()): Promise<Record<string, number>> {
  return (await readSum(day)) ?? {}
}

export async function fetchVisitCounts(): Promise<VisitCounts> {
  try {
    const [today, total] = await Promise.all([restCount(`d_${todayKey()}`), restCount('total')])
    return { today, total }
  } catch {
    /* REST 가 막힌 망이면 SDK 로 */
  }
  const db = getDb()
  const [t, all] = await within(Promise.all([
    getDoc(doc(db, 'stats', `d_${todayKey()}`)),
    getDoc(doc(db, 'stats', 'total')),
  ]), 10000)
  return {
    today: Number(t.data()?.count ?? 0),
    total: Number(all.data()?.count ?? 0),
  }
}

// ── 인기 클릭 ───────────────────────────────────────────────────────────────

/** 카드 클릭 1회 기록. 실패해도 사용자 흐름을 막지 않는다(링크는 그대로 열린다). */
export function recordClick(slug: string, rawName: string): void {
  // 이 컴퓨터의 «최근 실행» 줄 — 모든 카드가 여기를 지나므로 한 곳에서 남긴다(서버로는 안 감)
  pushRecent(slug)
  if (PREVIEW) return
  // 규칙이 name 60자를 넘기면 거절한다 — 여기서 미리 자른다.
  const name = rawName.slice(0, 60)
  const day = todayKey()
  void restCommitClick(slug, name, day).catch((e) => {
    // 답이 늦은 것뿐이면 이미 세어졌을 수 있다 — 두 번 세지 않게 여기서 멈춘다
    if ((e as Error)?.name === 'TimeoutError') return
    return sdkRecordClick(slug, name, day).catch(() => {
      /* 통계 실패는 조용히 무시 */
    })
  })
}

/** «최근 실행»에 남기지 않고 수만 +1 — 인쇄한 한 장의 QR 로 들어온 수처럼 놀이가 아닌 것을 셀 때 */
export function countOnly(slug: string, name: string): void {
  if (PREVIEW) return
  void restCommitClick(slug, name.slice(0, 60), todayKey()).catch(() => { /* 통계 실패는 조용히 무시 */ })
}

/** 클릭도 방문 수처럼 일반 HTTPS(REST) 먼저 — 실시간 채널이 막힌 학교 망에선 SDK 쓰기가 멈춰 게임 클릭만 빠졌다
 *  (2026-12-17 사용자 «들어온 사람보다 게임한 게 더 작네»). keepalive = 화면이 바로 넘어가도 끝까지 보낸다. */
async function restCommitClick(slug: string, name: string, day: string): Promise<void> {
  const r = await fetch(`${FS_DOCS}:commit?key=${FS_KEY}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ writes: clickWrites(FS_ROOT, slug, name, day) }),
    keepalive: true,
    signal: AbortSignal.timeout(10000),
  })
  if (!r.ok) throw new Error(`click commit ${r.status}`)
}

async function sdkRecordClick(slug: string, name: string, day: string): Promise<void> {
  const db = getDb()
  await Promise.all([
    setDoc(doc(db, 'clicksDaily', `${day}__${slug}`), { date: day, slug, name, count: increment(1) }, { merge: true }),
    setDoc(doc(db, 'clicks', slug), { slug, name, count: increment(1) }, { merge: true }),
    // 홈 인기 순위용 합계 — 홈은 이 문서 3~4개만 읽는다(규칙: 한 칸만 +1, 올리는 칸 이름을 k 에)
    ...(SUM_SLUG.test(slug)
      ? [
          setDoc(doc(db, 'clickSum', day), { c: { [slug]: increment(1) }, k: slug }, { merge: true }),
          setDoc(doc(db, 'clickSum', 'total'), { c: { [slug]: increment(1) }, k: slug }, { merge: true }),
        ]
      : []),
  ])
}

/** 최근 48시간 조회수 — slug → 수. 홈 맨 위 인기 순위가 1등부터 마지막까지 세운다(2026-10-23 사용자 «최근 48시간 기준»).
 *  하루 합계 문서(clickSum/yyyymmdd) 사흘치만 읽는다 — 예전엔 앱별 clicksDaily 를 통째로(방문마다 수백 건) 읽어
 *  Firestore 읽기가 30일 364만 건(₩1,428)까지 났다(2026-11-08). 합계 문서가 아직 없으면(옮기기 전) 예전 방식으로 읽는다. */
type DayRow = { date: string; slug: string; count: number }
async function fetchDayRows(now: number): Promise<DayRow[]> {
  const win = window48(now)
  const [total, ...days] = await Promise.all([readSum('total'), ...win.map((w) => readSum(w.day))])
  if (!total) return fetchDayRowsLegacy(win)
  return days.flatMap((c, i) => Object.entries(c ?? {}).map(([slug, count]) => ({ date: win[i].day, slug, count })))
}
export async function fetchRecentCounts(now = Date.now()): Promise<Record<string, number>> {
  return sumWindow(await fetchDayRowsOnce(now), window48(now))
}

let rowsOnce: Promise<DayRow[]> | null = null
let rowsDay = ''
/** 켜 둔 채 날이 바뀌면 묵은 합계를 버린다 */
function dropOldDay(now: number) {
  const day = window48(now)[0].day
  if (rowsDay && rowsDay !== day) { sums.clear(); rowsOnce = null; recentOnce = null }
  rowsDay = day
}
function fetchDayRowsOnce(now: number): Promise<DayRow[]> {
  dropOldDay(now)
  if (!rowsOnce) rowsOnce = fetchDayRows(now).catch((e) => { rowsOnce = null; throw e })
  return rowsOnce
}
/** 어제·그제 이틀치(오늘은 뺀다) — 하루 종일 안 바뀌어 «오늘의 한 판»이 저녁에도 같은 놀이다. 위와 같은 문서를 쓰므로 더 읽지 않는다 */
export async function fetchSettledCountsOnce(now = Date.now()): Promise<Record<string, number>> {
  const win = window48(now).slice(1).map((w) => ({ day: w.day, weight: 1 }))
  return sumWindow(await fetchDayRowsOnce(now), win)
}

let recentOnce: Promise<Record<string, number>> | null = null
/** 48시간 클릭 — 고르기 카드와 아래 목록이 한 번만 읽어 나눠 쓴다 */
export function fetchRecentCountsOnce(): Promise<Record<string, number>> {
  dropOldDay(Date.now())
  if (!recentOnce) recentOnce = fetchRecentCounts().catch((e) => { recentOnce = null; throw e })
  return recentOnce
}

async function fetchDayRowsLegacy(win: ReturnType<typeof window48>): Promise<DayRow[]> {
  const snap = await getDocs(
    query(collection(getDb(), 'clicksDaily'), where('date', 'in', win.map((w) => w.day)))
  )
  return snap.docs.map((d) => {
    const v = d.data()
    return { date: String(v.date ?? ''), slug: String(v.slug ?? ''), count: Number(v.count ?? 0) }
  })
}

/** 전체 누적 클릭 수 — slug → 수(인기 순위 카드에 48시간 수와 함께 보인다). 합계 문서 1개, 없으면 예전 방식. */
export async function fetchTotalCounts(): Promise<Record<string, number>> {
  const total = await readSum('total')
  if (total) return total
  const snap = await getDocs(collection(getDb(), 'clicks'))
  const out: Record<string, number> = {}
  for (const d of snap.docs) {
    const v = d.data()
    out[String(v.slug ?? d.id)] = Number(v.count ?? 0)
  }
  return out
}

/** 누적 조회수는 한 번만 읽어 위 인기 순위와 아래 카드들이 같이 쓴다 — 같은 화면에서 clicks 를 두 번 읽지 않게(서버비).
 *  실패하면 다음 호출에서 다시 읽는다. */
let totalsOnce: Promise<Record<string, number>> | null = null
export function fetchTotalCountsOnce(): Promise<Record<string, number>> {
  if (!totalsOnce) totalsOnce = fetchTotalCounts().catch((e) => { totalsOnce = null; throw e })
  return totalsOnce
}

// ── 글별 댓글 ───────────────────────────────────────────────────────────────
// 방명록과 같은 계약에서 출발하되, 교차검증에서 잡힌 세 가지를 고쳤다.
//
// ① **댓글 문서에 uid 를 두지 않는다.** 두면 「익명」으로 쓴 글과 이름을 적은 글이 같은 uid 로
//    묶여 누구나 대조만으로 익명 작성자를 특정할 수 있다. 소유권은 commentOwners 에 따로 두고
//    그 문서는 본인만 읽는다. 삭제 권한은 규칙이 그 문서를 열어 검사한다.
// ② **최신순으로 읽고 화면에서 뒤집는다.** 오래된 순 + limit 이면 댓글이 상한을 넘는 순간
//    새 댓글이 영원히 화면에 안 나온다(구독 결과가 옛 200개에 고정된다).
// ③ localStorage 는 읽기도 막힐 수 있다(사파리 프라이빗 등). 읽기·쓰기 전부 감싼다.
//
// ⚠️ 남은 한계: 30초 쿨다운은 **이 브라우저의 편의**일 뿐 서버 강제가 아니다. SDK 를 직접 부르면
//    우회된다. Firestore 규칙만으로는 이걸 못 막는다(규칙은 같은 배치 안의 다른 쓰기를 못 본다).
//    진짜 방어는 Firebase App Check 이고, 그건 콘솔 설정이 필요하다.

export interface Comment {
  id: string
  slug: string
  nickname: string
  message: string
  createdAt: number | null
  /** 무엇에 대한 답인가. 최상위면 null. 방명록 쪽지 id 또는 최상위 댓글 id. */
  parentId: string | null
  /** 주인(심쌤)이 단 답변인가. 규칙이 강제하므로 위조할 수 없다. */
  isOwner: boolean
}

/**
 * 방명록 답글이 쓰는 예약 slug. 🔴 **여기 한 곳에만 둔다** — 규칙(firestore.rules)과
 * 짝이라, 주석으로만 적어 두면 갈린다. 규칙은 이 칸에 parentId 없는 글을 허용하지 않는다.
 */
export const GUESTBOOK_SLUG = 'guestbook'

export const COMMENT_MAX = 1000
export const COMMENT_NICK_MAX = 20
export const COMMENT_PAGE = 200

const C_COOLDOWN_MS = 30_000
const C_COOLDOWN_KEY = 'simteacher:comments:lastPost'
const C_MINE_KEY = 'simteacher:comments:mine'

function readLS(key: string): string | null {
  try {
    return window.localStorage.getItem(key)
  } catch {
    return null // 저장소가 아예 막힌 브라우저 — 없는 것으로 다룬다
  }
}
function writeLS(key: string, value: string) {
  try {
    window.localStorage.setItem(key, value)
  } catch {
    /* 무시 */
  }
}

export function commentCooldownLeftMs(): number {
  if (typeof window === 'undefined') return 0
  const last = Number(readLS(C_COOLDOWN_KEY) ?? 0)
  return Math.max(0, C_COOLDOWN_MS - (Date.now() - last))
}

/** 내가 쓴 댓글 id — 삭제 버튼을 «보여줄지» 정하는 데만 쓴다. 실제 권한은 규칙이 판단한다. */
export function myCommentIds(): string[] {
  if (typeof window === 'undefined') return []
  try {
    const raw = readLS(C_MINE_KEY)
    const arr = raw ? (JSON.parse(raw) as unknown) : []
    return Array.isArray(arr) ? arr.filter((v): v is string => typeof v === 'string') : []
  } catch {
    return []
  }
}
function rememberMine(id: string) {
  const next = [...myCommentIds(), id].slice(-300)
  writeLS(C_MINE_KEY, JSON.stringify(next))
}
function forgetMine(id: string) {
  writeLS(C_MINE_KEY, JSON.stringify(myCommentIds().filter((v) => v !== id)))
}

/**
 * 최신순으로 구독하고, 화면에 줄 때 시간순으로 뒤집는다.
 * 오래된 순 + limit 으로 구독하면 댓글이 상한을 넘는 순간 새 댓글이 결과에서 빠진다.
 */
export function subscribeComments(
  slug: string,
  onData: (rows: Comment[]) => void,
  onError: (e: unknown) => void,
  max = COMMENT_PAGE
): Unsubscribe {
  const q = query(
    collection(getDb(), 'comments'),
    where('slug', '==', slug),
    orderBy('createdAt', 'desc'),
    limit(max)
  )
  return onSnapshot(
    q,
    (snap) => {
      const rows = snap.docs.map((d) => {
        const v = d.data()
        const ts = v.createdAt
        return {
          id: d.id,
          slug: String(v.slug ?? ''),
          nickname: String(v.nickname ?? ''),
          message: String(v.message ?? ''),
          createdAt: ts instanceof Timestamp ? ts.toMillis() : null,
          parentId: typeof v.parentId === 'string' ? v.parentId : null,
          // 🔴 truthy 검사 금지 — 반드시 === true. 배지는 신뢰 신호다.
          isOwner: v.owner === true,
        }
      })
      onData(rows.reverse()) // 화면은 위에서 아래로 시간순
    },
    onError
  )
}

/**
 * 쪽지 하나에 달린 답글만 구독한다.
 *
 * 🔴 방명록 답글 전부를 `slug=='guestbook'` 한 칸으로 구독하면 안 된다 — 답글이 200 을 넘는
 *    순간 **오래된 쪽지의 답글이 조용히 사라진다**(규칙의 list 상한 200 은 클라이언트가 못 늘린다).
 *    8way 교차검증에서 4계열 전원이 같은 지적을 했다. 그래서 «부모별»로 나눠 구독하고,
 *    쪽지의 답글은 **펼칠 때만** 읽는다(안 펼치면 읽기 0).
 */
export function subscribeReplies(
  slug: string,
  parentId: string,
  onData: (rows: Comment[]) => void,
  onError: (e: unknown) => void,
  max = COMMENT_PAGE
): Unsubscribe {
  const q = query(
    collection(getDb(), 'comments'),
    where('slug', '==', slug),
    where('parentId', '==', parentId),
    orderBy('createdAt', 'asc'),
    limit(max)
  )
  return onSnapshot(
    q,
    (snap) =>
      onData(
        snap.docs.map((d) => {
          const v = d.data()
          const ts = v.createdAt
          return {
            id: d.id,
            slug: String(v.slug ?? ''),
            nickname: String(v.nickname ?? ''),
            message: String(v.message ?? ''),
            createdAt: ts instanceof Timestamp ? ts.toMillis() : null,
            parentId: typeof v.parentId === 'string' ? v.parentId : null,
            isOwner: v.owner === true,
          }
        })
      ),
    onError
  )
}

/**
 * 쪽지에 답글이 하나라도 있는가 — 있으면 처음부터 펼쳐 둔다(2026-10-23 «문의에 내가 댓글을 달면 기본 펼치기»).
 * 쪽지마다 1건만 읽는다(limit 1). 답글 전체를 slug 한 칸으로 읽지 않는 이유는 subscribeReplies 위 주석과 같다.
 */
const ANSWER_NAME_UNTIL = Date.parse('2026-11-14T00:00:00+09:00')
/** 목록 한 줄에 붙일 답글 수·심쌤 답변 여부 — 화면에 보이는 줄만 읽는다(쪽지마다 답글 수만큼, 상한 50). */
export async function fetchReplyMeta(parentId: string): Promise<{ count: number; answered: boolean }> {
  const snap = await getDocs(
    query(
      collection(getDb(), 'comments'),
      where('slug', '==', GUESTBOOK_SLUG),
      where('parentId', '==', parentId),
      orderBy('createdAt', 'asc'),
      limit(50)
    )
  )
  // 답변 = 주인 배지 답글(규칙이 지킨다) · 또는 «선행쌤» 이름 답글 중 ANSWER_NAME_UNTIL 이전 것.
  //   주인 계정이 아직 없어 그때까지 사이트 주인이 이 이름으로 답했다(2026-11-13 실측 8개 글의 답글 전부).
  //   🔴 이름은 아무나 쓸 수 있다 — 그 뒤에 달린 «선행쌤» 답글은 배지를 못 켠다(교차검증 4계열 «배지 위조»). createdAt 은 규칙이 서버 시각으로 강제.
  return {
    count: snap.size,
    answered: snap.docs.some((d) => {
      const v = d.data()
      if (v.owner === true) return true
      const at = v.createdAt instanceof Timestamp ? v.createdAt.toMillis() : Infinity
      return String(v.nickname ?? '').trim() === '선행쌤' && at < ANSWER_NAME_UNTIL
    }),
  }
}

export async function hasReplies(slug: string, parentId: string): Promise<boolean> {
  const snap = await getDocs(
    query(
      collection(getDb(), 'comments'),
      where('slug', '==', slug),
      where('parentId', '==', parentId),
      orderBy('createdAt', 'asc'),
      limit(1)
    )
  )
  return !snap.empty
}

export async function postComment(input: {
  slug: string
  nickname: string
  message: string
  /** 답글이면 부모 id — 최상위 댓글 id 또는 방명록 쪽지 id */
  parentId?: string
}): Promise<string> {
  assertCanSave()
  const nickname = input.nickname.trim().slice(0, COMMENT_NICK_MAX)
  const message = input.message.trim().slice(0, COMMENT_MAX)
  if (!message) throw new Error('내용을 적어주세요.')
  // 규칙이 보는 것과 같은 형식을 여기서도 본다. 여기서 걸러야 사용자가
  // 「권한 없음」이라는 알 수 없는 오류 대신 뜻이 통하는 말을 본다.
  // 형식만 본다. 「실제로 있는 글인가」는 검사하지 않는다 — 규칙도 글 목록을 모르므로
  // SDK 를 직접 부르면 없는 slug 로도 문서를 만들 수 있다. 다만 읽기는 언제나
  // where(slug == 실제 글) 이라 그런 문서는 아무 화면에도 안 나오고 저장 공간만 쓴다.
  // 이것도 도배와 같은 뿌리(서버 강제 부재)이고, 처방도 같다: App Check.
  if (!/^[a-z0-9-]{1,100}$/.test(input.slug)) throw new Error('잘못된 글 주소입니다.')
  if (commentCooldownLeftMs() > 0) throw new Error('조금 전에 남기셨어요. 30초 뒤에 다시 시도해주세요.')

  if (input.parentId !== undefined && !/^[A-Za-z0-9_-]{1,64}$/.test(input.parentId)) {
    throw new Error('잘못된 답글 대상입니다.')
  }
  if (input.slug === GUESTBOOK_SLUG && !input.parentId) {
    throw new Error('방명록 답글에는 대상 쪽지가 필요합니다.')
  }

  const uid = await ensureUid()
  const db = getDb()
  // 문서 id 를 먼저 정해야 소유권 문서를 같은 id 로 만들 수 있다.
  // 🔴 규칙이 `getAfter` 로 «같은 배치에 소유권 문서가 있는가»를 확인한다 — 둘은 반드시 함께 쓴다.
  //    예전엔 댓글만 만들어 둘 수 있었고, 그런 댓글은 나중에 아무나 자기 것이라 주장해 지울 수 있었다.
  const ref = doc(collection(db, 'comments'))
  const batch = writeBatch(db)
  batch.set(ref, {
    slug: input.slug,
    nickname, // 빈 문자열 그대로 — 화면에서 「익명」으로 그린다
    message,
    createdAt: serverTimestamp(),
    // 🔴 키 자체를 조건부로 넣는다. `parentId: undefined` 는 Firestore 가 거부하고,
    //    `owner: false` 는 규칙이 통째로 거절한다(owner 는 있거나 없거나 둘 중 하나).
    ...(input.parentId ? { parentId: input.parentId } : {}),
    ...(isOwnerSignedIn() ? { owner: true as const } : {}),
  })
  batch.set(doc(db, 'commentOwners', ref.id), { uid })
  await batch.commit()

  rememberMine(ref.id)
  writeLS(C_COOLDOWN_KEY, String(Date.now()))
  return ref.id
}

/** 본인 댓글만 지워진다 — 규칙이 commentOwners 를 열어 uid 를 검사한다. */
export async function deleteComment(id: string): Promise<void> {
  assertCanSave()
  await ensureUid()
  const db = getDb()
  const batch = writeBatch(db)
  batch.delete(doc(db, 'comments', id))
  batch.delete(doc(db, 'commentOwners', id))
  await batch.commit()
  forgetMine(id)
}

// ── 글 조회수 ───────────────────────────────────────────────────────────────
// 방문자 수와 같은 성격이다: **정확한 조회수가 아니라 근사치**다.
// 같은 브라우저는 같은 글을 하루 한 번만 센다 — 새로고침할 때마다 오르면 숫자가 거짓말을 한다.
// 저장소가 막힌 브라우저(사파리 프라이빗 등)에서는 중복을 막을 방법이 없으니 아예 세지 않는다.

const VIEW_KEY_PREFIX = 'simteacher:viewed:'

/**
 * 조회 1회 기록. 실패해도 화면을 막지 않는다(숫자는 글보다 덜 중요하다).
 * 표시는 쓰기가 «성공한 뒤에» 한다 — 먼저 표시하면 규칙 거절·오프라인으로 못 센 조회가
 * 「이미 셌다」로 남아 그날은 영영 재시도되지 않는다(방문자 카운터에서 실제로 겪었다).
 */
export async function recordPostView(slug: string): Promise<void> {
  if (PREVIEW) return
  if (!/^[a-z0-9-]{1,100}$/.test(slug)) return
  const key = `${VIEW_KEY_PREFIX}${slug}`
  const day = todayKey()
  if (readLS(key) === day) return
  // 저장소가 아예 막혀 있으면 중복 집계를 못 막으므로 세지 않는다.
  try {
    window.localStorage.setItem(`${key}:probe`, day)
    window.localStorage.removeItem(`${key}:probe`)
  } catch {
    return
  }

  try {
    await setDoc(
      doc(getDb(), 'postViews', slug),
      { slug, count: increment(1) },
      { merge: true }
    )
    writeLS(key, day)
  } catch {
    /* 집계 실패는 조용히 무시 — 다음 방문에 다시 시도된다 */
  }
}

/** 글 하나의 조회수. 문서가 없으면 0. */
export async function fetchPostViews(slug: string): Promise<number> {
  const snap = await getDoc(doc(getDb(), 'postViews', slug))
  return Number(snap.data()?.count ?? 0)
}

/**
 * 전체 글의 조회수를 한 번에. 목록 화면이 글 수만큼 읽기를 날리지 않게 하려고 있다.
 * 규칙이 list 에 상한을 걸어 두었으므로 limit 은 «반드시» 붙여야 한다.
 */
export async function fetchAllPostViews(): Promise<Record<string, number>> {
  const snap = await getDocs(query(collection(getDb(), 'postViews'), limit(200)))
  const out: Record<string, number> = {}
  snap.docs.forEach((d) => {
    out[d.id] = Number(d.data().count ?? 0)
  })
  return out
}

// ── 음악감상실 재생 수 ──────────────────────────────────────────────────────
// 같은 브라우저는 같은 곡을 하루 한 번만 센다(글 조회수와 같은 근사치) — 반복 재생·이어 듣기로 순위가 부풀지 않게.

const PLAY_KEY = 'simteacher:played'

/** 곡 재생 1회 기록. 실패해도 재생은 그대로 된다. 표시는 쓰기가 성공한 뒤에 한다. */
export async function recordSongPlay(id: string): Promise<void> {
  if (PREVIEW) return
  if (!/^[a-z0-9-]{1,60}$/.test(id)) return
  const day = todayKey()
  let seen: Record<string, string> = {}
  try {
    seen = JSON.parse(window.localStorage.getItem(PLAY_KEY) ?? '{}') as Record<string, string>
  } catch {
    return // 저장소가 막힌 브라우저는 중복을 못 막으니 세지 않는다
  }
  if (seen[id] === day) return
  const db = getDb()
  try {
    await Promise.all([
      setDoc(doc(db, 'songPlaysDaily', `${day}__${id}`), { date: day, id, count: increment(1) }, { merge: true }),
      setDoc(doc(db, 'songPlays', id), { id, count: increment(1) }, { merge: true }),
    ])
    // 오늘 것만 남겨 저장소가 곡 수만큼 끝없이 자라지 않게
    const next: Record<string, string> = { [id]: day }
    for (const [k, v] of Object.entries(seen)) if (v === day) next[k] = v
    window.localStorage.setItem(PLAY_KEY, JSON.stringify(next))
  } catch {
    /* 집계 실패는 조용히 무시 */
  }
}

/** 「누적 컬렉션 + 날짜별 컬렉션」 쌍에서 최근 48시간(홈 인기 순위와 같은 창)과 전체 누적을 읽는다 — 문서 필드는 date·id·count. */
async function fetchWindowCounts(
  totalColl: string,
  dailyColl: string,
  now: number
): Promise<{ recent: Record<string, number>; total: Record<string, number> }> {
  const db = getDb()
  const win = window48(now)
  const [daily, all] = await Promise.all([
    getDocs(query(collection(db, dailyColl), where('date', 'in', win.map((w) => w.day)), limit(1500))),
    getDocs(query(collection(db, totalColl), limit(500))),
  ])
  const recent = sumWindow(
    daily.docs.map((d) => {
      const v = d.data()
      return { date: String(v.date ?? ''), slug: String(v.id ?? ''), count: Number(v.count ?? 0) }
    }),
    win
  )
  const total: Record<string, number> = {}
  for (const d of all.docs) total[d.id] = Number(d.data().count ?? 0)
  return { recent, total }
}

/** 곡별 재생 수 — 최근 48시간과 전체 누적 */
export function fetchSongPlays(now = Date.now()) {
  return fetchWindowCounts('songPlays', 'songPlaysDaily', now)
}

// ── 서재 책 클릭 수 ─────────────────────────────────────────────────────────
// 홈 카드 클릭(recordClick)과 같은 셈법 — 누를 때마다 1(하루 1번으로 줄이지 않는다). 홈 clicks 와는 컬렉션을 나눈다
// (홈 인기 순위가 clicks 를 통째로 읽어서, 책 수만큼 홈 읽기가 늘어난다).

/** 책 표지 클릭 1회 기록. 실패해도 책은 그대로 열린다. */
export function recordBookClick(slug: string): void {
  if (PREVIEW) return
  if (!/^[a-z0-9-]{1,60}$/.test(slug)) return
  const day = todayKey()
  const db = getDb()
  void Promise.all([
    setDoc(doc(db, 'bookClicksDaily', `${day}__${slug}`), { date: day, id: slug, count: increment(1) }, { merge: true }),
    setDoc(doc(db, 'bookClicks', slug), { id: slug, count: increment(1) }, { merge: true }),
  ]).catch(() => {
    /* 통계 실패는 조용히 무시 */
  })
}

/** 책별 클릭 수 — 최근 48시간과 전체 누적 */
export function fetchBookClicks(now = Date.now()) {
  return fetchWindowCounts('bookClicks', 'bookClicksDaily', now)
}
