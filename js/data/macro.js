/* NGOC FINANCE TERMINAL — Dữ liệu kinh tế vĩ mô (v3.6.0)
 * 1) CATALOG: danh mục chỉ tiêu cần lấy để hoàn thiện phân tích vĩ mô (theo đặc tả mục 18–19): nguồn chính thức, cách lấy,
 *    đơn vị, tần suất, mức ưu tiên, dùng cho bước phân tích nào. Web KHÔNG tự tải số liệu: người dùng dán hoặc chọn tệp.
 * 2) Đọc bảng dán / tệp: tự nhận hướng bảng (kỳ theo cột hoặc theo hàng), kỳ (T3/2025, 03/2025, Q1/2025, Quý I/2025, 2025…),
 *    kiểu số, khớp tên chỉ tiêu, quy đổi đơn vị (%, chỉ số "cùng kỳ = 100", triệu USD → tỷ USD).
 * 3) Lưu: S.LS 'macro' = { series: { id: { pts: { kỳ: giá trị }, src, upd, kind } }, notes: {}, scen: {} } — không phải dữ liệu khách hàng.
 * 4) SENS: khung tham khảo độ nhạy ngành với biến vĩ mô (không phải dự báo).
 * Chỉ đọc chuỗi văn bản; không thực thi nội dung, không gọi mạng.
 */
