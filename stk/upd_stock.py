# 사용: python3 stk/upd_stock.py <이지어드민 현재고.xls> stock.json(이전) "YYYY-MM-DD HH:MM"(파일 시각) stage.json → 그다음 refresh_inb.py 로 입고·알림 재계산
# 이지어드민 현재고 파일로 stock.json 의 재고(st/av/sj/w)만 갈아끼움. 판매속도·옵션비중은 기존 값 유지.
# 미송(sj) = 송장만 (11/30 국주: 접수 제외). av = 정상재고 - 송장
import sys, json, re, pandas as pd
sys.path.insert(0,'stk'); import inb_lib as L
SRC, PREV, ASOF, OUT = sys.argv[1:5]
J=json.load(open(PREV,encoding='utf-8')); P=J['P']
ix=L.name_index(P, J.get('NA',{}))
d=pd.read_html(SRC,header=0)[0]
for c in ['정상재고','송장','접수','입고대기']: d[c]=pd.to_numeric(d[c],errors='coerce').fillna(0).astype(int)
def parse_opt(o):
    o=str(o).strip()
    if o in('nan',''): return ('','FREE')
    o=o.strip('[]'); i=o.rfind('-')
    if i<0: return (o.strip(),'FREE')
    return (o[:i].strip(),o[i+1:].strip() or 'FREE')
seen=set(); new_opt=[]; unk=[]
agg={}
for _,r in d.iterrows():
    ko=ix.get(L.A(r['상품명']))
    st,sj,w=int(r['정상재고']),int(r['송장']),int(r['입고대기'])
    if not ko:
        if st>0 or sj>0: unk.append((r['상품명'],r['옵션'],st,sj))
        continue
    c,s=parse_opt(r['옵션']); k=(ko,L.A(c),L.ns(s))
    a=agg.setdefault(k,{'c':c,'s':s,'st':0,'sj':0,'w':0}); a['st']+=st; a['sj']+=sj; a['w']+=w
for ko,p in P.items():
    for x in p['o']:
        k=(ko,L.A(x['c']),L.ns(x['s']))
        a=agg.get(k)
        if a: x['st'],x['sj'],x['w']=a['st'],a['sj'],a['w']; seen.add(k)
        else: x['st'],x['sj'],x['w']=0,0,0
        x['av']=max(x['st'],0)-x['sj']
        x.pop('cut',None)   # 새 스냅샷 → 이전 '이후 판매 차감' 초기화 (adj_stock.py 다시 돌릴 것)
for k,a in agg.items():
    if k in seen: continue
    if a['st']>0 or a['sj']>0:
        P[k[0]]['o'].append({'c':a['c'],'s':a['s'],'st':a['st'],'av':max(a['st'],0)-a['sj'],'sj':a['sj'],'w':a['w'],'sh':0}); new_opt.append((k[0],a['c'],a['s'],a['st'],a['sj']))
J['asof']=ASOF
for k in ('cutQty','cutFrom','cutTo'): J.pop(k,None)
json.dump(J,open(OUT,'w',encoding='utf-8'),ensure_ascii=False,separators=(',',':'))
print('new options',new_opt)
print('unmapped with stock',len(unk))
for u in sorted(unk,key=lambda u:-u[2])[:40]: print('  ',u)
tot=sum(x['st'] for p in P.values() for x in p['o'] if x['st']>0); sjt=sum(x['sj'] for p in P.values() for x in p['o'])
print('total st',tot,'sj',sjt,'mis opts',sum(1 for p in P.values() for x in p['o'] if x['av']<0 and x['sj']>0))
