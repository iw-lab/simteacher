// 🔒 2026-12-25 사용자 «선행쌤에서 관리자로 로그인했을때 보이게» — 선택형 소설 탭은 주인에게만.
// 초등생에게 안 맞는 책이 섞여 있어(106권 중 36권) 로그인 안 한 화면·정식 목록·찾기 칸에 새면 안 된다.
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it, vi } from 'vitest'

vi.mock('@/lib/firebase', () => ({ isOwnerSignedIn: () => false, onAuthChange: () => () => {} }))
vi.mock('../src/lib/firebase', () => ({ isOwnerSignedIn: () => false, onAuthChange: () => () => {} }))
import { NovelTabLink, NOVEL_URL } from '../src/components/home/OwnerNovelTab'

const HOST = new URL(NOVEL_URL).host
const files = (d: string): string[] => readdirSync(d).flatMap((f) => { const p = path.join(d, f); return statSync(p).isDirectory() ? files(p) : [p] })

describe('선택형 소설 탭은 주인에게만', () => {
  it('주인이면 전체 책장으로 가는 칸이 뜨고, 아니면 아무것도 안 그린다', () => {
    expect(renderToStaticMarkup(createElement(NovelTabLink, { owner: false }))).toBe('')
    const h = renderToStaticMarkup(createElement(NovelTabLink, { owner: true }))
    expect(h).toContain(`href="${NOVEL_URL}"`); expect(h).toContain('선택형 소설')
  })
  it('목록·찾기 자료에는 없다', () => {
    for (const f of files('src/data')) expect(readFileSync(f, 'utf8').includes(HOST), f).toBe(false)
  })
  it('빌드된 HTML·사이트맵·놀이 목록 어디에도 안 나간다', () => {
    const OUT = process.env.OUT_DIR || 'out'
    if (!existsSync(OUT)) return
    for (const f of files(OUT).filter((f) => /\.(html|xml|json|txt)$/.test(f))) expect(readFileSync(f, 'utf8').includes(HOST), f).toBe(false)
  // 빌드 산출물 수천 개를 다 읽는다 — 맥이 바쁘면 기본 5초를 넘겨 배포가 막혔다(2026-12-25)
  }, 120_000)
})
