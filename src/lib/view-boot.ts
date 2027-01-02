// <head> 맨 앞에서 도는 짧은 대본 — 서버 쪽(layout.tsx)에서 글자로 넣는다. 시험 tests/home-view.test.ts 가 그대로 돌려 본다.
import { RECENT_KEY } from './recent'
export const VIEW_KEY = 'ssam.view'
/** 카드 차례를 이만큼만 기다린다(lib/pick-hold.ts) */
export const HOLD_MS = 2500
/** 전에 누른 놀이가 있으면 <html data-recent> — «이어서 하기» 자리를 첫 그리기부터 비워 둔다(뒤에 끼어들면 카드가 밀린다 · globals.css) */
/** 선생님이 쓰는 쪽 — 바로 들어와도 «선생님»이 켜지고, 첫 화면으로 가면 선생님 화면 */
export const TEACHER_PAGES = ['/teacher', '/first-week', '/morning']
const RECENT_BOOT = `try{var r=JSON.parse(localStorage.getItem('${RECENT_KEY}'));if(Array.isArray(r)&&r.length)d.setAttribute('data-recent','1')}catch(e){}`
export const VIEW_BOOT = `(function(){var d=document.documentElement,v=null,p=location.pathname;if(p==='/'){d.setAttribute('data-picks','wait');setTimeout(function(){if(d.getAttribute('data-picks')==='wait')d.setAttribute('data-picks','late')},${HOLD_MS})}try{v=new URLSearchParams(location.search).get('view')}catch(e){}${RECENT_BOOT}if(v!=='teacher'&&v!=='student')v=${JSON.stringify(TEACHER_PAGES)}.some(function(x){return p===x||p.indexOf(x+'/')===0})?'teacher':null;try{if(v)localStorage.setItem('${VIEW_KEY}',v);else v=localStorage.getItem('${VIEW_KEY}')}catch(e){}d.setAttribute('data-view',v==='teacher'?'teacher':'student')})()`
