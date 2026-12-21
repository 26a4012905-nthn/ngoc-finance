/* NFT Calculation Engine — Tài chính doanh nghiệp cho nhà đầu tư, quỹ, đo lường hiệu quả mở rộng, tài chính hành vi (v1.8.0)
 * - exRights: giá tham chiếu điều chỉnh ngày giao dịch không hưởng quyền (cổ tức tiền, quyền mua, cổ phiếu thưởng/cổ tức cổ phiếu)
 * - mmTax: định lý Modigliani – Miller có thuế (1963)
 * - vcMethod: định giá khởi nghiệp theo phương pháp quỹ đầu tư mạo hiểm (VC method), pre-money/post-money
 * - fundNav: giá trị tài sản ròng của quỹ, giá phát hành/mua lại; etfPremium: chênh lệch giá – iNAV
 * - treynor, jensen, m2, infoRatio, trackingError, tMean: đo lường hiệu quả và kiểm định thống kê
 * - prospect, disposition: lý thuyết triển vọng (Tversky & Kahneman 1992), hiệu ứng phân bổ (Odean 1998)
 */
(function (G) {
  'use strict';
  const NFT = G.NFT, E = NFT.engine;
  const { isNum, fmt, pct, result, fail, inp, mean, stdev } = E;

  /* exRights: P_đc = (P − D + PR × I₁) / (1 + I₁ + I₂)
   * P: giá đóng cửa phiên liền trước ngày không hưởng quyền; D: cổ tức tiền/cp; PR: giá phát hành quyền mua;
   * I₁: số cổ phiếu mới được mua trên 1 cổ phiếu cũ; I₂: số cổ phiếu thưởng/cổ tức cổ phiếu trên 1 cổ phiếu cũ. */
  function exRights(o) {
    o = o || {};
    const P = o.price, D = o.cash || 0, PR = o.rightsPrice || 0, I1 = o.rightsRatio || 0, I2 = o.bonusRatio || 0;
    const base = { name: 'Giá tham chiếu điều chỉnh ngày không hưởng quyền', unit: 'đồng', formula: 'P_đc = (P − D + PR × I₁) / (1 + I₁ + I₂)', method: 'Giữ nguyên tổng giá trị của cổ đông: vốn hóa trước quyền − tiền chi ra + tiền góp thêm, chia cho số cổ phiếu sau quyền',
      inputs: [inp('Giá đóng cửa trước ngày không hưởng quyền P', P, 'đồng'), inp('Cổ tức tiền mỗi cổ phiếu D', D, 'đồng'), inp('Giá phát hành quyền mua PR', PR, 'đồng'), inp('Tỷ lệ quyền mua I₁ (cp mới/cp cũ)', I1, 'lần'), inp('Tỷ lệ cổ phiếu thưởng, cổ tức cổ phiếu I₂', I2, 'lần')] };
    if (!isNum(P) || ![D, PR, I1, I2].every(isNum)) return fail(base, 'Thiếu dữ liệu.');
    if (!(P > 0) || D < 0 || PR < 0 || I1 < 0 || I2 < 0) return fail(base, 'Giá phải > 0; các tỷ lệ không âm.');
    if (D >= P) return fail(base, 'Cổ tức tiền không thể ≥ giá cổ phiếu.');
    const num = P - D + PR * I1, den = 1 + I1 + I2, v = num / den, warns = [];
    if (I1 > 0 && PR >= P) warns.push('Giá phát hành quyền mua (' + fmt(PR, 0) + ') ≥ giá thị trường: theo quy chế, Sở GDCK không điều chỉnh giá cho phần quyền mua này. Kiểm tra thông báo của Sở.');
    warns.push('Sở GDCK làm tròn theo bước giá và công bố giá tham chiếu chính thức; số tính ở đây là để hiểu nguyên tắc. Kiểm tra quy chế giao dịch hiện hành.');
    return result(Object.assign(base, { value: v, intermediates: { numerator: num, denominator: den, drop: P - v, dropPct: (P - v) / P },
      steps: ['Tử số = ' + fmt(P, 0) + ' − ' + fmt(D, 0) + ' + ' + fmt(PR, 0) + ' × ' + fmt(I1, 4) + ' = ' + fmt(num, 2), 'Mẫu số = 1 + ' + fmt(I1, 4) + ' + ' + fmt(I2, 4) + ' = ' + fmt(den, 4), 'P_đc = ' + fmt(num, 2) + ' / ' + fmt(den, 4) + ' = ' + fmt(v, 2) + ' đồng (giảm ' + pct((P - v) / P) + ' so với P)'],
      warnings: warns }));
  }

  /* mmTax: V_L = V_U + t·D; r_E = r₀ + (r₀ − r_D)(1 − t)·D/E; WACC = E/V·r_E + D/V·r_D(1 − t) */
  function mmTax(o) {
    o = o || {};
    const VU = o.vu, t = o.tax, D = o.debt, r0 = o.r0, rD = o.rd;
    const base = { name: 'Giá trị doanh nghiệp có vay nợ (Modigliani – Miller có thuế)', unit: '', formula: 'V_L = V_U + t × D', method: 'Modigliani & Miller (1963): nợ vĩnh viễn, lá chắn thuế chiết khấu bằng r_D; không tính chi phí kiệt quệ tài chính',
      inputs: [inp('Giá trị DN không vay nợ V_U', VU), inp('Thuế suất thuế TNDN t', t), inp('Nợ vay D', D), inp('Chi phí vốn khi không vay r₀', r0), inp('Lãi suất nợ vay r_D', rD)] };
    if (![VU, t, D, r0, rD].every(isNum)) return fail(base, 'Thiếu dữ liệu.');
    if (!(VU > 0 && D >= 0 && t >= 0 && t < 1)) return fail(base, 'V_U > 0, D ≥ 0, 0 ≤ t < 1.');
    const VL = VU + t * D, Eq = VL - D;
    if (!(Eq > 0)) return fail(base, 'Vốn chủ sở hữu ≤ 0: nợ vượt giá trị doanh nghiệp.');
    const rE = r0 + (r0 - rD) * (1 - t) * D / Eq, wacc = Eq / VL * rE + D / VL * rD * (1 - t);
    return result(Object.assign(base, { value: VL, intermediates: { equity: Eq, taxShield: t * D, rE, wacc },
      steps: ['Lá chắn thuế = t × D = ' + pct(t, 0) + ' × ' + fmt(D) + ' = ' + fmt(t * D), 'V_L = ' + fmt(VU) + ' + ' + fmt(t * D) + ' = ' + fmt(VL), 'E = V_L − D = ' + fmt(Eq), 'r_E = ' + pct(r0) + ' + (' + pct(r0) + ' − ' + pct(rD) + ') × (1 − ' + pct(t, 0) + ') × ' + fmt(D) + '/' + fmt(Eq) + ' = ' + pct(rE, 4), 'WACC = ' + fmt(Eq) + '/' + fmt(VL) + ' × ' + pct(rE, 4) + ' + ' + fmt(D) + '/' + fmt(VL) + ' × ' + pct(rD) + ' × (1 − ' + pct(t, 0) + ') = ' + pct(wacc, 4)],
      warnings: ['Theo mô hình này vay càng nhiều càng tốt; thực tế chi phí kiệt quệ tài chính và chi phí đại diện tăng theo nợ (lý thuyết đánh đổi) nên tồn tại cơ cấu vốn hợp lý.'] }));
  }

  /* vcMethod: V_post = Giá trị thoái vốn / (1 + r)ⁿ; F = I / V_post; V_pre = V_post − I; nếu dự kiến pha loãng ở các vòng sau (tỷ lệ giữ lại R): F = I / (V_post × R). */
  function vcMethod(o) {
    o = o || {};
    const TV = o.exitValue, r = o.target, n = o.years, I = o.invest, R = isNum(o.retention) ? o.retention : 1;
    const base = { name: 'Tỷ lệ sở hữu nhà đầu tư cần nhận (phương pháp VC)', unit: '%', formula: 'V_post = Giá trị thoái vốn / (1 + r)ⁿ; F = I / (V_post × R); V_pre = I/F − I', method: 'Phương pháp quỹ đầu tư mạo hiểm: chiết khấu giá trị lúc thoái vốn bằng tỷ suất sinh lời mục tiêu',
      inputs: [inp('Giá trị DN lúc thoái vốn', TV), inp('Tỷ suất sinh lời mục tiêu r', r), inp('Số năm đến khi thoái vốn n', n, 'năm'), inp('Số tiền đầu tư I', I), inp('Tỷ lệ giữ lại sau pha loãng R', R)] };
    if (![TV, r, n, I, R].every(isNum)) return fail(base, 'Thiếu dữ liệu.');
    if (!(TV > 0 && r > -1 && n >= 0 && I > 0 && R > 0 && R <= 1)) return fail(base, 'Giá trị thoái vốn, số tiền đầu tư > 0; 0 < R ≤ 1.');
    const post = TV / Math.pow(1 + r, n), F = I / (post * R);
    if (!(F < 1)) return fail(Object.assign(base, { intermediates: { post } }), 'Tỷ lệ sở hữu cần ≥ 100%: số tiền đầu tư quá lớn so với giá trị kỳ vọng.');
    const postEff = I / F, pre = postEff - I;
    return result(Object.assign(base, { value: F, intermediates: { post: postEff, pre, postBeforeDilution: post, multiple: Math.pow(1 + r, n) },
      steps: ['Hệ số nhân vốn mục tiêu = (1 + ' + pct(r, 0) + ')^' + fmt(n, 0) + ' = ' + fmt(Math.pow(1 + r, n), 4) + ' lần', 'Giá trị hiện tại lúc thoái vốn = ' + fmt(TV) + ' / ' + fmt(Math.pow(1 + r, n), 4) + ' = ' + fmt(post, 4)]
        .concat(R < 1 ? ['Tính đến pha loãng (giữ lại ' + pct(R, 0) + '): tỷ lệ cần lúc đầu tư = ' + fmt(I) + ' / (' + fmt(post, 4) + ' × ' + pct(R, 0) + ') = ' + pct(F)] : ['Tỷ lệ sở hữu cần = ' + fmt(I) + ' / ' + fmt(post, 4) + ' = ' + pct(F)])
        .concat(['Định giá post-money = I / F = ' + fmt(postEff, 4), 'Định giá pre-money = ' + fmt(postEff, 4) + ' − ' + fmt(I) + ' = ' + fmt(pre, 4)]),
      warnings: ['Tỷ suất mục tiêu của quỹ mạo hiểm (thường 30–70%/năm ở giai đoạn sớm) đã bao gồm xác suất thất bại cao; đây là con số đàm phán, không phải chi phí vốn theo CAPM.'] }));
  }

  /* fundNav: NAV/CCQ = (Tổng tài sản − Nợ phải trả) / Số CCQ; giá phát hành = NAV × (1 + phí phát hành), giá mua lại = NAV × (1 − phí mua lại). */
  function fundNav(o) {
    o = o || {};
    const A = o.assets, L = o.liabilities || 0, u = o.units, fi = o.issueFee || 0, fr = o.redeemFee || 0;
    const base = { name: 'Giá trị tài sản ròng trên một chứng chỉ quỹ (NAV/CCQ)', unit: 'đồng', formula: 'NAV/CCQ = (Tổng tài sản theo giá thị trường − Nợ phải trả) / Số CCQ đang lưu hành',
      inputs: [inp('Tổng tài sản của quỹ (giá thị trường)', A), inp('Nợ phải trả (phí quản lý, phí lưu ký chưa trả…)', L), inp('Số chứng chỉ quỹ lưu hành', u, 'CCQ'), inp('Phí phát hành', fi), inp('Phí mua lại', fr)] };
    if (![A, L, u].every(isNum)) return fail(base, 'Thiếu dữ liệu.');
    if (!(u > 0)) return fail(base, 'Số CCQ phải > 0.');
    const nav = A - L, v = nav / u;
    return result(Object.assign(base, { value: v, intermediates: { nav, issuePrice: v * (1 + fi), redeemPrice: v * (1 - fr) },
      steps: ['NAV của quỹ = ' + fmt(A, 0) + ' − ' + fmt(L, 0) + ' = ' + fmt(nav, 0), 'NAV/CCQ = ' + fmt(nav, 0) + ' / ' + fmt(u, 0) + ' = ' + fmt(v, 2), 'Giá nhà đầu tư mua (phát hành) = ' + fmt(v, 2) + ' × (1 + ' + pct(fi) + ') = ' + fmt(v * (1 + fi), 2), 'Giá nhà đầu tư bán lại cho quỹ = ' + fmt(v, 2) + ' × (1 − ' + pct(fr) + ') = ' + fmt(v * (1 - fr), 2)],
      warnings: ['Quỹ mở giao dịch theo NAV của kỳ định giá sau thời điểm đặt lệnh (giá tương lai – forward pricing): nhà đầu tư không biết trước giá khớp.'] }));
  }
  function etfPremium(price, inav) {
    const base = { name: 'Chênh lệch giá ETF so với iNAV', unit: '%', formula: 'Chênh lệch = Giá thị trường / iNAV − 1', inputs: [inp('Giá giao dịch chứng chỉ quỹ ETF', price), inp('iNAV (NAV tham chiếu trong phiên)', inav)] };
    if (![price, inav].every(isNum)) return fail(base, 'Thiếu dữ liệu.');
    if (!(price > 0 && inav > 0)) return fail(base, 'Giá và iNAV phải > 0.');
    const v = price / inav - 1;
    return result(Object.assign(base, { value: v, steps: [fmt(price, 2) + ' / ' + fmt(inav, 2) + ' − 1 = ' + pct(v, 3) + (v > 0 ? ' (giá cao hơn giá trị: premium)' : v < 0 ? ' (giá thấp hơn giá trị: discount)' : '')],
      warnings: ['Chênh lệch lớn thường bị thu hẹp nhờ giao dịch hoán đổi của thành viên lập quỹ; nhà đầu tư nhỏ không hoán đổi được nên tránh mua khi premium cao.'] }));
  }

  // ---- Đo lường hiệu quả mở rộng ----
  function treynor(rp, rf, beta) {
    const base = { name: 'Hệ số Treynor', unit: '', formula: 'Treynor = (Rp − Rf) / βp', inputs: [inp('Lợi suất danh mục Rp', rp), inp('Lãi suất phi rủi ro Rf', rf), inp('Beta danh mục βp', beta)] };
    if (![rp, rf, beta].every(isNum)) return fail(base, 'Thiếu dữ liệu.');
    if (!(beta > 0)) return fail(base, 'Beta phải > 0 để Treynor có ý nghĩa.');
    const v = (rp - rf) / beta;
    return result(Object.assign(base, { value: v, steps: ['(' + pct(rp) + ' − ' + pct(rf) + ') / ' + fmt(beta, 3) + ' = ' + fmt(v, 4) + ' (= ' + pct(v) + ' lợi suất vượt trội trên mỗi đơn vị beta)'],
      warnings: ['Treynor chỉ tính rủi ro hệ thống: phù hợp khi danh mục là một phần của danh mục lớn đã đa dạng hóa.'] }));
  }
  function jensen(rp, rf, beta, rm) {
    const base = { name: 'Alpha của Jensen', unit: '%', formula: 'α = Rp − [Rf + βp × (Rm − Rf)]', inputs: [inp('Lợi suất danh mục Rp', rp), inp('Lãi suất phi rủi ro Rf', rf), inp('Beta danh mục βp', beta), inp('Lợi suất thị trường Rm', rm)] };
    if (![rp, rf, beta, rm].every(isNum)) return fail(base, 'Thiếu dữ liệu.');
    const req = rf + beta * (rm - rf), v = rp - req;
    return result(Object.assign(base, { value: v, intermediates: { required: req }, steps: ['Lợi suất yêu cầu theo CAPM = ' + pct(rf) + ' + ' + fmt(beta, 3) + ' × (' + pct(rm) + ' − ' + pct(rf) + ') = ' + pct(req), 'α = ' + pct(rp) + ' − ' + pct(req) + ' = ' + pct(v)] }));
  }
  function m2(rp, rf, sp, rm, sm) {
    const base = { name: 'Thước đo M² (Modigliani – Modigliani)', unit: '%', formula: 'M² = (Rp − Rf) × σm / σp + Rf − Rm', method: 'Lợi suất của danh mục sau khi điều chỉnh về cùng mức rủi ro tổng với thị trường, so với thị trường',
      inputs: [inp('Lợi suất danh mục Rp', rp), inp('Lãi suất phi rủi ro Rf', rf), inp('Độ lệch chuẩn danh mục σp', sp), inp('Lợi suất thị trường Rm', rm), inp('Độ lệch chuẩn thị trường σm', sm)] };
    if (![rp, rf, sp, rm, sm].every(isNum)) return fail(base, 'Thiếu dữ liệu.');
    if (!(sp > 0 && sm > 0)) return fail(base, 'Độ lệch chuẩn phải > 0.');
    const adj = rf + (rp - rf) * sm / sp, v = adj - rm;
    return result(Object.assign(base, { value: v, intermediates: { adjusted: adj }, steps: ['Lợi suất danh mục điều chỉnh rủi ro = ' + pct(rf) + ' + (' + pct(rp) + ' − ' + pct(rf) + ') × ' + pct(sm) + ' / ' + pct(sp) + ' = ' + pct(adj), 'M² = ' + pct(adj) + ' − ' + pct(rm) + ' = ' + pct(v)] }));
  }
  function infoRatio(rp, rb, te) {
    const base = { name: 'Tỷ số thông tin (Information Ratio)', unit: '', formula: 'IR = (Rp − Rb) / Tracking error', inputs: [inp('Lợi suất danh mục Rp', rp), inp('Lợi suất chỉ số chuẩn Rb', rb), inp('Tracking error (độ lệch chuẩn của Rp − Rb)', te)] };
    if (![rp, rb, te].every(isNum)) return fail(base, 'Thiếu dữ liệu.');
    if (!(te > 0)) return fail(base, 'Tracking error phải > 0.');
    const v = (rp - rb) / te;
    return result(Object.assign(base, { value: v, steps: ['(' + pct(rp) + ' − ' + pct(rb) + ') / ' + pct(te) + ' = ' + fmt(v, 3)] }));
  }
  function trackingError(fund, index, perYear = 1) {
    const base = { name: 'Sai số mô phỏng (tracking error)', unit: '%', formula: 'TE = độ lệch chuẩn mẫu của (R_quỹ − R_chỉ số) × √(số kỳ/năm)', inputs: [inp('Số kỳ', fund ? fund.length : null), inp('Số kỳ mỗi năm', perYear)] };
    if (!Array.isArray(fund) || !Array.isArray(index) || fund.length !== index.length || fund.length < 2 || !fund.concat(index).every(isNum)) return fail(base, 'Cần hai chuỗi lợi suất cùng độ dài (≥ 2 kỳ).');
    const d = fund.map((x, i) => x - index[i]), s = stdev(d), v = s * Math.sqrt(perYear);
    return result(Object.assign(base, { value: v, intermediates: { diffs: d, meanDiff: mean(d), sd: s }, steps: ['Chênh lệch từng kỳ: ' + d.map((x) => pct(x, 3)).join('; '), 'Chênh lệch bình quân (tracking difference) = ' + pct(mean(d), 3), 'Độ lệch chuẩn mẫu = ' + pct(s, 3) + (perYear !== 1 ? '; năm hóa × √' + perYear + ' = ' + pct(v, 3) : '')] }));
  }
  /* tMean: t = x̄ / (s/√n) — kiểm định lợi suất trung bình khác 0 */
  function tMean(arr) {
    const base = { name: 'Thống kê t của lợi suất trung bình', unit: '', formula: 't = x̄ / (s / √n)', method: 'Kiểm định giả thuyết H₀: lợi suất trung bình = 0 (hai phía); với n lớn, |t| > 1,96 bác bỏ H₀ ở mức ý nghĩa 5%', inputs: [inp('Số quan sát n', Array.isArray(arr) ? arr.length : null)] };
    if (!Array.isArray(arr) || arr.length < 3 || !arr.every(isNum)) return fail(base, 'Cần ít nhất 3 quan sát.');
    const n = arr.length, m = mean(arr), s = stdev(arr);
    if (!(s > 0)) return fail(base, 'Độ lệch chuẩn bằng 0.');
    const se = s / Math.sqrt(n), v = m / se;
    return result(Object.assign(base, { value: v, intermediates: { n, mean: m, sd: s, se, significant: Math.abs(v) > 1.96 },
      steps: ['x̄ = ' + pct(m, 3) + '; s = ' + pct(s, 3) + '; n = ' + n, 'Sai số chuẩn = s/√n = ' + pct(s, 3) + ' / ' + fmt(Math.sqrt(n), 4) + ' = ' + pct(se, 4), 't = ' + pct(m, 3) + ' / ' + pct(se, 4) + ' = ' + fmt(v, 3), Math.abs(v) > 1.96 ? '|t| > 1,96: lợi suất trung bình khác 0 có ý nghĩa thống kê (5%)' : '|t| ≤ 1,96: chưa đủ bằng chứng lợi suất trung bình khác 0'],
      warnings: ['Ngưỡng 1,96 dùng phân phối chuẩn (n lớn); mẫu nhỏ cần giá trị tới hạn của phân phối Student. Thử nhiều chiến lược rồi chọn cái có t cao nhất làm t mất ý nghĩa (data mining).'] }));
  }

  // ---- Tài chính hành vi ----
  /* prospect: hàm giá trị v(x) = x^α nếu x ≥ 0; −λ(−x)^β nếu x < 0 (α = β = 0,88; λ = 2,25 theo Tversky & Kahneman 1992) */
  function prospect(x, o) {
    o = o || {};
    const a = isNum(o.alpha) ? o.alpha : 0.88, b = isNum(o.beta) ? o.beta : 0.88, l = isNum(o.lambda) ? o.lambda : 2.25;
    const base = { name: 'Giá trị cảm nhận theo lý thuyết triển vọng', unit: '', formula: 'v(x) = x^α khi x ≥ 0; v(x) = −λ × (−x)^β khi x < 0', method: 'Tversky & Kahneman (1992), tham số trung vị của thực nghiệm',
      inputs: [inp('Lãi/lỗ so với điểm tham chiếu x', x), inp('α (độ cong vùng lãi)', a), inp('β (độ cong vùng lỗ)', b), inp('λ (hệ số sợ lỗ)', l)] };
    if (!isNum(x)) return fail(base, 'Thiếu dữ liệu.');
    const v = x >= 0 ? Math.pow(x, a) : -l * Math.pow(-x, b);
    return result(Object.assign(base, { value: v, steps: [x >= 0 ? 'v = ' + fmt(x) + '^' + fmt(a, 2) + ' = ' + fmt(v, 4) : 'v = −' + fmt(l, 2) + ' × ' + fmt(-x) + '^' + fmt(b, 2) + ' = ' + fmt(v, 4)] }));
  }
  /* lossBreakEven: khoản lãi G tối thiểu để chấp nhận cược 50/50 (+G, −L) theo hàm giá trị (không trọng số xác suất): G = (λ·L^β)^(1/α) */
  function lossBreakEven(L, o) {
    o = o || {};
    const a = isNum(o.alpha) ? o.alpha : 0.88, b = isNum(o.beta) ? o.beta : 0.88, l = isNum(o.lambda) ? o.lambda : 2.25;
    const base = { name: 'Khoản lãi tối thiểu để chấp nhận cược 50/50', unit: '', formula: 'G = (λ × L^β)^(1/α)', method: 'Giải 0,5 × v(G) + 0,5 × v(−L) = 0 (bỏ qua trọng số xác suất)', inputs: [inp('Khoản lỗ có thể L', L), inp('α', a), inp('β', b), inp('λ', l)] };
    if (!isNum(L) || !(L > 0)) return fail(base, 'L phải > 0.');
    const v = Math.pow(l * Math.pow(L, b), 1 / a);
    return result(Object.assign(base, { value: v, steps: ['G = (' + fmt(l, 2) + ' × ' + fmt(L) + '^' + fmt(b, 2) + ')^(1/' + fmt(a, 2) + ') = ' + fmt(v, 2), 'Tức là cần lãi gấp ' + fmt(v / L, 2) + ' lần khoản lỗ mới thấy "đáng" chơi một cược công bằng.'] }));
  }
  /* disposition: PGR = RG/(RG+PG), PLR = RL/(RL+PL); PGR − PLR > 0 → hiệu ứng phân bổ (bán lãi sớm, giữ lỗ lâu) */
  function disposition(o) {
    o = o || {};
    const RG = o.realizedGains, PG = o.paperGains, RL = o.realizedLosses, PL = o.paperLosses;
    const base = { name: 'Hiệu ứng phân bổ (disposition effect)', unit: '', formula: 'PGR − PLR, với PGR = RG/(RG + PG), PLR = RL/(RL + PL)', method: 'Odean (1998): đếm vào mỗi ngày có lệnh bán — RG/RL: số mã đã bán có lãi/lỗ; PG/PL: số mã đang giữ có lãi/lỗ trên giấy',
      inputs: [inp('Số lần bán có lãi RG', RG), inp('Số mã lãi trên giấy PG', PG), inp('Số lần bán lỗ RL', RL), inp('Số mã lỗ trên giấy PL', PL)] };
    if (![RG, PG, RL, PL].every(isNum)) return fail(base, 'Thiếu dữ liệu.');
    if (!(RG + PG > 0 && RL + PL > 0) || [RG, PG, RL, PL].some((x) => x < 0)) return fail(base, 'Cần có cả trường hợp lãi và lỗ; số đếm không âm.');
    const pgr = RG / (RG + PG), plr = RL / (RL + PL), v = pgr - plr;
    return result(Object.assign(base, { value: v, intermediates: { pgr, plr, ratio: plr > 0 ? pgr / plr : null },
      steps: ['PGR = ' + fmt(RG, 0) + ' / (' + fmt(RG, 0) + ' + ' + fmt(PG, 0) + ') = ' + pct(pgr), 'PLR = ' + fmt(RL, 0) + ' / (' + fmt(RL, 0) + ' + ' + fmt(PL, 0) + ') = ' + pct(plr), 'PGR − PLR = ' + pct(v) + (v > 0 ? ': có xu hướng bán mã lãi nhanh hơn mã lỗ' : ': không thấy hiệu ứng phân bổ')] }));
  }

  E.corp = { exRights, mmTax, vcMethod };
  E.fund = { nav: fundNav, etfPremium, trackingError };
  E.perf2 = { treynor, jensen, m2, infoRatio, tMean };
  E.behavior = { prospect, lossBreakEven, disposition };
})(typeof window !== 'undefined' ? window : globalThis);
