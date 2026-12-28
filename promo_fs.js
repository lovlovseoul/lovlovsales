// 프로모션 캘린더 직접 입력 (v52, 12/16 국주) — 행사 추가·수정은 MD팀 누구나, 누가·언제 고쳤는지 남김. 세일리스트 = 엑셀 올리기 + 화면에서 한 줄 수정.
// 저장: Firestore promos/{행사 id} + promos/{id}/log/{기록}. index.html 의 PROMO(파일)는 기본값, 같은 id 문서가 있으면 문서가 이김.
(function () {
'use strict';
const X = window.PBX; if (!X) return;
const F = window.PBFS || null;                       // 로그인 모듈(v50)이 못 떴으면 null → 파일 내용만 보여줌
const $ = (s, r) => (r || document).querySelector(s), $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
const E = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const J = JSON.stringify, won = v => v == null || v === '' ? '—' : Math.round(v).toLocaleString('ko-KR');
const CHS = Object.keys(X.PCH), BRS = ['로브로브', '레세터'];
const S = { docs: {}, raw: {}, ready: false, err: '', sig: '', sig2: '', open: false, pend: false };
let unP = null;

// ---------- 값 정리: 화면 코드가 글자를 그대로 HTML 에 넣으므로 저장된 글은 불러올 때 무조건 안전한 글자로 바꿈
const tx = (s, n) => String(s == null ? '' : s).replace(/</g, '＜').replace(/>/g, '＞').replace(/"/g, '”').slice(0, n || 2000);
const num = v => { if (v == null || v === '') return undefined; const n = Number(v); return isFinite(n) ? n : undefined; };
const DAY = /^\d{4}-\d{2}-\d{2}$/, HM = /^\d{2}:\d{2}$/, DT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;
const put = (o, k, v) => { if (v !== undefined && v !== null && v !== '') o[k] = v; };
function nRow(r) {
  const o = { n: tx(r.n, 200), c: tx(r.c, 200) };
  ['reg', 'base', 'bdc', 'sp', 'sdc', 'cp', 'fin', 'sr', 'f0'].forEach(k => put(o, k, num(r[k]))); if (o.cp && /^[\d.]+(\+[\d.]+)+$/.test(r.cpT || '')) o.cpT = r.cpT; if (o.sr != null) { o.sb = r.sb === 'b' ? 'b' : 'f'; put(o, 'st', r.st ? tx(r.st, 60) : ''); }
  put(o, 'cpBy', r.cpBy ? tx(r.cpBy, 40) : ''); if (r.low === true || r.low === false) o.low = r.low;
  o.tag = (Array.isArray(r.tag) ? r.tag : []).map(t => tx(t, 60)).filter(Boolean);
  if (r.u && r.u.t) o.u = { n: tx(r.u.n, 40), t: num(r.u.t) || 0 };
  return o;
}
function nSale(s) {
  if (!s || !Array.isArray(s.rows) || !s.rows.length) return null;
  const o = { src: tx(s.src, 400), cols: (s.cols || ['정상가', '판매가', '최종가']).slice(0, 3).map(c => tx(c, 40)), rows: s.rows.map(nRow), rules: (s.rules || []).map(x => tx(x, 500)) };
  while (o.cols.length < 3) o.cols.push('');
  if (s.v2) o.v2 = 1;
  if (s.up && s.up.t) { o.up = { n: tx(s.up.n, 40), t: num(s.up.t) || 0, f: tx(s.up.f, 120) }; if (s.up.xk) o.up.xk = tx(s.up.xk, 20); if (s.up.rh) o.up.rh = tx(s.up.rh, 20); }   // v93: xk 원본 파일 열쇠 · rh 올릴 때 세일리스트 지문
  return o;
}
// 저장 형태 (Firestore 는 배열 안 배열을 못 넣어서 세부 구간은 {a,b,t} 로)
const nMkt = L => (Array.isArray(L) ? L : []).slice(0, 60).map(m => ({ i: String(m && m.i || '').replace(/[^\w]/g, '').slice(0, 24), t: tx(m && m.t, 200), w: tx(m && m.w, 40), d: DAY.test(m && m.d) ? m.d : '', m: tx(m && m.m, 400), ok: !!(m && m.ok), u: tx(m && m.u, 40) })).filter(m => m.i && m.t);   // 마케팅 준비 (v62)
const nAlt = L => (Array.isArray(L) ? L : []).slice(0, 4).map((x, i) => ({ k: 'ABCD'[i] + '안', a: DAY.test(x && x.a) ? x.a : '', ta: HM.test(x && x.ta) ? x.ta : '', b: DAY.test(x && x.b) ? x.b : '', tb: HM.test(x && x.tb) ? x.tb : '', m: tx(x && x.m, 200) })).filter(x => x.a && x.b);   // 후보 기간 A안·B안 (v64)
const nFoc = L => (Array.isArray(L) ? L : []).slice(0, 60).map(r => { const o = { i: String(r && r.i || '').replace(/[^\w]/g, '').slice(0, 24), n: tx(r && r.n, 120), c: tx(r && r.c, 40), m: tx(r && r.m, 300) }; ['q', 'r', 'dc', 'pr', 'cp'].forEach(k => { o[k] = Math.max(0, num(r && r[k]) || 0); }); if (r && r.u && r.u.t) o.u = { n: tx(r.u.n, 40), t: num(r.u.t) || 0 }; return o; }).filter(r => r.i && r.n);   // 클리어런스 주력 상품: 목표 수량·정상가·할인율·판매가·쿠폰 (v65)
function nDoc(d) {
  const o = { br: d.br === '레세터' ? '레세터' : '로브로브', ch: tx(d.ch, 30), t: tx(d.t, 120), typ: ['excl', 'big', 'gen', 'clr'].includes(d.typ) ? d.typ : (d.k === 'big' ? 'big' : 'excl'),
    a: DAY.test(d.a) ? d.a : '', ta: HM.test(d.ta) ? d.ta : '', b: DAY.test(d.b) ? d.b : '', tb: HM.test(d.tb) ? d.tb : '', tbd: !!d.tbd,
    goal: num(d.goal) || 0, gs: Math.min(100, Math.max(0, num(d.gs) || 0)), mkt: nMkt(d.mkt), alt: nAlt(d.alt), foc: nFoc(d.foc), main: tx(d.main, 400), items: (Array.isArray(d.items) ? d.items : []).map(x => tx(x, 120)), note: tx(d.note, 1500), rules: (d.rules || []).map(x => tx(x, 500)),
    sub: (Array.isArray(d.sub) ? d.sub : []).map(q => Array.isArray(q) ? { a: q[0], b: q[1], t: q[2] } : q).filter(q => q && DT.test(q.a) && DT.test(q.b)).map(q => ({ a: q.a, b: q.b, t: tx(q.t, 60) })),
    sale: nSale(d.sale), del: !!d.del };
  return o;
}
function toPromo(id, d, meta) {                        // 화면(PROMO) 형태
  const p = { id, br: d.br, ch: d.ch, t: d.t, typ: d.typ, a: d.a, ta: d.ta, b: d.b, tb: d.tb };
  if (d.typ === 'big') p.k = 'big';
  if (d.tbd) p.tbd = 1; if (d.goal) p.goal = d.goal; if (d.gs) p.gs = d.gs; if (d.mkt.length) p.mkt = d.mkt; if (d.alt.length) p.alt = d.alt; if (d.foc.length) p.foc = d.foc; if (d.main) p.main = d.main; if (d.items.length) p.items = d.items;
  if (d.note) p.note = d.note; if (d.rules.length) p.rules = d.rules; if (d.sub.length) p.sub = d.sub.map(q => [q.a, q.b, q.t]);
  if (d.sale) p.sale = d.sale;
  if (meta) p.upd = meta;
  return p;
}
const BASE = X.PROMO.concat(X.CLR || []), BDOC = {}; BASE.forEach(p => { BDOC[p.id] = nDoc(p); });
// 파일(index.html PROMO)이 나중에 바뀌면: 화면에서 고친 칸은 화면 값, 안 고친 칸은 새 파일 값 (12/17 — 29CM 클리어런스가 시험 저장본에 가려졌던 것)
// 문서의 bs = 그 문서를 저장할 때의 파일 값. bs 가 생기기 전 문서는 OLD(12/16 파일 값)로 비교
const OLD = {"29cl": {"id": "29cl", "br": "로브로브", "ch": "29CM", "t": "단독전 (클리어런스)", "a": "2026-12-21", "ta": "10:00", "b": "2026-12-28", "tb": "10:00", "tbd": 1, "main": "클리어런스 제품 + 미정", "note": "전사 기획전 '클리어런스'", "typ": "excl"}, "29day_2612": {"id": "29day_2612", "br": "로브로브", "ch": "29CM", "t": "이구데이 (12월)", "a": "2026-12-27", "ta": "10:00", "b": "2026-12-31", "tb": "23:59", "sub": [["2026-12-27T10:00", "2026-12-28T23:59", "티징"], ["2026-12-29T00:00", "2026-12-31T23:59", "본편"]], "goal": 13000000, "main": "플러쉬 퍼 하프 코트 · 퍼 라인 엠에이원 자켓 3색 · 스너그 하이넥 퍼 자켓 · 샤기 리버시블 스트링 무스탕 · 밀키 블룸 퍼 자켓 · (캡슐 신상) 보헤미안 리버시블 무스탕", "note": "29CM 매달 정기 행사(12월분, 12/16 신청 완료) · 최저가 조건 아님(29CM 단독전 아님) — 타 플랫폼 최저가를 피해서, 최저가여도 괜찮은 상품만 A안과 같게 제출 · 목표 5일(티징 포함) 1,300만 = 티징 일 200만 · 본편 일 300만 · 주요 노출 지면 없음 · 마케팅: 쇼만마 메타 광고 · 자사 인스타그램", "rules": ["전 상품 참여 신청", "장바구니 쿠폰 30% (29CM 40% 부담)", "할인 기준 = A안(W컨셉)과 동일 · 지그재그 단독·더컨 단독 상품 제외", "캡슐 발매 신상 23개는 W컨셉 캡슐 기획전 할인율과 동일", "메인 최종가(쿠폰 후): 플러쉬 48% 106,603 · MA-1 47% 89,047 · 스너그 47% 131,446 · 샤기 46% 128,526 · 밀키 블룸 45% 112,756 · 보헤미안 36% 197,127"], "items": ["플러쉬 퍼 하프 코트", "퍼 라인 엠에이원 자켓", "스너그 하이넥 퍼 자켓", "샤기 리버시블 스트링 무스탕", "밀키 블룸 퍼 자켓", "보헤미안 리버시블 무스탕"], "typ": "gen"}};
function reb(id, d, bs) {
  const nb = BDOC[id]; let ob = null; if (!nb) return d; try { ob = bs ? nDoc(JSON.parse(bs)) : OLD[id] ? nDoc(OLD[id]) : null; } catch (e) {} if (!ob || J(ob) === J(nb)) return d;
  const o = { ...d }, dn = !bs && d.note.replace(/\s*ㅎㅇ$/, '') === ob.note ? ob.note : d.note;                   // 12/16 저장 시험 글은 고친 걸로 안 침
  [['br'], ['ch'], ['t'], ['typ'], ['a', 'ta', 'b', 'tb'], ['tbd'], ['goal'], ['gs'], ['mkt'], ['main', 'items'], ['note'], ['rules'], ['sub'], ['sale']].forEach(g => { if (g.every(k => J(k === 'note' ? dn : d[k]) === J(ob[k]))) g.forEach(k => { o[k] = nb[k]; }); });
  return o;
}
const ID = /^[\w-]{1,60}$/;

// ---------- 권한 · 시각
const me = () => F && F.ST.user, staff = () => !!(F && F.ST.staff);
const mdOrg = () => { const o = F && F.LST.org || {}, e = F ? F.myEmail() : ''; return !!e && ((o.team || {})[e] === 'md' || ((o.leads || {}).md || '') === e); };
const can = () => staff() && !S.err && (F.isAdminMe() || mdOrg());
const WD = ['일', '월', '화', '수', '목', '금', '토'];
const z2 = n => String(n).padStart(2, '0');
const tms = t => !t ? Date.now() : t.toMillis ? t.toMillis() : +t;                 // 저장 직후(서버 시각 오기 전)는 지금
const when = ms => { const d = new Date(ms); return (d.getFullYear() !== new Date().getFullYear() ? d.getFullYear() + '/' : '') + (d.getMonth() + 1) + '/' + d.getDate() + '(' + WD[d.getDay()] + ') ' + z2(d.getHours()) + ':' + z2(d.getMinutes()); };
const stamp = u => when(u.t) + ' · ' + E(u.n);

// ---------- 불러오기 → 파일 행사와 합치기 → 화면·다른 페이지에 반영
function listen() {
  if (unP) { unP(); unP = null; }
  S.docs = {}; S.raw = {}; S.ready = false; S.err = '';
  if (!staff()) { apply(); return; }
  const { fs, db } = F;
  unP = fs.onSnapshot(fs.query(fs.collection(db, 'promos'), fs.orderBy('b', 'desc'), fs.limit(300)), s => {
    const m = {}, raw = {};
    s.docs.forEach(d => { if (!ID.test(d.id)) return; const v = d.data(), n = reb(d.id, nDoc(v), v.bs); if (!n.a || !n.b || !n.ch || !n.t) return; m[d.id] = n; raw[d.id] = { n: tx(v.upd && v.upd.name || '?', 40), t: tms(v.updatedAt) }; });
    S.docs = m; S.raw = raw; S.ready = true; S.err = ''; apply();
  }, e => { S.err = e.code || e.message; S.ready = true; apply(); });
}
function merged() {
  const L = BASE.filter(p => !S.docs[p.id]);
  Object.keys(S.docs).forEach(id => { if (!S.docs[id].del) L.push(toPromo(id, S.docs[id], S.raw[id])); });
  return L;
}
function apply() {
  const L = merged(), full = J(L) + S.err + can() + staff() + S.ready + !!(F && F.ST.ready) + (X.slots ? X.slots.sig() : ''), lite = J(L.map(p => [p.id, p.br, p.ch, p.t, p.typ, p.a, p.ta, p.b, p.tb, p.goal, p.main, p.sub, p.tbd, (p.items || []).length]));
  const ch1 = full !== S.sig, ch2 = lite !== S.sig2; S.sig = full; S.sig2 = lite;
  X.ALLP = L; X.PROMO = L.filter(p => p.typ !== 'clr'); X.CLR = L.filter(p => p.typ === 'clr'); X.live = S.ready && !S.err;
  if (!ch1) return;
  const id = X.cur && X.cur.id;
  if (id === 'promo' || ((id === 'home' || id === 'calendar') && ch2)) redraw();
  redrawPdr(); const sg = J(X.specials()); if (ch2 || sg !== S.sig3) { S.sig3 = sg; pushFrames(); }
}
const FIRST = J(BASE.map(p => [p.id, p.br, p.ch, p.t, p.typ, p.a, p.ta, p.b, p.tb, p.goal, p.main, p.sub, p.tbd, (p.items || []).length])); S.sig2 = FIRST;
function redraw() {                                      // 검색창에 글 쓰는 중이면 끝난 뒤에
  const a = document.activeElement; if (a && a.closest && a.closest('#page') && /INPUT|TEXTAREA|SELECT/.test(a.tagName)) { S.pend = true; return; }
  const pg = $('#page'), y = pg ? pg.scrollTop : 0, wy = window.scrollY; X.go(X.cur.id); if (pg) pg.scrollTop = y; window.scrollTo(0, wy);
}
document.addEventListener('focusout', () => { if (S.pend) setTimeout(() => { if (S.pend) { S.pend = false; redraw(); } }, 250); });
function redrawPdr() {
  const dr = $('#pdr'); if (!dr || !dr.classList.contains('on')) return;
  const id = dr.dataset.pid; if (!X.ALLP.some(p => p.id === id)) { dr.classList.remove('on'); return; }
  const b = dr.querySelector('.bd'), y = b ? b.scrollTop : 0; X.openPromo(id); const n = dr.querySelector('.bd'); if (n) n.scrollTop = y;
}
// 가격 비교 페이지에 붙일 특가: 행사 세일리스트에 따로 넣은 특가 + 상품별 특가(구좌). 지났거나 2주보다 먼 것은 뺌
X.specials = () => {
  const n = X.TODAY, z = X.addD(n, 14), L = [];
  (X.PROMO || []).forEach(p => { if ((p.br || '로브로브') !== '로브로브' || p.tbd || p.b < n || p.a > z || !p.sale) return; p.sale.rows.forEach(r => { if (r.sr != null) L.push({ ch: p.ch, n: r.n, c: r.c || '', s: p.a + 'T' + (p.ta || '00:00'), e: p.b + 'T' + (p.tb || '23:59'), f: finOf(r) || 0, dc: 0, t: p.t + (r.st ? ' · ' + r.st : '') }); }); });
  if (X.slots) X.slots.list().forEach(g => { if (g.br !== '로브로브' || g.e0.slice(0, 10) < n || g.s0.slice(0, 10) > z) return; g.rows.forEach(r => L.push({ ch: g.ch, n: r.n, c: r.c || '', s: g.s0, e: g.e0, f: 0, dc: r.dc || 0, t: g.t || '상품별 특가' })); });
  return L;
};
// 판매 대시보드 행사 띠 · 가격 비교 단독전 배너도 같은 행사로
function pushFrames() { $$('#frames iframe').forEach(f => { try { if (f.contentWindow.pbPromos) f.contentWindow.pbPromos(X.PROMO, X.specials()); } catch (e) {} }); }

// ---------- 저장 (동시에 고쳐도 안 덮어쓰게 트랜잭션)
class Conf extends Error {}
const clean = o => JSON.parse(J(o));
async function save(id, mut, K) {                        // K = {n: 정리 함수, x: 덧붙일 칸} — 특가처럼 행사가 아닌 문서
  const { fs, db } = F, u = me(), by = { uid: u.uid, name: F.nameOf(u), email: F.myEmail() }, ref = fs.doc(db, 'promos', id);
  await fs.runTransaction(db, async t => {
    const sn = await t.get(ref), old = sn.exists() ? sn.data() : null, fx = K ? K.n : nDoc, cur = old ? (K ? fx(old) : reb(id, fx(old), old.bs)) : (BDOC[id] ? nDoc(BDOC[id]) : null);
    const r = mut(cur), next = clean(fx(r.next));
    const out = { ...(K ? K.x : {}), ...next, upd: by, updatedAt: fs.serverTimestamp() };
    out.crt = old && old.crt || (BDOC[id] ? { name: '기존 일정', email: '' } : { name: by.name, email: by.email });
    out.createdAt = old && old.createdAt || fs.serverTimestamp(); if (!K && BDOC[id]) out.bs = J(BDOC[id]);
    t.set(ref, out);
    t.set(fs.doc(fs.collection(ref, 'log')), { at: fs.serverTimestamp(), by, txt: r.lines.slice(0, 40), snap: J(next) });
  });
}
const errTxt = e => e instanceof Conf ? e.message : /permission-denied/.test(e.code || '') ? '저장 권한이 없어요 — MD팀으로 지정됐는지, Firestore 규칙(v52)이 게시됐는지 확인해 주세요.' : /unavailable|offline/.test((e.code || '') + e.message) ? '인터넷 연결이 끊겨서 저장 못 했어요. 다시 눌러 주세요.' : '저장 실패: ' + (e.code || e.message);

// ---------- 금액 읽기: 6000만 · 1.3억 · 1억 3,000만 · 45,000,000
function parseWon(s) {
  s = String(s || '').replace(/[,\s₩원]/g, ''); if (!s) return 0;
  const m = s.match(/^(?:([\d.]+)억)?(?:([\d.]+)만)?(\d+)?$/); if (!m || (!m[1] && !m[2] && !m[3])) return NaN;
  return Math.round((+m[1] || 0) * 1e8 + (+m[2] || 0) * 1e4 + (+m[3] || 0));
}
const goalIn = g => !g ? '' : g % 1e4 ? g.toLocaleString() : (g >= 1e8 ? Math.floor(g / 1e8) + '억' + (g % 1e8 ? ' ' + (g % 1e8 / 1e4).toLocaleString() + '만' : '') : (g / 1e4).toLocaleString() + '만');

// ---------- 상품 이름 (재고 시트 기준)
let NM = null;
function names(br) { const P = X.DATA.stock && X.DATA.stock.P; if (!P) return []; if (!NM) NM = Object.keys(P).map(n => ({ n, b: P[n].b || '로브로브', k: X.nz(n) })); return br ? NM.filter(x => x.b === br) : NM; }
const grams = s => { const g = new Set(); for (let i = 0; i < s.length - 1; i++) g.add(s.slice(i, i + 2)); return g; };
// 12/21 연정 MD: 1+1·2PACK(투팩)·3PACK은 단품과 정상가가 달라서 따로 봄 — 컬러·구성 칸에 '2PACK (1+1)'·'3PACK'
const pkOf = raw => { const s = String(raw || '').toUpperCase().replace(/\s+/g, ''); return /3PACK|3팩/.test(s) ? '3PACK' : /1\+1|2PACK|2팩|투팩/.test(s) ? '2PACK (1+1)' : ''; };
const isPk = c => /PACK|1\+1|투팩|\d팩/i.test(c || '');
// 팩 상품 정상가 (세일리스트 상품코드 매핑표 12/16 기준 · 모르는 건 0 → 화면에서 적기)
const PKS = { '마이 애티튜드 니트 가디건': [['2PACK (1+1)', 258000]], '텐셀 에센셜 탑': [['2PACK (1+1)', 118000], ['3PACK', 0]], '쏘 베이직 티셔츠': [['2PACK (1+1)', 84000]], '미드웨이 립 탱크': [['2PACK (1+1)', 64000]], '쿨 스트라이프 티셔츠': [['2PACK (1+1)', 0]], '캐시미어 삭스': [['2PACK (1+1)', 24000]], '데일리 삭스': [['2PACK (1+1)', 24000]] };
const pkList = n => PKS[n] || (X.nz && Object.keys(PKS).filter(k => X.nz(k) === X.nz(n)).map(k => PKS[k])[0]) || [];
const pkReg = q => { const x = pkList(q.n).find(p => X.nz(p[0]) === X.nz(q.c)); return x && x[1] || undefined; };
function match(raw, br) {                                // → {n, c, ok, sug}
  const m = match0(raw, br), pk = pkOf(raw); if (!pk || m.ok !== true || isPk(m.c)) return m;
  return { ...m, c: pk + (m.c && !/^\(?\s*\d+\s*colou?rs?\s*\)?$/i.test(m.c) ? ' ' + m.c : '') };
}
function match0(raw, br) {
  const L = names(br), s0 = String(raw || '').replace(/\[[^\]]*\]/g, ' ').replace(/\s+/g, ' ').trim();
  const hit = s => { const k = X.nz(s); return k && L.find(x => x.k === k); };
  if (!L.length) return { n: s0, c: '', ok: null };
  let h = hit(s0); if (h) return { n: h.n, c: '', ok: true };
  const i = s0.lastIndexOf('_'); if (i > 0) { h = hit(s0.slice(0, i)); if (h) return { n: h.n, c: s0.slice(i + 1).trim(), ok: true }; }
  const k = X.nz(s0), g = grams(k); let best = null, bs = 0;
  L.forEach(x => { const q = grams(x.k); let c = 0; g.forEach(y => { if (q.has(y)) c++; }); const sc = (2 * c) / Math.max(1, g.size + q.size); if (sc > bs) { bs = sc; best = x.n; } });
  return { n: s0, c: '', ok: false, sug: bs >= .45 ? best : '' };
}
function dlist(br) { let d = $('#nm52'); if (!d) { d = document.createElement('datalist'); d.id = 'nm52'; document.body.appendChild(d); } if (d.dataset.br !== br || !d.children.length) { d.dataset.br = br; d.innerHTML = names(br).map(x => '<option value="' + E(x.n) + '">').join(''); } }

// ---------- 서랍 공통
function dr_(title, sub, body, wide) {
  const d = F.drawer(); d.dataset.n50 = ''; d.oninput = d.onchange = d.onclick = null; document.body.appendChild(d); d.classList.toggle('w52', !!wide);
  d.innerHTML = '<button class="x" aria-label="닫기">✕</button><div class="hd"><h2 style="font-size:18px;font-weight:600;margin-right:44px">' + title + '</h2><div class="sm muted">' + sub + '</div></div><div class="bd f50 f52">' + body + '</div>';
  d.querySelector('.x').onclick = () => d.classList.remove('on'); requestAnimationFrame(() => d.classList.add('on')); return d;
}
const opts = (L, v) => L.map(x => Array.isArray(x) ? x : [x, x]).map(x => '<option value="' + E(x[0]) + '"' + (x[0] === v ? ' selected' : '') + '>' + E(x[1]) + '</option>').join('');
const FL = { br: '브랜드', ch: '채널', t: '행사명', typ: '유형', per: '기간', tbd: '미정 표시', alt: '후보 기간', goal: '목표', gs: '목표 소진율', main: '메인 상품', note: '메모', sub: '세부 구간' };
const perTxt = d => X.md(d.a) + (d.ta ? ' ' + d.ta : '') + ' – ' + X.md(d.b) + (d.tb ? ' ' + d.tb : '');
const pick = (d, k) => k === 'per' ? [d.a, d.ta, d.b, d.tb] : k === 'main' ? [d.main, d.items] : d[k];
function diff(o, n) {
  const L = []; Object.keys(FL).forEach(k => { if (J(pick(o, k)) === J(pick(n, k))) return;
    const f = d => k === 'per' ? perTxt(d) : k === 'goal' ? (d.goal ? goalIn(d.goal) : '없음') : k === 'gs' ? (d.gs ? d.gs + '%' : '없음') : k === 'typ' ? X.PTY[d.typ] : k === 'tbd' ? (d.tbd ? '미정' : '확정') : k === 'alt' ? (d.alt.map(x => x.k + ' ' + perTxt(x)).join(' · ') || '없음') : k === 'main' ? (d.main || d.items.join(' · ') || '없음') : k === 'sub' ? (d.sub.length ? d.sub.map(q => q.t).join(' · ') : '없음') : (d[k] || '없음');
    L.push({ k, s: k === 'note' ? '메모 고침' : FL[k] + ' ' + f(o) + ' → ' + f(n) }); }); return L;
}

// ---------- 행사 추가·수정
function formEvent(id, pre) {
  const orig = id ? nDoc(S.docs[id] || BDOC[id]) : null, T = X.TODAY, d = orig || nDoc({ br: '로브로브', ch: 'W컨셉', typ: 'excl', a: X.addD(T, 7), ta: '10:00', b: X.addD(T, 14), tb: '10:00', ...(pre || {}) });
  let chips = d.items.length ? d.items.slice() : d.main ? d.main.split(/\s*·\s*/).filter(Boolean) : [], chipCh = false, sub = d.sub.map(q => ({ ...q })), alt = d.alt.map(q => ({ ...q })), armed = false;
  const D = dr_(orig ? '행사 수정' : '행사 추가', orig && S.raw[id] ? '마지막 수정 ' + stamp(S.raw[id]) : '저장하면 이름과 시각이 같이 남아요',
    '<div class="g2"><div><label for="br52">브랜드</label><select id="br52">' + opts(BRS, d.br) + '</select></div><div><label for="ch52">채널</label><select id="ch52">' + opts(CHS.includes(d.ch) ? CHS : CHS.concat([d.ch]), d.ch) + '</select></div></div>'
    + '<label for="t52">행사명</label><input type="text" id="t52" maxlength="80" value="' + E(d.t) + '" placeholder="예: 시즌 피날레">'
    + '<label>유형</label><div class="seg52" id="ty52">' + Object.keys(X.PTY).map(k => '<button type="button" data-v="' + k + '" class="' + (d.typ === k ? 'on' : '') + '" aria-pressed="' + (d.typ === k) + '">' + X.PTY[k] + '</button>').join('') + '</div><div class="hint52">‘단독전(최저가 기획전)’을 고르면 화면마다 표시가 자동으로 붙어요. 행사명에는 안 적어도 돼요. ‘클리어런스’는 전체 캘린더엔 안 나오고 클리어런스 보기에서만 보여요.</div>'
    + '<div class="g2"><div><label for="a52">시작</label><div class="dt52"><input type="date" id="a52" value="' + d.a + '"><input type="time" id="ta52" aria-label="시작 시각" value="' + d.ta + '"></div></div><div><label for="b52">끝</label><div class="dt52"><input type="date" id="b52" value="' + d.b + '"><input type="time" id="tb52" aria-label="끝나는 시각" value="' + d.tb + '"></div></div></div>'
    + '<div class="ck"><label><input type="checkbox" id="tbd52"' + (d.tbd ? ' checked' : '') + '> 기간·구성 아직 미정 (TBD로 표시)</label></div><div id="alw64"><label>후보 기간 <span class="muted" style="font-weight:400">날짜를 고르는 중이면 A안·B안으로 — 정해지면 채널 탭에서 ‘이 안으로 확정’</span></label><div id="al64"></div><button type="button" class="lk52" id="aa64">+ 후보 추가</button></div><div class="hint52" id="ov52"></div>'
    + '<label for="g52">목표 매출 <span class="muted" style="font-weight:400">이 채널 기준 · 취소·반품 제외</span></label><input type="text" id="g52" inputmode="text" value="' + goalIn(d.goal) + '" placeholder="예: 6,000만 · 1.3억 (모르면 비워 두기)"><div class="hint52" id="gh52"></div><div id="gsw62"><label for="gs62">목표 소진율 % <span class="muted" style="font-weight:400">대상 재고 중 이 채널에서 팔 비율</span></label><input type="text" id="gs62" inputmode="decimal" value="' + (d.gs || '') + '" placeholder="예: 15 (모르면 비워 두기)"></div>'
    + '<label for="m52" id="ml62">메인 상품</label><div class="chips52" id="mc52"></div><div class="add52"><input type="text" id="m52" list="nm52" placeholder="상품명 입력 후 Enter"><button type="button" class="btn" id="ma52">넣기</button></div><div class="hint52" id="mh62">재고에 있는 이름이면 행사 준비(재고 부족)까지 자동 계산돼요.</div>'
    + '<label>세부 구간 <span class="muted" style="font-weight:400">하루특가·24H 브랜드데이처럼 행사 안의 특별한 시간</span></label><div id="sb52"></div><button type="button" class="lk52" id="sa52">+ 구간 추가</button>'
    + '<label for="n52">메모</label><textarea id="n52" style="min-height:90px" placeholder="쿠폰 조건·신청 내용·협의한 것">' + E(d.note) + '</textarea>'
    + '<div class="err" id="e52p" role="alert"></div><div class="act52"><button class="btn pri" id="s52p">' + (orig ? '수정 저장' : '행사 추가') + '</button><button class="btn" id="c52p">취소</button>' + (orig ? '<button class="btn del52" id="d52p">행사 지우기</button>' : '') + '</div>');
  let typ = d.typ; const br = () => $('#br52').value;
  const drawC = () => { const L = names(br()); $('#mc52').innerHTML = chips.map((c, i) => { const ok = !L.length || L.some(x => x.n === c); return '<span class="chip52' + (ok ? '' : ' no') + '"' + (ok ? '' : ' title="재고에 없는 이름 — 행사 준비 계산에서 빠져요"') + '>' + E(c) + (ok ? '' : ' <em>재고에 없음</em>') + '<button type="button" data-rm="' + i + '" aria-label="' + E(c) + ' 빼기">✕</button></span>'; }).join('') || '<span class="sm muted">아직 없음</span>'; };
  const addC = () => { const v = $('#m52').value.trim(); if (!v) return; const m = match(v, br()), n = m.ok ? m.n : v; if (!chips.includes(n)) { chips.push(n); chipCh = true; } $('#m52').value = ''; drawC(); };
  const drawS = () => { $('#sb52').innerHTML = sub.map((q, i) => '<div class="sub52"><input type="text" data-s="t" data-i="' + i + '" aria-label="구간 이름" placeholder="예: 24H 브랜드데이" value="' + E(q.t) + '"><button type="button" data-sx="' + i + '" aria-label="구간 빼기">✕</button><input type="datetime-local" data-s="a" data-i="' + i + '" aria-label="구간 시작" value="' + q.a + '"><input type="datetime-local" data-s="b" data-i="' + i + '" aria-label="구간 끝" value="' + q.b + '"></div>').join(''); };
  const drawA = () => { $('#al64').innerHTML = alt.map((q, i) => '<div class="al64"><b>' + 'ABCD'[i] + '안</b><button type="button" data-ax="' + i + '" aria-label="' + 'ABCD'[i] + '안 빼기">✕</button>' + [['a', 'ta', '시작'], ['b', 'tb', '끝']].map(([x, t, l]) => '<div class="dt52"><input type="date" data-al="' + x + '" data-i="' + i + '" aria-label="' + l + ' 날짜" value="' + q[x] + '"><input type="time" data-al="' + t + '" data-i="' + i + '" aria-label="' + l + ' 시각" value="' + q[t] + '"></div>').join('') + '<input type="text" class="am64" data-al="m" data-i="' + i + '" maxlength="120" aria-label="메모" placeholder="이유·메모" value="' + E(q.m) + '"></div>').join(''); $('#aa64').hidden = alt.length >= 4; };
  const mh0 = $('#mh62').textContent, isC = () => { const c = typ === 'clr'; const av = c && $('#tbd52').checked; $('#alw64').hidden = !av; $('#a52').closest('.g2').hidden = !!(av && alt.length); $('#gsw62').hidden = !c; $('#ml62').textContent = c ? '이 채널 대상 상품' : '메인 상품'; $('#mh62').textContent = c ? '비워 두면 클리어런스 공통 리스트를 그대로 써요.' : mh0; };
  const hint = () => {
    isC();
    const g = parseWon($('#g52').value); $('#gh52').textContent = isNaN(g) ? '금액을 못 읽었어요 — 6,000만 처럼 적어 주세요.' : g ? g.toLocaleString() + '원' : '';
    const a = $('#a52').value, b = $('#b52').value, o = typ === 'excl' && a && b ? X.PROMO.filter(p => p.id !== id && X.ptyp(p) === 'excl' && (p.br || '로브로브') === br() && p.ch !== $('#ch52').value && p.a + (p.ta || '00:00') < b + ($('#tb52').value || '23:59') && a + ($('#ta52').value || '00:00') < p.b + (p.tb || '23:59')) : [];
    $('#ov52').innerHTML = o.length ? '<b>기간이 겹치는 다른 단독전:</b> ' + o.map(p => E(chT(p.ch, p.t)) + ' ' + X.ptime(p)).join(' · ') + ' — 최저가 상품이 겹치지 않는지 봐 주세요.' : '';
    const cl = typ !== 'clr' && a && b && (X.CLR || []).find(c => !c.tbd && c.ch === $('#ch52').value && (c.br || '로브로브') === br() && c.a + (c.ta || '00:00') < b + ($('#tb52').value || '23:59') && a + ($('#ta52').value || '00:00') < c.b + (c.tb || '23:59'));
    if (cl) $('#ov52').innerHTML += (o.length ? '<br>' : '') + '<b>' + E(cl.ch) + ' 클리어런스 기간이에요</b> ' + X.ptime(cl) + ' — 전체 캘린더에 ‘클리어런스 중’으로 같이 표시돼요.';
  };
  drawC(); drawS(); drawA(); hint(); X.LOAD.then(() => { if ($('#mc52')) { dlist(br()); drawC(); } }); dlist(br());
  D.oninput = e => { const s = e.target.dataset.s; if (s) sub[+e.target.dataset.i][s] = e.target.value; const al = e.target.dataset.al; if (al) alt[+e.target.dataset.i][al] = e.target.value; hint(); }; D.onchange = e => { if (e.target.id === 'br52') { dlist(br()); drawC(); } if (e.target.id === 'a52' && $('#b52').value < $('#a52').value) $('#b52').value = $('#a52').value; hint(); };
  $('#m52').onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); addC(); } }; $('#ma52').onclick = addC;
  $('#aa64').onclick = () => { alt.push({ k: '', a: $('#a52').value || T, ta: '10:00', b: X.addD($('#a52').value || T, 7), tb: '10:00', m: '' }); drawA(); hint(); };
  $('#sa52').onclick = () => { const a = $('#a52').value || T; sub.push({ t: '', a: a + 'T' + ($('#ta52').value || '10:00'), b: X.addD(a, 1) + 'T' + ($('#ta52').value || '10:00') }); drawS(); };
  D.onclick = e => { const t = e.target.closest('#ty52 button'); if (t) { typ = t.dataset.v; $$('#ty52 button').forEach(b => { b.classList.toggle('on', b === t); b.setAttribute('aria-pressed', b === t); }); hint(); return; }
    const r = e.target.closest('[data-rm]'); if (r) { chips.splice(+r.dataset.rm, 1); chipCh = true; drawC(); return; } const ax = e.target.closest('[data-ax]'); if (ax) { alt.splice(+ax.dataset.ax, 1); drawA(); hint(); return; } const s = e.target.closest('[data-sx]'); if (s) { sub.splice(+s.dataset.sx, 1); drawS(); } };
  $('#c52p').onclick = () => D.classList.remove('on');
  const err = m => { $('#e52p').textContent = m; };
  $('#s52p').onclick = async () => {
    addC(); const g = parseWon($('#g52').value), n = { ...d, br: br(), ch: $('#ch52').value, t: $('#t52').value.trim(), typ, a: $('#a52').value, ta: $('#ta52').value, b: $('#b52').value, tb: $('#tb52').value, tbd: $('#tbd52').checked, goal: g, gs: typ === 'clr' ? Number($('#gs62').value.replace(/[%\s]/g, '')) : d.gs, note: $('#n52').value.trim(), sub, alt: typ === 'clr' && $('#tbd52').checked ? alt : [] };
    if (n.alt.length) { const ba = n.alt.find(q => !DAY.test(q.a) || !DAY.test(q.b) || q.b + (q.tb || '23:59') <= q.a + (q.ta || '00:00')); if (ba) return err('후보 기간의 시작·끝을 확인해 주세요.'); const f = n.alt.reduce((x, y) => y.a < x.a ? y : x), l = n.alt.reduce((x, y) => y.b > x.b ? y : x); n.a = f.a; n.ta = f.ta; n.b = l.b; n.tb = l.tb; }
    if (chipCh || !orig) { const L = names(n.br); n.items = L.length ? chips.filter(c => L.some(x => x.n === c)) : chips; n.main = chips.join(' · '); }
    if (!n.t) return err('행사명을 적어 주세요.'); if (!DAY.test(n.a) || !DAY.test(n.b)) return err('시작·끝 날짜를 골라 주세요.');
    if (n.b + (n.tb || '23:59') <= n.a + (n.ta || '00:00')) return err('끝나는 시각이 시작보다 빨라요.'); if (isNaN(g)) return err('목표 매출을 6,000만 처럼 적어 주세요.'); if (!(n.gs >= 0 && n.gs <= 100)) return err('목표 소진율은 0~100 사이 숫자로 적어 주세요.');
    const bad = sub.find(q => !q.t.trim() || !DT.test(q.a) || !DT.test(q.b) || q.b <= q.a); if (bad) return err('세부 구간의 이름과 시작·끝을 확인해 주세요.');
    const nx = nDoc(n), df = orig ? diff(orig, nx) : []; if (orig && !df.length) return err('바뀐 게 없어요.');
    const b = $('#s52p'); b.disabled = true; err('저장 중…'); const nid = id || 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    try {
      await save(nid, cur => {
        if (!orig) return { next: nx, lines: ['행사 추가 — ' + chT(nx.ch, nx.t) + ' · ' + perTxt(nx)] };
        const cf = df.filter(x => J(pick(cur, x.k)) !== J(pick(orig, x.k))); if (cf.length) throw new Conf('그사이 다른 사람이 ' + cf.map(x => FL[x.k]).join('·') + '을(를) 바꿨어요. 창을 닫고 다시 열어서 최신 내용을 보고 고쳐 주세요.');
        const next = { ...cur }; df.forEach(x => { if (x.k === 'per') ['a', 'ta', 'b', 'tb'].forEach(k => next[k] = nx[k]); else if (x.k === 'main') { next.main = nx.main; next.items = nx.items; } else next[x.k] = nx[x.k]; });
        return { next, lines: df.map(x => x.s) };
      });
      D.classList.remove('on'); toast(orig ? '행사를 고쳤어요' : '행사를 추가했어요');
      if (!orig) { if (X.pfShow) X.pfShow(nx); if (X.cur && X.cur.id === 'promo') redraw(); setTimeout(() => { if (X.ALLP.some(p => p.id === nid)) X.openPromo(nid); }, 250); }
    } catch (e) { err(errTxt(e)); b.disabled = false; }
  };
  const db = $('#d52p'); if (db) db.onclick = async () => {
    if (!armed) { armed = true; db.textContent = '정말 지울까요? 한 번 더 누르기'; setTimeout(() => { if (db.isConnected) { armed = false; db.textContent = '행사 지우기'; } }, 5000); return; }
    db.disabled = true; try { await save(id, cur => ({ next: { ...cur, del: true }, lines: ['행사 지움'] })); D.classList.remove('on'); const q = $('#pdr'); if (q) q.classList.remove('on'); toast('행사를 지웠어요 — 위쪽 ‘최근 수정’에서 되살릴 수 있어요'); } catch (e) { err(errTxt(e)); db.disabled = false; }
  };
}
function toast(s) { let t = $('#toast52'); if (!t) { t = document.createElement('div'); t.id = 'toast52'; t.setAttribute('role', 'status'); document.body.appendChild(t); } t.textContent = s; t.classList.add('on'); clearTimeout(t._t); t._t = setTimeout(() => t.classList.remove('on'), 3200); }

