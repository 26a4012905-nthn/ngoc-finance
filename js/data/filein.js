/* NGOC FINANCE TERMINAL — Đọc dữ liệu từ tệp cho Phòng Tiếp nhận (v3.5.0).
 * Chỉ chuyển tệp thành bảng (các hàng, các ô) rồi đưa cho bộ đọc dán (js/data/paste.js); không chứa công thức phân tích.
 * Hỗ trợ: Excel .xlsx/.xlsm (đọc bằng JSZip đóng gói sẵn), CSV/TXT/TSV (UTF-8, UTF-16, Windows-1258),
 * trang web lưu về .html/.htm và tệp ".xls" thực chất là HTML (nhiều trang chứng khoán xuất kiểu này), Word .docx (hồ sơ khách hàng).
 * Không hỗ trợ: .xls nhị phân đời cũ, PDF → báo cách chuyển đổi.
 * Tự lọc: bỏ hàng/cột trống, cột "Mã số"/"Thuyết minh"; tách khối theo tiêu đề bảng; xếp mỗi khối vào KQKD/CĐKT/LCTT theo số dòng khớp từ điển.
 * Tệp chỉ được đọc trong trình duyệt, không lưu, không gửi đi.
 */
(function (G) {
  'use strict';
  const NFT = (G.NFT = G.NFT || {});
  const P = () => NFT.paste;
  const MAX_BYTES = 15 * 1024 * 1024, MAX_ROWS = 6000, MAX_COLS = 80;
  const KIND_L = { is: 'Kết quả kinh doanh', bs: 'Cân đối kế toán', cf: 'Lưu chuyển tiền tệ', skip: 'Bỏ qua' };

  // ---------- XML tối giản (chạy được cả trong Node để kiểm thử) ----------
  const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
  const unxml = (s) => String(s || '').replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos);/gi, (m, e) => (e[0] === '#' ? String.fromCodePoint(e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : +e.slice(1)) : ENT[e.toLowerCase()]));
  const attr = (tag, name) => { const m = new RegExp('\\s' + name + '="([^"]*)"').exec(tag); return m ? unxml(m[1]) : null; };
  const texts = (xml) => { let out = ''; const re = /<(?:\w+:)?t(?:\s[^>]*)?>([\s\S]*?)<\/(?:\w+:)?t>|<(?:\w+:)?t\s*\/>/g; let m; while ((m = re.exec(xml))) out += unxml(m[1] || ''); return out; };
  const colIdx = (ref) => { const m = /^([A-Z]+)/.exec(ref || ''); if (!m) return -1; let n = 0; for (const ch of m[1]) n = n * 26 + ch.charCodeAt(0) - 64; return n - 1; };

  /* Định dạng số theo kiểu Việt Nam (1.234.567,89) để bộ đọc dán nhận đúng kiểu số. */
  function viNum(v) {
    if (!Number.isFinite(v)) return '';
    const neg = v < 0, a = Math.abs(v);
    let s = (Math.round(a * 1e6) / 1e6).toString();
    if (/e/i.test(s)) s = a.toFixed(6).replace(/\.?0+$/, '');
    const [ip, dp] = s.split('.');
    return (neg ? '-' : '') + ip.replace(/\B(?=(\d{3})+(?!\d))/g, '.') + (dp ? ',' + dp : '');
  }
  /* Số ngày kiểu Excel → dd/mm/yyyy (hệ 1900; hệ 1904 nếu sổ tính khai báo). */
  function serialDate(n, d1904) {
    if (!Number.isFinite(n) || n < 1 || n > 2958465) return null;
    const ms = Math.round((n + (d1904 ? 1462 : 0) - 25569) * 86400000), d = new Date(ms);
    const p = (x) => String(x).padStart(2, '0');
    return p(d.getUTCDate()) + '/' + p(d.getUTCMonth() + 1) + '/' + d.getUTCFullYear();
  }
  const BUILTIN_DATE = new Set([14, 15, 16, 17, 22, 27, 30, 36, 45, 46, 47, 50, 57]);
  function dateStyles(stylesXml) {
    const custom = {};
    (stylesXml.match(/<numFmt\s[^>]*\/?>/g) || []).forEach((t) => { custom[+attr(t, 'numFmtId')] = attr(t, 'formatCode') || ''; });
    const isDateFmt = (id) => BUILTIN_DATE.has(id) || (custom[id] !== undefined && /[dmy]/i.test(custom[id].replace(/"[^"]*"|\[[^\]]*\]|\\./g, '')) && !/[0#?]/.test(custom[id].replace(/"[^"]*"|\[[^\]]*\]/g, '')));
    const xfs = (/<cellXfs[^>]*>([\s\S]*?)<\/cellXfs>/.exec(stylesXml) || [])[1] || '';
    return (xfs.match(/<xf\s[^>]*\/?>/g) || []).map((t) => isDateFmt(+(attr(t, 'numFmtId') || 0)));
  }
  /* Một sheet XML → mảng hàng (mỗi hàng là mảng chuỗi). */
  function sheetRows(xml, shared, dstyle, d1904) {
    const rows = [];
    const rowRe = /<(?:\w+:)?row\b([^>]*)>([\s\S]*?)<\/(?:\w+:)?row>|<(?:\w+:)?row\b[^>]*\/>/g;
    let rm, auto = 0;
    while ((rm = rowRe.exec(xml)) && rows.length < MAX_ROWS) {
      const rAttr = rm[1] || '', r = attr(' ' + rAttr, 'r'), ri = r ? +r - 1 : auto;
      auto = ri + 1;
      const cells = [];
      const cRe = /<(?:\w+:)?c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/(?:\w+:)?c>)/g;
      let cm, ci = 0;
      while ((cm = cRe.exec(rm[2] || ''))) {
        const a = ' ' + cm[1], body = cm[2] || '', ref = attr(a, 'r'), j = ref ? colIdx(ref) : ci;
        ci = j + 1;
        if (j < 0 || j >= MAX_COLS) continue;
        const t = attr(a, 't') || 'n', s = +(attr(a, 's') || 0);
        const v = (/<(?:\w+:)?v>([\s\S]*?)<\/(?:\w+:)?v>/.exec(body) || [])[1];
        let out = '';
        if (t === 's') out = shared[+v] || '';
        else if (t === 'inlineStr') out = texts(body);
        else if (t === 'str' || t === 'e') out = unxml(v || '');
        else if (t === 'b') out = v === '1' ? 'TRUE' : 'FALSE';
        else if (v !== undefined && v !== '') { const n = Number(v); out = Number.isFinite(n) ? (dstyle[s] ? serialDate(n, d1904) || viNum(n) : viNum(n)) : unxml(v); }
        cells[j] = out;
      }
      while (rows.length < ri) rows.push([]);
      rows[ri] = Array.from(cells, (x) => (x == null ? '' : String(x).replace(/[\t\r\n]+/g, ' ').trim()));
    }
    return rows;
  }
  async function readXlsx(buf) {
    const Z = G.JSZip || (typeof require === 'function' ? require('../vendor/jszip.min.js') : null);
    if (!Z) throw new Error('Thiếu thư viện đọc tệp nén (JSZip).');
    const zip = await Z.loadAsync(buf);
    const rd = async (p) => { const f = zip.file(p); return f ? f.async('string') : ''; };
    const wb = await rd('xl/workbook.xml');
    if (!wb) throw new Error('Tệp không phải sổ tính Excel (.xlsx).');
    const rels = await rd('xl/_rels/workbook.xml.rels'), relMap = {};
    (rels.match(/<Relationship\s[^>]*\/?>/g) || []).forEach((t) => { relMap[attr(t, 'Id')] = attr(t, 'Target'); });
    const ssXml = await rd('xl/sharedStrings.xml');
    const shared = (ssXml.match(/<(?:\w+:)?si>[\s\S]*?<\/(?:\w+:)?si>/g) || []).map((si) => texts(si.replace(/<(?:\w+:)?rPh\b[\s\S]*?<\/(?:\w+:)?rPh>/g, '')));
    const dstyle = dateStyles(await rd('xl/styles.xml'));
    const d1904 = /date1904="(1|true)"/.test(wb);
    const sheets = [];
    for (const t of wb.match(/<(?:\w+:)?sheet\s[^>]*\/?>/g) || []) {
      const name = attr(t, 'name') || 'Sheet', rid = attr(t, 'r:id'), tg = relMap[rid];
      if (!tg) continue;
      const path = tg.startsWith('/') ? tg.slice(1) : 'xl/' + tg.replace(/^\.\//, '');
      const xml = await rd(path);
      if (xml) sheets.push({ name, rows: sheetRows(xml, shared, dstyle, d1904) });
    }
    return sheets;
  }
  async function readDocx(buf) {
    const Z = G.JSZip || (typeof require === 'function' ? require('../vendor/jszip.min.js') : null);
    const zip = await Z.loadAsync(buf), f = zip.file('word/document.xml');
    if (!f) throw new Error('Tệp không phải văn bản Word (.docx).');
    const xml = await f.async('string');
    const rows = [];
    // Bảng Word: mỗi hàng → các ô; đoạn văn ngoài bảng → một dòng
    const body = xml.replace(/<w:tbl>[\s\S]*?<\/w:tbl>/g, (tb) => '\u0001' + (tb.match(/<w:tr[\s>][\s\S]*?<\/w:tr>/g) || []).map((tr) => (tr.match(/<w:tc>[\s\S]*?<\/w:tc>/g) || []).map((tc) => texts(tc).trim()).join('\u0002')).join('\u0003') + '\u0001');
    body.split('\u0001').forEach((part, k) => {
      if (k % 2) part.split('\u0003').forEach((r) => rows.push(r.split('\u0002')));
      else (part.match(/<w:p[\s>][\s\S]*?<\/w:p>/g) || []).forEach((p) => { const t = texts(p).trim(); if (t) rows.push([t]); });
    });
    return [{ name: 'Văn bản', rows }];
  }
  /* Giải mã văn bản: BOM UTF-8/UTF-16, nếu không phải UTF-8 hợp lệ thì thử Windows-1258 (Excel tiếng Việt cũ). */
  function decodeText(buf) {
    const u = new Uint8Array(buf);
    if (u[0] === 0xff && u[1] === 0xfe) return new TextDecoder('utf-16le').decode(u);
    if (u[0] === 0xfe && u[1] === 0xff) return new TextDecoder('utf-16be').decode(u);
    try { return new TextDecoder('utf-8', { fatal: true }).decode(u); } catch (e) { /* không phải UTF-8 */ }
    try { return new TextDecoder('windows-1258').decode(u); } catch (e) { return new TextDecoder('utf-8').decode(u); }
  }
  function htmlSheets(html) {
    if (typeof DOMParser === 'undefined') return [];
    const doc = new DOMParser().parseFromString(html, 'text/html');
    return Array.from(doc.querySelectorAll('table')).filter((t) => !t.querySelector('table')).map((t, k) => {
      const rows = [];
      Array.from(t.rows).slice(0, MAX_ROWS).forEach((tr, i) => {
        rows[i] = rows[i] || [];
        let j = 0;
        Array.from(tr.cells).forEach((td) => {
          while (rows[i][j] !== undefined) j++;
          const txt = (td.textContent || '').replace(/\s+/g, ' ').trim(), cs = Math.min(+td.colSpan || 1, 20), rs = Math.min(+td.rowSpan || 1, 50);
          for (let a = 0; a < rs; a++) for (let b = 0; b < cs; b++) { rows[i + a] = rows[i + a] || []; rows[i + a][j + b] = a === 0 && b === 0 ? txt : ''; }
          j += cs;
        });
      });
      const cap = (t.querySelector('caption') || {}).textContent;
      return { name: (cap && cap.trim()) || 'Bảng ' + (k + 1), rows: rows.map((r) => Array.from(r, (x) => (x == null ? '' : x))) };
    }).filter((s) => s.rows.length);
  }
  const textSheets = (text, name) => [{ name: name || 'Văn bản', rows: P().toRows(text) }];

  /* Đọc một tệp (File/Blob trong trình duyệt hoặc { name, buffer } trong Node) → { name, kind, sheets, warnings }. */
  async function readFile(file) {
    const name = String(file.name || 'tệp'), ext = (/\.([a-z0-9]+)$/i.exec(name) || [])[1];
    const e = (ext || '').toLowerCase(), size = file.size !== undefined ? file.size : file.buffer ? file.buffer.byteLength : 0;
    if (size > MAX_BYTES) throw new Error('Tệp ' + name + ' lớn hơn 15 MB. Hãy xóa bớt sheet/bảng không cần rồi thử lại.');
    const buf = file.buffer || (await file.arrayBuffer());
    const u = new Uint8Array(buf.slice ? buf.slice(0, 8) : buf);
    const isZip = u[0] === 0x50 && u[1] === 0x4b, isOle = u[0] === 0xd0 && u[1] === 0xcf && u[2] === 0x11 && u[3] === 0xe0, isPdf = u[0] === 0x25 && u[1] === 0x50 && u[2] === 0x44 && u[3] === 0x46;
    const warnings = [];
    if (isPdf || e === 'pdf') throw new Error('Chưa đọc được PDF. Cách làm: mở PDF, bôi đen bảng rồi copy–dán vào ô; hoặc tải bản Excel của báo cáo từ trang nguồn.');
    if (isOle) throw new Error('Tệp "' + name + '" là Excel đời cũ (.xls nhị phân). Mở bằng Excel → Lưu thành (Save As) → chọn "Excel Workbook (.xlsx)" hoặc "CSV UTF-8", rồi chọn lại tệp.');
    if (isZip) {
      if (e === 'docx') return { name, kind: 'docx', sheets: await readDocx(buf), warnings };
      if (e === 'ods' || e === 'numbers') throw new Error('Tệp ' + e.toUpperCase() + ' chưa được hỗ trợ: hãy xuất sang .xlsx hoặc CSV.');
      return { name, kind: 'xlsx', sheets: await readXlsx(buf), warnings };
    }
    const text = decodeText(buf);
    if (/<table[\s>]/i.test(text.slice(0, 200000))) {
      const sh = htmlSheets(text);
      if (sh.length) { if (e === 'xls') warnings.push('Tệp .xls này thực chất là bảng HTML (kiểu xuất của nhiều trang web) — đã đọc như trang web.'); return { name, kind: 'html', sheets: sh, warnings }; }
    }
    if (/^\s*<(!doctype|html)/i.test(text)) throw new Error('Trang web trong tệp không có bảng dữ liệu nào.');
    return { name, kind: 'text', sheets: textSheets(text, name), warnings };
  }

  // ---------- Tự lọc ----------
  const nonEmpty = (r) => r.some((c) => String(c || '').trim() !== '');
  const isNumCell = (c) => P().parseNum(c, 'vi') !== null || P().parseNum(c, 'en') !== null;
  /* Cột nên bỏ: trống hoàn toàn, hoặc tiêu đề là "Mã số", "Thuyết minh", "STT", "Mã chỉ tiêu". */
  function autoCols(rows) {
    const w = Math.min(MAX_COLS, Math.max(0, ...rows.map((r) => r.length)));
    const on = [];
    for (let j = 0; j < w; j++) {
      const col = rows.map((r) => String(r[j] || '').trim());
      const filled = col.filter(Boolean);
      const head = filled.slice(0, 8).map((c) => P().norm(c)).find((c) => /^(ma so|ma chi tieu|thuyet minh|tm|stt|ma)$/.test(c));
      on[j] = filled.length > 0 && !head;
    }
    return on;
  }
  const TITLE = [['is', /ket qua (hoat dong )?(san xuat )?kinh doanh|bao cao thu nhap|income statement/], ['bs', /can doi ke toan|tinh hinh tai chinh|balance sheet/], ['cf', /luu chuyen tien te|cash ?flow/]];
  const titleKind = (r) => { if (r.filter((c) => String(c || '').trim()).length > 2) return null; const t = P().norm(r.join(' ')); const hit = TITLE.find(([, rx]) => rx.test(t)); return hit ? hit[0] : null; };
  /* Đếm số dòng khớp từ điển của từng loại bảng. */
  function scoreRows(rows) {
    const sc = { is: 0, bs: 0, cf: 0 }, seen = { is: new Set(), bs: new Set(), cf: new Set() };
    rows.forEach((r) => {
      const label = r.find((c) => /[a-zà-ỹđ]{2,}/i.test(c || ''));
      if (!label || !r.some(isNumCell)) return;
      const n = P().norm(label);
      P().DICT.forEach(([k, kind, rxs]) => { if (!seen[kind].has(k) && rxs.some((rx) => rx.test(n))) { seen[kind].add(k); sc[kind]++; } });
    });
    return sc;
  }
  /* Tách sheet thành khối theo dòng tiêu đề bảng (KQKD/CĐKT/LCTT); mỗi khối giữ hàng tiêu đề kỳ của sheet nếu khối thiếu. */
  function splitBlocks(sheet) {
    const rows = sheet.rows, cuts = [];
    rows.forEach((r, i) => { const k = titleKind(r); if (k) cuts.push([i, k]); });
    if (cuts.length < 2) return [{ sheet: sheet.name, title: cuts.length ? KIND_L[cuts[0][1]] : '', hint: cuts.length ? cuts[0][1] : null, rows }];
    const out = [];
    const head = rows.slice(0, cuts[0][0]);
    cuts.forEach(([i, k], n) => {
      const end = n + 1 < cuts.length ? cuts[n + 1][0] : rows.length;
      const part = rows.slice(i, end), hasHead = part.slice(0, 8).some((r) => r.filter((c) => P().parsePeriod(c)).length >= 1 && !r.some((c) => /[a-zà-ỹđ]{4,}/i.test(c || '') && !P().parsePeriod(c) && isNumCell(c)));
      out.push({ sheet: sheet.name, title: KIND_L[k], hint: k, rows: (hasHead ? [] : head.filter((r) => r.some((c) => P().parsePeriod(c))).slice(-1)).concat(part) });
    });
    return out;
  }
  /* BCTC: xếp các khối vào KQKD/CĐKT/LCTT. Trả về danh sách khối có kind, điểm, hàng/cột được giữ (tự lọc). */
  function classifyFS(sheets) {
    const blocks = [];
    sheets.forEach((s) => splitBlocks(s).forEach((b) => {
      const rows = b.rows.slice(0, MAX_ROWS);
      const sc = scoreRows(rows), sn = P().norm(b.sheet);
      const byName = TITLE.find(([, rx]) => rx.test(sn)) || (/\b(kqkd|kqhdkd|p&l|pl)\b/.test(sn) ? ['is'] : /\b(cdkt|bcdkt|bs)\b/.test(sn) ? ['bs'] : /\b(lctt|lcgt|cf)\b/.test(sn) ? ['cf'] : null);
      const best = Object.entries(sc).sort((a, c) => c[1] - a[1])[0];
      let kind = b.hint || (byName && byName[0]) || (best[1] >= 3 ? best[0] : 'skip');
      if (!b.hint && byName && sc[byName[0]] < 2 && best[1] >= 5) kind = best[0];
      blocks.push({ id: blocks.length, sheet: b.sheet, title: b.title, kind, score: sc, rows, rowOn: rows.map(nonEmpty), colOn: autoCols(rows), why: b.hint ? 'tiêu đề bảng "' + b.title + '"' : byName && kind === byName[0] ? 'tên sheet "' + b.sheet + '"' : kind === 'skip' ? 'không đủ dòng khớp từ điển (' + best[1] + ')' : best[1] + ' dòng khớp từ điển ' + KIND_L[kind] });
    }));
    // Mỗi loại chỉ giữ một khối: khối có điểm cao nhất; khối còn lại chuyển sang "Bỏ qua"
    ['is', 'bs', 'cf'].forEach((k) => { const c = blocks.filter((b) => b.kind === k).sort((a, b) => b.score[k] - a.score[k]); c.slice(1).forEach((b) => { b.kind = 'skip'; b.why = 'trùng loại ' + KIND_L[k] + ' với khối khác có nhiều dòng khớp hơn'; }); });
    return blocks;
  }
  /* Khối đã lọc → văn bản (tab) cho bộ đọc dán. */
  function blockText(b) {
    return b.rows.filter((r, i) => b.rowOn[i]).map((r) => b.colOn.map((on, j) => (on ? String(r[j] || '') : null)).filter((x) => x !== null).join('\t')).join('\n');
  }
  function toFSText(blocks) {
    const out = { is: '', bs: '', cf: '' };
    blocks.forEach((b) => { if (out[b.kind] === '') out[b.kind] = blockText(b); });
    return out;
  }
  /* Lịch sử giá: thử từng sheet, chọn sheet đọc được nhiều phiên nhất. */
  function pickPrices(sheets, opts) {
    let best = null;
    sheets.forEach((s) => {
      const rows = s.rows.filter(nonEmpty), colOn = autoCols(rows);
      const text = rows.map((r) => colOn.map((on, j) => (on ? String(r[j] || '') : null)).filter((x) => x !== null).join('\t')).join('\n');
      const res = P().parsePrices(text, opts);
      const n = res.errors.length ? 0 : res.bars.length;
      if (!best || n > best.n) best = { sheet: s.name, text, n, res };
    });
    return best;
  }
  /* Hồ sơ khách hàng: bảng 2 cột → "Nhãn: giá trị"; văn bản giữ nguyên dòng. */
  function toClientText(sheets) {
    return sheets.map((s) => s.rows.filter(nonEmpty).map((r) => { const c = r.map((x) => String(x || '').trim()).filter(Boolean); return c.length >= 2 && !/:/.test(c[0]) ? c[0] + ': ' + c.slice(1).join(' ') : c.join(' '); }).join('\n')).join('\n');
  }

  const api = { readFile, readXlsx, readDocx, sheetRows, decodeText, viNum, serialDate, autoCols, splitBlocks, classifyFS, blockText, toFSText, pickPrices, toClientText, KIND_L, MAX_BYTES };
  NFT.filein = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
