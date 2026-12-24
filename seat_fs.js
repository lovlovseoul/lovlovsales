// 근무 현황(일별·월별, v68 12/18 '오늘 자리 현황'에서 이름 바꿈) · 홈 '결재 대기' — v59 (12/17). 예시 → 실제 휴가(leaves) + 본인이 올린 외근.
// 외근은 users/{내 uid}.seat[] 에 저장 (본인 문서는 본인만 쓰는 기존 규칙 그대로 → 규칙 새로 게시할 것 없음): {id, k 외근|직출|직퇴|출장, d 시작일, e 끝일, p 장소, w 할 일, t 시간 메모}
(function () {
'use strict';
const X = window.PBX, F = window.PBFS, B = window.PBF; if (!X || !F || !B) return;
const $ = (s, r) => (r || document).querySelector(s), $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
const E = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const KS = ['외근', '직출', '직퇴', '출장'], TN = { md: 'MD', design: '디자인', logi: '물류', fin: '재무/인사', ceo: '대표' }, WD = '일월화수목금토';
const ymd = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const pd = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); }, add = (s, n) => { const d = pd(s); d.setDate(d.getDate() + n); return ymd(d); };
const today = () => ymd(new Date()), lab = s => (+s.slice(5, 7)) + '/' + (+s.slice(8)) + ' (' + WD[pd(s).getDay()] + ')', DT = /^\d{4}-\d{2}-\d{2}$/;
const ST = F.ST, LS = F.LST, me = () => ST.user, mail = () => F.myEmail(), s_ = (v, n) => String(v == null ? '' : v).slice(0, n);
const org = () => LS.org || {}, team = e => (org().team || {})[e] || '', nameOf = e => { for (const k in ST.users) if ((ST.users[k].email || '').toLowerCase() === e) return ST.users[k].name || e; return String(e || '').split('@')[0]; };
const clean = a => (Array.isArray(a) ? a : []).filter(x => x && DT.test(x.d) && KS.includes(x.k)).map(x => ({ id: s_(x.id, 20), k: x.k, d: x.d, e: DT.test(x.e) && x.e >= x.d ? x.e : x.d, p: s_(x.p, 60), w: s_(x.w, 100), t: s_(x.t, 40) }));
const outs = day => { const L = []; Object.keys(ST.users).forEach(uid => { const u = ST.users[uid], e = (u.email || '').toLowerCase(); clean(u.seat).forEach(x => { if (x.d <= day && day <= x.e) L.push({ ...x, uid, n: u.name || e, tm: team(e) }); }); }); return L.sort((a, b) => a.tm < b.tm ? -1 : a.tm > b.tm ? 1 : a.n < b.n ? -1 : 1); };
const offs = day => { const w = pd(day).getDay(); return LS.leaves.filter(l => !l.cx && (l.status === '승인' || l.status === '대기') && l.date <= day && day <= l.end && w && w < 6).map(l => ({ l, n: l.name || nameOf(l.email), tm: team(l.email) || l.team || '', w: l.status === '대기' })); };
const todo = () => LS.leaves.filter(l => l.status === '대기' && (l.next || '').toLowerCase() === mail()), recv = () => (team(mail()) === 'fin' || ((org().leads || {}).fin || '') === mail()) && mail() ? LS.leaves.filter(l => l.status === '승인' && !l.recv) : [];
const mine = () => LS.leaves.filter(l => me() && l.uid === me().uid && l.status === '대기');
// v76: 대표님·소장님(재무팀) 홈에는 다른 사람 승인 대기 휴가도 전부 (내 차례 아닌 것 = '기다리는 중')
const top = () => { const e = mail(); return !!e && (team(e) === 'ceo' || (org().ceo || '').toLowerCase() === e || team(e) === 'fin' || ((org().leads || {}).fin || '').toLowerCase() === e); };
const others = () => top() ? LS.leaves.filter(l => l.status === '대기' && (l.next || '').toLowerCase() !== mail() && !(me() && l.uid === me().uid)).sort((a, b) => a.date < b.date ? -1 : 1) : [];
const ltx = l => (l.cx ? '휴가 취소 · ' : l.chg ? '변경 · ' : '') + (l.date === l.end ? lab(l.date) : lab(l.date) + ' ~ ' + lab(l.end)) + ' ' + l.type, half = t => t === '오전 반차' ? '14시 출근' : t === '오후 반차' ? '14시 퇴근' : '';
const av = (n, i) => X.av ? X.av(E(s_(n, 1) || '?'), i) : '', wt = '<span class="pill wait" style="margin-left:6px">승인 대기</span>';
const gate = () => !ST.ready ? '<div class="c gate50"><p>로그인 확인 중…</p></div>' : !ST.user ? '<div class="c gate50"><h2>회사 계정으로 로그인해 주세요</h2><p>@pillowbook.kr 계정으로 로그인하면 볼 수 있어요.</p><button class="btn pri" data-login50>Google 회사 계정으로 로그인</button></div>' : !ST.staff ? '<div class="c gate50"><h2>회사 계정이 아니에요</h2><p>@pillowbook.kr 계정으로 다시 로그인해 주세요.</p><button class="btn" data-logout50>로그아웃</button></div>' : '';

