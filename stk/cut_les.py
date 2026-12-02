# 레세터 무신사 파일에서 CUT 시각 이후 판매만 뽑기 (재고 스냅샷 이후 차감용)
# usage: python3 stk/cut_les.py DAY "HH:MM" ms_les.xls[,ms_les2.xls] out.json
import sys,re,json
sys.path.insert(0,'/home/claude/w'); from xmlread import read_xml
DAY,CUT,SRC,OUT=sys.argv[1:5]
def n(x): return int(round(float(str(x or 0).replace(',',''))))
rows=[];seen=set()
for f in SRC.split(','):
    for r in read_xml(f)[1:]:
        k=(r[1],r[10],r[8])
        if k in seen: continue
        seen.add(k); rows.append(r)
items=[]
for r in rows:
    if not r[0] or r[0][:10].replace('.','-')!=DAY or r[0][11:16]<CUT: continue
    if str(r[3])=='결제오류' or str(r[4] or '') in('취소완료','환불완료','반품완료'): continue
    nm=r[8].split('_')[0].strip()
    op=str(r[10] or ''); c,_,s=op.partition(':'); c=c.strip().upper(); s=s.strip()
    m=re.search(r'\((.*?)\)',s); s=(m.group(1) if m else s).upper()
    if s in('ONE SIZE','F',''): s='FREE'
    if c in('NONE',''): c=r[8].rsplit('_',1)[1].upper() if '_' in r[8] else '(미분류)'; s='FREE'
    items.append({'n':nm,'c':[c],'s':s,'q':n(r[12])})
json.dump({'day':DAY,'items':{'무신사':items}},open(OUT,'w'),ensure_ascii=False)
print('레세터 cut',DAY,CUT,len(items),'건',sum(i['q'] for i in items),'장')
