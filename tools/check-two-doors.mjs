#!/usr/bin/env node
/**
 * 🔒 이 빌드가 «제 문»으로 서 있고, 검색에는 한 주소(web.app)만 대표로 나가는가.
 *
 * 선행쌤은 문이 셋이다(ssamzip.kr · sunhaengssam.web.app · 옛 ssamzip.com).
 * 학교 망이 .com 에 이어 .kr 도 막는 곳이 있어, 2026-12-31 사용자 «학교망에 안 막히는 web.app 이 노출되는 게 더 좋아»
 *   → 검색 대표 = web.app (그 전엔 .kr 이 대표, web.app 은 홈만 색인이었다 · 10-28~12-31).
 *
 *   web.app : canonical·og:url·sitemap·robots 전부 자기 주소 · 어느 페이지도 noindex 아님(관리·404·/go·출시 전 빼고) · sitemap 에 하위 페이지까지
 *   .kr     : canonical·og:url = web.app 같은 길 · noindex 아님(걸면 넘겨 줄 신호가 버려진다) · sitemap 은 자기 홈 하나
 *   .com    : 자기 주소 · 전부 noindex · .kr 글자 0 (11-03)
 *
 * 반대 사고도 막는다 — out/ 하나를 세 곳이 같이 써서, 되돌려 빌드하지 않으면 딴 문 것이 올라간다(sitemap·robots 주소로 가른다).
 *
 * 쓰기: node tools/check-two-doors.mjs --dir out --expect https://ssamzip.kr
 *       node tools/check-two-doors.mjs --url https://sunhaengssam.web.app   (배포본)
 *       node tools/check-two-doors.mjs --selftest
 */
import { readFileSync, existsSync, readdirSync, statSync, mkdtempSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

const arg = (n) => { const i = process.argv.indexOf(n); return i >= 0 ? process.argv[i + 1] : null; };

const CANON = /<link[^>]*rel="canonical"[^>]*href="([^"]+)"/i;
const OGURL = /<meta[^>]*property="og:url"[^>]*content="([^"]+)"/i;
// 2026-12-31 부터 어느 문 제목에도 «(학교와이파이 막힌경우)»를 붙이지 않는다 — web.app 이 본 이름이 됐다
const MARK = '(학교와이파이 막힌경우)';
const TITLE = /<title>([^<]*)<\/title>/i;
const titleBad = (h, where) => { const t = TITLE.exec(h)?.[1] || ''; return t.includes(MARK) ? [`${where} 제목에 옛 표시 ${MARK}: ${t}`] : []; };
const SEARCH = 'https://sunhaengssam.web.app'; // src/lib/siteUrl.ts SEARCH_URL 과 같아야 한다
// 옛 .com 문(2026-11-03 사용자 «.com 에서 사이트 그대로 · 언젠간 자연스럽게 교체»): 제목 표시 없음 · 홈까지 전부 noindex ·
//   🚫 어떤 파일에도 .kr 글자 0(학교 필터가 게임으로 묶은 .com 과 .kr 을 잇지 않는다 — 사용자 11-03 «절대 kr 을 걸지 마»)
const COM = 'https://ssamzip.com';
const KR_RE = /ssamzip\.kr/i;
function krLeaks(dir, out = []) {
  for (const e of readdirSync(dir)) {
    const p = join(dir, e);
    if (statSync(p).isDirectory()) krLeaks(p, out);
    else if (/\.(html|js|txt|xml|json|css|webmanifest|rsc)$/i.test(e) && KR_RE.test(readFileSync(p, 'utf8'))) out.push(p);
  }
  return out;
}
const NOINDEX = /<meta[^>]*name="robots"[^>]*content="[^"]*noindex/i;
/** 이 문의 페이지가 canonical·og:url 로 가리켜야 하는 주소 */
const canonOf = (expect) => (expect === COM ? COM : SEARCH);
// 소유 확인 파일(google….html·naver….html)은 문서가 아니다 · /go = 게임 방 멀티 통로(2026-11-03, 검색에 나올 이유 없음)
const NOINDEX_OK = /(^|\/)(admin|404|_not-found|go|preview)(\/|\.html$)|(^|\/)404\.html$|(^|\/)(google|naver)[0-9a-f]+\.html$/;
function robotsBad(h, where, isCom) {
  const no = NOINDEX.test(h);
  if (isCom) return no ? [] : [`${where} .com 문 페이지가 색인된다(noindex 없음)`];
  return no ? [`${where} 가 noindex(web.app 은 검색에서 빠지고, .kr 은 넘겨 줄 신호가 버려진다)`] : [];
}