const oRow = (o, i) => '<div class="row">' + av(o.n, i) + '<div class="t"><b>' + E(o.n) + ' · ' + E(o.p || o.k) + '</b><span>' + [o.k + (o.e > o.d ? ' ~' + lab(o.e) : ''), o.w, o.t].filter(Boolean).map(E).join(' · ') + '</span></div>' + (me() && o.uid === me().uid ? '<button class="btn" data-se59="' + E(o.id) + '">수정</button>' : '') + '</div>';
const lRow = (o, i) => '<div class="row">' + av(o.n, i) + '<div class="t"><b>' + E(o.n) + (o.w ? wt : '') + '</b><span>' + [TN[o.tm] || '', !half(o.l.type) ? (o.l.type !== '연차' ? o.l.type + (o.l.sub ? '(' + o.l.sub + ')' : '') + ' · ' : '') + (o.l.end > o.l.date ? lab(o.l.date) + ' ~ ' + lab(o.l.end) : '하루') : o.l.type + ' · ' + half(o.l.type)].filter(Boolean).map(E).join(' · ') + '</span></div></div>';
const box = (ic, t, L, f, none) => '<div class="c"><h2>' + (X.ic ? X.ic(ic) : '') + t + ' <span class="pill">' + L.length + '</span></h2>' + (L.length ? '<div class="list">' + L.map(f).join('') + '</div>' : '<div class="sm muted" style="padding:8px 0 4px">' + none + '</div>') + '</div>';
const P = { m: 'day', d: today() };      // 일별 · 월별
const chips = (a, b) => a.map(x => '<span class="ch59"><em>' + x.k + '</em>' + E(x.n) + (x.p ? ' · ' + E(x.p) : '') + '</span>').concat(b.map(x => '<span class="ch59 lv' + (x.w ? ' w' : '') + '"><em>' + E(x.l.type) + '</em>' + E(x.n) + (x.w ? ' (승인 대기)' : '') + '</span>')).join('');
const days = ym => { const L = []; for (let d = ym + '-01'; d.slice(0, 7) === ym; d = add(d, 1)) L.push(d); return L; };
function people(ym) {      // 구성원별 한 달 합계 (연차·반차는 승인된 것만, 주말 제외)
  const M = {}, g = (n, tm) => M[n + '|' + tm] = M[n + '|' + tm] || { n, tm, y: 0, h: 0, o: 0 };
  days(ym).forEach(d => { offs(d).forEach(x => { if (x.w) return; const p = g(x.n, x.tm); if (x.l.type === '연차') p.y++; else if (half(x.l.type)) p.h++; else p.k = (p.k || 0) + 1; }); const wd = pd(d).getDay(); if (wd && wd < 6) outs(d).forEach(x => { g(x.n, x.tm).o++; }); });
  return Object.values(M).sort((a, b) => a.tm < b.tm ? -1 : a.tm > b.tm ? 1 : a.n < b.n ? -1 : 1);
}
function inner() {
  const t = today(), noCeo = LS.orgReady && !org().ceo, bar = '<div class="wt68">' + B.per('where', P, ['day', 'month']) + '<button type="button" class="btn" data-wx68>엑셀 받기</button></div>', warn = noCeo ? '<div class="mock-note" style="border-style:solid;background:none"><span>대표님 계정 연결 전이라 휴가 신청은 아직 안 열렸어요. 그 전까지 연차·반차는 여기에 안 떠요.</span></div>' : '';
  if (P.m === 'month') { const ym = P.d.slice(0, 7), pp = people(ym), ds = days(ym).map(d => ({ d, a: outs(d), b: offs(d) })).filter(x => x.a.length || x.b.length);
    return warn + bar + '<div class="c"><div class="ch"><h2>구성원별 합계</h2><span class="sm muted" style="margin-left:8px">승인된 휴가만, 주말 제외</span></div>' + (pp.length ? '<div class="tblw"><table class="ps68"><tr><th>이름</th><th>팀</th><th class="r">연차</th><th class="r">반차</th><th class="r">경조사·병가 등</th><th class="r">외근·출장</th></tr>' + pp.map((p, i) => '<tr><td><span style="display:inline-flex;align-items:center;gap:8px">' + av(p.n, i) + E(p.n) + '</span></td><td class="sm">' + (TN[p.tm] || '미지정') + '</td><td class="r">' + (p.y ? p.y + '일' : '–') + '</td><td class="r">' + (p.h ? p.h + '회' : '–') + '</td><td class="r">' + (p.k ? p.k + '일' : '–') + '</td><td class="r">' + (p.o ? p.o + '일' : '–') + '</td></tr>').join('') + '</table></div>' : '<div class="empty50">이 달엔 등록된 기록이 없어요.</div>') + '</div>'
      + '<div class="c" style="margin-top:14px"><div class="ch"><h2>날짜별 기록</h2><span class="sm muted" style="margin-left:8px">날짜를 누르면 그날로 가요</span></div>' + (ds.length ? ds.map(x => '<button type="button" class="mr68" data-wd68="' + x.d + '"><b>' + lab(x.d) + (x.d === t ? ' 오늘' : '') + '</b><span>' + chips(x.a, x.b) + '</span></button>').join('') : '<div class="empty50">이 달엔 등록된 기록이 없어요.</div>') + '</div>'; }
  const o = offs(P.d), w = P.d === t ? '오늘 ' : '이날 ', wk = []; for (let i = 1; i <= 7; i++) { const d = add(P.d, i), a = outs(d), b = offs(d); if (a.length || b.length) wk.push('<button type="button" class="mr68" data-wd68="' + d + '"><b>' + lab(d) + '</b><span>' + chips(a, b) + '</span></button>'); }
  return warn + bar + '<div class="who">' + box('pin', '외근·출장', outs(P.d), oRow, w + '등록된 외근·출장이 없어요.') + box('leave', '연차·휴가', o.filter(x => !half(x.l.type)), lRow, w + '쉬는 사람이 없어요.') + box('preorder', '반차', o.filter(x => half(x.l.type)), lRow, w + '반차인 사람이 없어요.') + '</div>'
    + '<div class="c" style="margin-top:14px"><div class="ch"><h2>이후 7일</h2><span class="sm muted" style="margin-left:8px">' + lab(add(P.d, 1)) + ' ~ ' + lab(add(P.d, 7)) + '</span></div>' + (wk.join('') || '<div class="empty50">등록된 일정이 없어요.</div>') + '</div>';
}
function page() {
  const g = gate(), head = X.ph({ crumb: X.crumbOf('where'), title: '근무 현황', desc: '외근·출장, 연차, 반차를 날짜별로 봐요. 지난 날짜도 남아 있어요. 외근·직출·직퇴·출장은 본인이 등록하고, 연차·반차는 휴가 신청이 올라오면 자동으로 떠요.', act: g ? '' : '<button class="btn" data-sl59>' + X.ic('leave') + '휴가 신청</button><button class="btn pri" data-sn59>' + X.ic('pin') + '외근·출장 등록</button>' });
  return g ? head + g : head + '<div id="wb68">' + inner() + '</div><div class="c" id="wm68w" style="margin-top:14px"><div id="wm68"></div></div>';
}
let mk = '';
function after() { mk = ''; memoDay(); }
function memoDay() { const w = $('#wm68w'), m = $('#wm68'); if (!w || !ST.staff) return; w.hidden = P.m !== 'day'; if (P.m !== 'day' || mk === P.d) return; mk = P.d; B.memo(m, ['days', P.d], { scope: 'page', title: lab(P.d) + ' 메모', ph: '예: 오후 4시 전체 회의, 택배 기사님 15시 도착' }); }
// 다시 그려도 쓰던 메모는 그대로
function draw() { if (!X.cur || X.cur.id !== 'where') return; const b = $('#wb68'); if (b && ST.staff) { b.innerHTML = inner(); memoDay(); } else { const w = $('#page .wrap'); if (w) { w.innerHTML = page(); after(); } } }
async function excel() {
  const ym = P.d.slice(0, 7), L = P.m === 'day' ? [P.d] : days(ym), R = [['날짜', '구분', '이름', '팀', '장소·내용', '시간', '상태']];
  L.forEach(d => { outs(d).forEach(x => R.push([d, x.k, x.n, TN[x.tm] || '', [x.p, x.w].filter(Boolean).join(' · '), x.t, '등록'])); offs(d).forEach(x => R.push([d, x.l.type, x.n, TN[x.tm] || '', x.l.reason || '', half(x.l.type), x.w ? '승인 대기' : '승인'])); });
  await B.sheet('근무현황_' + (P.m === 'day' ? P.d : ym) + '.xlsx', [['날짜별', R, [12, 10, 10, 14, 36, 16, 10]]].concat(P.m === 'month' ? [['구성원별', [['이름', '팀', '연차(일)', '반차(회)', '외근·출장(일)']].concat(people(ym).map(p => [p.n, TN[p.tm] || '', p.y, p.h, p.o])), [12, 14, 10, 10, 14]]] : []));
}