// ---------- 세일리스트 표 (모든 행사 공통)
const finOf = r => r.fin != null ? r.fin : r.cp ? Math.round((r.sp || r.base || r.reg) * (1 - r.cp / 100)) : (r.sp || r.base);
const off = (v, reg) => reg && v != null ? Math.round((1 - v / reg) * 1000) / 10 : null;
function saleTable(p, res, qty) {
  const s = p.sale, R = s.rows, any = k => R.some(r => r[k] != null && r[k] !== ''), hb = any('base'), hs = any('sp'), hc = any('cp'), hf = s.v2 || hc || any('fin'), hl = any('low'), ed = can();
  const L0 = s.cols[0] || '정상가', L1 = s.cols[1] || '판매가', L2 = s.v2 ? (hc ? '특가 (쿠폰 전)' : '특가') : (s.cols[2] || '특가'), ns = R.filter(r => r.sr != null).length, L3 = s.v2 ? (s.cols[2] || '최종가') : '최종가';
  return (ns ? '<div class="seg52" style="margin-bottom:10px"><button type="button" class="on" data-sf57="">전체 ' + R.length + '</button><button type="button" data-sf57="1">따로 넣은 특가 ' + ns + '</button></div>' : '') + '<table class="stbl sale own20 sv47"><tr><th>상품</th><th>컬러·구성</th><th class="r">' + L0 + '</th>' + (hb ? '<th class="r">' + L1 + '</th>' : '') + (hs ? '<th class="r">' + L2 + '</th>' : '') + (hc ? '<th class="r">쿠폰</th>' : '') + (hf ? '<th class="r">' + L3 + '</th>' : '') + (hl ? '<th>최저가</th>' : '') + (res ? '<th class="r">판매</th>' : '') + (ed ? '<th></th>' : '') + '</tr>'
    + R.map((r, i) => { const f = finOf(r), q = res ? qty(res, r.n) : null, pc = (v, c) => v == null ? '' : ' <span class="pc' + (c || '') + '">' + v + '%</span>';
      return '<tr data-i="' + i + '"' + (r.sr != null ? ' class="hs57"' : '') + '><td><b style="font-weight:500">' + r.n + '</b><div class="tg">' + spTag(r) + (r.tag || []).map(t => '<span class="' + (t === '재고 소진' ? 'cl' : '') + '">' + t + '</span>').join('') + '</div>' + (r.u ? '<div class="up52">수정 ' + stamp(r.u) + '</div>' : '') + '</td><td class="sm" data-l="컬러·구성">' + (r.c || '—') + '</td><td class="r" data-l="' + L0 + '"><s class="muted">' + won(r.reg) + '</s></td>'
        + (hb ? '<td class="r" data-l="' + L1 + '">' + won(r.base) + pc(r.bdc != null ? r.bdc : off(r.base, r.reg)) + '</td>' : '') + (hs ? '<td class="r" data-l="' + L2 + '">' + (hf ? won(r.sp) : '<b style="font-weight:600">' + won(r.sp) + '</b>') + (r.sp ? pc(r.sdc != null ? r.sdc : off(r.sp, r.reg), ' dn') : '') + '</td>' : '')
        + (hc ? '<td class="r" data-l="쿠폰">' + cpShow(r) + (r.cp && r.cpBy ? '<div class="sm muted">' + r.cpBy + '</div>' : '') + '</td>' : '') + (hf ? '<td class="r" data-l="' + L3 + '"><b>' + won(f) + '</b>' + pc(off(f, r.reg)) + '</td>' : '')
        + (hl ? '<td data-l="최저가">' + (r.low ? '<span class="lw47">최저가</span>' : r.low === false ? '<span class="muted sm">아님</span>' : '') + '</td>' : '') + (res ? '<td class="r" data-l="판매">' + (q == null ? '—' : q + '장') + '</td>' : '') + (ed ? '<td class="r"><button type="button" class="lk52" data-er52="' + i + '" aria-label="' + r.n + ' 수정">수정</button></td>' : '') + '</tr>'; }).join('') + '</table>'
    + '<div class="sm muted" style="margin-top:6px">' + (hf ? '최종가 = 쿠폰까지 적용한 고객 결제가 · ' : '') + '가격 옆 % = 정상가 대비 할인율</div>';
}
const chT = (c, t) => { t = String(t || ''); return c && t.trimStart().startsWith(c) ? t : (c ? c + ' ' : '') + t; };   // v89: '네이버 네이버' 막기
const CPBY = ['', '반반', '플랫폼 100%', '브랜드 100%'];
// v87 (12/24 국주) 쿠폰 분담 직접 입력 — 브랜드 %p · 플랫폼 %p (예: 10% 쿠폰 → 브랜드 6 · 플랫폼 4)
const byParse = t => { const m = /^브랜드\s*(\d+(?:\.\d+)?)\s*%?p?\s*[·:\/,|]\s*플랫폼\s*(\d+(?:\.\d+)?)/.exec(String(t || '').trim()); return m ? [+m[1], +m[2]] : null; };
const byNum = e => { if (!e) return undefined; const t = e.value.replace(/[%p\s]/gi, ''); if (!t) return undefined; const x = Number(t); return isFinite(x) && x >= 0 && x <= 100 ? Math.round(x * 10) / 10 : NaN; };
const byBox = (id, cur) => { cur = cur || ''; const p = byParse(cur), odd = cur && !p && !CPBY.includes(cur); return '<select id="' + id + '" data-by87>' + opts(CPBY.map(x => [x, x || '—']).concat(odd ? [[cur, cur]] : [], [['*', '직접 입력 (브랜드 · 플랫폼)']]), p ? '*' : cur) + '</select>'
  + '<div class="by87" id="' + id + '_w"' + (p ? '' : ' hidden') + '><label><span>브랜드</span><input type="text" inputmode="decimal" id="' + id + '_b" maxlength="5" value="' + (p ? p[0] : '') + '" placeholder="0" aria-label="브랜드 분담 %p"></label><label><span>플랫폼</span><input type="text" inputmode="decimal" id="' + id + '_p" maxlength="5" value="' + (p ? p[1] : '') + '" placeholder="0" aria-label="플랫폼 분담 %p"></label></div><div class="hint52 by87h" id="' + id + '_h"' + (p ? '' : ' hidden') + '></div>'; };
