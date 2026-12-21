/* View: Kinh tế vĩ mô (v3.6.0) — Phòng Thị trường.
 * Tab: Tổng quan · Dữ liệu cần lấy (danh mục chỉ tiêu, nguồn, cách lấy, trạng thái) · Nhập số liệu (dán / đọc tệp, xem trước, lưu)
 *      · Phân tích 10 bước (đặc tả mục 19). Số liệu do người dùng nhập; mọi phép tính qua NFT.engine.macro (bấm số để xem cách tính).
 */
(function (G) {
  'use strict';
  const NFT = G.NFT, U = NFT.ui, E = NFT.engine, S = NFT.store, M = NFT.macro, EM = E.macro, F = NFT.filein;
  const esc = U.esc, fmt = E.fmt, pct = E.pct;
  const SUBS = ['dash', 'need', 'input', 'flow'];
  const TABS = [['dash', 'Tổng quan'], ['need', 'Dữ liệu cần lấy'], ['input', 'Nhập số liệu'], ['flow', 'Phân tích 10 bước']];
  const st = { text: '', src: '', numFmt: 'auto', res: null, file: null, chart: ['cpi', 'core', 'dep12'], filter: 'all', saved: null };
  const STATUS = { ok: ['ok', 'Đủ'], short: ['warn', 'Thiếu kỳ'], old: ['warn', 'Cũ'], none: ['bad', 'Chưa có'] };
  const ACC = '.xlsx,.xlsm,.xls,.csv,.txt,.tsv,.html,.htm';

  const data = () => M.load();
  const getter = (D) => (id) => { const s = D.series[id]; return s && Object.keys(s.pts || {}).length ? { def: M.BY[id], pts: s.pts } : null; };
  const kl = (k) => (k ? EM.keyLabel(k) : 'N/A');
  const unitTxt = (d) => (d.unit === '%' ? '%' : d.unit);
  const freqL = { M: 'Tháng', Q: 'Quý', Y: 'Năm' };
  /* Ô nhập số theo đơn vị hiển thị (% hiển thị 3,2 → lưu 0,032). */
  const inNum = (s) => { const t = String(s == null ? '' : s).trim().replace(/\s/g, ''); if (!t) return null; const v = NFT.paste.parseNum(t, /,/.test(t) ? 'vi' : 'en'); return E.isNum(v) ? v : null; };
  const showIn = (d, v) => (E.isNum(v) ? (d.unit === '%' ? String(+(v * 100).toFixed(4)).replace('.', ',') : String(v).replace('.', ',')) : '');
  const arm = (b, label, fn) => b.addEventListener('click', () => {
    if (!b.dataset.arm) { b.dataset.arm = '1'; const old = b.textContent; b.textContent = label; b.classList.add('warn'); setTimeout(() => { if (b.isConnected) { delete b.dataset.arm; b.textContent = old; b.classList.remove('warn'); } }, 5000); return; }
    fn();
  });

  // ---------- Tổng hợp dùng chung (cũng dùng cho Báo cáo) ----------
  function derived(D) {
    const get = getter(D), B = M.BY;
    const g = get('gdp') || get('iip') || get('pmi'), p = get('cpi') || get('core');
    const has = (id) => !!get(id);
    return {
      get,
      cycle: EM.cycle(g, p),
      realDep: has('dep12') && has('cpi') ? EM.realRate(B.dep12, get('dep12').pts, B.cpi, get('cpi').pts) : null,
      realPol: has('policy') && has('cpi') ? EM.realRate(B.policy, get('policy').pts, B.cpi, get('cpi').pts) : null,
      tb: has('exp') && has('imp') ? EM.tradeBalance(get('exp').pts, get('imp').pts) : has('tb') ? EM.latest(B.tb, get('tb').pts) : null,
      vnus: has('vgb10') && has('ust10') ? EM.spread('Chênh lệch lợi suất TPCP 10 năm Việt Nam − Mỹ', B.vgb10, get('vgb10').pts, B.ust10, get('ust10').pts) : null,
      polFed: has('policy') && has('fed') ? EM.spread('Chênh lệch lãi suất điều hành NHNN − Fed', B.policy, get('policy').pts, B.fed, get('fed').pts) : null,
      nim: has('lend') && has('dep12') ? EM.spread('Chênh lệch lãi suất cho vay − huy động 12 tháng', B.lend, get('lend').pts, B.dep12, get('dep12').pts) : null,
      curve: has('ust10') && has('ust2') ? EM.spread('Độ dốc lợi suất Mỹ 10 năm − 2 năm', B.ust10, get('ust10').pts, B.ust2, get('ust2').pts) : null,
      sig: EM.signals(get),
    };
  }
  NFT.macroSummary = function () {
    const D = data();
    if (!Object.keys(D.series).length) return null;
    const X = derived(D), v = (r, f) => (r && r.valid ? f(r) : null);
    const demo = Object.values(D.series).some((s) => s.kind === 'DEMO');
    const lines = [];
    if (demo) lines.push('CẢNH BÁO: có chuỗi số liệu DEMO (hư cấu) trong Phòng Vĩ mô.');
    lines.push('Pha chu kỳ (khung tham khảo): ' + (X.cycle.valid ? X.cycle.value + ' — ' + X.cycle.intermediates.why : 'N/A (' + X.cycle.warnings.slice(-1)[0] + ')'));
    ['gdp', 'cpi', 'core', 'iip', 'pmi', 'retail', 'policy', 'dep12', 'credit', 'vgb10', 'usdvnd', 'exp', 'fed', 'ust10'].forEach((id) => {
      const x = X.get(id); if (!x) return;
      const L = EM.latest(x.def, x.pts), Y = EM.change(x.def, x.pts, 'yoy');
      lines.push(x.def.name + ' ' + kl(L.intermediates.key) + ': ' + EM.valStr(x.def, L.value) + (Y.valid ? ' (' + Y.intermediates.text + ' so với cùng kỳ)' : ''));
    });
    const rr = v(X.realDep, (r) => 'Lãi suất thực (huy động 12 tháng − CPI): ' + pct(r.value, 2));
    if (rr) lines.push(rr);
    const tb = v(X.tb, (r) => 'Cán cân thương mại ' + kl(r.intermediates.key) + ': ' + fmt(r.value, 2) + ' tỷ USD');
    if (tb) lines.push(tb);
    const src = Array.from(new Set(Object.values(D.series).map((s) => s.src).filter(Boolean))).slice(0, 4);
    lines.push('Nguồn số liệu (người dùng ghi): ' + (src.length ? src.join('; ') : 'chưa ghi nguồn'));
    return lines;
  };

  // ---------- Thẻ mức đầy đủ ----------
  function coverageCard(D, cov) {
    const by = (p) => { const ids = M.CATALOG.filter((d) => d.pri === p).map((d) => d.id); const ok = cov.filter((c) => ids.includes(c.id) && c.status === 'ok').length, any = cov.filter((c) => ids.includes(c.id) && c.status !== 'none').length; return { n: ids.length, ok, any }; };
    return '<div class="mcov">' + [1, 2, 3].map((p) => { const b = by(p); return '<div class="kpi"><span>' + esc(M.PRI_L[p]) + ' — đủ và còn mới</span><b class="n">' + b.ok + '/' + b.n + '</b><div class="progress"><i style="width:' + Math.round((100 * b.ok) / b.n) + '%"></i></div><small class="tiny">' + b.any + ' chỉ tiêu đã có ít nhất 1 kỳ</small></div>'; }).join('') + '</div>';
  }

  // ---------- Tab: Dữ liệu cần lấy ----------
  function needTab(D, cov) {
    const cm = {}; cov.forEach((c) => { cm[c.id] = c; });
    const rows = (g) => M.CATALOG.filter((d) => d.g === g && (st.filter === 'all' || (st.filter === 'p1' && d.pri === 1) || (st.filter === 'miss' && cm[d.id].status !== 'ok'))).sort((a, b) => a.pri - b.pri);
    const statusCell = (d) => { const c = cm[d.id], [cls, l] = STATUS[c.status]; return '<span class="badge ' + cls + '">' + l + '</span><br><span class="tiny">' + (c.n ? c.n + ' kỳ, đến ' + esc(kl(c.last)) : 'cần ≥ ' + d.need + ' ' + (d.freq === 'M' ? 'tháng' : d.freq === 'Q' ? 'quý' : 'năm')) + (c.status === 'short' ? ' — cần ≥ ' + d.need : '') + (c.status === 'old' ? ' — quá ' + d.fresh + ' tháng chưa cập nhật' : '') + '</span>' + (D.series[d.id] && D.series[d.id].kind === 'DEMO' ? ' <span class="badge demo">DEMO</span>' : ''); };
    const seg = '<div class="tv-seg">' + [['all', 'Tất cả'], ['p1', 'Chỉ bắt buộc'], ['miss', 'Còn thiếu / cũ']].map(([k, l]) => '<button data-nf="' + k + '"' + (st.filter === k ? ' class="on"' : '') + '>' + l + '</button>').join('') + '</div>';
    return '<div class="grid"><section class="card c12"><h3>Cần lấy những dữ liệu nào để hoàn thiện phân tích vĩ mô?</h3>' + coverageCard(D, cov) + U.learn('<p>Thứ tự ưu tiên: nhóm <b>bắt buộc</b> (GDP, CPI, lãi suất, tỷ giá, tín dụng) đủ để xác định pha chu kỳ và chi phí vốn; nhóm bổ sung giúp xác nhận xu hướng. Luôn ghi kỳ và nguồn của từng con số.</p>') +
      '<div class="callout info"><b>Cách làm nhanh (khoảng 30 phút lần đầu, 10 phút mỗi tháng):</b><ol class="list"><li>Bấm <b>Tải mẫu Excel</b> — mẫu đã có sẵn tên chỉ tiêu, đơn vị và cột 24 tháng / 12 quý gần nhất.</li><li>Mở nguồn ghi trong bảng dưới, chép số vào mẫu. Ô chưa có số để <b>trống</b> (không ghi 0).</li><li>Sang tab <b>Nhập số liệu</b> → chọn tệp mẫu (hoặc copy bảng rồi dán) → kiểm tra → Lưu.</li></ol>' +
      'Tối thiểu: chỉ tiêu tháng cần <b>13 tháng liên tiếp</b> (để so với cùng kỳ năm trước và xác định xu hướng), chỉ tiêu quý cần <b>5 quý</b>; nên có 24–36 tháng. Mỗi tháng cập nhật sau khi Cục Thống kê công bố số liệu tháng trước (đầu tháng). Ưu tiên làm đủ nhóm <b>Bắt buộc</b> trước — đủ để chạy cả 10 bước phân tích.</div>' +
      '<div class="btns"><button class="btn pri" id="mTpl">Tải mẫu Excel (.xlsx)</button><button class="btn" id="mTplCopy">Sao chép mẫu hàng tháng (dán vào Excel/Google Sheets)</button><button class="btn" data-go2="input">Đến tab Nhập số liệu</button></div></section>' +
      '<section class="card c12"><div class="blk-h"><h3>Danh mục chỉ tiêu (' + M.CATALOG.length + ')</h3>' + seg + '</div>' +
      M.GROUPS.map(([g, gl]) => { const r = rows(g); return r.length ? '<h4>' + esc(gl) + '</h4><div class="scroll"><table class="tbl stack mneed"><thead><tr><th>Chỉ tiêu</th><th>Mức</th><th>Nguồn và cách lấy</th><th>Dùng để</th><th>Trạng thái</th></tr></thead><tbody>' +
        r.map((d) => '<tr><td><b>' + esc(d.name) + '</b><br><span class="tiny">' + esc(unitTxt(d)) + ' · ' + freqL[d.freq] + (d.ytd ? ' · lũy kế từ đầu năm' : '') + '</span></td><td><span class="badge ' + (d.pri === 1 ? 'bad' : d.pri === 2 ? 'warn' : '') + '">' + esc(M.PRI_L[d.pri]) + '</span></td><td><b>' + esc(d.src) + '</b><br><span class="tiny">' + esc(d.where) + '</span></td><td>' + esc(d.use) + '<br><span class="tiny">Bước ' + d.steps.join(', ') + '</span></td><td>' + statusCell(d) + '</td></tr>').join('') + '</tbody></table></div>' : ''; }).join('') + '</section>' +
      '<section class="card c12"><h3>Thông tin định tính cần ghi chú (không phải bảng số)</h3><ul class="list"><li>Chính sách tài khóa: gói hỗ trợ, thay đổi thuế/phí, kế hoạch và tiến độ đầu tư công (Quốc hội, Chính phủ, Bộ Tài chính).</li><li>Điều hành tiền tệ: thông điệp của NHNN, chỉ tiêu tín dụng năm, can thiệp tỷ giá; biên bản họp FOMC (Fed).</li><li>Kỳ vọng thị trường: dự báo GDP, CPI của IMF, World Bank, ADB hoặc khảo sát (nhập ở Bước 2 để so thực tế với kỳ vọng).</li><li>Rủi ro địa chính trị, thuế quan, chuỗi cung ứng — tác động đến xuất khẩu và giá hàng hóa.</li></ul><p class="tiny">Ghi vào ô ghi chú của từng bước ở tab "Phân tích 10 bước", kèm nguồn và ngày.</p></section></div>';
  }

  // ---------- Tab: Nhập số liệu ----------
  const optList = (sel) => '<option value="">— Bỏ qua dòng này —</option>' + M.GROUPS.map(([g, gl]) => '<optgroup label="' + esc(gl) + '">' + M.CATALOG.filter((d) => d.g === g).map((d) => '<option value="' + d.id + '"' + (d.id === sel ? ' selected' : '') + '>' + esc(d.name) + '</option>').join('') + '</optgroup>').join('');
  function previewCard() {
    const r = st.res;
    if (!r) return '';
    const items = r.items;
    const head = '<section class="card c12"><h3>Kết quả đọc' + (st.file ? ' từ tệp ' + esc(st.file) : '') + ' <small>' + items.filter((x) => x.id).length + '/' + items.length + ' dòng đã khớp chỉ tiêu · ' + r.periods.length + ' kỳ (' + esc(kl(r.periods[0])) + ' – ' + esc(kl(r.periods[r.periods.length - 1])) + ')</small></h3>';
    const msgs = (r.errors.length ? '<ul class="list warns">' + r.errors.map((e) => '<li>' + esc(e) + '</li>').join('') + '</ul>' : '') + (r.warns.length ? '<div class="callout">' + r.warns.map(esc).join('<br>') + '</div>' : '');
    if (!items.length) return head + msgs + '</section>';
    const tbl = '<div class="scroll"><table class="tbl stack"><thead><tr><th>Dòng trong bảng</th><th>Dùng làm</th><th>Cách hiểu số</th><th class="r">Số kỳ</th><th>Từ – đến</th><th class="r">Kỳ mới nhất (sau quy đổi)</th></tr></thead><tbody>' +
      items.map((it, i) => {
        const d = M.BY[it.id], c = d ? M.convert(it) : null, ks = c ? Object.keys(c.pts).sort((a, b) => EM.keyIdx(a) - EM.keyIdx(b)) : [], lk = ks[ks.length - 1];
        const mode = !d ? '<span class="tiny">—</span>' : d.unit === '%' ? '<select data-mm="' + i + '">' + Object.entries(M.MODE_L).map(([k, l]) => '<option value="' + k + '"' + (it.mode === k ? ' selected' : '') + '>' + esc(l) + '</option>').join('') + '</select>' :
          '<select data-ms="' + i + '"><option value="1"' + (it.scale === 1 ? ' selected' : '') + '>Giữ nguyên (' + esc(d.unit) + ')</option><option value="0.001"' + (it.scale === 0.001 ? ' selected' : '') + '>× 0,001 (triệu USD → tỷ USD; tỷ đồng → nghìn tỷ)</option></select>';
        return '<tr class="' + (it.id ? '' : 'off') + '"><td><b>' + esc(String(it.label).slice(0, 90)) + '</b>' + (it.unitText ? ' <span class="tiny">(' + esc(it.unitText) + ')</span>' : '') + '<br><span class="tiny">' + (it.sheet ? esc(it.sheet) + ' · ' : '') + (it.row ? 'hàng ' + it.row : 'cột ' + it.col) + (it.auto && it.auto === it.id ? ' · tự khớp' : it.id ? ' · chọn tay' : '') + '</span></td><td><select data-mi="' + i + '" aria-label="Dùng làm">' + optList(it.id) + '</select></td><td>' + mode + '</td><td class="r">' + (c ? ks.length : it.n) + '</td><td>' + (c && ks.length ? esc(kl(ks[0])) + ' – ' + esc(kl(lk)) : '') + '</td><td class="r">' + (c && lk ? esc(EM.valStr(d, c.pts[lk])) : '') + '</td></tr>';
      }).join('') + '</tbody></table></div>';
    return head + msgs + tbl + '<div class="form" style="margin-top:8px"><label class="fld" style="grid-column:1/-1"><span>Nguồn số liệu (ghi cho các dòng không có cột "Nguồn")</span><input id="mSrc" value="' + esc(st.src) + '" placeholder="vd. Cục Thống kê — thông cáo KT-XH tháng 11/2026; NHNN"></label></div><div class="btns"><button class="btn pri" id="mSave">Lưu ' + items.filter((x) => x.id).length + ' chỉ tiêu vào Phòng Vĩ mô</button><button class="btn" id="mCancel">Bỏ kết quả đọc</button></div>' +
      '<p class="tiny">Kỳ trùng với số đã lưu sẽ được ghi đè bằng số mới. Chỉ tiêu theo quý mà bảng ghi theo tháng: chỉ giữ tháng 3, 6, 9, 12.</p></section>';
  }
  function savedCard(D) {
    const ids = Object.keys(D.series).filter((id) => M.BY[id]).sort((a, b) => M.CATALOG.indexOf(M.BY[a]) - M.CATALOG.indexOf(M.BY[b]));
    if (!ids.length) return '<section class="card c12"><h3>Số liệu đã lưu</h3><p class="muted">Chưa có. Dán bảng hoặc chọn tệp ở trên.</p></section>';
    return '<section class="card c12"><h3>Số liệu đã lưu <small>' + ids.length + ' chỉ tiêu · lưu cùng dữ liệu khác của bạn (tự lưu vào tài khoản khi mở bằng link Claude)</small></h3><div class="scroll"><table class="tbl stack"><thead><tr><th>Chỉ tiêu</th><th class="r">Số kỳ</th><th>Từ – đến</th><th>Nguồn</th><th>Cập nhật</th><th></th></tr></thead><tbody>' +
      ids.map((id) => { const s = D.series[id], ks = EM.sorted(s.pts); return '<tr><td><b>' + esc(M.BY[id].name) + '</b> ' + (s.kind === 'DEMO' ? '<span class="badge demo">DEMO</span>' : '<span class="badge warn">Dữ liệu nhập</span>') + '</td><td class="r">' + ks.length + '</td><td>' + (ks.length ? esc(kl(ks[0].k)) + ' – ' + esc(kl(ks[ks.length - 1].k)) : '') + '</td><td class="tiny">' + esc(s.src || 'chưa ghi') + '</td><td class="tiny">' + (s.upd ? esc(new Date(s.upd).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })) : '') + '</td><td><button class="btn" data-mv="' + id + '">Xem số</button> <button class="btn" data-mdel="' + id + '">Xóa</button></td></tr>'; }).join('') +
      '</tbody></table></div><div class="btns"><button class="btn" id="mExport">Tải toàn bộ số liệu (.xlsx, sửa được rồi nhập lại)</button><button class="btn" id="mClearAll">Xóa toàn bộ số liệu vĩ mô</button></div></section>';
  }
  function inputTab(D) {
    return '<div class="grid"><section class="card c12"><h3>Dán bảng hoặc chọn tệp</h3>' +
      '<div class="drop" id="mDrop" tabindex="-1"><div><b>Đọc từ tệp</b><small>Excel .xlsx (mẫu của web hoặc bảng tự làm), CSV/TXT, trang web lưu về (.html, ".xls" tải từ web)</small></div><label class="btn">Chọn tệp<input type="file" id="mFile" accept="' + ACC + '" multiple hidden></label><span class="tiny">hoặc kéo thả tệp vào khung này</span></div>' +
      '<label class="fld"><span>Hoặc dán bảng (copy từ Excel, Google Sheets, trang web)</span><textarea id="mText" class="code" rows="8" placeholder="Chỉ tiêu&#9;T10/2026&#9;T11/2026&#10;CPI so với cùng kỳ (%)&#9;3,2&#9;3,3&#10;Lãi suất huy động 12 tháng (%)&#9;5,1&#9;5,2">' + esc(st.text) + '</textarea></label>' +
      '<div class="form"><label class="fld"><span>Kiểu số</span><select id="mFmt"><option value="auto"' + (st.numFmt === 'auto' ? ' selected' : '') + '>Tự nhận</option><option value="vi"' + (st.numFmt === 'vi' ? ' selected' : '') + '>1.234,5 (Việt Nam)</option><option value="en"' + (st.numFmt === 'en' ? ' selected' : '') + '>1,234.5 (quốc tế)</option></select></label></div>' +
      '<div class="btns"><button class="btn pri" id="mRead">Đọc dữ liệu</button><button class="btn" id="mSample">Dán thử bảng mẫu (DEMO — số hư cấu)</button><button class="btn" id="mTpl2">Tải mẫu Excel</button></div>' +
      '<details class="tiny"><summary>Bảng như thế nào thì web đọc được? (và cách lọc thủ công trong Excel)</summary><ul class="list"><li>Một dòng tiêu đề ghi <b>kỳ</b> cho mỗi cột số: T10/2026, 10/2026, Tháng 10/2026, 2026-10, Q3/2026, Quý III/2026, 2026. Hoặc ngược lại: cột đầu là kỳ, dòng đầu là tên chỉ tiêu — web tự nhận hướng.</li><li>Mỗi dòng một chỉ tiêu, tên giống tên trong danh mục (vd. "CPI so với cùng kỳ", "Lãi suất huy động 12 tháng"). Tên lạ → chọn tay ở cột "Dùng làm".</li><li>Có thể dán nhiều khối (bảng tháng, rồi bảng quý) — mỗi khối bắt đầu bằng dòng kỳ của nó.</li><li>Lọc trong Excel trước khi dán: bỏ ô gộp (Merge), bỏ cột "lũy kế"/"so với tháng trước" nếu không cần, xóa dòng ghi chú; số % để dạng 3,2 hoặc 3,2%.</li><li>Số "cùng kỳ năm trước = 100" (vd. 103,2) được hiểu là +3,2%. Nếu web hiểu sai, đổi ở cột "Cách hiểu số".</li></ul></details></section>' +
      previewCard() + savedCard(D) + '</div>';
  }

  // ---------- Tab: Tổng quan ----------
  function tile(x) {
    const d = x.def, L = EM.latest(d, x.pts), P = EM.change(d, x.pts, 'prev'), Y = EM.change(d, x.pts, 'yoy');
    const cls = (r) => (r.valid ? (r.value > 0 ? 'up' : r.value < 0 ? 'down' : '') : '');
    return '<div class="mtile"><span>' + esc(d.name) + '</span><b>' + U.num(L, EM.valStr(d, L.value)) + '</b><small>' + esc(kl(L.intermediates && L.intermediates.key)) + '</small><div class="mchg">' +
      (d.ytd ? '' : '<span>Kỳ trước ' + U.num(P, P.valid ? EM.chgStr(d, P.value) : 'N/A', cls(P)) + '</span>') + '<span>Cùng kỳ ' + U.num(Y, Y.valid ? EM.chgStr(d, Y.value) : 'N/A', cls(Y)) + '</span></div></div>';
  }
  function dashTab(D, cov) {
    const X = derived(D), get = X.get;
    const any = Object.keys(D.series).length;
    if (!any) return '<div class="grid"><section class="card c12 mempty"><h3>Chưa có số liệu vĩ mô</h3><p>Web không tự tải số liệu từ các trang khác. Bạn lấy số từ nguồn chính thức (Cục Thống kê, NHNN, Hải quan, FRED…) rồi dán hoặc chọn tệp — web tự đọc, tự so sánh và phân tích theo 10 bước.</p><div class="nexts"><button class="nx" data-go2="need"><b>1. Xem dữ liệu cần lấy</b><small>' + M.CATALOG.filter((d) => d.pri === 1).length + ' chỉ tiêu bắt buộc, nguồn và cách lấy, tải mẫu Excel</small></button><button class="nx" data-go2="input"><b>2. Nhập số liệu</b><small>Dán bảng hoặc chọn tệp Excel/CSV</small></button><button class="nx" id="mSampleGo"><b>Thử với bảng mẫu</b><small>Số hư cấu (DEMO) để xem web hoạt động thế nào</small></button></div></section>' +
      '<section class="card c12"><h3>Mức đầy đủ dữ liệu</h3>' + coverageCard(D, cov) + '</section></div>';
    const demo = Object.values(D.series).some((s) => s.kind === 'DEMO');
    const groups = M.GROUPS.map(([g, gl]) => { const xs = M.CATALOG.filter((d) => d.g === g).map((d) => get(d.id)).filter(Boolean); return xs.length ? '<h4>' + esc(gl) + '</h4><div class="mtiles">' + xs.map(tile).join('') + '</div>' : ''; }).join('');
    const ids = M.CATALOG.filter((d) => get(d.id)).map((d) => d.id);
    const chosen = st.chart.filter((id) => ids.includes(id));
    if (!chosen.length && ids.length) chosen.push(ids[0]);
    const dv = (r, f) => (r ? U.num(r, r.valid ? f(r) : 'N/A') : U.na('Thiếu số liệu đầu vào'));
    const pp = (r) => fmt(r.value * 100, 2) + ' điểm %';
    const cyc = X.cycle;
    return '<div class="grid">' + (demo ? '<div class="callout c12">Đang có số liệu <b>DEMO (hư cấu)</b> — chỉ để thử chức năng. Nhập số thật sẽ thay chuỗi DEMO cùng chỉ tiêu. <button class="btn" id="mClearDemo">Xóa số liệu DEMO</button></div>' : '') +
      '<section class="card c4"><h3>Pha chu kỳ (khung tham khảo)</h3><div class="mcycle">' + quad(cyc) + '</div>' + U.learn('<p>Đồng hồ đầu tư (Merrill Lynch, 2004) xếp nền kinh tế vào 4 pha theo hướng đi của <b>tăng trưởng</b> và <b>lạm phát</b>. Đây là khung tham khảo, không phải quy luật; pha có thể đổi nhanh khi chính sách thay đổi.</p><p><button class="btn" data-go="learn" data-sub="lesson" data-lid="l41">Học bài Kinh tế vĩ mô cho nhà đầu tư →</button></p>') + '<p>' + U.num(cyc, cyc.valid ? cyc.value : 'N/A') + '</p><p class="tiny">' + esc(cyc.valid ? cyc.intermediates.why : cyc.warnings.slice(-1)[0]) + '</p></section>' +
      '<section class="card c8"><h3>Chỉ báo tổng hợp <small>bấm số để xem cách tính</small></h3>' + U.learn('<p><b>Lãi suất thực</b> = (1 + lãi suất danh nghĩa)/(1 + lạm phát) − 1: dương và tăng nghĩa là điều kiện tiền tệ thắt chặt hơn. <b>Chênh lệch</b> giữa hai lãi suất cho biết kỳ vọng và áp lực thanh khoản. So sánh <b>cùng kỳ năm trước</b> loại bỏ yếu tố mùa vụ.</p>') + '<table class="tbl"><tbody>' +
      [['Lãi suất thực (huy động 12 tháng − CPI)', dv(X.realDep, (r) => pct(r.value, 2)), 'Dương: tiền gửi giữ được sức mua; âm: lãi suất thấp hơn lạm phát.'], ['Lãi suất thực (tái cấp vốn − CPI)', dv(X.realPol, (r) => pct(r.value, 2)), 'Mức độ thắt chặt/nới lỏng của chính sách.'],
        ['Cán cân thương mại', dv(X.tb, (r) => fmt(r.value, 2) + ' tỷ USD' + (r.intermediates && r.intermediates.key ? ' (' + kl(r.intermediates.key) + ')' : '')), 'Thặng dư hỗ trợ cung ngoại tệ, tỷ giá.'], ['TPCP 10 năm Việt Nam − Mỹ', dv(X.vnus, pp), 'Âm: lợi suất VND thấp hơn USD → áp lực dòng vốn, tỷ giá.'],
        ['Lãi suất điều hành NHNN − Fed', dv(X.polFed, pp), ''], ['Cho vay − huy động 12 tháng', dv(X.nim, pp), 'Đại diện biên lãi của ngân hàng.'], ['Lợi suất Mỹ 10 năm − 2 năm', dv(X.curve, pp), 'Âm (đảo ngược) thường được xem là tín hiệu rủi ro suy thoái ở Mỹ.']]
        .map(([l, v, h]) => '<tr><td>' + esc(l) + (h ? '<br><span class="tiny">' + esc(h) + '</span>' : '') + '</td><td class="r">' + v + '</td></tr>').join('') + '</tbody></table></section>' +
      '<section class="card c12"><div class="blk-h"><h3>Biểu đồ</h3><div class="tv-chips">' + ids.map((id) => '<label class="tv-chip' + (chosen.includes(id) ? ' on' : '') + '"><input type="checkbox" data-mc="' + id + '"' + (chosen.includes(id) ? ' checked' : '') + '>' + esc(M.BY[id].name.replace(/ \(.*\)$/, '')) + '</label>').join('') + '</div></div><div id="mLeg"></div><div class="fig" id="mFig"></div><p class="tiny">Chọn tối đa 3 chỉ tiêu cùng tần suất (tháng hoặc quý). Đơn vị khác nhau dùng chung một trục — chỉ để so hình dạng xu hướng.</p></section>' +
      '<section class="card c12"><h3>Số liệu mới nhất</h3>' + coverageCard(D, cov) + groups + '</section></div>';
  }
  function quad(c) {
    const cur = c.valid ? c.value : '';
    const cell = (l, d) => '<div class="' + (cur === l ? 'on' : '') + '"><b>' + esc(l) + '</b><small>' + esc(d) + '</small></div>';
    return '<div class="mq"><span class="ax y">Lạm phát ↑</span><span class="ax x">Tăng trưởng →</span>' + cell('Đình trệ kèm lạm phát (rủi ro)', 'Tăng trưởng ↓ · lạm phát ↑') + cell('Mở rộng / nóng lên', 'Tăng trưởng ↑ · lạm phát ↑') + cell('Giảm tốc', 'Tăng trưởng ↓ · lạm phát ↓') + cell('Phục hồi', 'Tăng trưởng ↑ · lạm phát ↓') + '</div>';
  }
  function drawChart(D) {
    const el = U.$('#mFig'); if (!el) return;
    const get = getter(D), xs = st.chart.map(get).filter(Boolean);
    if (!xs.length) { el.innerHTML = '<div class="empty">Chọn chỉ tiêu để vẽ</div>'; return; }
    const f = EM.sorted(xs[0].pts).slice(-1)[0].f;
    const use = xs.filter((x) => { const s = EM.sorted(x.pts); return s.length && s[s.length - 1].f === f; });
    const keys = Array.from(new Set(use.flatMap((x) => EM.sorted(x.pts).map((p) => p.k)))).sort((a, b) => EM.keyIdx(a) - EM.keyIdx(b));
    const allPct = use.every((x) => x.def.unit === '%');
    const series = use.map((x) => ({ name: x.def.name, data: keys.map((k) => (E.isNum(x.pts[k]) ? x.pts[k] : null)) }));
    U.lineChart(el, { x: keys, xFmt: kl, label: 'Biểu đồ chỉ tiêu vĩ mô', yFmt: (v) => (allPct ? fmt(v * 100, 1) + '%' : fmt(v, 1)), series });
    const lg = U.$('#mLeg'); if (lg) lg.innerHTML = series.length > 1 ? U.legend(series) : '<div class="legend"><span><i style="background:' + U.SERIES[0] + '"></i>' + esc(series[0].name) + '</span></div>';
  }

  // ---------- Tab: Phân tích 10 bước ----------
  function noteBox(D, i, ph) { return '<label class="fld"><span>Nhận định và nguồn (bước ' + (i + 1) + ')</span><textarea data-mn="' + i + '" rows="3" placeholder="' + esc(ph || 'Nhận định, bằng chứng, nguồn và ngày') + '">' + esc((D.notes || {})[i] || '') + '</textarea></label>'; }
  function flowTab(D, cov, co) {
    const X = derived(D), get = X.get, B = M.BY;
    const cm = {}; cov.forEach((c) => { cm[c.id] = c; });
    const step = (i, body, ph) => '<section class="card c12 mstep"><h3><span class="mno">' + (i + 1) + '</span>' + esc(M.STEPS[i]) + '</h3>' + body + noteBox(D, i, ph) + '</section>';
    const miss = (ids) => { const m = ids.filter((id) => !get(id)).map((id) => B[id].name); return m.length ? '<p class="tiny">Thiếu số liệu: ' + esc(m.join(', ')) + ' — xem tab "Dữ liệu cần lấy".</p>' : ''; };
    const trow = (id, kind) => { const x = get(id); if (!x) return '<tr><td>' + esc(B[id].name) + '</td><td colspan="3">' + U.na('Chưa có số liệu') + '</td></tr>'; const L = EM.latest(x.def, x.pts), T = EM.trend(x.def, x.pts), Y = EM.change(x.def, x.pts, 'yoy'); return '<tr><td>' + esc(x.def.name) + '</td><td class="r">' + U.num(L, EM.valStr(x.def, L.value)) + ' <span class="tiny">' + esc(kl(L.intermediates.key)) + '</span></td><td class="r">' + U.num(Y, Y.valid ? EM.chgStr(x.def, Y.value) : 'N/A') + '</td><td>' + U.num(T, T.valid ? T.intermediates.label + ' (' + EM.chgStr(x.def, T.value) + ')' : 'N/A') + '</td></tr>'; };
    const ttab = (ids) => '<div class="scroll"><table class="tbl"><thead><tr><th>Chỉ tiêu</th><th class="r">Mới nhất</th><th class="r">So cùng kỳ</th><th>Xu hướng (BQ gần nhất so với BQ trước)</th></tr></thead><tbody>' + ids.map((id) => trow(id)).join('') + '</tbody></table></div>';
    const pri1 = M.CATALOG.filter((d) => d.pri === 1), okN = pri1.filter((d) => cm[d.id].status === 'ok').length;
    // Bước 2: so sánh + kỳ vọng
    const exp = (D.notes && D.notes.exp) || {};
    const have = M.CATALOG.filter((d) => get(d.id));
    const s2 = '<div class="scroll"><table class="tbl stack"><thead><tr><th>Chỉ tiêu</th><th class="r">Mới nhất</th><th class="r">So kỳ trước</th><th class="r">So cùng kỳ</th><th>Kỳ vọng thị trường (nếu có)</th><th class="r">Thực tế − kỳ vọng</th></tr></thead><tbody>' +
      (have.length ? have.map((d) => { const x = get(d.id), L = EM.latest(d, x.pts), P = EM.change(d, x.pts, 'prev'), Y = EM.change(d, x.pts, 'yoy'), Su = EM.surprise(d, x.pts, exp[d.id]); return '<tr><td>' + esc(d.name) + '</td><td class="r">' + U.num(L, EM.valStr(d, L.value)) + ' <span class="tiny">' + esc(kl(L.intermediates.key)) + '</span></td><td class="r">' + (d.ytd ? '<span class="tiny">lũy kế — không so</span>' : U.num(P, P.valid ? EM.chgStr(d, P.value) : 'N/A')) + '</td><td class="r">' + U.num(Y, Y.valid ? EM.chgStr(d, Y.value) : 'N/A') + '</td><td><input class="mexp" data-me="' + d.id + '" inputmode="decimal" value="' + esc(showIn(d, exp[d.id])) + '" placeholder="' + esc(unitTxt(d)) + '" aria-label="Kỳ vọng ' + esc(d.name) + '"></td><td class="r">' + U.num(Su, Su.valid ? EM.chgStr(d, Su.value) : 'N/A') + '</td></tr>'; }).join('') : '<tr><td colspan="6">' + U.na('Chưa có số liệu') + '</td></tr>') + '</tbody></table></div>';
    // Bước 4: chính sách
    const s4 = ttab(['policy', 'dep12', 'lend', 'ib', 'm2']) + '<div class="kpis"><div class="kpi"><span>Lãi suất thực (huy động 12T − CPI)</span><b class="n">' + (X.realDep ? U.num(X.realDep) : U.na('Cần lãi suất huy động và CPI')) + '</b></div><div class="kpi"><span>Lãi suất thực (tái cấp vốn − CPI)</span><b class="n">' + (X.realPol ? U.num(X.realPol) : U.na('Cần lãi suất tái cấp vốn và CPI')) + '</b></div>' +
      ['credit', 'fdi', 'pubinv', 'budget'].map((id) => { const x = get(id); if (!x) return '<div class="kpi"><span>' + esc(B[id].name) + '</span><b class="n">' + U.na('Chưa có số liệu') + '</b></div>'; const L = EM.latest(x.def, x.pts), Y = EM.change(x.def, x.pts, 'yoy'); return '<div class="kpi"><span>' + esc(x.def.name) + ' (' + esc(kl(L.intermediates.key)) + ')</span><b class="n">' + U.num(L, EM.valStr(x.def, L.value)) + '</b><small class="tiny">Cùng kỳ năm trước: ' + U.num(Y, Y.valid ? EM.chgStr(x.def, Y.value) : 'N/A') + '</small></div>'; }).join('') + '</div>';
    // Bước 6
    const vg = get('vgb10'), vgL = vg ? EM.latest(B.vgb10, vg.pts) : null;
    let rfNow = null; try { rfNow = co && NFT.valuationAPI ? NFT.valuationAPI.model(co).rf : null; } catch (e) { rfNow = null; }
    const s6 = '<div class="kpis"><div class="kpi"><span>Lợi suất TPCP 10 năm (gợi ý Rf cho định giá)</span><b class="n">' + (vgL ? U.num(vgL, pct(vgL.value, 2)) + ' <small class="tiny">' + esc(kl(vgL.intermediates.key)) + '</small>' : U.na('Chưa có lợi suất TPCP 10 năm')) + '</b><small class="tiny">Rf đang dùng ở Định giá ' + esc(co ? co.ticker : '') + ': ' + (E.isNum(rfNow) ? pct(rfNow, 2) : 'N/A') + (vgL && E.isNum(rfNow) && Math.abs(vgL.value - rfNow) > 0.0025 ? ' — lệch ' + fmt((vgL.value - rfNow) * 100, 2) + ' điểm %, cân nhắc cập nhật ở Phòng Định giá' : '') + '</small></div>' +
      '<div class="kpi"><span>TPCP 10 năm VN − Mỹ</span><b class="n">' + (X.vnus ? U.num(X.vnus, X.vnus.valid ? fmt(X.vnus.value * 100, 2) + ' điểm %' : 'N/A') : U.na('Cần lợi suất VN và Mỹ')) + '</b></div><div class="kpi"><span>NHNN − Fed</span><b class="n">' + (X.polFed ? U.num(X.polFed, X.polFed.valid ? fmt(X.polFed.value * 100, 2) + ' điểm %' : 'N/A') : U.na('Cần lãi suất tái cấp vốn và Fed')) + '</b></div></div>' +
      ttab(['usdvnd', 'dxy', 'fed', 'ust10']) + '<div class="callout info"><b>Sơ đồ truyền dẫn (tham khảo):</b> Lãi suất thay đổi → chi phí vốn thay đổi → nhu cầu tín dụng thay đổi → hoạt động kinh doanh thay đổi → dòng tiền và lợi nhuận thay đổi → giá trị nội tại có thể thay đổi. Tỷ giá: USD tăng giá → chi phí nhập khẩu và nợ USD tăng, doanh thu xuất khẩu quy đổi tăng. <b>Không mặc định mọi biến số luôn tác động cùng chiều</b> — kiểm tra với từng doanh nghiệp.</div>';
    // Bước 7
    const imp = EM.impacts(X.sig, M.SENS);
    const sigList = Object.entries(X.sig).map(([k, s]) => '<li><b>' + esc(M.FACTORS[k]) + ':</b> ' + U.num(s.r, s.label) + '</li>').join('');
    const s7 = (sigList ? '<h4>Tín hiệu từ số liệu</h4><ul class="list">' + sigList + '</ul>' : '<p>' + U.na('Chưa đủ số liệu để xác định tín hiệu') + '</p>') +
      (imp.length ? '<h4>Nhóm ngành có thể chịu tác động</h4><div class="scroll"><table class="tbl stack"><thead><tr><th>Ngành</th><th>Biến</th><th>Tác động thường gặp</th><th>Vì sao</th></tr></thead><tbody>' + imp.sort((a, b) => a.sector.localeCompare(b.sector, 'vi')).map((r) => '<tr><td><button class="n" data-msec="' + esc(r.sector) + '">' + esc(r.sector) + '</button></td><td>' + esc(r.signal) + '</td><td><span class="badge ' + (r.net > 0 ? 'ok' : r.net < 0 ? 'bad' : 'warn') + '">' + (r.net > 0 ? 'Có thể thuận lợi' : r.net < 0 ? 'Có thể bất lợi' : 'Hai chiều') + '</span></td><td class="tiny">' + esc(r.why) + '</td></tr>').join('') + '</tbody></table></div>' : '') +
      '<p class="tiny">Bảng độ nhạy là khung tham khảo chung, không phải dự báo hay khuyến nghị. Tác động thực tế phụ thuộc từng doanh nghiệp (cơ cấu nợ, nguồn nguyên liệu, thị trường bán hàng). Chỉ hiện các biến đang thay đổi rõ.</p>';
    // Bước 8
    let s8 = '<p>' + U.na('Chưa có doanh nghiệp') + '</p>';
    if (co && co.periods && co.periods.length) {
      const l = co.periods[co.periods.length - 1], debt = E.isNum(l.stDebt) || E.isNum(l.ltDebt) ? (l.stDebt || 0) + (l.ltDebt || 0) : null;
      const sh = EM.rateShock(debt, l.pbt, 0.01, co.ticker);
      s8 = '<p>Doanh nghiệp đang theo dõi: <b>' + esc(co.ticker) + '</b> ' + U.kindBadge(co.kind || 'Nhập') + ' · kỳ ' + esc(l.__period) + '</p><div class="kpis"><div class="kpi"><span>Chi phí lãi vay tăng thêm nếu lãi suất +1 điểm %</span><b class="n">' + U.num(sh, sh.valid ? U.money(sh.value) + ' ' + U.unitLabel() : 'N/A') + '</b><small class="tiny">' + (sh.valid && E.isNum(sh.intermediates.share) ? '≈ ' + pct(sh.intermediates.share, 1) + ' lợi nhuận trước thuế' : '') + '</small></div></div>' +
        '<ul class="list"><li>Lãi suất phi rủi ro (Rf) và phần bù rủi ro → chi phí vốn (WACC) → giá trị DCF: xem Bước 6 và Phòng Định giá.</li><li>Tăng trưởng doanh thu giả định trong mô hình nên nhất quán với tăng trưởng GDP danh nghĩa và ngành.</li><li>Doanh nghiệp có doanh thu/chi phí bằng USD: đánh giá theo thay đổi tỷ giá ở Bước 6.</li></ul>';
    }
    // Bước 9
    const sc = D.scen || {};
    const VARS = [['gdp', 'Tăng trưởng GDP (%)', 'gdp'], ['cpi', 'CPI so cùng kỳ (%)', 'cpi'], ['rate', 'Lãi suất huy động 12T (%)', 'dep12'], ['fx', 'USD/VND thay đổi trong năm (%)', null]];
    const SC = [['base', 'Cơ sở'], ['pos', 'Tích cực'], ['neg', 'Tiêu cực']];
    const cellIn = (k, v) => { const val = ((sc[k] || {})[v]); return '<input class="mexp" data-msc="' + k + '" data-mv2="' + v + '" inputmode="decimal" value="' + esc(E.isNum(val) ? String(+(val * 100).toFixed(4)).replace('.', ',') : '') + '" aria-label="' + esc(k + ' ' + v) + '">'; };
    const evs = VARS.map(([v, l]) => [l, EM.scenarios(l, SC.map(([k, n]) => ({ name: n, p: (sc[k] || {}).p, v: (sc[k] || {})[v] })))]);
    const s9 = '<div class="scroll"><table class="tbl"><thead><tr><th>Biến</th><th class="r">Thực tế mới nhất</th>' + SC.map(([, n]) => '<th>' + n + '</th>').join('') + '<th class="r">Kỳ vọng theo xác suất</th></tr></thead><tbody>' +
      '<tr><td><b>Xác suất (%)</b></td><td></td>' + SC.map(([k]) => '<td>' + cellIn(k, 'p') + '</td>').join('') + '<td></td></tr>' +
      VARS.map(([v, l, id], i) => { const x = id ? get(id) : null, L = x ? EM.latest(x.def, x.pts) : null, ux = get('usdvnd'), Y = !id && ux ? EM.change(B.usdvnd, ux.pts, 'yoy') : null; return '<tr><td>' + esc(l) + '</td><td class="r">' + (L ? U.num(L, EM.valStr(x.def, L.value)) : Y ? U.num(Y, Y.valid ? EM.chgStr(B.usdvnd, Y.value) + ' (12 tháng)' : 'N/A') : U.na('Chưa có số liệu')) + '</td>' + SC.map(([k]) => '<td>' + cellIn(k, v) + '</td>').join('') + '<td class="r">' + U.num(evs[i][1]) + '</td></tr>'; }).join('') +
      '<tr><td>Mô tả kịch bản</td><td></td>' + SC.map(([k]) => '<td><textarea data-msd="' + k + '" rows="2" placeholder="Giả định chính">' + esc((sc[k] || {}).desc || '') + '</textarea></td>').join('') + '<td></td></tr></tbody></table></div><p class="tiny">Nhập số % (vd. 6,5). Giá trị kịch bản là ước lượng của bạn; web chỉ kiểm tra tổng xác suất = 100% và tính giá trị kỳ vọng.</p>';
    // Bước 10
    const watch = [];
    Object.entries(X.sig).forEach(([k, s]) => { if (s.dir) watch.push(M.FACTORS[k] + ': ' + s.label); });
    const stale = M.CATALOG.filter((d) => d.pri === 1 && cm[d.id].status !== 'ok').map((d) => d.name + ' — ' + STATUS[cm[d.id].status][1].toLowerCase());
    const s10 = '<h4>Đang thay đổi rõ</h4>' + (watch.length ? '<ul class="list">' + watch.map((w) => '<li>' + esc(w) + '</li>').join('') + '</ul>' : '<p class="muted">Chưa có tín hiệu thay đổi rõ (hoặc chưa đủ số liệu).</p>') +
      '<h4>Số liệu bắt buộc còn thiếu / cũ</h4>' + (stale.length ? '<ul class="list warns">' + stale.map((w) => '<li>' + esc(w) + '</li>').join('') + '</ul>' : '<p class="muted">Đủ.</p>') +
      '<h4>Lịch công bố thường lệ (tham khảo)</h4><ul class="list"><li>Cục Thống kê: số liệu kinh tế – xã hội tháng, đầu tháng sau; GDP theo quý cùng đợt số liệu tháng cuối quý.</li><li>PMI (S&P Global): ngày làm việc đầu tiên của tháng.</li><li>Fed: 8 cuộc họp FOMC mỗi năm; CPI Mỹ khoảng giữa tháng.</li><li>NHNN: điều chỉnh lãi suất điều hành không theo lịch cố định — theo dõi thông cáo.</li></ul>';
    const summary = (NFT.macroSummary() || []).join('\n');
    return '<div class="grid"><div class="callout info c12">Quy trình 10 bước theo đặc tả mục 19. Mỗi bước: số liệu và phép tính từ Calculation Engine (bấm số để xem cách tính) + ô ghi nhận định của bạn (tự lưu). Kết quả bước 5–7 là <b>khung tham khảo</b>, không phải dự báo hay khuyến nghị đầu tư. <button class="btn" id="mCopy">Sao chép tóm tắt</button></div>' +
      step(0, '<p>Chỉ tiêu bắt buộc đủ và còn mới: <b>' + okN + '/' + pri1.length + '</b>.</p>' + coverageCard(D, cov) + '<button class="btn" data-go2="need">Xem danh mục dữ liệu cần lấy</button>', 'Nguồn đã dùng, ngày lấy số, số liệu nào là ước tính/sơ bộ') +
      step(1, s2, 'Số liệu nào cao/thấp hơn kỳ vọng, nguồn kỳ vọng') +
      step(2, '<h4>Tăng trưởng</h4>' + ttab(['gdp', 'iip', 'pmi', 'retail', 'exp']) + '<h4>Lạm phát</h4>' + ttab(['cpi', 'core', 'ppi']) + miss(['gdp', 'cpi', 'core']), 'Xu hướng tăng trưởng, lạm phát và nguyên nhân') +
      step(3, s4 + miss(['policy', 'dep12', 'credit']), 'Lập trường NHNN (nới lỏng/thắt chặt), chính sách tài khóa, đầu tư công') +
      step(4, '<div class="mcycle wide">' + quad(X.cycle) + '</div><p>Kết quả: ' + U.num(X.cycle, X.cycle.valid ? X.cycle.value : 'N/A') + ' — <span class="tiny">' + esc(X.cycle.valid ? X.cycle.intermediates.why : X.cycle.warnings.slice(-1)[0]) + '</span></p><p class="tiny">Tăng trưởng dùng ' + esc(get('gdp') ? 'GDP' : get('iip') ? 'IIP (thiếu GDP)' : get('pmi') ? 'PMI (thiếu GDP, IIP)' : '—') + '; lạm phát dùng ' + esc(get('cpi') ? 'CPI' : get('core') ? 'lạm phát cơ bản' : '—') + '. Độ dốc lợi suất Mỹ: ' + (X.curve ? U.num(X.curve, X.curve.valid ? fmt(X.curve.value * 100, 2) + ' điểm %' : 'N/A') : 'N/A') + '.</p>', 'Đồng ý hay không với pha tính được? Vì sao?') +
      step(5, s6, 'Tác động đến lãi suất, tỷ giá, chi phí vốn') +
      step(6, s7, 'Ngành hưởng lợi / chịu áp lực, bằng chứng') +
      step(7, s8, 'Tác động đến doanh thu, chi phí, lợi nhuận và định giá doanh nghiệp đang phân tích') +
      step(8, s9, 'Điều kiện xảy ra từng kịch bản') +
      step(9, s10, 'Biến số, ngưỡng cần theo dõi và lịch cập nhật') +
      '<textarea id="mSum" hidden>' + esc(summary) + '</textarea></div>';
  }

  // ---------- Đọc tệp ----------
  async function readFiles(files) {
    const items = [], warns = [], errors = [], periods = new Set(), names = [];
    for (const f of files) {
      try {
        const r = await F.readFile(f); names.push(f.name); warns.push(...(r.warnings || []));
        r.sheets.forEach((sh) => {
          const p = M.parseRows(sh.rows, { fromFile: true, numFmt: st.numFmt, sheet: sh.name });
          if (p.errors.length && !p.items.length) { if (r.sheets.length > 1) warns.push('Bỏ qua sheet "' + sh.name + '": không có dòng/cột kỳ.'); else errors.push(...p.errors); return; }
          p.items.forEach((it) => { it.sheet = (files.length > 1 ? f.name + ' › ' : '') + sh.name; items.push(it); });
          p.periods.forEach((k) => periods.add(k)); warns.push(...p.warns);
        });
      } catch (e) { errors.push(f.name + ': ' + e.message); }
    }
    if (!items.length && !errors.length) errors.push('Không đọc được dòng số liệu nào trong tệp.');
    st.file = names.join(', ');
    st.res = { items, warns: Array.from(new Set(warns)), errors, periods: Array.from(periods).sort((a, b) => EM.keyIdx(a) - EM.keyIdx(b)) };
  }
  async function exportAll(D) {
    const ids = Object.keys(D.series).filter((id) => M.BY[id]);
    const sheet = (f, name) => {
      const rows = ids.filter((id) => { const s = EM.sorted(D.series[id].pts); return s.length && s[0].f === f; });
      const keys = Array.from(new Set(rows.flatMap((id) => EM.sorted(D.series[id].pts).map((p) => p.k)))).sort((a, b) => EM.keyIdx(a) - EM.keyIdx(b));
      return { name, freeze: 1, widths: [46, 14, 30].concat(keys.map(() => 10)), rows: [['Chỉ tiêu', 'Đơn vị', 'Nguồn'].concat(keys.map(kl)).map((v) => ({ v, s: 4 }))].concat(rows.map((id) => { const d = M.BY[id], s = D.series[id]; return [d.name, unitTxt(d), (s.kind === 'DEMO' ? 'DEMO — ' : '') + (s.src || '')].concat(keys.map((k) => (E.isNum(s.pts[k]) ? +(d.unit === '%' ? s.pts[k] * 100 : s.pts[k]).toFixed(6) : ''))); })) };
    };
    const sheets = [sheet('M', 'Hàng tháng'), sheet('Q', 'Hàng quý'), sheet('Y', 'Hàng năm')].filter((s) => s.rows.length > 1);
    await U.save('NGOC_vi_mo_' + new Date().toISOString().slice(0, 10) + '.xlsx', await NFT.office.xlsx(sheets));
  }

  NFT.views.macro = {
    title: 'Kinh tế vĩ mô',
    render(main, ctx) {
      const tab = SUBS.includes(ctx.sub) ? ctx.sub : 'dash';
      const D = data(), cov = EM.coverage(M.CATALOG, D.series, M.nowIdx());
      const body = tab === 'need' ? needTab(D, cov) : tab === 'input' ? inputTab(D) : tab === 'flow' ? flowTab(D, cov, ctx.co) : dashTab(D, cov);
      main.innerHTML = '<div class="vh"><div><h1>Kinh tế vĩ mô</h1><p>Số liệu do bạn dán hoặc đọc từ tệp (web không tự tải từ trang khác) ' + (Object.values(D.series).some((s) => s.kind === 'DEMO') ? '<span class="badge demo">Có số liệu DEMO</span>' : Object.keys(D.series).length ? '<span class="badge warn">Dữ liệu nhập</span>' : '') + '. So sánh, xu hướng, lãi suất thực, pha chu kỳ… tính bằng Calculation Engine — bấm vào số để xem công thức và số thay vào.</p></div></div>' +
        '<nav class="tabs">' + TABS.map(([k, l]) => '<button class="' + (k === tab ? 'on' : '') + '" data-mt="' + k + '">' + l + '</button>').join('') + '</nav>' + body;
      const go = (k) => { NFT.app.sub = k === 'dash' ? null : k; NFT.app.render(); };
      U.$$('[data-mt]', main).forEach((b) => b.addEventListener('click', () => go(b.dataset.mt)));
      U.$$('[data-go2]', main).forEach((b) => b.addEventListener('click', () => go(b.dataset.go2)));
      const tplSave = async () => U.save('Mau_nhap_vi_mo.xlsx', await NFT.office.xlsx(M.template(M.nowIdx())));
      const sample = () => { st.text = M.sampleText(M.nowIdx()); st.src = 'DEMO — số hư cấu để thử chức năng'; st.file = null; st.res = M.parseText(st.text, { numFmt: st.numFmt }); go('input'); };
      const on = (sel, ev, fn) => { const el = U.$(sel, main); if (el) el.addEventListener(ev, fn); };
      on('#mTpl', 'click', tplSave); on('#mTpl2', 'click', tplSave);
      on('#mTplCopy', 'click', () => { const t = M.template(M.nowIdx())[0]; U.copy(t.rows.map((r) => r.map((c) => (c && typeof c === 'object' ? c.v : c)).join('\t')).join('\n')); });
      on('#mSample', 'click', sample); on('#mSampleGo', 'click', sample);
      U.$$('[data-nf]', main).forEach((b) => b.addEventListener('click', () => { st.filter = b.dataset.nf; NFT.app.render(); }));
      on('#mClearDemo', 'click', () => { M.clearDemo(); U.toast('Đã xóa số liệu DEMO.', 'ok'); NFT.app.render(); });
      // Nhập số liệu
      on('#mText', 'input', (e) => { st.text = e.target.value; });
      on('#mFmt', 'change', (e) => { st.numFmt = e.target.value; });
      on('#mSrc', 'input', (e) => { st.src = e.target.value; });
      on('#mRead', 'click', () => { st.text = U.$('#mText').value; st.file = null; st.res = st.text.trim() ? M.parseText(st.text, { numFmt: st.numFmt }) : { items: [], warns: [], errors: ['Chưa dán bảng nào.'], periods: [] }; NFT.app.render(); });
      const box = U.$('#mDrop', main), fin = U.$('#mFile', main);
      if (box && fin) {
        const handle = async (fl) => { U.toast('Đang đọc ' + fl.length + ' tệp…'); await readFiles(fl); NFT.app.render(); };
        fin.addEventListener('change', () => { if (fin.files.length) handle(Array.from(fin.files)); });
        ['dragenter', 'dragover'].forEach((ev) => box.addEventListener(ev, (e) => { e.preventDefault(); box.classList.add('over'); }));
        ['dragleave', 'drop'].forEach((ev) => box.addEventListener(ev, (e) => { e.preventDefault(); box.classList.remove('over'); }));
        box.addEventListener('drop', (e) => { const fl = Array.from((e.dataTransfer && e.dataTransfer.files) || []); if (fl.length) handle(fl); });
      }
      U.$$('[data-mi]', main).forEach((el) => el.addEventListener('change', () => { const it = st.res.items[+el.dataset.mi]; it.id = el.value; it.mode = M.autoMode(it, { fromFile: !!st.file }); it.scale = M.autoScale(it); NFT.app.render(); }));
      U.$$('[data-mm]', main).forEach((el) => el.addEventListener('change', () => { st.res.items[+el.dataset.mm].mode = el.value; NFT.app.render(); }));
      U.$$('[data-ms]', main).forEach((el) => el.addEventListener('change', () => { st.res.items[+el.dataset.ms].scale = +el.value; NFT.app.render(); }));
      on('#mCancel', 'click', () => { st.res = null; st.file = null; NFT.app.render(); });
      on('#mSave', 'click', () => {
        const items = st.res.items.filter((x) => x.id);
        if (!items.length) { U.toast('Chưa có dòng nào được chọn "Dùng làm".', 'bad'); return; }
        const r = M.commit(items, st.src);
        S.addLog('Nhập dữ liệu', 'Vĩ mô: ' + r.added.length + ' chỉ tiêu (' + r.added.map((a) => M.BY[a.id].name + ' ' + a.n + ' kỳ').join('; ').slice(0, 300) + ')' + (/DEMO/.test(st.src) ? ' — DEMO' : ''));
        U.toast('Đã lưu ' + r.added.length + ' chỉ tiêu' + (r.warns.length ? ' (' + r.warns.length + ' cảnh báo)' : '') + '.', 'ok');
        if (r.warns.length) st.saved = r.warns;
        st.res = null; st.text = ''; st.file = null; go('dash');
      });
      U.$$('[data-mv]', main).forEach((b) => b.addEventListener('click', () => { const id = b.dataset.mv, d = M.BY[id], s = data().series[id]; U.modal(d.name, '<p class="tiny">Nguồn: ' + esc(s.src || 'chưa ghi') + ' · ' + (s.kind === 'DEMO' ? 'DEMO (hư cấu)' : 'Dữ liệu nhập') + '</p><table class="tbl"><thead><tr><th>Kỳ</th><th class="r">Giá trị</th></tr></thead><tbody>' + EM.sorted(s.pts).reverse().map((p) => '<tr><td>' + esc(kl(p.k)) + '</td><td class="r">' + esc(EM.valStr(d, p.v)) + '</td></tr>').join('') + '</tbody></table>'); }));
      U.$$('[data-mdel]', main).forEach((b) => arm(b, 'Bấm lần nữa để xóa', () => { M.remove(b.dataset.mdel); S.addLog('Nhập dữ liệu', 'Vĩ mô: xóa ' + M.BY[b.dataset.mdel].name); NFT.app.render(); }));
      const ca = U.$('#mClearAll', main); if (ca) arm(ca, 'Bấm lần nữa để xóa toàn bộ', () => { const x = data(); x.series = {}; M.save(x); S.addLog('Nhập dữ liệu', 'Vĩ mô: xóa toàn bộ số liệu'); NFT.app.render(); });
      on('#mExport', 'click', () => exportAll(data()));
      // Tổng quan
      U.$$('[data-mc]', main).forEach((el) => el.addEventListener('change', () => {
        const id = el.dataset.mc;
        st.chart = el.checked ? st.chart.filter((x) => x !== id).concat(id).slice(-3) : st.chart.filter((x) => x !== id);
        U.$$('[data-mc]', main).forEach((c) => { c.checked = st.chart.includes(c.dataset.mc); c.closest('.tv-chip').classList.toggle('on', c.checked); });
        drawChart(data());
      }));
      if (tab === 'dash' && U.$('#mFig', main)) drawChart(D);
      if (st.saved && tab === 'dash') { const w = st.saved; st.saved = null; U.toast(w.slice(0, 2).join(' '), 'warn'); }
      // Phân tích 10 bước: ghi chú, kỳ vọng, kịch bản (tự lưu)
      const mut = (fn) => { const x = data(); x.notes = x.notes || {}; x.scen = x.scen || {}; fn(x); M.save(x); };
      U.$$('[data-mn]', main).forEach((el) => el.addEventListener('change', () => mut((x) => { x.notes[el.dataset.mn] = el.value; })));
      U.$$('[data-me]', main).forEach((el) => el.addEventListener('change', () => { const d = M.BY[el.dataset.me], v = inNum(el.value); mut((x) => { x.notes.exp = x.notes.exp || {}; if (v === null) delete x.notes.exp[d.id]; else x.notes.exp[d.id] = d.unit === '%' ? v / 100 : v; }); NFT.app.render(); }));
      U.$$('[data-msc]', main).forEach((el) => el.addEventListener('change', () => { const v = inNum(el.value); mut((x) => { const k = el.dataset.msc; x.scen[k] = x.scen[k] || {}; if (v === null) delete x.scen[k][el.dataset.mv2]; else x.scen[k][el.dataset.mv2] = v / 100; }); NFT.app.render(); }));
      U.$$('[data-msd]', main).forEach((el) => el.addEventListener('change', () => mut((x) => { const k = el.dataset.msd; x.scen[k] = x.scen[k] || {}; x.scen[k].desc = el.value; })));
      U.$$('[data-msec]', main).forEach((b) => b.addEventListener('click', () => { NFT.app.indSector = b.dataset.msec; NFT.app.go('industry'); }));
      on('#mCopy', 'click', () => { const x = data(); U.copy('PHÂN TÍCH KINH TẾ VĨ MÔ\n' + (U.$('#mSum').value || 'Chưa có số liệu.') + '\n\n' + M.STEPS.map((s, i) => (i + 1) + '. ' + s + ': ' + ((x.notes || {})[i] || '(chưa có nhận định)')).join('\n')); });
    },
  };
})(typeof window !== 'undefined' ? window : globalThis);
