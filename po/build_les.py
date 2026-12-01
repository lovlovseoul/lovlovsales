# 레세터(무신사) 예약 현황을 preorder.json 의 'les' 칸에 넣음 (12/1 추가)
# 사용: python3 po/build_les.py res preorder.json "YYYY-MM-DD HH:MM"
#   res/res_musinsa_les.json (po/ms_les_scan.js 결과)가 없으면 기존 les 를 그대로 두고 경고만 출력
import json, sys, os
RES, OUT, ASOF = sys.argv[1:4]
P = json.load(open(OUT, encoding='utf-8'))
f = os.path.join(RES, 'res_musinsa_les.json')
if not os.path.exists(f):
    print('LES 스캔 결과 없음 — 기존 les 유지 (asof', (P.get('les') or {}).get('asof'), ')'); sys.exit(0)
R = json.load(open(f, encoding='utf-8'))
if R.get('err'):
    print('LES 스캔 실패:', R['err'], '— 기존 les 유지'); sys.exit(0)
hit = {h[0]: h for h in R.get('hits', [])}
fails = set(R.get('fails', []))
L = []
for pid, nm in R.get('list', []):
    name, _, col = nm.partition('_')
    col = '' if col.upper().endswith('COLOR)') else col.strip()
    e = {'id': pid, 'name': name.strip(), 'color': col}
    if pid in hit:
        e.update({'s': 'rv', 'd': hit[pid][1] or '', 't': hit[pid][2]})
    elif pid in fails:
        e.update({'s': 'unk', 't': '응답 실패'})
    else:
        e.update({'s': 'gen', 't': '예약 표시 없음'})
    L.append(e)
prev = {(x['id']): x for x in (P.get('les') or {}).get('list', [])}
chg = []
for e in L:
    p = prev.get(e['id'])
    lab = e['name'] + (' ' + e['color'] if e['color'] else '')
    if not p:
        if e['s'] == 'rv': chg.append(f"+ 레세터 {lab} 무신사 예약 {e['d'][5:]}")
    elif p.get('s') != e['s'] or p.get('d') != e.get('d') or p.get('t') != e.get('t'):
        if e['s'] == 'rv' and p.get('s') != 'rv': chg.append(f"+ 레세터 {lab} 무신사 예약 {e['d'][5:]}")
        elif e['s'] != 'rv' and p.get('s') == 'rv': chg.append(f"- 레세터 {lab} 무신사 예약 해제")
        elif e['s'] == 'rv': chg.append(f"~ 레세터 {lab} 무신사 {p.get('d','')[5:]}→{e['d'][5:]} ({e['t']})")
P['les'] = {'asof': ASOF, 'scan': f"무신사 레세터 전 상품 상세 {R.get('scanned', 0)}개" + (f" · {len(fails)}개 응답 실패" if fails else ''), 'list': L}
json.dump(P, open(OUT, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print('LES', len(L), '예약', sum(1 for e in L if e['s'] == 'rv'))
print('LES_CHANGES', len(chg)); [print(x) for x in chg]
