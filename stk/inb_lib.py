# 입고 예정(입출고 시트) 붙이기 + 재고 알림 + 출고 위험 계산 — build_stock.py / refresh_inb.py 공용 (11/27)
import re, datetime as dt
from collections import defaultdict

def A(s): return re.sub(r'[^0-9A-Z가-힣]', '', str(s).upper())
SZ = {'FREE': 'FREE', 'F': 'FREE', 'ONESIZE': 'FREE', '미분류': '?', '': 'FREE'}
def ns(s):
    s = A(s); return SZ.get(s, s)

# 시트 사이즈 → 이지어드민 사이즈 (상품별 예외)
SIZE_ALIAS = {('비건 스웨이드 퍼 후드집업', 'XL'): '1L', ('비건 스웨이드 퍼 후드집업', '3XL'): '2XL'}
# 시트 상품명 별칭 (A() 정규화 키)
NAME_ALIAS = {'WARMTOUCHRELAXJOGGERPT': '웜 터치 릴렉스 조거',
              'HONEYCAMELREVERSIBLEMUSTANGFLUFFYFURBAGSET': None}  # None → 아래에서 HONEY CAMEL REVERSIBLE MUSTANG 으로

def parse_eta(t, today):
    t = str(t)
    m = re.search(r'(20\d\d)[.\-/]\s*(\d{1,2})[.\-/]\s*(\d{1,2})', t)
    if m: return dt.date(int(m[1]), int(m[2]), int(m[3]))
    m = re.search(r'(\d{1,2})\s*[/\-]\s*(\d{1,2})', t) or re.search(r'(\d{1,2})월\s*(\d{1,2})일', t)
    if m:
        mo, d = int(m[1]), int(m[2])
        if not (1 <= mo <= 12 and 1 <= d <= 31): return None
        y = today.year + (1 if mo < today.month - 6 else 0)
        try: return dt.date(y, mo, d)
        except ValueError: return None
    return None

def parse_rsv(text, today):
    """'BLACK 12/11 · ASH GRAY 12/2' → {'BLACK':date,'ASHGRAY':date}, '' 키 = 컬러 무관"""
    out = {}
    for m in re.finditer(r'([A-Za-z][A-Za-z ./]*?)?\s*(\d{1,2})/(\d{1,2})', str(text)):
        pre = A(m[1] or '')
        pre = re.sub(r'^(1차|2차|3차)', '', pre)
        try: d = dt.date(today.year + (1 if int(m[2]) < today.month - 6 else 0), int(m[2]), int(m[3]))
        except ValueError: continue
        k = pre if pre and not re.fullmatch(r'\d*차?', pre) else ''
        if k not in out or d < out[k]: out[k] = d
    # 12/10: 사이즈만 따로 날짜 — 'BLACK 12/15 (1(L)만 12/17)' → 'BLACK@1(L)' 12/17 (앞에 나온 컬러 기준)
    t = str(text)
    for m in re.finditer(r'(\d\([A-Za-z0-9]+\)(?=\s*만?\s*\d)|(?<![A-Za-z])(?:[2-4]?X{0,2}[SML]|FREE|SHORT ?[SML]?|LONG ?[SML]?)(?=\s*만\s*\d))\s*만?\s*(\d{1,2})/(\d{1,2})', t):   # 12/11: 'L만 12/17' 같은 일반 사이즈도
        cs = re.findall(r'([A-Za-z][A-Za-z ./]*?)\s*\d{1,2}/\d{1,2}', t[:m.start()])
        if not cs: continue
        try: d = dt.date(today.year + (1 if int(m[2]) < today.month - 6 else 0), int(m[2]), int(m[3]))
        except ValueError: continue
        out[A(cs[-1]) + '@' + A(m[1])] = d
        if out.get('') == d: out.pop('')   # '만 12/17' 이 컬러 무관('')으로 잡힌 것 제거
    return out

def name_index(P, extra=None):
    ix = {}
    for ko, p in P.items():
        ix[A(p['en'])] = ko; ix[A(ko)] = ko
    for k, ko in (extra or {}).items():
        if ko in P: ix[k] = ko
    for k, v in NAME_ALIAS.items():
        if v and v in P: ix[k] = v
    hc = ix.get(A('HONEY CAMEL REVERSIBLE MUSTANG'))
    if hc: ix['HONEYCAMELREVERSIBLEMUSTANGFLUFFYFURBAGSET'] = hc
    return ix

