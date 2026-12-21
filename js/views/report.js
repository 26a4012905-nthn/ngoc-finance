/* View: Báo cáo nghiên cứu cổ phiếu (37 mục) — tổng hợp từ dữ liệu, Calculation Engine, mô hình định giá và ghi chú Quy trình 20 bước.
 * Xuất: Word (.docx), Excel (.xlsx, sheet DCF bằng công thức thật), HTML (in ra PDF từ trình duyệt), Markdown.
 */
(function (G) {
  'use strict';
  const NFT = G.NFT, U = NFT.ui, E = NFT.engine, S = NFT.store, V = E.valuation, R = E.ratios, T = E.technical;
  const esc = U.esc, fmt = E.fmt, pct = E.pct;
  let reviewed = false, author = '';

  function build(co) {
    const API = NFT.valuationAPI, M = API.model(co), P = API.P2(M), d = V.dcf(P), sm = API.summary(co), ext = NFT.valuationExt.compute(co, M);
    const ps = co.periods, c = ps[ps.length - 1], all = R.computeAll(ps), a = all[all.length - 1], pss = R.perShare(c, M.price);
    const wf = S.workflow(co.ticker), wn = (i) => { const s = (wf.steps || {})[i]; return s && s.note && s.note.trim() ? s.note.trim() : null; };
    const missing = (i) => ({ missing: 'Chưa có nội dung — bổ sung tại Bước ' + (i + 1) + ' của Quy trình phân tích cổ phiếu.' });
    const note = (i, extra) => (wn(i) ? [{ p: wn(i) }] : [missing(i)]).concat(extra || []);
    const money = (v) => (E.isNum(v) ? fmt(v, 1) : 'N/A');
    const v = (r, f) => (r && r.valid ? (f ? f(r.value) : fmt(r.value, 0)) : 'N/A');
    const yrs = ps.map((p) => p.__period);
    const peers = Object.values(S.companies()).filter((x) => x.sector === co.sector);
    const tech = co.bars ? T.summary(co.bars) : null;
    const I = d.valid ? d.intermediates : null;
    const methods = [['DCF – FCFF', d, M.weights.dcf], ['P/E', sm.mu.vPE, M.weights.pe], ['P/B', sm.mu.vPB, M.weights.pb], ['EV/EBITDA', sm.mu.vEV, M.weights.ev]].concat(sm.ext.map((x) => [x.name, x.r, M.weights[x.key]]));
    const sec = [];
    const add = (h, blocks) => sec.push({ h, blocks });
    const dt = new Date().toLocaleDateString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' });
    add('1. Trang bìa', [{ p: 'BÁO CÁO NGHIÊN CỨU CỔ PHIẾU — ' + co.ticker, bold: true }, { p: co.name + ' · ' + co.exch + ' · Ngành ' + co.sector }, { p: 'Ngày lập: ' + dt + (author ? ' · Người thực hiện: ' + author : '') }, co.kind === 'DEMO' ? { p: 'DỮ LIỆU DEMO (GIẢ LẬP) — doanh nghiệp hư cấu; không dùng cho quyết định đầu tư thực tế.', bold: true, color: 'B26B00' } : { p: 'Dữ liệu do người dùng nhập (CSV) — cần đối chiếu tài liệu gốc trước khi sử dụng.' }]);
    add('2. Thông tin cổ phiếu', [{ table: { head: ['Chỉ tiêu', 'Giá trị'], rows: [['Giá thị trường (' + (co.priceDate ? E.dmy(co.priceDate) : 'N/A') + ')', fmt(M.price, 0) + ' đồng'], ['Số cổ phiếu lưu hành', fmt(c.shares, 2) + ' triệu'], ['Vốn hóa', pss.mcap ? money(pss.mcap.value) + ' tỷ đồng' : 'N/A'], ['EPS ' + c.__period, v(pss.eps) + ' đồng'], ['BVPS', v(pss.bvps) + ' đồng'], ['P/E', v(pss.pe, (x) => fmt(x, 2))], ['P/B', v(pss.pb, (x) => fmt(x, 2))], ['EV/EBITDA', v(pss.evEbitda, (x) => fmt(x, 2))]].concat(co.bars ? [['Đỉnh / đáy 52 tuần', fmt(Math.max(...co.bars.slice(-252).map((b) => b.h)), 0) + ' / ' + fmt(Math.min(...co.bars.slice(-252).map((b) => b.l)), 0)]] : []) } }]);
    const iv = sm.wres.valid ? sm.wres.value : d.valid ? d.value : null;
    add('3. Executive Summary', [{ list: [(sm.wres.valid ? 'Giá trị nội tại tổng hợp theo trọng số: ' + fmt(sm.wres.value, 0) + ' đồng/cp' : 'Giá trị nội tại DCF-FCFF (cơ sở): ' + v(d) + ' đồng/cp') + ' so với giá thị trường ' + fmt(M.price, 0) + ' → ' + (E.isNum(iv) && iv > 0 ? 'biên an toàn ' + pct((iv - M.price) / iv, 1) : 'N/A') + '.', 'ROE ' + c.__period + ': ' + v(a.roe, (x) => pct(x, 1)) + '; ROIC: ' + v(a.roic, (x) => pct(x, 1)) + '; biên gộp: ' + v(a.gpm, (x) => pct(x, 1)) + '.', 'Tăng trưởng doanh thu ' + c.__period + ': ' + v(a.g_revenue, (x) => pct(x, 1)) + '; CFO/LNST: ' + v(a.cfoNi, (x) => fmt(x, 2)) + '; Nợ ròng/EBITDA: ' + v(a.ndEbitda, (x) => fmt(x, 2)) + '.', 'Kết quả định giá là ước tính có điều kiện, phụ thuộc giả định; xem phân tích độ nhạy và kịch bản.'] }].concat(wn(17) ? [{ p: 'Luận điểm chính: ' + wn(17) }] : []));
    add('4. Investment Thesis', note(17));
    const obs = [];
    if (ps.length > 1) { const p = ps[ps.length - 2]; obs.push('Doanh thu ' + p.__period + ' → ' + c.__period + ': ' + money(p.revenue) + ' → ' + money(c.revenue) + ' tỷ (' + pct(c.revenue / p.revenue - 1, 1) + ').', 'Biên gộp: ' + pct(p.grossProfit / p.revenue, 1) + ' → ' + pct(c.grossProfit / c.revenue, 1) + '.'); }
    if (E.isNum(c.cfo)) obs.push('CFO ' + money(c.cfo) + ' tỷ so với LNST ' + money(c.npat) + ' tỷ.');
    add('5. Kết quả nghiên cứu chính', [{ list: obs }]);
    const mac = NFT.macroSummary ? NFT.macroSummary() : null;
    add('6. Phân tích kinh tế vĩ mô', note(3, mac ? [{ p: 'Số liệu vĩ mô (Phòng Vĩ mô — dữ liệu người dùng nhập, tính bằng Calculation Engine):' }, { list: mac }] : [{ missing: 'Chưa có số liệu vĩ mô — nhập ở Kinh tế vĩ mô › Nhập số liệu.' }]));
    add('7. Phân tích ngành', note(4, [{ p: 'Nhóm so sánh trong dữ liệu: ' + peers.map((x) => x.ticker).join(', ') + ' (' + co.sector + ').' }]));
    const pf = co.profile;
    add('8. Mô hình kinh doanh', (pf ? [{ p: pf.business }, { table: { head: ['Phương thức', 'Tỷ trọng doanh thu'], rows: pf.segments.map((s) => [s[0], pct(s[1], 0)]) } }, { table: { head: ['Thị trường', 'Tỷ trọng'], rows: pf.markets.map((s) => [s[0], pct(s[1], 0)]) } }] : [{ missing: 'Chưa có hồ sơ mô hình kinh doanh cho mã này.' }]).concat(wn(5) ? [{ p: wn(5) }] : []));
    add('9. Chuỗi giá trị', pf ? [{ table: { head: ['Khâu', 'Mô tả'], rows: pf.valueChain } }] : [{ missing: 'Chưa có dữ liệu chuỗi giá trị.' }]);
    add('10. Cơ cấu cổ đông', pf ? [{ table: { head: ['Cổ đông', 'Tỷ lệ'], rows: pf.shareholders.map((s) => [s[0], pct(s[1], 0)]) } }] : [{ missing: 'Chưa có dữ liệu cơ cấu cổ đông.' }]);
    add('11. Quản trị doanh nghiệp', note(6));
    const isRows = [['Doanh thu thuần', 'revenue'], ['Lợi nhuận gộp', 'grossProfit'], ['EBIT', 'ebit'], ['LNST', 'npat'], ['LNST cổ đông mẹ', 'npatParent'], ['Tổng tài sản', 'totalAssets'], ['VCSH công ty mẹ', 'equity'], ['Nợ vay', 'debt'], ['CFO', 'cfo'], ['CAPEX', 'capex']];
    add('12. Phân tích tài chính (tỷ đồng)', [{ table: { head: ['Khoản mục'].concat(yrs), rows: isRows.map(([l, k]) => [l].concat(ps.map((p) => money(R.val(p, k))))) } }].concat(wn(7) ? [{ p: wn(7) }] : []));
    const rk = [['gpm', '%'], ['npm', '%'], ['roe', '%'], ['roic', '%'], ['current', 'x'], ['de', 'x'], ['ndEbitda', 'x'], ['icr', 'x'], ['dio', 'd'], ['dso', 'd'], ['ccc', 'd']];
    add('13. Phân tích chỉ số', [{ table: { head: ['Chỉ số'].concat(yrs), rows: rk.map(([k, u]) => [all[all.length - 1][k].name].concat(all.map((x) => v(x[k], (y) => (u === '%' ? pct(y, 1) : fmt(y, u === 'd' ? 0 : 2)))))) } }, { p: 'Công thức, dữ liệu đầu vào và biến đại diện của từng chỉ số: xem Thư viện công thức và Calculation Trace trong ứng dụng.' }].concat(wn(8) ? [{ p: wn(8) }] : []));
    add('14. Chất lượng lợi nhuận và dòng tiền', [{ table: { head: ['Chỉ tiêu'].concat(yrs), rows: [['CFO/LNST'].concat(all.map((x) => v(x.cfoNi, (y) => fmt(y, 2)))), ['Accrual ratio'].concat(all.map((x) => v(x.accrual, (y) => pct(y, 1)))), ['FCF = CFO − CAPEX (tỷ)'].concat(ps.map((p) => money(R.val(p, 'fcf'))))] } }]);
    add('15. So sánh cùng ngành', [{ table: { head: ['Mã', 'ROE', 'Biên gộp', 'Nợ vay/VCSH', 'P/E', 'P/B'], rows: peers.map((pc) => { const aa = R.computeAll(pc.periods), l = pc.periods[pc.periods.length - 1], p2 = R.perShare(l, pc.price), z = aa[aa.length - 1]; return [pc.ticker, v(z.roe, (y) => pct(y, 1)), v(z.gpm, (y) => pct(y, 1)), v(z.de, (y) => fmt(y, 2)), v(p2.pe, (y) => fmt(y, 1)), v(p2.pb, (y) => fmt(y, 2))]; }) } }]);
    add('16. Triển vọng tăng trưởng', note(10, pf ? [{ table: { head: ['Dự án', 'Trạng thái', 'Thời gian', 'Ảnh hưởng tiềm năng'], rows: pf.projects } }] : []));
    add('17. Investment Catalysts', wn(17) ? [{ p: 'Xem luận điểm đầu tư (Bước 18).' }] : [missing(17)]);
    const mod = ext.mod;
    add('18. Dự phóng tài chính (mô hình 3 báo cáo, tỷ đồng)', mod.valid ? [{ table: { head: ['Chỉ tiêu'].concat(mod.intermediates.rows.map((r) => r.year + 'F')), rows: [['Doanh thu', 'revenue'], ['EBIT', 'ebit'], ['LNST cổ đông mẹ', 'npatParent'], ['EPS (đồng)', 'eps'], ['DPS (đồng)', 'dps'], ['FCFF', 'fcff'], ['FCFE', 'fcfe'], ['Nợ ròng', 'netDebt']].map(([l, k]) => [l].concat(mod.intermediates.rows.map((r) => fmt(r[k], /eps|dps/.test(k) ? 0 : 1)))) } }, { p: 'Kiểm tra: mô hình cân mọi năm (Tổng tài sản = Nợ phải trả + VCSH + Lợi ích CĐKKS; tiền khớp LCTT).' }] : [{ missing: 'Mô hình 3 BCTC chưa hợp lệ.' }]);
    add('19. Phương pháp định giá', [{ table: { head: ['Phương pháp', 'Giá trị/cp (đồng)', 'Trọng số'], rows: methods.map(([n, r, w]) => [n, v(r), (w || 0) + '%']) } }, { p: sm.wres.valid ? 'Giá trị tổng hợp theo trọng số: ' + fmt(sm.wres.value, 0) + ' đồng/cp.' : 'Chưa tổng hợp theo trọng số (' + sm.wres.warnings.join(' ') + ')' }]);
    add('20. Cơ sở lựa chọn phương pháp', note(12, [{ p: 'Gợi ý theo ngành: ' + ((NFT.industry.METHODS || {})[co.sector] || 'N/A') + '.' }]));
    add('21. Dữ liệu và giả định', [{ table: { head: ['Giả định', 'Giá trị'], rows: [['Năm cơ sở', String(M.baseYear)], ['Rf', pct(M.rf)], ['Beta', fmt(I ? I.beta : M.beta, 3)], ['ERP / CRP', pct(M.erp) + ' / ' + pct(M.crp)], ['Kd trước thuế', pct(M.kdPre)], ['D/(D+E)', pct(M.wd, 1)], ['Thuế suất', pct(M.tax)], ['g dài hạn', pct(M.g)], ['Tăng trưởng DT các năm', P.growth.map((x) => pct(x, 1)).join(', ')], ['Biên EBIT các năm', P.ebitMargin.map((x) => pct(x, 1)).join(', ')]] } }, { p: 'Rf và ERP là giả định người dùng, cần cập nhật theo nguồn tại ngày định giá.' }]);
    add('22. Công thức và quy trình định giá (DCF – FCFF)', d.valid ? [{ list: d.steps }] : [{ missing: d.warnings.join(' ') }]);
    add('23. Giá trị doanh nghiệp', [{ p: I ? 'EV = Σ PV(FCFF) ' + money(I.sumPV) + ' + PV(TV) ' + money(I.pvTV) + ' = ' + money(I.ev) + ' tỷ đồng; PV(TV)/EV = ' + pct(I.tvShare, 1) + '.' : 'N/A' }]);
    add('24. Giá trị vốn chủ sở hữu', I ? [{ table: { head: ['Cầu nối EV → Equity', 'Tỷ đồng'], rows: I.bridge.map((b) => [b.label, money(b.v)]).concat([['= Giá trị vốn chủ sở hữu phổ thông', money(I.equity)]]) } }] : [{ missing: 'N/A' }]);
    add('25. Giá trị nội tại cổ phiếu', [{ p: 'DCF – FCFF: ' + v(d) + ' đồng/cp (số cổ phiếu pha loãng ' + fmt(I ? I.shares : M.shares, 2) + ' triệu).' + (sm.wres.valid ? ' Tổng hợp theo trọng số: ' + fmt(sm.wres.value, 0) + ' đồng/cp.' : '') }]);
    let sens = null;
    if (I) { const ws = [-0.01, -0.005, 0, 0.005, 0.01].map((x) => I.wacc + x), gs = [-0.005, 0, 0.005].map((x) => M.g + x); sens = { ws, gs, m: V.sensitivity(P, ws, gs) }; add('26. Phân tích độ nhạy (giá trị/cp theo WACC × g)', [{ table: { head: ['WACC \\ g'].concat(gs.map((g) => pct(g, 1))), rows: ws.map((w, i) => [pct(w, 2)].concat(sens.m[i].map((x) => (E.isNum(x) ? fmt(x, 0) : 'Không hợp lệ')))) } }]); } else add('26. Phân tích độ nhạy', [{ missing: 'N/A' }]);
    const sc = ['bear', 'base', 'bull'].map((k) => [k, V.scenario(P, M.scen[k])]);
    add('27. Phân tích kịch bản', [{ table: { head: ['Kịch bản', 'Δ tăng trưởng', 'Δ biên EBIT', 'Giá trị/cp'], rows: sc.map(([k, r]) => [{ bear: 'Bear', base: 'Base', bull: 'Bull' }[k], pct(M.scen[k].growthDelta, 1), pct(M.scen[k].marginDelta, 1), v(r)]) } }]);
    const rv = V.reverseDCF(P, M.price);
    add('28. Reverse DCF', [{ p: rv.valid ? 'Giá ' + fmt(M.price, 0) + ' đồng hàm ý tăng trưởng doanh thu bình quân ' + pct(rv.value, 2) + '/năm trong ' + P.n + ' năm (giữ nguyên các giả định khác); CAGR lịch sử ' + pct(M.histCagr, 1) + '.' : rv.warnings.join(' ') }]);
    add('29. Biên an toàn', [{ p: E.isNum(iv) && iv > 0 ? 'Biên an toàn = (' + fmt(iv, 0) + ' − ' + fmt(M.price, 0) + ') / ' + fmt(iv, 0) + ' = ' + pct((iv - M.price) / iv, 1) + '.' : 'N/A' }]);
    add('30. Phân tích kỹ thuật', tech ? [{ table: { head: ['Hạng mục', 'Kết luận', 'Lý do'], rows: tech.items.map((x) => [x.k, x.label, x.why]) } }].concat(wn(15) ? [{ p: wn(15) }] : []) : [{ missing: 'Chưa có dữ liệu giá.' }]);
    const risks = [['Đòn bẩy', 'Nợ ròng/EBITDA ' + v(a.ndEbitda, (y) => fmt(y, 2))], ['Lãi suất', 'Khả năng trả lãi ' + v(a.icr, (y) => fmt(y, 2)) + ' lần'], ['Vốn lưu động', 'CCC ' + v(a.ccc, (y) => fmt(y, 0)) + ' ngày'], ['Định giá', I ? 'PV(TV)/EV ' + pct(I.tvShare, 0) + '; nhạy với WACC và g' : 'N/A']];
    add('31. Đánh giá rủi ro', [{ table: { head: ['Rủi ro', 'Bằng chứng'], rows: risks } }].concat(wn(16) ? [{ p: wn(16) }] : [missing(16)]));
    add('32. Các yếu tố phản biện', wn(17) ? [{ p: 'Xem phần phản biện trong luận điểm (Bước 18).' }] : [missing(17)]);
    add('33. Điều kiện thay đổi luận điểm đầu tư', wn(17) ? [{ p: 'Xem điều kiện vô hiệu hóa trong Bước 18.' }] : [missing(17)]);
    add('34. Kết luận nghiên cứu', note(19, [{ p: 'Kết quả là ước tính có điều kiện, phụ thuộc phương pháp và giả định; không phải khuyến nghị đầu tư. Cần kiểm tra và phê duyệt trước khi sử dụng bên ngoài.' }]));
    add('35. Nguồn dữ liệu', [{ list: ['Loại dữ liệu: ' + (co.kind === 'DEMO' ? 'DEMO — giả lập' : 'Người dùng nhập CSV'), 'Kỳ báo cáo: ' + yrs.join(', ') + ' (' + c.__consolidated + ', ' + c.__audit + ')', 'Nguồn: ' + c.__src, 'Giá: ' + (co.bars ? co.bars.length + ' phiên đến ' + E.dmy(co.bars[co.bars.length - 1].d) : 'N/A'), 'Calculation Engine phiên bản ' + E.VERSION] }]);
    add('36. Tài liệu tham khảo', [{ list: ['CFA Institute — CFA Program Curriculum (Equity Valuation, Financial Statement Analysis)', 'Damodaran, A. — Investment Valuation, Wiley', 'Koller, Goedhart, Wessels — Valuation: Measuring and Managing the Value of Companies', 'Wilder, J. W. — New Concepts in Technical Trading Systems'] }]);
    add('37. Phụ lục bảng tính', [{ p: 'Tệp Excel kèm theo: sheet Gia_dinh và DCF dùng công thức Excel thật (thay ô nhập liệu để tính lại); BCTC, Chi_so (công thức), Mo_hinh_3BCTC, Tong_hop, Do_nhay.' }]);
    const done = sec.filter((s) => !s.blocks.some((b) => b.missing)).length;
    return { title: 'Báo cáo nghiên cứu ' + co.ticker, sec, done, M, P, d, ext, sens, methods, sm };
  }

  function blockHTML(b) {
    if (b.missing) return '<p class="callout">' + esc(b.missing) + '</p>';
    if (b.p !== undefined) return '<p' + (b.bold ? ' style="font-weight:600' + (b.color ? ';color:#' + b.color : '') + '"' : '') + '>' + esc(b.p) + '</p>';
    if (b.list) return '<ul>' + b.list.map((x) => '<li>' + esc(x) + '</li>').join('') + '</ul>';
    if (b.table) return '<div class="scroll"><table class="tbl"><thead><tr>' + b.table.head.map((h) => '<th>' + esc(h) + '</th>').join('') + '</tr></thead><tbody>' + b.table.rows.map((r) => '<tr>' + r.map((c, i) => '<td' + (i && /^[-−+(]?[\d.,%\s()]+(đ|%|đồng)?$/.test(String(c)) ? ' class="r"' : '') + '>' + esc(c) + '</td>').join('') + '</tr>').join('') + '</tbody></table></div>';
    return '';
  }
  const toHTML = (rep) => '<h1>' + esc(rep.title) + '</h1>' + rep.sec.map((s) => '<h2>' + esc(s.h) + '</h2>' + s.blocks.map(blockHTML).join('')).join('');
  function standalone(rep) {
    return '<!DOCTYPE html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>' + esc(rep.title) + '</title><style>body{font:14px/1.55 Arial,sans-serif;color:#122033;max-width:900px;margin:30px auto;padding:0 20px}h1{color:#0b2545}h2{color:#0b2545;font-size:17px;border-top:1px solid #d9e0e8;padding-top:10px;margin-top:24px}table{border-collapse:collapse;width:100%;font-size:12.5px;margin:6px 0 12px}th,td{border-bottom:1px solid #d9e0e8;padding:4px 6px;text-align:left}th{background:#eef2f7}.r{text-align:right}.callout{background:#fff4dc;color:#8a5a00;padding:6px 10px;border-left:3px solid #8a5a00}@media print{h2{break-after:avoid}table{break-inside:avoid}}</style></head><body>' + toHTML(rep) + '<p style="font-size:11px;color:#566577">Tạo bởi NGOC FINANCE TERMINAL. In ra PDF: dùng lệnh In của trình duyệt.</p></body></html>';
  }
  function toMD(rep) {
    const mdEsc = (s) => String(s).replace(/\|/g, '\\|');
    return '# ' + rep.title + '\n\n' + rep.sec.map((s) => '## ' + s.h + '\n\n' + s.blocks.map((b) => b.missing ? '> ⚠ ' + b.missing : b.p !== undefined ? (b.bold ? '**' + b.p + '**' : b.p) : b.list ? b.list.map((x) => '- ' + x).join('\n') : b.table ? '| ' + b.table.head.map(mdEsc).join(' | ') + ' |\n|' + b.table.head.map((_, i) => (i ? '---:' : '---')).join('|') + '|\n' + b.table.rows.map((r) => '| ' + r.map(mdEsc).join(' | ') + ' |').join('\n') : '').join('\n\n')).join('\n\n') + '\n';
  }
  const toDocxBlocks = (rep) => [{ h: rep.title, level: 1 }].concat(rep.sec.flatMap((s) => [{ h: s.h, level: 2 }].concat(s.blocks.map((b) => (b.missing ? { p: '⚠ ' + b.missing, color: '8A5A00' } : b)))));
  NFT.report = { build, toMD, standalone, toDocxBlocks, toHTML };

  NFT.views.report = {
    title: 'Báo cáo nghiên cứu',
    render(main, ctx) {
      const co = ctx.co, rep = build(co);
      const base = 'NFT ' + co.ticker + ' bao cao nghien cuu ' + new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date());
      main.innerHTML = '<div class="vh"><div><h1>Báo cáo nghiên cứu cổ phiếu</h1><p>Tổng hợp tự động 37 mục từ dữ liệu, Calculation Engine, mô hình định giá đang mở và ghi chú Quy trình 20 bước. Mục thiếu nội dung được đánh dấu, không tự viết thay.</p></div><label class="fld" style="min-width:220px"><span>Doanh nghiệp</span><select id="rpTk">' + Object.values(S.companies()).map((c) => '<option value="' + c.ticker + '"' + (c.ticker === co.ticker ? ' selected' : '') + '>' + esc(c.ticker + ' — ' + c.name) + '</option>').join('') + '</select></label></div>' +
        '<div class="grid"><section class="card c12"><div class="kpis"><div class="kpi"><span>Mục có nội dung</span><b>' + rep.done + '/37</b></div><div class="kpi"><span>Loại dữ liệu</span><b>' + (co.kind === 'DEMO' ? 'DEMO' : 'Nhập CSV') + '</b></div><div class="kpi"><span>Giá trị DCF/cp</span><b>' + (rep.d.valid ? fmt(rep.d.value, 0) : 'N/A') + '</b></div></div>' +
        '<div class="form" style="margin-top:10px"><label class="fld"><span>Người thực hiện (tùy chọn)</span><input id="rpAuthor" value="' + esc(author) + '"></label></div>' +
        '<label style="display:flex;gap:8px;align-items:center;margin:10px 0"><input type="checkbox" id="rpOk"' + (reviewed ? ' checked' : '') + ' style="width:18px;height:18px">Tôi đã kiểm tra nội dung, giả định và nguồn dữ liệu của báo cáo trước khi xuất</label>' +
        '<div class="btns"><button class="btn pri" data-ex="docx">Xuất Word (.docx)</button><button class="btn" data-ex="xlsx">Xuất Excel (.xlsx)</button><button class="btn" data-ex="html">Xuất HTML (in ra PDF)</button><button class="btn" data-ex="md">Xuất Markdown</button></div><p class="tiny">Excel: sheet DCF và Chỉ số dùng công thức Excel thật — đổi ô nhập (chữ xanh) để tính lại. PDF: mở tệp HTML và dùng lệnh In → Lưu thành PDF.</p></section>' +
        '<section class="c12 report" id="rpBody">' + toHTML(rep) + '</section></div>';
      U.$('#rpTk').addEventListener('change', (e) => { NFT.app.setTicker(e.target.value); NFT.app.render(); });
      U.$('#rpAuthor').addEventListener('change', (e) => { author = e.target.value.trim(); NFT.app.render(); });
      U.$('#rpOk').addEventListener('change', (e) => { reviewed = e.target.checked; });
      U.$$('[data-ex]', main).forEach((b) => b.addEventListener('click', async () => {
        if (!reviewed) { U.toast('Hãy kiểm tra và xác nhận nội dung trước khi xuất.', 'bad'); return; }
        const k = b.dataset.ex;
        try {
          if (k === 'md') await U.save(base + '.md', toMD(rep));
          else if (k === 'html') await U.save(base + '.html', standalone(rep));
          else if (k === 'docx') await U.save(base + '.docx', await NFT.office.docx(toDocxBlocks(rep), rep.title));
          else if (k === 'xlsx') { if (!rep.d.valid) { U.toast('Mô hình DCF chưa hợp lệ.', 'bad'); return; } await U.save(base + '.xlsx', await NFT.office.xlsx(NFT.workbook.build(co, rep.M, rep.P, rep.d, { model: rep.ext.mod, methods: rep.methods.map(([n, r, w]) => ({ name: n, v: r && r.valid ? r.value : null, w })), weighted: rep.sm.wres.valid ? rep.sm.wres.value : null, sens: rep.sens }))); }
          S.addLog('Báo cáo', 'Xuất ' + k.toUpperCase() + ' cho ' + co.ticker);
        } catch (e) { U.toast('Lỗi tạo tệp: ' + e.message, 'bad'); }
      }));
    },
  };
})(typeof window !== 'undefined' ? window : globalThis);
