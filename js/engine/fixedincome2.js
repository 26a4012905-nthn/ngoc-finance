/* NFT Calculation Engine — Trái phiếu mở rộng (Giai đoạn 3):
 * YTC/YTW cho trái phiếu có quyền mua lại, trái phiếu lãi suất thả nổi (FRN), lợi nhuận nắm giữ (HPR), lịch thanh toán, chỉ số tín dụng tổ chức phát hành.
 */
(function (G) {
  'use strict';
  const NFT = G.NFT, E = NFT.engine, F = E.fixedIncome;
  const { isNum, fmt, pct, result, fail, inp, iso, dmy, parseDate, addMonths } = E;

  /* YTM, YTC từng ngày mua lại, YTW = thấp nhất (với nhà đầu tư) */
  function ytw(P, price, priceType, calls) {
    const base = { name: 'Yield to Worst', en: 'YTW', unit: '%', formula: 'YTW = min(YTM; YTC tại mọi ngày mua lại); YTC: tìm y sao cho Σ CF đến ngày mua lại (hoàn trả theo giá mua lại) chiết khấu = Giá' };
    const y0 = F.ytm(P, price, priceType);
    if (!y0.valid) return fail(base, 'Không tính được YTM: ' + y0.warnings.join(' '));
    const rows = [{ label: 'Đáo hạn ' + (P.mode === 'dates' ? dmy(P.maturity) : 'sau ' + P.years + ' năm'), y: y0.value, red: P.face }];
    const warns = [];
    const sched = P.mode === 'dates' ? F.schedule(P.settle, P.maturity, P.freq) : null;
    (calls || []).forEach((c) => {
      const red = (P.face * c.price) / 100;
      let Q;
      if (P.mode === 'dates') {
        if (!(parseDate(c.date) > parseDate(P.settle))) return;
        if (sched && !sched.coupons.some((d) => iso(d) === iso(c.date))) warns.push('Ngày mua lại ' + dmy(c.date) + ' không trùng ngày trả lãi — lịch dòng tiền được dựng lùi từ ngày mua lại (xấp xỉ).');
        Q = Object.assign({}, P, { maturity: c.date, redemption: red });
      } else { if (!(c.years > 0 && c.years < P.years)) return; Q = Object.assign({}, P, { years: c.years, redemption: red }); }
      const r = F.ytm(Q, price, priceType);
      rows.push({ label: 'Mua lại ' + (P.mode === 'dates' ? dmy(c.date) : 'sau ' + c.years + ' năm') + ' giá ' + fmt(c.price, 2) + '% mệnh giá', y: r.valid ? r.value : null, red });
    });
    const valid = rows.filter((r) => isNum(r.y));
    const worst = valid.reduce((a, b) => (b.y < a.y ? b : a));
    return result(Object.assign(base, { value: worst.y, inputs: [inp('Giá', price, 'đồng'), inp('Loại giá', priceType === 'clean' ? 'giá sạch' : 'giá dirty')], intermediates: { rows, worst }, steps: rows.map((r) => r.label + ': lợi suất = ' + (isNum(r.y) ? pct(r.y, 3) : 'N/A')).concat(['YTW = ' + pct(worst.y, 3) + ' (' + worst.label + ')']), warnings: warns.concat(['YTW giả định tổ chức phát hành thực hiện quyền theo hướng bất lợi nhất cho nhà đầu tư. Định giá quyền chọn mua lại đầy đủ (OAS, cây lãi suất) chưa triển khai.']) }));
  }

  /* FRN: coupon kỳ k = (lãi suất tham chiếu k + biên độ niêm yết)/f; chiết khấu theo (tham chiếu + discount margin) */
  function frn(P) {
    // P: { face, freq, years, refPath:[...] hoặc ref (số), quoted, dm, currentCoupon (tùy chọn, kỳ đầu đã cố định) }
    const f = P.freq, n = Math.round(P.years * f);
    const base = { name: 'Giá trái phiếu lãi suất thả nổi', en: 'Floating Rate Note', unit: 'đồng', formula: 'Giá = Σ CFₖ × Πⱼ≤ₖ 1/(1 + (refⱼ + DM)/f); CFₖ = Mệnh giá × (refₖ + QM)/f (+ Mệnh giá ở kỳ cuối)', method: 'Đường lãi suất tham chiếu do người dùng nhập (không phải dự báo)' };
    if (!(n >= 1) || ![P.face, P.quoted, P.dm].every(isNum)) return fail(base, 'Thiếu tham số (mệnh giá, kỳ hạn, biên độ niêm yết, discount margin).');
    const ref = (k) => (Array.isArray(P.refPath) && P.refPath.length ? P.refPath[Math.min(Math.floor(k / f), P.refPath.length - 1)] : P.ref);
    const price = (shiftRef, shiftDm) => {
      let df = 1, sum = 0;
      const flows = [];
      for (let k = 0; k < n; k++) {
        const r = ref(k) + shiftRef, rate = k === 0 && isNum(P.currentCoupon) ? P.currentCoupon : r + P.quoted;
        df /= 1 + (r + P.dm + shiftDm) / f;
        const cf = (P.face * rate) / f + (k === n - 1 ? P.face : 0);
        sum += cf * df; flows.push({ k: k + 1, ref: r, rate, cf, df, pv: cf * df });
      }
      return { sum, flows };
    };
    const p0 = price(0, 0), up = price(0.0001, 0).sum, dn = price(-0.0001, 0).sum, sUp = price(0, 0.0001).sum, sDn = price(0, -0.0001).sum;
    const effDur = (dn - up) / (2 * p0.sum * 0.0001), sprDur = (sDn - sUp) / (2 * p0.sum * 0.0001);
    const steps = ['Số kỳ = ' + n + '; QM = ' + pct(P.quoted, 2) + '; DM = ' + pct(P.dm, 2), 'Giá = Σ PV = ' + fmt(p0.sum, 2) + ' (' + pct(p0.sum / P.face, 3) + ' mệnh giá)', 'Duration hiệu dụng theo lãi suất tham chiếu (dịch chuyển song song ±1bp cả coupon và chiết khấu) = ' + fmt(effDur, 4), 'Spread duration (DM ±1bp) = ' + fmt(sprDur, 4), 'QM ' + (P.quoted > P.dm ? '>' : P.quoted < P.dm ? '<' : '=') + ' DM → giá ' + (P.quoted > P.dm ? 'cao hơn' : P.quoted < P.dm ? 'thấp hơn' : 'bằng') + ' mệnh giá'];
    return result(Object.assign(base, { value: p0.sum, steps, intermediates: { flows: p0.flows, effDur, sprDur }, inputs: [inp('Mệnh giá', P.face, 'đồng'), inp('Biên độ niêm yết QM', P.quoted), inp('Discount margin DM', P.dm), inp('Kỳ hạn', P.years, 'năm')], warnings: ['Ở Việt Nam, lãi suất tham chiếu thường là bình quân lãi suất tiết kiệm của một số ngân hàng — kiểm tra điều khoản phát hành cụ thể.', 'Rủi ro lãi suất của FRN chủ yếu nằm ở kỳ đã cố định lãi suất; rủi ro tín dụng thể hiện qua spread duration.'] }));
  }

  /* Lợi nhuận nắm giữ: mua hôm nay, bán sau H năm với lợi suất mới, tái đầu tư coupon */
  function hpr(P, h, yExit, reinvest) {
    const base = { name: 'Holding Period Return', unit: '%', formula: 'HPR = (Giá bán + Coupon nhận + Lãi tái đầu tư − Giá mua) / Giá mua; năm hóa = (1 + HPR)^(1/H) − 1' };
    const f = P.freq, k = Math.round(h * f), n = Math.round(P.years * f);
    if (!(k >= 1 && k <= n)) return fail(base, 'Thời gian nắm giữ phải từ 1 kỳ đến kỳ hạn còn lại và là bội số của kỳ trả lãi.');
    const buy = F.bond(Object.assign({}, P, { mode: 'years' }));
    const cpn = (P.face * P.coupon) / f;
    const sell = k === n ? 0 : F.bond(Object.assign({}, P, { mode: 'years', years: (n - k) / f, ytm: yExit })).value;
    let fvC = 0;
    for (let j = 1; j <= k; j++) fvC += cpn * Math.pow(1 + reinvest / f, k - j);
    const redeemed = k === n ? P.face : 0, total = sell + redeemed + fvC, r = total / buy.value - 1, ann = Math.pow(1 + r, 1 / (k / f)) - 1;
    return result(Object.assign(base, { value: ann, intermediates: { hpr: r, buy: buy.value, sell, fvC, coupons: cpn * k }, inputs: [inp('YTM mua', P.ytm), inp('YTM khi bán', yExit), inp('Thời gian nắm giữ', k / f, 'năm'), inp('Lãi suất tái đầu tư', reinvest)], steps: ['Giá mua (YTM ' + pct(P.ytm, 2) + ') = ' + fmt(buy.value, 2), 'Giá bán sau ' + fmt(k / f, 2) + ' năm (YTM ' + pct(yExit, 2) + ', còn ' + fmt((n - k) / f, 2) + ' năm) = ' + (k === n ? 'đáo hạn, nhận mệnh giá ' + fmt(P.face, 0) : fmt(sell, 2)), 'Coupon nhận ' + k + ' kỳ × ' + fmt(cpn, 2) + ' = ' + fmt(cpn * k, 2) + '; giá trị cuối kỳ khi tái đầu tư ' + pct(reinvest, 2) + ' = ' + fmt(fvC, 2), 'HPR = (' + fmt(sell + redeemed, 2) + ' + ' + fmt(fvC, 2) + ') / ' + fmt(buy.value, 2) + ' − 1 = ' + pct(r, 3), 'HPR năm hóa = ' + pct(ann, 3)] }));
  }

  /* Lịch thanh toán coupon/gốc trong N tháng tới cho danh sách trái phiếu đang nắm giữ */
  function calendar(holdings, from, months) {
    const end = addMonths(from, months), ev = [];
    holdings.forEach((h) => {
      const b = h.bond, S = F.schedule(from, b.maturity, b.freq);
      if (!S) return;
      S.coupons.forEach((d, i) => {
        if (d > end) return;
        const rate = b.type === 'FRN' ? (b.refRate || 0) + (b.margin || 0) : b.coupon, cpn = (b.face * rate) / b.freq;
        ev.push({ date: iso(d), code: b.code, kind: 'Trả lãi' + (b.type === 'FRN' ? ' (ước tính theo lãi suất tham chiếu hiện tại)' : ''), amount: cpn * h.qty });
        if (i === S.coupons.length - 1) ev.push({ date: iso(d), code: b.code, kind: 'Trả gốc', amount: b.face * h.qty });
      });
      (b.calls || []).forEach((c) => { if (parseDate(c.date) > parseDate(from) && parseDate(c.date) <= end) ev.push({ date: iso(c.date), code: b.code, kind: 'Ngày có thể mua lại trước hạn (giá ' + c.price + '%)', amount: null }); });
    });
    return ev.sort((a, b) => (a.date < b.date ? -1 : 1));
  }

  /* Chỉ số tín dụng tổ chức phát hành từ BCTC */
  function credit(c) {
    const R = E.ratios, ebitda = R.val(c, 'ebitda'), debt = R.val(c, 'debt'), nd = R.val(c, 'netDebt');
    const ds = (c.interestExp || 0) + (c.stDebt || 0);
    const items = [
      ['Nợ ròng / EBITDA', nd / ebitda, 'lần', 'Nợ ròng ' + fmt(nd) + ' / EBITDA ' + fmt(ebitda)],
      ['Khả năng trả lãi (EBIT / lãi vay)', R.val(c, 'ebit') / c.interestExp, 'lần', 'EBIT ' + fmt(R.val(c, 'ebit')) + ' / lãi vay ' + fmt(c.interestExp)],
      ['DSCR (đại diện)', ebitda / ds, 'lần', 'EBITDA ' + fmt(ebitda) + ' / (lãi vay ' + fmt(c.interestExp) + ' + vay ngắn hạn ' + fmt(c.stDebt) + ') — vay ngắn hạn dùng thay cho gốc đến hạn 12 tháng'],
      ['CFO / Nợ vay', isNum(c.cfo) ? c.cfo / debt : null, 'lần', 'CFO ' + fmt(c.cfo) + ' / nợ vay ' + fmt(debt)],
      ['Thanh toán hiện hành', c.currentAssets / c.currentLiab, 'lần', fmt(c.currentAssets) + ' / ' + fmt(c.currentLiab)],
      ['Nợ vay / VCSH', debt / c.equity, 'lần', fmt(debt) + ' / ' + fmt(c.equity)],
    ];
    return items.map(([name, v, unit, how]) => result({ name, value: isNum(v) ? v : null, valid: isNum(v), unit, formula: how, steps: [how + ' = ' + (isNum(v) ? fmt(v, 2) : 'N/A')], warnings: name.includes('DSCR') ? ['Biến đại diện: thiếu lịch trả nợ gốc chi tiết.'] : [] }));
  }

  E.fixedIncome2 = { ytw, frn, hpr, calendar, credit };
})(typeof window !== 'undefined' ? window : globalThis);
