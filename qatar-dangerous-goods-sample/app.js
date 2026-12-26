const $=i=>document.getElementById(i),STOP={},WHO={N:['',''],B:['Omar','a_omar'],H:['999','']};
let run=0,cur=0,paused=false,now=null,done={},scr=null;const FAST=window.__fast||1;
const img=(n,s,a)=>'<img src="img/'+n+'" style="'+(s||'')+'" alt="'+(a||'')+'">';
const el=(h,p)=>{const d=document.createElement('div');d.innerHTML=h.trim();const e=d.firstChild;(p||scr).appendChild(e);return e};
const ck=r=>{if(r!==run)throw STOP};
const tick=ms=>new Promise(r=>setTimeout(r,ms/FAST));
async function wait(ms){const r=run;let left=ms;while(left>0){const s=Math.min(60,left),t=Date.now();await tick(s);ck(r);if(!paused)left-=Math.max(s,Math.min(250,(Date.now()-t)*FAST))}}
/* SOUND. Every voice is its own small file (v/<name>.js) and plays through one sound channel, which is opened by the
   press on "Press to start". Nothing here may stop the story: if a voice or the sound of the phone fails, the words
   stay on the screen for as long as the voice would take, and the story goes on. */
let AC=null,HA=null,MUTE=false;const BUF={},loops=new Set,FILE={};let LOST=0;
const raw=k=>{const b=atob(VO[k]),u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);return u.buffer};
const within=(p,ms)=>new Promise((ok,no)=>{const t=setTimeout(()=>no(Error('slow')),ms);p.then(v=>{clearTimeout(t);ok(v)},e=>{clearTimeout(t);no(e)})});
function openSound(){try{navigator.audioSession&&(navigator.audioSession.type='playback')}catch(e){}
 try{const C=window.AudioContext||window.webkitAudioContext;if(AC&&AC.state==='closed')AC=null;if(C&&!AC)AC=new C();if(AC){const p=AC.resume&&AC.resume();p&&p.catch&&p.catch(()=>{});const s=AC.createBufferSource();s.buffer=AC.createBuffer(1,1,22050);s.connect(AC.destination);s.start(0)}}catch(e){AC=null}
 if(!AC&&VO.fx_pop){HA=HA||new Audio();HA.src='data:audio/mpeg;base64,'+VO.fx_pop;const p=HA.play();p&&p.catch&&p.catch(()=>{})}}
function buf(k){if(!BUF[k])BUF[k]=new Promise((ok,no)=>{try{const p=AC.decodeAudioData(raw(k),ok,no);p&&p.catch&&p.catch(()=>{})}catch(e){no(e)}});return BUF[k]}
function fx(k,v){if(!AC||paused||MUTE||!VO['fx_'+k])return;buf('fx_'+k).then(b=>{const s=AC.createBufferSource(),g=AC.createGain();g.gain.value=v||.5;s.buffer=b;s.connect(g);g.connect(AC.destination);s.onended=()=>loops.delete(s);loops.add(s);s.start()}).catch(()=>{})}
const off=s=>{try{s.onended=null;s.stop?s.stop():s.pause()}catch(e){}};
function hush(){if(now){off(now);now=null}loops.forEach(off);loops.clear()}
// the sound must be running before a line starts. If the phone has stopped it, ask for one press. If one press does not help, go on with the words
async function alive(r){if(!AC||MUTE||AC.state==='running')return;for(let i=0;i<14&&AC.state!=='running';i++){try{const p=AC.resume();p&&p.catch&&p.catch(()=>{})}catch(e){}await tick(60);ck(r);while(paused){await tick(80);ck(r)}}
 if(AC.state==='running')return;await askSound(r);for(let i=0;i<20&&AC&&AC.state!=='running';i++){await tick(60);ck(r)}
 if(!AC||AC.state!=='running'){try{AC&&AC.close()}catch(e){}AC=null;MUTE=true}}
