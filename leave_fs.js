// 연차 잔여 — v69 (12/18 국주). quota/{메일}: y2026:{t 총 연차, p 그룹웨어 쓰기 전에 쓴 일수}, upd, updatedAt
// 보는 사람: 본인 · 그 팀 팀장 · 재무팀 · 대표 · 관리자 / 넣는 사람: 재무팀 · 관리자 (Firestore 규칙 v69). 남은 연차 = 총 연차 − 전에 쓴 것 − 그룹웨어에서 승인된 휴가
(function () {
'use strict';
const X = window.PBX, F = window.PBFS, B = window.PBF; if (!X || !F || !B) return;
const { E, $, $$ } = B, ST = F.ST, LS = F.LST, fs = F.fs, TN = F.TEAMN, OR = ['md', 'design', 'logi', 'fin', 'ceo', ''];
const org = () => LS.org || {}, mail = () => F.myEmail(), boss = () => ST.staff && (F.isFinMe() || F.isAdminMe() || (org().ceo || '').toLowerCase() === mail()), canEdit = () => ST.staff && (F.isFinMe() || F.isAdminMe());
const Q = {}; let uns = [], key = '', err = '';
const everyone = () => [...new Set(Object.values(ST.users).map(u => (u.email || '').toLowerCase()).filter(Boolean))];
const myTeams = () => Object.keys(org().leads || {}).filter(t => (org().leads[t] || '').toLowerCase() === mail());
const who = () => boss() ? everyone() : everyone().filter(e => myTeams().includes(F.teamOf(e)));
function listen() {
  const L = ST.staff && LS.orgReady ? [...new Set([mail(), ...who()])].sort() : [], k = L.join(); if (k === key) return; key = k; uns.forEach(f => f()); uns = []; Object.keys(Q).forEach(x => delete Q[x]); err = '';
  L.forEach(e => uns.push(fs.onSnapshot(fs.doc(F.db, 'quota', e), s => { Q[e] = s.exists() ? s.data() : {}; redraw(); }, x => { err = x.code || x.message; redraw(); })));
}
let T; const redraw = () => { clearTimeout(T); T = setTimeout(() => { if (X.cur && X.cur.id === 'leave') F.refreshLeave(); }, 30); };
const n1 = v => String(Math.round(v * 10) / 10);
function of(e, Y) {
  const q = (Q[e] || {})['y' + Y], L = LS.leaves.filter(l => (l.email || '').toLowerCase() === e && !l.cx && l.date.slice(0, 4) === String(Y)), s = k => L.filter(l => l.status === k).reduce((a, l) => a + (+l.days || 0), 0), u = s('승인'), w = s('대기');
  return { set: !!q && q.t != null, t: q ? +q.t || 0 : 0, p: q ? +q.p || 0 : 0, u, w, left: q ? (+q.t || 0) - (+q.p || 0) - u : 0 };
}
function card(Y) {
  const L = who(); if (!L.length) return ''; const R = L.map(e => ({ e, n: F.nameByEmail(e), tm: F.teamOf(e), ...of(e, Y) })).sort((a, b) => OR.indexOf(a.tm) - OR.indexOf(b.tm) || (a.n < b.n ? -1 : 1));
  const ti = boss() ? '전 직원 연차' : myTeams().map(t => TN[t]).join('·') + ' 연차';
  return '<div class="c s12"><div class="ch"><h2>' + ti + '</h2><span class="pill">' + Y + '년</span>' + (canEdit() ? '<button type="button" class="btn" data-qe69 style="margin-left:auto">연차 일수 넣기</button>' : '<span class="sm muted" style="margin-left:auto">팀장에게만 보여요</span>') + '</div>' + (err && F.isAdminMe() ? '<div class="sm muted" style="padding:6px 0">연차 일수 저장 공간이 아직 안 열렸어요. 파이어베이스 규칙 v69를 게시하면 쓸 수 있어요.</div>' : '')
    + '<div class="tblw"><table class="qt69"><tr><th>이름</th><th>팀</th><th class="r">총 연차</th><th class="r">사용</th><th class="r">승인 대기</th><th class="r">남은 연차</th></tr>' + R.map((r, i) => '<tr><td><span style="display:inline-flex;align-items:center;gap:8px">' + (X.av ? X.av(E(r.n.slice(0, 1)), i) : '') + E(r.n) + '</span></td><td class="sm">' + (TN[r.tm] || '미지정') + '</td><td class="r">' + (r.set ? n1(r.t) + '일' : '–') + '</td><td class="r">' + n1(r.p + r.u) + '일</td><td class="r">' + (r.w ? n1(r.w) + '일' : '–') + '</td><td class="r">' + (r.set ? '<b' + (r.left < 0 ? ' class="dn"' : '') + '>' + n1(r.left) + '일</b>' : '<span class="muted">일수 넣기 전</span>') + '</td></tr>').join('') + '</table></div></div>';
}
function form() {
  const Y = LS.y, dr = F.drawer(), L = everyone().map(e => ({ e, n: F.nameByEmail(e), tm: F.teamOf(e), ...of(e, Y) })).sort((a, b) => OR.indexOf(a.tm) - OR.indexOf(b.tm) || (a.n < b.n ? -1 : 1)); dr.dataset.n50 = ''; dr.dataset.ap68 = '';
  dr.innerHTML = '<button class="x" aria-label="닫기">✕</button><div class="hd"><h2 style="font-size:18px;font-weight:600">' + Y + '년 연차 일수</h2><div class="sm muted">‘전에 쓴 일수’는 그룹웨어로 신청하기 전에 종이로 쓴 휴가예요. 그룹웨어에서 승인된 건 자동으로 빠져요.</div></div><div class="bd f50"><div class="qg69"><span></span><span>총 연차</span><span>전에 쓴 일수</span></div>' + L.map(r => '<div class="qg69" data-q="' + E(r.e) + '"><b>' + E(r.n) + '<small>' + (TN[r.tm] || '팀 미지정') + '</small></b><input type="text" inputmode="decimal" data-t value="' + (r.set ? n1(r.t) : '') + '" placeholder="예: 15" aria-label="' + E(r.n) + ' 총 연차"><input type="text" inputmode="decimal" data-p value="' + (r.p ? n1(r.p) : '') + '" placeholder="0" aria-label="' + E(r.n) + ' 전에 쓴 일수"></div>').join('') + '<div class="err" id="qx69"></div><div style="display:flex;gap:8px;margin-top:6px"><button class="btn pri" id="qs69">저장</button><button class="btn" id="qc69">취소</button></div></div>';
  requestAnimationFrame(() => dr.classList.add('on')); const close = () => dr.classList.remove('on'); $('.x', dr).onclick = close; $('#qc69').onclick = close;
  $('#qs69').onclick = async () => {
    const er = m => { $('#qx69').textContent = m; }, W = []; for (const d of $$('[data-q]', dr)) { const a = $('[data-t]', d).value.trim(), b = $('[data-p]', d).value.trim(), r = L.find(x => x.e === d.dataset.q); if (!a && !b && !r.set) continue; const t = +a, p = +(b || 0); if (!a || !(t >= 0 && t <= 60) || !(p >= 0 && p <= 60) || t * 2 % 1 || p * 2 % 1) return er(r.n + ': 0~60 사이로 0.5일 단위로 적어 주세요.'); if (r.set && r.t === t && r.p === p) continue; W.push([r.e, { t, p }]); }
    if (!W.length) return close(); $('#qs69').disabled = true; er('저장 중…');
    try { for (const [e, v] of W) await fs.setDoc(fs.doc(F.db, 'quota', e), { ['y' + Y]: v, upd: { name: F.nameOf(ST.user), email: mail() }, updatedAt: fs.serverTimestamp() }, { merge: true }); close(); } catch (e) { er('저장 실패: ' + (e.code === 'permission-denied' ? '파이어베이스 규칙 v69를 게시했는지 확인해 주세요.' : B.emsg(e))); $('#qs69').disabled = false; }
  };
}
window.PBQ = { of, card, mine: Y => of(mail(), Y), fmt: n1 };
document.addEventListener('click', e => { if (e.target.closest('[data-qe69]')) form(); });
['pb-org', 'pb-auth', 'pb-users'].forEach(x => window.addEventListener(x, listen));
const st = document.createElement('style'); st.textContent = `.qt69 td,.qt69 th{white-space:nowrap}.qt69 b{font-weight:600}.qg69{display:grid;grid-template-columns:minmax(0,1fr) 110px 110px;gap:10px;align-items:center;padding:8px 0;border-top:1px solid var(--line);font-size:12px;color:var(--ink2)}.qg69:first-child{border-top:0}.qg69 b{color:var(--ink);font-size:13.5px;font-weight:600}.qg69 small{display:block;font-weight:400;font-size:11.5px;color:var(--ink2)}@media(max-width:480px){.qg69{grid-template-columns:minmax(0,1fr) 84px 84px}}`; document.head.appendChild(st);
listen(); redraw();
})();
