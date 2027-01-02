import { SiteConfig, NavItem } from '../types';
import { SITE_URL } from '../lib/siteUrl'

export const siteConfig: SiteConfig = {
  name: '선행쌤',
  description:
    '전북 초등교사 발주자 쌤이 교실에서 쓰라고 만든 교실 놀이·학습 사이트·선생님 프로그램 모음',
  url: SITE_URL,
  ogImage: '/images/og/og-default.png',
  links: {
    github: 'https://github.com/iw-lab',
    email: 'simssijjang@gmail.com',
  },
};

// 사실 기반 프로필 (허위 금지 — 수치 변경 시 근거 확인)
export const profile = {
  teachingSince: '2013년 9월', // 교직 시작
  teachingYears: 14, // 교직 경력 (년차)
  vibeCodingSince: 2025, // 바이브코딩 시작 연도
  // 🔴 이 값은 «해가 바뀌면 틀려진다». 2026-09-05 에 1년차로 남아 있던 것을 사용자가 잡았다.
  //    화면 세 곳에 하드코딩돼 있던 걸 여기 하나로 모았으니, 고칠 때는 여기만 고친다.
  vibeCodingYears: '2년차',
};

/** 맨 윗줄 메뉴 셋 + «더 보기»(2027-01-02) — testid 는 쪽 나눔 시험(tests/tools-split-html.test.ts)이 본다 */
export const mainMenu: (NavItem & { testid: string })[] = [
  { label: '놀이', href: '/', testid: 'tab-games' },
  { label: '수업 도구', href: '/tools/', testid: 'tab-tools' },
  { label: '선생님 도구', href: '/teacher/', testid: 'tab-teacher' },
];
/** «더 보기» 안 — 전에 머리글·탭에 있던 쪽은 여기 다 있다. 없앤 쪽은 없다 */
export const moreMenu: (NavItem & { testid?: string })[] = [
  { label: '학생이 만든 놀이', href: '/#kid-games' },
  { label: '학습만화', href: '/library' },
  { label: '음악감상실', href: '/music' },
  { label: '학교 순위', href: '/ranks' },
  { label: '새로 만들 놀이 고르기', href: '/wish/' },
  { label: '출시 전', href: '/preview/', testid: 'tab-preview' },
  { label: '소개', href: '/about' },
  { label: '포트폴리오', href: '/portfolio' },
  { label: '블로그', href: '/blog' },
  { label: '문의', href: '/contact' },
];
