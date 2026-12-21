// 지그재그 직진배송 스캔 (12/21) — 파트너센터(partners.kakaostyle.com, 로브로브 로그인) 세 페이지에서 차례로 실행:
//   1) 직진배송 > 재고        https://partners.kakaostyle.com/shop/lovlovseoul/zigzin/stock?page=0&page_size=100&range_type=ALL
//   2) 직진배송 > 주문 검색    https://partners.kakaostyle.com/shop/lovlovseoul/zigzin/order   (기본 최근 1주일 — 더 길게 보려면 from=YYYYMMDD&to=YYYYMMDD, 최대 1개월)
//   3) 직진배송 > 입고 현황    (기본 입고예정일 최근 기간)
// 페이지마다 이 스크립트를 실행하면 sessionStorage 'zzscan' 에 그 부분이 쌓임 ('started' → window.__prog 'done 재고 N' 등).
// 셋 다 돌린 뒤: window.__ZZ = sessionStorage.zzscan  → 900자씩 읽어 그대로 이어 붙여 zz_scan.txt 로 저장 → python3 stk/zzd_build.py zzd.json --scan zz_scan.txt
// 구매자 이름·ID·주문자 정보는 읽지 않음. 재고는 한 번이라도 입고됐거나 최근 팔린 옵션만(미입고품절은 뺌).
(async () => {
  const W = ms => new Promise(r => setTimeout(r, ms)), T = e => e.innerText.replace(/\s+/g, ' ').trim();
  const P = location.pathname, now = new Date(Date.now() + 9 * 36e5).toISOString().slice(0, 16).replace('T', ' ');
  const read = () => { const hs = [...document.querySelectorAll('thead th')].map(T); const rows = [...document.querySelectorAll('tbody tr')].map(tr => [...tr.querySelectorAll('td')].map(T)).filter(t => t.length >= 5); return { hs, rows }; };
  const next = () => [...document.querySelectorAll('button')].find(b => b.getAttribute('aria-label') === '다음 페이지' || b.innerText.trim() === '다음 페이지');
  const total = () => { const m = [...document.querySelectorAll('h2,h3,h4')].map(T).join(' ').match(/\((\d[\d,]*)\s*건\)/); return m ? +m[1].replace(/,/g, '') : 0; };
  async function all(keyOf) {   // 다음 페이지를 누르고 첫 줄이 바뀔 때까지 기다림. 목록 제목의 (N건)만큼 모일 때까지 (멈추면 그만)
    const out = new Map(); let hs = [], first = '', stuck = 0;
    await W(500);
    for (let i = 0; i < 80; i++) {
      let r = read(); for (let k = 0; k < 10 && (!r.rows.length || keyOf(r.rows[0]) === first); k++) { await W(700); r = read(); }
      hs = r.hs; const n0 = out.size; r.rows.forEach(t => out.set(keyOf(t), t)); first = r.rows.length ? keyOf(r.rows[0]) : first;
      const tot = total(); window.__prog = 'reading ' + out.size + (tot ? '/' + tot : '');
      if (tot && out.size >= tot) break;
      stuck = out.size === n0 ? stuck + 1 : 0; if (stuck >= 2) break;
      let nx = next(); if (!nx || nx.disabled) { await W(1500); nx = next(); if (!nx || nx.disabled) break; }
      nx.click(); await W(900);
    }
    const tot = total(); if (tot && out.size < tot) window.__short = (window.__short || '') + ' ' + P.split('/').pop() + ' ' + out.size + '/' + tot;
    return { hs, rows: [...out.values()] };
  }
  window.__prog = 'started';
  try {
    const box = JSON.parse(sessionStorage.getItem('zzscanp') || '{}');
    if (/zigzin\/stock/.test(P)) {
      const { hs, rows } = await all(t => t[2]);
      const want = ['옵션번호', '상품명', '옵션정보', '재고상태', '판매 가능 수량', '옵션 판매 상태', '체험단용 재고', '광고 전용 재고', '입고 권장 수량', '입고 대기중 전표', '최근 7일 판매 수량', '장바구니 담은 고객수', '최근 입고일', '불량 재고 수량'];
      const ix = want.map(h => hs.indexOf(h));
      const keep = rows.filter(t => !/미입고품절/.test(t[hs.indexOf('재고상태')]) || +(t[hs.indexOf('최근 7일 판매 수량')] || 0) > 0);
      box.ZST = '##ZST ' + now + '\n' + want.join('\t') + '\n' + keep.map(t => ix.map(i => (t[i] || '').replace(/ 출력$/, '')).join('\t')).join('\n');
      window.__prog = 'done 재고 ' + rows.length + '줄 중 ' + keep.length + (window.__short ? ' · 덜 읽힘:' + window.__short : '');
    } else if (/zigzin\/order/.test(P)) {
      const { hs, rows } = await all(t => t[1]);
      const want = ['상품주문번호', '주문번호', '주문일시', '주문상태', '교환구분', '클레임상태', '상품명', '옵션 정보', '수량', '상품주문액', '쿠폰 할인 금액', '물류SKU'];
      const ix = want.map(h => hs.indexOf(h)), N = s => String(s || '').replace(/[원,\s]/g, '');
      const H = ['상품주문번호', '주문번호', '주문일시', '주문상태', '교환구분', '클레임상태', '상품명', '옵션정보', '수량', '상품주문액', '쿠폰할인', '물류SKU'];
      box.ZORD = '##ZORD\n' + H.join('\t') + '\n' + rows.filter(t => /^\d{10,}$/.test(t[1] || '')).map(t => ix.map((i, j) => j >= 9 && j <= 10 ? N(t[i]) : j === 2 ? String(t[i] || '').replace(/[.: ]/g, '').slice(0, 12) : (t[i] || '')).join('\t')).join('\n');
      window.__prog = 'done 주문 ' + rows.length + (window.__short ? ' · 덜 읽힘:' + window.__short : '');
    } else if (/warehoused_in/.test(P)) {
      const { hs, rows } = await all(t => t.slice(1, 8).join('|'));
      const want = ['패키지 번호', '입고전표', 'SKU 번호', '옵션번호', '입고 상태', '상품명', '옵션정보', '입고완료일', '실 입고 수량', '정상수량', '불량수량'];
      const ix = want.map(h => hs.indexOf(h));
      box.ZIN = '##ZIN\n' + want.join('\t') + '\n' + rows.map(t => ix.map(i => t[i] || '').join('\t')).join('\n');
      window.__prog = 'done 입고 ' + rows.length + (window.__short ? ' · 덜 읽힘:' + window.__short : '');
    } else { window.__prog = 'err 직진배송 재고·주문 검색·입고 현황 페이지에서 실행해 주세요'; return; }
    sessionStorage.setItem('zzscanp', JSON.stringify(box));
    window.__ZZ = ['ZST', 'ZORD', 'ZIN'].filter(k => box[k]).map(k => box[k]).join('\n') + '\n##END\n';
    sessionStorage.setItem('zzscan', window.__ZZ);
  } catch (e) { window.__prog = 'err ' + e.message; }
})();
'started';
