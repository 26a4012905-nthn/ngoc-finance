/* NGOC FINANCE TERMINAL — Đọc dữ liệu DÁN (copy từ trang web, Excel, Word) — v3.3.0
 * 1) BCTC doanh nghiệp phi tài chính (mẫu VAS B01/B02/B03): nhận diện tên khoản mục tiếng Việt, kỳ (2024, Q1/2024, Quý 1/2024…),
 *    đơn vị (đồng / nghìn / triệu / tỷ), kiểu số (1.234,5 hoặc 1,234.5). Khoản mục suy ra được thì ghi rõ công thức suy ra.
 *    Kết quả chuyển thành CSV theo từ điển dữ liệu và kiểm tra lại bằng NFT.data.importFinancials (một đường kiểm tra duy nhất).
 * 2) Lịch sử giá (OHLCV): cột tiếng Việt, ngày dd/mm/yyyy, giá nghìn đồng hoặc đồng, có thể dùng giá điều chỉnh.
 * 3) Hồ sơ khách hàng dạng "Nhãn: giá trị": bỏ qua thông tin nhận dạng (họ tên, CCCD, điện thoại, email, địa chỉ…), không lưu.
 * Chỉ đọc chuỗi văn bản; không thực thi nội dung dán. Không có lời gọi mạng.
 */
