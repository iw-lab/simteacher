/**
 * Firestore 보안 규칙 시험 — 「규칙이 무엇을 막는가」를 실제로 실행해 본다.
 *
 * 🔴 문법만 보는 검사는 소용이 없다. 2026-09-18 에 `emulators:exec` 로 «컴파일 확인»을 했는데,
 *    일부러 깨뜨린 규칙도 그대로 통과했다 — 무는지 확인하지 않은 가드는 가드가 아니다.
 *    그래서 여기서는 실제 쓰기·삭제를 시도해 허용/거부를 본다.
 */
import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest'
import {
  initializeTestEnvironment,
  assertFails,
  assertSucceeds,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing'
import { readFileSync } from 'node:fs'
import { clickWrites } from '../src/lib/click-writes'
import {
  createWishWrites, needWrites, setStatusWrites, triedWrites, publicQuery, adminQuery, parseWish, parseMeta, contactReason,
  type WishInput, type WishGrade, type RestDoc,
} from '../src/lib/wish'

/** 연락처 모양 — 규칙과 화면 검사(contactReason)가 둘 다 막아야 한다 */
const CONTACT_SAMPLES = [
  '010-1234-5678', '010 1234 5678', '010.1234.5678', '01012345678', '02-123-4567', '공일공 말고 010 - 1234 - 5678 로',
  '０１０１２３４５６７８', 'ssam@naver.com', '쌤＠gmail', 'http://a.b', 'https://x', 'www.ssam', 'naver.com 에서',
  'abc.kr', 'my.net', 'x.CO.KR', '블로그 ssam . com',
]
const CLEAN_SAMPLES = ['구구단 2단부터 9단까지', '2027.01.02 수업', '100까지 수 세기', '3·4학년 분수', '1반 2반 대항 달리기', '받아쓰기 빙고 (30칸)', 'e.g. 영어 단어', '컴퓨터로 하는 코딩 놀이', 'HTTP 상태 번호 맞히기']
import { doc, setDoc, deleteDoc, serverTimestamp, writeBatch } from 'firebase/firestore'

const OWNER = 'HESfBwIQeeNXClAV1glwXEtJc433'   // 규칙의 ownerUid() 와 같은 값
// 에뮬레이터 자리는 emulators:exec 가 알려 준다 — 다른 프로젝트가 8080 을 쓰면 남의 에뮬레이터에 규칙을 덮어쓸 뻔했다(2027-01-02)
const [FS_HOST, FS_PORT] = ((h) => [h[0], Number(h[1])] as [string, number])((process.env.FIRESTORE_EMULATOR_HOST || '127.0.0.1:8080').split(':'))
let env: RulesTestEnvironment

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-rules',
    firestore: { rules: readFileSync('firestore.rules', 'utf8'), host: FS_HOST, port: FS_PORT },
  })
})
afterAll(async () => env?.cleanup())
beforeEach(async () => env.clearFirestore())

/** 댓글 + 소유권 문서를 «한 배치로» 쓴다 — 규칙이 요구하는 정상 경로 */
async function post(db: ReturnType<RulesTestEnvironment['authenticatedContext']>['firestore'] extends never ? never : any, uid: string, id: string, data: Record<string, unknown>) {
  const b = writeBatch(db)
  b.set(doc(db, 'comments', id), { nickname: '', message: 'ㅎㅇ', createdAt: serverTimestamp(), ...data })
  b.set(doc(db, 'commentOwners', id), { uid })
  return b.commit()
}

describe('댓글 규칙', () => {
  // 2026-11-10 사용자 «왜 갑자기 선행쌤 답글이 안 달아지지?» — 여러 줄 답글이 «Missing or insufficient permissions».
  // RE2 의 . 은 줄바꿈을 못 건넌다 → '.*\\S.*' 가 줄바꿈 있는 글을 통째로 거절했다(한 줄 «감사합니다^^» 는 통과).
  it('🔴 여러 줄 댓글·답글도 쓸 수 있다(줄바꿈)', async () => {
    const db = env.authenticatedContext('aaa').firestore()
    await assertSucceeds(post(db, 'aaa', 'm1', { slug: 'hello-world', message: '첫 줄입니다.\n둘째 줄입니다.^^' }))
    await assertSucceeds(post(db, 'aaa', 'm2', { slug: 'hello-world', message: '\n\n가운데만 글\n', nickname: '담임쌤' }))
  })
  it('공백·줄바꿈만 있는 글은 여전히 거부', async () => {
    const db = env.authenticatedContext('aaa').firestore()
    await assertFails(post(db, 'aaa', 'm3', { slug: 'hello-world', message: '\n  \n\t' }))
    // 교차검증(codex): 유니코드 공백(NBSP·전각 공백·폭 없는 공백)만으로도 «빈 글»이다
    await assertFails(post(db, 'aaa', 'm4', { slug: 'hello-world', message: '\n\u00A0\n\u3000\u200B' }))
    await assertFails(post(db, 'aaa', 'm5', { slug: 'hello-world', message: '\n\u2002\u000B\u0085\u2029\n' }))
    await assertSucceeds(post(db, 'aaa', 'm6', { slug: 'hello-world', message: '\u2002가\u3000' }))
  })
  it('🔴 이름: 특수 공백만·폭 없는 문자로 «심쌤» 사칭 금지', async () => {
    const db = env.authenticatedContext('aaa').firestore()
    await assertFails(post(db, 'aaa', 'n1', { slug: 'hello-world', nickname: '\u00A0\u200B' }))
    await assertFails(post(db, 'aaa', 'n2', { slug: 'hello-world', nickname: '심\u200B쌤' }))
    await assertFails(post(db, 'aaa', 'n4', { slug: 'hello-world', nickname: '심\u2066쌤\u2069' }))
    await assertFails(post(db, 'aaa', 'm7', { slug: 'hello-world', message: '\u2060' }))
    await assertSucceeds(post(db, 'aaa', 'n3', { slug: 'hello-world', nickname: '바다 선생님' }))
    await assertFails(post(db, 'aaa', 'n5', { slug: 'hello-world', nickname: '\u1109\u1175\u11B7\u110A\u1162\u11B7' }))   // 조합형 자모 «심쌤»
    await assertFails(post(db, 'aaa', 'n6', { slug: 'hello-world', nickname: '심\u180E쌤' }))
    await assertSucceeds(post(db, 'aaa', 'n7', { slug: 'hello-world', nickname: 'ㅋㅋ Kim_3' }))
  })
  it('글: 보이는 글자가 있어야 — 결합 문자·변형 선택자만은 거부 · 이모지·^^ 만은 허용', async () => {
    const db = env.authenticatedContext('aaa').firestore()
    await assertFails(post(db, 'aaa', 'v1', { slug: 'hello-world', message: '\u034F' }))
    await assertFails(post(db, 'aaa', 'v2', { slug: 'hello-world', message: '\uFE0F\n\u200D' }))
    await assertSucceeds(post(db, 'aaa', 'v3', { slug: 'hello-world', message: '👍' }))
    await assertSucceeds(post(db, 'aaa', 'v4', { slug: 'hello-world', message: '^^' }))
    await assertSucceeds(post(db, 'aaa', 'v5', { slug: 'hello-world', message: '감사합니다.\n다음에도 부탁드려요 :)' }))
  })

  it('보통 사람은 최상위 댓글을 쓸 수 있다', async () => {
    const db = env.authenticatedContext('aaa').firestore()
    await assertSucceeds(post(db, 'aaa', 'c1', { slug: 'hello-world' }))
  })

  it('🔴 배지는 위조할 수 없다 — 주인이 아니면 owner:true 가 거부된다', async () => {
    const db = env.authenticatedContext('attacker').firestore()
    await assertFails(post(db, 'attacker', 'c2', { slug: 'hello-world', owner: true }))
  })

  it('주인은 배지를 달 수 있다', async () => {
    const db = env.authenticatedContext(OWNER).firestore()
    await assertSucceeds(post(db, OWNER, 'c3', { slug: 'hello-world', owner: true }))
  })

  it('owner:false 는 아예 받지 않는다 (있거나 없거나)', async () => {
    const db = env.authenticatedContext('aaa').firestore()
    await assertFails(post(db, 'aaa', 'c4', { slug: 'hello-world', owner: false }))
  })

  it('🔴 주인이 아니면 「심쌤」을 사칭하는 이름을 못 쓴다', async () => {
    const db = env.authenticatedContext('aaa').firestore()
    await assertFails(post(db, 'aaa', 'c5', { slug: 'hello-world', nickname: '심쌤' }))
    await assertFails(post(db, 'aaa', 'c5b', { slug: 'hello-world', nickname: '선행쌤' }))
    await assertFails(post(db, 'aaa', 'c6', { slug: 'hello-world', nickname: '진짜 심쌤임' }))
  })

  it('🔴 소유권 문서 없이 태어날 수 없다 (선점 공격 차단)', async () => {
    const db = env.authenticatedContext('aaa').firestore()
    await assertFails(
      setDoc(doc(db, 'comments', 'c7'), { slug: 'hello-world', nickname: '', message: 'ㅎㅇ', createdAt: serverTimestamp() })
    )
  })
})

