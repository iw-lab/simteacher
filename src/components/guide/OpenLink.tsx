'use client'

import { recordClick } from '@/lib/community'

/** 소개 쪽의 «사이트 열기» — 홈 카드와 같은 셈(누적 조회수·최근 실행)을 탄다 */
export function OpenLink({ slug, name, href, className, children }: { slug: string; name: string; href: string; className?: string; children: React.ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" onClick={() => recordClick(slug, name)} className={className}>
      {children}
    </a>
  )
}
