# 지그재그 직진배송 재고·판매 → zzd.json (12/21 국주: "현재고 검색에 직진배송 재고현황·소진, 판매 데이터에 직진만 따로")
# 쓰는 법
#   python3 stk/zzd_build.py zzd.json --scan zz_scan.txt [--stock stock.json]   # 파트너센터 스캔(po/zzd_scan.js 결과): 재고·입고 통째로 바꾸고 주문은 합침
#   python3 stk/zzd_build.py zzd.json --xlsx zzd.xlsx  [--stock stock.json]     # 매일 받는 직진배송 주문내역 엑셀: 주문만 합침 (같은 상품주문번호면 새 값으로)
#   [--retday YYYY-MM-DD]  이번에 새로 반품완료(R)가 된 줄의 확인일 → RD 에 적음 (12/31 도윤·국주: 12/30분부터 직진 반품은 반품완료 확인일 기준)
# 판매 규칙 = 판매 대시보드와 같음: 취소·환불·미입금취소 빼고, 반품은 안 뺌(반품 미차감), 교환후 줄은 원래 주문과 겹쳐서 뺌, [체험단] 뺌.
# 금액 = 상품주문액 − 쿠폰 할인 (마일리지 안 뺌). 1+1·2PACK 은 수량 ×2. 상품명은 판매 대시보드와 같은 정리 규칙.
# 구매자 이름·주문번호는 저장 안 함 (주문 수는 주문번호 해시로만 셈).
# 12/30(24) 도윤: 새 줄 키는 상품주문번호 대신 확인용 코드(상품주문번호 sha256 앞 8자리). 예전 줄(상품주문번호 키)은 그대로 두고, 같은 줄이 다시 들어오면 그 키에 덮어씀.
# 주문 ~ 시각(ordTo) = 판매로 남은 줄 중 가장 늦은 주문 (취소 줄은 안 셈).
# 12/31(31) 도윤: RET 는 '반품완료'만(반품수거중·수거완료는 아직 반품 아님). RD = {줄 키: 반품완료 확인일} — 다시 써도 지우지 않음. RD 없으면 반품일 = 주문일(12/29분까지 기준).
import sys, re, json, hashlib, collections, datetime

NAME_MAP = {'버튼 져지 롱 스커트': '버튼 저지 롱 스커트', '허니 카멜 러버시블 무스탕&플러피 퍼 백 세트': '허니 카멜 리버시블 무스탕&플러피 퍼 백 세트', '스노우 블룸 집업': '스노우블룸 집업',
            '헤리티지 워크 자켓': '헤리티지 워크자켓', '마이 웜 베스트_(리버시블)': '마이 웜 베스트', '멜팅스커트': '멜팅 스커트', '오웬 울 하프코트': '오웬 울 하프 코트', '컷 아웃 플로우 티': '컷아웃 플로우 티',
            '하프 넥 리버시블 무스탕': '하프넥 리버시블 무스탕'}
# 판매 이름 → 현재고(이지어드민) 이름이 다른 것
STOCK_ALIAS = {'프렌치 러플 블라우': '프렌치 러플 블라우스', '슬림 코듀로이 커브드 팬츠': '슬림코드 커브드 팬츠', '마이 애티튜드 브이 가디건': '마이 애티튜드 브이넥 가디건', '빅 카라 부클 퍼 자켓': '빅 카라 부클 퍼 자켓_2COLOR'}
CANCEL = {'취소완료', '환불완료', '구매확정 후 취소완료'}
RET = {'반품완료'}
KO = {'멜란지 그레이': 'MELANGE GREY', '블랙': 'BLACK', '아이보리': 'IVORY', '그레이': 'GREY', '베이지': 'BEIGE'}


def args():
    a = sys.argv[1:]
    o = {'out': a[0], 'scan': None, 'xlsx': None, 'stock': 'stock.json', 'retday': None}
    for i, x in enumerate(a):
        if x in ('--scan', '--xlsx', '--stock', '--retday'): o[x[2:]] = a[i + 1]
    return o


