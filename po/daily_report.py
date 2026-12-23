# 로브로브·레세터 일일 리포트 메일 — 12/23 국주 요청 ("일일업데이트 데이터를 요약해서 매일 회사 메일로. 재고관리·매출 증대·채널 다각화 관점으로")
# usage: python3 daily_report.py <데이터 폴더(레포 파일들)> <out 폴더> "YYYY-MM-DD HH:MM"(지금, 한국시간)
#   out/facts.json  : 숫자 요약 (Claude 가 'MD 코멘트·오늘 할 일'을 쓰는 근거)
#   out/body.html   : 메일 본문. <!--INSIGHT--> 자리에 코멘트를 넣어서 보냄
#   out/subject.txt
# 판매 기준: 판매 마감일 · 취소 차감 · 반품 미차감 (그룹웨어와 같음). 고객 이름·연락처·원가는 다루지 않음.
import sys, os, re, json, datetime as dt, collections, html
D, OUT, NOW = sys.argv[1:4]
os.makedirs(OUT, exist_ok=True)
J = lambda f: json.load(open(os.path.join(D, f), encoding='utf-8'))
def grab(f, k):
    h = open(os.path.join(D, f), encoding='utf-8').read()
    m = re.search(r'(?:const\s+)?' + k + r'\s*=\s*', h)
    return json.JSONDecoder().raw_decode(h[m.end():])[0]
add = lambda d, k: (dt.date.fromisoformat(d) + dt.timedelta(k)).isoformat()
E = lambda s: html.escape(str(s))
def won(x): return f'₩{round(x):,}'
def man(x): return f'{x/10000:,.0f}만' if abs(x) >= 10000 else f'{round(x):,}원'
def pct(x): return '—' if x is None else f'{x*100:+.0f}%'
WD = '월화수목금토일'
md = lambda d: f'{int(d[5:7])}/{int(d[8:])}({WD[dt.date.fromisoformat(d).weekday()]})'

DM = grab('sales.html', 'DM'); LYK = grab('sales.html', 'LYK')['d']; LE = grab('lessetter.html', 'DM')
C = J('colors.json'); S = J('stock.json'); HX = J('homeext.json'); RA = J('ret_alert.json')
try: PR = J('promo.json')['P']; PRR = J('promo_res.json')['R']
except Exception: PR, PRR = [], {}
try: ZZ = J('zzd.json')['days']
except Exception: ZZ = {}

def day_tot(DMx, d):
    M = DMx.get(d[:7]); return ((M or {}).get('combined', {}).get('dayTotals', {}).get(d) or {}).get('amt')
def day_ch(DMx, d):
    M = DMx.get(d[:7]) or {}; return {p: ((b.get('dayTotals', {}).get(d) or {}).get('amt') or 0) for p, b in M.get('byPlat', {}).items()}
def ly(d):
    v = LYK.get(d); return sum((a[0] if isinstance(a, list) else a) for a in v.values()) if v else None
def ly_ch(d):
    v = LYK.get(d) or {}; return {k: (a[0] if isinstance(a, list) else a) for k, a in v.items()}
L = max(DM); L = DM[L]['days'][-1]; LS = max(LE); LS = LE[LS]['days'][-1]
mon = L[:7]; M = DM[mon]; c = M['combined']
lyd = lambda d: str(int(d[:4]) - 1) + d[4:]
cum = c['periodAmt']; lycum = sum(ly(f'{lyd(mon)}-{i:02d}') or 0 for i in range(1, int(L[8:]) + 1))
import calendar
ndays = calendar.monthrange(int(L[:4]), int(L[5:7]))[1]
lyfull = sum(ly(f'{lyd(mon)}-{i:02d}') or 0 for i in range(1, ndays + 1))
# 월말 예상: 남은 날 작년 같은 날 매출 × (최근 7일 올해/작년 비율)
r7 = [(day_tot(DM, add(L, -i)) or 0, ly(lyd(add(L, -i))) or 0) for i in range(7)]
ratio7 = sum(a for a, _ in r7) / max(1, sum(b for _, b in r7))
rest = sum((ly(f'{lyd(mon)}-{i:02d}') or 0) for i in range(int(L[8:]) + 1, ndays + 1))
fc = cum + rest * ratio7

