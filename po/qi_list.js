// 퀸잇 공개 목록: https://web.queenit.kr/brand/LOVLOV_SEOUL 페이지에서 실행 (주 1회 상품 등록 현황 재수집, 12/10)
// 브랜드 페이지 끝까지 스크롤하며 상품번호(32자리)·상품명 수집 → ids.json 과 비교. 끝나면 window.__po = {ch:'queenit_list',listed,new:[[id,name]],miss:[...]}
// 크롬 탭이 화면에 보이는 상태여야 빨리 돎. 퀸잇은 렌더러가 가끔 멈춤 → 진행 확인 때 진행 숫자가 안 늘면 새로고침 후 다시
window.__po=null;window.__prog='';(async()=>{try{
const W=ms=>new Promise(r=>setTimeout(r,ms));
const IDS=(await fetch('https://raw.githubusercontent.com/lovlovseoul/lovlovsales/main/po/ids.json?'+Date.now()).then(r=>r.json())).ids.queenit.map(x=>String(x[0]));
const pid=a=>((a.getAttribute('href')||'').match(/\/product\/([0-9a-f]{32})/)||[])[1];
const M=new Map();const grab=()=>document.querySelectorAll('a[href*="/product/"]').forEach(x=>{const id=pid(x);if(!id||M.get(id))return;let c=x;for(let k=0;k<8;k++){const p=c.parentElement;if(!p)break;if([...p.querySelectorAll('a[href*="/product/"]')].some(y=>pid(y)!==id))break;c=p;}const L=(c.innerText||'').split('\n').map(s=>s.trim()).filter(s=>s&&s!=='로브로브'&&!/^\d+%$/.test(s)&&!/[\d,]+원?$/.test(s)&&!/특가|쿠폰|무료배송|^\d\.\d|리뷰|^\(\d+\)$/.test(s));M.set(id,(L.find(s=>/_|[가-힣]{2}/.test(s))||'').slice(0,90));});
await W(2000);let last=0,same=0;for(let i=0;i<500&&same<15;i++){grab();window.scrollBy(0,1000);await W(600);window.__prog=M.size+'';const bottom=innerHeight+scrollY>=document.documentElement.scrollHeight-50;if(M.size===last&&bottom)same++;else{same=0;last=M.size;}}grab();
window.__po=JSON.stringify({ch:'queenit_list',listed:M.size,new:[...M].filter(x=>!IDS.includes(x[0])),miss:IDS.filter(x=>!M.has(x))});
}catch(e){window.__po=JSON.stringify({err:String(e)});}})();'started'
