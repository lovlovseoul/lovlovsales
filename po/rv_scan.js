// 부정 리뷰 감지 (12/21 국주: 매일 W컨셉·29CM·롯데온·무신사·지그재그 리뷰 체크 → 부정 리뷰 있으면 MD팀 메일). 공개 상품 페이지·리뷰만 읽음(로그인·답글·신고 버튼 안 누름)
// 실행할 페이지: 무신사 https://www.musinsa.com/brand/lovlov/products?gf=A · 레세터 https://www.musinsa.com/brand/lessetter/products?gf=A (__RVCH='musinsa_les')
//   29CM https://www.29cm.co.kr/ · 지그재그 https://zigzag.kr/lovlovseoul · 롯데온 https://www.lotteon.com/ · W컨셉 https://www.wconcept.co.kr/Product/309040798 (화면에 보이는 탭에서)
// 실행 전 window.__RVFROM='YYYY-MM-DD', window.__RVTO='YYYY-MM-DD' (한국 날짜, 둘 다 포함. 보통 어제), 테스트는 window.__RVN=5
// 결과 window.__rv: 첫 줄 JSON {ch,at,from,to,n,ok,fail,cnt(기간 리뷰 수),flag(잡힌 수)} 다음 줄부터 잡힌 리뷰 한 줄씩:
//   등급|날짜|별점|상품번호|상품명|옵션|답글(1/0)|잡힌 말|리뷰 내용(200자)
//   등급 R(빨강) = 별점 1~2, 또는 3점+불량·반품류 말 / Y(노랑) = 별점 3, 4점+불량·아쉬움류 말, 5점+확실한 불량 말(불량·하자·오배송 등)
// 진행: window.__prog
window.__rv=null;window.__prog='';(async()=>{try{
const W=ms=>new Promise(r=>setTimeout(r,ms));
const host=location.host;
const CH=window.__RVCH||(/wconcept/.test(host)?'wconcept':/29cm/.test(host)?'29cm':/musinsa/.test(host)?(/lessetter/.test(location.pathname)?'musinsa_les':'musinsa'):/zigzag/.test(host)?'zigzag':/lotteon/.test(host)?'lotteon':'');
if(!CH)throw 'unknown host '+host;
const FROM=window.__RVFROM,TO=window.__RVTO||FROM;if(!/^\d{4}-\d\d-\d\d$/.test(FROM||''))throw 'set window.__RVFROM';
const kst=ms=>new Date(ms+9*3600e3).toISOString().slice(0,10);
const inR=(d,f)=>d>=(f||FROM)&&d<=TO, older=(d,f)=>d<(f||FROM);
// --- 상품 목록
let L=[];
if(CH==='musinsa_les'){const M=new Map();const grab=()=>document.querySelectorAll('a[href*="/products/"]').forEach(a=>{const m=a.href.match(/products\/(\d+)/);if(!m||M.has(m[1]))return;let c=a;for(let k=0;k<6&&c&&!/원/.test(c.innerText||'');k++)c=c.parentElement;const t=((c&&c.innerText)||'').split('\n').map(s=>s.trim()).filter(s=>s&&!/^\d+%|원$|^레세터$|^LESSETTER$/i.test(s))[0]||'';M.set(m[1],t.replace(/^레세터\s*/,'').slice(0,60));});
 await W(2000);let last=0,same=0;for(let i=0;i<60&&same<6;i++){grab();window.scrollBy(0,700);await W(450);if(M.size===last)same++;else{same=0;last=M.size;}}grab();
 L=[...M.entries()].map(([id,nm])=>[id,'[레세터] '+nm,'']);if(!L.length)throw 'lessetter list empty';}
else{const J=await fetch('https://raw.githubusercontent.com/lovlovseoul/lovlovsales/main/po/ids.json?'+Date.now()).then(r=>r.json());L=J.ids[CH];}
const seenId={};L=L.filter(x=>{const k=String(x[0]);if(seenId[k])return false;seenId[k]=1;return true});
// 12/21 국주: 상품이 너무 많음 → 최근 30일(데이터 기준) 이 채널에서 3장 이상 팔린 상품만 매일 봄 (리뷰는 산 사람만 쓰니까). 판매 데이터 = 그룹웨어 colors.json
// window.__RVTAIL='YYYY-MM-DD' 를 주면(월요일 회차) 덜 팔린 상품도 전부 보되 그 상품들은 TAIL~TO 기간(지난 한 주)을 봄. 30일 판매 TOP10 은 결과에 * 표시
const nz=s=>String(s||'').replace(/\s+/g,'');const PL={wconcept:'W컨셉','29cm':'29CM',lotteon:'롯데온',zigzag:'지그재그',musinsa:'무신사'}[CH];const TOP=new Set(),KEEP=new Set();let all=L.length,sales='';
if(PL){try{const C=await fetch('https://raw.githubusercontent.com/lovlovseoul/lovlovsales/main/colors.json?'+Date.now()).then(r=>r.json());const dc=C.byPlat[PL].dayColors;const days=Object.keys(dc).sort().slice(-(window.__RVDAYS||30));const q={};
  days.forEach(d=>{for(const p in dc[d]){const k=nz(p);q[k]=(q[k]||0)+Object.values(dc[d][p]).reduce((a,v)=>a+(+v[0]||0),0)}});Object.entries(q).sort((a,b)=>b[1]-a[1]).slice(0,10).forEach(([k])=>TOP.add(k));
  const min=window.__RVMIN||3;L.forEach(x=>{if((q[nz(x[1])]||0)>=min)KEEP.add(String(x[0]))});sales=days[0]+'~'+days[days.length-1];
  if(!window.__RVTAIL)L=L.filter(x=>KEEP.has(String(x[0])));}catch(e){sales='판매 데이터 못 읽음 — 전부 봄';L.forEach(x=>KEEP.add(String(x[0])))}}else L.forEach(x=>KEEP.add(String(x[0])));
const TAIL=window.__RVTAIL||'';
if(window.__RVN)L=L.slice(0,window.__RVN);
// --- 부정 판단
const HARD=['불량','하자','구멍','터졌','터짐','뜯어','실밥','오염','얼룩','냄새','이염','물빠짐','물 빠짐','변색','보풀','털빠짐','털 빠짐','털날림','털 날림','털이 빠','털이 많이 빠','털이 너무 빠','많이빠','오배송','누락','파손','찢어','환불','반품','최악','비추','실망','엉망','짝짝이','지퍼가','단추가 떨어','배송이 너무 늦','배송 너무 늦','배송이 늦','늦게 왔','늦게 와','교환'];
const SOFT=['아쉬','아쉽','별로','애매','작아요','커요','얇아','비침','비쳐','까끌','까슬','따가','따끔','가려','줄어','늘어나','늘어났','구김','무거','사진과 달','사진이랑 달','색이 달','색상이 달','느렸','느려','오래 걸','오래걸','털이 좀 빠'];
const DEFECT=['불량','하자','구멍','터졌','터짐','오염','얼룩','이염','변색','오배송','누락','파손','찢어','환불','최악','실망'];  // 5점인데도 이 말이 있으면 Y
const NEG=/^.{0,6}(없|안\s?나|안\s?생|않|전혀|하나도)/;
const hit=(t,L)=>{const o=[];for(const k of L){let i=t.indexOf(k);while(i>=0){const after=t.slice(i+k.length,i+k.length+10);if(!NEG.test(after)&&!/(없|안)\s*$/.test(t.slice(Math.max(0,i-3),i))){o.push(k);break}i=t.indexOf(k,i+1)}}return o};
const F=[];let cnt=0;
const judge=(it,r)=>{cnt++;const t=String(r.text||'').replace(/\s+/g,' ').trim();const h=hit(t,HARD),s=hit(t,SOFT);let lv='';
 const sc=r.score||0,dfx=hit(t,DEFECT);
 if(sc&&sc<=2)lv='R';else if(sc===3)lv=h.length?'R':'Y';else if(sc===4){if(h.length||s.length)lv='Y'}else if(sc>=5){if(dfx.length)lv='Y'}else if(h.length)lv='Y';
 if(!lv)return;const clean=x=>String(x||'').replace(/[|\n\r]/g,' ').trim();
 F.push([lv+(TOP.has(nz(it[1]))?'*':''),r.date,r.score||'',String(it[0]),clean(it[1]+(it[2]&&!/color|\(/i.test(it[2])?' '+it[2]:'')),clean(r.opt).slice(0,40),r.rep?1:0,h.concat(s).slice(0,4).join('·'),clean(t).slice(0,200)].join('|'))};
// --- 채널별 리뷰 읽기: 한 상품에서 최신순으로 읽다가 FROM 이전 날짜가 나오면 멈춤
const R={
 musinsa:async (id,f)=>{const out=[];const seen=new Set();for(let p=0;p<5;p++){const j=await fetch('https://goods.musinsa.com/api2/review/v1/view/list?page='+p+'&pageSize=20&goodsNo='+id+'&sort=new&selectedSimilarNo='+id+'&myFilter=false&hasPhoto=false&isExperience=false',{credentials:'include'}).then(r=>{if(!r.ok)throw r.status;return r.json()});const l=(j.data&&j.data.list)||[];let stop=!l.length;for(const x of l){if(seen.has(x.no))continue;seen.add(x.no);const d=String(x.createDate||'').slice(0,10);if(older(d,f)){stop=true;continue}if(inR(d,f))out.push({date:d,score:+x.grade||0,text:x.content,opt:x.goodsOption||'',rep:(x.commentReplyCount||0)>0})}if(stop||l.length<20)break}return out},
 '29cm':async (id,f)=>{const out=[];for(let p=0;p<5;p++){const j=await fetch('https://review-api.29cm.co.kr/api/v4/reviews?itemId='+id+'&page='+p+'&size=30').then(r=>{if(!r.ok)throw r.status;return r.json()});const l=(j.data&&j.data.results)||[];let stop=!l.length;for(const x of l){const d=String(x.insertTimestamp||'').slice(0,10);if(older(d,f)){stop=true;continue}if(inR(d,f))out.push({date:d,score:+x.point||0,text:x.contents,opt:(x.optionValue||[]).join(' '),rep:!!x.partnerComment})}if(stop||l.length<30)break}return out},
 zigzag:async (id,f)=>{const Q='query R($input: UxReviewSearchListInput!) { ux_review_search_list(input: $input) { has_next end_cursor component_list { ... on UxReviewListItem { review { id contents date_created rating reply_list { contents } product_info { option_detail_list { value } } } } } } }';
  const out=[];let cur=null;for(let p=0;p<5;p++){const body=JSON.stringify({operationName:'R',variables:{input:{product_id:String(id),body_filter:{my_body_filter_checked:false,similar_body_filter_checked:false,option_list:[],has_my_body_reviews:null},option_detail_list:[],order:'DATE_CREATED_DESC',topic_list:[],type_list:[],group_product_id_list:[String(id)],cursor:{end_cursor:cur,limit_count:30}}},query:Q});
   const j=await fetch('https://api.zigzag.kr/api/2/graphql/R',{method:'POST',credentials:'include',headers:{'content-type':'application/json'},body}).then(r=>{if(!r.ok)throw r.status;return r.json()});const s=j.data&&j.data.ux_review_search_list;if(!s)throw 'zz no data';let stop=false;
   for(const c of s.component_list||[]){const x=c.review;if(!x)continue;const d=kst(+x.date_created);if(older(d,f)){stop=true;continue}if(inR(d,f))out.push({date:d,score:+x.rating||0,text:x.contents,opt:((x.product_info&&x.product_info.option_detail_list)||[]).map(o=>o.value).join(' · '),rep:(x.reply_list||[]).length>0})}
   if(stop||!s.has_next)break;cur=s.end_cursor}return out},
 lotteon:async (id,f)=>{let h='';for(let t=0;t<3;t++){try{const r=await fetch('/p/product/'+id,{credentials:'include'});if(!r.ok)throw r.status;h=await r.text();break}catch(e){await W(3000*(t+1))}}
  const S=[...new Set(h.match(new RegExp(id+'_\\d+','g'))||[])];if(!S.length)throw 'no sitm';const out=[];
  for(let p=1;p<=5;p++){const j=await fetch('https://pbf.lotteon.com/review/v1/productDetail/getProductReviewSearchList',{method:'POST',credentials:'include',headers:{'content-type':'application/json'},body:JSON.stringify({sitmNoList:S,mallNo:'1',searchKeyword:'',synList:[],ctntDpYn:'',repurchaseRvYn:'',afflSqncTypCdDnDvYn:'',pdStfdVal:'',custAdtnArtl:[],itmOpt:[],sort:'REGDTTM',pageNo:p,rowsPerPage:30,onlySellerRvYn:'N',trNo:'LO10167238',rvNoList:[]})}).then(r=>{if(!r.ok)throw r.status;return r.json()});
   const l=(j.data&&j.data.reviewList&&j.data.reviewList.dataList)||[];let stop=!l.length;for(const x of l){const d=kst(Date.parse(x.regDttm));if(older(d,f)){stop=true;continue}if(inR(d,f))out.push({date:d,score:+x.pdStfdVal||0,text:x.rvCnts,opt:x.itmNm||'',rep:(+x.cmmtCnt||0)>0})}if(stop||l.length<30)break}return out},
 wconcept:async (id,f)=>{const fr=document.createElement('iframe');fr.style.cssText='position:fixed;left:-3000px;top:0;width:1300px;height:900px';fr.src='/Product/'+id;document.body.appendChild(fr);
  try{let d=null,b,ca=0;/* 12/21: onload(이미지까지 다 받을 때)까지 기다리면 상품당 10초 → 리뷰 칸이 뜨면 바로 읽음 */
   for(let k=0;k<100;k++){await W(200);try{d=fr.contentDocument}catch(e){d=null}if(!d||!/\/Product\//.test(d.location.href)||!d.body)continue;b=[...d.querySelectorAll('button')].find(x=>x.textContent.trim()==='최신순');if(b&&d.querySelectorAll('.pdt_review_info').length)break;if(d.readyState==='complete'){if(!ca)ca=Date.now();else if(Date.now()-ca>3000)return []}b=null}
   if(!b)return [];b.click();const rd=()=>[...d.querySelectorAll('.pdt_review_info')].map(x=>x.closest('tr')).filter(Boolean).map(r=>{const t=r.innerText;const dt=((t.match(/20\d\d\.\d\d\.\d\d/)||[''])[0]).replace(/\./g,'-');const w=parseFloat(((r.querySelector('.star-grade strong')||{}).style||{}).width)||0;
     const body=t.split('\n').map(s=>s.trim()).filter(s=>s&&!/^(BEST|구매옵션|사이즈 정보|신고|숨김|\d+)$|^구매옵션 :|^사이즈 정보 :|^\S+\*{3,}\s+20\d\d\.|^(사이즈|색상|소재)\s/.test(s));const op=(t.match(/구매옵션 : ([^\n]*)/)||['',''])[1];
     return {best:/^\s*BEST/.test(t),date:dt,score:Math.round(w/20),text:body.join(' '),opt:op.replace(/,\s*$/,''),rep:/판매자|브랜드 답변|답글/.test(t)}});
   let rows=[];for(let k=0;k<30;k++){await W(250);rows=rd();if(rows.length&&rows.some(r=>!r.best))break}
   const out=[];const add=rs=>{let stop=false;for(const r of rs){if(r.best)continue;if(older(r.date,f)){stop=true;continue}if(inR(r.date,f))out.push(r)}return stop};
   let stop=add(rows);for(let pg=2;pg<=6&&!stop;pg++){const a=[...d.querySelectorAll('a')].find(a=>a.textContent.trim()===String(pg)&&a.closest('[class*=pag]'));if(!a)break;const first=rows.filter(r=>!r.best).map(r=>r.text).join('');a.click();for(let k=0;k<30;k++){await W(250);rows=rd();if(rows.filter(r=>!r.best).map(r=>r.text).join('')!==first)break}stop=add(rows)}
   return out}finally{fr.remove()}}
}[CH==='musinsa_les'?'musinsa':CH];
const fail=[];let i=0,ok=0;const NT=CH==='lotteon'?1:CH==='wconcept'?2:3,GAP=CH==='lotteon'?900:CH==='wconcept'?400:250;
const Q=L.slice();const work=async()=>{while(Q.length){const it=Q.shift();let done=false;for(let t=0;t<2&&!done;t++){try{const rs=await R(String(it[0]),KEEP.has(String(it[0]))?FROM:(TAIL||FROM));rs.forEach(r=>judge(it,r));ok++;done=true}catch(e){await W(2500)}}if(!done)fail.push(String(it[0]));i++;window.__prog=CH+' '+i+'/'+L.length+' 잡힘 '+F.length;await W(GAP)}};
await Promise.all(Array.from({length:NT},work));
window.__rv=JSON.stringify({all,sales,tail:TAIL,ch:CH,at:new Date(Date.now()+9*3600e3).toISOString().slice(0,16).replace('T',' '),from:FROM,to:TO,n:L.length,ok,fail,cnt,flag:F.length})+(F.length?'\n'+F.join('\n'):'');
}catch(e){window.__rv=JSON.stringify({err:String(e)})}})();'started'