function askSound(r){return new Promise((ok,no)=>{const u=$('un');u.textContent='Press to hear';u.className='on';const iv=setInterval(()=>{if(r!==run){clearInterval(iv);u.className='';no(STOP)}},100);u.onclick=()=>{clearInterval(iv);u.className='';openSound();setTimeout(ok,120)}})}
// files: a voice that does not come is asked for again, four times in all
const FT={};function need(k){if(VO[k])return Promise.resolve();if(!FILE[k]){FT[k]=Date.now();FILE[k]=new Promise((ok,no)=>{let n=0;const go1=()=>{const e=document.createElement('script');let end=false;const bad=()=>{if(end)return;end=true;clearTimeout(t);e.remove();if(VO[k])return ok();++n<4?setTimeout(go1,500*n):(FILE[k]=null,no(Error('voice '+k)))},t=setTimeout(bad,5000);e.onload=()=>{VO[k]?(end=true,clearTimeout(t),ok()):bad()};e.onerror=bad;e.fetchPriority='high';e.src='v/'+k+'.js'+(n?'?r='+n:'');document.head.appendChild(e)};go1()})}return FILE[k]}
const PICS={},KEEP={};function getPic(n){return PICS[n]||(PICS[n]=new Promise(ok=>{const m=KEEP[n]=new Image(),t=setTimeout(ok,20000);m.onload=()=>{clearTimeout(t);ok()};m.onerror=()=>{clearTimeout(t);PICS[n]=null;ok()};m.src='img/'+n+'.webp'}))}
// a picture that did not come is asked for again, three times
document.addEventListener('error',e=>{const m=e.target;if(m.tagName!=='IMG')return;const n=+(m.dataset.n||0);if(n<3){m.dataset.n=n+1;setTimeout(()=>{m.src=m.getAttribute('src')},900*(n+1))}},true);
// FILES. Nothing big is needed to start: a part begins with its first picture, its people and its first voice, and never waits more than 5 seconds for them.
// All other files come quietly, four at a time, in the order the story uses them, always ahead from the part that is open
const LIST=USE.map(s=>s.replace('|',' ').split(' ')),FIRST=USE.map(s=>s.split('|')[0].split(' ')),ASKED={};
const get=k=>{ASKED[k]=1;return(LN[k]||k.slice(0,3)==='fx_'?need(k):getPic(k)).catch(()=>{})};
let busy=0;function pump(){while(busy<4){let k=null;for(let n=0;n<LIST.length&&!k;n++)k=LIST[(cur+n)%LIST.length].find(x=>!ASKED[x]);if(!k)return;busy++;get(k).then(()=>{busy--;pump()})}}
async function soon(p,ms,r){let end=false;p.then(()=>{end=true});await Promise.resolve();await Promise.resolve();for(let s=Date.now();!end&&Date.now()-s<ms;){if(Date.now()-s>900)$('ld0').className='on';await new Promise(k=>setTimeout(k,40));if(r!==run)throw STOP}$('ld0').className=''}
const load=i=>soon(Promise.all(FIRST[i].map(get)),5000,run);
// a long line shows in two or three short captions, in step with the voice; the last one holds the instruction and stays
function parts(t){if(t.length<=84)return[t];const s=t.replace(/([.?!]) /g,'$1\n').split('\n'),o=[];for(let i=s.length-1;i>=0;i--){if(o.length&&(s[i]+' '+o[0]).length<=80)o[0]=s[i]+' '+o[0];else o.unshift(s[i])}return o}
function cap(k,todo,pt){const w=LN[k][0],P=parts(LN[k][1]),t=P[pt==null?P.length-1:pt],[n,f]=WHO[w];$('cap').className='on'+(todo?' do':'');$('cap').innerHTML='<div class="'+(f?'':'n')+(t.length>84?' sm':'')+'">'+(f?img(f+'.webp','',n):'')+(n?'<b>'+n+':</b>':'')+t+'</div>'}
function nocap(){$('cap').className=''}
// one voice at a time: the next line starts only when this one has ended
async function say(k,todo){const r=run;if(now){off(now);now=null}let b=null;
 if(!MUTE&&!VO[k]){const l=setTimeout(()=>{if(r===run){$('ld0').className='on'}},900);try{await within(need(k),LOST>1?1500:Math.max(1500,7000-Date.now()+(FT[k]||Date.now())));LOST=0}catch(e){LOST++}clearTimeout(l);if(r===run)$('ld0').className='';ck(r)}
 if(AC&&!MUTE&&VO[k])try{b=await within(buf(k),5000)}catch(e){b=null;delete BUF[k]}ck(r);while(paused){await tick(60);ck(r)}await alive(r);ck(r);if(MUTE)b=null;cap(k,todo,0);const P=parts(LN[k][1]),TT=LN[k][1].length;let pt=0,ends=P.map((x,i)=>P.slice(0,i+1).join(' ').length/TT);(window.__say||(()=>{}))(k);
 let end=false;const len=(b?b.duration:LN[k][2])*1000;
 if(b){const s=AC.createBufferSource();s.buffer=b;s.connect(AC.destination);s.onended=()=>{end=true};s.start();now=s}
 else if(!MUTE&&!AC&&VO[k]){HA=HA||new Audio();const a=HA;for(let n=0;n<2&&now!==a;n++){a.onended=()=>{end=true};a.src='data:audio/mpeg;base64,'+VO[k];try{await within(a.play(),3000);now=a}catch(e){ck(r);if(n)MUTE=true;else await askSound(r)}ck(r)}if(now!==a)end=false}
 let t=0;while(!end&&t<len+400){if(pt<P.length-1&&t>len*ends[pt]){cap(k,todo,++pt)}const s=Date.now();await tick(40);ck(r);if(!paused&&AC&&b&&!MUTE&&AC.state!=='running'){await alive(r);continue}if(!paused)t+=Math.max(40,Math.min(250,(Date.now()-s)*FAST))}
 now=null;ck(r);pt<P.length-1&&cap(k,todo);await wait(230)}
