/* NFT Calculation Engine — Phân tích đóng góp hiệu suất (Performance Attribution), Giai đoạn 3
 * Brinson-Fachler theo từng kỳ (ngày), nối nhiều kỳ bằng hệ số Cariño (log-linking) để tổng hiệu ứng
 * bằng đúng lợi nhuận vượt trội cộng dồn (số học) Rp − Rb.
 *   Phân bổ (allocation)   Aₛ = (wpₛ − wbₛ) × (rbₛ − Rb)
 *   Lựa chọn (selection)   Sₛ = wbₛ × (rpₛ − rbₛ)
 *   Tương tác (interaction) Iₛ = (wpₛ − wbₛ) × (rpₛ − rbₛ)
 *   Σₛ (Aₛ + Sₛ + Iₛ) = Rp − Rb  (khi Σwp = Σwb = 1)
 * Engine không chạm DOM; đầu vào là trọng số/lợi suất theo nhóm (ngành, loại tài sản) do lớp dữ liệu chuẩn bị.
 */
(function (G) {
  'use strict';
  const NFT = G.NFT, E = NFT.engine;
  const { isNum, fmt, pct, result, fail, inp } = E;

  /* Một kỳ. port/bench: { nhóm: { w, r } }. Nhóm có wp = 0 lấy rp = rb (không có hiệu ứng lựa chọn);
   * nhóm không có trong benchmark (wb = 0) dùng rb do người gọi cung cấp (bench[s].r), mặc định 0 kèm cảnh báo. */
  function brinsonPeriod(port, bench) {
    const segs = [...new Set(Object.keys(port).concat(Object.keys(bench)))];
    const warns = [];
    const sw = (o) => Object.values(o).reduce((s, x) => s + (x.w || 0), 0);
    const swp = sw(port), swb = sw(bench);
    if (Math.abs(swp - 1) > 1e-6 || Math.abs(swb - 1) > 1e-6) return { ok: false, why: 'Tổng tỷ trọng danh mục (' + pct(swp, 2) + ') và benchmark (' + pct(swb, 2) + ') phải bằng 100% (gồm cả tiền mặt).' };
    const Rb = segs.reduce((s, k) => s + (bench[k] ? bench[k].w * bench[k].r : 0), 0);
    const rows = segs.map((k) => {
      const wp = port[k] ? port[k].w : 0, wb = bench[k] ? bench[k].w : 0;
      let rb = bench[k] && isNum(bench[k].r) ? bench[k].r : null;
      if (rb === null) { rb = 0; warns.push('Nhóm "' + k + '" không có lợi suất benchmark: dùng 0%.'); }
      const rp = wp > 0 && port[k] && isNum(port[k].r) ? port[k].r : rb;
      return { seg: k, wp, wb, rp, rb, alloc: (wp - wb) * (rb - Rb), sel: wb * (rp - rb), inter: (wp - wb) * (rp - rb) };
    });
    const Rp = rows.reduce((s, x) => s + x.wp * x.rp, 0);
    return { ok: true, rows, Rp, Rb, warns };
  }
  // Hệ số Cariño: k = [ln(1+Rp) − ln(1+Rb)] / (Rp − Rb); khi Rp = Rb, k = 1/(1+Rp)
  const carino = (rp, rb) => (Math.abs(rp - rb) < 1e-12 ? 1 / (1 + rp) : (Math.log(1 + rp) - Math.log(1 + rb)) / (rp - rb));

  /* Nhiều kỳ: periods = [{ date, port, bench }] */
  function brinson(periods, meta) {
    meta = meta || {};
    const base = { name: 'Phân tích đóng góp Brinson-Fachler', en: 'Brinson-Fachler Performance Attribution', unit: '%', formula: 'Aₛ = (wpₛ − wbₛ)(rbₛ − Rb); Sₛ = wbₛ(rpₛ − rbₛ); Iₛ = (wpₛ − wbₛ)(rpₛ − rbₛ); nối kỳ: Σₜ hiệu ứngₜ × kₜ / K (Cariño)', method: 'Brinson-Fachler theo ngày, trọng số đầu ngày, nối kỳ Cariño (log-linking)' };
    if (!periods || !periods.length) return fail(base, 'Không có kỳ nào để phân tích.');
    const per = [], warns = new Set();
    for (const p of periods) {
      const b = brinsonPeriod(p.port, p.bench);
      if (!b.ok) return fail(Object.assign(base, { inputs: [inp('Kỳ lỗi', p.date)] }), p.date + ': ' + b.why);
      b.warns.forEach((w) => warns.add(w));
      per.push(Object.assign({ date: p.date }, b));
    }
    const cumP = per.reduce((a, x) => a * (1 + x.Rp), 1) - 1, cumB = per.reduce((a, x) => a * (1 + x.Rb), 1) - 1, K = carino(cumP, cumB);
    const agg = {};
    per.forEach((x) => {
      const k = carino(x.Rp, x.Rb) / K;
      x.rows.forEach((r) => {
        const a = (agg[r.seg] = agg[r.seg] || { seg: r.seg, alloc: 0, sel: 0, inter: 0, wpSum: 0, wbSum: 0 });
        a.alloc += r.alloc * k; a.sel += r.sel * k; a.inter += r.inter * k; a.wpSum += r.wp; a.wbSum += r.wb;
      });
    });
    const segs = Object.values(agg).map((a) => Object.assign(a, { wpAvg: a.wpSum / per.length, wbAvg: a.wbSum / per.length, total: a.alloc + a.sel + a.inter })).sort((a, b) => Math.abs(b.total) - Math.abs(a.total));
    segs.forEach((a) => {
      a.res = result({ name: 'Đóng góp vào lợi nhuận vượt trội — ' + a.seg, unit: '%', value: a.total, formula: 'Tổng = Σₜ (Aₛ,ₜ + Sₛ,ₜ + Iₛ,ₜ) × kₜ / K', method: base.method, inputs: [inp('Tỷ trọng bình quân danh mục', a.wpAvg), inp('Tỷ trọng bình quân benchmark', a.wbAvg), inp('Số kỳ', per.length, 'ngày')], steps: ['Phân bổ (allocation) = Σ (wp − wb)(rb − Rb) × kₜ/K = ' + pct(a.alloc, 3), 'Lựa chọn (selection) = Σ wb(rp − rb) × kₜ/K = ' + pct(a.sel, 3), 'Tương tác (interaction) = Σ (wp − wb)(rp − rb) × kₜ/K = ' + pct(a.inter, 3), 'Tổng = ' + pct(a.alloc, 3) + ' + ' + pct(a.sel, 3) + ' + ' + pct(a.inter, 3) + ' = ' + pct(a.total, 3)] });
    });
    const tot = segs.reduce((s, a) => ({ alloc: s.alloc + a.alloc, sel: s.sel + a.sel, inter: s.inter + a.inter }), { alloc: 0, sel: 0, inter: 0 });
    const excess = cumP - cumB, check = tot.alloc + tot.sel + tot.inter - excess;
    const steps = [
      'Số kỳ (ngày): ' + per.length + (meta.from ? ' (' + E.dmy(meta.from) + ' → ' + E.dmy(meta.to) + ')' : ''),
      'Lợi nhuận danh mục theo nắm giữ Rp = Π(1 + Rpₜ) − 1 = ' + pct(cumP, 3),
      'Lợi nhuận benchmark Rb = Π(1 + Rbₜ) − 1 = ' + pct(cumB, 3),
      'Vượt trội số học Rp − Rb = ' + pct(excess, 3),
      'K = [ln(1 + ' + pct(cumP, 3) + ') − ln(1 + ' + pct(cumB, 3) + ')] / (' + pct(cumP, 3) + ' − ' + pct(cumB, 3) + ') = ' + fmt(K, 6),
      'Phân bổ = ' + pct(tot.alloc, 3) + '; Lựa chọn = ' + pct(tot.sel, 3) + '; Tương tác = ' + pct(tot.inter, 3),
      'Kiểm tra: Phân bổ + Lựa chọn + Tương tác − (Rp − Rb) = ' + fmt(check * 100, 10) + ' điểm %',
    ].concat(segs.map((a) => a.seg + ': tỷ trọng BQ danh mục ' + pct(a.wpAvg, 1) + ' vs benchmark ' + pct(a.wbAvg, 1) + ' → phân bổ ' + pct(a.alloc, 3) + ', lựa chọn ' + pct(a.sel, 3) + ', tương tác ' + pct(a.inter, 3)));
    return result(Object.assign(base, {
      value: excess, steps,
      inputs: [inp('Benchmark', meta.bench || ''), inp('Cách phân nhóm', meta.grouping || 'ngành'), inp('Số kỳ', per.length, 'ngày')],
      intermediates: { segs, total: tot, cumP, cumB, K, check, periods: per.length },
      assumptions: ['Trọng số đầu ngày theo giá đóng cửa ngày trước; lợi suất theo giá (không gồm cổ tức tiền — cổ tức nằm trong chênh lệch với TWR).', 'Tiền mặt là một nhóm riêng có lợi suất 0% trong benchmark và danh mục.'].concat(meta.assumptions || []),
      warnings: [...warns].concat(['Phân tích đóng góp giải thích quá khứ theo cách phân nhóm đã chọn; không phải dự báo và không phải khuyến nghị.']),
    }));
  }

  /* Dựng các kỳ Brinson từ chuỗi danh mục (pfolio.process với opts.positions) và benchmark bình quân đều theo nhóm.
   * series: [{d, nav, cash, pos:{mã: số lượng}}]; px(mã, ngày) → giá đóng cửa; segOf(mã) → nhóm;
   * benchMembers: [mã] (bình quân đều, tái cân bằng hằng ngày như DEMO-INDEX); proxy: { nhóm: 'bench' | số } lợi suất benchmark cho nhóm ngoài benchmark. */
  function periodsFromSeries(series, px, segOf, benchMembers, proxy, from, to) {
    proxy = proxy || {};
    const out = [];
    for (let i = 1; i < series.length; i++) {
      const a = series[i - 1], b = series[i];
      if ((from && b.d <= from) || (to && b.d > to) || !(a.nav > 0)) continue;
      // Benchmark: trọng số đều, lợi suất trung bình các mã trong nhóm
      const bench = {}, cnt = {};
      benchMembers.forEach((t) => { const p0 = px(t, a.d), p1 = px(t, b.d); if (!(p0 > 0) || !isNum(p1)) return; const s = segOf(t); cnt[s] = (cnt[s] || 0) + 1; bench[s] = bench[s] || { w: 0, r: 0 }; bench[s].r += p1 / p0 - 1; });
      const N = Object.values(cnt).reduce((x, y) => x + y, 0);
      if (!N) continue;
      Object.keys(bench).forEach((s) => { bench[s].r /= cnt[s]; bench[s].w = cnt[s] / N; });
      const Rb = Object.values(bench).reduce((x, y) => x + y.w * y.r, 0);
      // Danh mục: trọng số đầu ngày = giá trị/NAV; lợi suất nhóm = bình quân gia quyền theo giá trị
      const port = {}, val = {};
      Object.entries(a.pos || {}).forEach(([t, q]) => { const p0 = px(t, a.d), p1 = px(t, b.d); if (!(p0 > 0) || !isNum(p1)) return; const s = segOf(t), v = q * p0; val[s] = (val[s] || 0) + v; port[s] = port[s] || { w: 0, r: 0 }; port[s].r += v * (p1 / p0 - 1); });
      Object.keys(port).forEach((s) => { port[s].r /= val[s]; port[s].w = val[s] / a.nav; });
      const used = Object.values(port).reduce((x, y) => x + y.w, 0);
      port['Tiền mặt'] = { w: 1 - used, r: 0 }; // phần còn lại của NAV đầu ngày là tiền mặt (và mã thiếu giá)
      Object.keys(port).forEach((s) => { if (!bench[s]) bench[s] = { w: 0, r: s === 'Tiền mặt' ? 0 : proxy[s] === 'bench' ? Rb : isNum(proxy[s]) ? proxy[s] : null }; });
      out.push({ date: b.d, port, bench });
    }
    return out;
  }

  /* TWR trong cửa sổ (from, to]: Π(1 + rₜ) − 1 với rₜ của pfolio.process (đã loại dòng tiền nạp/rút) */
  function twrWindow(series, from, to) {
    const xs = series.filter((s) => isNum(s.r) && (!from || s.d > from) && (!to || s.d <= to));
    const v = xs.reduce((a, s) => a * (1 + s.r), 1) - 1;
    return result({ name: 'TWR trong kỳ phân tích', unit: '%', value: xs.length ? v : null, valid: xs.length > 0, formula: 'TWR = Π(1 + rₜ) − 1', steps: ['Số ngày: ' + xs.length, 'TWR = ' + pct(v, 3)] });
  }

  E.attribution = { brinsonPeriod, brinson, carino, periodsFromSeries, twrWindow };
})(typeof window !== 'undefined' ? window : globalThis);
