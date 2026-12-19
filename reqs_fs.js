// 기능 요청 게시판 — v71 (12/18). 직원이 그룹웨어에 필요한 것·불편한 것을 올리고, 관리자가 할지 말지 정함
// reqs/{id}: uid,email,name,team, kind(새 기능|바꿔 주세요|오류), title, body, page(메뉴 id), files[], d(올린 날), status(접수|진행 중|완료|보류), ans{t,by,email}, stAt(상태 바꾼 때), likes{uid:true}, cn, createdAt, updatedAt
// 규칙(v71): 보기·올리기·나도 필요해요·메모 = 전 직원 / 고치기·지우기 = 접수 상태일 때 올린 사람 / 상태·답변 = 관리자
(function () {
'use strict';
const X = window.PBX, F = window.PBFS, B = window.PBF; if (!X || !F || !B) return;
const { E, $, $$, today, lab, when, tsDay, emsg, ms } = B, ST = F.ST, LS = F.LST, fs = F.fs, db = F.db, TN = F.TEAMN;
const KS = [['새 기능', '예: 촬영 일정도 캘린더에서 보고 싶어요', '언제 필요한지, 지금은 어떻게 하고 있는지 적어 주세요.'], ['바꿔 주세요', '예: 입고 보드에서 공장별로 묶어 보고 싶어요', '지금 어떤 점이 불편한지, 어떻게 바뀌면 좋은지 적어 주세요.'], ['오류', '예: 휴가 신청을 눌러도 저장이 안 돼요', '무엇을 눌렀을 때 어떻게 됐는지 적어 주세요. 캡처를 같이 올리면 빨리 찾아요.']], SS = ['접수', '진행 중', '완료', '보류'];
const me = () => ST.user, mail = () => F.myEmail(), adm = () => F.isAdminMe(), mineOf = a => me() && a.uid === me().uid, nL = a => Object.values(a.likes || {}).filter(Boolean).length, iL = a => !!(me() && (a.likes || {})[me().uid]);
const pgN = id => (X.ITEM[id] || {}).name || '', day = a => a.d || tsDay(a.createdAt);
const S = { L: [], ready: false, err: '', tab: 'open', k: '', q: '', o: 'new' }; let un = null, key = '', last = '', bk = '';
let seen = {}; try { seen = JSON.parse(localStorage.getItem('pbReq') || '{}') || {}; } catch (e) {}
const news = a => mineOf(a) && a.stAt && ms(a.stAt) > (seen[a.id] || 0), mark = a => { if (!news(a)) return; seen[a.id] = ms(a.stAt); try { localStorage.setItem('pbReq', JSON.stringify(seen)); } catch (e) {} badge(); };
const pill = a => '<span class="pill ' + { 접수: 'wait', '진행 중': 'run', 완료: 'ok', 보류: '' }[a.status] + '">' + E(a.status) + '</span>';

function listen() {
  const k = ST.staff ? mail() : ''; if (k === key) return; key = k; if (un) { un(); un = null; } S.L = []; S.ready = false; S.err = ''; if (!k) return paint();
  un = fs.onSnapshot(fs.query(fs.collection(db, 'reqs'), fs.orderBy('createdAt', 'desc'), fs.limit(500)), s => { S.L = s.docs.map(d => ({ id: d.id, ...d.data() })); S.ready = true; S.err = ''; badge(); paint(); }, e => { S.ready = true; S.err = e.code || e.message; paint(); });
}
// 메뉴 숫자: 관리자 = 아직 안 본 '접수', 올린 사람 = 새로 바뀐 내 요청
function badge() { const I = X.ITEM.reqs; if (!I) return; const n = S.L.filter(a => news(a) || (adm() && a.status === '접수')).length; if (String(n) === bk) return; bk = String(n); I.bd = n; I.nw = n ? 0 : 1; window.dispatchEvent(new Event('pb-reqs')); if (X.menu) X.menu(); }

const IN = { open: a => a.status === '접수' || a.status === '진행 중', done: a => a.status === '완료', hold: a => a.status === '보류', mine: mineOf, all: () => true };
function rows() { const q = S.q.trim().toLowerCase(); const L = S.L.filter(a => IN[S.tab](a) && (!S.k || a.kind === S.k) && (!q || [a.title, a.body, a.name, pgN(a.page), (a.ans || {}).t].join(' ').toLowerCase().includes(q))); return S.o === 'like' ? L.slice().sort((a, b) => nL(b) - nL(a)) : L; }
const like = a => '<button type="button" class="btn lk71' + (iL(a) ? ' on' : '') + '" data-lk71="' + a.id + '" aria-pressed="' + iL(a) + '">나도 필요해요' + (nL(a) ? ' <b>' + nL(a) + '</b>' : '') + '</button>';
function list() {
  const L = rows(); if (!L.length) return '<div class="empty50">' + (!S.L.length ? '아직 올라온 요청이 없어요. 쓰다가 불편한 점이나 있었으면 하는 기능을 올려 주세요.' : S.q || S.k ? '조건에 맞는 요청이 없어요.' : S.tab === 'mine' ? '내가 올린 요청이 없어요.' : '여기에 해당하는 요청이 없어요.') + '</div>';
  return L.map(a => '<div class="rr71"><button type="button" class="rb71" data-rq71="' + a.id + '"><span class="s">' + pill(a) + (news(a) ? '<span class="pill no">새 소식</span>' : '') + '</span><span class="t"><b>' + E(a.title) + '</b><span>' + [a.kind, E(pgN(a.page)), E(a.name) + (TN[a.team] ? ' ' + E(TN[a.team]) : ''), lab(day(a)), (a.files || []).length ? '첨부 ' + a.files.length : '', a.cn > 0 ? '메모 ' + a.cn : ''].filter(Boolean).join(' · ') + '</span>' + ((a.ans || {}).t ? '<em>답변: ' + E(a.ans.t) + '</em>' : '') + '</span></button>' + like(a) + '</div>').join('');
}
function body() {
  if (!S.ready) return '<div class="empty50">불러오는 중…</div>'; const T = [['open', '진행할 요청'], ['done', '완료'], ['hold', '보류'], ['mine', '내가 올린 요청'], ['all', '전체']], go = S.L.filter(a => a.status === '진행 중').length;
  return '<div class="ch"><div class="tabs">' + T.map(t => '<button type="button" class="' + (S.tab === t[0] ? 'on' : '') + '" data-tb71="' + t[0] + '">' + t[1] + '<span class="n">' + S.L.filter(IN[t[0]]).length + '</span></button>').join('') + '</div></div><div class="tl68"><select data-sf71="k" aria-label="종류"><option value="">종류 전체</option>' + KS.map(k => '<option' + (S.k === k[0] ? ' selected' : '') + '>' + k[0] + '</option>').join('') + '</select><select data-sf71="o" aria-label="순서"><option value="new">최신순</option><option value="like"' + (S.o === 'like' ? ' selected' : '') + '>필요해요 많은 순</option></select><input type="search" data-sq71 placeholder="제목·내용·올린 사람" aria-label="요청 검색" value="' + E(S.q) + '">' + (adm() && go ? '<button type="button" class="btn" data-ca71>진행 중 ' + go + '건 복사 (Claude용)</button>' : '') + '</div><div id="rl71">' + list() + '</div>';
}
const gate = () => !ST.ready ? '<div class="c gate50"><p>로그인 확인 중…</p></div>' : !ST.user ? '<div class="c gate50"><h2>회사 계정으로 로그인해 주세요</h2><p>@pillowbook.kr 계정으로 로그인하면 볼 수 있어요.</p><button class="btn pri" data-login50>Google 회사 계정으로 로그인</button></div>' : !ST.staff ? '<div class="c gate50"><h2>회사 계정이 아니에요</h2><p>@pillowbook.kr 계정으로 다시 로그인해 주세요.</p><button class="btn" data-logout50>로그아웃</button></div>' : '';
function page() {
  const g = gate(), bad = S.err === 'permission-denied', head = X.ph({ crumb: X.crumbOf('reqs'), title: '기능 요청', desc: '그룹웨어에 있었으면 하는 기능, 불편한 점, 오류를 올려 주세요. 관리자가 보고 진행할지 정하고, 결과는 여기에 남아요.', act: g || S.err ? '' : '<button class="btn pri" data-new71>' + X.ic('plus') + '요청하기</button>' });
  if (g) return head + g; if (S.err) return head + '<div class="mock-note" style="border-style:solid"><span>' + (bad ? (adm() ? '<b>저장 공간이 아직 안 열렸어요.</b> 파이어베이스 규칙 v71을 게시하면 바로 쓸 수 있어요.' : '<b>곧 열려요.</b> 관리자가 준비하고 있어요.') : '불러오기 실패 (' + E(S.err) + ')') + '</span></div>';
  return head + '<div class="c" id="rq71" data-nofmt>' + body() + '</div>';
}
function paint(only) {
  if (X.cur && X.cur.id === 'reqs') { const b = $('#rq71'), l = $('#rl71'); if (only && l) l.innerHTML = list(); else if (b && S.ready && !S.err) { const f = document.activeElement, q = f && f.dataset && f.dataset.sq71 != null; b.innerHTML = body(); if (q) { const i = $('[data-sq71]'); i.focus(); i.setSelectionRange(S.q.length, S.q.length); } } else { const w = $('#page .wrap'); if (w) w.innerHTML = page(); } }
  const dr = $('#drawer'); if (dr && dr.classList.contains('on') && dr.dataset.rq71 && $('.av71', dr)) { const a = S.L.find(x => x.id === dr.dataset.rq71); if (a) fill(dr, a); else dr.classList.remove('on'); }
}

// ---------- 서랍: 쓰기
function drw() { const dr = F.drawer(); dr.dataset.n50 = ''; dr.dataset.ap68 = ''; dr.dataset.rq71 = ''; return dr; }
function form(a, pg, tt) {
  const dr = drw(); let K = a ? a.kind : KS[0][0]; const P = a ? a.page || '' : pg || '', seenN = {};
  const opts = Object.keys(X.ITEM).filter(i => { const t = X.ITEM[i]; if (t.alias || i === 'reqs' || seenN[t.name]) return false; seenN[t.name] = 1; return true; }).map(i => '<option value="' + i + '"' + (i === P ? ' selected' : '') + '>' + E(X.ITEM[i].name) + '</option>').join('');
  dr.innerHTML = '<button class="x" aria-label="닫기">✕</button><div class="hd"><h2 style="font-size:18px;font-weight:600">' + (a ? '요청 고치기' : '기능 요청') + '</h2><div class="sm muted">전 직원이 볼 수 있어요.</div></div><div class="bd f50"><label>종류</label><div class="kd59">' + KS.map(x => '<button type="button" class="chip' + (x[0] === K ? ' on' : '') + '" data-kk="' + x[0] + '" aria-pressed="' + (x[0] === K) + '">' + x[0] + '</button>').join('') + '</div><label for="t71">제목</label><input type="text" id="t71" maxlength="100" value="' + E(a ? a.title : tt || '') + '"><div id="d71" role="status"></div><label for="g71">어느 화면 (선택)</label><select id="g71"><option value="">고르지 않음 · 새 화면</option>' + opts + '</select><label for="b71">내용</label><textarea id="b71" maxlength="3000" style="min-height:150px">' + E(a ? a.body || '' : '') + '</textarea><label>캡처 · 파일</label><div id="p71"></div><div class="err" id="e71"></div><div style="display:flex;gap:8px;margin-top:6px"><button class="btn pri" id="s71">' + (a ? '저장' : '요청 올리기') + '</button><button class="btn" id="c71">취소</button></div></div>';
  const ph = () => { const k = KS.find(x => x[0] === K); $('#t71').placeholder = k[1]; $('#b71').placeholder = k[2]; }; ph();
  const pk = B.picker($('#p71'), { files: a && a.files, zone: $('.f50', dr), hint: '캡처는 Ctrl+V · 10개, 한 개 10MB까지' }), close = () => dr.classList.remove('on'), er = m => { $('#e71').textContent = m; };
  requestAnimationFrame(() => dr.classList.add('on')); $('.x', dr).onclick = close; $('#c71').onclick = () => a ? view(a) : close();
  $$('[data-kk]', dr).forEach(b => { b.onclick = () => { K = b.dataset.kk; $$('[data-kk]', dr).forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); }); ph(); }; });
  // 같은 요청이 이미 있으면 '나도 필요해요'로 모이게
  $('#t71').oninput = () => { const w = $('#t71').value.toLowerCase().split(/\s+/).filter(x => x.length > 1), L = w.length ? S.L.filter(x => (!a || x.id !== a.id) && x.status !== '완료').map(x => [w.filter(y => x.title.toLowerCase().includes(y)).length, x]).filter(x => x[0] >= Math.min(2, w.length)).sort((x, y) => y[0] - x[0]).slice(0, 3) : []; $('#d71').innerHTML = L.length ? '<div class="sg71"><span>비슷한 요청이 있어요. 같은 내용이면 열어서 ‘나도 필요해요’를 눌러 주세요.</span>' + L.map(x => '<button type="button" data-rq71="' + x[1].id + '">' + E(x[1].title) + '</button>').join('') + '</div>' : ''; };
  $('#s71').onclick = async () => {
    const title = $('#t71').value.trim(), tx = $('#b71').value.trim(), b = $('#s71'); if (!title) return er('제목을 적어 주세요.'); if (!tx && !pk.n) return er('내용을 적거나 캡처를 넣어 주세요.'); if (pk.busy) return er('파일을 준비 중이에요. 잠시만요.');
    b.disabled = true; er('저장 중…'); let nu = []; const v = { kind: K, title, body: tx, page: $('#g71').value };
    try {
      const r = a ? fs.doc(db, 'reqs', a.id) : fs.doc(fs.collection(db, 'reqs')), f = await pk.save('req', r.id, er); nu = f.nu;
      if (a) { await fs.updateDoc(r, { ...v, files: f.files, updatedAt: fs.serverTimestamp() }); await B.drop(pk.gone()); }
      else { await fs.setDoc(r, { ...v, files: f.files, uid: me().uid, email: mail(), name: F.nameOf(me()), team: LS.orgReady ? F.teamOf(mail()) || '' : '', d: today(), status: '접수', likes: {}, cn: 0, createdAt: fs.serverTimestamp(), updatedAt: fs.serverTimestamp() }); S.tab = 'mine'; S.k = S.q = ''; paint(); }
      close();
    } catch (e) { await B.drop(nu); er('저장 실패: ' + emsg(e)); b.disabled = false; }
  };
}

