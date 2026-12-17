// 오늘 자리 현황 · 홈 '결재 대기' — v59 (12/17). 예시 → 실제 휴가(leaves) + 본인이 올린 외근.
// 외근은 users/{내 uid}.seat[] 에 저장 (본인 문서는 본인만 쓰는 기존 규칙 그대로 → 규칙 새로 게시할 것 없음): {id, k 외근|직출|직퇴|출장, d 시작일, e 끝일, p 장소, w 할 일, t 시간 메모}
(function () {
'use strict';
const X = window.PBX, F = window.PBFS; if (!X || !F) return;
const $ = (s, r) => (r || document).querySelector(s), $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
const E = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const KS = ['외근', '직출', '직퇴', '출장'], TN = { md: 'MD팀', design: '디자인팀', logi: '물류팀', fin: '경영지원', ceo: '대표' }, WD = '일월화수목금토';
const ymd = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const pd = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); }, add = (s, n) => { const d = pd(s); d.setDate(d.getDate() + n); return ymd(d); };
const today = () => ymd(new Date()), lab = s => (+s.slice(5, 7)) + '/' + (+s.slice(8)) + ' (' + WD[pd(s).getDay()] + ')', DT = /^\d{4}-\d{2}-\d{2}$/;
const ST = F.ST, LS = F.LST, me = () => ST.user, mail = () => F.myEmail(), s_ = (v, n) => String(v == null ? '' : v).slice(0, n);
const org = () => LS.org || {}, team = e => (org().team || {})[e] || '', nameOf = e => { for (const k in ST.users) if ((ST.users[k].email || '').toLowerCase() === e) return ST.users[k].name || e; return String(e || '').split('@')[0]; };
const clean = a => (Array.isArray(a) ? a : []).filter(x => x && DT.test(x.d) && KS.includes(x.k)).map(x => ({ id: s_(x.id, 20), k: x.k, d: x.d, e: DT.test(x.e) && x.e >= x.d ? x.e : x.d, p: s_(x.p, 60), w: s_(x.w, 100), t: s_(x.t, 40) }));
const outs = day => { const L = []; Object.keys(ST.users).forEach(uid => { const u = ST.users[uid], e = (u.email || '').toLowerCase(); clean(u.seat).forEach(x => { if (x.d <= day && day <= x.e) L.push({ ...x, uid, n: u.name || e, tm: team(e) }); }); }); return L.sort((a, b) => a.tm < b.tm ? -1 : a.tm > b.tm ? 1 : a.n < b.n ? -1 : 1); };
const offs = day => { const w = pd(day).getDay(); return LS.leaves.filter(l => (l.status === '승인' || l.status === '대기') && l.date <= day && day <= l.end && w && w < 6).map(l => ({ l, n: l.name || nameOf(l.email), tm: team(l.email) || l.team || '', w: l.status === '대기' })); };
const todo = () => LS.leaves.filter(l => l.status === '대기' && (l.next || '').toLowerCase() === mail()), recv = () => (team(mail()) === 'fin' || ((org().leads || {}).fin || '') === mail()) && mail() ? LS.leaves.filter(l => l.status === '승인' && !l.recv) : [];
const mine = () => LS.leaves.filter(l => me() && l.uid === me().uid && l.status === '대기');
const ltx = l => (l.date === l.end ? lab(l.date) : lab(l.date) + ' ~ ' + lab(l.end)) + ' ' + l.type, half = t => t === '오전 반차' ? '14시 출근' : t === '오후 반차' ? '14시 퇴근' : '';
const av = (n, i) => X.av ? X.av(E(s_(n, 1) || '?'), i) : '', wt = '<span class="pill wait" style="margin-left:6px">승인 대기</span>';
const gate = () => !ST.ready ? '<div class="c gate50"><p>로그인 확인 중…</p></div>' : !ST.user ? '<div class="c gate50"><h2>회사 계정으로 로그인해 주세요</h2><p>@pillowbook.kr 계정으로 로그인하면 볼 수 있어요.</p><button class="btn pri" data-login50>Google 회사 계정으로 로그인</button></div>' : !ST.staff ? '<div class="c gate50"><h2>회사 계정이 아니에요</h2><p>@pillowbook.kr 계정으로 다시 로그인해 주세요.</p><button class="btn" data-logout50>로그아웃</button></div>' : '';

