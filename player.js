/* Player frame: menu (restricted to visited slides), Prev/Next (Next gated: enabled only after the slide's narration has played
   and every clickable item has been opened), seekbar (no forward seek past what was heard), play/pause, counter, 0.5 s fade. */
(function(){
'use strict';
const $=id=>document.getElementById(id);
const SLIDES=window.SLIDES, N=SLIDES.length;
const audio=new Audio(); audio.preload='auto'; audio.setAttribute('playsinline','');
const PL=window.PL={audio,owner:null,logs:[],cur:-1,started:false,visited:new Set(),done:new Set(),cued:new Set(),pendingSeek:null};
PL.log=m=>{PL.logs.push(m); if(PL.logs.length>2000)PL.logs.shift(); console.log(m);};
audio.addEventListener('loadedmetadata',()=>{ if(PL.pendingSeek!=null){ try{audio.currentTime=PL.pendingSeek;}catch(e){} PL.pendingSeek=null; } });
audio.addEventListener('error',()=>PL.log('audio error '+audio.src));
PL.playClip=function(n,src,off,onFail){
  PL.owner=n;
  if(audio.src!==src){ audio.src=src; PL.pendingSeek=off>0.05?off:null; }
  else { try{audio.currentTime=off;}catch(e){PL.pendingSeek=off;} }
  const p=audio.play(); if(p&&p.catch) p.catch(e=>{ if(e&&e.name==='AbortError')return; PL.log('play failed '+(e&&e.name)); onFail&&onFail(e); });
  return true;
};
PL.stopAudio=function(n){ if(PL.owner===n&&!audio.paused) audio.pause(); };
PL.seekAudio=function(n,t){ if(PL.owner!==n)return; try{audio.currentTime=t;}catch(e){PL.pendingSeek=t;} };
PL.audioState=function(n,src){ const mine=PL.owner===n&&!!src&&audio.src===src; return {mine,paused:audio.paused,ended:audio.ended,t:audio.currentTime,ready:audio.readyState>=3&&PL.pendingSeek==null,seeking:audio.seeking}; };
// ------------------------------------------------------------- layout
const stage=$('stage'), wrap=$('stageWrap');
function layout(){
  const W=window.innerWidth,H=window.innerHeight;
  document.body.classList.toggle('compact',H<520||W<700);
  document.body.classList.toggle('narrow',W<560);
  document.body.classList.toggle('portrait',H>W&&W<820);
  const r=wrap.getBoundingClientRect(); const s=Math.min(r.width/960,r.height/540);
  stage.style.transform=`translate(${(r.width-960*s)/2}px,${(r.height-540*s)/2}px) scale(${s})`;
}
window.addEventListener('resize',layout); window.addEventListener('orientationchange',()=>setTimeout(layout,250)); layout();
if(!(document.fullscreenEnabled||document.webkitFullscreenEnabled)) document.body.classList.add('nofs');
$('fsBtn').onclick=()=>{ const d=document, el=d.documentElement; if(d.fullscreenElement||d.webkitFullscreenElement){ (d.exitFullscreen||d.webkitExitFullscreen).call(d); } else { const p=(el.requestFullscreen||el.webkitRequestFullscreen).call(el); if(p&&p.then) p.then(()=>{ try{screen.orientation.lock('landscape').catch(()=>{});}catch(e){} }).catch(()=>{}); } setTimeout(layout,300); };
$('rotX').onclick=()=>document.body.classList.add('rotx');
// ------------------------------------------------------------- menu
const list=$('menuList');
SLIDES.forEach((s,i)=>{ const li=document.createElement('li'); li.innerHTML=`<button data-i="${i}"><span class="no">${i+1}</span><span class="tt"></span><span class="ok">✓</span></button>`; li.querySelector('.tt').textContent=s.title; li.querySelector('button').onclick=()=>{ if(!PL.visited.has(i)&&i!==PL.cur){ toast('You can jump only to slides you have already viewed.'); return; } closeMenu(); goto(i); }; list.appendChild(li); });
function openMenu(){ $('menu').classList.add('open'); $('scrim').classList.add('on'); $('menu').setAttribute('aria-hidden','false'); const c=list.children[PL.cur]; if(c)c.scrollIntoView({block:'center'}); }
function closeMenu(){ $('menu').classList.remove('open'); $('scrim').classList.remove('on'); $('menu').setAttribute('aria-hidden','true'); }
$('menuBtn').onclick=openMenu; $('menuBtn2').onclick=openMenu; $('menuClose').onclick=closeMenu; $('scrim').onclick=closeMenu;
// ------------------------------------------------------------- slides
let curFrame=null, pending=null, tok=0, lastNav=0, pendingSince=0;
// Nav guard: a double-tap (or a tap while the next slide is still loading) must move exactly one slide, never two.
function navBusy(){ const now=performance.now(); if(now-lastNav<650) return true; if(pending&&now-pendingSince<2500) return true; return false; }
function frameSL(f){ try{ return f&&f.contentWindow&&f.contentWindow.SL; }catch(e){ return null; } }
function goto(i){
  if(i<0||i>=N) return;
  const my=++tok; lastNav=performance.now(); pendingSince=lastNav;
  const old=curFrame; const osl=frameSL(old); if(osl) osl.stop(); audio.pause(); hidePrompt();
  if(pending&&pending.f) { pending.f.remove(); }
  const f=document.createElement('iframe'); f.title=SLIDES[i].title; f.setAttribute('allow','autoplay'); f.style.opacity='0'; f.src=SLIDES[i].file+'?v='+Date.now().toString(36); stage.appendChild(f);
  pending={i,f,my,n:SLIDES[i].n}; PL.cur=i; updateChrome();
  pending.timer=setTimeout(()=>{ if(pending&&pending.my===my){ PL.log('slide '+SLIDES[i].n+' ready timeout'); show(pending); } },6000);
}
PL.slideReady=function(n){ if(pending&&pending.n===n) show(pending); };
function show(p){
  clearTimeout(p.timer); if(pending!==p) return; pending=null;
  const old=curFrame; curFrame=p.f; p.f.style.opacity='1';
  if(old){ old.style.opacity='0'; old.style.pointerEvents='none'; setTimeout(()=>old.remove(),520); }
  PL.visited.add(p.i); updateChrome();
  const sl=frameSL(p.f); if(sl&&PL.started) sl.start();
  PL.log('show slide '+p.n);
}
function updateChrome(){
  const i=PL.cur; $('counter').textContent=`${i+1} / ${N}`; $('counter2').textContent=`${i+1}/${N}`; $('stitle').textContent=SLIDES[i].title; document.title=`${i+1}. ${SLIDES[i].title} · Guide to SEC Filings preview`;
  [...list.children].forEach((li,k)=>{ li.classList.toggle('cur',k===i); li.classList.toggle('visited',PL.visited.has(k)); const lk=!PL.visited.has(k)&&k!==i; li.classList.toggle('locked',lk); li.querySelector('button').setAttribute('aria-disabled',lk?'true':'false'); });
  setNext();
  $('prevBtn').disabled=false; $('prevBtn').style.opacity=i===0?.45:1;
}
// ------------------------------------------------------------- Next gate
const nextBtn=$('nextBtn'), prompt=document.createElement('div'); prompt.id='nextPrompt'; prompt.setAttribute('role','status');
prompt.innerHTML='<span class="dot"></span><span>Click Next to continue</span><svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg>';
prompt.onclick=()=>PL.next(); stage.appendChild(prompt);
PL.CUE='media/vo/cue_next.mp3?v=v4';
function gateOk(){ const s=SLIDES[PL.cur]; return !!s&&!pending&&(PL.done.has(s.n)||PL.quiz.review); }
PL.gateOk=gateOk;
function setNext(){ const ok=gateOk(); nextBtn.classList.toggle('locked',!ok); nextBtn.setAttribute('aria-disabled',ok?'false':'true'); }
function hidePrompt(){ prompt.classList.remove('on'); nextBtn.classList.remove('pulse'); }
// called by the slide runtime once the narration has played and every clickable item has been opened
PL.gateOpen=function(n,opt){ opt=opt||{}; const s=SLIDES[PL.cur]; if(!s||s.n!==n) return; const first=!PL.done.has(n); PL.done.add(n); setNext();
  if(first) PL.log('gate open '+n+(opt.cue?' (cue)':''));
  if(opt.cue&&!PL.cued.has(n)){ PL.cued.add(n); prompt.classList.add('on'); nextBtn.classList.remove('pulse'); void nextBtn.offsetWidth; nextBtn.classList.add('pulse');
    setTimeout(()=>{ if(SLIDES[PL.cur].n!==n) return; const sl=frameSL(curFrame); if(sl&&sl.playing) return; PL.cueCount=(PL.cueCount||0)+1; PL.log('cue '+n); PL.playClip('cue:'+n,new URL(PL.CUE,location.href).href,0); },250); } };
// ------------------------------------------------------------- quiz (results slide 68: all graded questions, 10 pts each, pass 80%)
PL.QUIZ=['05','11','14','36','38','56','57','58','59','60','61','62','63','64','65','66','67'].filter(n=>SLIDES.some(s=>s.n===n));
PL.RESULTS='68'; PL.PASS=80; PL.PTS=10;
PL.quiz={ans:{},review:false};
const idxOf=n=>SLIDES.findIndex(s=>s.n===n);
PL.answer=function(n,ok,choice){ if(PL.quiz.review) return; PL.quiz.ans[n]={ok:!!ok,choice}; PL.log('quiz answer '+n+' '+(ok?'correct':'incorrect')); };
PL.score=function(){ const tot=PL.QUIZ.length*PL.PTS; const pts=PL.QUIZ.reduce((a,n)=>a+((PL.quiz.ans[n]&&PL.quiz.ans[n].ok)?PL.PTS:0),0); const pct=tot?Math.round(pts*100/tot):0;
  return {pts,tot,pct,passPct:PL.PASS,passPts:Math.ceil(tot*PL.PASS/100),passed:pct>=PL.PASS,answered:Object.keys(PL.quiz.ans).length}; };
PL.reviewQuiz=function(){ PL.quiz.review=true; PL.log('review quiz'); goto(idxOf(PL.QUIZ[0])); };
PL.retryQuiz=function(){ PL.quiz={ans:{},review:false}; PL.QUIZ.forEach(n=>PL.done.delete(n)); PL.log('retry quiz'); goto(idxOf(PL.QUIZ[0])); };
PL.next=function(){ if(navBusy()){ PL.log('next ignored (busy)'); return; } if(!gateOk()){ PL.log('next blocked (gate)'); const k=frameSL(curFrame)&&frameSL(curFrame).cfg.kind; toast(k==='mcq'||k==='dragdrop'?'Submit your answer first.':'Please finish this slide first: listen to the narration and open every item.'); return; } if(PL.quiz.review){ const n=SLIDES[PL.cur].n, k=PL.QUIZ.indexOf(n); if(k>=0){ const nx=k+1<PL.QUIZ.length?PL.QUIZ[k+1]:PL.RESULTS; const j=idxOf(nx); if(j>=0){ goto(j); return; } } }
  if(PL.cur>=N-1){ toast('This is the last slide ('+N+'). Use the menu to revisit any slide.'); return; } goto(PL.cur+1); };
PL.prev=function(){ if(navBusy()){ PL.log('prev ignored (busy)'); return; } if(PL.cur<=0) return; goto(PL.cur-1); };
PL.goto=goto;
PL.curSL=()=>frameSL(curFrame);
PL.isIdle=()=>!pending&&!!curFrame&&!!(frameSL(curFrame)&&frameSL(curFrame).ready);
PL.hotPoint=(id)=>{ const sl=frameSL(curFrame); const h=sl.hot.find(h=>h.id===id); if(!h) return null; sl.refreshHot(); const r=h.el.getBoundingClientRect(); const fr=curFrame.getBoundingClientRect(); const s=fr.width/960; return {x:fr.left+(r.left+r.width/2)*s,y:fr.top+(r.top+r.height/2)*s,en:h.enabled}; };
PL.elPoint=(sel,idx)=>{ const d=curFrame.contentDocument; const e=[...d.querySelectorAll(sel)][idx||0]; if(!e) return null; const r=e.getBoundingClientRect(); const fr=curFrame.getBoundingClientRect(); const s=fr.width/960; return {x:fr.left+(r.left+r.width/2)*s,y:fr.top+(r.top+r.height/2)*s,l:fr.left+r.left*s,t:fr.top+r.top*s,w:r.width*s,h:r.height*s}; };
$('nextBtn').onclick=()=>PL.next(); $('prevBtn').onclick=()=>PL.prev();
$('replayBtn').onclick=()=>goto(PL.cur);
$('playBtn').onclick=()=>{ const sl=frameSL(curFrame); if(sl) sl.toggle(); };
let tt; function toast(m){ const t=$('toast'); t.textContent=m; t.classList.add('on'); clearTimeout(tt); tt=setTimeout(()=>t.classList.remove('on'),3200); }
PL.toast=toast;
// ------------------------------------------------------------- timeline / seekbar
const fill=$('seekFill'), knob=$('seekKnob'), seek=$('seek'); let dragging=false, lastDur=0;
const fmt=t=>{ t=Math.max(0,t); const m=Math.floor(t/60), s=Math.floor(t%60); return m+':'+String(s).padStart(2,'0'); };
function paint(local,dur){ const f=dur>0?Math.max(0,Math.min(1,local/dur)):0; fill.style.width=(f*100)+'%'; knob.style.left=(f*100)+'%'; $('time').textContent=fmt(local)+' / '+fmt(dur); }
PL.timeline=function(n,local,dur,playing){ if(!curFrame||SLIDES[PL.cur].n!==n||pending) return; lastDur=dur; $('playBtn').classList.toggle('playing',playing); if(!dragging) paint(local,dur); };
function seekAt(ev){ const r=$('seekTrack').getBoundingClientRect(); const f=Math.max(0,Math.min(1,(ev.clientX-r.left)/r.width)); const sl=frameSL(curFrame); if(sl&&lastDur){ sl.seek(f*lastDur); paint(sl.local,lastDur);} }
seek.addEventListener('pointerdown',ev=>{ ev.preventDefault(); dragging=true; seek.setPointerCapture(ev.pointerId); seekAt(ev); });
seek.addEventListener('pointermove',ev=>{ if(dragging) seekAt(ev); });
const endDrag=ev=>{ if(!dragging)return; dragging=false; seekAt(ev); };
seek.addEventListener('pointerup',endDrag); seek.addEventListener('pointercancel',endDrag);
seek.addEventListener('keydown',ev=>{ const sl=frameSL(curFrame); if(!sl||!sl.active)return; if(ev.key==='ArrowRight'){sl.seek(sl.local+5);ev.preventDefault();} if(ev.key==='ArrowLeft'){sl.seek(sl.local-5);ev.preventDefault();} });
document.addEventListener('keydown',ev=>{ if(ev.target.tagName==='TEXTAREA'||ev.target===seek) return; if(ev.key==='ArrowRight'&&ev.altKey){PL.next();} if(ev.key==='ArrowLeft'&&ev.altKey){PL.prev();} });
// ------------------------------------------------------------- start (first tap unlocks audio on phones)
$('startBtn').onclick=()=>{
  audio.src='media/silence.mp3'; const p=audio.play(); if(p&&p.catch)p.catch(()=>{});
  PL.started=true; $('start').style.display='none'; layout();
  const sl=frameSL(curFrame); if(sl&&sl.ready) sl.start();
};
const q=new URLSearchParams(location.search); const startAt=q.get('qa')==='1'?Math.max(0,Math.min(N-1,(parseInt(q.get('slide'),10)||1)-1)):0; // deep links are for QA only (learners start at slide 1)
goto(startAt);
})();
