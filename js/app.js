/* NGOC FINANCE TERMINAL — App shell: điều hướng, tìm kiếm toàn cục, chế độ hiển thị, đơn vị, giao diện */
(function (G) {
  'use strict';
  const NFT = G.NFT, U = NFT.ui, S = NFT.store, E = NFT.engine;
  const esc = U.esc;
  // [nhãn, route hoặc null, giai đoạn nếu chưa triển khai, tab con]
  const NAV = [
    ['Văn phòng', [['Sơ đồ văn phòng', 'office'], ['Hướng dẫn sử dụng', 'guide'], ['Dán BCTC doanh nghiệp', 'intake'], ['Dán lịch sử giá', 'intake', 0, 'price'], ['Dán hồ sơ khách hàng', 'intake', 0, 'client'], ['Dán số liệu vĩ mô', 'macro', 0, 'input'], ['Hướng dẫn dán dữ liệu', 'intake', 0, 'guide']]],
    ['Thị trường', [['Tổng quan thị trường', 'overview'], ['Bản tin đầu tư', null, 5], ['Dòng tiền thị trường', null, 'Live'], ['Bản đồ nhiệt', 'overview', 0, 'heat'], ['Kinh tế vĩ mô', 'macro'], ['Lịch kinh tế', null, 5], ['Phân tích ngành', 'industry']]],
    ['Nghiên cứu đầu tư', [['Phân tích cổ phiếu', 'research'], ['Phân tích cơ bản', 'research', 0, 'fa'], ['Phân tích kỹ thuật', 'technical'], ['Backtesting', 'backtest'], ['Mô hình tài chính 3 BCTC', 'valuation', 0, 'model'], ['Định giá doanh nghiệp', 'valuation'], ['Định giá nội tại cổ phiếu', 'valuation', 0, 'summary'], ['So sánh doanh nghiệp', 'research', 0, 'peers'], ['Báo cáo nghiên cứu', 'report'], ['Bộ lọc cổ phiếu', 'screener'], ['Trái phiếu', 'bonds'], ['Chứng chỉ quỹ', 'funds'], ['ETF', 'etf'], ['So sánh sản phẩm đầu tư', 'compare'], ['Các tài sản đầu tư khác', null, 'Sau']]],
    ['Danh mục & tài sản', [['Danh mục đầu tư', 'portfolio'], ['Phân tích đóng góp hiệu suất', 'portfolio', 0, 'attr'], ['Phân bổ tài sản', 'portfolio', 0, 'opt'], ['Quản trị rủi ro', 'portfolio', 0, 'risk'], ['Hồ sơ khách hàng', 'wealth'], ['Dòng tiền & quỹ dự phòng', 'wealth', 0, 'cash'], ['Hoạch định tài chính', 'wealth', 0, 'goal'], ['Tư vấn đầu tư (IPS)', 'wealth', 0, 'ips'], ['Bảo vệ tài chính', 'wealth', 0, 'protect'], ['Kế hoạch hưu trí', 'wealth', 0, 'retire'], ['Báo cáo tư vấn', 'wealth', 0, 'report']]],
    ['Học & công cụ', [['Trợ lý AI tài chính', null, 5], ['Thư viện báo cáo', null, 5], ['Kiến thức tài chính', 'learn'], ['Học cấp tốc 8 buổi', 'learn', 0, 'fast'], ['Thư viện công thức', 'formulas'], ['Quy trình phân tích đầu tư', 'workflow'], ['Công cụ tính toán', 'tools'], ['Nhật ký đầu tư', null, 5], ['Ghi chú cá nhân', null, 5]]],
    ['Hệ thống', [['Danh sách theo dõi', null, 5], ['Quản lý cảnh báo', null, 5], ['Quản lý nguồn dữ liệu', 'sources'], ['Nhật ký cập nhật', 'log'], ['Cài đặt cá nhân', 'prefs'], ['Quản lý tài khoản và bảo mật', null, 'Backend'], ['Trạng thái triển khai', 'status']]],
  ];
  const App = (NFT.app = { sub: null });
  const ROUTES = ['office', 'intake', 'overview', 'industry', 'macro', 'screener', 'report', 'portfolio', 'backtest', 'etf', 'compare', 'research', 'workflow', 'valuation', 'technical', 'bonds', 'funds', 'wealth', 'tools', 'formulas', 'learn', 'sources', 'log', 'prefs', 'status', 'guide'];

  // Biểu tượng nhóm (SVG nét, theo thứ tự NAV) và nhóm "Sắp có" gom các mục chưa triển khai
  const GICON = [
    '<path d="M3 10.5 12 3l9 7.5V21H3z"/><path d="M9 21v-6h6v6"/>',
    '<path d="M3 3v18h18"/><path d="m7 15 4-4 3 3 5-6"/>',
    '<circle cx="11" cy="11" r="6.5"/><path d="m20 20-4-4"/>',
    '<path d="M12 3a9 9 0 1 0 9 9h-9z"/><path d="M15 3.5A9 9 0 0 1 20.5 9H15z"/>',
    '<path d="M2 8.5 12 4l10 4.5-10 4.5z"/><path d="M6 10.5V15c0 1.7 2.7 3 6 3s6-1.3 6-3v-4.5"/>',
    '<circle cx="12" cy="12" r="3"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1"/>',
  ];
  const SOON_IC = '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>';
  const ico = (d) => '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + d + '</svg>';
  const phTag = (ph) => (typeof ph === 'number' ? 'GĐ ' + ph : String(ph));
  // Nhóm đang mở lưu trong tùy chọn (không phải dữ liệu khách hàng). Chưa có → chỉ mở nhóm chứa trang hiện tại.
  function navOpen() { return Array.isArray(S.prefs.navOpen) ? S.prefs.navOpen : null; }
  function renderNav() {
    const cur = (location.hash || '#office').slice(1), sub = App.sub || null;
    // Mục đang chọn: khớp route + tab con; không có thì khớp route không tab con
    let act = null;
    NAV.forEach(([, items], gi) => items.forEach((it, ii) => { if (!act && it[1] === cur && (it[3] || null) === sub) act = gi + '.' + ii; }));
    if (!act) NAV.forEach(([, items], gi) => items.forEach((it, ii) => { if (!act && it[1] === cur && !it[3]) act = gi + '.' + ii; }));
    const ag = act ? +act.split('.')[0] : -1, open = navOpen();
    const soon = [];
    let html = NAV.map(([g, items], gi) => {
      const live = [];
      items.forEach((it, ii) => { if (it[1]) live.push([it, ii]); else soon.push([g, it]); });
      const isOpen = gi === ag || (open ? open.includes(gi) : false);
      return '<details class="ngrp" data-g="' + gi + '"' + (isOpen ? ' open' : '') + '><summary><i class="gic">' + ico(GICON[gi]) + '</i><span class="gn">' + esc(g) + '</span><i class="chev" aria-hidden="true"></i></summary><div class="gitems">' +
        live.map(([[l, r, , s], ii]) => '<button class="nav-i' + (act === gi + '.' + ii ? ' on" aria-current="page' : '') + '" data-go="' + r + '"' + (s ? ' data-sub="' + s + '"' : '') + '>' + esc(l) + '</button>').join('') + '</div></details>';
    }).join('');
    html += '<details class="ngrp soon" data-g="soon"' + (open && open.includes('soon') ? ' open' : '') + '><summary><i class="gic">' + ico(SOON_IC) + '</i><span class="gn">Sắp có</span><small class="gc">' + soon.length + '</small><i class="chev" aria-hidden="true"></i></summary><div class="gitems">' +
      soon.map(([g, [l, , ph]]) => '<button class="nav-i off" data-ph="' + esc(ph) + '" data-l="' + esc(l) + '" title="' + esc(g) + ' — chưa triển khai, bấm để xem lý do">' + esc(l) + '<small>' + esc(phTag(ph)) + '</small></button>').join('') + '</div></details>';
    U.$('#nav').innerHTML = html;
  }
  function toggleGroup(det) {
    det.open = !det.open;
    const ids = U.$$('#nav details.ngrp').filter((d) => d.open).map((d) => (d.dataset.g === 'soon' ? 'soon' : +d.dataset.g));
    S.setPref('navOpen', ids);
  }
  App.go = function (route, sub) {
    App.sub = sub || null;
    if (('#' + route) === location.hash) render(); else location.hash = route;
    U.$('#side').classList.remove('open');
  };
  function render() {
    let r = (location.hash || '').slice(1);
    if (!ROUTES.includes(r)) r = 'office';
    U.reg = [];
    const main = U.$('#main');
    const v = NFT.views[r];
    try { v.render(main, { co: S.company(S.prefs.ticker) || NFT.demo.companies.DMT, sub: App.sub }); }
    catch (e) { main.innerHTML = '<div class="card"><h3>Lỗi hiển thị module</h3><p>' + esc(e.message) + '</p></div>'; console.error(e); }
    // Thanh "Văn phòng › Phòng …": cho biết module đang mở thuộc phòng ban nào
    const d = r !== 'office' && NFT.depts ? NFT.depts.of(r, App.sub) : null;
    if (d) main.insertAdjacentHTML('afterbegin', '<nav class="crumb" aria-label="Vị trí" style="--dc:' + d.color + '"><button data-go="office">Văn phòng</button><span aria-hidden="true">›</span><button data-go="office" data-sub="' + d.id + '"><i class="cd"></i>' + esc(d.name) + '</button></nav>');
    document.title = (v.title || 'NGOC') + ' — NGOC FINANCE TERMINAL';
    demoBanner();
    renderNav();
    main.focus({ preventScroll: true });
    G.scrollTo(0, 0);
  }
  App.render = render;
  App.setTicker = (t) => { S.setPref('ticker', t.toUpperCase()); };

  // ---- Tìm kiếm toàn cục ----
  const REAL = ['TNG', 'FPT', 'VCB', 'HPG', 'MWG', 'SSI', 'VNM', 'TCB', 'MBB', 'VHM', 'GAS', 'MSN'];
  function searchIndex() {
    const out = [];
    Object.values(S.companies()).forEach((c) => out.push({ k: c.ticker + ' ' + c.name + ' ' + c.sector, t: c.ticker, l: c.ticker + ' — ' + c.name, s: (c.kind === 'DEMO' ? 'DEMO · ' : 'Nhập CSV · ') + c.sector + ' · có BCTC', go: () => { App.setTicker(c.ticker); App.go('research'); } }));
    NFT.demo.UNIVERSE.filter((u) => !S.company(u.ticker)).forEach((u) => out.push({ k: u.ticker + ' ' + u.name + ' ' + u.sector, t: u.ticker, l: u.ticker + ' — ' + u.name, s: 'DEMO · ' + u.sector + ' · chỉ có dữ liệu giá', go: () => { App.taTicker = u.ticker; App.go('technical'); } }));
    NFT.demo.SECTORS.forEach((s) => out.push({ k: 'ngành ' + s, l: 'Ngành: ' + s, s: 'Phân tích ngành (DEMO)', go: () => { App.indSector = s; App.go('industry'); } }));
    NFT.demo.funds.forEach((f) => out.push({ k: f.code + ' ' + f.name + ' quỹ', l: f.code + ' — ' + f.name, s: 'Chứng chỉ quỹ · DEMO', go: () => App.go('funds') }));
    NFT.demo.bondsDB.forEach((b) => out.push({ k: b.code + ' trái phiếu ' + b.issuer + ' ' + b.type, l: b.code + ' — ' + b.issuer, s: 'Trái phiếu · ' + b.type + ' · DEMO', go: () => App.go('bonds', 'db') }));
    NFT.demo.etfs.forEach((e) => out.push({ k: e.code + ' etf ' + e.name, l: e.code + ' — ' + e.name, s: 'ETF · DEMO', go: () => App.go('etf') }));
    return out;
  }
  function doSearch(q) {
    const box = U.$('#qres');
    q = q.trim();
    if (!q) { box.hidden = true; return; }
    const ql = q.toLowerCase();
    const res = searchIndex().filter((x) => x.k.toLowerCase().includes(ql)).slice(0, 10);
    const up = q.toUpperCase();
    if (/^[A-Z0-9]{3}$/.test(up) && !S.company(up) && !NFT.demo.UNIVERSE.some((u) => u.ticker === up)) res.unshift({ l: up + ' — chưa có dữ liệu', s: (REAL.includes(up) ? 'Mã niêm yết thật: ' : '') + 'Live Data chưa kết nối. Nhập BCTC/OHLCV bằng CSV để nghiên cứu mã này.', go: () => { App.importTicker = up; App.go('sources'); } });
    box.innerHTML = res.length ? res.map((x, i) => '<button data-i="' + i + '"><b>' + esc(x.l) + '</b><br><small>' + esc(x.s) + '</small></button>').join('') : '<div style="padding:10px" class="muted">Không tìm thấy. Thử mã 3 ký tự, tên ngành hoặc "quỹ".</div>';
    box.hidden = false;
    box._res = res;
  }

  function applyMode() { document.body.dataset.mode = S.prefs.mode; U.$$('.seg button').forEach((b) => b.classList.toggle('on', b.dataset.mode === S.prefs.mode)); }
  function applyTheme() { if (S.prefs.theme) document.documentElement.dataset.theme = S.prefs.theme; }
  function status() {
    const m = S.marketStatus(), lbl = m.label.replace(/\s*\(theo giờ HOSE\)/, '');
    U.$('#mstatus').innerHTML = '<span class="dot' + (m.open ? ' on' : '') + '"></span><b>' + esc(lbl) + '</b> <span class="muted">' + (m.open ? '· đang mở' : '· đóng') + '</span>';
    const dd = U.$('#demoDate'); if (dd) dd.textContent = E.dmy(NFT.demo.GENERATED);
  }
  // Dải DEMO chung: chỉ hiện khi chưa có BCTC thật nào. Đã dán BCTC → ẩn; số liệu mẫu còn lại vẫn có nhãn DEMO trên từng trang.
  function demoBanner() { const b = U.$('#demoBanner'); if (b) b.hidden = Object.keys(S.imported || {}).length > 0; }
  const HELP = '<p>Thanh trên cùng có 6 phần, áp dụng cho <b>mọi trang</b>:</p><table class="kv">' +
    '<tr><th>Ô tìm kiếm</th><td>Gõ mã cổ phiếu (3 ký tự), tên doanh nghiệp, ngành, quỹ hoặc trái phiếu rồi bấm kết quả. Phím tắt: <b>/</b>.</td></tr>' +
    '<tr><th>Chế độ xem</th><td><b>Nhanh</b>: chỉ chỉ tiêu chính. <b>Chuyên sâu</b>: đủ bảng, tham số, lời giải. <b>Học</b>: thêm hộp giải thích ý nghĩa và lỗi thường gặp. Chuyển chế độ không làm mất dữ liệu.</td></tr>' +
    '<tr><th>Đơn vị tiền</th><td>Cách hiển thị số tiền lớn (Tỷ / Triệu / Nghìn / Đồng). Chỉ đổi cách đọc, không đổi số liệu hay kết quả tính.</td></tr>' +
    '<tr><th>Sàn HOSE</th><td>Phiên giao dịch hiện tại theo giờ Việt Nam: phiên sáng 9:00–11:30, nghỉ trưa, phiên chiều 13:00–14:45, ngoài giờ, cuối tuần. Chỉ là đồng hồ — chưa có giá trực tuyến.</td></tr>' +
    '<tr><th>Lưu dữ liệu</th><td><b>Trên máy này</b>: dữ liệu bạn nhập nằm trong trình duyệt này. <b>Đã lưu vào tài khoản</b>: khi mở bằng link Claude, dữ liệu được lưu thêm vào tài khoản Claude của bạn. Hồ sơ khách hàng không bao giờ được lưu tự động.</td></tr>' +
    '<tr><th>Ba nút bên phải</th><td>Mũi tên vòng: kiểm tra dữ liệu mới (bản DEMO chưa có nguồn mới). Hình nửa tròn: đổi nền sáng/tối. Dấu hỏi: mở bảng giải thích này.</td></tr></table>' +
    '<p><button class="btn pri" data-go="guide">Xem hướng dẫn sử dụng đầy đủ →</button></p><p class="muted">Dải màu vàng bên dưới nhắc bạn đang xem <b>dữ liệu mẫu (DEMO)</b>; nó tự ẩn khi bạn đã dán ít nhất một BCTC thật. Sau đó, số liệu mẫu còn lại (thị trường, ngành, quỹ…) vẫn có nhãn DEMO ngay trên từng trang, còn doanh nghiệp bạn dán ghi nguồn của bạn.</p>';
  document.addEventListener('click', (ev) => {
    const n = ev.target.closest('.n[data-t]');
    if (n) { const o = U.reg[+n.dataset.t]; U.modal(o && (o.name || o.label) ? (o.name || o.label) : 'Truy vết số liệu', U.traceHTML(o)); return; }
    const sm = ev.target.closest('#nav summary');
    if (sm) { ev.preventDefault(); toggleGroup(sm.parentNode); return; }
    const bk = ev.target.closest('[data-backup]');
    if (bk && NFT.backup) { NFT.backup.download(); NFT.app.render(); return; }
    const go = ev.target.closest('[data-go]');
    if (go) { if (go.dataset.lid) NFT.learnOpen = go.dataset.lid; if (go.closest('#modal')) U.closeModal(); App.go(go.dataset.go, go.dataset.sub); return; }
    const off = ev.target.closest('.nav-i.off');
    if (off) { const ph = off.dataset.ph; U.modal(off.dataset.l, '<p><b>Chưa triển khai trong phiên bản này.</b></p><p>' + (/^\d$/.test(ph) ? 'Thuộc Giai đoạn ' + ph + ' theo kế hoạch triển khai.' : ph === 'Sau' ? 'Chưa nằm trong 5 giai đoạn của kế hoạch triển khai hiện tại (vàng, bất động sản, tiền số… cần nguồn dữ liệu và phương pháp riêng).' : ph === 'Live' ? 'Cần nguồn dữ liệu giao dịch thật (khối ngoại, tự doanh) — chưa có adapter Live; không hiển thị số giả lập cho chức năng này để tránh hiểu nhầm.' : 'Cần backend (xác thực, lưu trữ máy chủ) — chưa có trong phiên bản chạy trên trình duyệt.') + '</p><p class="muted">Xem chi tiết tại mục Trạng thái triển khai.</p><div class="btns"><button class="btn" data-go="status">Mở Trạng thái triển khai</button></div>'); return; }
    if (ev.target.closest('.m-close') || ev.target.id === 'modal') U.closeModal();
    const qb = ev.target.closest('#qres button');
    if (qb) { const r = U.$('#qres')._res[+qb.dataset.i]; U.$('#qres').hidden = true; U.$('#q').value = ''; r.go(); return; }
    if (!ev.target.closest('.search')) U.$('#qres').hidden = true;
  });
  document.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape') { U.closeModal(); U.$('#qres').hidden = true; }
    if (ev.key === '/' && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) { ev.preventDefault(); U.$('#q').focus(); }
    if (ev.key === 'Enter' && document.activeElement.id === 'q') { const r = U.$('#qres')._res; if (r && r[0]) { U.$('#qres').hidden = true; U.$('#q').value = ''; r[0].go(); } }
  });
  U.$('#q').addEventListener('input', (e) => doSearch(e.target.value));
  U.$$('.seg button').forEach((b) => b.addEventListener('click', () => { S.setPref('mode', b.dataset.mode); applyMode(); }));
  U.$('#unitSel').value = S.prefs.unit;
  U.$('#unitSel').addEventListener('change', (e) => { S.setPref('unit', e.target.value); render(); });
  U.$('#themeBtn').addEventListener('click', () => {
    const dark = document.documentElement.dataset.theme ? document.documentElement.dataset.theme === 'dark' : G.matchMedia('(prefers-color-scheme: dark)').matches;
    S.setPref('theme', dark ? 'light' : 'dark'); applyTheme();
  });
  U.$('#refreshBtn').addEventListener('click', () => { S.addLog('Cập nhật', 'DEMO Adapter: dữ liệu giả lập tất định — không có bản ghi mới. Live Data chưa kết nối.', true); status(); render(); U.toast('Đã chạy cập nhật: DEMO không có dữ liệu mới; chưa có nguồn Live.'); });
  U.$('#helpBtn').addEventListener('click', () => U.modal('Thanh công cụ dùng để làm gì?', HELP));
  U.$('#menuBtn').addEventListener('click', () => U.$('#side').classList.toggle('open'));
  G.addEventListener('hashchange', render);
  applyMode(); applyTheme(); status(); setInterval(status, 60000);
  if (!S.log.length) S.addLog('Khởi tạo', 'Tải DEMO Adapter: ' + Object.keys(NFT.demo.companies).length + ' doanh nghiệp có BCTC, 24 mã OHLCV (' + NFT.demo.DATES.length + ' phiên), 3 quỹ, 2 trái phiếu.');
  render();
})(typeof window !== 'undefined' ? window : globalThis);
