'use client'

// /wish/ — 올라온 부탁 모아 보기. 기다리는 부탁(표 많은 순) · 만드는 중 · 나왔어요 · 맨 아래 부탁 칸.
// 읽기는 REST :runQuery 한 번(status 로 거른 질의 · 100개). 쓰기는 «나도 필요해요»뿐 — src/lib/wish.ts
import { useEffect, useMemo, useState } from 'react'
import { learningSites } from '@/data/projects'
import { recordClick } from '@/lib/community'
import { PREVIEW, PREVIEW_NOTE } from '@/lib/preview-mode'
import { GRADE_LABEL, WishWriteError, fetchPublicWishes, groupPublic, markNeeded, pressNeed, readNeeded, type Wish } from '@/lib/wish'
import { WishForm } from './WishForm'

type Load = { state: 'loading' } | { state: 'error' } | { state: 'ok'; list: Wish[] }

export function WishBoard() {
  const [load, setLoad] = useState<Load>({ state: 'loading' })
  const [needed, setNeeded] = useState<string[]>([])
  const [busy, setBusy] = useState<string | null>(null)
  const [note, setNote] = useState<string | null>(null)

  useEffect(() => {
    setNeeded(readNeeded())
    let live = true
    fetchPublicWishes()
      .then((list) => live && setLoad({ state: 'ok', list }))
      .catch(() => live && setLoad({ state: 'error' }))
    return () => {
      live = false
    }
  }, [])

  const groups = useMemo(() => (load.state === 'ok' ? groupPublic(load.list) : null), [load])

  async function need(w: Wish) {
    if (busy || needed.includes(w.id)) return
    if (PREVIEW) {
      setNote(PREVIEW_NOTE)
      return
    }
    setBusy(w.id)
    setNote(null)
    try {
      await pressNeed(w.id)
      bump(w.id)
      setNeeded(markNeeded(w.id))
    } catch (e) {
      // 이미 누른 기기(저장소를 비웠어도 표는 남아 있다) — 눌린 모양으로만 바꾼다
      if (e instanceof WishWriteError && e.kind !== 'network') setNeeded(markNeeded(w.id))
      else setNote('지금은 누르지 못했어요. 잠시 뒤에 다시 눌러 주세요.')
    } finally {
      setBusy(null)
    }
  }

  function bump(id: string) {
    setLoad((l) =>
      l.state === 'ok'
        ? {
            state: 'ok',
            list: l.list.map((x) => (x.id === id ? { ...x, needs: x.needs + 1 } : x)),
          }
        : l,
    )
  }

  const empty = groups && !groups.waiting.length && !groups.making.length && !groups.done.length

  return (
    <div className="space-y-8">
      {load.state === 'loading' && <p className="text-sm text-muted-fg">불러오는 중이에요.</p>}
      {load.state === 'error' && <p className="text-sm font-semibold text-fg">지금은 부탁을 불러오지 못했어요.</p>}
      {empty && <p className="text-sm font-semibold text-fg">아직 올라온 부탁이 없어요.</p>}
      {note && (
        <p role="alert" className="text-sm font-semibold text-red-700 dark:text-red-300">
          {note}
        </p>
      )}

      {groups && groups.waiting.length > 0 && (
        <Section title="기다리는 부탁">
          {groups.waiting.map((w) => (
            <WishCard key={w.id} wish={w}>
              <NeedButton wish={w} pressed={needed.includes(w.id)} busy={busy === w.id} onPress={() => need(w)} />
            </WishCard>
          ))}
        </Section>
      )}

      {groups && groups.making.length > 0 && (
        <Section title="만드는 중">
          {groups.making.map((w) => (
            <WishCard key={w.id} wish={w}>
              <NeedButton wish={w} pressed={needed.includes(w.id)} busy={busy === w.id} onPress={() => need(w)} />
            </WishCard>
          ))}
        </Section>
      )}

      {groups && groups.done.length > 0 && (
        <Section title="나왔어요">
          {groups.done.map((w) => (
            <WishCard key={w.id} wish={w}>
              <DoneLink slug={w.slug} />
            </WishCard>
          ))}
        </Section>
      )}

      <WishForm />
    </div>
  )
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-3">
      <h2 className="text-lg font-bold text-fg">{title}</h2>
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{children}</ul>
    </section>
  )
}

function WishCard({ wish, children }: { wish: Wish; children: React.ReactNode }) {
  return (
    <li className="flex min-w-0 flex-col gap-2 rounded-2xl border border-line bg-card p-4">
      <p className="break-words text-base font-bold text-fg">{wish.what}</p>
      {wish.when && <p className="break-words text-sm text-muted-fg">{wish.when}</p>}
      <p className="text-xs font-semibold text-muted-fg">{GRADE_LABEL[wish.grade]}</p>
      <div className="mt-auto pt-1">{children}</div>
    </li>
  )
}

function NeedButton({ wish, pressed, busy, onPress }: { wish: Wish; pressed: boolean; busy: boolean; onPress: () => void }) {
  return (
    <button
      type="button"
      onClick={onPress}
      disabled={pressed || busy}
      aria-pressed={pressed}
      className={
        pressed
          ? 'min-h-11 w-full rounded-xl border border-orange-700 bg-orange-700 px-3 text-sm font-bold text-white'
          : 'min-h-11 w-full rounded-xl border border-orange-300 bg-orange-50 px-3 text-sm font-bold text-orange-900 hover:bg-orange-100 disabled:opacity-60 dark:border-orange-500/40 dark:bg-orange-500/10 dark:text-orange-200 dark:hover:bg-orange-500/20'
      }
    >
      나도 필요해요 {wish.needs}
    </button>
  )
}

function DoneLink({ slug }: { slug?: string }) {
  const site = slug ? learningSites.find((s) => s.slug === slug) : undefined
  if (!site) return null
  return (
    <div className="flex items-center justify-between gap-2">
      <span className="min-w-0 truncate text-sm font-semibold text-fg">{site.name}</span>
      {site.url && (
        <a
          href={site.url}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => recordClick(site.slug, site.name)}
          className="inline-flex min-h-11 shrink-0 items-center rounded-xl bg-orange-700 px-4 text-sm font-bold text-white hover:bg-orange-800"
        >
          바로 하기
        </a>
      )}
    </div>
  )
}
