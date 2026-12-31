import{findAmount,readShot}from'./read.js';
const KEY='moneymoa-web-1',$=s=>document.querySelector(s),RD=/^\d{4}-\d\d-\d\d$/;
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';'),won=n=>n.toLocaleString('ko-KR')+'원';
const p2=n=>String(n).padStart(2,'0'),ds=d=>d.getFullYear()+'-'+p2(d.getMonth()+1)+'-'+p2(d.getDate()),today=()=>ds(new Date());
const pd=s=>{const[y,m,d]=s.split('-').map(Number);return new Date(y,m-1,d)},add=(s,n)=>{const d=pd(s);d.setDate(d.getDate()+n);return ds(d)};
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,6);
const play=p=>'https://play.google.com/store/apps/details?id='+p,go=(s,p)=>`intent://#Intent;scheme=${s};package=${p};end`;
// 앱을 바로 여는 주소를 아는 것만 바로 열고, 나머지는 플레이스토어의 열기 화면으로 보낸다
const PRE=[['토스',go('supertoss','viva.republica.toss'),['행운복권','버튼 누르기','만보기','함께 토스 켜기']],['카카오페이',go('kakaopay','com.kakaopay.app'),['출석체크']],['카카오톡',go('kakaotalk','com.kakao.talk'),['포인트 받기']],['캐시워크',play('com.cashwalk.cashwalk'),['만보기']],['네이버',go('naversearchapp','com.nhn.android.search'),['클릭 적립']],['OK캐쉬백',play('com.skmc.okcashbag.home_google'),['출석체크']]];
const int=v=>Number.isInteger(+v)&&+v>=0&&+v<=9999999?+v:0;
// 저장된 값과 백업은 항상 여기서 형식을 확인한다. how: a 정해 둔 금액, c 캡처, m 직접 입력
function clean(o){
  if(!o||!Array.isArray(o.items)||typeof o.log!=='object')throw Error('형식');
  const items=o.items.filter(i=>/^\w{1,24}$/.test(i?.id)).map(i=>({id:i.id,app:String(i.app||'이름 없음').slice(0,30),name:String(i.name||'').slice(0,30),url:/^(https:|intent:)\/\//.test(i.url)?String(i.url).slice(0,500):'',auto:i.auto==null?null:int(i.auto),off:!!i.off})),has=new Set(items.map(i=>i.id)),log={};
  for(const[k,v]of Object.entries(o.log||{})){const[d,id]=k.split('|');if(RD.test(d)&&has.has(id)&&v)log[k]={v:int(v.v),how:/^[acm]$/.test(v.how)?v.how:'m'}}
  return{items,log,seen:(Array.isArray(o.seen)?o.seen:[]).map(String).slice(-200)};
}
let S={items:[],log:{},seen:[]},view='home',day=today(),month=day.slice(0,7),old=null,tt,broken=false,last=today(),dlg=null;
const load=()=>{try{const r=localStorage.getItem(KEY);if(r)S=clean(JSON.parse(r))}catch{broken=true}};
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(S));broken=false}catch{broken=true}};
function change(fn,msg){load();const b=JSON.stringify(S);fn();save();old=b;draw();if(msg)toast(msg,true)}
function toast(m,u){const t=$('#toast');t.innerHTML='<span>'+esc(m)+'</span>'+(u?'<button data-a="undo">되돌리기</button>':'');t.hidden=false;clearTimeout(tt);tt=setTimeout(()=>t.hidden=true,u?9000:5000)}
const item=id=>S.items.find(i=>i.id===id),live=()=>S.items.filter(i=>!i.off),full=i=>i.app+(i.name?' '+i.name:'');
const sum=p=>Object.entries(S.log).reduce((s,[k,x])=>s+(k.startsWith(p)?x.v:0),0);
// 열기로 나간 미션. 앱이 종료됐다가 돌아와도 이어지도록 따로 저장한다
const visit={get:()=>{try{return JSON.parse(localStorage.getItem(KEY+'-visit'))}catch{return null}},set:v=>{try{v?localStorage.setItem(KEY+'-visit',JSON.stringify(v)):localStorage.removeItem(KEY+'-visit')}catch{}}};