def attach_inbound(P, rows, today, ix):
    """rows: dict(name,color,size,qty,eta,factory,round). 옵션 x['in'] 채움. 미매칭 목록 반환"""
    for p in P.values():
        for x in p['o']: x.pop('in', None)
    unmatched = []
    for r in rows:
        ko = ix.get(A(r['name'])); p = P.get(ko)
        try: q = int(float(r['qty']))
        except Exception: continue
        eta = parse_eta(r['eta'], today); stale = eta is not None and eta < today - dt.timedelta(days=3)
        rec = {'q': q, 'eta': eta.isoformat() if eta else None, 'raw': str(r['eta'])[:30], 'f': r.get('factory', ''), 'rd': r.get('round', ''), 'stale': stale}
        if r.get('orderdate'): rec['od'] = str(r['orderdate'])[:10]
        nt = (r.get('note') or '').strip()
        if nt:
            # 12/11: 시트 비고(숨은 물류 로그 포함) '12/09 물류 파샬 입고완료(130)' — 실입고량 칸이 비어 있으면 물류가 받은 수량을 빼고 남은 수량만 입고 예정으로
            # '↑' = 같은 차수 윗줄에서 물려받은 비고 → 어느 옵션 몫인지 몰라서 빼지 않고 표시만
            own = not nt.startswith('↑'); nt = nt.lstrip('↑').strip(); rec['note'] = nt[:160]
            got = sum(int(x) for x in re.findall(r'입고\s*완료[^()/]{0,12}\(\s*(\d+)\s*\)', nt))
            moved = bool(MOVED.search(nt))   # 12/11: 물류 왔다가 핫픽스·가공 공장으로 다시 나간 물량 → 아직 안 들어온 걸로 봄 (예: 하이넥 후드집업 BLACK 130)
            if moved: rec['moved'] = True
            if got and own and not moved and not str(r.get('iq') or '').strip():
                rec['got'] = got; q = q - got; rec['q'] = q
                if q <= 0: continue
        if not p: unmatched.append((r['name'], r['color'], r['size'], q, '상품없음')); continue
        ca = A(r['color']); sz = ns(r['size']) if str(r['size']).strip() else ''
        sz = SIZE_ALIAS.get((ko, sz), sz)
        # 12/10: 시트 컬러 GREY/GRAY 표기 섞임(레세터 시트 GRAY→GREY로 바뀜) → 같은 색으로 봄
        G = lambda c: c.replace('GREY', 'GRAY')
        cand = [x for x in p['o'] if G(A(x['c'])) == G(ca)]
        if not cand and ca in ('MGREY', 'GREY'): cand = [x for x in p['o'] if A(x['c']) == 'MELANGEGREY']
        hit = [x for x in cand if sz and ns(x['s']) == sz]
        if not hit and sz:
            alt = [x for x in cand if re.sub(r'^\d', '', ns(x['s'])) == sz]
            if len(alt) == 1: hit = alt
        if not hit and sz in ('', 'FREE'): hit = cand
        if not hit: unmatched.append((r['name'], r['color'], r['size'], q, '옵션없음')); continue
        # 사이즈 비어 있고 컬러에 사이즈가 여러 개면 판매 비중으로 나눠 붙임
        if len(hit) > 1:
            tot = sum(x['sh'] for x in hit) or len(hit)
            for x in hit:
                share = (x['sh'] / tot) if sum(y['sh'] for y in hit) else 1 / len(hit)
                x.setdefault('in', []).append({**rec, 'q': round(q * share)})
        else:
            hit[0].setdefault('in', []).append(rec)
    return unmatched

def _sz(v):
    v = str(v or ''); m = re.search(r'\(([^)]*)\)', v); return A(m.group(1) if m else v)

