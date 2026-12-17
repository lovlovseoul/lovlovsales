// 자동 로그인 (12/17 v61): 입구(Cloudflare Access)를 회사 구글 계정으로 통과했으면 그룹웨어(파이어베이스)도 같은 계정으로 로그인.
// 방법: 입구가 알려주는 메일 → 구글에 화면 없이(prompt=none) 한 번 다녀옴 → 받은 ID 토큰으로 파이어베이스 로그인. 서버·비밀키 없음.
// 안 되면 아무것도 안 하고 왼쪽 위 [로그인] 버튼이 그대로 남음. 직접 로그아웃한 브라우저는 다시 자동으로 로그인하지 않음(pbNoAuto).
// 구글에서 돌아올 때 주소 뒤에 붙는 토큰은 index.html 맨 위 짧은 코드가 먼저 떼어 window.__pbG 에 둠(주소창·기록에 안 남게).
(function () {
'use strict';
const NEW = 'https://pillowbook.pages.dev', CID = '266115115700-sbhtt8dmajm5qk5djnk6k0qrq77h6h94.apps.googleusercontent.com', DOM = '@pillowbook.kr', F = window.PBFS;
if (location.origin !== NEW || window.top !== window || !F || !F.au) return;
const ss = (k, v) => { try { if (v === undefined) return sessionStorage.getItem(k); v === null ? sessionStorage.removeItem(k) : sessionStorage.setItem(k, v); } catch (e) { return null; } };
const ls = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) { return null; } };
const rnd = () => Array.from(crypto.getRandomValues(new Uint8Array(24)), b => b.toString(16).padStart(2, '0')).join('');
const sha = async s => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s))), b => b.toString(16).padStart(2, '0')).join('');
const mailOf = t => { try { const s = t.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'); return String(JSON.parse(atob(s + '==='.slice((s.length + 3) % 4))).email || '').toLowerCase(); } catch (e) { return ''; } };
const log = (...a) => console.info('[자동 로그인]', ...a);

document.addEventListener('click', e => { if (e.target.closest('[data-logout50]')) ls('pbNoAuto', '1'); else if (e.target.closest('[data-login50]')) ls('pbNoAuto', null); }, true);

async function finish(g) {                              // 구글에서 돌아옴
  let w = null; try { w = JSON.parse(ss('pbAuto') || 'null'); } catch (e) {} ss('pbAuto', null);
  if (!w || !g.state || g.state !== w.st || Date.now() - w.t > 3e5) return log('요청과 안 맞는 응답이라 무시');
  if (!g.id_token) return log('구글이 화면 없이 확인 못 함:', g.error || '?');
  if (mailOf(g.id_token) !== w.m) return log('입구와 다른 계정이라 멈춤');
  if (F.ST.user) return;
  const { auth, signInWithCredential, OAuthProvider } = F.au;
  try { await signInWithCredential(auth, new OAuthProvider('google.com').credential({ idToken: g.id_token, rawNonce: w.n })); log('완료'); } catch (e) { log('실패:', e.code || e.message); }
}
async function go() {                                   // 로그인 안 돼 있으면 구글에 다녀오기 — 탭마다 한 번만
  if (F.ST.user || ls('pbNoAuto') || ss('pbAutoTry')) return;
  let m = ''; try { const r = await fetch('/cdn-cgi/access/get-identity', { credentials: 'same-origin' }); if (r.ok) m = String((await r.json()).email || '').toLowerCase(); } catch (e) {}
  if (!m.endsWith(DOM) || F.ST.user) return;
  ss('pbAutoTry', '1'); if (!ss('pbAutoTry')) return;   // 세션 저장이 막힌 브라우저에선 무한 반복 막으려고 안 함
  const st = rnd(), n = rnd(); ss('pbAuto', JSON.stringify({ st, n, m, t: Date.now(), h: location.hash }));
  location.replace('https://accounts.google.com/o/oauth2/v2/auth?' + new URLSearchParams({ client_id: CID, redirect_uri: NEW + '/', response_type: 'id_token', scope: 'openid email profile', state: st, nonce: await sha(n), login_hint: m, hd: DOM.slice(1), prompt: 'none' }));
}
let done = false;
function ready() {
  if (done || !F.ST.ready) return; done = true;
  if (window.__pbG) { const g = window.__pbG; window.__pbG = null; return finish(g); }
  if (F.ST.user) return ss('pbAutoTry', null);
  setTimeout(go, window.opener && !ls('pbMvDone') ? 4000 : 0);      // 옛 주소에서 옮기는 중이면 그것부터
}
window.addEventListener('pb-auth', ready); ready();
})();
