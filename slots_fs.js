// 상품별 특가(플랫폼 기획전·지면의 상품 구좌) 일정 — v54, 12/16 국주. 행사와 별개 항목, 상품·컬러 단위, 다른 플랫폼 단독전과 겹치면 참고 표시(경보 아님).
// 저장: promos/{s…} 에 kind:'slot' (규칙 v52 그대로 씀). 행사 문서의 a·b 대신 s0·e0 을 써서 행사 목록 조회(orderBy b)에는 안 걸림.
(function () {
'use strict';
const X = window.PBX, T = X && X.pfs; if (!T) return;
const { F, $, E, J, tx, num, DT, put, can, staff, when, stamp, tms, me, save, errTxt, Conf, match, names, dlist, dr_, opts, toast, readFile, cellN, str, hk, off, finOf, drawLog, apply, BRS, CHS, ID, xl } = T;
const Q = { docs: {}, raw: {}, on: true, done: false }; let un = null;
try { Q.on = localStorage.getItem('pbSlotOn') !== '0'; } catch (e) {}

function nRow(r) { const o = { n: tx(r.n, 120), c: tx(r.c, 60) }; put(o, 'dc', num(r.dc)); if (r.code) o.code = tx(r.code, 40); if (r.p) o.p = tx(r.p, 80); return o; }
function nSlot(d) { return { br: d.br === '레세터' ? '레세터' : '로브로브', ch: tx(d.ch, 30), t: tx(d.t, 80), s0: DT.test(d.s0) ? d.s0 : '', e0: DT.test(d.e0) ? d.e0 : '', rows: (Array.isArray(d.rows) ? d.rows : []).map(nRow).filter(r => r.n), note: tx(d.note, 800), del: !!d.del }; }
const K = { n: nSlot, x: { kind: 'slot' } };
const D = s => new Date(s), nowD = () => new Date();
const st = g => D(g.e0) <= nowD() ? 'done' : D(g.s0) <= nowD() ? 'run' : 'wait';
const dm = s => X.md(s.slice(0, 10)) + '(' + '일월화수목금토'[D(s).getDay()] + ') ' + s.slice(11);
const per = g => dm(g.s0) + ' – ' + dm(g.e0);
const list = () => Object.keys(Q.docs).map(id => ({ id, ...Q.docs[id], u: Q.raw[id] })).filter(g => !g.del).sort((a, b) => a.s0 < b.s0 ? -1 : a.s0 > b.s0 ? 1 : a.ch < b.ch ? -1 : 1);

function listen() {
  if (un) { un(); un = null; } Q.docs = {}; Q.raw = {}; if (!staff()) return apply();
  const { fs, db } = F;
  un = fs.onSnapshot(fs.query(fs.collection(db, 'promos'), fs.orderBy('e0', 'desc'), fs.limit(200)), s => {
    const m = {}, raw = {}; s.docs.forEach(d => { const v = d.data(); if (!ID.test(d.id) || v.kind !== 'slot') return; const n = nSlot(v); if (!n.s0 || !n.e0 || !n.ch) return; m[d.id] = n; raw[d.id] = { n: tx(v.upd && v.upd.name || '?', 40), t: tms(v.updatedAt) }; });
    Q.docs = m; Q.raw = raw; apply();
  }, () => {});                                            // 규칙 문제는 행사 쪽 안내에 같이 뜸
}

// ---------- 컬러 · 겹침
const ck = s => String(s || '').toUpperCase().replace(/GRAY/g, 'GREY').replace(/[^A-Z가-힣0-9]/g, '');
function colors(n) { const p = X.DATA.stock && X.DATA.stock.P && X.DATA.stock.P[n]; return p ? [...new Set((p.o || []).map(o => o.c).filter(Boolean))] : []; }
function colOf(n, c) { if (!c) return ''; const k = ck(c), L = colors(n); return L.find(x => ck(x) === k) || null; }      // null = 재고에 없는 컬러
const evS = p => D(p.a + 'T' + (p.ta || '00:00')), evE = p => D(p.b + 'T' + (p.tb || '23:59'));
const tov = (g, p) => D(g.s0) < evE(p) && evS(p) < D(g.e0);
// 특가 한 줄 ↔ 단독전: 세일리스트가 있으면 그 상품·컬러만, 없으면 전 상품 대상으로 봄. 세일리스트 칸이 컬러가 아니면(단품·2PACK) 전 컬러
function hit(r, p) {
  const S = p.sale && p.sale.rows; if (!S || !S.length) return { all: 1 };
  const k = X.nz(r.n), m = S.filter(x => { if (X.nz(x.n) !== k) return false; if (!r.c || !x.c) return true; const L = colors(r.n), cs = L.filter(c => ck(x.c).includes(ck(c))); return !cs.length || cs.some(c => ck(c) === ck(r.c)); });
  return m.length ? { rows: m } : null;
}
function ovOf(g) { return (X.ALLP || X.PROMO).filter(p => X.ptyp(p) === 'excl' && (p.br || '로브로브') === g.br && p.ch !== g.ch && tov(g, p)).map(p => ({ p, hits: g.rows.map(r => hit(r, p)) })).map(o => ({ ...o, n: o.hits.filter(Boolean).length })).filter(o => o.n); }
const ovRows = g => { const O = ovOf(g); return g.rows.filter((r, i) => O.some(o => o.hits[i])).length; };
const evOff = h => { if (!h || !h.rows) return ''; const a = h.rows.map(r => off(finOf(r), r.reg)).filter(v => v != null); if (!a.length) return ''; const lo = Math.min(...a), hi = Math.max(...a); return lo === hi ? lo + '%' : lo + '~' + hi + '%'; };

// ---------- 화면: 타임라인 줄 · 카드 · 단독전 상세
const PV = { br: g => g.br, ch: g => g.ch, st };
const show = (g, PF) => ['br', 'ch', 'st'].every(k => !PF[k].length || PF[k].includes(PV[k](g)));
X.slots = {
  K: id => Q.docs[id] ? K : null, sig: () => J([Q.docs, Q.raw, Q.on]), list,
  recent: () => Object.keys(Q.docs).map(id => ({ id, slot: 1, u: Q.raw[id], d: { ...Q.docs[id], t: '상품 특가' + (Q.docs[id].t ? ' · ' + Q.docs[id].t : '') + ' ' + X.md(Q.docs[id].s0.slice(0, 10)) + '~' + X.md(Q.docs[id].e0.slice(0, 10)) } })),
  tl(a, b, PF) { PFc = PF; if (!Q.on) return []; return list().filter(g => g.s0.slice(0, 10) <= b && g.e0.slice(0, 10) >= a && show(g, PF)).map(g => { const o = ovRows(g); return { id: g.id, lane: g.br === '레세터' ? '레세터 무신사' : g.ch, s: D(g.s0), e: D(g.e0), done: st(g) === 'done', txt: '특가 ' + g.rows.length + (o ? ' · 겹침 ' + o : ''), tip: g.ch + ' 상품 특가 ' + per(g) + ' — ' + g.rows.slice(0, 6).map(r => r.n + (r.c ? ' ' + r.c : '')).join(', ') + (g.rows.length > 6 ? ' 외 ' + (g.rows.length - 6) : '') }; }); },
  over(p) {                                                // 단독전 상세 '요약' 맨 위
    if (X.ptyp(p) !== 'excl') return ''; const L = list().filter(g => g.br === (p.br || '로브로브') && g.ch !== p.ch && tov(g, p)).map(g => ({ g, rows: g.rows.map(r => [r, hit(r, p)]).filter(x => x[1]) })).filter(x => x.rows.length); if (!L.length) return '';
    const n = L.reduce((a, x) => a + x.rows.length, 0);
    return '<div class="ov54"><b>다른 플랫폼 특가와 겹침 ' + n + '개</b> <span class="sm muted">' + (p.sale && p.sale.rows.length ? '이 단독전 세일리스트와 같은 상품·컬러' : '세일리스트가 아직 없어서 전 상품 대상으로 봤어요') + (p.tbd ? ' · 단독전 기간 미정' : '') + '</span>' + L.map(x => '<div class="og54"><button type="button" class="lk52" data-slot="' + x.g.id + '">' + x.g.ch + ' ' + per(x.g) + '</button><ul>' + x.rows.map(([r, h]) => '<li>' + r.n + ' <span class="muted">' + (r.c || '전 컬러') + '</span> — ' + x.g.ch + ' 특가 <b>' + (r.dc != null ? r.dc + '%' : '미정') + '</b>' + (evOff(h) ? ' / 이 단독전 최종 <b>' + evOff(h) + '</b>' : '') + '</li>').join('') + '</ul></div>').join('') + '</div>';
  }
};
let PFc = { br: [], ch: [], st: [] };
// v76b (12/21 연정 MD): 행사 세일리스트 안에 '특가·쿠폰 직접 넣기'로 넣은 특가도 '상품별 특가'에 같이 보이게 (보기 전용 — 고치는 건 그 행사에서)
// 특가 메모에 '12/21~12/26' 처럼 기간이 있으면 그 기간으로 묶음(진행 중·예정·겹침을 특가 기간으로 판단), 없으면 행사 기간
const p2 = n => String(n).padStart(2, '0');
function stPer(st, p) { const m = String(st || '').match(/(\d{1,2})\s*[\/.]\s*(\d{1,2})\s*[~\-–]\s*(\d{1,2})\s*[\/.]\s*(\d{1,2})/); if (!m) return null; let y = +p.a.slice(0, 4); const sa = y + '-' + p2(m[1]) + '-' + p2(m[2]); if (sa < p.a.slice(0, 7) + '-01' && +m[1] < +p.a.slice(5, 7)) y++; const s = y + '-' + p2(m[1]) + '-' + p2(m[2]); let ye = +s.slice(0, 4); if (+m[3] < +m[1]) ye++; const e = ye + '-' + p2(m[3]) + '-' + p2(m[4]); return e >= s ? [s + 'T00:00', e + 'T23:59'] : null; }
const evG = () => { const G = []; (X.PROMO || []).filter(p => !p.tbd && p.a && p.b && p.sale && (p.sale.rows || []).some(r => r.sr != null)).forEach(p => { const by = {};
  p.sale.rows.filter(r => r.sr != null).forEach(r => { const pr = stPer(r.st, p) || [p.a + 'T' + (p.ta || '00:00'), p.b + 'T' + (p.tb || '23:59')], k = pr.join('|'), f = finOf(r);
    (by[k] = by[k] || { id: 'ev:' + p.id + ':' + Object.keys(by).length, ev: p.id, br: p.br === '레세터' ? '레세터' : '로브로브', ch: p.ch, t: '행사 안 특가 · ' + p.t, s0: pr[0], e0: pr[1], rows: [] }).rows.push({ n: r.n, c: r.c || '', dc: r.sr, p: [r.sb === 'b' ? '쿠폰 전' : '', r.st || '', f ? '최종 ' + Number(f).toLocaleString() + '원' : ''].filter(Boolean).join(' · ') }); });
  Object.values(by).forEach(g => G.push(g)); }); return G; };
const allG = () => list().concat(evG()).sort((a, b) => a.s0 < b.s0 ? -1 : a.s0 > b.s0 ? 1 : a.ch < b.ch ? -1 : 1);
const grp = g => { const h = group(g); return g.ev ? h.replace(/<button type="button" class="lk52" data-slot="ev:[^"]*">[^<]*<\/button>/, '<button type="button" class="lk52" data-promo="' + g.ev + '">행사에서 보기·수정</button>').replace('<th>구좌</th>', '<th>메모</th>') : h; };
function group(g) {
  const O = ovOf(g), s = st(g);
  return '<div class="sg54"><div class="sh54"><span class="pill ' + ({ run: 'run54', wait: '', done: '' })[s] + '">' + ({ run: '진행 중', wait: '예정', done: '종료' })[s] + '</span><i style="background:' + (X.PCH[g.ch] || '#888') + '"></i><b>' + (g.br === '레세터' ? '레세터 · ' : '') + g.ch + '</b><span>' + per(g) + '</span>' + (g.t ? '<span class="muted">' + g.t + '</span>' : '') + '<button type="button" class="lk52" data-slot="' + g.id + '">' + (can() ? '수정' : '자세히') + '</button></div>'
    + '<div class="tblw"><table class="stbl sale sl54"><tr><th>상품</th><th>컬러</th><th class="r">할인율</th><th>구좌</th><th>다른 플랫폼 단독전과 겹침</th></tr>' + g.rows.map((r, i) => '<tr><td><b style="font-weight:500">' + r.n + '</b>' + (r.code ? '<div class="sm muted">' + r.code + '</div>' : '') + '</td><td data-l="컬러">' + (r.c || '전 컬러') + '</td><td class="r" data-l="할인율"><b>' + (r.dc != null ? r.dc + '%' : '—') + '</b></td><td class="sm" data-l="구좌">' + (r.p || '—') + '</td><td data-l="겹침">' + (O.filter(o => o.hits[i]).map(o => '<button type="button" class="lk52 wn54" data-promo="' + o.p.id + '">' + o.p.ch + ' ' + o.p.t + '</button><span class="sm muted"> ' + X.ptime(o.p) + (o.p.tbd ? ' · 미정' : '') + (evOff(o.hits[i]) ? ' · 최종 ' + evOff(o.hits[i]) : o.hits[i].all ? ' · 세일리스트 없음' : '') + '</span>').join('<br>') || '<span class="muted">없음</span>') + '</td></tr>').join('') + '</table></div>' + (g.note ? '<div class="sm muted" style="margin-top:6px">' + g.note + '</div>' : '') + (g.u ? '<div class="up52">수정 ' + stamp(g.u) + '</div>' : '') + '</div>';
}
function card() {
  if (!staff()) return ''; const L = allG().filter(g => show(g, PFc)), a = L.filter(g => st(g) !== 'done'), d = L.filter(g => st(g) === 'done').reverse();
  return '<div class="c" id="sl54"><div class="ch" style="flex-wrap:wrap;gap:8px"><h2>상품별 특가</h2><span class="sm muted">플랫폼 기획전·지면의 상품 구좌 + 행사 세일리스트에 따로 넣은 특가 · 컬러 단위</span>' + (can() ? '<div class="hb52" style="margin:0 0 0 auto"><button type="button" class="btn pri" data-sup54>엑셀·붙여넣기</button><button type="button" class="btn" data-snew54>하나씩 추가</button></div>' : '') + '</div>'
    + (a.length ? a.map(grp).join('') : '<div class="pempty"><b>진행 중이거나 예정된 특가가 없어요</b>' + (can() ? '플랫폼이 보내준 표를 복사해서 붙여넣으면 상품코드로 상품·컬러를 찾아 넣어요.' : 'MD팀이 올리면 여기에 보여요.') + '</div>') + (d.length ? '<details class="sd54"' + (Q.done ? ' open' : '') + '><summary>지난 특가 ' + d.length + '개</summary>' + d.map(grp).join('') + '</details>' : '')
    + (a.length ? '<div class="sm muted" style="margin-top:10px">겹침 = 특가 기간이 다른 플랫폼 단독전 기간과 겹치고 같은 상품·컬러일 때. 참고용 표시예요. 단독전 세일리스트가 없으면 전 상품 대상으로 봐요.</div>' : '') + '</div>';
}
const r0 = X.R.promo; X.R.promo = function () { let h = r0.apply(this, arguments); if (!staff()) return h; const n = allG().filter(g => st(g) !== 'done').length; return h.replace(/(<button[^>]*data-pft="gen"[^>]*>[\s\S]*?<\/button>)/, '$1<button type="button" class="chip cf45' + (Q.on ? ' on' : '') + '" data-slon54 aria-pressed="' + Q.on + '">' + (Q.on ? '✓ ' : '') + '상품별 특가 <small class="n47">' + n + '</small></button>'); }; X.R.promo_c = X.R.promo;
const a0 = X.A.promo; X.A.promo = function () { a0.apply(this, arguments); if (!Q.on) return; const c = [...document.querySelectorAll('#page .wrap > .c')].find(x => { const t = x.querySelector('.ch h2'); return t && t.textContent.trim() === '행사 목록'; }); const h = card(); if (c && h) { c.insertAdjacentHTML('afterend', h); const d = $('.sd54'); if (d) d.ontoggle = () => { Q.done = d.open; }; } }; X.A.promo_c = X.A.promo;

// ---------- 보기 · 하나씩 추가/수정
const lab = r => r.n + ' ' + (r.c || '전 컬러'), key = r => X.nz(r.n) + '|' + ck(r.c);
function rowsDiff(a, b) { const L = [], A = {}, B = {}; a.forEach(r => A[key(r)] = r); b.forEach(r => B[key(r)] = r); b.forEach(r => { const o = A[key(r)]; if (!o) L.push('추가 — ' + lab(r) + ' ' + (r.dc != null ? r.dc + '%' : '')); else { if (o.dc !== r.dc) L.push(lab(r) + ' ' + (o.dc != null ? o.dc + '%' : '없음') + ' → ' + (r.dc != null ? r.dc + '%' : '없음')); else if (J(nRow(o)) !== J(nRow(r))) L.push(lab(r) + ' 코드·구좌 고침'); } }); a.forEach(r => { if (!B[key(r)]) L.push('뺌 — ' + lab(r)); }); return L; }
function view(id) {
  const g = { id, ...Q.docs[id], u: Q.raw[id] }; if (!Q.docs[id]) return; if (can()) return form(id);
  dr_('상품 특가', E(g.ch) + ' · ' + per(g), group(g).replace(/<button type="button" class="lk52" data-slot[\s\S]*?<\/button>/, '') + '<div class="lg54"><b>수정 기록</b><div data-logid="' + id + '"></div></div>', true); drawLog(id, $('#drawer [data-logid]'));
}
function form(id) {
  const o = id ? nSlot(Q.docs[id]) : null, td = X.TODAY, d = o || nSlot({ br: '로브로브', ch: 'W컨셉', s0: X.addD(td, 1) + 'T10:00', e0: X.addD(td, 6) + 'T10:00' }); let rows = d.rows.map(r => ({ ...r })), armed = false; if (!rows.length) rows = [{ n: '', c: '' }];
  const W = dr_(o ? '상품 특가 수정' : '상품 특가 추가', o ? '마지막 수정 ' + stamp(Q.raw[id]) : '같은 플랫폼·같은 기간 상품을 한 묶음으로 넣어요', '<div class="g2"><div><label for="q_br">브랜드</label><select id="q_br">' + opts(BRS, d.br) + '</select></div><div><label for="q_ch">플랫폼</label><select id="q_ch">' + opts(CHS.includes(d.ch) ? CHS : CHS.concat([d.ch]), d.ch) + '</select></div></div>'
    + '<div class="g2"><div><label for="q_s">시작</label><input type="datetime-local" id="q_s" value="' + d.s0 + '"></div><div><label for="q_e">끝</label><input type="datetime-local" id="q_e" value="' + d.e0 + '"></div></div><label for="q_t">기획전·차수 이름 <span class="muted" style="font-weight:400">선택</span></label><input type="text" id="q_t" maxlength="80" value="' + E(d.t) + '" placeholder="예: 연말 기획전 1차">'
    + '<label>상품</label><div id="q_rows"></div><button type="button" class="lk52" id="q_add">+ 상품 추가</button><label for="q_n">메모</label><textarea id="q_n" style="min-height:70px">' + E(d.note) + '</textarea><div class="err" id="q_er" role="alert"></div><div class="act52"><button class="btn pri" id="q_sv">' + (o ? '수정 저장' : '추가') + '</button><button class="btn" id="q_cx">취소</button>' + (o ? '<button class="btn del52" id="q_dl">이 특가 지우기</button>' : '') + '</div>' + (o ? '<details class="lg54"><summary>수정 기록</summary><div data-logid="' + id + '"></div></details>' : ''), true);
  const br = () => $('#q_br').value, err = m => { $('#q_er').textContent = m; };
  const draw = () => { $('#q_rows').innerHTML = rows.map((r, i) => { const L = colors(r.n), bad = r.n && names(br()).length && !names(br()).some(x => x.n === r.n), cs = [['', '전 컬러']].concat(L.map(c => [c, c])); if (r.c && !L.includes(r.c)) cs.push([r.c, r.c + ' (재고에 없음)']); return '<div class="qr54"><div class="q1"><input type="text" list="nm52" data-q="n" data-i="' + i + '" aria-label="상품명" placeholder="상품명" value="' + E(r.n) + '">' + (bad ? '<div class="wn52">재고에 없는 이름이에요</div>' : '') + '</div><select data-q="c" data-i="' + i + '" aria-label="컬러">' + opts(cs, r.c) + '</select><input type="text" inputmode="decimal" data-q="dc" data-i="' + i + '" aria-label="할인율 %" placeholder="할인율 %" value="' + (r.dc != null ? r.dc : '') + '"><input type="text" data-q="p" data-i="' + i + '" aria-label="구좌" placeholder="구좌 (선택)" value="' + E(r.p || '') + '"><input type="text" data-q="code" data-i="' + i + '" aria-label="플랫폼 상품코드" placeholder="상품코드 (선택)" value="' + E(r.code || '') + '"><button type="button" data-qx="' + i + '" aria-label="' + E(r.n || '빈 줄') + ' 빼기">✕</button></div>'; }).join(''); };
  dlist(br()); draw(); X.LOAD.then(() => { if ($('#q_rows')) { dlist(br()); draw(); } });
  W.oninput = e => { const k = e.target.dataset.q; if (!k || k === 'c') return; const r = rows[+e.target.dataset.i], v = e.target.value.trim(); if (k === 'dc') r.dc = v === '' ? undefined : Number(v.replace('%', '')); else r[k] = v; };
  W.onchange = e => { const k = e.target.dataset.q, i = +e.target.dataset.i; if (k === 'c') rows[i].c = e.target.value; else if (k === 'n') { const m = match(e.target.value, br()); rows[i].n = m.ok ? m.n : e.target.value.trim(); const c = colOf(rows[i].n, m.c || rows[i].c); rows[i].c = c || ''; draw(); } else if (k === 'code') byCode($('#q_ch').value, e.target.value.trim()).then(h => { if (h && rows[i] && !rows[i].n) { rows[i].n = h.n; rows[i].c = h.c; draw(); } }); else if (e.target.id === 'q_br') { dlist(br()); draw(); } };
  W.onclick = e => { const b = e.target.closest('[data-qx]'); if (b) { rows.splice(+b.dataset.qx, 1); draw(); } }; $('#q_add').onclick = () => { rows.push({ n: '', c: '' }); draw(); $('#q_rows .qr54:last-child input').focus(); }; $('#q_cx').onclick = () => W.classList.remove('on');
  const dt = W.querySelector('details.lg54'); if (dt) dt.ontoggle = () => { if (dt.open) drawLog(id, dt.querySelector('[data-logid]')); };
  $('#q_sv').onclick = async () => {
    const R = rows.filter(r => r.n || r.code), n = nSlot({ ...d, br: br(), ch: $('#q_ch').value, s0: $('#q_s').value, e0: $('#q_e').value, t: $('#q_t').value.trim(), note: $('#q_n').value.trim(), rows: R });
    if (!n.s0 || !n.e0) return err('시작·끝 시각을 골라 주세요.'); if (n.e0 <= n.s0) return err('끝나는 시각이 시작보다 빨라요.'); if (!R.length) return err('상품을 하나 이상 넣어 주세요.'); if (R.some(r => !r.n)) return err('상품명이 빈 줄이 있어요.');
    const bad = R.find(r => r.dc != null && !(r.dc > 0 && r.dc < 100)); if (bad) return err(bad.n + ' 할인율을 확인해 주세요.'); const ks = R.map(key), dup = R.find((r, i) => ks.indexOf(ks[i]) !== i); if (dup) return err(lab(dup) + ' 이(가) 두 번 있어요.');
    const L = o ? [] : ['상품 특가 추가 — ' + n.ch + ' ' + per(n) + ' · ' + n.rows.length + '개']; if (o) { if (o.ch !== n.ch) L.push('플랫폼 ' + o.ch + ' → ' + n.ch); if (o.br !== n.br) L.push('브랜드 ' + o.br + ' → ' + n.br); if (o.s0 !== n.s0 || o.e0 !== n.e0) L.push('기간 ' + per(o) + ' → ' + per(n)); if (o.t !== n.t) L.push('이름 ' + (o.t || '없음') + ' → ' + (n.t || '없음')); if (o.note !== n.note) L.push('메모 고침'); L.push(...rowsDiff(o.rows, n.rows)); if (!L.length) return err('바뀐 게 없어요.'); }
    const b = $('#q_sv'); b.disabled = true; err('저장 중…');
    try { await save(id || nid(), cur => { if (o && J(cur) !== J(o)) throw new Conf('그사이 다른 사람이 이 특가를 바꿨어요. 창을 닫고 다시 열어서 고쳐 주세요.'); return { next: n, lines: L }; }, K); W.classList.remove('on'); on(); toast(o ? '특가를 고쳤어요' : '특가를 추가했어요'); } catch (x) { err(errTxt(x)); b.disabled = false; }
  };
  const dl = $('#q_dl'); if (dl) dl.onclick = async () => { if (!armed) { armed = true; dl.textContent = '한 번 더 누르면 지워요'; return; } dl.disabled = true; try { await save(id, cur => ({ next: { ...cur, del: true }, lines: ['특가 지움'] }), K); W.classList.remove('on'); toast('지웠어요 — 위쪽 ‘최근 수정’에서 되살릴 수 있어요'); } catch (x) { err(errTxt(x)); dl.disabled = false; } };
}
let seq = 0; const nid = () => 's' + Date.now().toString(36) + (seq++).toString(36) + Math.random().toString(36).slice(2, 6);
function on() { if (!Q.on) { Q.on = true; try { localStorage.setItem('pbSlotOn', '1'); } catch (e) {} apply(); } }

// ---------- 상품코드 → 상품·컬러 (상품 등록 현황 번호)
const CK = { 'W컨셉': 'wconcept', '29CM': '29cm', '무신사': 'musinsa', '지그재그': 'zigzag', '롯데온': 'lotteon', 'SSF': 'ssf', '퀸잇': 'queenit', '자사몰': 'own' }; let IDS = null;
async function byCode(ch, code) { if (!code || !CK[ch]) return null; if (!IDS) IDS = fetch('po/ids.json?v=' + Date.now()).then(r => r.json()).then(j => j.ids).catch(() => { IDS = null; return {}; }); const L = (await IDS)[CK[ch]] || [], h = L.find(x => String(x[0]) === String(code)); if (!h) return null; const c = colOf(h[1], h[2]); return { n: h[1], c: c || '' }; }

// ---------- 엑셀 올리기 · 붙여넣기
const COLS = [['n', '상품명', ['상품명', '제품명', '품명', '상품', '제품']], ['c', '컬러', ['컬러', '색상', '옵션', 'color']], ['dc', '할인율', ['할인율', '특가할인율', '최종할인율', '적용할인율', '할인']], ['code', '상품코드', ['상품코드', '상품번호', '코드', '품번', '상품id']], ['per', '차수·기간', ['차수', '기간', '일정', '진행기간', '노출기간', '행사기간']], ['s0', '시작', ['시작', '시작일', '시작일시', '시작시간']], ['e0', '끝', ['끝', '종료', '종료일', '종료일시', '마감']], ['p', '구좌(카테고리)', ['카테고리', '구좌', '지면', '모듈', '코너', '테마']], ['br', '브랜드', ['브랜드', '브랜드명', 'brand']], ['ch', '플랫폼', ['플랫폼', '채널', '판매처']]];
const PRI = ['code', 'dc', 'per', 's0', 'e0', 'br', 'n', 'c', 'p', 'ch'];
function fOf(h) { const k = hk(h); if (!k || k.length > 20) return ''; for (const f of COLS) if (f[2].includes(k)) return f[0]; for (const p of PRI) if (COLS.find(x => x[0] === p)[2].some(a => a.length >= 3 && k.includes(a))) return p; return ''; }
function detect(R) {
  let best = { h: -1, sc: 0, map: {} }; R.slice(0, 25).forEach((r, i) => { const m = {}; r.forEach((v, c) => { const f = typeof v === 'string' ? fOf(v) : ''; if (f && m[f] == null) m[f] = c; }); const sc = Object.keys(m).length + (m.n != null || m.code != null ? 2 : 0); if (sc > best.sc) best = { h: i, sc, map: m }; }); if (best.sc >= 4) return best;
  const n = Math.max(...R.map(r => r.length)), m = {}, rate = (c, f) => { const v = R.map(r => r[c]).filter(x => x != null); return v.length ? v.filter(f).length / v.length : 0; };    // 제목 줄 없이 붙여넣은 경우: 내용으로 짐작
  for (let c = 0; c < n; c++) { if (m.per == null && rate(c, v => typeof v === 'string' && pPer(v)) > .6) m.per = c; else if (m.dc == null && rate(c, v => { const x = typeof v === 'object' ? v.p : typeof v === 'number' ? v : /%\s*$/.test(v) ? parseFloat(v) : NaN; return x > 0 && x < 100; }) > .6) m.dc = c; else if (m.code == null && rate(c, v => /^[A-Z]{0,3}\d{6,}$/.test(String(v))) > .6) m.code = c; }
  let bl = 0; for (let c = 0; c < n; c++) { if (Object.values(m).includes(c)) continue; const ok = rate(c, v => typeof v === 'string' && match(v.replace(/\([^)]*\)/g, ''), '').ok); if (ok > bl) { bl = ok; m.n = c; } } return { h: -1, sc: 0, map: m };
}
const z2 = n => String(n).padStart(2, '0');
const RX = /(?<!\d)(?:((?:20)?[2-3]\d)\s*[.\-\/년]\s*)?(1[0-2]|0?[1-9])\s*[.\-\/월]\s*(3[01]|[12]\d|0?[1-9])(?!\d)\s*일?\s*(?:\([^)]{1,3}\))?\s*(?:(오전|오후|낮|밤)?\s*(\d{1,2})\s*(?:시|:\s*(\d{2})))?/g;
function pDates(s, y0) { const out = []; let m; RX.lastIndex = 0; while ((m = RX.exec(s))) { let h = m[5] == null ? null : +m[5]; if (h != null && /오후|낮|밤/.test(m[4] || '') && h < 12) h += 12; if (h === 24) h = 23, m[6] = '59'; let y = m[1] ? (+m[1] < 100 ? 2000 + +m[1] : +m[1]) : 0; const mk = yy => yy + '-' + z2(m[2]) + '-' + z2(m[3]); if (!y) { const n = nowD(), b = y0 || n.getFullYear(); y = [b - 1, b, b + 1].sort((p, q) => Math.abs(D(mk(p)) - n) - Math.abs(D(mk(q)) - n))[0]; } out.push({ d: mk(y), t: h == null ? null : z2(h) + ':' + (m[6] || '00'), yr: !!m[1] }); } return out; }
function pPer(s) { const L = pDates(String(s)); if (L.length < 2) return null; let [a, b] = L; let e = b.d; if (e < a.d && !b.yr) e = (+e.slice(0, 4) + 1) + e.slice(4); return { s0: a.d + 'T' + (a.t || '00:00'), e0: e + 'T' + (b.t || (a.t ? a.t : '23:59')) }; }
function pOne(v, end) { if (v == null) return ''; if (typeof v === 'number' && v > 30000 && v < 80000) { const d = new Date(Math.round((v - 25569) * 864e5 / 6e4) * 6e4); const t = d.toISOString().slice(0, 16); return end && t.endsWith('T00:00') ? t.slice(0, 11) + '23:59' : t; } const L = pDates(str(v)); return L[0] ? L[0].d + 'T' + (L[0].t || (end ? '23:59' : '00:00')) : ''; }
function tsv(t) { const R = []; let r = [], c = '', q = false; t = t.replace(/\r\n?/g, '\n'); for (let i = 0; i < t.length; i++) { const x = t[i]; if (q) { if (x === '"') { if (t[i + 1] === '"') { c += '"'; i++; } else q = false; } else c += x; } else if (x === '"' && c === '') q = true; else if (x === '\t') { r.push(c); c = ''; } else if (x === '\n') { r.push(c); R.push(r); r = []; c = ''; } else c += x; } r.push(c); R.push(r); const n = Math.max(...R.map(a => a.length)); return R.map(a => Array.from({ length: n }, (_, i) => { const v = (a[i] || '').trim(); return v === '' ? null : v; })).filter(a => a.some(v => v != null)); }
async function parse(R, det, def) {
  const out = [], keep = {}; for (let i = det.h + 1; i < R.length; i++) { const r = R[i], g = k => det.map[k] == null ? null : r[det.map[k]], has = g('n') != null || g('code') != null; ['per', 's0', 'e0', 'p', 'br', 'ch'].forEach(k => { if (g(k) != null) keep[k] = g(k); }); if (!has) continue; if (fOf(str(g('n'))) === 'n') continue;
    const b = str(keep.br); if (b && !/lovlov|로브로브|lessetter|레세터/i.test(b)) { out.skip = (out.skip || 0) + 1; continue; }
    const W = [], brn = /lessetter|레세터/i.test(b) ? '레세터' : b ? '로브로브' : def.br, chT = str(keep.ch), ch = CHS.find(c => hk(c) === hk(chT)) || def.ch, code = str(g('code')).replace(/\.0$/, ''), raw = str(g('n')); const all = /\d\s*colou?rs?|전\s*컬러|전\s*색상/i.test(raw + ' ' + str(g('c')));
    const m = raw ? match(raw.replace(/\([^)]*\)/g, ' ').replace(/_\s*$/, '').replace(/\s+_/g, '_').trim().replace(/_$/, ''), brn) : { n: '', ok: false, c: '' }, h = await byCode(ch, code); let n = m.n, c = all ? '' : str(g('c')) || m.c || '';
    if (h && (!raw || m.ok === false)) { if (raw) W.push('상품코드로 찾음 — 파일 이름: ' + raw); n = h.n; if (!c) c = h.c; } else if (h && m.ok && X.nz(h.n) !== X.nz(n)) W.push('이 상품코드는 등록 현황에 ‘' + h.n + '’ 로 돼 있어요'); else if (h && m.ok && !c && h.c && !all) { c = h.c; }
    if (c) { const q = colOf(n, c); if (q) { if (h && h.c && ck(h.c) !== ck(q)) W.push('이 상품코드는 등록 현황에 ' + h.c + ' 컬러예요'); c = q; } else if (colors(n).length) W.push('재고에 없는 컬러 — ' + c); } const known = names(brn).some(x => x.n === n); if (!known && names(brn).length) W.push('재고에 없는 이름' + (m.sug ? ' (비슷한 이름: ' + m.sug + ')' : ''));
    let dc = cellN(g('dc')); if (dc != null && dc > 0 && dc < 1) dc *= 100; if (dc != null) dc = Math.round(dc * 10) / 10; const P = (keep.per != null && pPer(str(keep.per))) || null, s0 = P ? P.s0 : pOne(keep.s0) || def.s0, e0 = P ? P.e0 : pOne(keep.e0, 1) || def.e0;
    let bad = ''; if (!n) bad = '상품명·상품코드를 못 찾았어요'; else if (dc == null || !(dc > 0 && dc < 100)) bad = '할인율을 못 읽었어요'; else if (!s0 || !e0) bad = '기간을 못 읽었어요 — 위에서 시작·끝을 골라 주세요'; else if (e0 <= s0) bad = '끝이 시작보다 빨라요 (' + dm(s0) + ' – ' + dm(e0) + ')'; else if ((D(e0) - D(s0)) / 864e5 > 60) bad = '기간이 두 달이 넘어요 (' + dm(s0) + ' – ' + dm(e0) + ') — 날짜가 맞는지 봐 주세요';
    out.push({ br: brn, ch, s0, e0, r: nRow({ n, c, dc, code, p: str(keep.p) }), W, bad, raw }); } return out;
}
function formUp() {
  let R = null, shs = null, si = 0, det = null, L = [], bz = 0;
  const W = dr_('상품 특가 넣기', '플랫폼이 보내준 표를 그대로 넣어도 돼요. 차수·기간이 여러 개면 알아서 나눠요.', '<div class="g2"><div><label for="w_ch">플랫폼</label><select id="w_ch">' + opts(CHS, 'W컨셉') + '</select></div><div><label for="w_t">기획전 이름 <span class="muted" style="font-weight:400">선택</span></label><input type="text" id="w_t" maxlength="60" placeholder="예: 연말 기획전"></div></div><label for="w_p">표 붙여넣기</label><textarea id="w_p" style="min-height:96px" placeholder="엑셀·구글시트에서 칸을 복사해서 여기에 Ctrl+V"></textarea><label class="drop52" for="w_f" style="margin-top:10px!important;padding:14px!important"><b>또는 엑셀 파일 고르기</b><span>.xlsx · .xls · .csv</span><input type="file" id="w_f" accept=".xlsx,.xlsm,.xls,.csv"></label>'
    + '<div class="hint52">읽는 칸: 상품명 · 컬러 · 상품코드 · 할인율 · 차수(예: 1차 : 12/21 10시 - 12/26 10시) 또는 시작·끝 · 카테고리 · 브랜드 <button type="button" class="lk52" id="w_tp">빈 양식 받기</button></div><details class="map52" id="w_d"><summary>표에 기간이 없으면 여기서 고르기</summary><div class="g2"><div><label for="w_s">시작</label><input type="datetime-local" id="w_s"></div><div><label for="w_e">끝</label><input type="datetime-local" id="w_e"></div></div></details><div id="w_o"></div><div class="err" id="w_er" role="alert"></div>', true);
  const err = m => { const e = $('#w_er'); if (e) e.textContent = m || ''; }, def = () => ({ ch: $('#w_ch').value, br: '로브로브', s0: $('#w_s').value, e0: $('#w_e').value });
  const gs = () => { const G = {}; L.filter(x => !x.bad).forEach(x => { const k = [x.br, x.ch, x.s0, x.e0].join('|'); (G[k] = G[k] || { br: x.br, ch: x.ch, s0: x.s0, e0: x.e0, rows: [] }).rows.push(x.r); }); return Object.values(G).sort((a, b) => a.s0 < b.s0 ? -1 : 1); };
  const same = g => list().find(q => q.br === g.br && q.ch === g.ch && q.s0 === g.s0 && q.e0 === g.e0);
  const draw = () => {
    const bad = L.filter(x => x.bad).length, G = gs(), hd = det.h >= 0 ? R[det.h] : [], nc = Math.max(...R.map(r => r.length)), lb = Array.from({ length: nc }, (_, c) => [String(c), (c + 1) + '번째 · ' + (str(hd[c]) || str((R[det.h + 1] || [])[c]) || '빈 칸').slice(0, 18)]);
    $('#w_o').innerHTML = (shs && shs.length > 1 ? '<label for="w_sh">시트</label><select id="w_sh">' + opts(shs.map((s, i) => [String(i), s.name]), String(si)) + '</select>' : '') + '<details class="map52"' + (L.length ? '' : ' open') + '><summary>읽은 칸 ' + Object.keys(det.map).length + '개 — 다르게 읽었으면 여기서 바꾸기</summary><div class="g3">' + COLS.map(f => '<div><label for="wm_' + f[0] + '">' + f[1] + '</label><select id="wm_' + f[0] + '" data-wm="' + f[0] + '">' + opts([['', '— 없음 —']].concat(lb), det.map[f[0]] == null ? '' : String(det.map[f[0]])) + '</select></div>').join('') + '</div></details>'
      + (L.length ? '<div class="pk52"><span><b>' + (L.length - bad) + '</b>개 넣음</span>' + (bad ? '<span class="no">못 넣음 <b>' + bad + '</b></span>' : '') + (L.skip ? '<span class="muted">다른 브랜드 ' + L.skip + '줄 뺌</span>' : '') + '</div>' + (bad ? '<div class="no52" style="margin-bottom:8px">' + L.filter(x => x.bad).map(x => '· ' + E(x.r.n || x.raw || x.r.code || '이름 없음') + ' — ' + E(x.bad)).join('<br>') + '</div>' : '')
        + G.map(g => { const q = same(g), V = { ...g, rows: g.rows }, O = ovOf(V); return '<div class="sg54"><div class="sh54"><i style="background:' + (X.PCH[g.ch] || '#888') + '"></i><b>' + E(g.ch) + '</b><span>' + per(g) + '</span>' + (q ? '<span class="wn52">이미 있는 기간 — 거기에 합쳐요</span>' : '') + '</div><div class="tblw"><table class="stbl sale"><tr><th>상품</th><th>컬러</th><th class="r">할인율</th><th>구좌</th><th>겹치는 단독전</th></tr>' + g.rows.map((r, i) => { const x = L.find(y => y.r === r); return '<tr><td><b style="font-weight:500">' + E(r.n) + '</b>' + x.W.map(t => '<div class="wn52">' + E(t) + '</div>').join('') + '</td><td data-l="컬러">' + (E(r.c) || '전 컬러') + '</td><td class="r" data-l="할인율"><b>' + r.dc + '%</b></td><td class="sm" data-l="구좌">' + (E(r.p) || '—') + '</td><td class="sm" data-l="겹침">' + (O.filter(o => o.hits[i]).map(o => E(o.p.ch + ' ' + o.p.t)).join('<br>') || '<span class="muted">없음</span>') + '</td></tr>'; }).join('') + '</table></div></div>'; }).join('')
        + '<div class="act52"><button class="btn pri" id="w_sv"' + (G.length ? '' : ' disabled') + '>' + (L.length - bad) + '개 저장</button><button class="btn" id="w_cx">취소</button></div>' : '<div class="empty50">읽을 수 있는 상품이 없어요. 위에서 상품명(또는 상품코드)과 할인율 칸을 골라 주세요.</div>');
  };
  const go = async () => { if (!R) return; const k = ++bz; const l = await parse(R, det, def()); if (k !== bz || !$('#w_o')) return; L = l; if (L.some(x => /기간을 못/.test(x.bad))) $('#w_d').open = true; draw(); };
  const set = async rows => { R = rows; if (!R.length) return; await X.LOAD; det = detect(R); err(''); go(); };
  let tm; $('#w_p').oninput = e => { clearTimeout(tm); const v = e.target.value; tm = setTimeout(() => { if (!v.trim()) return; shs = null; set(tsv(v)); }, 250); };
  W.onchange = async e => { const t = e.target; if (t.id === 'w_f') { const f = t.files[0]; if (!f) return; err('읽는 중…'); try { shs = await readFile(f); if (!shs.length) throw new Error('내용이 없는 파일이에요.'); const ds = shs.map(s => detect(s.rows)); si = ds.reduce((b, d, i) => d.sc > ds[b].sc ? i : b, 0); $('#w_p').value = ''; await set(shs[si].rows); } catch (x) { err(x.message); } t.value = ''; } else if (t.id === 'w_sh') { si = +t.value; set(shs[si].rows); } else if (t.dataset.wm) { if (t.value === '') delete det.map[t.dataset.wm]; else det.map[t.dataset.wm] = +t.value; go(); } else if (['w_ch', 'w_s', 'w_e'].includes(t.id)) go(); };
  W.onclick = async e => {
    if (e.target.id === 'w_cx') return W.classList.remove('on');
    if (e.target.id === 'w_tp') { try { const Z = await xl(), ws = Z.utils.aoa_to_sheet([['카테고리', '차수', '브랜드', '상품코드', '할인율', '상품명', '컬러']]); ws['!cols'] = [18, 32, 10, 12, 8, 30, 14].map(w => ({ wch: w })); const wb = Z.utils.book_new(); Z.utils.book_append_sheet(wb, ws, '특가'); const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([Z.write(wb, { type: 'array', bookType: 'xlsx' })])); a.download = '상품특가_양식.xlsx'; document.body.appendChild(a); a.click(); a.remove(); } catch (x) { err(x.message); } return; }
    if (e.target.id !== 'w_sv') return; const b = e.target, G = gs(), t = $('#w_t').value.trim(); b.disabled = true; err('저장 중…'); let done = 0;
    try { for (const g of G) { const q = same(g); await save(q ? q.id : nid(), cur => { if (!q) { const rows = []; g.rows.forEach(r => { const i = rows.findIndex(y => key(y) === key(r)); if (i < 0) rows.push(r); else rows[i] = r; }); return { next: { ...g, rows, t }, lines: ['상품 특가 넣음 — ' + g.ch + ' ' + per(g) + ' · ' + rows.length + '개'] }; } const rows = cur.rows.slice(); g.rows.forEach(r => { const i = rows.findIndex(y => key(y) === key(r)); if (i < 0) rows.push(r); else rows[i] = { ...rows[i], ...r }; }); const ln = rowsDiff(cur.rows, rows); return { next: { ...cur, rows, t: t || cur.t }, lines: ln.length ? ln : ['같은 내용으로 다시 올림'] }; }, K); done++; } W.classList.remove('on'); on(); toast('상품 특가 ' + G.reduce((a, g) => a + g.rows.length, 0) + '개를 넣었어요'); }
    catch (x) { err((done ? G.length + '개 기간 중 ' + done + '개는 저장됐어요. 다시 누르면 이어서 저장해요. ' : '') + errTxt(x)); b.disabled = false; }
  };
}