def opt_dates(t, today):
    """'옵션별 예약배송 · BLACK/1(L) 12/17, BLACK/2(XL) 12/15 이내 발송' → {('BLACK','L'):date, ...} (12/11 옵션별 예발)
    사이즈 없는 'DARK GRAY 12/4' → ('DARKGRAY',''). 옵션별 문구가 아니면 None"""
    t = str(t or '')
    if '옵션별' not in t: return None
    body = re.sub(r'^.*?옵션별[^·]*·\s*', '', t); body = re.sub(r'\s*이내.*$', '', body)
    out = {}
    for part in re.split(r',\s*', body):
        m = re.match(r'\s*(.+?)\s+(\d{1,2})/(\d{1,2})\s*$', part)
        if not m: continue
        c, _, sz = m[1].partition('/')
        try: d = dt.date(today.year + (1 if int(m[2]) < today.month - 6 else 0), int(m[2]), int(m[3]))
        except ValueError: continue
        out[(A(c).replace('GREY', 'GRAY'), _sz(sz) if sz else '')] = d
    return out

def po_items(pj):
    """preorder.json → rsv_for 용 목록 (로브로브 items + 레세터 무신사 les.list, 12/11)"""
    it = list((pj or {}).get('items') or [])
    for e in ((pj or {}).get('les') or {}).get('list') or []:
        it.append({'name': e.get('name'), 'opt': e.get('color') or '', 'ch': {'musinsa': {'s': e.get('s'), 'd': e.get('d') or '', 't': e.get('t') or ''}}})
    return it

def rsv_for(ko, color, sheet_rsv, po_items, today, size=None):
    """예약발송일: 시트 '예약발송일' 칸 + 예약발송 현황(preorder.json) 채널 중 가장 빠른 날"""
    best = None; src = []
    m = sheet_rsv.get(ko)
    if m:
        G = lambda c: c.replace('GREY', 'GRAY')
        d = (size and next((v for k, v in m.items() if '@' in k and (G(k) == G(A(color)) + '@' + A(size) or (G(k.split('@')[0]) == G(A(color)) and _sz(k.split('@')[1]) == _sz(size)))), None)) or m.get(A(color)) or m.get(A(color).replace('GRAY', 'GREY')) or m.get(A(color).replace('GREY', 'GRAY')) or m.get('')
        if d: best = d; src.append('시트')
    for it in po_items or []:
        if it.get('name') != ko: continue
        if it.get('opt') and A(it['opt']) != A(color): continue
        ds = []
        for v in it.get('ch', {}).values():
            if v.get('s') != 'rv' or not v.get('d'): continue
            od = opt_dates(v.get('t'), today)
            if od:   # 옵션별 예약: 이 옵션(컬러·사이즈) 날짜만, 목록에 없으면 이 채널에선 일반배송
                ck = A(color).replace('GREY', 'GRAY')
                d = od.get((ck, _sz(size))) if size else None
                if d is None: d = od.get((ck, ''))
                if d is None and size and not any(k[0] == ck for k in od): d = None
                if d is not None: ds.append(d)
                continue
            ds.append(dt.date.fromisoformat(v['d']))
        if ds:
            d = min(ds)
            if best is None or d < best: best = d
            src.append('채널')
    return best, src

# 12/11 판매중단·리오더 안 함 목록 = 레포 루트 stop.json 하나 (현재고 검색·홈 리오더와 같이 씀). ro=true(중단 검토)는 알림 유지
def _load_stop():
    import os, json as _j
    for f in [os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'stop.json'), 'stop.json']:
        try:
            d = _j.load(open(f, encoding='utf-8'))
            return {x['n']: {'c': x.get('c'), 'note': x.get('k', '')} for x in d.get('items', []) if not x.get('ro')}
        except Exception:
            continue
    return {}
_STOPJ = _load_stop()

