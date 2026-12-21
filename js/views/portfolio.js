/* View: Danh mục đầu tư — giao dịch, vị thế, hiệu suất (TWR/MWR), rủi ro (VaR/ES, stress, đóng góp rủi ro, nhìn xuyên quỹ), phân bổ tối ưu */
(function (G) {
  'use strict';
  const NFT = G.NFT, U = NFT.ui, E = NFT.engine, S = NFT.store, D = NFT.demo, PF = E.pfolio;
  const esc = U.esc, fmt = E.fmt, pct = E.pct;
  let tab = 'pf', curId = null;
  const opt = { sel: ['DCA', 'DMT', 'DEB', 'DNA', 'DEMOETF24', 'DEMO-BOND'], cap: 0.4, rf: 0.04, look: 504, muOverride: {}, res: null };
  const stress = { sector: 'Bất động sản', shock: -0.25, rate: 0.02, bondDur: 2.5 };
  const attr = { win: 'all', proxy: 'bench' };

  function load() {
    let list = S.LS.get('pf', null);
    if (!list) { list = [JSON.parse(JSON.stringify(D.samplePortfolio))]; S.LS.set('pf', list); }
    return list;
  }
  const save = (list) => S.LS.set('pf', list);
  const sectorOf = (t) => { const u = D.UNIVERSE.find((x) => x.ticker === t), c = S.company(t); return c ? c.sector : u ? u.sector : (D.etfs.some((e) => e.code === t) || D.funds.some((f) => f.code === t)) ? 'Quỹ/ETF' : 'Chưa phân loại'; };
  const money = (v) => (E.isNum(v) ? fmt(v / 1e6, 1) : 'N/A');
  const tbl = (head, rows, right) => '<div class="scroll"><table class="tbl"><thead><tr>' + head.map((h, i) => '<th' + (i >= (right || 1) ? ' class="r"' : '') + '>' + esc(h) + '</th>').join('') + '</tr></thead><tbody>' + rows.join('') + '</tbody></table></div>';
  const td = (v, r) => '<td' + (r ? ' class="r"' : '') + '>' + v + '</td>';

  function scatter(el, pts, line, marks) {
    const draw = () => {
      const W = el.clientWidth, H = el.clientHeight; if (!W) return;
      const all = pts.concat(line).concat(marks), xs = all.map((p) => p.vol), ys = all.map((p) => p.ret);
      const x0 = Math.min(...xs) * 0.9, x1 = Math.max(...xs) * 1.05, y0 = Math.min(...ys) - 0.01, y1 = Math.max(...ys) + 0.01;
      const X = (v) => 50 + ((W - 70) * (v - x0)) / (x1 - x0), Y = (v) => 10 + (H - 40) * (1 - (v - y0) / (y1 - y0));
      let g = '';
      for (let k = 0; k <= 4; k++) { const yv = y0 + ((y1 - y0) * k) / 4, xv = x0 + ((x1 - x0) * k) / 4; g += '<line class="grid" x1="50" x2="' + (W - 20) + '" y1="' + Y(yv) + '" y2="' + Y(yv) + '"/><text class="ax" x="44" y="' + (Y(yv) + 4) + '" text-anchor="end">' + pct(yv, 0) + '</text><text class="ax" x="' + X(xv) + '" y="' + (H - 12) + '" text-anchor="middle">' + pct(xv, 0) + '</text>'; }
      g += pts.map((p) => '<circle cx="' + X(p.vol) + '" cy="' + Y(p.ret) + '" r="3" fill="var(--s1)" opacity=".45"><title>' + esc(p.name + ': σ ' + pct(p.vol, 1) + ', E(R) ' + pct(p.ret, 1)) + '</title></circle>').join('');
      g += '<path fill="none" stroke="var(--s3)" stroke-width="2" d="' + line.map((p, i) => (i ? 'L' : 'M') + X(p.vol) + ' ' + Y(p.ret)).join('') + '"/>';
      g += marks.map((p) => '<circle cx="' + X(p.vol) + '" cy="' + Y(p.ret) + '" r="6" fill="var(--s2)" stroke="var(--surf)" stroke-width="2"><title>' + esc(p.name) + '</title></circle><text class="ax" x="' + (X(p.vol) + 9) + '" y="' + (Y(p.ret) + 4) + '" paint-order="stroke" stroke="var(--surf)" stroke-width="4" stroke-linejoin="round" style="font-weight:600">' + esc(p.name) + '</text>').join('');
      g += '<text class="ax" x="' + (W - 20) + '" y="' + (H - 1) + '" text-anchor="end">Độ biến động năm →</text>';
      el.innerHTML = '<svg width="' + W + '" height="' + H + '" role="img" aria-label="Đường biên hiệu quả">' + g + '</svg>';
    };
    if (el._ro) el._ro.disconnect(); el._ro = new ResizeObserver(draw); el._ro.observe(el); draw();
  }

  NFT.views.portfolio = {
    title: 'Danh mục đầu tư',
    render(main, ctx) {
      if (['pf', 'perf', 'attr', 'risk', 'opt'].includes(ctx.sub)) tab = ctx.sub;
      const list = load();
      if (!curId || !list.find((p) => p.id === curId)) curId = list[0].id;
      const P = list.find((p) => p.id === curId);
      const R = PF.process(P.txs, S.getBars, D.DATES);
      const inst = S.instruments();
      const tabs = [['pf', 'Danh mục & giao dịch'], ['perf', 'Hiệu suất'], ['attr', 'Phân tích đóng góp'], ['risk', 'Quản trị rủi ro'], ['opt', 'Phân bổ tối ưu']];
      let body = '';
      const last = R.series[R.series.length - 1];
      if (tab === 'pf') {
        body = '<div class="grid"><section class="card c12"><div class="kpis">' + [['Giá trị tài sản ròng (triệu)', money(R.nav)], ['Tiền mặt (triệu)', money(R.cash)], ['Tổng lãi/lỗ (triệu)', '<span class="' + (R.totalPnl >= 0 ? 'up' : 'down') + '">' + money(R.totalPnl) + '</span>'], ['Nạp / rút (triệu)', money(R.deposits) + ' / ' + money(R.withdrawals)], ['Phí / thuế (triệu)', money(R.fees) + ' / ' + money(R.taxes)], ['Ngày định giá', last ? E.dmy(last.d) : 'N/A']].map(([l, v]) => '<div class="kpi"><span>' + l + '</span><b>' + v + '</b></div>').join('') + '</div>' + (R.errors.length ? '<div class="callout"><b>Giao dịch bị bỏ qua:</b><ul class="warns">' + R.errors.map((e) => '<li>' + esc(e) + '</li>').join('') + '</ul></div>' : '') + '</section>' +
          '<section class="card c12"><h3>Vị thế nắm giữ <small>giá vốn bình quân gia quyền (gồm phí mua) · triệu đồng</small></h3>' + tbl(['Mã', 'Ngành', 'Số lượng', 'Giá vốn BQ', 'Giá hiện tại', 'Giá trị thị trường', 'Tỷ trọng', 'Lãi/lỗ chưa thực hiện', 'Lãi/lỗ đã thực hiện', 'Cổ tức', 'Tổng lãi/lỗ'], R.holdings.filter((h) => h.qty > 0 || h.realized || h.div).map((h) => '<tr>' + td('<b>' + esc(h.ticker) + '</b>') + td(esc(sectorOf(h.ticker))) + td(fmt(h.qty, 0), 1) + td(E.isNum(h.avg) ? fmt(h.avg, 0) : '—', 1) + td(E.isNum(h.price) ? fmt(h.price, 0) : 'N/A', 1) + td(money(h.mv), 1) + td(E.isNum(h.weight) ? pct(h.weight, 1) : '—', 1) + td('<span class="' + (h.unreal >= 0 ? 'up' : 'down') + '">' + money(h.unreal) + '</span>', 1) + td(money(h.realized), 1) + td(money(h.div), 1) + td('<b>' + money(h.pnl) + '</b>', 1) + '</tr>'), 2) + '<p class="tiny">Đối chiếu: tổng lãi/lỗ các mã ' + money(R.totalPnl - R.otherPnl) + ' + phí khác ' + money(R.otherPnl) + ' = tổng lãi/lỗ danh mục ' + money(R.totalPnl) + ' (= NAV − nạp + rút). Cổ tức tiền ghi theo số tiền thực nhận (sau thuế).</p></section>' +
          '<section class="card c5"><h3>Thêm giao dịch</h3><div class="form" style="grid-template-columns:1fr 1fr"><label class="fld"><span>Ngày</span><input type="date" id="txD" value="' + esc(last ? last.d : D.GENERATED) + '"></label><label class="fld"><span>Loại</span><select id="txT">' + Object.entries(PF.TYPES).map(([k, l]) => '<option value="' + k + '">' + esc(l) + '</option>').join('') + '</select></label><label class="fld" style="grid-column:1/-1"><span>Mã (cổ phiếu, ETF, chứng chỉ quỹ)</span><select id="txK">' + inst.map((x) => '<option value="' + esc(x.t) + '">' + esc(x.label) + '</option>').join('') + '</select></label>' + U.field('txQ', 'Số lượng', 100) + U.field('txP', 'Giá (đồng)', '') + U.field('txF', 'Phí (đồng)', '', { tip: 'Để trống = 0,15% giá trị' }) + U.field('txX', 'Thuế bán (đồng)', '', { tip: 'Để trống = 0,1% giá trị lệnh bán' }) + U.field('txA', 'Số tiền (nạp/rút/cổ tức/phí)', '') + U.field('txR', 'Tỷ lệ (cổ tức cổ phiếu/chia tách)', '', { tip: 'VD 0,1 = 10%' }) + '</div><div class="btns"><button class="btn" id="txPx">Lấy giá đóng cửa ngày này</button><button class="btn pri" id="txAdd">Thêm giao dịch</button></div><p class="tiny">Không hỗ trợ ký quỹ và bán khống: lệnh vượt tiền mặt/số lượng sẽ bị bỏ qua và báo lỗi. Không kết nối giao dịch thật.</p></section>' +
          '<section class="card c7"><h3>Nhật ký giao dịch <small>' + P.txs.length + ' giao dịch</small></h3><div class="scroll" style="max-height:420px">' + tbl(['Ngày', 'Loại', 'Mã', 'SL', 'Giá', 'Phí', 'Thuế', 'Số tiền', ''], P.txs.map((x, i) => [x, i]).sort((a, b) => (a[0].date < b[0].date ? 1 : -1)).map(([x, i]) => '<tr>' + td(E.dmy(x.date)) + td(esc(PF.TYPES[x.type] || x.type)) + td(esc(x.ticker || '')) + td(x.qty ? fmt(x.qty, 0) : (x.ratio ? pct(x.ratio, 1) : ''), 1) + td(x.price ? fmt(x.price, 0) : '', 1) + td(x.fee ? fmt(x.fee, 0) : '', 1) + td(x.tax ? fmt(x.tax, 0) : '', 1) + td(x.amount ? fmt(x.amount, 0) : '', 1) + td('<button class="btn" data-dtx="' + i + '" aria-label="Xóa giao dịch">✕</button>') + '</tr>'), 3) + '</div><div class="btns"><button class="btn" id="pfExp">Xuất CSV</button><label class="btn" style="cursor:pointer">Nhập CSV<input type="file" id="pfImp" accept=".csv" hidden></label></div><p class="tiny">CSV: date,type,ticker,qty,price,fee,tax,amount,ratio (type: DEPOSIT, WITHDRAW, BUY, SELL, DIV, STOCKDIV, FEE).</p></section></div>';
      } else if (tab === 'perf') {
        const navIdx = [], dts = [];
        let v = 100;
        R.series.forEach((s) => { if (E.isNum(s.r)) v *= 1 + s.r; if (s.nav > 0) { navIdx.push(v); dts.push(s.d); } });
        const bench = dts.map((d) => D.INDEX.find((x) => x.d === d).c);
        const st = E.performance.seriesStatsResult(dts, navIdx, bench, 0.04, 252, P.name);
        const I = st.valid ? st.intermediates : null;
        const twrR = E.result({ name: 'TWR — lợi suất theo thời gian', unit: '%', value: R.twr, formula: 'TWR = Π(1 + rₜ) − 1; rₜ = (NAVₜ − Dòng tiền ngoàiₜ) / NAVₜ₋₁ − 1', steps: ['Số ngày: ' + R.series.length, 'TWR = ' + pct(R.twr, 2), 'Năm hóa = (1 + TWR)^(1/' + fmt(R.years, 2) + ') − 1 = ' + pct(R.twrAnn, 2)], warnings: ['TWR loại bỏ ảnh hưởng của thời điểm nạp/rút tiền — đo kỹ năng quản lý danh mục.'] });
        body = '<div class="grid"><section class="card c12"><div class="kpis">' + [['TWR', U.num(twrR)], ['TWR năm hóa', pct(R.twrAnn, 2)], ['MWR (XIRR)', R.mwr && R.mwr.valid ? U.num(R.mwr) : 'N/A'], ['DEMO-INDEX cùng kỳ', I && I.bench ? pct(I.bench.total, 2) : 'N/A'], ['Alpha Jensen (năm)', I && I.bench ? pct(I.bench.alpha, 2) : 'N/A'], ['Beta', I && I.bench ? fmt(I.bench.beta, 2) : 'N/A'], ['Sharpe', I ? fmt(I.sharpe, 2) : 'N/A'], ['Sortino', I ? fmt(I.sortino, 2) : 'N/A'], ['Maximum Drawdown', I ? pct(I.mdd.mdd, 1) : 'N/A'], ['Tracking Error', I && I.bench ? pct(I.bench.te, 1) : 'N/A'], ['Information Ratio', I && I.bench ? fmt(I.bench.ir, 2) : 'N/A']].map(([l, v]) => '<div class="kpi"><span>' + l + '</span>' + (String(v).startsWith('<') ? v : '<b>' + v + '</b>') + '</div>').join('') + '</div>' +
          '<div class="callout info">TWR ' + pct(R.twr, 1) + ' vs MWR ' + (R.mwr && R.mwr.valid ? pct(R.mwr.value, 1) + '/năm' : 'N/A') + ': TWR đo hiệu quả của danh mục (không phụ thuộc thời điểm nạp/rút); MWR (XIRR) đo lợi suất thực tế của nhà đầu tư theo đúng dòng tiền đã nạp/rút. Chênh lệch lớn nghĩa là thời điểm nạp/rút tiền đã ảnh hưởng đáng kể đến kết quả của nhà đầu tư.</div></section>' +
          '<section class="card c8"><h3>Giá trị danh mục (TWR, gốc 100) so với DEMO-INDEX</h3><div class="fig" id="pfFig"></div>' + U.legend([{ name: 'Danh mục (TWR)' }, { name: 'DEMO-INDEX', color: 'var(--muted)' }]) + '</section>' +
          '<section class="card c4"><h3>Đóng góp vào lãi/lỗ <small>triệu đồng</small></h3>' + U.bars(R.holdings.map((h) => h.ticker), R.holdings.map((h) => h.pnl / 1e6), (x) => fmt(x, 1)) + '<p class="tiny">Đóng góp = lãi/lỗ chưa thực hiện + đã thực hiện + cổ tức của từng mã. Phân tách theo phân bổ/lựa chọn (Brinson): xem tab <button class="btn" data-pt="attr">Phân tích đóng góp</button>.</p></section>' +
          '<section class="card c12"><h3>NAV và dòng tiền <small>triệu đồng</small></h3><div class="fig sm" id="navFig"></div></section></div>';
        main._post = () => { U.lineChart(U.$('#pfFig'), { x: dts, series: [{ name: 'Danh mục (TWR)', data: navIdx }, { name: 'DEMO-INDEX', data: bench.map((b) => (b / bench[0]) * 100), color: 'var(--muted)', dash: 1 }], yFmt: (x) => fmt(x, 0), xFmt: E.dmy }); U.lineChart(U.$('#navFig'), { x: R.series.map((s) => s.d), series: [{ name: 'NAV', data: R.series.map((s) => s.nav / 1e6) }, { name: 'Tiền mặt', data: R.series.map((s) => s.cash / 1e6), color: 'var(--s4)' }], yFmt: (x) => fmt(x, 0), xFmt: E.dmy }); };
      } else if (tab === 'attr') {
        const A = E.attribution, RP = PF.process(P.txs, S.getBars, D.DATES, { positions: true }), ser = RP.series;
        const to = ser.length ? ser[ser.length - 1].d : null, from = attr.win === '1y' && ser.length > 253 ? ser[ser.length - 253].d : null;
        const members = D.UNIVERSE.map((u) => u.ticker), segOf = (t) => sectorOf(t);
        const per = A.periodsFromSeries(ser, PF.priceBook(S.getBars), segOf, members, { 'Quỹ/ETF': attr.proxy === 'bench' ? 'bench' : 0, 'Chưa phân loại': attr.proxy === 'bench' ? 'bench' : 0 }, from, to);
        const res = A.brinson(per, { bench: 'DEMO-INDEX (bình quân đều 24 mã DEMO, theo ngành)', grouping: 'ngành (Quỹ/ETF, Tiền mặt là nhóm riêng)', from: per.length ? per[0].date : null, to, assumptions: ['Nhóm Quỹ/ETF và Chưa phân loại không có trong benchmark: lợi suất tham chiếu = ' + (attr.proxy === 'bench' ? 'lợi suất DEMO-INDEX cùng ngày' : '0%') + '.'] });
        const tw = A.twrWindow(RP.series, from || (per.length ? ser[ser.indexOf(ser.find((x) => x.d === per[0].date)) - 1].d : null), to);
        const setup = '<section class="card c12"><h3>Thiết lập <small>benchmark: DEMO-INDEX — bình quân đều 24 mã, tái cân bằng hằng ngày (dữ liệu DEMO)</small></h3><div class="form"><label class="fld"><span>Kỳ phân tích</span><select id="atWin"><option value="all"' + (attr.win === 'all' ? ' selected' : '') + '>Toàn bộ lịch sử</option><option value="1y"' + (attr.win === '1y' ? ' selected' : '') + '>252 phiên gần nhất</option></select></label><label class="fld"><span title="Lợi suất tham chiếu cho nhóm không có trong benchmark (Quỹ/ETF, chưa phân loại)">Tham chiếu nhóm Quỹ/ETF</span><select id="atProxy"><option value="bench"' + (attr.proxy === 'bench' ? ' selected' : '') + '>= DEMO-INDEX</option><option value="zero"' + (attr.proxy === 'zero' ? ' selected' : '') + '>0%</option></select></label></div></section>';
        if (!res.valid) body = '<div class="grid">' + setup + '<section class="card c12"><div class="callout">' + esc(res.warnings.join(' ')) + '</div></section></div>';
        else {
          const I = res.intermediates, T = I.total;
          const mk = (n, v, f) => E.result({ name: n, unit: '%', value: v, formula: f, steps: res.steps.slice(0, 7), method: res.method });
          const resid = tw.valid ? E.result({ name: 'Chênh lệch TWR − lợi suất nắm giữ', unit: '%', value: tw.value - I.cumP, formula: 'TWR − Rp(nắm giữ)', steps: ['TWR = ' + pct(tw.value, 3), 'Rp nắm giữ (giá, trọng số đầu ngày) = ' + pct(I.cumP, 3), 'Chênh lệch = ' + pct(tw.value - I.cumP, 3)], warnings: ['Đến từ: giao dịch trong ngày (mua/bán ở giá khác giá đóng cửa), phí, thuế, cổ tức tiền và mã thiếu giá. Không thuộc phân tích Brinson.'] }) : E.fail({ name: 'Chênh lệch TWR' }, 'Không tính được TWR.');
          body = '<div class="grid">' + setup +
            '<section class="card c12"><div class="kpis">' + [['Lợi suất nắm giữ danh mục', U.num(mk('Lợi suất nắm giữ danh mục', I.cumP, 'Rp = Π(1 + Σ wp·rp) − 1'))], ['Lợi suất benchmark', U.num(mk('Lợi suất benchmark DEMO-INDEX', I.cumB, 'Rb = Π(1 + Σ wb·rb) − 1'))], ['Vượt trội (Rp − Rb)', U.num(res)], ['Hiệu ứng phân bổ', U.num(mk('Hiệu ứng phân bổ', T.alloc, 'Σ (wp − wb)(rb − Rb), nối Cariño'))], ['Hiệu ứng lựa chọn', U.num(mk('Hiệu ứng lựa chọn', T.sel, 'Σ wb(rp − rb), nối Cariño'))], ['Hiệu ứng tương tác', U.num(mk('Hiệu ứng tương tác', T.inter, 'Σ (wp − wb)(rp − rb), nối Cariño'))], ['TWR cùng kỳ', U.num(tw)], ['TWR − lợi suất nắm giữ', U.num(resid)]].map(([l, v]) => '<div class="kpi"><span>' + l + '</span>' + v + '</div>').join('') + '</div><p class="tiny">Kiểm tra cộng dồn: Phân bổ + Lựa chọn + Tương tác − (Rp − Rb) = ' + fmt(Math.abs(I.check) < 1e-12 ? 0 : I.check * 100, 8) + ' điểm % · ' + I.periods + ' ngày · ' + E.dmy(per[0].date) + ' → ' + E.dmy(to) + '. Dữ liệu DEMO.</p></section>' +
            '<section class="card c12"><h3>Đóng góp theo nhóm <small>điểm % của lợi nhuận vượt trội</small></h3>' + tbl(['Nhóm', 'Tỷ trọng BQ danh mục', 'Tỷ trọng BQ benchmark', 'Phân bổ', 'Lựa chọn', 'Tương tác', 'Tổng'], I.segs.map((a) => '<tr>' + td(esc(a.seg)) + td(pct(a.wpAvg, 1), 1) + td(pct(a.wbAvg, 1), 1) + td(pct(a.alloc, 2), 1) + td(pct(a.sel, 2), 1) + td(pct(a.inter, 2), 1) + td(U.num(a.res), 1) + '</tr>').concat(['<tr class="sub">' + td('<b>Tổng</b>') + td('100%', 1) + td('100%', 1) + td(pct(T.alloc, 2), 1) + td(pct(T.sel, 2), 1) + td(pct(T.inter, 2), 1) + td('<b>' + pct(T.alloc + T.sel + T.inter, 2) + '</b>', 1) + '</tr>'])) + '</section>' +
            '<section class="card c6"><h3>Tổng đóng góp theo nhóm</h3>' + U.bars(I.segs.map((a) => a.seg), I.segs.map((a) => a.total * 100), (x) => fmt(x, 2) + '%') + '</section><section class="card c6"><h3>Cách đọc</h3>' +
            '<div class="callout info">Phân bổ dương: danh mục tỷ trọng cao hơn benchmark ở nhóm có lợi suất cao hơn toàn thị trường (hoặc thấp hơn ở nhóm yếu). Lựa chọn dương: trong cùng nhóm, các mã được chọn tăng tốt hơn bình quân nhóm của benchmark.</div></section>' +
            '<section class="card c12">' + U.learn('<p><b>Brinson-Fachler</b> tách lợi nhuận vượt trội so với benchmark thành 3 phần cho mỗi nhóm s: <b>Phân bổ</b> A = (wp − wb)(rb − Rb) — quyết định tỷ trọng ngành; <b>Lựa chọn</b> S = wb(rp − rb) — chọn cổ phiếu trong ngành; <b>Tương tác</b> I = (wp − wb)(rp − rb). Mỗi ngày Σ(A + S + I) = Rp − Rb. Vì lợi suất ghép lãi theo thời gian, cộng các ngày lại không còn khớp; hệ số <b>Cariño</b> kₜ = [ln(1+Rpₜ) − ln(1+Rbₜ)]/(Rpₜ − Rbₜ), chia cho K của cả kỳ, giúp tổng khớp tuyệt đối.</p><p>Lợi suất nắm giữ dùng trọng số đầu ngày và giá đóng cửa nên khác TWR một phần (giao dịch trong ngày, phí, thuế, cổ tức). Phần chênh lệch được hiển thị riêng, không bị "nhét" vào các hiệu ứng.</p>') + '<p class="tiny">Hạn chế: phân nhóm theo ngành của DEMO; benchmark bình quân đều (không theo vốn hóa); quỹ/ETF không được nhìn xuyên trong attribution (đã có nhìn xuyên ở tab Quản trị rủi ro). Kết quả giải thích quá khứ, không phải dự báo hay khuyến nghị.</p></section></div>';
        }
      } else if (tab === 'risk') {
        const held = R.holdings.filter((h) => h.qty > 0 && E.isNum(h.mv));
        if (!held.length) body = '<div class="card"><p>Danh mục chưa có vị thế.</p></div>';
        else {
          const dts = D.DATES.slice(-253), tick = held.map((h) => h.ticker), w = held.map((h) => h.mv / R.nav), Rm = PF.returnsMatrix(tick, S.getBars, dts), idxR = dts.slice(1).map((d, i) => D.INDEX[D.DATES.indexOf(d)].c / D.INDEX[D.DATES.indexOf(dts[i])].c - 1);
          const K = PF.risk(w, Rm, idxR, R.nav);
          const lt = PF.lookThrough(held.map((h, i) => ({ ticker: h.ticker, weight: w[i] })), (t) => D.fundHoldings[t] || null);
          const secW = {}; held.forEach((h, i) => (secW[sectorOf(h.ticker)] = (secW[sectorOf(h.ticker)] || 0) + w[i])); secW['Tiền mặt'] = R.cash / R.nav;
          const secLT = {}; lt.forEach((x) => { const s2 = /^Tài sản khác/.test(x.ticker) ? 'Khác trong quỹ (trái phiếu, tiền…)' : sectorOf(x.ticker); secLT[s2] = (secLT[s2] || 0) + x.weight; }); secLT['Tiền mặt'] = R.cash / R.nav;
          const shocks = [['Thị trường −10%', K.betas.map((b) => b * -0.1)], ['Thị trường −20%', K.betas.map((b) => b * -0.2)], ['Thị trường −30%', K.betas.map((b) => b * -0.3)], ['Ngành ' + stress.sector + ' ' + pct(stress.shock, 0) + ' (nhìn xuyên quỹ)', null], ['Lãi suất +' + pct(stress.rate, 0) + ' (quỹ trái phiếu, duration ' + fmt(stress.bondDur, 1) + ')', tick.map((t) => (t === 'DEMO-BOND' ? -stress.bondDur * stress.rate : 0))]];
          const ltSector = lt.filter((x) => sectorOf(x.ticker) === stress.sector).reduce((s, x) => s + x.weight, 0);
          const stressRows = shocks.map(([n, r]) => { const loss = r ? r.reduce((s, x, i) => s + x * w[i], 0) : ltSector * stress.shock; return '<tr>' + td(esc(n)) + td(pct(loss, 2), 1) + td(money(loss * R.nav), 1) + '</tr>'; }).concat(['<tr>' + td('Lịch sử: 20 phiên xấu nhất trong 1 năm (tỷ trọng hiện tại)') + td(pct(K.worst20.r, 2), 1) + td(money(K.worst20.r * R.nav), 1) + '</tr>']);
          const vr = (name, v, f) => E.result({ name, value: v, unit: '%', formula: f, steps: [name + ' = ' + pct(v, 3) + ' NAV = ' + fmt((v * R.nav) / 1e6, 1) + ' triệu đồng'], warnings: ['Dựa trên ' + K.n + ' lợi suất ngày gần nhất với tỷ trọng hiện tại (giả định tỷ trọng không đổi). Không phải mức lỗ tối đa.'] });
          body = '<div class="grid"><section class="card c12"><div class="kpis">' + [['Độ biến động năm', pct(K.portVol, 1)], ['Beta danh mục (tỷ trọng NAV)', E.isNum(K.portBeta) ? fmt(K.portBeta, 2) : 'N/A'], ['HHI / số mã hiệu dụng', fmt(K.hhi, 3) + ' / ' + fmt(K.effN, 1)], ['Tỷ trọng 5 mã lớn nhất', pct(w.slice().sort((a, b) => b - a).slice(0, 5).reduce((a, b) => a + b, 0), 1)], ['VaR 95% 1 ngày (lịch sử)', U.num(vr('VaR 95% lịch sử', K.var95, 'Phân vị 5% của lợi suất ngày'), pct(K.var95, 2))], ['ES 95% 1 ngày', U.num(vr('Expected Shortfall 95%', K.es95, 'Trung bình các ngày lỗ vượt VaR 95%'), pct(K.es95, 2))]].map(([l, v]) => '<div class="kpi"><span>' + l + '</span>' + (String(v).startsWith('<') ? v : '<b>' + v + '</b>') + '</div>').join('') + '</div></section>' +
            '<section class="card c6"><h3>VaR và Expected Shortfall</h3>' + tbl(['Chỉ tiêu', '% NAV', 'Triệu đồng'], [['VaR 95% lịch sử, 1 ngày', K.var95], ['VaR 99% lịch sử, 1 ngày', K.var99], ['ES 95% lịch sử, 1 ngày', K.es95], ['ES 99% lịch sử, 1 ngày', K.es99], ['VaR 95% tham số (chuẩn), 1 ngày', K.pv95], ['VaR 99% tham số (chuẩn), 1 ngày', K.pv99], ['VaR 95% lịch sử, 10 ngày (× √10)', K.var95 * Math.sqrt(10)]].map(([l, v]) => '<tr>' + td(l) + td(pct(v, 2), 1) + td(money(v * R.nav), 1) + '</tr>')) + '<p class="tiny">Lịch sử: ' + K.n + ' ngày gần nhất. Quy đổi 10 ngày bằng √10 giả định lợi suất độc lập, cùng phân phối. VaR không phải mức lỗ tối đa; ES đo mức lỗ trung bình khi vượt VaR.</p></section>' +
            '<section class="card c6"><h3>Stress test</h3><div class="form" style="margin-bottom:8px"><label class="fld"><span>Ngành chịu cú sốc</span><select id="stSec">' + D.SECTORS.map((s2) => '<option' + (s2 === stress.sector ? ' selected' : '') + '>' + esc(s2) + '</option>').join('') + '</select></label>' + U.field('stShock', 'Mức sốc ngành', stress.shock * 100, { suffix: '%' }) + U.field('stRate', 'Lãi suất tăng', stress.rate * 100, { suffix: '%' }) + U.field('stDur', 'Duration quỹ trái phiếu', stress.bondDur, { tip: 'GIẢ ĐỊNH: cần lấy từ báo cáo quỹ' }) + '</div>' + tbl(['Kịch bản', 'Tác động % NAV', 'Triệu đồng'], stressRows) + '<p class="tiny">Kịch bản thị trường: mỗi tài sản thay đổi = beta × cú sốc chỉ số (beta hồi quy 1 năm với DEMO-INDEX). Kịch bản ngành tính trên tỷ trọng sau khi nhìn xuyên ETF/quỹ.</p></section>' +
            '<section class="card c6"><h3>Đóng góp rủi ro</h3>' + tbl(['Mã', 'Tỷ trọng', 'Độ biến động năm', 'Beta', 'Đóng góp rủi ro'], held.map((h, i) => '<tr>' + td(esc(h.ticker)) + td(pct(w[i], 1), 1) + td(pct(K.vols[i], 1), 1) + td(E.isNum(K.betas[i]) ? fmt(K.betas[i], 2) : 'N/A', 1) + td(pct(K.rcPct[i], 1), 1) + '</tr>')) + '<p class="tiny">Đóng góp rủi ro = wᵢ(Σw)ᵢ/σₚ; tổng các đóng góp = độ lệch chuẩn danh mục. Tiền mặt có rủi ro bằng 0.</p></section>' +
            '<section class="card c6"><h3>Ma trận tương quan <small>lợi suất ngày, 1 năm</small></h3><div class="scroll"><table class="tbl heat"><thead><tr><th></th>' + tick.map((t) => '<th>' + esc(t) + '</th>').join('') + '</tr></thead><tbody>' + K.corr.map((r, i) => '<tr><th style="text-align:left">' + esc(tick[i]) + '</th>' + r.map((c) => '<td style="' + U.heat(c, 1) + '">' + fmt(c, 2) + '</td>').join('') + '</tr>').join('') + '</tbody></table></div></section>' +
            '<section class="card c6"><h3>Phân bổ theo ngành</h3><h4>Trực tiếp</h4>' + U.bars(Object.keys(secW), Object.values(secW), (x) => pct(x, 1)) + '<h4>Sau khi nhìn xuyên ETF/quỹ</h4>' + U.bars(Object.keys(secLT), Object.values(secLT), (x) => pct(x, 1)) + '</section>' +
            '<section class="card c6"><h3>Nhìn xuyên ETF/quỹ: 10 vị thế lớn nhất</h3>' + tbl(['Tài sản cơ sở', 'Tỷ trọng NAV', 'Nắm giữ qua'], lt.slice(0, 10).map((x) => '<tr>' + td(esc(x.ticker)) + td(pct(x.weight, 2), 1) + td(esc(x.via)) + '</tr>')) + '<p class="tiny">Danh mục nắm giữ của quỹ/ETF là DEMO. Một mã có thể nắm qua nhiều kênh — đây là phần trùng lặp tài sản cơ sở.</p></section></div>';
        }
      } else {
        const sel = opt.sel.filter((t) => S.getBars(t));
        let res = '';
        if (sel.length >= 2) {
          const dts = D.DATES.slice(-(opt.look + 1)), Rm = PF.returnsMatrix(sel, S.getBars, dts), Sd = PF.covMat(Rm), Sa = Sd.map((r) => r.map((x) => x * 252));
          const muH = Rm.map((r) => E.mean(r) * 252), mu = sel.map((t, i) => (E.isNum(opt.muOverride[t]) ? opt.muOverride[t] : muH[i]));
          const O = PF.optimize(mu, Sa, opt.rf, opt.cap, sel);
          const r2 = E.rng(11), cloud = Array.from({ length: 600 }, () => { const g = sel.map(() => -Math.log(r2())), s2 = g.reduce((a, b) => a + b, 0), w = g.map((x) => x / s2); return { name: 'Ngẫu nhiên', vol: Math.sqrt(w.reduce((a, x, i) => a + x * Sa[i].reduce((b, y, j) => b + y * w[j], 0), 0)), ret: w.reduce((a, x, i) => a + x * mu[i], 0) }; });
          const ports = [['Minimum Variance', O.minVar], ['Max Sharpe', O.maxSharpe], ['Risk Parity', O.riskParity], ['Tỷ trọng bằng nhau', O.equal]];
          opt.res = { sel, ports };
          res = '<section class="card c7"><h3>Đường biên hiệu quả <small>long-only, tối đa ' + pct(opt.cap, 0) + '/tài sản</small></h3><div class="fig" id="efFig"></div><p class="tiny">Chấm xanh nhạt: 600 danh mục ngẫu nhiên; đường xanh ngọc: đường biên (tối đa q·E(R) − σ² theo nhiều mức q); chấm cam: các danh mục tối ưu.</p></section>' +
            '<section class="card c5"><h3>Danh mục tối ưu</h3>' + tbl(['Tài sản'].concat(ports.map((p) => ({ 'Minimum Variance': 'Min Var', 'Tỷ trọng bằng nhau': 'Bằng nhau' })[p[0]] || p[0])), sel.map((t, i) => '<tr>' + td(esc(t)) + ports.map((p) => td(pct(p[1].w[i], 1), 1)).join('') + '</tr>').concat(['<tr class="sub">' + td('Lợi nhuận kỳ vọng') + ports.map((p) => td(pct(p[1].ret, 1), 1)).join('') + '</tr>', '<tr class="sub">' + td('Độ biến động') + ports.map((p) => td(pct(p[1].vol, 1), 1)).join('') + '</tr>', '<tr class="sub">' + td('Sharpe') + ports.map((p) => td(fmt(p[1].sharpe, 2), 1)).join('') + '</tr>'])) + '<div class="callout">Lợi nhuận kỳ vọng mặc định = trung bình lịch sử năm hóa ' + (opt.look === 252 ? '1' : '2') + ' năm (DEMO) — rất nhạy và không phải dự báo. Hãy nhập giả định của bạn. Kết quả tối ưu từ dữ liệu lịch sử không phải danh mục tối ưu chắc chắn trong tương lai.</div></section>' +
            '<section class="card c12"><h3>Giả định từng tài sản</h3>' + tbl(['Tài sản', 'Lợi nhuận lịch sử (năm)', 'Lợi nhuận kỳ vọng dùng', 'Độ biến động'], sel.map((t, i) => '<tr>' + td(esc(t)) + td(pct(muH[i], 1), 1) + td('<input class="grid-in" type="number" step="0.5" data-mu="' + esc(t) + '" value="' + +(mu[i] * 100).toFixed(2) + '">', 1) + td(pct(Math.sqrt(Sa[i][i]), 1), 1) + '</tr>')) + '</section>';
          main._post = () => scatter(U.$('#efFig'), cloud, O.frontier, ports.map(([n, p]) => ({ name: n, vol: p.vol, ret: p.ret })));
        } else res = '<section class="card c12"><p>Chọn ít nhất 2 tài sản.</p></section>';
        const inst2 = S.instruments();
        body = '<div class="grid"><section class="card c12"><h3>Thiết lập</h3><div class="form">' + U.field('opCap', 'Tỷ trọng tối đa mỗi tài sản', opt.cap * 100, { suffix: '%' }) + U.field('opRf', 'Lãi suất phi rủi ro', opt.rf * 100, { suffix: '%' }) + '<label class="fld"><span>Dữ liệu lịch sử</span><select id="opLook"><option value="252"' + (opt.look === 252 ? ' selected' : '') + '>1 năm</option><option value="504"' + (opt.look === 504 ? ' selected' : '') + '>2 năm</option></select></label></div><details style="margin-top:8px"' + (sel.length < 2 ? ' open' : '') + '><summary><b>Chọn tài sản (' + sel.length + ')</b></summary><div style="display:flex;flex-wrap:wrap;gap:10px;margin-top:6px">' + inst2.map((x) => '<label style="display:inline-flex;gap:5px;align-items:center;font-size:13px"><input type="checkbox" data-as="' + esc(x.t) + '"' + (opt.sel.includes(x.t) ? ' checked' : '') + '>' + esc(x.t) + '</label>').join('') + '</div></details></section>' + res + '</div>';
      }
      main.innerHTML = '<div class="vh"><div><h1>Danh mục đầu tư</h1><p>Danh mục mô phỏng: giao dịch, hiệu suất, rủi ro và phân bổ. Lưu trong trình duyệt này; không kết nối giao dịch thật.</p></div><div class="form" style="grid-template-columns:minmax(0,1fr) auto auto;min-width:min(100%,520px)"><label class="fld"><span>Danh mục</span><select id="pfSel">' + list.map((p) => '<option value="' + esc(p.id) + '"' + (p.id === curId ? ' selected' : '') + '>' + esc(p.name) + '</option>').join('') + '</select></label><button class="btn" id="pfNew" style="align-self:end">+ Danh mục mới</button><button class="btn" id="pfDel" style="align-self:end">Xóa</button></div></div><nav class="tabs">' + tabs.map(([k, l]) => '<button class="' + (k === tab ? 'on' : '') + '" data-pt="' + k + '">' + l + '</button>').join('') + '</nav>' + body;
      if (main._post) { main._post(); main._post = null; }
      const re = () => NFT.app.render();
      U.$$('[data-pt]', main).forEach((b) => b.addEventListener('click', () => { tab = b.dataset.pt; NFT.app.sub = null; re(); }));
      U.$('#pfSel').addEventListener('change', (e) => { curId = e.target.value; re(); });
      U.$('#pfNew').addEventListener('click', () => { const id = 'p' + Date.now(); list.push({ id, name: 'Danh mục ' + (list.length + 1), txs: [] }); save(list); curId = id; tab = 'pf'; re(); });
      U.$('#pfDel').addEventListener('click', () => { if (list.length <= 1) { U.toast('Cần giữ ít nhất một danh mục.', 'bad'); return; } U.modal('Xóa danh mục', '<p>Xóa vĩnh viễn "' + esc(P.name) + '" và ' + P.txs.length + ' giao dịch?</p><div class="btns"><button class="btn pri" id="pfYes">Xóa</button></div>'); U.$('#pfYes').addEventListener('click', () => { list.splice(list.indexOf(P), 1); save(list); curId = null; U.closeModal(); re(); }); });
      if (tab === 'pf') {
        const fill = () => { const t = U.$('#txK').value, d = U.$('#txD').value, p = PF.priceBook(S.getBars)(t, d); if (E.isNum(p)) U.$('#txP').value = p; else U.toast('Không có giá cho ngày này.', 'bad'); };
        U.$('#txPx').addEventListener('click', fill);
        U.$('#txAdd').addEventListener('click', () => {
          const type = U.$('#txT').value, x = { date: U.$('#txD').value, type };
          if (!x.date) { U.toast('Chọn ngày.', 'bad'); return; }
          if (['BUY', 'SELL', 'DIV', 'STOCKDIV'].includes(type)) x.ticker = U.$('#txK').value;
          if (type === 'BUY' || type === 'SELL') { x.qty = U.val('txQ'); x.price = U.val('txP'); if (!(x.qty > 0 && x.price > 0)) { U.toast('Nhập số lượng và giá.', 'bad'); return; } const v = x.qty * x.price; x.fee = E.isNum(U.val('txF')) ? U.val('txF') : Math.round(v * 0.0015); x.tax = type === 'SELL' ? (E.isNum(U.val('txX')) ? U.val('txX') : Math.round(v * 0.001)) : 0; }
          else if (type === 'STOCKDIV') { x.ratio = U.val('txR'); if (!(x.ratio > 0)) { U.toast('Nhập tỷ lệ.', 'bad'); return; } }
          else { x.amount = U.val('txA'); if (!(x.amount > 0)) { U.toast('Nhập số tiền.', 'bad'); return; } }
          P.txs.push(x); save(list); S.addLog('Danh mục', P.name + ': thêm ' + PF.TYPES[type] + (x.ticker ? ' ' + x.ticker : '')); re();
        });
        U.$$('[data-dtx]', main).forEach((b) => b.addEventListener('click', () => { P.txs.splice(+b.dataset.dtx, 1); save(list); re(); }));
        U.$('#pfExp').addEventListener('click', () => { const cols = ['date', 'type', 'ticker', 'qty', 'price', 'fee', 'tax', 'amount', 'ratio']; U.save(P.name.replace(/[^\p{L}\d ._-]/gu, '') + '.csv', [cols.join(',')].concat(P.txs.map((x) => cols.map((c) => (x[c] === undefined || x[c] === null ? '' : x[c])).join(','))).join('\n')); });
        U.$('#pfImp').addEventListener('change', (e) => { const f = e.target.files[0]; if (!f) return; f.text().then((t) => { const { rows } = NFT.data.parseCSV(t), h = rows[0].map((x) => x.toLowerCase()); const add = rows.slice(1).map((r) => { const o = {}; h.forEach((k, i) => { o[k] = /^(qty|price|fee|tax|amount|ratio)$/.test(k) ? (r[i] === '' ? undefined : +r[i]) : r[i]; }); o.type = String(o.type || '').toUpperCase(); o.date = E.iso(o.date); return o; }).filter((o) => o.date && PF.TYPES[o.type]); P.txs.push(...add); save(list); U.toast('Đã nhập ' + add.length + ' giao dịch.', 'ok'); re(); }); });
      }
      if (tab === 'attr') {
        U.$('#atWin').addEventListener('change', (e) => { attr.win = e.target.value; re(); });
        U.$('#atProxy').addEventListener('change', (e) => { attr.proxy = e.target.value; re(); });
      }
      if (tab === 'risk' && U.$('#stSec')) {
        U.$('#stSec').addEventListener('change', (e) => { stress.sector = e.target.value; re(); });
        [['stShock', 'shock', 1], ['stRate', 'rate', 1], ['stDur', 'bondDur', 0]].forEach(([id, k, p]) => U.$('#' + id).addEventListener('change', () => { const v = U.val(id, p); if (E.isNum(v)) stress[k] = v; re(); }));
      }
      if (tab === 'opt') {
        U.$$('[data-as]', main).forEach((el) => el.addEventListener('change', () => { opt.sel = U.$$('[data-as]', main).filter((x) => x.checked).map((x) => x.dataset.as); re(); }));
        U.$$('[data-mu]', main).forEach((el) => el.addEventListener('change', () => { const v = parseFloat(el.value); if (Number.isFinite(v)) opt.muOverride[el.dataset.mu] = v / 100; re(); }));
        U.$('#opCap').addEventListener('change', () => { const v = U.val('opCap', 1); if (v > 0 && v <= 1) opt.cap = v; re(); });
        U.$('#opRf').addEventListener('change', () => { const v = U.val('opRf', 1); if (E.isNum(v)) opt.rf = v; re(); });
        U.$('#opLook').addEventListener('change', (e) => { opt.look = +e.target.value; re(); });
      }
    },
  };
})(typeof window !== 'undefined' ? window : globalThis);
