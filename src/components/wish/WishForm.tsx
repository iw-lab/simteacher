'use client'

// «이런 놀이 만들어 주세요» 부탁 칸 — 첫 화면 선생님 띠(compact)와 /wish/ 맨 아래에 함께 쓴다.
// 읽기는 부탁 수 문서 1개뿐(active 가 켜질 때 한 번). 규칙 = firestore.rules wishes·wishMeta · 시험 tests/wish.test.ts
import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { cn } from '@/lib/utils'
import { PREVIEW, PREVIEW_NOTE } from '@/lib/preview-mode'
import {
  GRADE_LABEL,
  WHAT_MAX,
  WHEN_MAX,
  WishWriteError,
  checkWishInput,
  fetchWishMeta,
  sentToday,
  submitWish,
  wishGate,
  type WishGrade,
  type WishMeta,
} from '@/lib/wish'

export interface WishFormProps {
  /** 첫 화면 띠 — 한 줄(칸 + 보내기 + 모아 보기), 적기 시작하면 언제·학년이 펼쳐진다 */
  compact?: boolean
  /** true 가 될 때 부탁 수를 한 번 읽는다(보이지 않는 동안 읽지 않게) */
  active?: boolean
  className?: string
}

/** 학년 단추 — 모든 학년·1~6학년. 규칙은 두 학년씩 묶어 받는다 */
const GRADE_CHOICES: { label: string; value: WishGrade }[] = [
  { label: GRADE_LABEL.all, value: 'all' },
  { label: '1학년', value: '12' },
  { label: '2학년', value: '12' },
  { label: '3학년', value: '34' },
  { label: '4학년', value: '34' },
  { label: '5학년', value: '56' },
  { label: '6학년', value: '56' },
]

type Phase = 'idle' | 'sending' | 'sent'

