/* Valuation Lab — phần mở rộng Giai đoạn 2: Mô hình 3 BCTC, DCF từ mô hình, FCFE, DDM, Residual Income, RNAV, SOTP, Monte Carlo */
(function (G) {
  'use strict';
  const NFT = G.NFT, U = NFT.ui, E = NFT.engine, S = NFT.store, V = E.valuation, V2 = E.valuation2, R = E.ratios;
  const esc = U.esc, fmt = E.fmt, pct = E.pct;
  const ST = {};
  const TABS = ['model', 'fcfe', 'ddm', 'ri', 'rnav', 'sotp', 'mc'];
  const ROWS_A = [['growth', 'Tăng trưởng doanh thu', '%'], ['gm', 'Biên lợi nhuận gộp', '%'], ['opex', 'Chi phí bán hàng + quản lý / DT', '%'], ['dso', 'Số ngày phải thu (DSO)', 'ngày'], ['dio', 'Số ngày tồn kho (DIO)', 'ngày'], ['dpo', 'Số ngày phải trả (DPO)', 'ngày'], ['ocaPct', 'TSNH khác / DT', '%'], ['oclPct', 'Nợ NH khác / DT', '%'], ['capexPct', 'CAPEX / DT', '%'], ['depRate', 'Khấu hao / TSCĐ đầu kỳ', '%'], ['netBorrow', 'Vay ròng theo kế hoạch (tỷ)', 'tỷ'], ['rate', 'Lãi suất vay bình quân', '%'], ['cashYield', 'Lãi suất tiền gửi', '%'], ['tax', 'Thuế suất', '%'], ['payout', 'Tỷ lệ chi trả cổ tức', '%']];

  function st(co, M) {
    if (!ST[co.ticker]) {
      const c = E.ratios.latest(co.periods), A = E.model.defaults(co), dps0 = c.dividendsPaid > 0 ? (c.dividendsPaid * 1e9) / (c.shares * 1e6) : 0;
      ST[co.ticker] = {
        A, gF: M.g, nonOpOn: true, riG: 0,
        ddm: { mode: 'model', g: M.g, d0: +dps0.toFixed(0), g1: 0.08, n1: 3, n2: 3, gT: M.g },
        rnav: [['Tiền và ĐTTC ngắn hạn', c.cash + c.stInvest, 0], ['Phải thu khách hàng', c.receivables, 0], ['Hàng tồn kho', c.inventory, 0.2], ['TSNH khác', c.otherCA, 0], ['TSCĐ và XDCB dở dang', c.ppe + c.cip, 0.2], ['Đầu tư dài hạn', c.ltInvest, 0.2], ['TS dài hạn khác', c.otherNCA, 0]].map(([n, b, t]) => ({ name: n, book: +b.toFixed(2), fair: null, taxRate: t, basis: '' })),
        rnavL: [['Phải trả người bán', c.payables], ['Nợ vay tài chính', c.stDebt + c.ltDebt], ['Nợ ngắn hạn khác', c.otherCL], ['Nợ dài hạn khác', c.otherNCL]].map(([n, b]) => ({ name: n, book: +b.toFixed(2), fair: null })),
        sotp: null, sotpDisc: 0,
        mc: { sims: 1000, seed: 2026, sdGrowth: 0.02, sdMargin: 0.01, rho: 0.3, sdWacc: 0.01, sdG: 0.005, capGrowth: 0.08, capMargin: 0.04 }, mcRes: null,
      };
      const s = ST[co.ticker], ebitda = R.val(c, 'ebitda'), pm = NFT.valuationAPI.peerMultiples(co), med = E.median(pm.map((x) => x.ev));
      s.sotp = [{ name: 'Hoạt động kinh doanh cốt lõi', method: 'evebitda', metric: +ebitda.toFixed(2), multiple: E.isNum(med) ? +med.toFixed(2) : 6, own: 1 }, { name: 'Đầu tư dài hạn (theo giá trị sổ sách)', method: 'pb', metric: +c.ltInvest.toFixed(2), multiple: 1, own: 1 }];
      s.sotpNetDebt = +R.val(c, 'netDebt').toFixed(2);
      s.sotpMin = +c.minority.toFixed(2);
    }
    return ST[co.ticker];
  }
  function ke(M) { const d = V.dcf(NFT.valuationAPI.P2(M)); return d.valid ? { ke: d.intermediates.ke, wacc: d.intermediates.wacc, res: d.intermediates.keRes, d } : { ke: V.capm(M.rf, M.beta, M.erp, M.crp).value, wacc: null, res: V.capm(M.rf, M.beta, M.erp, M.crp), d }; }
  function compute(co, M) {
    const s = st(co, M), mod = E.model.threeStatement(co, s.A), K = ke(M), rows = mod.valid ? mod.intermediates.rows : [];
    const sh = M.shares + (M.dilutive || 0), B = M.bridge;
    const out = { mod, K, s };
    const mk = (f) => (mod.valid ? f() : E.fail({ name: 'Cần mô hình 3 BCTC hợp lệ' }, 'Mô hình 3 BCTC chưa cân hoặc không hợp lệ.'));
    out.dcf3 = mk(() => (K.wacc ? V2.dcfFromModel({ fcff: rows.map((r) => r.fcff), wacc: K.wacc, g: M.g, midYear: M.midYear, cash: B.cash * (E.isNum(B.excessCashPct) ? B.excessCashPct : 1), nonOp: B.nonOp || 0, debt: B.debt || 0, minority: (B.minority || 0) + (B.preferred || 0) + (B.other || 0), shares: sh, price: M.price }) : E.fail({ name: 'DCF từ mô hình' }, 'WACC không hợp lệ.')));
    const fcfeArgs = (k) => ({ flows: rows.map((r) => r.fcfe), ke: k, g: s.gF, shares: sh, nonOp: s.nonOpOn ? B.nonOp || 0 : 0, minority: B.minority || 0, price: M.price });
    out.fcfe = mk(() => V2.fcfe(fcfeArgs(K.ke)));
    const ddmArgs = (k) => (s.ddm.mode === 'model' ? V2.ddmFromDps({ dps: rows.map((r) => r.dps), ke: k, g: s.ddm.g, price: M.price, payout: s.A.payout[0] }) : V2.ddmStages({ d0: s.ddm.d0, stages: [{ years: s.ddm.n1, gStart: s.ddm.g1, gEnd: s.ddm.g1 }].concat(s.ddm.n2 > 0 ? [{ years: s.ddm.n2, gStart: s.ddm.g1, gEnd: s.ddm.gT }] : []), gT: s.ddm.gT, ke: k, price: M.price, payout: s.A.payout[0] }));
    out.ddm = s.ddm.mode === 'model' ? mk(() => ddmArgs(K.ke)) : ddmArgs(K.ke);
    const riArgs = (k) => ({ bv0: mod.intermediates.base.equity, ni: rows.map((r) => r.npatParent), bvOpen: rows.map((r) => r.bvOpen), ke: k, g: s.riG, shares: sh, price: M.price });
    out.ri = mk(() => V2.residualIncome(riArgs(K.ke)));
    out.rnav = V2.rnav({ assets: s.rnav, liabs: s.rnavL, minority: B.minority || 0, shares: sh, price: M.price });
    out.sotp = V2.sotp({ parts: s.sotp, netDebt: s.sotpNetDebt, minority: s.sotpMin, discount: s.sotpDisc, shares: sh, price: M.price });
    const rng = (f) => { const a = f(K.ke - 0.01), b = f(K.ke + 0.01); return a.valid && b.valid ? [Math.min(a.value, b.value), Math.max(a.value, b.value)] : null; };
    out.ranges = mod.valid ? { fcfe: rng((k) => V2.fcfe(fcfeArgs(k))), ddm: rng(ddmArgs), ri: rng((k) => V2.residualIncome(riArgs(k))) } : {};
    return out;
  }

  const tbl = (head, rows) => '<div class="scroll"><table class="tbl"><thead><tr>' + head.map((h, i) => '<th' + (i ? ' class="r"' : '') + '>' + esc(h) + '</th>').join('') + '</tr></thead><tbody>' + rows.join('') + '</tbody></table></div>';
  const tr = (label, cells, cls) => '<tr' + (cls ? ' class="' + cls + '"' : '') + '><td>' + esc(label) + '</td>' + cells.map((c) => '<td class="r">' + c + '</td>').join('') + '</tr>';
  const kpis = (arr) => '<div class="kpis">' + arr.map(([l, v]) => '<div class="kpi"><span>' + esc(l) + '</span>' + v + '</div>').join('') + '</div>';
  const resultBlock = (r, M) => (r.valid ? kpis([['Giá trị/cp', U.num(r, fmt(r.value, 0) + ' đ')], ['Giá thị trường', fmt(M.price, 0) + ' đ'], ['Biên an toàn', E.isNum(r.intermediates.mos) ? pct(r.intermediates.mos) : 'N/A'], ['Upside/Downside', E.isNum(r.intermediates.up) ? pct(r.intermediates.up) : 'N/A']]) + (r.warnings.length ? '<ul class="warns">' + r.warnings.map((w) => '<li>' + esc(w) + '</li>').join('') + '</ul>' : '') + '<details class="pro-only"' + (S.prefs.mode === 'learn' ? ' open' : '') + '><summary><b>Lời giải từng bước</b></summary><ol class="steps">' + r.steps.map((x) => '<li>' + esc(x) + '</li>').join('') + '</ol></details>' : '<div class="callout">' + esc(r.warnings.join(' ')) + '</div>');
  const keLine = (K) => '<p class="tiny">Ke (CAPM, dùng chung tham số ở tab DCF): ' + (K.res && K.res.valid ? U.num(K.res) : 'N/A') + (K.wacc ? ' · WACC ' + pct(K.wacc) : '') + '</p>';

  function renderModel(co, M, C) {
    const s = C.s, A = s.A, mod = C.mod, n = A.years, base = E.ratios.latest(co.periods);
    const yrs = Array.from({ length: n }, (_, i) => A.baseYear + i + 1);
    let h = '<div class="grid"><section class="card c12"><h3>Giả định mô hình 3 báo cáo <small>dự phóng theo yếu tố kinh doanh · chỉnh như Excel</small></h3>' + (A.basisNote ? '<div class="callout"><b>Kỳ gần nhất là quý — năm cơ sở = 12 tháng đến ' + esc(co.periods[co.periods.length - 1].__period) + '.</b> ' + esc(A.basisNote) + '</div>' : '') + '<div class="callout">Giá trị khởi tạo lấy từ lịch sử (biên gộp và chi phí bình quân 3 năm, số ngày vốn lưu động và tỷ lệ khấu hao năm ' + A.baseYear + ', tỷ lệ chi trả cổ tức năm gần nhất). Hãy thay bằng giả định có cơ sở.</div>' +
      '<div class="form" style="margin-bottom:8px"><label class="fld"><span>Số năm dự phóng</span><select id="m3n">' + [3, 4, 5, 6, 7, 8, 9, 10].map((x) => '<option' + (x === n ? ' selected' : '') + '>' + x + '</option>').join('') + '</select></label>' + U.field('m3min', 'Tiền tối thiểu / DT', +(A.minCashPct * 100).toFixed(2), { suffix: '%', tip: 'Thiếu tiền sẽ tự vay bù đắp (revolver).' }) + U.field('m3mino', 'Tỷ lệ LNST thuộc CĐ không kiểm soát', +(A.minorityShare * 100).toFixed(2), { suffix: '%' }) + '</div>' +
      tbl(['Giả định'].concat(yrs.map((y) => y + 'F')), ROWS_A.map(([k, l, u]) => tr(l, yrs.map((_, i) => '<input class="grid-in" type="number" step="' + (u === 'ngày' ? 1 : u === 'tỷ' ? 10 : 0.1) + '" id="m3_' + k + '_' + i + '" value="' + (u === '%' ? +(A[k][i] * 100).toFixed(2) : +(+A[k][i]).toFixed(2)) + '" aria-label="' + esc(l + ' ' + yrs[i]) + '">')))) + '</section>';
    if (!mod.intermediates || !mod.intermediates.rows) return h + '<section class="card c12"><div class="callout">' + esc(mod.warnings.join(' ')) + '</div></section></div>';
    const rows = mod.intermediates.rows, b = mod.intermediates.base, m = U.money;
    const hist = (v) => (E.isNum(v) ? '<span class="muted">' + m(v) + '</span>' : '');
    const line = (l, f, hb, cls) => tr(l, [hist(hb)].concat(rows.map((r) => m(f(r)))), cls);
    const head = ['(' + U.unitLabel() + ')', A.baseYear + ' (TT)'].concat(yrs.map((y) => y + 'F'));
    h += '<section class="card c12"><h3>Báo cáo kết quả kinh doanh dự phóng</h3>' + tbl(head, [line('Doanh thu thuần', (r) => r.revenue, b.revenue, 'sub'), line('Giá vốn hàng bán', (r) => -r.cogs, -base.cogs), line('Lợi nhuận gộp', (r) => r.grossProfit, base.grossProfit, 'sub'), line('Chi phí bán hàng + quản lý', (r) => -r.opex, -(base.sellingExp + base.adminExp)), line('EBIT (hoạt động)', (r) => r.ebit, base.grossProfit - base.sellingExp - base.adminExp, 'sub'), line('  Khấu hao (trong giá vốn/chi phí)', (r) => r.da, base.da), line('Lãi tiền gửi', (r) => r.intInc, base.finIncome), line('Chi phí lãi vay', (r) => -r.intExp, -base.interestExp), line('Lợi nhuận trước thuế', (r) => r.pbt, base.pbt, 'sub'), line('Thuế TNDN', (r) => -r.tax, -base.tax), line('Lợi nhuận sau thuế', (r) => r.npat, base.npat, 'sub'), line('LNST cổ đông công ty mẹ', (r) => r.npatParent, base.npatParent), line('Cổ tức tiền mặt', (r) => -r.div, -base.dividendsPaid)]) + '<p class="tiny">Cột ' + A.baseYear + ' (TT) là số thực tế; EBIT thực tế hiển thị theo định nghĩa của mô hình (LN gộp − chi phí bán hàng, quản lý) để so sánh cùng cơ sở.</p></section>';
    h += '<section class="card c6"><h3>Bảng cân đối kế toán dự phóng</h3>' + tbl(head, [line('Tiền', (r) => r.cash, b.cash), line('ĐTTC ngắn hạn', (r) => r.stInv, b.stInv), line('Phải thu', (r) => r.ar, b.ar), line('Hàng tồn kho', (r) => r.inv, b.inv), line('TSNH khác', (r) => r.oca, b.oca), line('TSCĐ + XDCB', (r) => r.ppe, b.ppe), line('Đầu tư dài hạn + TS DH khác', (r) => r.lti + r.onca, b.lti + b.onca), line('TỔNG TÀI SẢN', (r) => r.assets, b.assets, 'sub'), line('Phải trả người bán', (r) => r.ap, b.ap), line('Nợ NH khác + DH khác', (r) => r.ocl + r.oncl, b.ocl + b.oncl), line('Nợ vay theo kế hoạch', (r) => r.debt, b.debt), line('Vay bù đắp (revolver)', (r) => r.rev, 0), line('VCSH công ty mẹ', (r) => r.equity, b.equity), line('Lợi ích CĐ không kiểm soát', (r) => r.minority, b.minority), line('TỔNG NGUỒN VỐN', (r) => r.le, b.le, 'sub')].concat([tr('Kiểm tra cân đối (TS − NV)', [''].concat(rows.map((r) => '<span class="' + (Math.abs(r.check) < 1e-6 ? 'up' : 'down') + '">' + (Math.abs(r.check) < 1e-6 ? '✓ 0' : fmt(r.check, 4)) + '</span>')))])) + '</section>';
    h += '<section class="card c6"><h3>Báo cáo lưu chuyển tiền tệ dự phóng</h3>' + tbl(['(' + U.unitLabel() + ')'].concat(yrs.map((y) => y + 'F')), [tr('LNST', rows.map((r) => m(r.npat))), tr('+ Khấu hao', rows.map((r) => m(r.da))), tr('− Tăng vốn lưu động', rows.map((r) => m(-r.dnwc))), tr('= CFO', rows.map((r) => m(r.cfo)), 'sub'), tr('CFI (− CAPEX)', rows.map((r) => m(r.cfi)), 'sub'), tr('Vay/trả nợ (kế hoạch + bù đắp)', rows.map((r, i) => m(r.cff + r.div))), tr('− Cổ tức', rows.map((r) => m(-r.div))), tr('= CFF', rows.map((r) => m(r.cff)), 'sub'), tr('Tiền cuối kỳ', rows.map((r) => m(r.cash)), 'sub'), tr('Kiểm tra tiền (đầu kỳ + LCTT − cuối kỳ)', rows.map((r) => '<span class="' + (Math.abs(r.cashCheck) < 1e-6 ? 'up' : 'down') + '">' + (Math.abs(r.cashCheck) < 1e-6 ? '✓ 0' : fmt(r.cashCheck, 4)) + '</span>'))]) +
      '<h4>Đầu ra cho định giá</h4>' + tbl([''].concat(yrs.map((y) => y + 'F')), [tr('FCFF', rows.map((r) => m(r.fcff))), tr('FCFE', rows.map((r) => m(r.fcfe))), tr('EPS (đồng)', rows.map((r) => fmt(r.eps, 0))), tr('DPS (đồng)', rows.map((r) => fmt(r.dps, 0))), tr('ROE', rows.map((r) => pct(r.roe, 1))), tr('Nợ ròng', rows.map((r) => m(r.netDebt))), tr('Khả năng trả lãi (lần)', rows.map((r) => (E.isNum(r.icr) ? fmt(r.icr, 1) : 'N/A')))]) + '</section>';
    h += '<section class="card c12"><h3>Kiểm tra tính nhất quán</h3><p>' + (mod.valid ? '<span class="up">✓ Mô hình cân: Tổng tài sản = Nợ phải trả + VCSH + Lợi ích CĐKKS mọi năm; tiền cuối kỳ đối chiếu khớp LCTT; CAPEX − khấu hao = thay đổi TSCĐ; VCSH tuân thủ clean surplus.</span>' : '<span class="down">Mô hình không cân — không dùng kết quả.</span>') + '</p>' + (mod.warnings.length ? '<ul class="warns">' + mod.warnings.map((w) => '<li>' + esc(w) + '</li>').join('') + '</ul>' : '') + '<details><summary><b>Giả định của mô hình</b></summary><ul>' + mod.assumptions.map((a) => '<li>' + esc(a) + '</li>').join('') + '</ul></details>' +
      '<h4>DCF-FCFF dùng FCFF của mô hình này</h4>' + resultBlock(C.dcf3, M) + '<p class="tiny">So sánh với DCF tab "DCF – FCFF" (dự phóng theo % doanh thu): khác biệt đến từ cách dự phóng vốn lưu động (số ngày) và khấu hao (theo TSCĐ đầu kỳ).</p></section></div>';
    return h;
  }

  function renderFcfe(co, M, C) {
    const s = C.s, rows = C.mod.valid ? C.mod.intermediates.rows : [], m = U.money;
    return '<div class="grid"><section class="card c5"><h3>Tham số FCFE</h3>' + keLine(C.K) + '<div class="form">' + U.field('fe_g', 'Tăng trưởng dài hạn g', +(s.gF * 100).toFixed(2), { suffix: '%' }) + '<label class="fld"><span>Cộng tài sản ngoài hoạt động</span><span style="display:flex;gap:6px;align-items:center;height:36px"><input type="checkbox" id="fe_nonop"' + (s.nonOpOn ? ' checked' : '') + ' style="width:18px;height:18px">' + m(M.bridge.nonOp) + ' ' + esc(U.unitLabel()) + '</span></label></div>' + U.learn('<p>FCFE là dòng tiền còn lại cho cổ đông sau khi trả lãi, trả gốc và nhận vay mới. Chiết khấu bằng Ke (không dùng WACC) và <b>không trừ nợ vay lần nữa</b>. Dòng tiền lấy từ mô hình 3 BCTC, nên thay đổi kế hoạch vay ở tab Mô hình sẽ làm FCFE thay đổi.</p>') + '</section>' +
      '<section class="card c7"><h3>FCFE theo năm (' + esc(U.unitLabel()) + ')</h3>' + (rows.length ? tbl([''].concat(rows.map((r) => r.year + 'F')), [tr('LNST', rows.map((r) => m(r.npat))), tr('+ Khấu hao', rows.map((r) => m(r.da))), tr('− CAPEX', rows.map((r) => m(-r.capex))), tr('− ΔNWC', rows.map((r) => m(-r.dnwc))), tr('+ Vay ròng', rows.map((r, i) => m(r.fcfe - (r.npat + r.da - r.capex - r.dnwc)))), tr('= FCFE', rows.map((r) => m(r.fcfe)), 'sub')]) : '') + '</section><section class="card c12"><h3>Kết quả FCFE</h3>' + resultBlock(C.fcfe, M) + '</section></div>';
  }
  function renderDdm(co, M, C) {
    const d = C.s.ddm, rows = C.mod.valid ? C.mod.intermediates.rows : [];
    return '<div class="grid"><section class="card c5"><h3>Tham số DDM</h3>' + keLine(C.K) + '<div class="form"><label class="fld" style="grid-column:1/-1"><span>Cách dự phóng cổ tức</span><select id="dd_mode"><option value="model"' + (d.mode === 'model' ? ' selected' : '') + '>Từ mô hình 3 BCTC (DPS = tỷ lệ chi trả × EPS) + Gordon</option><option value="stages"' + (d.mode === 'stages' ? ' selected' : '') + '>Nhiều giai đoạn (nhập tay)</option></select></label>' +
      (d.mode === 'model' ? U.field('dd_g', 'g sau năm dự phóng', +(d.g * 100).toFixed(2), { suffix: '%' }) : U.field('dd_d0', 'D₀ — cổ tức tiền mặt/cp năm gần nhất (đồng)', d.d0, { tip: 'Khởi tạo = cổ tức đã trả / số cổ phiếu năm gần nhất (DEMO).' }) + U.field('dd_g1', 'Tăng trưởng giai đoạn 1', +(d.g1 * 100).toFixed(2), { suffix: '%' }) + U.field('dd_n1', 'Số năm giai đoạn 1', d.n1) + U.field('dd_n2', 'Số năm chuyển tiếp (giảm dần)', d.n2, { tip: '0 = mô hình 2 giai đoạn' }) + U.field('dd_gT', 'g dài hạn', +(d.gT * 100).toFixed(2), { suffix: '%' })) + '</div>' + U.learn('<p>Gordon: P₀ = D₁/(Ke − g). Hai giai đoạn: tăng trưởng cao n năm rồi Gordon. Ba giai đoạn: thêm giai đoạn tăng trưởng giảm tuyến tính về g dài hạn. Không dùng máy móc cho doanh nghiệp không có chính sách cổ tức ổn định.</p>') + '</section>' +
      '<section class="card c7"><h3>Cổ tức dự phóng</h3>' + (d.mode === 'model' ? (rows.length ? tbl([''].concat(rows.map((r) => r.year + 'F')), [tr('EPS (đồng)', rows.map((r) => fmt(r.eps, 0))), tr('Tỷ lệ chi trả', C.s.A.payout.slice(0, rows.length).map((x) => pct(x, 0))), tr('DPS (đồng)', rows.map((r) => fmt(r.dps, 0)), 'sub')]) : '') : C.ddm.valid ? tbl(['Năm', 'Giai đoạn', 'g', 'Cổ tức', 'PV'], C.ddm.intermediates.divs.map((x) => '<tr><td>' + x.t + '</td><td class="r">' + x.stage + '</td><td class="r">' + pct(x.g, 1) + '</td><td class="r">' + fmt(x.d, 0) + '</td><td class="r">' + fmt(x.pv, 0) + '</td></tr>')) : '') + '</section><section class="card c12"><h3>Kết quả DDM</h3>' + resultBlock(C.ddm, M) + '</section></div>';
  }
  function renderRi(co, M, C) {
    const r = C.ri, m = U.money;
    return '<div class="grid"><section class="card c5"><h3>Tham số Residual Income</h3>' + keLine(C.K) + '<div class="form">' + U.field('ri_g', 'Tăng trưởng RI sau năm dự phóng', +(C.s.riG * 100).toFixed(2), { suffix: '%', tip: 'Mặc định 0%: thu nhập thặng dư không tăng sau giai đoạn dự phóng.' }) + '</div>' + U.learn('<p>Giá trị = Giá trị sổ sách + hiện giá lợi nhuận vượt mức yêu cầu (NI − Ke × B đầu kỳ). Phù hợp với ngân hàng, chứng khoán và doanh nghiệp có giá trị sổ sách phản ánh tốt tài sản. Nếu ROE = Ke thì giá trị = giá trị sổ sách.</p>') + '</section>' +
      '<section class="card c7"><h3>Thu nhập thặng dư theo năm (' + esc(U.unitLabel()) + ')</h3>' + (r.valid ? tbl([''].concat(r.intermediates.rows.map((x, i) => C.mod.intermediates.rows[i].year + 'F')), [tr('LNST cổ đông mẹ', r.intermediates.rows.map((x) => m(x.ni))), tr('VCSH đầu kỳ', r.intermediates.rows.map((x) => m(x.bOpen))), tr('ROE trên VCSH đầu kỳ', r.intermediates.rows.map((x) => pct(x.roe, 1))), tr('Chi phí vốn chủ = Ke × B', r.intermediates.rows.map((x) => m(x.ni - x.ri))), tr('RI', r.intermediates.rows.map((x) => m(x.ri)), 'sub'), tr('PV(RI)', r.intermediates.rows.map((x) => m(x.pv)))]) : '') + '</section><section class="card c12"><h3>Kết quả Residual Income</h3>' + resultBlock(r, M) + '</section></div>';
  }
  function renderRnav(co, M, C) {
    const s = C.s, k = U.UNITS[S.prefs.unit][1];
    const rowA = (x, i) => '<tr><td><input class="grid-in" style="width:100%;text-align:left" data-ra="' + i + '" data-f="name" value="' + esc(x.name) + '"></td><td class="r">' + U.money(x.book) + '</td><td class="r"><input class="grid-in" type="number" step="any" data-ra="' + i + '" data-f="fair" value="' + (E.isNum(x.fair) ? +(x.fair * k).toFixed(2) : '') + '" placeholder="= sổ sách"></td><td class="r"><input class="grid-in" style="width:64px" type="number" step="1" data-ra="' + i + '" data-f="taxRate" value="' + +(x.taxRate * 100).toFixed(1) + '"></td><td><input class="grid-in" style="width:100%;text-align:left" data-ra="' + i + '" data-f="basis" value="' + esc(x.basis) + '" placeholder="Cơ sở giá trị hợp lý"></td></tr>';
    return '<div class="grid"><section class="card c8"><h3>Đánh giá lại tài sản (' + esc(U.unitLabel()) + ')</h3><p class="tiny">Giá trị sổ sách lấy từ BCĐKT năm ' + esc(co.periods[co.periods.length - 1].__period) + '. Nhập giá trị hợp lý khi có cơ sở (định giá độc lập, giao dịch tương đương, DCF dự án); để trống = giữ giá trị sổ sách.</p>' + tbl(['Tài sản', 'Sổ sách', 'Giá trị hợp lý', 'Thuế trên chênh lệch %', 'Cơ sở'], s.rnav.map(rowA)) + '<div class="btns"><button class="btn" id="rnAdd">+ Thêm tài sản (VD: quỹ đất)</button></div><h4>Nợ phải trả</h4>' + tbl(['Khoản nợ', 'Sổ sách'], s.rnavL.map((x) => '<tr><td>' + esc(x.name) + '</td><td class="r">' + U.money(x.book) + '</td></tr>')) + '</section>' +
      '<section class="card c4"><h3>Kết quả RNAV</h3>' + resultBlock(C.rnav, M) + U.learn('<p>RNAV phù hợp với doanh nghiệp bất động sản, holding, doanh nghiệp nhiều tài sản. Thuế trên phần đánh giá tăng (thường 20% TNDN) được trừ để phản ánh giá trị có thể thực hiện.</p>') + '</section></div>';
  }
  function renderSotp(co, M, C) {
    const s = C.s, k = U.UNITS[S.prefs.unit][1];
    const opts = [['evebitda', 'EV/EBITDA'], ['pe', 'P/E'], ['pb', 'P/B'], ['direct', 'Giá trị nhập trực tiếp']];
    return '<div class="grid"><section class="card c8"><h3>Các bộ phận (' + esc(U.unitLabel()) + ')</h3>' + tbl(['Bộ phận', 'Phương pháp', 'Chỉ tiêu', 'Hệ số', 'Sở hữu %', 'Giá trị', ''], s.sotp.map((p, i) => '<tr><td><input class="grid-in" style="width:100%;text-align:left" data-sp="' + i + '" data-f="name" value="' + esc(p.name) + '"></td><td><select data-sp="' + i + '" data-f="method">' + opts.map(([v, l]) => '<option value="' + v + '"' + (p.method === v ? ' selected' : '') + '>' + l + '</option>').join('') + '</select></td><td class="r"><input class="grid-in" type="number" step="any" data-sp="' + i + '" data-f="metric" value="' + +(p.metric * k).toFixed(2) + '"></td><td class="r"><input class="grid-in" style="width:64px" type="number" step="0.1" data-sp="' + i + '" data-f="multiple" value="' + p.multiple + '"></td><td class="r"><input class="grid-in" style="width:64px" type="number" step="1" data-sp="' + i + '" data-f="own" value="' + +(p.own * 100).toFixed(1) + '"></td><td class="r">' + U.money(p.metric * p.multiple * p.own) + '</td><td><button class="btn" data-spdel="' + i + '" aria-label="Xóa">✕</button></td></tr>')) +
      '<div class="btns"><button class="btn" id="spAdd">+ Thêm bộ phận</button></div><div class="form" style="margin-top:8px">' + U.field('sp_nd', 'Nợ ròng cấp công ty mẹ', +(s.sotpNetDebt * k).toFixed(2)) + U.field('sp_min', 'Lợi ích CĐ không kiểm soát', +(s.sotpMin * k).toFixed(2)) + U.field('sp_disc', 'Chiết khấu holding', +(s.sotpDisc * 100).toFixed(1), { suffix: '%' }) + '</div><p class="tiny">Khởi tạo minh họa: hoạt động cốt lõi = EBITDA năm gần nhất × trung vị EV/EBITDA nhóm so sánh; đầu tư dài hạn theo giá trị sổ sách. Chỉ tiêu "P/E" nhập LNST, "P/B" nhập VCSH của bộ phận.</p></section>' +
      '<section class="card c4"><h3>Kết quả SOTP</h3>' + resultBlock(C.sotp, M) + '</section></div>';
  }
  function renderMc(co, M, C) {
    const c = C.s.mc, r = C.s.mcRes;
    let out = '';
    if (r) {
      if (!r.valid) out = '<div class="callout">' + esc(r.warnings.join(' ')) + '</div>';
      else {
        const I = r.intermediates, mx = Math.max(...I.bins.map((b) => b.n));
        out = kpis([['P5', fmt(I.p5, 0)], ['P25', fmt(I.p25, 0)], ['Trung vị', U.num(r, fmt(I.p50, 0))], ['P75', fmt(I.p75, 0)], ['P95', fmt(I.p95, 0)], ['Tỷ lệ kết quả > giá ' + fmt(M.price, 0), E.isNum(I.above) ? pct(I.above, 0) : 'N/A']]) +
          '<h4>Phân phối giá trị/cp (' + I.n + ' kết quả hợp lệ, loại ' + I.invalid + ')</h4><div class="hist">' + I.bins.map((b) => '<div class="hbin' + (E.isNum(M.price) && M.price >= b.from && M.price < b.to ? ' mk' : '') + '" style="height:' + (b.n / mx) * 100 + '%" title="' + fmt(b.from, 0) + ' – ' + fmt(b.to, 0) + ': ' + b.n + ' lần"></div>').join('') + '</div><div class="legend"><span>' + fmt(I.bins[0].from, 0) + '</span><span style="margin-left:auto">' + fmt(I.bins[I.bins.length - 1].to, 0) + ' đồng/cp</span></div><p class="tiny">Cột tô đỏ chứa giá thị trường hiện tại.</p>' +
          '<h4>Biến có ảnh hưởng lớn (tương quan hạng Spearman với kết quả)</h4>' + U.bars(I.infl.map((x) => x[0]), I.infl.map((x) => x[1]), (v) => fmt(v, 2)) + '<ul class="warns">' + r.warnings.map((w) => '<li>' + esc(w) + '</li>').join('') + '</ul>';
      }
    }
    return '<div class="grid"><section class="card c4"><h3>Thiết lập mô phỏng</h3><p class="tiny">Áp dụng trên mô hình DCF – FCFF hiện tại (tab DCF). Mỗi lần mô phỏng cộng các độ lệch ngẫu nhiên vào giả định cơ sở.</p><div class="form" style="grid-template-columns:1fr 1fr">' + U.field('mc_sims', 'Số lần mô phỏng', c.sims, { min: 100, step: 100 }) + U.field('mc_seed', 'Random seed', c.seed, { step: 1 }) + U.field('mc_sdg', 'σ Δtăng trưởng DT', c.sdGrowth * 100, { suffix: '%' }) + U.field('mc_capg', 'Giới hạn |Δtăng trưởng|', c.capGrowth * 100, { suffix: '%' }) + U.field('mc_sdm', 'σ Δbiên EBIT', c.sdMargin * 100, { suffix: '%' }) + U.field('mc_capm', 'Giới hạn |Δbiên|', c.capMargin * 100, { suffix: '%' }) + U.field('mc_rho', 'Tương quan ρ(tăng trưởng, biên)', c.rho, { step: 0.1 }) + U.field('mc_sdw', 'σ WACC', c.sdWacc * 100, { suffix: '%' }) + U.field('mc_sdgt', 'σ g dài hạn', c.sdG * 100, { suffix: '%' }) + '</div><div class="btns"><button class="btn pri" id="mcRun">Chạy mô phỏng</button></div></section><section class="card c8"><h3>Kết quả Monte Carlo</h3>' + (out || '<p class="muted">Nhấn "Chạy mô phỏng". Cùng seed và tham số cho cùng kết quả (tái lập được).</p>') + '</section></div>';
  }

  NFT.valuationExt = {
    has: (t) => TABS.includes(t),
    state: st, compute,
    results(co, M) {
      const C = compute(co, M);
      return [['dcf3', 'DCF-FCFF (mô hình 3 BCTC)', C.dcf3, null], ['fcfe', 'FCFE', C.fcfe, C.ranges.fcfe, 'Ke ±1%'], ['ddm', 'DDM', C.ddm, C.ranges.ddm, 'Ke ±1%'], ['ri', 'Residual Income', C.ri, C.ranges.ri, 'Ke ±1%'], ['rnav', 'RNAV', C.rnav, null], ['sotp', 'SOTP', C.sotp, null]].map(([key, name, r, range, rangeLabel]) => ({ key, name, r, range: range || (r.valid ? [r.value, r.value] : null), rangeLabel: range ? rangeLabel : '' }));
    },
    render(tab, M, co) {
      const C = compute(co, M);
      return { model: renderModel, fcfe: renderFcfe, ddm: renderDdm, ri: renderRi, rnav: renderRnav, sotp: renderSotp, mc: renderMc }[tab](co, M, C);
    },
    bind(tab, M, co, main, redraw) {
      const s = st(co, M), A = s.A, k = U.UNITS[S.prefs.unit][1];
      const on = (sel, fn, ev) => U.$$(sel, main).forEach((el) => el.addEventListener(ev || 'change', () => { fn(el); redraw(); }));
      if (tab === 'model') {
        on('[id^=m3_]', (el) => { const [, key, i] = el.id.split('_'), def = ROWS_A.find((r) => r[0] === key), v = parseFloat(el.value); if (Number.isFinite(v)) A[key][+i] = def[2] === '%' ? v / 100 : v; });
        on('#m3n', (el) => (A.years = +el.value));
        on('#m3min', (el) => { const v = parseFloat(el.value); if (v >= 0) A.minCashPct = v / 100; });
        on('#m3mino', (el) => { const v = parseFloat(el.value); if (v >= 0 && v < 100) A.minorityShare = v / 100; });
      }
      if (tab === 'fcfe') { on('#fe_g', (el) => { const v = parseFloat(el.value); if (Number.isFinite(v)) s.gF = v / 100; }); on('#fe_nonop', (el) => (s.nonOpOn = el.checked)); }
      if (tab === 'ddm') {
        on('#dd_mode', (el) => (s.ddm.mode = el.value));
        [['dd_g', 'g', 1], ['dd_d0', 'd0'], ['dd_g1', 'g1', 1], ['dd_n1', 'n1', 0, 1], ['dd_n2', 'n2', 0, 1], ['dd_gT', 'gT', 1]].forEach(([id, key, p, int]) => on('#' + id, (el) => { let v = parseFloat(el.value); if (!Number.isFinite(v)) return; if (p) v /= 100; if (int) v = Math.max(key === 'n1' ? 1 : 0, Math.round(v)); s.ddm[key] = v; }));
      }
      if (tab === 'ri') on('#ri_g', (el) => { const v = parseFloat(el.value); if (Number.isFinite(v)) s.riG = v / 100; });
      if (tab === 'rnav') {
        on('[data-ra]', (el) => { const x = s.rnav[+el.dataset.ra], f = el.dataset.f; if (f === 'name' || f === 'basis') x[f] = el.value; else if (f === 'fair') x.fair = el.value === '' ? null : parseFloat(el.value) / k; else x.taxRate = (parseFloat(el.value) || 0) / 100; });
        on('#rnAdd', () => s.rnav.push({ name: 'Tài sản đánh giá lại', book: 0, fair: null, taxRate: 0.2, basis: '' }), 'click');
      }
      if (tab === 'sotp') {
        on('[data-sp]', (el) => { const p = s.sotp[+el.dataset.sp], f = el.dataset.f; if (f === 'name' || f === 'method') p[f] = el.value; else { const v = parseFloat(el.value); if (Number.isFinite(v)) p[f] = f === 'metric' ? v / k : f === 'own' ? v / 100 : v; } });
        on('[data-spdel]', (el) => s.sotp.splice(+el.dataset.spdel, 1), 'click');
        on('#spAdd', () => s.sotp.push({ name: 'Bộ phận mới', method: 'direct', metric: 0, multiple: 1, own: 1 }), 'click');
        [['sp_nd', 'sotpNetDebt', k], ['sp_min', 'sotpMin', k], ['sp_disc', 'sotpDisc', 100]].forEach(([id, key, div]) => on('#' + id, (el) => { const v = parseFloat(el.value); if (Number.isFinite(v)) s[key] = v / div; }));
      }
      if (tab === 'mc') {
        U.$('#mcRun').addEventListener('click', () => {
          const c = s.mc, g = (id, p) => { const v = U.val(id, p); return E.isNum(v) ? v : null; };
          c.sims = Math.max(100, Math.min(20000, Math.round(g('mc_sims') || 1000))); c.seed = Math.round(g('mc_seed') || 1);
          [['mc_sdg', 'sdGrowth'], ['mc_capg', 'capGrowth'], ['mc_sdm', 'sdMargin'], ['mc_capm', 'capMargin'], ['mc_sdw', 'sdWacc'], ['mc_sdgt', 'sdG']].forEach(([id, key]) => { const v = g(id, 1); if (v !== null && v >= 0) c[key] = v; });
          const rho = g('mc_rho'); if (rho !== null) c.rho = Math.max(-0.99, Math.min(0.99, rho));
          s.mcRes = V2.monteCarloDCF(NFT.valuationAPI.P2(M), Object.assign({ price: M.price }, c));
          S.addLog('Định giá', co.ticker + ': Monte Carlo ' + c.sims + ' lần, seed ' + c.seed);
          redraw();
        });
      }
    },
  };
})(typeof window !== 'undefined' ? window : globalThis);
