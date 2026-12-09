// 지그재그 공개 목록: https://zigzag.kr/lovlovseoul 페이지에서 실행 (주 1회 상품 등록 현황 재수집, 12/10)
// 스토어 전체 상품을 끝까지 스크롤하며 상품번호·상품명 수집 → ids.json 과 비교. 끝나면 window.__po = {ch:'zigzag_list',listed,new:[[id,name]],miss:[ids.json엔 있는데 목록에 없는 번호]}
// 크롬 탭이 화면에 보이는 상태여야 빨리 돎 (백그라운드면 스크롤 로딩이 멈춤). 254개 1~2분
window.__po=null;window.__prog='';(async()=>{try{
const W=ms=>new Promise(r=>setTimeout(r,ms));
const IDS=(await fetch('https://raw.githubusercontent.com/lovlovseoul/lovlovsales/main/po/ids.json?'+Date.now()).then(r=>r.json())).ids.zigzag.map(x=>String(x[0]));
const pid=a=>(a.href.match(/products\/(\d+)/)||[])[1];
const M=new Map();const grab=()=>document.querySelectorAll('a[href*="/catalog/products/"]').forEach(x=>{const id=pid(x);if(!id||M.get(id))return;let c=x;for(let k=0;k<8;k++){const p=c.parentElement;if(!p)break;const o=[...p.querySelectorAll('a[href*="/catalog/products/"]')].some(y=>pid(y)!==id);if(o)break;c=p;}const L=(c.innerText||'').split('\n').map(s=>s.trim()).filter(s=>s&&!/^\d+$/.test(s)&&!/^\d+%$/.test(s)&&!/^[\d,]+원?$/.test(s)&&!/^\(\d+\)$/.test(s)&&!/^\d\.\d$/.test(s));M.set(id,(L[0]||'').slice(0,90));});
await W(2500);let last=0,same=0;for(let i=0;i<600&&same<15;i++){grab();window.scrollBy(0,1000);await W(500);const n=[...M.values()].filter(Boolean).length;window.__prog=M.size+'/'+n;const bottom=innerHeight+scrollY>=document.documentElement.scrollHeight-50;if(M.size===last&&bottom)same++;else{same=0;last=M.size;}}grab();
window.__po=JSON.stringify({ch:'zigzag_list',listed:M.size,new:[...M].filter(x=>!IDS.includes(x[0])),miss:IDS.filter(x=>!M.has(x))});
}catch(e){window.__po=JSON.stringify({err:String(e)});}})();'started'