const HOW={a:'<span class="tag">자동</span>',c:'<span class="tag">캡처</span>',m:''};
function home(){
  const d=pd(day),t=today(),apps=[...new Set(live().map(i=>i.app))];
  return `<header><h1>머니모아</h1><div><button data-a="to" data-id="month">내역</button><button data-a="to" data-id="set">설정</button></div></header>${warn()}${install()}
  <section class="hero"><div class="sp"><button data-a="day" data-id="-1" aria-label="이전 날">이전</button><span>${d.getMonth()+1}월 ${d.getDate()}일${day===t?' 오늘':''}</span><button data-a="day" data-id="1" aria-label="다음 날" ${day>=t?'disabled':''}>다음</button></div><b>${won(sum(day))}</b><span>이번 달 ${won(sum(day.slice(0,7)))}</span></section>
  <section><div class="sp"><div><h2>캡처로 자동 입력</h2><p class="dim">받은 금액이 나온 화면을 읽어 기록해요.</p></div><button class="soft" data-a="shot">캡처 고르기</button></div></section>
  ${apps.map(a=>`<section><h2>${esc(a)}</h2><ul>${live().filter(i=>i.app===a).map(row).join('')}</ul></section>`).join('')}
  <div class="act"><button class="main" data-a="addapp">앱 추가</button><button class="soft" data-a="item">미션 추가</button></div>`}
function row(i){
  const x=S.log[day+'|'+i.id],on=day===today(),n=esc(full(i));
  const s=x?`${won(x.v)} ${HOW[x.how]}`:i.auto!=null?`돌아오면 ${won(i.auto)} 자동 기록`:'처음 한 번만 금액을 정해요';
  return `<li><div>${esc(i.name||i.app)}<div class="dim">${s}</div></div>${x?`<button data-a="amt" data-id="${i.id}" aria-label="${n} 금액 고치기">고치기</button>`:!i.url||!on?`<button class="soft" data-a="amt" data-id="${i.id}" aria-label="${n} 금액 입력">입력</button>`:''}${i.url&&on?`<button class="${x?'':'main'}" data-a="open" data-id="${i.id}" aria-label="${n} 열기">열기</button>`:''}</li>`}
const warn=()=>broken?'<p class="bad" role="alert">기록을 저장하거나 읽지 못했어요. 시크릿 모드인지, 저장 공간이 남았는지 확인해 주세요.</p>':'';
function months(){
  const[y,m]=month.split('-').map(Number),nd=new Date(y,m,0).getDate(),v=[...Array(nd)].map((_,i)=>sum(month+'-'+p2(i+1))),mx=Math.max(...v,1),est=Object.entries(S.log).reduce((s,[k,x])=>s+(k.startsWith(month)&&x.how==='a'?x.v:0),0);
  const by=S.items.map(i=>[full(i),Object.entries(S.log).reduce((s,[k,x])=>s+(k.startsWith(month)&&k.endsWith('|'+i.id)?x.v:0),0)]).filter(x=>x[1]).sort((a,b)=>b[1]-a[1]);
  return `<header><h1>내역</h1><button data-a="to" data-id="home">닫기</button></header>
  <section class="hero"><div class="sp"><button data-a="mon" data-id="-1" aria-label="이전 달">이전</button><span>${y}년 ${m}월</span><button data-a="mon" data-id="1" aria-label="다음 달" ${month>=today().slice(0,7)?'disabled':''}>다음</button></div><b>${won(sum(month))}</b><span>${est?'이 중 '+won(est)+'은 정해 둔 금액으로 기록했어요':'이번 달 모은 금액'}</span></section>
  <section><h2>날짜별</h2><div class="bars" role="img" aria-label="날짜별 적립액, 최고 ${won(Math.max(...v))}">${v.map((x,i)=>`<i title="${i+1}일 ${won(x)}" style="height:${x?Math.max(x/mx*100,3):0}%"></i>`).join('')}</div><div class="sp dim"><span>1일</span><span>${nd}일</span></div>
  <ul>${v.map((x,i)=>[i+1,x,month+'-'+p2(i+1)]).filter(x=>Object.keys(S.log).some(k=>k.startsWith(x[2]))).reverse().map(([d,x,k])=>`<li><div>${d}일</div><button data-a="see" data-id="${k}" aria-label="${d}일 보기">${won(x)}</button></li>`).join('')||'<li class="dim">아직 기록이 없어요.</li>'}</ul></section>
  ${by.length?`<section><h2>미션별</h2><ul>${by.map(([n,x])=>`<li><div>${esc(n)}</div>${won(x)}</li>`).join('')}</ul></section>`:''}`}
