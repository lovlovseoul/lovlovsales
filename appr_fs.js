// 전자결재 + 자료실(첨부 모아보기) — v68 (12/18 국주 요청). 예시 화면 → 실제 저장.
// apprs/{id}: uid,email,name,team, kind, title, amt, vendor, due, body, files[], d(올린 날 YYYY-MM-DD), line[{role,email,st,by}], step, next, status(대기|승인|반려|취소), why, see[메일: 볼 수 있는 사람], recv{by,email,at}(재무팀 처리), cn, createdAt, updatedAt
// 보는 사람(12/18 국주): 기본은 전 직원 공개. 비공개(priv:true)면 올린 사람 · 결재선 · 재무팀 · 대표 · 관리자만. 비공개/공개 바꾸기 = 올린 사람 · 재무팀 · 대표 · 관리자 (Firestore 규칙 v69 가 막음). 결재 순서는 휴가와 같음: 팀장 → 대표 → 재무팀 처리
(function () {
'use strict';
const X = window.PBX, F = window.PBFS, B = window.PBF; if (!X || !F || !B) return;
const { E, $, $$, today, lab, when, tsDay, emsg, size, kind, KN, badge } = B, ST = F.ST, LS = F.LST, fs = F.fs, db = F.db;
const KS = [['지출결의', 'approval', '촬영·광고·소모품', '예: 12월 룩북 스튜디오 대관료'], ['구매요청', 'pay', '원단·샘플·부자재', '예: SS 1차 원단 샘플 4종'], ['생산결제', 'ops', '공임·원단 대금', '예: 밴딩 팬츠 2차 공임'], ['기타 기안', 'manual', '계약·품의·협조 요청', '예: 촬영 소품 보관 선반 설치']];
const me = () => ST.user, mail = () => F.myEmail(), org = () => LS.org || {}, fin = () => F.isFinMe(), ceo = () => !!mail() && (org().ceo || '').toLowerCase() === mail(), nm = e => F.nameByEmail(String(e || '').toLowerCase()), TN = F.TEAMN;
const boss = () => fin() || ceo() || F.isAdminMe(), canPriv = a => boss() || (me() && a.uid === me().uid);
const S = { L: [], old: false, ready: false, err: '', tab: 'todo', per: { m: 'month', d: today() }, pw: { m: 'all', d: today() }, k: '', st: '', q: '' }; let un = null, key = '';
// 거래처 칸(vendor) = {n 거래처, b 은행, a 계좌번호, h 예금주} (예전 문서는 글자만)
const V = a => { const v = (a || {}).vendor; return v && typeof v === 'object' ? { n: v.n || '', b: v.b || '', a: v.a || '', h: v.h || '' } : { n: v || '', b: '', a: '', h: '' }; }, BK = ['국민은행', '신한은행', '우리은행', '하나은행', '농협은행', '기업은행', '카카오뱅크', '토스뱅크', '케이뱅크', 'SC제일은행', '씨티은행', '수협은행', '새마을금고', '신협', '우체국', '대구은행(iM뱅크)', '부산은행', '경남은행', '광주은행', '전북은행', '제주은행', '산업은행', '저축은행'], bankTx = v => [v.b, v.a, v.h].filter(Boolean).join(' ');
const man = v => v >= 1e8 ? +(v / 1e8).toFixed(2) + '억' : v >= 1e4 ? Math.round(v / 1e4).toLocaleString('ko-KR') + '만' : v.toLocaleString('ko-KR');
const won = v => v ? '₩' + Number(v).toLocaleString('ko-KR') : '', av = (n, i) => X.av ? X.av(E(String(n || '?').trim().slice(0, 1)), i || 0) : '';
const isW = () => S.tab === 'todo' || S.tab === 'recv', P_ = () => isW() ? S.pw : S.per;      // 결재할·처리할 문서는 밀린 게 숨지 않게 처음엔 전체 기간
const pill = a => a.status === '승인' ? (a.recv ? '<span class="pill ok">처리 완료</span>' : '<span class="pill run">승인</span>') : '<span class="pill ' + ({ 대기: 'wait', 반려: 'no' }[a.status] || '') + '">' + E(a.status) + '</span>';

// ---------- 불러오기: 재무팀·대표·관리자는 전부, 나머지는 공개 문서 + 내가 들어간 문서
function listen() {
  const k = ST.staff && LS.orgReady ? mail() + (boss() ? '|all' : '|me') : ''; if (k === key) return; key = k; S.old = false; go_(k);
}
function go_(k, back) {
  if (un) { un(); un = null; } S.L = []; S.ready = false; S.err = ''; if (!k) return paint();
  const C = fs.collection(db, 'apprs'), P = {}, U = [], need = [], put = (n, D) => { P[n] = D; if (need.some(x => !P[x])) return; const M = {}; need.forEach(x => P[x].forEach(d => { M[d.id] = { id: d.id, ...d.data() }; })); S.L = Object.values(M).sort((a, b) => B.ms(b.createdAt) - B.ms(a.createdAt)); S.ready = true; S.err = ''; paint(); };
  const on = (n, q, bad) => { need.push(n); U.push(() => fs.onSnapshot(q, s => put(n, s.docs), e => { if (bad && e.code === 'permission-denied') { S.old = true; bad(); } else { S.ready = true; S.err = e.code || e.message; paint(); } })); };
  if (/all$/.test(k) && !back) on('all', fs.query(C, fs.orderBy('createdAt', 'desc'), fs.limit(600)), () => go_(k, true));      // 규칙 v69 전이면 내 문서만
  else { on('me', fs.query(C, fs.where('see', 'array-contains', mail()))); if (!back) on('pub', fs.query(C, fs.where('priv', '==', false)), () => put('pub', [])); }
  const off = U.map(f => f()); un = () => off.forEach(f => f());
}
const todo = () => S.L.filter(a => a.status === '대기' && (a.next || '').toLowerCase() === mail()), recv = () => fin() ? S.L.filter(a => a.status === '승인' && !a.recv) : [], mine = () => S.L.filter(a => me() && a.uid === me().uid);
X.appr = { todo, recv, mine: () => mine().filter(a => a.status === '대기'), open: id => { const a = S.L.find(x => x.id === id); if (a) view(a); }, list: () => S.L };

// ---------- 목록 화면
const gate = () => !ST.ready ? '<div class="c gate50"><p>로그인 확인 중…</p></div>' : !ST.user ? '<div class="c gate50"><h2>회사 계정으로 로그인해 주세요</h2><p>@pillowbook.kr 계정으로 로그인하면 볼 수 있어요.</p><button class="btn pri" data-login50>Google 회사 계정으로 로그인</button></div>' : !ST.staff ? '<div class="c gate50"><h2>회사 계정이 아니에요</h2><p>@pillowbook.kr 계정으로 다시 로그인해 주세요.</p><button class="btn" data-logout50>로그아웃</button></div>' : '';
const steps = a => { const L = a.line || []; return '<div class="steps"><i class="d"></i>' + L.map((x, i) => '<i class="' + (x.st === '승인' ? 'd' : a.status === '대기' && i === a.step ? 'cur' : '') + '"></i>').join('') + '<i class="' + (a.recv ? 'd' : a.status === '승인' ? 'cur' : '') + '"></i></div><div class="sm muted" style="margin-top:4px">' + (a.status === '대기' ? E(nm(a.next)) + ' 결재 차례' : a.status === '승인' ? (a.recv ? '재무팀 처리 ' + when(a.recv.at).split(' ')[0] : '재무팀 처리 차례') : E(a.status)) + '</div>'; };
function rows() {
  const q = S.q.trim().toLowerCase(), base = S.tab === 'todo' ? todo() : S.tab === 'recv' ? recv() : S.tab === 'mine' ? mine() : S.L;
  return base.filter(a => B.inPer(P_(), a.d || tsDay(a.createdAt)) && (!S.k || a.kind === S.k) && (!S.st || (S.st === '처리 완료' ? !!a.recv : a.status === S.st && !(S.st === '승인' && a.recv))) && (!q || [a.title, a.name, V(a).n, V(a).h, a.body, a.kind].concat((a.files || []).map(f => f.n)).join(' ').toLowerCase().includes(q)));
}
function table(L) {
  if (!L.length) return '<div class="empty50">' + (S.tab === 'todo' && !todo().length ? '지금 결재할 문서가 없어요.' : S.tab === 'recv' && !recv().length ? '처리할 문서가 없어요.' : S.L.length ? '조건에 맞는 문서가 없어요.' : '아직 올라온 문서가 없어요. 위에서 종류를 골라 첫 결재를 올려 보세요.') + '</div>';
  let day = ''; return '<div class="tblw"><table class="ap68"><tr><th>상태</th><th>종류</th><th>제목</th><th>기안</th><th>결재선</th><th class="r">금액</th></tr>' + L.map((a, i) => { const d = a.d || tsDay(a.createdAt), h = d !== day ? '<tr class="dy68"><td colspan="6">' + lab(d) + '</td></tr>' : ''; day = d; const n = (a.files || []).length;
    return h + '<tr data-a68="' + a.id + '" tabindex="0" role="button"><td>' + pill(a) + '</td><td class="sm">' + E(a.kind) + '</td><td><b style="font-weight:500">' + E(a.title) + '</b>' + (n || a.cn || V(a).n || a.priv ? '<div class="sm muted">' + [a.priv ? '비공개' : '', E(V(a).n), n ? '첨부 ' + n : '', a.cn > 0 ? '메모 ' + a.cn : ''].filter(Boolean).join(' · ') + '</div>' : '') + '</td><td><span style="display:inline-flex;align-items:center;gap:8px;white-space:nowrap">' + av(a.name, i) + E(a.name) + '</span></td><td>' + steps(a) + '</td><td class="r" style="white-space:nowrap">' + won(a.amt) + '</td></tr>'; }).join('') + '</table></div>';
}
const sumTx = L => { const ok = L.filter(a => a.status === '승인'), w = L.filter(a => a.status === '대기'), t = x => x.reduce((s, a) => s + (+a.amt || 0), 0); return '<div class="sm68"><span>문서 <b>' + L.length + '</b>건</span><span>승인 <b>' + ok.length + '</b>건' + (t(ok) ? ' · <b>' + won(t(ok)) + '</b>' : '') + '</span><span>대기 <b>' + w.length + '</b>건' + (t(w) ? ' · ' + won(t(w)) : '') + '</span></div>'; };
function page() {
  const g = gate(), head = X.ph({ crumb: X.crumbOf('approval'), title: '전자결재', desc: '올리면 팀장 → 대표 순서로 결재되고(팀장이 없으면 대표 바로), 승인이 끝나면 재무팀이 처리해요. 엑셀·이미지·PDF를 같이 올릴 수 있어요. 문서는 전 직원에게 보이고, ‘비공개’로 바꾸면 올린 사람·결재선·재무팀·대표·관리자만 봐요.', act: g ? '' : '<button class="btn" data-fb68>' + X.ic('refs') + '첨부 모아보기</button><button class="btn pri" data-new68="지출결의">' + X.ic('plus') + '결재 올리기</button>' });
  if (g) return head + g;
  const cards = '<div class="kc68">' + KS.map(k => '<button class="c gl" type="button" data-new68="' + k[0] + '"><span>' + X.ic(k[1]) + '<b>' + k[0] + '</b><em>새로 쓰기 →</em></span><small>' + k[2] + '</small></button>').join('') + '<button class="c gl" type="button" data-lv68><span>' + X.ic('leave') + '<b>휴가 신청</b><em>휴가로 →</em></span><small>연차·반차·변경</small></button></div>';
  const note = S.err ? '<div class="mock-note" style="border-style:solid"><span>' + (S.err === 'permission-denied' ? '<b>저장 공간이 아직 안 열렸어요.</b> 관리자가 파이어베이스 규칙을 게시하면 바로 쓸 수 있어요.' : '불러오기 실패 (' + E(S.err) + ')') + '</span></div>' : LS.orgReady && !org().ceo ? '<div class="mock-note" style="border-style:solid"><span>대표 계정이 결재선에 없어서 아직 올릴 수 없어요. 관리자가 휴가 › 구성원·결재선에서 넣어 주세요.</span></div>' : S.old && F.isAdminMe() ? '<div class="mock-note" style="border-style:solid"><span>지금은 내가 들어간 문서만 보여요. 파이어베이스 규칙 v69를 게시하면 공개·비공개가 켜져요.</span></div>' : '';
  return head + note + cards + '<div class="c"><div id="ap68" data-nofmt>' + bodyHTML() + '</div></div>';
}
function bodyHTML() {
  if (!S.ready) return '<div class="empty50">불러오는 중…</div>'; if (S.tab === 'recv' && !fin()) S.tab = 'todo';
  const T = [['todo', '결재할 문서', todo().length]].concat(fin() ? [['recv', '처리할 문서', recv().length]] : [], [['mine', '내가 올린 문서', mine().length], ['all', '전체 문서', S.L.length]]), L = rows(), per = S.tab === 'mine' || S.tab === 'all';
  return '<div class="ch"><div class="tabs">' + T.map(t => '<button type="button" class="' + (S.tab === t[0] ? 'on' : '') + '" data-tb68="' + t[0] + '">' + t[1] + '<span class="n">' + t[2] + '</span></button>').join('') + '</div></div>'
    + '<div class="tl68">' + B.per(isW() ? 'apw' : 'appr', P_()) + '<select data-sf68="k" aria-label="종류"><option value="">종류 전체</option>' + KS.map(k => '<option' + (S.k === k[0] ? ' selected' : '') + '>' + k[0] + '</option>').join('') + '</select>' + (per ? '<select data-sf68="st" aria-label="상태"><option value="">상태 전체</option>' + ['대기', '승인', '처리 완료', '반려', '취소'].map(k => '<option' + (S.st === k ? ' selected' : '') + '>' + k + '</option>').join('') + '</select>' : '') + '<input type="search" data-sq68 placeholder="제목·거래처·기안자·파일 이름" aria-label="문서 검색" value="' + E(S.q) + '"></div>'
    + '<div id="al68">' + under(L) + '</div>';
}
const calOf = L => { const M = {}; L.forEach(a => { const d = a.d || tsDay(a.createdAt), x = M[d] = M[d] || { n: 0, t: 0 }; x.n++; if (a.status !== '반려' && a.status !== '취소') x.t += +a.amt || 0; }); Object.values(M).forEach(x => { x.s = x.t ? '₩' + man(x.t) : ''; }); return B.cal(isW() ? 'apw' : 'appr', P_(), M, '건'); };
const under = L => calOf(L) + '<div class="tf68">' + sumTx(L) + (L.length ? '<button type="button" class="btn" data-xl68>목록 엑셀</button>' + (L.some(a => (a.files || []).some(f => !f.gone)) ? '<button type="button" class="btn" data-zp68>첨부 한 번에 받기</button>' : '') : '') + '</div>' + table(L);
function paint(only) {
  window.dispatchEvent(new Event('pb-appr')); const id = X.cur && X.cur.id;
  if (id === 'approval') { const b = $('#ap68'); if (only === 'list' && $('#al68')) $('#al68').innerHTML = under(rows()); else if (b && S.ready && !S.err) b.innerHTML = bodyHTML(); else { const w = $('#page .wrap'); if (w) w.innerHTML = page(); } }
  if (id === 'files') fbPaint();
  const dr = $('#drawer'); if (dr && dr.classList.contains('on') && dr.dataset.ap68) { const a = S.L.find(x => x.id === dr.dataset.ap68); if (a && $('.av68', dr)) fill(dr, a); }
}
const amtOf = s => Math.round(+String(s || '').replace(/[^0-9.]/g, '')) || 0;

// ---------- 서랍: 쓰기
function drw() { const dr = F.drawer(); dr.dataset.n50 = ''; dr.dataset.ap68 = ''; return dr; }
function form(k, a) {
  if (!LS.orgReady) return; const dr = drw(), line = F.lineFor(mail()); let K = a ? a.kind : k || KS[0][0];
  dr.innerHTML = '<button class="x" aria-label="닫기">✕</button><div class="hd"><h2 style="font-size:18px;font-weight:600">' + (a ? '문서 고치기' : '결재 올리기') + '</h2><div class="sm muted">결재선: ' + (line.length ? line.map(x => x.role + ' ' + E(nm(x.email))).join(' → ') + ' → 재무팀' : '설정 전') + '</div></div><div class="bd f50"><label>종류</label><div class="kd59">' + KS.map(x => '<button type="button" class="chip' + (x[0] === K ? ' on' : '') + '" data-kk="' + x[0] + '">' + x[0] + '</button>').join('') + '</div>'
    + '<label for="t68">제목</label><input type="text" id="t68" maxlength="100" value="' + E(a ? a.title : '') + '"><div class="g59"><div><label for="m68" id="ml68">금액 (원)</label><input type="text" inputmode="numeric" id="m68" maxlength="18" value="' + (a && a.amt ? Number(a.amt).toLocaleString('ko-KR') : '') + '" placeholder="예: 1,200,000"></div><div><label for="u68">지급 희망일 (선택)</label><input type="date" id="u68" value="' + E(a ? a.due || '' : '') + '"></div></div>'
    + '<label for="v68">거래처 (선택)</label><input type="text" id="v68" maxlength="60" list="vl70" autocomplete="off" value="' + E(V(a).n) + '" placeholder="예: ○○스튜디오"><datalist id="vl70">' + [...new Set(S.L.map(x => V(x).n).filter(Boolean))].map(x => '<option value="' + E(x) + '">').join('') + '</datalist><label>입금 계좌 (선택)</label><div class="bk70"><input type="text" id="k70" maxlength="20" list="kl70" autocomplete="off" value="' + E(V(a).b) + '" placeholder="은행" aria-label="은행"><input type="text" inputmode="numeric" id="a70" maxlength="30" autocomplete="off" value="' + E(V(a).a) + '" placeholder="계좌번호" aria-label="계좌번호"><input type="text" id="h70" maxlength="30" autocomplete="off" value="' + E(V(a).h) + '" placeholder="예금주" aria-label="예금주"></div><datalist id="kl70">' + BK.map(x => '<option value="' + x + '">').join('') + '</datalist><div class="sm muted" id="n70" role="status" style="margin-top:6px"></div><label for="b68">내용</label><textarea id="b68" style="min-height:150px" placeholder="왜 필요한지, 무엇에 쓰는지 적어 주세요.">' + E(a ? a.body || '' : '') + '</textarea><label>첨부</label><div id="p68"></div><div class="ck"><label><input type="checkbox" id="r68"' + (a && a.priv ? ' checked' : '') + '> 비공개 (결재선·재무팀·대표·관리자만 보기)</label></div><div class="sm muted" style="margin-top:6px">체크하지 않으면 계좌·첨부까지 전 직원이 볼 수 있어요.</div>'
    + '<div class="err" id="e68"></div><div style="display:flex;gap:8px;margin-top:6px"><button class="btn pri" id="s68">' + (a ? '저장' : '결재 올리기') + '</button><button class="btn" id="c68">취소</button></div></div>';
  const ph = () => { $('#t68').placeholder = KS.find(x => x[0] === K)[3]; $('#ml68').textContent = '금액 (원' + (K === '기타 기안' ? ', 있을 때만)' : ')'); }; ph();
  const pk = B.picker($('#p68'), { files: a && a.files, zone: $('.f50', dr), hint: '엑셀·이미지·PDF 등 10개, 한 개 10MB까지 · 캡처는 Ctrl+V' }), close = () => dr.classList.remove('on'), er = m => { $('#e68').textContent = m; };
  requestAnimationFrame(() => dr.classList.add('on')); $('.x', dr).onclick = close; $('#c68').onclick = () => a ? view(a) : close();
  $$('[data-kk]', dr).forEach(b => { b.onclick = () => { K = b.dataset.kk; $$('[data-kk]', dr).forEach(x => x.classList.toggle('on', x === b)); ph(); }; });
  $('#m68').onblur = () => { const v = amtOf($('#m68').value); $('#m68').value = v ? v.toLocaleString('ko-KR') : ''; };
  // 전에 올린 거래처면 그때 계좌를 채워 줌 (직접 적은 게 있으면 안 건드림)
  let auto = ''; $('#v68').onchange = () => { const n = $('#v68').value.trim(), now = $('#k70').value + $('#a70').value + $('#h70').value; if (now && now !== auto) return; const o = n && S.L.find(x => V(x).n === n && V(x).a && x.status !== '반려' && x.status !== '취소'), v = o ? V(o) : { b: '', a: '', h: '' }; $('#k70').value = v.b; $('#a70').value = v.a; $('#h70').value = v.h; auto = v.b + v.a + v.h; $('#n70').textContent = o ? lab(o.d) + ' 결재에 쓴 계좌를 넣었어요. 이번에도 맞는지 확인해 주세요.' : ''; };
  $('#s68').onclick = async () => {
    const title = $('#t68').value.trim(), amt = amtOf($('#m68').value), body = $('#b68').value.trim(), L = F.lineFor(mail()), b = $('#s68');
    if (!title) return er('제목을 적어 주세요.'); if (!amt && K !== '기타 기안') return er('금액을 적어 주세요.'); const vd = { n: $('#v68').value.trim(), b: $('#k70').value.trim(), a: $('#a70').value.trim(), h: $('#h70').value.trim() }; if (vd.a && !/^[0-9][0-9 -]{5,}$/.test(vd.a)) return er('계좌번호는 숫자와 -만 적어 주세요.'); if ((vd.a || vd.b || vd.h) && !(vd.a && vd.b && vd.h)) return er('입금 계좌는 은행·계좌번호·예금주를 모두 적어 주세요.'); if (!body && !pk.n) return er('내용을 적거나 파일을 넣어 주세요.'); if (pk.busy) return er('파일을 준비 중이에요. 잠시만요.');
    if (!a && (!L.length || !org().ceo)) return er('결재선이 아직 없어요. 관리자에게 구성원·결재선 설정을 부탁해 주세요.');
    b.disabled = true; er('저장 중…'); let nu = []; const v = { kind: K, title, amt, vendor: vd, due: $('#u68').value || '', body, priv: $('#r68').checked };
    try {
      const r = a ? fs.doc(db, 'apprs', a.id) : fs.doc(fs.collection(db, 'apprs')), f = await pk.save('appr', r.id, er); nu = f.nu;
      if (a) { await fs.updateDoc(r, { ...v, files: f.files, updatedAt: fs.serverTimestamp() }); await B.drop(pk.gone()); }
      else await fs.setDoc(r, { ...v, files: f.files, uid: me().uid, email: mail(), name: F.nameOf(me()), team: F.teamOf(mail()), d: today(), line: L, step: 0, next: L[0].email, status: '대기', see: [...new Set([mail(), ...L.map(x => x.email)])], cn: 0, createdAt: fs.serverTimestamp(), updatedAt: fs.serverTimestamp() });
      if (!a) { S.tab = 'mine'; S.per = Object.assign(S.per, { m: 'month', d: today() }); S.k = S.st = S.q = ''; paint(); } close();
    } catch (e) { await B.drop(nu); er('저장 실패: ' + emsg(e)); b.disabled = false; }
  };
}

// ---------- 서랍: 보기
function view(a) {
  const dr = drw(); dr.dataset.ap68 = a.id;
  dr.innerHTML = '<button class="x" aria-label="닫기">✕</button><div class="hd"></div><div class="bd"><div class="av68" data-nofmt></div><div class="af68"></div><div class="am68"></div></div>';
  fill(dr, a); B.memo($('.am68', dr), ['apprs', a.id], { count: true, ph: '결재·처리하면서 남길 말을 적어 주세요 (문서를 볼 수 있는 사람에게 보여요)' });
  $('.x', dr).onclick = () => dr.classList.remove('on'); requestAnimationFrame(() => dr.classList.add('on'));
}
function fill(dr, a) {
  const my = me() && a.uid === me().uid, turn = a.status === '대기' && (a.next || '').toLowerCase() === mail(), rc = a.status === '승인' && !a.recv && fin();
  $('.hd', dr).innerHTML = '<span class="pill dk">' + E(a.kind) + '</span> ' + pill(a) + (a.priv ? ' <span class="pill">비공개</span>' : '') + '<h2 style="font-size:20px;font-weight:600;letter-spacing:-.02em;margin:10px 40px 6px 0">' + E(a.title) + '</h2><div class="sm muted">' + E(a.name) + ' · ' + E(TN[a.team] || '팀 미지정') + ' · ' + when(a.createdAt) + '</div>'
    + (turn || rc || canPriv(a) ? '<div style="margin-top:12px;display:flex;gap:8px;flex-wrap:wrap">' + (turn ? '<button class="btn pri" data-ok68>승인</button><button class="btn" data-no68>반려</button>' : '') + (rc ? '<button class="btn pri" data-rc68>처리 완료</button>' : '') + (my && a.status === '대기' ? (!a.step ? '<button class="btn" data-ed68>고치기</button>' : '') + '<button class="btn" data-cx68>올린 것 취소</button>' : '') + (canPriv(a) ? '<button class="btn" data-pv69>' + (a.priv ? '공개로 바꾸기' : '비공개로 바꾸기') + '</button>' : '') + '</div>' + (a.priv ? '<div class="sm muted" style="margin-top:8px">올린 사람·결재선·재무팀·대표·관리자만 보고 있어요.</div>' : '') : '');
  const kv = (k, v) => v ? '<div><span>' + k + '</span><b>' + v + '</b></div>' : '';
  $('.av68', dr).innerHTML = '<div class="kv68">' + kv('금액', won(a.amt)) + kv('거래처', E(V(a).n)) + kv('지급 희망일', a.due ? lab(a.due) : '') + '</div>' + (V(a).a ? '<div class="ac70"><div><span>입금 계좌</span><b>' + E(V(a).b) + ' ' + E(V(a).a) + '</b><span>예금주 ' + E(V(a).h) + '</span></div><button type="button" class="btn" data-cp70>계좌 복사</button></div>' : '') + (a.body ? '<div class="body50">' + E(a.body).replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" target="_blank" rel="noopener">$1</a>') + '</div>' : '')
    + '<div class="ln68w"><h3>결재 진행</h3>' + [['기안', a.name, '올림 ' + when(a.createdAt), 'd']].concat((a.line || []).map((x, i) => [x.role, nm(x.email), x.st === '승인' ? '승인' + (x.at ? ' ' + E(x.at) : '') : x.st === '반려' ? '반려' + (a.why ? ' — ' + E(a.why) : '') : a.status === '대기' && i === a.step ? '결재 차례' : a.status === '취소' ? '취소됨' : '기다리는 중', x.st === '승인' ? 'd' : x.st === '반려' ? 'x' : a.status === '대기' && i === a.step ? 'c' : '']), [['재무팀', a.recv ? a.recv.by : '', a.recv ? '처리 완료 ' + when(a.recv.at) : a.status === '승인' ? '처리 차례' : '승인 뒤 처리', a.recv ? 'd' : a.status === '승인' ? 'c' : '']]).map(x => '<div class="lr68 ' + x[3] + '"><i></i><b>' + E(x[0]) + '</b><span>' + E(x[1] || '') + '</span><em>' + x[2] + '</em></div>').join('') + '</div>';
  const fl = $('.af68', dr), fk = JSON.stringify(a.files || []); if (fl.dataset.k !== fk) { B.list(fl, a.files); fl.dataset.k = fk; }
  const on = (s, f) => { const b = $(s, dr); if (b) b.onclick = () => f(b); };
  on('[data-cp70]', b => { const t = bankTx(V(a)), ok = () => { b.textContent = '복사했어요'; setTimeout(() => { b.textContent = '계좌 복사'; }, 1500); }; navigator.clipboard.writeText(t).then(ok, () => prompt('복사해서 쓰세요', t)); });
  on('[data-ok68]', b => decide(a, true, b)); on('[data-no68]', b => decide(a, false, b)); on('[data-ed68]', () => form(null, a));
  on('[data-pv69]', async b => { if (a.priv && !confirm('이 문서를 공개로 바꿀까요? 내용·첨부·메모를 전 직원이 볼 수 있게 돼요.')) return; b.disabled = true; try { await fs.updateDoc(fs.doc(db, 'apprs', a.id), { priv: !a.priv, updatedAt: fs.serverTimestamp() }); } catch (e) { alert('바꾸기 실패: ' + emsg(e)); b.disabled = false; } });
  on('[data-rc68]', async b => { b.disabled = true; try { await fs.updateDoc(fs.doc(db, 'apprs', a.id), { recv: { by: F.nameOf(me()), email: mail(), at: fs.serverTimestamp() }, updatedAt: fs.serverTimestamp() }); } catch (e) { alert('저장 실패: ' + emsg(e)); b.disabled = false; } });
  on('[data-cx68]', async b => { if (!confirm('올린 결재를 취소할까요? 문서는 ‘취소’로 남아요.')) return; b.disabled = true; try { await fs.updateDoc(fs.doc(db, 'apprs', a.id), { status: '취소', next: '', updatedAt: fs.serverTimestamp() }); } catch (e) { alert('취소 실패: ' + emsg(e)); b.disabled = false; } });
}
async function decide(a, ok, b) {
  let why = ''; if (!ok) { why = prompt('반려 사유를 적어 주세요 (올린 사람에게 보여요)', ''); if (why === null) return; } b.disabled = true;
  const line = (a.line || []).map(x => ({ ...x })), i = a.step || 0, n = new Date(); if (line[i]) { line[i].st = ok ? '승인' : '반려'; line[i].by = F.nameOf(me()); line[i].at = (n.getMonth() + 1) + '/' + n.getDate() + ' ' + String(n.getHours()).padStart(2, '0') + ':' + String(n.getMinutes()).padStart(2, '0'); }
  const last = i + 1 >= line.length, u = { line, step: ok && !last ? i + 1 : i, updatedAt: fs.serverTimestamp() }; if (!ok) Object.assign(u, { status: '반려', next: '', why: why.trim().slice(0, 300) }); else if (last) Object.assign(u, { status: '승인', next: '' }); else u.next = line[i + 1].email;
  try { await fs.updateDoc(fs.doc(db, 'apprs', a.id), u); } catch (e) { alert('저장 실패: ' + emsg(e)); b.disabled = false; }
}

// ---------- 목록 엑셀 · 첨부 한 번에 받기
const safe = s => String(s || '').replace(/[\\/:*?"<>|\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60), tag = st => st.m === 'all' ? '전체' : st.m === 'month' ? st.d.slice(0, 7) : st.d;
async function xlAppr(L) { await B.sheet('전자결재_' + tag(P_()) + '.xlsx', [['전자결재', [['올린 날', '상태', '공개', '종류', '제목', '기안자', '팀', '거래처', '금액', '은행', '계좌번호', '예금주', '지급 희망일', '결재', '처리(재무팀)', '첨부', '내용']].concat(L.map(a => [a.d, a.recv ? '처리 완료' : a.status, a.priv ? '비공개' : '공개', a.kind, a.title, a.name, TN[a.team] || '', V(a).n, a.amt || '', V(a).b, V(a).a, V(a).h, a.due || '', (a.line || []).map(x => x.role + ' ' + nm(x.email) + (x.st !== '대기' ? ' ' + x.st + (x.at ? '(' + x.at + ')' : '') : '')).join(' → '), a.recv ? a.recv.by + ' ' + when(a.recv.at) : '', (a.files || []).map(f => f.n).join('\n'), a.body || ''])), [11, 9, 8, 10, 34, 9, 12, 16, 13, 12, 20, 12, 12, 34, 18, 34, 40]]]); }
async function zipAll(R, name, b) {
  R = R.filter(r => !r.f.gone); const tot = R.reduce((s, r) => s + (r.f.sz || 300000), 0); if (!R.length) return; if (tot > 300 * 1048576) return alert('한 번에 받기엔 너무 커요 (' + size(tot) + '). 기간을 줄여서 나눠 받아 주세요.');
  const t = b ? b.textContent : '', used = {}, out = [], bad = []; if (b) b.disabled = true;
  for (let i = 0; i < R.length; i++) { const r = R[i]; if (b) b.textContent = '받는 중 ' + (i + 1) + '/' + R.length; try { const dir = r.d + '_' + safe(r.src + ' ' + r.title) + '_' + safe(r.who) + '/', m = /^(.*?)(\.[^.]*)?$/.exec(safe(r.f.n) || '파일'); let p = dir + m[0], k = 2; while (used[p]) p = dir + m[1] + ' (' + k++ + ')' + (m[2] || ''); used[p] = 1; out.push({ path: p, u8: await B.body(r.f), at: new Date(r.d + 'T12:00:00') }); } catch (e) { bad.push(r.f.n + ' — ' + emsg(e)); } }
  if (out.length) B.saveAs(B.zip(out), name + '.zip'); if (b) { b.disabled = false; b.textContent = t; } if (bad.length) alert('못 받은 파일 ' + bad.length + '개\n' + bad.slice(0, 8).join('\n'));
}
const rowsOf = a => (a.files || []).map(f => ({ k: 'a|' + a.id + '|' + f.id, src: '전자결재', d: a.d || tsDay(a.createdAt), title: a.kind + ' ' + a.title, who: a.name, f, a }));

// ---------- 자료실: 공지 + 전자결재 첨부 모아보기
const FB = { per: { m: 'month', d: today() }, src: '', k: '', q: '', sel: new Set() };
function all() {
  const R = []; S.L.forEach(a => R.push(...rowsOf(a)));
  ST.notices.forEach(p => { const d = tsDay(p.createdAt), o = { src: '공지', d, title: p.title, who: p.author && p.author.name, p }; (p.files || []).forEach(f => R.push({ ...o, k: 'n|' + p.id + '|' + f.id, f })); (p.imgs || []).forEach((x, i) => R.push({ ...o, k: 'i|' + p.id + '|' + x.id, f: { id: x.id, img: true, n: (x.n || '이미지 ' + (i + 1)).replace(/\.[a-z0-9]+$/i, '') + '.jpg' } })); });
  return R.sort((a, b) => a.d < b.d ? 1 : a.d > b.d ? -1 : 0);
}
const fbRows = () => { const q = FB.q.trim().toLowerCase(); return all().filter(r => B.inPer(FB.per, r.d) && (!FB.src || r.src === FB.src) && (!FB.k || kind(r.f.n) === FB.k) && (!q || [r.f.n, r.title, r.who].join(' ').toLowerCase().includes(q))); };
function fbUnder() {
  const R = fbRows(), sel = R.filter(r => FB.sel.has(r.k)), live = R.filter(r => !r.f.gone), sz = L => size(L.reduce((s, r) => s + (r.f.sz || 0), 0)); let day = '';
  return B.cal('fb', FB.per, B.tally(R, r => r.d), '개') + '<div class="tf68"><div class="sm68"><span>파일 <b>' + R.length + '</b>개</span>' + (sel.length ? '<span>고른 것 <b>' + sel.length + '</b>개 · ' + sz(sel) + '</span>' : '') + '</div>' + (sel.length ? (fin() ? '<button type="button" class="btn" data-fe68>고른 파일 비우기</button>' : '') + '<button type="button" class="btn pri" data-fs68>고른 것 받기</button>' : live.length ? '<button type="button" class="btn" data-fx68>목록 엑셀</button><button type="button" class="btn pri" data-fz68>' + live.length + '개 모두 받기</button>' : '') + '</div>'
    + (R.length ? R.map(r => { const h = r.d !== day ? '<div class="fd68">' + lab(r.d) + '</div>' : ''; day = r.d; return h + '<div class="fr68' + (r.f.gone ? ' gone' : '') + '"><input type="checkbox" data-fc68="' + E(r.k) + '" aria-label="' + E(r.f.n) + ' 고르기"' + (FB.sel.has(r.k) ? ' checked' : '') + (r.f.gone ? ' disabled' : '') + '>' + badge(r.f.n) + '<div><b>' + E(r.f.n) + '</b><span>' + r.src + ' · ' + E(r.title) + ' · ' + E(r.who || '') + (r.f.gone ? ' · ' + E(r.f.gone) + ' 비움' : r.f.sz ? ' · ' + size(r.f.sz) : '') + '</span></div><button type="button" class="btn" data-fo68="' + E(r.k) + '">글·메모</button>' + (B.canPeek(r.f) ? '<button type="button" class="btn" data-fp68="' + E(r.k) + '">보기</button>' : '') + (r.f.gone ? '' : '<button type="button" class="btn" data-fg68="' + E(r.k) + '">받기</button>') + '</div>'; }).join('') : '<div class="empty50">' + (all().length ? '이 기간엔 올라온 파일이 없어요. 날짜를 옮기거나 ‘전체’를 눌러 보세요.' : '아직 올라온 파일이 없어요. 공지나 전자결재에 파일을 넣으면 여기에 모여요.') + '</div>');
}
function fbPage() {
  const g = gate(), head = X.ph({ crumb: X.crumbOf('files'), title: '자료실', desc: '공지와 전자결재에 올라온 엑셀·이미지·PDF를 날짜별로 모아 봐요. 여러 개를 한 번에 받을 수 있어요. 비공개 결재의 첨부는 올린 사람·결재선·재무팀·대표·관리자에게만 보여요.' }); if (g) return head + g;
  const use = fin() || F.isAdminMe() ? all().reduce((s, r) => s + (r.f.gone ? 0 : r.f.sz || 300000), 0) : 0, pc = Math.round(use / B.CAP * 100);
  return head + (fin() || F.isAdminMe() ? '<div class="us68' + (pc >= 80 ? ' hi' : '') + '"><span>파일 저장 공간 <b>' + size(use) + '</b> / 1GB</span><i><u style="width:' + Math.max(1, Math.min(100, pc)) + '%"></u></i><span>' + (pc >= 80 ? '거의 찼어요. 예전 파일은 받아서 회사 드라이브에 옮기고 재무팀이 ‘비우기’를 해 주세요.' : '재무팀이 다 받은 예전 파일은 골라서 비울 수 있어요. 글과 파일 이름은 남아요.') + '</span></div>' : '')
    + '<div class="c"><div class="tl68">' + B.per('fb', FB.per) + '<select data-ff68="src" aria-label="올라온 곳"><option value="">공지·결재 전체</option>' + ['공지', '전자결재'].map(x => '<option' + (FB.src === x ? ' selected' : '') + '>' + x + '</option>').join('') + '</select><select data-ff68="k" aria-label="파일 종류"><option value="">파일 종류 전체</option>' + Object.keys(KN).map(k => '<option value="' + k + '"' + (FB.k === k ? ' selected' : '') + '>' + KN[k] + '</option>').join('') + '</select><input type="search" data-fq68 placeholder="파일·제목·올린 사람" aria-label="파일 검색" value="' + E(FB.q) + '"></div><div id="fl68">' + fbUnder() + '</div></div>';
}
function fbPaint(only) { if (!X.cur || X.cur.id !== 'files') return; const l = $('#fl68'); if (only && l) l.innerHTML = fbUnder(); else { const w = $('#page .wrap'); if (w) w.innerHTML = fbPage(); } }
const fbOf = k => all().find(r => r.k === k);
async function empty(R, b) {
  R = R.filter(r => !r.f.img && !r.f.gone); if (!R.length) return alert('공지 본문 이미지는 여기서 비울 수 없어요. 첨부 파일만 골라 주세요.');
  if (!confirm('고른 파일 ' + R.length + '개를 그룹웨어에서 비울까요?\n\n글과 파일 이름은 남고, 파일 내용은 완전히 지워져요. 되돌릴 수 없으니 먼저 받아 두셨는지 확인해 주세요.')) return;
  b.disabled = true; b.textContent = '비우는 중…'; const G = {}; R.forEach(r => { const k = r.a ? 'apprs|' + r.a.id : 'notices|' + r.p.id; (G[k] = G[k] || []).push(r.f); });
  for (const k in G) { const [c, id] = k.split('|'), ref = fs.doc(db, c, id); try { const s = await fs.getDoc(ref), ids = G[k].map(f => f.id); await fs.updateDoc(ref, { files: (s.data().files || []).map(f => ids.includes(f.id) ? { ...f, gone: today() } : f), updatedAt: fs.serverTimestamp() }); await B.drop(G[k]); ids.forEach(i => FB.sel.forEach(x => { if (x.endsWith('|' + i)) FB.sel.delete(x); })); } catch (e) { alert('비우기 실패: ' + emsg(e)); } } fbPaint();
}

// ---------- 연결
X.R.approval = page; X.A.approval = () => {}; X.R.files = fbPage; X.A.files = () => {};
const I = X.ITEM || {}; if (I.approval) { I.approval.st = null; I.approval.bd = 0; } if (I.files) { I.files.st = null; I.files.nw = 1; } if (X.menu) X.menu();
B.onPer('appr', S.per, () => paint()); B.onPer('apw', S.pw, () => paint()); B.onPer('fb', FB.per, () => fbPaint());
document.addEventListener('click', e => {
  const t = s => e.target.closest(s), id = X.cur && X.cur.id; let b;
  if (id === 'approval') {
    if ((b = t('[data-new68]'))) return form(b.dataset.new68); if (t('[data-lv68]')) { X.go('leave'); const n = $('[data-new51]'); if (n) n.click(); return; } if (t('[data-fb68]')) { FB.src = '전자결재'; return X.go('files'); }
    if ((b = t('[data-tb68]'))) { S.tab = b.dataset.tb68; return paint(); } if ((b = t('[data-a68]'))) { const a = S.L.find(x => x.id === b.dataset.a68); if (a) view(a); return; }
    if ((b = t('[data-xl68]'))) { b.disabled = true; xlAppr(rows()).catch(x => alert('엑셀 만들기 실패: ' + emsg(x))).finally(() => { b.disabled = false; }); return; } if ((b = t('[data-zp68]'))) return zipAll(rows().flatMap(rowsOf), '전자결재_첨부_' + tag(P_()), b);
  }
  if (id === 'files') {
    if ((b = t('[data-fo68]'))) { const r = fbOf(b.dataset.fo68); if (r) { if (r.a) view(r.a); else F.openNotice(r.p.id); } return; }
    if ((b = t('[data-fp68],[data-fg68]'))) { const pk = b.dataset.fp68 != null, r = fbOf(pk ? b.dataset.fp68 : b.dataset.fg68); if (!r) return; b.disabled = true; (pk ? B.peek(r.f) : B.get(r.f)).catch(x => alert('파일을 열지 못했어요: ' + emsg(x))).finally(() => { b.disabled = false; }); return; }
    if ((b = t('[data-fz68]'))) return zipAll(fbRows(), '첨부파일_' + tag(FB.per), b); if ((b = t('[data-fs68]'))) return zipAll(fbRows().filter(r => FB.sel.has(r.k)), '첨부파일_' + tag(FB.per) + '_선택', b); if ((b = t('[data-fe68]'))) return empty(fbRows().filter(r => FB.sel.has(r.k)), b);
    if ((b = t('[data-fx68]'))) return B.sheet('첨부목록_' + tag(FB.per) + '.xlsx', [['첨부', [['날짜', '올라온 곳', '제목', '올린 사람', '파일', '크기(KB)', '비고']].concat(fbRows().map(r => [r.d, r.src, r.title, r.who || '', r.f.n, r.f.sz ? Math.round(r.f.sz / 1024) : '', r.f.gone ? r.f.gone + ' 비움' : ''])), [11, 10, 36, 10, 40, 10, 16]]]).catch(x => alert('엑셀 만들기 실패: ' + emsg(x)));
  }
});
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches && e.target.matches('tr[data-a68]')) e.target.click(); });
document.addEventListener('change', e => { const x = e.target, d = x.dataset || {}; if (d.sf68) { S[d.sf68] = x.value; paint('list'); } else if (d.ff68) { FB[d.ff68] = x.value; fbPaint(1); } else if (d.fc68) { if (x.checked) FB.sel.add(d.fc68); else FB.sel.delete(d.fc68); fbPaint(1); const c = $$('[data-fc68]').find(y => y.dataset.fc68 === d.fc68); if (c) c.focus(); } });
document.addEventListener('input', e => { const d = e.target.dataset || {}; if (d.sq68 != null) { S.q = e.target.value; paint('list'); } else if (d.fq68 != null) { FB.q = e.target.value; fbPaint(1); } });
['pb-org', 'pb-auth'].forEach(e => window.addEventListener(e, listen)); window.addEventListener('pb-notices', () => fbPaint(1)); window.addEventListener('pb-users', () => { if (X.cur && X.cur.id === 'approval') paint('list'); });
const st = document.createElement('style'); st.textContent = `
.kc68{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:12px;margin-bottom:16px}.kc68 button{text-align:left;display:block;font:inherit;color:inherit}.kc68 span{display:flex;align-items:center;gap:9px}.kc68 b{font-size:14px;font-weight:600;white-space:nowrap}.kc68 em{margin-left:auto;font-style:normal;font-size:12px;color:var(--ink2);white-space:nowrap}.kc68 small{display:block;margin-top:8px;font-size:12px;color:var(--ink2)}
@media(max-width:1180px){.kc68 em{display:none}}@media(max-width:860px){.kc68{grid-template-columns:repeat(2,minmax(0,1fr))}}
.tl68{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin:4px 0 12px}.tl68 select,.tl68 input[type=search]{font:inherit;font-size:13px;border:1px solid var(--line-2);border-radius:999px;padding:8px 14px;background:var(--card);color:var(--ink);outline:0}.tl68 input[type=search]{flex:1 1 200px;min-width:0}.tl68 select:focus-visible,.tl68 input:focus{border-color:var(--ink)}
.tf68{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:10px 0;border-top:1px solid var(--line)}.sm68{display:flex;gap:6px 18px;flex-wrap:wrap;margin-right:auto;font-size:12.5px;color:var(--ink2)}.sm68 b{color:var(--ink);font-weight:600}
.ap68 tr[data-a68]{cursor:pointer}.ap68 tr[data-a68]:hover td{background:rgba(17,17,17,.03)}html.dark .ap68 tr[data-a68]:hover td{background:rgba(255,255,255,.05)}.ap68 tr:focus-visible{outline:2px solid var(--ink);outline-offset:-2px}.ap68 .dy68 td,.fd68{font-size:12.5px;font-weight:600;padding:14px 0 6px!important;color:var(--ink)}.ap68{min-width:720px}
.fd68{border-top:1px solid var(--line)}.fd68+.fr68{border-top:0}.fr68 input[type=checkbox]{width:17px;height:17px;flex:none}
.kv68{display:flex;flex-wrap:wrap;gap:10px 28px;margin-bottom:14px}.kv68:empty{display:none}.kv68 span{display:block;font-size:11.5px;color:var(--ink2)}.kv68 b{font-size:16px;font-weight:600}
.ln68w{margin-top:18px;padding-top:14px;border-top:1px solid var(--line)}.ln68w h3{font-size:13.5px;font-weight:600;margin:0 0 8px}.lr68{display:grid;grid-template-columns:14px 92px minmax(0,1fr) auto;gap:10px;align-items:center;font-size:12.5px;padding:5px 0}.lr68 i{width:9px;height:9px;border-radius:50%;border:1.5px solid var(--ink3)}.lr68.d i{background:var(--ink);border-color:var(--ink)}.lr68.c i{border-color:#D9A62E;background:#D9A62E}.lr68.x i{border-color:#C0392B;background:#C0392B}.lr68 b{font-weight:600}.lr68 em{font-style:normal;color:var(--ink2);text-align:right}
.us68{display:flex;align-items:center;gap:12px;flex-wrap:wrap;font-size:12.5px;color:var(--ink2);margin:0 4px 14px}.us68 b{color:var(--ink)}.us68 i{flex:0 0 140px;height:6px;border-radius:9px;background:rgba(17,17,17,.1);overflow:hidden}html.dark .us68 i{background:rgba(255,255,255,.14)}.us68 u{display:block;height:100%;background:var(--ink)}.us68.hi u{background:#C0392B}
html.dark .f50 input[type=text],html.dark .f50 select,html.dark .f50 textarea{background:var(--card);color:var(--ink)}html.dark .f50 select option{background:#222}
.bk70{display:grid;grid-template-columns:1fr 1.6fr 1fr;gap:8px}@media(max-width:480px){.bk70{grid-template-columns:1fr 1fr}.bk70 #a70{grid-column:1/-1;grid-row:2}}
.ac70{display:flex;align-items:center;gap:12px;padding:12px 14px;margin-bottom:14px;border-radius:14px;background:var(--card-2);border:1px solid var(--line)}.ac70>div{flex:1;min-width:0}.ac70 span{display:block;font-size:11.5px;color:var(--ink2)}.ac70 b{display:block;font-size:15px;font-weight:600;overflow-wrap:anywhere}.ac70 .btn{flex:none}
#wm68{margin:0;padding:0;border:0}
@media(max-width:640px){.fr68{flex-wrap:wrap}.fr68>div{flex-basis:55%}.lr68{grid-template-columns:14px 84px minmax(0,1fr)}.lr68 em{grid-column:2/-1;text-align:left}}
`; document.head.appendChild(st);
listen(); if (X.cur && (X.cur.id === 'approval' || X.cur.id === 'files')) X.go(X.cur.id);
})();
