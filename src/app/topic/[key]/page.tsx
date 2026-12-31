import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import Link from 'next/link'
import { TOPICS, topicGuides } from '@/lib/topics'
import { CANONICAL_URL } from '@/lib/siteUrl'
import { OG_BASE } from '@/lib/siteMeta'
import { GuideCard } from '@/components/guide/GuideCard'

// 과목·종류별로 모아 보기 — 자료 = src/lib/topics.ts
export const dynamicParams = false
export function generateStaticParams() {
  return TOPICS.map((t) => ({ key: t.key }))
}

const find = (key: string) => TOPICS.find((t) => t.key === key) ?? notFound()

export async function generateMetadata({ params }: { params: Promise<{ key: string }> }): Promise<Metadata> {
  const t = find((await params).key)
  const list = topicGuides(t)
  const title = `${t.title} ${list.length}곳`
  const description = `${t.lead} ${list.slice(0, 4).map((g) => g.name).join(', ')} 등 ${list.length}곳을 전북 초등교사 발주자 쌤이 직접 만들어 모았습니다.`
  const url = `/topic/${t.key}/`
  return { title, description, alternates: { canonical: url }, openGraph: { ...OG_BASE, url, title, description } }
}

export default async function TopicPage({ params }: { params: Promise<{ key: string }> }) {
  const t = find((await params).key)
  const list = topicGuides(t)
  const ld = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: t.title,
    numberOfItems: list.length,
    itemListElement: list.map((g, i) => ({ '@type': 'ListItem', position: i + 1, name: g.name, url: `${CANONICAL_URL}/guide/${g.key}/` })),
  }
  return (
    <div className="relative min-h-screen pt-20 md:pt-24 pb-16">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, '\\u003c') }} />
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <h1 className="text-2xl md:text-4xl font-extrabold tracking-tight text-fg">{t.h1} {list.length}곳</h1>
        <p className="mt-3 max-w-3xl text-base md:text-lg leading-relaxed text-muted-fg">
          {t.lead} 전북 초등교사 발주자 쌤이 직접 만들었고, 최근에 고친 것부터 보입니다.
        </p>
        <ul className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((g) => <li key={g.key}><GuideCard g={g} /></li>)}
        </ul>
        <nav aria-label="다른 갈래" className="mt-12">
          <h2 className="text-xl font-bold text-fg">다른 갈래</h2>
          <ul className="mt-3 flex flex-wrap gap-2">
            {TOPICS.filter((o) => o.key !== t.key).map((o) => (
              <li key={o.key}><Link href={`/topic/${o.key}/`} className="inline-flex min-h-11 items-center rounded-full border border-line px-4 text-sm font-semibold text-fg hover:border-primary-500/60">{o.h1}</Link></li>
            ))}
          </ul>
        </nav>
      </div>
    </div>
  )
}
