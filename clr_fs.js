// 클리어런스 보기 + 마케팅 준비 (v62 → v63, 12/18 국주: 현금 회수액은 안 씀 · 채널별 탭 · 클리어런스 상품 매출 / 채널 매출·목표·달성률 / 전체 재고 대비 감소량)
// - 클리어런스 = 각 채널의 연례 전사 행사. 유형 'clr' 은 전체 프로모션 캘린더·홈·일정에 안 나오고, 여기서만 본다. 그 기간에 따로 들어가는 행사는 전체 캘린더에 '클리어런스 중' 표시(index.html clrOf).
// - 재고 감소 · 매출은 자동: colors.json(일별·채널별·컬러별 판매) + stock.json(현재고). 원가는 공개 주소라 절대 안 올림.
// - 대상 리스트: clr_list.json(파일 기본값) ← Firestore promos/clrlist_2701 (kind:'clrlist', 화면에서 고친 것)이 있으면 그게 이김. 행사에 대상 상품을 따로 넣으면 그 채널은 그것만.
// - 마케팅 준비: 행사 문서의 mkt[{i,t,w,d,m,ok,u}] — 모든 행사 공통
(function () {
'use strict';
const X = window.PBX, T = X && X.pfs; if (!T) return;
const { F, $, $$, E, J, tx, num, can, staff, when, stamp, tms, me, save, errTxt, Conf, match, names, dlist, dr_, opts, toast, drawLog, formEvent } = T;
const SEA = ['FW', '봄', '여름'], LID = 'clrlist_2701', nf = v => Math.round(v || 0).toLocaleString('ko-KR'), pc = (a, b) => b ? a / b * 100 : 0, p1 = v => (v > 0 && v < 10 ? Math.round(v * 10) / 10 : Math.round(v)) + '%';
const Q = { file: null, doc: null, raw: null, col: null, err: '', sea: '', all: false, tab: '' }; let un = null, colP = null;
const ck = s => String(s || '').toUpperCase().replace(/GRAY/g, 'GREY').replace(/[^A-Z가-힣0-9]/g, ''), nk = s => X.nz(String(s || '').replace(/_\d\s*COLOU?R$/i, ''));

// ---------- 대상 리스트
const nItem = r => ({ n: tx(r && r.n, 120), c: tx(r && r.c, 40), s: SEA.includes(r && r.s) ? r.s : 'FW', q0: Math.max(0, Math.round(num(r && r.q0) || 0)), p: Math.max(0, num(r && r.p) || 0) });
const nList = d => ({ t: tx(d.t, 80), at: tx(d.at, 16), gs: Math.min(100, Math.max(0, num(d.gs) || 0)), L: (Array.isArray(d.L) ? d.L : []).map(nItem).filter(r => r.n) });
const K = { n: nList, x: { kind: 'clrlist' } };
const list = () => Q.doc || Q.file || { t: '', at: '', gs: 0, L: [] }, ik = r => nk(r.n) + '|' + ck(r.c), ilab = r => r.n + (r.c ? ' ' + r.c : '');
fetch('clr_list.json?v=' + Date.now()).then(r => r.json()).then(j => { Q.file = nList(j); re(); }).catch(() => { Q.err = '대상 리스트를 못 불러왔어요'; re(); });
function listen() {
  if (un) { un(); un = null; } Q.doc = Q.raw = null; if (!staff()) return re(); const { fs, db } = F;
  un = fs.onSnapshot(fs.doc(db, 'promos', LID), s => { const v = s.exists() ? s.data() : null; Q.doc = v && v.kind === 'clrlist' ? nList(v) : null; Q.raw = Q.doc ? { n: tx(v.upd && v.upd.name || '?', 40), t: tms(v.updatedAt) } : null; re(); }, () => {});
}
const loadCol = () => colP || (colP = fetch('colors.json?v=' + Date.now()).then(r => r.json()).then(j => { Q.col = j; re(); }).catch(() => { Q.err = '판매 데이터를 못 불러왔어요 — 새로고침해 주세요'; colP = null; re(); }));

// ---------- 계산
const isC = p => X.ptyp(p) === 'clr', on = () => X.PF.ty.includes('clr'), T0 = () => X.TODAY;
const lastD = p => p.tb && p.tb <= '12:00' && p.b > p.a ? X.addD(p.b, -1) : p.b;                       // 오전에 끝나면 마지막 날 빼기 (다른 행사와 같은 기준)
const thru = () => { const d = Q.col && Q.col.days; return d && d.length ? d[d.length - 1] : ''; };
const SP = r => { const P = X.DATA.stock && X.DATA.stock.P; return P ? P[r.n] || P[Object.keys(P).find(n => nk(n) === nk(r.n))] : null; };
const avOf = r => { const p = SP(r); if (!p) return null; return (p.o || []).filter(o => !r.c || ck(o.c) === ck(r.c)).reduce((a, o) => a + Math.max(0, o.av || 0), 0); };
const fresh = () => { const s = X.DATA.stock, a = list().at; return !!(s && a && (s.asof || '') > a); };   // 기준 재고보다 나중에 받은 현재고일 때만 감소량을 셈
const now = r => { const v = fresh() ? avOf(r) : null; return v == null ? r.q0 : v; };
function itemsOf(p) {                                                                                    // 이 채널 대상
  const L = list().L; if (!p || !p.items || !p.items.length) return L;
  return p.items.flatMap(n => { const h = L.filter(r => nk(r.n) === nk(n)); return h.length ? h : [{ n, c: '', s: '', q0: avOf({ n }) || 0, p: 0 }]; });
}
const memo = {};
function calc(p) {
  const L = itemsOf(p), o = { L, q: 0, amt: 0, reg: 0, days: [], by: {}, q0: L.reduce((a, r) => a + r.q0, 0), ch: null, thru: '' }; if (!Q.col || p.tbd) return o;
  const key = p.id + J([p.a, p.b, p.tb, p.ch, L, thru()]); if (memo[p.id] && memo[p.id].key === key) return memo[p.id].o;
  const D = (Q.col.byPlat[p.ch] || {}).dayColors || {}, M = {}; L.forEach(r => { (M[nk(r.n)] = M[nk(r.n)] || []).push(r); });
  (Q.col.days || []).forEach(d => { if (d < p.a || d > lastD(p)) return; let q = 0, a = 0; const day = D[d] || {};
    Object.keys(day).forEach(n => { const R = M[nk(n)]; if (!R) return; Object.keys(day[n]).forEach(c => { const r = R.find(x => !x.c || ck(x.c) === ck(c)); if (!r) return; const v = day[n][c], b = o.by[ik(r)] = o.by[ik(r)] || { q: 0, a: 0 }; b.q += v[0]; b.a += v[1]; q += v[0]; a += v[1]; o.reg += v[0] * r.p; }); });
    o.days.push({ d, q, a, t: chDay(p, d) }); o.q += q; o.amt += a; o.thru = d; });
  const r = X.pres(p); o.ch = r ? r.amt : null; memo[p.id] = { key, o }; return o;
}
function chDay(p, d) { const M = X.DATA.L && X.DATA.L[d.slice(0, 7)], b = M && ((M.combined || {}).byPlatDay || {})[p.ch]; return b ? b[d] || 0 : null; }
const evs = () => (X.CLR || []).slice().sort((a, b) => (a.tbd ? 1 : 0) - (b.tbd ? 1 : 0) || (a.a < b.a ? -1 : a.a > b.a ? 1 : 0));
const solo = c => c.tbd ? [] : X.PROMO.filter(p => p.ch === c.ch && (p.br || '로브로브') === (c.br || '로브로브') && X.pst(c) < X.pen(p) && X.pst(p) < X.pen(c)).sort((a, b) => a.a < b.a ? -1 : 1);
const bar = (v, c, goal) => '<span class="pb62"><i style="width:' + Math.min(100, Math.max(0, v)).toFixed(1) + '%;background:' + (c || 'var(--ink)') + '"></i>' + (goal ? '<u style="left:' + Math.min(100, goal).toFixed(1) + '%" title="목표 ' + goal + '%"></u>' : '') + '</span>';

// ---------- 보기 바꾸기 (전체 행사 ↔ 클리어런스)
const seg = () => { const c = on(), n = (X.CLR || []).length; return '<div class="vw62" role="tablist"><button type="button" role="tab" aria-selected="' + !c + '" class="' + (c ? '' : 'on') + '" data-vw62="">전체 행사</button><button type="button" role="tab" aria-selected="' + c + '" class="' + (c ? 'on' : '') + '" data-vw62="clr">클리어런스 <small>' + n + '</small></button></div>'; };
function setView(c) { X.PF.ty = c ? ['clr'] : X.PTYD.slice(); X.pfSave(); X.go('promo'); const pg = $('#page'); if (pg) pg.scrollTop = 0; }

// ---------- 클리어런스 화면
const K4 = (t, v, s, d) => '<div class="k' + (d ? ' dk' : '') + '"><div class="l">' + t + '</div><div class="v">' + v + '</div><div class="s">' + s + '</div></div>';
const cur = () => Q.tab ? evs().find(p => p.id === Q.tab) : null, cnm = p => (p.br === '레세터' ? '레세터 ' : '') + p.ch, wait = p => X.pstat(p) === 'wait';
const tabs = () => { const c = cur(); return '<div class="tb62" role="tablist" aria-label="채널">' + [null].concat(evs()).map(p => { const o = p ? c === p : !c; return '<button type="button" role="tab" aria-selected="' + o + '" class="' + (o ? 'on' : '') + '" data-ct62="' + (p ? p.id : '') + '">' + (p ? '<i style="background:' + X.pcol(p) + '"></i>' + cnm(p) : '전체') + '</button>'; }).join('') + '</div>'; };
function kpis() {
  const l = list(), L = l.L, EV = evs(), C = EV.map(calc), q0 = L.reduce((a, r) => a + r.q0, 0), nw = L.reduce((a, r) => a + now(r), 0), dn = q0 - nw, st = EV.some(p => !wait(p));
  const G = EV.filter(p => p.goal), goal = G.reduce((a, p) => a + p.goal, 0), got = G.reduce((a, p) => a + (calc(p).ch || 0), 0);
  return '<div class="pk4 k3">' + K4('재고 감소량', nf(dn) + '<small>장</small>', '클리어런스 전체 재고 ' + nf(q0) + '장 중 <b>' + p1(pc(dn, q0)) + '</b>' + (l.gs ? ' · 목표 ' + l.gs + '%' : '') + ' · 남은 재고 ' + nf(nw) + '장' + (fresh() ? '' : '<br>새 현재고가 들어오면 계산돼요'), 1)
    + K4('클리어런스 상품 매출', st ? X.fm(C.reduce((a, c) => a + c.amt, 0)) : '—', st ? '전 채널 ' + nf(C.reduce((a, c) => a + c.q, 0)) + '장 판매' : '첫 행사가 시작되면 채워져요')
    + K4('목표 매출 달성률', goal ? p1(pc(got, goal)) : '—', goal ? '채널 매출 ' + X.fm(got) + ' / 목표 ' + X.fm(goal) + (G.length < EV.length ? ' · 목표 넣은 ' + G.length + '곳만' : '') : '채널별 목표 매출을 넣으면 보여요') + '</div>';
}
function kpiCh(p, c) {
  const w = wait(p);
  return K4('재고 감소량', w ? '—' : nf(c.q) + '<small>장</small>', '클리어런스 전체 재고 ' + nf(c.q0) + '장 ' + (w ? '기준' : '중 <b>' + p1(pc(c.q, c.q0)) + '</b>') + (p.gs ? ' · 목표 ' + p.gs + '% (' + nf(c.q0 * p.gs / 100) + '장)' : ''), 1)
    + K4('클리어런스 상품 매출', w ? '—' : X.fm(c.amt), w ? '행사가 시작되면 채워져요' : c.ch ? '채널 매출의 ' + p1(pc(c.amt, c.ch)) : '대상 상품만')
    + K4('채널 매출', w ? '—' : X.fm(c.ch || 0), '이 기간 전체 상품 · 목표 ' + (p.goal ? X.fm(p.goal) : '미정'))
    + K4('목표 매출 달성률', p.goal && !w ? p1(pc(c.ch || 0, p.goal)) : '—', p.goal ? (w ? '행사 시작 전' : (c.ch || 0) >= p.goal ? '목표를 넘겼어요' : '목표까지 ' + X.fm(p.goal - (c.ch || 0))) : '목표 매출을 넣으면 보여요');
}
const altT = x => X.ptime({ a: x.a, ta: x.ta, b: x.b, tb: x.tb });
const altBars = (p, px) => p.alt.map(q => { const x = px(X.pst(q)), w = Math.max(1.5, px(X.pen(q)) - x), t = '<em>' + q.k + '</em>' + altT(q); return '<span class="ab64" data-promo="' + p.id + '" style="left:' + x.toFixed(2) + '%;width:' + w.toFixed(2) + '%;--pc:' + X.pcol(p) + '" title="' + q.k + ' ' + altT(q) + (q.m ? ' · ' + q.m : '') + '">' + (w > 17 ? t : '') + '</span>' + (w > 17 ? '' : '<span class="bl62 al62" data-promo="' + p.id + '" style="' + (x + w < 78 ? 'left:' + (x + w).toFixed(2) + '%' : 'right:' + (100 - x).toFixed(2) + '%') + '">' + t + '</span>'); }).join('');
const altList = (p, ed) => '<div class="av64">' + p.alt.map((q, i) => '<div><em>' + q.k + '</em> ' + altT(q) + (q.m ? ' <span class="muted">' + q.m + '</span>' : '') + (ed && can() ? ' <button type="button" class="lk52" data-af64="' + p.id + '|' + i + '">이 안으로 확정</button>' : '') + '</div>').join('') + '</div>';
const per = (p, ed) => p.tbd && p.alt ? altList(p, ed) : '<div class="sm muted">' + X.ptime(p) + '</div>';
function tline() {
  const EV = evs().flatMap(p => p.tbd ? p.alt || [] : [p]); if (!EV.length) return ''; const a = X.addD(EV.reduce((m, p) => p.a < m ? p.a : m, EV[0].a), -1), b = X.addD(EV.reduce((m, p) => p.b > m ? p.b : m, EV[0].b), 1);
  const A = new Date(a + 'T00:00:00'), n = Math.round((new Date(b + 'T00:00:00') - A) / 864e5) + 1, px = t => Math.max(0, Math.min(100, (t - A) / 864e5 / n * 100)), tk = []; for (let i = 0, s = Math.max(3, Math.ceil(n / 8)); i < n; i += s) tk.push(X.addD(a, i)); const nw = T0() >= a && T0() <= b ? px(new Date()) : -1;
  return '<div class="gantt g16 g48 tl62">' + evs().map((p, i) => { const S = solo(p), x = px(X.pst(p)), w = Math.max(1.5, px(X.pen(p)) - x);
    return '<div class="gr"><div class="gl"><i style="background:' + X.pcol(p) + '"></i>' + (p.br === '레세터' ? '레세터 ' : '') + p.ch + '</div><div class="tr" style="height:' + (28 + (S.length ? 22 : 0)) + 'px">' + (nw >= 0 ? '<span class="nw' + (i ? '' : ' f') + '" style="left:' + nw.toFixed(2) + '%"></span>' : '')
      + (p.tbd && p.alt ? altBars(p, px) : p.tbd ? '<button type="button" class="td62" data-promo="' + p.id + '">' + X.ptime(p) + '</button>' : '<span class="gb gt48clr' + (X.pstat(p) === 'run' ? ' run' : X.pstat(p) === 'done' ? ' dn' : '') + '" data-promo="' + p.id + '" style="left:' + x.toFixed(2) + '%;width:' + w.toFixed(2) + '%;top:4px;height:20px;--pc:' + X.pcol(p) + '" title="' + p.ch + ' ' + p.t + ' · ' + X.ptime(p) + '"><b>' + (w > 15 ? X.ptime(p) : '') + '</b></span>' + (w > 15 ? '' : '<span class="bl62" data-promo="' + p.id + '" style="' + (x + w < 78 ? 'left:' + (x + w).toFixed(2) + '%' : 'right:' + (100 - x).toFixed(2) + '%') + '">' + X.ptime(p) + '</span>'))
      + S.map(q => { const s0 = Math.max(x, px(X.pst(q))), s1 = Math.min(x + w, px(X.pen(q))); return '<span class="so62" data-promo="' + q.id + '" style="left:' + s0.toFixed(2) + '%;min-width:' + Math.max(1.5, s1 - s0).toFixed(2) + '%" title="' + X.ptime(q) + '">' + X.ptag(q, 1) + X.ptit(q) + '</span>'; }).join('') + '</div></div>'; }).join('')
    + '<div class="ax"><div></div><div>' + tk.map(t => '<span style="left:' + px(new Date(t + 'T00:00:00')).toFixed(2) + '%">' + X.md(t) + '</span>').join('') + '</div></div></div>';
}
const soloList = (p, S) => S.map(q => '<button type="button" class="lk52" data-promo="' + q.id + '">' + X.ptit(q) + '</button><div class="sm muted">' + (X.PTY[X.ptyp(q)] || '') + ' · ' + X.ptime(q) + '</div>').join('') + (can() && !p.tbd ? '<button type="button" class="lk52 ad62" data-so62="' + p.id + '">+ 단독 행사 추가</button>' : S.length ? '' : '<span class="muted">없음</span>');
const foot = () => '<div class="sm muted nt62">채널 매출 = 그 기간 채널 전체 실결제 · 클리어런스 상품 매출 = 그중 클리어런스 대상 상품만 · 둘 다 취소 차감, 반품 미차감' + (thru() ? ' · 판매 ' + X.md(thru()) + ' 마감까지' : '') + '. 오전에 끝나는 행사는 마지막 날을 빼요.</div>';
function chTable() {
  return '<div class="tblw"><table class="ct62"><tr><th>채널 · 기간</th><th>상태</th><th class="r">클리어런스 상품 매출</th><th class="r">채널 매출 / 목표</th><th class="r">재고 감소</th><th>기간 중 따로 들어가는 행사</th></tr>' + evs().map(p => { const c = calc(p), s = X.pstatTxt(p), w = wait(p), sr = pc(c.q, c.q0);
    return '<tr data-ct62="' + p.id + '"><td><span class="chd"><i style="background:' + X.pcol(p) + '"></i><button type="button" class="pn62" data-ct62="' + p.id + '">' + cnm(p) + '</button></span>' + per(p) + (p.items && p.items.length ? '<div class="sm muted">대상 ' + c.L.length + '개 따로 고름</div>' : '') + mkSum(p) + '</td><td><span class="pill ' + s[1] + '">' + s[0] + '</span></td>'
      + '<td class="r" data-l="클리어런스 상품 매출">' + (w ? '—' : X.fm(c.amt)) + '</td>'
      + '<td class="r" data-l="채널 매출 / 목표">' + (w ? '—' : X.fm(c.ch || 0)) + ' <span class="muted">/ ' + (p.goal ? X.fm(p.goal) : '미정') + '</span>' + (p.goal && !w ? '<div class="sm"><b>' + p1(pc(c.ch || 0, p.goal)) + '</b> 달성</div>' + bar(pc(c.ch || 0, p.goal), X.pcol(p)) : '') + '</td>'
      + '<td class="r" data-l="재고 감소">' + (w ? '—' : nf(c.q) + '장') + (w && !p.gs ? '' : '<div class="sm muted">' + (w ? '' : '전체의 ' + p1(sr)) + (p.gs ? (w ? '' : ' · ') + '목표 ' + p.gs + '%' : '') + '</div>' + bar(w ? 0 : sr, X.pcol(p), p.gs)) + '</td>'
      + '<td data-l="따로 들어가는 행사">' + soloList(p, solo(p)) + '</td></tr>'; }).join('') + '</table></div>' + foot();
}
function dayTable(p, c) {
  let cum = 0;
  return c.days.length ? '<div class="tblw"><table class="stbl"><tr><th>날짜</th><th class="r">재고 감소</th><th class="r">누적 소진율</th><th class="r">클리어런스 상품 매출</th><th class="r">채널 매출</th></tr>' + c.days.map(d => { cum += d.q; return '<tr><td>' + X.md(d.d) + ' (' + X.wdOf(d.d) + ')</td><td class="r">' + nf(d.q) + '장</td><td class="r">' + p1(pc(cum, c.q0)) + '</td><td class="r">' + nf(d.a) + '</td><td class="r">' + (d.t == null ? '—' : nf(d.t)) + '</td></tr>'; }).join('') + '<tr class="tot"><td>합계</td><td class="r">' + nf(c.q) + '장</td><td class="r">' + p1(pc(c.q, c.q0)) + '</td><td class="r">' + nf(c.amt) + '</td><td class="r">' + nf(c.ch) + '</td></tr></table></div>'
    : '<div class="pempty"><b>' + (p.tbd ? p.alt ? '기간을 확정하면 자동으로 채워져요' : '날짜가 정해지면 자동으로 채워져요' : wait(p) ? '행사 시작 전' : '아직 판매 업데이트 전') + '</b>판매 업데이트 때마다 하루 단위로 쌓여요.</div>';
}
function chItems(p, c) {
  const R = c.L.map(r => ({ r, n: now(r), b: c.by[ik(r)] || { q: 0, a: 0 } })).sort((x, y) => y.b.q - x.b.q || y.n - x.n), V = Q.all ? R : R.slice(0, 15), w = wait(p);
  return '<div class="tblw"><table class="it62 ic62"><tr><th>상품</th><th class="r">기준 재고</th><th class="r">지금 재고</th><th class="r">이 채널 판매</th><th>기준 재고 대비</th><th class="r">매출</th></tr>' + V.map(x => '<tr><td><button type="button" class="pn62" data-prod="' + E(x.r.n) + '">' + x.r.n + '</button>' + (x.r.c ? ' <span class="cc62">' + x.r.c + '만</span>' : '') + (x.r.s ? ' <span class="sc62 s' + SEA.indexOf(x.r.s) + '">' + x.r.s + '</span>' : '') + '</td><td class="r" data-l="기준">' + nf(x.r.q0) + '</td><td class="r" data-l="지금">' + nf(x.n) + '</td><td class="r" data-l="이 채널 판매">' + (w ? '—' : nf(x.b.q) + '장') + '</td><td data-l="기준 재고 대비"><span class="sr62">' + (w ? '—' : p1(pc(x.b.q, x.r.q0))) + '</span>' + (w ? '' : bar(pc(x.b.q, x.r.q0), X.pcol(p))) + '</td><td class="r" data-l="매출">' + (x.b.a ? nf(x.b.a) : '—') + '</td></tr>').join('') + '</table></div>'
    + (R.length > 15 ? '<button type="button" class="lk52" data-al62>' + (Q.all ? '접기' : '나머지 ' + (R.length - 15) + '개 더 보기') + '</button>' : '');
}
function chPage(p) {
  const c = calc(p), s = X.pstatTxt(p);
  return '<div class="c m62 hd62"><div><span class="chd"><i style="background:' + X.pcol(p) + '"></i><b>' + cnm(p) + ' · ' + X.ptit(p) + '</b></span> <span class="pill ' + s[1] + '">' + s[0] + '</span>' + per(p, 1) + (p.note ? '<div class="sm muted">' + p.note + '</div>' : '') + mkSum(p) + '</div><div class="so63"><span class="sm muted">기간 중 따로 들어가는 행사</span>' + soloList(p, solo(p)) + '</div><button type="button" class="btn" data-promo="' + p.id + '">' + (can() ? '목표·기간 수정, 마케팅 준비' : '행사 상세') + '</button></div>'
    + '<div class="pk4">' + kpiCh(p, c) + '</div>'
    + '<div class="c m62"><div class="ch"><h2>일별 현황</h2></div>' + dayTable(p, c) + foot() + '</div>'
    + '<div class="c m62"><div class="ch"><h2>상품별 소진</h2><span class="sm muted">이 채널에서 많이 팔린 순</span></div>' + chItems(p, c) + '</div>';
}
function itTable() {
  const l = list(), EV = evs(), C = EV.map(p => [p, calc(p)]), R = l.L.filter(r => !Q.sea || r.s === Q.sea).map(r => { const n = now(r), by = C.map(([p, c]) => [p, c.by[ik(r)]]).filter(x => x[1] && x[1].q); return { r, n, by, q: by.reduce((a, x) => a + x[1].q, 0), a: by.reduce((a, x) => a + x[1].a, 0) }; }).sort((x, y) => y.n * y.r.p - x.n * x.r.p), V = Q.all ? R : R.slice(0, 15);
  const cnt = s => l.L.filter(r => !s || r.s === s).length, sm = k => R.reduce((a, x) => a + k(x), 0), q0 = sm(x => x.r.q0), nw = sm(x => x.n);
  return '<div class="seg52 se62">' + [['', '전체']].concat(SEA.map(s => [s, s])).map(([v, t]) => '<button type="button" data-se62="' + v + '" class="' + (Q.sea === v ? 'on' : '') + '" aria-pressed="' + (Q.sea === v) + '">' + t + ' ' + cnt(v) + '</button>').join('') + '</div>'
    + '<div class="tblw"><table class="it62"><tr><th>상품</th><th class="r">기준 재고</th><th class="r">지금 재고</th><th class="r">감소</th><th>소진율</th><th class="r">클리어런스 판매</th><th class="r">클리어런스 매출</th></tr><tr class="tot"><td>합계 ' + R.length + '개</td><td class="r" data-l="기준">' + nf(q0) + '</td><td class="r" data-l="지금">' + nf(nw) + '</td><td class="r" data-l="감소">' + nf(q0 - nw) + '</td><td data-l="소진율"><b>' + p1(pc(q0 - nw, q0)) + '</b></td><td class="r" data-l="판매">' + nf(sm(x => x.q)) + '</td><td class="r" data-l="매출">' + nf(sm(x => x.a)) + '</td></tr>'
    + V.map(x => { const d = x.r.q0 - x.n; return '<tr><td><button type="button" class="pn62" data-prod="' + E(x.r.n) + '">' + x.r.n + '</button>' + (x.r.c ? ' <span class="cc62">' + x.r.c + '만</span>' : '') + ' <span class="sc62 s' + SEA.indexOf(x.r.s) + '">' + x.r.s + '</span></td><td class="r" data-l="기준">' + nf(x.r.q0) + '</td><td class="r" data-l="지금">' + nf(x.n) + '</td><td class="r" data-l="감소">' + (d < 0 ? '+' + nf(-d) : nf(d)) + '</td><td data-l="소진율"><span class="sr62">' + p1(Math.max(0, pc(d, x.r.q0))) + '</span>' + bar(pc(d, x.r.q0)) + '</td><td class="r" data-l="판매">' + (x.q ? nf(x.q) + '장<div class="sm muted">' + x.by.map(([p, b]) => p.ch + ' ' + b.q).join(' · ') + '</div>' : '—') + '</td><td class="r" data-l="매출">' + (x.a ? nf(x.a) : '—') + '</td></tr>'; }).join('') + '</table></div>'
    + (R.length > 15 ? '<button type="button" class="lk52" data-al62>' + (Q.all ? '접기' : '나머지 ' + (R.length - 15) + '개 더 보기') + '</button>' : '');
}
function body() {
  if (Q.err && !list().L.length) return '<div class="c"><div class="pempty"><b>' + Q.err + '</b></div></div>'; const l = list(), s = X.DATA.stock;
  if (!l.L.length || !Q.col || !s) return '<div class="c"><div class="sm muted">' + (Q.err || '재고와 판매를 불러오는 중…') + '</div></div>';
  const cp = cur(); if (cp) return tabs() + chPage(cp);
  return tabs() + kpis() + '<div class="c m62"><div class="ch"><h2>채널별 일정과 현황</h2></div>' + tline() + chTable() + '</div>'
    + '<div class="c m62"><div class="ch" style="flex-wrap:wrap;gap:8px"><h2>상품별 소진</h2><span class="sm muted">남은 재고 금액(정상가) 큰 순</span>' + (can() ? '<button type="button" class="btn" style="margin-left:auto" data-li62>대상 리스트 수정</button>' : '') + '</div>' + itTable()
    + '<div class="sm muted nt62">기준 재고 = ' + l.at + ' 이지어드민 가용 · 지금 재고 = ' + (fresh() ? s.asof + ' 가용' : '기준 재고 그대로(그룹웨어 현재고가 ' + s.asof + ' 것이라 아직 못 셈)') + '. 감소에는 클리어런스 밖에서 팔린 것도 들어가고, 클리어런스 판매는 위 채널·기간 안에서 팔린 것만 세요.' + (Q.raw ? ' 리스트 마지막 수정 ' + stamp(Q.raw) + '.' : '') + '</div></div>';
}
function page() {
  return X.ph({ crumb: X.crumbOf('promo'), title: '프로모션 캘린더', desc: '채널별 클리어런스 일정, 목표 매출 달성률, 재고 감소량. 전체 행사 캘린더에는 안 보이고 여기서만 봐요.', act: (can() ? '<button type="button" class="btn pri" data-nc62>' + X.ic('plus') + '클리어런스 추가</button>' : '') + '<a class="btn" href="#calendar">' + X.ic('calendar') + '캘린더·일정</a>' })
    + seg() + '<div id="cv62">' + body() + '</div></div>';
}
const r0 = X.R.promo; X.R.promo = function () { if (on()) return page(); return r0.apply(this, arguments).replace('<div class="c pf47', seg() + '<div class="c pf47'); }; X.R.promo_c = X.R.promo;
const a0 = X.A.promo; X.A.promo = function () { if (on()) { loadCol(); X.LOAD.then(re); return; } a0.apply(this, arguments); X.PROMO.forEach(p => { const td = $('tr.prow[data-promo="' + p.id + '"] td:nth-child(2)'); if (td && !td.querySelector('.mk62')) td.insertAdjacentHTML('beforeend', mkSum(p)); }); }; X.A.promo_c = X.A.promo;
function re() { const v = $('#cv62'); if (v && on() && X.cur && X.cur.id === 'promo') v.innerHTML = body(); const d = $('#pdr'); if (d && d.classList.contains('on') && (X.CLR || []).some(p => p.id === d.dataset.pid) && d.querySelector('[data-wait62]')) X.openPromo(d.dataset.pid); }

// ---------- 행사 서랍: 클리어런스 요약 · 마케팅 준비 탭
function drawer(p) {
  if (!Q.col || !X.DATA.stock || !list().L.length) { loadCol(); X.LOAD.then(re); return '<div class="sm muted" data-wait62>불러오는 중…</div>'; }
  const c = calc(p), S = solo(p);
  return '<div class="pk4 p62">' + kpiCh(p, c) + '</div>'
    + '<dl class="dtl"><dt>기간</dt><dd>' + (p.tbd && p.alt ? altList(p, 1) : X.ptime(p)) + '</dd><dt>대상 상품</dt><dd>' + (p.items && p.items.length ? p.items.length + '개 — ' + p.items.join(' · ') : '공통 리스트 ' + c.L.length + '개') + '</dd>' + (S.length ? '<dt>기간 중 단독</dt><dd>' + S.map(q => X.ptx ? X.ptx(q) : X.ptit(q) + ' ' + X.ptime(q)).join('<br>') + '</dd>' : '') + (p.note ? '<dt>메모</dt><dd>' + p.note + '</dd>' : '') + '</dl>'
    + '<h4 class="ph4">일별 현황</h4>' + dayTable(p, c);
}
X.c62 = {
  K: id => id === LID ? K : null,
  body(p, h, tab) {
    if (isC(p)) { h = h.replace(/<button data-ptab="(prep|res)"[^>]*>[\s\S]*?<\/button>/g, ''); if (tab !== 'mkt' && tab !== 'sale' && tab !== 'log') h = h.slice(0, h.indexOf('<div class="psec2">')) + '<div class="psec2">' + drawer(p) + '</div>'; }
    const M = p.mkt || [], n = M.filter(m => m.ok).length, b = '<button data-ptab="mkt" class="' + (tab === 'mkt' ? 'on' : '') + '">마케팅 준비' + (M.length ? ' ' + n + '/' + M.length : '') + '</button>';
    if (tab === 'mkt') { h = h.replace(/(<button data-ptab="sum" class=")on"/, '$1"'); h = h.slice(0, h.indexOf('<div class="psec2">')) + '<div class="psec2">' + mkBody(p) + '</div>'; }
    const i = h.indexOf('<button data-ptab="log"'); return i < 0 ? h : h.slice(0, i) + b + h.slice(i);
  }
};

// ---------- 마케팅 준비
const QK = ['기획전 배너·썸네일', '인스타그램 피드·스토리', '메타 광고 소재', '앱푸시·알림톡', '인플루언서 협찬'];
const late = m => !m.ok && m.d && m.d < T0(), dd = m => m.d ? X.md(m.d) + ' (' + X.wdOf(m.d) + ')' : '';
const ord = M => M.slice().sort((a, b) => (a.ok ? 1 : 0) - (b.ok ? 1 : 0) || ((a.d || '9') < (b.d || '9') ? -1 : (a.d || '9') > (b.d || '9') ? 1 : 0));
function mkSum(p) { const M = p.mkt || []; if (!M.length) return ''; const n = M.filter(m => m.ok).length, x = ord(M)[0], lt = M.filter(late).length; return '<div class="mk62' + (lt ? ' lt' : '') + '">마케팅 준비 ' + n + '/' + M.length + (lt ? ' · 마감 지남 ' + lt : x && !x.ok && x.d ? ' · 다음 ' + X.md(x.d) + ' ' + x.t : '') + '</div>'; }
function mkBody(p) {
  const M = ord(p.mkt || []), ed = can();
  return (M.length ? '<div class="ml62">' + M.map(m => '<div class="mr62' + (m.ok ? ' ok' : '') + '"><label><input type="checkbox" data-mc62="' + m.i + '"' + (m.ok ? ' checked' : '') + (ed ? '' : ' disabled') + ' aria-label="' + m.t + ' 완료"><b>' + m.t + '</b></label><div class="sm muted">' + [m.w && '담당 ' + m.w, m.d && '<span class="' + (late(m) ? 'lt62' : '') + '">' + dd(m) + '까지' + (late(m) ? ' · 지남' : '') + '</span>', m.ok && m.u && m.u + ' 완료 체크'].filter(Boolean).join(' · ') + '</div>' + (m.m ? '<div class="mm62">' + lnk(m.m) + '</div>' : '') + (ed ? '<div class="ma62"><button type="button" class="lk52" data-me62="' + m.i + '">수정</button><button type="button" class="lk52" data-mx62="' + m.i + '">빼기</button></div>' : '') + '</div>').join('') + '</div>' : '<div class="pempty"><b>아직 적은 준비사항이 없어요</b>' + (ed ? '배너, 광고 소재, 업로드 일정처럼 챙길 일을 아래에 적어 주세요.' : 'MD팀이 적으면 여기에 보여요.') + '</div>') + (ed ? '<div class="mf62 f52 f50" id="mf62">' + mkForm(null) + '</div>' : '');
}
const lnk = s => s.replace(/https?:\/\/[^\s＜＞”]+/g, u => '<a href="' + u + '" target="_blank" rel="noopener">' + (u.length > 46 ? u.slice(0, 44) + '…' : u) + '</a>');
function mkForm(m) { return '<b class="h57">' + (m ? '준비사항 수정' : '준비사항 추가') + '</b>' + (m ? '' : '<div class="qk62">' + QK.map(t => '<button type="button" data-mq62="' + t + '">' + t + '</button>').join('') + '</div>') + '<label for="mt62">할 일</label><input type="text" id="mt62" maxlength="120" value="' + (m ? m.t : '') + '" placeholder="예: 메인 배너 시안 전달"><div class="g2"><div><label for="mw62">담당</label><input type="text" id="mw62" maxlength="30" value="' + (m ? m.w : '') + '" placeholder="이름이나 팀"></div><div><label for="md62">마감일</label><input type="date" id="md62" value="' + (m ? m.d : '') + '"></div></div><label for="mm62">메모·링크</label><input type="text" id="mm62" maxlength="300" value="' + (m ? m.m : '') + '" placeholder="시안 링크, 사이즈 등"><div class="err" id="mr62" role="alert"></div><div class="act52"><button type="button" class="btn pri" data-ms62="' + (m ? m.i : '') + '">' + (m ? '수정 저장' : '추가') + '</button>' + (m ? '<button type="button" class="btn" data-mn62>취소</button>' : '') + '</div>'; }
const curP = () => { const d = $('#pdr'); return d && X.ALLP && X.ALLP.find(p => p.id === d.dataset.pid) || (d && (X.PROMO.concat(X.CLR || [])).find(p => p.id === d.dataset.pid)); };
async function mkSave(fn, line, btn) { const p = curP(); if (!p) return; if (btn) btn.disabled = true; try { await save(p.id, c => ({ next: { ...c, mkt: fn(c.mkt || []) }, lines: ['마케팅 준비 — ' + line] })); } catch (e) { toast(errTxt(e)); const r = $('#mr62'); if (r) r.textContent = errTxt(e); if (btn) { btn.disabled = false; if (btn.type === 'checkbox') btn.checked = !btn.checked; } } }

// ---------- 대상 리스트 수정
function formList() {
  const o = list(), snap = J(Q.doc); let L = o.L.map(r => ({ ...r }));
  const D = dr_('클리어런스 대상 리스트', Q.raw ? '마지막 수정 ' + stamp(Q.raw) : '12/17에 고른 ' + o.L.length + '개', '<label for="lg62">전체 목표 소진율 % <span class="muted" style="font-weight:400">기준 재고 중 몇 %를 털지</span></label><input type="text" id="lg62" inputmode="decimal" value="' + (o.gs || '') + '" placeholder="예: 50 (모르면 비워 두기)"><label for="ln62">상품 추가</label><div class="add52"><input type="text" id="ln62" list="nm52" placeholder="상품명 — 한 컬러만이면 상품명_PINK"><button type="button" class="btn" id="la62">넣기</button></div><div class="hint52" id="lh62">넣는 순간의 가용재고가 기준 재고로 들어가요.</div><div id="lr62"></div><div class="err" id="le62" role="alert"></div><div class="act52"><button type="button" class="btn pri" id="ls62">저장</button><button type="button" class="btn" id="lc62">취소</button></div><div class="lg54"><b>수정 기록</b><div data-logid="' + LID + '"></div></div>', true);
  dlist('로브로브'); if (Q.doc) drawLog(LID, D.querySelector('[data-logid]')); else D.querySelector('.lg54').remove();
  const draw = () => { $('#lr62').innerHTML = '<div class="sm muted" style="margin:14px 0 6px">' + L.length + '개 · 기준 재고 ' + nf(L.reduce((a, r) => a + (+r.q0 || 0), 0)) + '장</div>' + L.map((r, i) => '<div class="lr62"><b>' + E(ilab(r)) + '</b><select data-ls="' + i + '" aria-label="시즌">' + opts(SEA, r.s) + '</select><input type="text" inputmode="numeric" data-lq="' + i + '" value="' + r.q0 + '" aria-label="기준 재고"><button type="button" data-lx="' + i + '" aria-label="' + E(ilab(r)) + ' 빼기">✕</button></div>').join(''); };
  const add = () => { const v = $('#ln62').value.trim(), h = $('#lh62'); if (!v) return; const m = match(v, '로브로브'); if (!m.ok) { h.textContent = '재고에 없는 이름이에요.' + (m.sug ? ' 혹시 ' + m.sug + '?' : ''); return; } const p = X.DATA.stock.P[m.n], c = m.c ? ((p.o || []).find(x => ck(x.c) === ck(m.c)) || {}).c : ''; if (m.c && !c) { h.textContent = m.n + '에 ' + m.c + ' 컬러가 없어요.'; return; } const r = { n: m.n, c: c || '', s: /FW/.test(p.tag || '') ? 'FW' : '봄', q0: 0, p: 0 }; if (L.some(x => nk(x.n) === nk(r.n) && (!x.c || !r.c || ck(x.c) === ck(r.c)))) { h.textContent = '이미 리스트에 있어요.'; return; } r.q0 = avOf(r) || 0; L.unshift(r); $('#ln62').value = ''; h.textContent = ilab(r) + ' · 기준 재고 ' + r.q0 + '장으로 넣었어요.'; draw(); price(r); };
  const price = r => fetch('price.json').then(x => x.json()).then(j => { const q = (j.P || []).find(x => nk(x.n) === nk(r.n)); if (q && q.o) r.p = q.o; }).catch(() => {});
  draw(); $('#la62').onclick = add; $('#ln62').onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); add(); } }; $('#lc62').onclick = () => D.classList.remove('on');
  D.onchange = e => { const t = e.target; if (t.dataset.ls) L[+t.dataset.ls].s = t.value; if (t.dataset.lq) { L[+t.dataset.lq].q0 = Math.max(0, parseInt(t.value.replace(/\D/g, '') || 0, 10)); draw(); } };
  D.onclick = e => { const b = e.target.closest('[data-lx]'); if (b) { L.splice(+b.dataset.lx, 1); draw(); } };
  $('#ls62').onclick = async () => { const er = m => { $('#le62').textContent = m; }, gs = Number($('#lg62').value.replace(/[%\s]/g, '')); if (!(gs >= 0 && gs <= 100)) return er('목표 소진율은 0~100 사이 숫자로 적어 주세요.'); if (!L.length) return er('상품을 하나 이상 남겨 주세요.');
    const n = nList({ ...o, gs, L }), A = new Map(o.L.map(r => [ik(r), r])), B = new Map(n.L.map(r => [ik(r), r])), ln = []; if (o.gs !== n.gs) ln.push('전체 목표 소진율 ' + (o.gs || 0) + '% → ' + n.gs + '%'); n.L.forEach(r => { const x = A.get(ik(r)); if (!x) ln.push('추가 — ' + ilab(r) + ' ' + r.q0 + '장'); else if (x.q0 !== r.q0 || x.s !== r.s) ln.push(ilab(r) + ' — ' + (x.q0 !== r.q0 ? '기준 재고 ' + x.q0 + ' → ' + r.q0 : '') + (x.s !== r.s ? ' 시즌 ' + x.s + ' → ' + r.s : '')); }); o.L.forEach(r => { if (!B.has(ik(r))) ln.push('뺌 — ' + ilab(r)); }); if (!ln.length) return er('바뀐 게 없어요.');
    const b = $('#ls62'); b.disabled = true; er('저장 중…'); try { await save(LID, c => { if (J(c) !== snap) throw new Conf('그사이 다른 사람이 리스트를 바꿨어요. 창을 닫고 다시 열어서 고쳐 주세요.'); return { next: n, lines: ln }; }, K); D.classList.remove('on'); toast('대상 리스트를 고쳤어요'); } catch (e) { er(errTxt(e)); b.disabled = false; } };
}

