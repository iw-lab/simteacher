'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Menu, Search, X, Moon, Sun } from 'lucide-react'
import { useTheme } from 'next-themes'
import { navigation } from '@/data/siteConfig'
import { FIND_EVENT } from '@/lib/home-search'
import { VisitCounter } from '@/components/community/VisitCounter'

export function Header() {
  const [isMenuOpen, setIsMenuOpen] = useState(false)
  const [isScrolled, setIsScrolled] = useState(false)
  const pathname = usePathname()
  const { resolvedTheme, setTheme } = useTheme()
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 10)
    }
    window.addEventListener('scroll', handleScroll)
    return () => window.removeEventListener('scroll', handleScroll)
  }, [])

  const toggleTheme = () => {
    setTheme(resolvedTheme === 'dark' ? 'light' : 'dark')
  }

  return (
    <header
      className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${
        isMenuOpen ? 'bg-card shadow-lg' : isScrolled ? 'bg-card/95 backdrop-blur-md border-b border-line shadow-lg' : 'bg-transparent'
      }`}
    >
      <div className="max-w-[1800px] mx-auto px-4 sm:px-6 lg:px-10">
        <div className="flex items-center justify-between h-16 md:h-20">
          {/* Logo */}
          {/* 🔴 이미 «/» 에 있으면 Link 는 아무 일도 안 한다 — 스크롤도 필터도 그대로다
              (2026-10-27 사용자 «왼쪽 상단을 누르면 다시 첫화면으로 안 들어가니»).
              같은 길이면 맨 위로 올리고 홈 화면 상태를 되돌린다(Catalog 가 듣는다). */}
          <Link
            href="/"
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
            className="flex items-center space-x-2"
          >
            <span className="text-2xl font-extrabold tracking-tight">
              <span className="gradient-text">선행</span>
              <span className="text-fg">쌤</span>
            </span>
          </Link>

          {/* Desktop Navigation — 메뉴 9개+숫자 칸이 1280 아래에선 안 들어가 숫자가 화면 밖으로 밀렸다(2026-12-17 실측) → 그 아래는 ☰ */}
          <nav className="hidden xl:flex items-center space-x-1">
            {navigation.map((item) => {
              const isActive =
                item.href === '/'
                  ? pathname === '/'
                  : pathname.startsWith(item.href)
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`px-3 2xl:px-4 py-2 rounded-lg whitespace-nowrap text-[15px] font-medium transition-all duration-200 ${
                    isActive
                      ? 'text-primary-600 dark:text-primary-300 bg-primary-100 dark:bg-primary-500/15'
                      : 'text-muted-fg hover:text-fg hover:bg-muted'
                  }`}
                >
                  {item.label}
                </Link>
              )
            })}
          </nav>

          {/* Actions */}
          <div className="flex items-center space-x-0.5 min-[360px]:space-x-2">
            {/* 방문자 수 — 상단에 둔다(2026-10-23 «총 방문자와 오늘 방문자 수를 상단으로») */}
            <VisitCounter compact />

            {/* 찾기 — 어느 쪽에서든, 얼마나 내려갔든(2026-12-23 «검색이 잘 안 보인다») */}
            <Link
              href="/#find"
              data-testid="header-find"
              aria-label="놀이·도구 찾기"
              title="찾기"
              onClick={(e) => {
                if (pathname !== '/') return
                e.preventDefault()
                window.dispatchEvent(new CustomEvent(FIND_EVENT))
              }}
              className="hidden sm:inline-flex p-2 rounded-lg text-primary-600 dark:text-primary-300 hover:bg-muted transition-colors"
            >
              <Search className="w-5 h-5" />
            </Link>

            {/* Theme Toggle */}
            {mounted && (
              <button
                onClick={toggleTheme}
                className="p-2 rounded-lg text-muted-fg hover:text-fg hover:bg-muted transition-colors"
                aria-label="테마 변경"
              >
                {resolvedTheme === 'dark' ? (
                  <Sun className="w-5 h-5" />
                ) : (
                  <Moon className="w-5 h-5" />
                )}
              </button>
            )}

            {/* Mobile Menu Button */}
            <button
              onClick={() => setIsMenuOpen(!isMenuOpen)}
              className="xl:hidden p-2 rounded-lg text-muted-fg hover:text-fg hover:bg-muted transition-colors"
              aria-label="메뉴"
            >
              {isMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>

        {/* Mobile Navigation */}
        {isMenuOpen && (
          <div className="xl:hidden py-4 border-t border-line bg-card rounded-b-2xl">
            <nav className="flex flex-col space-y-1">
              {/* 폰 머리말엔 돋보기 자리가 없다(방문자 수가 로고에 붙는다) — 메뉴 첫 줄에 */}
              <Link
                href="/#find"
                onClick={(e) => {
                  setIsMenuOpen(false)
                  if (pathname !== '/') return
                  e.preventDefault()
                  window.dispatchEvent(new CustomEvent(FIND_EVENT))
                }}
                className="sm:hidden px-4 py-3 rounded-lg text-base font-bold text-primary-600 dark:text-primary-300 inline-flex items-center gap-2"
              >
                <Search className="w-5 h-5" /> 찾기
              </Link>
              {navigation.map((item) => {
                const isActive =
                  item.href === '/'
                    ? pathname === '/'
                    : pathname.startsWith(item.href)
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setIsMenuOpen(false)}
                    className={`px-4 py-3 rounded-lg text-base font-medium transition-all duration-200 ${
                      isActive
                        ? 'text-primary-600 dark:text-primary-300 bg-primary-100 dark:bg-primary-500/15'
                        : 'text-muted-fg hover:text-fg hover:bg-muted'
                    }`}
                  >
                    {item.label}
                  </Link>
                )
              })}
            </nav>
          </div>
        )}
      </div>
    </header>
  )
}
