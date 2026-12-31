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
  pendWatch(); migrate(); const L = ST.staff && LS.orgReady ? [...new Set([mail(), ...who()])].sort() : [], k = L.join(); if (k === key) return; key = k; uns.forEach(f => f()); uns = []; Object.keys(Q).forEach(x => delete Q[x]); err = '';
  L.forEach(e => uns.push(fs.onSnapshot(fs.doc(F.db, 'quota', e), s => { Q[e] = s.exists() ? s.data() : {}; redraw(); }, x => { err = x.code || x.message; redraw(); })));
}
let T; const redraw = () => { clearTimeout(T); T = setTimeout(() => { if (X.cur && X.cur.id === 'leave') F.refreshLeave(); window.dispatchEvent(new Event('pb-quota')); }, 30); };   // v90: pb-quota → 홈 맨 위 '내 연차 소멸'
const n1 = v => String(Math.round(v * 10) / 10);
// v97 (12/31 국주): "지금 남은 연차들은 27년도 되면 다 이월" — 2026년 남은 연차(남은 연차 칸 값, 0보다 작으면 0)를 2027년 총 연차에 더함.
// quota/{메일}.y2027.cy 를 넣으면 그 값이 이김(재무팀이 고칠 때). 남은 연차가 바뀌면(늦게 승인된 2026 휴가 등) 이월도 같이 바뀜.
const CARRY = { 2027: 2026 };
// v98 (12/31 국주): 연차를 바꾸는 모든 저장에 수정 기록(quota/{메일}.hist, 최근 300개)을 남김 + 그해 빼기·더하기(adj)는 덮어써도 남게
const meUp = () => ({ name: F.nameOf(ST.user), email: mail() });
const histAdd = (e, add) => { const h = Array.isArray((Q[e] || {}).hist) ? Q[e].hist.slice(-299) : []; return h.concat(add.map(x => ({ at: Date.now(), by: meUp(), ...x }))); };
const keepAdj = (e, Y) => { const c = (Q[e] || {})['y' + Y] || {}; return Array.isArray(c.adj) && c.adj.length ? { adj: c.adj } : {}; };
const curY = (e, Y) => (Q[e] || {})['y' + Y] || {};
// v79: 연차관리대장(엑셀)으로 넣은 사람은 월별 사용(pm)이 있어서, 달마다 '대장 vs 그룹웨어(승인 휴가+캘린더 연차)' 중 큰 쪽을 사용으로 셈
//      → 소장님이 그룹웨어 휴가를 대장에도 적어 두어도 두 번 빠지지 않고, 대장에 아직 없는 그룹웨어 휴가는 더해짐
function wdays(a, z) { const r = []; for (let d = pdt(a); dstr(d) <= z; d.setDate(d.getDate() + 1)) { const w = d.getDay(); if (w && w < 6) r.push(dstr(d)); } return r; }
function wdm(a, z, days) { const m = Array(12).fill(0); if (!a) return m; z = z || a; if (z === a || days < 1) { m[+a.slice(5, 7) - 1] += days; return m; } let n = 0; for (let d = pdt(a); dstr(d) <= z; d.setDate(d.getDate() + 1)) { const w = d.getDay(); if (w && w < 6) { m[d.getMonth()] += 1; n++; } } if (n && n !== days) m.forEach((v, i) => { m[i] = v * days / n; }); return m; }
function of(e, Y) {
  const D = Q[e] || {}, q = D['y' + Y], L = LS.leaves.filter(l => (l.email || '').toLowerCase() === e && !l.cx && (F.DEDT ? F.DEDT(l.type) : true) && l.date.slice(0, 4) === String(Y)), s = k => L.filter(l => l.status === k).reduce((a, l) => a + (+l.days || 0), 0), u = s('승인'), w = s('대기');
  const cq = window.PBCAL ? PBCAL.leaveOf(e, Y) : { n: 0, L: [] }, c = cq.n, hire = D.hire || '';
  const set = !!q && q.t != null, est = !set && /^\d{4}-/.test(hire) ? auto(hire, Y, 'fiscal') : null;
  const t = set ? +q.t || 0 : est != null ? est : 0, p = set ? +q.p || 0 : 0;
  let used = p + u + c, gx = 0; const pm = set && Array.isArray(q.pm) && q.pm.length === 12 ? q.pm.map(v => +v || 0) : null;
  // v80: 대장 기준일(at) 뒤 날짜의 그룹웨어 휴가는 대장에 없다고 보고 그대로 더함, 기준일까지는 달마다 큰 쪽
  if (pm) { const at = q.at || '', g = Array(12).fill(0), add = Array(12).fill(0), put = (d, v) => { if (d.slice(0, 4) !== String(Y)) return; (at && d > at ? add : g)[+d.slice(5, 7) - 1] += v; };
    L.filter(l => l.status === '승인').forEach(l => { const ds = wdays(l.date, l.end || l.date), per = ds.length ? (+l.days || 0) / ds.length : 0; (ds.length ? ds : [l.date]).forEach(d => put(d, ds.length ? per : +l.days || 0)); });
    (cq.L || []).forEach(x => (x.d || []).forEach(d => put(d, x.n / x.d.length)));
    used = pm.reduce((a, v, i) => a + Math.max(v, g[i]) + add[i], 0); gx = used - pm.reduce((a, v) => a + v, 0); }
  // v97 (12/31 국주): 지난해 남은 연차 이월(CARRY) + 연차 더하기·빼기(adj)
  let cy = 0, cyAuto = false; if (q && q.cy != null && isFinite(+q.cy)) cy = +q.cy; else if (CARRY[Y]) { const pr = of(e, CARRY[Y]); if (pr.set && !pr.est) { cy = Math.max(0, Math.round(pr.left * 2) / 2); cyAuto = true; } else if (pr.set) { cy = Math.max(0, Math.round(pr.left * 2) / 2); cyAuto = 'est'; } }
  const adj = q && Array.isArray(q.adj) ? q.adj.filter(x => x && isFinite(+x.n)) : [], aj = adj.reduce((a, x) => a + (+x.n || 0), 0), has = set || est != null;
  return { set: has || cy > 0 || adj.length > 0, est: !set && est != null, t, p, u, w, c, hire, used, gx, pm: !!pm, br: set && q.br || null, at: set && q.at || '', src: set ? q.src || '' : est != null ? 'est' : '', base: set ? q.base || '' : 'fiscal', cy, cyAuto, adj, aj, tt: t + cy + aj, noT: !has, left: has || cy > 0 || adj.length ? t + cy + aj - used : 0 };
}
// v90 (12/24 국주): 연차 소멸 알림 — 회계연도 기준이라 올해 남은 연차는 12/31에 없어짐.
// 단 입사 1년이 안 된 사람의 월차(대장 '금년월차' 또는 예상치)는 입사 1년 전날까지 쓸 수 있어 12/31 소멸에서 뺌.
// 10월부터 보여 줌 (12월은 빨갛게). 사용 촉진을 안 했으면 수당 대상일 수 있음 → 재무팀 확인
// v90b (12/24 18:27 국주): 보류 — 회사가 사용촉진을 안 했고 남은 연차는 내년으로 이월할 듯. 기준 정해지면 EXP_ON = true
const EXP_ON = false;
function expOf(r, Y) {
  if (!EXP_ON || !r || !r.set || !(r.left > 0)) return null; const end = Y + '-12-31', now = dstr(new Date()); if (now > end || now < Y + '-10-01') return null;
  let carry = 0, to = ''; if (/^\d{4}-\d{2}-\d{2}$/.test(r.hire)) { const a1 = addM(r.hire, 12); if (a1 > end) { const mo = r.br && r.br.mo != null ? +r.br.mo || 0 : r.est ? r.t : 0; carry = Math.min(r.left, mo); const d = pdt(a1); d.setDate(d.getDate() - 1); to = dstr(d); } }
  const n = Math.round((r.left - carry) * 2) / 2; if (n <= 0 && !carry) return null;
  return { n: Math.max(0, n), d: end, dd: Math.round((pdt(end) - pdt(now)) / 864e5), hot: now >= Y + '-12-01', carry, to };
}
const expTxt = x => x ? (x.n > 0 ? '12/31에 ' + n1(x.n) + '일 소멸' + (x.dd >= 0 ? ' · D-' + x.dd : '') : '') + (x.carry ? (x.n > 0 ? ' · ' : '') + '월차 ' + n1(x.carry) + '일은 ' + x.to.slice(5).replace('-', '/') + '까지' : '') : '';
function card(Y) {
  const L = who(); if (!L.length) return ''; const R = L.map(e => ({ e, n: F.nameByEmail(e), tm: F.teamOf(e), ...of(e, Y) })).sort((a, b) => OR.indexOf(a.tm) - OR.indexOf(b.tm) || (a.n < b.n ? -1 : 1));
  const ti = boss() ? '전 직원 연차' : myTeams().map(t => TN[t]).join('·') + ' 연차', anyC = R.some(r => r.c);
  return '<div class="c s12"><div class="ch" style="flex-wrap:wrap;gap:8px"><h2>' + ti + '</h2><span class="pill">' + Y + '년</span><div class="hb77">' + (canEdit() ? '<button type="button" class="btn" data-qx77>엑셀로 넣기</button><button type="button" class="btn pri" data-qj97>연차 수정 · 기록</button>' : '') + '<button type="button" class="btn" data-qd77>엑셀 받기</button></div></div>' + (canEdit() ? '' : '<div class="sm muted" style="margin:-4px 0 8px">팀장·재무팀·대표에게만 보여요. 연차 일수는 재무팀·관리자가 넣어요.</div>') + (err && F.isAdminMe() ? '<div class="sm muted" style="padding:6px 0">연차 일수 저장 공간이 아직 안 열렸어요. 파이어베이스 규칙 v69를 게시하면 쓸 수 있어요.</div>' : '')
    + '<div class="tblw"><table class="qt69"><tr><th>이름</th><th>팀</th><th>입사일</th><th class="r">총 연차</th><th class="r">사용</th>' + (anyC ? '<th class="r">캘린더 등록</th>' : '') + '<th class="r">승인 대기</th><th class="r">남은 연차</th></tr>' + R.map((r, i) => '<tr><td><a href="#" data-qv98="' + E(r.e) + '" style="display:inline-flex;align-items:center;gap:8px;color:inherit" title="연차 내역 보기">' + (X.av ? X.av(E(r.n.slice(0, 1)), i) : '') + E(r.n) + '</a></td><td class="sm">' + (TN[r.tm] || '미지정') + '</td><td class="sm">' + (r.hire ? E(r.hire) + ' <span class="muted">' + tenure(r.hire) + '</span>' : '<span class="muted">–</span>') + '</td>' + tdT(r) + '<td class="r"' + (r.pm ? ' title="연차관리대장 ' + n1(r.used - r.gx) + '일' + (r.gx ? ' + 대장에 없는 그룹웨어 휴가 ' + n1(r.gx) + '일' : '') + '"' : '') + '>' + n1(r.pm ? r.used : r.p + r.u) + '일' + (r.pm && r.gx ? '<small class="muted"> +' + n1(r.gx) + '</small>' : '') + '</td>' + (anyC ? '<td class="r">' + (r.c ? (r.pm ? '<span class="muted" title="대장 사용과 달마다 비교해서 사용에 셈">' + n1(r.c) + '일 포함</span>' : n1(r.c) + '일') : '–') + '</td>' : '') + '<td class="r">' + (r.w ? n1(r.w) + '일' : '–') + '</td><td class="r">' + (r.set ? '<b' + (r.left < 0 ? ' class="dn" title="초과 사용"' : '') + '>' + n1(r.left) + '일</b>' + (r.est ? '<small class="muted"> 예상</small>' : '') + ((x => x && x.n > 0 ? '<div class="ex90' + (x.hot ? ' hot' : '') + '" title="' + E(expTxt(x)) + '">' + n1(x.n) + '일 12/31 소멸</div>' : '')(expOf(r, Y))) : '<span class="muted">일수 넣기 전</span>') + '</td></tr>').join('') + pendRows(Y, anyC) + '</table></div>'
    + '<div class="sm muted" style="margin-top:8px">남은 연차 = 총 연차 − 사용(그룹웨어 쓰기 전에 쓴 일수 + 승인된 휴가)' + (anyC ? ' − 캘린더에만 올린 연차·반차(같은 날 휴가 신청이 있으면 그쪽만 셈)' : '') + ' · 주말 빼고, 반차 0.5일' + (CARRY[Y] ? ' · <b>총 연차</b>에 ' + CARRY[Y] + '년 남은 연차 이월 포함' : '') + (R.some(r => r.adj.length) ? ' · 빼기·더하기는 총 연차에 반영' : '') + (R.some(r => r.pm) ? ' · <b>대장</b>으로 넣은 사람: 대장 기준일까지는 달마다 대장과 그룹웨어(승인 휴가+캘린더) 중 큰 쪽, 기준일 뒤 날짜의 그룹웨어 휴가는 더해요 — 대장에 미리 적힌 휴가를 그룹웨어에 또 신청하면 두 번 빠져요' + (R.find(r => r.at) ? ' (대장 ' + E(R.find(r => r.at).at) + ' 기준)' : '') : '') + (R.some(r => r.est) ? ' · <b>예상</b> = 아직 일수를 안 넣어서 입사일로 계산한 값 (회계연도 · 지난해 못 쓴 월차 이월은 빠짐)' : '') + '</div></div>';
}
const BRN = { an: '연차', mo: '월차', co: '이월 월차' };
const brTxt = b => b ? Object.keys(BRN).filter(k => b[k]).map(k => BRN[k] + ' ' + n1(b[k])).join(' + ') : '';
function tdT(r) {
  if (!r.set) return '<td class="r">–</td>'; const bt = brTxt(r.br);
  if (r.cy || r.adj.length) { const ps = [(r.noT ? '올해 연차 넣기 전' : '올해 ' + n1(r.t))]; if (r.cy) ps.push('이월 ' + n1(r.cy) + (r.cyAuto === 'est' ? '(예상)' : '')); if (r.aj) ps.push((r.aj > 0 ? '더함 ' : '뺌 ') + n1(Math.abs(r.aj)));
    return '<td class="r" title="' + E(ps.join(' + ') + (r.adj.length ? ' · ' + r.adj.map(x => (x.n > 0 ? '+' : '') + n1(x.n) + ' ' + (x.d || '') + ' ' + (x.why || '')).join(' / ') : '')) + '">' + n1(r.tt) + '일' + (r.est ? '<small class="muted"> 예상</small>' : '') + '<div class="sm muted" style="font-size:11px">' + E(ps.join(' · ')) + '</div></td>'; }
  return '<td class="r"' + (bt ? ' title="' + bt + '일"' : r.est ? ' title="입사일로 계산한 예상 (회계연도 기준)"' : '') + '>' + n1(r.t) + '일' + (r.src === 'auto' ? '<small class="muted" title="입사일로 자동 계산 (' + (r.base === 'hire' ? '입사일 기준' : '회계연도 기준') + ')"> 자동</small>' : r.src === 'ledger' ? '<small class="muted"> 대장</small>' : r.est ? '<small class="muted"> 예상</small>' : '') + (bt ? '<div class="sm muted" style="font-size:11px">' + bt + '</div>' : '') + '</td>';
}
// v79: 아직 그룹웨어에 가입 안 한 사람의 대장 값(quota/_pending) — 대표·재무팀·관리자만 보임. 그 이름으로 가입하면 재무팀·관리자가 휴가 화면을 열 때 자동으로 옮김
let PEND = {}, punsub = null;
function pendRows(Y, anyC) {
  if (!boss()) return ''; const L = Object.keys(PEND).filter(n => PEND[n] && !PEND[n].moved && PEND[n]['y' + Y]);
  // v97: 가입 전 사람도 지난해 대장 값의 남은 연차를 이월로 보여 줌 (가입하면 그 사람 연차에 자동 반영)
  const PY = CARRY[Y], LC = PY ? Object.keys(PEND).filter(n => PEND[n] && !PEND[n].moved && !PEND[n]['y' + Y] && PEND[n]['y' + PY]) : [];
  const cRows = LC.length ? '<tr><td colspan="' + (anyC ? 8 : 7) + '" class="sm muted" style="padding-top:14px">아직 그룹웨어 가입 전 · ' + PY + '년 대장의 남은 연차를 이월 (가입하면 자동 반영 · 올해 일수는 1월 대장에서)</td></tr>' + LC.sort().map(n => { const q = PEND[n]['y' + PY], lf = Math.max(0, Math.round(((+q.t || 0) - (+q.p || 0)) * 2) / 2); return '<tr class="muted"><td>' + E(n) + '</td><td class="sm">–</td><td class="sm">' + (PEND[n].hire ? E(PEND[n].hire) : '–') + '</td><td class="r">이월 ' + n1(lf) + '일</td><td class="r">–</td>' + (anyC ? '<td class="r">–</td>' : '') + '<td class="r">–</td><td class="r">' + n1(lf) + '일+</td></tr>'; }).join('') : '';
  if (!L.length) return cRows;
  return '<tr><td colspan="' + (anyC ? 8 : 7) + '" class="sm muted" style="padding-top:14px">아직 그룹웨어 가입 전 · 대장 값 (이 이름으로 가입하면 자동으로 연결돼요)</td></tr>' + L.sort().map(n => { const q = PEND[n]['y' + Y], br = brTxt(q.br); return '<tr class="muted"><td>' + E(n) + '</td><td class="sm">–</td><td class="sm">' + (PEND[n].hire ? E(PEND[n].hire) + ' <span class="muted">' + tenure(PEND[n].hire) + '</span>' : '–') + '</td><td class="r">' + n1(+q.t || 0) + '일' + (br ? '<div class="sm" style="font-size:11px">' + br + '</div>' : '') + '</td><td class="r">' + n1(+q.p || 0) + '일</td>' + (anyC ? '<td class="r">–</td>' : '') + '<td class="r">–</td><td class="r"><b' + ((+q.t || 0) - (+q.p || 0) < 0 ? ' class="dn"' : '') + '>' + n1((+q.t || 0) - (+q.p || 0)) + '일</b></td></tr>'; }).join('') + cRows;
}
function pendWatch() {
  const on = ST.staff && LS.orgReady && boss(); if (!on) { if (punsub) { punsub(); punsub = null; } PEND = {}; return; } if (punsub) return;
  punsub = fs.onSnapshot(fs.doc(F.db, 'quota', '_pending'), s2 => { PEND = s2.exists() ? (s2.data().p || {}) : {}; migrate(); redraw(); }, () => { PEND = {}; });
}
let migBusy = false;
async function migrate() {
  if (migBusy || !canEdit()) return; const P = people(), byName = {}; Object.keys(P).forEach(e => { const k = (P[e] || '').replace(/\s/g, ''); (byName[k] = byName[k] || []).push(e); });
  const todo = Object.keys(PEND).filter(n => PEND[n] && !PEND[n].moved && (byName[n.replace(/\s/g, '')] || []).length === 1); if (!todo.length) return; migBusy = true;
  try { for (const n of todo) { const e = byName[n.replace(/\s/g, '')][0], d = PEND[n], ys = {}; Object.keys(d).filter(k => /^y\d{4}$/.test(k)).forEach(k => { ys[k] = d[k]; }); const cur = await fs.getDoc(fs.doc(F.db, 'quota', e)), cd = cur.exists() ? cur.data() : {}; Object.keys(ys).forEach(k => { if (cd[k] && cd[k].t != null) delete ys[k]; });
      const up = { name: F.nameOf(ST.user), email: mail() }; if (Object.keys(ys).length || (d.hire && !cd.hire)) await fs.setDoc(fs.doc(F.db, 'quota', e), { ...ys, ...(d.hire && !cd.hire ? { hire: d.hire } : {}), hist: (Array.isArray(cd.hist) ? cd.hist.slice(-299) : []).concat(Object.keys(ys).map(k => ({ at: Date.now(), by: up, y: +k.slice(1), k: 'move', t0: null, t1: ys[k].t, p0: null, p1: ys[k].p, why: '가입 전 대장 값을 옮김' }))), upd: up, updatedAt: fs.serverTimestamp() }, { merge: true });
      PEND = { ...PEND, [n]: { ...PEND[n], moved: e } }; await fs.setDoc(fs.doc(F.db, 'quota', '_pending'), { p: PEND, upd: up, updatedAt: fs.serverTimestamp() }, { merge: true }); } } catch (x) { console.warn('연차 가입 전 값 옮기기 실패', x); } migBusy = false;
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
  // 회계연도 기준 — 회사 연차관리대장 설정(12/22 소장님 파일): 소수점 '1일 단위 올림', 근속 가산 '비례-15-15-16…'
  const C = Y - hy - (h.slice(5) > '01-01' ? 1 : 0);                            // 그해 1/1 기준 만 근속 연수 (DATEDIF y)
  if (C === 0 && Y === hy + 1) { const days = (pdt(hy + '-12-31') - pdt(h)) / 864e5 + 1; t += Math.ceil(15 * days / 365 - 1e-9); }   // 입사 다음 해: 입사 해 일한 날만큼 비례, 1일 단위 올림
  else if (C >= 1) t += Math.min(25, 15 + Math.floor((C - 1) / 2));           // 만 1·2년 15일, 3·4년 16일, 5·6년 17일 … 최대 25일
  return t;
}
// ---------- v98 연차 수정 (재무팀·관리자) — 사람을 골라 ① 빼기·더하기 ② 올해 연차·전에 쓴 일수 고치기, 모든 수정은 기록으로 남김
const KN = { set: '일수 고침', excel: '엑셀로 넣음', ledger: '대장으로 넣음', adj: '빼기·더하기', deladj: '빼기·더하기 지움', hire: '입사일', move: '가입 전 값 옮김', cy: '이월 고침' };
function histTxt(x) { const ch = (a, b, u) => (a == null || a === '' ? '–' : n1(a)) + ' → ' + n1(b) + (u || '일');
  if (x.k === 'adj' || x.k === 'deladj') return (x.k === 'deladj' ? '지움: ' : '') + (x.n > 0 ? '+' : '') + n1(x.n) + '일' + (x.d ? ' (' + x.d + ')' : '');
  if (x.k === 'hire') return (x.h0 || '–') + ' → ' + (x.h1 || '–'); if (x.k === 'cy') return '이월 ' + ch(x.c0, x.c1);
  const a = []; if (x.t1 != null && x.t0 !== x.t1) a.push('올해 연차 ' + ch(x.t0, x.t1)); if (x.p1 != null && x.p0 !== x.p1) a.push('전에 쓴 ' + ch(x.p0, x.p1)); return a.join(' · ') || '같은 값'; }