const settings=()=>`<header><h1>설정</h1><button data-a="to" data-id="home">닫기</button></header>
  <section><h2>금액이 자동으로 기록되는 방법</h2><p class="dim">매일 같은 금액: 열기로 다녀오면 정해 둔 금액을 기록해요. 실제로 받았는지는 확인하지 못해요.</p><p class="dim" style="margin-top:8px">매번 다른 금액: 받은 화면을 캡처하고 공유에서 머니모아를 고르세요. 화면에서 금액을 읽어 기록해요.</p><p class="dim" style="margin-top:8px">캡처와 기록은 폰 밖으로 보내지 않아요.</p></section>
  <section><h2>미션</h2><ul>${live().map(i=>`<li><div>${esc(full(i))}<div class="dim">${i.auto!=null?'자동 '+won(i.auto):'자동 금액 없음'}</div></div><button data-a="item" data-id="${i.id}" aria-label="${esc(full(i))} 수정">수정</button></li>`).join('')}</ul><div class="act"><button class="soft" data-a="addapp">앱 추가</button><button class="soft" data-a="item">미션 추가</button></div></section>
  <section><h2>백업</h2><p class="dim">기록은 이 폰의 브라우저에만 있어요. 폰을 바꾸거나 인터넷 기록을 지우기 전에 저장하세요.</p><div class="act"><button class="soft" data-a="backup">백업 저장</button><button data-a="restore">불러오기</button></div></section>
  <section><div class="sp"><div><h2>자동 반영</h2><p class="dim">새 버전이 나오면 앱이 스스로 바뀌어요. 기록은 그대로 남아요.${ver?' 지금 버전 '+esc(ver.slice(0,7)):''}</p></div><button class="soft" data-a="check">새 버전 확인</button></div></section>`;
// 브라우저가 설치를 허락할 때만 보인다
let prompter=null;
const install=()=>prompter?'<section><div class="sp"><div><h2>홈 화면에 추가</h2><p class="dim">돼지 아이콘으로 바로 열 수 있어요.</p></div><button class="main" data-a="install">추가</button></div></section>':'';
addEventListener('beforeinstallprompt',e=>{e.preventDefault();prompter=e;draw()});addEventListener('appinstalled',()=>{prompter=null;draw()});
const start=()=>`<header><h1>머니모아</h1></header>${install()}<section class="hero"><b style="font-size:28px">앱테크로 모은 돈,<br>자동으로 적어 드려요</b></section>
  <form id="start"><section><h2>쓰는 앱을 골라 주세요</h2><div class="chips">${PRE.map(([n],k)=>`<label><input type="checkbox" id="p${k}" name="p" value="${k}">${n}</label>`).join('')}</div><button class="main wide">시작하기</button></section></form><div class="act"><button data-a="addapp">다른 앱 직접 추가</button><button data-a="restore">백업 불러오기</button></div>`;
let shown='',ver=null;
function draw(){const h=!live().length&&!Object.keys(S.log).length?start():view==='month'?months():view==='set'?settings():home();if(h===shown)return;const f=document.activeElement?.dataset,q=f?.a&&[f.a,f.id];shown=h;$('#app').innerHTML=h;if(q)[...document.querySelectorAll('#app [data-a]')].find(e=>e.dataset.a===q[0]&&e.dataset.id===q[1])?.focus({preventScroll:true})}

