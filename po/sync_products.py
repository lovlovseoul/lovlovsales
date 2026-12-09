# 상품 등록 현황(products.html)에 예발 점검 때 확인한 채널 등록을 합침 (12/10 국주: 예발 관리하며 플랫폼 볼 때 등록 확인되면 이 탭도 같이 업데이트)
# 사용: python3 po/sync_products.py po/ids.json products.html "YYYY-MM-DD HH:MM"
#   ids.json 에 있는데 products.html DATA 에 없는 채널 상품번호를 그 상품 칸에 추가 (상품이 없으면 새 상품으로)
#   ids.json 은 예발 스캔(build_po.py 의 NEW_IDS)·수동 추가로 늘어남 — 판매중지로 내려간 상품은 지우지 않음(공개 페이지 재수집 때 정리)
import json, re, sys
IDS, HTML, ASOF = sys.argv[1:4]
ids = json.load(open(IDS, encoding='utf-8'))['ids']
s = open(HTML, encoding='utf-8').read()
i = s.find('DATA='); j = s.find('\n', i)
D = json.loads(s[i + 5:j].rstrip().rstrip(';'))
key = lambda n: re.sub(r'\s+', '', n or '')
byk = {p['k']: p for p in D['P']}
have = {}
for p in D['P']:
    for c, L in p['ch'].items():
        for x in L: have.setdefault(c, set()).add(str(x['i']))
add = []
for c, L in ids.items():
    for pid, nm, col in L:
        pid = str(pid)
        if pid in have.get(c, set()) or not nm or nm.startswith('('): continue
        p = byk.get(key(nm))
        if not p:
            p = {'k': key(nm), 'name': nm, 'en': '', 'ch': {}}
            D['P'].append(p); byk[p['k']] = p
        colx = '' if re.search(r'colou?r|col\)|\d', col or '', re.I) else (col or '')
        p['ch'].setdefault(c, []).append({'n': nm + ('_' + col if col else ''), 'c': colx, 'p': '', 'd': '', 'so': False, 'i': pid, 'x': []})
        have.setdefault(c, set()).add(pid); add.append((c, nm, col))
s = s[:i + 5] + json.dumps(D, ensure_ascii=False) + ';' + s[j:]
s = re.sub(r"const ASOF='[^']*';", "const ASOF='" + ASOF[:10] + "';", s, count=1)
open(HTML, 'w', encoding='utf-8').write(s)
print('ADDED', len(add)); [print(' ', *a) for a in add]
print('PRODUCTS', len(D['P']))
