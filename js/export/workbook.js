/* Dựng workbook Excel cho một doanh nghiệp: giả định (ô nhập), DCF bằng công thức Excel thật, BCTC lịch sử, chỉ số bằng công thức,
 * mô hình 3 BCTC (giá trị từ Engine), tổng hợp định giá, độ nhạy. Mỗi ô công thức kèm giá trị Engine đã tính để đối chiếu.
 */
(function (G) {
  'use strict';
  const NFT = G.NFT, E = NFT.engine;
  function build(co, M, P, d, extra) {
    const col = NFT.office.col, I = d.intermediates, n = P.n, B = P.bridge;
    const S = (v, s) => ({ v, s }), F = (f, v, s) => ({ f, v, s });
    const sh = P.shares + (P.dilutive || 0), other = (B.minority || 0) + (B.preferred || 0) + (B.other || 0);
    // ---- Giả định ----
    const ga = [[S('GIẢ ĐỊNH ĐỊNH GIÁ — ' + co.ticker + (co.kind === 'DEMO' ? ' (DỮ LIỆU DEMO GIẢ LẬP)' : ''), 1)], [S('Chỉ tiêu', 4), S('Giá trị', 4), S('Ghi chú', 4)],
      [S('Lãi suất phi rủi ro Rf'), S(P.rf, 6), S('Giả định người dùng — cập nhật theo lợi suất TPCP tại ngày định giá')],
      [S('Beta'), S(I.beta, 5), S(P.betaMode === 'relever' ? 'Tái đòn bẩy Hamada' : 'Hồi quy / nhập trực tiếp')],
      [S('Phần bù rủi ro thị trường ERP'), S(P.erp, 6)], [S('Phần bù rủi ro quốc gia CRP'), S(P.crp || 0, 6)], [S('Chi phí nợ trước thuế Kd'), S(P.kdPre, 6)], [S('Thuế suất'), S(P.tax, 6)], [S('Tỷ trọng nợ D/(D+E)'), S(P.wd, 6)], [S('Tăng trưởng dài hạn g'), S(P.g, 6)],
      [S('Quy ước giữa năm (1 = có, 0 = không)'), S(P.midYear ? 1 : 0, 5)], [S('Tiền + ĐTTC ngắn hạn (tỷ)'), S(B.cash || 0, 5)], [S('Tỷ lệ tiền dư thừa'), S(E.isNum(B.excessCashPct) ? B.excessCashPct : 1, 6)], [S('Tài sản ngoài hoạt động (tỷ)'), S(B.nonOp || 0, 5)], [S('Nợ vay tài chính (tỷ)'), S(B.debt || 0, 5)],
      [S('Lợi ích CĐKKS + CP ưu đãi + nghĩa vụ khác (tỷ)'), S(other, 5)], [S('Số cổ phiếu pha loãng (triệu)'), S(sh, 5)], [S('Giá thị trường (đồng)'), S(P.price || 0, 5)], [S('Doanh thu năm cơ sở (tỷ)'), S(P.base.revenue, 5)], [S('Vốn lưu động HĐ năm cơ sở (tỷ)'), S(P.base.nwc, 5)], [S('RONIC (nếu dùng TV tái đầu tư)'), S(P.ronic || 0, 6)], [],
      [S('Ke = Rf + β × ERP + CRP', 1), F('B3+B4*B5+B6', I.ke, 3)], [S('Kd sau thuế', 1), F('B7*(1-B8)', P.kdPre * (1 - P.tax), 3)], [S('WACC', 1), F('(1-B9)*B23+B9*B24', I.wacc, 3)],
      [], [S('Ô chữ xanh nền vàng là ô nhập liệu; thay đổi sẽ làm sheet DCF tính lại.')]];
    // ---- DCF ----
    const L = col(n + 1), yrs = I.rows.map((r) => r.year);
    const row = (label, base, fn, style) => [S(label, 1), base].concat(yrs.map((_, i) => fn(col(i + 2), col(i + 1), i)));
    const dc = [[S('DCF – FCFF (tỷ đồng) — công thức Excel', 1)], [], [S('Năm', 4), S(String(P.baseYear) + ' (cơ sở)', 4)].concat(yrs.map((y) => S(y + 'F', 4))),
      row('Tăng trưởng doanh thu', '', (c, p, i) => S(I.rows[i].growth, 6)), row('Biên EBIT', '', (c, p, i) => S(I.rows[i].ebitMargin, 6)), row('Khấu hao / DT', '', (c, p, i) => S(P.daPct[i], 6)), row('CAPEX / DT', '', (c, p, i) => S(P.capexPct[i], 6)), row('Vốn lưu động / DT', '', (c, p, i) => S(P.nwcPct[i], 6)), [],
      row('Doanh thu', F('Gia_dinh!B19', P.base.revenue, 2), (c, p, i) => F(p + '10*(1+' + c + '4)', I.rows[i].revenue, 2)),
      row('EBIT', '', (c, p, i) => F(c + '10*' + c + '5', I.rows[i].ebit, 2)),
      row('NOPAT = EBIT × (1 − T)', '', (c, p, i) => F(c + '11*(1-Gia_dinh!$B$8)', I.rows[i].nopat, 2)),
      row('Khấu hao', '', (c, p, i) => F(c + '10*' + c + '6', I.rows[i].da, 2)),
      row('CAPEX', '', (c, p, i) => F(c + '10*' + c + '7', I.rows[i].capex, 2)),
      row('Vốn lưu động hoạt động', F('Gia_dinh!B20', P.base.nwc, 2), (c, p, i) => F(c + '10*' + c + '8', I.rows[i].nwc, 2)),
      row('ΔNWC', '', (c, p, i) => F(c + '15-' + p + '15', I.rows[i].dnwc, 2)),
      row('FCFF', '', (c, p, i) => F(c + '12+' + c + '13-' + c + '14-' + c + '16', I.rows[i].fcff, 2)),
      row('Thời điểm chiết khấu t', '', (c, p, i) => F((i + 1) + '-0.5*Gia_dinh!$B$11', I.rows[i].expo, 8)),
      row('Hệ số chiết khấu', '', (c, p, i) => F('1/(1+Gia_dinh!$B$25)^' + c + '18', I.rows[i].df, 8)),
      row('PV(FCFF)', '', (c, p, i) => F(c + '17*' + c + '19', I.rows[i].pv, 2)), [],
      [S('Tổng PV(FCFF)', 1), F('SUM(C20:' + L + '20)', I.sumPV, 2)],
      [S('FCFF năm n+1', 1), P.tvMethod === 'reinvest' ? F(L + '12*(1+Gia_dinh!B10)*(1-Gia_dinh!B10/Gia_dinh!B21)', I.fcffN1, 2) : F(L + '17*(1+Gia_dinh!B10)', I.fcffN1, 2)],
      [S('Terminal Value', 1), F('B23/(Gia_dinh!B25-Gia_dinh!B10)', I.tv, 2)],
      [S('PV(Terminal Value)', 1), F('B24/(1+Gia_dinh!B25)^' + n, I.pvTV, 2)],
      [S('Giá trị hoạt động kinh doanh (EV)', 1), F('B22+B25', I.ev, 2)],
      [S('+ Tiền dư thừa'), F('Gia_dinh!B12*Gia_dinh!B13', I.bridge[1].v, 2)], [S('+ Tài sản ngoài hoạt động'), F('Gia_dinh!B14', B.nonOp || 0, 2)], [S('− Nợ vay tài chính'), F('Gia_dinh!B15', B.debt || 0, 2)], [S('− Lợi ích CĐKKS, CP ưu đãi, nghĩa vụ khác'), F('Gia_dinh!B16', other, 2)],
      [S('Giá trị vốn chủ sở hữu phổ thông', 1), F('B26+B27+B28-B29-B30', I.equity, 2)],
      [S('Giá trị nội tại / cổ phiếu (đồng)', 1), F('B31*1000000000/(Gia_dinh!B17*1000000)', d.value, 7)],
      [S('Biên an toàn', 1), F('IF(B32>0,(B32-Gia_dinh!B18)/B32,"N/A")', E.isNum(I.mos) ? I.mos : undefined, 3)],
      [S('PV(TV) / EV'), F('B25/B26', I.tvShare, 3)]];
    // ---- BCTC ----
    const ps = co.periods, items = NFT.data.FS_KEYS.map((k) => k[0]).concat(['grossProfit']);
    const rowOf = {};
    const bc = [[S('BÁO CÁO TÀI CHÍNH LỊCH SỬ (tỷ đồng; số cổ phiếu: triệu) — nguồn: ' + (ps[ps.length - 1].__src || ''), 1)], [S('Khoản mục', 4)].concat(ps.map((p) => S(p.__period, 4)))];
    items.forEach((k) => { rowOf[k] = bc.length + 1; bc.push([S(k)].concat(ps.map((p) => (E.isNum(p[k]) ? S(p[k], 2) : S('N/A'))))); });
    // ---- Chỉ số (công thức tham chiếu BCTC) ----
    const R = E.ratios.computeAll(ps), ref = (k, ci) => 'BCTC!' + col(ci + 1) + rowOf[k];
    const avg = (k, ci) => '((' + ref(k, ci) + '+' + ref(k, ci - 1) + ')/2)';
    // Kỳ quý: tỷ số trộn dòng/số dư được Engine quy về năm (TTM/×4) → ghi giá trị, không ghi công thức tham chiếu một quý
    const ratioRow = (label, key, f) => [S(label)].concat(ps.map((p, ci) => { const r = R[ci][key]; const st = key === 'current' || key === 'de' || key === 'invTurn' || key === 'cfoNi' ? 2 : 3; if (r && r.valid && r.basis) return S(r.value, st); const fx = f(ci); return fx && r && r.valid ? F(fx, r.value, st) : S('N/A'); }));
    const cs = [[S('CHỈ SỐ TÀI CHÍNH — công thức tham chiếu sheet BCTC', 1)], [S('Chỉ số', 4)].concat(ps.map((p) => S(p.__period, 4))),
      ratioRow('Biên lợi nhuận gộp', 'gpm', (ci) => ref('grossProfit', ci) + '/' + ref('revenue', ci)),
      ratioRow('Biên lợi nhuận ròng', 'npm', (ci) => ref('npat', ci) + '/' + ref('revenue', ci)),
      ratioRow('ROE (VCSH bình quân)', 'roe', (ci) => (ci ? ref('npatParent', ci) + '/' + avg('equity', ci) : null)),
      ratioRow('ROA (tổng TS bình quân)', 'roa', (ci) => (ci ? ref('npat', ci) + '/' + avg('totalAssets', ci) : null)),
      ratioRow('Thanh toán hiện hành', 'current', (ci) => ref('currentAssets', ci) + '/' + ref('currentLiab', ci)),
      ratioRow('Nợ vay / VCSH', 'de', (ci) => '(' + ref('stDebt', ci) + '+' + ref('ltDebt', ci) + ')/' + ref('equity', ci)),
      ratioRow('Vòng quay hàng tồn kho', 'invTurn', (ci) => (ci ? ref('cogs', ci) + '/' + avg('inventory', ci) : null)),
      ratioRow('CFO / LNST', 'cfoNi', (ci) => (ci && E.isNum(ps[ci].cfo) ? ref('cfo', ci) + '/' + ref('npat', ci) : null)),
      [], [S('Năm đầu tiên hiển thị N/A với chỉ số cần số bình quân hoặc BCLCTT.')]].concat(ps.some((p) => E.ratios.isQuarter(p)) ? [[S('Kỳ quý: ROE, ROA, vòng quay hàng tồn kho là giá trị Engine đã quy về năm (tổng 4 quý gần nhất – TTM, hoặc nhân 4 khi chưa đủ 4 quý), không phải công thức Excel.')]] : []);
    const sheets = [{ name: 'Gia_dinh', rows: ga, widths: [46, 16, 70] }, { name: 'DCF', rows: dc, widths: [40].concat(Array(n + 1).fill(14)), freeze: 3 }, { name: 'BCTC', rows: bc, widths: [22].concat(ps.map(() => 14)), freeze: 2 }, { name: 'Chi_so', rows: cs, widths: [30].concat(ps.map(() => 12)) }];
    if (extra && extra.model && extra.model.valid) {
      const mr = extra.model.intermediates.rows, keys = [['revenue', 'Doanh thu'], ['grossProfit', 'Lợi nhuận gộp'], ['ebit', 'EBIT'], ['intExp', 'Chi phí lãi vay'], ['npat', 'LNST'], ['npatParent', 'LNST cổ đông mẹ'], ['div', 'Cổ tức'], ['cash', 'Tiền'], ['ar', 'Phải thu'], ['inv', 'Hàng tồn kho'], ['ppe', 'TSCĐ + XDCB'], ['assets', 'Tổng tài sản'], ['debt', 'Nợ vay kế hoạch'], ['rev', 'Vay bù đắp'], ['equity', 'VCSH công ty mẹ'], ['le', 'Tổng nguồn vốn'], ['check', 'Kiểm tra cân đối'], ['cfo', 'CFO'], ['cfi', 'CFI'], ['cff', 'CFF'], ['fcff', 'FCFF'], ['fcfe', 'FCFE'], ['eps', 'EPS (đồng)'], ['dps', 'DPS (đồng)']];
      sheets.push({ name: 'Mo_hinh_3BCTC', widths: [28].concat(mr.map(() => 14)), rows: [[S('MÔ HÌNH 3 BÁO CÁO (tỷ đồng) — giá trị tính bởi Calculation Engine, chưa chuyển thành công thức Excel', 1)], [S('Chỉ tiêu', 4)].concat(mr.map((r) => S(r.year + 'F', 4)))].concat(keys.map(([k, l]) => [S(l)].concat(mr.map((r) => S(r[k], 2))))) });
    }
    if (extra && extra.methods) sheets.push({ name: 'Tong_hop', widths: [40, 18, 14], rows: [[S('TỔNG HỢP ĐỊNH GIÁ (đồng/cp) — giá trị từ Calculation Engine', 1)], [S('Phương pháp', 4), S('Giá trị/cp', 4), S('Trọng số', 4)]].concat(extra.methods.map((m) => [S(m.name), E.isNum(m.v) ? S(m.v, 7) : S('N/A'), S((m.w || 0) / 100, 3)])).concat([[S('Giá trị theo trọng số', 1), E.isNum(extra.weighted) ? S(extra.weighted, 7) : S('Chưa hợp lệ (tổng trọng số ≠ 100% hoặc phương pháp N/A)')]]) });
    if (extra && extra.sens) sheets.push({ name: 'Do_nhay', widths: [14].concat(extra.sens.gs.map(() => 12)), rows: [[S('ĐỘ NHẠY: giá trị/cp theo WACC (hàng) × g (cột) — giá trị từ Engine', 1)], [S('WACC \\ g', 4)].concat(extra.sens.gs.map((g) => S(g, 3)))].concat(extra.sens.ws.map((w, i) => [S(w, 3)].concat(extra.sens.m[i].map((v) => (E.isNum(v) ? S(v, 7) : S('Không hợp lệ')))))) });
    sheets.push({ name: 'Ghi_chu', widths: [110], rows: [[S('NGOC FINANCE TERMINAL — Calculation Engine ' + E.VERSION, 1)], [S('Doanh nghiệp: ' + co.ticker + ' — ' + co.name)], [S('Loại dữ liệu: ' + (co.kind === 'DEMO' ? 'DEMO — giả lập, không dùng cho quyết định thực tế' : 'Người dùng nhập CSV — cần đối chiếu tài liệu gốc'))], [S('Ngày định giá: cuối năm ' + P.baseYear + '; giá so sánh: ' + (co.priceDate || 'N/A'))], [S('Kết quả định giá là ước tính có điều kiện, phụ thuộc phương pháp và giả định; không phải khuyến nghị đầu tư.')], [S('Sheet DCF, Gia_dinh, Chi_so dùng công thức Excel thật; các sheet còn lại là giá trị.')]] });
    return sheets;
  }
  NFT.workbook = { build };
})(typeof window !== 'undefined' ? window : globalThis);