describe('답글 규칙', () => {
  it('최상위 댓글에는 답글을 달 수 있다', async () => {
    const a = env.authenticatedContext('aaa').firestore()
    await post(a, 'aaa', 'p1', { slug: 'hello-world' })
    const b = env.authenticatedContext('bbb').firestore()
    await assertSucceeds(post(b, 'bbb', 'r1', { slug: 'hello-world', parentId: 'p1' }))
  })

  it('🔴 답글에 또 답글은 달 수 없다 (깊이 2 를 규칙이 강제한다)', async () => {
    const a = env.authenticatedContext('aaa').firestore()
    await post(a, 'aaa', 'p2', { slug: 'hello-world' })
    await post(a, 'aaa', 'r2', { slug: 'hello-world', parentId: 'p2' })
    const b = env.authenticatedContext('bbb').firestore()
    await assertFails(post(b, 'bbb', 'r3', { slug: 'hello-world', parentId: 'r2' }))
  })

  it('🔴 없는 부모를 가리키는 답글은 거부된다', async () => {
    const db = env.authenticatedContext('aaa').firestore()
    await assertFails(post(db, 'aaa', 'r4', { slug: 'hello-world', parentId: 'nosuchparent' }))
  })

  it('방명록 쪽지에는 답글을 달 수 있다', async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'guestbook', 'g1'), {
        nickname: '익명', message: 'ㅎㅇ', color: 'yellow', uid: 'zzz', createdAt: new Date(),
      })
    })
    const db = env.authenticatedContext('aaa').firestore()
    await assertSucceeds(post(db, 'aaa', 'gr1', { slug: 'guestbook', parentId: 'g1' }))
  })

  it('🔴 없는 쪽지에 답글은 거부된다', async () => {
    const db = env.authenticatedContext('aaa').firestore()
    await assertFails(post(db, 'aaa', 'gr2', { slug: 'guestbook', parentId: 'nosuchnote' }))
  })

  it("🔴 예약 slug 'guestbook' 에 최상위 댓글은 못 쓴다", async () => {
    const db = env.authenticatedContext('aaa').firestore()
    await assertFails(post(db, 'aaa', 'gr3', { slug: 'guestbook' }))
  })
})

describe('방명록 말머리·제목 규칙(2026-11-13 게시판 목록)', () => {
  const note = (uid: string, extra: Record<string, unknown> = {}) =>
    ({ nickname: '익명의 선생님', message: '안녕하세요', color: 'yellow', uid, createdAt: serverTimestamp(), ...extra })
  it('말머리·제목 없이(옛 화면)도 · 있어도 쓸 수 있다', async () => {
    const db = env.authenticatedContext('aaa').firestore()
    await assertSucceeds(setDoc(doc(db, 'guestbook', 'n1'), note('aaa')))
    await assertSucceeds(setDoc(doc(db, 'guestbook', 'n2'), note('aaa', { category: 'bug', title: 'A키가 안 눌려요' })))
    await assertSucceeds(setDoc(doc(db, 'guestbook', 'n3'), note('aaa', { category: 'hello' })))
  })
  it('🔴 정해진 말머리만 · 제목은 1~60자 글자만 · 다른 칸은 못 싣는다', async () => {
    const db = env.authenticatedContext('aaa').firestore()
    await assertFails(setDoc(doc(db, 'guestbook', 'b1'), note('aaa', { category: 'notice' })))
    await assertFails(setDoc(doc(db, 'guestbook', 'b2'), note('aaa', { category: 'ask', title: '' })))
    await assertFails(setDoc(doc(db, 'guestbook', 'b3'), note('aaa', { category: 'ask', title: 'ㄱ'.repeat(61) })))
    await assertFails(setDoc(doc(db, 'guestbook', 'b4'), note('aaa', { category: 'ask', title: 7 })))
    await assertFails(setDoc(doc(db, 'guestbook', 'b7'), note('aaa', { category: 'ask', title: '   ' })))
    await assertFails(setDoc(doc(db, 'guestbook', 'b5'), note('aaa', { category: 'ask', answered: true })))
    await assertFails(setDoc(doc(db, 'guestbook', 'b6'), note('bbb', { category: 'ask' })))
  })
})

