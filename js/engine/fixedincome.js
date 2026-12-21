/* NFT Calculation Engine — Trái phiếu coupon cố định
 * Hai chế độ: (1) kỳ hạn theo năm, định giá tại ngày trả coupon; (2) theo ngày thanh toán/đáo hạn,
 * Actual/Actual (ICMA) cho phần kỳ lẻ và lãi dồn tích. Lợi suất: quy ước kép theo tần suất trả lãi.
 */
(function (G) {
  'use strict';
  const NFT = G.NFT, E = NFT.engine;
  const { isNum, fmt, pct, result, fail, inp, bisect, parseDate, dayDiff, addMonths, iso, dmy } = E;

  // Lịch dòng tiền theo ngày: lùi từ ngày đáo hạn theo 12/f tháng
  function schedule(settle, maturity, f) {
    const s = parseDate(settle), m = parseDate(maturity), step = 12 / f;
    if (!s || !m || m <= s) return null;
    const dates = [];
    let k = 0, d = m;
    while (d > s) { dates.unshift(d); k++; d = addMonths(m, -step * k); }
    return { prev: d, coupons: dates };
  }

  function bond(P) {
    // P: { face, coupon (năm), freq, ytm, mode:'years'|'dates', years, settle, maturity }
    const f = P.freq, cpn = (P.face * P.coupon) / f, y = P.ytm, red = isNum(P.redemption) ? P.redemption : P.face;
    const base = { name: 'Giá trái phiếu', en: 'Bond Price', unit: 'đồng', formula: 'Giá = Σ CFₖ / (1 + y/f)^tₖ (tₖ tính theo số kỳ trả lãi)', method: P.mode === 'dates' ? 'Actual/Actual (ICMA), lợi suất kép theo kỳ' : 'Định giá tại ngày trả coupon' };
    const inputs = [inp('Mệnh giá', P.face, 'đồng'), inp('Lãi suất coupon/năm', P.coupon), inp('Số lần trả lãi/năm f', f), inp('Lợi suất yêu cầu y (YTM)', y)];
    if (![P.face, P.coupon, f, y].every(isNum) || P.face <= 0 || ![1, 2, 4, 12].includes(f)) return fail(Object.assign(base, { inputs }), 'Tham số không hợp lệ (mệnh giá > 0, f ∈ {1,2,4,12}).');
    if (y <= -f) return fail(Object.assign(base, { inputs }), 'Lợi suất quá thấp: (1 + y/f) ≤ 0.');
    let flows = [], w = 1, ai = 0, prevDate = null, steps = [], aiDays = 0, perDays = 0;
    if (P.mode === 'dates') {
      const S = schedule(P.settle, P.maturity, f);
      inputs.push(inp('Ngày thanh toán', dmy(P.settle)), inp('Ngày đáo hạn', dmy(P.maturity)));
      if (!S) return fail(Object.assign(base, { inputs }), 'Ngày đáo hạn phải sau ngày thanh toán (trái phiếu đã đáo hạn không định giá được).');
      prevDate = S.prev;
      perDays = dayDiff(S.prev, S.coupons[0]); aiDays = dayDiff(S.prev, P.settle);
      w = (perDays - aiDays) / perDays; ai = cpn * (aiDays / perDays);
      flows = S.coupons.map((d, k) => ({ k: k + 1, date: iso(d), t: w + k, cf: cpn + (k === S.coupons.length - 1 ? red : 0) }));
      steps.push('Kỳ coupon hiện tại: ' + dmy(S.prev) + ' → ' + dmy(S.coupons[0]) + ' (' + perDays + ' ngày); đã trôi qua ' + aiDays + ' ngày → phần kỳ lẻ w = ' + (perDays - aiDays) + '/' + perDays + ' = ' + fmt(w, 6));
    } else {
      const n = Math.round(P.years * f);
      inputs.push(inp('Kỳ hạn còn lại', P.years, 'năm'));
      if (!(n >= 1)) return fail(Object.assign(base, { inputs }), 'Kỳ hạn phải ≥ 1 kỳ trả lãi.');
      flows = Array.from({ length: n }, (_, k) => ({ k: k + 1, date: 'Kỳ ' + (k + 1), t: k + 1, cf: cpn + (k === n - 1 ? red : 0) }));
    }
    const r = y / f;
    let dirty = 0, macN = 0, cx = 0;
    flows.forEach((x) => { x.df = 1 / Math.pow(1 + r, x.t); x.pv = x.cf * x.df; dirty += x.pv; macN += x.t * x.pv; cx += x.cf * x.t * (x.t + 1) / Math.pow(1 + r, x.t + 2); });
    const clean = dirty - ai;
    const mac = macN / dirty / f, mod = mac / (1 + r), conv = cx / dirty / (f * f), dv01 = mod * dirty * 0.0001, cy = (P.face * P.coupon) / clean;
    steps.push('Coupon mỗi kỳ = ' + fmt(P.face, 0) + ' × ' + pct(P.coupon) + ' / ' + f + ' = ' + fmt(cpn, 2));
    steps.push('Lợi suất mỗi kỳ = ' + pct(y, 4) + ' / ' + f + ' = ' + pct(r, 4));
    steps.push('Giá (dirty) = Σ PV = ' + flows.map((x) => fmt(x.pv, 2)).slice(0, 6).join(' + ') + (flows.length > 6 ? ' + …' : '') + ' = ' + fmt(dirty, 2));
    if (P.mode === 'dates') steps.push('Lãi dồn tích = ' + fmt(cpn, 2) + ' × ' + aiDays + '/' + perDays + ' = ' + fmt(ai, 2), 'Giá sạch (clean) = ' + fmt(dirty, 2) + ' − ' + fmt(ai, 2) + ' = ' + fmt(clean, 2));
    steps.push('Macaulay Duration = Σ(tₖ × PVₖ) / Giá / f = ' + fmt(mac, 4) + ' năm', 'Modified Duration = ' + fmt(mac, 4) + ' / (1 + ' + pct(r, 4) + ') = ' + fmt(mod, 4), 'Convexity = Σ[CFₖ × tₖ(tₖ+1)/(1+r)^(tₖ+2)] / (Giá × f²) = ' + fmt(conv, 4), 'DV01 = ModDur × Giá × 0,0001 = ' + fmt(dv01, 4) + ' đồng', 'Current Yield = Coupon năm / Giá sạch = ' + pct(cy, 3));
    return result(Object.assign(base, { value: dirty, inputs, steps, intermediates: { flows, dirty, clean, ai, macaulay: mac, modified: mod, convexity: conv, dv01, currentYield: cy, couponPerPeriod: cpn, w, prevDate: prevDate ? iso(prevDate) : null } }));
  }
  function ytm(P, price, priceType) {
    const base = { name: 'Lợi suất đáo hạn (YTM)', en: 'Yield to Maturity', unit: '%', formula: 'Tìm y sao cho Σ CFₖ/(1 + y/f)^tₖ = Giá (' + (priceType === 'clean' ? 'giá sạch + lãi dồn tích' : 'giá dirty') + ')', method: 'Chia đôi khoảng (bisection) trên [−50%; 200%], sai số < 10⁻¹⁰' };
    if (!isNum(price) || price <= 0) return fail(base, 'Giá phải dương.');
    const fn = (y) => { const r = bond(Object.assign({}, P, { ytm: y })); return r.valid ? (priceType === 'clean' ? r.intermediates.clean : r.value) - price : NaN; };
    const b = bisect(fn, -0.5, 2, 1e-10);
    if (!b.ok) return fail(Object.assign(base, { inputs: [inp('Giá', price, 'đồng')] }), 'Không tìm được nghiệm YTM trong khoảng [−50%; 200%].');
    return result(Object.assign(base, { value: b.x, inputs: [inp('Giá', price, 'đồng'), inp('Mệnh giá', P.face, 'đồng'), inp('Coupon', P.coupon)], steps: ['Hàm mục tiêu: f(y) = Giá lý thuyết(y) − Giá quan sát', 'Bisection hội tụ sau ' + b.it + ' vòng lặp', 'YTM = ' + pct(b.x, 4) + ' (lợi suất danh nghĩa năm, ghép lãi ' + P.freq + ' lần/năm)'] }));
  }
  function priceChangeApprox(mod, conv, price, dy) {
    const v = price * (-mod * dy + 0.5 * conv * dy * dy);
    return result({ name: 'Thay đổi giá ước tính', unit: 'đồng', value: v, formula: 'ΔP ≈ P × (−ModDur × Δy + ½ × Convexity × Δy²)', steps: ['ΔP ≈ ' + fmt(price, 2) + ' × (−' + fmt(mod, 4) + ' × ' + pct(dy) + ' + 0,5 × ' + fmt(conv, 4) + ' × ' + pct(dy) + '²) = ' + fmt(v, 2)] });
  }

  E.fixedIncome = { schedule, bond, ytm, priceChangeApprox };
})(typeof window !== 'undefined' ? window : globalThis);
