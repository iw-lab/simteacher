'use client'

import { useEffect, useRef, useState } from 'react'
import dynamic from 'next/dynamic'
import { useRouter } from 'next/navigation'
import { Search, X } from 'lucide-react'
import { FIND_EVENT, FIND_HASH, setHomeQuery, useHomeQuery } from '@/lib/home-search'

const loadPanel = () => import('./SearchPanel').then((m) => m.SearchPanel)
const SearchPanel = dynamic(loadPanel, { ssr: false, loading: () => <p className="p-4 text-sm text-muted-fg">불러오는 중…</p> })

/** 찾기 — 머리글에 하나뿐이다(2027-01-02). 첫 화면 목록(Catalog)도 같은 말로 좁혀진다.
 *  치는 대로 바로 밑에 결과가 뜬다 — 어느 쪽에서든. 2026-12-23 «축구라고 치면 축구가 검색되게» */
export function HomeSearch({ className = '', onOpen, onClose }: { className?: string; onOpen?: () => void; onClose?: () => void }) {
  const q = useHomeQuery()
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const cb = useRef({ onOpen, onClose })
  useEffect(() => { cb.current = { onOpen, onClose } })

  useEffect(() => {
    const go = () => {
      cb.current.onOpen?.()
      setOpen(true)
      // 폰에서는 접힌 칸이 펴진 다음에야 커서가 들어간다
      window.requestAnimationFrame(() => window.requestAnimationFrame(() => input.current?.focus({ preventScroll: true })))
    }
    const hash = () => {
      if (location.hash !== FIND_HASH) return
      history.replaceState(history.state, '', location.pathname + location.search)
      go()
    }
    hash()
    const off = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) { setOpen(false); cb.current.onClose?.() } }
    window.addEventListener(FIND_EVENT, go)
    window.addEventListener('hashchange', hash)
    document.addEventListener('pointerdown', off)
    return () => {
      window.removeEventListener(FIND_EVENT, go)
      window.removeEventListener('hashchange', hash)
      document.removeEventListener('pointerdown', off)
    }
  }, [])

  const toList = () => {
    setOpen(false)
    input.current?.blur()
    const list = document.getElementById('learning-sites')
    if (list) list.scrollIntoView({ behavior: 'smooth', block: 'start' })
    else router.push('/#learning-sites')
  }

  return (
    <div
      ref={box}
      role="search"
      className={`relative ${className}`}
      onKeyDown={(e) => { if (e.key === 'Escape') { setOpen(false); input.current?.blur(); onClose?.() } }}
      onBlur={(e) => { if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget as Node)) { setOpen(false); onClose?.() } }}
    >
      <label className="relative block">
        <span className="sr-only">놀이·도구 찾기</span>
        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-5 h-5 text-primary-600 dark:text-primary-300" aria-hidden />
        <input
          ref={input}
          type="search"
          data-testid="home-search"
          value={q}
          onPointerEnter={() => void loadPanel()}
          onFocus={() => setOpen(true)}
          onClick={() => setOpen(true)}
          onChange={(e) => { setHomeQuery(e.target.value); setOpen(true) }}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing && q.trim()) toList() }}
          placeholder="무엇을 찾아요? 예: 축구, 분수"
          autoComplete="off"
          spellCheck={false}
          aria-controls="home-search-panel"
          className="[&::-webkit-search-cancel-button]:hidden w-full h-11 pl-11 pr-11 rounded-xl border-2 border-primary-500 bg-card text-base font-medium text-fg placeholder:text-muted-fg focus:outline-none focus:border-primary-600 focus:ring-4 focus:ring-primary-500/20"
        />
        {q && (
          <button type="button" onClick={() => { setHomeQuery(''); input.current?.focus() }} aria-label="찾기 지우기" className="absolute right-0 top-0 w-11 h-11 inline-flex items-center justify-center text-muted-fg hover:text-fg">
            <X className="w-4 h-4" />
          </button>
        )}
      </label>
      {open && (
        <div id="home-search-panel" data-testid="home-search-panel" className="absolute z-40 left-0 top-full mt-2 w-full lg:min-w-[520px] rounded-2xl border border-line bg-card shadow-2xl overflow-hidden">
          <SearchPanel q={q} onPick={() => input.current?.focus()} onList={toList} />
        </div>
      )}
    </div>
  )
}
