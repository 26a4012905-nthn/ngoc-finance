/* Views: Quản lý nguồn dữ liệu (kèm nhập BCTC), Nhật ký cập nhật, Cài đặt cá nhân, Trạng thái triển khai */
(function (G) {
  'use strict';
  const NFT = G.NFT, U = NFT.ui, E = NFT.engine, S = NFT.store;
  const esc = U.esc;
  const ST = { connected: ['Đã kết nối', 'ok'], planned: ['Chưa kết nối', 'warn'] };

  /* Sao lưu (v3.14.0): tải bản sao lưu ở mọi trang (nút data-backup, xử lý trong js/app.js) và dòng nhắc sau khi nhập dữ liệu.
   * Chỉ ghi thời điểm sao lưu vào prefs; nội dung sao lưu là các khóa nft.* (không có hồ sơ khách hàng). */
  const dump = () => { const o = {}; try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith('nft.') && k !== 'nft.__sync') o[k] = JSON.parse(localStorage.getItem(k)); } } catch (e) {} return o; };
  const when = (iso) => { const d = new Date(iso); return isNaN(d) ? 'không rõ' : d.toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }); };
  NFT.backup = {
    when,
    download() {
      S.markBackup(); // ghi trước để bản sao lưu cũng mang thời điểm này
      const data = { app: 'NGOC FINANCE TERMINAL', format: 1, engine: E.VERSION, exportedAt: new Date().toISOString(), keys: dump() };
      const d = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date());
      U.save('ngoc-finance-backup-' + d + '.json', JSON.stringify(data, null, 2));
      U.toast('Đã tạo bản sao lưu. Hãy cất tệp .json ở nơi an toàn (ổ đĩa, Google Drive…).', 'ok');
    },
    last() { return S.prefs.lastBackup ? when(S.prefs.lastBackup) : 'chưa sao lưu lần nào'; },
    // Dòng nhắc: chỉ hiện khi có dữ liệu nhập/lưu mới hơn lần sao lưu gần nhất
    note() {
      if (!S.backupDue()) return '';
      const cloud = NFT.cloud && NFT.cloud.available && NFT.cloud.available();
      return '<div class="callout bknote" role="status"><b>Nhớ sao lưu dữ liệu.</b> Bạn đã nhập hoặc lưu dữ liệu lúc ' + esc(when(S.prefs.lastImport)) + '; lần sao lưu gần nhất: <b>' + esc(NFT.backup.last()) + '</b>. ' +
        (cloud ? 'Dữ liệu đã được lưu kèm vào tài khoản Claude, nhưng vẫn nên giữ một bản trên máy.' : 'Dữ liệu chỉ nằm trong trình duyệt này — xóa dữ liệu duyệt web hoặc đổi máy là mất.') +
        '<div class="btns"><button class="btn pri" data-backup="1">Tải bản sao lưu (.json)</button><button class="btn" data-go="prefs">Cài đặt sao lưu</button></div></div>';
    },
  };

  NFT.views.sources = {
    title: 'Quản lý nguồn dữ liệu',
    render(main) {
      const tk = NFT.app.importTicker || '';
      NFT.app.importTicker = null;
      main.innerHTML = '<div class="vh"><div><h1>Quản lý nguồn dữ liệu</h1><p>Trạng thái thực tế của từng Data Adapter. Hệ thống không tự tạo endpoint, không vượt paywall hay cơ chế xác thực. Nguồn trả phí chỉ kết nối khi bạn đồng ý.</p></div></div>' +
        '<div class="grid"><section class="card c12"><div class="scroll"><table class="tbl stack"><thead><tr><th>Nguồn / Adapter</th><th>Phạm vi</th><th>Trạng thái</th><th>Ghi chú</th><th>Chi phí</th></tr></thead><tbody>' + NFT.data.SOURCES.map((s) => '<tr><td><b>' + esc(s.name) + '</b></td><td>' + esc(s.scope) + '</td><td><span class="badge ' + ST[s.status][1] + '">' + ST[s.status][0] + '</span></td><td class="tiny">' + esc(s.note) + '</td><td class="tiny">' + esc(s.cost) + '</td></tr>').join('') + '</tbody></table></div></section>' +
        '<section class="card c7"><h3>Nhập báo cáo tài chính (CSV)</h3>' + (tk ? '<div class="callout info">Mã <b>' + esc(tk) + '</b> chưa có dữ liệu. Nhập BCTC từ tài liệu gốc để nghiên cứu.</div>' : '') +
        '<p class="tiny">Định dạng: dòng đầu <code>item,2021,2022,…</code>; mỗi dòng sau là mã khoản mục (xem bảng bên phải) và giá trị theo năm, đơn vị <b>tỷ đồng</b> (số cổ phiếu: triệu cp). Dấu phân cách ";" → số kiểu Việt Nam (1.234,5). Hệ thống kiểm tra khoản mục bắt buộc, thứ tự kỳ và cân đối kế toán.</p>' +
        '<div class="form"><label class="fld"><span>Mã</span><input id="imTk" value="' + esc(tk) + '" placeholder="VD: TNG"></label><label class="fld"><span>Tên doanh nghiệp</span><input id="imName" placeholder="Tên đầy đủ"></label>' + U.field('imPrice', 'Giá thị trường (đồng, tùy chọn)', '') + '<label class="fld"><span>Tệp CSV</span><input type="file" id="imFile" accept=".csv,.txt"></label></div>' +
        '<textarea id="imTxt" class="code" rows="9" placeholder="item,2023,2024,2025&#10;revenue,…"></textarea><div class="btns"><button class="btn pri" id="imBtn">Kiểm tra và nhập</button><button class="btn" id="imTpl">Dán mẫu từ DMT (DEMO) để thử</button></div><div id="imOut"></div></section>' +
        '<section class="card c5"><h3>Từ điển khoản mục <small>* bắt buộc</small></h3><div class="scroll" style="max-height:480px"><table class="tbl"><tbody>' + NFT.data.FS_KEYS.map(([k, l, req]) => '<tr><td><code>' + esc(k) + '</code></td><td>' + esc(l) + (req ? ' *' : '') + '</td></tr>').join('') + '</tbody></table></div></section>' +
        '<section class="card c12"><h3>Hướng dẫn kết nối nguồn dữ liệu thật</h3><ol class="list"><li>Chọn nguồn hợp pháp (API được cấp phép hoặc dữ liệu công khai cho phép thu thập) — đọc điều khoản và chi phí.</li><li>Triển khai backend (FastAPI) để giữ API key trong biến môi trường; không đặt khóa trong trình duyệt. Mẫu biến: <code>.env.example</code>.</li><li>Viết adapter trả dữ liệu theo DATA_DICTIONARY.md (mỗi điểm dữ liệu có nguồn, kỳ, ngày công bố, thời điểm thu thập).</li><li>Đăng ký adapter vào danh sách nguồn; bật Live Data Mode khi đã kiểm chứng.</li></ol><p class="tiny">Chi tiết: DATA_SOURCES.md và ARCHITECTURE.md trong mã nguồn.</p></section></div>';
      U.$('#imFile').addEventListener('change', (e) => { const f = e.target.files[0]; if (f) f.text().then((t) => (U.$('#imTxt').value = t)); });
      U.$('#imTpl').addEventListener('click', () => { U.$('#imTxt').value = NFT.data.templateFinancials(NFT.demo.companies.DMT); if (!U.$('#imTk').value) U.$('#imTk').value = 'TST'; U.$('#imName').value = U.$('#imName').value || 'Bản sao thử nghiệm từ DMT (DEMO)'; });
      U.$('#imBtn').addEventListener('click', () => {
        const t = (U.$('#imTk').value || '').trim().toUpperCase();
        if (!/^[A-Z0-9]{2,10}$/.test(t)) { U.toast('Mã phải gồm 2–10 ký tự chữ/số.', 'bad'); return; }
        if (NFT.demo.companies[t]) { U.toast('Mã trùng mã DEMO — chọn mã khác.', 'bad'); return; }
        const r = NFT.data.importFinancials(U.$('#imTxt').value, t, U.$('#imName').value.trim(), U.val('imPrice'));
        const out = U.$('#imOut');
        if (r.errors && r.errors.length) { out.innerHTML = '<div class="callout"><b>Không nhập được:</b><ul class="warns">' + r.errors.map((x) => '<li>' + esc(x) + '</li>').join('') + '</ul></div>'; S.addLog('Nhập dữ liệu', 'BCTC ' + t + ': thất bại (' + r.errors.length + ' lỗi)', false); return; }
        const bars = S.importedBars[t]; if (bars) { r.company.bars = bars; r.company.price = r.company.price || bars[bars.length - 1].c; r.company.priceDate = bars[bars.length - 1].d; }
        S.saveImported(r.company);
        out.innerHTML = '<div class="callout info">Đã nhập ' + r.company.periods.length + ' kỳ cho ' + esc(t) + '.' + (r.warns.length ? '<ul class="warns">' + r.warns.map((x) => '<li>' + esc(x) + '</li>').join('') + '</ul>' : '') + '</div><div class="btns"><button class="btn pri" id="goRes">Mở nghiên cứu ' + esc(t) + '</button></div>';
        U.$('#goRes').addEventListener('click', () => { NFT.app.setTicker(t); NFT.app.go('research'); });
      });
    },
  };
  NFT.views.log = {
    title: 'Nhật ký cập nhật',
    render(main) {
      main.innerHTML = '<div class="vh"><div><h1>Nhật ký cập nhật</h1><p>Các lần tải dữ liệu, nhập tệp, lưu định giá và tiến độ nghiên cứu (lưu trong trình duyệt, tối đa 150 dòng).</p></div></div><div class="card"><table class="tbl stack"><thead><tr><th>Thời điểm (giờ VN)</th><th>Loại</th><th>Nội dung</th><th>Kết quả</th></tr></thead><tbody>' + S.log.map((l) => '<tr><td>' + esc(l.t) + '</td><td>' + esc(l.kind) + '</td><td>' + esc(l.msg) + '</td><td>' + (l.ok ? '<span class="badge ok">Thành công</span>' : '<span class="badge bad">Thất bại</span>') + '</td></tr>').join('') + '</tbody></table></div>';
    },
  };
  NFT.views.prefs = {
    title: 'Cài đặt cá nhân',
    render(main) {
      main.innerHTML = '<div class="vh"><div><h1>Cài đặt cá nhân</h1><p>Tùy chọn lưu trong trình duyệt này.</p></div></div><div class="grid"><section class="card c6"><h3>Hiển thị</h3><table class="kv"><tr><th>Chế độ hiển thị</th><td>' + esc({ quick: 'Nhanh', pro: 'Chuyên sâu', learn: 'Học' }[S.prefs.mode]) + ' (đổi ở thanh trên)</td></tr><tr><th>Đơn vị tiền</th><td>' + esc(U.unitLabel()) + '</td></tr><tr><th>Giao diện</th><td>' + esc(S.prefs.theme || 'Theo hệ thống') + '</td></tr><tr><th>Múi giờ</th><td>Asia/Ho_Chi_Minh</td></tr><tr><th>Mã đang nghiên cứu</th><td>' + esc(S.prefs.ticker) + '</td></tr></table></section><section class="card c6"><h3>Dữ liệu lưu trong trình duyệt</h3><p>Tiến độ nghiên cứu, phiên bản định giá, phân tích kỹ thuật, danh mục và giao dịch, bộ lọc, ghi chú ngành, BCTC nhập từ CSV và nhật ký. Hồ sơ khách hàng <b>không</b> được lưu.</p><p>Lần sao lưu gần nhất: <b>' + esc(NFT.backup.last()) + '</b>' + (S.backupDue() ? ' <span class="badge warn">có dữ liệu mới chưa sao lưu</span>' : '') + '</p><div class="btns"><button class="btn pri" id="bkAll">Tải bản sao lưu (.json)</button><label class="btn">Khôi phục từ tệp sao lưu<input type="file" id="rsFile" accept=".json,application/json" hidden></label><button class="btn" id="exAll">Sao chép toàn bộ dữ liệu (JSON)</button><button class="btn" id="clrAll">Xóa toàn bộ dữ liệu đã lưu</button></div><p class="tiny">Dữ liệu gắn với địa chỉ trang đang mở: khi chuyển sang chạy ở máy khác hoặc địa chỉ khác (ví dụ localhost), hãy tải bản sao lưu ở đây rồi khôi phục ở nơi mới. Lịch sử giá (OHLCV) và NAV đã nhập cũng nằm trong bản sao lưu (nếu trình duyệt còn đủ dung lượng để lưu chúng). Hồ sơ khách hàng không bao giờ nằm trong bản sao lưu này.</p><div id="clrConf"></div></section><section class="card c6"><h3>Lời chào trang chủ</h3><p>Thẻ "Bắt đầu ở đây" trên trang Văn phòng: ' + (S.prefs.welcomed ? 'đã ẩn.' : 'đang hiện.') + '</p><div class="btns"><button class="btn" id="wcAgain"' + (S.prefs.welcomed ? '' : ' disabled') + '>Hiện lại lời chào</button></div></section></div>';
      U.$('#bkAll').addEventListener('click', () => { NFT.backup.download(); NFT.app.render(); });
      U.$('#wcAgain').addEventListener('click', () => { S.setPref('welcomed', false); U.toast('Lời chào sẽ hiện lại ở trang Văn phòng.', 'ok'); NFT.app.render(); });
      U.$('#rsFile').addEventListener('change', (ev) => { const f = ev.target.files[0]; if (!f) return; f.text().then((txt) => { let data; try { data = JSON.parse(txt); } catch (e) { U.toast('Tệp không phải JSON hợp lệ.', 'bad'); return; } const keys = data && data.app === 'NGOC FINANCE TERMINAL' && data.keys; if (!keys || typeof keys !== 'object') { U.toast('Không phải tệp sao lưu NGOC FINANCE TERMINAL.', 'bad'); return; } const ks = Object.keys(keys).filter((k) => k.startsWith('nft.')); U.$('#clrConf').innerHTML = '<div class="callout">Khôi phục ' + ks.length + ' mục (ghi đè các mục cùng tên đang có; mục khác giữ nguyên). <button class="btn" id="rsYes">Xác nhận khôi phục</button></div>'; U.$('#rsYes').addEventListener('click', () => { let n = 0; try { ks.forEach((k) => { localStorage.setItem(k, JSON.stringify(keys[k])); n++; }); } catch (e) { U.toast('Không ghi được vào trình duyệt (' + e.message + ').', 'bad'); return; } if (NFT.cloud) NFT.cloud.touch(ks); U.toast('Đã khôi phục ' + n + ' mục. Đang tải lại…', 'ok'); setTimeout(() => location.reload(), 800); }); }); });
      U.$('#exAll').addEventListener('click', () => { const o = {}; try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith('nft.')) o[k] = JSON.parse(localStorage.getItem(k)); } } catch (e) {} U.copy(JSON.stringify(o, null, 2)); });
      U.$('#clrAll').addEventListener('click', () => { U.$('#clrConf').innerHTML = '<div class="callout">Thao tác này xóa vĩnh viễn dữ liệu đã lưu trong trình duyệt. <button class="btn" id="clrYes">Xác nhận xóa</button></div>'; U.$('#clrYes').addEventListener('click', () => { try { const ks = []; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.startsWith('nft.')) ks.push(k); } ks.forEach((k) => localStorage.removeItem(k)); } catch (e) {} if (NFT.cloud) NFT.cloud.clearAll(); S.imported = {}; S.log = []; U.toast('Đã xóa dữ liệu đã lưu' + (NFT.cloud && NFT.cloud.available() ? ' (cả trên trình duyệt và tài khoản)' : '') + '.', 'ok'); NFT.app.render(); }); });
    },
  };
  NFT.views.status = {
    title: 'Trạng thái triển khai',
    render(main) {
      const all = NFT.STATUS.flatMap((g) => g[1]), cnt = (s) => all.filter((x) => x[1] === s).length;
      const lab = { done: ['Hoạt động', 'ok'], partial: ['Một phần', 'warn'], todo: ['Chưa triển khai', 'bad'] };
      main.innerHTML = '<div class="vh"><div><h1>Trạng thái triển khai</h1><p>Phiên bản 3.0 (Giai đoạn 1, 2 và 3). Chỉ đánh dấu "Hoạt động" khi có mã nguồn chạy được và đã kiểm tra.</p></div><div class="kpis" style="min-width:340px"><div class="kpi"><span>Hoạt động</span><b class="up">' + cnt('done') + '</b></div><div class="kpi"><span>Một phần</span><b>' + cnt('partial') + '</b></div><div class="kpi"><span>Chưa triển khai</span><b class="down">' + cnt('todo') + '</b></div></div></div>' +
        '<div class="grid">' + NFT.STATUS.map(([g, items]) => '<section class="card c6"><h3>' + esc(g) + '</h3><table class="tbl"><tbody>' + items.map(([t, s, n]) => '<tr><td>' + esc(t) + (n ? '<br><span class="tiny">' + esc(n) + '</span>' : '') + '</td><td class="r"><span class="badge ' + lab[s][1] + '">' + lab[s][0] + '</span></td></tr>').join('') + '</tbody></table></section>').join('') +
        '<section class="card c12"><h3>Kịch bản nghiệm thu MVP</h3><table class="tbl stack"><thead><tr><th>Kịch bản</th><th>Cách kiểm tra trong ứng dụng</th><th>Trạng thái</th></tr></thead><tbody>' + [['1. Nghiên cứu cổ phiếu', 'Tìm "DMT" (hoặc "TNG" → nhập CSV) → hồ sơ, BCTC, phân tích cơ bản, công thức/nguồn từng chỉ số, quy trình 20 bước lưu tiến độ', 'done'], ['2. Định giá', 'Định giá → giả định → FCFF, WACC, DCF, EV, Equity, giá trị/cp; đổi giả định thấy cập nhật; Calculation Trace; lưu phiên bản', 'done'], ['3. Phân tích kỹ thuật', 'Nhập OHLCV/DEMO → nến, MA, RSI, MACD, Bollinger, công thức, đổi tham số, tóm tắt xu hướng, lưu', 'done'], ['4. Trái phiếu', 'Mệnh giá, coupon, kỳ hạn, lợi suất → giá, dòng tiền từng kỳ, YTM, Duration, phép tính', 'done'], ['5. Chứng chỉ quỹ', 'Nhập NAV → hiệu suất, CAGR, MDD, so sánh quỹ/benchmark', 'done'], ['6. Quản trị gia sản', 'Hồ sơ giả lập → tài sản ròng, dòng tiền, mục tiêu, mô phỏng phân bổ', 'done'], ['7. Kiểm chứng dữ liệu', 'Nhấn số liệu → nhãn DEMO/nguồn, kỳ báo cáo, công thức, phép tính trung gian, thời điểm thu thập', 'done']].map(([a, b, s]) => '<tr><td><b>' + esc(a) + '</b></td><td>' + esc(b) + '</td><td><span class="badge ' + lab[s][1] + '">' + lab[s][0] + '</span></td></tr>').join('') + '</tbody></table><p class="tiny">Các kịch bản chạy trên dữ liệu DEMO hoặc dữ liệu bạn nhập; chưa kiểm thử với dữ liệu Live vì chưa có nguồn kết nối.</p></section></div>';
    },
  };
})(typeof window !== 'undefined' ? window : globalThis);
