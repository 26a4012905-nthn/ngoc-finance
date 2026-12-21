/* NFT Calculation Engine — Backtesting chiến lược kỹ thuật (chỉ mua/bán, một vị thế)
 * Chống look-ahead: tín hiệu tính trên giá đóng cửa phiên t, khớp lệnh ở giá mở cửa phiên t+1 (cộng/trừ trượt giá).
 * Mô phỏng thực tế VN: lô 100 cp, phí mua/bán, thuế bán, không bán trước khi cổ phiếu về tài khoản (mặc định 2 phiên, T+2).
 */
(function (G) {
  'use strict';
  const NFT = G.NFT, E = NFT.engine, T = E.technical;
  const { isNum, fmt, pct, mean, stdev } = E;

  const STRATS = {
    maCross: { name: 'MA Crossover', params: { fast: 20, slow: 50 }, grid: { fast: [5, 10, 20], slow: [30, 50, 100] }, desc: 'Mua khi SMA nhanh cắt lên SMA chậm; bán khi cắt xuống.' },
    emaCross: { name: 'EMA Crossover', params: { fast: 12, slow: 26 }, grid: { fast: [5, 9, 12], slow: [21, 26, 50] }, desc: 'Như MA Crossover nhưng dùng EMA.' },
    macd: { name: 'MACD Crossover', params: { fast: 12, slow: 26, signal: 9 }, grid: { fast: [8, 12], slow: [21, 26], signal: [9] }, desc: 'Mua khi MACD cắt lên Signal; bán khi cắt xuống.' },
    rsi: { name: 'RSI Reversal', params: { n: 14, low: 30, high: 60 }, grid: { n: [7, 14], low: [25, 30, 35], high: [55, 60, 70] }, desc: 'Mua khi RSI cắt lên ngưỡng thấp; bán khi RSI vượt ngưỡng cao.' },
    breakout: { name: 'Breakout (Donchian)', params: { n: 20, exitN: 10 }, grid: { n: [20, 55], exitN: [10, 20] }, desc: 'Mua khi giá đóng cửa vượt đỉnh n phiên trước; bán khi thủng đáy exitN phiên trước.' },
    trend: { name: 'Trend Following (giá > MA)', params: { n: 200 }, grid: { n: [50, 100, 200] }, desc: 'Nắm giữ khi giá đóng cửa trên SMA(n).' },
    meanRev: { name: 'Mean Reversion (Bollinger)', params: { n: 20, k: 2 }, grid: { n: [20], k: [1.5, 2, 2.5] }, desc: 'Mua khi giá đóng cửa dưới dải dưới; bán khi trở lại trên đường giữa.' },
    momentum: { name: 'Momentum', params: { look: 60, thr: 5 }, grid: { look: [20, 60, 120], thr: [0, 5, 10] }, desc: 'Nắm giữ khi lợi nhuận look phiên gần nhất lớn hơn ngưỡng thr (%).' },
  };
  // Trạng thái mong muốn sau phiên t: 1 nắm giữ, 0 không, null giữ nguyên
  function signals(bars, type, p) {
    const c = bars.map((b) => b.c), n = c.length, s = Array(n).fill(null);
    const cross = (a, b) => { for (let i = 1; i < n; i++) { if (![a[i], b[i], a[i - 1], b[i - 1]].every(isNum)) continue; if (a[i - 1] <= b[i - 1] && a[i] > b[i]) s[i] = 1; else if (a[i - 1] >= b[i - 1] && a[i] < b[i]) s[i] = 0; } };
    if (type === 'maCross') cross(T.sma(c, p.fast), T.sma(c, p.slow));
    else if (type === 'emaCross') cross(T.ema(c, p.fast), T.ema(c, p.slow));
    else if (type === 'macd') { const m = T.macd(c, p.fast, p.slow, p.signal); cross(m.line, m.signal); }
    else if (type === 'rsi') { const r = T.rsi(c, p.n).rsi; for (let i = 1; i < n; i++) { if (!isNum(r[i]) || !isNum(r[i - 1])) continue; if (r[i - 1] < p.low && r[i] >= p.low) s[i] = 1; else if (r[i] > p.high) s[i] = 0; } }
    else if (type === 'breakout') { for (let i = p.n; i < n; i++) { const hi = Math.max(...bars.slice(i - p.n, i).map((b) => b.h)), lo = Math.min(...bars.slice(Math.max(0, i - p.exitN), i).map((b) => b.l)); if (c[i] > hi) s[i] = 1; else if (c[i] < lo) s[i] = 0; } }
    else if (type === 'trend') { const m = T.sma(c, p.n); for (let i = 0; i < n; i++) if (isNum(m[i])) s[i] = c[i] > m[i] ? 1 : 0; }
    else if (type === 'meanRev') { const B = T.bollinger(c, p.n, p.k); for (let i = 0; i < n; i++) { if (!isNum(B.lo[i])) continue; if (c[i] < B.lo[i]) s[i] = 1; else if (c[i] > B.mid[i]) s[i] = 0; } }
    else if (type === 'momentum') { for (let i = p.look; i < n; i++) s[i] = c[i] / c[i - p.look] - 1 > p.thr / 100 ? 1 : 0; }
    return s;
  }

  function stats(eq, dates, rf, trades) {
    const n = eq.length;
    if (n < 2) return null;
    const rets = eq.slice(1).map((v, i) => v / eq[i] - 1);
    const years = E.dayDiff(dates[0], dates[n - 1]) / 365.25;
    const total = eq[n - 1] / eq[0] - 1, cagr = years > 0 ? Math.pow(eq[n - 1] / eq[0], 1 / years) - 1 : null;
    const vol = stdev(rets) * Math.sqrt(252), am = mean(rets) * 252;
    const dd = E.performance.maxDrawdown(eq, dates);
    const down = Math.sqrt(rets.reduce((s, r) => s + Math.min(r - rf / 252, 0) ** 2, 0) / rets.length) * Math.sqrt(252);
    const o = { total, cagr, vol, sharpe: vol > 0 ? (am - rf) / vol : null, sortino: down > 0 ? (am - rf) / down : null, mdd: dd.mdd, mddFrom: dd.peakDate, mddTo: dd.troughDate, calmar: dd.mdd < 0 && isNum(cagr) ? cagr / Math.abs(dd.mdd) : null };
    if (trades) {
      const closed = trades.filter((t) => t.exitDate), wins = closed.filter((t) => t.pnl > 0), losses = closed.filter((t) => t.pnl <= 0);
      const gw = wins.reduce((s, t) => s + t.pnl, 0), gl = -losses.reduce((s, t) => s + t.pnl, 0);
      Object.assign(o, { trades: closed.length, open: trades.length - closed.length, winRate: closed.length ? wins.length / closed.length : null, avgWin: wins.length ? mean(wins.map((t) => t.ret)) : null, avgLoss: losses.length ? mean(losses.map((t) => t.ret)) : null, profitFactor: gl > 0 ? gw / gl : null, expectancy: closed.length ? mean(closed.map((t) => t.ret)) : null });
    }
    return o;
  }

  function run(bars, type, params, cfg) {
    const sig = signals(bars, type, params);
    const i0 = Math.max(1, bars.findIndex((b) => b.d >= cfg.start)), i1 = bars.reduce((k, b, i) => (b.d <= cfg.end ? i : k), -1);
    if (i0 < 1 || i1 <= i0) return { error: 'Khoảng thời gian không hợp lệ hoặc không có dữ liệu.' };
    let cash = cfg.capital, qty = 0, entry = null, state = 0;
    const eq = [], dates = [], trades = [], lot = cfg.lot || 100, warns = new Set();
    let heldDays = 0;
    for (let i = i0; i <= i1; i++) {
      const b = bars[i], want = sig[i - 1]; // tín hiệu phiên trước, khớp ở giá mở cửa phiên này
      if (want === 1 && state === 0) {
        const px = b.o * (1 + cfg.slip), budget = cash * cfg.size, q = Math.floor(budget / (px * (1 + cfg.feeBuy)) / lot) * lot;
        if (q > 0) {
          if (q > b.v * 0.1) warns.add('Có lệnh vượt 10% khối lượng phiên — giả định khớp hết có thể không thực tế.');
          const cost = q * px * (1 + cfg.feeBuy); cash -= cost; qty = q; state = 1;
          entry = { entryDate: b.d, entryPx: px, qty: q, cost, idx: i };
        } else warns.add('Vốn không đủ mua 1 lô ở một số tín hiệu.');
      } else if (want === 0 && state === 1) {
        if (i - entry.idx < (cfg.minHold || 0)) { warns.add('Một số tín hiệu bán bị hoãn vì cổ phiếu chưa về tài khoản (T+' + cfg.minHold + ').'); }
        else {
          const px = b.o * (1 - cfg.slip), proceeds = qty * px * (1 - cfg.feeSell - cfg.taxSell);
          cash += proceeds;
          trades.push(Object.assign(entry, { exitDate: b.d, exitPx: px, proceeds, pnl: proceeds - entry.cost, ret: proceeds / entry.cost - 1, bars: i - entry.idx }));
          qty = 0; state = 0; entry = null;
        }
      }
      eq.push(cash + qty * b.c); dates.push(b.d);
      if (qty > 0) heldDays++;
    }
    if (entry) trades.push(Object.assign(entry, { exitDate: null, exitPx: bars[i1].c, pnl: qty * bars[i1].c * (1 - cfg.feeSell - cfg.taxSell) - entry.cost, ret: (qty * bars[i1].c * (1 - cfg.feeSell - cfg.taxSell)) / entry.cost - 1, bars: i1 - entry.idx }));
    // Mua và nắm giữ trên cùng kỳ (cùng phí)
    const pxB = bars[i0].o * (1 + cfg.slip), qB = Math.floor(cfg.capital / (pxB * (1 + cfg.feeBuy)) / lot) * lot, cashB = cfg.capital - qB * pxB * (1 + cfg.feeBuy);
    const bh = bars.slice(i0, i1 + 1).map((b) => cashB + qB * b.c);
    return { eq, dates, trades, bh, stats: stats(eq, dates, cfg.rf, trades), bhStats: stats(bh, dates, cfg.rf), exposure: heldDays / (i1 - i0 + 1), warnings: [...warns], params, type };
  }

  function combos(grid) { return Object.entries(grid).reduce((acc, [k, vals]) => acc.flatMap((o) => vals.map((v) => Object.assign({}, o, { [k]: v }))), [{}]); }
  const validParams = (type, p) => !((type === 'maCross' || type === 'emaCross' || type === 'macd') && p.fast >= p.slow) && !(type === 'rsi' && p.low >= p.high);

  /* Walk-forward: tối ưu Sharpe trên cửa sổ huấn luyện, áp dụng cho cửa sổ kiểm tra kế tiếp */
  function walkForward(bars, type, cfg, trainN, testN) {
    const grid = combos(STRATS[type].grid).filter((p) => validParams(type, p));
    const i0 = bars.findIndex((b) => b.d >= cfg.start), i1 = bars.reduce((k, b, i) => (b.d <= cfg.end ? i : k), -1);
    const windows = [];
    let capital = cfg.capital;
    const eq = [], dates = [];
    for (let s = i0; s + trainN + testN - 1 <= i1; s += testN) {
      const tr = { start: bars[s].d, end: bars[s + trainN - 1].d }, te = { start: bars[s + trainN].d, end: bars[s + trainN + testN - 1].d };
      let best = null;
      grid.forEach((p) => { const r = run(bars, type, p, Object.assign({}, cfg, tr)); if (r.stats && isNum(r.stats.sharpe) && (!best || r.stats.sharpe > best.sh)) best = { p, sh: r.stats.sharpe }; });
      if (!best) continue;
      const r = run(bars, type, best.p, Object.assign({}, cfg, te, { capital }));
      if (!r.stats) continue;
      windows.push({ train: tr, test: te, params: best.p, trainSharpe: best.sh, testRet: r.stats.total, testSharpe: r.stats.sharpe });
      r.eq.forEach((v, k) => { eq.push(v); dates.push(r.dates[k]); });
      capital = r.eq[r.eq.length - 1];
    }
    return { windows, eq, dates, stats: eq.length > 2 ? stats(eq, dates, cfg.rf) : null, tested: grid.length };
  }

  E.backtest = { STRATS, signals, run, stats, combos, validParams, walkForward };
})(typeof window !== 'undefined' ? window : globalThis);
