// W컨셉 2단계: https://www.wconcept.co.kr/ 아무 페이지에서 실행. __NEW__ 자리에 build_po.py 1단계가 만든 wc 배열(JSON, 예: ["309300001"]) 넣기 (없으면 []).
// 12/8: 옵션 단위로 읽음 — 상세 공지·maintransdate(상품 단위)만 보지 않고 SKU별 transdate 배열(skuoptval1/2와 같은 순서)로 어느 옵션에 예약이 걸렸는지 확인
//       12/8 오후: 예약 해제해도 transdate가 남는 경우 있음(레그워머 BEIGE 12/10, 화면은 일반배송) → 예약 블록(class=reservation)이나 옵션 주문마감일(depositdate)이 있을 때만 예약으로 봄
//       (웜 터치 조거: 공지는 상품 전체 예약처럼 보였지만 transdate상 GREY/S만 12/11). 전 상품(ids.json W컨셉 전체) 스캔.
// W컨셉은 빨리 많이 열면 "Too Many Requests"로 막혀서 한 번에 하나씩 천천히.
// 백그라운드로 돌고 끝나면 window.__po 에 결과(JSON 문자열). 진행 확인: window.__po ? window.__po.length+' '+window.__po.slice(0,900) : '진행중 '+(window.__prog||'')
window.__po=null;window.__prog='';(async()=>{try{
const W=ms=>new Promise(r=>setTimeout(r,ms));const NEWIDS=__NEW__;
const IDS=(await fetch('https://raw.githubusercontent.com/lovlovseoul/lovlovsales/main/po/ids.json?'+Date.now()).then(r=>r.json())).ids.wconcept.map(x=>x[0]);
const all=[...new Set([...IDS,...NEWIDS])];
const dec=s=>{const t=document.createElement('textarea');t.innerHTML=s;return t.value;};
const arr=(h,n)=>{const m=h.match(new RegExp('var '+n+'\\s*=\\s*\\[([^\\]]*)\\]'));return m?[...m[1].matchAll(/'([^']*)'|(-?\d+)/g)].map(x=>x[1]!==undefined?x[1]:x[2]):null;};
const f=x=>(+x.slice(5,7))+'/'+(+x.slice(8,10));
const T=new Date(Date.now()+9*3600e3).toISOString().slice(0,10);
const hits=[],fails=[];let gone=0,slow=0;
let __i=0;for(const id of all){window.__prog=(++__i)+"/"+all.length;let h='',ok=false;for(let t=0;t<3&&!ok;t++){try{const r=await fetch('/Product/'+id);h=await r.text();if(r.status===429||h.length<5000){slow++;await W(8000*(t+1));continue;}ok=true;}catch(e){await W(3000);}}
 if(!ok){fails.push(id);continue;}
 if(!/var maintransdate/.test(h)){fails.push(id);continue;}
 const A=n=>arr(h,n)||[],v1=A('skuoptval1'),v2=A('skuoptval2'),io=A('istransoption');
 const S=n=>(h.match(new RegExp('var '+n+"\\s*=\\s*'([^']*)'"))||[])[1]||'';
 const ok8=x=>/^\d{4}-\d{2}-\d{2}$/.test(x||'');
 // 차수별 (발송일, 주문마감일) 중 지금 주문이 받는 차수 = 마감일이 오늘 이후인 첫 차수
 const pick=L=>{const a=L.filter(x=>ok8(x[0]));const c=a.find(x=>!ok8(x[1])||x[1]>=T)||null;return {a,c};};
 const rsv=/class="reservation"/.test(h);let t='',d='';
 if(io.includes('Y')){const t1=A('transdate'),t2=A('transdate_2'),d1=A('depositdate'),d2=A('depositdate2');
  const g={};let n=0;v1.forEach((_,i)=>{if(!rsv&&!ok8(d1[i])&&!ok8(d2[i]))return;const {c}=pick([[t1[i],d1[i]],[t2[i],d2[i]]]);if(c&&c[0]>=T){n++;(g[c[0]]=g[c[0]]||[]).push([v1[i],v2[i]].filter(Boolean).join('/'));}});
  const ds=Object.keys(g).sort();if(ds.length){d=ds[0];t=(n===v1.length?'전 옵션 ':'옵션 ')+ds.map(k=>(n===v1.length&&ds.length===1?'':g[k].join(', ')+' ')+f(k)).join(' · ')+' 예약 (옵션별 설정)';}}
 else{const dp=n=>A(n)[0]||'';const L=[[S('maintransdate'),dp('depositdate')],[S('maintransdate2'),dp('depositdate2')],[S('maintransdate3'),dp('depositdate3')]];const {a,c}=pick(L);
  if(rsv&&c&&c[0]>=T){d=c[0];t='상품 전체 예약 '+(a.length>1?a.map((x,i)=>(i+1)+'차 '+f(x[0])+(ok8(x[1])?'(~'+f(x[1])+' 주문)':'')).join(' · ')+' → 지금 주문 '+f(c[0]):f(c[0]));}}
 if(!d){await W(700);continue;}
 const nt=[...h.matchAll(/<h4>([^<]*예약[^<]*)<\/h4>\s*<div class="reservation_cont">([\s\S]{0,700}?)<\/div>\s*<\/div>/g)].map(m=>dec((m[1]+': '+m[2]).replace(/<[^>]+>/g,' ')).replace(/\s+/g,' ').trim()).join(' / ');
 hits.push([id,d,(t+(nt?' | '+nt:'')).slice(0,240)]);
 await W(700);}
window.__po=JSON.stringify({ch:'wconcept',scanned:all.length,gone,slow,fails,hits});
}catch(e){window.__po=JSON.stringify({err:String(e)});}})();'started'
