# 가격 비교(최저가) 데이터 만들기 — 12/15 국주: 단독전 기간 다른 플랫폼이 더 싸면 플랫폼 MD한테 걸리기 전에 미리 보고 고치려고
# 사용: python3 po/build_price.py po/ids.json <price_scan 결과 폴더(채널.txt)> prod.json index.html price.json price_hist.json(없으면 새로) "YYYY-MM-DD HH:MM"
#   채널.txt = price_scan.js 의 window.__pr 그대로 (줄바꿈 대신 ⏎ 여도 됨)
# 비교 가격 = 쿠폰가(상품 페이지에 보이는 쿠폰 적용가) 있으면 그것, 없으면 판매가. 같은 상품명 여러 컬러면 그 채널에서 제일 싼 값
# 레세터는 무신사 한 곳이라 비교 대상 아님 (prod.json 브랜드 기준으로 뺌)
import json, sys, os, re, datetime as dt
IDS, RD, PRODJ, IDX, OUT, HIST, NOW = sys.argv[1:8]
CH = ['wconcept', '29cm', 'musinsa', 'zigzag', 'lotteon', 'ssf', 'queenit', 'own']
LBL = {'wconcept': 'W컨셉', '29cm': '29CM', 'musinsa': '무신사', 'zigzag': '지그재그', 'lotteon': '롯데온', 'ssf': 'SSF', 'queenit': '퀸잇', 'own': '자사몰'}
ids = json.load(open(IDS, encoding='utf-8'))
prod = json.load(open(PRODJ, encoding='utf-8'))['P']
h = open(IDX, encoding='utf-8').read()
m = re.search(r'(?:var|const|let)\s+PROMO\s*=\s*', h); PR = json.JSONDecoder().raw_decode(h[m.end():])[0]
PR = PR['P'] if isinstance(PR, dict) else PR
TODAY = NOW[:10]
meta, rows = {}, {}
for c in CH:
    f = os.path.join(RD, c + '.txt')
    if not os.path.exists(f): continue
    s = open(f, encoding='utf-8').read().strip().replace('⏎', '\n')
    L = s.split('\n'); hd = json.loads(L[0])
    if hd.get('ids') != ids.get('asof'): print('주의', c, 'ids 버전 다름', hd.get('ids'), ids.get('asof'))
    meta[c] = {'at': hd['at'], 'n': hd['n'], 'ok': hd['ok'], 'fail': len(hd.get('fail', []))}
    lst = ids['ids'][c]
    for ln in L[1:]:
        p = ln.split(',')
        if len(p) < 3 or not p[0].isdigit(): continue
        k = int(p[0])
        if k >= len(lst): continue
        pid, nm, col = str(lst[k][0]), lst[k][1], lst[k][2]
        o = int(p[1]) if p[1] else None; sp = int(p[2]) if p[2] else None; cp = int(p[3]) if len(p) > 3 and p[3] else None
        img = p[4] if len(p) > 4 else ''
        if img and c == 'wconcept' and '/' not in img: img = 'https://product-image.wconcept.co.kr/productimg/image/img2/%s/%s_%s.jpg' % (pid[-2:], pid, img)
        elif img and not img.startswith('http'): img = 'https://' + img
        rows.setdefault(nm, []).append((c, pid, col, o, sp, cp, img))
# 지금·곧 단독전 (로브로브, 최저가 조건 = typ excl)
excl = [p for p in PR if p.get('typ') == 'excl' and (p.get('br') or '로브로브') == '로브로브' and p.get('a') and p.get('b')]
d7 = (dt.date.fromisoformat(TODAY) + dt.timedelta(7)).isoformat()
run = [{'ch': p['ch'], 'a': p['a'], 'b': p['b'], 'nm': p.get('t') or p.get('name') or '', 'id': p.get('id')} for p in excl if p['a'] <= TODAY <= p['b']]
soon = [{'ch': p['ch'], 'a': p['a'], 'b': p['b'], 'nm': p.get('t') or p.get('name') or '', 'id': p.get('id')} for p in excl if TODAY < p['a'] <= d7]
out = []
for nm, R in rows.items():
    pr = prod.get(nm) or {}
    if pr.get('b') == '레세터': continue
    best = {}
    for (c, pid, col, o, sp, cp, img) in R:
        eff = cp or sp
        if not eff: continue
        cur = best.get(c)
        if not cur or eff < cur['e']: best[c] = {'e': eff, 's': sp, 'cp': cp, 'o': o, 'id': pid, 'col': col}
        if cur: best[c]['n'] = cur.get('n', 1) + 1
    if not best: continue
    o = max([v['o'] or 0 for v in best.values()]) or None
    img = next((r[6] for r in R if r[0] == 'wconcept' and r[6]), '') or next((r[6] for r in R if r[6]), '')
    srt = sorted(best.items(), key=lambda kv: kv[1]['e'])
    lowc, low = srt[0][0], srt[0][1]['e']
    sec = srt[1][1]['e'] if len(srt) > 1 else None
    ties = [c for c, v in srt if v['e'] == low]
    out.append({'n': nm, 'b': pr.get('b') or '로브로브', 'img': img, 'o': o, 'q7': pr.get('q7', 0), 'a7': pr.get('a7', 0), 'a30': pr.get('a30', 0),
                'c': {LBL[c]: [v['s'], v['cp'], v['id'], v.get('n', 1)] for c, v in best.items()},
                'low': LBL[lowc], 'lp': low, 'tie': [LBL[c] for c in ties] if len(ties) > 1 else [], 'gap': (sec - low) if sec else None})
out.sort(key=lambda x: (-(x['a7'] or 0), -(x['a30'] or 0), x['n']))
J = {'v': 1, 'asof': NOW, 'note': '비교 가격 = 상품 페이지에 보이는 쿠폰 적용가(없으면 판매가). 카드·페이 즉시할인·첫구매·적립금 제외. 자사몰·SSF·퀸잇은 쿠폰가를 못 읽어 판매가 기준',
     'ch': {LBL[c]: v for c, v in meta.items()}, 'run': run, 'soon': soon, 'P': out}
json.dump(J, open(OUT, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
# 이력: 날짜별(그날 마지막 스캔) 상품·채널 비교가 — 최근 60일
try: H = json.load(open(HIST, encoding='utf-8'))
except Exception: H = {'v': 1, 'd': [], 'P': {}}
if TODAY not in H['d']: H['d'].append(TODAY)
H['d'] = sorted(H['d'])[-60:]; di = H['d'].index(TODAY)
for x in out:
    e = H['P'].setdefault(x['n'], {})
    for c, v in x['c'].items():
        arr = e.setdefault(c, [])
        while len(arr) < len(H['d']): arr.append(None)
        arr[di] = v[1] or v[0]
for nm, e in H['P'].items():
    for c, arr in e.items():
        while len(arr) < len(H['d']): arr.append(None)
        del arr[:len(arr) - len(H['d'])]
json.dump(H, open(HIST, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print('상품', len(out), '채널', {LBL[c]: '%d/%d' % (v['ok'], v['n']) for c, v in meta.items()}, '진행 단독전', [(r['ch'], r['nm']) for r in run], '곧', [(r['ch'], r['a']) for r in soon])
