// «이런 놀이 만들어 주세요» 순수 함수 — 규칙이 실제로 무는지는 tests/rules.test.ts «놀이 부탁»(에뮬레이터)이 본다
import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import {
  checkWishInput, contactReason, createWishWrites, needWrites, setStatusWrites, statusDeltas, triedWrites, wishGate,
  newWishId, parseWish, parseMeta, groupPublic, sortForAdmin, publicQuery, readNeeded, markNeeded, NEEDED_KEY,
  WAIT_CAP, SHOW_CAP, WHAT_MAX, WHEN_MAX, type Wish,
} from '../src/lib/wish'

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')
const wish = (id: string, status: Wish['status'], needs = 0, at = 0): Wish =>
  ({ id, what: id, when: '', grade: 'all', status, needs, at, updateTime: 't' })

describe('글 검사', () => {
  it('보통 글은 통과, 빈 글·공백뿐·너무 긴 글은 까닭을 말한다', () => {
    expect(checkWishInput({ what: '분수 달리기', when: '', grade: 'all' })).toBeNull()
    expect(checkWishInput({ what: '   ', when: '', grade: 'all' })).toMatch(/어떤 놀이/)
    expect(checkWishInput({ what: '\u200B\u3000', when: '', grade: 'all' })).toMatch(/어떤 놀이/)
    expect(checkWishInput({ what: '가'.repeat(WHAT_MAX), when: '나'.repeat(WHEN_MAX), grade: '12' })).toBeNull()
    expect(checkWishInput({ what: '가'.repeat(WHAT_MAX + 1), when: '', grade: '12' })).toMatch(/40자/)
    expect(checkWishInput({ what: '가', when: '나'.repeat(WHEN_MAX + 1), grade: '12' })).toMatch(/100자/)
    expect(checkWishInput({ what: '가', when: '\u00A0', grade: '12' })).toBeNull() // 다듬으면 빈 칸 = 안 적음
    expect(checkWishInput({ what: '가', when: '', grade: '7' as never })).toMatch(/학년/)
  })
  it('🔴 연락처 모양은 어떤 놀이·언제 어느 쪽이든 막고 까닭을 말한다', () => {
    for (const t of ['HTTP 상태 번호 맞히기', 'www 가 뭔지 배우는 놀이']) expect(contactReason(t), t).toBeNull()
    for (const t of ['010-1234-5678', '010 1234 5678', '010.1234.5678', '010 - 1234 - 5678', '０１０１２３４５６７８', 'a@b', '쌤＠', 'https://x', 'www.x', 'naver.com', 'x.CO.KR', 'ssam . kr'])
      expect(contactReason(t), t).not.toBeNull()
    expect(checkWishInput({ what: '연락 010-1234-5678', when: '', grade: 'all' })).toMatch(/전화번호.*연락처는 적지 마세요/)
    expect(checkWishInput({ what: '구구단', when: 'ssam@naver.com 으로', grade: 'all' })).toMatch(/메일/)
    for (const t of ['구구단 2단부터 9단까지', '2027.01.02', '3·4학년', '1반 2반 대항', 'e.g. 단어', '컴퓨터 코딩'])
      expect(contactReason(t), t).toBeNull()
  })
  it('규칙과 화면이 같은 상한·같은 연락처 잣대를 쓴다', () => {
    const rules = read('firestore.rules')
    expect(rules).toMatch(new RegExp(`wishMetaBefore\\(\\)\\.wait < ${WAIT_CAP}`))
    expect(rules).toMatch(new RegExp(`wishMetaBefore\\(\\)\\.show < ${SHOW_CAP}`))
    expect(rules).toMatch(new RegExp(`wishTextOk\\(request\\.resource\\.data\\.what, 1, ${WHAT_MAX}\\)`))
    expect(rules).toMatch(new RegExp(`wishTextOk\\(request\\.resource\\.data\\.when, 0, ${WHEN_MAX}\\)`))
    expect(rules).toContain('가-힣A-Za-z]{0,3}[0-9')
    expect(read('src/lib/wish.ts')).toContain('가-힣A-Za-z]{0,3}[0-9')
  })
})

describe('받을 수 있나', () => {
  it('보이는 부탁 10개면 꽉 참, 기다리는 글 50개면 밀림', () => {
    expect(wishGate({ wait: 0, show: 0 })).toBe('open')
    expect(wishGate({ wait: 49, show: 9 })).toBe('open')
    expect(wishGate({ wait: 0, show: 10 })).toBe('full')
    expect(wishGate({ wait: 50, show: 0 })).toBe('backlog')
    expect(wishGate({ wait: 50, show: 10 })).toBe('full')
  })
})

