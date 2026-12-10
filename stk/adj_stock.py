# 재고 알림 보정 (12/3 국주 요청)
#  ① 이지어드민 스냅샷 시각 이후 판매(그날 마감까지)를 옵션별로 빼서 가용·미송 다시 계산
#  ② 판매속도 = 채널별 '평시' 속도 합 (행사일 제외) — 최근 14일 평시, 평시일 5일 미만이면 28일 평시
#     행사일 = 알려진 행사 캘린더 + 채널 하루 판매가 28일 중앙값의 1.5배 넘는 날
#  ③ 옵션 비중(sh)도 마감일까지 28일 판매로 다시 계산 → inb_lib.compute 로 알림·출고 위험 재계산
# usage: python3 stk/adj_stock.py stock.json colors.json lessetter.html preorder.json cut_lov.json cut_les.json "YYYY-MM-DD HH:MM"(오늘) out.json
#   cut json = {"items":{채널:[{n,c:[..],s,q}]}} (delta.py CUT 버전 출력) — 직진배송(지그재그 물류센터 재고)은 넣지 않음
import sys, os, json, re, datetime as dt
from collections import defaultdict
sys.path.insert(0, 'stk'); import inb_lib as L
SJ, CJ, LH, POJ, CUT1, CUT2, NOW, OUT = sys.argv[1:9]
J = json.load(open(SJ, encoding='utf-8')); P = J['P']
C = json.load(open(CJ, encoding='utf-8'))
h = open(LH, encoding='utf-8').read()
m = re.search(r'const\s+COL\s*=\s*', h); k = m.end(); dep = 0
for p_ in range(k, len(h)):
    if h[p_] == '{': dep += 1
    elif h[p_] == '}':
        dep -= 1
        if dep == 0: LC = json.loads(h[k:p_ + 1]); break

# 알려진 행사 (채널, 시작일, 종료일) — 날짜 단위, 포함
EVENTS = [('29CM', '2026-11-09', '2026-11-19'),          # 이구위크 (11/16~19 앙코르 입점회 포함)
          ('무신사', '2026-11-22', '2026-12-03'),          # 무진장 (파이널 12/2~3)
          ('롯데온', '2026-12-01', '2026-12-01'),
          ('W컨셉', '2026-12-04', '2026-12-07'),           # 브랜드데이 + 앵콜
          ('29CM', '2026-12-07', '2026-12-14'), ('29CM', '2026-12-21', '2026-12-28'),
          ('자사몰', '2026-12-09', '2026-12-14'),           # 캡슐 선오픈 (11월 결산 보고서 12월 계획)
          ('W컨셉', '2026-12-14', '2026-12-21'),           # 캡슐 발매 기획전
          ('지그재그', '2026-12-24', '2026-12-31')]        # 단독전 + 선물 연합전 (12/3 변경)
