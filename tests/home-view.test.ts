// 처음 온 기기 = 학생 화면 · 바꾸면 기억 · ?view=teacher · 저장이 막힌 브라우저(2027-01-02). 첫 그리기 전 대본을 글자 그대로 돌린다
import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { VIEW_BOOT, VIEW_KEY } from '../src/lib/view-boot'
import { RECENT_KEY } from '../src/lib/recent'
import { homeHref } from '../src/lib/home-view'

const read = (p: string) => readFileSync(p, 'utf8')
function boot(search: string, saved: string | null, blocked = false, pathname = '/') {
  const m = new Map<string, string>(saved === null ? [] : [[VIEW_KEY, saved]])
  const no = () => { throw new Error('막힘') }
  const ls = blocked ? { getItem: no, setItem: no } : { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) }
  const attr: Record<string, string> = {}
  new Function('document', 'location', 'localStorage', VIEW_BOOT)({ documentElement: { setAttribute: (k: string, v: string) => { attr[k] = v }, getAttribute: (k: string) => attr[k] } }, { search, pathname }, ls)
  return { view: attr['data-view'], saved: m.get(VIEW_KEY) ?? null }
}
describe('첫 화면 보기', () => {
  it('처음 온 기기는 학생', () => expect(boot('', null)).toEqual({ view: 'student', saved: null }))
  it('기억한 대로', () => { expect(boot('', 'teacher').view).toBe('teacher'); expect(boot('', 'student').view).toBe('student') })
  it('?view=teacher 면 선생님으로 열고 기억 · 학생으로도', () => {
    expect(boot('?view=teacher', null)).toEqual({ view: 'teacher', saved: 'teacher' })
    expect(boot('?view=student', 'teacher')).toEqual({ view: 'student', saved: 'student' })
  })
  it('/teacher/ 로 바로 들어와도 «선생님»이 켜진다 · 비슷한 이름 쪽은 아니다', () => {
    for (const p of ['/teacher/', '/teacher', '/first-week/', '/morning/']) expect(boot('', 'student', false, p), p).toEqual({ view: 'teacher', saved: 'teacher' })
    expect(boot('', null, true, '/teacher/').view).toBe('teacher')
    for (const p of ['/', '/tools/', '/teachers-room/']) expect(boot('', null, false, p).view, p).toBe('student')
    expect(read('src/components/layout/Header.tsx')).toMatch(/isTeacherPage\(pathname\)\) return setView\('teacher'\)/)
  })
  it('전에 누른 놀이가 있으면 «이어서 하기» 자리를 첫 그리기부터 잡는다', () => {
    const run = (v: string | null) => { const a: Record<string, string> = {}; new Function('document', 'location', 'localStorage', 'setTimeout', VIEW_BOOT)({ documentElement: { setAttribute: (k: string, x: string) => { a[k] = x }, getAttribute: (k: string) => a[k] } }, { search: '', pathname: '/' }, { getItem: (k: string) => (k === RECENT_KEY ? v : null), setItem() {} }, () => 0); return a['data-recent'] }
    expect(run('["kongkong"]')).toBe('1')
    for (const v of [null, '[]', '{나쁨', '{"a":1}']) expect(run(v), String(v)).toBeUndefined()
  })
  it('이상한 값은 학생', () => { expect(boot('?view=<b>', null).view).toBe('student'); expect(boot('', 'admin').view).toBe('student') })
  it('저장이 막혀도 열린다', () => { expect(boot('', null, true).view).toBe('student'); expect(boot('?view=teacher', null, true).view).toBe('teacher') })
  it('선생님 쪽에서 첫 화면으로 가면 선생님 화면', () => {
    for (const p of ['/teacher/', '/teacher', '/first-week/', '/morning/']) expect(homeHref(p)).toBe('/?view=teacher')
    for (const p of ['/', '/tools/', '/teachers-room/', '/library/']) expect(homeHref(p)).toBe('/')
    expect(read('src/components/morning/MorningBoard.tsx')).toMatch(/href="\/\?view=teacher"/)
  })
  it('대본은 head 에서 글꼴·다른 것보다 먼저 돈다 · 밝은 화면이 기본', () => {
    const l = read('src/app/layout.tsx')
    expect(l.indexOf('__html: VIEW_BOOT')).toBeGreaterThan(l.indexOf('<head>'))
    expect(l.indexOf('__html: VIEW_BOOT')).toBeLessThan(l.indexOf('OLD_HOST_REDIRECT,'))
    expect(l).toMatch(/defaultTheme="light"/)
  })
})
