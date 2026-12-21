/* View: Tổng quan thị trường — chỉ số thật (chưa kết nối), DEMO-INDEX, độ rộng thị trường, bản đồ nhiệt ngành và mã */
(function (G) {
  'use strict';
  const NFT = G.NFT, U = NFT.ui, E = NFT.engine, S = NFT.store, D = NFT.demo;
  const esc = U.esc, T = E.technical;
  NFT.views = NFT.views || {};

  const PERIODS = [['1N', 1], ['1T', 5], ['1Th', 21], ['3Th', 63], ['6Th', 126], ['YTD', 'ytd'], ['1N*', 252]];
  const PLABEL = { '1N': '1 ngày', '1T': '1 tuần', '1Th': '1 tháng', '3Th': '3 tháng', '6Th': '6 tháng', YTD: 'YTD', '1N*': '1 năm' };
  function back(arr, k) {
    const n = arr.length - 1;
    if (k === 'ytd') { const y = arr[n].d.slice(0, 4); const i = arr.findIndex((b) => b.d.slice(0, 4) === y); return i > 0 ? i - 1 : 0; }
    return n - k >= 0 ? n - k : null;
  }
  const ret = (arr, k) => { const i = back(arr, k); return i === null ? null : arr[arr.length - 1].c / arr[i].c - 1; };

  function breadth() {
    const U2 = D.UNIVERSE, n = D.DATES.length - 1;
    let adv = 0, dec = 0, unch = 0, ceil = 0, floor = 0, a20 = 0, a50 = 0, a200 = 0, hi52 = 0, lo52 = 0, vUp = 0, vDn = 0;
    U2.forEach((u) => {
      const c = u.bars.map((b) => b.c), ch = c[n] / c[n - 1] - 1, lim = u.exch === 'HOSE' ? 0.07 : u.exch === 'HNX' ? 0.1 : 0.15;
      if (ch > 0) { adv++; vUp += u.bars[n].v; } else if (ch < 0) { dec++; vDn += u.bars[n].v; } else unch++;
      if (ch >= lim - 0.002) ceil++; if (ch <= -lim + 0.002) floor++;
      const s20 = T.sma(c, 20), s50 = T.sma(c, 50), s200 = T.sma(c, 200);
      if (c[n] > s20[n]) a20++; if (c[n] > s50[n]) a50++; if (c[n] > s200[n]) a200++;
      const w = c.slice(-252);
      if (c[n] >= Math.max(...w)) hi52++; if (c[n] <= Math.min(...w)) lo52++;
    });
    const adl = [0];
    for (let i = 1; i <= n; i++) { let a = 0, d = 0; U2.forEach((u) => { const x = u.bars[i].c - u.bars[i - 1].c; if (x > 0) a++; else if (x < 0) d++; }); adl.push(adl[i - 1] + a - d); }
    return { N: U2.length, adv, dec, unch, ceil, floor, a20, a50, a200, hi52, lo52, vUp, vDn, adl };
  }

  NFT.views.overview = {
    title: 'Tổng quan thị trường',
    render(main, ctx) {
      const idx = D.INDEX, n = idx.length - 1, c = idx.map((x) => x.c);
      const ch1 = c[n] / c[n - 1] - 1;
      const rets = c.slice(1).map((v, i) => v / c[i] - 1);
      const vol20 = E.stdev(rets.slice(-20)) * Math.sqrt(252);
      const mdd = E.performance.maxDrawdown(c.slice(-252), idx.slice(-252).map((x) => x.d));
      const peak = Math.max(...c.slice(-252)), fromPeak = c[n] / peak - 1;
      const B = breadth();
      const rIdx = (name, value, unit, formula, steps, w) => E.result({ name, value, unit, formula, steps, warnings: ['Dữ liệu giả lập (DEMO): DEMO-INDEX là bình quân đều lợi suất của 24 mã DEMO, gốc 1.000 điểm ngày ' + E.dmy(D.DATES[0]) + '.'].concat(w || []) });
      const k1 = rIdx('DEMO-INDEX', c[n], 'điểm', 'Iₜ = Iₜ₋₁ × (1 + trung bình lợi suất phiên của 24 mã)', ['Phiên ' + E.dmy(idx[n].d) + ': ' + E.fmt(c[n - 1]) + ' × (1 + ' + E.pct(ch1, 3) + ') = ' + E.fmt(c[n])]);
      const k2 = rIdx('Biến động 1 phiên', ch1, '%', '(Iₜ − Iₜ₋₁) / Iₜ₋₁', [E.fmt(c[n]) + ' / ' + E.fmt(c[n - 1]) + ' − 1 = ' + E.pct(ch1, 3)]);
      const k3 = rIdx('Độ biến động 20 phiên (năm hóa)', vol20, '%', 'σ(lợi suất ngày, 20 phiên) × √252', ['σ ngày = ' + E.pct(E.stdev(rets.slice(-20)), 3), '× √252 = ' + E.pct(vol20)]);
      const k4 = rIdx('Mức giảm từ đỉnh 52 tuần', fromPeak, '%', 'Iₜ / Đỉnh 252 phiên − 1', [E.fmt(c[n]) + ' / ' + E.fmt(peak) + ' − 1 = ' + E.pct(fromPeak)], ['Max drawdown trong 252 phiên: ' + E.pct(mdd.mdd) + ' (' + mdd.peakDate + ' → ' + mdd.troughDate + ').']);
      const adr = B.dec > 0 ? B.adv / B.dec : null;
      const bR = (name, v, f, s) => E.result({ name, value: v, unit: '', formula: f, steps: s, warnings: ['Tính trên vũ trụ 24 mã DEMO, không phải toàn thị trường.'] });
      const real = ['VN-Index', 'VN30', 'HNX-Index', 'HNX30', 'UPCoM-Index', 'VNMidcap', 'VNSmallcap', 'S&P 500', 'Nasdaq', 'Dow Jones', 'Russell 2000', 'Nikkei 225', 'Hang Seng', 'Shanghai Composite', 'KOSPI'];
      // Bản đồ nhiệt ngành
      const secRows = D.SECTORS.map((s) => { const us = D.UNIVERSE.filter((u) => u.sector === s); return { s, r: PERIODS.map(([, k]) => E.mean(us.map((u) => ret(u.bars, k)))) }; });
      const idxBars = idx.map((x) => ({ d: x.d, c: x.c })), idxR = PERIODS.map(([, k]) => ret(idxBars, k));
      const rs = secRows.map((r) => ({ s: r.s, v: r.r[3] - idxR[3] })).sort((a, b) => b.v - a.v);
      const val = D.UNIVERSE.map((u) => u.bars.slice(-21).map((b) => (b.c * b.v) / 1e9));
      const vToday = val.reduce((s, a) => s + a[20], 0), v20 = E.mean(Array.from({ length: 20 }, (_, i) => val.reduce((s, a) => s + a[i], 0)));
      main.innerHTML = `
      <div class="vh"><div><h1>Tổng quan thị trường</h1><p>Trạng thái thị trường, độ rộng, luân chuyển ngành. Chỉ số thật chưa có nguồn Live; các phân tích bên dưới chạy trên vũ trụ DEMO 24 mã để kiểm tra phương pháp.</p></div><span class="badge demo">DEMO · đến ${esc(E.dmy(idx[n].d))}</span></div>
      <div class="grid">
        <section class="card c8"><h3>DEMO-INDEX <small>chỉ số giả lập · 1 năm</small></h3>
          <div class="kpis"><div class="kpi"><span>Giá trị</span>${U.num(k1, E.fmt(c[n]))}</div><div class="kpi"><span>Thay đổi phiên</span>${U.num(k2, (ch1 >= 0 ? '+' : '') + E.pct(ch1), ch1 >= 0 ? 'up' : 'down')}</div><div class="kpi"><span>Biến động 20 phiên (năm)</span>${U.num(k3)}</div><div class="kpi"><span>Từ đỉnh 52 tuần</span>${U.num(k4)}</div></div>
          <div class="fig" id="idxFig"></div></section>
        <section class="card c4"><h3>Chỉ số thật <small>Live chưa kết nối</small></h3>
          <table class="tbl"><thead><tr><th>Chỉ số</th><th class="r">Giá trị</th><th class="r">%</th></tr></thead><tbody>${real.map((r) => '<tr><td>' + esc(r) + '</td><td class="r">' + U.na('Chưa có nguồn dữ liệu Live') + '</td><td class="r">' + U.na() + '</td></tr>').join('')}</tbody></table>
          <p class="tiny">Không hiển thị số 0 hay số giả lập cho chỉ số thật. Kết nối nguồn tại <button class="n" data-go="sources">Quản lý nguồn dữ liệu</button>.</p></section>

        <section class="card c6"><h3>Độ rộng thị trường <small>phiên ${esc(E.dmy(idx[n].d))} · 24 mã DEMO</small></h3>
          <div class="kpis">
            <div class="kpi"><span>Tăng / Giảm / Đứng</span><b class="up">${B.adv}</b> / <b class="down">${B.dec}</b> / ${B.unch}</div>
            <div class="kpi"><span>Advance/Decline Ratio</span>${U.num(adr === null ? E.fail({ name: 'A/D Ratio' }, 'Không có mã giảm: tỷ lệ không xác định.') : bR('Advance/Decline Ratio', adr, 'Số mã tăng / Số mã giảm', [B.adv + ' / ' + B.dec + ' = ' + E.fmt(adr)]))}</div>
            <div class="kpi"><span>Trần / Sàn (ước tính)</span>${B.ceil} / ${B.floor}</div>
            <div class="kpi"><span>Đỉnh / đáy 52 tuần mới</span>${B.hi52} / ${B.lo52}</div></div>
          <h4>Tỷ lệ cổ phiếu trên đường trung bình</h4>
          ${U.bars(['Trên MA20', 'Trên MA50', 'Trên MA200'], [B.a20 / B.N, B.a50 / B.N, B.a200 / B.N], (v) => E.pct(v, 0))}
          <h4>Đường Advance/Decline (tích lũy)</h4><div class="fig sm" id="adlFig"></div>
          <div class="callout info">Chỉ số tăng chưa chắc thị trường tăng diện rộng: hãy đối chiếu số mã tăng/giảm và tỷ lệ mã trên MA. Không dùng một chỉ báo đơn lẻ để kết luận trạng thái thị trường.</div>
          ${U.learn('<p>A/D Line = tổng tích lũy (số mã tăng − số mã giảm) mỗi phiên. Nếu chỉ số đi lên nhưng A/D Line đi xuống, mức tăng đang tập trung vào ít mã (độ rộng yếu).</p>')}</section>

        <section class="card c6" id="heat"><h3>Bản đồ nhiệt ngành <small>bình quân đều lợi suất trong ngành</small></h3>
          <div class="scroll"><table class="tbl heat"><thead><tr><th>Ngành</th>${PERIODS.map(([p]) => '<th class="r">' + esc(PLABEL[p]) + '</th>').join('')}</tr></thead><tbody>
          ${secRows.map((r) => '<tr><td style="text-align:left">' + esc(r.s) + '</td>' + r.r.map((v, j) => '<td style="' + U.heat(v, [0.03, 0.06, 0.1, 0.18, 0.25, 0.3, 0.35][j]) + '">' + (E.isNum(v) ? (v >= 0 ? '+' : '') + E.pct(v, 1) : 'N/A') + '</td>').join('') + '</tr>').join('')}
          <tr><td style="text-align:left"><b>DEMO-INDEX</b></td>${idxR.map((v) => '<td><b>' + (E.isNum(v) ? (v >= 0 ? '+' : '') + E.pct(v, 1) : 'N/A') + '</b></td>').join('')}</tr></tbody></table></div>
          <h4>Sức mạnh tương đối 3 tháng so với DEMO-INDEX</h4>
          ${U.bars(rs.map((x) => x.s), rs.map((x) => x.v), (v) => (v >= 0 ? '+' : '') + E.pct(v, 1))}
          <p class="tiny">Ngành dẫn dắt: <b>${esc(rs[0].s)}</b>; yếu nhất: <b>${esc(rs[rs.length - 1].s)}</b> (theo hiệu suất vượt trội 3 tháng). Cần kiểm chứng thêm bằng thanh khoản ngành và yếu tố cơ bản trước khi kết luận.</p></section>

        <section class="card c8"><h3>Bản đồ nhiệt cổ phiếu <small>% thay đổi phiên gần nhất</small></h3>
          <div class="kpis">${D.SECTORS.map((s) => '<div class="kpi"><span>' + esc(s) + '</span>' + D.UNIVERSE.filter((u) => u.sector === s).map((u) => { const k = u.bars.length - 1, v = u.bars[k].c / u.bars[k - 1].c - 1; return '<div style="' + U.heat(v, 0.04) + ';margin-top:3px;padding:3px 6px;border-radius:4px;display:flex;justify-content:space-between"><b>' + esc(u.ticker) + '</b><span>' + (v >= 0 ? '+' : '') + E.pct(v, 1) + '</span></div>'; }).join('') + '</div>').join('')}</div>
          <p class="tiny">Màu xanh = tăng, đỏ = giảm (cường độ theo biên độ); con số luôn đi kèm để không phụ thuộc màu sắc.</p></section>
        <section class="card c4"><h3>Thanh khoản <small>24 mã DEMO</small></h3>
          <div class="kpis"><div class="kpi"><span>Giá trị GD phiên (tỷ)</span><b>${E.fmt(vToday, 0)}</b></div><div class="kpi"><span>TB 20 phiên trước</span><b>${E.fmt(v20, 0)}</b></div><div class="kpi"><span>KL mã tăng / mã giảm</span><b>${E.fmt(B.vUp / Math.max(B.vDn, 1), 2)} lần</b></div></div>
          <p class="tiny">Giá trị giao dịch ≈ Giá đóng cửa × Khối lượng. Thanh khoản tăng không phải bằng chứng chắc chắn có "tiền mới" vào thị trường. Dữ liệu khối ngoại/tự doanh cần nguồn Live.</p>
          <h4>Danh sách nghiên cứu</h4>
          <table class="tbl"><tbody>${Object.values(D.companies).map((co) => { const b = co.bars, k = b.length - 1, v = b[k].c / b[k - 1].c - 1, wf = S.workflow(co.ticker), done = Object.values(wf.steps || {}).filter((x) => x.status === 'done').length; return '<tr><td><button class="n" data-tk="' + co.ticker + '">' + esc(co.ticker) + '</button></td><td class="r">' + E.fmt(b[k].c, 0) + '</td><td class="r ' + (v >= 0 ? 'up' : 'down') + '">' + (v >= 0 ? '+' : '') + E.pct(v, 1) + '</td><td class="r tiny">' + done + '/20 bước</td></tr>'; }).join('')}</tbody></table></section>
      </div>`;
      const yr = idx.slice(-252);
      U.lineChart(U.$('#idxFig'), { x: yr.map((x) => x.d), series: [{ name: 'DEMO-INDEX', data: yr.map((x) => x.c) }], yFmt: (v) => E.fmt(v, 0), xFmt: E.dmy, label: 'DEMO-INDEX 1 năm' });
      U.lineChart(U.$('#adlFig'), { x: D.DATES.slice(-252), series: [{ name: 'A/D Line', data: B.adl.slice(-252), color: 'var(--s3)' }], yFmt: (v) => E.fmt(v, 0), xFmt: E.dmy });
      main.querySelectorAll('[data-tk]').forEach((b) => b.addEventListener('click', () => { NFT.app.setTicker(b.dataset.tk); NFT.app.go('research'); }));
      if (ctx.sub === 'heat') U.$('#heat').scrollIntoView();
    },
  };
})(typeof window !== 'undefined' ? window : globalThis);
