/* NFT Calculation Engine — Three-Statement Financial Model (KQKD ↔ CĐKT ↔ LCTT liên kết)
 * Dự phóng theo yếu tố kinh doanh: tăng trưởng, biên gộp, chi phí hoạt động, số ngày vốn lưu động, CAPEX, khấu hao theo TSCĐ đầu kỳ,
 * nợ vay theo kế hoạch + khoản vay bù đắp (revolver) để giữ tiền tối thiểu. Tiền là khoản cân bằng của LCTT; CĐKT phải tự cân.
 * Lãi vay/lãi tiền gửi tính trên số dư đầu kỳ để tránh vòng lặp (circularity) — ghi rõ trong giả định.
 */
(function (G) {
  'use strict';
  const NFT = G.NFT, E = NFT.engine;
  const { isNum, fmt, pct, result, fail, inp, mean } = E;
  const KEYS = ['growth', 'gm', 'opex', 'dso', 'dio', 'dpo', 'ocaPct', 'oclPct', 'capexPct', 'depRate', 'netBorrow', 'rate', 'cashYield', 'tax', 'payout'];

  // Kỳ quý → chuỗi đã quy về năm (E.ratios.annualSeries: TTM hoặc ×4); kỳ năm giữ nguyên
  const annual = (ps) => (E.ratios && E.ratios.annualSeries ? E.ratios.annualSeries(ps) : ps);
  function defaults(co) {
    const ps = annual(co.periods), n = ps.length, c = ps[n - 1], p = n > 1 ? ps[n - 2] : null, qtr = !!c.__basis;
    const last3 = ps.slice(-3);
    const m = (f) => mean(last3.map(f).filter(isNum));
    const hc = qtr ? E.ratios.histCagr(co.periods, 'revenue') : null;
    const hist = qtr ? (hc ? hc.value : 0.06) : n > 1 ? Math.pow(c.revenue / ps[0].revenue, 1 / (n - 1)) - 1 : 0.06;
    const g0 = Math.min(Math.max(hist, 0.02), 0.12);
    const debt = (x) => (x.stDebt || 0) + (x.ltDebt || 0);
    const r = (v, d) => +(+v).toFixed(d);
    const A = {
      years: 5, baseYear: c.__year, basisNote: qtr ? c.__basis.note : '',
      growth: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => r(g0 - ((g0 - 0.04) * Math.min(i, 4)) / 4, 4)),
      gm: Array(10).fill(r(m((x) => x.grossProfit / x.revenue), 4)),
      opex: Array(10).fill(r(m((x) => (x.sellingExp + x.adminExp) / x.revenue), 4)),
      dso: Array(10).fill(r((c.receivables / c.revenue) * 365, 1)),
      dio: Array(10).fill(r((c.inventory / c.cogs) * 365, 1)),
      dpo: Array(10).fill(r((c.payables / c.cogs) * 365, 1)),
      ocaPct: Array(10).fill(r((c.otherCA || 0) / c.revenue, 4)),
      oclPct: Array(10).fill(r((c.otherCL || 0) / c.revenue, 4)),
      capexPct: Array(10).fill(r(m((x) => (isNum(x.capex) ? x.capex / x.revenue : null)) || 0.04, 4)),
      depRate: Array(10).fill(r(p && isNum(c.da) ? c.da / ((p.ppe || 0) + (p.cip || 0)) : 0.08, 4)),
      netBorrow: Array(10).fill(0),
      rate: Array(10).fill(r(p ? c.interestExp / ((debt(c) + debt(p)) / 2 || 1) : 0.07, 4)),
      cashYield: Array(10).fill(r(p && isNum(c.finIncome) ? c.finIncome / ((c.cash + c.stInvest + p.cash + p.stInvest) / 2 || 1) : 0.03, 4)),
      tax: Array(10).fill(0.2),
      payout: Array(10).fill(r(c.npatParent > 0 && isNum(c.dividendsPaid) ? Math.min(c.dividendsPaid / c.npatParent, 1) : 0, 4)),
      minCashPct: 0.03,
      minorityShare: r(c.npat > 0 && isNum(c.npatMinority) ? c.npatMinority / c.npat : 0, 4),
    };
    return A;
  }

  function threeStatement(co, A) {
    const ps0 = annual(co.periods), c = ps0[ps0.length - 1];
    const n = Math.max(3, Math.min(10, Math.round(A.years || 5)));
    const base = { name: 'Mô hình 3 báo cáo tài chính', en: 'Three-Statement Financial Model', unit: 'tỷ đồng', formula: 'KQKD → LNST → VCSH; LCTT → Tiền; CĐKT: Tổng tài sản = Nợ phải trả + VCSH + Lợi ích CĐKKS' };
    if (!isNum(c.revenue) || c.revenue <= 0) return fail(base, 'Thiếu doanh thu năm cơ sở.');
    const b = {
      year: c.__year, revenue: c.revenue, cash: c.cash, stInv: c.stInvest || 0, ar: c.receivables, inv: c.inventory, oca: c.otherCA || 0, ppe: (c.ppe || 0) + (c.cip || 0), lti: c.ltInvest || 0, onca: c.otherNCA || 0,
      ap: c.payables, ocl: c.otherCL || 0, debt: (c.stDebt || 0) + (c.ltDebt || 0), rev: 0, oncl: c.otherNCL || 0, equity: c.equity, minority: c.minority || 0, shares: c.shares,
    };
    b.nwc = b.ar + b.inv + b.oca - b.ap - b.ocl;
    b.assets = b.cash + b.stInv + b.ar + b.inv + b.oca + b.ppe + b.lti + b.onca;
    b.le = b.ap + b.ocl + b.debt + b.rev + b.oncl + b.equity + b.minority;
    const baseDiff = b.assets - b.le;
    const warns = c.__basis ? [c.__basis.note + ' Năm cơ sở = 12 tháng đến ' + c.__period + '.'] : [], steps = [];
    if (Math.abs(baseDiff) > 0.5) warns.push('CĐKT năm cơ sở lệch ' + fmt(baseDiff) + ' tỷ (tổng tài sản − nguồn vốn): chênh lệch được giữ nguyên qua các năm dự phóng — kiểm tra dữ liệu gốc.');
    const a = (k, i) => (Array.isArray(A[k]) ? A[k][i] : A[k]);
    const rows = [];
    let pv = b;
    for (let i = 0; i < n; i++) {
      const y = {};
      y.year = b.year + i + 1;
      y.revenue = pv.revenue * (1 + a('growth', i));
      y.cogs = y.revenue * (1 - a('gm', i));
      y.grossProfit = y.revenue - y.cogs;
      y.opex = y.revenue * a('opex', i);
      y.ebit = y.grossProfit - y.opex;
      y.da = a('depRate', i) * pv.ppe;
      y.ebitda = y.ebit + y.da;
      y.intExp = a('rate', i) * (pv.debt + pv.rev);
      y.intInc = a('cashYield', i) * (pv.cash + pv.stInv);
      y.pbt = y.ebit + y.intInc - y.intExp;
      y.tax = Math.max(y.pbt, 0) * a('tax', i);
      if (y.pbt < 0) warns.push(y.year + ': LNTT âm — thuế = 0 (mô hình chưa xử lý chuyển lỗ).');
      y.npat = y.pbt - y.tax;
      y.npatMin = y.npat * A.minorityShare;
      y.npatParent = y.npat - y.npatMin;
      y.div = Math.max(y.npatParent, 0) * a('payout', i);
      y.capex = y.revenue * a('capexPct', i);
      y.ppe = pv.ppe + y.capex - y.da;
      y.ar = (y.revenue * a('dso', i)) / 365; y.inv = (y.cogs * a('dio', i)) / 365; y.ap = (y.cogs * a('dpo', i)) / 365;
      y.oca = y.revenue * a('ocaPct', i); y.ocl = y.revenue * a('oclPct', i);
      y.stInv = pv.stInv; y.lti = pv.lti; y.onca = pv.onca; y.oncl = pv.oncl;
      y.nwc = y.ar + y.inv + y.oca - y.ap - y.ocl; y.dnwc = y.nwc - pv.nwc;
      y.debt = pv.debt + a('netBorrow', i);
      if (y.debt < 0) { warns.push(y.year + ': kế hoạch trả nợ vượt dư nợ — dư nợ đặt bằng 0.'); y.debt = 0; }
      y.cfo = y.npat + y.da - y.dnwc;
      y.cfi = -y.capex;
      const cffPlan = y.debt - pv.debt - y.div;
      const minCash = y.revenue * A.minCashPct;
      const pre = pv.cash + y.cfo + y.cfi + cffPlan - pv.rev;
      y.rev = pre < minCash ? minCash - pre : 0;
      y.cash = pre + y.rev;
      y.cff = cffPlan + (y.rev - pv.rev);
      if (y.rev > 0) warns.push(y.year + ': cần vay bù đắp ' + fmt(y.rev) + ' tỷ để giữ tiền tối thiểu ' + pct(A.minCashPct, 1) + ' doanh thu.');
      y.equity = pv.equity + y.npatParent - y.div;
      y.minority = pv.minority + y.npatMin;
      if (y.equity <= 0) warns.push(y.year + ': VCSH âm.');
      y.assets = y.cash + y.stInv + y.ar + y.inv + y.oca + y.ppe + y.lti + y.onca;
      y.le = y.ap + y.ocl + y.debt + y.rev + y.oncl + y.equity + y.minority;
      y.check = y.assets - y.le - baseDiff;
      y.cashCheck = pv.cash + y.cfo + y.cfi + y.cff - y.cash;
      y.fcff = y.ebit * (1 - a('tax', i)) + y.da - y.capex - y.dnwc;
      y.fcfe = y.npat + y.da - y.capex - y.dnwc + (y.debt - pv.debt) + (y.rev - pv.rev);
      y.dps = (y.div * 1e9) / (b.shares * 1e6);
      y.eps = (y.npatParent * 1e9) / (b.shares * 1e6);
      y.roe = y.npatParent / ((pv.equity + y.equity) / 2);
      y.bvOpen = pv.equity;
      y.netDebt = y.debt + y.rev - y.cash - y.stInv;
      y.icr = y.intExp > 0 ? y.ebit / y.intExp : null;
      y.margin = y.npat / y.revenue;
      rows.push(y);
      pv = y;
    }
    const maxDiff = Math.max(...rows.map((r) => Math.abs(r.check))), maxCash = Math.max(...rows.map((r) => Math.abs(r.cashCheck)));
    steps.push('Năm cơ sở ' + b.year + ': doanh thu ' + fmt(b.revenue) + '; VCSH ' + fmt(b.equity) + '; nợ vay ' + fmt(b.debt) + '; tiền ' + fmt(b.cash) + '.');
    rows.forEach((r) => steps.push(r.year + ': DT ' + fmt(r.revenue) + ' → EBIT ' + fmt(r.ebit) + ' → LNST ' + fmt(r.npat) + '; CFO ' + fmt(r.cfo) + ', CFI ' + fmt(r.cfi) + ', CFF ' + fmt(r.cff) + ' → Tiền ' + fmt(r.cash) + '; kiểm tra cân đối ' + fmt(r.check, 6)));
    steps.push('Kiểm tra: |Tổng TS − Nguồn vốn| lớn nhất = ' + fmt(maxDiff, 8) + '; |Tiền đầu + LCTT − Tiền cuối| lớn nhất = ' + fmt(maxCash, 8));
    if (maxDiff > 1e-6 || maxCash > 1e-6) warns.push('Mô hình KHÔNG cân — không dùng kết quả.');
    return result(Object.assign(base, { value: rows[n - 1].npatParent, valid: maxDiff <= 1e-6 && maxCash <= 1e-6, inputs: [inp('Doanh thu năm cơ sở', b.revenue, 'tỷ đồng', c.__src), inp('VCSH năm cơ sở', b.equity, 'tỷ đồng', c.__src), inp('Số cổ phiếu', b.shares, 'triệu cp', c.__src)], steps, warnings: [...new Set(warns)], intermediates: { base: b, rows, baseDiff, maxDiff, maxCash }, assumptions: ['EBIT dự phóng = Lợi nhuận gộp − (chi phí bán hàng + quản lý); không dự phóng lợi nhuận khác và chi phí tài chính ngoài lãi vay.', 'Khấu hao = tỷ lệ × TSCĐ (gồm XDCB) đầu kỳ; khấu hao nằm trong giá vốn/chi phí như BCTC Việt Nam.', 'Lãi vay = lãi suất × dư nợ đầu kỳ; lãi tiền gửi = lợi suất × (tiền + ĐTTC NH) đầu kỳ (tránh vòng lặp).', 'Đầu tư dài hạn, TS/nợ dài hạn khác giữ nguyên. Thuế = 0 khi LNTT âm (chưa chuyển lỗ).', 'Vay bù đắp (revolver) tự động khi tiền thấp hơn mức tối thiểu; trả hết vào đầu năm sau nếu đủ tiền.'] }));
  }

  E.model = { KEYS, defaults, threeStatement };
})(typeof window !== 'undefined' ? window : globalThis);
