/* NGOC FINANCE TERMINAL — DEMO Data Adapter
 * TOÀN BỘ dữ liệu trong file này là GIẢ LẬP (DEMO) để thử giao diện và công thức.
 * Mã cổ phiếu, tên doanh nghiệp, quỹ, trái phiếu đều là hư cấu; không đại diện cho bất kỳ tổ chức thật nào.
 * Dữ liệu được sinh tất định (seed cố định) nên mọi lần tải đều giống nhau và có thể kiểm thử.
 */
(function (G) {
  'use strict';
  const NFT = G.NFT, E = NFT.engine;
  const GENERATED = '2025-12-31';
  const SRC = (t, y) => 'DEMO · ' + t + ' · BCTC hợp nhất năm ' + y + ' (giả lập)';

  /* ---------- Báo cáo tài chính giả lập (tỷ đồng) ---------- */
  function buildCompany(ticker, s, k) {
    // s: thông số gốc theo năm; k: hệ số quy mô
    const years = [2021, 2022, 2023, 2024, 2025];
    const periods = [];
    let eq = s.equity0 * k;
    years.forEach((y, i) => {
      const x = (a) => a[i] * k;
      const revenue = x(s.revenue), cogs = revenue * s.cogsR[i], grossProfit = revenue - cogs;
      const sellingExp = revenue * s.sellR, adminExp = revenue * s.adminR;
      const finIncome = x(s.finInc), interestExp = x(s.interest), otherFin = x(s.otherFin), otherNet = x(s.other);
      const finExp = interestExp + otherFin;
      const pbt = grossProfit - sellingExp - adminExp + finIncome - finExp + otherNet;
      const tax = pbt * s.taxR[i], npat = pbt - tax, npatMinority = npat * 0.02, npatParent = npat - npatMinority;
      const dividendsPaid = x(s.div);
      eq = i === 0 ? eq : eq + npatParent - dividendsPaid;
      const c = {
        __period: String(y), __year: y, __src: SRC(ticker, y), __kind: 'DEMO', __consolidated: 'Hợp nhất', __audit: 'Đã kiểm toán (giả lập)', __published: y + 1 + '-03-28',
        revenue, cogs, grossProfit, sellingExp, adminExp, finIncome, finExp, interestExp, otherNet, pbt, tax, npat, npatParent, npatMinority, da: x(s.da),
        stInvest: x(s.stInv), receivables: x(s.ar), inventory: x(s.inv), otherCA: x(s.oca), ppe: x(s.ppe), cip: x(s.cip), ltInvest: x(s.lti), otherNCA: x(s.onca),
        payables: x(s.ap), stDebt: x(s.std), otherCL: x(s.ocl), ltDebt: x(s.ltd), otherNCL: x(s.oncl), minority: x(s.mino), equity: eq, shares: s.shares[i] * k, dividendsPaid,
      };
      c.currentLiab = c.payables + c.stDebt + c.otherCL;
      c.totalLiab = c.currentLiab + c.ltDebt + c.otherNCL;
      const nonCash = c.stInvest + c.receivables + c.inventory + c.otherCA + c.ppe + c.cip + c.ltInvest + c.otherNCA;
      c.totalAssets = c.totalLiab + c.equity + c.minority;
      c.cash = c.totalAssets - nonCash; // cân đối: tiền là khoản cân bằng của mô hình giả lập
      c.currentAssets = c.cash + c.stInvest + c.receivables + c.inventory + c.otherCA;
      if (i > 0) {
        const p = periods[i - 1], d = (key) => c[key] - p[key];
        c.cfo = c.npat + c.da - d('receivables') - d('inventory') - d('otherCA') + d('payables') + d('otherCL');
        c.capex = d('ppe') + d('cip') + c.da;
        c.cfi = -c.capex - d('stInvest') - d('ltInvest') - d('otherNCA');
        c.cff = d('stDebt') + d('ltDebt') + d('otherNCL') - c.dividendsPaid + (d('minority') - c.npatMinority);
      } else { c.cfo = null; c.capex = null; c.cfi = null; c.cff = null; }
      periods.push(c);
    });
    return periods;
  }
  const BASE = {
    equity0: 1480,
    revenue: [5200, 6100, 6800, 7100, 7900], cogsR: [0.865, 0.86, 0.87, 0.862, 0.855], sellR: 0.018, adminR: 0.032,
    finInc: [25, 30, 28, 35, 40], interest: [110, 130, 175, 160, 150], otherFin: [20, 25, 30, 22, 20], other: [10, 5, -8, 12, 6], taxR: [0.18, 0.18, 0.18, 0.18, 0.18],
    da: [160, 180, 205, 225, 240], div: [50, 60, 60, 65, 70],
    stInv: [50, 60, 40, 80, 120], ar: [780, 950, 1150, 1080, 1180], inv: [1050, 1300, 1450, 1380, 1500], oca: [120, 140, 160, 150, 170],
    ppe: [1900, 2100, 2350, 2450, 2550], cip: [150, 200, 180, 220, 300], lti: [120, 120, 150, 150, 160], onca: [90, 100, 110, 115, 120],
    ap: [620, 760, 820, 800, 880], std: [1350, 1600, 1850, 1700, 1650], ocl: [300, 330, 360, 370, 400], ltd: [700, 800, 900, 950, 1000], oncl: [40, 45, 50, 55, 60], mino: [40, 45, 50, 55, 60],
    shares: [113.6, 113.6, 122.6, 122.6, 122.6],
  };
  const variant = (o) => Object.assign({}, BASE, o);
  const COMPANY_SPECS = [
    { ticker: 'DMT', name: 'Công ty CP Dệt May Demo Thành An', k: 1, spec: BASE, price: 26000, sector: 'Dệt may', exch: 'HOSE', founded: 1996, listed: '2007-11-22' },
    { ticker: 'DMA', name: 'Công ty CP May Mặc Demo An Phú', k: 0.62, spec: variant({ cogsR: [0.84, 0.842, 0.85, 0.845, 0.84], interest: [60, 70, 95, 90, 80], std: [900, 1000, 1150, 1050, 1000], ltd: [300, 350, 380, 400, 420], equity0: 2300, div: [80, 90, 90, 95, 100] }), price: 31500, sector: 'Dệt may', exch: 'HOSE', founded: 2001, listed: '2010-06-15' },
    { ticker: 'DMB', name: 'Công ty CP Sợi Dệt Demo Bình Minh', k: 0.45, spec: variant({ revenue: [5600, 6300, 6100, 6600, 7300], cogsR: [0.88, 0.875, 0.895, 0.885, 0.878], interest: [140, 160, 210, 190, 175], equity0: 1400, div: [30, 30, 0, 20, 30] }), price: 14200, sector: 'Dệt may', exch: 'HNX', founded: 2005, listed: '2014-03-03' },
  ];

  /* ---------- Giá giao dịch giả lập ---------- */
  function businessDays(from, to) {
    const out = [];
    let d = E.parseDate(from);
    const end = E.parseDate(to);
    while (d <= end) { const w = d.getUTCDay(); if (w !== 0 && w !== 6) out.push(E.iso(d)); d = new Date(d.getTime() + 86400000); }
    return out;
  }
  const DATES = businessDays('2023-01-02', GENERATED);
  const tick = (p) => (p < 10000 ? 10 : p < 50000 ? 50 : 100);
  const roundTick = (p) => Math.max(tick(p), Math.round(p / tick(p)) * tick(p));
  const R = E.rng(20251231);
  const MKT = DATES.map((_, i) => (i === 0 ? 0 : 0.0002 + 0.0105 * E.randn(R) + (i > 300 && i < 360 ? -0.0025 : 0) + (i > 520 && i < 640 ? 0.0016 : 0)));
  const SECTORS = ['Ngân hàng', 'Chứng khoán', 'Bất động sản', 'Thép', 'Dệt may', 'Công nghệ', 'Bán lẻ', 'Năng lượng'];
  const SECTOR_F = {};
  SECTORS.forEach((s, k) => { const r = E.rng(1000 + k), drift = [0.0002, 0.0005, -0.0003, 0.0001, 0.0003, 0.0007, 0.0002, -0.0001][k]; SECTOR_F[s] = DATES.map((_, i) => (i === 0 ? 0 : drift + 0.006 * E.randn(r))); });
  function makeBars(seed, beta, sector, target, vol0) {
    const r = E.rng(seed), raw = [1];
    for (let i = 1; i < DATES.length; i++) raw.push(raw[i - 1] * (1 + beta * MKT[i] + 0.8 * SECTOR_F[sector][i] + 0.011 * E.randn(r)));
    const scale = target / raw[raw.length - 1];
    let prevC = null;
    return DATES.map((d, i) => {
      const c = roundTick(raw[i] * scale), o = roundTick(prevC === null ? c : prevC * (1 + 0.004 * E.randn(r)));
      const h = roundTick(Math.max(o, c) * (1 + Math.abs(0.009 * E.randn(r)))), l = roundTick(Math.min(o, c) * (1 - Math.abs(0.009 * E.randn(r))));
      const v = Math.round(vol0 * Math.exp(0.45 * E.randn(r)) * (1 + 6 * Math.abs(c / (prevC || c) - 1)) / 100) * 100;
      prevC = c;
      return { d, o, h: Math.max(h, o, c), l: Math.min(l, o, c), c, v };
    });
  }
  const UNIVERSE = [];
  const NAMES = { 'Ngân hàng': ['DNA', 'DNB', 'DNC'], 'Chứng khoán': ['DSA', 'DSB', 'DSC'], 'Bất động sản': ['DRA', 'DRB', 'DRC'], 'Thép': ['DTA', 'DTB', 'DTC'], 'Dệt may': ['DMT', 'DMA', 'DMB'], 'Công nghệ': ['DCA', 'DCB', 'DCC'], 'Bán lẻ': ['DLA', 'DLB', 'DLC'], 'Năng lượng': ['DEA', 'DEB', 'DEC'] };
  let seed = 77;
  SECTORS.forEach((s) => NAMES[s].forEach((t) => {
    seed += 13;
    const co = COMPANY_SPECS.find((x) => x.ticker === t);
    const r = E.rng(seed);
    const target = co ? co.price : roundTick(8000 + r() * 70000), beta = 0.6 + r() * 0.9, sh = co ? null : Math.round(80 + r() * 900);
    UNIVERSE.push({ ticker: t, sector: s, exch: co ? co.exch : r() < 0.7 ? 'HOSE' : r() < 0.6 ? 'HNX' : 'UPCoM', name: co ? co.name : 'Công ty Demo ' + t, shares: co ? null : sh, bars: makeBars(seed, beta, s, target, 400000 + r() * 2500000), betaTrue: beta });
  }));
  // Chỉ số DEMO-INDEX: bình quân gia quyền đều lợi suất của 24 mã, gốc 1.000 điểm
  const INDEX = [{ d: DATES[0], c: 1000 }];
  for (let i = 1; i < DATES.length; i++) { const r = E.mean(UNIVERSE.map((u) => u.bars[i].c / u.bars[i - 1].c - 1)); INDEX.push({ d: DATES[i], c: INDEX[i - 1].c * (1 + r) }); }

  /* ---------- Công ty đầy đủ ---------- */
  const companies = {};
  COMPANY_SPECS.forEach((cs) => {
    const u = UNIVERSE.find((x) => x.ticker === cs.ticker);
    companies[cs.ticker] = {
      ticker: cs.ticker, name: cs.name + ' (DEMO)', exch: cs.exch, sector: cs.sector, founded: cs.founded, listed: cs.listed, kind: 'DEMO',
      periods: buildCompany(cs.ticker, cs.spec, cs.k), bars: u.bars, price: u.bars[u.bars.length - 1].c, priceDate: GENERATED,
      profile: cs.ticker === 'DMT' ? {
        business: 'Sản xuất và gia công hàng may mặc xuất khẩu (áo khoác, quần, đồ thể thao) theo phương thức FOB, CMT và ODM; vận hành 6 nhà máy may và 1 nhà máy giặt — toàn bộ là mô tả giả lập.',
        segments: [['FOB', 0.70], ['CMT', 0.18], ['ODM', 0.08], ['Khác', 0.04]],
        markets: [['Hoa Kỳ', 0.46], ['EU', 0.28], ['Canada', 0.12], ['Nhật Bản', 0.06], ['Khác', 0.08]],
        customers: [['Khách hàng A (thương hiệu thời trang)', 0.27], ['Khách hàng B (đồ thể thao)', 0.19], ['Khách hàng C (bán lẻ)', 0.12], ['Các khách hàng khác', 0.42]],
        shareholders: [['Cổ đông sáng lập (giả lập)', 0.22], ['Quỹ đầu tư nước ngoài X (giả lập)', 0.11], ['Ban lãnh đạo', 0.06], ['Cổ đông khác', 0.61]],
        valueChain: [['Thượng nguồn', 'Bông, xơ, sợi, vải — phần lớn nhập khẩu (giả lập)'], ['Trung nguồn', 'Cắt — may — giặt — hoàn thiện; DMT tham gia khâu này'], ['Hạ nguồn', 'Thương hiệu và nhà bán lẻ tại Mỹ, EU']],
        kpi: [['Số chuyền may', 410, 'chuyền'], ['Công suất thiết kế', 52, 'triệu sản phẩm/năm'], ['Tỷ lệ sử dụng công suất', 0.86, '%'], ['Lao động', 17800, 'người']],
        leaders: [['Chủ tịch HĐQT', 'Ông Nguyễn Văn A (giả lập)'], ['Tổng Giám đốc', 'Bà Trần Thị B (giả lập)'], ['Giám đốc Tài chính', 'Ông Lê Văn C (giả lập)']],
        milestones: [['1996', 'Thành lập (giả lập)'], ['2007', 'Niêm yết (giả lập)'], ['2019', 'Mở nhà máy thứ 5 (giả lập)'], ['2023', 'Phát hành cổ phiếu trả cổ tức tỷ lệ ~8% (giả lập)']],
        projects: [['Nhà máy may số 7', 'Đang triển khai', '2026', 'Tăng công suất ~8% (giả lập)'], ['Hệ thống giặt tái sử dụng nước', 'Đã phê duyệt', '2026', 'Giảm chi phí và rủi ro môi trường (giả lập)']],
      } : null,
    };
  });

  /* ---------- BCTC giả lập cho các ngành phi tài chính khác (phục vụ bộ lọc, ngành, so sánh) ----------
   * Ngân hàng và chứng khoán có cấu trúc BCTC khác (thu nhập lãi, cho vay, margin…) — DEMO chưa mô phỏng, chỉ có dữ liệu giá. */
  const SECTOR_P = {
    'Bất động sản': { gm: 0.38, opex: 0.12, g: 0.06, gv: 0.25, ppeF: 0.3, invF: 4.5, arF: 1.2, apF: 1.5, debtF: 2.2, divF: 0.6, pe: 14 },
    'Thép': { gm: 0.11, opex: 0.04, g: 0.03, gv: 0.2, ppeF: 2.2, invF: 1.3, arF: 0.6, apF: 1.2, debtF: 1.6, divF: 0.6, pe: 9 },
    'Công nghệ': { gm: 0.38, opex: 0.2, g: 0.18, gv: 0.06, ppeF: 0.5, invF: 0.3, arF: 1.4, apF: 0.6, debtF: 0.5, divF: 1.2, pe: 20 },
    'Bán lẻ': { gm: 0.22, opex: 0.15, g: 0.12, gv: 0.1, ppeF: 0.6, invF: 1.4, arF: 0.15, apF: 1.4, debtF: 0.9, divF: 0.8, pe: 16 },
    'Năng lượng': { gm: 0.32, opex: 0.05, g: 0.04, gv: 0.08, ppeF: 3.5, invF: 0.3, arF: 1.1, apF: 0.7, debtF: 2.0, divF: 1.5, pe: 11 },
  };
  const FS_SECTORS = Object.keys(SECTOR_P).concat(['Dệt may']);
  UNIVERSE.filter((u) => SECTOR_P[u.sector]).forEach((u, j) => {
    const rr = E.rng(4000 + j * 17), P = SECTOR_P[u.sector], scale = 0.25 + rr() * 1.6;
    const rev = []; let v = 5200 * scale;
    for (let i = 0; i < 5; i++) { if (i > 0) v *= 1 + P.g + P.gv * (rr() * 2 - 1); rev.push(v); }
    const ratio = rev.map((x, i) => x / BASE.revenue[i]), sc = (arr, f) => arr.map((x, i) => x * ratio[i] * f);
    const gm = P.gm * (0.85 + rr() * 0.3);
    const spec = variant({ revenue: rev, cogsR: [0, 1, 2, 3, 4].map(() => 1 - gm * (0.93 + rr() * 0.14)), sellR: P.opex * 0.4, adminR: P.opex * 0.6, finInc: sc(BASE.finInc, 1), interest: sc(BASE.interest, P.debtF), otherFin: sc(BASE.otherFin, P.debtF * 0.5), other: sc(BASE.other, 1), da: sc(BASE.da, P.ppeF), div: sc(BASE.div, P.divF), stInv: sc(BASE.stInv, 1), ar: sc(BASE.ar, P.arF), inv: sc(BASE.inv, P.invF), oca: sc(BASE.oca, 1), ppe: sc(BASE.ppe, P.ppeF), cip: sc(BASE.cip, P.ppeF), lti: sc(BASE.lti, 1), onca: sc(BASE.onca, 1), ap: sc(BASE.ap, P.apF), std: sc(BASE.std, P.debtF), ocl: sc(BASE.ocl, 1), ltd: sc(BASE.ltd, P.debtF), oncl: sc(BASE.oncl, 1), mino: sc(BASE.mino, 1), equity0: 1480 * ratio[0], shares: Array(5).fill(100) });
    let periods = buildCompany(u.ticker, spec, 1);
    for (let it = 0; it < 6; it++) { const need = Math.max(...periods.map((p) => 0.04 * p.totalAssets - p.cash)); if (need <= 0) break; spec.equity0 += need * 1.1; periods = buildCompany(u.ticker, spec, 1); }
    const price = u.bars[u.bars.length - 1].c, last = periods[4], pe = P.pe * (0.75 + rr() * 0.5);
    const sh = last.npatParent > 0 ? (last.npatParent * 1e9) / (price / pe) / 1e6 : (last.equity * 1e9) / price / 1e6;
    spec.shares = [0.92, 0.92, 1, 1, 1].map((x) => +(sh * x).toFixed(2));
    periods = buildCompany(u.ticker, spec, 1);
    companies[u.ticker] = { ticker: u.ticker, name: u.name + ' (DEMO)', exch: u.exch, sector: u.sector, founded: null, listed: null, kind: 'DEMO', periods, bars: u.bars, price, priceDate: GENERATED, profile: null };
  });

  /* ---------- Quỹ giả lập (NAV/CCQ) ---------- */
  function fundNav(seed2, betaF, alphaD, idio, start) {
    const r = E.rng(seed2), out = [start];
    for (let i = 1; i < DATES.length; i++) out.push(out[i - 1] * (1 + alphaD + betaF * (INDEX[i].c / INDEX[i - 1].c - 1) + idio * E.randn(r)));
    return out;
  }
  const funds = [
    { code: 'DEMO-EQ', name: 'Quỹ Cổ phiếu Tăng trưởng DEMO', type: 'Quỹ mở cổ phiếu', manager: 'Công ty QLQ Demo 1 (giả lập)', fee: 0.019, nav: fundNav(501, 0.92, 0.00012, 0.0028, 10000) },
    { code: 'DEMO-BAL', name: 'Quỹ Cân bằng DEMO', type: 'Quỹ mở cân bằng', manager: 'Công ty QLQ Demo 2 (giả lập)', fee: 0.015, nav: fundNav(502, 0.5, 0.00012, 0.0018, 15000) },
    { code: 'DEMO-BOND', name: 'Quỹ Trái phiếu DEMO', type: 'Quỹ mở trái phiếu', manager: 'Công ty QLQ Demo 1 (giả lập)', fee: 0.009, nav: fundNav(503, 0.03, 0.00024, 0.0006, 12000) },
  ];

  /* ---------- Giai đoạn 3: ETF, danh mục nắm giữ của quỹ, cơ sở dữ liệu trái phiếu, danh mục mẫu (toàn bộ GIẢ LẬP) ---------- */
  const byT = (t) => UNIVERSE.find((u) => u.ticker === t);
  function etf(code, name, tickers, fee, seed2, index) {
    const r = E.rng(seed2), w = 1 / tickers.length, hold = tickers.map((t) => [t, w]);
    const nav = [10000], px = [], spread = [], bars = [];
    let prem = 0;
    for (let i = 0; i < DATES.length; i++) {
      if (i > 0) { const ri = E.mean(tickers.map((t) => byT(t).bars[i].c / byT(t).bars[i - 1].c - 1)); nav.push(nav[i - 1] * (1 + ri - fee / 252 + 0.0004 * E.randn(r))); }
      prem = 0.8 * prem + 0.0018 * E.randn(r);
      const p = roundTick(nav[i] * (1 + prem)), o = i ? bars[i - 1].c : p;
      spread.push(0.001 + Math.min(0.006, Math.abs(0.0025 * E.randn(r))));
      bars.push({ d: DATES[i], o, h: Math.max(o, p) * 1.003, l: Math.min(o, p) * 0.997, c: p, v: Math.round((150000 + 400000 * r()) / 100) * 100 });
      px.push(p);
    }
    return { code, name, type: 'ETF nội địa (giả lập)', index, fee, holdings: hold, nav, bars, spread, kind: 'DEMO' };
  }
  const etfs = [
    etf('DEMOETF24', 'ETF DEMO-INDEX 24', UNIVERSE.map((u) => u.ticker), 0.0065, 701, 'DEMO-INDEX (bình quân đều 24 mã)'),
    etf('DEMOETFTX', 'ETF Dệt may & Bán lẻ DEMO', ['DMT', 'DMA', 'DMB', 'DLA', 'DLB', 'DLC'], 0.0075, 702, 'Chỉ số ngành Dệt may & Bán lẻ DEMO (bình quân đều 6 mã)'),
  ];
  const fundHoldings = {
    'DEMO-EQ': [['DCA', 0.11], ['DMT', 0.1], ['DLC', 0.09], ['DNA', 0.09], ['DEB', 0.08], ['DRB', 0.08], ['DSA', 0.07], ['DTB', 0.07], ['DCB', 0.06], ['DMA', 0.06]],
    'DEMO-BAL': [['DCA', 0.09], ['DNA', 0.08], ['DEB', 0.08], ['DMT', 0.07], ['DLC', 0.07], ['DRB', 0.06]],
    'DEMO-BOND': [],
  };
  etfs.forEach((e) => (fundHoldings[e.code] = e.holdings));
  const bondsDB = [
    { code: 'DEMO-GOV-05', issuer: 'Trái phiếu Chính phủ giả lập', issuerTicker: null, type: 'Chính phủ', face: 100000, coupon: 0.032, freq: 1, issue: '2021-09-15', maturity: '2031-09-15', quote: 99.0, rating: 'Không áp dụng', secured: 'Không áp dụng', rank: 'Nghĩa vụ trực tiếp của Chính phủ (giả lập)', status: 'Thanh toán đúng hạn', investors: 'Mọi nhà đầu tư', size: 10000 },
    { code: 'DEMO-GOV-10', issuer: 'Trái phiếu Chính phủ giả lập', issuerTicker: null, type: 'Chính phủ', face: 100000, coupon: 0.038, freq: 1, issue: '2026-03-20', maturity: '2036-03-20', quote: 101.5, rating: 'Không áp dụng', secured: 'Không áp dụng', rank: 'Nghĩa vụ trực tiếp của Chính phủ (giả lập)', status: 'Thanh toán đúng hạn', investors: 'Mọi nhà đầu tư', size: 15000 },
    { code: 'DEMO-BOND-01', issuer: 'Công ty Demo DRA', issuerTicker: 'DRA', type: 'Doanh nghiệp — lãi cố định', face: 100000, coupon: 0.095, freq: 2, issue: '2024-06-30', maturity: '2029-06-30', quote: 98.2, rating: 'BBB (giả lập)', secured: 'Có — quyền sử dụng đất dự án (giả lập)', rank: 'Ưu tiên, có bảo đảm', status: 'Thanh toán đúng hạn', investors: 'Nhà đầu tư chuyên nghiệp', size: 800 },
    { code: 'DEMO-FRN-01', issuer: 'Công ty Demo DTA', issuerTicker: 'DTA', type: 'Doanh nghiệp — lãi thả nổi', face: 100000, freq: 2, refRate: 0.05, margin: 0.035, currentCoupon: 0.086, issue: '2023-12-20', maturity: '2028-12-20', quote: 100.4, rating: 'BB+ (giả lập)', secured: 'Có — máy móc thiết bị (giả lập)', rank: 'Ưu tiên, có bảo đảm', status: 'Thanh toán đúng hạn', investors: 'Nhà đầu tư chuyên nghiệp', size: 500, refNote: 'Bình quân lãi suất tiết kiệm 12 tháng của 4 ngân hàng (giả định 5,0%)' },
    { code: 'DEMO-CALL-01', issuer: 'Công ty Demo DLC', issuerTicker: 'DLC', type: 'Doanh nghiệp — có quyền mua lại', face: 100000, coupon: 0.10, freq: 2, issue: '2025-11-15', maturity: '2030-11-15', calls: [{ date: '2027-11-15', price: 101 }, { date: '2028-11-15', price: 100.5 }, { date: '2029-11-15', price: 100 }], quote: 103.2, rating: 'BBB+ (giả lập)', secured: 'Không', rank: 'Ưu tiên, không bảo đảm', status: 'Thanh toán đúng hạn', investors: 'Nhà đầu tư chuyên nghiệp', size: 1000 },
    { code: 'DEMO-BANK-01', issuer: 'Ngân hàng Demo DNA', issuerTicker: null, type: 'Ngân hàng — thứ cấp', face: 100000, coupon: 0.072, freq: 1, issue: '2025-08-10', maturity: '2032-08-10', quote: 100.0, rating: 'Chưa xếp hạng', secured: 'Không', rank: 'Thứ cấp (sau chủ nợ ưu tiên)', status: 'Thanh toán đúng hạn', investors: 'Nhà đầu tư chuyên nghiệp', size: 2000 },
    { code: 'DEMO-DEF-01', issuer: 'Công ty Demo DRC', issuerTicker: 'DRC', type: 'Doanh nghiệp — lãi cố định', face: 100000, coupon: 0.11, freq: 2, issue: '2024-05-30', maturity: '2027-05-30', quote: 78.0, rating: 'Chưa xếp hạng', secured: 'Có — cổ phiếu (giả lập)', rank: 'Ưu tiên, có bảo đảm', status: 'Chậm trả lãi kỳ 30/11/2025 (giả lập)', investors: 'Nhà đầu tư chuyên nghiệp', size: 300 },
  ];
  // Danh mục mẫu: giá khớp = giá đóng cửa DEMO của ngày giao dịch
  const pxOn = (t, d) => { const src = byT(t) ? byT(t).bars : (etfs.find((e) => e.code === t) || {}).bars; const b = src.find((x) => x.d >= d); return b ? b.c : null; };
  const navOn = (code, d) => { const f = funds.find((x) => x.code === code), i = DATES.findIndex((x) => x >= d); return Math.round(f.nav[i] * 100) / 100; };
  const T = (date, type, ticker, qty, priceFn) => { const price = priceFn ? priceFn(ticker, date) : null; const val = price * qty; return { date, type, ticker, qty, price, fee: type === 'BUY' || type === 'SELL' ? Math.round(val * 0.0015) : 0, tax: type === 'SELL' ? Math.round(val * 0.001) : 0 }; };
  const samplePortfolio = { id: 'demo', name: 'Danh mục mẫu DEMO', note: 'Giao dịch giả lập để thử chức năng; giá khớp = giá đóng cửa DEMO.', txs: [
    { date: '2024-01-02', type: 'DEPOSIT', amount: 500000000 },
    T('2024-01-03', 'BUY', 'DMT', 3000, pxOn), T('2024-01-03', 'BUY', 'DCA', 2000, pxOn), T('2024-02-01', 'BUY', 'DEMOETF24', 10000, pxOn), T('2024-03-15', 'BUY', 'DTB', 4000, pxOn),
    { date: '2024-06-03', type: 'DIV', ticker: 'DMT', amount: 1500000 },
    T('2024-08-01', 'SELL', 'DTB', 2000, pxOn),
    { date: '2024-09-03', type: 'DEPOSIT', amount: 100000000 },
    T('2024-09-04', 'BUY', 'DEMO-EQ', 5000, navOn), T('2025-02-03', 'BUY', 'DLC', 1500, pxOn),
    { date: '2025-06-02', type: 'DIV', ticker: 'DCA', amount: 1600000 },
    { date: '2025-07-01', type: 'STOCKDIV', ticker: 'DMT', ratio: 0.1 },
    { date: '2025-10-01', type: 'WITHDRAW', amount: 50000000 },
  ] };

  NFT.demo = {
    GENERATED, DATES, SECTORS, FS_SECTORS, UNIVERSE, INDEX, companies, funds, etfs, fundHoldings, bondsDB, samplePortfolio,
    bonds: [
      { code: 'DEMO-BOND-01', issuer: 'Tổ chức phát hành Demo (giả lập)', face: 100000, coupon: 0.095, freq: 2, settle: '2026-12-07', maturity: '2029-06-30', ytm: 0.105, secured: 'Có tài sản bảo đảm (giả lập)' },
      { code: 'DEMO-GOV-05', issuer: 'Trái phiếu Chính phủ giả lập', face: 100000, coupon: 0.032, freq: 1, settle: '2026-12-07', maturity: '2031-09-15', ytm: 0.034, secured: 'Không áp dụng' },
    ],
    client: {
      id: 'KH-DEMO-001', label: 'Hồ sơ ẩn danh giả lập', age: 34, job: 'Nhân viên văn phòng', dependents: 1,
      income: 38, essential: 16, discretionary: 6, debtPayment: 7, emergencyTarget: 6,
      assets: [{ name: 'Tiền gửi thanh toán', v: 60, liquid: true }, { name: 'Tiền gửi có kỳ hạn', v: 180, liquid: true }, { name: 'Chứng chỉ quỹ', v: 120, liquid: false }, { name: 'Cổ phiếu', v: 90, liquid: false }, { name: 'Căn hộ (giá trị ước tính)', v: 2600, liquid: false }],
      liabs: [{ name: 'Vay mua nhà', v: 900 }, { name: 'Thẻ tín dụng', v: 15 }],
    },
  };
})(typeof window !== 'undefined' ? window : globalThis);
