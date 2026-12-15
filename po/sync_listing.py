# 상품 등록 현황(products.html)을 채널 공개 목록과 대조해 정리 (12/10 국주: 매일 가벼운 대조 + 주 1회 전체)
# 사용: python3 po/sync_listing.py <res_dir> products.html po/ids.json "YYYY-MM-DD HH:MM"
#   res_dir 안의 res_*.json 중 "miss"(ids.json엔 있는데 공개 목록에 없는 번호)가 있는 채널만 대조 — 스캔 JS가 페이지 안에서 ids.json과 비교해 둠
#     "new":[[상품번호, 상품명]] = 목록에 새로 보인 번호, "listed" = 이번 목록 수
#   - 매일(예발 스캔에 포함): W컨셉(wc_new.js → res_wconcept_list.json) · 29CM · 무신사 · SSF · 자사몰
#   - 주 1회(월 17:30 예약 작업): 지그재그(zz_list.js) · 롯데온(lo_list.js) · 퀸잇(qi_list.js) → res_<ch>_list.json
# 하는 일
#   1) 목록에 있는데 탭에 없는 상품번호 → 그 상품 칸에 추가 (상품명으로 묶음, 없으면 새 상품) + ids.json 에도 추가
#   2) 탭에 있는데 목록에 없는 상품번호 → 탭에서 뺌 (판매중지·미노출) + ids.json 에서도 뺌 + DATA.gone 에 기록
#      안전장치: 목록 수가 기존 95% 미만이거나 한 번에 max(6, 3%)개 넘게 빠지면 수집 실패로 보고 빼지 않음(보류 로그)
#   3) 새 등록명은 행사 소구 문구([30%쿠폰]·특가·BEST·예약배송 등) 제거해서 넣음
#   4) 채널 칸이 하나도 안 남은 상품은 목록에서 뺌
import json, re, sys, os, glob
RD, HTML, IDS, T = sys.argv[1:5]
T = T[:16]
s = open(HTML, encoding='utf-8').read()
i = s.find('DATA='); j = s.find('\n', i)
D = json.loads(s[i + 5:j].rstrip().rstrip(';'))
IJ = json.load(open(IDS, encoding='utf-8'))
ids = IJ['ids']
key = lambda n: re.sub(r'\s+', '', n or '').upper()
PROMO = re.compile(r'\s*[\[(【]([^\])】]*(쿠폰|특가|잭팟|%|BEST|베스트|예약\s*배송|예약\s*발송|순차\s*발송|순차\s*출고|세일|SALE|할인|타임\s*딜|무료\s*배송|적립)[^\])】]*)[\])】]\s*', re.I)
promo = lambda n: re.sub(r'\s+', ' ', PROMO.sub(' ', n or '')).strip()
def clean(n):
    n = re.sub(r'\[[^\]]*\]', '', promo(n)).strip()
    n = re.sub(r'^[^\w(]+', '', n).strip()  # 앞 이모지
    col = ''
    if '_' in n:
        b, cc = n.rsplit('_', 1); n, col = b.strip(), cc.strip()
    n = re.sub(r'\((\d+)\s*col(or)?\)', '', n, flags=re.I).strip()
    return re.sub(r'\s+', ' ', n), col
single = lambda col: '' if re.search(r'colou?r|col\b|col\)|\d', col or '', re.I) else (col or '')
gone = D.setdefault('gone', {})
chk = D.setdefault('chk', {})
byk, byen = {}, {}
for p in D['P']:
    byk[key(p['name'])] = p
    for a in p.get('al', []): byk.setdefault(key(a), p)   # 12/15: 채널마다 다른 상품명(별칭) — 이름은 재고(stock.json) 기준으로 통일, 채널 이름은 al 에
    if p.get('en'): byen[key(p['en'])] = p