document.addEventListener('click', e => {
  const t = s => e.target.closest(s); let b;
  if ((b = t('[data-vw62]'))) return setView(b.dataset.vw62 === 'clr');
  if ((b = t('[data-af64]'))) { e.stopPropagation(); e.preventDefault(); const [id, i] = b.dataset.af64.split('|'), p = (X.CLR || []).find(x => x.id === id), q = p && p.alt && p.alt[+i]; if (!q) return; if (!b.dataset.ok) { b.dataset.ok = 1; b.textContent = '한 번 더 누르면 확정돼요'; return; } b.disabled = true; const sn = J(p.alt);
    return void save(id, c => { if (J(c.alt || []) !== sn) throw new Conf('그사이 다른 사람이 후보 기간을 바꿨어요. 새로고침하고 다시 봐 주세요.'); return { next: { ...c, a: q.a, ta: q.ta, b: q.b, tb: q.tb, tbd: false, alt: [], note: [c.note === 'A안·B안 중 결정 전' ? '' : c.note, q.m].filter(Boolean).join(' · ') }, lines: ['기간 확정 — ' + q.k + ' ' + altT(q)] }; }).then(() => toast(q.k + '으로 확정했어요'), er => { toast(errTxt(er)); b.disabled = false; }); }
  if ((b = t('[data-ct62]')) && !t('[data-promo],[data-so62]')) { Q.tab = b.dataset.ct62; Q.all = false; re(); const g = $('#page'); if (g) g.scrollTop = 0; const n = document.querySelector('.tb62 .on'); if (n) { n.focus({ preventScroll: true }); n.scrollIntoView({ inline: 'nearest', block: 'nearest' }); } return; }
  if ((b = t('[data-so62]'))) { e.stopPropagation(); e.preventDefault(); const p = (X.CLR || []).find(x => x.id === b.dataset.so62); return formEvent(null, { br: p.br, ch: p.ch, typ: 'excl', a: p.a, ta: p.ta, b: p.b, tb: p.tb }); }
  if (t('[data-nc62]')) return formEvent(null, { typ: 'clr', t: '클리어런스' });
  if (t('[data-li62]')) return formList();
  if ((b = t('[data-se62]'))) { Q.sea = b.dataset.se62; return re(); } if (t('[data-al62]')) { Q.all = !Q.all; return re(); }
  if ((b = t('[data-mq62]'))) { $('#mt62').value = b.dataset.mq62; $('#mw62').focus(); return; }
  if ((b = t('[data-me62]'))) { const m = (curP().mkt || []).find(x => x.i === b.dataset.me62), f = $('#mf62'); if (m && f) { f.innerHTML = mkForm(m); f.scrollIntoView({ block: 'nearest' }); $('#mt62').focus(); } return; }
  if (t('[data-mn62]')) { $('#mf62').innerHTML = mkForm(null); return; }
  if ((b = t('[data-mx62]'))) { if (!b.dataset.ok) { b.dataset.ok = 1; b.textContent = '한 번 더 누르면 빠져요'; return; } const i = b.dataset.mx62, m = (curP().mkt || []).find(x => x.i === i); return mkSave(M => M.filter(x => x.i !== i), '뺌: ' + (m ? m.t : ''), b); }
  if ((b = t('[data-ms62]'))) { const i = b.dataset.ms62, v = { t: $('#mt62').value.trim(), w: $('#mw62').value.trim(), d: $('#md62').value, m: $('#mm62').value.trim() }; if (!v.t) { $('#mr62').textContent = '할 일을 적어 주세요.'; return; }
    return mkSave(M => i ? M.map(x => x.i === i ? { ...x, ...v } : x) : M.concat([{ i: 'm' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), ...v, ok: false }]), (i ? '고침: ' : '추가: ') + v.t, b); }
}, true);
document.addEventListener('change', e => { const b = e.target.closest('[data-mc62]'); if (!b) return; const i = b.dataset.mc62, ok = b.checked, m = (curP().mkt || []).find(x => x.i === i); mkSave(M => M.map(x => x.i === i ? { ...x, ok, u: ok ? F.nameOf(me()) : '' } : x), (ok ? '완료: ' : '완료 취소: ') + (m ? m.t : ''), b); });