function mv(e,tr,ms,ease){e.style.transition=ms?'transform '+ms+'ms '+(ease||'cubic-bezier(.4,.1,.3,1)'):'none';if(!ms||ms)void e.offsetWidth;e.style.transform=tr}
function hand(e,dx,dy){const h=$('hand');if(!e){h.className='';return}const b=place(e);h.style.transform='translate('+(b[0]+(dx==null?b[2]*.62:dx))+'px,'+(b[1]+(dy==null?b[3]*.6:dy))+'px)';h.className='on'}
function place(e){if(e.dataset&&e.dataset.at){return e.dataset.at.split(',').map(Number)}const s=$('st').getBoundingClientRect(),b=e.getBoundingClientRect(),k=VW.k;return VW.turn?[(b.top-s.top)/k,(s.right-b.right)/k,b.height/k,b.width/k]:[(b.left-s.left)/k,(b.top-s.top)/k,b.width/k,b.height/k]}
// where the finger is, in module units, also when the module lies on its side on an upright phone
const VW={k:1,turn:false},at=e=>VW.turn?[e.clientY/VW.k,-e.clientX/VW.k]:[e.clientX/VW.k,e.clientY/VW.k];
function press(list){const r=run;return new Promise((ok,no)=>{const iv=setInterval(()=>{if(r!==run){clearInterval(iv);no(STOP)}},100);list.forEach(b=>{b.disabled=false;b.onclick=()=>{if(r!==run||paused)return;clearInterval(iv);list.forEach(x=>{x.disabled=true;x.onclick=null;x.classList.remove('hot')});hand();fx('pop',.5);ok(b)}});list.length===1&&list[0].classList.add('hot');hand(list[0],+list[0].dataset.hx||null,+list[0].dataset.hy||null);try{list[0].focus({preventScroll:true})}catch(e){}})}
const shot=(h,c)=>el('<div class="sh '+(c||'')+'">'+h+'</div>');
// the next picture shows only when it is here, or after 3 seconds
const here=m=>m.complete?0:new Promise(ok=>{m.addEventListener('load',ok,{once:true});m.addEventListener('error',ok,{once:true})});
async function cut(a,b){const r=run,L=[...b.querySelectorAll('img')].filter(m=>!m.complete);if(L.length)await soon(Promise.all(L.map(here)),3000,r);b.classList.add('on');if(a)setTimeout(()=>a.classList.remove('on'),250/FAST)}
const person=(n,s,a)=>'<div class="p" style="'+s+'">'+'<img class="br" src="img/'+n+'.webp" style="width:100%;display:block" alt="'+(a||'')+'"></div>';

function choose(list,help){const r=run;return new Promise((ok,no)=>{const iv=setInterval(()=>{if(r!==run){clearInterval(iv);no(STOP)}},100);const h=help?[help]:list;h.forEach(b=>{const x=document.createElement('span');x.className='hh c';x.innerHTML=$('hand').innerHTML;b.appendChild(x);help&&b.classList.add('hot')});list.forEach(b=>{b.disabled=false;b.onclick=()=>{if(paused||r!==run)return;clearInterval(iv);list.forEach(x=>{const q=x.querySelector('.hh');q&&q.remove();x.disabled=true;x.onclick=null;x.classList.remove('hot')});fx('pop',.4);ok(b)}})})}
const later=(f,ms)=>{const r=run;setTimeout(()=>{if(r===run)try{f()}catch(e){}},ms/FAST)};
// a set of answers: a wrong one shakes and is explained; after two wrong ones the hand points at the right one
async function quiz(list,good,prompt,wrong,o){let n=0;o=o||{};window.__good=good;for(;;){const b=await choose(list,n>1?good:null);nocap();if(b===good){b.classList.add('yes');fx('ok',.35);return n}n++;fx('no',.4);b.classList.add('no','bad');o.bad&&await o.bad(b);await say(wrong);b.classList.remove('no','bad');o.undo&&o.undo(b);cap(prompt,1)}}
const op=(id,x,y,w,h,inner,label)=>'<button class="op pop" id="'+id+'" disabled data-at="'+[x,y,w,h]+'" aria-label="'+label+'" style="left:'+x+'px;top:'+y+'px;width:'+w+'px;height:'+h+'px">'+inner+'</button>';
async function show(ids,gap){for(const i of ids){$(i).classList.add('in');fx('pop',.3);await wait(gap||220)}}
const lab=(t,h,s)=>'<span class="ol" style="height:'+h+'px;line-height:'+h+'px;'+(s||'')+'">'+t+'</span>';
async function conf(p){el('<div class="cf">'+Array.from({length:26},(_,i)=>'<i style="left:'+(i*61+20)%1600+'px;background:'+['#F97316','#1b7f4d','#1577c9','#FDBA74'][i%4]+';animation-delay:'+(i%7)*.12+'s"></i>').join('')+'</div>',p);await wait(500)}

