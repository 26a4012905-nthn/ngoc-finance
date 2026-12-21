/* NFT Calculation Engine — So sánh các sản phẩm đầu tư (Giai đoạn 3)
 * Đưa cổ phiếu, ETF, chứng chỉ quỹ, chỉ số và tiền gửi về cùng một lịch ngày, cùng kỳ, cùng Rf rồi tính
 * các chỉ tiêu hiệu suất/rủi ro bằng E.performance.seriesStats (đã kiểm thử) để so sánh công bằng.
 */
(function (G) {
  'use strict';
  const NFT = G.NFT, E = NFT.engine;
  const { isNum, fmt, pct, result, fail, inp, dayDiff } = E;

  /* Chuỗi giá trị tiền gửi lãi suất cố định, ghép lãi theo ngày thực tế/365: V(t) = 100 × (1 + r)^(ngày/365) */
  function depositSeries(dates, rate) {
    return dates.map((d) => 100 * Math.pow(1 + rate, dayDiff(dates[0], d) / 365));
  }
  /* Căn chỉnh theo lịch chung: lấy giá đóng cửa gần nhất ≤ ngày (không nhìn trước) */
  function align(dates, bars) {
    if (!bars || !bars.length) return null;
    let k = -1;
    return dates.map((d) => { while (k + 1 < bars.length && bars[k + 1].d <= d) k++; return k >= 0 ? bars[k].c : null; });
  }

  /* items: [{ code, name, kind, vals[] (cùng lịch với dates), fee, adtv }], bench: vals[] hoặc null */
  function compare(dates, items, bench, rf, ppy) {
    ppy = ppy || 252;
    const rows = items.map((it) => {
      const base = { name: it.code };
      const firstOk = it.vals ? it.vals.findIndex((v) => v > 0) : -1;
      if (firstOk !== 0 || it.vals.some((v) => !(v > 0))) {
        const f = fail(base, 'Không có dữ liệu giá/NAV liên tục cho toàn bộ kỳ so sánh (bắt đầu ' + E.dmy(dates[0]) + ').');
        return { code: it.code, name: it.name, kind: it.kind, valid: false, why: f.warnings[0], total: f, cagr: f, vol: f, sharpe: f, sortino: f, mdd: f, beta: f, corr: f };
      }
      const s = E.performance.seriesStats(dates, it.vals, it.isBench ? null : bench, rf, ppy);
      const src = it.kind + (it.demo ? ' · DEMO' : '');
      const R = (name, value, unit, formula, steps, w) => result({ name: name + ' — ' + it.code, unit, value, formula, steps, inputs: [inp('Sản phẩm', it.code + ' — ' + it.name, '', src), inp('Kỳ', E.dmy(dates[0]) + ' → ' + E.dmy(dates[dates.length - 1])), inp('Số quan sát', s.n), inp('Rf', rf)], warnings: w || [] });
      const r = { code: it.code, name: it.name, kind: it.kind, valid: true, fee: it.fee, adtv: it.adtv, stats: s };
      r.total = R('Tổng lợi nhuận', s.total, '%', 'Giá trị cuối / Giá trị đầu − 1', [fmt(it.vals[s.n - 1], 2) + ' / ' + fmt(it.vals[0], 2) + ' − 1 = ' + pct(s.total, 2)]);
      r.cagr = R('CAGR', s.cagr, '%', 'CAGR = (Giá trị cuối / Giá trị đầu)^(1/năm) − 1', ['Số năm = ' + fmt(s.years, 3), 'CAGR = (1 + ' + pct(s.total, 2) + ')^(1/' + fmt(s.years, 3) + ') − 1 = ' + pct(s.cagr, 2)]);
      r.vol = R('Độ biến động năm', s.vol, '%', 'σ(lợi suất ngày) × √' + ppy, ['σ ngày × √' + ppy + ' = ' + pct(s.vol, 2)], it.kind === 'Tiền gửi' ? ['Tiền gửi lãi suất cố định: độ biến động ≈ 0 theo cách tính (không phản ánh rủi ro tín dụng của ngân hàng).'] : []);
      r.sharpe = s.vol > 1e-9 ? R('Sharpe', s.sharpe, '', '(TB lợi suất năm hóa − Rf) / σ năm', ['(' + pct(s.annMean, 2) + ' − ' + pct(rf, 2) + ') / ' + pct(s.vol, 2) + ' = ' + fmt(s.sharpe, 3)]) : fail(base, 'Độ biến động bằng 0: Sharpe không xác định.');
      r.sortino = isNum(s.sortino) ? R('Sortino', s.sortino, '', '(TB lợi suất năm hóa − Rf) / Downside deviation', ['(' + pct(s.annMean, 2) + ' − ' + pct(rf, 2) + ') / ' + pct(s.downsideDev, 2) + ' = ' + fmt(s.sortino, 3)]) : fail(base, 'Không có phiên lợi suất dưới Rf: Sortino không xác định.');
      r.mdd = R('Maximum Drawdown', s.mdd.mdd, '%', 'min(Giá trị / Đỉnh trước đó − 1)', ['MDD = ' + pct(s.mdd.mdd, 2) + (s.mdd.mdd < 0 ? ' (đỉnh ' + E.dmy(s.mdd.peakDate) + ' → đáy ' + E.dmy(s.mdd.troughDate) + ')' : '')]);
      if (s.bench) {
        r.beta = R('Beta so với benchmark', s.bench.beta, '', 'β = Cov(R, Rb) / Var(Rb)', ['β = ' + fmt(s.bench.beta, 3)]);
        const sb = E.stdev(s.bench ? bench.slice(1).map((v, i) => v / bench[i] - 1) : []), sr = E.stdev(s.rets), corr = s.bench.beta * sb / sr;
        r.corr = sr > 0 ? R('Tương quan với benchmark', corr, '', 'ρ = β × σb / σ', ['ρ = ' + fmt(s.bench.beta, 3) + ' × ' + pct(sb, 4) + ' / ' + pct(sr, 4) + ' = ' + fmt(corr, 3)]) : fail(base, 'σ = 0: tương quan không xác định.');
      } else { r.beta = fail(base, it.isBench ? 'Đây là benchmark.' : 'Không có benchmark.'); r.corr = r.beta; }
      if (it.kind === 'Tiền gửi') { // lãi cố định: biến động chỉ do lãi cộng dồn qua ngày nghỉ, không phải rủi ro thị trường
        const why = 'Sản phẩm lãi suất cố định: chỉ tiêu rủi ro thị trường không có ý nghĩa (biến động đo được chỉ do lãi cộng dồn qua cuối tuần).';
        r.sharpe = fail(base, why); r.sortino = fail(base, why); r.beta = fail(base, why); r.corr = fail(base, why);
      }
      return r;
    });
    const ok = rows.filter((r) => r.valid && r.kind !== 'Tiền gửi'); // không xếp hạng tiền gửi theo chỉ tiêu rủi ro thị trường
    const best = (k, hi) => { const v = ok.filter((r) => r[k].valid); if (!v.length) return null; return v.reduce((a, b) => ((hi ? b[k].value > a[k].value : b[k].value < a[k].value) ? b : a)).code; };
    return { rows, best: { cagr: best('cagr', true), vol: best('vol', false), sharpe: best('sharpe', true), mdd: best('mdd', true) } };
  }

  E.compare = { depositSeries, align, compare };
})(typeof window !== 'undefined' ? window : globalThis);
