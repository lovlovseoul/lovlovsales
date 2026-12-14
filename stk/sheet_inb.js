// 입출고 구글시트에서 미입고 오더 + 예약발송일 읽기 (docs.google.com 시트 탭에서 실행, 로그인 필요)
// 결과: window.__INB (tsv 문자열), window.__RSV (tsv 문자열), window.__prog
(async()=>{try{window.__prog='start';
const LOV='__LOV__', LES='__LES__';
const csv=async(id,gid)=>{const s=await (await fetch('/spreadsheets/d/'+id+'/export?format=csv&gid='+gid)).text();const rows=[];let row=[],f='',q=false;for(let i=0;i<s.length;i++){const c=s[i];if(q){if(c=='"'){if(s[i+1]=='"'){f+='"';i++}else q=false}else f+=c}else{if(c=='"')q=true;else if(c==','){row.push(f);f=''}else if(c=='\n'){row.push(f);rows.push(row);row=[];f=''}else if(c!='\r')f+=c}}row.push(f);rows.push(row);return rows};
const T=x=>(x||'').replace(/\s+/g,' ').trim();const N=x=>{const v=parseFloat(T(x).replace(/,/g,''));return isNaN(v)?null:v};
const out=[],rsv=[];
const fut=e=>{const m=String(e||'').match(/(?:(\d{4})[-.]\s*)?(\d{1,2})\s*[\/.-]\s*(\d{1,2})/);if(!m)return false;const D=new Date();const y=m[1]?+m[1]:D.getFullYear();return (new Date(y,+m[2]-1,+m[3])-D)/864e5>=-3};
/* 최근 14일 안 날짜가 붙은 '입고완료(N)' 기록만 */const TD=new Date();const recent=t=>{const re=/(\d{1,2})\s*\/\s*(\d{1,2})[^()\/]*?입고\s*완료[^()\/]{0,12}\(\s*\d+\s*\)/g;let m;while((m=re.exec(t))){let y=TD.getFullYear();const mo=+m[1],d=+m[2];if(mo>TD.getMonth()+2)y--;const dd=(TD-new Date(y,mo-1,d))/864e5;if(dd>=-1&&dd<=14)return true}return false};
const run=async(id,gid,sheet,les)=>{const R=await csv(id,gid);let H=null,NB=[],cur={};
for(const r of R){const ei=r.findIndex(x=>/입고\s*예정/.test(x));if(ei>=0&&r.some(x=>T(x)=='상품명')){H={};NB=[];r.forEach((x,j)=>{x=T(x);if(!(x in H))H[x]=j;if(/비고/.test(x))NB.push(j)});H.eta=ei;cur={};continue}if(!H)continue;
const g=k=>{const j=H[k];return j==null?'':T(r[j])};const qc=H['실입고량']!=null?'실입고량':'입고량';
if(g('상품명')){cur={name:g('상품명'),fac:g('생산처'),color:''};if(g('예약발송일'))rsv.push(cur.name+'\t'+g('예약발송일'))}
if(!cur.name)continue;if(g('생산처'))cur.fac=g('생산처');if(g('컬러'))cur.color=g('컬러');
/* 12/11: 비고 칸(숨은 물류 비고 포함) 같이 읽기 — 예: '130장 먼저 70장 추후 입고 예정 / 12/09 물류 파샬 입고완료(130)'. 윗줄에서 물려받은 비고는 앞에 ↑ */const nt=NB.map(j=>T(r[j])).filter(Boolean).join(' / ');if(g('차수')){cur.rd=g('차수');cur.od=g('오더날짜');cur.eta=T(r[H.eta]);cur.st=g('현황');cur.note=nt}else{if(g('오더날짜')){/* 12/8: 차수 없이 오더날짜만 새로 적힌 줄 = 새 오더 → 위 줄 예정일·현황(입고완료 등) 물려받지 않게 */if(g('오더날짜')!==cur.od){cur.eta='';cur.st='';cur.note=''}cur.od=g('오더날짜')}if(T(r[H.eta]))cur.eta=T(r[H.eta]);if(g('현황'))cur.st=g('현황');if(nt)cur.note=nt}
/* 12/11: 입고 누락 감지용 — 자기 줄 비고에 'MM/DD … 입고완료(N)' 있으면 입고 완료된 줄도 ARR 로 따로 내보냄 */if(nt&&recent(nt))out.push(['ARR:'+sheet,cur.name,cur.color,g('사이즈'),0,'',cur.od||'',cur.fac||'',cur.rd||'',nt.replace(/[\t\n]/g,' ').slice(0,160),g(qc)].join('\t'));
const oq=N(g('발주량')),iq=N(g(qc));if(!oq||oq<=0)continue;let rem;if(les){rem=oq-(iq||0);if(rem<=0)continue}else{if(iq!=null&&g(qc)!='-'){/* 11/27: 일부만 입고(파샬)된 차수는 남은 수량을 입고 예정으로 (예: 모엘 2차 85 중 35 입고, '파샬 나머지 12/11 예상') *//* 12/14: 입고 예정일이 최근(3일 안)·미래 날짜면 덜 들어온 수량을 입고 예정으로 (예: 모엘 3차 100 중 30, 밀키 5차 200 중 80 — 예정일 12/18) */if(iq<oq&&(/파샬|나머지|잔량|잔여|미입고/.test((cur.eta||'')+' '+(cur.st||''))||fut(cur.eta))){rem=oq-iq}else{/* 12/14 국주: 덜 들어왔는데 날짜 지남·표시 없음 → 입고 예정엔 안 넣고 '예정일 지난 잔량'(OVD)으로 따로 — 입고 누락·시트 현황 누락·실제 미입고 구분은 담당자가 */if(iq<oq&&oq-iq>=5&&!/완료|취소|보류|중단/.test((cur.eta||'')+' '+(cur.st||'')))out.push(['OVD:'+sheet,cur.name,cur.color,g('사이즈'),oq-iq,cur.eta||'',cur.od||'',cur.fac||'',cur.rd||'',(nt||(cur.note?'↑'+cur.note:'')).replace(/[\t\n]/g,' ').slice(0,160),g(qc)+'/'+oq].join('\t'));continue}}else rem=oq}
if(/완료|취소|보류|중단/.test((cur.eta||'')+' '+(cur.st||'')))continue;
out.push([sheet,cur.name,cur.color,g('사이즈'),rem,cur.eta||'미정',cur.od||'',cur.fac||'',cur.rd||'',(nt||(cur.note?'↑'+cur.note:'')).replace(/[\t\n]/g,' ').slice(0,160),g(qc)].join('\t'))}};
for(const [g,s] of [['1505270215','26FW'],['108623754','26SS'],['643605363','25FW'],['665766026','25FW']]){window.__prog=s;await run(LOV,g,s,false)}
window.__prog='LES';await run(LES,'0','LES',true);
window.__INB='sheet\tname\tcolor\tsize\tqty\teta\torderdate\tfactory\tround\tnote\tiq\n'+out.join('\n');
window.__RSV='name\trsv\n'+rsv.join('\n');window.__prog='done '+out.length+' '+rsv.length}catch(e){window.__prog='err '+e}})();'started'