/* PICTURES AND SMALL PARTS */
const w3=(n,s,a)=>img(n+'.webp','position:absolute;'+s,a);
const CR=(id,st)=>'<div class="l" id="'+id+'" style="'+(st||'')+'">'+w3('crash','left:0;top:0;width:1600px;height:833px','A fuel truck on its roof on a desert road')+'</div>';
const SOFT=n=>'<div class="l">'+w3(n,'left:0;top:0;width:1600px;height:833px','')+'</div>';
const man=(id,n,x,y,w,o)=>'<div class="p man" id="'+id+'" style="left:'+x+'px;top:'+y+'px;width:'+w+'px;'+((o||{}).s||'')+'"><div style="'+((o||{}).f?'transform:scaleX(-1)':'')+'"><img class="br" src="img/omar_'+n+'.webp" style="width:100%;display:block" alt="Omar"></div></div>';
const svg=(w,h,v,b,s)=>'<svg width="'+w+'" height="'+h+'" viewBox="'+v+'" style="'+(s||'')+'">'+b+'</svg>';
const LN5='fill="none" stroke="#14141c" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"';
const IC={
 key:svg(190,100,'0 0 190 100','<g '+LN5+'><path d="M32 30a30 30 0 1036 0M50 16v32"/><rect x="106" y="34" width="72" height="50" rx="7"/><path d="M118 34v-9h12v9M154 34v-9h12v9M117 58h14M154 58h14M161 51v14"/></g>'),
 cam:svg(140,100,'0 0 140 100','<g '+LN5+'><path d="M14 28h26l10-14h40l10 14h26v58H14z"/><circle cx="70" cy="56" r="19"/></g>'),
 eye:svg(140,100,'0 0 140 100','<g '+LN5+'><circle cx="60" cy="44" r="30"/><path d="M82 66l28 26"/></g>'),
 run:svg(150,100,'0 0 150 100','<g '+LN5+'><circle cx="52" cy="16" r="9"/><path d="M50 34l-10 26 16 10v22M40 60l-16 20M48 38l18 10 10-6M48 38l-18 10"/><path d="M96 50h40M122 34l16 16-16 16"/></g>'),
 ext:svg(100,110,'0 0 100 110','<rect x="30" y="34" width="40" height="70" rx="12" fill="#c62828"/><rect x="42" y="20" width="16" height="16" fill="#3a3a44"/><path d="M36 20h34M58 26h18c8 0 8 12 8 22" fill="none" stroke="#14141c" stroke-width="7" stroke-linecap="round"/><rect x="36" y="56" width="28" height="20" rx="3" fill="#fff"/>'),
 tel:svg(100,100,'0 0 100 100','<rect x="28" y="6" width="44" height="88" rx="9" fill="#14141c"/><rect x="33" y="16" width="34" height="62" fill="#fff"/><circle cx="50" cy="86" r="4" fill="#fff"/><text x="50" y="55" font-size="19" font-weight="700" text-anchor="middle" fill="#D4480C" font-family="P">999</text>'),
 stop:svg(100,100,'0 0 100 100','<path d="M50 8L95 88H5z" fill="#fff" stroke="#c62828" stroke-width="11" stroke-linejoin="round"/><path d="M50 36v24" stroke="#14141c" stroke-width="9" stroke-linecap="round"/><circle cx="50" cy="74" r="5.5" fill="#14141c"/>')};
const box=(ic,t)=>'<span class="oc">'+ic+'<span>'+t+'</span></span>';
const WIND='<div class="wd">'+Array.from({length:16},(_,i)=>'<i style="top:'+(30+(i*97)%700)+'px;width:'+(180+(i*83)%260)+'px;animation-duration:'+(1.1+(i%5)*.23)+'s;animation-delay:-'+(i*.31).toFixed(2)+'s"></i>').join('')+'</div>';
const DUST='<div class="du">'+Array.from({length:9},(_,i)=>'<i style="left:'+(420+(i*173)%900)+'px;top:'+(120+(i*67)%300)+'px;animation-delay:'+(i*.07)+'s"></i>').join('')+'</div>';
const AIR='<div class="air">'+Array.from({length:12},(_,i)=>'<i style="top:'+(330+(i*53)%190)+'px;animation-delay:-'+(i*.52).toFixed(2)+'s"></i>').join('')+'</div>';
const POOL='<svg id="pool" width="900" height="330" viewBox="0 0 900 330" style="position:absolute;left:640px;top:385px"><defs><linearGradient id="pg" x1="0" y1="0" x2=".25" y2="1"><stop offset="0" stop-color="#4b5568"/><stop offset=".35" stop-color="#1c1d26"/><stop offset=".62" stop-color="#5f4a6e"/><stop offset=".78" stop-color="#7a6a3a"/><stop offset="1" stop-color="#1b1c24"/></linearGradient><filter id="pb"><feGaussianBlur stdDeviation="2.2"/></filter></defs><g filter="url(#pb)"><path d="M300 22C420 4 640 8 760 34c90 22 60 62-20 78-60 14-20 48-90 74-96 36-190 6-262 40-60 28-160 24-196-14-34-36 30-58 14-90-14-30-90-30-70-62 20-28 94-28 164-38z" fill="url(#pg)" opacity=".86"/><path d="M330 46c90-16 240-16 330-2M250 176c60 22 130 4 200-8" fill="none" stroke="#e8edf5" stroke-width="5" opacity=".5" stroke-linecap="round"/></g></svg>';
const FIRE='<div id="fire"><div class="glow"></div><div class="smo">'+Array.from({length:10},(_,i)=>'<i style="left:'+(120+(i*151)%560)+'px;animation-delay:-'+(i*.62).toFixed(2)+'s"></i>').join('')+'</div>'+w3('fire','left:70px;top:0;width:780px;height:392px','Fire on the truck').replace('<img','<img class="f1"')+w3('fire','left:250px;top:70px;width:560px;height:318px','').replace('<img','<img class="f2"')+'</div>';
const sign=(id,x,y,k)=>'<div class="sg3" id="'+id+'" style="left:'+x+'px;top:'+y+'px;width:'+k+'px;height:'+k*1.02+'px">'+IC.stop.replace(/width="100" height="100"/,'width="100%" height="100%"')+'</div>';
async function walk(e,x,y,s,ms){e.classList.add('wlk');mv(e,'translate('+x+'px,'+y+'px) scale('+s+')',ms,'linear');await wait(ms);e.classList.remove('wlk')}

