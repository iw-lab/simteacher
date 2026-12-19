import type { MetadataRoute } from 'next'
import { getAllPosts } from '@/lib/blog'
import { SITE_URL, IS_MAIN_SITE } from '@/lib/siteUrl'
import { GLOBAL_LANGS } from '@/data/global'

export const dynamic = 'force-static'

// 블로그 글도 넣는다 — 빠지면 검색 엔진이 링크를 따라 올 때까지 글을 모른다(2026-10-24)
export default function sitemap(): MetadataRoute.Sitemap {
  // 두 문은 홈 하나만(하위 페이지는 noindex) — 🔒 tools/check-two-doors.mjs
  if (!IS_MAIN_SITE) return [{ url: `${SITE_URL}/`, changeFrequency: 'weekly', priority: 1 }]
  const pages = ['', 'tools/', 'teacher/', 'library/', 'music/', 'portfolio/', 'blog/', 'about/', 'contact/', 'ranks/', 'morning/'].map((p) => ({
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
  return [...pages, ...langs, ...posts]
}