document.addEventListener('click', e => {
  const t = s => e.target.closest(s); let b; if ((b = t('[data-slot]'))) return view(b.dataset.slot); if (t('[data-snew54]')) return form(null); if (t('[data-sup54]')) return formUp();
  if (t('[data-slon54]')) { Q.on = !Q.on; try { localStorage.setItem('pbSlotOn', Q.on ? '1' : '0'); } catch (x) {} apply(); }
});

const css = document.createElement('style'); css.id = 'v54'; css.textContent = `
.g48 .gs54{position:absolute;height:18px;padding:0;border:0;background:none;text-align:left;font:inherit;cursor:pointer;overflow:visible;z-index:2}
.g48 .gs54:before{content:"";position:absolute;left:0;right:2px;top:1px;height:4px;border-radius:4px;background:var(--pc)}
.g48 .gs54 span{position:absolute;left:0;top:6px;font-size:10.5px;line-height:12px;font-weight:600;color:var(--ink2);white-space:nowrap}.g48 .gs54.dn{opacity:.45}.g48 .gs54:hover span{color:var(--ink);text-decoration:underline}.g48 .gs54:focus-visible{outline:2px solid #2563EB;outline-offset:2px;border-radius:4px}
.lg48 .k.slt{height:4px!important;border-radius:4px;background:#555}
.sg54{padding:14px 0;border-top:1px solid var(--line)}.sh54{display:flex;flex-wrap:wrap;gap:4px 10px;align-items:center;font-size:13px;margin-bottom:6px}.sh54>i{width:8px;height:8px;border-radius:50%}.sh54 b{font-weight:600}.sh54 .lk52{margin-left:auto}.run54{background:#E3EEFF!important;color:#1D4ED8!important}
.wn54{color:#B45309;font-size:12.5px}.sl54 td{vertical-align:top}
.sd54{border-top:1px solid var(--line);margin-top:6px;padding-top:10px}.sd54 summary,.lg54 summary{cursor:pointer;font-size:12.5px;font-weight:600;color:var(--ink2)}.lg54{margin-top:22px;border-top:1px dashed var(--line-2);padding-top:12px}
.ov54{background:#FEF7EC;border-radius:14px;padding:12px 14px;margin-bottom:14px;font-size:13px;line-height:1.6}.ov54>b{color:#B45309;font-weight:600}.og54{margin-top:6px}.og54 ul{margin:0;padding-left:18px;list-style:disc}.og54 li b{font-weight:600}
.qr54{display:grid;grid-template-columns:minmax(0,2.2fr) minmax(0,1.2fr) minmax(0,.8fr) minmax(0,1.2fr) minmax(0,1.1fr) 30px;gap:6px;margin-bottom:8px;align-items:start}.f52 .qr54 input,.f52 .qr54 select{padding:9px 10px}.qr54>button{height:38px;color:var(--ink3)}
html.dark .ov54{background:rgba(240,170,80,.12)}html.dark .ov54>b,html.dark .wn54{color:#F3B562}html.dark .run54{background:rgba(96,150,255,.2)!important;color:#A9C5FF!important}html.dark .lg48 .k.slt{background:#aaa}
@media(max-width:760px){.qr54{grid-template-columns:minmax(0,1fr) minmax(0,1fr) 34px;padding-bottom:10px;border-bottom:1px solid var(--line)}.qr54 .q1{grid-column:1/3}.qr54>button{grid-column:3;grid-row:1}.qr54 [data-q=c],.qr54 [data-q=p]{grid-column:1}.qr54 [data-q=dc],.qr54 [data-q=code]{grid-column:2}.f52 .g2:has([type=datetime-local]){grid-template-columns:minmax(0,1fr)}}
`; document.head.appendChild(css);
window.addEventListener('pb-auth', listen); if (F && F.ST.ready) listen();
})();
