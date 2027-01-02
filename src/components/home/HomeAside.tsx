'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { ChevronRight } from 'lucide-react'

/** 아침 칠판(선생님 화면) — 켜면 /morning/ */
export function MorningCard({ className = '' }: { className?: string }) {
  const [date, setDate] = useState('')
  useEffect(() => {
    const first = () => setDate(new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', month: 'long', day: 'numeric', weekday: 'long' }).format(new Date()))
    first()
  }, [])
  return (
    <Link href="/morning/" data-testid="home-morning" className={`rounded-2xl bg-[#1f3b30] p-4 text-[#f4f1e6] hover:bg-[#27493c] ${className}`}>
      <span className="flex items-center justify-between gap-2"><b className="text-lg">아침 칠판</b><span className="text-sm opacity-90 min-h-5">{date}</span></span>
      <span className="mt-1 block text-sm leading-relaxed opacity-90">급식과 속담 퀴즈를 아침마다 교실 화면에</span>
      <span className="mt-3 inline-flex items-center min-h-11 px-5 rounded-full bg-amber-300 text-[15px] font-extrabold text-amber-950">켜기</span>
    </Link>
  )
}

const LINKS: { href: string; label: string; only?: 'student' }[] = [
  { href: '/#kid-games', label: '학생이 만든 놀이' },
  { href: '/library/', label: '학습만화' },
  { href: '/music/', label: '음악감상실' },
  { href: '/ranks/', label: '학교 순위' },
  { href: '/wish/', label: '새로 만들 놀이 고르기', only: 'student' },
]
export function MoreList({ className = '' }: { className?: string }) {
  return (
    <section aria-labelledby="home-more" className={`rounded-2xl border border-line bg-card p-3 ${className}`}>
      <h2 id="home-more" className="px-1 text-base font-extrabold text-fg">더 보기</h2>
      <ul className="grid grid-cols-2 xl:grid-cols-1">
        {LINKS.map((l) => (
          <li key={l.href} className={l.only === 'student' ? 'teacher:hidden' : undefined}>
            <Link href={l.href} className="flex items-center justify-between gap-1 min-h-11 px-1 rounded-lg text-[15px] font-medium text-fg hover:bg-muted">
              {l.label}<ChevronRight className="w-4 h-4 shrink-0 text-muted-fg" aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
