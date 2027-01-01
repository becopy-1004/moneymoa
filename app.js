import{findAmount,parseDay,parseMoni,readDay,readShot}from'./read.js';
const KEY='moneymoa-web-1',$=s=>document.querySelector(s),RD=/^\d{4}-\d\d-\d\d$/;
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';'),won=n=>n.toLocaleString('ko-KR')+'원';
const p2=n=>String(n).padStart(2,'0'),ds=d=>d.getFullYear()+'-'+p2(d.getMonth()+1)+'-'+p2(d.getDate()),today=()=>ds(new Date());
const pd=s=>{const[y,m,d]=s.split('-').map(Number);return new Date(y,m-1,d)},add=(s,n)=>{const d=pd(s);d.setDate(d.getDate()+n);return ds(d)};
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,6);
const go=(s,p,h='')=>`intent://${h}#Intent;scheme=${s};package=${p};end`;
// 각 앱의 공식 주소로 바로 연다. 앱이 없거나 주소가 바뀌면 크롬이 플레이스토어의 그 앱 화면을 연다
const PRE=[['토스',go('supertoss','viva.republica.toss'),['행운복권','혜택 미션','만보기','함께 토스 켜기']],['카카오페이',go('kakaopay','com.kakaopay.app'),['출석체크']],['카카오톡',go('kakaotalk','com.kakao.talk'),['포인트 받기']],['캐시워크',go('cwapp','com.cashwalk.cashwalk','onelink'),['만보기']],['네이버',go('naversearchapp','com.nhn.android.search'),['클릭 적립']],['OK캐쉬백',go('ocbt','com.skmc.okcashbag.home_google','com.skmc.okcashbag.home_google/main'),['출석체크']],['모니모',go('monimoapp','net.ib.android.smcard','adbrix'),['출석체크']]];
// 드롭다운에만 나오는 앱. 결제사 연동 문서에 공개된 앱 주소를 쓴다
const MORE=[['KB Pay','kb-acp','com.kbcard.cxh.appcard'],['신한 SOL페이','shinhan-sr-ansimclick','com.shcard.smartpay'],['하나머니','hanawalletmembers','kr.co.hanamembers.hmscustomer'],['페이북','ispmobile','kvp.jjy.MispAndroid320'],['L.POINT','lmslpay','com.lottemembers.android'],['삼성월렛','samsungpay','com.samsung.android.spay']].map(([n,s,p])=>[n,go(s,p),['출석체크']]);
const int=v=>Number.isInteger(+v)&&+v>=0&&+v<=9999999?+v:0;
// 저장된 값과 백업은 항상 여기서 형식을 확인한다. how: a 정해 둔 금액, c 캡처, m 직접 입력
function clean(o){
  if(!o||!Array.isArray(o.items)||typeof o.log!=='object')throw Error('형식');
  const items=o.items.filter(i=>/^\w{1,24}$/.test(i?.id)).map(i=>({id:i.id,app:String(i.app||'이름 없음').slice(0,30),name:String(i.name||'').slice(0,30),url:/^(https:|intent:)\/\//.test(i.url)?String(i.url).slice(0,500):'',auto:i.auto==null?null:int(i.auto),off:!!i.off})),has=new Set(items.map(i=>i.id)),log={};
  for(const[k,v]of Object.entries(o.log||{})){const[d,id]=k.split('|');if(RD.test(d)&&has.has(id)&&v)log[k]={v:int(v.v),how:/^[acm]$/.test(v.how)?v.how:'m'}}
  return{items,log,ok:!!o.ok,del:o.del!==false,misc:(Array.isArray(o.misc)?o.misc:[]).map(x=>String(x).slice(0,40)).slice(-100),seen:(Array.isArray(o.seen)?o.seen:[]).map(String).slice(-200)};
}
let S={items:[],log:{},ok:false,del:true,misc:[],seen:[]},view='home',day=today(),month=day.slice(0,7),old=null,tt,broken=false,last=today(),dlg=null;
const load=()=>{try{const r=localStorage.getItem(KEY);if(r)S=clean(JSON.parse(r))}catch{broken=true}
  // 토스 내역에는 버튼 누르기가 '혜택 미션'으로 나온다. 기록은 그대로 두고 이름만 맞춘다
  const t=S.items.filter(i=>i.app==='토스'),b=t.find(i=>i.name==='버튼 누르기'&&!i.off);if(b&&!t.some(i=>i.name==='혜택 미션'))b.name='혜택 미션';
  // 직접 적은 이름이 아는 앱이면 검색 화면 대신 그 앱의 주소를 쓴다
  for(const i of S.items){const k=[...PRE,...MORE].find(p=>p[0]===i.app);if(k&&/^https:\/\/play\.google\.com\//.test(i.url))i.url=k[1]}};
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
  return `<header><h1>머니모아${tag()}</h1><div><button data-a="to" data-id="month">내역</button><button data-a="to" data-id="set">설정</button></div></header>${warn()}${install()}
  <section class="hero"><div class="sp"><button data-a="day" data-id="-1" aria-label="이전 날">이전</button><span>${d.getMonth()+1}월 ${d.getDate()}일${day===t?' 오늘':''}</span><button data-a="day" data-id="1" aria-label="다음 날" ${day>=t?'disabled':''}>다음</button></div><b>${won(sum(day))}</b><span>이번 달 ${won(sum(day.slice(0,7)))}</span></section>
  ${live().some(i=>i.app==='토스')&&day===today()?'<section><h2>토스 한 번에 기록</h2><p class="dim">미션을 모두 끝낸 뒤 누르세요. 토스 적립 내역이 열리면 화면을 캡처하고 돌아오면 돼요.</p><button class="main wide" style="margin-top:12px" data-a="fetch">오늘 적립 가져오기</button></section>':''}
  ${live().some(i=>i.app==='모니모')&&day===today()?'<section><h2>모니모 한 번에 기록</h2><p class="dim">모니머니 내역에서 이번 달이 보이게 캡처하고 돌아오세요. 오늘 받은 금액을 확인하고 기록해요.</p><button class="main wide" style="margin-top:12px" data-a="fetchmoni">모니모 적립 가져오기</button></section>':''}
  ${apps.map(a=>`<section><h2>${esc(a)}</h2><ul>${live().filter(i=>i.app===a).map(row).join('')}</ul></section>`).join('')}
  <div class="act"><button class="main" data-a="addapp">앱 추가</button><button class="soft" data-a="item">미션 추가</button><button data-a="shot">캡처 고르기</button></div>`}
// 토스를 한 번에 가져오기 시작했으면 미션마다 묻지 않는다
const late=i=>S.ok&&i.app==='토스'&&i.auto==null;
function row(i){
  const x=S.log[day+'|'+i.id],on=day===today(),n=esc(full(i));
  const s=x?`${won(x.v)} ${HOW[x.how]}`:i.auto!=null?`돌아오면 ${won(i.auto)} 자동 기록`:late(i)?'오늘 적립 가져오기로 기록해요':'처음 한 번만 금액을 정해요';
  return `<li><div>${esc(i.name||i.app)}<div class="dim">${s}</div></div>${x?`<button data-a="amt" data-id="${i.id}" aria-label="${n} 금액 고치기">고치기</button>`:!i.url||!on||late(i)?`<button class="soft" data-a="amt" data-id="${i.id}" aria-label="${n} 금액 입력">입력</button>`:''}${i.url&&on?`<button class="${x?'':'main'}" data-a="open" data-id="${i.id}" aria-label="${n} 열기">열기</button>`:''}</li>`}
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
  <section><h2>금액이 자동으로 기록되는 방법</h2><p class="dim">매일 같은 금액: 열기로 다녀오면 정해 둔 금액을 기록해요. 실제로 받았는지는 확인하지 못해요.</p><p class="dim" style="margin-top:8px">토스: 오늘 적립 가져오기를 누르고 적립 내역을 한 번만 캡처하면 미션별로 기록해요.</p><p class="dim" style="margin-top:8px">다른 앱: 받은 화면을 캡처하고 공유에서 머니모아를 고르세요.</p><p class="dim" style="margin-top:8px">캡처와 기록은 폰 밖으로 보내지 않아요.</p>${self.showDirectoryPicker?'<button class="soft" style="margin-top:12px" data-a="folder">스크린샷 폴더 다시 고르기</button>':''}</section>
  <section><h2>미션</h2><ul>${live().map(i=>`<li><div>${esc(full(i))}<div class="dim">${i.auto!=null?'자동 '+won(i.auto):'자동 금액 없음'}</div></div><button data-a="item" data-id="${i.id}" aria-label="${esc(full(i))} 수정">수정</button></li>`).join('')}</ul><div class="act"><button class="soft" data-a="addapp">앱 추가</button><button class="soft" data-a="item">미션 추가</button></div></section>
  ${self.showDirectoryPicker?`<section><div class="sp"><div><h2>기록 후 캡처 삭제 묻기</h2><p class="dim">${S.del?'켜져 있어요. 오늘 적립 가져오기가 끝나면 캡처를 지울지 물어봐요.':'꺼져 있어요. 묻지 않고 캡처를 갤러리에 그대로 둬요.'}</p></div><button class="soft" data-a="del1" aria-pressed="${S.del}">${S.del?'끄기':'켜기'}</button></div></section>`:''}
  <section><h2>백업</h2><p class="dim">기록은 이 폰의 브라우저에만 있어요. 폰을 바꾸거나 인터넷 기록을 지우기 전에 저장하세요.</p><div class="act"><button class="soft" data-a="backup">백업 저장</button><button data-a="restore">불러오기</button></div></section>
  <section><div class="sp"><div><h2>자동 반영</h2><p class="dim">새 버전이 나오면 앱이 스스로 바뀌어요. 기록은 그대로 남아요.</p><p style="margin-top:6px"><b>지금 버전 ${NO}</b>${latest===true?' (최신이에요)':latest===false?' (새 버전이 있어요)':''}</p></div><button class="soft" data-a="check">새 버전 확인</button></div></section>`;
// 브라우저가 설치를 허락할 때만 보인다
let prompter=null;
const install=()=>prompter?'<section><div class="sp"><div><h2>홈 화면에 추가</h2><p class="dim">돼지 아이콘으로 바로 열 수 있어요.</p></div><button class="main" data-a="install">추가</button></div></section>':'';
addEventListener('beforeinstallprompt',e=>{e.preventDefault();prompter=e;draw()});addEventListener('appinstalled',()=>{prompter=null;draw()});
const start=()=>`<header><h1>머니모아${tag()}</h1></header>${install()}<section class="hero"><b style="font-size:28px">앱테크로 모은 돈,<br>자동으로 적어 드려요</b></section>
  <form id="start"><section><h2>쓰는 앱을 골라 주세요</h2><div class="chips">${PRE.map(([n],k)=>`<label><input type="checkbox" id="p${k}" name="p" value="${k}">${n}</label>`).join('')}</div><button class="main wide">시작하기</button></section></form><div class="act"><button data-a="addapp">다른 앱 직접 추가</button><button data-a="restore">백업 불러오기</button></div>`;
// 지금 돌고 있는 코드의 버전. 서버의 번호가 아니라 이 파일의 주소에서 읽어야 예전 코드인지 알 수 있다
// 올릴 때마다 1씩 커지는 번호. 자동 반영이 배포할 때 적어 넣는다
const NO='시험용',tag=()=>`<small class="ver">버전 ${NO}</small>`;let latest=null;
let shown='',ver=new URL(import.meta.url).searchParams.get('v');
// 안드로이드 크롬에서만 쓴다. 다른 브라우저면 기록을 들고 크롬으로 옮겨 준다
const UA=navigator.userAgent,other=/iPhone|iPad/.test(UA)?'ios':/Android/.test(UA)&&(/SamsungBrowser|KAKAOTALK|NAVER|; wv\)|EdgA|OPR\/|Whale|Firefox|DuckDuckGo|Instagram|FBAN|FBAV|Line\//.test(UA)||!/Chrome\//.test(UA))?'android':null;
const pack=()=>{const b=new TextEncoder().encode(JSON.stringify({items:S.items,log:S.log,ok:S.ok}));let t='';b.forEach(c=>t+=String.fromCharCode(c));return btoa(t).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')};
const unpack=t=>clean(JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(t.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0)))));
function gate(){
  const has=Object.keys(S.log).length,p=S.items.length?pack():'',fit=p.length<6e4,u=location.host+location.pathname+(p&&fit?'#move='+p:'');
  return `<header><h1>머니모아${tag()}</h1></header><section class="hero"><b style="font-size:28px">크롬에서 열어 주세요</b><span>${other==='ios'?'머니모아는 안드로이드 폰의 크롬에서만 쓸 수 있어요.':'캡처를 자동으로 찾는 기능이 크롬에서만 돼요.'}</span></section>${other==='ios'?'':`<section>${has?`<p>여기 적은 기록 ${has}개도 ${fit?'함께 옮겨요.':'있어요. 먼저 백업을 저장하고 크롬의 설정에서 불러오세요.'}</p>`:''}<a class="main go" id="chrome" href="intent://${esc(u)}#Intent;scheme=https;package=com.android.chrome;end">크롬으로 열기</a></section>`}${has?'<div class="act"><button data-a="backup">백업 저장</button></div>':''}`}
// 옮겨 온 기록은 이미 있는 기록을 바꾸지 않고 빈 곳에만 넣는다
function moved(){
  const m=location.hash.match(/^#move=([\w-]+)$/);if(!m)return;history.replaceState(null,'','./');let o;try{o=unpack(m[1])}catch{return toast('기록을 옮기지 못했어요. 백업 파일로 옮겨 주세요')}
  let n=0;change(()=>{const to={};for(const i of o.items){let x=S.items.find(y=>y.app===i.app&&y.name===i.name);if(!x){x={...i,id:S.items.some(y=>y.id===i.id)?uid():i.id};S.items.push(x)}to[i.id]=x.id}
    for(const[k,x]of Object.entries(o.log)){const[d,id]=k.split('|'),q=d+'|'+to[id];if(!S.log[q]){S.log[q]=x;n++}}});toast('기록 '+n+'개를 옮겨 왔어요',true)}
function draw(){const h=other?gate():!live().length&&!Object.keys(S.log).length?start():view==='month'?months():view==='set'?settings():home();if(h===shown)return;const f=document.activeElement?.dataset,q=f?.a&&[f.a,f.id];shown=h;$('#app').innerHTML=h;if(q)[...document.querySelectorAll('#app [data-a]')].find(e=>e.dataset.a===q[0]&&e.dataset.id===q[1])?.focus({preventScroll:true})}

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
const find=n=>'https://play.google.com/store/search?c=apps&q='+encodeURIComponent(n);
// 앱 고르기. 직접 입력을 고를 때만 이름 칸이 나온다
const picker=(opts,hint)=>`<label class="f">앱<select id="app-s" name="sel" required><option value="" selected disabled>${hint}</option>${opts.map(([v,n])=>`<option value="${esc(v)}">${esc(n)}</option>`).join('')}<option value="+">직접 입력</option></select></label><label class="f" id="own" hidden>앱 이름<input id="app-n" name="app" maxlength="30"></label>`;
const picked=fn=>{const e=$('#app-s');e.addEventListener('change',()=>{const own=e.value==='+';$('#own').hidden=!own;$('#app-n').required=own;fn?.(e.value,own);if(own)$('#app-n').focus()})};
function addApp(){
  const all=[...PRE,...MORE],rest=all.map((p,k)=>[k,p[0]]).filter(([,n])=>!live().some(i=>i.app===n));
  sheet(`<h2>앱 추가</h2>${picker(rest,'앱을 골라 주세요')}<label class="f">미션 (여러 개면 쉼표로 나눠요)<input id="new-mis" name="name" maxlength="80" value="출석체크"></label><div class="act"><button class="main">추가</button><button type="button" data-a="shut">취소</button></div>`,
  F=>{const v=F.get('sel'),n=String(F.get('app')||'').trim(),p=v==='+'?all.find(p=>p[0]===n)||[n,find(n)]:all[v];if(!p?.[0])return;
    const ms=[...new Set(String(F.get('name')||'').split(',').map(x=>x.trim().slice(0,30)).filter(Boolean))];
    shut();change(()=>join([p[0],p[1],ms.length?ms:['출석체크']]),p[0]+' 추가했어요')});
  picked((v,own)=>$('#new-mis').value=own?'출석체크':all[v][2].join(', '));
}
function addMission(){
  const apps=[...new Map(live().map(i=>[i.app,i.url])).entries()];if(!apps.length)return addApp();
  sheet(`<h2>미션 추가</h2>${picker(apps.map(([n])=>[n,n]),'앱을 골라 주세요')}<label class="f">미션 이름<input id="mis-n" name="name" maxlength="30" required></label>${num('auto','매일 받는 금액 (선택, 원)',null)}${END}</div>`,
  F=>{const v=F.get('sel'),app=v==='+'?String(F.get('app')||'').trim():v,name=String(F.get('name')||'').trim();if(!app||!name)return;
    const url=apps.find(a=>a[0]===app)?.[1]??[...PRE,...MORE].find(p=>p[0]===app)?.[1]??find(app),a=F.get('auto')===''?null:int(F.get('auto'));
    shut();change(()=>{join([app,url,[name]]);if(a!=null)S.items.find(i=>i.app===app&&i.name===name).auto=a},app+' '+name+' 추가했어요')});
  picked();
}
function edit(id){
  const i=item(id);
  sheet(`<h2>미션 수정</h2><label class="f">앱 이름<input id="app-n" name="app" value="${esc(i.app)}" maxlength="30" required></label><label class="f">미션 이름 (선택)<input id="mis-n" name="name" value="${esc(i.name)}" maxlength="30"></label>${num('auto','매일 받는 금액 (선택, 원)',i.auto)}<label class="f">앱 주소 (선택, https://)<input id="url" name="url" value="${esc(i.url)}" maxlength="500" pattern="(https|intent)://.+"></label><p class="dim">플레이스토어 앱 화면의 공유 링크를 넣으면 열기 버튼이 생겨요.</p>${END}<button type="button" class="bad" data-a="off" data-id="${id}">삭제</button></div>`,
  F=>{const g=n=>String(F.get(n)||'').trim(),v={app:g('app'),name:g('name'),url:g('url'),auto:g('auto')===''?null:int(g('auto'))};if(!v.app)return;shut();change(()=>{Object.assign(item(id),v)},'저장했어요')});
}

// 다른 앱에서 돌아왔을 때: 정해 둔 금액이 있으면 바로 기록, 없으면 한 번만 묻는다
function returned(){
  const v=visit.get();if(!v||document.hidden)return;
  const gone=Date.now()-v.at;if(!v.left||gone<5000)return;
  if(v.day)return fresh().then(ok=>{if(!ok||visit.get()?.used)return;visit.set({...v,left:0,used:1});load();return collect(v)});
  visit.set({...v,left:0,used:1});load();
  const i=item(v.id);if(!i||i.off||gone>6*36e5||S.log[v.d+'|'+v.id])return;
  if(i.auto!=null)change(()=>{S.log[v.d+'|'+v.id]={v:item(v.id).auto,how:'a'}},full(i)+' '+won(i.auto)+' 자동으로 기록했어요');
  else if(!late(i)&&!$('#dlg').open)amount(v.id,true,v.d);
}
// 캡처나 공유받은 글을 어느 미션에 적을지: 직접 고른 미션 > 화면의 미션 이름 > 화면의 앱 이름 > 방금 열었던 미션
function guess(text,forId){
  if(item(forId))return forId;const t=text.replace(/\s/g,''),z=s=>s.replace(/\s/g,''),L=live();
  const vis=visit.get(),recent=vis&&Date.now()-vis.at<18e5&&L.find(i=>i.id===vis.id);
  const uniq=x=>x.length===1?x[0].id:null,by=L.filter(i=>i.name.length>1&&(t.includes(z(i.name))||i.app==='토스'&&i.name==='혜택 미션'&&/버[튼트]누르기/.test(t)));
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
      else{key=await keyOf(x);
        if(S.seen.includes(key)){toast('이미 기록한 캡처예요');continue}
        toast('캡처에서 금액을 찾고 있어요');r=await readShot(x)}
    }catch{toast('캡처를 읽지 못했어요. 인터넷 연결을 확인하고 다시 골라 주세요');continue}
    // 금액이 여러 개면 토스 적립 내역인지 본다
    if(r.many&&!forId&&live().some(i=>i.app==='토스')){const q=await readDay(x).catch(()=>null),t=today();if(q&&mine(q)){$('#toast').hidden=true;toast('머니모아 화면을 찍은 캡처예요. 토스 적립 내역을 캡처해 주세요');continue}if(q&&[q.A,q.B].every(l=>Object.keys(tally(parseDay(l,t),t)).some(k=>k!=='기타 적립'))){await takeDay([q],[key],t);continue}}
    if(!forId&&typeof x!=='string'&&live().some(i=>i.app==='모니모')&&/모니머니/.test(r.text.replace(/\s/g,''))&&/20\d\d년\d{1,2}월/.test(r.text.replace(/\s/g,''))){const q=await readDay(x).catch(()=>null);if(q&&moni(q,today())){takeMoni([q],[key],today());continue}}
    const id=guess(r.text,forId);
    $('#toast').hidden=true;
    if(r.sure!=null&&id)put(id,r.sure,key,d);else if(live().length)await ask(id,r.list,key,d);
  }
}
// ---------- 토스 하루치 한 번에 가져오기 ----------
// 토스 공식 안내 링크(toss.im/_m/ZtldjQg)가 여는 앱 속 주소를 바로 연다. 안 되면 그 링크로 간다
const HISTORY='intent://benefit-tab/my-point-history?referrer=cx_chatting#Intent;scheme=servicetoss;package=viva.republica.toss;S.browser_fallback_url='+encodeURIComponent('https://toss.im/_m/ZtldjQg')+';end';
// 고른 폴더는 이 브라우저의 보관함(IndexedDB)에 기억한다
const box=(mode,fn)=>new Promise((ok,no)=>{const o=indexedDB.open('moneymoa',1);o.onupgradeneeded=()=>o.result.createObjectStore('h');o.onerror=()=>no(o.error);o.onsuccess=()=>{const t=o.result.transaction('h',mode),r=fn(t.objectStore('h'));t.oncomplete=()=>{o.result.close();ok(r.result)};t.onerror=()=>no(t.error)}});
const folder=()=>box('readonly',s=>s.get('shots')).catch(()=>null);
const allowed=async(h,ask,mode='read')=>{try{return(await h.queryPermission({mode}))==='granted'||ask&&(await h.requestPermission({mode}))==='granted'}catch{return false}};
async function chooseFolder(){
  let h;try{h=await showDirectoryPicker({id:'shots',mode:'read',startIn:'pictures'})}catch(e){if(e.name!=='AbortError')toast('이 폴더는 열 수 없어요. DCIM 안의 Screenshots를 골라 주세요');return false}
  await box('readwrite',s=>s.put(h,'shots')).catch(()=>{});return true}
let from='토스';
const openToss=()=>{shut();visit.set({day:1,from,at:Date.now(),d:today(),left:0});const m=from==='모니모';if(self!==top)window.open(m?'https://www.monimo.com/':'https://toss.im/_m/ZtldjQg','_blank');else location.href=m?PRE.find(p=>p[0]==='모니모')[1]:HISTORY};
const SNAP='<p class="dim" style="margin-top:8px">캡처: 전원과 음량 내리기 버튼을 함께 짧게 누르거나, 손날로 화면을 쓸어 넘기세요.</p>';
const ready=()=>sheet(from==='모니모'?`<h2>모니모를 열게요</h2><p>1. 모니모에서 <b>모니머니</b> 금액을 눌러 내역으로 들어가세요.</p><p style="margin-top:8px">2. 위쪽의 <b>${+today().slice(0,4)}년 ${+today().slice(5,7)}월</b>과 오늘 적립이 함께 보이게 캡처하세요.</p><p style="margin-top:8px">3. 머니모아로 돌아오세요.</p>${SNAP}<div class="act"><button type="button" class="main" data-a="toss">모니모 열기</button><button type="button" data-a="shut">취소</button></div>`:`<h2>준비됐어요</h2><p>토스 적립 내역이 열리면 화면을 캡처하고 머니모아로 돌아오세요.</p>${SNAP}<div class="act"><button type="button" class="main" data-a="toss">토스 적립 내역 열기</button><button type="button" data-a="shut">취소</button></div>`,()=>{});
async function fetchDay(app='토스'){
  from=app;const go=()=>from==='토스'&&S.ok?openToss():ready();
  if(!self.showDirectoryPicker)return go();
  const h=await folder();
  if(h)return go();
  sheet(`<h2>처음 한 번만 폴더를 골라 주세요</h2><p>캡처를 스스로 찾으려면 스크린샷 폴더를 볼 수 있어야 해요. 열리는 창에서 DCIM, Screenshots 순서로 들어가 아래쪽 버튼으로 허용하세요.</p><p style="margin-top:8px"><b>허용 창에 ${esc(location.host)} 이 나와요.</b> 머니모아 앱의 주소예요. 캡처가 GitHub에 저장된다는 뜻이 아니에요.</p><p class="dim" style="margin-top:8px">${from}를 연 뒤에 새로 생긴 캡처만 읽고, 폰 밖으로 보내지 않아요.${S.del?' 기록이 끝나면 캡처를 지울지 물어봐요.':''}</p><div class="act"><button type="button" class="main" data-a="setup">폴더 고르기</button><button type="button" data-a="nofolder">폴더 없이 하기</button></div>`,()=>{});
}
// 파일 이름의 날짜와 시각으로 먼저 거르고(갤럭시 이름: Screenshot_20270101_071723_앱.jpg), 후보만 연다
async function newShots(h,since){
  const at=n=>{const m=n.match(/(20\d\d)(\d\d)(\d\d)[_-]?(\d\d)(\d\d)(\d\d)/);return m?+new Date(m[1],m[2]-1,m[3],m[4],m[5],m[6]):null},hit=[],odd=[];
  for await(const[n,f]of h.entries()){if(f.kind!=='file'||!/\.(png|jpe?g|webp)$/i.test(n)||n.startsWith('.')||/머니모아/.test(n.normalize('NFC')))continue;const t=at(n);if(t===null)odd.push(f);else if(t>=since-2000)hit.push([t,f])}
  if(!hit.length&&odd.length<=200)for(const f of odd){const t=(await f.getFile()).lastModified;if(t>=since-2000)hit.push([t,f])}
  const out=[];for(const[,f]of hit.sort((a,b)=>b[0]-a[0]).slice(0,5)){const x=await f.getFile();if(x.size)out.push(x)}
  return out}
// 기록한 캡처를 보여주고, 삭제를 누를 때만 지운다. 폴더를 고칠 권한도 그때 처음 묻는다
let shots=[],pics=[];
function askDelete(msg){
  pics.forEach(URL.revokeObjectURL);pics=shots.map(x=>URL.createObjectURL(x.f));
  sheet(`<h2>${esc(msg)}</h2><p>${shots.length>1?'이 캡처 '+shots.length+'장을':'이 캡처를'} 폰에서 지울까요?</p><div class="pics">${pics.map((u,i)=>`<img src="${u}" alt="기록한 캡처 ${i+1}">`).join('')}</div><p class="dim">지우면 되살리지 못할 수 있어요. 기록한 금액은 그대로 남아요.</p><div class="act"><button type="button" class="main" data-a="wipe">캡처 삭제</button><button type="button" data-a="shut">남겨두기</button><button type="button" data-a="unrecord">기록 되돌리기</button></div>`,()=>{});
}
async function wipe(){
  const list=shots;shots=[];const h=await folder();
  if(!h||!await allowed(h,true,'readwrite')){shut();return toast('허용하지 않아서 캡처를 그대로 두었어요')}
  shut();let n=0;
  // 이름과 내용이 방금 읽은 그 캡처일 때만 지운다
  for(const x of list)try{if(await keyOf(await(await h.getFileHandle(x.n)).getFile())===x.k){await h.removeEntry(x.n);n++}}catch{}
  toast(n===list.length?'캡처를 지웠어요':'캡처를 지우지 못했어요. 갤러리에서 지워 주세요');
}
let since=0,dayOf=null;
const lost=(t,p)=>sheet(`<h2>${t}</h2><p>${p}</p><div class="act"><button type="button" class="main" data-a="again">새 캡처 찾기</button><button type="button" data-a="shot">직접 고르기</button><button type="button" data-a="shut">닫기</button></div>`,()=>{});
async function collect(v,ask){
  since=v.at;dayOf=v.d;from=v.from||'토스';const h=await folder();
  if(!h)return lost('캡처했나요?','적립 내역 캡처를 골라 주세요.');
  if(!await allowed(h,ask))return lost('캡처를 읽어도 될까요?','새 캡처 찾기를 누르고 크롬이 물으면 허용을 눌러 주세요. 폰 안에서 읽겠다는 뜻이고, GitHub에 저장하지 않아요.');
  if(reading)return;reading=true;let files=[];
  try{toast('새 캡처를 찾고 있어요');
    // 캡처가 저장되는 데 조금 걸릴 수 있어 몇 번 더 본다
    for(let n=0;n<4&&!files.length;n++){if(n)await new Promise(r=>setTimeout(r,1200));files=await newShots(h,since)}
    if(!files.length){$('#toast').hidden=true;return lost('새 캡처를 찾지 못했어요',(from==='모니모'?'모니머니 내역을':'토스 적립 내역을')+' 캡처했는지 확인해 주세요.')}
    const rs=[],ks=[];for(const f of files){rs.push(await readDay(f));ks.push(await keyOf(f))}
    if(from==='모니모'){
      const g=rs.map(r=>!mine(r)&&!!moni(r,v.d)),k=(_,i)=>g[i];
      if(!g.some(Boolean)){$('#toast').hidden=true;return lost('모니머니 내역 캡처를 찾지 못했어요','모니머니 내역에서 위쪽의 연도와 달이 보이게 캡처해 주세요.')}
      return takeMoni(rs.filter(k),ks.filter(k),v.d,files.filter(k))}
    // 토스 미션이나 토스 내역의 날짜 칸이 보이는 캡처만 쓴다
    const good=rs.map(r=>!mine(r)&&[r.A,r.B].some(l=>known(l,v.d)||l.some(x=>x.day))),any=good.some(Boolean),keep=(_,i)=>good[i];
    if(!any){$('#toast').hidden=true;return lost('토스 내역 캡처를 찾지 못했어요',rs.some(mine)?'머니모아 화면을 찍은 캡처라서 기록하지 않았어요. 토스 적립 내역을 캡처해 주세요.':'새 캡처가 있지만 토스 적립 내역이 아니에요. 토스 적립 내역을 캡처해 주세요.')}
    await takeDay(rs.filter(keep),ks.filter(keep),v.d,files.filter(keep));
  }catch{$('#toast').hidden=true;lost('캡처를 읽지 못했어요','인터넷 연결을 확인하고 다시 해 보세요.')}finally{reading=false}
}
const ALIAS={'행운복권':/[복보]권/,'혜택 미션':/버[튼트]|혜.미.|혜택/,'만보기':/만보|걷기|걸음/,'함께 토스 켜기':/함께토스|토스켜/};
// 하루치 줄을 미션별로 더한다. 아는 미션이 아니면 기타 적립으로 모은다
function tally(rows,d){const L=live().filter(i=>i.app==='토스'),r={};for(const x of rows){if(x.d!==d)continue;const i=L.find(i=>i.name!=='기타 적립'&&(ALIAS[i.name]?ALIAS[i.name].test(x.t):i.name.length>1&&x.t.includes(i.name.replace(/\s/g,'')))),k=i?i.name:'기타 적립';(r[k]??={v:0,t:[],n:[]}).v+=x.v;if(!i){r[k].t.push(x.t+' '+won(x.v));r[k].n.push(x.t)}}return r}
// 머니모아 화면을 찍은 캡처에도 미션 이름과 금액이 있다. 적립 내역으로 잘못 읽지 않게 골라낸다
const mine=r=>[r.A,r.B].some(l=>/머니모아|고치기|가져오기로기록|캡처를읽어도|한번에기록|금액으로자동|적립이맞나요|폰에서지울/.test(l.map(x=>x.t).join('').replace(/\s/g,'')));
const known=(l,d)=>{const r=parseDay(l,d);if(!r.some(x=>x.d===d))r.forEach(x=>{if(x.q||!r.some(y=>y.d))x.d=d});return Object.keys(tally(r,d)).some(k=>k!=='기타 적립')};
async function takeDay(rs,ks,d,files=[]){
  const all={},same=[];let whole=false,dated=true;
  for(const r of rs){
    let[a,b]=[r.A,r.B].map(l=>parseDay(l,d));
    // 날짜가 하나도 없으면 모두 그날로 보되 반드시 확인받는다
    if(![...a,...b].some(x=>x.d)&&(a.length||b.length)){dated=false;[a,b].forEach(l=>l.forEach(x=>x.d=d))}
    // 맨 위 날짜만 못 읽었으면 그날로 보고 확인받는다
    for(const l of[a,b])if(!l.some(x=>x.d===d)&&l.some(x=>x.q)){dated=false;l.forEach(x=>{if(x.q)x.d=d})}
    const p=tally(a,d),q=tally(b,d),f=o=>JSON.stringify(Object.entries(o).map(([k,x])=>[k,x.v]).sort());
    same.push(f(p)===f(q)&&a.every(x=>x.d)&&b.every(x=>x.d));if([...a].some(x=>x.d&&x.d<d))whole=true;
    const best=Object.keys(p).length>=Object.keys(q).length?p:q;for(const[k,x]of Object.entries(best))if(!all[k]||x.v>all[k].v)all[k]=x;
  }
  $('#toast').hidden=true;const names=Object.keys(all);
  if(!names.length)return lost('오늘 적립을 찾지 못했어요','오늘 날짜의 적립이 보이게 캡처했는지 확인해 주세요.');
  const idOf=n=>S.items.find(i=>i.app==='토스'&&i.name===n&&!i.off)?.id;
  const write=(o,checked)=>{change(()=>{if((whole||checked&&all['기타 적립'])&&!('기타 적립'in o)&&idOf('기타 적립')&&(checked||S.log[d+'|'+idOf('기타 적립')]?.how==='c'))delete S.log[d+'|'+idOf('기타 적립')];for(const[n,v]of Object.entries(o)){if(!idOf(n))join(['토스',go('supertoss','viva.republica.toss'),[n]]);const k=d+'|'+idOf(n),x=S.log[k];S.log[k]={v:checked||whole||!x||x.how==='a'?v:Math.max(v,x.v),how:'c'}}S.ok=true;if(all['기타 적립']&&o['기타 적립']===all['기타 적립'].v)S.misc=[...new Set([...S.misc,...all['기타 적립'].n])].slice(-100);S.seen=[...S.seen,...ks].slice(-200)},'토스 '+Object.keys(o).length+'개, '+won(Object.values(o).reduce((a,b)=>a+b,0))+' 기록했어요');if(S.del&&files.length){shots=files.map((f,i)=>({n:f.name,k:ks[i],f}));$('#toast').hidden=true;askDelete('토스 '+Object.keys(o).length+'개, '+won(Object.values(o).reduce((a,b)=>a+b,0))+' 기록했어요')}};
  // 처음 보는 이름이나 큰 금액이 기타에 있으면 잔액을 잘못 읽었을 수 있어 확인받는다
  const etc=all['기타 적립'],sure=!etc||etc.v<1000&&etc.n.every(n=>S.misc.includes(n));
  if(S.ok&&sure&&dated&&same.every(Boolean)&&names.some(n=>n!=='기타 적립'))return write(Object.fromEntries(names.map(n=>[n,all[n].v])));
  sheet(`<h2>${+d.slice(5,7)}월 ${+d.slice(8)}일 적립이 맞나요?</h2><p class="dim">틀린 금액은 고치고, 적립이 아니면 0으로 바꿔 주세요. ${!S.ok?'다음부터는 확실하면 바로 기록해요.':!sure?'기타 적립에 처음 보는 이름이나 큰 금액이 있어요.':'글자가 또렷하지 않아 확인이 필요해요.'}</p>${names.map((n,i)=>num('d'+i,esc(n)+(all[n].t.length?' ('+esc([...new Set(all[n].t)].join(', ').slice(0,120))+')':''),all[n].v,'required')).join('')}<div class="act"><button class="main">모두 기록</button><button type="button" data-a="shut">취소</button></div>`,
    F=>{const o=Object.fromEntries(names.map((n,i)=>[n,int(F.get('d'+i))]).filter(([n,v])=>v||n!=='기타 적립'));shut();write(o,true)});
}
// ---------- 모니모 모니머니 내역 ----------
// 두 번 읽은 것 중 적립을 더 많이 찾은 쪽을 쓴다
const moni=(r,d)=>{const l=[r.A,r.B].map(x=>parseMoni(x,d)).filter(Boolean),n=x=>x.rows.filter(y=>y.d===d).length||x.rows.length/100;return l.sort((a,b)=>n(b)-n(a))[0]||null};
const ETC='모니머니 적립';
// 줄 모양이 확실하지 않아 금액은 늘 확인받고 기록한다
function takeMoni(rs,ks,d,files=[]){
  const ps=rs.map(r=>moni(r,d)),now=ps.filter(p=>p.month===d.slice(0,7)),all={};$('#toast').hidden=true;
  if(!now.length)return lost('이번 달 내역이 아니에요','모니머니 내역을 '+(+d.slice(5,7))+'월로 바꾸고 캡처해 주세요.');
  let guessed=false;const L=live().filter(i=>i.app==='모니모');
  for(const p of now){const o={};if(!p.dated&&p.rows.length)guessed=true;
    for(const x of p.rows){if(p.dated?x.d!==d:false)continue;const i=L.find(i=>i.name.length>1&&i.name!==ETC&&x.t.includes(i.name.replace(/\s/g,''))),k=i?i.name:ETC;(o[k]??={v:0,t:[]}).v+=x.v;if(!i)o[k].t.push(x.t+' '+won(x.v))}
    // 겹쳐 찍은 캡처는 더하지 않고 큰 쪽을 쓴다
    for(const[k,x]of Object.entries(o))if(!all[k]||x.v>all[k].v)all[k]=x}
  const names=Object.keys(all);
  if(!names.length)return now.every(p=>p.empty)?lost('아직 모니머니 적립이 없어요','이번 달 내역이 비어 있어서 기록하지 않았어요. 적립된 뒤에 다시 가져와 주세요.'):lost('오늘 적립을 찾지 못했어요','오늘 날짜의 적립이 보이게 캡처했는지 확인해 주세요. 직접 입력도 할 수 있어요.');
  sheet(`<h2>${+d.slice(5,7)}월 ${+d.slice(8)}일 모니모 적립이 맞나요?</h2><p class="dim">${guessed?'날짜를 읽지 못했어요. 오늘 받은 금액만 남겨 주세요. ':''}틀린 금액은 고치고, 적립이 아니면 0으로 바꿔 주세요.</p>${names.map((n,i)=>num('d'+i,esc(n)+(all[n].t.length?' ('+esc(all[n].t.join(', ').slice(0,120))+')':''),all[n].v,'required')).join('')}<div class="act"><button class="main">모두 기록</button><button type="button" data-a="shut">취소</button></div>`,
    F=>{const o=names.map((n,i)=>[n,int(F.get('d'+i))]).filter(x=>x[1]);shut();if(!o.length)return toast('기록할 금액이 없어요');
      const msg='모니모 '+o.length+'개, '+won(o.reduce((a,x)=>a+x[1],0))+' 기록했어요',idOf=n=>S.items.find(i=>i.app==='모니모'&&i.name===n&&!i.off)?.id;
      change(()=>{
        // 정해 둔 금액으로 자동 기록된 것은 실제 내역으로 바꾼다
        for(const i of live())if(i.app==='모니모'&&S.log[d+'|'+i.id]?.how==='a')delete S.log[d+'|'+i.id];
        for(const[n,v]of o){if(!idOf(n))join(['모니모',PRE.find(p=>p[0]==='모니모')[1],[n]]);S.log[d+'|'+idOf(n)]={v,how:'c'}}
        S.seen=[...S.seen,...ks].slice(-200)},msg);
      if(S.del&&files.length){shots=files.map((f,i)=>({n:f.name,k:ks[i],f}));$('#toast').hidden=true;askDelete(msg)}});
}
const keyOf=async x=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',await x.arrayBuffer()))].slice(0,8).map(b=>b.toString(16).padStart(2,'0')).join('');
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
  amt:e=>amount(e.id),item:e=>e.id?edit(e.id):addMission(),addapp:addApp,check:()=>update(true),install:async()=>{const p=prompter;prompter=null;await p?.prompt();draw()},shut,shot:()=>{if(dlg)shut();pickShot(null)},fetch:()=>fetchDay(),fetchmoni:()=>fetchDay('모니모'),toss:openToss,nofolder:ready,setup:async()=>{if(await chooseFolder())ready()},folder:async()=>{if(await chooseFolder())toast('폴더를 기억했어요')},del1:()=>{load();S.del=!S.del;save();draw()},wipe,unrecord:()=>{shots=[];shut();A.undo()},again:()=>{shut();collect({at:since,d:dayOf,from},true)},shotfor:e=>{shut();pickShot(e.id)},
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
// 바꿔도 예전 코드가 다시 뜨면 끝없이 새로 열지 않게, 같은 버전은 10분에 한 번만 시도한다
const tried=v=>{try{const[a,b]=(sessionStorage.getItem('moa-try')||'').split('|');if(a===v&&Date.now()-b<6e5)return true;sessionStorage.setItem('moa-try',v+'|'+Date.now())}catch{}return false};
// 캡처를 읽기 직전에도 최신 코드인지 본다. 새로 열리면 돌아온 상태가 남아 있어 이어서 읽는다
async function fresh(){
  if(!ver)return true;
  try{const r=await fetch('version.txt',{cache:'no-store',signal:AbortSignal.timeout(2500)}),v=(await r.text()).trim();if(!r.ok||v===ver||tried(v))return true;location.reload();return false}catch{return true}
}
async function update(asked){
  if(document.hidden||asked!==true&&Date.now()-checked<6e4)return;checked=Date.now();
  try{
    const r=await fetch('version.txt',{cache:'no-store'});if(!r.ok)throw 0;const v=(await r.text()).trim();
    latest=ver===null||v===ver;if(latest){ver=v;draw();if(asked===true)toast('최신 버전을 쓰고 있어요');return}
    const go=()=>{try{sessionStorage.setItem('moa-new','1')}catch{}location.reload()};
    if(asked===true)return go();
    if(view==='set')draw();
    if(tried(v))return;
    const wait=()=>$('#dlg').open||!$('#toast').hidden||$('#start :checked')||reading?setTimeout(wait,3000):go();wait();
  }catch{if(asked===true)toast('확인하지 못했어요. 인터넷 연결을 살펴봐 주세요')}
}
document.addEventListener('visibilitychange',update);setInterval(update,3e5);
load();draw();if(!other)moved();update();addEventListener('hashchange',()=>other||moved());
try{if(sessionStorage.getItem('moa-new')){sessionStorage.removeItem('moa-new');toast('새 버전으로 바뀌었어요')}}catch{}
if(self===top&&(location.protocol==='https:'||location.hostname==='localhost')){const l=document.createElement('link');l.rel='manifest';l.href='manifest.webmanifest';document.head.append(l);navigator.serviceWorker?.register('sw.js').catch(()=>{})}
if(!other){if(new URLSearchParams(location.search).has('shared'))inbox();else returned()}