# 새로 반영된 날: 최근 판매일부터 거꾸로, 홈 made 기준 하루 안에 바뀐 날을 정확히 알 수 없어 최근 3일 표로 보여줌
days3 = [add(L, -i) for i in (2, 1, 0)]
chs = [p for p in M['platforms']]
tab = {d: day_ch(DM, d) for d in days3}
# 채널 7일 vs 이전 7일, 작년 같은 7일
def sum7(f, end, k=7): return {p: sum(f(add(end, -i)).get(p, 0) for i in range(k)) for p in chs}
c7 = sum7(lambda d: day_ch(DM, d), L); p7 = sum7(lambda d: day_ch(DM, d), add(L, -7))
l7 = collections.Counter()
for i in range(7):
    for k, v in ly_ch(lyd(add(L, -i))).items(): l7[k] += v
tot7 = sum(c7.values()) or 1; ltot7 = sum(l7.values()) or 1
chrows = []
for p in sorted(chs, key=lambda p: -c7[p]):
    chrows.append({'ch': p, 'a7': c7[p], 'sh': c7[p] / tot7, 'wow': (c7[p] / p7[p] - 1) if p7[p] else None,
                   'ly7': l7.get(p, 0), 'yoy': (c7[p] / l7[p] - 1) if l7.get(p) else None, 'lysh': l7.get(p, 0) / ltot7})
# 상품: 최근 7일 vs 이전 7일 (전 채널, colors.json), 채널 쏠림
def prod_win(end, k=7):
    q = collections.Counter(); a = collections.Counter(); ch = collections.defaultdict(collections.Counter)
    for i in range(k):
        d = add(end, -i)
        for p, b in C['byPlat'].items():
            for n, cs in b.get('dayColors', {}).get(d, {}).items():
                qq = sum(v[0] for v in cs.values()); aa = sum(v[1] for v in cs.values())
                q[n] += qq; a[n] += aa; ch[n][p] += aa
    return q, a, ch
q7, a7, ch7 = prod_win(L); q7p, a7p, _ = prod_win(add(L, -7))
top = []
for n, a in a7.most_common(15):
    chs_n = ch7[n]; best = max(chs_n.items(), key=lambda x: x[1]) if chs_n else ('', 0)
    sp = S['P'].get(n, {}); av = sum(o['av'] for o in sp.get('o', [])) if sp else None; v7 = sp.get('v7') if sp else None
    top.append({'n': n, 'q7': round(q7[n], 1), 'a7': a, 'q7p': round(q7p.get(n, 0), 1), 'chg': (q7[n] / q7p[n] - 1) if q7p.get(n) else None,
                'top_ch': best[0], 'top_sh': best[1] / a if a else 0, 'n_ch': sum(1 for v in chs_n.values() if v > 0),
                'ch': {k: v for k, v in chs_n.most_common()}, 'av': av, 'v7': v7, 'cover': (av / v7) if (av is not None and v7) else None, 'tag': sp.get('tag')})