const byVal = id => { const s = $('#' + id); if (!s) return ''; if (s.value !== '*') return s.value; const b = byNum($('#' + id + '_b')), q = byNum($('#' + id + '_p')); if (b == null && q == null) return ''; if (isNaN(b) || isNaN(q)) return null; return '브랜드 ' + (b || 0) + ' · 플랫폼 ' + (q || 0); };
// cpq() = 지금 적힌 쿠폰 문자열(30, 30+5). 합이 쿠폰과 다르면 알려 줌 (비율로 적은 경우도 있으니 막지는 않음)
const byWire = (id, cpq) => { const s = $('#' + id); if (!s) return; const h = () => { const on = s.value === '*', w = $('#' + id + '_w'), t = $('#' + id + '_h'); w.hidden = !on; t.hidden = !on; if (!on) return; const b = byNum($('#' + id + '_b')), q = byNum($('#' + id + '_p')), c = String(cpq() || '').replace(/[%\s]/g, ''), tot = c ? c.split(/[+,]/).map(Number).reduce((a, x) => a + (x || 0), 0) : 0;
    t.className = 'hint52 by87h'; if (isNaN(b) || isNaN(q)) { t.textContent = '0~100 사이 숫자로 적어 주세요.'; t.className += ' wn52'; return; } if (b == null && q == null) { t.textContent = '쿠폰 % 안에서 나눠 적어요 — 예: 10% 쿠폰이면 브랜드 6 · 플랫폼 4'; return; }
    const sm = Math.round(((b || 0) + (q || 0)) * 10) / 10; if (tot && Math.abs(sm - tot) > .05) { t.textContent = '합 ' + sm + '%p — 쿠폰 ' + c + '%와 달라요. 비율로 적은 거면 괜찮아요.'; t.className += ' wn52'; } else t.textContent = '브랜드 ' + (b || 0) + '%p · 플랫폼 ' + (q || 0) + '%p' + (tot ? ' (쿠폰 ' + c + '%)' : ''); };
  s.addEventListener('change', () => { h(); if (s.value === '*') $('#' + id + '_b').focus(); }); $('#' + id + '_b').addEventListener('input', h); $('#' + id + '_p').addEventListener('input', h); s._by87 = h; h(); };