function pages(dir, out = []) {
  for (const e of readdirSync(dir)) {
    const p = join(dir, e);
    if (statSync(p).isDirectory()) pages(p, out);
    else if (e === 'index.html' || (e.endsWith('.html') && e !== '404.html')) out.push(p);
  }
  return out;
}

function checkDir(dir, expect) {
  const bad = [];
  const files = pages(dir);
  if (files.length === 0) return ['검사할 HTML 이 없다 — 탑승객 0 은 통과가 아니다'];
  for (const f of files) {
    const h = readFileSync(f, 'utf8');
    const c = CANON.exec(h)?.[1];
    const o = OGURL.exec(h)?.[1];
    if (c && !c.startsWith(`${canonOf(expect)}/`)) bad.push(`${f} canonical=${c}`);
    if (o && !o.startsWith(`${canonOf(expect)}/`)) bad.push(`${f} og:url=${o}`);
    bad.push(...titleBad(h, f));
    const rel = f.slice(dir.length + 1);
    if (!NOINDEX_OK.test(rel) || (expect === COM && !/(^|\/)(google|naver)[0-9a-f]+\.html$/.test(rel))) bad.push(...robotsBad(h, f, expect === COM));
  }
  // 사이트맵·robots 도 같은 주소를 가리켜야 한다
  const sm = join(dir, 'sitemap.xml');
  if (existsSync(sm)) {
    const s = readFileSync(sm, 'utf8');
    const other = [...s.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]).filter((u) => !u.startsWith(expect));
    if (other.length) bad.push(`sitemap.xml 에 남의 주소 ${other.length}개 (${other[0]})`);
    const locs = [...s.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
    if (expect !== SEARCH && (locs.length !== 1 || locs[0] !== `${expect}/`)) bad.push(`sitemap.xml 은 홈 하나여야 한다 (${locs.length}개) — 전체 목록은 ${SEARCH} 에만`);
    if (expect === SEARCH && !(locs.some((u) => u.includes('/guide/')) && locs.some((u) => u.includes('/topic/')))) bad.push(`검색 대표 sitemap.xml 에 /guide/·/topic/ 이 없다 (${locs.length}개)`);
  }
  if (expect === COM) for (const f of krLeaks(dir)) bad.push(`${f} 에 .kr 글자가 있다(.com 문은 .kr 을 가리키면 안 된다)`);
  const rb = join(dir, 'robots.txt');
  if (existsSync(rb)) {
    const line = readFileSync(rb, 'utf8').split('\n').find((l) => l.startsWith('Sitemap:'));
    if (line && !line.includes(expect)) bad.push(`robots.txt ${line.trim()}`);
  }
  return bad.slice(0, 8).map((b) => b) .concat(bad.length > 8 ? [`… 외 ${bad.length - 8}건`] : []);
}

async function checkUrl(url) {
  const base = url.replace(/\/$/, '');
  const bad = [];
  for (const p of ['/', '/tools/', '/about/']) {
    const h = await fetch(base + p).then((r) => r.text()).catch(() => '');
    if (!h) { bad.push(`${p} 를 못 받았다`); continue; }
    const c = CANON.exec(h)?.[1];
    if (!c) bad.push(`${p} canonical 이 없다`);
    else if (c !== canonOf(base) + p) bad.push(`${p} canonical=${c} (기대 ${canonOf(base) + p})`);
    bad.push(...titleBad(h, p), ...robotsBad(h, p, base === COM));
    if (base === COM && KR_RE.test(h)) bad.push(`${p} 에 .kr 글자가 있다`);
  }
  const rb = await fetch(base + '/robots.txt').then((r) => r.text()).catch(() => '');
  const line = rb.split('\n').find((l) => l.startsWith('Sitemap:'));
  if (line && !line.includes(base)) bad.push(`robots.txt ${line.trim()}`);
  return bad;
}

