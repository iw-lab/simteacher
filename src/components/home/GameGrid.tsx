'use client'

import Image from 'next/image'
import { recordClick } from '@/lib/community'
import { koName } from '@/lib/ko-name'
import { nameSize } from '@/lib/name-fit'
import { useLiveCounts } from '@/components/community/LiveRooms'
import { LiveBadge } from '@/components/home/LiveBadge'
import { TriedButton } from '@/components/home/TriedButton'
import type { LearningSite } from '@/data/projects'

/** 처음 보이는 카드 — 폰 세 칸 여섯 줄 · 넓은 화면 다섯 칸 세 줄. «더 보기»는 그 두 배씩 */
const PHONE = 18
const WIDE = 15

/** 학생 화면 카드 — 그림 · (순위) 이름 · 누적. 이름은 자르지 않는다: 길면 글씨를 줄여 두 줄, 자리 높이는 모두 같다 */
function GameCard({ site, rank, fresh, views, live }: { live: number; site: LearningSite; rank: number | null; fresh: boolean; views?: number }) {
  const name = koName(site.name)
  return (
    <div className="h-full overflow-hidden rounded-xl md:rounded-2xl border border-line bg-card shadow-sm transition-colors hover:border-primary-500/60">
      <a data-slug={site.slug} href={site.url} target="_blank" rel="noopener noreferrer" onClick={() => recordClick(site.slug, site.name)} className="group block">
        <span className="relative block aspect-[16/10] overflow-hidden bg-muted">
          <Image src={site.thumb ?? site.image} alt="" fill sizes="(max-width: 768px) 33vw, 20vw" className="object-cover object-top transition-transform duration-300 group-hover:scale-[1.03]" />
          {fresh && <span data-fresh-badge className="absolute left-1 bottom-1 rounded-md bg-pink-700 px-1.5 text-[11px] md:text-xs font-extrabold leading-[18px] text-white">새로</span>}
          <LiveBadge n={live} />
        </span>
        <span data-card-name data-size={nameSize(name, rank !== null)} className="block mx-1 md:mx-3 mt-1 md:mt-2 h-[30px] md:h-[38px] overflow-hidden break-keep font-bold text-fg leading-[15px] md:leading-[19px] text-[12.5px] md:text-[15px] data-[size=long]:text-[11.5px] data-[size=long]:tracking-[-0.03em] md:data-[size=long]:text-[14px]">
          {rank !== null && <b data-rank={rank} className={`mr-1 font-extrabold tabular-nums ${rank <= 3 ? 'text-red-700 dark:text-red-400' : 'text-primary-700 dark:text-primary-300'}`}>{rank}</b>}
          {name}
        </span>
        {/* 누적 누른 수 — 늦게 와도 높이가 그대로 */}
        <span data-views className="block mx-1 md:mx-3 h-4 mb-1 text-[11px] md:text-xs leading-4 text-muted-fg tabular-nums whitespace-nowrap">{views === undefined ? '' : `누적 ${views.toLocaleString()}번`}</span>
      </a>
      <div className="hidden md:flex justify-end px-2 -mt-8 pointer-events-none [&>*]:pointer-events-auto"><TriedButton slug={site.slug} name={site.name} /></div>
    </div>
  )
}

/** 카드 목록 — 전부 HTML 에 있다(가린 것도 링크가 남는다). step = «더 보기»를 누른 수, 찾는 중이면 all */
export function GameGrid({ sites, rankOf, freshOf, views, step, all, ready, onMore }: {
  sites: LearningSite[]; rankOf: (s: LearningSite) => number | null; freshOf: (s: LearningSite) => boolean; views: (slug: string) => number | undefined
  step: number; all: boolean; /** 차례가 정해졌나(lib/pick-hold.ts) */ ready: boolean; onMore: () => void
}) {
  const live = useLiveCounts()
  const phone = all ? Infinity : PHONE * (1 + step * 2), wide = all ? Infinity : WIDE * (1 + step * 2)
  return (
    <>
      <ul data-testid="student-grid" data-pick-hold={ready ? 'ready' : 'wait'} className="grid grid-cols-3 md:grid-cols-5 gap-2 md:gap-3">
        {sites.map((s, i) => (
          <li key={s.slug} className={`min-w-0 ${i >= phone ? 'max-md:hidden' : ''} ${i >= wide ? 'md:hidden' : ''}`}><GameCard site={s} rank={rankOf(s)} fresh={freshOf(s)} views={views(s.slug)} live={live(s.slug)} /></li>
        ))}
      </ul>
      {sites.length > Math.min(phone, wide) && (
        <button type="button" data-testid="more-games" onClick={onMore} className={`mt-3 w-full min-h-12 rounded-full border border-line bg-card text-[15px] font-bold text-fg hover:border-primary-500/60 ${sites.length <= phone ? 'max-md:hidden' : ''} ${sites.length <= wide ? 'md:hidden' : ''}`}>
          더 보기
        </button>
      )}
    </>
  )
}
