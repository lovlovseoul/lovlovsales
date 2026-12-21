# 부정 리뷰 메일 만들기 (12/21 국주) — rv_scan.js 결과(rv/<채널>.txt)를 모아 메일 제목·본문(HTML)을 만듦
# 사용: python3 po/rv_build.py rv "<기준일 YYYY-MM-DD>" out_dir
#   → out_dir/subject.txt, out_dir/body.html, out_dir/body.txt, 화면에 SUMMARY 줄
import sys, os, json, html, datetime

src, day, out = sys.argv[1], sys.argv[2], sys.argv[3]
os.makedirs(out, exist_ok=True)
CH = [('wconcept', 'W컨셉'), ('29cm', '29CM'), ('musinsa', '무신사'), ('musinsa_les', '무신사 레세터'), ('lotteon', '롯데온'), ('zigzag', '지그재그')]
URL = {'wconcept': 'https://www.wconcept.co.kr/Product/{}', '29cm': 'https://www.29cm.co.kr/products/{}',
       'musinsa': 'https://www.musinsa.com/products/{}', 'musinsa_les': 'https://www.musinsa.com/products/{}',
       'lotteon': 'https://www.lotteon.com/p/product/{}', 'zigzag': 'https://zigzag.kr/catalog/products/{}'}
d = datetime.date.fromisoformat(day)
WD = '월화수목금토일'[d.weekday()]
lab = f'{d.month}/{d.day}({WD})'

rows, stat, miss = [], [], []
tail = ''
for ch, nm in CH:
    p = os.path.join(src, ch + '.txt')
    if not os.path.exists(p):
        miss.append((nm, '안 읽힘')); continue
    lines = open(p, encoding='utf8').read().replace('⏎', '\n').strip().split('\n')
    try:
        h = json.loads(lines[0])
    except Exception:
        miss.append((nm, '결과 깨짐')); continue
    if 'err' in h:
        miss.append((nm, '오류 ' + str(h['err'])[:60])); continue
    stat.append((nm, h['ok'], h['n'], h['cnt'], h['flag'], len(h.get('fail') or []), h.get('all', h['n'])))
    if h.get('tail'): tail = h['tail']
    for ln in lines[1:]:
        f = ln.split('|')
        if len(f) < 9: continue
        lv, dt, sc, pid, pn, op, rp, kw = f[:8]
        top = lv.endswith('*'); lv = lv.rstrip('*')
        rows.append(dict(top=top, ch=ch, chn=nm, lv=lv, dt=dt, sc=sc, pid=pid, pn=pn, op=op, rp=rp == '1', kw=kw, tx='|'.join(f[8:]), url=URL[ch].format(pid)))

order = {'R': 0, 'Y': 1}
rows.sort(key=lambda r: (order.get(r['lv'], 2), not r['top'], [c for c, _ in CH].index(r['ch']), r['pn']))
nR = sum(r['lv'] == 'R' for r in rows); nY = sum(r['lv'] == 'Y' for r in rows)
total = sum(s[3] for s in stat)

if rows:
    per = {}
    for r in rows: per[r['pn']] = per.get(r['pn'], 0) + 1
    top = ', '.join(k for k, _ in sorted(per.items(), key=lambda x: -x[1])[:3])
    subj = f'[로브로브 리뷰] {lab} 부정 리뷰 감지 {len(rows)}건 (🔴{nR} 🟡{nY}) — {top}'
else:
    subj = f'[로브로브 리뷰] {lab} 부정 리뷰 없음 (리뷰 {total}건 확인)'
if miss:
    subj += ' · ' + '·'.join(m[0] for m in miss) + ' 확인 못 함'

E = html.escape
st = 'font-family:Apple SD Gothic Neo,Malgun Gothic,sans-serif;font-size:13px;color:#111'
b = [f'<div style="{st}">']
b.append(f'<p style="font-size:15px;margin:0 0 6px"><b>{lab} 하루 리뷰 체크</b> — W컨셉·29CM·무신사(로브로브·레세터)·롯데온·지그재그</p>')
if rows:
    b.append(f'<p style="margin:0 0 12px">부정 리뷰 <b>{len(rows)}건</b> 감지 · 🔴 바로 대응 {nR} · 🟡 확인 {nY} (전체 리뷰 {total}건 중)</p>')
else:
    b.append(f'<p style="margin:0 0 12px">부정 리뷰 <b>없음</b> (전체 리뷰 {total}건 확인)</p>')
