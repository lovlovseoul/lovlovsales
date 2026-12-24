// 언어 선택 (한국어 · English · 中文) — v72 (12/19)
// 화면을 그린 뒤 글자만 바꿔 치움. 순서: 사전(i18n.json) → 낱말 조합 → 크롬 내장 번역(PC 크롬·엣지) → 없으면 한국어 그대로
// 원래 한국어는 M 에 들고 있다가 한국어로 돌아갈 때 되돌림. 기존 코드가 textContent 로 한국어를 찾는 곳이 있어 읽을 땐 원문을 돌려줌
// 상품명·사람 이름·숫자는 번역하지 않음. 새 화면을 만들면 i18n.json 에 문구를 더할 것(없으면 자동 번역으로 나옴)
(function (root) {
'use strict';
const H = /[가-힣]/, NUM = /\d[\d,]*(?:\.\d+)?/g, DAY = { en: { 월: 'Mon', 화: 'Tue', 수: 'Wed', 목: 'Thu', 금: 'Fri', 토: 'Sat', 일: 'Sun' }, zh: { 월: '周一', 화: '周二', 수: '周三', 목: '周四', 금: '周五', 토: '周六', 일: '周日' } }, MON = ['', 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const big = n => n >= 1e9 ? +(n / 1e9).toFixed(2) + 'B' : n >= 1e6 ? +(n / 1e6).toFixed(2) + 'M' : n >= 1e4 ? +(n / 1e3).toFixed(1) + 'K' : n.toLocaleString('en-US'), nn = s => +String(s).replace(/,/g, '');
// 숫자에 붙은 말: [한국어 꼴, 영어, 중국어]. ND = 날짜·숫자
const N = '(\\d[\\d,]*(?:\\.\\d+)?)', D = '((?:\\d{4}-)?\\d{1,2}[/-]\\d{1,2}(?: ?\\([^)]{1,4}\\))?(?: \\d{1,2}:\\d{2})?)', Z = '(?![가-힣])';
const RULE = [
  ['작년 (\\d[\\d./–-]*) 대비', a => 'vs last year ' + a, a => '较去年' + a], ['작년 ' + N + '월 대비', a => 'vs last ' + MON[+a], a => '较去年' + a + '月'], [D + ' 기준' + Z, a => 'as of ' + a, a => '截至' + a],
  [N + '억 ?' + N + '만' + Z, (a, b) => '₩' + big(nn(a) * 1e8 + nn(b) * 1e4), (a, b) => a + '亿' + b + '万'], [N + '억' + Z, a => '₩' + big(nn(a) * 1e8), a => a + '亿'], [N + '만원?' + Z, a => '₩' + big(nn(a) * 1e4), a => a + '万'], [N + '원' + Z, a => '₩' + a, a => a + '韩元'],
  [N + '년 ?' + N + '월' + Z, (a, b) => MON[+b] + ' ' + a, (a, b) => a + '年' + b + '月'], [N + '월 ?' + N + '일' + Z, (a, b) => MON[+a] + ' ' + b, (a, b) => a + '月' + b + '日'], [N + '월' + Z, a => MON[+a] || a, a => a + '月'], [N + '년' + Z, a => a, a => a + '年'],
  [D + '[까]지' + Z, a => 'through ' + a, a => '截至' + a], [D + '부터' + Z, a => 'from ' + a, a => a + '起'], [N + '일 전' + Z, a => a + 'd ago', a => a + '天前'], [N + '일째' + Z, a => 'day ' + a, a => '第' + a + '天'], [N + '일 안' + Z, a => 'within ' + a + ' days', a => a + '天内'], [N + '주 전' + Z, a => a + 'w ago', a => a + '周前'], [N + '주 뒤' + Z, a => 'in ' + a + 'w', a => a + '周后'], [N + '일 뒤' + Z, a => 'in ' + a + 'd', a => a + '天后'], [N + '일' + Z, a => a + (a === '1' ? ' day' : ' days'), a => a + '天'], [N + '주' + Z, a => a + (a === '1' ? ' week' : ' weeks'), a => a + '周'],
  [N + '시간' + Z, a => a + 'h', a => a + '小时'], [N + '시 ?' + N + '분' + Z, (a, b) => a + ':' + String(b).padStart(2, '0'), (a, b) => a + '点' + b + '分'], [N + '시' + Z, a => a + ':00', a => a + '点'], [N + '분' + Z, a => a + ' min', a => a + '分钟'],
  [N + '장' + Z, a => a + (a === '1' ? ' pc' : ' pcs'), a => a + '件'], [N + '건' + Z, a => a, a => a + '条'], [N + '개' + Z, a => a, a => a + '个'], [N + '명' + Z, a => a + (a === '1' ? ' person' : ' people'), a => a + '人'], [N + '곳' + Z, a => a + (a === '1' ? ' place' : ' places'), a => a + '处'], [N + '위' + Z, a => '#' + a, a => '第' + a + '名'], [N + '차' + Z, a => 'batch ' + a, a => '第' + a + '批'], [N + '회' + Z, a => a + (a === '1' ? ' time' : ' times'), a => a + '次'], [N + '배' + Z, a => '×' + a, a => a + '倍'], [N + '색' + Z, a => a + ' colors', a => a + '色'], [N + '종' + Z, a => a + ' types', a => a + '种'], [N + '줄' + Z, a => a + ' rows', a => a + '行'], [N + '팀' + Z, a => a + ' teams', a => a + '个团队']
].map(r => [new RegExp(r[0], 'g'), r[1], r[2]]);

function make(lang, J) {          // J: {f:{한국어:[en,zh]}, t:{낱말:[en,zh]}, keep:[상품명]}
  const i = lang === 'en' ? 0 : 1, F = new Map(), T = new Map(), esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), nk = s => s.replace(NUM, '#').replace(/\([월화수목금토일]\)/g, '(%)');
  for (const k in J.f) F.set(nk(k), [J.f[k][i], nk(k) !== k && !/#/.test(k)]); for (const k in J.t) T.set(k, J.t[k][i]);
  const TR = new RegExp(Array.from(T.keys()).sort((a, b) => b.length - a.length).map(esc).join('|') || '$^', 'g'), KW = new Set(J.keep || []); let KR = null, KN = -1; const X = new Map(), sg = s => lang === 'en' ? s.replace(/(^|[^\d.,])1 (day|week|row|place|time|type|color|year)s\b/g, '$11 $2').replace(/(^|[^\d.,])1 people\b/g, '$11 person').replace(/(^|[^\d.,])1 pcs\b/g, '$11 pc') : s;
  const keepRe = () => { if (KN !== KW.size) { KN = KW.size; KR = KN ? new RegExp(Array.from(KW).filter(x => x.length > 1).sort((a, b) => b.length - a.length).map(esc).join('|'), 'g') : null; } return KR; };
  const cap = (s, o) => lang === 'en' && H.test(o.trim()[0] || '') ? s.replace(/^([^A-Za-z₩#\d]*)([a-z])(?![A-Z])/, (m, a, b) => a + b.toUpperCase()) : s;
  const fill = (v, ns, ks, ds) => { let a = 0, b = 0, c = 0; return v.replace(/\{(\d)([억만월])\}/g, (m, n, u) => u === '월' ? MON[+ns[n - 1]] || '' : '₩' + big(nn(ns[n - 1]) * (u === '억' ? 1e8 : 1e4))).replace(/\$(\d)/g, (m, n) => ns[n - 1] || '').replace(/\(%\)/g, () => '(' + (DAY[lang][ds[c++]] || '') + ')').replace(/#/g, () => ns[a] !== undefined ? ns[a++] : '#').replace(/@/g, () => ks[b++] || '@'); };
  // 한 조각. 못 바꾸면 null
  function one(s, whole) {
    if (!H.test(s)) return s; const ks = [], kr = keepRe(); let x = kr ? s.replace(kr, m => { ks.push(m); return '@'; }) : s; if (!H.test(x)) return s; if (X.has(s)) return X.get(s);
    const ns = x.match(NUM) || [], f = F.get(nk(x)); if (f) return f[1] ? f[0] : sg(fill(f[0], ns, ks, (x.match(/\([월화수목금토일]\)/g) || []).map(q => q[1])));
    if (whole) return null;
    if (x.length > 60) return null;
    let y = x.replace(/\(([월화수목금토일])\)/g, (m, d) => '(' + DAY[lang][d] + ')').replace(/\(([월화수목금토일])요일\)/g, (m, d) => '(' + DAY[lang][d] + ')'); for (const r of RULE) y = y.replace(r[0], (m, a, b) => ' ' + r[i + 1](a, b) + ' ');
    y = y.replace(TR, m => '\u0001' + T.get(m) + '\u0001'); if (H.test(y)) return null;
    y = y.replace(/\u0001\s*\u0001/g, lang === 'en' ? ' ' : '').replace(/\u0001/g, lang === 'en' ? ' ' : '').replace(/\s+/g, ' ').replace(/ ([)\]’”,.:%])/g, '$1').replace(/([(\[‘“]) /g, '$1').trim();
    y = y.replace(/ *· */g, '·'); if (lang === 'zh') y = y.replace(/([\u4e00-\u9fff]) (?=[\u4e00-\u9fff])/g, '$1'); let b = 0; return sg(y.replace(/@/g, () => ks[b++] || '@'));
  }
  // 한 덩어리: 통째로 → ' · ' 같은 사이표로 나눠서. [결과, 남은 한국어가 있나]
  function str(s) {
    const m = s.match(/^(\s*)([\s\S]*?)(\s*)$/), b = m[2].replace(/\s+/g, ' ');
    const left = []; const go = (p, lv) => { const q = one(p, / [·—–|→] /.test(p)); if (q != null) return q; if (lv > 2) { left.push(p); return p; } const P = p.split([/( [·—–|→] )/, /(: | = )/, /(, | \/ )/][lv]); if (lv === 2 && P.some((x, k) => !(k % 2) && one(x) == null)) return go(p, 3); return P.length < 2 ? go(p, lv + 1) : P.map((x, k) => k % 2 ? x : go(x, lv + 1)).join(''); };
    const o = cap(go(b, 0), b); return [m[1] + o + m[3], left.length ? left : false];
  }
  return { str, one, learn: (k, v) => X.set(k, v), keep: L => L.forEach(x => x && KW.add(x)), kre: keepRe };
}
if (typeof module !== 'undefined' && module.exports) { module.exports = { make }; return; }

const V = '1221b', LG = [['ko', '한국어'], ['en', 'English'], ['zh', '中文']], SKIP = 'script,style,textarea,noscript,[contenteditable="true"],[data-nolang]', AT = ['placeholder', 'title', 'aria-label'];
// 랭킹·레퍼런스 카드의 다른 브랜드 상품명은 원문 그대로 둠
const CARD = '.nm,.br,.onm,.obr,.ownm,.pn', RAW = /ranking\.html|ref_summer\.html/;
let lang = 'ko', EN = null, J = null, TRN = null, mtOn = false, users = 0; const M = new WeakMap(), DOCS = new Map(), CH = new Map(), MT = new Map(), Q = []; let busy = false;
const get = () => { try { const v = localStorage.getItem('pbLang'); return LG.some(x => x[0] === v) ? v : 'ko'; } catch (e) { return 'ko'; } }, put = v => { try { localStorage.setItem('pbLang', v); } catch (e) {} };
function look(s) { let r = CH.get(s); if (!r) { r = EN.str(s); if (CH.size > 20000) CH.clear(); CH.set(s, r); } return r; }
const raw = e => { const d = e.ownerDocument; return !!e.closest(CARD) && (RAW.test(d.URL) || !!e.closest('#hRank,#hComp,.rk')); };

const UN = { en: { 일: 'days', 개: '', 건: '', 장: 'pcs', 명: 'people', 곳: 'places', 위: '', '건 ·': ' ·', '개 ·': ' ·', '장 ·': 'pcs ·' }, zh: { 일: '天', 개: '个', 건: '条', 장: '件', 명: '人', 곳: '处', 위: '名', '건 ·': '条 ·', '개 ·': '个 ·', '장 ·': '件 ·' } }, BT = { en: { 승인: 'Approve', 반려: 'Reject', 접수: 'Receive', '처리 완료': 'Mark processed' }, zh: { 승인: '批准', 반려: '驳回', 접수: '接收', '처리 완료': '处理完成' } };
function before(n) { const w = n.ownerDocument.createTreeWalker((n.parentElement.parentElement || n.parentElement), 4); w.currentNode = n; let p; while ((p = w.previousNode())) if (p.data.trim()) return p.data; return ''; }
function word(n, e, v) {
  const k = v.trim(), b = UN[lang][k] !== undefined || lang === 'en' ? before(n) : ''; if (UN[lang][k] !== undefined && /\d$/.test(b)) { const u = UN[lang][k]; return [(lang === 'en' && u && u[0] !== ' ' ? ' ' : '') + u, false]; }
  if (BT[lang][k] && e.closest('.btn')) return [BT[lang][k], false]; const r = look(v); return lang === 'en' && /[A-Za-z0-9]$/.test(b) && /^[A-Za-z0-9₩]/.test(r[0]) ? [' ' + r[0], r[1]] : r;
}
function node(n) {
  const e = n.parentElement, v = n.nodeValue; if (!e || !v || e.closest(SKIP)) return; const m = M.get(n); if (m && m.out === v) return; if (!H.test(v)) { if (m) M.delete(n); return; }
  if (raw(e)) return; if (e.tagName === 'OPTION' && !e.hasAttribute('value')) e.setAttribute('value', e.value);
  const r = word(n, e, v); if (r[0] !== v) { M.set(n, { o: v, out: r[0] }); n.nodeValue = r[0]; } if (r[1]) ask(r[1], () => { if (!n.isConnected) return; const c = M.get(n), o = c ? c.o : n.nodeValue; if (o !== v || (c && c.out !== n.nodeValue)) return; const t = word(n, e, v)[0]; if (t === n.nodeValue) return; M.set(n, { o: v, out: t }); n.nodeValue = t; if (e.tagName !== 'OPTION') { e.classList.add('mt72'); if (!e.title) { e.dataset.ot = '1'; e.title = v.trim(); } } });
}
function attr(e) { if (e.closest('[data-nolang]')) return; AT.forEach(a => { if (a === 'title' && e.dataset.ot) return; const v = e.getAttribute(a); if (!v || v.length > 400 || !H.test(v)) return; const r = look(v); e._l72 = e._l72 || {}; const set = t => { e._l72[a] = { o: v, out: t }; e.setAttribute(a, t); }; if (r[0] !== v) set(r[0]); if (r[1] && a === 'placeholder') ask(r[1], () => { const c = e._l72[a]; if ((c ? c.o : e.getAttribute(a)) === v) set(look(v)[0]); }); }); }
function walk(r) { if (r.nodeType === 3) return node(r); if (r.nodeType !== 1 || r.closest(SKIP)) { if (r.nodeType === 1 && r.matches('textarea')) attr(r); return; } const w = r.ownerDocument.createTreeWalker(r, 4), L = []; let n; while ((n = w.nextNode())) if (H.test(n.nodeValue)) L.push(n); L.forEach(node); if (r.matches('[placeholder],[title],[aria-label]')) attr(r); r.querySelectorAll('[placeholder],[title],[aria-label]').forEach(attr); r.querySelectorAll('iframe').forEach(frame); if (r.tagName === 'IFRAME') frame(r); }
function frame(f) { const go = () => { try { if (f.contentDocument && f.contentDocument.body && f.contentWindow.location.href !== 'about:blank') attach(f.contentDocument); } catch (e) {} }; if (!f._f72) { f._f72 = 1; f.addEventListener('load', () => { if (lang !== 'ko') go(); }); } if (lang !== 'ko') go(); }

// 다른 코드가 화면 글자를 읽을 땐 한국어 원문을 돌려줌
function shim(w) {
  if (w._l72) return; w._l72 = 1; const back = (el, v) => { if (lang === 'ko' || !v) return v; if (el.nodeType === 3) { const m = M.get(el); return m && m.out === v ? m.o : v; } const t = w.document.createTreeWalker(el, 4); let n, p = 0, o = ''; while ((n = t.nextNode())) { const m = M.get(n); if (!m || m.out !== n.data) continue; const x = m.out.trim(), i = x ? v.indexOf(x, p) : -1; if (i < 0) continue; o += v.slice(p, i) + m.o.trim(); p = i + x.length; } return o + v.slice(p); };
  [[w.Node, 'textContent'], [w.HTMLElement, 'innerText']].forEach(([C, k]) => { const d = Object.getOwnPropertyDescriptor(C.prototype, k); if (d && d.configurable) Object.defineProperty(C.prototype, k, { configurable: true, enumerable: d.enumerable, set: d.set, get() { return back(this, d.get.call(this)); } }); });
  ['alert', 'confirm', 'prompt'].forEach(k => { const f = w[k]; if (f) w[k] = function (m, d) { return f.call(w, lang === 'ko' ? m : String(m).split('\n').map(x => x ? look(x)[0] : x).join('\n'), d); }; });
}
const OPT = { childList: true, characterData: true, subtree: true, attributes: true, attributeFilter: AT };
function attach(d) {
  shim(d.defaultView); d.documentElement.lang = lang; if (!d.getElementById('css72')) { const s = d.createElement('style'); s.id = 'css72'; s.textContent = 'html[lang=zh] *{word-break:normal!important}html[lang=en] .kc68 em{display:none}kbd{white-space:nowrap}.mt72{text-decoration:underline dotted;text-decoration-color:rgba(127,127,127,.6);text-underline-offset:3px}html[lang=en] .g16 .nw.f:after{content:"Now"}html[lang=zh] .g16 .nw.f:after{content:"现在"}'; d.head.appendChild(s); }
  if (!DOCS.has(d)) { const o = new d.defaultView.MutationObserver(L => { if (lang === 'ko') return; L.forEach(m => { if (m.type === 'characterData') node(m.target); else if (m.type === 'attributes') { const c = m.target._l72 && m.target._l72[m.attributeName]; if (!c || c.out !== m.target.getAttribute(m.attributeName)) attr(m.target); } else m.addedNodes.forEach(walk); }); }); DOCS.set(d, o); o.observe(d.documentElement, OPT); }
  if (d.body) walk(d.body);
}
function restore() { DOCS.forEach((o, d) => { if (!d.defaultView) return DOCS.delete(d); o.takeRecords(); d.documentElement.lang = 'ko'; const w = d.createTreeWalker(d.body, 4); let n; while ((n = w.nextNode())) { const m = M.get(n); if (m) { if (m.out === n.data) n.data = m.o; M.delete(n); } } d.querySelectorAll('[placeholder],[title],[aria-label]').forEach(e => { e.classList.remove('mt72'); if (e.dataset.ot) { delete e.dataset.ot; e.removeAttribute('title'); } const c = e._l72; if (c) { for (const a in c) if (e.getAttribute(a) === c[a].out) e.setAttribute(a, c[a].o); delete e._l72; } }); o.takeRecords(); }); }

// ---------- 크롬·엣지 PC 안에 들어 있는 번역 (글이 밖으로 나가지 않음)
const digits = s => (s.match(/\d+/g) || []).sort().join();
function ask(L, cb) { if (!TRN) return; L.forEach(k => { if (k.trim().length < 2 || k.length > 3000) return; const r = MT.get(k); if (r === 0) return; if (r) return void r.push(cb); MT.set(k, [cb]); Q.push(k); }); pump(); }
async function pump() {
  if (busy) return; busy = true; const T = TRN, me = lang, won = k => { let x = k; RULE.slice(3, 7).forEach(y => { x = x.replace(y[0], (m, a, b) => y[me === 'en' ? 1 : 2](a, b)); }); return x; }, good = (a, b) => a && digits(a) === digits(b);
  while (Q.length && TRN === T) {
    const k = Q.shift(), L = MT.get(k), x = won(k), P = [], kr = EN.kre(); let r = '';
    try { const y = kr ? x.replace(kr, m => { P.push(m); return 'P' + P.length + 'X'; }) : x; r = (await T.translate(y)).trim(); if (!good(r, y)) r = ''; P.forEach((m, i) => { if (r) r = r.split('P' + (i + 1) + 'X').length === 2 ? r.replace('P' + (i + 1) + 'X', () => m) : ''; }); if (!r && P.length) { r = (await T.translate(x)).trim(); if (!good(r, x)) r = ''; } } catch (e) { r = ''; }
    if (TRN !== T) break; MT.set(k, 0); if (r) { EN.learn(k, r); CH.clear(); if (Array.isArray(L)) L.forEach(f => f()); }
  }
  busy = false; if (Q.length) pump();
}
async function mt(click) {
  TRN = null; Q.length = 0; MT.clear(); const me = lang; if (me === 'ko') return note(); if (!('Translator' in self)) return note('none');
  try { const o = { sourceLanguage: 'ko', targetLanguage: me }, a = await Translator.availability(o); if (a === 'unavailable') return note('none'); if (a !== 'available' && !click) return note('tap'); note(a === 'available' ? '' : 'load'); const t = await Translator.create({ ...o, monitor(m) { m.addEventListener('downloadprogress', e => note('load', Math.round(e.loaded * 100))); } }); if (lang !== me) return; TRN = t; note('on'); DOCS.forEach((x, d) => { if (d.defaultView && d.body) again(d); }); } catch (e) { note('tap'); }
}
function again(d) { const w = d.createTreeWalker(d.body, 4), L = []; let n; while ((n = w.nextNode())) { if (M.has(n) || H.test(n.nodeValue)) L.push(n); } L.forEach(x => { const m = M.get(x); if (m && m.out === x.data) { x.data = m.o; M.delete(x); } node(x); }); d.querySelectorAll('[placeholder]').forEach(attr); }

async function set(v, click) {
  if (v === lang) return; if (lang !== 'ko') restore(); lang = 'ko'; CH.clear(); put(v); ui(v); if (v === 'ko') { mt(); return; }
  try { J = J || await fetch('i18n.json?v=' + V).then(r => { if (!r.ok) throw 0; return r.json(); }); } catch (e) { put('ko'); ui('ko'); return note('fail'); }
  EN = make(v, J); lang = v; names(); attach(document); mt(click);
}
// 직원 이름은 번역하지 않음
function names() { const F = window.PBFS, U = F && F.ST && F.ST.users; if (!U || !EN) return; const n = Object.keys(U).length; EN.keep(Object.keys(U).map(k => U[k].name).concat(F.ST.user && F.ST.user.displayName || [])); if (n !== users) { users = n; CH.clear(); if (lang !== 'ko') DOCS.forEach((o, d) => { if (d.body) again(d); }); } }
['pb-users', 'pb-auth'].forEach(k => window.addEventListener(k, () => { if (lang !== 'ko') names(); }));

// ---------- 오른쪽 위 선택란
const NT = { en: { none: 'Posts stay in Korean here (auto-translation needs Chrome or Edge on a PC)', tap: 'Translate posts too', on: 'Dotted text = machine translation (hover for Korean)', load: 'Preparing auto-translation…', fail: '' }, zh: { none: '此设备上帖子内容保留韩文（自动翻译需电脑版 Chrome 或 Edge）', tap: '同时翻译帖子内容', on: '虚线文字为机器翻译（悬停查看韩文原文）', load: '正在准备自动翻译…' } };
function note(k, p) { const e = document.getElementById('ln72'); if (!e) return; const t = k === 'fail' ? '언어 파일을 불러오지 못했어요. 새로고침해 주세요.' : k && NT[get()] ? NT[get()][k] + (p ? ' ' + p + '%' : '') : ''; e.innerHTML = ''; if (!t) return; if (k === 'tap') { const b = document.createElement('button'); b.type = 'button'; b.textContent = t; b.onclick = () => mt(true); e.appendChild(b); } else e.textContent = t; }
function ui(v) { document.querySelectorAll('.ls72').forEach(s => { s.value = v; }); }
function build() {
  const sel = sh => { const l = document.createElement('label'); l.className = 'lg72'; l.dataset.nolang = ''; l.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.6 2.6 3.9 5.6 3.9 9s-1.3 6.4-3.9 9c-2.6-2.6-3.9-5.6-3.9-9S9.4 5.6 12 3z"/></svg><select class="ls72" aria-label="Language · 언어">' + LG.map(x => '<option value="' + x[0] + '">' + (sh ? ({ ko: 'KO', en: 'EN', zh: '中' })[x[0]] : x[1]) + '</option>').join('') + '</select>'; l.querySelector('select').onchange = e => set(e.target.value, true); return l; };
  const m = document.querySelector('.main'), t = document.querySelector('.mtop'); if (!m) return; const b = document.createElement('div'); b.className = 'lb72'; b.dataset.nolang = ''; b.innerHTML = '<span id="ln72" role="status"></span>'; b.appendChild(sel()); m.insertBefore(b, m.firstChild); if (t) { const h = t.querySelector('.hq67'), x = sel(1);   /* v89: 모바일 윗줄은 짧게 (KO·EN·中) — 길면 '메뉴'·제목이 두 줄로 깨졌음 */ if (h) t.insertBefore(x, h); else t.appendChild(x); }
  const s = document.createElement('style'); s.textContent = `
.lb72{display:flex;align-items:center;justify-content:flex-end;gap:10px;flex:none;height:30px;margin:-4px 2px 6px}#ln72{font-size:11.5px;color:var(--ink2)}#ln72 button{font:inherit;color:var(--ink);text-decoration:underline;text-underline-offset:3px}
.lg72{position:relative;display:inline-flex;align-items:center;flex:none}.lg72 svg{position:absolute;left:10px;width:14px;height:14px;fill:none;stroke:currentColor;stroke-width:1.6;pointer-events:none}.ls72{font:inherit;font-size:12.5px;font-weight:500;height:30px;padding:0 10px 0 30px;border-radius:999px;border:1px solid var(--line-2);background:var(--card);color:var(--ink);cursor:pointer}.ls72:focus-visible{outline:2px solid var(--ink);outline-offset:2px}html.dark .ls72 option{background:#222;color:#fff}
.mtop .lg72{display:none}@media(max-width:860px){.lb72{display:none}.mtop .lg72{display:inline-flex;margin-left:auto;margin-right:8px}.mtop .ls72{padding:0 8px 0 28px;font-size:12px}.mtop .lg72 svg{left:9px}.mtop .lg72+.hq67{margin-left:0}}`; document.head.appendChild(s);
  const v = get(); ui(v); if (v !== 'ko') set(v);
}
root.PBLang = { set, get, make, tr: s => lang === 'ko' ? s : look(s)[0] };
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', build); else build();
})(typeof window !== 'undefined' ? window : globalThis);
