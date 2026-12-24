(()=>{
// temporary test helper: plays the module with real button presses and writes down what it sees
const Q=new URLSearchParams(location.search),QW=+Q.get('w')||0,QS=+Q.get('s')||0,QE=+Q.get('e')||12;
const L=document.createElement('pre');L.id='qalog';L.style.cssText='position:fixed;left:0;top:0;z-index:99999;font:9px monospace;opacity:.02;pointer-events:none;white-space:pre-wrap;width:300px;height:60px;overflow:hidden';document.body.appendChild(L);
const seen=new Set,out=[];const rep=s=>{if(seen.has(s))return;seen.add(s);out.push(s);draw()};let live='';function draw(){L.textContent='LIVE '+live+'\nLOG\n'+out.join('\n')}
window.onerror=(m,f,l)=>rep('ERR '+m+' '+l);window.addEventListener('error',e=>{if(e.target&&e.target.src)rep('LOADERR '+e.target.src)},true);window.addEventListener('unhandledrejection',e=>rep('REJ '+(e.reason&&e.reason.stack||JSON.stringify(e.reason))));window.__err=e=>rep('APPERR '+e.stack);
let voices=0,ov=0,ck_='',nv=0,silent=0,cs=0,t0=0;const P0=AudioContext.prototype.createBufferSource;
AudioContext.prototype.createBufferSource=function(){const s=P0.call(this),ac=this,C=s.connect.bind(s),T=s.start.bind(s);let voice=false;s.connect=d=>{if(d===ac.destination)voice=true;return C(d)};
 s.start=t=>{if(voice&&s.buffer.duration>.2){voices++;nv++;if(voices>1){ov++;rep('OVERLAP '+ck_)}const an=ac.createAnalyser();C(an);let mx=0;const a=new Float32Array(an.fftSize),iv=setInterval(()=>{an.getFloatTimeDomainData(a);for(const v of a)mx=Math.max(mx,Math.abs(v))},50);let e=false;const fin=()=>{if(e)return;e=true;voices--;clearInterval(iv);if(mx<.05){silent++;rep('QUIET '+ck_+' '+mx.toFixed(3)+' '+ac.state)}};s.addEventListener('ended',fin)}return T(t||0)};return s};
const $q=i=>document.getElementById(i);window.__say=k=>{ck_=k;if([...document.querySelectorAll('#film button')].some(b=>!b.disabled))rep('CLICKABLE '+k);if($q('nx').className==='go'&&!jump)rep('NEXTOPEN '+k)};let jump=false,dn=[];window.__done=i=>dn.push(i);
const vis=e=>{let o=1;for(let x=e;x&&x!==document.body;x=x.parentElement){const c=getComputedStyle(x);o*=+c.opacity;if(c.visibility==='hidden'||c.display==='none')return false}return o>.6};
let prev=new Set;function look(){const st=$q('st').getBoundingClientRect();if(document.documentElement.scrollHeight>innerHeight+1||document.documentElement.scrollWidth>innerWidth+1)rep('SCROLL '+cs);
 document.querySelectorAll('#st img').forEach(i=>{if(i.complete&&!i.naturalWidth&&i.src)rep('NOPIC '+i.src)});
 const w=document.createTreeWalker($q('st'),NodeFilter.SHOW_TEXT),R=[];while(w.nextNode()){const n=w.currentNode;if(!n.data.trim()||!vis(n.parentElement))continue;const r=document.createRange();r.selectNodeContents(n);const b=r.getBoundingClientRect();if(b.width<2)continue;const m=[b.left+b.width/2,b.top+b.height/2],h=document.elementsFromPoint(m[0],m[1]);R.push({n,b,t:n.data.trim().slice(0,28),p:n.parentElement});
  if(b.left<st.left-2||b.right>st.right+2||b.top<st.top-2||b.bottom>st.bottom+2)near('CUT p'+(cs+1)+' '+ck_+' '+n.data.trim().slice(0,28))}
 const cur_=new Set;function near(s){cur_.add(s)}
 for(let i=0;i<R.length;i++)for(let j=i+1;j<R.length;j++){const a=R[i].b,b=R[j].b,x=Math.min(a.right,b.right)-Math.max(a.left,b.left),y=Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top);if(x>6&&y>6&&!R[i].p.contains(R[j].p)&&!R[j].p.contains(R[i].p)){const o=document.elementsFromPoint(Math.max(a.left,b.left)+x/2,Math.max(a.top,b.top)+y/2);near('TEXTOVER p'+(cs+1)+' '+ck_+' ['+R[i].t+'] ['+R[j].t+']')}}
 cur_.forEach(s=>{if(prev.has(s))rep(s)});prev=cur_}
setInterval(()=>{try{look()}catch(e){rep('LOOK '+e.message)}live='part '+(cs+1)+' line '+ck_+' voices '+nv+' playing '+voices+' overlaps '+ov+' silent '+silent+' t '+Math.round((Date.now()-t0)/1000)+' ac '+(AC&&AC.state)+' next '+$q('nx').className;draw()},700);
const sl_=ms=>new Promise(r=>setTimeout(r,ms));const KN={n23:/^Milk$/,b33:/Load/,b34:/Yusuf/,b35:/Huda/,n17:/ milk$|laban/,b7:/ milk$|laban/,b7b:/ milk$|laban/,b8:/ milk$|laban/,n24:/^Milk$/};const said=[];const os=window.__say;window.__say=k=>{said.push(k);os(k)};
$q('go').addEventListener('click',()=>setTimeout(async()=>{t0=Date.now();if(QS){jump=true;for(let i=0;i<12;i++)done[i]=0;go(QS-1);await sl_(300);jump=false}cs=cur;let wd=0,ql=null,lk='',last=-1,idle=Date.now(),ts=Date.now(),pr=0;
 for(;;){await sl_(60);const b=[...document.querySelectorAll('.scr.on:last-of-type button')].filter(b=>!b.disabled&&!b.closest('.scr:not(:last-child)'));
  if(b.length&&!paused){idle=Date.now();await sl_(1500);pr++;if(voices)rep('PRESSABLE WHILE VOICE '+ck_);let c;const hot=b.find(x=>x.classList.contains('hot')||x.querySelector('.hh')&&b.filter(y=>y.querySelector('.hh')).length===1),g=window.__good;
   if(b.some(x=>x.id==='aL')){const wr=b.find(x=>x.id.startsWith('hs')&&!x.classList.contains('hot'));if(wd<QW&&wr){c=wr;wd++}else c=hot||b.find(x=>x.id==='aL');if(c===hot&&/^hs/.test(c.id))wd=0}
   else if(g&&b.includes(g)&&b.length>1){if(ql!==g){ql=g;wd=0}c=wd<QW?(wd++,b.find(x=>x!==g)):g}
   else if(b.length>1&&b.some(x=>/^(r|c_|c)\w*$/.test(x.id))&&cs<5){const m=[...said].reverse().find(k=>KN[k]),rx=KN[m],ok=b.find(x=>rx.test(x.getAttribute('aria-label'))),bad=b.find(x=>!rx.test(x.getAttribute('aria-label')));if(lk!==m+b.length){lk=m+b.length;wd=0}c=wd<QW&&bad?(wd++,bad):ok}
   else c=b[0];
   if(!c){rep('NOANSWER '+ck_);break}const r=c.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2,top=document.elementFromPoint(x,y);if(top&&!c.contains(top)&&!$q('hand').contains(top)&&top!==L)rep('COVERED '+(c.getAttribute('aria-label')||c.textContent).slice(0,24)+' by '+(top.id||top.className||top.tagName)+' '+ck_);
   if(r.width<38||r.height<38)rep('SMALL '+(c.getAttribute('aria-label')||c.textContent).slice(0,24)+' '+Math.round(r.width)+'x'+Math.round(r.height));
   if(c.onclick)c.click();else{const o={pointerId:1,clientX:x,clientY:y,preventDefault(){}};c.onpointerdown&&c.onpointerdown(o);c.onpointerup&&c.onpointerup(o)}await sl_(60);continue}
  if(dn.length&&$q('nx').className==='go'&&dn[dn.length-1]!==last){last=dn[dn.length-1];rep('PART '+(last+1)+' done '+Math.round((Date.now()-ts)/1000)+'s presses '+pr);ts=Date.now();pr=0;await sl_(2500);if(last+1>=QE||last===11){rep('FINISHED '+Math.round((Date.now()-t0)/1000)+'s voices '+nv);break}$q('nx').click();cs=last+1;idle=Date.now()}
  if(voices||paused)idle=Date.now();if(Date.now()-idle>45000){rep('STUCK '+ck_+' part '+(cs+1));break}}},50));
})();