O = args()
try: ST = json.load(open(O['stock'], encoding='utf8'))['P']
except Exception: ST = {}
EN = {p['en'].upper(): k for k, p in ST.items() if p.get('en') and p.get('b') == '로브로브'}


def clean(nm):
    s = re.sub(r'^\(\d+\)', '', str(nm).strip())
    s = re.sub(r'\s+', ' ', re.sub(r'\[.*?\]', '', s)).strip()
    s = re.sub(r'\s*\(\d+\)\s*$', '', s)                     # 입고 현황 상품명 뒤 (상품번호)
    s = re.sub(r'^[^\w(]+', '', s).strip()                     # 🍯·🧸 같은 앞 이모지
    if s in NAME_MAP: return NAME_MAP[s]
    if '_' in s: s = s.split('_')[0].strip()
    s = re.sub(r'\s*\(\d\s*COL(OR)?\)$', '', s, flags=re.I); s = re.sub(r'(?<=\S)\((?=S/S)', ' (', s)
    s = NAME_MAP.get(s, s); return EN.get(s.upper(), s)


def stock_name(n):
    n = STOCK_ALIAS.get(n, n)
    return n


def nc(c):
    c = re.sub(r'_FREE$', '', str(c or '').strip(), flags=re.I); c = re.sub(r'\s+', ' ', c).upper()
    c = c.replace('MELAGE', 'MELANGE').replace('MEALNGE', 'MELANGE').replace('MILY BEIGE', 'MILKY BEIGE').replace('SKY BLUE', 'SKYBLUE')
    return KO.get(c, c) or '(미분류)'


def nsz(s):
    s = str(s or '').strip().upper()
    return 'FREE' if s in ('', 'F', 'ONE SIZE', 'ONESIZE', 'NONE') else s


def opt(op, nm):
    """'IVORY / FREE' 또는 '색상: IVORY / 사이즈: FREE' → (컬러, 사이즈)"""
    op = str(op or '')
    m = re.search(r'색상:\s*([^/]*)', op)
    if m:
        c = m.group(1).strip(); m2 = re.search(r'사이즈:\s*(.*)$', op); s = m2.group(1).strip() if m2 else ''
    else:
        p = [x.strip() for x in op.split('/')]; c = p[0] if p else ''; s = p[1] if len(p) > 1 else ''
    if '허니 카멜' in nm:
        u = s.upper()
        s = '무스탕 단품' if u.startswith('MUSTANG') else '가방 단품' if u.startswith('BAG') else s
    return nc(c), nsz(s)


mult = lambda nm: 2 if ('1+1' in nm or '2PACK' in nm.upper()) else 1
num = lambda x: int(round(float(str(x).replace(',', '').replace('원', '') or 0))) if str(x).strip() not in ('', '-', 'None') else 0
hid = lambda s: hashlib.sha1(str(s).encode()).hexdigest()[:10]
ck = lambda s: hashlib.sha256(str(s).encode()).hexdigest()[:8]     # 확인용 코드


def ymd(t):
    d = re.sub(r'\D', '', str(t))
    return f'{d[:4]}-{d[4:6]}-{d[6:8]}', (f'{d[8:10]}:{d[10:12]}' if len(d) >= 12 else '')


def line(pid, ono, t, ost, ex, cl, nm, op, q, amt, cp):
    """주문 한 줄 → [날짜, 시각, 주문해시, 판매명, 컬러, 사이즈, 수량, 금액, 상태]  상태: ''=판매 / R=반품 / X=취소(뺌) / E=교환후(뺌) / T=체험단(뺌)"""
    d, hm = ymd(t)
    c, s = opt(op, nm)
    st = 'X' if (ost == '미입금취소' or cl in CANCEL) else 'E' if ex == '교환후' else 'T' if '체험단' in nm else 'R' if cl in RET else ''
    return str(pid), [d, hm, hid(ono), clean(nm), c, s, num(q) * mult(nm), num(amt) - num(cp), st]