# + 프로모션 캘린더(design/promo_data.json)의 로브로브 행사도 자동으로 (레세터는 채널 이름이 '무신사'로 겹쳐서 제외)
try:
    import os as _os
    for _p in json.load(open(_os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', 'design', 'promo_data.json'), encoding='utf-8'))['P']:
        if _p.get('br') == '로브로브' and (_p['ch'], _p['a'], _p['b']) not in EVENTS: EVENTS.append((_p['ch'], _p['a'], _p['b']))
except Exception as _e: print('promo_data 못 읽음:', _e)
# ※ 레세터 무신사 연말 결산 빅세일 12/7~17은 넣지 않음 — '무신사' 채널 이름이 로브로브와 같아서 로브로브 무신사 평시 속도까지 빠짐
def drange(a, b):
    a, b = dt.date.fromisoformat(a), dt.date.fromisoformat(b)
    return {(a + dt.timedelta(i)).isoformat() for i in range((b - a).days + 1)}

def velocity_tables(D, brand):
    last = sorted(D['days'])[-1]; Ld = dt.date.fromisoformat(last)
    W28 = [(Ld - dt.timedelta(i)).isoformat() for i in range(27, -1, -1)]; W14 = set(W28[-14:])
    out = {}  # ko -> dict
    evd = {}
    for pl, bp in D['byPlat'].items():
        dc = bp.get('dayColors', {})
        tot = [sum(v[0] for pp in dc.get(d, {}).values() for v in pp.values()) for d in W28]
        nz = sorted(t for t in tot if t > 0); med = nz[len(nz) // 2] if nz else 0
        ev = set()
        for c_, a, b in EVENTS:
            if c_ == pl: ev |= drange(a, b)
        ev |= {d for d, t in zip(W28, tot) if med and t > 1.5 * med}
        ev &= set(W28); evd[pl] = sorted(ev)
        names = set()
        for d in W28: names |= set(dc.get(d, {}).keys())
        for nm in names:
            q = {d: sum(v[0] for v in dc.get(d, {}).get(nm, {}).values()) for d in W28}
            o = out.setdefault(nm, {'first': None, 'q28': 0, 'pl': {}})
            fd = next((d for d in W28 if q[d] > 0), None)
            if fd and (o['first'] is None or fd < o['first']): o['first'] = fd
            o['q28'] += sum(q.values()); o['pl'][pl] = (q, ev)
    res = {}
    for nm, o in out.items():
        first = o['first'] or W28[0]
        act = [d for d in W28 if d >= first]
        v = 0
        for pl, (q, ev) in o['pl'].items():
            nd14 = [d for d in act if d in W14 and d not in ev]
            nd = nd14 if len(nd14) >= 5 else [d for d in act if d not in ev]
            if nd: v += sum(q[d] for d in nd) / len(nd)
        res[nm] = (round(v, 2), round(o['q28'] / max(len(act), 1), 2))
    # 옵션 비중용 combos 28일
    comb = defaultdict(lambda: defaultdict(float))
    for bp in D['byPlat'].values():
        for d, pp in bp.get('dayCombos', {}).items():
            if d not in W28: continue
            for nm, cc in pp.items():
                for key, vv in cc.items():
                    col, _, sz = key.partition('|'); parts = [x.strip() for x in col.split('+')]
                    for x in parts: comb[nm][(L.A(x), L.ns(sz))] += vv[0] / len(parts)
    return res, comb, last, evd

VL, CL, lastL, evL = velocity_tables(C, '로브로브')
VS, CS, lastS, evS = velocity_tables(LC, '레세터')

def shares(cb, opts):
    tot = sum(cb.values())
    if not tot: return None
    out = {}
    for c in {o[0] for o in opts}:
        my = [o for o in opts if o[0] == c]
        known = {o: cb.get(o, 0) for o in my}; ks = sum(known.values())
        unk = sum(q for (cc, ss), q in cb.items() if cc == c and (cc, ss) not in known)
        ctot = ks + unk
        for o in my: out[o] = ((known[o] + unk * known[o] / ks) if ks else (ctot / len(my))) / tot
    return out

chg = []
for ko, p in P.items():
    V, CB = (VS, CS) if p['b'] == '레세터' else (VL, CL)
    old = (p['v7'], p['v28'])
    alts = [ko] + ([re.sub(r'_\d*COLOR$', '', ko)] if re.search(r'_\d*COLOR$', ko) else [])
    vs = [V[a] for a in alts if a in V]
    p['v7'], p['v28'] = (round(sum(v[0] for v in vs), 2), round(sum(v[1] for v in vs), 2)) if vs else (0, 0)
    cbm = defaultdict(float)
    for a in alts:
        for kk, q in CB.get(a, {}).items(): cbm[kk] += q
    keys = [(L.A(x['c']), L.ns(x['s'])) for x in p['o']]
    sh = shares(cbm, keys)
    if sh:
        for x, kk in zip(p['o'], keys): x['sh'] = round(sh.get(kk, 0), 4)
    if abs(old[0] - p['v7']) >= 1: chg.append((ko, old[0], p['v7']))

# ① 스냅샷 이후 판매 차감 (12/11: 실제 차감 시작 = 직전 물류 수집 시각 — delta.py/cut_les가 그 시각부터 뽑음)
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from collect_time import last_collect
cutq = defaultdict(float); miss = []
for f in (CUT1, CUT2):
    for ch, its in json.load(open(f, encoding='utf-8'))['items'].items():
        for it in its:
            nm = it['n'] if it['n'] in P else next((k for k in P if re.sub(r'_\d*COLOR$', '', k) == it['n']), it['n'])
            p = P.get(nm)
            if not p: miss.append((ch, it['n'], it['q'])); continue
            cols = it['c'] if isinstance(it['c'], list) else [it['c']]
            for c in cols:
                q = it['q'] / len(cols)
                cand = [x for x in p['o'] if L.A(x['c']) == L.A(c)] or p['o']
                _sz = lambda v: L.ns((re.search(r'\((.*?)\)', str(v)) or [None, v])[1])   # '1(L)' = 'L' (레세터 숫자 사이즈, 12/11)
                hit = [x for x in cand if L.ns(x['s']) == L.ns(it['s'])] or [x for x in cand if _sz(x['s']) == _sz(it['s'])] or cand
                ts = sum(x['sh'] for x in hit)
                for x in hit: cutq[(nm, x['c'], x['s'])] += q * (x['sh'] / ts if ts else 1 / len(hit))
tot_cut = 0
for ko, p in P.items():
    for x in p['o']:
        x.pop('cut', None)
        c = round(cutq.get((ko, x['c'], x['s']), 0))
        if not c: continue
        av0, sj0 = x['av'], x['sj']
        x['cut'] = c; x['av'] = av0 - c; x['sj'] = sj0 + max(0, c - max(av0, 0)); tot_cut += c

today = dt.date.fromisoformat(NOW[:10])
ix = L.name_index(P, J.get('NA', {}))
try: po = L.po_items(json.load(open(POJ, encoding='utf-8')))
except Exception: po = []
AL, ER = L.compute(P, today, L.sheet_rsv_by_ko(J.get('rsvRaw', {}), ix, today), po)
J.update({'alerts': AL, 'errs': ER, 'salesTo': lastL, 'cutFrom': last_collect(J['asof']), 'cutTo': lastL, 'cutQty': tot_cut,
          'vel': 'base', 'evDays': {'로브로브': evL, '레세터': evS}})
json.dump(J, open(OUT, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print('cut total', tot_cut, '| unmatched', len(miss), miss[:15])
print('velocity changes ≥1/day:', len(chg)); [print('  ', c) for c in sorted(chg, key=lambda c: c[2] - c[1])[:25]]
print('event days', {k: [d[5:] for d in v] for k, v in evL.items()}, {k: [d[5:] for d in v] for k, v in evS.items()})
from collections import Counter
print('levels', Counter(a['lv'] for a in AL), 'risk', Counter((a['risk'] or [''])[0] for a in AL), 'ok', sum(a['ok'] for a in AL))
