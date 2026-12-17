// 공지 이미지 첨부 + 댓글 — v56 (12/17 국주 요청). Storage 는 유료(Blaze)라 이미지는 화면에서 줄여 Firestore nimgs/{id} 문서에 한 장씩 저장(1장 최대 약 900KB).
// nimgs/{자동}: {nid(공지 id), d(Bytes), ty, w, h, n(파일명), at, by{uid,name,email}}  ·  notices/{id}/cmts/{자동}: {t, imgs[{id,w,h,n}], at, edAt, by}  ·  notices/{id}: imgs[], cn(댓글 수), cmAt·cmBy(마지막 댓글)
(function () {
'use strict';
const F = window.PBFS, MAXB = 900000, MAXN = 10, MAXC = 4, MAXT = 1000;
const E = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const link = s => E(s).replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" target="_blank" rel="noopener">$1</a>');
const me = () => F.ST.user, by = () => ({ uid: me().uid, name: F.nameOf(me()), email: F.myEmail() });
const z2 = n => String(n).padStart(2, '0'), ms = t => t && t.toMillis ? t.toMillis() : Date.now();
const when = t => { const d = new Date(ms(t)); return (d.getMonth() + 1) + '/' + d.getDate() + ' ' + z2(d.getHours()) + ':' + z2(d.getMinutes()); };
const emsg = e => e && e.code === 'permission-denied' ? '저장 권한이 막혀 있어요 — 파이어베이스 규칙 v56을 아직 게시하지 않았으면 게시해 주세요.' : (e && (e.code || e.message)) || '알 수 없는 오류';
const NIMG = () => F.fs.collection(F.db, 'nimgs'), CM = id => F.fs.collection(F.db, 'notices', id, 'cmts');
const av = n => { const W = window.PBX; return W && W.av ? W.av(E(String(n || '?').trim().slice(0, 1)), 1) : ''; };

// ---------- 이미지 줄이기
async function shrink(f) {
  if (f.size > 40e6) throw new Error('파일이 너무 커요 (40MB까지)');
  let bm; try { bm = await createImageBitmap(f); } catch (e) { throw new Error('열 수 없는 이미지예요 — JPG·PNG로 바꿔서 올려 주세요'); }
  const W0 = bm.width, H0 = bm.height, nm = (f.name || '이미지').slice(0, 100);
  if (f.type === 'image/gif' && f.size <= MAXB) return { blob: f, w: W0, h: H0, n: nm };                  // 움직이는 GIF 는 그대로
  let k = Math.min(1, 2000 / Math.min(W0, H0), 2400 / W0, 9000 / H0);                                        // 세로로 긴 캡처는 글씨가 보이게 폭을 지킴
  for (let i = 0; i < 12; i++) {
    const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(W0 * k)); c.height = Math.max(1, Math.round(H0 * k));
    const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(bm, 0, 0, c.width, c.height);
    for (const q of [.9, .8, .7]) {
      let b = await new Promise(r => c.toBlob(r, 'image/webp', q)); if (!b || b.type !== 'image/webp') b = await new Promise(r => c.toBlob(r, 'image/jpeg', q));
      if (b && b.size <= MAXB) return { blob: b, w: c.width, h: c.height, n: nm };
    }
    k *= .82;
  }
  throw new Error('이미지를 충분히 줄이지 못했어요');
}

// ---------- 저장·읽기
async function up(nid, it) {
  const fs = F.fs, r = fs.doc(NIMG()), d = fs.Bytes.fromUint8Array(new Uint8Array(await it.blob.arrayBuffer()));
  await fs.setDoc(r, { nid, d, ty: it.blob.type, w: it.w, h: it.h, n: it.n, at: fs.serverTimestamp(), by: by() });
  URLS.set(r.id, Promise.resolve(it.url)); return { id: r.id, w: it.w, h: it.h, n: it.n };
}
const URLS = new Map();
function urlOf(id) {
  if (!URLS.has(id)) { const p = F.fs.getDoc(F.fs.doc(F.db, 'nimgs', id)).then(s => { if (!s.exists()) throw new Error('없는 이미지'); const v = s.data(); return URL.createObjectURL(new Blob([v.d.toUint8Array()], { type: /^image\/(webp|jpeg|png|gif)$/.test(v.ty) ? v.ty : 'image/jpeg' })); }); p.catch(() => URLS.delete(id)); URLS.set(id, p); }
  return URLS.get(id);
}
const drop = ids => Promise.all(ids.map(id => F.fs.deleteDoc(F.fs.doc(F.db, 'nimgs', id)).catch(() => {})));

// ---------- 보기
function view(el, L, small) {
  L = (L || []).filter(x => x && x.id); el.className = 'im56' + (small ? ' sm' : ''); el.innerHTML = '';
  L.forEach((x, i) => {
    const b = document.createElement('button'), w = +x.w || 4, h = +x.h || 3; b.type = 'button'; b.className = 'ig56 ld'; b.style.aspectRatio = small ? Math.min(2.4, Math.max(.75, w / h)) : w + '/' + h; if (!small) b.style.maxWidth = w + 'px'; if (small) b.style.height = '110px'; b.setAttribute('aria-label', '이미지 크게 보기 ' + (i + 1));
    if (!small && h / w > 1.6) { b.classList.add('tall'); b.style.aspectRatio = ''; }
    el.appendChild(b);
    urlOf(x.id).then(u => { const m = new Image(); m.alt = x.n || ''; m.src = u; m.onload = () => b.classList.remove('ld'); b.appendChild(m); if (b.classList.contains('tall')) b.insertAdjacentHTML('beforeend', '<span class="mo56">긴 이미지 · 눌러서 전체 보기</span>'); b.onclick = () => box(L, i); })
      .catch(() => { b.classList.remove('ld'); b.style.aspectRatio = ''; b.classList.add('bad'); b.textContent = '이미지를 불러오지 못했어요'; });
  });
}
function box(L, i) {
  const o = document.createElement('div'), back = document.activeElement; o.className = 'lb56'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-modal', 'true'); o.setAttribute('aria-label', '이미지 크게 보기'); document.body.appendChild(o);
  const close = () => { document.removeEventListener('keydown', key, true); o.remove(); if (back && back.focus) back.focus(); };
  const go = async d => { i = (i + d + L.length) % L.length; const x = L[i], u = await urlOf(x.id).catch(() => ''); if (!o.isConnected) return;
    o.innerHTML = '<div class="tp"><span>' + E(x.n || '이미지') + (L.length > 1 ? ' · ' + (i + 1) + '/' + L.length : '') + '</span><a href="' + u + '" target="_blank" rel="noopener">새 창</a><button type="button" data-x aria-label="닫기">✕</button></div><div class="sc"><img alt="' + E(x.n || '') + '" src="' + u + '"></div>' + (L.length > 1 ? '<button type="button" class="nv l" data-d="-1" aria-label="이전">‹</button><button type="button" class="nv r" data-d="1" aria-label="다음">›</button>' : '');
    if (x.h / x.w > 1.6) o.classList.add('zm'); else o.classList.remove('zm'); o.querySelector('[data-x]').focus(); };
  const key = e => { if (e.key === 'Escape') { e.stopImmediatePropagation(); close(); } else if (L.length > 1 && e.key === 'ArrowLeft') go(-1); else if (L.length > 1 && e.key === 'ArrowRight') go(1); };
  document.addEventListener('keydown', key, true);
  o.onclick = e => { const n = e.target.closest('[data-d]'); if (n) return go(+n.dataset.d); if (e.target.tagName === 'IMG') return o.classList.toggle('zm'); if (e.target.closest('a')) return; if (e.target.closest('[data-x]') || !e.target.closest('.tp')) close(); };
  go(0);
}

// ---------- 고르기 (파일 · 끌어다 놓기 · 붙여넣기)
function picker(el, zone, o) {
  const S = { L: (o.imgs || []).map(x => ({ ...x })), gone: [], busy: 0 }, max = o.max;
  el.className = 'pk56'; el.innerHTML = '<div class="th56"></div><div class="rw56"><label class="btn"><input type="file" accept="image/*" multiple hidden>이미지 넣기</label><span class="sm muted">' + (o.hint || '') + '</span></div><div class="er56" role="status"></div>';
  const th = el.querySelector('.th56'), er = el.querySelector('.er56'), inp = el.querySelector('input');
  const draw = () => { th.innerHTML = ''; S.L.forEach((x, i) => { const d = document.createElement('div'); d.className = 't56'; d.innerHTML = '<img alt=""><button type="button" aria-label="이미지 빼기">✕</button>' + (i ? '<button type="button" class="mv" aria-label="앞으로 옮기기">‹</button>' : ''); const im = d.querySelector('img'); if (x.url) im.src = x.url; else urlOf(x.id).then(u => { im.src = u; }, () => {});
    d.querySelector('button').onclick = () => { S.L.splice(S.L.indexOf(x), 1); if (x.id) S.gone.push(x.id); draw(); }; const mv = d.querySelector('.mv'); if (mv) mv.onclick = () => { const j = S.L.indexOf(x); S.L.splice(j, 1); S.L.splice(j - 1, 0, x); draw(); }; th.appendChild(d); }); if (S.busy) th.insertAdjacentHTML('beforeend', '<div class="t56 ld"></div>'.repeat(S.busy)); };
  const add = async fl => { er.textContent = ''; fl = Array.from(fl).filter(f => f); const im = fl.filter(f => /^image\//.test(f.type) || /\.(jpe?g|png|gif|webp|heic|heif|bmp|avif)$/i.test(f.name || '')); if (im.length < fl.length) { if (o.other) o.other(fl.filter(f => !im.includes(f))); else er.textContent = '여기엔 이미지만 넣을 수 있어요 — 엑셀·PDF는 공지 글에 첨부하거나 드라이브 링크로 붙여 주세요.'; }
    for (const f of im) { if (S.L.length + S.busy >= max) { er.textContent = '이미지는 ' + max + '장까지예요.'; break; } S.busy++; draw(); try { const r = await shrink(f); r.url = URL.createObjectURL(r.blob); S.L.push(r); } catch (e) { er.textContent = (f.name || '이미지') + ': ' + e.message; } S.busy--; draw(); } };
  inp.onchange = () => { add(inp.files).finally(() => { inp.value = ''; }); };
  zone.addEventListener('paste', e => { const c = e.clipboardData; if (!c || !c.files.length || !Array.from(c.files).some(f => /^image\//.test(f.type))) return; if (c.getData('text/plain').trim()) return;      // 엑셀 칸 복사는 글자로 붙임
    e.preventDefault(); add(c.files); });
  zone.addEventListener('dragover', e => { if (Array.from(e.dataTransfer.types).includes('Files')) { e.preventDefault(); zone.classList.add('dg56'); } });
  zone.addEventListener('dragleave', e => { if (!zone.contains(e.relatedTarget)) zone.classList.remove('dg56'); });
  zone.addEventListener('drop', e => { zone.classList.remove('dg56'); if (e.dataTransfer.files.length) { e.preventDefault(); add(e.dataTransfer.files); } });
  draw();
  return { get n() { return S.L.length; }, get busy() { return S.busy > 0; }, gone: () => S.gone.slice(), reset() { S.L = []; S.gone = []; er.textContent = ''; draw(); },
    async save(nid, say) { const out = [], nu = []; try { for (const x of S.L) { if (x.id) out.push({ id: x.id, w: x.w, h: x.h, n: x.n || '' }); else { if (say) say('이미지 올리는 중… ' + (out.length + 1) + '/' + S.L.length); const r = await up(nid, x); nu.push(r.id); out.push(r); } } } catch (e) { await drop(nu); throw e; } return { imgs: out, nu }; } };
}

// ---------- 댓글
let un = null, cur = ''; const DRAFT = new Map();
const SEEN = { k: () => 'pbNcSeen:' + (me() || {}).uid, g() { try { return JSON.parse(localStorage.getItem(this.k()) || '{}'); } catch (e) { return {}; } }, s(id, t) { try { const o = this.g(); o[id] = t; localStorage.setItem(this.k(), JSON.stringify(o)); } catch (e) {} } };
const stop = () => { if (un) { un(); un = null; } cur = ''; };
function comments(el, p) {
  stop(); cur = p.id; const nid = p.id, fs = F.fs; let L = [], ed = '';
  el.innerHTML = '<h3>댓글 <span class="c56"></span></h3><div class="ls56"><div class="sm muted">불러오는 중…</div></div><div class="wr56"><textarea maxlength="' + MAXT + '" rows="2" aria-label="댓글 쓰기" placeholder="댓글을 적어 주세요"></textarea><div class="p0"></div><div class="er56" role="status"></div><button type="button" class="btn pri">댓글 올리기</button></div>';
  const ls = el.querySelector('.ls56'), ta = el.querySelector('textarea'), er = el.querySelector('.wr56>.er56'), sb = el.querySelector('.wr56>.btn');
  const pk = picker(el.querySelector('.p0'), el.querySelector('.wr56'), { max: MAXC, hint: '캡처는 Ctrl+V로 바로 붙여도 돼요' });
  ta.value = DRAFT.get(nid) || ''; ta.oninput = () => { DRAFT.set(nid, ta.value); ta.style.height = 'auto'; ta.style.height = Math.min(240, ta.scrollHeight + 2) + 'px'; };
  const draw = () => {
    el.querySelector('.c56').textContent = L.length || '';
    if (!L.length) { ls.innerHTML = '<div class="sm muted">아직 댓글이 없어요.</div>'; return; }
    const keep = new Map(Array.from(ls.querySelectorAll('[data-c]')).map(x => [x.dataset.c + '|' + x.dataset.k, x])), fr = document.createDocumentFragment();
    L.forEach(c => { const b = c.by || {}, own = me() && b.uid === me().uid, can = own || F.isAdminMe() || (p.author && me() && p.author.uid === me().uid), k = (c.t || '') + (c.edAt ? 'e' : '') + (ed === c.id ? '|ed' : ''), old = keep.get(c.id + '|' + k); if (old) { old.querySelector('time').textContent = when(c.at); fr.appendChild(old); return; }
      const d = document.createElement('div'); d.className = 'cm1'; d.dataset.c = c.id; d.dataset.k = k;
      d.innerHTML = av(b.name) + '<div class="cb"><div class="cn"><b>' + E(b.name || '?') + '</b><time>' + when(c.at) + '</time>' + (c.edAt ? '<span>수정됨</span>' : '') + '<span class="ac">' + (own && ed !== c.id ? '<button type="button" data-ed>수정</button>' : '') + (can ? '<button type="button" data-rm>삭제</button>' : '') + '</span></div>'
        + (ed === c.id ? '<textarea maxlength="' + MAXT + '" aria-label="댓글 수정">' + E(c.t) + '</textarea><div class="eb"><button type="button" class="btn pri" data-sv>저장</button><button type="button" class="btn" data-cn>취소</button></div>' : c.t ? '<div class="body50">' + link(c.t) + '</div>' : '') + '<div></div></div>';
      if ((c.imgs || []).length) view(d.querySelector('.cb').lastChild, c.imgs, true);
      const on = (s, f) => { const x = d.querySelector(s); if (x) x.onclick = () => f(x); };
      on('[data-ed]', () => { ed = c.id; draw(); const t = ls.querySelector('[data-c="' + c.id + '"] textarea'); if (t) t.focus(); }); on('[data-cn]', () => { ed = ''; draw(); });
      on('[data-sv]', async x => { const t = d.querySelector('textarea').value.trim(); if (!t && !(c.imgs || []).length) return alert('내용을 적어 주세요.'); x.disabled = true; try { await fs.updateDoc(fs.doc(CM(nid), c.id), { t, edAt: fs.serverTimestamp() }); ed = ''; draw(); } catch (e) { alert('수정 실패: ' + emsg(e)); x.disabled = false; } });
      on('[data-rm]', async x => { if (!confirm('이 댓글을 삭제할까요? 되돌릴 수 없어요.')) return; x.disabled = true; try { await drop((c.imgs || []).map(i => i.id)); const w = fs.writeBatch(F.db); w.delete(fs.doc(CM(nid), c.id)); w.update(fs.doc(F.db, 'notices', nid), { cn: fs.increment(-1) }); await w.commit(); } catch (e) { alert('삭제 실패: ' + emsg(e)); x.disabled = false; } });
      fr.appendChild(d); });
    ls.replaceChildren(fr);
  };
  const dr = el.closest('.drawer');
  un = fs.onSnapshot(fs.query(CM(nid), fs.orderBy('at', 'asc'), fs.limit(300)), s => { if (!el.isConnected || cur !== nid) return; L = s.docs.map(d => ({ id: d.id, ...d.data() })); if (ed && !L.some(c => c.id === ed)) ed = ''; draw(); SEEN.s(nid, Date.now()); }, e => { ls.innerHTML = '<div class="sm muted">댓글을 불러오지 못했어요 — ' + E(emsg(e)) + '</div>'; });
  if (dr && !dr._o56) { dr._o56 = new MutationObserver(r => { if (!dr.querySelector('.cm56') || (r.some(x => x.type === 'attributes') && !dr.classList.contains('on'))) stop(); }); dr._o56.observe(dr, { attributes: true, attributeFilter: ['class'], childList: true }); }
  const send = async () => {
    const t = ta.value.trim(); if (sb.disabled) return; if (pk.busy) { er.textContent = '이미지를 준비 중이에요. 잠시만요.'; return; } if (!t && !pk.n) { er.textContent = '내용이나 이미지를 넣어 주세요.'; return; }
    sb.disabled = true; er.textContent = '올리는 중…'; let nu = [];
    try { const r = await pk.save(nid, m => { er.textContent = m; }); nu = r.nu; const w = fs.writeBatch(F.db); w.set(fs.doc(CM(nid)), { t, imgs: r.imgs, at: fs.serverTimestamp(), by: by() }); w.update(fs.doc(F.db, 'notices', nid), { cn: fs.increment(1), cmAt: fs.serverTimestamp(), cmBy: me().uid }); await w.commit(); ta.value = ''; ta.style.height = ''; DRAFT.delete(nid); pk.reset(); er.textContent = ''; }
    catch (e) { await drop(nu); er.textContent = '저장 실패: ' + emsg(e); }
    sb.disabled = false;
  };
  sb.onclick = send; ta.onkeydown = e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && !e.isComposing) { e.preventDefault(); send(); } };
}
// 공지 지우기 전: 댓글·이미지 먼저
async function purge(p) { const fs = F.fs; let L = []; try { L = (await fs.getDocs(CM(p.id))).docs; } catch (e) {} await drop((p.imgs || []).map(x => x.id).concat(...L.map(d => (d.data().imgs || []).map(x => x.id)))); await Promise.all(L.map(d => fs.deleteDoc(fs.doc(CM(p.id), d.id)).catch(() => {}))); }
const meta = p => { const a = (p.imgs || []).length, c = +p.cn || 0, nw = c && p.cmAt && me() && p.cmBy !== me().uid && ms(p.cmAt) > (SEEN.g()[p.id] || 0); return (a ? '<span>이미지 ' + a + '</span>' : '') + (c > 0 ? '<span' + (nw ? ' class="nw56"' : '') + '>댓글 ' + c + (nw ? ' · 새 댓글' : '') + '</span>' : ''); };
window.PBNI = { picker, view, comments, purge, meta, drop, emsg, MAXN, newId: () => F.fs.doc(F.fs.collection(F.db, 'notices')).id };
window.dispatchEvent(new Event('pb-ni'));

const st = document.createElement('style'); st.textContent = `
.im56{display:flex;flex-direction:column;align-items:flex-start;gap:10px;margin-top:14px}.im56:empty{display:none}.im56.sm{flex-flow:row wrap;margin-top:8px;gap:6px}
.ig56{position:relative;display:block;width:100%;padding:0;border:1px solid var(--line);border-radius:12px;overflow:hidden;background:var(--card-2);cursor:zoom-in}.im56.sm .ig56{width:auto;max-width:100%}.im56.sm img{object-position:top}
.ig56 img{display:block;width:100%;height:100%;object-fit:cover}.ig56.tall{height:420px}.ig56.tall img{height:auto;object-position:top}
.ig56 .mo56{position:absolute;left:0;right:0;bottom:0;padding:34px 12px 10px;font-size:12px;font-weight:600;color:#fff;background:linear-gradient(transparent,rgba(0,0,0,.72))}
.ig56.bad{cursor:default;padding:14px;font-size:12px;color:var(--ink3);width:auto;height:auto!important}
.ld.ig56,.ld.t56{animation:ld56 1.1s ease-in-out infinite alternate}@keyframes ld56{to{opacity:.45}}
.pk56{margin-top:12px}.rw56{display:flex;align-items:center;gap:10px;flex-wrap:wrap}.f50 .rw56 label.btn,.rw56 label.btn{display:inline-flex;margin:0;font-size:12.5px;font-weight:600;color:var(--ink);cursor:pointer}.rw56 label.btn:focus-within{outline:2px solid var(--ink);outline-offset:2px}
.th56{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:8px}.th56:empty{display:none}.t56{position:relative;width:84px;height:84px;border-radius:10px;overflow:hidden;background:var(--card-2);border:1px solid var(--line)}.t56 img{width:100%;height:100%;object-fit:cover;display:block}
.t56 button{position:absolute;top:4px;right:4px;width:24px;height:24px;border-radius:50%;background:rgba(0,0,0,.66);color:#fff;font-size:12px;line-height:1;display:grid;place-items:center}.t56 button.mv{right:auto;left:4px;font-size:15px}
.er56{font-size:12px;color:#C0392B;min-height:0;margin-top:6px}.er56:empty{display:none}html.dark .er56{color:#FF9A8B}
.dg56{outline:2px dashed var(--ink2);outline-offset:4px;border-radius:12px}
.cm56{margin-top:22px;padding-top:16px;border-top:1px solid var(--line)}.cm56 h3{font-size:13.5px;font-weight:600;margin:0 0 10px}.cm56 h3 span{color:var(--ink2);font-weight:500}
.cm1{display:grid;grid-template-columns:auto minmax(0,1fr);gap:10px;padding:10px 0}.cm1+.cm1{border-top:1px solid var(--line)}.cm1 .cn{display:flex;align-items:baseline;gap:8px;font-size:11.5px;color:var(--ink2);flex-wrap:wrap}.cm1 .cn b{font-size:12.5px;font-weight:600;color:var(--ink)}.cm1 .ac{margin-left:auto;display:flex;gap:2px}.cm1 .ac button{font-size:11.5px;color:var(--ink2);padding:2px 6px;text-decoration:underline;text-underline-offset:3px}
.cm1 .body50{font-size:13px;line-height:1.65;margin-top:2px}.cm56 textarea{width:100%;font:inherit;font-size:13.5px;line-height:1.6;border:1px solid var(--line-2);border-radius:12px;padding:10px 12px;background:var(--card,#fff);color:var(--ink);outline:0;resize:vertical}.cm56 textarea:focus{border-color:var(--ink)}.cm1 .eb{display:flex;gap:6px;margin-top:6px}
.wr56{margin-top:12px}.wr56>.btn{margin-top:10px}.wr56 .pk56{margin-top:8px}
.nw56{color:#D63B2F!important;font-weight:600}html.dark .nw56{color:#FF9A8B!important}.pin .nw56{color:#FFB4A8!important}.pin .m span:before{content:' · '}
.lb56{position:fixed;inset:0;z-index:400;background:rgba(10,10,10,.92);display:flex;flex-direction:column;color:#fff}.lb56 .tp{display:flex;align-items:center;gap:14px;padding:12px 16px;font-size:12.5px}.lb56 .tp span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.lb56 .tp a{color:#fff;text-decoration:underline;text-underline-offset:3px}.lb56 .tp button{width:40px;height:40px;border-radius:50%;background:rgba(255,255,255,.14);color:#fff;font-size:16px}
.lb56 .sc{flex:1;min-height:0;overflow:auto;display:flex;padding:0 16px 16px;overscroll-behavior:contain}.lb56 img{margin:auto;max-width:100%;max-height:100%;object-fit:contain;cursor:zoom-in;background:#fff}.lb56.zm img{max-height:none;cursor:zoom-out}
.lb56 .nv{position:absolute;top:50%;margin-top:-24px;width:48px;height:48px;border-radius:50%;background:rgba(0,0,0,.55);color:#fff;font-size:26px;line-height:1}.lb56 .nv.l{left:14px}.lb56 .nv.r{right:14px}
@media(pointer:coarse){.t56 button{width:32px;height:32px}.cm1 .ac button{padding:8px}}
`; document.head.appendChild(st);
})();
