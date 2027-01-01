import type { Metadata } from 'next'
import Link from 'next/link'
import { SectionTabs } from '@/components/home/SectionTabs'
import { TeacherBoard } from '@/components/teacher/TeacherBoard'

export const metadata: Metadata = {
  title: '선생님 도구',
  description: '초등 교사가 자기 책상에서 쓰려고 만든 업무 프로그램 — 학급 관리·생활기록·문서 작업을 돕는 무료 선생님 책상 프로그램',
}

// 선생님 도구 — 수업 보조 도구 오른쪽 탭(2026-11-04 사용자 «선생님 도구 탭을 추가하고 선생님 책상 프로그램을 그쪽으로 옮기자»)
export default function TeacherPage() {
  return (
    <div className="relative min-h-screen pt-20 md:pt-24 pb-16 overflow-hidden">
      <div className="absolute inset-0 overflow-hidden" aria-hidden>
        <div className="aurora-blob aurora-cyan w-[420px] h-[420px] -top-24 left-[8%] opacity-60" />
      </div>
      <div className="relative max-w-[1800px] mx-auto px-4 sm:px-6 lg:px-10">
        {/* 탭은 홈과 같은 왼쪽 자리(2026-12-10 «누르면 옆 탭들이 사라진다» — 오른쪽 끝으로 튀어 사라진 듯 보였다 · tests/tabs-stay-left) */}
        <div className="mb-6 flex flex-wrap items-center gap-3">
          <SectionTabs active="teacher" />
          <h1 className="text-base md:text-lg font-bold text-fg">선생님 도구</h1>
        </div>
        {/* 아침 칠판(2026-12-17) — 선생님이 아침마다 켤 까닭 */}
        <Link href="/morning/" data-testid="teacher-morning" className="mb-6 flex items-center gap-4 rounded-2xl bg-[#1f3b30] px-5 py-4 text-[#f4f1e6] hover:bg-[#27493c]">
          <span className="min-w-0 flex-1"><b className="block text-lg md:text-xl">아침 칠판</b><span className="block text-sm md:text-base opacity-90 break-keep">아침 시간 교실 화면에 켜 두는 한 장 — 날짜·급식·방학까지 며칠·속담 퀴즈·선생님 한마디</span></span>
          <span className="shrink-0 font-bold text-[#ffe08a]">켜기 →</span>
        </Link>
        {/* 선생님용 한 장(2027-01-01) — 인쇄해서 교실에 붙이거나 옆 반에 건네는 종이 */}
        <Link href="/first-week/" data-testid="teacher-first-week" className="mb-6 flex items-center gap-4 rounded-2xl border border-line bg-card px-5 py-4 text-fg hover:border-primary-500/60">
          <span className="min-w-0 flex-1"><b className="block text-lg md:text-xl">새 학년 첫 주, 10분 놀이 3개</b><span className="block text-sm md:text-base text-muted-fg break-keep">교실에 붙이거나 옆 반 선생님께 건네는 A4 한 장 — QR로 바로 열립니다</span></span>
          <span className="shrink-0 font-bold text-primary-600">보기 →</span>
        </Link>
        <TeacherBoard />
      </div>
    </div>
  )
}
