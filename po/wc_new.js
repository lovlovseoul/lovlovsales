// W컨셉 1단계: https://display.wconcept.co.kr/search?keyword=로브로브 페이지에서 실행 (새 상품 번호 + 공개 목록에 없는 번호 miss)
// 백그라운드로 돌고 끝나면 window.__po 에 결과(JSON 문자열). 진행 확인: window.__po ? window.__po.length+' '+window.__po.slice(0,900) : '진행중 '+(window.__prog||'')
window.__po=null;window.__prog='';(async()=>{try{
const W=ms=>new Promise(r=>setTimeout(r,ms));
const IDS=(await fetch('https://raw.githubusercontent.com/lovlovseoul/lovlovsales/main/po/ids.json?'+Date.now()).then(r=>r.json())).ids.wconcept.map(x=>x[0]);
const M=new Map();const grab=()=>{for(const im of document.querySelectorAll('img[src*="productimg/image/img"]')){const m=im.src.match(/image\/img\d+\/\d+\/(\d+)_/);if(!m||M.has(m[1]))continue;let c=im;for(let i=0;i<8;i++){c=c.parentElement;if(c&&c.innerText&&c.innerText.split('\n').length>=3)break}const L=(c?c.innerText:'').split('\n').map(s=>s.trim()).filter(Boolean);if(L[0]!=='로브로브')continue;M.set(m[1],(L[1]||'').slice(0,70));}};
// 12/10: 검색 결과가 무한스크롤 → 60개씩 페이지 버튼으로 바뀜. 페이지마다 끝까지 스크롤해 담고 다음 번호 버튼 클릭
const firstId=()=>[...document.querySelectorAll('img[src*="productimg/image/img"]')].map(im=>(im.src.match(/image\/img\d+\/\d+\/(\d+)_/)||[])[1]).join(',');
await W(2500);let pages=0;for(let p=1;p<=15;p++){window.scrollTo(0,0);await W(500);for(let i=0;i<15;i++){window.scrollBy(0,1200);await W(300);}await W(500);grab();pages=p;window.__prog=p+'p '+M.size;
 const nx=[...document.querySelectorAll('button,a')].find(b=>b.innerText.trim()===String(p+1));if(!nx)break;const f0=firstId();nx.click();for(let k=0;k<20;k++){await W(500);if(firstId()!==f0)break;}}
const NEW=[...M.keys()].filter(x=>!IDS.includes(x)).map(x=>[x,M.get(x)]);
window.__po=JSON.stringify({ch:'wconcept_list',listed:M.size,pages,new:NEW,miss:IDS.filter(x=>!M.has(x))});
}catch(e){window.__po=JSON.stringify({err:String(e)});}})();'started'