rise = sorted([(n, q7[n], q7p.get(n, 0)) for n in q7 if q7[n] >= 10 and q7[n] >= 1.5 * max(1, q7p.get(n, 0))], key=lambda x: -(x[1] - x[2]))[:5]
fall = sorted([(n, q7.get(n, 0), q7p[n]) for n in q7p if q7p[n] >= 15 and q7.get(n, 0) <= 0.6 * q7p[n]], key=lambda x: -(x[2] - x[1]))[:5]
# 재고: 위험·주의 / 잘 팔리는데 재고 짧음 / 많이 남는 상품(과재고)
alerts = [a for a in S.get('alerts', []) if a.get('risk')]
short = []; over = []; soldout = []; off = []
for n, p in S['P'].items():
    v7 = p.get('v7') or 0
    for o in p['o']:
        r = v7 * (o.get('sh') or 0); av = o['av']; inq = sum(i['q'] for i in o.get('in', []) if not i.get('stale'))
        if r >= 1.5 and av <= 0: soldout.append({'b': p['b'], 'n': n, 'c': o['c'], 's': o['s'], 'av': av, 'sj': o.get('sj', 0), 'r': round(r, 1), 'inq': inq})
        if r >= 1.5 and 0 < av and av / r < 14: short.append({'b': p['b'], 'n': n, 'c': o['c'], 's': o['s'], 'av': av, 'r': round(r, 1), 'days': round(av / r, 1), 'inq': inq})
    v7 = max(v7, round(q7.get(n, 0) / 7, 2))   # 행사일 뺀 평시 속도가 0이어도 최근 7일 실제 판매가 있으면 그걸로
    tot_av = sum(max(o['av'], 0) for o in p['o']); inq_all = sum(i['q'] for o in p['o'] for i in o.get('in', []) if not i.get('stale'))
    if tot_av + inq_all >= 150 and (v7 == 0 or (tot_av + inq_all) / max(v7, 0.1) > 90):
        tg = p.get('tag') or ''
        if 'FW' not in tg: off.append({'n': n, 'av': tot_av, 'tag': tg}); continue
        over.append({'b': p['b'], 'n': n, 'av': tot_av, 'inq': inq_all, 'v7': v7, 'days': None if not v7 else round((tot_av + inq_all) / v7), 'tag': p.get('tag')})
short.sort(key=lambda x: x['days']); over.sort(key=lambda x: -(x['av'] + x['inq']))
# 행사
ev = []
for p in PR:
    if p['a'] <= add(L, 14) and p['b'] >= add(L, -1):
        r = PRR.get(p['id'], {})
        ev.append({'id': p['id'], 'br': p['br'], 'ch': p['ch'], 't': p.get('t', ''), 'a': p['a'], 'b': p['b'], 'amt': r.get('amt'), 'lift': r.get('lift'), 'thru': r.get('thru'), 'full': r.get('full')})
ev.sort(key=lambda e: e['a'])
# 반품·상태
ret = HX.get('ret', {}); pend = HX.get('files', {}).get('pending', []); rfiles = HX.get('files', {}).get('ret', [])
late_ret = [f"{x['ch']}({x['to'][5:]})" for x in rfiles if x.get('st') == 'late']
reds = [x for x in RA.get('items', []) if any(f[0] == '🔴' for f in x['f'])][:6]
RD = grab('returns.html', 'RD'); RS = grab('returns_lessetter.html', 'RD'); R7 = {}; RLAST = ''
for br, Q in (('', RD), ('레세터 ', RS)):
    for ch, W in Q.items():
        last = max(W['all']['days']) if W['all']['days'] else ''; RLAST = max(RLAST, last)
        for i in range(7):
            x = W['all']['byDay'].get(add(L, -i))
            if x: v = R7.setdefault(br + ch, [0, 0]); v[0] += x['qty']; v[1] += x['amt']
