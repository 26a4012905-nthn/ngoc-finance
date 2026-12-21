/* NFT Calculation Engine — Tài chính doanh nghiệp (2): đòn bẩy, kế hoạch tài chính, M&A, rủi ro tỷ giá – lãi suất, mua lại cổ phiếu (v1.9.0)
 * - E.lev: điểm hòa vốn; độ bẩy kinh doanh (DOL), tài chính (DFL), tổng hợp (DTL); điểm bàng quan EBIT – EPS giữa hai phương án tài trợ
 * - E.plan: bảng cân đối kế toán dự kiến theo chỉ tiêu tài chính đặc trưng; nhu cầu vốn bổ sung (phương pháp % doanh thu); kế hoạch dòng tiền
 * - E.ma: hiện giá lợi ích cộng hưởng; NPV thương vụ M&A thanh toán bằng tiền hoặc cổ phiếu
 * - E.fx: tỷ giá kỳ hạn theo ngang giá lãi suất có phòng ngừa; phòng ngừa qua thị trường tiền tệ; thanh toán ròng hoán đổi lãi suất
 * - E.corp.buyback / residualDividend: mua lại cổ phiếu so với trả cổ tức tiền; chính sách cổ tức thặng dư
 * Nguồn phương pháp: Brigham & Ehrhardt (Financial Management), DePamphilis (Mergers, Acquisitions, and Other Restructuring Activities),
 * Hull (Options, Futures, and Other Derivatives); đối chiếu bài giảng Tài chính doanh nghiệp chủ dự án gửi (viết lại, không sao chép).
 */
