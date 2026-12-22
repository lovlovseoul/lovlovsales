// 연차 잔여 — v69 (12/18 국주). quota/{메일}: y2026:{t 총 연차, p 그룹웨어 쓰기 전에 쓴 일수, src 넣은 방법(hand|excel|auto), base 계산 기준(fiscal|hire)}, hire 입사일, upd, updatedAt
// v77 (12/22 국주): 입사일·보유 연차 엑셀로 넣기(입사일로 자동 계산) · 엑셀 받기(연차 현황·휴가 내역·일별) · 캘린더에만 올린 연차·반차도 사용으로 셈(PBCAL)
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
  const c = window.PBCAL ? PBCAL.leaveOf(e, Y).n : 0, hire = (Q[e] || {}).hire || '';
  return { set: !!q && q.t != null, t: q ? +q.t || 0 : 0, p: q ? +q.p || 0 : 0, u, w, c, hire, src: q && q.src || '', base: q && q.base || '', left: q ? (+q.t || 0) - (+q.p || 0) - u - c : 0 };
}
function card(Y) {
  const L = who(); if (!L.length) return ''; const R = L.map(e => ({ e, n: F.nameByEmail(e), tm: F.teamOf(e), ...of(e, Y) })).sort((a, b) => OR.indexOf(a.tm) - OR.indexOf(b.tm) || (a.n < b.n ? -1 : 1));
  const ti = boss() ? '전 직원 연차' : myTeams().map(t => TN[t]).join('·') + ' 연차', anyC = R.some(r => r.c);
  return '<div class="c s12"><div class="ch" style="flex-wrap:wrap;gap:8px"><h2>' + ti + '</h2><span class="pill">' + Y + '년</span><div class="hb77">' + (canEdit() ? '<button type="button" class="btn" data-qx77>엑셀로 넣기</button><button type="button" class="btn" data-qe69>연차 일수 넣기</button>' : '') + '<button type="button" class="btn" data-qd77>엑셀 받기</button></div></div>' + (canEdit() ? '' : '<div class="sm muted" style="margin:-4px 0 8px">팀장·재무팀·대표에게만 보여요. 연차 일수는 재무팀·관리자가 넣어요.</div>') + (err && F.isAdminMe() ? '<div class="sm muted" style="padding:6px 0">연차 일수 저장 공간이 아직 안 열렸어요. 파이어베이스 규칙 v69를 게시하면 쓸 수 있어요.</div>' : '')
    + '<div class="tblw"><table class="qt69"><tr><th>이름</th><th>팀</th><th>입사일</th><th class="r">총 연차</th><th class="r">사용</th>' + (anyC ? '<th class="r">캘린더 등록</th>' : '') + '<th class="r">승인 대기</th><th class="r">남은 연차</th></tr>' + R.map((r, i) => '<tr><td><span style="display:inline-flex;align-items:center;gap:8px">' + (X.av ? X.av(E(r.n.slice(0, 1)), i) : '') + E(r.n) + '</span></td><td class="sm">' + (TN[r.tm] || '미지정') + '</td><td class="sm">' + (r.hire ? E(r.hire) + ' <span class="muted">' + tenure(r.hire) + '</span>' : '<span class="muted">–</span>') + '</td><td class="r">' + (r.set ? n1(r.t) + '일' + (r.src === 'auto' ? '<small class="muted" title="입사일로 자동 계산 (' + (r.base === 'hire' ? '입사일 기준' : '회계연도 기준') + ')"> 자동</small>' : '') : '–') + '</td><td class="r">' + n1(r.p + r.u) + '일</td>' + (anyC ? '<td class="r">' + (r.c ? n1(r.c) + '일' : '–') + '</td>' : '') + '<td class="r">' + (r.w ? n1(r.w) + '일' : '–') + '</td><td class="r">' + (r.set ? '<b' + (r.left < 0 ? ' class="dn"' : '') + '>' + n1(r.left) + '일</b>' : '<span class="muted">일수 넣기 전</span>') + '</td></tr>').join('') + '</table></div>'
    + '<div class="sm muted" style="margin-top:8px">남은 연차 = 총 연차 − 사용(그룹웨어 쓰기 전에 쓴 일수 + 승인된 휴가)' + (anyC ? ' − 캘린더에만 올린 연차·반차(같은 날 휴가 신청이 있으면 그쪽만 셈)' : '') + ' · 주말 빼고, 반차 0.5일</div></div>';
}
// ---------- 근속 · 법정 연차 계산 (근로기준법 60조: 1년 미만 매월 1일(최대 11일), 1년 이상 15일, 3년 이상 2년마다 +1일, 최대 25일)
const pdt = s => new Date(s + 'T00:00:00'), dstr = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const addM = (s, k) => { const d = pdt(s), day = d.getDate(); d.setDate(1); d.setMonth(d.getMonth() + k); const dim = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(); d.setDate(Math.min(day, dim)); return dstr(d); };
function tenure(h) { if (!/^\d{4}-\d{2}-\d{2}$/.test(h)) return ''; const n = new Date(), d = pdt(h); let m = (n.getFullYear() - d.getFullYear()) * 12 + n.getMonth() - d.getMonth() - (n.getDate() < d.getDate() ? 1 : 0); if (m < 0) return '입사 전'; return (m >= 12 ? Math.floor(m / 12) + '년 ' : '') + (m % 12) + '개월'; }
const half = v => Math.round(v * 2) / 2;
function auto(h, Y, base) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(h)) return null; const hy = +h.slice(0, 4), a = Y + '-01-01', z = Y + '-12-31';
  if (Y < hy) return 0; let t = 0;
  for (let k = 1; k <= 11; k++) { const g = addM(h, k); if (g >= a && g <= z && g < addM(h, 12)) t++; }      // 1년 미만: 한 달 채울 때마다 1일 (그해에 생기는 것만)
  if (base === 'hire') { const n = Y - hy; if (n >= 1) t += Math.min(25, 15 + Math.floor((n - 1) / 2)); return t; }      // 입사일 기준: 그해 입사 기념일에 생기는 연차
  if (Y === hy + 1) { const days = (pdt(hy + '-12-31') - pdt(h)) / 864e5 + 1; t += half(15 * days / 365); }                // 회계연도 기준: 입사 다음 해는 입사 해 일한 날만큼 비례
  else if (Y >= hy + 2) t += Math.min(25, 15 + Math.floor((Y - hy - 1) / 2));   // 입사 k년째 해 = 15 + (k−1)/2 내림 (3년째 16, 5년째 17 …)
  return t;
}
function form() {
  const Y = LS.y, dr = F.drawer(), L = everyone().map(e => ({ e, n: F.nameByEmail(e), tm: F.teamOf(e), ...of(e, Y) })).sort((a, b) => OR.indexOf(a.tm) - OR.indexOf(b.tm) || (a.n < b.n ? -1 : 1)); dr.dataset.n50 = ''; dr.dataset.ap68 = '';
  dr.innerHTML = '<button class="x" aria-label="닫기">✕</button><div class="hd"><h2 style="font-size:18px;font-weight:600">' + Y + '년 연차 일수</h2><div class="sm muted">‘전에 쓴 일수’는 그룹웨어로 신청하기 전에 종이로 쓴 휴가예요. 그룹웨어에서 승인된 건 자동으로 빠져요.</div></div><div class="bd f50"><div class="sm muted" style="margin-bottom:8px">입사일을 넣고 ‘입사일로 계산’을 누르면 총 연차가 법정 일수로 채워져요 (회계연도 기준 · 고쳐도 돼요). 여러 명은 ‘엑셀로 넣기’가 빨라요.</div><div class="qg69 q77"><span></span><span>입사일</span><span>총 연차</span><span>전에 쓴 일수</span></div>' + L.map(r => '<div class="qg69 q77" data-q="' + E(r.e) + '"><b>' + E(r.n) + '<small>' + (TN[r.tm] || '팀 미지정') + '</small></b><input type="date" data-h value="' + E(r.hire) + '" aria-label="' + E(r.n) + ' 입사일"><input type="text" inputmode="decimal" data-t value="' + (r.set ? n1(r.t) : '') + '" placeholder="예: 15" aria-label="' + E(r.n) + ' 총 연차"><input type="text" inputmode="decimal" data-p value="' + (r.p ? n1(r.p) : '') + '" placeholder="0" aria-label="' + E(r.n) + ' 전에 쓴 일수"></div>').join('') + '<div class="err" id="qx69"></div><div style="display:flex;gap:8px;margin-top:6px;flex-wrap:wrap"><button class="btn pri" id="qs69">저장</button><button class="btn" id="qa77">입사일로 계산</button><button class="btn" id="qc69">취소</button></div></div>';
  requestAnimationFrame(() => dr.classList.add('on')); const close = () => dr.classList.remove('on'); $('.x', dr).onclick = close; $('#qc69').onclick = close;
  $('#qa77').onclick = () => { let n = 0; $$('[data-q]', dr).forEach(d => { const h = $('[data-h]', d).value, v = auto(h, Y, 'fiscal'); if (v != null) { $('[data-t]', d).value = n1(v); n++; } }); $('#qx69').textContent = n ? n + '명 계산했어요 (회계연도 기준). 확인하고 저장을 눌러 주세요.' : '입사일이 들어간 사람이 없어요.'; };
  $('#qs69').onclick = async () => {
    const er = m => { $('#qx69').textContent = m; }, W = []; for (const d of $$('[data-q]', dr)) { const a = $('[data-t]', d).value.trim(), b = $('[data-p]', d).value.trim(), h = $('[data-h]', d).value, r = L.find(x => x.e === d.dataset.q); if (!a && !b && !r.set && !h) continue; if (!a && !r.set) { if (h !== r.hire) W.push([r.e, null, h]); continue; } const t = +a, p = +(b || 0); if (!a || !(t >= 0 && t <= 60) || !(p >= 0 && p <= 60) || t * 2 % 1 || p * 2 % 1) return er(r.n + ': 0~60 사이로 0.5일 단위로 적어 주세요.'); if (r.set && r.t === t && r.p === p && h === r.hire) continue; const ok = h && auto(h, Y, 'fiscal') === t; W.push([r.e, { t, p, src: ok ? 'auto' : 'hand', base: ok ? 'fiscal' : (r.base || '') }, h]); }
    if (!W.length) return close(); $('#qs69').disabled = true; er('저장 중…');
    try { for (const [e, v, h] of W) await fs.setDoc(fs.doc(F.db, 'quota', e), { ...(v ? { ['y' + Y]: v } : {}), ...(h ? { hire: h } : {}), upd: { name: F.nameOf(ST.user), email: mail() }, updatedAt: fs.serverTimestamp() }, { merge: true }); close(); } catch (e) { er('저장 실패: ' + (e.code === 'permission-denied' ? '파이어베이스 규칙 v69를 게시했는지 확인해 주세요.' : B.emsg(e))); $('#qs69').disabled = false; }
  };
}
// ---------- 엑셀로 넣기: 이름(또는 메일) · 입사일 · 총(보유) 연차 · 이미 쓴 연차 · 남은 연차 — 칸 이름은 자동으로 찾고 화면에서 바꿀 수 있음
let XLP = null; const xl = () => XLP || (XLP = new Promise((ok, no) => { if (window.XLSX) return ok(window.XLSX); const sc = document.createElement('script'); sc.src = 'xlsx.core.min.js?v=0.20.3'; sc.onload = () => ok(window.XLSX); sc.onerror = () => { XLP = null; no(new Error('엑셀 도구를 못 불러왔어요')); }; document.head.appendChild(sc); }));
const COLS = [['', '쓰지 않음'], ['n', '이름'], ['e', '메일'], ['h', '입사일'], ['t', '총 연차 (올해 받은·보유)'], ['p', '이미 쓴 연차'], ['l', '남은 연차']];
const guess = h => { h = String(h || '').replace(/\s/g, ''); return /메일|mail|계정|아이디/i.test(h) ? 'e' : /입사|입사일|입사일자/.test(h) ? 'h' : /이름|성명|직원명|사원명/.test(h) ? 'n' : /잔여|남은|남은연차/.test(h) ? 'l' : /사용|쓴|소진/.test(h) ? 'p' : /총|발생|부여|보유|연차일수|연차수|연차$/.test(h) ? 't' : ''; };
function xdate(v, Z) {
  if (v == null || v === '') return ''; if (v instanceof Date) return dstr(v);
  if (typeof v === 'number') { if (v > 19000000 && v < 21000000) { const t = String(Math.round(v)); return t.slice(0, 4) + '-' + t.slice(4, 6) + '-' + t.slice(6, 8); } const d = Z && Z.SSF ? Z.SSF.parse_date_code(v) : null; return d ? d.y + '-' + String(d.m).padStart(2, '0') + '-' + String(d.d).padStart(2, '0') : ''; }
  const m = String(v).trim().match(/^(\d{2,4})\s*[-./년]\s*(\d{1,2})\s*[-./월]\s*(\d{1,2})/) || String(v).trim().match(/^(\d{4})(\d{2})(\d{2})$/); if (!m) return '';
  const y = m[1].length === 2 ? 2000 + +m[1] : +m[1]; return y + '-' + String(+m[2]).padStart(2, '0') + '-' + String(+m[3]).padStart(2, '0');
}
const xnum = v => { if (v == null || v === '') return null; const n = +String(v).replace(/[^\d.\-]/g, ''); return isFinite(n) && String(v).trim() !== '' ? n : null; };
function people() { const m = {}; Object.values(ST.users || {}).forEach(u => { const e = (u.email || '').toLowerCase(); if (e) m[e] = u.name || ''; }); return m; }
function importForm() {
  const Y = LS.y, dr = F.drawer(); dr.dataset.n50 = ''; dr.dataset.ap68 = ''; let A = null, map = [], hr = 0, base = 'fiscal';
  dr.innerHTML = '<button class="x" aria-label="닫기">✕</button><div class="hd"><h2 style="font-size:18px;font-weight:600">' + Y + '년 연차 — 엑셀로 넣기</h2><div class="sm muted">직원별 <b>이름(또는 회사 메일) · 입사일 · 보유(총) 연차 · 이미 쓴 연차</b>가 있는 엑셀을 올리면, 그룹웨어 사람과 맞춰서 한 번에 넣어요. 총 연차 칸이 비어 있으면 입사일로 법정 일수를 계산해요. ‘이미 쓴 연차’는 그룹웨어 밖(종이 신청서)에서 쓴 것만 넣어 주세요 — 그룹웨어 승인 휴가와 캘린더에 올린 연차는 자동으로 빠져요.</div></div>'
    + '<div class="bd f50"><div style="display:flex;gap:8px;flex-wrap:wrap"><label class="btn pri" style="cursor:pointer">엑셀 고르기<input type="file" id="qf77" accept=".xlsx,.xls,.csv" hidden></label><button type="button" class="btn" id="qt77">양식 받기 (지금 직원 목록)</button></div>'
    + '<label>입사일로 계산할 때 기준</label><div class="kd59" id="qb77"><button type="button" class="chip on" data-b77="fiscal">회계연도 (1/1~12/31)</button><button type="button" class="chip" data-b77="hire">입사일 기준</button></div><div class="sm muted" style="margin-top:6px">근로기준법: 1년 미만은 한 달마다 1일(최대 11일), 1년 이상 15일, 3년째부터 2년마다 +1일(최대 25일). 회계연도 기준은 입사 다음 해에 입사 해 근무 일수만큼 비례. 이 표는 1월~12월 단위라 회계연도 기준이 잘 맞아요.</div>'
    + '<div id="qm77"></div><div id="qv77"></div><div class="err" id="qe77" role="alert"></div><div style="display:flex;gap:8px;margin-top:6px"><button class="btn pri" id="qs77" disabled>저장</button><button class="btn" id="qc77">취소</button></div></div>';
  requestAnimationFrame(() => dr.classList.add('on')); const close = () => dr.classList.remove('on'); $('.x', dr).onclick = close; $('#qc77').onclick = close;
  const er = m => { $('#qe77').textContent = m || ''; };
  $('#qt77').onclick = () => { const P = people(), R = Object.keys(P).sort((a, b) => P[a] < P[b] ? -1 : 1).map(e => { const o = of(e, Y); return [P[e] || F.nameByEmail(e), e, TN[F.teamOf(e)] || '', o.hire || '', o.set ? o.t : '', o.p || '', '']; }); B.sheet('연차_양식_' + Y + '.xlsx', [['연차', [['이름', '메일', '팀', '입사일 (2024-03-02)', '총 연차 (' + Y + '년 받은 일수, 비우면 입사일로 계산)', '이미 쓴 연차 (그룹웨어 밖에서 쓴 것)', '메모']].concat(R), [10, 28, 10, 16, 22, 22, 20]]]).catch(x => er('양식 만들기 실패: ' + B.emsg(x))); };
  $('#qb77').onclick = e => { const b = e.target.closest('[data-b77]'); if (!b) return; base = b.dataset.b77; $$('#qb77 .chip').forEach(x => x.classList.toggle('on', x === b)); preview(); };
  $('#qf77').onchange = async e => { const f = e.target.files[0]; if (!f) return; er('읽는 중…'); try { const Z = await xl(), wb = Z.read(await f.arrayBuffer(), { type: 'array', cellDates: true }), ws = wb.Sheets[wb.SheetNames[0]]; A = Z.utils.sheet_to_json(ws, { header: 1, raw: true, defval: '' });
      hr = A.findIndex(r => r.some(c => /이름|성명|메일|입사/.test(String(c)))); if (hr < 0) hr = 0; map = (A[hr] || []).map(guess); A.Z = Z; er(''); drawMap(); preview(); } catch (x) { er('엑셀을 못 읽었어요: ' + B.emsg(x)); } };
  const drawMap = () => { $('#qm77').innerHTML = '<label>칸 맞추기 <span class="muted" style="font-weight:400">(제목 줄 ' + (hr + 1) + '번째 줄)</span></label><div class="qmg77">' + (A[hr] || []).map((h, i) => '<div><span>' + E(String(h || '(빈 칸)')) + '</span><select data-m77="' + i + '">' + COLS.map(c => '<option value="' + c[0] + '"' + (map[i] === c[0] ? ' selected' : '') + '>' + c[1] + '</option>').join('') + '</select></div>').join('') + '</div>'; $('#qm77').onchange = ev => { const s2 = ev.target.closest('[data-m77]'); if (s2) { map[+s2.dataset.m77] = s2.value; preview(); } }; };
  let rows = [];
  function preview() {
    if (!A) return; const P = people(), byName = {}; Object.keys(P).forEach(e => { const k = (P[e] || '').replace(/\s/g, ''); (byName[k] = byName[k] || []).push(e); }); const col = k => map.indexOf(k);
    if (col('n') < 0 && col('e') < 0) { $('#qv77').innerHTML = ''; $('#qs77').disabled = true; return er('이름이나 메일 칸을 골라 주세요.'); } er('');
    rows = A.slice(hr + 1).filter(r => r.some(c => String(c).trim() !== '')).map(r => {
      const g = k => col(k) < 0 ? '' : r[col(k)], name = String(g('n') || '').trim(), em = String(g('e') || '').trim().toLowerCase(), h = xdate(g('h'), A.Z), tx = xnum(g('t')), px = xnum(g('p')), lx = xnum(g('l'));
      let e = /@/.test(em) ? em : '', why = ''; if (!e && name) { const c = byName[name.replace(/\s/g, '')] || []; if (c.length === 1) e = c[0]; else why = c.length ? '같은 이름 ' + c.length + '명 — 메일 칸 필요' : '그룹웨어에 없는 이름 — 메일 칸을 넣거나 먼저 한 번 로그인'; }
      if (e && !/@pillowbook\.kr$/.test(e)) { why = '회사 메일이 아님'; e = ''; }
      const o = e ? of(e, Y) : null, a = auto(h, Y, base); let t = tx, p = px != null ? px : o ? o.p : 0, src = 'excel';
      if (t == null && lx != null) { t = lx + (px || 0) + (o ? o.u + o.c : 0); }        // 남은 연차만 있으면: 남은 + 이미 쓴 + 그룹웨어 사용 = 총
      if (t == null && a != null) { t = a; src = 'auto'; }
      if (!why && t == null && !h) why = '입사일·연차가 비어 있음';
      if (!why && t != null && (!(t >= 0 && t <= 60) || !(p >= 0 && p <= 60))) why = '일수가 0~60 밖';
      return { name: name || (e ? P[e] : ''), e, h, t: t == null ? null : half(t), p: half(p || 0), src, a, why, o };
    });
    const ok = rows.filter(r => !r.why), bad = rows.filter(r => r.why);
    $('#qv77').innerHTML = '<label>미리보기 · 넣을 사람 ' + ok.length + '명' + (bad.length ? ' · 못 넣는 줄 ' + bad.length + '개' : '') + '</label><div class="tblw"><table class="qt69"><tr><th>이름</th><th>입사일</th><th class="r">총 연차</th><th class="r">이미 쓴</th><th class="r">입사일 계산</th><th>메모</th></tr>' + rows.map(r => '<tr' + (r.why ? ' class="muted"' : '') + '><td>' + E(r.name || '?') + (r.e ? '<div class="sm muted">' + E(r.e) + '</div>' : '') + '</td><td class="sm">' + (r.h || '–') + (r.h ? '<div class="sm muted">' + tenure(r.h) + '</div>' : '') + '</td><td class="r">' + (r.t == null ? '–' : n1(r.t) + '일' + (r.src === 'auto' ? ' <small class="muted">자동</small>' : '')) + '</td><td class="r">' + n1(r.p) + '일</td><td class="r sm">' + (r.a == null ? '–' : n1(r.a) + '일' + (r.t != null && r.src !== 'auto' && Math.abs(r.a - r.t) >= 0.5 ? ' <b style="color:#B4690E" title="엑셀 값과 다름">≠</b>' : '')) + '</td><td class="sm">' + (r.why ? '<span style="color:#B42318">' + E(r.why) + '</span>' : r.o && r.o.set ? '지금 ' + n1(r.o.t) + '일 → 바뀜' : '새로') + '</td></tr>').join('') + '</table></div><div class="sm muted" style="margin-top:6px">≠ = 엑셀의 총 연차가 입사일로 계산한 법정 일수와 달라요 (회사 기준이 다르면 그대로 두면 돼요). 저장하면 엑셀 값이 우선이에요.</div>';
    $('#qs77').disabled = !ok.length;
  }
  $('#qs77').onclick = async () => { const ok = rows.filter(r => !r.why); if (!ok.length) return; $('#qs77').disabled = true; er('저장 중… 0/' + ok.length); let n = 0;
    try { for (const r of ok) { await fs.setDoc(fs.doc(F.db, 'quota', r.e), { ...(r.t != null ? { ['y' + Y]: { t: r.t, p: r.p, src: r.src, base: r.src === 'auto' ? base : '' } } : {}), ...(r.h ? { hire: r.h } : {}), upd: { name: F.nameOf(ST.user), email: mail() }, updatedAt: fs.serverTimestamp() }, { merge: true }); n++; er('저장 중… ' + n + '/' + ok.length); } close(); }
    catch (x) { er('저장 실패 (' + n + '명까지 저장됨): ' + (x.code === 'permission-denied' ? '재무팀·관리자만 넣을 수 있어요 (파이어베이스 규칙 v69).' : B.emsg(x))); $('#qs77').disabled = false; } };
}

