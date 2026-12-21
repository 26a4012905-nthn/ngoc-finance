/* View: ETF — premium/discount so với NAV, tracking difference/error, thanh khoản, bid-ask, danh mục nắm giữ, trùng lặp giữa quỹ/ETF */
(function (G) {
  'use strict';
  const NFT = G.NFT, U = NFT.ui, E = NFT.engine, S = NFT.store, D = NFT.demo, PF = E.pfolio;
  const esc = U.esc, fmt = E.fmt, pct = E.pct;
  let code = 'DEMOETF24', look = 252;

  function indexSeries(e) {
    if (e.code === 'DEMOETF24') return D.INDEX.map((x) => x.c);
    const ts = e.holdings.map(([t]) => D.UNIVERSE.find((u) => u.ticker === t).bars), out = [1000];
    for (let i = 1; i < D.DATES.length; i++) out.push(out[i - 1] * (1 + E.mean(ts.map((b) => b[i].c / b[i - 1].c - 1))));
    return out;
  }
  NFT.views.etf = {
    title: 'ETF',
    render(main) {
      const e = D.etfs.find((x) => x.code === code), n = D.DATES.length, i0 = Math.max(0, n - 1 - look);
      const idx = indexSeries(e), px = e.bars.map((b) => b.c), nav = e.nav;
      const A = E.etf.analyze({ code: e.code, px, nav, idx, bars: e.bars, spread: e.spread, fee: e.fee, i0 });
      const prem = A.prem, dts = D.DATES.slice(i0);
      const others = D.funds.map((f) => [f.code, D.fundHoldings[f.code] || []]).concat(D.etfs.map((x) => [x.code, x.holdings]));
      main.innerHTML = '<div class="vh"><div><h1>ETF</h1><p>Phân tích ETF: chênh lệch giá thị trường so với NAV, mức bám sát chỉ số, thanh khoản và danh mục nắm giữ. Dữ liệu DEMO.</p></div><div class="form" style="grid-template-columns:1fr 1fr;min-width:min(100%,460px)"><label class="fld"><span>ETF</span><select id="etSel">' + D.etfs.map((x) => '<option value="' + x.code + '"' + (x.code === code ? ' selected' : '') + '>' + esc(x.code + ' — ' + x.name) + '</option>').join('') + '</select></label><label class="fld"><span>Kỳ phân tích</span><select id="etLook"><option value="252"' + (look === 252 ? ' selected' : '') + '>1 năm</option><option value="756"' + (look === 756 ? ' selected' : '') + '>3 năm</option></select></label></div></div>' +
        '<div class="grid"><section class="card c12"><div class="kpis">' + [['NAV/CCQ', fmt(nav[n - 1], 0)], ['Giá thị trường', fmt(px[n - 1], 0)], ['Premium/discount hiện tại', U.num(A.premNow)], ['Premium TB (kỳ)', U.num(A.premAvg)], ['Biên độ premium', A.valid ? pct(A.premAvg.intermediates.min, 2) + ' → ' + pct(A.premAvg.intermediates.max, 2) : 'N/A'], ['Tracking Difference', U.num(A.td)], ['Tracking Error', U.num(A.te)], ['GTGD TB 20 phiên (tỷ)', U.num(A.adtv)], ['Bid-ask spread TB', U.num(A.spread)], ['Phí quản lý', pct(e.fee, 2)]].map(([l, v]) => '<div class="kpi"><span>' + l + '</span>' + (String(v).startsWith('<') ? v : '<b>' + v + '</b>') + '</div>').join('') + '</div><p class="tiny">Chỉ số tham chiếu: ' + esc(e.index) + '. Premium dương: nhà đầu tư trả giá cao hơn giá trị tài sản ròng; cơ chế hoán đổi (creation/redemption) của thành viên lập quỹ thường kéo premium về gần 0.</p></section>' +
        '<section class="card c6"><h3>Premium / discount so với NAV</h3><div class="fig" id="etPrem"></div></section>' +
        '<section class="card c6"><h3>NAV so với chỉ số tham chiếu (gốc 100)</h3><div class="fig" id="etNav"></div>' + U.legend([{ name: 'NAV ETF' }, { name: 'Chỉ số', color: 'var(--muted)' }]) + '</section>' +
        '<section class="card c5"><h3>Danh mục nắm giữ</h3><div class="scroll" style="max-height:360px"><table class="tbl"><thead><tr><th>Mã</th><th>Ngành</th><th class="r">Tỷ trọng</th></tr></thead><tbody>' + e.holdings.map(([t, w]) => '<tr><td>' + esc(t) + '</td><td>' + esc((D.UNIVERSE.find((u) => u.ticker === t) || {}).sector || '') + '</td><td class="r">' + pct(w, 2) + '</td></tr>').join('') + '</tbody></table></div></section>' +
        '<section class="card c7"><h3>Trùng lặp danh mục giữa các quỹ/ETF <small>Σ min(wᵢ, wⱼ) theo mã chung</small></h3><div class="scroll"><table class="tbl heat"><thead><tr><th></th>' + others.map((o) => '<th>' + esc(o[0]) + '</th>').join('') + '</tr></thead><tbody>' + others.map((a) => '<tr><th style="text-align:left">' + esc(a[0]) + '</th>' + others.map((b) => { const v = a[0] === b[0] ? 1 : PF.overlap(a[1], b[1]); return '<td style="' + U.heat(v, 1) + '">' + pct(v, 0) + '</td>'; }).join('') + '</tr>').join('') + '</tbody></table></div><p class="tiny">Hai quỹ trùng lặp cao không mang lại nhiều lợi ích đa dạng hóa khi nắm cùng lúc. DEMO-BOND không nắm cổ phiếu. Danh mục nắm giữ của quỹ thường chỉ công bố định kỳ (tháng/quý) — có độ trễ.</p></section></div>';
      U.lineChart(U.$('#etPrem'), { x: dts, series: [{ name: 'Premium/discount', data: prem.map((x) => x * 100), color: 'var(--s7)' }], yFmt: (v) => fmt(v, 2) + '%', xFmt: E.dmy, zero: true });
      U.lineChart(U.$('#etNav'), { x: dts, series: [{ name: 'NAV ETF', data: nav.slice(i0).map((v) => (v / nav[i0]) * 100) }, { name: 'Chỉ số', data: idx.slice(i0).map((v) => (v / idx[i0]) * 100), color: 'var(--muted)', dash: 1 }], yFmt: (v) => fmt(v, 0), xFmt: E.dmy });
      U.$('#etSel').addEventListener('change', (ev) => { code = ev.target.value; NFT.app.render(); });
      U.$('#etLook').addEventListener('change', (ev) => { look = +ev.target.value; NFT.app.render(); });
    },
  };
})(typeof window !== 'undefined' ? window : globalThis);
