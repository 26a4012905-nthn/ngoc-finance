/* Tổng hợp kế hoạch tài chính & Báo cáo tư vấn (Giai đoạn 4).
 * compute(st): gọi Calculation Engine (E.wealth, E.wealth2) cho toàn bộ hồ sơ trong phiên → các CalcResult; không tự tính công thức.
 * build(st, R, meta): dựng báo cáo {title, sec:[{h, blocks}]} cùng cấu trúc với Báo cáo nghiên cứu (xuất Word/HTML/Markdown).
 * Không DOM: chạy được trong Node để kiểm thử. Báo cáo không chứa tên khách hàng (chỉ mã hồ sơ ẩn danh).
 */
(function (G) {
  'use strict';
  const NFT = (G.NFT = G.NFT || {});
  const E = NFT.engine;
  const REAL_ESTATE = /căn hộ|nhà|bất động sản/i, MORTGAGE = /nhà|bất động sản|căn hộ/i;

  /* Trạng thái mặc định của các phần Giai đoạn 4 (giả định của người dùng, sửa được trên giao diện). */
  function defaults(C) {
    return {
      CF: { growth: 0.05, inflation: 0.035, years: 5, debtMonths: 120, cashRate: 0, lossMonths: 6, shock: 0.2 },
      EF: { stability: 'stable', save: 3, rate: 0.045 },
      INS: { selfShare: 0.3, growth: 0.04, discount: 0.07, existing: 0, assets: 0, years: 10, education: 500, finalExp: 50 },
      RT: { retireAge: 60, lifeExp: 85, spend: C.essential + C.discretionary, pension: 0, inflation: 0.035, rPre: 0.07, rPost: 0.05, current: 10, monthly: 2, volPre: 0.12, volPost: 0.06, sims: 2000, seed: 2026 },
      P: { horizon: null, liquidity: 0.05, band: 0.05, fee: 0.01, review: 12, objectives: 'Tích lũy cho mục tiêu trung hạn và hưu trí; bảo toàn quỹ dự phòng.', tax: 'Thuế TNCN 0,1% giá chuyển nhượng chứng khoán từng lần; 5% thu nhập từ đầu tư vốn (cổ tức tiền); miễn thuế chuyển nhượng chứng chỉ quỹ mở nắm giữ từ 2 năm (Luật Thuế TNCN số 109/2025/QH15, hiệu lực 01/7/2026 — đối chiếu văn bản hiện hành).', legal: 'Không có hạn chế pháp lý đặc biệt được ghi nhận.', unique: 'Không đầu tư sản phẩm phái sinh, sử dụng đòn bẩy.', benchmark: 'Danh mục chuẩn tổng hợp theo tỷ trọng chiến lược của các lớp tài sản.' },
    };
  }

  function compute(st) {
    const W = E.wealth, W2 = E.wealth2, C = st.C, goal = st.goal, A = st.A, CF = st.CF, EF = st.EF, INS = st.INS, RT = st.RT, P = st.P;
    const R = {};
    R.pf = W.personalFinance(C);
    R.surplus = R.pf.surplus.value;
    R.liquid = C.assets.filter((a) => a.liquid).reduce((s, a) => s + (+a.v || 0), 0);
    R.investable = C.assets.filter((a) => !REAL_ESTATE.test(a.name)).reduce((s, a) => s + (+a.v || 0), 0);
    R.g = W.goalPlan(goal);
    R.req = W2.requiredReturn({ start: goal.current, monthly: Math.max(R.surplus, 0), years: goal.years, target: R.g.intermediates.fvCost });
    R.cap = W2.riskCapacity({ emergencyMonths: R.pf.emergency.valid ? R.pf.emergency.value : null, emergencyTarget: C.emergencyTarget, dti: R.pf.dti.valid ? R.pf.dti.value : null, years: goal.years, dependents: C.dependents, savingsRate: R.pf.savingsRate.valid ? R.pf.savingsRate.value : null });
    R.port = W.portfolioRisk(A.w, A.mu, A.sig, A.corr);
    // Dòng tiền & quỹ dự phòng
    R.needM = C.essential + C.debtPayment;
    R.ef = W2.emergencyPlan({ monthlyNeed: R.needM, targetMonths: C.emergencyTarget, current: R.liquid, monthlySave: EF.save, rate: EF.rate });
    const cfBase = { income: C.income, essential: C.essential, discretionary: C.discretionary, debtPayment: C.debtPayment, incomeGrowth: CF.growth, inflation: CF.inflation, years: CF.years, debtMonths: CF.debtMonths, startBalance: R.liquid, cashRate: CF.cashRate };
    R.cf = [
      W2.cashflowPlan(Object.assign({}, cfBase, { label: 'Cơ sở' })),
      W2.cashflowPlan(Object.assign({}, cfBase, { label: 'Mất thu nhập ' + CF.lossMonths + ' tháng', incomeLossMonths: CF.lossMonths })),
      W2.cashflowPlan(Object.assign({}, cfBase, { label: 'Chi tiêu tăng ' + E.pct(CF.shock, 0), expenseShock: CF.shock })),
    ];
    // Bảo vệ tài chính
    const workYears = RT.retireAge - C.age;
    R.hlv = W2.insuranceNeed({ method: 'HLV', annualContribution: C.income * 12 * (1 - INS.selfShare), growth: INS.growth, discount: INS.discount, years: workYears, existing: INS.existing, assets: INS.assets });
    const mort = C.liabs.filter((l) => MORTGAGE.test(l.name)).reduce((s, l) => s + (+l.v || 0), 0);
    const other = C.liabs.filter((l) => !MORTGAGE.test(l.name)).reduce((s, l) => s + (+l.v || 0), 0);
    R.dime = W2.insuranceNeed({ method: 'DIME', debt: other + INS.finalExp, annualIncome: C.income * 12, years: INS.years, mortgage: mort, education: INS.education, existing: INS.existing, assets: INS.assets });
    R.mortgage = mort; R.otherDebt = other; R.workYears = workYears;
    // Hưu trí
    const ro = { age: C.age, retireAge: RT.retireAge, lifeExp: RT.lifeExp, spend: RT.spend, pension: RT.pension, inflation: RT.inflation, rPre: RT.rPre, rPost: RT.rPost, current: RT.current, monthly: RT.monthly };
    R.rt = W2.retirement(ro);
    R.rmc = W2.retirementMC(Object.assign({}, ro, { volPre: RT.volPre, volPost: RT.volPost, sims: RT.sims, seed: RT.seed }));
    // Không tính trùng
    // Phần tài sản thanh khoản giữ cho quỹ dự phòng = min(thanh khoản, quỹ mục tiêu); tích lũy tháng cho quỹ chỉ khi còn thiếu
    R.efReserved = Math.min(R.liquid, R.needM > 0 ? R.needM * C.emergencyTarget : 0);
    R.efMonthly = R.ef.intermediates.gap > 0 ? EF.save : 0;
    R.em = W2.earmark({ investable: R.investable, emergency: R.efReserved, goal: goal.current, retirement: RT.current });
    R.mb = W2.monthlyBudget({ surplus: R.surplus, emergency: R.efMonthly, goal: R.g.valid ? R.g.value : 0, retirement: RT.monthly });
    // IPS
    R.ips = W2.ips({ tolerance: A.tol, capacityScore: R.cap.value, horizon: E.isNum(P.horizon) ? P.horizon : goal.years, liquidityNeed: P.liquidity, requiredReturn: R.req.valid ? R.req.value : null, band: P.band, fee: P.fee, mu: A.mu, sig: A.sig, corr: A.corr });
    return R;
  }

  /* Các hành động đề xuất theo quy tắc từ kết quả Engine (không khuyến nghị sản phẩm/mã cụ thể). */
  function actions(st, R) {
    const f = E.fmt, out = [];
    if (R.surplus < 0) out.push('Dòng tiền âm ' + f(R.surplus, 1) + ' triệu/tháng: điều chỉnh chi tiêu trước mọi kế hoạch đầu tư.');
    if (R.ef.valid && R.ef.value > 0) out.push('Hoàn thành quỹ dự phòng ' + f(R.ef.intermediates.target, 0) + ' triệu trong khoảng ' + R.ef.value + ' tháng (tích lũy ' + f(st.EF.save, 1) + ' triệu/tháng).');
    else if (!R.ef.valid) out.push('Quỹ dự phòng: ' + R.ef.warnings[R.ef.warnings.length - 1]);
    if (R.hlv.valid && R.hlv.intermediates.gap > 0) out.push('Xem xét bổ sung bảo vệ thu nhập: khoảng trống theo HLV ' + f(R.hlv.intermediates.gap, 0) + ' triệu (DIME: ' + (R.dime.valid ? f(R.dime.intermediates.gapPos, 0) : 'N/A') + ' triệu). Lựa chọn sản phẩm cần chuyên gia bảo hiểm có giấy phép tư vấn.');
    if (R.mb.valid && R.mb.intermediates.over) out.push('Tổng khoản tích lũy hàng tháng vượt thặng dư ' + f(-R.mb.value, 2) + ' triệu: ưu tiên mục tiêu hoặc kéo dài thời hạn.');
    if (R.g.valid && R.g.value > 0) out.push('Mục tiêu "' + st.goal.name + '": tích lũy ' + f(R.g.value, 2) + ' triệu/tháng trong ' + st.goal.years + ' năm.');
    if (R.rt.valid) out.push(R.rt.intermediates.gap > 0 ? 'Hưu trí: tăng tích lũy lên ' + f(R.rt.intermediates.reqTotal, 2) + ' triệu/tháng (hiện ' + f(st.RT.monthly, 2) + '), hoặc điều chỉnh tuổi nghỉ hưu/chi tiêu dự kiến.' : 'Hưu trí: kế hoạch tích lũy hiện tại đáp ứng vốn cần có theo giả định.');
    if (R.em.valid && R.em.intermediates.overlap) out.push('Tài sản đang được tính trùng giữa các mục đích: phân bổ lại phần tài sản dành cho mục tiêu/hưu trí.');
    if (R.ips.valid) out.push('Phân bổ chiến lược mức ' + R.ips.value + ' (' + R.ips.intermediates.label + '), tái cân bằng khi lệch quá ± ' + E.pct(R.ips.intermediates.band, 0) + ' hoặc định kỳ ' + st.P.review + ' tháng.');
    out.push('Đánh giá lại kế hoạch định kỳ ' + st.P.review + ' tháng hoặc khi có thay đổi lớn về thu nhập, gia đình, sức khỏe.');
    return out;
  }

  function build(st, R, meta) {
    meta = meta || {};
    const f = E.fmt, p = E.pct, C = st.C, I = R.ips.intermediates;
    const v = (r, d, unit) => (r && r.valid ? (r.unit === '%' ? p(r.value, d === undefined ? 2 : d) : f(r.value, d === undefined ? 0 : d) + (unit || '')) : 'N/A' + (r && r.warnings && r.warnings.length ? ' (' + r.warnings[r.warnings.length - 1] + ')' : ''));
    const sec = [];
    sec.push({ h: '1. Phạm vi tư vấn và giới hạn trách nhiệm', blocks: [
      { p: 'Hồ sơ: ' + C.id + ' (ẩn danh). Ngày lập: ' + (meta.date || '') + '. Người lập: ' + (meta.advisor || 'chưa ghi') + '.' },
      { p: 'Báo cáo hỗ trợ hoạch định tài chính cá nhân dựa trên dữ liệu khách hàng cung cấp và các giả định ghi rõ bên dưới. Không phải khuyến nghị mua/bán sản phẩm cụ thể, không đảm bảo lợi nhuận, không thay thế chuyên gia có giấy phép. Các quy định pháp lý, thuế cần đối chiếu nguồn chính thức tại thời điểm áp dụng.', bold: true },
    ] });
    sec.push({ h: '2. Tình hình tài chính hiện tại', blocks: [
      { table: { head: ['Chỉ tiêu', 'Giá trị'], rows: [['Tài sản ròng (triệu đồng)', v(R.pf.netWorth)], ['Thu nhập/tháng', f(C.income, 1)], ['Chi thiết yếu + linh hoạt/tháng', f(C.essential + C.discretionary, 1)], ['Trả nợ/tháng', f(C.debtPayment, 1)], ['Thặng dư/tháng', v(R.pf.surplus, 1)], ['Tỷ lệ tiết kiệm', v(R.pf.savingsRate)], ['DTI', v(R.pf.dti)], ['Nợ/tổng tài sản', v(R.pf.debtRatio)], ['Quỹ dự phòng bao phủ (tháng)', v(R.pf.emergency, 1)]] } },
      { table: { head: ['Tài sản', 'Giá trị (triệu)', 'Thanh khoản'], rows: C.assets.map((a) => [a.name, f(+a.v || 0, 0), a.liquid ? 'Có' : 'Không']) } },
      { table: { head: ['Khoản nợ', 'Dư nợ (triệu)'], rows: C.liabs.map((l) => [l.name, f(+l.v || 0, 0)]) } },
    ] });
    sec.push({ h: '3. Dòng tiền dự phóng và kịch bản', blocks: [
      { table: { head: ['Kịch bản', 'Thặng dư ' + st.CF.years + ' năm', 'Số dư cuối kỳ', 'Số dư thấp nhất', 'Tháng thặng dư âm'], rows: R.cf.map((r) => [r.name.replace('Dự phóng dòng tiền — ', ''), r.valid ? f(r.intermediates.total.surplus, 0) : 'N/A', r.valid ? f(r.value, 0) : 'N/A', r.valid ? f(r.intermediates.minBalance, 0) : 'N/A', r.valid ? String(r.intermediates.negMonths) : 'N/A']) } },
      { p: 'Số dư đầu kỳ = tài sản thanh khoản ' + f(R.liquid, 0) + ' triệu; thu nhập tăng ' + p(st.CF.growth, 1) + '/năm, lạm phát chi tiêu ' + p(st.CF.inflation, 1) + '/năm.' },
    ] });
    sec.push({ h: '4. Quỹ dự phòng', blocks: [{ list: R.ef.steps.concat(R.ef.valid ? [] : R.ef.warnings.slice(-1)) }] });
    sec.push({ h: '5. Bảo vệ tài chính', blocks: [
      { table: { head: ['Phương pháp', 'Nhu cầu bảo vệ', 'Bảo hiểm hiện có', 'Tài sản sẵn có', 'Khoảng trống'], rows: [R.hlv, R.dime].map((r) => [r.name, v(r), f(st.INS.existing, 0), f(st.INS.assets, 0), r.valid ? f(r.intermediates.gapPos, 0) : 'N/A']) } },
      { p: 'Bảo hiểm sức khỏe: kiểm tra BHYT bắt buộc và hạn mức chi trả bảo hiểm sức khỏe bổ sung so với chi phí điều trị dự kiến (ngoài phạm vi tính toán của công cụ).' },
    ] });
    sec.push({ h: '6. Mục tiêu tài chính', blocks: [
      { table: { head: ['Chỉ tiêu', 'Giá trị'], rows: [['Mục tiêu', st.goal.name], ['Chi phí tương lai (triệu)', R.g.valid ? f(R.g.intermediates.fvCost, 0) : 'N/A'], ['Cần tích lũy/tháng', v(R.g, 2)], ['Lợi suất cần thiết', v(R.req)]] } },
    ] });
    const rI = R.rt.intermediates;
    sec.push({ h: '7. Kế hoạch hưu trí', blocks: [
      { table: { head: ['Chỉ tiêu', 'Giá trị'], rows: [['Tuổi nghỉ hưu / tuổi thọ giả định', st.RT.retireAge + ' / ' + st.RT.lifeExp], ['Vốn cần có khi nghỉ hưu (triệu)', v(R.rt)], ['Vốn dự kiến theo kế hoạch', R.rt.valid ? f(rI.projected, 0) : 'N/A'], ['Chênh lệch (thiếu > 0)', R.rt.valid ? f(rI.gap, 0) : 'N/A'], ['Tích lũy cần thiết/tháng', R.rt.valid ? f(rI.reqTotal, 2) : 'N/A'], ['Tỷ lệ rút năm đầu', R.rt.valid ? p(rI.wr) : 'N/A'], ['Tuổi cạn vốn (tất định)', R.rt.valid ? (rI.depleteAge === null ? 'Không cạn' : String(rI.depleteAge)) : 'N/A'], ['Tỷ lệ kịch bản không cạn vốn (Monte Carlo, seed ' + st.RT.seed + ')', v(R.rmc, 1)]] } },
    ] });
    sec.push({ h: '8. Đánh giá rủi ro và Investment Policy Statement', blocks: [
      { table: { head: ['Khía cạnh', 'Đánh giá'], rows: [['Risk Tolerance (sẵn sàng)', String(st.A.tol) + '/5'], ['Risk Capacity (khả năng)', R.cap.value + '/5 tiêu chí → mức ' + (R.ips.valid ? I.cap : 'N/A')], ['Required Risk (lợi suất cần thiết)', v(R.req)], ['Mức rủi ro phù hợp', R.ips.valid ? R.ips.value + ' — ' + I.label : 'N/A']] } },
      { table: { head: ['Lớp tài sản', 'Tỷ trọng chiến lược', 'Biên dưới', 'Biên trên'], rows: R.ips.valid ? I.classes.map((c, i) => [c, p(I.w[i], 1), p(I.bands[i][0], 1), p(I.bands[i][1], 1)]) : [] } },
      { list: ['Mục tiêu: ' + st.P.objectives, 'Lợi suất kỳ vọng (giả định) ' + (R.ips.valid && E.isNum(I.er) ? p(I.er) + ', sau chi phí ' + p(I.erNet) : 'N/A') + '; độ biến động ' + (R.ips.valid && E.isNum(I.vol) ? p(I.vol) : 'N/A'), 'Thời hạn: ' + (E.isNum(st.P.horizon) ? st.P.horizon : st.goal.years) + ' năm; nhu cầu thanh khoản 12 tháng: ' + p(st.P.liquidity, 0), 'Thuế: ' + st.P.tax, 'Pháp lý: ' + st.P.legal, 'Hạn chế riêng: ' + st.P.unique, 'Benchmark: ' + st.P.benchmark, 'Tái cân bằng: khi lệch quá ± ' + p(st.P.band, 0) + ' so với tỷ trọng chiến lược hoặc định kỳ ' + st.P.review + ' tháng'] },
    ] });
    sec.push({ h: '9. Phân bổ tài sản cho các mục đích (không tính trùng)', blocks: [
      { table: { head: ['Mục đích', 'Tài sản (triệu)', 'Tích lũy/tháng'], rows: [['Quỹ dự phòng', f(R.efReserved, 0), f(R.efMonthly, 2)], ['Mục tiêu: ' + st.goal.name, f(st.goal.current, 0), R.g.valid ? f(R.g.value, 2) : 'N/A'], ['Hưu trí', f(st.RT.current, 0), f(st.RT.monthly, 2)], ['Chưa phân bổ', R.em.valid ? f(R.em.value, 0) : 'N/A', R.mb.valid ? f(R.mb.value, 2) : 'N/A']] } },
    ].concat(R.em.warnings.concat(R.mb.warnings).map((w) => ({ p: '⚠ ' + w, color: '8A5A00' }))) });
    sec.push({ h: '10. Giả định chính', blocks: [{ list: [
      'Lạm phát chi tiêu ' + p(st.CF.inflation, 1) + '/năm (dòng tiền), ' + p(st.RT.inflation, 1) + '/năm (hưu trí), ' + p(st.goal.inflation, 1) + '/năm (mục tiêu).',
      'Lợi suất: trước hưu ' + p(st.RT.rPre, 1) + ', sau hưu ' + p(st.RT.rPost, 1) + ', mục tiêu ' + p(st.goal.ret, 1) + '; độ biến động Monte Carlo ' + p(st.RT.volPre, 0) + ' / ' + p(st.RT.volPost, 0) + '.',
      'Giả định thị trường vốn (E(R), σ, tương quan) theo bảng ở mục Phân bổ tài sản — là giả định người dùng, không phải dự báo.',
      'HLV: thu nhập đóng góp = thu nhập × (1 − ' + p(st.INS.selfShare, 0) + ' chi cho bản thân), tăng ' + p(st.INS.growth, 1) + ', chiết khấu ' + p(st.INS.discount, 1) + ', ' + R.workYears + ' năm làm việc.',
    ] }] });
    sec.push({ h: '11. Rủi ro và hạn chế', blocks: [{ list: [
      'Kết quả nhạy với lợi suất, lạm phát, tuổi thọ; sai lệch nhỏ của giả định dài hạn tạo chênh lệch lớn.',
      'Monte Carlo dùng phân phối chuẩn, độc lập giữa các kỳ; tỷ lệ thành công là đầu ra mô hình, không phải xác suất thực tế.',
      'Rủi ro trình tự lợi suất, rủi ro mất thu nhập, rủi ro sức khỏe và rủi ro thanh khoản có thể làm kế hoạch lệch khỏi dự phóng.',
      'Công cụ không đánh giá sự phù hợp của sản phẩm cụ thể; cần kiểm tra điều kiện sản phẩm và ghi nhận xung đột lợi ích (nếu có) trước khi tư vấn.',
    ].concat(R.rt.warnings.slice(2), R.ips.warnings) }] });
    sec.push({ h: '12. Kế hoạch thực hiện và giám sát', blocks: [{ list: actions(st, R) }] });
    const trace = [R.pf.netWorth, R.pf.surplus, R.ef, R.cf[0], R.hlv, R.dime, R.g, R.req, R.rt, R.rmc, R.cap, R.ips, R.em, R.mb];
    sec.push({ h: 'Phụ lục — Công thức và bước tính (Calculation Engine ' + E.VERSION + ')', blocks: trace.flatMap((r) => [{ p: r.name + (r.formula ? ': ' + r.formula : ''), bold: true }, { list: (r.steps || []).concat(r.valid ? [] : ['N/A: ' + r.warnings[r.warnings.length - 1]]) }]) });
    sec.push({ h: 'Xác nhận', blocks: [{ p: meta.reviewed ? 'Người lập đã kiểm tra nội dung, giả định và dữ liệu đầu vào trước khi xuất báo cáo.' : 'CHƯA được kiểm tra.' }, { p: 'Báo cáo được tạo bởi NGOC FINANCE TERMINAL (công cụ hỗ trợ học tập và chuẩn bị tư vấn). Không tự động gửi cho khách hàng.' }] });
    return { title: 'Báo cáo tư vấn tài chính cá nhân — ' + C.id, sec };
  }
  const docxBlocks = (rep) => [{ h: rep.title, level: 1 }].concat(rep.sec.flatMap((s) => [{ h: s.h, level: 2 }].concat(s.blocks)));

  NFT.advisory = { defaults, compute, actions, build, docxBlocks };
  if (typeof module !== 'undefined' && module.exports) module.exports = NFT.advisory;
})(typeof window !== 'undefined' ? window : globalThis);
