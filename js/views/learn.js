/* View: KIẾN THỨC TÀI CHÍNH — Lộ trình học bài bản (v3.7.0)
 * Tab: Lộ trình · Cấp tốc 8 buổi (v3.11.0) · Bài học · Bài tập BCTC · Thuật ngữ · Tài liệu gốc. Nội dung: js/data/curriculum.js.
 * Ví dụ và đáp án số do Calculation Engine tính → khớp với công cụ trên trang.
 * Tiến độ học lưu trong nft.learn (chỉ điểm bài kiểm tra, không chứa dữ liệu khách hàng).
 */
(function (G) {
  'use strict';
  const NFT = G.NFT, U = NFT.ui, E = NFT.engine, S = NFT.store, C = NFT.curriculum;
  const esc = U.esc;
  const SUBS = ['path', 'fast', 'lesson', 'ex', 'gloss', 'refs'];
  const TABS = [['path', 'Lộ trình'], ['fast', 'Cấp tốc 8 buổi'], ['lesson', 'Bài học'], ['ex', 'Bài tập BCTC'], ['gloss', 'Thuật ngữ'], ['refs', 'Tài liệu gốc']];
  let tab = 'path', glossQ = '';
  const answers = {}; // câu trả lời đang làm, theo bài (chỉ trong phiên)
  const graded = {};  // kết quả chấm gần nhất, theo bài

  const prog = () => Object.assign({ quiz: {}, cur: C.LESSONS[0].id }, S.LS.get('learn', {}));
  const saveProg = (p) => S.LS.set('learn', p);
  const passed = (p, id) => (p.quiz[id] || 0) >= C.PASS;
  const modOf = (l) => C.MODULES.find((m) => m.id === l.m);
  const lvOf = (l) => C.LEVELS.find((v) => v.id === modOf(l).lv);
  const fmtNum = (v, unit) => unit === '%' ? E.fmt(v, 2) + '%' : E.fmt(v, Math.abs(v) >= 1000 ? 2 : Math.abs(v) < 10 ? 4 : 2) + (unit ? ' ' + unit : '');
  const nextTodo = (p) => C.LESSONS.find((l) => !passed(p, l.id)) || null;

  function head(p) {
    const done = C.LESSONS.filter((l) => passed(p, l.id)).length, n = C.LESSONS.length;
    return '<div class="vh"><div><h1>Kiến thức tài chính — Lộ trình học</h1><p>Lộ trình 4 cấp độ, ' + C.MODULES.length + ' học phần, ' + n + ' bài, theo khung kiến thức chuẩn của nghề phân tích đầu tư (CFA Program) và quy định Việt Nam. Mỗi bài có ví dụ tính bằng chính bộ máy tính toán của trang, bài thực hành và câu hỏi kiểm tra.</p></div>' +
      '<div style="min-width:220px"><div class="tiny">' + done + '/' + n + ' bài đã đạt (≥ ' + C.PASS * 100 + '% câu hỏi)</div><div class="progress"><i style="width:' + (done / n) * 100 + '%"></i></div></div></div>' +
      '<nav class="tabs" role="tablist">' + TABS.map(([k, l]) => '<button role="tab" aria-selected="' + (k === tab) + '" class="' + (k === tab ? 'on' : '') + '" data-lt="' + k + '">' + esc(l) + '</button>').join('') + '</nav>';
  }

  // ---------- Lộ trình ----------
  function pathTab(p) {
    const nx = nextTodo(p);
    let h = '<div class="grid">';
    h += '<section class="card c12 lcall"><div><h3>' + (nx ? 'Bài nên học tiếp: ' + esc(nx.t) : 'Bạn đã đạt toàn bộ lộ trình') + '</h3><p class="tiny">' + (nx ? esc(lvOf(nx).name) + ' · ' + esc(modOf(nx).name) + ' · khoảng ' + nx.min + ' phút' : 'Hãy ôn lại bằng cách làm bài thực hành trên dữ liệu thật của bạn.') + '</p></div>' + (nx ? '<button class="btn pri" data-lesson="' + nx.id + '">Học bài này →</button>' : '') + '</section>';
    h += '<section class="card c12 lcall"><div><h3>Mới bắt đầu, muốn nhanh?</h3><p class="tiny">Học cấp tốc 8 buổi (75–100 phút mỗi buổi): đủ để tự đọc báo cáo tài chính và phân tích một cổ phiếu, thực hành trên chính mã bạn chọn.</p></div><button class="btn pri" data-lt="fast">Xem lịch 8 buổi →</button></section>';
    h += '<section class="card c12"><h3>Cách học hiệu quả với lộ trình này</h3><ol class="list lhow"><li><b>Học theo thứ tự cấp độ</b>: kiến thức sau dùng kiến thức trước (ví dụ định giá cần toán tài chính và đọc BCTC).</li><li><b>Đọc bài → xem ví dụ có lời giải từng bước</b>, rồi tự tính lại bằng giấy hoặc Excel.</li><li><b>Làm bài thực hành</b> bằng nút "Thực hành trên trang", trước với dữ liệu DEMO, sau với BCTC thật bạn dán vào.</li><li><b>Làm câu hỏi kiểm tra</b>: đạt từ ' + C.PASS * 100 + '% trở lên thì bài được đánh dấu hoàn thành. Có thể làm lại nhiều lần.</li><li><b>Đọc tài liệu gốc</b> ở cuối mỗi bài để học sâu hơn.</li></ol>' +
      '<div class="callout info">Về độ chính xác: mọi đáp án dạng số và ví dụ được tính bằng cùng bộ máy tính toán dùng cho các công cụ phân tích trên trang (đã kiểm thử tự động với giá trị tính tay). Quy định thị trường (biên độ, thuế, phí) có thể thay đổi: bài học ghi văn bản gốc để bạn kiểm tra bản hiện hành.</div></section>';
    C.LEVELS.forEach((lv) => {
      const mods = C.MODULES.filter((m) => m.lv === lv.id), ls = C.LESSONS.filter((l) => mods.some((m) => m.id === l.m));
      const d = ls.filter((l) => passed(p, l.id)).length, mins = ls.reduce((a, l) => a + l.min, 0);
      h += '<section class="card c12 llevel"><h3>' + esc(lv.name) + ' <small>' + d + '/' + ls.length + ' bài · khoảng ' + Math.round(mins / 60 * 10) / 10 + ' giờ</small></h3><p class="tiny">' + esc(lv.aim) + '</p><div class="progress"><i style="width:' + (d / ls.length) * 100 + '%"></i></div><div class="lmods">' +
        mods.map((m) => '<div class="lmod"><h4>' + esc(m.name) + '</h4><ol class="lles">' + C.LESSONS.filter((l) => l.m === m.id).map((l) => { const sc = p.quiz[l.id]; const st = passed(p, l.id) ? 'ok' : sc != null ? 'try' : ''; return '<li><button data-lesson="' + l.id + '" class="' + st + '"><span class="lst ' + st + '">' + (st === 'ok' ? '✓' : l.i + 1) + '</span><span>' + esc(l.t) + '<small>' + l.min + ' phút' + (sc != null ? ' · điểm cao nhất ' + Math.round(sc * 100) + '%' : '') + '</small></span></button></li>'; }).join('') + '</ol></div>').join('') + '</div></section>';
    });
    h += '<section class="card c12"><div class="btns"><button class="btn" id="lReset" data-arm="0">Xóa tiến độ học</button><span class="tiny">Tiến độ chỉ gồm điểm kiểm tra từng bài, lưu cùng các cài đặt khác của bạn.</span></div></section>';
    return h + '</div>';
  }

  // ---------- Học cấp tốc 8 buổi (v3.11.0) ----------
  const core = () => C.COURSE.filter((b) => !b.opt);
  const fastDone = (p, id) => !!(p.fast && p.fast[id]);
  function fastTab(p) {
    const cs = core(), done = cs.filter((b) => fastDone(p, b.id)).length;
    const hrs = Math.round(cs.reduce((a, b) => a + C.courseMin(b), 0) / 6) / 10;
    const nx = C.COURSE.find((b) => !fastDone(p, b.id));
    const no = (b) => C.COURSE.indexOf(b) + 1;
    const ttl = (b) => { const t = b.t.replace(/^Mở rộng: /, ''); return t.charAt(0).toUpperCase() + t.slice(1); };
    let h = '<div class="grid"><section class="card c12 fhero"><div class="fhero-t"><h3>8 buổi để tự đọc BCTC và phân tích một cổ phiếu</h3>' +
      '<p>Lịch học rút gọn từ lộ trình đầy đủ: chỉ giữ những bài cần để bạn <b>đọc hiểu báo cáo tài chính</b> và <b>tự phân tích một mã cổ phiếu</b>. Ngay buổi 1 bạn chọn một doanh nghiệp làm "mã học tập", rồi mỗi buổi áp dụng bài vừa học lên chính mã đó. Hết buổi 8 bạn có một bản nhận định 1 trang do chính mình viết.</p>' +
      '<div class="kpis"><div class="kpi"><span>Buổi chính</span><b>' + cs.length + ' buổi + ' + (C.COURSE.length - cs.length) + ' mở rộng</b></div><div class="kpi"><span>Mỗi buổi</span><b>75–100 phút</b></div><div class="kpi"><span>Tổng thời gian</span><b>khoảng ' + E.fmt(hrs, 1) + ' giờ</b></div><div class="kpi"><span>Gợi ý nhịp học</span><b>3 buổi/tuần ≈ 3 tuần</b></div></div>' +
      '<div class="ftrack"><div class="tiny">' + done + '/' + cs.length + ' buổi chính đã xong</div><div class="progress"><i style="width:' + (done / cs.length) * 100 + '%"></i></div></div>' +
      '<div class="btns">' + (nx ? '<a class="btn pri" href="#fb-' + nx.id + '" data-fopen="' + nx.id + '">' + (done ? 'Học tiếp buổi ' : 'Bắt đầu buổi ') + no(nx) + ' →</a>' : '') + '<button class="btn" id="fDoc">Tải phiếu phân tích (Word)</button></div></div></section>';
    h += '<section class="card c12"><h3>Mỗi buổi học thế nào</h3><ol class="list fhow">' +
      '<li><b>Ôn 5 phút</b>: đọc lại câu trả lời trong phiếu phân tích của buổi trước.</li>' +
      '<li><b>Học bài</b> (40–60 phút): đọc bài, xem ví dụ có lời giải, làm câu hỏi kiểm tra cuối bài đến khi đạt.</li>' +
      '<li><b>Thực hành</b> (35–60 phút): mở các mục trên trang với BCTC mã học tập, làm bài tập BCTC đúng mức của buổi.</li>' +
      '<li><b>Ghi phiếu</b>: trả lời 2–3 câu hỏi cho mã học tập bằng lời của bạn, có số liệu đi kèm.</li>' +
      '<li><b>Đánh dấu xong</b> khi đã có "sản phẩm cuối buổi".</li></ol>' +
      '<p class="tiny">Chưa có BCTC thật? Buổi 1 vẫn học được; từ buổi 2 bạn dán BCTC của mã học tập vào Phòng Tiếp nhận. Trong lúc chờ, bài tập chạy trên dữ liệu DEMO (có nhãn) để làm quen.</p></section>';
    h += C.COURSE.map((b) => {
      const n = no(b), ok = fastDone(p, b.id), ls = b.lessons.map((id) => C.BY[id]);
      return '<details class="card c12 fb' + (ok ? ' done' : '') + (b.opt ? ' opt' : '') + '" id="fb-' + b.id + '"' + (nx && nx.id === b.id ? ' open' : '') + '><summary><span class="fnum">' + n + '</span><span class="ft"><b>' + (b.opt ? 'Buổi ' + n + ' (mở rộng) · ' : 'Buổi ' + n + ' · ') + esc(ttl(b)) + '</b><small>' + C.courseMin(b) + ' phút · ' + ls.length + ' bài' + (b.exLv ? ' · bài tập BCTC mức ' + b.exLv : '') + '</small></span><span class="fst">' + (ok ? '<span class="badge ok">Đã xong</span>' : nx && nx.id === b.id ? '<span class="badge">Học tiếp</span>' : '') + '</span></summary>' +
        '<div class="fbody"><div class="fcol"><h4>Sau buổi này bạn sẽ</h4><ul class="list">' + b.goal.map((g) => '<li>' + esc(g) + '</li>').join('') + '</ul>' +
        '<h4>Ghi nhớ</h4><ul class="list fkeys">' + b.keys.map((g) => '<li>' + esc(g) + '</li>').join('') + '</ul></div>' +
        '<div class="fcol"><h4>1. Học bài</h4><ol class="lles">' + ls.map((l) => { const st = passed(p, l.id) ? 'ok' : p.quiz[l.id] != null ? 'try' : ''; return '<li><button data-lesson="' + l.id + '" class="' + st + '"><span class="lno">' + (l.i + 1) + '</span><span>' + esc(l.t) + '<small class="tiny"> · ' + l.min + ' phút' + (st === 'ok' ? ' · đã đạt' : st === 'try' ? ' · chưa đạt' : '') + '</small></span></button></li>'; }).join('') + '</ol>' +
        '<h4>2. Thực hành trên trang <small class="tiny">· khoảng ' + b.practice + ' phút</small></h4><div class="lgo">' + b.go.map(([t, r, s]) => '<button class="btn" data-go="' + r + '"' + (s ? ' data-sub="' + s + '"' : '') + '>' + esc(t) + ' →</button>').join('') + (b.exLv ? '<button class="btn" data-exgo="' + b.exLv + '">Bài tập BCTC mức ' + b.exLv + ' →</button>' : '') + '</div>' +
        '<h4>3. Câu hỏi cho mã học tập của bạn</h4><ol class="list">' + b.mine.map((g) => '<li>' + esc(g) + '</li>').join('') + '</ol>' +
        '<div class="callout info"><b>Sản phẩm cuối buổi:</b> ' + esc(b.out) + '</div>' +
        '<div class="btns"><button class="btn' + (ok ? '' : ' pri') + '" data-fdone="' + b.id + '">' + (ok ? 'Bỏ đánh dấu' : 'Đánh dấu đã xong buổi ' + n) + '</button></div></div></div></details>';
    }).join('');
    h += '<section class="card c12"><p class="tiny">Lịch này không thay lộ trình đầy đủ ở tab "Lộ trình": khi xong 8 buổi, hãy học tiếp các bài còn lại (toán tài chính, vĩ mô, định giá FCFE/DDM, danh mục, trái phiếu, phái sinh) để vững hơn. Mọi nhận định bạn viết là ý kiến cá nhân để học tập, không phải khuyến nghị đầu tư.</p></section>';
    return h + '</div>';
  }
  function fastDocBlocks() {
    const blocks = [{ h: 'Phiếu phân tích cổ phiếu — 8 buổi học cấp tốc', level: 1 },
      { p: 'Mã học tập: ...............   Sàn: ...........   Ngành: ...............   Ngày bắt đầu: ..../..../........' },
      { p: 'Cách dùng: sau mỗi buổi, trả lời các câu hỏi của buổi đó bằng lời của bạn, ghi kèm số liệu và kỳ báo cáo lấy số. Buổi 8 ghép các câu trả lời thành bản nhận định 1 trang.' }];
    C.COURSE.forEach((b, i) => {
      blocks.push({ h: 'Buổi ' + (i + 1) + (b.opt ? ' (mở rộng)' : '') + '. ' + b.t.replace(/^Mở rộng: (.)/, (m, c) => c.toUpperCase()), level: 2 });
      blocks.push({ p: 'Bài học: ' + b.lessons.map((id) => 'Bài ' + (C.BY[id].i + 1) + ' – ' + C.BY[id].t).join('; ') });
      blocks.push({ ol: b.mine });
      blocks.push({ p: 'Trả lời: ' + '.'.repeat(120) });
      blocks.push({ p: 'Sản phẩm cuối buổi: ' + b.out, color: '5A6B7B' });
    });
    blocks.push({ p: 'Ghi chú: đây là phiếu học tập cá nhân, không phải khuyến nghị đầu tư.', color: '5A6B7B' });
    return blocks;
  }

  // ---------- Bài học ----------
  function exampleHTML(ex) {
    if (!ex) return '';
    let r;
    try { r = ex.run(); } catch (e) { r = null; }
    if (!r) return '<div class="callout">Không chạy được ví dụ này.</div>';
    return '<div class="lex"><div class="lexh"><b>Ví dụ có lời giải:</b> ' + esc(ex.label) + (ex.demo ? ' <span class="badge demo">DEMO</span>' : '') + '<span class="lexv">= ' + (r.valid ? U.num(r) : U.na(r.why || r.error)) + '</span></div>' + U.traceHTML(r) + '</div>';
  }
  function quizHTML(l, p) {
    const a = answers[l.id] || {}, g = graded[l.id];
    return '<section class="card lquiz" id="lQuiz"><h3>Câu hỏi kiểm tra <small>' + l.quiz.length + ' câu · đạt khi đúng ≥ ' + C.PASS * 100 + '%' + (p.quiz[l.id] != null ? ' · điểm cao nhất ' + Math.round(p.quiz[l.id] * 100) + '%' : '') + '</small></h3>' +
      l.quiz.map((q, i) => {
        const r = g && g.items[i];
        let body;
        if (q.o) body = '<div class="lopts">' + q.o.map((o, k) => '<label class="' + (r ? (k === q.a ? 'right' : +a[i] === k ? 'wrong' : '') : '') + '"><input type="radio" name="q' + i + '" value="' + k + '" data-q="' + i + '"' + (String(a[i]) === String(k) ? ' checked' : '') + '> ' + esc(o) + '</label>').join('') + '</div>';
        else body = '<label class="fld lnum"><span>Đáp án' + (q.unit ? ' (' + esc(q.unit) + ')' : '') + '</span><input inputmode="decimal" data-q="' + i + '" value="' + esc(a[i] == null ? '' : a[i]) + '" placeholder="' + (q.unit === '%' ? 'ví dụ 12,5' : 'nhập số') + '"></label>';
        const fb = r ? '<div class="lfb ' + (r.ok ? 'ok' : 'bad') + '"><b>' + (r.ok ? '✓ Đúng.' : '✗ Chưa đúng.') + '</b> ' + (q.o ? '' : 'Đáp án: ' + esc(fmtNum(r.expect, q.unit)) + (q.tol ? ' (sai số cho phép ±' + esc(E.fmt(q.tol, q.tol < 1 ? 3 : 0)) + ')' : '') + '. ') + esc(q.why) + '</div>' : '';
        return '<div class="lq"><p><b>Câu ' + (i + 1) + '.</b> ' + esc(q.q) + '</p>' + body + fb + '</div>';
      }).join('') +
      (g ? '<div class="callout ' + (g.score >= C.PASS ? 'info' : '') + '">Kết quả: ' + g.right + '/' + l.quiz.length + ' câu (' + Math.round(g.score * 100) + '%) — ' + (g.score >= C.PASS ? 'Đạt. Bài đã được đánh dấu hoàn thành.' : 'Chưa đạt. Xem lại giải thích rồi làm lại.') + '</div>' : '') +
      '<div class="btns"><button class="btn pri" id="lGrade">Chấm bài</button>' + (g ? '<button class="btn" id="lRetry">Làm lại</button>' : '') + '</div></section>';
  }
  function lessonTab(p) {
    const l = C.BY[p.cur] || C.LESSONS[0], m = modOf(l), lv = lvOf(l), prev = C.LESSONS[l.i - 1], next = C.LESSONS[l.i + 1];
    const sib = C.LESSONS.filter((x) => x.m === l.m);
    let h = '<div class="grid lles-wrap"><article class="c8 lart">';
    h += '<section class="card"><p class="tiny">' + esc(lv.name) + ' › ' + esc(m.name) + ' · Bài ' + (l.i + 1) + '/' + C.LESSONS.length + ' · khoảng ' + l.min + ' phút' + (passed(p, l.id) ? ' · <span class="badge ok">Đã đạt</span>' : '') + '</p><h2 class="lt">' + esc(l.t) + '</h2>' +
      (l.updated ? '<div class="callout info">' + esc(l.updated) + '</div>' : '') + '<h4>Sau bài này bạn có thể</h4><ul class="list">' + l.goals.map((g) => '<li>' + esc(g) + '</li>').join('') + '</ul>' +
      '<h4>Nội dung</h4>' + l.body.map((b) => '<p>' + b + '</p>').join('') +
      (l.f && l.f.length ? '<h4>Công thức</h4><table class="tbl lf"><tbody>' + l.f.map(([f, n]) => '<tr><td><div class="formula">' + esc(f) + '</div></td><td class="tiny">' + esc(n) + '</td></tr>').join('') + '</tbody></table>' : '') + '</section>';
    if (l.ex || l.ex2) h += '<section class="card"><h3>Ví dụ tính bằng bộ máy tính toán <small>nhấn vào kết quả để mở truy vết</small></h3>' + exampleHTML(l.ex) + exampleHTML(l.ex2) + '</section>';
    h += '<section class="card"><h3>Lỗi thường gặp</h3><ul class="warns">' + l.mistakes.map((x) => '<li>' + esc(x) + '</li>').join('') + '</ul></section>';
    h += quizHTML(l, p);
    h += '<div class="btns lnav"><button class="btn" data-lesson="' + (prev ? prev.id : '') + '"' + (prev ? '' : ' disabled') + '>← ' + (prev ? esc(prev.t) : 'Bài trước') + '</button><button class="btn" data-lesson="' + (next ? next.id : '') + '"' + (next ? '' : ' disabled') + '>' + (next ? esc(next.t) : 'Bài sau') + ' →</button></div>';
    h += '</article><aside class="c4 lside">';
    h += '<section class="card"><h3>Thực hành trên trang</h3><p class="tiny">Áp dụng ngay kiến thức vừa học.</p><div class="lgo">' + l.go.map(([t, r, s]) => '<button class="btn" data-go="' + r + '"' + (s ? ' data-sub="' + s + '"' : '') + '>' + esc(t) + ' →</button>').join('') + '</div></section>';
    h += '<section class="card"><h3>Trong học phần này</h3><ol class="lles">' + sib.map((x) => '<li><button data-lesson="' + x.id + '" class="' + (x.id === l.id ? 'on ' : '') + (passed(p, x.id) ? 'ok' : '') + '"><span class="lst ' + (passed(p, x.id) ? 'ok' : '') + '">' + (passed(p, x.id) ? '✓' : x.i + 1) + '</span><span>' + esc(x.t) + '</span></button></li>').join('') + '</ol></section>';
    h += '<section class="card"><h3>Tài liệu gốc</h3><ul class="list lrefs">' + l.refs.map((k) => { const r = C.REFS[k]; return '<li><b>' + esc(r[0]) + '</b><br><span class="tiny">' + esc(r[1]) + '</span></li>'; }).join('') + '</ul></section>';
    return h + '</aside></div>';
  }

  // ---------- Bài tập trên BCTC (v3.8.0) ----------
  const ex = { t: null, i: null, lv: 0, ans: {}, graded: null };
  const exCos = () => { const imp = Object.values(S.imported || {}).filter((c) => c.periods && c.periods.length); return { imp, demo: Object.values(NFT.demo.companies) }; };
  function exCo() {
    const { imp } = exCos();
    let co = ex.t ? S.company(ex.t) : null;
    if (!co) co = imp[0] || S.company(S.prefs.ticker) || NFT.demo.companies.DMT;
    ex.t = co.ticker;
    if (ex.i == null || !co.periods[ex.i]) ex.i = co.periods.length - 1;
    return co;
  }
  const exKey = (co) => co.ticker + '|' + co.periods[ex.i].__period;
  const fmtIn = (i) => (i.unit === '%' ? E.fmt(i.value * 100, 4) + '%' : E.fmt(i.value, Math.abs(i.value) < 10 ? 4 : 2) + ' ' + (i.unit || ''));
  const fmtR = (r, v) => (r.unit === '%' ? E.fmt(v, 2) + '%' : E.fmt(v, 2) + ' ' + (r.unit || ''));
  function exTab(p) {
    const co = exCo(), { imp, demo } = exCos(), per = co.periods[ex.i], demoCo = co.kind === 'DEMO';
    const list = C.exercisesFor(co, ex.i).filter((x) => !ex.lv || x.lv === ex.lv), g = ex.graded, best = (p.ex || {})[exKey(co)];
    let h = '<div class="grid"><section class="card c12"><h3>Bài tập trên báo cáo tài chính thật</h3><p>Chọn doanh nghiệp bạn đã dán BCTC và năm cần luyện. Mỗi bài cho số liệu lấy từ chính báo cáo đó; bạn tự tính bằng giấy hoặc Excel, nhập kết quả, trang chấm và hiện lời giải từng bước. Đáp án do bộ máy tính toán tính trên đúng các số liệu đó.</p>' +
      '<div class="form exsel"><label class="fld"><span>Doanh nghiệp</span><select id="exT">' + (imp.length ? '<optgroup label="BCTC bạn đã nhập">' + imp.map((c) => '<option value="' + esc(c.ticker) + '"' + (c.ticker === co.ticker ? ' selected' : '') + '>' + esc(c.ticker + ' — ' + c.name) + '</option>').join('') + '</optgroup>' : '') + '<optgroup label="Dữ liệu giả lập (DEMO)">' + demo.map((c) => '<option value="' + esc(c.ticker) + '"' + (c.ticker === co.ticker ? ' selected' : '') + '>' + esc(c.ticker + ' — ' + c.name) + (/DEMO/.test(c.name) ? '' : ' (DEMO)') + '</option>').join('') + '</optgroup></select></label>' +
      '<label class="fld"><span>Năm báo cáo</span><select id="exI">' + co.periods.map((q, k) => '<option value="' + k + '"' + (k === ex.i ? ' selected' : '') + '>' + esc(q.__period) + (k === 0 ? ' (chưa có năm trước để tính bình quân)' : '') + '</option>').join('') + '</select></label></div>' +
      (demoCo ? '<div class="callout">Bạn đang làm trên dữ liệu <b>DEMO (hư cấu)</b>' + (imp.length ? '' : ' vì chưa nhập BCTC thật nào') + '. Để luyện trên báo cáo thật: lấy BCTC năm đã kiểm toán (hợp nhất) của doanh nghiệp, dán vào Phòng Tiếp nhận, rồi quay lại đây.<div class="btns"><button class="btn pri" data-go="intake">Dán BCTC thật →</button><button class="btn" data-go="intake" data-sub="guide">Hướng dẫn dán</button></div></div>'
        : '<div class="callout info">Nguồn: ' + esc(per.__src || 'người dùng nhập') + '. Đề bài dùng đúng số bạn đã nhập — nếu đáp án lệch nhiều so với tính tay trên bản gốc, hãy kiểm tra lại số đã dán (đơn vị, dấu âm, kỳ).</div>') +
      '<details class="exhow"><summary>Lấy BCTC thật ở đâu?</summary><ol class="list"><li>Website doanh nghiệp, mục Quan hệ cổ đông: BCTC năm đã kiểm toán, ưu tiên <b>hợp nhất</b>.</li><li>Trang công bố thông tin của Sở GDCK (hsx.vn, hnx.vn) theo mã cổ phiếu.</li><li>Bảng tóm tắt trên các trang dữ liệu (Vietstock, CafeF…) tiện để dán, nhưng nên đối chiếu với bản gốc.</li><li>Bài tập phù hợp doanh nghiệp phi tài chính (sản xuất, thương mại, dịch vụ); ngân hàng, chứng khoán, bảo hiểm có mẫu biểu khác.</li></ol></details></section>';
    h += '<section class="card c12"><div class="blk-h"><h3>' + esc(co.ticker) + ' · năm ' + esc(per.__period) + (demoCo ? ' <span class="badge demo">DEMO</span>' : ' <span class="badge ok">BCTC bạn nhập</span>') + '</h3><div class="tv-chips">' + [[0, 'Tất cả']].concat(C.EX_LV.map((l) => [l.id, 'Mức ' + l.id])).map(([k, t]) => '<button class="tv-chip' + (ex.lv === k ? ' on' : '') + '" data-exlv="' + k + '">' + t + '</button>').join('') + '</div></div>' +
      '<p class="tiny">' + esc(ex.lv ? C.EX_LV[ex.lv - 1].aim : C.EX_LV.map((l) => l.name).join(' · ')) + (best != null ? ' · Điểm cao nhất ở năm này: ' + Math.round(best * 100) + '%' : '') + '</p>' +
      '<p class="tiny">Cách nhập: số phần trăm gõ 14,5 (nghĩa là 14,5%); số lần/vòng/ngày gõ số thường. Sai số cho phép: 0,1 điểm % · 0,5 ngày · 1% với số lần/vòng.</p>';
    let n = 0;
    h += list.map((x) => {
      const r = x.r, gr = g && g.items[x.key];
      if (!r.valid) return '<div class="exq na"><h4>' + esc(r.name) + '</h4><p class="tiny">Không làm được ở năm này: ' + esc(r.why || r.error || 'thiếu dữ liệu') + '</p></div>';
      n++;
      const lesson = C.BY[x.lesson];
      return '<div class="exq"><div class="exqh"><h4>Bài ' + n + '. Tính ' + esc(r.name) + (r.en ? ' <small>' + esc(r.en) + '</small>' : '') + '</h4><button class="tv-chip" data-lesson="' + x.lesson + '">Ôn bài ' + (lesson.i + 1) + '</button></div>' +
        '<table class="tbl exin"><tbody>' + (r.inputs || []).map((i) => '<tr><td>' + esc(i.label) + '</td><td class="r">' + esc(fmtIn(i)) + '</td></tr>').join('') + '</tbody></table>' +
        (r.proxy ? '<p class="tiny">Không có số đầu kỳ: dùng số cuối kỳ thay cho bình quân.</p>' : '') +
        '<details class="exhint"><summary>Gợi ý công thức</summary><div class="formula">' + esc(r.formula || '') + '</div></details>' +
        '<label class="fld lnum"><span>Kết quả (' + esc(C.exUnit(r) || 'số') + ')</span><input inputmode="decimal" data-exa="' + x.key + '" value="' + esc(ex.ans[x.key] || '') + '"></label>' +
        (gr ? '<div class="lfb ' + (gr.ok ? 'ok' : String(ex.ans[x.key] || '').trim() ? 'bad' : 'skip') + '"><b>' + (gr.ok ? '✓ Đúng.' : String(ex.ans[x.key] || '').trim() ? '✗ Chưa đúng.' : '– Bạn bỏ trống bài này.') + '</b> Đáp án: ' + esc(fmtR(r, gr.expect)) + ' · ' + U.num(r, 'Xem lời giải từng bước') +
          ((r.meta && r.meta.meaning) ? '<br><b>Ý nghĩa:</b> ' + esc(r.meta.meaning) : '') + (x.prev && x.prev.valid ? '<br><b>So với năm trước:</b> ' + esc(fmtR(r, C.exShown(x.prev))) + ' → ' + esc(fmtR(r, gr.expect)) + ' — hãy tự giải thích vì sao thay đổi.' : '') + ((r.meta && r.meta.limits) ? '<br><span class="tiny">Lưu ý: ' + esc(r.meta.limits) + '</span>' : '') + '</div>' : '') + '</div>';
    }).join('');
    h += (g ? '<div class="callout ' + (g.score >= C.PASS ? 'info' : '') + '">Kết quả: ' + g.right + '/' + g.total + ' bài đúng (' + Math.round(g.score * 100) + '%).' + (g.score >= C.PASS ? ' Tốt — thử năm khác hoặc doanh nghiệp khác.' : ' Xem lời giải ở các bài sai, rồi làm lại.') + '</div>' : '') +
      '<div class="btns"><button class="btn pri" id="exGrade"' + (n ? '' : ' disabled') + '>Chấm bài</button>' + (g ? '<button class="btn" id="exRetry">Làm lại</button>' : '') + '</div></section></div>';
    return h;
  }

  // ---------- Thuật ngữ ----------
  function glossRows() {
    const q = glossQ.trim().toLowerCase();
    const rows = C.GLOSSARY.filter((g) => !q || (g[0] + ' ' + g[1] + ' ' + g[2]).toLowerCase().includes(q));
    return rows.length ? rows.map((g) => '<tr><td><b>' + esc(g[0]) + '</b></td><td>' + esc(g[1]) + '</td><td>' + esc(g[2]) + '</td><td><button class="btn" data-lesson="' + g[3] + '">Bài ' + (C.BY[g[3]].i + 1) + ' →</button></td></tr>').join('') : '<tr><td colspan="4">Không có thuật ngữ khớp.</td></tr>';
  }
  function glossTab() {
    return '<section class="card"><h3>Từ điển thuật ngữ Việt – Anh <small>' + C.GLOSSARY.length + ' thuật ngữ</small></h3><label class="fld"><span>Tìm thuật ngữ (tiếng Việt hoặc tiếng Anh)</span><input id="lGq" value="' + esc(glossQ) + '" placeholder="ví dụ: WACC, dòng tiền, biên an toàn"></label>' +
      '<div class="scroll"><table class="tbl stack"><thead><tr><th>Tiếng Việt</th><th>Tiếng Anh</th><th>Định nghĩa</th><th>Học ở</th></tr></thead><tbody id="lGb">' + glossRows() + '</tbody></table></div></section>';
  }

  // ---------- Tài liệu gốc ----------
  function refsTab() {
    const VN = ['pit', 'tt139', 'tt200', 'vas', 'lck', 'tt96', 'nd65', 'ssc', 'hose', 'sbv', 'gso'];
    const row = (k) => { const r = C.REFS[k], used = C.LESSONS.filter((l) => l.refs.includes(k)); return '<li><b>' + esc(r[0]) + '</b><br><span class="tiny">' + esc(r[1]) + (r[2] ? ' · ' + esc(r[2].replace(/^https?:\/\//, '').replace(/\/$/, '')) : '') + '</span>' + (used.length ? '<div class="lused">' + used.map((l) => '<button class="tv-chip" data-lesson="' + l.id + '">Bài ' + (l.i + 1) + '</button>').join('') + '</div>' : '') + '</li>'; };
    return '<div class="grid"><section class="card c6"><h3>Sách và chuẩn mực quốc tế</h3><ul class="list lrefs">' + Object.keys(C.REFS).filter((k) => !VN.includes(k)).map(row).join('') + '</ul></section>' +
      '<section class="card c6"><h3>Văn bản và nguồn chính thức tại Việt Nam</h3><ul class="list lrefs">' + VN.map(row).join('') + '</ul><div class="callout info">Văn bản pháp luật có thể được sửa đổi, thay thế. Tra cứu bản hiện hành trên Cơ sở dữ liệu quốc gia về văn bản pháp luật (vbpl.vn) và trang của UBCKNN, Sở GDCK.</div></section></div>';
  }

  NFT.views.learn = {
    title: 'Kiến thức tài chính',
    render(main, ctx) {
      if (ctx && SUBS.includes(ctx.sub)) tab = ctx.sub; // giữ App.sub để menu dọc tô đúng mục; xóa khi người dùng đổi tab
      if (NFT.learnOpen && C.BY[NFT.learnOpen]) { const q = prog(); q.cur = NFT.learnOpen; saveProg(q); tab = 'lesson'; NFT.learnOpen = null; }
      let first = true; // lần vẽ đầu: app tự chèn đường dẫn sau khi render
      const draw = () => {
        const p = prog(), crumb = first ? null : main.querySelector('.crumb');
        first = false;
        main.innerHTML = head(p) + (tab === 'ex' ? exTab(p) : tab === 'lesson' ? lessonTab(p) : tab === 'gloss' ? glossTab() : tab === 'refs' ? refsTab() : tab === 'fast' ? fastTab(p) : pathTab(p));
        if (crumb) main.prepend(crumb); // giữ đường dẫn Văn phòng › Học viện khi vẽ lại
        U.$$('[data-lt]', main).forEach((b) => b.addEventListener('click', () => { tab = b.dataset.lt; NFT.app.sub = null; draw(); }));
        U.$$('[data-lesson]', main).forEach((b) => b.addEventListener('click', () => { if (!b.dataset.lesson) return; const q = prog(); q.cur = b.dataset.lesson; saveProg(q); tab = 'lesson'; NFT.app.sub = null; draw(); if (G.scrollTo) G.scrollTo(0, 0); }));
        const gq = U.$('#lGq', main);
        if (gq) gq.addEventListener('input', () => { glossQ = gq.value; U.$('#lGb', main).innerHTML = glossRows(); U.$$('#lGb [data-lesson]', main).forEach((b) => b.addEventListener('click', () => { const q = prog(); q.cur = b.dataset.lesson; saveProg(q); tab = 'lesson'; draw(); })); });
        if (tab === 'fast') {
          U.$$('[data-fdone]', main).forEach((b) => b.addEventListener('click', () => {
            const q = prog(), id = b.dataset.fdone; q.fast = Object.assign({}, q.fast); q.fast[id] = !q.fast[id];
            if (!saveProg(q)) U.toast('Trình duyệt không cho lưu tiến độ.', 'bad');
            else if (q.fast[id]) { const k = C.COURSE.findIndex((x) => x.id === id) + 1; S.addLog('Học tập', 'Xong buổi ' + k + ' học cấp tốc'); U.toast('Xong buổi ' + k + '!', 'ok'); }
            draw(); const nb = U.$('details.fb[open]', main); if (nb && nb.scrollIntoView) nb.scrollIntoView({ block: 'start' });
          }));
          U.$$('[data-exgo]', main).forEach((b) => b.addEventListener('click', () => { ex.lv = +b.dataset.exgo; ex.graded = null; tab = 'ex'; NFT.app.sub = null; draw(); if (G.scrollTo) G.scrollTo(0, 0); }));
          U.$$('[data-fopen]', main).forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); const d = U.$('#fb-' + a.dataset.fopen, main); if (d) { d.open = true; if (d.scrollIntoView) d.scrollIntoView({ block: 'start' }); } }));
          const fd = U.$('#fDoc', main);
          if (fd) fd.addEventListener('click', async () => { try { await U.save('Phieu phan tich co phieu - 8 buoi.docx', await NFT.office.docx(fastDocBlocks(), 'Phiếu phân tích cổ phiếu')); } catch (e) { U.toast('Lỗi tạo tệp: ' + e.message, 'bad'); } });
        }
        const rs = U.$('#lReset', main);
        if (rs) rs.addEventListener('click', () => {
          if (rs.dataset.arm !== '1') { rs.dataset.arm = '1'; rs.textContent = 'Nhấn lần nữa để xóa'; setTimeout(() => { if (rs.isConnected) { rs.dataset.arm = '0'; rs.textContent = 'Xóa tiến độ học'; } }, 5000); return; }
          saveProg({ quiz: {}, cur: C.LESSONS[0].id, fast: {} }); Object.keys(graded).forEach((k) => delete graded[k]); U.toast('Đã xóa tiến độ học.', 'ok'); draw();
        });
        if (tab === 'ex') {
          const reset = () => { ex.ans = {}; ex.graded = null; };
          U.$('#exT', main).addEventListener('change', (e) => { ex.t = e.target.value; ex.i = null; reset(); draw(); });
          U.$('#exI', main).addEventListener('change', (e) => { ex.i = +e.target.value; reset(); draw(); });
          U.$$('[data-exlv]', main).forEach((b) => b.addEventListener('click', () => { ex.lv = +b.dataset.exlv; ex.graded = null; draw(); }));
          U.$$('[data-exa]', main).forEach((x) => x.addEventListener('input', () => { ex.ans[x.dataset.exa] = x.value; }));
          const gb = U.$('#exGrade', main);
          if (gb) gb.addEventListener('click', () => {
            const co = exCo(), list = C.exercisesFor(co, ex.i).filter((x) => (!ex.lv || x.lv === ex.lv) && x.r.valid), items = {};
            list.forEach((x) => (items[x.key] = C.gradeEx(x.r, ex.ans[x.key])));
            const right = list.filter((x) => items[x.key].ok).length, score = list.length ? right / list.length : 0;
            ex.graded = { items, right, total: list.length, score };
            if (!ex.lv) { const q = prog(); q.ex = q.ex || {}; const k = exKey(co); q.ex[k] = Math.max(q.ex[k] || 0, score); saveProg(q); }
            draw();
          });
          const rb = U.$('#exRetry', main);
          if (rb) rb.addEventListener('click', () => { reset(); draw(); });
        }
        if (tab === 'lesson') {
          const l = C.BY[p.cur] || C.LESSONS[0];
          answers[l.id] = answers[l.id] || {};
          U.$$('[data-q]', main).forEach((x) => x.addEventListener(x.type === 'radio' ? 'change' : 'input', () => { answers[l.id][x.dataset.q] = x.value; }));
          U.$('#lGrade', main).addEventListener('click', () => {
            const items = l.quiz.map((q, i) => C.grade(q, answers[l.id][i]));
            const right = items.filter((r) => r.ok).length, score = right / l.quiz.length;
            graded[l.id] = { items, right, score };
            const q = prog(), before = passed(q, l.id);
            q.quiz[l.id] = Math.max(q.quiz[l.id] || 0, score); q.cur = l.id;
            if (!saveProg(q)) U.toast('Trình duyệt không cho lưu tiến độ.', 'bad');
            if (score >= C.PASS && !before) { S.addLog('Học tập', 'Đạt bài ' + (l.i + 1) + ': ' + l.t); U.toast('Đạt bài ' + (l.i + 1) + '!', 'ok'); }
            draw(); const z = U.$('#lQuiz', main); if (z && z.scrollIntoView) z.scrollIntoView({ block: 'start' });
          });
          const rt = U.$('#lRetry', main);
          if (rt) rt.addEventListener('click', () => { delete graded[l.id]; answers[l.id] = {}; draw(); const z = U.$('#lQuiz', main); if (z && z.scrollIntoView) z.scrollIntoView({ block: 'start' }); });
        }
      };
      draw();
    },
  };
})(typeof window !== 'undefined' ? window : globalThis);
