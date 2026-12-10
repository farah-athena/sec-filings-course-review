(function(){
const C=window.COURSE, Q=new URLSearchParams(location.search), SHOT=Q.get('shot');
const SL=[]; C.scenes.forEach(([n,ms],si)=>ms.forEach(m=>{m.scene=si;SL.push(m)}));
const byId={}; SL.forEach((m,i)=>{m.idx=i;byId[m.id]=m});
const stage=document.getElementById('stage'), cc=document.getElementById('cc'), nxt=document.getElementById('nxt');
let vars={}, cur=null, ccOn=false, started=!!SHOT, instant=!!SHOT;
document.getElementById('ttl').textContent=C.title;
if(SHOT) document.body.classList.add('shot');
// ---------- toc
const toc=document.getElementById('toc');
C.scenes.forEach(([n,ms])=>{const h=document.createElement('div');h.className='scn';h.textContent=n;toc.appendChild(h);
  ms.forEach(m=>{const b=document.createElement('button');b.className='sl';b.textContent=m.name;b.dataset.id=m.id;b.onclick=()=>{started=true;hideStart();go(m.id)};toc.appendChild(b)})});
const lvl=document.getElementById('lvl'); lvl.onchange=()=>{vars.Level2=lvl.checked};
// ---------- scale
function fit(){const w=stage.parentElement.clientWidth,h=stage.parentElement.clientHeight,s=SHOT?1:Math.min(w/960,h/540);
  stage.style.transform=`translate(${SHOT?0:(w-960*s)/2}px,${SHOT?0:(h-540*s)/2}px) scale(${s})`}
addEventListener('resize',fit); fit();
// ---------- objects
const px=pt=>pt*4/3;
function mk(o){const d=document.createElement('div');d.className='o';let x=o.x,y=o.y,w=o.w,h=o.h;
  if(o.kind==='pic'){const g=C.gfx[o.a];x-=g.m;y-=g.m;w+=2*g.m;h+=2*g.m;const im=new Image();im.src='gfx/'+g.f;im.alt=o.alt||'';im.draggable=false;d.appendChild(im)}
  else if(o.kind==='text'){d.classList.add('t');d.textContent=o.txt;d.style.fontSize=px(o.pt)+'px';d.style.color='#'+o.color;d.style.fontWeight=o.bold?700:400;d.style.textAlign=(o.align||'Center').toLowerCase()}
  else if(o.kind==='rr'){d.style.background='#'+o.fill;d.style.border=`${o.lw||2}px solid #${o.line}`;d.style.borderRadius=(0.1667*Math.min(o.w,o.h))+'px'}
  else if(o.kind==='btn'){d.classList.add('b');d.textContent=o.label;d.style.background='#'+o.fill;d.style.color='#'+o.color;d.style.fontSize=px(o.pt)+'px';d.style.borderRadius=(0.1667*Math.min(o.w,o.h))+'px';d.setAttribute('role','button')}
  d.style.left=x+'px';d.style.top=y+'px';d.style.width=w+'px';if(h!=null&&o.kind!=='text'||o.h!=null)d.style.height=h+'px';
  if(o.name)d.title='';d.dataset.name=o.name||'';
  if(o.click){d.classList.add('click');d.onclick=e=>{e.stopPropagation();run(o.click)}}
  d.classList.add('hid');return d}
// ---------- timelines
function TL(owner,objs,L,audio,onend,z){const el=document.createElement('div');el.style.cssText=`position:absolute;inset:0;z-index:${z};pointer-events:none`;
  const items=objs.map(o=>{const d=mk(o);d.style.pointerEvents='auto';el.appendChild(d);return {o,d,vis:false}});stage.appendChild(el);
  const t={owner,el,items,L,onend,ended:false,t0:null,audio:null,key:audio};
  if(audio&&!instant){const a=new Audio('vo/'+audio+'.mp3');t.audio=a;let st=false;const begin=()=>{if(!st){st=true;t.t0=performance.now()-(a.currentTime||0)*1000}};
    a.addEventListener('playing',begin);a.play().catch(()=>begin());setTimeout(begin,2500)} else t.t0=performance.now()-(instant?1e7:0);
  return t}
function kill(t){if(t.audio){t.audio.pause();t.audio.src=''}t.el.remove()}
function stepTL(t,now){if(t.t0==null)return;const ms=now-t.t0;
  for(const it of t.items){const s=it.o.start||0,e=it.o.end;const v=ms>=s&&(e==null||ms<e);
    if(v!==it.vis){it.vis=v;it.d.classList.toggle('hid',!v);if(v&&it.o.anim&&!instant){it.d.classList.remove('fade','fly');void it.d.offsetWidth;it.d.classList.add(it.o.anim==='fly'?'fly':'fade')}}}
  if(!t.ended&&ms>=t.L){t.ended=true;t.onend&&t.onend()}}
// ---------- slide
function go(id){const m=byId[id];if(!m)return;if(cur){kill(cur.base);Object.values(cur.lay).forEach(kill)}
  stage.innerHTML='';cc.style.display='none';
  const names=Object.keys(m.layers);cur={m,lay:{},order:names};
  document.querySelectorAll('.sl').forEach(b=>b.classList.toggle('cur',b.dataset.id===id));
  document.getElementById('slt').textContent=`${m.idx+1}/${SL.length}  ${m.name}`;
  document.getElementById('notes').textContent=m.notes||'';
  if(!SHOT)history.replaceState(null,'','#'+id);
  const me=cur;
  me.base=TL('base',m.base,m.L,m.narr,()=>{if(cur!==me)return;vars[m.id.replace(/-/g,'_')+'_NarrDone']=true;(m.onend||[]).forEach(a=>run([a]))},0);
  (m.onstart||[]).forEach(a=>run([a]));
}
function ok(c){return (c||[]).every(([v,b])=>!!vars[v]===!!b)}
function show(n){if(!cur||cur.lay[n])return;const Ld=cur.m.layers[n];if(!Ld)return;const me=cur;
  cur.lay[n]=TL(n,Ld.objs,Ld.L,Ld.audio,()=>{if(cur===me&&me.lay[n])(Ld.onend||[]).forEach(a=>run([a]))},1+cur.order.indexOf(n))}
function hide(n){if(cur&&cur.lay[n]){kill(cur.lay[n]);delete cur.lay[n]}}
function run(acts){const me=cur;
  acts.filter(a=>a[0]==='set').forEach(a=>{vars[a[1]]=a[2];if(a[1]==='Level2')lvl.checked=!!a[2]});
  acts.filter(a=>a[0]==='show').forEach(a=>{if(ok(a[2]))show(a[1])});
  acts.filter(a=>a[0]==='hide').forEach(a=>hide(a[1]));
  if(acts.some(a=>a[0]==='exit')){const d=document.createElement('div');d.className='endov';d.textContent='End of course (Finish closes the course window in Storyline)';stage.appendChild(d)}
  for(const a of acts.filter(a=>a[0]==='jump')){if(ok(a[2])){jump(a[1]);break}}}
function jump(t){if(t==='next'||t==null){const n=SL[cur.m.idx+1];if(n)go(n.id)}else go(t)}
function navTarget(){if(!cur)return undefined;const m=cur.m,nd=m.id.replace(/-/g,'_')+'_NarrDone';
  if(!vars[nd]||!(m.gate||[]).every(v=>vars[v]))return undefined;
  for(const [c,t] of (m.nextjumps||[[null,null]]))if(ok(c))return t===null?'next':t;return undefined}
nxt.onclick=()=>{const t=navTarget();if(t===undefined){nxt.classList.remove('shake');void nxt.offsetWidth;nxt.classList.add('shake');return}
  if(t==='next'&&!SL[cur.m.idx+1])return;jump(t)};
document.getElementById('rep').onclick=()=>cur&&go(cur.m.id);
const ccb=document.getElementById('ccb');ccb.onclick=()=>{ccOn=!ccOn;ccb.setAttribute('aria-pressed',ccOn)};
function caption(){if(!ccOn||!cur){cc.style.display='none';return}
  const tls=[cur.base,...cur.order.map(n=>cur.lay[n]).filter(Boolean)].filter(t=>t.audio&&!t.audio.paused&&!t.audio.ended);
  const t=tls[tls.length-1];if(!t){cc.style.display='none';return}const tm=t.audio.currentTime;const c=(C.cues[t.key]||[]).find(c=>tm>=c[0]&&tm<c[1]);
  if(c){cc.textContent=c[2];cc.style.display='block'}else cc.style.display='none'}
function loop(){const now=performance.now();if(cur){stepTL(cur.base,now);for(const n of [...cur.order])if(cur.lay[n])stepTL(cur.lay[n],now);
  nxt.classList.toggle('locked',navTarget()===undefined);caption()}requestAnimationFrame(loop)}
function hideStart(){document.getElementById('start').style.display='none'}
document.getElementById('go').onclick=()=>{started=true;hideStart();go((location.hash.slice(1)&&byId[location.hash.slice(1)])?location.hash.slice(1):SL[0].id)};
requestAnimationFrame(loop);
if(SHOT){if(Q.get('l2'))vars.Level2=true;go(SHOT);let k=0;const w=()=>{if(++k>8){window.__ready=true}else requestAnimationFrame(w)};requestAnimationFrame(w)}
window.__P={go,vars:()=>vars,run,cur:()=>cur,nav:navTarget};
})();