function formRow(id, i) {
  const ev = nDoc(S.docs[id] || BDOC[id]), s = ev.sale, o = i == null ? null : s && s.rows[i]; if (i != null && !o) return;
  const r = o || { n: '', c: '', tag: [] }, v = k => r[k] == null ? '' : r[k], sale2 = !s || s.v2, showSp = s && (!s.v2 ? s.rows.some(x => x.sp != null) : r.sp != null && r.sr == null); let fa = r.fin == null || r.sr != null, armed = false;
  const D = dr_(o ? '세일리스트 한 줄 수정' : '상품 추가', E(chT(ev.ch, ev.t)) + (o && r.u ? ' · 이 줄 마지막 수정 ' + stamp(r.u) : ''),
    '<label for="rn">상품명</label><input type="text" id="rn" list="nm52" maxlength="120" value="' + E(r.n) + '"><div class="hint52" id="rnh"></div><label for="rc">컬러·구성</label><input type="text" id="rc" maxlength="120" value="' + E(r.c) + '" placeholder="예: BLACK · 2PACK (전 컬러면 비워 두기)">'
    + '<label for="rg">정상가</label><input type="text" inputmode="numeric" id="rg" value="' + (r.reg ? won(r.reg) : '') + '">'
    + '<div class="g2"><div><label for="rb">' + (s && s.cols[1] || '판매가') + ' <span class="muted" style="font-weight:400">쿠폰 전</span></label><input type="text" inputmode="numeric" id="rb" value="' + (r.base ? won(r.base) : '') + '"></div><div><label for="rd">1차 할인율 %</label><input type="text" inputmode="decimal" id="rd" value="' + (r.bdc != null ? r.bdc : r.base ? off(r.base, r.reg) : '') + '"></div></div>'
    + (showSp ? '<div class="g2"><div><label for="rs">' + E(sale2 ? '특가' : s.cols[2] || '특가') + '</label><input type="text" inputmode="numeric" id="rs" value="' + (r.sp ? won(r.sp) : '') + '"></div><div></div></div>' : '')
    + '<div class="g2"><div><label for="rp">쿠폰 %</label><input type="text" inputmode="decimal" id="rp" value="' + (r.cpT || v('cp')) + '" placeholder="예: 30 · 겹치면 30+5"></div><div><label for="rq">쿠폰 분담</label>' + byBox('rq', r.cpBy) + '</div></div>'
    + (sale2 ? '<div class="g2"><div><label for="rk">특가 할인율 % <span class="muted" style="font-weight:400">' + (r.sr != null && r.sb !== 'b' ? '쿠폰까지 최종' : '상품할인율, 쿠폰 전') + '</span></label><input type="text" inputmode="decimal" id="rk" value="' + v('sr') + '" placeholder="특가일 때만"></div><div><label for="rst">특가 이름·기간</label><input type="text" id="rst" maxlength="60" value="' + E(r.st || '') + '" placeholder="예: 1차 12/21~26"></div></div>' : '')
    + '<label for="rf">최종가 <span class="muted" style="font-weight:400">비워 두면 자동 계산</span></label><input type="text" inputmode="numeric" id="rf" value="' + (r.sr != null ? '' : r.fin != null ? won(r.fin) : '') + '"><div class="sum52" id="rsum"></div>'
    + '<div class="g2"><div><label for="rl">최저가 여부</label><select id="rl">' + opts([['', '표시 안 함'], ['1', '최저가'], ['0', '최저가 아님']], r.low === true ? '1' : r.low === false ? '0' : '') + '</select></div><div><label for="rt">태그</label><input type="text" id="rt" value="' + E((r.tag || []).join(', ')) + '" placeholder="쉼표로 여러 개"></div></div>'
    + '<div class="err" id="re" role="alert"></div><div class="act52"><button class="btn pri" id="rsv">' + (o ? '수정 저장' : '추가') + '</button><button class="btn" id="rcx">취소</button>' + (o ? '<button class="btn del52" id="rdl">이 줄 빼기</button>' : '') + '</div>');
  dlist(ev.br); const g = k => $('#' + k), n_ = k => { const e = g(k); if (!e) return undefined; const t = e.value.replace(/[,%\s원₩]/g, ''); if (!t) return undefined; const x = Number(t); return isFinite(x) ? x : NaN; };
  const read = () => { const m = match(g('rn').value.trim(), ev.br), x = { n: m.ok ? m.n : g('rn').value.trim(), c: g('rc').value.trim() || m.c || '', tag: g('rt').value.split(/[,，]/).map(t => t.trim()).filter(Boolean) };
    put(x, 'reg', n_('rg')); put(x, 'base', n_('rb')); put(x, 'bdc', n_('rd')); if (showSp) { put(x, 'sp', n_('rs')); if (x.sp && x.reg) x.sdc = x.sp === r.sp && x.reg === r.reg && r.sdc != null ? r.sdc : Math.round((1 - x.sp / x.reg) * 100); } const cq = cpIn(g('rp').value); if (cq.bad) x.cp = NaN; else { put(x, 'cp', cq.cp); put(x, 'cpT', cq.cpT); } if (x.cp) { const bv = byVal('rq'); if (bv === null) x.cpBy = NaN; else put(x, 'cpBy', bv); } if (!fa) put(x, 'fin', n_('rf')); else if (r.sr != null && r.f0 != null && x.reg === r.reg && x.base === r.base && x.cp === r.cp) x.fin = r.f0; if (g('rl').value) x.low = g('rl').value === '1'; const sk = n_('rk'); if (sk == null) return x; if (!(sk > 0 && sk < 95)) { x.sr = NaN; return x; } return spOn(x, { r: sk, sb: r.sr != null ? r.sb : 'b', st: g('rst').value.trim() }); };
  const calc = () => { const x = read(), f = finOf(x), m = match(x.n, ev.br); g('rnh').innerHTML = !x.n || m.ok !== false ? '' : '재고에 없는 이름이에요.' + (m.sug ? ' <button type="button" class="lk52" data-sug="' + E(m.sug) + '">' + E(m.sug) + ' 로 바꾸기</button>' : '');
    g('rf').placeholder = f ? won(f) + ' (자동)' : ''; g('rsum').innerHTML = f && x.reg ? '고객 최종가 <b>' + won(f) + '원</b> · 정상가 대비 <b>' + off(f, x.reg) + '%</b>' : ''; };
  D.oninput = e => { const id2 = e.target.id, reg = n_('rg');
    if (id2 === 'rb' && reg && n_('rb')) g('rd').value = off(n_('rb'), reg); if (id2 === 'rd' && reg && n_('rd') != null) g('rb').value = won(Math.round(reg * (1 - n_('rd') / 100) / 10) * 10); if (id2 === 'rg' && reg && n_('rb')) g('rd').value = off(n_('rb'), reg);
    if (['rb', 'rd', 'rg', 'rp', 'rs', 'rk'].includes(id2)) { fa = true; g('rf').value = ''; } if (id2 === 'rf') fa = !g('rf').value.trim(); calc(); };
  D.onclick = e => { const b = e.target.closest('[data-sug]'); if (b) { g('rn').value = b.dataset.sug; calc(); } }; D.onchange = calc; calc(); byWire('rq', () => g('rp').value); g('rp').addEventListener('input', () => g('rq')._by87());
  g('rcx').onclick = () => D.classList.remove('on'); const err = m => { g('re').textContent = m; };
  const run = async (btn, fn, ok) => { btn.disabled = true; err('저장 중…'); try { await save(id, fn); D.classList.remove('on'); toast(ok); } catch (e) { err(errTxt(e)); btn.disabled = false; } };
  const at = rows => { const k = rows.findIndex(x => J(nRow(x)) === J(nRow(o))); if (k < 0) throw new Conf('그사이 다른 사람이 이 줄을 바꿨어요. 창을 닫고 다시 열어서 고쳐 주세요.'); return k; };
  g('rsv').onclick = () => {
    const x = read(); if (!x.n) return err('상품명을 적어 주세요.'); if (Number.isNaN(x.cp)) return err('쿠폰은 30 또는 30+5 처럼 적어 주세요.'); if (Number.isNaN(x.cpBy)) return err('쿠폰 분담은 0~100 사이 숫자로 적어 주세요.'); if (['reg', 'base', 'bdc', 'sp', 'fin', 'sr'].some(k => Number.isNaN(x[k]))) return err('숫자 칸을 확인해 주세요.'); if (x.sr != null && spBad(x)) return err(spBad(x) + '.'); if (!x.reg) return err('정상가를 적어 주세요.'); if (!x.base && !x.sp) return err('판매가나 할인율을 적어 주세요.');
    if (x.base > x.reg) return err('판매가가 정상가보다 커요.'); if (x.cp > 90 || x.cp < 0) return err('쿠폰 %를 확인해 주세요.'); if (finOf(x) > (x.sp || x.base)) return err('최종가가 판매가보다 커요.');
    const ln = rowDiff(o, x); if (o && !ln.length) return err('바뀐 게 없어요.'); x.u = { n: F.nameOf(me()), t: Date.now() };
    run(g('rsv'), cur => { const sl = cur.sale || { v2: 1, src: '', cols: ['정상가', '판매가', '최종가'], rows: [], rules: [] }, rows = sl.rows.slice(); if (o) rows[at(rows)] = x; else rows.push(x);
      return { next: { ...cur, sale: { ...sl, rows } }, lines: o ? [rlab(x) + ' — ' + ln.join(', ')] : ['세일리스트에 상품 추가 — ' + rlab(x) + ' ' + won(finOf(x)) + '원'] }; }, o ? '이 줄을 고쳤어요' : '상품을 추가했어요');
  };
  const dl = g('rdl'); if (dl) dl.onclick = () => { if (!armed) { armed = true; dl.textContent = '한 번 더 누르면 빠져요'; return; } run(dl, cur => { const rows = cur.sale.rows.slice(); rows.splice(at(rows), 1); return { next: { ...cur, sale: rows.length ? { ...cur.sale, rows } : null }, lines: ['세일리스트에서 뺌 — ' + rlab(o)] }; }, '세일리스트에서 뺐어요'); };
}
const rlab = r => r.n + (r.c ? ' ' + r.c : '');
const RF = { n: '상품명', c: '컬러·구성', reg: '정상가', base: '판매가', sr: '특가 할인율', st: '특가 이름·기간', sp: '특가', cp: '쿠폰', cpBy: '쿠폰 분담', low: '최저가' };
function rowDiff(o, x) { if (!o) return []; const L = [], s = (k, v) => v == null || v === '' ? '없음' : ['reg', 'base', 'sp', 'fin'].includes(k) ? won(v) : k === 'cp' || k === 'sr' ? v + '%' : k === 'low' ? (v ? '최저가' : '아님') : v; Object.keys(RF).forEach(k => { const a = o[k] === '' ? null : o[k], b = x[k] === '' ? null : x[k]; if ((a == null ? null : a) !== (b == null ? null : b)) L.push(RF[k] + ' ' + s(k, a) + ' → ' + s(k, b)); }); const fo = finOf(o), fx = finOf(x); if (fo !== fx) L.push('최종가 ' + won(fo) + ' → ' + won(fx)); if (J(o.tag || []) !== J(x.tag || [])) L.push('태그 고침'); return L; }

// ---------- v57 (12/17 연정 MD 의견) 쿠폰 직접 입력 · 특가 따로 넣기
// 쿠폰 '30+5' = 곱셈으로 겹침 → cp 33.5(실제 할인율) + cpT '30+5'(적은 그대로)
// 따로 넣은 특가: sr 적은 할인율 · sb 'f'(쿠폰까지 적용한 최종) | 'b'(쿠폰 전) · st 이름·기간 · f0 특가 전 최종가(파일에 적혀 있던 값). sp(쿠폰 전 특가)·fin(최종가)은 여기서 계산
function cpIn(v) { const s = String(v == null ? '' : v).replace(/[%\s]/g, ''); if (!s) return {}; const L = s.split(/[+,]/).filter(Boolean).map(Number); if (!L.length || L.length > 3 || L.some(x => !(x > 0 && x < 90))) return { bad: true }; return { cp: Math.round((1 - L.reduce((a, x) => a * (1 - x / 100), 1)) * 1e4) / 100, cpT: L.length > 1 ? L.join('+') : '' }; }
const cpShow = r => !r.cp ? '—' : r.cpT ? r.cpT.split('+').join('% + ') + '%<div class="sm muted">실제 ' + r.cp + '%</div>' : r.cp + '%';
const rkey = r => X.nz(r.n) + '|' + X.nz(r.c), r10 = v => Math.round(v / 10) * 10;
function spOff(r) { const { sr, sb, st, f0, sp, sdc, fin, ...o } = r; if (sr == null) return { ...r }; if (f0 != null) o.fin = f0; return o; }
function spOn(r, q) {                                    // q {r 할인율, sb, st}
  const o = spOff(r); if (!o.reg) return o; if (o.fin != null) o.f0 = o.fin; delete o.fin; delete o.sp; delete o.sdc; const p = Math.round(o.reg * (1 - q.r / 100));
  if (q.sb === 'b' || !o.cp) o.sp = r10(p); else { o.sp = r10(p / (1 - o.cp / 100)); o.fin = p; }
  o.sdc = off(o.sp, o.reg); o.sr = q.r; o.sb = q.sb === 'b' ? 'b' : 'f'; put(o, 'st', q.st); return o;
}
const spBad = r => r.sp != null && r.reg && r.sp > r.reg ? '쿠폰(' + r.cp + '%)만 써도 이 할인율보다 싸요' : '';
const spList = rows => (rows || []).filter(r => r.sr != null).map(r => ({ n: r.n, c: r.c || '', reg: r.reg, r: r.sr, sb: r.sb || 'f', st: r.st || '' }));
function applySp(rows, L) {                              // 따로 넣은 특가를 전부 걷어내고 L 로 다시 넣음. 목록에 없는 상품·컬러는 새 줄
  const M = new Map(L.map(q => [rkey(q), q])), used = new Set();
  const dup = r => r.c && !colAll(r.c) && rows.some(p => p !== r && X.nz(p.n) === X.nz(r.n) && colAll(p.c) && p.reg === r.reg && p.base === r.base);   // 컬러만 특가로 나눈 줄
  const out = rows.filter(r => r.sr == null || M.has(rkey(r)) || (r.base && !dup(r))).map(r => { const q = M.get(rkey(r)); if (!q) return spOff(r); used.add(rkey(r)); return spOn(r, q); });
  L.forEach(q => { const k = rkey(q); if (used.has(k)) return; used.add(k); const i = out.findIndex(r => X.nz(r.n) === X.nz(q.n) && colAll(r.c)), any = out.find(r => X.nz(r.n) === X.nz(q.n)) || out.find(r => r.cp) || {};
    if (q.c && i >= 0 && !isPk(q.c)) { const { u, ...b } = spOff(out[i]); out.splice(i + 1, 0, spOn({ ...b, c: q.c, tag: (b.tag || []).slice() }, q)); return; }
    const x = { n: q.n, c: q.c || '', reg: q.reg, tag: [] }; if (any.cp) { x.cp = any.cp; put(x, 'cpT', any.cpT); put(x, 'cpBy', any.cpBy); } out.push(spOn(x, q)); });
  return out;
}
const colAll = c => !c || /\d\s*colou?r|전\s*컬러|전\s*색상/i.test(c);
const stkCols = n => { const P = X.DATA.stock && X.DATA.stock.P[n]; return P ? Array.from(new Set(P.o.map(o => o.c).filter(Boolean))) : []; };
let REG = null, RM0 = {}; const regs = () => REG || (REG = fetch('price.json?v=' + Date.now()).then(r => r.json()).then(j => { const m = {}; j.P.forEach(p => { m[X.nz(p.n)] = p.o; }); RM0 = m; return m; }).catch(() => { REG = null; return {}; }));
const spTag = r => r.sr == null ? '' : '<span class="sp57">특가 ' + r.sr + '%' + (r.sb === 'b' && r.cp ? ' (쿠폰 전)' : '') + (r.st ? ' · ' + r.st : '') + '</span>';

