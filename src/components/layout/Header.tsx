'use client'

import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { ChevronDown, Menu, Moon, Search, Sun, X } from 'lucide-react'
import { useTheme } from 'next-themes'
import { mainMenu, moreMenu } from '@/data/siteConfig'
import { FIND_EVENT, useHomeQuery } from '@/lib/home-search'
import { homeHref, isTeacherPage, setView, useHomeView, viewFromUrl, type HomeView } from '@/lib/home-view'
import { VisitCounter } from '@/components/community/VisitCounter'
import logo from '../../../public/images/brand/ssam-logo.webp'   // 쪽과 같이 나간다 — /images 는 그림 전용 주소로 넘어가 새 그림이 늦게 뜬다
import { HomeSearch } from '@/components/home/HomeSearch'
import { OwnerNovelTab } from '@/components/home/OwnerNovelTab'
import { TierCode } from '@/components/layout/TierCode'

/** 맨 윗줄 하나(2027-01-02) — 이름 · [선생님|학생] · 찾기 · 메뉴 넷. 나머지는 «더 보기» 안에.
 *  폰 = 이름 · [선생님|학생] · 줄 세 개, 첫 화면에서는 그 아래 찾기 칸(내려가면 접힌다)
 *  방문 숫자는 모든 기기에서 늘 보인다 — 아주 넓으면 메뉴 옆, 아니면 아래 얇은 한 줄(20px, 자리는 처음부터 잡아 둔다) */
