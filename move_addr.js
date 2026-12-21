// 새 주소 안내 + 브라우저에만 있던 내용 옮기기 (12/17 문단속, 12/21 옛 주소 닫음 → docs/index.html). 새 주소 = Cloudflare(회사 메일만), 옛 주소 = GitHub Pages(곧 닫음)
// 옛 주소: 안내창 → 새 창을 열고 새 주소가 '받을 준비됨'이라고 하면 이 브라우저에 저장된 것(로그인 정보 제외)을 그 창에만 보냄. 새 주소: 옛 주소에서 온 것만 받고, 이미 있는 값은 안 덮어씀.
(function () {
'use strict';
const OLD = 'https://lovlovseoul.github.io', NEW = 'https://pillowbook.pages.dev', me = location.origin, OKK = k => k.length < 160 && !/^firebase/i.test(k) && k !== 'pbMvDone';
if (window.top !== window) return;
if (me === OLD) {   // 12/21 국주 "기존 깃허브 주소 막고 그룹웨어 주소로만" → 옛 주소는 안내 페이지(docs/)로 보냄. 거기서 내 설정 옮기기 후 새 주소로 이동
  location.replace('/lovlovsales/docs/' + location.hash); return;
} else if (me === NEW && window.opener) {
  const P = s => { try { return JSON.parse(s); } catch (e) { return null; } };
  addEventListener('message', e => {
    if (e.origin !== OLD || e.source !== window.opener || !e.data || e.data.pbMv !== 'data' || !e.data.d) return; let n = 0;
    try {
      if (localStorage.getItem('pbMvDone')) { window.opener.postMessage({ pbMv: 'done' }, OLD); return; }
      Object.keys(e.data.d).forEach(k => {
        const v = e.data.d[k]; if (!OKK(k) || typeof v !== 'string' || v.length > 5e5) return; const c = localStorage.getItem(k);
        if (c == null) { localStorage.setItem(k, v); n++; return; } if (c === v) return; const a = P(c), x = P(v);
        if (k === 'pbCalMine' && Array.isArray(a) && Array.isArray(x)) { const id = new Set(a.map(y => y.id)); localStorage.setItem(k, JSON.stringify(a.concat(x.filter(y => y && !id.has(y.id))))); n++; }
        else if (k === 'pbCalEv' && a && x && !Array.isArray(a)) { localStorage.setItem(k, JSON.stringify({ ...x, ...a })); n++; }
      });
      localStorage.setItem('pbMvDone', new Date().toISOString());
    } catch (er) { return; }
    window.opener.postMessage({ pbMv: 'done' }, OLD); if (n) location.reload();
  });
  try { window.opener.postMessage({ pbMv: 'ready' }, OLD); } catch (e) {}
}
})();