/* 1. THE ROAD */
async function s1(){
 const a=shot('<div id="cam" class="l" style="transform-origin:0 0"><div class="far"></div><div class="str"></div><div id="trk">'+w3('truck','left:0;top:0;width:1600px;height:833px','A white fuel truck on a desert road')+w3('plate','left:1036px;top:631px;width:342px;height:168px','')+'</div></div><div class="card pop" id="who">'+w3('omar_happy','left:-52px;top:-18px;width:440px;height:940px','Omar')+'<b>Omar</b></div>');
 await cut(null,a);await wait(900);$('who').classList.add('in');fx('pop',.3);await say('a1');await say('a2');$('who').classList.remove('in');
 fx('whoosh',.3);mv($('cam'),'translate(-3564px,-2189px) scale(3.6)',1700);await wait(1800);
 const p=el('<button class="op bare" id="pla" disabled data-at="624,274,332,284" data-hx="230" data-hy="190" aria-label="The orange plate" style="left:618px;top:268px;width:344px;height:296px;border-radius:20px"></button>',a);
 await say('a3',1);await press([p]);nocap();p.classList.add('yes');fx('ok',.35);await wait(400);await say('a4');
 const t=el('<div class="tag bigt pop" style="left:660px;top:150px;width:260px;text-align:center">Petrol</div>',a);void t.offsetWidth;t.classList.add('in');fx('pop',.3);
 const d=el('<div class="dia" style="left:430px;top:408px"></div>',a);await say('a5');d.remove();
 const o=el(man('om','front',1210,70,350,{s:'transform:translateX(420px)'}),a);await wait(60);mv(o,'none',800);await wait(700);await say('a6');await wait(400)}

/* 2. THE TRUCK ROLLS OVER */
async function s2(){
 const a=shot('<div id="cam" class="l"><div class="far"></div><div class="str"></div><div id="trk">'+w3('truck','left:0;top:0;width:1600px;height:833px','The truck in strong wind')+'</div></div>'+WIND);
 await cut(null,a);fx('whoosh',.45);$('trk').classList.add('sway');later(()=>fx('whoosh',.4),1500);await say('b1');
 $('trk').classList.remove('sway');mv($('cam'),'rotate(-7deg) scale(1.22)',1300);await say('b2');fx('whoosh',.6);
 mv($('trk'),'translate(-60px,160px) rotate(-26deg)',700,'cubic-bezier(.6,0,.9,.5)');const k=el('<div class="blk"></div>',a);later(()=>{k.classList.add('on')},420);await wait(760);fx('thud',1);await wait(700);
 const b=shot(CR('cr','transform:scale(1.12)')+DUST);await cut(a,b);mv($('cr'),'none',2600,'ease-out');await say('b3');
 const o=el(man('om','walk',30,40,380,{s:'transform:translateX(-440px)'}),b);await wait(60);await walk(o,0,0,1,1300);await say('b4');
 [['o1',430,IC.cam,'Take a photo'],['o2',810,IC.key,'Engine off,<br>battery off'],['o3',1190,IC.eye,'Look at the tank']].forEach(x=>el(op(x[0],x[1],440,350,226,box(x[2],x[3]),x[3].replace('<br>',' ')),b));
 await show(['o1','o2','o3']);await say('b5',1);await quiz([$('o1'),$('o2'),$('o3')],$('o2'),'b5','b7');
 ['o1','o3'].forEach(i=>$(i).classList.remove('in'));await say('b6');await wait(300)}

/* 3. THE PETROL COMES OUT */
async function s3(){
 const b=shot(CR('cr')+POOL+'<div id="ar"></div>'+man('om','walk',470,238,130));$('om').style.transformOrigin='50% 100%';
 await cut(null,b);await wait(500);$('pool').classList.add('gr');await say('c1');await wait(500);
 $('ar').innerHTML=AIR;fx('whoosh',.35);const r=el('<div class="arr pop" style="left:560px;top:60px">'+svg(420,96,'0 0 420 96','<path d="M10 34h290V8l110 40-110 40V62H10z" fill="#14141c"/><text x="150" y="58" font-size="30" font-weight="700" text-anchor="middle" fill="#fff" font-family="P">Wind</text>')+'</div>',b);void r.offsetWidth;r.classList.add('in');await say('c2');
 const ring=(id,x,y,k,n)=>el('<button class="op bare pop rgn" id="'+id+'" disabled aria-label="'+n+'" data-at="'+[x,y,k,k*.62]+'" style="left:'+x+'px;top:'+y+'px;width:'+k+'px;height:'+k*.62+'px"><i></i></button>',b);
 ring('p1',90,500,300,'Far away, on the left');ring('p2',950,425,250,'In the petrol');ring('p3',1240,500,300,'On the right, where the wind blows');
 await show(['p1','p2','p3']);await say('c3',1);const P={p2:'c5',p3:'c6'};let n=0;window.__good=$('p1');
 for(;;){const x=await choose(['p1','p2','p3'].map($),n>1?$('p1'):null);nocap();if(x.id==='p1'){x.classList.add('yes');fx('ok',.35);break}n++;fx('no',.4);x.classList.add('no','bad');await say(P[x.id]);x.classList.remove('no','bad');cap('c3',1)}
 ['p2','p3'].forEach(i=>$(i).classList.remove('in'));await walk($('om'),-300,90,1.9,2300);$('p1').classList.remove('in');await say('c4');
 const o=$('om');o.querySelector('img').src='img/omar_front.webp';await say('c7');await wait(300)}