const oRow = (o, i) => '<div class="row">' + av(o.n, i) + '<div class="t"><b>' + E(o.n) + ' · ' + E(o.p || o.k) + '</b><span>' + [o.k + (o.e > o.d ? ' ~' + lab(o.e) : ''), o.w, o.t].filter(Boolean).map(E).join(' · ') + '</span></div>' + (me() && o.uid === me().uid ? '<button class="btn" data-se59="' + E(o.id) + '">수정</button>' : '') + '</div>';
const lRow = (o, i) => '<div class="row">' + av(o.n, i) + '<div class="t"><b>' + E(o.n) + (o.w ? wt : '') + '</b><span>' + [TN[o.tm] || '', o.l.type === '연차' ? (o.l.end > o.l.date ? lab(o.l.date) + ' ~ ' + lab(o.l.end) : '하루') : o.l.type + ' · ' + half(o.l.type)].filter(Boolean).map(E).join(' · ') + '</span></div></div>';
const box = (ic, t, L, f, none) => '<div class="c"><h2>' + (X.ic ? X.ic(ic) : '') + t + ' <span class="pill">' + L.length + '</span></h2>' + (L.length ? '<div class="list">' + L.map(f).join('') + '</div>' : '<div class="sm muted" style="padding:8px 0 4px">' + none + '</div>') + '</div>';
function page() {
  const g = gate(), head = X.ph({ crumb: X.crumbOf('where'), title: '오늘 자리 현황', desc: '오늘 누가 자리에 없는지 한눈에 봐요. 외근·직출·직퇴·출장은 본인이 올리고, 연차·반차는 휴가 신청이 올라오면 자동으로 떠요. 출근 시간은 기록하지 않아요.', act: g ? '' : '<button class="btn" data-sl59>' + X.ic('leave') + '휴가 신청</button><button class="btn pri" data-sn59>' + X.ic('pin') + '외근 올리기</button>' });
  if (g) return head + g;
  const t = today(), o = offs(t), noCeo = LS.orgReady && !org().ceo;
  let wk = ''; for (let i = 1; i <= 7; i++) { const d = add(t, i), a = outs(d), b = offs(d); if (!a.length && !b.length) continue; wk += '<div class="wr59"><b>' + lab(d) + '</b><div>' + a.map(x => '<span class="ch59"><em>' + x.k + '</em>' + E(x.n) + (x.p ? ' · ' + E(x.p) : '') + '</span>').concat(b.map(x => '<span class="ch59 lv' + (x.w ? ' w' : '') + '"><em>' + E(x.l.type) + '</em>' + E(x.n) + (x.w ? ' (승인 대기)' : '') + '</span>')).join('') + '</div></div>'; }
  return head + (noCeo ? '<div class="mock-note" style="border-style:solid;background:none"><span>대표님 계정 연결 전이라 휴가 신청은 아직 안 열렸어요. 그 전까지 연차·반차는 여기에 안 떠요. 외근은 지금부터 올릴 수 있어요.</span></div>' : '')
    + '<div class="dt59">' + lab(t) + ' 오늘</div><div class="who">' + box('pin', '외근', outs(t), oRow, '오늘 올라온 외근이 없어요.') + box('leave', '연차', o.filter(x => x.l.type === '연차'), lRow, '오늘 연차인 사람이 없어요.') + box('preorder', '반차', o.filter(x => x.l.type !== '연차'), lRow, '오늘 반차인 사람이 없어요.') + '</div>'
    + '<div class="c" style="margin-top:14px"><div class="ch"><h2>앞으로 7일</h2><span class="sm muted" style="margin-left:8px">' + lab(add(t, 1)) + ' ~ ' + lab(add(t, 7)) + '</span></div>' + (wk || '<div class="empty50">아직 올라온 일정이 없어요.</div>') + '</div>';
}

