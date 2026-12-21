/* View: Backtesting — chiến lược kỹ thuật, chi phí thực tế VN, so sánh mua & nắm giữ, in-sample/out-of-sample, walk-forward, kiểm soát sai lệch */
(function (G) {
  'use strict';
  const NFT = G.NFT, U = NFT.ui, E = NFT.engine, S = NFT.store, D = NFT.demo, BT = E.backtest;
  const esc = U.esc, fmt = E.fmt, pct = E.pct;
  const st = { t: 'DMT', type: 'maCross', params: Object.assign({}, BT.STRATS.maCross.params), cfg: { start: '2023-01-02', end: '2025-12-31', capital: 1000000000, feeBuy: 0.0015, feeSell: 0.0015, taxSell: 0.001, slip: 0.001, size: 1, lot: 100, minHold: 2, rf: 0.04 }, split: 0.7, train: 252, test: 63, res: null };

  function run() {
    const bars = S.getBars(st.t);
    if (!bars) return { error: 'Không có dữ liệu giá cho ' + st.t };
    if (!BT.validParams(st.type, st.params)) return { error: 'Tham số không hợp lệ (kỳ nhanh phải nhỏ hơn kỳ chậm; ngưỡng thấp < ngưỡng cao).' };
    const full = BT.run(bars, st.type, st.params, st.cfg);
    if (full.error) return full;
    const ds = full.dates, cut = ds[Math.floor(ds.length * st.split)];
    const ins = BT.run(bars, st.type, st.params, Object.assign({}, st.cfg, { end: cut })), oos = BT.run(bars, st.type, st.params, Object.assign({}, st.cfg, { start: cut }));
    const wf = BT.walkForward(bars, st.type, st.cfg, st.train, st.test);
    const bench = ds.map((d) => { const i = D.DATES.indexOf(d); return i >= 0 ? D.INDEX[i].c : null; });
    return { full, ins, oos, wf, bench, cut, bars };
  }
  const row = (label, f, cols) => '<tr><td>' + esc(label) + '</td>' + cols.map((c) => '<td class="r">' + (c ? f(c) : 'N/A') + '</td>').join('') + '</tr>';
  function metricsTable(cols, names) {
    const P = (k, d) => (s) => (E.isNum(s[k]) ? pct(s[k], d === undefined ? 1 : d) : 'N/A'), N = (k, d) => (s) => (E.isNum(s[k]) ? fmt(s[k], d === undefined ? 2 : d) : 'N/A');
    return '<div class="scroll"><table class="tbl"><thead><tr><th>Chỉ tiêu</th>' + names.map((n) => '<th class="r">' + esc(n) + '</th>').join('') + '</tr></thead><tbody>' +
      [['Tổng lợi nhuận', P('total')], ['CAGR', P('cagr')], ['Độ biến động năm', P('vol')], ['Sharpe', N('sharpe')], ['Sortino', N('sortino')], ['Maximum Drawdown', P('mdd')], ['Calmar', N('calmar')], ['Số giao dịch đã đóng', N('trades', 0)], ['Tỷ lệ thắng', P('winRate', 0)], ['Lãi TB/giao dịch thắng', P('avgWin')], ['Lỗ TB/giao dịch thua', P('avgLoss')], ['Profit Factor', N('profitFactor')], ['Kỳ vọng/giao dịch', P('expectancy', 2)]].map(([l, f]) => row(l, f, cols)).join('') + '</tbody></table></div>';
  }

  NFT.views.backtest = {
    title: 'Backtesting',
    render(main) {
      const inst = S.instruments().filter((x) => x.kind !== 'Chứng chỉ quỹ'), S0 = BT.STRATS[st.type], r = st.res, C = st.cfg;
      let out = '';
      if (r && r.error) out = '<section class="card c12"><div class="callout">' + esc(r.error) + '</div></section>';
      else if (r) {
        const f = r.full, wfS = r.wf.stats;
        const benchOk = r.bench.every(E.isNum), benchStats = benchOk ? BT.stats(r.bench.map((b) => (b / r.bench[0]) * C.capital), f.dates, C.rf) : null;
        out = '<section class="card c12"><h3>Kết quả ' + esc(S0.name) + ' trên ' + esc(st.t) + ' <small>' + E.dmy(f.dates[0]) + ' → ' + E.dmy(f.dates[f.dates.length - 1]) + ' · thời gian nắm giữ ' + pct(f.exposure, 0) + '</small></h3>' +
          '<div class="kpis">' + [['Giá trị cuối (triệu)', fmt(f.eq[f.eq.length - 1] / 1e6, 1)], ['Tổng lợi nhuận', pct(f.stats.total, 1)], ['Mua & nắm giữ', pct(f.bhStats.total, 1)], ['DEMO-INDEX', benchStats ? pct(benchStats.total, 1) : 'N/A'], ['Sharpe', fmt(f.stats.sharpe, 2)], ['Maximum Drawdown', pct(f.stats.mdd, 1)]].map(([l, v]) => '<div class="kpi"><span>' + l + '</span><b>' + v + '</b></div>').join('') + '</div>' +
          (f.warnings.length ? '<ul class="warns">' + f.warnings.map((w) => '<li>' + esc(w) + '</li>').join('') + '</ul>' : '') + '</section>' +
          '<section class="card c8"><h3>Đường vốn (triệu đồng)</h3><div class="fig" id="btEq"></div>' + U.legend([{ name: 'Chiến lược' }, { name: 'Mua & nắm giữ' }, { name: 'DEMO-INDEX', color: 'var(--muted)' }]) + '<h4>Drawdown</h4><div class="fig sm" id="btDd"></div></section>' +
          '<section class="card c4"><h3>Chỉ tiêu</h3>' + metricsTable([f.stats, f.bhStats, benchStats], ['Chiến lược', 'Mua & nắm giữ', 'Chỉ số']) + '</section>' +
          '<section class="card c6"><h3>In-sample vs Out-of-sample <small>chia tại ' + E.dmy(r.cut) + ' (' + pct(st.split, 0) + ' / ' + pct(1 - st.split, 0) + ')</small></h3>' + metricsTable([r.ins.stats, r.oos.stats, r.oos.bhStats], ['In-sample', 'Out-of-sample', 'Mua & giữ (OOS)']) + '<p class="tiny">Cùng tham số cho cả hai giai đoạn. Kết quả out-of-sample kém hơn rõ rệt là dấu hiệu quá khớp (overfitting).</p></section>' +
          '<section class="card c6"><h3>Walk-forward <small>huấn luyện ' + st.train + ' phiên, kiểm tra ' + st.test + ' phiên, ' + r.wf.tested + ' tổ hợp tham số</small></h3>' + (wfS ? '<div class="kpis"><div class="kpi"><span>Lợi nhuận WF (nối các kỳ kiểm tra)</span><b>' + pct(wfS.total, 1) + '</b></div><div class="kpi"><span>Sharpe WF</span><b>' + fmt(wfS.sharpe, 2) + '</b></div><div class="kpi"><span>MDD WF</span><b>' + pct(wfS.mdd, 1) + '</b></div></div>' : '') + '<div class="scroll" style="max-height:260px"><table class="tbl"><thead><tr><th>Kỳ kiểm tra</th><th>Tham số chọn</th><th class="r">Sharpe huấn luyện</th><th class="r">Lợi nhuận kiểm tra</th></tr></thead><tbody>' + r.wf.windows.map((w) => '<tr><td>' + E.dmy(w.test.start) + ' → ' + E.dmy(w.test.end) + '</td><td>' + esc(Object.entries(w.params).map(([k, v]) => k + '=' + v).join(', ')) + '</td><td class="r">' + fmt(w.trainSharpe, 2) + '</td><td class="r ' + (w.testRet >= 0 ? 'up' : 'down') + '">' + pct(w.testRet, 1) + '</td></tr>').join('') + '</tbody></table></div><p class="tiny">Mỗi kỳ chọn tham số có Sharpe cao nhất trong cửa sổ huấn luyện rồi áp dụng cho kỳ kế tiếp chưa nhìn thấy.</p></section>' +
          '<section class="card c12"><h3>Lịch sử giao dịch <small>' + f.trades.length + ' giao dịch</small></h3><div class="scroll" style="max-height:340px"><table class="tbl"><thead><tr><th>Mua</th><th class="r">Giá mua</th><th>Bán</th><th class="r">Giá bán</th><th class="r">Số lượng</th><th class="r">Số phiên</th><th class="r">Lãi/lỗ (triệu)</th><th class="r">%</th></tr></thead><tbody>' + f.trades.map((t) => '<tr><td>' + E.dmy(t.entryDate) + '</td><td class="r">' + fmt(t.entryPx, 0) + '</td><td>' + (t.exitDate ? E.dmy(t.exitDate) : '<i>đang mở</i>') + '</td><td class="r">' + fmt(t.exitPx, 0) + '</td><td class="r">' + fmt(t.qty, 0) + '</td><td class="r">' + t.bars + '</td><td class="r ' + (t.pnl >= 0 ? 'up' : 'down') + '">' + fmt(t.pnl / 1e6, 2) + '</td><td class="r">' + pct(t.ret, 1) + '</td></tr>').join('') + '</tbody></table></div><p class="tiny">Giá mua/bán đã gồm trượt giá; lãi/lỗ đã trừ phí và thuế. Giao dịch đang mở định giá theo giá đóng cửa cuối kỳ (sau phí, thuế giả định) và không tính vào tỷ lệ thắng.</p></section>';
      }
      const checks = [['Look-ahead bias', 'Tín hiệu tính trên giá đóng cửa phiên t, khớp ở giá mở cửa phiên t+1.', 'ok'], ['Chi phí giao dịch', 'Phí mua ' + pct(C.feeBuy, 2) + ', phí bán ' + pct(C.feeSell, 2) + ', thuế bán ' + pct(C.taxSell, 2) + ', trượt giá ' + pct(C.slip, 2) + '.', 'ok'], ['Quy định giao dịch', 'Lô ' + C.lot + ' cp; không bán trước T+' + C.minHold + '. Chưa mô phỏng biên độ trần/sàn và phiên ATO/ATC.', 'warn'], ['Thanh khoản', 'Cảnh báo khi lệnh vượt 10% khối lượng phiên; giả định khớp hết.', 'warn'], ['Survivorship bias', 'Vũ trụ DEMO không có mã hủy niêm yết — dữ liệu thật cần danh sách lịch sử đầy đủ.', 'warn'], ['Overfitting / data snooping', 'Dùng out-of-sample và walk-forward; số tổ hợp tham số được thử: ' + Object.values(S0.grid).reduce((a, v) => a * v.length, 1) + '.', 'ok'], ['Sự kiện doanh nghiệp', 'DEMO không có chia tách/cổ tức. Dữ liệu thật cần giá điều chỉnh.', 'warn'], ['Thời điểm công bố dữ liệu', 'Chỉ dùng giá — không có dữ liệu cơ bản công bố trễ.', 'ok']];
      main.innerHTML = '<div class="vh"><div><h1>Backtesting chiến lược</h1><p>Kiểm định quy tắc kỹ thuật có thể định lượng trên dữ liệu lịch sử. Hiệu suất quá khứ không bảo đảm kết quả tương lai.</p></div><span class="badge demo">DEMO</span></div>' +
        '<div class="grid"><section class="card c5"><h3>Chiến lược</h3><div class="form" style="grid-template-columns:1fr 1fr"><label class="fld" style="grid-column:1/-1"><span>Mã</span><select id="btT">' + inst.map((x) => '<option value="' + esc(x.t) + '"' + (x.t === st.t ? ' selected' : '') + '>' + esc(x.label) + '</option>').join('') + '</select></label><label class="fld" style="grid-column:1/-1"><span>Chiến lược</span><select id="btS">' + Object.entries(BT.STRATS).map(([k, v]) => '<option value="' + k + '"' + (k === st.type ? ' selected' : '') + '>' + esc(v.name) + '</option>').join('') + '</select></label>' + Object.entries(st.params).map(([k, v]) => U.field('bp_' + k, k, v, { step: 'any' })).join('') + '</div><p class="tiny">' + esc(S0.desc) + '</p></section>' +
        '<section class="card c7"><h3>Thiết lập kiểm định</h3><div class="form"><label class="fld"><span>Từ ngày</span><input type="date" id="bcStart" value="' + C.start + '"></label><label class="fld"><span>Đến ngày</span><input type="date" id="bcEnd" value="' + C.end + '"></label>' + U.field('bcCap', 'Vốn ban đầu (đồng)', C.capital) + U.field('bcFb', 'Phí mua', C.feeBuy * 100, { suffix: '%' }) + U.field('bcFs', 'Phí bán', C.feeSell * 100, { suffix: '%' }) + U.field('bcTax', 'Thuế bán', C.taxSell * 100, { suffix: '%' }) + U.field('bcSlip', 'Trượt giá', C.slip * 100, { suffix: '%' }) + U.field('bcSize', 'Tỷ lệ vốn mỗi lệnh', C.size * 100, { suffix: '%' }) + U.field('bcHold', 'Số phiên tối thiểu trước khi bán', C.minHold) + U.field('bcRf', 'Lãi suất phi rủi ro', C.rf * 100, { suffix: '%' }) + U.field('bcSplit', 'Tỷ lệ in-sample', st.split * 100, { suffix: '%' }) + U.field('bcTrain', 'WF: phiên huấn luyện', st.train) + U.field('bcTest', 'WF: phiên kiểm tra', st.test) + '</div><div class="btns"><button class="btn pri" id="btRun">Chạy backtest</button></div></section>' +
        out + '<section class="card c12"><h3>Kiểm soát sai lệch backtest</h3><table class="tbl stack"><tbody>' + checks.map(([a, b, s]) => '<tr><td><b>' + esc(a) + '</b></td><td>' + esc(b) + '</td><td><span class="badge ' + s + '">' + (s === 'ok' ? 'Đã xử lý' : 'Lưu ý') + '</span></td></tr>').join('') + '</tbody></table></section></div>';
      if (r && !r.error) {
        const f = r.full, k = C.capital / 1e6;
        U.lineChart(U.$('#btEq'), { x: f.dates, series: [{ name: 'Chiến lược', data: f.eq.map((v) => v / 1e6) }, { name: 'Mua & nắm giữ', data: f.bh.map((v) => v / 1e6) }, ].concat(r.bench.every(E.isNum) ? [{ name: 'DEMO-INDEX', data: r.bench.map((b) => (b / r.bench[0]) * k), color: 'var(--muted)', dash: 1 }] : []), yFmt: (v) => fmt(v, 0), xFmt: E.dmy });
        let pk = -Infinity; const dd = f.eq.map((v) => { pk = Math.max(pk, v); return (v / pk - 1) * 100; });
        U.lineChart(U.$('#btDd'), { x: f.dates, series: [{ name: 'Drawdown %', data: dd, color: 'var(--down)' }], yFmt: (v) => fmt(v, 0) + '%', xFmt: E.dmy });
      }
      U.$('#btT').addEventListener('change', (e) => { st.t = e.target.value; st.res = null; NFT.app.render(); });
      U.$('#btS').addEventListener('change', (e) => { st.type = e.target.value; st.params = Object.assign({}, BT.STRATS[st.type].params); st.res = null; NFT.app.render(); });
      U.$('#btRun').addEventListener('click', () => {
        Object.keys(st.params).forEach((k) => { const v = U.val('bp_' + k); if (E.isNum(v)) st.params[k] = v; });
        C.start = U.$('#bcStart').value || C.start; C.end = U.$('#bcEnd').value || C.end;
        [['bcCap', 'capital'], ['bcFb', 'feeBuy', 1], ['bcFs', 'feeSell', 1], ['bcTax', 'taxSell', 1], ['bcSlip', 'slip', 1], ['bcSize', 'size', 1], ['bcHold', 'minHold'], ['bcRf', 'rf', 1]].forEach(([id, k, p]) => { const v = U.val(id, p); if (E.isNum(v) && v >= 0) C[k] = v; });
        C.size = Math.min(1, Math.max(0.01, C.size));
        const sp = U.val('bcSplit', 1); if (sp > 0.2 && sp < 0.95) st.split = sp;
        const tr = U.val('bcTrain'), te = U.val('bcTest'); if (tr >= 60) st.train = Math.round(tr); if (te >= 20) st.test = Math.round(te);
        st.res = run(); S.addLog('Backtest', st.t + ' · ' + BT.STRATS[st.type].name); NFT.app.render();
      });
    },
  };
})(typeof window !== 'undefined' ? window : globalThis);
