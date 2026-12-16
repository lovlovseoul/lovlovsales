// 제품 이슈 메모·조치·결정 팀 공유 — v55 (12/17 국주 "다음 작업"). Firestore pnotes/{자동}: {br, n(상품명), kind: memo|act|dec, a(조치·결정 이름), t(글), at, by{uid,name,email}, end{uid,name,email}, endAt}
// 메모·조치 = 전 직원, 결정(판매중단·사양 변경 리오더) = MD 팀장·관리자만. 화면은 issues.html(제품 이슈)·상품 서랍·반품 페이지가 window.PBN 으로 읽음.
(function () {
'use strict';
const F = window.PBFS, subs = new Set(), S = { L: [], ready: false, err: '', want: false }; let un = null;
const nz = s => String(s || '').toLowerCase().replace(/\[.*?\]/g, '').replace(/[\s_\-()]/g, '');
const tx = (s, n) => String(s == null ? '' : s).slice(0, n || 1000), z2 = n => String(n).padStart(2, '0');
const ms = t => !t ? Date.now() : t.toMillis ? t.toMillis() : +t || Date.now();
const when = m => { const d = new Date(m); return (d.getFullYear() !== new Date().getFullYear() ? d.getFullYear() + '/' : '') + (d.getMonth() + 1) + '/' + d.getDate() + ' ' + z2(d.getHours()) + ':' + z2(d.getMinutes()); };
const staff = () => !!(F && F.ST.staff), canDec = () => staff() && (F.isAdminMe() || ((F.LST.org || {}).leads || {}).md === F.myEmail());
const fire = () => subs.forEach(f => { try { f(); } catch (e) { subs.delete(f); } });       // 닫힌 화면은 알아서 빠짐
function listen() {
  if (un) { un(); un = null; } S.L = []; S.ready = false; S.err = ''; if (!S.want || !staff()) return fire();
  const { fs, db } = F; un = fs.onSnapshot(fs.query(fs.collection(db, 'pnotes'), fs.orderBy('at', 'desc'), fs.limit(400)), s => {
    S.L = s.docs.map(d => { const v = d.data(), b = v.by || {}, e = v.end; return { id: d.id, br: v.br === '레세터' ? '레세터' : '로브로브', n: tx(v.n, 120), kind: ['act', 'dec'].includes(v.kind) ? v.kind : 'memo', a: tx(v.a, 60), t: tx(v.t), at: ms(v.at), when: when(ms(v.at)), who: tx(b.name || '?', 40), mine: !!F.ST.user && b.uid === F.ST.user.uid, end: e ? { who: tx(e.name || '?', 40), when: when(ms(v.endAt)) } : null }; });
    S.ready = true; S.err = ''; fire();
  }, e => { S.err = e.code || e.message; S.ready = true; fire(); });
}
const start = () => { if (!S.want) { S.want = true; listen(); } };
const by = () => ({ uid: F.ST.user.uid, name: F.nameOf(F.ST.user), email: F.myEmail() });
const old = x => ({ t: (x.a ? x.a + (x.t ? ' — ' : '') : '') + x.t, s: x.who + ' ' + x.when, k: x.kind === 'dec' ? 'stop' : 'warn' });     // pmemo.json 과 같은 모양
window.PBN = {
  on(f) { subs.add(f); start(); try { f(); } catch (e) {} },
  start,
  get state() { return !F ? 'off' : !F.ST.ready ? 'wait' : !staff() ? 'login' : S.err ? (/permission/.test(S.err) ? 'rule' : 'err') : !S.ready ? 'wait' : 'ok'; },
  get canDec() { return canDec(); }, get admin() { return !!(F && F.isAdminMe()); },
  list: () => S.L, of: (n, br) => { const k = nz(n); return S.L.filter(x => nz(x.n) === k && (!br || x.br === br)); },
  memoOf: n => { start(); return window.PBN.of(n).filter(x => !x.end).map(old); },
  obj(br) { const o = {}; S.L.forEach(x => { if (!x.end && x.br === br) (o[x.n] = o[x.n] || []).push(old(x)); }); return o; },
  async add(x) { const { fs, db } = F; if (!staff()) throw new Error('로그인이 필요해요'); const d = { br: x.br === '레세터' ? '레세터' : '로브로브', n: tx(x.n, 120), kind: x.kind, a: tx(x.a, 60), t: tx(x.t), at: fs.serverTimestamp(), by: by() }; await fs.setDoc(fs.doc(fs.collection(db, 'pnotes')), d); },
  end(id) { const { fs, db } = F; return fs.updateDoc(fs.doc(db, 'pnotes', id), { end: by(), endAt: fs.serverTimestamp() }); },
  del(id) { const { fs, db } = F; return fs.deleteDoc(fs.doc(db, 'pnotes', id)); },
  msg: e => /permission-denied/.test(e.code || '') ? '저장 권한이 없어요 (Firestore 규칙 v55 확인)' : '저장 못 했어요: ' + (e.code || e.message)
};
document.querySelectorAll('#frames iframe').forEach(f => { try { if (f.contentWindow.pbNotes) f.contentWindow.pbNotes(window.PBN); } catch (e) {} });      // 안쪽 화면이 먼저 뜬 경우
window.addEventListener('pb-auth', listen); window.addEventListener('pb-org', fire);
})();