describe('삭제 규칙', () => {
  it('본인 글만 지운다', async () => {
    const a = env.authenticatedContext('aaa').firestore()
    await post(a, 'aaa', 'd1', { slug: 'hello-world' })
    const b = env.authenticatedContext('bbb').firestore()
    await assertFails(deleteDoc(doc(b, 'comments', 'd1')))
    await assertSucceeds(deleteDoc(doc(a, 'comments', 'd1')))
  })

  it('주인은 남의 글도 지운다 (모더레이션)', async () => {
    const a = env.authenticatedContext('aaa').firestore()
    await post(a, 'aaa', 'd2', { slug: 'hello-world' })
    const o = env.authenticatedContext(OWNER).firestore()
    await assertSucceeds(deleteDoc(doc(o, 'comments', 'd2')))
  })

  it('수정은 누구도 못 한다', async () => {
    const a = env.authenticatedContext('aaa').firestore()
    await post(a, 'aaa', 'd3', { slug: 'hello-world' })
    await assertFails(setDoc(doc(a, 'comments', 'd3'), { slug: 'hello-world', nickname: '', message: '바꿔치기', createdAt: serverTimestamp() }))
  })
})

describe('음악감상실 재생 수 규칙', () => {
  const anon = () => env.unauthenticatedContext().firestore()

  it('처음 재생은 1로 만들고, 다음부터는 +1 만 된다', async () => {
    const db = anon()
    await assertSucceeds(setDoc(doc(db, 'songPlays', 'abcrocket'), { id: 'abcrocket', count: 1 }))
    await assertSucceeds(setDoc(doc(db, 'songPlays', 'abcrocket'), { id: 'abcrocket', count: 2 }))
    await assertFails(setDoc(doc(db, 'songPlays', 'abcrocket'), { id: 'abcrocket', count: 100 }))
  })

  it('🔴 처음부터 큰 수로 만들 수 없다 · 문서 이름과 id 가 달라도 안 된다 · 지울 수 없다', async () => {
    const db = anon()
    await assertFails(setDoc(doc(db, 'songPlays', 'yeouya'), { id: 'yeouya', count: 999 }))
    await assertFails(setDoc(doc(db, 'songPlays', 'yeouya'), { id: 'abcrocket', count: 1 }))
    await assertFails(setDoc(doc(db, 'songPlays', 'Bad_ID'), { id: 'Bad_ID', count: 1 }))
    await assertSucceeds(setDoc(doc(db, 'songPlays', 'yeouya'), { id: 'yeouya', count: 1 }))
    await assertFails(deleteDoc(doc(db, 'songPlays', 'yeouya')))
  })

  it('날짜별 문서는 «날짜__id» 이름에 +1 만', async () => {
    const db = anon()
    await assertSucceeds(setDoc(doc(db, 'songPlaysDaily', '20261023__abcrocket'), { date: '20261023', id: 'abcrocket', count: 1 }))
    await assertSucceeds(setDoc(doc(db, 'songPlaysDaily', '20261023__abcrocket'), { date: '20261023', id: 'abcrocket', count: 2 }))
    await assertFails(setDoc(doc(db, 'songPlaysDaily', '20261023__abcrocket'), { date: '20261023', id: 'abcrocket', count: 50 }))
    await assertFails(setDoc(doc(db, 'songPlaysDaily', '20261023__yeouya'), { date: '20261023', id: 'abcrocket', count: 1 }))
    await assertFails(setDoc(doc(db, 'songPlaysDaily', '20261023__x'), { date: '20261023', id: 'x', count: 1, extra: 1 }))
  })
})

describe('서재 책 클릭 수 규칙', () => {
  const anon = () => env.unauthenticatedContext().firestore()
  it('처음은 1, 다음부터 +1 만 · 큰 수·이름 불일치·삭제는 거부', async () => {
    const db = anon()
    await assertSucceeds(setDoc(doc(db, 'bookClicks', 'gwahak-1'), { id: 'gwahak-1', count: 1 }))
    await assertSucceeds(setDoc(doc(db, 'bookClicks', 'gwahak-1'), { id: 'gwahak-1', count: 2 }))
    await assertFails(setDoc(doc(db, 'bookClicks', 'gwahak-1'), { id: 'gwahak-1', count: 9 }))
    await assertFails(setDoc(doc(db, 'bookClicks', 'x'), { id: 'x', count: 500 }))
    await assertFails(setDoc(doc(db, 'bookClicks', 'y'), { id: 'z', count: 1 }))
    await assertFails(deleteDoc(doc(db, 'bookClicks', 'gwahak-1')))
    await assertSucceeds(setDoc(doc(db, 'bookClicksDaily', '20261023__gwahak-1'), { date: '20261023', id: 'gwahak-1', count: 1 }))
    await assertFails(setDoc(doc(db, 'bookClicksDaily', '20261023__gwahak-1'), { date: '20261023', id: 'gwahak-1', count: 40 }))
    await assertFails(setDoc(doc(db, 'bookClicksDaily', '20261023__a'), { date: '20261023', id: 'b', count: 1 }))
  })
})

