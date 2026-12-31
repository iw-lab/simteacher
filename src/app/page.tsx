import Link from 'next/link'
import { PopularStrip } from '@/components/community/PopularStrip'
import { LiveRooms } from '@/components/community/LiveRooms'
import { Catalog } from '@/components/home/Catalog'
import { HomeSearch } from '@/components/home/HomeSearch'
import { HomeShelves } from '@/components/home/HomeShelves'
import { KidGames } from '@/components/home/KidGames'
import { RecentStrip } from '@/components/home/RecentStrip'
import { CTASection } from '@/components/home/CTASection'
import { SectionTabs } from '@/components/home/SectionTabs'
import { SchoolToday } from '@/components/home/SchoolToday'
import { SchoolTop5 } from '@/components/home/SchoolLeague'
import { TierCode } from '@/components/layout/TierCode'
import type { Metadata } from 'next'
import { CANONICAL_URL, IS_SEARCH_SITE } from '@/lib/siteUrl'
import { languageAlternates } from '@/data/global'
import { HOME_TITLE, OG_BASE, HOME_ROBOTS } from '@/lib/siteMeta'

export const metadata: Metadata = {
  openGraph: { ...OG_BASE, title: HOME_TITLE, description: '전북 초등교사 발주자 쌤이 만든 교실 놀이·학습 사이트·선생님 프로그램 모음' },
  // 해외 언어판(/en/ 등)과 서로 가리킨다 — 검색 대표 주소만(.kr 은 canonical 이 web.app · .com 은 noindex) · src/data/global.ts
  ...(IS_SEARCH_SITE ? { alternates: { canonical: './', languages: languageAlternates() } } : {}),
  robots: HOME_ROBOTS, // 옛 .com 문만 noindex
}

// 구글에 «이 사이트 대표 = 홈»을 알린다(사이트 이름 선행쌤) — 포트폴리오가 대표로 뜨던 일(2026-10-24)
const SITE_LD = {
  '@context': 'https://schema.org',
  '@type': 'WebSite',
  name: '선행쌤',
  alternateName: ['쌤집', '선행샘', '발주자 쌤', 'ssamzip'],
  url: `${CANONICAL_URL}/`,
  inLanguage: 'ko',
  description: '전북 초등교사 발주자 쌤이 만든 교실 놀이·학습 사이트·선생님 프로그램 모음',
  author: { '@type': 'Person', name: '발주자 쌤', jobTitle: '초등학교 교사', url: `${CANONICAL_URL}/about/` },
}

