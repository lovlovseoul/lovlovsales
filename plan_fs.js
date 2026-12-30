// v96 (12/30 국주 "그룹웨어 보는 직원들은 다 볼 수 있게 하면 됨") — 2027 연간 일정 한꺼번에 넣기
// 연간 파이프라인 시트에서 복사해 붙여 넣으면
//  · '행사 일정' 탭 → 프로모션 캘린더 행사 (promos, 지금 행사 추가와 같은 저장 — MD팀·관리자)
//  · '발매 계획' 탭 → 캘린더·일정의 '발매' 일정 (cal)
// 일정은 저장소(공개)에 안 두고 Firestore에만 → 그룹웨어에 로그인한 직원만 봄 (지그재그 일정 외부 공유 금지)
(function () {
'use strict';
const X = window.PBX; if (!X) return;
const F = () => window.PBFS, T = () => X.pfs;
const E = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const $ = (s, r) => (r || document).querySelector(s), $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
const can = () => { const t = T(); return !!(t && t.can && t.can()); };
const toast = s => { const t = T(); if (t && t.toast) t.toast(s); };
const DAY = /^\d{4}-\d{2}-\d{2}$/, md = s => s ? (+s.slice(5, 7)) + '/' + (+s.slice(8, 10)) : '';
const Y0 = 2027;
// 날짜: 2027-01-04 · 2027. 1. 4. · 2027/1/4 · 1/4 · 1월 4일
function day(s) { s = String(s || '').trim(); let m;
  if ((m = s.match(/^(\d{4})\s*[-./년]\s*(\d{1,2})\s*[-./월]\s*(\d{1,2})/))) return m[1] + '-' + m[2].padStart(2, '0') + '-' + m[3].padStart(2, '0');
  if ((m = s.match(/^(\d{1,2})\s*[./월]\s*(\d{1,2})/))) return Y0 + '-' + m[1].padStart(2, '0') + '-' + m[2].padStart(2, '0');
  const n = +s; if (n > 40000 && n < 60000) { const d = new Date(Date.UTC(1899, 11, 30) + n * 864e5); return d.toISOString().slice(0, 10); }   // 엑셀 날짜 숫자
  return ''; }
const CHS = () => Object.keys(X.PCH || {});
const chNorm = s => { const k = String(s || '').replace(/\s/g, '').toLowerCase(); return CHS().find(c => c.replace(/\s/g, '').toLowerCase() === k) || ''; };
const grams = s => { s = String(s || '').replace(/[\s()·\[\]&+/]/g, ''); const g = new Set(); for (let i = 0; i < s.length - 1; i++) g.add(s.slice(i, i + 2)); return g; };
const sim = (a, b) => { const A = grams(a), B = grams(b); if (!A.size || !B.size) return 0; let n = 0; A.forEach(x => { if (B.has(x)) n++; }); return 2 * n / (A.size + B.size); };

// ---------- 읽기 ----------
function parse(txt) {
  const L = String(txt || '').split(/\r?\n/).map(l => l.split('\t').map(s => s.trim())), ev = [], rel = [], skip = [];
  let mode = '';
  L.forEach((c, i) => { if (!c.some(x => x)) return; const h = c.join('|');
    if (/^플랫폼\|행사/.test(h)) { mode = 'ev'; return; } if (/^발매\|유형/.test(h)) { mode = 'rel'; return; }
    if (c.filter(x => x).length === 1 && !chNorm(c[0])) return;   // 구역 제목 줄 ('29CM 단독 · 겨울 · 캡슐')
    const ch = chNorm(c[0]);
    if (ch && (mode === 'ev' || !mode)) { const a = day(c[2]), b = day(c[3]); if (!c[1] || !a || !b || b < a) { skip.push(i + 1); return; } ev.push({ ch, t: c[1], a, b, g: (c[4] || '').toUpperCase().replace(/[^SABC]/g, ''), cf: c[5] || '', memo: c[6] || '' }); return; }
    if (mode === 'rel') { const w = day(c[2]), o = day(c[12]); if (!c[0] || !w) { if (!/^※/.test(c[0]) && c[0]) skip.push(i + 1); return; } rel.push({ t: c[0].replace(/\s*\(\d.*?\)\s*$/, ''), k: c[1] || '', w, o: o && o !== w ? o : '', same: o === w, why: c[11] || '', ev: c[3] || '' }); return; }
    if (c[0] && !/^※/.test(c[0])) skip.push(i + 1); });
  return { ev, rel, skip };
}
// 이미 있는 행사·일정과 겹치는지
function dupEv(e) { const P = X.ALLP || X.PROMO || []; return P.find(p => p.ch === e.ch && p.a <= e.b && p.b >= e.a && (p.a === e.a || sim(p.t, e.t) >= 0.5)) || null; }
function dupRel(t, d) { const C = window.PBCAL && window.PBCAL.list ? window.PBCAL.list() : []; return (C || []).find(x => x.cat === 'launch' && x.d === d && sim(x.t, t) >= 0.4) || null; }
const tbdOf = e => !!(e.cf && e.cf !== '확정') && typOf(e) !== 'clr';   // 클리어런스에 TBD를 켜면 날짜 대신 'N월 중'으로 보여서 뺌
const typOf = e => e.g === 'S' ? 'big' : /클리어런스|시즌오프/.test(e.t) ? 'clr' : /단독/.test(e.t) ? 'excl' : 'gen';
const TYPN = { big: '대형', clr: '클리어런스', excl: '단독전', gen: '기획전' };
function relRows(R) { const out = []; R.forEach(r => {
  out.push({ t: r.t + (r.same ? ' 발매 (전 플랫폼)' : r.k === '단독' ? ' 발매 (29CM)' : ' 발매 (W컨셉)'), d: r.w, note: r });
  if (r.o) out.push({ t: r.t + ' 오픈 (나머지 플랫폼)', d: r.o, note: r }); }); return out; }

// ---------- 화면 ----------
function form() {
  const t = T(); if (!t || !t.dr_) return;
  const D = t.dr_('2027 연간 일정 넣기', '연간 파이프라인 시트에서 복사해 붙여 넣으면, 있는 일정과 겹치는 건 빼고 한꺼번에 넣어요', null, true);
  D.querySelector('.bd').innerHTML = '<label>시트에서 복사해 붙여넣기</label><textarea id="pl96" rows="5" placeholder="① \'행사 일정\' 탭 A4:G65 (머리줄 \'플랫폼 · 행사 · 시작 …\'부터)\n② \'발매 계획\' 탭 A4:M15 (머리줄 \'발매 · 유형 · W컨셉 발매일 …\'부터)\n둘 다 한 칸에 이어서 붙여 넣어도 돼요"></textarea>'
    + '<div class="sm muted" style="margin:6px 0 2px">행사 → 프로모션 캘린더 (등급 S는 \'대형\', 클리어런스·시즌오프는 \'클리어런스\', 나머지는 \'기획전\'. 확정이 아니면 TBD 표시) · 발매 → 캘린더·일정의 \'발매\'. 그룹웨어에 로그인한 직원만 봐요.</div>'
    + '<div id="pv96"></div><div class="err" id="pe96" role="alert"></div><div class="row50"><button type="button" class="btn pri" id="ps96" disabled>넣기</button><button type="button" class="btn" id="px96">닫기</button></div>';
  let P = null;
  const draw = () => { P = parse($('#pl96', D).value); const pv = $('#pv96', D);
    if (!P.ev.length && !P.rel.length) { pv.innerHTML = $('#pl96', D).value.trim() ? '<div class="hint52">읽을 줄이 없어요. 시트에서 머리줄(플랫폼 · 행사 · 시작 … 또는 발매 · 유형 …)부터 같이 복사해 주세요.</div>' : ''; $('#ps96', D).disabled = true; return; }
    const RR = relRows(P.rel);
    let h = '';
    if (P.ev.length) h += '<h4 class="h96">행사 ' + P.ev.length + '개 → 프로모션 캘린더</h4><div class="tblw" style="max-height:38vh"><table class="dense t96"><tr><th><input type="checkbox" data-all96="ev" checked aria-label="행사 전부"></th><th>채널</th><th>행사</th><th>기간</th><th>등급</th><th>확정도</th><th>넣을 때</th></tr>'
      + P.ev.map((e, i) => { const d = dupEv(e); return '<tr' + (d ? ' class="dp96"' : '') + '><td><input type="checkbox" data-ev96="' + i + '"' + (d ? '' : ' checked') + '></td><td class="nw">' + E(e.ch) + '</td><td>' + E(e.t) + (e.memo ? '<div class="sm muted">' + E(e.memo) + '</div>' : '') + '</td><td class="nw">' + md(e.a) + '–' + md(e.b) + '</td><td>' + E(e.g || '') + '</td><td class="sm">' + E(e.cf) + '</td><td class="sm">' + (d ? '<b>이미 있음</b> · ' + E(X.ptit ? X.ptit(d) : d.t) + ' (' + md(d.a) + '–' + md(d.b) + ')' : TYPN[typOf(e)] + (tbdOf(e) ? ' · TBD 표시' : '')) + '</td></tr>'; }).join('') + '</table></div>';
    if (RR.length) h += '<h4 class="h96">발매 ' + RR.length + '개 → 캘린더·일정</h4><div class="tblw" style="max-height:30vh"><table class="dense t96"><tr><th><input type="checkbox" data-all96="rel" checked aria-label="발매 전부"></th><th>날짜</th><th>일정</th><th>넣을 때</th></tr>'
      + RR.map((r, i) => { const d = dupRel(r.t, r.d); return '<tr' + (d ? ' class="dp96"' : '') + '><td><input type="checkbox" data-rl96="' + i + '"' + (d ? '' : ' checked') + '></td><td class="nw">' + md(r.d) + '</td><td>' + E(r.t) + (r.note.ev ? '<div class="sm muted">노리는 행사: ' + E(r.note.ev) + '</div>' : '') + '</td><td class="sm">' + (d ? '<b>이미 있음</b>' : '발매(안)') + '</td></tr>'; }).join('') + '</table></div>';
    if (P.skip.length) h += '<div class="sm muted" style="margin-top:6px">못 읽어서 건너뛴 줄: ' + P.skip.slice(0, 12).join(', ') + '번째' + (P.skip.length > 12 ? ' 외 ' + (P.skip.length - 12) : '') + '</div>';
    pv.innerHTML = h; cnt(); };
  const cnt = () => { const n = $$('[data-ev96]:checked,[data-rl96]:checked', D).length; const b = $('#ps96', D); b.disabled = !n; b.textContent = n ? n + '개 넣기' : '넣기'; };
  $('#pl96', D).addEventListener('input', draw);
  D.addEventListener('change', e => { const a = e.target.closest('[data-all96]'); if (a) $$(a.dataset.all96 === 'ev' ? '[data-ev96]' : '[data-rl96]', D).forEach(x => { x.checked = a.checked; }); cnt(); });
  $('#px96', D).onclick = () => D.classList.remove('on');
  $('#ps96', D).onclick = async () => {
    const evs = $$('[data-ev96]:checked', D).map(x => P.ev[+x.dataset.ev96]), RR = relRows(P.rel), rels = $$('[data-rl96]:checked', D).map(x => RR[+x.dataset.rl96]);
    const b = $('#ps96', D), er = $('#pe96', D); b.disabled = true; let ok = 0, bad = [];
    for (let i = 0; i < evs.length; i++) { const e = evs[i]; er.textContent = '행사 넣는 중… ' + (i + 1) + '/' + evs.length; const id = 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
      const note = ['2027 연간 계획에서 넣음', e.g ? '등급 ' + e.g : '', e.cf ? '확정도: ' + e.cf : '', e.memo].filter(Boolean).join(' · ');
      const nx = { br: '로브로브', ch: e.ch, t: e.t, typ: typOf(e), a: e.a, ta: '', b: e.b, tb: '', tbd: tbdOf(e), note };
      try { await T().save(id, () => ({ next: nx, lines: ['행사 추가 (연간 일정 넣기) — ' + e.ch + ' ' + e.t + ' · ' + md(e.a) + '–' + md(e.b)] })); ok++; } catch (x) { bad.push(e.ch + ' ' + e.t); } }
    const f = F(), u = f && f.ST && f.ST.user;
    for (let i = 0; i < rels.length; i++) { const r = rels[i]; er.textContent = '발매 넣는 중… ' + (i + 1) + '/' + rels.length;
      try { const me = { uid: u.uid, name: f.nameOf(u), email: f.myEmail() }, n = r.note;
        await f.fs.setDoc(f.fs.doc(f.fs.collection(f.db, 'cal')), { cat: 'launch', sub: '', t: r.t.slice(0, 120), d: r.d, e: r.d, tm: '', who: [], note: ['2027 연간 계획 발매(안) — 확정되면 고쳐 주세요', n.k ? '유형: ' + n.k : '', n.ev ? '노리는 행사: ' + n.ev : '', n.why].filter(Boolean).join(' · ').slice(0, 1000), upd: me, updatedAt: f.fs.serverTimestamp(), by: me, createdAt: f.fs.serverTimestamp() }); ok++; }
      catch (x) { bad.push(r.t + ' (' + (x.code || x.message) + ')'); } }
    er.textContent = bad.length ? '못 넣은 것 ' + bad.length + '개: ' + bad.slice(0, 5).join(', ') : '';
    toast(ok + '개 넣었어요' + (bad.length ? ' · ' + bad.length + '개 실패' : '')); if (!bad.length) D.classList.remove('on'); else b.disabled = false; };
}

// 프로모션 캘린더 위 버튼 (MD팀·관리자)
const wrap = () => { if (!X.R.promo || X.R.promo._p96) return; const r0 = X.R.promo; X.R.promo = function () { let h = r0.apply(this, arguments); if (can()) h = h.replace('<button type="button" class="btn pri" data-new52>', '<button type="button" class="btn" data-pl96>2027 일정 넣기</button><button type="button" class="btn pri" data-new52>'); return h; }; X.R.promo._p96 = 1; X.R.promo_c = X.R.promo; };
wrap(); const tw = setInterval(() => { wrap(); if (X.R.promo && X.R.promo._p96) clearInterval(tw); }, 300);
document.addEventListener('click', e => { if (e.target.closest('[data-pl96]')) form(); });
window.PBPLAN = { parse, form };
const st = document.createElement('style'); st.textContent = '.h96{font-size:13px;font-weight:600;margin:14px 0 6px}.t96 td,.t96 th{vertical-align:top}.t96 tr.dp96 td{opacity:.55}.t96 .nw{white-space:nowrap}'; document.head.appendChild(st);
})();
