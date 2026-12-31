# 지그재그 직진 주문을 도윤 시트(확인용 코드 칸 있는 xlsx)로 zzd.json에 넣기 — 12/30(24) 도윤 요청
# 쓰는 법: python3 stk/zzd_sheet.py zzd.json 시트.xlsx --add 1 [--cancel 2] [--ret 3] [--stock stock.json]
#   --add N    : N번째 시트 줄을 직진 판매로 새로 넣음 (이미 있는 코드면 멈춤)
#   --cancel N : 이미 있는 줄이면 취소(X)로 바꾸고, 없으면 취소 줄로 새로 넣음 (취소 표시만, 판매에선 빠짐)
#   --ret N    : 이미 있는 줄의 상태만 반품(R)으로 (반품 화면 returns.html은 따로) + --retday YYYY-MM-DD 로 반품완료 확인일을 RD 에 적음(12/31: 12/30분부터 필수)
# 시트 칸 이름: 주문일 · 시각 · 상품명 · 옵션 · 장수 · 실결제금액 · 확인용 코드 (같은 주문 묶음 칸은 안 씀)
# 키 = 확인용 코드(상품주문번호 sha256 앞 8자리). 예전 줄(상품주문번호 키)은 같은 코드로 찾아서 상태만 바꿈.
# 주문 수: 새 줄은 줄마다 1건으로 셈(주문 해시 칸에 확인용 코드). 한 주문에 여러 상품이면 시트 주문 수와 맞는지 꼭 대조.
# 끝나면 stk/zzd_build.py(입력 없이)로 날짜별·옵션별 값을 다시 계산. 재고(av·tot·입고·asof)는 안 바뀜.
import sys, os, json, hashlib, subprocess, openpyxl
a = sys.argv[1:]; ZZ, XL = a[0], a[1]
opt_ = lambda f: int(a[a.index(f) + 1]) if f in a else None
ADD, CAN, RET = opt_('--add'), opt_('--cancel'), opt_('--ret')
RETDAY = a[a.index('--retday') + 1] if '--retday' in a else None
if RET and not RETDAY: raise SystemExit('--ret 쓰려면 --retday YYYY-MM-DD (반품완료 확인일) 필요')
STOCK = a[a.index('--stock') + 1] if '--stock' in a else 'stock.json'
HERE = os.path.dirname(os.path.abspath(__file__)); B = os.path.join(HERE, 'zzd_build.py')
src = open(B, encoding='utf-8').read(); G = {}
sys.argv = ['x', ZZ, '--stock', STOCK]; exec(src[:src.index('\nold = {}')], G)
clean, opt, mult = G['clean'], G['opt'], G['mult']
code = lambda k: hashlib.sha256(str(k).encode()).hexdigest()[:8]
z = json.load(open(ZZ, encoding='utf-8')); L = z['L']
BYC = {k if len(k) == 8 else code(k): k for k in L}
wb = openpyxl.load_workbook(XL, read_only=True)
def rows(n):
    R = list(wb.worksheets[n - 1].iter_rows(values_only=True)); H = [str(x or '').strip() for x in R[0]]
    ix = {h: i for i, h in enumerate(H)}
    for h in ('주문일', '시각', '상품명', '옵션', '장수', '실결제금액', '확인용 코드'): assert h in ix, f'{n}번 시트에 {h} 칸 없음'
    return [{h: r[ix[h]] for h in ix} for r in R[1:] if r and r[ix['확인용 코드']]]
def new(r, st):
    cd = str(r['확인용 코드']).strip(); assert cd not in BYC, f'이미 있는 줄 {cd}'
    nm = str(r['상품명']); c, s = opt(r['옵션'], nm)
    L[cd] = [str(r['주문일'])[:10], str(r['시각'])[:5], cd, clean(nm), c, s, int(r['장수']) * mult(nm), int(r['실결제금액']), st]; BYC[cd] = cd
    return L[cd]
n = [0, 0, 0, 0]
if ADD:
    for r in rows(ADD): new(r, ''); n[0] += 1
if CAN:
    for r in rows(CAN):
        cd = str(r['확인용 코드']).strip()
        if cd in BYC:
            v = L[BYC[cd]]; assert v[0] == str(r['주문일'])[:10] and v[7] == int(r['실결제금액']), (cd, v); v[8] = 'X'; n[1] += 1
        else: new(r, 'X'); n[2] += 1
if RET:
    for r in rows(RET):
        v = L[BYC[str(r['확인용 코드']).strip()]]; assert v[0] == str(r['주문일'])[:10] and v[7] == int(r['실결제금액']), v
        if v[8] == 'X': raise SystemExit(f'취소 줄을 반품으로 바꾸려 함: {v[:2]} {v[3]}')
        v[8] = 'R'; n[3] += 1; z.setdefault('RD', {})[BYC[str(r['확인용 코드']).strip()]] = RETDAY
json.dump(z, open(ZZ, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print(f'새 판매 {n[0]} · 취소로 바꿈 {n[1]} · 취소 새 줄 {n[2]} · 반품 상태 {n[3]}')
subprocess.run([sys.executable, B, ZZ, '--stock', STOCK], check=True)
