'use client'

import { useEffect, useState } from 'react'
import Image from 'next/image'
import { fetchTotalCountsOnce, recordClick } from '@/lib/community'
import { koName } from '@/lib/ko-name'
import { SITUATIONS } from '@/data/situations'
import type { LearningSite } from '@/data/projects'
import { TriedButton } from '@/components/home/TriedButton'

/** 카드에 적는 학년 — 못 정한 곳은 적지 않는다 */
export function gradeText(slug: string): string {
  const g = SITUATIONS[slug]?.grade
  if (!g) return ''
  return g[0] === 1 && g[1] === 6 ? '전 학년' : g[0] === g[1] ? `${g[0]}학년` : `${g[0]}~${g[1]}학년`
}

type Mark = number | '새로' | null
/** 1~3위는 금·은·동, 새로는 분홍 — 바탕과 글자를 같이 정해 밝은·어두운 화면 모두 같은 대비 */
const markTone = (m: Mark) => (m === '새로' ? 'bg-pink-700 text-white' : m === 1 ? 'bg-amber-400 text-amber-950' : m === 2 ? 'bg-slate-300 text-slate-900' : m === 3 ? 'bg-orange-700 text-white' : 'bg-muted text-fg')

/** 첫 화면 고르기 카드 — 그림·이름·학년·해 봤어요. 폰은 그림과 이름만(첫 화면에 여섯 장이 들어가게) */
export function PickCard({ site, fresh, filled = false, mark = null, views }: { site: LearningSite; /** 누적 누른 수 — 아직이거나 못 읽었으면 undefined */ views?: number; mark?: Mark; fresh?: 'new' | 'updated' | null; filled?: boolean }) {
  const grade = gradeText(site.slug)
  const total = views === undefined ? '' : `누적 ${views.toLocaleString()}번`
  return (
    <div className="h-full overflow-hidden rounded-2xl border border-line bg-card shadow-sm transition-colors hover:border-primary-500/60">
      <a
        data-slug={site.slug}
        href={site.url}
        target="_blank"
        rel="noopener noreferrer"
        onClick={() => recordClick(site.slug, site.name)}
        className="group block"
      >
        <span className="relative block aspect-[16/9] overflow-hidden bg-muted">
          <Image src={site.thumb ?? site.image} alt="" fill sizes="(max-width: 768px) 50vw, (max-width: 1280px) 25vw, 20vw" className="object-cover object-top transition-transform duration-300 group-hover:scale-[1.03]" />
        </span>
        <span className="flex items-center gap-1.5 px-3 max-md:px-2.5 pt-2 text-[15px] font-bold leading-snug text-fg">
          {mark && <span data-rank={mark} data-fresh-badge={mark === '새로' ? '' : undefined} className={`shrink-0 rounded-md px-1.5 text-[13px] font-extrabold leading-5 tabular-nums ${markTone(mark)}`}>{mark === '새로' ? mark : `${mark}위`}</span>}
          <span data-card-name className="min-w-0 truncate">{koName(site.name)}</span>
        </span>
        {filled && <span data-filled className="block px-3 pb-1 max-md:pb-0 text-xs font-bold text-amber-800 dark:text-amber-300">다른 방법</span>}
        {/* 폰의 누적 — 숫자가 늦게 와도 높이가 그대로(h-4) */}
        <span data-views className="md:hidden block h-4 mb-1.5 px-2.5 text-xs leading-4 text-muted-fg tabular-nums">{total}</span>
      </a>
      <div className="hidden md:flex items-center justify-between gap-1 pl-3 pr-2 -mt-1">
        <span className="min-w-0 text-[13px] leading-[18px] text-muted-fg">
          <span className="block h-[18px] truncate">
          {fresh === 'new' && mark !== '새로' && <b data-fresh-badge className="text-pink-700 dark:text-pink-300">새로 나옴{grade && ' · '}</b>}
          {grade}
          </span>
          <span data-views className="block h-[18px] truncate tabular-nums">{total}</span>
        </span>
        <TriedButton slug={site.slug} name={site.name} />
      </div>
    </div>
  )
}

/** 카드 여덟 장(폰은 여섯 장) — 한 줄에 넷, 폰은 둘 */
export function PickGrid({ sites, freshOf, markOf, testid, ready, filledFrom = Infinity }: { sites: LearningSite[]; /** 차례가 정해졌나 — 그 전에는 빈 칸만 보인다(lib/pick-hold.ts) */ ready: boolean; /** 이 번째부터는 모자라서 채운 카드 */ filledFrom?: number; freshOf?: (s: LearningSite) => 'new' | 'updated' | null; /** 순위 숫자·«새로» */ markOf?: (s: LearningSite) => Mark; testid: string }) {
  // 누적 누른 수 — 아래 «놀이 모두 보기»가 읽은 것을 나눠 쓴다(읽기가 늘지 않는다)
  const [totals, setTotals] = useState<Record<string, number> | null>(null)
  useEffect(() => {
    let alive = true
    fetchTotalCountsOnce().then((t) => { if (alive) setTotals(t) }, () => {})
    return () => { alive = false }
  }, [])
  return (
    <ul data-testid={testid} data-pick-hold={ready ? 'ready' : 'wait'} className="grid grid-cols-2 md:grid-cols-4 gap-2.5 md:gap-3">
      {sites.map((s, i) => (
        <li key={s.slug} className="min-w-0 max-md:[&:nth-child(n+7)]:hidden"><PickCard site={s} fresh={freshOf?.(s)} mark={markOf?.(s)} views={totals ? totals[s.slug] ?? 0 : undefined} filled={i >= filledFrom} /></li>
      ))}
    </ul>
  )
}

/** 고르기 단추 모양 — 눌린 것은 색으로 채운다 */
export const chipClass = (on: boolean, tone: 'blue' | 'green' = 'blue') =>
  `shrink-0 inline-flex items-center justify-center min-h-11 px-4 rounded-full border text-[15px] font-bold whitespace-nowrap transition-colors ${
    on
      ? tone === 'blue' ? 'border-primary-600 bg-primary-600 text-white' : 'border-emerald-700 bg-emerald-700 text-white'
      : 'border-line bg-card text-fg hover:border-primary-500/60'
  }`
