/* NGOC FINANCE TERMINAL — Calculation Engine: core
 * Mọi phép tính trả về một "CalcResult" có thể truy vết:
 * { name, value, unit, formula, method, inputs[], steps[], intermediates{}, assumptions[], warnings[], valid, version }
 * Không phụ thuộc DOM: chạy được trong trình duyệt và Node (unit test).
 */
(function (G) {
  'use strict';
  const NFT = (G.NFT = G.NFT || {});
  const E = (NFT.engine = NFT.engine || {});
  E.VERSION = '1.10.0';

  const isNum = (x) => typeof x === 'number' && Number.isFinite(x);
  const cache = {};
  function fmt(x, d = 2) {
    if (!isNum(x)) return 'N/A';
    if (!cache[d]) cache[d] = new Intl.NumberFormat('vi-VN', { minimumFractionDigits: d, maximumFractionDigits: d });
    return cache[d].format(x);
  }
  const pct = (x, d = 2) => (isNum(x) ? fmt(x * 100, d) + '%' : 'N/A');
  const paren = (x, d = 2) => (isNum(x) && x < 0 ? '(' + fmt(x, d) + ')' : fmt(x, d));

  function result(o) {
    const r = Object.assign(
      { name: '', value: null, unit: '', formula: '', method: '', inputs: [], steps: [], intermediates: {}, assumptions: [], warnings: [], valid: true, version: E.VERSION, engine: 'NFT Calculation Engine', kind: 'calc' },
      o
    );
    r.warnings = (r.warnings || []).slice();
    if (typeof r.value === 'number' && !Number.isFinite(r.value)) {
      r.valid = false;
      r.value = null;
      r.warnings.push('Kết quả không hữu hạn (∞ hoặc NaN): không hiển thị như một kết quả tài chính hợp lệ.');
    }
    return r;
  }
  function fail(o, why) {
    const r = result(Object.assign({}, o, { value: null, valid: false }));
    r.warnings.push(why);
    return r;
  }
  function safeDiv(a, b, label) {
    if (!isNum(a) || !isNum(b)) return { ok: false, why: 'Thiếu dữ liệu đầu vào' + (label ? ' (' + label + ')' : '') + '.' };
    if (b === 0) return { ok: false, why: 'Mẫu số bằng 0' + (label ? ' (' + label + ')' : '') + ': không xác định.' };
    return { ok: true, v: a / b };
  }
  const inp = (label, value, unit, source) => ({ label, value, unit: unit || '', source: source || '' });

  // ---- thống kê ----
  const sum = (a) => a.reduce((s, x) => s + x, 0);
  const mean = (a) => (a.length ? sum(a) / a.length : NaN);
  function variance(a, sample = true) {
    const n = a.length;
    if (n < (sample ? 2 : 1)) return NaN;
    const m = mean(a);
    return sum(a.map((x) => (x - m) ** 2)) / (sample ? n - 1 : n);
  }
  const stdev = (a, sample = true) => Math.sqrt(variance(a, sample));
  function covariance(a, b) {
    const n = Math.min(a.length, b.length);
    if (n < 2) return NaN;
    const ma = mean(a.slice(0, n)), mb = mean(b.slice(0, n));
    let s = 0;
    for (let i = 0; i < n; i++) s += (a[i] - ma) * (b[i] - mb);
    return s / (n - 1);
  }
  function percentile(sorted, p) {
    if (!sorted.length) return NaN;
    const idx = (sorted.length - 1) * p, lo = Math.floor(idx), hi = Math.ceil(idx);
    return sorted[lo] + (sorted[hi] - sorted[lo]) * (idx - lo);
  }
  function median(a) {
    const s = a.filter(isNum).slice().sort((x, y) => x - y);
    return percentile(s, 0.5);
  }

  // ---- RNG tái lập được (mulberry32) ----
  function rng(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function randn(r) {
    let u = 0, v = 0;
    while (u === 0) u = r();
    while (v === 0) v = r();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  }

  // ---- tìm nghiệm ----
  function bisect(f, lo, hi, tol = 1e-12, maxIt = 400) {
    let flo = f(lo), fhi = f(hi);
    if (!isNum(flo) || !isNum(fhi)) return { ok: false };
    if (flo === 0) return { ok: true, x: lo, it: 0 };
    if (fhi === 0) return { ok: true, x: hi, it: 0 };
    if (flo * fhi > 0) return { ok: false };
    let mid = lo, it = 0;
    for (; it < maxIt; it++) {
      mid = (lo + hi) / 2;
      const fm = f(mid);
      if (!isNum(fm)) return { ok: false };
      if (Math.abs(fm) < tol || (hi - lo) / 2 < tol) break;
      if (fm * flo < 0) { hi = mid; fhi = fm; } else { lo = mid; flo = fm; }
    }
    return { ok: true, x: mid, it };
  }
  // Quét đổi dấu để phát hiện nhiều nghiệm (IRR, Reverse DCF)
  function scanRoots(f, lo, hi, n = 3000) {
    const roots = [];
    let px = lo, pf = f(lo);
    for (let i = 1; i <= n; i++) {
      const x = lo + ((hi - lo) * i) / n, fx = f(x);
      if (isNum(pf) && isNum(fx)) {
        if (pf === 0) roots.push(px);
        else if (pf * fx < 0) { const b = bisect(f, px, x); if (b.ok) roots.push(b.x); }
      }
      px = x; pf = fx;
    }
    return roots.filter((x, i, a) => i === 0 || Math.abs(x - a[i - 1]) > 1e-7);
  }

  // ---- ngày (UTC, tránh lệch múi giờ) ----
  function parseDate(s) {
    if (s instanceof Date) return new Date(Date.UTC(s.getUTCFullYear(), s.getUTCMonth(), s.getUTCDate()));
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(s || ''));
    if (m) return new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
    const v = /^(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(String(s || ''));
    if (v) return new Date(Date.UTC(+v[3], +v[2] - 1, +v[1]));
    return null;
  }
  const dayDiff = (a, b) => Math.round((parseDate(b) - parseDate(a)) / 86400000);
  function addMonths(d, m) {
    d = parseDate(d);
    const y = d.getUTCFullYear(), mo = d.getUTCMonth() + m, day = d.getUTCDate();
    const last = new Date(Date.UTC(y, mo + 1, 0)).getUTCDate();
    return new Date(Date.UTC(y, mo, Math.min(day, last)));
  }
  const iso = (d) => { d = parseDate(d); return d ? d.toISOString().slice(0, 10) : ''; };
  const dmy = (d) => { d = parseDate(d); return d ? String(d.getUTCDate()).padStart(2, '0') + '/' + String(d.getUTCMonth() + 1).padStart(2, '0') + '/' + d.getUTCFullYear() : 'N/A'; };

  Object.assign(E, { isNum, fmt, pct, paren, result, fail, safeDiv, inp, sum, mean, variance, stdev, covariance, percentile, median, rng, randn, bisect, scanRoots, parseDate, dayDiff, addMonths, iso, dmy });
  if (typeof module !== 'undefined' && module.exports) module.exports = NFT;
})(typeof window !== 'undefined' ? window : globalThis);