/* 4. THE CALL */
async function s4(){
 const a=shot(SOFT('crashsoft')+man('om','front',60,50,370)+'<div id="tel"><div id="scn"><div id="num"></div><div id="kp">'+[1,2,3,4,5,6,7,8].map((n,i)=>'<span style="left:'+(24+i%3*104)+'px;top:'+((i/3|0)*96)+'px">'+n+'</span>').join('')+'<button id="k9" disabled data-at="1376,422,92,84" data-hx="60" data-hy="50" aria-label="9" style="left:232px;top:192px">9</button><span style="left:128px;top:288px">0</span></div></div></div>');
 await cut(null,a);await say('d1');await say('d2',1);
 for(let i=0;i<3;i++){await press([$('k9')]);$('num').textContent+='9'}nocap();await wait(400);
 $('kp').outerHTML='<div id="cal"><b>Emergency</b><div class="sw">'+'<i></i>'.repeat(9)+'</div></div>';$('tel').classList.add('rg2');fx('ring',.35);await wait(1700);$('tel').classList.remove('rg2');
 const talk=v=>$('cal').classList.toggle('tlk',v);talk(1);await say('d3');talk(0);
 const ask=async(q,good,bad,g1,w1,first)=>{const A=first?[['q1',good],['q2',bad]]:[['q1',bad],['q2',good]];A.forEach((x,i)=>el(op(x[0],470,150+i*250,560,170,box('',x[1]),x[1].replace('<br>',' ')),a));const G=$(first?'q1':'q2');await show(['q1','q2']);await say(q,1);await quiz([$('q1'),$('q2')],G,q,w1);$(first?'q2':'q1').classList.remove('in');await say(g1);G.classList.remove('in');await wait(350);$('q1').remove();$('q2').remove()};
 await ask('d4','South road,<br>kilometre 20','On a road','d5','d6',false);talk(1);await say('d7');talk(0);
 await ask('d4','Petrol.<br>33 and 1203','I do not know','d8','d9',true);talk(1);await say('da');talk(0);
 const b=shot(CR('cr')+POOL+man('om2','walk',60,150,300)+sign('g1',420,470,170)+sign('g2',560,330,84));$('pool').classList.add('gd');await cut(a,b);
 await wait(300);later(()=>{$('g1').classList.add('in');fx('pop',.5)},700);later(()=>{$('g2').classList.add('in');fx('pop',.4)},1700);await say('db');
 $('om2').querySelector('img').src='img/omar_front.webp';mv($('om2'),'translate(-10px,-60px) scale(1.1)',700);await wait(500);await say('dc');await wait(300)}

/* 5. THE FIRE */
async function s5(){
 const b=shot('<div class="l" id="wo" style="transform-origin:1000px 420px;transform:scale(1.22)">'+CR('cr')+POOL+sign('g1',420,470,170)+sign('g2',560,330,84)+'</div>'+'<div class="boom"></div>');$('pool').classList.add('gd');['g1','g2'].forEach(i=>$(i).classList.add('in'));
 await cut(null,b);await wait(500);const f=el(FIRE,$('wo'));void f.offsetWidth;f.classList.add('on');fx('whoosh',.8);await wait(700);await say('e1');
 const o=el(man('om','walk',20,40,370,{s:'transform:translateX(-430px)'}),b);await wait(60);await walk(o,0,0,1,1100);
 [['o1',520,IC.ext,'Fight the fire'],['o2',930,IC.run,'Move everyone<br>far away']].forEach(x=>el(op(x[0],x[1],440,380,226,box(x[2],x[3]),x[3].replace('<br>',' ')),b));
 await show(['o1','o2']);await say('e2',1);await quiz([$('o1'),$('o2')],$('o2'),'e2','e4',{bad:async()=>{const m=b.querySelector('.boom');m.classList.add('on');fx('thud',1);$('wo').classList.add('shk');later(()=>{m.classList.remove('on');$('wo').classList.remove('shk')},700)}});
 $('o1').classList.remove('in');await say('e3');$('o2').classList.remove('in');mv($('wo'),'scale(1)',2600);o.classList.add('wlk');await wait(1500);o.classList.remove('wlk');o.querySelector('img').src='img/omar_front.webp';await say('e5');await say('e8');
 const c=el('<div class="card pop" id="sml"><div class="wh">'+w3('wheel','left:0;top:0;width:400px;height:372px','A truck wheel')+w3('flame','left:78px;top:52px;width:250px;height:210px','A small fire at the wheel').replace('<img','<img class="f1"')+'</div><div class="ex">'+IC.ext.replace('width="100" height="110"','width="210" height="231"')+'</div></div>',b);void c.offsetWidth;c.classList.add('in');fx('pop',.3);await say('e6');
 const d=shot(SOFT('soft')+'<div class="p" id="eng" style="left:770px;top:-6px;width:840px;transform:translateX(900px)">'+img('engine.webp','width:100%;display:block','A fire engine')+'</div><div class="p" id="ff" style="left:640px;top:60px;width:300px;opacity:0;transition:opacity .5s">'+img('fireman.webp','width:100%;display:block','A firefighter')+'</div>'+man('om3','side',120,20,370,{f:1})+'<div class="pap" id="pap">'+svg(120,150,'0 0 120 150','<rect x="4" y="4" width="112" height="142" rx="8" fill="#fff" stroke="#14141c" stroke-width="4"/><rect x="18" y="18" width="50" height="16" fill="#D4480C"/><path d="M18 54h84M18 74h84M18 94h84M18 114h50" stroke="#8b8b95" stroke-width="6"/>')+'</div>');
 await cut(b,d);fx('engine',.4);mv($('eng'),'none',1300,'cubic-bezier(.1,.7,.3,1)');await wait(1300);$('ff').style.opacity=1;later(()=>{$('pap').classList.add('gv')},1500);await say('e7');await wait(700)}

