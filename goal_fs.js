// v95 (12/29 국주 "ㄱㄱ") — 목표 · 연간 결산
// ① 2027 목표 진도: 연간 파이프라인 시트의 채널별·월별 목표(만원)를 그룹웨어에 넣고, 실적(home.json, 매출 = 취소 뺌·반품 안 뺌)과 비교
//    목표 숫자는 저장소(공개)에 안 둠 → Firestore promos/goals2027 (MD팀·관리자 쓰기 · 전 직원 읽기, 행사·특가와 같은 규칙 — 규칙 변경 없음)
// ② 2026 결산: 월별·채널별 매출, 반품(실결제 환산), 순수주, 많이 팔린 상품, 행사 실적
(function () {
'use strict';
const X = window.PBX; if (!X) return;
const F = () => window.PBFS, T = () => X.pfs;
const E = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const $ = (s, r) => (r || document).querySelector(s), $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
const css = (id, s) => { if (document.getElementById(id)) return; const c = document.createElement('style'); c.id = id; c.textContent = s; document.head.appendChild(c); };
const CH = ['W컨셉', '29CM', '롯데온', '무신사', '지그재그', '자사몰', '퀸잇', '네이버·SSF'];
const chOf = p => (p === '네이버' || p === 'SSF') ? '네이버·SSF' : p;
const COL = Object.assign({ '네이버·SSF': '#03C75A' }, X.PCH || {});
const Y = 2027, PY = 2026, MS = [...Array(12)].map((_, i) => i + 1), ym = (y, m) => y + '-' + String(m).padStart(2, '0');
const man = w => Math.round((w || 0) / 1e4);                     // 원 → 만원
const f0 = n => n == null || !isFinite(n) ? '—' : Math.round(n).toLocaleString('ko-KR');
const eok = n => n == null || !isFinite(n) ? '—' : (n / 1e4).toFixed(n >= 1e5 ? 1 : 2) + '억';   // 만원 → 억
const pct = (a, b) => b ? Math.round(a / b * 100) : null;
const pctS = v => v == null ? '—' : v + '%';
const sgn = v => v == null || !isFinite(v) ? '—' : (v >= 0 ? '+' : '') + Math.round(v * 100) + '%';
const toast = s => { const t = T(); if (t && t.toast) t.toast(s); };

// ---------- 목표 문서 ----------
const nArr = a => MS.map((_, i) => { const v = Math.round(+((a || [])[i]) || 0); return v > 0 && v < 1e7 ? v : 0; });
const nGoal = d => { const t = {}; CH.forEach(c => { t[c] = nArr(d && d.t && d.t[c]); }); return { kind: 'goals', y: Y, t, c: nArr(d && d.c), net: nArr(d && d.net), src: String((d && d.src) || '').slice(0, 200) }; };
const G = { doc: null, on: false, err: '' }; let un = null;
function listen() { const f = F(); if (un || !f || !f.ST || !f.ST.staff || !f.fs) return;
  un = f.fs.onSnapshot(f.fs.doc(f.db, 'promos', 'goals' + Y), s => { const v = s.exists() ? s.data() : null; G.doc = v && v.kind === 'goals' ? nGoal(v) : null; G.on = true; G.err = ''; G.upd = v && v.upd; G.at = v && v.updatedAt; paint(); window.dispatchEvent(new Event('pb-quota')); },
    e => { G.err = e.code || e.message; G.on = true; paint(); }); }
['pb-auth', 'pb-org'].forEach(x => window.addEventListener(x, listen)); setTimeout(listen, 1200); setInterval(listen, 4000);
const can = () => { const t = T(); return !!(t && t.can && t.can()); };
const has = () => !!(G.doc && CH.some(c => G.doc.t[c].some(v => v > 0)));
const tMonth = i => CH.reduce((a, c) => a + G.doc.t[c][i], 0), tYear = () => MS.reduce((a, _, i) => a + tMonth(i), 0);

// ---------- 실적 (home.json, 원) ----------
const D = () => (X.DATA && X.DATA.L) || null, H = () => (X.DATA && X.DATA.home) || {};
function act(y, m) { const L = D(), v = L && L[ym(y, m)]; if (!v) return null; const by = {}; CH.forEach(c => { by[c] = 0; });
  Object.keys(v.byPlat || {}).forEach(p => { const c = chOf(p); if (by[c] == null) by[c] = 0; by[c] += man(v.byPlat[p].periodAmt); });
  const tot = Object.keys(by).reduce((a, k) => a + by[k], 0); return { by, tot, days: (v.days || []).length, last: (v.days || []).slice(-1)[0] || '' }; }
const dim = (y, m) => new Date(y, m, 0).getDate();
const lastDay = () => H().Llast || '';

// ---------- 페이지 ----------
let TAB = 'goal';
try { TAB = localStorage.getItem('pbGoalTab') || 'goal'; } catch (e) {}
function page() {
  const tabs = '<div class="tabs" id="gl95t"><button type="button" data-gl95="goal" class="' + (TAB === 'goal' ? 'on' : '') + '">' + Y + ' 목표 진도</button><button type="button" data-gl95="year" class="' + (TAB === 'year' ? 'on' : '') + '">' + PY + ' 결산</button></div>';
  return X.ph({ crumb: X.crumbOf ? X.crumbOf('goal') : '세일즈', title: '목표 · 연간 결산', desc: '2027 목표(연간 파이프라인 시트)와 실적을 매일 비교하고, 2026년 한 해를 채널·월·상품별로 정리해요. 금액은 만원, 매출 = 취소 뺌 · 반품 안 뺌 · 쿠폰·할인 뺀 고객 결제금액 · VAT 포함 (시트와 같은 기준) · 레세터는 따로.',
    act: tabs + '<span id="gl95a"' + (can() ? '' : ' hidden') + '><button type="button" class="btn" data-gl95e>' + (X.ic ? X.ic('edit') : '') + '목표 넣기·고치기</button></span>' }) + '<div id="gl95">' + body() + '</div>';
}
function body() { if (!D()) return '<div class="c"><div class="empty50">매출 자료를 불러오는 중…</div></div>'; return TAB === 'year' ? yearView() : goalView(); }
function paint() { if (!X.cur || X.cur.id !== 'goal') return; const el = $('#gl95'); if (el) { const h = body(); if (el._h !== h) { el.innerHTML = h; el._h = h; } } const a = $('#gl95a'); if (a) a.hidden = !can(); }
X.R.goal = page; X.A = X.A || {}; X.A.goal = () => { paint(); if (TAB === 'year') loadYear(); };
if (X.LOAD && X.LOAD.then) X.LOAD.then(paint);
// 처음부터 #goal로 열면 이 파일보다 화면이 먼저 그려져 '예정' 화면이 남을 수 있음 → 잠깐 동안 확인해서 다시 그림
let tries = 0; const fix = () => { if (X.cur && X.cur.id === 'goal' && !document.getElementById('gl95')) { try { X.go('goal'); } catch (e) {} } if (++tries < 30) setTimeout(fix, 500); }; fix();
document.addEventListener('click', e => { const b = e.target.closest('[data-gl95]'); if (b) { TAB = b.dataset.gl95; try { localStorage.setItem('pbGoalTab', TAB); } catch (er) {} $$('#gl95t button').forEach(x => x.classList.toggle('on', x === b)); paint(); if (TAB === 'year') loadYear(); return; }
  if (e.target.closest('[data-gl95e]')) form(); });

// ---------- ① 2027 목표 진도 ----------
function goalView() {
  if (G.err) return '<div class="c"><div class="empty50">목표를 불러오지 못했어요: ' + E(G.err) + '</div></div>';
  if (!G.on) return '<div class="c"><div class="empty50">불러오는 중…</div></div>';
  if (!has()) return '<div class="c"><div class="empty50"><b>2027 목표가 아직 안 들어갔어요.</b><br>연간 파이프라인 시트 \'목표매출\' 탭에서 채널 줄(W컨셉 ~ 네이버·SSF)과 \'도전\' 줄을 복사해 ' + (can() ? '위 <b>목표 넣기·고치기</b>에 붙여 넣으면 돼요.' : 'MD팀이 넣으면 여기 보여요.') + '</div></div>';
  const LD = lastDay(), ly = +LD.slice(0, 4), lm = +LD.slice(5, 7), ld = +LD.slice(8, 10), started = ly >= Y;
  const cm = started && ly === Y ? lm : 1, A = MS.map(m => act(Y, m)), P = MS.map(m => act(PY, m));
  const yT = tYear(), yC = G.doc.c.reduce((a, b) => a + b, 0), yNet = G.doc.net.reduce((a, b) => a + b, 0);
  const cum = A.reduce((a, x) => a + (x ? x.tot : 0), 0), tToDate = started ? MS.slice(0, cm - 1).reduce((a, m) => a + tMonth(m - 1), 0) + tMonth(cm - 1) * (ld / dim(Y, cm)) : 0;
  const a = A[cm - 1], mT = tMonth(cm - 1), mA = a ? a.tot : 0, el = started && a ? ld : 0, nd = dim(Y, cm), fc = el ? mA / el * nd : null, need = el && nd > el ? (mT - mA) / (nd - el) : null;
  const k = (l, v, s, cls) => '<div class="k95' + (cls ? ' ' + cls : '') + '"><span>' + l + '</span><b>' + v + '</b>' + (s ? '<em>' + s + '</em>' : '') + '</div>';
  let h = (started ? '' : '<div class="hint52" style="margin:0 0 12px">2027년 실적은 <b>1월 1일</b>부터 쌓여요. 지금은 목표만 보이고, 1/1 판매가 들어오면 진도가 계산돼요. (실적 기준일 ' + E(LD) + ')</div>')
    + '<div class="kg95">' + k(Y + ' 연간 목표', eok(yT), '도전 ' + eok(yC) + (yNet ? ' · 순수주 ' + eok(yNet) : ''), 'dk')
    + k('누적 실적', started ? eok(cum) : '—', started ? '목표의 ' + pctS(pct(cum, yT)) + ' · 이 시점 계획 ' + pctS(pct(tToDate, yT)) : '1/1부터')
    + k(cm + '월 목표', f0(mT) + '만', '2026년 ' + cm + '월 ' + f0(P[cm - 1] ? P[cm - 1].tot : null) + '만 · ' + sgn(P[cm - 1] && P[cm - 1].tot ? mT / P[cm - 1].tot - 1 : null))
    + k(cm + '월 실적', el ? f0(mA) + '만' : '—', el ? '달성 ' + pctS(pct(mA, mT)) + ' · ' + el + '/' + nd + '일 지남 (' + pct(el, nd) + '%)' : '아직 없음', el && mA / mT < el / nd * 0.9 ? 'bad' : '')
    + k('월말 예상', fc != null ? f0(fc) + '만' : '—', fc != null ? '지금 속도면 목표의 ' + pctS(pct(fc, mT)) + (need != null ? ' · 남은 날 하루 ' + f0(need) + '만 필요' : '') : '', fc != null && fc < mT ? 'bad' : fc != null ? 'ok' : '') + '</div>';
  // 채널표
  h += '<div class="c"><div class="ch"><h2>' + cm + '월 · 채널별</h2><span class="sm muted">' + (el ? E(a.last) + '까지' : '목표만') + '</span></div><div class="tblw"><table class="dense t95"><tr><th>채널</th><th>' + cm + '월 목표</th><th>실적</th><th>달성</th><th>월말 예상</th><th class="bar95h"></th><th>연간 목표</th><th>연 누적</th><th>연 달성</th></tr>'
    + CH.map(c => { const t = G.doc.t[c][cm - 1], v = a ? a.by[c] || 0 : 0, f = el ? v / el * nd : null, yt = G.doc.t[c].reduce((x, y) => x + y, 0), yc = A.reduce((x, r) => x + (r ? r.by[c] || 0 : 0), 0), p = pct(v, t);
      return '<tr><td><i class="dot95" style="background:' + (COL[c] || '#999') + '"></i>' + E(c) + '</td><td>' + f0(t) + '</td><td>' + (el ? f0(v) : '—') + '</td><td class="' + (el && t && v / t < el / nd * 0.9 ? 'lo95' : '') + '">' + (el ? pctS(p) : '—') + '</td><td>' + (f != null ? f0(f) : '—') + '</td><td class="bar95">' + bar(v, t, el / nd) + '</td><td>' + f0(yt) + '</td><td>' + (started ? f0(yc) : '—') + '</td><td>' + (started ? pctS(pct(yc, yt)) : '—') + '</td></tr>'; }).join('')
    + '<tr class="sum95"><td>합계</td><td>' + f0(mT) + '</td><td>' + (el ? f0(mA) : '—') + '</td><td>' + (el ? pctS(pct(mA, mT)) : '—') + '</td><td>' + (fc != null ? f0(fc) : '—') + '</td><td class="bar95">' + bar(mA, mT, el / nd) + '</td><td>' + f0(yT) + '</td><td>' + (started ? f0(cum) : '—') + '</td><td>' + (started ? pctS(pct(cum, yT)) : '—') + '</td></tr></table></div>'
    + '<div class="sm muted" style="margin-top:8px">막대의 세로선 = 오늘까지 지난 날의 비율. 막대가 선에 못 미치면 목표보다 느린 거예요 (빨강 = 계획의 90% 아래). 네이버·SSF는 두 곳을 합쳐서 봐요.</div></div>';
  // 월별표
  h += '<div class="c"><div class="ch"><h2>월별 목표와 실적</h2></div><div class="tblw"><table class="dense t95"><tr><th>월</th><th>목표</th><th>도전</th><th>실적</th><th>달성</th><th class="bar95h"></th><th>2026년</th><th>목표 증감</th>' + (yNet ? '<th>순수주 목표</th>' : '') + '</tr>'
    + MS.map(m => { const t = tMonth(m - 1), r = A[m - 1], p = P[m - 1], done = started && (m < cm), cur = started && m === cm, frac = done ? 1 : cur ? ld / dim(Y, m) : 0;
      return '<tr' + (cur ? ' class="cur95"' : '') + '><td>' + m + '월</td><td>' + f0(t) + '</td><td class="muted">' + f0(G.doc.c[m - 1] || null) + '</td><td>' + (r && (done || cur) ? f0(r.tot) : '—') + '</td><td>' + (r && (done || cur) ? pctS(pct(r.tot, t)) : '—') + '</td><td class="bar95">' + (r && (done || cur) ? bar(r.tot, t, frac) : '') + '</td><td class="muted">' + f0(p ? p.tot : null) + '</td><td>' + sgn(p && p.tot ? t / p.tot - 1 : null) + '</td>' + (yNet ? '<td class="muted">' + f0(G.doc.net[m - 1] || null) + '</td>' : '') + '</tr>'; }).join('')
    + '<tr class="sum95"><td>합계</td><td>' + f0(yT) + '</td><td>' + f0(yC || null) + '</td><td>' + (started ? f0(cum) : '—') + '</td><td>' + (started ? pctS(pct(cum, yT)) : '—') + '</td><td></td><td>' + f0(P.reduce((x, r) => x + (r ? r.tot : 0), 0)) + '</td><td>' + sgn(yT / P.reduce((x, r) => x + (r ? r.tot : 0), 0) - 1) + '</td>' + (yNet ? '<td>' + f0(yNet) + '</td>' : '') + '</tr></table></div>'
    + '<div class="sm muted" style="margin-top:8px">' + (G.upd ? '목표 넣은 사람: ' + E(G.upd.name || '') + ' · ' : '') + (G.doc.src ? E(G.doc.src) + ' · ' : '') + '순수주 목표 = 목표 × (1 − 채널별 2026년 반품률). 레세터 목표(안)는 아직 임시라 안 넣었어요.</div></div>';
  return h;
}
function bar(v, t, mark) { if (!t) return ''; const w = Math.min(100, v / t * 100), lo = mark && v / t < mark * 0.9; return '<span class="b95"><i class="' + (lo ? 'lo' : v >= t ? 'ok' : '') + '" style="width:' + w.toFixed(1) + '%"></i>' + (mark ? '<u style="left:' + Math.min(100, mark * 100).toFixed(1) + '%"></u>' : '') + '</span>'; }

// ---------- 목표 넣기·고치기 ----------
function parse(txt) { const out = { t: {}, c: null, net: null, n: 0 }; const norm = s => String(s || '').replace(/[\s·・./]/g, '').toLowerCase();
  const M = { 'w컨셉': 'W컨셉', '29cm': '29CM', '롯데온': '롯데온', '무신사': '무신사', '지그재그': '지그재그', '자사몰': '자사몰', '퀸잇': '퀸잇', '네이버ssf': '네이버·SSF' };
  String(txt || '').split(/\r?\n/).forEach(line => { const cells = line.split(/\t/).map(s => s.trim()); if (cells.length < 2) return; const lab = norm(cells[0]);
    const nums = cells.slice(1).map(s => s.replace(/[,원만\s]/g, '')).filter(s => s !== '').map(Number); if (nums.length < 12 || nums.slice(0, 12).some(n => !isFinite(n))) return; const v = nums.slice(0, 12);
    if (M[lab]) { out.t[M[lab]] = v; out.n++; } else if (lab === '도전') out.c = v; else if (lab.indexOf('순수주') >= 0) out.net = v; });
  return out; }
function form() {
  const t = T(); if (!t || !t.dr_) return; const g = G.doc || nGoal({});
  const grid = '<div class="tblw" style="max-height:52vh"><table class="dense gi95"><tr><th></th>' + MS.map(m => '<th>' + m + '월</th>').join('') + '</tr>'
    + CH.concat(['도전', '순수주']).map(c => '<tr><td>' + E(c) + '</td>' + MS.map((m, i) => { const v = c === '도전' ? g.c[i] : c === '순수주' ? g.net[i] : g.t[c][i]; return '<td><input inputmode="numeric" data-gi95="' + E(c) + '|' + i + '" value="' + (v || '') + '"></td>'; }).join('') + '</tr>').join('') + '</table></div>';
  const D_ = t.dr_('2027 목표 넣기·고치기', '금액은 만원 · 시트 \'목표매출\' 탭과 같은 기준 (취소 뺌 · 반품 안 뺌)', null, true);
  D_.querySelector('.bd').innerHTML = (
    '<label>시트에서 복사해 붙여넣기</label><textarea id="gp95" rows="4" placeholder="연간 파이프라인 시트 → 목표매출 탭 → A5:M12(채널 8줄) + A18:M18(도전) + A21:M21(예상 순수주)를 복사해 여기 붙여 넣으세요"></textarea><div class="sm muted" id="gpm95" style="margin:4px 0 10px"></div>'
    + '<label>직접 고치기 <span class="muted" style="font-weight:400">(채널 8줄은 필수, 도전·순수주는 있으면)</span></label>' + grid
    + '<label>메모</label><input id="gs95" value="' + E(g.src || '연간 파이프라인 시트 목표매출 탭 (12/29 확정)') + '"><div class="err" id="ge95" role="alert"></div><div class="row50"><button type="button" class="btn pri" id="gv95">저장</button><button type="button" class="btn" id="gx95">취소</button></div>');
  $('#gp95').addEventListener('input', () => { const p = parse($('#gp95').value), m = $('#gpm95'); if (!p.n && !p.c && !p.net) { m.textContent = '채널 이름 + 12달 숫자가 있는 줄을 못 찾았어요. 시트에서 A열(채널 이름)부터 M열(12월)까지 같이 복사해 주세요.'; return; }
    Object.keys(p.t).forEach(c => p.t[c].forEach((v, i) => { const el = $('[data-gi95="' + c + '|' + i + '"]', D_); if (el) el.value = v; }));
    if (p.c) p.c.forEach((v, i) => { const el = $('[data-gi95="도전|' + i + '"]', D_); if (el) el.value = v; }); if (p.net) p.net.forEach((v, i) => { const el = $('[data-gi95="순수주|' + i + '"]', D_); if (el) el.value = v; });
    const sum = Object.keys(p.t).reduce((a, c) => a + p.t[c].reduce((x, y) => x + y, 0), 0); m.innerHTML = '채널 ' + p.n + '/8줄' + (p.c ? ' · 도전' : '') + (p.net ? ' · 순수주' : '') + ' 읽음 → 목표 합계 <b>' + f0(sum) + '만</b> (시트 목표 합계와 같은지 확인하세요)' + (p.n < 8 ? ' · <b style="color:#B42318">빠진 채널: ' + CH.filter(c => !p.t[c]).join(', ') + '</b>' : ''); });
  $('#gx95').onclick = () => D_.classList.remove('on');
  $('#gv95').onclick = async () => { const read = c => MS.map((m, i) => { const v = String(($('[data-gi95="' + c + '|' + i + '"]', D_) || {}).value || '').replace(/,/g, ''); return v === '' ? 0 : Math.round(+v); });
    const n = { t: {}, c: read('도전'), net: read('순수주'), src: $('#gs95').value.trim() }; CH.forEach(c => { n.t[c] = read(c); });
    const bad = CH.concat(['도전', '순수주']).some(c => read(c).some(v => !isFinite(v) || v < 0)); if (bad) { $('#ge95').textContent = '숫자만 넣어 주세요 (만원).'; return; }
    if (!CH.every(c => n.t[c].some(v => v > 0))) { if (!confirm('목표가 0인 채널이 있어요. 그래도 저장할까요?')) return; }
    const sum = CH.reduce((a, c) => a + n.t[c].reduce((x, y) => x + y, 0), 0); $('#ge95').textContent = '저장 중…'; $('#gv95').disabled = true;
    try { await t.save('goals' + Y, () => ({ next: nGoal(n), lines: ['2027 목표 저장 · 합계 ' + f0(sum) + '만'] }), { n: nGoal, x: { kind: 'goals' } }); D_.classList.remove('on'); toast('2027 목표를 저장했어요 · 합계 ' + f0(sum) + '만'); }
    catch (e) { $('#gv95').disabled = false; $('#ge95').textContent = t.errTxt ? t.errTxt(e) : '저장 실패'; } };
}

// ---------- ② 2026 결산 ----------
const YR = { ret: null, retErr: '', top: null, topErr: '', busy: false };
function jsonAfter(s, key) { const i = s.indexOf(key); if (i < 0) return null; let j = i + key.length, d = 0, q = 0, esc = 0; const st = j;
  for (; j < s.length; j++) { const ch = s[j]; if (q) { if (esc) esc = 0; else if (ch === '\\') esc = 1; else if (ch === '"') q = 0; continue; } if (ch === '"') q = 1; else if (ch === '{' || ch === '[') d++; else if (ch === '}' || ch === ']') { d--; if (!d) return JSON.parse(s.slice(st, j + 1)); } } return null; }
function loadYear() { if (YR.busy || (YR.ret && YR.top)) return; YR.busy = true; const q = '?v=' + Date.now();
  const r1 = fetch('returns.html' + q).then(r => r.text()).then(s => { const RD = jsonAfter(s, 'const RD='); if (!RD) throw new Error('반품 자료 형식이 바뀌었어요'); const by = {};
    Object.keys(RD).forEach(p => { const c = chOf(p), bm = RD[p].byMonth || {}; Object.keys(bm).forEach(mo => { if (mo.slice(0, 4) !== String(PY)) return; const x = bm[mo].period || {}; const v = man(x.estAmt != null ? x.estAmt : x.amt); by[c] = by[c] || Array(12).fill(0); by[c][+mo.slice(5, 7) - 1] += v; }); });
    YR.ret = by; }).catch(e => { YR.retErr = e.message || '반품 자료를 못 불러왔어요'; YR.ret = {}; });
  const lc = u => fetch(u + q).then(r => { if (!r.ok) throw 0; return r.json(); });
  const r2 = lc('colors.json').then(d => (d.hist && d.hist.file ? lc(d.hist.file).then(h => [d, h]).catch(() => [d]) : [d])).then(L => { const P = {};
    L.forEach(d => Object.keys(d.byPlat || {}).forEach(pl => { const cs = (d.byPlat[pl] || {}).colors || {}; Object.keys(cs).forEach(n => { const o = P[n] = P[n] || { q: 0, a: 0, ch: {} }; Object.keys(cs[n]).forEach(c => { const v = cs[n][c] || [0, 0]; o.q += v[0] || 0; o.a += v[1] || 0; o.ch[pl] = (o.ch[pl] || 0) + (v[1] || 0); }); }); }));
    YR.top = Object.keys(P).map(n => ({ n, ...P[n] })).sort((a, b) => b.a - a.a).slice(0, 20); YR.topHist = L.length > 1; }).catch(() => { YR.topErr = '상품 자료를 못 불러왔어요'; YR.top = []; });
  Promise.all([r1, r2]).then(() => { YR.busy = false; paint(); }); }
function yearView() {
  const A = MS.map(m => act(PY, m)), tot = A.reduce((a, r) => a + (r ? r.tot : 0), 0), chs = {}; CH.forEach(c => { chs[c] = A.reduce((a, r) => a + (r ? r.by[c] || 0 : 0), 0); });
  const S = X.DATA && X.DATA.S, les = S ? Object.keys(S).filter(k => k.slice(0, 4) === String(PY)).reduce((a, k) => a + Object.keys(S[k].byPlat || {}).reduce((x, p) => x + man(S[k].byPlat[p].periodAmt), 0), 0) : 0;
  const R = YR.ret, rCh = c => R && R[c] ? R[c].reduce((a, b) => a + b, 0) : null, rTot = R ? CH.reduce((a, c) => a + (rCh(c) || 0), 0) : null;
  const best = A.map((r, i) => [i + 1, r ? r.tot : 0]).sort((a, b) => b[1] - a[1]), h1 = A.slice(0, 6).reduce((a, r) => a + (r ? r.tot : 0), 0);
  const k = (l, v, s, cls) => '<div class="k95' + (cls ? ' ' + cls : '') + '"><span>' + l + '</span><b>' + v + '</b>' + (s ? '<em>' + s + '</em>' : '') + '</div>';
  let h = '<div class="kg95">' + k(PY + ' 매출 (로브로브)', eok(tot), E(lastDay()) + '까지 · 상반기 ' + eok(h1) + ' / 하반기 ' + eok(tot - h1), 'dk')
    + k('반품', R ? eok(rTot) : '…', R ? '반품률 ' + (tot ? (rTot / tot * 100).toFixed(1) : '—') + '% (실결제 환산)' : '불러오는 중')
    + k('순수주', R ? eok(tot - rTot) : '…', '매출 − 반품') + k('가장 큰 달', best[0][0] + '월', f0(best[0][1]) + '만 · 다음 ' + best[1][0] + '월 ' + f0(best[1][1]) + '만')
    + k('레세터', eok(les), '10~12월 · 무신사') + '</div>';
  // 월별 막대 (채널 색 쌓기)
  const mx = Math.max(...A.map(r => r ? r.tot : 0), 1), W = 760, Hh = 230, bw = 40, gap = (W - 40 - bw * 12) / 11;
  let svg = '<svg viewBox="0 0 ' + W + ' ' + (Hh + 46) + '" class="ch95" role="img" aria-label="2026년 월별 매출, 채널별로 쌓은 막대">';
  A.forEach((r, i) => { const x = 20 + i * (bw + gap); let y = Hh; if (r) CH.forEach(c => { const v = r.by[c] || 0; if (!v) return; const hh = v / mx * (Hh - 24); y -= hh; svg += '<rect x="' + x + '" y="' + y.toFixed(1) + '" width="' + bw + '" height="' + Math.max(hh, .5).toFixed(1) + '" fill="' + (COL[c] || '#999') + '"><title>' + (i + 1) + '월 ' + c + ' ' + f0(v) + '만</title></rect>'; });
    svg += '<text x="' + (x + bw / 2) + '" y="' + (y - 6).toFixed(1) + '" class="v">' + (r ? (r.tot / 1e4).toFixed(1) : '') + '</text><text x="' + (x + bw / 2) + '" y="' + (Hh + 18) + '" class="m">' + (i + 1) + '월</text>'; });
  svg += '</svg><div class="lg95">' + CH.map(c => '<span><i style="background:' + (COL[c] || '#999') + '"></i>' + E(c) + '</span>').join('') + '<span class="muted">막대 위 숫자 = 억</span></div>';
  h += '<div class="c"><div class="ch"><h2>월별 매출</h2><span class="sm muted">채널 색으로 쌓음 · 막대에 올리면 금액</span></div>' + svg + '</div>';
  // 채널표
  const g27 = has() ? c => G.doc.t[c].reduce((a, b) => a + b, 0) : null;
  h += '<div class="c"><div class="ch"><h2>채널별</h2>' + (YR.retErr ? '<span class="sm" style="color:#B42318">' + E(YR.retErr) + '</span>' : '') + '</div><div class="tblw"><table class="dense t95"><tr><th>채널</th><th>매출</th><th>비중</th><th>반품</th><th>반품률</th><th>순수주</th>' + (g27 ? '<th>2027 목표</th><th>증감</th>' : '') + '</tr>'
    + CH.slice().sort((a, b) => chs[b] - chs[a]).map(c => { const r = rCh(c); return '<tr><td><i class="dot95" style="background:' + (COL[c] || '#999') + '"></i>' + E(c) + '</td><td>' + f0(chs[c]) + '</td><td>' + (tot ? (chs[c] / tot * 100).toFixed(1) + '%' : '—') + '</td><td>' + (R ? f0(r || 0) : '…') + '</td><td>' + (R && chs[c] ? ((r || 0) / chs[c] * 100).toFixed(1) + '%' : '—') + '</td><td>' + (R ? f0(chs[c] - (r || 0)) : '…') + '</td>' + (g27 ? '<td>' + f0(g27(c)) + '</td><td>' + sgn(chs[c] ? g27(c) / chs[c] - 1 : null) + '</td>' : '') + '</tr>'; }).join('')
    + '<tr class="sum95"><td>합계</td><td>' + f0(tot) + '</td><td>100%</td><td>' + (R ? f0(rTot) : '…') + '</td><td>' + (R && tot ? (rTot / tot * 100).toFixed(1) + '%' : '—') + '</td><td>' + (R ? f0(tot - rTot) : '…') + '</td>' + (g27 ? '<td>' + f0(tYear()) + '</td><td>' + sgn(tYear() / tot - 1) + '</td>' : '') + '</tr></table></div>'
    + '<div class="sm muted" style="margin-top:8px">반품 = 반품 완료일 기준, 쿠폰 전 금액이던 판매처는 실결제로 환산한 값. 12월 주문의 반품은 1월에 더 들어와요. 지그재그는 8월, 29CM·무신사는 10~11월부터 본격 운영.</div></div>';
  // 월 × 채널
  h += '<div class="c"><div class="ch"><h2>월 × 채널</h2></div><div class="tblw"><table class="dense t95 mx95"><tr><th>채널</th>' + MS.map(m => '<th>' + m + '월</th>').join('') + '<th>합계</th></tr>'
    + CH.map(c => '<tr><td><i class="dot95" style="background:' + (COL[c] || '#999') + '"></i>' + E(c) + '</td>' + A.map(r => '<td>' + (r && r.by[c] ? f0(r.by[c]) : '<span class="muted">·</span>') + '</td>').join('') + '<td><b>' + f0(chs[c]) + '</b></td></tr>').join('')
    + '<tr class="sum95"><td>합계</td>' + A.map(r => '<td>' + f0(r ? r.tot : 0) + '</td>').join('') + '<td>' + f0(tot) + '</td></tr></table></div></div>';
  // 상품 TOP
  const TP = YR.top;
  h += '<div class="c"><div class="ch"><h2>많이 팔린 상품 TOP 20</h2><span class="sm muted">' + (TP && YR.topHist ? '1~12월' : '8~12월') + ' · 네이버 제외 (컬러·사이즈 자료 기준)</span></div>'
    + (!TP ? '<div class="empty50">불러오는 중…</div>' : !TP.length ? '<div class="empty50">' + E(YR.topErr || '자료 없음') + '</div>' : '<div class="tblw"><table class="dense t95"><tr><th>#</th><th>상품</th><th>매출</th><th>장수</th><th>주 채널</th></tr>'
      + TP.map((p, i) => { const top = Object.keys(p.ch).sort((a, b) => p.ch[b] - p.ch[a]).slice(0, 2).map(c => E(c) + ' ' + Math.round(p.ch[c] / p.a * 100) + '%').join(' · ');
        return '<tr><td class="muted">' + (i + 1) + '</td><td><a href="#" data-prod="' + E(p.n) + '">' + E(p.n) + '</a></td><td>' + f0(man(p.a)) + '</td><td>' + f0(p.q) + '</td><td class="sm">' + top + '</td></tr>'; }).join('') + '</table></div>') + '</div>';
  // 행사
  const PL = (X.PROMO || []).filter(p => String(p.a || '').slice(0, 4) === String(PY) && p.br !== '레세터').map(p => ({ p, r: X.pres ? X.pres(p) : null })).filter(x => x.r && x.r.amt > 0).sort((a, b) => b.r.amt - a.r.amt);
  if (PL.length) h += '<div class="c"><div class="ch"><h2>행사 실적 TOP ' + Math.min(15, PL.length) + '</h2><span class="sm muted">그룹웨어에 올린 2026년 행사 ' + PL.length + '개 · 행사 기간 그 채널 매출 (레세터 제외)</span></div><div class="tblw"><table class="dense t95"><tr><th>행사</th><th>채널</th><th>기간</th><th>매출</th><th>목표</th><th>달성</th></tr>'
    + PL.slice(0, 15).map(x => '<tr><td><a href="#" data-op95="' + E(x.p.id) + '">' + E(X.ptit ? X.ptit(x.p) : x.p.t) + '</a></td><td class="sm"><i class="dot95" style="background:' + (COL[chOf(x.p.ch)] || '#999') + '"></i>' + E(x.p.ch || '') + '</td><td class="sm">' + E((X.md ? X.md(x.p.a) : x.p.a) + '–' + (X.md ? X.md(x.p.b) : x.p.b)) + (x.r.full ? '' : ' (진행 중)') + '</td><td>' + f0(man(x.r.amt)) + '</td><td class="muted">' + (x.p.goal ? f0(man(x.p.goal)) : '—') + '</td><td>' + (x.p.goal ? pctS(pct(x.r.amt, x.p.goal)) : '—') + '</td></tr>').join('') + '</table></div></div>';
  h += '<div class="sm muted" style="margin:6px 2px 0">빠진 것: 2025년은 W컨셉 말고는 전 채널 자료가 없어 작년 대비는 안 넣었어요 · 네이버 1월은 판매 없음 · 1~7월은 직원 구매·체험단이 섞여 있어요.</div>';
  return h;
}
document.addEventListener('click', e => { const b = e.target.closest('[data-op95]'); if (b) { e.preventDefault(); if (X.openPromo) X.openPromo(b.dataset.op95); } });

// ---------- 홈 맨 위 '나한테 온 것'에 이번 달 진도 ----------
window.PBTOPX = window.PBTOPX || [];
window.PBTOPX.push(() => { if (!has()) return []; const LD = lastDay(); if (+LD.slice(0, 4) !== Y) return []; const m = +LD.slice(5, 7), d = +LD.slice(8, 10), a = act(Y, m), t = tMonth(m - 1); if (!a || !t) return [];
  const p = pct(a.tot, t), fc = pct(a.tot / d * dim(Y, m), t); return [['go', 'goal', m + '월 목표', p + '% · 예상 ' + fc + '%', fc < 100 ? 1 : 0, '실적 ' + f0(a.tot) + '만 / 목표 ' + f0(t) + '만 · ' + LD + '까지']]; });

css('css95', '.kg95{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:10px;margin-bottom:14px}.k95{background:var(--card,#fff);border-radius:18px;padding:14px 16px;border:1px solid var(--line,rgba(17,17,17,.06))}.k95 span{display:block;font-size:11.5px;color:var(--ink2)}.k95 b{display:block;font-size:26px;font-weight:300;letter-spacing:-.03em;margin:2px 0}.k95 em{display:block;font-style:normal;font-size:11.5px;color:var(--ink2);line-height:1.4}.k95.dk{background:#111;color:#fff;border-color:#111}.k95.dk span,.k95.dk em{color:rgba(255,255,255,.62)}.k95.bad b{color:#D92D20}.k95.ok b{color:#067647}html.dark .k95.dk{background:#f4f4f2;color:#111}html.dark .k95.dk span,html.dark .k95.dk em{color:rgba(17,17,17,.6)}'
  + '.t95 td,.t95 th{text-align:right;white-space:nowrap}.t95 td:first-child,.t95 th:first-child{text-align:left}.t95 tr.sum95 td{font-weight:700;border-top:1.5px solid var(--ink,#111)}.t95 tr.cur95 td{background:rgba(37,99,235,.06)}.t95 .lo95{color:#D92D20;font-weight:600}.dot95{display:inline-block;width:8px;height:8px;border-radius:50%;margin-right:7px;vertical-align:1px}.bar95{width:150px;min-width:110px}.bar95h{width:150px}'
  + '.b95{position:relative;display:block;height:8px;border-radius:4px;background:var(--card-2,rgba(17,17,17,.07));overflow:visible}.b95 i{position:absolute;left:0;top:0;bottom:0;border-radius:4px;background:#111}.b95 i.ok{background:#067647}.b95 i.lo{background:#D92D20}.b95 u{position:absolute;top:-3px;bottom:-3px;width:2px;background:var(--ink2,#888);border-radius:1px}html.dark .b95 i{background:#f4f4f2}'
  + '.ch95{width:100%;height:auto;display:block}.ch95 .v{font-size:11px;text-anchor:middle;fill:var(--ink,#111);font-weight:600}.ch95 .m{font-size:11px;text-anchor:middle;fill:var(--ink2,#777)}.lg95{display:flex;flex-wrap:wrap;gap:6px 14px;font-size:12px;margin-top:6px}.lg95 i{display:inline-block;width:9px;height:9px;border-radius:2px;margin-right:5px;vertical-align:-1px}.mx95 td,.mx95 th{font-size:12px;padding-left:6px;padding-right:6px}'
  + '.gi95 input{width:74px;font:inherit;font-size:12px;padding:4px 6px;text-align:right;border:1px solid var(--line-2,rgba(17,17,17,.15));border-radius:8px;background:var(--card,#fff);color:inherit}.gi95 td:first-child{white-space:nowrap;font-weight:600;font-size:12px}.drawer.wide95{width:min(1100px,96vw)}'
  + '@media(max-width:900px){.kg95{grid-template-columns:repeat(2,minmax(0,1fr))}.k95.dk{grid-column:1/-1}.bar95,.bar95h{display:none}}');
})();