// ---------- 엑셀 받기: 연차 현황 · 휴가 내역 · 일별 (기간 고르기)
function exportForm() {
  const Y = LS.y, td = dstr(new Date()), dr = F.drawer(); dr.dataset.n50 = ''; dr.dataset.ap68 = '';
  const Pq = [['이번 달', td.slice(0, 8) + '01', dstr(new Date(+td.slice(0, 4), +td.slice(5, 7), 0))], [Y + '년', Y + '-01-01', Y + '-12-31'], ['지난달', dstr(new Date(+td.slice(0, 4), +td.slice(5, 7) - 2, 1)), dstr(new Date(+td.slice(0, 4), +td.slice(5, 7) - 1, 0))]];
  dr.innerHTML = '<button class="x" aria-label="닫기">✕</button><div class="hd"><h2 style="font-size:18px;font-weight:600">휴가 엑셀 받기</h2><div class="sm muted">' + (boss() ? '전 직원' : myTeams().map(t => TN[t]).join('·')) + ' · 시트 3개: 연차 현황(' + Y + '년) · 휴가 내역 · 일별</div></div>'
    + '<div class="bd f50"><label>기간</label><div class="kd59" id="xq77">' + Pq.map((q, i) => '<button type="button" class="chip' + (i === 1 ? ' on' : '') + '" data-x77="' + q[1] + '|' + q[2] + '">' + q[0] + '</button>').join('') + '</div><div class="g59" style="margin-top:8px"><div><label for="xa77">시작</label><input type="date" id="xa77" value="' + Pq[1][1] + '"></div><div><label for="xb77">끝</label><input type="date" id="xb77" value="' + Pq[1][2] + '"></div></div>'
    + '<div class="ck"><label><input type="checkbox" id="xw77" checked> 승인 대기도 넣기</label><label><input type="checkbox" id="xc77" checked> 캘린더에 올린 연차·반차도 넣기</label></div><div class="err" id="xe77"></div><div style="display:flex;gap:8px;margin-top:6px"><button class="btn pri" id="xs77">엑셀 받기</button><button class="btn" id="xx77">닫기</button></div></div>';
  requestAnimationFrame(() => dr.classList.add('on')); const close = () => dr.classList.remove('on'); $('.x', dr).onclick = close; $('#xx77').onclick = close;
  $('#xq77').onclick = e => { const b = e.target.closest('[data-x77]'); if (!b) return; const [a, z] = b.dataset.x77.split('|'); $('#xa77').value = a; $('#xb77').value = z; $$('#xq77 .chip').forEach(x => x.classList.toggle('on', x === b)); };
  $('#xs77').onclick = async () => { const a = $('#xa77').value, z = $('#xb77').value; if (!a || !z || z < a) return void ($('#xe77').textContent = '기간을 확인해 주세요.'); $('#xs77').disabled = true; $('#xe77').textContent = '만드는 중…'; try { await excel(a, z, $('#xw77').checked, $('#xc77').checked); close(); } catch (x) { $('#xe77').textContent = '엑셀 만들기 실패: ' + B.emsg(x); $('#xs77').disabled = false; } };
}
async function excel(a, z, withW, withC) {
  const Y = LS.y, L = who(), inL = e => L.includes((e || '').toLowerCase()), WDS = '일월화수목금토', wdn = d => WDS[pdt(d).getDay()];
  const S1 = [['이름', '메일', '팀', '입사일', '근속', '총 연차', '넣은 방법', '그룹웨어 쓰기 전에 쓴', '승인된 휴가', '캘린더 등록', '승인 대기', '남은 연차']].concat(L.map(e => ({ e, n: F.nameByEmail(e), tm: F.teamOf(e), ...of(e, Y) })).sort((x, y) => OR.indexOf(x.tm) - OR.indexOf(y.tm) || (x.n < y.n ? -1 : 1)).map(r => [r.n, r.e, TN[r.tm] || '', r.hire || '', r.hire ? tenure(r.hire) : '', r.set ? r.t : '', r.set ? (r.src === 'auto' ? '입사일 자동(' + (r.base === 'hire' ? '입사일 기준' : '회계연도') + ')' : r.src === 'excel' ? '엑셀' : '직접') : '', r.p, r.u, r.c, r.w, r.set ? Math.round(r.left * 10) / 10 : '']));
  const lvs = LS.leaves.filter(l => inL(l.email) && !l.cx && (l.status === '승인' || (withW && l.status === '대기')) && l.date <= z && (l.end || l.date) >= a);
  const cals = withC && window.PBCAL ? L.flatMap(e => [Y - 1, Y, Y + 1].flatMap(y => PBCAL.leaveOf(e, y).L.map(x => ({ e, x })))).filter(o => o.x.d.some(d => d >= a && d <= z)) : [];
  const ts = t => t && t.seconds ? dstr(new Date(t.seconds * 1000)) : '';
  const S2 = [['이름', '팀', '종류', '시작', '끝', '일수', '상태', '결재', '사유', '사후 제출', '올린 날', '출처']]
    .concat(lvs.sort((x, y) => x.date < y.date ? -1 : 1).map(l => [l.name || F.nameByEmail(l.email), TN[l.team] || TN[F.teamOf(l.email)] || '', l.type, l.date, l.end || l.date, +l.days || 0, l.status, (l.line || []).map(x => x.role + ' ' + F.nameByEmail(x.email) + (x.st ? '(' + x.st + ')' : '')).join(' → '), l.reason || '', l.late ? 'O' : '', ts(l.createdAt), '휴가 신청']))
    .concat(cals.map(o => [F.nameByEmail(o.e), TN[F.teamOf(o.e)] || '', o.x.c.sub || '연차', o.x.c.d, PBCAL.endOf(o.x.c), o.x.n, '캘린더 등록', '', o.x.c.t || '', '', ts(o.x.c.createdAt), '캘린더 (올린 사람 ' + (o.x.c.by && o.x.c.by.name || '?') + ')']));
  const S3 = [['날짜', '요일', '인원', '일수 합', '쉬는 사람']];
  for (let d = a; d <= z; d = dstr(new Date(pdt(d).getTime() + 864e5))) {
    const w = pdt(d).getDay(); if (!w || w === 6) continue; const P = [];
    lvs.forEach(l => { if (l.date <= d && (l.end || l.date) >= d) P.push([l.name || F.nameByEmail(l.email), l.type + (l.status === '대기' ? '·대기' : ''), l.type === '연차' ? 1 : 0.5]); });
    cals.forEach(o => { if (o.x.d.includes(d)) P.push([F.nameByEmail(o.e), (o.x.c.sub || '연차') + '·캘린더', o.x.c.sub && o.x.c.sub !== '연차' ? 0.5 : 1]); });
    S3.push([d, wdn(d), P.length, P.reduce((s2, p) => s2 + p[2], 0), P.map(p => p[0] + '(' + p[1] + ')').join(', ')]);
  }
  await B.sheet('휴가_' + a + '_' + z + '.xlsx', [['연차 현황 ' + Y, S1, [10, 26, 9, 12, 12, 9, 18, 14, 11, 11, 10, 10]], ['휴가 내역', S2, [10, 9, 10, 12, 12, 7, 11, 40, 24, 9, 12, 22]], ['일별', S3, [12, 5, 6, 8, 60]]]);
}
window.PBQ = { of, card, mine: Y => of(mail(), Y), fmt: n1, auto };
document.addEventListener('click', e => { if (e.target.closest('[data-qe69]')) form(); else if (e.target.closest('[data-qx77]')) importForm(); else if (e.target.closest('[data-qd77]')) exportForm(); });
window.addEventListener('pb-cal', redraw);
['pb-org', 'pb-auth', 'pb-users'].forEach(x => window.addEventListener(x, listen));
const st = document.createElement('style'); st.textContent = `.qt69 td,.qt69 th{white-space:nowrap}.qt69 b{font-weight:600}.qg69{display:grid;grid-template-columns:minmax(0,1fr) 110px 110px;gap:10px;align-items:center;padding:8px 0;border-top:1px solid var(--line);font-size:12px;color:var(--ink2)}.qg69:first-child{border-top:0}.qg69 b{color:var(--ink);font-size:13.5px;font-weight:600}.qg69 small{display:block;font-weight:400;font-size:11.5px;color:var(--ink2)}.qg69.q77{grid-template-columns:minmax(0,1fr) 140px 84px 84px}.qg69.q77 input[type=date]{font-size:12.5px;padding:8px}.hb77{display:flex;gap:8px;margin-left:auto;flex-wrap:wrap}.qmg77{display:grid;grid-template-columns:repeat(auto-fill,minmax(160px,1fr));gap:8px}.qmg77>div{display:flex;flex-direction:column;gap:4px;font-size:12px;color:var(--ink2)}.qmg77 span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.qt69 tr.muted td{opacity:.6}@media(max-width:480px){.qg69{grid-template-columns:minmax(0,1fr) 84px 84px}.qg69.q77{grid-template-columns:minmax(0,1fr) 118px 64px 64px}}`; document.head.appendChild(st);
listen(); redraw();
})();
