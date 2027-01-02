import { LiveRooms } from '@/components/community/LiveRooms'
import { Catalog, CatalogMore } from '@/components/home/Catalog'
import { HomeShelves } from '@/components/home/HomeShelves'
import { KidGames } from '@/components/home/KidGames'
import { CTASection } from '@/components/home/CTASection'
import { SchoolToday } from '@/components/home/SchoolToday'
import { StudentHome } from '@/components/home/StudentHome'
import { TeacherHome } from '@/components/home/TeacherHome'
import { MoreList, MorningCard } from '@/components/home/HomeAside'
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

// 첫 화면(2027-01-02 새로 만듦) — 처음 온 기기는 학생 화면, 머리글 [선생님|학생]으로 바꾸면 그 기기가 기억한다.
//   두 화면을 모두 미리 만들어 두고 <html data-view> 로 하나만 보인다(lib/view-boot.ts) → 첫 그리기부터 맞는 화면.
//   넓은 화면 = 왼쪽(고르기·카드 → 학생이 만든 놀이 → 놀이 모두 보기) · 오른쪽(아침 칠판·온라인 방·더 보기)
//   맨 위 한 줄 = 우리 학교 급식(두 화면 공통) · 이어서 하기(전에 누른 것이 있을 때만) → 오늘의 한 판(선생님은 «지금 교실은?»)
//   폰 = 급식 → 이어서 하기 → 오늘의 한 판 → 고르기·카드 → 온라인 방 → 학생이 만든 놀이 → 더 보기 → 놀이 모두 보기. 두 칸을 contents 로 풀어 order 로 세운다
export default function Home() {
  return (
    <div className="min-h-screen pt-[140px] md:pt-[84px] lg:pt-[92px] xl:pt-[76px] pb-8">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(SITE_LD) }} />
      <div className="max-w-[1800px] mx-auto px-4 sm:px-6 lg:px-10">
        <h1 className="sr-only">교실에서 바로 쓰는 놀이·학습 사이트</h1>
        {/* 우리 학교 급식 — 머리글 바로 아래 한 줄, 두 화면 모두(2027-01-02). 누르면 펼쳐진다 */}
        <SchoolToday className="mb-3" />
        <div className="flex flex-col gap-4 xl:grid xl:grid-cols-[minmax(0,1fr)_280px] 2xl:grid-cols-[minmax(0,1fr)_320px] xl:items-start">
          <div className="contents xl:flex xl:flex-col xl:gap-5 xl:min-w-0">
            <div data-view-only="student" className="order-1 min-w-0 teacher:hidden"><StudentHome /></div>
            <div data-view-only="teacher" className="order-1 min-w-0 pupil:hidden"><TeacherHome /></div>
            {/* 학생이 만든 놀이 — 카드 바로 밑(2026-12-09 «너무 안 보인다» · 2027-01-02 «첫 화면에 계속 보이게») · 🔒 tools/check-kid-games-top.mjs */}
            <div id="kid-games" className="order-3 min-w-0 scroll-mt-28 empty:hidden"><KidGames /></div>
            <div className="order-7 min-w-0"><Catalog /><CatalogMore /><HomeShelves /></div>
          </div>
          <aside aria-label="옆 칸" className="contents xl:flex xl:flex-col xl:gap-4">
            <MorningCard className="order-2 pupil:hidden" />
            <LiveRooms className="order-2" />
            <MoreList className="order-6" />
          </aside>
        </div>
      </div>

      <CTASection />
    </div>
  )
}
