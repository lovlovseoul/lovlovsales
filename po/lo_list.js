// 롯데온 공개 목록: https://www.lotteon.com/csearch/search/search?render=search&platform=pc&q=로브로브&mallId=1 페이지에서 실행 (주 1회 상품 등록 현황 재수집, 12/10)
// 검색 결과 중 '공식브랜드 로브로브' 카드만 (타 판매자 리스팅 제외). 페이지 번호 눌러 끝까지 → ids.json 과 비교
// 검색은 5페이지(240개)까지만 보여서 다 안 잡힘 → 새 등록(new)만 씀. 판매중지는 매일 lo_scan.js가 상품별 spdSlStatCd로 잡음(miss)
// 끝나면 window.__po = {ch:'lotteon_list',listed,pages,new:[[id,name]],miss:[]}
window.__po=null;window.__prog='';(async()=>{try{
const W=ms=>new Promise(r=>setTimeout(r,ms));
const IDS=(await fetch('https://raw.githubusercontent.com/lovlovseoul/lovlovsales/main/po/ids.json?'+Date.now()).then(r=>r.json())).ids.lotteon.map(x=>String(x[0]));
const M=new Map();let pages=0;
const grab=()=>{let add=0;for(const li of document.querySelectorAll('li.c-product-list__item')){const t=(li.innerText||'').replace(/\s+/g,' ').trim();if(!/^공식브랜드 로브로브/.test(t))continue;const a=li.querySelector('a[href*="/p/product/"]');const id=a&&(a.href.match(/product\/(LO\d+)/)||[])[1];if(!id||M.has(id))continue;const nm=(t.match(/좋아요 하기\s*(.*?)\s*(정상가|할인율|최종가|[\d,]+원)/)||[])[1]||'';M.set(id,nm.slice(0,90));add++;}return add;};
for(let p=1;p<=30;p++){await W(2500);for(let i=0;i<6;i++){window.scrollBy(0,1500);await W(300);}await W(800);const add=grab();pages=p;window.__prog=p+'p '+M.size;
 const nx=[...document.querySelectorAll('a,button')].find(b=>b.innerText.trim()===String(p+1))||document.querySelector('a.srchPaginationNext');if(!nx||(!add&&p>1))break;const first=(document.querySelector('li.c-product-list__item a[href*="/p/product/"]')||{}).href;nx.click();for(let k=0;k<20;k++){await W(500);const f2=(document.querySelector('li.c-product-list__item a[href*="/p/product/"]')||{}).href;if(f2&&f2!==first)break;}window.scrollTo(0,0);}
window.__po=JSON.stringify({ch:'lotteon_list',listed:M.size,pages,new:[...M].filter(x=>!IDS.includes(x[0])),miss:[],seen_miss:IDS.filter(x=>!M.has(x)).length});
}catch(e){window.__po=JSON.stringify({err:String(e)});}})();'started'
