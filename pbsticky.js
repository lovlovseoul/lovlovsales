/* PILLOWBOOK 고정 바 v1 (12/8 국주 요청)
   스크롤해서 내려가도 지금 보고 있는 섹션의 제목·요약바와 표 머리글이 위에 붙어 있게.
   모든 페이지 공통 — 페이지별 설정은 CFG. 섹션/표를 다시 그려도 자동으로 다시 붙음. */
(function(){
if(window.__pbs)return;window.__pbs=1;
var F=(location.pathname.split('/').pop()||'index.html').toLowerCase();
var CFG={
 'index.html':{sec:'.page.on .c',top:''},
 'sales.html':{sec:'.card,.stk-bar,#ps-res',top:'.filters',skip:'#ps-q',always:'.stk-bar'},
 'lessetter.html':{sec:'.card,.stk-bar,#ps-res',top:'.filters',skip:'#ps-q',always:'.stk-bar'},
 'returns.html':{sec:'.card',top:'.filters'},
 'returns_lessetter.html':{sec:'.card',top:'.filters'},
 'preorder.html':{sec:'.card',top:''},
 'products.html':{sec:'.tbl',top:''},
 'ranking.html':{sec:'section.card',top:''},
 'issues.html':{sec:'.card',top:''},
 // 12/11 국주: 다른 탭은 표 머리글(기준바)만 고정 — 섹션 제목 등 다른 건 안 붙임
 'weather.html':{sec:'.card',top:'',thOnly:1},
 'stock.html':{sec:'.card',top:'',thOnly:1},
 'keywords.html':{sec:'.card,section',top:'',thOnly:1},
 'own.html':{sec:'.card,section',top:'',thOnly:1}
};
var cfg=CFG[F]||(F.indexOf('index')===0?CFG['index.html']:null);if(!cfg)return;
var HEADS=['.top','.ch','.hedt','.ib-dh','.chead','.ps-head','.cardh','.card-h'];
var css='.pbs-h{position:sticky!important;z-index:15;transition:box-shadow .15s,background-color .15s}'
+'.pbs-h.pbs-stuck{background:var(--pbs-bg)!important;box-shadow:0 1px 0 var(--pbs-line),0 10px 18px -16px rgba(0,0,0,.35)}'
+'.pbs-h.pbs-stuck:before{content:"";position:absolute;left:0;right:0;top:-8px;height:8px;background:var(--pbs-bg)}'
+'.pbs-hg{display:block}'
+'th.pbs-th{position:sticky!important;z-index:12}table.pbs-tstuck th.pbs-th{background:var(--pbs-thbg)!important;box-shadow:inset 0 -1px 0 var(--pbs-line),0 -10px 0 var(--pbs-thbg)}'
+'.pbs-x{overflow-x:auto;max-width:100%;-webkit-overflow-scrolling:touch}'
+'.pbs-thc{position:sticky;height:0;z-index:14;overflow:visible;pointer-events:none}'
+'.pbs-thw{position:absolute;top:0;overflow:hidden;visibility:hidden;pointer-events:auto;background:var(--pbs-thbg);box-shadow:0 1px 0 var(--pbs-line),0 10px 18px -16px rgba(0,0,0,.35)}'
+(F==='sales.html'||F==='lessetter.html'?'.stk-list{max-height:min(60vh,600px)!important}':'')+'.pbs-thw.on{visibility:visible}.pbs-thw table{margin:0!important;table-layout:fixed}';
var st=document.createElement('style');st.id='pbs-css';st.textContent=css;document.head.appendChild(st);

var busy=false,secs=[],clones=[],MO=null,NT=[],HS=new Set(),THS=new Set();
function vis(e){return e&&e.getClientRects().length>0}
function ov(cs){return cs.overflowX!=='visible'&&cs.overflowX!=='clip'||cs.overflowY!=='visible'&&cs.overflowY!=='clip'}
function scrollerOf(el){for(var p=el.parentElement;p&&p!==document.body&&p!==document.documentElement;p=p.parentElement){var cs=getComputedStyle(p);if((cs.overflowY==='auto'||cs.overflowY==='scroll')&&p.scrollHeight>p.clientHeight+2)return p}return null}
function rgba(s){var m=s.match(/rgba?\(([^)]+)\)/);if(!m)return null;var a=m[1].split(',').map(parseFloat);return {r:a[0],g:a[1],b:a[2],a:a.length>3?a[3]:1}}
function bgOf(el){var L=[];for(var p=el;p&&p.nodeType===1;p=p.parentElement){var c=rgba(getComputedStyle(p).backgroundColor);if(c&&c.a>0.02){L.push(c);if(c.a>=0.99)break}}
 var base=document.documentElement.classList.contains('dark')?{r:22,g:22,b:22}:{r:240,g:240,b:238};if(L.length&&L[L.length-1].a>=0.99){base=L.pop()}
 for(var i=L.length-1;i>=0;i--){var c=L[i];base={r:c.r*c.a+base.r*(1-c.a),g:c.g*c.a+base.g*(1-c.a),b:c.b*c.a+base.b*(1-c.a)}}
 return {r:base.r,g:base.g,b:base.b,a:1}}
function bgOf0(el){for(var p=el;p&&p.nodeType===1;p=p.parentElement){var c=rgba(getComputedStyle(p).backgroundColor);if(c&&c.a>0.05)return c}var dark=document.documentElement.classList.contains('dark');return dark?{r:24,g:24,b:24,a:1}:{r:250,g:250,b:249,a:1}}
function isDark(){var c=bgOf(document.body);return document.documentElement.classList.contains('dark')||c.r+c.g+c.b<300}
function solid(c,min){var a=Math.max(c.a,min);return 'rgba('+Math.round(c.r)+','+Math.round(c.g)+','+Math.round(c.b)+','+a+')'}
function bigChild(e){return e.querySelector('table,canvas,img,video,iframe')||(function(){var s=e.querySelector('svg');return s&&s.getBoundingClientRect().height>40})()}
function headOf(sec){
 var f=sec.firstElementChild;while(f&&(!vis(f)||f.classList.contains('pbs-thc')||getComputedStyle(f).position==='absolute'))f=f.nextElementSibling;if(!f)return null;
 if(f.classList.contains('pbs-hg'))return f;
 for(var i=0;i<HEADS.length;i++)if(f.matches(HEADS[i]))return f;
 if(!/^H[1-4]$/.test(f.tagName))return null;
 var g=[f],tot=f.getBoundingClientRect().height,n=f.nextElementSibling;
 while(n&&g.length<4){var h=n.getBoundingClientRect().height;if(!vis(n)||h>64||tot+h>150||bigChild(n)||n.matches('.pbs-thc,.pbs-x,table'))break;g.push(n);tot+=h;n=n.nextElementSibling}
 if(g.length===1)return f;
 var w=document.createElement('div');w.className='pbs-hg';sec.insertBefore(w,f);g.forEach(function(x){w.appendChild(x)});
 var cs=getComputedStyle(f);w.style.marginTop=cs.marginTop;f.style.marginTop='0';return w}
// 크롬: 표 칸에 sticky를 나중에 걸면 표를 한 번 다시 그려야 붙음
function kick(t){var d=t.style.display;t.style.display='none';void t.offsetHeight;t.style.display=d}
function hdrRow(t){var r=t.tHead&&t.tHead.rows[0];if(r)return r;r=t.rows[0];if(!r)return null;for(var i=0;i<r.cells.length;i++)if(r.cells[i].tagName!=='TH')return null;return r}
// 표를 감싸는 가로 스크롤 박스 — 가로로 넘치면 스크롤 유지(머리글은 복제본), 안 넘치면 clip(머리글은 그대로 고정)
var MOD=[];function mark(p){if(p.__pbsOv===undefined){p.__pbsOv=p.style.overflow||'';p.__pbsOvX=p.style.overflowX||'';p.__pbsOvY=p.style.overflowY||'';MOD.push(p)}}
function relax(box){ // box: overflow가 있는 조상. 진짜 세로 스크롤 박스면 그대로
 if(box.__pbsInner)return;
 box.style.overflow=box.__pbsOv;box.style.overflowX=box.__pbsOvX;box.style.overflowY=box.__pbsOvY;
 var cs=getComputedStyle(box);
 // 12/11: max-height 있는 세로 스크롤 박스는 지금 짧아도(데이터 그리기 전) 스크롤 박스로 둠 — 전엔 clip돼서 표가 잘림(날씨 일별 표)
 var vScroll=(cs.overflowY==='auto'||cs.overflowY==='scroll')&&(cs.maxHeight!=='none'||cs.height!=='auto'&&box.scrollHeight>box.clientHeight+2);
 if(vScroll){box.__pbsInner=1;return}
 if(box.scrollWidth>box.clientWidth+2){
  // 넓은 표만 따로 가로 스크롤 박스로 감싸고 바깥은 clip
  [].slice.call(box.querySelectorAll('table')).forEach(function(t){if(t.closest('.pbs-x,.pbs-thw'))return;if(t.offsetWidth>box.clientWidth-2){var w=document.createElement('div');w.className='pbs-x';t.parentNode.insertBefore(w,t);w.appendChild(t)}});
  if(box.scrollWidth>box.clientWidth+2)return}
 box.style.overflow='clip'}
function bar0(sc){var b=0;if(cfg.top)[].forEach.call(document.querySelectorAll(cfg.top),function(el){var cs=getComputedStyle(el);if(cs.position==='sticky'&&vis(el)&&scrollerOf(el)===sc)b=Math.max(b,(parseFloat(cs.top)||0)+el.offsetHeight)});return b}
function setTops(o,b){o.b=b;if(o.H)o.H.style.top=(b+8)+'px';o.nt.forEach(function(e){[].forEach.call(e.hr.cells,function(c){c.style.top=(b+o.hh)+'px'})});o.cl.forEach(function(c){c.top=b+o.hh;c.hold.style.top=c.top+'px'})}
function scan(){
 if(busy)return;busy=true;
 try{
 var dark=isDark();
 var oldH=HS,oldTH=THS;HS=new Set();THS=new Set();var keepCl=new Set();
 secs=[];NT=[];
 var all=[].slice.call(document.querySelectorAll(cfg.sec)).filter(function(s){return vis(s)&&!(cfg.skip&&s.querySelector(cfg.skip)&&!s.matches('.stk-bar,#ps-res'))});
 all.forEach(function(sec){
  var sc=scrollerOf(sec);
  var vh=sc?sc.clientHeight:innerHeight;
  var cbg=bgOf(sec);var bg=solid(cbg,0.97);
  sec.style.setProperty('--pbs-bg',bg);sec.style.setProperty('--pbs-thbg',solid(cbg,0.97));
  sec.style.setProperty('--pbs-line',dark?'rgba(255,255,255,.1)':'rgba(17,17,17,.08)');
  // overflow 정리: 섹션~스크롤 박스 사이 + 섹션 안 표 주변
  var boxes=[];for(var p=sec;p&&p!==sc&&p!==document.body;p=p.parentElement){var cs=getComputedStyle(p);if(p.__pbsOv!==undefined||ov(cs)){mark(p);boxes.push(p)}}
  boxes.forEach(relax);
  [].slice.call(sec.querySelectorAll('table')).forEach(function(t){for(var p=t.parentElement;p&&p!==sec;p=p.parentElement){if(p.classList.contains('pbs-x'))continue;var cs=getComputedStyle(p);if(p.__pbsOv!==undefined||ov(cs)){mark(p);relax(p)}}});
  var blocked=boxes.some(function(b){var cs=getComputedStyle(b);return ov(cs)});
  var H=null,extra=0,outer=null;
  // 위에 붙는 바: 필터 같은 페이지 바(bar0) + 바깥 섹션 제목
  for(var i=0;i<secs.length;i++){var o2=secs[i];if(o2.sec!==sec&&o2.sec.contains(sec)&&o2.H&&o2.extra+o2.hh>=extra){extra=o2.extra+o2.hh;outer=o2}}
  var base=bar0(sc)+extra;
  // 붙일 가치가 있을 때만: 차트 카드 X, 화면보다 한참 긴 목록·표만 (재고 알림 바는 항상)
  var chart=[].some.call(sec.querySelectorAll('svg,canvas'),function(g){return !g.closest('table')&&g.getBoundingClientRect().height>110});
  var st0=sec.getBoundingClientRect().top,cH=0;[].forEach.call(sec.children,function(ch){if(vis(ch))cH=Math.max(cH,ch.getBoundingClientRect().bottom-st0)});
  var tall=(cfg.always&&sec.matches(cfg.always))||(!chart&&cH>vh*1.2);
  if(!blocked&&tall&&!cfg.thOnly){H=headOf(sec);
   if(H){var scs=getComputedStyle(sec);
    if(!H.__pbs){H.__pbs=1;var hcs=getComputedStyle(H);H.__pl=parseFloat(hcs.paddingLeft)||0;H.__pr=parseFloat(hcs.paddingRight)||0;H.__orig=[H.style.top,H.style.marginLeft,H.style.marginRight,H.style.paddingLeft,H.style.paddingRight]}
    HS.add(H);
    var pl=parseFloat(scs.paddingLeft)||0,pr=parseFloat(scs.paddingRight)||0;
    H.classList.add('pbs-h');H.style.top=(base+8)+'px';H.style.marginLeft=(-pl)+'px';H.style.marginRight=(-pr)+'px';H.style.paddingLeft=(H.__pl+pl)+'px';H.style.paddingRight=(H.__pr+pr)+'px';
    if(getComputedStyle(H).position!=='sticky'){H.classList.remove('pbs-h');H=null}}}
  var o={sec:sec,H:H,sc:sc,extra:extra,hh:H?H.offsetHeight+8:0,b:base,nt:[],cl:[]};
  secs.push(o);
  // 표 머리글
  [].slice.call(sec.querySelectorAll('table')).forEach(function(t){
   if(t.closest('.pbs-thw')||!vis(t))return;var hr=hdrRow(t);if(!hr)return;
   var innerT=false;for(var q=t.parentElement;q&&q!==sec;q=q.parentElement)if(q.__pbsInner){innerT=true;break}
   if(!innerT&&(t.rows.length<12||t.offsetHeight<vh*0.7))return;
   var inner=null,xs=null;for(var p=t.parentElement;p&&p!==sec;p=p.parentElement){if(p.__pbsInner){inner=p;break}var cs=getComputedStyle(p);if(ov(cs)&&!xs)xs=p}
   var cells=[].slice.call(hr.cells);
   if(inner){var ib=bgOf(inner);var ch2=false;cells.forEach(function(c){if(!c.classList.contains('pbs-th'))ch2=true;c.classList.add('pbs-th');c.style.top='0px';THS.add(c)});if(ch2)kick(t);NT.push({t:t,hr:hr,inner:inner});inner.style.setProperty('--pbs-thbg',solid(ib,0.98));inner.style.setProperty('--pbs-line',dark?'rgba(255,255,255,.1)':'rgba(17,17,17,.08)');return}
   if(blocked)return;
   if(!xs){var tt=base+o.hh;var ch=false;cells.forEach(function(c){if(!c.classList.contains('pbs-th')||c.style.top!==tt+'px')ch=true;c.classList.add('pbs-th');c.style.top=tt+'px';THS.add(c)});if(ch)kick(t);var e={t:t,hr:hr,o:o};NT.push(e);o.nt.push(e);dropClone(t);return}
   cells.forEach(function(c){c.classList.remove('pbs-th')});
   var c=mkClone(t,hr,xs,base+o.hh,sec);c.o=o;o.cl.push(c);keepCl.add(c)});
 });
 // 이번에 안 붙인 건 원래대로
 oldH.forEach(function(h){if(HS.has(h))return;h.classList.remove('pbs-h','pbs-stuck');var o=h.__orig||['','','','',''];h.style.top=o[0];h.style.marginLeft=o[1];h.style.marginRight=o[2];h.style.paddingLeft=o[3];h.style.paddingRight=o[4];h.__pbs=0});
 var kt=new Set();oldTH.forEach(function(c){if(THS.has(c))return;c.classList.remove('pbs-th');c.style.top='';var t=c.closest('table');if(t){t.classList.remove('pbs-tstuck');kt.add(t)}});kt.forEach(kick);
 clones=clones.filter(function(c){if(keepCl.has(c)&&document.contains(c.t))return true;c.hold.remove();return false});
 }finally{if(MO)MO.takeRecords();busy=false}
 frame()}
function dropClone(t){clones=clones.filter(function(c){if(c.t===t){c.hold.remove();return false}return true})}
function mkClone(t,hr,xs,top,sec){
 var c=null;clones.forEach(function(x){if(x.t===t)c=x});
 if(!c||c.xs!==xs){if(c)dropClone(t);
  var hold=document.createElement('div');hold.className='pbs-thc';var w=document.createElement('div');w.className='pbs-thw';hold.appendChild(w);xs.parentNode.insertBefore(hold,xs);
  c={t:t,hr:hr,xs:xs,hold:hold,w:w,sec:sec};clones.push(c);
  xs.addEventListener('scroll',function(){c.w.firstChild&&(c.w.firstChild.style.transform='translateX('+(-xs.scrollLeft)+'px)')},{passive:true});
  w.addEventListener('click',function(e){var cell=e.target.closest('th,td');if(!cell)return;var i=[].indexOf.call(cell.parentNode.cells,cell);var o=c.hr.cells[i];if(o){e.preventDefault();o.click()}})}
 c.hr=hr;c.top=top;c.hold.style.top=top+'px';c.o=null;
 var tb=document.createElement('table');tb.className=t.className;tb.style.width=t.offsetWidth+'px';
 var src=t.tHead?t.tHead:hr.parentNode;var tag=t.tHead?'thead':'tbody';var sec2=document.createElement(tag);var row=hr.cloneNode(true);row.removeAttribute('id');[].forEach.call(row.querySelectorAll('[id]'),function(e){e.removeAttribute('id')});
 [].forEach.call(hr.cells,function(cell,i){var w=cell.getBoundingClientRect().width;var rc=row.cells[i];if(rc){rc.style.width=w+'px';rc.style.minWidth=w+'px';rc.style.maxWidth=w+'px';rc.style.boxSizing='border-box'}});
 sec2.appendChild(row);tb.appendChild(sec2);tb.style.transform='translateX('+(-c.xs.scrollLeft)+'px)';
 c.w.innerHTML='';c.w.appendChild(tb);
 c.w.style.left=(c.xs.offsetLeft-c.hold.offsetLeft)+'px';c.w.style.width=c.xs.clientWidth+'px';c.h=hr.offsetHeight;return c}
var raf=0;
function frame(){raf=0;
 var B=new Map();
 secs.forEach(function(o){var k=o.sc||document;if(!B.has(k))B.set(k,bar0(o.sc));var b=B.get(k)+o.extra;if(Math.abs(b-o.b)>0.5)setTops(o,b);
  if(!o.H)return;var sr=o.sc?o.sc.getBoundingClientRect().top:0;var r=o.H.getBoundingClientRect();var s=o.sec.getBoundingClientRect();o.H.classList.toggle('pbs-stuck',s.top<r.top-1&&Math.abs(r.top-(sr+o.b+8))<2)});
 NT.forEach(function(e){var r=(e.hr.cells[0]||e.hr).getBoundingClientRect(),tr=e.t.getBoundingClientRect();var s;if(e.inner){s=e.inner.scrollTop>0}else{var sr=e.o.sc?e.o.sc.getBoundingClientRect().top:0;s=tr.top<r.top-1&&Math.abs(r.top-(sr+e.o.b+e.o.hh))<2}e.t.classList.toggle('pbs-tstuck',s)});
 clones.forEach(function(c){var sc=scrollerOf(c.sec);var sr=sc?sc.getBoundingClientRect().top:0;var line=sr+c.top;var hr=c.hr.getBoundingClientRect();var tr=c.t.getBoundingClientRect();c.w.classList.toggle('on',hr.top<line-1&&tr.bottom>line+c.h+24&&getComputedStyle(c.hr).display!=='none')})}
var tr0=0;function onScroll(){if(!raf)raf=requestAnimationFrame(frame);clearTimeout(tr0);tr0=setTimeout(function(){frame()},320)}
document.addEventListener('transitionend',onScroll,true);
var tm=0;function later(ms){clearTimeout(tm);tm=setTimeout(scan,ms||180)}
document.addEventListener('scroll',onScroll,{passive:true,capture:true});
var lw=innerWidth;addEventListener('resize',function(){if(Math.abs(innerWidth-lw)<2){later(250);return}lw=innerWidth;MOD.forEach(function(e){e.__pbsInner=0;e.style.overflow=e.__pbsOv;e.style.overflowX=e.__pbsOvX;e.style.overflowY=e.__pbsOvY});later(250)});
addEventListener('hashchange',function(){later(400)});
addEventListener('load',function(){later(300)});
MO=new MutationObserver(function(ms){if(busy)return;for(var i=0;i<ms.length;i++){var m=ms[i],t=m.target;if(t.nodeType===1&&(t.closest&&t.closest('.pbs-thw')))continue;if(m.type==='attributes'&&m.attributeName==='class'){var f=function(v){return String(v||'').split(/\s+/).filter(function(x){return x&&!/^pbs-/.test(x)}).sort().join(' ')};if(f(m.oldValue)===f(t.getAttribute('class')))continue}later();return}});MO.observe(document.documentElement,{childList:true,subtree:true,attributes:true,attributeOldValue:true,attributeFilter:['hidden','class','open']});
if(document.readyState!=='loading')later(200);else document.addEventListener('DOMContentLoaded',function(){later(200)});
})();

