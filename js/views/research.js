/* View: Không gian nghiên cứu cổ phiếu — tổng quan, hồ sơ, mô hình kinh doanh, BCTC, phân tích cơ bản, so sánh, rủi ro, nguồn dữ liệu */
(function (G) {
  'use strict';
  const NFT = G.NFT, U = NFT.ui, E = NFT.engine, S = NFT.store, D = NFT.demo, R = E.ratios;
  const esc = U.esc, fmt = E.fmt;
  const TABS = [['ov', 'Tổng quan'], ['profile', 'Hồ sơ doanh nghiệp'], ['biz', 'Mô hình kinh doanh'], ['fs', 'Báo cáo tài chính'], ['fa', 'Phân tích cơ bản'], ['peers', 'So sánh cùng ngành'], ['risk', 'Rủi ro'], ['src', 'Nguồn dữ liệu']];
  let tab = 'ov', fsMode = 'value', ratioKey = 'roe';

  const IS = [['revenue', 'Doanh thu thuần'], ['cogs', 'Giá vốn hàng bán'], ['grossProfit', 'Lợi nhuận gộp', 1], ['sellingExp', 'Chi phí bán hàng'], ['adminExp', 'Chi phí quản lý doanh nghiệp'], ['finIncome', 'Doanh thu tài chính'], ['finExp', 'Chi phí tài chính'], ['interestExp', '  Trong đó: chi phí lãi vay'], ['otherNet', 'Lợi nhuận khác'], ['pbt', 'Lợi nhuận trước thuế', 1], ['tax', 'Thuế TNDN'], ['npat', 'Lợi nhuận sau thuế', 1], ['npatParent', 'LNST cổ đông công ty mẹ', 1], ['da', 'Khấu hao (từ BCLCTT)'], ['ebit', 'EBIT (dẫn xuất)'], ['ebitda', 'EBITDA (dẫn xuất)']];
  const BS = [['cash', 'Tiền và tương đương tiền'], ['stInvest', 'Đầu tư tài chính ngắn hạn'], ['receivables', 'Phải thu khách hàng'], ['inventory', 'Hàng tồn kho'], ['otherCA', 'Tài sản ngắn hạn khác'], ['currentAssets', 'Tài sản ngắn hạn', 1], ['ppe', 'Tài sản cố định'], ['cip', 'XDCB dở dang'], ['ltInvest', 'Đầu tư dài hạn'], ['otherNCA', 'Tài sản dài hạn khác'], ['totalAssets', 'TỔNG TÀI SẢN', 1], ['payables', 'Phải trả người bán'], ['stDebt', 'Vay ngắn hạn'], ['otherCL', 'Nợ ngắn hạn khác'], ['currentLiab', 'Nợ ngắn hạn', 1], ['ltDebt', 'Vay dài hạn'], ['otherNCL', 'Nợ dài hạn khác'], ['totalLiab', 'Tổng nợ phải trả', 1], ['equity', 'Vốn chủ sở hữu công ty mẹ', 1], ['minority', 'Lợi ích cổ đông không kiểm soát'], ['debt', 'Nợ vay tài chính (dẫn xuất)'], ['netDebt', 'Nợ ròng (dẫn xuất)'], ['shares', 'Số cổ phiếu lưu hành (triệu cp)']];
  const CF = [['cfo', 'LCTT thuần từ HĐKD (CFO)', 1], ['capex', 'CAPEX (chi mua sắm TSCĐ + XDCB)'], ['cfi', 'LCTT thuần từ HĐĐT (CFI)', 1], ['cff', 'LCTT thuần từ HĐTC (CFF)', 1], ['dividendsPaid', 'Cổ tức đã trả'], ['fcf', 'FCF = CFO − CAPEX (dẫn xuất)', 1]];

  function pickTicker(co) {
    const all = Object.values(S.companies());
    return '<label class="fld" style="min-width:220px"><span>Doanh nghiệp đang nghiên cứu</span><select id="tkSel">' + all.map((c) => '<option value="' + c.ticker + '"' + (c.ticker === co.ticker ? ' selected' : '') + '>' + esc(c.ticker + ' — ' + c.name) + '</option>').join('') + '</select></label>';
  }
  function latest(co) { return co.periods[co.periods.length - 1]; }
  function prev(co) { return co.periods.length > 1 ? co.periods[co.periods.length - 2] : null; }

  function fsTable(co, rows, kind) {
    const ps = co.periods;
    const head = '<tr><th>Khoản mục (' + esc(kind === 'shares' ? '' : U.unitLabel()) + ')</th>' + ps.map((p) => '<th class="r">' + esc(p.__period) + '</th>').join('') + (fsMode === 'value' ? '<th class="r pro-only">CAGR</th>' : '') + '</tr>';
    const base = (p) => (kind === 'IS' ? p.revenue : p.totalAssets);
    const body = rows.map(([k, l, sub]) => {
      const cells = ps.map((p, i) => {
        const v = R.val(p, k);
        if (fsMode === 'yoy') { const pv = i > 0 ? R.val(ps[i - 1], k) : null; return '<td class="r">' + (E.isNum(v) && E.isNum(pv) && pv !== 0 ? '<span class="' + (v >= pv ? 'up' : 'down') + '">' + ((v - pv) / Math.abs(pv) >= 0 ? '+' : '') + E.pct((v - pv) / Math.abs(pv), 1) + '</span>' : U.na('Thiếu kỳ trước hoặc kỳ gốc = 0')) + '</td>'; }
        if (fsMode === 'common') return '<td class="r">' + (E.isNum(v) && k !== 'shares' ? E.pct(v / base(p), 1) : U.na()) + '</td>';
        return '<td class="r">' + U.obsNum(co, p, k, l.trim()) + '</td>';
      }).join('');
      const f = R.val(ps[0], k), la = R.val(ps[ps.length - 1], k), cg = fsMode === 'value' ? R.cagr(f, la, ps.length - 1, l.trim()) : null;
      return '<tr' + (sub ? ' class="sub"' : '') + '><td>' + esc(l) + '</td>' + cells + (fsMode === 'value' ? '<td class="r pro-only">' + (cg.valid ? U.num(cg, E.pct(cg.value, 1)) : U.na(cg.warnings[0])) + '</td>' : '') + '</tr>';
    }).join('');
    return '<div class="scroll"><table class="tbl"><thead>' + head + '</thead><tbody>' + body + '</tbody></table></div>';
  }

  // Quan sát tự động từ dữ liệu (chỉ là phép so sánh số học, không suy diễn nguyên nhân ngoài dữ liệu)
  function observations(co) {
    const c = latest(co), p = prev(co), out = [];
    if (!p) return ['Cần ít nhất 2 kỳ để so sánh.'];
    const g = (a, b) => (E.isNum(a) && E.isNum(b) && b !== 0 ? (a - b) / Math.abs(b) : null);
    const gr = g(c.revenue, p.revenue), gc = g(c.cogs, p.cogs), gm1 = c.grossProfit / c.revenue, gm0 = p.grossProfit / p.revenue;
    if (E.isNum(gr)) out.push('Doanh thu ' + c.__period + ' ' + (gr >= 0 ? 'tăng ' : 'giảm ') + E.pct(Math.abs(gr), 1) + ' so với ' + p.__period + '; giá vốn ' + (gc >= 0 ? 'tăng ' : 'giảm ') + E.pct(Math.abs(gc), 1) + ' → biên gộp ' + (gm1 >= gm0 ? 'tăng ' : 'giảm ') + E.fmt(Math.abs(gm1 - gm0) * 100, 2) + ' điểm % (' + E.pct(gm0, 1) + ' → ' + E.pct(gm1, 1) + ').');
    if (E.isNum(c.cfo) && E.isNum(c.npat)) out.push('CFO/LNST ' + c.__period + ' = ' + E.fmt(c.cfo / c.npat, 2) + ' lần' + (c.cfo < c.npat ? ' — lợi nhuận chưa chuyển hóa đầy đủ thành tiền; xem bảng cầu nối bên dưới.' : ' — lợi nhuận được chuyển hóa thành tiền tốt trong năm.'));
    const ga = g(c.receivables, p.receivables), gi = g(c.inventory, p.inventory);
    if (E.isNum(ga) && E.isNum(gr)) out.push('Phải thu ' + (ga >= 0 ? 'tăng ' : 'giảm ') + E.pct(Math.abs(ga), 1) + ' so với doanh thu ' + E.pct(gr, 1) + (ga > gr + 0.05 ? ' → phải thu tăng nhanh hơn doanh thu: cần kiểm tra chính sách bán chịu và tuổi nợ.' : '.'));
    if (E.isNum(gi) && E.isNum(gc)) out.push('Hàng tồn kho ' + (gi >= 0 ? 'tăng ' : 'giảm ') + E.pct(Math.abs(gi), 1) + ' so với giá vốn ' + E.pct(gc, 1) + (gi > gc + 0.05 ? ' → tồn kho tăng nhanh hơn giá vốn: cần kiểm tra đơn hàng và dự phòng giảm giá.' : '.'));
    const nd = R.val(c, 'netDebt'), eb = R.val(c, 'ebitda');
    if (E.isNum(nd) && E.isNum(eb) && eb > 0) out.push('Nợ ròng/EBITDA = ' + E.fmt(nd / eb, 2) + ' lần; nợ vay ngắn hạn chiếm ' + E.pct(c.stDebt / (c.stDebt + c.ltDebt), 0) + ' tổng nợ vay → áp lực tái cấp vốn ngắn hạn ' + (c.stDebt / (c.stDebt + c.ltDebt) > 0.6 ? 'đáng chú ý.' : 'ở mức vừa phải.'));
    return out;
  }

  function cfBridge(co) {
    const ps = co.periods;
    const rows = [['LNST', (c) => c.npat], ['+ Khấu hao', (c) => c.da], ['− Tăng phải thu', (c, p) => -(c.receivables - p.receivables)], ['− Tăng hàng tồn kho', (c, p) => -(c.inventory - p.inventory)], ['− Tăng TSNH khác', (c, p) => -(c.otherCA - p.otherCA)], ['+ Tăng phải trả người bán', (c, p) => c.payables - p.payables], ['+ Tăng nợ ngắn hạn khác', (c, p) => c.otherCL - p.otherCL], ['= CFO (ước tính gián tiếp)', (c, p) => c.npat + c.da - (c.receivables - p.receivables) - (c.inventory - p.inventory) - (c.otherCA - p.otherCA) + (c.payables - p.payables) + (c.otherCL - p.otherCL), 1], ['CFO báo cáo', (c) => c.cfo, 1]];
    return '<div class="scroll"><table class="tbl"><thead><tr><th>Cầu nối lợi nhuận → CFO (' + esc(U.unitLabel()) + ')</th>' + ps.slice(1).map((p) => '<th class="r">' + esc(p.__period) + '</th>').join('') + '</tr></thead><tbody>' + rows.map(([l, f, sub]) => '<tr' + (sub ? ' class="sub"' : '') + '><td>' + esc(l) + '</td>' + ps.slice(1).map((c, i) => { const v = f(c, ps[i]); return '<td class="r">' + (E.isNum(v) ? U.money(v) : U.na('Thiếu dữ liệu')) + '</td>'; }).join('') + '</tr>').join('') + '</tbody></table></div><p class="tiny">Chênh lệch giữa CFO ước tính và CFO báo cáo (nếu có) đến từ các khoản không có trong bảng (thuế, lãi vay đã trả, dự phòng…). Với dữ liệu DEMO, hai dòng khớp do cách sinh dữ liệu.</p>';
  }

  function ratioTable(co, all) {
    const ps = co.periods;
    return R.GROUPS.map((g) => {
      const keys = R.ORDER.filter((k) => { const r = all[ps.length - 1][k]; return r && ((r.meta && r.meta.group) || (R.DEFS.find((d) => d.key === k) || {}).group) === g; });
      if (!keys.length) return '';
      return '<tr class="grp"><td colspan="' + (ps.length + 1) + '">' + esc(g) + '</td></tr>' + keys.map((k) => '<tr><td><button class="n" data-rk="' + k + '" style="border:0;text-align:left;white-space:normal">' + esc(all[ps.length - 1][k].name) + '</button></td>' + ps.map((p, i) => '<td class="r">' + U.num(all[i][k], undefined, all[i][k].proxy ? 'proxyv' : '') + (all[i][k].proxy ? '<sup title="Biến đại diện">*</sup>' : '') + '</td>').join('') + '</tr>').join('');
    }).join('');
  }

  function ratioDetail(co, all, peers) {
    const ps = co.periods, n = ps.length - 1, r = all[n][ratioKey];
    if (!r) return '';
    const meta = r.meta || {};
    const hist = all.map((a) => a[ratioKey]);
    const peerRows = peers.map((pc) => { const pa = R.computeAll(pc.periods); return { t: pc.ticker, r: pa[pa.length - 1][ratioKey] }; });
    const pv = peerRows.map((x) => (x.r && x.r.valid ? x.r.value : null)).filter(E.isNum);
    const med = pv.length ? E.median(pv) : null;
    const prevR = hist[n - 1];
    const delta = r.valid && prevR && prevR.valid ? r.value - prevR.value : null;
    const fv = (x) => (r.unit === '%' ? E.pct(x, 2) : E.fmt(x, 2));
    let cause = 'Chưa đủ dữ liệu hai kỳ để phân tích nguyên nhân.';
    if (E.isNum(delta) && r.inputs.length >= 2) cause = 'So với ' + ps[n - 1].__period + ', ' + r.name + ' ' + (delta >= 0 ? 'tăng ' : 'giảm ') + (r.unit === '%' ? fmt(Math.abs(delta) * 100, 2) + ' điểm %' : fv(Math.abs(delta)) + ' ' + r.unit) + '. Xem bảng dữ liệu đầu vào để xác định tử số hay mẫu số thay đổi nhiều hơn.';
    let dup = '';
    if (ratioKey === 'roe' || ratioKey === 'dupont') {
      const d = all[n].dupont, d0 = all[n - 1] && all[n - 1].dupont;
      if (d.valid) dup = '<h4>Bước 7 — DuPont: ROE đến từ hiệu quả kinh doanh hay đòn bẩy?</h4><table class="tbl"><thead><tr><th>Nhân tố</th><th class="r">' + esc(ps[n - 1].__period) + '</th><th class="r">' + esc(ps[n].__period) + '</th></tr></thead><tbody>' + [['Biên LN ròng', 'margin', 1], ['Vòng quay tài sản', 'turnover'], ['Đòn bẩy tài chính', 'leverage']].map(([l, k, p]) => '<tr><td>' + l + '</td><td class="r">' + (d0 && d0.valid ? (p ? E.pct(d0.intermediates[k]) : E.fmt(d0.intermediates[k], 3)) : 'N/A') + '</td><td class="r">' + (p ? E.pct(d.intermediates[k]) : E.fmt(d.intermediates[k], 3)) + '</td></tr>').join('') + '<tr class="sub"><td>ROE (DuPont)</td><td class="r">' + (d0 && d0.valid ? U.num(d0) : 'N/A') + '</td><td class="r">' + U.num(d) + '</td></tr></tbody></table>';
    }
    return '<h3>' + esc(r.name) + ' <small>' + esc(r.en || '') + ' · kỳ ' + esc(r.period || ps[n].__period) + '</small></h3>' +
      '<div class="big">' + U.num(r) + '</div>' +
      '<p><b>Ý nghĩa:</b> ' + esc(meta.meaning || '') + '</p><div class="formula">' + esc(r.formula) + '</div>' +
      '<h4>Bước 1–3 — Dữ liệu, thay số, kết quả</h4><table class="tbl"><tbody>' + r.inputs.map((i) => '<tr><td>' + esc(i.label) + '</td><td class="r">' + (E.isNum(i.value) ? (i.unit === 'tỷ đồng' ? U.money(i.value) + ' ' + esc(U.unitLabel()) : Math.abs(i.value) < 1 ? E.pct(i.value) : E.fmt(i.value, 2) + ' ' + esc(i.unit)) : 'N/A') + '</td><td class="src">' + esc(i.source) + '</td></tr>').join('') + '</tbody></table><ol class="steps">' + r.steps.map((s) => '<li>' + esc(s) + '</li>').join('') + '</ol>' +
      '<h4>Bước 4 — Đối chiếu lịch sử</h4>' + U.bars(ps.map((p) => p.__period), hist.map((h) => (h && h.valid ? h.value : null)), fv) +
      '<h4>Bước 5 — So sánh doanh nghiệp cùng ngành (kỳ gần nhất)</h4>' + U.bars(peerRows.map((x) => x.t + (x.t === co.ticker ? ' ★' : '')), peerRows.map((x) => (x.r && x.r.valid ? x.r.value : null)), fv) + '<p class="tiny">Trung vị nhóm: ' + (E.isNum(med) ? fv(med) : 'N/A') + ' · nhóm so sánh: ' + esc(peers.map((p) => p.ticker).join(', ')) + ' (cùng ngành ' + esc(co.sector) + ', DEMO).</p>' +
      '<h4>Bước 6 — Phân tích nguyên nhân</h4><p>' + esc(cause) + '</p>' + dup +
      '<h4>Bước 8 — Kết luận và giới hạn</h4><p>' + esc(meta.limits || '') + '</p>' + (r.warnings.length ? '<ul class="warns">' + r.warnings.map((w) => '<li>' + esc(w) + '</li>').join('') + '</ul>' : '');
  }

  function riskRegister(co, all) {
    const c = latest(co), p = prev(co), a = all[all.length - 1], prof = co.profile;
    const nd = a.ndEbitda, icr = a.icr, ccc = a.ccc;
    const level = (v, lo, hi, inv) => (!E.isNum(v) ? 'Chưa đánh giá' : (inv ? v < lo : v > hi) ? 'Cao' : (inv ? v < hi : v > lo) ? 'Trung bình' : 'Thấp');
    const rows = [
      ['Rủi ro đòn bẩy', 'Nợ ròng/EBITDA = ' + U.fmtVal(nd) + ' lần; Nợ vay/VCSH = ' + U.fmtVal(a.de) + ' lần', 'Nợ cao làm tăng chi phí lãi và rủi ro tái cấp vốn khi lợi nhuận giảm.', level(nd.value, 2, 3), 'Nợ ròng/EBITDA > 3; vi phạm điều kiện vay', 'Nợ ròng, EBITDA, lịch đáo hạn'],
      ['Rủi ro lãi suất', 'Khả năng trả lãi = ' + U.fmtVal(icr) + ' lần; vay ngắn hạn = ' + E.pct(c.stDebt / (c.stDebt + c.ltDebt), 0) + ' nợ vay', 'Lãi suất tăng → chi phí lãi tăng → lợi nhuận và dòng tiền giảm.', level(icr.value, 3, 2, true), 'ICR < 2; lãi suất cho vay tăng', 'Lãi suất vay bình quân, ICR'],
      ['Rủi ro vốn lưu động', 'CCC = ' + U.fmtVal(ccc) + ' ngày; ' + (p ? 'phải thu ' + E.pct((c.receivables - p.receivables) / p.receivables, 1) + ' so với doanh thu ' + E.pct((c.revenue - p.revenue) / p.revenue, 1) : ''), 'Vốn lưu động tăng nhanh làm CFO thấp hơn lợi nhuận, tăng nhu cầu vay ngắn hạn.', E.isNum(ccc.value) ? (ccc.value > 120 ? 'Cao' : ccc.value > 75 ? 'Trung bình' : 'Thấp') : 'Chưa đánh giá', 'CCC tăng liên tục; CFO âm', 'DSO, DIO, DPO, CFO/LNST'],
      ['Rủi ro tập trung khách hàng', prof ? 'Khách hàng lớn nhất ' + E.pct(prof.customers[0][1], 0) + '; 3 khách hàng lớn nhất ' + E.pct(prof.customers.slice(0, 3).reduce((s, x) => s + x[1], 0), 0) + ' doanh thu (DEMO)' : 'Chưa có dữ liệu', 'Mất một khách hàng lớn ảnh hưởng mạnh doanh thu và công suất.', prof ? (prof.customers[0][1] > 0.25 ? 'Cao' : 'Trung bình') : 'Chưa đánh giá', 'Khách hàng lớn giảm đơn hàng', 'Cơ cấu khách hàng, đơn hàng'],
      ['Rủi ro thị trường xuất khẩu, tỷ giá và thuế quan', prof ? 'Hoa Kỳ chiếm ' + E.pct(prof.markets[0][1], 0) + ' doanh thu (DEMO)' : 'Chưa có dữ liệu', 'Thay đổi thuế quan, tỷ giá USD/VND, nhu cầu tiêu dùng tại thị trường chính.', prof ? 'Trung bình' : 'Chưa đánh giá', 'Chính sách thương mại thay đổi', 'Tỷ giá, đơn hàng theo thị trường'],
      ['Rủi ro pha loãng', 'Số cổ phiếu ' + E.fmt(co.periods[0].shares, 1) + ' → ' + E.fmt(c.shares, 1) + ' triệu cp', 'Phát hành thêm làm giảm EPS và tỷ lệ sở hữu.', c.shares > co.periods[0].shares * 1.1 ? 'Trung bình' : 'Thấp', 'Kế hoạch phát hành, ESOP', 'Nghị quyết ĐHĐCĐ'],
      ['Rủi ro thực hiện dự án', prof ? prof.projects.map((x) => x[0] + ' (' + x[1] + ')').join('; ') : 'Chưa có dữ liệu', 'Dự án chậm tiến độ hoặc vượt chi phí làm giảm hiệu quả vốn đầu tư.', prof ? 'Trung bình' : 'Chưa đánh giá', 'XDCB dở dang tăng nhưng doanh thu chưa tăng', 'Tiến độ, CAPEX, XDCB dở dang'],
    ];
    const pending = ['Nguyên vật liệu', 'Cạnh tranh', 'Công nghệ', 'Chu kỳ', 'Pháp lý', 'Quản trị', 'Môi trường', 'Đầu tư ngoài ngành', 'Tập trung nhà cung cấp', 'Chất lượng tài sản', 'Thanh khoản cổ phiếu'];
    return '<div class="scroll"><table class="tbl stack"><thead><tr><th>Rủi ro</th><th>Bằng chứng (từ dữ liệu)</th><th>Cơ chế tác động</th><th>Mức độ</th><th>Dấu hiệu cảnh báo</th><th>Biến số theo dõi</th></tr></thead><tbody>' + rows.map((r) => '<tr>' + r.map((x, i) => '<td>' + esc(x) + '</td>').join('') + '</tr>').join('') + '</tbody></table></div><p class="tiny">Mức độ xếp theo quy tắc ngưỡng của hệ thống (ví dụ Nợ ròng/EBITDA &gt; 3 = Cao), không phải xác suất. Hệ thống không tự gán xác suất phần trăm cho rủi ro. Biện pháp quản trị của doanh nghiệp: chưa có dữ liệu công bố.</p><h4>Chưa đánh giá — cần thêm dữ liệu/tài liệu</h4><p>' + pending.map((x) => '<span class="pill">' + esc(x) + '</span>').join(' ') + '</p>';
  }

  NFT.views.research = {
    title: 'Phân tích cổ phiếu',
    render(main, ctx) {
      const co = ctx.co;
      if (ctx.sub && TABS.some((t) => t[0] === ctx.sub)) tab = ctx.sub;
      const c = latest(co), all = R.computeAll(co.periods), ps = R.perShare(R.latest(co.periods), co.price);
      const peers = Object.values(S.companies()).filter((x) => x.sector === co.sector);
      const bars = co.bars, chg = bars ? bars[bars.length - 1].c / bars[bars.length - 2].c - 1 : null;
      let body = '';
      if (tab === 'ov') {
        const a = all[all.length - 1];
        body = '<div class="grid"><section class="card c8"><h3>Chỉ tiêu chính · năm ' + esc(c.__period) + '<small>nhấn vào số để xem nguồn và cách tính</small></h3><div class="kpis">' +
          [['Doanh thu', U.obsNum(co, c, 'revenue', 'Doanh thu thuần')], ['LNST cổ đông mẹ', U.obsNum(co, c, 'npatParent', 'LNST cổ đông công ty mẹ')], ['ROE', U.num(a.roe)], ['ROIC', U.num(a.roic)], ['Biên gộp', U.num(a.gpm)], ['CFO/LNST', U.num(a.cfoNi)], ['Nợ ròng/EBITDA', U.num(a.ndEbitda)], ['EPS (đồng)', U.num(ps.eps)], ['BVPS (đồng)', U.num(ps.bvps)], ['P/E', ps.pe ? U.num(ps.pe) : U.na()], ['P/B', ps.pb ? U.num(ps.pb) : U.na()], ['EV/EBITDA', ps.evEbitda ? U.num(ps.evEbitda) : U.na()]].map(([l, v]) => '<div class="kpi"><span>' + l + '</span>' + v + '</div>').join('') + '</div>' +
          '<h4>Doanh thu và LNST cổ đông mẹ (' + esc(U.unitLabel()) + ')</h4><div class="fig sm" id="revFig"></div>' + U.legend([{ name: 'Doanh thu' }, { name: 'LNST × 10' }]) + '</section>' +
          '<section class="card c4"><h3>Giá thị trường <small>' + (co.priceDate ? 'ngày ' + esc(E.dmy(co.priceDate)) : '') + '</small></h3>' + (E.isNum(co.price) ? '<div class="big">' + E.fmt(co.price, 0) + ' <small class="muted" style="font-size:14px">đồng</small></div>' + (E.isNum(chg) ? '<p class="' + (chg >= 0 ? 'up' : 'down') + '">' + (chg >= 0 ? '▲ +' : '▼ ') + E.pct(chg) + ' phiên gần nhất</p>' : '') + '<p>Vốn hóa: ' + U.num(ps.mcap, U.money(ps.mcap.value) + ' ' + U.unitLabel()) + '</p>' : '<p class="muted">Chưa có giá thị trường. Nhập OHLCV hoặc giá tại mục Nguồn dữ liệu.</p>') +
          '<h4>Quan sát từ dữ liệu</h4><ul class="list">' + observations(co).map((o) => '<li>' + esc(o) + '</li>').join('') + '</ul><p class="tiny">Các quan sát là phép so sánh số học trên dữ liệu; nguyên nhân kinh doanh cần kiểm chứng bằng thuyết minh BCTC và báo cáo thường niên.</p>' +
          '<div class="btns"><button class="btn pri" data-go="workflow">Mở quy trình 20 bước</button><button class="btn" data-go="valuation">Định giá</button><button class="btn" data-go="technical">Phân tích kỹ thuật</button></div></section></div>';
      } else if (tab === 'profile') {
        const P = co.profile;
        body = '<div class="grid"><section class="card c6"><h3>Hồ sơ doanh nghiệp</h3><table class="kv"><tbody>' + [['Mã cổ phiếu', co.ticker], ['Tên đầy đủ', co.name], ['Sàn giao dịch', co.exch], ['Ngành', co.sector], ['Năm thành lập', co.founded || 'N/A'], ['Ngày niêm yết', co.listed ? E.dmy(co.listed) : 'N/A'], ['Số cổ phiếu lưu hành', E.fmt(c.shares, 1) + ' triệu cp'], ['Vốn điều lệ (mệnh giá 10.000 đ)', U.money(c.shares * 10000 * 1e6 / 1e9) + ' ' + U.unitLabel()], ['Vốn hóa', ps.mcap ? U.money(ps.mcap.value) + ' ' + U.unitLabel() : 'N/A'], ['Free float', 'Chưa có dữ liệu'], ['Công ty con / liên kết', 'Chưa có dữ liệu']].map((r) => '<tr><th>' + esc(r[0]) + '</th><td>' + esc(r[1]) + '</td></tr>').join('') + '</tbody></table>' +
          (P ? '<h4>Ban lãnh đạo</h4><table class="kv">' + P.leaders.map((l) => '<tr><th>' + esc(l[0]) + '</th><td>' + esc(l[1]) + '</td></tr>').join('') + '</table><h4>Cột mốc</h4><table class="kv">' + P.milestones.map((l) => '<tr><th>' + esc(l[0]) + '</th><td>' + esc(l[1]) + '</td></tr>').join('') + '</table>' : '<p class="muted">Chưa có hồ sơ chi tiết cho mã này.</p>') + '</section>' +
          '<section class="card c6"><h3>Cơ cấu cổ đông <small>' + (P ? 'DEMO' : '') + '</small></h3>' + (P ? U.bars(P.shareholders.map((x) => x[0]), P.shareholders.map((x) => x[1]), (v) => E.pct(v, 0)) : '<p class="muted">Chưa có dữ liệu.</p>') +
          '<h4>Lịch sử số cổ phiếu và cổ tức tiền mặt đã trả</h4><table class="tbl"><thead><tr><th>Năm</th><th class="r">Số cp (triệu)</th><th class="r">Cổ tức đã trả (' + esc(U.unitLabel()) + ')</th></tr></thead><tbody>' + co.periods.map((p) => '<tr><td>' + p.__period + '</td><td class="r">' + U.obsNum(co, p, 'shares', 'Số cổ phiếu') + '</td><td class="r">' + U.obsNum(co, p, 'dividendsPaid', 'Cổ tức đã trả') + '</td></tr>').join('') + '</tbody></table></section></div>';
      } else if (tab === 'biz') {
        const P = co.profile;
        body = P ? '<div class="grid"><section class="card c12"><h3>Doanh nghiệp kiếm tiền bằng cách nào? <small>DEMO</small></h3><p>' + esc(P.business) + '</p>' +
          '<div class="kpis">' + P.valueChain.map((v) => '<div class="kpi"><span>' + esc(v[0]) + '</span>' + esc(v[1]) + '</div>').join('') + '</div>' + U.learn('<p>FOB: doanh nghiệp tự mua nguyên liệu và bán thành phẩm (doanh thu lớn, biên gộp thấp hơn về %, cần nhiều vốn lưu động). CMT: chỉ nhận gia công (doanh thu nhỏ, biên % cao, ít vốn lưu động). ODM/OBM: tham gia thiết kế/thương hiệu, giá trị gia tăng cao hơn.</p>') + '</section>' +
          '<section class="card c4"><h3>Cơ cấu doanh thu theo phương thức</h3>' + U.bars(P.segments.map((x) => x[0]), P.segments.map((x) => x[1]), (v) => E.pct(v, 0)) + '</section>' +
          '<section class="card c4"><h3>Doanh thu theo thị trường</h3>' + U.bars(P.markets.map((x) => x[0]), P.markets.map((x) => x[1]), (v) => E.pct(v, 0)) + '</section>' +
          '<section class="card c4"><h3>Mức độ tập trung khách hàng</h3>' + U.bars(P.customers.map((x) => x[0]), P.customers.map((x) => x[1]), (v) => E.pct(v, 0)) + '</section>' +
          '<section class="card c6"><h3>Chỉ tiêu đặc thù ngành dệt may</h3><table class="tbl"><tbody>' + P.kpi.map((k) => '<tr><td>' + esc(k[0]) + '</td><td class="r">' + (k[2] === '%' ? E.pct(k[1], 0) : E.fmt(k[1], 0) + ' ' + esc(k[2])) + '</td></tr>').join('') + '<tr><td>Đơn hàng đã ký (backlog)</td><td class="r">' + U.na('Cần dữ liệu công bố') + '</td></tr><tr><td>Giá bông/xơ/sợi đầu vào</td><td class="r">' + U.na('Cần dữ liệu hàng hóa') + '</td></tr><tr><td>Chi phí lao động / doanh thu</td><td class="r">' + U.na('Cần thuyết minh BCTC') + '</td></tr></tbody></table></section>' +
          '<section class="card c6"><h3>Cơ cấu chi phí (năm ' + esc(c.__period) + ')</h3>' + U.bars(['Giá vốn', 'Chi phí bán hàng', 'Chi phí quản lý', 'Chi phí lãi vay', 'Thuế TNDN', 'LNST'], [c.cogs, c.sellingExp, c.adminExp, c.interestExp, c.tax, c.npat].map((v) => v / c.revenue), (v) => E.pct(v, 1)) + '<p class="tiny">% trên doanh thu thuần.</p></section>' +
          '<section class="card c12"><h3>Dự án và động lực tăng trưởng <small>DEMO</small></h3><table class="tbl stack"><thead><tr><th>Dự án</th><th>Trạng thái</th><th>Thời gian dự kiến</th><th>Ảnh hưởng tiềm năng</th></tr></thead><tbody>' + P.projects.map((p) => '<tr>' + p.map((x) => '<td>' + esc(x) + '</td>').join('') + '</tr>').join('') + '</tbody></table><p class="tiny">Phân biệt trạng thái: Có kế hoạch → Đã phê duyệt → Đang triển khai → Đã vận hành.</p></section></div>'
          : '<div class="card"><p>Chưa có dữ liệu mô hình kinh doanh cho ' + esc(co.ticker) + '. Dữ liệu này cần đọc từ báo cáo thường niên và thuyết minh BCTC.</p></div>';
      } else if (tab === 'fs') {
        body = '<div class="card" style="margin-bottom:12px"><div class="btns" style="margin:0"><span class="muted">Chế độ phân tích:</span>' + [['value', 'Giá trị'], ['yoy', 'Horizontal (YoY)'], ['common', 'Vertical / Common-size']].map(([k, l]) => '<button class="btn' + (fsMode === k ? ' pri' : '') + '" data-fs="' + k + '">' + l + '</button>').join('') + '</div>' + U.learn('<p>Horizontal: so sánh từng khoản mục với năm trước. Vertical (common-size): khoản mục KQKD chia cho doanh thu thuần, khoản mục cân đối chia cho tổng tài sản.</p>') + '</div>' +
          '<div class="grid"><section class="card c12"><h3>Báo cáo kết quả kinh doanh</h3>' + fsTable(co, IS, 'IS') + '</section><section class="card c12"><h3>Bảng cân đối kế toán</h3>' + fsTable(co, BS, 'BS') + '</section><section class="card c12"><h3>Báo cáo lưu chuyển tiền tệ</h3>' + (fsMode === 'common' ? '<p class="muted">Common-size không áp dụng cho BCLCTT.</p>' : fsTable(co, CF, 'CF')) + '<p class="tiny">Năm đầu tiên không có BCLCTT vì cần bảng cân đối năm trước để đối chiếu (hiển thị N/A, không thay bằng 0).</p></section><section class="card c12"><h3>Lợi nhuận có chuyển hóa thành tiền mặt không?</h3>' + cfBridge(co) + '</section></div>';
      } else if (tab === 'fa') {
        body = '<div class="grid"><section class="card c7"><h3>Bảng chỉ số tài chính <small>nhấn tên chỉ số để xem phân tích 8 bước</small></h3><div class="scroll"><table class="tbl"><thead><tr><th>Chỉ số</th>' + co.periods.map((p) => '<th class="r">' + esc(p.__period) + '</th>').join('') + '</tr></thead><tbody>' + ratioTable(co, all) + '</tbody></table></div>' + (co.periods.some((p) => R.isQuarter(p)) ? '<p class="tiny">Dữ liệu theo quý: ROE, ROA, ROIC, vòng quay, số ngày (DSO, DIO, DPO), CCC, DuPont, Nợ ròng/EBITDA dùng doanh thu, lợi nhuận, dòng tiền cộng 4 quý gần nhất (TTM) — chưa đủ 4 quý thì nhân 4 kèm cảnh báo; tăng trưởng so với cùng quý năm trước. Biên lợi nhuận, CFO/LNST, khả năng trả lãi là số của riêng quý đó. Bấm vào số để xem cách tính.</p>' : '') + '<p class="tiny">* Biến đại diện (ví dụ dùng số cuối kỳ thay cho bình quân ở năm đầu tiên, dùng doanh thu thay cho doanh thu bán chịu). Mẫu số âm/bằng 0 hiển thị N/A kèm lý do.</p></section><section class="card c5" id="rdet">' + ratioDetail(co, all, peers) + '</section></div>';
      } else if (tab === 'peers') {
        const M = [['Doanh thu', (a, c2) => c2.revenue, 'm'], ['LNST cổ đông mẹ', (a, c2) => c2.npatParent, 'm'], ['Tăng trưởng DT', (a) => a.g_revenue.value, '%'], ['Biên gộp', (a) => a.gpm.value, '%'], ['Biên ròng', (a) => a.npm.value, '%'], ['ROE', (a) => a.roe.value, '%'], ['ROIC', (a) => a.roic.value, '%'], ['Nợ vay/VCSH', (a) => a.de.value, 'x'], ['Nợ ròng/EBITDA', (a) => a.ndEbitda.value, 'x'], ['CFO/LNST', (a) => a.cfoNi.value, 'x'], ['CCC (ngày)', (a) => a.ccc.value, 'x'], ['P/E', (a, c2, ps2) => (ps2.pe && ps2.pe.valid ? ps2.pe.value : null), 'x'], ['P/B', (a, c2, ps2) => (ps2.pb && ps2.pb.valid ? ps2.pb.value : null), 'x'], ['EV/EBITDA', (a, c2, ps2) => (ps2.evEbitda && ps2.evEbitda.valid ? ps2.evEbitda.value : null), 'x']];
        const data = peers.map((pc) => { const a = R.computeAll(pc.periods), l = R.latest(pc.periods); return { t: pc.ticker, v: M.map((m) => m[1](a[a.length - 1], l, R.perShare(l, pc.price))) }; });
        const fm = (v, k) => (!E.isNum(v) ? 'N/A' : k === '%' ? E.pct(v, 1) : k === 'm' ? U.money(v) : E.fmt(v, 2));
        body = '<div class="card"><h3>So sánh cùng ngành: ' + esc(co.sector) + ' <small>kỳ gần nhất · ' + peers.length + ' doanh nghiệp · DEMO</small></h3><div class="scroll"><table class="tbl"><thead><tr><th>Chỉ tiêu</th>' + data.map((d) => '<th class="r">' + esc(d.t) + (d.t === co.ticker ? ' ★' : '') + '</th>').join('') + '<th class="r">Trung vị</th><th class="r">Thứ hạng ' + esc(co.ticker) + '</th></tr></thead><tbody>' +
          M.map((m, j) => { const vals = data.map((d) => d.v[j]), med = E.median(vals), me = data.find((d) => d.t === co.ticker).v[j], rank = E.isNum(me) ? vals.filter((x) => E.isNum(x) && x > me).length + 1 : null; return '<tr><td>' + esc(m[0]) + (m[2] === 'm' ? ' (' + esc(U.unitLabel()) + ')' : '') + '</td>' + vals.map((v) => '<td class="r">' + fm(v, m[2]) + '</td>').join('') + '<td class="r">' + fm(med, m[2]) + '</td><td class="r">' + (rank ? rank + '/' + vals.filter(E.isNum).length : 'N/A') + '</td></tr>'; }).join('') +
          '</tbody></table></div><p class="tiny">Cơ sở chọn doanh nghiệp so sánh: cùng ngành ' + esc(co.sector) + ' trong cơ sở dữ liệu hiện có. Thứ hạng 1 = giá trị lớn nhất (với chỉ tiêu "càng thấp càng tốt" như nợ vay, cần đọc ngược). Doanh nghiệp có P/E thấp hơn trung vị không chắc chắn rẻ hơn — cần so tăng trưởng, rủi ro và chất lượng lợi nhuận.</p></div>';
      } else if (tab === 'risk') {
        body = '<div class="card"><h3>Risk Register · ' + esc(co.ticker) + '</h3>' + riskRegister(co, all) + '</div>';
      } else {
        body = '<div class="card"><h3>Nguồn dữ liệu của ' + esc(co.ticker) + '</h3><table class="kv"><tbody>' + [['Loại dữ liệu', co.kind === 'DEMO' ? 'DEMO — giả lập, không phải dữ liệu thật' : 'Người dùng nhập CSV'], ['Kỳ báo cáo có sẵn', co.periods.map((p) => p.__period).join(', ')], ['Loại báo cáo', c.__consolidated], ['Trạng thái kiểm toán', c.__audit], ['Ngày công bố (kỳ gần nhất)', c.__published], ['Dữ liệu giá', co.bars ? co.bars.length + ' phiên OHLCV, từ ' + E.dmy(co.bars[0].d) + ' đến ' + E.dmy(co.bars[co.bars.length - 1].d) : 'Chưa có'], ['Đơn vị gốc', 'tỷ đồng; số cổ phiếu: triệu cp'], ['Dữ liệu theo quý', 'Chưa có (cần nguồn Live hoặc nhập CSV theo quý)'], ['Tài liệu tham khảo "Phan_tich_co_phieu_TNG.pptx"', 'Không có trong phiên làm việc này — chưa đọc và chưa sử dụng số liệu từ tài liệu đó']].map((r) => '<tr><th>' + esc(r[0]) + '</th><td>' + esc(r[1]) + '</td></tr>').join('') + '</tbody></table><div class="btns"><button class="btn" id="tplBtn">Sao chép mẫu CSV BCTC của mã này</button><button class="btn" data-go="sources">Nhập dữ liệu mới</button></div></div>';
      }
      main.innerHTML = '<div class="vh"><div><h1>' + esc(co.ticker) + ' <span class="muted" style="font-weight:500;font-size:16px">' + esc(co.name) + '</span></h1><p>' + esc(co.exch + ' · ' + co.sector) + ' · ' + (co.kind === 'DEMO' ? '<span class="badge demo">DEMO</span>' : '<span class="badge warn">Nhập CSV</span>') + '</p></div>' + pickTicker(co) + '</div><nav class="tabs" role="tablist">' + TABS.map(([k, l]) => '<button role="tab" aria-selected="' + (k === tab) + '" class="' + (k === tab ? 'on' : '') + '" data-tab="' + k + '">' + esc(l) + '</button>').join('') + '</nav>' + body;
      main.querySelectorAll('[data-tab]').forEach((b) => b.addEventListener('click', () => { tab = b.dataset.tab; NFT.app.sub = null; NFT.app.render(); }));
      main.querySelectorAll('[data-fs]').forEach((b) => b.addEventListener('click', () => { fsMode = b.dataset.fs; NFT.app.render(); }));
      main.querySelectorAll('[data-rk]').forEach((b) => b.addEventListener('click', () => { ratioKey = b.dataset.rk; const el = U.$('#rdet'); el.innerHTML = ratioDetail(co, all, peers); el.scrollIntoView({ block: 'nearest' }); }));
      U.$('#tkSel').addEventListener('change', (e) => { NFT.app.setTicker(e.target.value); NFT.app.render(); });
      const tb = U.$('#tplBtn'); if (tb) tb.addEventListener('click', () => U.copy(NFT.data.templateFinancials(co)));
      const rf = U.$('#revFig');
      if (rf) U.lineChart(rf, { x: co.periods.map((p) => p.__period), series: [{ name: 'Doanh thu', data: co.periods.map((p) => p.revenue * U.UNITS[S.prefs.unit][1]) }, { name: 'LNST × 10', data: co.periods.map((p) => p.npatParent * 10 * U.UNITS[S.prefs.unit][1]) }], yFmt: (v) => E.fmt(v, 0) });
    },
  };
})(typeof window !== 'undefined' ? window : globalThis);
