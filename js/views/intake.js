/* View: Phòng Tiếp nhận dữ liệu — dán BCTC, lịch sử giá, hồ sơ khách hàng (v3.3.0).
 * Đọc bằng NFT.paste (js/data/paste.js); kiểm tra cuối cùng bằng NFT.data.importFinancials / validateOHLCV.
 * v3.5.0: đọc từ tệp (NFT.filein: Excel, CSV, HTML, Word) → tự lọc → lọc thủ công từng hàng/cột → đưa vào ô dán.
 * BCTC và giá được lưu như dữ liệu nhập CSV (localStorage, nhãn nguồn "Dán từ bảng"). Hồ sơ khách hàng chỉ nạp vào phiên
 * (Quản trị gia sản), không lưu trình duyệt, không ghi nhật ký; họ tên/CCCD/điện thoại/email/địa chỉ bị bỏ qua khi đọc.
 */
(function (G) {
  'use strict';
  const NFT = G.NFT, U = NFT.ui, S = NFT.store, E = NFT.engine, P = NFT.paste, F = NFT.filein;
  const esc = U.esc, fmt = E.fmt;
  const SUBS = ['fs', 'price', 'client', 'guide'];
  const st = {
    tab: 'fs',
    fs: { tk: '', name: '', price: '', unit: 'auto', numFmt: 'auto', is: '', bs: '', cf: '', built: null, ov: {}, errors: [], done: null, file: null },
    px: { tk: '', unit: 'auto', adj: false, text: '', res: null, done: null, file: null },
    cl: { text: '', parsed: null, cs: null, done: null, file: null },
  };
  const EX = {
    revenue: 'Doanh thu thuần về bán hàng và cung cấp dịch vụ', cogs: 'Giá vốn hàng bán', sellingExp: 'Chi phí bán hàng', adminExp: 'Chi phí quản lý doanh nghiệp', finIncome: 'Doanh thu hoạt động tài chính', interestExp: 'Trong đó: Chi phí lãi vay', finExp: 'Chi phí tài chính', otherNet: 'Lợi nhuận khác', pbt: 'Tổng lợi nhuận kế toán trước thuế', tax: '(suy ra) LNTT − LNST', npat: 'Lợi nhuận sau thuế thu nhập doanh nghiệp', npatParent: 'Lợi nhuận sau thuế của cổ đông của Công ty mẹ', da: 'Khấu hao TSCĐ (bảng LCTT)',
    cash: 'Tiền và các khoản tương đương tiền', stInvest: 'Đầu tư tài chính ngắn hạn', receivables: 'Phải thu ngắn hạn của khách hàng', inventory: 'Hàng tồn kho', otherCA: '(suy ra) TS ngắn hạn − các khoản trên', currentAssets: 'Tài sản ngắn hạn', ppe: 'Tài sản cố định', cip: 'Tài sản dở dang dài hạn', ltInvest: 'Đầu tư tài chính dài hạn', otherNCA: '(suy ra) TS dài hạn − TSCĐ − dở dang − đầu tư DH', totalAssets: 'Tổng cộng tài sản',
    payables: 'Phải trả người bán ngắn hạn', stDebt: 'Vay và nợ thuê tài chính ngắn hạn', otherCL: '(suy ra) Nợ ngắn hạn − phải trả NB − vay NH', currentLiab: 'Nợ ngắn hạn', ltDebt: 'Vay và nợ thuê tài chính dài hạn', otherNCL: '(suy ra) Nợ dài hạn − vay DH', totalLiab: 'Nợ phải trả', equity: '(suy ra) Vốn chủ sở hữu − Lợi ích CĐ không kiểm soát', minority: 'Lợi ích cổ đông không kiểm soát', shares: '(suy ra) Vốn góp của chủ sở hữu ÷ 10.000 đ',
    cfo: 'Lưu chuyển tiền thuần từ hoạt động kinh doanh', capex: 'Tiền chi để mua sắm, xây dựng TSCĐ…', cfi: 'Lưu chuyển tiền thuần từ hoạt động đầu tư', cff: 'Lưu chuyển tiền thuần từ hoạt động tài chính', dividendsPaid: 'Cổ tức, lợi nhuận đã trả cho chủ sở hữu',
  };
  const SRC_B = { paste: '<span class="badge ok">Dán</span>', derived: '<span class="badge warn">Suy ra</span>', mixed: '<span class="badge warn">Dán + suy ra</span>' };
  const steps = (cur) => '<ol class="isteps">' + ['Copy bảng hoặc chọn tệp', 'Dán vào ô và bấm "Đọc dữ liệu"', 'Kiểm tra, bổ sung khoản mục thiếu', 'Nhập và xem phân tích'].map((s, i) => '<li class="' + (i < cur ? 'done' : i === cur ? 'on' : '') + '"><b>' + (i + 1) + '</b>' + esc(s) + '</li>').join('') + '</ol>';
  const list = (arr, cls) => (arr && arr.length ? '<ul class="list ' + (cls || '') + '">' + arr.map((x) => '<li>' + esc(x) + '</li>').join('') + '</ul>' : '');
  const numIn = (s) => { const t = String(s || '').trim().replace(/\s/g, ''); if (!t) return null; const v = /,/.test(t) ? P.parseNum(t, 'vi') : Number(t); return Number.isFinite(v) ? v : null; };
  function learnMode() { const b = U.$('.seg button[data-mode="learn"]'); if (b) b.click(); }
  function nextActions(t, hasFS) {
    const a = hasFS
      ? [['research', null, 'Phân tích doanh nghiệp', 'Tổng quan, BCTC các kỳ, chỉ số, rủi ro'], ['report', null, 'Báo cáo phân tích đầy đủ', 'Báo cáo nghiên cứu, xuất Word/HTML'], ['valuation', null, 'Định giá', 'DCF, P/E, P/B, EV/EBITDA…'], ['research', 'fa', 'Phân tích cơ bản', 'Dupont, chất lượng lợi nhuận, dòng tiền']]
      : [['technical', null, 'Phân tích kỹ thuật', 'MA, RSI, MACD, Bollinger, hỗ trợ/kháng cự'], ['backtest', null, 'Kiểm định chiến lược', 'Backtest trên chuỗi giá vừa nhập']];
    return '<div class="nexts">' + a.map(([r, sub, l, d]) => '<button class="nx" data-nx="' + r + '"' + (sub ? ' data-nsub="' + sub + '"' : '') + ' data-tk="' + esc(t) + '"><b>' + esc(l) + '</b><small>' + esc(d) + '</small></button>').join('') +
      '<button class="nx learn" data-nx="workflow" data-learn="1" data-tk="' + esc(t) + '"><b>Học từng bước</b><small>Bật chế độ Học, đi theo quy trình phân tích 10 bước</small></button></div>';
  }


  // ---------- Đọc từ tệp (v3.5.0) ----------
  const ACC = { fs: '.xlsx,.xlsm,.xls,.csv,.txt,.tsv,.html,.htm', px: '.xlsx,.xlsm,.xls,.csv,.txt,.tsv,.html,.htm', cl: '.docx,.txt,.csv,.xlsx,.xlsm' };
  const drop = (id, what, multi) => '<div class="drop" id="' + id + 'Drop" tabindex="-1"><div><b>Đọc từ tệp</b><small>' + esc(what) + '</small></div><label class="btn">Chọn tệp<input type="file" id="' + id + 'File" accept="' + ACC[id] + '"' + (multi ? ' multiple' : '') + ' hidden></label><span class="tiny">hoặc kéo thả tệp vào khung này</span></div>';
  function bindDrop(id, onFiles) {
    const box = U.$('#' + id + 'Drop'), inp = U.$('#' + id + 'File');
    if (!box || !inp) return;
    inp.addEventListener('change', () => { if (inp.files.length) onFiles(Array.from(inp.files)); });
    ['dragenter', 'dragover'].forEach((ev) => box.addEventListener(ev, (e) => { e.preventDefault(); box.classList.add('over'); }));
    ['dragleave', 'drop'].forEach((ev) => box.addEventListener(ev, (e) => { e.preventDefault(); box.classList.remove('over'); }));
    box.addEventListener('drop', (e) => { const fl = Array.from((e.dataTransfer && e.dataTransfer.files) || []); if (fl.length) onFiles(fl); });
  }
  async function readAll(files) {
    const sheets = [], warns = [], errs = [], names = [];
    for (const f of files) {
      try { const r = await F.readFile(f); names.push(f.name); r.sheets.forEach((sh) => sheets.push({ name: (files.length > 1 ? f.name + ' › ' : '') + sh.name, rows: sh.rows })); warns.push(...r.warnings); }
      catch (e) { errs.push(f.name + ': ' + e.message); }
    }
    return { sheets, warns, errs, names };
  }
  const PREV = 250;
  /* Khối đọc từ tệp: chọn loại bảng, bỏ tick hàng/cột không cần (lọc thủ công). */
  function blockCard(b) {
    const w = b.colOn.length, kept = b.rowOn.filter(Boolean).length, sc = b.score;
    const head = '<div class="blk-h"><div><b>' + esc(b.sheet) + (b.title ? ' · ' + esc(b.title) : '') + '</b><small>Tự xếp: ' + esc(F.KIND_L[b.kind]) + ' — ' + esc(b.why) + ' · khớp từ điển KQKD ' + sc.is + ' / CĐKT ' + sc.bs + ' / LCTT ' + sc.cf + ' dòng</small></div>' +
      '<label class="fld"><span>Dùng làm</span><select data-bk="' + b.id + '">' + Object.entries(F.KIND_L).map(([k, l]) => '<option value="' + k + '"' + (b.kind === k ? ' selected' : '') + '>' + esc(l) + '</option>').join('') + '</select></label></div>';
    const rows = b.rows.slice(0, PREV);
    const tbl = '<div class="scroll blk-t"><table class="tbl"><thead><tr><th class="ck" title="Giữ hàng">Giữ</th>' + Array.from({ length: w }, (_, j) => '<th class="ck"><label title="Giữ cột ' + (j + 1) + '"><input type="checkbox" data-bc="' + b.id + '" data-j="' + j + '"' + (b.colOn[j] ? ' checked' : '') + '> ' + (j + 1) + '</label></th>').join('') + '</tr></thead><tbody>' +
      rows.map((r, i) => '<tr class="' + (b.rowOn[i] ? '' : 'off') + '"><td class="ck"><input type="checkbox" data-br="' + b.id + '" data-i="' + i + '"' + (b.rowOn[i] ? ' checked' : '') + ' aria-label="Giữ hàng ' + (i + 1) + '"></td>' + Array.from({ length: w }, (_, j) => '<td class="' + (b.colOn[j] ? '' : 'offc') + '">' + esc(String(r[j] == null ? '' : r[j]).slice(0, 60)) + '</td>').join('') + '</tr>').join('') + '</tbody></table></div>' +
      (b.rows.length > PREV ? '<p class="tiny">Hiển thị ' + PREV + '/' + b.rows.length + ' hàng đầu; các hàng sau giữ theo lọc tự động.</p>' : '');
    return '<div class="blk">' + head + '<details' + (b.kind !== 'skip' ? ' open' : '') + '><summary class="tiny">' + kept + '/' + b.rows.length + ' hàng · ' + b.colOn.filter(Boolean).length + '/' + w + ' cột được giữ — bấm để mở/đóng bảng lọc thủ công</summary>' + tbl + '</details></div>';
  }
  function fileCard(f) {
    const ff = f.file;
    if (!ff) return '';
    const kinds = ['is', 'bs', 'cf'].map((k) => [k, ff.blocks.filter((b) => b.kind === k).length]);
    return '<section class="card c12 filecard"><h3>Đã đọc từ tệp: ' + esc(ff.names.join(', ')) + ' <small>tự lọc xong — kiểm tra rồi đưa vào ô dán</small></h3>' +
      (ff.errs.length ? '<ul class="list warns">' + ff.errs.map((e) => '<li>' + esc(e) + '</li>').join('') + '</ul>' : '') + (ff.warns.length ? '<div class="callout">' + ff.warns.map(esc).join('<br>') + '</div>' : '') +
      '<div class="kpis">' + kinds.map(([k, n]) => '<div class="kpi"><span>' + esc(F.KIND_L[k]) + '</span><b class="' + (n === 1 ? 'up' : n ? 'down' : k === 'cf' ? '' : 'down') + '">' + (n === 1 ? 'Đã tìm thấy' : n ? n + ' khối — chọn 1' : 'Chưa thấy') + '</b></div>').join('') + '</div>' +
      '<div class="callout info"><b>Web đã tự lọc:</b> bỏ hàng trống, cột trống, cột "Mã số"/"Thuyết minh"/"STT"; tách khối theo tiêu đề bảng; xếp mỗi khối vào loại bảng có nhiều dòng khớp từ điển nhất. <b>Lọc thủ công:</b> mở từng khối, bỏ tick hàng/cột không cần, đổi ô "Dùng làm" nếu xếp sai. Chỉ cần giữ: cột tên chỉ tiêu, các cột kỳ (năm/quý), hàng tiêu đề kỳ và các dòng chỉ tiêu.</div>' +
      ff.blocks.map(blockCard).join('') +
      '<div class="btns"><button class="btn pri" id="fsUseFile">Đưa vào ô dán và đọc dữ liệu</button><button class="btn" id="fsDropFile">Bỏ tệp</button></div></section>';
  }

  function viewFS() {
    const f = st.fs, b = f.built;
    let h = '<div class="grid"><section class="card c12"><h3>Dán báo cáo tài chính doanh nghiệp <small>mẫu doanh nghiệp phi tài chính (VAS B01, B02, B03)</small></h3>' + steps(f.done ? 4 : b ? 2 : 1) +
      '<div class="form"><label class="fld"><span>Mã doanh nghiệp *</span><input id="fsTk" value="' + esc(f.tk) + '" placeholder="VD: ABC" maxlength="10"></label><label class="fld"><span>Tên doanh nghiệp</span><input id="fsName" value="' + esc(f.name) + '"></label>' +
      '<label class="fld"><span>Giá cổ phiếu hiện tại (đồng, nếu có)</span><input id="fsPrice" inputmode="decimal" value="' + esc(f.price) + '" placeholder="VD: 25000"></label>' +
      '<label class="fld"><span>Đơn vị của bảng</span><select id="fsUnit">' + [['auto', 'Tự nhận diện'], ['dong', 'Đồng'], ['nghin', 'Nghìn đồng'], ['trieu', 'Triệu đồng'], ['ty', 'Tỷ đồng']].map(([k, l]) => '<option value="' + k + '"' + (f.unit === k ? ' selected' : '') + '>' + l + '</option>').join('') + '</select></label>' +
      '<label class="fld"><span>Kiểu số</span><select id="fsFmt">' + [['auto', 'Tự nhận diện'], ['vi', '1.234.567,8 (Việt Nam)'], ['en', '1,234,567.8 (quốc tế)']].map(([k, l]) => '<option value="' + k + '"' + (f.numFmt === k ? ' selected' : '') + '>' + l + '</option>').join('') + '</select></label></div>' +
      drop('fs', 'Excel (.xlsx), CSV, trang web lưu về (.html) hoặc ".xls" xuất từ web. Một tệp nhiều sheet, hoặc chọn 3 tệp cùng lúc. Web tự tìm bảng KQKD / CĐKT / LCTT.', true) +
      '<div class="pastes">' + [['is', 'Kết quả kinh doanh (bắt buộc)', 'Chỉ tiêu | Năm 2023 | Năm 2024 …'], ['bs', 'Cân đối kế toán (bắt buộc)', 'Chỉ tiêu | 31/12/2023 | 31/12/2024 …'], ['cf', 'Lưu chuyển tiền tệ (nên có — để có khấu hao, CFO, CAPEX)', 'Chỉ tiêu | Năm 2023 | Năm 2024 …']].map(([k, l, ph]) => '<label class="fld"><span>' + l + '</span><textarea class="code" rows="9" id="fs_' + k + '" placeholder="' + esc('Dán bảng vào đây, gồm cả hàng tiêu đề kỳ.\n' + ph) + '">' + esc(f[k]) + '</textarea></label>').join('') + '</div>' +
      '<div class="btns"><button class="btn pri" id="fsRead">Đọc dữ liệu</button><button class="btn" id="fsSample">Dán bảng mẫu (DEMO)</button><button class="btn" id="fsClear">Xóa</button></div>' +
      '<p class="tiny">Dữ liệu chỉ được đọc trong trình duyệt của bạn, không gửi đi đâu. Bảng mẫu được dựng từ doanh nghiệp DEMO hư cấu để thử thao tác.</p>' +
      U.learn('<p>Bộ đọc nhận diện tên dòng theo mẫu BCTC Việt Nam (bỏ dấu, bỏ số thứ tự như "I.", "1."), nhận diện cột kỳ (2024, Q1/2024, Quý 1/2024, 31/12/2024), đơn vị và kiểu số. Khoản mục không có sẵn trên bảng được suy ra bằng đẳng thức kế toán và ghi rõ công thức. Xem tab "Hướng dẫn & từ điển" để biết từng dòng được lấy từ đâu.</p>') + '</section>';
    h += fileCard(f);
    if (f.errors.length) h += '<section class="card c12"><h3>Chưa đọc / nhập được</h3><ul class="list warns">' + f.errors.map((x) => '<li>' + esc(x) + '</li>').join('') + '</ul></section>';
    if (b && b.periods.length) {
      const FS = NFT.data.FS_KEYS, uL = P.UNIT_L[b.unit];
      const okChecks = b.checks.filter((c) => c.ok).length;
      h += '<section class="card c12"><h3>Kết quả đọc — kiểm tra trước khi nhập <small>đơn vị hệ thống: tỷ đồng</small></h3>' +
        '<div class="kpis"><div class="kpi"><span>Kỳ báo cáo</span><b>' + esc(b.periods.join(', ')) + '</b></div><div class="kpi"><span>Đơn vị gốc</span><b>' + esc(uL) + '</b><small class="tiny" style="display:block">' + esc(b.unitWhy) + '</small></div>' +
        '<div class="kpi"><span>Khoản mục nhận được</span><b>' + FS.filter(([k]) => b.values[k]).length + ' / ' + FS.length + '</b></div><div class="kpi"><span>Đối chiếu cân đối</span><b class="' + (okChecks === b.checks.length ? 'up' : 'down') + '">' + okChecks + ' / ' + b.checks.length + ' khớp</b></div>' +
        '<div class="kpi"><span>Còn thiếu (bắt buộc)</span><b class="' + (b.missing.length ? 'down' : 'up') + '">' + (b.missing.length ? b.missing.length + ' khoản mục' : 'Không') + '</b></div></div>' +
        (b.warns.length ? '<div class="callout">' + b.warns.map(esc).join('<br>') + '</div>' : '') +
        (b.missing.length ? '<div class="callout info"><b>Nhập tay các ô đánh dấu đỏ</b> (đơn vị <b>tỷ đồng</b>, ví dụ 1234,5). Thường gặp: khấu hao (dòng "Khấu hao TSCĐ" trong bảng lưu chuyển tiền tệ), chi phí lãi vay (dòng "Trong đó: Chi phí lãi vay").</div>' : '') +
        '<div class="scroll"><table class="tbl"><thead><tr><th>Khoản mục</th><th>Nguồn</th>' + b.periods.map((p) => '<th class="r">' + esc(p) + '</th>').join('') + '<th>Lấy từ / cách suy ra</th></tr></thead><tbody>' +
        FS.map(([k, l, req]) => {
          const vals = b.values[k], miss = req && !(vals && vals.every(E.isNum));
          return '<tr' + (miss ? ' class="miss"' : '') + '><td>' + esc(l) + (req ? ' <span class="tiny">*</span>' : '') + '</td><td>' + (vals ? SRC_B[b.src[k]] || '' : miss ? '<span class="badge bad">Thiếu</span>' : '<span class="badge">Không có</span>') + '</td>' +
            b.periods.map((p, j) => { const v = vals ? vals[j] : null; if (E.isNum(v)) return '<td class="r">' + fmt(v, 2) + '</td>'; if (miss) { const o = f.ov[k] && f.ov[k][j]; return '<td class="r"><input class="grid-in need" data-ov="' + k + '" data-j="' + j + '" value="' + (E.isNum(o) ? esc(String(o).replace('.', ',')) : '') + '" aria-label="' + esc(l + ' ' + p) + '"></td>'; } return '<td class="r muted">N/A</td>'; }).join('') +
            '<td class="tiny">' + esc(b.note[k] || (vals ? '' : 'Không có trên bảng dán')) + '</td></tr>';
        }).join('') + '</tbody></table></div>' +
        '<h4>Đối chiếu cân đối</h4><div class="scroll"><table class="tbl"><thead><tr><th>Kiểm tra</th><th>Kỳ</th><th class="r">Vế trái</th><th class="r">Vế phải</th><th>Kết quả</th></tr></thead><tbody>' +
        (b.checks.length ? b.checks.map((c) => '<tr><td>' + esc(c.name) + '</td><td>' + esc(c.p) + '</td><td class="r">' + fmt(c.a, 2) + '</td><td class="r">' + fmt(c.b, 2) + '</td><td>' + (c.ok ? '<span class="badge ok">Khớp</span>' : '<span class="badge bad">Lệch</span>') + '</td></tr>').join('') : '<tr><td colspan="5" class="muted">Không đủ dòng tổng để đối chiếu.</td></tr>') + '</tbody></table></div>' +
        (b.unmatched.length ? '<details><summary class="tiny">' + b.unmatched.length + ' dòng không dùng đến (chi tiết con, chỉ tiêu khác)</summary>' + list(b.unmatched.slice(0, 120)) + '</details>' : '') +
        '<div class="btns"><button class="btn pri" id="fsImport">Nhập vào hệ thống</button></div>' +
        U.learn('<p><b>Vì sao cần đối chiếu?</b> Tổng tài sản phải bằng tổng nguồn vốn; doanh thu thuần − giá vốn = lợi nhuận gộp; LNST = LNTT − thuế. Nếu lệch, thường do copy thiếu dòng, nhầm cột hoặc sai đơn vị. Nguyên tắc: dữ liệu gốc → kiểm chứng → rồi mới phân tích.</p>') + '</section>';
    }
    if (f.done) h += '<section class="card c12 okcard"><h3>Đã nhập BCTC ' + esc(f.done) + ' — chọn việc tiếp theo</h3>' + (S.getBars(f.done) ? '' : '<p class="tiny">Chưa có lịch sử giá cho ' + esc(f.done) + ': các chỉ tiêu theo giá (P/E, P/B, vốn hóa) sẽ là N/A. Dán thêm ở tab "Lịch sử giá".</p>') + nextActions(f.done, true) + '</section>';
    return h + '</div>';
  }

  function viewPrice() {
    const x = st.px, r = x.res;
    let h = '<div class="grid"><section class="card c12"><h3>Dán lịch sử giá <small>OHLCV theo phiên</small></h3>' + steps(x.done ? 4 : r ? 2 : 1) +
      '<div class="form"><label class="fld"><span>Mã *</span><input id="pxTk" value="' + esc(x.tk) + '" placeholder="VD: ABC" maxlength="10"></label>' +
      '<label class="fld"><span>Đơn vị giá trên bảng</span><select id="pxUnit">' + [['auto', 'Tự nhận diện'], ['nghin', 'Nghìn đồng (vd. 25,50)'], ['dong', 'Đồng (vd. 25.500)']].map(([k, l]) => '<option value="' + k + '"' + (x.unit === k ? ' selected' : '') + '>' + l + '</option>').join('') + '</select></label>' +
      '<label class="fld chk"><span>Giá điều chỉnh</span><span><input type="checkbox" id="pxAdj"' + (x.adj ? ' checked' : '') + '> Dùng cột "Giá điều chỉnh" (nếu có)</span></label></div>' +
      drop('px', 'Excel (.xlsx), CSV hoặc trang web lưu về. Web tự chọn sheet/bảng có nhiều phiên giá nhất, bỏ cột trống, đổi ngày kiểu Excel sang dd/mm/yyyy.', false) +
      (x.file ? '<div class="callout info">Đã đọc tệp <b>' + esc(x.file.name) + '</b>' + (x.file.sheet ? ', dùng bảng "' + esc(x.file.sheet) + '"' : '') + '. Bảng đã lọc nằm trong ô bên dưới — <b>lọc thủ công</b> bằng cách xóa dòng không phải phiên giao dịch (dòng tổng, ghi chú), giữ hàng tiêu đề, rồi bấm "Đọc dữ liệu".</div>' : '') +
      '<label class="fld" style="margin-top:8px"><span>Bảng giá (gồm hàng tiêu đề: Ngày, Giá đóng cửa, Giá mở cửa, Giá cao nhất, Giá thấp nhất, Khối lượng)</span><textarea class="code" rows="10" id="pxTxt" placeholder="Dán bảng lịch sử giá vào đây">' + esc(x.text) + '</textarea></label>' +
      '<div class="btns"><button class="btn pri" id="pxRead">Đọc dữ liệu</button><button class="btn" id="pxSample">Dán bảng mẫu (DEMO)</button><button class="btn" id="pxClear">Xóa</button></div>' +
      U.learn('<p>Giá điều chỉnh đã loại trừ ảnh hưởng của cổ tức, chia tách → dùng cho tính lợi suất dài hạn. Giá đóng cửa chưa điều chỉnh khớp với bảng điện → dùng để đối chiếu giá giao dịch. Khi dùng giá điều chỉnh, Mở/Cao/Thấp được nhân cùng hệ số của phiên đó.</p>') + '</section>';
    if (r && r.errors.length) h += '<section class="card c12"><h3>Chưa đọc được</h3><ul class="list warns">' + r.errors.map((e) => '<li>' + esc(e) + '</li>').join('') + '</ul></section>';
    if (r && !r.errors.length) {
      const b = r.bars, last = b[b.length - 1];
      h += '<section class="card c12"><h3>Kết quả đọc <small>giá quy về đồng/cổ phiếu</small></h3><div class="kpis"><div class="kpi"><span>Số phiên</span><b>' + b.length + '</b></div><div class="kpi"><span>Từ – đến</span><b>' + esc(E.dmy(b[0].d) + ' – ' + E.dmy(last.d)) + '</b></div><div class="kpi"><span>Giá đóng cửa gần nhất</span><b>' + fmt(last.c, 0) + ' đ</b></div><div class="kpi"><span>Đơn vị gốc</span><b>' + (r.unit === 'nghin' ? 'Nghìn đồng' : 'Đồng') + '</b><small class="tiny" style="display:block">' + esc(r.unitWhy) + '</small></div></div>' +
        (r.warns.length ? '<div class="callout">' + r.warns.map(esc).join('<br>') + '</div>' : '') +
        '<p class="tiny">Cột đã nhận: ' + Object.entries(r.columns).filter(([, v]) => v).map(([k, v]) => ({ d: 'Ngày', adj: 'Giá điều chỉnh', c: 'Đóng cửa', o: 'Mở cửa', h: 'Cao', l: 'Thấp', v: 'Khối lượng' }[k] + ' ← "' + v + '"')).map(esc).join(' · ') + '</p>' +
        '<div class="fig sm" id="pxFig"></div>' +
        '<div class="scroll"><table class="tbl"><thead><tr><th>Ngày</th><th class="r">Mở</th><th class="r">Cao</th><th class="r">Thấp</th><th class="r">Đóng</th><th class="r">Khối lượng</th></tr></thead><tbody>' + b.slice(-5).reverse().map((x2) => '<tr><td>' + E.dmy(x2.d) + '</td><td class="r">' + fmt(x2.o, 0) + '</td><td class="r">' + fmt(x2.h, 0) + '</td><td class="r">' + fmt(x2.l, 0) + '</td><td class="r">' + fmt(x2.c, 0) + '</td><td class="r">' + fmt(x2.v, 0) + '</td></tr>').join('') + '</tbody></table></div>' +
        '<div class="btns"><button class="btn pri" id="pxImport">Lưu chuỗi giá</button></div></section>';
    }
    if (x.done) h += '<section class="card c12 okcard"><h3>Đã lưu ' + esc(x.done) + ' — chọn việc tiếp theo</h3>' + nextActions(x.done, !!S.company(x.done)) + '</section>';
    return h + '</div>';
  }

  function viewClient() {
    const c = st.cl, p = c.parsed, cs = c.cs;
    let h = '<div class="grid"><section class="card c7"><h3>Dán hồ sơ khách hàng <small>dạng "Nhãn: giá trị", mỗi dòng một thông tin</small></h3>' +
      '<div class="callout"><b>Bảo mật:</b> hồ sơ chỉ nằm trong phiên làm việc (không lưu trình duyệt, không gửi đi, không ghi nhật ký). Họ tên, CCCD, số điện thoại, email, địa chỉ, ngày sinh, số tài khoản <b>tự động bị bỏ qua</b>. Hãy dùng mã hồ sơ ẩn danh (vd. KH-001). Muốn giữ lại: lưu tệp mã hóa .nftc ở trang Hồ sơ khách hàng.</div>' +
      drop('cl', 'Word (.docx), TXT, CSV hoặc Excel 2 cột (Nhãn | Giá trị). Tệp chỉ đọc trong trình duyệt, không lưu; họ tên, CCCD, điện thoại… vẫn bị bỏ qua.', false) +
      '<textarea class="code" rows="16" id="clTxt" placeholder="' + esc('Tuổi: 35\nThu nhập hàng tháng: 40 triệu\nChi thiết yếu: 18 triệu\n…') + '">' + esc(c.text) + '</textarea>' +
      '<div class="btns"><button class="btn pri" id="clRead">Đọc hồ sơ</button><button class="btn" id="clTpl">Chèn mẫu điền</button><button class="btn" id="clClear">Xóa</button></div>' +
      U.learn('<p>Số tiền có thể ghi "40 triệu", "2,6 tỷ", "38.000.000 đ". Không ghi đơn vị: số từ 100.000 trở lên hiểu là đồng, nhỏ hơn hiểu là triệu đồng. Thông tin không có sẽ dùng giả định mặc định và được liệt kê để bạn kiểm tra.</p>') + '</section>' +
      '<section class="card c5"><h3>Mẫu điền gợi ý</h3><p class="tiny">Bắt buộc: <b>Tuổi, Thu nhập hàng tháng, Chi thiết yếu</b>. Các dòng khác không bắt buộc. Tài sản / khoản nợ: ghi tên tài sản làm nhãn (Tiền gửi tiết kiệm, Cổ phiếu, Căn hộ, Vay mua nhà, Thẻ tín dụng…).</p><pre class="tplpre">' + esc(P.CLIENT_TEMPLATE) + '</pre></section>';
    if (p) {
      h += '<section class="card c12"><h3>Kết quả đọc hồ sơ</h3>' +
        (cs && cs.errors.length ? '<ul class="list warns">' + cs.errors.map((e) => '<li>' + esc(e) + '</li>').join('') + '</ul>' : '') +
        (p.ignored.length ? '<div class="callout info">Đã bỏ qua, không lưu (thông tin nhận dạng): ' + esc(p.ignored.join(', ')) + '</div>' : '') +
        '<div class="scroll"><table class="tbl"><thead><tr><th>Nhãn đã dán</th><th>Hiểu là</th><th>Giá trị</th></tr></thead><tbody>' + (p.used.length ? p.used.map(([l, f, v]) => '<tr><td>' + esc(l) + '</td><td>' + esc(FIELD_L[f] || f) + '</td><td>' + esc(v) + '</td></tr>').join('') : '<tr><td colspan="3" class="muted">Chưa nhận được dòng nào.</td></tr>') + '</tbody></table></div>' +
        (p.unknown.length ? '<p class="tiny">Không nhận diện (bỏ qua): ' + esc(p.unknown.join(' · ')) + '</p>' : '') +
        (cs && cs.notes && cs.notes.length ? '<h4>Giả định mặc định được dùng (sửa được ở Quản trị gia sản)</h4>' + list(cs.notes) : '') +
        (cs && !cs.errors.length ? '<div class="btns"><button class="btn pri" id="clApply">Đưa vào Quản trị gia sản và phân tích</button></div>' : '') + '</section>';
    }
    if (c.done) h += '<section class="card c12 okcard"><h3>Đã nạp hồ sơ ' + esc(c.done) + ' vào phiên — chọn việc tiếp theo</h3><div class="nexts">' +
      [['wealth', '', 'Sức khỏe tài chính', 'Tài sản ròng, tỷ lệ tiết kiệm, DTI, quỹ dự phòng'], ['wealth', 'cash', 'Dòng tiền & quỹ dự phòng', 'Dự phóng, kịch bản mất thu nhập'], ['wealth', 'protect', 'Bảo vệ tài chính', 'Nhu cầu bảo hiểm HLV / DIME'], ['wealth', 'retire', 'Kế hoạch hưu trí', 'Vốn cần có, Monte Carlo'], ['wealth', 'ips', 'IPS / Tư vấn đầu tư', 'Mức rủi ro, phân bổ chiến lược'], ['wealth', 'report', 'Báo cáo tư vấn đầy đủ', '12 mục, xuất Word/HTML']].map(([r, s, l, d]) => '<button class="nx" data-go="' + r + '"' + (s ? ' data-sub="' + s + '"' : '') + '><b>' + esc(l) + '</b><small>' + esc(d) + '</small></button>').join('') +
      '<button class="nx learn" id="clLearn"><b>Học từng bước</b><small>Bật chế độ Học và đi qua từng tab tư vấn</small></button></div></section>';
    return h + '</div>';
  }
  const FIELD_L = { 'C.id': 'Mã hồ sơ', 'C.age': 'Tuổi', 'C.job': 'Nghề nghiệp', 'C.dependents': 'Người phụ thuộc', 'C.income': 'Thu nhập/tháng', 'C.essential': 'Chi thiết yếu/tháng', 'C.discretionary': 'Chi linh hoạt/tháng', 'C.debtPayment': 'Trả nợ/tháng', 'C.emergencyTarget': 'Quỹ dự phòng mục tiêu', 'EF.stability': 'Độ ổn định thu nhập', 'goal.name': 'Mục tiêu', 'goal.cost': 'Chi phí mục tiêu (giá hiện tại)', 'goal.years': 'Số năm đến mục tiêu', 'goal.current': 'Đã tích lũy cho mục tiêu', 'RT.retireAge': 'Tuổi nghỉ hưu', 'RT.lifeExp': 'Tuổi thọ giả định', 'RT.spend': 'Chi tiêu/tháng khi nghỉ hưu', 'RT.pension': 'Lương hưu/tháng', 'RT.current': 'Đã tích lũy cho hưu trí', 'RT.monthly': 'Tích lũy hưu trí/tháng', 'INS.existing': 'Bảo hiểm nhân thọ hiện có', 'INS.education': 'Quỹ giáo dục con', 'A.tol': 'Khẩu vị rủi ro', 'P.objectives': 'Mục tiêu đầu tư', 'P.unique': 'Ràng buộc đặc biệt' };

  function viewGuide() {
    return '<div class="grid"><section class="card c12"><h3>Đọc từ tệp và lọc dữ liệu</h3><div class="grid">' +
      '<div class="c4"><h4>Tệp đọc được</h4><ul class="list"><li><b>Excel .xlsx / .xlsm</b>: đọc mọi sheet; ô ngày chuyển sang dd/mm/yyyy.</li><li><b>CSV / TXT / TSV</b>: UTF-8, UTF-16 ("Unicode Text" của Excel), Windows-1258.</li><li><b>Trang web lưu về (.html)</b> và tệp <b>".xls" xuất từ web</b> (thực chất là bảng HTML).</li><li><b>Word .docx</b>: hồ sơ khách hàng (đoạn "Nhãn: giá trị" hoặc bảng 2 cột).</li><li><b>Chưa đọc:</b> .xls nhị phân đời cũ (mở bằng Excel → Lưu thành .xlsx), PDF (copy bảng từ PDF rồi dán, hoặc tải bản Excel).</li></ul></div>' +
      '<div class="c4"><h4>Web tự lọc những gì</h4><ol class="steps"><li>Bỏ hàng trống và cột trống.</li><li>Bỏ cột "Mã số", "Thuyết minh", "STT", "Mã chỉ tiêu".</li><li>Tách sheet thành từng bảng theo dòng tiêu đề (BÁO CÁO KẾT QUẢ KINH DOANH, BẢNG CÂN ĐỐI KẾ TOÁN, LƯU CHUYỂN TIỀN TỆ).</li><li>Xếp mỗi bảng vào KQKD / CĐKT / LCTT: theo tiêu đề, tên sheet, hoặc số dòng khớp từ điển nhận diện (cần ít nhất 3 dòng). Mỗi loại giữ một bảng khớp nhiều nhất.</li><li>Lịch sử giá: chọn sheet đọc được nhiều phiên nhất.</li><li>Sau đó vẫn qua đủ các bước đọc, đối chiếu cân đối như khi dán.</li></ol></div>' +
      '<div class="c4"><h4>Lọc thủ công</h4><p class="tiny"><b>Trên web</b> (sau khi chọn tệp): mở từng khối → bỏ tick <b>hàng</b> (dòng tổng phụ trùng, ghi chú, chữ ký) hoặc <b>cột</b> (cột lũy kế, cột % thay đổi, cột kỳ không cần) → đổi "Dùng làm" nếu web xếp sai → bấm "Đưa vào ô dán và đọc dữ liệu". Có thể sửa thêm trực tiếp trong ô dán (xóa dòng).</p><p class="tiny" style="margin-bottom:2px"><b>Trong Excel</b> (trước khi chọn tệp):</p><ol class="steps tiny"><li>Mỗi báo cáo để một sheet (hoặc một bảng có dòng tiêu đề riêng).</li><li>Xóa các hàng phía trên hàng tiêu đề kỳ (logo, tên công ty), <b>giữ dòng "Đơn vị: …"</b>.</li><li>Chỉ giữ cột tên chỉ tiêu và các cột năm/quý; xóa cột "Mã số", "Thuyết minh", cột lũy kế, cột %.</li><li>Data → Filter để lọc và xóa dòng trống, dòng ghi chú, chữ ký.</li><li>Bỏ gộp ô (Merge) ở hàng tiêu đề.</li><li>Lưu dạng .xlsx rồi chọn tệp.</li></ol><p class="tiny"><b>Dấu hiệu cần lọc lại:</b> "Không tìm thấy hàng tiêu đề kỳ", đối chiếu cân đối "Lệch", số kỳ nhiều hơn dự kiến (lẫn cột lũy kế), đơn vị bị đoán sai.</p></div></div></section>' +
      '<section class="card c6"><h3>Cách copy dữ liệu từ trang web</h3><ol class="steps">' +
      ['Mở trang báo cáo tài chính của mã cổ phiếu trên trang thông tin bạn dùng (Vietstock, CafeF, website công ty…), chọn xem theo Năm hoặc Quý.', 'Bôi đen toàn bộ bảng, <b>gồm cả hàng tiêu đề có năm/quý</b> và cột tên chỉ tiêu. Có thể kéo từ ô đầu tiên đến ô cuối cùng hoặc copy từ tệp Excel tải về.', 'Nhấn Ctrl+C (Mac: ⌘+C), quay lại đây và dán (Ctrl+V) vào đúng ô: Kết quả kinh doanh, Cân đối kế toán, Lưu chuyển tiền tệ.', 'Bấm <b>Đọc dữ liệu</b>, kiểm tra đơn vị, các dòng đối chiếu cân đối, nhập tay khoản mục còn thiếu (nếu có).', 'Bấm <b>Nhập vào hệ thống</b> rồi chọn Phân tích doanh nghiệp / Báo cáo đầy đủ / Định giá.', 'Lịch sử giá: copy bảng giá theo ngày (Ngày, Giá đóng cửa, Mở, Cao, Thấp, Khối lượng) và dán ở tab Lịch sử giá.'].map((x) => '<li>' + x + '</li>').join('') +
      '</ol><div class="callout">Chỉ copy dữ liệu bạn được phép xem và dùng cho mục đích phân tích cá nhân; tuân thủ điều khoản của trang nguồn. Ứng dụng không tự truy cập trang web nào. Hệ thống chưa hỗ trợ mẫu BCTC ngân hàng, chứng khoán, bảo hiểm.</div>' +
      '<h4>Quy đổi và suy ra được dùng</h4><ul class="list"><li>Tỷ đồng = đồng ÷ 10⁹ = nghìn đồng ÷ 10⁶ = triệu đồng ÷ 10³.</li><li>Số cổ phiếu (triệu) = Vốn góp của chủ sở hữu (tỷ đồng) × 10⁹ ÷ 10.000 đ ÷ 10⁶ = Vốn góp × 100 (chưa trừ cổ phiếu quỹ).</li><li>VCSH công ty mẹ = Vốn chủ sở hữu − Lợi ích CĐ không kiểm soát (mẫu VAS 200: lợi ích CĐKKS nằm trong VCSH; hệ thống kiểm tra bằng đẳng thức Tổng tài sản = Nợ + VCSH).</li><li>Thuế TNDN = LNTT − LNST (đẳng thức, tránh nhầm dấu của thuế hoãn lại).</li><li>Các khoản chi phí (giá vốn, chi phí bán hàng, quản lý, lãi vay, CAPEX, cổ tức đã trả) lấy giá trị tuyệt đối dù bảng ghi số âm hay trong ngoặc.</li><li>Kiểu số: hệ thống đếm các ô có dạng 1.234.567 (Việt Nam) hay 1,234,567 (quốc tế); ô chỉ có một nhóm 3 chữ số (1.234) là mơ hồ nên không tính.</li></ul></section>' +
      '<section class="card c6"><h3>Từ điển nhận diện khoản mục <small>tên dòng thường gặp → khoản mục hệ thống</small></h3><div class="scroll" style="max-height:640px"><table class="tbl"><thead><tr><th>Khoản mục hệ thống</th><th>Tên dòng trên BCTC</th></tr></thead><tbody>' +
      NFT.data.FS_KEYS.map(([k, l, req]) => '<tr><td>' + esc(l) + (req ? ' *' : '') + '</td><td class="tiny">' + esc(EX[k] || '') + '</td></tr>').join('') + '</tbody></table></div><p class="tiny">* bắt buộc. Dòng con trùng tên (vd. "Hàng tồn kho" của nhóm và của chi tiết) → lấy dòng xuất hiện đầu tiên (dòng tổng nhóm).</p></section></div>';
  }

  NFT.views.intake = {
    title: 'Phòng Tiếp nhận dữ liệu',
    render(main, ctx) {
      st.tab = SUBS.includes(ctx.sub) ? ctx.sub : 'fs';
      const tabs = [['fs', 'Báo cáo tài chính'], ['price', 'Lịch sử giá'], ['client', 'Hồ sơ khách hàng'], ['guide', 'Hướng dẫn & từ điển']];
      const body = { fs: viewFS, price: viewPrice, client: viewClient, guide: viewGuide }[st.tab]();
      main.innerHTML = '<div class="vh dept-h"><div><span class="dept-tag" style="--dc:var(--s3)">Phòng Tiếp nhận dữ liệu</span><h1>Dán dữ liệu — nhận phân tích</h1><p>Copy bảng báo cáo tài chính, lịch sử giá hoặc thông tin khách hàng rồi dán vào đây. Hệ thống tự nhận diện, kiểm tra cân đối, ghi rõ từng con số lấy từ đâu, rồi chuyển sang các phòng phân tích.</p></div></div>' + (NFT.backup ? NFT.backup.note() : '') +
        '<nav class="tabs">' + tabs.map(([k, l]) => '<button class="' + (k === st.tab ? 'on' : '') + '" data-it="' + k + '">' + l + '</button>').join('') + '</nav>' + body;
      U.$$('[data-it]', main).forEach((b) => b.addEventListener('click', () => { NFT.app.sub = b.dataset.it === 'fs' ? null : b.dataset.it; NFT.app.render(); }));
      U.$$('[data-nx]', main).forEach((b) => b.addEventListener('click', () => { const t = b.dataset.tk; if (S.company(t)) NFT.app.setTicker(t); if (b.dataset.nx === 'technical') NFT.app.taTicker = t; if (b.dataset.learn) learnMode(); NFT.app.go(b.dataset.nx, b.dataset.nsub); }));
      const re = () => NFT.app.render();
      if (st.tab === 'fs') {
        const f = st.fs;
        const keep = () => { f.tk = U.$('#fsTk').value.trim().toUpperCase(); f.name = U.$('#fsName').value.trim(); f.price = U.$('#fsPrice').value.trim(); f.unit = U.$('#fsUnit').value; f.numFmt = U.$('#fsFmt').value; ['is', 'bs', 'cf'].forEach((k) => { f[k] = U.$('#fs_' + k).value; }); };
        ['fsTk', 'fsName', 'fsPrice', 'fsUnit', 'fsFmt', 'fs_is', 'fs_bs', 'fs_cf'].forEach((id) => U.$('#' + id).addEventListener('change', keep));
        U.$('#fsRead').addEventListener('click', () => {
          keep(); f.done = null; f.ov = {};
          const b = P.buildFinancials({ is: f.is, bs: f.bs, cf: f.cf }, { unit: f.unit, numFmt: f.numFmt });
          f.errors = b.errors; f.built = b.errors.length ? null : b;
          if (!b.errors.length) U.toast('Đã đọc ' + b.periods.length + ' kỳ. Kiểm tra bảng bên dưới trước khi nhập.', 'ok');
          re();
        });
        U.$('#fsSample').addEventListener('click', () => { const s = P.sampleFromCompany(NFT.demo.companies.DMT, 3); Object.assign(f, s, { tk: 'MAU', name: 'Doanh nghiệp mẫu (DEMO hư cấu, dựng từ DMT)', price: '', unit: 'auto', numFmt: 'auto', built: null, errors: [], done: null, ov: {} }); re(); });
        U.$('#fsClear').addEventListener('click', () => { Object.assign(f, { tk: '', name: '', price: '', is: '', bs: '', cf: '', built: null, errors: [], done: null, ov: {}, file: null }); re(); });
        U.$$('[data-ov]', main).forEach((el) => el.addEventListener('change', () => { const k = el.dataset.ov, j = +el.dataset.j; f.ov[k] = f.ov[k] || []; f.ov[k][j] = numIn(el.value); el.classList.toggle('need', !E.isNum(f.ov[k][j])); }));
        bindDrop('fs', async (files) => {
          keep(); U.toast('Đang đọc ' + files.length + ' tệp…', 'ok');
          const r = await readAll(files);
          if (!r.sheets.length) { f.file = null; f.errors = r.errs.length ? r.errs : ['Tệp không có bảng dữ liệu nào.']; re(); return; }
          f.file = { names: r.names, warns: r.warns, errs: r.errs, blocks: F.classifyFS(r.sheets) }; f.errors = []; f.built = null; f.done = null;
          if (!f.tk) { const m = /^([A-Z0-9]{3})[ _\-.]/.exec(r.names[0] || ''); if (m) f.tk = m[1]; }
          re(); const fc = U.$('.filecard'); if (fc) fc.scrollIntoView({ behavior: 'smooth', block: 'start' });
        });
        if (f.file) {
          const blk = (id) => f.file.blocks[+id];
          U.$$('[data-bk]', main).forEach((el) => el.addEventListener('change', () => { blk(el.dataset.bk).kind = el.value; }));
          U.$$('[data-br]', main).forEach((el) => el.addEventListener('change', () => { blk(el.dataset.br).rowOn[+el.dataset.i] = el.checked; el.closest('tr').classList.toggle('off', !el.checked); }));
          U.$$('[data-bc]', main).forEach((el) => el.addEventListener('change', () => { const b = blk(el.dataset.bc), j = +el.dataset.j; b.colOn[j] = el.checked; el.closest('table').querySelectorAll('tbody tr').forEach((tr) => { const td = tr.children[j + 1]; if (td) td.classList.toggle('offc', !el.checked); }); }));
          U.$('#fsDropFile').addEventListener('click', () => { f.file = null; re(); });
          U.$('#fsUseFile').addEventListener('click', () => {
            const dup = ['is', 'bs', 'cf'].filter((k) => f.file.blocks.filter((b) => b.kind === k).length > 1);
            if (dup.length) { U.toast('Mỗi loại bảng chỉ chọn một khối (' + dup.map((k) => F.KIND_L[k]).join(', ') + ' đang có nhiều khối).', 'bad'); return; }
            Object.assign(f, F.toFSText(f.file.blocks)); f.ov = {}; f.done = null;
            const b = P.buildFinancials({ is: f.is, bs: f.bs, cf: f.cf }, { unit: f.unit, numFmt: f.numFmt });
            f.errors = b.errors; f.built = b.errors.length ? null : b;
            if (!b.errors.length) U.toast('Đã đọc ' + b.periods.length + ' kỳ từ tệp. Kiểm tra bảng kết quả bên dưới.', 'ok');
            re();
          });
        }
        const imp = U.$('#fsImport');
        if (imp) imp.addEventListener('click', () => {
          keep();
          const price = numIn(f.price);
          const r = P.importFinancialsPaste({ is: f.is, bs: f.bs, cf: f.cf }, { unit: f.unit, numFmt: f.numFmt }, { ticker: f.tk, name: f.name, price: E.isNum(price) ? price : null }, f.ov);
          if (r.errors.length) { f.errors = r.errors; re(); return; }
          const co = r.company, bars = S.importedBars[co.ticker];
          S.saveImported(co); // lưu BCTC (chuỗi giá lưu riêng ở khóa bars)
          if (Array.isArray(bars) && bars.length) { co.bars = bars; if (!E.isNum(co.price)) { co.price = bars[bars.length - 1].c; co.priceDate = bars[bars.length - 1].d; } } S.addLog('Nhập dữ liệu', 'Dán BCTC ' + co.ticker + ': ' + co.periods.length + ' kỳ (' + co.periods.map((p) => p.__period).join(', ') + '), đơn vị gốc ' + P.UNIT_L[r.built.unit] + (r.warns.length ? ', ' + r.warns.length + ' cảnh báo' : ''));
          NFT.app.setTicker(co.ticker); f.errors = []; f.done = co.ticker;
          U.toast('Đã nhập BCTC ' + co.ticker + '.', 'ok'); re();
        });
      } else if (st.tab === 'price') {
        const x = st.px;
        const keep = () => { x.tk = U.$('#pxTk').value.trim().toUpperCase(); x.unit = U.$('#pxUnit').value; x.adj = U.$('#pxAdj').checked; x.text = U.$('#pxTxt').value; };
        ['pxTk', 'pxUnit', 'pxAdj', 'pxTxt'].forEach((id) => U.$('#' + id).addEventListener('change', keep));
        U.$('#pxRead').addEventListener('click', () => { keep(); x.done = null; x.res = P.parsePrices(x.text, { unit: x.unit, adjusted: x.adj }); re(); });
        U.$('#pxSample').addEventListener('click', () => { Object.assign(x, { tk: 'MAU', unit: 'auto', adj: false, text: P.samplePrices(NFT.demo.companies.DMT.bars, 250), res: null, done: null }); re(); });
        U.$('#pxClear').addEventListener('click', () => { Object.assign(x, { tk: '', text: '', res: null, done: null, file: null }); re(); });
        bindDrop('px', async (files) => {
          keep(); const r = await readAll(files.slice(0, 1));
          if (!r.sheets.length) { x.res = { errors: r.errs.length ? r.errs : ['Tệp không có bảng dữ liệu nào.'], warns: [], bars: [] }; re(); return; }
          const best = F.pickPrices(r.sheets, { unit: x.unit, adjusted: x.adj });
          x.file = { name: r.names[0], sheet: r.sheets.length > 1 ? best.sheet : '' }; x.text = best.text; x.res = best.res; x.done = null;
          if (r.warns.length) x.res.warns = r.warns.concat(x.res.warns || []);
          if (!x.tk) { const m = /^([A-Z0-9]{3})[ _\-.]/.exec(r.names[0] || ''); if (m) x.tk = m[1]; }
          re();
        });
        if (x.res && !x.res.errors.length) {
          const b = x.res.bars;
          U.lineChart(U.$('#pxFig'), { x: b.map((y) => E.dmy(y.d)), series: [{ name: 'Giá đóng cửa (đ)', data: b.map((y) => y.c) }] });
          U.$('#pxImport').addEventListener('click', () => {
            keep();
            if (!/^[A-Z0-9-]{2,12}$/.test(x.tk)) { U.toast('Nhập mã hợp lệ (2–12 ký tự).', 'bad'); return; }
            S.saveImportedBars(x.tk, b);
            const co = S.company(x.tk);
            if (co) { co.bars = b; co.price = b[b.length - 1].c; co.priceDate = b[b.length - 1].d; }
            S.addLog('Nhập dữ liệu', 'Dán lịch sử giá ' + x.tk + ': ' + b.length + ' phiên (' + E.dmy(b[0].d) + ' – ' + E.dmy(b[b.length - 1].d) + ')' + (x.res.warns.length ? ', ' + x.res.warns.length + ' cảnh báo' : ''));
            x.done = x.tk; U.toast('Đã lưu ' + b.length + ' phiên cho ' + x.tk + '.', 'ok'); re();
          });
        }
      } else if (st.tab === 'client') {
        const c = st.cl;
        U.$('#clTxt').addEventListener('change', (e) => { c.text = e.target.value; });
        U.$('#clTpl').addEventListener('click', () => { c.text = P.CLIENT_TEMPLATE; c.parsed = null; c.cs = null; c.done = null; re(); });
        U.$('#clClear').addEventListener('click', () => { Object.assign(c, { text: '', parsed: null, cs: null, done: null }); re(); });
        bindDrop('cl', async (files) => {
          const r = await readAll(files.slice(0, 1));
          if (!r.sheets.length) { U.toast(r.errs[0] || 'Tệp không có nội dung.', 'bad'); return; }
          c.text = F.toClientText(r.sheets); c.done = null;
          c.parsed = P.parseClient(c.text); c.cs = P.clientState(c.parsed, NFT.wealthSession.base());
          U.toast('Đã đọc tệp hồ sơ (chỉ trong phiên, không lưu).', 'ok'); re();
        });
        U.$('#clRead').addEventListener('click', () => {
          c.text = U.$('#clTxt').value; c.done = null;
          c.parsed = P.parseClient(c.text);
          c.cs = P.clientState(c.parsed, NFT.wealthSession.base());
          re();
        });
        const ap = U.$('#clApply');
        if (ap) ap.addEventListener('click', () => {
          try { NFT.wealthSession.load(c.cs.state); } catch (e) { U.toast(e.message, 'bad'); return; }
          c.done = NFT.wealthSession.id();
          c.text = ''; c.parsed = null; c.cs = null; // không giữ văn bản hồ sơ sau khi nạp
          U.toast('Đã nạp hồ sơ ' + c.done + ' vào phiên (không lưu trình duyệt).', 'ok'); re();
        });
        const ln = U.$('#clLearn');
        if (ln) ln.addEventListener('click', () => { learnMode(); NFT.app.go('wealth'); });
      }
    },
  };
})(typeof window !== 'undefined' ? window : globalThis);
