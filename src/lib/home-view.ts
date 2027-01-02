'use client'

// 첫 화면 보기 — 학생(기본) | 선생님. 처음 온 기기는 어느 기기든 학생 화면이고, 단추로 바꾸면 그 기기가 기억한다(2027-01-02).
//   첫 그리기 전에 <html data-view> 를 정해(VIEW_BOOT · layout.tsx head) 두 화면 가운데 하나만 보이게 CSS 로 가른다 → 깜빡임 없음.
import { useSyncExternalStore } from 'react'
import { TEACHER_PAGES, VIEW_KEY } from './view-boot'

export type HomeView = 'student' | 'teacher'
const subs = new Set<() => void>()

export const currentView = (): HomeView => (typeof document !== 'undefined' && document.documentElement.dataset.view === 'teacher' ? 'teacher' : 'student')

/** 바꾸고 기억한다. 저장이 막힌 브라우저면 주소에 남겨 새로 고쳐도 그대로다 */
export function setView(v: HomeView): void {
  let saved = false
  try { localStorage.setItem(VIEW_KEY, v); saved = localStorage.getItem(VIEW_KEY) === v } catch { /* 저장 막힘 */ }
  if (location.pathname === '/') {
    const u = new URL(location.href)
    if (saved) u.searchParams.delete('view')
    else u.searchParams.set('view', v)
    if (u.href !== location.href) try { history.replaceState(history.state, '', u.pathname + u.search + u.hash) } catch { /* 주소를 못 바꿔도 화면은 바꾼다 */ }
  }
  if (currentView() === v) return
  document.documentElement.dataset.view = v
  subs.forEach((f) => f())
}
const on = (f: () => void) => { subs.add(f); return () => { subs.delete(f) } }
export const useHomeView = () => useSyncExternalStore(on, currentView, () => 'student' as HomeView)

/** 주소의 ?view=teacher|student — 쪽을 새로 받지 않고 옮겨 왔을 때(머리 대본이 안 도는 때)도 먹게 */
export function viewFromUrl(): HomeView | null {
  const v = new URLSearchParams(location.search).get('view')
  return v === 'teacher' || v === 'student' ? v : null
}
export const isTeacherPage = (pathname: string) => TEACHER_PAGES.some((p) => pathname === p || pathname.startsWith(`${p}/`))
/** 선생님이 쓰는 쪽에서 첫 화면으로 가면 선생님 화면으로 */
export const homeHref = (pathname: string) => (isTeacherPage(pathname) ? '/?view=teacher' : '/')
