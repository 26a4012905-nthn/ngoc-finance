/* NFT Calculation Engine — Công cụ phái sinh (v1.8.0)
 * Hợp đồng tương lai: định giá chi phí nắm giữ, lãi/lỗ hằng ngày (mark-to-market), số hợp đồng phòng ngừa.
 * Quyền chọn: lãi/lỗ khi đáo hạn của từng vị thế và chiến lược, ngang giá quyền chọn mua – bán.
 * Chứng quyền có bảo đảm (Việt Nam): giá hòa vốn và lãi/lỗ khi đáo hạn theo tỷ lệ chuyển đổi.
 * Nguồn: Hull — Options, Futures, and Other Derivatives; quy chế HĐTL chỉ số VN30 của HNX/VSDC.
 */
(function (G) {
  'use strict';
  const NFT = G.NFT, E = NFT.engine;
  const { isNum, fmt, pct, result, fail, inp } = E;

  /* futuresPrice: F₀ = S₀ · e^((r − q)·T), lãi suất kép liên tục. */
  function futuresPrice(S, r, T, q = 0) {
    const base = { name: 'Giá lý thuyết hợp đồng tương lai', unit: '', formula: 'F₀ = S₀ × e^((r − q) × T)', method: 'Mô hình chi phí nắm giữ (cost of carry), lãi suất và tỷ suất cổ tức kép liên tục',
      inputs: [inp('Giá giao ngay / điểm chỉ số S₀', S), inp('Lãi suất phi rủi ro r (năm, kép liên tục)', r), inp('Tỷ suất cổ tức q (năm)', q), inp('Thời gian đến đáo hạn T', T, 'năm')] };
    if (![S, r, T, q].every(isNum)) return fail(base, 'Thiếu dữ liệu.');
    if (!(S > 0 && T >= 0)) return fail(base, 'S₀ phải > 0, T ≥ 0.');
    const v = S * Math.exp((r - q) * T), basis = S - v;
    return result(Object.assign(base, { value: v, intermediates: { basis, carry: (r - q) * T },
      steps: ['(r − q) × T = (' + pct(r) + ' − ' + pct(q) + ') × ' + fmt(T, 4) + ' = ' + fmt((r - q) * T, 6), 'F₀ = ' + fmt(S) + ' × e^' + fmt((r - q) * T, 6) + ' = ' + fmt(v, 4), 'Cơ sở (basis) = S₀ − F₀ = ' + fmt(basis, 4) + (basis < 0 ? ' (F > S: contango)' : basis > 0 ? ' (F < S: backwardation)' : '')],
      assumptions: ['Không có chi phí giao dịch, vay và cho vay cùng lãi suất r', 'Giá thực tế trên thị trường có thể lệch giá lý thuyết; chênh lệch lớn mở ra cơ hội kinh doanh chênh lệch giá nhưng bị giới hạn bởi chi phí và khả năng bán khống rổ VN30'] }));
  }

  /* futuresMTM: lãi/lỗ hằng ngày của vị thế HĐTL; settle = giá thanh toán cuối ngày các ngày nắm giữ. */
  function futuresMTM(o) {
    o = o || {};
    const side = o.side === 'short' ? -1 : 1, n = o.contracts, F0 = o.entry, mult = isNum(o.multiplier) ? o.multiplier : 100000, im = o.imRate, settle = o.settle || [];
    const base = { name: 'Lãi/lỗ vị thế hợp đồng tương lai', unit: 'đồng', formula: 'Lãi/lỗ ngày t = hướng × (Fₜ − Fₜ₋₁) × hệ số nhân × số hợp đồng', method: 'Điều chỉnh theo giá thị trường hằng ngày (mark-to-market); hướng = +1 vị thế mua, −1 vị thế bán',
      inputs: [inp('Vị thế', side > 0 ? 'Mua (long)' : 'Bán (short)'), inp('Số hợp đồng', n, 'HĐ'), inp('Giá vào lệnh F₀', F0, 'điểm'), inp('Hệ số nhân', mult, 'đồng/điểm'), inp('Tỷ lệ ký quỹ ban đầu', im)].concat(settle.map((p, i) => inp('Giá thanh toán ngày ' + (i + 1), p, 'điểm'))) };
    if (![n, F0].every(isNum) || !settle.length || !settle.every(isNum)) return fail(base, 'Thiếu dữ liệu (cần giá vào lệnh và ít nhất một giá thanh toán).');
    if (!(n > 0 && F0 > 0 && mult > 0)) return fail(base, 'Số hợp đồng, giá, hệ số nhân phải > 0.');
    const margin = isNum(im) ? F0 * mult * n * im : null;
    let prev = F0, cum = 0;
    const days = settle.map((p, i) => { const d = side * (p - prev) * mult * n; cum += d; prev = p; return { day: i + 1, price: p, pnl: d, cum, balance: margin != null ? margin + cum : null }; });
    const steps = ['Giá trị danh nghĩa = ' + fmt(F0) + ' × ' + fmt(mult, 0) + ' × ' + fmt(n, 0) + ' = ' + fmt(F0 * mult * n, 0) + ' đồng']
      .concat(margin != null ? ['Ký quỹ ban đầu = ' + fmt(F0 * mult * n, 0) + ' × ' + pct(im) + ' = ' + fmt(margin, 0) + ' đồng'] : [])
      .concat(days.map((d, i) => 'Ngày ' + d.day + ': ' + (side > 0 ? '' : '−') + '(' + fmt(d.price) + ' − ' + fmt(i ? days[i - 1].price : F0) + ') × ' + fmt(mult, 0) + ' × ' + fmt(n, 0) + ' = ' + fmt(d.pnl, 0) + '; lũy kế ' + fmt(d.cum, 0) + (d.balance != null ? '; số dư ký quỹ ' + fmt(d.balance, 0) : '')));
    if (margin != null) steps.push('Lãi/lỗ trên ký quỹ ban đầu = ' + fmt(cum, 0) + ' / ' + fmt(margin, 0) + ' = ' + pct(cum / margin));
    return result(Object.assign(base, { value: cum, steps, intermediates: { days, notional: F0 * mult * n, margin, roeMargin: margin ? cum / margin : null },
      warnings: ['Đòn bẩy: chỉ ' + (isNum(im) ? pct(im, 0) : 'một phần') + ' giá trị danh nghĩa là ký quỹ, nên chỉ số đi ngược 1% có thể làm mất nhiều lần 1% tiền ký quỹ.', 'Tỷ lệ ký quỹ do VSDC công bố và CTCK có thể yêu cầu cao hơn: kiểm tra mức hiện hành trước khi giao dịch.'] }));
  }

  /* hedgeContracts: N* = β × P / (F × hệ số nhân). */
  function hedgeContracts(P, beta, F, mult = 100000) {
    const base = { name: 'Số hợp đồng tương lai chỉ số để phòng ngừa', unit: 'HĐ', formula: 'N* = β × P / (F × hệ số nhân)', method: 'Phòng ngừa rủi ro hệ thống của danh mục cổ phiếu bằng bán HĐTL chỉ số (short hedge)',
      inputs: [inp('Giá trị danh mục P', P), inp('Beta danh mục so với chỉ số β', beta), inp('Giá HĐTL F', F, 'điểm'), inp('Hệ số nhân', mult, 'tiền/điểm')] };
    if (![P, beta, F, mult].every(isNum)) return fail(base, 'Thiếu dữ liệu.');
    if (!(P > 0 && F > 0 && mult > 0)) return fail(base, 'P, F, hệ số nhân phải > 0.');
    const qf = F * mult, v = beta * P / qf;
    return result(Object.assign(base, { value: v, intermediates: { contractValue: qf, rounded: Math.round(v) },
      steps: ['Giá trị một hợp đồng = ' + fmt(F) + ' × ' + fmt(mult, 0) + ' = ' + fmt(qf, 0), 'N* = ' + fmt(beta, 3) + ' × ' + fmt(P, 0) + ' / ' + fmt(qf, 0) + ' = ' + fmt(v, 4), 'Làm tròn: ' + Math.round(v) + ' hợp đồng'],
      warnings: ['Phòng ngừa chỉ triệt tiêu phần rủi ro đi theo chỉ số (beta); rủi ro riêng của từng cổ phiếu vẫn còn. Beta ước lượng từ quá khứ có thể thay đổi.'] }));
  }

  /* Quyền chọn: một vị thế { type:'call'|'put', pos:'long'|'short', K, premium, qty } */
  const legPayoff = (l, ST) => { const iv = l.type === 'put' ? Math.max(l.K - ST, 0) : Math.max(ST - l.K, 0); const s = l.pos === 'short' ? -1 : 1; return s * (iv - (l.premium || 0)) * (l.qty || 1); };
  const legName = (l) => (l.pos === 'short' ? 'Bán ' : 'Mua ') + (l.type === 'put' ? 'quyền chọn bán' : 'quyền chọn mua') + ' K = ' + fmt(l.K) + ', phí ' + fmt(l.premium || 0) + (l.qty && l.qty !== 1 ? ' × ' + l.qty : '');
  function optionStrategy(legs, ST, stock) {
    legs = legs || [];
    const base = { name: 'Lãi/lỗ chiến lược quyền chọn khi đáo hạn', unit: '', formula: 'Mua call: max(S_T − K, 0) − c; mua put: max(K − S_T, 0) − p; vị thế bán đổi dấu', method: 'Quyền chọn kiểu châu Âu, tính tại ngày đáo hạn, bỏ qua giá trị thời gian của phí',
      inputs: [].concat.apply([], legs.map((l, i) => { const nm = 'Vị thế ' + (i + 1) + ': ' + (l.pos === 'short' ? 'bán ' : 'mua ') + (l.type === 'put' ? 'quyền chọn bán' : 'quyền chọn mua'); return [inp(nm + ' – giá thực hiện K', l.K), inp(nm + ' – phí', l.premium || 0, l.qty && l.qty !== 1 ? '× ' + l.qty : '')]; })).concat(stock ? [inp('Cổ phiếu nắm giữ (giá mua)', stock.price, '× ' + (stock.qty || 1))] : []).concat([inp('Giá tài sản cơ sở khi đáo hạn S_T', ST)]) };
    if (!isNum(ST) || (!legs.length && !stock) || legs.some((l) => !isNum(l.K) || !(l.type === 'call' || l.type === 'put'))) return fail(base, 'Thiếu dữ liệu vị thế hoặc giá đáo hạn.');
    const parts = legs.map((l) => legPayoff(l, ST)), sp = stock ? (ST - stock.price) * (stock.qty || 1) : 0, v = parts.reduce((a, b) => a + b, 0) + sp;
    // Điểm hòa vốn: quét lưới giá
    const Ks = legs.map((l) => l.K).concat(stock ? [stock.price] : []), hi = Math.max.apply(null, Ks) * 2.5, total = (s) => legs.reduce((a, l) => a + legPayoff(l, s), 0) + (stock ? (s - stock.price) * (stock.qty || 1) : 0);
    const be = []; let prevS = 0, prevV = total(0);
    for (let i = 1; i <= 5000; i++) { const s = hi * i / 5000, val = total(s); if ((prevV < 0 && val >= 0) || (prevV > 0 && val <= 0)) { const x = prevS + (s - prevS) * (0 - prevV) / (val - prevV); if (!be.some((b) => Math.abs(b - x) < hi / 2000)) be.push(x); } prevS = s; prevV = val; }
    return result(Object.assign(base, { value: v, intermediates: { legs: parts, stock: sp, breakEven: be },
      steps: legs.map((l, i) => legName(l) + ': ' + fmt(parts[i])).concat(stock ? ['Cổ phiếu: (' + fmt(ST) + ' − ' + fmt(stock.price) + ') × ' + (stock.qty || 1) + ' = ' + fmt(sp)] : []).concat(['Tổng lãi/lỗ tại S_T = ' + fmt(ST) + ': ' + fmt(v), 'Điểm hòa vốn: ' + (be.length ? be.map((b) => fmt(b)).join('; ') : 'không có trong vùng giá quét')]) }));
  }
  /* putCallParity (châu Âu, không cổ tức): c + K·e^(−rT) = p + S₀. Cho c → p hoặc cho p → c. */
  function putCallParity(o) {
    o = o || {};
    const S = o.S, K = o.K, r = o.r, T = o.T, hasC = isNum(o.call), hasP = isNum(o.put);
    const base = { name: hasC ? 'Giá quyền chọn bán theo ngang giá' : 'Giá quyền chọn mua theo ngang giá', unit: '', formula: 'c + K × e^(−rT) = p + S₀', method: 'Quyền chọn kiểu châu Âu cùng K, cùng T, tài sản không trả cổ tức',
      inputs: [inp('Giá tài sản S₀', S), inp('Giá thực hiện K', K), inp('Lãi suất phi rủi ro r (kép liên tục)', r), inp('Thời gian T', T, 'năm')].concat(hasC ? [inp('Giá quyền chọn mua c', o.call)] : hasP ? [inp('Giá quyền chọn bán p', o.put)] : []) };
    if (![S, K, r, T].every(isNum) || (!hasC && !hasP)) return fail(base, 'Thiếu dữ liệu.');
    const pvK = K * Math.exp(-r * T), v = hasC ? o.call + pvK - S : o.put + S - pvK;
    return result(Object.assign(base, { value: v, intermediates: { pvK },
      steps: ['K × e^(−rT) = ' + fmt(K) + ' × e^(−' + fmt(r * T, 6) + ') = ' + fmt(pvK, 4), hasC ? 'p = c + K·e^(−rT) − S₀ = ' + fmt(o.call) + ' + ' + fmt(pvK, 4) + ' − ' + fmt(S) + ' = ' + fmt(v, 4) : 'c = p + S₀ − K·e^(−rT) = ' + fmt(o.put) + ' + ' + fmt(S) + ' − ' + fmt(pvK, 4) + ' = ' + fmt(v, 4)],
      warnings: v < 0 ? ['Kết quả âm: dữ liệu đầu vào vi phạm điều kiện không kinh doanh chênh lệch giá.'] : [] }));
  }
  /* coveredWarrant: chứng quyền mua có bảo đảm, thanh toán bằng tiền.
   * Lãi/lỗ mỗi CW khi đáo hạn = max(S_T − K, 0)/CR − giá mua CW; giá hòa vốn của cổ phiếu = K + giá CW × CR. */
  function coveredWarrant(o) {
    o = o || {};
    const K = o.strike, cr = o.ratio, pcw = o.price, ST = o.settle, n = o.qty || 1;
    const base = { name: 'Lãi/lỗ chứng quyền mua có bảo đảm khi đáo hạn', unit: 'đồng', formula: 'Lãi/lỗ = [max(S_T − K, 0) / CR − Giá CW] × số CW; Giá hòa vốn = K + Giá CW × CR', method: 'Chứng quyền kiểu châu Âu thanh toán bằng tiền; S_T là giá thanh toán (theo quy chế: bình quân giá đóng cửa của chứng khoán cơ sở 5 phiên liền trước ngày đáo hạn)',
      inputs: [inp('Giá thực hiện K', K, 'đồng'), inp('Tỷ lệ chuyển đổi CR (số CW cho 1 cổ phiếu)', cr, ': 1'), inp('Giá mua CW', pcw, 'đồng'), inp('Giá thanh toán S_T', ST, 'đồng'), inp('Số CW', n, 'CW')] };
    if (![K, cr, pcw, ST].every(isNum)) return fail(base, 'Thiếu dữ liệu.');
    if (!(K > 0 && cr > 0 && pcw >= 0 && ST >= 0)) return fail(base, 'K, CR phải > 0.');
    const pay = Math.max(ST - K, 0) / cr, per = pay - pcw, v = per * n, be = K + pcw * cr;
    return result(Object.assign(base, { value: v, intermediates: { payoffPerCW: pay, pnlPerCW: per, breakEven: be, returnPct: pcw > 0 ? per / pcw : null },
      steps: ['Khoản thanh toán mỗi CW = max(' + fmt(ST, 0) + ' − ' + fmt(K, 0) + '; 0) / ' + fmt(cr, 2) + ' = ' + fmt(pay, 2), 'Lãi/lỗ mỗi CW = ' + fmt(pay, 2) + ' − ' + fmt(pcw, 0) + ' = ' + fmt(per, 2) + (pcw > 0 ? ' (' + pct(per / pcw) + ' trên vốn bỏ ra)' : ''), 'Tổng = ' + fmt(per, 2) + ' × ' + fmt(n, 0) + ' = ' + fmt(v, 0), 'Giá hòa vốn của cổ phiếu = ' + fmt(K, 0) + ' + ' + fmt(pcw, 0) + ' × ' + fmt(cr, 2) + ' = ' + fmt(be, 0)],
      assumptions: ['Bỏ qua thuế, phí giao dịch'], warnings: ['Mất tối đa toàn bộ tiền mua chứng quyền nếu S_T ≤ K. Chứng quyền mất dần giá trị thời gian khi gần đáo hạn.'] }));
  }

  E.derivatives = { futuresPrice, futuresMTM, hedgeContracts, optionStrategy, putCallParity, coveredWarrant };
})(typeof window !== 'undefined' ? window : globalThis);
