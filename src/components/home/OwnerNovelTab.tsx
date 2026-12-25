'use client'

/**
 * 선택형 소설 탭 — 주인(심쌤)으로 로그인한 화면에만 뜬다.
 * 2026-12-25 사용자 «일단 이 사이트 선행쌤에서 관리자로 로그인했을때 보이게 해줘 전체다».
 * 106권 가운데 36권은 초등생에게 안 맞는다(분기점소설 docs/age/grades.json) → 정식 목록·출시 전·찾기 칸에는 넣지 않는다.
 * 로그인 전에는 HTML 에 한 글자도 안 나간다. 🔒 tests/owner-novel-tab.test.ts
 */
import { useEffect, useState } from 'react'
import { BookOpen } from 'lucide-react'
import { isOwnerSignedIn, onAuthChange } from '@/lib/firebase'

export const NOVEL_URL = 'https://branch-novel.pages.dev/?via=ssam'

export function NovelTabLink({ owner }: { owner: boolean }) {
  if (!owner) return null
  return (
    <a
      href={NOVEL_URL}
      target="_blank"
      rel="noopener"
      data-testid="tab-owner-novel"
      className="inline-flex items-center gap-1.5 whitespace-nowrap min-h-11 px-4 rounded-full border border-line bg-card text-[13px] sm:text-[15px] font-bold text-muted-fg hover:text-fg transition-colors"
    >
      <BookOpen className="w-4 h-4" aria-hidden />
      선택형 소설
      <span className="text-xs font-semibold opacity-70">관리자만</span>
    </a>
  )
}

export function OwnerNovelTab() {
  const [owner, setOwner] = useState(false)
  useEffect(() => {
    const sync = () => setOwner(isOwnerSignedIn())
    const off = onAuthChange(sync)
    sync()
    return off
  }, [])
  return <NovelTabLink owner={owner} />
}