// 올린 직후 몇 초는 엣지가 옛 판을 내준다(2026-12-31 web.app — 공개 직후 재서 배포가 거짓 빨강으로 멈췄다) → 빨강이면 쉬었다 다시 잰다. 끝까지 빨강이면 빨강
async function settle(check, tries = 13, wait = 15000) {
  let bad = await check();
  for (let i = 1; bad.length && i < tries; i++) { console.log(`  아직 ${bad.length}건 — 옛 판일 수 있어 다시 잰다(${i}/${tries - 1})`); await new Promise((r) => setTimeout(r, wait)); bad = await check(); }
  return bad;
}

function report(bad, what) {
  if (bad.length) {
    for (const b of bad) console.error(`✖ ${b}`);
    console.error(`✖ 두 문 검사 실패 — ${what}`);
    return 1;
  }
  console.log(`✅ 두 문 — ${what} (sitemap·robots 는 자기 주소 · canonical·og:url 은 검색 대표 주소)`);
  return 0;
}

if (process.argv.includes('--selftest')) {
  const KR = 'https://ssamzip.kr';
  // 한 벌을 굽는다 — canon: 가리키는 주소 · site: sitemap/robots 주소 · noindex: 그 페이지들 · full: 하위 페이지까지 싣나
  const make = ({ canon, site, noindex = [], full = false, title = '선행쌤' }) => {
    const d = mkdtempSync(join(tmpdir(), 'doors-'));
    for (const p of ['', 'tools/']) {
      mkdirSync(join(d, p), { recursive: true });
      writeFileSync(join(d, p, 'index.html'), `<html><head><title>${title}</title>${noindex.includes(p) ? '<meta name="robots" content="noindex, follow"/>' : ''}<link rel="canonical" href="${canon}/${p}"/><meta property="og:url" content="${canon}/${p}"/></head><body>x</body></html>`);
    }
    writeFileSync(join(d, 'sitemap.xml'), ['', ...(full ? ['tools/', 'guide/a/', 'topic/math/'] : [])].map((p) => `<loc>${site}/${p}</loc>`).join(''));
    writeFileSync(join(d, 'robots.txt'), `User-agent: *\nSitemap: ${site}/sitemap.xml\n`);
    return d;
  };
  const cases = [
    ['정상 web.app', { canon: SEARCH, site: SEARCH, full: true }, SEARCH, 0],
    ['정상 .kr', { canon: SEARCH, site: KR }, KR, 0],
    ['정상 .com', { canon: COM, site: COM, noindex: ['', 'tools/'] }, COM, 0],
    ['되돌려 빌드 안 함 — .kr 에 web.app 것', { canon: SEARCH, site: SEARCH, full: true }, KR, 1],
    ['.kr 이 옛날처럼 자기 주소를 대표로', { canon: KR, site: KR }, KR, 1],
    ['web.app 이 .kr 을 대표로', { canon: KR, site: SEARCH, full: true }, SEARCH, 1],
    ['web.app 하위 페이지가 noindex', { canon: SEARCH, site: SEARCH, full: true, noindex: ['tools/'] }, SEARCH, 1],
    ['.kr 에 noindex 가 새어 듦', { canon: SEARCH, site: KR, noindex: ['tools/'] }, KR, 1],
    ['web.app sitemap 이 홈 하나뿐', { canon: SEARCH, site: SEARCH }, SEARCH, 1],
    ['제목에 옛 표시', { canon: SEARCH, site: SEARCH, full: true, title: `선행쌤 ${MARK}` }, SEARCH, 1],
    ['.com 이 색인됨', { canon: COM, site: COM }, COM, 1],
  ];
  const miss = cases.filter(([name, o, expect, want]) => (report(checkDir(make(o), expect), name) ? 1 : 0) !== want).map((c) => c[0]);
  let n = 0;
  if ((await settle(async () => (++n < 3 ? ['옛 판'] : []), 4, 1)).length || n !== 3) miss.push('옛 판이 잠깐 나온 뒤 새 판이면 초록');
  if (!(await settle(async () => ['진짜 고장'], 3, 1)).length) miss.push('끝까지 빨강이면 빨강');
  console.log(miss.length ? `✖ selftest 어긋남: ${miss.join(' · ')}` : `✅ selftest ${cases.length + 2}칸`);
  process.exit(miss.length ? 1 : 0);
}

const url = arg('--url');
if (url) process.exit(report(await settle(() => checkUrl(url)), url));
process.exit(report(checkDir(arg('--dir') || 'out', (arg('--expect') || 'https://ssamzip.kr').replace(/\/$/, '')), arg('--expect') || 'https://ssamzip.kr'));