function form(id) {
  const dr = F.drawer(); dr.dataset.n50 = ''; dr.dataset.ap68 = ''; const uid = me().uid, all = clean((ST.users[uid] || {}).seat), r = id ? all.find(x => x.id === id) : null; if (id && !r) return; let k = r ? r.k : '외근'; const t = today(), d0 = P.m === 'day' ? P.d : t;
  dr.innerHTML = '<button class="x" aria-label="닫기">✕</button><div class="hd"><h2 style="font-size:18px;font-weight:600">' + (r ? '외근·출장 수정' : '외근·출장 등록') + '</h2><div class="sm muted">회사 계정으로 로그인한 직원에게 보여요.</div></div><div class="bd f50"><label>종류</label><div class="kd59">' + KS.map(x => '<button type="button" class="chip' + (x === k ? ' on' : '') + '" data-k59="' + x + '">' + x + '</button>').join('') + '</div>'
    + '<div class="g59"><div><label for="sd59">날짜</label><input type="date" id="sd59" value="' + (r ? r.d : d0) + '"></div><div><label for="sf59">끝나는 날</label><input type="date" id="sf59" value="' + (r ? r.e : d0) + '"></div></div>'
    + '<label for="sp59">어디</label><input type="text" id="sp59" maxlength="60" value="' + E(r ? r.p : '') + '" placeholder="예: 동대문 시장, 희망사"><label for="sw59">무슨 일 (선택)</label><input type="text" id="sw59" maxlength="100" value="' + E(r ? r.w : '') + '" placeholder="예: 원단 픽업"><label for="st59">시간 (선택)</label><input type="text" id="st59" maxlength="40" value="' + E(r ? r.t : '') + '" placeholder="예: 14시 복귀, 16시 출발 후 직퇴">'
    + '<div class="err" id="sx59"></div><div style="display:flex;gap:8px;margin-top:6px"><button class="btn pri" id="ss59">' + (r ? '저장' : '등록') + '</button>' + (r ? '<button class="btn" id="sr59">삭제</button>' : '') + '<button class="btn" id="sc59">취소</button></div></div>';
  requestAnimationFrame(() => dr.classList.add('on')); const close = () => dr.classList.remove('on'), er = m => { $('#sx59').textContent = m; };
  dr.querySelector('.x').onclick = close; $('#sc59').onclick = close; $$('[data-k59]', dr).forEach(b => { b.onclick = () => { k = b.dataset.k59; $$('[data-k59]', dr).forEach(x => x.classList.toggle('on', x === b)); }; });
  $('#sd59').onchange = () => { const a = $('#sd59').value; if (a && $('#sf59').value < a) $('#sf59').value = a; };
  const put = async L => { const b = $('#ss59'); b.disabled = true; er('저장 중…'); try { await F.fs.setDoc(F.fs.doc(F.db, 'users', uid), { seat: L.sort((a, b) => a.d < b.d ? -1 : 1).slice(-600) }, { merge: true }); close(); } catch (e) { er('저장 실패: ' + (e.code || e.message)); b.disabled = false; } };
  const now = () => clean((ST.users[uid] || {}).seat);
  $('#ss59').onclick = () => { const d = $('#sd59').value, e = $('#sf59').value || d, p = $('#sp59').value.trim(); if (!DT.test(d)) return er('날짜를 골라 주세요.'); if (e < d) return er('끝나는 날이 시작보다 빨라요.'); if (!p && k !== '직출' && k !== '직퇴') return er('어디 가는지 적어 주세요.'); const x = { id: r ? r.id : Date.now().toString(36) + Math.random().toString(36).slice(2, 5), k, d, e, p, w: $('#sw59').value.trim(), t: $('#st59').value.trim() }; put(now().filter(y => y.id !== x.id).concat(x)); };
  if (r) $('#sr59').onclick = () => { if (confirm('이 외근을 지울까요?')) put(now().filter(y => y.id !== r.id)); };
}

