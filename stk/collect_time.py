# 물류 발주 수집 시각 (국주 12/11): 평일 9시·13시 (실제로는 8:20~ / 13시 전후로 조금씩 다름), 주말 수집 안 함
# 현재고 파일의 미송·재고는 '직전 수집'까지 주문만 반영 → 재고 차감은 직전 수집 시각 이후 판매부터
import datetime as dt
SLOTS = ['13:00', '09:00']
def last_collect(snap):
    """snap 'YYYY-MM-DD HH:MM' (현재고 파일 받은 시각) → 직전 수집 'YYYY-MM-DD HH:MM'"""
    d = dt.datetime.strptime(snap[:16].replace('.', '-'), '%Y-%m-%d %H:%M')
    day = d.date(); hm = d.strftime('%H:%M')
    if day.weekday() < 5:
        for s in SLOTS:
            if hm >= s: return f'{day} {s}'
    day -= dt.timedelta(days=1)
    while day.weekday() >= 5: day -= dt.timedelta(days=1)
    return f'{day} 13:00'
if __name__ == '__main__':
    import sys; print(last_collect(sys.argv[1]))
