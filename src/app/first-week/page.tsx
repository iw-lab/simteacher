import type { Metadata } from 'next'
import { Printer } from 'lucide-react'
import { OG_BASE } from '@/lib/siteMeta'
import { guideByKey } from '@/lib/guide'
import { GuideCard } from '@/components/guide/GuideCard'
import { FromSheet } from '@/components/guide/FromSheet'

// 선생님용 한 장 — 새 학년 첫 주에 교실에 붙이거나 옆 반에 건네는 인쇄물(2027-01-01 비서 회의 1순위 · 사용자 «그래»).
//   그림과 PDF 는 public/print/ 에 있다. 고르는 기준: 가입 없이 · 설명 1분 · 반 전체가 함께.
const KEYS = ['iwpick', 'draw-guess-class', 'tajawangguk']
const title = '새 학년 첫 주, 10분 놀이 3개'
const description = '가입 없이 여는 교실 놀이 3개를 A4 한 장에 담았습니다. 인쇄해서 교실에 붙이거나 옆 반 선생님께 건네 주세요.'

export const metadata: Metadata = {
  title, description,
  alternates: { canonical: '/first-week/' },
  openGraph: { ...OG_BASE, url: '/first-week/', title, description },
}

export default function FirstWeekPage() {
  const list = KEYS.map((k) => guideByKey(k)).filter((g) => g !== undefined)
  return (
    <div className="relative min-h-screen pt-20 md:pt-24 pb-16">
      <FromSheet id="home" />
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <h1 className="text-2xl md:text-4xl font-extrabold tracking-tight text-fg">{title}</h1>
        <p className="mt-3 max-w-3xl text-base md:text-lg leading-relaxed text-muted-fg">{description}</p>
        <a href="/print/first-week.pdf" target="_blank" rel="noopener" data-testid="sheet-pdf" className="mt-6 inline-flex min-h-12 items-center rounded-full bg-primary-500 px-6 text-base font-bold text-white hover:opacity-90">
          <Printer className="mr-2 h-5 w-5" aria-hidden />인쇄할 한 장 열기
        </a>
        <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,360px)_1fr]">
          <a href="/print/first-week.pdf" target="_blank" rel="noopener" className="block">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/print/first-week.webp" alt="새 학년 첫 주 놀이 3개와 QR이 담긴 A4 한 장" width={909} height={1286} className="w-full rounded-2xl border border-line" />
          </a>
          <ul className="grid content-start gap-5 sm:grid-cols-2">
            {list.map((g) => <li key={g.key}><GuideCard g={g} /></li>)}
          </ul>
        </div>
      </div>
    </div>
  )
}
