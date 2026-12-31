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
  const sub=rows.length&&under>=rows.length*.6&&!seq[first-1]?.date;let head=null;
  seq.forEach((x,i)=>{if(x.date)head=x.date;else x.d=sub?seq[i+1]?.date??null:head});
  // 작은 날짜 글씨를 하나 놓쳤어도 앞뒤 날짜가 같으면 그 날짜다
  if(sub)rows.forEach((x,i)=>{if(!x.d&&rows[i-1]?.d&&rows[i-1].d===rows[i+1]?.d)x.d=rows[i-1].d});
  return rows;
}
let worker;
async function engine(){
  if(!self.Tesseract)await new Promise((ok,no)=>{const s=document.createElement('script');s.src='ocr/tesseract.min.js';s.onload=ok;s.onerror=()=>no(Error('load'));document.head.append(s)});
  const p=new URL('ocr/',document.baseURI).href.replace(/\/$/,'');
  const w=await Tesseract.createWorker('kor',1,{workerPath:p+'/worker.min.js',corePath:p,langPath:p,cacheMethod:'none'});
  return w;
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
    const ws=L.flatMap(l=>l.words).filter(x=>x.confidence>30).map(x=>({t:x.text,x:x.bbox.x0,y:(x.bbox.y0+x.bbox.y1)/2})).sort((a,b)=>a.y-b.y),o=[];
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
