// 파일 첨부 · 메모 · 기간(일별/월별) · 한 번에 받기 — v68 (12/18 국주 요청). 공지·전자결재·휴가·근무 현황·자료실이 같이 쓰는 부품 (window.PBF)
// Storage 는 유료(Blaze)라 파일을 900KB 조각으로 나눠 Firestore 에 저장: files/{id} {src notice|appr, sid(글 id), n, sz, ty, parts, enc, at, by} + files/{id}/p/{번호} {d:Bytes}
// 글 문서에는 files:[{id,n,sz,ty,parts,enc,gone}] 만 둠 → 목록은 글만 읽으면 되고, 파일 내용은 받을 때만 읽음
(function () {
'use strict';
const F = window.PBFS, X = window.PBX; if (!F || !X) return;
const CH = 900000, MAXF = 10 * 1024 * 1024, MAXN = 10, CAP = 1024 * 1024 * 1024, MAXT = 1000;
const $ = (s, r) => (r || document).querySelector(s), $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
const E = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const z2 = n => String(n).padStart(2, '0'), ymd = d => d.getFullYear() + '-' + z2(d.getMonth() + 1) + '-' + z2(d.getDate()), pd = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const today = () => ymd(new Date()), addD = (s, n) => { const d = pd(s); d.setDate(d.getDate() + n); return ymd(d); }, WD = '일월화수목금토', lab = s => (+s.slice(5, 7)) + '/' + (+s.slice(8)) + ' (' + WD[pd(s).getDay()] + ')';
const ms = t => t && t.toMillis ? t.toMillis() : Date.now(), tsDay = t => ymd(new Date(ms(t))), when = t => { const d = new Date(ms(t)); return (d.getMonth() + 1) + '/' + d.getDate() + ' ' + z2(d.getHours()) + ':' + z2(d.getMinutes()); };
const me = () => F.ST.user, by = () => ({ uid: me().uid, name: F.nameOf(me()), email: F.myEmail() });
const emsg = e => e && e.code === 'permission-denied' ? '저장 권한이 없어요 — 파이어베이스 최신 규칙(v69)을 아직 게시하지 않았으면 게시해 주세요.' : e && e.code === 'resource-exhausted' ? '오늘 무료 사용량을 다 썼어요. 내일 오후에 다시 해 주세요.' : (e && (e.message || e.code)) || '알 수 없는 오류';
const size = b => b >= 1048576 ? (b / 1048576).toFixed(b >= 10485760 ? 0 : 1) + 'MB' : Math.max(1, Math.round((b || 0) / 1024)) + 'KB';
const ext = n => { const m = /\.([a-z0-9]{1,8})$/i.exec(n || ''); return m ? m[1].toLowerCase() : ''; };
const BAD = ['exe', 'bat', 'cmd', 'com', 'scr', 'msi', 'js', 'jse', 'vbs', 'vbe', 'wsf', 'ps1', 'jar', 'hta', 'lnk', 'reg', 'dll', 'sh', 'app', 'dmg', 'apk', 'iso'], IMX = ['jpg', 'jpeg', 'png', 'gif', 'webp', 'bmp', 'heic', 'heif', 'avif'], VIEW = ['jpg', 'jpeg', 'png', 'gif', 'webp'];
const kind = n => { const x = ext(n); return IMX.includes(x) ? 'img' : ['xlsx', 'xls', 'xlsm', 'csv'].includes(x) ? 'xls' : x === 'pdf' ? 'pdf' : 'etc'; }, KN = { xls: '엑셀', img: '이미지', pdf: 'PDF', etc: '기타' };
const MIME = { pdf: 'application/pdf', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', gif: 'image/gif', webp: 'image/webp' };
const badge = n => '<span class="fx68 k-' + kind(n) + '">' + E((ext(n) || '파일').slice(0, 4).toUpperCase()) + '</span>';

// ---------- 올리기
const pipe = async (blob, T) => new Uint8Array(await new Response(blob.stream().pipeThrough(T)).arrayBuffer());
async function prep(f) {
  const n = (f.name || '파일').replace(/[\\/:*?"<>|\u0000-\u001f]/g, ' ').trim().slice(-120) || '파일', x = ext(n);
  if (BAD.includes(x)) throw new Error('실행 파일(' + x + ')은 올릴 수 없어요');
  if (!f.size) throw new Error('빈 파일이에요');
  if (IMX.includes(x) && f.size > CH && x !== 'gif') {          // 큰 사진은 영수증 글씨가 보이는 선에서 줄여 JPG 로
    let bm = null; try { bm = await createImageBitmap(f); } catch (e) {}
    if (bm) { let k = Math.min(1, 2400 / Math.max(1, Math.min(bm.width, bm.height)), 9000 / Math.max(bm.width, bm.height));
      for (let i = 0; i < 12; i++) { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(bm.width * k)); c.height = Math.max(1, Math.round(bm.height * k)); const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(bm, 0, 0, c.width, c.height);
        for (const q of [.88, .78]) { const b = await new Promise(r => c.toBlob(r, 'image/jpeg', q)); if (b && b.size <= CH) return { n: n.replace(/\.[a-z0-9]+$/i, '') + '.jpg', sz: b.size, u8: new Uint8Array(await b.arrayBuffer()), enc: '' }; } k *= .84; } }
  }
  if (f.size > MAXF) throw new Error('파일이 너무 커요 (' + size(f.size) + ') — 한 개에 10MB까지예요. 더 큰 건 구글 드라이브 링크로 붙여 주세요');
  let u8 = new Uint8Array(await f.arrayBuffer()), enc = '';
  if (['csv', 'txt', 'xls', 'doc', 'ppt', 'hwp'].includes(x) && f.size > 60000 && window.CompressionStream && window.DecompressionStream) { const z = await pipe(new Blob([u8]), new CompressionStream('gzip')); if (z.length < u8.length * .85) { u8 = z; enc = 'gz'; } }
  return { n, sz: f.size, u8, enc };
}
async function up(src, sid, it, say) {
  const fs = F.fs, r = fs.doc(fs.collection(F.db, 'files')), parts = Math.ceil(it.u8.length / CH), x = ext(it.n), m = { n: it.n, sz: it.sz, ty: MIME[x] || 'application/octet-stream', parts, enc: it.enc };
  await fs.setDoc(r, { src, sid, ...m, at: fs.serverTimestamp(), by: by() });
  try { for (let i = 0; i < parts; i++) { if (say && parts > 2) say(Math.round(i / parts * 100)); await fs.setDoc(fs.doc(F.db, 'files', r.id, 'p', String(i)), { i, d: fs.Bytes.fromUint8Array(it.u8.slice(i * CH, (i + 1) * CH)) }); } }
  catch (e) { await drop([{ id: r.id, parts }]); throw e; }
  return { id: r.id, ...m };
}
const drop = L => Promise.all((L || []).filter(f => f && f.id && !f.gone).map(async f => { for (let i = 0; i < (f.parts || 1); i++) await F.fs.deleteDoc(F.fs.doc(F.db, 'files', f.id, 'p', String(i))).catch(() => {}); await F.fs.deleteDoc(F.fs.doc(F.db, 'files', f.id)).catch(() => {}); }));

// ---------- 받기
async function bytes(f) {
  if (f.gone) throw new Error('이미 비운 파일이에요');
  const S = await Promise.all(Array.from({ length: f.parts || 1 }, (_, i) => F.fs.getDoc(F.fs.doc(F.db, 'files', f.id, 'p', String(i)))));
  if (S.some(s => !s.exists())) throw new Error('파일을 찾지 못했어요 (지워졌을 수 있어요)');
  const P = S.map(s => s.data().d.toUint8Array()); let u = new Uint8Array(P.reduce((a, p) => a + p.length, 0)), o = 0; P.forEach(p => { u.set(p, o); o += p.length; });
  if (f.enc === 'gz') u = await pipe(new Blob([u]), new DecompressionStream('gzip')); return u;
}
// 공지 이미지(nimgs)는 webp 로 저장돼 있어서 받을 때 JPG 로
async function imgBytes(x) {
  const s = await F.fs.getDoc(F.fs.doc(F.db, 'nimgs', x.id)); if (!s.exists()) throw new Error('이미지를 찾지 못했어요'); const v = s.data(), u = v.d.toUint8Array(); if (v.ty !== 'image/webp') return u;
  const bm = await createImageBitmap(new Blob([u], { type: v.ty })), c = document.createElement('canvas'); c.width = bm.width; c.height = bm.height; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(bm, 0, 0); const b = await new Promise(r => c.toBlob(r, 'image/jpeg', .93)); return new Uint8Array(await b.arrayBuffer());
}
const body = f => f.img ? imgBytes(f) : bytes(f);
function saveAs(u8, n, ty) { const u = URL.createObjectURL(u8 instanceof Blob ? u8 : new Blob([u8], { type: ty || 'application/octet-stream' })), a = document.createElement('a'); a.href = u; a.download = n; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000); }
const get = async f => saveAs(await body(f), f.n);
async function peek(f) {
  const x = ext(f.n);
  if (x === 'pdf') { const w = window.open('', '_blank'); try { const u = URL.createObjectURL(new Blob([await body(f)], { type: 'application/pdf' })); if (w) w.location = u; else saveAs(await body(f), f.n); } catch (e) { if (w) w.close(); throw e; } return; }
  const u = URL.createObjectURL(new Blob([await body(f)], { type: f.img ? 'image/jpeg' : MIME[x] || 'image/jpeg' })), o = document.createElement('div'), back = document.activeElement; o.className = 'lb56'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-modal', 'true'); o.setAttribute('aria-label', f.n);
  o.innerHTML = '<div class="tp"><span>' + E(f.n) + '</span><button type="button" data-g aria-label="받기">↓</button><button type="button" data-x aria-label="닫기">✕</button></div><div class="sc"><img alt="' + E(f.n) + '" src="' + u + '"></div>'; document.body.appendChild(o);
  const close = () => { document.removeEventListener('keydown', key, true); o.remove(); URL.revokeObjectURL(u); if (back && back.focus) back.focus(); }, key = e => { if (e.key === 'Escape') { e.stopImmediatePropagation(); close(); } }; document.addEventListener('keydown', key, true); $('[data-x]', o).focus();
  o.onclick = e => { if (e.target.tagName === 'IMG') return o.classList.toggle('zm'); if (e.target.closest('[data-g]')) return get(f).catch(er => alert('받기 실패: ' + emsg(er))); if (e.target.closest('[data-x]') || !e.target.closest('.tp')) close(); };
}
const canPeek = f => !f.gone && (f.img || VIEW.includes(ext(f.n)) || ext(f.n) === 'pdf');
// 글 안 첨부 목록
function list(el, L) {
  L = (L || []).filter(f => f && f.id); el.classList.add('fl68'); el.innerHTML = '';
  if (!L.length) return;
  el.innerHTML = '<h3>첨부 파일 <span>' + L.length + '</span>' + (L.filter(f => !f.gone).length > 1 ? '<button type="button" class="ln68" data-all>모두 받기</button>' : '') + '</h3>' + L.map((f, i) => '<div class="fr68' + (f.gone ? ' gone' : '') + '">' + badge(f.n) + '<div><b>' + E(f.n) + '</b><span>' + (f.gone ? '재무팀이 받은 뒤 비움 · ' + E(f.gone) : size(f.sz)) + '</span></div>' + (canPeek(f) ? '<button type="button" class="btn" data-pk="' + i + '">보기</button>' : '') + (f.gone ? '' : '<button type="button" class="btn" data-gt="' + i + '">받기</button>') + '</div>').join('');
  el.onclick = async e => { const b = e.target.closest('[data-pk],[data-gt],[data-all]'); if (!b || b.disabled) return; b.disabled = true; const t = b.textContent; b.textContent = '여는 중…'; try { if (b.dataset.pk != null) await peek(L[+b.dataset.pk]); else if (b.dataset.gt != null) await get(L[+b.dataset.gt]); else for (const f of L) if (!f.gone) { await get(f); await new Promise(r => setTimeout(r, 350)); } } catch (er) { alert('파일을 열지 못했어요: ' + emsg(er)); } b.disabled = false; b.textContent = t; };
}
// 고르기: o {files, max, hint, zone(끌어다 놓기·붙여넣기도 직접 받을 때)}
function picker(el, o) {
  const S = { L: (o.files || []).filter(f => !f.gone).map(f => ({ ...f })), old: (o.files || []).filter(f => f.gone), gone: [], busy: 0 }, max = o.max || MAXN;
  el.classList.add('pk68'); el.innerHTML = '<div class="ls68"></div><div class="rw56"><label class="btn"><input type="file" multiple hidden>' + (o.label || '파일 넣기') + '</label><span class="sm muted">' + (o.hint || '') + '</span></div><div class="er56" role="status"></div>';
  const ls = $('.ls68', el), er = $('.er56', el), inp = $('input', el);
  const draw = () => { ls.innerHTML = S.L.map((f, i) => '<div class="fr68">' + badge(f.n) + '<div><b>' + E(f.n) + '</b><span>' + size(f.sz) + '</span></div><button type="button" class="btn" data-i="' + i + '" aria-label="' + E(f.n) + ' 빼기">빼기</button></div>').join('') + (S.busy ? '<div class="sm muted" style="padding:6px 0">파일 준비 중…</div>' : ''); };
  ls.onclick = e => { const b = e.target.closest('[data-i]'); if (!b) return; const f = S.L.splice(+b.dataset.i, 1)[0]; if (f.id) S.gone.push(f); draw(); };
  const add = async fl => { er.textContent = ''; for (const f of Array.from(fl)) { if (S.L.length + S.busy >= max) { er.textContent = '파일은 ' + max + '개까지예요.'; break; } S.busy++; draw(); try { S.L.push(await prep(f)); } catch (e) { er.textContent = (f.name || '파일') + ': ' + e.message; } S.busy--; draw(); } };
  inp.onchange = () => add(inp.files).finally(() => { inp.value = ''; });
  if (o.zone) { const z = o.zone;
    z.addEventListener('paste', e => { const c = e.clipboardData; if (!c || !c.files.length || c.getData('text/plain').trim()) return; e.preventDefault(); add(Array.from(c.files).map((f, i) => /^image\.(png|jpe?g)$/i.test(f.name) ? new File([f], '캡처_' + today().slice(5).replace('-', '') + '_' + (S.L.length + i + 1) + '.' + ext(f.name), { type: f.type }) : f)); });
    z.addEventListener('dragover', e => { if (Array.from(e.dataTransfer.types).includes('Files')) { e.preventDefault(); z.classList.add('dg56'); } }); z.addEventListener('dragleave', e => { if (!z.contains(e.relatedTarget)) z.classList.remove('dg56'); }); z.addEventListener('drop', e => { z.classList.remove('dg56'); if (e.dataTransfer.files.length) { e.preventDefault(); add(e.dataTransfer.files); } }); }
  draw();
  return { add, get n() { return S.L.length; }, get busy() { return S.busy > 0; }, gone: () => S.gone.slice(),
    async save(src, sid, say) { const out = S.old.slice(), nu = []; try { for (const f of S.L) { if (f.id) { out.push(f); continue; } const t = '파일 올리는 중… ' + (nu.length + 1) + '/' + S.L.filter(x => !x.id).length; if (say) say(t); const r = await up(src, sid, f, p => say && say(t + ' · ' + p + '%')); nu.push(r); out.push(r); } } catch (e) { await drop(nu); throw e; } return { files: out, nu }; } };
}

// ---------- ZIP (압축 없이 묶기만) · 엑셀 목록
const CT = (() => { const t = new Uint32Array(256); for (let i = 0; i < 256; i++) { let c = i; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[i] = c >>> 0; } return t; })(), crc = u => { let c = 0xFFFFFFFF; for (let i = 0; i < u.length; i++) c = CT[(c ^ u[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
function zip(L) {
  const en = new TextEncoder(), out = [], cd = []; let off = 0;
  const hd = (n, w) => { const b = new Uint8Array(n), v = new DataView(b.buffer); let p = 0; w.forEach(([s, x]) => { if (s === 2) v.setUint16(p, x, true); else v.setUint32(p, x, true); p += s; }); return b; };
  L.forEach(f => { const nm = en.encode(f.path), c = crc(f.u8), d = f.at || new Date(), tm = d.getHours() << 11 | d.getMinutes() << 5 | d.getSeconds() >> 1, dt = Math.max(0, d.getFullYear() - 1980) << 9 | d.getMonth() + 1 << 5 | d.getDate(), com = [[2, 20], [2, 0x800], [2, 0], [2, tm], [2, dt], [4, c], [4, f.u8.length], [4, f.u8.length], [2, nm.length], [2, 0]];
    out.push(hd(30, [[4, 0x04034b50], ...com]), nm, f.u8); cd.push(hd(46, [[4, 0x02014b50], [2, 20], ...com, [2, 0], [2, 0], [2, 0], [4, 0], [4, off]]), nm); off += 30 + nm.length + f.u8.length; });
  const cs = cd.reduce((a, b) => a + b.length, 0); return new Blob([...out, ...cd, hd(22, [[4, 0x06054b50], [2, 0], [2, 0], [2, L.length], [2, L.length], [4, cs], [4, off], [2, 0]])], { type: 'application/zip' });
}
let XL = null; const xl = () => XL || (XL = new Promise((ok, no) => { if (window.XLSX) return ok(window.XLSX); const s = document.createElement('script'); s.src = 'xlsx.core.min.js?v=0.20.3'; s.onload = () => ok(window.XLSX); s.onerror = () => { XL = null; no(new Error('엑셀 만드는 파일을 못 불러왔어요')); }; document.head.appendChild(s); }));
async function sheet(name, sheets) { const Z = await xl(), wb = Z.utils.book_new(); sheets.forEach(([t, aoa, w]) => { const ws = Z.utils.aoa_to_sheet(aoa); if (w) ws['!cols'] = w.map(x => ({ wch: x })); Z.utils.book_append_sheet(wb, ws, t); }); saveAs(new Uint8Array(Z.write(wb, { bookType: 'xlsx', type: 'array' })), name); }

// ---------- 기간: 일별 · 월별 · 전체   st = {m:'day'|'month'|'all', d:'YYYY-MM-DD'}
const perLab = st => st.m === 'all' ? '전체 기간' : st.m === 'month' ? +st.d.slice(0, 4) + '년 ' + +st.d.slice(5, 7) + '월' : +st.d.slice(0, 4) + '년 ' + lab(st.d) + (st.d === today() ? ' 오늘' : '');
const inPer = (st, day) => st.m === 'all' || (st.m === 'month' ? day.slice(0, 7) === st.d.slice(0, 7) : day === st.d);
function per(id, st, modes) { modes = modes || ['day', 'month', 'all']; const N = { day: '일별', month: '월별', all: '전체' };
  return '<div class="pr68" data-per="' + id + '"><div class="tabs">' + modes.map(m => '<button type="button" data-pm="' + m + '" class="' + (st.m === m ? 'on' : '') + '">' + N[m] + '</button>').join('') + '</div>' + (st.m === 'all' ? '' : '<div class="pn68"><button type="button" class="btn" data-ps="-1" aria-label="이전">‹</button><label><b>' + perLab(st) + '</b><input type="' + (st.m === 'month' ? 'month' : 'date') + '" value="' + (st.m === 'month' ? st.d.slice(0, 7) : st.d) + '" aria-label="날짜 고르기"></label><button type="button" class="btn" data-ps="1" aria-label="다음">›</button>' + ((st.m === 'day' ? st.d === today() : st.d.slice(0, 7) === today().slice(0, 7)) ? '' : '<button type="button" class="btn" data-pt>' + (st.m === 'day' ? '오늘' : '이번 달') + '</button>') + '</div>') + '</div>'; }
// 월별일 때 보여 주는 달력. M = {'YYYY-MM-DD': {n: 건수, s: 아랫줄 글}}, 날짜를 누르면 그날(일별)로
function cal(id, st, M, unit) {
  if (st.m !== 'month') return ''; const ym = st.d.slice(0, 7), f = pd(ym + '-01'), dim = new Date(f.getFullYear(), f.getMonth() + 1, 0).getDate(), t = today();
  return '<div class="cal70" data-per="' + id + '" data-nofmt>' + [...WD].map((w, i) => '<span class="h' + (i ? i === 6 ? ' sa' : '' : ' su') + '">' + w + '</span>').join('') + '<span class="e"></span>'.repeat(f.getDay()) + Array.from({ length: dim }, (_, i) => { const d = ym + '-' + z2(i + 1), x = M[d], w = (f.getDay() + i) % 7; return '<button type="button" data-pd="' + d + '" class="' + (x ? 'on' : '') + (d === t ? ' now70' : '') + (w === 0 ? ' su' : w === 6 ? ' sa' : '') + '" aria-label="' + lab(d) + (x ? ' ' + x.n + unit : ' 없음') + '"><i>' + (i + 1) + '</i>' + (x ? '<b>' + x.n + unit + '</b>' + (x.s ? '<em>' + x.s + '</em>' : '') : '') + '</button>'; }).join('') + '</div>';
}
const tally = (L, day) => { const M = {}; L.forEach(x => { const d = day(x); (M[d] = M[d] || { n: 0 }).n++; }); return M; };
const PH = {}, onPer = (id, st, f) => { PH[id] = { st, f }; };
document.addEventListener('click', e => { const w = e.target.closest('[data-per]'); if (!w) return; const h = PH[w.dataset.per]; if (!h) return; const st = h.st, m = e.target.closest('[data-pm]'), s = e.target.closest('[data-ps]');
  const pk = e.target.closest('[data-pd]'); if (pk) { st.m = 'day'; st.d = pk.dataset.pd; } else if (m) st.m = m.dataset.pm; else if (s) { if (st.m === 'month') { const d = pd(st.d.slice(0, 7) + '-01'); d.setMonth(d.getMonth() + +s.dataset.ps); st.d = ymd(d); if (st.d.slice(0, 7) === today().slice(0, 7)) st.d = today(); } else st.d = addD(st.d, +s.dataset.ps); } else if (e.target.closest('[data-pt]')) st.d = today(); else { const i = e.target.closest('.pn68 label'); if (i) { const x = $('input', i); if (x && x.showPicker) { e.preventDefault(); try { x.showPicker(); } catch (er) {} } } return; } h.f(); });
document.addEventListener('change', e => { const w = e.target.closest('[data-per]'); if (!w || !PH[w.dataset.per] || !e.target.value) return; const h = PH[w.dataset.per]; h.st.d = h.st.m === 'month' ? (e.target.value === today().slice(0, 7) ? today() : e.target.value + '-01') : e.target.value; h.f(); });

// ---------- 메모: path = ['apprs', id] | ['leaves', id] | ['days', 날짜] → 그 아래 cmts. count=true 면 글 문서의 cn(메모 수)도 같이 고침
const UN = {}, DR = new Map();      // 서랍·페이지 메모가 동시에 열릴 수 있어 자리(scope)별로 하나씩
function memo(el, path, o) {
  o = o || {}; const sc = o.scope || 'dr', stop = () => { if (UN[sc]) { UN[sc](); UN[sc] = null; } }; stop(); const fs = F.fs, key = path.join('/'), C = () => fs.collection(F.db, ...path, 'cmts'); let L = [], ed = '';
  el.classList.add('cm56'); el.innerHTML = '<h3>' + (o.title || '메모') + ' <span class="c56"></span></h3><div class="ls56"><div class="sm muted">불러오는 중…</div></div><div class="wr56"><textarea maxlength="' + MAXT + '" rows="2" aria-label="메모 쓰기" placeholder="' + E(o.ph || '메모를 적어 주세요') + '"></textarea><div class="er56" role="status"></div><button type="button" class="btn pri">메모 남기기</button></div>';
  const ls = $('.ls56', el), ta = $('textarea', el), er = $('.wr56>.er56', el), sb = $('.wr56>.btn', el); ta.value = DR.get(key) || ''; ta.oninput = () => DR.set(key, ta.value);
  const bump = (w, n) => { if (o.count) w.update(fs.doc(F.db, ...path), n > 0 ? { cn: fs.increment(1), cmAt: fs.serverTimestamp(), cmBy: me().uid } : { cn: fs.increment(-1) }); };
  const draw = () => { $('.c56', el).textContent = L.length || ''; if (!L.length) { ls.innerHTML = '<div class="sm muted">아직 메모가 없어요.</div>'; return; }
    ls.innerHTML = L.map(c => { const b = c.by || {}, own = me() && b.uid === me().uid, can = own || F.isAdminMe(); return '<div class="cm1" data-c="' + c.id + '">' + (X.av ? X.av(E(String(b.name || '?').slice(0, 1)), 1) : '') + '<div class="cb"><div class="cn"><b>' + E(b.name || '?') + '</b><time>' + when(c.at) + '</time>' + (c.edAt ? '<span>수정됨</span>' : '') + '<span class="ac">' + (own && ed !== c.id ? '<button type="button" data-ed>수정</button>' : '') + (can ? '<button type="button" data-rm>삭제</button>' : '') + '</span></div>' + (ed === c.id ? '<textarea maxlength="' + MAXT + '" aria-label="메모 수정">' + E(c.t) + '</textarea><div class="eb"><button type="button" class="btn pri" data-sv>저장</button><button type="button" class="btn" data-cn>취소</button></div>' : '<div class="body50">' + E(c.t).replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" target="_blank" rel="noopener">$1</a>') + '</div>') + '</div></div>'; }).join(''); };
  ls.onclick = async e => { const d = e.target.closest('[data-c]'), b = e.target.closest('button'); if (!d || !b) return; const c = L.find(x => x.id === d.dataset.c); if (!c) return;
    if (b.dataset.ed != null) { ed = c.id; draw(); $('[data-c="' + c.id + '"] textarea', ls).focus(); } else if (b.dataset.cn != null) { ed = ''; draw(); }
    else if (b.dataset.sv != null) { const t = $('textarea', d).value.trim(); if (!t) return; b.disabled = true; try { await fs.updateDoc(fs.doc(F.db, ...path, 'cmts', c.id), { t, edAt: fs.serverTimestamp() }); ed = ''; draw(); } catch (x) { alert('수정 실패: ' + emsg(x)); b.disabled = false; } }
    else if (b.dataset.rm != null) { if (!confirm('이 메모를 삭제할까요? 되돌릴 수 없어요.')) return; b.disabled = true; try { const w = fs.writeBatch(F.db); w.delete(fs.doc(F.db, ...path, 'cmts', c.id)); bump(w, -1); await w.commit(); } catch (x) { alert('삭제 실패: ' + emsg(x)); b.disabled = false; } } };
  const mine = fs.onSnapshot(fs.query(C(), fs.orderBy('at', 'asc'), fs.limit(300)), s => { if (!el.isConnected) return UN[sc] === mine ? stop() : null; L = s.docs.map(d => ({ id: d.id, ...d.data() })); if (!ed) draw(); }, e => { ls.innerHTML = '<div class="sm muted">메모를 불러오지 못했어요 — ' + E(emsg(e)) + '</div>'; }); UN[sc] = mine;
  sb.onclick = async () => { const t = ta.value.trim(); if (!t) { er.textContent = '내용을 적어 주세요.'; return; } sb.disabled = true; er.textContent = ''; try { const w = fs.writeBatch(F.db); w.set(fs.doc(C()), { t, imgs: [], at: fs.serverTimestamp(), by: by() }); bump(w, 1); await w.commit(); ta.value = ''; DR.delete(key); } catch (e) { er.textContent = '저장 실패: ' + emsg(e); } sb.disabled = false; };
  ta.onkeydown = e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && !e.isComposing) { e.preventDefault(); sb.click(); } };
}

window.PBF = { E, $, $$, ymd, pd, today, addD, lab, when, tsDay, ms, me, by, emsg, size, ext, kind, KN, badge, drop, body, get, peek, canPeek, saveAs, list, picker, zip, sheet, per, cal, tally, perLab, inPer, onPer, memo, CAP, MAXN };
const st = document.createElement('style'); st.textContent = `
.fl68:empty{display:none}.fl68{margin-top:18px}.fl68 h3{display:flex;align-items:center;gap:6px;font-size:13.5px;font-weight:600;margin:0 0 6px}.fl68 h3 span{color:var(--ink2);font-weight:500}.ln68{margin-left:auto;font-size:12px;color:var(--ink2);text-decoration:underline;text-underline-offset:3px}
.fr68{display:flex;align-items:center;gap:10px;padding:9px 0;border-top:1px solid var(--line);line-height:1.4}.fr68>div{flex:1;min-width:0}.fr68 b{display:block;font-size:13px;font-weight:500;overflow-wrap:anywhere}.fr68>div span{font-size:11.5px;color:var(--ink2)}.fr68 .btn{flex:none;font-size:12px;padding:6px 12px}.fr68.gone b{color:var(--ink3);text-decoration:line-through}
.fx68{flex:none;display:inline-grid;place-items:center;min-width:42px;height:24px;padding:0 6px;border-radius:7px;font-size:10px;font-weight:700;letter-spacing:.02em;background:rgba(17,17,17,.08);color:var(--ink)}.fx68.k-xls{background:#DDEFE3;color:#1E6B3C}.fx68.k-pdf{background:#F8E0DC;color:#A5341F}.fx68.k-img{background:#E1EAF7;color:#22508A}
html.dark .fx68{background:rgba(255,255,255,.14)}html.dark .fx68.k-xls{background:#1F4A30;color:#C3EBD0}html.dark .fx68.k-pdf{background:#5A251B;color:#FFCFC4}html.dark .fx68.k-img{background:#24405F;color:#CFE2F8}
.pk68{margin-top:12px}.f50 .pk68 label.btn{display:inline-flex;margin:0;font-size:12.5px;font-weight:600;color:var(--ink);cursor:pointer}.pk68 label.btn:focus-within{outline:2px solid var(--ink);outline-offset:2px}.ls68 .fr68:first-child{border-top:0}
.pr68{display:flex;align-items:center;gap:10px;flex-wrap:wrap}.pn68{display:flex;align-items:center;gap:6px}.pn68 .btn{min-width:36px;justify-content:center;padding:7px 12px}.pn68 label{position:relative;display:inline-flex;align-items:center;padding:7px 14px;border-radius:999px;border:1px solid var(--line-2);background:var(--card);cursor:pointer;font-size:13px}.pn68 label b{font-weight:600;white-space:nowrap}.pn68 input{position:absolute;inset:0;width:100%;height:100%;opacity:0;cursor:pointer;font-size:16px}.pn68 label:focus-within{outline:2px solid var(--ink);outline-offset:2px}
.cal70{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:4px;margin:4px 0 14px}.cal70 .h{font-size:11.5px;color:var(--ink2);text-align:center;padding:2px 0 4px}.cal70 .su i,.cal70 .h.su{color:#B5401C}.cal70 .sa i,.cal70 .h.sa{color:#2B5EA8}html.dark .cal70 .su i,html.dark .cal70 .h.su{color:#F2A58B}html.dark .cal70 .sa i,html.dark .cal70 .h.sa{color:#9DC1F2}
.cal70 button{min-height:58px;padding:6px 8px;border-radius:10px;text-align:left;background:rgba(17,17,17,.025);border:1px solid transparent;display:flex;flex-direction:column;gap:1px;overflow:hidden;font:inherit;color:var(--ink)}html.dark .cal70 button{background:rgba(255,255,255,.04)}.cal70 button.on{background:var(--card);border-color:var(--line-2)}.cal70 button.now70{border-color:var(--ink)}.cal70 button:hover{border-color:var(--ink)}
.cal70 i{font-style:normal;font-size:11.5px;color:var(--ink2)}.cal70 b{font-size:12.5px;font-weight:600}.cal70 em{font-style:normal;font-size:11px;color:var(--ink2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}@media(max-width:640px){.cal70 button{min-height:46px;padding:4px 5px}.cal70 em{display:none}.cal70 b{font-size:11.5px}}
`; document.head.appendChild(st);
window.dispatchEvent(new Event('pb-files'));
})();