def compute(P, today, sheet_rsv=None, po_items=None):
    sheet_rsv = sheet_rsv or {}
    def inq(x, until=None):
        return sum(i['q'] for i in x.get('in', []) if not i['stale'] and (until is None or (i['eta'] and i['eta'] <= until)))
    def first_eta(x):
        e = [i['eta'] for i in x.get('in', []) if i['eta'] and not i['stale']]; return min(e) if e else None
    AL = []
    for ko, p in P.items():
        stp = _STOPJ.get(ko) or p.get('stop')   # 판매중단·추가 리오더 없음 (stop.json, 국주 지정) — 재고로 못 보내는 미송(av<0)만 남기고 알림 제외
        for x in p['o']:
            if stp and x['av'] >= 0 and (not stp.get('c') or A(x['c']) in [A(c) for c in stp['c']]): continue
            rate = (p['v7'] or p['v28']) * x['sh']; cv = x['av'] / rate if rate > 0 else None
            if x['sj'] <= 0 and x['av'] < 0: continue
            if x['av'] < 0 and rate > 0: lvl = 3
            elif x['av'] < 0: continue
            elif cv is not None and cv <= 14 and rate >= 0.3: lvl = 2
            elif cv is not None and cv <= 30 and rate >= 0.3: lvl = 1
            else: continue
            incoming = inq(x); fe = first_eta(x)
            out_date = (today + dt.timedelta(days=max(cv, 0))).isoformat() if cv is not None else None
            after = round((x['av'] + incoming) / rate, 1) if rate > 0 and incoming else None
            covered = incoming > 0 and fe and (lvl == 3 or fe <= out_date) and after is not None and after > 30
            ins = sorted([[i['eta'], i['q']] for i in x.get('in', []) if not i['stale']], key=lambda a: (a[0] is None, a[0] or ''))
            stale = any(i['stale'] for i in x.get('in', []))
            # ── 출고 위험 ──
            rsv, src = rsv_for(ko, x['c'], sheet_rsv, po_items, today, x.get('s'))
            miss = max(0, -x['av']); risk = None
            if miss > 0:
                cum = 0; cover_eta = 'none'
                for e, q in ins:
                    cum += q
                    if cum >= miss: cover_eta = e; break
                if incoming == 0:
                    risk = ['위험', '들어올 물량 없음' + (' (시트 예정일 지남)' if stale else '')]
                elif incoming < miss:
                    risk = ['위험', f'입고 {incoming} < 미송 {miss}']
                elif cover_eta is None:
                    risk = ['위험', '입고일 미정' + (f' · 발송 {rsv.month}/{rsv.day}' if rsv else ' · 예약발송 표기 없음')]
                elif cover_eta != 'none':
                    ce = dt.date.fromisoformat(cover_eta)
                    if rsv:
                        gap = (rsv - ce).days
                        if gap < 1: risk = ['위험', f'입고 {ce.month}/{ce.day} · 발송 {rsv.month}/{rsv.day}' + (' (입고가 더 늦음)' if gap < 0 else ' (당일)')]
                        elif gap <= 2: risk = ['주의', f'입고 {ce.month}/{ce.day} · 발송 {rsv.month}/{rsv.day} (여유 {gap}일)']
                    if ce < today: risk = risk or ['주의', f'입고 예정일 {ce.month}/{ce.day} 지남']
                if risk is None and not rsv:
                    risk = ['위험', '미송인데 예약발송 표기 없음']
            elif lvl == 2 and cv is not None:
                od = today + dt.timedelta(days=max(cv, 0))
                if not incoming: risk = ['주의', f'{od.month}/{od.day}경 품절 · 입고 예정 없음']
                elif not fe: risk = ['주의', f'{od.month}/{od.day}경 품절 · 리오더 입고일 미정']
                elif fe and dt.date.fromisoformat(fe) > od: risk = ['주의', f'입고 전 {od.month}/{od.day}경 품절 → 미송 예상']
            AL.append({'p': ko, 'c': x['c'], 's': x['s'], 'av': x['av'], 'sj': x['sj'], 'r': round(rate, 2), 'cv': None if cv is None else round(cv, 1), 'lv': lvl, 'b': p['b'],
                       'inq': incoming, 'aa': x['av'] + incoming, 'ins': ins, 'eta': fe, 'after': after, 'ok': bool(covered) and not (risk and risk[0] == '위험'), 'stale': stale,
                       'rsv': rsv.isoformat() if rsv else None, 'risk': risk})
    _seen = set(); AL = [a for a in AL if not ((a['p'], a['c'], a['s']) in _seen or _seen.add((a['p'], a['c'], a['s'])))]
    RK = {'위험': 0, '주의': 1}
    AL.sort(key=lambda a: (RK.get((a['risk'] or [''])[0], 2), a['ok'], -a['lv'], a['cv'] if a['cv'] is not None else -999))
    ER = []
    for ko, p in P.items():
        for x in p['o']:
            if x['st'] < 0: ER.append({'p': ko, 'c': x['c'], 's': x['s'], 'st': x['st'], 'sj': x['sj'], 'b': p['b']})
    return AL, ER