/* 6. REMEMBER */
async function s6(){
 const a=shot(SOFT('soft')+man('om','happy',30,30,380)),S=[['k1',IC.key,'Engine off,<br>battery off','f2'],['k2',IC.run,'Go far away','f3'],['k3',IC.tel,'Call 999','f4'],['k4',IC.stop,'Keep people<br>back','f5']],X=[450,1010],Y=[70,390],pos=[2,0,3,1];
 S.forEach((s,i)=>el(op(s[0],X[pos[i]%2],Y[pos[i]/2|0],520,280,box(s[1],s[2])+'<b class="nb"></b>',s[2].replace('<br>',' ')),a));
 await cut(null,a);await wait(500);await show(['k3','k1','k4','k2'].sort((x,y)=>pos[+x[1]-1]-pos[+y[1]-1]));await say('f1',1);
 for(let i=0,left=S.map(s=>$(s[0]));i<4;i++){let n=0;const g=$(S[i][0]);window.__good=g;for(;;){const b=await choose(left,n>1?g:null);nocap();if(b===g){g.classList.add('yes','got');g.querySelector('.nb').textContent=i+1;fx('ok',.35);break}n++;fx('no',.4);b.classList.add('no','bad');await say('f6');b.classList.remove('no','bad');cap('f1',1)}left=left.filter(x=>x!==g);await say(S[i][3]);i<3&&cap('f1',1)}
 S.forEach((s,i)=>{const e=$(s[0]);mv(e,'translate('+(X[i%2]-X[pos[i]%2])+'px,'+(Y[i/2|0]-Y[pos[i]/2|0])+'px)',900)});await wait(900);
 fx('title',.4);conf(a);await say('f7');await say('f8');await say('f9')}

const SC=[s1,s2,s3,s4,s5,s6];
const CH=[['1','The road','Read the orange plate'],['2','The truck rolls over','Pick what comes first'],['3','The petrol comes out','Pick a safe place'],['4','The call','Call 999 and say what you know'],['5','The fire','Pick what to do'],['6','Remember','Put the steps in order']];
/* saving: in the browser, and in the LMS (SCORM 1.2) when there is one */
let API=null;(function(){try{let w=window,n=0;while(w&&!w.API&&w.parent&&w.parent!==w&&n++<8)w=w.parent;API=w&&w.API||null}catch(e){API=null}try{const v=API?(API.LMSInitialize(''),API.LMSGetValue('cmi.suspend_data')):localStorage.getItem('jfkc-dg');(v||'').split(',').forEach(i=>{if(i!==''&&SC[+i])done[+i]=1})}catch(e){}})();
function save(){const v=Object.keys(done).join(',');try{if(API){API.LMSSetValue('cmi.suspend_data',v);API.LMSSetValue('cmi.core.lesson_location',String(cur));API.LMSSetValue('cmi.core.lesson_status',SC.every((_,i)=>done[i])?'completed':'incomplete');API.LMSCommit('')}else localStorage.setItem('jfkc-dg',v)}catch(e){}}
addEventListener('pagehide',()=>{if(API)try{API.LMSFinish('')}catch(e){}});
function dots(){$('dots').innerHTML=SC.map((_,i)=>'<i style="left:'+i*56+'px" class="'+(i===cur?'on':done[i]?'dn':'')+'"></i>').join('');$('dots').setAttribute('aria-label','Part '+(cur+1)+' of '+SC.length)}
function next(on){const b=$('nx');b.disabled=!on;b.className=on?'go':'lock';b.innerHTML=on?(cur===SC.length-1?'Start again':'Next &#9654;'):'<svg width="26" height="30" viewBox="0 0 26 30" style="vertical-align:-4px;margin-right:10px"><rect x="2" y="13" width="22" height="16" rx="4" fill="#6b655e"/><path d="M7 13V9a6 6 0 0112 0v4" fill="none" stroke="#6b655e" stroke-width="4"/></svg>Next'}
async function go(i){run++;hush();hand();nocap();$('un').className='';$('ld0').className='';if(paused)pz(false);cur=i;dots();next(false);$('bk').disabled=i===0;$('bk').className=i?'':'off';const r=run;Object.keys(BUF).forEach(k=>{if(k.slice(0,3)!=='fx_')delete BUF[k]});
 try{// the last picture stays until the new part is ready, so there is never an empty page
  await load(i);ck(r);pump();const old=scr;scr=document.createElement('div');scr.className='scr';$('film').appendChild(scr);void scr.offsetWidth;scr.className='scr on';if(old){old.querySelectorAll('[id]').forEach(e=>e.removeAttribute('id'));setTimeout(()=>old.remove(),700/FAST)}$('ov').className='gone';
  await SC[i]();ck(r);done[i]=1;save();next(true);dots();hand($('nx'),110,30);(window.__done||(()=>{}))(i)}catch(e){if(e!==STOP){console.error(e);window.__err&&window.__err(e);if(r===run)next(true)}}}
