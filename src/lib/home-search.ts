'use client'

import { useSyncExternalStore } from 'react'

// 첫 화면 찾는 말 하나 — 맨 위 찾기(HomeSearch)와 목록 위 찾기(Catalog)가 같은 말을 쓴다(2026-12-23 «검색이 잘 안 보인다»)
let value = ''
const subs = new Set<() => void>()
export const setHomeQuery = (v: string) => { if (v !== value) { value = v; subs.forEach((f) => f()) } }
const on = (f: () => void) => { subs.add(f); return () => { subs.delete(f) } }
export const useHomeQuery = () => useSyncExternalStore(on, () => value, () => '')

/** 머리말 돋보기 → 첫 화면 찾기 칸으로. 다른 쪽에서는 /#find 로 온다 */
export const FIND_HASH = '#find'
export const FIND_EVENT = 'ssamzip:find'
