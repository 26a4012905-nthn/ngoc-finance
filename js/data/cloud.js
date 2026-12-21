/* NGOC FINANCE TERMINAL — Lưu dữ liệu vào tài khoản Claude (v3.4.0).
 * Khi trang chạy trên link Claude (artifact có capability db + user): mọi khóa localStorage "nft.*" được sao lên vùng riêng
 * data/users/<id>/ của người đang xem (chỉ người đó đọc/ghi được, kể cả chủ artifact cũng không thấy) và tải về khi mở trang
 * ở trình duyệt/thiết bị khác. Chạy ngoài Claude (npm start) → không làm gì, dữ liệu chỉ ở trình duyệt như trước.
 * Phạm vi: chỉ những gì store.js đã ghi vào localStorage (BCTC/giá nhập, định giá, danh mục, quy trình, nhật ký, cài đặt).
 * Hồ sơ khách hàng (Quản trị gia sản) KHÔNG bao giờ ghi localStorage nên cũng không bao giờ lên đây.
 * Mỗi khóa là một hoặc nhiều tài liệu {k, i, n, ts, v} (cắt nhỏ ≤ 40.000 ký tự / tài liệu, giới hạn 256 KiB của db).
 * Hòa trộn: theo khóa, bản nào có thời điểm ghi (ts) mới hơn thì thắng. Dữ liệu ghi trước khi tải xong từ tài khoản
 * (vd. dòng nhật ký "Khởi tạo" trên thiết bị mới) nhường bản trên tài khoản.
 */
