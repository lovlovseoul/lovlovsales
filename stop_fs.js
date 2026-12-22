// v83 (12/22 국주): 판매중단 · 소진 후 종료 · 리오더 안 함 목록을 MD팀이 그룹웨어에서 직접 추가·수정
// - 기본값 = stop.json (파일) ← Firestore promos/stoplist (kind:'stoplist', items{키: {n,k,c[],t,since,ro,off,by,at}}) 가 같은 상품이면 이김, off = 목록에서 뺌
// - 고치기: MD팀 · 관리자 (Firestore 규칙의 canPromo — 행사·특가와 같은 권한이라 규칙 변경 없음). 보기: 전 직원
// - window.PBSTOP: items() · find(이름, 컬러) · on(fn) · open(이름) — 현재고 검색(stock.html)과 다른 iframe 페이지(stopmark.js)가 부모 창의 이것을 씀
(function () {
'use strict';
const X = window.PBX, F = window.PBFS, T = X && X.pfs; if (!X || !F) return;
const KINDS = ['판매중단', '소진 후 종료', '리오더 안 함'], LID = 'stoplist';
const E = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const nz = s => String(s || '').toLowerCase().replace(/\[.*?\]/g, '').replace(/[\s\-_·.,%()\/]+/g, '');
const tx = (s, n) => String(s == null ? '' : s).slice(0, n);
const today = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const Q = { base: null, doc: null, upd: null, err: '' }, subs = new Set(); let un = null, merged = [];

const nItem = x => ({ n: tx(x && x.n, 120).trim(), k: KINDS.includes(x && x.k) ? x.k : '판매중단', c: (Array.isArray(x && x.c) ? x.c : []).map(c => tx(c, 40)).filter(Boolean).slice(0, 30), t: tx(x && x.t, 300), since: tx(x && x.since, 10), ro: !!(x && x.ro), off: !!(x && x.off), by: tx(x && x.by, 40), at: tx(x && x.at, 16) });
const nDoc = d => { const o = {}; Object.keys((d && d.items) || {}).slice(0, 600).forEach(k => { const v = nItem(d.items[k]); if (v.n) o[nz(v.n)] = v; }); return { items: o }; };

function rebuild() {
  const B = {}; ((Q.base && Q.base.items) || []).forEach(x => { const v = nItem(x); if (v.n) B[nz(v.n)] = { ...v, src: 'file' }; });
  const D = (Q.doc && Q.doc.items) || {}; Object.keys(D).forEach(k => { if (D[k].off) delete B[k]; else B[k] = { ...D[k], src: 'doc' }; });
  merged = Object.values(B).sort((a, b) => KINDS.indexOf(a.k) - KINDS.indexOf(b.k) || (b.since || '').localeCompare(a.since || '') || a.n.localeCompare(b.n));
  subs.forEach(f => { try { f(); } catch (e) {} }); window.dispatchEvent(new Event('pb-stop'));
  const dr = document.querySelector('.drawer.on[data-st83]'); if (dr && !dr.querySelector('.f83.ed')) drawList(dr);
}
fetch('stop.json?v=' + Date.now()).then(r => r.json()).then(j => { Q.base = j; rebuild(); }).catch(() => { Q.base = { items: [] }; Q.err = 'stop.json 을 못 불러왔어요'; rebuild(); });
function listen() {
  if (un) { un(); un = null; } Q.doc = null; if (!(F.ST && F.ST.staff)) return rebuild();
  un = F.fs.onSnapshot(F.fs.doc(F.db, 'promos', LID), s => { const v = s.exists() ? s.data() : null; Q.doc = v && v.kind === 'stoplist' ? nDoc(v) : null; Q.upd = v && v.upd ? { n: v.upd.name || '', at: v.updatedAt } : null; rebuild(); }, e => { Q.err = e.code || e.message; rebuild(); });
}
['pb-auth', 'pb-org'].forEach(x => window.addEventListener(x, () => { if (!un && F.ST && F.ST.staff) listen(); }));
listen();

const items = () => merged.slice();
const ready = () => !!Q.base;
function find(n, c) { const k = nz(n), x = merged.find(y => nz(y.n) === k); if (!x) return null; if (c != null && c !== '' && x.c.length && !x.c.map(nz).includes(nz(c))) return null; return x; }
const can = () => !!(T && T.can && T.can());
const prodNames = () => { const P = X.DATA && X.DATA.stock && X.DATA.stock.P; return P ? Object.keys(P).sort() : []; };
const colorsOf = n => { const P = X.DATA && X.DATA.stock && X.DATA.stock.P, p = P && (P[n] || P[Object.keys(P).find(k => nz(k) === nz(n))]); return p ? [...new Set((p.o || []).map(o => o.c).filter(Boolean))] : []; };
const lab = x => x.k + (x.c.length ? ' · ' + x.c.join(', ') : '');
const KC = { '판매중단': 'k1', '소진 후 종료': 'k2', '리오더 안 함': 'k3' };

// ---------- 관리 화면 (오른쪽 서랍)
function open(name) {
  const dr = F.drawer(); dr.dataset.n50 = ''; dr.dataset.ap68 = ''; dr.dataset.st83 = '1';
  drawList(dr); requestAnimationFrame(() => dr.classList.add('on'));
  if (name) form(dr, find(name) || { n: name, k: '소진 후 종료', c: [], t: '' });
}
function drawList(dr) {
  const L = items(), G = KINDS.map(k => [k, L.filter(x => x.k === k)]);
  dr.innerHTML = '<button class="x" aria-label="닫기">✕</button><div class="hd"><h2 style="font-size:18px;font-weight:600">판매중단 · 소진 후 종료 관리</h2><div class="sm muted">여기 올린 상품은 현재고 검색 · 홈 리오더 · 재고 알림 · 판매 · 가격 비교 · 입고·예발 보드 등 상품 이름이 나오는 곳에 표시돼요. ' + (can() ? 'MD팀 · 관리자가 추가·수정할 수 있어요.' : '추가·수정은 MD팀 · 관리자만 할 수 있어요.') + (Q.upd && Q.upd.n ? ' · 마지막 수정 ' + E(Q.upd.n) : '') + '</div></div>'
    + '<div class="bd f50">' + (can() ? '<button class="btn pri" id="a83" type="button">+ 상품 추가</button>' : '') + '<div id="fw83"></div>'
    + G.map(([k, a]) => '<h4 class="ph4" style="margin-top:16px">' + k + ' <span class="pill">' + a.length + '</span></h4>' + (a.length ? '<div class="l83">' + a.map(x => '<div class="r83"><div><b>' + E(x.n) + '</b>' + (x.c.length ? ' <span class="c83">' + E(x.c.join(', ')) + '</span>' : '') + '<div class="sm muted">' + [x.t, x.since ? x.since.slice(5).replace('-', '/') : '', x.src === 'doc' ? (x.by ? x.by : '') : '기본 목록'].filter(Boolean).map(E).join(' · ') + '</div></div>' + (can() ? '<button type="button" class="btn" data-e83="' + E(x.n) + '">수정</button>' : '') + '</div>').join('') + '</div>' : '<div class="sm muted">없음</div>')).join('')
    + (Q.err ? '<div class="sm muted" style="margin-top:12px">불러오기 오류: ' + E(Q.err) + '</div>' : '') + '</div>';
  dr.querySelector('.x').onclick = () => { dr.classList.remove('on'); delete dr.dataset.st83; };
  const a = dr.querySelector('#a83'); if (a) a.onclick = () => form(dr, null);
  dr.querySelectorAll('[data-e83]').forEach(b => { b.onclick = () => form(dr, find(b.dataset.e83)); });
}
function form(dr, x) {
  const w = dr.querySelector('#fw83'); if (!w || !can()) return; const isNew = !x || !find(x.n); x = x ? nItem(x) : nItem({ k: '소진 후 종료' });
  const P = prodNames();
  w.innerHTML = '<div class="f83 ed"><label for="n83">상품명</label><input id="n83" list="dl83" value="' + E(x.n) + '" placeholder="예: 무스탕 트러커 햇" autocomplete="off"' + (isNew ? '' : ' readonly') + '><datalist id="dl83">' + P.map(n => '<option value="' + E(n) + '">').join('') + '</datalist>'
    + '<label>구분</label><div class="kd59" id="k83">' + KINDS.map(k => '<button type="button" class="chip' + (k === x.k ? ' on' : '') + '" data-k83="' + k + '">' + k + '</button>').join('') + '</div>'
    + '<label>컬러 <span class="muted" style="font-weight:400">(일부 옵션만일 때 — 안 고르면 상품 전체)</span></label><div class="kd59" id="c83"></div>'
    + '<label for="t83">메모</label><input id="t83" maxlength="300" value="' + E(x.t) + '" placeholder="예: 다 팔리면 판매중단 · 리오더 없음">'
    + '<div class="err" id="e83"></div><div style="display:flex;gap:8px;margin-top:6px;flex-wrap:wrap"><button class="btn pri" id="s83" type="button">저장</button><button class="btn" id="x83" type="button">취소</button>' + (isNew ? '' : '<button class="btn" id="d83" type="button" style="margin-left:auto;color:#B42318">목록에서 빼기</button>') + '</div></div>';
  let k = x.k, C = new Set(x.c);
  const drawC = () => { const n = w.querySelector('#n83').value.trim(), L = [...new Set(colorsOf(n).concat([...C]))]; w.querySelector('#c83').innerHTML = L.length ? L.map(c => '<button type="button" class="chip' + (C.has(c) ? ' on' : '') + '" data-c83="' + E(c) + '">' + E(c) + '</button>').join('') : '<span class="sm muted">재고 데이터에 컬러가 없어요 (상품 전체로 저장)</span>'; };
  drawC(); w.querySelector('#n83').oninput = drawC;
  w.querySelector('#k83').onclick = e => { const b = e.target.closest('[data-k83]'); if (!b) return; k = b.dataset.k83; w.querySelectorAll('[data-k83]').forEach(y => y.classList.toggle('on', y === b)); };
  w.querySelector('#c83').onclick = e => { const b = e.target.closest('[data-c83]'); if (!b) return; const c = b.dataset.c83; C.has(c) ? C.delete(c) : C.add(c); b.classList.toggle('on', C.has(c)); };
  w.querySelector('#x83').onclick = () => { w.innerHTML = ''; };
  const er = m => { w.querySelector('#e83').textContent = m; };
  const run = async (mk, line) => {
    er('저장 중…'); w.querySelectorAll('button').forEach(b => { b.disabled = true; });
    try { await T.save(LID, cur => { const it = { ...((cur && cur.items) || {}) }; const v = mk(); it[nz(v.n)] = v; return { next: { items: it }, lines: [line] }; }, { n: nDoc, x: { kind: 'stoplist' } }); w.innerHTML = ''; drawList(dr); T.toast && T.toast('저장했어요 — 표시는 바로 바뀌어요'); }
    catch (e) { er(T.errTxt ? T.errTxt(e) : '저장 실패: ' + (e.code || e.message)); w.querySelectorAll('button').forEach(b => { b.disabled = false; }); }
  };
  const me = () => (F.nameOf && F.ST.user ? F.nameOf(F.ST.user) : '');
  w.querySelector('#s83').onclick = () => { const n = w.querySelector('#n83').value.trim(); if (!n) return er('상품명을 넣어 주세요.'); const t = w.querySelector('#t83').value.trim();
    const old = find(n); run(() => nItem({ n, k, c: [...C], t, since: old && old.since && old.k === k ? old.since : today(), ro: false, by: me() + ' ' + today().slice(5).replace('-', '/'), at: new Date().toISOString().slice(0, 16) }), (old ? '수정' : '추가') + ' · ' + n + ' · ' + k + (C.size ? ' (' + [...C].join(', ') + ')' : '') + (t ? ' · ' + t : '')); };
  const d = w.querySelector('#d83'); if (d) d.onclick = () => { if (!d.dataset.sure) { d.dataset.sure = 1; d.textContent = '한 번 더 누르면 빠져요'; return; } run(() => nItem({ ...x, off: true, by: me() + ' ' + today().slice(5).replace('-', '/'), at: new Date().toISOString().slice(0, 16) }), '목록에서 뺌 · ' + x.n); };
  w.querySelector('#n83').focus();
}
document.addEventListener('click', e => { const b = e.target.closest('[data-stop83]'); if (b) { e.preventDefault(); open(b.dataset.stop83 || ''); } });

// ---------- 그룹웨어 화면 안 상품 이름 옆 표시 (stopmark.js 와 같은 방식, #page 안)
const st = document.createElement('style'); st.textContent = `.l83{display:flex;flex-direction:column}.r83{display:flex;align-items:center;gap:10px;padding:9px 0;border-top:1px solid var(--line)}.r83>div{flex:1;min-width:0}.r83 b{font-weight:600}.c83{font-size:11.5px;color:var(--ink2);margin-left:4px}.f83{padding:12px 14px;border-radius:14px;background:var(--card-2);margin:12px 0}
.stp83{display:inline-block;margin-left:6px;padding:1px 7px;border-radius:999px;font-size:10.5px;font-weight:600;line-height:1.6;vertical-align:1px;white-space:nowrap;background:#B42318;color:#fff}.stp83.k2{background:#FDE7E4;color:#B42318}.stp83.k3{background:rgba(17,17,17,.08);color:var(--ink2)}html.dark .stp83.k2{background:rgba(180,35,24,.25);color:#FDA29B}html.dark .stp83.k3{background:rgba(255,255,255,.12)}`;
document.head.appendChild(st);
function mark(root) {
  if (!root || !merged.length) return; const M = {}; merged.forEach(x => { M[nz(x.n)] = x; });
  root.querySelectorAll('.stp83').forEach(b => b.remove());
  root.querySelectorAll('b,strong,td,span,a,i,div,p,h3,h4').forEach(el => {
    if (el.childElementCount || el.closest('.ev,.cal,input,textarea,select,option,[data-nostp],.drawer,.stp83,.ro28')) return; const t = (el.textContent || '').trim(); if (!t || t.length > 40) return;
    const x = M[nz(t.replace(/^[▸▾•·\s]+/, ''))]; if (!x) return;
    const s = document.createElement('span'); s.className = 'stp83 ' + KC[x.k]; s.textContent = x.c.length ? x.k + ' · 일부' : x.k; s.title = lab(x) + (x.t ? ' — ' + x.t : ''); el.insertAdjacentElement('afterend', s);
  });
}
let mt = null, busy = false;
const remark = () => { clearTimeout(mt); mt = setTimeout(() => { const pg = document.getElementById('page'); if (!pg) return; busy = true; mark(pg); setTimeout(() => { busy = false; }, 0); }, 250); };
const pg0 = document.getElementById('page'); if (pg0) new MutationObserver(ms => { if (busy) return; if (ms.every(m => [...m.addedNodes, ...m.removedNodes].every(n => n.nodeType === 1 && n.classList && n.classList.contains('stp83')))) return; remark(); }).observe(pg0, { childList: true, subtree: true });
window.addEventListener('pb-stop', remark);

window.PBSTOP = { items, find, ready, on: f => { subs.add(f); return () => subs.delete(f); }, open, can, mark, kinds: KINDS };
})();
