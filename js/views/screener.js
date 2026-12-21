/* View: Bộ lọc cổ phiếu — điều kiện AND/OR, bộ lọc mẫu có giải thích, lưu bộ lọc, sắp xếp kết quả */
(function (G) {
  'use strict';
  const NFT = G.NFT, U = NFT.ui, E = NFT.engine, S = NFT.store, D = NFT.demo, SC = E.screener;
  const esc = U.esc, fmt = E.fmt, pct = E.pct;
  const st = { conds: SC.PRESETS[0].conds.map((c) => Object.assign({}, c)), preset: 0, sort: null, dir: -1 };
  const OPS = [['>', '>'], ['>=', '≥'], ['<', '<'], ['<=', '≤'], ['between', 'trong khoảng']];
  function universe() {
    const items = [];
    const seen = new Set();
    Object.values(S.companies()).forEach((co) => { seen.add(co.ticker); items.push({ ticker: co.ticker, name: co.name, sector: co.sector, exch: co.exch, bars: co.bars || S.importedBars[co.ticker] || null, co, kind: co.kind }); });
    D.UNIVERSE.forEach((u) => { if (!seen.has(u.ticker)) { seen.add(u.ticker); items.push({ ticker: u.ticker, name: u.name + ' (DEMO)', sector: u.sector, exch: u.exch, bars: u.bars, co: null, shares: u.shares, kind: 'DEMO' }); } });
    Object.entries(S.importedBars).forEach(([t, b]) => { if (!seen.has(t)) items.push({ ticker: t, name: t + ' (nhập CSV)', sector: 'Chưa phân loại', exch: 'Chưa xác định', bars: b, co: null, kind: 'IMPORTED' }); });
    return items;
  }
  function savedIv(t) { const v = S.valuations(t); if (!v.length) return null; const l = v[v.length - 1]; return E.isNum(l.weighted) ? l.weighted : l.dcf; }
  const fv = (f, v) => (!E.isNum(v) ? (typeof v === 'string' ? esc(v) : '<span class="na-text">N/A</span>') : f.type === 'pct' ? pct(v, 1) : Math.abs(v) >= 1000 ? fmt(v, 0) : fmt(v, 2));

  NFT.views.screener = {
    title: 'Bộ lọc cổ phiếu',
    render(main) {
      const rows = universe().map((it) => SC.metrics(it, D.INDEX, savedIv(it.ticker)));
      const res = SC.run(rows, st.conds);
      const used = [...new Set(st.conds.map((c) => c.field))].filter((k) => !['exch', 'sector'].includes(k));
      const cols = ['price', 'mcap'].concat(used.filter((k) => !['price', 'mcap'].includes(k))).map((k) => SC.FIELDS.find((f) => f.key === k));
      let list = res.pass.slice();
      if (st.sort) list.sort((a, b) => { const x = a[st.sort], y = b[st.sort]; if (!E.isNum(x)) return 1; if (!E.isNum(y)) return -1; return (x - y) * st.dir; });
      const sectors = [...new Set(rows.map((r) => r.sector))], exchs = [...new Set(rows.map((r) => r.exch))];
      const P = st.preset !== null ? SC.PRESETS[st.preset] : null;
      const saved = S.LS.get('screens', []);
      const fieldSel = (c, i) => '<select data-c="' + i + '" data-k="field" aria-label="Chỉ tiêu">' + ['Chung', 'Cơ bản', 'Định giá', 'Kỹ thuật'].map((g) => '<optgroup label="' + g + '">' + SC.FIELDS.filter((f) => f.group === g).map((f) => '<option value="' + f.key + '"' + (f.key === c.field ? ' selected' : '') + '>' + esc(f.label) + '</option>').join('') + '</optgroup>').join('') + '</select>';
      const condRow = (c, i) => {
        const f = SC.FIELDS.find((x) => x.key === c.field), txt = f.type === 'text';
        return '<div class="cond">' + (i === 0 ? '<span class="tiny">Nếu</span>' : '<select data-c="' + i + '" data-k="join" aria-label="Kết hợp"><option value="AND"' + (c.join === 'AND' ? ' selected' : '') + '>VÀ</option><option value="OR"' + (c.join === 'OR' ? ' selected' : '') + '>HOẶC</option></select>') + fieldSel(c, i) +
          (txt ? '<select data-c="' + i + '" data-k="op"><option value="is"' + (c.op === 'is' ? ' selected' : '') + '>là</option><option value="isnot"' + (c.op === 'isnot' ? ' selected' : '') + '>không là</option></select><select data-c="' + i + '" data-k="v">' + (c.field === 'sector' ? sectors : exchs).map((v) => '<option' + (v === c.v ? ' selected' : '') + '>' + esc(v) + '</option>').join('') + '</select><span></span>'
            : '<select data-c="' + i + '" data-k="op">' + OPS.map(([v, l]) => '<option value="' + v + '"' + (c.op === v ? ' selected' : '') + '>' + l + '</option>').join('') + '</select><input type="number" step="any" data-c="' + i + '" data-k="v" value="' + esc(c.v) + '" aria-label="Giá trị">' + (c.op === 'between' ? '<input type="number" step="any" data-c="' + i + '" data-k="v2" value="' + esc(c.v2 === undefined ? '' : c.v2) + '" aria-label="Giá trị 2">' : '<span class="tiny">' + (f.type === 'pct' ? 'nhập theo %' : '') + '</span>')) +
          '<button class="btn" data-del="' + i + '" aria-label="Xóa điều kiện">✕</button></div>';
      };
      main.innerHTML = '<div class="vh"><div><h1>Bộ lọc cổ phiếu</h1><p>Lọc ' + rows.length + ' mã (' + rows.filter((r) => r.hasFS).length + ' mã có BCTC) theo chỉ tiêu cơ bản, định giá và kỹ thuật. Điều kiện "VÀ" được ưu tiên trước "HOẶC". Cổ phiếu vượt qua bộ lọc không phải là khuyến nghị mua.</p></div><span class="badge demo">DEMO</span></div>' +
        '<div class="grid"><section class="card c12"><h3>Bộ lọc mẫu</h3><div class="preset">' + SC.PRESETS.map((p, i) => '<button class="btn' + (st.preset === i ? ' pri' : '') + '" data-preset="' + i + '">' + esc(p.name) + '</button>').join('') + '</div>' + (P ? '<p style="margin-top:8px"><b>Logic:</b> ' + esc(P.logic) + '<br><span class="muted"><b>Hạn chế:</b> ' + esc(P.limits) + '</span></p>' : '') + '</section>' +
        '<section class="card c8"><h3>Điều kiện <small>' + res.groups + ' nhóm "VÀ" nối bằng "HOẶC"</small></h3>' + st.conds.map(condRow).join('') + '<div class="btns"><button class="btn" id="addC">+ Thêm điều kiện</button><button class="btn" id="clrC">Xóa hết</button></div></section>' +
        '<section class="card c4"><h3>Lưu bộ lọc</h3><div class="form" style="grid-template-columns:1fr auto"><label class="fld"><span>Tên bộ lọc</span><input id="scName" placeholder="VD: Giá trị + chất lượng"></label><button class="btn" id="scSave" style="align-self:end">Lưu</button></div>' + (saved.length ? '<table class="tbl" style="margin-top:8px"><tbody>' + saved.map((s, i) => '<tr><td>' + esc(s.name) + '<br><span class="tiny">' + s.conds.length + ' điều kiện · ' + esc(s.at) + '</span></td><td class="r"><button class="btn" data-load="' + i + '">Mở</button> <button class="btn" data-sdel="' + i + '" aria-label="Xóa">✕</button></td></tr>').join('') + '</tbody></table>' : '<p class="tiny">Chưa có bộ lọc đã lưu.</p>') + '<p class="tiny">Cảnh báo khi có mã mới vượt bộ lọc: Giai đoạn 5.</p></section>' +
        '<section class="card c12"><h3>Kết quả: ' + list.length + ' mã <small>' + (res.missing ? res.missing + ' mã bị loại vì thiếu dữ liệu ở điều kiện cần thiết (N/A không được coi là đạt)' : '') + '</small></h3><div class="scroll"><table class="tbl"><thead><tr><th>Mã</th><th>Ngành</th><th>Sàn</th>' + cols.map((f) => '<th class="r sort" data-sort="' + f.key + '">' + esc(f.label) + (st.sort === f.key ? (st.dir < 0 ? ' ▼' : ' ▲') : '') + '</th>').join('') + '</tr></thead><tbody>' +
        (list.length ? list.map((m) => '<tr><td><button class="n" data-open="' + esc(m.ticker) + '" data-fs="' + (m.hasFS ? 1 : 0) + '">' + esc(m.ticker) + '</button>' + (m.hasFS ? '' : ' <span class="tiny">giá</span>') + '</td><td>' + esc(m.sector) + '</td><td>' + esc(m.exch) + '</td>' + cols.map((f) => '<td class="r">' + fv(f, m[f.key]) + '</td>').join('') + '</tr>').join('') : '<tr><td colspan="' + (cols.length + 3) + '" class="muted">Không có mã nào thỏa điều kiện.</td></tr>') +
        '</tbody></table></div><p class="tiny">Chỉ tiêu cơ bản tính bởi Calculation Engine trên BCTC năm gần nhất. Ngân hàng và chứng khoán DEMO chỉ có dữ liệu giá (cấu trúc BCTC khác chưa mô phỏng). "Giá trị nội tại đã lưu" lấy từ phiên bản định giá gần nhất bạn đã lưu cho mã đó.</p></section></div>';
      const re = () => { NFT.app.render(); };
      U.$$('[data-preset]', main).forEach((b) => b.addEventListener('click', () => { st.preset = +b.dataset.preset; st.conds = SC.PRESETS[st.preset].conds.map((c) => Object.assign({}, c)); st.sort = null; re(); }));
      U.$$('[data-c]', main).forEach((el) => el.addEventListener('change', () => {
        const c = st.conds[+el.dataset.c], k = el.dataset.k;
        if (k === 'field') { c.field = el.value; const f = SC.FIELDS.find((x) => x.key === el.value); if (f.type === 'text') { c.op = 'is'; c.v = (el.value === 'sector' ? sectors : exchs)[0]; } else { c.op = '>'; c.v = 0; } }
        else if (k === 'v' || k === 'v2') c[k] = SC.FIELDS.find((x) => x.key === c.field).type === 'text' ? el.value : parseFloat(el.value);
        else c[k] = el.value;
        st.preset = null; re();
      }));
      U.$$('[data-del]', main).forEach((b) => b.addEventListener('click', () => { st.conds.splice(+b.dataset.del, 1); st.preset = null; re(); }));
      U.$('#addC').addEventListener('click', () => { st.conds.push({ join: 'AND', field: 'roe', op: '>', v: 10 }); st.preset = null; re(); });
      U.$('#clrC').addEventListener('click', () => { st.conds = []; st.preset = null; re(); });
      U.$$('[data-sort]', main).forEach((th) => th.addEventListener('click', () => { if (st.sort === th.dataset.sort) st.dir = -st.dir; else { st.sort = th.dataset.sort; st.dir = -1; } re(); }));
      U.$$('[data-open]', main).forEach((b) => b.addEventListener('click', () => { if (b.dataset.fs === '1') { NFT.app.setTicker(b.dataset.open); NFT.app.go('research'); } else { NFT.app.taTicker = b.dataset.open; NFT.app.go('technical'); } }));
      U.$('#scSave').addEventListener('click', () => { const name = U.$('#scName').value.trim(); if (!name || !st.conds.length) { U.toast('Nhập tên và ít nhất một điều kiện.', 'bad'); return; } saved.push({ name, conds: st.conds, at: new Date().toLocaleDateString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' }) }); S.LS.set('screens', saved); U.toast('Đã lưu bộ lọc.', 'ok'); re(); });
      U.$$('[data-load]', main).forEach((b) => b.addEventListener('click', () => { st.conds = saved[+b.dataset.load].conds.map((c) => Object.assign({}, c)); st.preset = null; re(); }));
      U.$$('[data-sdel]', main).forEach((b) => b.addEventListener('click', () => { saved.splice(+b.dataset.sdel, 1); S.LS.set('screens', saved); re(); }));
    },
  };
})(typeof window !== 'undefined' ? window : globalThis);