export function WishForm({ compact = false, active = true, className }: WishFormProps) {
  const [what, setWhat] = useState('')
  const [when, setWhen] = useState('')
  const [pick, setPick] = useState(0)
  const [phase, setPhase] = useState<Phase>('idle')
  const [note, setNote] = useState<string | null>(null)
  const [meta, setMeta] = useState<WishMeta | null>(null)
  const loaded = useRef(false)

  useEffect(() => {
    if (!active || loaded.current) return
    loaded.current = true
    fetchWishMeta()
      .then(setMeta)
      .catch(() => {
        /* 수를 못 읽어도 칸은 보인다 — 꽉 찼으면 보낼 때 규칙이 거절하고 까닭을 말한다 */
      })
  }, [active])

  const grade: WishGrade = GRADE_CHOICES[pick]?.value ?? 'all'
  const gate = meta ? wishGate(meta) : 'open'
  const open = !compact || what.length > 0

  async function send(e: React.FormEvent) {
    e.preventDefault()
    if (phase === 'sending') return
    if (PREVIEW) {
      setNote(PREVIEW_NOTE)
      return
    }
    const bad = checkWishInput({ what, when, grade })
    if (bad) {
      setNote(bad)
      return
    }
    setPhase('sending')
    setNote(null)
    try {
      await submitWish({ what, when, grade })
      setPhase('sent')
      setWhat('')
      setWhen('')
      setPick(0)
    } catch (err) {
      setPhase('idle')
      if (err instanceof WishWriteError && err.kind === 'denied') {
        // 보내는 사이 꽉 찼을 수 있다 — 수를 다시 읽어 알맞은 말을 보인다
        const [fresh, sent] = await Promise.all([fetchWishMeta().catch(() => null), sentToday().catch(() => false)])
        if (fresh) setMeta(fresh)
        if (sent) setNote('부탁은 하루에 한 개만 보낼 수 있어요. 내일 또 적어 주세요.')
        else setNote(fresh && wishGate(fresh) !== 'open' ? null : '보내지 못했어요. 글을 고쳐서 다시 보내 주세요.')
      } else {
        setNote('보내지 못했어요. 잠시 뒤에 다시 보내 주세요.')
      }
    }
  }

  const title = (
    <div className={cn('min-w-0', compact && 'md:w-64 md:shrink-0')}>
      <h2 className="text-base font-bold text-fg">이런 놀이 만들어 주세요</h2>
      <p className="text-xs text-muted-fg">많이 누른 것부터 한 달에 두 개, 발주자 쌤이 만들어요</p>
    </div>
  )

  const moreLink = compact ? (
    <Link
      href="/wish/"
      className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-xl px-3 text-sm font-semibold text-orange-800 underline-offset-2 hover:underline dark:text-orange-300"
    >
      모아 보기
    </Link>
  ) : null

  let body: React.ReactNode
  if (phase === 'sent') {
    body = (
      <p role="status" className="text-sm font-semibold text-fg">
        고마워요. 발주자 쌤이 읽어 보고 올려요. 다 만들지는 못해요.
      </p>
    )
  } else if (gate === 'full') {
    body = <p className="text-sm font-semibold text-fg">지금은 부탁이 꽉 찼어요. 나도 필요해요를 눌러 주세요</p>
  } else if (gate === 'backlog') {
    body = <p className="text-sm font-semibold text-fg">읽을 글이 많이 밀렸어요. 나중에 다시 적어 주세요</p>
  } else {
    body = (
      <form onSubmit={send} className="min-w-0 flex-1 space-y-2" data-testid="wish-form">
        <div className="flex min-w-0 gap-2">
          <label className="sr-only" htmlFor={compact ? 'wish-what-c' : 'wish-what'}>
            어떤 놀이
          </label>
          <input
            id={compact ? 'wish-what-c' : 'wish-what'}
            value={what}
            maxLength={WHAT_MAX}
            onChange={(e) => {
              setWhat(e.target.value)
              setNote(null)
            }}
            placeholder="어떤 놀이"
            autoComplete="off"
            className="min-h-11 min-w-0 flex-1 rounded-xl border border-line bg-card px-3 text-base text-fg placeholder:text-muted-fg focus:outline-none focus:ring-2 focus:ring-orange-500"
          />
          <button
            type="submit"
            disabled={phase === 'sending'}
            className="min-h-11 shrink-0 rounded-xl bg-orange-700 px-4 text-sm font-bold text-white hover:bg-orange-800 disabled:opacity-60"
          >
            {phase === 'sending' ? '보내는 중' : '보내기'}
          </button>
          {moreLink}
        </div>
        {open && (
          <div className="space-y-2">
            <label className="block">
              <span className="sr-only">언제 쓸지</span>
              <input
                value={when}
                maxLength={WHEN_MAX}
                onChange={(e) => {
                  setWhen(e.target.value)
                  setNote(null)
                }}
                placeholder="언제 쓸지 (안 적어도 돼요)"
                autoComplete="off"
                className="min-h-11 w-full rounded-xl border border-line bg-card px-3 text-base text-fg placeholder:text-muted-fg focus:outline-none focus:ring-2 focus:ring-orange-500"
              />
            </label>
            <div role="radiogroup" aria-label="학년" className="flex flex-wrap gap-1.5">
              {GRADE_CHOICES.map((g, i) => (
                <button
                  key={g.label}
                  type="button"
                  role="radio"
                  aria-checked={pick === i}
                  onClick={() => setPick(i)}
                  className={cn(
                    'min-h-11 rounded-xl border px-3 text-sm font-semibold',
                    pick === i ? 'border-orange-700 bg-orange-700 text-white' : 'border-line bg-card text-fg hover:border-orange-400',
                  )}
                >
                  {g.label}
                </button>
              ))}
            </div>
          </div>
        )}
        <p className="text-xs text-muted-fg">이름·학교·연락처는 적지 마세요</p>
      </form>
    )
  }

  return (
    <section
      aria-label="이런 놀이 만들어 주세요"
      className={cn(
        'rounded-2xl border border-orange-200 bg-orange-50 p-3 sm:p-4 dark:border-orange-500/30 dark:bg-orange-500/10',
        compact ? 'flex flex-col gap-2 md:flex-row md:flex-wrap md:items-start md:gap-x-4' : 'space-y-3',
        className,
      )}
    >
      {title}
      {phase === 'sent' || gate !== 'open' ? (
        <div className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-2">
          {body}
          {moreLink}
        </div>
      ) : (
        body
      )}
      {note && (
        <p role="alert" className={cn('text-sm font-semibold text-red-700 dark:text-red-300', compact && 'md:basis-full')}>
          {note}
        </p>
      )}
    </section>
  )
}