function sheet(h,fn){const d=$('#dlg');dlg=fn;d.innerHTML='<form id="form">'+h+'</form>';if(!d.open)d.showModal()}
const shut=()=>{dlg=null;$('#dlg').close()};
const num=(id,l,v,x='')=>`<label class="f">${l}<input id="${id}" name="${id}" value="${v??''}" type="text" inputmode="numeric" pattern="[0-9]{1,7}" maxlength="7" ${x}></label>`;
const END='<div class="act"><button class="main">저장</button><button type="button" data-a="shut">취소</button>';
function amount(id,back,on=day){
  const i=item(id),k=on+'|'+id,x=S.log[k];
  sheet(`<h2>${back?esc(full(i))+'에서 얼마 받았나요?':esc(full(i))}</h2>${num('v','받은 금액 (원)',x?.v??i.auto,'required')}<label class="ck"><input type="checkbox" id="always" name="always" ${i.auto!=null||!x?'checked':''}><span>다음부터 다녀오면 이 금액으로 자동 기록</span></label>${back?'<p class="dim">매번 금액이 다르면 체크를 끄고 캡처로 입력하세요.</p>':''}${END}${x?'<button type="button" class="bad" data-a="del" data-id="'+k+'">기록 삭제</button>':''}<button type="button" data-a="shotfor" data-id="${id}">캡처로 입력</button></div>`,
  F=>{const v=int(F.get('v')),al=F.has('always');shut();change(()=>{S.log[k]={v,how:'m'};const n=item(id);n.auto=al?v:null},full(i)+' '+won(v)+' 기록했어요')});
}
// 고른 앱의 미션을 넣는다. 전에 지운 미션이면 되살려서 지난 기록과 이어지게 한다
function join([app,url,ms]){for(const name of ms){const o=S.items.find(i=>i.app===app&&i.name===name);if(o)o.off=false;else S.items.push({id:uid(),app,name,url,auto:null,off:false})}}
function addApp(){
  const rest=PRE.map((p,k)=>[p,k]).filter(([p])=>!live().some(i=>i.app===p[0]));
  sheet(`<h2>앱 추가</h2>${rest.length?`<div class="chips">${rest.map(([p,k])=>`<label><input type="checkbox" id="q${k}" name="q" value="${k}">${p[0]}</label>`).join('')}</div>`:''}<label class="f">${rest.length?'목록에 없는 앱 이름':'앱 이름'}<input id="new-app" name="app" maxlength="30"></label><label class="f">미션 이름<input id="new-mis" name="name" maxlength="30" value="출석체크"></label><p class="dim">열기를 누르면 플레이스토어에서 그 앱을 찾아 열 수 있어요.</p><p id="err" class="bad" role="alert"></p><div class="act"><button class="main">추가</button><button type="button" data-a="shut">취소</button></div>`,
  F=>{const p=F.getAll('q').map(n=>PRE[n]),n=String(F.get('app')||'').trim(),m=String(F.get('name')||'').trim()||'출석체크';
    if(n)p.push([n,'https://play.google.com/store/search?c=apps&q='+encodeURIComponent(n),[m]]);
    if(!p.length){$('#err').textContent='앱을 고르거나 이름을 적어 주세요.';return}
    shut();change(()=>p.forEach(join),p.map(x=>x[0]).join(', ')+' 추가했어요')});
}
function edit(id){
  const i=item(id)||{app:'',name:'',url:'',auto:null};
  sheet(`<h2>${id?'미션 수정':'미션 추가'}</h2><label class="f">앱 이름<input id="app-n" name="app" value="${esc(i.app)}" maxlength="30" required></label><label class="f">미션 이름 (선택)<input id="mis-n" name="name" value="${esc(i.name)}" maxlength="30"></label>${num('auto','매일 받는 금액 (선택, 원)',i.auto)}<label class="f">앱 주소 (선택, https://)<input id="url" name="url" value="${esc(i.url)}" maxlength="500" pattern="(https|intent)://.+"></label><p class="dim">플레이스토어 앱 화면의 공유 링크를 넣으면 열기 버튼이 생겨요.</p>${END}${id?'<button type="button" class="bad" data-a="off" data-id="'+id+'">삭제</button>':''}</div>`,
  F=>{const g=n=>String(F.get(n)||'').trim(),v={app:g('app'),name:g('name'),url:g('url'),auto:g('auto')===''?null:int(g('auto'))};if(!v.app)return;shut();change(()=>{if(id)Object.assign(item(id),v);else S.items.push({id:uid(),off:false,...v})},'저장했어요')});
}