def read_rsv_tsv(path, today):
    out = {}
    if not path: return out
    import csv
    with open(path, encoding='utf-8') as f:
        for r in csv.DictReader(f, delimiter='\t'):
            out[r['name']] = r['rsv']
    return out

def sheet_rsv_by_ko(raw, ix, today):
    m = {}
    for name, txt in raw.items():
        ko = ix.get(A(name))
        if ko and str(txt).strip(): m[ko] = parse_rsv(txt, today)
    return m


# ================= 12/11 국주 요청: 입고 누락 감지 =================
# 흐름상 입고된 것 같은데(시트 비고 'MM/DD 물류 입고완료(N)') 이지어드민 재고가 안 늘었으면 → A: 이지어드민 입고 등록 누락 의심
# 이지어드민 재고는 늘었는데 시트엔 그 옵션 오더가 아직 미입고(실입고량 빈칸)면 → B: 시트 입고 기입 누락 의심
# 이지어드민 스냅샷 이력은 stock.json 'stLog'(refresh_inb 가 새 스냅샷마다 쌓음, 최근 12개)
def find_opts(P, ix, name, color, size):
    ko = ix.get(A(name)); p = P.get(ko)
    if not p: return ko, []
    G = lambda c: c.replace('GREY', 'GRAY')
    ca = A(color); sz = ns(size) if str(size).strip() else ''
    sz = SIZE_ALIAS.get((ko, sz), sz)
    cand = [x for x in p['o'] if G(A(x['c'])) == G(ca)]
    if not cand and ca in ('MGREY', 'GREY'): cand = [x for x in p['o'] if A(x['c']) == 'MELANGEGREY']
    hit = [x for x in cand if sz and ns(x['s']) == sz]
    if not hit and sz:
        alt = [x for x in cand if re.sub(r'^\d', '', ns(x['s'])) == sz]
        if len(alt) == 1: hit = alt
    if not hit and sz in ('', 'FREE'): hit = cand
    return ko, hit

def okey(ko, x): return ko + '|' + x['c'] + '|' + x['s']

def raw_st(x): return x.get('st', 0) - ((x.get('adj') or {}).get('q', 0))

def log_snapshot(J, only=None, keep=8):
    """현재 이지어드민 스냅샷(asof)을 stLog 에 추가 (같은 asof 면 그대로). 용량 때문에 입출고 시트에 있는 상품(only)만"""
    lg = J.setdefault('stLog', [])
    a = J.get('asof', '')
    if lg and lg[-1]['a'] == a: return lg
    v = {}; ks = sorted(k for k in J['P'] if only is None or k in only)
    for ko in ks:
        p = J['P'][ko]
        for x in p['o']:
            st, sj = raw_st(x), x.get('sj', 0)
            if st or sj: v[okey(ko, x)] = [st, sj]
    lg.append({'a': a, 'k': ks, 'v': v}); del lg[:-keep]
    return lg

MOVED = re.compile(r'핫픽스|공장으로\s*(가|보내|이동)|가공\s*(중|공장)|재작업|수선\s*(중|공장)|다시\s*(보냄|나감)')
NOTE_ARR = re.compile(r'(\d{1,2})\s*/\s*(\d{1,2})\s*일?[^()/]*?입고\s*완료[^()/]{0,12}\(\s*(\d+)\s*\)')

