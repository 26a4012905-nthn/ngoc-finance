/* NFT Calculation Engine — Phân tích ETF (Giai đoạn 3)
 * Chuyển các phép tính trước đây nằm trong views/etf.js vào Engine (nguyên tắc #5), giữ nguyên định nghĩa:
 * premium/discount, tracking difference, tracking error, GTGD bình quân, bid-ask spread bình quân.
 */
(function (G) {
  'use strict';
  const NFT = G.NFT, E = NFT.engine;
  const { isNum, fmt, pct, result, fail, inp, mean, stdev } = E;

  /* o: { code, px[], nav[], idx[], bars[] ({c,v}), spread[], fee, i0 (chỉ số bắt đầu kỳ), adtvN = 20, ppy = 252 } — các mảng cùng độ dài, cùng lịch ngày */
  function analyze(o) {
    const n = o.nav.length, i0 = o.i0 || 0, ppy = o.ppy || 252, N = o.adtvN || 20;
    const out = {};
    const ok = n >= 3 && o.px.length === n && o.idx.length === n && n - i0 >= 3 && [o.px[n - 1], o.nav[n - 1], o.nav[i0], o.idx[i0]].every((x) => x > 0);
    if (!ok) { const f = fail({ name: 'Phân tích ETF ' + (o.code || '') }, 'Chuỗi giá/NAV/chỉ số thiếu, không cùng độ dài hoặc có giá trị ≤ 0.'); return { valid: false, premNow: f, premAvg: f, td: f, te: f, adtv: f, spread: f, prem: [] }; }
    const prem = o.px.map((p, i) => p / o.nav[i] - 1).slice(i0);
    const pNow = o.px[n - 1] / o.nav[n - 1] - 1;
    out.premNow = result({ name: 'Premium/discount hiện tại', unit: '%', value: pNow, formula: 'Premium = Giá thị trường / NAV mỗi CCQ − 1', inputs: [inp('Giá thị trường', o.px[n - 1], 'đồng'), inp('NAV/CCQ', o.nav[n - 1], 'đồng')], steps: [fmt(o.px[n - 1], 0) + ' / ' + fmt(o.nav[n - 1], 0) + ' − 1 = ' + pct(pNow, 2)] });
    out.premAvg = result({ name: 'Premium/discount bình quân kỳ', unit: '%', value: mean(prem), formula: 'Trung bình (Giá / NAV − 1) các phiên trong kỳ', steps: ['Số phiên: ' + prem.length, 'Thấp nhất ' + pct(Math.min(...prem), 2) + ', cao nhất ' + pct(Math.max(...prem), 2), 'Bình quân = ' + pct(mean(prem), 2)], intermediates: { min: Math.min(...prem), max: Math.max(...prem) } });
    const navR = o.nav.slice(i0 + 1).map((v, k) => v / o.nav[i0 + k] - 1), idxR = o.idx.slice(i0 + 1).map((v, k) => v / o.idx[i0 + k] - 1);
    const diff = navR.map((r, k) => r - idxR[k]), sd = stdev(diff), te = sd * Math.sqrt(ppy);
    out.te = result({ name: 'Tracking Error', unit: '%', value: te, formula: 'TE = σ(R_NAV − R_chỉ số) × √' + ppy, steps: ['Số quan sát: ' + diff.length + ' ngày', 'σ chênh lệch lợi suất ngày = ' + pct(sd, 4), 'TE = ' + pct(sd, 4) + ' × √' + ppy + ' = ' + pct(te, 2)], warnings: ['Tính trên NAV (không phải giá thị trường) để tách khỏi premium/discount.'] });
    const navRet = o.nav[n - 1] / o.nav[i0] - 1, idxRet = o.idx[n - 1] / o.idx[i0] - 1, td = navRet - idxRet;
    out.td = result({ name: 'Tracking Difference', unit: '%', value: td, formula: 'TD = Lợi nhuận NAV − Lợi nhuận chỉ số (cùng kỳ)', inputs: [inp('NAV đầu kỳ', o.nav[i0]), inp('NAV cuối kỳ', o.nav[n - 1]), inp('Chỉ số đầu kỳ', o.idx[i0]), inp('Chỉ số cuối kỳ', o.idx[n - 1])], steps: ['Lợi nhuận NAV = ' + fmt(o.nav[n - 1], 0) + ' / ' + fmt(o.nav[i0], 0) + ' − 1 = ' + pct(navRet, 2), 'Lợi nhuận chỉ số = ' + fmt(o.idx[n - 1], 2) + ' / ' + fmt(o.idx[i0], 2) + ' − 1 = ' + pct(idxRet, 2), 'TD = ' + pct(navRet, 2) + ' − ' + pct(idxRet, 2) + ' = ' + pct(td, 2) + (isNum(o.fee) ? ' (phí quản lý ' + pct(o.fee, 2) + '/năm là một nguyên nhân)' : '')], intermediates: { navRet, idxRet } });
    const last = (o.bars || []).slice(-N), vals = last.map((b) => (b.c * b.v) / 1e9);
    out.adtv = last.length ? result({ name: 'Giá trị giao dịch bình quân ' + last.length + ' phiên', unit: 'tỷ đồng/phiên', value: mean(vals), formula: 'GTGD BQ = Trung bình (Giá đóng cửa × Khối lượng) / 10⁹', steps: ['Số phiên: ' + last.length, 'GTGD BQ = ' + fmt(mean(vals), 2) + ' tỷ đồng'], warnings: ['Ước tính bằng giá đóng cửa × khối lượng khớp lệnh (không gồm thỏa thuận).'] }) : fail({ name: 'GTGD bình quân' }, 'Thiếu dữ liệu khối lượng.');
    const sp = (o.spread || []).slice(-N).filter(isNum);
    out.spread = sp.length ? result({ name: 'Bid-ask spread bình quân ' + sp.length + ' phiên', unit: '%', value: mean(sp), formula: 'Spread = (Giá chào bán − Giá chào mua) / Giá giữa; lấy trung bình', steps: ['Bình quân ' + sp.length + ' phiên = ' + pct(mean(sp), 2)] }) : fail({ name: 'Bid-ask spread' }, 'Thiếu dữ liệu chào mua/chào bán.');
    return Object.assign(out, { valid: true, prem, navR, idxR, diff });
  }

  E.etf = { analyze };
})(typeof window !== 'undefined' ? window : globalThis);