/* PILLOWBOOK 공통 UI v1 (12/11 국주 "디자인 디벨롭") — 전 페이지 공통
   ① 표·숫자 칸 고정폭 숫자(자릿수 세로 정렬)  ② 배지 색 규칙 하나로:
      빨강 진하게 = 판매중단 · 품절 / 빨강 연하게 = 위험·미송 / 노랑 = 주의·예발 / 파랑 = 정보·레세터 / 초록 = 정상·완료
   ③ 모바일에서 상단 기준 칩(.fresh) 첫 칸만 보이고 '기준 +N' 누르면 펼침 (오래된 데이터 칩은 항상 보임) */
(function(){
if(window.__pbui)return;window.__pbui=1;
var B='#F4E4DF',BI='#8E2F1E',W='#F3EADF',WI='#7D4716',G='#E7EFEA',GI='#2F6146',I='#E6ECF7',II='#2A4C8C',S='#B42318';
var dB='rgba(240,154,133,.16)',dBI='#F3A493',dW='rgba(224,169,59,.16)',dWI='#E6C17A',dG='rgba(124,197,154,.16)',dGI='#9AD5B1',dI='rgba(96,140,230,.18)',dII='#9DBAF7',dS='#C4432E';
function r(sel,bg,fg){return sel.split(',').map(function(s){return 'html body '+s}).join(',')+'{background:'+bg+'!important;color:'+fg+'!important}'}
function d(sel,bg,fg){return sel.split(',').map(function(s){return 'html.dark body '+s}).join(',')+'{background:'+bg+'!important;color:'+fg+'!important}'}
var SOLID='.bd.stop,.c.so',BAD='.bd.risk,.fl.r,.op.bad',WARN='.bd.risk.warn,.c.rv,.c.none,.fl.w',INFO='.bd.les,.fl.i',GOOD='.c.gen';
var css='table td,table th,.kp b,.st b,.num,.r{font-variant-numeric:tabular-nums}'+
 r(SOLID,S,'#fff')+r(BAD,B,BI)+r(WARN,W,WI)+r(INFO,I,II)+r(GOOD,G,GI)+
 d(SOLID,dS,'#fff')+d(BAD,dB,dBI)+d(WARN,dW,dWI)+d(INFO,dI,dII)+d(GOOD,dG,dGI)+
 'html body .stopn{color:'+BI+'}html.dark body .stopn{color:'+dBI+'}'+
 '.pbfx{display:none;font:inherit;font-size:11.5px;font-weight:600;border:1px dashed currentColor;background:none;color:inherit;opacity:.6;border-radius:999px;padding:2px 9px;cursor:pointer}'+
 '@media(max-width:760px){.fresh.pbfc .pbfx{display:inline-block}.fresh.pbfc:not(.open)>span:not(:first-child):not(.old){display:none}}';
var st=document.createElement('style');st.id='pbui';st.textContent=css;(document.head||document.documentElement).appendChild(st);
function fresh(){[].forEach.call(document.querySelectorAll('.fresh'),function(el){var sp=[].filter.call(el.children,function(c){return c.tagName==='SPAN'});var n=sp.length-1;
  var b=el.querySelector('.pbfx');if(n<2){if(b)b.remove();el.classList.remove('pbfc');return}
  el.classList.add('pbfc');if(!b){b=document.createElement('button');b.className='pbfx';b.type='button';el.appendChild(b)}var t=el.classList.contains('open')?'접기':'기준 +'+n;if(b.textContent!==t)b.textContent=t})}
document.addEventListener('click',function(e){var b=e.target.closest&&e.target.closest('.pbfx');if(!b)return;b.parentNode.classList.toggle('open');fresh()});
var T;new MutationObserver(function(){clearTimeout(T);T=setTimeout(fresh,150)}).observe(document.documentElement,{childList:true,subtree:true});
if(document.readyState!=='loading')fresh();else document.addEventListener('DOMContentLoaded',fresh);
})();
