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
# 12/10: 행사 소구 문구([30%쿠폰]·[직잭팟 특가]·[BEST]·[12/16 예약배송] 등)는 상품명에서 뺀다. [n차 리오더]·[OO PICK]·[컬러추가]·[단독]·[직진] 등 실제 상품명 문구는 유지
PROMO = re.compile(r'\s*[\[(【]([^\])】]*(쿠폰|특가|잭팟|%|BEST|베스트|예약\s*배송|예약\s*발송|순차\s*발송|세일|SALE|할인|타임\s*딜|무료\s*배송|적립)[^\])】]*)[\])】]\s*', re.I)
promo = lambda n: re.sub(r'\s+', ' ', PROMO.sub(' ', n or '')).strip()
byk = {p['k']: p for p in D['P']}
have = {}
for p in D['P']:
    for c, L in p['ch'].items():
        for x in L: have.setdefault(c, set()).add(str(x['i']))
fixed = 0
for p in D['P']:
    for L in p['ch'].values():
        for x in L:
            y = promo(x['n'])
            if y != x['n']: x['n'] = y; fixed += 1
add = []
for c, L in ids.items():
    for pid, nm, col in L:
        pid = str(pid)
        if pid in have.get(c, set()) or pid in D.get('gone', {}).get(c, {}) or not nm or nm.startswith('('): continue  # gone = 공개 목록에서 빠져 뺀 것 (sync_listing.py)
        p = byk.get(key(nm))
        if not p:
            p = {'k': key(nm), 'name': nm, 'en': '', 'ch': {}}
            D['P'].append(p); byk[p['k']] = p
        colx = '' if re.search(r'colou?r|col\)|\d', col or '', re.I) else (col or '')
        p['ch'].setdefault(c, []).append({'n': promo(nm) + ('_' + col if col else ''), 'c': colx, 'p': '', 'd': '', 'so': False, 'i': pid, 'x': []})
        have.setdefault(c, set()).add(pid); add.append((c, nm, col))
s = s[:i + 5] + json.dumps(D, ensure_ascii=False) + ';' + s[j:]
s = re.sub(r"const ASOF='[^']*';", "const ASOF='" + ASOF[:16] + "';", s, count=1)  # 12/10: 시간까지 표기
open(HTML, 'w', encoding='utf-8').write(s)
print('PROMO_STRIPPED', fixed); print('ADDED', len(add)); [print(' ', *a) for a in add]
print('PRODUCTS', len(D['P']))
