/* NGOC FINANCE TERMINAL — Calculation Engine: Kinh tế vĩ mô (v3.6.0)
 * Chỉ tính trên chuỗi số liệu người dùng nhập (không có nguồn tự động, không dự báo).
 * Chuỗi: { 'YYYY-MM' | 'YYYYQn' | 'YYYY': giá trị }. Chỉ tiêu dạng % được lưu dưới dạng tỷ lệ (3,2% = 0,032).
 * def (từ NFT.macro.CATALOG): { id, name, unit, freq: 'M'|'Q'|'Y', chg: 'pp'|'pct'|'pt', flat }
 *   chg = 'pp'  → thay đổi tính bằng điểm phần trăm (lãi suất, lạm phát, tăng trưởng %)
 *   chg = 'pct' → thay đổi tính bằng % (kim ngạch, tỷ giá, giá hàng hóa, tiền tệ)
 *   chg = 'pt'  → thay đổi tính bằng điểm (PMI, chỉ số)
 */
(function (G) {
  'use strict';
  const NFT = (G.NFT = G.NFT || {});
  const E = (NFT.engine = NFT.engine || {});
  const isNum = (x) => typeof x === 'number' && Number.isFinite(x);
  const fmt = (x, d) => E.fmt(x, d), pct = (x, d) => E.pct(x, d);

  /* Kỳ → số thứ tự tháng cuối kỳ (năm×12 + tháng). */
  function keyIdx(k) {
    let m;
    if ((m = /^(\d{4})-(\d{2})$/.exec(k))) return +m[1] * 12 + +m[2];
    if ((m = /^(\d{4})Q([1-4])$/.exec(k))) return +m[1] * 12 + 3 * +m[2];
    if ((m = /^(\d{4})$/.exec(k))) return +m[1] * 12 + 12;
    return null;
  }
  const keyFreq = (k) => (/-/.test(k) ? 'M' : /Q/.test(k) ? 'Q' : 'Y');
  function keyLabel(k) {
    let m;
    if ((m = /^(\d{4})-(\d{2})$/.exec(k))) return 'T' + m[2] + '/' + m[1];
    if ((m = /^(\d{4})Q([1-4])$/.exec(k))) return 'Q' + m[2] + '/' + m[1];
    return String(k);
  }
  /* Chuỗi đã sắp xếp theo thời gian; chỉ giữ kỳ cùng tần suất chiếm đa số (tránh trộn tháng với quý). */
  function sorted(pts) {
    const arr = Object.entries(pts || {}).filter(([k, v]) => isNum(v) && keyIdx(k) !== null).map(([k, v]) => ({ k, i: keyIdx(k), f: keyFreq(k), v }));
    if (!arr.length) return arr;
    const cnt = {}; arr.forEach((p) => { cnt[p.f] = (cnt[p.f] || 0) + 1; });
    const main = Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a])[0];
    return arr.filter((p) => p.f === main).sort((a, b) => a.i - b.i);
  }
  const valStr = (def, v) => (!isNum(v) ? 'N/A' : def.unit === '%' ? pct(v, 2) : fmt(v, def.dec === undefined ? 2 : def.dec) + (def.unit ? ' ' + def.unit : ''));
  const chgUnit = (def) => (def.chg === 'pp' ? 'điểm %' : def.chg === 'pt' ? 'điểm' : '%');
  const chgStr = (def, d) => (!isNum(d) ? 'N/A' : def.chg === 'pp' ? (d >= 0 ? '+' : '') + fmt(d * 100, 2) + ' điểm %' : def.chg === 'pt' ? (d >= 0 ? '+' : '') + fmt(d, 1) + ' điểm' : (d >= 0 ? '+' : '') + pct(d, 2));
  function diff(def, a, b) {
    if (!isNum(a) || !isNum(b)) return null;
    if (def.chg === 'pct') return b === 0 || b < 0 ? null : a / b - 1;
    return a - b;
  }
  const FORMULA = { pp: 'Δ = Giá trị kỳ này − Giá trị kỳ so sánh (điểm phần trăm)', pt: 'Δ = Giá trị kỳ này − Giá trị kỳ so sánh (điểm)', pct: 'Δ% = Giá trị kỳ này ÷ Giá trị kỳ so sánh − 1' };

  /* Giá trị mới nhất. */
  function latest(def, pts) {
    const s = sorted(pts), L = s[s.length - 1];
    const base = { name: def.name + ' — kỳ mới nhất', unit: def.unit, formula: 'Giá trị nhập cho kỳ gần nhất', method: 'Số liệu người dùng nhập (Phòng Vĩ mô)' };
    if (!L) return E.fail(base, 'Chưa có số liệu ' + def.name + '. Xem tab "Dữ liệu cần lấy" để biết nguồn.');
    return E.result(Object.assign(base, { value: L.v, inputs: [E.inp(def.name + ' ' + keyLabel(L.k), L.v, def.unit, def.src || '')], steps: [def.name + ' kỳ ' + keyLabel(L.k) + ' = ' + valStr(def, L.v)], intermediates: { key: L.k, n: s.length } }));
  }
  /* So với kỳ trước (lag = 1) hoặc cùng kỳ năm trước (lag = 12 tháng). */
  function change(def, pts, mode) {
    const s = sorted(pts), L = s[s.length - 1];
    const yoy = mode === 'yoy';
    const base = { name: def.name + (yoy ? ' — so với cùng kỳ năm trước' : ' — so với kỳ trước'), unit: chgUnit(def), formula: FORMULA[def.chg] || FORMULA.pp, method: yoy ? 'So sánh cùng kỳ (cách 12 tháng)' : 'So sánh kỳ liền trước' };
    if (!L) return E.fail(base, 'Chưa có số liệu.');
    if (def.ytd && !yoy) return E.fail(base, 'Chuỗi lũy kế từ đầu năm: chỉ so sánh với cùng kỳ năm trước (so với tháng trước không có ý nghĩa).');
    const P = yoy ? s.find((p) => p.i === L.i - 12) : s[s.length - 2];
    if (!P) return E.fail(base, yoy ? 'Thiếu số liệu cùng kỳ năm trước của ' + keyLabel(L.k) + ': cần ít nhất 13 tháng / 5 quý / 2 năm liên tiếp.' : 'Cần ít nhất 2 kỳ số liệu.');
    if (!yoy && L.i - P.i > (L.f === 'M' ? 1 : L.f === 'Q' ? 3 : 12)) base.warnings = ['Kỳ liền trước có trong dữ liệu là ' + keyLabel(P.k) + ' (thiếu kỳ ở giữa).'];
    const d = diff(def, L.v, P.v);
    if (d === null) return E.fail(base, 'Kỳ so sánh có giá trị ≤ 0: không tính được % thay đổi.');
    return E.result(Object.assign(base, { value: d, inputs: [E.inp(keyLabel(L.k), L.v, def.unit), E.inp(keyLabel(P.k), P.v, def.unit)],
      steps: [def.chg === 'pct' ? valStr(def, L.v) + ' ÷ ' + valStr(def, P.v) + ' − 1 = ' + chgStr(def, d) : valStr(def, L.v) + ' − ' + valStr(def, P.v) + ' = ' + chgStr(def, d)], intermediates: { from: P.k, to: L.k, text: chgStr(def, d) } }));
  }
  /* Xu hướng: bình quân n kỳ gần nhất so với bình quân n kỳ trước đó. */
  function trend(def, pts, n) {
    const s = sorted(pts);
    const f = s.length ? s[s.length - 1].f : def.freq;
    n = n || (f === 'M' ? 3 : 2);
    const base = { name: def.name + ' — xu hướng', unit: chgUnit(def), formula: 'Δ = BQ(' + n + ' kỳ gần nhất) so với BQ(' + n + ' kỳ trước đó); "đi ngang" nếu |Δ| ≤ ngưỡng ' + chgStr(def, def.flat).replace('+', ''), method: 'Trung bình trượt không chồng lấn' };
    if (def.ytd) return E.fail(base, 'Chuỗi lũy kế từ đầu năm luôn tăng dần trong năm: dùng so sánh cùng kỳ thay cho xu hướng.');
    if (s.length < 2 * n) return E.fail(base, 'Cần ít nhất ' + 2 * n + ' kỳ để xác định xu hướng (hiện có ' + s.length + ').');
    const a = s.slice(-n), b = s.slice(-2 * n, -n), ma = E.mean(a.map((p) => p.v)), mb = E.mean(b.map((p) => p.v));
    const d = diff(def, ma, mb);
    if (d === null) return E.fail(base, 'Không tính được (giá trị ≤ 0).');
    const dir = Math.abs(d) <= def.flat ? 0 : d > 0 ? 1 : -1;
    return E.result(Object.assign(base, { value: d, inputs: a.concat(b).map((p) => E.inp(keyLabel(p.k), p.v, def.unit)),
      steps: ['BQ ' + keyLabel(a[0].k) + '–' + keyLabel(a[n - 1].k) + ' = ' + valStr(def, ma), 'BQ ' + keyLabel(b[0].k) + '–' + keyLabel(b[n - 1].k) + ' = ' + valStr(def, mb), 'Δ = ' + chgStr(def, d) + ' → ' + DIR[dir]],
      intermediates: { dir, label: DIR[dir], recent: ma, before: mb } }));
  }
  const DIR = { '1': 'tăng', '0': 'đi ngang', '-1': 'giảm' };

  /* Lãi suất thực (Fisher): (1 + i) / (1 + π) − 1; xấp xỉ i − π. */
  function realRate(iDef, iPts, pDef, pPts) {
    const a = sorted(iPts), b = sorted(pPts);
    const base = { name: 'Lãi suất thực (' + iDef.name + ' trừ lạm phát)', unit: '%', formula: 'r = (1 + i) ÷ (1 + π) − 1 (Fisher); xấp xỉ r ≈ i − π', method: 'Fisher, dùng lạm phát quá khứ (CPI so cùng kỳ) thay cho lạm phát kỳ vọng' };
    if (!a.length || !b.length) return E.fail(base, 'Cần ' + (!a.length ? iDef.name : pDef.name) + '.');
    const L = a[a.length - 1], P = b.filter((p) => p.i <= L.i).pop();
    if (!P) return E.fail(base, 'Không có số liệu lạm phát tại hoặc trước kỳ ' + keyLabel(L.k) + '.');
    const r = (1 + L.v) / (1 + P.v) - 1;
    const w = ['Dùng lạm phát đã xảy ra (CPI so với cùng kỳ) làm đại diện cho lạm phát kỳ vọng — giả định đơn giản hóa.'];
    if (L.i - P.i > 3) w.push('Kỳ lạm phát (' + keyLabel(P.k) + ') cách kỳ lãi suất (' + keyLabel(L.k) + ') hơn 3 tháng.');
    return E.result(Object.assign(base, { value: r, inputs: [E.inp(iDef.name + ' ' + keyLabel(L.k), L.v, '%'), E.inp(pDef.name + ' ' + keyLabel(P.k), P.v, '%')],
      steps: ['(1 + ' + pct(L.v, 2) + ') ÷ (1 + ' + pct(P.v, 2) + ') − 1 = ' + pct(r, 2), 'Xấp xỉ: ' + pct(L.v, 2) + ' − ' + pct(P.v, 2) + ' = ' + pct(L.v - P.v, 2)], warnings: w, intermediates: { approx: L.v - P.v, iKey: L.k, pKey: P.k } }));
  }
  /* Chênh lệch giữa hai chuỗi tại kỳ chung gần nhất (vd. lợi suất TPCP VN 10N − Mỹ 10N; lãi suất cho vay − huy động). */
  function spread(name, aDef, aPts, bDef, bPts) {
    const a = sorted(aPts), b = sorted(bPts), bm = new Map(b.map((p) => [p.i, p]));
    const base = { name, unit: 'điểm %', formula: aDef.name + ' − ' + bDef.name, method: 'Chênh lệch tại kỳ chung gần nhất' };
    const L = a.slice().reverse().find((p) => bm.has(p.i));
    if (!L) return E.fail(base, 'Hai chuỗi chưa có kỳ chung (cần ' + aDef.name + ' và ' + bDef.name + ' cùng kỳ).');
    const B = bm.get(L.i), d = L.v - B.v;
    return E.result(Object.assign(base, { value: d, inputs: [E.inp(aDef.name + ' ' + keyLabel(L.k), L.v, '%'), E.inp(bDef.name + ' ' + keyLabel(B.k), B.v, '%')], steps: [pct(L.v, 2) + ' − ' + pct(B.v, 2) + ' = ' + fmt(d * 100, 2) + ' điểm %'], intermediates: { key: L.k } }));
  }
  /* Cán cân thương mại = Xuất khẩu − Nhập khẩu, theo từng kỳ có cả hai. */
  function tradeBalance(xPts, mPts) {
    const x = sorted(xPts), mm = new Map(sorted(mPts).map((p) => [p.i, p]));
    const rows = x.filter((p) => mm.has(p.i)).map((p) => ({ k: p.k, x: p.v, m: mm.get(p.i).v, b: p.v - mm.get(p.i).v }));
    const base = { name: 'Cán cân thương mại hàng hóa', unit: 'tỷ USD', formula: 'Cán cân = Kim ngạch xuất khẩu − Kim ngạch nhập khẩu', method: 'Theo kỳ có cả số liệu xuất khẩu và nhập khẩu' };
    if (!rows.length) return E.fail(base, 'Cần kim ngạch xuất khẩu và nhập khẩu cùng kỳ.');
    const L = rows[rows.length - 1];
    return E.result(Object.assign(base, { value: L.b, inputs: [E.inp('Xuất khẩu ' + keyLabel(L.k), L.x, 'tỷ USD'), E.inp('Nhập khẩu ' + keyLabel(L.k), L.m, 'tỷ USD')], steps: [fmt(L.x, 2) + ' − ' + fmt(L.m, 2) + ' = ' + fmt(L.b, 2) + ' tỷ USD (' + (L.b >= 0 ? 'thặng dư' : 'thâm hụt') + ')'], intermediates: { rows, key: L.k } }));
  }

  /* Pha chu kỳ theo khung "đồng hồ đầu tư": xu hướng tăng trưởng × xu hướng lạm phát. */
  const PHASE = {
    '1,-1': ['Phục hồi', 'Tăng trưởng cải thiện, lạm phát hạ nhiệt.'],
    '1,1': ['Mở rộng / nóng lên', 'Tăng trưởng và lạm phát cùng tăng; dư địa nới lỏng tiền tệ thu hẹp.'],
    '-1,1': ['Đình trệ kèm lạm phát (rủi ro)', 'Tăng trưởng chậm lại trong khi lạm phát tăng.'],
    '-1,-1': ['Giảm tốc', 'Tăng trưởng và lạm phát cùng giảm; thường mở dư địa nới lỏng.'],
  };
  function cycle(g, p) {
    const base = { name: 'Pha chu kỳ kinh tế (khung tham khảo)', unit: '', formula: 'Pha = (xu hướng tăng trưởng, xu hướng lạm phát)', method: 'Khung "đồng hồ đầu tư" (Investment Clock): 4 pha theo hướng thay đổi của tăng trưởng và lạm phát' };
    if (!g || !p) return E.fail(base, 'Cần một chuỗi tăng trưởng (GDP, IIP hoặc PMI) và một chuỗi lạm phát (CPI hoặc lạm phát cơ bản).');
    const tg = trend(g.def, g.pts), tp = trend(p.def, p.pts);
    if (!tg.valid || !tp.valid) return E.fail(Object.assign(base, { inputs: [] }), 'Chưa đủ kỳ để xác định xu hướng: ' + (!tg.valid ? g.def.name + ' — ' + tg.warnings.slice(-1)[0] : p.def.name + ' — ' + tp.warnings.slice(-1)[0]));
    const gd = tg.intermediates.dir, pd = tp.intermediates.dir;
    const w = ['Đây là khung phân loại đơn giản, không phải dự báo. Xu hướng tính trên số liệu quá khứ người dùng nhập; số liệu có thể được điều chỉnh sau khi công bố.', 'Không mặc định mọi biến số luôn tác động cùng chiều: cần đối chiếu với chính sách, tín dụng, tỷ giá và bối cảnh quốc tế.'];
    let label, why;
    if (gd === 0 || pd === 0) { label = 'Chuyển tiếp / chưa rõ pha'; why = (gd === 0 ? g.def.name + ' đi ngang' : g.def.name + ' ' + DIR[gd]) + ', ' + (pd === 0 ? p.def.name + ' đi ngang' : p.def.name + ' ' + DIR[pd]) + ': chưa đủ tín hiệu để xếp vào 1 trong 4 pha.'; }
    else { [label, why] = PHASE[gd + ',' + pd]; }
    return E.result(Object.assign(base, { value: label, inputs: [E.inp('Xu hướng ' + g.def.name, tg.value, chgUnit(g.def)), E.inp('Xu hướng ' + p.def.name, tp.value, chgUnit(p.def))],
      steps: tg.steps.map((s) => g.def.name + ': ' + s).concat(tp.steps.map((s) => p.def.name + ': ' + s), ['Tăng trưởng ' + DIR[gd] + ' × lạm phát ' + DIR[pd] + ' → ' + label + '. ' + why]),
      warnings: w, intermediates: { g: gd, p: pd, why, gName: g.def.name, pName: p.def.name } }));
  }

  /* Mức độ đầy đủ của dữ liệu: đủ số kỳ (def.need) và còn mới (≤ def.fresh tháng so với tháng hiện tại). */
  function coverage(defs, series, nowIdx) {
    return defs.map((d) => {
      const s = sorted((series[d.id] || {}).pts), L = s[s.length - 1];
      const age = L ? nowIdx - L.i : null;
      const status = !L ? 'none' : s.length < d.need ? 'short' : age > d.fresh ? 'old' : 'ok';
      return { id: d.id, n: s.length, last: L ? L.k : null, age, status };
    });
  }

  /* Tín hiệu vĩ mô (hướng thay đổi) → tác động có thể đến nhóm ngành theo bảng độ nhạy tham khảo. */
  function impacts(sig, SENS) {
    const out = [];
    Object.entries(SENS).forEach(([sector, row]) => {
      Object.entries(row).forEach(([f, eff]) => {
        const s = sig[f];
        if (!s || !s.dir || !eff) return;
        const net = s.dir * eff.d; // +1 thuận lợi, −1 bất lợi
        out.push({ sector, factor: f, signal: s.label, net, why: eff.why });
      });
    });
    return out;
  }

  /* Tín hiệu hướng thay đổi của các nhóm biến (dùng cho bước 6–7). get(id) → { def, pts } hoặc null. */
  function signals(get) {
    const out = {};
    const tr = (id) => { const x = get(id); if (!x) return null; const r = trend(x.def, x.pts); return r.valid ? { r, dir: r.intermediates.dir, label: x.def.name + ' ' + r.intermediates.label + ' (' + chgStr(x.def, r.value) + ')' } : null; };
    const yy = (id, th) => { const x = get(id); if (!x) return null; const r = change(x.def, x.pts, 'yoy'); if (!r.valid) return null; const dir = Math.abs(r.value) <= th ? 0 : r.value > 0 ? 1 : -1; return { r, dir, label: x.def.name + ' ' + chgStr(x.def, r.value) + ' so với cùng kỳ (' + DIR[dir] + ')' }; };
    out.rate = tr('dep12') || tr('policy');
    out.fx = yy('usdvnd', 0.01);
    out.credit = yy('credit', 0.005);
    out.growth = tr('gdp') || tr('iip') || tr('pmi');
    out.demand = tr('retail');
    out.pubinv = tr('pubinv');
    out.export = yy('exp', 0.02);
    out.commodity = tr('oil') || tr('hrc');
    Object.keys(out).forEach((k) => { if (!out[k]) delete out[k]; });
    return out;
  }

  /* Chênh lệch thực tế so với kỳ vọng thị trường (người dùng nhập kỳ vọng, cùng đơn vị lưu). */
  function surprise(def, pts, expected) {
    const s = sorted(pts), L = s[s.length - 1];
    const base = { name: def.name + ' — so với kỳ vọng', unit: chgUnit(def), formula: 'Chênh lệch = Thực tế − Kỳ vọng' + (def.chg === 'pct' ? ' (tính theo % của kỳ vọng)' : ''), method: 'Kỳ vọng do người dùng nhập (nguồn: khảo sát, dự báo của tổ chức…)' };
    if (!L) return E.fail(base, 'Chưa có số liệu thực tế.');
    if (!isNum(expected)) return E.fail(base, 'Chưa nhập kỳ vọng thị trường cho kỳ ' + keyLabel(L.k) + '.');
    const d = diff(def, L.v, expected);
    if (d === null) return E.fail(base, 'Kỳ vọng ≤ 0: không tính được % chênh lệch.');
    return E.result(Object.assign(base, { value: d, inputs: [E.inp('Thực tế ' + keyLabel(L.k), L.v, def.unit), E.inp('Kỳ vọng', expected, def.unit)], steps: [valStr(def, L.v) + (def.chg === 'pct' ? ' ÷ ' + valStr(def, expected) + ' − 1 = ' : ' − ' + valStr(def, expected) + ' = ') + chgStr(def, d) + (d > 0 ? ' (cao hơn kỳ vọng)' : d < 0 ? ' (thấp hơn kỳ vọng)' : ' (đúng kỳ vọng)')] }));
  }
  /* Cú sốc lãi suất lên doanh nghiệp: chi phí lãi vay tăng thêm = Nợ vay × Δr; so với lợi nhuận trước thuế. Giả định toàn bộ nợ vay thả nổi, định giá lại ngay. */
  function rateShock(debt, pbt, dr, ticker) {
    const base = { name: 'Chi phí lãi vay tăng thêm khi lãi suất +' + fmt(dr * 100, 1) + ' điểm %' + (ticker ? ' (' + ticker + ')' : ''), unit: 'tỷ đồng', formula: 'ΔChi phí lãi vay = (Vay ngắn hạn + Vay dài hạn) × Δr; tỷ lệ = ΔChi phí ÷ Lợi nhuận trước thuế', method: 'Phân tích độ nhạy một biến (tĩnh)' };
    if (!isNum(debt)) return E.fail(base, 'Thiếu số liệu nợ vay của doanh nghiệp.');
    if (!isNum(dr)) return E.fail(base, 'Thiếu mức thay đổi lãi suất.');
    const d = debt * dr, share = isNum(pbt) && pbt > 0 ? d / pbt : null;
    const w = ['Giả định toàn bộ nợ vay chịu lãi suất thả nổi và được định giá lại ngay; thực tế một phần nợ có lãi suất cố định hoặc tái định giá chậm.', 'Chưa tính thu nhập lãi tiền gửi tăng theo (nếu doanh nghiệp có nhiều tiền mặt) và thuế TNDN.'];
    if (!(isNum(pbt) && pbt > 0)) w.push('Lợi nhuận trước thuế ≤ 0 hoặc thiếu: không tính tỷ lệ so với lợi nhuận.');
    return E.result(Object.assign(base, { value: d, inputs: [E.inp('Nợ vay', debt, 'tỷ đồng'), E.inp('Δ lãi suất', dr, '%'), E.inp('Lợi nhuận trước thuế', pbt, 'tỷ đồng')], steps: [fmt(debt, 1) + ' × ' + pct(dr, 2) + ' = ' + fmt(d, 2) + ' tỷ đồng'].concat(share !== null ? [fmt(d, 2) + ' ÷ ' + fmt(pbt, 1) + ' = ' + pct(share, 1) + ' lợi nhuận trước thuế'] : []), warnings: w, intermediates: { share } }));
  }
  /* Kịch bản: giá trị kỳ vọng theo xác suất cho một biến. rows = [{ name, p, v }] (p, v dạng tỷ lệ). */
  function scenarios(label, rows) {
    const base = { name: 'Giá trị kỳ vọng theo kịch bản — ' + label, unit: '%', formula: 'E[X] = Σ xác suất × giá trị của từng kịch bản; Σ xác suất phải = 100%', method: 'Bình quân gia quyền theo xác suất (người dùng ước lượng)' };
    const ok = rows.filter((r) => isNum(r.p) && isNum(r.v));
    if (!ok.length) return E.fail(base, 'Chưa nhập giá trị và xác suất cho kịch bản nào.');
    const sp = E.sum(ok.map((r) => r.p));
    if (ok.length < rows.length) return E.fail(base, 'Còn kịch bản thiếu giá trị hoặc xác suất.');
    if (Math.abs(sp - 1) > 1e-6) return E.fail(base, 'Tổng xác suất = ' + pct(sp, 1) + ' (phải bằng 100%).');
    const ev = E.sum(ok.map((r) => r.p * r.v));
    return E.result(Object.assign(base, { value: ev, inputs: ok.map((r) => E.inp(r.name + ' (xác suất ' + pct(r.p, 0) + ')', r.v, '%')), steps: [ok.map((r) => pct(r.p, 0) + ' × ' + pct(r.v, 2)).join(' + ') + ' = ' + pct(ev, 2)], warnings: ['Xác suất và giá trị kịch bản là ước lượng chủ quan của người phân tích, không phải dự báo của hệ thống.'] }));
  }

  E.macro = { surprise, rateShock, scenarios, signals, keyIdx, keyLabel, keyFreq, sorted, valStr, chgStr, latest, change, trend, realRate, spread, tradeBalance, cycle, coverage, impacts, DIR };
  if (typeof module !== 'undefined' && module.exports) module.exports = E.macro;
})(typeof window !== 'undefined' ? window : globalThis);