// 다른 앱에서 돌아왔을 때: 정해 둔 금액이 있으면 바로 기록, 없으면 한 번만 묻는다
function returned(){
  const v=visit.get();if(!v||document.hidden)return;
  const gone=Date.now()-v.at;if(!v.left||gone<5000)return;
  visit.set({...v,left:0,used:1});load();
  const i=item(v.id);if(!i||i.off||gone>6*36e5||S.log[v.d+'|'+v.id])return;
  if(i.auto!=null)change(()=>{S.log[v.d+'|'+v.id]={v:item(v.id).auto,how:'a'}},full(i)+' '+won(i.auto)+' 자동으로 기록했어요');
  else if(!$('#dlg').open)amount(v.id,true,v.d);
}
// 캡처나 공유받은 글을 어느 미션에 적을지: 직접 고른 미션 > 화면의 미션 이름 > 화면의 앱 이름 > 방금 열었던 미션
function guess(text,forId){
  if(item(forId))return forId;const t=text.replace(/\s/g,''),z=s=>s.replace(/\s/g,''),L=live();
  const vis=visit.get(),recent=vis&&Date.now()-vis.at<18e5&&L.find(i=>i.id===vis.id);
  const uniq=x=>x.length===1?x[0].id:null,by=L.filter(i=>i.name.length>1&&t.includes(z(i.name)));
  if(recent&&by.includes(recent))return recent.id;
  const byApp=by.filter(i=>t.includes(z(i.app)));
  return uniq(byApp)||uniq(by)||(recent?recent.id:null)||uniq(L.filter(i=>t.includes(z(i.app))));
}
function put(id,v,key,d){change(()=>{const k=d+'|'+id,x=S.log[k];S.log[k]={v:int((x&&x.how==='c'?x.v:0)+v),how:'c'};if(key)S.seen=[...S.seen,key].slice(-200)},full(item(id))+' '+won(v)+' 캡처에서 기록했어요')}
function ask(id,list,key,d){return new Promise(done=>{
  sheet(`<h2>${list.length?'이 금액이 맞나요?':'금액을 찾지 못했어요'}</h2>${list.length?`<div class="chips">${list.map((v,n)=>`<label><input type="radio" id="c${n}" name="c" value="${v}" ${n?'':'checked'}>${won(v)}</label>`).join('')}</div>`:''}${num('v',list.length?'다른 금액이면 직접 입력':'받은 금액 (원)','',list.length?'':'required')}<p class="f">어느 미션인가요?</p><div class="chips">${live().map((i,n)=>`<label><input type="radio" id="m${n}" name="m" value="${i.id}" required ${i.id===id?'checked':''}>${esc(full(i))}</label>`).join('')}</div>${END}</div>`,
  F=>{const v=int(F.get('v')||F.get('c')),m=F.get('m');shut();put(m,v,key,d);done()});$('#dlg').addEventListener('close',done,{once:true})})}