(function (G) {
  'use strict';
  const NFT = G.NFT, E = NFT.engine;
  const { isNum, fmt, pct, result, fail, inp } = E;

  // ---------------- Đòn bẩy ----------------
  /* breakeven: Q_hv = F / (p − v) (trước lãi vay, EBIT = 0); Q_hv' = (F + I) / (p − v) (sau lãi vay, lợi nhuận trước thuế = 0) */
  function breakeven(o) {
    o = o || {};
    const F = o.fixed, p = o.price, v = o.varCost, I = o.interest || 0;
    const base = { name: 'Sản lượng hòa vốn', unit: 'sản phẩm', formula: 'Q_hv = F / (p − v); sau lãi vay: (F + I) / (p − v)', method: 'Phân tích chi phí – sản lượng – lợi nhuận: tại điểm hòa vốn trước lãi vay EBIT = 0, sau lãi vay lợi nhuận trước thuế = 0',
      inputs: [inp('Chi phí cố định (chưa gồm lãi vay) F', F), inp('Giá bán đơn vị (chưa VAT) p', p), inp('Chi phí biến đổi đơn vị v', v), inp('Lãi vay I', I)] };
    if (![F, p, v, I].every(isNum)) return fail(base, 'Thiếu dữ liệu.');
    if (!(p > v)) return fail(base, 'Giá bán phải lớn hơn chi phí biến đổi đơn vị (lãi góp đơn vị > 0), nếu không sẽ không bao giờ hòa vốn.');
    if (F < 0 || I < 0) return fail(base, 'Chi phí cố định và lãi vay không âm.');
    const m = p - v, q = F / m, q2 = (F + I) / m;
    return result(Object.assign(base, { value: q, intermediates: { contribution: m, qAfterInterest: q2, salesBE: q * p, salesBEAfter: q2 * p },
      steps: ['Lãi góp đơn vị = ' + fmt(p) + ' − ' + fmt(v) + ' = ' + fmt(m), 'Hòa vốn trước lãi vay = ' + fmt(F) + ' / ' + fmt(m) + ' = ' + fmt(q) + ' sp (doanh thu ' + fmt(q * p) + ')', 'Hòa vốn sau lãi vay = (' + fmt(F) + ' + ' + fmt(I) + ') / ' + fmt(m) + ' = ' + fmt(q2) + ' sp'],
      assumptions: ['Giá bán và chi phí biến đổi đơn vị không đổi trong phạm vi sản lượng xét', 'Sản xuất bao nhiêu bán hết bấy nhiêu'] }));
  }
  /* leverage: EBIT = Q(p − v) − F; DOL = Q(p − v) / EBIT; DFL = EBIT / (EBIT − I − PD/(1 − t)); DTL = DOL × DFL */
  function leverage(o) {
    o = o || {};
    const Q = o.qty, p = o.price, v = o.varCost, F = o.fixed, I = o.interest || 0, PD = o.prefDiv || 0, t = isNum(o.tax) ? o.tax : 0;
    const base = { name: 'Độ bẩy tổng hợp (DTL)', unit: 'lần', formula: 'DOL = Q(p − v) / EBIT; DFL = EBIT / (EBIT − I − PD/(1 − t)); DTL = DOL × DFL', method: 'Độ nhạy: %Δ EBIT = DOL × %Δ sản lượng; %Δ EPS (hoặc ROE) = DFL × %Δ EBIT = DTL × %Δ sản lượng',
      inputs: [inp('Sản lượng Q', Q, 'sp'), inp('Giá bán đơn vị p', p), inp('Chi phí biến đổi đơn vị v', v), inp('Chi phí cố định F', F), inp('Lãi vay I', I), inp('Cổ tức ưu đãi PD', PD), inp('Thuế suất t', t)] };
    if (![Q, p, v, F, I, PD, t].every(isNum)) return fail(base, 'Thiếu dữ liệu.');
    if (!(Q > 0 && p > v && F >= 0 && I >= 0 && PD >= 0 && t >= 0 && t < 1)) return fail(base, 'Q > 0, p > v, F, I, PD ≥ 0, 0 ≤ t < 1.');
    const cm = Q * (p - v), ebit = cm - F;
    if (!(ebit > 0)) return fail(base, 'EBIT = ' + fmt(ebit) + ' ≤ 0: doanh nghiệp chưa qua điểm hòa vốn, độ bẩy không có ý nghĩa (tại điểm hòa vốn DOL không xác định).');
    const ebt = ebit - I - PD / (1 - t);
    if (!(ebt > 0)) return fail(base, 'EBIT không đủ trả lãi vay (và cổ tức ưu đãi quy trước thuế): DFL không có ý nghĩa.');
    const dol = cm / ebit, dfl = ebit / ebt, dtl = dol * dfl;
    return result(Object.assign(base, { value: dtl, intermediates: { ebit, contribution: cm, dol, dfl, ebt },
      steps: ['Lãi góp = ' + fmt(Q, 0) + ' × (' + fmt(p) + ' − ' + fmt(v) + ') = ' + fmt(cm), 'EBIT = ' + fmt(cm) + ' − ' + fmt(F) + ' = ' + fmt(ebit), 'DOL = ' + fmt(cm) + ' / ' + fmt(ebit) + ' = ' + fmt(dol, 4), 'DFL = ' + fmt(ebit) + ' / ' + fmt(ebt) + ' = ' + fmt(dfl, 4), 'DTL = ' + fmt(dol, 4) + ' × ' + fmt(dfl, 4) + ' = ' + fmt(dtl, 4)],
      warnings: ['Độ bẩy chỉ đúng tại mức sản lượng đang xét và cho thay đổi nhỏ; đổi Q thì DOL đổi theo (càng gần điểm hòa vốn, DOL càng lớn).'] }));
  }
  /* ebitEps: điểm bàng quan EBIT* làm EPS hai phương án bằng nhau:
   * ((E − I₁)(1 − t) − PD₁)/N₁ = ((E − I₂)(1 − t) − PD₂)/N₂ */
  function ebitEps(o) {
    o = o || {};
    const I1 = o.i1 || 0, N1 = o.n1, P1 = o.pd1 || 0, I2 = o.i2 || 0, N2 = o.n2, P2 = o.pd2 || 0, t = o.tax, X = o.ebit;
    const base = { name: 'Điểm bàng quan EBIT – EPS giữa hai phương án tài trợ', unit: '', formula: '[(EBIT − I₁)(1 − t) − PD₁] / N₁ = [(EBIT − I₂)(1 − t) − PD₂] / N₂', method: 'Giải phương trình EPS₁ = EPS₂ theo EBIT',
      inputs: [inp('PA1: lãi vay I₁', I1), inp('PA1: số cổ phiếu N₁', N1), inp('PA1: cổ tức ưu đãi PD₁', P1), inp('PA2: lãi vay I₂', I2), inp('PA2: số cổ phiếu N₂', N2), inp('PA2: cổ tức ưu đãi PD₂', P2), inp('Thuế suất t', t)].concat(isNum(X) ? [inp('EBIT dự kiến', X)] : []) };
    if (![I1, N1, P1, I2, N2, P2, t].every(isNum)) return fail(base, 'Thiếu dữ liệu.');
    if (!(N1 > 0 && N2 > 0 && t >= 0 && t < 1)) return fail(base, 'Số cổ phiếu > 0; 0 ≤ t < 1.');
    if (N1 === N2) return fail(base, 'Hai phương án có cùng số cổ phiếu: không có điểm bàng quan (phương án ít chi phí tài trợ hơn luôn có EPS cao hơn).');
    const k = 1 - t, a = (I1 * k + P1) / N1 - (I2 * k + P2) / N2, b = k * (1 / N1 - 1 / N2), v = a / b;
    const eps = (e, I, P, N) => ((e - I) * k - P) / N, im = { eps1AtBE: eps(v, I1, P1, N1) };
    const steps = ['EBIT* = [(I₁(1 − t) + PD₁)/N₁ − (I₂(1 − t) + PD₂)/N₂] / [(1 − t)(1/N₁ − 1/N₂)] = ' + fmt(v), 'Tại EBIT* hai phương án cùng EPS = ' + fmt(im.eps1AtBE, 4)];
    if (isNum(X)) { im.eps1 = eps(X, I1, P1, N1); im.eps2 = eps(X, I2, P2, N2); steps.push('Tại EBIT ' + fmt(X) + ': EPS₁ = ' + fmt(im.eps1, 4) + '; EPS₂ = ' + fmt(im.eps2, 4)); }
    return result(Object.assign(base, { value: v, intermediates: im, steps,
      warnings: ['Phương án nhiều nợ cho EPS cao hơn khi EBIT vượt điểm bàng quan, nhưng rủi ro (EPS biến động, nguy cơ không trả được nợ) cũng cao hơn.'] }));
  }

  // ---------------- Kế hoạch tài chính ----------------
  /* ratioBS: bảng cân đối dự kiến từ doanh thu và chỉ tiêu đặc trưng (trung bình ngành / mục tiêu) */
  function ratioBS(o) {
    o = o || {};
    const S = o.sales, AT = o.assetTurn, DR = o.debtRatio, SD = o.stDebtShare, CR = o.currentRatio, QR = o.cashRatio, DSO = o.dso, Y = o.days || 360;
    const base = { name: 'Bảng cân đối kế toán dự kiến (theo chỉ tiêu tài chính đặc trưng)', unit: '', formula: 'Tổng TS = DT / hiệu suất TS; Nợ = TS × hệ số nợ; TSNH = Nợ NH × hệ số thanh toán hiện hành; Tiền = Nợ NH × hệ số thanh toán tức thì; Phải thu = DT × kỳ thu tiền / ' + Y,
      method: 'Dự báo doanh thu kỳ kế hoạch rồi suy ra từng khoản mục theo các tỷ số mục tiêu; hàng tồn kho và TSDH là phần còn lại',
      inputs: [inp('Doanh thu thuần dự kiến', S), inp('Hiệu suất sử dụng tổng tài sản', AT, 'vòng'), inp('Hệ số nợ', DR), inp('Nợ ngắn hạn / Tổng nợ', SD), inp('Hệ số khả năng thanh toán nợ ngắn hạn', CR, 'lần'), inp('Hệ số khả năng thanh toán tức thì', QR, 'lần'), inp('Kỳ thu tiền bình quân', DSO, 'ngày'), inp('Số ngày trong năm', Y, 'ngày')] };
    if (![S, AT, DR, SD, CR, QR, DSO, Y].every(isNum)) return fail(base, 'Thiếu dữ liệu.');
    if (!(S > 0 && AT > 0 && DR >= 0 && DR < 1 && SD >= 0 && SD <= 1 && CR > 0 && QR >= 0 && DSO >= 0 && Y > 0)) return fail(base, 'Giá trị ngoài miền hợp lệ.');
    const TA = S / AT, D = TA * DR, Eq = TA - D, STD = D * SD, LTD = D - STD, CA = STD * CR, cash = STD * QR, AR = S * DSO / Y, inv = CA - cash - AR, FA = TA - CA;
    if (inv < 0 || FA < 0) return fail(base, 'Các tỷ số không nhất quán: ' + (inv < 0 ? 'tiền + phải thu vượt tài sản ngắn hạn (hàng tồn kho âm)' : 'tài sản ngắn hạn vượt tổng tài sản') + '.');
    const r = (x) => fmt(x, 4);
    return result(Object.assign(base, { value: TA, intermediates: { totalAssets: TA, debt: D, equity: Eq, stDebt: STD, ltDebt: LTD, currentAssets: CA, cash, receivables: AR, inventory: inv, fixedAssets: FA },
      steps: ['Tổng tài sản = ' + fmt(S) + ' / ' + fmt(AT) + ' = ' + r(TA), 'Nợ phải trả = ' + r(TA) + ' × ' + fmt(DR) + ' = ' + r(D) + '; VCSH = ' + r(Eq), 'Nợ ngắn hạn = ' + r(D) + ' × ' + fmt(SD) + ' = ' + r(STD) + '; nợ dài hạn = ' + r(LTD), 'TSNH = ' + r(STD) + ' × ' + fmt(CR) + ' = ' + r(CA), 'Tiền = ' + r(STD) + ' × ' + fmt(QR) + ' = ' + r(cash), 'Phải thu = ' + fmt(S) + ' × ' + fmt(DSO, 0) + ' / ' + Y + ' = ' + r(AR), 'Hàng tồn kho = TSNH − tiền − phải thu = ' + r(inv), 'TSDH = ' + r(TA) + ' − ' + r(CA) + ' = ' + r(FA)],
      assumptions: ['Các tỷ số mục tiêu đạt đúng ở cuối kỳ kế hoạch', 'TSNH chỉ gồm tiền, phải thu, hàng tồn kho (bỏ qua đầu tư ngắn hạn, tài sản ngắn hạn khác)'] }));
  }
  /* afn: nhu cầu vốn bổ sung = (A* : S₀)ΔS − (L* : S₀)ΔS − m × S₁ × (1 − tỷ lệ chi trả cổ tức) */
  function afn(o) {
    o = o || {};
    const S0 = o.s0, S1 = o.s1, A = o.assets, L = o.spontLiab, m = o.margin, d = o.payout;
    const base = { name: 'Nhu cầu vốn bổ sung từ bên ngoài (AFN)', unit: '', formula: 'AFN = (A*/S₀) × ΔS − (L*/S₀) × ΔS − m × S₁ × (1 − d)', method: 'Phương pháp tỷ lệ phần trăm doanh thu: tài sản và nợ phát sinh tự động (phải trả người bán, chi phí phải trả) tăng cùng tỷ lệ với doanh thu; phần lợi nhuận giữ lại bù một phần',
      inputs: [inp('Doanh thu năm gốc S₀', S0), inp('Doanh thu dự kiến S₁', S1), inp('Tài sản tăng theo doanh thu A*', A), inp('Nợ phát sinh tự động L*', L), inp('Biên lợi nhuận ròng dự kiến m', m), inp('Tỷ lệ chi trả cổ tức d', d)] };
    if (![S0, S1, A, L, m, d].every(isNum)) return fail(base, 'Thiếu dữ liệu.');
    if (!(S0 > 0 && S1 > 0 && A >= 0 && L >= 0 && d >= 0 && d <= 1)) return fail(base, 'Doanh thu > 0; 0 ≤ d ≤ 1.');
    const dS = S1 - S0, incA = A / S0 * dS, incL = L / S0 * dS, re = m * S1 * (1 - d), v = incA - incL - re;
    return result(Object.assign(base, { value: v, intermediates: { deltaSales: dS, incAssets: incA, incSpont: incL, retained: re, growth: dS / S0 },
      steps: ['ΔS = ' + fmt(S1) + ' − ' + fmt(S0) + ' = ' + fmt(dS) + ' (' + pct(dS / S0) + ')', 'Tài sản tăng thêm = ' + fmt(A) + ' / ' + fmt(S0) + ' × ' + fmt(dS) + ' = ' + fmt(incA), 'Nợ tự phát sinh tăng thêm = ' + fmt(L) + ' / ' + fmt(S0) + ' × ' + fmt(dS) + ' = ' + fmt(incL), 'Lợi nhuận giữ lại = ' + pct(m) + ' × ' + fmt(S1) + ' × (1 − ' + pct(d) + ') = ' + fmt(re), 'AFN = ' + fmt(incA) + ' − ' + fmt(incL) + ' − ' + fmt(re) + ' = ' + fmt(v) + (v < 0 ? ' (âm: thừa vốn)' : '')],
      assumptions: ['Doanh nghiệp đang dùng hết công suất (tài sản phải tăng cùng doanh thu)', 'Tỷ lệ tài sản và nợ tự phát sinh trên doanh thu không đổi'],
      warnings: v > 0 ? ['Phần thiếu phải vay thêm hoặc phát hành cổ phiếu: kiểm tra giới hạn hệ số nợ và khả năng trả lãi trước khi chọn nguồn.'] : [] }));
  }
  /* cashBudget: dòng tiền thuần = thu − chi; tồn cuối = tồn đầu + thuần; dư (thiếu) = tồn cuối − số dư tối thiểu */
  function cashBudget(o) {
    o = o || {};
    const open = o.open, ins = o.inflows || [], outs = o.outflows || [], mn = o.minCash || 0;
    const base = { name: 'Kế hoạch dòng tiền: số dư thừa (thiếu) cuối kỳ cuối', unit: '', formula: 'Tồn cuối = Tồn đầu + (Thu − Chi); Dư (thiếu) = Tồn cuối − Số dư tối thiểu', method: 'Lập theo từng kỳ (tháng/quý): tồn cuối kỳ trước là tồn đầu kỳ sau',
      inputs: [inp('Tiền tồn đầu kỳ', open), inp('Dòng tiền vào các kỳ', ins.join('; ')), inp('Dòng tiền ra các kỳ', outs.join('; ')), inp('Số dư tiền tối thiểu', mn)] };
    if (!isNum(open) || !isNum(mn) || !ins.length || ins.length !== outs.length || !ins.concat(outs).every(isNum)) return fail(base, 'Cần tồn đầu kỳ và số kỳ thu – chi bằng nhau.');
    let bal = open; const rows = [], steps = [];
    ins.forEach((x, i) => { const net = x - outs[i], b0 = bal; bal += net; rows.push({ open: b0, in: x, out: outs[i], net, close: bal, gap: bal - mn }); steps.push('Kỳ ' + (i + 1) + ': ' + fmt(b0) + ' + (' + fmt(x) + ' − ' + fmt(outs[i]) + ') = ' + fmt(bal) + ' → ' + (bal - mn >= 0 ? 'dư ' : 'thiếu ') + fmt(Math.abs(bal - mn))); });
    const short = rows.filter((r) => r.gap < 0);
    return result(Object.assign(base, { value: bal - mn, intermediates: { rows, minGap: Math.min(...rows.map((r) => r.gap)) }, steps,
      warnings: short.length ? ['Thiếu tiền ở kỳ ' + short.map((r) => rows.indexOf(r) + 1).join(', ') + ': cần thu hồi nợ nhanh hơn, giãn chi hoặc vay ngắn hạn.'] : [] }));
  }

  // ---------------- M&A ----------------
  /* synergyPV: PV = Σ ΔCF_t / (1 + r)^t với ΔCF_t = ΔDoanh thu + ΔChi phí + ΔThuế + ΔĐầu tư (đã quy về tiền) */
  function synergyPV(flows, r) {
    const base = { name: 'Hiện giá lợi ích cộng hưởng', unit: '', formula: 'PV = Σ ΔCF_t / (1 + r)^t', method: 'Chiết khấu dòng tiền tăng thêm nhờ hợp nhất', inputs: [inp('Dòng tiền tăng thêm theo năm', (flows || []).join('; ')), inp('Tỷ lệ chiết khấu r', r)] };
    if (!Array.isArray(flows) || !flows.length || !flows.every(isNum) || !isNum(r) || !(r > -1)) return fail(base, 'Thiếu dòng tiền hoặc tỷ lệ chiết khấu.');
    let v = 0; const steps = flows.map((c, i) => { const pv = c / Math.pow(1 + r, i + 1); v += pv; return 'Năm ' + (i + 1) + ': ' + fmt(c, 4) + ' / ' + fmt(1 + r, 4) + '^' + (i + 1) + ' = ' + fmt(pv, 4); });
    steps.push('Tổng = ' + fmt(v, 4));
    return result(Object.assign(base, { value: v, steps, warnings: ['Ước tính cộng hưởng thường lạc quan; nhiều nghiên cứu cho thấy phần lớn thương vụ không đạt cộng hưởng dự kiến.'] }));
  }
  /* dealNpv (theo góc nhìn bên mua A):
   * Lợi ích = ΔPV = PV_AB − (PV_A + PV_B) = synergy; Chi phí tiền mặt = tiền trả − PV_B;
   * Chi phí cổ phiếu = N × P_AB − PV_B với P_AB = (PV_A + PV_B + synergy) / (n_A + N); NPV = Lợi ích − Chi phí */
  function dealNpv(o) {
    o = o || {};
    const VA = o.va, VB = o.vb, S = o.synergy, cash = o.cash, N = o.newShares, nA = o.sharesA;
    const stock = isNum(N);
    const base = { name: 'NPV thương vụ M&A đối với cổ đông bên mua', unit: '', formula: stock ? 'NPV = ΔPV − (N × P_AB − PV_B), P_AB = PV_AB / (n_A + N)' : 'NPV = ΔPV − (Tiền trả − PV_B)', method: 'Thương vụ chỉ đáng làm với bên mua khi lợi ích cộng hưởng lớn hơn phần trả thêm cho cổ đông bên bán',
      inputs: [inp('Giá trị bên mua PV_A', VA), inp('Giá trị bên bán PV_B', VB), inp('Hiện giá cộng hưởng ΔPV', S)].concat(stock ? [inp('Số cổ phiếu trả cho bên bán N', N), inp('Số cổ phiếu bên mua trước thương vụ n_A', nA)] : [inp('Tiền mặt trả cho bên bán', cash)]) };
    if (![VA, VB, S].every(isNum) || (stock ? !isNum(nA) : !isNum(cash))) return fail(base, 'Thiếu dữ liệu.');
    if (!(VA > 0 && VB > 0) || (stock && !(N > 0 && nA > 0))) return fail(base, 'Giá trị và số cổ phiếu phải dương.');
    const VAB = VA + VB + S, im = { vab: VAB, premium: null }, steps = ['PV_AB = ' + fmt(VA) + ' + ' + fmt(VB) + ' + ' + fmt(S) + ' = ' + fmt(VAB)];
    let cost;
    if (stock) { const P = VAB / (nA + N); cost = N * P - VB; Object.assign(im, { priceAB: P, priceA: VA / nA, ownershipB: N / (nA + N) }); steps.push('Giá cổ phiếu sau thương vụ P_AB = ' + fmt(VAB) + ' / (' + fmt(nA) + ' + ' + fmt(N) + ') = ' + fmt(P, 4), 'Chi phí = ' + fmt(N) + ' × ' + fmt(P, 4) + ' − ' + fmt(VB) + ' = ' + fmt(cost, 4)); }
    else { cost = cash - VB; steps.push('Chi phí = ' + fmt(cash) + ' − ' + fmt(VB) + ' = ' + fmt(cost)); }
    im.cost = cost; im.premium = cost;
    const v = S - cost; steps.push('NPV = ' + fmt(S) + ' − ' + fmt(cost, 4) + ' = ' + fmt(v, 4));
    return result(Object.assign(base, { value: v, intermediates: im, steps,
      warnings: stock ? ['Trả bằng cổ phiếu: cổ đông bên bán cùng hưởng (và cùng chịu) phần cộng hưởng theo tỷ lệ sở hữu mới, nên chi phí thực tế phụ thuộc giá sau thương vụ.'] : [] }));
  }

  // ---------------- Tỷ giá, lãi suất ----------------
  const Tf = (days, basis) => days / (basis || 360);
  /* forwardRate: F = S × (1 + r_VND × T) / (1 + r_ngoại tệ × T) (ngang giá lãi suất có phòng ngừa, lãi đơn) */
  function forwardRate(o) {
    o = o || {};
    const S = o.spot, rd = o.rd, rf = o.rf, d = o.days, b = o.basis || 360;
    const base = { name: 'Tỷ giá kỳ hạn lý thuyết', unit: 'VND/ngoại tệ', formula: 'F = S × (1 + r_d × n/' + b + ') / (1 + r_f × n/' + b + ')', method: 'Ngang giá lãi suất có phòng ngừa: không có lợi nhuận phi rủi ro khi vay đồng này gửi đồng kia',
      inputs: [inp('Tỷ giá giao ngay S', S), inp('Lãi suất VND r_d', rd), inp('Lãi suất ngoại tệ r_f', rf), inp('Số ngày n', d, 'ngày')] };
    if (![S, rd, rf, d].every(isNum) || !(S > 0 && d > 0)) return fail(base, 'Thiếu dữ liệu hoặc không hợp lệ.');
    const T = Tf(d, b), v = S * (1 + rd * T) / (1 + rf * T);
    return result(Object.assign(base, { value: v, intermediates: { points: v - S, premiumPct: v / S - 1 },
      steps: ['T = ' + fmt(d, 0) + '/' + b + ' = ' + fmt(T, 6), 'F = ' + fmt(S, 2) + ' × (1 + ' + pct(rd) + ' × T) / (1 + ' + pct(rf) + ' × T) = ' + fmt(v, 2), 'Điểm kỳ hạn = ' + fmt(v - S, 2)],
      warnings: ['Tỷ giá kỳ hạn ngân hàng chào còn cộng chênh lệch mua – bán và phải nằm trong quy định của NHNN; đây là mức lý thuyết.'] }));
  }
  /* moneyMarketHedge: khoản phải thu ngoại tệ A sau n ngày → vay ngoại tệ A/(1 + r_f T), bán lấy VND theo S, gửi VND → VND chốt = A/(1 + r_f T) × S × (1 + r_d T) */
  function moneyMarketHedge(o) {
    o = o || {};
    const A = o.amount, S = o.spot, rd = o.rd, rf = o.rf, d = o.days, b = o.basis || 360;
    const base = { name: 'Phòng ngừa khoản phải thu ngoại tệ qua thị trường tiền tệ', unit: 'VND', formula: 'VND chốt = A / (1 + r_f T) × S × (1 + r_d T)', method: 'Vay ngoại tệ ngay hôm nay đúng bằng hiện giá khoản phải thu, đổi sang VND và gửi tiết kiệm; khi thu tiền thì trả nợ ngoại tệ',
      inputs: [inp('Khoản phải thu ngoại tệ A', A), inp('Tỷ giá giao ngay S', S), inp('Lãi suất VND r_d', rd), inp('Lãi suất ngoại tệ r_f', rf), inp('Số ngày n', d, 'ngày')] };
    if (![A, S, rd, rf, d].every(isNum) || !(A > 0 && S > 0 && d > 0)) return fail(base, 'Thiếu dữ liệu hoặc không hợp lệ.');
    const T = Tf(d, b), borrow = A / (1 + rf * T), vnd0 = borrow * S, v = vnd0 * (1 + rd * T);
    return result(Object.assign(base, { value: v, intermediates: { borrowForeign: borrow, vndToday: vnd0, effectiveRate: v / A },
      steps: ['Vay ngoại tệ = ' + fmt(A) + ' / (1 + ' + pct(rf) + ' × ' + fmt(T, 6) + ') = ' + fmt(borrow, 2), 'Đổi ra VND = ' + fmt(borrow, 2) + ' × ' + fmt(S, 2) + ' = ' + fmt(vnd0, 0), 'Gửi VND đến hạn = ' + fmt(vnd0, 0) + ' × (1 + ' + pct(rd) + ' × T) = ' + fmt(v, 0), 'Tỷ giá hiệu dụng = ' + fmt(v / A, 2) + ' (bằng tỷ giá kỳ hạn lý thuyết)'] }));
  }
  /* swapNet: bên trả cố định – nhận thả nổi: thanh toán ròng kỳ = Notional × (r_thả nổi − r_cố định) × kỳ */
  function swapNet(o) {
    o = o || {};
    const N = o.notional, rx = o.fixed, rf = o.floating, f = isNum(o.period) ? o.period : 1;
    const base = { name: 'Thanh toán ròng hoán đổi lãi suất (bên trả cố định)', unit: '', formula: 'Ròng = N × (r_thả nổi − r_cố định) × kỳ', method: 'Hai bên chỉ trao đổi phần chênh lệch tiền lãi trên cùng số tiền danh nghĩa; không trao đổi gốc',
      inputs: [inp('Số tiền danh nghĩa N', N), inp('Lãi suất cố định', rx), inp('Lãi suất thả nổi kỳ này', rf), inp('Độ dài kỳ (năm)', f)] };
    if (![N, rx, rf, f].every(isNum) || !(N > 0 && f > 0)) return fail(base, 'Thiếu dữ liệu hoặc không hợp lệ.');
    const v = N * (rf - rx) * f;
    return result(Object.assign(base, { value: v, steps: ['Ròng = ' + fmt(N) + ' × (' + pct(rf) + ' − ' + pct(rx) + ') × ' + fmt(f, 2) + ' = ' + fmt(v) + (v >= 0 ? ' (bên trả cố định nhận)' : ' (bên trả cố định trả thêm)')],
      warnings: ['Doanh nghiệp vay thả nổi + swap trả cố định ≈ khoản vay lãi cố định: chi phí lãi ổn định, đổi lại mất phần lợi nếu lãi suất giảm.'] }));
  }

  // ---------------- Mua lại cổ phiếu, cổ tức thặng dư ----------------
  /* buyback: giá = VCSH/số cp (giả định thị giá = giá trị sổ sách như ví dụ giáo khoa); số cp mua = tiền / giá; EPS mới = LNST / số cp còn lại.
   * So sánh: trả cùng số tiền làm cổ tức → giá giảm đúng bằng cổ tức mỗi cp, EPS không đổi. */
  function buyback(o) {
    o = o || {};
    const Eq = o.equity, n = o.shares, NI = o.earnings, M = o.amount, P0 = isNum(o.price) ? o.price : (isNum(Eq) && n > 0 ? Eq / n : NaN);
    const base = { name: 'EPS sau khi mua lại cổ phiếu', unit: 'đồng/cp', formula: 'Số cp mua = Tiền / Giá; EPS mới = LNST / (n − số cp mua)', method: 'So sánh mua lại cổ phiếu với trả cùng số tiền làm cổ tức tiền mặt (thị trường hoàn hảo, không thuế)',
      inputs: [inp('Giá cổ phiếu (mặc định = VCSH / số cp)', P0), inp('Số cổ phiếu lưu hành n', n), inp('Lợi nhuận sau thuế', NI), inp('Số tiền dùng để mua lại', M)] };
    if (![P0, n, NI, M].every(isNum)) return fail(base, 'Thiếu dữ liệu.');
    if (!(P0 > 0 && n > 0 && M >= 0)) return fail(base, 'Giá, số cổ phiếu > 0.');
    const q = M / P0; if (!(q < n)) return fail(base, 'Số tiền mua lại vượt giá trị toàn bộ cổ phiếu.');
    const v = NI / (n - q), eps0 = NI / n, dps = M / n;
    return result(Object.assign(base, { value: v, intermediates: { price: P0, sharesBought: q, sharesLeft: n - q, eps0, dividendPerShare: dps, priceExDividend: P0 - dps, priceAfterBuyback: P0 },
      steps: ['Giá = ' + fmt(P0, 4) + '; số cp mua = ' + fmt(M) + ' / ' + fmt(P0, 4) + ' = ' + fmt(q, 2), 'Còn lưu hành = ' + fmt(n) + ' − ' + fmt(q, 2) + ' = ' + fmt(n - q, 2), 'EPS mới = ' + fmt(NI) + ' / ' + fmt(n - q, 2) + ' = ' + fmt(v, 4) + ' (trước: ' + fmt(eps0, 4) + ')', 'Nếu trả cổ tức tiền ' + fmt(dps, 4) + '/cp: giá còn ' + fmt(P0 - dps, 4) + ', EPS giữ ' + fmt(eps0, 4) + ' — tài sản cổ đông như nhau'],
      warnings: ['EPS tăng sau mua lại không có nghĩa cổ đông giàu hơn: giá trị mỗi cổ phiếu không đổi trong thị trường hoàn hảo. Khác biệt thực tế đến từ thuế, tín hiệu và giá mua so với giá trị nội tại.'] }));
  }
  /* residualDividend: Cổ tức = max(0, LNST − tỷ trọng VCSH mục tiêu × vốn đầu tư) */
  function residualDividend(o) {
    o = o || {};
    const NI = o.earnings, I = o.capex, w = o.equityWeight;
    const base = { name: 'Cổ tức theo chính sách thặng dư', unit: '', formula: 'Cổ tức = max(0; LNST − w_E × Vốn đầu tư)', method: 'Ưu tiên giữ lại lợi nhuận cho dự án NPV dương theo cơ cấu vốn mục tiêu; phần còn thừa mới chia',
      inputs: [inp('Lợi nhuận sau thuế', NI), inp('Nhu cầu vốn đầu tư', I), inp('Tỷ trọng VCSH mục tiêu w_E', w)] };
    if (![NI, I, w].every(isNum) || !(I >= 0 && w >= 0 && w <= 1)) return fail(base, 'Thiếu dữ liệu hoặc không hợp lệ.');
    const need = w * I, v = Math.max(0, NI - need);
    return result(Object.assign(base, { value: v, intermediates: { equityNeed: need, payout: NI > 0 ? v / NI : null, newEquity: Math.max(0, need - NI) },
      steps: ['Vốn chủ cần cho đầu tư = ' + pct(w) + ' × ' + fmt(I) + ' = ' + fmt(need), 'Cổ tức = max(0; ' + fmt(NI) + ' − ' + fmt(need) + ') = ' + fmt(v)],
      warnings: ['Áp dụng cứng nhắc làm cổ tức dao động mạnh theo nhu cầu đầu tư; doanh nghiệp thường kết hợp với cổ tức ổn định.'] }));
  }

  E.lev = { breakeven, leverage, ebitEps };
  E.plan = { ratioBS, afn, cashBudget };
  E.ma = { synergyPV, dealNpv };
  E.fx = { forwardRate, moneyMarketHedge, swapNet };
  Object.assign(E.corp, { buyback, residualDividend });
})(typeof window !== 'undefined' ? window : globalThis);