function histRows(H, withName) { if (!H.length) return '<div class="sm muted">아직 수정 기록이 없어요. (12/31 이전에 넣은 값은 기록이 없어요)</div>';
  return '<div class="tblw"><table class="dense qt69 hs98"><tr><th>언제</th>' + (withName ? '<th>누구</th>' : '') + '<th>연도</th><th>무엇</th><th>바뀐 것</th><th>사유</th><th>한 사람</th></tr>'
    + H.map(h => '<tr><td class="sm nw">' + E(new Date(h.x.at || 0).toLocaleString('ko-KR', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })) + '</td>' + (withName ? '<td class="nw">' + E(F.nameByEmail(h.e)) + '</td>' : '') + '<td class="sm">' + (h.x.y || '') + '</td><td class="sm nw">' + E(KN[h.x.k] || h.x.k) + '</td><td class="sm">' + E(histTxt(h.x)) + '</td><td class="sm">' + E(h.x.why || '') + '</td><td class="sm muted nw">' + E((h.x.by && h.x.by.name) || '') + '</td></tr>').join('') + '</table></div>'; }
const allHist = (es, Y) => es.flatMap(e => ((Q[e] || {}).hist || []).filter(x => !Y || x.y === Y).map(x => ({ e, x }))).sort((a, b) => (b.x.at || 0) - (a.x.at || 0));
function adjForm(pick, tab) {
  const Y = LS.y, dr = F.drawer(), L = everyone().map(e => ({ e, n: F.nameByEmail(e), tm: F.teamOf(e), ...of(e, Y) })).sort((a, b) => OR.indexOf(a.tm) - OR.indexOf(b.tm) || (a.n < b.n ? -1 : 1)); dr.dataset.n50 = ''; dr.dataset.ap68 = '';
  const e0 = pick && L.find(r => r.e === pick) ? pick : (L[0] || {}).e, r = L.find(x => x.e === e0) || {}, c0 = curY(e0, Y), today = dstr(new Date()), T2 = tab || 'one';
  const sum = r.set ? '<div class="sm98">' + [['올해 연차', r.noT ? '넣기 전' : n1(r.t) + (r.est ? ' (예상)' : '')], r.cy ? ['이월', n1(r.cy)] : null, r.aj ? ['빼기·더하기', (r.aj > 0 ? '+' : '') + n1(r.aj)] : null, ['사용', n1(r.used)], ['남은', n1(r.left)]].filter(Boolean).map(x => '<span><em>' + x[0] + '</em><b>' + x[1] + '</b></span>').join('') + '</div>' : '<div class="sm muted">아직 연차 일수가 없어요.</div>';
  dr.innerHTML = '<button class="x" aria-label="닫기">✕</button><div class="hd"><h2 style="font-size:18px;font-weight:600">' + Y + '년 연차 수정</h2><div class="sm muted">빼거나 더하고, 올해 연차·전에 쓴 일수를 고칠 수 있어요. 고친 건 전부 기록으로 남고 본인도 \'연차 내역\'에서 봐요.</div>'
    + '<div class="tabs" style="margin-top:10px"><button type="button" class="' + (T2 === 'one' ? 'on' : '') + '" data-aj98t="one">사람별 수정</button><button type="button" class="' + (T2 === 'all' ? 'on' : '') + '" data-aj98t="all">전체 수정 기록</button></div></div><div class="bd f50">'
    + (T2 === 'all' ? histRows(allHist(L.map(x => x.e)), true) + '<div class="sm muted" style="margin-top:8px">모든 연도 · 최근 순 · 가입 전 사람의 값은 가입할 때 \'가입 전 값 옮김\'으로 남아요.</div>'
    : '<label>누구</label><select id="aj97p">' + L.map(x => '<option value="' + E(x.e) + '"' + (x.e === e0 ? ' selected' : '') + '>' + E(x.n) + ' · ' + (TN[x.tm] || '미지정') + (x.set ? ' · 남은 ' + n1(x.left) + '일' : '') + '</option>').join('') + '</select>' + sum
    + '<div class="sg97"><label><input type="radio" name="aj98m" value="adj" checked> 빼기·더하기</label><label><input type="radio" name="aj98m" value="set"> 올해 연차·전에 쓴 일수 고치기</label></div>'
    + '<div id="aj98a"><div class="sg97" style="margin-top:2px"><label><input type="radio" name="aj97k" value="-1" checked> 빼기</label><label><input type="radio" name="aj97k" value="1"> 더하기</label></div>'
    + '<div class="row50"><div style="flex:1"><label>일수</label><input id="aj97n" type="text" inputmode="decimal" placeholder="예: 1, 0.5"></div><div style="flex:1"><label>날짜</label><input id="aj97d" type="date" value="' + today + '"></div></div></div>'
    + '<div id="aj98s" hidden><div class="row50"><div style="flex:1"><label>올해 연차 (총)</label><input id="aj98t" type="text" inputmode="decimal" value="' + (c0.t != null ? n1(+c0.t) : r.est ? n1(r.t) : '') + '"></div><div style="flex:1"><label>그룹웨어 전에 쓴 일수</label><input id="aj98p" type="text" inputmode="decimal" value="' + (c0.p != null ? n1(+c0.p) : '0') + '"></div></div>'
    + (CARRY[Y] ? '<div class="sm muted" style="margin:-2px 0 6px">이월(' + CARRY[Y] + '년 남은 연차)은 자동이라 여기 안 넣어도 돼요. 지금 ' + n1(r.cy || 0) + '일.</div>' : '') + (c0.pm ? '<div class="sm muted" style="margin:-2px 0 6px">대장으로 넣은 사람이라 사용은 대장 월별 값으로 계산돼요. 전에 쓴 일수를 고쳐도 대장 값이 먼저예요.</div>' : '') + '</div>'
    + '<label>사유</label><input id="aj97w" type="text" maxlength="120" placeholder="예: 12/20 무단 결근 공제, 포상 휴가, 대장 숫자 정정">'
    + '<div class="err" id="aj97e" role="alert"></div><div class="row50"><button type="button" class="btn pri" id="aj97s">저장</button><button type="button" class="btn" data-qv98="' + E(e0) + '">이 사람 연차 내역</button><button type="button" class="btn" id="aj97c">닫기</button></div>'
    + '<h3 style="font-size:14px;margin:18px 0 6px">' + E(r.n || '') + ' 수정 기록</h3>' + histRows(allHist([e0]), false)
    + (r.adj && r.adj.length ? '<h3 style="font-size:14px;margin:18px 0 6px">' + Y + '년 빼기·더하기 (총 연차에 들어간 것)</h3><div class="tblw"><table class="dense qt69"><tr><th class="r">일수</th><th>날짜</th><th>사유</th><th>넣은 사람</th><th></th></tr>' + r.adj.slice().sort((a, b) => (b.at || 0) - (a.at || 0)).map(x => '<tr><td class="r"><b class="' + (x.n < 0 ? 'dn' : '') + '">' + (x.n > 0 ? '+' : '') + n1(x.n) + '</b></td><td class="sm">' + E(x.d || '') + '</td><td class="sm">' + E(x.why || '') + '</td><td class="sm muted">' + E((x.by && x.by.name) || '') + '</td><td><button type="button" class="lk91" data-aj97x="' + E(e0) + '|' + E(x.id) + '">지우기</button></td></tr>').join('') + '</table></div>' : '')
    + '<div class="sm muted" style="margin-top:14px">여러 명을 처음 넣을 땐 <button type="button" class="lk91" data-qe69>연차 일수 한꺼번에 넣기</button> 또는 \'엑셀로 넣기\'(대장)를 쓰면 돼요 — 그것도 기록에 남아요.</div>') + '</div>';
  requestAnimationFrame(() => dr.classList.add('on')); const close = () => dr.classList.remove('on'); $('.x', dr).onclick = close; if ($('#aj97c')) $('#aj97c').onclick = close;
  $$('[data-aj98t]', dr).forEach(b => b.onclick = () => adjForm(e0, b.dataset.aj98t)); if (T2 === 'all') return;
  $('#aj97p').onchange = () => adjForm($('#aj97p').value);
  $$('[name=aj98m]', dr).forEach(x => x.onchange = () => { const m = ($('[name=aj98m]:checked', dr) || {}).value; $('#aj98a').hidden = m !== 'adj'; $('#aj98s').hidden = m !== 'set'; });
  const put = async (e, fn, H) => { const cur = curY(e, Y), arr = Array.isArray(cur.adj) ? cur.adj.slice() : []; const next = fn(arr); await fs.setDoc(fs.doc(F.db, 'quota', e), { ['y' + Y]: { ...cur, adj: next }, hist: histAdd(e, H), upd: meUp(), updatedAt: fs.serverTimestamp() }, { merge: true }); };
  const tst = m => { if (X.pfs && X.pfs.toast) X.pfs.toast(m); };
  $('#aj97s').onclick = async () => { const er = m => { $('#aj97e').textContent = m; }, e = e0, w = $('#aj97w').value.trim(), md_ = ($('[name=aj98m]:checked', dr) || {}).value;
    if (!w) return er('사유를 적어 주세요 (본인도 기록에서 봐요).');
    if (md_ === 'set') { const t = +String($('#aj98t').value).replace(',', '.'), p = +String($('#aj98p').value || 0).replace(',', '.'); if (!(t >= 0 && t <= 60) || !(p >= 0 && p <= 60) || (t * 2) % 1 || (p * 2) % 1) return er('0~60 사이, 0.5일 단위로 적어 주세요.');
      const c = curY(e, Y); if (c.t != null && +c.t === t && +(c.p || 0) === p) return er('바뀐 게 없어요.'); $('#aj97s').disabled = true; er('저장 중…');
      try { await fs.setDoc(fs.doc(F.db, 'quota', e), { ['y' + Y]: { ...c, t, p, src: 'hand' }, hist: histAdd(e, [{ y: Y, k: 'set', t0: c.t != null ? +c.t : null, t1: t, p0: c.p != null ? +c.p : null, p1: p, why: w.slice(0, 120) }]), upd: meUp(), updatedAt: fs.serverTimestamp() }, { merge: true }); tst('고쳤어요 · ' + F.nameByEmail(e)); setTimeout(() => adjForm(e), 400); }
      catch (x) { er('저장 실패: ' + (x.code === 'permission-denied' ? '재무팀·관리자만 고칠 수 있어요.' : B.emsg(x))); $('#aj97s').disabled = false; } return; }
    const k = +($('[name=aj97k]:checked', dr) || {}).value || -1, v = +String($('#aj97n').value).replace(',', '.'), d = $('#aj97d').value;
    if (!(v > 0 && v <= 30) || (v * 2) % 1) return er('일수를 0.5일 단위로 적어 주세요 (30일까지).'); if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return er('날짜를 골라 주세요.');
    $('#aj97s').disabled = true; er('저장 중…'); const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
    try { await put(e, a => a.concat([{ id, n: k * v, d, why: w.slice(0, 120), by: meUp(), at: Date.now() }]), [{ y: Y, k: 'adj', n: k * v, d, aid: id, why: w.slice(0, 120) }]); tst((k < 0 ? '뺐어요' : '더했어요') + ' · ' + F.nameByEmail(e) + ' ' + n1(v) + '일'); setTimeout(() => adjForm(e), 400); }
    catch (x) { er('저장 실패: ' + (x.code === 'permission-denied' ? '재무팀·관리자만 넣을 수 있어요.' : B.emsg(x))); $('#aj97s').disabled = false; } };
  $$('[data-aj97x]', dr).forEach(b => b.onclick = async () => { if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = '한 번 더'; return; } const [e, id] = b.dataset.aj97x.split('|'), x0 = (curY(e, Y).adj || []).find(x => x.id === id) || {}; b.disabled = true;
    try { await put(e, a => a.filter(x => x.id !== id), [{ y: Y, k: 'deladj', n: x0.n, d: x0.d, aid: id, why: '지움 — ' + (x0.why || '') }]); setTimeout(() => adjForm(e), 400); } catch (x) { b.textContent = '실패'; } });
}
// ---------- v98 개인별 연차 내역 (본인 · 팀장 · 재무팀 · 대표 · 관리자) — 이름을 누르거나 '내 연차 내역'
function canSee(e) { return e === mail() || who().includes(e); }
function person(e, Y) {
  if (!canSee(e)) return; Y = Y || LS.y; const dr = F.drawer(), r = of(e, Y), n = F.nameByEmail(e), D = Q[e] || {}, q = D['y' + Y] || {}; dr.dataset.n50 = ''; dr.dataset.ap68 = '';
  const LV = LS.leaves.filter(l => (l.email || '').toLowerCase() === e && ((l.date || '').slice(0, 4) === String(Y) || (l.end || '').slice(0, 4) === String(Y))).sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  const cq = window.PBCAL ? PBCAL.leaveOf(e, Y) : { L: [] };
  const mon = Array(12).fill(0); LV.filter(l => l.status === '승인' && !l.cx && (F.DEDT ? F.DEDT(l.type) : true)).forEach(l => wdm(l.date, l.end || l.date, +l.days || 0).forEach((v, i) => { mon[i] += v; })); (cq.L || []).forEach(x => (x.d || []).forEach(d => { mon[+d.slice(5, 7) - 1] += x.n / x.d.length; }));
  const pm = Array.isArray(q.pm) && q.pm.length === 12 ? q.pm.map(v => +v || 0) : null, mx = Math.max(1, ...mon, ...(pm || [0]));
  const st = l => l.cx ? ['취소', 'cx'] : l.status === '승인' ? ['승인', 'ok'] : l.status === '대기' ? ['대기', 'wait'] : [l.status || '–', 'no'];
  const rows = LV.map(l => { const [t, c] = st(l), ded = F.DEDT ? F.DEDT(l.type) : true; return { d: l.date, h: '<tr class="' + (c === 'cx' || c === 'no' ? 'muted' : '') + '"><td class="nw">' + E(l.date.slice(5).replace('-', '/')) + (l.end && l.end !== l.date ? '–' + E(l.end.slice(5).replace('-', '/')) : '') + '</td><td>' + E(l.type || '') + (ded ? '' : ' <span class="sm muted">(연차 안 씀)</span>') + '</td><td class="r">' + n1(+l.days || 0) + '일</td><td><span class="pill ' + c + '">' + t + '</span></td><td class="sm">그룹웨어 휴가</td><td class="sm">' + E(l.reason || '') + '</td></tr>' }; })
    .concat((cq.L || []).map(x => ({ d: x.d[0], h: '<tr><td class="nw">' + E(x.d[0].slice(5).replace('-', '/')) + (x.d.length > 1 ? '–' + E(x.d[x.d.length - 1].slice(5).replace('-', '/')) : '') + '</td><td>' + E((x.c && (x.c.sub || x.c.t)) || '연차') + '</td><td class="r">' + n1(x.n) + '일</td><td><span class="pill ok">사용</span></td><td class="sm">캘린더에만 올림</td><td class="sm">' + E((x.c && x.c.t) || '') + '</td></tr>' })))
    .concat((r.adj || []).map(x => ({ d: x.d || '', h: '<tr><td class="nw">' + E((x.d || '').slice(5).replace('-', '/')) + '</td><td>' + (x.n < 0 ? '연차 빼기' : '연차 더하기') + '</td><td class="r"><b class="' + (x.n < 0 ? 'dn' : '') + '">' + (x.n > 0 ? '+' : '') + n1(x.n) + '일</b></td><td><span class="pill">조정</span></td><td class="sm">재무팀 수정</td><td class="sm">' + E(x.why || '') + '</td></tr>' })))
    .sort((a, b) => (b.d || '').localeCompare(a.d || '')).map(x => x.h).join('');
  const k = (l, v, cls) => '<div class="k98' + (cls ? ' ' + cls : '') + '"><em>' + l + '</em><b>' + v + '</b></div>';
  dr.innerHTML = '<button class="x" aria-label="닫기">✕</button><div class="hd"><h2 style="font-size:18px;font-weight:600">' + E(n) + ' 연차 내역</h2><div class="sm muted">' + E(TN[F.teamOf(e)] || '') + (r.hire ? ' · 입사 ' + E(r.hire) + ' (' + tenure(r.hire) + ')' : '') + '</div>'
    + '<div class="tabs" style="margin-top:10px">' + [Y - 1, Y, Y + 1].filter(y => y >= 2026).map(y => '<button type="button" class="' + (y === Y ? 'on' : '') + '" data-qv98="' + E(e) + '" data-qy98="' + y + '">' + y + '년</button>').join('') + '</div></div><div class="bd f50">'
    + (r.set ? '<div class="kg98">' + k('올해 연차', r.noT ? '넣기 전' : n1(r.t) + '일' + (r.est ? ' 예상' : '')) + (r.cy ? k((CARRY[Y] || Y - 1) + '년 이월', n1(r.cy) + '일') : '') + (r.aj ? k('빼기·더하기', (r.aj > 0 ? '+' : '') + n1(r.aj) + '일') : '') + k('사용', n1(r.used) + '일') + (r.w ? k('승인 대기', n1(r.w) + '일') : '') + k('남은 연차', n1(r.left) + '일', r.left < 0 ? 'bad' : 'dk') + '</div>' : '<div class="hint52">' + Y + '년 연차 일수가 아직 없어요.</div>')
    + (r.set ? '<div class="sm muted" style="margin:6px 0 10px">남은 = 올해 연차' + (r.cy ? ' + 이월' : '') + (r.aj ? ' + 빼기·더하기' : '') + ' − 사용' + (r.pm ? ' (사용: 대장 월별과 그룹웨어 중 큰 쪽 + 대장 기준일 뒤 그룹웨어 휴가)' : r.p ? ' (그룹웨어 전에 쓴 ' + n1(r.p) + '일 포함)' : '') + '</div>' : '')
    + '<h3 class="h98">달마다 쓴 연차</h3><div class="mo98">' + mon.map((v, i) => { const pv = pm ? pm[i] : 0; return '<div><span class="bar"><i style="height:' + (Math.max(v, pv) / mx * 100).toFixed(0) + '%"></i>' + (pm ? '<u style="bottom:' + (pv / mx * 100).toFixed(0) + '%" title="대장 ' + n1(pv) + '일"></u>' : '') + '</span><b>' + (Math.max(v, pv) ? n1(Math.max(v, pv)) : '') + '</b><em>' + (i + 1) + '월</em></div>'; }).join('') + '</div>' + (pm ? '<div class="sm muted">선 = 연차관리대장 값 · 막대 = 그룹웨어(승인 휴가 + 캘린더)와 대장 중 큰 쪽</div>' : '')
    + '<h3 class="h98">쓴 내역</h3>' + (rows ? '<div class="tblw"><table class="dense qt69"><tr><th>날짜</th><th>종류</th><th class="r">일수</th><th>상태</th><th>어디서</th><th>사유·메모</th></tr>' + rows + '</table></div>' : '<div class="sm muted">그룹웨어에 올린 휴가가 없어요.</div>')
    + (r.p && !r.pm ? '<div class="sm muted" style="margin-top:6px">그 밖에 그룹웨어 쓰기 전에 쓴 ' + n1(r.p) + '일 (재무팀이 넣은 값)</div>' : '') + (r.pm ? '<div class="sm muted" style="margin-top:6px">연차관리대장 ' + E(r.at || '') + ' 기준 사용 ' + n1(r.used - r.gx) + '일이 들어가 있어요 (날짜별 내역은 대장에 있음)</div>' : '')
    + '<h3 class="h98">수정 기록</h3>' + histRows(allHist([e]).filter(h => !h.x.y || h.x.y === Y || h.x.k === 'hire'), false)
    + (canEdit() ? '<div class="row50" style="margin-top:12px"><button type="button" class="btn" data-qj97="' + E(e) + '">이 사람 연차 수정</button></div>' : '') + '</div>';
  requestAnimationFrame(() => dr.classList.add('on')); $('.x', dr).onclick = () => dr.classList.remove('on');
}
function form() {
  const Y = LS.y, dr = F.drawer(), L = everyone().map(e => ({ e, n: F.nameByEmail(e), tm: F.teamOf(e), ...of(e, Y) })).sort((a, b) => OR.indexOf(a.tm) - OR.indexOf(b.tm) || (a.n < b.n ? -1 : 1)); dr.dataset.n50 = ''; dr.dataset.ap68 = '';
  dr.innerHTML = '<button class="x" aria-label="닫기">✕</button><div class="hd"><h2 style="font-size:18px;font-weight:600">' + Y + '년 연차 일수</h2><div class="sm muted">‘전에 쓴 일수’는 그룹웨어로 신청하기 전에 종이로 쓴 휴가예요. 그룹웨어에서 승인된 건 자동으로 빠져요.</div></div><div class="bd f50"><div class="sm muted" style="margin-bottom:8px">입사일을 넣고 ‘입사일로 계산’을 누르면 총 연차가 법정 일수로 채워져요 (회계연도 기준 · 고쳐도 돼요). 여러 명은 ‘엑셀로 넣기’가 빨라요.</div><div class="qg69 q77"><span></span><span>입사일</span><span>총 연차</span><span>전에 쓴 일수</span></div>' + L.map(r => '<div class="qg69 q77" data-q="' + E(r.e) + '"><b>' + E(r.n) + '<small>' + (TN[r.tm] || '팀 미지정') + '</small></b><input type="date" data-h value="' + E(r.hire) + '" aria-label="' + E(r.n) + ' 입사일"><input type="text" inputmode="decimal" data-t value="' + (r.set ? n1(r.t) : '') + '" placeholder="예: 15" aria-label="' + E(r.n) + ' 총 연차"><input type="text" inputmode="decimal" data-p value="' + (r.p ? n1(r.p) : '') + '" placeholder="0" aria-label="' + E(r.n) + ' 전에 쓴 일수"></div>').join('') + '<div class="err" id="qx69"></div><div style="display:flex;gap:8px;margin-top:6px;flex-wrap:wrap"><button class="btn pri" id="qs69">저장</button><button class="btn" id="qa77">입사일로 계산</button><button class="btn" id="qc69">취소</button></div></div>';
  requestAnimationFrame(() => dr.classList.add('on')); const close = () => dr.classList.remove('on'); $('.x', dr).onclick = close; $('#qc69').onclick = close;
  $('#qa77').onclick = () => { let n = 0; $$('[data-q]', dr).forEach(d => { const h = $('[data-h]', d).value, v = auto(h, Y, 'fiscal'); if (v != null) { $('[data-t]', d).value = n1(v); n++; } }); $('#qx69').textContent = n ? n + '명 계산했어요 (회계연도 기준). 확인하고 저장을 눌러 주세요.' : '입사일이 들어간 사람이 없어요.'; };
  $('#qs69').onclick = async () => {
    const er = m => { $('#qx69').textContent = m; }, W = []; for (const d of $$('[data-q]', dr)) { const a = $('[data-t]', d).value.trim(), b = $('[data-p]', d).value.trim(), h = $('[data-h]', d).value, r = L.find(x => x.e === d.dataset.q); if (!a && !b && !r.set && !h) continue; if (!a && !r.set) { if (h !== r.hire) W.push([r.e, null, h]); continue; } const t = +a, p = +(b || 0); if (!a || !(t >= 0 && t <= 60) || !(p >= 0 && p <= 60) || t * 2 % 1 || p * 2 % 1) return er(r.n + ': 0~60 사이로 0.5일 단위로 적어 주세요.'); if (r.set && r.t === t && r.p === p && h === r.hire) continue; const ok = h && auto(h, Y, 'fiscal') === t; W.push([r.e, { t, p, src: ok ? 'auto' : 'hand', base: ok ? 'fiscal' : (r.base || '') }, h]); }
    if (!W.length) return close(); $('#qs69').disabled = true; er('저장 중…');
    try { for (const [e, v, h] of W) { const c0 = curY(e, Y), H = []; if (v) H.push({ y: Y, k: 'set', t0: c0.t != null ? +c0.t : null, t1: v.t, p0: c0.p != null ? +c0.p : null, p1: v.p, why: '연차 일수 넣기' }); if (h && h !== (Q[e] || {}).hire) H.push({ y: Y, k: 'hire', h0: (Q[e] || {}).hire || '', h1: h });
        await fs.setDoc(fs.doc(F.db, 'quota', e), { ...(v ? { ['y' + Y]: { ...c0, ...v } } : {}), ...(h ? { hire: h } : {}), ...(H.length ? { hist: histAdd(e, H) } : {}), upd: meUp(), updatedAt: fs.serverTimestamp() }, { merge: true }); } close(); } catch (e) { er('저장 실패: ' + (e.code === 'permission-denied' ? '파이어베이스 규칙 v69를 게시했는지 확인해 주세요.' : B.emsg(e))); $('#qs69').disabled = false; }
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
// v79: 회사 '연차휴가 관리대장'(연차일수계산 엑셀의 '휴가대장' 시트) 그대로 읽기 — 성명·입사(년월일)·금년 연차/월차/전년이월 월차·총일수·월별 사용·사용 계·미사용 계
function ledger(Z, wb) {
  const ns = s2 => String(s2 == null ? '' : s2).replace(/\s/g, '');
  for (const sn of wb.SheetNames) {
    const A = Z.utils.sheet_to_json(wb.Sheets[sn], { header: 1, raw: true, defval: '' }), hr = A.findIndex(r => r.some(c => ns(c) === '총일수') && r.some(c => ns(c) === '성명')); if (hr < 1) continue;
    const H = A[hr].map(ns), G = A[hr - 1].map(ns), gi = re => G.findIndex(c => re.test(c)), ni = H.indexOf('성명'), ti = H.indexOf('총일수'), ui = gi(/^사용일수$/), li = gi(/^미사용일수$/), mi = gi(/^월별사용일수/);
    if (ni < 0 || ti < 0 || ui < 0 || li < 0 || mi < 0) continue;
    const kei = (a0, b0) => { for (let i = a0; i < (b0 < 0 ? H.length : b0); i++) if (H[i] === '계') return i; return -1; }, uc = kei(ui, li), lc = kei(li, -1), an = gi(/^금년연차$/), mo = gi(/^금년월차$/), co = gi(/^전년이월월차$/);
    let Y = 0, at = ''; A.slice(0, hr).forEach((r, ri) => r.forEach((c, ci) => { if (/^적용년도$/.test(ns(c)) && A[ri + 1] && +A[ri + 1][ci] > 2000) Y = +A[ri + 1][ci]; if (ns(c) === '현재' && ci > 0) { for (let k = ci - 1; k >= 0; k--) if (r[k] instanceof Date) { at = dstr(r[k]); break; } } }));
    const num = v => { const n = typeof v === 'number' ? v : +String(v).replace(/[^\d.\-]/g, ''); return isFinite(n) && String(v).trim() !== '' ? Math.round(n * 100) / 100 : null; }, pick = (r, i) => i < 0 ? 0 : (num(r[i + 1]) != null ? num(r[i + 1]) : num(r[i]) || 0);
    const rows = [], extra = []; let stop = false;
    for (let ri = hr + 1; ri < A.length; ri++) {
      const r = A[ri], nm = String(r[ni] || '').trim(), tt = num(r[ti]);
      if (!nm || tt == null) { if (rows.length) stop = true; continue; }
      const y = +r[ni + 1], m = +r[ni + 2], d = +r[ni + 3], h = y > 1990 && m >= 1 && m <= 12 && d >= 1 && d <= 31 ? y + '-' + String(m).padStart(2, '0') + '-' + String(d).padStart(2, '0') : '';
      const o = { name: nm, h, t: tt, pm: Array.from({ length: 12 }, (_, k) => num(r[mi + k]) || 0), used: uc < 0 ? null : num(r[uc]), left: lc < 0 ? null : num(r[lc]), br: { an: pick(r, an), mo: pick(r, mo), co: co < 0 ? 0 : Math.round((pick(r, co) - (num(r[co + 2]) || 0)) * 100) / 100 } };
      if (o.used == null) o.used = o.pm.reduce((a, v) => a + v, 0); (stop ? extra : rows).push(o);
    }
    if (rows.length) return { sn, Y, at, rows, extra };
  }
  return null;
}
function importForm() {
  const Y = LS.y, dr = F.drawer(); dr.dataset.n50 = ''; dr.dataset.ap68 = ''; let A = null, map = [], hr = 0, base = 'fiscal', LG = null, lrows = [];
  dr.innerHTML = '<button class="x" aria-label="닫기">✕</button><div class="hd"><h2 style="font-size:18px;font-weight:600">' + Y + '년 연차 — 엑셀로 넣기</h2><div class="sm muted"><b>연차휴가 관리대장</b>(연차일수계산 엑셀, ‘휴가대장’ 시트)을 그대로 올리면 입사일·총일수(연차+월차+이월)·월별 사용을 알아서 읽어요. 다른 엑셀은 직원별 <b>이름(또는 회사 메일) · 입사일 · 보유(총) 연차 · 이미 쓴 연차</b>가 있으면, 그룹웨어 사람과 맞춰서 한 번에 넣어요. 총 연차 칸이 비어 있으면 입사일로 법정 일수를 계산해요. ‘이미 쓴 연차’는 그룹웨어 밖(종이 신청서)에서 쓴 것만 넣어 주세요 — 그룹웨어 승인 휴가와 캘린더에 올린 연차는 자동으로 빠져요.</div></div>'
    + '<div class="bd f50"><div style="display:flex;gap:8px;flex-wrap:wrap"><label class="btn pri" style="cursor:pointer">엑셀 고르기<input type="file" id="qf77" accept=".xlsx,.xls,.csv" hidden></label><button type="button" class="btn" id="qt77">양식 받기 (지금 직원 목록)</button></div>'
    + '<label>입사일로 계산할 때 기준</label><div class="kd59" id="qb77"><button type="button" class="chip on" data-b77="fiscal">회계연도 (1/1~12/31)</button><button type="button" class="chip" data-b77="hire">입사일 기준</button></div><div class="sm muted" style="margin-top:6px">근로기준법: 1년 미만은 한 달마다 1일(최대 11일), 1년 이상 15일, 3년째부터 2년마다 +1일(최대 25일). 회계연도 기준은 입사 다음 해에 입사 해 근무 일수만큼 비례. 이 표는 1월~12월 단위라 회계연도 기준이 잘 맞아요.</div>'
    + '<div id="qm77"></div><div id="qv77"></div><div class="err" id="qe77" role="alert"></div><div style="display:flex;gap:8px;margin-top:6px"><button class="btn pri" id="qs77" disabled>저장</button><button class="btn" id="qc77">취소</button></div></div>';
  requestAnimationFrame(() => dr.classList.add('on')); const close = () => dr.classList.remove('on'); $('.x', dr).onclick = close; $('#qc77').onclick = close;
  const er = m => { $('#qe77').textContent = m || ''; };
  $('#qt77').onclick = () => { const P = people(), R = Object.keys(P).sort((a, b) => P[a] < P[b] ? -1 : 1).map(e => { const o = of(e, Y); return [P[e] || F.nameByEmail(e), e, TN[F.teamOf(e)] || '', o.hire || '', o.set ? o.t : '', o.p || '', '']; }); B.sheet('연차_양식_' + Y + '.xlsx', [['연차', [['이름', '메일', '팀', '입사일 (2024-03-02)', '총 연차 (' + Y + '년 받은 일수, 비우면 입사일로 계산)', '이미 쓴 연차 (그룹웨어 밖에서 쓴 것)', '메모']].concat(R), [10, 28, 10, 16, 22, 22, 20]]]).catch(x => er('양식 만들기 실패: ' + B.emsg(x))); };
  $('#qb77').onclick = e => { const b = e.target.closest('[data-b77]'); if (!b) return; base = b.dataset.b77; $$('#qb77 .chip').forEach(x => x.classList.toggle('on', x === b)); preview(); };
  $('#qf77').onchange = async e => { const f = e.target.files[0]; if (!f) return; er('읽는 중…'); try { const Z = await xl(), wb = Z.read(await f.arrayBuffer(), { type: 'array', cellDates: true }), ws = wb.Sheets[wb.SheetNames[0]]; LG = ledger(Z, wb); if (LG) { A = null; $('#qm77').innerHTML = ''; er(''); return lpreview(); } A = Z.utils.sheet_to_json(ws, { header: 1, raw: true, defval: '' });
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
  function lpreview() {
    const P = people(), byName = {}; Object.keys(P).forEach(e => { const k = (P[e] || '').replace(/\s/g, ''); (byName[k] = byName[k] || []).push(e); }); const LY = LG.Y || Y;
    lrows = LG.rows.map(r => { const c = byName[r.name.replace(/\s/g, '')] || [], e = c.length === 1 ? c[0] : ''; const o = e ? of(e, LY) : null; let why = c.length > 1 ? '같은 이름 ' + c.length + '명 — 양식으로 메일 넣어 주세요' : ''; if (!why && !(r.t >= 0 && r.t <= 60)) why = '총일수가 0~60 밖'; const gw = o ? (() => { const sv = Q[e], keep = sv; Q[e] = { ...(sv || {}), ['y' + LY]: { t: r.t, p: r.used, pm: r.pm } }; const x = of(e, LY); Q[e] = keep; if (keep === undefined) delete Q[e]; return x; })() : null; return { ...r, e, why, o, gw }; });
    const ok = lrows.filter(r => !r.why), pend = ok.filter(r => !r.e);
    $('#qv77').innerHTML = '<div class="mock-note" style="border-style:solid;margin:10px 0"><span><b>연차휴가 관리대장</b> 시트 ‘' + E(LG.sn) + '’ · ' + LY + '년' + (LG.at ? ' · ' + E(LG.at) + ' 기준' : '') + (LY !== Y ? ' · 지금 화면(' + Y + '년)과 달라서 ' + LY + '년으로 넣어요' : '') + '</span></div>'
      + '<label>미리보기 · ' + ok.length + '명' + (pend.length ? ' (가입 전 ' + pend.length + '명 — 따로 보관했다가 가입하면 자동 연결)' : '') + '</label><div class="tblw"><table class="qt69"><tr><th>이름</th><th>입사일</th><th class="r">총일수</th><th class="r">대장 사용</th><th class="r">대장 남은</th><th class="r">그룹웨어 반영</th><th>메모</th></tr>'
      + lrows.map(r => '<tr' + (r.why ? ' class="muted"' : '') + '><td>' + E(r.name) + (r.e ? '<div class="sm muted">' + E(r.e) + '</div>' : '') + '</td><td class="sm">' + (r.h || '–') + (r.h ? '<div class="sm muted">' + tenure(r.h) + '</div>' : '') + '</td><td class="r">' + n1(r.t) + '일<div class="sm muted" style="font-size:11px">' + brTxt(r.br) + '</div></td><td class="r">' + n1(r.used) + '일</td><td class="r"><b' + (r.left < 0 ? ' class="dn"' : '') + '>' + (r.left == null ? '–' : n1(r.left) + '일') + '</b></td><td class="r">' + (r.gw ? n1(r.gw.left) + '일' + (r.gw.gx ? '<div class="sm muted" style="font-size:11px">그룹웨어 휴가 +' + n1(r.gw.gx) + '</div>' : '') : '–') + '</td><td class="sm">' + (r.why ? '<span style="color:#B42318">' + E(r.why) + '</span>' : !r.e ? '그룹웨어 가입 전' : r.o && r.o.set && !r.o.est ? '지금 ' + n1(r.o.t) + '일 → 바뀜' : '새로') + (r.left != null && r.left < 0 ? ' · <span style="color:#B42318">초과 사용 ' + n1(-r.left) + '일</span>' : '') + '</td></tr>').join('') + '</table></div>'
      + (LG.extra.length ? '<div class="sm muted" style="margin-top:6px">표 아래 따로 떨어진 줄은 안 넣었어요 (퇴사자 등): ' + LG.extra.map(r => E(r.name)).join(', ') + '</div>' : '')
      + '<div class="sm muted" style="margin-top:6px">그룹웨어 반영 = 대장 기준일까지는 달마다 대장과 그룹웨어(승인 휴가+캘린더 연차) 중 큰 쪽, 기준일 뒤 날짜의 그룹웨어 휴가는 더한 값이에요. 1월에 새해 대장을 다시 올리면 그해 값이 들어가요.</div>';
    $('#qs77').disabled = !ok.length;
  }
  const lsave = async () => { const ok = lrows.filter(r => !r.why), LY = LG.Y || Y; if (!ok.length) return; $('#qs77').disabled = true; er('저장 중… 0/' + ok.length); let n = 0; const up = { name: F.nameOf(ST.user), email: mail() };
    try { const PP = JSON.parse(JSON.stringify(PEND || {})); let pn = 0;
      for (const r of ok) { const v = { t: r.t, p: Math.round(r.used * 100) / 100, pm: r.pm, br: r.br, src: 'ledger', base: 'fiscal', at: LG.at || dstr(new Date()) };
        if (r.e) { const c0 = curY(r.e, LY); await fs.setDoc(fs.doc(F.db, 'quota', r.e), { ['y' + LY]: { ...v, ...keepAdj(r.e, LY) }, ...(r.h ? { hire: r.h } : {}), hist: histAdd(r.e, [{ y: LY, k: 'ledger', t0: c0.t != null ? +c0.t : null, t1: v.t, p0: c0.p != null ? +c0.p : null, p1: v.p, why: '연차관리대장 ' + (v.at || '') + ' 기준' }]), upd: up, updatedAt: fs.serverTimestamp() }, { merge: true }); }
        else { PP[r.name] = { ...(PP[r.name] || {}), ['y' + LY]: v, ...(r.h ? { hire: r.h } : {}), moved: '' }; pn++; }
        n++; er('저장 중… ' + n + '/' + ok.length); }
      if (pn) await fs.setDoc(fs.doc(F.db, 'quota', '_pending'), { p: PP, upd: up, updatedAt: fs.serverTimestamp() }, { merge: true });      // 가입 전 사람은 문서 하나에 통째로 (map 전체를 다시 씀)
      close(); }
    catch (x) { er('저장 실패 (' + n + '명까지 저장됨): ' + (x.code === 'permission-denied' ? '재무팀·관리자만 넣을 수 있어요.' : B.emsg(x))); $('#qs77').disabled = false; } };
  $('#qs77').onclick = async () => { if (LG) return lsave(); const ok = rows.filter(r => !r.why); if (!ok.length) return; $('#qs77').disabled = true; er('저장 중… 0/' + ok.length); let n = 0;
    try { for (const r of ok) { const c0 = curY(r.e, Y); await fs.setDoc(fs.doc(F.db, 'quota', r.e), { ...(r.t != null ? { ['y' + Y]: { t: r.t, p: r.p, src: r.src, base: r.src === 'auto' ? base : '', ...keepAdj(r.e, Y) }, hist: histAdd(r.e, [{ y: Y, k: 'excel', t0: c0.t != null ? +c0.t : null, t1: r.t, p0: c0.p != null ? +c0.p : null, p1: r.p, why: '엑셀로 넣기' }]) } : {}), ...(r.h ? { hire: r.h } : {}), upd: meUp(), updatedAt: fs.serverTimestamp() }, { merge: true }); n++; er('저장 중… ' + n + '/' + ok.length); } close(); }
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
  const S1 = [['이름', '메일', '팀', '입사일', '근속', '총 연차', '그중 이월', '그중 빼기·더하기', '넣은 방법', '그룹웨어 쓰기 전에 쓴', '승인된 휴가', '캘린더 등록', '승인 대기', '남은 연차']].concat(L.map(e => ({ e, n: F.nameByEmail(e), tm: F.teamOf(e), ...of(e, Y) })).sort((x, y) => OR.indexOf(x.tm) - OR.indexOf(y.tm) || (x.n < y.n ? -1 : 1)).map(r => [r.n, r.e, TN[r.tm] || '', r.hire || '', r.hire ? tenure(r.hire) : '', r.set ? r.tt : '', r.cy || '', r.aj || '', r.set ? (r.src === 'auto' ? '입사일 자동(' + (r.base === 'hire' ? '입사일 기준' : '회계연도') + ')' : r.src === 'excel' ? '엑셀' : '직접') : '', r.p, r.u, r.c, r.w, r.set ? Math.round(r.left * 10) / 10 : '']));
  const lvs = LS.leaves.filter(l => inL(l.email) && !l.cx && (l.status === '승인' || (withW && l.status === '대기')) && l.date <= z && (l.end || l.date) >= a);
  const cals = withC && window.PBCAL ? L.flatMap(e => [Y - 1, Y, Y + 1].flatMap(y => PBCAL.leaveOf(e, y).L.map(x => ({ e, x })))).filter(o => o.x.d.some(d => d >= a && d <= z)) : [];
  const ts = t => t && t.seconds ? dstr(new Date(t.seconds * 1000)) : '';
  const S2 = [['이름', '팀', '종류', '시작', '끝', '일수', '상태', '결재', '사유', '사후 제출', '올린 날', '출처']]
    .concat(lvs.sort((x, y) => x.date < y.date ? -1 : 1).map(l => [l.name || F.nameByEmail(l.email), TN[l.team] || TN[F.teamOf(l.email)] || '', l.type + (l.sub ? '(' + l.sub + ')' : ''), l.date, l.end || l.date, +l.days || 0, l.status, (l.line || []).map(x => x.role + ' ' + F.nameByEmail(x.email) + (x.st ? '(' + x.st + ')' : '')).join(' → '), l.reason || '', l.late ? 'O' : '', ts(l.createdAt), '휴가 신청']))
    .concat(cals.map(o => [F.nameByEmail(o.e), TN[F.teamOf(o.e)] || '', o.x.c.sub || '연차', o.x.c.d, PBCAL.endOf(o.x.c), o.x.n, '캘린더 등록', '', o.x.c.t || '', '', ts(o.x.c.createdAt), '캘린더 (올린 사람 ' + (o.x.c.by && o.x.c.by.name || '?') + ')']));
  const S3 = [['날짜', '요일', '인원', '일수 합', '쉬는 사람']];
  for (let d = a; d <= z; d = dstr(new Date(pdt(d).getTime() + 864e5))) {
    const w = pdt(d).getDay(); if (!w || w === 6) continue; const P = [];
    lvs.forEach(l => { if (l.date <= d && (l.end || l.date) >= d) P.push([l.name || F.nameByEmail(l.email), l.type + (l.sub ? '(' + l.sub + ')' : '') + (l.status === '대기' ? '·대기' : ''), F.HALF && F.HALF(l.type) ? 0.5 : 1]); });
    cals.forEach(o => { if (o.x.d.includes(d)) P.push([F.nameByEmail(o.e), (o.x.c.sub || '연차') + '·캘린더', o.x.c.sub && o.x.c.sub !== '연차' ? 0.5 : 1]); });
    S3.push([d, wdn(d), P.length, P.reduce((s2, p) => s2 + p[2], 0), P.map(p => p[0] + '(' + p[1] + ')').join(', ')]);
  }
  await B.sheet('휴가_' + a + '_' + z + '.xlsx', [['연차 현황 ' + Y, S1, [10, 26, 9, 12, 12, 9, 18, 14, 11, 11, 10, 10]], ['휴가 내역', S2, [10, 9, 10, 12, 12, 7, 11, 40, 24, 9, 12, 22]], ['일별', S3, [12, 5, 6, 8, 60]]]);
}
// v79: 휴가 규정 (12/22 소장님 자료 — 연차휴가규정 요약 · 취업규칙 32·34·35조 · 연차관리대장 설정)
function rules() {
  const T = [['1·2년', 15], ['3·4년', 16], ['5·6년', 17], ['7·8년', 18], ['9·10년', 19], ['11·12년', 20], ['13·14년', 21], ['15·16년', 22], ['17·18년', 23], ['19·20년', 24], ['21년~', 25]];
  const K = [['본인 결혼', '5일'], ['배우자 출산', '20일 <small class="muted">법정 · 근무일 기준</small>'], ['본인·배우자의 부모, 배우자 사망', '5일'], ['본인·배우자의 조부모·외조부모 사망', '2일'], ['자녀·자녀의 배우자 사망', '2일'], ['본인·배우자의 형제자매 사망', '1일']];
  return '<div class="c s12 rl79" id="leaveRules"><details' + (LS.rulesOpen ? ' open' : '') + '><summary><h2>휴가 규정</h2><span class="sm muted">연차 · 경조사 · 생리휴가 · 병가 — 눌러서 펼치기</span></summary><div class="rg79">'
    + '<section><h3>연차</h3><ul><li>1년간 8할 이상 출근하면 <b>15일</b> 유급휴가</li><li>1년 미만은 1개월 개근마다 <b>1일</b> (최대 11일) — 입사일부터 1년 안에 써야 해요</li><li>3년 이상 근속하면 최초 1년을 넘는 근속 2년마다 <b>1일</b> 더해요 (최대 25일)</li><li>회사 계산: <b>회계연도(1/1~12/31) 기준</b> · 입사 다음 해는 입사한 해 근무일만큼 비례(15 × 근무일 ÷ 365, 1일 단위 올림)</li><li>반차 = 0.5일 · 주말은 빼고 계산</li></ul><table class="qt69 rt79"><tr><th>만 근속 (1/1 기준)</th><th class="r">연차</th></tr>' + T.map(r => '<tr><td>' + r[0] + '</td><td class="r">' + r[1] + '일</td></tr>').join('') + '</table></section>'
    + '<section><h3>경조사 휴가 <small class="muted">유급 · 신청한 사람</small></h3><table class="qt69 rt79">' + K.map(r => '<tr><td>' + r[0] + '</td><td class="r">' + r[1] + '</td></tr>').join('') + '</table><div class="sm muted" style="margin-top:6px">경조사 휴가 기간에 휴일·휴무일이 끼어 있으면 그날도 포함해서 세요 (배우자 출산휴가는 법대로 근무일만 세요 · 출산일부터 120일 안에, 3번까지 나눠 쓸 수 있어요).</div></section>'
    + '<section><h3>생리휴가</h3><ul><li>여성 사원이 청구하면 <b>월 1일</b> · 무급</li></ul><h3 style="margin-top:14px">병가</h3><ul><li>업무 외 질병·부상으로 신청하면 <b>연 60일</b> 안에서 허가 · 무급</li><li>상해·질병으로 1주 이상 계속 결근하면 진단서를 붙여 주세요</li></ul><div class="sm muted" style="margin-top:10px">경조사·생리휴가·병가는 연차에서 빠지지 않아요.</div></section>'
    + '</div></details></div>';
}
// 소멸 앞둔 사람 목록 (보이는 범위 = 연차 표와 같음: 본인 팀 · 재무 · 대표 · 관리자)
const expList = Y => who().map(e => ({ e, n: F.nameByEmail(e), x: expOf(of(e, Y), Y) })).filter(o => o.x && o.x.n > 0).sort((a, b) => b.x.n - a.x.n);
if (!document.getElementById('css97')) { const c = document.createElement('style'); c.id = 'css97'; c.textContent = '.kg98{display:grid;grid-template-columns:repeat(auto-fit,minmax(96px,1fr));gap:8px;margin:2px 0 4px}.k98{background:var(--card-2,rgba(17,17,17,.04));border-radius:14px;padding:10px 12px}.k98 em{display:block;font-style:normal;font-size:11px;color:var(--ink2)}.k98 b{display:block;font-size:20px;font-weight:400;letter-spacing:-.02em}.k98.dk{background:#111;color:#fff}.k98.dk em{color:rgba(255,255,255,.6)}.k98.bad b{color:#D92D20}.h98{font-size:13.5px;font-weight:600;margin:16px 0 6px}.mo98{display:grid;grid-template-columns:repeat(12,minmax(0,1fr));gap:4px;align-items:end}.mo98>div{text-align:center;font-size:11px}.mo98 .bar{position:relative;display:block;height:60px;background:var(--card-2,rgba(17,17,17,.05));border-radius:6px;overflow:hidden}.mo98 .bar i{position:absolute;left:0;right:0;bottom:0;background:#111;border-radius:6px 6px 0 0}.mo98 .bar u{position:absolute;left:0;right:0;height:2px;background:#D92D20}.mo98 b{display:block;font-weight:600;min-height:14px}.mo98 em{font-style:normal;color:var(--ink2)}.sm98{display:flex;flex-wrap:wrap;gap:6px 14px;margin:8px 0 4px;font-size:12.5px}.sm98 em{font-style:normal;color:var(--ink2);margin-right:4px}.hs98 td{vertical-align:top}html.dark .k98.dk,html.dark .mo98 .bar i{background:#f4f4f2;color:#111}.sg97{display:flex;gap:16px;margin:10px 0 4px}.sg97 label{display:inline-flex;align-items:center;gap:6px;font-weight:600;margin:0}'; document.head.appendChild(c); }
if (!document.getElementById('css90')) { const c = document.createElement('style'); c.id = 'css90'; c.textContent = '.ex90{font-size:11px;font-weight:600;color:#B54708;margin-top:2px;white-space:nowrap}.ex90.hot{color:#B42318}.ex90m{margin-top:10px;padding:9px 12px;border-radius:12px;background:#FEF3F2;color:#B42318;font-size:12.5px;font-weight:600}.ex90m.w{background:#FFFAEB;color:#B54708}.ex90m span{font-weight:400;opacity:.85}html.dark .ex90m{background:rgba(180,35,24,.2);color:#FDA29B}html.dark .ex90m.w{background:rgba(181,71,8,.2);color:#FEC84B}'; document.head.appendChild(c); }
window.PBQ = { of, person, card, mine: Y => of(mail(), Y), fmt: n1, auto, rules, brTxt, exp: (Y, e) => expOf(of(e || mail(), Y), Y), expTxt, expList };
document.addEventListener('toggle', e => { if (e.target && e.target.closest && e.target.closest('#leaveRules')) LS.rulesOpen = e.target.open; }, true);
document.addEventListener('click', e => { const v8 = e.target.closest('[data-qv98]'); if (v8) { e.preventDefault(); return person(v8.dataset.qv98, +v8.dataset.qy98 || LS.y); } const j7 = e.target.closest('[data-qj97]'); if (j7) return adjForm(j7.dataset.qj97 || ''); if (e.target.closest('[data-qe69]')) form(); else if (e.target.closest('[data-qx77]')) importForm(); else if (e.target.closest('[data-qd77]')) exportForm(); });
window.addEventListener('pb-cal', redraw);
['pb-org', 'pb-auth', 'pb-users'].forEach(x => window.addEventListener(x, listen));
const st = document.createElement('style'); st.textContent = `.qt69 td,.qt69 th{white-space:nowrap}.qt69 b{font-weight:600}.qg69{display:grid;grid-template-columns:minmax(0,1fr) 110px 110px;gap:10px;align-items:center;padding:8px 0;border-top:1px solid var(--line);font-size:12px;color:var(--ink2)}.qg69:first-child{border-top:0}.qg69 b{color:var(--ink);font-size:13.5px;font-weight:600}.qg69 small{display:block;font-weight:400;font-size:11.5px;color:var(--ink2)}.qg69.q77{grid-template-columns:minmax(0,1fr) 140px 84px 84px}.qg69.q77 input[type=date]{font-size:12.5px;padding:8px}.hb77{display:flex;gap:8px;margin-left:auto;flex-wrap:wrap}.qmg77{display:grid;grid-template-columns:repeat(auto-fill,minmax(160px,1fr));gap:8px}.qmg77>div{display:flex;flex-direction:column;gap:4px;font-size:12px;color:var(--ink2)}.qmg77 span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.qt69 tr.muted td{opacity:.6}.rl79 summary{display:flex;align-items:baseline;gap:12px;cursor:pointer;list-style:none}.rl79 summary::-webkit-details-marker{display:none}.rl79 summary h2{margin:0}.rl79 summary::after{content:'＋';margin-left:auto;color:var(--ink2)}.rl79 details[open] summary::after{content:'－'}.rg79{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:22px;margin-top:14px}.rg79 h3{font-size:14px;font-weight:600;margin:0 0 8px}.rg79 ul{margin:0;padding-left:18px;font-size:13px;line-height:1.65;color:var(--ink)}.rg79 b{font-weight:600}.rt79{width:100%;margin-top:10px}.rt79 td{font-size:12.5px;white-space:normal!important}@media(max-width:900px){.rg79{grid-template-columns:1fr}}@media(max-width:480px){.qg69{grid-template-columns:minmax(0,1fr) 84px 84px}.qg69.q77{grid-template-columns:minmax(0,1fr) 118px 64px 64px}}`; document.head.appendChild(st);
listen(); redraw();
})();