let reading=false;
async function take(things,forId){reading=true;try{await takeAll(things,forId)}finally{reading=false}}
async function takeAll(things,forId){
  visit.get()&&visit.set({...visit.get(),left:0});
  for(const x of things){
    const d=view==='home'?day:today();let r,key;
    try{
      if(typeof x==='string')r={text:x,...findAmount(x.split('\n').map(t=>({t})))};
      else{key=[...new Uint8Array(await crypto.subtle.digest('SHA-256',await x.arrayBuffer()))].slice(0,8).map(b=>b.toString(16).padStart(2,'0')).join('');
        if(S.seen.includes(key)){toast('이미 기록한 캡처예요');continue}
        toast('캡처에서 금액을 찾고 있어요');r=await readShot(x)}
    }catch{toast('캡처를 읽지 못했어요. 인터넷 연결을 확인하고 다시 골라 주세요');continue}
    const id=guess(r.text,forId);
    $('#toast').hidden=true;
    if(r.sure!=null&&id)put(id,r.sure,key,d);else if(live().length)await ask(id,r.list,key,d);
  }
}
async function inbox(){
  if(!new URLSearchParams(location.search).has('shared'))return;
  history.replaceState(null,'','./');view='home';day=today();draw();const c=await caches.open('moa-shared'),out=[];
  for(const k of await c.keys()){const r=await c.match(k);out.push(k.url.endsWith('-t')?await r.text():await r.blob());await c.delete(k)}
  if(!live().length)return toast('먼저 쓰는 앱을 골라 주세요');
  const img=out.filter(x=>typeof x!=='string');await take(img.length?img:out);
}
let shotFor=null;const pickShot=id=>{shotFor=id;$('#pick').value='';$('#pick').click()};
$('#pick').addEventListener('change',e=>take([...e.target.files],shotFor));
const A={
  to:e=>{view=e.id;if(view==='home')day=today();draw();scrollTo(0,0)},day:e=>{const d=add(day,+e.id);if(d<=today())day=d;draw()},see:e=>{view='home';day=e.id;draw();scrollTo(0,0)},
  mon:e=>{const[y,m]=month.split('-').map(Number);month=ds(new Date(y,m-1+ +e.id,1)).slice(0,7);draw()},
  open:e=>{const i=item(e.id);visit.set({id:i.id,at:Date.now(),d:today(),left:0});if(self!==top)window.open(i.url,'_blank');else location.href=i.url},
  amt:e=>amount(e.id),item:e=>edit(e.id),addapp:addApp,check:()=>update(true),install:async()=>{const p=prompter;prompter=null;await p?.prompt();draw()},shut,shot:()=>pickShot(null),shotfor:e=>{shut();pickShot(e.id)},
  del:e=>{shut();change(()=>delete S.log[e.id],'기록을 삭제했어요')},off:e=>{shut();change(()=>item(e.id).off=true,'미션을 삭제했어요. 지난 기록은 남아 있어요')},
  undo:()=>{if(old){S=clean(JSON.parse(old));old=null;save();draw();toast('되돌렸어요')}},
  backup:()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify({format:'moneymoa-web',...S})],{type:'application/json'}));a.download='머니모아-백업-'+today()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),9000)},
  restore:()=>sheet(`<h2>백업 불러오기</h2><p class="dim">지금 기록이 백업 내용으로 바뀌어요.</p><label class="f">백업 파일<input type="file" id="bk" name="bk" accept=".json,application/json" required></label><p id="err" class="bad" role="alert"></p><div class="act"><button class="main">불러오기</button><button type="button" data-a="shut">취소</button></div>`,
    async F=>{let o;try{o=clean(JSON.parse(await F.get('bk').text()))}catch{$('#err').textContent='머니모아 백업 파일이 아니에요.';return}shut();change(()=>S=o,'백업을 불러왔어요')})
};
document.addEventListener('click',e=>{const b=e.target.closest('[data-a]');if(b)A[b.dataset.a]?.(b.dataset)});
document.addEventListener('submit',e=>{e.preventDefault();const F=new FormData(e.target);
  if(e.target.id==='form')return dlg?.(F);
  const p=F.getAll('p').map(n=>PRE[n]);if(!p.length)return toast('앱을 하나 이상 골라 주세요');navigator.storage?.persist?.().catch(()=>{});
  change(()=>p.forEach(join))});
document.addEventListener('visibilitychange',()=>{const v=visit.get();if(document.hidden){if(v&&!v.left&&!v.used)visit.set({...v,left:1})}else{tidy();returned()}});
const tidy=()=>{const t=today();if(t!==last){if(day===last)day=t;last=t}load();draw()};setInterval(()=>today()!==last&&tidy(),20000);
addEventListener('storage',e=>{if(e.key===KEY){load();draw()}});
// 새 버전이 올라오면 다음에 앱을 볼 때 스스로 바뀐다. 입력 중이거나 되돌리기가 떠 있으면 기다린다
let checked=0;
async function update(asked){
  if(document.hidden||asked!==true&&Date.now()-checked<6e4)return;checked=Date.now();
  try{
    const r=await fetch('version.txt',{cache:'no-store'});if(!r.ok)throw 0;const v=(await r.text()).trim();
    if(ver===null||v===ver){ver=v;draw();if(asked===true)toast('최신 버전을 쓰고 있어요');return}
    const go=()=>{try{sessionStorage.setItem('moa-new','1')}catch{}location.reload()};
    if(asked===true)return go();
    const wait=()=>$('#dlg').open||!$('#toast').hidden||$('#start :checked')||reading?setTimeout(wait,3000):go();wait();
  }catch{if(asked===true)toast('확인하지 못했어요. 인터넷 연결을 살펴봐 주세요')}
}
document.addEventListener('visibilitychange',update);setInterval(update,3e5);
load();draw();update();
try{if(sessionStorage.getItem('moa-new')){sessionStorage.removeItem('moa-new');toast('새 버전으로 바뀌었어요')}}catch{}
if(self===top&&(location.protocol==='https:'||location.hostname==='localhost')){const l=document.createElement('link');l.rel='manifest';l.href='manifest.webmanifest';document.head.append(l);navigator.serviceWorker?.register('sw.js').catch(()=>{})}
if(new URLSearchParams(location.search).has('shared'))inbox();else returned();