function pz(v){paused=v;$('ps').textContent=v?'Play':'Pause';$('st').classList.toggle('paused',v);$('cn').className=v&&$('plan').className!=='on'?'on':'';if(AC){try{v?AC.suspend():AC.resume()}catch(e){}}else if(now&&now.play){v?now.pause():(()=>{const p=now.play();p&&p.catch&&p.catch(()=>{})})()}}
$('nx').onclick=()=>{if($('nx').disabled)return;go(cur<SC.length-1?cur+1:0)};
$('bk').onclick=()=>cur&&go(cur-1);$('rp').onclick=()=>go(cur);$('ps').onclick=()=>{paused&&openSound();pz(!paused)};$('cn').onclick=()=>{openSound();pz(false)};$('pl').onclick=()=>plan(true);
let was=false;function plan(v){if(v){was=paused;if(!paused)pz(true);$('cn').className=''}else if(!was)pz(false);$('plan').className=v?'on':'';if(!v&&was)$('cn').className='on';if(v){draw();try{$('plx').focus()}catch(e){}}}
function draw(){let top=0;while(done[top])top++;$('plan').innerHTML='<h2>Omar and the fuel truck</h2><button id="plx">Close</button>'+CH.map((r,i)=>{const o=done[i]||i<=Math.max(top,cur);return'<button class="mn'+(i===cur?' nw':'')+(o?'':' lk')+'" id="mn'+i+'" '+(o?'':'disabled ')+'style="left:'+(60+(i%2)*750)+'px;top:'+(120+(i/2|0)*140)+'px"><b>'+r[0]+'</b><span>'+r[1]+'</span><em>'+r[2]+'</em></button>'}).join('')+'<div style="position:absolute;left:60px;top:848px;font-size:18px;line-height:26px">Voices: Kyutai Pocket TTS and CSTR VCTK Corpus, CC BY 4.0, changed for this story. Photos: Pexels. The people and the accident are examples.</div>';$('plx').onclick=()=>plan(false);CH.forEach((_,i)=>{const b=$('mn'+i);b.onclick=()=>{if(b.disabled)return;was=false;$('plan').className='';pz(false);go(i)}})}
// the module fills the window. On an upright phone it lies on its side, so it is big when the phone is turned, even when the phone's own turning is switched off
const touch=()=>window.__touch||matchMedia('(pointer:coarse)').matches;
function fit(){const w=innerWidth,h=innerHeight,t=VW.turn=h>w*1.05&&touch(),k=VW.k=t?Math.min(h/1600,w/900):(Math.abs(w/1600-h/900)<.003?Math.max:Math.min)(w/1600,h/900);$('st').style.transform=t?'translate('+(w+900*k)/2+'px,'+(h-1600*k)/2+'px) rotate(90deg) scale('+k+')':'translate('+(w-1600*k)/2+'px,'+(h-900*k)/2+'px) scale('+k+')';document.body.classList.toggle('up',t);if(!t&&$('tn').className)turned()}
addEventListener('resize',fit);addEventListener('orientationchange',()=>setTimeout(fit,250));fit();dots();if(document.readyState==='complete')pump();else addEventListener('load',pump);
document.addEventListener('visibilitychange',()=>{if(document.hidden&&!paused&&$('ov').className==='gone')pz(true)});
let turned=()=>{};
// one press starts everything. On an upright phone a card first asks the person to turn it
function begin(){if(began)return;began=1;openSound();$('go').textContent='Starting...';const s=()=>{$('uv').className='gone';go(0)};if(!VW.turn)return s();$('uv').className='gone';$('tn').className='on';turned=()=>{clearTimeout(t);turned=()=>{};$('tn').className='';s()};const t=setTimeout(()=>turned(),4200);$('tn').onclick=()=>turned()}
let began=0;['go','ug'].forEach(i=>{const b=$(i);b.textContent='Press to start';b.className='rd';b.onclick=begin});window.__up=1;if(window.__early)begin();

