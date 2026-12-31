// 하나하나 소개하는 쪽(/guide/<이름>/)의 자료 — 2026-12-31.
//   전에는 놀이·도구 120여 개가 첫 화면·포트폴리오 두 쪽에만 뭉쳐 있어서, «구구단»·«타자 연습»처럼 찾는 사람이나 AI 답변이 가리킬 «그 하나의 주소»가 없었다.
//   글은 전부 data/projects.ts 에 있는 사실만 쓴다(새로 지어내지 않는다). 정규 수업용으로 읽히는 말은 쓰지 않는다(2026-10-24).
import { learningSites, teacherTools, SITE_SUBJECTS, type LearningSite } from '../data/projects'
import { classToolSites } from './catalog'
import { plain } from './plain'

export interface Guide {
  /** 주소에 쓰는 이름 — slug 에서 «game» 을 뺀 것(학교 망 필터) */
  key: string
  slug: string
  name: string
  /** 'site' = 아이들이 쓰는 놀이·학습 사이트 · 'tool' = 선생님 프로그램 */
  kind: 'site' | 'tool'
  /** 한 낱말 갈래 — 제목에 붙는다(교실 놀이 · 수업 보조 도구 · 선생님 프로그램) */
  what: string
  subjects: string[]
  tags: string[]
  target: string
  tagline: string
  description: string
  features: string[]
  image: string
  thumb: string
  url: string
  urlLabel: string
  altUrl?: string
  altLabel?: string
  /** 마지막으로 바뀐 날(YYYY-MM-DD) */
  date?: string
  /** 원본 글에 «무료·결제 없음»이 적혀 있을 때만 */
  free: boolean
  /** 원본 글에 «가입 없음»이 적혀 있을 때만 */
  noSignup: boolean
}

const keyOf = (slug: string) => slug.replace(/-?games?\b/gi, '').replace(/^-|-$/g, '')
const SUBJECTS = new Set<string>(SITE_SUBJECTS)
const TOOLS = new Set(classToolSites(learningSites).map((s) => s.slug))
const isFree = (t: string) => /무료|결제 없|결제는 없/.test(t)
const isNoSignup = (t: string) => /가입[^.]{0,14}없|가입하지 않/.test(t)

function fromSite(s: LearningSite & { url: string }): Guide {
  const all = [s.tagline, s.description, ...s.features].join('\n')
  return {
    key: keyOf(s.slug), slug: s.slug, name: plain(s.name), kind: 'site',
    what: TOOLS.has(s.slug) ? '수업 보조 도구' : '교실 놀이',
    subjects: s.tags.filter((t) => SUBJECTS.has(t)), tags: s.tags, target: s.target,
    tagline: plain(s.tagline), description: plain(s.description), features: s.features.map(plain),
    image: s.image, thumb: s.thumb ?? s.image, url: s.url, urlLabel: '사이트 열기',
    date: s.updated ?? s.added.slice(0, 10), free: isFree(all), noSignup: isNoSignup(all),
  }
}

export const GUIDES: Guide[] = [
  ...learningSites.filter((s): s is LearningSite & { url: string } => Boolean(s.url)).map(fromSite),
  ...teacherTools.filter((t) => t.url).map((t): Guide => ({
    key: keyOf(t.slug), slug: t.slug, name: plain(t.name), kind: 'tool', what: '선생님 프로그램',
    subjects: [], tags: [], target: '선생님', tagline: plain(t.tagline), description: plain(t.description), features: t.features.map(plain),
    image: t.image, thumb: t.thumb ?? t.image, url: t.url!, urlLabel: t.urlLabel ?? '열기', altUrl: t.altUrl, altLabel: t.altLabel,
    // 선생님 프로그램은 화면에도 전부 «무료»로 적혀 있다(components/home/Cards.tsx ToolCard)
    free: true, noSignup: isNoSignup([t.description, ...t.features].join('\n')),
  })),
]

const BY_KEY = new Map(GUIDES.map((g) => [g.key, g]))
const BY_SLUG = new Map(GUIDES.map((g) => [g.slug, g]))
export const guideByKey = (key: string) => BY_KEY.get(key)
/** 소개 쪽 주소 — 링크 없는(공개 안 한) 사이트면 undefined */
export const guideHref = (slug: string) => { const g = BY_SLUG.get(slug); return g ? `/guide/${g.key}/` : undefined }

/** 검색 결과 제목 — «콩콩 구름계단 — 초등 수학 교실 놀이». 사이트 이름은 레이아웃이 뒤에 붙인다 */
export function guideTitle(g: Guide): string {
  if (g.kind === 'tool') return `${g.name} — ${g.what}`
  const subject = g.subjects.find((s) => s !== '여러 과목' && s !== '계기교육')
  return `${g.name} — ${['초등', subject, g.what].filter(Boolean).join(' ')}`
}
/** 검색 결과 설명 — 무엇이고 누가 쓰는지 첫 문장에 */
export function guideDescription(g: Guide): string {
  const facts = [g.free && '무료', g.noSignup && '가입 없이'].filter(Boolean).join(' · ')
  return `${/[.!?…]$/.test(g.tagline) ? g.tagline : `${g.tagline}.`} 대상: ${g.target}${facts ? ` · ${facts}` : ''}. 전북 초등교사 발주자 쌤이 만든 ${g.what}입니다.`
}

/** 비슷한 것 — 겹치는 꼬리표가 많은 순, 같으면 새로 바뀐 순 */
export function relatedGuides(g: Guide, n = 6): Guide[] {
  return GUIDES.filter((o) => o.slug !== g.slug && o.kind === g.kind)
    .map((o) => ({ o, hit: o.tags.filter((t) => g.tags.includes(t)).length }))
    .filter((x) => g.kind === 'tool' || x.hit > 0)
    .sort((a, b) => b.hit - a.hit || (b.o.date ?? '').localeCompare(a.o.date ?? ''))
    .slice(0, n)
    .map((x) => x.o)
}