(function (G) {
  'use strict';
  const NFT = (G.NFT = G.NFT || {});
  const isNum = (x) => typeof x === 'number' && Number.isFinite(x);

  // ---------- Tiện ích chung ----------
  /* Chuẩn hóa nhãn: bỏ dấu, chữ thường, bỏ số thứ tự (A., I., 1., a)), bỏ ngoặc (mã số, công thức), bỏ dấu câu. */
  function norm(s) {
    let t = String(s == null ? '' : s).toLowerCase().replace(/đ/g, 'd').normalize('NFD').replace(/[̀-ͯ]/g, '');
    t = t.replace(/\([^)]*\)/g, ' ').replace(/\[[^\]]*\]/g, ' ').replace(/[ \s]+/g, ' ').trim();
    for (let k = 0; k < 3; k++) t = t.replace(/^(?:(?:[ivxlc]+|[a-z]|\d+(?:\.\d+)*)\s*[.)]\s*|[-+–•*]\s*)/, '');
    return t.replace(/[^a-z0-9/ ]+/g, ' ').replace(/\s+/g, ' ').trim();
  }
  /* Tách văn bản dán thành bảng (giữ vị trí ô trống để thẳng cột). Ưu tiên tab (copy từ web/Excel), rồi ';', ',', 2+ dấu cách. */
  function toRows(text) {
    text = String(text || '').replace(/^﻿/, '').replace(/\r\n?/g, '\n');
    const lines = text.split('\n').filter((l) => l.trim() !== '');
    if (!lines.length) return [];
    const unq = (c) => c.trim().replace(/^"(.*)"$/s, '$1').trim();
    if (text.includes('\t')) return lines.map((l) => l.split('\t').map(unq));
    if (NFT.data && /[;,]/.test(lines[0] + (lines[1] || ''))) {
      const semi = (text.match(/;/g) || []).length;
      if (semi >= lines.length) return NFT.data.parseCSV(text).rows;
      if (/^[^,]*(,"[^"]*")+/.test(lines[1] || '') || lines.every((l) => (l.match(/,/g) || []).length === (lines[0].match(/,/g) || []).length)) return NFT.data.parseCSV(text).rows;
    }
    return lines.map((l) => l.trim().split(/\s{2,}/).map(unq));
  }
  const RX_VI = /^-?\d{1,3}(\.\d{3})+(,\d+)?$|^-?\d+,\d{1,2}$|^-?\d+,\d{4,}$/, RX_EN = /^-?\d{1,3}(,\d{3})+(\.\d+)?$|^-?\d+\.\d{1,2}$|^-?\d+\.\d{4,}$/;
  const clean = (s) => String(s == null ? '' : s).replace(/[ \s]/g, '').replace(/[−–]/g, '-').replace(/^\((.*)\)$/, '-$1').replace(/^-?\+/, '');
  /* Nhận diện kiểu số của cả bảng: 'vi' (1.234.567,8) hay 'en' (1,234,567.8). Ô một nhóm 3 số ("1.234") là mơ hồ, không bỏ phiếu. */
  function detectNumFormat(cells) {
    let vi = 0, en = 0;
    cells.forEach((c) => { const t = clean(c); if (/^-?\d{1,3}[.,]\d{3}$/.test(t)) return; if (RX_VI.test(t)) vi++; else if (RX_EN.test(t)) en++; });
    return { fmt: en > vi ? 'en' : 'vi', vi, en, sure: vi !== en };
  }
  function parseNum(s, fmt) {
    let t = clean(s);
    if (t === '' || /^(n\/?a|-+|—|x)$/i.test(t)) return null;
    t = t.replace(/%$/, '');
    if (!/^-?[\d.,]+$/.test(t)) return null;
    t = fmt === 'en' ? t.replace(/,/g, '') : t.replace(/\./g, '').replace(',', '.');
    const v = Number(t);
    return Number.isFinite(v) ? v : null;
  }
  /* Kỳ báo cáo: trả về { key: '2024' | '2024Q1', y, q, date } hoặc null. */
  function parsePeriod(cell) {
    const raw = String(cell == null ? '' : cell).trim();
    if (!raw || raw.length > 32) return null;
    const t = raw.toLowerCase().replace(/đ/g, 'd').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s*([/\-.])\s*/g, '$1').replace(/\s+/g, ' ');
    let m;
    if ((m = /(?:^|\s)(?:q|quy)\s*([1-4])\s*[/\- ]?\s*(?:nam\s*)?((?:19|20)\d{2})(?:\s|$)/.exec(t))) return { key: m[2] + 'Q' + m[1], y: +m[2], q: +m[1] };
    if ((m = /(?:^|\s)((?:19|20)\d{2})\s*[/\- ]?\s*(?:q|quy)\s*([1-4])(?:\s|$)/.exec(t))) return { key: m[1] + 'Q' + m[2], y: +m[1], q: +m[2] };
    if ((m = /^(?:ngay )?(\d{1,2})[/\-.](\d{1,2})[/\-.]((?:19|20)\d{2})$/.exec(t))) { const mo = +m[2]; if (mo % 3 !== 0) return null; return { key: mo === 12 ? m[3] : m[3] + 'Q' + mo / 3, y: +m[3], q: mo / 3, date: true }; }
    if ((m = /^(?:nam|fy|n)?\s*((?:19|20)\d{2})(?:[^\d,.].*)?$/.exec(t)) && !/\d{5}/.test(t)) return { key: m[1], y: +m[1], q: null };
    return null;
  }
  const UNIT_F = { dong: 1e-9, nghin: 1e-6, trieu: 1e-3, ty: 1 };
  const UNIT_L = { dong: 'đồng', nghin: 'nghìn đồng', trieu: 'triệu đồng', ty: 'tỷ đồng' };
  function unitHint(text) {
    const t = norm(String(text || '').slice(0, 4000).split('\n').filter((l) => /don vi|dvt/i.test(norm(l))).join(' '));
    if (!t) return null;
    if (/(don vi|dvt)\s*(tinh)?\s*(la)?\s*(ty|ti)\b/.test(t)) return 'ty';
    if (/(don vi|dvt)\s*(tinh)?\s*(la)?\s*(trieu|tr)\b/.test(t)) return 'trieu';
    if (/(don vi|dvt)\s*(tinh)?\s*(la)?\s*(nghin|ngan)\b/.test(t)) return 'nghin';
    if (/(don vi|dvt)\s*(tinh)?\s*(la)?\s*(dong|vnd)\b/.test(t)) return 'dong';
    return null;
  }

  // ---------- 1) Báo cáo tài chính ----------
  // [khóa, báo cáo, mẫu nhãn đã chuẩn hóa (khớp trọn nhãn), lấy giá trị tuyệt đối?]
  const DICT = [
    ['revenue', 'is', [/^doanh thu thuan( ve ban hang( va cung cap dich vu)?)?$/, /^doanh thu thuan hoat dong kinh doanh$/], false],
    ['revenueGross', 'is', [/^(tong )?doanh thu ban hang va cung cap dich vu$/, /^doanh thu ban hang$/], false],
    ['deductions', 'is', [/^cac khoan giam tru( doanh thu)?$/], true],
    ['cogs', 'is', [/^gia von hang ban( va dich vu cung cap)?$/], true],
    ['grossProfit', 'is', [/^loi nhuan gop( ve ban hang( va cung cap dich vu)?)?$/], false],
    ['finIncome', 'is', [/^doanh thu (hoat dong )?tai chinh$/], false],
    ['finExp', 'is', [/^chi phi tai chinh$/], true],
    ['interestExp', 'is', [/^(trong do )?chi phi lai vay$/, /^chi phi lai vay va phi$/], true],
    ['sellingExp', 'is', [/^chi phi ban hang$/], true],
    ['adminExp', 'is', [/^chi phi quan ly doanh nghiep$/], true],
    ['opProfit', 'is', [/^loi nhuan thuan tu hoat dong kinh doanh$/], false],
    ['otherIncome', 'is', [/^thu nhap khac$/], false],
    ['otherExp', 'is', [/^chi phi khac$/], true],
    ['otherNet', 'is', [/^loi nhuan khac$/, /^lai lo khac$/], false],
    ['pbt', 'is', [/^tong loi nhuan ke toan truoc thue$/, /^(tong )?loi nhuan truoc thue$/], false],
    ['taxCur', 'is', [/^chi phi thue (tndn|thu nhap doanh nghiep) hien hanh$/], false],
    ['taxDef', 'is', [/^chi phi thue (tndn|thu nhap doanh nghiep) hoan lai$/, /^thu nhap thue (tndn|thu nhap doanh nghiep) hoan lai$/], false],
    ['tax', 'is', [/^(chi phi )?thue (tndn|thu nhap doanh nghiep)$/], false],
    ['npat', 'is', [/^loi nhuan sau thue( (tndn|thu nhap doanh nghiep))?$/, /^tong loi nhuan sau thue$/], false],
    ['npatParent', 'is', [/^(loi nhuan sau thue |loi ich |lnst )?(cua )?(cac )?(co dong )?(cua )?cong ty me$/], false],
    ['cash', 'bs', [/^tien va (cac khoan )?tuong duong tien$/], false],
    ['stInvest', 'bs', [/^(cac khoan )?dau tu tai chinh ngan han$/], false],
    ['receivables', 'bs', [/^phai thu (ngan han )?(cua )?khach hang( ngan han)?$/, /^(cac khoan )?phai thu ngan han$/], false],
    ['inventory', 'bs', [/^hang ton kho( thuan)?$/], false],
    ['currentAssets', 'bs', [/^tai san ngan han$/, /^tai san luu dong va dau tu ngan han$/], false],
    ['ppe', 'bs', [/^tai san co dinh$/], false],
    ['cip', 'bs', [/^tai san do dang dai han$/, /^chi phi xay dung co ban do dang$/], false],
    ['ltInvest', 'bs', [/^(cac khoan )?dau tu tai chinh dai han$/], false],
    ['nonCurrentAssets', 'bs', [/^tai san dai han$/, /^tai san co dinh va dau tu dai han$/], false],
    ['totalAssets', 'bs', [/^tong (cong )?tai san$/], false],
    ['payables', 'bs', [/^phai tra (cho )?nguoi ban( ngan han)?$/], false],
    ['stDebt', 'bs', [/^vay va no thue tai chinh ngan han$/, /^vay va (no|thue tai chinh) ngan han$/, /^vay ngan han$/], false],
    ['currentLiab', 'bs', [/^no ngan han$/], false],
    ['ltDebt', 'bs', [/^vay va no thue tai chinh dai han$/, /^vay va (no|thue tai chinh) dai han$/, /^vay dai han$/], false],
    ['nonCurrentLiab', 'bs', [/^no dai han$/], false],
    ['totalLiab', 'bs', [/^(tong )?no phai tra$/], false],
    ['equityTotal', 'bs', [/^(tong )?von chu so huu$/], false],
    ['minority', 'bs', [/^loi ich (cua )?(cac )?(co dong )?(khong kiem soat|thieu so)$/], false],
    ['capital', 'bs', [/^von gop cua chu so huu$/, /^von dau tu cua chu so huu$/, /^von co phan$/, /^von dieu le$/], false],
    ['totalSources', 'bs', [/^tong (cong )?nguon von$/], false],
    ['da', 'cf', [/^khau hao/], true],
    ['cfo', 'cf', [/^luu chuyen tien thuan (tu|trong) (cac )?hoat dong (san xuat )?kinh doanh$/], false],
    ['capex', 'cf', [/^tien chi (de |cho )?mua sam xay dung/], true],
    ['cfi', 'cf', [/^luu chuyen tien thuan (tu|trong) (cac )?hoat dong dau tu$/], false],
    ['cff', 'cf', [/^luu chuyen tien thuan (tu|trong) (cac )?hoat dong tai chinh$/], false],
    ['dividendsPaid', 'cf', [/^co tuc loi nhuan da tra cho chu so huu$/, /^co tuc da tra/], true],
  ];
  const FIN_SECTOR = /thu nhap lai thuan|cho vay khach hang|tien gui tai nhnn|doanh thu phi bao hiem|lai tu cac tai san tai chinh ghi nhan thong qua lai lo/;

  /* Đọc một bảng (KQKD / CĐKT / LCTT). kind: 'is' | 'bs' | 'cf'. */
  function parseStatement(text, kind, numFmt) {
    const rows = toRows(text), out = { kind, periods: [], items: {}, unmatched: [], warnings: [], errors: [], fmt: null, unitHint: unitHint(text), rows: rows.length, sector: false };
    if (!rows.length) return out;
    let hi = -1, cols = [];
    for (let i = 0; i < Math.min(rows.length, 40) && hi < 0; i++) {
      const ps = rows[i].map((c, j) => ({ j, p: parsePeriod(c) })).filter((x) => x.p);
      if (!ps.length) continue;
      const others = rows[i].filter((c, j) => c && !ps.some((x) => x.j === j) && parseNum(c, 'vi') !== null);
      if (!others.length) { hi = i; cols = ps; }
    }
    if (hi < 0) { out.errors.push('Không tìm thấy hàng tiêu đề kỳ báo cáo (ví dụ: 2023, 2024 hoặc Q1/2024, Quý 1/2024). Hãy copy cả hàng tiêu đề của bảng.'); return out; }
    // Kỳ trùng (vd. 2 cột cùng năm): giữ cột đầu
    const seen = new Set(); cols = cols.filter((x) => (seen.has(x.p.key) ? false : seen.add(x.p.key)));
    out.periods = cols.map((x) => x.p);
    const data = rows.slice(hi + 1);
    const det = detectNumFormat([].concat(...data.map((r) => cols.map((x) => r[x.j] || ''))));
    out.fmt = numFmt === 'vi' || numFmt === 'en' ? numFmt : det.fmt;
    out.fmtSure = numFmt === 'vi' || numFmt === 'en' || det.sure; out.votes = det;
    const dict = DICT.filter((d) => d[1] === kind);
    data.forEach((r) => {
      const label = r.find((c) => /[a-zà-ỹđ]{2,}/i.test(c) && !parsePeriod(c));
      if (!label) return;
      const n = norm(label);
      if (FIN_SECTOR.test(n)) out.sector = true;
      const vals = {}; let any = false;
      cols.forEach((x) => { const v = parseNum(r[x.j], out.fmt); vals[x.p.key] = v; if (v !== null) any = true; });
      const d = dict.find((dd) => dd[2].some((rx) => rx.test(n)));
      if (!d) { if (any) out.unmatched.push(label); return; }
      // Mẫu nhãn xếp trước được ưu tiên (vd. "Phải thu ngắn hạn của khách hàng" hơn dòng tổng "Các khoản phải thu ngắn hạn");
      // cùng mẫu thì lấy dòng đầu tiên (thường là dòng tổng của nhóm)
      const pri = d[2].findIndex((rx) => rx.test(n)), old = out.items[d[0]];
      if (old && old.pri <= pri) return;
      if (old) out.unmatched.push(old.label);
      if (d[3]) Object.keys(vals).forEach((k) => { if (vals[k] !== null) vals[k] = Math.abs(vals[k]); });
      out.items[d[0]] = { label: String(label).trim(), vals, pri };
    });
    return out;
  }

  const sumOk = (a, b, tol) => isNum(a) && isNum(b) && Math.abs(a - b) <= Math.max(Math.abs(a), Math.abs(b)) * (tol || 0.005) + 1e-9;
  /* Gộp 3 bảng → giá trị theo từ điển FS_KEYS (đơn vị tỷ đồng). opts: { unit: 'auto'|'dong'|'nghin'|'trieu'|'ty', numFmt: 'auto'|'vi'|'en' } */
  function buildFinancials(src, opts) {
    opts = opts || {};
    const st = { is: parseStatement(src.is, 'is', opts.numFmt), bs: parseStatement(src.bs, 'bs', opts.numFmt), cf: parseStatement(src.cf, 'cf', opts.numFmt) };
    // Bảng nào không tự nhận được kiểu số (mọi số chỉ có một nhóm 3 chữ số) thì theo kiểu số của các bảng còn lại
    if (opts.numFmt !== 'vi' && opts.numFmt !== 'en') {
      const tv = ['is', 'bs', 'cf'].reduce((a, k) => ({ vi: a.vi + (st[k].votes ? st[k].votes.vi : 0), en: a.en + (st[k].votes ? st[k].votes.en : 0) }), { vi: 0, en: 0 });
      if (tv.vi !== tv.en) { const g = tv.en > tv.vi ? 'en' : 'vi'; ['is', 'bs', 'cf'].forEach((k) => { if (st[k].fmt && !st[k].fmtSure) { st[k] = parseStatement(src[k], k, g); st[k].fmtSure = true; } }); }
    }
    const errors = [], warns = [];
    if (!String(src.is || '').trim()) errors.push('Chưa dán Báo cáo kết quả kinh doanh.');
    if (!String(src.bs || '').trim()) errors.push('Chưa dán Bảng cân đối kế toán.');
    ['is', 'bs', 'cf'].forEach((k) => { if (String(src[k] || '').trim()) st[k].errors.forEach((e) => errors.push({ is: 'KQKD', bs: 'CĐKT', cf: 'LCTT' }[k] + ': ' + e)); });
    if (st.is.sector || st.bs.sector) errors.push('Đây có vẻ là BCTC ngân hàng / công ty chứng khoán / bảo hiểm. Hệ thống hiện chỉ hỗ trợ mẫu BCTC doanh nghiệp phi tài chính (VAS B01, B02, B03-DN).');
    // Kỳ: lấy theo KQKD; kỳ của CĐKT ghi theo ngày 31/12 được hiểu là năm (hoặc Q4 nếu dữ liệu theo quý)
    const quarterly = st.is.periods.some((p) => p.q && !p.date);
    const keyOf = (p) => (quarterly && p.date && !/Q/.test(p.key) ? p.y + 'Q4' : p.key);
    const periods = st.is.periods.map(keyOf).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
    if (!periods.length && !errors.length) errors.push('Không đọc được kỳ báo cáo nào từ KQKD.');
    if (periods.some((p) => /Q/.test(p)) && periods.some((p) => !/Q/.test(p))) errors.push('Bảng có lẫn kỳ năm và kỳ quý. Hãy dán riêng dữ liệu năm hoặc dữ liệu quý.');
    // Đơn vị
    const hint = st.is.unitHint || st.bs.unitHint || st.cf.unitHint || unitHint(src.note);
    let unit = UNIT_F[opts.unit] ? opts.unit : null, unitWhy = 'Người dùng chọn';
    if (!unit && hint) { unit = hint; unitWhy = 'Đọc từ dòng "Đơn vị" trong bảng dán'; }
    if (!unit) {
      const ta = st.bs.items.totalAssets || st.is.items.revenue, mx = ta ? Math.max(...Object.values(ta.vals).filter(isNum).map(Math.abs)) : NaN;
      unit = mx >= 5e10 ? 'dong' : mx >= 5e4 ? 'trieu' : 'ty';
      unitWhy = isNum(mx) ? 'Ước đoán theo độ lớn của ' + (st.bs.items.totalAssets ? 'tổng tài sản' : 'doanh thu') + ' (' + mx.toLocaleString('vi-VN') + ') — HÃY KIỂM TRA LẠI' : 'Mặc định';
      if (isNum(mx)) warns.push('Đơn vị được ước đoán là ' + UNIT_L[unit] + ' theo độ lớn số liệu. Nếu sai, chọn lại đơn vị rồi bấm "Đọc dữ liệu".');
    }
    const f = UNIT_F[unit];
    ['is', 'bs', 'cf'].forEach((k) => { if (String(src[k] || '').trim() && st[k].fmt && !st[k].fmtSure) warns.push({ is: 'KQKD', bs: 'CĐKT', cf: 'LCTT' }[k] + ': không chắc kiểu số (dấu chấm/phẩy) — đang hiểu theo ' + (st[k].fmt === 'vi' ? '1.234,5 (Việt Nam)' : '1,234.5 (quốc tế)') + '.'); });
    // Giá trị theo kỳ (tỷ đồng)
    const raw = {}, from = {};
    ['is', 'bs', 'cf'].forEach((k) => Object.entries(st[k].items).forEach(([key, it]) => {
      const byP = {}; Object.entries(it.vals).forEach(([pk, v]) => { const p = st[k].periods.find((x) => x.key === pk); byP[p ? keyOf(p) : pk] = v; });
      raw[key] = periods.map((p) => (isNum(byP[p]) ? byP[p] * f : null)); from[key] = it.label;
    }));
    const V = {}, SRC = {}, NOTE = {};
    const FS = NFT.data.FS_KEYS;
    const has = (k) => raw[k] && raw[k].some(isNum);
    FS.forEach(([k]) => { if (has(k)) { V[k] = raw[k].slice(); SRC[k] = 'paste'; NOTE[k] = 'Dòng "' + from[k] + '"'; } });
    const derive = (k, fn, note, ifMissing = true) => {
      if (ifMissing && V[k] && V[k].every(isNum)) return;
      const vals = periods.map((_, j) => { const cur = V[k] ? V[k][j] : null; if (isNum(cur)) return cur; const v = fn(j); return isNum(v) ? v : null; });
      if (vals.some(isNum)) { const was = !!V[k]; V[k] = vals; SRC[k] = was ? 'mixed' : 'derived'; NOTE[k] = (was ? NOTE[k] + '; kỳ thiếu ' : '') + 'suy ra: ' + note; }
    };
    const R = (k, j) => (raw[k] ? raw[k][j] : null), Vv = (k, j) => (V[k] ? V[k][j] : null);
    derive('revenue', (j) => (isNum(R('revenueGross', j)) ? R('revenueGross', j) - (R('deductions', j) || 0) : null), 'Doanh thu bán hàng − Các khoản giảm trừ');
    derive('cogs', (j) => (isNum(Vv('revenue', j)) && isNum(R('grossProfit', j)) ? Vv('revenue', j) - R('grossProfit', j) : null), 'Doanh thu thuần − Lợi nhuận gộp');
    derive('otherNet', (j) => (isNum(R('otherIncome', j)) && isNum(R('otherExp', j)) ? R('otherIncome', j) - R('otherExp', j) : null), 'Thu nhập khác − Chi phí khác');
    // Thuế: ưu tiên đẳng thức LNTT − LNST (luôn đúng dấu); đối chiếu với dòng thuế nếu có
    if (has('pbt') && has('npat')) {
      const t = periods.map((_, j) => (isNum(R('pbt', j)) && isNum(R('npat', j)) ? R('pbt', j) - R('npat', j) : null));
      const pasted = periods.map((_, j) => (isNum(R('tax', j)) ? R('tax', j) : isNum(R('taxCur', j)) ? R('taxCur', j) + (R('taxDef', j) || 0) : null));
      periods.forEach((p, j) => { if (isNum(t[j]) && isNum(pasted[j]) && !sumOk(Math.abs(t[j]), Math.abs(pasted[j]), 0.01)) warns.push(p + ': Thuế TNDN trên bảng (' + fmtB(pasted[j]) + ') khác LNTT − LNST (' + fmtB(t[j]) + ') — dùng LNTT − LNST.'); });
      V.tax = t; SRC.tax = 'derived'; NOTE.tax = 'suy ra: LNTT − LNST (đẳng thức kế toán)';
    } else derive('tax', (j) => (isNum(R('tax', j)) ? R('tax', j) : isNum(R('taxCur', j)) ? R('taxCur', j) + (R('taxDef', j) || 0) : null), 'Thuế hiện hành + hoãn lại');
    if (!has('npatParent') && has('npat')) { V.npatParent = V.npat.slice(); SRC.npatParent = 'derived'; NOTE.npatParent = 'suy ra: không có dòng "cổ đông công ty mẹ" → coi như bằng LNST (doanh nghiệp không có công ty con)'; warns.push('Không thấy dòng "LNST của cổ đông công ty mẹ" → tạm lấy bằng LNST. Nếu doanh nghiệp có công ty con, hãy dán đủ bảng KQKD.'); }
    if (!has('interestExp') && has('finExp')) warns.push('Không thấy dòng "Chi phí lãi vay" — hãy nhập tay (thường ghi trong dòng "Trong đó: Chi phí lãi vay" ngay dưới Chi phí tài chính).');
    // Cân đối kế toán: VCSH công ty mẹ = VCSH − lợi ích CĐKKS nếu lợi ích CĐKKS đã nằm trong VCSH (mẫu VAS 200)
    if (has('equityTotal')) {
      const min = periods.map((_, j) => R('minority', j) || 0);
      const inside = periods.map((_, j) => isNum(R('totalAssets', j)) && isNum(R('totalLiab', j)) && isNum(R('equityTotal', j)) && sumOk(R('totalAssets', j), R('totalLiab', j) + R('equityTotal', j)));
      V.equity = periods.map((_, j) => (isNum(R('equityTotal', j)) ? R('equityTotal', j) - (inside[j] ? min[j] : 0) : null));
      SRC.equity = 'derived'; NOTE.equity = has('minority') ? 'suy ra: Vốn chủ sở hữu − Lợi ích CĐ không kiểm soát (mẫu VAS 200: lợi ích CĐKKS nằm trong VCSH)' : 'Dòng "' + from.equityTotal + '" (không có lợi ích CĐ không kiểm soát)';
      if (!has('minority')) { V.minority = periods.map(() => 0); SRC.minority = 'derived'; NOTE.minority = 'Không có dòng lợi ích CĐ không kiểm soát → 0'; }
    }
    derive('totalLiab', (j) => (isNum(R('currentLiab', j)) && isNum(R('nonCurrentLiab', j)) ? R('currentLiab', j) + R('nonCurrentLiab', j) : null), 'Nợ ngắn hạn + Nợ dài hạn');
    derive('otherNCA', (j) => { const n = isNum(R('nonCurrentAssets', j)) ? R('nonCurrentAssets', j) : isNum(Vv('totalAssets', j)) && isNum(Vv('currentAssets', j)) ? Vv('totalAssets', j) - Vv('currentAssets', j) : null; return isNum(n) ? n - (Vv('ppe', j) || 0) - (Vv('cip', j) || 0) - (Vv('ltInvest', j) || 0) : null; }, 'Tài sản dài hạn − TSCĐ − XDCB dở dang − Đầu tư dài hạn');
    derive('otherCA', (j) => (isNum(Vv('currentAssets', j)) ? Vv('currentAssets', j) - (Vv('cash', j) || 0) - (Vv('stInvest', j) || 0) - (Vv('receivables', j) || 0) - (Vv('inventory', j) || 0) : null), 'TS ngắn hạn − Tiền − ĐTTC ngắn hạn − Phải thu KH − Hàng tồn kho (phần còn lại)');
    derive('otherCL', (j) => (isNum(Vv('currentLiab', j)) ? Vv('currentLiab', j) - (Vv('payables', j) || 0) - (Vv('stDebt', j) || 0) : null), 'Nợ ngắn hạn − Phải trả người bán − Vay ngắn hạn (phần còn lại)');
    derive('otherNCL', (j) => (isNum(R('nonCurrentLiab', j)) ? R('nonCurrentLiab', j) - (Vv('ltDebt', j) || 0) : null), 'Nợ dài hạn − Vay dài hạn');
    ['stInvest', 'cip', 'ltInvest'].forEach((k) => { if (!V[k] && has('totalAssets')) { V[k] = periods.map(() => 0); SRC[k] = 'derived'; NOTE[k] = 'Không có dòng trên bảng → 0'; } });
    ['stDebt', 'ltDebt'].forEach((k) => { if (!V[k] && has('totalAssets')) { V[k] = periods.map(() => 0); SRC[k] = 'derived'; NOTE[k] = 'Không có dòng vay trên bảng → coi như không có khoản vay (kiểm tra lại)'; warns.push('Không thấy dòng "' + (k === 'stDebt' ? 'Vay và nợ thuê tài chính ngắn hạn' : 'Vay và nợ thuê tài chính dài hạn') + '" → tạm coi bằng 0.'); } });
    // Số cổ phiếu: Vốn góp (tỷ đồng) ÷ mệnh giá 10.000 đ → triệu cổ phiếu
    if (has('capital')) { V.shares = periods.map((_, j) => (isNum(R('capital', j)) ? R('capital', j) * 100 : null)); SRC.shares = 'derived'; NOTE.shares = 'suy ra: Vốn góp của chủ sở hữu ÷ mệnh giá 10.000 đ (chưa trừ cổ phiếu quỹ) — kiểm tra với số cổ phiếu lưu hành thực tế'; }
    // Kiểm tra cân đối
    const checks = [];
    const chk = (name, a, b, tol) => periods.forEach((p, j) => { const x = a(j), y = b(j); if (isNum(x) && isNum(y)) checks.push({ name, p, a: x, b: y, ok: sumOk(x, y, tol) }); });
    chk('Tổng tài sản = Tổng nguồn vốn', (j) => R('totalAssets', j), (j) => R('totalSources', j));
    chk('Tổng tài sản = Nợ phải trả + VCSH (+ lợi ích CĐKKS)', (j) => Vv('totalAssets', j), (j) => (isNum(Vv('totalLiab', j)) && isNum(Vv('equity', j)) ? Vv('totalLiab', j) + Vv('equity', j) + (Vv('minority', j) || 0) : null));
    chk('Tài sản ngắn hạn + dài hạn = Tổng tài sản', (j) => (isNum(R('currentAssets', j)) && isNum(R('nonCurrentAssets', j)) ? R('currentAssets', j) + R('nonCurrentAssets', j) : null), (j) => R('totalAssets', j));
    chk('Doanh thu thuần − Giá vốn = Lợi nhuận gộp', (j) => (isNum(Vv('revenue', j)) && isNum(Vv('cogs', j)) ? Vv('revenue', j) - Vv('cogs', j) : null), (j) => R('grossProfit', j), 0.01);
    chk('LNST = LNTT − Thuế', (j) => Vv('npat', j), (j) => (isNum(Vv('pbt', j)) && isNum(Vv('tax', j)) ? Vv('pbt', j) - Vv('tax', j) : null), 0.001);
    checks.filter((c) => !c.ok).forEach((c) => warns.push(c.p + ': ' + c.name + ' lệch (' + fmtB(c.a) + ' so với ' + fmtB(c.b) + ' tỷ). Có thể thiếu dòng hoặc copy nhầm cột.'));
    const missing = FS.filter(([k, , req]) => req && !(V[k] && V[k].every(isNum))).map(([k, l]) => ({ key: k, label: l, partial: !!(V[k] && V[k].some(isNum)) }));
    const unmatched = [].concat(st.is.unmatched, st.bs.unmatched, st.cf.unmatched);
    return { periods, unit, unitWhy, values: V, src: SRC, note: NOTE, missing, checks, errors, warns, unmatched, statements: st, fmt: { is: st.is.fmt, bs: st.bs.fmt, cf: st.cf.fmt } };
  }
  function fmtB(x) { return isNum(x) ? x.toLocaleString('vi-VN', { maximumFractionDigits: 2 }) : 'N/A'; }

  /* Chuyển kết quả + ô người dùng nhập tay (overrides: {key: [v theo kỳ] (tỷ)}) thành CSV chuẩn của từ điển dữ liệu. */
  function toCSV(b, overrides) {
    const ov = overrides || {};
    const lines = ['item,' + b.periods.join(',')];
    NFT.data.FS_KEYS.forEach(([k]) => {
      const vals = b.periods.map((_, j) => { const o = ov[k] && ov[k][j]; if (isNum(o)) return o; const v = b.values[k] ? b.values[k][j] : null; return isNum(v) ? v : null; });
      if (vals.some(isNum)) lines.push(k + ',' + vals.map((v) => (isNum(v) ? +v.toFixed(6) : '')).join(','));
    });
    return lines.join('\n');
  }
  /* Nhập BCTC dán: trả về { company, errors, warns, built }. Kiểm tra cuối cùng do NFT.data.importFinancials thực hiện. */
  function importFinancialsPaste(srcText, opts, meta, overrides) {
    const b = buildFinancials(srcText, opts);
    if (b.errors.length) return { errors: b.errors, warns: b.warns, built: b };
    const tk = String((meta && meta.ticker) || '').trim().toUpperCase();
    if (!/^[A-Z0-9]{2,10}$/.test(tk)) return { errors: ['Nhập mã doanh nghiệp (2–10 ký tự chữ/số, ví dụ ABC).'], warns: b.warns, built: b };
    const ov = overrides || {};
    const stillMissing = b.missing.filter((m) => !(ov[m.key] && b.periods.every((_, j) => isNum(ov[m.key][j]) || (b.values[m.key] && isNum(b.values[m.key][j])))));
    if (stillMissing.length) return { errors: stillMissing.map((m) => 'Thiếu khoản mục bắt buộc: ' + m.label + (m.partial ? ' (thiếu ở một số kỳ)' : '') + ' — nhập tay vào bảng xem trước.'), warns: b.warns, built: b };
    const r = NFT.data.importFinancials(toCSV(b, ov), tk, meta.name, meta.price);
    if (r.company) r.company.periods.forEach((p) => { p.__src = 'Dán từ bảng · ' + tk + ' · ' + p.__period + ' (người dùng cung cấp, đơn vị gốc ' + UNIT_L[b.unit] + ')'; p.__kind = 'IMPORTED'; });
    return { company: r.company, errors: r.errors || [], warns: b.warns.concat(r.warns || []), built: b };
  }

  // ---------- 2) Lịch sử giá ----------
  function parsePrices(text, opts) {
    opts = opts || {};
    let rows = toRows(text);
    const errors = [], warns = [];
    const isDateCell = (c) => /^\d{1,2}[/\-.]\d{1,2}[/\-.]\d{4}$|^\d{4}-\d{1,2}-\d{1,2}/.test(String(c || '').trim());
    const hi = rows.findIndex((r) => r.some((c) => /^(ngay|date|thoi gian|time|phien)\b/.test(norm(c))));
    if (hi < 0) return { errors: ['Không tìm thấy hàng tiêu đề có cột "Ngày". Hãy copy cả hàng tiêu đề của bảng giá.'], warns, bars: [] };
    let head = rows[hi].map(norm);
    // Tiêu đề 2 tầng (vd. "GD khớp lệnh" / "KL", "GT"): ghép tầng dưới vào
    const next = rows[hi + 1];
    if (next && !next.some(isDateCell) && next.some((c) => /^(kl|gt|khoi luong|gia tri)$/.test(norm(c)))) {
      const width = Math.max(...rows.slice(hi + 2, hi + 12).map((r) => r.length), head.length);
      const sub = next.map(norm), merged = [];
      if (sub.length >= width - 1 && !sub[0]) { let last = ''; for (let j = 0; j < width; j++) { if (head[j]) last = head[j]; merged.push(sub[j] ? (head[j] || last) + ' ' + sub[j] : head[j] || ''); } }
      else {
        // Ô gộp (colspan) khi copy thường mất vị trí: gán lần lượt KL, GT cho từng nhóm "khớp lệnh" / "thỏa thuận"
        const subs = sub.filter(Boolean), isGrp = (h) => /khop lenh|thoa thuan|giao dich|^gd\b/.test(h) && !/\b(kl|gt)\b|khoi luong|gia tri/.test(h);
        let si = 0, lastG = null;
        head.forEach((h) => {
          if (isGrp(h)) { merged.push(h + ' ' + (subs[si++] || '')); lastG = h; if (head.length < width) merged.push(h + ' ' + (subs[si++] || '')); }
          else if (!h && lastG) { merged.push(lastG + ' ' + (subs[si++] || '')); }
          else { merged.push(h); lastG = null; }
        });
      }
      head = merged.map((h) => h.trim()); rows = rows.slice(0, hi + 1).concat(rows.slice(hi + 2));
    }
    const find = (rxs, not) => { for (const rx of rxs) { const j = head.findIndex((h) => rx.test(h) && !(not && not.test(h))); if (j >= 0) return j; } return -1; };
    const ix = {
      d: find([/^(ngay|date|thoi gian|time|phien)\b/]),
      adj: find([/dieu chinh|^adj/]),
      c: find([/^(gia )?dong cua$/, /^close$/, /^gia dong cua/, /dong cua/, /^gia khop$/, /^gia$/], /dieu chinh/),
      o: find([/mo cua/, /^open$/, /^gia mo/]),
      h: find([/cao nhat/, /^cao$/, /^high$/]),
      l: find([/thap nhat/, /^thap$/, /^low$/]),
      v: find([/khop lenh kl$/, /^kl khop lenh$/, /khoi luong khop/, /^tong kl$/, /^khoi luong$/, /^kl$/, /^volume$/, /^vol$/, /khoi luong/, /\bkl\b/], /thoa thuan|gia tri|\bgt\b/),
    };
    if (ix.c < 0 && ix.adj >= 0) { ix.c = ix.adj; warns.push('Không có cột "Giá đóng cửa" → dùng cột giá điều chỉnh.'); }
    if (ix.d < 0 || ix.c < 0) return { errors: ['Cần tối thiểu cột Ngày và Giá đóng cửa. Đã thấy các cột: ' + head.filter(Boolean).join(' | ')], warns, bars: [] };
    if (ix.v < 0) errors.push('Không tìm thấy cột khối lượng (KL khớp lệnh / Khối lượng). Hãy copy cả cột khối lượng — các chỉ báo kỹ thuật và thanh khoản cần cột này.');
    const data = rows.slice(hi + 1).filter((r) => isDateCell(r[ix.d]));
    if (!data.length) errors.push('Không có dòng dữ liệu nào có ngày hợp lệ (dd/mm/yyyy hoặc yyyy-mm-dd).');
    if (errors.length) return { errors, warns, bars: [] };
    const cellsNum = [].concat(...data.map((r) => [ix.c, ix.o, ix.h, ix.l, ix.v, ix.adj].filter((j) => j >= 0).map((j) => r[j] || '')));
    const det = detectNumFormat(cellsNum), fmt = opts.numFmt === 'vi' || opts.numFmt === 'en' ? opts.numFmt : det.fmt;
    const toIso = (s) => { s = String(s).trim(); let m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(s); if (m) return m[1] + '-' + m[2].padStart(2, '0') + '-' + m[3].padStart(2, '0'); m = /^(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{4})$/.exec(s); return m && +m[2] <= 12 && +m[1] <= 31 ? m[3] + '-' + m[2].padStart(2, '0') + '-' + m[1].padStart(2, '0') : null; };
    let bars = data.map((r) => {
      const g = (j) => (j >= 0 ? parseNum(r[j], fmt) : null);
      return { d: toIso(r[ix.d]), o: g(ix.o), h: g(ix.h), l: g(ix.l), c: g(ix.c), v: g(ix.v), adj: g(ix.adj) };
    }).filter((b) => b.d && isNum(b.c));
    // Đơn vị giá: dữ liệu hệ thống dùng đồng/cổ phiếu
    const cs = bars.map((b) => b.c).sort((a, b) => a - b), med = cs[Math.floor(cs.length / 2)];
    let unit = opts.unit === 'dong' || opts.unit === 'nghin' ? opts.unit : med < 1000 ? 'nghin' : 'dong';
    const uWhy = opts.unit === 'dong' || opts.unit === 'nghin' ? 'Người dùng chọn' : 'Ước đoán: giá trung vị ' + fmtB(med) + (unit === 'nghin' ? ' < 1.000 → nghìn đồng (nhân 1.000)' : ' ≥ 1.000 → đồng');
    const k = unit === 'nghin' ? 1000 : 1;
    let filled = 0, adjUsed = false;
    bars.forEach((b) => {
      if (opts.adjusted && isNum(b.adj) && b.c > 0) { const r = b.adj / b.c; ['o', 'h', 'l'].forEach((x) => { if (isNum(b[x])) b[x] *= r; }); b.c = b.adj; adjUsed = true; }
      if (!isNum(b.o) || !isNum(b.h) || !isNum(b.l)) { filled++; if (!isNum(b.o)) b.o = b.c; if (!isNum(b.h)) b.h = Math.max(b.o, b.c); if (!isNum(b.l)) b.l = Math.min(b.o, b.c); }
      ['o', 'h', 'l', 'c'].forEach((x) => { b[x] = Math.round(b[x] * k * 100) / 100; });
      if (isNum(b.v)) b.v = Math.abs(b.v);
      delete b.adj;
    });
    if (opts.adjusted && !adjUsed) warns.push('Đã chọn dùng giá điều chỉnh nhưng bảng không có cột "Giá điều chỉnh" → dùng giá đóng cửa.');
    if (adjUsed) warns.push('Đã dùng giá điều chỉnh: Mở/Cao/Thấp được nhân cùng hệ số (giá điều chỉnh ÷ giá đóng cửa) của từng phiên.');
    if (filled) warns.push(filled + ' phiên thiếu giá Mở/Cao/Thấp → tạm lấy theo giá đóng cửa. Chỉ báo dùng biên độ (ATR, Bollinger theo High/Low) sẽ kém chính xác.');
    bars.sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : 0));
    const dedup = []; let dup = 0;
    bars.forEach((b) => { if (dedup.length && dedup[dedup.length - 1].d === b.d) dup++; else dedup.push(b); });
    if (dup) warns.push('Bỏ ' + dup + ' dòng trùng ngày.');
    bars = dedup;
    const issues = NFT.engine.technical.validateOHLCV(bars);
    if (issues.length > Math.max(3, bars.length * 0.02)) return { errors: ['Quá nhiều dòng lỗi (' + issues.length + '). Kiểm tra lại cột hoặc kiểu số.'].concat(issues.slice(0, 8)), warns, bars: [] };
    if (bars.length < 30) warns.push('Chỉ có ' + bars.length + ' phiên — nhiều chỉ báo (MA50, MA200, RSI…) cần chuỗi dài hơn.');
    return { bars, errors: [], warns: warns.concat(issues.slice(0, 10)), unit, unitWhy: uWhy, fmt, columns: Object.fromEntries(Object.entries(ix).map(([kk, j]) => [kk, j >= 0 ? head[j] : null])) };
  }

  // ---------- 3) Hồ sơ khách hàng ----------
  const IDENTITY = /^ten$|^(ho va ten|ho ten|ten khach hang|ten kh|khach hang|cccd|cmnd|cmt|can cuoc|so can cuoc|ho chieu|so dien thoai|dien thoai|sdt|so dt|di dong|email|e mail|thu dien tu|dia chi|noi o|ngay sinh|nam sinh|so tai khoan|stk|tai khoan ngan hang|ma so thue|mst|zalo|facebook)\b/;
  // [mẫu nhãn, đích, kiểu] kiểu: amt (triệu), int, months, pct, text, tol, stab
  const CFIELDS = [
    [/^ma (ho so|khach hang|kh)$/, 'C.id', 'text'],
    [/^tuoi( hien tai)?$/, 'C.age', 'int'],
    [/^nghe nghiep|^cong viec$/, 'C.job', 'text'],
    [/^(so )?nguoi phu thuoc|^so con$/, 'C.dependents', 'int'],
    [/^(tong )?thu nhap( rong| sau thue)?( hang thang| moi thang| thang| \/ thang)?( sau thue| rong)?$|^luong( hang thang)?$/, 'C.income', 'amt'],
    [/^chi (tieu |phi )?thiet yeu/, 'C.essential', 'amt'],
    [/^chi (tieu |phi )?(linh hoat|khong thiet yeu|tuy y|giai tri|mua sam)/, 'C.discretionary', 'amt'],
    [/^(so tien )?tra no( hang thang| moi thang| \/ thang)?$|^tien tra no|^tra gop|^tra no vay/, 'C.debtPayment', 'amt'],
    [/^(muc tieu )?quy (du phong|khan cap)( muc tieu)?( thang| so thang)?$|^so thang quy du phong/, 'C.emergencyTarget', 'months'],
    [/^(do )?on dinh (cua )?thu nhap|^tinh chat thu nhap|^loai thu nhap/, 'EF.stability', 'stab'],
    [/^(ten )?muc tieu( tai chinh)?( chinh)?$/, 'goal.name', 'text'],
    [/^(chi phi|gia tri|so tien|ngan sach) (cho )?muc tieu|^muc tieu can/, 'goal.cost', 'amt'],
    [/^(thoi gian|so nam)( den| dat| thuc hien)? muc tieu|^muc tieu sau/, 'goal.years', 'int'],
    [/^(da )?tich luy (cho )?muc tieu|^so tien da co cho muc tieu/, 'goal.current', 'amt'],
    [/^tuoi (nghi huu|ve huu)/, 'RT.retireAge', 'int'],
    [/^tuoi tho|^song den tuoi/, 'RT.lifeExp', 'int'],
    [/^chi (tieu )?(khi |luc )?(nghi huu|ve huu)/, 'RT.spend', 'amt'],
    [/^luong huu|^luong huu du kien/, 'RT.pension', 'amt'],
    [/^(da )?tich luy (cho )?(huu tri|nghi huu)( hien co| hien tai)?$|^quy huu tri( hien co)?$/, 'RT.current', 'amt'],
    [/^(tich luy|tiet kiem|dong gop) (huu tri|cho huu tri|nghi huu)( hang thang| moi thang)?/, 'RT.monthly', 'amt'],
    [/^(so tien )?bao hiem (nhan tho )?hien co|^so tien bao hiem|^menh gia bao hiem|^bao hiem nhan tho$/, 'INS.existing', 'amt'],
    [/^(chi phi |quy )?giao duc (con|cho con)/, 'INS.education', 'amt'],
    [/^(khau vi|muc chap nhan|muc do chap nhan|kha nang chap nhan|thai do voi) rui ro/, 'A.tol', 'tol'],
    [/^muc tieu dau tu/, 'P.objectives', 'text'],
    [/^(rang buoc|han che|yeu cau dac biet)/, 'P.unique', 'text'],
  ];
  const ASSET = /tien mat|tien gui|tiet kiem|chung chi quy|ccq|co phieu|trai phieu|vang|bat dong san|can ho|nha |^nha$|dat |^dat$|o to|xe |^xe$|tai san|ngoai te|quy huu tri tu nguyen|gia tri hoan lai/;
  const LIQUID = /tien mat|tien gui|tiet kiem|thanh toan|ngoai te/;
  const LIAB = /^(no|vay|du no)\b|the tin dung|vay mua|vay tieu dung|vay ngan hang|du no/;
  /* Số tiền → triệu đồng. Có đơn vị thì theo đơn vị; không có: ≥ 100.000 hiểu là đồng, còn lại là triệu. */
  function parseAmount(s) {
    const t0 = String(s || '').toLowerCase().replace(/đ/g, 'd').normalize('NFD').replace(/[̀-ͯ]/g, '');
    const m = /(-?[\d.,]+)\s*(ty|ti|trieu|tr|nghin|ngan|k|dong|vnd|d)?\b/.exec(t0.replace(/\s+(?=[\d])/g, ''));
    if (!m) return null;
    let n = m[1];
    const groups = /^-?\d{1,3}([.,]\d{3})+$/.test(n) && (n.match(/[.,]/g) || []).every((c, _, a) => c === a[0]);
    if (groups) n = n.replace(/[.,]/g, '');
    else if (/,/.test(n) && /\./.test(n)) n = n.lastIndexOf(',') > n.lastIndexOf('.') ? n.replace(/\./g, '').replace(',', '.') : n.replace(/,/g, '');
    else n = n.replace(',', '.');
    let v = Number(n);
    if (!Number.isFinite(v)) return null;
    const u = m[2] || '';
    if (/^(ty|ti)$/.test(u)) v *= 1000; else if (/^(nghin|ngan|k)$/.test(u)) v /= 1000; else if (/^(dong|vnd|d)$/.test(u)) v /= 1e6;
    else if (!u && Math.abs(v) >= 1e5) return { v: v / 1e6, assumed: 'đồng' };
    return { v, assumed: u ? null : 'triệu' };
  }
  function parsePct(s) { const t = String(s || '').replace(',', '.'); const m = /-?\d+(\.\d+)?/.exec(t); if (!m) return null; const v = +m[0]; return /%/.test(t) || v > 1 ? v / 100 : v; }
  function parseTol(s) {
    const n = norm(s), d = /\b([1-5])\b/.exec(n);
    if (d) return +d[1];
    if (/rat thap|rat than trong|bao toan/.test(n)) return 1;
    if (/rat cao|mao hiem|tich cuc|tan cong/.test(n)) return 5;
    if (/thap|than trong/.test(n)) return 2;
    if (/cao|tang truong/.test(n)) return 4;
    if (/trung binh|can bang|vua phai/.test(n)) return 3;
    return null;
  }
  function parseStab(s) {
    const n = norm(s);
    if (/rat bien dong|tu doanh|tu do|freelance|kinh doanh/.test(n)) return 'unstable';
    if (/bien dong|hoa hong|thuong/.test(n)) return 'variable';
    if (/rat on dinh|hai nguon|2 nguon/.test(n)) return 'stable2';
    if (/on dinh|luong co dinh/.test(n)) return 'stable';
    return null;
  }
  const CLIENT_TEMPLATE = [
    'Mã hồ sơ: KH-001',
    'Tuổi: 35',
    'Nghề nghiệp: Nhân viên văn phòng',
    'Người phụ thuộc: 1',
    'Độ ổn định thu nhập: ổn định',
    'Thu nhập hàng tháng: 40 triệu',
    'Chi thiết yếu: 18 triệu',
    'Chi linh hoạt: 6 triệu',
    'Trả nợ hàng tháng: 7 triệu',
    'Quỹ dự phòng mục tiêu: 6 tháng',
    'Tiền gửi thanh toán: 50 triệu',
    'Tiền gửi tiết kiệm: 200 triệu',
    'Chứng chỉ quỹ: 100 triệu',
    'Cổ phiếu: 80 triệu',
    'Căn hộ: 2,6 tỷ',
    'Vay mua nhà: 900 triệu',
    'Thẻ tín dụng: 15 triệu',
    'Mục tiêu: Mua ô tô',
    'Chi phí mục tiêu: 800 triệu',
    'Thời gian đến mục tiêu: 5 năm',
    'Đã tích lũy cho mục tiêu: 100 triệu',
    'Tuổi nghỉ hưu: 60',
    'Chi tiêu khi nghỉ hưu: 20 triệu',
    'Đã tích lũy cho hưu trí: 50 triệu',
    'Tích lũy hưu trí hàng tháng: 3 triệu',
    'Số tiền bảo hiểm nhân thọ hiện có: 500 triệu',
    'Khẩu vị rủi ro: trung bình',
  ].join('\n');
  /* Đọc hồ sơ dán. Trả về { set: {đường dẫn: giá trị}, assets, liabs, used[], ignored[], unknown[], notes[] } — không giữ giá trị thông tin nhận dạng. */
  function parseClient(text) {
    const out = { set: {}, assets: [], liabs: [], used: [], ignored: [], unknown: [], notes: [] };
    String(text || '').replace(/\r/g, '').split('\n').forEach((line) => {
      line = line.trim().replace(/^[-+•*]\s*/, '');
      if (!line) return;
      const m = /^([^:\t=]{1,80})[:\t=]\s*(.*)$/.exec(line);
      if (!m) { out.unknown.push(line.slice(0, 60)); return; }
      const label = m[1].trim(), val = m[2].trim(), n = norm(label);
      if (IDENTITY.test(n)) { out.ignored.push(label); return; }
      if (!val) return;
      const f = CFIELDS.find(([rx]) => rx.test(n));
      if (f) {
        const [, path, kind] = f; let v = null, shown = '';
        if (kind === 'amt') { const a = parseAmount(val); if (a) { v = Math.round(a.v * 1000) / 1000; shown = v + ' triệu' + (a.assumed === 'đồng' ? ' (hiểu là đồng → triệu)' : a.assumed === 'triệu' ? ' (không ghi đơn vị → hiểu là triệu)' : ''); } }
        else if (kind === 'int' || kind === 'months') { const a = /\d+([.,]\d+)?/.exec(val); if (a) { v = Math.round(+a[0].replace(',', '.')); shown = String(v) + (kind === 'months' ? ' tháng' : ''); } }
        else if (kind === 'pct') { v = parsePct(val); shown = v === null ? '' : (v * 100).toLocaleString('vi-VN') + '%'; }
        else if (kind === 'tol') { v = parseTol(val); shown = v === null ? '' : v + '/5'; }
        else if (kind === 'stab') { v = parseStab(val); const STAB = { stable2: 'Rất ổn định (gợi ý quỹ dự phòng 3 tháng)', stable: 'Ổn định (6 tháng)', variable: 'Biến động (9 tháng)', unstable: 'Rất biến động (12 tháng)' }; shown = v ? STAB[v] : ''; }
        else { v = val.slice(0, path === 'C.id' ? 40 : 300); shown = v; }
        if (v === null || v === '') { out.unknown.push(label + ' (không đọc được giá trị)'); return; }
        out.set[path] = v; out.used.push([label, path, shown]); return;
      }
      if (LIAB.test(n) && !/^tra /.test(n)) { const a = parseAmount(val); if (a) { out.liabs.push({ name: label.slice(0, 60), v: Math.round(a.v * 1000) / 1000 }); out.used.push([label, 'Nợ phải trả', a.v + ' triệu']); return; } }
      if (ASSET.test(n + ' ')) { const a = parseAmount(val); if (a) { const liquid = LIQUID.test(n) || /thanh khoan/.test(norm(val)); out.assets.push({ name: label.slice(0, 60), v: Math.round(a.v * 1000) / 1000, liquid }); out.used.push([label, 'Tài sản' + (liquid ? ' (thanh khoản)' : ''), a.v + ' triệu']); return; } }
      out.unknown.push(label);
    });
    return out;
  }
  /* Tạo trạng thái đầy đủ cho Quản trị gia sản: thông tin dán + giả định mặc định (liệt kê trong notes). base = trạng thái mặc định. */
  function clientState(parsed, base) {
    const st = JSON.parse(JSON.stringify(base)), s = parsed.set, errors = [], notes = [];
    ['C.age', 'C.income', 'C.essential'].forEach((p) => { if (!isNum(s[p])) errors.push('Thiếu ' + { 'C.age': 'Tuổi', 'C.income': 'Thu nhập hàng tháng', 'C.essential': 'Chi thiết yếu' }[p] + '.'); });
    if (errors.length) return { errors, notes };
    const C = { id: s['C.id'] || 'KH-' + Date.now().toString(36).slice(-5).toUpperCase(), label: 'Hồ sơ dán vào', job: s['C.job'] || '', age: s['C.age'], dependents: isNum(s['C.dependents']) ? s['C.dependents'] : 0, income: s['C.income'], essential: s['C.essential'], discretionary: isNum(s['C.discretionary']) ? s['C.discretionary'] : 0, debtPayment: isNum(s['C.debtPayment']) ? s['C.debtPayment'] : 0, emergencyTarget: 6, assets: parsed.assets, liabs: parsed.liabs };
    if (!isNum(s['C.dependents'])) notes.push('Người phụ thuộc: không có → 0');
    if (!isNum(s['C.discretionary'])) notes.push('Chi linh hoạt: không có → 0');
    if (!isNum(s['C.debtPayment'])) notes.push('Trả nợ hàng tháng: không có → 0' + (parsed.liabs.length ? ' (có khoản nợ nhưng chưa ghi số tiền trả hằng tháng — kiểm tra lại)' : ''));
    const W2 = NFT.engine && NFT.engine.wealth2;
    if (s['EF.stability']) st.EF.stability = s['EF.stability'];
    if (isNum(s['C.emergencyTarget'])) C.emergencyTarget = s['C.emergencyTarget'];
    else { const g = W2 && W2.EMERGENCY_GUIDE.find((x) => x.key === st.EF.stability); C.emergencyTarget = g ? g.months : 6; notes.push('Quỹ dự phòng mục tiêu: không có → ' + C.emergencyTarget + ' tháng theo độ ổn định thu nhập'); }
    if (!parsed.assets.length) notes.push('Không có dòng tài sản nào → danh sách tài sản trống');
    st.C = C;
    const D = NFT.advisory ? NFT.advisory.defaults(C) : null;
    if (D) ['CF', 'EF', 'INS', 'RT', 'P'].forEach((k) => { const keep = k === 'EF' ? st.EF.stability : null; st[k] = D[k]; if (k === 'EF') st.EF.stability = keep; });
    Object.entries(s).forEach(([p, v]) => { const [o, k] = p.split('.'); if (o !== 'C' && st[o] && k in st[o]) st[o][k] = v; });
    if (!s['goal.name'] && !isNum(s['goal.cost'])) notes.push('Mục tiêu tài chính: không có → giữ mục tiêu mẫu "' + st.goal.name + '" (' + st.goal.cost + ' triệu, ' + st.goal.years + ' năm) — hãy sửa ở tab Hoạch định mục tiêu');
    else if (!isNum(s['goal.cost'])) notes.push('Chi phí mục tiêu: không có → giữ ' + st.goal.cost + ' triệu (sửa ở tab Hoạch định mục tiêu)');
    if (!isNum(s['goal.current'])) { st.goal.current = 0; notes.push('Đã tích lũy cho mục tiêu: không có → 0'); }
    if (!isNum(s['RT.current'])) { st.RT.current = 0; notes.push('Đã tích lũy cho hưu trí: không có → 0'); }
    if (!isNum(s['RT.monthly'])) { st.RT.monthly = 0; notes.push('Tích lũy hưu trí hàng tháng: không có → 0'); }
    if (!isNum(s['RT.retireAge'])) notes.push('Tuổi nghỉ hưu: không có → ' + st.RT.retireAge);
    if (!isNum(s['A.tol'])) notes.push('Khẩu vị rủi ro: không có → ' + st.A.tol + '/5 (trung bình) — nên đánh giá bằng bảng hỏi');
    if (st.RT.retireAge <= C.age) errors.push('Tuổi nghỉ hưu phải lớn hơn tuổi hiện tại.');
    return { state: st, errors, notes };
  }

  // ---------- Bảng mẫu để thử (dựng từ doanh nghiệp DEMO, không phải dữ liệu thật) ----------
  function sampleFromCompany(co, n) {
    const ps = co.periods.slice(-(n || 3));
    const f = (x) => (isNum(x) ? Math.round(x * 1000).toLocaleString('en-US') : '');
    const tbl = (title, rows) => ['Đơn vị: Triệu đồng', ['Chỉ tiêu'].concat(ps.map((p) => 'Năm ' + p.__period)).join('\t')].concat(rows.map(([l, fn]) => [l].concat(ps.map((p) => f(fn(p)))).join('\t'))).join('\n');
    const is = tbl('KQKD', [
      ['1. Doanh thu bán hàng và cung cấp dịch vụ', (p) => p.revenue], ['2. Các khoản giảm trừ doanh thu', () => 0], ['3. Doanh thu thuần về bán hàng và cung cấp dịch vụ', (p) => p.revenue],
      ['4. Giá vốn hàng bán', (p) => -p.cogs], ['5. Lợi nhuận gộp về bán hàng và cung cấp dịch vụ', (p) => p.revenue - p.cogs], ['6. Doanh thu hoạt động tài chính', (p) => p.finIncome],
      ['7. Chi phí tài chính', (p) => -p.finExp], ['- Trong đó: Chi phí lãi vay', (p) => -p.interestExp], ['9. Chi phí bán hàng', (p) => -p.sellingExp], ['10. Chi phí quản lý doanh nghiệp', (p) => -p.adminExp],
      ['14. Lợi nhuận khác', (p) => p.otherNet], ['15. Tổng lợi nhuận kế toán trước thuế', (p) => p.pbt], ['16. Chi phí thuế TNDN hiện hành', (p) => -p.tax],
      ['18. Lợi nhuận sau thuế thu nhập doanh nghiệp', (p) => p.npat], ['Lợi nhuận sau thuế của cổ đông của Công ty mẹ', (p) => p.npatParent], ['Lợi nhuận sau thuế của cổ đông không kiểm soát', (p) => p.npat - p.npatParent],
    ]);
    const bs = tbl('CĐKT', [
      ['A. TÀI SẢN NGẮN HẠN', (p) => p.currentAssets], ['I. Tiền và các khoản tương đương tiền', (p) => p.cash], ['II. Đầu tư tài chính ngắn hạn', (p) => p.stInvest], ['III. Các khoản phải thu ngắn hạn', (p) => p.receivables],
      ['1. Phải thu ngắn hạn của khách hàng', (p) => p.receivables], ['IV. Hàng tồn kho', (p) => p.inventory], ['V. Tài sản ngắn hạn khác', (p) => p.otherCA],
      ['B. TÀI SẢN DÀI HẠN', (p) => p.totalAssets - p.currentAssets], ['II. Tài sản cố định', (p) => p.ppe], ['IV. Tài sản dở dang dài hạn', (p) => p.cip], ['V. Đầu tư tài chính dài hạn', (p) => p.ltInvest],
      ['TỔNG CỘNG TÀI SẢN', (p) => p.totalAssets], ['C. NỢ PHẢI TRẢ', (p) => p.totalLiab], ['I. Nợ ngắn hạn', (p) => p.currentLiab], ['1. Phải trả người bán ngắn hạn', (p) => p.payables],
      ['10. Vay và nợ thuê tài chính ngắn hạn', (p) => p.stDebt], ['II. Nợ dài hạn', (p) => p.totalLiab - p.currentLiab], ['8. Vay và nợ thuê tài chính dài hạn', (p) => p.ltDebt],
      ['D. VỐN CHỦ SỞ HỮU', (p) => p.equity + p.minority], ['1. Vốn góp của chủ sở hữu', (p) => p.shares / 100], ['Lợi ích cổ đông không kiểm soát', (p) => p.minority], ['TỔNG CỘNG NGUỒN VỐN', (p) => p.totalAssets],
    ]);
    const cf = tbl('LCTT', [
      ['1. Lợi nhuận trước thuế', (p) => p.pbt], ['- Khấu hao TSCĐ và BĐSĐT', (p) => p.da], ['Lưu chuyển tiền thuần từ hoạt động kinh doanh', (p) => p.cfo],
      ['1. Tiền chi để mua sắm, xây dựng TSCĐ và các tài sản dài hạn khác', (p) => -p.capex], ['Lưu chuyển tiền thuần từ hoạt động đầu tư', (p) => p.cfi],
      ['6. Cổ tức, lợi nhuận đã trả cho chủ sở hữu', (p) => -p.dividendsPaid], ['Lưu chuyển tiền thuần từ hoạt động tài chính', (p) => p.cff],
    ]);
    return { is, bs, cf };
  }
  function samplePrices(bars, n) {
    const rows = bars.slice(-(n || 120)).reverse();
    const f = (x) => (x / 1000).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    return ['Ngày\tGiá đóng cửa\tThay đổi\tKhối lượng\tGiá mở cửa\tGiá cao nhất\tGiá thấp nhất']
      .concat(rows.map((b, i) => { const prev = rows[i + 1]; return [b.d.slice(8, 10) + '/' + b.d.slice(5, 7) + '/' + b.d.slice(0, 4), f(b.c), prev ? f(b.c - prev.c) : '0.00', Math.round(b.v).toLocaleString('en-US'), f(b.o), f(b.h), f(b.l)].join('\t'); })).join('\n');
  }

  NFT.paste = { norm, toRows, detectNumFormat, parseNum, parsePeriod, unitHint, DICT, parseStatement, buildFinancials, toCSV, importFinancialsPaste, parsePrices, parseAmount, parseClient, clientState, CLIENT_TEMPLATE, IDENTITY, sampleFromCompany, samplePrices, UNIT_L };
  if (typeof module !== 'undefined' && module.exports) module.exports = NFT.paste;
})(typeof window !== 'undefined' ? window : globalThis);
