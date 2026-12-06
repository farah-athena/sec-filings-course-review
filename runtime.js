/* In-slide runtime for the Guide to SEC Filings web preview.
   Turns the timed preview HTML into a clickable slide: base timeline + one timeline per layer,
   each driven by its own voiceover clip (audio lives in the player so mobile unlock works once). */
(function(){
'use strict';
const C=window.SLIDE_CFG, W=window, D=document;
const PL=(W.parent&&W.parent!==W&&W.parent.PL)?W.parent.PL:null;
const S=D.querySelector('.slide');
const log=(...a)=>{ if(PL&&PL.log) PL.log('['+C.n+'] '+a.join(' ')); };
// freeze everything as early as possible
D.getAnimations().forEach(a=>{try{a.pause();a.currentTime=0;}catch(e){}});
const EPS=0.011;
(C.clips||[]).forEach(c=>{ c.src=new URL(c.src,location.href).href; });
const SL=W.SL={cfg:C,ready:false,segs:[],active:null,playing:false,local:0,hot:[],visited:{},log:[],gate:{open:false,baseDone:false}};
const REVISIT=!!(PL&&PL.done&&PL.done.has(C.n)); // slide already completed earlier: Next open, free seeking
function nameOf(a){return a.animationName||(a.id||'');}
function timing(a){const t=a.effect.getTiming();return {delay:(t.delay||0)/1000,dur:(typeof t.duration==='number'?t.duration:0)/1000,iter:t.iterations};}
function effOpacity(el){let o=1;for(let e=el;e&&e!==D.documentElement;e=e.parentElement){const cs=getComputedStyle(e);if(cs.display==='none'||cs.visibility==='hidden')return 0;o*=parseFloat(cs.opacity);if(o<0.02)return 0;}return o;}
function inPvl(el){for(let e=el;e&&e!==S;e=e.parentElement){if(e.classList&&e.classList.contains('pvl'))return e;}return null;}
function depth(el){let d=0;for(let e=el;e&&e!==S;e=e.parentElement)d++;return d;}
// ---------------------------------------------------------------- audio / clock
function clipAudio(seg){return seg.clip||null;}
let failTok=null;
function wantAudio(){
  const seg=SL.active; if(!PL) return;
  if(!seg||!SL.playing||!seg.clip){PL.stopAudio(C.n);return;}
  const off=seg.clip.start-seg.S, w=SL.local-off;
  if(w<0||w>=seg.clip.dur-0.03){PL.stopAudio(C.n);return;}
  const st=PL.audioState(C.n,seg.clip.src);
  if(st.mine&&st.ended) return;
  if(!st.mine||st.paused){ if(failTok!==seg.tok+':'+seg.clip.src) { const ok=PL.playClip(C.n,seg.clip.src,w,()=>{failTok=seg.tok+':'+seg.clip.src;log('audio blocked/failed',seg.clip.src);}); } return; }
  if(st.ready){ const d=st.t-w; if(Math.abs(d)>0.35){ if(st.seeking) return; SL.local=st.t+off; } else SL.local=st.t+off; }
}
let last=performance.now();
function frame(now){
  const dt=Math.min(0.25,(now-last)/1000); last=now;
  const seg=SL.active;
  if(seg&&SL.playing){
    SL.local+=dt;
    wantAudio();
    if(SL.local>(seg.maxSeen||0)) seg.maxSeen=Math.min(SL.local,seg.dur);
    if(SL.local>=seg.dur){SL.local=seg.dur;SL.playing=false;applySeg(seg,SL.local);segEnded(seg);if(PL)PL.stopAudio(C.n);}
    else applySeg(seg,SL.local);
    if(seg.video) syncVideo(seg);
  } else if(seg&&seg.video) syncVideo(seg);
  if(PL&&PL.timeline) PL.timeline(C.n,seg?SL.local:0,seg?seg.dur:0,SL.playing,seg?seg.label:'');
  if(SL.ready&&SL.started) checkGate();
  requestAnimationFrame(frame);
}
// ---------------------------------------------------------------- segments
function applySeg(seg,local){
  const T=(seg.S+local)*1000;
  for(const a of seg.anims){ try{a.currentTime=T;}catch(e){} }
  if(seg.kind==='base'||seg.kind==='click'||seg.kind==='auto') for(const a of SL.globalAnims){ try{a.currentTime=T;}catch(e){} }
  for(const tk of SL.ticks){ if(!tk.done&&tk.owner===seg&&local>=tk.at) popTick(tk); }
  if(seg.onTime) seg.onTime(local);
}
function setSeg(seg,local){const T=(seg.S+local)*1000;for(const a of seg.anims){try{a.currentTime=T;}catch(e){}}}
function popTick(tk){tk.done=true;try{tk.anim.currentTime=tk.delay*1000;tk.anim.play();}catch(e){}}
function finishSeg(seg){ setSeg(seg,seg.dur); markVisited(seg); }
function hideTransient(seg){ for(const a of seg.transAnims){try{a.currentTime=0;}catch(e){}} }
function markVisited(seg){ if(seg.kind!=='click'&&seg.kind!=='auto')return; if(!seg.started)return; seg.visited=true; for(const tk of SL.ticks) if(tk.owner===seg&&!tk.done) popTick(tk); }
function segEnded(seg){
  seg.complete=true; seg.maxSeen=seg.dur; if(seg.kind==='base') SL.gate.baseDone=true;
  if(seg.kind==='click'||seg.kind==='auto') markVisited(seg);
  if(seg.onEnd) seg.onEnd();
  // auto layers (e.g. "Which number would you trust?") once every click layer is visited
  const clickSegs=SL.segs.filter(s=>s.kind==='click');
  if(clickSegs.length&&clickSegs.every(s=>s.visited)){
    const nxt=SL.segs.find(s=>s.kind==='auto'&&!s.started);
    if(nxt){ activate(nxt,{auto:true}); }
  }
  refreshHot();
}
function activate(seg,opt={}){
  const prev=SL.active;
  if(prev&&prev!==seg){
    if(prev.kind==='base') { setSeg(prev,prev.dur); SL.gate.baseDone=true; /* learner moved on to a layer */ }
    else finishSeg(prev);
    if(prev.onLeave) prev.onLeave();
  }
  if(seg.kind==='click'){
    for(const s of SL.segs){ if(s!==seg&&s.kind==='click'&&s.started){ finishSeg(s); hideTransient(s);} }
    if(SL.base&&SL.base!==seg) setSeg(SL.base,SL.base.dur);
  }
  seg.started=true; seg.tok=(seg.tok||0)+1; failTok=null;
  if(seg.transAnims) {/* restart from local 0 */}
  SL.active=seg; SL.local=0; SL.playing=true; applySeg(seg,0);
  if(seg.onStart) seg.onStart();
  log('activate',seg.label);
  wantAudio();
  refreshHot();
}
SL.activate=activate;
// ---------------------------------------------------------------- Next gate
// Next opens when the base narration has played AND every click layer has been opened (auto layers must have played too).
// Question slides: when the answer has been submitted. Results slide: immediately. A completed slide stays open on revisits.
function gateReady(){
  const k=C.kind;
  if(k==='results') return true;
  if(PL&&PL.quiz&&PL.quiz.review) return true;
  if(k==='mcq'||k==='dragdrop') return SL.result!==undefined;
  if(!SL.gate.baseDone) return false;
  return SL.segs.every(s=>(s.kind!=='click'&&s.kind!=='auto')||s.visited);
}
function checkGate(){
  if(SL.gate.open) return;
  if(REVISIT){ SL.gate.open=true; if(PL&&PL.gateOpen) PL.gateOpen(C.n,{cue:false}); return; }
  if(SL.playing&&!(C.kind==='mcq'||C.kind==='dragdrop'||C.kind==='results')) return;   // let the current narration finish first
  if(!gateReady()) return;
  SL.gate.open=true; SL.gate.at=performance.now(); log('gate open');
  const q=(C.kind==='mcq'||C.kind==='dragdrop'||C.kind==='results');
  if(PL&&PL.gateOpen) PL.gateOpen(C.n,{cue:!q});
}
SL.checkGate=checkGate;
// ---------------------------------------------------------------- player API
SL.play=function(){ if(!SL.active)return; if(SL.local>=SL.active.dur-0.01){ SL.local=0; applySeg(SL.active,0);} SL.playing=true; failTok=null; };
SL.pause=function(){ SL.playing=false; if(PL)PL.stopAudio(C.n); };
SL.toggle=function(){ log('toggle '+(SL.playing?'pause':'play')); SL.playing?SL.pause():SL.play(); };
SL.seek=function(t,force){ const seg=SL.active; if(!seg)return; let lim=seg.dur; if(!force&&!REVISIT&&!seg.complete) lim=Math.max(SL.local,seg.maxSeen||0); if(force) seg.maxSeen=Math.max(seg.maxSeen||0,Math.min(t,seg.dur)); SL.local=Math.max(0,Math.min(lim,t)); applySeg(seg,SL.local); failTok=null; if(PL){ const st=PL.audioState(C.n,seg.clip&&seg.clip.src); if(st.mine&&seg.clip){ const w=SL.local-(seg.clip.start-seg.S); if(w>=0&&w<seg.clip.dur) PL.seekAudio(C.n,w); else PL.stopAudio(C.n);} } if(seg.video)syncVideo(seg,true); };
SL.start=function(){ if(SL.started)return; SL.started=true; activate(SL.base); };
SL.stop=function(){ SL.playing=false; if(PL)PL.stopAudio(C.n); const v=D.querySelector('video'); if(v)v.pause(); };
// ---------------------------------------------------------------- hotspots
let hotLayer;
function topVisibleAt(x,y){
  D.body.classList.add('sl-probe'); const els=D.elementsFromPoint(x,y); D.body.classList.remove('sl-probe');
  for(const e of els){ if(e.closest&&e.closest('.slhot-layer'))continue; if(e===S||e===D.body||e===D.documentElement)return null; if(effOpacity(e)>0.4) return e; }
  return null;
}
function isVeil(e){ for(let x=e;x&&x!==S;x=x.parentElement){ if(x.__veil) return true; } return false; }
function transOwner(e){ for(let x=e;x&&x!==S;x=x.parentElement){ if(x.__trans) return x.__trans; } return null; }
function buttonFor(e){ let b=e; while(b&&b.parentElement&&b.parentElement!==S){ const r=b.getBoundingClientRect(); if(r.width>=36&&r.height>=28) break; b=b.parentElement; } return b; }
function addHot(h){
  const el=D.createElement('div'); el.className='slhot'; el.setAttribute('role','button'); el.tabIndex=-1; el.dataset.id=h.id; el.title=h.label||'';
  el.addEventListener('click',ev=>{ev.preventDefault();ev.stopPropagation(); if(!h.enabled)return; log('click',h.id); h.fire();});
  hotLayer.appendChild(el); h.el=el; SL.hot.push(h); return h;
}
function placeHot(h){
  let r=null;
  if(h.target){ r=h.target.getBoundingClientRect(); if(r.width<12||r.height<12){ if(h.lastRect) r=h.lastRect; } else h.lastRect={left:r.left,top:r.top,width:r.width,height:r.height}; }
  else if(h.rect){ r=h.rect; }
  if(!r){h.el.style.display='none';return;}
  const el=h.el; el.style.left=r.left+'px'; el.style.top=r.top+'px'; el.style.width=r.width+'px'; el.style.height=r.height+'px';
  if(h.target){ el.style.borderRadius=getComputedStyle(h.target).borderRadius; }
}
function refreshHot(){
  for(const h of SL.hot){
    let en=true;
    if(h.check) en=h.check();
    else if(h.target){
      if(effOpacity(h.target)<0.5) en=false;
      else { const r=h.target.getBoundingClientRect(); const t=topVisibleAt(r.left+r.width/2,r.top+r.height/2);
        if(!t) en=false; else if(isVeil(t)) en=false; else { const o=transOwner(t); if(o&&o!==h.seg&&!(h.target.contains(t)||t.contains(h.target))) en=false; } }
    }
    h.enabled=en; placeHot(h); h.el.style.display=en?'block':'none';
  }
}
SL.refreshHot=refreshHot;
setInterval(()=>{ if(SL.ready) refreshHot(); },120);
// ---------------------------------------------------------------- build model
function init(){
  const st=D.createElement('style');
  st.textContent=`.slhot-layer{position:absolute;left:0;top:0;width:960px;height:540px;z-index:9000;pointer-events:none}
  .slhot{position:absolute;pointer-events:auto;cursor:pointer;-webkit-tap-highlight-color:transparent;border-radius:10px}
  @media (hover:hover){.slhot:hover{background:rgba(96,225,213,.22)}}
  .slhot:active{background:rgba(96,225,213,.30)}
  .sl-btn{cursor:pointer}
  @media (hover:hover){.submit.sl-on:hover{background:#00959a!important}.cont:hover{background:#ff7c6b!important}}
  .cont:active{background:#ff6164!important}
  .pvl{pointer-events:none}
  .sl-shown .cont{pointer-events:auto}
  body.sl-probe .pvl{pointer-events:auto!important}
  html,body{touch-action:manipulation}`;
  D.head.appendChild(st);
  hotLayer=D.createElement('div'); hotLayer.className='slhot-layer'; S.appendChild(hotLayer);
  const kind=C.kind;
  if(HOOKS[kind]&&HOOKS[kind].pre) HOOKS[kind].pre();
  // remove preview-only hover veils (inn just before a click, out at the click)
  const clickTs=(C.clicks||[]).map(c=>c[0]);
  D.querySelectorAll('.pvl').forEach(e=>{ const s=e.getAttribute('style')||''; if(/rgba\(96,\s*225,\s*213,\s*\.22\)|inset 0 0 0 4px #60e1d5/.test(s)){ e.remove(); return; }
    const an=e.getAnimations(); if(an.length===2){ const [i,o]=[an.find(x=>nameOf(x)==='inn'),an.find(x=>nameOf(x)==='out')]; if(i&&o){ const ti=timing(i).delay, to=timing(o).delay; if(clickTs.some(c=>Math.abs(to-c)<0.03)&&Math.abs(to-ti-0.4)<0.05) e.remove(); } } });
  // all animations
  let all=D.getAnimations().filter(a=>a.effect&&a.effect.target);
  const clips=C.clips.slice();
  const base=clips.find(c=>c.name==='base')||null;
  const clicks=(C.clicks||[]).map(c=>({t:c[0],x:c[1],y:c[2]}));
  const segs=[]; const bseg={kind:'base',label:'Slide',S:0,clip:base,anims:[],transAnims:[]}; segs.push(bseg);
  const usedClicks=new Set();
  for(const c of clips){ if(c===base)continue; if(C.kind==='slider'&&/^S\d+_/.test(c.name))continue;
    const k=clicks.findIndex(k=>k.t<c.start&&c.start-k.t<1.0);
    if(k>=0){ usedClicks.add(k); segs.push({kind:'click',label:c.name.replace(/^L\d+_/,''),S:clicks[k].t,clip:c,click:clicks[k],anims:[],transAnims:[]}); }
    else segs.push({kind:'auto',label:c.name.replace(/^L\d+_/,''),S:c.start-0.35,clip:c,anims:[],transAnims:[]});
  }
  const actions=clicks.filter((c,i)=>!usedClicks.has(i));
  segs.sort((a,b)=>a.S-b.S);
  const bounds=[...segs.map(s=>s.S),...actions.map(a=>a.t)].sort((a,b)=>a-b);
  const Dur=C.D||Math.max(...all.map(a=>{const t=timing(a);return (t.iter===Infinity?0:t.delay+t.dur*(t.iter||1));}),base?base.start+base.dur+0.6:1);
  for(const s of segs){ const nb=bounds.find(b=>b>s.S+0.01); s.dur=Math.max(0.5,(nb!==undefined?nb:Dur)-s.S); }
  if(base&&segs.length>1){ /* base ends at the first click */ }
  SL.segs=segs; SL.base=bseg; SL.D=Dur; SL.actions=actions;
  // native-running animations (Ken Burns, infinite loops)
  SL.globalAnims=[]; SL.ticks=[]; SL.parked=[];
  const segFor=t=>{let r=segs[0];for(const s of segs){if(t>=s.S-EPS)r=s;}return r;};
  const switchOut=(t)=>bounds.some(b=>t>=b-0.06&&t<=b+0.36&&b>0.5);
  const own=new Map();
  const H=HOOKS[kind]||{};
  const pinned=H.pin?H.pin(segs):new Map(); // anim -> seg (by containment)
  for(const a of all){
    const nm=nameOf(a), t=timing(a), tg=a.effect.target;
    if(t.iter===Infinity||nm==='kb'||nm==='spin'||nm==='bob'){ try{a.play();}catch(e){} continue; }
    if(pinned.has(a)){ const s=pinned.get(a); if(s==='park'){ SL.parked.push(a); try{a.currentTime=0;}catch(e){} } else if(s&&s.anims) s.anims.push(a); else { try{a.cancel();}catch(e){} } continue; }
    if(H.skip&&H.skip(a)){ continue; }
    if(t.delay<0.01&&t.dur>=Dur*0.85&&t.dur>8){ SL.globalAnims.push(a); continue; }
    if(tg.classList&&tg.classList.contains('tick')){ SL.ticks.push({anim:a,el:tg,delay:t.delay,t:t.delay}); continue; }
    const s=segFor(t.delay); s.anims.push(a); a.__seg=s; a.__nm=nm; a.__t=t;
  }
  // element owners + transient (layer) elements
  for(const s of segs){ for(const a of s.anims){ if(a.__nm==='out')continue; const e=a.effect.target; const o=own.get(e); if(!o||a.__t.delay<o.t) own.set(e,{seg:s,t:a.__t.delay}); } }
  const ownerOf=e=>{ for(let x=e;x&&x!==S;x=x.parentElement){ const o=own.get(x); if(o) return o.seg; } return bseg; };
  const transEls=new Set(), sigs=new Set();
  for(const s of segs){ for(const a of s.anims.slice()){ if(a.__nm!=='out'||!switchOut(a.__t.delay))continue; const e=a.effect.target; const o=ownerOf(e);
      if(o&&o!==s&&(o.kind==='click')){ transEls.add(e); e.__trans=o; s.anims.splice(s.anims.indexOf(a),1); try{a.cancel();}catch(x){} sigs.add(e.className+'|'+depth(e)); } } }
  for(const s of segs){ if(s.kind!=='click')continue; for(const a of s.anims){ const e=a.effect.target; if(transEls.has(e)||!e.classList.contains('pvl')||e.classList.contains('tick'))continue; if(ownerOf(e)!==s)continue; if(sigs.has(e.className+'|'+depth(e))){ transEls.add(e); e.__trans=s; } } }
  for(const s of segs){ s.transAnims=s.anims.filter(a=>{ for(let x=a.effect.target;x&&x!==S;x=x.parentElement){ if(x.__trans===s) return true;} return false; }); }
  // veils that lock a button until an earlier step is visited (pvl with only an "out" animation)
  D.querySelectorAll('.pvl').forEach(e=>{ const an=e.getAnimations(); if(an.length===1&&nameOf(an[0])==='out'&&!e.classList.contains('tick')) e.__veil=true; });
  // ticks: owner = the layer whose audio ended most recently before the tick pops
  for(const tk of SL.ticks){ let best=null; for(const s of segs){ if(s.kind==='base'||!s.clip)continue; const ce=s.clip.start+s.clip.dur; if(ce<=tk.t+0.3&&(!best||ce>best.ce)) best={s,ce}; } tk.owner=best?best.s:null; tk.at=best?(best.ce-best.s.S):0; try{tk.anim.currentTime=0;}catch(e){} if(!tk.owner) SL.ticks=SL.ticks; }
  // base duration: until the first layer click (or slide end)
  // hotspots for layer clicks, found from the element under the preview click at its own time
  const probe=(t)=>{ for(const s of segs) setSeg(s,Math.max(0,Math.min(s.dur,t-s.S))); const before=segs.filter(s=>s.kind==='click'&&s.S<t-0.001); before.slice(0,-1).forEach(hideTransient); for(const a of SL.globalAnims){try{a.currentTime=t*1000;}catch(e){}} };
  for(const s of segs){ if(s.kind!=='click')continue; probe(s.S); const e=topVisibleAt(s.click.x,s.click.y); s.btn=e?buttonFor(e):null; if(!s.btn) log('no button for',s.label); }
  for(const a of actions){ probe(a.t-0.02); const e=topVisibleAt(a.x,a.y); a.btn=e?buttonFor(e):null; a.layer=e?transOwner(e):null; }
  for(const s of segs){ setSeg(s,0); } for(const a of SL.globalAnims){try{a.currentTime=0;}catch(e){}}
  for(const s of segs){ if(s.kind!=='click'||!s.btn)continue; addHot({id:'L:'+s.label,label:s.label,target:s.btn,seg:s,fire:()=>activate(s)}); }
  actions.forEach((a,i)=>{ if(a.layer){ // close button of a pop-up layer
      const r=a.btn.getBoundingClientRect(); const rect={left:r.left,top:r.top,width:r.width,height:r.height};
      addHot({id:'close'+i,label:'Close',rect,fire:()=>closeLayer(),check:()=>{ const t=topVisibleAt(a.x,a.y); const o=t&&transOwner(t); return !!(o&&o.started&&effOpacity(t)>0.5); }});
    }});
  if(H.post) H.post(segs);
  for(const s of segs){ setSeg(s,0); }
  SL.ready=true; refreshHot();
  log('ready segs='+segs.map(s=>s.kind+':'+s.label+'@'+s.S.toFixed(2)+'+'+s.dur.toFixed(2)+'('+s.anims.length+'/'+s.transAnims.length+')').join(' '));
  requestAnimationFrame(frame);
  if(PL&&PL.slideReady) PL.slideReady(C.n);
}
function closeLayer(){
  const seg=SL.segs.find(s=>s.kind==='click'&&s.started&&s.transAnims.some(a=>effOpacity(a.effect.target)>0.3));
  if(!seg) return; finishSeg(seg); hideTransient(seg); if(SL.active===seg){ SL.playing=false; if(PL)PL.stopAudio(C.n);} refreshHot(); segEnded(seg);
}
SL.closeLayer=closeLayer;
SL.visibleLayers=function(){ return SL.segs.filter(s=>s.transAnims&&s.transAnims.length&&s.transAnims.some(a=>{const t=a.effect.target; return t.__trans===s&&effOpacity(t)>0.3;})).map(s=>s.label); };
SL.effOpacity=effOpacity;
SL.info=function(){ return {n:C.n,kind:C.kind,gate:SL.gate.open,baseDone:SL.gate.baseDone,maxSeen:SL.active&&(SL.active.maxSeen||0),active:SL.active&&SL.active.label,activeKind:SL.active&&SL.active.kind,playing:SL.playing,local:SL.local,dur:SL.active&&SL.active.dur,
  hot:SL.hot.map(h=>({id:h.id,en:h.enabled})),segs:SL.segs.map(s=>({kind:s.kind,label:s.label,started:!!s.started,visited:!!s.visited,clip:s.clip&&s.clip.src})),vis:SL.visibleLayers(),
  ticks:SL.ticks.map(t=>({owner:t.owner&&t.owner.label,done:!!t.done}))}; };
// ---------------------------------------------------------------- video (slide 1)
function syncVideo(seg,force){ const v=seg.video; if(!v)return; const want=SL.local; if(want>=v.duration-0.05||!SL.playing){ if(!v.paused)v.pause(); if(force||Math.abs(v.currentTime-Math.min(want,v.duration||want))>0.2){ try{v.currentTime=Math.min(want,(v.duration||99)-0.05);}catch(e){} } return; }
  if(v.paused){ try{v.currentTime=want;}catch(e){} const p=v.play(); if(p&&p.catch)p.catch(()=>{}); }
  else if(Math.abs(v.currentTime-want)>0.45&&performance.now()-(v.__lastSync||0)>1200){ v.__lastSync=performance.now(); try{v.currentTime=want;}catch(e){} } }
// ---------------------------------------------------------------- per-kind hooks
const ICON_X='<svg class="abs ic24" style="width:28px;height:28px;left:9px;top:9px" viewBox="0 0 24 24" stroke="#02373d" stroke-width="2.6" fill="none" stroke-linecap="round"><path d="M7 7l10 10M17 7L7 17"/></svg>';
function feedbackPair(cfg){
  // the preview has only the Correct layer: clone it for Incorrect (coral bar, x icon, dark text)
  const fbC=[...D.querySelectorAll('.pvl')].find(e=>e.querySelector('.fb'));
  const fbI=fbC.cloneNode(true);
  fbI.querySelector('.fbbar').style.background='#ff7c6b'; const ic=fbI.querySelector('.fbic'); ic.style.background='#ff7c6b';
  fbI.querySelectorAll('.fb > svg').forEach(s=>s.remove()); ic.innerHTML=ICON_X;
  fbI.querySelector('.fbt').textContent='Incorrect'; fbI.querySelector('.fbx').textContent=cfg.incorrect;
  fbC.parentElement.insertBefore(fbI,fbC.nextSibling);
  [fbC,fbI].forEach(f=>{ f.querySelectorAll('.cont').forEach(b=>{ b.style.animation='none'; b.classList.add('sl-btn'); b.style.zIndex=5; b.addEventListener('click',ev=>{ev.stopPropagation(); log('click continue'); if(PL)PL.next();}); }); });
  return {fbC,fbI};
}
function submitBtn(){ const b=D.querySelector('.submit'); b.style.animation=b.style.animation.replace(/,\s*subon[^,]*/,''); b.classList.add('sl-btn'); return b; }
function showFeedback(fb,ok,startT){
  const seg={kind:'fb',label:ok?'Correct':'Incorrect',S:startT,dur:3.2,clip:null,anims:[],transAnims:[]};
  seg.anims=SL.parked.filter(a=>a.effect&&a.effect.target&&fb.contains(a.effect.target));
  fb.classList.add('sl-shown'); SL.segs.push(seg); activate(seg);
}
function reviewBanner(){ const b=D.createElement('div'); b.className='abs sl-review'; b.textContent='Reviewing your answer';
  b.style.cssText='right:24px;top:84px;height:26px;padding:0 14px;border-radius:13px;background:#defcf9;color:#02373d;font:600 12.5px/26px "Public Sans",Arial,sans-serif;z-index:35';
  S.appendChild(b); const st=D.createElement('style'); st.textContent='.opt.rv-ok{border-color:#00959a!important;box-shadow:0 0 0 3px rgba(96,225,213,.9)} .opt.rv-ok::after{content:"Correct answer";position:absolute;right:14px;top:20px;font:700 12px/20px "Public Sans",Arial,sans-serif;color:#02373d;background:#60e1d5;border-radius:10px;padding:0 8px}'; D.head.appendChild(st); }
function reviewFeedback(base,a,startT){ const ok=!!(a&&a.ok); const fb=ok?SL.fb.fbC:SL.fb.fbI; if(!a){ fb.querySelector('.fbx').textContent='You did not answer this question. '+fb.querySelector('.fbx').textContent; }
  let shown=false; const go=()=>{ if(shown)return; shown=true; showFeedback(fb,ok,startT); };
  const prev=base.onEnd; base.onEnd=()=>{ if(prev)prev(); go(); }; base.dur=Math.min(base.dur,1.6); SL.reviewed=ok?'correct':'incorrect'; }
const HOOKS={
 title:{
  pre(){ D.getElementById('cur')&&D.getElementById('cur').remove();
    ['ring','circle','dot1','dot2'].forEach(c=>{const e=D.querySelector('.'+c); if(e) e.style.display='none';});
    const v=D.createElement('video'); v.className='abs'; v.muted=true; v.setAttribute('muted',''); v.setAttribute('playsinline',''); v.setAttribute('webkit-playsinline',''); v.preload='auto';
    v.poster='../media/video/slide01-maya-poster.jpg'; v.innerHTML='<source src="../media/video/slide01-maya.mp4" type="video/mp4"><source src="../media/video/slide01-maya.webm" type="video/webm">';
    v.style.cssText='left:560px;top:0;width:400px;height:540px;object-fit:cover;z-index:1;background:#ffe7d9';
    const anchor=D.querySelector('.dot2'); anchor.parentElement.insertBefore(v,anchor.nextSibling);
    D.querySelectorAll('.front').forEach(e=>{ if(getComputedStyle(e).zIndex==='auto') e.style.zIndex=2; e.style.position=e.style.position||''; });
    SL.video=v; },
  post(segs){ segs[0].video=SL.video; segs[0].dur=C.D;
    const cta=D.querySelector('.cta'); cta.classList.add('sl-btn');
    addHot({id:'start',label:'Start the course',target:cta,fire:()=>{ if(PL)PL.next(); },check:()=>effOpacity(cta)>0.5}); }
 },
 mcq:{
  pre(){ D.querySelectorAll('.opt.sel.pvl').forEach(e=>e.remove()); SL.fb=feedbackPair(C); },
  pin(segs){ const m=new Map(); D.getAnimations().forEach(a=>{const t=a.effect&&a.effect.target; if(!t)return; if(SL.fb.fbC.contains(t)||SL.fb.fbI.contains(t)) m.set(a,'park');}); return m; },
  post(segs){
    const base=segs[0]; base.dur=3.0;
    // feedback animations: re-collect them (pinned/cancelled above) by restyling later
    const opts=[...D.querySelectorAll('.opt')];
    // shuffle answer order (Storyline: shuffle ON)
    const tops=opts.map(o=>o.style.top); const order=tops.map((t,i)=>i).sort(()=>Math.random()-0.5); opts.forEach((o,i)=>o.style.top=tops[order[i]]);
    let sel=null, done=false; const sub=submitBtn(); sub.style.opacity=''; 
    const upd=()=>{ sub.classList.toggle('sl-on',!!sel); sub.style.filter=sel?'':'grayscale(.6) opacity(.55)'; };
    opts.forEach(o=>{ addHot({id:'opt:'+o.querySelector('.ot').textContent.trim(),label:o.querySelector('.ot').textContent.trim(),target:o,check:()=>!done&&effOpacity(o)>0.5,fire:()=>{ opts.forEach(x=>{x.classList.remove('sel');x.querySelector('.rad').classList.remove('on');}); o.classList.add('sel'); o.querySelector('.rad').classList.add('on'); sel=o; upd(); }}); });
    upd();
    if(PL&&PL.quiz&&PL.quiz.review){ done=true; const a=PL.quiz.ans[C.n]; reviewBanner();
      opts.forEach(o=>{ if(o.querySelector('.ot').textContent.trim()===C.correct){ o.classList.add('rv-ok'); } if(a&&o.querySelector('.ot').textContent.trim()===a.choice){ o.classList.add('sel'); o.querySelector('.rad').classList.add('on'); sel=o; } });
      sub.style.display='none'; reviewFeedback(base,a,4.5); return; }
    addHot({id:'submit',label:'Submit',target:sub,check:()=>!done&&!!sel&&effOpacity(sub)>0.5,fire:()=>{ done=true; const ok=sel.querySelector('.ot').textContent.trim()===C.correct; log('submit',ok?'correct':'incorrect'); SL.result=ok; if(PL&&PL.answer)PL.answer(C.n,ok,sel.querySelector('.ot').textContent.trim()); showFeedback(ok?SL.fb.fbC:SL.fb.fbI,ok,4.5); }});
  }
 },
 dragdrop:{
  pre(){ SL.fb=feedbackPair(C); },
  pin(segs){ const m=new Map(); D.getAnimations().forEach(a=>{const t=a.effect&&a.effect.target; if(!t)return; if(SL.fb.fbC.contains(t)||SL.fb.fbI.contains(t)) m.set(a,'park'); if(/^dg\d/.test(a.animationName||'')) m.set(a,null); if(t.classList&&t.classList.contains('okb')) m.set(a,null); }); return m; },
  post(segs){
    const base=segs[0]; base.dur=(C.clips&&C.clips[0]&&C.clips[0].dur)?Math.round((C.clips[0].dur+0.45)*100)/100:50.6; // VO end + 0.45 s
    const cards=[...D.querySelectorAll('.dwrap')], zones=[...D.querySelectorAll('.dz')], oks=[...D.querySelectorAll('.okb')];
    const sub=submitBtn(); const correct=[0,1,2,3,4,5]; // card A->Level 2 ... F->Level 6 (zones in the same order)
    const place=new Array(cards.length).fill(-1); let done=false;
    oks.forEach(o=>{o.style.animation='none';o.style.opacity=0;});
    const cardTop=cards.map(c=>parseFloat(c.style.top)); const zoneTop=zones.map(z=>parseFloat(z.style.top));
    function setPos(i,z,anim){ const c=cards[i]; c.style.transition=anim?'translate .25s ease, scale .25s ease':'none'; if(z<0){c.style.translate='0px 0px';c.style.scale='1';} else {c.style.translate=`576px ${zoneTop[z]-cardTop[i]}px`; c.style.scale='.76';} }
    cards.forEach((c,i)=>{ c.style.animation='none'; c.style.touchAction='none'; c.style.cursor='grab'; setPos(i,-1,false); const inner=c.firstElementChild;
      let drag=null;
      c.addEventListener('pointerdown',ev=>{ if(done||!SL.dragOK)return; ev.preventDefault(); c.setPointerCapture(ev.pointerId); const r=c.getBoundingClientRect(); drag={x0:ev.clientX,y0:ev.clientY,tr:(c.style.translate||'0px 0px').split(' ').map(parseFloat)}; c.style.transition='none'; c.style.zIndex=50; c.style.cursor='grabbing'; c.style.scale='1.03'; });
      c.addEventListener('pointermove',ev=>{ if(!drag)return; const dx=ev.clientX-drag.x0, dy=ev.clientY-drag.y0; c.style.translate=`${drag.tr[0]+dx}px ${(drag.tr[1]||0)+dy}px`; });
      const end=ev=>{ if(!drag)return; drag=null; c.style.cursor='grab'; c.style.zIndex=10+i; const r=c.getBoundingClientRect(); const cx=ev.clientX, cy=ev.clientY;
        let hit=-1; zones.forEach((z,k)=>{ const zr=z.getBoundingClientRect(); if(cx>=zr.left-20&&cx<=zr.right+20&&cy>=zr.top-12&&cy<=zr.bottom+12) hit=k; });
        if(hit<0){ const ccx=r.left+r.width/2, ccy=r.top+r.height/2; zones.forEach((z,k)=>{ const zr=z.getBoundingClientRect(); if(ccx>=zr.left&&ccx<=zr.right&&ccy>=zr.top&&ccy<=zr.bottom) hit=k; }); }
        if(hit>=0){ const other=place.indexOf(hit); if(other>=0&&other!==i){ place[other]=-1; setPos(other,-1,true);} place[i]=hit; } else place[i]=-1;
        setPos(i,place[i],true); log('drop',String.fromCharCode(65+i),'->',hit); };
      c.addEventListener('pointerup',end); c.addEventListener('pointercancel',end);
    });
    SL.dragOK=false; base.onTime=(l)=>{ if(l>=45.3) SL.dragOK=true; }; base.onEnd=()=>{SL.dragOK=true;};
    SL.dd={cards,zones,place};
    SL.ddPlace=(i,z)=>{ const other=place.indexOf(z); if(other>=0&&other!==i){place[other]=-1;setPos(other,-1,false);} place[i]=z; setPos(i,z,false); };
    addHot({id:'submit',label:'Submit',target:sub,check:()=>!done&&effOpacity(sub)>0.5,fire:()=>{ done=true; const ok=place.every((z,i)=>z===correct[i]); log('submit',ok?'correct':'incorrect');
      place.forEach((z,i)=>{ if(z===correct[i]){ const o=oks[z]; o.style.transition='opacity .2s'; o.style.opacity=1; } });
      cards.forEach(c=>c.style.cursor='default'); SL.result=ok; if(PL&&PL.answer)PL.answer(C.n,ok,place.slice()); showFeedback(ok?SL.fb.fbC:SL.fb.fbI,ok,58.56); }});
    if(PL&&PL.quiz&&PL.quiz.review){ done=true; const a=PL.quiz.ans[C.n]; reviewBanner(); sub.style.display='none';
      if(a&&a.choice) a.choice.forEach((z,i)=>{ if(z>=0) SL.ddPlace(i,z); if(z===correct[i]){ oks[z].style.opacity=1; } });
      cards.forEach(c=>c.style.cursor='default'); SL.dragOK=false; base.onTime=null; reviewFeedback(base,a,58.56); }
    // card drag is native pointer handling; hotspots must not cover the cards
  }
 },
 results:{
  pre(){ const sc=D.querySelector('.rs-succ'), fl=D.querySelector('.rs-fail'); fl.style.display=''; fl.style.opacity='0'; fl.style.animation=sc.style.animation; SL.fb={fbC:sc,fbI:fl}; },
  pin(segs){ const m=new Map(); D.getAnimations().forEach(a=>{const t=a.effect&&a.effect.target; if(!t)return; if(SL.fb.fbC.contains(t)||SL.fb.fbI.contains(t)) m.set(a,'park');}); return m; },
  post(segs){ const base=segs[0]; base.dur=5.0;
    if(PL&&PL.quiz) PL.quiz.review=false;
    const s=(PL&&PL.score)?PL.score():{pts:0,tot:0,pct:0,passPct:80,passPts:0,passed:false};
    SL.score=s; log('results',JSON.stringify(s));
    D.querySelectorAll('.v-pct').forEach(e=>e.textContent=s.pct+'%'); D.querySelectorAll('.v-pts').forEach(e=>e.textContent=s.pts);
    D.querySelectorAll('.v-passpct').forEach(e=>e.textContent=s.passPct+'%'); D.querySelectorAll('.v-passpts').forEach(e=>e.textContent=s.passPts);
    const fb=s.passed?SL.fb.fbC:SL.fb.fbI; (s.passed?SL.fb.fbI:SL.fb.fbC).style.display='none';
    let shown=false; const go=()=>{ if(shown)return; shown=true; showFeedback(fb,s.passed,1.3); SL.resultLayer=s.passed?'Success':'Failure'; };
    base.onTime=(l)=>{ if(l>=1.3) go(); }; base.onEnd=()=>go();
    fb.querySelectorAll('.rbtn').forEach(b=>{ b.classList.add('sl-btn'); const rev=b.classList.contains('rev');
      addHot({id:rev?'review':'retry',label:rev?'Review Quiz':'Retry Quiz',target:b,check:()=>shown&&effOpacity(b)>0.5,fire:()=>{ log(rev?'click review':'click retry'); if(PL) (rev?PL.reviewQuiz:PL.retryQuiz)(); }}); });
  }
 },
 reflect:{
  pre(){ const typ=[...D.querySelectorAll('.pvl')].find(e=>/typ/.test(e.innerHTML)); if(typ) typ.remove(); },
  post(segs){ segs[0].dur=Math.min(segs[0].dur,(C.clips[0].start+C.clips[0].dur)+1.2);
    // real text entry over the dashed box
    const box=[...S.querySelectorAll('div')].find(d=>{const cs=getComputedStyle(d); return cs.borderTopStyle==='dashed'&&d.offsetWidth>300&&d.offsetHeight>80;});
    if(!box){log('no text box');return;}
    const ph=[...box.querySelectorAll('div')].find(d=>/type your text here/i.test(d.textContent)); 
    const ta=D.createElement('textarea'); ta.className='sl-entry'; ta.placeholder=ph?ph.textContent:'type your text here'; if(ph) ph.remove();
    ta.style.cssText='position:absolute;left:44px;top:10px;right:12px;bottom:10px;border:0;outline:0;resize:none;background:transparent;font:15px/1.45 "Public Sans",Arial,sans-serif;color:#02373d;';
    box.appendChild(ta); ta.addEventListener('focus',()=>{box.style.boxShadow='0 0 0 3px #60e1d5';}); ta.addEventListener('blur',()=>{box.style.boxShadow='';});
    SL.entry=ta; }
 },
 slider:{
  skip(a){ return false; },
  post(segs){
    const res=[...S.querySelectorAll('div')].filter(d=>/^(3|5|10) years:/.test(d.textContent.trim())&&d.children.length===0);
    const keep=res.find(d=>/^5 years/.test(d.textContent.trim())); res.forEach(d=>{ if(d!==keep) d.remove(); });
    const try_=segs.find(s=>s.label==='tryit');
    // re-pin the kept result box: it fades in with the Try-it layer and stays
    if(keep){ keep.getAnimations().forEach(a=>{ if(a.animationName==='out'){ a.cancel(); for(const s of segs){const i=s.anims.indexOf(a); if(i>=0)s.anims.splice(i,1);} } }); }
    const thumb=[...S.querySelectorAll('div')].find(d=>/th20/.test(d.getAttribute('style')||'')); const fill=[...S.querySelectorAll('div')].find(d=>/fi20/.test(d.getAttribute('style')||''));
    [thumb,fill].forEach(e=>{ if(!e)return; e.getAnimations().forEach(a=>{ a.cancel(); const i=SL.globalAnims.indexOf(a); if(i>=0)SL.globalAnims.splice(i,1); }); e.style.animation='none'; });
    const PX={3:20,5:150,10:280}; const RES={3:'3 years: EU Co Year 1 profit $267m (expense $33m)',5:'5 years: EU Co Year 1 profit $280m (expense $20m)',10:'10 years: EU Co Year 1 profit $290m (expense $10m)'};
    let val=5; const setV=(v)=>{ val=v; thumb.style.left=PX[v]+'px'; fill.style.width=PX[v]+'px'; keep.textContent=RES[v]; };
    setV(5);
    if(try_) try_.dur=try_.clip.start+try_.clip.dur-try_.S+0.8;
    const track=thumb.parentElement; track.classList.add('sl-track'); track.style.pointerEvents='auto'; track.style.touchAction='none'; track.style.cursor='pointer'; thumb.style.cursor='grab';
    const clipFor=v=>C.clips.find(c=>c.name==='S'+v+'_years');
    const fireV=(v)=>{ if(v===SL.sval&&SL.sliderPlayed)return; SL.sval=v; SL.sliderPlayed=true; setV(v); log('slider',v); const c=clipFor(v); const seg={kind:'state',label:'slider '+v,S:0,dur:c.dur+0.4,clip:{...c,start:0.1},anims:[],transAnims:[]}; SL.segs.push(seg); activate(seg); };
    let drag=false;
    const xToV=(cx)=>{ const r=track.getBoundingClientRect(); const x=cx-r.left; let best=5,bd=1e9; for(const v of [3,5,10]){ const d=Math.abs(x-PX[v]-5); if(d<bd){bd=d;best=v;} } return {best,x}; };
    track.addEventListener('pointerdown',ev=>{ if(!SL.sliderOK)return; ev.preventDefault(); drag=true; track.setPointerCapture(ev.pointerId); const {x}=xToV(ev.clientX); thumb.style.left=Math.max(PX[3],Math.min(PX[10],x-5))+'px'; fill.style.width=thumb.style.left; });
    track.addEventListener('pointermove',ev=>{ if(!drag)return; const {x}=xToV(ev.clientX); const px=Math.max(PX[3],Math.min(PX[10],x-5)); thumb.style.left=px+'px'; fill.style.width=px+'px'; });
    const up=ev=>{ if(!drag)return; drag=false; const {best}=xToV(ev.clientX); thumb.style.transition='left .15s'; fill.style.transition='width .15s'; setTimeout(()=>{thumb.style.transition='';fill.style.transition='';},200); if(best!==val||!SL.sliderPlayed) fireV(best); else setV(best); };
    track.addEventListener('pointerup',up); track.addEventListener('pointercancel',up);
    // enlarge the touch target of the track
    const pad=D.createElement('div'); pad.style.cssText='position:absolute;left:-10px;top:-12px;width:320px;height:54px'; track.insertBefore(pad,track.firstChild);
    SL.sliderOK=false; if(try_){ try_.onStart=()=>{ SL.sliderOK=true; }; }
    SL.setSlider=(v)=>fireV(v);
  }
 }
};
if(D.readyState==='complete') setTimeout(init,0); else W.addEventListener('load',()=>setTimeout(init,0));
})();
