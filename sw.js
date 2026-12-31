// 온라인이면 새 버전, 오프라인이면 마지막으로 받은 버전을 연다.
// 공유받은 캡처는 폰 안의 임시 보관함(moa-shared)에만 두고, 앱이 읽는 즉시 지운다.
const C='moa-1',F=['./','app.js','read.js','manifest.webmanifest','icon-192.png','icon-512.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(F)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
async function shared(req){
  const f=await req.formData(),c=await caches.open('moa-shared'),t=Date.now();
  const text=[f.get('title'),f.get('text')].filter(Boolean).join(' ');
  if(text)await c.put('shared-'+t+'-t',new Response(text,{headers:{'content-type':'text/plain;charset=utf-8'}}));
  let i=0;for(const x of f.getAll('shot'))if(x&&x.size)await c.put('shared-'+t+'-'+i++,new Response(x,{headers:{'content-type':x.type}}));
  return Response.redirect('./?shared',303);
}
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url);
  if(u.origin!==location.origin)return;
  if(e.request.method==='POST'&&u.pathname.endsWith('/share'))return e.respondWith(shared(e.request));
  if(e.request.method!=='GET')return;
  const keep=r=>{if(r.ok){const k=r.clone();e.waitUntil(caches.open(C).then(async c=>{await c.delete(e.request,{ignoreSearch:true});await c.put(e.request,k)}))}return r};
  const hit=()=>caches.match(e.request).then(r=>r||caches.match(e.request,{ignoreSearch:true}));
  // 글자 인식 파일은 크고 바뀌지 않으므로 한 번만 받는다
  if(u.pathname.includes('/ocr/'))return e.respondWith(hit().then(r=>r||fetch(e.request).then(keep)));
  // 서버에 새 파일이 있는지 매번 확인한다
  if(u.pathname.endsWith('/version.txt'))return e.respondWith(fetch(e.request,{cache:'no-store'}));
  e.respondWith(fetch(e.request,{cache:'no-cache'}).then(keep).catch(()=>hit().then(r=>r||Response.error())));
});
