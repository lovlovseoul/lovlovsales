// 24시간 시각 고르기 — 12/21 연정 MD "행사추가에 시간 설정에 00시가 없습니다"
// 크롬 기본 시각 칸은 '오전/오후 12시간제'로 보여서 자정이 '오전 12:00'으로 나옴 → 00~23시 고르기로 바꿔 보여 줌.
// 원래 칸(input type=time · datetime-local)은 숨겨서 값 담는 곳으로만 쓰고, 고르면 원래 칸에 input·change를 보내서 기존 코드는 그대로 동작.
(function () {
  if (window.PBT24) return;
  const VD = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value'), SEL = 'input[type=time],input[type=datetime-local]';
  const two = n => String(n).padStart(2, '0'), MS = ['00', '10', '15', '20', '30', '40', '45', '50', '59'];
  const E = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const st = document.createElement('style');
  st.textContent = '.t24{display:flex;align-items:center;flex-wrap:wrap;gap:6px 4px;min-width:0}.t24 select{flex:0 0 76px;width:76px;min-width:0;margin-top:0}.t24.dt input[type=date]{flex:1 1 100%;min-width:0;width:100%}.t24>b{font-weight:400;color:var(--ink3,#9AA3AD)}'
    + '.dt52:has(>.t24){grid-template-columns:minmax(0,1fr)}@media(max-width:760px){.sub52 .t24{grid-column:1/-1}}';
  document.head.appendChild(st);
  function up(el) {
    if (el._t24 || el.closest('[data-no24]')) return; el._t24 = 1;
    const dt = el.type === 'datetime-local', lb = el.id ? document.querySelector('label[for="' + el.id + '"]') : null;
    const lab = E(el.getAttribute('aria-label') || (lb ? lb.textContent.trim() : '') || '시각');
    const w = document.createElement('span'); w.className = 't24' + (dt ? ' dt' : '');
    w.innerHTML = (dt ? '<input type="date" aria-label="' + lab + ' 날짜">' : '') + '<select aria-label="' + lab + ' 시 (00~23)"></select><b>:</b><select aria-label="' + lab + ' 분"></select>';
    el.after(w); el.hidden = true; el.tabIndex = -1;
    const d = dt ? w.querySelector('input') : null, S = w.querySelectorAll('select'), h = S[0], m = S[1];
    if (dt && lb) lb.htmlFor = '', lb.addEventListener('click', () => d.focus());
    else if (lb) lb.htmlFor = '', lb.addEventListener('click', () => h.focus());
    const paint = () => {
      const v = VD.get.call(el) || '', x = v.match(/^(?:(\d{4}-\d{2}-\d{2})T)?(\d{2}):(\d{2})/) || [], hh = x[2] || '', mm = x[3] || '';
      if (d) d.value = dt ? (v.slice(0, 10).match(/^\d{4}-\d{2}-\d{2}$/) ? v.slice(0, 10) : '') : '';
      h.innerHTML = '<option value="">—</option>' + Array.from({ length: 24 }, (_, i) => '<option value="' + two(i) + '"' + (two(i) === hh ? ' selected' : '') + '>' + two(i) + '</option>').join('');
      const L = MS.includes(mm) || !mm ? MS : MS.concat(mm).sort();
      m.innerHTML = L.map(k => '<option value="' + k + '"' + (k === (mm || '00') ? ' selected' : '') + '>' + k + '</option>').join('');
      h.disabled = m.disabled = el.disabled; if (d) d.disabled = el.disabled;
    };
    const sync = () => {
      let v; const hh = h.value, mm = m.value || '00';
      if (dt) v = d.value ? d.value + 'T' + (hh || '00') + ':' + mm : ''; else v = hh ? hh + ':' + mm : '';
      if (dt && d.value && !hh) h.value = '00';
      VD.set.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true }));
    };
    ['input', 'change'].forEach(t => w.addEventListener(t, e => { e.stopPropagation(); if (t === 'change' || e.target === d) sync(); }));
    Object.defineProperty(el, 'value', { configurable: true, get() { return VD.get.call(el); }, set(v) { VD.set.call(el, v); paint(); } });
    el.focus = () => (d || h).focus();
    paint();
  }
  const scan = n => { if (n.nodeType !== 1) return; if (n.matches(SEL)) up(n); else if (n.firstElementChild) n.querySelectorAll(SEL).forEach(up); };
  new MutationObserver(ms => ms.forEach(r => r.addedNodes.forEach(scan))).observe(document.documentElement, { childList: true, subtree: true });
  if (document.body) scan(document.body); else document.addEventListener('DOMContentLoaded', () => scan(document.body));
  window.PBT24 = { up };
})();