// ---------- 홈 '결재 대기' 카드
function homeHTML() {
  if (!ST.ready) return '<div class="sm muted">로그인 확인 중…</div>'; if (!ST.user) return '<div class="sm muted">회사 계정으로 로그인하면 내 결재와 오늘 근무 현황이 떠요.</div>'; if (!ST.staff) return '<div class="sm muted">회사 계정(@pillowbook.kr)으로 로그인해야 볼 수 있어요.</div>';
  const A = X.appr || { todo: () => [], recv: () => [], mine: () => [] }, a = todo(), b = recv(), m = mine(), t = today(), o = outs(t), l = offs(t), nx = x => '다음 결재: ' + E(nameOf((x.next || '').toLowerCase())), PW = s => '<span class="pill wait">' + s + '</span>', PG = '<span class="pill">기다리는 중</span>';
  const row = (h, s, p) => '<div class="row" data-go="leave" style="cursor:pointer"><div class="t"><b>' + h + '</b><span>' + s + '</span></div>' + p + '</div>', aw = (x, s, p) => '<div class="row" data-nofmt data-go="approval" data-ao68="' + x.id + '" style="cursor:pointer"><div class="t"><b>' + E(x.title) + '</b><span>' + s + '</span></div>' + p + '</div>', won = x => x.amt ? ' · ₩' + Number(x.amt).toLocaleString('ko-KR') : '';
  const L1 = A.todo().map(x => aw(x, E(x.kind) + ' · ' + E(x.name) + won(x), PW('결재하기'))).concat(A.recv().map(x => aw(x, E(x.kind) + ' · 승인 끝남' + won(x), PW('처리하기'))), A.mine().map(x => aw(x, '내가 올림 · ' + nx(x), PG)));
  const L2 = a.map(x => row(E(x.name) + ' · ' + E(ltx(x)), '휴가 신청 · ' + (TN[x.team] || '팀 미지정'), PW('승인하기'))).concat(b.map(x => row(E(x.name) + ' · ' + E(ltx(x)), '대표 결재 끝남', PW('확인하기'))), m.map(x => row('내 휴가 · ' + E(ltx(x)), nx(x), PG)), others().map(x => row(E(x.name || nameOf(x.email)) + ' · ' + E(ltx(x)), (TN[x.team] || TN[team(x.email)] || '팀 미지정') + ' · ' + nx(x), PG)));
  const R = X.reqs, rq = (x, s, p) => '<div class="row" data-go="reqs" data-or71="' + x.id + '" style="cursor:pointer"><div class="t"><b>' + E(x.title) + '</b><span>' + s + '</span></div>' + p + '</div>', L3 = R ? R.wait().map(x => rq(x, E(x.kind) + ' · ' + E(x.name), PW('새 요청'))).concat(R.news().map(x => rq(x, '내 요청 · ' + E(x.status), PW('답변 보기')))) : [];
  const hd = (n, c, g) => '<div class="sh59"><b>' + n + (c ? ' <span class="pill' + (c > 0 ? ' wait' : '') + '">' + c + '</span>' : '') + '</b><a href="#' + g + '" data-go="' + g + '">' + { approval: '전자결재로 가기 ', leave: '휴가로 가기 ', where: '전체 보기 ', reqs: '기능 요청으로 가기 ' }[g] + (X.ic ? X.ic('arrow') : '') + '</a></div>', sec = (n, L, g, none) => hd(n, L.length, g) + (L.length ? '<div class="list">' + L.slice(0, 3).join('') + '</div>' + (L.length > 3 ? '<button class="pmore" data-go="' + g + '">' + (L.length - 3) + '개 더 보기</button>' : '') : '<div class="sm muted">' + none + '</div>');
  return sec('전자결재', L1, 'approval', '처리할 전자결재가 없어요.') + sec('휴가', L2, 'leave', '처리할 휴가가 없어요.') + (L3.length ? sec('기능 요청', L3, 'reqs', '') : '')
    + hd('근무 현황', 0, 'where') + (o.length || l.length ? '<div>' + chips(o, l) + '</div>' : '<div class="sm muted">오늘 등록된 외근·휴가가 없어요.</div>');
}
// v90 (12/24 국주): 홈 맨 위 '나한테 온 것' 한 줄 — 결재·승인할 것, 내 연차 소멸, 오늘 자리 비운 사람·오늘 일정. 있을 때만 보이고 없으면 아예 안 그림
function topHTML() {
  if (!ST.ready || !ST.staff) return ''; const A = X.appr || { todo: () => [], recv: () => [] }, t = X.TODAY || today(), it = [];
  const put = (g, k, v, hot, tt) => it.push('<button type="button" class="tp90' + (hot ? ' hot' : '') + '" data-go="' + g + '"' + (tt ? ' title="' + E(tt) + '"' : '') + '><em>' + k + '</em>' + v + '</button>');
  const n1 = A.todo().length, n2 = A.recv().length, a = todo().length, b = recv().length, R = X.reqs, rw = R && R.wait ? R.wait().length : 0;
  if (n1) put('approval', '결재할 문서', n1 + '건', 1); if (n2) put('approval', '처리할 문서', n2 + '건', 1); if (a) put('leave', '승인할 휴가', a + '건', 1); if (b) put('leave', '확인할 휴가', b + '건', 1); if (rw) put('reqs', '새 기능 요청', rw + '건', 0);
  const ex = window.PBQ && PBQ.exp ? PBQ.exp(+t.slice(0, 4)) : null; if (ex && ex.n > 0) put('leave', '내 연차', ex.n + '일 12/31 소멸' + (ex.dd >= 0 ? ' · D-' + ex.dd : ''), ex.hot, PBQ.expTxt(ex));
  const lv = offs(t), o = outs(t), aw = lv.map(x => x.n + ' ' + x.l.type + (x.w ? '(대기)' : '')).concat(o.map(x => x.n + ' ' + x.k));
  if (aw.length) put('where', '오늘 자리 비움 ' + aw.length, E(aw.slice(0, 3).join(' · ')) + (aw.length > 3 ? ' 외 ' + (aw.length - 3) : ''), 0, aw.join(' · '));
  if (window.PBCAL && PBCAL.list) { const ev = PBCAL.list().filter(c => c.cat !== 'leave' && c.cat !== 'out' && c.d <= t && t <= PBCAL.endOf(c)); if (ev.length) put('calendar', '오늘 일정 ' + ev.length, E(ev.slice(0, 2).map(c => (c.tm ? c.tm + ' ' : '') + (c.t || PBCAL.kindOf(c))).join(' · ')) + (ev.length > 2 ? ' 외 ' + (ev.length - 2) : ''), 0, ev.map(PBCAL.label).join(' · ')); }
  // v91: 다른 파일이 넣는 칩 (1월 할 일 · 채널 작업 · 재무팀 요청) — [종류, 이동, 이름, 값, 진하게, 설명, 끝냄 키]
  (window.PBTOPX || []).forEach(f => { try { (f(t) || []).forEach(r => { put(r[1], r[2], r[3] + (r[0] === 'task' && r[6] ? ' <span class="x90" data-dd91="' + E(r[6]) + '" title="끝냄 — 다시 안 보이게" role="button" aria-label="끝냄">✕</span>' : ''), r[4], r[5]); }); } catch (e) { } });
  return it.length ? '<div class="top90" role="region" aria-label="나한테 온 것"><b>나한테 온 것</b>' + it.join('') + '</div>' : '';
}
function top90() {
  if (!X.cur || X.cur.id !== 'home') return;
  const pg = $('#page'), qa = pg && $('.qa', pg); if (!qa) return; let el = $('.top90w', pg); const h = topHTML();
  if (!h) { if (el) el.remove(); return; } if (!el) { el = document.createElement('div'); el.className = 'top90w'; qa.insertAdjacentElement('afterend', el); } if (el._h !== h) { el.innerHTML = h; el._h = h; }
}
if (!document.getElementById('css90t')) { const c = document.createElement('style'); c.id = 'css90t'; c.textContent = '.top90{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin:0 0 16px}.top90>b{font-size:12px;color:var(--ink2);font-weight:600;margin-right:2px}.tp90{display:inline-flex;align-items:center;gap:7px;font:inherit;font-size:13px;font-weight:600;padding:7px 13px;border-radius:999px;border:1px solid var(--line-2,rgba(17,17,17,.1));background:var(--card,#fff);color:var(--ink);cursor:pointer;max-width:100%}.tp90 em{font-style:normal;font-weight:500;color:var(--ink2);font-size:12px;white-space:nowrap}.tp90:hover{border-color:var(--ink)}.tp90 .x90{margin-left:2px;font-size:11px;opacity:.5;padding:0 2px}.tp90 .x90:hover{opacity:1}.tp90.hot{background:#111;color:#fff;border-color:#111}.tp90.hot em{color:rgba(255,255,255,.65)}html.dark .tp90.hot{background:#f4f4f2;color:#111}html.dark .tp90.hot em{color:rgba(0,0,0,.55)}@media(max-width:760px){.top90{gap:6px}.top90>b{width:100%}.tp90{font-size:12.5px;padding:6px 11px}}'; document.head.appendChild(c); }
function home() {
  if (!X.cur || X.cur.id !== 'home') return; try { top90(); } catch (e) { } const h = $$('#page .c h2').find(x => x.textContent.trim() === '결재 대기'), c = h && h.closest('.c'); if (!c) return;
  c.classList.remove('exc'); const pe = $('.ch .pill.ex', c); if (pe) pe.remove(); const mo = $('.ch .more', c); if (mo) mo.remove();
  let b = $('.seat59', c); if (!b) { Array.from(c.children).forEach(x => { if (!x.classList.contains('ch') && !x.classList.contains('hedt')) x.remove(); }); b = document.createElement('div'); b.className = 'seat59'; c.appendChild(b); } const n = homeHTML(); if (b._h !== n) { b.innerHTML = n; b._h = n; }
}
// 캘린더 · 홈 '이번 주' 에 실제 휴가 (예시 휴가는 지움)
function putEv(el, iso) { $$('.ev59', el).forEach(x => x.remove()); if (!ST.staff || !iso) return; offs(iso).forEach(o => el.insertAdjacentHTML('beforeend', '<div class="ev ev59" data-c="leave" data-go="leave" style="border-left-color:var(--cat-leave);cursor:pointer' + (o.w ? ';opacity:.65' : '') + '" title="' + E(o.n + ' ' + ltx(o.l) + (o.w ? ' (승인 대기)' : '')) + '">' + E(o.n) + ' ' + E(o.l.type) + (o.w ? ' (대기)' : '') + '</div>'));
  // v86: 근무 현황에 올린 외근·직출·직퇴·출장도 캘린더·홈 '이번 주'에 (범주 '외근·출장')
  outs(iso).forEach(o => el.insertAdjacentHTML('beforeend', '<div class="ev ev59" data-c="out" data-go="where" style="border-left-color:#7A6A9E;cursor:pointer" title="' + E([o.n + ' ' + o.k + (o.p ? ' · ' + o.p : ''), o.e > o.d ? lab(o.d) + ' ~ ' + lab(o.e) : '', o.w, o.t].filter(Boolean).join(' · ')) + '">' + E(o.n + ' ' + o.k + (o.p ? ' · ' + o.p : '')) + '</div>')); }
