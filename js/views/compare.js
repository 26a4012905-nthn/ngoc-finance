/* View: So sánh các sản phẩm đầu tư — cổ phiếu, ETF, chứng chỉ quỹ, chỉ số, tiền gửi trên cùng kỳ, cùng Rf, cùng benchmark.
 * Mọi chỉ tiêu tính trong E.compare (engine); view chỉ chuẩn bị dữ liệu và hiển thị. */
(function (G) {
  'use strict';
  const NFT = G.NFT, U = NFT.ui, E = NFT.engine, S = NFT.store, D = NFT.demo;
  const esc = U.esc, fmt = E.fmt, pct = E.pct;
  const st = { sel: ['DEMO-INDEX', 'DEMOETF24', 'DEMO-BOND', 'DMT', 'TIENGUI'], look: 504, rf: 0.04, dep: 0.055 };

  function catalog() {
    const out = [{ t: 'TIENGUI', label: 'Tiền gửi kỳ hạn (lãi suất người dùng nhập)', kind: 'Tiền gửi' }, { t: 'DEMO-INDEX', label: 'DEMO-INDEX — chỉ số bình quân đều 24 mã', kind: 'Chỉ số' }];
    S.instruments().forEach((x) => out.push({ t: x.t, label: x.label, kind: x.kind }));
    return out;
  }
  const feeOf = (t) => { const f = D.funds.find((x) => x.code === t) || (D.etfs || []).find((x) => x.code === t); return f && E.isNum(f.fee) ? f.fee : null; };

  NFT.views.compare = {
    title: 'So sánh sản phẩm đầu tư',
    render(main) {
      const cat = catalog(), dates = D.DATES.slice(-(st.look + 1)), benchBars = S.getBars('DEMO-INDEX'), bench = E.compare.align(dates, benchBars);
      const items = st.sel.map((t) => {
        const c = cat.find((x) => x.t === t) || { t, label: t, kind: 'Khác' };
        if (t === 'TIENGUI') return { code: 'TIỀN GỬI', name: 'Tiền gửi ' + pct(st.dep, 2) + '/năm', kind: 'Tiền gửi', vals: E.compare.depositSeries(dates, st.dep), fee: 0 };
        const bars = S.getBars(t);
        return { code: t, name: c.label, kind: c.kind, demo: !S.importedBars[t], vals: E.compare.align(dates, bars), fee: feeOf(t), isBench: t === 'DEMO-INDEX' };
      });
      const C = E.compare.compare(dates, items, bench, st.rf, 252);
      const ok = C.rows.filter((r) => r.valid);
      const head = ['Sản phẩm', 'Loại', 'Tổng lợi nhuận', 'CAGR', 'Độ biến động', 'Sharpe', 'Sortino', 'Max Drawdown', 'Beta', 'Tương quan', 'Phí quản lý/năm'];
      const star = (k, code) => (C.best[k] === code ? ' ★' : '');
      const rows = C.rows.map((r) => '<tr><td><b>' + esc(r.code) + '</b><br><small class="muted">' + esc(r.name) + '</small></td><td>' + esc(r.kind) + '</td>' + (r.valid ? [U.num(r.total), U.num(r.cagr) + star('cagr', r.code), U.num(r.vol) + star('vol', r.code), U.num(r.sharpe) + star('sharpe', r.code), U.num(r.sortino), U.num(r.mdd) + star('mdd', r.code), U.num(r.beta), U.num(r.corr), E.isNum(r.fee) ? pct(r.fee, 2) : r.kind === 'Tiền gửi' ? '—' : 'N/A'].map((v) => '<td class="r">' + v + '</td>').join('') : '<td colspan="9">' + U.na(r.why) + ' <small class="muted">' + esc(r.why) + '</small></td>') + '</tr>');
      const pick = cat.map((x) => '<label style="display:inline-flex;gap:5px;align-items:center;font-size:13px"><input type="checkbox" data-cs="' + esc(x.t) + '"' + (st.sel.includes(x.t) ? ' checked' : '') + '> ' + esc(x.t === 'TIENGUI' ? 'Tiền gửi' : x.t) + ' <small class="muted">' + esc(x.kind) + '</small></label>').join('');
      main.innerHTML = '<div class="vh"><div><h1>So sánh sản phẩm đầu tư</h1><p>Đặt cổ phiếu, ETF, chứng chỉ quỹ, chỉ số và tiền gửi lên cùng một kỳ, cùng lãi suất phi rủi ro và cùng benchmark để so sánh lợi nhuận và rủi ro. Dữ liệu giá/NAV: DEMO (hoặc CSV người dùng nhập).</p></div></div>' +
        '<div class="grid"><section class="card c12"><h3>Thiết lập</h3><div class="form"><label class="fld"><span>Kỳ so sánh</span><select id="cpLook"><option value="252"' + (st.look === 252 ? ' selected' : '') + '>1 năm</option><option value="504"' + (st.look === 504 ? ' selected' : '') + '>2 năm</option><option value="' + (D.DATES.length - 1) + '"' + (st.look === D.DATES.length - 1 ? ' selected' : '') + '>Toàn bộ dữ liệu</option></select></label>' + U.field('cpRf', 'Lãi suất phi rủi ro (Rf)', st.rf * 100, { suffix: '%' }) + U.field('cpDep', 'Lãi suất tiền gửi giả định', st.dep * 100, { suffix: '%', tip: 'Giả định người dùng — thay bằng biểu lãi suất thực tế của ngân hàng tại ngày so sánh' }) + '</div>' +
        '<details style="margin-top:8px"><summary>Chọn sản phẩm (' + st.sel.length + ')</summary><div class="chips" style="display:flex;flex-wrap:wrap;gap:6px 14px;margin-top:8px">' + pick + '</div></details><p class="tiny">Kỳ: ' + E.dmy(dates[0]) + ' → ' + E.dmy(dates[dates.length - 1]) + ' (' + (dates.length - 1) + ' phiên). Benchmark: DEMO-INDEX. ★ = tốt nhất trong nhóm đang so sánh theo chỉ tiêu đó (không phải khuyến nghị).</p></section>' +
        '<section class="card c12"><h3>Bảng so sánh</h3><div class="scroll"><table class="tbl"><thead><tr>' + head.map((h, i) => '<th' + (i >= 2 ? ' class="r"' : '') + '>' + esc(h) + '</th>').join('') + '</tr></thead><tbody>' + rows.join('') + '</tbody></table></div>' +
        '<p class="tiny">Hiệu suất quỹ/ETF tính trên NAV hoặc giá đã phản ánh phí — cột phí chỉ để tham khảo, không trừ thêm. Cổ phiếu tính theo giá đóng cửa, chưa gồm cổ tức tiền. Tiền gửi: lãi suất cố định do người dùng nhập; độ biến động ≈ 0 không có nghĩa là không có rủi ro (rủi ro tín dụng ngân hàng, rủi ro tái đầu tư, lạm phát).</p>' + U.learn('<p><b>So sánh công bằng</b> đòi hỏi: cùng kỳ, cùng tần suất dữ liệu, cùng Rf, cùng benchmark và cùng cách tính lợi nhuận (giá hay tổng lợi nhuận). <b>Sharpe</b> = (lợi suất năm hóa − Rf)/σ đo lợi nhuận trên mỗi đơn vị rủi ro tổng; <b>Sortino</b> chỉ phạt biến động giảm; <b>Max Drawdown</b> cho biết mức sụt giảm lớn nhất từ đỉnh — quan trọng với nhà đầu tư cần thanh khoản. <b>Tương quan</b> thấp với benchmark nghĩa là sản phẩm giúp đa dạng hóa.</p><p>Hiệu suất quá khứ không đảm bảo kết quả tương lai; sản phẩm phù hợp phụ thuộc mục tiêu, thời gian đầu tư và khả năng chịu rủi ro của từng người (xem Quản trị gia sản).</p>') + '</section>' +
        '<section class="card c8"><h3>Tăng trưởng giá trị (gốc 100)</h3><div class="fig" id="cpFig"></div>' + U.legend(ok.map((r) => ({ name: r.code }))) + '</section>' +
        '<section class="card c4"><h3>Lợi nhuận và rủi ro</h3>' + U.bars(ok.map((r) => r.code), ok.map((r) => r.cagr.value * 100), (x) => fmt(x, 1) + '%') + '<p class="tiny">CAGR theo kỳ đã chọn. Đối chiếu với độ biến động và Max Drawdown trong bảng trước khi kết luận.</p></section></div>';
      if (ok.length) U.lineChart(U.$('#cpFig'), { x: dates, series: ok.map((r) => { const it = items.find((x) => x.code === r.code); return { name: r.code, data: it.vals.map((v) => (v / it.vals[0]) * 100) }; }), yFmt: (x) => fmt(x, 0), xFmt: E.dmy });
      const re = () => NFT.app.render();
      U.$('#cpLook').addEventListener('change', (e) => { st.look = +e.target.value; re(); });
      U.$('#cpRf').addEventListener('change', () => { const v = U.val('cpRf', 1); if (E.isNum(v)) st.rf = v; re(); });
      U.$('#cpDep').addEventListener('change', () => { const v = U.val('cpDep', 1); if (E.isNum(v) && v > -1) st.dep = v; re(); });
      U.$$('[data-cs]', main).forEach((el) => el.addEventListener('change', () => { st.sel = U.$$('[data-cs]', main).filter((x) => x.checked).map((x) => x.dataset.cs); if (!st.sel.length) st.sel = ['DEMO-INDEX']; re(); }));
    },
  };
})(typeof window !== 'undefined' ? window : globalThis);