// 홈 인기 순위 합계(2026-11-08 «파이어베이스 요금») — 하루 문서 1개 + 누적 1개.
// 홈은 문서 3~4개만 읽는다(예전: 앱별 문서 수백 건). 쓰기는 «한 칸만 +1» 만 된다.
describe('클릭 합계(clickSum) 규칙', () => {
  const anon = () => env.unauthenticatedContext().firestore()
  const seed = async (id: string, c: Record<string, number>) =>
    env.withSecurityRulesDisabled(async (ctx) => { await setDoc(doc(ctx.firestore(), 'clickSum', id), { c }) })
  it('누구나 처음 한 칸을 1로 만든다', async () => {
    await assertSucceeds(setDoc(doc(anon(), 'clickSum', '20261108'), { c: { 'kkeut-bomb': 1 }, k: 'kkeut-bomb' }))
    await assertSucceeds(setDoc(doc(anon(), 'clickSum', 'total'), { c: { gugu: 1 }, k: 'gugu' }))
  })
  it('한 칸을 +1 하는 것만 된다(다른 칸은 그대로)', async () => {
    await seed('total', { gugu: 5, mulkko: 2 })
    await assertSucceeds(setDoc(doc(anon(), 'clickSum', 'total'), { c: { gugu: 6, mulkko: 2 }, k: 'gugu' }))
    await assertSucceeds(setDoc(doc(anon(), 'clickSum', 'total'), { c: { gugu: 6, mulkko: 2, newgame: 1 }, k: 'newgame' }))
  })
  it('🔴 +2 이상·깎기·두 칸 동시·칸 지우기·딴 필드는 막는다', async () => {
    await seed('total', { gugu: 5, mulkko: 2 })
    const d = doc(anon(), 'clickSum', 'total')
    await assertFails(setDoc(d, { c: { gugu: 7, mulkko: 2 }, k: 'gugu' }))
    await assertFails(setDoc(d, { c: { gugu: 4, mulkko: 2 }, k: 'gugu' }))
    await assertFails(setDoc(d, { c: { gugu: 6, mulkko: 3 }, k: 'gugu' }))
    await assertFails(setDoc(d, { c: { gugu: 5, mulkko: 3 }, k: 'gugu' }))
    await assertFails(setDoc(d, { c: { gugu: 5 }, k: 'gugu' }))
    await assertFails(setDoc(d, { c: { gugu: 6, mulkko: 2 }, k: 'gugu', x: 1 }))
    await assertFails(setDoc(d, { c: { gugu: 5, mulkko: 2, newgame: 5 }, k: 'newgame' }))
    await assertFails(deleteDoc(d))
  })
  it('🔴 이상한 문서 이름·이상한 칸 이름·처음부터 큰 값은 막는다', async () => {
    await assertFails(setDoc(doc(anon(), 'clickSum', 'hack'), { c: { gugu: 1 }, k: 'gugu' }))
    await assertFails(setDoc(doc(anon(), 'clickSum', '20261108'), { c: { 'Bad Name!': 1 }, k: 'Bad Name!' }))
    await assertFails(setDoc(doc(anon(), 'clickSum', '20261108'), { c: { gugu: 9 }, k: 'gugu' }))
    await assertFails(setDoc(doc(anon(), 'clickSum', '20261108'), { c: { gugu: 1, mulkko: 1 }, k: 'gugu' }))
  })
  it('🔴 칸 상한(2000)을 넘는 새 칸은 막는다', async () => {
    const big: Record<string, number> = {}
    for (let i = 0; i < 2000; i++) big[`g${i}`] = 1
    await seed('total', big)
    await assertFails(setDoc(doc(anon(), 'clickSum', 'total'), { c: { ...big, extra: 1 }, k: 'extra' }))
    await assertSucceeds(setDoc(doc(anon(), 'clickSum', 'total'), { c: { ...big, g5: 2 }, k: 'g5' }))
  })
  it('사이트가 실제로 쓰는 모양(병합 + increment)이 통과한다 — 새 날짜 문서·기존 칸·새 칸', async () => {
    const { increment } = await import('firebase/firestore')
    const w = (id: string, slug: string) => setDoc(doc(anon(), 'clickSum', id), { c: { [slug]: increment(1) }, k: slug }, { merge: true })
    await assertSucceeds(w('20261109', 'gugu'))
    await assertSucceeds(w('20261109', 'gugu'))
    await assertSucceeds(w('20261109', 'mulkko'))
    await seed('total', { gugu: 5 })
    await assertSucceeds(w('total', 'gugu'))
    await assertSucceeds(w('total', 'newgame'))
    const { getDoc } = await import('firebase/firestore')
    let snap: Record<string, unknown> | undefined
    await env.withSecurityRulesDisabled(async (ctx) => { snap = (await getDoc(doc(ctx.firestore(), 'clickSum', '20261109'))).data() })
    expect(snap?.c).toEqual({ gugu: 2, mulkko: 1 })
    await assertFails(setDoc(doc(anon(), 'clickSum', 'total'), { c: { gugu: increment(2) }, k: 'gugu' }, { merge: true }))
  })
  it('누구나 읽는다', async () => {
    await seed('total', { gugu: 5 })
    const { getDoc } = await import('firebase/firestore')
    await assertSucceeds(getDoc(doc(anon(), 'clickSum', 'total')))
  })
})

describe('게임 클릭 — 브라우저가 보내는 REST 묶음 그대로', () => {
  const root = 'projects/demo-rules/databases/(default)/documents'
  const send = (writes: unknown) => fetch(`http://${FS_HOST}:${FS_PORT}/v1/${root}:commit`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ writes }) })
  it('첫 클릭·둘째 클릭·다른 게임까지 통과하고 수가 맞다', async () => {
    for (const s of ['ice-cream', 'ice-cream', 'maze']) expect((await send(clickWrites(root, s, '이름', '20261217'))).status).toBe(200)
    const c = (await (await fetch(`http://${FS_HOST}:${FS_PORT}/v1/${root}/clickSum/20261217`)).json()).fields.c.mapValue.fields
    expect([c['ice-cream'].integerValue, c.maze.integerValue]).toEqual(['2', '1'])
  })
  it('한 번에 2 를 올리는 장난은 막는다', async () => {
    const w = clickWrites(root, 'maze', '이름', '20261217')
    w[2].updateTransforms[0].increment.integerValue = '2'
    expect((await send(w)).status).toBe(403)
  })
})