def from_scan(fn):
    L = open(fn, encoding='utf8').read().split('\n')
    sec, cur = {}, None
    for l in L:
        if l.startswith('##'):
            cur = l[2:].split()[0]; sec[cur] = {'meta': l[2:].split(None, 1)[1] if ' ' in l[2:] else '', 'rows': []}; continue
        if cur and l.strip(): sec[cur]['rows'].append(l.split('\t'))
    return sec


old = {}
try: old = json.load(open(O['out'], encoding='utf8'))
except Exception: pass
LINES = dict(old.get('L', {}))
RD = dict(old.get('RD', {}))
def put(k, v):
    kk = k if k in LINES else ck(k)
    was = LINES.get(kk, [None] * 9)[8]
    LINES[kk] = v
    if v[8] == 'R' and was != 'R' and O['retday'] and kk not in RD: RD[kk] = O['retday']
    if v[8] != 'R': RD.pop(kk, None)
INS = dict(old.get('IN', {}))
SKU = old.get('sku', [])
asof = old.get('asof', '')
ordTo = old.get('ordTo', '')

if O['scan']:
    sec = from_scan(O['scan'])
    asof = (sec.get('ZST') or {}).get('meta', '').strip() or asof
    # 주문
    if 'ZORD' in sec:
        H = sec['ZORD']['rows'][0]; ix = {h: i for i, h in enumerate(H)}
        for r in sec['ZORD']['rows'][1:]:
            g = lambda h: r[ix[h]] if ix.get(h) is not None and ix[h] < len(r) else ''
            k, v = line(g('상품주문번호'), g('주문번호'), g('주문일시'), g('주문상태'), g('교환구분'), g('클레임상태'), g('상품명'), g('옵션정보'), g('수량'), g('상품주문액'), g('쿠폰할인'))
            put(k, v)
    # 입고 (정상수량, 입고 완료만) — 전표+옵션별로 쌓아 둠 (스캔은 최근 기간만 읽어도 됨)
    if 'ZIN' in sec:
        H = sec['ZIN']['rows'][0]; ix = {h: i for i, h in enumerate(H)}
        for r in sec['ZIN']['rows'][1:]:
            g = lambda h: r[ix[h]] if ix.get(h) is not None and ix[h] < len(r) else ''
            k = (g('입고전표') or g('패키지 번호')) + '|' + (g('옵션번호') or g('SKU 번호'))
            if g('입고 상태') != '입고 완료': INS.pop(k, None); continue
            dd = g('입고완료일'); dd = ('20' + dd.replace('.', '-')) if re.match(r'\d\d\.\d\d\.\d\d', dd) else ''
            INS[k] = [num(g('정상수량')) or num(g('실 입고 수량')), dd]
    INQ = collections.defaultdict(lambda: [0, 0, ''])
    for k, (q, dd) in INS.items():
        o = k.split('|')[1]; INQ[o][0] += q; INQ[o][1] += 1
        if dd > INQ[o][2]: INQ[o][2] = dd
    # 재고
    if 'ZST' in sec:
        H = sec['ZST']['rows'][0]; ix = {h: i for i, h in enumerate(H)}; SKU = []
        for r in sec['ZST']['rows'][1:]:
            g = lambda h: r[ix[h]] if ix.get(h) is not None and ix[h] < len(r) else ''
            nm = clean(g('상품명')); c, s = opt(g('옵션정보'), g('상품명'))
            av_t = g('판매 가능 수량'); m = re.match(r'(-?\d+)(?:\s*총 수량\s*(\d+))?', av_t.replace(',', ''))
            av = int(m.group(1)) if m else 0; tot = int(m.group(2)) if m and m.group(2) else av
            stt = g('재고상태'); k = g('옵션번호')
            li = g('최근 입고일'); li = ('20' + li.replace('.', '-')) if re.match(r'\d\d\.\d\d\.\d\d', li) else ''
            iq = INQ.get(k, [0, 0, ''])
            SKU.append({'k': k, 'n': nm, 'sn': stock_name(nm), 'c': c, 's': s, 'st': re.sub(r'\s*\(.*\)$', '', stt), 'sd': (re.search(r'\((\d{4}\.\d\d\.\d\d)\)', stt) or [None, ''])[1].replace('.', '-'),
                        'av': av, 'tot': tot, 't7': num(g('최근 7일 판매 수량')), 'cart': num(g('장바구니 담은 고객수')), 'li': li or iq[2], 'rec': num(g('입고 권장 수량')),
                        'wt': 0 if g('입고 대기중 전표') in ('', '-') else num(re.sub(r'\D', '', g('입고 대기중 전표')) or 0), 'tr': num(g('체험단용 재고')), 'ad': num(g('광고 전용 재고')), 'bad': num(g('불량 재고 수량')),
                        'os': g('옵션 판매 상태'), 'inQ': iq[0], 'inN': iq[1]})

