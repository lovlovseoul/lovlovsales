# 매일 아침: 입출고 시트(미입고 오더·예약발송일) + 예약발송 현황을 기존 stock.json(이지어드민 재고)에 다시 붙여 알림·출고 위험 재계산
# usage: python3 stk/refresh_inb.py stock.json inbound.tsv rsv.tsv preorder.json "YYYY-MM-DD HH:MM" out.json
import sys, json, csv, datetime as dt
sys.path.insert(0, 'stk')
import inb_lib as L, re
입고완료 = lambda r: bool(re.search(r'입고\s*완료\s*\(', str(r.get('note') or '')))
S, INB, RSV, POJ, NOW, OUT = sys.argv[1:7]
J = json.load(open(S, encoding='utf-8'))
P = J['P']; today = dt.date.fromisoformat(NOW[:10])
ix = L.name_index(P, J.get('NA', {}))
rows = list(csv.DictReader(open(INB, encoding='utf-8'), delimiter='\t'))
arr = [r for r in rows if str(r.get('sheet', '')).startswith('ARR')]   # 12/11 입고 완료 기록(물류 비고) — 입고 누락 감지용
ovd = [r for r in rows if str(r.get('sheet', '')).startswith('OVD')]   # 12/14 국주: 덜 들어왔는데 예정일 지남·표시 없어 입고 예정에서 뺀 잔량 → 담당자 확인용 목록
rows = [r for r in rows if not str(r.get('sheet', '')).startswith(('ARR', 'OVD'))]
# 12/11: 이지어드민 재고 스냅샷(asof) 이후에 물류 입고된 물량은 재고에 아직 없음 → 그 날짜 입고 예정으로 다시 넣어야 출고 위험이 맞음
_snap = dt.date.fromisoformat(J['asof'][:10])
for r in arr:
    nt = str(r.get('note') or '')
    if nt.startswith('↑') or L.MOVED.search(nt): continue
    for m in L.NOTE_ARR.finditer(nt):
        mo, dd, n = int(m.group(1)), int(m.group(2)), int(m.group(3))
        try: d = dt.date(today.year if mo <= today.month + 1 else today.year - 1, mo, dd)
        except ValueError: continue
        if _snap <= d <= today and not (d == _snap and int(J["asof"][11:13] or 0) >= 17):   # 12/14: 17:43 파일에 그날 입고분(모엘 80·포그니 150) 이미 반영 확인 → 17시 이후 스냅샷은 당일 입고 포함으로 봄
            rows.append(dict(r, sheet=r['sheet'][4:], qty=str(n), eta=f'{mo}/{dd}', iq='', note=f'{mo}/{dd} 물류 입고 {n}장 — 이지어드민 재고 반영 전'))
old = {(ko, x['c'], x['s']): sum(i['q'] for i in x.get('in', []) if not i['stale']) for ko, p in P.items() for x in p['o']}
un = L.attach_inbound(P, rows, today, ix)
raw = L.read_rsv_tsv(RSV, today)
try: po = L.po_items(json.load(open(POJ, encoding='utf-8')))
except Exception: po = []
AL, ER = L.compute(P, today, L.sheet_rsv_by_ko(raw, ix, today), po)
J.update({'alerts': AL, 'errs': ER, 'inbAsof': NOW, 'rsvRaw': raw})
L.log_snapshot(J, {L.find_opts(P, ix, r['name'], r['color'], r['size'])[0] for r in rows + arr} - {None})
# 입고 누락 감지: ARR 줄(입고 완료된 줄 비고) + 미입고 줄 비고(파샬 입고완료) 둘 다 증거로
MI = L.miss_inbound(J, arr + [r for r in rows if 입고완료(r)], ix, today)
J['missIn'] = MI
OV = []
for r in ovd:
    ko, hit = L.find_opts(P, ix, r['name'], r['color'], r['size'])
    sh = r['sheet'][4:]; e = L.parse_eta(r.get('eta') or '', today); od = L.parse_eta(r.get('orderdate') or '', today)
    iq, _, oq = str(r.get('iq') or '').partition('/')
    OV.append({'b': '레세터' if sh == 'LES' else '로브로브', 'sheet': sh, 'p': ko or r['name'], 'en': r['name'], 'ko': bool(ko), 'c': r['color'], 's': r['size'] or '',
               'q': int(float(r['qty'])), 'iq': iq.strip(), 'oq': oq.strip(), 'eta': r.get('eta') or '', 'etaD': e.isoformat() if e else '', 'late': (today - e).days if e else None,
               'od': od.isoformat() if od else (r.get('orderdate') or ''), 'rd': r.get('round') or '', 'fac': r.get('factory') or '', 'note': (r.get('note') or '')[:160],
               'av': sum(x.get('av', 0) for x in hit) if hit else None, 'sj': sum(x.get('sj', 0) for x in hit) if hit else None})