(function (G) {
  'use strict';
  const NFT = (G.NFT = G.NFT || {});
  const E = NFT.engine;
  const isNum = (x) => typeof x === 'number' && Number.isFinite(x);

  const GROUPS = [
    ['growth', 'Tăng trưởng kinh tế'], ['infl', 'Lạm phát'], ['money', 'Tiền tệ và lãi suất'], ['fiscal', 'Tài khóa'], ['ext', 'Khu vực đối ngoại và tỷ giá'], ['intl', 'Thị trường quốc tế và hàng hóa'],
  ];
  const PRI_L = { 1: 'Bắt buộc', 2: 'Nên có', 3: 'Bổ sung' };
  const STEPS = ['Thu thập dữ liệu', 'So sánh kỳ trước, cùng kỳ', 'Xu hướng tăng trưởng và lạm phát', 'Chính sách tiền tệ và tài khóa', 'Chu kỳ kinh tế', 'Lãi suất, tỷ giá, chi phí vốn', 'Tác động đến nhóm ngành', 'Tác động đến doanh nghiệp và định giá', 'Kịch bản', 'Biến số cần theo dõi'];
  const GSO = 'Cục Thống kê (Bộ Tài chính)', GSO_M = 'gso.gov.vn → Thông cáo báo chí "Tình hình kinh tế – xã hội tháng"', SBV = 'Ngân hàng Nhà nước (NHNN)';
  /* d: [id, nhóm, tên, đơn vị, tần suất, kiểu thay đổi, ngưỡng đi ngang, ưu tiên, nguồn, cách lấy, dùng để, bước, bí danh, tùy chọn] */
  const RAW = [
    ['gdp', 'growth', 'Tăng trưởng GDP thực', '%', 'Q', 'pp', 0.002, 1, GSO, 'gso.gov.vn → Thông cáo "Tình hình kinh tế – xã hội quý": % tăng GDP của từng quý so với cùng kỳ năm trước (không lấy số lũy kế nhiều quý).', 'Đo tốc độ tăng trưởng; trục "tăng trưởng" khi xác định pha chu kỳ.', [2, 3, 5, 9], ['tang truong gdp', 'gdp', 'tong san pham trong nuoc', 'gdp thuc'], { idx: true, not: ['nong lam', 'cong nghiep va xay dung', 'khu vuc dich vu', 'binh quan dau nguoi'] }],
    ['gdp_ind', 'growth', 'GDP khu vực công nghiệp và xây dựng', '%', 'Q', 'pp', 0.003, 3, GSO, 'Cùng thông cáo quý: % tăng giá trị tăng thêm khu vực công nghiệp và xây dựng.', 'Động lực tăng trưởng từ sản xuất, xây dựng.', [3, 7], ['cong nghiep va xay dung', 'khu vuc cong nghiep'], { idx: true }],
    ['gdp_srv', 'growth', 'GDP khu vực dịch vụ', '%', 'Q', 'pp', 0.003, 3, GSO, 'Cùng thông cáo quý: % tăng khu vực dịch vụ.', 'Động lực tăng trưởng từ tiêu dùng, du lịch, tài chính.', [3, 7], ['khu vuc dich vu', 'gdp dich vu'], { idx: true }],
    ['gdp_agr', 'growth', 'GDP khu vực nông, lâm nghiệp và thủy sản', '%', 'Q', 'pp', 0.003, 3, GSO, 'Cùng thông cáo quý.', 'Tham khảo cho ngành nông nghiệp, thủy sản.', [3, 7], ['nong lam nghiep va thuy san', 'nong lam thuy san', 'khu vuc nong'], { idx: true }],
    ['iip', 'growth', 'Chỉ số sản xuất công nghiệp (IIP)', '%', 'M', 'pp', 0.005, 1, GSO, GSO_M + ': IIP tháng so với cùng kỳ năm trước (%).', 'Đo sản xuất hàng tháng; thay GDP khi cần tín hiệu sớm hơn.', [2, 3, 5], ['iip', 'chi so san xuat cong nghiep', 'san xuat cong nghiep'], { idx: true, not: ['thang truoc', 'luy ke', 'tu dau nam'] }],
    ['pmi', 'growth', 'PMI ngành sản xuất', 'điểm', 'M', 'pt', 0.5, 1, 'S&P Global', 'S&P Global công bố "Vietnam Manufacturing PMI" ngày làm việc đầu tiên mỗi tháng; báo chí trong nước đưa tin cùng ngày.', 'Chỉ báo sớm: trên 50 = mở rộng, dưới 50 = thu hẹp.', [2, 3, 5], ['pmi', 'chi so nha quan tri mua hang', 'purchasing managers'], { dec: 1 }],
    ['retail', 'growth', 'Tổng mức bán lẻ hàng hóa và doanh thu dịch vụ tiêu dùng', '%', 'M', 'pp', 0.005, 1, GSO, GSO_M + ': % so với cùng kỳ năm trước của tháng (danh nghĩa).', 'Sức cầu tiêu dùng trong nước (bán lẻ, hàng tiêu dùng).', [2, 3, 7], ['tong muc ban le', 'ban le hang hoa', 'doanh thu dich vu tieu dung', 'ban le'], { idx: true, not: ['thang truoc', 'luy ke', 'tu dau nam'] }],
    ['fdi', 'growth', 'Vốn FDI thực hiện (giải ngân), lũy kế từ đầu năm', 'tỷ USD', 'M', 'pct', 0.02, 2, 'Bộ Tài chính (Cục Đầu tư nước ngoài) / ' + GSO, 'Thông cáo tháng: vốn đầu tư trực tiếp nước ngoài thực hiện, lũy kế từ đầu năm (tỷ USD).', 'Dòng vốn dài hạn; hỗ trợ tỷ giá, xuất khẩu, khu công nghiệp.', [2, 4, 7], ['fdi thuc hien', 'von fdi thuc hien', 'fdi giai ngan', 'dau tu truc tiep nuoc ngoai thuc hien', 'von dau tu truc tiep nuoc ngoai thuc hien'], { ytd: true }],
    ['fdi_reg', 'growth', 'Vốn FDI đăng ký, lũy kế từ đầu năm', 'tỷ USD', 'M', 'pct', 0.02, 3, 'Bộ Tài chính (Cục Đầu tư nước ngoài)', 'Thông cáo tháng: tổng vốn đăng ký (cấp mới, tăng thêm, góp vốn mua cổ phần), lũy kế từ đầu năm.', 'Chỉ báo dòng vốn tương lai.', [10], ['fdi dang ky', 'tong von dang ky', 'von dau tu nuoc ngoai dang ky', 'von fdi dang ky'], { ytd: true }],
    ['cpi', 'infl', 'Lạm phát tổng thể (CPI so với cùng kỳ)', '%', 'M', 'pp', 0.001, 1, GSO, GSO_M + ': CPI tháng này so với cùng kỳ năm trước (%). Không dùng "CPI bình quân từ đầu năm".', 'Trục "lạm phát" của pha chu kỳ; tính lãi suất thực.', [2, 3, 4, 5, 6], ['cpi', 'chi so gia tieu dung', 'lam phat tong the', 'cpi so voi cung ky', 'lam phat'], { idx: true, not: ['thang truoc', 'binh quan', 'tu dau nam', 'co ban', 'my', 'us'] }],
    ['cpi_mom', 'infl', 'CPI so với tháng trước', '%', 'M', 'pp', 0.001, 3, GSO, GSO_M + ': CPI tháng này so với tháng trước (%).', 'Nhịp tăng giá ngắn hạn, mùa vụ.', [2], ['cpi so voi thang truoc', 'chi so gia tieu dung so voi thang truoc', 'cpi mom'], { idx: true, small: true }],
    ['core', 'infl', 'Lạm phát cơ bản (so với cùng kỳ)', '%', 'M', 'pp', 0.001, 1, GSO, GSO_M + ': lạm phát cơ bản tháng so với cùng kỳ (%).', 'Lạm phát loại trừ lương thực, năng lượng, giá do Nhà nước quản lý — căn cứ điều hành tiền tệ.', [3, 4], ['lam phat co ban', 'core cpi', 'cpi loai tru'], { idx: true, not: ['binh quan', 'tu dau nam'] }],
    ['ppi', 'infl', 'Chỉ số giá sản xuất công nghiệp (PPI)', '%', 'Q', 'pp', 0.003, 3, GSO, 'Thông cáo quý: chỉ số giá sản xuất sản phẩm công nghiệp so với cùng kỳ (%).', 'Áp lực chi phí đầu vào của doanh nghiệp sản xuất.', [3, 8], ['ppi', 'chi so gia san xuat'], { idx: true }],
    ['policy', 'money', 'Lãi suất tái cấp vốn (NHNN)', '%', 'M', 'pp', 0.0001, 1, SBV, 'sbv.gov.vn → Lãi suất do NHNN công bố: ghi mức đang áp dụng tại cuối mỗi tháng (giữ nguyên các tháng không đổi).', 'Lập trường chính sách tiền tệ: nới lỏng hay thắt chặt.', [4, 6], ['lai suat tai cap von', 'lai suat dieu hanh', 'tai cap von'], {}],
    ['dep12', 'money', 'Lãi suất huy động kỳ hạn 12 tháng', '%', 'M', 'pp', 0.001, 1, SBV + ' / niêm yết NHTM', 'Bình quân lãi suất niêm yết kỳ hạn 12 tháng của một nhóm ngân hàng cố định tại cuối tháng; ghi tên nhóm ngân hàng ở cột "Nguồn".', 'Chi phí vốn của hệ thống; trừ CPI ra lãi suất thực.', [4, 6, 7], ['lai suat huy dong 12 thang', 'huy dong 12 thang', 'lai suat tien gui 12 thang', 'lai suat huy dong', 'lai suat tiet kiem 12 thang'], {}],
    ['lend', 'money', 'Lãi suất cho vay bình quân', '%', 'M', 'pp', 0.001, 2, SBV, 'NHNN (thông cáo, họp báo) hoặc bình quân lãi suất cho vay mới của nhóm NHTM.', 'Chi phí vay của doanh nghiệp; chênh lệch cho vay − huy động.', [6, 8], ['lai suat cho vay', 'cho vay binh quan'], {}],
    ['ib', 'money', 'Lãi suất liên ngân hàng qua đêm', '%', 'M', 'pp', 0.002, 2, SBV, 'sbv.gov.vn → Lãi suất thị trường liên ngân hàng: kỳ hạn qua đêm, bình quân tháng (hoặc cuối tháng, nhất quán).', 'Thanh khoản hệ thống ngân hàng.', [4, 6], ['lien ngan hang qua dem', 'qua dem', 'lai suat lien ngan hang', 'interbank'], { small: true }],
    ['credit', 'money', 'Tăng trưởng tín dụng (so với cuối năm trước)', '%', 'M', 'pp', 0.005, 1, SBV, 'NHNN công bố tại họp báo/thông cáo: % tăng dư nợ tín dụng so với cuối năm trước (lũy kế từ đầu năm).', 'Mức vốn bơm vào nền kinh tế (ngân hàng, bất động sản).', [4, 7], ['tang truong tin dung', 'tin dung', 'du no tin dung'], { ytd: true }],
    ['m2', 'money', 'Cung tiền M2 (so với cùng kỳ)', '%', 'M', 'pp', 0.005, 2, SBV, 'sbv.gov.vn → Thống kê → Tổng phương tiện thanh toán: % so với cùng kỳ (hoặc tự tính từ số dư).', 'Thanh khoản và áp lực lạm phát trung hạn.', [4], ['cung tien m2', 'm2', 'tong phuong tien thanh toan'], {}],
    ['vgb10', 'money', 'Lợi suất TPCP Việt Nam 10 năm', '%', 'M', 'pp', 0.001, 1, 'HNX / VBMA', 'hnx.vn → Trái phiếu Chính phủ → lợi suất kỳ hạn 10 năm tại cuối tháng.', 'Lãi suất phi rủi ro Rf trong định giá (CAPM, WACC).', [6, 8], ['loi suat trai phieu chinh phu 10 nam', 'tpcp 10 nam', 'vgb 10', 'loi suat 10 nam', 'trai phieu chinh phu viet nam 10 nam', 'tpcp viet nam 10 nam'], { not: ['my', 'us'] }],
    ['pubinv', 'fiscal', 'Vốn đầu tư thực hiện từ nguồn ngân sách Nhà nước (so với cùng kỳ)', '%', 'M', 'pp', 0.01, 2, GSO + ' / Bộ Tài chính', GSO_M + ', mục Đầu tư: % so với cùng kỳ của vốn từ ngân sách (ghi rõ tháng hay lũy kế, dùng nhất quán).', 'Đầu tư công — công cụ tài khóa; tác động xây dựng, vật liệu, thép.', [4, 7], ['von dau tu thuc hien tu nguon ngan sach', 'dau tu cong', 'von ngan sach nha nuoc', 'giai ngan dau tu cong', 'von dau tu tu nguon ngan sach'], { idx: true }],
    ['budget', 'fiscal', 'Cân đối ngân sách Nhà nước, lũy kế từ đầu năm (thu − chi)', 'nghìn tỷ đồng', 'M', 'abs', 5, 3, 'Bộ Tài chính', 'mof.gov.vn → Công khai ngân sách / thông cáo tháng: tổng thu − tổng chi NSNN lũy kế (dương = thặng dư).', 'Dư địa tài khóa.', [4], ['can doi ngan sach', 'boi chi ngan sach', 'thang du ngan sach', 'thu chi ngan sach'], { ytd: true, dec: 1 }],
    ['exp', 'ext', 'Kim ngạch xuất khẩu hàng hóa (trong tháng)', 'tỷ USD', 'M', 'pct', 0.02, 1, 'Cục Hải quan / ' + GSO, 'customs.gov.vn → Số liệu thống kê, hoặc thông cáo tháng của Cục Thống kê: kim ngạch CỦA THÁNG (không lũy kế), tỷ USD.', 'Cầu bên ngoài; cán cân thương mại; nhóm xuất khẩu.', [2, 3, 7], ['kim ngach xuat khau', 'xuat khau', 'tong kim ngach xuat khau', 'tri gia xuat khau'], { not: ['xuat nhap khau', 'luy ke', 'tu dau nam'] }],
    ['imp', 'ext', 'Kim ngạch nhập khẩu hàng hóa (trong tháng)', 'tỷ USD', 'M', 'pct', 0.02, 1, 'Cục Hải quan / ' + GSO, 'Cùng nguồn với xuất khẩu: kim ngạch nhập khẩu của tháng, tỷ USD.', 'Cầu đầu vào sản xuất; cán cân thương mại.', [2, 3], ['kim ngach nhap khau', 'nhap khau', 'tong kim ngach nhap khau', 'tri gia nhap khau'], { not: ['xuat nhap khau', 'luy ke', 'tu dau nam'] }],
    ['tb', 'ext', 'Cán cân thương mại hàng hóa', 'tỷ USD', 'M', 'abs', 0.3, 3, 'Cục Hải quan / ' + GSO, 'Chỉ nhập khi không có xuất khẩu, nhập khẩu (web tự tính = xuất khẩu − nhập khẩu).', 'Thặng dư/thâm hụt thương mại; hỗ trợ tỷ giá.', [4, 6], ['can can thuong mai', 'xuat sieu', 'nhap sieu', 'thang du thuong mai'], { dec: 2 }],
    ['usdvnd', 'ext', 'Tỷ giá USD/VND', 'VND', 'M', 'pct', 0.003, 1, SBV + ' / Vietcombank', 'Tỷ giá trung tâm NHNN (sbv.gov.vn) hoặc giá bán chuyển khoản USD của Vietcombank cuối tháng — dùng một loại nhất quán, ghi ở cột "Nguồn".', 'Áp lực tỷ giá; doanh nghiệp vay hoặc nhập khẩu bằng USD, doanh nghiệp xuất khẩu.', [2, 4, 6, 7], ['ty gia usd vnd', 'usd vnd', 'ty gia usd', 'ty gia trung tam', 'ty gia'], { dec: 0 }],
    ['reserves', 'ext', 'Dự trữ ngoại hối', 'tỷ USD', 'Q', 'pct', 0.02, 3, 'IMF (IFS) / ' + SBV, 'Số liệu IMF hoặc phát biểu chính thức của NHNN (thường công bố không đều).', 'Khả năng can thiệp ổn định tỷ giá.', [4, 6], ['du tru ngoai hoi', 'du tru ngoai te'], { dec: 1 }],
    ['bop', 'ext', 'Cán cân thanh toán tổng thể', 'tỷ USD', 'Q', 'abs', 0.5, 3, SBV, 'sbv.gov.vn → Thống kê → Cán cân thanh toán quốc tế (theo quý).', 'Dòng ngoại tệ ròng vào/ra nền kinh tế.', [4, 6], ['can can thanh toan'], { dec: 2 }],
    ['dxy', 'ext', 'Chỉ số đồng USD (DXY)', 'điểm', 'M', 'pct', 0.005, 2, 'ICE (qua các trang dữ liệu tài chính)', 'Giá đóng cửa cuối tháng.', 'Sức mạnh USD toàn cầu → áp lực lên VND.', [6], ['dxy', 'chi so usd', 'chi so do la'], { dec: 1 }],
    ['fed', 'intl', 'Lãi suất Fed (cận trên)', '%', 'M', 'pp', 0.0001, 1, 'Federal Reserve / FRED', 'fred.stlouisfed.org → chuỗi DFEDTARU (cận trên biên độ mục tiêu), giá trị cuối tháng.', 'Chênh lệch lãi suất USD–VND, áp lực tỷ giá, dòng vốn ngoại.', [4, 6], ['fed funds', 'lai suat fed', 'lai suat dieu hanh cua fed', 'fed', 'dfedtaru'], {}],
    ['ust10', 'intl', 'Lợi suất TPCP Mỹ 10 năm', '%', 'M', 'pp', 0.001, 1, 'FRED (chuỗi DGS10)', 'fred.stlouisfed.org → DGS10, giá trị cuối tháng (hoặc bình quân tháng, nhất quán).', 'Chuẩn chi phí vốn toàn cầu; so với TPCP Việt Nam.', [6], ['tpcp my 10 nam', 'trai phieu chinh phu my 10 nam', 'my 10 nam', 'us 10y', 'ust 10', 'dgs10', 'treasury 10'], {}],
    ['ust2', 'intl', 'Lợi suất TPCP Mỹ 2 năm', '%', 'M', 'pp', 0.001, 3, 'FRED (chuỗi DGS2)', 'fred.stlouisfed.org → DGS2, cuối tháng.', 'Độ dốc đường cong lợi suất Mỹ (10 năm − 2 năm).', [5], ['tpcp my 2 nam', 'my 2 nam', 'us 2y', 'ust 2', 'dgs2'], {}],
    ['uscpi', 'intl', 'Lạm phát Mỹ (CPI so với cùng kỳ)', '%', 'M', 'pp', 0.001, 2, 'BLS / FRED', 'bls.gov hoặc FRED (CPIAUCSL — tự tính % so với cùng kỳ).', 'Định hướng chính sách của Fed.', [4], ['cpi my', 'lam phat my', 'us cpi'], {}],
    ['ecb', 'intl', 'Lãi suất tiền gửi ECB', '%', 'M', 'pp', 0.0001, 3, 'ECB', 'ecb.europa.eu → Key ECB interest rates (deposit facility).', 'Chính sách tiền tệ khu vực đồng euro (thị trường xuất khẩu).', [4], ['ecb', 'lai suat ecb'], {}],
    ['boj', 'intl', 'Lãi suất chính sách BOJ', '%', 'M', 'pp', 0.0001, 3, 'BOJ', 'boj.or.jp → lãi suất chính sách.', 'Chính sách tiền tệ Nhật Bản (đồng JPY, dòng vốn).', [4], ['boj', 'lai suat boj'], { small: true }],
    ['gold', 'intl', 'Giá vàng thế giới', 'USD/oz', 'M', 'pct', 0.01, 2, 'LBMA / World Gold Council', 'Giá cuối tháng (USD/ounce).', 'Tâm lý trú ẩn, kênh đầu tư cạnh tranh.', [6, 10], ['gia vang', 'vang the gioi', 'gold'], { dec: 0 }],
    ['oil', 'intl', 'Giá dầu Brent', 'USD/thùng', 'M', 'pct', 0.02, 2, 'EIA / FRED (chuỗi DCOILBRENTEU)', 'fred.stlouisfed.org → DCOILBRENTEU: giá cuối tháng hoặc bình quân tháng (nhất quán).', 'Chi phí năng lượng, lạm phát nhập khẩu; ngành dầu khí, vận tải.', [3, 7], ['dau brent', 'gia dau', 'brent', 'oil'], { dec: 1 }],
    ['hrc', 'intl', 'Giá nguyên liệu chính của ngành theo dõi (vd. thép HRC)', 'USD/tấn', 'M', 'pct', 0.02, 3, 'Nguồn ngành (hiệp hội, sàn hàng hóa)', 'Ghi rõ loại nguyên liệu và nguồn ở cột "Nguồn".', 'Chi phí đầu vào của ngành theo dõi.', [7, 8], ['thep hrc', 'hrc', 'gia thep', 'gia nguyen lieu'], { dec: 0 }],
  ];
  const NEED = { M: 13, Q: 5, Y: 3 }, FRESH = { M: 3, Q: 6, Y: 15 };
  const CATALOG = RAW.map(([id, g, name, unit, freq, chg, flat, pri, src, where, use, steps, alias, o]) => Object.assign({ id, g, name, unit, freq, chg, flat, pri, src, where, use, steps, alias, need: NEED[freq], fresh: FRESH[freq] }, o));
  const BY = {}; CATALOG.forEach((d) => { BY[d.id] = d; });

  /* Độ nhạy tham khảo: d = +1 biến tăng thường thuận lợi, −1 thường bất lợi, 0 tác động hai chiều. */
  const FACTORS = { rate: 'Lãi suất', fx: 'Tỷ giá USD/VND', credit: 'Tín dụng', growth: 'Tăng trưởng kinh tế', demand: 'Tiêu dùng', pubinv: 'Đầu tư công', export: 'Xuất khẩu', commodity: 'Giá hàng hóa, nguyên liệu' };
  const SENS = {
    'Ngân hàng': { rate: { d: 0, why: 'Chi phí vốn tăng trước, lãi cho vay định giá lại sau; rủi ro nợ xấu tăng khi lãi suất cao kéo dài.' }, credit: { d: 1, why: 'Tín dụng tăng nhanh → thu nhập lãi tăng.' }, growth: { d: 1, why: 'Kinh tế tốt → nhu cầu vay và chất lượng tài sản cải thiện.' } },
    'Chứng khoán': { rate: { d: -1, why: 'Lãi suất tăng → dòng tiền rời cổ phiếu, chi phí ký quỹ tăng, thanh khoản giảm.' }, growth: { d: 1, why: 'Kỳ vọng lợi nhuận doanh nghiệp tốt hơn hỗ trợ giao dịch.' } },
    'Bất động sản': { rate: { d: -1, why: 'Chi phí vay của chủ đầu tư và người mua nhà tăng.' }, credit: { d: 1, why: 'Tín dụng mở rộng hỗ trợ cầu và vốn dự án.' }, pubinv: { d: 1, why: 'Hạ tầng mới nâng giá trị quỹ đất liền kề.' } },
    'Thép': { pubinv: { d: 1, why: 'Đầu tư công → nhu cầu thép xây dựng.' }, commodity: { d: 0, why: 'Nguyên liệu tăng làm tăng chi phí nhưng có thể kéo giá bán; phụ thuộc tồn kho.' }, fx: { d: -1, why: 'Nguyên liệu nhập khẩu và nợ USD đắt hơn khi VND mất giá.' }, rate: { d: -1, why: 'Ngành dùng nhiều vốn vay: chi phí tài chính tăng.' } },
    'Dệt may': { fx: { d: 1, why: 'Doanh thu USD quy đổi cao hơn (nguyên liệu nhập khẩu cũng đắt hơn).' }, export: { d: 1, why: 'Xuất khẩu tăng phản ánh đơn hàng cải thiện.' } },
    'Công nghệ': { fx: { d: 1, why: 'Doanh thu xuất khẩu phần mềm tính bằng ngoại tệ.' }, growth: { d: 1, why: 'Chi tiêu công nghệ của doanh nghiệp tăng theo chu kỳ.' } },
    'Bán lẻ': { demand: { d: 1, why: 'Tiêu dùng tăng → doanh thu bán lẻ tăng.' }, rate: { d: -1, why: 'Mua trả góp giảm, chi phí vốn lưu động tăng.' }, fx: { d: -1, why: 'Hàng nhập khẩu (điện thoại, điện máy) đắt hơn.' } },
    'Năng lượng': { commodity: { d: 1, why: 'Giá dầu tăng → giá bán thượng nguồn tăng (hạ nguồn có thể chịu áp lực).' }, growth: { d: 1, why: 'Nhu cầu điện, nhiên liệu tăng theo sản xuất.' } },
  };

  // ---------- Chuẩn hóa ----------
  const strip = (s) => String(s == null ? '' : s).toLowerCase().replace(/đ/g, 'd').normalize('NFD').replace(/[̀-ͯ]/g, '');
  const nrm = (s) => strip(s).replace(/[^a-z0-9]+/g, ' ').trim();
  const MON = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
  const ROM = { i: 1, ii: 2, iii: 3, iv: 4 };
  const mk = (y, m) => (m >= 1 && m <= 12 ? { k: y + '-' + String(m).padStart(2, '0'), f: 'M' } : null);
  /* Kỳ: T3/2025, Tháng 03/2025, 03/2025, 2025-03, 31/03/2025, Mar-2025, Q1/2025, Quý I/2025, 2025Q1, 2025, Năm 2025. */
  function period(cell) {
    const raw = String(cell == null ? '' : cell).trim();
    if (!raw || raw.length > 24) return null;
    const t = strip(raw).replace(/\s*([/\-.])\s*/g, '$1').replace(/\s+/g, ' ');
    let m;
    if ((m = /^(?:q|quy)\s*([1-4]|iv|i{1,3})\s*(?:[/\-.]|\s|nam)*\s*((?:19|20)\d{2})$/.exec(t))) return { k: m[2] + 'Q' + (ROM[m[1]] || +m[1]), f: 'Q' };
    if ((m = /^((?:19|20)\d{2})\s*[/\-. ]?\s*(?:q|quy)\s*([1-4])$/.exec(t))) return { k: m[1] + 'Q' + m[2], f: 'Q' };
    if ((m = /^(\d{1,2})[/\-.](\d{1,2})[/\-.]((?:19|20)\d{2})$/.exec(t))) return +m[1] <= 31 ? mk(+m[3], +m[2]) : null;
    if ((m = /^((?:19|20)\d{2})[/\-.](\d{1,2})(?:[/\-.]\d{1,2})?$/.exec(t))) return mk(+m[1], +m[2]);
    if ((m = /^(?:t|th|thang)\.?\s*(\d{1,2})\s*(?:[/\-.]|\s+nam\s+|\s+)\s*((?:19|20)\d{2})$/.exec(t))) return mk(+m[2], +m[1]);
    if ((m = /^(\d{1,2})[/\-.]((?:19|20)\d{2})$/.exec(t))) return mk(+m[2], +m[1]);
    if ((m = /^(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s*[-/ ]?\s*((?:19|20)?\d{2})$/.exec(t))) return mk(m[2].length === 2 ? 2000 + +m[2] : +m[2], MON[m[1]]);
    if ((m = /^(?:nam\s*)?((?:19|20)\d{2})$/.exec(t))) return { k: m[1], f: 'Y' };
    return null;
  }
  /* Khớp tên chỉ tiêu với danh mục: bí danh dài nhất xuất hiện nguyên cụm; loại trừ theo danh sách "not". */
  function match(label) {
    const t = ' ' + nrm(label) + ' ';
    if (t.trim().length < 2) return null;
    let best = null;
    CATALOG.forEach((d) => {
      if (d.not && d.not.some((n) => t.includes(' ' + n + ' '))) return;
      d.alias.forEach((a) => { if (t.includes(' ' + a + ' ') && (!best || a.length > best.score)) best = { id: d.id, score: a.length }; });
    });
    return best;
  }
  const P = () => NFT.paste;

  /* Đọc một bảng (mảng hàng). opts: { numFmt: 'auto'|'vi'|'en', fromFile, sheet } */
  function parseRows(rows, opts) {
    opts = opts || {};
    const res = { orient: null, items: [], periods: [], warns: [], errors: [], numFmt: 'vi', sheet: opts.sheet || '' };
    rows = (rows || []).map((r) => (r || []).map((c) => (c == null ? '' : String(c).trim())));
    if (!rows.length) { res.errors.push('Bảng trống.'); return res; }
    const W = Math.max(...rows.map((r) => r.length));
    const hits = (r) => r.slice(1).filter((c) => period(c)).length;
    const isHdr = (r) => { const n = hits(r), ne = r.slice(1).filter((c) => c).length; return (n >= 2 && n >= ne * 0.5) || (n === 1 && ne === 1 && r.slice(1).some((c) => period(c) && !/^\d+$/.test(c))); }; // 1 kỳ: chỉ khi ô kỳ không phải số trơn (tránh nhầm số 2025)
    const hdrs = []; rows.forEach((r, i) => { if (isHdr(r)) hdrs.push(i); });
    const hHits = hdrs.length ? Math.max(...hdrs.map((i) => hits(rows[i]))) : 0;
    let pc = -1, cHits = 0;
    for (let c = 0; c < Math.min(W, 4); c++) { const n = rows.filter((r) => period(r[c])).length; if (n > cHits) { cHits = n; pc = c; } }
    const isHead = (s) => /^(don vi|dvt|don vi tinh|unit)$/.test(nrm(s)), isSrc = (s) => /^(nguon|nguon so lieu|source)$/.test(nrm(s));
    const cand = [];
    if (hdrs.length && (hHits >= cHits || cHits < 2)) {
      res.orient = 'wide';
      // Có thể có nhiều khối (vd. bảng tháng rồi bảng quý): mỗi dòng số liệu dùng dòng tiêu đề kỳ gần nhất phía trên.
      hdrs.forEach((h, bi) => {
        const end = bi + 1 < hdrs.length ? hdrs[bi + 1] : rows.length;
        const head = rows[h], pcols = [];
        head.forEach((c, j) => { const p = period(c); if (j > 0 && p) pcols.push([j, p]); });
        const first = pcols[0][0];
        let lc = 0, best = -1;
        for (let c = 0; c < first; c++) { const n = rows.slice(h + 1, end).filter((r) => r[c] && !/^[\d.,\s%-]+$/.test(r[c])).length; if (n > best) { best = n; lc = c; } }
        let uc = -1, sc = -1;
        for (let c = 0; c < first; c++) { if (isHead(head[c])) uc = c; if (isSrc(head[c])) sc = c; }
        rows.slice(h + 1, end).forEach((r, i) => cand.push({ row: h + 2 + i, label: r[lc] || '', unitText: uc >= 0 ? r[uc] || '' : '', src: sc >= 0 ? r[sc] || '' : '', cells: pcols.map(([j, p]) => [p, r[j] || '']) }));
      });
    } else if (cHits >= 2) {
      res.orient = 'long';
      const firstP = rows.findIndex((r) => period(r[pc]));
      const head = rows.slice(0, firstP).reverse().find((r) => r.some((c, j) => j !== pc && c && !/^[\d.,\s%-]+$/.test(c))) || [];
      for (let j = 0; j < W; j++) {
        if (j === pc) continue;
        const cells = rows.slice(firstP).map((r) => [period(r[pc]), r[j] || '']).filter(([p]) => p);
        cand.push({ row: null, col: j + 1, label: head[j] || '', unitText: '', src: '', cells });
      }
    } else {
      res.errors.push('Không tìm thấy dòng hoặc cột ghi kỳ (vd. T01/2025, 01/2025, Q1/2025, Quý I/2025, 2025). Thêm một dòng tiêu đề ghi kỳ cho từng cột số liệu.');
      return res;
    }
    // kiểu số của cả bảng
    const all = []; cand.forEach((c) => c.cells.forEach(([, v]) => { if (v) all.push(v); }));
    res.numFmt = opts.numFmt && opts.numFmt !== 'auto' ? opts.numFmt : P().detectNumFormat(all).fmt;
    const keys = new Set();
    cand.forEach((c) => {
      const raw = {}; let pctText = false, n = 0;
      c.cells.forEach(([p, v]) => { const x = P().parseNum(v, res.numFmt); if (x !== null) { raw[p.k] = x; n++; if (/%/.test(v)) pctText = true; } });
      if (!n || !String(c.label).trim()) return; // dòng tiêu đề nhóm, dòng trống
      const m = match(c.label + ' ' + c.unitText);
      const it = { row: c.row, col: c.col, label: c.label, unitText: c.unitText, src: c.src, raw, n, pctText, id: m ? m.id : '', auto: m ? m.id : '' };
      it.mode = autoMode(it, opts);
      it.scale = autoScale(it);
      Object.keys(raw).forEach((k) => keys.add(k));
      res.items.push(it);
    });
    if (!res.items.length) res.errors.push('Không đọc được dòng số liệu nào (cần tên chỉ tiêu và ít nhất một số ở cột kỳ).');
    res.periods = Array.from(keys).sort((a, b) => E.macro.keyIdx(a) - E.macro.keyIdx(b));
    const um = res.items.filter((x) => !x.id).length;
    if (um) res.warns.push(um + ' dòng chưa khớp được tên chỉ tiêu: chọn ở cột "Dùng làm" hoặc để "Bỏ qua".');
    return res;
  }
  /* Cách hiểu số của chỉ tiêu %: 'pct' (3,2 = 3,2%), 'frac' (0,032 = 3,2%), 'idx' (103,2 = tăng 3,2% so với kỳ gốc = 100). */
  function autoMode(it, opts) {
    const d = BY[it.id];
    if (!d || d.unit !== '%') return 'x';
    const v = Object.values(it.raw);
    if (it.pctText) return 'pct';
    if (d.idx && v.every((x) => x >= 50 && x <= 200)) return 'idx';
    if (opts.fromFile && !d.small && v.every((x) => Math.abs(x) <= 0.25)) return 'frac';
    return 'pct';
  }
  function autoScale(it) {
    const d = BY[it.id], t = nrm(it.label + ' ' + it.unitText);
    if (!d) return 1;
    if (d.unit === 'tỷ USD' && /trieu usd|trieu do la/.test(t)) return 0.001;
    if (d.unit === 'nghìn tỷ đồng' && /\bty dong\b/.test(t) && !/nghin ty/.test(t)) return 0.001;
    return 1;
  }
  const MODE_L = { pct: 'Số % (3,2 = 3,2%)', frac: 'Tỷ lệ (0,032 = 3,2%)', idx: 'Chỉ số, kỳ gốc = 100 (103,2 = +3,2%)' };
  /* Chuyển dòng đã đọc thành chuỗi lưu: quy đổi đơn vị, quy kỳ tháng → quý cho chỉ tiêu theo quý. */
  function convert(it) {
    const d = BY[it.id], pts = {}, warns = [];
    if (!d) return { pts, warns };
    Object.entries(it.raw).forEach(([k, v]) => {
      let x = v;
      if (d.unit === '%') x = it.mode === 'idx' ? v / 100 - 1 : it.mode === 'frac' ? v : v / 100;
      else x = v * (it.scale || 1);
      let key = k;
      if (d.freq === 'Q' && /-/.test(k)) { const mo = +k.slice(5); if (mo % 3) { warns.push(d.name + ': bỏ kỳ ' + E.macro.keyLabel(k) + ' (chỉ tiêu theo quý, tháng không phải cuối quý).'); return; } key = k.slice(0, 4) + 'Q' + mo / 3; }
      pts[key] = x;
    });
    return { pts, warns };
  }
  function parseText(text, opts) { return parseRows(P().toRows(text), opts); }

  // ---------- Lưu trữ ----------
  const S = () => NFT.store;
  const EMPTY = () => ({ series: {}, notes: {}, scen: {} });
  function load() { const v = S().LS.get('macro', null); return v && v.series ? Object.assign(EMPTY(), v) : EMPTY(); }
  function save(st) { const s = S(); s.LS.set('macro', st); if (s.markChange) s.markChange(); }
  /* Gộp dòng đã đọc vào kho: kỳ trùng thì số mới ghi đè; ghi nguồn. Trả về { added: [{id, n}], warns }. */
  function commit(items, src) {
    const st = load(), added = [], warns = [];
    const isDemo = /DEMO/.test(src || '');
    items.forEach((it) => {
      if (!it.id || it.id === 'skip') return;
      const c = convert(it); warns.push(...c.warns);
      const n = Object.keys(c.pts).length; if (!n) return;
      const cur = st.series[it.id] || { pts: {} };
      if (!isDemo && cur.kind === 'DEMO') cur.pts = {}; // không trộn số DEMO với số thật
      cur.pts = Object.assign({}, cur.pts, c.pts);
      cur.src = (it.src || src || cur.src || '').slice(0, 200);
      cur.kind = isDemo ? 'DEMO' : 'Nhập';
      cur.upd = new Date().toISOString();
      st.series[it.id] = cur; added.push({ id: it.id, n });
    });
    save(st);
    return { added, warns };
  }
  function remove(id) { const st = load(); delete st.series[id]; save(st); }
  function clearDemo() { const st = load(); Object.keys(st.series).forEach((k) => { if (st.series[k].kind === 'DEMO') delete st.series[k]; }); save(st); }

  // ---------- Mẫu nhập liệu ----------
  const VN_NOW = () => { const p = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric', month: '2-digit' }).format(new Date()).split('-'); return +p[0] * 12 + +p[1]; };
  const idxKey = (i, f) => { const y = Math.floor((i - 1) / 12), m = ((i - 1) % 12) + 1; return f === 'Q' ? y + 'Q' + Math.ceil(m / 3) : y + '-' + String(m).padStart(2, '0'); };
  /* Mẫu: sheet "Hàng tháng" (24 tháng gần nhất), "Hàng quý" (12 quý), "Hướng dẫn". */
  function template(nowIdx) {
    nowIdx = nowIdx || VN_NOW();
    const ord = (f) => CATALOG.filter((d) => d.freq === f).sort((a, b) => a.pri - b.pri);
    const mon = []; for (let i = nowIdx - 24; i < nowIdx; i++) mon.push(i);
    const lastQ = nowIdx - ((nowIdx - 1) % 3) - 1; const qs = []; for (let i = lastQ - 33; i <= lastQ; i += 3) qs.push(i);
    const head = (cols, f) => ['Chỉ tiêu', 'Đơn vị', 'Mức ưu tiên', 'Nguồn'].concat(cols.map((i) => E.macro.keyLabel(idxKey(i, f))));
    const unitOf = (d) => (d.unit === '%' ? '%' : d.unit);
    return [
      { name: 'Hàng tháng', freeze: 1, widths: [46, 14, 12, 26].concat(mon.map(() => 10)), rows: [head(mon, 'M').map((v) => ({ v, s: 4 }))].concat(ord('M').map((d) => [d.name, unitOf(d), PRI_L[d.pri], ''])) },
      { name: 'Hàng quý', freeze: 1, widths: [46, 14, 12, 26].concat(qs.map(() => 10)), rows: [head(qs, 'Q').map((v) => ({ v, s: 4 }))].concat(ord('Q').map((d) => [d.name, unitOf(d), PRI_L[d.pri], ''])) },
      { name: 'Hướng dẫn', widths: [46, 12, 30, 70, 50], rows: [['Chỉ tiêu', 'Mức ưu tiên', 'Nguồn', 'Cách lấy', 'Dùng để'].map((v) => ({ v, s: 4 }))].concat(CATALOG.slice().sort((a, b) => a.pri - b.pri).map((d) => [d.name, PRI_L[d.pri], d.src, d.where, d.use]),
        [[''], ['Ghi chú: số % ghi như trên thông cáo (3,2 nghĩa là 3,2%). Chỉ số "cùng kỳ năm trước = 100" (vd. 103,2) cũng được — web tự quy đổi. Ô trống = chưa có số, không ghi 0.'], ['Tỷ giá ghi số đồng (vd. 25.450). Kim ngạch ghi tỷ USD của tháng (không lũy kế). Có thể thêm cột kỳ mới ở bên phải.']]) },
    ];
  }
  /* Bảng dán thử: số HƯ CẤU (DEMO) cho các chỉ tiêu bắt buộc, 24 tháng / 8 quý đến tháng trước — chỉ để thử chức năng. */
  function sampleText(nowIdx) {
    nowIdx = nowIdx || VN_NOW();
    const r = E.rng(20260101), n = () => r() - 0.5;
    const mon = []; for (let i = nowIdx - 24; i < nowIdx; i++) mon.push(i);
    const lastQ = nowIdx - ((nowIdx - 1) % 3) - 1; const qs = []; for (let i = lastQ - 21; i <= lastQ; i += 3) qs.push(i);
    const f2 = (x, d) => x.toFixed(d).replace('.', ',');
    const L = (name, arr) => [name].concat(arr).join('\t');
    const lines = ['Chỉ tiêu (DEMO — số hư cấu)\t' + mon.map((i) => E.macro.keyLabel(idxKey(i, 'M'))).join('\t')];
    lines.push(L('CPI so với cùng kỳ (%)', mon.map((i, k) => f2(3 + 0.9 * Math.sin(k / 4) + 0.15 * n(), 2))));
    lines.push(L('Lạm phát cơ bản (%)', mon.map((i, k) => f2(2.8 + 0.4 * Math.sin(k / 5) + 0.08 * n(), 2))));
    lines.push(L('Chỉ số sản xuất công nghiệp IIP (%)', mon.map((i, k) => f2(7 + 3 * Math.sin(k / 3.5) + n(), 1))));
    lines.push(L('PMI ngành sản xuất (điểm)', mon.map((i, k) => f2(50 + 2.2 * Math.sin(k / 3) + 0.6 * n(), 1))));
    lines.push(L('Tổng mức bán lẻ hàng hóa và doanh thu dịch vụ tiêu dùng (%)', mon.map((i, k) => f2(8.5 + 1.2 * Math.sin(k / 6) + 0.5 * n(), 1))));
    lines.push(L('Lãi suất tái cấp vốn (%)', mon.map(() => '4,50')));
    lines.push(L('Lãi suất huy động 12 tháng (%)', mon.map((i, k) => f2(4.7 + 0.02 * k + 0.05 * n(), 2))));
    lines.push(L('Tăng trưởng tín dụng so với cuối năm trước (%)', mon.map((i) => f2((((i - 1) % 12) + 1) * 1.15 + 0.3 * n(), 2))));
    lines.push(L('Lợi suất TPCP Việt Nam 10 năm (%)', mon.map((i, k) => f2(2.8 + 0.02 * k + 0.05 * n(), 2))));
    lines.push(L('Kim ngạch xuất khẩu (tỷ USD)', mon.map((i, k) => f2(32 + 0.25 * k + 2 * Math.sin(k / 2) + n(), 2))));
    lines.push(L('Kim ngạch nhập khẩu (tỷ USD)', mon.map((i, k) => f2(30 + 0.25 * k + 1.8 * Math.sin(k / 2 + 0.5) + n(), 2))));
    lines.push(L('Tỷ giá USD/VND (đồng)', mon.map((i, k) => Math.round(24600 * (1 + 0.003 * k + 0.002 * n())).toLocaleString('vi-VN'))));
    lines.push(L('Lãi suất Fed cận trên (%)', mon.map((i, k) => f2(k < 8 ? 5.5 : k < 14 ? 5 : 4.5, 2))));
    lines.push(L('Lợi suất TPCP Mỹ 10 năm (%)', mon.map((i, k) => f2(4.2 + 0.3 * Math.sin(k / 4) + 0.08 * n(), 2))));
    lines.push('');
    lines.push('Chỉ tiêu (DEMO — số hư cấu)\t' + qs.map((i) => E.macro.keyLabel(idxKey(i, 'Q'))).join('\t'));
    lines.push(L('Tăng trưởng GDP thực (%)', qs.map((i, k) => f2(6 + 0.25 * k + 0.3 * n(), 2))));
    return lines.join('\n');
  }

  NFT.macro = { GROUPS, PRI_L, STEPS, CATALOG, BY, FACTORS, SENS, MODE_L, nrm, period, match, autoMode, autoScale, parseRows, parseText, convert, load, save, commit, remove, clearDemo, template, sampleText, nowIdx: VN_NOW, idxKey };
  if (typeof module !== 'undefined' && module.exports) module.exports = NFT.macro;
})(typeof window !== 'undefined' ? window : globalThis);
