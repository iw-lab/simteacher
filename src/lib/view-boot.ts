// <head> 맨 앞에서 도는 짧은 대본 — 서버 쪽(layout.tsx)에서 글자로 넣는다. 시험 tests/home-view.test.ts 가 그대로 돌려 본다.
export const VIEW_KEY = 'ssam.view'
export const VIEW_BOOT = `(function(){var d=document.documentElement,v=null;try{v=new URLSearchParams(location.search).get('view')}catch(e){}if(v!=='teacher'&&v!=='student')v=null;try{if(v)localStorage.setItem('${VIEW_KEY}',v);else v=localStorage.getItem('${VIEW_KEY}')}catch(e){}d.setAttribute('data-view',v==='teacher'?'teacher':'student')})()`
