/* NGOC FINANCE TERMINAL — Store: trạng thái ứng dụng, lưu tiến độ nghiên cứu, phiên bản định giá, nhật ký cập nhật.
 * Lưu trong localStorage của trình duyệt (chỉ một người dùng, một thiết bị). Không lưu hồ sơ khách hàng thật tại đây.
 */
(function (G) {
  'use strict';
  const NFT = G.NFT, E = NFT.engine;
  const LS = {
    get(k, d) { try { const v = G.localStorage && G.localStorage.getItem('nft.' + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
    set(k, v) { try { G.localStorage && G.localStorage.setItem('nft.' + k, JSON.stringify(v)); return true; } catch (e) { return false; } },
  };
  const prefs = Object.assign({ mode: 'pro', unit: 'ty', theme: '', ticker: 'DMT' }, LS.get('prefs', {}));
  const listeners = [];
  const S = {
    prefs, LS,
    imported: LS.get('imported', {}), // { TICKER: company } từ CSV
    log: LS.get('log', []),
    on(fn) { listeners.push(fn); },
    setPref(k, v) { prefs[k] = v; LS.set('prefs', prefs); listeners.forEach((f) => f(k, v)); },
    addLog(kind, msg, ok = true) {
      const now = new Date();
      S.log.unshift({ t: now.toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' }), kind, msg, ok });
      S.log = S.log.slice(0, 150); LS.set('log', S.log);
    },
    // ---- Nhắc sao lưu (v3.14.0): chỉ ghi thời điểm (ISO) vào prefs.lastImport / prefs.lastBackup, không ghi nội dung ----
    markChange() { S.setPref('lastImport', new Date().toISOString()); },
    markBackup() { S.setPref('lastBackup', new Date().toISOString()); },
    backupDue() { const a = prefs.lastImport, b = prefs.lastBackup; return !!a && (!b || a > b); },
    companies() { return Object.assign({}, NFT.demo.companies, S.imported); },
    company(t) { t = String(t || '').toUpperCase(); return S.imported[t] || NFT.demo.companies[t] || null; },
    saveImported(co) { S.imported[co.ticker] = co; const ok = LS.set('imported', S.imported); S.markChange(); S.addLog('Nhập dữ liệu', 'Nhập BCTC ' + co.ticker + ' từ CSV (' + co.periods.length + ' kỳ)' + (ok ? '' : ' — không lưu được vào trình duyệt, chỉ dùng trong phiên này')); },
    // ---- Quy trình nghiên cứu ----
    workflow(t) { return LS.get('wf.' + t, { steps: {}, meta: {} }); },
    saveWorkflow(t, w) { w.updated = new Date().toISOString(); return LS.set('wf.' + t, w); },
    // ---- Phiên bản định giá (chỉ thêm, không ghi đè) ----
    valuations(t) { return LS.get('val.' + t, []); },
    addValuation(t, v) { const all = S.valuations(t); v.id = 'V' + String(all.length + 1).padStart(3, '0'); v.savedAt = new Date().toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' }); all.push(v); const ok = LS.set('val.' + t, all); S.markChange(); S.addLog('Định giá', 'Lưu phiên bản ' + v.id + ' cho ' + t + (ok ? '' : ' (chỉ trong phiên)')); return ok ? v : Object.assign(v, { volatile: true }); },
    // ---- Phân tích kỹ thuật đã lưu ----
    taNotes(t) { return LS.get('ta.' + t, []); },
    addTaNote(t, n) { const all = S.taNotes(t); n.savedAt = new Date().toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' }); all.push(n); LS.set('ta.' + t, all); S.addLog('Phân tích kỹ thuật', 'Lưu phân tích ' + t); },
    // ---- OHLCV / NAV nhập ----
    // Lưu trong localStorage (khóa nft.bars, nft.nav) để không mất khi tải lại trang; ghi lỗi (vượt dung lượng) → chỉ dùng trong phiên và báo trong nhật ký
    importedBars: LS.get('bars', {}), importedNav: LS.get('nav', []),
    saveImportedBars(t, bars) { S.importedBars[t] = bars; const ok = LS.set('bars', S.importedBars); S.markChange(); if (!ok) S.addLog('Nhập dữ liệu', 'OHLCV ' + t + ': không lưu được vào trình duyệt (có thể vượt dung lượng) — chỉ dùng trong phiên này', false); return ok; },
    saveImportedNav() { const ok = LS.set('nav', S.importedNav); S.markChange(); if (!ok) S.addLog('Nhập dữ liệu', 'NAV nhập: không lưu được vào trình duyệt (có thể vượt dung lượng) — chỉ dùng trong phiên này', false); return ok; },
  };
  // Gắn lại OHLCV đã lưu cho doanh nghiệp có BCTC (như khi vừa nhập)
  Object.entries(S.importedBars).forEach(([t, b]) => { const co = S.imported[t]; if (co && Array.isArray(b) && b.length) { co.bars = b; co.price = co.price || b[b.length - 1].c; co.priceDate = co.priceDate || b[b.length - 1].d; } });
  // Nguồn chuỗi giá chung cho danh mục, backtest, ETF: cổ phiếu (DEMO/nhập), ETF, NAV quỹ, chỉ số
  S.getBars = function (t) {
    const D = NFT.demo, co = S.company(t);
    if (S.importedBars[t]) return S.importedBars[t];
    if (co && co.bars) return co.bars;
    const u = D.UNIVERSE.find((x) => x.ticker === t); if (u) return u.bars;
    const e = (D.etfs || []).find((x) => x.code === t); if (e) return e.bars;
    const f = D.funds.find((x) => x.code === t); if (f) return D.DATES.map((d, i) => ({ d, o: f.nav[i], h: f.nav[i], l: f.nav[i], c: f.nav[i], v: 0 }));
    const nf = S.importedNav.find((x) => x.code === t); if (nf) return nf.dates.map((d, i) => ({ d, o: nf.nav[i], h: nf.nav[i], l: nf.nav[i], c: nf.nav[i], v: 0 }));
    if (t === 'DEMO-INDEX') return D.INDEX.map((x, i) => ({ d: x.d, o: i ? D.INDEX[i - 1].c : x.c, h: x.c, l: x.c, c: x.c, v: 0 }));
    return null;
  };
  S.instruments = function () {
    const D = NFT.demo, out = [];
    const seen = new Set();
    const add = (t, label, kind, sector) => { if (!seen.has(t)) { seen.add(t); out.push({ t, label, kind, sector }); } };
    Object.values(S.companies()).forEach((c) => c.bars && add(c.ticker, c.ticker + ' — ' + c.name, 'Cổ phiếu', c.sector));
    D.UNIVERSE.forEach((u) => add(u.ticker, u.ticker + ' — ' + u.name + ' (DEMO)', 'Cổ phiếu', u.sector));
    (D.etfs || []).forEach((e) => add(e.code, e.code + ' — ' + e.name, 'ETF', 'Quỹ/ETF'));
    D.funds.forEach((f) => add(f.code, f.code + ' — ' + f.name, 'Chứng chỉ quỹ', 'Quỹ/ETF'));
    Object.keys(S.importedBars).forEach((t) => add(t, t + ' — nhập CSV', 'Cổ phiếu', 'Chưa phân loại'));
    return out;
  };
  // Trạng thái thị trường theo giờ giao dịch HOSE (không biết lịch nghỉ lễ → ghi chú)
  S.marketStatus = function () {
    const now = new Date(), parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Ho_Chi_Minh', weekday: 'short', hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(now);
    const g = (t) => parts.find((p) => p.type === t).value, wd = g('weekday'), m = +g('hour') * 60 + +g('minute');
    if (wd === 'Sat' || wd === 'Sun') return { label: 'Nghỉ cuối tuần', open: false };
    if (m >= 540 && m < 690) return { label: 'Phiên sáng (theo giờ HOSE)', open: true };
    if (m >= 690 && m < 780) return { label: 'Nghỉ trưa', open: false };
    if (m >= 780 && m < 885) return { label: 'Phiên chiều (theo giờ HOSE)', open: true };
    return { label: 'Ngoài giờ giao dịch', open: false };
  };
  NFT.store = S;
})(typeof window !== 'undefined' ? window : globalThis);