const css = document.createElement('style'); css.id = 'v62'; css.textContent = `
.vw62{display:inline-flex;gap:4px;padding:4px;border-radius:999px;background:rgba(17,17,17,.06);margin-bottom:14px}.vw62 button{font:inherit;font-size:13px;font-weight:600;padding:7px 16px;border-radius:999px;color:var(--ink2);background:transparent}.vw62 button.on{background:#fff;color:#111;box-shadow:0 1px 3px rgba(17,17,17,.12)}.vw62 small{font-size:11px;opacity:.6}
.vw62 button:focus-visible,.se62 button:focus-visible,.pn62:focus-visible,.qk62 button:focus-visible{outline:2px solid #2563EB;outline-offset:1px}
.al64{display:grid;grid-template-columns:34px minmax(0,1fr) 34px;gap:6px;align-items:center;margin-bottom:14px}.al64>b{font-size:13px;font-weight:600}.al64>button{grid-column:3;grid-row:1;height:34px;color:var(--ink3)}.al64>.dt52,.al64 .am64{grid-column:2}.f52 .g2[hidden],#alw64[hidden]{display:none}.ab64{position:absolute;top:4px;height:20px;border-radius:7px;border:1.5px dashed var(--pc);background:color-mix(in srgb,var(--pc) 16%,transparent);display:inline-flex;align-items:center;padding:0 7px;font-size:10.5px;white-space:nowrap;overflow:hidden;cursor:pointer;color:var(--ink);box-sizing:border-box}.ab64 em,.al62 em,.av64 em{font-style:normal;font-weight:700;margin-right:5px}.av64{display:grid;gap:3px;font-size:12px;line-height:1.55;margin-top:3px;color:var(--ink2)}.av64 em{color:var(--ink)}.hd62 .av64{font-size:13px;gap:6px;margin-top:6px}.hd62>div:first-child{max-width:min(560px,100%)}.tb62{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:14px}.tb62 button{display:inline-flex;align-items:center;gap:7px;font:inherit;font-size:13px;font-weight:500;padding:8px 15px;border-radius:999px;border:1px solid var(--line-2);color:var(--ink2);background:transparent;white-space:nowrap}.tb62 i{width:8px;height:8px;border-radius:50%}.tb62 button:hover{color:var(--ink)}.tb62 button.on{background:#111;border-color:#111;color:#fff}.tb62 button.on i{box-shadow:0 0 0 1.5px #fff}.tb62 button:focus-visible{outline:2px solid #2563EB;outline-offset:1px}html.dark .tb62 button.on{background:#ECECEA;border-color:#ECECEA;color:#111}
.pk4.k3{grid-template-columns:repeat(3,minmax(0,1fr))}.pk4.p62{grid-template-columns:repeat(2,minmax(0,1fr))}.hd62{display:flex;flex-wrap:wrap;gap:14px 32px;align-items:flex-start}.hd62>.btn{margin-left:auto}.hd62 .chd b{font-size:15px;font-weight:600}.so63{display:flex;flex-direction:column;align-items:flex-start;gap:2px}
#cv62 .m62{margin-bottom:16px}#cv62 .pk4 .s b{font-weight:600}.nt62{margin-top:12px;line-height:1.7}
.tl62{margin:4px 0 18px}.tl62 .gb b{font-weight:500}.td62{position:absolute;inset:4px auto 4px 4px;font:inherit;font-size:11px;padding:0 10px;border-radius:7px;border:1px dashed var(--line-2);color:var(--ink2);background:transparent}.bl62{position:absolute;top:4px;height:20px;display:inline-flex;align-items:center;padding:0 6px;font-size:10.5px;white-space:nowrap;cursor:pointer}.so62{position:absolute;top:27px;height:18px;display:inline-flex;align-items:center;font-size:10.5px;white-space:nowrap;border-left:2px solid #B5401C;padding-left:4px;cursor:pointer;z-index:1}
.ct62,.it62{width:100%;border-collapse:collapse;font-size:13px}.ct62 th,.it62 th{font-size:11.5px;font-weight:500;color:var(--ink3);text-align:left;padding:8px 10px;border-bottom:1px solid var(--line)}.ct62 td,.it62 td{padding:11px 10px;border-bottom:1px solid var(--line);vertical-align:top}.ct62 .r,.it62 .r{text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums}.ct62 tr[data-ct62]{cursor:pointer}.ct62 tr[data-ct62]:hover td{background:rgba(17,17,17,.025)}.ct62 .chd b{font-weight:600}.ct62 .ad62{font-weight:500;color:var(--ink2)}.it62 .tot td{font-weight:600;background:rgba(17,17,17,.035)}
.pb62{position:relative;display:block;height:5px;min-width:70px;border-radius:999px;background:rgba(17,17,17,.08);margin-top:6px}.pb62 i{display:block;height:100%;border-radius:999px}.pb62 u{position:absolute;top:-3px;width:2px;height:11px;background:var(--ink);border-radius:1px}
.pn62{font:inherit;font-weight:500;color:var(--ink);background:none;border:0;padding:0;text-align:left;cursor:pointer}.pn62:hover{text-decoration:underline;text-underline-offset:3px}.sc62,.cc62{font-size:10.5px;font-weight:600;border-radius:5px;padding:1px 6px;white-space:nowrap}.cc62{background:rgba(17,17,17,.07);color:var(--ink2)}.sc62.s0{background:rgba(37,99,235,.1);color:#1E4FB8}.sc62.s1{background:rgba(22,130,80,.12);color:#17663F}.sc62.s2{background:rgba(180,110,0,.13);color:#8A5200}.sr62{font-variant-numeric:tabular-nums}.se62{margin-bottom:10px}
.mk62{font-size:11.5px;margin-top:4px;color:var(--ink2)}.mk62.lt,.lt62{color:#B42318;font-weight:600}
.ml62{border-top:1px solid var(--line)}.mr62{position:relative;padding:12px 92px 12px 0;border-bottom:1px solid var(--line)}.mr62 label{display:flex;gap:10px;align-items:flex-start;font-size:14px;cursor:pointer}.mr62 label b{font-weight:500}.mr62 input{width:18px;height:18px;margin:1px 0 0;flex:none;accent-color:#111}.mr62 .sm,.mm62{margin:3px 0 0 28px}.mm62{font-size:12.5px;line-height:1.5;overflow-wrap:anywhere}.mm62 a{color:inherit;text-decoration:underline}.mr62.ok label b{text-decoration:line-through;color:var(--ink3)}.ma62{position:absolute;right:0;top:9px;display:flex;gap:10px}.mf62{margin-top:20px;padding-bottom:0!important}.qk62{display:flex;flex-wrap:wrap;gap:6px;margin:10px 0 2px}.qk62 button{font:inherit;font-size:12px;padding:6px 11px;border-radius:999px;background:rgba(17,17,17,.05);color:var(--ink)}
.lr62{display:grid;grid-template-columns:minmax(0,1fr) 84px 84px 32px;gap:8px;align-items:center;padding:7px 0;border-top:1px solid var(--line);font-size:13px}.lr62 b{font-weight:500}.lr62 input{text-align:right}.lr62 input,.lr62 select{padding:6px 8px!important}.lr62 button{width:32px;height:32px;border-radius:50%;color:var(--ink3)}
html.dark .vw62{background:rgba(255,255,255,.08)}html.dark .vw62 button.on{background:#ECECEA;color:#111}html.dark .it62 .tot td,html.dark .ct62 tr[data-ct62]:hover td,html.dark .qk62 button{background:rgba(255,255,255,.06)}html.dark .pb62{background:rgba(255,255,255,.14)}html.dark .cc62{background:rgba(255,255,255,.12)}html.dark .sc62.s0{background:rgba(110,160,255,.18);color:#A9C6FF}html.dark .sc62.s1{background:rgba(110,220,160,.16);color:#93DDB4}html.dark .sc62.s2{background:rgba(240,180,80,.18);color:#F3C783}html.dark .mk62.lt,html.dark .lt62{color:#FF9A8B}html.dark .mr62 input{accent-color:#ECECEA}html.dark .so62{border-color:#E27B57}
@media(max-width:760px){.tb62{flex-wrap:nowrap;overflow-x:auto;margin-inline:-4px;padding:2px 4px;scrollbar-width:none}.pk4.k3{grid-template-columns:repeat(2,minmax(0,1fr))}.pk4.k3 .dk{grid-column:1/-1}.hd62>.btn{margin-left:0}.ct62,.ct62 tbody,.it62,.it62 tbody{display:block}.ct62 tr:first-child,.it62 tr:first-child{display:none}.ct62 tr{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px 14px;padding:14px 0;border-bottom:1px solid var(--line);position:relative}.it62 tr{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px 12px;padding:12px 0;border-bottom:1px solid var(--line)}.ct62 td,.it62 td{display:block;padding:0;border:0;text-align:left!important;background:none!important;white-space:normal!important}.ct62 td:nth-child(1),.ct62 td:nth-child(6),.it62 td:nth-child(1){grid-column:1/-1}.ct62 td:nth-child(2){position:absolute;right:0;top:12px}.ct62 td[data-l]:before,.it62 td[data-l]:before{content:attr(data-l);display:block;font-size:11px;font-weight:400;color:var(--ink3);margin-bottom:2px}.vw62{display:flex}.vw62 button{flex:1}.mr62{padding-right:0}.ma62{position:static;margin:4px 0 0 28px}.lr62{grid-template-columns:minmax(0,1fr) 74px 70px 32px}}
`; document.head.appendChild(css);
window.addEventListener('pb-auth', listen); if (F && F.ST.ready) listen();
X.LOAD.then(re); if (X.cur && X.cur.id === 'promo') X.go('promo');
})();
