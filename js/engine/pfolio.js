/* NFT Calculation Engine — Quản lý danh mục (Giai đoạn 3)
 * Giao dịch → vị thế (giá vốn bình quân), lãi/lỗ đã/chưa thực hiện, NAV theo ngày, TWR, MWR (XIRR), đóng góp;
 * rủi ro: tương quan, beta, HHI, VaR/ES lịch sử và tham số, đóng góp rủi ro, nhìn xuyên ETF/quỹ;
 * phân bổ: Minimum Variance, Max Sharpe, Risk Parity, đường biên hiệu quả (long-only, giới hạn tỷ trọng).
 */
(function (G) {
  'use strict';
  const NFT = G.NFT, E = NFT.engine;
  const { isNum, fmt, pct, mean, stdev, covariance, percentile, result, fail, inp } = E;
  const TYPES = { DEPOSIT: 'Nạp tiền', WITHDRAW: 'Rút tiền', BUY: 'Mua', SELL: 'Bán', DIV: 'Cổ tức tiền', STOCKDIV: 'Cổ tức cổ phiếu/chia tách', FEE: 'Phí khác' };

  function priceBook(getBars) {
    const cache = {};
    return (t, d) => {
      if (!cache[t]) { const b = getBars(t); cache[t] = b ? { d: b.map((x) => x.d), c: b.map((x) => x.c) } : null; }
      const s = cache[t];
      if (!s) return null;
      let lo = 0, hi = s.d.length - 1, k = -1;
      while (lo <= hi) { const m = (lo + hi) >> 1; if (s.d[m] <= d) { k = m; lo = m + 1; } else hi = m - 1; }
      return k >= 0 ? s.c[k] : null;
    };
  }

  function process(txs, getBars, dates, opts) {
    opts = opts || {};
    const px = priceBook(getBars), list = txs.slice().sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
    const pos = {}, errors = [], applied = [];
    let cash = 0, ti = 0, deposits = 0, withdrawals = 0, fees = 0, taxes = 0;
    const series = [], flowsX = [];
    const P = (t) => (pos[t] = pos[t] || { qty: 0, cost: 0, realized: 0, div: 0, fees: 0, taxes: 0, bought: 0 });
    const apply = (x) => {
      const amt = +x.amount || 0, q = +x.qty || 0, p = +x.price || 0, f = +x.fee || 0, tx = +x.tax || 0;
      if (x.type === 'DEPOSIT') { cash += amt; deposits += amt; return amt; }
      if (x.type === 'WITHDRAW') { if (amt > cash + 1e-6) { errors.push(x.date + ': rút ' + fmt(amt, 0) + ' vượt tiền mặt ' + fmt(cash, 0) + ' — bỏ qua.'); return null; } cash -= amt; withdrawals += amt; return -amt; }
      if (x.type === 'FEE') { cash -= amt; fees += amt; return 0; }
      const h = P(x.ticker);
      if (x.type === 'BUY') { const c = q * p + f; if (!(q > 0 && p > 0)) { errors.push(x.date + ': lệnh mua thiếu số lượng/giá.'); return null; } if (c > cash + 1e-6) { errors.push(x.date + ': mua ' + x.ticker + ' cần ' + fmt(c, 0) + ' nhưng tiền mặt ' + fmt(cash, 0) + ' — bỏ qua (không hỗ trợ ký quỹ).'); return null; } cash -= c; h.qty += q; h.cost += c; h.fees += f; h.bought += c; fees += f; return 0; }
      if (x.type === 'SELL') { if (!(q > 0) || q > h.qty + 1e-9) { errors.push(x.date + ': bán ' + q + ' ' + x.ticker + ' vượt số lượng nắm giữ ' + h.qty + ' — bỏ qua (không bán khống).'); return null; } const avg = h.cost / h.qty, pr = q * p - f - tx; cash += pr; h.realized += pr - avg * q; h.cost -= avg * q; h.qty -= q; h.fees += f; h.taxes += tx; fees += f; taxes += tx; return 0; }
      if (x.type === 'DIV') { cash += amt; h.div += amt; return 0; }
      if (x.type === 'STOCKDIV') { h.qty = Math.floor(h.qty * (1 + (+x.ratio || 0))); return 0; }
      errors.push('Loại giao dịch không hỗ trợ: ' + x.type);
      return null;
    };
    const start = list.length ? list[0].date : null;
    const days = dates.filter((d) => start && d >= start);
    let prevNav = null;
    days.forEach((d, k) => {
      let flow = 0;
      while (ti < list.length && list[ti].date <= d) {
        const x = list[ti++], r = apply(x);
        if (r !== null) { applied.push(x); flow += r; if (x.type === 'DEPOSIT' || x.type === 'WITHDRAW') flowsX.push({ date: d, cf: -r }); }
      }
      let mv = 0;
      Object.entries(pos).forEach(([t, h]) => { if (h.qty > 0) { const p = px(t, d); if (isNum(p)) mv += h.qty * p; } });
      const nav = cash + mv;
      const r = prevNav > 0 ? (nav - flow) / prevNav - 1 : null;
      const row = { d, nav, cash, mv, flow, r };
      if (opts.positions) { row.pos = {}; Object.entries(pos).forEach(([t, h]) => { if (h.qty > 0) row.pos[t] = h.qty; }); } // dùng cho Performance Attribution
      series.push(row);
      prevNav = nav;
    });
    const last = series[series.length - 1];
    // TWR: nối các lợi suất ngày đã loại dòng tiền
    let twr = 1;
    series.forEach((s) => { if (isNum(s.r)) twr *= 1 + s.r; });
    const years = series.length > 1 ? E.dayDiff(series[0].d, last.d) / 365.25 : 0;
    const mwr = last && flowsX.length ? E.tvm.xirr(flowsX.concat([{ date: last.d, cf: last.nav }])) : null;
    const lastD = last ? last.d : null;
    const holdings = Object.entries(pos).map(([t, h]) => { const p = lastD ? px(t, lastD) : null, mv = isNum(p) ? h.qty * p : null; return { ticker: t, qty: h.qty, avg: h.qty > 0 ? h.cost / h.qty : null, price: p, mv, cost: h.cost, unreal: isNum(mv) ? mv - h.cost : null, realized: h.realized, div: h.div, fees: h.fees, taxes: h.taxes, pnl: (isNum(mv) ? mv - h.cost : 0) + h.realized + h.div, weight: last && isNum(mv) && last.nav > 0 ? mv / last.nav : null }; });
    const totalPnl = last ? last.nav - deposits + withdrawals : 0;
    holdings.forEach((h) => (h.contrib = totalPnl !== 0 ? h.pnl / totalPnl : null));
    return { series, holdings, cash, deposits, withdrawals, fees, taxes, errors, applied, twr: twr - 1, twrAnn: years > 0 ? Math.pow(twr, 1 / years) - 1 : null, years, mwr, totalPnl, nav: last ? last.nav : 0, otherPnl: totalPnl - holdings.reduce((s, h) => s + h.pnl, 0) };
  }

  /* -------- Rủi ro -------- */
  function returnsMatrix(tickers, getBars, dates) {
    const px = priceBook(getBars);
    const M = tickers.map((t) => { const c = dates.map((d) => px(t, d)); return c.slice(1).map((v, i) => (isNum(v) && isNum(c[i]) && c[i] > 0 ? v / c[i] - 1 : 0)); });
    return M;
  }
  const covMat = (R) => R.map((a) => R.map((b) => covariance(a, b)));
  const mv = (S, w) => S.map((row) => row.reduce((s, x, j) => s + x * w[j], 0));
  const dot = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0);
  function risk(w, R, idxR, nav) {
    const S = covMat(R), Sw = mv(S, w), v = dot(w, Sw), sd = Math.sqrt(v);
    const vols = S.map((r, i) => Math.sqrt(r[i]) * Math.sqrt(252));
    const corr = S.map((r, i) => r.map((x, j) => x / Math.sqrt(S[i][i] * S[j][j])));
    const betas = R.map((r) => (idxR ? covariance(r, idxR) / E.variance(idxR) : null));
    const p = R[0].map((_, t) => R.reduce((s, r, i) => s + w[i] * r[t], 0));
    const sorted = p.slice().sort((a, b) => a - b);
    const var95 = -percentile(sorted, 0.05), var99 = -percentile(sorted, 0.01);
    const es95 = -mean(sorted.filter((x) => x <= -var95)), es99 = -mean(sorted.filter((x) => x <= -var99));
    const mu = mean(p), pv95 = -(mu - 1.6449 * sd), pv99 = -(mu - 2.3263 * sd);
    const rc = w.map((x, i) => (sd > 0 ? (x * Sw[i]) / sd : 0)), rcPct = rc.map((x) => (sd > 0 ? x / sd : 0));
    const hhi = w.reduce((s, x) => s + x * x, 0);
    let worst = { r: 0, from: 0 };
    for (let t = 0; t + 20 <= p.length; t++) { const r = p.slice(t, t + 20).reduce((a, x) => a * (1 + x), 1) - 1; if (r < worst.r) worst = { r, from: t }; }
    return { S, corr, vols, betas, portVol: sd * Math.sqrt(252), portBeta: betas.every(isNum) ? dot(w, betas) : null, var95, var99, es95, es99, pv95, pv99, nav, rc, rcPct, hhi, effN: hhi > 0 ? 1 / hhi : null, worst20: worst, n: p.length, p };
  }
  function lookThrough(positions, holdingsOf) {
    // positions: [{ticker, weight}] ; holdingsOf(t) → [[ticker, w], ...] hoặc null
    const exp = {}, src = {};
    positions.forEach((p) => {
      const h = holdingsOf(p.ticker);
      if (!h) { exp[p.ticker] = (exp[p.ticker] || 0) + p.weight; (src[p.ticker] = src[p.ticker] || []).push('trực tiếp'); return; }
      let covered = 0;
      h.forEach(([t, w]) => { exp[t] = (exp[t] || 0) + p.weight * w; covered += w; (src[t] = src[t] || []).push('qua ' + p.ticker); });
      if (covered < 0.999) { const k = 'Tài sản khác trong ' + p.ticker; exp[k] = (exp[k] || 0) + p.weight * (1 - covered); src[k] = ['phần chưa công bố/không phải cổ phiếu'] ; }
    });
    return Object.entries(exp).map(([t, w]) => ({ ticker: t, weight: w, via: [...new Set(src[t])].join(', ') })).sort((a, b) => b.weight - a.weight);
  }
  function overlap(a, b) { const m = new Map(a); return b.reduce((s, [t, w]) => s + (m.has(t) ? Math.min(w, m.get(t)) : 0), 0); }

  /* -------- Tối ưu hóa (long-only, giới hạn tỷ trọng tối đa) -------- */
  function project(v, cap) {
    cap = Math.max(cap, 1 / v.length);
    let lo = Math.min(...v) - 1, hi = Math.max(...v);
    for (let it = 0; it < 100; it++) { const t = (lo + hi) / 2, s = v.reduce((a, x) => a + Math.min(Math.max(x - t, 0), cap), 0); if (s > 1) lo = t; else hi = t; }
    const t = (lo + hi) / 2, w = v.map((x) => Math.min(Math.max(x - t, 0), cap)), s = w.reduce((a, b) => a + b, 0);
    return w.map((x) => x / s);
  }
  // Giải max q·μᵀw − wᵀΣw trên tập {w ≥ 0, Σw = 1, w ≤ cap} bằng gradient chiếu; q = 0 → Minimum Variance
  function solveQ(S, mu, q, cap, w0) {
    const n = S.length, L = 2 * Math.max(...S.map((r) => r.reduce((a, x) => a + Math.abs(x), 0)), 1e-12);
    let w = w0 ? w0.slice() : project(Array(n).fill(1 / n), cap);
    for (let it = 0; it < 4000; it++) {
      const Sw = mv(S, w), g = Sw.map((x, i) => 2 * x - q * mu[i]);
      const nw = project(w.map((x, i) => x - g[i] / L), cap);
      const d = nw.reduce((a, x, i) => a + Math.abs(x - w[i]), 0);
      w = nw;
      if (d < 1e-12) break;
    }
    return w;
  }
  const solveMinVar = (S, cap) => solveQ(S, S.map(() => 0), 0, cap);
  function maxSharpe(mu, S, rf, cap) {
    const scale = S.reduce((a, r, i) => a + r[i], 0) / (mu.reduce((a, m) => a + Math.abs(m), 0) / mu.length || 1);
    const sh = (w) => (dot(w, mu) - rf) / Math.sqrt(dot(w, mv(S, w)));
    const qs = Array.from({ length: 40 }, (_, k) => scale * Math.pow(10, -3 + (k * 5) / 39));
    let best = { q: 0, w: solveMinVar(S, cap) }, bs = sh(best.w), bk = -1;
    qs.forEach((q, k) => { const w = solveQ(S, mu, q, cap); const v = sh(w); if (v > bs) { bs = v; best = { q, w }; bk = k; } });
    if (bk >= 0) { // tinh chỉnh bằng golden-section trên q
      let a = bk > 0 ? qs[bk - 1] : 0, b = bk < qs.length - 1 ? qs[bk + 1] : qs[bk] * 2;
      const gr = (Math.sqrt(5) - 1) / 2;
      for (let it = 0; it < 40; it++) { const c = b - gr * (b - a), d = a + gr * (b - a); if (sh(solveQ(S, mu, c, cap)) > sh(solveQ(S, mu, d, cap))) b = d; else a = c; }
      const w = solveQ(S, mu, (a + b) / 2, cap); if (sh(w) > bs) best = { q: (a + b) / 2, w };
    }
    return best.w;
  }
  function riskParity(S) {
    const n = S.length;
    let w = S.map((r, i) => 1 / Math.sqrt(r[i]));
    let sw = w.reduce((a, b) => a + b, 0); w = w.map((x) => x / sw);
    for (let it = 0; it < 2000; it++) {
      const Sw = mv(S, w), v = dot(w, Sw), rc = w.map((x, i) => x * Sw[i]);
      w = w.map((x, i) => x * Math.sqrt(v / n / rc[i]));
      sw = w.reduce((a, b) => a + b, 0); w = w.map((x) => x / sw);
    }
    return w;
  }
  function optimize(mu, S, rf, cap, names) {
    const port = (w) => ({ w, ret: dot(w, mu), vol: Math.sqrt(dot(w, mv(S, w))), sharpe: (dot(w, mu) - rf) / Math.sqrt(dot(w, mv(S, w))) });
    const mvP = port(solveMinVar(S, cap)), msP = port(maxSharpe(mu, S, rf, cap)), rpP = port(riskParity(S)), eqP = port(project(Array(mu.length).fill(1 / mu.length), 1));
    // Lợi nhuận tối đa khả thi với giới hạn tỷ trọng: dồn tỷ trọng vào tài sản có μ cao nhất
    const order = mu.map((m, i) => [m, i]).sort((a, b) => b[0] - a[0]), wMax = Array(mu.length).fill(0);
    let left = 1; order.forEach(([, i]) => { const x = Math.min(Math.max(cap, 1 / mu.length), left); wMax[i] = x; left -= x; });
    const scale = S.reduce((a, r, i) => a + r[i], 0) / (mu.reduce((a, m) => a + Math.abs(m), 0) / mu.length || 1), frontier = [mvP];
    for (let k = 0; k < 24; k++) frontier.push(port(solveQ(S, mu, scale * Math.pow(10, -2 + (k * 4) / 23), cap)));
    frontier.push(port(wMax));
    frontier.sort((a, b) => a.vol - b.vol);
    return { minVar: mvP, maxSharpe: msP, riskParity: rpP, equal: eqP, frontier, names };
  }

  E.pfolio = { TYPES, priceBook, process, returnsMatrix, covMat, risk, lookThrough, overlap, project, solveQ, solveMinVar, maxSharpe, riskParity, optimize };
})(typeof window !== 'undefined' ? window : globalThis);