function form(id) {
  const dr = F.drawer(); dr.dataset.n50 = ''; const uid = me().uid, all = clean((ST.users[uid] || {}).seat), r = id ? all.find(x => x.id === id) : null; if (id && !r) return; let k = r ? r.k : '외근'; const t = today();
  dr.innerHTML = '<button class="x" aria-label="닫기">✕</button><div class="hd"><h2 style="font-size:18px;font-weight:600">' + (r ? '외근 수정' : '외근 올리기') + '</h2><div class="sm muted">회사 계정으로 로그인한 직원에게 보여요.</div></div><div class="bd f50"><label>종류</label><div class="kd59">' + KS.map(x => '<button type="button" class="chip' + (x === k ? ' on' : '') + '" data-k59="' + x + '">' + x + '</button>').join('') + '</div>'
    + '<div class="g59"><div><label for="sd59">날짜</label><input type="date" id="sd59" value="' + (r ? r.d : t) + '"></div><div><label for="sf59">끝나는 날</label><input type="date" id="sf59" value="' + (r ? r.e : t) + '"></div></div>'
    + '<label for="sp59">어디</label><input type="text" id="sp59" maxlength="60" value="' + E(r ? r.p : '') + '" placeholder="예: 동대문 시장, 희망사"><label for="sw59">무슨 일 (선택)</label><input type="text" id="sw59" maxlength="100" value="' + E(r ? r.w : '') + '" placeholder="예: 원단 픽업"><label for="st59">시간 (선택)</label><input type="text" id="st59" maxlength="40" value="' + E(r ? r.t : '') + '" placeholder="예: 14시 복귀, 16시 출발 후 직퇴">'
    + '<div class="err" id="sx59"></div><div style="display:flex;gap:8px;margin-top:6px"><button class="btn pri" id="ss59">' + (r ? '저장' : '올리기') + '</button>' + (r ? '<button class="btn" id="sr59">삭제</button>' : '') + '<button class="btn" id="sc59">취소</button></div></div>';
  requestAnimationFrame(() => dr.classList.add('on')); const close = () => dr.classList.remove('on'), er = m => { $('#sx59').textContent = m; };
  dr.querySelector('.x').onclick = close; $('#sc59').onclick = close; $$('[data-k59]', dr).forEach(b => { b.onclick = () => { k = b.dataset.k59; $$('[data-k59]', dr).forEach(x => x.classList.toggle('on', x === b)); }; });
  $('#sd59').onchange = () => { const a = $('#sd59').value; if (a && $('#sf59').value < a) $('#sf59').value = a; };
  const put = async L => { const b = $('#ss59'); b.disabled = true; er('저장 중…'); const old = add(t, -14); try { await F.fs.setDoc(F.fs.doc(F.db, 'users', uid), { seat: L.filter(x => x.e >= old).sort((a, b) => a.d < b.d ? -1 : 1).slice(-40) }, { merge: true }); close(); } catch (e) { er('저장 실패: ' + (e.code || e.message)); b.disabled = false; } };
  const now = () => clean((ST.users[uid] || {}).seat);
  $('#ss59').onclick = () => { const d = $('#sd59').value, e = $('#sf59').value || d, p = $('#sp59').value.trim(); if (!DT.test(d)) return er('날짜를 골라 주세요.'); if (e < d) return er('끝나는 날이 시작보다 빨라요.'); if (!p && k !== '직출' && k !== '직퇴') return er('어디 가는지 적어 주세요.'); const x = { id: r ? r.id : Date.now().toString(36) + Math.random().toString(36).slice(2, 5), k, d, e, p, w: $('#sw59').value.trim(), t: $('#st59').value.trim() }; put(now().filter(y => y.id !== x.id).concat(x)); };
  if (r) $('#sr59').onclick = () => { if (confirm('이 외근을 지울까요?')) put(now().filter(y => y.id !== r.id)); };
}