(function (G) {
  'use strict';
  const NFT = G.NFT, S = NFT && NFT.store;
  if (!S || typeof document === 'undefined') return;
  const P = 'nft.', MAPK = 'nft.__sync', CH = 40000;
  const st = { mode: 'local', msg: 'Dữ liệu lưu trên trình duyệt này', at: null };
  let db = null, col = null, pulled = false;
  const prePull = new Set(), timers = {}, known = {}; // known[key] = danh sách id tài liệu đang có trên tài khoản
  let chain = Promise.resolve();

  /* Trình duyệt chặn localStorage (vd. trang nhúng trong khung bảo mật): dùng bộ nhớ tạm trong phiên để ứng dụng vẫn chạy;
   * khi có tài khoản Claude, dữ liệu vẫn được giữ bền qua tài khoản. */
  let ls = null;
  try { ls = G.localStorage; ls.setItem('nft.__probe', '1'); ls.removeItem('nft.__probe'); } catch (e) { ls = null; }
  if (!ls) {
    const mem = new Map();
    ls = { get length() { return mem.size; }, key: (i) => Array.from(mem.keys())[i] ?? null, getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => { mem.set(String(k), String(v)); }, removeItem: (k) => { mem.delete(k); }, clear: () => mem.clear() };
    try { Object.defineProperty(G, 'localStorage', { value: ls, configurable: true }); } catch (e) { /* không thay được: dữ liệu chỉ trong phiên */ }
  }
  const map = () => { try { return JSON.parse(ls.getItem(MAPK) || '{}') || {}; } catch (e) { return {}; } };
  const setMap = (m) => { try { ls.setItem(MAPK, JSON.stringify(m)); } catch (e) { /* đầy bộ nhớ: bỏ qua */ } };
  const localKeys = () => { const out = []; try { for (let i = 0; i < ls.length; i++) { const k = ls.key(i); if (k && k.startsWith(P) && k !== MAPK) out.push(k); } } catch (e) {} return out; };
  const enc = (k) => Array.from(k).map((c) => (/[A-Za-z0-9_.:@-]/.test(c) ? c : '~' + c.codePointAt(0).toString(16) + '~')).join('');
  const hm = (d) => new Intl.DateTimeFormat('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', minute: '2-digit' }).format(d);

  // ---- Chỉ báo trạng thái trên thanh công cụ ----
  const badge = document.createElement('span');
  badge.className = 'cloud'; badge.setAttribute('role', 'status');
  const ref = document.getElementById('refreshBtn');
  const slot = document.getElementById('saveSlot');
  if (slot) slot.appendChild(badge); else if (ref && ref.parentNode) ref.parentNode.insertBefore(badge, ref);
  function show(mode, msg) {
    st.mode = mode; st.msg = msg;
    badge.dataset.m = mode;
    badge.textContent = { local: 'Trên máy này', sync: 'Đang lưu…', ok: 'Đã lưu vào tài khoản', err: 'Chưa lưu được TK' }[mode];
    badge.title = msg + (mode === 'ok' && st.at ? ' Lần lưu gần nhất: ' + hm(st.at) + '.' : '');
  }
  show('local', 'Dữ liệu lưu trong trình duyệt này. Khi mở bằng link Claude, dữ liệu được lưu thêm vào tài khoản Claude của bạn.');

  // ---- Ghi: bọc S.LS.set để ghi nhận thời điểm và đẩy lên tài khoản (gộp các lần ghi liên tiếp) ----
  const rawSet = S.LS.set;
  S.LS.set = function (k, v) {
    const ok = rawSet.call(S.LS, k, v);
    if (ok) touch([P + k]);
    return ok;
  };
  function touch(keys) {
    const m = map(), now = Date.now();
    keys.forEach((key) => { if (key === MAPK) return; m[key] = now; if (!pulled) prePull.add(key); schedule(key); });
    setMap(m);
  }
  function schedule(key) {
    if (!col || !pulled) return;
    clearTimeout(timers[key]);
    timers[key] = setTimeout(() => push(key), 1200);
  }
  function fail(e) {
    const code = e && e.code;
    show('err', code === 'quota_exceeded' ? 'Vùng lưu trên tài khoản đã đầy. Dữ liệu vẫn ở trình duyệt này; hãy xóa bớt dữ liệu không dùng hoặc tải bản sao lưu JSON.' : code === 'revoked' || code === 'not_granted' ? 'Trang không còn quyền lưu vào tài khoản. Dữ liệu vẫn ở trình duyệt này.' : 'Chưa lưu được lên tài khoản (mạng hoặc dịch vụ tạm lỗi). Dữ liệu vẫn ở trình duyệt này; sẽ thử lại ở lần ghi sau.');
  }
  function push(key) {
    chain = chain.then(async () => {
      if (!col) return;
      let raw = null; try { raw = ls.getItem(key); } catch (e) {}
      const ts = map()[key] || Date.now(), id0 = enc(key);
      show('sync', 'Đang lưu "' + key.slice(P.length) + '" lên tài khoản…');
      const write = async () => {
        const ids = [];
        if (raw !== null) {
          const n = Math.max(1, Math.ceil(raw.length / CH));
          for (let i = 0; i < n; i++) { const id = id0 + '+' + i; ids.push(id); await col.doc(id).set({ k: key, i, n, ts, v: raw.slice(i * CH, (i + 1) * CH) }); }
        }
        for (const id of (known[key] || [])) if (!ids.includes(id)) await col.doc(id).delete();
        known[key] = ids;
      };
      try {
        try { await write(); }
        catch (e) { if (!e || e.code !== 'unavailable') throw e; await new Promise((r) => setTimeout(r, 800 + Math.random() * 1200)); await write(); }
        st.at = new Date(); show('ok', 'Đã lưu vào vùng riêng trên tài khoản Claude của bạn (chỉ bạn xem được). Mở link này ở máy khác sẽ thấy cùng dữ liệu.');
      } catch (e) { fail(e); }
    });
    return chain;
  }

  // ---- Đọc lần đầu và hòa trộn ----
  async function pull() {
    show('sync', 'Đang tải dữ liệu đã lưu trên tài khoản…');
    const snap = await col.get();
    const groups = {};
    snap.docs.forEach((d) => { const b = d.exists && d.data(); if (!b || typeof b.k !== 'string' || !b.k.startsWith(P) || typeof b.v !== 'string') return; (groups[b.k] = groups[b.k] || []).push({ id: d.id, i: +b.i || 0, n: +b.n || 1, ts: +b.ts || 0, v: b.v }); });
    const cloud = {};
    Object.entries(groups).forEach(([k, parts]) => {
      known[k] = parts.map((p) => p.id);
      const ts = Math.max(...parts.map((p) => p.ts)), cur = parts.filter((p) => p.ts === ts).sort((a, b) => a.i - b.i);
      if (cur.length === cur[0].n && cur.every((p, j) => p.i === j)) cloud[k] = { ts, raw: cur.map((p) => p.v).join('') };
    });
    const m = map(), local = new Set(localKeys());
    let changed = 0; const toPush = [];
    new Set([...Object.keys(cloud), ...local]).forEach((k) => {
      const c = cloud[k], lt = prePull.has(k) ? 0 : (m[k] || 1);
      if (c && (!local.has(k) || c.ts > lt)) {
        try { JSON.parse(c.raw); ls.setItem(k, c.raw); m[k] = c.ts; changed++; } catch (e) { /* tài liệu hỏng hoặc trình duyệt đầy: giữ bản cục bộ */ }
      } else if (local.has(k) && (!c || lt > c.ts)) { if (!m[k] || m[k] === 1) m[k] = Date.now(); toPush.push(k); }
    });
    setMap(m); pulled = true; prePull.clear();
    if (changed) rehydrate();
    for (const k of toPush) await push(k);
    st.at = new Date();
    show('ok', 'Dữ liệu được lưu vào vùng riêng trên tài khoản Claude của bạn (chỉ bạn xem được)' + (changed ? '; đã tải ' + changed + ' mục từ tài khoản.' : '.'));
  }
  /* Nạp lại trạng thái store từ localStorage sau khi tải dữ liệu từ tài khoản. */
  function rehydrate() {
    S.imported = S.LS.get('imported', {}); S.log = S.LS.get('log', []);
    S.importedBars = S.LS.get('bars', {}); S.importedNav = S.LS.get('nav', []);
    Object.assign(S.prefs, S.LS.get('prefs', {}));
    Object.entries(S.importedBars).forEach(([t, b]) => { const co = S.imported[t]; if (co && Array.isArray(b) && b.length) { co.bars = b; co.price = co.price || b[b.length - 1].c; co.priceDate = co.priceDate || b[b.length - 1].d; } });
    document.body.dataset.mode = S.prefs.mode;
    document.querySelectorAll('.seg button').forEach((b) => b.classList.toggle('on', b.dataset.mode === S.prefs.mode));
    if (S.prefs.theme) document.documentElement.dataset.theme = S.prefs.theme;
    const u = document.getElementById('unitSel'); if (u) u.value = S.prefs.unit;
    if (NFT.app && NFT.app.render) NFT.app.render();
  }

  async function init() {
    if (!G.claude || typeof G.claude.use !== 'function') return; // chạy ngoài Claude
    try {
      const [d, user] = await Promise.all([G.claude.use('db'), G.claude.use('user')]);
      const uid = user && typeof user.id === 'function' ? await user.id() : null;
      if (!d || !uid) { show('local', 'Chưa đăng nhập hoặc trang chưa được cấp quyền lưu: dữ liệu chỉ lưu trên trình duyệt này. Dùng Cài đặt cá nhân → Sao lưu để giữ bản dự phòng.'); return; }
      db = d; col = db.collection('data/users/' + uid);
      let done = false;
      const timer = setTimeout(() => { if (!done) show('err', 'Chưa kết nối được tới tài khoản. Dữ liệu vẫn ở trình duyệt này; trang sẽ đồng bộ khi kết nối được.'); }, 10000);
      await pull(); done = true; clearTimeout(timer);
    } catch (e) { fail(e); }
  }

  NFT.cloud = {
    status: () => Object.assign({}, st),
    available: () => !!col,
    touch: (keys) => touch(keys.filter((k) => k.startsWith(P))),
    /* Xóa toàn bộ dữ liệu đã lưu trên tài khoản (dùng cùng nút "Xóa dữ liệu" trong Cài đặt). */
    async clearAll() {
      if (!col) return;
      Object.keys(timers).forEach((k) => clearTimeout(timers[k]));
      chain = chain.then(async () => { try { for (const k of Object.keys(known)) { for (const id of known[k]) await col.doc(id).delete(); delete known[k]; } show('ok', 'Đã xóa dữ liệu trên tài khoản.'); } catch (e) { fail(e); } });
      return chain;
    },
  };
  init();
})(typeof window !== 'undefined' ? window : globalThis);
