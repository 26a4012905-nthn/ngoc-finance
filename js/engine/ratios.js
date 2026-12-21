/* NFT Calculation Engine — Tỷ số tài chính (phân tích cơ bản)
 * Đầu vào: một kỳ báo cáo `c` (và kỳ trước `p` nếu có) với các khoản mục theo DATA_DICTIONARY.md (đơn vị tỷ đồng, số cổ phiếu: triệu cp).
 * Mỗi tỷ số trả về CalcResult kèm meta: ý nghĩa, công thức, giới hạn.
 */
(function (G) {
  'use strict';
  const NFT = G.NFT, E = NFT.engine;
  const { isNum, fmt, pct, result, fail, inp } = E;
  const U = 'tỷ đồng';

  // Chỉ tiêu dẫn xuất — luôn ghi rõ định nghĩa
  const DERIVED = {
    ebit: { label: 'EBIT', def: 'EBIT = Lợi nhuận trước thuế + Chi phí lãi vay', f: (c) => add(c.pbt, c.interestExp) },
    ebitda: { label: 'EBITDA', def: 'EBITDA = EBIT + Khấu hao (D&A)', f: (c) => add(add(c.pbt, c.interestExp), c.da) },
    debt: { label: 'Nợ vay tài chính', def: 'Nợ vay = Vay ngắn hạn + Vay dài hạn', f: (c) => add(c.stDebt, c.ltDebt) },
    netDebt: { label: 'Nợ ròng', def: 'Nợ ròng = Nợ vay − Tiền − Đầu tư tài chính ngắn hạn', f: (c) => sub(sub(add(c.stDebt, c.ltDebt), c.cash), c.stInvest) },
    fcf: { label: 'FCF (đơn giản)', def: 'FCF = CFO − CAPEX', f: (c) => sub(c.cfo, c.capex) },
    taxRate: { label: 'Thuế suất thực tế', def: 'Thuế suất thực tế = Thuế TNDN / LNTT', f: (c) => (isNum(c.tax) && isNum(c.pbt) && c.pbt > 0 ? c.tax / c.pbt : null) },
    investedCapital: { label: 'Vốn đầu tư (IC)', def: 'IC = VCSH + Lợi ích CĐ không kiểm soát + Nợ vay − Tiền − ĐTTC ngắn hạn', f: (c) => sub(sub(add(add(c.equity, c.minority), add(c.stDebt, c.ltDebt)), c.cash), c.stInvest) },
  };
  function add(a, b) { return isNum(a) && isNum(b) ? a + b : null; }
  function sub(a, b) { return isNum(a) && isNum(b) ? a - b : null; }
  const val = (c, key) => (key in DERIVED ? DERIVED[key].f(c) : c[key]);
  const lab = (key, label) => label || (DERIVED[key] && DERIVED[key].label) || key;

  /* ---- Kỳ quý → quy về năm (Engine 1.10.0) ----
   * Tỷ số trộn khoản mục dòng (doanh thu, lợi nhuận, dòng tiền: phát sinh trong kỳ) với khoản mục số dư
   * (tài sản, VCSH, tồn kho: tại một thời điểm) chỉ so sánh được khi dòng là số của cả năm.
   * Kỳ quý: cộng 4 quý liên tiếp gần nhất (TTM); chưa đủ 4 quý → nhân 4 kèm cảnh báo mùa vụ.
   * Số dư bình quân dùng cùng khoảng thời gian: TTM → quý cùng kỳ năm trước và quý này; ×4 → quý trước và quý này. */
  const FLOWS = ['revenue', 'cogs', 'grossProfit', 'sellingExp', 'adminExp', 'finIncome', 'interestExp', 'finExp', 'otherNet', 'pbt', 'tax', 'npat', 'npatParent', 'npatMinority', 'da', 'cfo', 'capex', 'cfi', 'cff', 'dividendsPaid'];
  const FLOW_DERIVED = ['ebit', 'ebitda', 'fcf'];
  // Tỷ số trộn dòng / số dư → tính trên cơ sở năm khi kỳ là quý
  const MIX = ['roa', 'roe', 'roic', 'ocfRatio', 'ndEbitda', 'assetTurn', 'faTurn', 'invTurn', 'dio', 'dso', 'dpo', 'accrual'];
  function qIndex(per) { const m = /^(\d{4})Q([1-4])$/i.exec(String(per == null ? '' : per).trim()); return m ? +m[1] * 4 + (+m[2] - 1) : null; }
  const isQuarter = (c) => !!c && qIndex(c.__period) !== null;
  function basisAt(periods, i) {
    const c = periods[i], prev = i > 0 ? periods[i - 1] : null, qi = c ? qIndex(c.__period) : null;
    if (qi === null) return { c, p: prev, mode: 'year' };
    const back = (k) => (i - k >= 0 && qIndex(periods[i - k].__period) === qi - k ? periods[i - k] : null);
    const o = Object.assign({}, c), parts = {};
    let mode, p, note, from = c.__period;
    if (back(1) && back(2) && back(3)) {
      const win = [back(3), back(2), back(1), c];
      mode = 'ttm'; from = win[0].__period; p = back(4);
      FLOWS.forEach((k) => { const vs = win.map((x) => x[k]); parts[k] = vs; o[k] = vs.every(isNum) ? vs.reduce((a, x) => a + x, 0) : null; });
      note = 'Dữ liệu quý: khoản mục dòng (doanh thu, giá vốn, lợi nhuận, dòng tiền) là tổng 4 quý gần nhất (TTM ' + from + '–' + c.__period + ') để quy về năm; số dư ' + (p ? 'bình quân giữa ' + p.__period + ' và ' + c.__period + ' (cùng 12 tháng).' : 'lấy cuối kỳ vì chưa có quý cùng kỳ năm trước.');
    } else {
      mode = 'x4'; p = back(1);
      FLOWS.forEach((k) => { parts[k] = [c[k]]; o[k] = isNum(c[k]) ? c[k] * 4 : null; });
      note = 'Dữ liệu quý chưa đủ 4 quý liên tiếp: khoản mục dòng của ' + c.__period + ' được nhân 4 để quy về năm (giả định các quý như nhau) — sai lệch nếu doanh nghiệp có tính mùa vụ. Nhập đủ 4 quý liên tiếp để dùng TTM.';
    }
    o.__basis = { mode, tag: mode === 'ttm' ? 'TTM' : 'quý × 4', note, from, to: c.__period, open: p ? p.__period : null, parts };
    return { c: o, p, mode, note };
  }
  function basisHow(L, B, key, v) {
    if (!B.parts[key]) return L + ' tính từ các khoản mục đã quy về năm = ' + fmt(v);
    return B.mode === 'ttm' ? L + ' = ' + B.parts[key].map((x) => fmt(x)).join(' + ') + ' = ' + fmt(v) : L + ' = ' + fmt(B.parts[key][0]) + ' × 4 = ' + fmt(v);
  }
  // Kỳ cuối cùng trên cơ sở năm (dùng cho EPS, P/E, EV/EBITDA, sàng lọc, định giá)
  const latest = (periods) => (periods && periods.length ? basisAt(periods, periods.length - 1).c : null);
  const annualSeries = (periods) => (periods || []).map((_, i) => basisAt(periods, i).c);
  // Số năm giữa hai kỳ (kỳ quý tính theo số quý / 4)
  function spanYears(a, b) {
    const qa = qIndex(a && a.__period), qb = qIndex(b && b.__period);
    if (qa !== null && qb !== null) return (qb - qa) / 4;
    if (qa === null && qb === null && a && b) return b.__year - a.__year;
    return null;
  }
  // Tăng trưởng kép lịch sử trên cơ sở năm: kỳ đầu là năm hoặc TTM đầu tiên; cần ít nhất 1 năm
  function histCagr(periods, key) {
    const ps = annualSeries(periods), n = ps.length;
    if (n < 2) return null;
    const f = ps.findIndex((x) => !x.__basis || x.__basis.mode === 'ttm');
    if (f < 0) return null;
    const y = spanYears(ps[f], ps[n - 1]), a = ps[f][key], b = ps[n - 1][key];
    if (!isNum(y) || y < 1 || !isNum(a) || !isNum(b) || a <= 0 || b <= 0) return null;
    return { value: Math.pow(b / a, 1 / y) - 1, years: y, from: ps[f].__period, to: ps[n - 1].__period };
  }

  // Toán hạng: một khoản mục cuối kỳ
  function item(key, label) {
    return (c) => {
      const v = val(c, key), B = c.__basis, fl = !!B && (FLOWS.includes(key) || FLOW_DERIVED.includes(key));
      const L = lab(key, label) + (fl ? ' (' + B.tag + ')' : '');
      const parts = [inp(L, v, U, c.__src)];
      const how = DERIVED[key] ? [DERIVED[key].def] : [];
      if (fl && B.parts[key]) how.push(basisHow(L, B, key, v));
      return { label: L, v, parts, how, warn: [] };
    };
  }
  // Toán hạng: bình quân đầu kỳ và cuối kỳ; thiếu đầu kỳ → dùng cuối kỳ và cảnh báo (biến đại diện)
  function avgItem(key, label) {
    return (c, p) => {
      const L = lab(key, label), vc = val(c, key), vp = p ? val(p, key) : null;
      if (isNum(vc) && isNum(vp)) {
        const v = (vc + vp) / 2;
        return { label: L + ' bình quân', v, parts: [inp(L + ' đầu kỳ (' + p.__period + ')', vp, U, p.__src), inp(L + ' cuối kỳ (' + c.__period + ')', vc, U, c.__src)], how: [L + ' bình quân = (' + fmt(vp) + ' + ' + fmt(vc) + ') / 2 = ' + fmt(v)], warn: [] };
      }
      return { label: L + ' cuối kỳ', v: vc, parts: [inp(L + ' cuối kỳ (' + c.__period + ')', vc, U, c.__src)], how: [], warn: ['Không có số đầu kỳ: dùng số cuối kỳ thay cho bình quân (biến đại diện) — kết quả không so sánh trực tiếp với các kỳ dùng bình quân.'], proxy: true };
    };
  }

  function makeRatio(def, c, p) {
    const base = { name: def.name, en: def.en, key: def.key, unit: def.unit, formula: def.formula, method: def.method || '', meta: def, period: c.__period };
    const n = def.num(c, p), d = def.den(c, p);
    const inputs = n.parts.concat(d.parts);
    const B = c.__basis, warns = (B ? [B.note] : []).concat(n.warn, d.warn, def.note ? [def.note] : []);
    if (B) base.basis = B.mode;
    if (!isNum(n.v) || !isNum(d.v)) return fail(Object.assign(base, { inputs, warnings: warns }), 'Chưa có dữ liệu: thiếu ' + (!isNum(n.v) ? n.label : d.label) + '.');
    if (d.v === 0) return fail(Object.assign(base, { inputs, warnings: warns }), 'Mẫu số (' + d.label + ') bằng 0: tỷ số không xác định.');
    if (def.posDen && d.v < 0) return fail(Object.assign(base, { inputs, warnings: warns }), d.label + ' âm (' + fmt(d.v) + '): tỷ số không có ý nghĩa kinh tế, không hiển thị.');
    let v = n.v / d.v, last;
    const steps = (B ? ['Quy về năm: ' + B.note] : []).concat(n.how, d.how);
    if (def.unit === '%') last = def.name + ' = ' + fmt(n.v) + ' / ' + fmt(d.v) + ' = ' + pct(v);
    else last = def.name + ' = ' + fmt(n.v) + ' / ' + fmt(d.v) + ' = ' + fmt(v) + (def.unit ? ' ' + def.unit : '');
    if (def.mult) { const v2 = v * def.mult; last += ' ; × ' + def.mult + ' = ' + fmt(v2); v = v2; }
    steps.push('Thay số: ' + last);
    return result(Object.assign(base, { value: v, inputs, steps, warnings: warns, proxy: !!(n.proxy || d.proxy) }));
  }

  const R = (o) => o; // khai báo cho dễ đọc
  const DEFS = [
    // ---- Khả năng sinh lời ----
    R({ key: 'gpm', group: 'Khả năng sinh lời', name: 'Biên lợi nhuận gộp', en: 'Gross Profit Margin', unit: '%', formula: 'Lợi nhuận gộp / Doanh thu thuần', meaning: 'Phần doanh thu còn lại sau giá vốn; phản ánh sức mạnh định giá và hiệu quả sản xuất.', limits: 'Phụ thuộc cách phân loại chi phí vào giá vốn; không so sánh máy móc giữa các ngành.', num: item('grossProfit', 'Lợi nhuận gộp'), den: item('revenue', 'Doanh thu thuần'), posDen: true }),
    R({ key: 'ebitMargin', group: 'Khả năng sinh lời', name: 'Biên EBIT', en: 'Operating (EBIT) Margin', unit: '%', formula: 'EBIT / Doanh thu thuần', meaning: 'Lợi nhuận trước lãi vay và thuế trên mỗi đồng doanh thu.', limits: 'EBIT ở đây = LNTT + chi phí lãi vay, nên còn chứa doanh thu tài chính và thu nhập khác.', num: item('ebit'), den: item('revenue', 'Doanh thu thuần'), posDen: true }),
    R({ key: 'ebitdaMargin', group: 'Khả năng sinh lời', name: 'Biên EBITDA', en: 'EBITDA Margin', unit: '%', formula: 'EBITDA / Doanh thu thuần', meaning: 'Khả năng tạo lợi nhuận hoạt động trước khấu hao.', limits: 'Bỏ qua nhu cầu tái đầu tư tài sản cố định (CAPEX).', num: item('ebitda'), den: item('revenue', 'Doanh thu thuần'), posDen: true }),
    R({ key: 'npm', group: 'Khả năng sinh lời', name: 'Biên lợi nhuận ròng', en: 'Net Profit Margin', unit: '%', formula: 'Lợi nhuận sau thuế / Doanh thu thuần', meaning: 'Lợi nhuận cuối cùng trên mỗi đồng doanh thu.', limits: 'Chịu ảnh hưởng của cơ cấu vốn, thuế và khoản bất thường.', num: item('npat', 'Lợi nhuận sau thuế'), den: item('revenue', 'Doanh thu thuần'), posDen: true }),
    R({ key: 'roa', group: 'Khả năng sinh lời', name: 'ROA', en: 'Return on Assets', unit: '%', formula: 'LNST / Tổng tài sản bình quân', meaning: 'Hiệu quả sử dụng toàn bộ tài sản để tạo lợi nhuận.', limits: 'Tử số đã trừ lãi vay trong khi mẫu số gồm tài sản tài trợ bằng nợ.', num: item('npat', 'Lợi nhuận sau thuế'), den: avgItem('totalAssets', 'Tổng tài sản'), posDen: true }),
    R({ key: 'roe', group: 'Khả năng sinh lời', name: 'ROE', en: 'Return on Equity', unit: '%', formula: 'LNST thuộc cổ đông công ty mẹ / VCSH công ty mẹ bình quân', meaning: 'Khả năng tạo ra lợi nhuận trên vốn chủ sở hữu của cổ đông công ty mẹ.', limits: 'ROE cao có thể đến từ đòn bẩy cao; VCSH âm hoặc rất nhỏ làm ROE mất ý nghĩa. Dùng DuPont để tách nguồn gốc.', num: item('npatParent', 'LNST cổ đông công ty mẹ'), den: avgItem('equity', 'VCSH công ty mẹ'), posDen: true }),
    R({ key: 'roic', group: 'Khả năng sinh lời', name: 'ROIC', en: 'Return on Invested Capital', unit: '%', formula: 'NOPAT / Vốn đầu tư bình quân; NOPAT = EBIT × (1 − thuế suất thực tế)', meaning: 'Lợi nhuận hoạt động sau thuế trên vốn do cổ đông và chủ nợ cung cấp.', limits: 'Thuế suất thực tế có thể biến động; IC chưa loại tài sản ngoài hoạt động khác ngoài tiền và ĐTTC ngắn hạn.', num: (c) => { const e = val(c, 'ebit'), t = val(c, 'taxRate'); const v = isNum(e) && isNum(t) ? e * (1 - t) : null; return { label: 'NOPAT', v, parts: [inp('EBIT', e, U, c.__src), inp('Thuế suất thực tế', t, '', 'Thuế TNDN / LNTT')], how: [DERIVED.ebit.def, 'NOPAT = ' + fmt(e) + ' × (1 − ' + pct(t) + ') = ' + fmt(v)], warn: [] }; }, den: avgItem('investedCapital'), posDen: true }),
    // ---- Thanh toán ----
    R({ key: 'current', group: 'Khả năng thanh toán', name: 'Hệ số thanh toán hiện hành', en: 'Current Ratio', unit: 'lần', formula: 'Tài sản ngắn hạn / Nợ ngắn hạn', meaning: 'Mức tài sản ngắn hạn đảm bảo cho nợ ngắn hạn.', limits: 'Không phản ánh chất lượng hàng tồn kho và khoản phải thu.', num: item('currentAssets', 'Tài sản ngắn hạn'), den: item('currentLiab', 'Nợ ngắn hạn'), posDen: true }),
    R({ key: 'quick', group: 'Khả năng thanh toán', name: 'Hệ số thanh toán nhanh', en: 'Quick Ratio', unit: 'lần', formula: '(Tài sản ngắn hạn − Hàng tồn kho) / Nợ ngắn hạn', meaning: 'Khả năng trả nợ ngắn hạn không cần bán hàng tồn kho.', limits: 'Vẫn bao gồm phải thu có thể khó đòi.', num: (c) => { const v = sub(c.currentAssets, c.inventory); return { label: 'TSNH − HTK', v, parts: [inp('Tài sản ngắn hạn', c.currentAssets, U, c.__src), inp('Hàng tồn kho', c.inventory, U, c.__src)], how: ['TSNH − HTK = ' + fmt(c.currentAssets) + ' − ' + fmt(c.inventory) + ' = ' + fmt(v)], warn: [] }; }, den: item('currentLiab', 'Nợ ngắn hạn'), posDen: true }),
    R({ key: 'cashRatio', group: 'Khả năng thanh toán', name: 'Hệ số thanh toán tiền mặt', en: 'Cash Ratio', unit: 'lần', formula: '(Tiền + ĐTTC ngắn hạn) / Nợ ngắn hạn', meaning: 'Khả năng trả nợ ngắn hạn ngay bằng tài sản có tính thanh khoản cao nhất.', limits: 'Tiền có thể bị hạn chế sử dụng (ký quỹ, cầm cố).', num: (c) => { const v = add(c.cash, c.stInvest); return { label: 'Tiền + ĐTTC ngắn hạn', v, parts: [inp('Tiền và tương đương tiền', c.cash, U, c.__src), inp('Đầu tư tài chính ngắn hạn', c.stInvest, U, c.__src)], how: ['Tiền + ĐTTC NH = ' + fmt(c.cash) + ' + ' + fmt(c.stInvest) + ' = ' + fmt(v)], warn: [] }; }, den: item('currentLiab', 'Nợ ngắn hạn'), posDen: true }),
    R({ key: 'ocfRatio', group: 'Khả năng thanh toán', name: 'Dòng tiền HĐKD / Nợ ngắn hạn', en: 'Operating Cash Flow Ratio', unit: 'lần', formula: 'CFO / Nợ ngắn hạn', meaning: 'Khả năng trả nợ ngắn hạn bằng dòng tiền tạo ra trong kỳ.', limits: 'CFO biến động mạnh theo vốn lưu động.', num: item('cfo', 'Lưu chuyển tiền thuần từ HĐKD (CFO)'), den: item('currentLiab', 'Nợ ngắn hạn'), posDen: true }),
    R({ key: 'icr', group: 'Khả năng thanh toán', name: 'Khả năng trả lãi vay', en: 'Interest Coverage Ratio', unit: 'lần', formula: 'EBIT / Chi phí lãi vay', meaning: 'Số lần lợi nhuận hoạt động bao phủ chi phí lãi vay.', limits: 'Không tính đến nghĩa vụ trả gốc; dùng thêm DSCR khi có lịch trả nợ.', num: item('ebit'), den: item('interestExp', 'Chi phí lãi vay'), posDen: true }),
    // ---- Cơ cấu vốn ----
    R({ key: 'de', group: 'Cơ cấu vốn và đòn bẩy', name: 'Nợ vay / VCSH', en: 'Debt / Equity', unit: 'lần', formula: '(Vay ngắn hạn + Vay dài hạn) / VCSH', meaning: 'Mức sử dụng nợ vay tài chính so với vốn chủ.', limits: 'Chỉ tính nợ vay tài chính, không gồm phải trả người bán — phân biệt với Tổng nợ phải trả / VCSH.', num: item('debt'), den: item('equity', 'Vốn chủ sở hữu'), posDen: true }),
    R({ key: 'liabAssets', group: 'Cơ cấu vốn và đòn bẩy', name: 'Tổng nợ phải trả / Tổng tài sản', en: 'Liabilities / Assets', unit: '%', formula: 'Tổng nợ phải trả / Tổng tài sản', meaning: 'Tỷ trọng tài sản được tài trợ bởi toàn bộ nợ phải trả (gồm nợ chiếm dụng).', limits: 'Gồm cả nợ không chịu lãi.', num: item('totalLiab', 'Tổng nợ phải trả'), den: item('totalAssets', 'Tổng tài sản'), posDen: true }),
    R({ key: 'equityRatio', group: 'Cơ cấu vốn và đòn bẩy', name: 'Tỷ lệ vốn chủ', en: 'Equity Ratio', unit: '%', formula: 'VCSH / Tổng tài sản', meaning: 'Mức tự chủ tài chính.', limits: 'VCSH theo giá trị sổ sách.', num: item('equity', 'Vốn chủ sở hữu'), den: item('totalAssets', 'Tổng tài sản'), posDen: true }),
    R({ key: 'ndEbitda', group: 'Cơ cấu vốn và đòn bẩy', name: 'Nợ ròng / EBITDA', en: 'Net Debt / EBITDA', unit: 'lần', formula: 'Nợ ròng / EBITDA', meaning: 'Số năm EBITDA cần để trả hết nợ ròng (xấp xỉ).', limits: 'EBITDA âm hoặc rất nhỏ làm chỉ số mất ý nghĩa; nợ ròng âm nghĩa là tiền ròng.', num: item('netDebt'), den: item('ebitda'), posDen: true }),
    R({ key: 'finLev', group: 'Cơ cấu vốn và đòn bẩy', name: 'Đòn bẩy tài chính', en: 'Financial Leverage (Assets/Equity)', unit: 'lần', formula: 'Tổng tài sản bình quân / VCSH bình quân', meaning: 'Hệ số nhân vốn chủ trong DuPont.', limits: 'Giá trị sổ sách.', num: avgItem('totalAssets', 'Tổng tài sản'), den: avgItem('equity', 'VCSH'), posDen: true }),
    // ---- Hiệu quả hoạt động ----
    R({ key: 'assetTurn', group: 'Hiệu quả hoạt động', name: 'Vòng quay tổng tài sản', en: 'Asset Turnover', unit: 'vòng', formula: 'Doanh thu thuần / Tổng tài sản bình quân', meaning: 'Mỗi đồng tài sản tạo ra bao nhiêu đồng doanh thu.', limits: 'Khác biệt lớn giữa ngành thâm dụng vốn và ngành dịch vụ.', num: item('revenue', 'Doanh thu thuần'), den: avgItem('totalAssets', 'Tổng tài sản'), posDen: true }),
    R({ key: 'faTurn', group: 'Hiệu quả hoạt động', name: 'Vòng quay tài sản cố định', en: 'Fixed Asset Turnover', unit: 'vòng', formula: 'Doanh thu thuần / TSCĐ bình quân', meaning: 'Hiệu quả khai thác năng lực sản xuất.', limits: 'TSCĐ khấu hao hết làm chỉ số cao giả tạo.', num: item('revenue', 'Doanh thu thuần'), den: avgItem('ppe', 'Tài sản cố định'), posDen: true }),
    R({ key: 'invTurn', group: 'Hiệu quả hoạt động', name: 'Vòng quay hàng tồn kho', en: 'Inventory Turnover', unit: 'vòng', formula: 'Giá vốn hàng bán / Hàng tồn kho bình quân', meaning: 'Tốc độ luân chuyển hàng tồn kho.', limits: 'Tính mùa vụ có thể làm số cuối kỳ không đại diện.', num: item('cogs', 'Giá vốn hàng bán'), den: avgItem('inventory', 'Hàng tồn kho'), posDen: true }),
    R({ key: 'dio', group: 'Hiệu quả hoạt động', name: 'Số ngày tồn kho', en: 'DIO', unit: 'ngày', formula: 'Hàng tồn kho bình quân / Giá vốn × 365', meaning: 'Số ngày bình quân hàng nằm trong kho.', limits: 'Dùng 365 ngày cho kỳ năm.', num: avgItem('inventory', 'Hàng tồn kho'), den: item('cogs', 'Giá vốn hàng bán'), mult: 365, posDen: true }),
    R({ key: 'dso', group: 'Hiệu quả hoạt động', name: 'Số ngày phải thu', en: 'DSO', unit: 'ngày', formula: 'Phải thu khách hàng bình quân / Doanh thu × 365', meaning: 'Số ngày bình quân để thu tiền bán hàng.', limits: 'Dùng doanh thu thuần thay cho doanh thu bán chịu.', note: 'Biến đại diện: dùng doanh thu thuần thay cho doanh thu bán chịu do BCTC không tách riêng.', num: avgItem('receivables', 'Phải thu khách hàng'), den: item('revenue', 'Doanh thu thuần'), mult: 365, posDen: true }),
    R({ key: 'dpo', group: 'Hiệu quả hoạt động', name: 'Số ngày phải trả', en: 'DPO', unit: 'ngày', formula: 'Phải trả người bán bình quân / Giá vốn × 365', meaning: 'Số ngày bình quân doanh nghiệp chiếm dụng vốn nhà cung cấp.', limits: 'Dùng giá vốn thay cho giá trị mua chịu.', note: 'Biến đại diện: dùng giá vốn hàng bán thay cho giá trị mua chịu.', num: avgItem('payables', 'Phải trả người bán'), den: item('cogs', 'Giá vốn hàng bán'), mult: 365, posDen: true }),
    // ---- Chất lượng lợi nhuận ----
    R({ key: 'cfoNi', group: 'Chất lượng lợi nhuận', name: 'CFO / LNST', en: 'CFO / Net Income', unit: 'lần', formula: 'CFO / Lợi nhuận sau thuế', meaning: 'Mức lợi nhuận kế toán chuyển hóa thành tiền.', limits: 'Một năm thấp có thể do chu kỳ vốn lưu động; xem nhiều năm.', num: item('cfo', 'CFO'), den: item('npat', 'Lợi nhuận sau thuế'), posDen: true }),
    R({ key: 'accrual', group: 'Chất lượng lợi nhuận', name: 'Accrual Ratio', en: 'Accrual Ratio (cash-flow based)', unit: '%', formula: '(LNST − CFO − CFI) / Tổng tài sản bình quân', meaning: 'Phần lợi nhuận đến từ dồn tích thay vì dòng tiền; cao là tín hiệu cần kiểm tra thêm.', limits: 'Là chỉ báo cảnh báo, không phải bằng chứng sai phạm.', num: (c) => { const v = isNum(c.npat) && isNum(c.cfo) && isNum(c.cfi) ? c.npat - c.cfo - c.cfi : null; return { label: 'Dồn tích', v, parts: [inp('LNST', c.npat, U, c.__src), inp('CFO', c.cfo, U, c.__src), inp('CFI', c.cfi, U, c.__src)], how: ['Dồn tích = ' + fmt(c.npat) + ' − ' + fmt(c.cfo) + ' − (' + fmt(c.cfi) + ') = ' + fmt(v)], warn: [] }; }, den: avgItem('totalAssets', 'Tổng tài sản'), posDen: true }),
  ];

  function computeRatio(key, c, p) {
    const def = DEFS.find((d) => d.key === key);
    if (def) return makeRatio(def, c, p);
    if (key === 'ccc') return ccc(c, p);
    if (key === 'dupont') return dupont(c, p);
    return null;
  }
  function ccc(c, p) {
    const a = computeRatio('dio', c, p), b = computeRatio('dso', c, p), d = computeRatio('dpo', c, p);
    const base = { name: 'Chu kỳ chuyển đổi tiền mặt', en: 'Cash Conversion Cycle', key: 'ccc', unit: 'ngày', formula: 'CCC = DIO + DSO − DPO', period: c.__period, meta: { meaning: 'Số ngày từ khi trả tiền cho nhà cung cấp đến khi thu tiền khách hàng.', limits: 'Kế thừa các biến đại diện của DSO và DPO.', group: 'Hiệu quả hoạt động' } };
    const inputs = [inp('DIO', a.value, 'ngày'), inp('DSO', b.value, 'ngày'), inp('DPO', d.value, 'ngày')];
    if (![a, b, d].every((x) => x.valid)) return fail(Object.assign(base, { inputs }), 'Thiếu một trong các thành phần DIO/DSO/DPO.');
    const v = a.value + b.value - d.value;
    return result(Object.assign(base, { value: v, inputs, steps: [...a.steps, ...b.steps, ...d.steps, 'CCC = ' + fmt(a.value) + ' + ' + fmt(b.value) + ' − ' + fmt(d.value) + ' = ' + fmt(v) + ' ngày'], warnings: [...new Set([...a.warnings, ...b.warnings, ...d.warnings])] }));
  }
  function dupont(c, p) {
    const m = makeRatio(DEFS.find((d) => d.key === 'npm'), c, p);
    const at = makeRatio(DEFS.find((d) => d.key === 'assetTurn'), c, p);
    const lev = makeRatio(DEFS.find((d) => d.key === 'finLev'), c, p);
    const base = { name: 'ROE theo DuPont (3 nhân tố)', en: 'DuPont ROE', key: 'dupont', unit: '%', formula: 'ROE = Biên LN ròng × Vòng quay tài sản × Đòn bẩy tài chính', period: c.__period, meta: { meaning: 'Tách ROE thành hiệu quả sinh lời, hiệu quả sử dụng tài sản và đòn bẩy.', limits: 'Dùng LNST toàn doanh nghiệp và VCSH công ty mẹ, nên có thể lệch nhẹ so với ROE cổ đông công ty mẹ khi có lợi ích CĐ không kiểm soát.', group: 'Khả năng sinh lời' } };
    const inputs = [inp('Biên LN ròng', m.value, '%'), inp('Vòng quay tài sản', at.value, 'vòng'), inp('Đòn bẩy tài chính', lev.value, 'lần')];
    if (![m, at, lev].every((x) => x.valid)) return fail(Object.assign(base, { inputs }), 'Thiếu thành phần DuPont.');
    const v = m.value * at.value * lev.value;
    return result(Object.assign(base, { value: v, inputs, intermediates: { margin: m.value, turnover: at.value, leverage: lev.value }, steps: [...m.steps, ...at.steps, ...lev.steps, 'ROE (DuPont) = ' + pct(m.value) + ' × ' + fmt(at.value, 3) + ' × ' + fmt(lev.value, 3) + ' = ' + pct(v)], warnings: [...new Set([...m.warnings, ...at.warnings, ...lev.warnings])] }));
  }

  function growth(key, label, c, p) {
    const base = { name: 'Tăng trưởng ' + label, en: label + ' growth (YoY)', key: 'g_' + key, unit: '%', formula: '(Kỳ này − Kỳ trước) / |Kỳ trước|', period: c.__period, meta: { group: 'Tăng trưởng', meaning: 'Tốc độ thay đổi so với cùng kỳ năm trước.', limits: 'Kỳ gốc âm hoặc rất nhỏ làm tỷ lệ tăng trưởng mất ý nghĩa.' } };
    const qc = qIndex(c.__period), qp = p ? qIndex(p.__period) : null;
    if ((qc !== null || qp !== null) && !(qc !== null && qp === qc - 4)) {
      const why = qc !== null ? 'Dữ liệu quý: cần quý cùng kỳ năm trước (' + (Math.floor(qc / 4) - 1) + 'Q' + ((qc % 4) + 1) + ') để so sánh; không so với quý liền trước vì doanh thu, lợi nhuận theo quý có tính mùa vụ.' : 'Kỳ trước là quý, kỳ này là năm: không so sánh trực tiếp được.';
      return fail(Object.assign(base, { inputs: [inp(label + ' ' + c.__period, val(c, key), U, c.__src)] }), why);
    }
    const vc = val(c, key), vp = p ? val(p, key) : null;
    const inputs = [inp(label + ' ' + c.__period, vc, U, c.__src), inp(label + ' ' + (p ? p.__period : 'kỳ trước'), vp, U, p ? p.__src : '')];
    if (!isNum(vc) || !isNum(vp)) return fail(Object.assign(base, { inputs }), 'Thiếu dữ liệu kỳ trước.');
    if (vp <= 0) return fail(Object.assign(base, { inputs }), 'Kỳ gốc ≤ 0: tỷ lệ tăng trưởng không có ý nghĩa.');
    const v = (vc - vp) / vp;
    return result(Object.assign(base, { value: v, inputs, steps: ['(' + fmt(vc) + ' − ' + fmt(vp) + ') / ' + fmt(vp) + ' = ' + pct(v)] }));
  }
  function cagr(first, last, years, label) {
    const base = { name: 'CAGR ' + (label || ''), en: 'Compound Annual Growth Rate', unit: '%', formula: 'CAGR = (Giá trị cuối / Giá trị đầu)^(1/n) − 1', meta: { group: 'Tăng trưởng', meaning: 'Tốc độ tăng trưởng kép bình quân năm.', limits: 'Chỉ dùng hai điểm đầu–cuối, bỏ qua biến động giữa kỳ.' } };
    const inputs = [inp('Giá trị đầu', first), inp('Giá trị cuối', last), inp('Số năm n', years, 'năm')];
    if (!isNum(first) || !isNum(last) || !isNum(years) || years <= 0) return fail(Object.assign(base, { inputs }), 'Thiếu dữ liệu hoặc số năm không hợp lệ.');
    if (first <= 0 || last <= 0) return fail(Object.assign(base, { inputs }), 'Giá trị đầu hoặc cuối ≤ 0: CAGR không xác định.');
    const v = Math.pow(last / first, 1 / years) - 1;
    return result(Object.assign(base, { value: v, inputs, steps: ['(' + fmt(last) + ' / ' + fmt(first) + ')^(1/' + years + ') − 1 = ' + pct(v)] }));
  }

  // ---- Chỉ số trên mỗi cổ phiếu và định giá thị trường ----
  function perShare(c, price) {
    const sh = c.shares; // triệu cp
    const src = c.__src;
    const out = {};
    const shWarn = 'Dùng số cổ phiếu lưu hành cuối kỳ thay cho số bình quân gia quyền (biến đại diện).';
    const epsV = isNum(c.npatParent) && isNum(sh) && sh > 0 ? (c.npatParent * 1e9) / (sh * 1e6) : null;
    out.eps = isNum(epsV) ? result({ name: 'EPS', en: 'Earnings per Share', unit: 'đồng/cp', formula: 'EPS = LNST cổ đông công ty mẹ / Số cổ phiếu lưu hành', value: epsV, inputs: [inp('LNST cổ đông công ty mẹ', c.npatParent, U, src), inp('Số cổ phiếu lưu hành', sh, 'triệu cp', src)], steps: ['EPS = ' + fmt(c.npatParent) + ' tỷ × 10⁹ / (' + fmt(sh) + ' triệu × 10⁶) = ' + fmt(epsV, 0) + ' đồng/cp'], warnings: [shWarn, 'Chưa loại trừ quỹ khen thưởng phúc lợi (nếu có) khỏi lợi nhuận.'], meta: { group: 'Định giá' } }) : fail({ name: 'EPS', unit: 'đồng/cp' }, 'Thiếu lợi nhuận hoặc số cổ phiếu.');
    const bv = isNum(c.equity) && isNum(sh) && sh > 0 ? (c.equity * 1e9) / (sh * 1e6) : null;
    out.bvps = isNum(bv) ? result({ name: 'BVPS', en: 'Book Value per Share', unit: 'đồng/cp', formula: 'BVPS = VCSH công ty mẹ / Số cổ phiếu lưu hành', value: bv, inputs: [inp('VCSH công ty mẹ', c.equity, U, src), inp('Số cổ phiếu', sh, 'triệu cp', src)], steps: ['BVPS = ' + fmt(c.equity) + ' tỷ × 10⁹ / (' + fmt(sh) + ' triệu × 10⁶) = ' + fmt(bv, 0) + ' đồng/cp'], warnings: [], meta: { group: 'Định giá' } }) : fail({ name: 'BVPS', unit: 'đồng/cp' }, 'Thiếu VCSH hoặc số cổ phiếu.');
    if (isNum(price)) {
      const pIn = inp('Giá thị trường', price, 'đồng/cp', 'Giá tại ngày định giá');
      out.pe = !out.eps.valid ? fail({ name: 'P/E', unit: 'lần' }, 'Thiếu EPS.') : out.eps.value <= 0 ? fail({ name: 'P/E', unit: 'lần', inputs: [pIn, inp('EPS', out.eps.value, 'đồng/cp')] }, 'EPS ≤ 0: P/E không có ý nghĩa kinh tế, không hiển thị.') : result({ name: 'P/E', en: 'Price / Earnings', unit: 'lần', formula: 'P/E = Giá / EPS', value: price / out.eps.value, inputs: [pIn, inp('EPS', out.eps.value, 'đồng/cp')], steps: ['P/E = ' + fmt(price, 0) + ' / ' + fmt(out.eps.value, 0) + ' = ' + fmt(price / out.eps.value) + ' lần'], warnings: out.eps.warnings, meta: { group: 'Định giá', meaning: 'Số đồng nhà đầu tư trả cho một đồng lợi nhuận.', limits: 'P/E thấp không đồng nghĩa với rẻ; cần đối chiếu tăng trưởng, rủi ro và chất lượng lợi nhuận.' } });
      out.pb = !out.bvps.valid || out.bvps.value <= 0 ? fail({ name: 'P/B', unit: 'lần' }, 'BVPS không hợp lệ (≤ 0 hoặc thiếu).') : result({ name: 'P/B', en: 'Price / Book', unit: 'lần', formula: 'P/B = Giá / BVPS', value: price / out.bvps.value, inputs: [pIn, inp('BVPS', out.bvps.value, 'đồng/cp')], steps: ['P/B = ' + fmt(price, 0) + ' / ' + fmt(out.bvps.value, 0) + ' = ' + fmt(price / out.bvps.value) + ' lần'], meta: { group: 'Định giá', meaning: 'Giá thị trường so với giá trị sổ sách mỗi cổ phiếu.', limits: 'Giá trị sổ sách có thể khác xa giá trị hợp lý của tài sản.' } });
      const mcap = isNum(sh) ? (price * sh * 1e6) / 1e9 : null; // tỷ đồng
      const nd = val(c, 'netDebt'), ev = isNum(mcap) && isNum(nd) && isNum(c.minority) ? mcap + nd + c.minority : null, ebitda = val(c, 'ebitda');
      out.mcap = result({ name: 'Vốn hóa thị trường', en: 'Market Capitalization', unit: U, formula: 'Vốn hóa = Giá × Số cổ phiếu', value: mcap, inputs: [pIn, inp('Số cổ phiếu', sh, 'triệu cp', src)], steps: ['Vốn hóa = ' + fmt(price, 0) + ' × ' + fmt(sh) + ' triệu cp / 10⁹ = ' + fmt(mcap) + ' tỷ đồng'], warnings: ['Vốn hóa thị trường không phải giá trị nội tại.'] });
      out.evEbitda = !isNum(ev) || !isNum(ebitda) ? fail({ name: 'EV/EBITDA', unit: 'lần' }, 'Thiếu dữ liệu EV hoặc EBITDA.') : ebitda <= 0 ? fail({ name: 'EV/EBITDA', unit: 'lần' }, 'EBITDA ≤ 0: hệ số không có ý nghĩa.') : result({ name: 'EV/EBITDA', en: 'Enterprise Value / EBITDA', unit: 'lần', formula: 'EV = Vốn hóa + Nợ ròng + Lợi ích CĐ không kiểm soát; EV/EBITDA = EV / EBITDA', value: ev / ebitda, inputs: [inp('Vốn hóa', mcap, U), inp('Nợ ròng', nd, U, src), inp('Lợi ích CĐ không kiểm soát', c.minority, U, src), inp('EBITDA', ebitda, U, src)], steps: ['EV = ' + fmt(mcap) + ' + ' + fmt(nd) + ' + ' + fmt(c.minority) + ' = ' + fmt(ev) + ' tỷ đồng', 'EV/EBITDA = ' + fmt(ev) + ' / ' + fmt(ebitda) + ' = ' + fmt(ev / ebitda) + ' lần'], intermediates: { ev }, meta: { group: 'Định giá', meaning: 'Giá trị doanh nghiệp so với lợi nhuận hoạt động trước khấu hao.', limits: 'Cần nhất quán định nghĩa EBITDA và các khoản điều chỉnh EV giữa doanh nghiệp so sánh.' } });
      const dps = isNum(c.dividendsPaid) && isNum(sh) && sh > 0 ? (c.dividendsPaid * 1e9) / (sh * 1e6) : null;
      out.divYield = isNum(dps) ? result({ name: 'Tỷ suất cổ tức', en: 'Dividend Yield', unit: '%', formula: 'Cổ tức tiền mặt/cp đã trả trong kỳ / Giá', value: dps / price, inputs: [inp('Cổ tức đã trả', c.dividendsPaid, U, src), inp('Số cổ phiếu', sh, 'triệu cp'), pIn], steps: ['DPS ≈ ' + fmt(c.dividendsPaid) + ' tỷ × 10⁹ / (' + fmt(sh) + ' triệu × 10⁶) = ' + fmt(dps, 0) + ' đồng', 'Tỷ suất = ' + fmt(dps, 0) + ' / ' + fmt(price, 0) + ' = ' + pct(dps / price)], warnings: ['DPS ước tính từ tiền cổ tức đã trả trên BCLCTT, có thể gồm cổ tức trả cho CĐ không kiểm soát.'] }) : fail({ name: 'Tỷ suất cổ tức', unit: '%' }, 'Thiếu dữ liệu cổ tức.');
    }
    const B = c.__basis;
    if (B) {
      const keyOf = { eps: 'npatParent', divYield: 'dividendsPaid' };
      ['eps', 'pe', 'evEbitda', 'divYield'].forEach((k) => {
        const r = out[k];
        if (!r) return;
        r.name += ' (' + B.tag + ')';
        r.warnings = [B.note].concat(r.warnings || []);
        if (r.valid && keyOf[k]) r.steps = [basisHow(k === 'eps' ? 'LNST cổ đông công ty mẹ (' + B.tag + ')' : 'Cổ tức đã trả (' + B.tag + ')', B, keyOf[k], c[keyOf[k]])].concat(r.steps || []);
        (r.inputs || []).forEach((x) => { if (/^LNST|^Cổ tức|^EBITDA/.test(x.label) && x.label.indexOf(B.tag) < 0) x.label += ' (' + B.tag + ')'; });
      });
    }
    return out;
  }

  function computeAll(periods) {
    // periods: mảng theo thời gian tăng dần
    // Kỳ quý: tỷ số trộn dòng/số dư, CCC và DuPont tính trên cơ sở năm (basisAt); tăng trưởng so với cùng kỳ năm trước
    return periods.map((c, i) => {
      const p = i > 0 ? periods[i - 1] : null, B = basisAt(periods, i), q = B.mode !== 'year';
      const r = {};
      DEFS.forEach((d) => (r[d.key] = q && MIX.includes(d.key) ? makeRatio(d, B.c, B.p) : makeRatio(d, c, p)));
      r.ccc = q ? ccc(B.c, B.p) : ccc(c, p);
      r.dupont = q ? dupont(B.c, B.p) : dupont(c, p);
      const qc = qIndex(c.__period), py = qc === null ? p : periods.find((x) => qIndex(x.__period) === qc - 4) || p;
      r.g_revenue = growth('revenue', 'doanh thu', c, py);
      r.g_npat = growth('npatParent', 'LNST cổ đông mẹ', c, py);
      r.g_assets = growth('totalAssets', 'tổng tài sản', c, py);
      return r;
    });
  }
  const GROUPS = ['Khả năng sinh lời', 'Khả năng thanh toán', 'Cơ cấu vốn và đòn bẩy', 'Hiệu quả hoạt động', 'Tăng trưởng', 'Chất lượng lợi nhuận'];
  const ORDER = DEFS.map((d) => d.key).concat(['ccc', 'dupont', 'g_revenue', 'g_npat', 'g_assets']);

  E.ratios = { DEFS, DERIVED, GROUPS, ORDER, MIX, FLOWS, val, computeRatio, computeAll, growth, cagr, perShare, ccc, dupont, qIndex, isQuarter, basisAt, latest, annualSeries, spanYears, histCagr };
})(typeof window !== 'undefined' ? window : globalThis);