if O['xlsx']:
    import openpyxl, warnings; warnings.filterwarnings('ignore')
    ws = openpyxl.load_workbook(O['xlsx'], data_only=True).worksheets[0]      # read_only 로 열면 1행만 읽히는 파일이라 그냥 엶
    R = [list(r) for r in ws.iter_rows(values_only=True)]
    H = [str(x or '').replace(' (원)', '').strip() for x in R[0]]; ix = {h: i for i, h in enumerate(H)}
    for r in R[1:]:
        g = lambda h: r[ix[h]] if ix.get(h) is not None and ix[h] < len(r) and r[ix[h]] is not None else ''
        if not g('상품주문번호'): continue
        k, v = line(g('상품주문번호'), g('주문번호'), g('주문일시'), g('주문상태'), g('교환구분'), g('클레임상태'), g('상품명'), g('옵션정보'), g('수량'), g('상품주문액'), g('쿠폰 할인 금액'))
        put(k, v)

# 날짜별 (판매 대시보드 모양: amt·qty·orders·top·cn)
DAYS = {}
agg = collections.defaultdict(lambda: {'amt': 0, 'qty': 0, 'o': set(), 'top': collections.defaultdict(lambda: [0, 0]), 'cn': [0, 0], 'rt': [0, 0]})
for k, v in LINES.items():
    d, hm, oh, nm, c, s, q, a, st = v
    x = agg[d]
    if st == 'X': x['cn'][0] += 1; x['cn'][1] += a; continue
    if st in ('E', 'T'): continue
    x['amt'] += a; x['qty'] += q; x['o'].add(oh); x['top'][nm][0] += q; x['top'][nm][1] += a
    if st == 'R': x['rt'][0] += q; x['rt'][1] += a
for d in sorted(agg):
    x = agg[d]
    top = sorted(({'name': n, 'qty': v[0], 'amt': v[1]} for n, v in x['top'].items()), key=lambda t: (-t['amt'], -t['qty']))
    DAYS[d] = {'amt': x['amt'], 'qty': x['qty'], 'orders': len(x['o']), 'top': top, 'cn': x['cn'] if x['cn'][0] else None, 'rt': x['rt'] if x['rt'][0] else None}
if LINES: ordTo = max((v[0] + ' ' + v[1] for v in LINES.values() if v[8] != 'X'), default=ordTo)

