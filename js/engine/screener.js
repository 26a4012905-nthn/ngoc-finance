/* NFT Calculation Engine — Bộ lọc cổ phiếu: tính chỉ tiêu cho từng mã và đánh giá điều kiện AND/OR (AND ưu tiên hơn OR) */
(function (G) {
  'use strict';
  const NFT = G.NFT, E = NFT.engine, T = E.technical, R = E.ratios;
  const { isNum } = E;

  const FIELDS = [
    ['exch', 'Sàn', 'text', 'Chung'], ['sector', 'Ngành', 'text', 'Chung'], ['price', 'Giá (đồng)', 'num', 'Chung'], ['mcap', 'Vốn hóa (tỷ đồng)', 'num', 'Chung'], ['adtv', 'GTGD TB 20 phiên (tỷ)', 'num', 'Chung'],
    ['revenue', 'Doanh thu (tỷ)', 'num', 'Cơ bản'], ['npat', 'LNST cổ đông mẹ (tỷ)', 'num', 'Cơ bản'], ['gRev', 'Tăng trưởng DT', 'pct', 'Cơ bản'], ['gNpat', 'Tăng trưởng LNST', 'pct', 'Cơ bản'], ['roe', 'ROE', 'pct', 'Cơ bản'], ['roic', 'ROIC', 'pct', 'Cơ bản'], ['gpm', 'Biên gộp', 'pct', 'Cơ bản'], ['npm', 'Biên ròng', 'pct', 'Cơ bản'],
    ['cfoNi', 'CFO/LNST (lần)', 'num', 'Cơ bản'], ['fcf', 'FCF (tỷ)', 'num', 'Cơ bản'], ['accrual', 'Accrual ratio', 'pct', 'Cơ bản'], ['de', 'Nợ vay/VCSH (lần)', 'num', 'Cơ bản'], ['ndEbitda', 'Nợ ròng/EBITDA (lần)', 'num', 'Cơ bản'], ['icr', 'Khả năng trả lãi (lần)', 'num', 'Cơ bản'], ['current', 'Thanh toán hiện hành (lần)', 'num', 'Cơ bản'],
    ['pe', 'P/E', 'num', 'Định giá'], ['pb', 'P/B', 'num', 'Định giá'], ['evEbitda', 'EV/EBITDA', 'num', 'Định giá'], ['peg', 'PEG', 'num', 'Định giá'], ['divYield', 'Tỷ suất cổ tức', 'pct', 'Định giá'], ['iv', 'Giá trị nội tại đã lưu (đồng)', 'num', 'Định giá'], ['mos', 'Biên an toàn (theo bản định giá đã lưu)', 'pct', 'Định giá'],
    ['rsi', 'RSI(14)', 'num', 'Kỹ thuật'], ['vsMa50', 'Giá so với MA50', 'pct', 'Kỹ thuật'], ['vsMa200', 'Giá so với MA200', 'pct', 'Kỹ thuật'], ['macd', 'MACD − Signal', 'num', 'Kỹ thuật'], ['rvol', 'Khối lượng/TB20 (RVOL)', 'num', 'Kỹ thuật'], ['ret3m', 'Lợi nhuận 3 tháng', 'pct', 'Kỹ thuật'], ['rs3m', 'Sức mạnh tương đối 3T vs chỉ số', 'pct', 'Kỹ thuật'], ['dd52', 'Cách đỉnh 52 tuần', 'pct', 'Kỹ thuật'], ['vol60', 'Độ biến động 60 phiên (năm)', 'pct', 'Kỹ thuật'],
  ].map(([key, label, type, group]) => ({ key, label, type, group }));

  function metrics(item, index, savedIv) {
    const m = { ticker: item.ticker, name: item.name, sector: item.sector, exch: item.exch, hasFS: !!item.co, kind: item.kind };
    const b = item.bars;
    if (b && b.length > 1) {
      const c = b.map((x) => x.c), v = b.map((x) => x.v), n = c.length - 1;
      m.price = c[n];
      m.adtv = E.mean(b.slice(-20).map((x) => (x.c * x.v) / 1e9));
      const s50 = T.sma(c, 50), s200 = T.sma(c, 200), r = T.rsi(c, 14).rsi, md = T.macd(c), vm = T.sma(v, 20);
      m.rsi = r[n]; m.vsMa50 = isNum(s50[n]) ? c[n] / s50[n] - 1 : null; m.vsMa200 = isNum(s200[n]) ? c[n] / s200[n] - 1 : null;
      m.macd = isNum(md.line[n]) && isNum(md.signal[n]) ? md.line[n] - md.signal[n] : null; m.rvol = isNum(vm[n]) && vm[n] > 0 ? v[n] / vm[n] : null;
      m.ret3m = n >= 63 ? c[n] / c[n - 63] - 1 : null;
      if (index && index.length > 63 && isNum(m.ret3m) && index[index.length - 1].d === b[n].d) m.rs3m = m.ret3m - (index[index.length - 1].c / index[index.length - 64].c - 1);
      const w = c.slice(-252); m.dd52 = c[n] / Math.max(...w) - 1;
      if (n >= 60) { const rr = c.slice(-61).map((x, i, a) => (i ? x / a[i - 1] - 1 : null)).slice(1); m.vol60 = E.stdev(rr) * Math.sqrt(252); }
    }
    const shares = item.co ? item.co.periods[item.co.periods.length - 1].shares : item.shares;
    if (isNum(m.price) && isNum(shares)) m.mcap = (m.price * shares * 1e6) / 1e9;
    if (item.co) {
      const ps = item.co.periods, c = ps[ps.length - 1], all = R.computeAll(ps), a = all[all.length - 1], pss = R.perShare(c, m.price);
      const val = (r) => (r && r.valid ? r.value : null);
      Object.assign(m, { revenue: c.revenue, npat: c.npatParent, gRev: val(a.g_revenue), gNpat: val(a.g_npat), roe: val(a.roe), roic: val(a.roic), gpm: val(a.gpm), npm: val(a.npm), cfoNi: val(a.cfoNi), accrual: val(a.accrual), de: val(a.de), ndEbitda: val(a.ndEbitda), icr: val(a.icr), current: val(a.current), fcf: isNum(c.cfo) && isNum(c.capex) ? c.cfo - c.capex : null });
      if (pss.pe) { m.pe = val(pss.pe); m.pb = val(pss.pb); m.evEbitda = val(pss.evEbitda); m.divYield = val(pss.divYield); }
      m.peg = isNum(m.pe) && isNum(m.gNpat) && m.gNpat > 0 ? m.pe / (m.gNpat * 100) : null;
    }
    if (isNum(savedIv) && savedIv > 0) { m.iv = savedIv; if (isNum(m.price)) m.mos = (savedIv - m.price) / savedIv; }
    return m;
  }
  function test(m, c) {
    const v = m[c.field];
    if (c.op === 'is') return String(v || '') === String(c.v);
    if (c.op === 'isnot') return String(v || '') !== String(c.v);
    if (!isNum(v)) return null; // thiếu dữ liệu
    const f = FIELDS.find((x) => x.key === c.field), k = f && f.type === 'pct' ? 0.01 : 1, a = c.v * k, b = c.v2 * k;
    switch (c.op) { case '>': return v > a; case '>=': return v >= a; case '<': return v < a; case '<=': return v <= a; case 'between': return v >= Math.min(a, b) && v <= Math.max(a, b); default: return false; }
  }
  // conds: [{join:'AND'|'OR', field, op, v, v2}] — tách theo OR thành các nhóm AND
  function run(rows, conds) {
    const groups = [];
    conds.forEach((c, i) => { if (i === 0 || c.join === 'OR') groups.push([c]); else groups[groups.length - 1].push(c); });
    let missing = 0;
    const pass = rows.filter((m) => {
      if (!conds.length) return true;
      let anyNull = false;
      const ok = groups.some((g) => g.every((c) => { const t = test(m, c); if (t === null) anyNull = true; return t === true; }));
      if (!ok && anyNull) missing++;
      return ok;
    });
    return { pass, missing, groups: groups.length };
  }
  const P = (name, logic, limits, conds) => ({ name, logic, limits, conds: conds.map(([field, op, v, v2], i) => ({ join: 'AND', field, op, v, v2 })) });
  const PRESETS = [
    P('Value Investing', 'Định giá thấp so với lợi nhuận và tài sản, nhưng vẫn sinh lời và không quá đòn bẩy.', 'Rẻ có thể vì triển vọng xấu (value trap). Cần phân tích nguyên nhân.', [['pe', '<', 10], ['pb', '<', 1.5], ['roe', '>', 10], ['ndEbitda', '<', 3]]),
    P('Growth Investing', 'Doanh thu và lợi nhuận tăng nhanh, hiệu quả vốn tốt.', 'Tăng trưởng một năm có thể không bền; giá thường đã phản ánh kỳ vọng.', [['gRev', '>', 15], ['gNpat', '>', 15], ['roe', '>', 12]]),
    P('Quality Investing', 'Sinh lời cao trên vốn, lợi nhuận chuyển thành tiền, đòn bẩy thấp.', 'Không xét định giá — doanh nghiệp chất lượng có thể đang đắt.', [['roe', '>', 15], ['roic', '>', 12], ['cfoNi', '>', 0.8], ['de', '<', 1]]),
    P('Dividend Investing', 'Tỷ suất cổ tức cao và dòng tiền hỗ trợ chi trả.', 'Tỷ suất cao có thể do giá giảm mạnh; cổ tức có thể bị cắt.', [['divYield', '>', 4], ['cfoNi', '>', 0.8]]),
    P('GARP', 'Tăng trưởng với giá hợp lý: PEG = P/E ÷ tăng trưởng LNST (%) dưới 1,2.', 'PEG dùng tăng trưởng một năm — nhạy với năm gốc thấp.', [['peg', '<', 1.2], ['gNpat', '>', 10]]),
    P('CAN SLIM (rút gọn)', 'Tăng trưởng lợi nhuận mạnh, ROE cao, giá gần đỉnh 52 tuần, mạnh hơn thị trường, khối lượng tăng.', 'Rút gọn: thiếu EPS quý, sở hữu tổ chức và xu hướng thị trường chung (chưa có dữ liệu).', [['gNpat', '>', 20], ['roe', '>', 17], ['dd52', '>', -15], ['rs3m', '>', 0], ['rvol', '>', 1]]),
    P('Momentum Investing', 'Lợi nhuận 3 tháng dương mạnh, vượt chỉ số, RSI trong vùng động lượng.', 'Động lượng có thể đảo chiều nhanh.', [['ret3m', '>', 10], ['rs3m', '>', 0], ['rsi', 'between', 50, 75]]),
    P('Trend Following', 'Giá trên MA50 và MA200, MACD trên Signal.', 'Tín hiệu trễ; dễ sai trong thị trường đi ngang.', [['vsMa50', '>', 0], ['vsMa200', '>', 0], ['macd', '>', 0]]),
    P('Low Volatility', 'Biến động thấp và đủ thanh khoản.', 'Biến động thấp trong quá khứ không bảo đảm rủi ro thấp trong tương lai.', [['vol60', '<', 25], ['adtv', '>', 5]]),
    P('Financial Strength', 'Nợ ròng thấp so với EBITDA, trả lãi tốt, thanh khoản ngắn hạn ổn.', 'Số liệu cuối năm có thể không phản ánh giữa năm.', [['ndEbitda', '<', 2], ['icr', '>', 4], ['current', '>', 1.2]]),
    P('Cash Flow Quality', 'Lợi nhuận được hỗ trợ bởi dòng tiền, FCF dương, dồn tích thấp.', 'Một năm CFO cao có thể do thu hồi vốn lưu động tạm thời.', [['cfoNi', '>', 1], ['fcf', '>', 0], ['accrual', '<', 5]]),
  ];
  E.screener = { FIELDS, metrics, test, run, PRESETS };
})(typeof window !== 'undefined' ? window : globalThis);
