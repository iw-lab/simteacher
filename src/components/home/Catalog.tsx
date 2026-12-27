'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { ArrowRight, ChevronDown, Lock, Search, X } from 'lucide-react'
import { Badge } from '@/components/ui/Badge'
import { fetchRecentCountsOnce, fetchTotalCountsOnce } from '@/lib/community'
import { freshKind, shelfOrder } from '@/lib/ranking'
import { gameSites, searchAll, GAME_KINDS, GAME_SUBJECTS } from '@/lib/catalog'
import { setHomeQuery, useHomeQuery } from '@/lib/home-search'
import { SEARCH_ALL } from '@/components/home/HomeSearch'
import { SiteCard, ToolCard } from '@/components/home/Cards'
import {
  learningSites,
  type LearningSite,
  type SiteTag,
} from '@/data/projects'

// 게임 쪽 목록 — 도구뿐인 곳(뽑기ON 등)과 선생님 책상 프로그램은 /tools 로 갔다(2026-10-24)
const GAMES = gameSites(learningSites)

/** 과목 하나·종류 하나를 고르면 둘 다 붙은 사이트만(고르지 않은 줄은 통과) */
function pick(list: LearningSite[], subject: SiteTag | '', kind: SiteTag | '') {
  return list.filter(
    (s) =>
      (!subject || s.tags.includes(subject)) && (!kind || s.tags.includes(kind))
  )
}

function ChipRow({
  label,
  allLabel,
  options,
  value,
  onChange,
  pool,
}: {
  label: string
  allLabel: string
  options: readonly SiteTag[]
  value: SiteTag | ''
  onChange: (v: SiteTag | '') => void
  pool: LearningSite[]
}) {
  // 사이트가 0개인 칸은 숨긴다(눌러도 빈 화면 금지). 숫자는 «다른 줄에서 고른 것» 기준.
  const counts = options
    .map((o) => [o, pool.filter((s) => s.tags.includes(o)).length] as const)
    .filter(([o, n]) => n > 0 || o === value)
  const chip = (key: string, text: string, n: number, active: boolean, onClick: () => void) => (
    <button
      key={key}
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`shrink-0 whitespace-nowrap px-3 py-1.5 rounded-full text-[13px] font-semibold transition-all duration-200 border ${
        active
          ? 'border-primary-500/60 bg-primary-500/15 text-primary-700 dark:text-primary-200'
          : 'border-line bg-card text-muted-fg hover:text-fg hover:border-primary-500/40'
      }`}
    >
      {text}
      <span className="ml-1.5 text-xs opacity-70">{n}</span>
    </button>
  )
  return (
    <div className="flex items-start gap-3" role="group" aria-label={`${label}로 고르기`}>
      <span className="shrink-0 w-10 pt-1.5 text-sm font-bold text-muted-fg">{label}</span>
      {/* 폰에선 한 줄을 옆으로 밀어 본다 — 칩이 아홉 줄로 접혀 카드가 화면 밖으로 밀렸다(2026-10-21) */}
      <div className="flex gap-2 overflow-x-auto no-scrollbar -mr-4 pr-4 sm:mr-0 sm:pr-0 sm:flex-wrap sm:overflow-visible">
        {chip('_all', allLabel, pool.length, !value, () => onChange(''))}
        {counts.map(([o, n]) =>
          chip(o, o, n, value === o, () => onChange(value === o ? '' : o))
        )}
      </div>
    </div>
  )
}

/** 넓은 화면: 과목·종류를 제목 줄의 «펼침 단추»로(2026-12-09 «상하 여백 줄여 최신 게임 첫 줄이 첫 화면에»).
 *  칩 줄 3~4줄(150px)이 첫 줄을 화면 밖으로 밀었다 · 폰은 지금처럼 한 줄씩 옆으로 미는 칩. 고르면 닫힌다 · 밖을 누르거나 Esc 면 닫힌다. */