# 옵션별 누적 판매·반품 (재고 줄에 붙임)
SOLD = collections.defaultdict(lambda: [0, 0, 0])   # 판매수량(반품 포함), 반품수량, 최근 7일 판매
end = max(DAYS) if DAYS else ''
d7 = (datetime.date.fromisoformat(end) - datetime.timedelta(days=6)).isoformat() if end else ''
for v in LINES.values():
    d, hm, oh, nm, c, s, q, a, st = v
    if st in ('X', 'E', 'T'): continue
    k = (stock_name(nm), c, s); SOLD[k][0] += q
    if st == 'R': SOLD[k][1] += q
    if d >= d7: SOLD[k][2] += q
# 같은 상품·컬러·사이즈가 SKU 여러 개(예전 상품번호 등)로 있으면 한 옵션으로 합침 — 판매는 옵션 단위라 한 번만
OPT = {}
RANK = {'충분': 0, '품절 임박': 1, '장기재고': 2, '품절': 3, '미입고품절': 4}
for x in SKU:
    k = (x['sn'], x['c'], x['s'])
    g = OPT.setdefault(k, {'n': x['n'], 'sn': x['sn'], 'c': x['c'], 's': x['s'], 'av': 0, 'tot': 0, 'inQ': 0, 'inN': 0, 't7': 0, 'cart': 0, 'li': '', 'rec': 0, 'wt': 0, 'tr': 0, 'ad': 0, 'bad': 0, 'st': x['st'], 'sd': x['sd'], 'os': x['os'], 'ks': []})
    for f in ('av', 'tot', 'inQ', 'inN', 't7', 'cart', 'rec', 'wt', 'tr', 'ad', 'bad'): g[f] += x[f]
    g['li'] = max(g['li'], x['li']); g['ks'].append(x['k'])
    if RANK.get(x['st'], 5) < RANK.get(g['st'], 5): g['st'], g['sd'], g['os'] = x['st'], x['sd'], x['os']
for k, g in OPT.items():
    so = SOLD.get(k, [0, 0, 0]); g['sold'], g['ret'], g['s7'] = so
for k, so in SOLD.items():                       # 팔렸는데 재고 목록에 없는 옵션 (상품 내림 등)
    if k not in OPT: OPT[k] = {'n': k[0], 'sn': k[0], 'c': k[1], 's': k[2], 'av': 0, 'tot': 0, 'inQ': 0, 'inN': 0, 't7': 0, 'cart': 0, 'li': '', 'rec': 0, 'wt': 0, 'tr': 0, 'ad': 0, 'bad': 0, 'st': '목록에 없음', 'sd': '', 'os': '', 'ks': [], 'sold': so[0], 'ret': so[1], 's7': so[2]}
OPTL = sorted((g for g in OPT.values() if g['inQ'] or g['tot'] or g['sold']), key=lambda g: (g['sn'], g['c'], g['s']))

out = {'v': 1, 'asof': asof, 'ordTo': ordTo, 'from': min(DAYS) if DAYS else '', 'note': '지그재그 직진배송(지그재그 물류센터) — 재고는 파트너센터 직진배송>재고, 판매는 직진배송 주문 (취소 차감 · 반품 미차감)',
       'days': DAYS, 'opt': OPTL, 'sku': SKU, 'IN': INS, 'L': LINES, 'RD': RD}
json.dump(out, open(O['out'], 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
tot = sum(v['amt'] for v in DAYS.values())
print(f"zzd.json · 재고 {asof} · 주문 ~{ordTo} · 주문줄 {len(LINES)} · 날짜 {len(DAYS)} · 판매 ₩{tot:,} · SKU {len(SKU)} → 옵션 {len(OPTL)} (재고 있는 {sum(1 for x in OPTL if x['tot']>0)}개, 남은 {sum(x['tot'] for x in OPTL)}장, 입고 {sum(x['inQ'] for x in OPTL)}장, 판매 {sum(x['sold'] for x in OPTL)}장)")
um = sorted({x['sn'] for x in OPTL if (x['tot'] > 0 or x['sold']) and ST and x['sn'] not in ST})
if um: print('현재고(이지어드민)에 없는 이름:', ', '.join(um))