// 특가 넣는 칸 — o {br, rows(): 지금 세일리스트 줄, L: 특가 목록, on(): 바뀔 때}
function spPanel(el, o) {
  const L = o.L; let qv = '', rm = {}; const bas = () => { const s = new Set(L.filter(q => q.sb).map(q => q.sb)); return s.size === 1 ? [...s][0] : s.size ? '' : cur; }; let cur = L[0] ? L[0].sb : 'b';
  el.innerHTML = '<label for="sq57">상품 검색</label><input type="text" id="sq57" autocomplete="off" placeholder="상품명 일부나 컬러 — 엑셀에서 ‘상품명 · 할인율’ 칸을 복사해 붙여도 돼요"><div class="rs57" id="rs57"></div>'
    + '<label>할인율 기준</label><div class="seg52" id="sb57"><button type="button" data-v="b">상품할인율 (쿠폰 전)</button><button type="button" data-v="f">쿠폰까지 적용한 최종 할인율</button></div><div class="hint52">쿠폰을 먼저 넣고, 그 쿠폰에 맞춘 상품할인율을 적으면 최종가가 바로 계산돼요.</div><div id="bk57"></div><div id="sl57"></div>';
  const inp = $('#sq57', el), seg = () => $$('#sb57 button', el).forEach(b => b.classList.toggle('on', b.dataset.v === bas()));
  const has = q => L.some(x => rkey(x) === rkey(q)), rowOf = q => o.rows().find(r => rkey(r) === rkey(q)), parent = q => rowOf(q) || (isPk(q.c) ? null : o.rows().find(r => X.nz(r.n) === X.nz(q.n) && colAll(r.c)) || o.rows().find(r => X.nz(r.n) === X.nz(q.n) && !isPk(r.c)));
  const regOf = q => { const p = parent(q); return p ? p.reg : isPk(q.c) ? pkReg(q) : rm[X.nz(q.n)] && Number(rm[X.nz(q.n)]); };
  const find = v => { const pq = /1\s*\+\s*1|\dpack|pack|투팩|\d\s*팩/i.test(v), t = v.replace(/1\s*\+\s*1|\d?\s*pack|투팩|\d\s*팩/ig, ' ').trim().split(/\s+/).map(X.nz).filter(Boolean); if (!t.length) return []; const hit = s => { const k = X.nz(s); return t.every(x => k.includes(x)); }, out = [], seen = {}; o.rows().forEach(r => { const k = rkey(r); if (!seen[k] && hit(r.n + ' ' + (r.c || ''))) { seen[k] = 1; out.push({ n: r.n, c: r.c || '', in: r }); } }); const nm = new Set(o.rows().map(r => X.nz(r.n))); names(o.br).forEach(x => { if (!nm.has(x.k) && !pq && hit(x.n + ' ' + stkCols(x.n).join(' '))) out.push({ n: x.n, c: '' }); }); names(o.br).forEach(x => { if (!hit(x.n)) return; pkList(x.n).map(p => p[0]).forEach(c => { const k = X.nz(x.n) + '|' + X.nz(c); if (!seen[k]) { seen[k] = 1; out.push({ n: x.n, c }); } }); }); if (pq && !out.some(x => isPk(x.c))) names(o.br).forEach(x => { if (hit(x.n)) out.push({ n: x.n, c: '2PACK (1+1)' }); }); return pq ? out.filter(x => isPk(x.c)) : out; };
  const res = () => { const R = find(qv); $('#rs57', el).innerHTML = !qv.trim() ? '' : R.length ? R.slice(0, 12).map((x, i) => '<button type="button" data-ad="' + i + '"' + (has(x) ? ' disabled' : '') + '><span><b>' + E(x.n) + '</b> ' + E(x.c) + '</span><em>' + (has(x) ? '넣음' : x.in ? '지금 최종 ' + (off(finOf(spOff(x.in)), x.in.reg) || 0) + '%' : '세일리스트에 없음') + '</em></button>').join('') + (R.length > 12 ? '<div class="hint52">외 ' + (R.length - 12) + '개 — 더 자세히 적어 보세요</div>' : '') : '<div class="hint52">찾는 상품이 없어요</div>'; return R; };
  const out = (q, i) => { const d = $('[data-o57="' + i + '"]', el); if (!d) return; const p = parent(q), reg = q.reg || regOf(q); if (q.r == null || q.r === '') { d.innerHTML = '<span class="muted">할인율을 적어 주세요</span>'; return; } if (!(q.r > 0 && q.r < 95)) { d.innerHTML = '<span class="no52">할인율을 확인해 주세요</span>'; return; } if (!reg) { d.innerHTML = '<span class="no52">정상가를 적어 주세요</span>'; return; }
    const all = o.rows(), like = p || all.find(r => r.cp) || {}, x = spOn({ n: q.n, c: q.c, reg, cp: like.cp, tag: [] }, q), f = finOf(x), b = p && (p.base || p.sr == null) ? finOf(spOff(p)) : null, bad = spBad(x);
    d.innerHTML = bad ? '<span class="no52">' + bad + '</span>' : '최종 <b>' + won(f) + '원</b> ' + off(f, reg) + '%' + (x.cp ? '<div class="sm muted">쿠폰 전 ' + won(x.sp) + '원 (' + off(x.sp, reg) + '%)</div>' : '') + (b != null && f >= b ? '<div class="wn52">세일리스트 가격(' + won(b) + '원)보다 안 싸요</div>' : ''); };
  const list = () => { seg(); $('#bk57', el).innerHTML = L.length > 1 ? '<div class="bk57"><input type="text" inputmode="decimal" id="br57" placeholder="할인율 %" aria-label="할인율 한 번에"><input type="text" id="bt57" maxlength="60" placeholder="특가 이름·기간 (예: 1차 12/21~26)" aria-label="이름·기간 한 번에"><button type="button" class="btn" id="bf57">빈 칸에 채우기</button></div>' : '';
    $('#sl57', el).innerHTML = L.map((q, i) => { const cs = stkCols(q.n), own = !!rowOf({ n: q.n, c: '' }) || !o.rows().some(r => X.nz(r.n) === X.nz(q.n)), p = parent(q); return '<div class="sr57"><div class="a"><b>' + E(q.n) + '</b>' + ((colAll(q.c) || q.pk) && cs.length > 1 && (own || q.pk) ? '<select data-k="c" data-i="' + i + '" aria-label="컬러">' + opts([[q.c0 || '', q.c0 || '전 컬러']].concat(cs.map(c => [c, c + '만'])), q.c) + '</select>' : '<span class="sm muted">' + E(q.c || '전 컬러') + '</span>') + '</div><input type="text" inputmode="decimal" data-k="r" data-i="' + i + '" value="' + (q.r == null ? '' : q.r) + '" placeholder="%" aria-label="' + E(q.n) + ' 특가 할인율"><input type="text" data-k="st" data-i="' + i + '" maxlength="60" value="' + E(q.st || '') + '" placeholder="이름·기간 (선택)" aria-label="특가 이름·기간">' + (p ? '' : '<label class="rg">정상가<input type="text" inputmode="numeric" data-k="reg" data-i="' + i + '" value="' + (q.reg || regOf(q) ? won(q.reg || regOf(q)) : '') + '" placeholder="적어 주세요"></label>') + '<div class="o" data-o57="' + i + '"></div><button type="button" class="x57" data-dl="' + i + '" aria-label="' + E(q.n) + ' 특가 빼기">✕</button></div>'; }).join('') || '<div class="hint52">아직 넣은 특가가 없어요. 위에서 상품을 찾아 눌러 주세요.</div>'; L.forEach(out); };
  const add = x => { if (has(x)) return false; const q = { n: x.n, c: x.c || '', sb: bas() || 'b', st: '' }; if (x.r != null) q.r = x.r; if (colAll(q.c)) { q.pk = 1; q.c0 = q.c; } const g = regOf(q); if (g) q.reg = g; L.push(q); return true; };
  const N = v => { const t = String(v).replace(/[,%\s원₩]/g, ''); return t === '' ? undefined : Number(t); };
  inp.oninput = e => { e.stopPropagation(); qv = inp.value; res(); };
  inp.onkeydown = e => { if (e.key !== 'Enter' || e.isComposing) return; e.preventDefault(); const x = find(qv).find(x => !has(x)); if (x) { add(x); list(); res(); o.on(); } };
  inp.addEventListener('paste', e => { const t = (e.clipboardData || {}).getData ? e.clipboardData.getData('text') : ''; if (!/[\n\t]/.test(t.trim())) return; e.preventDefault(); let ok = 0, no = [];
    t.split(/[\r\n]+/).forEach((l, li) => { const c = l.split('\t').map(s => s.trim()).filter(Boolean); if (!c.length) return; let r; for (let i = c.length - 1; i >= 0; i--) { const m = c[i].match(/^(\d{1,2}(?:\.\d+)?)\s*%$/) || (c.length > 1 && (/^0?\.\d+$/.test(c[i]) ? [0, Math.round(+c[i] * 1000) / 10] : c[i].match(/^(\d{1,2}(?:\.\d+)?)$/))); if (m) { r = +m[1]; c.splice(i, 1); break; } } if (r == null) { const m = l.match(/^(.*?)[\s:]+(\d{1,2}(?:\.\d+)?)\s*%\s*$/); if (m) { r = +m[2]; c.length = 0; c.push(m[1].trim()); } }
      let h = null, cc = ''; c.forEach(s => { if (!h) { const m = match(s.replace(/\(\s*\d+\s*colou?rs?\s*\)/ig, ''), o.br); if (m.ok) { h = m.n; cc = m.c.replace(/^\(\d+\s*colou?rs?\)$/i, ''); return; } } else if (!cc && stkCols(h).some(k => X.nz(k) === X.nz(s))) cc = s; }); if (!h) { if (li || r != null) no.push(c.join(' ') || l.trim()); return; }
      const rw = o.rows().find(q => X.nz(q.n) === X.nz(h) && (cc ? X.nz(q.c) === X.nz(cc) : colAll(q.c))), many = !cc && !rw ? o.rows().filter(q => X.nz(q.n) === X.nz(h)) : []; (many.length ? many.map(q => ({ n: h, c: q.c })) : [{ n: h, c: rw ? rw.c || '' : cc }]).forEach(x => { const was = L.find(q => rkey(q) === rkey(x)); if (was) { if (r != null) was.r = r; ok++; } else if (add({ ...x, r })) ok++; }); });
    list(); o.on(); $('#rs57', el).innerHTML = '<div class="hint52">' + ok + '개 넣었어요' + (no.length ? ' · <b>못 찾은 줄 ' + no.length + '개: ' + E(no.slice(0, 5).join(', ')) + (no.length > 5 ? ' 외' : '') + '</b>' : '') + '</div>'; });
  el.addEventListener('input', e => { const k = e.target.dataset.k; if (!k) { if (e.target.id !== 'sq57') e.stopPropagation(); return; } e.stopPropagation(); const i = +e.target.dataset.i, q = L[i]; if (k === 'c') return; if (k === 'st') q.st = e.target.value.trim(); else { const v = N(e.target.value); if (v === undefined) delete q[k]; else q[k] = v; } out(q, i); o.on(); });
  el.addEventListener('change', e => { e.stopPropagation(); if (e.target.dataset.k === 'c') { const q = L[+e.target.dataset.i]; if (L.some(x => x !== q && rkey(x) === rkey({ n: q.n, c: e.target.value }))) { e.target.value = q.c; return toast('같은 컬러가 이미 있어요'); } q.c = e.target.value; list(); o.on(); } });
  el.addEventListener('click', e => { let b; const t = s => e.target.closest(s);
    if ((b = t('[data-ad]'))) { const x = find(qv)[+b.dataset.ad]; if (x && add(x)) { list(); res(); o.on(); const n = $('#sl57 .sr57:last-child [data-k=r]', el); if (n) n.focus(); } }
    else if ((b = t('[data-dl]'))) { L.splice(+b.dataset.dl, 1); list(); res(); o.on(); }
    else if ((b = t('#sb57 button'))) { cur = b.dataset.v; L.forEach(q => { q.sb = cur; }); list(); o.on(); }
    else if (t('#bf57')) { const r = N($('#br57', el).value), s = $('#bt57', el).value.trim(); L.forEach(q => { if (r != null && q.r == null) q.r = r; if (s && !q.st) q.st = s; }); list(); o.on(); } else return; e.stopPropagation(); });
  list(); regs().then(m => { rm = m; L.forEach(q => { if (!q.reg) { const g = regOf(q); if (g) q.reg = g; } }); if (!el.contains(document.activeElement) || document.activeElement === inp) list(); });
  return { list, err() { const q = L.find(q => !(q.r > 0 && q.r < 95)); if (q) return q.n + ' 특가 할인율을 적어 주세요.'; const g = L.find(q => !(q.reg || regOf(q))); if (g) return g.n + ' 정상가를 적어 주세요.'; L.forEach(q => { const p = parent(q); if (p) q.reg = p.reg; else if (!q.reg) q.reg = regOf(q); }); const b = applySp(o.rows(), L).find(r => r.sr != null && spBad(r)); return b ? rlab(b) + ' — ' + spBad(b) + '. ‘상품할인율 (쿠폰 전)’인지 봐 주세요.' : ''; } };
}
const cpBox = (hint) => '<div class="g2 cp57"><div><label for="cq57">쿠폰 % 직접 입력</label><input type="text" id="cq57" maxlength="12" placeholder="예: 30 · 두 장 겹치면 30+5"></div><div><label for="cb57">쿠폰 분담</label>' + byBox('cb57', '') + '</div></div><div class="hint52" id="ch57">' + hint + '</div>';
const cpOn = (x, d) => { if (!d.cp) return x; const { fin, f0, cpT, cpBy, ...o } = x; o.cp = d.cp; put(o, 'cpT', d.cpT); put(o, 'cpBy', d.by || cpBy); return o; };
function spLines(a, b) { const A = {}, B = {}, L = []; spList(a).forEach(q => { A[rkey(q)] = q; }); b.filter(r => r.sr != null).forEach(r => { const k = rkey(r), o = A[k]; B[k] = 1; const s = r.sr + '%' + (r.sb === 'b' ? ' (쿠폰 전)' : '') + (r.st ? ' ' + r.st : ''); if (!o) L.push('특가 넣음 — ' + rlab(r) + ' ' + s + ' · 최종 ' + won(finOf(r)) + '원'); else if (o.r !== r.sr || o.sb !== r.sb || o.st !== (r.st || '')) L.push('특가 고침 — ' + rlab(r) + ' ' + o.r + '% → ' + s + ' · 최종 ' + won(finOf(r)) + '원'); }); Object.keys(A).forEach(k => { if (!B[k]) L.push('특가 뺌 — ' + rlab(A[k])); }); return L.length > 30 ? L.slice(0, 30).concat('외 ' + (L.length - 30) + '개') : L; }
// 이미 올린 세일리스트에 특가·쿠폰 넣기 (세일리스트가 없어도 특가만 넣을 수 있음)
function formSp(id) {
  const ev = nDoc(S.docs[id] || BDOC[id]), R0 = ev.sale ? ev.sale.rows : [], L = spList(R0), d = {};
  const D = dr_('특가 · 쿠폰 직접 넣기', E(chT(ev.ch, ev.t)) + ' · ' + perTxt(ev) + (R0.length ? ' · 세일리스트 ' + R0.length + '줄' : ''), '<h3 class="h57">쿠폰</h3>' + cpBox(R0.length ? '적으면 세일리스트 ' + R0.length + '줄 전부 이 쿠폰으로 바꾸고 최종가를 다시 계산해요. 비워 두면 그대로예요.' : '특가 상품에 같이 쓰이는 쿠폰이에요. 없으면 비워 두세요.') + '<h3 class="h57">특가</h3><div id="sp57"></div><div class="err" id="se57" role="alert"></div><div class="act52"><button class="btn pri" id="ss57">저장</button><button class="btn" id="sx57">취소</button></div>', true);
  const err = m => { $('#se57').textContent = m || ''; }, rows = () => R0.length ? R0.map(r => cpOn(r, d)) : [], base = rs => rs.map(r => cpOn(r, d)); let P = null;
  const mk = () => { P = spPanel($('#sp57'), { br: ev.br, rows: () => rows().concat(!R0.length && d.cp ? [{ n: '', c: '', cp: d.cp, cpT: d.cpT, cpBy: d.by, reg: 0 }] : []), L, on() { err(''); } }); };
  X.LOAD.then(() => { if ($('#sp57')) mk(); });
  const cp = () => { const v = cpIn($('#cq57').value); Object.assign(d, { cp: v.cp, cpT: v.cpT, by: byVal('cb57') || '', bad: v.bad || byVal('cb57') === null }); err(v.bad ? '쿠폰은 30 또는 30+5 처럼 적어 주세요.' : byVal('cb57') === null ? '쿠폰 분담은 0~100 사이 숫자로 적어 주세요.' : ''); if (P) P.list(); };
  byWire('cb57', () => $('#cq57').value); $('#cq57').oninput = () => { cp(); $('#cb57')._by87(); }; $('#cb57').onchange = cp; $('#cb57_b').oninput = $('#cb57_p').oninput = cp; $('#sx57').onclick = () => D.classList.remove('on'); D.oninput = D.onchange = D.onclick = null;
  const snap = J(R0.map(nRow));
  $('#ss57').onclick = async () => { if (!P) return; if (d.bad) return err(byVal('cb57') === null ? '쿠폰 분담은 0~100 사이 숫자로 적어 주세요.' : '쿠폰은 30 또는 30+5 처럼 적어 주세요.'); const m = P.err(); if (m) return err(m);
    const fx = cur => { let b = base(cur); const seed = !cur.length && d.cp ? [{ n: '', c: '', cp: d.cp, cpT: d.cpT, cpBy: d.by }] : []; const now = { n: F.nameOf(me()), t: Date.now() }, strip = r => { const { u, ...o } = nRow(r); return J(o); }, was = new Set(cur.map(strip)); return applySp(seed.concat(b), L).filter(r => r.n).map(r => was.has(strip(r)) ? r : d.cp && r.sr == null ? r : { ...nRow(r), u: now }); };
    const nx = fx(R0), ln = (d.cp ? ['쿠폰 전체 ' + (d.cpT || d.cp) + '%' + (d.by ? ' ' + d.by : '') + (d.cpT ? ' (실제 ' + d.cp + '%)' : '')] : []).concat(spLines(R0, nx)); if (!ln.length) return err('바뀐 게 없어요.');
    const b = $('#ss57'); b.disabled = true; err('저장 중…');
    try { await save(id, cur => { const cr = cur.sale ? cur.sale.rows : []; if (J(cr.map(nRow)) !== snap) throw new Conf('그사이 다른 사람이 세일리스트를 바꿨어요. 창을 닫고 다시 열어서 넣어 주세요.'); const r = fx(cr), sl = cur.sale || { v2: 1, src: '화면에서 넣음', cols: ['정상가', '판매가', '최종가'], rows: [], rules: [] }; return { next: { ...cur, sale: r.length ? { ...sl, rows: r } : null }, lines: ln }; }); D.classList.remove('on'); toast('저장했어요'); } catch (x) { err(errTxt(x)); b.disabled = false; } };
}

// ---------- 세일리스트 엑셀 올리기
const COLS = [['n', '상품명', ['상품명', '제품명', '품명', '아이템명', '스타일명', '상품', '제품', '아이템', 'product', 'productname']], ['c', '컬러·구성', ['컬러구성', '컬러', '색상', '컬러옵션', '옵션', '옵션명', '구성', 'color', 'option']],
  ['reg', '정상가', ['정상가', '소비자가', '정가', '최초판매가', '택가', 'tag가', '정상판매가', '소비자가격']], ['base', '판매가 (쿠폰 전)', ['판매가', '1차할인가', '할인가', '할인판매가', '세일가', '행사가', '셀러할인가', '일반세일가', '행사판매가', '판매가격', '할인적용가']],
  ['bdc', '1차 할인율', ['할인율', '1차할인율', '셀러할인율', '세일율', '상품할인율', '판매가할인율', '행사할인율']], ['sp', '특가', ['특가', '하루특가', '타임특가', '특가가격']], ['cp', '쿠폰 %', ['쿠폰율', '쿠폰', '쿠폰할인율', '상품쿠폰', '쿠폰할인']], ['cpBy', '쿠폰 분담', ['쿠폰분담', '분담', '분담율', '분담률', '쿠폰분담율', '쿠폰분담률']],
  ['fin', '최종가', ['최종가', '쿠폰적용가', '최종판매가', '최종할인가', '최종가격', '고객가', '쿠폰가', '실판매가', '최종혜택가']], ['fdc', '최종 할인율', ['최종할인율', '총할인율', '최종할인', '쿠폰적용할인율']], ['low', '최저가 여부', ['최저가', '최저가여부', '최저가ox']], ['tag', '태그·비고', ['태그', '비고', '메모', '특이사항']]];
