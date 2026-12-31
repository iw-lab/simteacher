// 소개 쪽(/guide/ · /topic/)에 싣는 글에서 «게임»을 «놀이»로 — 학교 망 필터가 사이트째 «게임»으로 분류해 막은 일이 있어서다(2026-10-26).
//   원본 글(data/projects.ts)은 글쓴이의 문장이라 그대로 두고, 검색에 새로 내보내는 쪽에서만 바꾼다. 받침이 달라 조사도 같이 맞춘다.
//   🔒 tests/guide-pages.test.ts · tools/check-filter-words.mjs(/guide·/topic 은 본문 전체)
const RULES: [RegExp, string][] = [
  [/게임이에요/g, '놀이예요'],
  [/게임이(라|며|고|지만|었|자|면|나)/g, '놀이$1'],
  [/게임(»|”|’|"|')이(?=[\s,.)·]|$)/g, '놀이$1가'],
  [/게임이(?=[\s,.)·]|$)/g, '놀이가'],
  [/게임은/g, '놀이는'],
  [/게임을/g, '놀이를'],
  [/게임과/g, '놀이와'],
  [/게임으로/g, '놀이로'],
  [/게임/g, '놀이'],
  [/\bgames?\b/gi, '놀이'],
]
export function plain(text: string): string {
  return RULES.reduce((t, [re, to]) => t.replace(re, to), text)
}
