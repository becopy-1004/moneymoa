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
let worker;
async function engine(){
  if(!self.Tesseract)await new Promise((ok,no)=>{const s=document.createElement('script');s.src='ocr/tesseract.min.js';s.onload=ok;s.onerror=()=>no(Error('load'));document.head.append(s)});
  const p=new URL('ocr/',document.baseURI).href.replace(/\/$/,'');
  const w=await Tesseract.createWorker('kor',1,{workerPath:p+'/worker.min.js',corePath:p,langPath:p,cacheMethod:'none'});
  await w.setParameters({tessedit_pageseg_mode:'6'});return w;
}
async function lines(w,b,width){
  // 맨 위 상태 표시줄(시계, 배터리)은 빼고 읽는다
  const top=b.height>b.width?Math.round(b.height*.04):0,h=b.height-top,k=Math.min(1,width/b.width),c=document.createElement('canvas');
  c.width=b.width*k;c.height=h*k;const g=c.getContext('2d',{willReadFrequently:true});g.imageSmoothingQuality='high';g.drawImage(b,0,top,b.width,h,0,0,c.width,c.height);
  // 흑백으로 바꾸고, 어두운 화면이면 뒤집는다
  const d=g.getImageData(0,0,c.width,c.height),p=d.data;let s=0;
  for(let i=0;i<p.length;i+=4){const y=p[i]*.3+p[i+1]*.59+p[i+2]*.11;p[i]=p[i+1]=p[i+2]=y;s+=y}
  if(s/(p.length/4)<110)for(let i=0;i<p.length;i+=4)p[i]=p[i+1]=p[i+2]=255-p[i];
  g.putImageData(d,0,0);
  const r=await w.recognize(c,{},{blocks:true});
  return(r.data.blocks||[]).flatMap(b=>b.paragraphs).flatMap(p=>p.lines).sort((a,b)=>a.bbox.y0-b.bbox.y0).map(l=>({t:l.text,c:Math.min(...l.words.filter(w=>/\d/.test(w.text)).map(w=>w.confidence),100)}));
}
// 크기를 달리해 두 번 읽고, 두 결과가 같을 때만 확실한 금액으로 본다
export async function readShot(blob){
  worker??=engine().catch(e=>{worker=null;throw e});
  const w=await worker,b=await createImageBitmap(blob),A=await lines(w,b,720),B=await lines(w,b,540),x=findAmount(A),y=findAmount(B);
  return{text:[...A,...B].map(l=>l.t).join(' '),sure:x.sure===y.sure?x.sure:null,list:[...new Set([...x.list,...y.list])].slice(0,6)};
}
