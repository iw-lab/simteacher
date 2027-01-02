// <head> 맨 앞에서 도는 짧은 대본 — 서버 쪽(layout.tsx)에서 글자로 넣는다. 시험 tests/home-view.test.ts 가 그대로 돌려 본다.
export const VIEW_KEY = 'ssam.view'
/** 카드 차례를 이만큼만 기다린다(lib/pick-hold.ts) */
export const HOLD_MS = 2500
/** 선생님이 쓰는 쪽 — 바로 들어와도 «선생님»이 켜지고, 첫 화면으로 가면 선생님 화면 */
export const TEACHER_PAGES = ['/teacher', '/first-week', '/morning']
export const VIEW_BOOT = `(function(){var d=document.documentElement,v=null,p=location.pathname;if(p==='/'){d.setAttribute('data-picks','wait');setTimeout(function(){if(d.getAttribute('data-picks')==='wait')d.setAttribute('data-picks','late')},${HOLD_MS})}try{v=new URLSearchParams(location.search).get('view')}catch(e){}if(v!=='teacher'&&v!=='student')v=${JSON.stringify(TEACHER_PAGES)}.some(function(x){return p===x||p.indexOf(x+'/')===0})?'teacher':null;try{if(v)localStorage.setItem('${VIEW_KEY}',v);else v=localStorage.getItem('${VIEW_KEY}')}catch(e){}d.setAttribute('data-view',v==='teacher'?'teacher':'student')})()`
