// 캘린더 일정 등록 — v77 (12/22 국주): 예시 일정은 지우고, 연차·반차·미팅·촬영·품평·외근 같은 일정을 직접 올려서 전 직원이 같이 봄.
// 휴가 신청(결재)을 쓰기 전에도 연차·반차를 여기 올릴 수 있음 → 휴가 화면 연차 표에서 '캘린더 등록' 으로 같이 셈(같은 사람·같은 날 휴가 신청이 있으면 그쪽만).
// 저장: cal/{자동}: cat(leave|meet|shoot|launch|out|etc), sub(연차|오전 반차|오후 반차 — 휴가만), t, d, e(끝나는 날), tm(시간 글자), who[메일], note, by{uid,name,email}, upd{…}, createdAt, updatedAt
// 권한(규칙 v77): 보기·올리기 = 전 직원 / 고치기·지우기 = 올린 사람 · 관리자
(function () {
'use strict';
const X = window.PBX, F = window.PBFS, B = window.PBF; if (!X || !F || !B) return;
const { E, $, $$ } = B, ST = F.ST, fs = F.fs;
const Q = { docs: {}, err: '', on: false }; let un = null;
const KIND = [['연차', 'leave'], ['오전 반차', 'leave'], ['오후 반차', 'leave'], ['경조사', 'leave'], ['미팅', 'meet'], ['촬영', 'shoot'], ['품평·런칭', 'launch'], ['외근·출장', 'out'], ['기타', 'etc']];
const CATN = { leave: '휴가', meet: '미팅', shoot: '촬영', launch: '품평·런칭', out: '외근·출장', etc: '기타' };
const COL = { leave: 'var(--cat-leave)', meet: 'var(--cat-meet)', shoot: 'var(--cat-shoot)', launch: 'var(--cat-launch)', out: '#7A6A9E', etc: '#8A8A8A' };
const ymd = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const DT = s => /^\d{4}-\d{2}-\d{2}$/.test(s || '');
const addD = (s, n) => { const d = new Date(s + 'T00:00:00'); d.setDate(d.getDate() + n); return ymd(d); };
const mail = () => (F.myEmail() || '').toLowerCase(), uid = () => ST.user && ST.user.uid;
const nm = e => F.nameByEmail(e) || e.split('@')[0];
const mine = c => ST.user && c.by && c.by.uid === uid(), canEd = c => mine(c) || F.isAdminMe();
const endOf = c => DT(c.e) && c.e >= c.d ? c.e : c.d;
const kindOf = c => c.cat === 'leave' ? (c.sub || '연차') : (KIND.find(k => k[1] === c.cat) || ['기타'])[0];
const label = c => c.cat === 'leave' ? (c.who || []).map(nm).join('·') + ' ' + (c.sub || '연차') + (c.t ? ' · ' + c.t : '') : (c.tm ? c.tm + ' ' : '') + (c.t || kindOf(c));
const list = () => Object.keys(Q.docs).map(id => ({ id, ...Q.docs[id] })).filter(c => DT(c.d)).sort((a, b) => a.d < b.d ? -1 : a.d > b.d ? 1 : (a.tm || '') < (b.tm || '') ? -1 : 1);
const on = iso => list().filter(c => c.d <= iso && endOf(c) >= iso);
const wd = (a, b) => { let n = 0; for (let d = a; d <= b; d = addD(d, 1)) { const w = new Date(d + 'T00:00:00').getDay(); if (w && w < 6) n++; } return n; };
// v85: 경조사(연차에서 안 빠짐, 휴일 포함해서 셈) · led = 연차관리대장에 이미 반영된 휴가 (MD캘린더 시트에서 옮긴 것 — 연차 표에서 다시 빼지 않음)
const HALF = s => s === '오전 반차' || s === '오후 반차';
const daysOf = c => c.cat !== 'leave' ? 0 : HALF(c.sub) ? 0.5 : c.sub === '경조사' ? Math.round((new Date(endOf(c) + 'T00:00:00') - new Date(c.d + 'T00:00:00')) / 864e5) + 1 : wd(c.d, endOf(c));

function listen() {
  if (un) { un(); un = null; } Q.docs = {}; Q.err = ''; Q.on = false;
  if (!ST.staff) return paint();
  un = fs.onSnapshot(fs.query(fs.collection(F.db, 'cal'), fs.orderBy('d', 'desc'), fs.limit(1500)), s => { const m = {}; s.docs.forEach(d => { m[d.id] = d.data(); }); Q.docs = m; Q.err = ''; Q.on = true; paint(); window.dispatchEvent(new Event('pb-cal')); }, e => { Q.err = e.code || e.message; Q.on = false; paint(); });
}

// ---------- 그리기: 캘린더 칸 · 홈 '이번 주'
function evHTML(c) { return '<div class="ev cal77" data-c="' + c.cat + '" data-cal="' + c.id + '" style="border-left-color:' + (COL[c.cat] || '#888') + ';cursor:pointer" title="' + E(kindOf(c) + ' · ' + label(c) + (c.note ? ' — ' + c.note : '') + ' (올린 사람 ' + (c.by && c.by.name || '?') + ')') + '">' + E(label(c)) + '</div>'; }
function put(el, iso) { $$('.cal77', el).forEach(x => x.remove()); if (!iso || !ST.staff) return; on(iso).forEach(c => el.insertAdjacentHTML('beforeend', evHTML(c))); }
function paint() {
  const id = X.cur && X.cur.id;
  if (id === 'calendar') { $$('#calG .cd[data-d]').forEach(c => put(c, c.dataset.d)); const b = $('[data-cal77]'); if (b) b.title = ST.staff ? '' : '회사 계정으로 로그인하면 일정을 올릴 수 있어요'; const w = $('#calw77'); if (w) w.innerHTML = warn(); }
  if (id === 'home') { const t = X.TODAY || ymd(new Date()); $$('#hWk .d').forEach((c, i) => put(c, addD(t, i))); }
}
const warn = () => !ST.ready || !ST.staff ? '' : Q.err ? '<div class="mock-note" style="border-style:solid;margin-bottom:12px"><span>일정을 불러오지 못했어요 (' + E(Q.err) + ')' + (/permission/.test(Q.err) ? ' — Firestore 규칙 v77 게시 전이에요. 게시하면 바로 돼요.' : '') + '</span></div>' : '';

// ---------- 보기
function view(id) {
  const c = Q.docs[id] && { id, ...Q.docs[id] }; if (!c) return; if (canEd(c)) return form(id);
  const dr = F.drawer(); dr.dataset.n50 = ''; dr.dataset.ap68 = '';
  dr.innerHTML = '<button class="x" aria-label="닫기">✕</button><div class="hd"><span class="pill dk" style="background:' + (COL[c.cat] || '#111') + '">' + E(kindOf(c)) + '</span><h2 style="font-size:20px;font-weight:600;letter-spacing:-.02em;margin:10px 40px 6px 0">' + E(label(c)) + '</h2><div class="sm muted">' + per(c) + '</div></div>'
    + '<div class="bd"><dl class="dl77">' + ((c.who || []).length ? '<dt>' + (c.cat === 'leave' ? '누가' : '참석') + '</dt><dd>' + c.who.map(e => E(nm(e))).join(', ') + '</dd>' : '') + (c.note ? '<dt>메모</dt><dd style="white-space:pre-wrap">' + E(c.note) + '</dd>' : '') + (c.led ? '<dt>연차</dt><dd>연차관리대장에 이미 반영된 휴가라 연차 표에서 다시 빼지 않아요</dd>' : c.cat === 'leave' && c.sub === '경조사' ? '<dt>연차</dt><dd>경조사는 연차에서 빠지지 않아요</dd>' : '') + '<dt>올린 사람</dt><dd>' + E(c.by && c.by.name || '?') + (c.upd && c.by && c.upd.email !== c.by.email ? ' · 마지막 수정 ' + E(c.upd.name) : '') + '</dd></dl><div class="sm muted" style="margin-top:14px">고치거나 지우는 건 올린 사람·관리자만 돼요.</div></div>';
  dr.querySelector('.x').onclick = () => dr.classList.remove('on'); requestAnimationFrame(() => dr.classList.add('on'));
}
const WD = '일월화수목금토', dl = s => (+s.slice(5, 7)) + '/' + (+s.slice(8, 10)) + '(' + WD[new Date(s + 'T00:00:00').getDay()] + ')';
const per = c => dl(c.d) + (endOf(c) !== c.d ? ' – ' + dl(endOf(c)) : '') + (c.tm ? ' · ' + E(c.tm) : '') + (c.cat === 'leave' ? ' · ' + daysOf(c) + '일' : '');

// ---------- 올리기 · 고치기
function staff() { const m = {}; Object.values(ST.users || {}).forEach(u => { const e = (u.email || '').toLowerCase(); if (e) m[e] = u.name || e; }); return Object.keys(m).map(e => ({ e, n: m[e] })).sort((a, b) => a.n < b.n ? -1 : 1); }
function form(id, day) {
  if (!ST.staff) { alert('회사 계정으로 로그인하면 일정을 올릴 수 있어요.'); return; }
  const o = id ? { id, ...Q.docs[id] } : null, td = day || X.TODAY || ymd(new Date());
  let k = o ? kindOf(o) : '미팅', who = o ? (o.who || []).slice() : [mail()];
  const dr = F.drawer(); dr.dataset.n50 = ''; dr.dataset.ap68 = '';
  dr.innerHTML = '<button class="x" aria-label="닫기">✕</button><div class="hd"><h2 style="font-size:18px;font-weight:600">' + (o ? '일정 고치기' : '일정 추가') + '</h2><div class="sm muted">회사 계정으로 로그인한 전 직원 캘린더에 보여요.' + (o ? ' 올린 사람 ' + E(o.by && o.by.name || '?') : '') + '</div></div>'
    + '<div class="bd f50"><label>종류</label><div class="kd59" id="ck77">' + KIND.map(x => '<button type="button" class="chip' + (x[0] === k ? ' on' : '') + '" data-k77="' + x[0] + '">' + x[0] + '</button>').join('') + '</div>'
    + '<div id="lv77" class="sm muted" style="margin-top:8px"></div>'
    + '<label for="t77" id="tl77">제목</label><input type="text" id="t77" maxlength="120" value="' + E(o ? o.t || '' : '') + '">'
    + '<div class="g59"><div><label for="d77">날짜</label><input type="date" id="d77" value="' + (o ? o.d : td) + '"></div><div id="ew77"><label for="e77">끝나는 날 <span class="muted" style="font-weight:400">(여러 날일 때)</span></label><input type="date" id="e77" value="' + (o ? endOf(o) : td) + '"></div></div>'
    + '<div id="tw77"><label for="m77">시간 <span class="muted" style="font-weight:400">(선택)</span></label><input type="text" id="m77" maxlength="20" value="' + E(o ? o.tm || '' : '') + '" placeholder="예: 10:30 또는 14:00–16:00"></div>'
    + '<label id="wl77">누가</label><div class="kd59" id="wh77"></div>'
    + '<label for="n77">메모 <span class="muted" style="font-weight:400">(선택)</span></label><textarea id="n77" maxlength="1000" style="min-height:80px" placeholder="장소·준비할 것·연락처 등">' + E(o ? o.note || '' : '') + '</textarea>'
    + '<div class="err" id="er77" role="alert"></div><div style="display:flex;gap:8px;margin-top:6px;flex-wrap:wrap"><button class="btn pri" id="sv77">' + (o ? '수정 저장' : '올리기') + '</button><button class="btn" id="cx77">취소</button>' + (o ? '<button class="btn" id="rm77" style="margin-left:auto;color:#B42318">이 일정 지우기</button>' : '') + '</div></div>';
  requestAnimationFrame(() => dr.classList.add('on'));
  const close = () => dr.classList.remove('on'), isLv = () => ['연차', '오전 반차', '오후 반차', '경조사'].includes(k);
  const draw = () => {
    $$('#ck77 .chip').forEach(b => b.classList.toggle('on', b.dataset.k77 === k));
    const lv = isLv(), half = lv && HALF(k);
    $('#tl77').innerHTML = lv ? '사유 <span class="muted" style="font-weight:400">(선택)</span>' : '제목'; $('#t77').placeholder = lv ? '예: 개인 일정' : '예: 쇼만마 월간 미팅, SS 룩북 촬영';
    $('#ew77').style.display = half ? 'none' : ''; $('#tw77').style.display = lv ? 'none' : '';
    $('#wl77').textContent = lv ? '누가 쉬나요' : '참석 (선택)';
    if (lv && who.length !== 1) who = [who[0] || mail()];
    const S = staff(); $('#wh77').innerHTML = (S.length ? S : [{ e: mail(), n: F.nameOf(ST.user) }]).map(p => '<button type="button" class="chip' + (who.includes(p.e) ? ' on' : '') + '" data-w77="' + E(p.e) + '">' + E(p.n) + '</button>').join('');
    const a = $('#d77').value, b = half ? a : $('#e77').value;
    $('#lv77').innerHTML = lv ? (DT(a) && DT(b) && b >= a ? (half ? '0.5일' : '주말 빼고 ' + wd(a, b) + '일') + ' · 휴가 화면 연차 표에 \'캘린더 등록\'으로 같이 세요 (같은 날 휴가 신청이 있으면 그쪽만). 결재가 필요하면 휴가 화면에서 \'휴가 신청\'으로 올려 주세요.' : '') : '';
  };
  draw();
  dr.onclick = e => { const b = e.target.closest('[data-k77]'); if (b) { k = b.dataset.k77; draw(); return; } const w = e.target.closest('[data-w77]'); if (w) { const v = w.dataset.w77; if (isLv()) who = [v]; else who = who.includes(v) ? who.filter(x => x !== v) : who.concat(v); draw(); } };
  dr.onchange = e => { if (e.target.id === 'd77' && $('#e77').value < e.target.value) $('#e77').value = e.target.value; if (['d77', 'e77'].includes(e.target.id)) draw(); };
  dr.querySelector('.x').onclick = close; $('#cx77').onclick = close;
  const rm = $('#rm77'); if (rm) rm.onclick = async () => { if (!rm.dataset.sure) { rm.dataset.sure = 1; rm.textContent = '한 번 더 누르면 지워져요'; return; } rm.disabled = true; try { await fs.deleteDoc(fs.doc(F.db, 'cal', id)); close(); } catch (x) { $('#er77').textContent = '지우기 실패: ' + msg(x); rm.disabled = false; } };
  $('#sv77').onclick = async () => {
    const cat = (KIND.find(x => x[0] === k) || [0, 'etc'])[1], lv = cat === 'leave', d = $('#d77').value, e = lv && HALF(k) ? d : $('#e77').value, t = $('#t77').value.trim(), tm = lv ? '' : $('#m77').value.trim(), note = $('#n77').value.trim();
    if (!DT(d)) return void ($('#er77').textContent = '날짜를 골라 주세요.');
    if (!DT(e) || e < d) return void ($('#er77').textContent = '끝나는 날을 시작일 이후로 골라 주세요.');
    if (!lv && !t) return void ($('#er77').textContent = '제목을 적어 주세요.');
    if (lv && who.length !== 1) return void ($('#er77').textContent = '누가 쉬는지 한 명 골라 주세요.');
    if (lv && !wd(d, e) && k === '연차') return void ($('#er77').textContent = '주말만 골랐어요. 평일이 들어가게 골라 주세요.');
    const me = { uid: uid(), name: F.nameOf(ST.user), email: mail() }, v = { cat, sub: lv ? k : '', t, d, e, tm, who, note, upd: me, updatedAt: fs.serverTimestamp() };
    const sb = $('#sv77'); sb.disabled = true; $('#er77').textContent = '저장 중…';
    try { if (o) await fs.updateDoc(fs.doc(F.db, 'cal', id), v); else await fs.setDoc(fs.doc(fs.collection(F.db, 'cal')), { ...v, by: me, createdAt: fs.serverTimestamp() }); close(); }
    catch (x) { $('#er77').textContent = '저장 실패: ' + msg(x); sb.disabled = false; }
  };
}
const msg = x => /permission/.test(x && (x.code || x.message) || '') ? '권한이 없어요 — Firestore 규칙 v77 게시 전이거나, 남이 올린 일정이에요.' : (x && (x.code || x.message)) || '알 수 없는 오류';

// ---------- 휴가 화면 연차 표에서 쓸 것: 캘린더에만 올린 연차·반차 (같은 사람·같은 날 휴가 신청이 있으면 뺌)
function leaveOf(email, Y) {
  const e = (email || '').toLowerCase(), LV = (F.LST.leaves || []).filter(l => (l.email || '').toLowerCase() === e && !l.cx && ['승인', '대기'].includes(l.status));
  const cov = d => LV.some(l => l.date <= d && (l.end || l.date) >= d);
  let n = 0; const L = [];
  list().filter(c => c.cat === 'leave' && !c.led && (!c.sub || c.sub === '연차' || HALF(c.sub)) && (c.who || [])[0] === e).forEach(c => {
    if (HALF(c.sub)) { if (c.d.slice(0, 4) === String(Y) && !cov(c.d)) { n += 0.5; L.push({ c, n: 0.5, d: [c.d] }); } return; }
    const ds = []; for (let d = c.d; d <= endOf(c); d = addD(d, 1)) { const w = new Date(d + 'T00:00:00').getDay(); if (w && w < 6 && d.slice(0, 4) === String(Y) && !cov(d)) ds.push(d); }
    if (ds.length) { n += ds.length; L.push({ c, n: ds.length, d: ds }); }
  });
  return { n, L };
}
window.PBCAL = { list, on, leaveOf, kindOf, label, endOf, daysOf, open: view, add: form, ready: () => Q.on };

// ---------- 연결
const ac = X.A.calendar; X.A.calendar = function () {
  if (ac) ac.apply(this, arguments);
  const b = $('[data-cal77]'); if (b) { const n = b.cloneNode(true); b.replaceWith(n); n.disabled = false; n.onclick = e => { e.preventDefault(); form(null); }; }
  const ph = $('#page .ph'); if (ph && !$('#calw77')) ph.insertAdjacentHTML('afterend', '<div id="calw77"></div>');
  paint(); setTimeout(paint, 300);
};
const ah = X.A.home; X.A.home = function () { if (ah) ah.apply(this, arguments); paint(); setTimeout(paint, 400); setTimeout(paint, 1500); };
window.addEventListener('click', e => { const ev = e.target.closest('.ev[data-cal]'); if (!ev) return; e.stopPropagation(); e.preventDefault(); view(ev.dataset.cal); }, true);
['pb-auth', 'pb-users'].forEach(n => window.addEventListener(n, () => { if (n === 'pb-auth') listen(); else paint(); }));
const st = document.createElement('style'); st.textContent = '.cal.h-out .ev[data-c=out],.cal.h-etc .ev[data-c=etc]{display:none}.ev.cal77{font-weight:500}.dl77{display:grid;grid-template-columns:72px minmax(0,1fr);gap:8px 12px;font-size:13.5px;margin:0}.dl77 dt{color:var(--ink2)}.dl77 dd{margin:0}#wh77{max-height:180px;overflow:auto}';
document.head.appendChild(st);
if (ST.ready) listen();
if (X.cur && X.cur.id === 'calendar' && X.go) X.go('calendar');
})();
