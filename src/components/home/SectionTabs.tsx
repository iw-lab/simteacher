import Link from 'next/link'
import { OwnerNovelTab } from '@/components/home/OwnerNovelTab'
import { previewSites } from '@/data/preview'
import { learningSites, teacherTools } from '@/data/projects'
import { classToolSites, gameSites } from '@/lib/catalog'

// 교실 놀이 | 수업 보조 도구 | 선생님 도구 | 출시 전(2026-11-24 — 정식으로 올리기 전에 먼저 써 보는 칸 · data/preview.ts) — 네 갈래(2026-10-24 «수업도구는 게임 사이트 옆으로» · 2026-11-04 «수업 보조 도구 오른쪽에 선생님 도구 탭 · 선생님 책상 프로그램을 그쪽으로»).
// 홈·/tools·/teacher 맨 위에 같은 모양으로.
export const GAME_COUNT = gameSites(learningSites).length
export const TOOL_COUNT = classToolSites(learningSites).length
export const TEACHER_COUNT = teacherTools.length
export const PREVIEW_COUNT = previewSites.length

type TabKey = 'games' | 'tools' | 'teacher' | 'preview'

export function SectionTabs({ active }: { active: TabKey }) {
  const tab = (key: TabKey, href: string, label: string, n: number) => (
    <Link
      href={href}
      aria-current={active === key ? 'page' : undefined}
      data-testid={`tab-${key}`}
      className={`inline-flex items-center whitespace-nowrap min-h-11 px-1.5 min-[360px]:px-2 sm:px-4 rounded-full text-[13px] sm:text-[15px] font-bold transition-colors ${
        active === key
          ? 'bg-primary-500/15 text-primary-700 dark:text-primary-200 border border-primary-500/60'
          : 'text-muted-fg hover:text-fg border border-transparent hover:border-line'
      }`}
    >
      {label}
      <span className="hidden sm:inline ml-1.5 text-xs font-semibold opacity-70 tabular-nums">{n}</span>
    </Link>
  )
  return (
    <>
      <nav aria-label="교실 놀이·수업 보조 도구·선생님 도구·출시 전" className="inline-flex flex-nowrap max-w-full items-center gap-0.5 sm:gap-1 p-1 rounded-full bg-card border border-line">
        {tab('games', '/', '교실 놀이', GAME_COUNT)}
        {tab('tools', '/tools/', '수업 보조 도구', TOOL_COUNT)}
        {tab('teacher', '/teacher/', '선생님 도구', TEACHER_COUNT)}
        {tab('preview', '/preview/', '출시 전', PREVIEW_COUNT)}
      </nav>
      {/* 탭 줄 밖(옆) — 폰에서 네 탭이 이미 한 줄에 꽉 차서 안에 넣으면 넘친다 */}
      <OwnerNovelTab />
    </>
  )
}
