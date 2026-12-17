// 새 주소 안내 + 브라우저에만 있던 내용 옮기기 (12/17 문단속). 새 주소 = Cloudflare(회사 메일만), 옛 주소 = GitHub Pages(곧 닫음)
// 옛 주소: 안내창 → 새 창을 열고 새 주소가 '받을 준비됨'이라고 하면 이 브라우저에 저장된 것(로그인 정보 제외)을 그 창에만 보냄. 새 주소: 옛 주소에서 온 것만 받고, 이미 있는 값은 안 덮어씀.
(function () {
'use strict';
const OLD = 'https://lovlovseoul.github.io', NEW = 'https://pillowbook.pages.dev', me = location.origin, OKK = k => k.length < 160 && !/^firebase/i.test(k) && k !== 'pbMvDone';
if (window.top !== window) return;
if (me === OLD) {
  const all = () => { const o = {}; try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (OKK(k)) o[k] = localStorage.getItem(k); } } catch (e) {} return o; };
  try { if (sessionStorage.getItem('pbMvLater')) return; } catch (e) {}
  let w = null;
  const b = document.createElement('div'); b.id = 'mv60'; b.setAttribute('role', 'status');
  b.innerHTML = '<div><b>그룹웨어 주소가 바뀌었어요</b><span id="mv60t">pillowbook.pages.dev · 회사 메일로 인증번호를 받아 들어가요. 이 주소는 곧 닫혀요.</span></div><button type="button" class="go">새 주소로 옮기기</button><button type="button" class="no">나중에</button>';
  const st = document.createElement('style'); st.textContent = '#mv60{position:fixed;left:50%;bottom:20px;transform:translateX(-50%);z-index:9000;display:flex;gap:10px;align-items:center;width:max-content;max-width:calc(100vw - 24px);background:#111;color:#fff;border-radius:18px;padding:12px 14px 12px 18px;box-shadow:0 12px 36px rgba(0,0,0,.3);font-size:13px;line-height:1.45}#mv60 b{display:block;font-weight:600;font-size:14px}#mv60 span{color:#CFCFCB}#mv60 button{font:inherit;font-weight:600;border:0;border-radius:999px;padding:9px 15px;white-space:nowrap;cursor:pointer}#mv60 .go{background:#fff;color:#111}#mv60 .no{background:transparent;color:#CFCFCB;padding:9px 8px}@media(max-width:760px){#mv60{bottom:92px;flex-wrap:wrap;width:auto;left:12px;right:12px;transform:none}#mv60>div{flex:1 1 100%}}';
  const put = () => { document.head.appendChild(st); document.body.appendChild(b); }; document.body ? put() : addEventListener('DOMContentLoaded', put);
  b.querySelector('.no').onclick = () => { try { sessionStorage.setItem('pbMvLater', '1'); } catch (e) {} b.remove(); };
  b.querySelector('.go').onclick = () => { w = window.open(NEW + '/', '_blank'); document.getElementById('mv60t').textContent = w ? '새 창에서 로그인하면 내 일정·즐겨찾기가 같이 옮겨져요. 끝날 때까지 이 창은 닫지 마세요. 로그인한 뒤에도 안 옮겨졌으면 버튼을 한 번 더 눌러 주세요.' : '새 창이 막혔어요. 주소창에 pillowbook.pages.dev 를 직접 입력해 주세요.'; };
  addEventListener('message', e => { if (e.origin !== NEW || !w || e.source !== w || !e.data) return; if (e.data.pbMv === 'ready') w.postMessage({ pbMv: 'data', d: all() }, NEW); if (e.data.pbMv === 'done') document.getElementById('mv60t').textContent = '옮기기 끝. 이제 새 주소를 즐겨찾기 해 두고 쓰면 돼요.'; });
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
