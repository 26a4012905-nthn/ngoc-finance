/* NFT Calculation Engine — Quản trị gia sản mở rộng (Giai đoạn 4)
 * Hoạch định dòng tiền, quỹ dự phòng, kế hoạch hưu trí (tất định + Monte Carlo), nhu cầu bảo hiểm (HLV, DIME),
 * Investment Policy Statement (IPS) và kiểm tra không tính trùng tài sản giữa các mục tiêu.
 * Đơn vị tiền: triệu đồng. Lãi suất/lạm phát: số thập phân theo năm (0,05 = 5%/năm).
 * Mọi tham số là GIẢ ĐỊNH của người dùng; kết quả không phải dự báo, không phải khuyến nghị sản phẩm.
 */
(function (G) {
  'use strict';
  const NFT = G.NFT, E = NFT.engine;
  const { isNum, fmt, pct, result, fail, inp, percentile, rng, randn } = E;
  const num = (x) => isNum(x);
  const monthRate = (r) => Math.pow(1 + r, 1 / 12) - 1;

  /* Hệ số giá trị hiện tại của chuỗi tiền tăng trưởng (growing annuity), cuối kỳ:
   * Σ_{t=1..n} (1+g)^(t−1) / (1+r)^t = [1 − ((1+g)/(1+r))^n] / (r − g); khi r = g: n / (1 + r). */
  function growingAnnuityFactor(r, g, n) {
    if (Math.abs(r - g) < 1e-12) return n / (1 + r);
    return (1 - Math.pow((1 + g) / (1 + r), n)) / (r - g);
  }

  // ---------------------------------------------------------------------------
  // 1. Hoạch định dòng tiền theo tháng, tổng hợp theo năm
  // o: {income, essential, discretionary, debtPayment (triệu/tháng), debtMonths (số tháng còn trả nợ, mặc định = cả kỳ),
  //     incomeGrowth, inflation (năm), years, startBalance, cashRate (năm, mặc định 0),
  //     incomeLossMonths (số tháng đầu mất thu nhập — kịch bản), expenseShock (tỷ lệ tăng chi, vd 0,2)}
  function cashflowPlan(o) {
    const name = 'Dự phóng dòng tiền' + (o.label ? ' — ' + o.label : '');
    const need = ['income', 'essential', 'discretionary', 'debtPayment', 'incomeGrowth', 'inflation', 'years'];
    const miss = need.filter((k) => !num(o[k]));
    if (miss.length) return fail({ name }, 'Thiếu dữ liệu: ' + miss.join(', ') + '.');
    if (o.years < 1 || o.years > 50 || Math.round(o.years) !== o.years) return fail({ name }, 'Số năm dự phóng phải là số nguyên 1–50.');
    if (o.income < 0 || o.essential < 0 || o.discretionary < 0 || o.debtPayment < 0) return fail({ name }, 'Thu nhập/chi tiêu không được âm.');
    const months = o.years * 12, debtMonths = num(o.debtMonths) ? Math.max(0, o.debtMonths) : months;
    const lossM = Math.max(0, Math.round(o.incomeLossMonths || 0)), shock = num(o.expenseShock) ? o.expenseShock : 0;
    const rc = num(o.cashRate) ? monthRate(o.cashRate) : 0;
    let bal = num(o.startBalance) ? o.startBalance : 0, minBal = bal, minMonth = 0, negMonths = 0;
    const rows = [];
    for (let m = 0; m < months; m++) {
      const y = Math.floor(m / 12);
      if (m % 12 === 0) rows.push({ y: y + 1, income: 0, essential: 0, discretionary: 0, debt: 0, surplus: 0, balanceEnd: 0, real: 0 });
      const R = rows[y];
      const inc = m < lossM ? 0 : o.income * Math.pow(1 + o.incomeGrowth, y);
      const inf = Math.pow(1 + o.inflation, y) * (1 + shock);
      const ess = o.essential * inf, disc = o.discretionary * inf, debt = m < debtMonths ? o.debtPayment : 0;
      const s = inc - ess - disc - debt;
      bal = bal * (1 + rc) + s;
      if (bal < minBal) { minBal = bal; minMonth = m + 1; }
      if (s < 0) negMonths++;
      R.income += inc; R.essential += ess; R.discretionary += disc; R.debt += debt; R.surplus += s; R.balanceEnd = bal;
      R.real = bal / Math.pow(1 + o.inflation, y + 1);
    }
    rows.forEach((R) => { R.saveRate = R.income > 0 ? R.surplus / R.income : null; });
    const tot = rows.reduce((a, R) => ({ income: a.income + R.income, out: a.out + R.essential + R.discretionary + R.debt, surplus: a.surplus + R.surplus }), { income: 0, out: 0, surplus: 0 });
    const s0 = rows[0];
    const warnings = ['Thu nhập tăng theo năm (bậc thang 12 tháng), chi tiêu tăng theo lạm phát giả định; khoản trả nợ giữ nguyên danh nghĩa đến hết số tháng còn trả.'];
    if (lossM) warnings.push('Kịch bản: mất toàn bộ thu nhập trong ' + lossM + ' tháng đầu.');
    if (shock) warnings.push('Kịch bản: chi tiêu tăng ' + pct(shock, 0) + ' so với cơ sở.');
    if (minBal < 0) warnings.push('Số dư tích lũy âm tại tháng ' + minMonth + ' (' + fmt(minBal, 1) + ' triệu): kế hoạch cần nguồn bù đắp (quỹ dự phòng, vay) hoặc điều chỉnh chi tiêu.');
    return result({
      name, unit: 'triệu đồng', value: bal,
      formula: 'Thặng dư tháng m = Thu nhập × (1 + g)^⌊m/12⌋ − (Chi thiết yếu + Chi linh hoạt) × (1 + π)^⌊m/12⌋ − Trả nợ; Số dư m = Số dư m−1 × (1 + r_tháng) + Thặng dư m',
      inputs: [inp('Thu nhập/tháng', o.income, 'triệu đồng'), inp('Chi thiết yếu/tháng', o.essential, 'triệu đồng'), inp('Chi linh hoạt/tháng', o.discretionary, 'triệu đồng'), inp('Trả nợ/tháng', o.debtPayment, 'triệu đồng'), inp('Số tháng còn trả nợ', debtMonths, 'tháng'), inp('Tăng thu nhập g', o.incomeGrowth), inp('Lạm phát π', o.inflation), inp('Số dư đầu kỳ', num(o.startBalance) ? o.startBalance : 0, 'triệu đồng'), inp('Lãi suất trên số dư', num(o.cashRate) ? o.cashRate : 0), inp('Số năm', o.years, 'năm')],
      steps: [
        'Năm 1: thu ' + fmt(s0.income, 1) + ' − chi thiết yếu ' + fmt(s0.essential, 1) + ' − chi linh hoạt ' + fmt(s0.discretionary, 1) + ' − trả nợ ' + fmt(s0.debt, 1) + ' = thặng dư ' + fmt(s0.surplus, 1) + ' triệu',
        'Tổng ' + o.years + ' năm: thu ' + fmt(tot.income, 1) + ' − chi ' + fmt(tot.out, 1) + ' = thặng dư ' + fmt(tot.surplus, 1) + ' triệu',
        'Số dư cuối kỳ (danh nghĩa) = ' + fmt(bal, 1) + ' triệu; theo sức mua hiện tại = ' + fmt(bal, 1) + ' / (1 + ' + pct(o.inflation) + ')^' + o.years + ' = ' + fmt(rows[rows.length - 1].real, 1),
        'Số dư thấp nhất ' + fmt(minBal, 1) + ' triệu' + (minMonth ? ' tại tháng ' + minMonth : ' (đầu kỳ)') + '; số tháng thặng dư âm: ' + negMonths,
      ],
      intermediates: { rows, total: tot, minBalance: minBal, minMonth, negMonths, endBalance: bal },
      assumptions: ['Không tính thuế thu nhập riêng: thu nhập nhập vào là thu nhập sau thuế.', 'Số dư tích lũy giữ ở tài khoản tiền với lãi suất giả định (mặc định 0%).'],
      warnings,
    });
  }

  // ---------------------------------------------------------------------------
  // 2. Quỹ dự phòng
  // Quy ước tham khảo (người dùng được sửa số tháng mục tiêu): thu nhập càng kém ổn định, số tháng càng lớn.
  const EMERGENCY_GUIDE = [
    { key: 'stable2', label: 'Rất ổn định (hai nguồn thu nhập ổn định)', months: 3 },
    { key: 'stable', label: 'Ổn định (lương cố định)', months: 6 },
    { key: 'variable', label: 'Biến động (hoa hồng, thưởng lớn)', months: 9 },
    { key: 'unstable', label: 'Rất biến động (tự doanh, tự do)', months: 12 },
  ];
  // o: {monthlyNeed (chi thiết yếu + trả nợ/tháng), targetMonths, current (tài sản thanh khoản), monthlySave, rate (năm, mặc định 0)}
  function emergencyPlan(o) {
    const name = 'Thời gian hoàn thành quỹ dự phòng';
    if (!num(o.monthlyNeed) || o.monthlyNeed <= 0) return fail({ name }, 'Chi thiết yếu + trả nợ hàng tháng phải > 0.');
    if (!num(o.targetMonths) || o.targetMonths <= 0) return fail({ name }, 'Số tháng mục tiêu phải > 0.');
    const cur = num(o.current) ? Math.max(0, o.current) : 0, save = num(o.monthlySave) ? o.monthlySave : 0, r = num(o.rate) ? o.rate : 0;
    const target = o.monthlyNeed * o.targetMonths, gap = Math.max(0, target - cur), cover = cur / o.monthlyNeed;
    const base = {
      name, unit: 'tháng',
      formula: 'Quỹ mục tiêu = (Chi thiết yếu + Trả nợ)/tháng × Số tháng mục tiêu; Thời gian n: Hiện có × (1+i)ⁿ + Tích lũy × [(1+i)ⁿ − 1]/i ≥ Quỹ mục tiêu',
      inputs: [inp('Chi thiết yếu + trả nợ/tháng', o.monthlyNeed, 'triệu đồng'), inp('Số tháng mục tiêu', o.targetMonths, 'tháng'), inp('Tài sản thanh khoản hiện có', cur, 'triệu đồng'), inp('Tích lũy thêm/tháng', save, 'triệu đồng'), inp('Lãi suất tiền gửi giả định', r)],
      intermediates: { target, gap, cover, nExact: 0, excess: Math.max(0, cur - target) },
      assumptions: ['Số tháng mục tiêu theo độ ổn định thu nhập là quy ước thực hành tham khảo (3–12 tháng), không phải quy định.'],
      warnings: ['Phần tài sản dành cho quỹ dự phòng không được dùng lại cho mục tiêu khác hoặc hưu trí.'],
    };
    const s1 = 'Quỹ mục tiêu = ' + fmt(o.monthlyNeed, 1) + ' × ' + fmt(o.targetMonths, 0) + ' = ' + fmt(target, 1) + ' triệu';
    const s2 = 'Hiện có ' + fmt(cur, 1) + ' triệu = ' + fmt(cover, 1) + ' tháng chi tiêu thiết yếu';
    if (gap === 0) return result(Object.assign(base, { value: 0, steps: [s1, s2, 'Đã đủ quỹ dự phòng; phần dư ' + fmt(cur - target, 1) + ' triệu có thể dành cho mục tiêu khác'] }));
    if (save <= 0) return fail(Object.assign(base, { steps: [s1, s2, 'Còn thiếu ' + fmt(gap, 1) + ' triệu'] }), 'Không có khoản tích lũy hàng tháng > 0: không thể hoàn thành quỹ dự phòng.');
    let n, s3;
    if (r === 0) { n = gap / save; s3 = 'n = Khoản thiếu / Tích lũy = ' + fmt(gap, 1) + ' / ' + fmt(save, 2) + ' = ' + fmt(n, 2) + ' tháng'; }
    else {
      const i = monthRate(r), k = save / i;
      n = Math.log((target + k) / (cur + k)) / Math.log(1 + i);
      s3 = 'i = (1 + ' + pct(r) + ')^(1/12) − 1 = ' + pct(i, 4) + '; n = ln[(' + fmt(target, 1) + ' + ' + fmt(k, 1) + ') / (' + fmt(cur, 1) + ' + ' + fmt(k, 1) + ')] / ln(1 + i) = ' + fmt(n, 2) + ' tháng';
    }
    base.intermediates.nExact = n;
    return result(Object.assign(base, { value: Math.ceil(n - 1e-9), steps: [s1, s2, 'Còn thiếu = ' + fmt(target, 1) + ' − ' + fmt(cur, 1) + ' = ' + fmt(gap, 1) + ' triệu', s3, 'Làm tròn lên: ' + Math.ceil(n - 1e-9) + ' tháng'] }));
  }

  // ---------------------------------------------------------------------------
  // 3. Kế hoạch hưu trí (tất định)
  // o: {age, retireAge, lifeExp, spend (chi tiêu/tháng theo giá hiện tại), pension (lương hưu/thu nhập khác/tháng theo giá hiện tại, tăng theo lạm phát),
  //     inflation, rPre (lợi suất trước hưu), rPost (lợi suất sau hưu), current (tài sản đã dành cho hưu trí), monthly (tích lũy/tháng, cuối tháng)}
  // Rút tiền đầu mỗi năm (annuity due), tăng theo lạm phát.
  function retirementCore(o) {
    const n = o.retireAge - o.age, T = o.lifeExp - o.retireAge;
    const netMonthly = Math.max(0, o.spend - (o.pension || 0));
    const W1 = netMonthly * 12 * Math.pow(1 + o.inflation, n);
    const ga = growingAnnuityFactor(o.rPost, o.inflation, T);
    const K = W1 * ga * (1 + o.rPost); // annuity due
    const m = monthRate(o.rPre), M = n * 12;
    const fvCur = o.current * Math.pow(1 + o.rPre, n);
    const fvFactor = m === 0 ? M : (Math.pow(1 + m, M) - 1) / m;
    const fvContrib = o.monthly * fvFactor;
    const projected = fvCur + fvContrib, gap = K - projected;
    const reqTotal = Math.max(0, (K - fvCur) / fvFactor), addMonthly = Math.max(0, gap / fvFactor);
    // Đường số dư: tích lũy theo năm rồi rút đầu năm
    const path = [{ age: o.age, bal: o.current, phase: 'acc' }];
    let b = o.current;
    for (let y = 1; y <= n; y++) { b = b * (1 + o.rPre) + o.monthly * ((m === 0 ? 12 : (Math.pow(1 + m, 12) - 1) / m)); path.push({ age: o.age + y, bal: b, phase: 'acc' }); }
    let depleteAge = null;
    for (let t = 0; t < T; t++) {
      const w = W1 * Math.pow(1 + o.inflation, t);
      if (b < w - 1e-9 * Math.max(1, w)) { depleteAge = o.retireAge + t; b = 0; path.push({ age: o.retireAge + t + 1, bal: 0, phase: 'dec' }); for (let u = t + 1; u < T; u++) path.push({ age: o.retireAge + u + 1, bal: 0, phase: 'dec' }); break; }
      b = (b - w) * (1 + o.rPost);
      path.push({ age: o.retireAge + t + 1, bal: b, phase: 'dec' });
    }
    return { n, T, netMonthly, W1, ga, K, m, M, fvCur, fvFactor, fvContrib, projected, gap, reqTotal, addMonthly, wr: W1 / K, path, depleteAge, endBal: depleteAge === null ? b : 0 };
  }
  function retirementCheck(o) {
    const req = ['age', 'retireAge', 'lifeExp', 'spend', 'inflation', 'rPre', 'rPost', 'current', 'monthly'];
    const miss = req.filter((k) => !num(o[k]));
    if (miss.length) return 'Thiếu dữ liệu: ' + miss.join(', ') + '.';
    if (!(o.retireAge > o.age)) return 'Tuổi nghỉ hưu phải lớn hơn tuổi hiện tại.';
    if (!(o.lifeExp > o.retireAge)) return 'Tuổi thọ dự kiến phải lớn hơn tuổi nghỉ hưu.';
    if ([o.age, o.retireAge, o.lifeExp].some((x) => Math.round(x) !== x)) return 'Tuổi phải là số nguyên.';
    if (o.rPre <= -1 || o.rPost <= -1 || o.inflation <= -1) return 'Lợi suất/lạm phát phải > −100%.';
    if (o.spend < 0 || o.current < 0 || o.monthly < 0 || (o.pension || 0) < 0) return 'Chi tiêu, tài sản, tích lũy không được âm.';
    return null;
  }
  function retirement(o) {
    const name = 'Vốn cần có khi nghỉ hưu';
    const bad = retirementCheck(o);
    if (bad) return fail({ name }, bad);
    const c = retirementCore(o);
    const realR = (1 + o.rPost) / (1 + o.inflation) - 1;
    const warnings = ['Lợi suất, lạm phát, tuổi thọ là giả định; sai lệch nhỏ của lợi suất thực sau hưu làm thay đổi lớn vốn cần có.', 'Kết quả tất định (lợi suất cố định mỗi năm) — xem thêm mô phỏng Monte Carlo cho rủi ro trình tự lợi suất.'];
    if (realR < 0) warnings.push('Lợi suất thực sau hưu âm (' + pct(realR) + '): vốn giảm sức mua kể cả khi không rút.');
    if (c.gap > 0) warnings.push('Theo kế hoạch hiện tại, vốn dự kiến thiếu ' + fmt(c.gap, 0) + ' triệu' + (c.depleteAge !== null ? ' → cạn vốn ở tuổi ' + c.depleteAge : '') + '.');
    return result({
      name, unit: 'triệu đồng', value: c.K,
      formula: 'W₁ = (Chi tiêu − Lương hưu) × 12 × (1+π)ⁿ; Vốn cần có K = W₁ × [1 − ((1+π)/(1+r_sau))^T] / (r_sau − π) × (1 + r_sau); FV hiện có = A₀(1+r_trước)ⁿ; FV tích lũy = PMT × [(1+i)^(12n) − 1]/i',
      method: 'Chuỗi rút tiền tăng theo lạm phát, rút đầu mỗi năm (annuity due); tích lũy cuối mỗi tháng',
      inputs: [inp('Tuổi hiện tại', o.age, 'tuổi'), inp('Tuổi nghỉ hưu', o.retireAge, 'tuổi'), inp('Tuổi thọ dự kiến', o.lifeExp, 'tuổi'), inp('Chi tiêu/tháng (giá hiện tại)', o.spend, 'triệu đồng'), inp('Lương hưu/thu nhập khác/tháng (giá hiện tại)', o.pension || 0, 'triệu đồng'), inp('Lạm phát π', o.inflation), inp('Lợi suất trước hưu', o.rPre), inp('Lợi suất sau hưu', o.rPost), inp('Tài sản đã dành cho hưu trí', o.current, 'triệu đồng'), inp('Tích lũy/tháng', o.monthly, 'triệu đồng')],
      steps: [
        'Số năm tích lũy n = ' + o.retireAge + ' − ' + o.age + ' = ' + c.n + '; số năm hưu T = ' + o.lifeExp + ' − ' + o.retireAge + ' = ' + c.T,
        'Nhu cầu ròng/tháng (giá hiện tại) = ' + fmt(o.spend, 1) + ' − ' + fmt(o.pension || 0, 1) + ' = ' + fmt(c.netMonthly, 1) + ' triệu',
        'Khoản rút năm đầu hưu W₁ = ' + fmt(c.netMonthly, 1) + ' × 12 × (1 + ' + pct(o.inflation) + ')^' + c.n + ' = ' + fmt(c.W1, 1) + ' triệu',
        'Hệ số annuity tăng trưởng = [1 − ((1 + ' + pct(o.inflation) + ')/(1 + ' + pct(o.rPost) + '))^' + c.T + '] / (' + pct(o.rPost) + ' − ' + pct(o.inflation) + ') = ' + fmt(c.ga, 4),
        'Vốn cần có K = ' + fmt(c.W1, 1) + ' × ' + fmt(c.ga, 4) + ' × (1 + ' + pct(o.rPost) + ') = ' + fmt(c.K, 0) + ' triệu',
        'FV tài sản hiện có = ' + fmt(o.current, 0) + ' × (1 + ' + pct(o.rPre) + ')^' + c.n + ' = ' + fmt(c.fvCur, 0),
        'i = (1 + ' + pct(o.rPre) + ')^(1/12) − 1 = ' + pct(c.m, 4) + '; FV tích lũy = ' + fmt(o.monthly, 2) + ' × ' + fmt(c.fvFactor, 2) + ' = ' + fmt(c.fvContrib, 0),
        'Vốn dự kiến = ' + fmt(c.fvCur, 0) + ' + ' + fmt(c.fvContrib, 0) + ' = ' + fmt(c.projected, 0) + '; chênh lệch = ' + fmt(c.K, 0) + ' − ' + fmt(c.projected, 0) + ' = ' + fmt(c.gap, 0),
        'Tích lũy cần thiết/tháng = (' + fmt(c.K, 0) + ' − ' + fmt(c.fvCur, 0) + ') / ' + fmt(c.fvFactor, 2) + ' = ' + fmt(c.reqTotal, 2) + ' triệu (cần thêm ' + fmt(c.addMonthly, 2) + ')',
        'Tỷ lệ rút năm đầu = W₁ / K = ' + pct(c.wr),
      ],
      intermediates: c,
      assumptions: ['Lương hưu/thu nhập khác được giả định tăng theo lạm phát.', 'Không tính thuế, phí quản lý riêng: dùng lợi suất ròng sau phí.'],
      warnings,
    });
  }
  /* Monte Carlo hưu trí: tích lũy theo tháng với lợi suất tháng ~ N(i, σ_trước/√12); rút đầu năm, lợi suất năm ~ N(r_sau, σ_sau).
   * o: như retirement + {volPre, volPost, sims, seed}. σ = 0 ⇒ trùng kết quả tất định. */
  function retirementMC(o) {
    const name = 'Xác suất không cạn vốn khi nghỉ hưu (Monte Carlo)';
    const bad = retirementCheck(o);
    if (bad) return fail({ name }, bad);
    if (!num(o.volPre) || !num(o.volPost) || o.volPre < 0 || o.volPost < 0) return fail({ name }, 'Độ biến động phải ≥ 0.');
    const sims = Math.max(100, Math.min(20000, Math.round(o.sims || 2000))), seed = o.seed || 1;
    const c = retirementCore(o), r = rng(seed), sm = o.volPre / Math.sqrt(12);
    const ages = [], cols = [], deplete = [];
    for (let a = o.age; a <= o.lifeExp; a++) { ages.push(a); cols.push([]); }
    let ok = 0;
    const atRet = [];
    for (let s = 0; s < sims; s++) {
      let b = o.current; cols[0].push(b);
      for (let mo = 0; mo < c.M; mo++) { b = b * (1 + c.m + sm * randn(r)) + o.monthly; if (b < 0) b = 0; if ((mo + 1) % 12 === 0) cols[(mo + 1) / 12].push(b); }
      atRet.push(b);
      let dAge = null;
      for (let t = 0; t < c.T; t++) {
        const w = c.W1 * Math.pow(1 + o.inflation, t);
        if (dAge === null && b < w - 1e-9 * Math.max(1, w)) { dAge = o.retireAge + t; b = 0; }
        else if (dAge === null) { b = (b - w) * (1 + o.rPost + o.volPost * randn(r)); if (b < 0) b = 0; }
        cols[c.n + t + 1].push(b);
      }
      if (dAge === null) ok++; else deplete.push(dAge);
    }
    const byAge = ages.map((a, k) => { const col = cols[k].slice().sort((x, y) => x - y); return { age: a, p10: percentile(col, 0.1), p50: percentile(col, 0.5), p90: percentile(col, 0.9) }; });
    const sr = atRet.slice().sort((x, y) => x - y), dep = deplete.slice().sort((x, y) => x - y);
    const p = ok / sims;
    return result({
      name, unit: '%', value: p,
      formula: 'Tích lũy: Vₘ₊₁ = Vₘ × (1 + i + σ_trước/√12 × Z) + PMT; Hưu: B_{t+1} = (B_t − W_t) × (1 + r_sau + σ_sau × Z); thành công nếu B_t ≥ W_t mọi năm đến tuổi ' + o.lifeExp,
      inputs: [inp('Lợi suất trước hưu (kỳ vọng)', o.rPre), inp('Độ biến động trước hưu', o.volPre), inp('Lợi suất sau hưu (kỳ vọng)', o.rPost), inp('Độ biến động sau hưu', o.volPost), inp('Số lần mô phỏng', sims), inp('Random seed', seed)],
      steps: [
        'Khoản rút năm đầu W₁ = ' + fmt(c.W1, 1) + ' triệu, tăng ' + pct(o.inflation) + '/năm trong ' + c.T + ' năm',
        'Vốn khi nghỉ hưu: phân vị 10% = ' + fmt(percentile(sr, 0.1), 0) + ', trung vị = ' + fmt(percentile(sr, 0.5), 0) + ', phân vị 90% = ' + fmt(percentile(sr, 0.9), 0) + ' (vốn cần có tất định K = ' + fmt(c.K, 0) + ')',
        'Số kịch bản không cạn vốn = ' + ok + ' / ' + sims + ' = ' + pct(p, 1),
        dep.length ? 'Trong các kịch bản cạn vốn: tuổi cạn vốn trung vị = ' + fmt(percentile(dep, 0.5), 0) + ', sớm nhất 10% = ' + fmt(percentile(dep, 0.1), 0) : 'Không có kịch bản cạn vốn.',
      ],
      intermediates: { success: p, ok, sims, byAge, capAtRetire: { p10: percentile(sr, 0.1), p50: percentile(sr, 0.5), p90: percentile(sr, 0.9) }, depleteMedian: dep.length ? percentile(dep, 0.5) : null, depleteP10: dep.length ? percentile(dep, 0.1) : null, K: c.K },
      warnings: ['Lợi suất phân phối chuẩn, độc lập giữa các kỳ là giả định đơn giản hóa; tỷ lệ thành công là đầu ra của mô hình, không phải xác suất thực tế.', 'Kết quả tái lập được với cùng seed.'],
    });
  }

  // ---------------------------------------------------------------------------
  // 4. Nhu cầu bảo hiểm nhân thọ: HLV và DIME (không khuyến nghị sản phẩm cụ thể)
  // HLV: {method:'HLV', annualContribution (thu nhập ròng đóng góp cho gia đình/năm), growth, discount, years, existing, assets}
  // DIME: {method:'DIME', debt (nợ tiêu dùng + chi phí hậu sự), annualIncome, years, mortgage, education, existing, assets}
  function insuranceNeed(o) {
    const existing = num(o.existing) ? Math.max(0, o.existing) : 0, assets = num(o.assets) ? Math.max(0, o.assets) : 0;
    const gapStep = (need) => 'Khoảng trống bảo vệ = Nhu cầu ' + fmt(need, 0) + ' − Bảo hiểm hiện có ' + fmt(existing, 0) + ' − Tài sản sẵn có ' + fmt(assets, 0) + ' = ' + fmt(need - existing - assets, 0) + (need - existing - assets <= 0 ? ' → không thiếu' : '');
    const common = { assumptions: ['Không khuyến nghị sản phẩm bảo hiểm cụ thể; nhu cầu là ước tính quy mô bảo vệ để thảo luận.', 'Tài sản sẵn có chỉ nên gồm tài sản gia đình thực sự dùng được khi rủi ro xảy ra (không tính quỹ dự phòng nếu đã dành cho mục đích khác).'] };
    if (o.method === 'HLV') {
      const name = 'Human Life Value (HLV)';
      const miss = ['annualContribution', 'growth', 'discount', 'years'].filter((k) => !num(o[k]));
      if (miss.length) return fail({ name }, 'Thiếu dữ liệu: ' + miss.join(', ') + '.');
      if (o.years <= 0) return fail({ name }, 'Số năm còn làm việc phải > 0.');
      if (o.discount <= -1) return fail({ name }, 'Lãi suất chiết khấu phải > −100%.');
      if (o.annualContribution < 0) return fail({ name }, 'Thu nhập đóng góp không được âm.');
      const f = growingAnnuityFactor(o.discount, o.growth, o.years), hlv = o.annualContribution * f, gap = hlv - existing - assets;
      return result(Object.assign({}, common, {
        name, unit: 'triệu đồng', value: hlv,
        formula: 'HLV = I × [1 − ((1+g)/(1+r))ⁿ] / (r − g)  (r = g: I × n / (1+r)); Khoảng trống = HLV − Bảo hiểm hiện có − Tài sản sẵn có',
        method: 'Giá trị hiện tại của thu nhập ròng tương lai đóng góp cho gia đình (chuỗi tăng trưởng, cuối năm)',
        inputs: [inp('Thu nhập ròng đóng góp cho gia đình/năm', o.annualContribution, 'triệu đồng'), inp('Tăng thu nhập g', o.growth), inp('Lãi suất chiết khấu r', o.discount), inp('Số năm còn làm việc n', o.years, 'năm'), inp('Bảo hiểm nhân thọ hiện có', existing, 'triệu đồng'), inp('Tài sản sẵn có', assets, 'triệu đồng')],
        steps: ['Hệ số = [1 − ((1 + ' + pct(o.growth) + ')/(1 + ' + pct(o.discount) + '))^' + o.years + '] / (' + pct(o.discount) + ' − ' + pct(o.growth) + ') = ' + fmt(f, 4), 'HLV = ' + fmt(o.annualContribution, 1) + ' × ' + fmt(f, 4) + ' = ' + fmt(hlv, 0) + ' triệu', gapStep(hlv)],
        intermediates: { need: hlv, factor: f, gap, gapPos: Math.max(0, gap), existing, assets },
        warnings: ['HLV nhạy với lãi suất chiết khấu và số năm làm việc; thu nhập đóng góp = thu nhập sau thuế trừ chi tiêu cho bản thân.'],
      }));
    }
    if (o.method === 'DIME') {
      const name = 'Nhu cầu bảo hiểm theo DIME';
      const miss = ['debt', 'annualIncome', 'years', 'mortgage', 'education'].filter((k) => !num(o[k]));
      if (miss.length) return fail({ name }, 'Thiếu dữ liệu: ' + miss.join(', ') + '.');
      if ([o.debt, o.annualIncome, o.years, o.mortgage, o.education].some((x) => x < 0)) return fail({ name }, 'Các khoản không được âm.');
      const inc = o.annualIncome * o.years, need = o.debt + inc + o.mortgage + o.education, gap = need - existing - assets;
      return result(Object.assign({}, common, {
        name, unit: 'triệu đồng', value: need,
        formula: 'DIME = Debt (nợ khác + chi phí hậu sự) + Income × số năm cần thay thế + Mortgage (dư nợ nhà) + Education (chi phí giáo dục)',
        method: 'Phương pháp nhu cầu (needs approach) đơn giản, giá trị danh nghĩa không chiết khấu',
        inputs: [inp('D — Nợ khác + chi phí hậu sự', o.debt, 'triệu đồng'), inp('I — Thu nhập cần thay thế/năm', o.annualIncome, 'triệu đồng'), inp('Số năm thay thế thu nhập', o.years, 'năm'), inp('M — Dư nợ vay nhà', o.mortgage, 'triệu đồng'), inp('E — Chi phí giáo dục con', o.education, 'triệu đồng'), inp('Bảo hiểm nhân thọ hiện có', existing, 'triệu đồng'), inp('Tài sản sẵn có', assets, 'triệu đồng')],
        steps: ['Income = ' + fmt(o.annualIncome, 1) + ' × ' + fmt(o.years, 0) + ' = ' + fmt(inc, 0), 'DIME = ' + fmt(o.debt, 0) + ' + ' + fmt(inc, 0) + ' + ' + fmt(o.mortgage, 0) + ' + ' + fmt(o.education, 0) + ' = ' + fmt(need, 0) + ' triệu', gapStep(need)],
        intermediates: { need, income: inc, gap, gapPos: Math.max(0, gap), existing, assets },
        warnings: ['DIME không chiết khấu và không tính lạm phát: là ước lượng thô để so sánh với HLV.'],
      }));
    }
    return fail({ name: 'Nhu cầu bảo hiểm' }, 'Phương pháp không hợp lệ (HLV hoặc DIME).');
  }

  // ---------------------------------------------------------------------------
  // 4b. Lợi suất cần thiết (Required Risk) và khả năng chịu rủi ro (Risk Capacity)
  // Chuyển từ views/wealth.js vào engine (v3.2.0) — giữ nguyên định nghĩa: góp cuối tháng, lợi suất tháng = (1+r)^(1/12) − 1.
  function requiredReturn(o) {
    const name = 'Lợi suất cần thiết (Required Risk)';
    if (![o.start, o.monthly, o.years, o.target].every(num) || o.years <= 0) return fail({ name }, 'Thiếu dữ liệu hoặc số năm ≤ 0.');
    const M = Math.round(o.years * 12);
    const fv = (r) => { const m = monthRate(r); let v = o.start; for (let i = 0; i < M; i++) v = v * (1 + m) + o.monthly; return v; };
    const b = E.bisect((r) => fv(r) - o.target, -0.5, 1);
    const base = { name, unit: '%', formula: 'Tìm r: A₀ × (1+i)^(12n) + PMT × [(1+i)^(12n) − 1]/i = Mục tiêu, i = (1+r)^(1/12) − 1 (chia đôi khoảng −50%…100%)', inputs: [inp('Tài sản hiện có cho mục tiêu', o.start, 'triệu đồng'), inp('Góp thêm/tháng', o.monthly, 'triệu đồng'), inp('Số năm', o.years, 'năm'), inp('Giá trị mục tiêu (tương lai)', o.target, 'triệu đồng')] };
    if (!b.ok) return fail(base, fv(1) < o.target ? 'Không đạt mục tiêu kể cả với lợi suất 100%/năm: cần tăng tích lũy hoặc kéo dài thời hạn.' : 'Mục tiêu đạt được kể cả khi lợi suất −50%/năm (không cần chấp nhận rủi ro).');
    return result(Object.assign(base, { value: b.x, steps: ['Nghiệm r = ' + pct(b.x, 2) + ' (sau ' + b.it + ' vòng chia đôi)', 'Kiểm tra: FV(r) = ' + fmt(fv(b.x), 1) + ' ≈ mục tiêu ' + fmt(o.target, 1)], warnings: ['Lợi suất cần thiết là mức tối thiểu về mặt toán học, không phải lợi suất có thể đạt được.'] }));
  }
  // o: {emergencyMonths, emergencyTarget, dti, years, dependents, savingsRate} — 5 tiêu chí, mỗi tiêu chí 1 điểm (ngưỡng tham khảo)
  function riskCapacity(o) {
    const crit = [
      ['Quỹ dự phòng đạt mục tiêu (' + fmt(o.emergencyTarget, 0) + ' tháng)', num(o.emergencyMonths) && o.emergencyMonths >= o.emergencyTarget],
      ['DTI < 35%', num(o.dti) && o.dti < 0.35],
      ['Thời hạn đầu tư ≥ 5 năm', num(o.years) && o.years >= 5],
      ['≤ 1 người phụ thuộc', num(o.dependents) && o.dependents <= 1],
      ['Tỷ lệ tiết kiệm > 20%', num(o.savingsRate) && o.savingsRate > 0.2],
    ].map(([label, ok]) => ({ label, ok: !!ok }));
    const score = crit.filter((c) => c.ok).length;
    return result({ name: 'Khả năng tài chính chịu rủi ro (Risk Capacity)', unit: 'điểm (0–5)', value: score, formula: 'Điểm = số tiêu chí đạt (mỗi tiêu chí 1 điểm)', steps: crit.map((c) => (c.ok ? '✓ ' : '✗ ') + c.label).concat(['Điểm = ' + score + '/5']), intermediates: { crit }, assumptions: ['Ngưỡng (35% DTI, 5 năm, 20% tiết kiệm) là quy ước thực hành tham khảo, không phải quy định.'] });
  }
  /* Dòng tiền hàng tháng dành cho các mục đích: không vượt thặng dư */
  function monthlyBudget(o) {
    const name = 'Phân bổ thặng dư hàng tháng';
    if (![o.surplus, o.emergency, o.goal, o.retirement].every(num)) return fail({ name }, 'Thiếu dữ liệu.');
    const used = o.emergency + o.goal + o.retirement, free = o.surplus - used;
    return result({ name, unit: 'triệu đồng/tháng', value: free, formula: 'Còn lại = Thặng dư − Quỹ dự phòng − Mục tiêu − Hưu trí (mỗi tháng)', steps: [fmt(o.surplus, 2) + ' − ' + fmt(o.emergency, 2) + ' − ' + fmt(o.goal, 2) + ' − ' + fmt(o.retirement, 2) + ' = ' + fmt(free, 2)], intermediates: { used, free, over: free < -1e-9 }, warnings: free < -1e-9 ? ['Tổng khoản tích lũy hàng tháng vượt thặng dư ' + fmt(-free, 2) + ' triệu: kế hoạch không thực hiện được đồng thời — cần ưu tiên hoặc điều chỉnh mục tiêu.'] : [] });
  }

  // ---------------------------------------------------------------------------
  // 5. Không tính trùng tài sản giữa quỹ dự phòng, mục tiêu, hưu trí
  // o: {liquid, investable (thanh khoản + đầu tư tài chính, không gồm nhà ở), emergency (quỹ mục tiêu), goal, retirement}
  function earmark(o) {
    const name = 'Phân bổ tài sản cho các mục đích (không tính trùng)';
    const vals = ['investable', 'emergency', 'goal', 'retirement'];
    if (vals.some((k) => !num(o[k]))) return fail({ name }, 'Thiếu dữ liệu tài sản/mục đích.');
    const used = o.emergency + o.goal + o.retirement, free = o.investable - used;
    const w = free < -1e-9 ? ['Tổng tài sản đã gán cho các mục đích (' + fmt(used, 0) + ') vượt tài sản tài chính hiện có (' + fmt(o.investable, 0) + '): đang tính trùng ' + fmt(-free, 0) + ' triệu — cần giảm phần gán cho mục tiêu hoặc hưu trí.'] : [];
    return result({
      name, unit: 'triệu đồng', value: free, formula: 'Chưa phân bổ = Tài sản tài chính − Quỹ dự phòng − Mục tiêu − Hưu trí',
      inputs: [inp('Tài sản tài chính (không gồm nhà ở)', o.investable, 'triệu đồng'), inp('Dành cho quỹ dự phòng', o.emergency, 'triệu đồng'), inp('Dành cho mục tiêu', o.goal, 'triệu đồng'), inp('Dành cho hưu trí', o.retirement, 'triệu đồng')],
      steps: [fmt(o.investable, 0) + ' − ' + fmt(o.emergency, 0) + ' − ' + fmt(o.goal, 0) + ' − ' + fmt(o.retirement, 0) + ' = ' + fmt(free, 0)],
      intermediates: { used, free, overlap: free < -1e-9 },
      warnings: w,
    });
  }

  // ---------------------------------------------------------------------------
  // 6. Investment Policy Statement (IPS)
  // Mẫu phân bổ chiến lược tham khảo theo mức rủi ro 1–5 cho 4 lớp [Tiền gửi, Trái phiếu, Cổ phiếu, Vàng].
  const IPS_MODELS = [
    { level: 1, label: 'Bảo toàn vốn', w: [0.6, 0.35, 0.05, 0] },
    { level: 2, label: 'Thận trọng', w: [0.35, 0.45, 0.15, 0.05] },
    { level: 3, label: 'Cân bằng', w: [0.15, 0.3, 0.45, 0.1] },
    { level: 4, label: 'Tăng trưởng', w: [0.05, 0.15, 0.7, 0.1] },
    { level: 5, label: 'Tăng trưởng cao', w: [0.05, 0.05, 0.85, 0.05] },
  ];
  /* Mức khả năng chịu rủi ro (capacity) từ điểm 0–5 tiêu chí: 0–1 → 1, 2 → 2, 3 → 3, 4 → 4, 5 → 5. */
  const capacityLevel = (score) => Math.max(1, Math.min(5, Math.round(score)));
  /* o: {tolerance (1–5), capacityScore (0–5), horizon (năm), liquidityNeed (tỷ lệ danh mục cần trong 12 tháng), requiredReturn,
   *     band (biên tái cân bằng tuyệt đối, vd 0,05), mu[], sig[], corr[][], classes[], objectives, constraints{tax, legal, unique}, benchmark} */
  function ips(o) {
    const name = 'Mức rủi ro phù hợp theo IPS';
    if (!num(o.tolerance) || o.tolerance < 1 || o.tolerance > 5) return fail({ name }, 'Mức sẵn sàng chịu rủi ro phải trong 1–5.');
    if (!num(o.capacityScore) || o.capacityScore < 0 || o.capacityScore > 5) return fail({ name }, 'Điểm khả năng chịu rủi ro phải trong 0–5.');
    const liq = num(o.liquidityNeed) ? o.liquidityNeed : 0;
    if (liq < 0 || liq > 1) return fail({ name }, 'Nhu cầu thanh khoản phải trong 0–100%.');
    const band = num(o.band) ? o.band : 0.05;
    const tol = Math.round(o.tolerance), cap = capacityLevel(o.capacityScore), level = Math.min(tol, cap);
    const model = IPS_MODELS[level - 1];
    let w = model.w.slice(), liqAdj = false;
    if (w[0] < liq) { // nâng tỷ trọng tiền gửi lên mức thanh khoản tối thiểu, giảm các lớp khác theo tỷ lệ
      const rest = 1 - w[0], scale = rest > 0 ? (1 - liq) / rest : 0;
      w = w.map((x, i) => (i === 0 ? liq : x * scale)); liqAdj = true;
    }
    const bands = w.map((x) => [Math.max(0, x - band), Math.min(1, x + band)]);
    const port = o.mu && o.sig && o.corr ? E.wealth.portfolioRisk(w, o.mu, o.sig, o.corr) : null;
    const er = port && port.valid ? port.intermediates.er : null, vol = port && port.valid ? port.intermediates.vol : null;
    const fee = num(o.fee) ? o.fee : 0, erNet = er !== null ? er - fee : null;
    const reqR = num(o.requiredReturn) ? o.requiredReturn : null;
    const feasible = erNet !== null && reqR !== null ? erNet >= reqR : null;
    const cls = o.classes || ['Tiền gửi', 'Trái phiếu', 'Cổ phiếu', 'Vàng'];
    const warnings = [];
    if (tol > cap) warnings.push('Sẵn sàng chịu rủi ro (' + tol + ') cao hơn khả năng tài chính (' + cap + '): mức rủi ro bị giới hạn bởi khả năng.');
    if (tol < cap) warnings.push('Khả năng tài chính (' + cap + ') cao hơn mức sẵn sàng (' + tol + '): tôn trọng mức sẵn sàng của khách hàng; có thể trao đổi thêm nếu mục tiêu đòi hỏi.');
    if (liqAdj) warnings.push('Nhu cầu thanh khoản ' + pct(liq, 0) + ' cao hơn tỷ trọng tiền gửi của mẫu: đã nâng tiền gửi lên ' + pct(liq, 0) + ' và giảm các lớp khác theo tỷ lệ.');
    if (feasible === false) warnings.push('Lợi suất kỳ vọng sau chi phí của phân bổ (' + pct(erNet) + ') thấp hơn lợi suất cần thiết (' + pct(reqR) + '): nên điều chỉnh mục tiêu (tăng tích lũy, kéo dài thời hạn, giảm chi phí mục tiêu) thay vì tăng rủi ro vượt khả năng.');
    if (num(o.horizon) && o.horizon < 3 && level >= 3) warnings.push('Thời hạn đầu tư < 3 năm nhưng tỷ trọng cổ phiếu ≥ 45%: rủi ro không kịp phục hồi sau sụt giảm.');
    return result({
      name, unit: 'mức (1–5)', value: level,
      formula: 'Mức rủi ro = min(Sẵn sàng chịu rủi ro, Khả năng chịu rủi ro); phân bổ chiến lược = mẫu tham khảo theo mức, điều chỉnh theo nhu cầu thanh khoản; biên tái cân bằng ± ' + pct(band, 0),
      method: 'Tổng hợp willingness/ability theo nguyên tắc "lấy mức thấp hơn khi mâu thuẫn" (CFA Institute, IPS)',
      inputs: [inp('Sẵn sàng chịu rủi ro (Risk Tolerance)', tol, '1–5'), inp('Điểm khả năng tài chính (Risk Capacity)', o.capacityScore, '0–5 tiêu chí'), inp('Thời hạn đầu tư', o.horizon, 'năm'), inp('Nhu cầu thanh khoản 12 tháng', liq), inp('Lợi suất cần thiết', reqR), inp('Tổng chi phí đầu tư/năm', fee)],
      steps: [
        'Mức khả năng = ' + cap + ' (từ ' + o.capacityScore + '/5 tiêu chí); mức sẵn sàng = ' + tol,
        'Mức rủi ro phù hợp = min(' + tol + ', ' + cap + ') = ' + level + ' — ' + model.label,
        'Phân bổ chiến lược: ' + cls.map((c, i) => c + ' ' + pct(w[i], 1)).join(', '),
        port && port.valid ? 'E(Rp) = ' + pct(er) + '; σp = ' + pct(vol) + '; sau chi phí ' + pct(fee) + '/năm: ' + pct(erNet) : 'Chưa có giả định thị trường vốn để tính E(R), σ.',
        reqR !== null && er !== null ? 'So với lợi suất cần thiết ' + pct(reqR) + ': ' + (feasible ? 'đáp ứng' : 'KHÔNG đáp ứng') : 'Không có lợi suất cần thiết để so sánh.',
      ],
      intermediates: { level, tol, cap, label: model.label, w, bands, band, er, vol, fee, erNet, reqR, feasible, liqAdj, classes: cls, port },
      assumptions: ['Mẫu phân bổ theo mức rủi ro là mẫu tham khảo của công cụ, không phải danh mục khuyến nghị; người tư vấn điều chỉnh theo khách hàng.', 'Tái cân bằng khi tỷ trọng lệch khỏi biên hoặc định kỳ 12 tháng (theo quy ước người dùng nhập).'],
      warnings,
    });
  }

  E.wealth2 = { cashflowPlan, emergencyPlan, retirement, retirementMC, insuranceNeed, earmark, monthlyBudget, requiredReturn, riskCapacity, ips, growingAnnuityFactor, EMERGENCY_GUIDE, IPS_MODELS, capacityLevel };
})(typeof window !== 'undefined' ? window : globalThis);
