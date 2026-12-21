// 로브로브 원가 계산기 팀 공유 — v76 (12/21 국주 "그룹웨어 db에 넣자")
// Firestore costs/{자동}: code, name, owner, factory, total(총 원가 숫자), d(원가표 통째 JSON 문자열 — 원단·부자재 표가 2단 배열이라 문자열로),
//   by{uid,name,email}(처음 만든 사람), upd{uid,name,email}(마지막 고친 사람), createdAt, updatedAt
// 규칙 v76: 보기·만들기·고치기 = 회사 계정 전 직원 / 지우기 = 만든 사람·관리자
// 화면은 tools/lovlov-cost-calc.html(iframe)이 window.PBCOST 로 읽고 씀. 그룹웨어 밖에서 열면 예전처럼 브라우저 저장.
(function () {
'use strict';
const F = window.PBFS, subs = new Set(), S = { L: [], ready: false, err: '', want: false }; let un = null;
const staff = () => !!(F && F.ST.staff);
const ms = t => !t ? Date.now() : t.toMillis ? t.toMillis() : +t || Date.now();
const tx = (s, n) => String(s == null ? '' : s).trim().slice(0, n);
const fire = () => subs.forEach(f => { try { f(); } catch (e) { subs.delete(f); } });       // 닫힌 화면은 알아서 빠짐
function listen() {
  if (un) { un(); un = null; } S.L = []; S.ready = false; S.err = ''; if (!S.want || !staff()) return fire();
  const { fs, db } = F; un = fs.onSnapshot(fs.query(fs.collection(db, 'costs'), fs.orderBy('updatedAt', 'desc'), fs.limit(1000)), s => {
    S.L = s.docs.map(d => { const v = d.data(); let D = null; try { D = JSON.parse(v.d || 'null'); } catch (e) {}
      return { id: d.id, d: D, total: +v.total || 0, at: ms(v.updatedAt), who: tx((v.upd || {}).name || (v.by || {}).name || '', 40), mine: !!F.ST.user && (v.by || {}).uid === F.ST.user.uid }; }).filter(x => x.d && typeof x.d === 'object');
    S.ready = true; S.err = ''; fire();
  }, e => { S.err = e.code || e.message; S.ready = true; fire(); });
}
const start = () => { if (!S.want) { S.want = true; listen(); } };
const me = () => ({ uid: F.ST.user.uid, name: F.nameOf(F.ST.user), email: F.myEmail() });
window.PBCOST = {
  on(f) { subs.add(f); start(); try { f(); } catch (e) {} },
  get state() { return !F ? 'off' : !F.ST.ready ? 'wait' : !staff() ? 'login' : S.err ? (/permission/.test(S.err) ? 'rule' : 'err') : !S.ready ? 'wait' : 'ok'; },
  get err() { return S.err; }, get admin() { return !!(F && F.isAdminMe()); },
  list: () => S.L,
  // id 있으면 고치기, 없으면 새로 만들기 → 문서 id 돌려줌
  async save(id, D, total) {
    const { fs, db } = F; if (!staff()) throw new Error('회사 계정으로 로그인이 필요해요');
    const d = JSON.parse(JSON.stringify(D || {})); delete d.id;
    const body = { code: tx(d.code, 60), name: tx(d.name, 120), owner: tx(d.owner, 40), factory: tx(d.factory, 60), total: Math.round(+total || 0), d: JSON.stringify(d), upd: me(), updatedAt: fs.serverTimestamp() };
    if (body.d.length > 60000) throw new Error('원가표가 너무 길어요');
    if (id) { await fs.updateDoc(fs.doc(db, 'costs', id), body); return id; }
    const r = fs.doc(fs.collection(db, 'costs')); await fs.setDoc(r, { ...body, by: me(), createdAt: fs.serverTimestamp() }); return r.id;
  },
  del(id) { const { fs, db } = F; return fs.deleteDoc(fs.doc(db, 'costs', id)); },
  msg: e => /permission-denied/.test(e && e.code || '') ? '권한이 없어요 (지우기는 만든 사람·관리자만 / 규칙 v76 게시 전이면 게시 필요)' : '저장 못 했어요: ' + ((e && (e.code || e.message)) || '')
};
document.querySelectorAll('#frames iframe').forEach(f => { try { if (f.contentWindow.pbCost) f.contentWindow.pbCost(window.PBCOST); } catch (e) {} });      // 계산기가 먼저 뜬 경우
window.addEventListener('pb-auth', listen);
})();