describe('쓰기 묶음', () => {
  it('새 부탁 = 글(wait·needs 0·서버 시각·없을 때만) + meta wait+1·last', () => {
    const [w, m, d] = createWishWrites('r', 'abc', { what: ' 분수 ', when: '', grade: '34' }, 'u1')
    expect(d).toEqual({ update: { name: 'r/wishDays/u1', fields: { w: { stringValue: 'abc' } } }, updateTransforms: [{ fieldPath: 'at', setToServerValue: 'REQUEST_TIME' }] })
    expect(w.update.name).toBe('r/wishes/abc')
    expect(w.update.fields).toEqual({
      what: { stringValue: '분수' }, when: { stringValue: '' }, grade: { stringValue: '34' },
      status: { stringValue: 'wait' }, needs: { integerValue: '0' },
    })
    expect(w.updateTransforms).toEqual([{ fieldPath: 'at', setToServerValue: 'REQUEST_TIME' }])
    expect(w.currentDocument).toEqual({ exists: false })
    expect(m.update).toEqual({ name: 'r/wishMeta/count', fields: { last: { stringValue: 'abc' } } })
    expect(m.updateTransforms.map((t) => [t.fieldPath, t.increment.integerValue])).toEqual([['wait', '1'], ['show', '0']])
    expect(() => createWishWrites('r', 'a/b', { what: 'x', when: '', grade: 'all' }, 'u1')).toThrow()
  })
  it('나도 필요해요 = needs +1(있는 글만) + 표 문서 {글}__{uid}(없을 때만)', () => {
    const [w, v] = needWrites('r', 'abc', 'u1')
    expect(w.update.name).toBe('r/wishes/abc')
    expect(w.updateMask.fieldPaths).toEqual([])
    expect(w.updateTransforms[0]).toEqual({ fieldPath: 'needs', increment: { integerValue: '1' } })
    expect(w.currentDocument).toEqual({ exists: true })
    expect(v.update).toEqual({ name: 'r/wishVotes/abc__u1', fields: { w: { stringValue: 'abc' } } })
    expect(v.currentDocument).toEqual({ exists: false })
  })
  it('상태 바꾸기 — wait·show 증감', () => {
    expect(statusDeltas('wait', 'show')).toEqual({ wait: -1, show: 1 })
    expect(statusDeltas('show', 'making')).toEqual({ wait: 0, show: 0 })
    expect(statusDeltas('making', 'done')).toEqual({ wait: 0, show: -1 })
    expect(statusDeltas('wait', 'hide')).toEqual({ wait: -1, show: 0 })
    expect(statusDeltas('hide', 'wait')).toEqual({ wait: 1, show: 0 })
    expect(statusDeltas('done', 'done')).toEqual({ wait: 0, show: 0 })
  })
  it('상태 바꾸기 — updateTime 전제조건 · 나왔어요는 slug 와 함께 · 변화 없으면 meta 안 건드림', () => {
    const w = setStatusWrites('r', { id: 'abc', status: 'wait', updateTime: 'T1' }, 'show')
    expect(w).toHaveLength(2)
    expect(w[0].currentDocument).toEqual({ updateTime: 'T1' })
    expect(w[0].update.fields).toEqual({ status: { stringValue: 'show' } })
    expect(w[0].updateMask.fieldPaths).toEqual(['status', 'slug'])
    expect(w[1].updateTransforms).toEqual([
      { fieldPath: 'wait', increment: { integerValue: '-1' } },
      { fieldPath: 'show', increment: { integerValue: '1' } },
    ])
    const d = setStatusWrites('r', { id: 'abc', status: 'making', updateTime: 'T2' }, 'done', 'gugu')
    expect(d[0].update.fields).toEqual({ status: { stringValue: 'done' }, slug: { stringValue: 'gugu' } })
    expect(setStatusWrites('r', { id: 'abc', status: 'show', updateTime: 'T' }, 'making')).toHaveLength(1)
    expect(() => setStatusWrites('r', { id: 'abc', status: 'show', updateTime: 'T' }, 'done')).toThrow()
    expect(() => setStatusWrites('r', { id: 'abc', status: 'show', updateTime: 'T' }, 'done', 'Bad!')).toThrow()
  })
  it('해 봤어요 = triedSum/total 한 칸 +1', () => {
    const [t] = triedWrites('r', 'a-b')
    expect(t.update).toEqual({ name: 'r/triedSum/total', fields: { k: { stringValue: 'a-b' } } })
    expect(t.updateTransforms).toEqual([{ fieldPath: 'c.`a-b`', increment: { integerValue: '1' } }])
  })
  it('새 id 는 20자 영문·숫자', () => {
    const id = newWishId()
    expect(id).toMatch(/^[A-Za-z0-9]{20}$/)
    expect(newWishId()).not.toBe(id)
  })
})