// 첫 화면은 곧바로 쓰는 곳 — 만든 사람 소개는 한 줄 링크로만(2026-10-23 사용자 «빼거나 훨씬 축소 · 바로 쓸 수 있게»)
export default function Home() {
  return (
    <div className="relative min-h-screen pt-20 md:pt-24 pb-8 overflow-hidden">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(SITE_LD) }} />
      <div className="absolute inset-0 overflow-hidden" aria-hidden>
        <div className="aurora-blob aurora-violet w-[460px] h-[460px] -top-24 left-[6%] opacity-70" />
        <div className="aurora-blob aurora-cyan w-[420px] h-[420px] top-[45%] -right-32 opacity-60" />
      </div>

      <div className="relative max-w-[1800px] mx-auto px-4 sm:px-6 lg:px-10">
        {/* 글씨 최소·한 줄(2026-10-23 사용자 «첫화면 글씨좀 최소화 · 최대한 한줄로») */}
        {/* 게임 | 수업 도구 두 갈래(2026-10-24) — 폰에선 제목 글씨를 숨기고(검색엔진에는 남긴다) 갈래 단추만 */}
        <div className="mb-4 flex has-[[data-testid=tab-owner-novel]]:flex-wrap items-center gap-3 whitespace-nowrap">
          <SectionTabs active="games" />
          <h1 className="sr-only 2xl:not-sr-only shrink-0 text-base md:text-lg font-bold text-fg">교실에서 바로 쓰는 놀이·학습 사이트</h1>
          {/* 학교 종합 1~5위 한 줄(2026-11-03 «학교 성적 너무 과해 · 간단하게») — 폰은 아래 줄 */}
          {/* 제목과 띄움(2026-11-03 «사이트와 학교종합을 좀 띄우고») */}
          <SchoolTop5 className="hidden md:flex flex-1 md:ml-8" />
          <span className="flex-1 md:hidden" aria-hidden />
          <TierCode />
          <Link href="/about" className="shrink-0 text-sm text-muted-fg hover:text-fg hover:underline">
            만든 사람 →
          </Link>
        </div>
        <SchoolTop5 className="md:hidden -mt-2 mb-3" />
        {/* 2026-11-03 사용자 «학교 대항전이 너무 많이 차지 · 오른쪽 첫 화면에 실시간 방 · 실시간 방이 더 중요»
            넓은 화면 = 인기 순위(7장 폭 그대로) 밑을 좌우로 — 왼쪽 게임 목록 · 오른쪽 실시간 방(첫 화면 안 · 스크롤 따라옴)
            좁은 화면 = 인기 순위 → 실시간 방 → 게임 목록 · 학교 대항전은 제목 줄 «학교 종합 1~5위» 한 줄뿐 · 🔒 tools/check-live-rooms.mjs */}
        <div className="grid grid-cols-1 [grid-template-areas:'rank'_'rooms'_'rest'] xl:grid-cols-[minmax(0,1fr)_340px] xl:[grid-template-areas:'rank_rank'_'rest_rooms'] xl:gap-x-6">
          <div className="[grid-area:rank] min-w-0">
            {/* 이 컴퓨터의 최근 실행(2026-12-14 «킹수학 최근 실행 우리도») — 기록 없으면 숨음 · tests/recent.test.ts */}
            <RecentStrip className="mb-3" />
            {/* 우리 학교 급식·방학 한 줄(2026-12-17 «선행쌤에 와야 하는 이유») · tests/school-today.test.ts · tools/check-school-today.mjs */}
            {/* 넓은 화면 = «인기 순위» 제목 오른쪽 빈자리(펼치면 겹쳐 뜬다) — 한 줄을 더 쌓으면 온라인 방이 첫 화면 위쪽 절반 밖으로 밀린다(505px 실측 🔒 check-live-rooms) */}
            {/* 찾기 = 넓은 화면 «인기 순위» 제목과 급식 줄 사이 빈자리(2026-12-23 «검색이 잘 안 보인다») · 폰 = 맨 윗줄 */}
            <div className="xl:relative">
              <HomeSearch className="mb-3 z-40 xl:mb-0 xl:absolute xl:left-[168px] xl:right-[calc(62%+14px)] xl:-top-0.5" />
              <SchoolToday className="mb-3 xl:mb-0 xl:absolute xl:right-0 xl:-top-0.5 xl:z-30 xl:w-[62%]" />
              <PopularStrip />
            </div>
          </div>
          <LiveRooms className="[grid-area:rooms] mb-6 xl:mb-0 xl:self-start xl:sticky xl:top-24" />
          <div className="[grid-area:rest] min-w-0">
            {/* 학생이 만든 게임(와일플레이) — 인기 순위 바로 밑(2026-12-09 사용자 «너무 안 보인다» · 전엔 게임 목록 맨 아래)
                넓은 화면 = 인기 순위 밑 왼쪽 첫머리 · 폰 = 실시간 방 다음(방은 첫 화면 안 🔒 check-live-rooms) · 🔒 tools/check-kid-games-top.mjs */}
            <div className="mb-6 empty:hidden"><KidGames /></div>
            <Catalog />
            <HomeShelves />
          </div>
        </div>
      </div>

      <CTASection />
    </div>
  )
}