const PRI = ['fdc', 'fin', 'cpBy', 'cp', 'low', 'sp', 'bdc', 'reg', 'base', 'n', 'c', 'tag'];
const hk = s => String(s == null ? '' : s).toLowerCase().replace(/[\s()\[\]·/%_\-:*※.\n\r]/g, '');
function fieldOf(h) { const k = hk(h); if (!k || k.length > 24) return ''; for (const f of COLS) if (f[2].includes(k)) return f[0]; for (const p of PRI) { const f = COLS.find(x => x[0] === p); if (f[2].some(a => a.length >= 3 && k.includes(a))) return p; } return ''; }
let XL = null;
function xl() { return XL || (XL = new Promise((ok, no) => { if (window.XLSX) return ok(window.XLSX); const s = document.createElement('script'); s.src = 'xlsx.core.min.js?v=0.20.3'; s.onload = () => ok(window.XLSX); s.onerror = () => { XL = null; no(new Error('엑셀 읽는 파일을 못 불러왔어요. 새로고침 후 다시 해 주세요.')); }; document.head.appendChild(s); })); }
async function readFile(f) {
  const Z = await xl(), buf = await f.arrayBuffer(); let wb;
  try { if (/\.(csv|tsv|txt)$/i.test(f.name)) { let t; try { t = new TextDecoder('utf-8', { fatal: true }).decode(buf); } catch (e) { t = new TextDecoder('euc-kr').decode(buf); } wb = Z.read(t, { type: 'string' }); } else wb = Z.read(buf, { type: 'array' }); }
  catch (e) { throw new Error(/password|encrypt/i.test(e.message) ? '암호가 걸린 엑셀이에요. 암호를 풀고 저장한 파일을 올려 주세요.' : '엑셀을 못 읽었어요 (' + e.message + ')'); }
  return wb.SheetNames.map(n => { const ws = wb.Sheets[n]; if (!ws || !ws['!ref']) return null; const R = Z.utils.decode_range(ws['!ref']), rows = []; const er = Math.min(R.e.r, R.s.r + 3000), ec = Math.min(R.e.c, R.s.c + 59);
    for (let r = R.s.r; r <= er; r++) { const a = []; for (let c = R.s.c; c <= ec; c++) { const x = ws[Z.utils.encode_cell({ r, c })]; let v = x ? x.v : null; if (x && x.t === 'e') v = null; if (x && x.t === 'n' && /%/.test((x.w || '') + (x.z || ''))) v = { p: Math.round(x.v * 1000) / 10 }; a.push(v == null || v === '' ? null : v); } rows.push(a); }
    (ws['!merges'] || []).forEach(m => { const v = (rows[m.s.r - R.s.r] || [])[m.s.c - R.s.c]; if (v == null) return; for (let r = m.s.r; r <= Math.min(m.e.r, er); r++) if (rows[r - R.s.r] && m.s.c - R.s.c < rows[0].length) rows[r - R.s.r][m.s.c - R.s.c] = v; });   // 세로로 합친 칸만 아래로 채움
    return { name: n, rows }; }).filter(x => x && x.rows.some(r => r.some(v => v != null)));
}
function detect(sh) { let best = { h: -1, sc: 0, map: {} }; sh.rows.slice(0, 25).forEach((r, i) => { const m = {}; r.forEach((v, c) => { const f = typeof v === 'string' ? fieldOf(v) : ''; if (f && m[f] == null) m[f] = c; }); const sc = Object.keys(m).length + (m.n != null ? 2 : 0); if (sc > best.sc) best = { h: i, sc, map: m }; }); if (best.map.n == null || Object.keys(best.map).length < 2) best.weak = true; return best; }
const cellN = v => { if (v == null) return undefined; if (typeof v === 'object' && v.p != null) return v.p; if (typeof v === 'number') return v; const m = String(v).replace(/[,\s₩원]/g, '').match(/^-?\d+(\.\d+)?%?$/); return m ? parseFloat(m[0]) : undefined; };
const pct = v => { const n = cellN(v); if (n == null) return undefined; return Math.round((typeof v === 'number' && n > 0 && n < 1 ? n * 100 : n) * 10) / 10; };
const str = v => v == null ? '' : typeof v === 'object' ? v.p + '%' : String(v).replace(/\s+/g, ' ').trim();
function parseRows(sh, h, map, br, dc) {
  const out = []; for (let i = h + 1; i < sh.rows.length; i++) { const r = sh.rows[i], g = k => map[k] == null ? null : r[map[k]], raw = str(g('n')); if (!raw || /^(합계|소계|총계|total)$/i.test(raw) || fieldOf(raw) === 'n') continue;
    const m = match(raw, br), x = { n: m.n, c: str(g('c')) || m.c, tag: str(g('tag')) ? [str(g('tag')).slice(0, 40)] : [] }, W = []; const pr = k => { const v = cellN(g(k)); return v != null && v > 0 ? Math.round(v) : undefined; };
    put(x, 'reg', pr('reg')); put(x, 'base', pr('base')); put(x, 'sp', pr('sp')); put(x, 'fin', pr('fin')); let bdc = pct(g('bdc')); const cv = g('cp'), cs = typeof cv === 'string' && /\d\s*%?\s*\+\s*\d/.test(cv) ? cpIn(cv) : {}, cp = dc && dc.cp || cs.cp || pct(cv), fdc = pct(g('fdc')); if (cp) x.cp = cp; put(x, 'cpT', dc && dc.cp ? dc.cpT : cs.cpT); if (cp) put(x, 'cpBy', dc && dc.by || str(g('cpBy')).slice(0, 20));
    const lv = g('low'), ls = typeof lv === 'boolean' ? (lv ? 'o' : 'x') : str(lv).toLowerCase(); if (/^(o|○|◯|y|yes|예|최저가|v|✓|true|참여)$/.test(ls)) x.low = true; else if (/^(x|✕|×|n|no|아니오|아님|false|불가)$/.test(ls)) x.low = false;
    let ra = 0; if (!x.reg && (bdc != null || fdc != null) && m.ok === true) { const g = isPk(x.c) ? pkReg(x) : Number(RM0[X.nz(x.n)]) || 0; if (g) { x.reg = g; ra = 1; } }   // 12/21 롯데온처럼 할인율만 있는 파일 → 정상가는 우리 정상가로
    if (!x.reg && x.base == null && x.fin == null && x.sp == null && bdc == null && fdc == null) continue;                  // 가격이 하나도 없는 줄(구분 제목 등)
    if (x.base == null && bdc != null && x.reg) x.base = Math.round(x.reg * (1 - bdc / 100) / 10) * 10; if (x.fin == null && fdc != null && x.reg) x.fin = Math.round(x.reg * (1 - fdc / 100) / 10) * 10; if (x.base == null && x.fin && x.cp && !x.sp) x.base = Math.round(x.fin / (1 - x.cp / 100)); if (x.base == null && !x.sp && x.fin) x.base = x.fin;
    const real = off(x.base, x.reg); if (bdc != null && real != null && Math.abs(bdc - real) > 1.01) W.push('할인율 칸(' + bdc + '%)과 판매가 계산(' + real + '%)이 달라요'); if (real != null) x.bdc = real; if (x.sp && x.reg) x.sdc = Math.round((1 - x.sp / x.reg) * 100);
    const auto = x.cp ? Math.round((x.sp || x.base) * (1 - x.cp / 100)) : null; if (auto && x.fin && Math.abs(x.fin - auto) / auto > .015) W.push('최종가가 쿠폰 계산(' + won(auto) + ')과 달라요'); if (fdc != null && x.reg && Math.abs(off(finOf(x), x.reg) - fdc) > 1.01) W.push('최종 할인율 칸(' + fdc + '%)과 달라요');
    let bad = ''; if (!x.reg) bad = (bdc != null || fdc != null) ? '정상가를 못 찾았어요 — 파일에 정상가 칸을 넣거나 재고 이름과 맞춰 주세요' : '정상가가 없어요'; else if (!x.base && !x.sp) bad = '판매가가 없어요'; else if (x.base > x.reg) bad = '판매가가 정상가보다 커요'; else if (finOf(x) > (x.sp || x.base)) bad = '최종가가 판매가보다 커요'; const fo = off(finOf(x), x.reg); if (!bad && fo > 65) W.push('최종 ' + fo + '% 할인 — 맞는지 봐 주세요');
    out.push({ x, W, bad, nm: m, line: i + 1, ra }); }
  const k = {}; out.forEach(o => { const q = X.nz(o.x.n) + '|' + X.nz(o.x.c); if (k[q]) o.W.push('같은 상품·컬러가 두 번 있어요'); k[q] = 1; }); return out;
}
// ---------- v93 (12/28 국주): 세일리스트 받기 — ① 올린 원본(플랫폼 양식 그대로) ② 지금 내용(화면에서 고친 것까지)을 엑셀로
// 원본은 promos/{행사id}__xl 문서 하나에 Bytes 로 (900KB까지 · 행사·특가 목록은 b·e0 칸으로 읽어서 이 문서는 안 잡힘) — 규칙 변경 없음 (promos = MD팀 쓰기 · 전 직원 읽기)
const XMAX = 900000, XID = id => id + '__xl';
const rhash = rows => { const t = J((rows || []).map(nRow)); let h = 5381; for (let i = 0; i < t.length; i++) h = ((h << 5) + h + t.charCodeAt(i)) | 0; return (h >>> 0).toString(36) + '.' + (rows || []).length; };
const fnSafe = s => String(s || '').replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim();
function dlBlob(blob, name) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }
async function exportSale(ev) { const Z = await xl(), H = ['상품명', '컬러/구성', '정상가', '판매가', '할인율(%)', '특가', '쿠폰(%)', '쿠폰 분담', '최종가', '최저가(O/X)', '태그'], R = ev.sale ? ev.sale.rows.map(spOff).map(r => [r.n, r.c, r.reg, r.base, r.bdc != null ? r.bdc : off(r.base, r.reg), r.sp, r.cpT || r.cp, r.cpBy, finOf(r), r.low === true ? 'O' : r.low === false ? 'X' : '', (r.tag || []).join(', ')]) : ev.items.map(n => [n]);
  const ws = Z.utils.aoa_to_sheet([H].concat(R)); ws['!cols'] = [30, 16, 11, 11, 10, 11, 9, 11, 11, 11, 18].map(w => ({ wch: w })); const wb = Z.utils.book_new(); Z.utils.book_append_sheet(wb, ws, '세일리스트');
  dlBlob(new Blob([Z.write(wb, { type: 'array', bookType: 'xlsx' })], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), fnSafe('세일리스트 ' + chT(ev.ch, ev.t) + ' ' + (ev.a || '').slice(5).replace('-', '')) + '.xlsx'); }
async function saveXl(id, f) { const { fs, db } = F, u = F.ST.user, k = Date.now().toString(36) + Math.random().toString(36).slice(2, 6), b = new Uint8Array(await f.arrayBuffer());
  await fs.setDoc(fs.doc(db, 'promos', XID(id)), { kind: 'salexl', pid: id, k, n: tx(f.name, 120), sz: f.size, ty: tx(f.type, 80), d: fs.Bytes.fromUint8Array(b), at: Date.now(), upd: { uid: u.uid, email: F.myEmail(), name: F.nameOf(u) }, updatedAt: fs.serverTimestamp() }); return k; }
async function getXl(id, up, btn) { const { fs, db } = F, t0 = btn.innerHTML; btn.disabled = true; btn.textContent = '받는 중…';
  try { const s = await fs.getDoc(fs.doc(db, 'promos', XID(id))), v = s.exists() ? s.data() : null; if (!v || !v.d) throw new Error('원본 파일이 없어요 (12/28 이전에 올린 세일리스트는 원본을 안 남겼어요)'); if (up.xk && v.k !== up.xk) throw new Error('저장된 원본이 지금 세일리스트와 짝이 안 맞아요 — 엑셀을 다시 올려 주세요');
    const x = (/\.([a-z0-9]+)$/i.exec(v.n || '') || [])[1] || 'xlsx'; dlBlob(new Blob([v.d.toUint8Array()], { type: v.ty || (x === 'csv' ? 'text/csv' : 'application/octet-stream') }), v.n || ('세일리스트.' + x)); btn.innerHTML = t0; }
  catch (e) { btn.innerHTML = t0; toast(e.code === 'permission-denied' ? '받을 권한이 없어요 — 회사 계정으로 로그인해 주세요' : e.message); } btn.disabled = false; }
function dlRow(p) { const s = p.sale; if (!s || !s.rows || !s.rows.length || !staff()) return ''; const up = s.up, hasX = !!(up && up.xk), edited = !!(up && up.rh && up.rh !== rhash(s.rows));
  return '<div class="dl93">' + (hasX ? '<button type="button" class="btn" data-dx93="' + p.id + '" title="플랫폼에 낸 양식 그대로 — ' + E(up.f) + '">' + ic93 + '올린 원본 받기<span>' + E(up.f.length > 28 ? up.f.slice(0, 26) + '…' : up.f) + '</span></button>' : '') + '<button type="button" class="btn" data-de93="' + p.id + '">' + ic93 + '지금 내용 엑셀로 받기<span>' + s.rows.length + '줄' + (edited || !hasX ? ' · 화면에서 고친 것까지' : '') + '</span></button>'
    + (edited && hasX ? '<div class="hint52" style="margin:6px 0 0;flex-basis:100%">올린 뒤 화면에서 고친 게 있어요. 원본 파일엔 반영 안 돼 있으니, 플랫폼에 다시 낼 땐 원본 양식에 고친 줄만 옮겨 주세요.</div>' : !hasX && up ? '<div class="hint52" style="margin:6px 0 0;flex-basis:100%">이 세일리스트는 원본 파일을 안 남겼을 때 올린 거예요. 다음에 올리는 것부터 원본도 받을 수 있어요.</div>' : '') + '</div>'; }
const ic93 = '<svg viewBox="0 0 24 24" aria-hidden="true" class="i93"><path d="M12 4v11M7 10l5 5 5-5M5 20h14"/></svg>';
document.addEventListener('click', async e => { const a = e.target.closest('[data-dx93]'), b = e.target.closest('[data-de93]'); if (!a && !b) return; e.preventDefault(); const id = (a || b).dataset[a ? 'dx93' : 'de93'], ev = nDoc(S.docs[id] || BDOC[id]);
  if (a) return getXl(id, (ev.sale && ev.sale.up) || {}, a); try { await exportSale(ev); } catch (x) { toast(x.message); } });