// ---------- 홈 '결재 대기' 카드
function homeHTML() {
  if (!ST.ready) return '<div class="sm muted">로그인 확인 중…</div>'; if (!ST.user) return '<div class="sm muted">회사 계정으로 로그인하면 내 결재와 오늘 자리 현황이 떠요.</div>'; if (!ST.staff) return '<div class="sm muted">회사 계정(@pillowbook.kr)으로 로그인해야 볼 수 있어요.</div>';
  const a = todo(), b = recv(), m = mine(), t = today(), o = outs(t), l = offs(t), row = (h, s, p) => '<div class="row" data-go="leave" style="cursor:pointer"><div class="t"><b>' + h + '</b><span>' + s + '</span></div>' + p + '</div>';
  const L = a.map(x => row(E(x.name) + ' · ' + E(ltx(x)), '휴가 신청 · ' + (TN[x.team] || '팀 미지정'), '<span class="pill wait">승인하기</span>')).concat(b.map(x => row(E(x.name) + ' · ' + E(ltx(x)), '대표 결재 끝남', '<span class="pill wait">접수하기</span>')), m.map(x => row('내 휴가 · ' + E(ltx(x)), '다음 결재: ' + E(nameOf((x.next || '').toLowerCase())), '<span class="pill">기다리는 중</span>')));
  return (L.length ? '<div class="list">' + L.slice(0, 4).join('') + '</div>' + (L.length > 4 ? '<button class="pmore" data-go="leave">' + (L.length - 4) + '개 더 보기</button>' : '') : '<div class="sm muted">지금 내가 처리할 결재가 없어요.</div>')
    + '<div class="sh59"><b>오늘 자리</b><a href="#where" data-go="where">전체 ' + (X.ic ? X.ic('arrow') : '') + '</a></div>' + (o.length || l.length ? '<div>' + o.map(x => '<span class="ch59"><em>' + x.k + '</em>' + E(x.n) + (x.p ? ' · ' + E(x.p) : '') + (x.t ? ' · ' + E(x.t) : '') + '</span>').concat(l.map(x => '<span class="ch59 lv' + (x.w ? ' w' : '') + '"><em>' + E(x.l.type) + '</em>' + E(x.n) + (x.w ? ' (승인 대기)' : '') + '</span>')).join('') + '</div>' : '<div class="sm muted">오늘 올라온 외근·휴가가 없어요.</div>');
}
function home() {
  if (!X.cur || X.cur.id !== 'home') return; const h = $$('#page .c h2').find(x => x.textContent.trim() === '결재 대기'), c = h && h.closest('.c'); if (!c) return;
  c.classList.remove('exc'); const pe = $('.ch .pill.ex', c); if (pe) pe.remove(); const mo = $('.ch .more', c); if (mo && mo.getAttribute('href') !== '#leave') { mo.setAttribute('href', '#leave'); mo.innerHTML = '휴가 ' + (X.ic ? X.ic('arrow') : ''); }
  let b = $('.seat59', c); if (!b) { Array.from(c.children).forEach(x => { if (!x.classList.contains('ch') && !x.classList.contains('hedt')) x.remove(); }); b = document.createElement('div'); b.className = 'seat59'; c.appendChild(b); } const n = homeHTML(); if (b._h !== n) { b.innerHTML = n; b._h = n; }
}
// 캘린더 · 홈 '이번 주' 에 실제 휴가 (예시 휴가는 지움)
function putEv(el, iso) { $$('.ev59', el).forEach(x => x.remove()); if (!ST.staff || !iso) return; offs(iso).forEach(o => el.insertAdjacentHTML('beforeend', '<div class="ev ev59" data-c="leave" data-go="leave" style="border-left-color:var(--cat-leave);cursor:pointer' + (o.w ? ';opacity:.65' : '') + '" title="' + E(o.n + ' ' + ltx(o.l) + (o.w ? ' (승인 대기)' : '')) + '">' + E(o.n) + ' ' + E(o.l.type) + (o.w ? ' (대기)' : '') + '</div>')); }
function evs() { const id = X.cur && X.cur.id; if (id === 'calendar') $$('#calG .cd[data-d]').forEach(c => putEv(c, c.dataset.d)); if (id === 'home') { const t = X.TODAY || today(); $$('#hWk .d').forEach((c, i) => putEv(c, add(t, i))); } }
let last = -1;
function sync() {
  const n = ST.staff ? todo().length + recv().length : 0, I = X.ITEM || {}; if (n !== last) { last = n; if (I.leave) I.leave.bd = n || 0; if (X.menu) X.menu(); }
  if (X.cur && X.cur.id === 'where') { const w = $('#page .wrap'); if (w) w.innerHTML = page(); } home(); evs();
}
X.R.where = page; X.A.where = function () {};
const I = X.ITEM || {}; if (I.where) I.where.st = null; if (I.approval) I.approval.bd = 0; if (X.menu) X.menu();   // 전자결재 '3' 은 예시 숫자였음
const ah = X.A.home; X.A.home = function () { if (ah) ah.apply(this, arguments); const f = () => { home(); evs(); }; f(); setTimeout(f, 400); setTimeout(f, 1500); };
const ac = X.A.calendar; X.A.calendar = function () { if (ac) ac.apply(this, arguments); evs(); };
['pb-org', 'pb-auth', 'pb-users'].forEach(e => window.addEventListener(e, sync)); document.addEventListener('visibilitychange', () => { if (!document.hidden) sync(); });
document.addEventListener('click', e => { const t = s => e.target.closest(s); let b; if (t('[data-sn59]')) return form(null); if ((b = t('[data-se59]'))) return form(b.dataset.se59); if (t('[data-sl59]')) { X.go('leave'); const n = $('[data-new51]'); if (n) n.click(); } });
const st = document.createElement('style'); st.textContent = `
.dt59{font-size:13px;font-weight:600;margin:0 0 10px}.wr59{display:grid;grid-template-columns:84px minmax(0,1fr);gap:10px;padding:10px 0;border-top:1px solid var(--line);align-items:start;font-size:12.5px}.wr59:first-of-type{border-top:0}.wr59>b{font-weight:600;padding-top:4px}
.ch59{display:inline-flex;align-items:center;gap:6px;font-size:12.5px;padding:4px 10px 4px 4px;border-radius:999px;background:rgba(17,17,17,.05);margin:0 6px 6px 0;max-width:100%;overflow-wrap:anywhere}.ch59 em{font-style:normal;font-size:11px;font-weight:600;padding:2px 7px;border-radius:999px;background:#E3ECF7;color:#1F4E86;white-space:nowrap}.ch59.lv em{background:#E4F0E6;color:#2C6A3F}.ch59.w{opacity:.65}
html.dark .ch59{background:rgba(255,255,255,.08)}html.dark .ch59 em{background:#23405F;color:#CFE2F8}html.dark .ch59.lv em{background:#23472E;color:#CDEBD5}
.sh59{display:flex;align-items:center;justify-content:space-between;margin:16px 0 8px;padding-top:12px;border-top:1px solid var(--line);font-size:13px}.sh59 b{font-weight:600}.sh59 a{font-size:12px;color:var(--ink2);display:inline-flex;align-items:center;gap:4px}.sh59 svg{width:14px;height:14px}
.kd59{display:flex;gap:6px;flex-wrap:wrap}.g59{display:grid;grid-template-columns:1fr 1fr;gap:10px}.f50 input[type=date]{width:100%;font:inherit;font-size:13.5px;border:1px solid var(--line-2);border-radius:12px;padding:10px 12px;background:var(--card,#fff);color:var(--ink);outline:0}html.dark .f50 input[type=date]{color-scheme:dark}
`; document.head.appendChild(st);
if (X.cur && X.cur.id === 'where') X.go('where'); sync();
})();
