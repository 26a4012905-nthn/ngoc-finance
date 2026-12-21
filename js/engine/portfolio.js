/* NFT Calculation Engine — Giá trị thời gian của tiền, hiệu suất quỹ/danh mục, quản trị gia sản */
(function (G) {
  'use strict';
  const NFT = G.NFT, E = NFT.engine;
  const { isNum, fmt, pct, result, fail, inp, mean, stdev, covariance, variance, bisect, scanRoots, dayDiff, parseDate, rng, randn, percentile } = E;

  // ---- TVM ----
  function fv(pv, r, n, pmt = 0) {
    const v = r === 0 ? pv + pmt * n : pv * Math.pow(1 + r, n) + (pmt * (Math.pow(1 + r, n) - 1)) / r;
    return result({ name: 'Giá trị tương lai (FV)', value: v, formula: 'FV = PV × (1 + r)ⁿ + PMT × [(1 + r)ⁿ − 1] / r', inputs: [inp('PV', pv), inp('r mỗi kỳ', r), inp('n', n, 'kỳ'), inp('PMT cuối kỳ', pmt)], steps: ['FV = ' + fmt(pv) + ' × (1 + ' + pct(r, 4) + ')^' + n + (pmt ? ' + ' + fmt(pmt) + ' × [(1 + ' + pct(r, 4) + ')^' + n + ' − 1] / ' + pct(r, 4) : '') + ' = ' + fmt(v)] });
  }
  function pv(fvv, r, n, pmt = 0) {
    if (r <= -1) return fail({ name: 'PV' }, 'r phải > −100%.');
    const v = r === 0 ? fvv + pmt * n : fvv / Math.pow(1 + r, n) + (pmt * (1 - Math.pow(1 + r, -n))) / r;
    return result({ name: 'Giá trị hiện tại (PV)', value: v, formula: 'PV = FV / (1 + r)ⁿ + PMT × [1 − (1 + r)⁻ⁿ] / r', inputs: [inp('FV', fvv), inp('r mỗi kỳ', r), inp('n', n, 'kỳ'), inp('PMT cuối kỳ', pmt)], steps: ['PV = ' + fmt(fvv) + ' / (1 + ' + pct(r, 4) + ')^' + n + (pmt ? ' + ' + fmt(pmt) + ' × [1 − (1 + ' + pct(r, 4) + ')^−' + n + '] / ' + pct(r, 4) : '') + ' = ' + fmt(v)] });
  }
  function pmt(pvv, r, n, fvv = 0) {
    if (!(n > 0)) return fail({ name: 'PMT' }, 'n phải > 0.');
    const v = r === 0 ? (pvv + fvv) / n : (r * (pvv * Math.pow(1 + r, n) + fvv)) / (Math.pow(1 + r, n) - 1);
    return result({ name: 'Khoản thanh toán đều (PMT)', value: v, formula: 'PMT = r × [PV × (1 + r)ⁿ + FV] / [(1 + r)ⁿ − 1]', inputs: [inp('PV (khoản vay)', pvv), inp('r mỗi kỳ', r), inp('n', n, 'kỳ'), inp('FV còn lại', fvv)], steps: ['PMT = ' + pct(r, 4) + ' × [' + fmt(pvv) + ' × (1 + ' + pct(r, 4) + ')^' + n + ' + ' + fmt(fvv) + '] / [(1 + ' + pct(r, 4) + ')^' + n + ' − 1] = ' + fmt(v)] });
  }
  function npv(rate, flows) {
    if (rate <= -1) return fail({ name: 'NPV' }, 'Lãi suất chiết khấu phải > −100%.');
    const parts = flows.map((cf, t) => cf / Math.pow(1 + rate, t)), v = parts.reduce((a, b) => a + b, 0);
    return result({ name: 'NPV', value: v, formula: 'NPV = Σ CFₜ / (1 + r)ᵗ, t = 0…n', inputs: flows.map((cf, t) => inp('CF' + t, cf)).concat([inp('r', rate)]), steps: parts.map((p, t) => 'PV(CF' + t + ') = ' + fmt(flows[t]) + ' / (1 + ' + pct(rate) + ')^' + t + ' = ' + fmt(p)).concat(['NPV = ' + fmt(v)]) });
  }
  function irr(flows) {
    const base = { name: 'IRR', unit: '%', formula: 'Tìm r sao cho Σ CFₜ / (1 + r)ᵗ = 0', method: 'Quét đổi dấu trên (−99%; 1000%] rồi chia đôi khoảng' };
    const signs = flows.filter((x) => x !== 0).map(Math.sign);
    const changes = signs.reduce((s, x, i) => s + (i > 0 && x !== signs[i - 1] ? 1 : 0), 0);
    if (changes === 0) return fail(Object.assign(base, { inputs: flows.map((cf, t) => inp('CF' + t, cf)) }), 'Dòng tiền không đổi dấu: IRR không tồn tại.');
    const f = (r) => flows.reduce((s, cf, t) => s + cf / Math.pow(1 + r, t), 0);
    const roots = scanRoots(f, -0.99, 10, 20000);
    const warns = [];
    if (changes > 1) warns.push('Dòng tiền đổi dấu ' + changes + ' lần: theo quy tắc dấu Descartes có thể có tới ' + changes + ' nghiệm.');
    if (!roots.length) return fail(Object.assign(base, { warnings: warns }), 'Không tìm thấy nghiệm IRR trong khoảng (−99%; 1000%].');
    if (roots.length > 1) warns.push('Tìm thấy ' + roots.length + ' nghiệm: ' + roots.map((x) => pct(x)).join('; ') + ' — IRR không duy nhất, nên dùng NPV/MIRR.');
    return result(Object.assign(base, { value: roots[0], inputs: flows.map((cf, t) => inp('CF' + t, cf)), warnings: warns, intermediates: { roots, signChanges: changes }, steps: ['Số lần đổi dấu dòng tiền: ' + changes, 'Nghiệm: ' + roots.map((x) => pct(x, 4)).join('; '), 'Kiểm tra: NPV tại IRR = ' + fmt(f(roots[0]), 6)] }));
  }
  function xirr(items) {
    // items: [{date, cf}]
    const base = { name: 'XIRR', unit: '%/năm', formula: 'Tìm r sao cho Σ CFᵢ / (1 + r)^((dᵢ − d₀)/365) = 0', method: 'Quy ước 365 ngày (như Excel XIRR)' };
    const d0 = items[0] && parseDate(items[0].date);
    if (!d0 || items.some((x) => !parseDate(x.date) || !isNum(x.cf))) return fail(base, 'Ngày hoặc dòng tiền không hợp lệ.');
    const ts = items.map((x) => dayDiff(items[0].date, x.date) / 365);
    const f = (r) => items.reduce((s, x, i) => s + x.cf / Math.pow(1 + r, ts[i]), 0);
    if (!items.some((x) => x.cf > 0) || !items.some((x) => x.cf < 0)) return fail(base, 'Cần ít nhất một dòng tiền âm và một dòng tiền dương.');
    const roots = scanRoots(f, -0.99, 10, 20000);
    if (!roots.length) return fail(base, 'Không tìm thấy nghiệm.');
    return result(Object.assign(base, { value: roots[0], inputs: items.map((x) => inp(x.date, x.cf)), warnings: roots.length > 1 ? ['Có nhiều nghiệm: ' + roots.map((x) => pct(x)).join('; ')] : [], intermediates: { roots }, steps: items.map((x, i) => x.date + ': t = ' + fmt(ts[i], 4) + ' năm, CF = ' + fmt(x.cf)).concat(['XIRR = ' + pct(roots[0], 4)]) }));
  }
  function cagr(v0, v1, years) {
    const base = { name: 'CAGR', unit: '%', formula: 'CAGR = (V₁/V₀)^(1/n) − 1' };
    if (!(v0 > 0) || !(v1 > 0) || !(years > 0)) return fail(base, 'Giá trị đầu/cuối và số năm phải dương.');
    const v = Math.pow(v1 / v0, 1 / years) - 1;
    return result(Object.assign(base, { value: v, inputs: [inp('V₀', v0), inp('V₁', v1), inp('n', years, 'năm')], steps: ['(' + fmt(v1) + ' / ' + fmt(v0) + ')^(1/' + fmt(years, 4) + ') − 1 = ' + pct(v)] }));
  }

  // ---- Hiệu suất chuỗi NAV ----
  function maxDrawdown(vals, dates) {
    let peak = vals[0], pi = 0, mdd = 0, from = 0, to = 0;
    vals.forEach((v, i) => { if (v > peak) { peak = v; pi = i; } const dd = v / peak - 1; if (dd < mdd) { mdd = dd; from = pi; to = i; } });
    return { mdd, peakIdx: from, troughIdx: to, peakDate: dates ? dates[from] : null, troughDate: dates ? dates[to] : null };
  }
  function seriesStats(dates, vals, bench, rfAnnual, ppy) {
    ppy = ppy || 252;
    const n = vals.length;
    if (n < 3) return null;
    const rets = vals.slice(1).map((v, i) => v / vals[i] - 1);
    const years = dayDiff(dates[0], dates[n - 1]) / 365.25;
    const total = vals[n - 1] / vals[0] - 1;
    const cg = years > 0 ? Math.pow(vals[n - 1] / vals[0], 1 / years) - 1 : null;
    const vol = stdev(rets) * Math.sqrt(ppy);
    const rfP = rfAnnual / ppy, annMean = mean(rets) * ppy;
    const sharpe = vol > 0 ? (annMean - rfAnnual) / vol : null;
    const down = rets.map((r) => Math.min(r - rfP, 0));
    const dd = Math.sqrt(down.reduce((s, x) => s + x * x, 0) / rets.length) * Math.sqrt(ppy);
    const sortino = dd > 0 ? (annMean - rfAnnual) / dd : null;
    const md = maxDrawdown(vals, dates);
    const out = { n, years, total, cagr: cg, vol, annMean, sharpe, sortino, downsideDev: dd, mdd: md, rets };
    if (bench && bench.length === n) {
      const br = bench.slice(1).map((v, i) => v / bench[i] - 1);
      const beta = covariance(rets, br) / variance(br);
      const alpha = (mean(rets) - rfP - beta * (mean(br) - rfP)) * ppy;
      const diff = rets.map((r, i) => r - br[i]);
      const te = stdev(diff) * Math.sqrt(ppy);
      out.bench = { total: bench[n - 1] / bench[0] - 1, cagr: years > 0 ? Math.pow(bench[n - 1] / bench[0], 1 / years) - 1 : null, beta, alpha, te, ir: te > 0 ? (mean(diff) * ppy) / te : null, trackingDiff: (bench[n - 1] / bench[0] - 1) - total };
    }
    return out;
  }
  function seriesStatsResult(dates, vals, bench, rf, ppy, name) {
    const s = seriesStats(dates, vals, bench, rf, ppy);
    if (!s) return fail({ name: 'Hiệu suất ' + name }, 'Cần ít nhất 3 quan sát NAV.');
    const steps = [
      'Số quan sát: ' + s.n + ' (' + fmt(s.years, 2) + ' năm, quy ước ' + ppy + ' kỳ/năm)',
      'Tổng lợi nhuận = NAV cuối / NAV đầu − 1 = ' + fmt(vals[s.n - 1]) + ' / ' + fmt(vals[0]) + ' − 1 = ' + pct(s.total),
      'CAGR = (1 + ' + pct(s.total) + ')^(1/' + fmt(s.years, 3) + ') − 1 = ' + pct(s.cagr),
      'Độ biến động năm = σ(lợi suất kỳ) × √' + ppy + ' = ' + pct(s.vol),
      'Sharpe = (TB lợi suất năm hóa ' + pct(s.annMean) + ' − Rf ' + pct(rf) + ') / ' + pct(s.vol) + ' = ' + fmt(s.sharpe, 3),
      'Sortino = (' + pct(s.annMean) + ' − ' + pct(rf) + ') / Downside deviation ' + pct(s.downsideDev) + ' = ' + fmt(s.sortino, 3),
      'Maximum Drawdown = ' + pct(s.mdd.mdd) + ' (đỉnh ' + s.mdd.peakDate + ' → đáy ' + s.mdd.troughDate + ')',
    ];
    if (s.bench) steps.push('Beta vs benchmark = Cov/Var = ' + fmt(s.bench.beta, 3), 'Alpha Jensen (năm hóa) = ' + pct(s.bench.alpha), 'Tracking Error = σ(R − Rb) × √' + ppy + ' = ' + pct(s.bench.te), 'Information Ratio = ' + fmt(s.bench.ir, 3));
    return result({ name: 'Hiệu suất ' + name, value: s.cagr, unit: '%', formula: 'Xem từng bước', intermediates: s, steps, warnings: ['Hiệu suất giá NAV: đã phản ánh phí quản lý trong NAV — không trừ phí lần nữa. Nếu quỹ có phân phối, cần NAV điều chỉnh để ra Total Return.', 'Hiệu suất quá khứ không đảm bảo kết quả tương lai.'] });
  }

  // ---- Quản trị gia sản ----
  function personalFinance(p) {
    const A = p.assets.reduce((s, x) => s + (+x.v || 0), 0), L = p.liabs.reduce((s, x) => s + (+x.v || 0), 0);
    const liquid = p.assets.filter((x) => x.liquid).reduce((s, x) => s + (+x.v || 0), 0);
    const inc = p.income, ess = p.essential, disc = p.discretionary, debtPay = p.debtPayment;
    const surplus = inc - ess - disc - debtPay;
    const out = {};
    out.netWorth = result({ name: 'Tài sản ròng', unit: 'triệu đồng', value: A - L, formula: 'Tài sản ròng = Tổng tài sản − Tổng nợ', inputs: p.assets.map((x) => inp(x.name, +x.v, 'triệu đồng')).concat(p.liabs.map((x) => inp('Nợ: ' + x.name, +x.v, 'triệu đồng'))), steps: ['Tổng tài sản = ' + fmt(A, 0), 'Tổng nợ = ' + fmt(L, 0), 'Tài sản ròng = ' + fmt(A, 0) + ' − ' + fmt(L, 0) + ' = ' + fmt(A - L, 0) + ' triệu đồng'] });
    out.surplus = result({ name: 'Dòng tiền thặng dư/tháng', unit: 'triệu đồng', value: surplus, formula: 'Thu nhập − Chi thiết yếu − Chi linh hoạt − Trả nợ', steps: [fmt(inc, 1) + ' − ' + fmt(ess, 1) + ' − ' + fmt(disc, 1) + ' − ' + fmt(debtPay, 1) + ' = ' + fmt(surplus, 1)] });
    out.savingsRate = inc > 0 ? result({ name: 'Tỷ lệ tiết kiệm', unit: '%', value: surplus / inc, formula: 'Dòng tiền thặng dư / Thu nhập', steps: [fmt(surplus, 1) + ' / ' + fmt(inc, 1) + ' = ' + pct(surplus / inc)] }) : fail({ name: 'Tỷ lệ tiết kiệm' }, 'Thu nhập = 0.');
    out.dti = inc > 0 ? result({ name: 'Tỷ lệ trả nợ/thu nhập (DTI)', unit: '%', value: debtPay / inc, formula: 'Khoản trả nợ hàng tháng / Thu nhập hàng tháng', steps: [fmt(debtPay, 1) + ' / ' + fmt(inc, 1) + ' = ' + pct(debtPay / inc)] }) : fail({ name: 'DTI' }, 'Thu nhập = 0.');
    out.debtRatio = A > 0 ? result({ name: 'Tỷ lệ nợ/tài sản', unit: '%', value: L / A, formula: 'Tổng nợ / Tổng tài sản', steps: [fmt(L, 0) + ' / ' + fmt(A, 0) + ' = ' + pct(L / A)] }) : fail({ name: 'Tỷ lệ nợ/tài sản' }, 'Tổng tài sản = 0.');
    const monthlyNeed = ess + debtPay;
    out.emergency = monthlyNeed > 0 ? result({ name: 'Số tháng chi tiêu thiết yếu được tài sản thanh khoản bao phủ', unit: 'tháng', value: liquid / monthlyNeed, formula: 'Tài sản thanh khoản / (Chi thiết yếu + Trả nợ hàng tháng)', steps: [fmt(liquid, 0) + ' / (' + fmt(ess, 1) + ' + ' + fmt(debtPay, 1) + ') = ' + fmt(liquid / monthlyNeed, 1) + ' tháng', 'Mục tiêu quỹ dự phòng ' + p.emergencyTarget + ' tháng = ' + fmt(monthlyNeed * p.emergencyTarget, 0) + ' triệu đồng'], warnings: ['Tài sản thanh khoản dùng cho quỹ dự phòng không được tính trùng vào các mục tiêu khác.'] }) : fail({ name: 'Quỹ dự phòng' }, 'Chi thiết yếu = 0.');
    return out;
  }
  function goalPlan(g) {
    // g: {cost (hiện giá, triệu), years, inflation, current, ret}
    const fvCost = g.cost * Math.pow(1 + g.inflation, g.years);
    const fvCur = g.current * Math.pow(1 + g.ret, g.years);
    const gap = fvCost - fvCur, n = g.years * 12, r = Math.pow(1 + g.ret, 1 / 12) - 1;
    const monthly = gap <= 0 ? 0 : r === 0 ? gap / n : (gap * r) / (Math.pow(1 + r, n) - 1);
    return result({ name: 'Số tiền cần tích lũy mỗi tháng', unit: 'triệu đồng/tháng', value: monthly, formula: 'Chi phí tương lai = Chi phí hiện tại × (1 + lạm phát)ⁿ; Khoản thiếu = Chi phí tương lai − FV(tài sản hiện có); PMT = Khoản thiếu × r / [(1 + r)^m − 1]', inputs: [inp('Chi phí theo giá hiện tại', g.cost, 'triệu đồng'), inp('Số năm', g.years, 'năm'), inp('Lạm phát giả định', g.inflation), inp('Tài sản đã dành cho mục tiêu', g.current, 'triệu đồng'), inp('Lợi suất kỳ vọng giả định', g.ret)], steps: ['Chi phí tương lai = ' + fmt(g.cost, 0) + ' × (1 + ' + pct(g.inflation) + ')^' + g.years + ' = ' + fmt(fvCost, 1), 'Giá trị tương lai tài sản hiện có = ' + fmt(g.current, 0) + ' × (1 + ' + pct(g.ret) + ')^' + g.years + ' = ' + fmt(fvCur, 1), 'Khoản thiếu = ' + fmt(fvCost, 1) + ' − ' + fmt(fvCur, 1) + ' = ' + fmt(gap, 1), 'Lợi suất tháng tương đương r = (1 + ' + pct(g.ret) + ')^(1/12) − 1 = ' + pct(r, 4), 'Tích lũy cuối mỗi tháng = ' + fmt(gap, 1) + ' × ' + pct(r, 4) + ' / [(1 + ' + pct(r, 4) + ')^' + n + ' − 1] = ' + fmt(monthly, 2)], intermediates: { fvCost, fvCur, gap }, warnings: ['Lợi suất và lạm phát là giả định của người dùng, không phải dự báo.'] });
  }
  function portfolioRisk(w, mu, sig, corr) {
    const k = w.length, tw = w.reduce((a, b) => a + b, 0);
    if (Math.abs(tw - 1) > 1e-6) return fail({ name: 'Lợi nhuận/rủi ro danh mục' }, 'Tổng tỷ trọng = ' + pct(tw, 1) + ' (phải bằng 100%).');
    let er = 0, v = 0;
    for (let i = 0; i < k; i++) { er += w[i] * mu[i]; for (let j = 0; j < k; j++) v += w[i] * w[j] * sig[i] * sig[j] * corr[i][j]; }
    return result({ name: 'Lợi nhuận kỳ vọng và độ biến động danh mục', value: er, unit: '%', formula: 'E(Rp) = Σ wᵢ E(Rᵢ); σp² = Σᵢ Σⱼ wᵢ wⱼ σᵢ σⱼ ρᵢⱼ', intermediates: { er, vol: Math.sqrt(v) }, steps: ['E(Rp) = ' + w.map((x, i) => pct(x, 0) + ' × ' + pct(mu[i], 1)).join(' + ') + ' = ' + pct(er), 'σp = √' + fmt(v, 6) + ' = ' + pct(Math.sqrt(v))], warnings: ['Lợi nhuận kỳ vọng, độ biến động và tương quan là giả định nhập vào; kết quả không phải dự báo chắc chắn.'] });
  }
  function monteCarlo(o) {
    // o: {start, monthly, years, mu, vol, sims, seed}
    const r = rng(o.seed || 1), months = o.years * 12, mm = o.mu / 12, sm = o.vol / Math.sqrt(12), ends = [], paths = [];
    for (let s = 0; s < o.sims; s++) {
      let v = o.start; const path = [v];
      for (let m = 0; m < months; m++) { v = v * (1 + mm + sm * randn(r)) + o.monthly; if (v < 0) v = 0; if ((m + 1) % 12 === 0) path.push(v); }
      ends.push(v); paths.push(path);
    }
    const sorted = ends.slice().sort((a, b) => a - b);
    const byYear = Array.from({ length: o.years + 1 }, (_, y) => { const col = paths.map((p) => p[y]).sort((a, b) => a - b); return { y, p10: percentile(col, 0.1), p50: percentile(col, 0.5), p90: percentile(col, 0.9) }; });
    return result({ name: 'Mô phỏng Monte Carlo giá trị danh mục', unit: 'triệu đồng', value: percentile(sorted, 0.5), formula: 'Vₘ₊₁ = Vₘ × (1 + μ/12 + σ/√12 × Z) + Góp thêm; Z ~ N(0,1)', inputs: [inp('Giá trị ban đầu', o.start), inp('Góp thêm/tháng', o.monthly), inp('Số năm', o.years), inp('μ năm', o.mu), inp('σ năm', o.vol), inp('Số lần mô phỏng', o.sims), inp('Random seed', o.seed)], intermediates: { p10: percentile(sorted, 0.1), p50: percentile(sorted, 0.5), p90: percentile(sorted, 0.9), mean: mean(ends), byYear, hit: E.isNum(o.target) ? ends.filter((v) => v >= o.target).length / ends.length : null }, steps: ['Phân vị 10%: ' + fmt(percentile(sorted, 0.1), 0), 'Trung vị: ' + fmt(percentile(sorted, 0.5), 0), 'Phân vị 90%: ' + fmt(percentile(sorted, 0.9), 0)], warnings: ['Phân phối chuẩn lợi suất tháng là giả định đơn giản hóa; phân phối mô phỏng không phải xác suất thực tế.'] });
  }

  // ---- v3.7.0: công thức nền cho bài học (Kiến thức tài chính) ----
  /* Lãi suất hiệu dụng năm: EAR = (1 + APR/m)^m − 1 */
  function ear(apr, m) {
    const base = { name: 'Lãi suất hiệu dụng năm (EAR)', unit: '%', formula: 'EAR = (1 + APR/m)^m − 1', inputs: [inp('Lãi suất danh nghĩa năm APR', apr), inp('Số lần ghép lãi/năm m', m, 'lần')] };
    if (!isNum(apr) || !(m >= 1)) return fail(base, 'Cần APR và m ≥ 1.');
    if (apr / m <= -1) return fail(base, 'APR/m phải > −100%.');
    const v = Math.pow(1 + apr / m, m) - 1;
    return result(Object.assign(base, { value: v, steps: ['EAR = (1 + ' + pct(apr, 4) + '/' + m + ')^' + m + ' − 1 = ' + pct(v, 4)] }));
  }
  /* Lợi suất nắm giữ: HPR = (P1 − P0 + D) / P0 */
  function hpr(p0, p1, d) {
    d = d || 0;
    const base = { name: 'Lợi suất nắm giữ (HPR)', unit: '%', formula: 'HPR = (P₁ − P₀ + D) / P₀', inputs: [inp('Giá mua P₀', p0), inp('Giá bán P₁', p1), inp('Cổ tức nhận D', d)] };
    if (![p0, p1, d].every(isNum)) return fail(base, 'Thiếu dữ liệu.');
    if (!(p0 > 0)) return fail(base, 'Giá mua phải > 0.');
    const v = (p1 - p0 + d) / p0;
    return result(Object.assign(base, { value: v, steps: ['(' + fmt(p1) + ' − ' + fmt(p0) + ' + ' + fmt(d) + ') / ' + fmt(p0) + ' = ' + pct(v)] }));
  }
  /* Rủi ro danh mục 2 tài sản: σp² = w₁²σ₁² + w₂²σ₂² + 2w₁w₂ρσ₁σ₂; lợi suất kỳ vọng = w₁r₁ + w₂r₂ */
  function twoAsset(w1, r1, s1, r2, s2, rho) {
    const base = { name: 'Danh mục 2 tài sản — độ lệch chuẩn', unit: '%', formula: 'σp = √(w₁²σ₁² + w₂²σ₂² + 2·w₁·w₂·ρ·σ₁·σ₂), w₂ = 1 − w₁', inputs: [inp('w₁', w1), inp('E(r₁)', r1), inp('σ₁', s1), inp('E(r₂)', r2), inp('σ₂', s2), inp('Tương quan ρ', rho)] };
    if (![w1, r1, s1, r2, s2, rho].every(isNum)) return fail(base, 'Thiếu dữ liệu.');
    if (s1 < 0 || s2 < 0 || rho < -1 || rho > 1) return fail(base, 'σ phải ≥ 0 và ρ trong [−1; 1].');
    const w2 = 1 - w1, v2 = w1 * w1 * s1 * s1 + w2 * w2 * s2 * s2 + 2 * w1 * w2 * rho * s1 * s2, sd = Math.sqrt(Math.max(0, v2)), er = w1 * r1 + w2 * r2;
    return result(Object.assign(base, { value: sd, intermediates: { variance: v2, er, w2, naive: w1 * s1 + w2 * s2 }, steps: ['σp² = ' + fmt(w1, 2) + '²×' + pct(s1) + '² + ' + fmt(w2, 2) + '²×' + pct(s2) + '² + 2×' + fmt(w1, 2) + '×' + fmt(w2, 2) + '×' + fmt(rho, 2) + '×' + pct(s1) + '×' + pct(s2) + ' = ' + fmt(v2, 6), 'σp = ' + pct(sd), 'E(rp) = ' + fmt(w1, 2) + '×' + pct(r1) + ' + ' + fmt(w2, 2) + '×' + pct(r2) + ' = ' + pct(er), 'So với bình quân gia quyền σ (khi ρ = 1): ' + pct(w1 * s1 + w2 * s2) + ' → lợi ích đa dạng hóa ' + pct(w1 * s1 + w2 * s2 - sd)] }));
  }
  /* Hệ số Sharpe: (Rp − Rf) / σp */
  function sharpe(rp, rf, sd) {
    const base = { name: 'Hệ số Sharpe', unit: '', formula: 'Sharpe = (Rp − Rf) / σp', inputs: [inp('Lợi suất danh mục Rp', rp), inp('Lãi suất phi rủi ro Rf', rf), inp('Độ lệch chuẩn σp', sd)] };
    if (![rp, rf, sd].every(isNum)) return fail(base, 'Thiếu dữ liệu.');
    if (!(sd > 0)) return fail(base, 'σp phải > 0.');
    const v = (rp - rf) / sd;
    return result(Object.assign(base, { value: v, steps: ['(' + pct(rp) + ' − ' + pct(rf) + ') / ' + pct(sd) + ' = ' + fmt(v, 3)] }));
  }


  /* ---- v1.7.0: Giao dịch ký quỹ (margin) và bán khống ----
   * margin: NĐT góp equityPct giá trị mua, phần còn lại vay CTCK, lãi đơn theo số tháng nắm giữ.
   *   Lợi suất trên vốn tự có = (Tiền bán − Giá vốn + Cổ tức − Lãi vay − Phí) / Vốn tự có.
   *   Giá gọi ký quỹ: (P·n − Nợ vay)/(P·n) = tỷ lệ duy trì m  ⇒  P = Nợ vay / (n·(1 − m)). */
  function margin(o) {
    o = o || {};
    const n = o.shares, p0 = o.buyPrice, p1 = o.sellPrice, dps = o.dps || 0, w = o.equityPct, r = o.rate || 0, mo = o.months, fee = o.feeRate || 0, mm = isNum(o.maint) ? o.maint : 0.3;
    const base = { name: 'Lợi suất trên vốn tự có khi mua ký quỹ', unit: '%', formula: 'R = (n·P₁ − n·P₀ + n·D − Lãi vay − Phí) / (w · n·P₀)', method: 'Lãi vay đơn theo thời gian nắm giữ; cổ tức nhận nếu nắm giữ qua ngày đăng ký cuối cùng',
      inputs: [inp('Số cổ phiếu n', n, 'cp'), inp('Giá mua P₀', p0, 'đồng'), inp('Giá bán P₁', p1, 'đồng'), inp('Cổ tức tiền/cp D', dps, 'đồng'), inp('Tỷ lệ ký quỹ ban đầu w (vốn tự có)', w), inp('Lãi vay ký quỹ/năm', r), inp('Thời gian nắm giữ', mo, 'tháng')] };
    if (![n, p0, p1, w, mo].every(isNum)) return fail(base, 'Thiếu dữ liệu.');
    if (!(n > 0 && p0 > 0 && p1 >= 0 && mo >= 0)) return fail(base, 'Số cổ phiếu, giá mua phải > 0; thời gian ≥ 0.');
    if (!(w > 0 && w <= 1)) return fail(base, 'Tỷ lệ ký quỹ phải trong (0; 100%].');
    const cost = n * p0, eq = w * cost, loan = cost - eq, interest = loan * r * mo / 12, proceeds = n * p1, div = n * dps, fees = fee * (cost + proceeds);
    const profit = proceeds - cost + div - interest - fees, v = profit / eq, unlev = (p1 - p0 + dps) / p0, call = loan > 0 ? loan / (n * (1 - mm)) : null;
    const steps = ['Giá vốn = ' + fmt(n, 0) + ' × ' + fmt(p0, 0) + ' = ' + fmt(cost, 0), 'Vốn tự có = ' + pct(w, 0) + ' × ' + fmt(cost, 0) + ' = ' + fmt(eq, 0) + '; vay CTCK = ' + fmt(loan, 0),
      'Lãi vay = ' + fmt(loan, 0) + ' × ' + pct(r, 2) + ' × ' + fmt(mo, 0) + '/12 = ' + fmt(interest, 0), 'Tiền bán = ' + fmt(n, 0) + ' × ' + fmt(p1, 0) + ' = ' + fmt(proceeds, 0) + '; cổ tức = ' + fmt(n, 0) + ' × ' + fmt(dps, 0) + ' = ' + fmt(div, 0)]
      .concat(fee ? ['Phí giao dịch = ' + pct(fee, 3) + ' × (' + fmt(cost, 0) + ' + ' + fmt(proceeds, 0) + ') = ' + fmt(fees, 0)] : [])
      .concat(['Lợi nhuận = ' + fmt(proceeds, 0) + ' − ' + fmt(cost, 0) + ' + ' + fmt(div, 0) + ' − ' + fmt(interest, 0) + (fee ? ' − ' + fmt(fees, 0) : '') + ' = ' + fmt(profit, 0), 'R = ' + fmt(profit, 0) + ' / ' + fmt(eq, 0) + ' = ' + pct(v),
        'So sánh: không vay, lợi suất = (' + fmt(p1, 0) + ' − ' + fmt(p0, 0) + ' + ' + fmt(dps, 0) + ') / ' + fmt(p0, 0) + ' = ' + pct(unlev)]);
    if (call) steps.push('Giá bị gọi ký quỹ (tỷ lệ duy trì ' + pct(mm, 0) + ') = ' + fmt(loan, 0) + ' / (' + fmt(n, 0) + ' × (1 − ' + pct(mm, 0) + ')) = ' + fmt(call, 2));
    return result(Object.assign(base, { value: v, steps, intermediates: { cost, equity: eq, loan, interest, proceeds, dividends: div, fees, profit, unlevered: unlev, callPrice: call, maint: mm },
      assumptions: ['Lãi vay tính lãi đơn trên dư nợ ban đầu', fee ? 'Phí giao dịch ' + pct(fee, 3) + ' mỗi chiều' : 'Bỏ qua phí giao dịch và thuế (bài tập)'],
      warnings: ['Đòn bẩy khuếch đại cả lãi và lỗ. Tại Việt Nam: tỷ lệ ký quỹ ban đầu tối thiểu 50%, duy trì tối thiểu 30% (Quyết định 87/QĐ-UBCK năm 2017; CTCK được áp dụng mức cao hơn) — kiểm tra văn bản hiện hành.'].concat(fee ? [] : ['Thực tế còn thuế TNCN 0,1% giá bán, 5% cổ tức và phí môi giới.']) }));
  }
  /* shortSale: vay n cổ phiếu bán ở P₀, ký quỹ k·n·P₀ (hưởng lãi), trả phí vay CK theo năm trên giá trị vay ban đầu,
   *   trả cổ tức cho bên cho vay, mua lại ở P₁. Lợi suất = Lợi nhuận / Tiền ký quỹ. */
  function shortSale(o) {
    o = o || {};
    const n = o.shares, p0 = o.sellPrice, p1 = o.buyPrice, k = o.marginPct, ri = o.marginRate || 0, fb = o.borrowFee || 0, t = isNum(o.years) ? o.years : 1, dps = o.dps || 0;
    const base = { name: 'Lợi suất bán khống trên tiền ký quỹ', unit: '%', formula: 'R = [n(P₀ − P₁) + lãi ký quỹ − phí vay CK − n·D] / (k·n·P₀)', method: 'Phí vay chứng khoán tính trên giá trị chứng khoán vay ban đầu; cổ tức trong thời gian vay do người bán khống trả',
      inputs: [inp('Số cổ phiếu vay n', n, 'cp'), inp('Giá bán khống P₀', p0), inp('Giá mua lại P₁', p1), inp('Tỷ lệ ký quỹ k', k), inp('Lãi trên tiền ký quỹ/năm', ri), inp('Phí vay chứng khoán/năm', fb), inp('Thời gian', t, 'năm'), inp('Cổ tức/cp trong thời gian vay D', dps)] };
    if (![n, p0, p1, k].every(isNum)) return fail(base, 'Thiếu dữ liệu.');
    if (!(n > 0 && p0 > 0 && p1 >= 0 && t >= 0)) return fail(base, 'Số cổ phiếu, giá bán phải > 0.');
    if (!(k > 0)) return fail(base, 'Tỷ lệ ký quỹ phải > 0.');
    const val = n * p0, dep = k * val, earn = dep * ri * t, feeAmt = val * fb * t, gain = n * (p0 - p1), divPaid = n * dps, profit = gain + earn - feeAmt - divPaid, v = profit / dep;
    return result(Object.assign(base, { value: v, intermediates: { value: val, deposit: dep, marginInterest: earn, borrowFee: feeAmt, priceGain: gain, dividendsPaid: divPaid, profit },
      steps: ['Giá trị bán khống = ' + fmt(n, 0) + ' × ' + fmt(p0, 2) + ' = ' + fmt(val, 2), 'Tiền ký quỹ = ' + pct(k, 0) + ' × ' + fmt(val, 2) + ' = ' + fmt(dep, 2),
        'Lãi trên ký quỹ = ' + fmt(dep, 2) + ' × ' + pct(ri, 2) + ' × ' + fmt(t, 2) + ' = ' + fmt(earn, 2), 'Phí vay CK = ' + fmt(val, 2) + ' × ' + pct(fb, 2) + ' × ' + fmt(t, 2) + ' = ' + fmt(feeAmt, 2),
        'Chênh lệch giá = ' + fmt(n, 0) + ' × (' + fmt(p0, 2) + ' − ' + fmt(p1, 2) + ') = ' + fmt(gain, 2), 'Cổ tức phải trả = ' + fmt(n, 0) + ' × ' + fmt(dps, 2) + ' = ' + fmt(divPaid, 2),
        'Lợi nhuận = ' + fmt(gain, 2) + ' + ' + fmt(earn, 2) + ' − ' + fmt(feeAmt, 2) + ' − ' + fmt(divPaid, 2) + ' = ' + fmt(profit, 2), 'R = ' + fmt(profit, 2) + ' / ' + fmt(dep, 2) + ' = ' + pct(v)],
      assumptions: ['Lãi và phí tính đơn theo thời gian', 'Không có lệnh gọi ký quỹ bổ sung trong kỳ'],
      warnings: ['Lỗ khi bán khống không giới hạn trên lý thuyết (giá có thể tăng mãi).', 'Tại Việt Nam, bán khống cổ phiếu trên thị trường cơ sở chưa được phép cho nhà đầu tư; vị thế bán chỉ có trên thị trường phái sinh. Bài tập theo thông lệ quốc tế.'] }));
  }
  /* Tăng trưởng bền vững: g = b × ROE, b = 1 − tỷ lệ chi trả cổ tức */
  function sustGrowth(b, roe) {
    const base = { name: 'Tốc độ tăng trưởng bền vững', unit: '%', formula: 'g = b × ROE  (b = tỷ lệ lợi nhuận giữ lại = 1 − tỷ lệ chi trả)', inputs: [inp('Tỷ lệ giữ lại b', b), inp('ROE', roe)] };
    if (![b, roe].every(isNum)) return fail(base, 'Thiếu dữ liệu.');
    if (b < 0 || b > 1) return fail(base, 'Tỷ lệ giữ lại phải trong [0; 100%].');
    const v = b * roe;
    return result(Object.assign(base, { value: v, steps: ['g = ' + pct(b, 2) + ' × ' + pct(roe, 2) + ' = ' + pct(v)], assumptions: ['ROE, tỷ lệ giữ lại và cơ cấu vốn không đổi', 'Lợi nhuận giữ lại tái đầu tư với suất sinh lời bằng ROE'] }));
  }

  E.tvm = { fv, pv, pmt, npv, irr, xirr, cagr, ear, hpr };
  E.trading = { margin, shortSale };
  E.growth = { sustainable: sustGrowth };
  E.performance = { seriesStats, seriesStatsResult, maxDrawdown, twoAsset, sharpe };
  E.wealth = { personalFinance, goalPlan, portfolioRisk, monteCarlo };
})(typeof window !== 'undefined' ? window : globalThis);
