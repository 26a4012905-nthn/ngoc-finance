/* Views: Trái phiếu (định giá, YTM, duration, convexity) và Chứng chỉ quỹ (hiệu suất điều chỉnh rủi ro, so sánh, DCA/XIRR) */
(function (G) {
  'use strict';
  const NFT = G.NFT, U = NFT.ui, E = NFT.engine, S = NFT.store, D = NFT.demo, F = E.fixedIncome;
  const esc = U.esc, fmt = E.fmt, pct = E.pct;

  /* ================= TRÁI PHIẾU ================= */
  const B = { mode: 'dates', face: 100000, coupon: 0.095, freq: 2, ytm: 0.105, settle: '2026-12-07', maturity: '2029-06-30', years: 3, price: '', pd: '', lgd: 0.6, code: 'DEMO-BOND-01' };
  function bondCalc() {
    const P = { face: B.face, coupon: B.coupon, freq: B.freq, ytm: B.ytm, mode: B.mode, settle: B.settle, maturity: B.maturity, years: B.years };
    const r = F.bond(P);
    let html = '';
    if (!r.valid) return '<div class="callout">' + esc(r.warnings.join(' ')) + '</div>';
    const I = r.intermediates;
    const ytmR = E.isNum(parseFloat(B.price)) ? F.ytm(P, parseFloat(B.price), B.mode === 'dates' ? 'clean' : 'dirty') : null;
    const mk = (name, v, unit, f, s) => E.result({ name, value: v, unit, formula: f, steps: s, inputs: r.inputs });
    html += '<div class="kpis">' + [['Giá dirty (gồm lãi dồn tích)', U.num(r, fmt(I.dirty, 2))], ['Giá sạch (clean)', U.num(mk('Giá sạch', I.clean, 'đồng', 'Clean = Dirty − Lãi dồn tích', [fmt(I.dirty, 2) + ' − ' + fmt(I.ai, 2) + ' = ' + fmt(I.clean, 2)]), fmt(I.clean, 2))], ['Lãi dồn tích', fmt(I.ai, 2)], ['Giá / mệnh giá', pct(I.clean / B.face, 2)], ['Current Yield', pct(I.currentYield, 3)], ['Macaulay Duration', U.num(mk('Macaulay Duration', I.macaulay, 'năm', 'Σ(tₖ × PVₖ) / Giá / f', r.steps.filter((s) => /Macaulay/.test(s))), fmt(I.macaulay, 4) + ' năm')], ['Modified Duration', fmt(I.modified, 4)], ['Convexity', fmt(I.convexity, 4)], ['DV01', fmt(I.dv01, 4) + ' đ']].map(([l, v]) => '<div class="kpi"><span>' + l + '</span>' + v + '</div>').join('') + '</div>';
    if (ytmR) html += '<div class="callout info">Giá quan sát ' + fmt(parseFloat(B.price), 2) + ' (' + (B.mode === 'dates' ? 'giá sạch' : 'giá') + ') → YTM = ' + (ytmR.valid ? U.num(ytmR, pct(ytmR.value, 4)) : esc(ytmR.warnings[0])) + '</div>';
    html += '<h4>Dòng tiền từng kỳ</h4><div class="scroll"><table class="tbl"><thead><tr><th>Kỳ</th><th>Ngày nhận</th><th class="r">tₖ (kỳ)</th><th class="r">Dòng tiền</th><th class="r">Hệ số chiết khấu</th><th class="r">Hiện giá</th></tr></thead><tbody>' + I.flows.map((x) => '<tr><td>' + x.k + '</td><td>' + esc(B.mode === 'dates' ? E.dmy(x.date) : x.date) + '</td><td class="r">' + fmt(x.t, 4) + '</td><td class="r">' + fmt(x.cf, 2) + '</td><td class="r">' + fmt(x.df, 6) + '</td><td class="r">' + fmt(x.pv, 2) + '</td></tr>').join('') + '<tr class="sub"><td colspan="5">Tổng = Giá dirty</td><td class="r">' + fmt(I.dirty, 2) + '</td></tr></tbody></table></div>';
    const shocks = [-0.02, -0.01, -0.005, 0.005, 0.01, 0.02];
    html += '<h4>Rủi ro lãi suất: thay đổi giá khi lợi suất thay đổi</h4><div class="scroll"><table class="tbl"><thead><tr><th>Δ lợi suất</th><th class="r">Giá định giá lại</th><th class="r">Δ giá thực tế</th><th class="r">Ước tính Duration + Convexity</th></tr></thead><tbody>' + shocks.map((d) => { const r2 = F.bond(Object.assign({}, P, { ytm: B.ytm + d })), ap = F.priceChangeApprox(I.modified, I.convexity, I.dirty, d); return '<tr><td>' + (d > 0 ? '+' : '') + fmt(d * 1e4, 0) + ' bp</td><td class="r">' + fmt(r2.value, 2) + '</td><td class="r ' + (r2.value >= I.dirty ? 'up' : 'down') + '">' + fmt(r2.value - I.dirty, 2) + '</td><td class="r">' + U.num(ap, fmt(ap.value, 2)) + '</td></tr>'; }).join('') + '</tbody></table></div>';
    return html;
  }
  let btab = 'calc';
  const BTABS = () => '<nav class="tabs">' + [['calc', 'Công cụ định giá'], ['db', 'Cơ sở dữ liệu'], ['adv', 'Thả nổi & mua lại trước hạn'], ['credit', 'Tín dụng & lịch thanh toán'], ['hpr', 'Lợi nhuận nắm giữ']].map(([k, l]) => '<button class="' + (k === btab ? 'on' : '') + '" data-bt="' + k + '">' + l + '</button>').join('') + '</nav>';
  const bindBT = (main) => U.$$('[data-bt]', main).forEach((x) => x.addEventListener('click', () => { btab = x.dataset.bt; NFT.app.render(); }));
  NFT.views.bonds = {
    title: 'Trái phiếu',
    render(main, ctx) {
      if (ctx && ['calc', 'db', 'adv', 'credit', 'hpr'].includes(ctx.sub)) { btab = ctx.sub; NFT.app.sub = null; }
      if (btab !== 'calc') {
        main.innerHTML = '<div class="vh"><div><h1>Trái phiếu</h1><p>Cơ sở dữ liệu, trái phiếu thả nổi và có quyền mua lại, phân tích tín dụng, lịch thanh toán, lợi nhuận nắm giữ. Dữ liệu trái phiếu là DEMO.</p></div><span class="badge demo">DEMO</span></div>' + BTABS() + '<div id="bt2"></div>';
        bindBT(main); NFT.bondTabs[btab](U.$('#bt2')); return;
      }
      if (NFT.app.bond) { Object.assign(B, NFT.app.bond, { mode: 'dates' }); NFT.app.bond = null; }
      main.innerHTML = '<div class="vh"><div><h1>Phân tích và định giá trái phiếu</h1><p>Trái phiếu coupon cố định: giá, lãi dồn tích (Actual/Actual ICMA), YTM, Duration, Convexity, DV01. Mẫu trái phiếu là DEMO; bạn có thể nhập điều khoản bất kỳ.</p></div><span class="badge demo">Mẫu DEMO</span></div>' + BTABS() +
        '<div class="grid"><section class="card c4"><h3>Điều khoản</h3><div class="form" style="grid-template-columns:1fr 1fr"><label class="fld" style="grid-column:span 2"><span>Mẫu</span><select id="bTpl"><option value="">— Nhập thủ công —</option>' + D.bonds.map((b) => '<option value="' + b.code + '"' + (B.code === b.code ? ' selected' : '') + '>' + esc(b.code + ' · ' + b.issuer) + '</option>').join('') + '</select></label><label class="fld" style="grid-column:span 2"><span>Cách xác định kỳ hạn</span><select id="bMode"><option value="dates"' + (B.mode === 'dates' ? ' selected' : '') + '>Theo ngày thanh toán / đáo hạn</option><option value="years"' + (B.mode === 'years' ? ' selected' : '') + '>Theo số năm (tại ngày trả coupon)</option></select></label>' +
        U.field('bFace', 'Mệnh giá (đồng)', B.face) + U.field('bCpn', 'Coupon/năm', +(B.coupon * 100).toFixed(4), { suffix: '%' }) + '<label class="fld"><span>Tần suất trả lãi</span><select id="bFreq">' + [[1, 'Năm'], [2, 'Nửa năm'], [4, 'Quý'], [12, 'Tháng']].map(([v, l]) => '<option value="' + v + '"' + (B.freq === v ? ' selected' : '') + '>' + l + '</option>').join('') + '</select></label>' + U.field('bYtm', 'Lợi suất yêu cầu (YTM)', +(B.ytm * 100).toFixed(4), { suffix: '%' }) +
        (B.mode === 'dates' ? '<label class="fld"><span>Ngày thanh toán</span><input type="date" id="bSet" value="' + esc(B.settle) + '"></label><label class="fld"><span>Ngày đáo hạn</span><input type="date" id="bMat" value="' + esc(B.maturity) + '"></label>' : U.field('bYears', 'Kỳ hạn còn lại (năm)', B.years)) +
        '<label class="fld" style="grid-column:span 2"><span>Giá quan sát để giải YTM (tùy chọn)</span><input id="bPrice" type="number" step="any" value="' + esc(B.price) + '" placeholder="' + (B.mode === 'dates' ? 'giá sạch' : 'giá') + '"></label></div>' +
        '<h4>Rủi ro tín dụng (tùy chọn)</h4><div class="form" style="grid-template-columns:1fr 1fr">' + U.field('bPd', 'PD 1 năm', B.pd, { suffix: '%', tip: 'Xác suất vỡ nợ phải có cơ sở (xếp hạng tín nhiệm, mô hình). Hệ thống không tự tạo PD.' }) + U.field('bLgd', 'LGD', B.lgd * 100, { suffix: '%' }) + '</div><div id="bEl" class="tiny"></div></section>' +
        '<section class="card c8"><h3>Kết quả định giá</h3><div id="bOut"></div><h4>Đường giá – lợi suất</h4><div class="fig sm" id="bFig"></div></section>' +
        '<section class="card c12">' + U.learn('<p>Giá trái phiếu = tổng hiện giá các khoản coupon và mệnh giá. Khi lợi suất tăng, giá giảm; Modified Duration ước tính % thay đổi giá cho 1% thay đổi lợi suất; Convexity hiệu chỉnh độ cong. YTM được giải bằng phương pháp chia đôi khoảng vì không có nghiệm dạng đóng.</p>') + '<h3>Quy trình phân tích trái phiếu</h3><ol class="list" style="columns:2;column-gap:28px">' + ['Xác định loại trái phiếu', 'Đọc điều khoản phát hành', 'Phân tích tổ chức phát hành', 'Phân tích BCTC tổ chức phát hành', 'Đánh giá dòng tiền trả nợ (DSCR)', 'Tài sản bảo đảm và quyền trái chủ', 'Đánh giá rủi ro tín dụng', 'Xác định lịch dòng tiền ✓', 'Tính lợi suất ✓', 'Định giá ✓', 'Duration và Convexity ✓', 'Rủi ro lãi suất ✓', 'Rủi ro thanh khoản', 'Kịch bản bất lợi', 'Sự phù hợp với mục tiêu đầu tư', 'Báo cáo và theo dõi thanh toán'].map((x) => '<li>' + esc(x) + '</li>').join('') + '</ol><p class="tiny">✓ = có công cụ tính trong trang này. Trái phiếu thả nổi, có quyền mua lại (YTC/YTW), chuyển đổi và cơ sở dữ liệu trái phiếu thị trường chưa triển khai (Giai đoạn 3).</p></section></div>';
      const upd = () => {
        B.face = U.val('bFace') || B.face; B.coupon = U.val('bCpn', 1) ?? B.coupon; B.freq = +U.$('#bFreq').value; B.ytm = U.val('bYtm', 1) ?? B.ytm;
        if (B.mode === 'dates') { B.settle = U.$('#bSet').value; B.maturity = U.$('#bMat').value; } else B.years = U.val('bYears') || B.years;
        B.price = U.$('#bPrice').value; B.pd = U.$('#bPd').value; B.lgd = U.val('bLgd', 1) ?? B.lgd;
        U.reg = [];
        U.$('#bOut').innerHTML = bondCalc();
        const r = F.bond(Object.assign({}, B));
        const pd = parseFloat(B.pd);
        U.$('#bEl').innerHTML = E.isNum(pd) && r.valid ? 'Expected Loss = PD × LGD × EAD = ' + pct(pd / 100) + ' × ' + pct(B.lgd) + ' × ' + fmt(r.intermediates.dirty, 2) + ' = <b>' + fmt((pd / 100) * B.lgd * r.intermediates.dirty, 2) + ' đ</b> (EAD = giá dirty).' : 'Nhập PD có cơ sở để tính Expected Loss. Không tự tạo xác suất vỡ nợ.';
        if (r.valid) { const ys = Array.from({ length: 25 }, (_, i) => B.ytm - 0.06 + i * 0.005).filter((y) => y > -0.5); U.lineChart(U.$('#bFig'), { x: ys.map((y) => pct(y, 1)), series: [{ name: 'Giá dirty', data: ys.map((y) => F.bond(Object.assign({}, B, { ytm: y })).value) }], yFmt: (v) => fmt(v, 0), label: 'Đường giá lợi suất' }); }
      };
      main.querySelectorAll('input').forEach((el) => el.addEventListener('input', upd));
      U.$('#bFreq').addEventListener('change', upd);
      bindBT(main);
      U.$('#bMode').addEventListener('change', (e) => { B.mode = e.target.value; NFT.app.render(); });
      U.$('#bTpl').addEventListener('change', (e) => { const t = D.bonds.find((b) => b.code === e.target.value); if (t) Object.assign(B, t, { mode: 'dates' }); else B.code = ''; NFT.app.render(); });
      upd();
    },
  };

  /* ================= CHỨNG CHỈ QUỸ ================= */
  const FS = { sel: ['DEMO-EQ', 'DEMO-BAL', 'DEMO-BOND'], period: 'all', rf: 0.04, dca: 5, dcaStart: '2023-01-02' };
  function fundList() {
    const l = D.funds.map((f) => ({ code: f.code, name: f.name, type: f.type, manager: f.manager, fee: f.fee, dates: D.DATES, nav: f.nav, bench: D.INDEX.map((x) => x.c), kind: 'DEMO' }));
    S.importedNav.forEach((f) => l.push(f));
    return l;
  }
  function slice(f, period) {
    const n = f.dates.length;
    let i0 = 0;
    if (period === '1y') i0 = Math.max(0, n - 253);
    if (period === 'ytd') { const y = f.dates[n - 1].slice(0, 4); i0 = Math.max(0, f.dates.findIndex((d) => d.slice(0, 4) === y) - 1); }
    return { dates: f.dates.slice(i0), nav: f.nav.slice(i0), bench: f.bench ? f.bench.slice(i0) : null };
  }
  function periodRet(f, days) {
    const n = f.dates.length - 1, end = E.parseDate(f.dates[n]), target = new Date(end.getTime() - days * 86400000);
    const i = f.dates.findIndex((d) => E.parseDate(d) >= target);
    if (i < 0 || i === n || E.dayDiff(f.dates[0], f.dates[n]) < days - 5) return null;
    return f.nav[n] / f.nav[i] - 1;
  }
  NFT.views.funds = {
    title: 'Chứng chỉ quỹ',
    render(main) {
      const all = fundList(), sel = all.filter((f) => FS.sel.includes(f.code));
      const stats = sel.map((f) => { const s = slice(f, FS.period); return { f, s, r: E.performance.seriesStatsResult(s.dates, s.nav, s.bench, FS.rf, 252, f.code) }; });
      const ROWS = [['Tổng lợi nhuận', (I) => pct(I.total)], ['CAGR', (I) => pct(I.cagr)], ['Độ biến động năm', (I) => pct(I.vol)], ['Sharpe', (I) => fmt(I.sharpe, 2)], ['Sortino', (I) => fmt(I.sortino, 2)], ['Maximum Drawdown', (I) => pct(I.mdd.mdd)], ['Beta (vs DEMO-INDEX)', (I) => (I.bench ? fmt(I.bench.beta, 2) : 'N/A')], ['Alpha Jensen (năm)', (I) => (I.bench ? pct(I.bench.alpha) : 'N/A')], ['Tracking Error', (I) => (I.bench ? pct(I.bench.te) : 'N/A')], ['Information Ratio', (I) => (I.bench ? fmt(I.bench.ir, 2) : 'N/A')], ['Lợi nhuận benchmark', (I) => (I.bench ? pct(I.bench.total) : 'N/A')]];
      // DCA mô phỏng trên quỹ đầu tiên được chọn
      const f0 = sel[0];
      let dcaHtml = '<p class="muted">Chọn ít nhất một quỹ.</p>';
      if (f0) {
        const flows = [], units = [];
        let lastMonth = '', u = 0, paid = 0;
        f0.dates.forEach((d, i) => { if (d >= FS.dcaStart && d.slice(0, 7) !== lastMonth) { lastMonth = d.slice(0, 7); u += FS.dca / f0.nav[i]; paid += FS.dca; flows.push({ date: d, cf: -FS.dca }); } });
        const endV = u * f0.nav[f0.nav.length - 1];
        flows.push({ date: f0.dates[f0.dates.length - 1], cf: endV });
        const xr = flows.length > 2 ? E.tvm.xirr(flows) : E.fail({ name: 'XIRR' }, 'Chưa đủ dòng tiền.');
        dcaHtml = '<div class="kpis"><div class="kpi"><span>Tổng tiền đã đầu tư</span><b>' + fmt(paid, 0) + ' tr</b></div><div class="kpi"><span>Số CCQ tích lũy</span><b>' + fmt(u * 1e6, 0) + '</b></div><div class="kpi"><span>Giá trị cuối kỳ</span><b>' + fmt(endV, 1) + ' tr</b></div><div class="kpi"><span>XIRR</span>' + U.num(xr) + '</div></div><p class="tiny">' + (flows.length - 1) + ' kỳ mua vào ngày giao dịch đầu tiên mỗi tháng từ ' + E.dmy(FS.dcaStart) + ' tại NAV/CCQ của ' + esc(f0.code) + '. Chưa tính phí mua/bán và thuế.</p>';
      }
      main.innerHTML = '<div class="vh"><div><h1>Chứng chỉ quỹ</h1><p>Hiệu suất, rủi ro và hiệu suất điều chỉnh theo rủi ro trên cùng kỳ, cùng đơn vị tiền tệ, cùng cơ sở tính (NAV/CCQ). Benchmark: DEMO-INDEX.</p></div><span class="badge demo">DEMO</span></div>' +
        '<div class="grid"><section class="card c12"><div class="form"><div class="fld" style="grid-column:span 2"><span>Quỹ so sánh</span><div style="display:flex;flex-wrap:wrap;gap:10px;min-height:36px;align-items:center">' + all.map((f) => '<label style="display:inline-flex;gap:6px;align-items:center;color:var(--ink)"><input type="checkbox" data-fund="' + esc(f.code) + '"' + (FS.sel.includes(f.code) ? ' checked' : '') + '>' + esc(f.code) + '</label>').join('') + '</div></div><label class="fld"><span>Kỳ đánh giá</span><select id="fPer"><option value="all"' + (FS.period === 'all' ? ' selected' : '') + '>Toàn bộ dữ liệu</option><option value="1y"' + (FS.period === '1y' ? ' selected' : '') + '>1 năm</option><option value="ytd"' + (FS.period === 'ytd' ? ' selected' : '') + '>Từ đầu năm</option></select></label>' + U.field('fRf', 'Lãi suất phi rủi ro (năm)', FS.rf * 100, { suffix: '%', tip: 'GIẢ ĐỊNH người dùng dùng cho Sharpe/Sortino/Alpha.' }) + '</div></section>' +
        '<section class="card c7"><h3>NAV chuẩn hóa về 100 <small>' + (stats[0] ? E.dmy(stats[0].s.dates[0]) + ' → ' + E.dmy(stats[0].s.dates[stats[0].s.dates.length - 1]) : '') + '</small></h3><div class="fig" id="fFig"></div>' + U.legend(stats.map((x) => ({ name: x.f.code })).concat([{ name: 'DEMO-INDEX', color: 'var(--muted)' }])) + '</section>' +
        '<section class="card c5"><h3>Thông tin quỹ</h3><table class="tbl"><thead><tr><th>Quỹ</th><th>Loại</th><th class="r">Phí QL/năm</th></tr></thead><tbody>' + sel.map((f) => '<tr><td><b>' + esc(f.code) + '</b><br><span class="tiny">' + esc(f.name + ' · ' + f.manager) + '</span></td><td>' + esc(f.type) + '</td><td class="r">' + (E.isNum(f.fee) ? pct(f.fee, 2) : 'N/A') + '</td></tr>').join('') + '</tbody></table><h4>Lợi nhuận theo kỳ</h4><table class="tbl"><thead><tr><th>Quỹ</th>' + [['1T', 30], ['3T', 91], ['6T', 182], ['1N', 365], ['3N', 1095]].map((p) => '<th class="r">' + p[0] + '</th>').join('') + '</tr></thead><tbody>' + sel.map((f) => '<tr><td>' + esc(f.code) + '</td>' + [30, 91, 182, 365, 1095].map((d) => { const v = periodRet(f, d); return '<td class="r ' + (v >= 0 ? 'up' : 'down') + '">' + (E.isNum(v) ? pct(v, 1) : 'N/A') + '</td>'; }).join('') + '</tr>').join('') + '</tbody></table><p class="tiny">Phí quản lý đã phản ánh trong NAV — không trừ lần nữa.</p></section>' +
        '<section class="card c12"><h3>Hiệu suất điều chỉnh theo rủi ro <small>nhấn tên quỹ để xem toàn bộ phép tính</small></h3><div class="scroll"><table class="tbl"><thead><tr><th>Chỉ tiêu</th>' + stats.map((x) => '<th class="r">' + U.num(x.r, x.f.code) + '</th>').join('') + '</tr></thead><tbody>' + ROWS.map(([l, f]) => '<tr><td>' + esc(l) + '</td>' + stats.map((x) => '<td class="r">' + (x.r.valid ? f(x.r.intermediates) : 'N/A') + '</td>').join('') + '</tr>').join('') + '</tbody></table></div>' + U.learn('<p>Sharpe = (lợi suất năm hóa − Rf)/độ biến động. Sortino chỉ phạt biến động giảm. Alpha Jensen = phần lợi suất vượt mức CAPM dự kiến theo beta. Tracking Error = độ lệch chuẩn chênh lệch lợi suất so với benchmark.</p>') + '</section>' +
        '<section class="card c6"><h3>Mô phỏng DCA ' + (f0 ? esc(f0.code) : '') + '</h3><div class="form">' + U.field('fDca', 'Số tiền mỗi tháng (triệu đồng)', FS.dca) + '<label class="fld"><span>Bắt đầu</span><input type="date" id="fDs" value="' + esc(FS.dcaStart) + '"></label></div>' + dcaHtml + '</section>' +
        '<section class="card c6"><h3>Nhập lịch sử NAV (CSV)</h3><p class="tiny">Cột 1: ngày (YYYY-MM-DD); cột 2: NAV/CCQ; cột 3 (tùy chọn): giá trị benchmark cùng ngày.</p><div class="form"><label class="fld"><span>Mã quỹ</span><input id="nvCode" placeholder="VD: QUY-ABC"></label><label class="fld"><span>Tệp CSV</span><input type="file" id="nvFile" accept=".csv,.txt"></label></div><textarea id="nvTxt" class="code" rows="4" placeholder="date,nav,benchmark"></textarea><div class="btns"><button class="btn" id="nvImp">Nhập NAV</button></div></section></div>';
      const base = stats[0] ? stats[0].s : null;
      if (base) U.lineChart(U.$('#fFig'), { x: base.dates, series: stats.map((x) => ({ name: x.f.code, data: x.s.dates.length === base.dates.length ? x.s.nav.map((v) => (v / x.s.nav[0]) * 100) : [] })).concat(base.bench ? [{ name: 'DEMO-INDEX', data: base.bench.map((v) => (v / base.bench[0]) * 100), color: 'var(--muted)', dash: 1 }] : []), yFmt: (v) => fmt(v, 0), xFmt: E.dmy });
      U.$$('[data-fund]', main).forEach((el) => el.addEventListener('change', () => { FS.sel = U.$$('[data-fund]', main).filter((x) => x.checked).map((x) => x.dataset.fund); NFT.app.render(); }));
      U.$('#fPer').addEventListener('change', (e) => { FS.period = e.target.value; NFT.app.render(); });
      U.$('#fRf').addEventListener('change', () => { const v = U.val('fRf', 1); if (E.isNum(v)) FS.rf = v; NFT.app.render(); });
      U.$('#fDca').addEventListener('change', () => { const v = U.val('fDca'); if (v > 0) FS.dca = v; NFT.app.render(); });
      U.$('#fDs').addEventListener('change', (e) => { FS.dcaStart = e.target.value; NFT.app.render(); });
      U.$('#nvFile').addEventListener('change', (e) => { const f = e.target.files[0]; if (f) f.text().then((t) => (U.$('#nvTxt').value = t)); });
      U.$('#nvImp').addEventListener('click', () => {
        const code = (U.$('#nvCode').value || '').trim().toUpperCase();
        if (!code) { U.toast('Nhập mã quỹ.', 'bad'); return; }
        const r = NFT.data.importNAV(U.$('#nvTxt').value);
        if (r.errors.length) { U.modal('Không nhập được NAV', '<ul class="warns">' + r.errors.map((x) => '<li>' + esc(x) + '</li>').join('') + '</ul>'); return; }
        const hasB = r.rows.every((x) => E.isNum(x.bench));
        S.importedNav = S.importedNav.filter((x) => x.code !== code);
        S.importedNav.push({ code, name: code + ' (nhập CSV)', type: 'Chưa phân loại', manager: 'Chưa xác định', fee: null, dates: r.rows.map((x) => x.d), nav: r.rows.map((x) => x.nav), bench: hasB ? r.rows.map((x) => x.bench) : null, kind: 'IMPORTED' });
        S.saveImportedNav();
        FS.sel = [code]; S.addLog('Nhập dữ liệu', 'NAV ' + code + ': ' + r.rows.length + ' quan sát'); NFT.app.render();
      });
    },
  };
})(typeof window !== 'undefined' ? window : globalThis);
