import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import Link from 'next/link'
import { ChevronRight, Download, ExternalLink } from 'lucide-react'
import { GUIDES, guideByKey, guideDescription, guideTitle, relatedGuides } from '@/lib/guide'
import { topicsOf } from '@/lib/topics'
import { CANONICAL_URL } from '@/lib/siteUrl'
import { OG_BASE } from '@/lib/siteMeta'
import { MathText } from '@/components/ui/MathText'
import { GuideCard } from '@/components/guide/GuideCard'
import { OpenLink } from '@/components/guide/OpenLink'
import { FromSheet } from '@/components/guide/FromSheet'

// 놀이·도구 하나하나의 소개 — 정적 export 라 목록에 있는 것만 굽는다. 자료 = src/lib/guide.ts
export const dynamicParams = false
export function generateStaticParams() {
  return GUIDES.map((g) => ({ slug: g.key }))
}

const find = (key: string) => guideByKey(key) ?? notFound()

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const g = find((await params).slug)
  const title = guideTitle(g)
  const description = guideDescription(g)
  const url = `/guide/${g.key}/`
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: { ...OG_BASE, url, title, description, images: [{ url: g.image, alt: `${g.name} 화면` }] },
  }
}

export default async function GuidePage({ params }: { params: Promise<{ slug: string }> }) {
  const g = find((await params).slug)
  const topics = topicsOf(g)
  const related = relatedGuides(g)
  const isTool = g.kind === 'tool'
  const up = topics[0]
    ? { href: `/topic/${topics[0].key}/`, label: topics[0].h1 }
    : isTool ? { href: '/teacher/', label: '선생님 도구' } : { href: '/', label: '교실 놀이' }
  const here = `${CANONICAL_URL}/guide/${g.key}/`
  const ld = [
    {
      '@context': 'https://schema.org',
      '@type': isTool ? 'SoftwareApplication' : ['WebApplication', 'LearningResource'],
      name: g.name,
      description: g.description,
      url: here,
      image: `${CANONICAL_URL}${g.image}`,
      inLanguage: 'ko',
      applicationCategory: 'EducationalApplication',
      ...(isTool ? {} : { operatingSystem: 'Web', educationalLevel: g.target, ...(g.subjects.length ? { about: g.subjects } : {}) }),
      ...(g.free ? { isAccessibleForFree: true } : {}),
      ...(g.date ? { dateModified: g.date } : {}),
      author: { '@type': 'Person', name: '발주자 쌤', jobTitle: '초등학교 교사', url: `${CANONICAL_URL}/about/` },
    },
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: '선행쌤', item: `${CANONICAL_URL}/` },
        ...(up.href === '/' ? [] : [{ '@type': 'ListItem', position: 2, name: up.label, item: `${CANONICAL_URL}${up.href}` }]),
        { '@type': 'ListItem', position: up.href === '/' ? 2 : 3, name: g.name, item: here },
      ],
    },
  ]
  const facts: [string, string][] = [
    ['대상', g.target],
    ...(g.subjects.length ? [['과목', g.subjects.join(' · ')] as [string, string]] : []),
    ['갈래', g.what],
    ...(g.free ? [['비용', '무료'] as [string, string]] : []),
    ...(g.noSignup ? [['가입', '가입 없이 바로 씁니다'] as [string, string]] : []),
    ...(g.date ? [['마지막으로 고친 날', g.date] as [string, string]] : []),
  ]
  return (
    <div className="relative min-h-screen pt-20 md:pt-24 pb-16">
      {/* </script> 가 글에 섞여도 태그가 닫히지 않게 */}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, '\\u003c') }} />
      <FromSheet id={g.key} />
      <article className="mx-auto max-w-4xl px-4 sm:px-6">
        <nav aria-label="지금 있는 곳" className="mb-6 flex flex-wrap items-center gap-1 text-sm text-muted-fg">
          <Link href="/" className="hover:text-fg hover:underline">선행쌤</Link>
          <ChevronRight className="h-4 w-4" aria-hidden />
          {up.href === '/' ? null : (
            <>
              <Link href={up.href} className="hover:text-fg hover:underline">{up.label}</Link>
              <ChevronRight className="h-4 w-4" aria-hidden />
            </>
          )}
          <span aria-current="page" className="text-fg">{g.name}</span>
        </nav>

        <h1 className="text-2xl md:text-4xl font-extrabold tracking-tight text-fg">{g.name}</h1>
        <p className="mt-3 text-lg leading-relaxed text-secondary-700 dark:text-secondary-300"><MathText text={g.tagline} /></p>

        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={g.image} alt={`${g.name} 화면`} width={1200} height={750} className="mt-6 aspect-[8/5] w-full rounded-3xl border border-line object-cover object-top" />

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <OpenLink slug={g.slug} name={g.name} href={g.url} className="inline-flex min-h-12 items-center rounded-full bg-primary-500 px-6 text-base font-bold text-white hover:opacity-90">
            {isTool ? <Download className="mr-2 h-5 w-5" aria-hidden /> : <ExternalLink className="mr-2 h-5 w-5" aria-hidden />}
            {g.urlLabel}
          </OpenLink>
          {g.altUrl ? (
            <OpenLink slug={g.slug} name={g.name} href={g.altUrl} className="inline-flex min-h-12 items-center rounded-full border border-line px-6 text-base font-bold text-fg hover:border-primary-500/60">
              {g.altLabel ?? '웹에서 열기'}
            </OpenLink>
          ) : null}
        </div>

        <dl className="mt-8 grid grid-cols-1 gap-x-8 gap-y-3 rounded-2xl border border-line bg-card p-5 sm:grid-cols-2">
          {facts.map(([k, v]) => (
            <div key={k} className="flex gap-3 text-[15px]">
              <dt className="shrink-0 font-bold text-fg">{k}</dt>
              <dd className="text-muted-fg">{v}</dd>
            </div>
          ))}
        </dl>

        <section className="mt-10">
          <h2 className="text-xl font-bold text-fg">{isTool ? '어떤 프로그램인가요' : '어떤 곳인가요'}</h2>
          <p className="mt-3 text-base leading-relaxed text-fg/90"><MathText text={g.description} /></p>
        </section>

        <section className="mt-10">
          <h2 className="text-xl font-bold text-fg">들어 있는 것</h2>
          <ul className="mt-3 space-y-2">
            {g.features.map((f) => (
              <li key={f} className="flex items-start text-base leading-relaxed text-fg/90">
                <span className="mr-3 mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary-500" aria-hidden />
                <span><MathText text={f} /></span>
              </li>
            ))}
          </ul>
        </section>

        {topics.length ? (
          <section className="mt-10">
            <h2 className="text-xl font-bold text-fg">더 모아 보기</h2>
            <ul className="mt-3 flex flex-wrap gap-2">
              {topics.map((t) => (
                <li key={t.key}><Link href={`/topic/${t.key}/`} className="inline-flex min-h-11 items-center rounded-full border border-line px-4 text-sm font-semibold text-fg hover:border-primary-500/60">{t.h1}</Link></li>
              ))}
            </ul>
          </section>
        ) : null}

        {related.length ? (
          <section className="mt-12">
            <h2 className="text-xl font-bold text-fg">{isTool ? '다른 선생님 프로그램' : '비슷한 곳'}</h2>
            <ul className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {related.map((r) => <li key={r.key}><GuideCard g={r} /></li>)}
            </ul>
          </section>
        ) : null}

        <p className="mt-12 text-sm text-muted-fg">
          만든 사람: <Link href="/about/" className="underline hover:text-fg">전북 초등교사 발주자 쌤</Link> · 이상한 곳이 있으면 <Link href="/contact/" className="underline hover:text-fg">문의</Link>로 알려 주세요.
        </p>
      </article>
    </div>
  )
}
