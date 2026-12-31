import Link from 'next/link'
import { MathText } from '@/components/ui/MathText'
import type { Guide } from '@/lib/guide'

/** 소개 쪽으로 가는 작은 카드 — 바깥 사이트가 아니라 선행쌤 안의 소개로 잇는다 */
export function GuideCard({ g }: { g: Guide }) {
  return (
    <Link href={`/guide/${g.key}/`} className="group flex h-full flex-col overflow-hidden rounded-2xl border border-line bg-card transition hover:border-primary-500/60">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={g.thumb} alt={`${g.name} 화면`} loading="lazy" width={640} height={400} className="aspect-[8/5] w-full object-cover object-top" />
      <div className="flex flex-1 flex-col p-4">
        <h3 className="text-base font-bold text-fg group-hover:underline">{g.name}</h3>
        <p className="mt-1 text-sm leading-relaxed text-muted-fg"><MathText text={g.tagline} /></p>
        <p className="mt-auto pt-3 text-xs text-muted-fg">{g.target}</p>
      </div>
    </Link>
  )
}