function formSale(id) {
  const ev = nDoc(S.docs[id] || BDOC[id]), has = ev.sale ? ev.sale.rows.length : 0, RN = {}, RNh = []; let shs = null, si = 0, det = null, rows = [], fname = '', mode = 'all', fobj = null; const SL = spList(ev.sale && ev.sale.rows), SL0 = SL.length, dc = {}; let SP = null, spo = SL0 > 0;
  const D = dr_('세일리스트 엑셀 올리기', E(chT(ev.ch, ev.t)) + ' · ' + perTxt(ev) + (has ? ' · 지금 ' + has + '줄' : ''), '<div id="u1"><label class="drop52" for="uf"><b>엑셀 파일 고르기</b><span>.xlsx · .xls · .csv — 끌어다 놓아도 돼요</span><input type="file" id="uf" accept=".xlsx,.xlsm,.xls,.csv"></label><div class="hint52">플랫폼에 낸 세일리스트를 그대로 올려도 돼요. ‘상품명 · 정상가 · 판매가(할인율) · 쿠폰 · 최종가’ 같은 칸 이름을 찾아서 읽어요. <button type="button" class="lk52" id="utp">' + (has ? '지금 세일리스트를 엑셀로 받기' : '빈 양식 받기') + '</button></div></div><div id="u2"></div><div id="uk" hidden>' + cpBox('파일에 쿠폰 칸이 없거나 다를 때만 적어 주세요. 적으면 파일의 쿠폰 칸 대신 모든 줄에 들어가요.') + '<div class="sb57"><button type="button" class="btn" id="uo57" aria-expanded="false">+ 특가 따로 넣기</button><span class="hint52" style="margin:0" id="un57"></span></div><div id="us57" hidden></div></div><div id="u3"></div><div class="err" id="ue" role="alert"></div>', true);
  byWire('cb57', () => $('#cq57').value);
  const err = m => { const e = $('#ue'); if (e) e.textContent = m || ''; }, key = rkey, strip = r => { const { u, ...o } = nRow(spOff(r)); return J(o); };
  const plan = cur => { const good = rows.filter(r => !r.bad).map(r => r.x), O = {}, N = {}; (cur || []).forEach(r => { (O[key(r)] = O[key(r)] || []).push(r); }); let add = 0, chg = 0; good.forEach(x => { N[key(x)] = 1; const o = O[key(x)]; if (!o) add++; else if (!o.some(q => strip(q) === strip(x))) chg++; }); const SK = new Set(SL.map(rkey)), gone = (cur || []).filter(r => !N[key(r)] && !(r.sr != null && SK.has(key(r)))); return { good, add, chg, gone, next: applySp(mode === 'all' ? good : (() => { const seen = {}; const L = (cur || []).map(r => { const k = key(r), q = good.find(x => key(x) === k); if (q && !seen[k]) { seen[k] = 1; return q; } return r; }); good.forEach(x => { if (!O[key(x)]) L.push(x); }); return L; })(), SL.filter(q => q.r > 0 && q.r < 95 && (q.reg || good.some(r => X.nz(r.n) === X.nz(q.n))))) }; };
  const sugs = () => { const m = {}; rows.forEach(r => { if (r.nm.ok === false && r.nm.sug) m[r.x.n] = r.nm.sug; }); return m; };
  const bulk = () => { const m = sugs(), k = Object.keys(m), L = RNh.length ? RNh[RNh.length - 1] : null; if (!k.length && !L) return '';
    return '<div class="bk87">' + (k.length ? '<button type="button" class="btn" id="bk87">추천 이름으로 ' + k.length + '개 한꺼번에 바꾸기</button><span class="hint52" style="margin:0">줄마다 ‘~로 바꾸기’에 나온 이름으로 전부 바꿔요. 추천이 틀린 건 바꾼 뒤 그 줄만 ‘수정’에서 고쳐 주세요.</span>' : '') + (L ? '<button type="button" class="lk52" id="bk87u">방금 바꾼 ' + L.n + '개 되돌리기</button>' : '') + '</div>'; };
  const draw = lite => {
    const sh = shs[si], hd = det.h >= 0 ? sh.rows[det.h] : [], bad = rows.filter(r => r.bad).length, nn = rows.filter(r => !r.bad && r.nm.ok === false).length, w = rows.filter(r => !r.bad && r.W.length).length, P = plan(ev.sale && ev.sale.rows), cn = c => { let s = ''; c++; while (c) { s = String.fromCharCode(65 + (c - 1) % 26) + s; c = Math.floor((c - 1) / 26); } return s; };
    const lab = (hd || []).map((v, c) => [String(c), cn(c) + ' · ' + (str(v) || '(제목 없음)').slice(0, 18)]);
    const A = {}; P.next.forEach(r => { if (r.sr != null) A[key(r)] = r; }); const spN = Object.keys(A).length, anyS = spN || rows.some(r => r.x.sp); $('#uk').hidden = false; if (!SP) SP = spPanel($('#us57'), { br: ev.br, rows: () => rows.filter(r => !r.bad).map(r => r.x), L: SL, on() { err(''); draw(true); } }); else if (!lite) SP.list();
    $('#us57').hidden = !spo; $('#uo57').setAttribute('aria-expanded', spo); $('#uo57').textContent = spo ? '특가 칸 접기' : '+ 특가 따로 넣기'; $('#un57').textContent = SL.length ? '따로 넣은 특가 ' + SL.length + '개' + (SL0 ? ' (저번에 넣은 것 그대로 이어받음)' : '') : '세일리스트와 다르게 MD와 협의한 특가가 있으면 여기에';
    if (!lite) $('#u2').innerHTML = (shs.length > 1 ? '<label for="us">시트</label><select id="us">' + opts(shs.map((s, i) => [String(i), s.name + ' (' + s.rows.length + '줄)']), String(si)) + '</select>' : '')
      + '<details class="map52"' + (det.weak || !rows.length ? ' open' : '') + '><summary>읽은 칸 ' + Object.keys(det.map).length + '개 · 제목 줄 ' + (det.h + 1) + '번째 — 다르게 읽었으면 여기서 바꾸기</summary><div class="g3"><div><label for="uh">제목 줄</label><input type="number" id="uh" min="1" max="' + sh.rows.length + '" value="' + (det.h + 1) + '"></div>' + COLS.map(f => '<div><label for="um_' + f[0] + '">' + f[1] + '</label><select id="um_' + f[0] + '" data-um="' + f[0] + '">' + opts([['', '— 없음 —']].concat(f[0] === 'cp' ? [['*', '직접 입력']] : f[0] === 'sp' ? [['*', '상품별로 직접 넣기']] : [], lab), f[0] === 'cp' && dc.cp || f[0] === 'sp' && spo && det.map.sp == null ? '*' : det.map[f[0]] == null ? '' : String(det.map[f[0]])) + '</select></div>').join('') + '</div></details>';
    $('#u3').innerHTML = (rows.length ? '<div class="pk52"><span><b>' + (rows.length - bad) + '</b>줄 올림</span>' + (has ? '<span>새로 <b>' + P.add + '</b></span><span>바뀜 <b>' + P.chg + '</b></span><span>파일에 없음 <b>' + P.gone.length + '</b></span>' : '') + (bad ? '<span class="no">못 올림 <b>' + bad + '</b></span>' : '') + (nn ? '<span class="wn">재고에 없는 이름 <b>' + nn + '</b></span>' : '') + (rows.some(r => r.ra) ? '<span>정상가 자동 <b>' + rows.filter(r => r.ra && !r.bad).length + '</b></span>' : '') + (w ? '<span class="wn">확인할 것 <b>' + w + '</b></span>' : '') + (spN ? '<span>따로 넣은 특가 <b>' + spN + '</b></span>' : '') + '</div>' + bulk() + (rows.some(r => r.ra && !r.bad) ? '<div class="hint52">파일에 정상가 칸이 없어서 <b>우리 정상가(가격 비교 기준)</b>로 채우고, 할인율로 판매가·최종가를 계산했어요. 플랫폼 정상가가 다르면 파일에 정상가 칸을 넣어 주세요.</div>' : '')
        + (has ? '<div class="seg52" id="umd"><button type="button" data-v="all" class="' + (mode === 'all' ? 'on' : '') + '">이 파일로 전부 바꾸기</button><button type="button" data-v="add" class="' + (mode === 'add' ? 'on' : '') + '">있는 건 고치고 새 것만 추가</button></div>' + (mode === 'all' && P.gone.length ? '<div class="hint52">빠지는 상품: ' + P.gone.slice(0, 8).map(r => E(rlab(r))).join(', ') + (P.gone.length > 8 ? ' 외 ' + (P.gone.length - 8) + '개' : '') + '</div>' : '') : '')
        + '<div class="tblw up52t"><table class="stbl sale"><tr><th>상품</th><th class="r">정상가</th><th class="r">판매가</th>' + (anyS ? '<th class="r">특가</th>' : '') + '<th class="r">쿠폰</th><th class="r">최종가</th><th>최저가</th></tr>' + rows.map((o, i) => [o, i]).sort((a, b) => (!!b[0].bad - !!a[0].bad) || ((b[0].W.length || b[0].nm.ok === false) - (a[0].W.length || a[0].nm.ok === false) ? (b[0].W.length || b[0].nm.ok === false ? 1 : 0) - (a[0].W.length || a[0].nm.ok === false ? 1 : 0) : 0) || a[1] - b[1]).map(([o, i]) => { const x = !o.bad && A[key(o.x)] || o.x, f = finOf(x); return '<tr class="' + (o.bad ? 'bad52' : '') + '"><td><b style="font-weight:500">' + E(x.n) + '</b>' + (x.c ? ' <span class="sm muted">' + E(x.c) + '</span>' : '') + (x.sr != null ? '<div class="tg">' + spTag(nRow(x)) + '</div>' : '') + (o.bad ? '<div class="no52">' + E(o.bad) + ' — 이 줄은 안 올라가요 (엑셀 ' + o.line + '줄)</div>' : '') + (o.nm.ok === false ? '<div class="wn52">재고에 없는 이름' + (o.nm.sug ? ' · <button type="button" class="lk52" data-fx="' + i + '">' + E(o.nm.sug) + ' 로 바꾸기</button>' : '') + '</div>' : '') + o.W.map(t => '<div class="wn52">' + E(t) + '</div>').join('') + '</td><td class="r" data-l="정상가">' + won(x.reg) + '</td><td class="r" data-l="판매가">' + won(x.base) + (x.bdc != null ? ' <span class="pc">' + x.bdc + '%</span>' : '') + '</td>' + (anyS ? '<td class="r" data-l="특가">' + won(x.sp) + '</td>' : '') + '<td class="r" data-l="쿠폰">' + cpShow(x) + (x.cp && x.cpBy ? '<div class="sm muted">' + E(x.cpBy) + '</div>' : '') + '</td><td class="r" data-l="최종가"><b>' + (isNaN(f) ? '—' : won(f)) + '</b>' + (off(f, x.reg) != null && !isNaN(f) ? ' <span class="pc">' + off(f, x.reg) + '%</span>' : '') + '</td><td data-l="최저가">' + (x.low ? '최저가' : x.low === false ? '아님' : '') + '</td></tr>'; }).join('') + '</table></div>'
        + '<div class="act52"><button class="btn pri" id="usv"' + (P.good.length ? '' : ' disabled') + '>' + P.next.length + '줄로 저장</button><button class="btn" id="ucx">취소</button></div>' : '<div class="empty50">읽을 수 있는 상품 줄이 없어요. 위에서 ‘상품명’과 가격 칸을 골라 주세요.</div>');
  };
  const ren = () => rows.forEach(r => { const to = RN[r.x.n]; if (to && r.nm.ok === false) { r.x.n = to; r.nm = { ok: true, n: to }; } });   // 다시 읽어도(쿠폰·칸 바꿈) 바꾼 이름 유지
  const reparse = lite => { rows = parseRows(shs[si], det.h, det.map, ev.br, dc); ren(); draw(lite === true); };
  const load = async f => { if (!f) return; err('읽는 중…'); try { await X.LOAD; await regs(); shs = await readFile(f); if (!shs.length) throw new Error('내용이 없는 파일이에요.'); fname = f.name; fobj = f; const ds = shs.map(detect); si = ds.reduce((b, d, i) => d.sc > ds[b].sc ? i : b, 0); det = ds[si]; if (det.h < 0) det.h = 0; err(''); reparse(); } catch (e) { err(e.message); } };
  D.oninput = e => { if (/^cb57_/.test(e.target.id)) { const bv = byVal('cb57'); dc.byBad = bv === null; dc.by = bv || ''; err(dc.byBad ? '쿠폰 분담은 0~100 사이 숫자로 적어 주세요.' : ''); if (shs) reparse(true); return; } if (e.target.id === 'cq57' && $('#cb57')._by87) $('#cb57')._by87(); if (e.target.id !== 'cq57' || !shs) return; const v = cpIn(e.target.value); Object.assign(dc, { cp: v.cp, cpT: v.cpT, bad: v.bad }); err(v.bad ? '쿠폰은 30 또는 30+5 처럼 적어 주세요.' : ''); const u = $('#um_cp'); if (u) u.value = dc.cp ? '*' : det.map.cp == null ? '' : String(det.map.cp); reparse(true); if (spo) SP.list(); };
  D.onchange = e => { const t = e.target; if (t.id === 'cb57') { const bv = byVal('cb57'); dc.byBad = bv === null; dc.by = bv || ''; if (shs) reparse(true); return; } if (t.id === 'cq57') return;
    if (t.id === 'um_cp' && t.value === '*') { $('#cq57').focus(); return; } if (t.id === 'um_cp' && dc.cp) { delete dc.cp; delete dc.cpT; $('#cq57').value = ''; } if (t.id === 'um_sp') { if (t.value === '*') { delete det.map.sp; spo = true; reparse(); $('#sq57').focus(); return; } }
    if (t.id === 'uf') { load(t.files[0]); t.value = ''; } else if (t.id === 'us') { si = +t.value; det = detect(shs[si]); if (det.h < 0) det.h = 0; reparse(); } else if (t.id === 'uh') { const h = Math.max(0, (+t.value || 1) - 1), m = {}; (shs[si].rows[h] || []).forEach((v, c) => { const f = typeof v === 'string' ? fieldOf(v) : ''; if (f && m[f] == null) m[f] = c; }); det = { h, map: m, weak: true }; reparse(); } else if (t.dataset.um) { if (t.value === '') delete det.map[t.dataset.um]; else det.map[t.dataset.um] = +t.value; det.weak = true; reparse(); } };
  const dz = D.querySelector('.drop52'); ['dragover', 'dragleave', 'drop'].forEach(v => dz.addEventListener(v, e => { e.preventDefault(); dz.classList.toggle('ov', v === 'dragover'); if (v === 'drop') load(e.dataTransfer.files[0]); }));
  D.onclick = async e => {
    if (e.target.id === 'utp') { try { await exportSale(ev); } catch (x) { err(x.message); } return; }
    if (e.target.id === 'uo57') { spo = !spo; draw(); if (spo) $('#sq57').focus(); return; }
    if (e.target.id === 'ucx') { D.classList.remove('on'); return; }
    const m = e.target.closest('#umd button'); if (m) { mode = m.dataset.v; draw(); return; }
    const fx = e.target.closest('[data-fx]'); if (fx) { const o = rows[+fx.dataset.fx], from = o.x.n, to = o.nm.sug; RN[from] = to; ren(); draw(); return; }
    if (e.target.id === 'bk87') { const m = sugs(), k = Object.keys(m); if (!k.length) return; RNh.push({ m: { ...RN }, n: rows.filter(r => m[r.x.n]).length }); Object.assign(RN, m); ren(); draw(); toast(RNh[RNh.length - 1].n + '줄 이름을 바꿨어요'); return; }
    if (e.target.id === 'bk87u') { const L = RNh.pop(); if (!L) return; Object.keys(RN).forEach(k => delete RN[k]); Object.assign(RN, L.m); reparse(); return; }
    if (e.target.id === 'usv') { if (dc.bad) return err('쿠폰은 30 또는 30+5 처럼 적어 주세요.'); if (dc.byBad) return err('쿠폰 분담은 0~100 사이 숫자로 적어 주세요.'); const se = SP ? SP.err() : ''; if (se) { spo = true; draw(); return err(se); } const b = e.target, snap = J(ev.sale && ev.sale.rows.map(nRow)), P = plan(ev.sale && ev.sale.rows); b.disabled = true; err('저장 중…'); const now = Date.now(), nm = F.nameOf(me());
      let xk = '', xn = ''; if (fobj && fobj.size <= XMAX) { try { xk = await saveXl(id, fobj); } catch (x) { xn = ' (원본 파일은 저장 못 함: ' + (x.code || x.message) + ')'; } } else if (fobj) xn = ' (원본 파일이 900KB 넘어서 원본은 안 남김)';
        try { await save(id, cur => { if (J(cur.sale && cur.sale.rows.map(nRow)) !== snap) throw new Conf('그사이 다른 사람이 세일리스트를 바꿨어요. 창을 닫고 다시 올려 주세요.');
          const base = cur.sale || { cols: ['정상가', '판매가', '최종가'], rules: [] }, sp = P.next.some(r => r.sp != null), v2 = !(cur.sale && !cur.sale.v2 && sp && !P.next.some(r => r.cp));
          return { next: { ...cur, sale: { ...base, v2, cols: v2 ? ['정상가', base.v2 && base.cols[1] || '판매가', '최종가'] : base.cols, rows: P.next, src: '엑셀 ‘' + fname + '’ 올린 것', up: { n: nm, t: now, f: fname, ...(xk ? { xk } : {}), rh: rhash(P.next) } } }, lines: ['세일리스트 엑셀 올림 (' + fname + ') — ' + P.next.length + '줄' + (has ? ' · 새로 ' + P.add + ' · 바뀜 ' + P.chg + (mode === 'all' ? ' · 빠짐 ' + P.gone.length : '') : '') + (dc.cp ? ' · 쿠폰 ' + (dc.cpT || dc.cp) + '% 직접 입력' : '')].concat(spLines(cur.sale && cur.sale.rows, P.next)) }; });
        D.classList.remove('on'); toast('세일리스트 ' + P.next.length + '줄을 올렸어요' + xn); } catch (x) { err(errTxt(x)); b.disabled = false; } }
  };
}

// ---------- 수정 기록 · 되돌리기
async function logHTML(id) {
  if (!staff()) return '<div class="pempty"><b>로그인하면 볼 수 있어요</b></div>'; const { fs, db } = F;
  const q = await fs.getDocs(fs.query(fs.collection(fs.doc(db, 'promos', id), 'log'), fs.orderBy('at', 'desc'), fs.limit(40)));
  if (!q.docs.length) return '<div class="pempty"><b>아직 고친 기록이 없어요</b>화면에서 고치기 시작한 12/16부터 남아요.</div>';
  return '<div class="log52">' + q.docs.map((d, i) => { const v = d.data(); return '<div class="lr52"><div class="lh52"><b>' + E(tx(v.by && v.by.name)) + '</b> <span>' + when(tms(v.at)) + '</span>' + (i && can() ? '<button type="button" class="lk52" data-bk52="' + d.id + '">이때로 되돌리기</button>' : i ? '' : '<span class="pill ok">지금 상태</span>') + '</div><ul>' + (v.txt || []).map(t => '<li>' + E(t) + '</li>').join('') + '</ul></div>'; }).join('') + '</div>';
}
async function restore(id, lid, btn) {
  if (!btn.dataset.ok) { btn.dataset.ok = 1; btn.textContent = '한 번 더 누르면 되돌려요'; return; } btn.disabled = true; const { fs, db } = F;
  try { const s = await fs.getDoc(fs.doc(db, 'promos', id, 'log', lid)), v = s.data(), K = X.slots && X.slots.K(id) || X.c62 && X.c62.K(id), n = (K ? K.n : nDoc)(JSON.parse(v.snap)); await save(id, () => ({ next: { ...n, del: false }, lines: [when(tms(v.at)) + ' ' + (v.by && v.by.name || '') + ' 저장본으로 되돌림'] }), K); toast('되돌렸어요'); drawLog(id, btn.closest('[data-logid]')); } catch (e) { toast(errTxt(e)); btn.disabled = false; }
}
async function drawLog(id, el) { const b = el || $('#log52'); if (!b) return; try { const h = await logHTML(id); if (b.isConnected && b.dataset.logid === id) b.innerHTML = h; } catch (e) { b.innerHTML = '<div class="pempty"><b>기록을 못 불러왔어요</b>' + E(e.code || e.message) + '</div>'; } }

// ---------- 행사 서랍에 끼우기 (index.html v52 연결부가 부름)
X.px = {
  saleTable, finOf,
  head(p) { return can() ? '<div class="hb52"><button type="button" class="btn" data-ev52="' + p.id + '">행사 수정</button><button type="button" class="btn" data-up52="' + p.id + '">세일리스트 올리기</button></div>' : ''; },
  foot(p) { return '<div class="pfoot">' + (p.upd ? '마지막 수정 <b>' + stamp(p.upd) + '</b> · <button type="button" class="lk52" data-ptab="log">수정 기록 보기</button>' : '화면에서 고친 적 없는 행사 (처음 옮겨 둔 일정 그대로)') + (can() ? '' : staff() ? ' · 수정은 MD팀만 할 수 있어요' : ' · 수정하려면 회사 계정으로 로그인') + '</div>'; },
  log(p) { setTimeout(() => drawLog(p.id), 0); return '<div id="log52" data-logid="' + p.id + '"><div class="sm muted">불러오는 중…</div></div>'; },
  saleTop(p) { const s = p.sale; return (s && s.up ? '<div class="sm" style="margin-bottom:8px"><b>' + stamp(s.up) + '</b> 엑셀로 올림</div>' : '') + dlRow(p) + (can() && s ? '<div class="hb52" style="margin:0 0 12px"><button type="button" class="btn" data-ar52="' + p.id + '">+ 상품 한 줄 추가</button><button type="button" class="btn" data-sp57="' + p.id + '">특가 · 쿠폰 직접 넣기</button></div>' : ''); },
  saleNone(p) { return can() ? '<b>이 행사 세일리스트가 아직 없어요</b>엑셀을 올리거나 한 줄씩 넣어 주세요.<div class="hb52" style="justify-content:center;margin-top:12px"><button type="button" class="btn pri" data-up52="' + p.id + '">엑셀 올리기</button><button type="button" class="btn" data-ar52="' + p.id + '">한 줄씩 넣기</button><button type="button" class="btn" data-sp57="' + p.id + '">특가만 넣기</button></div>' : '<b>이 행사 세일리스트가 아직 없어요</b>MD팀이 올리면 여기에 보여요.'; }
};