function FilterMenu(props: Parameters<typeof ChipRow>[0]) {
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const off = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false) }
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('mousedown', off)
    document.addEventListener('keydown', esc)
    return () => { document.removeEventListener('mousedown', off); document.removeEventListener('keydown', esc) }
  }, [open])
  const { label, value } = props
  return (
    <div ref={box} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        data-testid={`filter-${label}`}
        className={`h-11 inline-flex items-center gap-1.5 px-4 rounded-2xl border text-sm font-semibold whitespace-nowrap transition-colors ${
          value ? 'border-primary-500/60 bg-primary-500/15 text-primary-700 dark:text-primary-200' : 'border-line bg-card text-muted-fg hover:text-fg hover:border-primary-500/40'
        }`}
      >
        {label}: {value || '모두'}
        <ChevronDown className={`w-4 h-4 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div className="absolute z-30 left-0 top-full mt-2 w-[min(560px,80vw)] p-3 rounded-2xl border border-line bg-card shadow-xl">
          <ChipRow {...props} onChange={(v) => { props.onChange(v); setOpen(false) }} />
        </div>
      )}
    </div>
  )
}

export function Catalog() {
  const [subject, setSubject] = useState<SiteTag | ''>('')
  const [kind, setKind] = useState<SiteTag | ''>('')
  const q = useHomeQuery()   // 맨 위 찾기(HomeSearch)와 같은 말
  const setQ = setHomeQuery
  const [totals, setTotals] = useState<Record<string, number> | null>(null)
  // 머리말의 «선행쌤»을 이미 첫 화면에서 누르면 길이 같아 Link 가 아무 일도 안 한다 —
  // 그때 찾는 말·과목·종류를 처음 상태로 되돌린다(2026-10-27 사용자 제보).
  useEffect(() => {
    const reset = () => {
      setSubject('')
      setKind('')
      setHomeQuery('')
    }
    window.addEventListener('ssamzip:home-reset', reset)
    return () => window.removeEventListener('ssamzip:home-reset', reset)
  }, [])
  // 새로 나옴 → 새 소식(48시간 클릭 순) → 나머지. «14일 안»은 지금 시각으로 재므로 화면이 뜬 뒤에 세운다(미리 만든 화면과 어긋나지 않게).
  // 클릭 수를 못 읽어도 새로 나옴은 앞에 온다
  const [shelf, setShelf] = useState<{ counts: Record<string, number>; now: number } | null>(null)
  useEffect(() => {
    let alive = true
    const set = (counts: Record<string, number>) => { if (alive) setShelf({ counts, now: Date.now() }) }
    fetchRecentCountsOnce().then(set).catch(() => set({}))
    return () => { alive = false }
  }, [])
  const all = useMemo(() => (shelf ? { ...SEARCH_ALL, games: shelfOrder(SEARCH_ALL.games, shelf.counts, shelf.now) } : SEARCH_ALL), [shelf])
  useEffect(() => {
    let alive = true
    fetchTotalCountsOnce()
      .then((t) => alive && setTotals(t))
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [])
  const views = (slug: string) => (totals ? totals[slug] ?? 0 : undefined)

  // 새로 나온 곳이 맨 앞, 그다음 새 소식(2026-12-28) — 위 인기 순위와 짝(2026-10-23 사용자). 찾는 말이 있으면 잘 맞는 것이 앞이고,
  // 다른 세 탭(수업 보조 도구·선생님 도구·출시 전)도 같이 뒤진다 — 탭을 옮겨 다니며 찾지 않게(2026-11-30)
  const other = useMemo(() => searchAll(q, all), [q, all])
  const pool = other.games
  const sites = useMemo(() => pick(pool, subject, kind), [pool, subject, kind])
  const otherCount = other.tools.length + other.teacher.length + other.preview.length
  const GRID = 'grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-3 sm:gap-5'
  const otherHead = (testid: string, title: string, n: number, href: string) => (
    <h3 className="mb-4 flex items-baseline gap-2 text-lg md:text-xl font-extrabold tracking-tight text-fg" data-testid={testid}>
      {title} <span className="text-base font-semibold text-muted-fg tabular-nums">{n}</span>
      <Link href={href} className="ml-auto text-sm font-semibold text-muted-fg hover:text-fg">
        탭으로 가기 →
      </Link>
    </h3>
  )

  return (
    <div className="space-y-24">
      {/* ── 학습 사이트 ───────────────────────────────── */}
      <section id="learning-sites" className="scroll-mt-24">
        {/* 제목·찾기 한 줄(2026-12-09 «상하 여백 줄여 최신 게임 첫 줄이 첫 화면에») */}
        <div className="mb-3 md:mb-4 flex flex-col md:flex-row md:items-center gap-3 md:gap-4">
        <h2 className="whitespace-nowrap text-xl md:text-2xl font-extrabold tracking-tight text-fg">
          <span className="gradient-text">교실 놀이·학습 사이트</span> {GAMES.length}개
          <span className="ml-2 text-sm font-medium text-muted-fg">{q.trim() ? `찾은 것 ${sites.length}개` : '새로 나온 것 먼저'}</span>
        </h2>

        <label className="relative block w-full md:w-auto md:flex-1 md:min-w-0 max-w-md">
          <span className="sr-only">놀이·사이트 찾기</span>
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-fg" aria-hidden />
          <input
            type="search"
            data-testid="catalog-search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="놀이·도구 찾기 (예: 축구, 구구단)"
            className="[&::-webkit-search-cancel-button]:hidden w-full h-11 pl-11 pr-11 rounded-2xl border-2 border-primary-500/50 bg-card text-[15px] text-fg placeholder:text-muted-fg focus:outline-none focus:border-primary-500"
          />
          {q && (
            <button
              type="button"
              onClick={() => setQ('')}
              aria-label="찾기 지우기"
              className="absolute right-1 top-1/2 -translate-y-1/2 w-10 h-10 inline-flex items-center justify-center text-muted-fg hover:text-fg"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </label>
        <div className="hidden md:flex items-center gap-2">
          <FilterMenu label="과목" allLabel="모든 과목" options={GAME_SUBJECTS} value={subject} onChange={setSubject} pool={pick(pool, '', kind)} />
          <FilterMenu label="종류" allLabel="모든 종류" options={GAME_KINDS} value={kind} onChange={setKind} pool={pick(pool, subject, '')} />
        </div>
        </div>

        {/* 카테고리 — 폰: 과목·종류 두 줄(킹수학처럼, 한 줄씩 옆으로 민다) · 넓은 화면은 위 제목 줄의 펼침 단추 */}
        <div className="md:hidden space-y-1.5 mb-5">
          <ChipRow
            label="과목"
            allLabel="모든 과목"
            options={GAME_SUBJECTS}
            value={subject}
            onChange={setSubject}
            pool={pick(pool, '', kind)}
          />
          <ChipRow
            label="종류"
            allLabel="모든 종류"
            options={GAME_KINDS}
            value={kind}
            onChange={setKind}
            pool={pick(pool, subject, '')}
          />
        </div>

        {other.instead && (
          <p className="pb-5 text-muted-fg" data-testid="catalog-instead">
            «<b className="text-fg">{q.trim()}</b>» 놀이는 이 목록에 아직 없어요. 대신 다른 운동을 보여 드려요.
          </p>
        )}

        {sites.length === 0 && (
          <p className={`${otherCount ? 'py-6' : 'py-16'} text-center text-muted-fg`} data-testid="catalog-empty">
            {otherCount ? '교실 놀이에는 없어요 — 아래 다른 탭에서 찾았어요.' : '찾는 놀이·사이트가 없어요.'}{' '}
            <button
              type="button"
              onClick={() => { setQ(''); setSubject(''); setKind('') }}
              className="font-semibold text-primary-600 dark:text-primary-300 hover:underline"
            >
              모두 보기
            </button>
          </p>
        )}

        {/* 폰은 두 칸 — 한 칸씩이면 55장이 29,000px 로 늘어났다(2026-10-21 실측) */}
        <div className={GRID}>
          {sites.map((site, i) => (
            <SiteCard key={site.slug} site={site} i={i} views={views(site.slug)} fresh={shelf ? freshKind(site, shelf.now) : null} />
          ))}
        </div>

        {/* ── 다른 탭에서 찾은 것(찾는 말이 있을 때만) ── */}
        {otherCount > 0 && (
          <div className="mt-12 space-y-12" data-testid="catalog-elsewhere">
            {other.tools.length > 0 && (
              <div>
                {otherHead('found-tools', '수업 보조 도구에서 찾음', other.tools.length, '/tools/')}
                <div className={GRID}>
                  {other.tools.map((site, i) => (
                    <SiteCard key={site.slug} site={site} i={i} views={views(site.slug)} />
                  ))}
                </div>
              </div>
            )}
            {other.teacher.length > 0 && (
              <div>
                {otherHead('found-teacher', '선생님 도구에서 찾음', other.teacher.length, '/teacher/')}
                <div className={GRID}>
                  {other.teacher.map((tool) => (
                    <ToolCard key={tool.slug} tool={tool} views={views(tool.slug)} />
                  ))}
                </div>
              </div>
            )}
            {other.preview.length > 0 && (
              <div>
                {otherHead('found-preview', '출시 전에서 찾음', other.preview.length, '/preview/')}
                <div className={GRID}>
                  {other.preview.map((site, i) => (
                    <SiteCard key={site.slug} site={site} i={i} views={views(site.slug)} />
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        <div className="mt-8 text-center">
          <Link
            href="/portfolio"
            className="inline-flex items-center text-sm font-semibold text-muted-fg hover:text-fg transition-colors"
          >
            각 놀이·사이트를 왜, 어떻게 만들었는지 자세히 보기
            <ArrowRight className="ml-1.5 w-4 h-4" />
          </Link>
        </div>
      </section>

      {/* ── 수업 도구는 따로 칸(/tools) · 선생님 책상 프로그램은 /teacher(2026-11-04) ── */}
      <section id="class-tools-link" className="scroll-mt-24">
        <Link
          href="/tools/"
          className="glass rounded-3xl p-6 md:p-8 flex items-center justify-between gap-4 hover:border-primary-500/60 transition-colors"
        >
          <span>
            <span className="block text-xl md:text-2xl font-extrabold tracking-tight text-fg">
              <span className="gradient-text">수업 보조 도구</span>는 따로 모았어요
            </span>
            <span className="mt-1 block text-sm md:text-[15px] text-muted-fg">
              뽑기·투표·타자·수학 교구·계기교육 — 선생님 책상 프로그램은 «선생님 도구» 탭에
            </span>
          </span>
          <ArrowRight className="shrink-0 w-6 h-6 text-primary-600 dark:text-primary-300" />
        </Link>
      </section>

      {/* ── 알찬 ──────────────────────────────────────── */}
      <section id="alchan" className="scroll-mt-24">
        <div className="glass rounded-3xl p-8 md:p-10">
          <div className="flex flex-wrap items-center gap-2 mb-4">
            <Badge variant="primary" size="md">
              학급 경제 플랫폼
            </Badge>
            <Badge variant="outline" size="md">
              실제 학급 운영 중
            </Badge>
          </div>

          <h2 className="text-2xl md:text-3xl font-extrabold tracking-tight text-fg">
            <span className="gradient-text">알찬</span> — 위 교실 놀이·학습 사이트가
            모여 있는 곳
          </h2>
          <p className="mt-4 text-muted-fg leading-relaxed max-w-3xl">
            아이들이 월급을 받고, 세금을 내고, 주식과 부동산에 투자하고, 재판까지
            경험하는 교실 속 경제 세계입니다. 위의 교실 놀이·학습 사이트는 알찬 메뉴에서
            바로 들어가 쓸 수 있게 붙여 두었습니다.
          </p>
          <p className="mt-3 text-sm text-muted-fg">
            <Lock className="inline w-3.5 h-3.5 mr-1 -mt-0.5" />
            학급 전용 서비스로 운영 중이라 링크는 공개하지 않습니다.
          </p>

          <Link
            href="/portfolio"
            className="mt-6 inline-flex items-center text-sm font-semibold text-primary-600 dark:text-primary-300 hover:underline"
          >
            알찬이 어떤 기능을 담고 있는지 보기
            <ArrowRight className="ml-1.5 w-4 h-4" />
          </Link>
        </div>
      </section>
    </div>
  )
}
