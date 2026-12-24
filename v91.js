// v91 (12/24 국주 "전부 해줘") — 그룹웨어 디벨롭 묶음
// 1) 채널 작업 요청 실제로 (Firestore promos/chtasks · 규칙 변경 없음 — 행사·특가와 같은 MD팀 권한)
// 2) 판매중단 누르면 '채널 품절 요청도 만들까요?' → 채널 작업 요청
// 3) 재무팀 요청 처리 상태 (접수 → 처리 중 → 완료) — 재무팀·관리자 본인 users 문서에 저장 (규칙 변경 없음)
// 4) 1월 할 일 예약 → 홈 맨 위 '나한테 온 것'
// 5) 디자인: 예시·예정 메뉴 접기 · 새로고침 버튼 · 언어 선택을 사이드바 설정으로 · 빈 카드 한 줄 · 캘린더 칸 +N · 안에 띄우는 화면 제목·설명 맞추기
(function () {
'use strict';
const X = window.PBX, F = window.PBFS; if (!X || !F) return;
const E = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const $ = (s, r) => (r || document).querySelector(s), $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
const ymd = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const today = () => ymd(new Date()), md = s => s ? (+s.slice(5, 7)) + '/' + (+s.slice(8, 10)) : '';
const ST = F.ST, mail = () => (F.myEmail ? F.myEmail() : '') || '', T = () => X.pfs;
const toast = s => { const t = T(); if (t && t.toast) t.toast(s); };
const css = (id, s) => { if (document.getElementById(id)) return; const c = document.createElement('style'); c.id = id; c.textContent = s; document.head.appendChild(c); };

// ================= 1) 채널 작업 요청 =================
const CHS = ['W컨셉', '29CM', '무신사', '롯데온', '지그재그', '퀸잇', '자사몰', '네이버', 'SSF', '레세터 무신사'];
const KINDS = ['품절', '판매 재개', '예발', '가격 변경', '배송 변경', '기타'], KC = { '품절': 'no', '판매 재개': 'ok', '예발': 'run', '가격 변경': 'wait', '배송 변경': 'wait', '기타': '' };
const tx = (s, n) => String(s == null ? '' : s).slice(0, n);
const nTask = x => { const ch = {}, dn = {}; CHS.forEach(c => { const v = x && x.ch && x.ch[c]; if (v === 0 || v === 1 || v === 2) ch[c] = v; const d = x && x.dn && x.dn[c]; if (d && d.n) dn[c] = { n: tx(d.n, 30), at: tx(d.at, 16) }; });
  return { k: KINDS.includes(x && x.k) ? x.k : '기타', n: tx(x && x.n, 120).trim(), c: tx(x && x.c, 80), t: tx(x && x.t, 400), due: /^\d{4}-\d{2}-\d{2}$/.test(x && x.due) ? x.due : '', by: tx(x && x.by, 30), at: tx(x && x.at, 16), src: tx(x && x.src, 20), ch, dn, del: !!(x && x.del) }; };
const nCT = d => { const it = {}; Object.keys((d && d.items) || {}).slice(0, 400).forEach(k => { const v = nTask(d.items[k]); if (v.n || v.t) it[k] = v; }); const own = {}; CHS.forEach(c => { const e = d && d.own && d.own[c]; if (e) own[c] = tx(e, 80).toLowerCase(); }); return { items: it, own }; };
const CQ = { doc: null, on: false, err: '' }; let cun = null; const csubs = new Set();
function clisten() { if (cun) { cun(); cun = null; } CQ.doc = null; CQ.on = false; if (!(ST && ST.staff)) return cpaint();
  cun = F.fs.onSnapshot(F.fs.doc(F.db, 'promos', 'chtasks'), s => { const v = s.exists() ? s.data() : null; CQ.doc = v && v.kind === 'chtasks' ? nCT(v) : { items: {}, own: {} }; CQ.on = true; CQ.err = ''; cpaint(); }, e => { CQ.err = e.code || e.message; CQ.on = false; cpaint(); }); }
['pb-auth', 'pb-org'].forEach(x => window.addEventListener(x, () => { if (!cun && ST && ST.staff) clisten(); }));
setTimeout(() => { if (!cun && ST && ST.staff) clisten(); }, 1500);
const canCT = () => { const t = T(); return !!(t && t.can && t.can()); };
const late = t => !!(t.due && t.due < today() && !isDone(t));   // v92: 마감 지남
const tasks = () => Object.keys((CQ.doc && CQ.doc.items) || {}).map(id => ({ id, ...CQ.doc.items[id] })).filter(t => !t.del).sort((a, b) => (late(b) - late(a)) || (b.at || '').localeCompare(a.at || ''));
const own = () => (CQ.doc && CQ.doc.own) || {};
const pend = t => CHS.filter(c => t.ch[c] === 0), isDone = t => Object.keys(t.ch).length > 0 && !pend(t).length;
const mineOpen = () => { const m = mail(), O = own(); return tasks().filter(t => pend(t).some(c => O[c] === m)); };
const stamp = () => { const u = ST && ST.user; return (u ? (F.nameOf ? F.nameOf(u) : u.email) : '') ; };
const nowS = () => new Date().toISOString().slice(0, 16);
async function ctSave(mut, line) { const t = T(); if (!t || !t.save) throw new Error('잠깐 뒤 다시 눌러 주세요'); await t.save('chtasks', cur => { const d = cur || { items: {}, own: {} }; const next = mut({ items: { ...(d.items || {}) }, own: { ...(d.own || {}) } }); return { next, lines: [line] }; }, { n: nCT, x: { kind: 'chtasks' } }); }
const newId = () => 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
async function ctAdd(o) { const id = newId(), ch = {}; (o.chs && o.chs.length ? o.chs : CHS).forEach(c => { ch[c] = 0; }); const v = nTask({ ...o, ch, by: stamp(), at: nowS() });
  await ctSave(d => { d.items[id] = v; return d; }, '채널 작업 추가 · ' + v.k + ' · ' + v.n); return id; }
async function ctMark(id, c, v) { await ctSave(d => { const t = d.items[id]; if (!t) return d; const x = { ...t, ch: { ...t.ch, [c]: v }, dn: { ...(t.dn || {}) } }; if (v === 0) delete x.dn[c]; else x.dn[c] = { n: stamp(), at: nowS() }; d.items[id] = x; return d; }, '채널 작업 ' + (v === 1 ? '완료' : v === 2 ? '해당 없음' : '되돌림') + ' · ' + c); }
async function ctDel(id) { await ctSave(d => { if (d.items[id]) d.items[id] = { ...d.items[id], del: true }; return d; }, '채널 작업 지움 · ' + id); }
async function ctEdit(id, o) { await ctSave(d => { const t = d.items[id]; if (!t) return d; const ch = {}, dn = {}; o.chs.forEach(c => { ch[c] = t.ch && t.ch[c] != null ? t.ch[c] : 0; if (t.dn && t.dn[c]) dn[c] = t.dn[c]; }); d.items[id] = { ...t, k: o.k, n: o.n, c: o.c, t: o.t, due: o.due, ch, dn }; return d; }, '채널 작업 고침 · ' + o.n); }
async function ctMine(id) { const O = own(), m = mail(); await ctSave(d => { const t = d.items[id]; if (!t) return d; const x = { ...t, ch: { ...t.ch }, dn: { ...(t.dn || {}) } }; Object.keys(x.ch).forEach(c => { if (x.ch[c] === 0 && O[c] === m) { x.ch[c] = 1; x.dn[c] = { n: stamp(), at: nowS() }; } }); d.items[id] = x; return d; }, '채널 작업 내 채널 완료 · ' + id); }
async function ctOwn(O) { await ctSave(d => { d.own = O; return d; }, '채널 담당 바꿈'); }

let CF = 'open';
function cpage() {
  const L = tasks(), m = mail(), O = own(), mine = L.filter(t => pend(t).some(c => O[c] === m));
  const tabs = [['open', '진행 중', L.filter(t => !isDone(t)).length], ['mine', '내 담당', mine.length], ['done', '완료', L.filter(isDone).length], ['all', '전체', L.length]];
  const act = '<div class="tabs" id="ct91t">' + tabs.map(t => '<button type="button" class="' + (CF === t[0] ? 'on' : '') + '" data-ct91f="' + t[0] + '">' + t[1] + '<span class="n">' + t[2] + '</span></button>').join('') + '</div><span id="ct92a" style="display:contents"' + (canCT() ? '' : ' hidden') + '><button type="button" class="btn" data-ct91own>채널 담당</button><button type="button" class="btn pri" data-ct91new>' + (X.ic ? X.ic('plus') : '') + '작업 요청</button></span>';
  return X.ph({ crumb: X.crumbOf ? X.crumbOf('chtask') : '채널 작업 요청', title: '채널 작업 요청', desc: '품절·판매 재개·예발·가격 변경을 한 건으로 올리면 채널마다 칸이 생기고, 처리한 사람이 체크해요. 판매 상태를 \'판매중단\'으로 바꾸면 품절 요청을 바로 만들 수 있어요.', act }) + '<div id="ct91">' + clist() + '</div>';
}
function clist() {
  if (!ST || !ST.staff) return '<div class="c"><div class="empty50">회사 계정으로 로그인하면 보여요.</div></div>';
  if (CQ.err) return '<div class="c"><div class="empty50">불러오지 못했어요: ' + E(CQ.err) + '</div></div>'; if (!CQ.on) return '<div class="c"><div class="empty50">불러오는 중…</div></div>';
  const O = own(), m = mail(), L = tasks().filter(t => CF === 'all' ? true : CF === 'done' ? isDone(t) : CF === 'mine' ? pend(t).some(c => O[c] === m) : !isDone(t)), ed = canCT();
  const nm = e => e ? (F.nameByEmail ? F.nameByEmail(e) : e) : '';
  if (!L.length) return '<div class="c"><div class="empty50">' + (CF === 'done' ? '완료된 작업이 없어요.' : CF === 'mine' ? '내 담당 채널에 남은 작업이 없어요.' + (Object.keys(O).length ? '' : ' (채널 담당을 먼저 정해 주세요)') : '남은 작업이 없어요.') + '</div></div>';
  return '<div class="c"><div class="tblw ct91w"><table class="dense ct91"><tr><th>종류</th><th>대상</th><th>요청</th>' + CHS.map(c => '<th class="cc" title="' + E(c + (O[c] ? ' · 담당 ' + nm(O[c]) : '')) + '">' + E(c.replace('레세터 ', '레세터<br>')).replace('&lt;br&gt;', '<br>') + (O[c] ? '<div class="ow">' + E(nm(O[c]).slice(-2)) + '</div>' : '') + '</th>').join('') + '<th>상태</th>' + (ed ? '<th></th>' : '') + '</tr>'
    + L.map(t => { const p = pend(t), d = isDone(t); const mineP = p.filter(c => O[c] === m); return '<tr' + (d ? ' class="dn91"' : late(t) ? ' class="lt92"' : '') + '><td class="nw"><span class="pill ' + (KC[t.k] || '') + '">' + E(t.k) + '</span></td><td class="pn">' + (ed ? '<button type="button" class="ed92" data-ct92e="' + t.id + '" title="고치기">' + E(t.n) + '</button>' : '<b>' + E(t.n) + '</b>') + (mineP.length > 1 && ed ? '<button type="button" class="mn92" data-ct92m="' + t.id + '">내 채널 ' + mineP.length + '곳 완료</button>' : '') + (t.c ? '<div class="sm muted">' + E(t.c) + '</div>' : '') + (t.t ? '<div class="sm muted">' + E(t.t) + '</div>' : '') + '</td><td class="sm nw">' + E(t.by) + '<div class="muted">' + md(t.at) + (t.due ? ' · <span class="' + (late(t) ? 'lt92d' : '') + '">마감 ' + md(t.due) + (late(t) ? ' 지남' : '') + '</span>' : '') + '</div></td>'
      + CHS.map(c => { const v = t.ch[c], dn = t.dn[c]; if (v == null) return '<td class="cc muted">·</td>'; const lab = v === 1 ? '✓' : v === 2 ? '–' : '○'; return '<td class="cc"><button type="button" class="ck91 s' + v + '"' + (ed ? '' : ' disabled') + ' data-ct91k="' + t.id + '|' + E(c) + '" title="' + E(c + ' · ' + (v === 1 ? '완료' + (dn ? ' ' + dn.n + ' ' + md(dn.at) : '') : v === 2 ? '해당 없음' : '대기 — 누르면 완료 · 한 번 더 누르면 해당 없음')) + '">' + lab + '</button></td>'; }).join('')
      + '<td class="nw">' + (d ? '<span class="pill ok">완료</span>' : '<span class="pill wait">' + p.length + '곳 남음</span>') + '</td>' + (ed ? '<td><button type="button" class="lk91" data-ct91del="' + t.id + '">지우기</button></td>' : '') + '</tr>'; }).join('') + '</table></div>'
    + mcards(L, O, m, ed)
    + '<div class="sm muted" style="margin-top:8px">○ 대기 → 누르면 ✓ 완료 → 한 번 더 누르면 – 해당 없음 → 다시 누르면 대기 · 고치기는 MD팀 · 관리자</div></div>';
}
// v92: 폰에서는 표 대신 카드 (채널 칩을 눌러 체크)
function mcards(L, O, m, ed) { return '<div class="ct92m">' + L.map(t => { const p = pend(t), d = isDone(t), mineP = p.filter(c => O[c] === m);
  return '<div class="cd92' + (d ? ' dn91' : late(t) ? ' lt92' : '') + '"><div class="h"><span class="pill ' + (KC[t.k] || '') + '">' + E(t.k) + '</span>' + (ed ? '<button type="button" class="ed92" data-ct92e="' + t.id + '">' + E(t.n) + '</button>' : '<b>' + E(t.n) + '</b>') + '<span class="st">' + (d ? '완료' : p.length + '곳 남음') + '</span></div>'
    + (t.c || t.t ? '<div class="sm muted">' + E([t.c, t.t].filter(Boolean).join(' · ')) + '</div>' : '') + '<div class="sm muted">' + E(t.by) + ' ' + md(t.at) + (t.due ? ' · <span class="' + (late(t) ? 'lt92d' : '') + '">마감 ' + md(t.due) + (late(t) ? ' 지남' : '') + '</span>' : '') + '</div>'
    + '<div class="cs">' + Object.keys(t.ch).sort((a, b) => CHS.indexOf(a) - CHS.indexOf(b)).map(c => { const v = t.ch[c]; return '<button type="button" class="cp92 s' + v + (O[c] === m ? ' me' : '') + '"' + (ed ? '' : ' disabled') + ' data-ct91k="' + t.id + '|' + E(c) + '">' + (v === 1 ? '✓ ' : v === 2 ? '– ' : '') + E(c) + '</button>'; }).join('') + '</div>'
    + (mineP.length > 1 && ed ? '<button type="button" class="mn92" data-ct92m="' + t.id + '">내 채널 ' + mineP.length + '곳 완료</button>' : '') + '</div>'; }).join('') + '</div>'; }
css('css92m', '.ct92m{display:none}@media(max-width:760px){.ct91w{display:none}.ct92m{display:grid;gap:10px}}.cd92{padding:12px 14px;border-radius:16px;background:var(--card-2,rgba(17,17,17,.04))}.cd92.lt92{box-shadow:inset 3px 0 0 #D92D20}.cd92.dn91{opacity:.55}.cd92 .h{display:flex;align-items:center;gap:8px;margin-bottom:4px}.cd92 .h .st{margin-left:auto;font-size:12px;color:var(--ink2);white-space:nowrap}.cd92 .cs{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}.cp92{font:inherit;font-size:12px;padding:6px 11px;border-radius:999px;border:1.5px solid var(--line-2,rgba(17,17,17,.18));background:var(--card,#fff);cursor:pointer}.cp92.me{border-color:#111}.cp92.s1{background:#111;color:#fff;border-color:#111}.cp92.s2{background:transparent;color:var(--ink2);border-style:dashed}html.dark .cp92.s1{background:#f4f4f2;color:#111}');
function cpaint() {
  const I = X.ITEM && X.ITEM.chtask; if (I) { I.st = null; const n = ST && ST.staff && CQ.on ? mineOpen().length || tasks().filter(t => !isDone(t)).length : 0; if (I.bd !== (n || 0)) { I.bd = n || 0; if (X.menu) try { X.menu(); } catch (e) {} } }
  csubs.forEach(f => { try { f(); } catch (e) {} });
  if (X.cur && X.cur.id === 'chtask') { const ab = $('#ct92a'); if (ab) ab.hidden = !canCT();   // v92: 권한 정보가 늦게 오면 버튼이 안 보이던 것
    const el = $('#ct91'); if (el) el.innerHTML = clist(); $$('#ct91t [data-ct91f]').forEach(b => { const k = b.dataset.ct91f, L = tasks(), O = own(), m = mail(), n = k === 'all' ? L.length : k === 'done' ? L.filter(isDone).length : k === 'mine' ? L.filter(t => pend(t).some(c => O[c] === m)).length : L.filter(t => !isDone(t)).length, s = b.querySelector('.n'); if (s) s.textContent = n; }); }
}
X.R.chtask = cpage; if (X.A) X.A.chtask = () => cpaint();
if (X.ITEM && X.ITEM.chtask) { X.ITEM.chtask.st = null; try { X.menu(); } catch (e) {} }
// 처음부터 #chtask로 열었으면 예시 화면이 먼저 그려졌으니 다시 그림
if (X.cur && X.cur.id === 'chtask' && !document.getElementById('ct91')) { try { X.go('chtask'); } catch (e) {} }
function cform(pre) {
  const t = T(); if (!t || !t.dr_) return; pre = pre || {};
  const D = t.dr_(pre.id ? '채널 작업 고치기' : '채널 작업 요청', pre.id ? '이미 체크한 채널은 그대로 두고, 새로 고른 채널만 대기로 생겨요' : '채널마다 칸이 생기고 처리한 사람이 체크해요', '<label>종류</label><select id="cf91k">' + KINDS.map(k => '<option' + (k === (pre.k || '품절') ? ' selected' : '') + '>' + k + '</option>').join('') + '</select>'
    + '<label>상품</label><input id="cf91n" value="' + E(pre.n || '') + '" placeholder="상품명 (재고 이름)" list="cf91l"><datalist id="cf91l">' + ((X.DATA && X.DATA.stock && X.DATA.stock.P) ? Object.keys(X.DATA.stock.P).slice(0, 800).map(n => '<option value="' + E(n) + '">').join('') : '') + '</datalist>'
    + '<label>컬러·옵션 <span class="muted" style="font-weight:400">(전체면 비워 두기)</span></label><input id="cf91c" value="' + E(pre.c || '') + '" placeholder="예: MELANGE GREY">'
    + '<label>채널</label><div class="ch91">' + CHS.map(c => '<label><input type="checkbox" value="' + E(c) + '"' + (!pre.chs || pre.chs.includes(c) ? ' checked' : '') + '> ' + E(c) + '</label>').join('') + '</div>'
    + '<label>마감 <span class="muted" style="font-weight:400">(선택)</span></label><input id="cf91d" type="date" value="' + E(pre.due || '') + '">'
    + '<label>메모</label><textarea id="cf91t" rows="3" placeholder="예: 소진 후 종료 · 재입고 없음">' + E(pre.t || '') + '</textarea><div class="err" id="cf91e" role="alert"></div><div class="row50"><button type="button" class="btn pri" id="cf91s">' + (pre.id ? '저장' : '올리기') + '</button><button type="button" class="btn" id="cf91x">취소</button></div>');
  const err = m => { $('#cf91e').textContent = m || ''; };
  $('#cf91x').onclick = () => D.classList.remove('on');
  $('#cf91s').onclick = async () => { const n = $('#cf91n').value.trim(), chs = $$('.ch91 input:checked', D).map(i => i.value); if (!n) return err('상품을 적어 주세요.'); if (!chs.length) return err('채널을 하나 이상 골라 주세요.'); const b = $('#cf91s'); b.disabled = true; err('저장 중…');
    const o = { k: $('#cf91k').value, n, c: $('#cf91c').value.trim(), chs, due: $('#cf91d').value, t: $('#cf91t').value.trim(), src: pre.src || '' };
    try { if (pre.id) { await ctEdit(pre.id, o); toast('고쳤어요'); } else { await ctAdd(o); toast('채널 작업 요청을 올렸어요'); } D.classList.remove('on'); } catch (e) { b.disabled = false; err(t.errTxt ? t.errTxt(e) : '저장 실패'); } };
}
function oform() {
  const t = T(); if (!t || !t.dr_) return; const O = own(), md_ = Object.keys((ST && ST.users) || {}).map(k => ST.users[k]).filter(u => u && u.email).sort((a, b) => ((F.teamOf && F.teamOf((a.email || '').toLowerCase()) === 'md') ? 0 : 1) - ((F.teamOf && F.teamOf((b.email || '').toLowerCase()) === 'md') ? 0 : 1) || String(a.name || '').localeCompare(String(b.name || '')));
  const ppl = [['', '— 없음 —']].concat(md_.map(u => [(u.email || '').toLowerCase(), u.name || u.email]));
  const D = t.dr_('채널 담당', '채널마다 처리할 사람 — \'내 담당\' 탭과 홈 \'나한테 온 것\'에 쓰여요', CHS.map(c => '<label>' + E(c) + '</label><select data-ow91="' + E(c) + '">' + ppl.map(p => '<option value="' + E(p[0]) + '"' + (O[c] === p[0] ? ' selected' : '') + '>' + E(p[1]) + '</option>').join('') + '</select>').join('') + '<div class="err" id="of91e" role="alert"></div><div class="row50"><button type="button" class="btn pri" id="of91s">저장</button><button type="button" class="btn" id="of91x">취소</button></div>');
  $('#of91x').onclick = () => D.classList.remove('on');
  $('#of91s').onclick = async () => { const N = {}; $$('[data-ow91]', D).forEach(s => { if (s.value) N[s.dataset.ow91] = s.value; }); $('#of91e').textContent = '저장 중…'; try { await ctOwn(N); D.classList.remove('on'); toast('채널 담당을 저장했어요'); } catch (e) { $('#of91e').textContent = t.errTxt ? t.errTxt(e) : '저장 실패'; } };
}
document.addEventListener('click', async e => {
  const f = e.target.closest('[data-ct91f]'); if (f) { CF = f.dataset.ct91f; $$('#ct91t button').forEach(b => b.classList.toggle('on', b === f)); const el = $('#ct91'); if (el) el.innerHTML = clist(); return; }
  if (e.target.closest('[data-ct91new]')) return cform(); if (e.target.closest('[data-ct91own]')) return oform();
  const k = e.target.closest('[data-ct91k]'); if (k && !k.disabled) { const [id, c] = k.dataset.ct91k.split('|'), t = tasks().find(x => x.id === id); if (!t) return; const v = t.ch[c], nv = v === 0 ? 1 : v === 1 ? 2 : 0; k.disabled = true; try { await ctMark(id, c, nv); } catch (er) { k.disabled = false; toast(T().errTxt ? T().errTxt(er) : '저장 실패'); } return; }
  const ed2 = e.target.closest('[data-ct92e]'); if (ed2) { const t = tasks().find(x => x.id === ed2.dataset.ct92e); if (t) cform({ id: t.id, k: t.k, n: t.n, c: t.c, t: t.t, due: t.due, chs: Object.keys(t.ch), src: t.src }); return; }
  const mn = e.target.closest('[data-ct92m]'); if (mn) { mn.disabled = true; try { await ctMine(mn.dataset.ct92m); toast('내 채널 완료'); } catch (er) { mn.disabled = false; toast('저장 실패'); } return; }
  const d = e.target.closest('[data-ct91del]'); if (d) { if (!d.dataset.sure) { d.dataset.sure = 1; d.textContent = '한 번 더'; return; } try { await ctDel(d.dataset.ct91del); toast('지웠어요'); } catch (er) { toast('지우기 실패'); } }
});
css('css91ct', '.ct91 th.cc,.ct91 td.cc{text-align:center;padding-left:4px;padding-right:4px;font-size:11.5px;line-height:1.25}.ct91 .ow{font-weight:400;color:var(--ink2);font-size:10.5px}.ck91{width:28px;height:28px;border-radius:50%;border:1.5px solid var(--line-2,rgba(17,17,17,.18));background:var(--card,#fff);font:inherit;font-weight:700;cursor:pointer;color:var(--ink2)}.ck91.s1{background:#111;border-color:#111;color:#fff}.ck91.s2{background:var(--card-2,#eee);border-color:transparent}.ck91.s0:hover{border-color:#111}.ck91:disabled{cursor:default}.ct91 tr.dn91 td{opacity:.55}.lk91{font:inherit;font-size:12px;color:var(--ink2);background:none;border:0;cursor:pointer;text-decoration:underline}.ch91{display:flex;flex-wrap:wrap;gap:6px 14px;margin-bottom:6px}.ch91 label{display:inline-flex;align-items:center;gap:5px;font-weight:500;margin:0;font-size:13px}html.dark .ck91.s1{background:#f4f4f2;color:#111}.ed92{font:inherit;font-weight:700;background:none;border:0;padding:0;cursor:pointer;text-align:left;color:inherit}.ed92:hover{text-decoration:underline;text-underline-offset:3px}.mn92{display:block;margin-top:5px;font:inherit;font-size:11.5px;font-weight:600;padding:3px 10px;border-radius:999px;border:1px solid var(--line-2,rgba(17,17,17,.15));background:var(--card,#fff);cursor:pointer}.mn92:hover{background:#111;color:#fff}.ct91 tr.lt92 td:first-child{box-shadow:inset 3px 0 0 #D92D20}.lt92d{color:#D92D20;font-weight:600}');

// ================= 2) 판매중단 → 품절 요청 =================
window.addEventListener('pb-stopset', e => { const d = e.detail || {}; if (d.k === '-' && canCT()) return resume(d.n); if (d.k !== '판매중단' || !canCT()) return; if (tasks().some(t => t.k === '품절' && t.n === d.n && !isDone(t))) return;
  let b = $('#sq91'); if (b) b.remove(); b = document.createElement('div'); b.id = 'sq91'; b.setAttribute('role', 'status');
  b.innerHTML = '<div><b>' + E(d.n) + '</b> — 판매중단으로 바꿨어요.<br>채널 품절 처리 요청도 만들까요?</div><div class="bt"><button type="button" class="btn pri" data-sq91="go">품절 요청 만들기</button><button type="button" class="btn" data-sq91="edit">채널 골라서</button><button type="button" class="btn" data-sq91="no">안 함</button></div>';
  document.body.appendChild(b); b.onclick = async ev => { const a = ev.target.closest('[data-sq91]'); if (!a) return; const k = a.dataset.sq91; b.remove(); if (k === 'no') return; if (k === 'edit') return cform({ k: '품절', n: d.n, t: '판매중단 결정', src: 'stop' });
    try { await ctAdd({ k: '품절', n: d.n, t: '판매중단 결정', src: 'stop' }); toast('채널 작업 요청에 품절 요청을 올렸어요'); } catch (er) { toast(T().errTxt ? T().errTxt(er) : '저장 실패'); } };
  clearTimeout(b._t); b._t = setTimeout(() => { if (b.isConnected) b.remove(); }, 20000); });
// v92: 판매중단을 풀면 — 전에 품절 요청한 채널로 '판매 재개' 요청 제안
function resume(n) { const T0 = tasks().filter(t => t.k === '품절' && t.n === n); if (!T0.length || tasks().some(t => t.k === '판매 재개' && t.n === n && !isDone(t))) return; const chs = []; T0.forEach(t => Object.keys(t.ch).forEach(c => { if (t.ch[c] !== 2 && !chs.includes(c)) chs.push(c); }));
  let b = $('#sq91'); if (b) b.remove(); b = document.createElement('div'); b.id = 'sq91'; b.setAttribute('role', 'status');
  b.innerHTML = '<div><b>' + E(n) + '</b> — 판매중단을 풀었어요.<br>품절 처리했던 ' + chs.length + '개 채널에 판매 재개 요청도 만들까요?</div><div class="bt"><button type="button" class="btn pri" data-sq92="go">판매 재개 요청 만들기</button><button type="button" class="btn" data-sq92="edit">채널 골라서</button><button type="button" class="btn" data-sq92="no">안 함</button></div>';
  document.body.appendChild(b); b.onclick = async ev => { const a = ev.target.closest('[data-sq92]'); if (!a) return; const k = a.dataset.sq92; b.remove(); if (k === 'no') return; if (k === 'edit') return cform({ k: '판매 재개', n, chs, t: '판매중단 해제', src: 'stop' });
    try { await ctAdd({ k: '판매 재개', n, chs, t: '판매중단 해제', src: 'stop' }); toast('판매 재개 요청을 올렸어요'); } catch (er) { toast('저장 실패'); } };
  setTimeout(() => { if (b.isConnected) b.remove(); }, 20000); }
document.addEventListener('keydown', e => { if (e.key !== 'Escape') return; const r = $('#rc91'), q = $('#sq91'); if (r) { r.remove(); e.stopPropagation(); } else if (q) q.remove(); });
css('css91sq', '#sq91{position:fixed;right:22px;bottom:22px;z-index:9998;max-width:360px;padding:14px 16px;border-radius:18px;background:var(--card,#fff);box-shadow:0 14px 40px rgba(0,0,0,.18);font-size:13px;line-height:1.5}#sq91 .bt{display:flex;flex-wrap:wrap;gap:6px;margin-top:10px}#sq91 .btn{font-size:12.5px;padding:6px 12px}@media(max-width:760px){#sq91{left:12px;right:12px;bottom:96px;max-width:none}}');

// ================= 3) 재무팀 요청 처리 상태 =================
const FST = ['접수', '처리 중', '완료'], FSC = { '접수 대기': 'wait', '접수': 'run', '처리 중': 'run', '완료': 'ok' };
const canFin = () => !!(ST && ST.staff && (F.isFinMe && F.isFinMe() || F.isAdminMe && F.isAdminMe()));
function finSt(id) { let best = null; Object.keys((ST && ST.users) || {}).forEach(k => { const u = ST.users[k], v = u && u.fs91 && u.fs91[id]; if (v && v.s && (!best || (v.at || '') > (best.at || ''))) best = { ...v }; }); return best; }
const finTxt = (p, s) => s ? s.s : '접수 대기';
async function finSet(id, s) { const u = ST.user; if (!u) return; await F.fs.setDoc(F.fs.doc(F.db, 'users', u.uid), { fs91: { [id]: { s, at: nowS(), by: stamp() } } }, { merge: true }); }
function finHook() {
  const NI = window.PBNI; if (!NI || NI._f91) return; NI._f91 = 1; const m0 = NI.meta; NI.meta = p => { const s = p && p.bd === 'fin' ? finSt(p.id) : null; return (p && p.bd === 'fin' ? '<span class="fs91 ' + (FSC[finTxt(p, s)] || '') + '">' + E(finTxt(p, s)) + (s && s.by ? ' · ' + E(s.by) : '') + '</span>' : '') + (m0 ? m0(p) : ''); };
}
function finBar() {
  const dr = $('#drawer'); if (!dr || !dr.classList.contains('on')) return; const id = dr.dataset.n50; const p = id && ST && (ST.notices || []).find(x => x.id === id);
  let bar = $('.fb91', dr); if (!p || p.bd !== 'fin') { if (bar) bar.remove(); return; } const s = finSt(id), cur = finTxt(p, s);
  const h = '<span class="l">처리 상태</span><span class="fs91 ' + (FSC[cur] || '') + '">' + E(cur) + '</span>' + (s ? '<span class="sm muted">' + E(s.by || '') + ' ' + md(s.at) + ' ' + (s.at || '').slice(11, 16) + '</span>' : '') + (canFin() ? '<span class="b">' + FST.map(x => '<button type="button" class="btn' + (x === cur ? ' pri' : '') + '" data-fs91="' + x + '">' + x + '</button>').join('') + '</span>' : '<span class="sm muted">재무팀이 바꿔요</span>');
  if (!bar) { bar = document.createElement('div'); bar.className = 'fb91'; const hd = $('.hd', dr) || dr.firstElementChild; hd.insertAdjacentElement('afterend', bar); } if (bar._h !== h) { bar.innerHTML = h; bar._h = h; }
}
document.addEventListener('click', async e => { const b = e.target.closest('[data-fs91]'); if (!b) return; const dr = $('#drawer'), id = dr && dr.dataset.n50; if (!id) return; b.disabled = true; try { await finSet(id, b.dataset.fs91); toast('처리 상태: ' + b.dataset.fs91); } catch (er) { toast('저장 실패: ' + (er.code || er.message)); b.disabled = false; } });
['pb-users', 'pb-notices'].forEach(x => window.addEventListener(x, () => { finHook(); finBar(); }));
setInterval(() => { finHook(); }, 1500);
new MutationObserver(() => finBar()).observe(document.body, { childList: true });
document.addEventListener('transitionend', e => { if (e.target && e.target.id === 'drawer') finBar(); });
document.addEventListener('click', () => setTimeout(finBar, 60), true);
css('css91f', '.fs91{display:inline-block;padding:1px 8px;border-radius:999px;font-size:11px;font-weight:600;background:#FFFAEB;color:#B54708;margin-right:6px}.fs91.run{background:#EFF8FF;color:#175CD3}.fs91.ok{background:#ECFDF3;color:#067647}.fb91{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin:12px 24px 6px;padding:10px 12px;border-radius:14px;background:var(--card-2,rgba(17,17,17,.04));font-size:12.5px}.fb91 .l{font-weight:600}.fb91 .b{display:inline-flex;gap:5px;margin-left:auto}.fb91 .btn{font-size:12px;padding:5px 11px}html.dark .fs91{background:rgba(181,71,8,.2);color:#FEC84B}html.dark .fs91.run{background:rgba(23,92,211,.25);color:#84CAFF}html.dark .fs91.ok{background:rgba(6,118,71,.25);color:#75E0A7}');
// 재무팀 사람 홈 맨 위: 접수 대기 요청
const finWait = () => ((ST && ST.notices) || []).filter(p => p.bd === 'fin' && !p.del && (() => { const s = finSt(p.id); return !s || s.s !== '완료'; })());

// ================= 4) 날짜 되면 뜨는 할 일 (홈 맨 위) =================
// [시작, 끝, 누구(fin|admin|md|all), 글, 이동]
const DUE = [
  ['2027-01-02', '2027-01-16', 'fin', '2027 연차관리대장 새로 올리기', 'leave'],
  ['2027-01-02', '2027-01-16', 'fin', '남은 2026 연차 이월 정리 · 직원 안내', 'leave'],
  ['2027-01-02', '2027-01-09', 'admin', '연차 이월 기준 정해지면 소멸·미사용 알림 다시 켜기', 'leave'],
  ['2027-01-02', '2027-01-16', 'md', '롯데온 빠진 상품번호 정리 (상품 등록 현황)', 'products']
];
function whoOk(w) { if (w === 'all') return true; const e = mail(); if (w === 'fin') return !!(F.isFinMe && F.isFinMe()) || !!(F.isAdminMe && F.isAdminMe()); if (w === 'admin') return !!(F.isAdminMe && F.isAdminMe()); if (w === 'md') return (F.teamOf ? F.teamOf(e) === 'md' : false) || !!(F.isAdminMe && F.isAdminMe()); return false; }
const dueDone = () => { const u = ST && ST.user && ST.users && ST.users[ST.user.uid]; return (u && u.dd91) || {}; };
window.PBTOPX = window.PBTOPX || [];
window.PBTOPX.push(t => { const out = []; const dn = dueDone(); DUE.forEach((d, i) => { if (t < d[0] || t > d[1] || !whoOk(d[2])) return; const k = 'd' + i + d[0]; if (dn[k]) return; out.push(['task', d[4], '할 일', E(d[3]), 0, '마감 ' + md(d[1]), k]); }); return out; });
window.PBTOPX.push(() => { const L = mineOpen(); return L.length ? [['go', 'chtask', '채널 작업', L.length + '건 내 담당', 1, L.slice(0, 5).map(x => x.k + ' ' + x.n).join(' · ')]] : []; });
window.PBTOPX.push(() => { if (!canFin() || !(F.isFinMe && F.isFinMe())) return []; const L = finWait(); return L.length ? [['go', 't_fin', '재무팀 요청', L.length + '건 처리 전', 1, L.slice(0, 5).map(p => p.title).join(' · ')]] : []; });
document.addEventListener('click', async e => { const b = e.target.closest('[data-dd91]'); if (!b) return; e.preventDefault(); e.stopPropagation(); const u = ST.user; if (!u) return; b.closest('.tp90').style.opacity = '.4'; try { await F.fs.setDoc(F.fs.doc(F.db, 'users', u.uid), { dd91: { [b.dataset.dd91]: nowS() } }, { merge: true }); } catch (er) { toast('저장 실패'); } }, true);
['pb-users', 'pb-notices'].forEach(x => window.addEventListener(x, () => window.dispatchEvent(new Event('pb-quota'))));
csubs.add(() => window.dispatchEvent(new Event('pb-quota')));

// ================= 5) 디자인 =================
// 5-1 예시·예정 메뉴 접기 (사이드바 맨 아래 '준비 중인 메뉴 N개')
let PREP = false; try { PREP = localStorage.getItem('pbPrep91') === '1'; } catch (e) {}
function fold() {
  const m = $('#menu'); if (!m) return; const L = $$('.mi', m).filter(b => b.querySelector('.st') && !b.closest('.fav91'));
  L.forEach(b => { b.classList.add('pp91'); b.hidden = !PREP && !b.classList.contains('on'); });
  $$('h3', m).forEach(h => { let n = h.nextElementSibling, any = false, has = false; while (n && n.tagName !== 'H3') { if (n.classList.contains('mi')) { has = true; if (!n.hidden) any = true; } n = n.nextElementSibling; } h.hidden = has && !any; });
  let t = $('#pp91t', m); if (!L.length) { if (t) t.remove(); return; } if (!t) { t = document.createElement('button'); t.type = 'button'; t.id = 'pp91t'; t.className = 'pp91t'; m.appendChild(t); } else if (t !== m.lastElementChild) m.appendChild(t);
  const h = (PREP ? '준비 중인 메뉴 접기' : '준비 중인 메뉴 ' + L.length + '개') + ' <span>' + (PREP ? '▴' : '▾') + '</span>'; if (t.innerHTML !== h) t.innerHTML = h;
}
document.addEventListener('click', e => { if (!e.target.closest('#pp91t')) return; PREP = !PREP; try { localStorage.setItem('pbPrep91', PREP ? '1' : '0'); } catch (er) {} fold(); });
let FT; const mo = new MutationObserver(() => { clearTimeout(FT); FT = setTimeout(fold, 20); }); const wm = () => { const m = $('#menu'); if (m) { mo.observe(m, { childList: true }); fold(); } else setTimeout(wm, 300); }; wm();
css('css91m', '.pp91t{display:flex;align-items:center;gap:6px;width:calc(100% - 28px);margin:10px 14px 4px;padding:8px 12px;border-radius:12px;border:1px dashed var(--line-2,rgba(17,17,17,.15));background:transparent;color:var(--ink2);font:inherit;font-size:12px;cursor:pointer}.pp91t span{margin-left:auto}.mi.pp91{opacity:.7}#menu .mi[hidden],#menu h3[hidden]{display:none!important}');

// 5-2 새로고침 버튼 (PC: 왼쪽 검은 줄 알림 위 · 모바일: 윗줄 ‹ › 옆)
const RFI = '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 4v7h-7"/></svg>';
function rf() { $$('.mtop .nv65').forEach(g => { if ($('[data-rf91]', g)) return; const b = document.createElement('button'); b.type = 'button'; b.dataset.rf91 = ''; b.title = '새로고침'; b.setAttribute('aria-label', '새로고침'); b.innerHTML = RFI; g.appendChild(b); });
  const r = $('#rail'), nb = $('#nbtn'); if (r && nb && !$('[data-rf91]', r)) { const b = document.createElement('button'); b.type = 'button'; b.className = 'rb rf91'; b.dataset.rf91 = ''; b.setAttribute('aria-label', '새로고침'); b.innerHTML = RFI + '<span class="tip">새로고침</span>'; nb.insertAdjacentElement('beforebegin', b); } }
document.addEventListener('click', e => { const b = e.target.closest('[data-rf91]'); if (!b) return; b.classList.add('spin'); setTimeout(() => location.reload(), 120); });
const wr = () => { const r = $('#rail'); if (r) { new MutationObserver(rf).observe(r, { childList: true }); rf(); } else setTimeout(wr, 300); }; wr(); setInterval(rf, 2000);
css('css91r', '[data-rf91] svg{fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round;width:15px;height:15px}.rb.rf91 svg{width:19px;height:19px;stroke-width:1.8}[data-rf91].spin svg{animation:rf91 .6s linear infinite}@keyframes rf91{to{transform:rotate(360deg)}}');

// 5-3 언어 선택 → 사이드바 설정(다크 모드 아래). 모바일 윗줄은 그대로
function lg() { const s = $('.lb72 .lg72'), d = $('#darkRow'); if (!s || !d || $('#lgRow')) return; const r = document.createElement('div'); r.id = 'lgRow'; r.className = 'lgrow91'; r.innerHTML = '<span>언어</span>'; r.appendChild(s); const th = $('#thRow'); (th || d).insertAdjacentElement('afterend', r); }
const lgT = setInterval(() => { lg(); if ($('#lgRow')) clearInterval(lgT); }, 400);
css('css91l', '.lgrow91{display:flex;align-items:center;gap:10px;margin:0 14px 8px;padding:6px 8px 6px 14px;border-radius:14px;background:rgba(255,255,255,.5);border:1px solid rgba(255,255,255,.8);font-size:12.5px;font-weight:600}.lgrow91>span{flex:1}html.dark .lgrow91{background:rgba(255,255,255,.06);border-color:rgba(255,255,255,.08)}.side.fold81 #lgRow{display:none}.lb72 .lg72{display:none}#ct92a[hidden]{display:none!important}.lb72{height:auto;min-height:0;margin:0}.lb72:not(:has(#ln72:not(:empty))){display:none}');

// 5-4 빈 카드는 낮게 (내용 없는 '내가 승인할 것' 같은 카드가 옆 카드 높이만큼 늘어나지 않게)
css('css91e', '.grid>.c:has(>.empty50){align-self:start}.grid>.c>.empty50{padding:14px 0 4px;min-height:0}');

// 5-5 캘린더 칸: 3개 넘으면 '+N'으로 접고 누르면 펼침 · 글은 두 줄까지
function cal() { $$('#calG .cd[data-d]').forEach(c => { const ev = $$('.ev', c), mx = 3; let b = $('.evm91', c); if (c.classList.contains('all91') || ev.length <= mx) { ev.forEach(x => { x.hidden = false; }); if (b && ev.length <= mx) b.remove(); return; } ev.forEach((x, i) => { x.hidden = i >= mx; }); if (!b) { b = document.createElement('button'); b.type = 'button'; b.className = 'evm91'; c.appendChild(b); } else if (b !== c.lastElementChild) c.appendChild(b); b.textContent = '+' + (ev.length - mx) + '개 더'; }); }
document.addEventListener('click', e => { const b = e.target.closest('.evm91'); if (!b) return; e.stopPropagation(); e.preventDefault(); const c = b.closest('.cd'); c.classList.add('all91'); b.remove(); cal(); }, true);
let CT_; new MutationObserver(m => { if (!X.cur || X.cur.id !== 'calendar') return; if (m.every(r => r.target.classList && r.target.classList.contains('evm91'))) return; clearTimeout(CT_); CT_ = setTimeout(cal, 60); }).observe(document.body, { childList: true, subtree: true });
css('css91c', '#calG .cd .ev{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;white-space:normal!important;overflow:hidden;line-height:1.3}#calG .cd .ev[hidden]{display:none!important}.evm91{display:block;margin-top:3px;font:inherit;font-size:11px;font-weight:600;color:var(--ink2);background:none;border:0;padding:2px 4px;cursor:pointer;text-align:left}.evm91:hover{color:var(--ink)}');

// 5-6 안에 띄우는 화면(현재고 검색·제품 이슈·예약발송·상품 등록·랭킹) 제목·설명을 그룹웨어 화면과 같게
const IFR = { 'stock.html': 1, 'issues.html': 1, 'preorder.html': 1, 'products.html': 1, 'ranking.html': 1, 'price.html': 1 };
function skin(f) { let d; try { d = f.contentDocument; } catch (e) { return; } if (!d || !d.body || d.getElementById('sk91')) return; const nm = (f.getAttribute('src') || '').split('?')[0].split('/').pop(); if (!IFR[nm]) return;
  const h = d.querySelector('h1'); if (!h) return; const s = d.createElement('style'); s.id = 'sk91';
  s.textContent = 'h1.h91{font-size:40px!important;font-weight:200!important;letter-spacing:-.045em!important;line-height:1.08!important;margin:4px 0 10px!important;color:var(--ink,#111)}.d91{font-size:12.5px!important;color:var(--ink2,#666)!important;max-width:900px;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:1;overflow:hidden;font-weight:400!important}.d91.op{display:block}.d91b{font:inherit;font-size:12px;font-weight:600;background:none;border:0;padding:2px 0;margin:0 0 6px;cursor:pointer;text-decoration:underline;text-underline-offset:3px;color:inherit}@media(max-width:760px){h1.h91{font-size:30px!important}}';
  d.head.appendChild(s); h.classList.add('h91'); let p = h.nextElementSibling; if (!p && h.parentElement) p = h.parentElement.nextElementSibling; if (p && /^(P|DIV)$/.test(p.tagName) && !p.querySelector('input,button,select,table') && (p.textContent || '').trim().length > 70) { p.classList.add('d91'); requestAnimationFrame(() => { if (p.scrollHeight <= p.clientHeight + 2) return; const b = d.createElement('button'); b.type = 'button'; b.className = 'd91b'; b.textContent = '자세히'; b.onclick = () => { p.classList.toggle('op'); b.textContent = p.classList.contains('op') ? '접기' : '자세히'; }; p.insertAdjacentElement('afterend', b); }); }
}
function skinAll() { $$('#frames iframe').forEach(f => { if (!f._sk91) { f._sk91 = 1; f.addEventListener('load', () => setTimeout(() => skin(f), 300)); } skin(f); }); }
setInterval(skinAll, 1500); skinAll();

// v92: 상품 서랍(이름 밑)에 이 상품의 진행 중 채널 작업
function prLine() { const dr = $('#prdr'); if (!dr || !dr.classList.contains('on')) return; const n = dr.dataset.pn, hd = $('.hd', dr); if (!n || !hd) return; const L = tasks().filter(t => t.n === n && !isDone(t));
  let w = $('.ct92p', hd); const h = L.length ? '<span class="l">채널 작업</span>' + L.map(t => '<span class="pill ' + (KC[t.k] || '') + '">' + E(t.k) + ' · ' + pend(t).length + '곳 남음' + (late(t) ? ' · 마감 지남' : '') + '</span>').join('') + '<button type="button" data-go="chtask">보기 →</button>' : '';
  if (!h) { if (w) w.remove(); return; } if (!w) { w = document.createElement('div'); w.className = 'ct92p'; hd.appendChild(w); } if (w._h !== h) { w.innerHTML = h; w._h = h; } }
csubs.add(prLine); document.addEventListener('click', () => setTimeout(prLine, 80), true); setInterval(prLine, 2500);
css('css92p', '.ct92p{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin-top:8px;font-size:12px}.ct92p .l{font-weight:600;margin-right:2px}.ct92p button{font:inherit;font-size:12px;background:none;border:0;cursor:pointer;text-decoration:underline;text-underline-offset:3px;color:var(--ink2)}');
csubs.add(() => { if (window.PBNOTI) window.PBNOTI(); });
window.PBCT = { tasks, add: ctAdd, mark: ctMark, form: cform, mineOpen, CHS, late, pend, isDone };
})();