// ---------- 프로모션 페이지: 행사 추가 버튼 · 최근 수정 · 줄마다 수정 시각
function bar() {
  if (!F) return ''; const st = F.ST; if (!st.ready || (staff() && !S.ready)) return '<div class="bar52">불러오는 중…</div>';
  if (!staff()) return '<div class="bar52"><span>' + (st.user ? '회사 계정(@pillowbook.kr)이 아니에요. ' : '') + '회사 계정으로 로그인해야 MD팀이 새로 올리고 고친 행사까지 보여요.</span><button type="button" class="btn" data-login50>로그인</button></div>';
  if (S.err) return '<div class="bar52 no">행사 저장소를 못 열었어요 (' + E(S.err) + ')' + (/permission/.test(S.err) ? ' — Firestore 규칙(v52)을 아직 게시 안 한 상태예요. 지금은 처음 옮겨 둔 일정만 보여요.' : '') + '</div>';
  const L = Object.keys(S.docs).map(id => ({ id, d: S.docs[id], u: S.raw[id] })).concat(X.slots ? X.slots.recent() : []).sort((a, b) => b.u.t - a.u.t), l = L[0];
  return '<div class="bar52' + (S.open ? ' op52' : '') + '"><div class="bt52"><span>' + (l ? '최근 수정 <b>' + E(chT(l.d.ch, l.d.t)) + '</b>' + (l.d.del ? ' (지움)' : '') + ' · ' + stamp(l.u) : '아직 화면에서 고친 게 없어요.') + (can() ? '' : ' · <span class="muted">추가·수정은 MD팀만' + (mdOrg() ? '' : ' — MD팀인데 버튼이 없으면 관리자에게 팀 지정을 부탁해 주세요(휴가 › 구성원·결재선)') + '</span>') + '</span>' + (L.length ? '<button type="button" class="lk52" data-rc52>' + (S.open ? '접기' : '최근 수정 ' + Math.min(L.length, 12) + '개 보기') + '</button>' : '') + (F.isAdminMe() ? '<button type="button" class="lk52" data-ex52 title="판매 업데이트 때 Claude에게 주면 행사 결과까지 자동 계산돼요">행사 파일 받기</button>' : '') + '</div>'
    + (S.open ? '<div class="rl52">' + L.slice(0, 12).map(x => '<div><button type="button" class="lk52" ' + (x.d.del ? 'disabled' : (x.slot ? 'data-slot="' : 'data-promo="') + x.id + '"') + '>' + E((x.d.br === '레세터' ? '레세터 · ' : '') + chT(x.d.ch, x.d.t)) + '</button><span>' + stamp(x.u) + '</span>' + (x.d.del ? '<em>지움</em>' + (can() ? '<button type="button" class="lk52" data-un52="' + x.id + '">되살리기</button>' : '') : '') + '</div>').join('') + '</div>' : '') + '</div>';
}
const r0 = X.R.promo; X.R.promo = function () { let h = r0.apply(this, arguments); if (can()) h = h.replace('<a class="btn" href="#calendar">', '<button type="button" class="btn pri" data-new52>' + X.ic('plus') + '행사 추가</button><a class="btn" href="#calendar">'); return h.replace('<div class="c pf47', bar() + '<div class="c pf47'); }; X.R.promo_c = X.R.promo;
const a0 = X.A.promo; X.A.promo = function () { a0.apply(this, arguments); X.PROMO.forEach(p => { if (!p.upd) return; const td = $('tr.prow[data-promo="' + p.id + '"] td:nth-child(2)'); if (td && !td.querySelector('.up52')) td.insertAdjacentHTML('beforeend', '<div class="up52">수정 ' + stamp(p.upd) + '</div>'); }); }; X.A.promo_c = X.A.promo;

document.addEventListener('click', e => {
  const t = s => e.target.closest(s); let b;
  if (t('[data-new52]')) return formEvent(null); if ((b = t('[data-ev52]'))) return formEvent(b.dataset.ev52); if ((b = t('[data-up52]'))) return formSale(b.dataset.up52); if ((b = t('[data-ar52]'))) return formRow(b.dataset.ar52, null); if ((b = t('[data-sp57]'))) return formSp(b.dataset.sp57);
  if ((b = t('[data-sf57]'))) { const w = b.parentNode, tb = w.nextElementSibling; $$('button', w).forEach(x => x.classList.toggle('on', x === b)); tb.classList.toggle('so57', !!b.dataset.sf57); return; }
  if ((b = t('[data-er52]'))) return formRow($('#pdr').dataset.pid, +b.dataset.er52); if ((b = t('[data-bk52]'))) return restore(b.closest('[data-logid]').dataset.logid, b.dataset.bk52, b);
  if (t('[data-rc52]')) { S.open = !S.open; const o = $('.bar52'); if (o) o.outerHTML = bar(); return; }
  if ((b = t('[data-un52]'))) { b.disabled = true; save(b.dataset.un52, cur => ({ next: { ...cur, del: false }, lines: ['지운 것 되살림'] }), X.slots && X.slots.K(b.dataset.un52)).then(() => toast('되살렸어요')).catch(x => { toast(errTxt(x)); b.disabled = false; }); return; }
  if (t('[data-ex52]')) { const d = new Date(), un = p => { const { upd, ...o } = p; return o; }, P = X.PROMO.map(un), C = (X.CLR || []).map(un), a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([J({ src: '그룹웨어 프로모션 캘린더에서 받음 ' + when(+d), P, C }, null, 1)], { type: 'application/json' })); a.download = 'promo_' + z2(d.getMonth() + 1) + z2(d.getDate()) + '_' + z2(d.getHours()) + z2(d.getMinutes()) + '.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }
});

// ---------- 모양
const css = document.createElement('style'); css.id = 'v52'; css.textContent = `
.bar52{font-size:12.5px;color:var(--ink2);background:rgba(255,255,255,.55);border:1px solid rgba(255,255,255,.85);border-radius:16px;padding:10px 16px;margin-bottom:12px;line-height:1.6}
.bar52:not(:has(.bt52)){display:flex;flex-wrap:wrap;gap:8px 14px;align-items:center;justify-content:space-between}.bar52.no{color:#B42318}
.bt52{display:flex;flex-wrap:wrap;gap:4px 16px;align-items:center}.bt52>span:first-child{flex:1 1 280px;min-width:0}.bar52 b{font-weight:600;color:var(--ink)}
.rl52{margin-top:8px;border-top:1px solid var(--line);padding-top:6px}.rl52>div{display:flex;flex-wrap:wrap;gap:2px 12px;padding:4px 0;align-items:baseline}.rl52 span{color:var(--ink3);font-size:12px}.rl52 em{font-style:normal;color:#B42318;font-size:12px}
.lk52{font:inherit;font-size:12.5px;font-weight:600;color:var(--ink);background:none;border:0;padding:4px 2px;text-decoration:underline;text-underline-offset:3px;text-decoration-color:var(--line-2);cursor:pointer;text-align:left}.lk52:hover{text-decoration-color:currentColor}.lk52:disabled{color:var(--ink3);text-decoration:none;cursor:default}
.lw47{white-space:nowrap}.up52{font-size:11.5px;color:var(--ink3);margin-top:3px}
.dl93{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 12px}.dl93 .btn{height:auto;min-height:34px;padding:6px 14px;font-size:12.5px;display:inline-flex;align-items:center;gap:6px}.dl93 .btn span{font-weight:400;color:var(--ink2);font-size:11.5px;margin-left:2px}.i93{width:15px;height:15px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}.hb52{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px}.hb52 .btn{height:34px;font-size:12.5px;padding:0 14px}
#drawer.w52{width:min(860px,96vw)}
.f52 .g2{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:0 14px}.f52 .g3{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:0 12px}
.f52 input[type=date],.f52 input[type=time],.f52 input[type=datetime-local],.f52 input[type=number]{width:100%;font:inherit;font-size:13.5px;border:1px solid var(--line-2);border-radius:12px;padding:9px 10px;background:#fff;outline:0;min-width:0}
.f52 input:focus-visible,.f52 select:focus-visible,.f52 textarea:focus-visible,.f52 button:focus-visible,.lk52:focus-visible{outline:2px solid #2563EB;outline-offset:1px}
.dt52{display:grid;grid-template-columns:minmax(0,1.35fr) minmax(0,1fr);gap:6px}
.seg52{display:flex;flex-wrap:wrap;gap:6px}.seg52 button{font:inherit;font-size:12.5px;font-weight:600;padding:8px 14px;border-radius:999px;border:1px solid var(--line-2);background:#fff;color:var(--ink2)}.seg52 button.on{background:#111;color:#fff;border-color:#111}
.h57{font-size:14px;font-weight:600;margin:22px 0 0}.h57:first-child{margin-top:0}.sp57{background:#FDE7E4!important;color:#B3261E!important}html.dark .sp57{background:#4a1f1b!important;color:#FFB4A8!important}.so57 tr[data-i]:not(.hs57){display:none}
.sb57{display:flex;flex-wrap:wrap;align-items:center;gap:6px 12px;margin:14px 0 4px}#us57{border:1px solid var(--line);border-radius:14px;padding:2px 14px 12px;margin:8px 0 4px}
.rs57{display:grid;gap:2px;margin-top:6px}.rs57 button{display:flex;justify-content:space-between;gap:12px;align-items:center;text-align:left;font-size:13px;padding:8px 12px;border-radius:10px;color:var(--ink);background:rgba(17,17,17,.035)}.rs57 button:hover:not(:disabled){background:rgba(17,17,17,.08)}.rs57 b{font-weight:500}.rs57 em{font-style:normal;font-size:12px;color:var(--ink3);white-space:nowrap}.rs57 button:disabled{opacity:.55}html.dark .rs57 button{background:rgba(255,255,255,.06)}
.bk57{display:grid;grid-template-columns:110px minmax(0,1fr) auto;gap:8px;margin-top:12px}.bk57 .btn{height:auto}.sr57{display:grid;grid-template-columns:minmax(0,1.5fr) 72px minmax(0,1.1fr) minmax(0,1.25fr) 32px;gap:8px 10px;align-items:center;padding:10px 0;border-top:1px solid var(--line)}#sl57{margin-top:12px}.sr57 .a b{display:block;font-size:13px;font-weight:500}.sr57 .a select{margin-top:4px;padding:5px 8px;font-size:12px}.sr57 .o{font-size:12.5px;line-height:1.5}.sr57 .o b{font-weight:600}.sr57 .rg{grid-column:2/4;grid-row:2;display:flex!important;align-items:center;gap:8px;margin:0!important;white-space:nowrap;font-size:12px}.x57{width:32px;height:32px;border-radius:50%;color:var(--ink3)}
@media(max-width:760px){.sr57{grid-template-columns:72px minmax(0,1fr) 32px}.sr57 .a{grid-column:1/3}.sr57 .x57{grid-column:3;grid-row:1}.sr57 .o{grid-column:1/4}.sr57 .rg{grid-column:1/4;grid-row:auto}.bk57{grid-template-columns:90px minmax(0,1fr)}.bk57 .btn{grid-column:1/3;padding:9px}}
.hint52{font-size:12px;color:var(--ink3);line-height:1.6;margin-top:6px}.hint52 b{color:#B45309;font-weight:600}.hint52:empty{margin:0}
.chips52{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:8px}.chip52{display:inline-flex;align-items:center;gap:4px;font-size:12.5px;background:rgba(17,17,17,.06);border-radius:999px;padding:3px 4px 3px 12px}.chip52.no{background:#FEF3E2}.chip52 em{font-style:normal;color:#B45309;font-size:11px}.chip52 button{width:24px;height:24px;border-radius:50%;font-size:11px;color:var(--ink3)}
.add52{display:flex;gap:8px}.add52 .btn{flex:none;height:auto}
.sub52{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr) 34px;gap:6px;margin-bottom:10px}.sub52 input[type=text]{grid-column:1/3}.sub52 [data-sx]{grid-column:3;grid-row:1;color:var(--ink3)}
.act52{display:flex;flex-wrap:wrap;gap:8px;margin-top:8px}.del52{margin-left:auto;color:#B42318}.sum52{font-size:13px;margin-top:8px}.sum52 b{font-weight:600}
.drop52{display:flex!important;flex-direction:column;align-items:center;gap:4px;border:1.5px dashed var(--line-2);border-radius:18px;padding:26px 16px!important;cursor:pointer;text-align:center;background:rgba(255,255,255,.5);margin-top:0!important}.drop52.ov{border-color:#111;background:#fff}.drop52 b{font-size:14px;color:var(--ink)}.drop52 span{font-weight:400}.drop52 input{position:absolute;opacity:0;width:1px;height:1px}.drop52:focus-within{outline:2px solid #2563EB}
.map52{margin:14px 0;border:1px solid var(--line);border-radius:14px;padding:10px 14px}.map52 summary{cursor:pointer;font-size:12.5px;font-weight:600}.map52 label{margin-top:10px!important}
.pk52{display:flex;flex-wrap:wrap;gap:6px 18px;font-size:13px;margin:14px 0 10px}.pk52 b{font-size:16px;font-weight:600}.pk52 .no,.no52{color:#B42318}.pk52 .wn,.wn52{color:#B45309}.no52,.wn52{font-size:12px;line-height:1.5}.wn52 .lk52{color:#B45309;padding:0}.bad52{opacity:.75}.up52t{margin-top:12px;max-height:46vh;overflow:auto}.bk87{display:flex;flex-wrap:wrap;align-items:center;gap:6px 12px;margin:4px 0 8px}.bk87 .btn{padding:7px 12px;font-size:13px}
.by87{display:flex;gap:8px;margin-top:6px}.by87 label{display:flex;align-items:center;gap:6px;flex:1;min-width:0;margin:0;font-size:12.5px;font-weight:500}.by87 label span{flex:none;color:var(--ink2)}.by87 input{min-width:0;width:100%}.by87h{margin-top:4px}.by87[hidden],.by87h[hidden]{display:none!important}
.log52 .lr52{padding:12px 0;border-bottom:1px solid var(--line)}.lh52{display:flex;flex-wrap:wrap;gap:4px 10px;align-items:center;font-size:13px}.lh52 b{font-weight:600}.lh52 span:not(.pill){color:var(--ink3)}.lh52 .lk52{margin-left:auto}.log52 ul{margin:4px 0 0;padding-left:18px;font-size:12.5px;color:var(--ink2);line-height:1.6;list-style:disc}
#toast52{position:fixed;left:50%;bottom:28px;transform:translate(-50%,20px);background:#111;color:#fff;font-size:13px;font-weight:500;padding:11px 18px;border-radius:999px;opacity:0;pointer-events:none;transition:.2s;z-index:120;max-width:92vw}#toast52.on{opacity:1;transform:translate(-50%,0)}
html.dark .acct50{background:rgba(255,255,255,.05);border-color:rgba(255,255,255,.1)}html.dark .bar52{background:rgba(30,30,30,.82);border-color:rgba(255,255,255,.08)}html.dark .f52 input,html.dark .f52 select,html.dark .f52 textarea,html.dark .seg52 button,html.dark .drop52.ov{background:#1d1d1d!important;color:var(--ink);border-color:rgba(255,255,255,.16)!important;color-scheme:dark}html.dark .seg52 button.on{background:#ECECEA!important;color:#111}html.dark .drop52{background:rgba(255,255,255,.03)}html.dark .chip52{background:rgba(255,255,255,.1)}html.dark .chip52.no{background:rgba(240,170,80,.18)}html.dark .chip52 em,html.dark .wn52,html.dark .pk52 .wn,html.dark .hint52 b,html.dark .wn52 .lk52{color:#F3B562}html.dark .no52,html.dark .pk52 .no,html.dark .del52,html.dark .bar52.no,html.dark .rl52 em,html.dark .f52 .err{color:#FF9A8B}html.dark #toast52{background:#ECECEA;color:#111}
@media(max-width:760px){#drawer.w52{width:100vw}.f52 .g3{grid-template-columns:repeat(2,minmax(0,1fr))}.f52 input:not([type=checkbox]):not([type=file]),.f52 select,.f52 textarea{font-size:16px!important}.dt52{grid-template-columns:minmax(0,1fr)}.sub52{grid-template-columns:minmax(0,1fr) 34px}.sub52 input[type=text]{grid-column:1}.sub52 [data-sx]{grid-column:2}.sub52 input[type=datetime-local]{grid-column:1/-1}.del52{margin-left:0}.lk52{padding:8px 2px}.f52{padding-bottom:110px!important}.up52t{max-height:none}}
@media(prefers-reduced-motion:reduce){#toast52{transition:none}}
`; document.head.appendChild(css);

X.pfs = { F, S, $, $$, E, J, tx, num, DAY, DT, put, can, staff, when, stamp, tms, me, save, errTxt, Conf, match, names, dlist, dr_, opts, toast, readFile, cellN, str, hk, off, finOf, won, drawLog, apply, BRS, CHS, ID, xl, formEvent };
window.addEventListener('pb-auth', listen); window.addEventListener('pb-org', apply);
if (F) { if (F.ST.ready) listen(); else apply(); }
if (X.cur && X.cur.id === 'promo') redraw();
})();
