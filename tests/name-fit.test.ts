import { expect, it } from 'vitest'
import { learningSites } from '../src/data/projects'
import { gameSites } from '../src/lib/catalog'
import { koName } from '../src/lib/ko-name'
import { emWidth, nameSize } from '../src/lib/name-fit'

// 가장 좁은 폰(320px) 카드의 이름 칸 82px 에서 11.5px 글씨 두 줄에 들어가야 한다 — 낱말은 안 쪼갠다. 새 놀이 이름이 길면 여기서 빨강
it('카드 이름이 두 줄 안에 다 들어간다(순위 두 자리까지)', () => {
  const line = 82 / (11.5 * 0.97)
  const over = gameSites(learningSites).map((s) => koName(s.name)).filter((n) => {
    let rows = 1, w = emWidth('18') + 0.35
    for (const t of n.split(' ')) { const x = emWidth(t); if (w + x > line) { rows++; w = 0 } w += x + 0.25; if (x > line) rows = 9 }
    return rows > 2
  })
  expect(over).toEqual([])
})
it('짧으면 큰 글씨 한 줄', () => { expect(nameSize('블록누리', true)).toBe('short'); expect(nameSize('우리 학교 급식 만들기', false)).toBe('long') })