// ---------- 서랍: 보기
function view(a) {
  const dr = drw(); dr.dataset.rq71 = a.id;
  dr.innerHTML = '<button class="x" aria-label="닫기">✕</button><div class="hd"></div><div class="bd"><div class="av71" data-nofmt></div><div class="af71"></div><div class="ad71"></div><div class="am71"></div></div>';
  fill(dr, a); if (adm()) admin($('.ad71', dr), a);
  B.memo($('.am71', dr), ['reqs', a.id], { count: true, ph: '더 필요한 설명이나 의견을 적어 주세요' }); $('.x', dr).onclick = () => dr.classList.remove('on'); requestAnimationFrame(() => dr.classList.add('on'));
  if (news(a)) { mark(a); paint(1); }
}
function fill(dr, a) {
  const own = mineOf(a) && a.status === '접수', rm = adm() || (own && !(a.cn > 0)), an = a.ans || {};
  $('.hd', dr).innerHTML = '<span class="pill dk">' + E(a.kind) + '</span> ' + pill(a) + '<h2 style="font-size:20px;font-weight:600;letter-spacing:-.02em;margin:10px 40px 6px 0">' + E(a.title) + '</h2><div class="sm muted">' + [E(a.name), E(TN[a.team] || ''), when(a.createdAt), E(pgN(a.page))].filter(Boolean).join(' · ') + '</div><div style="margin-top:12px;display:flex;gap:8px;flex-wrap:wrap">' + like(a) + (own ? '<button class="btn" data-ed71>고치기</button>' : '') + (rm ? '<button class="btn" data-rm71>지우기</button>' : '') + (adm() ? '<button class="btn" data-cp71>복사 (Claude용)</button>' : '') + '</div>';
  $('.av71', dr).innerHTML = (an.t || a.stAt ? '<div class="an71"><b>' + E(a.status) + '</b>' + (an.t ? '<p>' + E(an.t) + '</p>' : '') + '<span>' + E(an.by || '') + (a.stAt ? ' · ' + when(a.stAt) : '') + '</span></div>' : '') + (a.body ? '<div class="body50">' + E(a.body).replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" target="_blank" rel="noopener">$1</a>') + '</div>' : '');
  const fl = $('.af71', dr), fk = JSON.stringify(a.files || []); if (fl.dataset.k !== fk) { B.list(fl, a.files); fl.dataset.k = fk; }
  const on = (s, f) => { const b = $(s, dr); if (b) b.onclick = () => f(b); }; on('[data-ed71]', () => form(a)); on('[data-cp71]', b => copy([a], b));
  on('[data-rm71]', async b => { if (!confirm('이 요청을 지울까요? 첨부와 메모까지 지워지고 되돌릴 수 없어요.')) return; b.disabled = true; try { if (a.cn > 0) { const c = await fs.getDocs(fs.collection(db, 'reqs', a.id, 'cmts')); for (const d of c.docs) await fs.deleteDoc(fs.doc(db, 'reqs', a.id, 'cmts', d.id)); } await B.drop(a.files); await fs.deleteDoc(fs.doc(db, 'reqs', a.id)); dr.classList.remove('on'); } catch (e) { alert('지우기 실패: ' + emsg(e)); b.disabled = false; } });
}
function admin(el, a) {
  let s = a.status; el.innerHTML = '<div class="aw71"><h3>관리자 답변</h3><div class="kd59">' + SS.map(x => '<button type="button" class="chip' + (x === s ? ' on' : '') + '" data-st71="' + x + '" aria-pressed="' + (x === s) + '">' + x + '</button>').join('') + '</div><textarea maxlength="500" rows="3" aria-label="답변" placeholder="올린 사람에게 보여요. 예: 다음 주에 넣을게요">' + E((a.ans || {}).t || '') + '</textarea><div class="er56" role="status"></div><button type="button" class="btn pri" data-sv71>답변 저장</button></div>';
  const er = $('.er56', el); $$('[data-st71]', el).forEach(b => { b.onclick = () => { s = b.dataset.st71; er.textContent = ''; $$('[data-st71]', el).forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); }); }; });
  $('[data-sv71]', el).onclick = async e => { const b = e.target, t = $('textarea', el).value.trim(); if (s === '보류' && !t) { er.textContent = '보류하는 이유를 적어 주세요. 올린 사람에게 보여요.'; return; } b.disabled = true; er.textContent = ''; try { await fs.updateDoc(fs.doc(db, 'reqs', a.id), { status: s, ans: { t, by: F.nameOf(me()), email: mail() }, stAt: fs.serverTimestamp(), updatedAt: fs.serverTimestamp() }); er.textContent = '저장했어요.'; } catch (x) { er.textContent = '저장 실패: ' + emsg(x); } b.disabled = false; };
}
async function tlike(a, b) { b.disabled = true; try { await fs.updateDoc(fs.doc(db, 'reqs', a.id), { ['likes.' + me().uid]: !iL(a) }); } catch (e) { alert('저장 실패: ' + emsg(e)); } b.disabled = false; }
// Claude 채팅에 그대로 붙여넣을 글
async function copy(L, b) {
  const t0 = b.textContent; b.disabled = true; let t = '';
  try { const P = await Promise.all(L.map(async (a, i) => { const c = a.cn > 0 ? (await fs.getDocs(fs.query(fs.collection(db, 'reqs', a.id, 'cmts'), fs.orderBy('at', 'asc'), fs.limit(100)))).docs.map(d => d.data()) : [];
      return (L.length > 1 ? (i + 1) + '. ' : '') + '[' + a.kind + '] ' + a.title + '\n화면: ' + (pgN(a.page) || '고르지 않음') + ' / 올린 사람: ' + a.name + (TN[a.team] ? ' (' + TN[a.team] + ')' : '') + ' ' + lab(day(a)) + ' / 나도 필요해요 ' + nL(a) + '명\n' + (a.body || '(내용 없음)') + ((a.files || []).length ? '\n첨부: ' + a.files.map(f => f.n).join(', ') : '') + (c.length ? '\n메모:\n' + c.map(x => '- ' + ((x.by || {}).name || '') + ': ' + x.t).join('\n') : '') + ((a.ans || {}).t ? '\n답변: ' + a.ans.t : ''); }));
    t = '필로우북 그룹웨어 기능 요청 ' + L.length + '건\n\n' + P.join('\n\n----------\n\n'); } catch (e) { alert('복사 실패: ' + emsg(e)); b.disabled = false; return; }
  try { await navigator.clipboard.writeText(t); b.textContent = '복사했어요'; } catch (e) { prompt('복사해서 쓰세요', t); } b.disabled = false; setTimeout(() => { b.textContent = t0; }, 1800);
}

