// 채널별 판매가·쿠폰가 수집 (12/15 국주: 단독전 기간 최저가·가격 비교용). 각 채널 사이트 탭에서 실행 — 상품 페이지 HTML만 읽음(로그인·처리 버튼 안 누름)
// 실행 전 window.__PRCH = 'wconcept'|'29cm'|'musinsa'|'zigzag'|'lotteon'|'ssf'|'queenit'|'own' (생략하면 주소로 판단), 테스트는 window.__PRN = 5
// 결과: window.__pr = 짧은 텍스트(읽어 오기 쉽게) — 첫 줄 JSON {ch,at,ids:ids.json asof,n,ok,fail:[순번]}, 다음 줄부터 '순번,정가,판매가,쿠폰가[,이미지]' (순번 = ids.json 그 채널 목록 순서, 쿠폰가 없으면 빈칸)
// 이미지는 window.__PRIMG=1 일 때만 — W컨셉은 이미지 코드만(예 BG95572 → img2/{번호 끝 2자리}/{번호}_{코드}.jpg), 다른 채널은 같은 상품명 한 번만 주소 · 진행: window.__prog
// 쿠폰가 = 상품 페이지에 보이는 쿠폰 적용가(로그인 계정 기준일 수 있음). 자사몰·SSF·퀸잇은 HTML에 쿠폰가 없음 → null
window.__pr=null;window.__prog='';(async()=>{try{
const W=ms=>new Promise(r=>setTimeout(r,ms));
const host=location.host;
const CH=window.__PRCH||(/wconcept/.test(host)?'wconcept':/29cm/.test(host)?'29cm':/musinsa/.test(host)?'musinsa':/zigzag/.test(host)?'zigzag':/lotteon/.test(host)?'lotteon':/ssfshop/.test(host)?'ssf':/queenit/.test(host)?'queenit':/lovlovseoul/.test(host)?'own':'');
if(!CH)throw 'unknown host '+host;
const J=await fetch('https://raw.githubusercontent.com/lovlovseoul/lovlovsales/main/po/ids.json?'+Date.now()).then(r=>r.json());const L=J.ids[CH];let IDS=L.map(x=>String(x[0]));
if(window.__PRN)IDS=IDS.slice(0,window.__PRN);const IX={};L.forEach((x,k)=>IX[String(x[0])]=k);const NM={};L.forEach(x=>NM[String(x[0])]=x[1]);const seen={};
const URL={wconcept:id=>'/Product/'+id,'29cm':id=>'/products/'+id,musinsa:id=>'/products/'+id,zigzag:id=>'/catalog/products/'+id,lotteon:id=>'/p/product/'+id,ssf:id=>'/LOVLOV/'+id+'/good',queenit:id=>'/product/'+id,own:id=>'/product/detail.html?product_no='+id}[CH];
const n=(h,re)=>{const m=h.match(re);return m?Math.round(+m[1]):null};
const img=h=>{const m=h.match(/property="og:image"\s+content="([^"]+)"/)||h.match(/og:image"[^>]*content="([^"]+)"/)||h.match(/content="([^"]+)"[^>]*og:image/);return m&&/\/\/[^/]+\/./.test(m[1])?m[1]:null};
const X={
 wconcept:h=>[n(h,/"original_price":([\d.]+)/),n(h,/var applysaleprice\s*=\s*([\d.]+)/)||n(h,/"salePrice":([\d.]+)/),n(h,/"display_price":([\d.]+)/)||n(h,/display_price\s*:\s*([\d.]+)/)],
 '29cm':h=>[n(h,/consumerPrice\\?"\s*:\s*(\d+)/)||n(h,/originalPrice\\?"\s*:\s*(\d+)/),n(h,/"offers":\{"@type":"Offer","price":(\d+)/),n(h,/totalDiscountedItemPrice\\?"\s*:\s*(\d+)/)],
 musinsa:h=>[n(h,/"normalPrice":(\d+)/),n(h,/"salePrice":(\d+)/),n(h,/"finalPrice":(\d+)/)],
 zigzag:h=>[n(h,/display_original_price\\?"\s*:\s*(\d+)/),n(h,/price_before_coupon_discount\\?"\s*:\s*(\d+)/),n(h,/\\"final_price\\"\s*:\s*(\d+)/)||n(h,/"final_price"\s*:\s*(\d+)/)],
 lotteon:h=>{h=h.replace(/&quot;/g,'"');/* 12/15: 일부 상품은 offerPrice 가 &quot; 로 감싸여 와서 판매가가 빈칸이었음 */return [n(h,/"strikethroughPrice":(\d+)/)||n(h,/"slPrc":(\d+)/),n(h,/"offerPrice":\{"price":(\d+)/)||n(h,/"price":"(\d+)","priceSpecification"/)||n(h,/"price":(\d+)\s*,\s*"memberDiscountPrice"/),n(h,/"memberDiscountPrice":(\d+)/)]},
 ssf:h=>[n(h,/unit_price:\s*(\d+)/),n(h,/unit_sale_price:\s*(\d+)/),null],
 queenit:h=>[n(h,/"originalPrice":(\d+)/),n(h,/"finalPrice":(\d+)/),null,n(h,/"maximumBenefitCouponAppliedFinalPrice":(\d+)/)],/* 12/15: 퀸잇 쿠폰(컨템위크 등)은 네이버 가격비교에 안 잡히는 비노출 쿠폰 → 비교에서 빼고 참고로만(4번째 값) */
 own:h=>[n(h,/product:price:amount"\s+content="(\d+)"/),n(h,/product:sale_price:amount"\s+content="(\d+)"/)||n(h,/var product_sale_price\s*=\s*(\d+)/),null]
}[CH];
const P={},fail=[];let i=0;
const NT=CH==='lotteon'?3:2,NW=CH==='lotteon'?1:3,BK=CH==='lotteon'?3000:800;/* 12/15: 롯데온은 3개씩 동시에 읽으면 10개쯤부터 막힘 → 1개씩 + 실패 시 3·6초 쉬고 다시 */
const one=async id=>{for(let t=0;t<NT;t++){try{const r=await fetch(URL(id),{credentials:'include'});if(!r.ok)throw r.status;const h=await r.text();const v=X(h);if(!v[1]&&!v[0])throw 'noprice';if(v[2]&&v[1]&&v[2]>v[1])v[2]=null;let g='';if(window.__PRIMG&&(CH==='wconcept'||!seen[NM[id]])){g=img(h)||'';if(g)seen[NM[id]]=1}P[id]=[v[0],v[1],v[2],g,v[3]||null];return}catch(e){await W(BK*(t+1))}}fail.push(id)};
const Q=IDS.slice();const work=async()=>{while(Q.length){const id=Q.shift();await one(id);i++;window.__prog=CH+' '+i+'/'+IDS.length;await W(250)}};
await Promise.all(Array.from({length:NW},work));
/* 12/15: 롯데온 일부 상품(약 30개)은 HTML에 판매가가 없고 화면에서 따로 불러옴(정가 slPrc만 있음) → 같은 사이트 안 숨은 iframe으로 상품 페이지를 띄워 화면 글자에서 '할인전 가격 / 판매가 N원 / 쿠폰받기 N 원' 읽기 */
if(CH==='lotteon'){const R=IDS.filter(id=>!P[id]||!P[id][1]);let k=0;for(const id of R){k++;window.__prog=CH+' 화면읽기 '+k+'/'+R.length;try{const fr=document.createElement('iframe');fr.style.cssText='position:fixed;left:-3000px;top:0;width:1200px;height:900px';fr.src=URL(id);document.body.appendChild(fr);let t='';for(let w=0;w<24;w++){await W(500);try{t=(fr.contentDocument.body.innerText||'').replace(/\s+/g,' ')}catch(e){}if(/판매가 [\d,]+원/.test(t)&&w>=4)break}fr.remove();const g=r=>{const m=t.match(r);return m?+m[1].replace(/,/g,''):null};const sp=g(/판매가 ([\d,]+)원/);if(sp){let cp=g(/쿠폰받기 ([\d,]+) 원/);if(cp&&cp>=sp)cp=null;P[id]=[g(/할인전 가격 ([\d,]+)/)||sp,sp,cp,''];const fi=fail.indexOf(id);if(fi>=0)fail.splice(fi,1)}}catch(e){}await W(800)}}
window.__pr=JSON.stringify({ch:CH,at:new Date(Date.now()+9*3600e3).toISOString().slice(0,16).replace('T',' '),ids:J.asof,n:IDS.length,ok:Object.keys(P).length,fail:fail.map(x=>IX[x])})+'\n'+Object.entries(P).map(([id,v])=>[IX[id],v[0]||'',v[1]||'',v[2]||''].concat(v[3]||v[4]?[(v[3]||'').replace(/^https?:\/\/product-image\.wconcept\.co\.kr\/productimg\/image\/img2\/\d+\/\d+_([^.\/]+)\.jpg.*$/,'$1').replace(/^https?:\/\//,'')]:[]).concat(v[4]&&v[4]<(v[2]||v[1])?['h'+v[4]]:[]).join(',')).join('\n');
}catch(e){window.__pr=JSON.stringify({err:String(e)})}})();'started'
