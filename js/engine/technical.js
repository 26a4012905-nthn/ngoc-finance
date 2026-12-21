/* NFT Calculation Engine — Chỉ báo kỹ thuật
 * Chuỗi đầu ra cùng độ dài với đầu vào; giai đoạn chưa đủ dữ liệu trả về null (không phải 0).
 * Có hàm trace* để hiển thị từng bước tính tại một phiên cụ thể.
 */
(function (G) {
  'use strict';
  const NFT = G.NFT, E = NFT.engine;
  const { isNum, fmt, result, fail, inp } = E;

  function sma(x, n) {
    const out = Array(x.length).fill(null);
    let s = 0;
    for (let i = 0; i < x.length; i++) {
      s += x[i];
      if (i >= n) s -= x[i - n];
      if (i >= n - 1) out[i] = s / n;
    }
    return out;
  }
  // EMA khởi tạo bằng SMA của n giá trị hợp lệ đầu tiên; α = 2/(n+1)
  function ema(x, n) {
    const out = Array(x.length).fill(null), a = 2 / (n + 1);
    let start = x.findIndex(isNum);
    if (start < 0 || x.length - start < n) return out;
    let s = 0;
    for (let i = start; i < start + n; i++) s += x[i];
    let prev = s / n;
    out[start + n - 1] = prev;
    for (let i = start + n; i < x.length; i++) { prev = x[i] * a + prev * (1 - a); out[i] = prev; }
    return out;
  }
  // RSI làm mượt Wilder
  function rsi(c, n = 14) {
    const out = Array(c.length).fill(null), ag = Array(c.length).fill(null), al = Array(c.length).fill(null);
    if (c.length <= n) return { rsi: out, avgGain: ag, avgLoss: al };
    let g = 0, l = 0;
    for (let i = 1; i <= n; i++) { const d = c[i] - c[i - 1]; if (d > 0) g += d; else l -= d; }
    g /= n; l /= n; ag[n] = g; al[n] = l;
    out[n] = l === 0 ? (g === 0 ? 50 : 100) : 100 - 100 / (1 + g / l);
    for (let i = n + 1; i < c.length; i++) {
      const d = c[i] - c[i - 1];
      g = (g * (n - 1) + Math.max(d, 0)) / n;
      l = (l * (n - 1) + Math.max(-d, 0)) / n;
      ag[i] = g; al[i] = l;
      out[i] = l === 0 ? (g === 0 ? 50 : 100) : 100 - 100 / (1 + g / l);
    }
    return { rsi: out, avgGain: ag, avgLoss: al };
  }
  function macd(c, f = 12, s = 26, sig = 9) {
    const ef = ema(c, f), es = ema(c, s);
    const line = c.map((_, i) => (isNum(ef[i]) && isNum(es[i]) ? ef[i] - es[i] : null));
    const signal = ema(line, sig);
    const hist = line.map((v, i) => (isNum(v) && isNum(signal[i]) ? v - signal[i] : null));
    return { emaFast: ef, emaSlow: es, line, signal, hist };
  }
  // Bollinger: độ lệch chuẩn tổng thể (population) của n giá đóng cửa
  function bollinger(c, n = 20, k = 2) {
    const mid = sma(c, n), up = Array(c.length).fill(null), lo = Array(c.length).fill(null), sd = Array(c.length).fill(null);
    for (let i = n - 1; i < c.length; i++) {
      let s = 0;
      for (let j = i - n + 1; j <= i; j++) s += (c[j] - mid[i]) ** 2;
      sd[i] = Math.sqrt(s / n); up[i] = mid[i] + k * sd[i]; lo[i] = mid[i] - k * sd[i];
    }
    return { mid, up, lo, sd };
  }
  function trueRange(h, l, c) { return h.map((_, i) => (i === 0 ? h[0] - l[0] : Math.max(h[i] - l[i], Math.abs(h[i] - c[i - 1]), Math.abs(l[i] - c[i - 1])))); }
  // ATR Wilder: ATR đầu = trung bình n TR đầu tiên (TR từ phiên 2), sau đó làm mượt
  function atr(h, l, c, n = 14) {
    const tr = trueRange(h, l, c), out = Array(c.length).fill(null);
    if (c.length <= n) return { atr: out, tr };
    let s = 0;
    for (let i = 1; i <= n; i++) s += tr[i];
    let prev = s / n; out[n] = prev;
    for (let i = n + 1; i < c.length; i++) { prev = (prev * (n - 1) + tr[i]) / n; out[i] = prev; }
    return { atr: out, tr };
  }
  function obv(c, v) { const out = [0]; for (let i = 1; i < c.length; i++) out.push(out[i - 1] + (c[i] > c[i - 1] ? v[i] : c[i] < c[i - 1] ? -v[i] : 0)); return out; }
  // Đỉnh/đáy swing theo quy tắc: cao/thấp nhất trong cửa sổ ±k phiên
  function swings(h, l, k = 5) {
    const hi = [], lo = [];
    for (let i = k; i < h.length - k; i++) {
      let isH = true, isL = true;
      for (let j = i - k; j <= i + k; j++) { if (h[j] > h[i]) isH = false; if (l[j] < l[i]) isL = false; }
      if (isH) hi.push(i); if (isL) lo.push(i);
    }
    return { hi, lo };
  }

  function summary(bars, P) {
    P = P || {};
    const c = bars.map((b) => b.c), h = bars.map((b) => b.h), l = bars.map((b) => b.l), v = bars.map((b) => b.v), n = c.length - 1;
    const s20 = sma(c, 20), s50 = sma(c, 50), s200 = sma(c, 200), r = rsi(c, 14).rsi, m = macd(c), a = atr(h, l, c, 14).atr, vma = sma(v, 20);
    const items = [];
    const slope = (arr, k) => (isNum(arr[n]) && isNum(arr[n - k]) ? (arr[n] - arr[n - k]) / arr[n - k] : null);
    const trend = (ma, name, k) => {
      if (!isNum(ma[n])) return { label: 'Chưa đủ dữ liệu ' + name, state: 'na', why: 'Cần ít nhất ' + name.replace(/\D/g, '') + ' phiên.' };
      const sl = slope(ma, k), above = c[n] > ma[n];
      const state = above && sl > 0 ? 'up' : !above && sl < 0 ? 'down' : 'side';
      return { label: { up: 'Tăng', down: 'Giảm', side: 'Đi ngang / chưa rõ' }[state], state, why: 'Giá đóng cửa ' + fmt(c[n], 0) + (above ? ' > ' : ' ≤ ') + name + ' ' + fmt(ma[n], 0) + '; độ dốc ' + name + ' ' + k + ' phiên: ' + (isNum(sl) ? fmt(sl * 100, 2) + '%' : 'N/A') + '. Quy tắc: Tăng nếu giá > MA và MA dốc lên; Giảm nếu giá < MA và MA dốc xuống.' };
    };
    items.push(Object.assign({ k: 'Xu hướng ngắn hạn (MA20)' }, trend(s20, 'MA20', 5)));
    items.push(Object.assign({ k: 'Xu hướng trung hạn (MA50)' }, trend(s50, 'MA50', 10)));
    items.push(Object.assign({ k: 'Xu hướng dài hạn (MA200)' }, trend(s200, 'MA200', 20)));
    if (isNum(r[n])) items.push({ k: 'Động lượng (RSI 14)', label: r[n] > 60 ? 'Mạnh' : r[n] < 40 ? 'Yếu' : 'Trung tính', state: r[n] > 60 ? 'up' : r[n] < 40 ? 'down' : 'side', why: 'RSI = ' + fmt(r[n], 1) + '. Ngưỡng 40/60 dùng để mô tả, không phải tín hiệu mua/bán tự động.' });
    if (isNum(m.hist[n])) items.push({ k: 'MACD', label: m.line[n] > m.signal[n] ? 'MACD trên Signal' : 'MACD dưới Signal', state: m.line[n] > m.signal[n] ? 'up' : 'down', why: 'MACD ' + fmt(m.line[n], 1) + ' vs Signal ' + fmt(m.signal[n], 1) + '; Histogram ' + fmt(m.hist[n], 1) + '. Trùng thông tin với xu hướng MA — không cộng điểm hai lần.' });
    if (isNum(a[n])) items.push({ k: 'Biến động (ATR 14)', label: fmt((a[n] / c[n]) * 100, 2) + '% giá', state: 'side', why: 'ATR = ' + fmt(a[n], 0) + ' đồng, bằng ' + fmt((a[n] / c[n]) * 100, 2) + '% giá đóng cửa.' });
    if (isNum(vma[n])) items.push({ k: 'Thanh khoản (RVOL)', label: fmt(v[n] / vma[n], 2) + ' lần TB20', state: v[n] / vma[n] > 1.5 ? 'up' : 'side', why: 'KL phiên cuối ' + fmt(v[n], 0) + ' / KL trung bình 20 phiên ' + fmt(vma[n], 0) + '.' });
    const sw = swings(h, l, 5);
    const lastHi = sw.hi.slice(-2), lastLo = sw.lo.slice(-2);
    let struct = 'Chưa đủ đỉnh/đáy swing';
    if (lastHi.length === 2 && lastLo.length === 2) {
      const hh = h[lastHi[1]] > h[lastHi[0]], hl = l[lastLo[1]] > l[lastLo[0]];
      struct = (hh ? 'Higher High' : 'Lower High') + ' + ' + (hl ? 'Higher Low' : 'Lower Low');
      items.push({ k: 'Cấu trúc giá (swing ±5)', label: struct, state: hh && hl ? 'up' : !hh && !hl ? 'down' : 'side', why: 'Hai đỉnh gần nhất: ' + fmt(h[lastHi[0]], 0) + ' → ' + fmt(h[lastHi[1]], 0) + '; hai đáy gần nhất: ' + fmt(l[lastLo[0]], 0) + ' → ' + fmt(l[lastLo[1]], 0) + '.' });
    }
    const supports = sw.lo.filter((i) => l[i] < c[n]).slice(-3).map((i) => ({ i, p: l[i], d: bars[i].d }));
    const resist = sw.hi.filter((i) => h[i] > c[n]).slice(-3).map((i) => ({ i, p: h[i], d: bars[i].d }));
    const conflicts = [];
    const st = items.filter((x) => x.state === 'up' || x.state === 'down');
    if (st.some((x) => x.state === 'up') && st.some((x) => x.state === 'down')) conflicts.push('Có tín hiệu mâu thuẫn giữa các khung/chỉ báo: ' + st.map((x) => x.k + ' = ' + x.label).join('; ') + '.');
    return { items, supports, resist, conflicts, last: bars[n], atr: a[n] };
  }

  // ---- Truy vết từng bước tại phiên i ----
  function traceSMA(c, d, n, i) {
    if (i < n - 1) return fail({ name: 'SMA(' + n + ')', formula: 'SMA(n) = Tổng giá đóng cửa n phiên / n' }, 'Chưa đủ ' + n + ' phiên dữ liệu tại phiên này.');
    const w = c.slice(i - n + 1, i + 1), s = w.reduce((a, b) => a + b, 0);
    return result({ name: 'SMA(' + n + ') tại ' + d[i], value: s / n, unit: 'đồng', formula: 'SMA(n) = (P₁ + P₂ + … + Pₙ) / n', inputs: w.map((x, k) => inp('Đóng cửa ' + d[i - n + 1 + k], x, 'đồng')), steps: ['Tổng ' + n + ' giá đóng cửa = ' + fmt(s, 0), 'SMA = ' + fmt(s, 0) + ' / ' + n + ' = ' + fmt(s / n, 2)] });
  }
  function traceEMA(c, d, n, i) {
    const e = ema(c, n), a = 2 / (n + 1);
    if (!isNum(e[i])) return fail({ name: 'EMA(' + n + ')' }, 'Chưa đủ dữ liệu.');
    const steps = ['α = 2 / (' + n + ' + 1) = ' + fmt(a, 4), 'Khởi tạo: EMA tại phiên thứ ' + n + ' = SMA(' + n + ') = ' + fmt(e[n - 1], 2)];
    if (i > n - 1) steps.push('EMA(' + d[i] + ') = ' + fmt(c[i], 0) + ' × ' + fmt(a, 4) + ' + ' + fmt(e[i - 1], 2) + ' × ' + fmt(1 - a, 4) + ' = ' + fmt(e[i], 2));
    return result({ name: 'EMA(' + n + ') tại ' + d[i], value: e[i], unit: 'đồng', formula: 'EMA(t) = P(t) × α + EMA(t−1) × (1 − α), α = 2/(n+1)', inputs: [inp('Giá đóng cửa phiên', c[i], 'đồng'), inp('EMA phiên trước', e[i - 1], 'đồng')], steps });
  }
  function traceRSI(c, d, n, i) {
    const R = rsi(c, n);
    if (!isNum(R.rsi[i])) return fail({ name: 'RSI(' + n + ')' }, 'Chưa đủ ' + (n + 1) + ' phiên để tính RSI.');
    const ch = c[i] - c[i - 1];
    const steps = ['1. Thay đổi giá phiên: ' + fmt(c[i], 0) + ' − ' + fmt(c[i - 1], 0) + ' = ' + fmt(ch, 0), '2. Mức tăng = ' + fmt(Math.max(ch, 0), 0) + '; mức giảm = ' + fmt(Math.max(-ch, 0), 0)];
    if (i > n) steps.push('3. Avg Gain (Wilder) = (' + fmt(R.avgGain[i - 1], 2) + ' × ' + (n - 1) + ' + ' + fmt(Math.max(ch, 0), 0) + ') / ' + n + ' = ' + fmt(R.avgGain[i], 2), '4. Avg Loss (Wilder) = (' + fmt(R.avgLoss[i - 1], 2) + ' × ' + (n - 1) + ' + ' + fmt(Math.max(-ch, 0), 0) + ') / ' + n + ' = ' + fmt(R.avgLoss[i], 2));
    else steps.push('3–4. Phiên khởi tạo: Avg Gain/Loss = trung bình giản đơn ' + n + ' thay đổi đầu tiên = ' + fmt(R.avgGain[i], 2) + ' / ' + fmt(R.avgLoss[i], 2));
    if (R.avgLoss[i] === 0) steps.push('5–6. Avg Loss = 0 → RS không xác định; quy ước RSI = 100');
    else steps.push('5. RS = ' + fmt(R.avgGain[i], 2) + ' / ' + fmt(R.avgLoss[i], 2) + ' = ' + fmt(R.avgGain[i] / R.avgLoss[i], 4), '6. RSI = 100 − 100 / (1 + RS) = ' + fmt(R.rsi[i], 2));
    return result({ name: 'RSI(' + n + ') tại ' + d[i], value: R.rsi[i], formula: 'RSI = 100 − 100/(1 + RS); RS = Avg Gain / Avg Loss (làm mượt Wilder)', inputs: [inp('Đóng cửa phiên', c[i], 'đồng'), inp('Đóng cửa phiên trước', c[i - 1], 'đồng')], steps, warnings: ['RSI > 70 không đồng nghĩa phải bán; RSI < 30 không đồng nghĩa phải mua.'] });
  }
  function traceMACD(c, d, f, s, sg, i) {
    const M = macd(c, f, s, sg);
    if (!isNum(M.line[i])) return fail({ name: 'MACD' }, 'Chưa đủ ' + s + ' phiên để tính EMA chậm.');
    const steps = ['EMA(' + f + ') = ' + fmt(M.emaFast[i], 2), 'EMA(' + s + ') = ' + fmt(M.emaSlow[i], 2), 'MACD = ' + fmt(M.emaFast[i], 2) + ' − ' + fmt(M.emaSlow[i], 2) + ' = ' + fmt(M.line[i], 2)];
    if (isNum(M.signal[i])) steps.push('Signal = EMA(' + sg + ') của MACD = ' + fmt(M.signal[i], 2), 'Histogram = ' + fmt(M.line[i], 2) + ' − ' + fmt(M.signal[i], 2) + ' = ' + fmt(M.hist[i], 2));
    else steps.push('Signal chưa đủ ' + sg + ' giá trị MACD để khởi tạo.');
    return result({ name: 'MACD(' + f + ',' + s + ',' + sg + ') tại ' + d[i], value: M.line[i], formula: 'MACD = EMA(' + f + ') − EMA(' + s + '); Signal = EMA(' + sg + ') của MACD; Histogram = MACD − Signal', steps });
  }
  function traceBB(c, d, n, k, i) {
    const B = bollinger(c, n, k);
    if (!isNum(B.mid[i])) return fail({ name: 'Bollinger' }, 'Chưa đủ ' + n + ' phiên.');
    return result({ name: 'Bollinger(' + n + ',' + k + ') tại ' + d[i], value: B.mid[i], formula: 'Giữa = SMA(n); Trên/Dưới = SMA(n) ± k × σ (σ: độ lệch chuẩn tổng thể n giá đóng cửa)', steps: ['SMA(' + n + ') = ' + fmt(B.mid[i], 2), 'σ = √[Σ(Pᵢ − SMA)² / ' + n + '] = ' + fmt(B.sd[i], 2), 'Dải trên = ' + fmt(B.mid[i], 2) + ' + ' + k + ' × ' + fmt(B.sd[i], 2) + ' = ' + fmt(B.up[i], 2), 'Dải dưới = ' + fmt(B.mid[i], 2) + ' − ' + k + ' × ' + fmt(B.sd[i], 2) + ' = ' + fmt(B.lo[i], 2)] });
  }
  function traceATR(h, l, c, d, n, i) {
    const A = atr(h, l, c, n);
    if (!isNum(A.atr[i])) return fail({ name: 'ATR' }, 'Chưa đủ dữ liệu.');
    const steps = ['True Range = max(' + fmt(h[i] - l[i], 0) + '; |' + fmt(h[i], 0) + ' − ' + fmt(c[i - 1], 0) + '|; |' + fmt(l[i], 0) + ' − ' + fmt(c[i - 1], 0) + '|) = ' + fmt(A.tr[i], 0)];
    if (i > n) steps.push('ATR (Wilder) = (' + fmt(A.atr[i - 1], 2) + ' × ' + (n - 1) + ' + ' + fmt(A.tr[i], 0) + ') / ' + n + ' = ' + fmt(A.atr[i], 2));
    else steps.push('Phiên khởi tạo: ATR = trung bình ' + n + ' TR đầu = ' + fmt(A.atr[i], 2));
    return result({ name: 'ATR(' + n + ') tại ' + d[i], value: A.atr[i], unit: 'đồng', formula: 'TR = max(H − L; |H − C₋₁|; |L − C₋₁|); ATR làm mượt Wilder', steps });
  }
  function validateOHLCV(bars) {
    const issues = [];
    bars.forEach((b, i) => {
      if (![b.o, b.h, b.l, b.c, b.v].every(isNum)) issues.push('Dòng ' + (i + 1) + ' (' + b.d + '): thiếu giá trị.');
      else if (b.h < Math.max(b.o, b.c) || b.l > Math.min(b.o, b.c) || b.l <= 0) issues.push('Dòng ' + (i + 1) + ' (' + b.d + '): OHLC không hợp lệ (High < max(O,C) hoặc Low > min(O,C)).');
      if (i > 0 && b.d <= bars[i - 1].d) issues.push('Dòng ' + (i + 1) + ': ngày không tăng dần hoặc trùng lặp.');
    });
    return issues;
  }


  /* v1.7.0: Mục tiêu giá đo theo mô hình vai – đầu – vai (measured move, Murphy/Edwards & Magee).
   *  Đỉnh: mục tiêu = đường cổ − (đỉnh đầu − đường cổ). Đáy: mục tiêu = đường cổ + (đường cổ − đáy đầu). */
  function hsTarget(head, neck, bottom) {
    const { result, fail, inp, isNum, fmt } = E;
    const base = { name: 'Mục tiêu giá mô hình ' + (bottom ? 'đáy' : 'đỉnh') + ' vai – đầu – vai', unit: 'đồng', formula: bottom ? 'Mục tiêu = Đường cổ + (Đường cổ − Đáy đầu)' : 'Mục tiêu = Đường cổ − (Đỉnh đầu − Đường cổ)',
      inputs: [inp(bottom ? 'Đáy đầu' : 'Đỉnh đầu', head), inp('Đường cổ (neckline)', neck)] };
    if (![head, neck].every(isNum) || !(head > 0 && neck > 0)) return fail(base, 'Cần giá đầu và đường cổ > 0.');
    if (bottom ? head >= neck : head <= neck) return fail(base, bottom ? 'Đáy đầu phải thấp hơn đường cổ.' : 'Đỉnh đầu phải cao hơn đường cổ.');
    const h = Math.abs(head - neck), v = bottom ? neck + h : neck - h;
    if (v <= 0) return fail(base, 'Mục tiêu tính ra ≤ 0: mô hình không dùng được.');
    return result(Object.assign(base, { value: v, steps: ['Chiều cao mô hình = |' + fmt(head) + ' − ' + fmt(neck) + '| = ' + fmt(h), 'Mục tiêu = ' + fmt(neck) + (bottom ? ' + ' : ' − ') + fmt(h) + ' = ' + fmt(v)],
      assumptions: ['Mô hình đã hoàn thành: giá đóng cửa vượt đường cổ, khối lượng xác nhận'], warnings: ['Mục tiêu đo là quy ước thực hành, không phải dự báo chắc chắn; nhiều mô hình thất bại.'] }));
  }

  E.technical = { hsTarget, sma, ema, rsi, macd, bollinger, atr, trueRange, obv, swings, summary, traceSMA, traceEMA, traceRSI, traceMACD, traceBB, traceATR, validateOHLCV };
})(typeof window !== 'undefined' ? window : globalThis);
