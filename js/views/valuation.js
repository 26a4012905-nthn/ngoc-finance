/* View: Valuation Lab — DCF-FCFF, bội số, kịch bản, độ nhạy, Reverse DCF, Football Field, lịch sử phiên bản */
(function (G) {
  'use strict';
  const NFT = G.NFT, U = NFT.ui, E = NFT.engine, S = NFT.store, V = E.valuation, R = E.ratios;
  const esc = U.esc, pct = E.pct, fmt = E.fmt;
  const GROUPS = [['Mô hình', [['model', 'Mô hình 3 BCTC']]], ['Phương pháp', [['dcf', 'DCF – FCFF'], ['fcfe', 'FCFE'], ['ddm', 'DDM'], ['ri', 'Residual Income'], ['mult', 'Bội số'], ['rnav', 'RNAV'], ['sotp', 'SOTP']]], ['Phân tích', [['scen', 'Kịch bản · Độ nhạy · Reverse DCF'], ['mc', 'Monte Carlo']]], ['Kết quả', [['summary', 'Tổng hợp · Football Field'], ['history', 'Lịch sử'], ['guide', 'Phương pháp & ví dụ']]]];
  const TABS = GROUPS.flatMap((g) => g[1]);
  let tab = 'dcf';
  const models = {};

  function peerMultiples(co) {
    const peers = Object.values(S.companies()).filter((x) => x.sector === co.sector && x.ticker !== co.ticker);
    return peers.map((pc) => { const l = R.latest(pc.periods), ps = R.perShare(l, pc.price); return { t: pc.ticker, pe: ps.pe && ps.pe.valid ? ps.pe.value : null, pb: ps.pb && ps.pb.valid ? ps.pb.value : null, ev: ps.evEbitda && ps.evEbitda.valid ? ps.evEbitda.value : null }; });
  }
  function init(co) {
    // Kỳ quý → dùng chuỗi đã quy về năm (TTM hoặc ×4) để năm cơ sở có doanh thu, lợi nhuận của 12 tháng
    const ps = R.annualSeries(co.periods), c = ps[ps.length - 1], n = ps.length, qtr = R.isQuarter(c);
    const last3 = ps.slice(-3);
    const ebitM = E.mean(last3.map((p) => R.val(p, 'ebit') / p.revenue));
    const capexP = E.mean(last3.filter((p) => E.isNum(p.capex)).map((p) => p.capex / p.revenue));
    const nwc = V.operatingNWC(c);
    const hc = qtr ? R.histCagr(co.periods, 'revenue') : null;
    const hist = qtr ? (hc ? hc.value : 0.05) : n > 1 ? Math.pow(c.revenue / ps[0].revenue, 1 / (n - 1)) - 1 : 0.05;
    const g0 = Math.min(Math.max(hist, 0.02), 0.1);
    const debt = c.stDebt + c.ltDebt, avgDebt = n > 1 ? (debt + ps[n - 2].stDebt + ps[n - 2].ltDebt) / 2 : debt;
    const mcap = E.isNum(co.price) ? (co.price * c.shares * 1e6) / 1e9 : null;
    let beta = 1, betaRes = null;
    if (co.bars && co.bars.length > 260) {
      const D = NFT.demo, b = co.bars.slice(-253), idx = D.INDEX.slice(-253);
      if (b[0].d === idx[0].d) { betaRes = V.betaRegression(b.slice(1).map((x, i) => x.c / b[i].c - 1), idx.slice(1).map((x, i) => x.c / idx[i].c - 1), { bench: 'DEMO-INDEX', freq: 'ngày, 252 phiên' }); if (betaRes.valid) beta = +betaRes.value.toFixed(2); }
    }
    return {
      baseYear: c.__year, base: { revenue: c.revenue, nwc: nwc.value }, nwcRes: nwc, n: 5,
      growth: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => +(g0 - (g0 - 0.04) * Math.min(i, 4) / 4).toFixed(4)),
      ebitMargin: Array(10).fill(+ebitM.toFixed(4)), daPct: Array(10).fill(+(c.da / c.revenue).toFixed(4)), capexPct: Array(10).fill(+(capexP || 0.04).toFixed(4)), nwcPct: Array(10).fill(+(nwc.value / c.revenue).toFixed(4)),
      tax: 0.2, rf: 0.03, beta, betaU: +(beta / (1 + 0.8 * (debt / (mcap || 1)))).toFixed(3), betaMode: 'levered', betaRes, erp: 0.075, crp: 0, kdPre: +((c.interestExp / avgDebt) || 0.07).toFixed(4), wd: mcap ? +(debt / (debt + mcap)).toFixed(3) : 0.3,
      g: 0.03, tvMethod: 'growth', ronic: 0.12, midYear: false,
      bridge: { cash: c.cash + c.stInvest, excessCashPct: 1, nonOp: c.ltInvest, debt, minority: c.minority, preferred: 0, other: 0 },
      shares: c.shares, dilutive: 0, price: co.price, histCagr: hist, basisTo: c.__period, basisNote: c.__basis ? c.__basis.note + (hc ? ' CAGR doanh thu lịch sử tính trên TTM ' + hc.from + '–' + hc.to + '.' : ' Chưa đủ dữ liệu để tính CAGR lịch sử theo năm: tăng trưởng khởi tạo dùng mặc định 5%.') : '',
      scen: { bear: { growthDelta: -0.04, marginDelta: -0.015, erpDelta: 0.01, gDelta: -0.005, p: '' }, base: { growthDelta: 0, marginDelta: 0, erpDelta: 0, gDelta: 0, p: '' }, bull: { growthDelta: 0.03, marginDelta: 0.01, erpDelta: -0.005, gDelta: 0.005, p: '' } },
      mult: { pe: null, pb: null, ev: null }, weights: { dcf: 60, pe: 20, pb: 0, ev: 20, dcf3: 0, fcfe: 0, ddm: 0, ri: 0, rnav: 0, sotp: 0 }, note: '',
    };
  }
  const model = (co) => models[co.ticker] || (models[co.ticker] = init(co));
  const P2 = (M) => Object.assign({}, M, { growth: M.growth.slice(0, M.n), ebitMargin: M.ebitMargin.slice(0, M.n), daPct: M.daPct.slice(0, M.n), capexPct: M.capexPct.slice(0, M.n), nwcPct: M.nwcPct.slice(0, M.n) });

  function readInputs(M) {
    const g = (id, p) => U.val(id, p);
    const set = (k, v) => { if (E.isNum(v)) M[k] = v; };
    set('rf', g('v_rf', 1)); set('beta', g('v_beta')); set('betaU', g('v_betaU')); set('erp', g('v_erp', 1)); set('crp', g('v_crp', 1)); set('kdPre', g('v_kd', 1)); set('wd', g('v_wd', 1)); set('tax', g('v_tax', 1)); set('g', g('v_g', 1)); set('ronic', g('v_ronic', 1)); set('shares', g('v_sh')); set('dilutive', g('v_dil')); set('price', g('v_price'));
    const bm = U.$('#v_bm'); if (bm) M.betaMode = bm.value;
    const tv = U.$('#v_tv'); if (tv) M.tvMethod = tv.value;
    const my = U.$('#v_mid'); if (my) M.midYear = my.checked;
    const nn = U.$('#v_n'); if (nn) M.n = +nn.value;
    const k = U.UNITS[S.prefs.unit][1];
    [['cash', 'b_cash'], ['nonOp', 'b_nonop'], ['debt', 'b_debt'], ['minority', 'b_min'], ['preferred', 'b_pref'], ['other', 'b_oth']].forEach(([key, id]) => { const v = g(id); if (E.isNum(v)) M.bridge[key] = v / k; });
    const ex = g('b_ex', 1); if (E.isNum(ex)) M.bridge.excessCashPct = ex;
    ['growth', 'ebitMargin', 'daPct', 'capexPct', 'nwcPct'].forEach((row) => { for (let i = 0; i < M.n; i++) { const v = g('a_' + row + '_' + i, 1); if (E.isNum(v)) M[row][i] = v; } });
  }

  function dcfInputs(M) {
    const k = U.UNITS[S.prefs.unit][1], ul = U.unitLabel();
    const years = Array.from({ length: M.n }, (_, i) => M.baseYear + i + 1);
    const rows = [['growth', 'Tăng trưởng doanh thu'], ['ebitMargin', 'Biên EBIT'], ['daPct', 'Khấu hao / Doanh thu'], ['capexPct', 'CAPEX / Doanh thu'], ['nwcPct', 'Vốn lưu động HĐ / Doanh thu']];
    return '<section class="card c12"><h3>Giả định dự phóng <small>chỉnh như Excel — mô hình tự tính lại · % theo năm</small></h3>' +
      (M.basisNote ? '<div class="callout"><b>Kỳ gần nhất là quý — năm cơ sở = 12 tháng đến ' + esc(M.basisTo) + '.</b> ' + esc(M.basisNote) + '</div>' : '') +
      '<div class="callout">Giá trị khởi tạo được tính từ lịch sử (biên EBIT bình quân 3 năm, CAPEX/DT bình quân 3 năm, NWC/DT năm cơ sở; tăng trưởng khởi tạo từ CAGR doanh thu lịch sử ' + pct(M.histCagr, 1) + ' giảm dần về 4%). Đây là điểm xuất phát, không phải dự báo — hãy thay bằng giả định có cơ sở (công suất, đơn hàng, giá bán).</div>' +
      '<div class="scroll"><table class="tbl"><thead><tr><th>Giả định (%)</th>' + years.map((y) => '<th class="r">' + y + 'F</th>').join('') + '</tr></thead><tbody>' + rows.map(([r, l]) => '<tr><td>' + l + '</td>' + years.map((_, i) => '<td class="r"><input class="grid-in" id="a_' + r + '_' + i + '" type="number" step="0.1" value="' + +(M[r][i] * 100).toFixed(2) + '" aria-label="' + esc(l + ' ' + years[i]) + '"></td>').join('') + '</tr>').join('') + '</tbody></table></div>' +
      '<div class="form" style="margin-top:10px"><label class="fld"><span>Số năm dự phóng</span><select id="v_n">' + [3, 4, 5, 6, 7, 8, 9, 10].map((x) => '<option' + (x === M.n ? ' selected' : '') + '>' + x + '</option>').join('') + '</select></label>' + U.field('v_tax', 'Thuế suất mô hình', +(M.tax * 100).toFixed(2), { suffix: '%', tip: 'Mặc định 20% (thuế suất TNDN phổ thông) — đối chiếu luật hiện hành và ưu đãi thuế riêng của doanh nghiệp.' }) + '<label class="fld"><span>Quy ước chiết khấu</span><span style="display:flex;gap:6px;align-items:center;height:36px"><input type="checkbox" id="v_mid"' + (M.midYear ? ' checked' : '') + ' style="width:18px;height:18px">Giữa năm (mid-year)</span></label></div></section>' +
      '<section class="card c6"><h3>Chi phí vốn</h3><div class="form">' + U.field('v_rf', 'Lãi suất phi rủi ro Rf', +(M.rf * 100).toFixed(3), { suffix: '%', tip: 'GIẢ ĐỊNH: cần cập nhật từ lợi suất TPCP Việt Nam 10 năm tại ngày định giá (HNX/VBMA). VND, không rủi ro tín dụng điều chỉnh.' }) +
      '<label class="fld"><span>Cách xác định Beta</span><select id="v_bm"><option value="levered"' + (M.betaMode === 'levered' ? ' selected' : '') + '>Hồi quy / nhập βL</option><option value="relever"' + (M.betaMode === 'relever' ? ' selected' : '') + '>Tái đòn bẩy βu (Hamada)</option></select></label>' + U.field('v_beta', 'Beta (βL)', M.beta, { tip: M.betaRes && M.betaRes.valid ? 'Hồi quy DEMO vs DEMO-INDEX, 252 phiên: β = ' + fmt(M.betaRes.value, 3) + ', R² = ' + fmt(M.betaRes.intermediates.r2, 3) : 'Nhập beta' }) + U.field('v_betaU', 'Beta không đòn bẩy βu', M.betaU) +
      U.field('v_erp', 'Phần bù rủi ro TT (ERP)', +(M.erp * 100).toFixed(2), { suffix: '%', tip: 'GIẢ ĐỊNH người dùng. Nếu ERP đã gồm rủi ro quốc gia thì đặt CRP = 0.' }) + U.field('v_crp', 'Phần bù rủi ro quốc gia (CRP)', +(M.crp * 100).toFixed(2), { suffix: '%' }) + U.field('v_kd', 'Chi phí nợ trước thuế Kd', +(M.kdPre * 100).toFixed(2), { suffix: '%', tip: 'Khởi tạo = chi phí lãi vay / nợ vay bình quân năm cơ sở (lịch sử). Nên thay bằng lãi vay cận biên.' }) + U.field('v_wd', 'Tỷ trọng nợ mục tiêu D/(D+E)', +(M.wd * 100).toFixed(1), { suffix: '%', tip: 'Khởi tạo theo giá trị thị trường: Nợ vay / (Nợ vay + Vốn hóa).' }) + '</div>' +
      (M.betaRes ? '<p class="tiny">Beta hồi quy: ' + U.num(M.betaRes, fmt(M.betaRes.value, 3)) + ' — nhấn để xem benchmark, số quan sát, R² và hạn chế.</p>' : '') + '</section>' +
      '<section class="card c6"><h3>Giá trị cuối kỳ và cầu nối EV → Equity <small>' + esc(ul) + '</small></h3><div class="form"><label class="fld"><span>Phương pháp Terminal Value</span><select id="v_tv"><option value="growth"' + (M.tvMethod === 'growth' ? ' selected' : '') + '>FCFF(n) × (1+g)</option><option value="reinvest"' + (M.tvMethod === 'reinvest' ? ' selected' : '') + '>NOPAT × (1+g) × (1 − g/RONIC)</option></select></label>' + U.field('v_g', 'Tăng trưởng dài hạn g', +(M.g * 100).toFixed(2), { suffix: '%' }) + U.field('v_ronic', 'RONIC (dài hạn)', +(M.ronic * 100).toFixed(2), { suffix: '%' }) +
      U.field('b_cash', 'Tiền + ĐTTC ngắn hạn', +(M.bridge.cash * k).toFixed(2)) + U.field('b_ex', 'Tỷ lệ tiền dư thừa', +(M.bridge.excessCashPct * 100).toFixed(0), { suffix: '%', tip: 'Phần tiền không cần cho hoạt động. GIẢ ĐỊNH.' }) + U.field('b_nonop', 'Tài sản ngoài hoạt động', +(M.bridge.nonOp * k).toFixed(2), { tip: 'Khởi tạo = Đầu tư dài hạn (chưa phản ánh trong FCFF).' }) + U.field('b_debt', 'Nợ vay tài chính', +(M.bridge.debt * k).toFixed(2)) + U.field('b_min', 'Lợi ích CĐ không kiểm soát', +(M.bridge.minority * k).toFixed(2)) + U.field('b_pref', 'Cổ phần ưu đãi', +(M.bridge.preferred * k).toFixed(2)) + U.field('b_oth', 'Nghĩa vụ tương đương nợ khác', +(M.bridge.other * k).toFixed(2)) +
      U.field('v_sh', 'Số cp lưu hành (triệu)', M.shares) + U.field('v_dil', 'Cp pha loãng tiềm năng (triệu)', M.dilutive, { tip: 'ESOP, quyền chọn, trái phiếu chuyển đổi có khả năng thực hiện.' }) + U.field('v_price', 'Giá thị trường (đồng)', M.price) + '</div></section>';
  }

  function dcfResults(M, co) {
    const r = V.dcf(P2(M));
    if (!r.valid) return '<section class="card c12"><h3>Kết quả</h3><div class="callout">' + r.warnings.map(esc).join('<br>') + '</div></section>';
    const I = r.intermediates, k = U.UNITS[S.prefs.unit][1], ul = U.unitLabel();
    const cr = (name, value, unit, formula, steps) => E.result({ name, value, unit, formula, steps });
    const evR = cr('Giá trị hoạt động kinh doanh (EV)', I.ev, 'tỷ đồng', 'EV = Σ PV(FCFF) + PV(TV)', [fmt(I.sumPV) + ' + ' + fmt(I.pvTV) + ' = ' + fmt(I.ev)]);
    const eqR = cr('Giá trị vốn chủ sở hữu phổ thông', I.equity, 'tỷ đồng', 'Equity = EV + điều chỉnh cầu nối', I.bridge.map((b) => b.label + ': ' + fmt(b.v)));
    const mosR = E.isNum(I.mos) ? V.marginOfSafety(r.value, M.price) : E.fail({ name: 'Biên an toàn' }, 'Thiếu giá thị trường hoặc giá trị nội tại ≤ 0.');
    const upR = E.isNum(I.upside) ? cr('Upside/Downside', I.upside, '%', '(Giá trị nội tại − Giá thị trường) / Giá thị trường', ['(' + fmt(r.value, 0) + ' − ' + fmt(M.price, 0) + ') / ' + fmt(M.price, 0) + ' = ' + pct(I.upside)]) : E.fail({ name: 'Upside' }, 'Thiếu giá.');
    const tvR = cr('Terminal Value', I.tv, 'tỷ đồng', 'TV = FCFF(n+1) / (WACC − g)', r.steps.filter((s) => /TV|FCFF\(n\+1\)/.test(s)));
    const mx = Math.max(...I.bridge.map((b) => Math.abs(b.v)), Math.abs(I.equity));
    return '<section class="card c12"><h3>Kết quả DCF – FCFF <small>ngày định giá: cuối năm ' + M.baseYear + ' · giá so sánh ngày ' + esc(E.dmy(co.priceDate)) + '</small></h3><div class="kpis">' +
      [['Giá trị nội tại / cp', U.num(r, fmt(r.value, 0) + ' đ')], ['Giá thị trường', fmt(M.price, 0) + ' đ'], ['Biên an toàn', U.num(mosR)], ['Upside/Downside', U.num(upR)], ['WACC', U.num(I.waccRes)], ['Ke (CAPM)', U.num(I.keRes)], ['EV (' + ul + ')', U.num(evR, U.money(I.ev))], ['Equity (' + ul + ')', U.num(eqR, U.money(I.equity))], ['TV / EV', E.pct(I.tvShare, 1)], ['Terminal Value', U.num(tvR, U.money(I.tv))]].map(([l, v]) => '<div class="kpi"><span>' + l + '</span>' + v + '</div>').join('') + '</div>' +
      (r.warnings.length ? '<h4>Kiểm tra mô hình</h4><ul class="warns">' + r.warnings.map((w) => '<li>' + esc(w) + '</li>').join('') + '</ul>' : '<p class="up">✓ Không phát hiện cảnh báo trong các kiểm tra tự động (TV/EV, g so với Rf, tái đầu tư hàm ý, NWC).</p>') +
      '<h4>Bảng dự phóng FCFF (' + esc(ul) + ')</h4><div class="scroll"><table class="tbl"><thead><tr><th></th><th class="r">' + M.baseYear + ' (cơ sở)</th>' + I.rows.map((x) => '<th class="r">' + x.year + 'F</th>').join('') + '</tr></thead><tbody>' +
      [['Doanh thu', 'revenue', M.base.revenue], ['Tăng trưởng', 'growth', null, 1], ['EBIT', 'ebit'], ['Biên EBIT', 'ebitMargin', null, 1], ['NOPAT = EBIT × (1 − T)', 'nopat'], ['+ Khấu hao', 'da'], ['− CAPEX', 'capex'], ['Vốn lưu động HĐ', 'nwc', M.base.nwc], ['− ΔNWC', 'dnwc'], ['= FCFF', 'fcff', null, 0, 1], ['Hệ số chiết khấu', 'df', null, 2], ['PV(FCFF)', 'pv', null, 0, 1]].map(([l, key, b, p, sub]) => '<tr' + (sub ? ' class="sub"' : '') + '><td>' + esc(l) + '</td><td class="r">' + (E.isNum(b) ? U.money(b) : '') + '</td>' + I.rows.map((x) => '<td class="r">' + (p === 1 ? pct(x[key], 1) : p === 2 ? fmt(x[key], 4) : U.money(x[key])) + '</td>').join('') + '</tr>').join('') + '</tbody></table></div>' +
      '<div class="grid" style="margin-top:8px"><div class="c6"><h4>Hiện giá dòng tiền (' + esc(ul) + ')</h4>' + U.bars(I.rows.map((x) => x.year + 'F').concat(['PV(TV)']), I.rows.map((x) => x.pv * k).concat([I.pvTV * k]), (v) => fmt(v, 0)) + '</div>' +
      '<div class="c6"><h4>Enterprise-to-Equity Value Bridge (' + esc(ul) + ')</h4><div class="hbars">' + I.bridge.concat([{ label: '= Giá trị vốn chủ sở hữu phổ thông', v: I.equity }]).map((b) => '<div class="hb"><span class="hl">' + esc(b.label) + '</span><span class="ht"><span class="hf' + (b.v < 0 ? ' neg' : '') + '" style="width:' + (Math.abs(b.v) / mx) * 100 + '%"></span></span><span class="hv">' + U.money(b.v) + '</span></div>').join('') + '</div></div></div>' +
      '<details class="pro-only" style="margin-top:10px"' + (S.prefs.mode === 'learn' ? ' open' : '') + '><summary><b>Toàn bộ lời giải từng bước (Calculation Trace)</b></summary><ol class="steps">' + r.steps.map((s) => '<li>' + esc(s) + '</li>').join('') + '</ol><h4>Giả định</h4><ul>' + r.assumptions.map((a) => '<li>' + esc(a) + '</li>').join('') + '</ul></details>' +
      U.learn('<p>Đọc kết quả: giá trị nội tại là ước tính có điều kiện theo giả định đang nhập. Nếu TV chiếm phần lớn EV, phần lớn giá trị đến từ sau năm ' + (M.baseYear + M.n) + ' — hãy kiểm tra ma trận độ nhạy WACC × g ở tab Kịch bản.</p>') +
      '<div class="btns"><textarea id="v_note" class="code" rows="2" style="font-family:inherit" placeholder="Ghi chú cho phiên bản định giá (cơ sở giả định, nguồn dữ liệu)…">' + esc(M.note) + '</textarea><button class="btn pri" id="saveVer">Lưu phiên bản định giá</button></div></section>';
  }

  function multiples(M, co) {
    const c = co.periods[co.periods.length - 1], ps = R.perShare(R.latest(co.periods), M.price), pm = peerMultiples(co);
    const med = (k) => E.median(pm.map((x) => x[k]));
    ['pe', 'pb', 'ev'].forEach((k) => { if (!E.isNum(M.mult[k])) M.mult[k] = E.isNum(med(k)) ? +med(k).toFixed(2) : null; });
    const ebitda = R.val(c, 'ebitda'), nd = R.val(c, 'netDebt');
    const vPE = V.multipleValue('pe', ps.eps.value, M.mult.pe), vPB = V.multipleValue('pb', ps.bvps.value, M.mult.pb), vEV = V.multipleValue('ev', ebitda, M.mult.ev, { netDebt: nd, minority: c.minority, shares: c.shares });
    const roe = R.computeAll(co.periods).slice(-1)[0].roe, ke = V.capm(M.rf, M.beta, M.erp, M.crp);
    const jpb = roe.valid && ke.valid && ke.value > M.g ? (roe.value - M.g) / (ke.value - M.g) : null;
    return { vPE, vPB, vEV, ps, pm, jpb, roe, ke, html: '<div class="grid"><section class="card c12"><h3>Doanh nghiệp so sánh <small>cùng ngành ' + esc(co.sector) + ', loại trừ ' + esc(co.ticker) + '</small></h3><table class="tbl"><thead><tr><th>Mã</th><th class="r">P/E</th><th class="r">P/B</th><th class="r">EV/EBITDA</th></tr></thead><tbody>' + pm.map((x) => '<tr><td>' + esc(x.t) + '</td><td class="r">' + fmt(x.pe) + '</td><td class="r">' + fmt(x.pb) + '</td><td class="r">' + fmt(x.ev) + '</td></tr>').join('') + '<tr class="sub"><td>Trung vị</td><td class="r">' + fmt(med('pe')) + '</td><td class="r">' + fmt(med('pb')) + '</td><td class="r">' + fmt(med('ev')) + '</td></tr></tbody></table><p class="tiny">Hệ số mục tiêu khởi tạo bằng trung vị nhóm so sánh. Nhóm chỉ có ' + pm.length + ' doanh nghiệp DEMO — quá nhỏ để kết luận; hãy điều chỉnh theo khác biệt tăng trưởng, rủi ro và chất lượng lợi nhuận.</p></section>' +
      '<section class="card c4"><h3>P/E</h3><div class="form">' + U.field('m_pe', 'P/E mục tiêu', M.mult.pe) + '</div><p>EPS năm ' + esc(c.__period) + ': ' + U.num(ps.eps) + ' đ</p><div class="big">' + U.num(vPE, vPE.valid ? fmt(vPE.value, 0) : 'N/A') + '</div><p class="tiny">EPS năm gần nhất dùng thay EPS TTM (chưa có dữ liệu quý). Chưa chuẩn hóa thu nhập bất thường — lợi nhuận khác năm cơ sở: ' + U.money(c.otherNet) + ' ' + esc(U.unitLabel()) + '.</p></section>' +
      '<section class="card c4"><h3>P/B</h3><div class="form">' + U.field('m_pb', 'P/B mục tiêu', M.mult.pb) + '</div><p>BVPS: ' + U.num(ps.bvps) + ' đ</p><div class="big">' + U.num(vPB, vPB.valid ? fmt(vPB.value, 0) : 'N/A') + '</div><p class="tiny">Tham chiếu P/B hợp lý = (ROE − g)/(Ke − g) = (' + pct(roe.value) + ' − ' + pct(M.g) + ')/(' + pct(ke.value) + ' − ' + pct(M.g) + ') = ' + (E.isNum(jpb) ? fmt(jpb, 2) : 'N/A') + ' lần (giả định ROE bền vững).</p></section>' +
      '<section class="card c4"><h3>EV/EBITDA</h3><div class="form">' + U.field('m_ev', 'EV/EBITDA mục tiêu', M.mult.ev) + '</div><p>EBITDA: ' + U.money(ebitda) + ' ' + esc(U.unitLabel()) + '</p><div class="big">' + U.num(vEV, vEV.valid ? fmt(vEV.value, 0) : 'N/A') + '</div><p class="tiny">Đã trừ nợ ròng ' + U.money(nd) + ' và lợi ích CĐKKS ' + U.money(c.minority) + ' (' + esc(U.unitLabel()) + ') khi chuyển EV sang Equity.</p></section></div>' };
  }

  function scenarios(M, co) {
    const base = P2(M);
    const out = ['bear', 'base', 'bull'].map((k) => ({ k, r: V.scenario(base, M.scen[k]) }));
    const ps = out.map((x) => parseFloat(M.scen[x.k].p));
    const prob = ps.every(E.isNum) ? V.probabilityWeighted(out.map((x, i) => ({ name: x.k, p: ps[i] / 100, v: x.r.valid ? x.r.value : null }))) : null;
    const W0 = V.dcf(base);
    const w0 = W0.valid ? W0.intermediates.wacc : M.rf + M.beta * M.erp;
    const ws = [-0.02, -0.01, -0.005, 0, 0.005, 0.01, 0.02].map((d) => w0 + d), gs = [-0.01, -0.005, 0, 0.005, 0.01].map((d) => M.g + d);
    const sens = V.sensitivity(base, ws, gs);
    const gds = [-0.04, -0.02, 0, 0.02, 0.04], mds = [-0.02, -0.01, 0, 0.01, 0.02];
    const sens2 = gds.map((gd) => mds.map((md) => { const r = V.scenario(base, { growthDelta: gd, marginDelta: md }); return r.valid ? r.value : null; }));
    const rev = V.reverseDCF(base, M.price);
    const lab = { bear: 'Bear case', base: 'Base case', bull: 'Bull case' };
    const cell = (v, b) => '<td class="' + (b ? 'base' : '') + '" style="' + (E.isNum(v) && E.isNum(M.price) ? U.heat(v / M.price - 1, 0.6) : 'background:var(--na)') + '">' + (E.isNum(v) ? fmt(v, 0) : 'Không hợp lệ') + '</td>';
    return '<div class="grid"><section class="card c12"><h3>Phân tích kịch bản <small>điều chỉnh so với giả định cơ sở</small></h3><div class="scroll"><table class="tbl"><thead><tr><th>Kịch bản</th><th class="r">Δ tăng trưởng DT</th><th class="r">Δ biên EBIT</th><th class="r">Δ ERP</th><th class="r">Δ g dài hạn</th><th class="r">Xác suất (tùy chọn)</th><th class="r">WACC</th><th class="r">EV</th><th class="r">Giá trị/cp</th><th class="r">vs giá</th></tr></thead><tbody>' +
      out.map(({ k, r }) => '<tr><td><b>' + lab[k] + '</b></td>' + ['growthDelta', 'marginDelta', 'erpDelta', 'gDelta'].map((f) => '<td class="r"><input class="grid-in" type="number" step="0.1" id="s_' + k + '_' + f + '" value="' + +(M.scen[k][f] * 100).toFixed(2) + '"' + (k === 'base' ? ' disabled' : '') + '></td>').join('') + '<td class="r"><input class="grid-in" type="number" step="1" id="s_' + k + '_p" value="' + esc(M.scen[k].p) + '" placeholder="%"></td><td class="r">' + (r.valid ? pct(r.intermediates.wacc) : 'N/A') + '</td><td class="r">' + (r.valid ? U.money(r.intermediates.ev) : 'N/A') + '</td><td class="r">' + (r.valid ? U.num(r, fmt(r.value, 0)) : '<span class="down">' + esc(r.warnings[0]) + '</span>') + '</td><td class="r">' + (r.valid && E.isNum(M.price) ? pct(r.value / M.price - 1, 1) : 'N/A') + '</td></tr>').join('') + '</tbody></table></div>' +
      '<p>' + (prob ? (prob.valid ? 'Giá trị kỳ vọng theo xác suất: ' + U.num(prob, fmt(prob.value, 0) + ' đ') : '<span class="down">' + esc(prob.warnings[0]) + '</span>') : '<span class="muted">Chỉ tính giá trị kỳ vọng theo xác suất khi bạn nhập xác suất cho cả 3 kịch bản và tổng bằng 100%.</span>') + '</p></section>' +
      '<section class="card c7"><h3>Độ nhạy: WACC × tăng trưởng dài hạn g <small>giá trị/cp (đồng) · màu so với giá thị trường</small></h3><div class="scroll"><table class="tbl sens"><thead><tr><th>WACC \\ g</th>' + gs.map((g) => '<th class="r">' + pct(g, 1) + '</th>').join('') + '</tr></thead><tbody>' + ws.map((w, i) => '<tr><th>' + pct(w, 2) + '</th>' + gs.map((g, j) => cell(sens[i][j], i === 3 && j === 2)).join('') + '</tr>').join('') + '</tbody></table></div><p class="tiny">Ô viền đậm = giả định cơ sở. "Không hợp lệ" khi WACC ≤ g.</p></section>' +
      '<section class="card c5"><h3>Reverse DCF <small>giá thị trường đang hàm ý gì?</small></h3>' + (rev.valid ? '<div class="big">' + U.num(rev, pct(rev.value, 2)) + '</div><p>Tăng trưởng doanh thu bình quân/năm trong ' + M.n + ' năm mà giá ' + fmt(M.price, 0) + ' đ hàm ý, khi giữ nguyên biên EBIT, CAPEX, NWC, WACC và g.</p><table class="kv"><tr><th>CAGR doanh thu lịch sử</th><td>' + pct(M.histCagr, 1) + '</td></tr><tr><th>Tăng trưởng giả định (bình quân)</th><td>' + pct(E.mean(base.growth), 1) + '</td></tr></table><p class="tiny">' + (rev.value < E.mean(base.growth) ? 'Thị trường đang kỳ vọng tăng trưởng thấp hơn giả định của bạn.' : 'Thị trường đang kỳ vọng tăng trưởng cao hơn giả định của bạn.') + ' Đối chiếu thêm với công suất, đơn hàng và khả năng tài trợ tăng trưởng.</p>' : '<div class="callout">' + esc(rev.warnings.join(' ')) + '</div>') + '</section>' +
      '<section class="card c12"><h3>Độ nhạy: tăng trưởng doanh thu × biên EBIT <small>điều chỉnh cộng thêm vào mọi năm dự phóng</small></h3><div class="scroll"><table class="tbl sens"><thead><tr><th>Δ tăng trưởng \\ Δ biên EBIT</th>' + mds.map((m) => '<th class="r">' + (m >= 0 ? '+' : '') + fmt(m * 100, 1) + ' đ%</th>').join('') + '</tr></thead><tbody>' + gds.map((g, i) => '<tr><th>' + (g >= 0 ? '+' : '') + fmt(g * 100, 1) + ' đ%</th>' + mds.map((m, j) => cell(sens2[i][j], i === 2 && j === 2)).join('') + '</tr>').join('') + '</tbody></table></div><p class="tiny">Monte Carlo cho định giá chưa triển khai trong phiên bản này (Giai đoạn 2).</p></section></div>';
  }

  function summary(M, co) {
    const base = P2(M), d = V.dcf(base), mu = multiples(M, co);
    const ext = NFT.valuationExt ? NFT.valuationExt.results(co, M) : [];
    const W0 = d.valid ? d.intermediates.wacc : null;
    const sensVals = W0 ? V.sensitivity(base, [W0 - 0.01, W0, W0 + 0.01], [M.g - 0.005, M.g, M.g + 0.005]).flat().filter(E.isNum) : [];
    const pmr = (k) => { const v = mu.pm.map((x) => x[k]).filter(E.isNum); return v.length ? [Math.min(...v), Math.max(...v)] : null; };
    const c = co.periods[co.periods.length - 1];
    const rngs = [
      ['DCF – FCFF (WACC ±1%, g ±0,5%)', sensVals.length ? [Math.min(...sensVals), Math.max(...sensVals)] : null, d.valid ? d.value : null],
      ['P/E (khoảng P/E nhóm so sánh)', pmr('pe') && mu.ps.eps.value > 0 ? pmr('pe').map((m) => m * mu.ps.eps.value) : null, mu.vPE.valid ? mu.vPE.value : null],
      ['P/B (khoảng P/B nhóm so sánh)', pmr('pb') && mu.ps.bvps.value > 0 ? pmr('pb').map((m) => m * mu.ps.bvps.value) : null, mu.vPB.valid ? mu.vPB.value : null],
      ['EV/EBITDA (khoảng nhóm so sánh)', pmr('ev') ? pmr('ev').map((m) => V.multipleValue('ev', R.val(c, 'ebitda'), m, { netDebt: R.val(c, 'netDebt'), minority: c.minority, shares: c.shares }).value) : null, mu.vEV.valid ? mu.vEV.value : null],
    ].concat(ext.filter((x) => x.r.valid).map((x) => [x.name + (x.rangeLabel ? ' (' + x.rangeLabel + ')' : ''), x.range, x.r.value]));
    const all = rngs.flatMap((r) => (r[1] || []).concat(E.isNum(r[2]) ? [r[2]] : [])).concat(E.isNum(M.price) ? [M.price] : []);
    const lo = Math.min(...all) * 0.9, hi = Math.max(...all) * 1.05, X = (v) => ((v - lo) / (hi - lo)) * 100;
    const items = [['dcf', 'DCF – FCFF', d], ['pe', 'P/E', mu.vPE], ['pb', 'P/B', mu.vPB], ['ev', 'EV/EBITDA', mu.vEV]].concat(ext.map((x) => [x.key, x.name, x.r]));
    const wsum = items.reduce((s, [k]) => s + (+M.weights[k] || 0), 0);
    const wres = V.weighted(items.map(([k, n, r]) => ({ name: n, w: (+M.weights[k] || 0) / 100, v: r.valid ? r.value : null })));
    const mos = wres.valid ? V.marginOfSafety(wres.value, M.price) : null;
    return { d, wres, ext, mu, html: '<div class="grid"><section class="card c8"><h3>Football Field Chart <small>đồng/cp · vạch đỏ = giá thị trường ' + fmt(M.price, 0) + ' · vạch đậm = giá trị điểm</small></h3><div class="ff">' + rngs.map(([l, r, p]) => '<div class="ffr"><span>' + esc(l) + '</span><span class="fft">' + (r ? '<span class="ffb" style="left:' + X(Math.min(...r)) + '%;width:' + Math.max(0.5, X(Math.max(...r)) - X(Math.min(...r))) + '%" title="' + fmt(Math.min(...r), 0) + ' – ' + fmt(Math.max(...r), 0) + '"></span>' : '') + (E.isNum(p) ? '<span class="ffm" style="left:' + X(p) + '%"></span>' : '') + (E.isNum(M.price) ? '<span class="ffp" style="left:' + X(M.price) + '%"></span>' : '') + '</span></div><div class="ffr"><span></span><span class="tiny">' + (r ? fmt(Math.min(...r), 0) + ' – ' + fmt(Math.max(...r), 0) : 'N/A') + (E.isNum(p) ? ' · điểm: ' + fmt(p, 0) : '') + '</span></div>').join('') + '</div></section>' +
      '<section class="card c4"><h3>Giá trị tổng hợp theo trọng số</h3><div class="form">' + items.map(([k, n, r]) => U.field('w_' + k, n + (r.valid ? ' (' + fmt(r.value, 0) + ')' : ' (N/A)'), M.weights[k], { suffix: '%' })).join('') + '</div><p class="tiny">Tổng trọng số: <b class="' + (wsum === 100 ? 'up' : 'down') + '">' + wsum + '%</b></p>' + (wres.valid ? '<div class="big">' + U.num(wres, fmt(wres.value, 0) + ' đ') + '</div><p>Biên an toàn: ' + (mos && mos.valid ? U.num(mos) : 'N/A') + '</p>' : '<div class="callout">' + esc(wres.warnings.join(' ')) + '</div>') +
      '<p class="tiny">Hệ thống không tự lấy trung bình các phương pháp. Chỉ kết hợp khi bạn nhập trọng số có cơ sở và các phương pháp cùng đo giá trị vốn chủ sở hữu phổ thông tại cùng ngày định giá.</p></section>' +
      '<section class="card c12"><h3>Valuation Dashboard</h3><table class="tbl"><tbody>' + [['Ngày định giá', 'Cuối năm ' + M.baseYear + ' (giá so sánh ' + E.dmy(co.priceDate) + ')'], ['Giá thị trường', fmt(M.price, 0) + ' đ'], ['Giá trị hoạt động kinh doanh (DCF)', d.valid ? U.money(d.intermediates.ev) + ' ' + U.unitLabel() : 'N/A'], ['Giá trị vốn chủ sở hữu (DCF)', d.valid ? U.money(d.intermediates.equity) + ' ' + U.unitLabel() : 'N/A'], ['Giá trị nội tại/cp (DCF cơ sở)', d.valid ? fmt(d.value, 0) + ' đ' : 'N/A'], ['Khoảng giá trị hợp lý (độ nhạy DCF)', sensVals.length ? fmt(Math.min(...sensVals), 0) + ' – ' + fmt(Math.max(...sensVals), 0) + ' đ' : 'N/A'], ['Chất lượng dữ liệu', co.kind === 'DEMO' ? 'DEMO — giả lập; không dùng cho quyết định thực tế' : 'Dữ liệu người dùng nhập — cần đối chiếu tài liệu gốc'], ['Giả định chính', 'Rf ' + pct(M.rf) + ' · β ' + fmt(M.beta, 2) + ' · ERP ' + pct(M.erp) + ' · Kd ' + pct(M.kdPre) + ' · D/(D+E) ' + pct(M.wd, 1) + ' · g ' + pct(M.g)]].map((r) => '<tr><td>' + esc(r[0]) + '</td><td>' + esc(r[1]) + '</td></tr>').join('') + '</tbody></table></section></div>' };
  }

  function history(co) {
    const vs = S.valuations(co.ticker);
    if (!vs.length) return '<div class="card"><p>Chưa có phiên bản định giá nào cho ' + esc(co.ticker) + '. Lưu phiên bản ở tab DCF.</p></div>';
    const KEYS = [['rf', 'Rf', 1], ['beta', 'Beta'], ['erp', 'ERP', 1], ['kdPre', 'Kd', 1], ['wd', 'D/(D+E)', 1], ['g', 'g', 1], ['tax', 'Thuế suất', 1], ['n', 'Số năm']];
    return '<div class="card"><h3>Lịch sử định giá ' + esc(co.ticker) + ' <small>' + vs.length + ' phiên bản · không ghi đè</small></h3><div class="scroll"><table class="tbl stack"><thead><tr><th>Phiên bản</th><th>Thời điểm lưu</th><th class="r">DCF/cp</th><th class="r">Tổng hợp</th><th class="r">Giá TT</th><th>Thay đổi giả định so với phiên bản trước</th><th>Ghi chú</th></tr></thead><tbody>' +
      vs.slice().reverse().map((v, i, arr) => { const p = arr[i + 1]; const diff = p ? KEYS.filter(([k]) => v.inputs[k] !== p.inputs[k]).map(([k, l, isP]) => l + ': ' + (isP ? pct(p.inputs[k]) : fmt(p.inputs[k], 2)) + ' → ' + (isP ? pct(v.inputs[k]) : fmt(v.inputs[k], 2))) : []; const gd = p && JSON.stringify(v.inputs.growth) !== JSON.stringify(p.inputs.growth); const md = p && JSON.stringify(v.inputs.ebitMargin) !== JSON.stringify(p.inputs.ebitMargin); return '<tr><td><b>' + esc(v.id) + '</b></td><td>' + esc(v.savedAt) + '</td><td class="r">' + fmt(v.dcf, 0) + (p && E.isNum(p.dcf) ? ' <small class="' + (v.dcf >= p.dcf ? 'up' : 'down') + '">(' + pct(v.dcf / p.dcf - 1, 1) + ')</small>' : '') + '</td><td class="r">' + (E.isNum(v.weighted) ? fmt(v.weighted, 0) : 'N/A') + '</td><td class="r">' + fmt(v.price, 0) + '</td><td>' + esc(p ? diff.concat(gd ? ['Tăng trưởng DT thay đổi'] : []).concat(md ? ['Biên EBIT thay đổi'] : []).join('; ') || 'Không đổi giả định chính' : 'Phiên bản đầu tiên') + '</td><td>' + esc(v.note) + '</td></tr>'; }).join('') + '</tbody></table></div><p class="tiny">Phiên bản lưu trong trình duyệt này (localStorage). Xóa dữ liệu trình duyệt sẽ mất lịch sử — hãy sao chép JSON để lưu trữ.</p><div class="btns"><button class="btn" id="cpHist">Sao chép toàn bộ lịch sử (JSON)</button></div></div>';
  }

  function guide() {
    const ex = { ebit: U.val('x_ebit') ?? 500, t: U.val('x_t', 1) ?? 0.2, da: U.val('x_da') ?? 100, cx: U.val('x_cx') ?? 150, nwc: U.val('x_nwc') ?? 50 };
    return '<div class="grid"><section class="card c6"><h3>Ví dụ bắt buộc: NOPAT → FCFF <small>tính bởi Calculation Engine, đổi số để xem lời giải thay đổi</small></h3><div class="form">' + U.field('x_ebit', 'EBIT (tỷ)', ex.ebit) + U.field('x_t', 'Thuế suất', ex.t * 100, { suffix: '%' }) + U.field('x_da', 'Khấu hao (tỷ)', ex.da) + U.field('x_cx', 'CAPEX (tỷ)', ex.cx) + U.field('x_nwc', 'ΔNWC (tỷ)', ex.nwc) + '</div><div id="exOut"></div><p class="tiny">Dữ liệu giả lập minh họa (đặc tả mục 52).</p></section>' +
      '<section class="card c6"><h3>Lựa chọn phương pháp theo ngành <small>gợi ý, không phải quy tắc cứng</small></h3><table class="tbl"><tbody>' + [['Ngân hàng', 'P/B, Residual Income, DDM, FCFE'], ['Chứng khoán', 'P/B, P/E, SOTP, Residual Income'], ['Bảo hiểm', 'P/B, DDM, Embedded Value'], ['Bất động sản', 'RNAV, NAV, SOTP, DCF theo dự án'], ['Khu công nghiệp', 'DCF, RNAV'], ['Sản xuất / Dệt may', 'FCFF, P/E, EV/EBITDA'], ['Công nghệ', 'DCF, P/E, PEG, SOTP'], ['Bán lẻ', 'DCF, P/E, EV/EBITDA'], ['Năng lượng', 'DCF theo dự án, EV/EBITDA'], ['Holding', 'SOTP, NAV'], ['Doanh nghiệp chu kỳ', 'DCF với lợi nhuận chuẩn hóa'], ['Startup', 'Kịch bản, VC Method']].map((r) => '<tr><td>' + r[0] + '</td><td>' + r[1] + '</td></tr>').join('') + '</tbody></table><p class="tiny">Đã triển khai: DCF-FCFF, P/E, P/B, EV/EBITDA, Gordon (công cụ tính), Reverse DCF. Chưa triển khai: FCFE, DDM nhiều giai đoạn, Residual Income, RNAV, SOTP, APV, EVA (Giai đoạn 2).</p></section>' +
      '<section class="card c12"><h3>Phân biệt các khái niệm giá trị</h3><table class="tbl stack"><tbody>' + [['Enterprise Value', 'Giá trị hoạt động kinh doanh cho mọi nhà cung cấp vốn'], ['Equity Value / Common Equity Value', 'Giá trị thuộc vốn chủ / cổ đông phổ thông sau cầu nối từ EV'], ['Market Capitalization', 'Giá × số cổ phiếu — không phải giá trị nội tại'], ['Book Value', 'Vốn chủ sở hữu theo sổ sách kế toán'], ['NAV / Liquidation Value', 'Giá trị tài sản ròng theo giá hợp lý / khi thanh lý'], ['Intrinsic Value', 'Giá trị ước tính có điều kiện, phụ thuộc phương pháp và giả định'], ['Fair Value Range', 'Khoảng giá trị từ phân tích độ nhạy và kịch bản'], ['Margin of Safety', '(Giá trị nội tại − Giá) / Giá trị nội tại']].map((r) => '<tr><td><b>' + r[0] + '</b></td><td>' + r[1] + '</td></tr>').join('') + '</tbody></table><p class="tiny">Tham khảo: CFA Program Curriculum (Equity Valuation); Damodaran, A. — Investment Valuation (Wiley); Koller, Goedhart, Wessels — Valuation (McKinsey). Hệ thống không tuyên bố tuân thủ đầy đủ một tiêu chuẩn chuyên môn cụ thể.</p></section></div>';
  }

  NFT.valuationAPI = { model, P2, multiples, summary: (co) => summary(model(co), co), peerMultiples };
  NFT.views.valuation = {
    title: 'Định giá doanh nghiệp',
    render(main, ctx) {
      const co = ctx.co, M = model(co);
      if (ctx.sub && TABS.some((t) => t[0] === ctx.sub)) tab = ctx.sub;
      if (!E.isNum(co.price) && E.isNum(M.price)) co.price = M.price;
      const head = () => '<div class="vh"><div><h1>Định giá ' + esc(co.ticker) + '</h1><p>' + esc(co.name) + ' · năm cơ sở ' + M.baseYear + ' · ' + (co.kind === 'DEMO' ? '<span class="badge demo">DEMO</span>' : '<span class="badge warn">Nhập CSV</span>') + ' Kết quả là ước tính có điều kiện, phụ thuộc phương pháp và giả định.</p></div><label class="fld" style="min-width:220px"><span>Doanh nghiệp</span><select id="vTk">' + Object.values(S.companies()).map((c) => '<option value="' + c.ticker + '"' + (c.ticker === co.ticker ? ' selected' : '') + '>' + esc(c.ticker + ' — ' + c.name) + '</option>').join('') + '</select></label></div><nav class="tabs vtabs">' + GROUPS.map(([g, ts]) => '<span class="tg">' + esc(g) + '</span>' + ts.map(([k, l]) => '<button class="' + (k === tab ? 'on' : '') + '" data-vt="' + k + '">' + esc(l) + '</button>').join('')).join('') + '</nav>';
      const draw = () => {
        let body = '';
        if (tab === 'dcf') body = '<div class="grid">' + dcfInputs(M) + '<div class="c12" id="valRes">' + dcfResults(M, co) + '</div></div>';
        else if (tab === 'mult') body = multiples(M, co).html;
        else if (tab === 'scen') body = scenarios(M, co);
        else if (tab === 'summary') body = summary(M, co).html;
        else if (tab === 'history') body = history(co);
        else if (NFT.valuationExt && NFT.valuationExt.has(tab)) body = NFT.valuationExt.render(tab, M, co);
        else body = guide();
        U.reg = [];
        main.innerHTML = head() + body;
        bind();
      };
      const bindSave = () => {
        const sv = U.$('#saveVer');
        if (!sv) return;
        U.$('#v_note').addEventListener('input', (e) => (M.note = e.target.value));
        sv.addEventListener('click', () => {
          const d = V.dcf(P2(M)), s = summary(M, co);
          if (!d.valid) { U.toast('Mô hình chưa hợp lệ — không lưu.', 'bad'); return; }
          const v = S.addValuation(co.ticker, { inputs: JSON.parse(JSON.stringify(P2(M), (k, x) => (k === 'betaRes' || k === 'nwcRes' || k === 'scen' ? undefined : x))), dcf: d.value, ev: d.intermediates.ev, equity: d.intermediates.equity, wacc: d.intermediates.wacc, weighted: s.wres.valid ? s.wres.value : null, methods: Object.fromEntries([['pe', s.mu.vPE], ['pb', s.mu.vPB], ['ev', s.mu.vEV]].concat(s.ext.map((x) => [x.key, x.r])).map(([k, r]) => [k, r.valid ? r.value : null])), price: M.price, note: M.note, dataKind: co.kind });
          U.toast('Đã lưu phiên bản ' + v.id + (v.volatile ? ' (chỉ trong phiên — trình duyệt chặn lưu trữ)' : ''), 'ok');
        });
      };
      const bind = () => {
        U.$('#vTk').addEventListener('change', (e) => { NFT.app.setTicker(e.target.value); NFT.app.render(); });
        U.$$('[data-vt]', main).forEach((b) => b.addEventListener('click', () => { tab = b.dataset.vt; NFT.app.sub = null; draw(); }));
        if (tab === 'dcf') {
          main.querySelectorAll('.grid input, .grid select').forEach((el) => {
            if (el.closest('#valRes')) return;
            el.addEventListener(el.tagName === 'SELECT' || el.type === 'checkbox' ? 'change' : 'input', () => { readInputs(M); if (el.id === 'v_n') { draw(); return; } U.$('#valRes').innerHTML = dcfResults(M, co); bindSave(); });
          });
          bindSave();
        }
        if (tab === 'mult') ['pe', 'pb', 'ev'].forEach((k) => U.$('#m_' + k).addEventListener('change', (e) => { const v = parseFloat(e.target.value); M.mult[k] = Number.isFinite(v) ? v : null; draw(); }));
        if (tab === 'scen') U.$$('[id^=s_]', main).forEach((el) => el.addEventListener('change', () => { const [, k, f] = el.id.split('_'); if (f === 'p') M.scen[k].p = el.value; else { const v = parseFloat(el.value); if (Number.isFinite(v)) M.scen[k][f] = v / 100; } draw(); }));
        if (tab === 'summary') U.$$('[id^=w_]', main).forEach((el) => el.addEventListener('change', (e) => { M.weights[el.id.slice(2)] = parseFloat(e.target.value) || 0; draw(); }));
        if (NFT.valuationExt && NFT.valuationExt.has(tab)) NFT.valuationExt.bind(tab, M, co, main, draw);
        if (tab === 'history') { const b = U.$('#cpHist'); if (b) b.addEventListener('click', () => U.copy(JSON.stringify(S.valuations(co.ticker), null, 2))); }
        if (tab === 'guide') {
          const run = () => { const r = V.fcff(U.val('x_ebit'), U.val('x_t', 1), U.val('x_da'), U.val('x_cx'), U.val('x_nwc')); U.$('#exOut').innerHTML = r.valid ? '<div class="big">' + U.num(r, fmt(r.value, 2) + ' tỷ') + '</div><ol class="steps">' + r.steps.map((s) => '<li>' + esc(s) + '</li>').join('') + '</ol>' : '<div class="callout">' + esc(r.warnings.join(' ')) + '</div>'; };
          main.querySelectorAll('[id^=x_]').forEach((el) => el.addEventListener('input', run)); run();
        }
      };
      draw();
    },
  };
})(typeof window !== 'undefined' ? window : globalThis);
