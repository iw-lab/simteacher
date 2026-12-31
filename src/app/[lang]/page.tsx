import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import Link from 'next/link'
import { GLOBAL_LANGS, LANG_LABEL, UI, globalCards, languageAlternates, type GlobalLang } from '@/data/global'
import { OG_BASE } from '@/lib/siteMeta'
import { IS_SEARCH_SITE } from '@/lib/siteUrl'

// 해외 언어 페이지 — 정적 export 라 언어 5개만 굽는다(그 밖의 길은 404). 데이터·근거 = src/data/global.ts
export const dynamicParams = false
export function generateStaticParams() {
  return GLOBAL_LANGS.map((lang) => ({ lang }))
}

const OG_LOCALE: Record<GlobalLang, string> = { en: 'en_US', ja: 'ja_JP', es: 'es_ES', zh: 'zh_CN', vi: 'vi_VN' }

function pick(lang: string): GlobalLang {
  if (!(GLOBAL_LANGS as readonly string[]).includes(lang)) notFound()
  return lang as GlobalLang
}

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const lang = pick((await params).lang)
  const ui = UI[lang]
  return {
    title: { absolute: `${ui.title} | Sunhaeng-ssam` },
    description: ui.description,
    // hreflang 은 검색 대표 주소 빌드에만 — canonical 이 딴 주소인 페이지에 붙이면 구글이 무시한다
    alternates: { canonical: `/${lang}/`, ...(IS_SEARCH_SITE ? { languages: languageAlternates() } : {}) },
    openGraph: { ...OG_BASE, locale: OG_LOCALE[lang], url: `/${lang}/`, siteName: 'Sunhaeng-ssam', title: ui.title, description: ui.description },
  }
}

export default async function GlobalHome({ params }: { params: Promise<{ lang: string }> }) {
  const lang = pick((await params).lang)
  const ui = UI[lang]
  const cards = globalCards(lang)
  const ld = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: ui.h1,
    inLanguage: lang,
    itemListElement: cards.map((c, i) => ({ '@type': 'ListItem', position: i + 1, name: c.name, url: c.url })),
  }
  return (
    <div className="relative min-h-screen pt-20 md:pt-24 pb-12 [word-break:normal] [overflow-wrap:anywhere]" lang={lang}>
      {/* 뿌리 레이아웃은 lang="ko" 하나 — 이 페이지 언어를 문서에 알린다(화면 읽기·번역기) */}
      <script dangerouslySetInnerHTML={{ __html: `document.documentElement.lang=${JSON.stringify(lang)}` }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }} />
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <nav aria-label="Language" className="mb-6 flex flex-wrap gap-2 text-sm">
          {GLOBAL_LANGS.map((l) => (
            <Link key={l} href={`/${l}/`} hrefLang={l} aria-current={l === lang ? 'page' : undefined}
              className={`rounded-full border border-line px-3 py-1 ${l === lang ? 'bg-primary-500 text-white font-bold' : 'text-muted-fg hover:text-fg'}`}>
              {LANG_LABEL[l]}
            </Link>
          ))}
          <Link href="/" hrefLang="ko" className="rounded-full border border-line px-3 py-1 text-muted-fg hover:text-fg">{ui.korean}</Link>
        </nav>
        <h1 className="text-2xl md:text-4xl font-bold text-fg">{ui.h1}</h1>
        <p className="mt-3 text-base md:text-lg text-muted-fg max-w-3xl">{ui.lead}</p>
        <p className="mt-2 text-sm text-muted-fg max-w-3xl">ℹ️ {ui.note}</p>
        <ul className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {cards.map((c) => (
            <li key={c.slug}>
              <a href={c.url} target="_blank" rel="noopener noreferrer"
                className="group block h-full overflow-hidden rounded-2xl border border-line bg-card hover:border-fg/40 transition">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={c.thumb} alt={c.name} loading="lazy" className="aspect-[16/10] w-full object-cover" />
                <div className="p-4">
                  <h2 className="text-lg font-bold text-fg">{c.name}</h2>
                  <p className="mt-1 text-sm text-muted-fg">{c.line}</p>
                  <span className="mt-3 inline-block rounded-full bg-primary-500 px-4 py-1.5 text-sm font-bold text-white group-hover:opacity-90">▶ {ui.play}</span>
                </div>
              </a>
            </li>
          ))}
        </ul>
        <p className="mt-10 text-sm text-muted-fg">{ui.madeBy}</p>
      </div>
    </div>
  )
}