if miss:
    b.append('<p style="margin:0 0 12px;color:#B42318">⚠ 확인 못 한 채널: ' + ', '.join(E(f'{m[0]}({m[1]})') for m in miss) + ' — 내일 다시 봄</p>')
if rows:
    b.append('<table cellpadding="6" style="border-collapse:collapse;width:100%;max-width:980px;font-size:12.5px">')
    b.append('<tr style="background:#111;color:#fff;text-align:left;white-space:nowrap"><th>구분</th><th>채널</th><th>상품 · 옵션</th><th>별점</th><th>리뷰</th><th>답글</th></tr>')
    for r in rows:
        bg = '#FDECEC' if r['lv'] == 'R' else '#FFF7E0'
        star = ('★' * int(r['sc']) + '☆' * (5 - int(r['sc']))) if str(r['sc']).isdigit() else '-'
        tx = E(r['tx']) if r['tx'] else '<span style="color:#888">(글 없이 별점만)</span>'
        kw = f'<div style="color:#B42318;font-size:11.5px;margin-top:3px">잡힌 말: {E(r["kw"])}</div>' if r['kw'] else ''
        b.append(f'<tr style="background:{bg};border-bottom:1px solid #ddd;vertical-align:top">'
                 f'<td style="white-space:nowrap">{"🔴 대응" if r["lv"] == "R" else "🟡 확인"}{"<div style=\"color:#888;font-size:11px\">"+E(r["dt"][5:].replace("-","/"))+"</div>" if r["dt"]!=day else ""}</td>'
                 f'<td style="white-space:nowrap">{E(r["chn"])}</td>'
                 f'<td>{"<span style=\"background:#111;color:#fff;font-size:10.5px;padding:1px 5px;border-radius:3px;margin-right:4px\">TOP10</span>" if r["top"] else ""}<a href="{E(r["url"])}" style="color:#111">{E(r["pn"])}</a><div style="color:#666;font-size:11.5px">{E(r["op"])}</div></td>'
                 f'<td style="white-space:nowrap;color:#C98A00">{star}</td>'
                 f'<td>{tx}{kw}</td>'
                 f'<td style="white-space:nowrap">{"완료" if r["rp"] else "-"}</td></tr>')
    b.append('</table>')
b.append('<p style="margin:14px 0 4px;color:#555;font-size:12px">채널별: ' + ' · '.join(
    E(f'{s[0]} 상품 {s[2]}/{s[6]}개 · 리뷰 {s[3]}건 · 잡힘 {s[4]}') + (f' <span style="color:#B42318">(상품 {s[5]}개 못 읽음)</span>' if s[5] else '') for s in stat) + '</p>')
b.append('<p style="margin:0;color:#888;font-size:11.5px">🔴 = 별점 1~2점, 또는 3점이면서 불량·반품류 말 / 🟡 = 별점 3점, 4점인데 불만 말(털빠짐·보풀·사이즈·배송 등), 5점인데 불량·오배송 같은 말. '
         'TOP10 = 그 채널 최근 30일 판매 TOP10. 매일은 최근 30일 3장 이상 팔린 상품만 봄(상품 n/전체), ' + (f'오늘은 주 1회 전체 확인이라 덜 팔린 상품은 {tail[5:].replace("-","/")}부터 본 리뷰도 들어감 · ' if tail else '월요일엔 덜 팔린 상품의 지난 한 주 리뷰도 같이 봄 · ') + '각 사이트 공개 리뷰 기준 · 리뷰 쓴 날짜 ' + lab + ' 하루치 · 답글 칸은 사이트에 판매자 답글이 보일 때만 \'완료\' (W컨셉은 못 읽음). 자동 발송 메일이에요.</p></div>')
open(os.path.join(out, 'body.html'), 'w', encoding='utf8').write('\n'.join(b))
open(os.path.join(out, 'subject.txt'), 'w', encoding='utf8').write(subj)
t = [subj, '']
for r in rows:
    t.append(f"[{'대응' if r['lv'] == 'R' else '확인'}] {r['chn']} · {r['pn']} · {r['op']} · {r['sc']}점 · {r['tx'][:120]} · {r['url']}")
open(os.path.join(out, 'body.txt'), 'w', encoding='utf8').write('\n'.join(t))
print('SUBJECT', subj)
print('SUMMARY', json.dumps({'total': total, 'flag': len(rows), 'R': nR, 'Y': nY, 'miss': miss, 'stat': stat}, ensure_ascii=False))
