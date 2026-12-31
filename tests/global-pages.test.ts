// 해외 언어판(/en/ /ja/ /es/ /zh/ /vi/) — 언어·게임 글자·등재 링크가 빠지면 빨강 · src/data/global.ts
import { describe, it, expect } from 'vitest'
import { existsSync, readFileSync } from 'node:fs'
import { GLOBAL_LANGS, GLOBAL_GAMES, UI, globalCards, languageAlternates } from '../src/data/global'

const HANGUL = /[가-힣]/
const GAME_WORD = /게임|game|ゲーム|游戏|遊戲|juego|trò chơi/i // 학교 필터 분류 — tools/check-filter-words.mjs 와 같은 낱말

describe('global pages', () => {
  it('언어마다 화면 글이 다 있고 한국어가 섞이지 않는다(«한국어» 링크 말고)', () => {
    for (const l of GLOBAL_LANGS) {
      for (const [k, v] of Object.entries(UI[l])) {
        expect(v, `${l}.${k}`).toBeTruthy()
        if (k !== 'korean') expect(HANGUL.test(v), `${l}.${k}`).toBe(false)
        expect(GAME_WORD.test(v), `${l}.${k} «게임» 낱말`).toBe(false)
      }
    }
  })
  it('게임마다 모든 언어 이름·한 줄이 있다', () => {
    for (const g of GLOBAL_GAMES) for (const l of GLOBAL_LANGS) {
      const [n, line] = g.t[l]
      expect(n && line, `${g.slug}.${l}`).toBeTruthy()
      expect(HANGUL.test(n + line), `${g.slug}.${l}`).toBe(false)
      expect(GAME_WORD.test(n + line), `${g.slug}.${l} «게임» 낱말`).toBe(false)
    }
  })
  it('게임은 선행쌤 목록에 있고 링크·그림이 있다', () => {
    for (const l of GLOBAL_LANGS) for (const c of globalCards(l)) {
      expect(c.url).toMatch(/^https:\/\//)
      expect(c.thumb).toBeTruthy()
    }
  })
  it('hreflang = 한국어 + 언어 5 + x-default', () => {
    expect(Object.keys(languageAlternates()).length).toBe(GLOBAL_LANGS.length + 2)
  })
  it.runIf(existsSync('out/en/index.html'))('빌드에 언어판이 구워지고 서로 가리킨다', () => {
    for (const l of GLOBAL_LANGS) {
      const html = readFileSync(`out/${l}/index.html`, 'utf8')
      // <link hreflang> 은 검색 대표 주소(web.app) 빌드에만 — .kr·.com 은 canonical 이 딴 주소이거나 noindex(2026-12-31)
      if (process.env.NEXT_PUBLIC_SITE_URL === 'https://sunhaengssam.web.app') expect(html).toContain('hrefLang="x-default"')
      else expect(html).not.toContain('hrefLang="x-default"')
      expect(html).toContain('hrefLang="ko"')
    }
  })
})
