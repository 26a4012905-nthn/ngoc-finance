/* View: Văn phòng — trang chủ dạng sơ đồ phòng ban (v3.3.0).
 * Mỗi phòng ban gom các module đã có theo đúng công việc của phòng; trạng thái lấy từ dữ liệu thật trong trình duyệt
 * (số doanh nghiệp đã nhập, phiên bản định giá, tiến độ quy trình…). Sơ đồ vẽ bằng SVG isometric (không thư viện ngoài);
 * v3.5.0: một mặt sàn liền, khu làm việc mở có vách kính, người/bàn/cây, vòng vàng = phòng đã có việc thật, nút phóng to/kéo.
 * NFT.depts dùng cho thanh điều hướng "Văn phòng › Phòng …" ở đầu mỗi module (js/app.js).
 */
(function (G) {
  'use strict';
  const NFT = G.NFT, U = NFT.ui, S = NFT.store, E = NFT.engine;
  const esc = U.esc;
  const cur = () => S.company(S.prefs.ticker) || NFT.demo.companies.DMT;
  const kindL = (co) => (co.kind === 'DEMO' ? 'DEMO' : 'dữ liệu nhập');
  const wfDone = (t) => { const w = S.workflow(t); return Object.values(w.steps || {}).filter((x) => x && x.status === 'done').length; };
  const MODE_L = { quick: 'Nhanh', pro: 'Chuyên sâu', learn: 'Học' };

  // [id, tên, tên ngắn trên sơ đồ, nhân sự, màu, vị trí (i, j), nhiệm vụ: [nhãn, route, sub, mô tả], trạng thái()]
  const DEPTS = [
    { id: 'intake', name: 'Phòng Tiếp nhận dữ liệu', short: 'Tiếp nhận dữ liệu', role: 'Chuyên viên dữ liệu', color: 'var(--s3)', pos: [0, 0],
      tasks: [['Dán báo cáo tài chính', 'intake', null, 'Copy BCTC từ web/Excel → tự nhận diện, kiểm tra cân đối'], ['Dán lịch sử giá', 'intake', 'price', 'Bảng giá theo ngày → OHLCV'], ['Dán hồ sơ khách hàng', 'intake', 'client', '"Nhãn: giá trị" → phân tích tài chính cá nhân'], ['Nhập tệp CSV', 'sources', null, 'Theo từ điển dữ liệu, có mẫu tải về'], ['Hướng dẫn & từ điển', 'intake', 'guide', 'Cách copy, cách nhận diện từng dòng']],
      status() { const n = Object.keys(S.imported).length, m = Object.keys(S.importedBars).length; return n || m ? n + ' doanh nghiệp đã nhập BCTC · ' + m + ' mã có giá nhập' : 'Chưa có dữ liệu nhập — bắt đầu từ đây'; } },
    { id: 'research', name: 'Phòng Phân tích doanh nghiệp', short: 'Phân tích DN', role: 'Chuyên viên phân tích', color: 'var(--s1)', pos: [1, 0],
      tasks: [['Hồ sơ & tổng quan cổ phiếu', 'research', null, 'BCTC 5 kỳ, chỉ số, rủi ro, nguồn'], ['Phân tích cơ bản', 'research', 'fa', 'Dupont, chất lượng lợi nhuận, dòng tiền'], ['So sánh doanh nghiệp', 'compare', null, 'Đặt các doanh nghiệp cạnh nhau'], ['Lọc cổ phiếu', 'screener', null, 'Bộ lọc theo chỉ tiêu']],
      status() { const co = cur(); return 'Đang theo dõi: ' + co.ticker + ' (' + kindL(co) + ') · ' + co.periods.length + ' kỳ BCTC'; } },
    { id: 'valuation', name: 'Phòng Định giá', short: 'Định giá', role: 'Chuyên viên định giá', color: 'var(--s7)', pos: [2, 0],
      tasks: [['Định giá doanh nghiệp', 'valuation', null, 'DCF (FCFF/FCFE), DDM, bội số'], ['Mô hình 3 báo cáo', 'valuation', 'model', 'Dự phóng KQKD, CĐKT, LCTT'], ['Tổng hợp giá trị nội tại', 'valuation', 'summary', 'Football field, kịch bản']],
      status() { const co = cur(), n = S.valuations(co.ticker).length; return n ? n + ' phiên bản định giá đã lưu cho ' + co.ticker : 'Chưa lưu phiên bản định giá cho ' + co.ticker; } },
    { id: 'report', name: 'Phòng Báo cáo', short: 'Báo cáo', role: 'Biên tập viên báo cáo', color: 'var(--s4)', pos: [3, 0],
      tasks: [['Báo cáo phân tích cổ phiếu', 'report', null, 'Báo cáo nghiên cứu đầy đủ, xuất Word/HTML/Markdown'], ['Báo cáo tư vấn khách hàng', 'wealth', 'report', '12 mục, xuất Word/HTML'], ['Quy trình phân tích 20 bước', 'workflow', null, 'Theo dõi tiến độ, ghi chú từng bước']],
      status() { const co = cur(), n = (NFT.workflowSteps || []).length; return 'Quy trình ' + co.ticker + ': ' + wfDone(co.ticker) + '/' + (n || 'N/A') + ' bước hoàn thành'; } },
    { id: 'market', name: 'Phòng Thị trường', short: 'Thị trường', role: 'Chuyên viên thị trường', color: 'var(--s2)', pos: [0, 1],
      tasks: [['Kinh tế vĩ mô', 'macro', null, 'Dữ liệu cần lấy, dán/đọc tệp, phân tích 10 bước'], ['Nhập số liệu vĩ mô', 'macro', 'input', 'Dán bảng hoặc chọn tệp Excel'], ['Tổng quan thị trường', 'overview', null, 'Chỉ số, độ rộng, biến động'], ['Bản đồ nhiệt', 'overview', 'heat', 'Ngành và cổ phiếu'], ['Phân tích ngành', 'industry', null, 'Porter, PESTEL, chỉ tiêu đặc thù']],
      status() { const n = NFT.macro ? Object.keys(NFT.macro.load().series).length : 0; return S.marketStatus().label + ' · thị trường DEMO · ' + (n ? n + ' chỉ tiêu vĩ mô đã nhập' : 'chưa nhập số liệu vĩ mô'); } },
    { id: 'tech', name: 'Phòng Kỹ thuật & Kiểm định', short: 'Kỹ thuật', role: 'Chuyên viên kỹ thuật', color: 'var(--down)', pos: [1, 1],
      tasks: [['Phân tích kỹ thuật', 'technical', null, 'Nến, MA, RSI, MACD, Bollinger, ATR'], ['Backtesting', 'backtest', null, 'Kiểm định chiến lược trên chuỗi giá']],
      status() { const co = cur(), b = S.getBars(co.ticker); return co.ticker + ': ' + (b ? b.length + ' phiên giá' : 'chưa có chuỗi giá') + ' · ' + S.taNotes(co.ticker).length + ' ghi chú kỹ thuật'; } },
    { id: 'portfolio', name: 'Phòng Danh mục & Rủi ro', short: 'Danh mục & Rủi ro', role: 'Quản lý danh mục', color: 'var(--accent)', pos: [2, 1],
      tasks: [['Danh mục đầu tư', 'portfolio', null, 'Giao dịch, lãi/lỗ, tỷ trọng'], ['Đóng góp hiệu suất', 'portfolio', 'attr', 'Brinson'], ['Phân bổ tài sản tối ưu', 'portfolio', 'opt', 'Markowitz, biên hiệu quả'], ['Quản trị rủi ro', 'portfolio', 'risk', 'VaR, CVaR, drawdown'], ['ETF', 'etf', null, 'Tracking error, phí'], ['Chứng chỉ quỹ', 'funds', null, 'NAV, hiệu suất'], ['Trái phiếu', 'bonds', null, 'Giá, YTM, duration']],
      status() { const l = S.LS.get('pf', null); return (l ? l.length : 1) + ' danh mục' + (l ? '' : ' (mẫu)'); } },
    { id: 'wealth', name: 'Phòng Tư vấn khách hàng', short: 'Tư vấn KH', role: 'Chuyên viên tư vấn tài chính', color: 'var(--up)', pos: [3, 1],
      tasks: [['Hồ sơ & sức khỏe tài chính', 'wealth', null, 'Tài sản ròng, tiết kiệm, nợ'], ['Dòng tiền & quỹ dự phòng', 'wealth', 'cash', 'Dự phóng, kịch bản'], ['Bảo vệ tài chính', 'wealth', 'protect', 'HLV / DIME'], ['Hoạch định mục tiêu', 'wealth', 'goal', 'Tích lũy cần thiết'], ['Kế hoạch hưu trí', 'wealth', 'retire', 'Vốn cần có, Monte Carlo'], ['IPS / Tư vấn đầu tư', 'wealth', 'ips', 'Mức rủi ro, phân bổ'], ['Báo cáo tư vấn', 'wealth', 'report', 'Xuất Word/HTML']],
      status() { const ws = NFT.wealthSession, s = ws ? ws.source() : 'demo'; return s === 'demo' ? 'Đang mở hồ sơ giả lập' : 'Đang mở hồ sơ ' + ws.id() + (s === 'paste' ? ' (dán vào)' : ' (tệp mã hóa)') + ' · chỉ trong phiên'; } },
    { id: 'lobby', name: 'Sảnh — bắt đầu', short: 'Sảnh', role: 'Lễ tân', color: 'var(--muted)', pos: [0, 2], deco: true,
      tasks: [['Hướng dẫn sử dụng', 'guide', null, ''], ['Dán BCTC doanh nghiệp', 'intake', null, ''], ['Dán hồ sơ khách hàng', 'intake', 'client', '']], status() { return 'Bạn đang ở đây'; } },
    { id: 'academy', name: 'Học viện tài chính', short: 'Học viện', role: 'Giảng viên', color: 'var(--s7)', pos: [1, 2],
      tasks: [['Học cấp tốc 8 buổi', 'learn', 'fast', 'Đọc BCTC, phân tích 1 mã'], ['Lộ trình học bài bản', 'learn', null, '4 cấp · ' + (NFT.curriculum ? NFT.curriculum.LESSONS.length : 32) + ' bài · kiểm tra'], ['Bài tập trên BCTC', 'learn', 'ex', 'Tự tính, tự chấm'], ['Từ điển thuật ngữ', 'learn', 'gloss', 'Việt – Anh'], ['Thư viện công thức', 'formulas', null, 'Định nghĩa, ví dụ, nguồn'], ['Công cụ tính toán', 'tools', null, 'TVM, lãi kép, khoản vay…'], ['Quy trình phân tích đầu tư', 'workflow', null, '20 bước có checklist'], ['Hướng dẫn dán dữ liệu', 'intake', 'guide', 'Từ điển nhận diện khoản mục']],
      status() { const lq = (S.LS.get('learn', {}) || {}).quiz || {}, ld = NFT.curriculum ? NFT.curriculum.LESSONS.filter((l) => (lq[l.id] || 0) >= NFT.curriculum.PASS).length : 0; return (NFT.curriculum ? 'Lộ trình học: ' + ld + '/' + NFT.curriculum.LESSONS.length + ' bài đạt · ' : '') + 'Chế độ hiển thị: ' + (MODE_L[S.prefs.mode] || S.prefs.mode) + (S.prefs.mode === 'learn' ? ' — đang hiện giải thích' : ' — bật Học để xem giải thích'); }, learn: true },
    { id: 'admin', name: 'Phòng Hành chính – Hệ thống', short: 'Hành chính', role: 'Quản trị hệ thống', color: 'var(--navy2)', pos: [2, 2],
      tasks: [['Quản lý nguồn dữ liệu', 'sources', null, 'Nguồn, trạng thái, nhập CSV'], ['Nhật ký cập nhật', 'log', null, 'Mọi lần nhập, lưu'], ['Cài đặt cá nhân', 'prefs', null, 'Sao lưu / khôi phục'], ['Trạng thái triển khai', 'status', null, 'Đã làm / chưa làm'], ['Hướng dẫn sử dụng', 'guide', null, 'Bắt đầu nhanh, menu, câu hỏi thường gặp']],
      status() { return S.log.length + ' dòng nhật ký'; } },
    { id: 'cafe', name: 'Góc nghỉ', short: 'Góc nghỉ', role: '', color: 'var(--s4)', pos: [3, 2], deco: true, tasks: [], status() { return ''; } },
  ];
  const WORK = DEPTS.filter((d) => !d.deco);
  /* Phòng ban phụ trách một route (+ tab con) — cho thanh điều hướng đầu trang. */
  function of(route, sub) {
    sub = sub || null;
    return WORK.find((d) => d.tasks.some((t) => t[1] === route && (t[2] || null) === sub)) || WORK.find((d) => d.tasks.some((t) => t[1] === route)) || null;
  }
  NFT.depts = { LIST: WORK, of };

  // ---------- Sơ đồ isometric (v3.5.0: một mặt sàn liền, khu làm việc mở có vách kính) ----------
  // Tọa độ thế giới: x (sang phải-xuống), y (sang trái-xuống), z (lên). Mỗi phòng là ô 6×6 đơn vị; sàn 4×3 ô.
  const U0 = 15, CX = 0.866, OX = 285, OY = 62, ZW = 6, NX = 4, NY = 3;
  const iso = (x, y, z) => [OX + (x - y) * CX * U0, OY + (x + y) * 0.5 * U0 - (z || 0) * U0];
  const P = (p) => p[0].toFixed(1) + ',' + p[1].toFixed(1);
  const poly = (pts, cls, st) => '<polygon class="' + cls + '"' + (st ? ' style="' + st + '"' : '') + ' points="' + pts.map(P).join(' ') + '"/>';
  /* Khối hộp: mặt trên + mặt trước-trái (y lớn) + mặt trước-phải (x lớn). */
  function box(x, y, z, w, d, h, cls, st) {
    const t = [iso(x, y, z + h), iso(x + w, y, z + h), iso(x + w, y + d, z + h), iso(x, y + d, z + h)];
    return '<g class="' + cls + '"' + (st ? ' style="' + st + '"' : '') + '>' +
      poly([iso(x, y + d, z), iso(x + w, y + d, z), t[2], t[3]], 'fl') + poly([iso(x + w, y, z), iso(x + w, y + d, z), t[2], t[1]], 'fr') + poly(t, 'ft') + '</g>';
  }
  const SHIRT = ['#5b7cfa', '#f08a5d', '#3fb68b', '#e05d8c', '#8a6cf0', '#f2b134', '#3aa7d8'];
  const HAIR = ['#2b2321', '#4a3020', '#1d1d2b', '#6b4226', '#2e2a3a'];
  /* Người ngồi tại (x, y): front = quay mặt về phía người xem. */
  function person(x, y, k, front) {
    const [px, py] = iso(x, y, 0), sh = SHIRT[k % SHIRT.length], hr = HAIR[(k * 3) % HAIR.length];
    return '<g class="iso-p">' + '<ellipse cx="' + px + '" cy="' + (py + 1) + '" rx="7" ry="3.2" class="iso-shadow"/>' +
      '<path d="M' + (px - 7) + ' ' + (py - 2) + ' q0 -15 7 -15 q7 0 7 15 z" fill="' + sh + '"/>' +
      '<circle cx="' + px + '" cy="' + (py - 21) + '" r="5.6" class="iso-skin"/>' +
      (front ? '<path d="M' + (px - 5.8) + ' ' + (py - 21.5) + ' a5.8 5.8 0 0 1 11.6 0 q-5.8 -3 -11.6 0z" fill="' + hr + '"/><circle cx="' + (px - 2) + '" cy="' + (py - 20) + '" r=".9" class="iso-eye"/><circle cx="' + (px + 2) + '" cy="' + (py - 20) + '" r=".9" class="iso-eye"/>'
        : '<path d="M' + (px - 5.9) + ' ' + (py - 20) + ' a5.9 5.9 0 0 1 11.8 0 q0 3 -1.5 4 h-8.8 q-1.5 -1 -1.5 -4z" fill="' + hr + '"/>') + '</g>';
  }
  /* Cụm 2 bàn đối diện: người phía sau quay mặt ra, người phía trước quay lưng. */
  function pair(x, y, k, items) {
    items.push([x + y - 0.6, person(x + 0.9, y - 0.45, k, true)]);
    items.push([x + y + 0.2, box(x, y, 0, 1.8, 0.8, 0.62, 'iso-desk') + box(x + 0.5, y + 0.36, 0.62, 0.8, 0.08, 0.5, 'iso-mon') + box(x + 0.5, y + 0.44, 0.62, 0.8, 0.06, 0.5, 'iso-mon')]);
    items.push([x + y + 0.9, box(x, y + 0.8, 0, 1.8, 0.8, 0.62, 'iso-desk') + box(x + 0.5, y + 1.0, 0.62, 0.8, 0.06, 0.48, 'iso-scr')]);
    items.push([x + y + 2.3, person(x + 0.9, y + 2.05, k + 1, false)]);
  }
  const plant = (x, y, items) => { const [px, py] = iso(x, y, 0); items.push([x + y, box(x - 0.25, y - 0.25, 0, 0.5, 0.5, 0.45, 'iso-pot') + '<circle class="iso-leaf" cx="' + px + '" cy="' + (py - 13) + '" r="7.5"/><circle class="iso-leaf2" cx="' + (px - 3) + '" cy="' + (py - 16) + '" r="4"/>']); };
  const BUSY = {
    intake: () => Object.keys(S.imported).length + Object.keys(S.importedBars).length > 0,
    research: () => cur().kind !== 'DEMO',
    valuation: () => S.valuations(cur().ticker).length > 0,
    report: () => wfDone(cur().ticker) > 0,
    tech: () => S.taNotes(cur().ticker).length > 0,
    portfolio: () => !!S.LS.get('pf', null),
    wealth: () => !!(NFT.wealthSession && NFT.wealthSession.source() !== 'demo'),
    academy: () => S.prefs.mode === 'learn' || Object.keys((S.LS.get('learn', {}) || {}).quiz || {}).length > 0,
    market: () => !!(NFT.macro && Object.keys(NFT.macro.load().series).some((k) => NFT.macro.load().series[k].kind !== 'DEMO')),
    admin: () => S.log.length > 1,
  };
  const busy = (d) => { try { return !!(BUSY[d.id] && BUSY[d.id]()); } catch (e) { return false; } };
  function furniture(d, x0, y0, k) {
    const it = [];
    if (d.id === 'lobby') {
      it.push([x0 + y0 + 3.2, box(x0 + 1.2, y0 + 2.2, 0, 2.6, 0.7, 0.85, 'iso-counter') + box(x0 + 1.2, y0 + 2.9, 0, 0.7, 1.4, 0.85, 'iso-counter')]);
      it.push([x0 + y0 + 2.2, person(x0 + 2.4, y0 + 1.7, k, true)]);
      it.push([x0 + y0 + 8.2, box(x0 + 3.6, y0 + 4.4, 0, 1.6, 0.7, 0.35, 'iso-sofa') + box(x0 + 3.6, y0 + 4.4, 0.35, 1.6, 0.2, 0.4, 'iso-sofa')]);
      plant(x0 + 5.3, y0 + 0.8, it); plant(x0 + 0.8, y0 + 5.3, it);
    } else if (d.id === 'cafe') {
      [[1.6, 1.8], [3.9, 3.6], [1.8, 4.3]].forEach(([a, b], n) => { const [px, py] = iso(x0 + a, y0 + b, 0.62); it.push([x0 + y0 + a + b, '<rect class="iso-leg" x="' + (px - 1.5) + '" y="' + py + '" width="3" height="9"/><ellipse class="iso-tbl" cx="' + px + '" cy="' + py + '" rx="13" ry="6.5"/><circle class="iso-cup" cx="' + (px - 4) + '" cy="' + (py - 1) + '" r="2.2"/>' + (n === 1 ? '' : '<circle class="iso-cup" cx="' + (px + 5) + '" cy="' + (py + 1) + '" r="2.2"/>')]); });
      it.push([x0 + y0 + 1.5, box(x0 + 3.4, y0 + 0.5, 0, 2.2, 0.8, 0.95, 'iso-counter') + box(x0 + 4.6, y0 + 0.6, 0.95, 0.5, 0.4, 0.55, 'iso-mach')]);
      it.push([x0 + y0 + 5.2, person(x0 + 2.4, y0 + 2.8, k, false)]);
      plant(x0 + 5.4, y0 + 5.2, it);
    } else if (d.id === 'wealth') {
      const [px, py] = iso(x0 + 3, y0 + 3, 0.62);
      it.push([x0 + y0 + 4.6, person(x0 + 2.0, y0 + 2.1, k, true)]);
      it.push([x0 + y0 + 6, '<rect class="iso-leg" x="' + (px - 2) + '" y="' + py + '" width="4" height="9"/><ellipse class="iso-tbl" cx="' + px + '" cy="' + py + '" rx="24" ry="12"/><rect class="iso-paper" x="' + (px - 7) + '" y="' + (py - 4) + '" width="9" height="5" rx="1"/>']);
      it.push([x0 + y0 + 7.4, person(x0 + 3.9, y0 + 3.9, k + 2, false)]);
      it.push([x0 + y0 + 7.9, person(x0 + 2.5, y0 + 4.3, k + 4, false)]);
      plant(x0 + 5.3, y0 + 0.8, it);
    } else if (d.id === 'academy') {
      it.push([x0 + y0 + 0.6, box(x0 + 1, y0 + 0.35, 0, 3.6, 0.12, 1.9, 'iso-board')]);
      [[1.2, 2.2], [3.0, 2.2], [1.2, 3.9], [3.0, 3.9]].forEach(([a, b], n) => { it.push([x0 + y0 + a + b, box(x0 + a, y0 + b, 0, 1.3, 0.6, 0.55, 'iso-desk')]); it.push([x0 + y0 + a + b + 1.4, person(x0 + a + 0.65, y0 + b + 1.0, k + n, false)]); });
      plant(x0 + 5.4, y0 + 5.2, it);
    } else {
      pair(x0 + 1.0, y0 + 1.4, k, it);
      if (d.tasks.length >= 4) pair(x0 + 3.4, y0 + 2.6, k + 2, it);
      if (d.id === 'admin') it.push([x0 + y0 + 1.2, box(x0 + 4.4, y0 + 0.4, 0, 0.9, 0.7, 2.0, 'iso-rack')]);
      if (d.id === 'market' || d.id === 'valuation' || d.id === 'report') it.push([x0 + y0 + 1.0, box(x0 + 3.6, y0 + 0.4, 0, 1.6, 0.25, 0.9, 'iso-cab')]);
      plant(x0 + 5.4, y0 + 5.3, it);
      if (d.tasks.length < 4) plant(x0 + 4.6, y0 + 3.2, it);
    }
    return it;
  }
  function zone(d, k) {
    const [i, j] = d.pos, x0 = i * ZW, y0 = j * ZW, m = 0.12;
    let s = '<g class="iso-room' + (d.deco ? ' deco' : '') + '" style="--dc:' + d.color + '" data-dept="' + d.id + '"' + (d.tasks.length ? ' tabindex="0" role="button" aria-label="' + esc(d.name + (d.role ? ' — ' + d.role : '')) + '"' : ' aria-hidden="true"') + '>';
    s += poly([iso(x0 + m, y0 + m, 0), iso(x0 + ZW - m, y0 + m, 0), iso(x0 + ZW - m, y0 + ZW - m, 0), iso(x0 + m, y0 + ZW - m, 0)], 'iso-floor');
    if (!d.deco && busy(d)) { const [px, py] = iso(x0 + 3, y0 + 3, 0); s += '<ellipse class="iso-busy" cx="' + px + '" cy="' + py + '" rx="' + (2.3 * U0) + '" ry="' + (1.15 * U0) + '"/>'; }
    // vách kính phía sau (cạnh y = y0) có biển tên; vách cạnh x = x0 thấp hơn, chừa lối đi
    const g = 1.25, gw = (a, b, c, e, h) => poly([iso(a, b, 0), iso(c, e, 0), iso(c, e, h), iso(a, b, h)], 'iso-glass');
    if (j > 0) s += gw(x0 + 0.5, y0, x0 + ZW - 0.5, y0, g);
    if (i > 0) s += gw(x0, y0 + 0.5, x0, y0 + 2.4, g) + gw(x0, y0 + 3.6, x0, y0 + ZW - 0.5, g);
    // biển tên trên tường ngoài: tường sau (phòng hàng đầu) hoặc tường trái (phòng cột đầu)
    const name = d.short.toUpperCase(), tw = Math.min(ZW - 0.6, 0.47 * name.length + 0.7), zt = 2.25, fs = Math.min(8.2, 8.2 * (tw - 0.7) / (0.47 * name.length)).toFixed(1);
    if (j === 0) {
      const sx = x0 + (ZW - tw) / 2;
      s += poly([iso(sx, 0.02, zt - 0.6), iso(sx + tw, 0.02, zt - 0.6), iso(sx + tw, 0.02, zt), iso(sx, 0.02, zt)], 'iso-plate');
      const [tx, ty] = iso(sx + 0.35, 0.02, zt - 0.43);
      s += '<text class="iso-pt" style="font-size:' + fs + 'px" transform="matrix(' + CX + ' 0.5 0 1 ' + tx.toFixed(1) + ' ' + ty.toFixed(1) + ')">' + esc(name) + '</text>';
    } else if (i === 0) {
      const sy = y0 + (ZW - tw) / 2;
      s += poly([iso(0.02, sy, zt - 0.6), iso(0.02, sy + tw, zt - 0.6), iso(0.02, sy + tw, zt), iso(0.02, sy, zt)], 'iso-plate');
      const [tx, ty] = iso(0.02, sy + tw - 0.35, zt - 0.43);
      s += '<text class="iso-pt" style="font-size:' + fs + 'px" transform="matrix(' + CX + ' -0.5 0 1 ' + tx.toFixed(1) + ' ' + ty.toFixed(1) + ')">' + esc(name) + '</text>';
    }
    s += furniture(d, x0, y0, k).sort((a, b) => a[0] - b[0]).map((x) => x[1]).join('');
    return s + '</g>';
  }
  function tag(d) {
    const [cx, cy] = iso(d.pos[0] * ZW + 3, d.pos[1] * ZW + 3, 0), i = WORK.indexOf(d), lw = d.short.length * 6.1 + (d.deco ? 16 : 30), y = cy + 26;
    return '<g class="iso-tag" style="--dc:' + d.color + '" aria-hidden="true"><rect x="' + (cx - lw / 2) + '" y="' + (y - 10) + '" width="' + lw + '" height="19" rx="9.5"/>' + (d.deco ? '' : '<circle cx="' + (cx - lw / 2 + 10) + '" cy="' + (y - 0.5) + '" r="7"/><text class="iso-no" x="' + (cx - lw / 2 + 10) + '" y="' + (y + 3) + '" text-anchor="middle">' + (i + 1) + '</text>') + '<text class="iso-lbl" x="' + (cx + (d.deco ? 0 : 7)) + '" y="' + (y + 3.5) + '" text-anchor="middle">' + esc(d.short) + '</text></g>';
  }
  const VB = [8, -6, 604, 418];
  function map() {
    const W = NX * ZW, D2 = NY * ZW, T = 0.9;
    const order = DEPTS.slice().sort((a, b) => a.pos[0] + a.pos[1] - (b.pos[0] + b.pos[1]) || a.pos[0] - b.pos[0]);
    // mặt sàn chung có độ dày, tường ngoài phía sau có cửa sổ
    let s = '<svg class="iso" viewBox="' + VB.join(' ') + '" preserveAspectRatio="xMidYMid slice" role="group" aria-label="Sơ đồ văn phòng: bấm vào một khu để xem công việc của phòng; kéo để di chuyển, nút + − để phóng to">' +
      '<defs><filter id="isoSh" x="-20%" y="-20%" width="140%" height="160%"><feDropShadow dx="0" dy="14" stdDeviation="14" flood-color="#2a2160" flood-opacity=".18"/></filter></defs><g class="iso-cam">' +
      '<g filter="url(#isoSh)">' + poly([iso(0, D2, 0), iso(W, D2, 0), iso(W, D2, -T), iso(0, D2, -T)], 'iso-slab-l') + poly([iso(W, 0, 0), iso(W, D2, 0), iso(W, D2, -T), iso(W, 0, -T)], 'iso-slab-r') +
      poly([iso(0, 0, 0), iso(W, 0, 0), iso(W, D2, 0), iso(0, D2, 0)], 'iso-slab') + '</g>';
    const WH = 2.4;
    s += poly([iso(0, 0, 0), iso(W, 0, 0), iso(W, 0, WH), iso(0, 0, WH)], 'iso-wall-r') + poly([iso(0, 0, 0), iso(0, D2, 0), iso(0, D2, WH), iso(0, 0, WH)], 'iso-wall-l');
    for (let x = 0.8; x < W - 0.5; x += 2) s += poly([iso(x, 0.01, 0.7), iso(x + 1.3, 0.01, 0.7), iso(x + 1.3, 0.01, 1.5), iso(x, 0.01, 1.5)], 'iso-win');
    for (let y = 0.8; y < D2 - 0.5; y += 2) if (y < 6 || y > 8.7) s += poly([iso(0.01, y, 0.7), iso(0.01, y + 1.3, 0.7), iso(0.01, y + 1.3, 1.5), iso(0.01, y, 1.5)], 'iso-win');
    // màn hình thị trường trên tường trái (khu Thị trường)
    const sc = [iso(0.02, 6.6, 0.55), iso(0.02, 8.6, 0.55), iso(0.02, 8.6, 1.5), iso(0.02, 6.6, 1.5)];
    s += poly(sc, 'iso-tv');
    const ln = [[0, 0.3], [0.2, 0.45], [0.35, 0.4], [0.5, 0.62], [0.65, 0.55], [0.8, 0.78], [1, 0.85]].map(([u, v]) => iso(0.03, 8.45 - u * 1.7, 0.62 + v * 0.8));
    s += '<polyline class="iso-tvl" points="' + ln.map(P).join(' ') + '"/>';
    const flow = ['intake', 'research', 'valuation', 'report'].map((id) => { const d = DEPTS.find((x) => x.id === id); return P(iso(d.pos[0] * ZW + 3, d.pos[1] * ZW + 4.6, 0)); });
    s += order.map((d, n) => zone(d, n * 2)).join('');
    s += '<polyline class="iso-flow" points="' + flow.join(' ') + '"/>' + '<g class="iso-tags">' + order.map(tag).join('') + '</g>';
    return s + '</g></svg>';
  }
  /* Phóng to / thu nhỏ / kéo: đổi viewBox. Kéo ít hơn 5px vẫn tính là bấm. */
  function camera(wrap) {
    const svg = wrap.querySelector('svg.iso');
    let vb = VB.slice(), drag = null;
    const apply = () => svg.setAttribute('viewBox', vb.map((v) => v.toFixed(1)).join(' '));
    const zoom = (f) => { const cx = vb[0] + vb[2] / 2, cy = vb[1] + vb[3] / 2, w = Math.max(VB[2] * 0.35, Math.min(VB[2] * 1.4, vb[2] * f)), h = w * VB[3] / VB[2]; vb = [cx - w / 2, cy - h / 2, w, h]; apply(); };
    svg.addEventListener('pointerdown', (e) => { if (e.button) return; drag = { x: e.clientX, y: e.clientY, vb: vb.slice(), moved: false, id: e.pointerId }; });
    svg.addEventListener('pointermove', (e) => {
      if (!drag) return;
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (!drag.moved && Math.hypot(dx, dy) < 5) return;
      if (!drag.moved) { drag.moved = true; try { svg.setPointerCapture(drag.id); } catch (err) { /* bỏ qua */ } svg.classList.add('dragging'); }
      const k = Math.min(vb[2] / svg.clientWidth, vb[3] / svg.clientHeight); vb = [drag.vb[0] - dx * k, drag.vb[1] - dy * k, vb[2], vb[3]]; apply();
    });
    const end = () => { if (drag && drag.moved) { svg.classList.add('justdragged'); setTimeout(() => svg.classList.remove('justdragged'), 0); } drag = null; svg.classList.remove('dragging'); };
    svg.addEventListener('pointerup', end); svg.addEventListener('pointercancel', end);
    svg.addEventListener('click', (e) => { if (svg.classList.contains('justdragged')) e.stopPropagation(); }, true);
    wrap.querySelectorAll('[data-cam]').forEach((b) => b.addEventListener('click', () => {
      const c = b.dataset.cam;
      if (c === 'in') zoom(0.8); else if (c === 'out') zoom(1.25); else if (c === 'fit') { vb = VB.slice(); apply(); }
      else if (c === 'tags') { const off = svg.classList.toggle('notags'); b.setAttribute('aria-pressed', String(!off)); }
    }));
  }

  // ---------- Bảng công việc ----------
  function board(d) {
    const i = WORK.indexOf(d);
    return '<div class="board" style="--dc:' + d.color + '"><div class="board-h"><span class="ava">' + (i >= 0 ? i + 1 : '★') + '</span><div><b>' + esc(d.name) + '</b><small>' + (d.role ? 'Nhân sự: ' + esc(d.role) + ' (bạn)' : '') + '</small></div></div>' +
      (d.status() ? '<p class="board-s">' + esc(d.status()) + '</p>' : '') +
      '<div class="tasks">' + d.tasks.map(([l, r, sub, desc]) => '<button class="task" data-go="' + r + '"' + (sub ? ' data-sub="' + sub + '"' : '') + '><span><b>' + esc(l) + '</b>' + (desc ? '<small>' + esc(desc) + '</small>' : '') + '</span><i aria-hidden="true">→</i></button>').join('') + '</div>' +
      (d.learn ? '<div class="btns"><button class="btn" id="ofLearn">' + (S.prefs.mode === 'learn' ? 'Đang ở chế độ Học' : 'Bật chế độ Học') + '</button></div>' : '') + '</div>';
  }
  function pipeline() {
    const co = cur(), t = co.ticker, bars = S.getBars(t), nv = S.valuations(t).length, wd = wfDone(t);
    const st = [
      ['Nhận dữ liệu', 'intake', null, co.periods.length ? 'BCTC ' + co.periods.length + ' kỳ · ' + (bars ? 'giá ' + bars.length + ' phiên' : 'chưa có giá') : 'Chưa có', co.periods.length && bars],
      ['Kiểm chứng', 'research', 'fa', co.kind === 'DEMO' ? 'Dữ liệu DEMO (đã cân đối)' : 'Đối chiếu khi dán · xem chất lượng dữ liệu', co.periods.length > 0],
      ['Phân tích', 'research', null, 'Chỉ số, BCTC, rủi ro', wd >= 8],
      ['Định giá', 'valuation', null, nv ? nv + ' phiên bản đã lưu' : 'Chưa lưu phiên bản', nv > 0],
      ['Báo cáo', 'report', null, 'Quy trình ' + wd + '/' + ((NFT.workflowSteps || []).length || 'N/A') + ' bước', wd >= ((NFT.workflowSteps || []).length || 1)],
    ];
    return '<div class="pipe">' + st.map(([l, r, sub, s, ok], i) => '<button class="pstep' + (ok ? ' ok' : '') + '" data-go="' + r + '"' + (sub ? ' data-sub="' + sub + '"' : '') + '><span class="pn">' + (ok ? '✓' : i + 1) + '</span><b>' + esc(l) + '</b><small>' + esc(s) + '</small></button>').join('<i class="parr" aria-hidden="true">›</i>') + '</div>';
  }

  /* Thẻ số liệu đầu trang: đếm từ dữ liệu thật trong trình duyệt. */
  function stats() {
    const co = cur(), tickers = Object.keys(S.companies()), nVal = tickers.reduce((a, t) => a + S.valuations(t).length, 0), nImp = Object.keys(S.imported).length, nSteps = (NFT.workflowSteps || []).length;
    const c = [[WORK.length, 'phòng ban', ''], [nImp, 'doanh nghiệp đã nhập', nImp ? '' : 'z'], [nVal, 'phiên bản định giá', nVal ? '' : 'z'], [wfDone(co.ticker) + '/' + (nSteps || 'N/A'), 'bước quy trình ' + co.ticker, ''], [S.log.length, 'dòng nhật ký', '']];
    return '<div class="ostats">' + c.map(([v, l, z]) => '<div class="ostat' + (z ? ' zero' : '') + '"><b>' + esc(String(v)) + '</b><span>' + esc(l) + '</span></div>').join('') + '</div>';
  }

  // Lời chào lần đầu (v3.14.0): ẩn bằng nút, nhớ trong prefs.welcomed; hiện lại ở Cài đặt cá nhân
  function welcome() {
    if (S.prefs.welcomed) return '';
    const step = (n, t, d, go, sub, lab) => '<li><span class="wn">' + n + '</span><div><b>' + esc(t) + '</b><small>' + esc(d) + '</small></div><button class="btn' + (n === 1 ? ' pri' : '') + '" data-go="' + go + '"' + (sub ? ' data-sub="' + sub + '"' : '') + '>' + esc(lab) + '</button></li>';
    return '<section class="card welcome" id="welcome" aria-label="Lời chào"><button class="wx" data-wx="1" aria-label="Ẩn lời chào" title="Ẩn lời chào">×</button><h3>Chào bạn — bắt đầu ở đây nhé!</h3><p>Lần đầu mở trang? Đi theo 3 bước này. Số liệu đang thấy là <b>dữ liệu mẫu (DEMO)</b>, không phải doanh nghiệp thật.</p><ol class="wsteps">' +
      step(1, 'Đọc Hướng dẫn sử dụng', 'Khoảng 5 phút: trang làm được gì, menu ở đâu, dữ liệu lưu thế nào.', 'guide', null, 'Mở hướng dẫn') +
      step(2, 'Học cấp tốc 8 buổi', 'Đọc BCTC và phân tích cổ phiếu từ con số không, mỗi buổi có bài tập.', 'learn', 'fast', 'Vào lịch học') +
      step(3, 'Dán BCTC thật của một doanh nghiệp', 'Copy bảng từ báo cáo tài chính, trang tự tính tỷ số và giải thích.', 'intake', null, 'Dán dữ liệu') +
      '</ol><p class="tiny"><button class="linkbtn" data-wx="1">Đã hiểu, ẩn lời chào</button> · Muốn xem lại: Cài đặt cá nhân → Lời chào trang chủ. Nút <b>?</b> ở thanh trên luôn mở phần trợ giúp nhanh.</p></section>';
  }
  NFT.views.office = {
    title: 'Văn phòng',
    render(main, ctx) {
      let sel = DEPTS.find((d) => d.id === ctx.sub && !d.deco) || DEPTS[0];
      const co = cur();
      main.innerHTML = '<div class="vh"><div><h1>Văn phòng NGOC</h1><p>Mỗi phòng ban làm một phần việc. Dữ liệu đi theo dòng: <b>Tiếp nhận → Phân tích → Định giá → Báo cáo</b>; khách hàng cá nhân đi qua <b>Phòng Tư vấn</b>. Bấm vào một phòng để xem bảng công việc.</p></div><span class="badge demo">Thị trường: DEMO</span></div>' +
        welcome() + (NFT.backup ? NFT.backup.note() : '') + stats() + '<div class="quick">' + [['intake', null, 'Dán BCTC doanh nghiệp', 'Copy bảng KQKD, CĐKT, LCTT → nhận phân tích đầy đủ', 'var(--s3)'], ['intake', 'price', 'Dán lịch sử giá', 'Bảng giá theo ngày → phân tích kỹ thuật, định giá theo giá', 'var(--s1)'], ['intake', 'client', 'Dán hồ sơ khách hàng', 'Thông tin tài chính cá nhân → báo cáo tư vấn', 'var(--up)']].map(([r, sub, l, d, c]) => '<button class="qbtn" style="--dc:' + c + '" data-go="' + r + '"' + (sub ? ' data-sub="' + sub + '"' : '') + '><b>' + esc(l) + '</b><small>' + esc(d) + '</small></button>').join('') + '</div>' +
        '<section class="card"><h3>Dòng công việc cho mã đang theo dõi: ' + esc(co.ticker) + ' <small>' + esc(co.name) + ' · ' + esc(kindL(co)) + '</small></h3>' + pipeline() + '</section>' +
        '<div class="grid" style="margin-top:12px"><section class="card c8 mapcard"><div class="maph"><h3>Sơ đồ văn phòng</h3><span class="busy-pill"><i></i>' + WORK.filter(busy).length + '/' + WORK.length + ' phòng đang có việc của bạn</span></div><div class="mapwrap">' + map() + '<div class="camctl"><button class="camb" data-cam="out" aria-label="Thu nhỏ">−</button><button class="camb" data-cam="in" aria-label="Phóng to">+</button><button class="camb" data-cam="fit">Toàn cảnh</button><button class="camb" data-cam="tags" aria-pressed="true">Tên</button></div></div><p class="tiny maptip">Bấm vào một khu để xem bảng công việc · kéo để di chuyển · vòng vàng = phòng đã có dữ liệu/việc của bạn.</p></section><section class="card c4" id="ofBoard">' + board(sel) + '</section></div>' +
        '<h2 class="sec-h">Tất cả phòng ban</h2><div class="depts">' + WORK.map((d, i) => '<article class="dept" style="--dc:' + d.color + '"><header><span class="ava">' + (i + 1) + '</span><div><b>' + esc(d.name) + '</b><small>' + esc(d.status()) + '</small></div></header><div class="chips">' + d.tasks.map(([l, r, sub]) => '<button class="chip" data-go="' + r + '"' + (sub ? ' data-sub="' + sub + '"' : '') + '>' + esc(l) + '</button>').join('') + '</div></article>').join('') + '</div>' +
        U.learn('<p>Văn phòng chỉ là cách sắp xếp: mọi phòng dùng chung một Calculation Engine và cùng một kho dữ liệu trong trình duyệt. Thứ tự làm việc chuẩn: dữ liệu gốc → kiểm chứng → phương pháp → công thức → tính toán → phân tích → kết luận.</p>');
      const bindBoard = () => { const b = U.$('#ofLearn'); if (b) b.addEventListener('click', () => { const s = U.$('.seg button[data-mode="learn"]'); if (s) s.click(); U.$('#ofBoard').innerHTML = board(sel); bindBoard(); }); };
      const pick = (id) => { const d = DEPTS.find((x) => x.id === id); if (!d || !d.tasks.length) return; sel = d; NFT.app.sub = d.id === 'intake' ? null : d.id; U.$('#ofBoard').innerHTML = board(d); bindBoard(); U.$$('.iso-room', main).forEach((g) => g.classList.toggle('sel', g.dataset.dept === d.id)); if (G.matchMedia && G.matchMedia('(max-width:1100px)').matches) U.$('#ofBoard').scrollIntoView({ behavior: 'smooth', block: 'start' }); };
      U.$$('.iso-room', main).forEach((g) => {
        g.classList.toggle('sel', g.dataset.dept === sel.id);
        g.addEventListener('click', () => pick(g.dataset.dept));
        g.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(g.dataset.dept); } });
      });
      bindBoard();
      const wx = () => { S.setPref('welcomed', true); const w = U.$('#welcome', main); if (w) w.hidden = true; };
      U.$$('[data-wx]', main).forEach((b) => b.addEventListener('click', wx));
      camera(U.$('.mapwrap', main));
    },
  };
})(typeof window !== 'undefined' ? window : globalThis);
