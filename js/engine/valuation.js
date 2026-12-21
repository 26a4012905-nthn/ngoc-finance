/* NFT Calculation Engine — Định giá doanh nghiệp và giá trị nội tại cổ phiếu
 * DCF-FCFF đầy đủ (Ke, WACC, dự phóng, TV, EV, cầu nối EV→Equity, giá trị/cp, MOS),
 * độ nhạy, kịch bản, Reverse DCF, P/E, P/B, EV/EBITDA, Gordon, Beta hồi quy.
 * Đơn vị tiền: tỷ đồng; số cổ phiếu: triệu cp; giá: đồng/cp; tỷ lệ: số thập phân (0,12 = 12%).
 */
(function (G) {
  'use strict';
  const NFT = G.NFT, E = NFT.engine;
  const { isNum, fmt, pct, result, fail, inp, mean, covariance, variance, scanRoots } = E;
  const U = 'tỷ đồng';

  function nopat(ebit, t) {
    const base = { name: 'NOPAT', en: 'Net Operating Profit After Tax', unit: U, formula: 'NOPAT = EBIT × (1 − T)' };
    const inputs = [inp('EBIT', ebit, U), inp('Thuế suất T', t)];
    if (!isNum(ebit) || !isNum(t)) return fail(Object.assign(base, { inputs }), 'Thiếu EBIT hoặc thuế suất.');
    if (t < 0 || t >= 1) return fail(Object.assign(base, { inputs }), 'Thuế suất phải nằm trong [0; 1).');
    const v = ebit * (1 - t);
    return result(Object.assign(base, { value: v, inputs, steps: ['NOPAT = ' + fmt(ebit) + ' × (1 − ' + pct(t) + ')', 'NOPAT = ' + fmt(v) + ' ' + U] }));
  }
  function fcff(ebit, t, da, capex, dnwc) {
    const base = { name: 'FCFF', en: 'Free Cash Flow to Firm', unit: U, formula: 'FCFF = EBIT × (1 − T) + D&A − CAPEX − ΔNWC' };
    const inputs = [inp('EBIT', ebit, U), inp('Thuế suất T', t), inp('Khấu hao D&A', da, U), inp('CAPEX', capex, U), inp('Thay đổi vốn lưu động ΔNWC', dnwc, U)];
    const n = nopat(ebit, t);
    if (!n.valid || ![da, capex, dnwc].every(isNum)) return fail(Object.assign(base, { inputs }), 'Thiếu dữ liệu đầu vào.');
    const v = n.value + da - capex - dnwc;
    return result(Object.assign(base, { value: v, inputs, intermediates: { nopat: n.value }, steps: ['Bước 1 — NOPAT = ' + fmt(ebit) + ' × (1 − ' + pct(t) + ') = ' + fmt(n.value), 'Bước 2 — FCFF = NOPAT + D&A − CAPEX − ΔNWC', 'FCFF = ' + fmt(n.value) + ' + ' + fmt(da) + ' − ' + fmt(capex) + ' − ' + fmt(dnwc), 'FCFF = ' + fmt(v) + ' ' + U, 'Ý nghĩa: sau khi trừ thuế hoạt động và nhu cầu tái đầu tư, dòng tiền tự do dành cho tất cả nhà cung cấp vốn là ' + fmt(v) + ' ' + U + ' theo các giả định trên.'] }));
  }
  function capm(rf, beta, erp, crp) {
    crp = crp || 0;
    const base = { name: 'Chi phí vốn chủ sở hữu (CAPM)', en: 'Cost of Equity', unit: '%', formula: 'Ke = Rf + β × ERP + CRP', method: 'CAPM, phần bù rủi ro quốc gia cộng một lần' };
    const inputs = [inp('Lãi suất phi rủi ro Rf', rf), inp('Beta β', beta), inp('Phần bù rủi ro thị trường ERP', erp), inp('Phần bù rủi ro quốc gia CRP', crp)];
    if (![rf, beta, erp, crp].every(isNum)) return fail(Object.assign(base, { inputs }), 'Thiếu tham số CAPM.');
    const v = rf + beta * erp + crp;
    const w = [];
    if (crp > 0) w.push('Nếu ERP đã là phần bù của thị trường Việt Nam (đã gồm rủi ro quốc gia) thì đặt CRP = 0 để tránh cộng trùng.');
    if (beta < 0) w.push('Beta âm: kiểm tra lại dữ liệu hồi quy.');
    return result(Object.assign(base, { value: v, inputs, warnings: w, steps: ['Ke = ' + pct(rf) + ' + ' + fmt(beta, 3) + ' × ' + pct(erp) + ' + ' + pct(crp), 'Ke = ' + pct(v)] }));
  }
  function unleverBeta(bl, t, de) {
    const v = bl / (1 + (1 - t) * de);
    return result({ name: 'Beta không đòn bẩy', en: 'Unlevered Beta (Hamada)', value: v, formula: 'βu = βL / [1 + (1 − T) × D/E]', inputs: [inp('βL', bl), inp('T', t), inp('D/E', de)], steps: ['βu = ' + fmt(bl, 3) + ' / [1 + (1 − ' + pct(t) + ') × ' + fmt(de, 3) + '] = ' + fmt(v, 4)], assumptions: ['Giả định Hamada: beta nợ = 0, nợ không đổi, lá chắn thuế chắc chắn.'] });
  }
  function releverBeta(bu, t, de) {
    const v = bu * (1 + (1 - t) * de);
    return result({ name: 'Beta tái đòn bẩy', en: 'Relevered Beta', value: v, formula: 'βL = βu × [1 + (1 − T) × D/E mục tiêu]', inputs: [inp('βu', bu), inp('T', t), inp('D/E mục tiêu', de)], steps: ['βL = ' + fmt(bu, 4) + ' × [1 + (1 − ' + pct(t) + ') × ' + fmt(de, 3) + '] = ' + fmt(v, 4)], assumptions: ['Giả định Hamada: beta nợ = 0.'] });
  }
  function wacc(ke, kdPre, t, wd) {
    const base = { name: 'WACC', en: 'Weighted Average Cost of Capital', unit: '%', formula: 'WACC = E/(D+E) × Ke + D/(D+E) × Kd × (1 − T)' };
    const inputs = [inp('Ke', ke), inp('Kd trước thuế', kdPre), inp('Thuế suất T', t), inp('Tỷ trọng nợ D/(D+E)', wd)];
    if (![ke, kdPre, t, wd].every(isNum)) return fail(Object.assign(base, { inputs }), 'Thiếu tham số WACC.');
    if (wd < 0 || wd >= 1) return fail(Object.assign(base, { inputs }), 'Tỷ trọng nợ phải trong [0; 1).');
    const we = 1 - wd, kdA = kdPre * (1 - t), v = we * ke + wd * kdA;
    return result(Object.assign(base, { value: v, inputs, intermediates: { we, wd, kdAfter: kdA }, steps: ['E/(D+E) = 1 − ' + pct(wd) + ' = ' + pct(we), 'Kd sau thuế = ' + pct(kdPre) + ' × (1 − ' + pct(t) + ') = ' + pct(kdA), 'WACC = ' + pct(we) + ' × ' + pct(ke) + ' + ' + pct(wd) + ' × ' + pct(kdA), 'WACC = ' + pct(v)], assumptions: ['Cơ cấu vốn mục tiêu theo giá trị thị trường, giữ ổn định trong suốt kỳ dự phóng.'] }));
  }

  const arr = (x, n) => (Array.isArray(x) ? x.slice(0, n).concat(Array(Math.max(0, n - x.length)).fill(x[x.length - 1])) : Array(n).fill(x));

  /* DCF-FCFF đầy đủ */
  function dcf(P) {
    const n = Math.max(1, Math.min(10, Math.round(P.n || 5)));
    const g = arr(P.growth, n), m = arr(P.ebitMargin, n), dap = arr(P.daPct, n), cxp = arr(P.capexPct, n), nwp = arr(P.nwcPct, n);
    const t = P.tax, base = { name: 'Giá trị nội tại / cổ phiếu (DCF-FCFF)', en: 'DCF — FCFF', unit: 'đồng/cp', formula: 'Giá trị/cp = (Σ PV(FCFF) + PV(TV) + điều chỉnh cầu nối) / Số cổ phiếu pha loãng', method: 'DCF-FCFF, ' + (P.midYear ? 'quy ước giữa năm' : 'quy ước cuối năm') + ', TV ' + (P.tvMethod === 'reinvest' ? 'tăng trưởng vĩnh viễn với tỷ lệ tái đầu tư = g/RONIC' : 'tăng trưởng vĩnh viễn từ FCFF năm cuối') };
    const steps = [], warns = [];
    // Beta
    let beta = P.beta, betaRes = null;
    const deT = P.wd / (1 - P.wd);
    if (P.betaMode === 'relever') { betaRes = releverBeta(P.betaU, t, deT); beta = betaRes.value; steps.push('Beta tái đòn bẩy theo D/E mục tiêu ' + fmt(deT, 3) + ': ' + betaRes.steps[0]); }
    const keR = capm(P.rf, beta, P.erp, P.crp);
    const kdPre = P.kdPre;
    const wR = wacc(keR.value, kdPre, t, P.wd);
    if (!keR.valid || !wR.valid) return fail(Object.assign(base, { inputs: keR.inputs.concat(wR.inputs) }), 'Không tính được Ke/WACC: ' + keR.warnings.concat(wR.warnings).join(' '));
    const W = isNum(P.waccOverride) ? P.waccOverride : wR.value;
    steps.push('Chi phí vốn chủ: ' + keR.steps.join(' → '));
    steps.push('WACC: ' + wR.steps.join(' → '));
    if (isNum(P.waccOverride)) steps.push('WACC được ghi đè cho phân tích độ nhạy: ' + pct(W));
    if (!(W > P.g)) return fail(Object.assign(base, { inputs: [inp('WACC', W), inp('g', P.g)], intermediates: { wacc: W, ke: keR.value } }), 'WACC (' + pct(W) + ') phải lớn hơn tăng trưởng dài hạn g (' + pct(P.g) + '): công thức Gordon không hội tụ.');
    if (!isNum(P.base.revenue) || P.base.revenue <= 0) return fail(base, 'Thiếu doanh thu năm cơ sở.');
    // Dự phóng
    const rows = [];
    let rev = P.base.revenue, nwcPrev = P.base.nwc, sumPV = 0;
    for (let i = 0; i < n; i++) {
      const year = P.baseYear + i + 1;
      rev = rev * (1 + g[i]);
      const ebit = rev * m[i], nop = ebit * (1 - t), da = rev * dap[i], capex = rev * cxp[i], nwc = rev * nwp[i], dnwc = nwc - nwcPrev;
      const f = nop + da - capex - dnwc, expo = P.midYear ? i + 0.5 : i + 1, df = 1 / Math.pow(1 + W, expo), pv = f * df;
      rows.push({ year, t: i + 1, expo, growth: g[i], revenue: rev, ebitMargin: m[i], ebit, nopat: nop, da, capex, nwc, dnwc, fcff: f, df, pv, reinvest: capex - da + dnwc });
      sumPV += pv; nwcPrev = nwc;
    }
    rows.forEach((r) => steps.push('Năm ' + r.year + ': DT = ' + fmt(r.revenue) + '; EBIT = ' + fmt(r.revenue) + ' × ' + pct(r.ebitMargin) + ' = ' + fmt(r.ebit) + '; NOPAT = ' + fmt(r.nopat) + '; FCFF = ' + fmt(r.nopat) + ' + ' + fmt(r.da) + ' − ' + fmt(r.capex) + ' − ' + fmt(r.dnwc) + ' = ' + fmt(r.fcff) + '; DF = 1/(1+' + pct(W) + ')^' + r.expo + ' = ' + fmt(r.df, 4) + '; PV = ' + fmt(r.pv)));
    steps.push('Tổng hiện giá FCFF dự phóng = ' + fmt(sumPV) + ' ' + U);
    // Terminal value
    const last = rows[n - 1];
    let fN1, tvNote;
    if (P.tvMethod === 'reinvest') {
      if (!(P.ronic > 0)) return fail(base, 'RONIC phải dương khi dùng phương pháp tái đầu tư.');
      const rr = P.g / P.ronic, nopN1 = last.nopat * (1 + P.g);
      fN1 = nopN1 * (1 - rr);
      tvNote = 'FCFF(n+1) = NOPAT(n) × (1 + g) × (1 − g/RONIC) = ' + fmt(last.nopat) + ' × (1 + ' + pct(P.g) + ') × (1 − ' + pct(P.g) + '/' + pct(P.ronic) + ') = ' + fmt(fN1);
    } else {
      fN1 = last.fcff * (1 + P.g);
      tvNote = 'FCFF(n+1) = FCFF(n) × (1 + g) = ' + fmt(last.fcff) + ' × (1 + ' + pct(P.g) + ') = ' + fmt(fN1);
    }
    const tv = fN1 / (W - P.g), tvDf = 1 / Math.pow(1 + W, n), pvTV = tv * tvDf;
    steps.push(tvNote);
    steps.push('TV = FCFF(n+1) / (WACC − g) = ' + fmt(fN1) + ' / (' + pct(W) + ' − ' + pct(P.g) + ') = ' + fmt(tv));
    steps.push('PV(TV) = ' + fmt(tv) + ' / (1 + ' + pct(W) + ')^' + n + ' = ' + fmt(pvTV) + ' (TV đặt tại cuối năm ' + last.year + ')');
    const ev = sumPV + pvTV, tvShare = pvTV / ev;
    steps.push('Giá trị hoạt động kinh doanh (EV) = ' + fmt(sumPV) + ' + ' + fmt(pvTV) + ' = ' + fmt(ev) + ' ' + U);
    // Cầu nối
    const B = P.bridge || {};
    const cashEx = (B.cash || 0) * (isNum(B.excessCashPct) ? B.excessCashPct : 1);
    const bridge = [
      { label: 'Giá trị hoạt động kinh doanh (EV)', v: ev },
      { label: 'Cộng: tiền mặt dư thừa (' + pct(isNum(B.excessCashPct) ? B.excessCashPct : 1, 0) + ' × ' + fmt(B.cash || 0) + ')', v: cashEx },
      { label: 'Cộng: tài sản/đầu tư ngoài hoạt động chưa nằm trong FCFF', v: B.nonOp || 0 },
      { label: 'Trừ: nợ vay tài chính', v: B.debt ? -B.debt : 0 },
      { label: 'Trừ: lợi ích cổ đông không kiểm soát', v: B.minority ? -B.minority : 0 },
      { label: 'Trừ: cổ phần ưu đãi', v: B.preferred ? -B.preferred : 0 },
      { label: 'Trừ: nghĩa vụ tương đương nợ khác', v: B.other ? -B.other : 0 },
    ];
    const equity = bridge.reduce((s, b) => s + b.v, 0);
    steps.push('Giá trị vốn chủ sở hữu phổ thông = ' + bridge.map((b) => fmt(b.v)).join(' + ').replace(/\+ -/g, '− ') + ' = ' + fmt(equity) + ' ' + U);
    const sh = (P.shares || 0) + (P.dilutive || 0);
    if (!(sh > 0)) return fail(base, 'Số cổ phiếu không hợp lệ.');
    const ps = (equity * 1e9) / (sh * 1e6);
    steps.push('Số cổ phiếu pha loãng = ' + fmt(P.shares) + ' + ' + fmt(P.dilutive || 0) + ' = ' + fmt(sh) + ' triệu cp');
    steps.push('Giá trị nội tại/cp = ' + fmt(equity) + ' tỷ × 10⁹ / (' + fmt(sh) + ' triệu × 10⁶) = ' + fmt(ps, 0) + ' đồng/cp');
    let mos = null, up = null;
    if (isNum(P.price) && P.price > 0 && ps > 0) {
      mos = (ps - P.price) / ps; up = (ps - P.price) / P.price;
      steps.push('Biên an toàn = (' + fmt(ps, 0) + ' − ' + fmt(P.price, 0) + ') / ' + fmt(ps, 0) + ' = ' + pct(mos));
      steps.push('Upside/Downside = (' + fmt(ps, 0) + ' − ' + fmt(P.price, 0) + ') / ' + fmt(P.price, 0) + ' = ' + pct(up));
    }
    // Kiểm tra mô hình
    if (tvShare > 0.75) warns.push('PV(TV) chiếm ' + pct(tvShare, 1) + ' EV (> 75%): kết quả rất nhạy với WACC và g — xem ma trận độ nhạy.');
    if (P.g > P.rf) warns.push('Tăng trưởng dài hạn g (' + pct(P.g) + ') cao hơn lãi suất phi rủi ro (' + pct(P.rf) + '): cần lập luận vì sao doanh nghiệp tăng nhanh hơn nền kinh tế danh nghĩa mãi mãi.');
    if (fN1 <= 0) warns.push('FCFF năm n+1 ≤ 0: giá trị cuối kỳ âm/bằng 0 — mô hình chưa ở trạng thái ổn định.');
    const rrN = last.nopat > 0 ? last.reinvest / last.nopat : null;
    const impliedRonic = isNum(rrN) && rrN > 0 ? P.g / rrN : null;
    if (P.tvMethod !== 'reinvest') {
      if (isNum(rrN) && rrN <= 0 && P.g > 0) warns.push('Năm cuối tái đầu tư ròng ≤ 0 nhưng vẫn giả định tăng trưởng g > 0 mãi mãi: không nhất quán (tăng trưởng cần tái đầu tư).');
      else if (isNum(impliedRonic) && impliedRonic > 2 * W) warns.push('RONIC hàm ý = g / tỷ lệ tái đầu tư = ' + pct(impliedRonic) + ' (> 2 × WACC): giả định lợi thế cạnh tranh rất bền vững.');
    }
    if (equity <= 0) warns.push('Giá trị vốn chủ sở hữu ≤ 0 theo giả định hiện tại.');
    if (last.revenue > 0 && Math.abs(last.dnwc) / last.revenue > 0.15) warns.push('ΔNWC năm cuối lớn bất thường so với doanh thu: kiểm tra giả định vốn lưu động.');
    const assumptions = ['Ngày định giá: cuối năm cơ sở ' + P.baseYear + '.', 'Thuế suất mô hình ' + pct(t) + ' áp dụng cho EBIT.', 'Vốn lưu động hoạt động = Phải thu + HTK + TSNH khác − Phải trả người bán − Nợ NH khác (không gồm tiền và nợ vay).', 'Kd là chi phí vay cận biên giả định, không phải lãi suất lịch sử.'];
    return result(Object.assign(base, {
      value: ps, inputs: [inp('Doanh thu năm cơ sở', P.base.revenue, U), inp('NWC năm cơ sở', P.base.nwc, U), inp('Rf', P.rf), inp('Beta', beta), inp('ERP', P.erp), inp('CRP', P.crp), inp('Kd trước thuế', kdPre), inp('D/(D+E)', P.wd), inp('Thuế suất', t), inp('g dài hạn', P.g), inp('Số cổ phiếu', P.shares, 'triệu cp'), inp('Giá thị trường', P.price, 'đồng/cp')],
      steps, warnings: warns, assumptions,
      intermediates: { beta, betaRes, ke: keR.value, keRes: keR, waccRes: wR, wacc: W, rows, sumPV, fcffN1: fN1, tv, tvDf, pvTV, ev, tvShare, bridge, equity, shares: sh, perShare: ps, mos, upside: up, reinvestRateN: rrN, impliedRonic },
    }));
  }

  function sensitivity(P, waccs, gs) {
    return waccs.map((w) => gs.map((g) => { const r = dcf(Object.assign({}, P, { waccOverride: w, g })); return r.valid ? r.value : null; }));
  }
  function scenario(P, s) {
    const Q = Object.assign({}, P);
    Q.growth = arr(P.growth, P.n).map((x) => x + (s.growthDelta || 0));
    Q.ebitMargin = arr(P.ebitMargin, P.n).map((x) => x + (s.marginDelta || 0));
    Q.erp = P.erp + (s.erpDelta || 0);
    Q.g = P.g + (s.gDelta || 0);
    return dcf(Q);
  }
  function probabilityWeighted(items) {
    const tot = items.reduce((s, x) => s + (x.p || 0), 0);
    const base = { name: 'Giá trị kỳ vọng theo xác suất', unit: 'đồng/cp', formula: 'Σ (xác suất × giá trị kịch bản)' };
    if (Math.abs(tot - 1) > 1e-9) return fail(base, 'Tổng xác suất = ' + pct(tot) + ' (phải bằng 100%). Chỉ tính khi người dùng có cơ sở nhập xác suất.');
    if (!items.every((x) => isNum(x.v))) return fail(base, 'Có kịch bản không hợp lệ.');
    const v = items.reduce((s, x) => s + x.p * x.v, 0);
    return result(Object.assign(base, { value: v, inputs: items.map((x) => inp(x.name + ' (p = ' + pct(x.p, 0) + ')', x.v, 'đồng/cp')), steps: [items.map((x) => pct(x.p, 0) + ' × ' + fmt(x.v, 0)).join(' + ') + ' = ' + fmt(v, 0)] }));
  }
  /* Reverse DCF: giải tăng trưởng doanh thu đồng đều hàm ý trong giá thị trường, giữ nguyên mọi giả định khác */
  function reverseDCF(P, price) {
    const base = { name: 'Reverse DCF — tăng trưởng doanh thu hàm ý', unit: '%', formula: 'Tìm g_DT sao cho Giá trị/cp (DCF) = Giá thị trường', method: 'Quét đổi dấu trên [−30%; +60%] rồi chia đôi khoảng' };
    if (!isNum(price) || price <= 0) return fail(base, 'Thiếu giá thị trường.');
    const f = (x) => { const r = dcf(Object.assign({}, P, { growth: Array(P.n).fill(x) })); return r.valid ? r.value - price : NaN; };
    const roots = scanRoots(f, -0.3, 0.6, 900);
    if (!roots.length) return fail(Object.assign(base, { inputs: [inp('Giá thị trường', price, 'đồng/cp')] }), 'Không có nghiệm hợp lý trong khoảng [−30%; +60%]: với các giả định khác giữ nguyên, không mức tăng trưởng nào trong khoảng này cho ra giá thị trường.');
    const w = roots.length > 1 ? ['Có ' + roots.length + ' nghiệm: ' + roots.map((x) => pct(x)).join(', ') + ' — diễn giải thận trọng.'] : [];
    return result(Object.assign(base, { value: roots[0], inputs: [inp('Giá thị trường', price, 'đồng/cp'), inp('Số năm dự phóng', P.n, 'năm')], warnings: w, intermediates: { roots }, steps: ['Cố định biên EBIT, D&A, CAPEX, NWC, WACC, g dài hạn; chỉ thay đổi tăng trưởng doanh thu (bằng nhau mọi năm).', 'Nghiệm: g_DT ≈ ' + pct(roots[0]) + '/năm trong ' + P.n + ' năm'] }));
  }

  function multipleValue(kind, metric, mult, extra) {
    const names = { pe: ['P/E', 'EPS', 'đồng/cp'], pb: ['P/B', 'BVPS', 'đồng/cp'] };
    if (kind === 'pe' || kind === 'pb') {
      const [nm, mn] = names[kind];
      const base = { name: 'Giá trị/cp theo ' + nm, unit: 'đồng/cp', formula: 'Giá trị/cp = ' + mn + ' × ' + nm + ' mục tiêu' };
      const inputs = [inp(mn, metric, 'đồng/cp'), inp(nm + ' mục tiêu', mult, 'lần')];
      if (!isNum(metric) || !isNum(mult)) return fail(Object.assign(base, { inputs }), 'Thiếu dữ liệu.');
      if (metric <= 0) return fail(Object.assign(base, { inputs }), mn + ' ≤ 0: không dùng ' + nm + ' như hệ số định giá thông thường.');
      if (mult <= 0) return fail(Object.assign(base, { inputs }), 'Hệ số mục tiêu phải dương.');
      const v = metric * mult;
      return result(Object.assign(base, { value: v, inputs, steps: [fmt(metric, 0) + ' × ' + fmt(mult) + ' = ' + fmt(v, 0) + ' đồng/cp'] }));
    }
    // EV/EBITDA
    const base = { name: 'Giá trị/cp theo EV/EBITDA', unit: 'đồng/cp', formula: 'EV = EBITDA × EV/EBITDA mục tiêu; Equity = EV − Nợ ròng − Lợi ích CĐ không kiểm soát; Giá trị/cp = Equity / Số cp' };
    const { netDebt, minority, shares } = extra;
    const inputs = [inp('EBITDA', metric, U), inp('EV/EBITDA mục tiêu', mult, 'lần'), inp('Nợ ròng', netDebt, U), inp('Lợi ích CĐ không kiểm soát', minority, U), inp('Số cổ phiếu', shares, 'triệu cp')];
    if (![metric, mult, netDebt, minority, shares].every(isNum)) return fail(Object.assign(base, { inputs }), 'Thiếu dữ liệu.');
    if (metric <= 0) return fail(Object.assign(base, { inputs }), 'EBITDA ≤ 0: không dùng EV/EBITDA.');
    const ev = metric * mult, eq = ev - netDebt - minority, v = (eq * 1e9) / (shares * 1e6);
    return result(Object.assign(base, { value: v, inputs, intermediates: { ev, equity: eq }, steps: ['EV = ' + fmt(metric) + ' × ' + fmt(mult) + ' = ' + fmt(ev) + ' ' + U, 'Equity = ' + fmt(ev) + ' − ' + fmt(netDebt) + ' − ' + fmt(minority) + ' = ' + fmt(eq) + ' ' + U, 'Giá trị/cp = ' + fmt(eq) + ' × 10⁹ / (' + fmt(shares) + ' × 10⁶) = ' + fmt(v, 0) + ' đồng/cp'] }));
  }
  function gordon(d1, ke, g) {
    const base = { name: 'Gordon Growth Model', unit: 'đồng/cp', formula: 'P0 = D1 / (Ke − g)' };
    const inputs = [inp('D1', d1, 'đồng/cp'), inp('Ke', ke), inp('g', g)];
    if (![d1, ke, g].every(isNum)) return fail(Object.assign(base, { inputs }), 'Thiếu dữ liệu.');
    if (!(ke > g)) return fail(Object.assign(base, { inputs }), 'Ke phải lớn hơn g.');
    const v = d1 / (ke - g);
    return result(Object.assign(base, { value: v, inputs, steps: ['P0 = ' + fmt(d1) + ' / (' + pct(ke) + ' − ' + pct(g) + ') = ' + fmt(v)] }));
  }
  function marginOfSafety(iv, price) {
    const base = { name: 'Biên an toàn', en: 'Margin of Safety', unit: '%', formula: '(Giá trị nội tại − Giá thị trường) / Giá trị nội tại' };
    const inputs = [inp('Giá trị nội tại', iv, 'đồng/cp'), inp('Giá thị trường', price, 'đồng/cp')];
    if (!isNum(iv) || !isNum(price)) return fail(Object.assign(base, { inputs }), 'Thiếu dữ liệu.');
    if (iv <= 0) return fail(Object.assign(base, { inputs }), 'Giá trị nội tại ≤ 0.');
    const v = (iv - price) / iv;
    return result(Object.assign(base, { value: v, inputs, steps: ['(' + fmt(iv, 0) + ' − ' + fmt(price, 0) + ') / ' + fmt(iv, 0) + ' = ' + pct(v)] }));
  }
  function weighted(items) {
    const base = { name: 'Giá trị tổng hợp theo trọng số', unit: 'đồng/cp', formula: 'Σ (trọng số × giá trị từng phương pháp)' };
    const used = items.filter((x) => x.w > 0);
    const tot = used.reduce((s, x) => s + x.w, 0);
    if (!used.length) return fail(base, 'Chưa nhập trọng số.');
    if (Math.abs(tot - 1) > 1e-6) return fail(base, 'Tổng trọng số = ' + pct(tot, 0) + ' (phải bằng 100%).');
    const bad = used.filter((x) => !isNum(x.v));
    if (bad.length) return fail(base, 'Phương pháp không hợp lệ được gán trọng số: ' + bad.map((x) => x.name).join(', ') + '.');
    const v = used.reduce((s, x) => s + x.w * x.v, 0);
    return result(Object.assign(base, { value: v, inputs: used.map((x) => inp(x.name + ' (' + pct(x.w, 0) + ')', x.v, 'đồng/cp')), steps: [used.map((x) => pct(x.w, 0) + ' × ' + fmt(x.v, 0)).join(' + ') + ' = ' + fmt(v, 0) + ' đồng/cp'], warnings: ['Chỉ nên kết hợp các phương pháp có cơ sở giá trị nhất quán (cùng ngày định giá, cùng đối tượng là vốn chủ sở hữu phổ thông).'] }));
  }
  /* Beta hồi quy OLS: r_stock = α + β r_market */
  function betaRegression(rs, rm, meta) {
    const n = Math.min(rs.length, rm.length);
    const base = { name: 'Beta hồi quy', en: 'Regression Beta (OLS)', unit: '', formula: 'β = Cov(Rs, Rm) / Var(Rm); R² = β² × Var(Rm) / Var(Rs)' };
    if (n < 30) return fail(Object.assign(base, { inputs: [inp('Số quan sát', n)] }), 'Không đủ dữ liệu tính Beta (cần ≥ 30 quan sát).');
    const a = rs.slice(-n), b = rm.slice(-n);
    const cv = covariance(a, b), vm = variance(b), vs = variance(a), beta = cv / vm, alpha = mean(a) - beta * mean(b), r2 = (beta * beta * vm) / vs;
    return result(Object.assign(base, { value: beta, inputs: [inp('Số quan sát', n), inp('Benchmark', (meta && meta.bench) || ''), inp('Tần suất', (meta && meta.freq) || 'ngày')], intermediates: { alpha, r2, n, cov: cv, varM: vm }, steps: ['Cov(Rs,Rm) = ' + fmt(cv * 1e4, 4) + ' × 10⁻⁴', 'Var(Rm) = ' + fmt(vm * 1e4, 4) + ' × 10⁻⁴', 'β = ' + fmt(beta, 4), 'α (theo kỳ) = ' + fmt(alpha * 100, 4) + '%', 'R² = ' + fmt(r2, 4)], warnings: [r2 < 0.2 ? 'R² thấp (' + fmt(r2, 3) + '): beta hồi quy có sai số lớn; cân nhắc Bottom-up Beta.' : null, 'Beta hồi quy phụ thuộc benchmark, khoảng thời gian và tần suất dữ liệu.'].filter(Boolean) }));
  }
  function operatingNWC(c) {
    const v = c.receivables + c.inventory + c.otherCA - c.payables - c.otherCL;
    return result({ name: 'Vốn lưu động hoạt động', en: 'Operating NWC', unit: U, value: v, formula: 'NWC = Phải thu + HTK + TSNH khác − Phải trả người bán − Nợ NH khác', inputs: [inp('Phải thu', c.receivables, U, c.__src), inp('Hàng tồn kho', c.inventory, U, c.__src), inp('TSNH khác', c.otherCA, U, c.__src), inp('Phải trả người bán', c.payables, U, c.__src), inp('Nợ NH khác', c.otherCL, U, c.__src)], steps: [fmt(c.receivables) + ' + ' + fmt(c.inventory) + ' + ' + fmt(c.otherCA) + ' − ' + fmt(c.payables) + ' − ' + fmt(c.otherCL) + ' = ' + fmt(v)], warnings: ['Không đưa tiền mặt và nợ vay tài chính vào vốn lưu động hoạt động.'] });
  }

  E.valuation = { nopat, fcff, capm, unleverBeta, releverBeta, wacc, dcf, sensitivity, scenario, probabilityWeighted, reverseDCF, multipleValue, gordon, marginOfSafety, weighted, betaRegression, operatingNWC };
})(typeof window !== 'undefined' ? window : globalThis);
