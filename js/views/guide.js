/* View: Hướng dẫn sử dụng (v3.13.0)
 * Một trang cho người mới: bắt đầu trong 5 phút, bản đồ menu, cách làm các việc thường gặp, dữ liệu lưu ở đâu,
 * cách đọc số trên trang, thanh công cụ, câu hỏi thường gặp. Tải được bản Word (NFT.office.docx).
 * Chỉ mô tả và dẫn tới chức năng có sẵn (nút "Mở" gọi NFT.app.go); không tính toán, không lưu dữ liệu.
 * Nội dung là dữ liệu (SEC) để trang và tệp Word dùng chung một nguồn.
 */
(function (G) {
  'use strict';
  const NFT = (G.NFT = G.NFT || {});

  /* Mỗi mục: { id, t, intro, ol | list | rows | tasks | faq, go: [[nhãn, route, tab con]] }
   * Chuỗi có thể chứa <b>…</b> (đã kiểm soát, không có dữ liệu người dùng). */
  const SEC = [
    { id: 'start', t: 'Bắt đầu trong 5 phút',
      intro: 'Trang này là "văn phòng phân tích đầu tư" cá nhân của bạn: học kiến thức, dán báo cáo tài chính (BCTC) thật để phân tích, định giá cổ phiếu, theo dõi danh mục và lập kế hoạch tài chính. Nếu mới dùng lần đầu, làm theo 4 bước:',
      ol: ['Ở thanh trên cùng, chọn chế độ xem <b>Học</b>: mỗi trang sẽ có thêm hộp giải thích ý nghĩa và lỗi thường gặp. Khi đã quen, chuyển sang <b>Chuyên sâu</b> (đủ bảng, tham số) hoặc <b>Nhanh</b> (chỉ chỉ tiêu chính).',
        'Mở <b>Học cấp tốc 8 buổi</b> và làm Buổi 1. Mỗi buổi có 4 phần: học bài, thực hành trên trang, bài tập trên BCTC, câu hỏi cho mã cổ phiếu bạn chọn. Làm xong thì bấm "Đánh dấu đã xong buổi".',
        'Chọn một doanh nghiệp bạn quan tâm, lấy BCTC năm đã kiểm toán (trên trang công bố thông tin của doanh nghiệp hoặc của Sở giao dịch), copy bảng và dán vào <b>Dán BCTC doanh nghiệp</b>, bấm "Đọc dữ liệu", xem lại bảng rồi bấm "Nhập vào hệ thống". Trang tự nhận diện khoản mục và kiểm tra cân đối. Dải màu vàng "dữ liệu mẫu (DEMO)" sẽ tự ẩn.',
        'Mở <b>Phân tích cổ phiếu</b> để xem chỉ số, rồi <b>Định giá doanh nghiệp</b>. Bấm vào bất kỳ con số nào có gạch chân để xem công thức, số liệu đầu vào và từng bước tính.'],
      go: [['Học cấp tốc 8 buổi', 'learn', 'fast'], ['Dán BCTC doanh nghiệp', 'intake', null], ['Hướng dẫn dán dữ liệu', 'intake', 'guide']] },

    { id: 'map', t: 'Bản đồ menu bên trái',
      intro: 'Menu chia thành 6 nhóm, bấm tên nhóm để mở hoặc thu gọn. Trên điện thoại, bấm nút ba gạch ở góc trên bên trái để mở menu.',
      rows: [['Văn phòng', 'Sơ đồ các phòng ban (lối vào mọi chức năng) và các chỗ dán dữ liệu: BCTC, lịch sử giá, hồ sơ khách hàng, số liệu vĩ mô; hướng dẫn dán.', 'Khi bắt đầu, hoặc khi muốn đưa dữ liệu thật vào.'],
        ['Thị trường', 'Tổng quan thị trường, bản đồ nhiệt (dữ liệu mẫu), kinh tế vĩ mô (số liệu bạn nhập), phân tích ngành.', 'Xem bối cảnh trước khi chọn cổ phiếu.'],
        ['Nghiên cứu đầu tư', 'Phân tích cổ phiếu và phân tích cơ bản, phân tích kỹ thuật, kiểm định chiến lược (backtesting), mô hình 3 BCTC, định giá, so sánh doanh nghiệp, báo cáo nghiên cứu, bộ lọc cổ phiếu, trái phiếu, chứng chỉ quỹ, ETF, so sánh sản phẩm đầu tư.', 'Khi phân tích và định giá một mã.'],
        ['Danh mục & tài sản', 'Danh mục đầu tư (giao dịch, lãi/lỗ), đóng góp hiệu suất, phân bổ tài sản, quản trị rủi ro; hồ sơ khách hàng, dòng tiền, hoạch định mục tiêu, hưu trí, bảo vệ tài chính, chính sách đầu tư (IPS), báo cáo tư vấn.', 'Khi theo dõi tiền của mình hoặc tư vấn cho người khác.'],
        ['Học & công cụ', 'Kiến thức tài chính (lộ trình 4 cấp, bài học, bài tập BCTC, thuật ngữ, tài liệu gốc), học cấp tốc 8 buổi, thư viện công thức, quy trình phân tích 20 bước, công cụ tính toán.', 'Khi học, ôn bài hoặc cần tính nhanh một công thức.'],
        ['Hệ thống', 'Quản lý nguồn dữ liệu, nhật ký cập nhật, cài đặt cá nhân (sao lưu, khôi phục, xóa dữ liệu), trạng thái triển khai.', 'Khi muốn sao lưu dữ liệu hoặc xem trang đã làm được gì.'],
        ['Sắp có', 'Các mục chưa làm (bản tin, trợ lý AI, cảnh báo…). Bấm vào để xem lý do và giai đoạn dự kiến.', 'Chỉ để tham khảo, chưa dùng được.']],
      go: [['Sơ đồ văn phòng', 'office', null], ['Trạng thái triển khai', 'status', null]] },

    { id: 'tasks', t: 'Cách làm các việc thường gặp',
      tasks: [
        { t: 'Phân tích một mã cổ phiếu từ BCTC thật', ol: ['Dán BCTC (Kết quả kinh doanh, Cân đối kế toán, Lưu chuyển tiền tệ) vào Phòng Tiếp nhận; có thể chọn tệp Excel, CSV, HTML, Word thay vì dán. Bấm "Đọc dữ liệu", xem bảng kết quả (lọc thủ công nếu cần: bỏ tick hàng, cột không dùng) rồi bấm "Nhập vào hệ thống".', 'Mở Phân tích cổ phiếu: tab Báo cáo tài chính để soát số, tab Phân tích cơ bản để xem sinh lời, DuPont, thanh khoản, đòn bẩy, dòng tiền, tab Rủi ro để xem cảnh báo.', 'Làm theo Quy trình phân tích 20 bước để không bỏ sót; ghi chú ngay trong từng bước.'], go: [['Dán BCTC', 'intake', null], ['Phân tích cơ bản', 'research', 'fa'], ['Quy trình 20 bước', 'workflow', null]] },
        { t: 'Định giá cổ phiếu', ol: ['Mở Định giá doanh nghiệp, chọn phương pháp (DCF – FCFF, FCFE, DDM, bội số…). Mọi giả định nằm trong ô nhập, có giải thích ở chế độ Học.', 'Xem tab Kịch bản · Độ nhạy để thấy giá trị thay đổi thế nào khi đổi giả định.', 'Tab Tổng hợp gom các phương pháp thành biểu đồ football field; lưu phiên bản định giá để so sánh về sau (phiên bản cũ không bị ghi đè).'], go: [['Định giá', 'valuation', null], ['Tổng hợp giá trị', 'valuation', 'summary']] },
        { t: 'Học theo lộ trình và tự kiểm tra', ol: ['Kiến thức tài chính → tab Lộ trình: 4 cấp, 9 học phần; bài nên học tiếp hiện ở đầu trang.', 'Mỗi bài có mục tiêu, nội dung, công thức, ví dụ tính bằng chính máy tính của trang, lỗi thường gặp, nút thực hành và câu hỏi. Đạt từ 80% câu hỏi là qua bài.', 'Tab Bài tập BCTC: tự tính chỉ số trên BCTC bạn đã dán (hoặc dữ liệu mẫu) và được chấm tự động.'], go: [['Lộ trình học', 'learn', 'path'], ['Bài tập BCTC', 'learn', 'ex'], ['Thuật ngữ', 'learn', 'gloss']] },
        { t: 'Tính nhanh một công thức', ol: ['Công cụ tính toán: chọn công cụ bên trái (giá trị thời gian của tiền, NPV/IRR, WACC, đòn bẩy, M&A, phái sinh…), sửa số trong ô, kết quả và các bước tính hiện ngay bên dưới.', 'Ô phần trăm nhập số phần trăm (8 nghĩa là 8%).', 'Thư viện công thức liệt kê mọi công thức trang đang dùng, có nút "Áp dụng" dẫn tới nơi dùng.'], go: [['Công cụ tính toán', 'tools', null], ['Thư viện công thức', 'formulas', null]] },
        { t: 'Theo dõi danh mục của bạn', ol: ['Danh mục đầu tư → Thêm giao dịch (ngày, mua/bán, mã, số lượng, giá, phí, thuế) hoặc Nhập CSV.', 'Xem lãi/lỗ, tỷ trọng, hiệu suất (TWR, MWR), rủi ro (VaR, drawdown), phân bổ tối ưu.', 'Giá của mã thật cần bạn dán lịch sử giá; nếu không, trang dùng giá mẫu có nhãn DEMO.'], go: [['Danh mục đầu tư', 'portfolio', null], ['Dán lịch sử giá', 'intake', 'price']] },
        { t: 'Lập kế hoạch tài chính cá nhân hoặc tư vấn cho khách hàng', ol: ['Dán hồ sơ khách hàng dạng "Nhãn: giá trị" (thu nhập, chi tiêu, tài sản, nợ, mục tiêu…), bấm "Đọc hồ sơ" rồi "Đưa vào Quản trị gia sản và phân tích". Thông tin nhận dạng như tên, số giấy tờ không được giữ lại.', 'Xem sức khỏe tài chính, dòng tiền, quỹ dự phòng, bảo vệ, mục tiêu, hưu trí, chính sách đầu tư (IPS).', 'Báo cáo tư vấn 12 mục: "Xuất Word (.docx)" hoặc "Xuất HTML (in ra PDF)". Hồ sơ chỉ nằm trong phiên làm việc: muốn giữ, tải tệp mã hóa .nftc có mật khẩu.'], go: [['Dán hồ sơ khách hàng', 'intake', 'client'], ['Quản trị gia sản', 'wealth', null], ['Báo cáo tư vấn', 'wealth', 'report']] },
        { t: 'Xuất báo cáo, in ra PDF', ol: ['Báo cáo nghiên cứu cổ phiếu tải được Word, Excel (bảng DCF có công thức thật), HTML, Markdown.', 'Muốn có PDF: mở bản HTML hoặc trang cần in, dùng lệnh In của trình duyệt và chọn "Lưu dưới dạng PDF".', 'Học cấp tốc có Phiếu phân tích (Word) để ghi câu trả lời từng buổi.'], go: [['Báo cáo nghiên cứu', 'report', null]] },
      ] },

    { id: 'data', t: 'Dữ liệu của bạn được lưu ở đâu',
      list: ['<b>Dữ liệu mẫu (DEMO)</b>: số liệu giả lập để thử chức năng (doanh nghiệp, thị trường, quỹ, trái phiếu đều hư cấu), luôn có nhãn DEMO. Không dùng để ra quyết định đầu tư.',
        '<b>Dữ liệu bạn nhập</b> (BCTC, giá, giao dịch, ghi chú, tiến độ học) nằm trong trình duyệt của máy đang dùng. Mở bằng trình duyệt khác, máy khác, hoặc xóa dữ liệu duyệt web thì sẽ không thấy.',
        '<b>Mở bằng link Claude</b>: dữ liệu còn được lưu thêm vào tài khoản Claude của bạn, mở lại link ở máy khác vẫn còn (ô "Lưu dữ liệu" trên thanh công cụ ghi "Đã lưu vào tài khoản").',
        '<b>Trang web công khai</b> và link Claude là hai nơi lưu riêng: dữ liệu nhập ở nơi này không tự sang nơi kia. Muốn chuyển, dùng sao lưu rồi khôi phục.',
        '<b>Sao lưu</b>: Cài đặt cá nhân → "Tải bản sao lưu (.json)". <b>Khôi phục</b>: "Khôi phục từ tệp sao lưu". Nên sao lưu định kỳ.',
        'Sau khi bạn nhập dữ liệu hoặc lưu định giá, trang Văn phòng và Phòng Tiếp nhận hiện dòng nhắc <b>"Nhớ sao lưu dữ liệu"</b> kèm <b>lần sao lưu gần nhất</b>; bấm "Tải bản sao lưu (.json)" ngay ở đó. Dòng nhắc tự ẩn khi đã sao lưu.',
        '<b>Hồ sơ khách hàng</b> không bao giờ được lưu tự động; chỉ lưu khi bạn tự tải tệp mã hóa .nftc. Đừng gửi tệp này kèm mật khẩu qua cùng một kênh.',
        'Cập nhật phiên bản trang không xóa dữ liệu bạn đã nhập.'],
      go: [['Cài đặt cá nhân (sao lưu)', 'prefs', null], ['Nhật ký cập nhật', 'log', null]] },

    { id: 'read', t: 'Đọc số liệu trên trang',
      list: ['<b>Bấm vào số có gạch chân</b> để xem "truy vết": công thức, số liệu đầu vào và nguồn, từng bước thay số, giả định và cảnh báo.',
        '<b>N/A kèm lý do</b> nghĩa là thiếu dữ liệu hoặc phép tính không hợp lệ (ví dụ mẫu số bằng 0). Trang không bao giờ hiện số 0 thay cho dữ liệu thiếu.',
        '<b>Nhãn nguồn</b>: DEMO là dữ liệu mẫu; dữ liệu bạn dán ghi nguồn của bạn.',
        '<b>Cách viết số</b> theo kiểu Việt Nam: dấu phẩy là phần thập phân, dấu chấm phân cách hàng nghìn (12,5% ; 1.250.000).',
        '<b>Đơn vị tiền</b> (Tỷ / Triệu / Nghìn / Đồng) chỉ đổi cách hiển thị, không đổi kết quả tính.',
        '<b>BCTC theo quý</b>: ROE, ROA, vòng quay, số ngày phải thu/tồn kho, EPS, P/E… dùng doanh thu, lợi nhuận <b>cộng 4 quý gần nhất (TTM)</b> để so sánh được với số năm; chưa đủ 4 quý liên tiếp thì nhân 4 và có cảnh báo. Tăng trưởng theo quý so với cùng quý năm trước. Biên lợi nhuận là số của riêng quý.',
        'Kết quả định giá là <b>ước tính có điều kiện</b>, phụ thuộc giả định. Trang không đưa khuyến nghị mua, bán và không dự đoán chắc chắn giá.'],
      go: [['Thư viện công thức', 'formulas', null]] },

    { id: 'bar', t: 'Thanh công cụ trên cùng',
      list: ['<b>Ô tìm kiếm</b>: gõ mã cổ phiếu, tên doanh nghiệp, ngành, quỹ hoặc trái phiếu. Phím tắt: nhấn phím / để nhảy vào ô tìm.',
        '<b>Chế độ xem</b>: Nhanh, Chuyên sâu, Học. Đổi chế độ không mất dữ liệu.',
        '<b>Đơn vị tiền</b>: cách đọc số tiền lớn.',
        '<b>Sàn HOSE</b>: đồng hồ phiên giao dịch theo giờ Việt Nam (chưa có giá trực tuyến).',
        '<b>Lưu dữ liệu</b>: cho biết dữ liệu đang lưu trên máy này hay đã lưu vào tài khoản Claude.',
        '<b>Ba nút bên phải</b>: kiểm tra dữ liệu mới, đổi nền sáng/tối, dấu hỏi để xem giải thích thanh công cụ.',
        'Dòng chữ nhỏ trên đầu mỗi trang (Văn phòng › tên phòng) cho biết bạn đang ở phòng ban nào; bấm để quay lại.'] },

    { id: 'faq', t: 'Câu hỏi thường gặp',
      faq: [['Trang có cho biết nên mua hay bán cổ phiếu nào không?', 'Không. Trang giúp bạn phân tích và định giá có căn cứ; quyết định là của bạn. Trang cũng không thực hiện giao dịch thật.'],
        ['Vì sao giá thị trường, chỉ số, ngành đều là DEMO?', 'Trang chưa kết nối nguồn dữ liệu trực tuyến (dự kiến ở Giai đoạn 5, cần chọn nguồn và chi phí). Hiện tại bạn tự dán BCTC, lịch sử giá, số liệu vĩ mô; phần nào bạn dán sẽ thay dữ liệu mẫu.'],
        ['Dùng trên điện thoại được không?', 'Được. Bấm nút ba gạch để mở menu; bảng rộng có thể vuốt ngang.'],
        ['Link Claude và trang web công khai khác nhau thế nào?', 'Cùng chức năng. Link Claude lưu thêm dữ liệu vào tài khoản Claude. Trang web công khai chỉ lưu trên máy đang dùng; ai có đường link mới mở được và trang đã chặn công cụ tìm kiếm.'],
        ['Tôi dán BCTC nhưng trang báo lỗi hoặc thiếu khoản mục?', 'Xem "Hướng dẫn dán dữ liệu": cách copy đúng bảng, từ điển tên khoản mục, đơn vị. Trước khi nhập có thể lọc thủ công (bỏ tick hàng, cột không cần). Nếu bảng không cân đối, trang sẽ báo để bạn kiểm tra lại số.'],
        ['Làm sao để bài học mới hoặc tài liệu mới xuất hiện trên trang?', 'Gửi tài liệu cho Claude Code để bổ sung vào lộ trình (nội dung được viết lại, không sao chép). Bản Claude miễn phí vẫn đọc và giải thích tài liệu được, nhưng việc sửa trang web thường cần gói có Claude Code.'],
        ['Vì sao ROE theo quý không bằng lợi nhuận quý chia vốn chủ?', 'Vì lợi nhuận một quý chỉ bằng khoảng 1/4 năm. Để so sánh được với số năm, trang cộng lợi nhuận 4 quý gần nhất (TTM). Bấm vào số ROE để xem từng quý được cộng.'],
        ['Gặp lỗi thì làm gì?', 'Chụp màn hình, ghi lại các bước vừa làm và gửi cho Claude. Trước khi thử cách khác, nên tải bản sao lưu ở Cài đặt cá nhân.']],
      go: [['Hướng dẫn dán dữ liệu', 'intake', 'guide']] },
  ];

  const strip = (s) => String(s).replace(/<[^>]+>/g, '');

  /* Khối Word: tiêu đề, đoạn, danh sách đánh số (ol), gạch đầu dòng (list), bảng */
  function docBlocks() {
    const b = [{ h: 'Hướng dẫn sử dụng NGOC FINANCE TERMINAL', level: 1 },
      { p: 'Tài liệu này mô tả cách dùng trang. Mọi phép tính nằm trong máy tính của trang và bấm vào số để xem cách tính; dữ liệu mẫu luôn có nhãn DEMO; trang không đưa khuyến nghị mua, bán.' }];
    SEC.forEach((s, i) => {
      b.push({ h: (i + 1) + '. ' + s.t, level: 2 });
      if (s.intro) b.push({ p: strip(s.intro) });
      if (s.ol) b.push({ ol: s.ol.map(strip) });
      if (s.list) b.push({ list: s.list.map(strip) });
      if (s.rows) b.push({ table: { head: ['Nhóm', 'Có gì', 'Dùng khi'], rows: s.rows.map((r) => r.map(strip)) } });
      if (s.tasks) s.tasks.forEach((t) => { b.push({ h: t.t, level: 3 }); b.push({ ol: t.ol.map(strip) }); });
      if (s.faq) s.faq.forEach(([q, a]) => { b.push({ p: q, bold: true }); b.push({ p: strip(a) }); });
    });
    return b;
  }

  function goBtns(go, U) {
    if (!go || !go.length) return '';
    return '<div class="lgo">' + go.map(([l, r, s]) => '<button class="btn" data-go="' + r + '"' + (s ? ' data-sub="' + s + '"' : '') + '>' + U.esc(l) + ' →</button>').join('') + '</div>';
  }

  function secHTML(s, i, U) {
    let h = '<section class="card c12 gsec" id="g-' + s.id + '"><h3>' + (i + 1) + '. ' + U.esc(s.t) + '</h3>';
    if (s.intro) h += '<p>' + s.intro + '</p>';
    if (s.ol) h += '<ol class="gol">' + s.ol.map((x) => '<li>' + x + '</li>').join('') + '</ol>';
    if (s.list) h += '<ul class="gul">' + s.list.map((x) => '<li>' + x + '</li>').join('') + '</ul>';
    if (s.rows) h += '<div class="scroll"><table class="tbl stack"><thead><tr><th>Nhóm</th><th>Có gì</th><th>Dùng khi</th></tr></thead><tbody>' + s.rows.map((r) => '<tr><td data-l="Nhóm"><b>' + U.esc(r[0]) + '</b></td><td data-l="Có gì">' + U.esc(r[1]) + '</td><td data-l="Dùng khi" class="tiny">' + U.esc(r[2]) + '</td></tr>').join('') + '</tbody></table></div>';
    if (s.tasks) h += s.tasks.map((t) => '<details class="gtask"><summary>' + U.esc(t.t) + '</summary><ol class="gol">' + t.ol.map((x) => '<li>' + x + '</li>').join('') + '</ol>' + goBtns(t.go, U) + '</details>').join('');
    if (s.faq) h += s.faq.map(([q, a]) => '<details class="gtask"><summary>' + U.esc(q) + '</summary><p>' + a + '</p></details>').join('');
    return h + goBtns(s.go, U) + '</section>';
  }

  NFT.guide = { SEC, docBlocks };
  NFT.views = NFT.views || {};
  NFT.views.guide = {
    title: 'Hướng dẫn sử dụng',
    render(main) {
      const U = NFT.ui;
      main.innerHTML = '<div class="vh"><div><h1>Hướng dẫn sử dụng</h1><p>Mọi thứ cần biết để dùng trang: bắt đầu nhanh, menu có gì, cách làm từng việc, dữ liệu lưu ở đâu và các câu hỏi thường gặp.</p></div><button class="btn" id="gDoc">Tải hướng dẫn (Word)</button></div>' +
        '<nav class="card gtoc" aria-label="Mục lục hướng dẫn"><b>Mục lục</b><div class="chips">' + SEC.map((s, i) => '<button class="chip" data-jump="g-' + s.id + '">' + (i + 1) + '. ' + U.esc(s.t) + '</button>').join('') + '<button class="chip" id="gBar">Giải thích thanh công cụ</button></div></nav>' +
        '<div class="grid">' + SEC.map((s, i) => secHTML(s, i, U)).join('') + '</div>';
      U.$$('[data-jump]', main).forEach((b) => b.addEventListener('click', () => { const t = U.$('#' + b.dataset.jump); if (t) t.scrollIntoView({ behavior: 'smooth', block: 'start' }); }));
      U.$('#gBar').addEventListener('click', () => { const h = U.$('#helpBtn'); if (h) h.click(); });
      U.$('#gDoc').addEventListener('click', async () => { try { await U.save('Huong dan su dung NGOC FINANCE TERMINAL.docx', await NFT.office.docx(docBlocks(), 'Hướng dẫn sử dụng')); } catch (e) { U.toast('Lỗi tạo tệp: ' + e.message, 'bad'); } });
    },
  };
})(typeof window !== 'undefined' ? window : globalThis);
