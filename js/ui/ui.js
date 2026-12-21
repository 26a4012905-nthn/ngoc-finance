/* NGOC FINANCE TERMINAL — UI toolkit: định dạng, số liệu có thể truy vết, hộp thoại Calculation Trace, biểu đồ SVG */
(function (G) {
  'use strict';
  const NFT = G.NFT, E = NFT.engine, S = NFT.store;
  const U = (NFT.ui = {});
  const esc = (U.esc = (s) => String(s === null || s === undefined ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])));
  U.$ = (sel, root) => (root || document).querySelector(sel);
  U.$$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));

  // ---- Đơn vị tiền ----
  const UNITS = { dong: ['đồng', 1e9, 0], nghin: ['nghìn đồng', 1e6, 0], trieu: ['triệu đồng', 1e3, 0], ty: ['tỷ đồng', 1, 1] };
  U.UNITS = UNITS;
  U.unitLabel = () => UNITS[S.prefs.unit][0];
  U.money = (vTy, d) => (E.isNum(vTy) ? E.fmt(vTy * UNITS[S.prefs.unit][1], d === undefined ? UNITS[S.prefs.unit][2] : d) : 'N/A');
  U.fmtVal = function (r, d) {
    if (!r || !r.valid || !E.isNum(r.value)) return 'N/A';
    if (r.unit === '%') return E.pct(r.value, d === undefined ? 2 : d);
    if (r.unit === 'tỷ đồng') return U.money(r.value);
    if (/đồng\/cp|^đồng$/.test(r.unit)) return E.fmt(r.value, 0);
    return E.fmt(r.value, d === undefined ? 2 : d);
  };

  // ---- Đăng ký số liệu để truy vết ----
  U.reg = [];
  U.t = (o) => U.reg.push(o) - 1;
  U.num = (o, text, cls) => '<button type="button" class="n ' + (cls || '') + (o && o.valid === false ? ' na' : '') + '" data-t="' + U.t(o) + '" title="Nhấn để xem nguồn và cách tính">' + esc(text === undefined ? U.fmtVal(o) : text) + '</button>';
  U.obs = function (co, p, key, label) {
    const v = p ? NFT.engine.ratios.val(p, key) : null;
    const der = NFT.engine.ratios.DERIVED[key];
    return { kind: 'obs', ticker: co.ticker, label: label || key, key, value: v, unit: key === 'shares' ? 'triệu cp' : 'tỷ đồng', currency: 'VND', period: p ? 'Năm ' + p.__period : '', periodEnd: p && p.__year ? '31/12/' + p.__year : 'N/A', published: p ? p.__published : '', collected: co.kind === 'DEMO' ? NFT.demo.GENERATED + ' (sinh dữ liệu DEMO)' : 'Thời điểm nhập tệp', source: p ? p.__src : '', link: co.kind === 'DEMO' ? 'Không có — dữ liệu giả lập' : 'Tệp CSV người dùng nhập', consolidated: p ? p.__consolidated : '', audit: p ? p.__audit : '', version: '1', adjust: 'Không điều chỉnh', formula: der ? der.def : 'Khoản mục gốc trên BCTC', dataKind: co.kind === 'DEMO' ? 'Dữ liệu giả lập (DEMO)' : 'Dữ liệu người dùng nhập', valid: E.isNum(v) };
  };
  U.obsNum = (co, p, key, label, scale) => { const o = U.obs(co, p, key, label); return U.num(o, E.isNum(o.value) ? (key === 'shares' ? E.fmt(o.value, 1) : U.money(o.value)) : 'N/A'); };

  // ---- Hộp thoại ----
  U.modal = function (title, html) {
    let m = U.$('#modal');
    m.querySelector('.m-title').textContent = title;
    m.querySelector('.m-body').innerHTML = html;
    m.hidden = false;
    m.querySelector('.m-close').focus();
  };
  U.closeModal = () => { const m = U.$('#modal'); if (m) m.hidden = true; };
  U.toast = function (msg, kind) {
    const t = document.createElement('div');
    t.className = 'toast ' + (kind || '');
    t.textContent = msg;
    U.$('#toasts').appendChild(t);
    setTimeout(() => t.remove(), 4200);
  };
  U.traceHTML = function (o) {
    if (!o) return '<p>Không có dữ liệu truy vết.</p>';
    if (o.kind === 'obs') {
      const rows = [['Mã', o.ticker], ['Chỉ tiêu', o.label + (o.key ? ' (' + o.key + ')' : '')], ['Giá trị', E.isNum(o.value) ? E.fmt(o.value, 3) + ' ' + o.unit : 'N/A — chưa có dữ liệu'], ['Đồng tiền', o.currency], ['Kỳ báo cáo', o.period], ['Ngày kết thúc kỳ', o.periodEnd], ['Ngày công bố', o.published], ['Thời điểm thu thập', o.collected], ['Nguồn', o.source], ['Tài liệu gốc', o.link], ['Loại báo cáo', o.consolidated], ['Trạng thái kiểm toán', o.audit], ['Phiên bản dữ liệu', o.version], ['Phương pháp điều chỉnh', o.adjust], ['Công thức', o.formula], ['Phân loại dữ liệu', o.dataKind]];
      return '<div class="badge-row">' + kindBadge(o.dataKind) + '</div><table class="kv">' + rows.map((r) => '<tr><th>' + esc(r[0]) + '</th><td>' + esc(r[1]) + '</td></tr>').join('') + '</table>';
    }
    const meta = o.meta || {};
    let h = '<div class="badge-row">' + (o.valid ? '<span class="badge ok">Hợp lệ</span>' : '<span class="badge bad">Không hợp lệ</span>') + '<span class="badge">Dữ liệu tính toán</span>' + (o.proxy ? '<span class="badge warn">Có biến đại diện</span>' : '') + '</div>';
    h += '<div class="trace-val">' + esc(U.fmtVal(o, 4)) + ' <small>' + esc(o.unit && o.unit !== '%' && o.unit !== 'tỷ đồng' ? o.unit : o.unit === 'tỷ đồng' ? U.unitLabel() : '') + '</small></div>';
    if (o.en) h += '<p class="muted">' + esc(o.en) + (o.period ? ' · Kỳ ' + esc(o.period) : '') + '</p>';
    if (meta.meaning) h += '<h4>Ý nghĩa</h4><p>' + esc(meta.meaning) + '</p>';
    if (o.formula) h += '<h4>Công thức</h4><div class="formula">' + esc(o.formula) + '</div>';
    if (o.method) h += '<p class="muted">Phương pháp: ' + esc(o.method) + '</p>';
    if (o.inputs && o.inputs.length) h += '<h4>Dữ liệu đầu vào</h4><table class="tbl"><thead><tr><th>Biến</th><th class="r">Giá trị</th><th>Đơn vị</th><th>Nguồn</th></tr></thead><tbody>' + o.inputs.map((i) => '<tr><td>' + esc(i.label) + '</td><td class="r">' + esc(E.isNum(i.value) ? (Math.abs(i.value) < 1 && !i.unit ? E.pct(i.value, 3) : E.fmt(i.value, Math.abs(i.value) >= 1000 || Number.isInteger(i.value) ? 0 : 3)) : i.value === null || i.value === undefined ? 'N/A' : i.value) + '</td><td>' + esc(i.unit) + '</td><td class="src">' + esc(i.source) + '</td></tr>').join('') + '</tbody></table>';
    if (o.steps && o.steps.length) h += '<h4>Thay số và tính toán</h4><ol class="steps">' + o.steps.map((s) => '<li>' + esc(s) + '</li>').join('') + '</ol>';
    if (o.assumptions && o.assumptions.length) h += '<h4>Giả định</h4><ul>' + o.assumptions.map((s) => '<li>' + esc(s) + '</li>').join('') + '</ul>';
    if (o.warnings && o.warnings.length) h += '<h4>Cảnh báo và giới hạn</h4><ul class="warns">' + o.warnings.map((s) => '<li>' + esc(s) + '</li>').join('') + '</ul>';
    if (meta.limits) h += '<h4>Giới hạn của chỉ số</h4><p>' + esc(meta.limits) + '</p>';
    h += '<p class="tiny">' + esc(o.engine || 'NFT Calculation Engine') + ' · phiên bản công thức ' + esc(o.version || E.VERSION) + '</p>';
    return h;
  };
  function kindBadge(k) { return '<span class="badge ' + (/DEMO/.test(k) ? 'demo' : 'warn') + '">' + esc(k) + '</span>'; }
  U.kindBadge = kindBadge;

  // ---- Ô nhập ----
  U.field = (id, label, value, opts) => {
    opts = opts || {};
    const step = opts.step || 'any';
    return '<label class="fld' + (opts.cls ? ' ' + opts.cls : '') + '"><span>' + esc(label) + (opts.tip ? ' <i class="tip" title="' + esc(opts.tip) + '">?</i>' : '') + '</span><span class="inwrap"><input id="' + id + '" type="number" inputmode="decimal" step="' + step + '" value="' + esc(value) + '"' + (opts.min !== undefined ? ' min="' + opts.min + '"' : '') + '>' + (opts.suffix ? '<em>' + esc(opts.suffix) + '</em>' : '') + '</span></label>';
  };
  U.val = (id, pct) => { const el = document.getElementById(id); if (!el) return null; const v = parseFloat(String(el.value).replace(',', '.')); return Number.isFinite(v) ? (pct ? v / 100 : v) : null; };

  // ---- Biểu đồ đường SVG có crosshair + tooltip ----
  U.SERIES = ['var(--s1)', 'var(--s2)', 'var(--s3)', 'var(--s4)', 'var(--s7)'];
  U.lineChart = function (el, cfg) {
    // cfg: { x: [labels], series: [{name, data:[...], color, dash}], yFmt, xFmt, zero, area }
    const draw = () => {
      const W = el.clientWidth, H = el.clientHeight;
      if (!W || !H) return;
      const padL = 54, padR = 12, padT = 10, padB = 24, n = cfg.x.length;
      const all = cfg.series.flatMap((s) => s.data.filter(E.isNum));
      if (!all.length) { el.innerHTML = '<div class="empty">Chưa có dữ liệu</div>'; return; }
      let lo = Math.min(...all), hi = Math.max(...all);
      if (cfg.zero) { lo = Math.min(lo, 0); hi = Math.max(hi, 0); }
      if (lo === hi) { lo -= 1; hi += 1; }
      const pad = (hi - lo) * 0.06; lo -= pad; hi += pad;
      const X = (i) => padL + ((W - padL - padR) * i) / Math.max(1, n - 1), Y = (v) => padT + (H - padT - padB) * (1 - (v - lo) / (hi - lo));
      const yf = cfg.yFmt || ((v) => E.fmt(v, 0));
      let g = '';
      const ticks = 4;
      for (let k = 0; k <= ticks; k++) { const v = lo + ((hi - lo) * k) / ticks, y = Y(v); g += '<line x1="' + padL + '" x2="' + (W - padR) + '" y1="' + y + '" y2="' + y + '" class="grid"/><text x="' + (padL - 6) + '" y="' + (y + 4) + '" class="ax" text-anchor="end">' + esc(yf(v)) + '</text>'; }
      if (cfg.zero && lo < 0 && hi > 0) g += '<line x1="' + padL + '" x2="' + (W - padR) + '" y1="' + Y(0) + '" y2="' + Y(0) + '" class="zero"/>';
      const xt = W < 520 ? 3 : W < 760 ? 4 : 6;
      for (let k = 0; k < xt; k++) { const i = Math.round(((n - 1) * k) / (xt - 1)); g += '<text x="' + X(i) + '" y="' + (H - 6) + '" class="ax" text-anchor="' + (k === 0 ? 'start' : k === xt - 1 ? 'end' : 'middle') + '">' + esc((cfg.xFmt || ((x) => x))(cfg.x[i])) + '</text>'; }
      cfg.series.forEach((s, si) => {
        let d = '', on = false;
        s.data.forEach((v, i) => { if (E.isNum(v)) { d += (on ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(v).toFixed(1); on = true; } else on = false; });
        g += '<path d="' + d + '" fill="none" stroke="' + (s.color || U.SERIES[si]) + '" stroke-width="' + (s.width || 2) + '"' + (s.dash ? ' stroke-dasharray="4 3"' : '') + ' stroke-linejoin="round"/>';
      });
      g += '<line class="xh" x1="0" x2="0" y1="' + padT + '" y2="' + (H - padB) + '" visibility="hidden"/>';
      el.innerHTML = '<svg width="' + W + '" height="' + H + '" role="img" aria-label="' + esc(cfg.label || 'Biểu đồ') + '">' + g + '</svg><div class="ctip" hidden></div>';
      const svg = el.querySelector('svg'), tip = el.querySelector('.ctip'), xh = el.querySelector('.xh');
      svg.addEventListener('pointermove', (ev) => {
        const r = svg.getBoundingClientRect(), x = ev.clientX - r.left;
        const i = Math.max(0, Math.min(n - 1, Math.round(((x - padL) / (W - padL - padR)) * (n - 1))));
        xh.setAttribute('x1', X(i)); xh.setAttribute('x2', X(i)); xh.setAttribute('visibility', 'visible');
        tip.hidden = false;
        tip.innerHTML = '<b>' + esc((cfg.xFmt || ((x) => x))(cfg.x[i])) + '</b>' + cfg.series.map((s, si) => '<div><i style="background:' + (s.color || U.SERIES[si]) + '"></i>' + esc(s.name) + ': ' + esc(E.isNum(s.data[i]) ? yf(s.data[i]) : 'N/A') + '</div>').join('');
        const tx = X(i) + 12 + 180 > W ? X(i) - 190 : X(i) + 12;
        tip.style.left = Math.max(0, tx) + 'px'; tip.style.top = '8px';
      });
      svg.addEventListener('pointerleave', () => { tip.hidden = true; xh.setAttribute('visibility', 'hidden'); });
    };
    if (el._ro) el._ro.disconnect();
    el._ro = new ResizeObserver(draw); el._ro.observe(el);
    draw();
  };
  U.legend = (series) => (series.length < 2 ? '' : '<div class="legend">' + series.map((s, i) => '<span><i style="background:' + (s.color || U.SERIES[i]) + '"></i>' + esc(s.name) + '</span>').join('') + '</div>');

  // ---- Biểu đồ cột (HTML), dùng cho chuỗi BCTC ----
  U.bars = function (labels, vals, fmtf) {
    const mx = Math.max(...vals.filter(E.isNum).map(Math.abs), 1e-9);
    return '<div class="hbars">' + labels.map((l, i) => '<div class="hb"><span class="hl">' + esc(l) + '</span><span class="ht"><span class="hf' + (vals[i] < 0 ? ' neg' : '') + '" style="width:' + (E.isNum(vals[i]) ? (Math.abs(vals[i]) / mx) * 100 : 0) + '%"></span></span><span class="hv">' + esc(E.isNum(vals[i]) ? fmtf(vals[i]) : 'N/A') + '</span></div>').join('') + '</div>';
  };
  // Màu ô bản đồ nhiệt phân kỳ: đỏ (giảm) – xám – xanh (tăng)
  U.heat = function (v, span) {
    if (!E.isNum(v)) return 'background:var(--na)';
    const t = Math.max(-1, Math.min(1, v / span)), a = 0.12 + Math.abs(t) * 0.68;
    return 'background:' + (t >= 0 ? 'rgba(0,138,23,' + a + ')' : 'rgba(236,70,71,' + a + ')') + (Math.abs(t) > 0.55 ? ';color:#fff' : '');
  };
  U.copy = function (text) {
    try { navigator.clipboard.writeText(text).then(() => U.toast('Đã sao chép vào bộ nhớ tạm.', 'ok'), () => U.modal('Sao chép thủ công', '<textarea class="code" rows="14">' + esc(text) + '</textarea>')); }
    catch (e) { U.modal('Sao chép thủ công', '<textarea class="code" rows="14">' + esc(text) + '</textarea>'); }
  };

  // ---- Lưu tệp: dùng capability downloads khi chạy trong Claude; chạy local thì dùng liên kết tải xuống ----
  U.save = async function (filename, data) {
    try {
      if (G.claude && typeof G.claude.use === 'function') {
        const dl = await G.claude.use('downloads');
        if (!dl) { U.toast('Chế độ xem này không cho phép tải tệp.', 'bad'); return false; }
        await dl.save({ filename, data });
        U.toast('Đã lưu ' + filename, 'ok');
        return true;
      }
      const blob = data instanceof Blob ? data : new Blob([data]);
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = filename; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
      return true;
    } catch (e) {
      const code = e && e.code;
      U.toast(code === 'declined' ? 'Đã hủy lưu tệp.' : code === 'rate_limited' ? 'Đang có yêu cầu lưu khác, thử lại sau.' : 'Không lưu được tệp' + (code ? ' (' + code + ')' : '') + '.', 'bad');
      return false;
    }
  };
  U.learn = (html) => '<div class="learn-box"><b>Chế độ Học — giải thích</b>' + html + '</div>';
  U.na = (why) => '<span class="na-text" title="' + esc(why || '') + '">N/A</span>';
})(typeof window !== 'undefined' ? window : globalThis);
