// 글이나 캡처 화면에서 "받은 금액"을 찾는다. 모든 처리는 폰 안에서 한다.
const GOT=/받았|받으셨|받기완료|적립|지급|획득|당첨|모았|축하/,NOT=/잔액|보유|누적|총|합계|최대|결제|송금|출금|입금|이체|환불|취소|남았|남은|까지|이번달|지난|목표|받으세요|받아가|받을수/;
const AMT=/(?<![\d,.:])(\d{1,3}(?:,\d{3})+|\d{1,7})(?:원|윈|포인트|P(?![A-Za-z]))/g;
// lines: [{t:글, c:인식 확신도 0~100}] → {sure: 확실한 금액 또는 null, list: 후보 금액들}
export function findAmount(lines){
  const L=lines.map(l=>({t:l.t.replace(/\s+/g,'').replace(/(\d)[.](?=\d{3}(?:원|포인트|P))/g,'$1,'),c:l.c??100})).filter(l=>l.t),hit=[];
  L.forEach((l,i)=>{for(const m of l.t.matchAll(AMT)){
    const v=+m[1].replace(/,/g,'');if(!v)continue;
    const near=[L[i-1],L[i+1]].some(x=>x&&GOT.test(x.t)&&!NOT.test(x.t));
    hit.push({v,c:l.c,s:NOT.test(l.t)?-1:GOT.test(l.t)?2:near?1:0});
  }});
  const best=Math.max(...hit.map(h=>h.s),-1),top=hit.filter(h=>h.s===best&&best>0),vs=[...new Set(top.map(h=>h.v))];
  return{sure:vs.length===1&&top.some(h=>h.c>=40)?vs[0]:null,list:[...new Set(hit.sort((a,b)=>b.s-a.s).map(h=>h.v))].slice(0,6)};
}
// 적립 내역 화면: 날짜별로 한 줄씩 나온 적립을 읽는다. 날짜는 묶음 제목이거나 항목 아래 작은 글씨일 수 있다
// → [{d:날짜 또는 null, t:항목 이름, v:금액}]
const ROW=/([+＋\-−–]?)(\d{1,3}(?:[,.]\d{3})+|\d{1,6})(?:원|윈|포인트|P(?![A-Za-z]))$/;
export function parseDay(lines,today){
  const y=+today.slice(0,4),p=n=>String(n).padStart(2,'0'),ago=n=>{const[a,b,c]=today.split('-').map(Number),d=new Date(a,b-1,c-n);return d.getFullYear()+'-'+p(d.getMonth()+1)+'-'+p(d.getDate())};
  const date=t=>{if(/^오늘/.test(t))return today;if(/^어제/.test(t))return ago(1);
    const m=t.match(/(?:(20\d\d)[년.\-/])?(\d{1,2})월(\d{1,2})일/)||t.match(/^(?:(20\d\d)[.\-/])?(\d{1,2})[.\-/](\d{1,2})(?=\d\d:\d\d|[^\d원P,]|$)/);
    if(!m||+m[2]>12||+m[2]<1||+m[3]>31||+m[3]<1)return null;const d=(m[1]||y)+'-'+p(m[2])+'-'+p(m[3]);return!m[1]&&d>today?y-1+d.slice(4):d};
  // 1) 줄마다 날짜인지 적립인지 가린다
  const seq=[];let name='';
  for(const l of lines){
    if(l.day!==undefined){seq.push({date:date(l.day)||'?'});name='';continue}
    const t=l.t.replace(/\s+/g,''),m=t.match(ROW),d=m?null:date(t);
    if(m){
      const label=t.slice(0,m.index).replace(/[^가-힣A-Za-z0-9]/g,''),n=/[가-힣]{2}/.test(label)?label:name,v=+m[2].replace(/[,.]/g,'');name='';
      if(v&&n&&!/[-−–]/.test(m[1])&&!/보유|누적|총|합계|잔액|최대|내포인트|이번달|사용|출금|결제|송금|전환|^(내|나의|현재|사용가능한?|모은)?(토스)?포인트(내역)?$|^적립내역$|^(전체|적립|혜택)$/.test(n))seq.push({t:n,v,d:null,plus:/[+＋]/.test(m[1])});
    }else if(d)seq.push({date:d});
    else if(/[가-힣]{2}/.test(t))name=t.replace(/[^가-힣A-Za-z0-9]/g,'');
  }
  // 적립에 + 표시가 붙는 화면이면 + 없는 금액(잔액 등)은 뺀다
  if(seq.some(x=>x.plus))for(let i=seq.length;i--;)if(seq[i].t&&!seq[i].plus)seq.splice(i,1);
  // 2) 거의 모든 적립 바로 아래에 날짜가 있으면 항목별 날짜, 아니면 묶음 제목으로 본다
  const rows=seq.filter(x=>x.t),first=seq.findIndex(x=>x.t),under=seq.filter((x,i)=>x.t&&seq[i+1]?.date).length;
  const sub=!lines.some(l=>l.day!==undefined)&&rows.length&&under>=rows.length*.6&&!seq[first-1]?.date;let head=null;
  seq.forEach((x,i)=>{if(x.date){if(x.date!=='?')head=x.date;else if(!(head<today))head=null}else{x.d=sub?seq[i+1]?.date??null:head;if(!sub&&!head&&seq.slice(0,i).some(y=>y.date==='?'))x.q=true}});
  // 작은 날짜 글씨를 하나 놓쳤어도 앞뒤 날짜가 같으면 그 날짜다
  if(sub)rows.forEach((x,i)=>{if(!x.d&&rows[i-1]?.d&&rows[i-1].d===rows[i+1]?.d)x.d=rows[i-1].d});
  return rows;
}
// 모니모의 모니머니 내역 화면. '2027년 1월' 아래만 읽어서 위쪽 잔액은 섞이지 않는다
// → null: 그 화면이 아님, {month, empty, rows, dated}
export function parseMoni(lines,today){
  const L=lines.map(l=>l.t.replace(/\s+/g,'')),h=L.findIndex(t=>/20\d\d년\d{1,2}월(?!\d)/.test(t));
  if(h<0||!/모니머니/.test(L.join(''))||/모은모니머니|머니모으기/.test(L.join('')))return null;
  const[,y,m]=L[h].match(/(20\d\d)년(\d{1,2})월/),month=y+'-'+m.padStart(2,'0'),out=[],rest=L.slice(h+1);
  for(const t of rest){
    // '1일'처럼 날만 있는 날짜는 위에 적힌 달로 채우고, 날짜와 적립이 한 줄이면 나눈다
    const d=t.match(/^(?:(?:20\d\d[년.\-/])?\d{1,2}월\d{1,2}일|(?:20\d\d[.\-/])?\d{1,2}[.\-/]\d{1,2}(?![\d,원])|\d{1,2}일(?![가-힣]{2}))[.]?(?:\(?[월화수목금토일](?:요일)?\)?(?![가-힣]))?/);
    if(d){const x=d[0];out.push({t:/^\d{1,2}일/.test(x)?y+'년'+m+'월'+x:x});const r=t.slice(x.length).replace(/^\d{1,2}:\d\d/,'');if(/[가-힣]{2}.*\d(원|윈)$/.test(r))out.push({t:r})}
    else out.push({t});
  }
  const rows=parseDay(out,today).filter(x=>!/충전|이체|환불|취소|환급|계좌|예정/.test(x.t));
  return{month,empty:rest.some(t=>/내역이없/.test(t)),rows,dated:rows.some(x=>x.d)};
}
let worker;
async function engine(){
  if(!self.Tesseract)await new Promise((ok,no)=>{const s=document.createElement('script');s.src='ocr/tesseract.min.js';s.onload=ok;s.onerror=()=>no(Error('load'));document.head.append(s)});
  const p=new URL('ocr/',document.baseURI).href.replace(/\/$/,'');
  const w=await Tesseract.createWorker('kor',1,{workerPath:p+'/worker.min.js',corePath:p,langPath:p,cacheMethod:'none'});
  return w;
}
const DAY=/^\d{1,2}월\d{1,2}일$/;
async function dayColumn(w,c){
  // 글자가 있는 높이를 찾아 가까운 줄끼리 한 날짜로 묶는다
  const W=Math.round(c.width*.165),g=c.getContext('2d'),p=g.getImageData(0,0,W,c.height).data,rows=[],out=[];
  for(let y=0;y<c.height;y++){let n=0;for(let x=Math.round(W*.2);x<W;x++)if(p[(y*W+x)*4]<175)n++;if(n){const r=rows.at(-1);if(r&&y-r[1]<c.width*.035)r[1]=y;else rows.push([y,y])}}
  await w.setParameters({tessedit_pageseg_mode:'6'});
  for(const[a,z]of rows.slice(0,20)){
    if(z-a<c.width*.015||z-a>c.width*.14)continue;
    const k=2,m=Math.round(c.width*.02),e=document.createElement('canvas');e.width=W*k;e.height=(z-a+2*m)*k;const q=e.getContext('2d');q.fillStyle='#fff';q.fillRect(0,0,e.width,e.height);q.imageSmoothingQuality='high';q.drawImage(c,0,a-m,W,z-a+2*m,0,0,e.width,e.height);
    let t=(await w.recognize(e)).data.text.replace(/\s/g,'').replace(/[윌웜]/g,'월').replace(/[읠잎익]/g,'일').replace(/[lI|](?=\d?[월일])/g,'1');
    // 날짜 칸이라 숫자 뒤에는 '일'만 올 수 있다
    t=t.replace(/^(\d{1,2})월(\d{1,2})\D{0,3}$/,'$1월$2일');
    if(/[월일]|^\d/.test(t))out.push({y:a-m,day:t,t,two:z-a>c.width*.06});
  }
  return out;
}
// 이름과 금액을 한 줄씩 잘라 따로 읽는다. 화면 전체를 한 번에 읽으면 짧은 줄을 빠뜨리기 쉽다
async function rowsOf(w,c){
  const W=c.width,x0=Math.round(W*.165),x9=Math.round(W*.97),p=c.getContext('2d').getImageData(0,0,W,c.height).data,ink=(x,y)=>p[(y*W+x)*4]<175,band=[],out=[],m=Math.round(W*.012);
  for(let y=0;y<c.height;y++){let n=0;for(let x=x0;x<x9;x++)if(ink(x,y)){n=1;break}if(n){const r=band.at(-1);if(r&&y-r[1]<=W*.004)r[1]=y;else band.push([y,y])}}
  const read=async(a,b,y,z)=>{const k=2,e=document.createElement('canvas');e.width=(b-a+4*m)*k;e.height=(z-y+2*m)*k;const q=e.getContext('2d');q.fillStyle='#fff';q.fillRect(0,0,e.width,e.height);q.imageSmoothingQuality='high';q.drawImage(c,a,y,b-a,z-y,2*m*k,m*k,(b-a)*k,(z-y)*k);return(await w.recognize(e)).data.text.replace(/\s+/g,'')};
  await w.setParameters({tessedit_pageseg_mode:'7'});
  for(const[a,z]of band){
    if(z-a<W*.02||z-a>W*.08||out.length>30)continue;
    // 오른쪽 끝에 붙은 글자 묶음이 금액이다
    let r=x9,l,gap=0,s=-1;while(r>x0&&s<0){r--;for(let y=a;y<=z;y++)if(ink(r,y)){s=r;break}}
    if(s<W*.85)continue;
    for(l=s;l>x0&&gap<W*.02;l--){let n=0;for(let y=a;y<=z;y++)if(ink(l,y)){n=1;break}gap=n?0:gap+1}
    if(l<=x0)continue;
    const v=await read(l+gap-1,s+2,Math.max(0,a-1),z+2);if(!/\d/.test(v))continue;
    out.push({y:a,t:await read(x0,l+2,Math.max(0,a-1),z+2)+' '+v});
  }
  return out;
}
async function lines(w,b,width,list){
  await w.setParameters({tessedit_pageseg_mode:list?'11':'6'});
  // 맨 위 상태 표시줄(시계, 배터리)은 빼고 읽는다
  const top=b.height>b.width?Math.round(b.height*.04):0,h=b.height-top,k=Math.min(1,width/b.width),c=document.createElement('canvas');
  c.width=b.width*k;c.height=h*k;const g=c.getContext('2d',{willReadFrequently:true});g.imageSmoothingQuality='high';g.drawImage(b,0,top,b.width,h,0,0,c.width,c.height);
  // 흑백으로 바꾸고, 어두운 화면이면 뒤집는다
  const d=g.getImageData(0,0,c.width,c.height),p=d.data;let s=0;
  for(let i=0;i<p.length;i+=4){const y=p[i]*.3+p[i+1]*.59+p[i+2]*.11;p[i]=p[i+1]=p[i+2]=y;s+=y}
  if(s/(p.length/4)<110)for(let i=0;i<p.length;i+=4)p[i]=p[i+1]=p[i+2]=255-p[i];
  g.putImageData(d,0,0);
  const r=await w.recognize(c,{},{blocks:true});
  const L=(r.data.blocks||[]).flatMap(b=>b.paragraphs).flatMap(p=>p.lines);
  if(list){
    // 내역 화면은 왼쪽 이름과 오른쪽 금액이 떨어져 있어, 낱말을 같은 높이끼리 다시 묶는다
    const ws=L.flatMap(l=>l.words).filter(x=>x.confidence>30).map(x=>({t:x.text,x:x.bbox.x0,x1:x.bbox.x1,y:(x.bbox.y0+x.bbox.y1)/2})).sort((a,b)=>a.y-b.y),o=[];
    // 토스 화면은 왼쪽 칸에 날짜가 '1월'과 '1일' 두 줄로 나온다. 그 칸만 따로 읽어 한 날짜로 합친다
    const days=await dayColumn(w,c);
    if(days.some(x=>x.two&&DAY.test(x.day))){
      return[...await rowsOf(w,c),...days].sort((a,b)=>a.y-b.y);
    }
    for(const x of ws){const l=o.at(-1);if(l&&x.y-l.y<c.width*.018)l.w.push(x);else o.push({y:x.y,w:[x]})}
    return o.map(l=>({t:l.w.sort((a,b)=>a.x-b.x).map(x=>x.t).join(' ')}));
  }
  return L.sort((a,b)=>a.bbox.y0-b.bbox.y0).map(l=>({t:l.text,c:Math.min(...l.words.filter(w=>/\d/.test(w.text)).map(w=>w.confidence),100)}));
}
const open=async blob=>{worker??=engine().catch(e=>{worker=null;throw e});return[await worker,await createImageBitmap(blob)]};
// 크기를 달리해 두 번 읽고, 두 결과가 같을 때만 확실한 금액으로 본다
export async function readShot(blob){
  const[w,b]=await open(blob),A=await lines(w,b,720),B=await lines(w,b,540),x=findAmount(A),y=findAmount(B),text=[...A,...B].map(l=>l.t).join(' ');
  return{text,many:Math.max(...[A,B].map(l=>l.filter(q=>/\d(원|윈|포인트|P)/.test(q.t.replace(/\s/g,''))).length))>2,sure:x.sure===y.sure?x.sure:null,list:[...new Set([...x.list,...y.list])].slice(0,6)};
}
export async function readDay(blob){const[w,b]=await open(blob);return{A:await lines(w,b,900,true),B:await lines(w,b,720,true)}}
