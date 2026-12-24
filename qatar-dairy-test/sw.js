// test only: a slow line shared by all files. /old/ shows the version that is on the public link now
let bw=1e9,lat=0,line=0,log=[],miss='',hang='';
self.addEventListener('install',()=>self.skipWaiting());self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('message',e=>{const d=e.data;if(d.set){bw=d.bw;lat=d.lat;miss=d.miss||'';hang=d.hang||'';line=0;log=[]}e.ports[0].postMessage({log})});
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(/\/(m\.html|sw\.js)/.test(u.pathname)||!u.pathname.includes('/qatar-dairy-test/'))return;
 e.respondWith((async()=>{const t0=Date.now();if(miss&&new RegExp(miss).test(u.pathname))return new Response('',{status:404});if(hang&&new RegExp(hang).test(u.pathname))return new Promise(()=>{});
  const to=u.pathname.includes('/old/')?u.pathname.replace('/qatar-dairy-test/old/','/qatar-dairy-sample/'):u.pathname,r=await fetch(to+'?n='+Math.random(),{cache:'no-store'}),n=+r.headers.get('content-length')||0,b=await r.blob(),sz=n||b.size;
  const at=Math.max(Date.now(),t0+lat,line)+sz/bw;line=at;await new Promise(k=>setTimeout(k,at-Date.now()));log.push([u.pathname.split('/').slice(-2).join('/'),sz,Date.now()]);return new Response(b,{status:r.status,headers:{'content-type':r.headers.get('content-type')}})})())});