stock_age = (dt.datetime.fromisoformat(NOW) - dt.datetime.fromisoformat(S['asof'])).total_seconds() / 86400
LMD = LE[LS[:7]]
facts = {
    'now': NOW, 'sales_last': L, 'basis': '판매 마감일 · 취소 차감 · 반품 미차감',
    'days': [{'d': d, 'amt': day_tot(DM, d), 'ly': ly(lyd(d)), 'yoy': (day_tot(DM, d) / ly(lyd(d)) - 1) if ly(lyd(d)) else None,
              'qty': (M['combined']['dayTotals'].get(d) or {}).get('qty'), 'ch': tab[d], 'zzd': (ZZ.get(d) or {}).get('amt')} for d in days3],
    'month': {'cum': cum, 'ly_same': lycum, 'yoy': cum / lycum - 1 if lycum else None, 'ly_full': lyfull, 'prog': cum / lyfull if lyfull else None, 'forecast': round(fc), 'r7_vs_ly': ratio7},
    'les': {'last': LS, 'day': day_tot(LE, LS), 'cum': LMD['combined']['periodAmt']},
    'channels_7d': chrows, 'top7': top, 'rising': rise, 'falling': fall,
    'stock': {'asof': S['asof'], 'cut_to': S.get('cutTo'), 'age_days': round(stock_age, 1),
              'risk': [{'b': a['b'], 'p': a['p'], 'c': a['c'], 's': a['s'], 'av': a['av'], 'sj': a['sj'], 'risk': a['risk'], 'inq': a.get('inq'), 'eta': a.get('eta')} for a in alerts][:12],
              'short': short[:10], 'soldout': soldout[:10], 'over': over[:10], 'offseason': {'n': len(off), 'qty': sum(x['av'] for x in off), 'top': sorted(off, key=lambda x: -x['av'])[:5]}},
    'events': ev, 'returns': {'last7_by_channel': R7, 'last': ret, 'red_alerts': [{'b': x['b'], 'p': x['p'], 'rate': x['rate'], 'f': [f[1] for f in x['f']]} for x in reds]},
    'data_gaps': {'pending_files': [p['t'] for p in pend], 'returns_late': late_ret, 'stock_old': stock_age > 1},
}
json.dump(facts, open(os.path.join(OUT, 'facts.json'), 'w'), ensure_ascii=False, indent=1)

# ---------- HTML ----------
st = {'tb': 'border-collapse:collapse;width:100%;font-size:13px;margin:6px 0 14px',
      'th': 'text-align:left;padding:6px 8px;background:#18191b;color:#fff;font-weight:600;white-space:nowrap',
      'td': 'padding:6px 8px;border-bottom:1px solid #e5e6ea;vertical-align:top', 'n': 'text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap'}
def table(head, rows, num=()):
    h = f'<table style="{st["tb"]}"><tr>' + ''.join(f'<th style="{st["th"]}{";text-align:right" if i in num else ""}">{E(x)}</th>' for i, x in enumerate(head)) + '</tr>'
    for r in rows: h += '<tr>' + ''.join(f'<td style="{st["td"]}{";"+st["n"] if i in num else ""}">{x}</td>' for i, x in enumerate(r)) + '</tr>'
    return h + '</table>'
col = lambda x: '#c0392b' if x is not None and x < 0 else '#1e7e4a'
pc = lambda x: f'<span style="color:{col(x)}">{pct(x)}</span>' if x is not None else '—'
H2 = lambda t: f'<h3 style="font-size:15px;margin:22px 0 6px;border-left:4px solid #e0322f;padding-left:8px">{t}</h3>'
mo = facts['month']; d0 = facts['days'][-1]
b = f'''<div style="font-family:-apple-system,'Apple SD Gothic Neo','Malgun Gothic',sans-serif;color:#18191b;max-width:760px;line-height:1.55">
<div style="background:#18191b;color:#fff;padding:16px 18px;border-radius:12px">
<div style="font-size:13px;opacity:.75">로브로브 일일 리포트 · 판매 {md(L)}까지 · {E(facts["basis"])}</div>
<div style="font-size:26px;font-weight:700;margin:4px 0">{md(L)} {won(d0["amt"])} <span style="font-size:15px;font-weight:500">작년 {man(d0["ly"] or 0)} 대비 {pct(d0["yoy"])}</span></div>
<div style="font-size:14px">12월 누적 {won(mo["cum"])} · 작년 같은 날까지 {pct(mo["yoy"])} · 작년 {int(mon[5:])}월 전체의 {mo["prog"]*100:.0f}% · 월말 예상 {man(mo["forecast"])}</div>
<div style="font-size:13px;opacity:.75;margin-top:4px">레세터 {md(LS)} {won(facts["les"]["day"] or 0)} · 누적 {won(facts["les"]["cum"])}</div></div>
<!--INSIGHT-->
'''
b += H2('최근 3일 채널별 매출') + table(['채널'] + [md(d) for d in days3], [[E(p)] + [man(tab[d].get(p, 0)) if tab[d].get(p) else '0' for d in days3] for p in chs] +
    [['<b>합계</b>'] + [f'<b>{man(day_tot(DM, d) or 0)}</b>' for d in days3], ['작년 같은 날'] + [man(ly(lyd(d)) or 0) for d in days3]], num=(1, 2, 3))