// ── «이런 놀이 만들어 주세요» 부탁(2027-01-02) — 브라우저가 보내는 REST 묶음(src/lib/wish.ts) 그대로 ─────────────
describe('놀이 부탁(wishes·wishMeta·wishVotes)', () => {
  const root = 'projects/demo-rules/databases/(default)/documents'
  const base = `http://${FS_HOST}:${FS_PORT}/v1/${root}`
  /** 에뮬레이터는 서명 없는 토큰을 받는다 — 익명 사용자 uid 만 담는다 */
  const token = (uid: string) => {
    const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString('base64url')
    const now = Math.floor(Date.now() / 1000)
    return `${b64({ alg: 'none', typ: 'JWT' })}.${b64({
      iss: 'https://securetoken.google.com/demo-rules', aud: 'demo-rules', iat: now, exp: now + 3600, auth_time: now,
      sub: uid, user_id: uid, firebase: { sign_in_provider: 'anonymous', identities: {} },
    })}.`
  }
  const send = (writes: unknown, uid?: string) =>
    fetch(`${base}:commit`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...(uid ? { authorization: `Bearer ${token(uid)}` } : {}) },
      body: JSON.stringify({ writes }),
    })
  /** 새 부탁 — 글마다 다른 사람이 보낸다(하루 한 개에 걸려 «다른 까닭으로 막혔다»고 착각하지 않게) */
  const sendNew = (id: string, i: WishInput, uid = `u_${id}`) => send(createWishWrites(root, id, i, uid), uid)
  const ok = async (p: Promise<Response>) => { const r = await p; expect(r.status, await r.clone().text()).toBe(200) }
  const denied = async (p: Promise<Response>) => expect((await p).status).toBe(403)
  const notOk = async (p: Promise<Response>) => expect((await p).status).not.toBe(200)
  const get = (path: string, uid?: string) => fetch(`${base}/${path}`, { headers: uid ? { authorization: `Bearer ${token(uid)}` } : {} })
  const query = (body: unknown, uid?: string) =>
    fetch(`${base}:runQuery`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...(uid ? { authorization: `Bearer ${token(uid)}` } : {}) },
      body: JSON.stringify(body),
    })
  const input = (what = '분수 크기 비교 달리기', when = '수학 시간 끝 10분', grade: WishGrade = '34'): WishInput => ({ what, when, grade })
  const seedWish = (id: string, data: Record<string, unknown>) =>
    env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'wishes', id), { what: '구구단 낚시', when: '', grade: 'all', status: 'show', needs: 0, at: new Date(), ...data })
    })
  const seedMeta = (data: Record<string, unknown>) =>
    env.withSecurityRulesDisabled(async (ctx) => { await setDoc(doc(ctx.firestore(), 'wishMeta', 'count'), data) })
  const readAdmin = async (path: string) => {
    let out: Record<string, unknown> | undefined
    await env.withSecurityRulesDisabled(async (ctx) => {
      const { getDoc } = await import('firebase/firestore')
      const [c, i] = path.split('/')
      out = (await getDoc(doc(ctx.firestore(), c, i))).data()
    })
    return out
  }
  const updateTime = async (id: string) =>
    ((await (await get(`wishes/${id}`, OWNER)).json()) as { updateTime: string }).updateTime

  describe('만들기', () => {
    it('meta 가 없을 때 첫 글 · 있을 때 다음 글 — wait 가 1씩 오르고 last 가 그 글', async () => {
      await ok(sendNew('first1', input()))
      expect(await readAdmin('wishMeta/count')).toEqual({ wait: 1, show: 0, last: 'first1' })
      await ok(sendNew('second2', input('받아쓰기 빙고', '', 'all')))
      expect(await readAdmin('wishMeta/count')).toEqual({ wait: 2, show: 0, last: 'second2' })
      const w = await readAdmin('wishes/second2')
      expect(w).toMatchObject({ what: '받아쓰기 빙고', when: '', grade: 'all', status: 'wait', needs: 0 })
      expect(w && Object.keys(w).sort()).toEqual(['at', 'grade', 'needs', 'status', 'what', 'when'])
    })
    it('🔴 로그인 없이는 못 만든다', async () => {
      await denied(send(createWishWrites(root, 'anon1', input(), 'aaa')))
    })
    it('🔴 meta 없이 글만 · 글 없이 meta 만 · meta +2 · last 가 다른 글이면 거절', async () => {
      const [wish, meta, day] = createWishWrites(root, 'solo1', input(), 'aaa')
      await denied(send([wish, day], 'aaa'))
      await denied(send([meta, day], 'aaa'))
      await seedMeta({ wait: 3, show: 0, last: 'x' })
      await denied(send([wish, { ...meta, updateTransforms: [{ fieldPath: 'wait', increment: { integerValue: '2' } }] }, day], 'aaa'))
      await denied(send([wish, { ...meta, update: { ...meta.update, fields: { last: { stringValue: 'other9' } } } }, day], 'aaa'))
      // meta 만 +1 하고 이미 있는 글을 last 로 가리키기
      await seedWish('old1', { status: 'wait' })
      await denied(send([{ ...meta, update: { ...meta.update, fields: { last: { stringValue: 'old1' } } } }, day], 'aaa'))
      // show 를 바꾸며 만들기
      await denied(send([wish, { ...meta, updateTransforms: [{ fieldPath: 'wait', increment: { integerValue: '1' } }, { fieldPath: 'show', increment: { integerValue: '-1' } }] }, day], 'aaa'))
      // 한 묶음에 글 둘 + meta +1 한 번
      const [w2] = createWishWrites(root, 'solo2', input(), 'aaa')
      await denied(send([wish, w2, meta, day], 'aaa'))
      expect(await readAdmin('wishMeta/count')).toEqual({ wait: 3, show: 0, last: 'x' })
    })
    it('🔴 상태·needs·시각·다른 칸(slug·uid)을 정해서 만들 수 없다', async () => {
      const bad = (patch: Record<string, unknown>, transforms?: unknown[]) => {
        const w = createWishWrites(root, 'bad1', input(), 'aaa')
        Object.assign(w[0].update.fields, patch)
        if (transforms) (w[0] as { updateTransforms: unknown[] }).updateTransforms = transforms
        return send(w, 'aaa')
      }
      await denied(bad({ status: { stringValue: 'show' } }))
      await denied(bad({ needs: { integerValue: '5' } }))
      await denied(bad({ slug: { stringValue: 'gugu' } }))
      await denied(bad({ uid: { stringValue: 'aaa' } }))
      await denied(bad({ grade: { stringValue: '7' } }))
      await denied(bad({ at: { timestampValue: '2020-01-01T00:00:00Z' } }, []))
      await denied(bad({}, []))   // 시각 없음
      await ok(bad({}))
    })
    it('🔴 글자 수 — 어떤 놀이 1~40자, 언제 0~100자', async () => {
      await ok(sendNew('len1', input('가'.repeat(40), '나'.repeat(100))))
      await denied(sendNew('len2', input('가'.repeat(41))))
      await denied(sendNew('len3', input('가', '나'.repeat(101))))
      const w = createWishWrites(root, 'len4', input(), 'aaa')
      w[0].update.fields.what = { stringValue: '' }
      await denied(send(w, 'aaa'))
    })
    it('🔴 공백뿐인 글은 거절(유니코드 공백·폭 없는 문자도)', async () => {
      for (const [i, t] of ['   ', '\u00A0\u3000', '\u200B\u2060', '\n\t'].entries()) {
        const w = createWishWrites(root, `sp${i}`, input(), 'aaa')
        w[0].update.fields.what = { stringValue: t }
        await denied(send(w, 'aaa'))
        const v = createWishWrites(root, `sq${i}`, input(), 'aaa')
        v[0].update.fields.when = { stringValue: t }
        await denied(send(v, 'aaa'))
      }
    })
    it('🔴 연락처 모양(전화·메일·주소)은 어떤 놀이·언제 둘 다 거절 — 화면 검사(contactReason)와 같은 잣대', async () => {
      for (const [i, t] of CONTACT_SAMPLES.entries()) {
        expect(contactReason(t), t).not.toBeNull()
        const w = createWishWrites(root, `ct${i}`, input(), 'aaa')
        w[0].update.fields.what = { stringValue: t }
        await denied(send(w, 'aaa'))
        const v = createWishWrites(root, `cw${i}`, input(), 'aaa')
        v[0].update.fields.when = { stringValue: t }
        await denied(send(v, 'aaa'))
      }
      for (const [i, t] of CLEAN_SAMPLES.entries()) {
        expect(contactReason(t), t).toBeNull()
        await ok(sendNew(`cl${i}`, input(t.slice(0, 40), t)))
      }
    })
    it('🔴 기다리는 글 50개면 · 보이는 부탁 10개면 못 만든다', async () => {
      await seedMeta({ wait: 49, show: 9, last: 'x' })
      await ok(sendNew('cap1', input()))
      expect(await readAdmin('wishMeta/count')).toMatchObject({ wait: 50, show: 9 })
      await denied(sendNew('cap2', input()))
      await seedMeta({ wait: 0, show: 10, last: 'x' })
      await denied(sendNew('cap3', input()))
    })
    it('🔴 한 사람(uid) 하루 한 개 — 같은 날 두 번째는 거절, 한국 날짜가 바뀌면 된다, 다른 사람은 된다', async () => {
      const seedDay = (at: Date) => env.withSecurityRulesDisabled(async (ctx) => { await setDoc(doc(ctx.firestore(), 'wishDays', 'kim'), { at, w: 'old' }) })
      await ok(sendNew('d1', input(), 'kim'))
      await denied(sendNew('d2', input('다른 놀이'), 'kim'))
      await ok(sendNew('d3', input(), 'lee'))
      expect(await readAdmin('wishMeta/count')).toMatchObject({ wait: 2 })
      // 경계는 한국 자정 — 오늘 0시 1초 전이면 어제, 오늘 0시면 오늘
      const midnight = Math.floor((Date.now() + 9 * 3600e3) / 86400e3) * 86400e3 - 9 * 3600e3
      await seedDay(new Date(midnight))
      await denied(sendNew('d4', input(), 'kim'))
      await seedDay(new Date(midnight - 1000))
      await ok(sendNew('d5', input(), 'kim'))
      await denied(sendNew('d6', input(), 'kim'))
    })
    it('🔴 하루 한 개를 비켜 가는 길 — 날 문서 없이·남의 날 문서로·옛 시각·다른 글·지우기·날 문서만 고치기·한 묶음에 둘', async () => {
      const w = (id: string) => createWishWrites(root, id, input(), 'kim')
      const [a, m, d] = w('e1')
      await denied(send([a, m], 'kim'))
      await denied(send(createWishWrites(root, 'e1', input(), 'lee'), 'kim'))
      await denied(send([a, m, { ...d, update: { ...d.update, fields: { ...d.update.fields, at: { timestampValue: '2020-01-01T00:00:00Z' } } }, updateTransforms: [] }], 'kim'))
      await denied(send([a, m, { ...d, update: { ...d.update, fields: { w: { stringValue: 'zzz' } } } }], 'kim'))
      await denied(send([a, m, { ...d, update: { ...d.update, fields: { ...d.update.fields, x: { stringValue: '1' } } } }], 'kim'))
      await denied(send([d], 'kim'))
      await ok(send([a, m, d], 'kim'))
      await denied(send([{ delete: `${root}/wishDays/kim` }], 'kim'))
      await denied(send([{ update: { name: `${root}/wishDays/kim`, fields: { w: { stringValue: 'e1' }, at: { timestampValue: '2020-01-01T00:00:00Z' } } } }], 'kim'))
      const [a2, m2, d2] = w('e2'), [a3] = w('e3')
      await denied(send([a2, a3, m2, d2], 'park'))
      expect((await get('wishDays/kim', 'kim')).status).toBe(200)
      expect((await get('wishDays/kim', 'lee')).status).toBe(403)
      expect((await get('wishDays/kim')).status).toBe(403)
      expect(await readAdmin('wishMeta/count')).toMatchObject({ wait: 1 })
    })
    it('🔴 한 사람이 대기 50칸을 채울 수 없다 — 60번 보내도 한 개', async () => {
      let n = 0
      for (let i = 0; i < 60; i++) if ((await sendNew(`f${i}`, input(), 'kim')).status === 200) n++
      expect(n).toBe(1); expect(await readAdmin('wishMeta/count')).toMatchObject({ wait: 1 })
    })
    it('🔴 같은 id 로 두 번 만들 수 없다(이미 있는 글 덮어쓰기)', async () => {
      await ok(sendNew('dup1', input()))
      await notOk(sendNew('dup1', input('다른 글')))
      const w = createWishWrites(root, 'dup1', input('다른 글'), 'bbb')
      delete (w[0] as { currentDocument?: unknown }).currentDocument
      await denied(send(w, 'bbb'))
    })
  })

  describe('읽기', () => {
    it('🔴 남은 wait·hide 글을 못 읽고, 공개 상태 글은 누구나 읽는다', async () => {
      for (const s of ['wait', 'show', 'making', 'done', 'hide']) await seedWish(`r_${s}`, { status: s })
      expect((await get('wishes/r_wait')).status).toBe(403)
      expect((await get('wishes/r_hide', 'aaa')).status).toBe(403)
      for (const s of ['show', 'making', 'done']) expect((await get(`wishes/r_${s}`)).status).toBe(200)
      expect((await get('wishes/r_wait', OWNER)).status).toBe(200)
    })
    it('🔴 공개 목록 = status 로 거른 질의 · limit 100 이하만', async () => {
      for (const s of ['wait', 'show', 'making', 'done', 'hide']) await seedWish(`q_${s}`, { status: s })
      const r = await query(publicQuery())
      expect(r.status).toBe(200)
      const ids = ((await r.json()) as { document?: RestDoc }[]).flatMap((x) => (x.document ? [parseWish(x.document)?.id] : []))
      expect(ids.sort()).toEqual(['q_done', 'q_making', 'q_show'])
      expect((await query(publicQuery(101))).status).toBe(403)
      expect((await query(adminQuery(50))).status).toBe(403)
      expect((await query(adminQuery(50), 'aaa')).status).toBe(403)
      const withWait = publicQuery()
      withWait.structuredQuery.where.fieldFilter.value.arrayValue.values.push({ stringValue: 'wait' })
      expect((await query(withWait)).status).toBe(403)
      const noLimit = publicQuery() as { structuredQuery: Record<string, unknown> }
      delete noLimit.structuredQuery.limit
      expect((await query(noLimit)).status).toBe(403)
    })
    it('주인은 전부 읽는다', async () => {
      for (const s of ['wait', 'show', 'hide']) await seedWish(`o_${s}`, { status: s })
      const r = await query(adminQuery(), OWNER)
      expect(r.status).toBe(200)
      expect(((await r.json()) as unknown[]).length).toBe(3)
    })
    it('meta 는 누구나 읽고, 표 문서는 아무도 못 읽는다', async () => {
      await seedMeta({ wait: 1, show: 2, last: 'x' })
      const m = await get('wishMeta/count')
      expect(m.status).toBe(200)
      expect(parseMeta((await m.json()) as RestDoc)).toEqual({ wait: 1, show: 2 })
      await seedWish('v1', { status: 'show' })
      await ok(send(needWrites(root, 'v1', 'aaa'), 'aaa'))
      expect((await get('wishVotes/v1__aaa', 'aaa')).status).toBe(403)
      expect((await get('wishVotes/v1__aaa', OWNER)).status).toBe(403)
    })
  })

  describe('나도 필요해요', () => {
    it('보이는 부탁·만드는 중에는 한 사람 한 번 +1', async () => {
      await seedWish('n1', { status: 'show', needs: 3 })
      await seedWish('n2', { status: 'making', needs: 0 })
      await ok(send(needWrites(root, 'n1', 'aaa'), 'aaa'))
      await ok(send(needWrites(root, 'n1', 'bbb'), 'bbb'))
      await ok(send(needWrites(root, 'n2', 'aaa'), 'aaa'))
      expect((await readAdmin('wishes/n1'))?.needs).toBe(5)
      expect((await readAdmin('wishes/n2'))?.needs).toBe(1)
    })
    it('🔴 두 번째 표는 거절(전제조건을 빼고 보내도 규칙이 막는다)', async () => {
      await seedWish('n3', { status: 'show' })
      await ok(send(needWrites(root, 'n3', 'aaa'), 'aaa'))
      await notOk(send(needWrites(root, 'n3', 'aaa'), 'aaa'))
      const w = needWrites(root, 'n3', 'aaa')
      delete (w[1] as { currentDocument?: unknown }).currentDocument
      await denied(send(w, 'aaa'))
      expect((await readAdmin('wishes/n3'))?.needs).toBe(1)
    })
    it('🔴 +2 · 표 없이 +1 · 표만 따로 · 남의 uid 로 표 · 로그인 없이 · 나왔어요/기다림/숨김 글에 표는 거절', async () => {
      await seedWish('n4', { status: 'show', needs: 2 })
      const two = needWrites(root, 'n4', 'aaa')
      two[0].updateTransforms[0].increment.integerValue = '2'
      await denied(send(two, 'aaa'))
      const [bump, vote] = needWrites(root, 'n4', 'aaa')
      await denied(send([bump], 'aaa'))
      await denied(send([vote], 'aaa'))
      await denied(send(needWrites(root, 'n4', 'bbb'), 'aaa'))
      // 제 표와 함께 남의 이름으로 된 표 문서를 끼워 넣기(다음에 그 사람이 못 누르게)
      await denied(send([...needWrites(root, 'n4', 'aaa'), needWrites(root, 'n4', 'zzz')[1]], 'aaa'))
      await denied(send(needWrites(root, 'n4', 'aaa')))
      for (const s of ['done', 'wait', 'hide']) {
        await seedWish(`s${s}`, { status: s })
        await denied(send(needWrites(root, `s${s}`, 'aaa'), 'aaa'))
      }
      expect((await readAdmin('wishes/n4'))?.needs).toBe(2)
    })
    it('🔴 표를 누르며 상태·글을 바꿀 수 없다', async () => {
      await seedWish('n5', { status: 'show' })
      const w = needWrites(root, 'n5', 'aaa')
      w[0].update.fields = { status: { stringValue: 'done' } } as never
      w[0].updateMask.fieldPaths = ['status']
      await denied(send(w, 'aaa'))
      const t = needWrites(root, 'n5', 'aaa')
      t[0].update.fields = { what: { stringValue: '바꿔치기' } } as never
      t[0].updateMask.fieldPaths = ['what']
      await denied(send(t, 'aaa'))
    })
  })

  describe('주인', () => {
    it('상태 바꾸기 — meta 의 wait·show 가 증감으로 맞는다', async () => {
      await ok(sendNew('st1', input()))
      await ok(send(setStatusWrites(root, { id: 'st1', status: 'wait', updateTime: await updateTime('st1') }, 'show'), OWNER))
      expect(await readAdmin('wishMeta/count')).toMatchObject({ wait: 0, show: 1 })
      await ok(send(setStatusWrites(root, { id: 'st1', status: 'show', updateTime: await updateTime('st1') }, 'making'), OWNER))
      expect(await readAdmin('wishMeta/count')).toMatchObject({ wait: 0, show: 1 })
      await ok(send(setStatusWrites(root, { id: 'st1', status: 'making', updateTime: await updateTime('st1') }, 'done', 'gugu-fish'), OWNER))
      expect(await readAdmin('wishMeta/count')).toMatchObject({ wait: 0, show: 0 })
      expect(await readAdmin('wishes/st1')).toMatchObject({ status: 'done', slug: 'gugu-fish' })
      await ok(send(setStatusWrites(root, { id: 'st1', status: 'done', updateTime: await updateTime('st1') }, 'hide'), OWNER))
      const after = await readAdmin('wishes/st1')
      expect(after?.status).toBe('hide')
      expect(after && 'slug' in after).toBe(false)
    })
    it('🔴 같은 단추를 두 번 눌러도 한 번만 먹는다(updateTime 전제조건)', async () => {
      await ok(sendNew('st2', input()))
      const w = setStatusWrites(root, { id: 'st2', status: 'wait', updateTime: await updateTime('st2') }, 'show')
      await ok(send(w, OWNER))
      await notOk(send(w, OWNER))
      expect(await readAdmin('wishMeta/count')).toMatchObject({ wait: 0, show: 1 })
    })
    it('🔴 주인이 아니면 상태 바꾸기·meta 고치기·지우기 거절', async () => {
      await ok(sendNew('st3', input()))
      const ut = await updateTime('st3')
      await denied(send(setStatusWrites(root, { id: 'st3', status: 'wait', updateTime: ut }, 'show'), 'aaa'))
      await denied(send(setStatusWrites(root, { id: 'st3', status: 'wait', updateTime: ut }, 'show')))
      const metaOnly = setStatusWrites(root, { id: 'st3', status: 'wait', updateTime: ut }, 'show').slice(1)
      await denied(send(metaOnly, 'aaa'))
      // meta 가 안 움직이는 바꾸기(보이기 → 만드는 중)도 주인만
      await seedWish('st3b', { status: 'show' })
      const sm = setStatusWrites(root, { id: 'st3b', status: 'show', updateTime: await updateTime('st3b') }, 'making')
      expect(sm).toHaveLength(1)
      await denied(send(sm, 'aaa'))
      await denied(send([{ delete: `${root}/wishes/st3` }], 'aaa'))
      await denied(send([{ delete: `${root}/wishMeta/count` }], 'aaa'))
      await ok(send([{ delete: `${root}/wishes/st3` }], OWNER))
    })
    it('🔴 주인도 나왔어요는 올바른 놀이 slug 와 함께만 · 글·표 수는 못 바꾼다', async () => {
      await seedWish('st4', { status: 'making' })
      const ut = await updateTime('st4')
      const w = setStatusWrites(root, { id: 'st4', status: 'making', updateTime: ut }, 'done', 'gugu')
      w[0].update.fields = { status: { stringValue: 'done' }, slug: { stringValue: 'Bad Slug!' } } as never
      await denied(send(w, OWNER))
      const noSlug = setStatusWrites(root, { id: 'st4', status: 'making', updateTime: ut }, 'show')
      noSlug[0].update.fields = { status: { stringValue: 'done' } } as never
      await denied(send(noSlug, OWNER))
      const showSlug = setStatusWrites(root, { id: 'st4', status: 'making', updateTime: ut }, 'show')
      showSlug[0].update.fields = { status: { stringValue: 'show' }, slug: { stringValue: 'gugu' } } as never
      await denied(send(showSlug, OWNER))
      await denied(send([{ update: { name: `${root}/wishes/st4`, fields: { what: { stringValue: '바꿈' } } }, updateMask: { fieldPaths: ['what'] } }], OWNER))
      await denied(send([{ update: { name: `${root}/wishes/st4`, fields: { status: { stringValue: 'gone' } } }, updateMask: { fieldPaths: ['status'] } }], OWNER))
      expect(() => setStatusWrites(root, { id: 'st4', status: 'making', updateTime: ut }, 'done')).toThrow()
    })
    it('주인은 meta 를 바로 고칠 수 있다(어긋났을 때)', async () => {
      await seedMeta({ wait: 7, show: 3, last: 'x' })
      await ok(send([{ update: { name: `${root}/wishMeta/count`, fields: { wait: { integerValue: '2' }, show: { integerValue: '1' }, last: { stringValue: 'x' } } } }], OWNER))
      await denied(send([{ update: { name: `${root}/wishMeta/count`, fields: { wait: { integerValue: '0' }, show: { integerValue: '0' }, last: { stringValue: 'x' } } } }], 'aaa'))
      await denied(send([{ update: { name: `${root}/wishMeta/other`, fields: { wait: { integerValue: '0' }, show: { integerValue: '0' } } } }], OWNER))
    })
  })
})

