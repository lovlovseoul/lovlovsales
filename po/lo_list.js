// 롯데온 공개 목록: https://www.lotteon.com/p/display/seller/sellerShop/LO10167238 (로브로브 공식 셀러샵) 페이지에서 실행 (주 1회 상품 등록 현황 재수집)
// 12/15 변경: 예전엔 검색(5페이지·240개까지만) 카드로 봐서 코코아 체크 셔츠 BLUE 등 5개를 못 잡음 → 셀러샵 '상품 전체보기'(전체 N개, 60개씩)로 전부 읽음
// 이름은 카드에서, 카드에 이름이 안 잡히면 상품 페이지 <title>로. 목록에 없는 ids.json 번호는 상품 페이지 spdSlStatCd 확인 → STP(판매중지)만 miss (SOUT 품절은 목록에서 빠져도 유지)
// 끝나면 window.__po = {ch:'lotteon_list',listed,total,pages,new:[[id,name]],miss:[id],sout:[id]}
window.__po=null;window.__prog='';(async()=>{try{
const W=ms=>new Promise(r=>setTimeout(r,ms));
const IDS=(await fetch('https://raw.githubusercontent.com/lovlovseoul/lovlovsales/main/po/ids.json?'+Date.now()).then(r=>r.json())).ids.lotteon.map(x=>String(x[0]));
const M=new Map();
const grab=()=>{let n=0;document.querySelectorAll('a[href*="/p/product/LO"]').forEach(a=>{const id=(a.href.match(/product\/(LO\d+)/)||[])[1];if(!id)return;let c=a;for(let k=0;k<6;k++){if(c.parentElement&&c.parentElement.querySelectorAll('a[href*="/p/product/LO"]').length<=3)c=c.parentElement;else break}const t=(c.innerText||'').replace(/\s+/g,' ');const nm=(t.match(/로브로브\s+(.*?)\s+(할인율|최종가|정상가|품절|일시품절)/)||[])[1]||'';if(!M.has(id)||(!M.get(id)&&nm)){M.set(id,nm.slice(0,90));n++}});return n};
const tot=+((document.body.innerText.match(/전체\s*([\d,]+)\s*개/)||[])[1]||'0').replace(/,/g,'');
let pages=0;for(let p=1;p<=20;p++){const b=p===1?null:[...document.querySelectorAll('a,button')].find(e=>e.innerText.trim()===String(p)&&e.offsetParent&&e.closest('[class*=pagi],[class*=Pagi],[class*=paging]'));if(p>1&&!b)break;if(b){b.click();await W(3500)}else await W(1500);grab();pages=p;window.__prog=p+'p '+M.size+'/'+tot;if(tot&&M.size>=tot)break}
for(const [id,nm] of M){if(nm||IDS.includes(id))continue;try{const h=await fetch('/p/product/'+id).then(r=>r.text());M.set(id,((h.match(/<title>([^<]+)/)||[])[1]||'').replace(/\s*:\s*롯데ON.*$/,'').replace(/^\[로브로브\]\s*/,'').trim())}catch(e){}await W(1500)}
const miss=[],sout=[];for(const id of IDS.filter(x=>!M.has(x))){try{const h=(await fetch('/p/product/'+id).then(r=>r.text())).replace(/&quot;/g,'"');const st=(h.match(/spdSlStatCd"?\s*:\s*"(\w+)/)||[])[1]||'';if(st==='STP')miss.push(id);else sout.push(id+':'+st)}catch(e){}await W(1500)}
window.__po=JSON.stringify({ch:'lotteon_list',listed:M.size,total:tot,pages,new:[...M].filter(x=>!IDS.includes(x[0])),miss,sout});
}catch(e){window.__po=JSON.stringify({err:String(e)});}})();'started'