zz = [f'{md(d)} {man(ZZ[d]["amt"])}' for d in days3 if d in ZZ]
if zz: b += f'<div style="font-size:12px;color:#6c6e74;margin:-8px 0 10px">지그재그 중 직진배송: {" · ".join(zz)}</div>'
b += H2('채널 7일 비중 (다각화)') + table(['채널', '최근 7일', '비중', '전주 대비', '작년 같은 7일 대비', '작년 비중'],
    [[E(r['ch']), man(r['a7']), f"{r['sh']*100:.0f}%", pc(r['wow']), pc(r['yoy']) if r['ly7'] >= 3000000 else '작년 거의 없음', f"{r['lysh']*100:.0f}%"] for r in chrows if r['a7'] or r['ly7']], num=(1, 2, 3, 4, 5))
b += H2('최근 7일 TOP 상품') + table(['상품', '7일 장', '7일 매출', '전주 대비', '1위 채널(비중)', '가용', '하루 판매', '재고일수'],
    [[E(t['n']), t['q7'], man(t['a7']), pc(t['chg']), f"{E(t['top_ch'])} {t['top_sh']*100:.0f}% · {t['n_ch']}채널", '' if t['av'] is None else t['av'], '' if not t['v7'] else t['v7'],
      '' if t['cover'] is None else ('<b style="color:#c0392b">미송</b>' if t['cover'] <= 0 else f'<b style="color:#c0392b">{t["cover"]:.0f}일</b>' if t['cover'] < 14 else f'{t["cover"]:.0f}일')] for t in top[:12]], num=(1, 2, 3, 5, 6, 7))
if rise or fall:
    b += '<div style="font-size:13px">' + (('📈 뜨는 상품: ' + ' · '.join(f'{E(n)} {p:.0f}→{q:.0f}장' for n, q, p in rise)) if rise else '') + ('<br>' if rise and fall else '') + (('📉 꺾이는 상품: ' + ' · '.join(f'{E(n)} {p:.0f}→{q:.0f}장' for n, q, p in fall)) if fall else '') + '</div>'
