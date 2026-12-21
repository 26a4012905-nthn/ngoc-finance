/* View: Phân tích kỹ thuật — biểu đồ nến (canvas), chỉ báo có tham số, truy vết từng bước, tóm tắt kỹ thuật, kịch bản giá, lưu phân tích, nhập OHLCV.
 * v3.5.0: giao diện kiểu terminal giao dịch — thanh công cụ, con trỏ chữ thập có nhãn giá/ngày, dòng OHLC theo chuột,
 * nhãn giá cuối, kéo để xem quá khứ, cuộn chuột để phóng to/thu nhỏ, kiểu Nến/Đường, danh sách mã. Không đổi công thức chỉ báo. */
(function (G) {
  'use strict';
  const NFT = G.NFT, U = NFT.ui, E = NFT.engine, S = NFT.store, T = E.technical, D = NFT.demo;
  const esc = U.esc, fmt = E.fmt;
  const st = { ticker: null, tf: 'D', range: 252, off: 0, type: 'candle', sel: null, p: { sma1: 20, sma2: 50, sma3: 200, ema: 21, bb: 20, bbk: 2, rsi: 14, mf: 12, ms: 26, msig: 9, atr: 14 }, on: { sma1: true, sma2: true, sma3: false, ema: false, bb: true, vol: true, rsi: true, macd: true } };

  function sources() {
    const out = {};
    Object.values(S.companies()).forEach((c) => { if (c.bars) out[c.ticker] = { bars: c.bars, label: c.ticker + ' — ' + c.name, kind: c.kind }; });
    D.UNIVERSE.forEach((u) => { if (!out[u.ticker]) out[u.ticker] = { bars: u.bars, label: u.ticker + ' — ' + u.name + ' (DEMO)', kind: 'DEMO' }; });
    out['DEMO-INDEX'] = { bars: D.INDEX.map((x, i) => ({ d: x.d, o: i ? D.INDEX[i - 1].c : x.c, h: Math.max(x.c, i ? D.INDEX[i - 1].c : x.c), l: Math.min(x.c, i ? D.INDEX[i - 1].c : x.c), c: x.c, v: 0 })), label: 'DEMO-INDEX (chỉ số giả lập)', kind: 'DEMO' };
    Object.entries(S.importedBars).forEach(([t, b]) => (out[t] = { bars: b, label: t + ' — nhập CSV', kind: 'IMPORTED' }));
    return out;
  }
  function aggregate(bars, tf) {
    if (tf === 'D') return bars;
    const key = (d) => { const x = E.parseDate(d); if (tf === 'M') return d.slice(0, 7); const day = (x.getUTCDay() + 6) % 7; return E.iso(new Date(x.getTime() - day * 86400000)); };
    const out = [];
    bars.forEach((b) => { const k = key(b.d), l = out[out.length - 1]; if (l && l.k === k) { l.h = Math.max(l.h, b.h); l.l = Math.min(l.l, b.l); l.c = b.c; l.v += b.v; l.d = b.d; } else out.push({ k, d: b.d, o: b.o, h: b.h, l: b.l, c: b.c, v: b.v }); });
    return out;
  }
  function compute(bars) {
    const c = bars.map((b) => b.c), h = bars.map((b) => b.h), l = bars.map((b) => b.l), v = bars.map((b) => b.v), P = st.p;
    return { c, h, l, v, d: bars.map((b) => b.d), sma1: T.sma(c, P.sma1), sma2: T.sma(c, P.sma2), sma3: T.sma(c, P.sma3), ema: T.ema(c, P.ema), bb: T.bollinger(c, P.bb, P.bbk), rsi: T.rsi(c, P.rsi).rsi, macd: T.macd(c, P.mf, P.ms, P.msig), atr: T.atr(h, l, c, P.atr).atr, vma: T.sma(v, 20) };
  }

  const TF_L = { D: 'Ngày', W: 'Tuần', M: 'Tháng' };
  /* Mốc lưới "đẹp" (1, 2, 2,5, 5 × 10^k) cho trục giá. */
  function ticks(lo, hi, k) {
    const raw = (hi - lo) / k; if (!(raw > 0)) return [lo];
    const mag = Math.pow(10, Math.floor(Math.log10(raw))), step = [1, 2, 2.5, 5, 10].map((x) => x * mag).find((x) => x >= raw);
    const out = []; for (let v = Math.ceil(lo / step) * step; v <= hi + 1e-9; v += step) out.push(v); return out;
  }
  function drawChart(cv, bars, I, hov) {
    const ctx = cv.getContext('2d'), dpr = G.devicePixelRatio || 1, W = cv.clientWidth, H = cv.clientHeight;
    if (!W || !H) return null;
    cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const probe = document.createElement('span'); document.body.appendChild(probe); const col = (v) => { probe.style.color = 'var(' + v + ')'; return getComputedStyle(probe).color || '#888'; };
    const C = { up: col('--up'), down: col('--down'), line: col('--line'), muted: col('--muted'), ink: col('--ink'), surf: col('--surf'), acc: col('--accent'), s1: col('--s1'), s2: col('--s2'), s3: col('--s3'), s4: col('--s4'), s7: col('--s7') }; probe.remove();
    ctx.clearRect(0, 0, W, H);
    const n = bars.length;
    st.range = Math.max(Math.min(20, n), Math.min(n, st.range)); st.off = Math.max(0, Math.min(n - st.range, st.off));
    const to = n - st.off, from = Math.max(0, to - st.range), vis = to - from;
    const padR = 68, padL = 4, padB = 22, pw = W - padL - padR, bw = pw / vis;
    const panels = [['price', 1]];
    if (st.on.vol) panels.push(['vol', 0.2]); if (st.on.rsi) panels.push(['rsi', 0.26]); if (st.on.macd) panels.push(['macd', 0.26]);
    const tot = panels.reduce((a, p) => a + p[1], 0), gap = 6, top = 4, avail = H - padB - top - gap * (panels.length - 1);
    let y0 = top; const geo = {};
    panels.forEach(([k, w]) => { const hh = (avail * w) / tot; geo[k] = { y: y0, h: hh }; y0 += hh + gap; });
    const X = (i) => padL + (i - from + 0.5) * bw;
    const font = (w, sz) => { ctx.font = (w || 400) + ' ' + (sz || 11) + 'px "Be Vietnam Pro",system-ui,sans-serif'; };
    const panel = (k, lo, hi, fmtv, lines) => {
      const g = geo[k], Y = (v) => g.y + g.h * (1 - (v - lo) / (hi - lo || 1));
      ctx.strokeStyle = C.line; ctx.lineWidth = 1; ctx.fillStyle = C.muted; font(400, 11); ctx.textAlign = 'left';
      ctx.globalAlpha = 0.55;
      (lines || ticks(lo, hi, Math.max(2, Math.round(g.h / 55)))).forEach((v) => { const y = Math.round(Y(v)) + 0.5; if (y < g.y + 6 || y > g.y + g.h - 2) return; ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(W - padR, y); ctx.stroke(); ctx.globalAlpha = 1; ctx.fillText(fmtv(v), W - padR + 6, y + 4); ctx.globalAlpha = 0.55; });
      ctx.globalAlpha = 1;
      ctx.beginPath(); ctx.moveTo(W - padR + 0.5, g.y); ctx.lineTo(W - padR + 0.5, g.y + g.h); ctx.stroke();
      if (k !== 'price') { ctx.beginPath(); ctx.moveTo(padL, g.y - gap / 2); ctx.lineTo(W, g.y - gap / 2); ctx.stroke(); }
      g.Y = Y; g.lo = lo; g.hi = hi; g.fmt = fmtv;
      return Y;
    };
    const line = (arr, Y, color, w, dash) => { ctx.strokeStyle = color; ctx.lineWidth = w || 1.5; ctx.setLineDash(dash || []); ctx.beginPath(); let on = false; for (let i = from; i < to; i++) { if (!E.isNum(arr[i])) { on = false; continue; } const x = X(i), y = Y(arr[i]); on ? ctx.lineTo(x, y) : ctx.moveTo(x, y); on = true; } ctx.stroke(); ctx.setLineDash([]); };
    // Lưới dọc theo mốc ngày
    const k = Math.max(1, Math.round(vis / Math.max(3, Math.floor(pw / 110))));
    const dIdx = []; for (let i = from + Math.round(k / 2); i < to - k / 4; i += k) dIdx.push(i);
    ctx.strokeStyle = C.line; ctx.globalAlpha = 0.35; dIdx.forEach((i) => { const x = Math.round(X(i)) + 0.5; ctx.beginPath(); ctx.moveTo(x, top); ctx.lineTo(x, H - padB); ctx.stroke(); }); ctx.globalAlpha = 1;
    // Giá
    let lo = Infinity, hi = -Infinity;
    for (let i = from; i < to; i++) { lo = Math.min(lo, st.type === 'line' ? bars[i].c : bars[i].l, st.on.bb && E.isNum(I.bb.lo[i]) ? I.bb.lo[i] : Infinity); hi = Math.max(hi, st.type === 'line' ? bars[i].c : bars[i].h, st.on.bb && E.isNum(I.bb.up[i]) ? I.bb.up[i] : -Infinity); }
    const pad = (hi - lo) * 0.08 || 1; lo -= pad; hi += pad * 1.6; // chừa chỗ cho dòng OHLC
    const pf = (v) => fmt(v, Math.abs(v) < 100 ? 2 : 0);
    const Yp = panel('price', lo, hi, pf);
    if (st.on.bb) {
      ctx.fillStyle = C.s7; ctx.globalAlpha = 0.06; ctx.beginPath(); let st0 = true;
      for (let i = from; i < to; i++) if (E.isNum(I.bb.up[i])) { st0 ? ctx.moveTo(X(i), Yp(I.bb.up[i])) : ctx.lineTo(X(i), Yp(I.bb.up[i])); st0 = false; }
      for (let i = to - 1; i >= from; i--) if (E.isNum(I.bb.lo[i])) ctx.lineTo(X(i), Yp(I.bb.lo[i]));
      ctx.closePath(); ctx.fill(); ctx.globalAlpha = 1;
      line(I.bb.up, Yp, C.s7, 1, [4, 3]); line(I.bb.lo, Yp, C.s7, 1, [4, 3]); line(I.bb.mid, Yp, C.s7, 1);
    }
    if (st.type === 'line') {
      const g0 = geo.price, grd = ctx.createLinearGradient(0, g0.y, 0, g0.y + g0.h); grd.addColorStop(0, C.acc); grd.addColorStop(1, 'transparent');
      ctx.beginPath(); for (let i = from; i < to; i++) { const x = X(i), y = Yp(bars[i].c); i === from ? ctx.moveTo(x, y) : ctx.lineTo(x, y); } ctx.lineTo(X(to - 1), g0.y + g0.h); ctx.lineTo(X(from), g0.y + g0.h); ctx.closePath(); ctx.globalAlpha = 0.16; ctx.fillStyle = grd; ctx.fill(); ctx.globalAlpha = 1;
      line(I.c, Yp, C.acc, 2);
    } else {
      for (let i = from; i < to; i++) {
        const b = bars[i], x = X(i), up = b.c >= b.o, cl = up ? C.up : C.down;
        ctx.strokeStyle = cl; ctx.fillStyle = cl; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(Math.round(x) + 0.5, Yp(b.h)); ctx.lineTo(Math.round(x) + 0.5, Yp(b.l)); ctx.stroke();
        const bwid = Math.max(1, bw * 0.72), t0 = Yp(Math.max(b.o, b.c)), hgt = Math.max(1, Math.abs(Yp(b.o) - Yp(b.c)));
        ctx.fillRect(x - bwid / 2, t0, bwid, hgt);
      }
    }
    if (st.on.sma1) line(I.sma1, Yp, C.s1, 1.5); if (st.on.sma2) line(I.sma2, Yp, C.s2, 1.5); if (st.on.sma3) line(I.sma3, Yp, C.s3, 1.5); if (st.on.ema) line(I.ema, Yp, C.s4, 1.5);
    if (st.on.vol && geo.vol) { let mv = 0; for (let i = from; i < to; i++) mv = Math.max(mv, bars[i].v); const Yv = panel('vol', 0, mv * 1.1 || 1, (v) => (v >= 1e6 ? fmt(v / 1e6, 1) + 'tr' : fmt(v, 0)), [mv]); for (let i = from; i < to; i++) { ctx.fillStyle = bars[i].c >= bars[i].o ? C.up : C.down; ctx.globalAlpha = 0.45; ctx.fillRect(X(i) - Math.max(1, bw * 0.72) / 2, Yv(bars[i].v), Math.max(1, bw * 0.72), geo.vol.y + geo.vol.h - Yv(bars[i].v)); } ctx.globalAlpha = 1; line(I.vma, Yv, C.muted, 1); }
    if (st.on.rsi && geo.rsi) { const Yr = panel('rsi', 0, 100, (v) => fmt(v, 0), [30, 50, 70]); ctx.fillStyle = C.s7; ctx.globalAlpha = 0.06; ctx.fillRect(padL, Yr(70), pw, Yr(30) - Yr(70)); ctx.globalAlpha = 1; line(I.rsi, Yr, C.s7, 1.5); }
    if (st.on.macd && geo.macd) { let m = 0; for (let i = from; i < to; i++) [I.macd.line[i], I.macd.signal[i], I.macd.hist[i]].forEach((v) => { if (E.isNum(v)) m = Math.max(m, Math.abs(v)); }); m = m || 1; const Ym = panel('macd', -m * 1.15, m * 1.15, (v) => fmt(v, Math.abs(v) < 10 ? 2 : 0), [-m, 0, m]); for (let i = from; i < to; i++) { const v = I.macd.hist[i]; if (!E.isNum(v)) continue; ctx.fillStyle = v >= 0 ? C.up : C.down; ctx.globalAlpha = 0.45; ctx.fillRect(X(i) - Math.max(1, bw * 0.6) / 2, Math.min(Ym(0), Ym(v)), Math.max(1, bw * 0.6), Math.abs(Ym(v) - Ym(0))); } ctx.globalAlpha = 1; line(I.macd.line, Ym, C.s1, 1.3); line(I.macd.signal, Ym, C.s2, 1.3); }
    // Trục ngày
    ctx.fillStyle = C.muted; font(400, 11); ctx.textAlign = 'center';
    ctx.strokeStyle = C.line; ctx.beginPath(); ctx.moveTo(0, H - padB + 0.5); ctx.lineTo(W, H - padB + 0.5); ctx.stroke();
    dIdx.forEach((i) => ctx.fillText(st.tf === 'D' && vis < 90 ? E.dmy(bars[i].d).slice(0, 5) : E.dmy(bars[i].d).slice(3), X(i), H - 7));
    const tag = (y, txt, bg, fg) => { font(600, 11); const w = Math.max(padR - 4, ctx.measureText(txt).width + 12); ctx.fillStyle = bg; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(W - padR + 1, y - 9, w, 18, 3) : ctx.rect(W - padR + 1, y - 9, w, 18); ctx.fill(); ctx.fillStyle = fg; ctx.textAlign = 'left'; ctx.fillText(txt, W - padR + 7, y + 4); };
    // Giá cuối
    const L = bars[n - 1], Lp = n > 1 ? bars[n - 2].c : L.o, ly = Yp(L.c);
    if (ly > geo.price.y && ly < geo.price.y + geo.price.h) { ctx.strokeStyle = L.c >= Lp ? C.up : C.down; ctx.setLineDash([2, 3]); ctx.beginPath(); ctx.moveTo(padL, Math.round(ly) + 0.5); ctx.lineTo(W - padR, Math.round(ly) + 0.5); ctx.stroke(); ctx.setLineDash([]); tag(ly, pf(L.c), L.c >= Lp ? C.up : C.down, '#fff'); }
    if (st.sel !== null && st.sel >= from && st.sel < to) { ctx.strokeStyle = C.acc; ctx.setLineDash([3, 3]); ctx.beginPath(); ctx.moveTo(X(st.sel), top); ctx.lineTo(X(st.sel), H - padB); ctx.stroke(); ctx.setLineDash([]); }
    // Con trỏ chữ thập
    const hi2 = hov ? Math.max(from, Math.min(to - 1, hov.i)) : null;
    if (hov) {
      const x = Math.round(X(hi2)) + 0.5, y = Math.round(hov.y) + 0.5;
      ctx.strokeStyle = C.muted; ctx.setLineDash([4, 4]); ctx.beginPath(); ctx.moveTo(x, top); ctx.lineTo(x, H - padB); if (y < H - padB) { ctx.moveTo(padL, y); ctx.lineTo(W - padR, y); } ctx.stroke(); ctx.setLineDash([]);
      const pg = Object.values(geo).find((g) => hov.y >= g.y && hov.y <= g.y + g.h);
      if (pg && pg.Y) tag(hov.y, pg.fmt(pg.lo + (1 - (hov.y - pg.y) / pg.h) * (pg.hi - pg.lo)), C.ink, C.surf);
      const dt = E.dmy(bars[hi2].d); font(600, 11); const dw = ctx.measureText(dt).width + 14; ctx.fillStyle = C.ink; ctx.fillRect(Math.max(0, Math.min(W - padR - dw, x - dw / 2)), H - padB + 2, dw, 18); ctx.fillStyle = C.surf; ctx.textAlign = 'center'; ctx.fillText(dt, Math.max(dw / 2, Math.min(W - padR - dw / 2, x)), H - padB + 15);
    }
    // Dòng OHLC và giá trị chỉ báo (theo nến dưới con trỏ, mặc định nến cuối)
    const ix = hi2 !== null ? hi2 : to - 1, b = bars[ix], pc = ix > 0 ? bars[ix - 1].c : b.o, ch = b.c - pc, up = ch >= 0;
    let x0 = padL + 8; const yL = geo.price.y + 16;
    const put = (txt, color, w) => { font(w || 400, 12); ctx.fillStyle = color; ctx.textAlign = 'left'; ctx.fillText(txt, x0, yL); x0 += ctx.measureText(txt).width + 6; };
    put(st.ticker, C.ink, 700); put('· ' + TF_L[st.tf], C.muted);
    [['O', b.o], ['H', b.h], ['L', b.l], ['C', b.c]].forEach(([l, v]) => { put(l, C.muted); x0 -= 3; put(pf(v), up ? C.up : C.down, 600); });
    put((up ? '+' : '') + pf(ch) + ' (' + (up ? '+' : '') + fmt((ch / pc) * 100, 2) + '%)', up ? C.up : C.down, 600);
    x0 = padL + 8; const y2 = yL + 17;
    const put2 = (txt, color) => { font(500, 11.5); ctx.fillStyle = color; ctx.fillText(txt, x0, y2); x0 += ctx.measureText(txt).width + 12; };
    if (st.on.sma1 && E.isNum(I.sma1[ix])) put2('SMA ' + st.p.sma1 + ' ' + pf(I.sma1[ix]), C.s1);
    if (st.on.sma2 && E.isNum(I.sma2[ix])) put2('SMA ' + st.p.sma2 + ' ' + pf(I.sma2[ix]), C.s2);
    if (st.on.sma3 && E.isNum(I.sma3[ix])) put2('SMA ' + st.p.sma3 + ' ' + pf(I.sma3[ix]), C.s3);
    if (st.on.ema && E.isNum(I.ema[ix])) put2('EMA ' + st.p.ema + ' ' + pf(I.ema[ix]), C.s4);
    if (st.on.bb && E.isNum(I.bb.up[ix])) put2('BB ' + pf(I.bb.up[ix]) + ' / ' + pf(I.bb.lo[ix]), C.s7);
    const lab = { vol: () => 'Khối lượng ' + fmt(b.v, 0), rsi: () => 'RSI(' + st.p.rsi + ') ' + (E.isNum(I.rsi[ix]) ? fmt(I.rsi[ix], 1) : 'N/A'), macd: () => 'MACD(' + st.p.mf + ',' + st.p.ms + ',' + st.p.msig + ') ' + (E.isNum(I.macd.line[ix]) ? fmt(I.macd.line[ix], 2) + ' / ' + fmt(I.macd.signal[ix], 2) : 'N/A') };
    Object.keys(lab).forEach((key) => { if (!geo[key]) return; font(500, 11); ctx.fillStyle = C.muted; ctx.textAlign = 'left'; ctx.fillText(lab[key](), padL + 8, geo[key].y + 13); });
    return { from, to, bw, padL, idxAt: (x) => Math.max(from, Math.min(to - 1, Math.floor((x - padL) / bw) + from)) };
  }

  function traceBox(I, bars, i) {
    if (i === null) return '<p class="muted">Nhấn vào một cây nến trên biểu đồ để xem cách tính từng chỉ báo tại phiên đó.</p>';
    const P = st.p, b = bars[i];
    const traces = [T.traceSMA(I.c, I.d.map(E.dmy), P.sma1, i), T.traceEMA(I.c, I.d.map(E.dmy), P.ema, i), T.traceRSI(I.c, I.d.map(E.dmy), P.rsi, i), T.traceMACD(I.c, I.d.map(E.dmy), P.mf, P.ms, P.msig, i), T.traceBB(I.c, I.d.map(E.dmy), P.bb, P.bbk, i), i > 0 ? T.traceATR(I.h, I.l, I.c, I.d.map(E.dmy), P.atr, i) : E.fail({ name: 'ATR' }, 'Phiên đầu tiên.')];
    return '<table class="kv"><tr><th>Phiên</th><td>' + esc(E.dmy(b.d)) + '</td></tr><tr><th>O / H / L / C</th><td>' + [b.o, b.h, b.l, b.c].map((x) => fmt(x, x < 100 ? 2 : 0)).join(' / ') + '</td></tr><tr><th>Khối lượng</th><td>' + fmt(b.v, 0) + '</td></tr></table><table class="tbl" style="margin-top:6px"><tbody>' + traces.map((r) => '<tr><td>' + esc(r.name.split(' tại ')[0]) + '</td><td class="r">' + U.num(r, r.valid ? fmt(r.value, 2) : 'N/A') + '</td><td class="tiny">' + esc(r.valid ? '' : r.warnings[0]) + '</td></tr>').join('') + '</tbody></table><p class="tiny">Nhấn vào giá trị để xem công thức, dữ liệu đầu vào và từng bước tính.</p>';
  }

  NFT.views.technical = {
    title: 'Phân tích kỹ thuật',
    render(main, ctx) {
      const src = sources();
      if (NFT.app.taTicker) { st.ticker = NFT.app.taTicker; NFT.app.taTicker = null; st.sel = null; }
      if (!st.ticker || !src[st.ticker]) st.ticker = src[ctx.co.ticker] ? ctx.co.ticker : 'DMT';
      const S0 = src[st.ticker], bars = aggregate(S0.bars, st.tf), I = compute(bars);
      const issues = T.validateOHLCV(bars);
      const sum = T.summary(bars);
      const last = bars[bars.length - 1], atr = sum.atr;
      const s1 = sum.supports[sum.supports.length - 1], r1 = sum.resist[sum.resist.length - 1];
      const rr = s1 && r1 && E.isNum(atr) ? { stop: s1.p - atr, target: r1.p, ratio: (r1.p - last.c) / (last.c - (s1.p - atr)) } : null;
      const P = st.p;
      const tog = (k, l, color) => '<label style="display:inline-flex;gap:6px;align-items:center;margin-right:12px;font-size:13px"><input type="checkbox" data-on="' + k + '"' + (st.on[k] ? ' checked' : '') + '>' + (color ? '<i style="display:inline-block;width:12px;height:3px;background:' + color + '"></i>' : '') + esc(l) + '</label>';
      const saved = S.taNotes(st.ticker);
      const chip = (k, l, color) => '<label class="tv-chip' + (st.on[k] ? ' on' : '') + '"' + (color ? ' style="--cc:' + color + '"' : '') + '><input type="checkbox" data-on="' + k + '"' + (st.on[k] ? ' checked' : '') + '>' + (color ? '<i></i>' : '') + esc(l) + '</label>';
      const segb = (attr, cur, items) => '<div class="tv-seg">' + items.map(([v, l]) => '<button data-' + attr + '="' + v + '"' + (String(cur) === String(v) ? ' class="on"' : '') + '>' + esc(l) + '</button>').join('') + '</div>';
      const wl = Object.entries(src).map(([k, v]) => { const b = v.bars, L = b[b.length - 1], pc = b.length > 1 ? b[b.length - 2].c : L.o, ch = L.c / pc - 1; return '<button class="wl-r' + (k === st.ticker ? ' on' : '') + '" data-wl="' + esc(k) + '"><b>' + esc(k) + '</b><span class="r">' + fmt(L.c, L.c < 100 ? 2 : 0) + '</span><span class="r ' + (ch >= 0 ? 'up' : 'down') + '">' + (ch >= 0 ? '+' : '') + E.pct(ch, 2) + '</span><small>' + esc(v.kind === 'DEMO' ? 'DEMO' : 'Nhập') + '</small></button>'; }).join('');
      const RG = [[21, '1T'], [63, '3T'], [126, '6T'], [252, '1N'], [756, '3N'], [10000, 'Tất cả']];
      main.innerHTML = '<div class="vh"><div><h1>Phân tích kỹ thuật</h1><p>' + esc(S0.label) + ' · ' + bars.length + ' nến · ' + (S0.kind === 'DEMO' ? '<span class="badge demo">DEMO</span>' : '<span class="badge warn">Dữ liệu nhập</span>') + ' Giá chưa điều chỉnh = đã điều chỉnh (dữ liệu DEMO không có chia tách/cổ tức).</p></div></div>' +
        (issues.length ? '<div class="callout">Kiểm tra chất lượng OHLCV: ' + issues.length + ' vấn đề. ' + esc(issues.slice(0, 3).join(' ')) + '</div>' : '') +
        '<div class="grid"><section class="card c12 tv"><div class="tv-bar"><label class="tv-sym"><span class="sr">Mã</span><select id="taTk">' + Object.entries(src).map(([k, v]) => '<option value="' + esc(k) + '"' + (k === st.ticker ? ' selected' : '') + '>' + esc(v.label) + '</option>').join('') + '</select></label>' +
        segb('tf', st.tf, [['D', 'Ngày'], ['W', 'Tuần'], ['M', 'Tháng']]) + segb('ty', st.type, [['candle', 'Nến'], ['line', 'Đường']]) +
        '<div class="tv-chips">' + chip('sma1', 'SMA ' + P.sma1, 'var(--s1)') + chip('sma2', 'SMA ' + P.sma2, 'var(--s2)') + chip('sma3', 'SMA ' + P.sma3, 'var(--s3)') + chip('ema', 'EMA ' + P.ema, 'var(--s4)') + chip('bb', 'Bollinger', 'var(--s7)') + chip('vol', 'Khối lượng') + chip('rsi', 'RSI') + chip('macd', 'MACD') + '</div></div>' +
        '<div class="tv-body"><div class="cv tv-cv"><canvas id="taCv" aria-label="Biểu đồ ' + esc(st.ticker) + ': kéo để xem quá khứ, cuộn chuột để phóng to, bấm vào nến để truy vết chỉ báo"></canvas></div>' +
        '<aside class="tv-wl" aria-label="Danh sách mã"><div class="wl-h"><b>Danh sách mã</b><small>Giá cuối · % phiên</small></div><div class="wl-list">' + wl + '</div></aside></div>' +
        '<div class="tv-foot">' + segb('rg', RG.find(([v]) => v === st.range) ? st.range : '', RG) + '<span class="tiny">Kéo để xem quá khứ · cuộn chuột để phóng to/thu nhỏ · bấm vào nến để truy vết · <button class="n" id="taReset">Về phiên mới nhất</button></span></div></section>' +
        '<section class="card c12"><h3>Truy vết chỉ báo tại phiên</h3><div id="taTrace">' + traceBox(I, bars, st.sel) + '</div></section>' +
        '<section class="card c12 pro-only"><h3>Tham số chỉ báo <small>thay đổi để tính lại toàn bộ</small></h3><div class="form">' + [['sma1', 'SMA nhanh'], ['sma2', 'SMA trung'], ['sma3', 'SMA dài'], ['ema', 'EMA'], ['bb', 'Bollinger n'], ['bbk', 'Bollinger k'], ['rsi', 'RSI n'], ['mf', 'MACD nhanh'], ['ms', 'MACD chậm'], ['msig', 'MACD signal'], ['atr', 'ATR n']].map(([k, l]) => U.field('tp_' + k, l, P[k], { min: 1, step: k === 'bbk' ? 0.1 : 1 })).join('') + '</div></section>' +
        '<section class="card c6"><h3>Technical Summary <small>quy tắc định lượng · phiên ' + esc(E.dmy(last.d)) + '</small></h3><table class="tbl stack"><thead><tr><th>Hạng mục</th><th>Kết luận</th><th>Lý do / dữ liệu</th></tr></thead><tbody>' + sum.items.map((x) => '<tr><td>' + esc(x.k) + '</td><td><span class="pill ' + (x.state === 'up' ? 'up' : x.state === 'down' ? 'down' : '') + '">' + (x.state === 'up' ? '▲ ' : x.state === 'down' ? '▼ ' : '■ ') + esc(x.label) + '</span></td><td class="tiny">' + esc(x.why) + '</td></tr>').join('') + '</tbody></table>' + (sum.conflicts.length ? '<div class="callout">' + esc(sum.conflicts.join(' ')) + '</div>' : '') + '<p class="tiny">Mỗi kết luận là kết quả của quy tắc ghi trong cột lý do, không phải dự báo chắc chắn. Không cộng điểm máy móc các chỉ báo trùng thông tin (MA và MACD cùng đo xu hướng).</p></section>' +
        '<section class="card c6"><h3>Hỗ trợ · Kháng cự · Kịch bản giá</h3><table class="tbl"><thead><tr><th>Vùng</th><th class="r">Giá</th><th>Ngày hình thành</th></tr></thead><tbody>' + sum.resist.slice().reverse().map((x) => '<tr><td>Kháng cự (đỉnh swing)</td><td class="r down">' + fmt(x.p, 0) + '</td><td>' + E.dmy(x.d) + '</td></tr>').join('') + '<tr class="sub"><td>Giá đóng cửa</td><td class="r">' + fmt(last.c, 0) + '</td><td>' + E.dmy(last.d) + '</td></tr>' + sum.supports.slice().reverse().map((x) => '<tr><td>Hỗ trợ (đáy swing)</td><td class="r up">' + fmt(x.p, 0) + '</td><td>' + E.dmy(x.d) + '</td></tr>').join('') + '</tbody></table>' +
        '<ul class="list" style="margin-top:8px"><li><b>Kịch bản tăng:</b> ' + (r1 ? 'xác nhận khi đóng cửa trên ' + fmt(r1.p, 0) + ' với khối lượng > TB20; vô hiệu nếu quay lại dưới ' + fmt(r1.p, 0) + ' trong 3 phiên.' : 'chưa có kháng cự swing phía trên — giá gần đỉnh dữ liệu.') + '</li><li><b>Kịch bản giảm:</b> ' + (s1 ? 'xác nhận khi đóng cửa dưới ' + fmt(s1.p, 0) + '; vô hiệu nếu lấy lại vùng này.' : 'chưa có hỗ trợ swing phía dưới.') + '</li><li><b>Kịch bản đi ngang:</b> ' + (s1 && r1 ? 'dao động trong ' + fmt(s1.p, 0) + ' – ' + fmt(r1.p, 0) + '.' : 'chưa xác định biên.') + '</li></ul>' +
        (rr ? '<p>Risk/Reward minh họa: dừng lỗ = hỗ trợ − 1×ATR = ' + fmt(rr.stop, 0) + '; mục tiêu = kháng cự ' + fmt(rr.target, 0) + ' → R/R = <b>' + fmt(rr.ratio, 2) + '</b>.</p>' : '') + '<p class="tiny">Hỗ trợ/kháng cự xác định bằng quy tắc đỉnh/đáy swing ±5 phiên. Không phải khuyến nghị giao dịch.</p></section>' +
        '<section class="card c6"><h3>Lưu kết quả phân tích</h3><textarea id="taNote" class="code" rows="4" style="font-family:inherit" placeholder="Luận điểm kỹ thuật, tín hiệu, điều kiện theo dõi…"></textarea><div class="btns"><button class="btn pri" id="taSave">Lưu phân tích</button></div>' + (saved.length ? '<h4>Đã lưu (' + saved.length + ')</h4><table class="tbl"><tbody>' + saved.slice(-5).reverse().map((x) => '<tr><td class="tiny">' + esc(x.savedAt) + '</td><td>' + esc(x.note) + '<br><span class="tiny">' + esc(x.params) + '</span></td></tr>').join('') + '</tbody></table>' : '') + '</section>' +
        '<section class="card c6"><h3>Nhập OHLCV từ CSV</h3><p class="tiny">Cột: date,open,high,low,close,volume (ngày YYYY-MM-DD). Dữ liệu chỉ dùng trong phiên này.</p><div class="form"><label class="fld"><span>Mã</span><input id="ohTk" placeholder="VD: TNG"></label><label class="fld"><span>Tệp CSV</span><input type="file" id="ohFile" accept=".csv,.txt"></label></div><textarea id="ohTxt" class="code" rows="4" placeholder="date,open,high,low,close,volume&#10;2025-01-02,20000,20500,19800,20300,1250000"></textarea><div class="btns"><button class="btn" id="ohImp">Nhập dữ liệu</button></div></section>' +
        '<section class="card c12">' + U.learn('<p><b>SMA(n)</b> = trung bình n giá đóng cửa. <b>EMA</b>: α = 2/(n+1), khởi tạo bằng SMA. <b>RSI</b> (Wilder): RS = Avg Gain/Avg Loss, RSI = 100 − 100/(1+RS); RSI &gt; 70 không có nghĩa phải bán. <b>MACD</b> = EMA12 − EMA26; Signal = EMA9 của MACD. <b>Bollinger</b> = SMA ± k·σ (σ tổng thể). <b>ATR</b>: True Range làm mượt Wilder.</p>') + '<p class="tiny" style="margin:0">Backtesting: xem mục <button class="n" data-go="backtest">Backtesting</button>. Mô hình giá (Head &amp; Shoulders, tam giác…), nến Nhật, Wyckoff/VSA, Ichimoku, ADX, Stochastic chưa triển khai.</p></section></div>';

      const cv = U.$('#taCv');
      let geo = null, hov = null, drag = null;
      const redraw = () => { geo = drawChart(cv, bars, I, hov); U.$$('[data-rg]', main).forEach((x) => x.classList.toggle('on', +x.dataset.rg === st.range && !st.off)); };
      if (cv._ro) cv._ro.disconnect();
      cv._ro = new ResizeObserver(redraw); cv._ro.observe(cv);
      const pos = (ev) => { const r = cv.getBoundingClientRect(); return { x: ev.clientX - r.left, y: ev.clientY - r.top }; };
      cv.addEventListener('pointerdown', (ev) => { if (ev.button) return; drag = { x: ev.clientX, off: st.off, moved: false, id: ev.pointerId }; });
      cv.addEventListener('pointermove', (ev) => {
        if (!geo) return;
        const p = pos(ev);
        if (drag) {
          const dx = ev.clientX - drag.x;
          if (!drag.moved && Math.abs(dx) > 4) { drag.moved = true; try { cv.setPointerCapture(drag.id); } catch (e) { /* bỏ qua */ } cv.classList.add('dragging'); }
          if (drag.moved) { st.off = drag.off + Math.round(dx / geo.bw); hov = null; redraw(); return; }
        }
        hov = { i: geo.idxAt(p.x), y: p.y }; redraw();
      });
      const up = (ev) => {
        if (drag && !drag.moved && geo && ev.type === 'pointerup') { st.sel = geo.idxAt(pos(ev).x); U.$('#taTrace').innerHTML = traceBox(I, bars, st.sel); redraw(); }
        drag = null; cv.classList.remove('dragging');
      };
      cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
      cv.addEventListener('pointerleave', () => { if (!drag) { hov = null; redraw(); } });
      cv.addEventListener('wheel', (ev) => { if (!geo) return; ev.preventDefault(); st.range = Math.round(st.range * (ev.deltaY > 0 ? 1.15 : 1 / 1.15)); redraw(); }, { passive: false });
      U.$('#taTk').addEventListener('change', (e) => { st.ticker = e.target.value; st.sel = null; st.off = 0; NFT.app.render(); });
      U.$$('[data-wl]', main).forEach((x) => x.addEventListener('click', () => { st.ticker = x.dataset.wl; st.sel = null; st.off = 0; NFT.app.render(); }));
      U.$$('[data-tf]', main).forEach((x) => x.addEventListener('click', () => { st.tf = x.dataset.tf; st.sel = null; st.off = 0; NFT.app.render(); }));
      U.$$('[data-ty]', main).forEach((x) => x.addEventListener('click', () => { st.type = x.dataset.ty; U.$$('[data-ty]', main).forEach((y) => y.classList.toggle('on', y === x)); redraw(); }));
      U.$$('[data-rg]', main).forEach((x) => x.addEventListener('click', () => { st.range = +x.dataset.rg; st.off = 0; redraw(); }));
      U.$('#taReset').addEventListener('click', () => { st.off = 0; redraw(); });
      U.$$('[data-on]', main).forEach((el) => el.addEventListener('change', () => { st.on[el.dataset.on] = el.checked; el.closest('.tv-chip').classList.toggle('on', el.checked); redraw(); }));
      U.$$('[id^=tp_]', main).forEach((el) => el.addEventListener('change', () => { const v = parseFloat(el.value), k = el.id.slice(3); if (v > 0 && (k === 'bbk' || Number.isInteger(v))) { st.p[k] = v; if (st.p.mf >= st.p.ms) U.toast('MACD: kỳ nhanh nên nhỏ hơn kỳ chậm.', 'bad'); NFT.app.render(); } else U.toast('Tham số phải là số nguyên dương.', 'bad'); }));
      U.$('#taSave').addEventListener('click', () => { const note = U.$('#taNote').value.trim(); if (!note) { U.toast('Hãy nhập nội dung phân tích.', 'bad'); return; } S.addTaNote(st.ticker, { note, params: 'Khung ' + st.tf + '; SMA ' + P.sma1 + '/' + P.sma2 + '/' + P.sma3 + '; RSI ' + P.rsi + '; MACD ' + P.mf + ',' + P.ms + ',' + P.msig + '; BB ' + P.bb + ',' + P.bbk + '; phiên ' + last.d + '; ' + sum.items.map((x) => x.k + ': ' + x.label).join(' | ') }); U.toast('Đã lưu phân tích kỹ thuật.', 'ok'); NFT.app.render(); });
      U.$('#ohFile').addEventListener('change', (e) => { const f = e.target.files[0]; if (!f) return; f.text().then((t) => (U.$('#ohTxt').value = t)); });
      U.$('#ohImp').addEventListener('click', () => { const tk = (U.$('#ohTk').value || '').trim().toUpperCase(); if (!/^[A-Z0-9-]{2,12}$/.test(tk)) { U.toast('Nhập mã hợp lệ.', 'bad'); return; } const r = NFT.data.importOHLCV(U.$('#ohTxt').value); if (r.errors.length) { U.modal('Không nhập được OHLCV', '<ul class="warns">' + r.errors.map((x) => '<li>' + esc(x) + '</li>').join('') + '</ul>'); return; } S.saveImportedBars(tk, r.bars); const co = S.company(tk); if (co) { co.bars = r.bars; co.price = r.bars[r.bars.length - 1].c; co.priceDate = r.bars[r.bars.length - 1].d; } S.addLog('Nhập dữ liệu', 'OHLCV ' + tk + ': ' + r.bars.length + ' phiên' + (r.warns.length ? ', ' + r.warns.length + ' cảnh báo' : '')); st.ticker = tk; st.sel = null; U.toast('Đã nhập ' + r.bars.length + ' phiên cho ' + tk + '.', 'ok'); NFT.app.render(); });
    },
  };
})(typeof window !== 'undefined' ? window : globalThis);