idname = {c: {str(x[0]): (x[1], x[2]) for x in L} for c, L in ids.items()}
log = []
for f in sorted(glob.glob(os.path.join(RD, 'res_*.json'))):
    try: R = json.load(open(f, encoding='utf-8'))
    except Exception: continue
    if not isinstance(R, dict) or 'miss' not in R or R.get('err'): continue
    ch = {'wconcept_list': 'wconcept', 'zigzag_list': 'zigzag', 'lotteon_list': 'lotteon', 'queenit_list': 'queenit'}.get(R.get('ch'), R.get('ch'))
    if ch not in dict(D['CH']): continue
    miss = {str(x) for x in R['miss']}
    cur = {str(x['i']): (p, x) for p in D['P'] for x in p['ch'].get(ch, [])}
    nids = len(ids.get(ch, []))
    # 안전장치: 목록이 덜 긁혔을 때(백그라운드 탭 스크롤 멈춤 등) 멀쩡한 상품을 빼지 않도록
    #   목록 수가 기존의 95% 이상이고, 한 번에 빠지는 수가 max(6, 기존의 3%) 이하일 때만 뺌
    nmiss = len(miss & set(cur))
    ok = R.get('listed', 0) >= 0.95 * nids and nmiss <= max(6, int(nids * 0.03))
    add = rem = 0
    # 1) 추가
    for pid, nm in [(str(a), b or '') for a, b in R.get('new', [])]:
        gone.get(ch, {}).pop(pid, None)
        if pid in cur: continue
        base, col = clean(nm)
        kn = idname.get(ch, {}).get(pid)
        p = byk.get(key(base)) or byen.get(key(base)) or (kn and byk.get(key(kn[0])))
        if not p:
            p = {'k': re.sub(r'\s+', '', base), 'name': (kn[0] if kn and re.search('[가-힣]', kn[0] or '') else base), 'en': '', 'ch': {}}
            if re.fullmatch(r"[A-Z0-9 \-&/().,']+", base or ''): p['en'] = base
            D['P'].append(p); byk[key(p['name'])] = p
            log.append(f'  새 상품: {p["name"]} ({ch} {pid})')
        p['ch'].setdefault(ch, []).append({'n': promo(nm) or base, 'c': single(col), 'p': '', 'd': '', 'so': False, 'i': pid, 'x': []})
        if pid not in idname.setdefault(ch, {}):
            ids.setdefault(ch, []).append([pid, p['name'], col]); idname[ch][pid] = (p['name'], col)
        add += 1; log.append(f'  + {ch} {pid} {promo(nm)}')
    # 2) 빠진 것
    if ok:
        for pid in miss - set(cur):  # 탭엔 없고 ids.json에만 있던 번호
            ids[ch] = [y for y in ids.get(ch, []) if str(y[0]) != pid]; gone.setdefault(ch, {})[pid] = [T[:10], '']
        for pid, (p, x) in cur.items():
            if pid not in miss: continue
            p['ch'][ch] = [y for y in p['ch'][ch] if str(y['i']) != pid]
            if not p['ch'][ch]: del p['ch'][ch]
            gone.setdefault(ch, {})[pid] = [T[:10], x['n']]
            ids[ch] = [y for y in ids.get(ch, []) if str(y[0]) != pid]
            rem += 1; log.append(f'  - {ch} {pid} {x["n"]}')
        chk[ch] = T
    else:
        log.append(f'  ! {ch}: 목록 {R.get("listed",0)}개 / 기존 {nids}개, 빠질 것 {nmiss}개 → 수집이 덜 됐을 수 있어 빼기 보류 (확인 필요)')
    print(f'{ch}: 목록 {R.get("listed",0)} / 기존 {nids} → 추가 {add} · 뺌 {rem}' + ('' if ok else ' (빼기 보류)'))
# 4) 빈 상품 제거
emp = [p['name'] for p in D['P'] if not p['ch']]
D['P'] = [p for p in D['P'] if p['ch']]
for n in emp: log.append(f'  x 전 채널 미노출 → 목록에서 뺌: {n}')
s = s[:i + 5] + json.dumps(D, ensure_ascii=False) + ';' + s[j:]
s = re.sub(r"const ASOF='[^']*';", "const ASOF='" + T + "';", s, count=1)
open(HTML, 'w', encoding='utf-8').write(s)
IJ['ids'] = ids; IJ['asof'] = T[:10]
json.dump(IJ, open(IDS, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print('PRODUCTS', len(D['P']), '· 빈 상품 제거', len(emp))
[print(x) for x in log]