export function Header() {
  const [open, setOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const [finding, setFinding] = useState(false)
  const pathname = usePathname()
  const router = useRouter()
  const view = useHomeView()
  const q = useHomeQuery()
  const more = useRef<HTMLDivElement>(null)
  const home = homeHref(pathname)

  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 24)
    on()
    window.addEventListener('scroll', on, { passive: true })
    return () => window.removeEventListener('scroll', on)
  }, [])
  // 주소의 ?view= — 다른 쪽에서 눌러 온 때. 기억했으면 주소는 깨끗이 지운다
  useLayoutEffect(() => {
    if (isTeacherPage(pathname)) return setView('teacher')   // 바로 들어와도(머리 대본) 안에서 옮겨 와도 «선생님»이 켜진다
    if (pathname !== '/') return
    const v = viewFromUrl()
    if (v) setView(v)
  }, [pathname])
  useEffect(() => {
    if (!open) return
    const off = (e: PointerEvent) => { if (!more.current?.contains(e.target as Node)) setOpen(false) }
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('pointerdown', off)
    document.addEventListener('keydown', esc)
    return () => { document.removeEventListener('pointerdown', off); document.removeEventListener('keydown', esc) }
  }, [open])

  const pickView = (v: HomeView) => {
    setView(v)
    if (pathname !== '/') router.push('/')
    else window.scrollTo({ top: 0 })
  }
  const active = (href: string) => (href === '/' ? pathname === '/' : pathname.startsWith(href.replace(/\/$/, '')))
  const close = () => setOpen(false)
  const showRow = finding || q !== '' || (pathname === '/' && !scrolled)

  const viewBtn = (v: HomeView, label: string, on: string) => (
    <a
      href={`/?view=${v}`}
      role="button"
      data-testid={`view-${v}`}
      aria-pressed={view === v}
      onClick={(e) => { e.preventDefault(); pickView(v) }}
      className={`inline-flex items-center justify-center min-h-11 px-3 max-[359px]:px-2 sm:px-4 rounded-full text-[15px] font-bold whitespace-nowrap ${on}`}
    >
      {label}
    </a>
  )
  const ON = { teacher: 'teacher:bg-primary-600 teacher:text-white pupil:text-muted-fg pupil:hover:text-fg', student: 'pupil:bg-primary-600 pupil:text-white teacher:text-muted-fg teacher:hover:text-fg' }
  const item = 'flex items-center min-h-11 px-3 rounded-lg text-[15px] font-medium text-fg hover:bg-muted'

  return (
    <header className={`fixed top-0 inset-x-0 z-50 bg-card border-b border-line ${scrolled ? 'shadow-md' : ''}`}>
      <div className="max-w-[1800px] mx-auto px-4 sm:px-6 lg:px-10">
        <div className="flex flex-wrap items-center gap-x-2 sm:gap-x-3 lg:gap-x-5">
          {/* 🔴 이미 «/» 에 있으면 Link 는 아무 일도 안 한다(2026-10-27 사용자 «왼쪽 상단을 누르면 다시 첫화면으로 안 들어가니»).
              같은 길이면 맨 위로 올리고 홈 화면 상태를 되돌린다(Catalog 가 듣는다). */}
          <Link
            href={home}
            aria-label="선행쌤 첫 화면"
            onClick={(e) => {
              if (pathname !== '/') return
              e.preventDefault()
              window.dispatchEvent(new CustomEvent('ssamzip:home-reset'))
              window.scrollTo({ top: 0, behavior: 'smooth' })
              // 맨 위·필터 없음이면 되돌릴 게 없어 화면이 그대로다 — 누른 것은 언제나 보이게
              const el = e.currentTarget as HTMLElement
              el.classList.remove('brand-tap')
              void el.offsetWidth
              el.classList.add('brand-tap')
              window.setTimeout(() => el.classList.remove('brand-tap'), 460)
            }}
            className="inline-flex items-center h-14 lg:h-16 shrink-0 text-[22px] sm:text-2xl font-extrabold tracking-tight text-primary-700 dark:text-primary-300"
          >
            <span>선행쌤</span>
            <Image src={logo} alt="" width={36} height={36} priority className="ml-1 w-[30px] h-[30px] lg:w-9 lg:h-9" />
          </Link>

          <div role="group" aria-label="누가 쓰나요" className="inline-flex shrink-0 rounded-full border border-line bg-muted">
            {viewBtn('teacher', '선생님', ON.teacher)}
            {viewBtn('student', '학생', ON.student)}
          </div>

          <HomeSearch
            onOpen={() => setFinding(true)}
            onClose={() => setFinding(false)}
            className={`max-md:order-last max-md:basis-full max-md:pb-2 md:flex-1 md:min-w-0 ${showRow ? '' : 'max-md:hidden'}`}
          />

          <nav aria-label="메뉴" className="hidden lg:flex items-center shrink-0">
            {mainMenu.map((m) => (
              <Link
                key={m.href}
                href={m.href === '/' ? home : m.href}
                data-testid={m.testid}
                aria-current={active(m.href) ? 'page' : undefined}
                className={`inline-flex items-center min-h-11 px-3 rounded-lg whitespace-nowrap text-[15px] font-bold ${active(m.href) ? 'text-primary-700 dark:text-primary-300' : 'text-muted-fg hover:text-fg hover:bg-muted'}`}
              >
                {m.label}
              </Link>
            ))}
          </nav>

          {/* 한 곳에만 그린다 — 둘이면 방문이 두 번 세지고 읽기도 두 배 · 🔒 tests/visit-counter-top.test.ts */}
          <VisitCounter className="max-xl:order-1 max-xl:basis-full max-xl:h-5 max-xl:pb-1 justify-end xl:shrink-0" />

          <div ref={more} className="relative shrink-0 max-lg:ml-auto">
            <button
              type="button"
              data-testid="menu-more"
              aria-expanded={open}
              aria-controls="more-panel"
              onClick={() => setOpen((v) => !v)}
              className="inline-flex items-center justify-center gap-1 min-h-11 min-w-11 lg:px-3 rounded-lg text-[15px] font-bold text-muted-fg hover:text-fg hover:bg-muted"
            >
              <span className="max-lg:sr-only">더 보기</span>
              <ChevronDown className={`hidden lg:block w-4 h-4 transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden />
              {open ? <X className="lg:hidden w-6 h-6" aria-hidden /> : <Menu className="lg:hidden w-6 h-6" aria-hidden />}
            </button>
            {/* 늘 그려 두고 숨긴다 — 안의 티어 코드가 놀이로 나가는 링크마다 코드를 붙이고, 방문 수는 머리글 줄에서 센다 */}
            <div
              id="more-panel"
              data-testid="more-panel"
              hidden={!open}
              className="absolute z-50 right-0 top-full mt-1 w-[min(320px,calc(100vw-24px))] max-h-[calc(100dvh-72px)] overflow-y-auto rounded-2xl border border-line bg-card p-2 shadow-2xl"
            >
              <nav aria-label="더 보기">
                <button type="button" data-testid="menu-find" onClick={() => { close(); window.dispatchEvent(new CustomEvent(FIND_EVENT)) }} className={`${item} w-full gap-2 md:hidden`}>
                  <Search className="w-5 h-5 text-primary-600 dark:text-primary-300" aria-hidden /> 찾기
                </button>
                <div className="lg:hidden border-b border-line pb-1 mb-1">
                  {mainMenu.map((m) => (
                    <Link key={m.href} href={m.href === '/' ? home : m.href} onClick={close} className={`${item} font-bold`}>{m.label}</Link>
                  ))}
                </div>
                <div className="grid grid-cols-2">
                  {moreMenu.map((m) => (
                    <Link key={m.href} href={m.href} data-testid={m.testid} aria-current={active(m.href) ? 'page' : undefined} onClick={close} className={`${item} ${m.label.length > 9 ? 'col-span-2' : ''}`}>{m.label}</Link>
                  ))}
                </div>
              </nav>
              <div className="mt-1 border-t border-line pt-2 grid gap-2">
                <OwnerNovelTab />
                <ThemeButton className={`${item} gap-2`} />
                <TierCode />
              </div>
            </div>
          </div>
        </div>
      </div>
    </header>
  )
}

/** 화면 밝기 — 기본은 밝은 화면, 어두운 화면을 고른 기기는 그대로 */
function ThemeButton({ className }: { className: string }) {
  const { resolvedTheme, setTheme } = useTheme()
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])
  const dark = mounted && resolvedTheme === 'dark'
  return (
    <button type="button" data-testid="theme-toggle" onClick={() => setTheme(dark ? 'light' : 'dark')} className={className}>
      {dark ? <Sun className="w-5 h-5" aria-hidden /> : <Moon className="w-5 h-5" aria-hidden />}
      {dark ? '밝은 화면으로' : '어두운 화면으로'}
    </button>
  )
}