// ---------- 연결
X.R.reqs = page; X.A.reqs = () => {}; X.reqs = { list: () => S.L, form: (pg, t) => form(null, pg, t), open: id => { const a = S.L.find(x => x.id === id); if (a) view(a); }, wait: () => adm() ? S.L.filter(a => a.status === '접수') : [], news: () => S.L.filter(news) };
document.addEventListener('click', () => { const c = X.cur && X.cur.id; if (c && c !== 'reqs' && c !== 'home' && c !== 'guide') last = c; }, true);      // 방금 보던 화면을 '어느 화면'에 미리 골라 둠
document.addEventListener('click', e => {
  const t = s => e.target.closest(s); let b; const f = i => S.L.find(x => x.id === i);
  if ((b = t('[data-lk71]'))) { const a = f(b.dataset.lk71); if (a) tlike(a, b); return; } if ((b = t('[data-rq71]')) && b.id !== 'drawer') { const a = f(b.dataset.rq71); if (a) view(a); return; }
  if (!X.cur || X.cur.id !== 'reqs') return; if (t('[data-new71]')) return form(null, last); if ((b = t('[data-tb71]'))) { S.tab = b.dataset.tb71; return paint(); } if ((b = t('[data-ca71]'))) return copy(S.L.filter(a => a.status === '진행 중'), b);
});
document.addEventListener('change', e => { const d = e.target.dataset || {}; if (d.sf71) { S[d.sf71] = e.target.value; paint(1); } });
document.addEventListener('input', e => { const d = e.target.dataset || {}; if (d.sq71 != null) { S.q = e.target.value; paint(1); } });
['pb-auth', 'pb-org', 'pb-users'].forEach(e => window.addEventListener(e, () => { listen(); badge(); if (!S.ready) paint(); }));
const st = document.createElement('style'); st.textContent = `
.rr71{display:flex;align-items:center;gap:12px;border-top:1px solid var(--line);padding:4px 0}.rr71:first-child{border-top:0}.rb71{flex:1;min-width:0;display:grid;grid-template-columns:92px minmax(0,1fr);gap:12px;align-items:start;text-align:left;font:inherit;color:inherit;padding:11px 8px;border-radius:12px}.rb71:hover{background:rgba(17,17,17,.03)}html.dark .rb71:hover{background:rgba(255,255,255,.05)}
.rb71 .s{display:flex;flex-direction:column;align-items:flex-start;gap:4px}.rb71 .t b{display:block;font-size:14px;font-weight:600;line-height:1.45;overflow-wrap:anywhere}.rb71 .t span{display:block;font-size:12px;color:var(--ink2);margin-top:2px}.rb71 .t em{display:block;font-style:normal;font-size:12.5px;margin-top:5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.lk71{flex:none;font-size:12px;padding:7px 13px;white-space:nowrap}.lk71.on{background:var(--ink);color:var(--card);border-color:var(--ink)}html.dark .lk71.on{color:#111}
.sg71{margin-top:8px;padding:10px 12px;border-radius:12px;background:var(--card-2);border:1px solid var(--line);font-size:12px;color:var(--ink2)}.sg71 button{display:block;margin-top:6px;font:inherit;font-size:13px;font-weight:500;color:var(--ink);text-align:left;text-decoration:underline;text-underline-offset:3px}
.an71{padding:12px 14px;margin-bottom:14px;border-radius:14px;background:var(--card-2);border:1px solid var(--line)}.an71 b{font-size:13px;font-weight:600}.an71 p{margin:4px 0;font-size:13.5px;line-height:1.6;white-space:pre-wrap;overflow-wrap:anywhere}.an71 span{display:block;font-size:11.5px;color:var(--ink2)}
.aw71{margin-top:18px;padding-top:14px;border-top:1px solid var(--line)}.aw71 h3{font-size:13.5px;font-weight:600;margin:0 0 8px}.aw71 textarea{width:100%;margin:10px 0 8px;font:inherit;font-size:13.5px;line-height:1.6;padding:10px 12px;border-radius:12px;border:1px solid var(--line-2);background:var(--card);color:var(--ink);resize:vertical}
@media(max-width:640px){.rr71{flex-wrap:wrap;padding-bottom:10px}.rb71{flex-basis:100%;grid-template-columns:72px minmax(0,1fr);padding:10px 0 4px}.lk71{margin-left:84px}}
`; document.head.appendChild(st);
listen(); if (X.cur && X.cur.id === 'reqs') X.go('reqs');
})();