describe('«해 봤어요» 합계(triedSum)', () => {
  const root = 'projects/demo-rules/databases/(default)/documents'
  const send = (writes: unknown) => fetch(`http://${FS_HOST}:${FS_PORT}/v1/${root}:commit`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ writes }) })
  const anon = () => env.unauthenticatedContext().firestore()
  it('첫 칸·같은 칸·새 칸 모두 +1 씩 쌓이고 누구나 읽는다', async () => {
    for (const s of ['gugu', 'gugu', 'maze-run']) expect((await send(triedWrites(root, s))).status).toBe(200)
    const c = (await (await fetch(`http://${FS_HOST}:${FS_PORT}/v1/${root}/triedSum/total`)).json()).fields.c.mapValue.fields
    expect([c.gugu.integerValue, c['maze-run'].integerValue]).toEqual(['2', '1'])
  })
  it('🔴 +2 · 두 칸 · 이상한 칸 이름 · total 아닌 문서 · 지우기는 막는다', async () => {
    const w = triedWrites(root, 'gugu')
    w[0].updateTransforms[0].increment.integerValue = '2'
    expect((await send(w)).status).toBe(403)
    await env.withSecurityRulesDisabled(async (ctx) => { await setDoc(doc(ctx.firestore(), 'triedSum', 'total'), { c: { gugu: 5, mulkko: 2 }, k: 'gugu' }) })
    await assertFails(setDoc(doc(anon(), 'triedSum', 'total'), { c: { gugu: 6, mulkko: 3 }, k: 'gugu' }))
    await assertFails(setDoc(doc(anon(), 'triedSum', 'total'), { c: { gugu: 7, mulkko: 2 }, k: 'gugu' }))
    await assertFails(setDoc(doc(anon(), 'triedSum', 'total'), { c: { gugu: 4, mulkko: 2 }, k: 'gugu' }))
    await assertFails(setDoc(doc(anon(), 'triedSum', 'total'), { c: { gugu: 5, mulkko: 2, 'Bad Name!': 1 }, k: 'Bad Name!' }))
    await assertFails(setDoc(doc(anon(), 'triedSum', '20270102'), { c: { gugu: 1 }, k: 'gugu' }))
    await assertFails(setDoc(doc(anon(), 'triedSum', 'total'), { c: { gugu: 6, mulkko: 2 }, k: 'gugu', x: 1 }))
    await assertFails(deleteDoc(doc(anon(), 'triedSum', 'total')))
    await assertSucceeds(setDoc(doc(anon(), 'triedSum', 'total'), { c: { gugu: 6, mulkko: 2 }, k: 'gugu' }))
    expect(() => triedWrites(root, 'Bad Name!')).toThrow()
  })
})
