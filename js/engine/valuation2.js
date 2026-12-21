/* NFT Calculation Engine — Giai đoạn 2: FCFE, DCF từ mô hình 3 BCTC, DDM nhiều giai đoạn, Residual Income, RNAV, SOTP, Monte Carlo định giá */
(function (G) {
  'use strict';
  const NFT = G.NFT, E = NFT.engine;
  const { isNum, fmt, pct, result, fail, inp, rng, randn, percentile, mean } = E;
  const perShare = (eqTy, sh) => (eqTy * 1e9) / (sh * 1e6);
  function mosSteps(v, price, steps) {
    if (!isNum(price) || price <= 0 || !(v > 0)) return { mos: null, up: null };
    const mos = (v - price) / v, up = (v - price) / price;
    steps.push('Biên an toàn = (' + fmt(v, 0) + ' − ' + fmt(price, 0) + ') / ' + fmt(v, 0) + ' = ' + pct(mos), 'Upside/Downside = ' + pct(up));
    return { mos, up };
  }
  // Chiết khấu chuỗi dòng tiền + giá trị cuối kỳ Gordon
  function discount(flows, r, g, midYear, label) {
    const steps = [];
    const rows = flows.map((f, i) => { const expo = midYear ? i + 0.5 : i + 1, df = 1 / Math.pow(1 + r, expo); steps.push('Năm ' + (i + 1) + ': ' + label + ' ' + fmt(f) + ' × DF 1/(1+' + pct(r) + ')^' + expo + ' = ' + fmt(f * df)); return { f, df, pv: f * df, expo }; });
    const sumPV = rows.reduce((s, x) => s + x.pv, 0), n = flows.length;
    const f1 = flows[n - 1] * (1 + g), tv = f1 / (r - g), pvTV = tv / Math.pow(1 + r, n);
    steps.push('Tổng PV dòng tiền = ' + fmt(sumPV), label + '(n+1) = ' + fmt(flows[n - 1]) + ' × (1 + ' + pct(g) + ') = ' + fmt(f1), 'TV = ' + fmt(f1) + ' / (' + pct(r) + ' − ' + pct(g) + ') = ' + fmt(tv), 'PV(TV) = ' + fmt(tv) + ' / (1+' + pct(r) + ')^' + n + ' = ' + fmt(pvTV));
    return { rows, sumPV, tv, pvTV, total: sumPV + pvTV, tvShare: pvTV / (sumPV + pvTV), f1, steps };
  }

  /* DCF-FCFF dùng FCFF từ mô hình 3 BCTC */
  function dcfFromModel(o) {
    const base = { name: 'DCF-FCFF từ mô hình 3 BCTC', unit: 'đồng/cp', formula: 'EV = Σ FCFFₜ/(1+WACC)ᵗ + TV/(1+WACC)ⁿ; Equity = EV + tiền dư + TS ngoài HĐ − nợ vay − lợi ích CĐKKS', method: 'FCFF lấy trực tiếp từ mô hình liên kết' };
    if (!(o.wacc > o.g)) return fail(base, 'WACC phải lớn hơn g.');
    const d = discount(o.fcff, o.wacc, o.g, o.midYear, 'FCFF');
    const eq = d.total + o.cash + o.nonOp - o.debt - o.minority, v = perShare(eq, o.shares);
    const steps = d.steps.concat(['EV = ' + fmt(d.total), 'Equity = ' + fmt(d.total) + ' + ' + fmt(o.cash) + ' + ' + fmt(o.nonOp) + ' − ' + fmt(o.debt) + ' − ' + fmt(o.minority) + ' = ' + fmt(eq), 'Giá trị/cp = ' + fmt(v, 0) + ' đồng']);
    const m = mosSteps(v, o.price, steps);
    const w = d.tvShare > 0.75 ? ['PV(TV) chiếm ' + pct(d.tvShare, 1) + ' EV.'] : [];
    return result(Object.assign(base, { value: v, steps, warnings: w, intermediates: Object.assign(d, { ev: d.total, equity: eq }, m), inputs: [inp('WACC', o.wacc), inp('g', o.g), inp('Số cổ phiếu', o.shares, 'triệu cp')] }));
  }

  /* FCFE: chiết khấu bằng Ke; không trừ nợ vay lần nữa */
  function fcfe(o) {
    const base = { name: 'Định giá FCFE', en: 'Free Cash Flow to Equity', unit: 'đồng/cp', formula: 'FCFE = LNST + D&A − CAPEX − ΔNWC + Vay ròng; Equity = Σ FCFEₜ/(1+Ke)ᵗ + TV/(1+Ke)ⁿ', method: 'Chiết khấu bằng chi phí vốn chủ sở hữu Ke' };
    const inputs = [inp('Ke', o.ke), inp('g dài hạn', o.g), inp('Số cổ phiếu', o.shares, 'triệu cp'), inp('Tài sản ngoài hoạt động', o.nonOp, 'tỷ đồng'), inp('Lợi ích CĐKKS', o.minority, 'tỷ đồng')];
    if (!(o.ke > o.g)) return fail(Object.assign(base, { inputs }), 'Ke phải lớn hơn g.');
    if (!o.flows.length || !o.flows.every(isNum)) return fail(Object.assign(base, { inputs }), 'Thiếu dòng tiền FCFE dự phóng.');
    const steps = o.detail ? o.detail.slice() : [];
    const d = discount(o.flows, o.ke, o.g, false, 'FCFE');
    steps.push(...d.steps);
    const eq = d.total + (o.nonOp || 0) - (o.minority || 0), v = perShare(eq, o.shares);
    steps.push('Giá trị vốn chủ (toàn DN) = ' + fmt(d.total) + '; + TS ngoài hoạt động ' + fmt(o.nonOp || 0) + ' − lợi ích CĐKKS ' + fmt(o.minority || 0) + ' = ' + fmt(eq), 'Giá trị/cp = ' + fmt(v, 0) + ' đồng (không trừ nợ vay vì FCFE đã phản ánh vay/trả nợ)');
    const m = mosSteps(v, o.price, steps);
    const w = [];
    if (o.flows[o.flows.length - 1] <= 0) w.push('FCFE năm cuối ≤ 0: giá trị cuối kỳ không có ý nghĩa.');
    if (d.tvShare > 0.75) w.push('PV(TV) chiếm ' + pct(d.tvShare, 1) + ' giá trị.');
    w.push('FCFE nhạy với kế hoạch vay nợ: vay thêm làm FCFE tăng ngắn hạn. Giả định đòn bẩy ổn định ở giai đoạn cuối.');
    return result(Object.assign(base, { value: v, inputs, steps, warnings: w, intermediates: Object.assign(d, { equity: eq }, m) }));
  }

  /* DDM nhiều giai đoạn: mỗi giai đoạn có tăng trưởng nội suy tuyến tính gStart → gEnd */
  function ddmStages(o) {
    const base = { name: 'DDM nhiều giai đoạn', en: 'Multi-stage Dividend Discount Model', unit: 'đồng/cp', formula: 'P₀ = Σ Dₜ/(1+Ke)ᵗ + [D_{n+1}/(Ke − g_T)]/(1+Ke)ⁿ', method: 'Giai đoạn 1: tăng trưởng g₁; giai đoạn 2: giảm tuyến tính về g_T; sau đó Gordon' };
    const inputs = [inp('D₀ (cổ tức năm gần nhất)', o.d0, 'đồng/cp'), inp('Ke', o.ke), inp('g dài hạn g_T', o.gT)].concat(o.stages.map((s, i) => inp('Giai đoạn ' + (i + 1) + ': ' + s.years + ' năm, g từ ' + pct(s.gStart) + ' đến ' + pct(s.gEnd), s.years, 'năm')));
    if (!(o.d0 > 0)) return fail(Object.assign(base, { inputs }), 'D₀ ≤ 0: doanh nghiệp không trả cổ tức tiền mặt — DDM không phù hợp; dùng FCFE hoặc RI.');
    if (!(o.ke > o.gT)) return fail(Object.assign(base, { inputs }), 'Ke phải lớn hơn g dài hạn.');
    const steps = [], divs = [];
    let d = o.d0, t = 0, sum = 0;
    o.stages.forEach((s, si) => {
      for (let k = 0; k < s.years; k++) {
        const g = s.years === 1 ? s.gEnd : s.gStart + ((s.gEnd - s.gStart) * k) / (s.years - 1);
        d = d * (1 + g); t++;
        const pv = d / Math.pow(1 + o.ke, t); sum += pv;
        divs.push({ t, g, d, pv, stage: si + 1 });
        steps.push('Năm ' + t + ' (GĐ' + (si + 1) + '): D = ' + fmt(d / (1 + g), 1) + ' × (1 + ' + pct(g) + ') = ' + fmt(d, 1) + '; PV = ' + fmt(pv, 1));
      }
    });
    const d1 = d * (1 + o.gT), tv = d1 / (o.ke - o.gT), pvTV = tv / Math.pow(1 + o.ke, t), v = sum + pvTV;
    steps.push('Σ PV cổ tức = ' + fmt(sum, 1), 'D_{n+1} = ' + fmt(d, 1) + ' × (1 + ' + pct(o.gT) + ') = ' + fmt(d1, 1), 'TV = ' + fmt(d1, 1) + ' / (' + pct(o.ke) + ' − ' + pct(o.gT) + ') = ' + fmt(tv, 1), 'PV(TV) = ' + fmt(pvTV, 1), 'P₀ = ' + fmt(v, 0) + ' đồng/cp');
    const m = mosSteps(v, o.price, steps);
    const w = ['Chỉ phù hợp khi chính sách cổ tức ổn định và gắn với khả năng tạo tiền.'];
    if (o.payout !== undefined && o.payout < 0.2) w.push('Tỷ lệ chi trả thấp (' + pct(o.payout, 0) + '): DDM đánh giá thấp giá trị của lợi nhuận giữ lại.');
    return result(Object.assign(base, { value: v, inputs, steps, warnings: w, intermediates: Object.assign({ divs, sumPV: sum, tv, pvTV, tvShare: pvTV / v }, m) }));
  }
  function ddmFromDps(o) {
    const base = { name: 'DDM theo cổ tức của mô hình 3 BCTC', unit: 'đồng/cp', formula: 'P₀ = Σ DPSₜ/(1+Ke)ᵗ + [DPSₙ(1+g)/(Ke − g)]/(1+Ke)ⁿ' };
    if (!(o.ke > o.g)) return fail(base, 'Ke phải lớn hơn g.');
    if (!o.dps.some((x) => x > 0)) return fail(base, 'Mô hình dự phóng không chi cổ tức (tỷ lệ chi trả = 0): DDM không áp dụng.');
    const d = discount(o.dps, o.ke, o.g, false, 'DPS'), steps = d.steps.concat(['P₀ = ' + fmt(d.total, 0) + ' đồng/cp']);
    const m = mosSteps(d.total, o.price, steps);
    const w = ['Chỉ phù hợp khi chính sách cổ tức ổn định; DDM không ghi nhận giá trị của lợi nhuận giữ lại nếu lợi nhuận đó không được chi trả trong tương lai.'];
    if (E.isNum(o.payout) && o.payout < 0.3) w.push('Tỷ lệ chi trả thấp (' + pct(o.payout, 0) + '): DDM thường cho giá trị thấp hơn nhiều so với FCFE/RI — không nên dùng làm phương pháp chính.');
    if (d.tvShare > 0.75) w.push('PV(TV) chiếm ' + pct(d.tvShare, 1) + '.');
    return result(Object.assign(base, { value: d.total, steps, intermediates: Object.assign(d, m), warnings: w }));
  }

  /* Residual Income: V₀ = B₀ + Σ (NIₜ − Ke·Bₜ₋₁)/(1+Ke)ᵗ + TV */
  function residualIncome(o) {
    const base = { name: 'Residual Income Model', en: 'Mô hình thu nhập thặng dư', unit: 'đồng/cp', formula: 'RIₜ = NIₜ − Ke × Bₜ₋₁; V₀ = B₀ + Σ RIₜ/(1+Ke)ᵗ + [RIₙ(1+g)/(Ke − g)]/(1+Ke)ⁿ' };
    const inputs = [inp('Giá trị sổ sách B₀', o.bv0, 'tỷ đồng'), inp('Ke', o.ke), inp('g của RI sau năm n', o.g), inp('Số cổ phiếu', o.shares, 'triệu cp')];
    if (!(o.ke > o.g)) return fail(Object.assign(base, { inputs }), 'Ke phải lớn hơn g.');
    if (!(o.bv0 > 0)) return fail(Object.assign(base, { inputs }), 'Giá trị sổ sách ≤ 0: RI không phù hợp.');
    const steps = ['B₀ = ' + fmt(o.bv0) + ' tỷ'], rows = [];
    let sum = 0;
    o.ni.forEach((ni, i) => { const bOpen = o.bvOpen[i], ri = ni - o.ke * bOpen, pv = ri / Math.pow(1 + o.ke, i + 1); sum += pv; rows.push({ t: i + 1, ni, bOpen, ri, pv, roe: ni / bOpen }); steps.push('Năm ' + (i + 1) + ': RI = ' + fmt(ni) + ' − ' + pct(o.ke) + ' × ' + fmt(bOpen) + ' = ' + fmt(ri) + ' (ROE đầu kỳ ' + pct(ni / bOpen) + '); PV = ' + fmt(pv)); });
    const n = rows.length, ri1 = rows[n - 1].ri * (1 + o.g), tv = ri1 / (o.ke - o.g), pvTV = tv / Math.pow(1 + o.ke, n);
    const eq = o.bv0 + sum + pvTV, v = perShare(eq, o.shares);
    steps.push('Σ PV(RI) = ' + fmt(sum), 'TV(RI) = ' + fmt(ri1) + ' / (' + pct(o.ke) + ' − ' + pct(o.g) + ') = ' + fmt(tv) + '; PV = ' + fmt(pvTV), 'V₀ = ' + fmt(o.bv0) + ' + ' + fmt(sum) + ' + ' + fmt(pvTV) + ' = ' + fmt(eq) + ' tỷ', 'Giá trị/cp = ' + fmt(v, 0) + ' đồng');
    const m = mosSteps(v, o.price, steps);
    const w = ['Yêu cầu quan hệ clean surplus: Bₜ = Bₜ₋₁ + NIₜ − Cổ tứcₜ (mô hình 3 BCTC thỏa mãn).'];
    if (o.g > 0) w.push('Giả định RI tăng trưởng mãi mãi (g > 0) nghĩa là ROE vượt Ke vĩnh viễn — thận trọng; cân nhắc g = 0 hoặc RI giảm dần.');
    return result(Object.assign(base, { value: v, inputs, steps, warnings: w, intermediates: Object.assign({ rows, sumPV: sum, tv, pvTV, equity: eq }, m) }));
  }

  /* RNAV: giá trị hợp lý tài sản − nợ − thuế trên phần đánh giá tăng */
  function rnav(o) {
    const base = { name: 'RNAV', en: 'Revalued Net Asset Value', unit: 'đồng/cp', formula: 'RNAV = Σ Giá trị hợp lý tài sản − Σ Nợ phải trả − Thuế trên chênh lệch đánh giá lại − Lợi ích CĐKKS' };
    const steps = [];
    let A = 0, Lb = 0, tax = 0;
    o.assets.forEach((x) => { const fv = isNum(x.fair) ? x.fair : x.book, gain = fv - x.book, t = gain > 0 ? gain * (x.taxRate || 0) : 0; A += fv; tax += t; steps.push(x.name + ': sổ sách ' + fmt(x.book) + ' → hợp lý ' + fmt(fv) + (t ? '; thuế trên chênh lệch ' + fmt(gain) + ' × ' + pct(x.taxRate, 0) + ' = ' + fmt(t) : '') + (x.basis ? ' [' + x.basis + ']' : '')); });
    o.liabs.forEach((x) => { const v = isNum(x.fair) ? x.fair : x.book; Lb += v; steps.push('Nợ: ' + x.name + ' = ' + fmt(v)); });
    const nav = A - Lb - tax - (o.minority || 0);
    if (!(o.shares > 0)) return fail(base, 'Số cổ phiếu không hợp lệ.');
    const v = perShare(nav, o.shares);
    steps.push('Tổng tài sản hợp lý = ' + fmt(A), 'Tổng nợ = ' + fmt(Lb), 'Thuế trên chênh lệch = ' + fmt(tax), 'Lợi ích CĐKKS = ' + fmt(o.minority || 0), 'RNAV = ' + fmt(nav) + ' tỷ → ' + fmt(v, 0) + ' đồng/cp');
    const m = mosSteps(v, o.price, steps);
    const unchanged = o.assets.every((x) => !isNum(x.fair) || x.fair === x.book);
    return result(Object.assign(base, { value: v, steps, warnings: (unchanged ? ['Chưa nhập giá trị hợp lý nào khác giá trị sổ sách: RNAV đang bằng giá trị sổ sách điều chỉnh (Adjusted Book Value).'] : []).concat(['Giá trị hợp lý phải có cơ sở (định giá độc lập, giao dịch tương đương, DCF dự án). Hệ thống không tự ước tính giá trị hợp lý.']), intermediates: Object.assign({ assets: A, liabs: Lb, tax, nav }, m) }));
  }

  /* SOTP */
  function sotp(o) {
    const base = { name: 'Sum of the Parts', en: 'SOTP', unit: 'đồng/cp', formula: 'Equity = Σ (Chỉ tiêu × Hệ số × Tỷ lệ sở hữu) × (1 − Chiết khấu holding) − Nợ ròng cấp công ty mẹ − Lợi ích CĐKKS' };
    const steps = [], parts = [];
    let sum = 0;
    for (const p of o.parts) {
      if (!isNum(p.metric) || !isNum(p.multiple)) return fail(base, 'Bộ phận "' + p.name + '" thiếu chỉ tiêu hoặc hệ số.');
      if (p.method !== 'direct' && p.metric <= 0) return fail(base, 'Bộ phận "' + p.name + '": chỉ tiêu ≤ 0 không dùng bội số được.');
      const v = p.metric * p.multiple * (isNum(p.own) ? p.own : 1);
      sum += v; parts.push(Object.assign({}, p, { value: v }));
      steps.push(p.name + ' (' + ({ evebitda: 'EV/EBITDA', pe: 'P/E', pb: 'P/B', direct: 'giá trị nhập' }[p.method] || p.method) + '): ' + fmt(p.metric) + ' × ' + fmt(p.multiple) + ' × ' + pct(isNum(p.own) ? p.own : 1, 0) + ' = ' + fmt(v));
    }
    const disc = sum * (o.discount || 0), eq = sum - disc - (o.netDebt || 0) - (o.minority || 0), v = perShare(eq, o.shares);
    steps.push('Tổng các bộ phận = ' + fmt(sum), 'Chiết khấu holding ' + pct(o.discount || 0, 0) + ' = ' + fmt(disc), 'Trừ nợ ròng cấp công ty mẹ ' + fmt(o.netDebt || 0) + ' và lợi ích CĐKKS ' + fmt(o.minority || 0), 'Equity = ' + fmt(eq) + ' tỷ → ' + fmt(v, 0) + ' đồng/cp');
    const m = mosSteps(v, o.price, steps);
    return result(Object.assign(base, { value: v, steps, warnings: ['Bộ phận định giá bằng P/E hoặc P/B đã là giá trị vốn chủ — chỉ trừ nợ ròng thuộc bộ phận định giá bằng EV. Kiểm tra không tính trùng tài sản/dòng tiền giữa các bộ phận.'], intermediates: Object.assign({ parts, sum, disc, equity: eq }, m) }));
  }

  /* Monte Carlo cho DCF-FCFF: Δtăng trưởng, Δbiên EBIT (tương quan ρ), WACC, g */
  function monteCarloDCF(P, cfg) {
    const r = rng(cfg.seed || 1), out = [], draws = [];
    let invalid = 0;
    const base0 = E.valuation.dcf(P);
    if (!base0.valid) return fail({ name: 'Monte Carlo định giá' }, 'Mô hình cơ sở không hợp lệ.');
    const W0 = base0.intermediates.wacc;
    const clip = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
    for (let s = 0; s < cfg.sims; s++) {
      const z1 = randn(r), z2 = cfg.rho * z1 + Math.sqrt(1 - cfg.rho * cfg.rho) * randn(r);
      const dg = clip(z1 * cfg.sdGrowth, -cfg.capGrowth, cfg.capGrowth), dm = clip(z2 * cfg.sdMargin, -cfg.capMargin, cfg.capMargin);
      const w = clip(W0 + randn(r) * cfg.sdWacc, 0.03, 0.3), g = clip(P.g + randn(r) * cfg.sdG, -0.02, 0.08);
      if (w <= g + 0.005) { invalid++; continue; }
      const Q = Object.assign({}, P, { growth: P.growth.map((x) => x + dg), ebitMargin: P.ebitMargin.map((x) => x + dm), waccOverride: w, g });
      const res = E.valuation.dcf(Q);
      if (!res.valid) { invalid++; continue; }
      out.push(res.value); draws.push([dg, dm, w, g, res.value]);
    }
    if (out.length < 30) return fail({ name: 'Monte Carlo định giá' }, 'Quá ít kết quả hợp lệ.');
    const sorted = out.slice().sort((a, b) => a - b);
    // Hệ số tương quan hạng Spearman giữa từng biến và kết quả
    const rank = (arr) => { const idx = arr.map((v, i) => [v, i]).sort((a, b) => a[0] - b[0]); const rk = Array(arr.length); idx.forEach(([, i], k) => (rk[i] = k)); return rk; };
    const ry = rank(draws.map((d) => d[4]));
    const spear = (j) => { const rx = rank(draws.map((d) => d[j])), n = rx.length, mx = (n - 1) / 2; let num = 0, dx = 0, dy = 0; for (let i = 0; i < n; i++) { num += (rx[i] - mx) * (ry[i] - mx); dx += (rx[i] - mx) ** 2; dy += (ry[i] - mx) ** 2; } return num / Math.sqrt(dx * dy); };
    const infl = [['Δ tăng trưởng doanh thu', spear(0)], ['Δ biên EBIT', spear(1)], ['WACC', spear(2)], ['g dài hạn', spear(3)]].sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]));
    const lo = sorted[Math.floor(sorted.length * 0.01)], hi = sorted[Math.floor(sorted.length * 0.99)], nb = 24, bw = (hi - lo) / nb;
    const bins = Array.from({ length: nb }, (_, i) => ({ from: lo + i * bw, to: lo + (i + 1) * bw, n: 0 }));
    out.forEach((v) => { const i = Math.min(nb - 1, Math.max(0, Math.floor((v - lo) / bw))); bins[i].n++; });
    const above = isNum(cfg.price) ? out.filter((v) => v > cfg.price).length / out.length : null;
    return result({ name: 'Monte Carlo — phân phối giá trị/cp (DCF-FCFF)', unit: 'đồng/cp', value: percentile(sorted, 0.5), formula: 'Lặp N lần: rút ngẫu nhiên giả định → chạy DCF → thu giá trị/cp', inputs: [inp('Số lần mô phỏng', cfg.sims), inp('Random seed', cfg.seed), inp('σ Δtăng trưởng', cfg.sdGrowth), inp('σ Δbiên EBIT', cfg.sdMargin), inp('Tương quan ρ (tăng trưởng, biên)', cfg.rho), inp('σ WACC', cfg.sdWacc), inp('σ g', cfg.sdG)], steps: ['Hợp lệ ' + out.length + '/' + cfg.sims + ' lần (loại ' + invalid + ' lần WACC ≤ g + 0,5% hoặc mô hình không hợp lệ)', 'P5 = ' + fmt(percentile(sorted, 0.05), 0) + '; P25 = ' + fmt(percentile(sorted, 0.25), 0) + '; trung vị = ' + fmt(percentile(sorted, 0.5), 0) + '; P75 = ' + fmt(percentile(sorted, 0.75), 0) + '; P95 = ' + fmt(percentile(sorted, 0.95), 0), 'Trung bình = ' + fmt(mean(out), 0)], warnings: ['Phân phối mô phỏng phản ánh giả định phân phối đầu vào, không phải xác suất thực tế của giá cổ phiếu.', 'Phân phối chuẩn có cắt biên; chỉ tăng trưởng và biên có tương quan, WACC và g độc lập.'], intermediates: { n: out.length, invalid, p5: percentile(sorted, 0.05), p25: percentile(sorted, 0.25), p50: percentile(sorted, 0.5), p75: percentile(sorted, 0.75), p95: percentile(sorted, 0.95), mean: mean(out), bins, infl, above } });
  }

  E.valuation2 = { discount, dcfFromModel, fcfe, ddmStages, ddmFromDps, residualIncome, rnav, sotp, monteCarloDCF };
})(typeof window !== 'undefined' ? window : globalThis);
