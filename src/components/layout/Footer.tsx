import Link from 'next/link'
import { GLOBAL_LANGS, LANG_LABEL } from '@/data/global'
import { Github, Mail } from 'lucide-react'
import { siteConfig } from '@/data/siteConfig'
import { TOPICS } from '@/lib/topics'

export function Footer() {
  const currentYear = new Date().getFullYear()

  return (
    <footer className="border-t border-line bg-card">
      <div className="max-w-[1800px] mx-auto px-4 sm:px-6 lg:px-10 py-12">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
          {/* Brand */}
          <div className="md:col-span-2">
            <Link href="/" className="flex items-center space-x-2 mb-4">
              <span className="text-2xl font-extrabold tracking-tight">
                <span className="gradient-text">선행</span>
                <span className="text-fg">쌤</span>
              </span>
            </Link>
            <p className="text-muted-fg mb-4 max-w-md leading-relaxed">
              선행쌤(선행샘) — 쉬는 시간·자투리 시간에 교실에서 쓰는 학습 놀이·수업 보조 도구·선생님 프로그램 모음.
              <br />
              만든 사람: 전북 초등교사 발주자 쌤
            </p>
            {/* Social Links */}
            <div className="flex space-x-4">
              {siteConfig.links.github && (
                <a
                  href={siteConfig.links.github}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-muted-fg hover:text-primary-500 dark:hover:text-primary-300 transition-colors"
                  aria-label="GitHub"
                >
                  <Github className="w-5 h-5" />
                </a>
              )}
              {siteConfig.links.email && (
                <a
                  href={`mailto:${siteConfig.links.email}`}
                  className="text-muted-fg hover:text-primary-500 dark:hover:text-primary-300 transition-colors"
                  aria-label="Email"
                >
                  <Mail className="w-5 h-5" />
                </a>
              )}
            </div>
          </div>

          {/* Quick Links */}
          <div>
            <h3 className="text-sm font-semibold text-fg uppercase tracking-wider mb-4">
              바로가기
            </h3>
            <ul className="space-y-3">
              <li>
                <Link
                  href="/about"
                  className="text-muted-fg hover:text-primary-500 dark:hover:text-primary-300 transition-colors"
                >
                  소개
                </Link>
              </li>
              <li>
                <Link
                  href="/portfolio"
                  className="text-muted-fg hover:text-primary-500 dark:hover:text-primary-300 transition-colors"
                >
                  포트폴리오
                </Link>
              </li>
              <li>
                <Link
                  href="/blog"
                  className="text-muted-fg hover:text-primary-500 dark:hover:text-primary-300 transition-colors"
                >
                  블로그
                </Link>
              </li>
            </ul>
          </div>

          {/* Contact */}
          <div>
            <h3 className="text-sm font-semibold text-fg uppercase tracking-wider mb-4">
              문의
            </h3>
            <ul className="space-y-3 text-muted-fg">
              <li>
                <Link
                  href="/contact"
                  className="hover:text-primary-500 dark:hover:text-primary-300 transition-colors"
                >
                  문의하기
                </Link>
              </li>
              <li>
                <a
                  href={`mailto:${siteConfig.links.email}`}
                  className="hover:text-primary-500 dark:hover:text-primary-300 transition-colors"
                >
                  {siteConfig.links.email}
                </a>
              </li>
            </ul>
          </div>
        </div>

        {/* Copyright */}
        <div className="mt-12 pt-8 border-t border-line">
          <div className="flex flex-col items-center gap-3">
            {/* 과목·종류별 모아 보기 — 검색엔진과 AI 가 링크를 따라 소개 쪽까지 닿게(2026-12-31 · src/lib/topics.ts) */}
            <nav aria-label="과목·종류별 모아 보기" className="flex flex-wrap justify-center gap-x-4 gap-y-0 text-sm text-muted-fg">
              {TOPICS.map((t) => (
                <Link key={t.key} href={`/topic/${t.key}/`} className="inline-flex min-h-9 items-center hover:text-fg hover:underline">{t.h1}</Link>
              ))}
            </nav>
            {/* 해외 언어판 길 — 검색엔진이 링크로도 찾게(2026-12-19 · src/data/global.ts) */}
            <nav aria-label="Languages" className="flex flex-wrap justify-center gap-x-3 gap-y-1 text-xs text-muted-fg">
              {GLOBAL_LANGS.map((l) => (
                <Link key={l} href={`/${l}/`} hrefLang={l} className="hover:text-fg hover:underline">{LANG_LABEL[l]}</Link>
              ))}
            </nav>
            <p className="text-center text-muted-fg text-sm">
              © {currentYear} 선행쌤. All rights reserved.
            </p>
          </div>
        </div>
      </div>
    </footer>
  )
}
