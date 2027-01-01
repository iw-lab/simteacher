import type { MetadataRoute } from 'next'
import { getAllPosts } from '@/lib/blog'
import { SITE_URL, IS_SEARCH_SITE } from '@/lib/siteUrl'
import { GUIDES } from '@/lib/guide'
import { TOPICS } from '@/lib/topics'
import { GLOBAL_LANGS } from '@/data/global'

export const dynamic = 'force-static'

// 블로그 글도 넣는다 — 빠지면 검색 엔진이 링크를 따라 올 때까지 글을 모른다(2026-10-24)
export default function sitemap(): MetadataRoute.Sitemap {
  // 검색 대표 주소(web.app)만 전부 싣는다. .kr·.com 은 홈 하나만 — 🔒 tools/check-two-doors.mjs
  if (!IS_SEARCH_SITE) return [{ url: `${SITE_URL}/`, changeFrequency: 'weekly', priority: 1 }]
  const pages = ['', 'tools/', 'teacher/', 'library/', 'music/', 'portfolio/', 'blog/', 'about/', 'contact/', 'ranks/', 'morning/', 'first-week/'].map((p) => ({
    url: `${SITE_URL}/${p}`,
    changeFrequency: 'weekly' as const,
    priority: p === '' ? 1 : 0.7,
  }))
  const posts = getAllPosts().map((p) => ({
    url: `${SITE_URL}/blog/${p.slug}/`,
    changeFrequency: 'monthly' as const,
    priority: 0.5,
  }))
  // 해외 언어판(2026-12-19) — src/data/global.ts
  const langs = GLOBAL_LANGS.map((l) => ({ url: `${SITE_URL}/${l}/`, changeFrequency: 'weekly' as const, priority: 0.8 }))
  // 하나하나 소개(/guide/)와 모아 보기(/topic/) — 2026-12-31. lastModified 는 실제로 고친 날만 적는다
  const topics = TOPICS.map((t) => ({ url: `${SITE_URL}/topic/${t.key}/`, changeFrequency: 'weekly' as const, priority: 0.8 }))
  const guides = GUIDES.map((g) => ({ url: `${SITE_URL}/guide/${g.key}/`, ...(g.date ? { lastModified: g.date } : {}), changeFrequency: 'monthly' as const, priority: 0.6 }))
  return [...pages, ...langs, ...topics, ...guides, ...posts]
}