def miss_inbound(J, arr_rows, ix, today):
    P = J['P']; lg = J.get('stLog', []); out = []
    if not lg: return out
    asof = dt.date.fromisoformat(J['asof'][:10])
    def snap_before(d):
        c = [s for s in lg if dt.date.fromisoformat(s['a'][:10]) < d]
        return c[-1] if c else None
    seenA = set(); ev = []   # ev: (ko, 컬러, 날짜) 입고 기록 전부 — B 판단에서 제외용
    # A: 시트(물류 비고)엔 입고, 이지어드민엔 안 늘어남
    for r in arr_rows:
        if (r.get('note') or '').startswith('↑'): continue   # 윗줄 비고 물려받은 줄은 그 줄(ARR)에서 따로 봄
        if MOVED.search(r.get('note') or ''): continue   # 입고 후 다른 공장으로 다시 나간 물량은 이지어드민에 없는 게 맞음
        nt = (r.get('note') or '').strip()
        for m in NOTE_ARR.finditer(nt):
            mo, dd, n = int(m.group(1)), int(m.group(2)), int(m.group(3))
            try: d = dt.date(today.year if mo <= today.month + 1 else today.year - 1, mo, dd)
            except ValueError: continue
            if not (today - dt.timedelta(days=14) <= d <= today): continue
            ko, hit = find_opts(P, ix, r['name'], r['color'], r['size'])
            if not hit: continue
            ev += [(ko, x['c'], x['s'], d) for x in hit]
            if d > asof - dt.timedelta(days=1): continue   # 이지어드민 스냅샷이 입고 다음날 이후여야 판단
            if n < 10: continue   # 10장 미만은 판매·반품 오차에 묻혀서 판단 안 함
            s0 = snap_before(d)
            if not s0 or ko not in s0.get('k', []): continue
            # 12/14: 입고 뒤 스냅샷마다 계산해서 가장 큰 값으로 판단 — 최신 스냅샷만 보면 기간이 길어 직진배송 출고 등으로 오판(코지 히트 팬츠 12/3),
            #        바로 다음 스냅샷만 보면 행사 판매가 평시 속도보다 많아 오판(스너그·플러쉬 12/7) → 둘 다 막으려고 max
            v7 = P[ko].get('v7', 0) or 0
            cands = [s for s in lg if dt.date.fromisoformat(s['a'][:10]) > d and ko in s.get('k', [])] or [None]
            recv = None
            for s1 in cands:
                days = max(1, ((dt.date.fromisoformat(s1['a'][:10]) if s1 else asof) - dt.date.fromisoformat(s0['a'][:10])).days); rv = 0.0
                for x in hit:
                    st0, sj0 = s0['v'].get(okey(ko, x), [0, 0])
                    st1, sj1 = (s1['v'].get(okey(ko, x), [raw_st(x), x.get('sj', 0)]) if s1 else [raw_st(x), x.get('sj', 0)])
                    rv += (st1 - st0) + max(0, sj0 - sj1) + v7 * (x.get('sh', 0) or 0) * days * 1.5
                recv = rv if recv is None else max(recv, rv)
            if recv < 0.5 * n:
                k = (ko, r['color'], r['size'], d)
                if k in seenA: continue
                seenA.add(k)
                adj = sum((x.get('adj') or {}).get('q', 0) for x in hit)
                out.append({'t': 'A', 'b': P[ko].get('b', ''), 'p': ko, 'c': hit[0]['c'], 's': r['size'] or '', 'q': n, 'd': d.isoformat(),
                            'rd': r.get('round', ''), 'est': round(recv), 'snap': s0['a'], 'asof': J['asof'], 'adj': adj, 'note': nt[:120]})
    # B: 이지어드민은 늘었는데 시트엔 아직 미입고
    if len(lg) >= 2:
        s0, s1 = lg[-2], lg[-1]
        d0, d1 = dt.date.fromisoformat(s0['a'][:10]), dt.date.fromisoformat(s1['a'][:10])
        if (d1 - d0).days <= 7:
            for ko, p in P.items():
                for x in p['o']:
                    op = [i for i in x.get('in', []) if not i.get('got')]
                    if not op or ko not in s0.get('k', []) or ko not in s1.get('k', []): continue
                    st0, sj0 = s0['v'].get(okey(ko, x), [0, 0]); st1, sj1 = s1['v'].get(okey(ko, x), [raw_st(x), x.get('sj', 0)])
                    jump = (st1 - st0) + max(0, sj0 - sj1)
                    oq = min(i['q'] for i in op)
                    if jump >= max(10, 0.3 * oq):
                        if any(e[0] == ko and e[1] == x['c'] and e[2] == x['s'] and d0 <= e[3] <= d1 + dt.timedelta(days=1) for e in ev): continue
                        out.append({'t': 'B', 'b': p.get('b', ''), 'p': ko, 'c': x['c'], 's': x['s'], 'q': jump, 'd': s1['a'][:10],
                                    'snap': s0['a'], 'asof': s1['a'], 'open': [[i.get('rd', ''), i['q'], i.get('eta')] for i in op]})
    return out
