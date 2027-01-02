'use client'

// 주인 — 올라온 부탁 전체(기다리는 것 먼저)와 상태 단추. 주인으로 로그인된 동안만 그려진다.
// 권한은 화면이 아니라 규칙(firestore.rules wishes update = isOwner())이 정한다.
import { useCallback, useEffect, useState } from 'react'
import { learningSites } from '@/data/projects'
import { isOwnerSignedIn, onAuthChange } from '@/lib/firebase'
import { cn } from '@/lib/utils'
import { GRADE_LABEL, STATUS_LABEL, WishWriteError, fetchAllWishes, setWishStatus, type Wish, type WishStatus } from '@/lib/wish'

const SITES = [...learningSites].sort((a, b) => a.name.localeCompare(b.name, 'ko'))

export function WishAdmin() {
  const [owner, setOwner] = useState(false)
  const [list, setList] = useState<Wish[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)

  useEffect(() => {
    const sync = () => setOwner(isOwnerSignedIn())
    const off = onAuthChange(sync)
    sync()
    return off
  }, [])

  const reload = useCallback(async () => {
    try {
      setList(await fetchAllWishes())
      setError(null)
    } catch {
      setError('부탁을 불러오지 못했어요.')
    }
  }, [])

  useEffect(() => {
    if (owner) void reload()
  }, [owner, reload])

  async function change(w: Wish, next: WishStatus, slug?: string) {
    if (busy) return
    setBusy(w.id)
    setError(null)
    try {
      await setWishStatus(w, next, slug)
    } catch (e) {
      setError(
        e instanceof WishWriteError && e.kind === 'stale'
          ? '그사이 바뀌었어요. 목록을 다시 불러왔어요.'
          : e instanceof Error && e.message
            ? `바꾸지 못했어요: ${e.message}`
            : '바꾸지 못했어요.',
      )
    } finally {
      await reload()
      setBusy(null)
    }
  }

  if (!owner) return null

  return (
    <section data-testid="wish-admin" className="space-y-3 rounded-lg border border-line p-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-base font-bold text-fg">놀이 부탁</h2>
        <button
          type="button"
          onClick={() => void reload()}
          className="min-h-11 rounded-lg px-3 text-sm font-semibold text-fg hover:bg-muted"
        >
          다시 불러오기
        </button>
      </div>
      {error && <p className="text-sm text-red-700 dark:text-red-300">{error}</p>}
      {list === null && !error && <p className="text-sm text-muted-fg">불러오는 중이에요.</p>}
      {list && list.length === 0 && <p className="text-sm text-muted-fg">올라온 부탁이 없어요.</p>}
      {list && list.length > 0 && (
        <ul className="space-y-2">
          {list.map((w) => (
            <WishRow key={w.id} wish={w} busy={busy === w.id} onChange={(next, slug) => change(w, next, slug)} />
          ))}
        </ul>
      )}
    </section>
  )
}

function WishRow({ wish, busy, onChange }: { wish: Wish; busy: boolean; onChange: (next: WishStatus, slug?: string) => void }) {
  const [slug, setSlug] = useState(wish.slug ?? '')
  const btn = (on: boolean) =>
    cn(
      'min-h-11 rounded-lg border px-3 text-sm font-semibold disabled:opacity-50',
      on ? 'border-orange-700 bg-orange-700 text-white' : 'border-line bg-card text-fg hover:bg-muted',
    )
  return (
    <li data-testid="wish-row" data-status={wish.status} className="space-y-2 rounded-lg border border-line bg-card p-3">
      <div className="flex flex-wrap items-baseline gap-x-2">
        <span className="rounded bg-muted px-1.5 text-xs font-semibold text-fg">{STATUS_LABEL[wish.status]}</span>
        <span className="break-words font-semibold text-fg">{wish.what}</span>
        <span className="text-xs text-muted-fg">
          {GRADE_LABEL[wish.grade]} · 나도 {wish.needs}
          {wish.at ? ` · ${new Date(wish.at).toLocaleDateString('ko-KR')}` : ''}
        </span>
      </div>
      {wish.when && <p className="break-words text-sm text-muted-fg">{wish.when}</p>}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          data-testid="wish-show"
          disabled={busy || wish.status === 'show'}
          onClick={() => onChange('show')}
          className={btn(wish.status === 'show')}
        >
          보이기
        </button>
        <button
          type="button"
          data-testid="wish-hide"
          disabled={busy || wish.status === 'hide'}
          onClick={() => onChange('hide')}
          className={btn(wish.status === 'hide')}
        >
          안 보이기
        </button>
        <button
          type="button"
          data-testid="wish-making"
          disabled={busy || wish.status === 'making'}
          onClick={() => onChange('making')}
          className={btn(wish.status === 'making')}
        >
          만드는 중
        </button>
        <label className="sr-only" htmlFor={`wish-slug-${wish.id}`}>
          나온 놀이
        </label>
        <select
          id={`wish-slug-${wish.id}`}
          value={slug}
          onChange={(e) => setSlug(e.target.value)}
          className="min-h-11 max-w-full rounded-lg border border-line bg-card px-2 text-sm text-fg"
        >
          <option value="">놀이 고르기</option>
          {SITES.map((s) => (
            <option key={s.slug} value={s.slug}>
              {s.name}
            </option>
          ))}
        </select>
        <button
          type="button"
          data-testid="wish-done"
          disabled={busy || !slug || (wish.status === 'done' && wish.slug === slug)}
          onClick={() => onChange('done', slug)}
          className={btn(wish.status === 'done')}
        >
          나왔어요
        </button>
      </div>
    </li>
  )
}
