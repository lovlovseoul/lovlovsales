// v83 (12/22 국주): 판매중단 · 소진 후 종료 · 리오더 안 함 표시 — 그룹웨어 안 iframe 페이지(판매·가격 비교·예약발송·상품 등록·반품·제품 이슈·랭킹·레세터)에서
// 화면에 나온 상품 이름(글자만 있는 칸) 옆에 작은 표시를 붙임. 목록은 부모 창 PBSTOP(MD팀이 고친 것 포함), 따로 열렸으면 stop.json.
(function () {
  var P = null; try { P = window.parent !== window && window.parent.PBSTOP; } catch (e) {}
  var M = {}, KC = { '판매중단': 'k1', '소진 후 종료': 'k2', '리오더 안 함': 'k3' }, busy = false, T = null;
  function nz(s) { return String(s || '').toLowerCase().replace(/\[.*?\]/g, '').replace(/[\s\-_·.,%()\/]+/g, ''); }
  function load(L) { M = {}; (L || []).forEach(function (x) { if (x && x.n && !x.off) M[nz(x.n)] = x; }); run(); }
  function mark() {
    var r = document.body; if (!r) return; busy = true;
    Array.prototype.forEach.call(r.querySelectorAll('.stp83'), function (b) { b.remove(); });
    if (Object.keys(M).length) Array.prototype.forEach.call(r.querySelectorAll('b,strong,td,span,a,i,div,p,h3,h4,li'), function (el) {
      if (el.childElementCount || el.closest('input,textarea,select,option,script,style,[data-nostp],.stp83,.bd.stop')) return;
      var t = (el.textContent || '').trim(); if (!t || t.length > 40) return;
      var x = M[nz(t.replace(/^[▸▾•·\s]+/, ''))]; if (!x) return;
      var s = document.createElement('span'), c = x.c && x.c.length; s.className = 'stp83 ' + (KC[x.k] || 'k1'); s.textContent = c ? x.k + ' · 일부' : x.k;
      s.title = x.k + (c ? ' · ' + x.c.join(', ') : '') + (x.t ? ' — ' + x.t : ''); el.insertAdjacentElement('afterend', s);
    });
    setTimeout(function () { busy = false; }, 0);
  }
  function run() { clearTimeout(T); T = setTimeout(mark, 250); }
  var st = document.createElement('style');
  st.textContent = '.stp83{display:inline-block;margin-left:6px;padding:1px 7px;border-radius:999px;font-size:10.5px;font-weight:600;line-height:1.6;vertical-align:1px;white-space:nowrap;background:#B42318;color:#fff}.stp83.k2{background:#FDE7E4;color:#B42318}.stp83.k3{background:rgba(17,17,17,.08);color:#555}';
  (document.head || document.documentElement).appendChild(st);
  function start() {
    new MutationObserver(function (ms) {
      if (busy) return;
      for (var i = 0; i < ms.length; i++) { var a = [].slice.call(ms[i].addedNodes).concat([].slice.call(ms[i].removedNodes)); if (!a.every(function (n) { return n.nodeType === 1 && n.classList && n.classList.contains('stp83'); })) return run(); }
    }).observe(document.body, { childList: true, subtree: true, characterData: true });
    if (P && P.ready && P.ready()) load(P.items());
    if (P && P.on) P.on(function () { load(P.items()); });
    else fetch('stop.json?v=' + Date.now()).then(function (r) { return r.json(); }).then(function (j) { load(j.items); }).catch(function () {});
  }
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
})();
