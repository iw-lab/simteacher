// 과목·종류별로 모아 보는 쪽(/topic/<이름>/) — 2026-12-31. «초등 수학 놀이»·«초등 타자 연습»처럼 찾는 사람이 바로 닿는 쪽.
//   🚫 찾는 말마다 쪽을 늘리지 않는다 — 구글 «대량 콘텐츠» 정책. 실제로 4곳 넘게 모이는 갈래만 둔다(tests/guide-pages.test.ts).
import { GUIDES, type Guide } from './guide'

export interface Topic { key: string; tag: string; title: string; h1: string; lead: string }

export const TOPICS: Topic[] = [
  { key: 'math', tag: '수학', title: '초등 수학 놀이·연습 사이트 모음', h1: '초등 수학 놀이·연습 사이트', lead: '구구단·연산·분수처럼 자주 해 봐야 느는 것을 손으로 움직이며 익히는 곳들입니다.' },
  { key: 'korean', tag: '국어', title: '초등 국어 낱말·맞춤법·읽기 놀이 모음', h1: '초등 국어 놀이·연습 사이트', lead: '낱말, 맞춤법, 받아쓰기, 읽기를 짧게 해 보는 곳들입니다.' },
  { key: 'english', tag: '영어', title: '초등 영어 단어·듣기·읽기 놀이 모음', h1: '초등 영어 놀이·연습 사이트', lead: '영어 단어, 소리, 문장 읽기를 놀이로 되풀이하는 곳들입니다.' },
  { key: 'social', tag: '사회', title: '초등 사회·한국사·지리 놀이 모음', h1: '초등 사회·한국사·지리 놀이', lead: '한국사와 세계 지리, 우리 고장 이야기를 직접 해 보며 만나는 곳들입니다.' },
  { key: 'science', tag: '과학', title: '초등 과학 실험·관찰 놀이 모음', h1: '초등 과학 실험·관찰 놀이', lead: '교실에서 바로 보기 어려운 것을 화면에서 움직여 보는 곳들입니다.' },
  { key: 'music', tag: '음악', title: '초등 음악·리듬 놀이 모음', h1: '초등 음악·리듬 놀이', lead: '박자를 맞추고 소리를 만들어 보는 곳들입니다.' },
  { key: 'art', tag: '미술', title: '초등 미술·색칠·그리기 도구 모음', h1: '초등 미술·그리기 도구', lead: '그리고 색칠하고 작품을 둘러보는 곳들입니다.' },
  { key: 'typing', tag: '타자', title: '초등 한글·영어 타자 연습 사이트 모음', h1: '초등 타자 연습 사이트', lead: '자리 익히기부터 낱말·문장까지, 자판에 익숙해지는 곳들입니다.' },
  { key: 'board', tag: '보드·놀이', title: '교실에서 하는 보드·전통 놀이 모음', h1: '교실에서 하는 보드·전통 놀이', lead: '둘이서 또는 모둠이 한 화면에 모여 하는 판 놀이들입니다.' },
  { key: 'puzzle', tag: '퍼즐', title: '초등 두뇌 퍼즐 모음', h1: '초등 두뇌 퍼즐', lead: '쉬는 시간에 혼자 조용히 생각하며 푸는 퍼즐들입니다.' },
]

/** 새로 바뀐 순 */
export const topicGuides = (t: Topic): Guide[] =>
  GUIDES.filter((g) => g.tags.includes(t.tag)).sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''))

export const topicsOf = (g: Guide): Topic[] => TOPICS.filter((t) => g.tags.includes(t.tag))