# 12/15: 아예 안 들어왔거나(실입고량 빈칸)·잔량 표시는 있는데 예정일이 3일 넘게 지난 줄도 입고 예정 계산에서 빠짐(stale) → 같은 목록에 넣어 담당자가 날짜 고치거나 마감하게
for r in rows:
    if str(r.get('note') or '').endswith('이지어드민 재고 반영 전'): continue
    e = L.parse_eta(r.get('eta') or '', today)
    if not e or e >= today - dt.timedelta(days=3): continue
    ko, hit = L.find_opts(P, ix, r['name'], r['color'], r['size'])
    sh = r['sheet']; od = L.parse_eta(r.get('orderdate') or '', today); q = int(float(r['qty']))
    try: iqn = int(float(str(r.get('iq') or '0').replace(',', '') or 0))
    except ValueError: iqn = 0
    OV.append({'b': '레세터' if sh == 'LES' else '로브로브', 'sheet': sh, 'p': ko or r['name'], 'en': r['name'], 'ko': bool(ko), 'c': r['color'], 's': r['size'] or '',
               'q': q, 'iq': str(iqn), 'oq': str(iqn + q), 'eta': r.get('eta') or '', 'etaD': e.isoformat(), 'late': (today - e).days,
               'od': od.isoformat() if od else (r.get('orderdate') or ''), 'rd': r.get('round') or '', 'fac': r.get('factory') or '', 'note': (r.get('note') or '')[:160],
               'av': sum(x.get('av', 0) for x in hit) if hit else None, 'sj': sum(x.get('sj', 0) for x in hit) if hit else None, 'k': 'stale'})
OV.sort(key=lambda o: (-(o['av'] is not None and o['av'] <= 0), o['od'] < (today - dt.timedelta(days=45)).isoformat(), -o['q']))
J['ovd'] = OV
json.dump(J, open(OUT, 'w'), ensure_ascii=False, separators=(',', ':'))
print('ROWS', len(rows), 'UNMATCHED', len(un)); [print('  ', u) for u in un]
for ko, p in P.items():
    for x in p['o']:
        n = sum(i['q'] for i in x.get('in', []) if not i['stale']); o = old.get((ko, x['c'], x['s']), 0)
        if n != o: print('INBCHG', p['b'], ko, x['c'], x['s'], o, '->', n)
rk = [a for a in AL if a['risk']]
print('ALERTS', len(AL), 'RISK', sum(a['risk'][0] == '위험' for a in rk), 'WARN', sum(a['risk'][0] == '주의' for a in rk))
for a in AL:
    if a['risk']: print('RISK', a['b'], a['risk'][0], a['p'], a['c'], a['s'], '가용', a['av'], '입고', a['inq'], '→', a['aa'], '|', a['risk'][1])
for o in OV: print('OVD', o['b'], o['p'], o['c'], o['s'], o['q'], '장 (', o['iq'], '/', o['oq'], ') 예정', o['eta'] or '-', '오더', o['od'], o['rd'], '가용', o['av'])
for m in MI:
    if m['t'] == 'A': print('MISSIN A', m['b'], m['p'], m['c'], m['s'], f"시트 {m['d']} 물류 입고완료 {m['q']}장 → 이지어드민 {m['snap'][5:16]}→{m['asof'][5:16]} 늘어난 몫 약 {m['est']}장" + (f" (그룹웨어 임시 반영 +{m['adj']})" if m.get('adj') else ''))
    else: print('MISSIN B', m['b'], m['p'], m['c'], m['s'], f"이지어드민 {m['snap'][5:16]}→{m['asof'][5:16]} +{m['q']}장, 시트는 미입고:", m['open'])
