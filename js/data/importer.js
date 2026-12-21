/* NGOC FINANCE TERMINAL — Data adapters: nhập CSV (BCTC, OHLCV, NAV) và danh mục nguồn dữ liệu
 * Quy ước số: dấu phân cách cột ',' → số dùng '.' thập phân; dấu phân cách ';' → số dùng ',' thập phân và '.' phân nhóm (kiểu Việt Nam).
 */
(function (G) {
  'use strict';
  const NFT = G.NFT, E = NFT.engine;

  function parseCSV(text) {
    text = String(text || '').replace(/^﻿/, '').trim();
    if (!text) return { rows: [], delim: ',' };
    const first = text.split(/\r?\n/)[0];
    const delim = (first.match(/;/g) || []).length > (first.match(/,/g) || []).length ? ';' : first.includes('\t') ? '\t' : ',';
    const rows = []; let row = [], cur = '', q = false;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (q) { if (ch === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += ch; }
      else if (ch === '"') q = true;
      else if (ch === delim) { row.push(cur.trim()); cur = ''; }
      else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; row.push(cur.trim()); rows.push(row); row = []; cur = ''; }
      else cur += ch;
    }
    row.push(cur.trim()); rows.push(row);
    return { rows: rows.filter((r) => r.some((x) => x !== '')), delim };
  }
  function num(s, delim) {
    if (s === undefined || s === null) return null;
    let t = String(s).trim();
    if (t === '' || /^(n\/?a|-|—)$/i.test(t)) return null;
    let neg = false;
    if (/^\(.*\)$/.test(t)) { neg = true; t = t.slice(1, -1); }
    t = delim === ';' ? t.replace(/\./g, '').replace(',', '.') : t.replace(/,/g, '');
    t = t.replace(/\s/g, '');
    const v = Number(t);
    return Number.isFinite(v) ? (neg ? -v : v) : null;
  }

  const FS_KEYS = [
    ['revenue', 'Doanh thu thuần', true], ['cogs', 'Giá vốn hàng bán', true], ['sellingExp', 'Chi phí bán hàng', true], ['adminExp', 'Chi phí quản lý DN', true], ['finIncome', 'Doanh thu tài chính', false], ['interestExp', 'Chi phí lãi vay', true], ['finExp', 'Chi phí tài chính (tổng)', false], ['otherNet', 'Lợi nhuận khác', false], ['pbt', 'Lợi nhuận trước thuế', true], ['tax', 'Thuế TNDN', true], ['npat', 'Lợi nhuận sau thuế', true], ['npatParent', 'LNST cổ đông công ty mẹ', true], ['da', 'Khấu hao', true],
    ['cash', 'Tiền và tương đương tiền', true], ['stInvest', 'Đầu tư tài chính ngắn hạn', false], ['receivables', 'Phải thu khách hàng', true], ['inventory', 'Hàng tồn kho', true], ['otherCA', 'Tài sản ngắn hạn khác', false], ['currentAssets', 'Tài sản ngắn hạn', true], ['ppe', 'Tài sản cố định', true], ['cip', 'XDCB dở dang', false], ['ltInvest', 'Đầu tư dài hạn', false], ['otherNCA', 'TS dài hạn khác', false], ['totalAssets', 'Tổng tài sản', true],
    ['payables', 'Phải trả người bán', true], ['stDebt', 'Vay ngắn hạn', true], ['otherCL', 'Nợ ngắn hạn khác', false], ['currentLiab', 'Nợ ngắn hạn', true], ['ltDebt', 'Vay dài hạn', true], ['otherNCL', 'Nợ dài hạn khác', false], ['totalLiab', 'Tổng nợ phải trả', true], ['equity', 'Vốn chủ sở hữu (công ty mẹ)', true], ['minority', 'Lợi ích CĐ không kiểm soát', false], ['shares', 'Số cổ phiếu lưu hành (triệu)', true],
    ['cfo', 'LCTT từ HĐKD', false], ['capex', 'CAPEX (tiền chi mua sắm TSCĐ, số dương)', false], ['cfi', 'LCTT từ HĐĐT', false], ['cff', 'LCTT từ HĐTC', false], ['dividendsPaid', 'Cổ tức đã trả (số dương)', false],
  ];

  function importFinancials(text, ticker, name, price) {
    const { rows, delim } = parseCSV(text);
    const errors = [], warns = [];
    if (rows.length < 2) return { errors: ['Tệp trống hoặc chỉ có tiêu đề.'] };
    const head = rows[0], years = head.slice(1).map((h) => h.trim());
    if (!years.length || years.some((y) => !/^\d{4}(Q[1-4])?$/i.test(y))) errors.push('Hàng tiêu đề phải có dạng: item,2021,2022,… (hoặc 2024Q1).');
    const map = {};
    rows.slice(1).forEach((r, i) => {
      const k = r[0].trim();
      const def = FS_KEYS.find((x) => x[0].toLowerCase() === k.toLowerCase());
      if (!def) { warns.push('Bỏ qua dòng ' + (i + 2) + ': mã khoản mục "' + k + '" không có trong từ điển dữ liệu.'); return; }
      map[def[0]] = r.slice(1).map((v) => num(v, delim));
    });
    FS_KEYS.filter((x) => x[2] && !map[x[0]]).forEach((x) => errors.push('Thiếu khoản mục bắt buộc: ' + x[0] + ' (' + x[1] + ').'));
    if (errors.length) return { errors, warns };
    const periods = years.map((y, j) => {
      const c = { __period: y, __year: parseInt(y, 10), __src: 'Nhập CSV · ' + ticker + ' · ' + y + ' (người dùng cung cấp)', __kind: 'IMPORTED', __consolidated: 'Theo tệp nhập', __audit: 'Chưa xác định', __published: 'Chưa xác định' };
      FS_KEYS.forEach(([k]) => (c[k] = map[k] ? map[k][j] : null));
      if (!E.isNum(c.minority)) c.minority = 0;
      if (!E.isNum(c.stInvest)) c.stInvest = 0;
      if (!E.isNum(c.otherCA)) c.otherCA = E.isNum(c.currentAssets) ? c.currentAssets - (c.cash || 0) - c.stInvest - (c.receivables || 0) - (c.inventory || 0) : null;
      if (!E.isNum(c.otherCL)) c.otherCL = E.isNum(c.currentLiab) ? c.currentLiab - (c.payables || 0) - (c.stDebt || 0) : null;
      c.grossProfit = E.isNum(c.revenue) && E.isNum(c.cogs) ? c.revenue - c.cogs : null;
      const diff = c.totalAssets - (c.totalLiab + c.equity + c.minority);
      if (E.isNum(diff) && Math.abs(diff) > Math.abs(c.totalAssets) * 0.005) warns.push(y + ': Tổng tài sản lệch Nợ + VCSH + Lợi ích CĐKKS ' + E.fmt(diff) + ' tỷ (> 0,5%) — kiểm tra lại số liệu hoặc khoản mục bị thiếu.');
      return c;
    });
    for (let i = 1; i < periods.length; i++) if (periods[i].__year <= periods[i - 1].__year && !/Q/i.test(periods[i].__period)) errors.push('Các kỳ phải tăng dần theo thời gian.');
    if (errors.length) return { errors, warns };
    const co = { ticker: ticker.toUpperCase(), name: name || ticker.toUpperCase(), exch: 'Chưa xác định', sector: 'Chưa phân loại', kind: 'IMPORTED', periods, bars: null, price: E.isNum(price) ? price : null, priceDate: null, profile: null };
    return { company: co, errors, warns };
  }
  function templateFinancials(co) {
    const ps = co.periods;
    return ['item,' + ps.map((p) => p.__period).join(',')].concat(FS_KEYS.map(([k]) => k + ',' + ps.map((p) => (E.isNum(p[k]) ? +p[k].toFixed(3) : '')).join(','))).join('\n');
  }
  function importOHLCV(text) {
    const { rows, delim } = parseCSV(text);
    if (rows.length < 2) return { errors: ['Tệp trống.'] };
    const h = rows[0].map((x) => x.toLowerCase());
    const ix = (names) => h.findIndex((x) => names.includes(x));
    const id = ix(['date', 'ngay', 'ngày', 'time']), io = ix(['open', 'mo', 'mở cửa']), ih = ix(['high', 'cao']), il = ix(['low', 'thap', 'thấp']), ic = ix(['close', 'dong', 'đóng cửa']), iv = ix(['volume', 'kl', 'khối lượng']);
    if ([id, io, ih, il, ic, iv].some((x) => x < 0)) return { errors: ['Cần các cột: date,open,high,low,close,volume.'] };
    const bars = rows.slice(1).map((r) => ({ d: E.iso(r[id]), o: num(r[io], delim), h: num(r[ih], delim), l: num(r[il], delim), c: num(r[ic], delim), v: num(r[iv], delim) })).filter((b) => b.d);
    bars.sort((a, b) => (a.d < b.d ? -1 : 1));
    const issues = E.technical.validateOHLCV(bars);
    return { bars, errors: issues.length > Math.max(3, bars.length * 0.02) ? ['Quá nhiều dòng lỗi (' + issues.length + ').'].concat(issues.slice(0, 10)) : [], warns: issues.slice(0, 20) };
  }
  function importNAV(text) {
    const { rows, delim } = parseCSV(text);
    if (rows.length < 4) return { errors: ['Cần ít nhất 3 quan sát NAV.'] };
    const out = rows.slice(1).map((r) => ({ d: E.iso(r[0]), nav: num(r[1], delim), bench: num(r[2], delim) })).filter((x) => x.d && E.isNum(x.nav) && x.nav > 0);
    out.sort((a, b) => (a.d < b.d ? -1 : 1));
    return { rows: out, errors: out.length < 3 ? ['Không đủ dòng hợp lệ (cột 1: ngày YYYY-MM-DD, cột 2: NAV/CCQ, cột 3 tùy chọn: benchmark).'] : [], warns: [] };
  }

  // Danh mục nguồn dữ liệu: trạng thái thực tế trong phiên bản này
  const SOURCES = [
    { id: 'demo', name: 'DEMO Adapter (dữ liệu giả lập)', scope: 'BCTC 18 doanh nghiệp phi tài chính, OHLCV 24 mã, chỉ số, 3 quỹ, 2 trái phiếu', status: 'connected', note: 'Sinh tất định trong trình duyệt; mọi số liệu gắn nhãn DEMO.', cost: '0' },
    { id: 'csv', name: 'Nhập CSV thủ công', scope: 'BCTC (theo từ điển dữ liệu), OHLCV, NAV', status: 'connected', note: 'Chạy hoàn toàn trên trình duyệt; dữ liệu nhập được gắn nhãn "Nhập CSV".', cost: '0' },
    { id: 'vnstock', name: 'Vnstock (thư viện Python mã nguồn mở)', scope: 'Giá, BCTC, thông tin doanh nghiệp VN', status: 'planned', note: 'Cần backend Python; kiểm tra điều khoản và phiên bản thư viện trước khi dùng. Chưa kết nối.', cost: 'Theo điều khoản của dự án / nguồn dữ liệu' },
    { id: 'ssi', name: 'SSI FastConnect Data API', scope: 'Giá thời gian thực/lịch sử', status: 'planned', note: 'Cần tài khoản và API key do SSI cấp; gọi từ backend để bảo vệ khóa. Chưa kết nối.', cost: 'Theo chính sách nhà cung cấp' },
    { id: 'vietstock', name: 'Vietstock DataFeed / FiinGroup / WiFeed', scope: 'BCTC chuẩn hóa, dữ liệu ngành', status: 'planned', note: 'Dữ liệu thương mại, cần hợp đồng cấp phép. Chưa kết nối.', cost: 'Trả phí — cần bạn đồng ý trước' },
    { id: 'hose', name: 'HOSE / HNX / VSDC (công bố thông tin)', scope: 'Công bố thông tin, danh sách chứng khoán', status: 'planned', note: 'Thu thập trong phạm vi điều khoản sử dụng website; không vượt cơ chế truy cập. Chưa kết nối.', cost: '0' },
    { id: 'fred', name: 'FRED / IMF / World Bank', scope: 'Kinh tế vĩ mô quốc tế', status: 'planned', note: 'Chưa kết nối tự động (FRED cần API key miễn phí, cần backend). Từ v3.6.0: dán bảng hoặc chọn tệp ở Kinh tế vĩ mô › Nhập số liệu.', cost: '0' },
    { id: 'gso', name: 'Cục Thống kê / NHNN / Bộ Tài chính', scope: 'Vĩ mô Việt Nam', status: 'planned', note: 'Chưa kết nối tự động. Từ v3.6.0: dán bảng / chọn tệp Excel ở Kinh tế vĩ mô › Nhập số liệu (danh mục chỉ tiêu và cách lấy ở tab Dữ liệu cần lấy).', cost: '0' },
    { id: 'fmarket', name: 'Fmarket và các công ty quản lý quỹ', scope: 'NAV, factsheet', status: 'planned', note: 'Hiện dùng nhập CSV NAV. Chưa kết nối API.', cost: '0' },
    { id: 'hnxbond', name: 'HNX Corporate Bonds / VBMA', scope: 'Trái phiếu doanh nghiệp, lợi suất', status: 'planned', note: 'Hiện nhập thủ công điều khoản trái phiếu. Chưa kết nối.', cost: '0' },
  ];

  NFT.data = { parseCSV, num, FS_KEYS, importFinancials, templateFinancials, importOHLCV, importNAV, SOURCES };
})(typeof window !== 'undefined' ? window : globalThis);