function evs() { const id = X.cur && X.cur.id; if (id === 'calendar') $$('#calG .cd[data-d]').forEach(c => putEv(c, c.dataset.d)); if (id === 'home') { const t = X.TODAY || today(); $$('#hWk .d').forEach((c, i) => putEv(c, add(t, i))); } }
let last = -1;
function sync() {
  const n = ST.staff ? todo().length + recv().length : 0, q = ST.staff && X.appr ? X.appr.todo().length + X.appr.recv().length : 0, I = X.ITEM || {}; if (n + '|' + q !== last) { last = n + '|' + q; if (I.leave) I.leave.bd = n || 0; if (I.approval) I.approval.bd = q || 0; if (X.menu) X.menu(); }
  if (X.cur && X.cur.id === 'where') draw(); home(); evs();
}
['pb-cal', 'pb-quota'].forEach(x => window.addEventListener(x, () => { try { top90(); } catch (e) { } }));   // v90: 캘린더 일정이 바뀌면 홈 맨 위 줄도
X.R.where = page; X.A.where = after; B.onPer('where', P, draw);
const I = X.ITEM || {}; if (I.where) I.where.st = null; if (X.menu) X.menu();   // 전자결재 '3' 은 예시 숫자였음
const ah = X.A.home; X.A.home = function () { if (ah) ah.apply(this, arguments); const f = () => { home(); evs(); }; f(); setTimeout(f, 400); setTimeout(f, 1500); };
const ac = X.A.calendar; X.A.calendar = function () { if (ac) ac.apply(this, arguments); evs(); };
['pb-org', 'pb-auth', 'pb-users', 'pb-appr', 'pb-reqs'].forEach(e => window.addEventListener(e, sync)); document.addEventListener('visibilitychange', () => { if (!document.hidden) sync(); });
document.addEventListener('click', e => { const t = s => e.target.closest(s); let b; if (t('[data-sn59]')) return form(null); if ((b = t('[data-se59]'))) return form(b.dataset.se59); if ((b = t('[data-wd68]'))) { P.m = 'day'; P.d = b.dataset.wd68; draw(); $('#page').scrollTop = 0; return; } if ((b = t('[data-wx68]'))) { b.disabled = true; excel().catch(x => alert('엑셀 만들기 실패: ' + B.emsg(x))).finally(() => { b.disabled = false; }); return; } if ((b = t('[data-or71]'))) { const id = b.dataset.or71; setTimeout(() => X.reqs && X.reqs.open(id), 60); return; } if ((b = t('[data-ao68]'))) { const id = b.dataset.ao68; setTimeout(() => X.appr && X.appr.open(id), 60); return; } if (t('[data-sl59]')) { X.go('leave'); const n = $('[data-new51]'); if (n) n.click(); } });
const st = document.createElement('style'); st.textContent = `
.wt68{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin:0 0 14px}.wt68>.btn{margin-left:auto}.mr68{display:grid;grid-template-columns:104px minmax(0,1fr);gap:10px;width:100%;text-align:left;font:inherit;color:inherit;padding:10px 0;border-top:1px solid var(--line);font-size:12.5px;align-items:start}.mr68>b{font-weight:600;padding-top:4px}.mr68:hover>b{text-decoration:underline;text-underline-offset:3px}.mr68 .ch59{margin-bottom:4px}.ps68 td,.ps68 th{white-space:nowrap}.wr59{display:grid;grid-template-columns:84px minmax(0,1fr);gap:10px;padding:10px 0;border-top:1px solid var(--line);align-items:start;font-size:12.5px}.wr59:first-of-type{border-top:0}.wr59>b{font-weight:600;padding-top:4px}
.ch59{display:inline-flex;align-items:center;gap:6px;font-size:12.5px;padding:4px 10px 4px 4px;border-radius:999px;background:rgba(17,17,17,.05);margin:0 6px 6px 0;max-width:100%;overflow-wrap:anywhere}.ch59 em{font-style:normal;font-size:11px;font-weight:600;padding:2px 7px;border-radius:999px;background:#E3ECF7;color:#1F4E86;white-space:nowrap}.ch59.lv em{background:#E4F0E6;color:#2C6A3F}.ch59.w{opacity:.65}
html.dark .ch59{background:rgba(255,255,255,.08)}html.dark .ch59 em{background:#23405F;color:#CFE2F8}html.dark .ch59.lv em{background:#23472E;color:#CDEBD5}
.seat59 .sh59:first-child{margin-top:0;padding-top:0;border-top:0}.sh59{display:flex;align-items:center;justify-content:space-between;margin:16px 0 8px;padding-top:12px;border-top:1px solid var(--line);font-size:13px}.sh59 b{font-weight:600}.sh59 a{font-size:12px;color:var(--ink2);display:inline-flex;align-items:center;gap:4px}.sh59 svg{width:14px;height:14px}
.kd59{display:flex;gap:6px;flex-wrap:wrap}.g59{display:grid;grid-template-columns:1fr 1fr;gap:10px}.f50 input[type=date]{width:100%;font:inherit;font-size:13.5px;border:1px solid var(--line-2);border-radius:12px;padding:10px 12px;background:var(--card,#fff);color:var(--ink);outline:0}html.dark .f50 input[type=date]{color-scheme:dark}
`; document.head.appendChild(st);
if (X.cur && X.cur.id === 'where') X.go('where'); sync();
})();