describe('읽기', () => {
  it('REST 문서를 풀고, 모양이 어긋난 글은 버린다', () => {
    const w = parseWish({
      name: 'p/wishes/abc',
      updateTime: 'U',
      fields: {
        what: { stringValue: '분수' }, when: { stringValue: '수학' }, grade: { stringValue: '56' },
        status: { stringValue: 'done' }, needs: { integerValue: '3' }, at: { timestampValue: '2027-01-02T00:00:00Z' },
        slug: { stringValue: 'gugu' },
      },
    })
    expect(w).toEqual({ id: 'abc', what: '분수', when: '수학', grade: '56', status: 'done', needs: 3, at: Date.parse('2027-01-02T00:00:00Z'), slug: 'gugu', updateTime: 'U' })
    expect(parseWish({ name: 'p/wishes/x', fields: { what: { stringValue: 'a' }, grade: { stringValue: 'all' }, status: { stringValue: 'nope' } } })).toBeNull()
    expect(parseMeta(null)).toEqual({ wait: 0, show: 0 })
    expect(parseMeta({ name: 'm', fields: { wait: { integerValue: '4' }, show: { integerValue: '2' } } })).toEqual({ wait: 4, show: 2 })
  })
  it('공개 쪽 = 기다리는 부탁은 표 많은 순, 나왔어요는 나중 것 먼저 · 주인 쪽은 기다리는 것 먼저', () => {
    const list = [wish('a', 'show', 1, 1), wish('b', 'show', 5, 2), wish('c', 'making', 0, 3), wish('d', 'done', 0, 4), wish('e', 'done', 0, 9), wish('f', 'show', 5, 1)]
    const g = groupPublic(list)
    expect(g.waiting.map((w) => w.id)).toEqual(['f', 'b', 'a'])
    expect(g.making.map((w) => w.id)).toEqual(['c'])
    expect(g.done.map((w) => w.id)).toEqual(['e', 'd'])
    expect(sortForAdmin([wish('h', 'hide'), wish('s', 'show'), wish('w2', 'wait', 0, 2), wish('w1', 'wait', 0, 1)]).map((w) => w.id)).toEqual(['w1', 'w2', 's', 'h'])
  })
  it('공개 질의는 status 로 거르고 100개까지', () => {
    const q = publicQuery().structuredQuery
    expect(q.limit).toBe(100)
    expect(q.where.fieldFilter.op).toBe('IN')
    expect(q.where.fieldFilter.value.arrayValue.values.map((v) => v.stringValue)).toEqual(['show', 'making', 'done'])
  })
})

describe('이 기기가 누른 부탁', () => {
  it('기억하고, 깨진 값은 버린다', () => {
    const m = new Map<string, string>()
    const s = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) }
    expect(readNeeded(s)).toEqual([])
    markNeeded('abc', s)
    markNeeded('def', s)
    markNeeded('abc', s)
    expect(readNeeded(s)).toEqual(['def', 'abc'])
    m.set(NEEDED_KEY, '{oops')
    expect(readNeeded(s)).toEqual([])
    m.set(NEEDED_KEY, JSON.stringify(['ok1', 'bad/id', 3]))
    expect(readNeeded(s)).toEqual(['ok1'])
  })
})

describe('화면 문구·연결', () => {
  const files = ['src/components/wish/WishForm.tsx', 'src/components/wish/WishBoard.tsx', 'src/components/wish/WishAdmin.tsx', 'src/app/wish/page.tsx']
  it('새 문구에 «게임»·«정규 수업용»·«수업에 바로»가 없다', () => {
    for (const f of files) {
      const text = read(f).replace(/^\s*(\/\/|\*|\/\*).*$/gm, '')
      expect(text, f).not.toMatch(/게임|정규 수업용|수업에 바로/)
    }
  })
  it('쓰기 함수는 모두 assertCanSave 부터', () => {
    const src = read('src/lib/wish.ts')
    for (const fn of ['submitWish', 'pressNeed', 'setWishStatus'])
      expect(src.match(new RegExp(`export async function ${fn}\\([^)]*\\)[^{]*\\{\\s*assertCanSave\\(\\)`)), fn).not.toBeNull()
  })
  it('/wish 는 다른 쪽처럼 색인을 막지 않고(check-two-doors 기준), 나왔어요 링크는 클릭을 센다', () => {
    expect(read('src/app/wish/page.tsx')).not.toMatch(/index: false/)
    const board = read('src/components/wish/WishBoard.tsx')
    expect(board).toMatch(/onClick=\{\(\) => recordClick\(site\.slug, site\.name\)\}/)
    expect(board).toMatch(/rel="noopener noreferrer"/)
    expect(read('src/app/admin/page.tsx')).toMatch(/<WishAdmin \/>/)
  })
})