sk = facts['stock']
b += H2(f'재고 (현재고 {E(sk["asof"])} − {E(sk["cut_to"])}까지 판매 차감)')
if sk['age_days'] > 1: b += f'<div style="color:#c0392b;font-size:13px">⚠ 현재고 파일이 {sk["age_days"]:.0f}일 전 기준 — 이지어드민 현재고 새로 받아야 숫자가 정확함</div>'
if sk['risk']: b += table(['구분', '상품', '옵션', '가용', '미송', '내용'], [[('🚨' if a['risk'][0] == '위험' else '⚠') + E(a['risk'][0]), E(('[레세터] ' if a['b'] == '레세터' else '') + a['p']), E(f"{a['c']} {a['s']}"), a['av'], a['sj'], E(a['risk'][1])] for a in sk['risk']], num=(3, 4))
if sk['short']: b += '<div style="font-size:13px"><b>2주 안에 품절 예상 (잘 팔리는 옵션)</b><br>' + '<br>'.join(f"· {E(x['n'])} {E(x['c'])} {E(x['s'])} — 가용 {x['av']} · 하루 {x['r']}장 → {x['days']}일" + (f" · 입고 예정 {x['inq']}" if x['inq'] else ' · 입고 예정 없음') for x in sk['short']) + '</div>'
if sk['soldout']: b += '<div style="font-size:13px;margin-top:8px"><b>잘 팔리는데 가용 0 이하</b><br>' + '<br>'.join(f"· {E(x['n'])} {E(x['c'])} {E(x['s'])} — 가용 {x['av']} · 하루 {x['r']}장" + (f" · 입고 예정 {x['inq']}" if x['inq'] else ' · 입고 예정 없음') for x in sk['soldout']) + '</div>'
if sk['over']: b += '<div style="font-size:13px;margin-top:8px"><b>많이 남는 상품 (지금 속도로 90일 넘게 걸림)</b><br>' + '<br>'.join(f"· {E(x['n'])} — 가용 {x['av']}" + (f"+입고 {x['inq']}" if x['inq'] else '') + (f" · 하루 {x['v7']}장 → {x['days']}일" if x['days'] else ' · 최근 판매 거의 없음') for x in sk['over']) + (f"<br><span style='color:#6c6e74'>시즌 밖(SS 등) 재고 {sk['offseason']['n']}개 상품 {sk['offseason']['qty']:,}장은 따로 — 봄 시즌에 판매</span>" if sk['offseason']['n'] else '') + '</div>'
if ev: b += H2('행사') + table(['채널', '행사', '기간', '지금까지', '평소 대비'], [[E(('[레세터] ' if e['br'] == '레세터' else '') + e['ch']), E(e['t']), f"{e['a'][5:]}~{e['b'][5:]}", man(e['amt']) if e['amt'] else ('시작 전' if e['a'] > L else '—'), f"{e['lift']}배" if e['lift'] else ''] for e in ev], num=(3, 4))
b += H2('반품·경보 (반품 완료일 기준 최근 7일)') + f'<div style="font-size:13px">' + ' · '.join(f"{E(k)} {v[0]}장 {man(v[1])}" for k, v in sorted(R7.items(), key=lambda x: -x[1][0])) + f" · 합계 {sum(v[0] for v in R7.values())}장 (마지막 반품 파일 {E(RLAST)})</div>"
if reds: b += '<div style="font-size:13px;margin-top:4px">' + '<br>'.join(f"🔴 {E(('[레세터] ' if x['b']=='레세터' else '')+x['p'])} — {E(' · '.join(f[1] for f in x['f'][:2]))}" for x in reds) + '</div>'
gaps = facts['data_gaps']
if gaps['pending_files'] or gaps['returns_late']:
    b += H2('아직 안 들어온 데이터') + '<div style="font-size:13px">' + '<br>'.join(['· ' + E(t) for t in gaps['pending_files']] + ([f'· 반품 파일: {E(", ".join(gaps["returns_late"]))} 이후 안 들어옴'] if gaps['returns_late'] else [])) + '</div>'
b += f'<div style="font-size:12px;color:#6c6e74;margin-top:18px">그룹웨어 https://pillowbook.pages.dev · 판매 {md(L)} · 재고 {E(sk["asof"])} · 만든 시각 {E(NOW)} · 원가·고객 정보는 넣지 않음</div></div>'
open(os.path.join(OUT, 'body.html'), 'w', encoding='utf-8').write(b)
open(os.path.join(OUT, 'subject.txt'), 'w', encoding='utf-8').write(f'[로브로브 일일 리포트] {md(L)} {man(d0["amt"])} (작년比 {pct(d0["yoy"])}) · 12월 누적 {pct(mo["yoy"])}')
print('OK', L, won(d0['amt']), 'cum', won(cum), pct(mo['yoy']), 'fc', man(fc))
